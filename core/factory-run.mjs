import fs from 'node:fs';
import { publishRun } from './monitor-sync.mjs';
import { isDeepStrictEqual } from 'node:util';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { loadAdapter } from '../adapters/registry.mjs';
import { hash, parseRoutingJson } from './routing-schema.mjs';
import { paseoHome, verifyRoutingIdentity } from './routing-authority.mjs';
import { inventory, openRun, verifySliceBase } from './store.mjs';
import { confirmedSummary, factoryProjection, progressEdition } from './progress-projection.mjs';
import { estimateRemaining } from './factory-report.mjs';
import { autonomyModes, ensure } from './factory-config.mjs';
import { context } from './factory-dispatch.mjs';
import { candidate, exclusive, verifyPrefix } from './factory-journal.mjs';
import { livePolicy } from './factory-plan.mjs';
import { active, last } from './factory-scheduler.mjs';
import { blockingTarget, confirmedFailure, failureClass } from './factory-recovery.mjs';
import { collectWave, next, request, resume, retryAbsent, retryGlobal, view } from './factory-wave.mjs';
import { captureTree, checkBase, separate, verifyTree } from './factory-worktree.mjs';

const decisions={
  answer:['REQUIREMENT_OPEN','requirements-reader'],
  accept:['RED_REVIEW_REQUIRED','reviewer'],
  promote:['PROMOTION_REQUIRED','operator']
};
const coordinator='coordinator';
const conflict='ROUTING_RESERVATION_CONFLICT';

// A decisão sem checkpoint acompanha apenas a resposta desta operação.
// A identidade usada na conferência não faz parte do JSON público.
const blocks=new WeakMap();
export const progressBlock=result=>blocks.get(result);
export function rememberBlock(result,snapshot,reason=result.reason==='INTEGRATION_CONFLICT'?'conflict':'resume') {
  const block={version:snapshot.version,integrity:snapshot.value.integrity,reason};
  blocks.set(result,block);
  return block;
}

export function outcome(snapshot,statusView,status,reason,owner=coordinator,nextAction=statusView.nextAction) {
  const {runId,generation,phase,pending,remaining,slices}=statusView;
  const coverage=snapshot.value.finished?'complete':status==='waiting_execution'?'pending':'partial';
  const result={runId,generation,phase,status,reason,owner,nextAction,pending,remaining,coverage};
  if (nextAction==='accept') result.slices=slices.filter(s=>s.state==='redReview');
  return result;
}

function* cycles({projectRoot,runId}) {
  const entries=fs.readdirSync(path.join(projectRoot,'.factory','runs'),{withFileTypes:true});
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name===runId || entry.name.startsWith('.')) continue;
    try {
      const run=openRun(projectRoot,entry.name);
      const snapshot=run.read();
      if (snapshot.value?.routing?.rule===2 && snapshot.value.delivery)
        yield {...snapshot,transitions:run.transitions(snapshot)};
    } catch { /* Uma cadeia ilegível não é uma amostra. */ }
  }
}

const invalidExplicit=Symbol('invalidExplicit');
const invalidReservation=Symbol('invalidReservation');
const explicitKeys=['root','runId','ticket','title'];
const reservationKeys=['version','rootId','panelRoot','panelRootId','marker','edition'];

// Consumir uma única vez na entrada da CLI, antes de qualquer processo filho.
export function takeProgress() {
  const raw=process.env.FABRICA_PROGRESS;
  for (const name of Object.keys(process.env))
    if (name.toUpperCase()==='FABRICA_PROGRESS') delete process.env[name];
  if (raw===undefined) return;
  let binding;
  try { binding=parseRoutingJson(Buffer.from(raw)); }
  catch {
    // Chaves duplicadas invalidam o vínculo. Apenas distinguir o aviso legado.
    try {
      const rejected=JSON.parse(raw);
      if (reservationKeys.some(key=>Object.hasOwn(rejected,key))) return invalidReservation;
    } catch { /* Formato ilegível. */ }
    return invalidExplicit;
  }
  const keys=Object.keys(binding??{}).sort();
  if (keys.some(key=>reservationKeys.includes(key))) {
    if (binding.version===2 && isDeepStrictEqual(keys,[...explicitKeys,...reservationKeys].sort())) return binding;
    return invalidReservation;
  }
  return isDeepStrictEqual(keys,explicitKeys)?binding:invalidExplicit;
}

// Uma instância por operação. Somente run/resume fornecem o canal legado de avisos.
export function progressObserver(run,binding,{opening,warnings,signal,routing}={}) {
  // Em run/resume reais, acompanhar o corte da decisão mesmo quando
  // o sincronizador durável recupera a origem sem reserva explícita.
  const implicit=binding===undefined && routing?.kind==='real' && routing.rule===2;
  // A reserva inválida continua explícita para syncProgress, sem gerar aviso legado.
  if (binding===invalidReservation || !binding && !implicit) return;
  const automatic=implicit || binding.version===2;
  if (!automatic && !warnings) return;
  let options,destination,previous,confirmed,decision,unavailable=false;
  if (automatic && !implicit) {
    try {
      ensure(binding.root===run.projectRoot && binding.runId===run.runId);
      let {edition}=binding;
      if (opening) {
        const saved=run.read();
        ensure(edition==='open' && saved.version===1 && opening.version===1 &&
          opening.value.integrity===saved.value.integrity);
        edition=progressEdition(run,saved);
      }
      ensure(hash(edition));
      options={edition};
      binding={...binding,edition};
    } catch { return; }
  }

  async function publish(snapshot,current,{allowed=()=>true,remaining=()=>Infinity,blocked}={}) {
    if (unavailable || signal?.aborted) return;
    try {
      ensure(binding!==invalidExplicit);
      snapshot??=run.read();
      if (snapshot.value.routing.kind==='real' && snapshot.value.routing.rule===2) {
        // O sincronizador durável publica transições normais fora da trava.
        // Uma recusa sem geração também precisa aparecer no mesmo item.
        if (blocked && snapshot.version===decision?.version && snapshot.value.integrity===decision.integrity) {
          const block=rememberBlock(blocked,snapshot);
          // run/resume publicam o resultado final na CLI.
          if (!warnings) return await publishRun(run,binding,{signal,block});
        }
        return;
      }
      if (implicit) return;
      let projectionOptions=options;
      if (blocked) {
        if (snapshot.version!==decision?.version || snapshot.value.integrity!==decision.integrity) return;
        ensure(automatic && blocked.status==='blocked' && blocked.owner===coordinator &&
          (blocked.nextAction==='resume' || blocked.nextAction==='wave next' &&
            current.nextAction==='wave next' && blocked.reason==='RECOVERY_REQUIRED') &&
          blocked.runId===snapshot.value.runId &&
          blocked.generation===snapshot.version && blocked.phase===snapshot.value.phase);
        // A recusa pode ocorrer sem transição. Não transmitir o erro nem o recibo.
        projectionOptions={...options,block:blocked.reason==='INTEGRATION_CONFLICT'?'conflict':'resume'};
      }
      if (automatic) {
        if (!blocked && confirmed===snapshot.value.integrity) return;
        ensure(isDeepStrictEqual(binding.rootId,snapshot.value.rootId));
      }
      if (!destination) {
        ensure(binding.root===run.projectRoot && binding.runId===run.runId);
        const {progressDestination}=await import('../adapters/progress.mjs');
        destination=progressDestination(binding);
      }
      const summary=confirmedSummary({
        projectRoot:run.projectRoot,runId:run.runId,
        transitions:cut=>run.transitions(cut),
        confirm(version) {
          ensure(!signal?.aborted && remaining()>0 && (automatic || allowed()));
          return run.confirm(version);
        }
      },snapshot);
      current??=view(snapshot);
      if (automatic && !blocked && (current.nextAction==='wave next' ||
          current.nextAction==='promote' && !snapshot.value.pending.length) && waveDiverged(snapshot.value))
        projectionOptions={...options,block:'resume'};
      const project=estimate=>factoryProjection(snapshot,summary,current,estimate,projectionOptions);
      const projection=project();
      if (automatic) confirmed=snapshot.value.integrity;
      if (projection.detail===previous) return;
      const estimate=estimateRemaining(snapshot,cycles(run));
      if (!automatic && !allowed()) return;
      const update=estimate?project(estimate):projection;
      ensure(!await destination.upsert(update,{signal,timeout:remaining()}));
      previous=projection.detail;
    } catch {
      unavailable=true;
      if (!automatic) warnings.push('PROGRESS_UNAVAILABLE');
    }
  }
  function track(snapshot) {
    decision={version:snapshot.version,integrity:snapshot.value.integrity};
  }
  return {automatic,publish,track,binding};
}

// A queda não transforma o restante de uma correção em trabalho ordinário.
function correcting(s) {
  const wave=s.waves.find(w=>!w.integrated);
  if (s.reopening || wave?.repairs?.length || wave?.reentries) return true;
  if (wave) return wave.ids.some(id=>last(s,wave.key,id)?.executionAttempt>1);
  const globalPhase={review:'REVIEW',validation:'VALIDATE',preparation:'SDD'}[s.phase];
  return s.jobs.some(j=>j.sliceId==='global' && (j.stale || j.phase===globalPhase && j.executionAttempt>1));
}

function authority(signal) {
  let ceiling=autonomyModes.length-1;
  function mode(state) {
    ceiling=Math.min(ceiling,autonomyModes.indexOf(livePolicy(state)));
    return autonomyModes[ceiling];
  }
  function bind(ctx,recovery,wait) {
    const {state}=ctx;
    const {hostId,dataClass}=context(state);
    const home=paseoHome();
    ctx.beforeEffect=kind=>{
      try {
        signal.throwIfAborted();
        const current=mode(state);
        const automatic=kind==='ordinary' || kind==='recovery';
        ensure(current!=='manual' && (kind==='collect' || automatic && state.phase!=='promotion' &&
          (kind==='ordinary' && !recovery || current==='recover')),'ROUTING_LIVE_VETO');
        ensure(process.env.FABRICA_ROUTING_HOST_ID===hostId && process.env.FABRICA_ROUTING_DATA_CLASS===dataClass &&
          paseoHome()===home,'ROUTING_CONTEXT_INVALID');
      } catch (error) { throw Object.assign(error,{effectDenied:true}); }
      if (kind==='collect') wait.check();
    };
  }
  return {mode,bind};
}

const latest=s=>s.jobs.filter(j=>!j.stale && last(s,j.routingKey,j.sliceId)===j);
const failed=s=>latest(s).filter(j=>j.diagnostic || j.state==='absent');

// Só uma causa comprovada e não refutada pode chegar às operações de recuperação.
// Os métodos da onda ainda conferem a autorização, a revisão e todo o orçamento.
async function recover(ctx,adapter) {
  const {state:s}=ctx;
  const wave=s.waves.find(w=>!w.integrated);
  const repair=wave?.key==='RED' && wave.repairs?.at(-1);
  const reopening=s.reopening;
  if (repair && s.slices.some(r=>r.id===repair.sliceId && ['green','stale'].includes(r.state)))
    return next(ctx,adapter);
  if (reopening) {
    const {sliceId,firstPhase,previousAssignmentId,reason}=reopening;
    if (last(s,firstPhase,sliceId)?.assignmentId===previousAssignmentId)
      return request(ctx,adapter,firstPhase,sliceId,reason);
    if (firstPhase==='RED' && last(s,'GREEN',sliceId)?.stale &&
        s.slices.some(r=>r.id===sliceId && r.state==='green'))
      return request(ctx,adapter,'GREEN',sliceId,reason);
  }
  const jobs=failed(s);
  if (!jobs.length) return;
  const facts=ctx.facts();
  const proved=jobs.map(job=>{
    const c=confirmedFailure(job,facts)?.classification;
    if (!c || c.pauseReason) return;
    const original=failureClass(s,job);
    if (original.evidenceDigest===c.evidenceDigest && original.cause===c.cause) return original;
    if (job.proofFailure && original.cause==='ambiguous' && c.action==='request' &&
        (c.cause==='invalid_test' && c.origin==='TESTE' ||
         c.cause==='assertion' && c.origin==='CODIGO' && job.phase==='GREEN' && job.proofFailure.assertion))
      return c;
  });
  if (proved.some(c=>!c || c.pauseReason)) return;
  const absent=proved.findIndex(c=>c.cause==='absent');
  if (absent>=0) return retryAbsent(ctx,adapter,jobs[absent]);
  const [job]=jobs,[decision]=proved;
  if (proved.every(c=>c.cause==='transient') && job.sliceId==='global')
    return retryGlobal(ctx,adapter,job.routingKey,'Indisponibilidade transitória comprovada.');
  if (!['invalid_test','assertion'].includes(decision.cause)) return;
  const target=j=>j.sliceId==='global'?blockingTarget(s,j)?.sliceId:j.sliceId;
  const id=target(job);
  if (!id || !jobs.every((j,i)=>target(j)===id && proved[i].cause===decision.cause)) return;
  const red=decision.cause==='invalid_test';
  return request(ctx,adapter,red?'RED':'GREEN',id,red?'Teste inválido comprovado.':'Falha de comportamento comprovada.');
}

// Conferir novamente os vínculos de autores ao retomar propostas já coletadas.
async function authors(ctx,adapter) {
  const {state}=ctx;
  const checked=new Set();
  const pending=state.pending.find(p=>p.kind==='file');
  const batch=pending?state.journal.filter(r=>r.batch===pending.id):[];
  const wave=state.waves.find(w=>!w.integrated);
  for (const job of latest(state)) {
    const required=batch.some(r=>r.root===job.cwd || r.assignmentId===job.assignmentId) ||
      wave?.key==='GREEN' && job.phase==='GREEN' && wave.ids.includes(job.sliceId);
    if (!required && (job.processed || job.diagnostic || job.state!=='completed')) continue;
    if (checked.has(job.workspaceId)) continue;
    await verifyRoutingIdentity(adapter,job,job.cwd,job.workspaceId,paseoHome(),false,{uniqueRoot:true});
    ctx.beforeEffect('ordinary');
    checked.add(job.workspaceId);
  }
  if (checked.size) ctx.confirm();
}

async function step(ctx,policy,recovery,action,wait) {
  const {state}=ctx;
  const polling=state.jobs.some(active);
  policy.bind(ctx,recovery,wait);
  const kind=polling?'collect':recovery?'recovery':'ordinary';
  ctx.beforeEffect(kind);
  const adapter=await loadAdapter(state);
  ctx.beforeEffect(kind);
  if (polling) {
    ensure(!state.pending.some(p=>p.kind==='file'),'RECOVERY_REQUIRED');
    adapter.collection={signal:wait.signal,remaining:wait.remaining};
    const observed=await collectWave(ctx,adapter,wait.confirm);
    return {version:ctx.version,observed};
  }
  verifyPrefix(state);
  await authors(ctx,adapter);
  if (state.pending.length) await resume(ctx,adapter);
  else if (action==='wave next' && !(state.reopening && state.slices.some(r=>
      r.state==='green' && last(state,'GREEN',r.id)?.stale))) await next(ctx,adapter);
  else await recover(ctx,adapter);
  return {version:ctx.version};
}

function pause(run,snapshot,current,reason) {
  const [job]=failed(snapshot.value);
  const decision=job && confirmedFailure(job,run.transitions(snapshot).flatMap(row=>row.facts))?.classification;
  const result=outcome(snapshot,current,'blocked',reason??decision?.pauseReason??decision?.cause??'RECOVERY_REQUIRED',
    decision?.owner??coordinator);
  if (decision) result.evidence={assignmentId:job.assignmentId,revision:job.revision,digest:decision.evidenceDigest};
  return result;
}

function waitState(signal) {
  let previous,delay=1000,deadline;
  const expired=Error('EXECUTION_UNCERTAIN');
  const remaining=()=>deadline===undefined?Infinity:deadline-performance.now();
  function check() {
    if (remaining()<=0) throw expired;
  }
  function interval(s,current,observed) {
    const key=JSON.stringify([s.phase,current.pending,s.alignment.decisions.length,
      s.slices.map(r=>r.state),observed]);
    if (key!==previous) delay=1000;
    previous=key;
    const ms=Math.min(delay,remaining());
    delay=Math.min(15000,delay*2);
    return ms;
  }
  // Uma observação ativa encerra a incerteza inclusive no meio da onda.
  return {signal,expired,remaining,check,interval,
    begin() { deadline??=performance.now()+120000; },
    confirm() { deadline=undefined; }
  };
}

async function interrupt(run,snapshot,policy) {
  const {value:s}=snapshot;
  if (!s.finished && s.phase!=='promotion' && !s.pending.length && policy.mode(s)!=='manual') {
    await exclusive(run,ctx=>{
      ensure(policy.mode(ctx.state)!=='manual','ROUTING_LIVE_VETO');
      const fact={type:'interrupt',id:'interrupt-'+(ctx.version+1),at:new Date().toISOString(),source:'local'};
      ctx.save(undefined,{facts:[fact]});
    },true,snapshot);
    snapshot=run.read();
  }
  return outcome(snapshot,view(snapshot),'interrupted','INTERRUPTED',coordinator,'resume');
}

function idleConflict(s) {
  verifyPrefix(s);
  const draft=last(s,'draft');
  if (draft?.state==='completed' && !draft.processed) return;
  return inventory(candidate(s)).digest!==s.current.digest;
}

// Só após conferir o inventário no corte da resposta. A onda pode ter
// retornado sem essa conferência por haver coleta ou rascunho pendente.
export function rememberStable(result,snapshot) {
  const s=snapshot.value;
  const draft=last(s,'draft');
  if (s.routing.kind==='real' && s.routing.rule===2 && !result.pending.length &&
      !s.delivery && !s.finished && !s.refutation && !s.waves.some(w=>w.conflict) &&
      !(draft?.state==='completed' && !draft.processed) &&
      !['blocked','request'].includes(result.nextAction) && !waveDiverged(s))
    rememberBlock(result,snapshot,'clear');
  return result;
}

// Usar as verificações do despacho em cópias, sem avançar a base nem as árvores.
function waveDiverged(s) {
  if (!separate(s)) return false;
  const wave=s.waves.find(w=>!w.integrated);
  try {
    checkBase({...s});
    for (const tree of s.trees) {
      const global=tree.id==='global';
      if (!global && !wave?.ids.includes(tree.id)) continue;
      // Entre collect e o processamento da onda, a referência é a saída autorizada.
      const job=last(s,global?'draft':wave.key,tree.id);
      if (job?.state==='completed' && !job.stale && !job.processed && !job.diagnostic &&
          job.result?.status===(global?'COMPLETE':wave.key))
        captureTree({trees:[{...tree}]},job);
      else verifyTree(tree);
    }
    return false;
  } catch {
    return true;
  }
}

export async function conduct(run,snapshot,signal,observer,binding=observer?.binding) {
  const policy=authority(signal);
  try { verifySliceBase(snapshot.value); }
  catch { throw Error('RECOVERY_REQUIRED'); }
  let poll,wait=waitState(signal), publishedVersion, nextActivity=0;
  for (;;) {
    const {value:s,version}=snapshot;
    // Vincular a decisão à leitura desta iteração, inclusive se a conferência do inventário falhar.
    observer?.track?.(snapshot);
    const current=view(snapshot);
    const action=current.nextAction;
    const polling=s.jobs.some(active);
    const activity = poll?.version===version && poll.observed?.length && performance.now()>=nextActivity;
    if (s.routing.kind==='real' && s.routing.rule===2 && !signal.aborted &&
        (publishedVersion!==version || activity)) {
      // A coleta confirma uma sessão ativa. Esperar ou reler o estado local
      // não renova o horário. A próxima coleta pode demorar até 15 segundos.
      if (activity) nextActivity=performance.now()+30000;
      await publishRun(run,binding,{signal,...(activity && {activityAt:poll.at})});
      publishedVersion=version;
    }
    if (signal.aborted) return interrupt(run,snapshot,policy);
    if (polling && poll?.version!==version) wait.begin();
    if (polling && wait.remaining()<=0)
      return outcome(snapshot,current,'waiting_execution','EXECUTION_UNCERTAIN',coordinator,'resume');
    // A primeira verificação de política acontece antes de reservar a onda.
    // Reconfirmar o veto sob exclusão no mesmo corte para registrá-lo sem
    // atribuir a uma geração concorrente uma decisão que ela não tomou.
    async function currentMode() {
      try { return policy.mode(s); }
      catch (error) {
        if (error.message==='ROUTING_LIVE_VETO' && !s.pending.length)
          await exclusive(run,ctx=>{
            if (observer?.automatic) ctx.onCheckpoint=observer.track;
            return policy.mode(ctx.state);
          },false,snapshot);
        throw error;
      }
    }
    let mode=s.routing.autonomy==='manual'?'manual':await currentMode();
    const divergent=!s.delivery && !s.pending.length && !polling && (mode==='manual' || Object.hasOwn(decisions,action))
      ?idleConflict(s):undefined;
    if (divergent) {
      // Ensaios continuam pelo observador legado no tratamento do erro.
      if (s.routing.kind!=='real') throw Error('INTEGRATION_CONFLICT');
      // Mesmo sem reserva explícita, fixar a geração que verificou o inventário.
      const result=outcome(snapshot,current,'blocked','INTEGRATION_CONFLICT',coordinator,'resume');
      rememberBlock(result,snapshot);
      return result;
    }
    if (observer && (observer.automatic || mode!=='manual')) {
      // A ação elegível ainda pode ser vetada pelo despacho. Em condução
      // automática, aguardar a geração resultante ou a pausa confirmada.
      if (!observer.automatic || action!=='wave next' || mode==='manual')
        await observer.publish(snapshot,current,{allowed:()=>policy.mode(s)!=='manual',remaining:wait.remaining});
      if (mode!=='manual') mode=await currentMode();
    }
    if (signal.aborted) return interrupt(run,snapshot,policy);
    if (s.delivery) return outcome(snapshot,current,'delivered',null,null);
    if (s.phase==='promotion' && s.pending.length)
      return outcome(snapshot,current,'waiting_decision','TRANSFER_PENDING','operator','wave resume');
    const waiting=(...args)=>{
      const result=outcome(snapshot,current,...args);
      return divergent===false?rememberStable(result,snapshot):result;
    };
    if (Object.hasOwn(decisions,action)) return waiting('waiting_decision',...decisions[action]);
    if (s.finished || s.refutation && !polling) {
      const conflict=s.refutation || s.waves.some(w=>w.conflict);
      return pause(run,snapshot,current,conflict?'INTEGRATION_CONFLICT':'ROUTING_DISPATCH_LIMIT');
    }
    const recovery=correcting(s) || !['wave next','wave resume'].includes(action);
    if (mode==='manual') {
      if (action==='blocked' || action==='request') return pause(run,snapshot,current);
      return waiting(polling?'waiting_execution':'waiting_decision','MANUAL');
    }
    if (!polling && recovery && mode!=='recover') {
      const result=pause(run,snapshot,current);
      if (observer?.automatic && action==='wave next')
        await observer.publish(snapshot,current,{blocked:result});
      return result;
    }
    let held;
    try {
      if (polling && poll?.version===version) {
        const ms=wait.interval(s,current,poll.observed);
        if (ms<=0) return outcome(snapshot,current,'waiting_execution','EXECUTION_UNCERTAIN',coordinator,'resume');
        await sleep(ms,undefined,{signal});
        poll=undefined;
        snapshot=run.read();
        continue;
      }
      if (!polling) wait=waitState(signal);
      else wait.check();
      const result=await exclusive(run,ctx=>{
        held=ctx;
        ctx.onReservation=()=>publishRun(run,binding,{signal});
        // Somente a identidade dos checkpoints próprios, inclusive o veto. Nunca a de um refresh.
        if (observer?.automatic) ctx.onCheckpoint=observer.track;
        return step(ctx,policy,recovery,action,wait);
      },true,snapshot);
      snapshot=run.read();
      if (signal.aborted || result.version!==snapshot.version) continue;
      if (result.observed) poll={...result,at:new Date().toISOString()};
      else if (result.version===version) return pause(run,snapshot,current);
    } catch (error) {
      if (signal.aborted) return interrupt(run,run.read(),policy);
      if (error===wait.expired) {
        snapshot=run.read();
        continue;
      }
      if (![conflict,'RECOVERY_REQUIRED','ROUTING_START_UNCONFIRMED'].includes(error.message) &&
          error.code!=='CHECKPOINT_STALE_VERSION') throw error;
      const winner=run.read();
      if (error.message==='ROUTING_START_UNCONFIRMED') {
        if (!winner.value.jobs.some(active)) throw error;
      } else if (winner.version<=(held?.version??version)) throw error;
      snapshot=winner;
      poll=undefined;
    }
  }
}
