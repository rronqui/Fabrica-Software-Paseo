import { isDeepStrictEqual } from 'node:util';
import { assertRetroJSON, checkAnalysis, checkTriageEvidence } from '../retro/lib/control.mjs';
import { validateShipQuality } from '../ship/bin/lib.mjs';
import { verifyGitHandoff } from './handoff.mjs';
import { status as waveStatus } from './wave.mjs';

const pathProvided = value => typeof value === 'string' && value.trim() !== '';

function currentDelivery(run, state, owner, reportPath, contextPath) {
  if (owner === 'tdd') {
    const current = waveStatus(run);
    if (current.status !== 'APPROVED' || !isDeepStrictEqual(state.delivery, current))
      throw Error(current.reason ?? 'Current local delivery is not approved');
    return { revision: current.revision, proof: current.sourceDigest, validator: current.validator };
  }
  if (!pathProvided(reportPath) || !pathProvided(contextPath))
    throw Error('Ship delivery report and independent context are required');
  const result = validateShipQuality(state.root, { reportPath, contextPath, required: true });
  if (!result.ok) throw Error(result.errors.join('; '));
  const handoff = verifyGitHandoff(state.root, state.runId, result.report);
  return {
    revision: handoff.revision,
    proof: result.proofDigest,
    validator: handoff.validator,
    reportPath,
    contextPath,
  };
}

export function triage(run, input) {
  assertRetroJSON(input);
  const { caller, reportPath, contextPath, analysis, ...request } = input;
  if (!['tdd', 'ship'].includes(caller)) throw Error('Unknown retrospective caller');
  const { version, value: state } = run.read();
  if (!['git', 'local'].includes(state?.alignment?.delivery)) throw Error('No delivery route for retrospective');
  const owner = state.alignment.delivery === 'git' ? 'ship' : 'tdd';
  const pending = {
    schema_version: 1, run_id: state.runId, owner, delivery_status: 'UNKNOWN',
    decision_status: 'INCOMPLETE', required: null, triggers: [],
    opt_out: typeof request.opt_out === 'boolean' ? request.opt_out : null,
  };
  if (caller !== owner) return { ...pending, decision_status: 'DEFERRED', reason: 'Delivery owner handles triage' };
  if (owner === 'tdd' && (reportPath !== undefined || contextPath !== undefined))
    throw Error('Standalone TDD uses its own revalidated approval');

  let delivery;
  let triggers;
  try {
    delivery = currentDelivery(run, state, owner, reportPath, contextPath);
    triggers = checkTriageEvidence(state.root, state.alignment.route, request);
  } catch (error) {
    return { ...pending, reason: error.message };
  }

  const decision = {
    ...pending, delivery_revision: delivery.revision, delivery_proof: delivery,
    decision_status: 'COMPLETE', delivery_status: 'PASS',
    required: !request.opt_out && triggers.length > 0,
    triggers, reason: request.reason, evidence: request.evidence.map(proof => ({ ...proof })),
  };
  const saved = state.retro;
  if (saved && !isDeepStrictEqual(saved.decision, decision))
    throw Error('Triage already recorded with different evidence or decision');
  const nextAnalysis = analysis ?? saved?.analysis;
  if (analysis !== undefined && analysis === null) throw Error('Analysis requires a report');
  if (nextAnalysis !== undefined) checkAnalysis(state.root, decision, nextAnalysis);
  if (saved?.analysis !== undefined && !isDeepStrictEqual(saved.analysis, nextAnalysis))
    throw Error('Analysis already recorded');

  if (!saved || (saved.analysis === undefined && analysis !== undefined)) {
    state.retro = { decision, ...(nextAnalysis === undefined ? {} : { analysis: nextAnalysis }) };
    run.save(state, version);
  } else if (run.read().version !== version) {
    throw Error('Retrospective checkpoint changed during revalidation');
  }
  return decision;
}
