import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { digest, ensure, loadConfig } from './factory-config.mjs';
import { readProject, readProjectRecord, withProjectLock, writeProjectRecord } from './project-store.mjs';
import { extendedTarget, fields, id, identityFields, list } from './routing-schema.mjs';

const identity=t=>JSON.stringify(Object.keys(identityFields).map(key=>t[key]));
export const account=s=>typeof s==='string' && s.length>0 && s.length<=512 && !/[\u0000-\u001f\u007f]/u.test(s);
const instant=s=>typeof s==='string' && Number.isFinite(Date.parse(s)) && new Date(s).toISOString()===s;
const entry=v=>fields(v,{accountId:account,expiresAt:instant,target:extendedTarget},{revokedAt:instant});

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

// Somente o assistente local chama estas mutações. A tela nunca fornece um ID para reserva.
export function grantTargets(root,{accountId,expiresAt,targets}) {
  ensure(account(accountId) && instant(expiresAt) && Date.parse(expiresAt)>Date.now(),'PROJECT_GRANT_INVALID');
  ensure(Array.isArray(targets) && targets.length>0 && targets.length<=50,'PROJECT_GRANT_LIMIT');
  return withProjectLock(root,()=>{
    const doc=readProject(root);
    const {config}=loadConfig(root);
    const grants=grantState(doc).rows.map(({active,...row})=>row);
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
      grants[index<0 ? grants.length : index]={accountId,expiresAt,target:row};
      batch.set(key,row);
      registered.push(row);
    }
    save(doc,grants);
    return [...batch.values()];
  });
}

export function revokeTargets(root,ids) {
  ensure(list(id)(ids),'PROJECT_GRANT_INVALID');
  return withProjectLock(root,()=>{
    const doc=readProject(root), rows=grantState(doc).rows;
    ensure(ids.every(value=>rows.some(g=>g.target.id===value && g.active)),'PROJECT_GRANT_REQUIRED');
    // A revogação invalida o uso sem liberar o ID para outra identidade.
    const revokedAt=new Date().toISOString();
    save(doc,rows.map(({active,...row})=>active && ids.includes(row.target.id) ? {...row,revokedAt} : row));
    return ids.length;
  });
}

// Somente a recuperação local da cópia íntegra usa a concessão compartilhada.
export const archivedPolicy=Symbol('archivedPolicy');
export function authorized(grants,target,actor) {
  return grants.rows.some(({active,accountId,target:bound})=>active &&
    (actor===undefined || actor===archivedPolicy || actor==='paseo:'+accountId) && bound.id===target.id &&
    identity(bound)===identity(target) && bound.qualityClass===target.qualityClass &&
    target.allowedData.every(item=>bound.allowedData.includes(item)) &&
    (!target.cost || isDeepStrictEqual(target.cost,bound.cost)));
}
