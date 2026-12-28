import { randomUUID } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { executionKey, keyAvailable } from './execution-identity.mjs';
import { compareObservedRoot, paseoHome, resolveRoutingWorkspace, routingError, routingErrorCode, verifyRoutingIdentity } from './routing-authority.mjs';
import { confirmAbsence, confirmRouting } from './routing-absence.mjs';
import { checkRoutingChain } from './routing-chain.mjs';
import { routingAttempts } from './routing-attempt.mjs';
import { collectCatalog } from './routing-catalog.mjs';
import { readRoutingCheckpoint, validateRoutingCheckpoint, validateRoutingHistory, verifyLiveRouting } from './routing-config.mjs';
import { decideRouting, modeReceipt, routingCandidates, routingInput } from './routing-decision.mjs';
import { stageRevision } from './routing-origin.mjs';
import { baseAssignment, checkStage, stageKey } from './routing-stage.mjs';
import { id } from './routing-schema.mjs';
import { advanceTaskAttempt, canReserve, nextExecutionAttempt } from './scheduler.mjs';
import { inventory, verifySliceBase } from './store.mjs';
import { reviewedForValidation } from './wave.mjs';
import { checkLegacyProject } from './project-config.mjs';

const fail = code => { throw routingError(code); };
const terminal = job => ['completed', 'failed', 'absent'].includes(job.state);
function stage(state, request, predecessor) {
  const { phase, taskId, role, assignmentId, instruction } = request;
  const key = stageKey(request);
  let expectedId = baseAssignment(key);
  if (!expectedId || typeof instruction !== 'string' || !instruction.trim()) fail('ROUTING_REQUEST_INVALID');
  if (predecessor) {
    const history = routingAttempts(state, predecessor);
    if (history.at(-1) !== predecessor || predecessor.routingKey !== key ||
        predecessor.role !== role || predecessor.phase !== phase || predecessor.taskId !== taskId)
      fail('ROUTING_STAGE_RESERVED');
    const next = nextExecutionAttempt(predecessor.executionAttempt, { terminal: true, retryAuthorized: true });
    if (!next) fail('ROUTING_DISPATCH_LIMIT');
    expectedId += next;
  } else {
    assertRoutingStageOpen(state, taskId, key);
    if (['retryAbsent', 'retryReason', 'reentryId', 'previousAssignmentId', 'executionAttempt']
      .some(field => Object.hasOwn(request, field))) fail('ROUTING_REQUEST_INVALID');
  }
  if (assignmentId !== expectedId || state.jobs.some(job => job.assignmentId === assignmentId))
    fail('ROUTING_REQUEST_INVALID');
  checkStage(state, key, request, true);
  return key;
}

export function assertRoutingStageOpen(state, taskId, key) {
  if (state.jobs.some(job => job.taskId === taskId && job.routingKey === key)) fail('ROUTING_STAGE_RESERVED');
}

function validateRevision(state, key, request, guard, checkedSuccessor) {
  let origin, base;
  try {
    const { root, alignment, red, green } = state;
    if (realpathSync(root) !== root) throw Error();
    verifySliceBase(state);
    if (request.phase === 'SDD' && (alignment.route !== 'full' || red)) throw Error();
    if (['RED', 'GREEN'].includes(key) && (green || Boolean(red) === (key === 'RED'))) throw Error();
    if (request.phase === 'REVIEW' && state.jobs.some(job => job.phase === 'VALIDATE')) throw Error();
    origin = stageRevision(state, key, true);
    guard?.(state);
    base = inventory(root);
    if (request.revision !== base.digest ||
        (request.phase === 'SDD' && key !== 'draft' && state.documents.some(file => !base.files[file]))) throw Error();
  } catch {
    fail('ROUTING_STALE');
  }
  if ((checkedSuccessor() ?? origin) !== request.revision) fail('ROUTING_STALE');
  if (key === 'validate') reviewedForValidation(state, origin);
  return base;
}

function validateBudget(state, taskId) {
  const active = state.jobs.filter(job => !terminal(job)).map(job => job.taskId);
  if (state.jobs.length >= state.limit || state.progress.some(entry => entry.taskId === taskId && entry.blocked) ||
      !canReserve({ ...state, active, taskId })) fail('ROUTING_DISPATCH_LIMIT');
}

export function routingContext(state) {
  validateRoutingHistory(state);
  const hostId = process.env.FABRICA_ROUTING_HOST_ID;
  const dataClass = process.env.FABRICA_ROUTING_DATA_CLASS;
  const first = state.jobs.find(job => job.routingKey !== undefined);
  if (!id(hostId) || !id(dataClass) || (first && (first.hostId !== hostId || first.dataClass !== dataClass)))
    fail('ROUTING_CONTEXT_INVALID');
  return { hostId, dataClass };
}

function checkPolicy(state) {
  try {
    checkLegacyProject(state.root,'v1/v2');
    verifyLiveRouting(state.root, state.routing);
  }
  catch { fail('ROUTING_LIVE_VETO'); }
}

function save(run, state, version) {
  try { return run.save(state, version); }
  catch (error) {
    if (routingErrorCode(error) === 'ROUTING_CHECKPOINT_INVALID') throw error;
    fail('ROUTING_RESERVATION_CONFLICT');
  }
}

export async function dispatchRouted(run, adapter, request, guard, initial, renderPrompt, predecessorId) {
  const { value: state } = initial;
  try {
    validateRoutingCheckpoint(state, state.root, state.runId);
    if (![state.jobs, state.completed, state.progress, state.tasks].every(Array.isArray) ||
        !state.integration || !state.baseline) throw Error();
  } catch {
    fail('ROUTING_CHECKPOINT_INVALID');
  }
  if (state.kind === 'legacy-handoff' || state.alignment?.status !== 'READY' ||
      state.alignment.delivery !== 'local' || !['low', 'high'].includes(state.alignment.risk))
    fail('ROUTING_RUN_INELIGIBLE');
  if (!request) fail('ROUTING_REQUEST_INVALID');
  const priorFor = snapshot => snapshot.jobs.find(job => job.assignmentId === predecessorId);
  const predecessor = predecessorId === undefined ? undefined : priorFor(state);
  if (predecessorId !== undefined && !predecessor) fail('ROUTING_REQUEST_INVALID');
  const key = stage(state, request, predecessor);
  const first = state.jobs.find(job => job.routingKey !== undefined);
  const firstForKey = predecessor && state.jobs.find(job => job.routingKey === key);
  function checkPredecessor(current, prior) {
    if (!prior) return;
    const code = prior.state === 'absent' ? 'ROUTING_STAGE_RESERVED' : 'ROUTING_REQUEST_INVALID';
    const revision = checkRoutingChain(current, routingAttempts(current, prior), prior, code,
      { current: true, reserve: true });
    if (prior.state === 'absent') {
      if (request.reentryId !== prior.reentryId || request.retryReason !== prior.retryReason)
        fail('ROUTING_REQUEST_INVALID');
    } else if (typeof request.retryReason !== 'string' || !request.retryReason.trim() ||
        request.reentryId !== prior.assignmentId) fail('ROUTING_REQUEST_INVALID');
    return revision;
  }
  if (predecessor?.state === 'absent') confirmAbsence(run, initial, predecessor, 'ROUTING_STAGE_RESERVED', { current: true, reserve: true });
  const { root, routing: snapshot } = state;
  const { hostId, dataClass } = routingContext(state);
  const home = paseoHome();
  validateRevision(state, key, request, guard, () => checkPredecessor(state, predecessor));
  validateBudget(state, request.taskId);
  checkPolicy(state);
  const input = routingInput(state, key, dataClass);
  const { candidates, error, files, rule } = routingCandidates(input);
  if (error) fail(error);
  const catalog = await collectCatalog(adapter, candidates, { providers: 0, models: 0 });
  const decision = decideRouting({ ...input, catalog });
  if (!decision.selected) fail(decision.error);
  const target = snapshot.policy.targets.find(item => item.id === decision.selected);
  const { adapter: adapterName, authority, provider, model, effort, mode } = target;
  const choice = { provider, model, effort, mode };
  if (first && (first.adapter !== adapterName || first.authority !== authority ||
      first.cwd !== root || !id(first.workspaceId))) fail('ROUTING_IDENTITY_UNVERIFIED');
  if (firstForKey && (firstForKey.routingDecision?.selected !== decision.selected ||
      !isDeepStrictEqual(firstForKey.choice, choice))) fail('ROUTING_STALE');
  // The first routed intent fixes the binding for the entire run, even if absent.
  const workspaceId = first ? first.workspaceId : await resolveRoutingWorkspace(adapter, target, root, home);
  const checkIdentity = () => verifyRoutingIdentity(adapter, target, root, workspaceId, home);
  if (first) await checkIdentity();
  function revalidate(current, reservation) {
    const identity = routingContext(current);
    if (identity.hostId !== hostId || identity.dataClass !== dataClass) fail('ROUTING_CONTEXT_INVALID');
    if (paseoHome() !== home) fail('ROUTING_IDENTITY_UNVERIFIED');
    // The scheduler evaluates the candidate with its own intent excluded.
    const available = reservation ? {
      ...current, jobs: current.jobs.filter(job => job !== reservation), progress: state.progress,
    } : current;
    const prior = predecessor && priorFor(available);
    stage(available, request, prior);
    const base = validateRevision(available, key, request, guard, () => checkPredecessor(available, prior));
    validateBudget(available, request.taskId);
    checkPolicy(current);
    return base;
  }

  const prompt = renderPrompt(state, request);
  await checkIdentity();
  const before = readRoutingCheckpoint(run, 'ROUTING_STALE');
  if (!isDeepStrictEqual(before, initial)) fail('ROUTING_STALE');
  const base = revalidate(before.value);
  if (predecessor?.state === 'absent')
    confirmAbsence(run, before, priorFor(before.value), 'ROUTING_STAGE_RESERVED', { current: true, reserve: true });
  const correlation = randomUUID();
  if (before.value.jobs.some(job => job.correlation === correlation)) fail('ROUTING_RESERVATION_CONFLICT');
  const { taskId, assignmentId, phase, role, axis, revision, writes, instruction, outputFields } = request;
  const existingProgress = before.value.progress.find(entry => entry.taskId === taskId);
  let taskProgress = existingProgress ?? { taskId, attempt: 0, reentryIds: [] };
  if (predecessor && predecessor.state !== 'absent') {
    taskProgress = { ...taskProgress, ...advanceTaskAttempt(taskProgress, { type: 'reenter', reentryId: request.reentryId }) };
    if (taskProgress.blocked) fail('ROUTING_DISPATCH_LIMIT');
  }
  const job = {
    taskId, assignmentId, phase, role, ...(axis === undefined ? {} : { axis, fallbackReason: request.fallbackReason ?? null }),
    revision, writes, instruction, ...(outputFields === undefined ? {} : { outputFields }),
    ...(phase === 'REVIEW' ? { files: state.files } : {}),
    runId: state.runId, key: JSON.stringify([phase, role, null]),
    choice, base, state: 'intent', started: new Date().toISOString(),
    attempt: taskProgress.attempt, executionAttempt: predecessor ? predecessor.executionAttempt + 1 : 1,
    ...(predecessor && { previousAssignmentId: predecessor.assignmentId }),
    ...(request.reentryId && { reentryId: request.reentryId, retryReason: request.retryReason }),
    routingKey: key, routingDecision: decision, adapter: adapterName, authority, hostId, cwd: root,
    workspaceId, dataClass, correlation,
    modeReceipt: modeReceipt(target, hostId, { id: workspaceId, root }, rule.test, files),
  };
  const reserved = save(run, {
    ...before.value,
    jobs: [...before.value.jobs, job],
    progress: existingProgress ? before.value.progress.map(entry => entry === existingProgress ? taskProgress : entry) :
      [...before.value.progress, taskProgress],
  }, before.version);
  function reservedState() {
    const current = readRoutingCheckpoint(run, 'ROUTING_RESERVATION_CONFLICT');
    if (!isDeepStrictEqual(current, reserved)) fail('ROUTING_RESERVATION_CONFLICT');
    return { ...current, intent: current.value.jobs.at(-1) };
  }
  let current;
  try {
    try { await checkIdentity(); }
    catch (error) {
      routingContext(reserved.value);
      throw error;
    }
    current = reservedState();
    revalidate(current.value, current.intent);
    reservedState();
  } catch (error) {
    // The intact intent proves this emitter still owns an uninvoked reservation.
    current = reservedState();
    Object.assign(current.intent, { state: 'absent', absenceProof: { kind: 'not-invoked', correlation } });
    const saved = save(run, current.value, current.version);
    confirmRouting(run, saved.version);
    throw error;
  }
  let handle;
  try {
    handle = await adapter.start({ ...choice, runId: state.runId, assignmentId, workspaceId, prompt, correlation });
  } catch { /* The local submission call has settled without a handle. */ }
  current = reservedState();
  const executionId = handle?.executionId;
  if (compareObservedRoot(handle?.cwd, root) !== 'match' ||
      !keyAvailable(current.value, current.intent, executionKey({ ...current.intent, executionId }))) {
    Object.assign(current.intent, { state: 'unknown', startSettled: { correlation } });
    save(run, current.value, current.version);
    fail('ROUTING_START_UNCONFIRMED');
  }
  Object.assign(current.intent, { state: 'active', executionId: handle.executionId });
  save(run, current.value, current.version);
  return current.intent;
}
