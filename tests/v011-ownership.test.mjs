import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { openRun } from '../core/store.mjs';
import { exclusive, openExclusive } from '../core/factory-journal.mjs';
import { fixture, put, read } from './v011-config.test.mjs';
import { disposable } from './v011-compat.test.mjs';
import { original, product } from './v011-integration.test.mjs';

const decisions = Array.from({ length: 512 }, (_, i) => ({ question: 'Item ' + i + '?', answer: 'Sim' }));
const extra = { question: 'Manter ordem?', answer: 'Sim' };
const history = [...decisions, extra];

test('V11-AC02/03 · o limite inclusivo de answer vale por arquivo', t => {
  const f = fixture(t);
  f.plan.demand.questions = decisions.map(d => d.question);
  assert.equal(f.begin().alignment.status, 'BLOCKED');
  const before = f.wave();
  const file = join(f.dir, 'answers.json');
  assert.equal(f.run('answer', put(file, history)).code, 1);
  assert.deepEqual(f.wave(), before);
  assert.deepEqual(f.state().alignment.decisions, []);
  assert.equal(f.run('answer', put(file, decisions)).code, 0);
  assert.deepEqual(f.state().alignment.decisions, decisions);
  assert.equal(f.state().alignment.status, 'READY');
  assert.deepEqual(f.calls(), []);
});

test('V11-AC01 a AC07: CLI e API config validate/preview, roteamento plano 2 e política 3, paridade e legado, veto de autorização e classificação. Os testes novos devem ser independentes do perfil real e provar a falha por asserção, sem erro de importação.', t => {
  const f = fixture(t);
  const answer = rows => f.run('answer', put(join(f.dir, 'answers.json'), rows));
  Object.assign(f.plan.demand, { questions: [extra.question], decisions: history });
  f.preview('ROUTING_PLAN_INVALID');
  assert.equal(f.run('begin', f.planFile).code, 1);
  assert.ok(!fs.existsSync(f.runDir));
  f.plan.demand.decisions = decisions;
  const expected = f.preview();
  const opened = f.begin();
  assert.equal(opened.policyDigest, expected.policyDigest);
  assert.equal(opened.alignment.status, 'BLOCKED');
  assert.deepEqual(opened.alignment.decisions, decisions);
  const before = f.wave();
  assert.equal(answer(history).code, 1);
  assert.deepEqual(f.wave(), before);
  assert.deepEqual(f.state().alignment, opened.alignment);
  const result = answer([extra]);
  const { alignment, routing } = f.state();
  assert.deepEqual([result.code, alignment.status, alignment.decisions.length, f.wave().generation],
    [0, 'READY', 513, before.generation + 1], '512 decisões na abertura e mais uma resposta válida');
  assert.deepEqual(alignment.decisions, history);
  assert.deepEqual(alignment.questions, []);
  assert.equal(routing.digest, opened.policyDigest);
  assert.deepEqual(f.calls(), []);
});

const lockFor = f => product(f, '.factory/runs/.integrator');

// Injetar a falha na escrita da reivindicação, inclusive se for preparada em outro caminho.
async function fullDisk(t, f, opening) {
  const run = openRun(f.root, f.runId);
  if (!opening) f.begin();
  const before = run.read().version;
  let entered = false;
  const action = () => { entered = true; };
  const acquire = () => opening ? openExclusive(f.root, f.runId, action) : exclusive(run, action);
  assert.ok(!fs.existsSync(lockFor(f)));
  const write = fs.writeFileSync;
  let injected = false;
  const fault = t.mock.method(fs, 'writeFileSync', (file, bytes, options) => {
    if (!injected && String(bytes).includes(f.runId)) {
      injected = true;
      throw Object.assign(Error('ENOSPC'), { code: 'ENOSPC' });
    }
    return write(file, bytes, options);
  });
  let refused = false;
  try { await acquire(); } catch { refused = true; } finally { fault.mock.restore(); }
  assert.deepEqual([injected, refused, entered, run.read().version], [true, true, false, before]);
  assert.equal(read(product(f, 'filtro.mjs')), original);
  const retry = opening ? f.run('begin', f.planFile) : f.cli('wave', 'resume', f.root, f.runId);
  assert.equal(f.starts().length, 0);
  const result = { exit: retry.code, generation: run.read().version, free: !fs.existsSync(lockFor(f)) };
  if (retry.code === 0) {
    const ready = f.wave();
    const wave = f.wave('next');
    assert.equal(wave.remaining, ready.remaining - 2);
    assert.equal(wave.occupied, 2);
    assert.deepEqual(f.state().jobs.map(j => j.sliceId), ['filtro', 'ordem']);
    assert.equal(f.starts().length, 2);
  }
  return result;
}

test('V11-AC08 a AC13: grafo, margem, capacidade por ondas e histórico só para vagas. Usar ficções locais, dublê do Paseo em testes offline, cobrir caminhos de CLI e regras documentadas.', async t => {
  const begin = await fullDisk(t, fixture(t, 2), true);
  const resume = await fullDisk(t, fixture(t, 2), false);
  const expected = { exit: 0, generation: 1, free: true };
  assert.deepEqual({ begin, resume }, { begin: expected, resume: { ...expected } },
    'ENOSPC na aquisição inicial não pode impedir a próxima abertura ou retomada');
});

test('V11-AC20 · uma trava preexistente sem dono comprovado é preservada', t => {
  const f = fixture(t);
  f.begin();
  const before = f.wave();
  const lock = lockFor(f);
  fs.mkdirSync(lock);
  const identity = fs.statSync(lock, { bigint: true }).ino;
  for (const marker of [null, 'owner.json', 'pending.json']) {
    if (marker) put(join(lock, marker), '{"runId":');
    const files = fs.readdirSync(lock);
    f.wave('resume', 'RECOVERY_REQUIRED');
    assert.equal(fs.statSync(lock, { bigint: true }).ino, identity);
    assert.deepEqual(fs.readdirSync(lock), files);
    for (const name of files) assert.equal(read(join(lock, name)), '{"runId":');
    assert.deepEqual(f.wave(), before);
  }
  assert.equal(f.starts().length, 0);
});

// Duas interrupções reais de prepareTree e reconcileWorkspaces nos limites de save.
// O subprocesso só enxerga o repositório descartável e não carrega o Paseo.
function interrupted(f) {
  const url = name => JSON.stringify(new URL('../core/' + name + '.mjs', import.meta.url).href);
  const script = `
    import { openRun } from ${url('store')};
    import { exclusive } from ${url('factory-journal')};
    import { prepareTree, reconcileWorkspaces } from ${url('factory-worktree')};
    const run = openRun(process.cwd(), process.argv[1]);
    const stop = Error('interrompido');
    const unexpected = () => { throw Error('workspace prematuro'); };
    const adapter = { createTemporary: unexpected, archiveTemporary: unexpected, lookupWorkspace: unexpected };
    for (const resume of [false, true]) {
      try {
        await exclusive(run, async ctx => {
          const save = ctx.save.bind(ctx);
          ctx.save = () => {
            const [tree] = ctx.state.trees;
            if (tree?.binding && tree.current && !tree.creation) {
              if (resume) save();
              throw stop;
            }
            save();
          };
          if (resume) await reconcileWorkspaces(ctx, adapter);
          else await prepareTree(ctx, adapter, 'global');
        }, resume);
        throw Error('faltou interrupção');
      } catch (e) { if (e !== stop) throw e; }
      const [tree] = run.read().value.trees;
      if (Boolean(tree.binding && tree.current) !== resume || tree.creation) throw Error('checkpoint incorreto');
    }
  `;
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', script, f.runId],
    { cwd: f.root, env: f.env, timeout: 10000, windowsHide: true, encoding: 'utf8' });
  assert.ifError(child.error);
  assert.equal(child.status, 0, child.stderr);
  const [tree] = f.state().trees;
  assert.equal(dirname(tree.cwd), f.dir);
  assert.ok(tree.binding && tree.current && !tree.creation);
  assert.ok(f.wave().pending.some(p => p.id === tree.token));
  return tree;
}

const recovery = 'V11-AC14 a AC21: fluxo e recuperação comuns e worktree, manifesto/diário e prova real por fatia, identidade por escopo e retomada idempotente. Não tocar em Git do projeto. Operações Git somente em repositórios descartáveis de testes por subprocessos sob controle da suíte quando cabível.';

for (const entry of ['gitdir', 'locked']) test(recovery, t => {
  const f = fixture(t, 2);
  const fingerprint = disposable(f);
  const base = fingerprint();
  f.begin();
  const tree = interrupted(f);
  const pointer = join(tree.cwd, '.git');
  const meta = resolve(tree.cwd, read(pointer).trim().replace(/^gitdir: /, ''));
  assert.equal(dirname(meta), join(f.root, '.git', 'worktrees'));
  const file = join(meta, entry);
  const previous = fs.existsSync(file) ? read(file) : null;
  const edit = entry === 'gitdir' ? join(f.dir, 'outra', '.git') + '\n' : 'uso local\n';
  put(file, edit);
  const creates = () => f.calls().filter(c => c.op === 'workspace create').length;
  for (let i = 0; i < 2; i++) {
    const result = f.cli('wave', 'resume', f.root, f.runId);
    assert.equal(read(file), edit);
    assert.equal(f.starts().length, 0);
    assert.deepEqual([result.code, result.body?.error, creates()], [1, 'WORKTREE_BASE_MISMATCH', 0],
      'registro ' + entry + ' divergente após o vínculo impede criar workspace');
    assert.deepEqual(f.state().trees, [tree]);
    assert.ok(f.wave().pending.some(p => p.id === tree.token));
  }
  if (previous === null) fs.unlinkSync(file);
  else put(file, previous);
  assert.equal(f.wave('resume').pending.length, 0);
  const [bound] = f.state().trees;
  assert.deepEqual(bound.binding, tree.binding);
  assert.equal(bound.token, tree.token);
  assert.ok(bound.owned && bound.workspaceId);
  f.wave('resume');
  assert.equal(creates(), 1);
  assert.deepEqual(fingerprint(), base);
});
