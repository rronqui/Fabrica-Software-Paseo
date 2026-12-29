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

function readManifest(root, snapshot, file = metadata) {
  if (!snapshot.exists) return null;
  const manifest = JSON.parse(snapshotBytes(root, file, snapshot).toString('utf8'));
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

function install(source, root, desired, live, manifest, managed, restoring) {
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
    if (!restoring && before.exists && (!last || before.hash !== last.installed)) {
      const backup = backupPath(batch, file);
      const bytes = snapshotBytes(root, file, before);
      backups.push(backup);
      writes.push(writeOperation(root, backup, bytes, absent, { mode: 0o600 }));
      if (!last) original = { batch, hash: before.hash, mode: fs.lstatSync(before.target).mode & 0o777 };
    }
    const mode = destination.mode ?? (fs.lstatSync(checkedPath(source, file)).mode & 0o777);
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
  const next = restoring ?? { version: 1, status: 'installed', files: Object.fromEntries(records) };
  if (!restoring && (managed || (manifest?.status === 'installed' && manifest.editor === true))) next.editor = true;
  if (!restoring && manifest?.status === 'installed' && manifest.editor) {
    if (!changed.length) next.previous = manifest.previous;
    else if ([...previousFiles].every(([name, file]) => live.get(name)?.hash === file.installed)) {
      // Uma atualização limpa guarda somente a diferença e o manifesto anterior
      // na mesma transação que publica o motor novo.
      const marker = live.get(metadata);
      const modes = Object.create(null);
      for (const file of [metadata, ...changed.filter(name => previousFiles.has(name))]) {
        const backup = backupPath(batch, file);
        const before = live.get(file);
        const bytes = snapshotBytes(root, file, before);
        writes.push(writeOperation(root, backup, bytes, absent, { mode: 0o600 }));
        backups.push(backup);
        if (file !== metadata) modes[file] = fs.lstatSync(before.target).mode & 0o777;
      }
      next.previous = { batch, hash: marker.hash, modes };
    }
  }
  if (removals.length) {
    const intermediateFiles = Object.fromEntries([
      ...records,
      ...removals.map(file => [file, previousFiles.get(file)]),
    ]);
    const intermediate = { ...next, files: intermediateFiles };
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

// Conferir o lote completo antes de retirar o registro. Não misturar uma
// edição local subsequente com os módulos da revisão que será restaurada.
function prepareReturn(root) {
  const marker = snapshots(root, [metadata]).get(metadata);
  const current = readManifest(root, marker);
  const prior = current?.previous;
  if (current?.status !== 'installed' || !batchPattern.test(prior?.batch) || !hashPattern.test(prior.hash)) {
    throw Error('INCOMPATIBLE_ROLLBACK');
  }
  const target = readManifest(root, { exists: true, hash: prior.hash }, backupPath(prior.batch, metadata));
  if (target.status !== 'installed' || !target.editor) throw Error('INCOMPATIBLE_ROLLBACK');
  const files = new Set([...Object.keys(target.files), ...Object.keys(current.files)]);
  const live = snapshots(root, [...files, metadata]);
  if (live.get(metadata).hash !== marker.hash) throw Error('installation changed');
  const desired = new Map();
  for (const file of files) {
    const before = live.get(file);
    const old = target.files[file];
    if (before.hash !== (current.files[file]?.installed ?? old?.original?.hash ?? null)) throw Error('installation changed');
    if (!old) continue;
    const hash = old.installed;
    const saved = Object.hasOwn(prior.modes, file);
    const mode = saved ? prior.modes[file] : fs.lstatSync(before.target).mode & 0o777;
    if (!Number.isInteger(mode) || mode < 0 || mode > 0o777) throw Error('invalid backup mode');
    const bytes = snapshotBytes(root, saved ? backupPath(prior.batch, file) : file, { hash });
    desired.set(file, { bytes, hash, mode });
  }
  const version = JSON.parse(desired.get('package.json').bytes).version;
  const service = desired.get('core/project-service.mjs').hash;
  // Impressão da tag v0.15.0. O manifesto e os bytes de cada módulo já
  // foram conferidos acima. Reconhecer CRLF e LF sem executar o backup.
  const engine = [...desired.keys()].filter(name => /^(bin|core|config|adapters)\//.test(name)).sort();
  const reader = version === '0.15.0' && sha256(JSON.stringify(engine.map(name =>
    [name, sha256(desired.get(name).bytes.toString('utf8').replaceAll('\r\n', '\n'))]))) ===
    'a436102d5d2594ca9f6d17a249601829ca201fa3c7e86baccf30a112d6fb0409' ? version : undefined;
  return {
    version, service, reader,
    publish() {
      const { changed } = install(root, root, desired, live, current, true, target);
      const removed = changed.filter(file => !desired.has(file) && !current.files[file].original);
      return { removed, restored: changed.filter(file => !removed.includes(file)) };
    },
    verify() {
      snapshotBytes(root, metadata, { hash: sha256(manifestBytes(target)) });
      for (const [file, record] of desired) snapshotBytes(root, file, record);
    },
  };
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
    if (env.FABRICA_PASEO_CLI) {
      // O shim .cmd do npm exigiria shell. Usar a entrada Node do pacote
      // escolhido, sem tentar outro executável se a conferência falhar.
      const cli = env.FABRICA_PASEO_CLI;
      if (!path.isAbsolute(cli)) throw Error('INVALID_LAUNCHER');
      const root = canonicalRoot(path.dirname(path.dirname(cli)));
      const pkg = JSON.parse(readQualityFile(root, 'package.json'));
      if (pkg.name !== '@getpaseo/cli' || pkg.bin?.paseo !== 'bin/paseo'
        || checkedPath(root, 'bin/paseo') !== path.resolve(cli)) throw Error('INVALID_LAUNCHER');
      return invoke(process.execPath, [path.resolve(cli), ...args], timeout);
    }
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

async function ask(choice, { host, version, others }, editor = false) {
  const [word, question] = {
    install: ['instalar', 'Instalar e ativar o Monitor?'],
    update: ['atualizar', 'Trocar o registro pelo novo Monitor e recuperar a versão anterior se a troca falhar?'],
    reactivate: ['reativar', 'Reativar o Monitor?'],
    disable: ['desativar', 'Desativar apenas o Monitor neste host?'],
    rollback: editor ? ['reverter', 'Reverter o registro do editor neste host?'] : ['reverter', 'Reverter a integração do Monitor, restaurando a anterior ou retirando o registro novo?'],
    global: ['ligar plugins', 'Ligar o suporte global a plugins?'],
  }[choice];
  tell(host + (editor ? ' · Editor da Fábrica ' : ' · Monitor da Fábrica ') + version + ' · cópia local verificada da instalação.');
  if (choice !== 'disable') tell('A ativação executa código local no host.');
  if (choice === 'global') {
    tell('Outros plugins que poderão iniciar (' + others.length + ') — ' + (others.join(', ') || 'nenhum'));
    tell('A chave global permanecerá ligada mesmo se a ativação falhar. Outros plugins poderão executar código local.');
  }
  if (choice === 'rollback' && editor) tell('Sem confirmação, os arquivos serão preservados.');
  if (choice === 'rollback' && !editor) tell('Sem confirmação, o registro e as cópias permanecem. A reversão dos arquivos continua.');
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

const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY && process.stderr.isTTY);

function verifyInstalled(source, dest, files, desired, manifest) {
  if (!desired) {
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
  return sha256(JSON.stringify(pairs));
}

async function optionalMonitor(mode, source, dest, files, desired, manifest, managed = false) {
  if ((!interactive && !managed) || (mode === 'rollback' && manifest?.status !== 'installed')) return;
  try {
    const revision = verifyInstalled(source, dest, files, desired, manifest);
    const { manageMonitor } = await import('./core/monitor-install.mjs');
    const version = JSON.parse(readQualityFile(source, 'package.json')).version;
    tell(mode === 'install' ? 'Arquivos da Fábrica instalados e conferidos.' : 'Arquivos da Fábrica conferidos para reversão.');
    const home=process.env.PASEO_HOME;
    const result=await manageMonitor({ mode, source, dest, version, revision,
      filesOk: true, interactive, managed, home }, { run: paseoRunner(), ask, tell,
      verify: async (key,status) => (await import('./adapters/paseo.mjs')).probeMonitor(key,status.home,status) });
    if (managed && result.status !== 'active') tell('Monitor pendente. Confira o consentimento e a leitura do catálogo.');
    return result;
  } catch {
    tell('Monitor pendente. Confira a distribuição, a instalação e o registro no Paseo.');
    return {status:'pending'};
  }
}

async function editorIntegration(mode, source, dest, files, desired, manifest, terminal) {
  const version = JSON.parse(readQualityFile(source, 'package.json')).version;
  const { manageEditor } = await import('./core/monitor-install.mjs');
  tell('Binários antigos executados diretamente podem ignorar restrições por projeto.');
  const checkFiles = () => verifyInstalled(source, dest, files, desired, manifest);
  const unregistered = mode === 'rollback' && !fs.existsSync(checkedPath(dest, '.factory-install/config', true));
  // Sem executar um backup, só a restauração dos mesmos módulos conferidos
  // comprova que o motor continuará aplicando os documentos ativos.
  const original = file => manifest?.files[file]?.original;
  const compatible = mode === 'rollback' && files.filter(file => /^(?:bin|core|adapters|config)\//.test(file)
    || file === 'package.json').every(file => original(file)?.hash === manifest.files[file].installed);
  return manageEditor({ mode, source, dest, version, interactive: terminal, home: process.env.PASEO_HOME,
    checkFiles, unregistered, compatible, prepareReturn: () => prepareReturn(dest) }, { run: paseoRunner(), ask: (action, info) => ask(action, info, true), tell });
}

async function main(args) {
  const [flag, destination, mode, ...extra] = args;
  if (flag !== '--dest' || !destination?.trim() || destination.startsWith('--') || extra.length
    || (mode !== undefined && !['--check', '--rollback', '--paseo'].includes(mode))) {
    throw Error('Usage: node install.mjs --dest <existing directory> [--check|--rollback|--paseo]');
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
    let editor;
    const managed = manifest?.editor || fs.existsSync(checkedPath(root, '.factory-install/config', true));
    if (manifest?.status === 'installed' && (managed || manifest.files['core/project-store.mjs'])) {
      if (!managed) {
        const { activeDocuments } = await import('./core/project-store.mjs');
        if (activeDocuments() !== 0) {
          tell('Retorno bloqueado. Confira as personalizações ativas antes de retirar o motor.');
          editor = { status: 'pending', reason: 'ACTIVE_DOCUMENTS' };
        }
      } else editor = await editorIntegration('rollback', source, root, files, null, manifest, interactive);
      if (editor?.filesRestored) {
        return { ok: true, mode: 'rollback', editor, restored: editor.filesRestored, removed: editor.filesRemoved, preserved: [] };
      }
      if (editor && editor.status !== 'reverted') {
        return { ok: true, mode: 'rollback', editor, restored: [], removed: [], preserved: Object.keys(manifest.files) };
      }
    }
    await optionalMonitor('rollback', source, root, files, null, manifest);
    const outcome = rollback(root, [...files, ...retired], live, manifest);
    if (editor) outcome.editor = editor;
    return outcome;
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
  const managed = mode === '--paseo' || (interactive && desired.has('plugins/fabrica-config/paseo-plugin.json'));
  if (managed) tell('A instalação integra fabrica-config e fabrica-monitor, que executam código local no host do Paseo.');
  const outcome = install(source, root, desired, live, manifest, managed);
  if (managed) outcome.editor = await editorIntegration('install', source, root, files, desired, manifest, !mode && interactive);
  if (outcome.editor?.filesRestored) outcome.changed = [];
  else if (managed && desired.has('plugins/fabrica-monitor/paseo-plugin.json')) {
    outcome.monitor=await optionalMonitor('install', source, root, files, desired, manifest, true);
  } else if (!mode) await optionalMonitor('install', source, root, files, desired, manifest);
  return outcome;
}

try {
  const result = await main(process.argv.slice(2));
  console.log(JSON.stringify(result));
  if (!result.ok) process.exitCode = 1;
  else if (result.editor?.status === 'pending' || (result.monitor && result.monitor.status !== 'active')) process.exitCode = 2;
} catch (error) {
  if (process.argv.includes('--paseo')) console.log(JSON.stringify({ ok: false, mode: 'install' }));
  console.error(error.message);
  process.exitCode = 1;
}
