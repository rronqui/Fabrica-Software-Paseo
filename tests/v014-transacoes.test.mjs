import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { inspectTargets, transact } from '../tdd-orchestrator/lib/fs-transaction/index.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const run = promisify(execFile);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const read = file => fs.readFileSync(file, 'utf8');
const engine = 'tdd-orchestrator/lib/fs-transaction/index.mjs';

function write(file, bytes) {
  fs.mkdirSync(dirname(file), { recursive: true });
  fs.writeFileSync(file, bytes);
}

function tree(dir) {
  return fs.readdirSync(dir).sort().map(name => {
    const file = join(dir, name);
    const stat = fs.lstatSync(file, { bigint: true });
    const value = stat.isSymbolicLink() ? fs.readlinkSync(file)
      : stat.isDirectory() ? tree(file) : hash(fs.readFileSync(file));
    return [name, stat.ino, stat.mtimeNs, value];
  });
}

async function cli(cwd, args, code = 0, env = {}) {
  const result = await run(process.execPath, args, {
    cwd, windowsHide: true, timeout: 15_000, encoding: 'utf8',
    env: { ...process.env, NODE_OPTIONS: '', USEFULSKILLS_ALLOW_EXTERNAL_HOOKS: '', ...env },
  }).then(output => ({ ...output, code: 0 }), error => error);
  assert.equal(result.code, code, 'código da CLI local');
  assert.equal(result.killed ?? false, false);
  return result;
}

// O instalador só vê a entrada virtual no processo filho. A sentinela é um
// arquivo comum fora do destino, sem criar a árvore antiga nem mudar permissões.
const legacyAdapter = `
  import fs from 'node:fs';
  import { join } from 'node:path';
  import { syncBuiltinESMExports } from 'node:module';
  const { DEST, SENTINEL } = process.env;
  const legacy = join(DEST, '.omp');
  const list = fs.readdirSync, stat = fs.lstatSync;
  fs.readdirSync = (dir, ...args) => {
    if (dir === legacy) {
      fs.appendFileSync(SENTINEL + '.acessos', 'leitura');
      return ['install-transactions'];
    }
    const entries = list(dir, ...args);
    if (dir === DEST && !args[0]?.withFileTypes) entries.push('.omp');
    return entries;
  };
  fs.lstatSync = (file, ...args) => {
    if (file === legacy || file === join(legacy, 'install-transactions')) {
      fs.appendFileSync(SENTINEL + '.acessos', 'consulta');
      if (file === legacy) return stat(DEST, ...args);
      throw Object.assign(Error('legado inacessível'), { code: 'EACCES' });
    }
    return stat(file, ...args);
  };
  syncBuiltinESMExports();
`;

// O diretório install-<id> pode desaparecer antes da saída da CLI.
async function observe(area, operation) {
  const names = new Set();
  const watcher = fs.watch(area, (_event, name) => {
    if (name && /^install-.+/.test(name)) names.add(name);
  });
  try {
    const result = await operation();
    assert.ok(names.size > 0, 'nenhuma transação observada em .factory-install/transactions');
    assert.deepEqual(fs.readdirSync(area), []);
    return result;
  } finally {
    watcher.close();
  }
}

test('Instala, atualiza e reverte com transações em .factory-install sem criar ou consumir .omp', async t => {
  let runs = root;
  for (const part of ['.factory', 'runs', 'operacao-014']) {
    runs = join(runs, part);
    fs.mkdirSync(runs, { recursive: true });
    assert.equal(fs.realpathSync.native(runs), runs);
  }
  const box = fs.mkdtempSync(join(runs, 'tx-'));
  t.after(() => {
    assert.equal(dirname(box), runs);
    assert.equal(fs.realpathSync.native(box), box);
    fs.rmSync(box, { recursive: true, force: true, maxRetries: 3 });
  });
  const src = join(box, 'src');
  const dest = join(box, 'dest');
  const area = join(dest, '.factory-install', 'transactions');
  const marker = join(dest, '.factory-install', 'manifest.json');
  const manifest = () => JSON.parse(read(marker));
  const adapter = join(box, 'legado.mjs');
  const sentinel = join(box, 'sentinela');
  write(adapter, legacyAdapter);
  write(sentinel, 'dados antigos');
  for (const file of ['install.mjs', 'core/package.mjs', 'tdd-orchestrator/lib/quality.mjs', engine]) {
    write(join(src, file), fs.readFileSync(join(root, file)));
  }
  const files = ['a.txt', 'b.txt', 'c.txt'];
  write(join(src, 'package.json'), JSON.stringify({ files }));
  for (const file of files) write(join(src, file), 'A');
  const original = Buffer.from([0, 255, 13, 10]);
  const live = join(dest, 'a.txt');
  write(live, original);

  async function install(mode, code = 0, legacy = true) {
    const args = legacy ? ['--import', pathToFileURL(adapter).href] : [];
    args.push(join(src, 'install.mjs'), '--dest', dest);
    if (mode !== 'install') args.push('--' + mode);
    const output = await cli(box, args, code, { DEST: dest, SENTINEL: sentinel });
    assert.equal(fs.existsSync(sentinel + '.acessos'), false, 'o instalador consultou .omp');
    assert.equal(read(sentinel), 'dados antigos');
    assert.ok(!fs.readdirSync(dest).some(name => name.toLowerCase() === '.omp'), 'criou .omp no destino');
    if (code && mode !== 'check') {
      assert.equal(output.stdout, '');
      assert.ok(output.stderr.trim());
      return;
    }
    assert.equal(output.stderr, '');
    assert.equal(output.stdout.trim().split('\n').length, 1);
    const result = JSON.parse(output.stdout);
    assert.equal(result.mode, mode);
    assert.equal(result.ok, code === 0);
    return result;
  }

  const before = tree(dest);
  assert.equal(transact([], { home: dest }).ok, true);
  assert.deepEqual((await install('check', 1)).drift, files);
  assert.deepEqual(tree(dest), before);
  const first = await install('install', 0, false);
  assert.deepEqual(first.changed, files);
  assert.equal(read(live), 'A');
  assert.ok(fs.existsSync(area), 'área de transações ausente');
  assert.deepEqual(fs.readdirSync(area), []);
  const initial = manifest();
  assert.equal(initial.version, 1);
  assert.equal(initial.status, 'installed');
  const record = initial.files['a.txt'].original;
  assert.equal(record.hash, hash(original));
  assert.match(record.batch, /^[a-f0-9-]{36}$/);
  const backup = '.factory-install/backups/' + record.batch + '/a.txt';
  assert.deepEqual(first.backups, [backup]);
  assert.deepEqual(fs.readFileSync(join(dest, backup)), original);
  const clean = tree(dest);
  assert.deepEqual((await install('check')).drift, []);
  assert.deepEqual(tree(dest), clean);

  write(join(src, 'a.txt'), 'B');
  write(live, 'edição local');
  const update = await observe(area, () => install('install'));
  assert.deepEqual(update.changed, ['a.txt']);
  assert.equal(read(live), 'B');
  assert.equal(update.backups.length, 1);
  assert.match(update.backups[0], /^\.factory-install\/backups\/[a-f0-9-]{36}\/a\.txt$/);
  assert.equal(read(join(dest, update.backups[0])), 'edição local');
  assert.deepEqual(manifest().files['a.txt'].original, record);
  assert.equal(manifest().files['a.txt'].installed, hash('B'));

  write(join(dest, 'b.txt'), 'edição posterior');
  const monitor = join(dest, '.factory-install', 'monitor');
  write(join(monitor, hash('rev'), 'index.mjs'), 'cópia em uso');
  write(join(monitor, 'receipts', hash('local') + '.json'), '{}');
  const pinned = tree(monitor);
  // Interromper a reversão por integridade e retomar com o original válido.
  write(join(dest, backup), 'inválido');
  await install('rollback', 1);
  assert.equal(manifest().status, 'rolling-back');
  assert.equal(read(live), 'B');
  assert.equal(read(join(dest, 'c.txt')), 'A');
  write(join(dest, backup), original);
  const undone = await observe(area, () => install('rollback'));
  assert.deepEqual(undone.restored, ['a.txt']);
  assert.deepEqual(undone.preserved, ['b.txt']);
  assert.deepEqual(undone.removed, ['c.txt']);
  assert.deepEqual(fs.readFileSync(live), original);
  assert.equal(read(join(dest, 'b.txt')), 'edição posterior');
  assert.equal(fs.existsSync(join(dest, 'c.txt')), false);
  assert.equal(manifest().status, 'rolled-back');
  assert.deepEqual(tree(monitor), pinned);
  const done = tree(dest);
  assert.deepEqual(await install('rollback'), {
    ok: true, mode: 'rollback', restored: [], removed: [], preserved: [],
  });
  assert.deepEqual(tree(dest), done);

  const outside = join(box, 'externo');
  write(join(outside, 'sentinela'), 'intacta');
  const untouched = tree(outside);
  const { targets: [prior] } = inspectTargets([live], { home: dest });
  assert.equal(prior.hash, hash(original));
  assert.deepEqual(tree(dest), done);
  fs.rmdirSync(area);
  fs.symlinkSync(outside, area, process.platform === 'win32' ? 'junction' : 'dir');
  const redirected = tree(dest);
  await install('install', 1);
  assert.deepEqual(tree(dest), redirected);
  assert.deepEqual(tree(outside), untouched);
  // O consumidor de hooks pode chamar o motor sem a validação do instalador.
  assert.throws(() => transact([{
    target: live, content: Buffer.from('recusar'), expectedTarget: prior, expectedParent: prior.parent,
  }], { home: dest }), { code: 'E_INSTALL_DRIFT' });
  assert.deepEqual(tree(outside), untouched);
  assert.deepEqual(tree(dest), redirected);
  await checkHooks(box);
});

// Duplos locais nas duas fronteiras do consumidor. Nenhum executável Git é usado.
async function checkHooks(box) {
  const base = join(box, 'hooks');
  const scripts = join(base, 'release-bootstrap', 'scripts');
  const script = join(scripts, 'install-hooks.mjs');
  const sources = join(scripts, 'hooks');
  const repo = join(base, 'repo');
  const external = join(base, 'out', 'hooks');
  const internal = join(repo, 'hooks');
  for (const dir of [internal, external]) fs.mkdirSync(dir, { recursive: true });
  write(script, fs.readFileSync(join(root, 'release-bootstrap/scripts/install-hooks.mjs')));
  for (const name of ['commit-msg', 'pre-push']) write(join(sources, name + '.mjs'), '// exemplo');
  write(join(scripts, 'lib/git-trust-source.mjs'), `
    export function createGitSession() {
      return { close() {}, run(args, { cwd }) {
        const stdout = {
          'rev-parse --show-toplevel': cwd,
          'config --local --null --get-all core.hooksPath': process.env.HOOKS,
          'rev-parse --git-path hooks': process.env.HOOKS,
          'rev-parse --git-common-dir': 'common',
        }[args.join(' ')];
        if (!stdout) throw Error('consulta inesperada');
        return { status: 0, stdout };
      } };
    }
  `);
  write(join(base, engine), `
    export const windowsHostPath = () => { throw Error('host inesperado'); };
    export function inspectTargets(paths, { home }) {
      console.log(JSON.stringify(['inspect', home, paths]));
      return { targets: paths.map(target => ({
        target, exists: false, id: null, hash: null, parent: { path: process.env.HOOKS, id: 'id' }
      })) };
    }
    export function transact(ops, { home, sourceScopes }) {
      console.log(JSON.stringify(['commit', home, ops.map(op => op.target), sourceScopes]));
      return { ok: true };
    }
  `);
  const hooks = (dir, code, ...flags) =>
    cli(base, [script, '--repo', repo, ...flags], code, { HOOKS: dir });
  const before = tree(base);
  for (const [dir, flags, reason] of [
    [external, [], /externo/],
    [sources, ['--allow-external-hooks'], /fontes/],
  ]) {
    const refusal = await hooks(dir, 1, ...flags);
    assert.match(refusal.stderr, reason);
    assert.equal(refusal.stdout, '');
  }
  for (const [dir, home, flags] of [[internal, repo, []], [external, dirname(external), ['--allow-external-hooks']]]) {
    const result = await hooks(dir, 0, ...flags);
    const targets = ['commit-msg', 'commit-msg.mjs', 'pre-push', 'pre-push.mjs'].map(name => join(dir, name));
    assert.deepEqual(result.stdout.trim().split(/\r?\n/).map(line => JSON.parse(line)), [
      ['inspect', home, targets], ['commit', home, targets, [sources]],
    ]);
  }
  assert.deepEqual(tree(base), before);
}
