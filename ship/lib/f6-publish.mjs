import { randomUUID } from 'node:crypto';
import { closeSync, fsyncSync, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync,
  unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual as equal } from 'node:util';
import { contexts, digest, github, Refusal, requireF6, withdrawalResponseLost } from './f6-github.mjs';

const [review, validation] = contexts;
const pending = 'Confirmação pendente. Retome com reconcile.';
const unconfirmed = 'Escrita sem confirmação. ' + pending;
const inconclusive = 'Leitura inconclusiva na entrega. ' + pending;
const recoveredWrite = 'Falha de gravação local recuperada.';
const receiptWriteFailure = 'Falha ao gravar o recibo.';
const withdrawalElsewhere = 'Retirada pendente em outro destino.';
const suspendedDecision = 'Decisão suspensa, comprovar reavaliação da geração atual';
const disarmPending = 'Desarme pendente.';
const disarmed = 'Pedido anterior desarmado, reconciliar antes de publicar';
const policyConflict = 'reserva ou mudança de política';
const ciPending = 'CI final pendente.';
const mergePending = 'Merge consumado. ' + ciPending;
const mergeUnconfirmed = 'Merge consumado. Confirmação pendente.';
const revokedMerge = 'Merge consumado com prova revogada. Suspender entrega.';
const noCurrentProof = 'Sem prova vigente. Suspender entrega.';
const titleMismatch = 'E_QUALITY:mismatch:generated';
const targetMismatch = 'destino ou origem do PR divergente';
const titleDigest = title => digest(JSON.stringify(title));
const exists = file => lstatSync(file, { throwIfNoEntry: false });
const createPrivate = file => openSync(file, 'wx', 0o600);

function writeDurable(fd, bytes) {
  try {
    writeFileSync(fd, bytes);
    fsyncSync(fd);
  } finally { closeSync(fd); }
}

function receiptName(config, head) {
  const { host, repositoryId } = config.policy;
  return digest(JSON.stringify([host, repositoryId, head])) + '.json';
}

function changedBaseOnly(receipt, target) {
  return !!target && equal({ ...receipt.target, baseSha: target.baseSha }, target);
}

// The head owns the lock, not the actions. A merge anywhere in the chain
// wins over every generation of this PR, even an unanswered disable.
function requestState(receipt, config, number) {
  const matchesPR = target => target?.prNumber === number && target.host === config.policy.host &&
    target.repositoryId === config.repo.id;
  let selected;
  for (let decision = receipt; decision; decision = decision.previous) {
    const terminal = [decision.otherBaseMerge, decision].find(item =>
      matchesPR(item?.target) && (item.integrated || item.mergeObserved === true));
    if (terminal) return { decision, terminal, target: terminal.target };
    if (selected || !Array.isArray(decision.actions)) continue;
    const own = matchesPR(decision.target);
    // A minimal receipt has only the PR number and the reserved head.
    // Its targetless confirmation still closes earlier attempts of that PR.
    const implicit = own || (decision.target?.prNumber === number && decision.target.host === undefined);
    // A merge intent belongs to its decision. A protective disable has
    // its own destination. Confirmed v1 actions can omit the latter.
    const last = decision.actions.findLast(a => a?.operation === 'disable' ?
      (a.target ? matchesPR(a.target) : implicit) : a?.operation === 'merge' && own);
    if (!last && !own) continue;
    const disarm = last?.operation === 'disable' && !last.confirmed ? last : undefined;
    const scheduled = own && decision.merge === true && decision.actions.some(a => a?.operation === 'merge');
    const pendingSchedule = scheduled && decision.target.prClass === 'product' &&
      (decision.armed === false || (disarm && changedBaseOnly(decision, disarm.target)));
    const target = disarm?.target?.prClass === 'product' ? disarm.target :
      pendingSchedule ? decision.target : undefined;
    // Previous decisions can bind a pending read, never a current schedule.
    selected = { decision, disarm, scheduled: decision === receipt && scheduled, pendingSchedule, target };
  }
  return selected ?? {};
}

// The reply can contradict even the head SHA. Locate the requested PR in
// the private v1 receipts, then verify the exact image under its own lock.
function findRequest(config, number, pullRequestedPR) {
  const directory = config.file + '.ship';
  const stat = exists(directory);
  if (!stat) return;
  requireF6(stat.isDirectory(), 'diretório de recibos inválido');
  let request;
  for (const name of readdirSync(directory)) {
    if (!/^[a-f0-9]{64}\.json$/.test(name)) continue;
    const file = path.join(directory, name);
    const entry = exists(file);
    if (entry?.isDirectory()) {
      // Reconcile still checks the PR, but no remote result can clear the local refusal.
      try { pullRequestedPR(); } catch { /* The invalid receipt takes precedence. */ }
    }
    requireF6(entry?.isFile() && entry.nlink === 1, 'recibo privado inválido');
    const image = readFileSync(file, 'utf8');
    const receipt = JSON.parse(image);
    const { target } = requestState(receipt, config, number);
    if (!target) continue;
    const { headSha, host, repositoryId, repository, sourceRepository } = target;
    requireF6(!request && host === config.policy.host && repositoryId === config.repo.id &&
      repository === config.repo.full_name && sourceRepository === repository &&
      typeof headSha === 'string' && /^[a-f0-9]{40}$/.test(headSha) && name === receiptName(config, headSha),
      'recibo divergente');
    request = { headSha, image };
  }
  return request;
}

// One coordinator, one private location per policy. Only recover a stale lock
// when its local owner demonstrably exited. A recovery race fails closed.
function reserve(config, head, image) {
  const directory = config.file + '.ship';
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  requireF6(exists(directory).isDirectory(), 'diretório de recibos inválido');
  const file = path.join(directory, receiptName(config, head));
  const lock = file + '.lock';
  const recovery = lock + '.recover';
  const owner = { pid: process.pid, token: randomUUID() };
  const reservation = JSON.stringify(owner);
  const claim = name => writeDurable(createPrivate(name), reservation);
  const read = name => JSON.parse(readFileSync(name, 'utf8'));
  requireF6(!exists(recovery), 'recuperação de reserva pendente');
  try { claim(lock); }
  catch (error) {
    if (error.code !== 'EEXIST') throw error;
    claim(recovery);
    try {
      const other = read(lock);
      let dead = false;
      try { process.kill(other.pid, 0); } catch (e) { dead = e.code === 'ESRCH'; }
      requireF6(dead && equal(read(lock), other), 'reserva de publicação ocupada');
      unlinkSync(lock);
      claim(lock);
    } finally { unlinkSync(recovery); }
  }
  // Keep the exact durable image apart from the mutable receipt. Only the
  // initial read and our own replacement can establish a new baseline.
  // image is undefined until inspected, null for confirmed absence.
  const lostLock = 'reserva de publicação perdida';
  // Any failed check blocks further writes. Only a proven loss rules out
  // independently checking ownership during cleanup.
  let checkFailure = null;
  function ownershipFailure() {
    try { return equal(read(lock), owner) ? null : lostLock; }
    catch (error) {
      return error?.code === 'ENOENT' ? lostLock : 'Falha ao conferir a reserva de publicação.';
    }
  }
  function checkOwner() {
    checkFailure ??= ownershipFailure();
    requireF6(!checkFailure, checkFailure);
  }
  function verify(replacement) {
    checkOwner();
    let stored;
    try {
      const stat = exists(file);
      requireF6(!stat || (stat.isFile() && stat.nlink === 1),
        image === undefined ? 'recibo privado inválido' : 'recibo divergente');
      stored = stat ? readFileSync(file, 'utf8') : null;
      requireF6(image === undefined || stored === image || stored === replacement, 'recibo divergente');
    } catch (error) {
      checkFailure = error instanceof Refusal ? error.message :
        error?.code === 'ENOENT' ? 'recibo divergente' : 'Falha ao conferir o recibo.';
      throw new Refusal(checkFailure);
    }
    image = stored;
  }
  return {
    get checkFailure() { return checkFailure; },
    check() {
      verify();
      return image === null ? null : JSON.parse(image);
    },
    save(value) {
      const bytes = JSON.stringify(value);
      if (bytes === image) return verify();
      checkOwner();
      const next = file + '.' + randomUUID();
      // Only a successful exclusive open gives us a temporary to clean up.
      const fd = createPrivate(next);
      let replacing = false;
      try {
        writeDurable(fd, bytes);
        verify();
        replacing = true;
        renameSync(next, file);
        image = bytes;
      } catch (error) {
        try { unlinkSync(next); } catch { /* The rename may have completed. */ }
        if (replacing) verify(bytes);
        throw error;
      }
      if (process.platform !== 'win32') {
        const fd = openSync(directory, 'r');
        try { fsyncSync(fd); } finally { closeSync(fd); }
      }
    },
    // Return a safe notice so cleanup cannot replace the publication outcome.
    release() {
      if (checkFailure === lostLock) return;
      const failure = ownershipFailure();
      if (failure) return failure;
      try { unlinkSync(lock); }
      catch { return 'Falha ao liberar a reserva de publicação.'; }
    },
  };
}

function samePolicy(a, b) {
  return equal(a.policy, b.policy) && a.file === b.file && a.user === b.user && a.app === b.app &&
    a.repo.id === b.repo.id && a.repo.default_branch === b.repo.default_branch;
}

function matches(status, intent, ref, user) {
  return status && status.context === intent.context && status.description === ref &&
    status.state === intent.state && status.creator?.id === user &&
    Number.isSafeInteger(status.id) && status.id > 0 && (!intent.id || intent.id === status.id);
}

function affectedControls({ eligible, stage, missing, lost }) {
  if (eligible || stage === 'renewal') return [];
  if (stage === 'proof') return missing ? contexts : [];
  return contexts.filter(key => key === review ? lost.review : lost.validation);
}

function boundRejection(proof) {
  return proof.stage === 'decision' && !!proof.fingerprint;
}

// Only a complete close/reopen cycle after the confirmed request can explain
// its disappearance. The previous generation must still prefix this PR's history.
function scheduleEnded(receipt, { expected, generation }, eventTypes, request) {
  // Base advancement does not change which request ended. Renewal still
  // checks the complete current target, including the new base commit.
  if (!receipt.suspendedAt || !request.scheduled || request.disarm || !receipt.armed ||
    !changedBaseOnly(receipt, expected)) return false;
  const prior = receipt.generation;
  if (!Array.isArray(prior) || !equal(generation.slice(0, prior.length), prior)) return false;
  const changes = eventTypes.slice(prior.length).filter(type => type === 'closed' || type === 'reopened');
  return changes.length > 0 && changes.length % 2 === 0 &&
    changes.every((type, i) => type === (i % 2 === 0 ? 'closed' : 'reopened'));
}

// A response is evidence of the request only. Each current value, including
// one left by an interrupted POST, must be recovered from the remote history.
function reconcileHistory(receipt, { latest, history }, user) {
  const confirmed = {};
  for (const context of contexts) {
    const intent = receipt?.actions.findLast(a => a.context === context);
    const status = latest[context];
    if (!intent && !status) continue;
    if (!intent && receipt?.replaces?.[context] === status?.id && status) continue;
    // An unanswered first rejection can be retried only against the same
    // empty history. A missing prior status is never evidence of absence.
    const unanswered = intent?.state === 'failure' && !intent.confirmed && !intent.id && !intent.answered;
    if (unanswered && !status &&
      !receipt.proof.eligible && receipt.revoked && receipt.withdrawal?.includes(context) &&
      !receipt.replaces?.[context] && !receipt.actions.some(a => a !== intent && a.context === context) &&
      !history.some(s => s.context === context)) continue;
    if (unanswered && status?.state === 'success') {
      // Only the exact last confirmed success proves that this withdrawal
      // can be retried. A later success must never mask an earlier failure.
      const prior = receipt.actions.findLast(a => a.context === context && a.confirmed);
      requireF6(receipt.revoked && prior?.id && matches(status, prior, receipt.ref, user) &&
        !history.some(s => s.context === context && s.description === receipt.ref && s.state === 'failure'),
        'retirada divergente, reconciliação pendente');
      continue;
    }
    requireF6(intent && matches(status, intent, receipt.ref, user),
      'histórico divergente ou intenção sem confirmação, reconciliação pendente');
    intent.id = status.id;
    intent.confirmed = true;
    confirmed[context] = status.state;
  }
  return confirmed;
}

// Local to one delivery. Keep causes in observation order, separate from the
// outstanding effects and from the checks that can still fail during cleanup.
function diagnostics(store) {
  const causes = new Set();
  return {
    causes,
    withdrawals: new Set(),
    elsewhere: false,
    disarm: false,
    resumeReadFailed: false,
    prefix: null,
    record(error) {
      if (!(error instanceof Refusal)) return;
      if (error.message === withdrawalElsewhere) this.elsewhere = true;
      else if (error.message === disarmPending) this.disarm = true;
      else causes.add(error.message);
    },
    message(result, cleanup) {
      const check = store.checkFailure;
      // Recovery may have proved a conflict already reported by the caller.
      causes.delete(check);
      // A cleanup failure preserves the normal result, including its CI notice.
      if (result === mergePending) causes.delete(ciPending);
      const withdrawal = this.elsewhere ? withdrawalElsewhere : this.withdrawals.size && 'Retirada pendente.';
      const parts = [result, this.prefix, ...causes, withdrawal].filter(Boolean);
      // A historical action must not mask an otherwise unexplained read failure.
      if (!parts.length && !check && (!this.disarm || this.resumeReadFailed)) parts.push(inconclusive);
      if (this.disarm) parts.push(disarmPending);
      if (check) parts.push(check);
      if (cleanup && cleanup !== check) parts.push(cleanup);
      return parts.join(' ');
    },
  };
}

function publish({ service, config, number, url, branch, now, sleep, initial, store, facts, preflight }) {
  const { policy, user } = config;
  // Activation changes the lifecycle state and bootstrap evidence. Only reuse
  // the draft receipt when every comparable field and original defence match.
  const policyDigest = digest(JSON.stringify(['host', 'repositoryId', 'branch', 'policyVersion',
    'requiredChecks', 'strict', 'requirePullRequest', 'allowAutoMerge', 'previous', 'additional',
    'protection'].map(key => policy[key])));
  if (initial?.prClass === 'version' && initial.merged) facts.prefix = mergeUnconfirmed;
  let receipt = store.check();
  // Local recovery can preserve intent, never reopen status POSTs on this call.
  let interrupted = false;
  const request = (image = receipt) => requestState(image, config, number);
  const binding = request();
  const { terminal, pendingSchedule: resuming } = binding;
  const historical = binding.target && binding.decision !== receipt;
  const internal = repo => repo?.id === config.repo.id && repo.full_name === config.repo.full_name;
  if (binding.target && !terminal) {
    const { decision } = binding;
    requireF6(decision.user === user && decision.policyDigest === policyDigest && (!resuming || Array.isArray(decision.generation)),
      'emissor ou política do recibo divergente');
    try { initial = resumeRequest(); }
    catch (error) {
      if (!resuming) {
        facts.disarm = true;
        facts.resumeReadFailed = !(error instanceof Refusal);
      }
      throw error;
    }
  } else if (terminal) {
    // A terminal receipt needs no pending action or approval to bind the PR.
    initial = service.pull(number);
    requireF6(changedBaseOnly(terminal, destination(initial)), targetMismatch);
  } else if (preflight) return initial;
  requireF6(initial, targetMismatch);
  const head = initial.head.sha;
  const version = initial.prClass === 'version';
  const minimalTarget = { prNumber: number, headSha: head };
  // A previous call can leave an outstanding control even before its POST.
  // Sharing or an unreadable history on this call cannot clear that intent.
  if (!historical && Array.isArray(receipt?.actions)) {
    for (const context of contexts) {
      const last = receipt.actions.findLast(a => a?.context === context);
      const revoked = receipt.revoked && Array.isArray(receipt.withdrawal) && receipt.withdrawal.includes(context);
      if (last?.state === 'failure' ? !last.confirmed : revoked) facts.withdrawals.add(context);
    }
  }
  let pr = initial;
  let generatedTitle;
  let first = true;
  let until = Infinity;
  let disarmedTarget;
  let disarmWriteFailed = false;
  let withdrawalGeneration;
  function save(onWriteFailure) {
    try { store.save(receipt); }
    catch (error) {
      interrupted = true;
      if (!(error instanceof Refusal) && !store.checkFailure) onWriteFailure?.();
      throw error;
    }
  }
  function saveSuspension(recoveryNotice, onWriteFailure) {
    try { save(); }
    catch (error) {
      // Retry only the same suspended image, with the same timestamp. An
      // already replaced image only needs verification. Never resume POSTs.
      if (store.checkFailure) throw error;
      // Report only an exhausted write, before converting it to a safe notice.
      try { save(onWriteFailure); }
      catch (retryError) {
        if (!recoveryNotice || retryError instanceof Refusal) throw retryError;
        throw new Refusal(pending, { cause: retryError });
      }
      if (!recoveryNotice || error instanceof Refusal) throw error;
      // Record the verified recovery before a later read or save can fail in finally.
      facts.causes.add(recoveryNotice);
      throw new Refusal(recoveryNotice, { cause: error });
    }
  }
  function newReceipt() {
    return { ref: randomUUID(), policyVersion: policy.policyVersion, policyDigest, state: policy.state,
      user, at: now(), target: minimalTarget, proof: { eligible: false }, actions: [] };
  }
  function minimalReceipt(decision = receipt) {
    return equal(decision?.target, minimalTarget) && equal(decision.proof, { eligible: false }) &&
      !decision.generation && !decision.revoked && !decision.withdrawal && !decision.merge &&
      decision.actions.every(a => a.operation === 'disable');
  }
  function suspend(context, recoveryNotice, decision = receipt) {
    // The first durable image must already invalidate the previous evaluation.
    receipt ??= newReceipt();
    decision ??= receipt;
    decision.suspended = true;
    decision.suspendedAt = Math.max(now(), (decision.suspendedAt ?? 0) + 1);
    decision.suspension = context;
    saveSuspension(recoveryNotice);
  }
  function onShared() {
    // The target is already known to be shared even if suspension fails.
    facts.causes.add('ponta compartilhada, reavaliar');
    suspend(null);
  }
  // A completed negative decision can be replaced normally. A remaining
  // intent, including the next control, must never outlive its evaluation.
  function pendingRejection() {
    return receipt?.revoked && !receipt.suspended && !receipt.suspendedAt && boundRejection(receipt.proof) &&
      receipt.withdrawal.some(key => !receipt.actions.some(a => a.context === key && a.state === 'failure' && a.confirmed));
  }
  function invalidateReplacement(fingerprint) {
    if (!pendingRejection()) return;
    const original = receipt.proof;
    const changedTitle = version && receipt.target.prNumber === number && pr.head.sha === head &&
      typeof pr.title === 'string' && original.releaseTitle && pr.title !== original.releaseTitle;
    if (changedTitle || (fingerprint && fingerprint !== original.fingerprint)) {
      suspend({ expected: receipt.target, generation: receipt.generation });
    }
  }
  function clearPendingTitle() {
    delete receipt.pendingTitleDigest;
    delete receipt.pendingTitleChanged;
  }
  // Only the pinned trees can settle a pending comparison. Reuse their
  // digest for subsequent reads of this exact target, never as approval.
  function compareTitles(expected, releaseTitle) {
    if (!releaseTitle) return;
    generatedTitle = { target: expected, digest: titleDigest(releaseTitle) };
    if (receipt?.pendingTitleDigest === undefined || !equal(receipt.target, expected)) return;
    if (receipt.pendingTitleChanged || receipt.pendingTitleDigest !== generatedTitle.digest) return titleMismatch;
    clearPendingTitle();
    saveSuspension();
  }
  function readProof(expected, generation, previous) {
    const renewal = previous ? { previous, events: generation, suspended: receipt.suspended } : undefined;
    // A renewed approval has its own inventory, independent of its predecessor.
    const approval = receipt?.proof.eligible && equal(receipt.target, expected) ? receipt.proof : undefined;
    // Keep the current origin checks out of the v1 receipt and decision.
    // A confirmed last failure still needs comparison on subsequent reconciliations.
    const compareLegacy = version && receipt?.revoked && !receipt.suspended && !receipt.suspendedAt &&
      !receipt.proof.eligible && boundRejection(receipt.proof) && Array.isArray(receipt.proof.executions) &&
      equal(receipt.target, expected) && equal(receipt.generation, generation) && pr.title === receipt.proof.releaseTitle;
    const observation = { compareInput: pendingRejection(), compareLegacy };
    const proof = service.proof(expected, renewal, approval, pr, observation);
    const titleLoss = compareTitles(expected, observation.releaseTitle);
    // Reconstruct the canonical list from the proof even when the receipt omits it.
    if (observation.executions) proof.executions = observation.executions;
    if (!proof.eligible) facts.causes.add(proof.reason + '.');
    invalidateReplacement(observation.fingerprint);
    const rejected = contexts.filter(key => key === review ? observation.rejected?.review : observation.rejected?.validation);
    return { proof, rejected, titleLoss, legacyExecutions: observation.legacyExecutions };
  }
  function sameRejection({ proof, legacyExecutions }) {
    // Compare the complete historical image without changing the decision or receipt.
    return equal(receipt.proof, legacyExecutions ? { ...proof, executions: legacyExecutions } : proof);
  }
  function checkTime() {
    requireF6(now() < until, 'Prazo de acompanhamento expirado. ' + pending);
  }
  function checkTitle() {
    requireF6(!version || (typeof initial.title === 'string' && typeof pr.title === 'string'),
      'leitura do PR inconclusiva');
  }
  function checkReceipt() {
    requireF6(equal(store.check(), receipt), 'recibo divergente');
    // Only a completed check of the unchanged policy can retain the
    // confirmation for this PR. An interrupted read proves no conflict.
    const confirmed = authorityConfirmed;
    authorityConfirmed = false;
    if (exists(config.file + '.lock') || !equal(JSON.parse(readFileSync(config.file, 'utf8')), policy)) {
      facts.causes.add(policyConflict);
      throw new Refusal(policyConflict);
    }
    authorityConfirmed = confirmed;
    checkTime();
  }

  function write(action, effect) {
    requireF6(!action.context || !interrupted, pending);
    checkReceipt();
    const owner = historical && action.operation === 'disable' ? request().decision : receipt;
    if (!owner.actions.includes(action)) owner.actions.push(action);
    if (action.operation === 'merge') {
      receipt.merge = true;
      // Confirmation of an earlier, disabled request cannot cover this one.
      receipt.armed = false;
    }
    action.at = now();
    save();
    try {
      if (action.operation === 'disable') checkReceipt();
      else checkTime();
      const response = effect();
      if (response === withdrawalResponseLost) {
        // Only this loss allows continuation after durable history confirmation.
        action.answered = false;
        return;
      }
      if (action.context) {
        requireF6(matches(response, action, receipt.ref, user), unconfirmed);
        action.id = response.id;
      }
      action.answered = true;
    } catch {
      action.answered = false;
      throw new Refusal(unconfirmed);
    } finally {
      try { save(); }
      catch (error) {
        if (action.operation !== 'disable') throw error;
        facts.causes.add(receiptWriteFailure);
        // The reserved image is either our intent or our replacement. Roll
        // back only the unsaved reply, keeping the action for the PR reread.
        const durable = store.check();
        const stored = (historical ? request(durable).decision : durable).actions.at(-1);
        if (!Object.hasOwn(stored, 'answered')) delete action.answered;
      }
    }
  }
  function preserveTitleLoss(reason, affected, confirm) {
    recordWithdrawal(reason, affected);
    try {
      // An armed request needs fresh authority even if the local save failed.
      try { persistWithdrawal(affected, recoveredWrite); }
      finally { confirm(); }
    } catch (error) {
      facts.causes.add(error instanceof Refusal ? pending : inconclusive);
      // The refresh in finally can observe a merge after a failed local save.
      if (mergeKnown()) {
        facts.record(error);
        stopAfterMerge(revokedMerge);
      }
      throw error;
    }
  }

  function refreshBeforeAdvance(confirmed, reason) {
    const observed = pr;
    if (pullPR(() => confirmPR(), reason)) {
      withdraw(reason, contexts.filter(key => confirmed[key] === 'success'), receipt.generation);
    }
    return observed;
  }
  function post(context, state, confirmed) {
    if (version && state === 'success') {
      // Recheck after the proof and CI reads, especially before the last green.
      const reason = 'PR de versão alterado ou desarme pendente';
      const observed = refreshBeforeAdvance(confirmed, reason);
      if (mergeKnown()) return finish();
      requireF6(!pr.auto_merge && pr.state === 'open' && pr.prClass === 'version' &&
        pr.title === observed.title && equal(pr.head, observed.head) && equal(pr.base, observed.base), reason);
    }
    write({ context, state }, () => service.post(head, context, state, receipt.ref));
  }

  // pull verifies the URL and number. Recheck the latest PR even on error,
  // since it may have changed after this observation confirmed authority.
  let authorityConfirmed = false;
  // The reservation is per head. A recorded merge or title belongs to one
  // complete target, even when another PR uses the same commit.
  function destination(snapshot) {
    const { base, head: source, prClass } = snapshot;
    if (!internal(base.repo) || !internal(source.repo)) return;
    return {
      host: policy.host, repositoryId: config.repo.id, repository: config.repo.full_name,
      prNumber: snapshot.number, prClass, baseRef: base.ref, baseSha: base.sha,
      sourceRepository: source.repo.full_name, sourceRef: source.ref, headSha: source.sha,
    };
  }
  const sameDestination = () => !!receipt?.target && equal(receipt.target, destination(pr));
  const mergeKnown = () => pr.merged || !!request().terminal;
  const sameSource = () => pr.prClass === initial.prClass && typeof pr.head.ref === 'string' && pr.head.ref.length > 0 &&
    internal(pr.base.repo) && internal(pr.head.repo) && pr.base.ref === config.repo.default_branch &&
    pr.head.sha === head && pr.head.ref === initial.head.ref && (!branch || pr.head.ref === branch);
  const prInScope = () => !mergeKnown() && pr.state === 'open' && sameSource();
  const inScope = () => authorityConfirmed && prInScope();

  // Count an unanswered success as a candidate. Only the paginated history
  // under fresh authority can authorize a withdrawal.
  function successIntents() {
    return contexts.filter(key => receipt.actions.findLast(a => a.context === key)?.state === 'success');
  }

  // Check the durable binding also on recovery, before a product can use
  // the reservation of a version on the same head.
  function checkDestination() {
    if (!receipt) return;
    if (receipt.target?.prClass === 'version') requireF6(version, targetMismatch);
    if (!version) return;
    const target = destination(pr);
    if (receipt.otherBaseMerge) requireF6(equal(receipt.otherBaseMerge.target, target), targetMismatch);
    if (mergeKnown()) return; // recordMerge checks the binding before its first save.
    if (disarmedTarget) requireF6(equal(target, disarmedTarget), targetMismatch);
    // A change of base commit on the same branch still follows §14.3.
    requireF6(minimalReceipt() || equal(receipt.target, target) ||
      (!receipt.integrated && !receipt.mergeObserved && changedBaseOnly(receipt, target)), targetMismatch);
  }

  // Run under the head reservation for the initial PR and every reread.
  function capturePR() {
    checkDestination();
    if (!version || !sameDestination()) return;
    const merged = mergeKnown();
    if (!sameSource() || !receipt.proof.eligible || typeof pr.title !== 'string' ||
        (receipt.suspended && receipt.pendingTitleDigest === undefined &&
          successIntents().every(key => receipt.withdrawal?.includes(key)))) return;
    const observed = titleDigest(pr.title);
    if (equal(generatedTitle?.target, receipt.target)) {
      if (generatedTitle.digest === observed) return;
      if (!merged) return titleMismatch;
    }
    // Two distinct texts cannot both equal the same generated title. Keep
    // the first digest and one sticky bit until the trees are available.
    if (receipt.pendingTitleDigest === undefined) receipt.pendingTitleDigest = observed;
    else if (receipt.pendingTitleDigest !== observed && !receipt.pendingTitleChanged) receipt.pendingTitleChanged = true;
    else return;
    // A merge saves both observations together and can only be confirmed
    // by reading the proof. Never schedule a withdrawal on this path.
    if (!merged) saveSuspension();
  }

  function currentProtection(reason = 'política alterada durante entrega') {
    authorityConfirmed = false;
    let current;
    try { current = service.protection(); }
    catch (error) {
      // With auto-merge off, withdrawal itself makes the first protection read.
      if (version && receipt?.proof?.eligible && facts.withdrawals.size) {
        facts.causes.add(error instanceof Refusal ? pending : inconclusive);
      }
      throw error;
    }
    requireF6(samePolicy(current, config), reason);
    return current;
  }

  // A disarm uses the component from the current protected base, even
  // when the receipt targets an older one.
  function confirmAuthority(current) {
    requireF6(pr.head.sha === head && pr.head.ref === initial.head.ref && pr.prClass === initial.prClass,
      'ponta ou classe mudou, reavaliar');
    // Recovery can disarm even when target() refuses the PR. Check the base first.
    if (!version && (resuming || request().target || pr.auto_merge)) requireF6(pr.base.sha === current.baseSha, targetMismatch);
    if (version) requireF6(pr.base.sha === current.baseSha && pr.head.ref === service.versionRef(current),
      pr.auto_merge ? 'pedido armado fora do escopo' : 'referência de versão divergente');
    authorityConfirmed = current.policy.state === 'active';
  }

  function suspendRequest() {
    facts.causes.add(targetMismatch);
    const { decision } = request();
    if (!decision.suspendedAt) suspend(decision.generation ?
      { expected: decision.target, generation: decision.generation } : null, recoveredWrite, decision);
  }

  function ownRequest(snapshot) {
    return snapshot.auto_merge?.enabled_by.id === user && snapshot.auto_merge.merge_method === 'squash';
  }

  // The first valid read may be followed by a refresh before confirmation.
  // Neither read can transfer the outstanding request to another target.
  function resumeRequest(attemptTarget) {
    const { disarm, target: intended, pendingSchedule, decision } = request();
    const snapshot = service.pull(number, raw => observeRequestDestination(raw, intended));
    if (snapshot.prClass !== intended.prClass) {
      suspendRequest();
      throw new Refusal(targetMismatch);
    }
    const target = destination(snapshot);
    if (attemptTarget) requireF6(equal(target, attemptTarget), targetMismatch);
    if (!pendingSchedule) {
      // An external request grants no scheduling authority, even on the original base.
      requireF6(equal(target, intended), targetMismatch);
      return snapshot;
    }
    const advanced = !equal(decision.target, target);
    if (advanced) {
      // Only the disarm can bind a merge on a newer base to this request.
      requireF6(changedBaseOnly(decision, target) &&
        (snapshot.merged ? equal(target, disarm?.target) : snapshot.state === 'open'), pending);
    }
    if (!snapshot.merged && snapshot.auto_merge && (advanced || disarm)) {
      requireF6(ownRequest(snapshot), pending);
    }
    return snapshot;
  }

  // Compare known fields even for a merged PR. A missing read or an unreadable class alone
  // cannot invalidate the decision, and only a validated PR can grant authority.
  function observeRequestDestination(snapshot, target) {
    if (!snapshot) return;
    const { head: source, base } = snapshot;
    const differs = (value, expected) => typeof value === 'string' && value.length > 0 && value !== expected;
    const differentId = (value, expected) => Number.isSafeInteger(value) && value > 0 && value !== expected;
    const differentPR = differentId(snapshot.number, target.prNumber) || differs(snapshot.html_url, url) ||
      differentId(source?.repo?.id, target.repositoryId) || differs(source?.repo?.full_name, target.sourceRepository) ||
      differentId(base?.repo?.id, target.repositoryId) || differs(base?.repo?.full_name, target.repository) ||
      differs(source?.ref, target.sourceRef) || differs(source?.sha, target.headSha) ||
      differs(base?.ref, target.baseRef);
    // A matching disarm on an advanced base still invalidates the original proof.
    if (!differentPR && !differs(base?.sha, target.baseSha) &&
      !differs(base?.sha, request().decision.target.baseSha ?? target.baseSha)) return;
    suspendRequest();
    // A base commit alone invalidates the proof, but may still allow a disarm.
    requireF6(!differentPR, targetMismatch);
  }

  function pullPR(confirm, reason = titleMismatch) {
    authorityConfirmed = false;
    // A confirmed schedule can acquire its first pending disarm during this call.
    const current = request();
    pr = current.target && !current.terminal ? resumeRequest(disarmedTarget) : service.pull(number);
    if (capturePR()) {
      preserveTitleLoss(reason, successIntents(), () => confirm(reason));
      return reason;
    }
    confirm();
  }
  function confirmPR(current) {
    if (mergeKnown()) return;
    try {
      if (!current && !pr.auto_merge) return;
      confirmAuthority(current ?? currentProtection());
    } finally {
      // The title was observed even if component verification failed.
      invalidateReplacement();
    }
  }
  function refreshPR(current) {
    return pullPR(() => confirmPR(current));
  }

  function recordMerge() {
    const { terminal: recorded, disarm, decision } = request();
    const target = destination(pr);
    const boundDisarm = !version && !!target && equal(target, disarm?.target);
    let owner = recorded || boundDisarm || historical ? decision : receipt;
    if (!recorded && (version || boundDisarm) && (!owner || minimalReceipt(owner))) {
      // A disarm proves no decision. Bind only to the complete destination
      // observed before the effect and reconfirmed on the merge response.
      requireF6(sameSource() && equal(target, disarmedTarget ?? destination(initial)), targetMismatch);
      receipt ??= newReceipt();
      owner ??= receipt;
      owner.target = target;
    }
    requireF6(owner, 'Sem recibo. Suspender entrega.');
    let evidence = recorded ?? owner;
    if (!recorded && !equal(owner.target, target)) {
      requireF6(sameSource() && (boundDisarm || (version && changedBaseOnly(owner, target))), targetMismatch);
      // Only the exact protective intent can bind another product PR.
      // The alternative slot never inherits or replaces an approval.
      evidence = owner.otherBaseMerge ??= { target, eligible: false };
    }
    requireF6(equal(evidence.target, target), targetMismatch);
    const protective = !version && (evidence !== owner || (!owner.merge &&
      (boundDisarm || owner.actions.some(a => a.operation === 'disable' && equal(a.target, target)))));
    // A merged PR can lack a SHA. An open PR can have a temporary one.
    // Neither can replace an integration already pinned to this destination.
    const commit = pr.merge_commit_sha;
    const coherent = pr.merged && pr.state === 'closed' && (!version || pr.auto_merge === null) &&
      typeof commit === 'string' && /^[a-f0-9]{40}$/.test(commit);
    if (coherent) {
      // Verify the event before pinning a late SHA in either destination.
      if (evidence.mergeObserved) {
        if ((historical || protective) && !evidence.integrated) {
          service.verifyHistoricalMerge(pr, config, branch);
        }
        else service.target(pr, config, branch);
      }
      evidence.integrated ??= commit;
      delete evidence.mergeObserved;
    } else if (!evidence.integrated) evidence.mergeObserved = true;
    // A late SHA belongs to the original evidence. Keep the renewed
    // decision intact and never use it to confirm the older PR's proof.
    if (!recorded || (!historical && evidence === receipt)) {
      owner.suspended = true;
      // Recording another destination's merge during recovery must leave the
      // owner's approval renewable without redating an existing suspension.
      if (evidence !== owner && !owner.suspendedAt) {
        owner.suspendedAt = Math.max(now(), 1);
        owner.suspension = null;
      }
      if (!recorded && historical && receipt && !receipt.suspendedAt) {
        receipt.suspended = true;
        receipt.suspendedAt = Math.max(now(), 1);
        receipt.suspension = null;
      }
    }
    saveSuspension();
    requireF6(coherent && evidence.integrated === commit, 'evento de merge ausente ou divergente');
    requireF6(evidence === receipt && !protective, noCurrentProof);
  }

  function stopAfterMerge(warning) {
    // The PR already proved the merge, even if the local record cannot be saved.
    if (version) facts.prefix = mergeUnconfirmed;
    facts.causes.add(warning);
    try { recordMerge(); }
    catch (error) {
      if (error instanceof Refusal) facts.record(error);
      else if (!store.checkFailure) facts.causes.add(receiptWriteFailure);
    }
    throw new Refusal(warning);
  }

  // The decision may concern an older base, or identify only the PR and head.
  // Pin the attempt on the pending action itself, also across process restarts.
  function recordDisarm(action, loss) {
    if (pr.auto_merge !== null || !action.target || !equal(destination(pr), action.target)) return false;
    // Recheck the suspended image and local policy after the PR reads.
    if (loss) checkReceipt();
    const { decision, disarm } = request();
    if (action !== disarm) return false;
    const own = decision.target.prNumber === number;
    if (own) decision.merge = false;
    action.confirmed = true;
    // A foreign confirmation cannot stand in for the owner's last action.
    if (own) delete action.target;
    // Persist historical and fresh confirmations here. Only the reconciled
    // image can tell whether a failed replacement left the action pending.
    function failedConfirmation() {
      disarmWriteFailed = true;
      facts.causes.add(receiptWriteFailure);
    }
    if (loss) {
      facts.causes.add(disarmed);
      saveSuspension(recoveredWrite, failedConfirmation);
    } else save(failedConfirmation);
    return true;
  }

  function disable() {
    requireF6(inScope(), 'pedido armado fora do escopo');
    disarmedTarget = destination(pr);
    const owner = historical ? request().decision : receipt;
    if (!version && owner?.otherBaseMerge && !equal(owner.target, disarmedTarget) && !minimalReceipt(owner)) {
      throw new Refusal('recibo divergente');
    }
    // An unrelated armed request may predate our first decision. Record the
    // disarm separately from any eligibility proof, even for a refused PR.
    if (!receipt) {
      receipt = newReceipt();
      save();
    }
    const action = { operation: 'disable', target: disarmedTarget };
    try { write(action, () => service.disable(url)); } catch { /* observe independently */ }
    let loss;
    let rearmed = false;
    try {
      // The accepted read survives a recovered intent save. Its callback
      // runs under the same guards even when preserveTitleLoss rethrows.
      pullPR(reason => {
        if (mergeKnown()) return;
        invalidateReplacement();
        loss = reason;
        confirmDisarm();
      });
    } catch (error) {
      if (action.confirmed) throw error;
      facts.record(error);
      throw new Refusal(disarmPending);
    }
    if (mergeKnown()) stopAfterMerge('Merge já consumado. Suspender entrega e avaliar correção.');
    function confirmDisarm() {
      // Only an accepted reread updates the current request, independently of the POST.
      if (action.confirmed) {
        rearmed = !!pr.auto_merge;
        return;
      }
      recordDisarm(action, loss);
    }
    if (loss && withdrawalGeneration) {
      settleWithdrawals(successIntents(), withdrawalGeneration, { confirmDisarm });
    }
    // A later PR read may have been rejected before confirming its destination.
    requireF6(action.confirmed, disarmPending);
    if (rearmed) facts.causes.add('Novo pedido de auto-merge ativo.');
  }

  function disarmAndStop() {
    disable();
    throw new Refusal(disarmed);
  }

  // A pending first failure still needs the original decision, even when
  // history proves that an earlier request had no effect.
  function checkFirstFailure(context, { expected, generation }, decision) {
    requireF6(!receipt.suspended && !receipt.suspendedAt && !pr.auto_merge &&
      equal(receipt.generation, generation) && decision.rejected.includes(context) &&
      sameRejection(decision), pending);
    checkTitle();
    requireF6(!version || pr.title === decision.proof.releaseTitle, pending);
    const latest = readProof(expected, generation);
    requireF6(!receipt.suspended && equal(latest, decision), pending);
  }

  // Record the loss before either the save or the authority check can fail.
  function recordWithdrawal(reason, affected) {
    if (reason === titleMismatch) clearPendingTitle();
    facts.causes.add(reason + '.');
    for (const context of affected) facts.withdrawals.add(context);
  }

  // A proven loss survives an inconclusive protection read. Repeating the
  // same intent after that read verifies the durable image without redating it.
  function persistWithdrawal(affected, recoveryNotice) {
    receipt.revoked = true;
    const previous = receipt.withdrawal ?? [];
    receipt.withdrawal = [...new Set([...previous, ...affected])];
    if (receipt.proof.eligible && !receipt.suspendedAt) {
      suspend({ expected: receipt.target, generation: receipt.generation }, recoveryNotice);
    } else saveSuspension(receipt.withdrawal.length > previous.length ? recoveryNotice : undefined);
  }

  // A reread can widen a partial loss to both controls. The set visits
  // appended controls once, including a review skipped before validation.
  function settleWithdrawals(affected, generation, { decision, confirmDisarm } = {}) {
    if (interrupted) return;
    try {
      // The proof can be the first observation to resolve a pending title.
      persistWithdrawal(affected, decision?.titleLoss ? recoveredWrite : undefined);
      const due = new Set(affected);
      for (const context of due) {
        // Detect a local write conflict before starting the protection read.
        checkReceipt();
        // The durable intent survives a race, but authority to overwrite a
        // success does not carry over from the preceding observation or POST.
        const current = currentProtection(pending);
        requireF6(receipt.proof.eligible || current.policy.state === 'active', pending);
        if (refreshPR(current)) {
          for (const key of successIntents()) due.add(key);
        }
        if (mergeKnown()) break;
        requireF6(policy.state === 'active' || pr.draft, pending);
        const target = service.target(pr, current, branch, onShared);
        requireF6(equal(target.expected, receipt.target) && equal(target.generation, generation), pending);
        // A later authorized read can settle the same request before either POST.
        if (confirmDisarm && inScope() && equal(target.expected, disarmedTarget)) confirmDisarm();
        const history = service.statusHistory(head, user);
        const confirmed = reconcileHistory(receipt, history, user);
        if (confirmed[context] === 'failure') {
          save();
          facts.withdrawals.delete(context);
          continue;
        }
        // A first negative decision has no prior approval to withdraw.
        const withdrawal = receipt.proof.eligible;
        if (withdrawal) {
          const prior = receipt.actions.findLast(a => a.context === context && a.confirmed);
          requireF6(prior?.state === 'success' && prior.id &&
            matches(history.latest[context], prior, receipt.ref, user), pending);
        } else checkFirstFailure(context, target, decision);
        const last = receipt.actions.findLast(a => a.context === context);
        const action = last?.state === 'failure' ? last : { context, state: 'failure' };
        try { write(action, () => service.post(head, context, 'failure', receipt.ref, withdrawal)); }
        catch {
          interrupted = true;
          // A failed reply save must not reopen the loop or discard the prior intent.
          receipt = store.check();
        }
        try {
          const observed = service.statusHistory(head, user);
          requireF6(reconcileHistory(receipt, observed, user)[context] === 'failure', pending);
        } finally {
          const intent = receipt.actions.findLast(a => a.context === context);
          if (intent?.state === 'failure' && intent.confirmed) save();
        }
        if (interrupted) break;
        facts.withdrawals.delete(context);
      }
    } catch (error) {
      facts.record(error);
      interrupted = true;
    }
    if (mergeKnown()) stopAfterMerge(revokedMerge);
  }

  // Do not let a failed withdrawal suppress disarming, or vice versa.
  function withdraw(reason, affected, generation, decision) {
    recordWithdrawal(reason, affected);
    if (interrupted) {
      // A failed merge reply save forbids POSTs, not recording a proven
      // loss. Recheck authority and the PR independently before disarming.
      persistWithdrawal(affected);
      refreshPR(currentProtection(pending));
      if (mergeKnown()) stopAfterMerge(revokedMerge);
    } else settleWithdrawals(affected, generation, { decision });
    // A failed PR read cannot authorize disarming from a stale snapshot.
    // Sharing or a status conflict alone does not invalidate that authority.
    if (interrupted) {
      const reconfirm = pr.auto_merge && facts.causes.has(policyConflict);
      if (store.checkFailure || !prInScope() || (!authorityConfirmed && !reconfirm)) throw new Refusal(reason + '.');
      receipt = store.check();
      // Revalidate the issuer and protection for the observed armed PR.
      if (reconfirm) {
        const current = currentProtection(pending);
        if (current.baseSha === pr.base.sha) confirmAuthority(current);
        else refreshPR(current);
      }
    }
    if (!mergeKnown() && !pr.auto_merge && refreshPR()) settleWithdrawals(successIntents(), generation);
    if (mergeKnown()) stopAfterMerge(revokedMerge);
    if (pr.auto_merge) disable();
    throw new Refusal(interrupted ? reason + '.' : 'Entrega recusada.');
  }

  function finish() {
    facts.prefix = mergeUnconfirmed;
    try {
      const result = confirmMerge();
      facts.prefix = null;
      return result;
    } catch (error) {
      if (store.checkFailure || error instanceof Refusal) throw error;
      throw new Refusal('Leitura inconclusiva na entrega. Retome com reconcile.');
    }
  }

  function confirmMerge() {
    recordMerge();
    checkTitle();
    const current = service.protection();
    requireF6(samePolicy(current, config), 'política divergente após integração');
    const { expected, generation } = service.target(pr, current, branch, onShared);
    const history = service.statusHistory(head, user);
    service.inspectChecks(head);
    const confirmed = reconcileHistory(receipt, history, user);
    requireF6(!receipt.suspendedAt && receipt.user === user && receipt.policyDigest === policyDigest &&
      equal(receipt.target, expected) && equal(receipt.generation, generation) &&
      contexts.every(context => confirmed[context] === 'success') && receipt.proof.eligible, noCurrentProof);
    const { proof, titleLoss } = readProof(expected, generation, receipt.proof.renewal && receipt.previous);
    if (titleLoss) facts.causes.add(titleLoss + '.');
    requireF6(!titleLoss && equal(proof, receipt.proof), noCurrentProof);
    const result = service.integrated(pr, current, receipt);
    receipt.finalCI = result;
    receipt.suspended = result.state !== 'success';
    if (receipt.suspended) facts.causes.add(ciPending);
    save();
    if (version && receipt.suspended) throw new Refusal(ciPending);
    return receipt.suspended ? mergePending : 'Integração e CI final confirmados.';
  }

  function initialTitleLoss() {
    if (!first || !version || receipt?.pendingTitleDigest === undefined || !receipt.proof.eligible ||
        receipt.user !== user || receipt.policyDigest !== policyDigest || policy.state !== 'active' ||
        !prInScope() || initial.base.sha !== config.baseSha || !sameDestination()) return;
    // Approved v1 receipts have no title. Use the generated inventory before
    // the next PR read, but never use this early check to authorize a success.
    const observation = { checkTitle: true };
    const proof = service.proof(receipt.target, undefined, receipt.proof, initial, observation);
    return compareTitles(receipt.target, observation.releaseTitle) ??
      (proof.reason === titleMismatch ? titleMismatch : undefined);
  }

  function observe({ armedDraft = false } = {}) {
    authorityConfirmed = false;
    withdrawalGeneration = undefined;
    checkReceipt();
    let loss = initialTitleLoss();
    let current;
    function refresh() {
      current = currentProtection();
      return refreshPR(current);
    }
    if (loss) preserveTitleLoss(loss, successIntents(), refresh);
    else loss = refresh();
    if (mergeKnown()) return { done: finish() };
    requireF6(policy.state === 'active' || pr.draft, 'preparação requer PR em rascunho');
    // Ship only schedules squash. A different user or method means a new request.
    const scheduled = ownRequest(pr) && request().scheduled;
    const mustDisarm = pr.auto_merge && (version || !scheduled || pr.draft || armedDraft);
    const disarmProduct = mustDisarm && !version;
    if (mustDisarm) requireF6(inScope(), 'pedido armado fora do escopo');
    // Even a receipt left by a prior disarm must record a shared head before disarming again.
    const { eventTypes, ...context } = service.target(pr, current, branch, onShared);
    const { expected, generation } = context;
    // Persist invalidation before any further read can fail. A shared head
    // has no unique destination until it becomes exclusive again.
    const baseline = receipt?.suspension ?? (receipt?.generation &&
      { expected: receipt.target, generation: receipt.generation });
    // Suspensions follow the head, but event IDs belong to the destination.
    // Compare the approved history before filling a shared head's empty slot.
    const prior = equal(baseline?.expected, expected) ? baseline.generation : receipt?.generation;
    const continuous = equal(receipt?.target, expected) && Array.isArray(prior) &&
      equal(generation.slice(0, prior.length), prior);
    const reopened = continuous && eventTypes.slice(prior.length).includes('reopened');
    // The pending request was suspended before classification. Keep that binding
    // across the disarm and its rereads. Renewal still uses the full current target.
    const suspendedRequest = !version && (resuming || receipt?.armed === false) && receipt.suspendedAt &&
      equal(receipt.suspension, { expected: receipt.target, generation }) && changedBaseOnly(receipt, expected);
    if (receipt?.suspendedAt && !receipt.suspension && (!baseline || (continuous && !reopened))) {
      receipt.suspension = context;
      saveSuspension();
    } else if (!suspendedRequest && (baseline ? !equal(baseline, context) : generation.length > 0 || receipt?.suspended)) {
      // A merge in a minimal receipt suspended the head without an approved
      // generation. Bind the next PR's renewal to this observation as well.
      const reason = 'Base, PR ou reabertura divergente, reavaliar';
      if (!receipt?.proof?.eligible || !reopened) facts.causes.add(reason);
      suspend(context);
      if (!receipt.proof.eligible || !reopened) throw new Refusal(reason);
      // The first observation of a reopening may withdraw, never renew.
      first = false;
    }
    // A late cancellation can settle the exact attempt on the advanced base
    // without reviving the old decision. Only recovery may retry the effect.
    if (resuming && !sameDestination()) {
      const { disarm } = request();
      if (disarm && inScope()) recordDisarm(disarm);
      throw new Refusal(targetMismatch);
    }
    // Even our own draft request needs loss assessment before disarming.
    if (mustDisarm && !receipt?.proof.eligible) disarmAndStop();
    if (receipt) {
      requireF6(receipt.user === user && receipt.policyDigest === policyDigest &&
        (receipt.state === policy.state || (receipt.state === 'preparing' && policy.state === 'active')),
        'emissor ou política do recibo divergente');
    }
    const history = service.statusHistory(head, user);
    let confirmed = reconcileHistory(receipt, history, user);
    const unresolved = new Set();
    let disarmUnresolved = false;
    if (receipt) {
      const intent = request();
      const { disarm } = intent;
      if (disarm && pr.auto_merge === null) {
        disarmUnresolved = !inScope() || !recordDisarm(disarm);
      } else if (pr.auto_merge === null && scheduleEnded(receipt, context, eventTypes, intent)) {
        receipt.merge = false;
      }
      // A confirmed disarm already saved the reconciled history.
      if (!disarm?.confirmed) save();
      // Only a reconciled approval can supply the generation for a loss
      // first seen when confirming a disarm, including during recovery.
      if (receipt.proof.eligible && sameDestination()) withdrawalGeneration = generation;
      // A suspended version refusal may predate the POST action. Empty
      // history alone cannot clear a recorded attempt, even a lost reply.
      const invalidated = version && receipt.suspended && receipt.suspendedAt && !receipt.proof.eligible &&
        boundRejection(receipt.proof) && receipt.proof.executions && equal(receipt.target, expected);
      for (const key of contexts) {
        if (!receipt.revoked || !receipt.withdrawal?.includes(key)) continue;
        const unsent = invalidated && !receipt.actions.some(a => a.context === key) && !history.latest[key];
        if (confirmed[key] === 'failure' || unsent) facts.withdrawals.delete(key);
        else unresolved.add(key);
      }
    }
    // A renewal cannot take over an unresolved first failure. Attributable
    // successes still need independent loss assessment during suspension.
    if (unresolved.size && !receipt.proof.eligible) {
      requireF6(equal(receipt.target, expected), withdrawalElsewhere);
      if (boundRejection(receipt.proof)) facts.causes.add(receipt.proof.reason + '.');
      requireF6(!receipt.suspended && !receipt.suspendedAt, suspendedDecision);
    }
    if (loss) {
      requireF6(equal(receipt.target, expected), withdrawalElsewhere);
      withdraw(loss, [...unresolved], generation);
    }
    const previous = receipt?.suspendedAt ? receipt : receipt?.proof.renewal && receipt.previous;
    const decision = readProof(expected, generation, previous);
    const { proof, rejected, titleLoss } = decision;
    // Reconcile prior intents together with any further loss, even when
    // renewal is unavailable. Never supersede an unresolved withdrawal.
    const affected = titleLoss ? contexts : affectedControls(proof);
    const outstanding = contexts.filter(key => unresolved.has(key) ||
      ((titleLoss || receipt?.suspended || disarmProduct || disarmUnresolved) && receipt.proof.eligible &&
        equal(receipt.target, expected) && confirmed[key] === 'success' && affected.includes(key)));
    if (titleLoss || outstanding.length || (receipt?.revoked && pr.auto_merge)) {
      requireF6(equal(receipt.target, expected), withdrawalElsewhere);
      withdraw(titleLoss ?? proof.reason ?? 'Prova revogada', outstanding, generation, decision);
    }
    if (disarmProduct) disarmAndStop();
    requireF6(!disarmUnresolved, disarmPending);
    // A new withdrawal can only replace an attributable success.
    // Prior intents above have their own reconciliation, including lost replies.
    function withdrawLoss(reason, keys) {
      const losses = keys.filter(key => confirmed[key] === 'success');
      withdraw(reason, losses, generation, decision);
    }
    // An isolated disarm records only the PR and head. Bind the first
    // decision to the verified target without rebinding an existing intent.
    const afterDisarm = first && receipt && !receipt.generation && !receipt.suspendedAt &&
      (proof.eligible || rejected.length);
    if (afterDisarm) {
      requireF6(minimalReceipt() && !receipt.suspended && !pr.auto_merge &&
        !generation.length && receipt.actions.at(-1)?.confirmed, pending);
    }
    // An inconclusive observation without any status intent is not a
    // decision to retry. Keep its receipt when binding the first rejection.
    const firstRejection = first && rejected.length && receipt?.generation && !receipt.proof.eligible &&
      !boundRejection(receipt.proof) && !receipt.suspendedAt && !receipt.revoked && !receipt.withdrawal &&
      receipt.actions.every(a => a.operation === 'disable' && a.confirmed);
    const renew = first && receipt && (receipt.suspendedAt || !receipt.proof.eligible) &&
      !pr.auto_merge && (!receipt.merge || requestState(receipt, config, receipt.target.prNumber).terminal) && proof.eligible;
    first = false;
    requireF6(!receipt?.suspended || renew, suspendedDecision);
    if (!receipt || renew || afterDisarm || firstRejection) {
      checkTitle();
      const replaces = Object.fromEntries(Object.entries(history.latest).map(([key, s]) => [key, s.id]));
      receipt = { ref: randomUUID(), policyVersion: policy.policyVersion, policyDigest, state: policy.state,
        user, at: now(), target: expected, generation, proof, actions: [], replaces, previous: receipt };
      confirmed = {};
      save();
    }
    if (receipt.state !== policy.state) {
      receipt.state = policy.state;
      receipt.activatedAt = now();
      save();
    }
    if (!proof.eligible) {
      if (affected.length && receipt.proof.eligible) withdrawLoss(proof.reason, affected);
      else if (rejected.length && sameRejection(decision)) withdraw(proof.reason, rejected, generation, decision);
      throw new Refusal(pending);
    }
    if (!equal(receipt.proof, proof)) {
      if (version && !equal(receipt.proof.executions, proof.executions)) {
        const reason = 'E_QUALITY:mismatch:renewal. Reconciliar nova avaliação.';
        facts.causes.add(reason);
        suspend(context);
        throw new Refusal(reason);
      }
      if (version && equal({ ...receipt.proof, releaseDigest: proof.releaseDigest }, proof)) {
        withdrawLoss('E_QUALITY:mismatch:release', [validation]);
      }
      withdrawLoss('E_QUALITY:prova alterada', contexts);
    }
    requireF6(!receipt.revoked && !receipt.suspended, 'decisão vencida, reavaliar');
    if (version && pr.auto_merge) disarmAndStop();
    checkTitle();
    checkReceipt();
    const pair = contexts.every(c => confirmed[c] === 'success');
    // results reads CI immediately, before its deferred classification.
    if (pair && !Number.isFinite(until)) {
      until = now() + 600_000;
      service.limit(until);
    }
    const { ci } = service.results(pr, current, history.latest);
    return { confirmed, pair, ci };
  }

  function recover() {
    if (store.checkFailure) return;
    // Observation may have updated a confirmation only in memory.
    receipt = store.check();
    if (!historical) checkDestination();
    if (mergeKnown()) return;
    if (receipt && inScope() && !receipt.suspendedAt &&
        (minimalReceipt() ? receipt.target.prNumber !== number : !equal(receipt.target, destination(pr)))) {
      suspend(null);
    }
    if (pr.auto_merge && !disarmedTarget && inScope()) disable();
    if (receipt && now() >= until) {
      receipt.waitExpired = now();
      save();
    }
  }

  // Preparation can invalidate a decision or pin a merge, never authorize delivery.
  if (preflight) {
    if (terminal || historical || pr.merged || receipt.suspended) config.resumeOnly = true;
    if (!terminal && pr.merged) {
      facts.prefix = mergeUnconfirmed;
      recordMerge();
    }
    store.check();
    return pr;
  }

  try {
    if (!historical) capturePR();
    if (mergeKnown()) return finish();
    // A still-pending intent in previous can be reconciled, but its
    // superseded proof cannot authorize publication or a new schedule.
    if (historical) {
      const current = currentProtection();
      refreshPR(current);
      if (mergeKnown()) return finish();
      const { expected } = service.target(pr, current, branch, onShared);
      if (receipt && !equal(receipt.target, expected) && !receipt.suspendedAt) suspend(null);
      const { disarm } = request();
      if (disarm && inScope() && recordDisarm(disarm)) throw new Refusal(disarmed);
      throw new Refusal(pending);
    }
    invalidateReplacement();
    let finalCI;
    for (;;) {
      const { done, confirmed, pair, ci } = observe();
      if (done) return done;
      requireF6(!pr.auto_merge || pair, 'pedido armado sem par confirmado');
      if (request().scheduled && !pr.auto_merge) throw new Refusal('Pedido de merge sem confirmação. ' + pending);
      if (!pair) {
        const missing = contexts.find(c => !confirmed[c]);
        if (missing) {
          requireF6(!Object.values(confirmed).includes('success'), 'par incompleto divergente');
          post(missing, 'pending');
        } else {
          requireF6(confirmed[validation] === 'pending' && ['pending', 'success'].includes(confirmed[review]),
            'ordem dos status divergente');
          const result = post(confirmed[review] === 'pending' ? review : validation, 'success', confirmed);
          if (result) return result;
        }
        continue;
      }
      if (version && pr.draft) throw new Refusal('Versão em rascunho. Integração pendente.');
      if (pr.draft) return 'Par confirmado em rascunho. Integração pendente.';
      const quality = ci();
      checkTime();
      if (pr.auto_merge) {
        requireF6(quality.state === 'success', 'pedido armado sem quality aprovado');
        receipt.armed = true;
        save();
        // Returning to ready does not confirm a previous disable attempt.
        if (request().disarm) facts.disarm = true;
        return pending;
      }
      if (finalCI) {
        requireF6(equal(finalCI, quality) && pr.mergeable !== false, 'quality ou merge divergente');
        const reason = 'origem ou versão divergente';
        const observed = refreshBeforeAdvance(confirmed, reason);
        if (mergeKnown()) return finish();
        requireF6(pr.state === 'open' && !pr.draft && !pr.auto_merge && pr.mergeable !== false &&
          pr.head.sha === head && pr.head.ref === observed.head.ref && pr.head.repo?.id === config.repo.id &&
          pr.base.sha === observed.base.sha && pr.base.ref === observed.base.ref && pr.base.repo?.id === config.repo.id &&
          pr.prClass === initial.prClass && pr.merge_commit_sha === observed.merge_commit_sha,
          'PR, base ou ponta mudou antes do merge');
        requireF6(internal(pr.head.repo) && internal(pr.base.repo), reason);
        if (version) {
          requireF6(pr.title === observed.title, reason);
          checkReceipt();
          return 'Versão com três sucessos confirmados e auto-merge desligado. Decisão e merge manual pelo coordenador.';
        }
        const intent = { operation: 'merge' };
        try { write(intent, () => service.merge(url, head)); }
        catch {
          if (interrupted && Object.hasOwn(intent, 'answered')) {
            facts.causes.add(receiptWriteFailure);
            // reserve verifies the exact intent or our completed replacement.
            // Keep POSTs stopped even when the reply made it to disk.
            receipt = store.check();
          }
        }
        // Read even an uncertain outcome under the pending request's guards.
        pullPR(() => confirmPR());
        if (mergeKnown()) {
          // finish announces a merge before recording it. Bind the response first.
          requireF6(sameDestination(), targetMismatch);
          return finish();
        }
        requireF6(pr.state === 'open' && sameDestination(), pending);
        if (pr.draft && pr.auto_merge) {
          // Reconfirm authority and assess losses without forgetting the draft
          // even if the next read shows a ready PR. Never resume the merge loop.
          const { done } = observe({ armedDraft: true });
          if (done) return done;
          throw new Refusal(pending);
        }
        requireF6(!pr.draft && pr.auto_merge?.enabled_by.id === user && pr.auto_merge.merge_method === 'squash', pending);
        receipt.armed = true;
        save();
        return pending;
      }
      if (quality.state === 'success') {
        finalCI = quality;
        continue;
      }
      const remaining = until - now();
      if (remaining > 0) sleep(Math.min(15000, remaining));
      if (now() >= until) {
        receipt.waitExpired = now();
        save();
        if (version) throw new Refusal('Quality da versão pendente. ' + pending);
        return pending;
      }
    }
  } catch (error) {
    facts.record(error);
    try { recover(); }
    catch (cause) { facts.record(cause); }
    // A refused destination can stop recovery before history reconciliation.
    if (!disarmedTarget && request().disarm && !mergeKnown()) {
      facts.disarm = true;
      facts.resumeReadFailed = version && !interrupted && !(error instanceof Refusal);
    }
    // A failed pull or a still-armed request can bypass the confirmation save.
    // Verify without adopting another image or replacing the earlier refusal.
    if (disarmedTarget && !store.checkFailure) {
      try {
        const durable = store.check();
        if (disarmWriteFailed && request(durable).disarm && !mergeKnown()) facts.disarm = true;
      }
      catch { /* The store retains the safe cause of a failed check. */ }
    }
    throw error;
  }
}

// Reject transitions before the normal CLI changes the PR or pushes. Repeat
// the observation at the merge boundary, including for unconfigured projects.
export function prepareDelivery(options) {
  try {
    const service = github(options);
    return service.prepare((config, number) => readReserved({ ...options, config, service, number, preflight: true }));
  } catch (error) {
    if (error instanceof Refusal) throw error;
    throw new Refusal('Leitura inconclusiva da proteção. Reconciliar antes da entrega.');
  }
}

function readReserved({ service, config, number, host, repository, branch, url, reconcile, preflight }) {
  requireF6(Number.isSafeInteger(number) && number > 0 &&
    url === 'https://' + host + '/' + repository + '/pull/' + number, 'URL do PR inválido');
  // A recorded merge or pending request binds the first PR read under its original lock.
  const request = !config.legacy ? findRequest(config, number, () => service.pull(number)) : undefined;
  const initial = request ? undefined : service.pull(number);
  if (preflight && config.legacy) return initial;
  if (config.legacy) {
    requireF6(!reconcile && initial.base.ref === config.repo.default_branch &&
      !service.validatedStatuses(initial.head.sha).some(s => contexts.includes(s.context)),
      'reconciliação exige política confiável');
    service.inspectChecks(initial.head.sha);
    return { legacy: true };
  }
  const store = reserve(config, request?.headSha ?? initial.head.sha, request?.image);
  const facts = diagnostics(store);
  const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  let result;
  try {
    result = publish({ service, config, number, url, branch, initial, store, now: Date.now, sleep, facts, preflight });
  } catch (error) {
    facts.record(error);
  }
  const cleanup = store.release();
  // A remote outcome cannot clear a policy conflict or a local write failure.
  if (result === undefined || cleanup || facts.causes.has(policyConflict) || facts.causes.has(receiptWriteFailure)) {
    throw new Refusal(facts.message(preflight ? undefined : result, cleanup));
  }
  if (preflight) return result;
  return { message: facts.disarm ? facts.message(result) : result };
}

export function delivery({ root, host, repository, branch, url, reconcile = false, prepared }) {
  try {
    const service = github({ root, host, repository, reconcile });
    const config = service.protection();
    requireF6(reconcile || (prepared && samePolicy(prepared, config)), 'política alterada durante a entrega');
    const number = Number(url.split('/').at(-1));
    return readReserved({ service, config, number, host, repository, branch, url, reconcile });
  } catch (error) {
    if (error instanceof Refusal) throw error;
    throw new Refusal(inconclusive);
  }
}
