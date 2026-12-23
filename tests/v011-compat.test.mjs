import assert from 'node:assert/strict';
import { delimiter, dirname, join, resolve } from 'node:path';
import { test as nodeTest } from 'node:test';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import { relative, sep } from 'node:path';
import { inventory } from '../core/store.mjs';
import { prove } from '../core/proof.mjs';
import { accept, assertion, collect, green, original, phase, product, reviewAndValidate, sliceId, spec } from './v011-integration.test.mjs';
import { fixture, put, read } from './v011-config.test.mjs';

const test = resolve(process.argv[1]) === fileURLToPath(import.meta.url) ? nodeTest : () => {};
test('V11-AC16 · worktree explícita sem base Git não reserva nem muda de ambiente', t => {
  const f = fixture(t);
  f.config.parallelism.workspace = 'worktree';
  put(f.configFile, f.config);
  assert.equal(f.preview().workspace, 'worktree');
  f.begin();
  f.mock.git = true;
  f.wave('next', 'WORKTREE_BASE_MISMATCH');
  assert.equal(f.wave().remaining, 20);
  assert.equal(f.starts().length, 0);
  assert.equal(read(product(f, 'filtro.mjs')), original);
});

// Nunca herdar o repositório, identidade ou configuração Git do operador.
// Apenas o cenário já admitido pela prévia cria a base descartável do ensaio.
export function disposable(f) {
  // Git for Windows também distribui o executável sem o lançador de cmd/.
  if (process.platform === 'win32') {
    const bin = f.env.PATH.split(delimiter).find(p => p && fs.existsSync(join(p, 'git.exe')));
    if (bin && /[\\/]cmd$/i.test(bin)) {
      const direct = join(dirname(bin), 'mingw64', 'bin');
      if (fs.existsSync(join(direct, 'git.exe'))) f.mock.gitExe = join(direct, 'git.exe');
    }
  }
  f.config.parallelism.workspace = 'worktree';
  put(f.configFile, f.config);
  assert.equal(f.preview().workspace, 'worktree');
  assert.equal(relative(f.dir, f.root), 'target');
  assert.ok(!fs.existsSync(join(f.root, '.git')));
  const git = (...args) => {
    const result = spawnSync(f.mock.gitExe ?? 'git', ['-c', 'user.name=Offline', '-c', 'user.email=fixture@example.invalid', ...args],
      { cwd: f.root, env: f.env, encoding: 'utf8', timeout: 4000, windowsHide: true });
    assert.ifError(result.error);
    assert.equal(result.status, 0);
    return result.stdout.trim();
  };
  git('init', '--quiet');
  assert.equal(fs.realpathSync(git('rev-parse', '--show-toplevel')), f.root);
  git('add', '--', ...f.plan.slices.flatMap(s => s.sources));
  git('commit', '--quiet', '-m', 'base fictícia');
  f.mock.git = true;
  return () => [git('rev-parse', 'HEAD'), git('symbolic-ref', 'HEAD'), git('ls-files', '--stage')];
}

export function worktreeBatch(f, key, ids, extra = () => '') {
  f.wave('next');
  const jobs = phase(f, key).slice(-ids.length);
  assert.deepEqual(jobs.map(sliceId), ids);
  assert.equal(new Set(jobs.map(j => j.workspaceId)).size, ids.length);
  for (const job of jobs) {
    const id = sliceId(job);
    assert.ok(job.cwd.startsWith(f.dir + sep) && !job.cwd.startsWith(f.root + sep) && job.cwd !== f.root);
    assert.notEqual(job.workspaceId, 'ws-original');
    const s = spec(f, id);
    for (const file of s.reads) assert.equal(read(join(job.cwd, file)), green);
    if (key === 'RED') put(join(job.cwd, s.tests[0]), assertion(f, id) + extra(id));
    else put(join(job.cwd, s.sources[0]), green);
    const proof = prove(job.cwd, s.tests, key);
    f.reply(job, key, { evidence: proof.evidence });
    collect(f, job);
  }
  f.wave('resume');
  if (key === 'RED') accept(f, f.wave().slices.filter(s => ids.includes(s.id)));
}

test('V11-AC17/18/23 · duas árvores, herança dos deltas, candidata e promoção idempotente', t => {
  const f = fixture(t, 2);
  const git = disposable(f);
  const before = git();
  const base = inventory(f.root);
  f.begin();
  for (const ids of [['filtro', 'ordem'], ['resumo']]) {
    worktreeBatch(f, 'RED', ids);
    worktreeBatch(f, 'GREEN', ids);
    assert.deepEqual(inventory(f.root), base);
    assert.deepEqual(git(), before);
  }
  const validator = reviewAndValidate(f, 2);
  assert.notEqual(validator.cwd, f.root);
  const tree = phase(f, 'GREEN')[0];
  put(join(f.root, '.git/info/exclude'), 'node_modules/\n');
  const ignored = put(join(tree.cwd, 'node_modules/local.txt'), 'trabalho local');
  const candidate = inventory(validator.cwd);
  assert.deepEqual(inventory(f.root), base);
  assert.equal(f.run('promote').code, 0);
  assert.deepEqual(inventory(f.root), candidate);
  assert.deepEqual(git(), before);
  assert.equal(f.run('promote').code, 0);
  assert.equal(f.starts().length, 9);
  assert.ok(!f.calls().some(c => c.op === 'workspace archive' && c.id === 'ws-original'));
  assert.equal(read(ignored), 'trabalho local');
  assert.ok(!f.calls().some(c => c.op === 'workspace archive' && c.id === tree.workspaceId));
  assert.ok(f.wave().pending.some(p => p.kind === 'workspace' && p.id === f.state().trees.find(x => x.cwd === tree.cwd).token));
  assert.equal(prove(f.root, f.plan.slices.flatMap(s => s.tests), 'GREEN').revision, candidate.digest);
});
