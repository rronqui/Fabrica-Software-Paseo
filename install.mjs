import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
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

// O lançador de desktop do Windows usa o mesmo ponto de entrada de adapters/paseo.mjs.
// Escolher o executável apenas durante a sondagem, sem interpretar um .cmd em shell.
function paseoRunner() {
  const env = { ...process.env };
  let desktop;
  function invoke(file, args, timeout) {
    return new Promise(resolve => {
      execFile(file, args, { env, timeout, shell: false, windowsHide: true, killSignal: 'SIGKILL',
        encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 }, (error, stdout) => {
        resolve({ code: error ? error.code : 0, stdout, stderr: '', timedOut: Boolean(error?.killed) });
      }).stdin?.end();
    });
  }
  return async (file, args, timeout) => {
    if (!desktop) {
      const reply = await invoke(file, args, timeout);
      if (process.platform !== 'win32' || reply.code !== 'ENOENT' || args[0] !== '--version'
          || !env.LOCALAPPDATA) return reply;
      const root = path.join(env.LOCALAPPDATA, 'Programs', 'Paseo');
      const resources = path.join(root, 'resources');
      desktop = {
        file: path.join(root, 'Paseo.exe'),
        prefix: ['--disable-warning=DEP0040',
          path.join(resources, 'app.asar.unpacked', 'dist', 'daemon', 'node-entrypoint-runner.js'),
          'node-script', path.join(resources, 'app.asar', 'node_modules', '@getpaseo', 'cli', 'dist', 'index.js')],
      };
      Object.assign(env, { ELECTRON_RUN_AS_NODE: '1', PASEO_NODE_ENV: 'production',
        PASEO_CLI: path.join(resources, 'bin', 'paseo.cmd') });
    }
    return invoke(desktop.file, [...desktop.prefix, ...args], timeout);
  };
}

const tell = line => process.stderr.write(line + '\n');

async function ask(choice, { host, version, others }) {
  const [word, question] = {
    install: ['instalar', 'Instalar e ativar o Monitor?'],
    update: ['atualizar', 'Trocar o registro pelo novo Monitor e recuperar a versão anterior se a troca falhar?'],
    reactivate: ['reativar', 'Reativar o Monitor?'],
    disable: ['desativar', 'Desativar apenas o Monitor neste host?'],
    rollback: ['reverter', 'Reverter a integração do Monitor, restaurando a anterior ou retirando o registro novo?'],
    global: ['ligar plugins', 'Ligar o suporte global a plugins?'],
  }[choice];
  tell(host + ' · Monitor da Fábrica ' + version + ' · cópia local verificada da instalação.');
  if (choice !== 'disable') tell('A ativação executa código local no host.');
  if (choice === 'global') {
    tell('Outros plugins que poderão iniciar (' + others.length + ') — ' + (others.join(', ') || 'nenhum'));
    tell('A chave global permanecerá ligada mesmo se a ativação do Monitor falhar.');
  }
  if (choice === 'rollback') tell('Sem confirmação, o registro e as cópias permanecem. A reversão dos arquivos continua.');
  const terminal = createInterface({ input: process.stdin, output: process.stderr, terminal: true });
  const cancel = new AbortController();
  const timer = setTimeout(() => cancel.abort(), 60_000);
  terminal.once('SIGINT', () => cancel.abort());
  terminal.once('close', () => cancel.abort());
  try {
    const answer = await terminal.question(question + ' Digite “' + word + '” para confirmar ou Enter para recusar. ',
      { signal: cancel.signal });
    return answer.trim().toLowerCase() === word;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
    terminal.close();
  }
}

async function optionalMonitor(mode, source, dest, files, desired, manifest) {
  if (!process.stdin.isTTY || !process.stdout.isTTY || !process.stderr.isTTY) return;
  try {
    if (mode === 'rollback') {
      if (manifest?.status !== 'installed') return;
      for (const [file, record] of Object.entries(manifest.files)) {
        if (record.original) snapshotBytes(dest, backupPath(record.original.batch, file), record.original);
      }
    }
    const prefix = 'plugins/fabrica-monitor/';
    const pairs = [];
    for (const file of files) {
      const hash = desired ? desired.get(file).hash : manifest.files[file]?.installed;
      const bytes = snapshotBytes(source, file, { hash });
      if (!bytes.equals(readQualityFile(dest, file))) throw Error('installation changed');
      if (file.startsWith(prefix)) pairs.push([file.slice(prefix.length), hash]);
    }
    const { manageMonitor } = await import('./core/monitor-install.mjs');
    const version = JSON.parse(readQualityFile(source, 'package.json')).version;
    tell(mode === 'install' ? 'Arquivos da Fábrica instalados e conferidos.' : 'Arquivos da Fábrica conferidos para reversão.');
    await manageMonitor({ mode, source, dest, version, revision: sha256(JSON.stringify(pairs)),
      filesOk: true, interactive: true, home: process.env.PASEO_HOME }, { run: paseoRunner(), ask, tell });
  } catch {
    tell('Monitor pendente. Confira a distribuição, a instalação e o registro no Paseo.');
  }
}

async function main(args) {
  const [flag, destination, mode, ...extra] = args;
  if (flag !== '--dest' || !destination?.trim() || destination.startsWith('--') || extra.length
    || (mode !== undefined && !['--check', '--rollback'].includes(mode))) {
    throw Error('Usage: node install.mjs --dest <existing directory> [--check|--rollback]');
  }
  const source = canonicalRoot(path.dirname(fileURLToPath(import.meta.url)));
  const root = canonicalRoot(destination);
  if (contains(root, source) || contains(source, root)) throw Error('installation destination must be separate from the source');
  checkedPath(root, '.factory-install/transactions', true);
  checkedPath(source, 'package.json');
  const files = packageFiles(source);
  // Uma única inspeção nativa para o pacote e o manifesto. Só arquivos
  // retirados de uma edição anterior precisam de uma segunda passagem.
  const live = snapshots(root, [...files, metadata]);
  const marker = live.get(metadata);
  const manifest = readManifest(root, marker);
  const retired = Object.keys(manifest?.files ?? {}).filter(file => !live.has(file));
  if (retired.length) {
    const extraTargets = snapshots(root, [...retired, metadata]);
    const checked = extraTargets.get(metadata);
    if (checked.hash !== marker.hash || checked.id !== marker.id) {
      throw Error('installation manifest changed during inspection');
    }
    for (const file of retired) live.set(file, extraTargets.get(file));
  }
  if (mode === '--rollback') {
    await optionalMonitor('rollback', source, root, files, null, manifest);
    return rollback(root, [...files, ...retired], live, manifest);
  }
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
  const outcome = install(source, root, desired, live, manifest);
  await optionalMonitor('install', source, root, files, desired, manifest);
  return outcome;
}

try {
  const result = await main(process.argv.slice(2));
  console.log(JSON.stringify(result));
  if (!result.ok) process.exitCode = 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
