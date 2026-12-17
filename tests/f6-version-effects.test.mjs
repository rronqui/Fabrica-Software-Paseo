import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { failReceiptOnce } from './f6-publication.test.mjs';
import {
  approved, baseSha, endpoint, headSha, json, latest, number, post, prior, pull, receiptFile,
  reconcile, review, scenario, sha256, validation,
} from './f6-version.test.mjs';
import { branchA, cli } from './ship-run.test.mjs';

const pending = /Merge consumado\. Confirmação pendente\./;
const divergent = 'chore(main): release ' + prior;
const withoutSha = pr => ({ ...pr, state: 'closed', merged: true, merge_commit_sha: null });
const disable = args => args.includes('--disable-auto');
const effect = args => post(args) || args.some(arg =>
  ['POST', 'PUT', 'PATCH', 'DELETE', '--disable-auto', '--auto'].includes(arg));

test('Q94.1 AC6.3/4 · outro PR de produto na mesma ponta não toca a versão terminal', t => {
  const s = scenario(t);
  s.remote.pullResponse = withoutSha;
  const first = reconcile(s);
  assert.equal(first.status, 1);
  assert.match(first.stderr, pending);
  assert.ok(!first.calls.some(effect));
  const file = receiptFile(s), before = readFileSync(file);
  const receipt = json(file);
  assert.deepEqual(receipt.target, s.proof.proven);
  assert.equal(receipt.suspended, true);
  assert.equal(receipt.proof.eligible, false);

  // O transporte da CLI permite trocar também o número solicitado, mantendo a ponta e o recibo.
  const { host, repository } = s.proof.proven;
  const product = number + 1;
  const { session, rules, previous, defaultBranch } = s.remote;
  session.armed = true;
  const result = cli(s.proof.material.root, ['reconcile', `https://${host}/${repository}/pull/${product}`],
    { number: product, branch: branchA, trees: s.trees, remote: { session, rules, previous, defaultBranch } }, s.env);
  assert.equal(result.status, 1);
  assert.ok(result.calls.some(endpoint('/pulls/' + product)));
  assert.deepEqual({ armed: session.armed, effects: result.calls.filter(effect).length,
    intact: before.equals(readFileSync(file)) }, { armed: true, effects: 0, intact: true });
});

test('Q94.1 AC6.3/4 · merge em B sem SHA bloqueia B após reinício e preserva a aprovação de A', t => {
  const s = scenario(t);
  approved(s);
  const file = receiptFile(s), original = json(file);
  const baseB = 'e'.repeat(40);
  s.trees[baseB] = s.trees[baseSha];
  s.remote.baseSha = baseB;
  s.remote.pullResponse = withoutSha;
  const merge = reconcile(s);
  const observed = json(file);
  delete s.remote.pullResponse;
  s.remote.session.armed = true;
  const retry = reconcile(s, { flow: 'cli' });
  const resumed = json(file);
  assert.ok(retry.calls.some(pull));
  for (const [result, receipt] of [[merge, observed], [retry, resumed]]) {
    assert.equal(result.status, 1);
    for (const key of ['target', 'ref', 'proof', 'generation']) assert.deepEqual(receipt[key], original[key]);
    assert.ok(!receipt.integrated && !receipt.mergeObserved, 'não atribuir o merge a A');
  }
  assert.deepEqual(latest(s), ['success', 'success']);
  // A extensão privada não fixa o nome do campo que conserva o destino B.
  const recordedB = receipt => JSON.stringify(receipt).includes(baseB);
  assert.deepEqual({ recordedB: recordedB(observed), suspended: observed.suspended,
    armed: s.remote.session.armed, effects: [...merge.calls, ...retry.calls].filter(effect).length },
  { recordedB: true, suspended: true, armed: true, effects: 0 });
  assert.ok(recordedB(resumed));
  assert.equal(resumed.suspended, true);
  assert.match(merge.stderr, pending);
  assert.match(retry.stderr, pending);
});

for (const armed of [false, true]) {
  const when = armed ? 'após desarme' : 'durante retirada de validação';
  test('Q94.2 AC6.3/4 · divergência só ' + when + ' retira ambos os sucessos na mesma chamada', t => {
    const s = scenario(t);
    approved(s);
    s.remote.session.armed = armed;
    if (!armed) s.proof.material.release.installation.observedSha256 = sha256('outro-tarball');
    s.remote.pullResponse = (pr, index) => index === 3 ? { ...pr, title: divergent } : pr;
    const { status, stderr, calls } = reconcile(s);
    const receipt = json(receiptFile(s));
    assert.equal(status, 1);
    assert.equal(receipt.suspended, true);
    assert.deepEqual(receipt.withdrawal.toSorted(), [review, validation]);
    assert.match(stderr, /E_QUALITY:mismatch:generated/);
    assert.match(stderr, armed ? /Pedido anterior desarmado/ : /E_QUALITY:mismatch:release/);
    assert.equal(calls.filter(disable).length, Number(armed));
    assert.equal(s.remote.session.armed, false);
    const thirdRead = calls.filter(pull)[2];
    assert.ok(thirdRead);
    const before = calls.slice(0, calls.indexOf(thirdRead));
    assert.equal(before.some(disable), armed);
    assert.ok(!before.some(post));
    assert.deepEqual(latest(s), ['failure', 'failure']);
    assert.equal(calls.filter(post).length, 2);
    assert.deepEqual(s.remote.session.statuses.slice(0, 2).map(row => row.description), [receipt.ref, receipt.ref]);
    assert.doesNotMatch(stderr, /Retirada pendente\./);

    const history = endpoint('/commits/' + headSha + '/statuses');
    const checks = [endpoint('/rules/branches/main'), endpoint('user'), pull, endpoint('/pulls'),
      endpoint('/issues/' + number + '/events'), history];
    let start = 0;
    for (const [index, args] of calls.entries()) {
      if (post(args)) {
        const reads = calls.slice(start, index);
        assert.ok(checks.every(check => reads.some(check)), 'reconfirmar destino, autoridade e histórico por retirada');
        assert.ok(calls.slice(index + 1).some(history));
      }
      if (effect(args)) start = index + 1;
    }
    delete s.remote.pullResponse;
    const retry = reconcile(s);
    assert.equal(retry.status, 1);
    assert.ok(!retry.calls.some(effect));
  });
}

test('Q94.3 §14.3 · merge com título divergente preserva a causa e os dois avisos sem efeitos', t => {
  const s = scenario(t);
  approved(s);
  const mergeSha = 'c'.repeat(40);
  const commit = sha => ({ sha, tree: { sha: 'd'.repeat(40) }, parents: [{ sha: baseSha }] });
  Object.assign(s.remote, { merged: true, mergeSha, mergeQuality: 'success', title: divergent,
    events: [{ id: 73, event: 'merged', commit_id: mergeSha }],
    commits: { [headSha]: commit(headSha), [mergeSha]: commit(mergeSha) } });
  const { status, calls, stderr } = reconcile(s);
  const receipt = json(receiptFile(s));
  assert.equal(status, 1);
  assert.equal(receipt.integrated, mergeSha);
  assert.equal(receipt.suspended, true);
  assert.deepEqual(latest(s), ['success', 'success']);
  assert.ok(!calls.some(effect));
  assert.match(stderr, pending);
  assert.match(stderr, /E_QUALITY:mismatch:generated/);
  assert.match(stderr, /Sem prova vigente\. Suspender entrega\./);
});

const count = (text, message) => text.split(message).length - 1;
const disarmed = 'Pedido anterior desarmado, reconciliar antes de publicar';
const confirmations = receipt => receipt.actions.filter(a => a.operation === 'disable').map(a => a.confirmed === true);

function ignoredDisarm(t) {
  const s = scenario(t);
  const { remote } = s;
  remote.rearmAfterReview = true;
  remote.ignoreDisable = true;
  const first = reconcile(s);
  assert.equal(first.status, 1);
  assert.match(first.stderr, /Desarme pendente\./);
  assert.deepEqual(latest(s), ['success', 'pending']);
  assert.equal(remote.session.armed, true);
  const file = receiptFile(s);
  assert.deepEqual(confirmations(json(file)), [false]);
  const attempts = first.calls.filter(disable);
  assert.equal(attempts.length, 1);
  delete remote.rearmAfterReview;
  delete remote.ignoreDisable;
  return { s, file, attempts };
}

for (const [outcome, afterReplace] of [['sucesso', null], ['EIO antes da substituição', false],
  ['EIO depois da substituição', true]]) {
  test('Q100.1 AC6.4/7 · confirmação do novo desarme com pedido ainda ativo · ' + outcome, t => {
    const { s, file, attempts } = ignoredDisarm(t);
    const fault = afterReplace === null ? null : failReceiptOnce(t, s.dir, (next, prior) =>
      confirmations(prior)[1] === false && confirmations(next)[1] === true, undefined, afterReplace);
    const { status, stdout, stderr, calls } = reconcile(s);
    assert.equal(status, 1);
    assert.equal(stdout, '');
    assert.deepEqual(calls.filter(effect), attempts);
    assert.ok(calls.slice(calls.findIndex(disable) + 1).some(pull));
    assert.equal(s.remote.session.armed, false);
    assert.deepEqual(latest(s), ['success', 'pending']);
    const receipt = json(file);
    assert.deepEqual(receipt.target, s.proof.proven);
    assert.deepEqual(confirmations(receipt), [false, afterReplace !== false]);
    if (!fault) {
      assert.equal(count(stderr, disarmed), 1);
      assert.doesNotMatch(stderr, /Desarme pendente\.|Leitura inconclusiva/i);
      return;
    }
    assert.equal(fault.count, 1);
    assert.deepEqual(receipt, afterReplace ? fault.next : fault.prior);
    assert.doesNotMatch(stderr, /EIO|Falha pontual ao salvar o recibo/);
    assert.deepEqual({
      persistence: /gravação|gravar|persistência|persistir|salvar|escrita/i.test(stderr),
      inconclusive: /Leitura inconclusiva/i.test(stderr),
      pending: count(stderr, 'Desarme pendente.'),
    }, { persistence: true, inconclusive: false, pending: afterReplace ? 0 : 1 }, stderr);
  });
}

for (const afterReplace of [false, true]) {
  test('Q99.6 AC6.4/7 · falha ao salvar confirmação do desarme ' +
    (afterReplace ? 'depois' : 'antes') + ' da substituição na retomada', t => {
    const { s, file } = ignoredDisarm(t);
    s.remote.session.armed = false;
    const fault = failReceiptOnce(t, s.dir, (next, prior) =>
      confirmations(prior)[0] === false && confirmations(next)[0] === true, undefined, afterReplace);
    const { status, stdout, stderr, calls } = reconcile(s);
    assert.equal(fault.count, 1);
    assert.equal(status, 1);
    assert.equal(stdout, '');
    assert.deepEqual(calls.filter(effect), []);
    assert.deepEqual(latest(s), ['success', 'pending']);
    assert.deepEqual(json(file), afterReplace ? fault.next : fault.prior);
    assert.deepEqual(confirmations(json(file)), [afterReplace]);
    assert.equal(count(stderr, 'Desarme pendente.'), afterReplace ? 0 : 1);
    assert.doesNotMatch(stderr, /EIO|Falha pontual ao salvar o recibo/);
    assert.deepEqual({
      persistence: /gravação|gravar|persistência|persistir|salvar|escrita/i.test(stderr),
      inconclusive: /Leitura inconclusiva/i.test(stderr),
    }, { persistence: true, inconclusive: false }, stderr);
  });
}

for (const when of ['antes', 'depois']) {
  test('Q95.1 §14.3 · EIO ' + when + ' de substituir a suspensão adia as duas retiradas até a retomada', t => {
    const s = scenario(t);
    approved(s);
    const file = receiptFile(s), original = json(file);
    for (const row of s.proof.review.returns) row.executionId += '-new';
    const v = s.proof.validation;
    v.executionId = v.current.executionId = s.proof.material.release.executionId = 'new-validator';
    s.remote.session.armed = true;
    s.remote.pullResponse = (pr, index) => index === 3 ? { ...pr, title: divergent } : pr;
    const fault = failReceiptOnce(t, s.dir, (next, prior) => next.suspended && !prior.suspended,
      undefined, when === 'depois');
    const first = reconcile(s);
    const receipt = json(file);
    assert.equal(fault.count, 1);
    assert.equal(first.status, 1);
    assert.equal(receipt.ref, original.ref);
    assert.deepEqual(receipt.target, original.target);
    assert.equal(receipt.suspended, true);
    assert.ok(receipt.suspendedAt > 0);
    assert.equal(receipt.suspendedAt, fault.next.suspendedAt);
    assert.deepEqual(receipt.withdrawal.toSorted(), [review, validation]);
    assert.equal(first.calls.filter(disable).length, 1);
    assert.equal(first.calls.slice(0, first.calls.findIndex(disable)).filter(pull).length, 2);
    assert.equal(s.remote.session.armed, false);
    assert.deepEqual(confirmations(receipt), [true]);
    assert.doesNotMatch(first.stderr, /Desarme pendente\./);
    for (const message of ['E_QUALITY:mismatch:renewal', 'E_QUALITY:mismatch:generated', disarmed]) {
      assert.equal(count(first.stderr, message), 1, message);
    }

    const states = latest(s);
    delete s.remote.pullResponse;
    const resumed = reconcile(s);
    assert.equal(resumed.status, 1);
    assert.deepEqual({ posts: first.calls.filter(post).length, states,
      pending: count(first.stderr, 'Retirada pendente.'), resumedPosts: resumed.calls.filter(post).length },
    { posts: 0, states: ['success', 'success'], pending: 1, resumedPosts: 2 });
    assert.ok(!resumed.calls.some(disable));
    assert.doesNotMatch(resumed.stderr, /Retirada pendente\./);
    const history = endpoint('/commits/' + headSha + '/statuses');
    let start = 0;
    for (const [index, args] of resumed.calls.entries()) {
      if (!post(args)) continue;
      assert.ok(resumed.calls.slice(start, index).some(history), 'reconciliar o histórico antes de cada retirada');
      start = index + 1;
    }
    assert.deepEqual(latest(s), ['failure', 'failure']);
    assert.deepEqual(s.remote.session.statuses.slice(0, 2).map(row => row.description), [original.ref, original.ref]);
    const failures = json(file).actions.filter(a => a.state === 'failure');
    assert.equal(failures.length, 2);
    assert.deepEqual(failures.filter(a => a.confirmed).map(a => a.context).sort(), [review, validation]);
    const retry = reconcile(s);
    assert.equal(retry.status, 1);
    assert.ok(!retry.calls.some(effect));
  });
}

test('Q95.2 §14.3 · desarme só confirmado nas retiradas atualiza a mesma ação e o aviso antes da saída', t => {
  for (const delayed of [false, true]) {
    const s = scenario(t);
    approved(s);
    s.remote.session.armed = true;
    s.remote.ignoreDisable = true;
    const armed = [];
    s.remote.pullResponse = (pr, index) => {
      armed.push(pr.auto_merge !== null);
      if (index !== 3) return pr;
      // A terceira resposta ainda traz o pedido. Só as próximas leituras podem confirmar o desarme.
      if (delayed) s.remote.session.armed = false;
      return { ...pr, title: divergent };
    };
    const { status, calls, stderr } = reconcile(s);
    const receipt = json(receiptFile(s));
    assert.equal(status, 1);
    assert.deepEqual(armed.slice(0, 5), [true, true, true, !delayed, !delayed]);
    assert.equal(calls.filter(disable).length, 1);
    assert.equal(calls.slice(0, calls.findIndex(disable)).filter(pull).length, 2);
    assert.equal(calls.filter(post).length, 2);
    assert.deepEqual(latest(s), ['failure', 'failure']);
    assert.equal(receipt.suspended, true);
    assert.deepEqual(receipt.withdrawal.toSorted(), [review, validation]);
    assert.equal(count(stderr, 'E_QUALITY:mismatch:generated'), 1);
    assert.doesNotMatch(stderr, /Retirada pendente\./);
    assert.deepEqual({ confirmed: confirmations(receipt), disarmed: count(stderr, disarmed),
      pending: count(stderr, 'Desarme pendente.') },
    { confirmed: [delayed], disarmed: Number(delayed), pending: Number(!delayed) });
    if (delayed) {
      delete s.remote.pullResponse;
      const retry = reconcile(s);
      assert.equal(retry.status, 1);
      assert.ok(!retry.calls.some(effect));
    }
  }
});

const disarmOutcome = (receipt, stderr) => ({
  confirmed: confirmations(receipt), disarmed: count(stderr, disarmed), pending: count(stderr, 'Desarme pendente.'),
});
const pullAndEffects = calls => calls.filter(args => pull(args) || effect(args)).map(args =>
  pull(args) ? 'PR' : disable(args) ? 'disable' : post(args) ? 'POST' : 'outro efeito');

test('Q96.1 §14.3 · outra ponta não confirma o desarme nem reabre a confirmação da quarta leitura', t => {
  const rearmed = /novo pedido (?:de [^.!?]*? )?ativo|pedido (?:de [^.!?]*? )?novamente ativo/gi;
  for (const rejectedAt of [4, 5]) {
    const s = scenario(t);
    approved(s);
    const file = receiptFile(s), original = json(file);
    s.remote.session.armed = true;
    s.remote.ignoreDisable = true;
    let armed;
    s.remote.pullResponse = (pr, index) => {
      if (index === 3) {
        armed = pr.auto_merge;
        s.remote.session.armed = false;
        return { ...pr, title: divergent };
      }
      // Na quarta, o nulo só vale na ponta original. Na quinta, a outra ponta está armada.
      if (index === rejectedAt) return { ...pr, head: { ...pr.head, sha: 'e'.repeat(40) },
        auto_merge: index === 4 ? null : armed };
      return pr;
    };
    const { status, calls, stderr } = reconcile(s);
    const receipt = json(file);
    assert.equal(status, 1);
    assert.ok(armed);
    assert.equal(receipt.ref, original.ref);
    assert.deepEqual(receipt.target, original.target);
    assert.equal(receipt.suspended, true);
    assert.deepEqual(receipt.withdrawal.toSorted(), [review, validation]);
    for (const message of ['E_QUALITY:mismatch:generated', 'destino ou origem do PR divergente', 'Retirada pendente.']) {
      assert.equal(count(stderr, message), 1, message);
    }
    const confirmed = rejectedAt === 5;
    const trace = pullAndEffects(calls);
    assert.deepEqual(trace, ['PR', 'PR', 'disable', 'PR', 'PR', ...(confirmed ? ['POST', 'PR'] : [])]);
    assert.deepEqual(latest(s), [confirmed ? 'failure' : 'success', 'success']);
    assert.deepEqual(disarmOutcome(receipt, stderr),
      { confirmed: [confirmed], disarmed: Number(confirmed), pending: Number(!confirmed) });
    assert.doesNotMatch(stderr, rearmed);
  }

  // Q97.1 · A quinta leitura válida precede o resultado da segunda retirada.
  const notices = {};
  for (const mode of ['ausente', 'sempre ativo', 'rearmado', 'rearmado com falha no POST']) {
    const s = scenario(t);
    approved(s);
    const file = receiptFile(s), original = json(file);
    const continuous = mode === 'sempre ativo', failPost = mode === 'rearmado com falha no POST';
    s.remote.session.armed = true;
    s.remote.ignoreDisable = true;
    const reads = [];
    let beforeFifth;
    s.remote.pullResponse = (pr, index) => {
      reads.push([pr.head.sha, !!pr.auto_merge]);
      if (index === 3) {
        s.remote.session.armed = continuous;
        return { ...pr, title: divergent };
      }
      if (index === 5) {
        beforeFifth = confirmations(json(file));
        if (failPost) s.remote.failWithdrawal = 'status';
      }
      return pr;
    };
    s.remote.postResponse = (row, index) => {
      if (index === 1 && mode.startsWith('rearmado')) s.remote.session.armed = true;
      return row;
    };
    const { status, calls, stderr } = reconcile(s);
    const receipt = json(file);
    assert.equal(status, 1);
    assert.deepEqual(reads, [true, true, true, continuous, mode !== 'ausente'].map(active => [headSha, active]));
    assert.deepEqual(beforeFifth, [!continuous]);
    assert.deepEqual(pullAndEffects(calls), ['PR', 'PR', 'disable', 'PR', 'PR', 'POST', 'PR', 'POST']);
    assert.deepEqual(latest(s), ['failure', failPost ? 'success' : 'failure']);
    assert.equal(receipt.ref, original.ref);
    assert.deepEqual(receipt.target, original.target);
    assert.equal(receipt.suspended, true);
    assert.deepEqual(receipt.withdrawal.toSorted(), [review, validation]);
    assert.deepEqual(disarmOutcome(receipt, stderr),
      { confirmed: [!continuous], disarmed: Number(!continuous), pending: Number(continuous) });
    assert.equal(count(stderr, 'E_QUALITY:mismatch:generated'), 1);
    assert.equal(count(stderr, 'Retirada pendente.'), Number(failPost));
    assert.equal(count(stderr, 'Confirmação pendente.'), Number(failPost));
    assert.doesNotMatch(stderr, /destino ou origem do PR divergente/);
    notices[mode] = stderr.match(rearmed)?.length ?? 0;
  }
  assert.deepEqual(notices, { ausente: 0, 'sempre ativo': 0, rearmado: 1, 'rearmado com falha no POST': 1 });
});

function renewed(t) {
  const s = scenario(t);
  approved(s);
  for (const row of s.proof.review.returns) row.executionId += '-new';
  const v = s.proof.validation;
  v.executionId = v.current.executionId = s.proof.material.release.executionId = 'new-validator';
  s.remote.session.armed = true;
  return s;
}

const confirmingDisarm = (next, prior) =>
  confirmations(prior)[0] === false && confirmations(next)[0] === true;

test('Q101.1 AC6.4/7 · dois EIO antes de confirmar o desarme suspenso preservam causa e pendência', t => {
  const s = renewed(t);
  const file = receiptFile(s), original = json(file);
  s.remote.pullResponse = (pr, index) => index === 3 ? { ...pr, title: divergent } : pr;
  let retry;
  const first = failReceiptOnce(t, s.dir, confirmingDisarm, () => {
    retry = failReceiptOnce(t, s.dir, confirmingDisarm);
  });
  const { status, stdout, stderr, calls } = reconcile(s);
  assert.equal(first.count, 1);
  assert.equal(retry?.count, 1);
  assert.equal(status, 1);
  assert.equal(stdout, '');
  assert.deepEqual(pullAndEffects(calls), ['PR', 'PR', 'disable', 'PR']);
  assert.equal(s.remote.session.armed, false);
  assert.deepEqual(latest(s), ['success', 'success']);
  const receipt = json(file);
  assert.deepEqual(receipt, first.prior);
  assert.equal(receipt.ref, original.ref);
  assert.deepEqual(receipt.target, original.target);
  assert.equal(receipt.suspended, true);
  assert.deepEqual(receipt.withdrawal.toSorted(), [review, validation]);
  assert.deepEqual(confirmations(receipt), [false]);
  assert.match(stderr, /E_QUALITY:mismatch:generated/);
  assert.match(stderr, /Retirada pendente\./);
  assert.doesNotMatch(stderr, /EIO|Falha pontual|Leitura inconclusiva|recuperad/i);
  assert.deepEqual({
    escrita: count(stderr, 'Falha ao gravar o recibo.'),
    pendência: count(stderr, 'Desarme pendente.'),
  }, { escrita: 1, pendência: 1 });
});

for (const when of ['antes', 'depois']) {
  test('Q96.2 §14.3 · EIO ' + when + ' de ampliar intenções preserva o desarme e adia só as retiradas', t => {
    const failExpansion = (s, onFailure) => failReceiptOnce(t, s.dir, (next, prior) =>
      prior.suspended && !prior.withdrawal?.length && next.withdrawal?.length === 2, onFailure, when === 'depois');
    // Q98.1–2 · Exercitar a mesma interrupção e retomada para cada origem da falha.
    const writeWarning = 'Falha de gravação local recuperada.';
    function recovered({ expand, confirmAt }) {
      const s = renewed(t);
      const file = receiptFile(s), original = json(file);
      const reads = [];
      s.remote.pullResponse = (pr, index) => {
        reads.push([pr.head.sha, pr.auto_merge === null]);
        return index === 3 ? { ...pr, title: divergent } : pr;
      };
      // Na falha dupla, instalar a segunda injeção só após restaurar renameSync.
      let confirmation;
      function failConfirmation() {
        confirmation = failReceiptOnce(t, s.dir, confirmingDisarm, undefined, confirmAt === 'depois');
        return confirmation;
      }
      const fault = expand ? failExpansion(s, confirmAt && failConfirmation) : failConfirmation();
      const first = reconcile(s);
      const receipt = json(file);
      assert.equal(fault.count, 1);
      if (confirmAt) {
        assert.equal(confirmation?.count, 1);
        assert.deepEqual(confirmation.prior.withdrawal.toSorted(), [review, validation]);
        assert.deepEqual(receipt, confirmation.next);
      }
      assert.deepEqual(reads.slice(0, 3), [[headSha, false], [headSha, false], [headSha, true]]);
      assert.deepEqual(pullAndEffects(first.calls), ['PR', 'PR', 'disable', 'PR']);
      assert.equal(first.status, 1);
      assert.equal(first.calls.filter(disable).length, 1);
      assert.ok(!first.calls.some(post));
      assert.deepEqual(latest(s), ['success', 'success']);
      assert.equal(receipt.ref, original.ref);
      assert.deepEqual(receipt.target, original.target);
      assert.equal(receipt.suspended, true);
      assert.ok(fault.prior.suspendedAt > 0);
      assert.equal(receipt.suspendedAt, fault.prior.suspendedAt);
      assert.deepEqual(receipt.withdrawal.toSorted(), [review, validation]);
      for (const message of ['E_QUALITY:mismatch:renewal', 'E_QUALITY:mismatch:generated', 'Retirada pendente.']) {
        assert.equal(count(first.stderr, message), 1, message);
      }

      delete s.remote.pullResponse;
      const resumed = reconcile(s);
      assert.equal(resumed.status, 1);
      assert.equal(count(resumed.stderr, writeWarning), 0);
      assert.ok(!resumed.calls.some(disable));
      assert.doesNotMatch(resumed.stderr, /Retirada pendente\./);
      const history = endpoint('/commits/' + headSha + '/statuses');
      let start = 0;
      for (const [index, args] of resumed.calls.entries()) {
        if (!post(args)) continue;
        assert.ok(resumed.calls.slice(start, index).some(history), 'reconciliar antes de cada retirada');
        start = index + 1;
      }
      assert.equal(resumed.calls.filter(post).length, 2);
      assert.deepEqual(latest(s), ['failure', 'failure']);
      assert.deepEqual(s.remote.session.statuses.slice(0, 2).map(row => row.description), [original.ref, original.ref]);
      assert.ok(!reconcile(s).calls.some(effect));
      assert.deepEqual(disarmOutcome(receipt, first.stderr), { confirmed: [true], disarmed: 1, pending: 0 });
      return causes(first.stderr, original.ref);
    }

    // Q97.2 · O mesmo EIO pode ocorrer na leitura, na gravação ou nas duas operações.
    function causes(stderr, ref) {
      assert.doesNotMatch(stderr, /\bEIO\b|Falha pontual|Private fixture|policy\.json|\.ship\b|ship-04d-|\.mjs:\d+/i);
      assert.ok(!stderr.includes(ref) && !stderr.includes(divergent));
      assert.doesNotMatch(stderr, /Desarme pendente\.|não recuperad|sem recuperação/i);
      assert.equal(count(stderr, 'Confirmação pendente.'), 1);
      const writes = stderr.match(/gravação|gravar|escrita/gi)?.length ?? 0;
      assert.equal(count(stderr, writeWarning), writes);
      return {
        leitura: count(stderr, 'Leitura inconclusiva na entrega.'),
        gravação: writes,
        recuperada: /falh|erro/i.test(stderr) && /local|recibo|intenç/i.test(stderr) && /recupera/i.test(stderr),
      };
    }
    const observed = { gravação: recovered({ expand: true }) };
    for (const withWriteFault of [false, true]) {
      const other = renewed(t);
      // Suspender e confirmar primeiro. Na chamada seguinte o título diverge
      // já na primeira leitura e a releitura após ampliar as intenções falha.
      const suspended = reconcile(other);
      assert.equal(suspended.status, 1);
      assert.equal(count(suspended.stderr, writeWarning), 0);
      const path = receiptFile(other);
      assert.deepEqual(confirmations(json(path)), [true]);
      const writeFault = withWriteFault && failExpansion(other);
      let readFailures = 0;
      other.remote.pullResponse = (pr, index) => {
        if (index === 1) return { ...pr, title: divergent };
        readFailures++;
        throw Object.assign(new Error('Private fixture'), { code: 'EIO' });
      };
      const failed = reconcile(other);
      assert.equal(failed.status, 1);
      assert.equal(readFailures, 1);
      if (withWriteFault) assert.equal(writeFault.count, 1);
      assert.deepEqual(pullAndEffects(failed.calls), ['PR', 'PR']);
      assert.deepEqual(latest(other), ['success', 'success']);
      const saved = json(path);
      assert.equal(saved.suspended, true);
      assert.deepEqual(saved.withdrawal.toSorted(), [review, validation]);
      assert.deepEqual(confirmations(saved), [true]);
      assert.equal(count(failed.stderr, 'E_QUALITY:mismatch:generated'), 1);
      assert.equal(count(failed.stderr, 'Retirada pendente.'), 1);
      observed[withWriteFault ? 'ambas' : 'leitura'] = causes(failed.stderr, saved.ref);
      delete other.remote.pullResponse;
      const retry = reconcile(other);
      assert.equal(retry.status, 1);
      assert.equal(retry.calls.filter(post).length, 2);
      assert.ok(!retry.calls.some(disable));
      assert.deepEqual(latest(other), ['failure', 'failure']);
    }
    assert.deepEqual(observed, {
      gravação: { leitura: 0, gravação: 1, recuperada: true },
      leitura: { leitura: 1, gravação: 0, recuperada: false },
      ambas: { leitura: 1, gravação: 1, recuperada: true },
    });

    // Q98.1 · Comparar todas as gravações após as leituras válidas, inclusive nos momentos mistos.
    const expected = () => ({ leitura: 0, gravação: 1, recuperada: true });
    const both = 'ampliação ' + when + ', confirmação ';
    assert.deepEqual({
      confirmação: recovered({ confirmAt: when }),
      [both + 'antes']: recovered({ expand: true, confirmAt: 'antes' }),
      [both + 'depois']: recovered({ expand: true, confirmAt: 'depois' }),
    }, { confirmação: expected(), [both + 'antes']: expected(), [both + 'depois']: expected() });
  });
}
