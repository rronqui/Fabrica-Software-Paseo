import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { active, fits, last } from './factory-scheduler.mjs';
import { openRun } from './store.mjs';

export function recommendCapacity({root,risk,workspace,rule,mode,base,ceiling,records}) {
  const B = Math.min(base,ceiling);
  const runs = new Map();
  let invalid = false;
  if (mode !== 'off') for (const r of records ?? []) {
    if (r.kind !== 'real' || r.dataClass === 'synthetic' || r.root !== root ||
        r.workspace !== workspace || r.risk !== risk || r.rule !== rule) continue;
    if (!r.runId || !r.dataClass || !Number.isFinite(Date.parse(r.endedAt)) ||
        runs.has(r.runId) && JSON.stringify(runs.get(r.runId)) !== JSON.stringify(r)) invalid = true;
    runs.set(r.runId,r);
  }
  const window = [...runs.values()].sort((a,b) => Date.parse(a.endedAt)-Date.parse(b.endedAt) ||
    (a.runId < b.runId ? -1 : 1)).slice(-5);
  const peaks = window.map(r => r.peak ?? null);
  let recommended = B;
  let reason = mode === 'off' ? 'off' : 'OPTIMIZATION_BASELINE';
  const count = n => Number.isSafeInteger(n) && n >= 0;
  if (!invalid && window.length===5 && window.every(r => r.complete===true && r.terminalFailure===false &&
      r.blockingFinding===false && r.saturation===false && count(r.peak) && count(r.reentries) &&
      count(r.sliceCount) && r.sliceCount>0)) {
    const rates = window.map(r => r.reentries/r.sliceCount);
    const recent = rates.pop();
    rates.sort((a,b) => a-b);
    if (recent <= (rates[1]+rates[2])/2) {
      recommended = Math.max(B,Math.min(ceiling,B+1,[...peaks].sort((a,b) => a-b)[2]));
      reason = 'median';
    }
  }
  return {mode, sampleCount:window.length, recommended, reason, peaks,
    initialCapacity:mode==='auto' ? recommended : B};
}

// Checkpoint generations order correlated running observations, independently
// of wall-clock adjustments. Never extend an interval to the time of collection.
export function observedPeak(state,wave,phase) {
  const events=[];
  for (const j of state.jobs) {
    const span=j.running;
    if (j.phase!==phase || span?.wave!==wave.id || j.executionProof?.invalidated) continue;
    if (!j.executionProof || !j.executionId || !wave.ids.includes(j.sliceId) || !Number.isSafeInteger(span.first) ||
      !Number.isSafeInteger(span.last) || span.first<1 || span.last<span.first) return null;
    events.push([span.first,1],[span.last,-1]);
  }
  if (!events.length) return null;
  let count=0, peak=0;
  for (const [,delta] of events.sort(([a,x],[b,y])=>a-b || y-x)) {
    count+=delta;
    peak=Math.max(peak,count);
  }
  return peak;
}

export function confirmedPeak(state,wave) {
  const phases=['RED','GREEN'].map(k=>observedPeak(state,wave,k));
  if (phases.includes(null) || phases[0]!==wave.peaks.RED || phases[1]!==wave.peaks.GREEN) return null;
  return Math.max(...phases);
}

// Reconstruct adverse outcomes too. A retryable failure is not an end date.
export function metrics(state) {
  const r=state.routing;
  const peaks=state.waves.filter(w=>w.integrated && !w.saturation && !w.conflict &&
    !w.reentries && w.ids.length>=w.capacity).map(w=>confirmedPeak(state,w));
  return {root:state.root,runId:state.runId,risk:r.risk,rule:r.rule,workspace:r.parallelism.workspace,
    kind:r.kind??null,dataClass:r.dataClass,endedAt:state.finished,peak:peaks.length&&!peaks.includes(null)?Math.max(...peaks):null,
    sliceCount:r.graph.length,reentries:new Set(state.jobs.map(j=>j.reentryId).filter(Boolean)).size,
    saturation:state.jobs.some(j=>j.saturation===true) || state.waves.some(w=>w.saturation),
    terminalFailure:!state.delivery||!!state.refutation,blockingFinding:state.jobs.some(j=>j.diagnostic?.failureKind==='QUALITY_BLOCKED'),
    complete:!!state.finished && !state.jobs.some(active) && !state.pending.some(p=>p.kind==='file')};
}

export function recordTerminal(state,endedAt) {
  if (state.finished || state.jobs.some(active) || state.pending.length) return;
  const exhausted=state.jobs.some(j=>{
    if (last(state,j.routingKey,j.sliceId)!==j || j.stale || (!j.diagnostic && j.state!=='absent')) return false;
    return j.executionAttempt>=3 || !fits(state,j.routingKey,j.sliceId) ||
      (j.diagnostic && state.progress.some(p=>p.taskId===j.sliceId && p.blocked)) ||
      (j.diagnostic?.failureKind==='QUALITY_BLOCKED' && (state.reviewRound??1)>=(state.maxReviewRounds??2));
  });
  if (state.refutation || exhausted || state.waves.some(w=>w.conflict)) {
    state.finished=endedAt??new Date().toISOString();
    state.metrics=metrics(state);
  }
}

// Reconstruct the local index from terminal receipts. Corruption invalidates the window.
export function history(root,mode) {
  if (mode==='off') return [];
  try {
    const records = [];
    const cutoff=Date.now();
    for (const entry of fs.readdirSync(path.join(root,'.factory','runs'),{withFileTypes:true})) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
      const {value} = openRun(root,entry.name).read();
      if (![3,4].includes(value?.routing?.version) || value.routing.kind!=='real' ||
          value.routing.dataClass==='synthetic') continue;
      if (!value.finished && !value.metrics && value.phase!=='closed' && !value.delivery) continue;
      const expected=metrics(value);
      if (!Number.isFinite(Date.parse(expected.endedAt)) || Date.parse(expected.endedAt)>cutoff) return [];
      // Keep the slot even if the stored aggregate is absent or contradictory.
      if (!isDeepStrictEqual(expected,value.metrics)) expected.complete=false;
      records.push(expected);
    }
    return records;
  } catch { return []; }
}
