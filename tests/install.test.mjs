import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { packageFiles } from '../core/package.mjs';

const installer = fileURLToPath(new URL('../install.mjs', import.meta.url));
const source = path.dirname(installer);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

function fixture(t) {
  const temp = fs.realpathSync(tmpdir());
  const box = fs.mkdtempSync(path.join(temp, 'factory-install-test-'));
  const dest = path.join(box, 'destination');
  fs.mkdirSync(dest);
  t.after(() => {
    assert.equal(path.dirname(path.resolve(box)), temp);
    assert.match(path.basename(box), /^factory-install-test-/);
    fs.rmSync(box, { recursive: true, force: true });
  });
  return { box, dest };
}

function run(...args) {
  return runNode(installer, ...args);
}

function runNode(...args) {
  const result = spawnSync(process.execPath, args, { encoding: 'utf8', timeout: 90_000, windowsHide: true });
  assert.ifError(result.error);
  return result;
}

function directoryContents(directory) {
  const names = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) names.push(...directoryContents(absolute));
    else names.push(absolute);
  }
  return names.sort();
}

test('check is read-only, reinstall backs up drift, and rollback preserves originals and foreign changes', (t) => {
  const { dest } = fixture(t);
  const live = name => path.join(dest, name);
  fs.writeFileSync(live('LICENSE'), 'earlier original');
  fs.writeFileSync(live('extra.txt'), 'foreign extra');
  const before = directoryContents(dest);

  const missing = run('--dest', dest, '--check');
  assert.equal(missing.status, 1, missing.stderr);
  assert.ok(JSON.parse(missing.stdout).drift.includes('README.md'));
  assert.deepEqual(directoryContents(dest), before);
  assert.equal(fs.readFileSync(live('LICENSE'), 'utf8'), 'earlier original');

  const installed = run('--dest', dest);
  assert.equal(installed.status, 0, installed.stderr);
  assert.deepEqual(fs.readFileSync(live('LICENSE')), fs.readFileSync(path.join(source, 'LICENSE')));
  assert.equal(run('--dest', dest, '--check').status, 0);
  fs.writeFileSync(live('LICENSE'), 'local edit before reinstall');
  const drift = run('--dest', dest, '--check');
  assert.equal(drift.status, 1, drift.stderr);
  assert.deepEqual(JSON.parse(drift.stdout).drift, ['LICENSE']);
  assert.equal(fs.readFileSync(live('LICENSE'), 'utf8'), 'local edit before reinstall');

  const reinstalled = run('--dest', dest);
  assert.equal(reinstalled.status, 0, reinstalled.stderr);
  assert.deepEqual(fs.readFileSync(live('LICENSE')), fs.readFileSync(path.join(source, 'LICENSE')));
  fs.writeFileSync(live('NOTICE'), 'foreign edit after reinstall');
  const rolledBack = run('--dest', dest, '--rollback');
  assert.equal(rolledBack.status, 0, rolledBack.stderr);
  assert.ok(JSON.parse(rolledBack.stdout).preserved.includes('NOTICE'));
  assert.equal(fs.readFileSync(live('LICENSE'), 'utf8'), 'earlier original');
  assert.equal(fs.readFileSync(live('NOTICE'), 'utf8'), 'foreign edit after reinstall');
  assert.equal(fs.readFileSync(live('extra.txt'), 'utf8'), 'foreign extra');
  assert.equal(fs.existsSync(live('README.md')), false);
  const backups = directoryContents(live('.factory-install/backups')).map(file => fs.readFileSync(file, 'utf8'));
  assert.ok(backups.includes('earlier original'));
  assert.ok(backups.includes('local edit before reinstall'));
  assert.equal(run('--dest', dest, '--rollback').status, 0);
});

test('refuses an implicit target, a redirected path, and a case alias without modifying the destination', (t) => {
  const { box, dest } = fixture(t);
  const outside = path.join(box, 'outside');
  fs.mkdirSync(outside);
  assert.match(run().stderr, /--dest/);
  const alias = path.join(dest, 'agents');
  fs.symlinkSync(outside, alias, process.platform === 'win32' ? 'junction' : 'dir');
  const redirected = run('--dest', dest);
  assert.equal(redirected.status, 1, redirected.stderr);
  assert.match(redirected.stderr, /link|diretório/i);
  assert.deepEqual(fs.readdirSync(outside), []);
  assert.deepEqual(fs.readdirSync(dest), ['agents']);

  fs.unlinkSync(alias);
  fs.writeFileSync(path.join(dest, 'license'), 'foreign spelling');
  const aliased = run('--dest', dest);
  assert.equal(aliased.status, 1, aliased.stderr);
  assert.match(aliased.stderr, /alias|canonical/i);
  assert.deepEqual(fs.readdirSync(dest), ['license']);
  assert.equal(fs.readFileSync(path.join(dest, 'license'), 'utf8'), 'foreign spelling');
});

test('handles retired managed files safely on check and reinstall while still rejecting unsafe manifest paths', (t) => {
  const { dest } = fixture(t);
  const live = name => path.join(dest, name);
  assert.equal(run('--dest', dest).status, 0);

  const manifestFile = live('.factory-install/manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  const batch = '11111111-1111-4111-8111-111111111111';
  const origBytes = Buffer.from('original before older install');
  const cleanBytes = Buffer.from('retired installed file');
  const editedInstalledBytes = Buffer.from('retired installed before edit');
  fs.mkdirSync(live(`.factory-install/backups/${batch}`), { recursive: true });
  fs.writeFileSync(live(`.factory-install/backups/${batch}/retired-original.txt`), origBytes);
  fs.writeFileSync(live('retired-original.txt'), cleanBytes);
  fs.writeFileSync(live('retired-clean.txt'), cleanBytes);
  fs.writeFileSync(live('retired-edited.txt'), 'user local modification');
  manifest.files['retired-original.txt'] = {
    installed: sha(cleanBytes),
    original: { batch, hash: sha(origBytes), mode: 0o644 },
  };
  manifest.files['retired-clean.txt'] = { installed: sha(cleanBytes), original: null };
  manifest.files['retired-edited.txt'] = { installed: sha(editedInstalledBytes), original: null };
  fs.writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);

  const checked = run('--dest', dest, '--check');
  assert.equal(checked.status, 1, checked.stderr);
  assert.ok(JSON.parse(checked.stdout).drift.includes('retired-clean.txt'));

  fs.writeFileSync(live('README.md'), 'changed before read-only failure');
  fs.chmodSync(live('README.md'), 0o444);
  try {
    const failed = run('--dest', dest);
    assert.equal(failed.status, 1, 'read-only target must fail transaction preflight');
    assert.equal(fs.existsSync(live('retired-clean.txt')), true, 'retired file must survive failed transaction');
    assert.equal(fs.readFileSync(live('retired-clean.txt'), 'utf8'), 'retired installed file');
    assert.equal(Object.hasOwn(JSON.parse(fs.readFileSync(manifestFile, 'utf8')).files, 'retired-clean.txt'), true);
  } finally {
    fs.chmodSync(live('README.md'), 0o644);
  }

  const upgraded = run('--dest', dest);
  assert.equal(upgraded.status, 0, upgraded.stderr);
  assert.equal(fs.existsSync(live('retired-clean.txt')), false);
  assert.equal(fs.readFileSync(live('retired-original.txt'), 'utf8'), 'original before older install');
  assert.equal(fs.readFileSync(live('retired-edited.txt'), 'utf8'), 'user local modification');
  const after = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  for (const retired of ['retired-clean.txt', 'retired-original.txt', 'retired-edited.txt']) {
    assert.equal(Object.hasOwn(after.files, retired), false);
  }
  assert.equal(run('--dest', dest, '--check').status, 0);

  for (const unsafe of [
    '../escape.txt',
    '.factory-install/evil.txt',
    '.FACTORY-INSTALL/evil.txt',
    '.omp/evil.txt',
    '.OMP/evil.txt',
    'a//b.txt',
    'a\\b.txt',
  ]) {
    const poisoned = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
    poisoned.files[unsafe] = { installed: sha(cleanBytes), original: null };
    fs.writeFileSync(manifestFile, `${JSON.stringify(poisoned, null, 2)}\n`);
    const bad = run('--dest', dest);
    assert.equal(bad.status, 1, `must reject unsafe path ${unsafe}`);
    assert.match(bad.stderr, /invalid managed path/i);
    fs.writeFileSync(manifestFile, `${JSON.stringify(after, null, 2)}\n`);
  }
});

test('reinstalling A after a same-version update to B restores all managed bytes and a working CLI', (t) => {
  const { box, dest } = fixture(t);
  const candidate = path.join(box, 'B');
  const files = packageFiles(source);
  const sentinel = 'README.md';
  for (const file of files) {
    const copy = path.join(candidate, file);
    fs.mkdirSync(path.dirname(copy), { recursive: true });
    fs.copyFileSync(path.join(source, file), copy);
  }
  fs.appendFileSync(path.join(candidate, sentinel), '\n<!-- same-version B -->\n');
  const foreign = path.join(dest, 'extra.txt');
  fs.writeFileSync(foreign, 'foreign extra');

  const version = root => JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
  const hashes = root => new Map(files.map(file => [file, sha(fs.readFileSync(path.join(root, file)))]));
  const approvedVersion = version(source);
  const a = hashes(source);
  const b = hashes(candidate);
  assert.equal(version(candidate), approvedVersion);
  assert.deepEqual(files.filter(file => a.get(file) !== b.get(file)), [sentinel]);

  function installAndVerify(label, root, expected) {
    const result = runNode(path.join(root, 'install.mjs'), '--dest', dest);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(version(dest), approvedVersion);
    const installed = hashes(dest);
    assert.deepEqual(installed, expected);
    assert.equal(fs.readFileSync(foreign, 'utf8'), 'foreign extra');
    t.diagnostic(`${label} ${approvedVersion}, ${files.length} files, ${sentinel} SHA-256 ${installed.get(sentinel)}`);
    return installed;
  }

  installAndVerify('A', source, a);
  const updated = installAndVerify('B', candidate, b);
  assert.notEqual(updated.get(sentinel), a.get(sentinel));
  installAndVerify('A', source, a);

  const checked = run('--dest', dest, '--check');
  assert.equal(checked.status, 0, checked.stderr);
  const { ok, drift } = JSON.parse(checked.stdout);
  assert.equal(ok, true);
  assert.deepEqual(drift, []);
  const cli = runNode(path.join(dest, 'bin/factory.mjs'), '--version');
  assert.equal(cli.status, 0, cli.stderr);
  assert.equal(cli.stdout.trim(), approvedVersion);
});
