import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual as equal } from 'node:util';
import { contexts, requireF6 } from './f6-github.mjs';
import { changedBaseOnly } from './f6-store.mjs';

const [review] = contexts;

export function matches(status, intent, ref, user) {
  return status && status.context === intent.context && status.description === ref &&
    status.state === intent.state && status.creator?.id === user &&
    Number.isSafeInteger(status.id) && status.id > 0 && (!intent.id || intent.id === status.id);
}

export function affectedControls({ eligible, stage, missing, lost }) {
  if (eligible || stage === 'renewal') return [];
  if (stage === 'proof') return missing ? contexts : [];
  return contexts.filter(key => key === review ? lost.review : lost.validation);
}

export function boundRejection(proof) {
  return proof.stage === 'decision' && !!proof.fingerprint;
}

// Only a complete close/reopen cycle after the confirmed request can explain
// its disappearance. The previous generation must still prefix this PR's history.
export function scheduleEnded(receipt, { expected, generation }, eventTypes, request) {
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
export function reconcileHistory(receipt, { latest, history }, user) {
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

export function isOwnRequest(snapshot, user) {
  return snapshot.auto_merge?.enabled_by.id === user && snapshot.auto_merge.merge_method === 'squash';
}

export function createMinimalReceipt({ policy, policyDigest, user, now, target }) {
  return { ref: randomUUID(), policyVersion: policy.policyVersion, policyDigest, state: policy.state,
    user, at: now(), target, proof: { eligible: false }, actions: [] };
}

export function isMinimalReceipt(decision, minimalTarget) {
  return equal(decision?.target, minimalTarget) && equal(decision.proof, { eligible: false }) &&
    !decision.generation && !decision.revoked && !decision.withdrawal && !decision.merge &&
    decision.actions.every(a => a.operation === 'disable');
}

export function isPendingRejection(receipt) {
  return receipt?.revoked && !receipt.suspended && !receipt.suspendedAt && boundRejection(receipt.proof) &&
    receipt.withdrawal.some(key => !receipt.actions.some(a => a.context === key && a.state === 'failure' && a.confirmed));
}

export function getSuccessIntents(receipt) {
  return contexts.filter(key => receipt.actions.findLast(a => a.context === key)?.state === 'success');
}

export function buildDestination(snapshot, { policy, config, internal }) {
  const { base, head: source, prClass } = snapshot;
  if (!internal(base.repo) || !internal(source.repo)) return;
  return {
    host: policy.host, repositoryId: config.repo.id, repository: config.repo.full_name,
    prNumber: snapshot.number, prClass, baseRef: base.ref, baseSha: base.sha,
    sourceRepository: source.repo.full_name, sourceRef: source.ref, headSha: source.sha,
  };
}
