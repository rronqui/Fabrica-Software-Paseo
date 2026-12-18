import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { verifyTarget } from '../core/handoff.mjs';
import { inventory } from '../core/store.mjs';
import { decideF6, lostF6Controls } from '../ship/lib/f6-decision.mjs';
import { call, withTransport, write } from './ship-run.test.mjs';
import {
  repository, url, baseSha, headSha, review, validation, suite, scenario, writes, reads, payload, localInput,
  resume, successes, latestStates, pending, consolidate, suspensions, approved, forkApproval, receipt, revoke,
  approvedDraft, refused, loseValidation, loseMaterial, failReceiptOnce, reopened,
} from './f6-publication.test.mjs';

function loseHead(target) {
  target.sourceRef = 'feat/outra';
  delete target.headSha;
}

function loseReportField(section, field, onDisk = false) {
  return ({ proof, privateDir, root }) => {
    const { report, reportPath } = proof.material;
    const original = JSON.parse(fs.readFileSync(path.join(root, reportPath), 'utf8'));
    assert.deepEqual(original, report);
    assert.ok(original[section][field]);
    if (onDisk) {
      delete original[section][field];
      write(root, reportPath, original);
      assert.deepEqual(JSON.parse(fs.readFileSync(path.join(privateDir, 'proof.json'), 'utf8')), proof);
      return;
    }
    delete report[section][field];
    write(privateDir, 'proof.json', proof);
  };
}

function changeDiskReport(...changes) {
  return ({ root, proof, privateDir }) => {
    const { report, reportPath } = proof.material;
    const disk = JSON.parse(fs.readFileSync(path.join(root, reportPath), 'utf8'));
    assert.deepEqual(disk, report);
    assert.ok(disk.review.evidence);
    for (const change of changes) change(disk);
    write(root, reportPath, disk);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(privateDir, 'proof.json'), 'utf8')), proof);
  };
}

const unsupportedVersion = report => { report.schema_version = 2; };
const nullReview = report => { report.review = null; };
const failedCheck = report => { report.security.checks[0].status = 'FAIL'; };
const invalidImpact = report => { report.changes[0].impact = 'invalid'; };
const invalidHash = report => { report.baseline.files['README.md'] = 'not-a-digest'; };

function stillSuspended({ run, remote, privateDir }, reason) {
  const previous = receipt(privateDir);
  for (let attempt = 0; attempt < 2; attempt++) {
    refused(resume(run), reason);
    assert.equal(remote.session.armed, false);
    const current = receipt(privateDir);
    assert.equal(current.suspended, true);
    assert.equal(current.ref, previous.ref);
    assert.ok(!current.revoked);
    assert.deepEqual(current.actions, previous.actions);
    assert.deepEqual(successes(remote.session), [review, validation]);
    assert.deepEqual(latestStates(remote.session), ['success', 'success']);
  }
}

function loseHeadPath(setup) {
  const { proof, root, trees, privateDir } = setup;
  const { material } = proof;
  const current = inventory(root);
  assert.equal(current.digest, material.report.revision);
  assert.equal(material.evaluated.head['README.md'].digest, current.files['README.md']);
  delete trees[headSha];
  material.revision = material.green.revision = '1'.repeat(64);
  assert.notEqual(material.revision, current.digest);
  write(privateDir, 'proof.json', proof);
  stillSuspended(setup, 'revisão divergente sem reconstrução e com mapa íntegro');
  delete material.evaluated.head['README.md'];
  write(privateDir, 'proof.json', proof);
}

function loseBasePath(context) {
  return ({ proof, privateDir, root, trees, run, remote }, t) => {
    const { report, evaluated, contextPath, contextDigest } = proof.material;
    const file = 'README.md';
    assert.ok(report.baseline.files[file]);
    assert.equal(evaluated.base[file].digest, report.baseline.files[file]);
    assert.ok(Object.hasOwn(trees[baseSha], file));
    if (context === 'EIO') {
      const target = path.resolve(root, contextPath);
      const open = fs.openSync;
      let failures = 0;
      t.after(() => {
        fs.openSync = open;
        syncBuiltinESMExports();
        assert.ok(failures > 0, 'EIO durante a retomada com mapa parcial');
      });
      fs.openSync = (name, ...args) => {
        if (name !== target) return open(name, ...args);
        failures++;
        throw Object.assign(new Error('Leitura inconclusiva'), { code: 'EIO' });
      };
      refused(resume(run), 'EIO isolado');
      assert.ok(failures > 0);
      failures = 0;
    } else if (context === 'digest') {
      const context_digest = '1'.repeat(64);
      assert.notEqual(context_digest, contextDigest);
      write(root, contextPath, { schema_version: 1, context_digest });
      refused(resume(run), 'digest divergente isolado');
    }
    assert.deepEqual(successes(remote.session), [review, validation]);
    assert.equal(receipt(privateDir).suspended, true);
    delete evaluated.base[file];
    write(privateDir, 'proof.json', proof);
  };
}

// Fork the identical suspension only when no change precedes the disarm.
function suspendApproval(t, route, timing, change) {
  const reuse = (!timing || timing === 'after-validation') && ['scheduled', 'consolidated', 'disk'].includes(route);
  if (reuse && suspensions.has(route)) return forkApproval(t, suspensions.get(route));
  const setup = approved(reuse ? suite : t, route);
  const { run, first, ...state } = setup;
  const { remote } = state;
  assert.ok(call(first, 'gh', 'pr', 'merge', url, '--auto'));
  assert.equal(remote.session.armed, true);
  assert.deepEqual(successes(remote.session), [review, validation]);
  remote.shared = true;
  if (timing === 'pending') remote.failWithdrawal = 'disable';
  if (timing === 'shared') change(setup);
  const result = resume(run);
  refused(result, 'retirada sem exclusividade');
  assert.ok(call(result, 'gh', 'pr', 'merge', url, '--disable-auto'));
  assert.equal(remote.session.armed, timing === 'pending');
  if (!reuse) return setup;
  suspensions.set(route, { state, first });
  return forkApproval(t, suspensions.get(route));
}

for (const [name, affected, change, timing, route = 'scheduled'] of [
  ['P1 mantido desde o compartilhamento', [review], revoke, 'shared'],
  ['P1 ao retomar com desarme pendente e CI indisponível', [review], revoke, 'pending'],
  ['perda do arquivo principal', [review, validation], ({ env }) => fs.unlinkSync(env.FABRICA_PROOF)],
  ['perda integral de review', [review], ({ proof, privateDir }) => {
    delete proof.review;
    write(privateDir, 'proof.json', proof);
  }],
  ['perda integral de validation', [validation], loseValidation],
  ['perda de material.contextDigest e validation', [review, validation], setup => {
    delete setup.proof.material.contextDigest;
    loseValidation(setup);
  }],
  ['perda de material.contextDigest após retirar validation', [review, validation], ({ proof, privateDir }) => {
    delete proof.material.contextDigest;
    write(privateDir, 'proof.json', proof);
  }, 'after-validation'],
  ['perda de material.proofDigest e review', [review, validation], ({ proof, privateDir }) => {
    delete proof.material.proofDigest;
    delete proof.review;
    write(privateDir, 'proof.json', proof);
  }],
  ['perda integral de material', [review, validation], loseMaterial],
  ['perda de proven.headSha principal', [review, validation], ({ proof, privateDir }) => {
    delete proof.proven.headSha;
    write(privateDir, 'proof.json', proof);
  }, undefined, 'consolidated'],
  ['perda de promotions[0].proven.headSha', [validation], ({ proof, privateDir }) => {
    delete proof.promotions[0].proven.headSha;
    write(privateDir, 'proof.json', proof);
  }, undefined, 'consolidated'],
  ['sourceRef divergente e headSha ausente no destino principal', [review, validation], ({ proof, privateDir }) => {
    loseHead(proof.proven);
    write(privateDir, 'proof.json', proof);
  }, undefined, 'consolidated'],
  ['baseSha divergente e perda de headSha principal e validation', [review, validation], setup => {
    setup.proof.proven.baseSha = '8'.repeat(40);
    delete setup.proof.proven.headSha;
    loseValidation(setup);
  }, undefined, 'consolidated'],
  ['sourceRef divergente e headSha ausente na promoção', [validation], ({ proof, privateDir }) => {
    loseHead(proof.promotions[0].proven);
    write(privateDir, 'proof.json', proof);
  }, undefined, 'consolidated'],
  ['perda de uma das duas promoções', [validation], ({ proof, privateDir }) => {
    proof.promotions.pop();
    write(privateDir, 'proof.json', proof);
  }, undefined, 'consolidated'],
  ['perda de material.report.review e review.returns com relatório em disco', [review], ({ proof, privateDir }) => {
    delete proof.material.report.review;
    delete proof.review.returns;
    write(privateDir, 'proof.json', proof);
  }],
  ['autoria divergente e caminho nulo em uma atribuição', [review], ({ proof, privateDir, run }) => {
    proof.review.authors = ['outro'];
    write(privateDir, 'proof.json', proof);
    refused(resume(run), 'divergência isolada de autoria');
    const assignment = proof.review.assignments[0];
    assignment.files = assignment.files.with(0, null);
    write(privateDir, 'proof.json', proof);
  }],
  ['perda de material.report.review.evidence', [review], loseReportField('review', 'evidence')],
  ['perda de review.evidence só em disco', [review], loseReportField('review', 'evidence', true), undefined, 'disk'],
  ...[
    ['versão 2 em disco com review.evidence', [review, validation], unsupportedVersion],
    ['versão 2 em disco sem review.evidence', [review, validation], unsupportedVersion, r => delete r.review.evidence],
    ['revisão nula em disco', [review], nullReview],
    ['verificação FAIL em disco', [review, validation], failedCheck],
    ['revisão nula e verificação FAIL em disco', [review, validation], nullReview, failedCheck],
    ['impacto inválido em disco', [review, validation], invalidImpact],
    ['revisão nula e impacto inválido em disco', [review, validation], nullReview, invalidImpact],
    ['hash inválido de README.md em disco', [review, validation], invalidHash],
  ].map(([name, affected, ...changes]) => [name, affected, changeDiskReport(...changes), undefined, 'disk']),
  ['hash inválido de README.md na cópia privada', [review, validation], setup => {
    const { proof, privateDir } = setup;
    const { report } = proof.material;
    const divergent = '4'.repeat(64);
    assert.notEqual(report.baseline.files['README.md'], divergent);
    report.baseline.files['README.md'] = divergent;
    write(privateDir, 'proof.json', proof);
    stillSuspended(setup, 'hash válido divergente na cópia privada');
    invalidHash(report);
    write(privateDir, 'proof.json', proof);
  }],
  ['mapa da ponta sem README.md e revisão divergente sem reconstrução Git', [review, validation], loseHeadPath],
  ['mapa base parcial sem falha de contexto', [review, validation], loseBasePath()],
  ['mapa base parcial e EIO no contexto', [review, validation], loseBasePath('EIO'), undefined, 'disk-read'],
  ['mapa base parcial e digest divergente', [review, validation], loseBasePath('digest'), undefined, 'disk'],
  ['perda de material.report.review.revision', [review], loseReportField('review', 'revision')],
  ['perda de material.report.baseline.files', [review, validation], loseReportField('baseline', 'files')],
  ['perda de bytes históricos exigidos pela normalização da base', [review, validation], ({ proof, privateDir, run }) => {
    assert.deepEqual(receipt(privateDir).proof.evidence.map(e => [e.side, e.name]), [['base', 'README.md']]);
    refused(resume(run), 'bytes históricos preservados');
    delete proof.material.baseBytes;
    write(privateDir, 'proof.json', proof);
  }, undefined, 'mixed-base'],
  ['perda de review.returns', [review], ({ proof, privateDir }) => {
    delete proof.review.returns;
    write(privateDir, 'proof.json', proof);
  }],
  ['perda de validation.current', [validation], ({ proof, privateDir }) => {
    delete proof.validation.current;
    write(privateDir, 'proof.json', proof);
  }],
  ['perda simultânea de review.returns e validation.current', [review, validation], ({ proof, privateDir }) => {
    delete proof.review.returns;
    delete proof.validation.current;
    write(privateDir, 'proof.json', proof);
  }],
  ['prova íntegra sem renovação válida', []],
]) {
  test('AC6.4 ponta novamente exclusiva com ' + name, t => {
    const setup = suspendApproval(t, route, timing, change);
    // Serial tests keep the receipt-bound checkout. Only these two files can change.
    if (route === 'disk') {
      const { reportPath, contextPath } = setup.proof.material;
      for (const relative of [reportPath, contextPath]) {
        const file = path.join(setup.root, relative);
        const original = fs.readFileSync(file);
        t.after(() => fs.writeFileSync(file, original));
      }
    }
    const { run, remote, privateDir } = setup;
    const disarmPending = timing === 'pending';
    const previous = receipt(privateDir);
    assert.equal(previous.suspended, true);

    remote.shared = false;
    remote.failWithdrawal = null;
    remote.failChecks = disarmPending;
    if (timing === 'after-validation') {
      loseValidation(setup);
      const partial = resume(run);
      assert.equal(partial.status, 1);
      assert.deepEqual(writes(partial.calls).map(payload),
        [{ context: validation, state: 'failure', description: previous.ref }]);
      assert.equal(call(partial, 'gh', 'pr', 'merge'), undefined);
    }
    if (timing !== 'shared') change?.(setup, t);
    const retry = resume(run);
    assert.equal(retry.status, 1);
    const latest = context => remote.session.statuses.find(s => s.context === context);
    const pair = [review, validation];
    const statuses = structuredClone(pair.map(latest));
    const posts = writes(retry.calls);
    const index = posts.length ? retry.calls.indexOf(posts[0]) : retry.calls.length;
    const history = '/commits/' + headSha + '/statuses';
    for (const endpoint of ['/pulls', history]) {
      assert.ok(reads(retry.calls.slice(0, index), endpoint).some(args => args.includes('--paginate')));
    }
    for (const post of posts) assert.ok(reads(retry.calls.slice(retry.calls.indexOf(post) + 1), history).length);
    const disable = call(retry, 'gh', 'pr', 'merge', url, '--disable-auto');
    assert.equal(Boolean(disable), disarmPending);
    if (disable) assert.ok(reads(retry.calls.slice(retry.calls.indexOf(disable) + 1), '/pulls/41').length);
    assert.equal(call(retry, 'gh', 'pr', 'merge', url, '--auto'), undefined);
    assert.equal(remote.session.armed, false);
    const current = receipt(privateDir);
    assert.equal(current.suspended, true);
    assert.equal(current.ref, previous.ref);
    remote.failChecks = false;
    if (!affected.length) {
      assert.ok(!current.revoked);
      write(privateDir, 'proof.json.renewal.json', {});
    }
    const again = resume(run);
    refused(again, affected.length ? 'retirada já confirmada' : 'registro de renovação inválido');
    assert.equal(call(again, 'gh', 'pr', 'merge'), undefined);
    assert.deepEqual(pair.map(latest), statuses);
    assert.deepEqual(statuses.map(s => s.state),
      pair.map(context => affected.includes(context) ? 'failure' : 'success'), name);
    const outstanding = timing === 'after-validation' ? [review] : affected;
    assert.deepEqual(posts.map(payload).sort((a, b) => a.context.localeCompare(b.context)),
      outstanding.map(context => ({ context, state: 'failure', description: previous.ref })));
    for (const context of affected) {
      const action = current.actions.findLast(a => a.context === context);
      assert.equal(action.confirmed, true);
      assert.equal(action.id, latest(context).id);
    }
    if (!affected.length) {
      const suspended = receipt(privateDir);
      assert.equal(suspended.suspended, true);
      assert.ok(!suspended.revoked);
      assert.deepEqual(suspended.actions, previous.actions);
      const fresh = reevaluate(setup.proof, previous, []);
      assertRenewed(setup, previous, publishRenewal(setup, fresh));
    }
  });
}

for (const route of ['scheduled', 'annotated']) {
  const annotated = route === 'annotated';
  const name = 'AC6.4 ponta sem README.md vinculada apenas pelo recibo após recuperar exclusividade';
  test(name + (annotated ? ' com proven.note' : ''), t => {
    const setup = suspendApproval(t, route);
    const { proof, privateDir, remote, run } = setup;
    remote.shared = false;
    const { material } = proof;
    const { proof: approval, suspended, ref } = receipt(privateDir);
    assert.equal(suspended, true);
    assert.equal(approval.eligible, true);
    const target = verifyTarget({ expected: approval.target, proven: proof.proven });
    assert.deepEqual(target, approval.target);
    assert.equal(Object.keys(target).length, 10);
    if (annotated) assert.equal(proof.proven.note, 'informativa');
    else assert.deepEqual(approval.target, proof.proven);
    for (const [key, digit] of [['proofDigest', '2'], ['contextDigest', '3']]) {
      assert.equal(approval[key], material[key]);
      material[key] = digit.repeat(64);
      assert.notEqual(material[key], approval[key]);
    }
    loseHeadPath(setup);
    const retry = resume(run);
    assert.equal(retry.status, 1);
    assert.equal(call(retry, 'gh', 'pr', 'merge'), undefined);
    const pair = latestStates(remote.session);
    refused(resume(run), 'retirada pelo recibo já confirmada');
    assert.deepEqual(latestStates(remote.session), pair);
    assert.equal(receipt(privateDir).suspended, true);

    // Isolate each original link without modifying the persisted approval.
    const input = { ...proof, expected: proof.proven };
    assert.deepEqual(decideF6(input), { eligible: false, reason: 'E_QUALITY:mismatch:binding' });
    const losses = (overrides, candidate = input) => lostF6Controls(candidate, {
      reconstructed: false, rootVerified: true, approval: { ...approval, ...overrides },
    });
    const neither = { review: false, validation: false };
    assert.deepEqual(losses({ eligible: false }), neither);
    assert.deepEqual(losses({ target: undefined }), neither);
    assert.deepEqual(losses({ target: { ...approval.target, prNumber: 0 } }), neither);
    const other = { ...approval.target, prNumber: 42 };
    assert.deepEqual(losses({ target: other }), neither);
    assert.deepEqual(losses({}, { ...input, expected: other }), neither);
    assert.deepEqual(losses({}, { ...input, proven: other }), neither);
    assert.deepEqual(losses({ target: { ...approval.target, baseSha: '8'.repeat(40) } }), neither);
    assert.deepEqual(losses({ proofDigest: material.proofDigest, contextDigest: material.contextDigest }), neither);
    const both = { review: true, validation: true };
    const links = (target, candidate) => ({
      proofOnly: losses({ target, contextDigest: material.contextDigest }, candidate),
      contextOnly: losses({ target, proofDigest: material.proofDigest }, candidate),
    });
    const expected = { proofOnly: both, contextOnly: { ...both } };
    const actual = links(approval.target, input);
    if (annotated) {
      const clean = { ...proof, expected: target, proven: target };
      actual.receiptOnly = links({ ...approval.target, note: 'recibo' }, clean);
      expected.receiptOnly = { proofOnly: both, contextOnly: both };
    }
    const posts = writes(retry.calls).map(payload).sort((a, b) => a.context.localeCompare(b.context));
    assert.deepEqual({ pair, posts, ...actual }, {
      pair: ['failure', 'failure'],
      posts: [review, validation].map(context => ({ context, state: 'failure', description: ref })),
      ...expected,
    });
  });
}

test('AC6.4 lista vazia válida na direta perde a única promoção exigida na individual', t => {
  const input = localInput(scenario(t, { productOnly: true }));
  assert.equal(decideF6(input).eligible, true);
  assert.deepEqual(lostF6Controls(input), { review: false, validation: false });
  input.route = 'single';
  assert.deepEqual(decideF6(input), { eligible: false, reason: 'E_QUALITY:mismatch:promotions' });
  assert.deepEqual(lostF6Controls(input), { review: false, validation: true });
});

for (const [name, reason, diverge, lose, affected] of [
  ['destino principal', 'sourceRef', p => { p.proven.sourceRef = 'feat/outra'; },
    p => { p.expected.headSha = null; }, { review: true, validation: true }],
  ['TDD da etapa seguinte', 'sourceRef', p => { p.promotions[0].proven.sourceRef = 'feat/outra'; },
    p => { p.promotions[1].handoff.green.exit_code = null; }, { review: false, validation: true }],
  ['pareceres após troca de autor', 'author', p => { p.review.authors = ['outro']; },
    p => { p.review.returns = null; }, { review: true, validation: false }],
  ['gate após troca de execução', 'validation', p => { p.validation.executionId += '-next'; },
    p => { p.validation.gates = { ...p.validation.gates, tests: null }; }, { review: false, validation: true }],
]) {
  test('AC6.4 divergência isolada preserva o par e não oculta perda em ' + name, t => {
    const setup = scenario(t, { productOnly: true });
    consolidate(setup);
    const input = localInput(setup);
    diverge(input);
    assert.deepEqual(lostF6Controls(input), { review: false, validation: false });
    lose(input);
    assert.deepEqual(decideF6(input), { eligible: false, reason: 'E_QUALITY:mismatch:' + reason });
    assert.deepEqual(lostF6Controls(input), affected);
  });
}

for (const change of ['ordem do JSON', 'metadados', 'outro PR']) {
  test('AC6.4 recibo suspenso não se renova com ' + change, t => {
    const number = change === 'outro PR' ? 42 : 41;
    const { run, remote, privateDir, proof, priorRef } = number === 41 ? reopenedDraft(t) : approvedDraft(t);
    const ref = priorRef ?? receipt(privateDir).ref;
    if (number === 42) {
      remote.number = number;
      remote.events = [];
      refused(resume(run, number), 'mudança de geração');
    }
    assert.equal(receipt(privateDir).suspended, true);
    if (number === 42) proof.proven.prNumber = number;
    else if (change === 'metadados') proof.note = 'nova serialização';
    const replay = change === 'ordem do JSON' ? Object.fromEntries(Object.entries(proof).reverse()) : proof;
    write(privateDir, 'proof.json', replay);
    refused(resume(run, number), 'mesmas execuções não comprovam nova avaliação');
    assert.equal(receipt(privateDir).ref, ref);
  });
}

// §14.2: the coordinator keeps the original evaluation next to its trusted
// proof, outside the checkout. The publication binding is not part of v1.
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

function publishRenewal({ run, privateDir, remote }, candidate, completedAt = nextTickAfter(candidate.renewal?.suspendedAt)) {
  write(privateDir, 'proof.json', candidate);
  write(privateDir, 'proof.json.renewal.json', { ...candidate.renewal, completedAt,
    review: candidate.review, validation: candidate.validation });
  return resume(run, remote.number);
}

test('AC6.4 renovação exige origem, geração e três execuções novas antes de reutilizar a nova decisão', t => {
  const setup = reopenedDraft(t);
  const { run, privateDir, proof } = setup;
  const previous = receipt(privateDir);
  const fresh = reevaluate(proof, previous, reopened);
  write(privateDir, 'proof.json', fresh);
  refused(resume(run), 'origem da reavaliação ausente');
  assert.ok(Number.isFinite(previous.suspendedAt), 'registrar o instante da suspensão');
  const publish = (candidate, completedAt) => publishRenewal(setup, candidate, completedAt);
  refused(publish(fresh, previous.suspendedAt - 1), 'execuções anteriores à suspensão');
  for (const [reason, mutate] of [
    ['eventos anteriores', p => { p.renewal.events = []; }],
    ['outra suspensão', p => { p.renewal.suspendedAt--; }],
    ['outra decisão', p => { p.renewal.replaces = 'other'; }],
    ['parecer antigo', p => { p.review.returns[0] = proof.review.returns[0]; }],
    ['validação antiga', p => { p.validation = proof.validation; }],
  ]) {
    const candidate = structuredClone(fresh);
    mutate(candidate);
    refused(publish(candidate), reason);
  }
  assertRenewed(setup, previous, publish(fresh));
});

function assertRenewed({ run, privateDir, remote }, previous, renewed) {
  assert.ok(call(renewed, 'gh', 'pr', 'merge', url, '--auto'), renewed.stderr);
  assert.equal(remote.session.armed, true);
  const current = receipt(privateDir);
  assert.notEqual(current.ref, previous.ref);
  assert.equal(current.previous.ref, previous.ref);
  assert.equal(current.previous.suspended, true);
  const statuses = writes(renewed.calls).map(payload);
  assert.deepEqual(statuses.slice(0, 2).map(s => [s.context, s.state]).sort(), [[review, 'pending'], [validation, 'pending']]);
  assert.deepEqual(statuses.slice(2).map(s => [s.context, s.state]), [[review, 'success'], [validation, 'success']]);
  assert.ok(statuses.every(s => s.description === current.ref));
  const again = resume(run);
  assert.equal(again.status, 0, again.stderr);
  assert.equal(call(again, 'gh', 'pr', 'merge'), undefined);
  assert.deepEqual(writes(again.calls), []);
  assert.equal(receipt(privateDir).ref, current.ref);
}

function reopenedDraft(t) {
  if (!suspensions.has('reopened')) {
    const { run, first, ...state } = approvedDraft(suite);
    state.remote.events = reopened;
    const priorRef = receipt(state.privateDir).ref;
    refused(resume(run), 'reabertura');
    suspensions.set('reopened', { state, first, priorRef });
  }
  const prefix = suspensions.get('reopened');
  return { ...forkApproval(t, prefix), priorRef: prefix.priorRef };
}

// Only the open-PR list serializes the pull as an array element.
function observeList(remote, onList) {
  remote.secondPull = pr => {
    // The transport spreads this PR onto page two. Keep the hook on the original only.
    Object.defineProperty(pr, 'toJSON', {
      value(key) {
        if (key === '0') onList();
        return { ...this };
      },
    });
    return pr;
  };
}

test('Q65 AC6.7 o observador preserva dois PRs distintos no mesmo SHA em páginas separadas', () => {
  const remote = { shared: true, headSha };
  let lists = 0;
  observeList(remote, () => lists++);
  withTransport(process.cwd(), { remote }, { GH_HOST: 'git.example' }, () => {
    const api = (route, ...flags) => JSON.parse(execFileSync('gh', ['api', 'repos/' + repository + route, ...flags]));
    api('/pulls/41');
    api('/pulls/41');
    assert.equal(lists, 0);
    const pages = api('/pulls?state=open&per_page=100', '--paginate', '--slurp');
    assert.deepEqual(pages.map(page => page.map(pr => [pr.number, pr.head.sha])), [[[41, headSha]], [[42, headSha]]]);
    assert.equal(lists, 1);
  });
});

for (const armed of [false, true]) for (const when of armed ? [null, 'antes', 'depois'] : ['antes', 'depois']) {
  const prefix = armed ? 'Q64 1e AC6.4 e AC6.7 pedido armado, ' : 'Q63 1e AC6.4 e AC6.7 ';
  const fault = when ? 'com EIO ' + when + ' de substituir' : 'sem EIO';
  test(prefix + 'primeira suspensão ' + fault + ' sem recibo', t => {
    const setup = scenario(t, { productOnly: true });
    const { remote, run, privateDir, proof } = setup;
    remote.shared = true;
    remote.events = [];
    let listed = false, atDisable;
    if (armed) {
      let active = true;
      Object.defineProperty(remote.session, 'armed', {
        configurable: true, get: () => active,
        set(value) {
          if (!value) atDisable = receipt(privateDir);
          active = value;
        },
      });
      observeList(remote, () => { listed = true; });
    }
    const attempts = [];
    const rename = fs.renameSync;
    fs.renameSync = (from, to) => {
      if (path.dirname(to) === path.join(privateDir, 'policy.json.ship') && to.endsWith('.json')) {
        attempts.push({ absent: !fs.existsSync(to), owner: fs.readFileSync(to + '.lock', 'utf8'), listed,
          image: JSON.parse(fs.readFileSync(from, 'utf8')) });
        if (when && attempts.length === 1) {
          if (when === 'depois') rename(from, to);
          throw Object.assign(new Error('Private fixture'), { code: 'EIO' });
        }
      }
      return rename(from, to);
    };
    syncBuiltinESMExports();
    let shared;
    try { shared = resume(run); }
    finally {
      fs.renameSync = rename;
      syncBuiltinESMExports();
    }
    refused(shared, 'primeira observação compartilhada');
    assert.ok(attempts.length);
    const [{ image, owner, absent }] = attempts;
    assert.equal(absent, true);
    const durable = fs.readdirSync(path.join(privateDir, 'policy.json.ship')).some(name => name.endsWith('.json'))
      ? receipt(privateDir) : null;
    const stillArmed = remote.session.armed;
    remote.shared = false;
    if (stillArmed) refused(resume(run), 'desarme tardio não autoriza a prova antiga');
    const stale = resume(run);
    assert.deepEqual([image.proof.eligible, image.suspended, Number.isSafeInteger(image.suspendedAt),
      image.suspension, writes(stale.calls).length, Boolean(call(stale, 'gh', 'pr', 'merge', url, '--auto'))],
    [false, true, true, null, 0, false], 'primeira imagem completa e prova antiga bloqueada sem eventos');
    refused(stale, 'exclusividade sem eventos não renova a prova');
    const initial = armed ? attempts.filter(a => !a.image.actions.length) : attempts;
    assert.equal(initial.length, when === 'antes' ? 2 : 1);
    assert.ok(initial.every(a => a.absent));
    assert.ok(attempts.every(a => a.owner === owner));
    for (const attempt of initial) assert.deepEqual(attempt.image, image);
    if (armed) {
      assert.ok(attempts[0].listed, 'consulte o compartilhamento antes da primeira gravação');
      assert.equal(stillArmed, false);
      assert.deepEqual({ ...atDisable, actions: [] }, image, 'suspensão durável antes do desarme');
      assert.equal(atDisable.actions.at(-1).operation, 'disable');
      const disable = call(shared, 'gh', 'pr', 'merge', url, '--disable-auto');
      assert.ok(disable);
      const index = shared.calls.indexOf(disable);
      assert.ok(reads(shared.calls.slice(0, index), '/pulls').some(args => args.includes('--paginate')));
      assert.ok(reads(shared.calls.slice(index + 1), '/pulls/41').length);
      assert.deepEqual(durable.actions.map(a => [a.operation, a.confirmed]), [['disable', true]]);
      for (const { image: saved } of attempts) {
        assert.equal(saved.ref, image.ref);
        assert.equal(saved.suspendedAt, image.suspendedAt);
        assert.equal(saved.suspended, true);
        assert.equal(saved.suspension, null);
      }
    } else assert.deepEqual(durable, image);
    const previous = receipt(privateDir);
    assert.equal(previous.ref, image.ref);
    assert.equal(previous.suspendedAt, image.suspendedAt);
    assertRenewed(setup, previous, publishRenewal(setup, reevaluate(proof, previous, [])));
  });
}

test('Q64 1e AC6.4 leitura de compartilhamento falha e mantém o desarme devido', t => {
  const { remote, run } = scenario(t, { productOnly: true });
  remote.session.armed = true;
  let failed = false;
  observeList(remote, () => { failed = true; throw Error('Private fixture'); });
  const result = resume(run);
  refused(result, 'lista indisponível');
  const disable = call(result, 'gh', 'pr', 'merge', url, '--disable-auto');
  assert.ok(disable);
  assert.ok(reads(result.calls.slice(result.calls.indexOf(disable) + 1), '/pulls/41').length);
  assert.equal(remote.session.armed, false);
  assert.ok(failed, 'consulta de compartilhamento omitida');
});

for (const missing of ['escopo', 'autoridade']) {
  test('Q64 1e AC6.4 pedido armado sem recibo e sem ' + missing + ' não permite desarme', t => {
    const { remote, run } = scenario(t, { productOnly: true });
    remote.session.armed = remote.shared = true;
    if (missing === 'escopo') remote.sourceRepo = { id: 43, full_name: 'other/fork' };
    else remote.secondRepo = repo => ({ ...repo, permissions: { push: false } });
    const result = resume(run);
    refused(result, missing);
    assert.equal(call(result, 'gh', 'pr', 'merge'), undefined);
    assert.equal(remote.session.armed, true);
  });
}

function disarmedProduct(t) {
  const setup = scenario(t, { productOnly: true });
  const { remote, run, privateDir } = setup;
  remote.events = [];
  remote.session.armed = true;
  const first = resume(run);
  refused(first, 'desarme inicial em ponta exclusiva');
  assert.ok(call(first, 'gh', 'pr', 'merge', url, '--disable-auto'));
  assert.equal(remote.session.armed, false);
  const prior = receipt(privateDir);
  assert.equal(prior.proof.eligible, false);
  assert.equal(prior.suspendedAt, undefined);
  assert.deepEqual(prior.actions.map(a => [a.operation, a.confirmed]), [['disable', true]]);
  return { ...setup, prior };
}

test('Q71.2 AC6.4 e AC6.7 primeira reprovação após desarme isolado e retomada na mesma ponta', t => {
  const setup = disarmedProduct(t);
  const { remote, run, privateDir, proof, prior } = setup;
  assert.deepEqual(prior.target, { prNumber: 41, headSha });
  const valid = structuredClone(proof);
  revoke(setup);
  let atPost;
  remote.postResponse = status => {
    atPost = receipt(privateDir);
    return status;
  };
  const denied = resume(run);
  delete remote.postResponse;
  const negative = receipt(privateDir);
  const retry = resume(run);
  write(privateDir, 'proof.json', valid);
  const recovered = resume(run);

  assert.equal(denied.status, 1);
  assert.match(denied.stderr, /E_QUALITY:rejected:review/);
  assert.deepEqual({
    posts: writes(denied.calls).map(payload), retry: writes(retry.calls).length,
    blocked: /Retirada pendente em outro destino/.test(recovered.stderr), status: recovered.status,
  }, {
    posts: [{ context: review, state: 'failure', description: negative.ref }], retry: 0,
    blocked: false, status: 0,
  });
  assert.equal(call(denied, 'gh', 'pr', 'merge'), undefined);
  refused(retry, 'negativa já confirmada');
  assert.deepEqual(atPost.target, valid.proven);
  assert.deepEqual(atPost.generation, []);
  assert.equal(atPost.proof.reason, 'E_QUALITY:rejected:review');
  assert.deepEqual(atPost.previous, prior);
  assert.equal(atPost.user, prior.user);
  const failures = remote.session.statuses.filter(row => row.state === 'failure');
  assert.deepEqual(failures.map(row => [row.context, row.description, row.creator.id]), [[review, negative.ref, prior.user]]);
  assert.deepEqual(negative.actions.map(a => [a.context, a.state, a.confirmed, a.id]),
    [[review, 'failure', true, failures[0].id]]);
  assert.deepEqual(receipt(privateDir).previous, negative);
  assert.deepEqual(latestStates(remote.session), ['success', 'success']);
  assert.ok(call(recovered, 'gh', 'pr', 'merge', url, '--auto'));
});

test('Q65 1e AC6.4 e AC6.7 rearme após desarme real suspende a prova antes de desarmar novamente', t => {
  const setup = disarmedProduct(t);
  const { remote, run, privateDir, proof, prior } = setup;

  remote.shared = true;
  let active = true, atDisable;
  Object.defineProperty(remote.session, 'armed', {
    configurable: true, get: () => active,
    set(value) {
      if (!value) atDisable = receipt(privateDir);
      active = value;
    },
  });
  const shared = resume(run);
  refused(shared, 'pedido rearmado com ponta compartilhada');
  const disable = call(shared, 'gh', 'pr', 'merge', url, '--disable-auto');
  assert.ok(disable);
  assert.deepEqual(shared.calls.filter(args => args[1] === 'pr' && args[2] === 'merge'), [disable]);
  const index = shared.calls.indexOf(disable);
  assert.ok(reads(shared.calls.slice(index + 1), '/pulls/41').length);
  assert.equal(remote.session.armed, false);
  const saved = receipt(privateDir);
  assert.equal(saved.ref, prior.ref);
  assert.deepEqual(saved.actions.slice(0, 1), prior.actions);
  assert.deepEqual(saved.actions.map(a => [a.operation, a.confirmed]), [['disable', true], ['disable', true]]);

  remote.shared = false;
  const retries = [resume(run), resume(run)];
  assert.deepEqual(retries.map(result => ({
    posts: writes(result.calls).length, auto: Boolean(call(result, 'gh', 'pr', 'merge', url, '--auto')),
  })), [{ posts: 0, auto: false }, { posts: 0, auto: false }], 'prova antiga após rearme em duas retomadas sem eventos');
  for (const retry of retries) refused(retry, 'exclusividade não renova a prova');
  assert.equal(reads(shared.calls.slice(0, index), '/pulls').length, 1);
  assert.equal(atDisable.ref, prior.ref);
  assert.equal(atDisable.suspended, true);
  assert.equal(atDisable.suspension, null);
  assert.ok(Number.isSafeInteger(atDisable.suspendedAt));
  assert.equal(saved.suspendedAt, atDisable.suspendedAt);
  assert.equal(saved.suspended, true);
  assert.equal(saved.suspension, null);
  const previous = receipt(privateDir);
  assert.equal(previous.ref, prior.ref);
  assert.equal(previous.suspendedAt, saved.suspendedAt);
  assertRenewed(setup, previous, publishRenewal(setup, reevaluate(proof, previous, [])));
});

function shareAndRecover({ remote, run, privateDir }) {
  remote.shared = true;
  refused(resume(run), 'ponta compartilhada');
  const previous = receipt(privateDir);
  assert.equal(previous.suspended, true);
  assert.ok(Number.isSafeInteger(previous.suspendedAt));
  assert.equal(previous.suspension, null);
  remote.shared = false;
  return previous;
}

function withPendingWithdrawal(t) {
  if (!suspensions.has('withdrawal')) {
    const { run, first, ...state } = approved(suite, 'ship');
    loseMaterial({ privateDir: state.privateDir, proof: structuredClone(state.proof) });
    state.remote.failWithdrawal = 'status';
    assert.match(resume(run).stderr, /Retirada pendente/i);
    delete state.remote.failWithdrawal;
    suspensions.set('withdrawal', { state, first });
  }
  return forkApproval(t, suspensions.get('withdrawal'));
}

function sharedDraft(t) {
  if (!suspensions.has('draft')) {
    const { run, first, ...state } = approvedDraft(suite);
    shareAndRecover({ run, ...state });
    suspensions.set('draft', { state, first });
  }
  return forkApproval(t, suspensions.get('draft'));
}

for (const [name, shareAt, failSave] of [['sem compartilhamento', 0], ['compartilhada ao observar', 2],
  ['compartilhada na terceira leitura', 3], ['compartilhada na terceira leitura com EIO na suspensão', 3, true]]) {
  const criterion = failSave ? 'Q62 1d AC6.4 e AC6.7' : 'Q60 1a AC6.4';
  test(criterion + ' retirada pendente com avaliação concluída e ponta ' + name, t => {
    const setup = withPendingWithdrawal(t);
    const { run, remote, privateDir, proof } = setup;
    const previous = receipt(privateDir);
    assert.deepEqual(previous.withdrawal, [review, validation]);
    assert.deepEqual(latestStates(remote.session), ['success', 'success']);

    const candidate = reevaluate(proof, previous, []);
    const completedAt = previous.suspendedAt + 1;
    let now = completedAt + 1;
    t.mock.method(Date, 'now', () => now);
    remote.session.armed = true;
    remote.pullResponse = (pr, index) => {
      if (index === shareAt) remote.shared = true;
      return pr;
    };
    const fault = failSave && failReceiptOnce(t, privateDir, next =>
      remote.shared && next.suspension === null && next.suspendedAt > completedAt);
    const observed = publishRenewal(setup, candidate, completedAt);
    if (failSave) {
      assert.equal(fault.count, 1);
      assert.deepEqual(writes(observed.calls), []);
      assert.deepEqual(latestStates(remote.session), ['success', 'success']);
    }
    const disable = call(observed, 'gh', 'pr', 'merge', url, '--disable-auto');
    assert.equal(remote.session.armed, false);
    assert.ok(disable);
    const suspended = receipt(privateDir);
    if (failSave) {
      assert.ok(reads(observed.calls.slice(observed.calls.indexOf(disable) + 1), '/pulls/41').length);
      assert.equal(suspended.revoked, true);
      assert.equal(suspended.suspendedAt, fault.next.suspendedAt);
      assert.deepEqual(suspended.actions.filter(a => a.context), previous.actions.filter(a => a.context));
      assert.equal(suspended.actions.at(-1).operation, 'disable');
      assert.equal(suspended.actions.at(-1).confirmed, true);
    }
    delete remote.pullResponse;
    if (shareAt) {
      refused(observed, 'não retirar na ponta compartilhada');
      assert.equal(remote.shared, true);
      assert.deepEqual(suspended.withdrawal, previous.withdrawal);
      remote.shared = false;
    }
    const withdrawal = shareAt ? resume(run) : observed;
    assert.equal(withdrawal.status, 1);
    assert.equal(call(withdrawal, 'gh', 'pr', 'merge', url, '--auto'), undefined);
    assert.deepEqual(writes(withdrawal.calls).map(payload),
      [review, validation].map(context => ({ context, state: 'failure', description: previous.ref })));
    const retry = resume(run);
    if (!shareAt) return assertRenewed(setup, previous, retry);
    assert.equal(call(withdrawal, 'gh', 'pr', 'merge'), undefined);
    assert.equal(call(retry, 'gh', 'pr', 'merge'), undefined);
    assert.deepEqual(latestStates(remote.session), ['failure', 'failure'], 'avaliação anterior ao compartilhamento');
    refused(retry, 'a avaliação anterior não autoriza novos sucessos nem auto-merge');
    assert.equal(suspended.suspended, true);
    assert.equal(suspended.suspension, null);
    assert.ok(suspended.suspendedAt > completedAt);
    now++;
    assertRenewed(setup, suspended, publishRenewal(setup, reevaluate(candidate, suspended, [])));
  });
}

for (const again of [false, true]) {
  test('AC6.4 renovação após suspensão sem destino ' + (again ? 'com' : 'sem') + ' reabertura', t => {
    const setup = sharedDraft(t);
    const { remote, proof, privateDir } = setup;
    const previous = receipt(privateDir);
    remote.events = again ? reopened : [];
    const first = publishRenewal(setup, reevaluate(proof, previous, remote.events));
    if (!again) return assertRenewed(setup, previous, first);
    refused(first, 'primeira constatação não pode aceitar renovação pronta');
    const observed = receipt(privateDir);
    assert.equal(observed.ref, previous.ref);
    assert.equal(observed.suspended, true);
    assert.deepEqual(observed.suspension, { expected: previous.target, generation: [71, 72] });
    assert.deepEqual(latestStates(remote.session), ['success', 'success']);
    assertRenewed(setup, observed, publishRenewal(setup, reevaluate(proof, observed, reopened)));
  });
}

for (const guard of ['outro PR', 'prova inconclusiva', 'prefixo divergente']) {
  test('AC6.4 suspensão sem destino preserva sucessos com ' + guard, t => {
    const divergent = guard === 'prefixo divergente';
    const setup = divergent ? approvedDraft(t) : sharedDraft(t);
    const { remote, run, privateDir } = setup;
    if (divergent) {
      remote.draft = true;
      remote.events = reopened;
      refused(resume(run), 'geração inicial');
      setup.proof = reevaluate(setup.proof, receipt(privateDir), reopened);
      const renewed = publishRenewal(setup, setup.proof);
      assert.equal(renewed.status, 0, renewed.stderr);
      assert.deepEqual(receipt(privateDir).generation, [71, 72]);
      remote.draft = false;
    }
    const previous = divergent ? shareAndRecover(setup) : receipt(privateDir);
    remote.number = guard === 'outro PR' ? 42 : 41;
    remote.events = divergent ? [reopened[0], { id: 73, event: 'reopened' },
      { id: 74, event: 'closed' }, { id: 75, event: 'reopened' }] : reopened;
    if (guard === 'prova inconclusiva') write(privateDir, 'proof.json', '{');
    else revoke(setup);
    refused(resume(run, remote.number), guard);
    assert.equal(receipt(privateDir).ref, previous.ref);
    assert.equal(receipt(privateDir).suspended, true);
    assert.deepEqual(latestStates(remote.session), ['success', 'success']);
  });
}

function scheduledDraft(t) {
  const setup = approved(t, 'scheduled');
  const { first, remote, privateDir } = setup;
  assert.ok(call(first, 'gh', 'pr', 'merge', url, '--auto'));
  assert.equal(remote.session.armed, true);
  assert.deepEqual(latestStates(remote.session), ['success', 'success']);
  const prior = receipt(privateDir);
  assert.ok(prior.merge && prior.armed && prior.proof.eligible && !prior.suspended);
  remote.draft = true;
  return setup;
}

for (const guard of ['sem perda', 'histórico de outro emissor', 'sem autoridade', 'ponta compartilhada']) {
  test('Q67.1 AC6.4 rascunho com pedido próprio · ' + guard, t => {
    const setup = scheduledDraft(t);
    const { run, remote, privateDir } = setup;
    const prior = receipt(privateDir);
    if (guard !== 'sem perda') revoke(setup);
    if (guard === 'histórico de outro emissor') remote.session.statuses.find(s => s.context === review).creator.id = 303;
    if (guard === 'sem autoridade') remote.secondRepo = repo => ({ ...repo, permissions: { push: false } });
    if (guard === 'ponta compartilhada') remote.shared = true;
    const history = structuredClone(remote.session.statuses);
    const result = resume(run);
    refused(result, guard);
    assert.deepEqual(remote.session.statuses, history);
    assert.equal(receipt(privateDir).ref, prior.ref);
    assert.deepEqual(receipt(privateDir).proof, prior.proof);
    const allowed = guard !== 'sem autoridade';
    const merges = result.calls.filter(args => args[1] === 'pr' && args[2] === 'merge');
    assert.deepEqual(merges, allowed ? [['gh', 'pr', 'merge', url, '--disable-auto']] : []);
    assert.equal(remote.session.armed, !allowed);
    if (allowed) assert.ok(reads(result.calls.slice(result.calls.indexOf(merges[0]) + 1), '/pulls/41').length);
  });
}

for (const { cause, external, alternate, shared, scheduled, events } of [
  { cause: 'pedido externo com desarme sem efeito', external: true },
  { cause: 'reabertura no mesmo destino' },
  { cause: 'reabertura do PR 41 após suspensão do PR 42 na mesma ponta', alternate: true },
  { cause: 'reabertura do PR 41 após suspensão sem destino', shared: true },
  { cause: 'Q67.1 volta a rascunho com pedido próprio', scheduled: true, events: [] },
  { cause: 'Q67.1 reabertura em rascunho com pedido próprio', scheduled: true, events: reopened },
]) {
  test('AC6.4 produto retira só a revisão na primeira chamada após ' + cause, t => {
    const setup = scheduled ? scheduledDraft(t) : approvedDraft(t);
    const { run, remote, privateDir } = setup;
    const previous = receipt(privateDir);
    assert.equal(previous.proof.eligible, true);
    assert.equal(previous.actions.some(a => a.operation === 'merge'), Boolean(scheduled));
    if (shared) shareAndRecover(setup);
    if (alternate) {
      assert.deepEqual(previous.generation, []);
      remote.number = 42;
      remote.events = [{ id: 55, event: 'closed' }, { id: 56, event: 'reopened' }];
      refused(resume(run, 42), 'outro PR na mesma ponta');
      const suspended = receipt(privateDir);
      assert.equal(suspended.target.prNumber, 41);
      assert.equal(suspended.suspension.expected.prNumber, 42);
      assert.deepEqual(suspended.suspension.generation, [55, 56]);
      assert.deepEqual(latestStates(remote.session), ['success', 'success']);
      remote.number = 41;
    }
    revoke(setup);
    if (scheduled) {
      remote.events = events;
      remote.ignoreDisable = true;
    } else if (external) remote.session.armed = remote.ignoreDisable = true;
    else remote.events = reopened;

    const armed = external || scheduled;
    const attempt = () => {
      const result = resume(run);
      assert.equal(result.status, 1);
      const merges = result.calls.filter(args => args[1] === 'pr' && args[2] === 'merge');
      assert.deepEqual(merges, armed ? [['gh', 'pr', 'merge', url, '--disable-auto']] : []);
      if (armed) {
        assert.ok(reads(result.calls.slice(result.calls.indexOf(merges[0]) + 1), '/pulls/41').length);
        assert.equal(remote.session.armed, true);
        assert.match(result.stderr, pending);
        if (scheduled) {
          const before = result.calls.slice(0, result.calls.indexOf(merges[0]));
          assert.ok(reads(before, '/rules/branches/main').length >= 2);
          assert.deepEqual(receipt(privateDir).proof, previous.proof);
        }
      }
      const posts = writes(result.calls);
      for (const post of posts) {
        assert.equal(payload(post).description, previous.ref);
        const index = result.calls.indexOf(post);
        const end = armed ? result.calls.indexOf(merges[0]) : result.calls.length;
        const history = '/commits/' + headSha + '/statuses';
        assert.ok(reads(result.calls.slice(index + 1, end), history).length);
        if (scheduled) {
          const before = result.calls.slice(0, index);
          assert.ok(reads(before, history).length);
          assert.ok(before.some(args => args[1] === 'ls-tree' && args.includes(headSha)));
        }
      }
      return { states: latestStates(remote.session), posts: posts.map(payload).map(p => [p.context, p.state]) };
    };
    const first = attempt();
    const current = receipt(privateDir);
    const retry = attempt();
    const states = ['failure', 'success'];
    assert.deepEqual([first, retry], [
      { states, posts: [[review, 'failure']] },
      { states, posts: [] },
    ]);
    assert.equal(current.suspended, true);
    assert.equal(current.ref, previous.ref);
    assert.equal(receipt(privateDir).ref, previous.ref);
  });
}

test('AC6.4 prefixo divergente dos eventos da suspensão não comprova nova reabertura', t => {
  const setup = reopenedDraft(t);
  const { remote, run, privateDir } = setup;
  const previous = receipt(privateDir);
  revoke(setup);
  remote.events = [reopened[0], { id: 73, event: 'reopened' },
    { id: 74, event: 'closed' }, { id: 75, event: 'reopened' }];
  refused(resume(run), 'o ID 73 não corresponde ao 72 da suspensão');
  assert.equal(receipt(privateDir).suspended, true);
  assert.equal(receipt(privateDir).ref, previous.ref);
});

for (const guard of ['outro PR', 'histórico de outro emissor']) {
  test('AC6.4 reabertura com revisão perdida não retira status de ' + guard, t => {
    const setup = approvedDraft(t);
    const { remote, run, privateDir } = setup;
    revoke(setup);
    remote.events = reopened;
    remote.number = guard === 'outro PR' ? 42 : 41;
    if (remote.number === 41) remote.session.statuses.find(s => s.context === review).creator.id = 303;
    for (let i = 0; i < 2; i++) {
      refused(resume(run, remote.number), guard);
      assert.equal(receipt(privateDir).suspended, true);
      assert.deepEqual(latestStates(remote.session), ['success', 'success']);
    }
  });
}

const advanced = '9'.repeat(40);
for (const [name, base, canRenew, events = reopened, number = 41] of [
  ['mesma base', baseSha, true],
  ['base avançou durante o fechamento', advanced, true],
  ['base avançou sem fechamento comprovado', advanced, false, reopened.slice(1)],
  ['base avançou e o PR mudou', advanced, false, reopened, 42],
]) {
  test('AC6.4 reabertura de pedido armado com reavaliação: ' + name, t => {
    const setup = approved(t, 'scheduled');
    const { run, remote, privateDir, proof, first, trees } = setup;
    assert.ok(call(first, 'gh', 'pr', 'merge', url, '--auto'));
    const scheduled = receipt(privateDir);
    assert.equal(scheduled.armed, true);
    assert.equal(remote.session.armed, true);
    remote.session.armed = false;
    remote.number = number;
    remote.events = events;
    remote.baseSha = base;
    if (base !== baseSha) {
      trees[base] = trees[baseSha]; // Mesmo conteúdo, outra identidade de commit.
      delete trees[baseSha];
    }
    refused(resume(run, number), 'nova geração sem merge');
    const previous = receipt(privateDir);
    assert.equal(previous.suspended, true);
    assert.equal(previous.ref, scheduled.ref);
    proof.proven = { ...proof.proven, prNumber: number, baseSha: base };
    const fresh = reevaluate(proof, previous, events);
    if (canRenew && base !== baseSha) {
      const stale = { ...fresh, proven: scheduled.target };
      refused(publishRenewal(setup, stale), 'vínculo atual não corrige prova da base anterior');
    }
    refused(publishRenewal(setup, fresh, previous.suspendedAt), 'avaliação não posterior à suspensão');
    assert.equal(remote.session.armed, false);
    const renewed = publishRenewal(setup, fresh);
    if (!canRenew) {
      refused(renewed, 'sem prova de encerramento no mesmo PR');
      assert.equal(receipt(privateDir).ref, scheduled.ref);
      return;
    }
    for (const endpoint of ['/issues/41/events', '/commits/' + headSha + '/statuses']) {
      assert.ok(reads(renewed.calls, endpoint).some(args => args.includes('--paginate')));
    }
    assertRenewed(setup, previous, renewed);
    const current = receipt(privateDir);
    assert.deepEqual(current.target, fresh.proven);
    assert.deepEqual(current.generation, reopened.map(e => e.id));
    assert.deepEqual(current.previous.actions.slice(0, scheduled.actions.length), scheduled.actions);
  });
}

test('AC6.4 ausência temporária do pedido armado sem fechamento não autoriza reenvio', t => {
  const { run, remote, privateDir } = approved(t, 'scheduled');
  const scheduled = receipt(privateDir);
  assert.equal(scheduled.armed, true);
  remote.session.armed = false;
  refused(resume(run), 'sem eventos de fechamento');
  remote.session.armed = true;
  const again = resume(run);
  assert.equal(again.status, 0, again.stderr);
  assert.equal(call(again, 'gh', 'pr', 'merge'), undefined);
  assert.deepEqual(writes(again.calls), []);
  assert.equal(receipt(privateDir).ref, scheduled.ref);
});

test('AC6.4 reabertura não libera pedido cuja ativação nunca foi confirmada', t => {
  const setup = approvedDraft(t);
  const { run, remote, privateDir, proof } = setup;
  // A resposta do comando chega, mas a releitura do PR não comprova o efeito.
  Object.defineProperty(remote.session, 'armed', { configurable: true, get: () => false, set() {} });
  const uncertain = resume(run);
  assert.ok(call(uncertain, 'gh', 'pr', 'merge', url, '--auto'));
  assert.equal(uncertain.status, 1);
  delete remote.session.armed;
  remote.events = reopened;
  refused(resume(run), 'pedido sem confirmação');
  const previous = receipt(privateDir);
  assert.equal(previous.suspended, true);
  assert.ok(!previous.armed);
  const fresh = reevaluate(proof, previous, reopened);
  refused(publishRenewal(setup, fresh), 'reavaliação não resolve pedido incerto');
  assert.equal(receipt(privateDir).ref, previous.ref);
});

test('Q99.18 AC6.4/7 · reconcile consulta o PR uma vez com diretório no lugar do recibo', t => {
  const { run, env, remote } = scenario(t, { direct: true });
  remote.session.armed = true;
  const { host, repositoryId } = JSON.parse(fs.readFileSync(env.FABRICA_POLICY, 'utf8'));
  const name = createHash('sha256').update(JSON.stringify([host, repositoryId, headSha])).digest('hex') + '.json';
  const store = env.FABRICA_POLICY + '.ship';
  const directory = path.join(store, name);
  fs.mkdirSync(directory, { recursive: true });
  const marker = path.join(directory, 'privado');
  fs.writeFileSync(marker, 'sentinela');
  const before = fs.lstatSync(directory, { bigint: true });

  const result = run(['reconcile', url]);
  refused(result, 'diretório preexistente');
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, 'recibo privado inválido');
  assert.ok(result.calls.every(([command, action, ...args]) => command === 'gh' && action === 'api' &&
    !args.some(arg => ['-X', '--method', '-f', '-F', '--field', '--raw-field', '--input'].includes(arg))));
  assert.deepEqual(fs.readdirSync(store), [name]);
  const after = fs.lstatSync(directory, { bigint: true });
  assert.ok(after.isDirectory() && after.ino === before.ino);
  assert.deepEqual(fs.readdirSync(directory), ['privado']);
  assert.equal(fs.readFileSync(marker, 'utf8'), 'sentinela');
  assert.equal(remote.session.armed, true);
  const pulls = result.calls.filter(([, , route]) => /\/pulls\/\d+/.test(route));
  assert.equal(pulls.length, 1, 'consultar o PR solicitado uma única vez');
  assert.equal(pulls[0][2], 'repos/' + repository + '/pulls/41');
});

for (const [source, type] of [
  ['preparação', ['required_status_checks']],
  ['só na releitura', {}],
  ['projeto', '   '],
  ['indício real após tipo vazio', ''],
]) {
  test('Q116a AC6.5/7 · tipo ilegível sem política · ' + source, t => {
    const rule = (type, context) => ({ type, parameters: { required_status_checks: [{ context }] } });
    const audit = rule('required_status_checks', 'audit');
    const rules = [audit, rule(type, 'Fabrica/Review')];
    if (type === '') rules.push(rule('required_status_checks', 'Fabrica/Review'));
    const local = source === 'projeto';
    const second = source === 'só na releitura';
    const { root, env, remote, run } = scenario(t, {
      effective: local || second ? [audit] : rules, localRule: local, direct: local,
    });
    delete env.FABRICA_POLICY;
    delete env.FABRICA_PROOF;
    if (local) write(root, '.github/ruleset.json', { rules });
    if (second) remote.secondRules = rules;
    const required_status_checks = { contexts: ['audit'], strict: true };
    remote.protection = {
      summary: { enabled: true, required_status_checks },
      full: { enforce_admins: { enabled: true }, required_status_checks },
    };
    const result = run();
    assert.deepEqual({ exit: result.status, requests: result.calls.filter(args => args.includes('--auto')).length,
      writes: writes(result.calls).length }, { exit: 1, requests: 0, writes: 0 });
    assert.equal(reads(result.calls, '/rules/branches/main').length, second ? 2 : 1);
    assert.match(result.stderr, type === '' ? /indício de adesão/i : /proteção inconclusiva/i);
  });
}

// Q116b e Q117 partem da mesma tentativa. Cada retomada recebe uma cópia privada.
let unconfirmedPrefix;
function unconfirmedProduct(t) {
  if (!unconfirmedPrefix) {
    const { run, ...state } = scenario(suite, { direct: true });
    state.remote.failArmedRead = true;
    const first = run();
    delete state.remote.failArmedRead;
    unconfirmedPrefix = { state: { ...state, direct: true }, first };
  }
  return forkApproval(t, unconfirmedPrefix);
}

for (const mode of ['base divergente', 'base divergente e labels inválidos', 'merge próprio', 'nova falha de rede']) {
  test('Q116b AC6.3/4/7 · reconcile após releitura indisponível · ' + mode, t => {
    const { run, remote, privateDir, first } = unconfirmedProduct(t);
    assert.ok(call(first, 'gh', 'pr', 'merge', url, '--auto'));
    assert.equal(first.status, 1);
    assert.match(first.stderr, /confirmação pendente/i);
    const intent = receipt(privateDir);
    assert.equal(intent.target.prNumber, 41);
    assert.equal(intent.actions.at(-1).operation, 'merge');
    assert.ok(!intent.armed && !intent.suspended && !intent.integrated);

    const own = mode === 'merge próprio';
    const offline = mode === 'nova falha de rede';
    const sha = 'c'.repeat(40);
    if (offline) remote.failArmedRead = true;
    else remote.pullResponse = pr => ({
      ...pr, merged: true, state: 'closed', auto_merge: null, merge_commit_sha: sha,
      labels: mode.endsWith('inválidos') ? null : [],
      base: own ? pr.base : { ...pr.base, repo: { ...pr.base.repo, full_name: 'other/repo' } },
    });
    const observed = resume(run);
    const current = receipt(privateDir);
    assert.equal(current.ref, intent.ref);
    assert.deepEqual(current.generation, intent.generation);
    assert.equal(call(observed, 'gh', 'pr', 'merge'), undefined);
    assert.deepEqual(writes(observed.calls), []);
    if (own) {
      assert.equal(current.integrated, sha);
      assert.match(observed.stdout + observed.stderr, /Merge consumado/i);
      return;
    }
    assert.equal(observed.status, 1);
    const repeated = offline ? null : resume(run);
    if (repeated) refused(repeated, 'divergência persistente');
    delete remote.failArmedRead;
    delete remote.pullResponse;
    assert.equal(remote.session.armed, true);
    const restored = resume(run);
    const final = receipt(privateDir);
    assert.equal(final.ref, intent.ref);
    assert.deepEqual(final.generation, intent.generation);
    assert.ok(!restored.calls.some(args => args.includes('--auto')));
    assert.doesNotMatch(restored.stdout + restored.stderr, /Merge consumado/i);
    if (offline) {
      assert.match(observed.stderr, /confirmação pendente/i);
      assert.doesNotMatch(observed.stdout + observed.stderr, /Merge consumado/i);
      assert.ok(!current.suspended && !current.armed && !current.integrated);
      assert.equal(restored.status, 0, restored.stderr);
      assert.equal(final.armed, true);
      return;
    }
    assert.deepEqual({
      announced: /Merge consumado/i.test(observed.stdout + observed.stderr),
      announcedAgain: /Merge consumado/i.test(repeated.stdout + repeated.stderr),
      suspended: current.suspended, restored: restored.status, armed: final.armed,
    }, { announced: false, announcedAgain: false, suspended: true, restored: 1, armed: false });
    assert.match(observed.stderr, /(?:destino|origem).*divergente/i);
    assert.deepEqual(current.suspension, { expected: intent.target, generation: intent.generation });
    assert.ok(Number.isSafeInteger(current.suspendedAt));
    assert.equal(final.suspendedAt, current.suspendedAt);
    for (const record of [current, final]) {
      assert.equal(record.suspended, true);
      assert.ok(!record.armed && !record.integrated && !record.mergeObserved);
    }
  });
}

for (const mode of ['pronto', 'rascunho', 'destino distinto', 'base sem prova', 'sem autoridade', 'sem avanço']) {
  const disarm = mode === 'pronto' || mode === 'rascunho';
  test((disarm ? 'Q117a' : 'Q117b') + ' AC6.3/4/7 · pedido pendente em duas retomadas · ' + mode, t => {
    const { run, remote, privateDir, first } = unconfirmedProduct(t);
    assert.equal(first.status, 1);
    assert.match(first.stderr, /confirmação pendente/i);
    assert.ok(call(first, 'gh', 'pr', 'merge', url, '--auto'));
    assert.equal(remote.session.armed, true);
    const intent = receipt(privateDir);
    assert.equal(intent.actions.at(-1).operation, 'merge');
    assert.ok(!intent.armed && !intent.suspended && !intent.integrated);

    const unchanged = mode === 'sem avanço';
    if (!unchanged) remote.baseSha = advanced;
    remote.draft = mode === 'rascunho';
    if (mode === 'destino distinto') remote.baseRepo = { full_name: 'other/repo' };
    if (mode === 'base sem prova') {
      // Só o PR informa o avanço. A proteção continua na base anterior.
      remote.baseSha = baseSha;
      remote.pullResponse = pr => ({ ...pr, base: { ...pr.base, sha: advanced } });
    }
    if (mode === 'sem autoridade') remote.secondRepo = repo => ({ ...repo, permissions: { push: false, admin: false } });

    const attempts = [1, 2].map(() => {
      const result = resume(run);
      return { result, record: receipt(privateDir), armed: remote.session.armed };
    });
    for (const [index, { result, record, armed }] of attempts.entries()) {
      assert.equal(result.status, unchanged ? 0 : 1, result.stderr);
      assert.deepEqual(writes(result.calls), []);
      assert.doesNotMatch(result.stdout + result.stderr, /Merge consumado/i);
      assert.equal(record.ref, intent.ref);
      assert.ok(!record.integrated && !record.mergeObserved);
      assert.equal(record.armed, unchanged);
      if (unchanged) assert.ok(!record.suspended);
      else {
        assert.equal(record.suspended, true);
        assert.deepEqual(record.suspension, { expected: intent.target, generation: intent.generation });
        assert.ok(Number.isSafeInteger(record.suspendedAt));
        assert.equal(record.suspendedAt, attempts[0].record.suspendedAt);
      }
      const merges = result.calls.filter(args => args[1] === 'pr' && args[2] === 'merge');
      const disable = disarm && index === 0;
      assert.deepEqual(merges, disable ? [['gh', 'pr', 'merge', url, '--disable-auto']] : []);
      assert.equal(armed, !disarm);
      if (disable) {
        const at = result.calls.indexOf(merges[0]);
        const before = result.calls.slice(0, at);
        assert.ok(reads(before, 'repos/' + repository + '/branches/main').length >= 2);
        assert.ok(reads(before, '/pulls/41').length >= 2);
        assert.ok(reads(result.calls.slice(at + 1), '/pulls/41').length);
        assert.equal(record.actions.at(-1).operation, 'disable');
        assert.equal(record.actions.at(-1).confirmed, true);
      }
    }
  });
}

for (const answered of [true, false]) {
  const pendingMode = answered ? 'com resposta' : 'sem resposta';
  const disable = ['gh', 'pr', 'merge', url, '--disable-auto'];
  const merges = result => result.calls.filter(args => args[1] === 'pr' && args[2] === 'merge');
  let prefix;
  function pendingDisable() {
    const { run, ...state } = scenario(suite, { direct: true });
    const { remote, privateDir } = state;
    remote.pullResponse = pr => {
      if (pr.auto_merge) throw Error('Leitura simulada indisponível');
      return pr;
    };
    const first = run();
    assert.equal(first.status, 1);
    assert.match(first.stderr, /confirmação pendente/i);
    assert.ok(call(first, 'gh', 'pr', 'merge', url, '--auto'));
    const intent = receipt(privateDir);
    assert.equal(intent.actions.at(-1).operation, 'merge');
    assert.ok(!intent.armed && !intent.suspended);

    delete remote.pullResponse;
    remote.baseSha = advanced;
    remote.ignoreDisable = answered;
    if (!answered) remote.failWithdrawal = 'disable';
    // Uma tentativa com resposta ou duas sucessivas sem resposta, todas sem efeito.
    for (let i = 0; i < (answered ? 1 : 2); i++) {
      const attempt = resume(run);
      refused(attempt, pendingMode);
      assert.deepEqual(merges(attempt), [disable]);
      assert.match(attempt.stderr, /desarme pendente/i);
      assert.equal(remote.session.armed, true);
      const action = receipt(privateDir).actions.at(-1);
      assert.equal(action.operation, 'disable');
      assert.equal(action.target.baseSha, advanced);
      assert.equal(action.answered, answered);
      assert.ok(!action.confirmed);
    }
    remote.ignoreDisable = false;
    delete remote.failWithdrawal;
    state.direct = true; // forkApproval recria a simulação a partir deste estado.
    return { state, first, intent };
  }

  const cases = ['base B/C', 'emissor trocado', 'pedido não squash', 'pedido de outro destino', 'sem permissão',
    'cancelamento tardio', 'ainda ativo', 'merge próprio', 'merge alheio'].map(mode => ({ mode, ship: false }));
  for (const mode of ['base B/C', 'emissor trocado', 'merge alheio']) cases.push({ mode, ship: true });
  for (const { mode, ship } of cases) {
    const merging = mode.startsWith('merge ');
    const criterion = (ship ? 'Q119' : 'Q118') + (merging ? 'b' : 'a');
    test(criterion + ' AC6.3/4/7 · ' + (ship ? 'ship · ' : '') + 'desarme ' + pendingMode + ' · ' + mode, t => {
      prefix ??= pendingDisable();
      const { run, remote, privateDir } = forkApproval(t, prefix);
      const prior = receipt(privateDir);
      assert.ok(prior.suspended && prior.merge && !prior.armed);
      const late = mode === 'cancelamento tardio';
      const retry = mode === 'ainda ativo';
      const own = mode === 'merge próprio';
      const sha = 'c'.repeat(40);
      if (mode === 'base B/C') {
        remote.baseSha = 'd'.repeat(40);
        remote.pullResponse = pr => ({ ...pr, base: { ...pr.base, sha: advanced } });
      }
      if (mode === 'emissor trocado' || mode === 'pedido não squash') {
        const change = mode === 'emissor trocado' ? { enabled_by: { id: 303 } } : { merge_method: 'merge' };
        remote.pullResponse = pr => pr.auto_merge ? { ...pr, auto_merge: { ...pr.auto_merge, ...change } } : pr;
      }
      if (mode === 'pedido de outro destino') remote.baseRepo = { full_name: 'other/repo' };
      if (mode === 'sem permissão') remote.secondRepo = repo => ({ ...repo, permissions: { push: false, admin: false } });
      if (late) remote.session.armed = false;
      if (merging) {
        // Mesmo destino da intenção original, salvo o repositório no contraste alheio.
        remote.baseSha = baseSha;
        remote.session.armed = false;
        remote.merged = true;
        remote.mergeSha = sha;
        if (!own) remote.baseRepo = { full_name: 'other/repo' };
      }

      const result = ship ? run() : resume(run);
      if (ship) {
        assert.ok(reads(result.calls, '/pulls/41').length);
        assert.doesNotMatch(result.stdout + result.stderr, /Private fixture|fixture-validator|ship-04b-|proof\.json/i);
      }
      const current = receipt(privateDir);
      assert.equal(current.ref, prefix.intent.ref);
      assert.equal(current.suspended, true);
      assert.equal(current.suspendedAt, prior.suspendedAt);
      assert.equal(current.armed, false);
      assert.deepEqual(writes(result.calls), []);
      assert.deepEqual(merges(result), retry ? [disable] : [], 'tentativas de desarme na retomada');
      const message = result.stdout + result.stderr;
      if (own) {
        assert.equal(current.integrated, sha);
        assert.match(message, /Merge consumado/i);
        return;
      }
      assert.equal(result.status, 1);
      assert.ok(!current.integrated && !current.mergeObserved);
      assert.doesNotMatch(message, /Merge consumado/i);
      if (merging) assert.match(result.stderr, /(?:destino|origem).*divergente/i);
      if (retry) {
        const at = result.calls.indexOf(merges(result)[0]);
        assert.ok(reads(result.calls.slice(at + 1), '/pulls/41').length);
      }
      assert.equal(remote.session.armed, !late && !retry && !merging);
      assert.equal(current.actions.at(-1).confirmed === true, late || retry);
      assert.equal(current.merge, !late && !retry);
    });
  }

  // Dois prefixos Q99.7: agendamento confirmado na volta a pronto ou já no início.
  let readyPrefix;
  function backToReady() {
    const { run, ...state } = scenario(suite, { direct: true });
    const { remote, privateDir } = state;
    if (answered) remote.pullResponse = pr => {
      if (pr.auto_merge) throw Error('Leitura simulada indisponível');
      return pr;
    };
    const first = run();
    assert.equal(first.status, answered ? 1 : 0);
    assert.ok(call(first, 'gh', 'pr', 'merge', url, '--auto'));
    assert.equal(receipt(privateDir).armed, !answered);
    delete remote.pullResponse;

    remote.draft = true;
    remote.ignoreDisable = answered;
    if (!answered) remote.failWithdrawal = 'disable';
    const draft = resume(run);
    refused(draft, 'rascunho');
    assert.deepEqual(merges(draft), [disable]);
    const action = receipt(privateDir).actions.at(-1);
    assert.equal(action.operation, 'disable');
    assert.equal(action.answered, answered);
    assert.ok(!action.confirmed && remote.session.armed);

    remote.draft = remote.ignoreDisable = false;
    delete remote.failWithdrawal;
    const ready = resume(run);
    assert.equal(ready.status, 0, ready.stderr);
    assert.equal(ready.stdout.split('Confirmação pendente. Retome com reconcile.').length, 2);
    assert.equal(ready.stdout.split('Desarme pendente.').length, 2);
    assert.deepEqual(merges(ready), []);
    assert.deepEqual(writes(ready.calls), []);
    assert.deepEqual(latestStates(remote.session), ['success', 'success']);
    const record = receipt(privateDir);
    assert.ok(record.merge && record.armed && !record.suspended && remote.session.armed);
    assert.deepEqual(record.actions.at(-1), action);
    state.direct = true;
    return { state, first };
  }

  for (const foreign of [false, true]) {
    const ship = answered !== foreign;
    const name = foreign ? 'Q120b AC6.3/4/7 · merge alheio' : 'Q120a AC6.3/4/7 · base B/C';
    test(name + ' após volta a pronto · ' + (ship ? 'ship' : 'reconcile') + ' · desarme ' + pendingMode, t => {
      readyPrefix ??= backToReady();
      const { run, remote, privateDir } = forkApproval(t, readyPrefix);
      if (foreign) {
        remote.session.armed = false;
        remote.merged = true;
        remote.mergeSha = 'c'.repeat(40);
        remote.baseRepo = { full_name: 'other/repo' };
      } else {
        remote.baseSha = 'd'.repeat(40);
        remote.pullResponse = pr => ({ ...pr, base: { ...pr.base, sha: advanced } });
      }
      const result = ship ? run() : resume(run);
      const record = receipt(privateDir);
      assert.doesNotMatch(result.stdout + result.stderr, /Merge consumado|Private fixture|fixture-validator|ship-04b-|proof\.json/i);
      assert.deepEqual(merges(result), [], 'nenhum desarme sem prova vigente');
      refused(result, name);
      assert.ok(!record.integrated && !record.mergeObserved);
      assert.equal(record.suspended, true);
      if (!foreign) assert.ok(remote.session.armed && !record.actions.at(-1).confirmed);
    });
  }
}

// Q121: o primeiro desarme nasce depois da entrada, com agendamento já confirmado.
let scheduledPrefix;
function firstDisarm(t, { own = false, answered = true, sha = 'c'.repeat(40), base = advanced } = {}) {
  if (!scheduledPrefix) {
    const { run, ...state } = scenario(suite, { direct: true });
    scheduledPrefix = { state: { ...state, direct: true }, first: run() };
  }
  const { first, run, remote, privateDir } = forkApproval(t, scheduledPrefix);
  assert.equal(first.status, 0, first.stderr);
  const prior = receipt(privateDir);
  assert.ok(prior.armed && prior.merge && !prior.suspended && remote.session.armed);
  assert.ok(!prior.actions.some(a => a.operation === 'disable'));
  remote.draft = true;
  if (own) remote.baseSha = base;
  if (!answered) remote.failWithdrawal = 'disable';
  remote.pullResponse = pr => {
    if (receipt(privateDir).actions.at(-1).operation !== 'disable') return pr;
    return { ...pr, merged: true, state: 'closed', auto_merge: null, merge_commit_sha: sha,
      labels: answered ? [] : null,
      base: own ? pr.base : { ...pr.base, repo: { ...pr.base.repo, full_name: 'other/repo' } } };
  };
  const result = answered ? run() : resume(run);
  const record = receipt(privateDir);
  assert.deepEqual(result.calls.filter(args => args[2] === 'merge'), [['gh', 'pr', 'merge', url, '--disable-auto']]);
  assert.deepEqual(writes(result.calls), []);
  assert.equal(record.actions.at(-1).answered, answered);
  assert.deepEqual(record.target, prior.target);
  if (own && base === baseSha && sha === null) {
    assert.ok(record.suspended && record.mergeObserved && !record.integrated && !record.otherBaseMerge);
  } else {
    assert.ok(!record.integrated && !record.mergeObserved);
  }
  const message = result.stdout + result.stderr;
  assert.doesNotMatch(message, /Private fixture|fixture-validator|ship-04b-|proof\.json/i);
  return { result, message, record, run, remote, privateDir, sha };
}

test('Q121a AC6.3/4/7 · reconcile · primeiro desarme sem resposta, merge alheio e labels ilegíveis', t => {
  const { result, message, record } = firstDisarm(t, { answered: false });
  assert.equal(result.status, 1);
  assert.doesNotMatch(message, /Merge (?:já )?consumado/i);
  assert.ok(!record.otherBaseMerge && !record.actions.at(-1).confirmed);
  assert.equal(record.suspended, true, 'suspender antes de classificar o PR alheio');
  assert.match(message, /(?:destino|origem).*divergente/i);
});

test('Q121a/b AC6.3/4/7 · ship · merge alheio após desarme com resposta e volta a pronto sem renovação', t => {
  const { result, message, record, run, remote, privateDir } = firstDisarm(t);
  assert.equal(result.status, 1);
  assert.ok(!remote.session.armed && !record.otherBaseMerge && !record.actions.at(-1).confirmed);
  delete remote.pullResponse;
  remote.draft = false;
  const ready = run();
  assert.deepEqual({
    anunciou: /Merge (?:já )?consumado/i.test(message),
    suspendeu: record.suspended,
    rearmou: ready.calls.some(args => args.includes('--auto')),
  }, { anunciou: false, suspendeu: true, rearmou: false });
  assert.equal(ready.status, 1);
  assert.equal(receipt(privateDir).suspended, true);
  assert.equal(remote.session.armed, false);
});

test('Q121b AC6.3/4/7 · ship · merge próprio na base avançada do primeiro desarme', t => {
  const { record, sha, message } = firstDisarm(t, { own: true });
  assert.equal(record.suspended, true);
  assert.equal(record.target.baseSha, baseSha);
  assert.equal(record.otherBaseMerge?.integrated, sha, 'registrar o SHA no alvo do desarme');
  assert.deepEqual(record.otherBaseMerge.target, { ...record.target, baseSha: advanced });
  assert.equal(record.otherBaseMerge.eligible, false);
  assert.match(message, /Merge (?:já )?consumado/i);
});

const mergeOrPost = args => args[2] === 'merge' || args.includes('POST');

test('Q122a AC6.3/4/7 · reconcile · merge sem SHA em B impede desarme em C mesmo com histórico divergente', t => {
  const { run, remote, privateDir, record } = firstDisarm(t, { own: true, sha: null });
  assert.equal(record.otherBaseMerge?.mergeObserved, true);
  assert.equal(record.otherBaseMerge.target.baseSha, advanced);
  delete remote.pullResponse;
  remote.draft = false;
  remote.session.armed = true;
  remote.baseSha = 'd'.repeat(40);
  const sha = 'c'.repeat(40);
  remote.events = [{ id: 73, event: 'merged', commit_id: sha }];
  const retry = resume(run);
  assert.deepEqual(retry.calls.filter(mergeOrPost), []);
  assert.equal(retry.status, 1);
  const pending = receipt(privateDir);
  assert.ok(pending.suspended && !pending.integrated && !pending.mergeObserved);
  assert.deepEqual(pending.target, record.target);
  assert.deepEqual(pending.otherBaseMerge, record.otherBaseMerge);

  remote.session.armed = false;
  remote.baseSha = advanced;
  remote.merged = true;
  remote.mergeSha = sha;
  const confirmed = resume(run);
  assert.deepEqual(confirmed.calls.filter(mergeOrPost), []);
  const current = receipt(privateDir);
  assert.deepEqual(current.target, record.target);
  assert.ok(!current.integrated && !current.mergeObserved && current.suspended);
  assert.deepEqual(current.otherBaseMerge, { target: record.otherBaseMerge.target, eligible: false, integrated: sha });
});

test('Q122b AC6.3/4/7 · ship · merge em B impede registrar outro SHA em A para o mesmo PR', t => {
  const { run, remote, privateDir, record, sha } = firstDisarm(t, { own: true });
  assert.equal(record.otherBaseMerge?.integrated, sha);
  delete remote.pullResponse;
  remote.draft = false;
  remote.baseSha = baseSha;
  remote.merged = true;
  remote.mergeSha = 'd'.repeat(40);
  remote.events = [{ id: 73, event: 'merged', commit_id: sha }];
  const retry = run();
  const current = receipt(privateDir);
  assert.equal(current.integrated, undefined, 'não atribuir um segundo SHA ao PR na base aprovada');
  assert.ok(!current.mergeObserved && current.suspended);
  assert.deepEqual(current.target, record.target);
  assert.deepEqual(current.otherBaseMerge, record.otherBaseMerge);
  assert.equal(retry.status, 1);
  assert.deepEqual(retry.calls.filter(mergeOrPost), []);
});

function rootMergeWithoutSha(t) {
  const setup = firstDisarm(t, { own: true, base: baseSha, sha: null });
  const { remote } = setup;
  delete remote.pullResponse;
  remote.draft = false;
  const sha = 'c'.repeat(40);
  remote.events = [{ id: 73, event: 'merged', commit_id: sha }];
  return { ...setup, sha };
}

test('Q123a AC6.3/4/7 · ship · merge sem SHA na raiz impede novo desarme após troca de ponta', t => {
  const { run, remote } = rootMergeWithoutSha(t);
  remote.headSha = 'f'.repeat(40);
  remote.session.armed = true;
  const retry = run();
  assert.deepEqual(retry.calls.filter(mergeOrPost), []);
  assert.equal(retry.status, 1);
  assert.equal(remote.session.armed, true);
});

test('Q123b AC6.3/4/7 · reconcile · raiz recusa SHA D contra evento C e aceita C depois', t => {
  const { run, remote, privateDir, record, sha } = rootMergeWithoutSha(t);
  remote.merged = true;
  remote.mergeSha = 'd'.repeat(40);
  const retry = resume(run);
  assert.deepEqual(retry.calls.filter(mergeOrPost), []);
  const pending = receipt(privateDir);
  assert.equal(pending.integrated, undefined, 'não fixar D contra o evento C');
  assert.ok(pending.mergeObserved && pending.suspended);
  assert.deepEqual(pending.target, record.target);

  remote.mergeSha = sha;
  const confirmed = resume(run);
  assert.deepEqual(confirmed.calls.filter(mergeOrPost), []);
  const current = receipt(privateDir);
  assert.equal(current.integrated, sha);
  assert.ok(!current.mergeObserved && !current.otherBaseMerge);
  assert.deepEqual(current.target, record.target);
});

function renewedAfterDraftMerge(t, known) {
  const { run: initial, first, ...state } = approvedDraft(suite);
  const setup = forkApproval(t, { state: { ...state, direct: true }, first });
  const { run, remote, proof, privateDir } = setup;
  const sha = 'c'.repeat(40);
  const events = [{ id: 73, event: 'merged', commit_id: sha }];
  Object.assign(remote, { merged: true, mergeSha: sha, events });
  if (!known) remote.pullResponse = pr => ({ ...pr, merge_commit_sha: null });
  resume(run);
  delete remote.pullResponse;
  Object.assign(remote, { number: 42, draft: true, merged: false, mergeSha: null, events: [] });
  refused(resume(run, 42), 'outro PR na mesma ponta');
  const previous = receipt(privateDir);
  assert.equal(previous.target.prNumber, 41);
  if (known) assert.equal(previous.integrated, sha);
  else assert.ok(previous.mergeObserved && !previous.integrated);
  proof.proven.prNumber = 42;
  const renewed = publishRenewal(setup, reevaluate(proof, previous, []));
  assert.equal(renewed.status, 0, renewed.stderr);
  const current = receipt(privateDir);
  assert.equal(current.target.prNumber, 42);
  assert.deepEqual(current.previous, previous);
  Object.assign(remote, { number: 41, draft: false, events });
  return { run, remote, privateDir, current, sha };
}

test('Q124a AC6.3/4/7 · ship · merge de 41 anterior à renovação de 42 impede desarme em outra ponta', t => {
  const { run, remote, privateDir, current } = renewedAfterDraftMerge(t, true);
  remote.headSha = 'f'.repeat(40);
  remote.session.armed = true;
  const retry = run();
  assert.deepEqual(retry.calls.filter(mergeOrPost), []);
  assert.equal(retry.status, 1);
  assert.equal(remote.session.armed, true);
  assert.equal(fs.readdirSync(path.join(privateDir, 'policy.json.ship')).filter(f => f.endsWith('.json')).length, 1);
  assert.deepEqual(receipt(privateDir), current);
});

test('Q124b AC6.3/4/7 · reconcile · evento C confirma o SHA de 41 em previous sem alterar 42', t => {
  const { run, remote, privateDir, current, sha } = renewedAfterDraftMerge(t, false);
  remote.merged = true;
  remote.mergeSha = sha;
  const confirmed = resume(run);
  assert.deepEqual(confirmed.calls.filter(mergeOrPost), []);
  const after = receipt(privateDir);
  assert.equal(after.previous.integrated, sha);
  delete current.previous.mergeObserved;
  current.previous.integrated = sha;
  assert.deepEqual(after, current);
});

test('Q125 AC6.3/4/7 · reconcile · confirma só o SHA de 41 com 42 renovado e aberto na mesma ponta', t => {
  const { run, remote, privateDir, current, sha } = renewedAfterDraftMerge(t, false);
  remote.merged = true;
  remote.mergeSha = sha;
  remote.openPulls = [{ number: 42, state: 'open', head: { sha: headSha } }];

  const confirmed = resume(run);
  assert.deepEqual(confirmed.calls.filter(mergeOrPost), []);
  const after = receipt(privateDir);
  assert.equal(after.previous.integrated, sha);
  assert.ok(reads(confirmed.calls, '/issues/41/events').length > 0);
  delete current.previous.mergeObserved;
  current.previous.integrated = sha;
  assert.deepEqual(after, current);
});

test('Q126a AC6.3/4/7 · ship --body-file · divergência só na preparação suspende o agendamento', t => {
  const { run, remote, privateDir } = scenario(t, { existing: true });
  remote.failArmedRead = true;
  const first = run();
  assert.equal(first.status, 1);
  assert.match(first.stderr, /confirmação pendente/i);
  const intent = receipt(privateDir);
  assert.ok(remote.session.armed && intent.merge && !intent.armed && !intent.suspended);

  delete remote.failArmedRead;
  remote.firstBaseRepo = 'other/repo';
  const retry = run();
  const observed = receipt(privateDir);
  assert.ok(reads(retry.calls, '/pulls/41').length);
  delete remote.firstBaseRepo;
  const restored = resume(run);
  const final = receipt(privateDir);
  assert.deepEqual({
    retry: retry.status, suspended: observed.suspended, armed: observed.armed,
    restored: restored.status, stillSuspended: final.suspended, confirmed: final.armed,
  }, { retry: 1, suspended: true, armed: false, restored: 1, stillSuspended: true, confirmed: false });
  assert.ok(Number.isSafeInteger(observed.suspendedAt));
  assert.equal(observed.ref, intent.ref);
  assert.equal(final.ref, intent.ref);
  assert.equal(call(retry, 'gh', 'pr', 'edit'), undefined);
  assert.equal(call(retry, 'git', 'push'), undefined);
  assert.deepEqual(retry.calls.filter(mergeOrPost), []);
  refused(restored, 'retorno sem reavaliação vinculada');
});

for (const approvedA of [true, false]) {
  const origin = approvedA ? 'aprovação em A, sem SHA' : 'recibo mínimo, com SHA';
  test(`Q126b AC6.3/4/7 · reconcile · merge no desarme externo em B encerra ações em C · ${origin}`, t => {
    const setup = approvedA ? approvedDraft(t) : scenario(t, { direct: true });
    const { run, remote, privateDir } = setup;
    const prior = approvedA && receipt(privateDir);
    if (prior) assert.ok(!prior.merge && prior.target.baseSha === baseSha);
    remote.draft = !approvedA;
    remote.baseSha = advanced;
    remote.session.armed = true;
    const sha = 'c'.repeat(40);
    remote.pullResponse = pr => pr.auto_merge ? pr :
      { ...pr, merged: true, state: 'closed', merge_commit_sha: approvedA ? null : sha };
    const first = resume(run);
    assert.deepEqual(first.calls.filter(mergeOrPost), [['gh', 'pr', 'merge', url, '--disable-auto']]);
    assert.match(first.stdout + first.stderr, /Merge (?:já )?consumado/i);
    const record = receipt(privateDir);
    const evidence = approvedA ? record.otherBaseMerge : record;

    delete remote.pullResponse;
    remote.baseSha = 'd'.repeat(40);
    remote.session.armed = true;
    const retry = resume(run);
    assert.deepEqual({
      observed: evidence?.mergeObserved, integrated: evidence?.integrated, effects: retry.calls.filter(mergeOrPost),
    }, { observed: approvedA ? true : undefined, integrated: approvedA ? undefined : sha, effects: [] });
    assert.equal(retry.status, 1);
    assert.equal(record.suspended, true);
    assert.deepEqual(evidence.target, { ...localInput(setup).expected, baseSha: advanced });
    if (approvedA) {
      assert.deepEqual(record.target, prior.target);
      assert.deepEqual(record.proof, prior.proof);
      assert.ok(!record.integrated && !record.mergeObserved);
      assert.equal(evidence.eligible, false);
      remote.session.armed = false;
      Object.assign(remote, { baseSha: advanced, merged: true, mergeSha: sha,
        events: [{ id: 73, event: 'merged', commit_id: sha }] });
      assert.deepEqual(resume(run).calls.filter(mergeOrPost), []);
      assert.deepEqual(receipt(privateDir).otherBaseMerge, { target: evidence.target, eligible: false, integrated: sha });
    } else {
      assert.equal(record.proof.eligible, false);
      assert.equal(receipt(privateDir).integrated, sha);
    }
  });
}

function mergeDuringExternalDisarm({ run, remote, privateDir }, base, sha) {
  Object.assign(remote, { number: 41, draft: true, baseSha: base });
  remote.session.armed = true;
  remote.pullResponse = pr => pr.auto_merge ? pr :
    { ...pr, merged: true, state: 'closed', merge_commit_sha: sha };
  const first = resume(run);
  delete remote.pullResponse;
  assert.deepEqual(first.calls.filter(mergeOrPost), [['gh', 'pr', 'merge', url, '--disable-auto']]);
  assert.match(first.stdout + first.stderr, /Merge (?:já )?consumado/i);
  return receipt(privateDir);
}

test('Q127a AC6.3/4/7 · reconcile · sob aprovação de 42, registrar merge de 41 e não repetir o desarme', t => {
  const setup = scenario(t, { direct: true, productOnly: true });
  const { run, remote, privateDir, proof } = setup;
  remote.draft = true;
  remote.number = proof.proven.prNumber = 42;
  write(privateDir, 'proof.json', proof);
  const approved42 = resume(run, 42);
  assert.equal(approved42.status, 0, approved42.stderr);
  const prior = receipt(privateDir);
  assert.ok(prior.target.prNumber === 42 && prior.proof.eligible && !prior.merge);

  const sha = 'c'.repeat(40);
  const record = mergeDuringExternalDisarm(setup, baseSha, sha);
  remote.session.armed = true;
  remote.events = [{ id: 73, event: 'merged', commit_id: sha }];
  remote.baseSha = advanced;
  const changed = resume(run);
  remote.baseSha = baseSha;
  const restored = resume(run);
  assert.deepEqual({
    merge: record.otherBaseMerge, changed: changed.calls.filter(mergeOrPost), restored: restored.calls.filter(mergeOrPost),
  }, { merge: { target: { ...prior.target, prNumber: 41 }, eligible: false, integrated: sha }, changed: [], restored: [] });
  for (const image of [record, receipt(privateDir)]) {
    assert.ok(image.suspended && !image.integrated && !image.mergeObserved);
    assert.equal(image.ref, prior.ref);
    assert.deepEqual(image.target, prior.target);
    assert.deepEqual(image.proof, prior.proof);
    assert.deepEqual(image.actions.slice(0, prior.actions.length), prior.actions);
    assert.deepEqual(image.otherBaseMerge, record.otherBaseMerge);
  }
});

test('Q127b AC6.3/4/7 · reconcile · desarme de 41 em B permite renovar 42 e confirmar só o SHA de 41', t => {
  const { run: initial, first, ...state } = approvedDraft(suite);
  const setup = forkApproval(t, { state: { ...state, direct: true }, first });
  const { run, remote, privateDir, proof } = setup;
  const record = mergeDuringExternalDisarm(setup, advanced, null);
  assert.equal(record.target.baseSha, baseSha);
  assert.deepEqual(record.otherBaseMerge, { target: { ...record.target, baseSha: advanced }, eligible: false, mergeObserved: true });

  Object.assign(remote, { number: 42, baseSha, events: [] });
  refused(resume(run, 42), '42 sem reavaliação');
  const previous = receipt(privateDir);
  proof.proven.prNumber = 42;
  const fresh = reevaluate(proof, previous, []);
  const renewed = publishRenewal(setup, fresh);
  assert.equal(renewed.status, 0, renewed.stderr);
  const current = receipt(privateDir);
  assert.deepEqual(current.target, fresh.proven);
  assert.ok(current.proof.eligible && !current.suspended && current.ref !== previous.ref);
  assert.deepEqual(current.proof.executions, [...fresh.review.returns, fresh.validation].map(row => row.executionId));
  assert.deepEqual(current.previous, previous);

  const sha = 'c'.repeat(40);
  Object.assign(remote, { number: 41, baseSha: advanced, merged: true, draft: false, mergeSha: sha,
    events: [{ id: 73, event: 'merged', commit_id: sha }],
    openPulls: [{ number: 42, state: 'open', head: { sha: headSha } }] });
  const confirmed = resume(run);
  assert.deepEqual(confirmed.calls.filter(mergeOrPost), []);
  assert.ok(reads(confirmed.calls, '/issues/41/events').length);
  current.previous.otherBaseMerge = { target: record.otherBaseMerge.target, eligible: false, integrated: sha };
  assert.deepEqual(receipt(privateDir), current);
});
