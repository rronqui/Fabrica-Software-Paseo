import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { write } from './ship-run.test.mjs';
import {
  approved, baseSha, component, config, endpoint, headSha, json, latest, next, number, post, prior,
  productProof, pull, receiptFile, reconcile, renewalRecord, repo, repository, review, scenario,
  sha256, source, successes, validation,
} from './f6-version.test.mjs';

test('AC6.3.3 · CLI confirma desarme antes da publicação e da reutilização', t => {
  const s = scenario(t);
  for (const reuse of [false, true]) {
    s.remote.session.armed = true;
    const first = reconcile(s, { flow: 'cli' });
    const disable = first.calls.findIndex(args => args.includes('--disable-auto'));
    assert.ok(disable >= 0);
    assert.equal(first.calls.filter(args => args.includes('--disable-auto')).length, 1);
    assert.equal(first.calls.slice(0, disable).filter(repo).length, 2);
    assert.equal(first.calls.slice(0, disable).filter(pull).length, 2);
    const confirm = first.calls.findIndex((args, i) => i > disable && pull(args));
    assert.ok(confirm > disable && !s.remote.session.armed);
    assert.ok(!first.calls.slice(0, confirm).some(post));
    // O desarme pode encerrar a tentativa e pedir nova reconciliação.
    const result = first.status ? approved(s) : first;
    assert.deepEqual(successes(s), [review, validation]);
    if (reuse) {
      assert.ok(![...first.calls, ...result.calls].some(post));
      assert.ok(result.calls.some(endpoint('/check-runs')));
    }
  }
});

test('AC6.3.3 · desarme sem efeito bloqueia inclusive se rearmado antes do último verde', t => {
  for (const rearmAfterReview of [false, true]) {
    const s = scenario(t);
    Object.assign(s.remote, { ignoreDisable: true, rearmAfterReview });
    s.remote.session.armed = !rearmAfterReview;
    const result = reconcile(s);
    assert.equal(result.status, 1);
    assert.deepEqual(successes(s), rearmAfterReview ? [review] : []);
    const disable = result.calls.findIndex(args => args.includes('--disable-auto'));
    assert.ok(disable >= 0 && result.calls.slice(disable + 1).some(pull));
    assert.equal(s.remote.session.armed, true);
    s.remote.ignoreDisable = false;
    if (reconcile(s).status) approved(s);
    assert.deepEqual(successes(s), [review, validation]);
  }
});

test('AC6.3.3 · desarme pendente bloqueia o avanço mas permite retirar a validação uma só vez', t => {
  const s = scenario(t);
  approved(s);
  s.remote.session.armed = true;
  s.remote.ignoreDisable = true;
  const attempt = () => {
    const { status, calls } = reconcile(s);
    assert.equal(status, 1);
    const disable = calls.findIndex(args => args.includes('--disable-auto'));
    assert.ok(disable >= 0 && calls.slice(disable + 1).some(pull));
    assert.equal(s.remote.session.armed, true);
    assert.deepEqual(successes(s), [review, validation]);
    return calls.filter(post).length;
  };
  assert.equal(attempt(), 0, 'par íntegro não autoriza avanço com pedido armado');
  delete s.proof.material.release.rollback.observedVersion;
  const first = attempt();
  const afterLoss = latest(s);
  const retry = attempt();
  assert.deepEqual(afterLoss, ['success', 'failure']);
  assert.deepEqual(latest(s), afterLoss);
  assert.deepEqual([first, retry], [1, 0]);
});

test('AC6.3.3 · desarme pendente não impede retirar só a revisão já publicada', t => {
  const resume = (armed, loss) => {
    const s = scenario(t);
    Object.assign(s.remote, { rearmAfterReview: true, ignoreDisable: true });
    assert.equal(reconcile(s).status, 1);
    assert.deepEqual(latest(s), ['success', 'pending']);
    assert.equal(s.remote.session.armed, true);
    s.remote.rearmAfterReview = false;
    s.remote.session.armed = armed;
    if (loss === 'pareceres') delete s.proof.review.returns;
    if (loss === 'gerados') s.remote.title = 'chore(main): release ' + prior;

    const attempt = () => {
      const { status, calls } = reconcile(s);
      assert.equal(status, 1);
      const disable = calls.findIndex(args => args.includes('--disable-auto'));
      assert.equal(disable >= 0, armed);
      if (armed) assert.ok(calls.slice(disable + 1).some(pull));
      assert.equal(s.remote.session.armed, armed);
      assert.deepEqual(successes(s), [review]);
      return calls;
    };
    const first = attempt();
    const afterLoss = latest(s);
    const retry = attempt();
    const posts = [first.filter(post).length, retry.filter(post).length];
    assert.deepEqual(latest(s), afterLoss);
    if (posts[0]) assert.ok(first.slice(first.findIndex(post) + 1).some(endpoint('/commits/' + headSha + '/statuses')));
    return { afterLoss, posts };
  };
  const withdrawn = { afterLoss: ['failure', 'pending'], posts: [1, 0] };
  assert.deepEqual(resume(false, 'pareceres'), withdrawn);
  assert.deepEqual(resume(true), { afterLoss: ['success', 'pending'], posts: [0, 0] });
  assert.deepEqual({ review: resume(true, 'pareceres'), common: resume(true, 'gerados') },
    { review: withdrawn, common: withdrawn });
});

test('AC6.3.2–3 · retoma publicação e retirada parciais sem repetir o efeito confirmado', t => {
  const s = scenario(t);
  s.remote.loseResponse = true;
  assert.equal(reconcile(s).status, 1);
  assert.deepEqual(latest(s), ['success', 'pending']);
  s.remote.loseResponse = false;
  assert.equal(approved(s).calls.filter(post).length, 1);
  assert.deepEqual(successes(s), [review, validation]);
  assert.equal(reconcile(s, { unreadable: true }).status, 1);
  assert.deepEqual(latest(s), ['success', 'success']);
  s.remote.failWithdrawal = 'lost';
  delete s.proof.material.release.rollback.observedVersion;
  assert.equal(reconcile(s).status, 1);
  assert.deepEqual(latest(s), ['success', 'failure']);
  delete s.remote.failWithdrawal;
  const retry = reconcile(s);
  assert.equal(retry.status, 1);
  assert.ok(!retry.calls.some(post));
  assert.deepEqual(latest(s), ['success', 'failure']);
});

test('AC6.3.2 · reabertura e perda simultânea do parecer retiram só a revisão na primeira chamada', t => {
  const s = scenario(t);
  approved(s);
  const dir = path.join(s.dir, 'policy.json.ship');
  const file = path.join(dir, fs.readdirSync(dir).find(f => f.endsWith('.json')));
  const { ref } = json(file);
  s.remote.events = [{ id: 71, event: 'closed' }, { id: 72, event: 'reopened' }];
  delete s.proof.review;
  const attempt = () => {
    const { status, calls } = reconcile(s);
    assert.equal(status, 1);
    assert.equal(json(file).suspended, true);
    assert.equal(json(file).ref, ref);
    if (calls.some(post)) {
      assert.ok(calls.slice(calls.findIndex(post) + 1).some(endpoint('/commits/' + headSha + '/statuses')));
      assert.equal(s.remote.session.statuses.find(row => row.context === review).description, ref);
    }
    return { states: latest(s), posts: calls.filter(post).length };
  };
  assert.deepEqual([attempt(), attempt()], [
    { states: ['failure', 'success'], posts: 1 },
    { states: ['failure', 'success'], posts: 0 },
  ]);
});

test('AC6.3.2 · após reabertura só a divergência comprovada do ensaio original retira a validação', t => {
  const s = scenario(t);
  approved(s);
  s.remote.events = [{ id: 71, event: 'closed' }, { id: 72, event: 'reopened' }];
  for (const unreadable of [false, true]) {
    const result = reconcile(s, { unreadable });
    assert.equal(result.status, 1);
    assert.ok(!result.calls.some(post));
    assert.deepEqual(latest(s), ['success', 'success']);
  }
  s.proof.material.release.installation.observedSha256 = sha256('outro-tarball');
  const loss = reconcile(s);
  assert.equal(loss.status, 1);
  assert.deepEqual(latest(s), ['success', 'failure']);
  assert.equal(loss.calls.filter(post).length, 1);
});

test('AC6.3.2 · retomada distingue título inconclusivo de versão textual divergente', t => {
  const resume = title => {
    const s = scenario(t);
    approved(s);
    if (title === undefined) delete s.remote.title;
    else s.remote.title = title;
    const { status, calls } = reconcile(s);
    assert.equal(status, 1);
    return { states: latest(s), writes: calls.filter(post).length };
  };
  assert.deepEqual(resume('chore(main): release ' + prior), { states: ['failure', 'failure'], writes: 2 });
  const preserved = { states: ['success', 'success'], writes: 0 };
  assert.deepEqual([resume(), resume(42)], [preserved, preserved]);
});

function withdrawalIntent(file) {
  const { suspended, suspendedAt, withdrawal } = json(file);
  return { suspended, dated: suspendedAt > 0, withdrawal };
}

const divergentTitle = 'chore(main): release ' + prior;
const divergeOnce = (pr, index) => index === 1 ? { ...pr, title: divergentTitle } : pr;

function checkTitleRecovery(s, published, states, first) {
  const file = receiptFile(s);
  const snapshot = result => ({ status: result.status, posts: result.calls.filter(post).length,
    states: latest(s), published: successes(s), ...withdrawalIntent(file) });
  const refused = snapshot(first);
  delete s.remote.pullResponse;
  delete s.remote.secondRepo;
  const retry = reconcile(s);
  const expected = { status: 1, states, published, suspended: true, dated: true, withdrawal: published };
  assert.deepEqual([refused, snapshot(retry)], [
    { ...expected, posts: published.length }, { ...expected, posts: 0 },
  ]);
  assert.match(first.stderr, /E_QUALITY:mismatch:generated/);
  assert.match(retry.stderr, /comprovar reavaliação/);
}

function resumeWithRestoredTitle(s, published, states) {
  const file = receiptFile(s);
  let beforeConfirmation;
  s.remote.pullResponse = divergeOnce;
  s.remote.secondRepo = repo => {
    beforeConfirmation = withdrawalIntent(file);
    return repo;
  };
  checkTitleRecovery(s, published, states, reconcile(s));
  assert.deepEqual(beforeConfirmation, { suspended: true, dated: true, withdrawal: published });
}

test('Q90.1 AC6.3.2–3/4 · título restaurado na segunda leitura exige retirar o par completo', t => {
  const s = scenario(t);
  approved(s);
  resumeWithRestoredTitle(s, [review, validation], ['failure', 'failure']);
});

function partialApproval(t) {
  const s = scenario(t);
  Object.assign(s.remote, { rearmAfterReview: true, ignoreDisable: true });
  assert.equal(reconcile(s).status, 1);
  assert.deepEqual(latest(s), ['success', 'pending']);
  s.remote.session.armed = false;
  delete s.remote.rearmAfterReview;
  delete s.remote.ignoreDisable;
  return s;
}

test('Q90.1 AC6.3.2–3/4 · título restaurado na segunda leitura exige retirar só a revisão', t => {
  resumeWithRestoredTitle(partialApproval(t), [review], ['failure', 'pending']);
});

// O transporte simulado já está instalado quando chega o primeiro PR.
function interruptInitialProof(s, reconstruction, { persistent = false, respond = divergeOnce } = {}) {
  let interrupted = false, restored = false;
  const read = fs.readFileSync;
  const fail = () => {
    interrupted = true;
    throw Object.assign(Error('Leitura indisponível'), { code: 'EIO' });
  };
  function interrupt() {
    if (reconstruction) {
      const simulated = childProcess.execFileSync;
      childProcess.execFileSync = (command, args, options) => {
        if ((persistent || !interrupted) && command === 'git' && args[0] === 'ls-tree' && args.includes(headSha)) fail();
        return simulated(command, args, options);
      };
    } else {
      fs.readFileSync = (file, ...args) => {
        if (!interrupted && file === s.env.FABRICA_PROOF) fail();
        return read(file, ...args);
      };
    }
    syncBuiltinESMExports();
  }
  s.remote.pullResponse = (pr, index) => {
    if (index === 1) interrupt();
    else restored = true;
    return respond(pr, index);
  };
  try {
    const result = reconcile(s);
    if (persistent) assert.ok(interrupted, 'ponta indisponível até o fim da chamada');
    else assert.ok(interrupted && restored, 'falha pontual e releitura do PR com título restaurado');
    return result;
  } finally {
    // withTransport restaura o simulador de processos.
    fs.readFileSync = read;
    syncBuiltinESMExports();
  }
}

for (const [mode, published, states] of [
  ['proof-complete', [review, validation], ['failure', 'failure']],
  ['proof-partial', [review], ['failure', 'pending']],
]) {
  test('Q91.1 AC6.3.2–3/4 · ' + mode + ' conserva a divergência inicial após falha transitória', t => {
    const partial = mode === 'proof-partial';
    const s = partial ? partialApproval(t) : scenario(t);
    if (!partial) approved(s);
    checkTitleRecovery(s, published, states, interruptInitialProof(s, partial));
  });
}

function unresolved(s, respond = divergeOnce) {
  const before = latest(s);
  const result = interruptInitialProof(s, true, { persistent: true, respond });
  delete s.remote.pullResponse;
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Confirmação pendente\./);
  assert.ok(!(result.stdout + result.stderr).includes(divergentTitle));
  assert.ok(!result.calls.some(remoteEffect));
  assert.deepEqual(latest(s), before);
  assert.deepEqual(json(receiptFile(s)).target, s.proof.proven);
  return result;
}

function checkWithdrawalHistory({ calls, stdout, stderr }) {
  const history = endpoint('/commits/' + headSha + '/statuses');
  const sent = calls.findIndex(post);
  assert.ok(sent > 0 && calls.slice(0, sent).some(args => history(args) && args.includes('--paginate')));
  assert.ok(!(stdout + stderr).includes(divergentTitle));
}

test('Q92.1 AC6.3.2–3/4 · compara o primeiro título após chamadas sem reconstrução da ponta', t => {
  const legitimate = partialApproval(t);
  unresolved(legitimate, pr => pr);
  assert.equal(approved(legitimate).calls.filter(post).length, 1);

  const complete = scenario(t), partial = partialApproval(t);
  approved(complete);
  unresolved(complete);
  let reconfirmationFailed = false;
  partial.remote.secondRepo = () => { reconfirmationFailed = true; return unavailable(); };
  unresolved(partial);
  assert.ok(reconfirmationFailed);
  delete partial.remote.secondRepo;
  unresolved(partial, pr => pr); // O título já voltou, mas a comparação ainda é impossível.

  const pair = reconcile(complete), reviewOnly = reconcile(partial);
  assert.deepEqual([latest(complete), latest(partial)], [['failure', 'failure'], ['failure', 'pending']]);
  for (const result of [pair, reviewOnly]) checkWithdrawalHistory(result);
  checkTitleRecovery(complete, [review, validation], ['failure', 'failure'], pair);
  checkTitleRecovery(partial, [review], ['failure', 'pending'], reviewOnly);
});

for (const [mode, published, states] of [
  ['complete', [review, validation], ['failure', 'failure']],
  ['partial', [review], ['failure', 'pending']],
  ['late', [review, validation], ['failure', 'failure']],
]) {
  test('Q93.1 AC6.3.2–3/4 · ' + mode + ' conserva a divergência após título legítimo ou nulo', t => {
    const s = mode === 'partial' ? partialApproval(t) : scenario(t);
    if (mode !== 'partial') approved(s);
    if (mode === 'late') {
      const attempt = unresolved(s, (pr, index) => ({ ...pr, title: index === 1 ? null : divergentTitle }));
      assert.ok(attempt.calls.filter(pull).length >= 2);
    } else {
      unresolved(s, pr => pr);
      unresolved(s);
    }
    assert.ok(!fs.readFileSync(receiptFile(s), 'utf8').includes(divergentTitle));
    const restored = reconcile(s);
    assert.deepEqual({ status: restored.status, states: latest(s), posts: restored.calls.filter(post).length },
      { status: 1, states, posts: published.length });
    checkWithdrawalHistory(restored);
    checkTitleRecovery(s, published, states, restored);
  });
}

test('Q91.2 AC6.4 · lost-response retira uma vez a revisão confirmada pelo histórico', t => {
  const s = scenario(t);
  s.remote.loseResponse = true;
  assert.equal(reconcile(s).status, 1);
  delete s.remote.loseResponse;
  assert.deepEqual(latest(s), ['success', 'pending']);
  const file = receiptFile(s);
  const success = () => json(file).actions.find(a => a.context === review && a.state === 'success');
  assert.equal(success().answered, false);
  assert.ok(!success().confirmed);
  const { statuses } = s.remote.session;
  const id = statuses.find(row => row.context === review).id;
  const pending = statuses.find(row => row.context === validation).id;
  let beforeConfirmation;
  s.remote.pullResponse = divergeOnce;
  s.remote.secondRepo = () => {
    beforeConfirmation = withdrawalIntent(file);
    return unavailable();
  };
  const first = reconcile(s);
  const refused = withdrawalIntent(file);
  assert.equal(first.status, 1);
  assert.match(first.stderr, /E_QUALITY:mismatch:generated/);
  assert.match(first.stderr, /Confirmação pendente\./);
  assert.ok(!first.calls.some(post));
  assert.deepEqual(latest(s), ['success', 'pending']);
  delete s.remote.pullResponse;
  delete s.remote.secondRepo;
  const restored = reconcile(s);
  const after = latest(s);
  const intent = { suspended: true, dated: true, withdrawal: [review] };
  assert.deepEqual(statuses.filter(row => row.context === validation).map(row => [row.id, row.state]),
    [[pending, 'pending']]);
  assert.deepEqual({ beforeConfirmation, refused, after, posts: restored.calls.filter(post).length },
    { beforeConfirmation: intent, refused: intent, after: ['failure', 'pending'], posts: 1 });
  assert.match(first.stderr, /Retirada pendente\./);
  const history = endpoint('/commits/' + headSha + '/statuses');
  const sent = restored.calls.findIndex(post);
  assert.ok(restored.calls.slice(0, sent).some(args => history(args) && args.includes('--paginate')));
  assert.ok(restored.calls.slice(sent + 1).some(history));
  assert.equal(success().confirmed, true);
  assert.equal(success().id, id);
  const failure = json(file).actions.findLast(a => a.context === review);
  assert.deepEqual([failure.state, failure.confirmed, failure.id], ['failure', true, statuses[0].id]);
  assert.doesNotMatch(restored.stderr, /Retirada pendente/);
  const retry = reconcile(s);
  assert.deepEqual([restored.status, retry.status, retry.calls.filter(post).length], [1, 1, 0]);
  assert.equal(json(file).suspended, true);
  assert.deepEqual(latest(s), after);
  assert.deepEqual(successes(s), [review]);
});

function mergeAtSeven(t, run = reconcile) {
  return observeMerge(t, 7, 'c'.repeat(40), run);
}

function mergeFromRead(s, read, mergeSha) {
  let reads = 0;
  // A lista de abertos ainda inclui o PR, impedindo confirmar o merge.
  s.remote.pullResponse = pr => ++reads < read ? pr :
    { ...pr, state: 'closed', merged: true, merge_commit_sha: mergeSha };
}

function observeMerge(t, read, mergeSha, run = reconcile) {
  const s = scenario(t);
  mergeFromRead(s, read, mergeSha);
  const attempt = (execute = reconcile) => {
    const { status, stderr, calls } = execute(s);
    const { integrated, suspended } = json(receiptFile(s));
    return { status, stderr, integrated, suspended, states: latest(s), calls };
  };
  const { calls, ...first } = attempt(run);
  let pulls = 0;
  const observed = calls.findIndex(args => pull(args) && ++pulls === read);
  assert.ok(observed >= 0);
  return { s, mergeSha, first, attempt, after: calls.slice(observed + 1) };
}

const remoteEffect = args => post(args) || args.some(arg => ['POST', 'PUT', 'PATCH', 'DELETE', '--disable-auto'].includes(arg));

test('Q90.2 AC6.3/4 · merge na leitura 7 suspende já antes do sucesso de validação', t => {
  const { s, mergeSha, first, attempt, after } = mergeAtSeven(t);
  const { calls: resumed, ...retry } = attempt();
  assert.deepEqual([...after, ...resumed].filter(remoteEffect), []);
  assert.deepEqual(successes(s), [review]);
  const pending = { status: 1, stderr: 'Merge consumado. Confirmação pendente. lista de PRs divergente',
    integrated: mergeSha, suspended: true, states: ['success', 'pending'] };
  assert.deepEqual({ first, retry }, { first: pending, retry: pending });
});

const mergePending = /^Merge consumado\. Confirmação pendente\. \S/;
for (const mode of ['merged-armed', 'merged-loss']) {
  test('Q91.3 AC6.3/4 · ' + mode + ' só consulta o PR aberto após merge registrado', t => {
    const { s, mergeSha, first, attempt, after } = mergeAtSeven(t);
    const pending = { status: 1, integrated: mergeSha, suspended: true, states: ['success', 'pending'] };
    assert.deepEqual(first, { ...pending, stderr: 'Merge consumado. Confirmação pendente. lista de PRs divergente' });
    delete s.remote.pullResponse;
    if (mode === 'merged-armed') s.remote.session.armed = true;
    else s.remote.title = divergentTitle;
    const { calls, stderr, ...retry } = attempt();
    assert.ok(calls.some(pull));
    const effects = [...after, ...calls].filter(remoteEffect);
    assert.deepEqual(effects.map(args => args.includes('--disable-auto') ? 'desarme' : 'escrita de status'), []);
    assert.deepEqual(retry, pending);
    assert.match(stderr, mergePending);
    assert.deepEqual(successes(s), [review]);
    if (mode === 'merged-armed') assert.equal(s.remote.session.armed, true);
  });
}

test('Q92.2 AC6.3/4/7 · merge sem SHA impede desarme e admite confirmação posterior só por leitura', t => {
  function resume({ s, first: { stderr: initialWarning, ...first }, after, attempt }, states) {
    const pending = { status: 1, integrated: null, suspended: true, states };
    assert.match(initialWarning, mergePending);
    assert.deepEqual({ ...first, integrated: first.integrated ?? null }, pending);
    assert.ok(!after.some(remoteEffect));
    delete s.remote.pullResponse;
    s.remote.session.armed = true;
    const { calls, stderr, ...retry } = attempt();
    assert.ok(calls.some(pull));
    assert.deepEqual({ ...retry, integrated: retry.integrated ?? null }, pending);
    const armed = s.remote.session.armed;

    // O mesmo PR volta fechado, agora com evento, squash e CI coerentes.
    const mergeSha = 'c'.repeat(40);
    const commit = sha => ({ sha, tree: { sha: 'd'.repeat(40) }, parents: [{ sha: baseSha }] });
    s.remote.session.armed = false;
    Object.assign(s.remote, { merged: true, mergeSha, mergeQuality: 'success',
      events: [{ id: 73, event: 'merged', commit_id: mergeSha }],
      commits: { [headSha]: commit(headSha), [mergeSha]: commit(mergeSha) } });
    const confirmed = reconcile(s);
    const receipt = json(receiptFile(s));
    assert.ok(!confirmed.calls.some(remoteEffect));
    assert.equal(receipt.integrated, mergeSha);
    assert.deepEqual(receipt.target, s.proof.proven);
    assert.deepEqual(latest(s), states);
    if (states[1] === 'pending') {
      assert.equal(confirmed.status, 1);
      assert.match(confirmed.stderr, mergePending);
      assert.equal(receipt.suspended, true);
    } else {
      assert.equal(confirmed.status, 0);
      assert.equal(confirmed.stdout, 'Integração e CI final confirmados.');
      assert.ok(confirmed.calls.some(endpoint('/commits/' + mergeSha + '/check-runs')));
      assert.equal(receipt.suspended, false);
    }
    return { armed, warning: mergePending.test(stderr),
      effects: calls.filter(remoteEffect).map(args => args.includes('--disable-auto') ? 'desarme' : 'escrita') };
  }
  const untouched = { armed: true, warning: true, effects: [] };
  assert.deepEqual({
    nulo: resume(observeMerge(t, 7, null), ['success', 'pending']),
    ausente: resume(observeMerge(t, 10, undefined, interruptSuspension), ['success', 'success']),
  }, { nulo: untouched, ausente: untouched });
});

for (const [mode, read, mergeSha] of [['none', 2, null], ['minimal', 3, undefined]]) {
  test('Q93.2 AC6.3/4/7 · ' + mode + ' impede novo desarme após merge sem decisão na leitura ' + read, t => {
    const s = scenario(t);
    s.remote.session.armed = mode === 'minimal';
    mergeFromRead(s, read, mergeSha);
    const first = reconcile(s);
    assert.equal(first.status, 1);
    assert.match(first.stderr, mergePending);
    const trace = first.calls.filter(args => pull(args) || remoteEffect(args))
      .map(args => pull(args) ? 'PR' : args.includes('--disable-auto') ? 'desarme' : 'escrita');
    const expected = mode === 'minimal' ? ['PR', 'PR', 'desarme', 'PR'] : ['PR', 'PR'];
    assert.deepEqual(trace.slice(0, expected.length), expected);
    assert.ok(trace.slice(expected.length).every(op => op === 'PR'));

    // A falta do primeiro recibo também deve permitir observar os efeitos da retomada.
    const dir = s.env.FABRICA_POLICY + '.ship';
    const snapshot = () => fs.readdirSync(dir).filter(name => name.endsWith('.json')).map(name => {
      const { target, suspended, proof, integrated } = json(path.join(dir, name));
      return { target, suspended, eligible: proof?.eligible, integrated: integrated ?? null };
    });
    const initial = snapshot();
    delete s.remote.pullResponse;
    s.remote.session.armed = true;
    const retry = reconcile(s);
    assert.ok(retry.calls.some(pull));
    assert.deepEqual({ status: retry.status, armed: s.remote.session.armed, warning: mergePending.test(retry.stderr),
      effects: retry.calls.filter(remoteEffect).map(args => args.includes('--disable-auto') ? 'desarme' : 'escrita') },
    { status: 1, armed: true, warning: true, effects: [] });
    const pending = [{ target: s.proof.proven, suspended: true, eligible: false, integrated: null }];
    assert.deepEqual([initial, snapshot()], [pending, pending]);
    assert.deepEqual(successes(s), []);
  });
}

test('Q91.4 AC6.4/7 · merge-EIO recupera SHA e suspensão na primeira chamada', t => {
  const { s, mergeSha, first: { stderr, ...first }, after } = mergeAtSeven(t, interruptSuspension);
  assert.match(stderr, mergePending);
  assert.deepEqual(after.filter(remoteEffect), []);
  assert.deepEqual(successes(s), [review]);
  assert.deepEqual(first, { status: 1, integrated: mergeSha, suspended: true,
    states: ['success', 'pending'] });
});

test('AC6.3.1–3 · versão armada exige componente confirmado na base atual inclusive em erro', t => {
  function attempt(s, updatedConfig) {
    if (updatedConfig !== undefined) {
      approved(s);
      // A nova base invalida o recibo e leva a retomada ao tratamento de erro.
      s.remote.baseSha = 'c'.repeat(40);
      s.trees[s.remote.baseSha] = { ...s.trees[baseSha], [config]: updatedConfig };
    }
    s.remote.session.armed = true;
    const { status, calls } = reconcile(s);
    assert.equal(status, 1);
    assert.ok(calls.some(pull));
    return { disabled: calls.some(args => args.includes('--disable-auto')),
      armed: s.remote.session.armed, posts: calls.filter(post).length };
  }
  const changed = json(config);
  changed.packages['.'].component = 'other';
  const untouched = { disabled: false, armed: true, posts: 0 };
  assert.deepEqual({
    branch: attempt(scenario(t, { branch: source('main', 'other') })),
    componente: attempt(scenario(t), JSON.stringify(changed)),
    inconclusivo: attempt(scenario(t), '{'),
  }, { branch: untouched, componente: untouched, inconclusivo: untouched });
});

const unavailable = () => { throw Error('Segunda leitura indisponível'); };
for (const [name, overrides, resume, flow = 'reconcile'] of [
  ['origem externa', { sourceRepo: { id: 91, full_name: 'other/fork' } }],
  ['ID da origem divergente', { sourceRepo: { id: 91 } }],
  ['nome da origem divergente na retomada', { sourceRepo: { full_name: 'other/fork' } }, true],
  ['ID da base divergente', { baseRepo: { id: 91 } }],
  ['nome da base divergente na retomada', { baseRepo: { full_name: 'other/fork' } }, true],
  ['permissão perdida na segunda consulta', { secondRepo: r => ({ ...r, permissions: { push: false, admin: false } }) }],
  ['proteção indisponível na segunda consulta', { secondRepo: unavailable }],
  ['segunda leitura do PR indisponível', { secondPull: unavailable }],
  ['outro PR na segunda leitura', { secondPull: pr => ({ ...pr, number: number + 1 }) }],
  ['ponta alterada na segunda leitura pelo ship', {
    secondPull: pr => ({ ...pr, head: { ...pr.head, sha: 'c'.repeat(40) } }),
  }, false, 'ship'],
]) {
  const target = flow === 'ship' ? 'produto armado' : 'versão armada';
  test('AC6.3.2–3 · ' + target + ' sem desarme ou status com ' + name, t => {
    const s = scenario(t, { common: flow === 'ship' });
    if (flow === 'ship') productProof(s);
    if (resume) approved(s);
    Object.assign(s.remote, overrides);
    s.remote.session.armed = true;
    const { status, calls } = reconcile(s, { flow });
    assert.equal(status, 1);
    assert.ok(calls.some(pull));
    assert.deepEqual(calls.filter(post), []);
    assert.equal(calls.some(args => args.includes('--disable-auto')), false, name);
    assert.equal(s.remote.session.armed, true);
    if (overrides.secondRepo || overrides.secondPull) {
      assert.equal(calls.slice(calls.findIndex(pull) + 1).filter(repo).length, 1);
      assert.equal(calls.filter(pull).length, overrides.secondPull ? 2 : 1);
    }
  });
}

test('AC6.3.2 · título inconclusivo desde a primeira leitura permite desarme apenas no escopo autorizado', t => {
  const resume = (title, { outside = false, lostReview = false } = {}) => {
    const control = scenario(t);
    approved(control);
    const s = outside ? scenario(t, { branch: source('dev', component) }) : control;
    if (outside) {
      s.remote.session = control.remote.session;
      s.remote.baseRef = 'dev';
    }
    s.remote.session.armed = true;
    if (lostReview) delete s.proof.review.returns;
    if (title === undefined) delete s.remote.title;
    else s.remote.title = title;
    const { status, calls, stderr } = reconcile(s);
    assert.equal(status, 1);
    if (outside && typeof title === 'string') assert.match(stderr, /pedido armado fora do escopo/);
    const disable = calls.findIndex(args => args.includes('--disable-auto'));
    return { attempted: disable >= 0, reread: disable >= 0 && calls.slice(disable + 1).some(pull),
      armed: s.remote.session.armed, states: latest(s), posts: calls.filter(post).length };
  };
  const preserved = { states: ['success', 'success'], posts: 0 };
  for (const title of ['chore(dev): release ' + next, undefined]) {
    assert.deepEqual(resume(title, { outside: true }), { attempted: false, reread: false, armed: true, ...preserved });
  }
  const confirmed = { attempted: true, reread: true, armed: false, ...preserved };
  // A fixture omite valores falsos antes de serializar o PR. Enviar null explícito no JSON.
  assert.deepEqual({
    missing: resume(), explicitNull: resume({ toJSON: () => null }), numeric: resume(42),
    lostReview: resume(undefined, { lostReview: true }),
  }, {
    missing: confirmed, explicitNull: confirmed, numeric: confirmed,
    lostReview: { ...confirmed, states: ['failure', 'success'], posts: 1 },
  });
});

test('AC6.3.2–3 · reabertura exige novos pareceres e ensaio da nova geração', t => {
  const s = scenario(t);
  approved(s);
  s.remote.events = [{ id: 71, event: 'closed' }, { id: 72, event: 'reopened' }];
  assert.equal(reconcile(s).status, 1);
  const { proof } = s;
  const record = renewalRecord(proof, json(receiptFile(s)), [71, 72]);
  write(s.dir, 'proof.json.renewal.json', record);
  const stale = reconcile(s);
  assert.equal(stale.status, 1);
  assert.ok(!stale.calls.some(post), 'divergência na renovação não comprova perda original');
  proof.material.release.executionId = record.validation.executionId;
  approved(s);
  assert.deepEqual(successes(s), [review, validation, review, validation]);
});

// Decisão externa do coordenador (§14.2). Nenhuma autorização entra em FABRICA_PROOF.
test('AC6.3.4 · só libera a ponta manual após autorização vigente e nova conferência', t => {
  const decision = { responsible: 'owner', repository, number, headSha, version: next, expires: 2 };
  for (const change of [{ quality: 'failure' }, { moveBase: 'c'.repeat(40) }, {}]) {
    const s = scenario(t);
    approved(s);
    const authorizedHead = read => {
      const { approval, now } = read();
      if (approval?.responsible !== 'owner' || approval.revoked || !(approval.expires > now) || approval.repository !== repository ||
        approval.number !== number || approval.headSha !== headSha || approval.version !== next) return null;
      return approval.headSha;
    };
    const authorize = read => {
      if (!authorizedHead(read)) return null;
      const { calls, status } = reconcile(s);
      assert.ok(!calls.some(post), 'não republicar o par');
      if (status) return null;
      const quality = calls.findIndex(endpoint('/check-runs'));
      assert.ok(quality >= 0 && calls.slice(quality + 1).some(pull), 'reler o PR depois do CI');
      for (const route of ['/statuses', '/rules/branches/main', '/check-runs']) {
        assert.ok(calls.filter(endpoint(route)).length >= 2, 'reconferir ' + route);
      }
      assert.deepEqual(latest(s), ['success', 'success']);
      assert.ok(!s.remote.session.armed);
      return authorizedHead(read);
    };
    for (const invalid of [null, { revoked: true }, { responsible: 'other' }, { repository: 'other/repo' }, { number: 20 },
      { headSha: baseSha }, { version: prior }, { expires: 1 }]) {
      assert.equal(authorize(() => ({ approval: invalid && { ...decision, ...invalid }, now: 1 })), null);
    }
    Object.assign(s.remote, change);
    assert.equal(authorize(() => ({ approval: decision, now: 1 })), change.quality || change.moveBase ? null : headSha);
    if (change.moveBase) assert.equal(s.remote.session.changedBase, change.moveBase);
    if (change.quality || change.moveBase) continue;

    const run = s.run;
    const duringReconcile = revoke => {
      let approval = decision, now = 1;
      s.run = () => {
        const result = run();
        assert.equal(result.status, 0, result.stderr);
        if (revoke) approval = { ...decision, revoked: true };
        else now = decision.expires;
        return result;
      };
      const released = authorize(() => ({ approval, now }));
      assert.ok(approval.revoked || now === decision.expires);
      return released;
    };
    assert.deepEqual([duringReconcile(false), duringReconcile(true)], [null, null]);
  }
});

function interruptSuspension(s) {
  const rename = fs.renameSync;
  let interrupted = false;
  fs.renameSync = (from, to) => {
    if (!interrupted && path.dirname(to) === path.join(s.dir, 'policy.json.ship') &&
        to.endsWith('.json') && json(from).suspended) {
      interrupted = true;
      throw Object.assign(Error('Falha pontual na suspensão'), { code: 'EIO' });
    }
    return rename(from, to);
  };
  try {
    syncBuiltinESMExports();
    const first = reconcile(s);
    assert.ok(interrupted, 'EIO antes da primeira substituição da suspensão');
    return first;
  } finally {
    fs.renameSync = rename;
    syncBuiltinESMExports();
  }
}

for (const [window, read, published, states, cause] of [
  ['antes do sucesso de validação', 7, [review], ['failure', 'pending'], /PR de versão alterado ou desarme pendente\./],
  ['na conferência final', 10, [review, validation], ['failure', 'failure'], /origem ou versão divergente\./],
]) {
  test('Q85.1 AC6.3.2–3/4 · título divergente ' + window + ' exige retirada e renovação', t => {
    const s = scenario(t);
    let before;
    s.remote.pullResponse = (pr, index) => {
      if (index < read) return pr;
      before ??= successes(s);
      return { ...pr, title: 'chore(main): release ' + prior };
    };
    const first = reconcile(s);
    assert.deepEqual(before, published);
    const file = receiptFile(s);
    const snapshot = result => {
      const { suspended, suspendedAt } = json(file);
      return { status: result.status, states: latest(s), successes: successes(s), suspended, dated: suspendedAt > 0 };
    };
    const refused = snapshot(first);
    delete s.remote.pullResponse;
    const restored = reconcile(s);
    const expected = { status: 1, states, successes: published, suspended: true, dated: true };
    assert.deepEqual({ refused, restored: snapshot(restored), posts: restored.calls.filter(post).length },
      { refused: expected, restored: expected, posts: 0 });
  });

  function interruptedWithdrawal(t, { eio = false, rearm = true } = {}) {
    const s = scenario(t);
    const intent = () => withdrawalIntent(receiptFile(s));
    let atProtection;
    s.remote.pullResponse = (pr, index) => {
      if (index < read) return pr;
      if (index > read) return { ...pr, title: 'chore(main): release ' + prior };
      s.remote.session.armed = rearm;
      s.remote.protection = {
        get summary() {
          atProtection ??= intent();
          if (!eio) throw Error('Proteção indisponível');
          return undefined;
        },
      };
      return { ...pr, title: 'chore(main): release ' + prior,
        auto_merge: rearm ? { enabled_by: { id: 202 }, merge_method: 'squash' } : null };
    };
    const first = eio ? interruptSuspension(s) : reconcile(s);
    assert.equal(first.status, 1);
    assert.ok(atProtection);
    let reads = 0;
    const changed = first.calls.findIndex(args => pull(args) && ++reads === read);
    assert.ok(changed >= 0);
    const after = first.calls.slice(changed + 1);
    if (eio) {
      assert.ok(!after.some(post));
      assert.equal(after.filter(args => args.includes('--disable-auto')).length, 1);
      assert.ok(after.slice(after.findIndex(args => args.includes('--disable-auto')) + 1).some(pull));
      assert.equal(s.remote.session.armed, false);
    } else {
      assert.ok(!after.some(args => post(args) || args.includes('--disable-auto')));
      assert.equal(s.remote.session.armed, rearm);
    }
    assert.deepEqual(successes(s), published);
    assert.deepEqual(latest(s), states.map(state => state === 'failure' ? 'success' : state));
    const refused = intent();

    delete s.remote.pullResponse;
    delete s.remote.protection;
    s.remote.session.armed = false;
    const restored = reconcile(s);
    const expected = { suspended: true, dated: true, withdrawal: published };
    assert.deepEqual({ atProtection, refused, resumed: intent(), status: restored.status,
      states: latest(s), posts: restored.calls.filter(post).length, successes: successes(s) },
    { atProtection: expected, refused: expected, resumed: expected, status: 1,
      states, posts: published.length, successes: published });
    assert.doesNotMatch(restored.stderr, /Retirada pendente/);
    assert.doesNotMatch(restored.stderr, /Confirmação pendente/);
    const failures = json(receiptFile(s)).actions.filter(action => action.state === 'failure');
    assert.deepEqual(failures.map(action => [action.context, action.confirmed]),
      published.map(context => [context, true]));
    assert.match(first.stderr, /Retirada pendente\./);
    assert.match(first.stderr, cause);
    assert.match(first.stderr, /Confirmação pendente/);
    for (const message of [cause, 'Retirada pendente.', 'Confirmação pendente.']) {
      assert.equal(first.stderr.split(message).length - 1, 1, String(message));
    }
  }

  test('Q87.1 AC6.3.2–3/4 · proteção ilegível após título divergente ' + window, t => interruptedWithdrawal(t));
  test('Q88.1 AC6.3.2–3/4 · EIO na suspensão após título divergente ' + window, t => interruptedWithdrawal(t, { eio: true }));
  test('Q89.1 AC6.3.2–3/4 · proteção ilegível sem rearme após título divergente ' + window,
    t => interruptedWithdrawal(t, { rearm: false }));
}
