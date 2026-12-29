import fs from 'node:fs';
import { basename, dirname, join, relative, isAbsolute } from 'node:path';
import { homedir, hostname } from 'node:os';
import { randomUUID, createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { parseRoutingJson } from './routing-schema.mjs';
import { listRunIds, openRun } from './store.mjs';

const hash = text => createHash('sha256').update(text).digest('hex');
const check = (ok, code='CONFIG_UNSAFE') => { if (!ok) throw Error(code); };
const stat = path => fs.lstatSync(path,{bigint:true,throwIfNoEntry:false});
const real = path => fs.realpathSync.native(path);
const keyPattern = /^[a-f0-9]{64}$/;
const id = s => { check(s?.isDirectory() && s.ino>0n,'PROJECT_IDENTITY_UNKNOWN'); return s.dev+'-'+s.ino; };

function gitFor(root) {
  const env={...process.env,GIT_OPTIONAL_LOCKS:'0',GIT_TERMINAL_PROMPT:'0'};
  for(const name of ['GIT_DIR','GIT_INDEX_FILE','GIT_WORK_TREE','GIT_COMMON_DIR']) delete env[name];
  return (...args) => execFileSync('git',['-C',root,...args],
    {cwd:root,env,encoding:'utf8',windowsHide:true,timeout:3000,stdio:['ignore','pipe','ignore']});
}
const worktrees=git=>git('worktree','list','--porcelain','-z').split('\0').filter(v=>v.startsWith('worktree ')).map(v=>v.slice(9));

export function projectRoot(path) {
  const root = real(path);
  id(stat(root));
  // Só uma worktree registrada pode compartilhar as escolhas da árvore principal.
  if (!stat(join(root,'.git'))?.isFile()) return root;
  const git=gitFor(root);
  try {
    const common = real(git('rev-parse','--path-format=absolute','--git-common-dir').trim());
    const list = worktrees(git);
    const primary = real(list[0]);
    if (primary === root) return root;
    check(list.some(p=>!relative(p,root)) && !relative(real(join(primary,'.git')),common));
    return primary;
  } catch { throw Error('PROJECT_IDENTITY_UNKNOWN'); }
}

function directory(create=false) {
  let dir=real(homedir());
  for(const part of ['.config','fabrica','projects']) {
    dir=join(dir,part);
    if (!stat(dir)) {
      if(!create) return null;
      try { fs.mkdirSync(dir,{mode:0o700}); } catch(e) { if(e.code!=='EEXIST') throw e; }
    }
    check(stat(dir)?.isDirectory() && real(dir)===dir);
  }
  return dir;
}

function readPrivate(path) {
  const s=stat(path);
  if (!s) return;
  check(s.isFile() && s.nlink===1n && s.size<=1048576n && real(path)===path);
  const bytes=fs.readFileSync(path);
  const after=stat(path);
  check(after?.dev===s.dev && after.ino===s.ino && after.mtimeNs===s.mtimeNs && after.size===s.size,'CONFLICT');
  return bytes;
}

function read(path) {
  const bytes=readPrivate(path);
  if(!bytes) return;
  try {
    const doc=parseRoutingJson(bytes);
    check((doc.version===1 || doc.version===2 && keyPattern.test(doc.grantRevision) &&
      Object.keys(doc).every(key=>['version','root','physical','binding','revision','patch','history',
        'receipts','authorizationsDigest','withdrawal','grantRevision'].includes(key))) &&
      Number.isSafeInteger(doc.revision) && doc.revision>=0 &&
      typeof doc.root==='string' && isAbsolute(doc.root) && typeof doc.physical==='string' &&
      typeof doc.binding==='string' && doc.patch && typeof doc.patch==='object' &&
      !Array.isArray(doc.patch) && Array.isArray(doc.history) && Array.isArray(doc.receipts) &&
      doc.history.length<=20 && doc.receipts.length<=32 && basename(path,'.bak')===hash(doc.root)+'.json');
    check(doc.version===2 || ![doc,...doc.history].some(row=>Object.hasOwn(row.patch,'localTargets')));
    return doc;
  } catch { throw Error('PROJECT_CONFIG_INVALID'); }
}

function keys(dir) {
  if(!dir) return [];
  const names=fs.readdirSync(dir);
  return names.filter(n=>n.endsWith('.json')).map(n=>{
    const key=n.slice(0,-5);
    check(keyPattern.test(key));
    return key;
  });
}
export function hasExtendedRuns(path) {
  const root=projectRoot(path);
  const folders=stat(join(root,'.git','worktrees')) ? worktrees(gitFor(root)).map(real) : [root];
  check(folders.includes(root),'PROJECT_IDENTITY_UNKNOWN');
  return folders.some(folder=>{
    check(projectRoot(folder)===root,'PROJECT_IDENTITY_UNKNOWN');
    return listRunIds(folder).some(runId=>openRun(folder,runId).read().value.routing?.version===4);
  });
}

export function activeDocuments(reader) {
  const dir=directory();
  if(!dir) return 0;
  const files=fs.readdirSync(dir);
  if(files.some(n=>n.endsWith('.move') || n.endsWith('.lock'))) return 1;
  // O leitor anterior também consulta a cópia de retirada. Desvincular uma
  // política não torna o acervo de demandas legível para o Monitor anterior.
  const active=new Set(keys(dir));
  const all=new Set([...active,...files.filter(n=>n.endsWith('.json.bak')).map(n=>n.slice(0,-9))]);
  let blocked=0;
  for(const key of all) {
    check(keyPattern.test(key));
    const doc=read(join(dir,key+(active.has(key)?'.json':'.json.bak')));
    if(doc.version===2 || active.has(key) && reader!=='0.15.0' ||
      stat(doc.root) && hasExtendedRuns(doc.root)) blocked++;
  }
  return blocked;
}

// Um índice opaco por identidade evita abrir a política de outros projetos.
// O apontador nunca autoriza uso por si só. Conferir a identidade no documento.
const reference=(dir,physical)=>join(dir,hash(physical)+'.ref');

function pendingMove(dir,key) {
  if(!dir) return;
  let pending;
  for(const name of fs.readdirSync(dir)) {
    if(!name.endsWith('.move')) continue;
    const [source,target]=name.slice(0,-5).split('.');
    if(target && source!==key && target!==key) continue;
    const marker=join(dir,name);
    const bytes=readPrivate(marker);
    if(!bytes) continue;
    const record=parseRoutingJson(bytes);
    if(source!==key && record.key!==key) continue;
    check(!pending && source===record.source && (!target || target===record.key) &&
      [source,record.key,record.digest].every(k=>typeof k==='string' && keyPattern.test(k)),'RECOVERY_REQUIRED');
    pending={...record,marker};
  }
  return pending;
}

function locate(path,recover=false) {
  const root=projectRoot(path), physical=id(stat(root)), key=hash(root), dir=directory();
  const pending=pendingMove(dir,key);
  check(!pending || (recover && pending.key===key),'RECOVERY_REQUIRED');
  let doc=dir ? read(join(dir,key+'.json')) : undefined;
  const prior=dir && readPrivate(reference(dir,physical))?.toString();
  if(pending) {
    const from=join(dir,pending.source+'.json');
    const previous=read(from)??read(from+'.bak');
    check(previous?.physical===physical && (!prior || prior===pending.source || prior===key),'RECOVERY_REQUIRED');
    if(doc) {
      const expected=moveDocument(previous,root,doc.binding,pending.receipt);
      check(hash(bytesFor(doc))===pending.digest && hash(bytesFor(expected))===pending.digest,'PROJECT_BINDING_CONFLICT');
    } else check(stat(from),'RECOVERY_REQUIRED');
    doc=previous;
  } else if(prior && prior!==key) {
    check(keyPattern.test(prior));
    check(!pendingMove(dir,prior),'RECOVERY_REQUIRED');
    const candidate=read(join(dir,prior+'.json'));
    if(candidate?.physical===physical) {
      check(!doc,'PROJECT_BINDING_CONFLICT');
      doc=candidate;
    }
  }
  const previous=doc?.root ?? root;
  return {root,key,physical,doc,previous,pending,changed:!!doc&&(doc.root!==root || doc.physical!==physical),
    digest:hash(JSON.stringify([root,physical,doc??null]))};
}

export function bindingInfo(root) {
  const {previous,digest,changed,doc,physical,pending}=locate(root,true);
  return {pending:pending?.receipt,authorizationsDigest:doc?.authorizationsDigest,operationIds:doc?.receipts.map(r=>r.id)??[],
    previous:basename(previous),previousPatch:doc?.patch??{},revision:doc?.revision??0,digest,changed,replaced:!!doc && doc.physical!==physical};
}
export function readProject(path) {
  const {root,key,physical,doc,changed}=locate(path);
  check(!changed,'PROJECT_BINDING_CHANGED');
  if(doc) return doc;
  const dir=directory();
  const retired=dir && read(join(dir,key+'.json.bak'));
  const binding=hash(JSON.stringify([root,physical,retired?.binding??null,retired?.revision??0]));
  const receipts=retired?.withdrawal?.physical===physical ? [retired.withdrawal] : [];
  return {root,physical,binding,version:1,revision:0,patch:{},history:[],receipts};
}

function recoverLock(path,key) {
  try {
    check(stat(path)?.isDirectory() && real(path)===path);
    const bytes=readPrivate(join(path,'owner'));
    const owner=parseRoutingJson(bytes);
    check(owner.key===key && owner.host===hostname() && Number.isSafeInteger(owner.pid) &&
      owner.pid>0 && owner.pid<=2147483647 && /^[0-9a-f-]{36}$/.test(owner.nonce));
    check(fs.readdirSync(path).length===1);
    try { process.kill(owner.pid,0); throw Error('PROJECT_BUSY'); }
    catch(error) { check(error.code==='ESRCH'); }
    // Dois recuperadores observam a mesma reserva. O segundo não pode
    // sobrescrever o diretório não vazio preservado pelo primeiro.
    const archive=path+'.abandoned-'+hash(bytes);
    check(!stat(archive) && readPrivate(join(path,'owner')).equals(bytes));
    fs.renameSync(path,archive);
    check(readPrivate(join(archive,'owner')).equals(bytes));
  } catch { throw Error('PROJECT_BUSY'); }
}

function takeLock(dir,key) {
  const path=join(dir,key+'.lock');
  if(stat(path)) recoverLock(path,key);
  const owner={key,host:hostname(),pid:process.pid,nonce:randomUUID()};
  const bytes=Buffer.from(JSON.stringify(owner));
  const stage=join(dir,owner.nonce+'.pending');
  const file=join(stage,'owner');
  const discard=()=>{
    if(stat(file)) fs.unlinkSync(file);
    fs.rmdirSync(stage);
  };
  fs.mkdirSync(stage,{mode:0o700});
  try {
    fs.writeFileSync(file,bytes,{flag:'wx',mode:0o600,flush:true});
    fs.renameSync(stage,path);
  } catch(error) {
    discard();
    if(stat(path)) throw Error('PROJECT_BUSY');
    throw error;
  }
  return ()=>{
    check(stat(path)?.isDirectory() && readPrivate(join(path,'owner'))?.equals(bytes),'RECOVERY_REQUIRED');
    fs.renameSync(path,stage);
    discard();
  };
}

function locked(paths,run) {
  const dir=directory(true), taken=[];
  let result, failed=false, cause;
  try {
    for(const key of [...new Set(paths)].sort()) {
      check(keyPattern.test(key));
      taken.push(takeLock(dir,key));
    }
    result=run();
  } catch(error) {
    failed=true;
    cause=error;
  }
  // Release every acquired lock. A cleanup failure takes precedence.
  let failure;
  for(const release of taken.reverse()) try { release(); } catch(e) { failure=e; }
  if(failure) throw failure;
  if(failed) throw cause;
  return result;
}
export function withProjectLock(root,run) {
  const primary=projectRoot(root);
  return locked([hash(primary)],()=>{check(projectRoot(root)===primary,'PROJECT_BINDING_CHANGED');return run();});
}

function publish(path,bytes) {
  const tmp=join(dirname(path),randomUUID()+'.tmp');
  const fd=fs.openSync(tmp,'wx',0o600);
  try {
    try { fs.writeFileSync(fd,bytes);fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(tmp,path);
  } finally { fs.rmSync(tmp,{force:true}); }
}
function bytesFor(doc) {
  const bytes=Buffer.from(JSON.stringify(doc));
  parseRoutingJson(bytes);
  return bytes;
}

// Arquivos privados auxiliares usam a mesma raiz, limites e publicação da política.
// A extensão distinta impede que o leitor de projetos os trate como documentos.
export function readProjectRecord(doc,kind) {
  check(['grants','archive'].includes(kind));
  const dir=directory();
  const bytes=dir && readPrivate(join(dir,hash(doc.root)+'.'+kind));
  return bytes ? parseRoutingJson(bytes) : undefined;
}

export function writeProjectRecord(doc,kind,value) {
  check(['grants','archive'].includes(kind));
  const current=readProject(doc.root);
  check(doc.binding===current.binding && doc.revision===current.revision,'CONFLICT');
  publish(join(directory(true),hash(doc.root)+'.'+kind),bytesFor(value));
}

export function writeProject(path,doc) {
  const root=projectRoot(path);
  check(root===doc.root && id(stat(root))===doc.physical,'PROJECT_BINDING_CHANGED');
  const dir=directory(true), key=hash(root), file=join(dir,key+'.json');
  const previous=readProject(path);
  check(doc.revision===previous.revision+1 && doc.binding===previous.binding,'CONFLICT');
  // Uma reserva pode preceder a primeira gravação e já estar vinculada à raiz.
  const bytes=bytesFor(previous.revision || readProjectRecord(previous,'grants')?.binding===doc.binding
    ? doc : {...doc,binding:randomUUID()});
  if(previous.revision) publish(file+'.bak',bytesFor(previous));
  else publish(reference(dir,doc.physical),Buffer.from(key));
  publish(file,bytes);
}
function retire(file,receipt) {
  const doc=read(file);
  check(doc,'CONFLICT');
  if(!receipt) return fs.renameSync(file,file+'.bak');
  // O comprovante da retirada fica visível só depois que a política sai de uso.
  publish(file+'.bak',bytesFor({...doc,withdrawal:receipt}));
  fs.unlinkSync(file);
}
export function detachProject(path,receipt) {
  const doc=readProject(path);
  if(doc.revision) retire(join(directory(),hash(doc.root)+'.json'),receipt && {...receipt,physical:doc.physical});
}
function moveDocument(doc,root,binding,receipt) {
  return {...doc,root,binding,revision:doc.revision+1,receipts:receipt?[receipt]:[]};
}

export function rebindProject(path,ticket,receipt,revalidate) {
  const old=locate(path,true);
  check(old.changed && old.digest===ticket,'CONFLICT');
  return locked([old.key,hash(old.previous)],()=>{
    const {doc,key,root,physical,digest,pending}=locate(path,true);
    check(ticket===digest,'CONFLICT');
    if(pending) check(pending.receipt?.id===receipt?.id && pending.receipt?.writer===receipt?.writer &&
      pending.receipt?.proof===receipt?.proof,'CONFLICT');
    const dir=directory(), source=hash(doc.root), from=join(dir,source+'.json'), to=join(dir,key+'.json');
    revalidate?.();
    if(doc.physical!==physical) return retire(from,receipt && {...receipt,physical});
    const marker=pending?.marker??join(dir,source+'.'+key+'.move');
    // As duas chaves ficam suspensas até a troca do índice. Em retomada,
    // locate já comprovou a publicação e a cópia antiga pelo mesmo ticket.
    if(!stat(to)) {
      const bytes=bytesFor(moveDocument(doc,root,randomUUID(),receipt));
      publish(marker,Buffer.from(JSON.stringify({key,source,digest:hash(bytes),receipt})));
      publish(to,bytes);
    } else {
      check(pending,'PROJECT_BINDING_CONFLICT');
    }
    check(locate(path,true).digest===ticket,'CONFLICT');
    if(stat(from)) retire(from);
    publish(reference(dir,physical),Buffer.from(key));
    fs.unlinkSync(marker);
  });
}

export function diagnoseProjects() {
  const dir=directory();
  return keys(dir).flatMap(key=>{
    if(pendingMove(dir,key)) return [];
    const d=read(join(dir,key+'.json'));
    if(stat(d.root)) return [];
    const parent=stat(dirname(d.root));
    if(!parent?.isDirectory() || String(parent.dev)!==d.physical.split('-')[0]) return [];
    return [{key,project:basename(d.root),revision:d.revision,digest:hash(bytesFor(d))}];
  });
}
function orphanFile(key) {
  check(typeof key==='string' && keyPattern.test(key),'INVALID_KEY');
  const dir=directory();
  check(dir,'CONFLICT');
  return join(dir,key+'.json');
}

export function orphanPreview(key) {
  const file=orphanFile(key);
  const item=diagnoseProjects().find(d=>d.key===key);
  const doc=read(file);
  check(item && doc && item.digest===hash(bytesFor(doc)),'CONFLICT');
  return {project:item.project,previewId:item.digest,previousPatch:doc.patch,nextPatch:{},warnings:['PROJECT_RESET']};
}

export function orphanReceipt(key) {
  const file=orphanFile(key);
  return !stat(file) ? read(file+'.bak')?.withdrawal : undefined;
}

export function retireOrphan(key,ticket,receipt) {
  return locked([key],()=>{
    const item=diagnoseProjects().find(d=>d.key===key);
    check(item && item.digest===ticket,'CONFLICT');
    const file=orphanFile(key);
    const doc=read(file);
    check(doc && hash(bytesFor(doc))===ticket && !doc.receipts.some(r=>r.id===receipt?.id),'CONFLICT');
    retire(file,receipt);
  });
}
// Uma nova abertura invalida prévias nas outras worktrees sem ler seus dados.
export function openingStamp(path) {
  const root=projectRoot(path), dir=directory();
  const linked=root!==path || !!stat(join(root,'.git','worktrees'));
  return {linked, stamp:dir ? readPrivate(join(dir,hash(root)+'.generation'))?.toString()??null : null};
}
export function withOpeningLock(path,run) {
  return withProjectLock(path,()=>{
    const root=projectRoot(path);
    if(root!==path || stat(join(root,'.git','worktrees')))
      publish(join(directory(),hash(root)+'.generation'),Buffer.from(randomUUID()));
    return run();
  });
}
