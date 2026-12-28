import { basename } from 'node:path';
import { realpathSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { digest, ensure } from './factory-config.mjs';
import { buildProjectView, projectSourceDigest, revisionFor } from './project-config.mjs';
import { openingStamp, readProject, withProjectLock, writeProject, detachProject, rebindProject,
  bindingInfo, diagnoseProjects, orphanPreview, orphanReceipt, retireOrphan } from './project-store.mjs';
import { parseRoutingJson, maxBytes } from './routing-schema.mjs';

const optional = value => value ?? null;
const summary = ({revision,at,fields}) => ({revision,at,fields});
const validOperation = id => ensure(typeof id==='string' && /^[A-Za-z0-9_-]{12,100}$/.test(id),'INVALID_OPERATION');
const normalize = value => parseRoutingJson(Buffer.from(JSON.stringify(value)));
function scope(root,actor) { return digest([root,actor]); }
function view(root,doc,patch,simulation) {
  const {personal,effective,sourceDigest,...rest}=buildProjectView(root,patch,simulation,doc);
  const revision=revisionFor(doc,sourceDigest);
  return {project:basename(root),revision,base:personal,config:effective,patch:patch??doc.patch,...rest};
}

function review(root,doc,request,actor) {
  const {revision,restore,simulation}=request;
  const patch=restore===undefined ? request.patch : doc.history.find(r=>r.revision===restore)?.patch;
  ensure(patch && typeof patch==='object' && !Array.isArray(patch),'INVALID_PATCH');
  const result=view(root,doc,patch,simulation);
  ensure(result.revision===revision,'CONFLICT');
  const previewId=digest([scope(root,actor),openingStamp(root),revision,patch,result.impacts,result.authorizationsDigest]);
  return {...result,previewId};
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
  const fields=[...new Set([...Object.keys(doc.patch),...Object.keys(result.patch)])]
    .filter(k=>!isDeepStrictEqual(doc.patch[k],result.patch[k]));
  const next={...doc,patch:result.patch,revision:doc.revision+1,authorizationsDigest:result.authorizationsDigest};
  const at=new Date().toISOString();
  next.history=[{revision:doc.revision,at,fields,actor:writer,patch:doc.patch},...doc.history].slice(0,20);
  next.receipts=[{id:operationId,proof,writer,revision:next.revision},...doc.receipts].slice(0,32);
  while(Buffer.byteLength(JSON.stringify(next))>maxBytes) {
    if(next.history.length) next.history.pop();
    else if(next.receipts.length>1) next.receipts.pop();
    else throw Error('CONFIG_TOO_LARGE');
  }
  writeProject(root,next);
  return view(root,readProject(root));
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

export function projectCommand(action,path,body={},actor='cli') {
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
  if(action==='apply') return withProjectLock(root,()=>commit(root,readProject(root),request,actor));
  if(action==='status' && bindingInfo(root).changed) {
    validOperation(request.operationId);
    return {applied:false,revision:null};
  }
  const doc=readProject(root);
  if(action==='preview') return review(root,doc,request,actor);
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
  const current=view(root,doc,undefined,request.simulation);
  if(action==='options') return {targets:current.config.targets};
  return current;
}
