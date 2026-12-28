import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { paseoHome, verifyRoutingIdentity } from './routing-authority.mjs';
import { inventory } from './store.mjs';
import { readOperationalSource } from './routing-config.mjs';
import { ensure, digest, sha } from './factory-config.mjs';
import { candidate, stage, derived, applyRows, finishBatch } from './factory-journal.mjs';

const mismatch='WORKTREE_BASE_MISMATCH';
export const separate = state=>state.routing.parallelism.workspace==='worktree';
export function worktreeSupported(root) {
  const meta=fs.lstatSync(path.join(root,'.git'),{throwIfNoEntry:false});
  if (!meta?.isDirectory() && !meta?.isFile()) return false;
  try {
    return /^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(git(root,'rev-parse','--verify','HEAD'));
  } catch { return false; }
}
function git(cwd,...args) {
  const env={...process.env,GIT_OPTIONAL_LOCKS:'0',GIT_TERMINAL_PROMPT:'0'};
  for (const k of ['GIT_INDEX_FILE','GIT_DIR','GIT_WORK_TREE','GIT_COMMON_DIR']) delete env[k];
  const r=spawnSync('git',['-c','core.hooksPath='+path.join(cwd,'.git','disabled-hooks'),...args],
    {cwd,env,encoding:'utf8',windowsHide:true,timeout:10000,shell:false});
  ensure(!r.error && r.status===0,mismatch);
  return r.stdout.trimEnd();
}

// Read branch, commit and cleanliness together. Refuse to let Git discover
// a parent repository if a tree or its pointer has disappeared.
function fingerprint(cwd,clean=false) {
  const stat=fs.lstatSync(cwd,{bigint:true});
  const meta=fs.lstatSync(path.join(cwd,'.git'),{throwIfNoEntry:false});
  ensure(stat.isDirectory() && fs.realpathSync(cwd)===cwd && (meta?.isFile()||meta?.isDirectory()),mismatch);
  const status=git(cwd,'status','--porcelain=v2','--branch','-z',
    clean?'--untracked-files=all':'--untracked-files=no','--','.',':(exclude).factory/runs/**');
  const parts=status.split('\0').filter(Boolean);
  const head=parts.find(s=>s.startsWith('# branch.oid '))?.slice(13);
  const name=parts.find(s=>s.startsWith('# branch.head '))?.slice(14);
  ensure(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(head) && name &&
    (!clean || parts.every(s=>s.startsWith('# '))),mismatch);
  const branch=name==='(detached)'?'HEAD':name;
  const index=sha(git(cwd,'ls-files','--stage','-z'));
  return {head,branch,index,identity:String(stat.dev)+':'+stat.ino};
}

function dependencies(cwd) {
  const file=path.join(cwd,'package.json');
  if (!fs.existsSync(file)) return;
  const pkg=JSON.parse(fs.readFileSync(file,'utf8'));
  for (const key of Object.keys({...pkg.dependencies,...pkg.devDependencies})) {
    ensure(/^(?:@[\w.-]+\/)?[\w.-]+$/.test(key) && !key.split('/').includes('..'),mismatch);
    ensure(fs.existsSync(path.join(cwd,'node_modules',key,'package.json')),mismatch);
  }
}

export function verifyBinding(tree) {
  ensure(tree?.binding && digest(fingerprint(tree.cwd))===digest(tree.binding),mismatch);
}

export function verifyTree(tree) {
  verifyBinding(tree);
  const current=inventory(tree.cwd);
  ensure(current.digest===tree.current.digest,mismatch);
  dependencies(tree.cwd);
  return current;
}

export function checkBase(state,publishing=false) {
  if (!separate(state)) return;
  const clean=!state.delivery && !publishing;
  const origin=fingerprint(state.root,clean);
  if (state.origin) ensure(digest(origin)===digest(state.origin),mismatch);
  const current=clean && inventory(state.root);
  if (clean) ensure(current.digest===state.baseline.digest,mismatch);
  state.origin=origin;
  return current;
}

// A correction may target a tree created before later independent waves.
// Reproduce only confirmed candidate deltas on a verified prior tree.
export function synchronize(ctx,tree) {
  const {state}=ctx;
  if (tree.id==='global' || tree.current.digest===state.current.digest) return;
  const files=derived(candidate(state),tree.current,state.current,[...state.tests,...state.sources,...state.documents]);
  const rows=stage(ctx,tree.cwd,tree.current,[{assignmentId:tree.token,files}]);
  tree.current=applyRows(ctx,rows,tree.current);
  ensure(tree.current.digest===state.current.digest,mismatch);
  finishBatch(ctx,rows);
}

// A saved intention alone does not establish ownership. Check both pointers
// and require a unique detached registration in the original repository.
function verifyRegistration(state,tree) {
  const {cwd,token}=tree;
  const stat=fs.lstatSync(cwd,{bigint:true});
  ensure(cwd===path.join(path.dirname(state.root),'.fabrica-'+token) &&
    stat.isDirectory() && fs.realpathSync(cwd)===cwd,mismatch);
  const common=fs.realpathSync(path.resolve(state.root,git(state.root,'rev-parse','--git-common-dir')));
  const pointer=path.join(cwd,'.git');
  const link=readOperationalSource(pointer)?.toString().trimEnd();
  ensure(link?.startsWith('gitdir: '),mismatch);
  const meta=path.resolve(cwd,link.slice(8));
  ensure(path.dirname(meta)===path.join(common,'worktrees') && fs.realpathSync(meta)===meta,mismatch);
  const back=readOperationalSource(path.join(meta,'gitdir')).toString().trimEnd();
  ensure(path.resolve(meta,back)===pointer,mismatch);
  const entries=git(state.root,'worktree','list','--porcelain','-z').split('\0\0')
    .map(row=>row.split('\0')).filter(([name])=>name.startsWith('worktree ') &&
      path.relative(cwd,name.slice(9))==='');
  ensure(entries.length===1 && entries[0].includes('HEAD '+state.origin.head) &&
    entries[0].includes('detached') && entries[0].length===3,mismatch);
  ensure(fs.realpathSync(git(cwd,'rev-parse','--absolute-git-dir'))===meta &&
    fs.realpathSync(path.resolve(cwd,git(cwd,'rev-parse','--git-common-dir')))===common,mismatch);
  // After a lost creation response, locate the workspace before checking
  // for local material. Lookup is read-only and cannot grant ownership.
  if (!tree.creation) ensure(!git(cwd,'ls-files','--others','--ignored','--exclude-standard'),mismatch);
  return String(stat.dev)+':'+stat.ino;
}

export function verifyGlobalRegistration(state,tree) {
  try {
    ensure(state.origin && tree?.id==='global' && tree.owned && tree.workspaceId && tree.creation &&
      !tree.removed && !tree.archived && tree.cwd===candidate(state) && tree.current.digest===state.current.digest &&
      tree.binding.head===state.origin.head && tree.binding.index===state.origin.index && tree.binding.branch==='HEAD' &&
      verifyRegistration(state,tree)===tree.binding.identity,mismatch);
  } catch { throw Error(mismatch); }
}

// Registration can change after binding, even while HEAD and the index match.
export function verifyPendingTrees(state) {
  for (const tree of state.trees) {
    if (!tree.binding || !state.pending.some(p=>p.kind==='workspace' && p.id===tree.token)) continue;
    try {
      ensure(verifyRegistration(state,tree)===tree.binding.identity,mismatch);
      verifyBinding(tree);
    } catch { throw Error(mismatch); }
  }
}

function bindTree(ctx,tree,recovering=false) {
  const {state}=ctx;
  const {cwd}=tree;
  try {
    ensure(!tree.binding && !tree.current && state.origin,mismatch);
    const identity=recovering && verifyRegistration(state,tree);
    ensure(fs.realpathSync(git(cwd,'rev-parse','--show-toplevel'))===cwd,mismatch);
    const binding=fingerprint(cwd,recovering);
    const current=inventory(cwd);
    ensure(binding.head===state.origin.head && binding.branch==='HEAD' &&
      binding.index===state.origin.index && current.digest===state.baseline.digest &&
      (!recovering || binding.identity===identity),mismatch);
    Object.assign(tree,{binding,current});
  } catch { throw Error(mismatch); }
  ctx.save();
}

export async function prepareTree(ctx,adapter,id) {
  const {state}=ctx;
  if (!state.origin) checkBase(state);
  let tree=state.trees.find(t=>t.id===id);
  if (tree) {
    verifyTree(tree);
    return tree;
  }
  ensure(adapter.createTemporary && adapter.archiveTemporary && adapter.lookupWorkspace,mismatch);
  const token=randomUUID();
  const cwd=path.join(path.dirname(state.root),'.fabrica-'+token);
  ensure(path.dirname(cwd)!==state.root && !fs.lstatSync(cwd,{throwIfNoEntry:false}),mismatch);
  ctx.beforeEffect?.('ordinary');
  tree={id,cwd,token};
  state.trees.push(tree);
  state.pending.push({kind:'workspace',id:token,reason:mismatch});
  ctx.save();
  ensure(fs.realpathSync(git(state.root,'rev-parse','--show-toplevel'))===state.root,mismatch);
  ctx.beforeEffect?.('ordinary');
  git(state.root,'worktree','add','--quiet','--detach',cwd,state.origin.head);
  bindTree(ctx,tree);
  synchronize(ctx,tree);
  return createWorkspace(ctx,adapter,tree);
}

async function createWorkspace(ctx,adapter,tree) {
  const {state}=ctx;
  const {cwd,token}=tree;
  dependencies(cwd);
  const target=state.routing.policy.targets.find(t=>state.routing.eligibility.some(e=>e.targets.includes(t.id)));
  const home=paseoHome();
  ensure((await adapter.authority()).authority===target.authority,mismatch);
  ctx.beforeEffect?.('ordinary');
  const ws=await adapter.createTemporary(cwd,ids=>{
    ctx.beforeEffect?.('ordinary');
    tree.creation={authority:target.authority,hostId:process.env.FABRICA_ROUTING_HOST_ID,existing:ids.map(sha)};
    ctx.save();
    ctx.beforeEffect?.('ordinary');
  });
  await verifyRoutingIdentity(adapter,target,cwd,ws.workspaceId,home);
  ctx.beforeEffect?.('ordinary');
  tree.owned=true;
  ensure(ws.cwd===cwd && !state.trees.some(t=>t.workspaceId===ws.workspaceId),mismatch);
  tree.workspaceId=ws.workspaceId;
  verifyTree(tree);
  state.pending=state.pending.filter(p=>p.id!==token);
  ctx.save();
  return tree;
}

// A lost creation response permits lookup, never a second create or an
// ownership claim for cleanup. Keep unexpected files and ambiguous bindings.
export async function reconcileWorkspaces(ctx,adapter) {
  const {state}=ctx;
  verifyPendingTrees(state);
  for (const tree of state.trees) {
    if (!state.pending.some(p=>p.kind==='workspace' && p.id===tree.token)) continue;
    ensure(!tree.removed && !tree.archived,mismatch);
    if (!tree.creation) {
      ensure(!tree.workspaceId && !tree.owned && !state.delivery && state.origin &&
        adapter.createTemporary && adapter.archiveTemporary && adapter.lookupWorkspace,mismatch);
      checkBase(state);
      if (!tree.binding || !tree.current) bindTree(ctx,tree,true);
      verifyTree(tree);
      synchronize(ctx,tree);
      await createWorkspace(ctx,adapter,tree);
      continue;
    }
    const {authority,hostId,existing}=tree.creation;
    ensure(process.env.FABRICA_ROUTING_HOST_ID===hostId,mismatch);
    const home=paseoHome();
    const ws=await adapter.locateTemporary(tree.cwd);
    ensure(!existing.includes(sha(ws.workspaceId)) &&
      !state.trees.some(t=>t!==tree && t.workspaceId===ws.workspaceId) &&
      (!tree.workspaceId || tree.workspaceId===ws.workspaceId),mismatch);
    await verifyRoutingIdentity(adapter,{authority},tree.cwd,ws.workspaceId,home);
    ctx.beforeEffect?.('ordinary');
    verifyTree(tree);
    ensure(!state.delivery && !git(tree.cwd,'ls-files','--others','--ignored','--exclude-standard'),mismatch);
    tree.workspaceId=ws.workspaceId;
    state.pending=state.pending.filter(p=>p.id!==tree.token);
    ctx.save();
  }
}

export function captureTree(state,job) {
  const tree=state.trees.find(t=>t.id===job.sliceId);
  ensure(tree.cwd===job.cwd && tree.workspaceId===job.workspaceId &&
    digest(fingerprint(job.cwd))===digest(tree.binding),mismatch);
  const current=inventory(job.cwd);
  ensure(current.digest===job.output,mismatch);
  const files=derived(job.cwd,job.base,current,job.writes);
  tree.current=current;
  return files;
}

export async function cleanup(ctx,adapter) {
  const {state}=ctx;
  for (const tree of state.trees) {
    if (tree.removed) continue;
    try {
      ensure(tree.owned && tree.creation && !tree.creation.existing.includes(sha(tree.workspaceId)) &&
        tree.creation.hostId===process.env.FABRICA_ROUTING_HOST_ID && !tree.archived,mismatch);
      await verifyRoutingIdentity(adapter,tree.creation,tree.cwd,tree.workspaceId,paseoHome());
      verifyTree(tree);
      const clean=()=>!git(tree.cwd,'status','--porcelain=v1','--untracked-files=all','--ignored=matching');
      ensure(clean(),mismatch);
      ctx.confirm();
      ensure(await adapter.archiveTemporary(tree.cwd,tree.workspaceId),mismatch);
      tree.archived=true;
      ctx.save();
      verifyTree(tree);
      ensure(clean(),mismatch);
      git(state.root,'worktree','remove','--',tree.cwd);
      tree.removed=true;
    } catch {
      state.pending.push({kind:'workspace',id:tree.token,reason:'RECOVERY_REQUIRED'});
    }
    ctx.save();
  }
}
