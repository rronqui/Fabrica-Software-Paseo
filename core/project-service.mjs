import { basename } from 'node:path';
import { realpathSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { digest, ensure } from './factory-config.mjs';
import { buildProjectView, projectSourceDigest } from './project-config.mjs';
import { readProject, withProjectLock, writeProject, detachProject, rebindProject,
  bindingInfo, diagnoseProjects, retireOrphan } from './project-store.mjs';
import { parseRoutingJson, maxBytes } from './routing-schema.mjs';

const optional = value => value ?? null;
const summary = ({revision,at,fields}) => ({revision,at,fields});
const validOperation = id => ensure(typeof id==='string' && /^[A-Za-z0-9_-]{12,100}$/.test(id),'INVALID_OPERATION');
const normalize = value => parseRoutingJson(Buffer.from(JSON.stringify(value)));
function scope(root,actor) { return digest([root,actor]); }
function view(root,doc,patch,simulation) {
  const {personal,effective,sourceDigest,...rest}=buildProjectView(root,patch,simulation);
  const revision=digest([doc.binding,doc.revision,root,sourceDigest]);
  return {project:basename(root),revision,base:personal,config:effective,patch:patch??doc.patch,...rest};
}

function review(root,doc,request,actor) {
  const {revision,restore,simulation}=request;
  const patch=restore===undefined ? request.patch : doc.history.find(r=>r.revision===restore)?.patch;
  ensure(patch && typeof patch==='object' && !Array.isArray(patch),'INVALID_PATCH');
  const result=view(root,doc,patch,simulation);
  ensure(result.revision===revision,'CONFLICT');
  const previewId=digest([scope(root,actor),revision,patch,result.impacts,result.authorizationsDigest]);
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
  const check=()=>bind?null:view(root,readProject(root),{});
  const key=value=>digest([action,scope(root,actor),info.digest,value?.revision??null,value?.impacts??[]]);
  const reset=check();
  const previewId=key(reset);
  const preview={previous:info.previous,project:basename(root),revision:info.digest,previewId,
    impacts:reset?.impacts??[],warnings:[...(reset?.warnings??[]),bind&&!info.replaced?'PROJECT_MOVED':'PROJECT_RESET']};
  if(!input.confirm) return preview;
  validOperation(input.operationId);
  ensure(previewId===input.previewId,'CONFLICT');
  if(bind) rebindProject(root,info.digest);
  else withProjectLock(root,()=>{
    ensure(bindingInfo(root).digest===info.digest,'CONFLICT');
    const current=check();
    ensure(key(current)===previewId,'CONFLICT');
    ensure(!current.impacts.some(i=>i.veto),'ACTIVE_CONFLICT');
    detachProject(root);
  });
  return view(root,readProject(root));
}

export function projectCommand(action,path,body={},actor='cli') {
  const root=realpathSync.native(path);
  const request=normalize(body);
  ensure(request.confirm===undefined || typeof request.confirm==='boolean','INVALID_CONFIRMATION');
  if(action==='diagnose' && actor==='cli') return {orphans:diagnoseProjects()};
  if(action==='detach' && request.key && actor==='cli') {
    const item=diagnoseProjects().find(i=>i.key===request.key);
    ensure(item,'CONFLICT');
    if(!request.confirm) return {project:item.project,previewId:item.digest};
    validOperation(request.operationId);
    retireOrphan(item.key,request.previewId);
    return {detached:true};
  }
  if(action==='rebind'||action==='detach') return lifecycle(action,root,request,actor);
  if(action==='apply') return withProjectLock(root,()=>commit(root,readProject(root),request,actor));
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
    const revision=digest([doc.binding,doc.revision,root,projectSourceDigest(root)]);
    if(action==='watch'||request.ifRevision===revision) return {revision,unchanged:request.ifRevision===revision};
  }
  const current=view(root,doc,undefined,request.simulation);
  if(action==='options') return {targets:current.config.targets};
  return current;
}
