import { basename } from 'node:path';
import { realpathSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { digest, ensure, loadConfig } from './factory-config.mjs';
import { account, archivedPolicy, grantState, grantTargets, ownerAuthorized, revokeTargets } from './project-grants.mjs';
import { materialize, normalizer } from './routing-config.mjs';
import { buildProjectView, projectSourceDigest, resolveProjectConfig, revisionFor } from './project-config.mjs';
import { openingStamp, readProject, withProjectLock, writeProject, detachProject, rebindProject,
  bindingInfo, diagnoseProjects, orphanPreview, orphanReceipt, retireOrphan,
  hasExtendedRuns, readProjectRecord, writeProjectRecord } from './project-store.mjs';
import { id, parseRoutingJson, maxBytes } from './routing-schema.mjs';

const optional = value => value ?? null;
const summary = ({revision,at,fields}) => ({revision,at,fields});
const validOperation = id => ensure(typeof id==='string' && /^[A-Za-z0-9_-]{12,100}$/.test(id),'INVALID_OPERATION');
const normalize = value => parseRoutingJson(Buffer.from(JSON.stringify(value)));
function scope(root,actor) { return digest([root,actor]); }
function view(root,doc,patch,simulation,actor,runtime) {
  const {personal,effective,sourceDigest,...rest}=buildProjectView(root,patch,simulation,doc,actor,runtime);
  const revision=revisionFor(doc,sourceDigest);
  return {project:basename(root),revision,base:personal,config:effective,patch:patch??doc.patch,...rest};
}

function review(root,doc,request,actor,runtime) {
  const {revision,restore,simulation}=request;
  let patch=restore===undefined ? request.patch : doc.history.find(r=>r.revision===restore)?.patch;
  ensure(patch && typeof patch==='object' && !Array.isArray(patch),'INVALID_PATCH');
  if(Array.isArray(patch.localTargets)) {
    const {localTargets,...rest}=patch;
    const unique=[...new Map(localTargets.map(t=>[digest(t),t])).values()];
    patch=unique.length ? {...rest,localTargets:unique} : rest;
  }
  const result=view(root,doc,patch,simulation,actor,runtime);
  ensure(result.revision===revision,'CONFLICT');
  const previewId=digest([scope(root,actor),openingStamp(root),revision,patch,result.impacts,result.authorizationsDigest]);
  return {...result,previewId};
}

// No cadastro, o projeto ainda pode editar suas próprias restrições. As da
// pasta e os limites pessoais continuam obrigatórios. Só a combinação que
// o proprietário atestou pode vir de fora da lista pessoal de provedores.
function reservationCheck({base,config,patch,rootRestrictions},grants) {
  const {allowedProviders,...limits}=base.restrictions;
  // O pedido salvo pode dar nome a um destino suspenso pela revogação.
  // Resolva as referências no pedido, mas use só os candidatos em vigor.
  const normalize=normalizer({targets:[...base.targets,...patch.localTargets??[]],
    aliases:{...base.aliases,...patch.aliases}});
  const origins={demand:{},personalGlobal:{restrictions:normalize.restrictions(limits)},
    projectRestrictions:{restrictions:normalize.restrictions(rootRestrictions)}};
  const eligible=t=>!allowedProviders || allowedProviders.includes(t.provider);
  const candidates=config.targets.filter(t=>eligible(t) || ownerAuthorized(grants,t));
  return ({target,owner})=>{
    if(!owner && !eligible(target)) return;
    const others=candidates.filter(t=>t.id!==target.id);
    try {
      return materialize([...others,target],origins).targets.find(t=>t.id===target.id);
    } catch(error) {
      if(!['ROUTING_POLICY_EMPTY','ROUTING_COST_BASIS'].includes(error.message)) throw error;
    }
  };
}

function ownerAccount(actor) {
  ensure(typeof actor==='string' && actor.startsWith('paseo:') && account(actor.slice(6)),'DENIED');
  return actor.slice(6);
}

function grantConfig(root,doc,state,revision,registry=loadConfig(root)) {
  const current=resolveProjectConfig(root,registry,undefined,doc);
  ensure(revisionFor(doc,current.sourceDigest)===revision && current.grantRevision===state.revision,'CONFLICT');
  return current;
}

export function listProjectGrants(path,{actor,revision}) {
  const accountId=ownerAccount(actor);
  const root=realpathSync.native(path), doc=readProject(root), state=grantState(doc);
  grantConfig(root,doc,state,revision);
  const grants=state.rows.filter(g=>g.owner && g.accountId===accountId)
    .map(({target,expiresAt,active,revokedAt})=>({target,expiresAt,active,...(revokedAt && {revokedAt})}));
  return {revision,grants};
}

export function revokeProjectGrant(path,{actor,revision,id}) {
  const accountId=ownerAccount(actor);
  const root=realpathSync.native(path);
  let savedRevision;
  revokeTargets(root,[id],{
    accountId,
    checkRevision(doc,state) { grantConfig(root,doc,state,revision); },
    onSaved(doc) { savedRevision=revisionFor(doc,projectSourceDigest(root)); },
  });
  return {revision:savedRevision};
}

// O servidor verifica a propriedade da conta, a autoridade e a oferta antes
// de confirmar. A prévia não cria a trava nem publica a reserva.
export function grantProjectTarget(path,{actor,revision,target,expiresAt,dryRun=false}) {
  const accountId=ownerAccount(actor);
  ensure(typeof dryRun==='boolean','PROJECT_GRANT_INVALID');
  const root=realpathSync.native(path);
  let savedRevision;
  const [reserved]=grantTargets(root,{accountId,targets:[target],expiresAt},{
    dryRun,
    checkOwner(doc,registry,state,row) {
      const current=grantConfig(root,doc,state,revision,registry);
      const check=reservationCheck({base:current.personal,config:current.config,
        patch:doc.patch,rootRestrictions:current.project?.restrictions},state);
      const option=check({target:row,owner:true});
      ensure(option && option.allowedData.length===row.allowedData.length,'PROJECT_GRANT_RESTRICTED');
    },
    onSaved(doc) { savedRevision=revisionFor(doc,projectSourceDigest(root)); },
  });
  if(!dryRun) return {revision:savedRevision,target:reserved};
}

function prepare(root,doc,request,actor) {
  ensure(id(request.authority) && actor.startsWith('paseo:'),'DENIED');
  const grants=grantState(doc);
  const current=view(root,doc);
  const {revision,grantRevision}=current;
  ensure(request.revision===revision && grants.revision===(grantRevision??null),'CONFLICT');
  const check=reservationCheck(current,grants);
  const reservations=[];
  for(const row of grants.rows) {
    if(!row.active || actor!=='paseo:'+row.accountId || row.target.authority!==request.authority) continue;
    const option=check(row);
    if(option) reservations.push(option);
  }
  return {revision,reservations};
}

function commit(root,doc,request,actor) {
  const {operationId,previewId,patch,revision}=request;
  validOperation(operationId);
  const writer=scope(root,actor);
  const proof=digest([writer,revision,patch??null,previewId??null]);
  const receipt=doc.receipts.find(r=>r.id===operationId);
  if(receipt) {
    ensure(receipt.proof===proof,'CONFLICT');
    return {...view(root,doc),appliedRevision:receipt.revision};
  }
  const result=review(root,doc,request,actor);
  ensure(previewId===result.previewId,'CONFLICT');
  if(isDeepStrictEqual(result.patch,doc.patch) && (!result.expansions.length ||
     result.authorizationsDigest===doc.authorizationsDigest)) return view(root,doc);
  return publish(root,doc,result,{id:operationId,proof,writer});
}

function publish(root,doc,result,receipt,conversion) {
  const fields=[...new Set([...Object.keys(doc.patch),...Object.keys(result.patch)])]
    .filter(k=>!isDeepStrictEqual(doc.patch[k],result.patch[k]));
  const next={...doc,patch:result.patch,revision:doc.revision+1,authorizationsDigest:result.authorizationsDigest};
  if(next.patch.localTargets || doc.version===2) {
    next.version=2;
    next.grantRevision=result.grantRevision??digest([]);
  }
  const at=new Date().toISOString();
  next.history=[{revision:doc.revision,at,fields,actor:receipt.writer,patch:doc.patch},...doc.history].slice(0,20);
  next.receipts=[{...receipt,revision:next.revision},...doc.receipts].slice(0,32);
  if(conversion==='downgrade') {
    writeProjectRecord(doc,'archive',doc);
    next.version=1;
    delete next.grantRevision;
    next.history=doc.history.filter(row=>!row.patch.localTargets && !row.fields.includes('localTargets'));
  } else if(conversion) {
    next.version=2;
    next.grantRevision=result.grantRevision??digest([]);
    next.history=[next.history[0],...conversion.history].slice(0,20);
  }
  while(Buffer.byteLength(JSON.stringify(next))>maxBytes) {
    if(next.history.length) next.history.pop();
    else if(next.receipts.length>1) next.receipts.pop();
    else throw Error('CONFIG_TOO_LARGE');
  }
  writeProject(root,next);
  return view(root,readProject(root));
}

function convert(action,root,input) {
  const doc=readProject(root);
  const recover=action==='recover';
  const archive=recover && readProjectRecord(doc,'archive');
  if(recover) {
    ensure(archive?.version===2 && archive.root===doc.root && archive.binding===doc.binding &&
      archive.physical===doc.physical && doc.version===1 && doc.revision===archive.revision+1,'CONFLICT');
  } else {
    // A versão anterior do Monitor também precisa conseguir ler as demandas encerradas.
    ensure(!hasExtendedRuns(root),'PROJECT_DOWNGRADE_BLOCKED');
    ensure(doc.version===2,'PROJECT_UNCHANGED');
  }
  const patch=recover ? archive.patch : [doc,...doc.history].find(row=>!row.patch.localTargets)?.patch??{};
  const result=view(root,doc,patch,undefined,recover ? archivedPolicy : 'cli');
  const writer=scope(root,'cli');
  const previewId=digest([writer,action,openingStamp(root),result.revision,patch,result.impacts,archive]);
  if(!input.confirm) return {...result,previousPatch:doc.patch,previewId};
  validOperation(input.operationId);
  ensure(previewId===input.previewId && !doc.receipts.some(r=>r.id===input.operationId),'CONFLICT');
  ensure(!result.impacts.some(i=>i.veto),'ACTIVE_CONFLICT');
  return publish(root,doc,result,{id:input.operationId,proof:previewId,writer},archive||'downgrade');
}

function lifecycle(action,root,input,actor) {
  const bind=action==='rebind';
  const info=bindingInfo(root);
  ensure(info.changed===bind,bind?'PROJECT_UNCHANGED':'PROJECT_BINDING_CHANGED');
  if(info.pending) ensure(info.pending.writer===scope(root,actor),'CONFLICT');
  const moving=bind&&!info.replaced;
  const nextPatch=moving?info.previousPatch:{};
  // Mover preserva os pedidos e a autorização anterior, inclusive ampliações suspensas.
  const document={binding:info.digest,revision:info.revision,patch:nextPatch,authorizationsDigest:info.authorizationsDigest};
  const check=()=>view(root,document,moving?undefined:nextPatch);
  const key=value=>digest([action,scope(root,actor),openingStamp(root),info.digest,value.revision,value.impacts,value.warnings]);
  const result=check();
  const previewId=key(result);
  const preview={...(info.pending && {retryOperationId:info.pending.id}),previous:info.previous,project:basename(root),revision:info.digest,previewId,
    previousPatch:info.previousPatch,nextPatch,after:result,impacts:result.impacts,
    warnings:[...result.warnings,moving?'PROJECT_MOVED':'PROJECT_RESET']};
  if(!input.confirm) return preview;
  validOperation(input.operationId);
  ensure(previewId===input.previewId && !info.operationIds.includes(input.operationId),'CONFLICT');
  // Reconfirmar a prévia atual não substitui o comprovante já gravado no destino.
  if(info.pending) ensure(input.operationId===info.pending.id,'CONFLICT');
  const receipt=info.pending??{id:input.operationId,writer:scope(root,actor),proof:previewId,revision:moving?info.revision+1:0};
  const revalidate=()=>{
    ensure(bindingInfo(root).digest===info.digest,'CONFLICT');
    const current=check();
    ensure(key(current)===previewId,'CONFLICT');
    ensure(!current.impacts.some(i=>i.veto),'ACTIVE_CONFLICT');
  };
  if(bind) rebindProject(root,info.digest,receipt,revalidate);
  else withProjectLock(root,()=>{
    revalidate();
    ensure(info.revision>0,'CONFLICT');
    detachProject(root,receipt);
  });
  return view(root,readProject(root));
}

export function projectCommand(action,path,body={},actor='cli',runtime) {
  const root=realpathSync.native(path);
  const request=normalize(body);
  ensure(request.confirm===undefined || typeof request.confirm==='boolean','INVALID_CONFIRMATION');
  if(action==='diagnose' && actor==='cli') return {orphans:diagnoseProjects()};
  if(request.key!==undefined) {
    ensure(actor==='cli' && ['detach','status'].includes(action),'DENIED');
    const writer=scope(request.key,actor);
    if(action==='status') {
      validOperation(request.operationId);
      const proof=orphanReceipt(request.key);
      const applied=proof?.id===request.operationId && proof.writer===writer;
      return {applied,revision:applied?proof.revision:null};
    }
    const preview=orphanPreview(request.key);
    if(!request.confirm) return preview;
    validOperation(request.operationId);
    retireOrphan(request.key,request.previewId,{id:request.operationId,writer,proof:request.previewId,revision:0});
    return {detached:true};
  }
  if(action==='rebind'||action==='detach') return lifecycle(action,root,request,actor);
  if(action==='downgrade'||action==='recover') {
    ensure(actor==='cli','DENIED');
    return request.confirm ? withProjectLock(root,()=>convert(action,root,request)) : convert(action,root,request);
  }
  if(action==='apply') return withProjectLock(root,()=>commit(root,readProject(root),request,actor));
  if(action==='status' && bindingInfo(root).changed) {
    validOperation(request.operationId);
    return {applied:false,revision:null};
  }
  const doc=readProject(root);
  if(action==='prepare') return prepare(root,doc,request,actor);
  if(action==='preview') return review(root,doc,request,actor,runtime);
  if(action==='history' && request.restore!==undefined) {
    // Recupera apenas o pedido, sem autorização nem token. O editor pode retirar
    // destinos vencidos antes de submeter uma nova revisão ao fluxo normal.
    const patch=doc.history.find(r=>r.revision===request.restore)?.patch;
    ensure(patch && request.revision===revisionFor(doc,projectSourceDigest(root)),'CONFLICT');
    return {patch};
  }
  if(action==='history') return {history:doc.history.map(summary)};
  if(action==='status') {
    validOperation(request.operationId);
    const receipt=doc.receipts.find(r=>r.id===request.operationId&&r.writer===scope(root,actor));
    return {applied:!!receipt,revision:optional(receipt?.revision)};
  }
  ensure(['read','watch','options'].includes(action));
  if(action==='watch'||(action==='read' && request.ifRevision && !request.simulation)) {
    const revision=revisionFor(doc,projectSourceDigest(root));
    if(action==='watch'||request.ifRevision===revision) return {revision,unchanged:request.ifRevision===revision};
  }
  const current=view(root,doc,undefined,request.simulation,actor,runtime);
  if(action==='options') return {targets:current.config.targets};
  return current;
}
