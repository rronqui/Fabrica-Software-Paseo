import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { packageFiles } from './core/package.mjs';
import { inspectTargets, transact } from './tdd-orchestrator/lib/fs-transaction/index.mjs';
import { readQualityFile } from './tdd-orchestrator/lib/quality.mjs';

const metadata = '.factory-install/manifest.json';
const backupPath = (batch, file) => `.factory-install/backups/${batch}/${file}`;
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const hashPattern = /^[a-f0-9]{64}$/;
const batchPattern = /^[a-f0-9-]{36}$/;
const absent = { exists: false, id: null, hash: null };

function canonicalRoot(directory) {
  const root = path.resolve(directory);
  const stat = fs.lstatSync(root);
  if (!stat.isDirectory() || path.relative(root, fs.realpathSync.native(root))) {
    throw Error('installation root must be an existing real directory');
  }
  return root;
}

function contains(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function checkedPath(root, relative, expectDirectory = false) {
  const segments = relative.split('/');
  let current = root;
  for (const [index, segment] of segments.entries()) {
    const aliases = fs.readdirSync(current).filter(name => name.toLowerCase() === segment.toLowerCase());
    if (!aliases.length) break;
    if (aliases.length !== 1 || aliases[0] !== segment) throw Error(`noncanonical path alias: ${relative}`);
    current = path.join(current, segment);
    const stat = fs.lstatSync(current);
    const directory = expectDirectory || index < segments.length - 1;
    if (stat.isSymbolicLink() || (directory ? !stat.isDirectory() : !stat.isFile() || stat.nlink !== 1)) {
      throw Error(`link or incompatible path: ${relative}`);
    }
  }
  return path.join(root, ...segments);
}

function snapshots(root, files) {
  const targets = files.map(file => checkedPath(root, file));
  const { targets: entries } = inspectTargets(targets, { home: root });
  return new Map(files.map((file, index) => [file, entries[index]]));
}

function snapshotBytes(root, file, snapshot) {
  const bytes = readQualityFile(root, file);
  if (sha256(bytes) !== snapshot.hash) throw Error(`file changed during inspection: ${file}`);
  return bytes;
}

function writeOperation(root, file, content, previous, options = {}) {
  return {
    target: checkedPath(root, file), content, retainBackup: false,
    expectedTarget: previous, expectedParent: previous.parent, ...options,
  };
}

function safeManagedPath(file) {
  if (typeof file !== 'string' || !file || file.startsWith('/') || file.endsWith('/') || file.includes('\\') || file.includes('//')) {
    return false;
  }
  const segments = file.split('/');
  if (segments.some(segment => !segment || segment === '.' || segment === '..')) return false;
  const rootDir = segments[0].toLowerCase();
  return rootDir !== '.factory-install' && rootDir !== '.omp';
}

function readManifest(root, snapshot) {
  if (!snapshot.exists) return null;
  const manifest = JSON.parse(snapshotBytes(root, metadata, snapshot).toString('utf8'));
  if (manifest?.version !== 1 || !['installed', 'rolling-back', 'rolled-back'].includes(manifest.status)
    || !manifest.files || Object.getPrototypeOf(manifest.files) !== Object.prototype) throw Error('invalid installation manifest');
  const seen = new Set();
  for (const [file, record] of Object.entries(manifest.files)) {
    const key = typeof file === 'string' ? file.toLowerCase() : '';
    if (!safeManagedPath(file) || seen.has(key) || !record || typeof record.installed !== 'string' || !hashPattern.test(record.installed)) {
      throw Error(`invalid managed path in installation manifest: ${file}`);
    }
    seen.add(key);
    const { original } = record;
    if (original !== null && (!original || typeof original.batch !== 'string' || !batchPattern.test(original.batch)
      || typeof original.hash !== 'string' || !hashPattern.test(original.hash)
      || !Number.isInteger(original.mode) || original.mode < 0 || original.mode > 0o777)) {
      throw Error(`invalid original backup in installation manifest: ${file}`);
    }
  }
  return manifest;
}

const manifestBytes = manifest => Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`);

function saveManifest(root, previous, manifest) {
  return writeOperation(root, metadata, manifestBytes(manifest), previous, { mode: 0o600 });
}

function install(source, root, desired, live, manifest) {
  if (manifest?.status === 'rolling-back') throw Error('finish the rollback before reinstalling');
  const previousFiles = new Map(Object.entries(manifest?.status === 'installed' ? manifest.files : {}));
  const batch = randomUUID();
  const records = new Map();
  const backups = [];
  const writes = [];
  const changed = [];
  const removals = [];
  for (const [file, destination] of desired) {
    const before = live.get(file);
    const last = previousFiles.get(file);
    const equal = before.hash === destination.hash;
    let original = last?.original ?? null;
    if (before.exists && (!last || before.hash !== last.installed)) {
      const backup = backupPath(batch, file);
      const bytes = snapshotBytes(root, file, before);
      backups.push(backup);
      writes.push(writeOperation(root, backup, bytes, absent, { mode: 0o600 }));
      if (!last) original = { batch, hash: before.hash, mode: fs.lstatSync(before.target).mode & 0o777 };
    }
    const mode = fs.lstatSync(checkedPath(source, file)).mode & 0o777;
    writes.push(writeOperation(root, file, destination.bytes, before, { mode, verify: equal }));
    records.set(file, { installed: destination.hash, original });
    if (!equal) changed.push(file);
  }
  for (const [file, last] of previousFiles) {
    if (desired.has(file)) continue;
    const before = live.get(file);
    if (!before?.exists || before.hash !== last.installed) continue;
    if (last.original) {
      const { batch: origBatch, hash, mode } = last.original;
      const bytes = snapshotBytes(root, backupPath(origBatch, file), { hash });
      writes.push(writeOperation(root, file, bytes, before, { mode }));
    } else {
      removals.push(file);
    }
    changed.push(file);
  }
  const next = { version: 1, status: 'installed', files: Object.fromEntries(records) };
  if (removals.length) {
    const intermediateFiles = Object.fromEntries([
      ...records,
      ...removals.map(file => [file, previousFiles.get(file)]),
    ]);
    const intermediate = { version: 1, status: 'installed', files: intermediateFiles };
    writes.push(saveManifest(root, live.get(metadata), intermediate));
    transact(writes, { home: root });
    const afterCommit = snapshots(root, [metadata]);
    const marker = afterCommit.get(metadata);
    if (marker.hash !== sha256(manifestBytes(intermediate))) throw Error('installation changed during retired file cleanup');
    const area = checkedPath(root, '.factory-install', true);
    const quarantine = fs.mkdtempSync(path.join(area, 'retire-'));
    try {
      for (const file of removals) {
        snapshotBytes(root, metadata, marker);
        removeInstalled(root, file, live.get(file), quarantine);
      }
    } finally {
      if (fs.readdirSync(quarantine).length === 0) fs.rmdirSync(quarantine);
    }
    transact([saveManifest(root, marker, next)], { home: root });
  } else if (changed.length || JSON.stringify(manifest) !== JSON.stringify(next)) {
    writes.push(saveManifest(root, live.get(metadata), next));
    transact(writes, { home: root });
  }
  return { ok: true, mode: 'install', changed, backups };
}

// The shared transaction handles publication and restoration. Its API has no removal operation.
function removeInstalled(root, file, expected, quarantine) {
  const target = checkedPath(root, file);
  const stat = fs.lstatSync(target, { bigint: true });
  snapshotBytes(root, file, expected);
  const current = fs.lstatSync(target, { bigint: true });
  if (stat.dev !== current.dev || stat.ino !== current.ino) throw Error(`file changed before rollback: ${file}`);
  const moved = path.join(canonicalRoot(quarantine), randomUUID());
  fs.renameSync(target, moved);
  try {
    const retained = fs.lstatSync(moved, { bigint: true });
    const relative = path.relative(root, moved).split(path.sep).join('/');
    if (stat.dev !== retained.dev || stat.ino !== retained.ino) throw Error(`file changed during rollback: ${file}`);
    snapshotBytes(root, relative, expected);
  } catch (error) {
    // An exclusive link restores the displaced entry without replacing a foreign successor.
    try { fs.linkSync(moved, checkedPath(root, file)); fs.unlinkSync(moved); }
    catch { throw Error(`rollback preserved a conflicting file at ${moved}`, { cause: error }); }
    throw error;
  }
  fs.unlinkSync(moved);
}

function rollback(root, files, live, manifest) {
  const outcome = { ok: true, mode: 'rollback', restored: [], removed: [], preserved: [] };
  if (!manifest || manifest.status === 'rolled-back') return outcome;
  if (manifest.status === 'installed') {
    manifest = { ...manifest, status: 'rolling-back' };
    transact([saveManifest(root, live.get(metadata), manifest)], { home: root });
    live = snapshots(root, [...files, metadata]);
    if (live.get(metadata).hash !== sha256(manifestBytes(manifest))) throw Error('installation changed during rollback');
  }
  const marker = live.get(metadata);
  const restores = [];
  const removals = [];
  for (const [file, record] of Object.entries(manifest.files)) {
    const current = live.get(file);
    if (current.hash !== record.installed) {
      if (current.hash !== (record.original?.hash ?? null)) outcome.preserved.push(file);
      continue;
    }
    if (!record.original) {
      removals.push(file);
      continue;
    }
    const { batch, hash, mode } = record.original;
    const backup = backupPath(batch, file);
    const bytes = snapshotBytes(root, backup, { hash });
    if (hash !== current.hash) restores.push(writeOperation(root, file, bytes, current, { mode }));
    outcome.restored.push(file);
  }
  if (restores.length) {
    restores.push(writeOperation(root, metadata, snapshotBytes(root, metadata, marker), marker, { verify: true }));
    transact(restores, { home: root });
  }
  if (removals.length) {
    const area = checkedPath(root, '.factory-install', true);
    const quarantine = fs.mkdtempSync(path.join(area, 'rollback-'));
    try {
      for (const file of removals) {
        snapshotBytes(root, metadata, marker);
        removeInstalled(root, file, live.get(file), quarantine);
        outcome.removed.push(file);
      }
    } finally {
      if (fs.readdirSync(quarantine).length === 0) fs.rmdirSync(quarantine);
    }
  }
  transact([saveManifest(root, marker, { ...manifest, status: 'rolled-back' })], { home: root });
  return outcome;
}

function main(args) {
  const [flag, destination, mode, ...extra] = args;
  if (flag !== '--dest' || !destination?.trim() || destination.startsWith('--') || extra.length
    || (mode !== undefined && !['--check', '--rollback'].includes(mode))) {
    throw Error('Usage: node install.mjs --dest <existing directory> [--check|--rollback]');
  }
  const source = canonicalRoot(path.dirname(fileURLToPath(import.meta.url)));
  const root = canonicalRoot(destination);
  if (contains(root, source) || contains(source, root)) throw Error('installation destination must be separate from the source');
  checkedPath(root, '.omp/install-transactions', true);
  checkedPath(source, 'package.json');
  const files = packageFiles(source);
  const initialMeta = snapshots(root, [metadata]);
  const manifest = readManifest(root, initialMeta.get(metadata));
  const managedFiles = [...new Set([...files, ...Object.keys(manifest?.files ?? {})])];
  const live = snapshots(root, [...managedFiles, metadata]);
  if (live.get(metadata).hash !== initialMeta.get(metadata).hash || live.get(metadata).id !== initialMeta.get(metadata).id) {
    throw Error('installation manifest changed during inspection');
  }
  if (mode === '--rollback') return rollback(root, managedFiles, live, manifest);
  const desired = new Map(files.map(file => {
    const bytes = readQualityFile(source, file);
    return [file, { bytes, hash: sha256(bytes) }];
  }));
  if (mode === '--check') {
    const drift = files.filter(file => live.get(file).hash !== desired.get(file).hash);
    if (manifest?.status === 'installed') {
      for (const [file, record] of Object.entries(manifest.files)) {
        if (!desired.has(file) && live.get(file).exists && live.get(file).hash === record.installed) drift.push(file);
      }
    }
    return { ok: drift.length === 0, mode: 'check', drift };
  }
  return install(source, root, desired, live, manifest);
}

try {
  const result = main(process.argv.slice(2));
  console.log(JSON.stringify(result));
  if (!result.ok) process.exitCode = 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
