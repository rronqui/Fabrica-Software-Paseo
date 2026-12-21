import { isDeepStrictEqual } from 'node:util';
import { assertRetroJSON, checkAnalysis, checkStoredAnalysis, checkTriageEvidence } from '../retro/lib/control.mjs';
import { validateShipQuality } from '../ship/bin/lib.mjs';
import { verifyGitHandoff } from './handoff.mjs';
import { status as waveStatus } from './wave.mjs';

const pathProvided = value => typeof value === 'string' && value.trim() !== '';
const TARGET_FIELDS = ['host', 'repository', 'repositoryId'];
const REPOSITORY = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/;

// The Ship copies the delivery binding from the target it verified on the delivery PR,
// never from .git/config. Only a closed, exact shape is recorded.
function checkDeliveryTarget(value) {
  const plain = value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
  if (!plain || Object.keys(value).sort().join() !== TARGET_FIELDS.join() || value.host !== 'github.com' ||
    !Number.isSafeInteger(value.repositoryId) || value.repositoryId < 1 ||
    typeof value.repository !== 'string' || !REPOSITORY.test(value.repository))
    throw Error('Delivery target requires host github.com, a positive safe repositoryId and OWNER/REPO');
  return { host: value.host, repositoryId: value.repositoryId, repository: value.repository };
}

const retroError = (code, message = code) => Object.assign(Error(message), { code });

// Never resolve a path from the checkpoint to decide whether it is trusted.
function matchesRun(run, state) {
  return pathProvided(run.projectRoot) && pathProvided(run.runId) &&
    state?.root === run.projectRoot && state.runId === run.runId;
}

function currentDelivery(state, owner, reportPath, contextPath, deliveryTarget) {
  if (owner === 'tdd') {
    // Use only the snapshot whose root and ID were just checked.
    const current = waveStatus({ read: () => ({ value: state }) });
    if (current.status !== 'APPROVED' || !isDeepStrictEqual(state.delivery, current))
      throw Error(current.reason ?? 'Current local delivery is not approved');
    return { revision: current.revision, proof: current.sourceDigest, validator: current.validator };
  }
  if (!pathProvided(reportPath) || !pathProvided(contextPath))
    throw Error('Ship delivery report and independent context are required');
  const result = validateShipQuality(state.root, { reportPath, contextPath, required: true });
  if (!result.ok) throw Error(result.errors.join('; '));
  let target;
  if (deliveryTarget !== undefined) {
    // The independent quality context covers the report's entire environment.
    target = checkDeliveryTarget(result.report.context.environment.deliveryTarget);
    if (!isDeepStrictEqual(target, checkDeliveryTarget(deliveryTarget)))
      throw Error('Delivery target differs from the verified quality context');
  }
  const handoff = verifyGitHandoff(state.root, state.runId, result.report);
  return {
    revision: handoff.revision,
    proof: result.proofDigest,
    validator: handoff.validator,
    reportPath,
    contextPath,
    ...(target !== undefined && { target }),
  };
}

function pendingDecision(state, owner, opt_out) {
  return {
    schema_version: 1, run_id: state.runId, owner, delivery_status: 'UNKNOWN',
    decision_status: 'INCOMPLETE', required: null, triggers: [],
    opt_out: typeof opt_out === 'boolean' ? opt_out : null,
  };
}

function completeDecision(state, pending, delivery, request) {
  const triggers = checkTriageEvidence(state.root, state.alignment.route, request);
  return {
    ...pending, delivery_revision: delivery.revision, delivery_proof: delivery,
    decision_status: 'COMPLETE', delivery_status: 'PASS',
    required: !request.opt_out && triggers.length > 0,
    triggers, reason: request.reason, evidence: request.evidence.map(proof => ({ ...proof })),
  };
}

export function triage(run, input) {
  assertRetroJSON(input);
  const { caller, reportPath, contextPath, deliveryTarget, analysis, ...request } = input;
  if (!['tdd', 'ship'].includes(caller)) throw Error('Unknown retrospective caller');
  const { version, value: state } = run.read();
  if (!['git', 'local'].includes(state?.alignment?.delivery)) throw Error('No delivery route for retrospective');
  const owner = state.alignment.delivery === 'git' ? 'ship' : 'tdd';
  const pending = pendingDecision(state, owner, request.opt_out);
  if (!matchesRun(run, state)) return { ...pending, reason: 'Checkpoint does not match the opened run' };
  if (caller !== owner) return { ...pending, decision_status: 'DEFERRED', reason: 'Delivery owner handles triage' };
  if (owner === 'tdd' && (reportPath !== undefined || contextPath !== undefined || deliveryTarget !== undefined))
    throw Error('Standalone TDD uses its own revalidated approval');

  let decision;
  try {
    const delivery = currentDelivery(state, owner, reportPath, contextPath, deliveryTarget);
    decision = completeDecision(state, pending, delivery, request);
  } catch (error) {
    return { ...pending, reason: error.message };
  }

  const saved = state.retro;
  if (saved && !isDeepStrictEqual(saved.decision, decision))
    throw Error('Triage already recorded with different evidence or decision');
  const nextAnalysis = analysis ?? saved?.analysis;
  if (analysis !== undefined && analysis === null) throw Error('Analysis requires a report');
  if (analysis !== undefined) checkAnalysis(state.root, decision, analysis);
  else if (saved?.analysis !== undefined) checkStoredAnalysis(state.root, decision, saved.analysis);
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

/**
 * Read-only view of the recorded retrospective for the post-delivery issue flow.
 * Revalidates the delivery and triage evidence, returns the recorded
 * decision unchanged (including delivery_proof.target) and reapplies the analysis
 * checks, product scope included. Never writes the checkpoint.
 */
export function currentRetro(run) {
  const { value: state } = run.read();
  if (!matchesRun(run, state)) throw retroError('RETRO_ANALYSIS_UNAVAILABLE');
  const decision = state?.retro?.decision;
  const route = state?.alignment?.delivery;
  if (!decision || !['git', 'local'].includes(route)) throw retroError('RETRO_ANALYSIS_UNAVAILABLE');
  const owner = route === 'git' ? 'ship' : 'tdd';
  if (decision.owner !== owner || decision.decision_status !== 'COMPLETE' || decision.delivery_status !== 'PASS')
    throw retroError('RETRO_ANALYSIS_UNAVAILABLE');
  const { reportPath, contextPath, target } = decision.delivery_proof ?? {};
  let expected;
  try {
    const delivery = currentDelivery(state, owner, reportPath, contextPath, target);
    // The checkpoint stores active triggers instead of the original boolean flags.
    const { reason, evidence, opt_out, triggers } = decision;
    if (!Array.isArray(triggers)) throw Error('Recorded triggers must be an array');
    const pending = pendingDecision(state, owner, opt_out);
    expected = completeDecision(state, pending, delivery, {
      reason, evidence, opt_out,
      requested: triggers.includes('requested'),
      first_pilot: triggers.includes('first_pilot'),
      significant_failure: triggers.includes('significant_failure'),
      significant_rework: triggers.includes('significant_rework'),
      user_unblock: triggers.includes('user_unblock'),
    });
  } catch (error) {
    throw retroError('RETRO_DELIVERY_UNVERIFIED', error.message);
  }
  if (!isDeepStrictEqual(expected, decision))
    throw retroError('RETRO_DELIVERY_UNVERIFIED');
  const analysis = state.retro.analysis;
  if (decision.required === true && analysis === undefined) throw retroError('RETRO_ANALYSIS_UNAVAILABLE');
  if (analysis !== undefined) {
    try {
      checkAnalysis(state.root, decision, analysis);
    } catch (error) {
      throw retroError(/product scope/.test(error.message) ? 'RETRO_SCOPE_INVALID' : 'RETRO_DELIVERY_UNVERIFIED', error.message);
    }
  }
  return {
    owner, root: state.root, runId: state.runId, decision: structuredClone(decision),
    ...(analysis !== undefined && { analysis: structuredClone(analysis) }),
  };
}
