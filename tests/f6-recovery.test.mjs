import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { write } from './ship-run.test.mjs';
import {
  url, baseSha, headSha, scenario, writes, reads, resume, receipt, refused,
} from './f6-publication.test.mjs';

const advanced = '9'.repeat(40);
const mergeOrPost = args => args[2] === 'merge' || args.includes('POST');

function reevaluate(proof, previous, events) {
  const fresh = structuredClone(proof);
  for (const row of fresh.review.returns) {
    row.executionId += '-next';
    row.evidence = 'Reavaliação ' + row.assignmentId;
  }
  const v = fresh.validation;
  v.executionId += '-next';
  v.current.executionId = v.executionId;
  v.current.result.evidence = 'Validação posterior';
  v.sourceDigest = v.current.responseDigest = createHash('sha256').update(JSON.stringify(v.current.result)).digest('hex');
  fresh.renewal = { target: fresh.proven, events: events.map(e => e.id),
    replaces: previous.ref, suspendedAt: previous.suspendedAt };
  return fresh;
}

const waitClock = new Int32Array(new SharedArrayBuffer(4));

function nextTickAfter(minExclusive) {
  const min = (minExclusive ?? 0) + 1;
  while (Date.now() < min) Atomics.wait(waitClock, 0, 0, Math.max(1, min - Date.now()));
  return Date.now();
}

function publishRenewal({ run, privateDir, remote }, candidate, viaShip = false, completedAt = nextTickAfter(candidate.renewal?.suspendedAt)) {
  write(privateDir, 'proof.json', candidate);
  write(privateDir, 'proof.json.renewal.json', { ...candidate.renewal, completedAt,
    review: candidate.review, validation: candidate.validation });
  return viaShip ? run() : resume(run, remote.number);
}

test('Q128a AC6.3/4/7 · desarme histórico pendente verifica compartilhamento e suspende aprovação ativa de 42', t => {
  for (const [route, failList] of [['reconcile', false], ['ship', false], ['reconcile', true]]) {
    const setup = scenario(t, { existing: route === 'ship', direct: route === 'reconcile', productOnly: route === 'reconcile' });
    const { run, remote, privateDir, proof } = setup;
    const invoke = () => route === 'ship' ? run() : resume(run, remote.number);
    remote.draft = true;
    remote.number = proof.proven.prNumber = 42;
    write(privateDir, 'proof.json', proof);
    assert.equal(resume(run, 42).status, 0);

    remote.number = 41;
    remote.shared = true;
    remote.ignoreDisable = true;
    remote.session.armed = true;
    const first = invoke();
    assert.equal(first.status, 1);
    delete remote.ignoreDisable;

    remote.shared = false;
    remote.session.armed = false;
    remote.number = 42;
    const prev = receipt(privateDir);
    assert.ok(prev.suspended && Number.isSafeInteger(prev.suspendedAt));
    const renewed = publishRenewal(setup, reevaluate(proof, prev, []), route === 'ship');
    assert.equal(renewed.status, 0, renewed.stderr);
    const active = receipt(privateDir);
    assert.ok(active.proof.eligible && !active.suspended && active.previous?.actions.at(-1)?.target?.prNumber === 41);

    remote.number = 41;
    remote.shared = true;
    remote.failList = failList;
    remote.session.armed = true;
    remote.events = [{ event: 'closed', id: 10 }, { event: 'reopened', id: 11 }];
    const rearmed = invoke();
    delete remote.failList;
    assert.equal(rearmed.status, 1);
    assert.ok(reads(rearmed.calls, '/pulls').length > 0, `${route}: consultar compartilhamento no ramo histórico`);
    assert.equal(rearmed.calls.filter(a => a.includes('--disable-auto')).length, 1);
    const suspended = receipt(privateDir);
    assert.ok(suspended.suspended && Number.isSafeInteger(suspended.suspendedAt), `${route}: suspender aprovação vigente de 42`);
    assert.equal(suspended.ref, active.ref);
    assert.ok(!suspended.actions.some(a => a.operation === 'disable' && a.target?.prNumber === 41),
      `${route}: não transferir desarme histórico para o recibo vigente de 42`);

    remote.number = 42;
    remote.shared = false;
    remote.session.armed = false;
    remote.draft = false;
    remote.events = [];
    const blocked = invoke();
    assert.equal(blocked.status, 1);
    assert.deepEqual(blocked.calls.filter(mergeOrPost), []);
  }
});

test('Q128b AC6.3/4/7 · merge de 41 na recuperação após falha de listagem mantém 42 renovável com e sem SHA', t => {
  const sha = 'c'.repeat(40);
  for (const [route, mode] of [['reconcile', 'sha'], ['reconcile', 'late'], ['ship', 'sha']]) {
    const setup = scenario(t, { existing: route === 'ship', direct: route === 'reconcile', productOnly: route === 'reconcile' });
    const { run, remote, privateDir, proof } = setup;
    const invoke = () => route === 'ship' ? run() : resume(run, remote.number);
    remote.draft = true;
    remote.number = proof.proven.prNumber = 42;
    write(privateDir, 'proof.json', proof);
    assert.equal(resume(run, 42).status, 0);

    remote.number = 41;
    remote.session.armed = true;
    remote.failList = true;
    remote.pullResponse = pr => pr.auto_merge ? pr :
      { ...pr, merged: true, state: 'closed', merge_commit_sha: mode === 'sha' ? sha : null };
    const first = resume(run, 41);
    delete remote.pullResponse;
    delete remote.failList;
    assert.equal(first.status, 1);
    assert.equal(first.calls.filter(a => a.includes('--disable-auto')).length, 1);
    const prev = receipt(privateDir);
    assert.ok(prev.suspended && Number.isSafeInteger(prev.suspendedAt), `${route}/${mode}: gravar suspendedAt na suspensão alheia`);
    assert.equal(prev.otherBaseMerge?.target?.prNumber, 41);
    assert.equal(mode === 'sha' ? prev.otherBaseMerge.integrated : prev.otherBaseMerge.mergeObserved,
      mode === 'sha' ? sha : true);

    remote.number = 42;
    remote.session.armed = false;
    refused(invoke(), `${route}/${mode}: 42 exige renovação`);
    const renewed = publishRenewal(setup, reevaluate(proof, prev, []), route === 'ship');
    assert.equal(renewed.status, 0, renewed.stderr);
    const current = receipt(privateDir);
    assert.ok(current.proof.eligible && !current.suspended && current.ref !== prev.ref);
    assert.deepEqual(current.previous.otherBaseMerge, prev.otherBaseMerge);
  }
});

test('Q128c AC6.3/4/7 · ship com PR existente renova 42, recusa ID repetido e preserva decisão na confirmação tardia', t => {
  const setup = scenario(t, { existing: true });
  const { run, remote, privateDir, proof } = setup;
  remote.draft = true;
  remote.number = proof.proven.prNumber = 41;
  write(privateDir, 'proof.json', proof);
  assert.equal(resume(run, 41).status, 0);

  Object.assign(remote, { number: 41, draft: true, baseSha: advanced });
  remote.session.armed = true;
  remote.pullResponse = pr => pr.auto_merge ? pr : { ...pr, merged: true, state: 'closed', merge_commit_sha: null };
  const merged41 = resume(run, 41);
  delete remote.pullResponse;
  assert.deepEqual(merged41.calls.filter(mergeOrPost), [['gh', 'pr', 'merge', url, '--disable-auto']]);
  const record = receipt(privateDir);
  assert.equal(record.otherBaseMerge?.mergeObserved, true);

  Object.assign(remote, { number: 42, draft: true, baseSha, merged: false, mergeSha: null, events: [] });
  remote.session.armed = false;
  refused(run(), 'ship recusa 42 sem reavaliação');
  const prev = receipt(privateDir);
  proof.proven.prNumber = 42;

  const reused = reevaluate(proof, prev, []);
  reused.validation.executionId = reused.validation.current.executionId = proof.validation.executionId;
  refused(publishRenewal(setup, reused, true), 'ship recusa execução reaproveitada');

  const renewed = publishRenewal(setup, reevaluate(proof, prev, []), true);
  assert.equal(renewed.status, 0, renewed.stderr);
  assert.equal(writes(renewed.calls).length, 4);
  const current = receipt(privateDir);
  assert.ok(current.proof.eligible && !current.suspended && current.ref !== prev.ref);
  assert.equal(current.target.prNumber, 42);
  assert.deepEqual(current.previous.otherBaseMerge, record.otherBaseMerge);

  const sha = 'c'.repeat(40);
  Object.assign(remote, { number: 41, baseSha: advanced, merged: true, draft: false, mergeSha: sha,
    events: [{ id: 73, event: 'merged', commit_id: sha }],
    openPulls: [{ number: 42, state: 'open', head: { sha: headSha } }] });
  const confirmed = resume(run, 41);
  assert.deepEqual(confirmed.calls.filter(mergeOrPost), []);
  current.previous.otherBaseMerge = { target: record.otherBaseMerge.target, eligible: false, integrated: sha };
  assert.deepEqual(receipt(privateDir), current);
});

test('Q128d AC6.3/4/7 · desarme não histórico de 41 sob falha de listagem suspende 42 e impede reuso da aprovação', t => {
  for (const route of ['reconcile', 'ship']) {
    const setup = scenario(t, { existing: route === 'ship', direct: route === 'reconcile', productOnly: route === 'reconcile' });
    const { run, remote, privateDir, proof } = setup;
    const invoke = () => route === 'ship' ? run() : resume(run, remote.number);
    remote.draft = true;
    remote.number = proof.proven.prNumber = 42;
    write(privateDir, 'proof.json', proof);
    assert.equal(resume(run, 42).status, 0);
    const active = receipt(privateDir);

    remote.number = 41;
    remote.shared = true;
    remote.failList = true;
    remote.session.armed = true;
    const disarmed41 = invoke();
    delete remote.failList;
    assert.equal(disarmed41.status, 1);
    assert.equal(disarmed41.calls.filter(a => a.includes('--disable-auto')).length, 1);
    const suspended = receipt(privateDir);
    assert.ok(suspended.suspended && Number.isSafeInteger(suspended.suspendedAt), `${route}: suspender 42 mesmo fora do ramo histórico`);
    assert.equal(suspended.ref, active.ref);

    remote.number = 42;
    remote.shared = false;
    remote.session.armed = false;
    remote.draft = false;
    const blocked = invoke();
    assert.equal(blocked.status, 1);
    assert.deepEqual(blocked.calls.filter(mergeOrPost), []);

    remote.draft = true;
    const renewed = publishRenewal(setup, reevaluate(proof, suspended, []), route === 'ship');
    assert.equal(renewed.status, 0, renewed.stderr);
    const current = receipt(privateDir);
    assert.ok(current.proof.eligible && !current.suspended && current.ref !== active.ref);
  }
});
