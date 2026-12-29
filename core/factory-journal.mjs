import { routingTransition, terminal, settled } from './routing-transition.mjs';
import { confirmRouting } from './routing-absence.mjs';
import { routingErrorCode } from './routing-authority.mjs';
import fs from 'node:fs';
import { isDeepStrictEqual as same } from 'node:util';
import { hostname } from 'node:os';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { inheritJournalEvidence, inventory, journalPosition, journalScope, openRun, runsDirectory, scopedFile, syncDirectory, verifySliceBase } from './store.mjs';
import { parseRoutingJson, fields, hash, list } from './routing-schema.mjs';
import { readOperationalSource as readSource, readRoutingCheckpoint } from './routing-config.mjs';
import { digest, ensure, sha, text } from './factory-config.mjs';
import { changes, derived, proposalPath } from './factory-state.mjs';
import { last } from './factory-scheduler.mjs';
import { globalProofs, staleProofs, refute } from './factory-proof.mjs';

const recovery = 'RECOVERY_REQUIRED';
const conflict = 'INTEGRATION_CONFLICT';
const invalid = 'PROPOSAL_INVALID';
const identity = s => s.dev+':'+s.ino;
const prefix = state => '.factory/runs/'+state.runId+'/journal/';
export const candidate = state => state.trees.find(t=>t.id==='global')?.cwd ?? state.root;
export { changes, derived };

// Opening a run captures the product too. Serialize that capture with the
// journal so even a new run cannot adopt a partially applied batch.
function openingSeal(root,record) {
  return digest([root,directoryId(root),record]);
}

// Sem checkpoint, a trava não contém o plano. A consulta nunca cria diretórios.
export function openingStatus(run) {
  const {projectRoot:root,runId}=run;
  const lock=path.join(root,'.factory','runs','.integrator');
  try {
    if (run.read().version) return 'published';
    if (!statAt(lock)) {
      run.checkOpening();
      return 'missing';
    }
    directoryId(lock);
    ensure(same(fs.readdirSync(lock),['owner.json']));
    const old=checkOwner(readSource(path.join(lock,'owner.json')).toString(),
      {runId,host:hostname(),generation:0},false,root);
    if (!inactive(old.pid)) return 'opening';
    run.checkOpening();
    return 'abandoned';
  } catch { throw Error(recovery); }
}

export function openExclusive(root,runId,action) {
  const run=openRun(root,runId);
  const lock=path.join(runsDirectory(root),'.integrator');
  const owner={runId,host:hostname(),pid:process.pid,generation:0,batch:randomUUID()};
  const status=openingStatus(run);
  ensure(status!=='published','ROUTING_RESERVATION_CONFLICT');
  ensure(status!=='opening',recovery);
  let token;
  try {
    if (status==='abandoned') token=recoverOpening(run,lock,owner);
    else token=acquire(lock,{...owner,seal:openingSeal(root,owner)});
  } catch {
    if (openingStatus(run)==='published') throw Error('ROUTING_RESERVATION_CONFLICT');
    throw Error(recovery);
  }
  const lockId=directoryId(lock);
  let uncertain=false;
  function confirm(staging) {
    try {
      ensure(lockId===directoryId(lock) && same(fs.readdirSync(lock),['owner.json']) &&
        readSource(path.join(lock,'owner.json'))?.toString()===token);
      run.checkOpening(staging);
    } catch {
      uncertain=true;
      throw Error(recovery);
    }
  }
  syncDirectory(path.dirname(lock));
  confirm();
  try { return action(confirm,run); }
  finally { if (!uncertain) release(lock,token); }
}

// Uma tentativa atrasada disputa um nome irmão, nunca o marcador já
// liberado pelo sucessor. A reserva não substitui a posse de .integrator.
function recoverOpening(run,lock,owner) {
  const root=run.projectRoot;
  const file=path.join(lock,'owner.json');
  const prior=readSource(file).toString();
  checkOwner(prior,owner,true,root);
  const lockId=directoryId(lock), priorId=fileId(file);
  let key=digest([root,directoryId(root),lockId,priorId,prior]);
  let gate=path.join(path.dirname(lock),'.opening-'+key);
  // Uma queda não libera um nome para reutilização. Conservar a prova
  // anterior e derivar o mesmo próximo nome para todos os concorrentes.
  while (statAt(gate)) {
    directoryId(gate);
    ensure(same(fs.readdirSync(gate),['owner.json']));
    const record=readSource(path.join(gate,'owner.json')).toString();
    ensure(checkOwner(record,owner,true,root).replaces===key);
    key=sha(record);
    gate=path.join(path.dirname(lock),'.opening-'+key);
  }
  const reservation={...owner,replaces:key};
  const token=acquire(gate,{...reservation,seal:openingSeal(root,reservation)});
  try {
    ensure(directoryId(lock)===lockId && fileId(file)===priorId &&
      readSource(file).toString()===prior && openingStatus(run)==='abandoned');
    return takeOver(run,lock,owner,false,{lockId,priorId,prior});
  } finally {
    release(gate,token);
  }
}

function writeOwner(file,token) {
  fs.writeFileSync(file,token,{flag:'wx',flush:true});
  ensure(readSource(file)?.toString()===token,recovery);
}

// Publish and retire a complete directory. Never rename over an existing
// empty directory (allowed on POSIX), or infer ownership from a token prefix.
function acquire(lock,owner) {
  const token=JSON.stringify(owner);
  const dir=lock+'-'+owner.batch;
  const file=path.join(dir,'owner.json');
  ensure(!fs.lstatSync(lock,{throwIfNoEntry:false}),recovery);
  fs.mkdirSync(dir);
  const directory=directoryId(dir);
  let ownerId;
  try {
    writeOwner(file,token);
    ownerId=fileId(file);
    syncDirectory(dir);
    ensure(directoryId(dir)===directory && fs.readdirSync(dir).length===1 &&
      !fs.lstatSync(lock,{throwIfNoEntry:false}),recovery);
    fs.renameSync(dir,lock);
  } catch {
    const record=readSource(file);
    if (record?.toString()===token) fs.unlinkSync(file);
    if (!fs.readdirSync(dir).length) fs.rmdirSync(dir);
    throw Error(recovery);
  }
  const published=path.join(lock,'owner.json');
  ensure(directoryId(lock)===directory && fileId(published)===ownerId &&
    readSource(published)?.toString()===token,recovery);
  return token;
}

function release(lock,token) {
  const dir=lock+'-'+randomUUID();
  ensure(fs.readdirSync(lock).length===1 && readSource(path.join(lock,'owner.json'))?.toString()===token,recovery);
  fs.renameSync(lock,dir);
  const file=path.join(dir,'owner.json');
  ensure(readSource(file)?.toString()===token,recovery);
  fs.unlinkSync(file);
  fs.rmdirSync(dir);
}

function inactive(pid) {
  try { process.kill(pid,0); return false; }
  catch (error) {
    if (error.code==='ESRCH') return true;
    throw error;
  }
}

function checkOwner(record,owner,dead,root) {
  const old=parseRoutingJson(Buffer.from(record));
  fields(old,{runId:v=>v===owner.runId,host:v=>v===owner.host,
    batch:v=>typeof v==='string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(v),
    generation:v=>Number.isSafeInteger(v) && v>=0 && v<=owner.generation,
    pid:v=>Number.isSafeInteger(v) && v>0},{replaces:hash,seal:hash});
  // Só uma geração já publicada permite retomar um proprietário legado sem selo.
  if (owner.generation===0 || old.seal) {
    const {seal,...body}=old;
    ensure(old.generation===0 && seal===openingSeal(root,body));
  }
  if (dead) ensure(inactive(old.pid));
  return old;
}

const statAt=file=>fs.lstatSync(file,{bigint:true,throwIfNoEntry:false});
const fileId=file=>{
  const stat=statAt(file);
  ensure(stat?.isFile() && stat.nlink===1n);
  return identity(stat);
};
const directoryId=dir=>{
  const stat=statAt(dir);
  ensure(stat?.isDirectory() && fs.realpathSync(dir)===dir);
  return identity(stat);
};

// A private sibling holds a second name for the unpublished inode. The
// pending record remains authoritative until the real owner write is
// synchronized and verified. Neither empty bytes nor a prefix prove origin.
function takeOver(run,lock,owner,pending,opening) {
  const lockId=directoryId(lock);
  ensure(fs.readdirSync(lock).every(name=>['owner.json','pending.json','takeover'].includes(name)));
  const claim=path.join(lock,'takeover');
  const pendingFile=path.join(lock,'pending.json');
  const ownerFile=path.join(lock,'owner.json');
  const released=readSource(pendingFile)?.toString();
  const pendingId=released===undefined?null:fileId(pendingFile);
  if (released!==undefined) {
    ensure(pending);
    checkOwner(released,owner,false,run.projectRoot);
    owner.replaces=sha(released);
  }
  const parent=path.dirname(lock);
  const area=batch=>path.join(parent,'.takeover-'+batch);
  const closing=batch=>area(batch)+'-closing';
  function guard() {
    if (owner.generation===0) run.checkOpening();
    ensure(directoryId(lock)===lockId && readSource(pendingFile)?.toString()===released &&
      (!pendingId || fileId(pendingFile)===pendingId) && run.read().version===owner.generation);
  }

  // A short write is admissible only on the recorded inode. Content alone
  // never establishes ownership, even if it matches the entire token.
  function checkSlot(slot,transfer,record,other) {
    ensure(other ? linked(slot,transfer.slot,other) : fileId(slot)===transfer.slot);
    const expected=Buffer.from(JSON.stringify(record));
    const size=statAt(slot).size;
    ensure(size<=expected.length && (!transfer.prior || size===BigInt(expected.length)) &&
      fs.readFileSync(slot).equals(expected.subarray(0,Number(size))));
    ensure(other ? linked(slot,transfer.slot,other) : fileId(slot)===transfer.slot);
  }

  // Fence delayed renames of owner.json BEFORE freeing the claim. Neither
  // the partial write destination nor the retirement destination is reused.
  function retire(batch,transfer,receipt) {
    const dir=closing(batch);
    const name=batch+'.json';
    const retired=path.join(dir,'retired');
    const cleanup=dir+'-'+randomUUID();
    if (statAt(area(batch))) {
      ensure(directoryId(area(batch))===transfer.area && !statAt(dir));
      fs.renameSync(area(batch),dir);
      syncDirectory(parent);
    }
    ensure(directoryId(dir)===transfer.area && directoryId(claim)===transfer.claim && fs.readdirSync(claim).length===1 &&
      readSource(path.join(claim,name))?.toString()===receipt && !statAt(retired));
    const markerId=fileId(path.join(claim,name));
    fs.renameSync(claim,retired);
    syncDirectory(lock);
    syncDirectory(dir);
    ensure(directoryId(retired)===transfer.claim && !statAt(cleanup));
    fs.renameSync(dir,cleanup);
    syncDirectory(parent);
    const marker=path.join(cleanup,'retired',name);
    const verifyRetired=()=>ensure(directoryId(cleanup)===transfer.area &&
      directoryId(path.dirname(marker))===transfer.claim && fs.readdirSync(path.dirname(marker)).length===1 &&
      fileId(marker)===markerId && readSource(marker)?.toString()===receipt);
    verifyRetired();
    ensure(fs.readdirSync(cleanup).every(n=>['retired','slot','interrupted'].includes(n)));
    const slot=path.join(cleanup,'slot');
    const interrupted=path.join(cleanup,'interrupted');
    const {transfer:binding,...record}=parseRoutingJson(Buffer.from(receipt));
    ensure(record.batch===batch && digest(binding)===digest(transfer));
    if (statAt(interrupted)) {
      checkSlot(slot,transfer,record,interrupted);
      fs.unlinkSync(interrupted);
    }
    if (statAt(slot)) {
      verifyRetired();
      checkSlot(slot,transfer,record);
      fs.unlinkSync(slot);
    }
    syncDirectory(cleanup);
    verifyRetired();
    fs.unlinkSync(marker);
    fs.rmdirSync(path.dirname(marker));
    if (!fs.readdirSync(cleanup).length) fs.rmdirSync(cleanup);
  }

  function linked(slot,id,other=ownerFile) {
    const a=statAt(slot), b=statAt(other);
    return a?.isFile() && b?.isFile() && a.nlink===2n && b.nlink===2n &&
      identity(a)===id && identity(b)===id;
  }
  if (statAt(claim)) {
    const claimId=directoryId(claim);
    const entries=fs.readdirSync(claim);
    ensure(entries.length===1 && /^[a-f0-9-]{36}\.json$/.test(entries[0]));
    const marker=path.join(claim,entries[0]);
    const receipt=readSource(marker).toString();
    const {transfer,...record}=parseRoutingJson(Buffer.from(receipt));
    const old=checkOwner(JSON.stringify(record),owner,true,run.projectRoot);
    const dir=statAt(area(old.batch))?area(old.batch):closing(old.batch);
    ensure(entries[0]===old.batch+'.json' && transfer.lock===lockId && transfer.claim===claimId &&
      transfer.area===directoryId(dir) && transfer.root===run.projectRoot);
    guard();
    const slot=path.join(dir,'slot');
    const interrupted=path.join(dir,'interrupted');
    ensure(fs.readdirSync(dir).every(n=>n==='slot' || n==='interrupted'));
    if (statAt(interrupted)) {
      ensure(!statAt(ownerFile) && pendingId && linked(slot,transfer.slot,interrupted));
      checkSlot(slot,transfer,record,interrupted);
    } else if (statAt(slot)) {
      checkSlot(slot,transfer,record,linked(slot,transfer.slot)?ownerFile:undefined);
    }
    if (released!==undefined) {
      ensure(old.replaces===owner.replaces && transfer.pending===pendingId);
      if (linked(slot,transfer.slot)) {
        ensure(dir===area(old.batch) && readSource(marker).toString()===receipt &&
          directoryId(claim)===claimId && !statAt(interrupted));
        fs.renameSync(ownerFile,interrupted);
        syncDirectory(lock);
        syncDirectory(dir);
        ensure(linked(slot,transfer.slot,interrupted));
      }
    }
    const current=readSource(ownerFile)?.toString();
    if (current!==undefined) {
      checkOwner(current,owner,true,run.projectRoot);
      ensure(current===JSON.stringify(record) && transfer.slot===fileId(ownerFile) ||
        transfer.prior===fileId(ownerFile) && (released!==undefined || old.replaces===sha(current)));
    } else ensure(released!==undefined);
    retire(old.batch,transfer,receipt);
  }

  const prior=readSource(ownerFile)?.toString();
  const priorId=prior===undefined?null:fileId(ownerFile);
  if (opening) ensure(opening.lockId===lockId && opening.priorId===priorId && opening.prior===prior);
  ensure(released!==undefined || prior!==undefined);
  if (prior!==undefined) {
    const old=checkOwner(prior,owner,true,run.projectRoot);
    if (released!==undefined) ensure(old.replaces===owner.replaces);
    else owner.replaces=sha(prior);
  }
  if (owner.generation===0) owner.seal=openingSeal(run.projectRoot,owner);
  const token=JSON.stringify(owner);
  const dir=area(owner.batch);
  const staging=path.join(dir,'claim');
  const slot=path.join(dir,'slot');
  fs.mkdirSync(dir);
  fs.mkdirSync(staging);
  const claimId=directoryId(staging);
  fs.writeFileSync(slot,priorId?token:'',{flag:'wx',flush:true});
  const slotId=fileId(slot);
  const transfer={root:run.projectRoot,lock:lockId,area:directoryId(dir),claim:claimId,
    pending:pendingId,prior:priorId,slot:slotId};
  const receipt=JSON.stringify({...owner,transfer});
  const name=owner.batch+'.json';
  writeOwner(path.join(staging,name),receipt);
  syncDirectory(staging);
  syncDirectory(dir);
  syncDirectory(parent);
  ensure(!statAt(claim));
  if (owner.generation===0) {
    guard();
    ensure(readSource(ownerFile)?.toString()===prior && fileId(ownerFile)===priorId);
  }
  fs.renameSync(staging,claim);
  try {
    syncDirectory(lock);
    guard();
    ensure(directoryId(claim)===claimId && readSource(path.join(claim,name)).toString()===receipt &&
      readSource(ownerFile)?.toString()===prior && fileId(slot)===slotId);
    if (!priorId) {
      fs.linkSync(slot,ownerFile);
      try {
        ensure(linked(slot,slotId));
        fs.writeFileSync(ownerFile,token,{flag:'r+',flush:true});
        ensure(linked(slot,slotId) && fs.readFileSync(slot,'utf8')===token);
      } catch (error) {
        if (linked(slot,slotId)) fs.unlinkSync(ownerFile);
        throw error;
      }
      fs.unlinkSync(slot);
    } else {
      ensure(readSource(slot).toString()===token && fileId(ownerFile)===priorId);
      fs.renameSync(slot,ownerFile);
    }
    syncDirectory(dir);
    syncDirectory(lock);
    guard();
    ensure(fileId(ownerFile)===slotId && readSource(ownerFile).toString()===token);
    if (released!==undefined) {
      fs.unlinkSync(pendingFile);
      syncDirectory(lock);
    }
    return token;
  } finally {
    // A failed unlink must leave the durable marker together with the
    // two names of the unpublished inode for the next recovery.
    if (!linked(slot,slotId)) retire(owner.batch,transfer,receipt);
  }
}

// A divergent prefix cannot authorize a write. Replay only the linked
// contradiction on the detached winner and require the entire CAS to match.
function verifyRefutation(prior,state,{initial,original,evidence}) {
  const j=prior.jobs.find(job=>job.assignmentId===original.assignmentId);
  const {observation:o,confirmedId,endedAt}=evidence;
  ensure(j && terminal(j) && !settled(j) && j.executionAttempt===original.executionAttempt &&
    j.sliceId===original.sliceId,conflict);
  const response=o && terminal(o) && typeof o.text==='string' ? sha(o.text) : null;
  const decision=routingTransition(prior,j,initial,original,false,evidence,response);
  if (decision.job?.conflictDigest) {
    refute(prior,j,'ROUTING_COLLECTION_INCONCLUSIVE',{
      conflictDigest:sha(JSON.stringify([confirmedId,o.state,o.text])),endedAt});
  } else {
    ensure(evidence.contradictory && !j.executionProof.invalidated && decision.job?.executionProof?.invalidated,conflict);
    refute(prior,j,'ROUTING_IDENTITY_UNVERIFIED',{endedAt});
  }
  ensure(same(prior,state),conflict);
}

// Lock the physical root across runs. A surviving owner record is never expired by age.
export async function exclusive(run,action,resuming=false,snapshot=run.read()) {
  const initial = snapshot.value;
  ensure([3,4].includes(initial?.routing?.version) && initial.root===run.projectRoot && initial.runId===run.runId,'ROUTING_RUN_INELIGIBLE');
  const root = run.projectRoot;
  const lock = path.join(root,'.factory','runs','.integrator');
  const owner = {runId:run.runId,host:hostname(),pid:process.pid,generation:snapshot.version,batch:randomUUID()};
  const ownerFile = path.join(lock,'owner.json');
  const pendingFile=path.join(lock,'pending.json');
  let token;
  let pending=initial.pending.some(p=>p.kind==='file');
  if (fs.lstatSync(lock,{throwIfNoEntry:false})) {
    try {
      ensure(resuming);
      token=takeOver(run,lock,owner,pending);
    } catch { throw Error(recovery); }
  } else token=acquire(lock,owner);
  try {
    syncDirectory(lock);
    syncDirectory(path.dirname(lock));
    // Only operate on the fresh, pinned checkpoint read under the lock.
    ensure(readSource(ownerFile)?.toString()===token,recovery);
    const read=()=>readRoutingCheckpoint(run,'ROUTING_RESERVATION_CONFLICT');
    const {version,value:state}=read();
    ensure(version===snapshot.version && state.integrity===initial.integrity,'ROUTING_RESERVATION_CONFLICT');
    let published;
    const context = {state,version:snapshot.version,resuming,
      facts() {
        const tip=read();
        ensure(tip.version===this.version && tip.value.integrity===state.integrity,'ROUTING_RESERVATION_CONFLICT');
        return run.transitions(tip).flatMap(row=>row.facts);
      },
      // Only collection may reconsider a winner under the same owner. Keep
      // the outer state reference held by resume, never a losing job or field.
      refresh() {
        ensure(readSource(ownerFile)?.toString()===token,recovery);
        const next=read();
        if (next.version===this.version) return false;
        ensure(next.version>this.version && next.value.rootId.join(':')===initial.rootId.join(':') &&
          next.value.routing.digest===initial.routing.digest,'ROUTING_RESERVATION_CONFLICT');
        verifySliceBase(next.value);
        pending=next.value.pending.some(p=>p.kind==='file');
        ensure(!pending,recovery);
        for (const key of Object.keys(state)) if (!Object.hasOwn(next.value,key)) delete state[key];
        Object.assign(state,next.value);
        inheritJournalEvidence(state,next.value);
        this.version=next.version;
        return true;
      },
      save(observed,{dispatch=false,facts=[]}={}) {
        ensure(readSource(ownerFile)?.toString()===token,recovery);
        const next=state.pending.some(p=>p.kind==='file');
        let publishing=false;
        try {
          try { processingEvidence(state); }
          catch (error) {
            // A conflicting terminal still invalidates the original even
            // on a divergent prefix. It cannot advance the journal.
            if (pending || next || !observed) throw error;
            const prior=read();
            if (prior.version===this.version) verifyRefutation(prior.value,state,observed);
            // A newer winner must still go through the normal CAS retry.
          }
          publishing=true;
          const saved=run.save(state,this.version,{facts});
          this.version=saved.version;
          published=saved;
          // Further observations in this operation validate the same live
          // objects against the generation that recorded the preceding one.
          const {generation,previous,integrity}=saved.value;
          Object.assign(state,{generation,previous,integrity});
          if (saved.value.transition) state.transition=structuredClone(saved.value.transition);
          inheritJournalEvidence(state,saved.value);
        }
        catch (error) {
          // Publication may have succeeded even if the durability sync failed.
          pending=pending || next;
          if (error?.code==='CHECKPOINT_STALE_VERSION') {
            const winner=read();
            pending=winner.value.pending.some(p=>p.kind==='file');
            ensure(winner.version>this.version,'ROUTING_RESERVATION_CONFLICT');
          } else if (pending) {
            try { pending=run.read().value.pending.some(p=>p.kind==='file'); } catch {}
          }
          // Only the dispatch CAS has this failure contract. Keep owner
          // and journal vetoes intact, and let collection handle its races.
          if (dispatch && publishing && routingErrorCode(error)!=='ROUTING_CHECKPOINT_INVALID')
            throw Error('ROUTING_RESERVATION_CONFLICT');
          throw error;
        }
        pending=next;
        this.onCheckpoint?.(published);
      },
      confirm() {
        ensure(readSource(ownerFile)?.toString()===token,recovery);
        ensure(run.read().version===this.version,'ROUTING_RESERVATION_CONFLICT');
      },
      async publishReservation(job) {
        if (!this.onReservation || state.routing.kind!=='real' || state.routing.rule!==2) return;
        this.durable(job);
        ensure(!pending && !state.pending.some(p=>p.kind==='file'),recovery);
        release(lock,token);
        token=undefined;
        try { await this.onReservation(); }
        finally {
          token=acquire(lock,{...owner,generation:this.version,batch:randomUUID()});
          syncDirectory(lock);
          syncDirectory(path.dirname(lock));
        }
        // Um concorrente pode ter retomado a demanda durante a publicação.
        // Só o dono da mesma reserva e do mesmo corte pode iniciar o efeito.
        this.durable(job);
        const tip=read();
        ensure(tip.version===this.version && tip.value.integrity===state.integrity &&
          same(tip.value.jobs.at(-1),job),'ROUTING_RESERVATION_CONFLICT');
      },
      durable(job) {
        ensure(readSource(ownerFile)?.toString()===token,recovery);
        confirmRouting(run,this.version);
        // confirm pins and rereads the whole chain. Match the detached
        // reservation returned by this emitter's CAS, never a later job.
        if (job) ensure(published?.version===this.version && same(published.value.jobs.at(-1),job),
          'ROUTING_RESERVATION_CONFLICT');
      }};
    verifySliceBase(state);
    const stat = fs.lstatSync(root,{bigint:true});
    ensure(identity(stat)===state.rootId.join(':'),conflict);
    try { return await action(context); }
    catch (error) {
      // Não persistir as mutações em memória de uma operação recusada.
      // Registrar apenas o veto de política sobre a última geração confirmada.
      if (error.message==='ROUTING_LIVE_VETO' && token && !pending && state.routing.rule===2) {
        const current=read();
        context.confirm();
        const reason=['limit','capacity','workspace','targets'].includes(error.reason) ? error.reason : 'policy';
        const prior=current.value.liveVeto;
        if (prior?.generation!==context.version || prior.reason!==reason) {
          current.value.liveVeto={generation:context.version+1,reason};
          const saved=run.save(current.value,context.version);
          context.onCheckpoint?.(saved);
        }
      }
      throw error;
    }
  } finally {
    if (pending) {
      // Transfer the already durable claim without needing a fresh write
      // on a full volume. Only this run's resume can reclaim it.
      ensure(readSource(ownerFile)?.toString()===token && fs.readdirSync(lock).length===1,recovery);
      fs.renameSync(ownerFile,pendingFile);
      syncDirectory(lock);
    } else if (token!==undefined) release(lock,token);
  }
}

function stream(root,file,destination,mode) {
  return streamFile(()=>scopedFile(root,file),destination,mode);
}

function streamFile(inspect,destination,mode) {
  const source = inspect();
  ensure(source?.stat,invalid);
  const fd = fs.openSync(source.absolute,'r');
  let out;
  try {
    const before = fs.fstatSync(fd,{bigint:true});
    ensure(identity(before)===identity(source.stat),invalid);
    const hash = createHash('sha256'), buf = Buffer.alloc(Number(before.size<65536n?before.size+1n:65536n));
    if (destination) out=fs.openSync(destination,'wx',mode);
    let size=0;
    for (;;) {
      const n=fs.readSync(fd,buf,0,buf.length);
      if (!n) break;
      size+=n;
      ensure(size<=before.size,invalid);
      hash.update(buf.subarray(0,n));
      if (destination) ensure(fs.writeSync(out,buf,0,n)===n,recovery);
    }
    const after=inspect().stat;
    ensure(identity(after)===identity(before) && BigInt(size)===before.size &&
      after.ctimeNs===before.ctimeNs && after.mtimeNs===before.mtimeNs,invalid);
    if (destination) {
      if (process.platform!=='win32') fs.fchmodSync(out,mode);
      fs.fsyncSync(out);
      syncDirectory(path.dirname(destination));
    }
    return {size,hash:hash.digest('hex'),id:identity(before),mode:Number(before.mode&511n),
      ...(destination && {created:identity(fs.fstatSync(out,{bigint:true}))})};
  } finally {
    fs.closeSync(fd);
    if (out!==undefined) fs.closeSync(out);
  }
}

export function manifestFor(state,job) {
  const folder=proposalPath(job);
  const file=scopedFile(state.root,folder+'/manifest.json');
  ensure(file?.stat,invalid);
  const bytes=readSource(file.absolute);
  ensure(sha(bytes)===job.result.manifestHash,invalid);
  const m=parseRoutingJson(bytes);
  fields(m,{version:v=>v===1,assignment:v=>v===job.assignmentId,revision:v=>v===job.revision,
    files:list(f=>fields(f,{path:text,before:v=>v===null||hash(v),after:hash,size:n=>Number.isSafeInteger(n)&&n>=0}))});
  return m.files.map((entry,i)=>{
    ensure(job.writes.includes(entry.path) && (!i || entry.path>m.files[i-1].path) &&
      entry.before!==entry.after && entry.before===(job.base.files[entry.path]??null),invalid);
    return {...entry,source:state.root,file:folder+'/payload/'+i};
  });
}

// The editable proposal lives outside the product inventory. Check its
// bytes on collection as well as when staging the immutable batch.
export function verifyProposal(state,job) {
  const entries=manifestFor(state,job);
  for (const entry of entries) {
    const data=stream(entry.source,entry.file);
    ensure(data.hash===entry.after && data.size===entry.size,invalid);
  }
  return entries;
}

// Inverter estritamente o delta capturado do GREEN. Uma criação só
// precisa ser retirada para o backup privado, sem criar um arquivo vazio.
export function restoration(state,failed) {
  return failed.manifest.map(({path,before,after})=>{
    ensure(failed.writes.includes(path) && before===(failed.base.files[path]??null),conflict);
    return {path,file:path,source:before===null?failed.cwd:candidate(state),before:after,after:before};
  });
}

// Copy the entire batch out of author control before the first product write.
export function stage(ctx,root,base,groups) {
  const {state}=ctx;
  ctx.confirm();
  ctx.beforeEffect?.('ordinary');
  ensure(inventory(root).digest===base.digest,conflict);
  const seen=new Set();
  ensure(groups.length && !state.pending.some(p=>p.kind==='file'),recovery);
  const batch=randomUUID();
  const rows=[];
  for (const {assignmentId,files} of groups) {
    ensure(files.length,invalid);
    for (const entry of files) {
      const {path:file,before,after}=entry;
      ensure(!seen.has(file) && before===(base.files[file]??null) && before!==after,conflict);
      seen.add(file);
      const name=prefix(state)+batch+'/'+rows.length;
      const output=scopedFile(state.root,name+'.data',true);
      let data;
      try {
        data=stream(entry.source,entry.file,output.absolute,0o600);
        ensure(data.hash===(after??before) && (entry.size===undefined||entry.size===data.size),invalid);
      } catch (error) {
        // Attribute a changed source, never a failure of the destination disk.
        if (entry.size!==undefined) {
          try {
            const source=stream(entry.source,entry.file);
            ensure(source.hash===after && source.size===entry.size,invalid);
          } catch { throw Object.assign(Error(invalid),{assignmentId}); }
          if (error.message===invalid) throw Object.assign(error,{assignmentId});
        }
        throw error;
      }
      const original=before===null ? null : stream(root,file);
      ensure(!original || original.hash===before,conflict);
      rows.push({batch,baseDigest:base.digest,assignmentId,root,file,before,after,name,original,stagedId:data.created,
        mode:original?.mode??0o644,status:'STAGED'});
    }
  }
  // The first backup intent can be published with the complete batch.
  if (rows[0].original) rows[0].intent='backup';
  state.journal.push(...rows);
  state.pending.push({kind:'file',id:batch,reason:recovery});
  verifyPrefix(state);
  ctx.save();
  return rows;
}

function move(root,file,destRoot,dest,expected) {
  const from=scopedFile(root,file), to=scopedFile(destRoot,dest,true);
  ensure(!to.stat && from?.stat && identity(from.stat)===expected.id && stream(root,file).hash===expected.hash,recovery);
  fs.renameSync(from.absolute,to.absolute);
  syncDirectory(path.dirname(to.absolute));
  syncDirectory(path.dirname(from.absolute));
  const moved=stream(destRoot,dest);
  ensure(moved.hash===expected.hash && moved.id===expected.id,recovery);
}

// Recover only effects identified by the journal. Content equality alone never
// establishes ownership of a recreated destination.
export function inspectBatch(state,rows,base,scope) {
  const files={...base.files};
  const root=rows[0].root;
  // Check the last live identity even for independent paths outside this
  // application. Sibling proposals may still have their originals in place.
  const latest=new Map();
  if (!scope) for (const r of state.journal) if (r.root===root) latest.set(r.file,r);
  const applying=new Set(rows);
  for (const r of latest.values()) {
    if (applying.has(r)) continue;
    ensure(!r.intent && r.status!=='BACKED_UP',conflict);
    const expected=r.status==='RESTORED'?r.restored:r.status==='STAGED'?r.original:r.output;
    const actual=scopedFile(root,r.file)?.stat;
    ensure(expected ? actual && identity(actual)===expected.id : !actual,conflict);
  }
  for (const r of rows) {
    if (r.status==='STAGED') ensure(!r.intent || r.intent==='backup',recovery);
    if (r.status==='RESTORED') ensure(!r.intent,recovery);
    const name=scope?path.basename(r.name):r.name;
    const material=journalFiles(state,r,scope);
    const staged=material.read(name+'.data');
    ensure(staged.id===r.stagedId && staged.hash===(r.after??r.before) && r.root===root,recovery);
    const backup=name+'.backup';
    const saved=material.stat(backup);
    const live=scopedFile(root,r.file)?.stat;
    if (saved) {
      const copy=material.read(backup);
      ensure(copy.id===r.original?.id && copy.hash===r.before && copy.mode===r.original.mode,recovery);
    }
    if (r.status==='STAGED' && !saved) {
      ensure((r.before===null ? !live : live && identity(live)===r.original.id &&
        stream(root,r.file).hash===r.before),recovery);
      continue;
    }
    ensure(Boolean(saved)===Boolean(r.original),recovery);
    if (r.status==='RESTORED') {
      verifyMaterial(material,name,r);
      ensure(r.original ? live && identity(live)===r.restored?.id : !live,recovery);
      continue;
    }
    if (r.after===null) {
      ensure(saved && !live && (r.status==='COMMITTED' && !r.intent ||
        r.status==='STAGED' && r.intent==='backup'),recovery);
      delete files[r.file];
      continue;
    }
    if (r.status==='COMMITTED' && ['undo','restore'].includes(r.intent) &&
        material.stat(name+'.rejected')) {
      const rejected=material.read(name+'.rejected');
      ensure(rejected.id===r.output.id && rejected.hash===r.after,recovery);
      ensure(!live,recovery);
      delete files[r.file];
    } else if (r.status==='COMMITTED') {
      ensure((!r.intent || r.intent==='undo') && live && identity(live)===r.output.id && stream(root,r.file).mode===r.output.mode,recovery);
      Object.defineProperty(files,r.file,{value:r.after,enumerable:true,configurable:true});
    } else {
      ensure(!live && (r.status==='BACKED_UP' && r.intent==='create' ||
        r.status==='STAGED' && r.intent==='backup' && saved),recovery);
      delete files[r.file];
    }
  }
  ensure(!changes({files},inventory(root)).length,conflict);
}

// A committed file may have been legitimately superseded later in the
// graph. Only the last operation for a path describes its live identity.
export function verifyApplied(state,root,base) {
  const latest=new Map();
  for (const row of state.journal) if (row.root===root) latest.set(row.file,row);
  if (!latest.size) return;
  for (const row of latest.values()) {
    const expected=row.status==='RESTORED'?row.before:row.after;
    ensure(!row.intent && (base.files[row.file]??null)===expected,conflict);
  }
  inspectBatch(state,[...latest.values()],base);
}

// Rebuild a local edit from the captured inventory. A failed proof can
// supply bytes for the next attempt, never a green result.
function localOutput(job) {
  const files={...job.base.files};
  for (const e of job.manifest)
    Object.defineProperty(files,e.path,{value:e.after,enumerable:true,configurable:true});
  const output={files,digest:digest(files)};
  ensure(output.digest===job.output && same(changes(job.base,output),job.delta) &&
    same(derived(job.cwd,job.base,output,job.writes),job.manifest));
  return output;
}

function journalFiles(state,r,scope) {
  const inspect=file=>scope?scope.material(r.batch,file):scopedFile(state.root,file);
  return {stat:file=>inspect(file)?.stat,read:file=>streamFile(()=>inspect(file))};
}

function verifyMaterial({read,stat},name,r) {
  const data=read(name+'.data');
  ensure(data.id===r.stagedId && data.hash===(r.after??r.before));
  if (r.after===null) ensure(r.original && !r.output && r.status==='COMMITTED');
  else ensure(data.size===r.output.size && r.output.hash===r.after && r.output.id);
  if (r.original) {
    const backup=read(name+'.backup');
    ensure(backup.id===r.original.id && backup.hash===r.before && backup.mode===r.original.mode);
  } else ensure(!stat(name+'.backup'));
  if (r.status==='RESTORED') {
    const rejected=read(name+'.rejected');
    ensure(rejected.id===r.output.id && rejected.hash===r.after && rejected.mode===r.output.mode &&
      (r.original ? r.restored?.hash===r.before && r.restored.mode===r.original.mode && r.restored.id :
        !r.restored));
  }
}

// A rejection after a successful collection must also be supported by
// the proposal itself. A collection failure has no accepted result.
function processingEvidence(state) {
  const position=journalPosition(state);
  for (const j of state.jobs) {
    if (j.result?.status!=='PROPOSED' || j.diagnostic?.failureKind!==invalid) continue;
    let entries;
    try { entries=verifyProposal(state,j); }
    catch { continue; }
    ensure(!entries.length,conflict);
  }
  return position;
}

// Replay the expected operations in one global order. A pending batch has
// two frontiers: the last proved inventory and the physical state on disk.
export function verifySuccession(state,job) {
  const position=processingEvidence(state);
  const root=candidate(state);
  const shared=state.routing.parallelism.workspace==='shared';
  const rows=state.journal;
  const scope=rows.length && journalScope(state.root,state.runId);
  const pending=state.pending.filter(p=>p.kind==='file');
  ensure(pending.length<=1 && (!job || !pending.length));
  const transit=pending[0]?.id;
  const batches=new Set(), authors=new Set(), identities=new Map();
  let index=0, current=state.baseline;
  function live(cwd) {
    if (!identities.has(cwd)) identities.set(cwd,new Map());
    return identities.get(cwd);
  }

  // Only a local author can supersede a synchronized copy without a
  // journal row. Drop just the identities covered by its captured delta.
  function edit(j,base) {
    ensure(j.revision===base.digest);
    const output=localOutput(j);
    for (const file of j.delta) live(j.cwd).delete(file);
    authors.add(j.assignmentId);
    return output;
  }

  function consume(cwd,base,groups) {
    const start=index, batch=rows[index]?.batch;
    const applying=batch===transit && !!transit;
    ensure(batch && !batches.has(batch) && groups.length);
    batches.add(batch);
    const files={...base.files}, prior=live(cwd);
    let staged=false, undoing=false;
    let unfinished=false;
    for (const {assignmentId,entries,author,restored=false} of groups) {
      ensure(entries.length);
      if (author) {
        ensure(!author.refuted && !authors.has(assignmentId) && (!unfinished || !author.processed));
        if (author.processed) {
          ensure(restored ? author.valid===false : author.valid);
          authors.add(assignmentId);
        } else ensure(applying);
      }
      const open=applying && !author?.processed;
      for (const e of entries) {
        const r=rows[index++];
        const name=String(index-start-1);
        ensure(r.name===prefix(state)+batch+'/'+name && r.root===cwd && r.batch===batch && r.baseDigest===base.digest &&
          r.assignmentId===assignmentId && r.file===e.path && r.before===e.before &&
          r.after===e.after && (files[r.file]??null)===r.before);
        if (prior.has(r.file)) ensure(prior.get(r.file)?.id===r.original?.id &&
          (prior.get(r.file)?.hash??null)===r.before);
        if (open) {
          // Application proceeds forwards and rollback in reverse. Only
          // the boundary row can have an outstanding physical intent.
          if (restored) {
            ensure(r.status==='RESTORED' || !undoing && r.status==='COMMITTED');
            undoing ||= r.status==='RESTORED' || !!r.intent;
          } else {
            ensure(!['undo','restore'].includes(r.intent) && r.status!=='RESTORED');
            if (unfinished || staged) ensure(r.status==='STAGED' && !r.intent);
            staged ||= r.status!=='COMMITTED';
          }
          prior.delete(r.file);
        } else {
          ensure(!r.intent && r.status===(restored?'RESTORED':'COMMITTED'));
          if (!applying) verifyMaterial(journalFiles(state,r,scope),name,r);
          prior.set(r.file,restored?r.restored:r.output);
          if (r.after===null) delete files[r.file];
          else if (!restored) Object.defineProperty(files,r.file,{value:r.after,enumerable:true,configurable:true});
        }
      }
      if (author && !open && !restored && author.phase!=='SDD') ensure(author.proof.revision===digest(files));
      unfinished ||= open && !!author;
    }
    ensure(rows[index]?.batch!==batch);
    if (applying) {
      ensure(index===rows.length && !state.delivery);
      inspectBatch(state,rows.slice(start,index),base,scope);
    }
    return {files,digest:digest(files)};
  }

  // No reservation can join an open batch. Its journal position separates
  // preparations even when a rollback restored the exact input digest.
  function sharedPhase(attempts,ids,resumed=false) {
    const members=new Map();
    const entered=new Set(resumed?ids:[]);
    function flush() {
      const ordered=ids.map(id=>members.get(id)).filter(Boolean);
      members.clear();
      const writing=ordered.filter(j=>j.result?.status==='PROPOSED' && j.diagnostic?.failureKind!==invalid &&
        (j.processed || transit && rows[index]?.batch===transit));
      if (!writing.length) return;
      ensure(entered.size===ids.length && ordered.every(j=>j.processed || writing.includes(j)));
      current=consume(root,current,writing.map(author=>{
        ensure(author.result.status==='PROPOSED' && author.output===author.revision && !author.delta.length);
        return {assignmentId:author.assignmentId,author,entries:verifyProposal(state,author),
          restored:author.diagnostic?.failureKind==='PROOF_FAILED'};
      }));
    }
    let boundary;
    for (const j of attempts) {
      const at=position(j);
      ensure(at!==undefined);
      if (boundary!==undefined && at!==boundary) flush();
      boundary=at;
      const prior=members.get(j.sliceId);
      // Only attempts without an effect can be replaced at the same
      // position. Independent proposals still await that replacement.
      ensure(!prior || prior.state==='absent' || prior.diagnostic && prior.diagnostic.failureKind!=='PROOF_FAILED');
      ensure(at===index && j.revision===current.digest);
      entered.add(j.sliceId);
      if (j.result?.status==='BLOCKED') ensure(j.diagnostic?.failureKind==='BLOCKED' &&
        j.output===j.revision && !j.delta.length);
      members.set(j.sliceId,j);
    }
    flush();
  }

  if (state.routing.route==='full') {
    const draft=last(state,'draft');
    const required=state.phase!=='preparation'||state.waves.length;
    if (draft) ensure(draft.revision===state.baseline.digest);
    if (draft?.result?.status==='PROPOSED') {
      ensure(shared);
      sharedPhase([draft],['global']);
      if (draft.valid) ensure(same(draft.receipt,{status:'COMPLETE',sources:state.documents,
        manifestHash:draft.result.manifestHash,output:current.digest}));
      else ensure(!draft.receipt);
    } else if (draft?.valid) {
      ensure(!draft.receipt && draft.result.status==='COMPLETE' && same(draft.result.sources,state.documents));
      if (!shared) current=edit(draft,current);
      ensure(current.digest===draft.output && same(changes(state.baseline,current),draft.delta));
    }
    if (required || draft?.valid) ensure(draft.valid && !draft.stale && state.documents.every(f=>current.files[f]));
    for (const key of ['requirements','architecture']) {
      const reader=last(state,key);
      if (reader) ensure(draft.valid && reader.revision===current.digest);
      if (required || reader?.valid) ensure(reader.valid && !reader.stale && reader.output===current.digest &&
        !reader.delta.length && same(reader.result.sources,state.documents));
    }
  }

  const local=new Map(), integrated=new Map();
  const attempts=state.jobs.filter(j=>j.sliceId!=='global');
  let cursor=0;
  for (const wave of state.waves) {
    ensure(wave.ids.length && (wave.integrated || wave===state.waves.at(-1)));
    const base=current;
    const previous=integrated.get(wave.ids[0]);
    let reuse=false;
    if (previous) {
      const {red,green}=previous;
      const correction=green.stale;
      ensure(wave.ids.length===1 && correction.origin==='request' && correction.sliceId===green.sliceId &&
        correction.previousAssignmentId===green.assignmentId && correction.policyDigest===state.routing.digest &&
        correction.revision===base.digest && text(correction.reason));
      const link=j=>({...correction,previousAssignmentId:j.assignmentId});
      reuse=!same(red.stale,link(red));
      const original=reuse?green:red;
      const affected=staleProofs({slices:state.routing.graph,correction,changed:original.writes});
      const readers=globalProofs.map(key=>state.jobs.findLast(j=>j.routingKey===key && j.revision===base.digest)).filter(Boolean);
      ensure(readers.every(j=>same(j.stale,link(j))) &&
        readers.some(j=>j.diagnostic?.failureKind==='QUALITY_BLOCKED'));
      if (!wave.integrated) ensure(same(state.reopening,{...link(original),...affected}));
      for (const id of affected.sliceIds) if (id!==original.sliceId) {
        const consumer=integrated.get(id).green;
        ensure(wave.integrated ?
          same(consumer.revalidated,{correction:link(consumer),wave:wave.id,proofDigest:wave.proofDigest}) :
          same(consumer.stale,link(consumer)));
      }
      const first=attempts[cursor];
      if (first) ensure(first.previousAssignmentId===original.assignmentId &&
        first.retryReason?.reason===correction.reason && first.revision===base.digest);
    } else if (!wave.integrated) ensure(!state.reopening);
    const members=new Map();
    for (const id of wave.ids) {
      ensure(!members.has(id) && (!integrated.has(id)||previous) &&
        state.routing.graph.find(s=>s.id===id).dependsOn.every(d=>integrated.has(d)));
      const tree=state.trees.find(t=>t.id===id);
      if (!shared && previous) ensure(tree?.current && tree.binding && tree.workspaceId);
      const member={red:reuse?previous.red:undefined,output:base};
      members.set(id,member);
      if (shared || !tree?.current) continue;
      const before=local.get(id)??state.baseline;
      const entries=derived(root,before,base,[...state.tests,...state.sources,...state.documents]);
      if (entries.length) {
        // A newly bound workspace may still be waiting for its first sync.
        const preparing=state.pending.some(p=>p.kind==='workspace' && p.id===tree.token) && !tree.creation;
        if (preparing && !rows[index] && tree.current.digest===before.digest) member.output=before;
        else member.output=consume(tree.cwd,before,[{assignmentId:tree.token,entries}]);
      }
      local.set(id,member.output);
    }

    // Cada retorno a RED abre mais um par de fases na mesma onda.
    // Conservar os membros independentes e a ordem física do diário.
    const phases=reuse?['GREEN']:['RED','GREEN'];
    for (const repair of wave.repairs??[]) phases.push(repair,'GREEN');
    let resumed=false;
    for (const step of phases) {
      const repair=typeof step==='object'?step:null;
      const phase=repair?'RED':step;
      const ids=repair?[repair.sliceId]:wave.ids;
      if (repair) {
        const m=members.get(repair.sliceId);
        const failed=attempts.slice(0,cursor).findLast(j=>j.phase==='GREEN' && j.sliceId===repair.sliceId);
        ensure(state.routing.rule===2 && repair.phase==='GREEN' && repair.assignmentId===failed.assignmentId &&
          failed.revision===repair.revision && failed.processed && failed.diagnostic?.failureKind==='PROOF_FAILED' &&
          m.red?.acceptance && !m.green && same(m.red.stale,repair) && same(failed.stale,repair) &&
          repair.previousAssignmentId===m.red.assignmentId && repair.policyDigest===state.routing.digest &&
          text(repair.reason) && text(repair.incidentId));
        if (attempts[cursor]) ensure(attempts[cursor].previousAssignmentId===m.red.assignmentId &&
          attempts[cursor].retryReason?.reason===repair.reason);
        if (!shared) {
          const tree=state.trees.find(t=>t.id===repair.sliceId);
          const entries=restoration(state,failed);
          m.output=consume(tree.cwd,m.output,[{assignmentId:tree.token,entries}]);
          ensure(m.output.digest===(rows[index-1].batch===transit?failed.output:failed.revision));
          local.set(tree.id,m.output);
        } else ensure(failed.writes.every(f=>current.files[f]===failed.base.files[f]));
        m.red=undefined;
        resumed=true;
      }
      const phaseJobs=[];
      while (attempts[cursor]?.phase===phase && ids.includes(attempts[cursor].sliceId)) {
        const j=attempts[cursor], m=members.get(j.sliceId);
        const key=phase==='RED'?'red':'green';
        if (m[key]) break;
        ensure(!j.refuted && (phase==='RED' || m.red?.acceptance && m.red.acceptance.proofDigest===m.red.proofDigest));
        cursor++;
        phaseJobs.push(j);
        if (j.valid) m[key]=j;
        if (!shared) {
          ensure(j.revision===m.output.digest);
          if (j.manifest) {
            ensure(j.manifest.length && (j.valid || j.diagnostic?.failureKind==='PROOF_FAILED') &&
              j.result.status===phase && (!j.valid || j.proof.revision===j.output));
            m.output=edit(j,m.output);
            local.set(j.sliceId,m.output);
          } else {
            ensure(!j.valid && j.diagnostic?.failureKind!=='PROOF_FAILED');
            // Collection captured an authorized edit, but captureTree
            // has not yet advanced the tree or run the phase proof.
            if (!j.processed && j.result?.status===phase && !j.diagnostic) {
              const after=inventory(j.cwd);
              ensure(after.digest===j.output && same(changes(j.base,after),j.delta));
              for (const e of derived(j.cwd,j.base,after,j.writes)) live(j.cwd).delete(e.path);
            }
          }
        }
      }
      if (shared) sharedPhase(phaseJobs,ids,phase==='GREEN' && resumed);
    }
    const complete=[...members.values()].every(m=>m.green && m.red?.acceptance);
    if (!shared && (wave.integrated || wave.applied || transit && rows[index]?.root===root)) {
      ensure(complete && (!wave.integrated || wave.applied));
      current=consume(root,base,[...members.values()].map(({green,red,output})=>({
        assignmentId:green.assignmentId,entries:derived(green.cwd,base,output,[...red.writes,...green.writes])
      })));
    }
    if (!wave.integrated) continue;
    ensure(complete);
    for (const [id,m] of members) integrated.set(id,m);
    const tests=Object.assign({},...[...integrated.values()].map(m=>m.green.proof.tests));
    ensure(wave.proof.revision===current.digest && same(wave.proof.tests,tests) &&
      Object.entries(tests).every(([file,hash])=>current.files[file]===hash));
  }
  ensure(cursor===attempts.length && current.digest===state.current.digest && (!job || authors.has(job.assignmentId)));
  for (const tree of state.trees) {
    if (!tree.current) continue;
    const expected=tree.id==='global'?current:local.get(tree.id);
    ensure(tree.current.digest===expected.digest);
    if (tree.removed) {
      ensure(state.delivery && tree.owned && tree.archived && !fs.lstatSync(tree.cwd,{throwIfNoEntry:false}));
      identities.delete(tree.cwd);
    }
  }

  // Transfers, including failed and interrupted ones, can consume only
  // the remaining suffix. Never partition the journal by destination.
  if (!shared) {
    let published=false;
    while (index<rows.length) {
      const {batch,status}=rows[index];
      const validator=last(state,'validate');
      ensure(!published && ['promotion','closed'].includes(state.phase) && validator.valid && !validator.stale &&
        validator.revision===current.digest && state.waves.at(-1)?.integrated);
      const restored=status==='RESTORED' || batch===transit &&
        rows.slice(index).some(r=>r.status==='RESTORED'||['undo','restore'].includes(r.intent));
      const entries=derived(root,state.baseline,current,[...state.tests,...state.sources,...state.documents]);
      ensure(same(entries.map(e=>e.path),state.files));
      consume(state.root,state.baseline,[{assignmentId:validator.assignmentId,entries,restored}]);
      published=batch!==transit && !restored;
    }
    ensure(!state.delivery || published);
  }
  ensure(index===rows.length && (!pending.length || batches.has(transit)));
  for (const [cwd,latest] of identities) {
    for (const [file,expected] of latest) {
      if (!expected) ensure(!scopedFile(cwd,file)?.stat);
      else {
        const actual=stream(cwd,file);
        ensure(actual.id===expected.id && actual.hash===expected.hash && actual.mode===expected.mode);
      }
    }
  }
  if (scope) scope.confirm();
  if (job) return shared?job.base:localOutput(job);
}

export function verifyPrefix(state) {
  try {
    verifySliceBase(state);
    verifySuccession(state);
  }
  catch { throw Error(state.pending.some(p=>p.kind==='file')?recovery:conflict); }
}

export function applyRows(ctx,rows,base) {
  const {state}=ctx;
  const root=rows[0].root;
  const files={...base.files};
  ctx.confirm();
  verifyPrefix(state);
  for (const row of rows) {
    const {file,name,original}=row;
    if (row.after===null) delete files[file];
    else Object.defineProperty(files,file,{value:row.after,enumerable:true,configurable:true});
    if (row.status==='COMMITTED') continue;
    ensure(row.status!=='RESTORED' && row.before===(base.files[file]??null),recovery);
    if (row.status==='STAGED') {
      // Creations have no original to move. BACKED_UP records the
      // confirmed absence and the exclusive create intent together.
      if (original && !row.intent) {
        row.intent='backup';
        ctx.save();
      }
      if (original && !scopedFile(state.root,name+'.backup')?.stat) {
        ctx.beforeEffect?.('ordinary');
        move(root,file,state.root,name+'.backup',original);
      }
      if (row.after===null) {
        row.status='COMMITTED';
        delete row.intent;
        ctx.save();
        verifyPrefix(state);
        continue;
      }
      row.status='BACKED_UP';
      row.intent='create';
      ctx.save();
      verifyPrefix(state);
    }
    ctx.beforeEffect?.('ordinary');
    const target=scopedFile(root,file,true);
    ensure(!target.stat,recovery);
    const result=stream(state.root,name+'.data',target.absolute,row.mode);
    const created=stream(root,file);
    ensure(created.hash===row.after && created.id===result.created &&
      (process.platform==='win32'||created.mode===row.mode),recovery);
    row.output=created;
    row.status='COMMITTED';
    delete row.intent;
    ctx.save();
    verifyPrefix(state);
  }
  const current=inventory(root);
  ensure(!changes({files},current).length,conflict);
  return current;
}

export function rollback(ctx,rows) {
  const {state}=ctx;
  verifyPrefix(state);
  const batch=state.pending.find(p=>p.kind==='file')?.id;
  const shared=state.routing.parallelism.workspace==='shared';
  const author=state.jobs.find(j=>j.assignmentId===rows[0]?.assignmentId);
  ensure(batch && author && !state.delivery && rows.every(r=>r.root===state.root) &&
    same(rows,state.journal.filter(r=>r.batch===batch && r.assignmentId===author.assignmentId)),recovery);
  if (shared) ensure(!author.processed && author.diagnostic?.failureKind==='PROOF_FAILED',recovery);
  else ensure(state.phase==='promotion' && author===last(state,'validate') &&
    author.valid && !author.stale && author.revision===state.current.digest,recovery);
  function preflight(row) {
    try {
      const {root,file,name,original,output}=row;
      ensure(['COMMITTED','RESTORED'].includes(row.status) && output &&
        (!row.intent || ['undo','restore'].includes(row.intent)),recovery);
      const moved=scopedFile(state.root,name+'.rejected')?.stat;
      if (moved) {
        ensure(row.intent || row.status==='RESTORED',recovery);
        const rejected=stream(state.root,name+'.rejected');
        ensure(rejected.id===output.id && rejected.hash===row.after,recovery);
        if (row.status==='RESTORED' && original) {
          const live=stream(root,file);
          ensure(live.id===row.restored.id && live.hash===original.hash,recovery);
        } else ensure(!scopedFile(root,file)?.stat,recovery);
      } else {
        ensure(row.status==='COMMITTED' && row.intent!=='restore',recovery);
        const live=stream(root,file);
        ensure(live.id===output.id && live.hash===row.after && live.mode===output.mode,recovery);
      }
      const staged=stream(state.root,name+'.data');
      ensure(staged.id===row.stagedId && staged.hash===row.after,recovery);
      if (original) {
        const backup=stream(state.root,name+'.backup');
        ensure(backup.id===original.id && backup.hash===original.hash && backup.mode===original.mode,recovery);
      } else ensure(!scopedFile(state.root,name+'.backup')?.stat,recovery);
    } catch { throw Error(recovery); }
  }
  for (const row of rows) preflight(row);
  for (const row of rows.toReversed()) {
    const {root,file,name,original}=row;
    preflight(row);
    if (row.status==='RESTORED') continue;
    if (!scopedFile(state.root,name+'.rejected')?.stat) {
      row.intent='undo';
      ctx.save();
      if (state.routing.rule===2 && shared) ctx.durable();
      verifyPrefix(state);
      preflight(row);
      ctx.beforeEffect?.('ordinary');
      move(root,file,state.root,name+'.rejected',row.output);
      verifyPrefix(state);
    }
    if (original) {
      row.intent='restore';
      ctx.save();
      verifyPrefix(state);
      ctx.beforeEffect?.('ordinary');
      const target=scopedFile(root,file,true);
      ensure(!target.stat,recovery);
      const backup=stream(state.root,name+'.backup');
      ensure(backup.id===original.id && backup.hash===original.hash,recovery);
      const restored=stream(state.root,name+'.backup',target.absolute,original.mode);
      row.restored=stream(root,file);
      ensure(restored.hash===original.hash && row.restored.id===restored.created && row.restored.hash===original.hash,recovery);
    }
    row.status='RESTORED';
    delete row.intent;
    verifyPrefix(state);
    ctx.save();
    verifyPrefix(state);
  }
}

export function finishBatch(ctx,rows) {
  const {state}=ctx;
  ensure(rows.every(r=>['RESTORED','COMMITTED'].includes(r.status)),recovery);
  state.pending=state.pending.filter(p=>p.id!==rows[0].batch);
  verifyPrefix(state);
  ctx.save();
}
