import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { digest, ensure, loadConfig } from './factory-config.mjs';
import { readProject, readProjectRecord, withProjectLock, writeProjectRecord } from './project-store.mjs';
import { extendedTarget, fields, id, identityFields, list } from './routing-schema.mjs';

const identity=t=>JSON.stringify(Object.keys(identityFields).map(key=>t[key]));
export const account=s=>typeof s==='string' && s.length>0 && s.length<=512 && !/[\u0000-\u001f\u007f]/u.test(s);
const instant=s=>typeof s==='string' && Number.isFinite(Date.parse(s)) && new Date(s).toISOString()===s;
const entry=v=>fields(v,{accountId:account,expiresAt:instant,target:extendedTarget},{revokedAt:instant,owner:v=>v===true});

export function grantState(doc) {
  if(!doc.root) return {rows:[],revision:null};
  const file=readProjectRecord(doc,'grants');
  if(!file || file.binding!==doc.binding || file.root!==doc.root || file.physical!==doc.physical)
    return {rows:[],revision:null};
  try {
    fields(file,{version:n=>n===1,binding:Boolean,root:Boolean,physical:Boolean,generation:id,
      grants:list(entry,true,g=>JSON.stringify([g.accountId,g.target.id]))});
    const now=Date.now();
    const rows=file.grants.map(g=>({...g,active:!g.revokedAt && Date.parse(g.expiresAt)>now}));
    return {rows,revision:digest([file.root,file.physical,file.binding,file.generation,rows])};
  } catch { throw Error('PROJECT_GRANT_INVALID'); }
}

function save(doc,grants) {
  const {root,physical,binding}=doc;
  ensure(grants.length<=512,'PROJECT_GRANT_LIMIT');
  writeProjectRecord(doc,'grants',{version:1,root,physical,binding,generation:randomUUID(),grants});
}

export function listGrants(root) {
  return grantState(readProject(root)).rows;
}

// Só o serviço do proprietário fornece a verificação de revisão e política.
// O assistente local continua podendo renovar as reservas sem essa exceção.
export function grantTargets(root,{accountId,expiresAt,targets},{checkOwner,dryRun=false,onSaved}={}) {
  ensure(account(accountId) && instant(expiresAt) && Date.parse(expiresAt)>Date.now(),'PROJECT_GRANT_INVALID');
  ensure(Array.isArray(targets) && targets.length>0 && targets.length<=50,'PROJECT_GRANT_LIMIT');
  const reserve=()=>{
    const doc=readProject(root);
    const registry=loadConfig(root), {config}=registry;
    const state=grantState(doc);
    const grants=state.rows.map(({active,...row})=>row);
    const aliases=new Set([...Object.keys(config.aliases??{}),...Object.keys(doc.patch.aliases??{})]);
    const registered=[...config.targets,...doc.patch.localTargets??[],...grants.map(g=>g.target)];
    const batch=new Map();
    for(const target of targets) {
      ensure(target && !Object.hasOwn(target,'id'),'PROJECT_GRANT_INVALID');
      const key=identity(target), previous=batch.get(key);
      if(previous) {
        ensure(isDeepStrictEqual(previous,{...target,id:previous.id}),'PROJECT_GRANT_CONFLICT');
        continue;
      }
      ensure(!config.targets.some(t=>identity(t)===key),'PROJECT_TARGET_EXISTS');
      const reserved=registered.find(t=>identity(t)===key)?.id ?? 'local-'+randomUUID();
      const row={...target,id:reserved};
      try { extendedTarget(row); } catch { throw Error('PROJECT_GRANT_INVALID'); }
      ensure(!aliases.has(reserved) && registered.every(t=>t.id!==reserved || identity(t)===key),'PROJECT_GRANT_CONFLICT');
      const index=grants.findIndex(g=>g.target.id===reserved && g.accountId===accountId);
      ensure(checkOwner || !state.rows[index]?.active || !state.rows[index].owner,'PROJECT_GRANT_CONFLICT');
      if(checkOwner) {
        checkOwner(doc,registry,state,row);
        ensure(!state.rows[index]?.active,'PROJECT_GRANT_CONFLICT');
      }
      grants[index<0 ? grants.length : index]={accountId,expiresAt,target:row,...(checkOwner && {owner:true})};
      batch.set(key,row);
      registered.push(row);
    }
    if(dryRun) ensure(grants.length<=512,'PROJECT_GRANT_LIMIT');
    else {
      save(doc,grants);
      onSaved?.(doc);
    }
    return [...batch.values()];
  };
  return dryRun ? reserve() : withProjectLock(root,reserve);
}

export function revokeTargets(root,ids,{accountId,checkRevision,onSaved}={}) {
  ensure(list(id)(ids),'PROJECT_GRANT_INVALID');
  return withProjectLock(root,()=>{
    const doc=readProject(root), state=grantState(doc);
    checkRevision?.(doc,state);
    // A CLI revoga em todas as contas. A tela opera só nas autorizações
    // que o próprio titular concedeu no editor deste projeto.
    const selected=state.rows.filter(g=>g.active && ids.includes(g.target.id) &&
      (accountId===undefined || (g.owner && g.accountId===accountId)));
    ensure(ids.every(value=>selected.some(g=>g.target.id===value)),'PROJECT_GRANT_REQUIRED');
    // A revogação invalida o uso sem liberar o ID para outra identidade.
    const revokedAt=new Date().toISOString();
    for(const row of selected) row.revokedAt=revokedAt;
    save(doc,state.rows.map(({active,...row})=>row));
    onSaved?.(doc);
    return ids.length;
  });
}

// Somente a recuperação local da cópia íntegra usa a concessão compartilhada.
export const archivedPolicy=Symbol('archivedPolicy');
export function authorized(grants,target,actor,ownerOnly=false) {
  return grants.rows.some(({active,accountId,target:bound,owner})=>active && (!ownerOnly || owner) &&
    (actor===undefined || actor===archivedPolicy || actor==='paseo:'+accountId) && bound.id===target.id &&
    identity(bound)===identity(target) && bound.qualityClass===target.qualityClass &&
    target.allowedData.every(item=>bound.allowedData.includes(item)) &&
    (!target.cost || isDeepStrictEqual(target.cost,bound.cost)));
}

export const ownerAuthorized=(grants,target,actor)=>authorized(grants,target,actor,true);
