import { randomUUID } from 'node:crypto';
import { closeSync, fsyncSync, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync,
  unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual as equal } from 'node:util';
import { digest, Refusal, requireF6 } from './f6-github.mjs';

export const pending = 'Confirmação pendente. Retome com reconcile.';
export const unconfirmed = 'Escrita sem confirmação. ' + pending;
export const inconclusive = 'Leitura inconclusiva na entrega. ' + pending;
export const recoveredWrite = 'Falha de gravação local recuperada.';
export const receiptWriteFailure = 'Falha ao gravar o recibo.';
export const withdrawalElsewhere = 'Retirada pendente em outro destino.';
export const suspendedDecision = 'Decisão suspensa, comprovar reavaliação da geração atual';
export const disarmPending = 'Desarme pendente.';
export const disarmed = 'Pedido anterior desarmado, reconciliar antes de publicar';
export const policyConflict = 'reserva ou mudança de política';
export const ciPending = 'CI final pendente.';
export const mergePending = 'Merge consumado. ' + ciPending;
export const mergeUnconfirmed = 'Merge consumado. Confirmação pendente.';
export const revokedMerge = 'Merge consumado com prova revogada. Suspender entrega.';
export const noCurrentProof = 'Sem prova vigente. Suspender entrega.';
export const titleMismatch = 'E_QUALITY:mismatch:generated';
export const targetMismatch = 'destino ou origem do PR divergente';
export const titleDigest = title => digest(JSON.stringify(title));

// Keep direct node:fs bindings so test syncBuiltinESMExports hooks intercept every call.
export const exists = file => lstatSync(file, { throwIfNoEntry: false });
export const createPrivate = file => openSync(file, 'wx', 0o600);

export function writeDurable(fd, bytes) {
  try {
    writeFileSync(fd, bytes);
    fsyncSync(fd);
  } finally { closeSync(fd); }
}

export function receiptName(config, head) {
  const { host, repositoryId } = config.policy;
  return digest(JSON.stringify([host, repositoryId, head])) + '.json';
}

export function changedBaseOnly(receipt, target) {
  return !!target && equal({ ...receipt.target, baseSha: target.baseSha }, target);
}

// The head owns the lock, not the actions. A merge anywhere in the chain
// wins over every generation of this PR, even an unanswered disable.
export function requestState(receipt, config, number) {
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
export function findRequest(config, number, pullRequestedPR) {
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
export function reserve(config, head, image) {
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
      if (Number.isSafeInteger(other?.pid) && other.pid > 0) {
        try { process.kill(other.pid, 0); } catch (e) { dead = e.code === 'ESRCH'; }
      }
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
        const dirFd = openSync(directory, 'r');
        try { fsyncSync(dirFd); } finally { closeSync(dirFd); }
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

export function samePolicy(a, b) {
  return equal(a.policy, b.policy) && a.file === b.file && a.user === b.user && a.app === b.app &&
    a.repo.id === b.repo.id && a.repo.default_branch === b.repo.default_branch;
}

// Local to one delivery. Keep causes in observation order, separate from the
// outstanding effects and from the checks that can still fail during cleanup.
export function diagnostics(store) {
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
