import { observedPeak, recordTerminal } from './factory-optimization.mjs';
import { aggregatePeerInstances } from '../deep-review/lib/protocol.mjs';
import { checkGates, readGates } from './validation.mjs';
import { isDeepStrictEqual as same } from 'node:util';
import { hash, id, fields } from './routing-schema.mjs';
import { ensure, digest, text } from './factory-config.mjs';
import { last } from './factory-scheduler.mjs';
import { prove } from './proof.mjs';

export const reviews = ['review-technical','review-requirements'];
export const globalProofs = [...reviews,'validate'];

export function staleProofs({slices,correction:c,changed}) {
  const own = slices.find(s=>s.id===c.sliceId);
  ensure(own && c.origin==='request' && text(c.reason) && id(c.previousAssignmentId) &&
    hash(c.revision) && hash(c.policyDigest) && changed.length &&
    changed.every(file=>own.tests.includes(file)||own.sources.includes(file)));
  const affected = new Set([own.id]);
  for (let size=0;size!==affected.size;) {
    size=affected.size;
    for (const s of slices) if (s.dependsOn.some(dep=>affected.has(dep))) affected.add(s.id);
  }
  return {firstPhase:changed.some(file=>own.tests.includes(file))?'RED':'GREEN',
    sliceIds:slices.filter(s=>affected.has(s.id)).map(s=>s.id),global:[...globalProofs]};
}

export const rejectionErrors=Object.freeze({
  UNEXPECTED_CHANGE:'Unexpected change',EXECUTION_FAILED:'Execution failed',
  INVALID_SETTINGS:'Unexpected execution settings',INVALID_RESPONSE:'Invalid response',PROPOSAL_INVALID:'Invalid response'
});

export function verifyResponse(state,j,r) {
  const base={assignment:v=>v===j.assignmentId,revision:v=>v===j.revision,status:text,evidence:text};
  if (j.phase==='REVIEW') {
    fields(r,{...base,findings:Array.isArray});
    const id=j.assignmentId;
    const report=aggregatePeerInstances([{id,result:r}],j.revision,[{id,agent:j.role,files:state.files}]);
    ensure(report.ok && (r.status==='PASS' ? report.value.status==='APPROVED' :
      !r.findings.length || report.value.blockers.length));
  } else if (j.phase==='VALIDATE') {
    fields(r,base,{gates:Boolean,findings:Array.isArray});
    const approved=checkGates(readGates(r));
    ensure(['PASS','BLOCKED','FAIL'].includes(r.status) && (r.status==='PASS' ?
      approved && !r.findings?.length : !approved));
  } else if (r.status==='BLOCKED') fields(r,base);
  else if (j.proposalDir && r.status==='PROPOSED') fields(r,{...base,manifestHash:hash});
  else if (j.phase==='SDD') {
    fields(r,{...base,sources:v=>same(v,state.documents)});
    ensure(r.status==='COMPLETE');
  } else if (j.sliceId!=='global') {
    fields(r,base);
    ensure(!j.proposalDir && r.status===j.phase);
  } else ensure(false);
  return r;
}

export function negativeResult(job) {
  if (!['BLOCKED','FAIL'].includes(job.result?.status)) return;
  return job.phase==='VALIDATE' || job.phase==='REVIEW' && job.result.findings.length ?
    'QUALITY_BLOCKED':'BLOCKED';
}

function diagnostic(job,kind,exitCode) {
  return {phase:job.phase,sliceId:job.sliceId,exitCode,failureKind:kind,
    evidenceDigest:digest([job.assignmentId,job.revision,kind,exitCode,job.result??null])};
}

export function recordFailure(job,kind,exitCode=null) {
  job.diagnostic=diagnostic(job,kind,exitCode);
  job.valid=false;
}

// Compare the complete persisted object with the producer's envelope.
// A missing exitCode is distinct from a proof that ended without a status.
export function possibleDiagnostic(job) {
  const {failureKind,exitCode}=job.diagnostic;
  const maximum=process.platform==='win32'?0xffffffff:255;
  return (exitCode===null || failureKind==='PROOF_FAILED' && Number.isSafeInteger(exitCode) &&
    exitCode>=0 && exitCode<=maximum) && same(job.diagnostic,diagnostic(job,failureKind,exitCode));
}

// Retire the span in the same generation as the proof. A later positive
// observation must not bridge an interval whose identity was contradicted.
export function discardInterval(state,job) {
  if (!job.running) return;
  const wave=state.waves.find(w=>w.id===job.running.wave);
  delete job.running;
  wave.peaks[job.phase]=observedPeak(state,wave,job.phase)??0;
}

// Preserve the original receipts. A contradiction is permanent and cannot be
// used as authorization to dispatch a replacement on the current revision.
export function refute(state,job,reason,{invalidateIdentity=true,conflictDigest,endedAt}={}) {
  if (conflictDigest) Object.assign(job,{valid:false,error:'Conflicting terminal results',conflictDigest});
  // A later conflicting terminal can strengthen an existing refutation.
  // Keep the original cause referenced by the run and its dependents.
  const cause=job.refuted??={assignmentId:job.assignmentId,reason};
  if (invalidateIdentity) {
    job.executionProof.invalidated=true;
    discardInterval(state,job);
  }
  state.refutation??=cause;
  const affected=new Set([job.sliceId]);
  for (let size=0;size!==affected.size;) {
    size=affected.size;
    for (const s of state.routing.graph)
      if (job.phase==='SDD' || s.dependsOn.some(id=>affected.has(id))) affected.add(s.id);
  }
  for (const row of state.slices) if (affected.has(row.id))
    Object.assign(row,{state:'stale',reason});
  for (const j of state.jobs.slice(state.jobs.indexOf(job))) {
    if (j===job || affected.has(j.sliceId) && j.sliceId!=='global' ||
        job.phase==='SDD' || j.phase==='VALIDATE' || j.phase==='REVIEW' && job.sliceId!=='global')
      j.stale??=cause;
  }
  recordTerminal(state,endedAt);
}

export function testSlice(state,job,cwd) {
  const s = state.routing.graph.find(s=>s.id===job.sliceId);
  const titles = s.criteria.map(i=>state.alignment.criteria[i-1]);
  try {
    verifySlice(state,job,cwd,s,titles);
  } catch (error) {
    if (state.routing.rule===2) {
      // O GREEN escreve só fontes. Vincular também os testes para conferir a origem.
      const detail=error.proofFailure??{message:error.message,exitCode:error.exitCode??null,assertion:null};
      const failure={assignmentId:job.assignmentId,revision:job.revision,tests:[...s.tests],...detail};
      job.proofFailure={...failure,evidenceDigest:digest(failure)};
    }
    throw error;
  }
}

function verifySlice(state,job,cwd,s,titles) {
  const proof = prove(cwd,s.tests,job.phase,titles);
  if (job.phase==='RED') {
    const expected=new Set(titles.map(t=>t.replaceAll('\\','\\\\').replaceAll('#','\\#')));
    ensure(proof.tap.failures.every(title=>expected.has(title)),'PROPOSAL_INVALID');
  }
  if (job.phase==='GREEN') {
    const red = last(state,'RED',s.id);
    ensure(red.acceptance && red.executionId!==job.executionId &&
      digest(red.proof.tests)===digest(proof.tests),'INTEGRATION_CONFLICT');
  }
  job.proof=proof;
  job.proofDigest=digest([job.assignmentId,s.id,proof]);
  job.valid=true;
}

export function acceptRed(state,sliceId,decision) {
  fields(decision,{assignmentId:id,proofDigest:hash,reviewer:text,reason:text});
  const job = last(state,'RED',sliceId);
  const row = state.slices.find(s=>s.id===sliceId);
  ensure(row?.state==='redReview' && job.valid && !job.acceptance && job.assignmentId===decision.assignmentId &&
    decision.reviewer.trim()===decision.reviewer && job.executionId!==decision.reviewer &&
    decision.proofDigest===digest([job.assignmentId,sliceId,job.proof]));
  job.acceptance=decision;
  job.acceptanceDigest=digest(decision);
  row.state='green';
}
