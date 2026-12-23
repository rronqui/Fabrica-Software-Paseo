import assert from 'node:assert/strict';
import { test } from 'node:test';
import { join, dirname, resolve } from 'node:path';
import * as fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fixture, put, read } from './v011-config.test.mjs';
import { disposable } from './v011-compat.test.mjs';
import { collect, green, original, product, propose, sharedGreen } from './v011-integration.test.mjs';

test('V11-AC20 · ENOSPC na transferência da trava mantém o lote recuperável e exclusivo', async t => {
  const f = fixture(t);
  const [job] = sharedGreen(f);
  propose(f, job, green);
  assert.equal(collect(f, job).code, 0);
  const other = 'vizinho';
  const open = runId => f.cli('begin', f.root, runId, put(join(f.dir, runId + '.json'), { ...f.plan, runId }));
  assert.equal(open(other).code, 0);
  const lock = product(f, '.factory/runs/.integrator');
  const target = product(f, 'filtro.mjs');
  const resume = ['wave', 'resume', f.root, f.runId];
  function interrupt(method, target) {
    const start = f.calls().length;
    f.mock.fault = { method, target, code: 'ENOSPC' };
    const result = f.cli(...resume);
    delete f.mock.fault;
    assert.ok(f.calls().slice(start).some(c => c.op === 'fault' && c.code === 'ENOSPC'));
    assert.equal(result.code, 1);
  }
  interrupt('openSync', target);
  const row = f.state().journal.find(r => r.assignmentId === job.assignmentId);
  assert.equal(row.status, 'BACKED_UP');
  const pending = join(lock, 'pending.json');
  const claim = JSON.parse(read(pending));
  assert.equal(claim.runId, f.runId);
  const version = f.wave().generation;
  const owner = join(lock, 'owner.json');
  interrupt('writeFileSync', owner);
  assert.equal(f.wave().generation, version);
  assert.equal(read(product(f, row.name + '.backup')), original);
  assert.equal(read(product(f, row.name + '.data')), green);
  assert.ok(!fs.existsSync(target));
  assert.equal(f.cli('wave', 'resume', f.root, other).body.error, 'RECOVERY_REQUIRED');
  assert.equal(open('intruso').code, 1);
  const retained = [pending, owner].filter(file => fs.existsSync(file)).map(file => JSON.parse(read(file)));
  const codes = await f.race(resume);
  assert.deepEqual({
    registro: retained.some(r => r.runId === claim.runId && r.batch === claim.batch &&
      r.host === claim.host && r.generation === claim.generation),
    retomada: codes.includes(0),
  }, { registro: true, retomada: true }, 'a trava deve preservar o registro e permitir a retomada');
  assert.equal(f.wave('resume').pending.length, 0);
  const stat = fs.statSync(target, { bigint: true });
  assert.equal(f.wave('resume').slices[0].state, 'integrated');
  assert.equal(fs.statSync(target, { bigint: true }).ino, stat.ino);
  assert.equal(read(target), green);
  assert.deepEqual(f.state().journal.filter(r => r.batch === row.batch).map(r => r.status), ['COMMITTED']);
  assert.equal(f.starts().length, 2);
  assert.equal(open('liberado').code, 0);
});

// Executar prepareTree com o ambiente Git descartável, sem carregar o adaptador real.
// A intenção chega ao disco, mas o save com a identidade da árvore é interrompido.
function interruptedTree(f) {
  const moduleUrl = file => JSON.stringify(new URL('../core/' + file + '.mjs', import.meta.url).href);
  const script = [
    'import { openRun } from ' + moduleUrl('store'),
    'import { exclusive } from ' + moduleUrl('factory-journal'),
    'import { prepareTree } from ' + moduleUrl('factory-worktree'),
    'const run = openRun(process.cwd(), process.argv[1]);',
    'const stop = Error("interrupção antes do vínculo");',
    'const unexpected = () => { throw Error("workspace prematuro"); };',
    'const adapter = { createTemporary: unexpected, archiveTemporary: unexpected, lookupWorkspace: unexpected };',
    'try { await exclusive(run, async ctx => {',
    '  const save = ctx.save.bind(ctx);',
    '  ctx.save = () => {',
    '    const [tree] = ctx.state.trees;',
    '    if (tree?.binding && tree.current) throw stop;',
    '    save();',
    '  };',
    '  await prepareTree(ctx, adapter, "global");',
    '}); } catch (e) { if (e !== stop) throw e; process.exitCode = 86; }',
  ].join('\n');
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script, f.runId],
    { cwd: f.root, env: f.env, timeout: 10000, windowsHide: true, encoding: 'utf8' });
  assert.ifError(result.error);
  assert.equal(result.status, 86, result.stderr);
  const [tree] = f.state().trees;
  assert.equal(dirname(tree.cwd), f.dir);
  assert.equal(fs.realpathSync(tree.cwd), tree.cwd);
  assert.ok(!tree.binding && !tree.current && !tree.creation);
  assert.ok(f.wave().pending.some(p => p.id === tree.token));
  return tree;
}

test('V11-AC16/18/20 · reconciliar worktree criada antes do vínculo, sem duplicar árvore nem sessão', t => {
  const f = fixture(t, 2);
  const fingerprint = disposable(f);
  const base = fingerprint();
  f.begin();
  const tree = interruptedTree(f);
  const stat = fs.statSync(tree.cwd, { bigint: true });
  const createCount = () => f.calls().filter(c => c.op === 'workspace create').length;
  const resume = () => f.cli('wave', 'resume', f.root, f.runId);
  const first = resume();
  assert.deepEqual([first.code, first.body.error], [0, null]);
  const after = f.state();
  assert.equal(after.trees.length, 1);
  const [saved] = after.trees;
  assert.deepEqual([saved.token, saved.cwd], [tree.token, tree.cwd]);
  const { head, branch, index, identity } = saved.binding;
  assert.deepEqual([head, branch, index, identity], [base[0], 'HEAD', after.origin.index, String(stat.dev) + ':' + stat.ino]);
  assert.equal(saved.current.digest, after.baseline.digest);
  assert.ok(saved.workspaceId && saved.owned);
  assert.equal(f.wave('resume').pending.length, 0);
  assert.deepEqual(f.state().trees, after.trees);
  assert.equal(createCount(), 1);
  assert.ok(!f.calls().some(c => c.op === 'git' && c.args.includes('worktree') && c.args.includes('add')));
  assert.equal(f.starts().length, 0);
  assert.deepEqual(fingerprint(), base);
});

for (const change of ['inventário', 'registro Git', 'índice']) {
  test('V11-AC16/18/20 · preservar worktree com divergência de ' + change, t => {
    const f = fixture(t, 2);
    const fingerprint = disposable(f);
    const base = fingerprint();
    f.begin();
    const tree = interruptedTree(f);
    const meta = resolve(tree.cwd, read(join(tree.cwd, '.git')).trim().replace(/^gitdir: /, ''));
    assert.equal(dirname(meta), join(f.root, '.git', 'worktrees'));
    const source = join(tree.cwd, 'filtro.mjs');
    const registration = join(meta, 'gitdir');
    if (change === 'inventário') put(source, green);
    if (change === 'registro Git') put(registration, join(f.dir, 'outra', '.git') + '\n');
    if (change === 'índice') {
      const result = spawnSync(f.mock.gitExe ?? 'git', ['update-index', '--force-remove', '--', 'filtro.mjs'],
        { cwd: tree.cwd, env: f.env, windowsHide: true, timeout: 4000 });
      assert.equal(result.status, 0);
    }
    const capture = () => [source, registration, join(meta, 'index')].map(file => fs.readFileSync(file));
    const before = capture();
    for (let n = 0; n < 2; n++) {
      f.wave('resume', 'WORKTREE_BASE_MISMATCH');
      assert.ok(f.wave().pending.some(p => p.id === tree.token));
      assert.deepEqual(capture(), before);
    }
    assert.deepEqual(fingerprint(), base);
    assert.equal(f.starts().length, 0);
    assert.ok(!f.calls().some(c => c.op === 'workspace create' || c.op === 'git' && c.args.includes('add')));
  });
}

const question = 'Qual ordem?';
const answer = 'A original.';
const decision = { question, answer };
test('V11-AC02/03 · decisão única válida libera o alinhamento sem reservar', t => {
  const f = fixture(t);
  f.plan.demand.questions = [question];
  assert.equal(f.begin().alignment.status, 'BLOCKED');
  const before = f.wave();
  assert.equal(f.run('answer', put(join(f.dir, 'answer.json'), [decision])).code, 0);
  assert.equal(f.state().alignment.status, 'READY');
  assert.deepEqual(f.state().alignment.decisions, [decision]);
  assert.equal(f.wave().generation, before.generation + 1);
  assert.deepEqual(f.calls(), []);
});

for (const [label, decisions] of [
  ['duplicata reordenada', [decision, { answer, question }]],
  ['campo extra', [{ ...decision, extra: true }]],
]) {
  test('V11-AC02/03 · answer aplica a mesma recusa de preview e begin para ' + label, t => {
    const f = fixture(t);
    f.plan.demand.questions = [question];
    f.plan.demand.decisions = decisions;
    f.preview('ROUTING_PLAN_INVALID');
    assert.equal(f.run('begin', f.planFile).code, 1);
    assert.ok(!fs.existsSync(f.runDir));
    delete f.plan.demand.decisions;
    assert.equal(f.begin().alignment.status, 'BLOCKED');
    const before = f.wave();
    const invalid = f.run('answer', put(join(f.dir, 'answer.json'), decisions));
    assert.deepEqual([invalid.code, f.wave().generation, f.state().alignment.status], [1, before.generation, 'BLOCKED']);
    assert.deepEqual(f.wave(), before);
    assert.deepEqual(f.state().alignment.decisions, []);
    assert.deepEqual(f.calls(), []);
  });
}
