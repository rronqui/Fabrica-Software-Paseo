import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { renameSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { test } from 'node:test';
import { prove } from '../core/proof.mjs';
import { assertion, green, phase, propose, reviewAndValidate, sharedGreen, sliceId, spec } from './v011-integration.test.mjs';
import { view } from '../core/factory-wave.mjs';
import { inventory } from '../core/store.mjs';
import { disposable, worktreeBatch } from './v011-compat.test.mjs';
import { put } from './v011-config.test.mjs';
import { coordinator, reader } from './v013-conducao.test.mjs';

test('Origem divergente em worktree impede recomendar avanço automático mesmo com resposta perdida', t => {
  const history = ['advance', 'recover'].map(mode => {
    const c = coordinator(t, mode, 2);
    const { f, invoke, run, binding } = c;
    f.mock.panel = { runId: f.runId };
    f.env.PATH = [f.env.PATH, process.env.PATH].join(delimiter);
    f.config.autonomy = mode;
    disposable(f);
    f.begin();
    worktreeBatch(f, 'RED', ['filtro', 'ordem']);
    c.pin();

    const before = reader(f).read();
    const { routing, trees, baseline, current } = before.value;
    const candidate = trees.find(tree => tree.id === 'global');
    assert.deepEqual([routing.autonomy, routing.parallelism.workspace], [mode, 'worktree']);
    assert.ok(candidate && candidate.cwd !== f.root);
    assert.equal(view(before).nextAction, 'wave next');
    const starts = f.starts();
    assert.equal(starts.length, 2);

    // Só a origem muda depois do aceite RED. A candidata ainda permite wave next.
    assert.equal(inventory(f.root).digest, baseline.digest);
    put(join(f.root, 'divergencia-privada.mjs'), 'export const externo = true;\n');
    assert.notEqual(inventory(f.root).digest, baseline.digest);
    assert.equal(inventory(candidate.cwd).digest, current.digest);

    const { result, commands, writes } = invoke(run('resume'), binding, 'lost');
    const { status, reason, owner, nextAction, generation } = result.body.result;
    assert.deepEqual([result.code, result.body.error, status, reason, owner, nextAction, generation],
      [1, 'WORKTREE_BASE_MISMATCH', 'blocked', 'WORKTREE_BASE_MISMATCH', 'coordinator', 'resume', before.version], mode);
    assert.deepEqual(reader(f).read(), before, mode);
    assert.equal(inventory(candidate.cwd).digest, current.digest, mode);
    assert.deepEqual(f.starts(), starts, mode);
    assert.deepEqual(commands, ['show', 'ticket'], mode);
    return writes;
  });

  // O painel simulado registra a escrita antes de perder a resposta nos dois modos.
  const lines = history.flat();
  assert.doesNotMatch(lines.join('\n'), /wave next|avan[cç]|promov|promote|autorizar promo|divergencia-privada/i);
  for (const line of lines) {
    assert.match(line, /coord/i);
    assert.match(line, /reconcili|resolver.*(?:conflito|diverg)/i);
    assert.match(line, /retom|resume/i);
  }
});

for (const mode of ['advance', 'recover']) {
  test('Vínculo Git ausente na candidata global impede antecipar a revisão em ' + mode, t => {
    const c = coordinator(t, mode, 2);
    const { f, invoke, run, binding } = c;
    f.mock.panel = { runId: f.runId };
    f.env.PATH = [f.env.PATH, process.env.PATH].join(delimiter);
    f.config.autonomy = mode;
    disposable(f);
    f.begin();
    for (const ids of [['filtro', 'ordem'], ['resumo']]) {
      worktreeBatch(f, 'RED', ids);
      worktreeBatch(f, 'GREEN', ids);
    }
    c.pin();
    const before = reader(f).read();
    const { trees, baseline, current, phase } = before.value;
    const candidate = trees.find(tree => tree.id === 'global');
    const starts = f.starts();
    assert.equal(phase, 'review');
    assert.equal(view(before).nextAction, 'wave next');
    const metadata = join(candidate.cwd, '.git');
    const held = join(f.dir, 'vinculo');
    renameSync(metadata, held);
    try {
      assert.equal(inventory(f.root).digest, baseline.digest);
      assert.equal(inventory(candidate.cwd).digest, current.digest);
      const { result, commands, writes } = invoke(run('resume'), binding, 'lost');
      const { status, reason, owner, nextAction, generation } = result.body.result;
      assert.deepEqual([result.code, result.body.error, status, reason, owner, nextAction, generation],
        [1, 'WORKTREE_BASE_MISMATCH', 'blocked', 'WORKTREE_BASE_MISMATCH', 'coordinator', 'resume', before.version]);
      assert.deepEqual(reader(f).read(), before);
      assert.deepEqual(f.starts(), starts);
      assert.deepEqual(commands, ['show', 'ticket']);
      assert.equal(writes.length, 1);
      assert.doesNotMatch(writes[0], /wave next|avan[cç]|promov|promote/i);
      assert.match(writes[0], /reconcili|resolver.*(?:conflito|diverg)/i);
      assert.match(writes[0], /retom|resume/i);
    } finally {
      renameSync(held, metadata);
    }
  });
}

for (const [mode, reply] of [
  ['advance', 'lost'], ['recover', 'lost'], ['manual', 'ok'], ['manual', 'lost'], ['manual', 'race']
]) {
  test('Vínculo ausente na fatia impede anunciar GREEN antes do despacho em ' + mode + ' / ' + reply, t => {
    const c = coordinator(t, mode, 2);
    const { f, invoke, run, binding } = c;
    f.mock.panel = { runId: f.runId };
    f.env.PATH = [f.env.PATH, process.env.PATH].join(delimiter);
    f.config.autonomy = mode;
    disposable(f);
    f.begin();
    worktreeBatch(f, 'RED', ['filtro', 'ordem']);
    c.pin();
    const before = reader(f).read();
    const { trees, baseline, current } = before.value;
    const slice = trees.find(tree => tree.id === 'filtro');
    const metadata = join(slice.cwd, '.git');
    const held = join(f.dir, 'vinculo-fatia');
    const starts = f.starts();
    assert.equal(view(before).nextAction, 'wave next');
    renameSync(metadata, held);
    try {
      assert.equal(inventory(f.root).digest, baseline.digest);
      assert.equal(inventory(trees.find(tree => tree.id === 'global').cwd).digest, current.digest);
      assert.equal(inventory(slice.cwd).digest, slice.current.digest);
      const manual = mode === 'manual';
      const { result, commands, writes } = invoke(manual ? c.wave('next') : run('resume'), binding, reply);
      const after = reader(f).read();
      const { status, reason, generation, remaining } = result.body.result;
      assert.deepEqual(f.starts(), starts);
      assert.equal(remaining, view(before).remaining);
      if (manual) {
        assert.deepEqual([result.code, result.body.status, result.body.error, generation],
          [1, 'blocked', 'WORKTREE_BASE_MISMATCH', before.version + 1]);
        assert.equal(result.body.result.nextAction, 'wave next');
        if (reply === 'race') {
          assert.equal(after.version, generation + 1);
          assert.deepEqual(commands, ['show']);
          assert.deepEqual(writes, []);
          return;
        }
      } else {
        assert.deepEqual([result.code, status, reason], [1, 'blocked', 'WORKTREE_BASE_MISMATCH']);
      }
      assert.equal(generation, after.version);
      assert.deepEqual(commands, ['show', 'ticket']);
      assert.equal(writes.length, 1);
      assert.doesNotMatch(writes[0], /wave next|avan[cç]|promov|promote/i);
      assert.match(writes[0], /bloqueio.*coordena.*reconcili.*retom/i);
      if (manual) {
        // Laudo local inalterado, mesmo com o painel ativo e a árvore ainda sem vínculo.
        const resumed = invoke(run('resume'));
        const again = invoke(c.wave('next'), binding, reply);
        assert.deepEqual(resumed.result, invoke(run('resume'), null).result);
        assert.deepEqual(again.result, result);
        assert.deepEqual(reader(f).read(), after);
        assert.deepEqual(f.starts(), starts);
        assert.deepEqual({ resume: resumed.writes, next: again.writes }, { resume: writes, next: writes });
        if (reply === 'ok') {
          const race = invoke(c.wave('next'), binding, 'race');
          assert.deepEqual(race.result, result);
          assert.deepEqual(race.commands, ['show']);
          assert.deepEqual(race.writes, []);
          assert.equal(reader(f).read().version, generation + 1);
        }
      }
    } finally {
      renameSync(held, metadata);
    }
    if (mode === 'manual') {
      const restored = invoke(run('resume'));
      assert.match(restored.writes[0], /avan[cç]ar .*wave next/i);
      assert.deepEqual(f.starts(), starts);
    }
  });
}

for (const target of ['origem', 'fatia']) {
  test('Retomada manual respeita o inventário divergente da ' + target, t => {
    const c = coordinator(t, 'manual', 2);
    const { f, invoke, run, binding } = c;
    f.mock.panel = { runId: f.runId };
    f.env.PATH = [f.env.PATH, process.env.PATH].join(delimiter);
    f.config.autonomy = 'manual';
    disposable(f);
    f.begin();
    worktreeBatch(f, 'RED', ['filtro', 'ordem']);
    c.pin();
    const before = reader(f).read();
    const starts = f.starts();
    const slice = before.value.trees.find(tree => tree.id === 'filtro');
    const extra = join(target === 'origem' ? f.root : slice.cwd, 'divergencia-privada.mjs');
    put(extra, 'export const externo = true;\n');
    const first = invoke(c.wave('next'));
    const saved = reader(f).read();
    assert.equal(first.result.body.error, 'WORKTREE_BASE_MISMATCH');
    assert.equal(saved.version, before.version + (target === 'origem' ? 0 : 1));
    assert.equal(view(saved).remaining, view(before).remaining);
    assert.match(first.writes[0], /bloqueio.*reconcili.*retom/i);
    const resumed = invoke(run('resume'), binding, 'lost');
    if (target === 'fatia') {
      const wave = invoke(c.wave('resume'), binding, 'lost');
      assert.equal(wave.result.code, 0);
      assert.deepEqual(wave.writes, first.writes);
    }
    const retry = invoke(c.wave('next'));
    assert.deepEqual(resumed.result, invoke(run('resume'), null).result);
    assert.deepEqual(retry.result, first.result);
    assert.deepEqual(reader(f).read(), saved);
    assert.deepEqual(retry.writes, first.writes);
    assert.deepEqual(resumed.writes, first.writes);
    const race = invoke(run('resume'), binding, 'race');
    assert.deepEqual(race.commands, ['show']);
    assert.deepEqual(race.writes, []);
    assert.equal(reader(f).read().version, saved.version + 1);
    renameSync(extra, join(f.dir, 'removido.mjs'));
    const restored = invoke(run('resume'));
    assert.match(restored.writes[0], /avan[cç]ar .*wave next/i);
    assert.deepEqual(f.starts(), starts);
  });
}

for (const key of ['RED', 'GREEN', 'draft']) {
  test('Saída coletada antes de processar a onda em ' + key, t => {
    const c = coordinator(t, 'manual', 2);
    const { f, invoke, run, binding } = c;
    f.mock.panel = { runId: f.runId };
    f.env.PATH = [f.env.PATH, process.env.PATH].join(delimiter);
    f.config.autonomy = 'manual';
    if (key === 'draft') f.full();
    disposable(f);
    if (key === 'draft') {
      const git = (...args) => execFileSync(f.mock.gitExe ?? 'git', args,
        { cwd: f.root, env: f.env, windowsHide: true });
      git('add', '--', ...f.plan.documents);
      git('-c', 'user.name=Offline', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'Documentos');
    }
    f.begin();
    if (key === 'GREEN') worktreeBatch(f, 'RED', ['filtro', 'ordem']);
    f.wave('next');
    c.pin();
    const jobs = phase(f, key);
    let collected;
    for (const job of jobs) {
      if (key === 'draft') {
        put(join(job.cwd, f.plan.documents[0]), '# Documento atualizado\n');
        f.reply(job, 'COMPLETE', { sources: f.plan.documents });
      } else {
        const id = sliceId(job);
        const row = spec(f, id);
        if (key === 'RED') put(join(job.cwd, row.tests[0]), assertion(f, id));
        else put(join(job.cwd, row.sources[0]), green);
        f.reply(job, key, { evidence: prove(job.cwd, row.tests, key).evidence });
      }
      collected = invoke(run('collect', job.assignmentId));
      assert.equal(collected.result.code, 0);
    }
    const saved = reader(f).read();
    const starts = f.starts();
    const resumed = invoke(run('resume'));
    assert.equal(resumed.result.code, 0);
    assert.match(collected.writes.at(-1), /avan[cç]ar .*wave next/i);
    assert.deepEqual(resumed.writes, collected.writes);
    assert.deepEqual(reader(f).read(), saved);

    const extra = join(jobs[0].cwd, 'alteracao-externa.mjs');
    put(extra, 'export const externo = true;\n');
    const changed = invoke(run('resume'), binding, 'lost');
    assert.match(changed.writes[0], /(?:bloqueio|conflito).*coordenação.*reconcili.*retom/i);
    assert.doesNotMatch(changed.writes.join(' '), /wave next|avan[cç]|alteracao-externa/i);
    assert.deepEqual(reader(f).read(), saved);
    renameSync(extra, join(f.dir, 'removido.mjs'));
    assert.deepEqual(invoke(run('resume')).writes, resumed.writes);
    assert.equal(invoke(c.wave('resume')).result.code, 0);
    assert.deepEqual(f.starts(), starts);
  });
}

test('A primeira retomada da onda publica o veto da origem sem gravar', t => {
  const c = coordinator(t, 'manual', 2);
  const { f, invoke, run, binding } = c;
  f.mock.panel = { runId: f.runId };
  f.env.PATH = [f.env.PATH, process.env.PATH].join(delimiter);
  f.config.autonomy = 'manual';
  disposable(f);
  f.begin();
  worktreeBatch(f, 'RED', ['filtro', 'ordem']);
  c.pin();
  const before = reader(f).read();
  const starts = f.starts();
  assert.match(invoke(run('resume')).writes[0], /wave next/i);
  const extra = join(f.root, 'divergencia-privada.mjs');
  put(extra, 'export const externo = true;\n');
  const first = invoke(c.wave('resume'));
  assert.equal(first.result.body.error, 'WORKTREE_BASE_MISMATCH');
  assert.deepEqual(first.commands, ['show', 'ticket']);
  assert.match(first.writes[0], /bloqueio.*reconcili.*retom/i);
  assert.doesNotMatch(first.writes[0], /wave next|avan[cç]|divergencia-privada/i);
  assert.deepEqual(first.result, invoke(c.wave('resume'), null).result);
  assert.deepEqual(invoke(c.wave('resume'), binding, 'lost').writes, first.writes);
  assert.deepEqual(reader(f).read(), before);
  const race = invoke(c.wave('resume'), binding, 'race');
  assert.deepEqual(race.commands, ['show']);
  assert.deepEqual(race.writes, []);
  assert.equal(reader(f).read().version, before.version + 1);
  renameSync(extra, join(f.dir, 'removido.mjs'));
  assert.match(invoke(c.wave('resume')).writes[0], /wave next/i);
  assert.deepEqual(f.starts(), starts);
});

test('Conflito sem gravação em árvore compartilhada prevalece nos dois comandos de onda', t => {
  const c = coordinator(t);
  const { f, invoke, run } = c;
  assert.equal(invoke(c.open, null).result.code, 0);
  c.pin();
  const before = reader(f).read();
  put(join(f.root, 'divergencia-privada.mjs'), 'export const externo = true;\n');
  const waves = ['resume', 'next'].map(verb => invoke(c.wave(verb)));
  const expected = invoke(run('resume'));
  assert.match(expected.writes[0], /conflito.*reconcili.*retom/i);
  for (const wave of waves) {
    assert.equal(wave.result.body.error, 'INTEGRATION_CONFLICT');
    assert.deepEqual(wave.writes, expected.writes);
  }
  assert.deepEqual(reader(f).read(), before);
  assert.deepEqual(f.starts(), []);
});

test('Veto de promoção sem gravação substitui a orientação até restaurar a origem', t => {
  const c = coordinator(t, 'manual', 2);
  const { f, invoke, run, binding } = c;
  f.mock.panel = { runId: f.runId };
  f.env.PATH = [f.env.PATH, process.env.PATH].join(delimiter);
  f.config.autonomy = 'manual';
  disposable(f);
  f.begin();
  for (const ids of [['filtro', 'ordem'], ['resumo']]) {
    worktreeBatch(f, 'RED', ids);
    worktreeBatch(f, 'GREEN', ids);
  }
  reviewAndValidate(f, 2);
  assert.equal(f.wave('resume').nextAction, 'promote');
  c.pin();
  const before = reader(f).read();
  const starts = f.starts();
  const healthy = invoke(run('resume'));
  assert.match(healthy.writes[0], /promote/i);
  const extra = join(f.root, 'divergencia-privada.mjs');
  put(extra, 'export const externo = true;\n');
  const refused = invoke(run('promote'), binding, 'lost');
  assert.equal(refused.result.code, 1);
  assert.deepEqual(refused.result, invoke(run('promote'), null).result);
  assert.match(refused.writes[0], /bloqueio.*reconcili.*retom/i);
  assert.doesNotMatch(refused.writes[0], /promote|autorizar|divergencia-privada/i);
  assert.deepEqual(invoke(run('resume')).writes, refused.writes);
  assert.deepEqual(reader(f).read(), before);
  const race = invoke(run('promote'), binding, 'race');
  assert.deepEqual(race.commands, ['show']);
  assert.deepEqual(race.writes, []);
  assert.equal(reader(f).read().version, before.version + 1);
  renameSync(extra, join(f.dir, 'removido.mjs'));
  assert.deepEqual(invoke(run('resume')).writes, healthy.writes);
  assert.deepEqual(f.starts(), starts);
});

test('Conflito sem gravação na promoção compartilhada mantém o veto confirmado', t => {
  const c = coordinator(t);
  const { f, invoke, run } = c;
  f.mock.panel = { runId: f.runId };
  const [job] = sharedGreen(f);
  propose(f, job, green);
  assert.equal(f.wave('resume').phase, 'review');
  reviewAndValidate(f, 2);
  assert.equal(f.wave('resume').nextAction, 'promote');
  c.pin();
  const before = reader(f).read();
  const starts = f.starts();
  const extra = join(f.root, 'divergencia-privada.mjs');
  put(extra, 'export const externo = true;\n');
  const refused = invoke(run('promote'));
  assert.equal(refused.result.code, 1);
  const resumed = invoke(run('resume'));
  assert.equal(resumed.result.body.error, 'INTEGRATION_CONFLICT');
  assert.match(resumed.writes[0], /conflito.*reconcili.*retom/i);
  assert.deepEqual(refused.writes, resumed.writes);
  assert.deepEqual(reader(f).read(), before);
  renameSync(extra, join(f.dir, 'removido.mjs'));
  assert.match(invoke(run('resume')).writes[0], /promote/i);
  assert.deepEqual(f.starts(), starts);
});
