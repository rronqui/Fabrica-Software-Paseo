import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const installer = fileURLToPath(new URL('../install.mjs', import.meta.url));
const source = path.dirname(installer);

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
  const result = spawnSync(process.execPath, [installer, ...args], { encoding: 'utf8', timeout: 90_000, windowsHide: true });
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
