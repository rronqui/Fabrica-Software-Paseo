import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { packageFiles } from './package.mjs';
import { readQualityFile } from '../tdd-orchestrator/lib/quality.mjs';

const monitor = { id: 'fabrica-monitor', area: '.factory-install/monitor/' };
const editor = { id: 'fabrica-config', area: '.factory-install/config/' };
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const digest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const version = value => typeof value === 'string' && /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.+-]+)?$/.test(value);
const publicId = value => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value);
const steps = ['prepared', 'global', 'registered', 'running', 'disabled', 'restored'];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const json = bytes => JSON.parse(bytes.toString('utf8'));
const copyPath = (dest, revision, area) => path.join(dest, area, revision);

function requireProof(condition) {
  if (!condition) throw Error('Conferência inconclusiva do plugin');
}

function realRoot(root) {
  requireProof(path.isAbsolute(root) && root === path.resolve(root) && fs.lstatSync(root).isDirectory()
    && !path.relative(root, fs.realpathSync.native(root)));
}

const revisionOf = entries => sha(JSON.stringify([...entries].map(([name, bytes]) => [name, sha(bytes)])));

function verifyPlugin(entries, revision, id) {
  requireProof(revisionOf(entries) === revision);
  const required = id === editor.id ? ['server/engine.js', 'server/version.ts', 'server/binding.ts'] : ['server/reader.js'];
  const manifest = json(entries.get('paseo-plugin.json'));
  const pkg = json(entries.get('package.json'));
  requireProof(manifest.id === id && !Object.hasOwn(manifest, 'permissions')
    && version(manifest.version) && pkg.version === manifest.version && pkg.name === id
    && pkg.type === 'module' && manifest.client === 'index.client.tsx' && manifest.server === 'index.server.ts'
    && [manifest.client, manifest.server, ...required, 'shared/contract.ts'].every(name => entries.get(name)?.length));
  return manifest.version;
}

// A lista explícita da distribuição é a única fonte de código para a cópia.
function editorBinding(dest, version, service = sha(readQualityFile(dest, 'core/project-service.mjs'))) {
  const cli = path.join(dest, 'bin', 'factory.mjs');
  const profile = sha(fs.realpathSync.native(homedir()));
  return Buffer.from('export default ' + JSON.stringify({ cli, profile, version, service }) + ' as const;\n');
}

function distribution(input) {
  const { source, dest, version: expected, plugin: { id } } = input;
  const prefix = 'plugins/' + id + '/';
  realRoot(source);
  realRoot(dest);
  for (const [base, other] of [[source, dest], [dest, source]]) {
    const rel = path.relative(base, other);
    requireProof(path.isAbsolute(rel) || rel.startsWith('..' + path.sep));
  }
  requireProof(version(expected));
  const metadata = readQualityFile(source, 'package.json');
  requireProof(json(metadata).version === expected && metadata.equals(readQualityFile(dest, 'package.json')));
  const entries = new Map();
  for (const file of packageFiles(source)) {
    if (!file.startsWith(prefix)) continue;
    const bytes = readQualityFile(source, file);
    requireProof(bytes.equals(readQualityFile(dest, file)));
    entries.set(file.slice(prefix.length), bytes);
  }
  if (id === editor.id) {
    for (const file of ['core/project-service.mjs', 'bin/factory.mjs']) {
      requireProof(readQualityFile(source, file).equals(readQualityFile(dest, file)));
    }
    const minimum = json(entries.get('paseo-plugin.json')).requirements?.paseo;
    requireProof(entries.has('server/binding.ts') && /^>=\d+\.\d+\.\d+$/.test(minimum));
    input.minimum = minimum.slice(2);
    entries.set('server/binding.ts', editorBinding(dest, expected));
    input.revision ??= revisionOf(entries);
  }
  requireProof(verifyPlugin(entries, input.revision, id) === expected);
  return entries;
}

function verifyTree(root, revision, id) {
  realRoot(root);
  const files = [];
  function visit(dir) {
    const names = fs.readdirSync(path.join(root, dir));
    requireProof(names.length > 0);
    for (const name of names) {
      requireProof(/^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(name) && name.toLowerCase() !== 'node_modules');
      const relative = dir + name;
      const stat = fs.lstatSync(path.join(root, relative));
      if (stat.isDirectory() && !stat.isSymbolicLink()) visit(relative + '/');
      else {
        requireProof(stat.isFile() && stat.nlink === 1);
        files.push(relative);
      }
    }
  }
  visit('');
  return verifyPlugin(new Map(files.sort().map(file => [file, readQualityFile(root, file)])), revision, id);
}

const identity = stat => stat.dev + ':' + stat.ino;

// Manter as identidades entre consultas e decisões. Só criar um nível por vez,
// sob o pai já conferido. Um nome ausente também não pode ser um alias curto.
function storage(dest, { area, id }) {
  const pins = new Map();
  const created = new Set();
  function inspect(relative, directory, create = false) {
    realRoot(dest);
    let current = dest;
    const parts = relative.split('/');
    for (let i = -1; i < parts.length; i++) {
      const folder = directory || i < parts.length - 1;
      if (i >= 0) {
        const part = parts[i];
        const matches = fs.readdirSync(current).filter(n => n.toLowerCase() === part.toLowerCase());
        current = path.join(current, part);
        if (!matches.length) {
          const parent = path.dirname(current);
          realRoot(parent);
          requireProof(identity(fs.lstatSync(parent, { bigint: true })) === pins.get(parent));
          requireProof(!pins.has(current) && !fs.lstatSync(current, { throwIfNoEntry: false }));
          if (!create) return null;
          requireProof(folder);
          fs.mkdirSync(current, { mode: 0o700 });
          created.add(current);
        } else requireProof(matches.length === 1 && matches[0] === part);
      }
      const stat = fs.lstatSync(current, { bigint: true });
      requireProof(!stat.isSymbolicLink() && (folder ? stat.isDirectory() : stat.isFile() && stat.nlink === 1n));
      const key = identity(stat);
      if (!folder) return key;
      requireProof(!pins.has(current) || pins.get(current) === key);
      pins.set(current, key);
    }
    requireProof(!path.relative(current, fs.realpathSync.native(current)));
    return pins.get(current);
  }

  // Os temporários são privados e exclusivos. Na compensação, nunca percorrer
  // recursivamente uma árvore que possa ter recebido entradas de terceiros.
  function stage(publish) {
    const owned = new Map();
    function write(file, bytes) {
      inspect(path.posix.dirname(file), true, true);
      requireProof(inspect(file, false) === null);
      const fd = fs.openSync(path.join(dest, file), 'wx', 0o600);
      try {
        const key = identity(fs.fstatSync(fd, { bigint: true }));
        owned.set(file, { key, bytes });
        requireProof(inspect(file, false) === key);
        fs.writeFileSync(fd, bytes);
        requireProof(inspect(file, false) === key);
        return key;
      } finally { fs.closeSync(fd); }
    }
    try {
      publish(write);
    } catch (error) {
      for (const [file, { key, bytes }] of owned) {
        try {
          if (inspect(file, false) === key && bytes.equals(readQualityFile(dest, file))
            && inspect(file, false) === key) fs.unlinkSync(path.join(dest, file));
        } catch { /* Preservar em caso de conflito. */ }
      }
      throw error;
    }
  }

  function publishCopy(revision, entries, confirm) {
    const target = area + revision;
    const temp = area + 'stage-' + randomUUID();
    const root = path.join(dest, temp);
    inspect(area.slice(0, -1), true, true);
    fs.mkdirSync(root, { mode: 0o700 });
    created.add(root);
    const key = inspect(temp, true);
    try {
      stage(write => {
        for (const [name, bytes] of entries) write(temp + '/' + name, bytes);
        verifyTree(root, revision, id);
        confirm();
        requireProof(inspect(temp, true) === key && inspect(target, true) === null);
        fs.renameSync(root, path.join(dest, target));
      });
    } catch (error) {
      for (const dir of [...created].reverse()) {
        if (dir !== root && !dir.startsWith(root + path.sep)) continue;
        try {
          const relative = path.relative(dest, dir).split(path.sep).join('/');
          if (inspect(relative, true) === pins.get(dir)) fs.rmdirSync(dir);
        } catch { /* Diretório não vazio ou substituído. */ }
      }
      throw error;
    }
    requireProof(inspect(target, true) === key);
  }
  return { inspect, stage, publishCopy };
}

function journal(dest, hostKey, plugin) {
  const { area, id } = plugin;
  const { inspect, stage, publishCopy } = storage(dest, plugin);
  const file = area + 'receipts/' + hostKey + '.json';
  const target = path.join(dest, file);
  let key = inspect(file, false);
  let last = key && readQualityFile(dest, file);
  requireProof(inspect(file, false) === key);
  const record = last && json(last);
  if (last) {
    requireProof(record?.version === 1 && record.hostKey === hostKey && record.pluginId === id
      && digest(record.revision) && (record.previous === null || digest(record.previous))
      && record.previous !== record.revision && [true, false, null].includes(record.wasEnabled)
      && steps.includes(record.step) && Object.keys(record).length === 7);
  }

  function confirm() {
    requireProof(inspect(file, false) === key);
    if (last) requireProof(last.equals(readQualityFile(dest, file)) && inspect(file, false) === key);
  }

  function hasCopy(revision) {
    requireProof(digest(revision));
    return inspect(area + revision, true) !== null;
  }

  function verifyCopy(revision) {
    requireProof(hasCopy(revision));
    const actual = verifyTree(copyPath(dest, revision, area), revision, id);
    requireProof(hasCopy(revision));
    return actual;
  }

  function own(row) {
    if (!row) return null;
    const revision = path.basename(row.path);
    requireProof(row.id === id && !row.required && row.source === 'directory' && digest(revision)
      && row.path === copyPath(dest, revision, area));
    const actual = verifyCopy(revision);
    requireProof(row.version === undefined || row.version === actual);
    if (id === editor.id) {
      // Uma atualização pode trocar a versão e o serviço, nunca o perfil
      // que administra a cópia nem a CLI à qual ela está vinculada.
      const content = readQualityFile(copyPath(dest, revision, area), 'server/binding.ts');
      const match = /^export default (.+) as const;\n$/.exec(content.toString());
      const service = match && JSON.parse(match[1]).service;
      requireProof(digest(service) && content.equals(editorBinding(dest, actual, service)));
    }
    return { revision, version: actual };
  }

  // A cópia completa precede o recibo. Mesmo se o recibo falhar, uma revisão
  // publicada é imutável e pode estar em uso. Só descartar temporários próprios.
  function save({ revision, previous, wasEnabled }, step, entries) {
    confirm();
    const content = Buffer.from(JSON.stringify({ version: 1, hostKey, pluginId: id,
      revision, previous, wasEnabled, step }) + '\n');
    if (entries && !hasCopy(revision)) publishCopy(revision, entries, confirm);
    if (last?.equals(content)) {
      verifyCopy(revision);
      return;
    }
    stage(write => {
      const temp = file + '.' + randomUUID() + '.tmp';
      const next = write(temp, content);
      verifyCopy(revision);
      requireProof(content.equals(readQualityFile(dest, temp)));
      confirm();
      requireProof(inspect(temp, false) === next);
      fs.renameSync(path.join(dest, temp), target);
      key = next;
      last = content;
      confirm();
    });
  }
  return { record, confirm, save, own, verifyCopy, hasCopy };
}

export function localIdentity(status, home) {
  const explicit = status.local === true && status.running === true;
  const daemon = status.localDaemon === 'running' && status.connectedDaemon === 'reachable';
  requireProof(publicId(status.serverId) && (explicit || daemon)
    && (status.local === undefined || status.local === true)
    && (status.running === undefined || status.running === true)
    && (status.localDaemon === undefined || daemon) && (status.connectedDaemon === undefined || daemon)
    && (!home || status.home === home));
  if (daemon) requireProof(version(status.daemonVersion) && status.listen !== undefined);
  if (status.version !== undefined) requireProof(version(status.version));
  if (status.daemonVersion !== undefined) {
    requireProof(daemon && (status.version === undefined || status.version === status.daemonVersion));
  }
  realRoot(status.home);
  if (status.host !== undefined) {
    requireProof(status.host === status.serverId || (typeof status.host === 'string'
      && /^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/.test(status.host)));
  }
  if (status.listen !== undefined) {
    requireProof(typeof status.listen === 'string' && /^(?:127\.0\.0\.1|localhost|\[::1\]):[1-9]\d{0,4}$/.test(status.listen)
      && Number(status.listen.split(':').at(-1)) <= 65535);
  }
  return sha(JSON.stringify([status.serverId, status.home]));
}

function pluginOrigin({ id: key, source, name, path: location, installation }, id) {
  if (installation === undefined) {
    requireProof(source === 'directory');
    return { source };
  }
  const origin = installation?.identity;
  const text = value => typeof value === 'string' && value.trim() && !value.includes('\0');
  requireProof(origin && (source === undefined || source === origin.kind)
    && (name === undefined && key !== id || text(name)));
  if (origin.kind === 'directory') {
    requireProof(origin.path === location);
    return { source: origin.kind };
  }

  // Git e npm identificam apenas terceiros. A origem participa da reconferência
  // sem levar endereços ou nomes de pacotes ao aviso de consentimento.
  const { kind, remote, packageName, pluginPath, registry } = origin;
  requireProof((key !== id || id === editor.id) && origin.path === undefined
    && ((kind === 'git' && text(remote) && packageName === undefined)
      || (kind === 'npm' && text(packageName) && remote === undefined))
    && (pluginPath === undefined || (typeof pluginPath === 'string' && !pluginPath.includes('\0')))
    && (registry === undefined || (text(registry?.url) && text(registry?.id))));
  return { source: kind, identity: sha(JSON.stringify([remote, packageName, pluginPath, registry?.url, registry?.id])) };
}

function inventory(rows, id) {
  requireProof(Array.isArray(rows));
  const seen = new Set();
  return rows.map(row => {
    const { id: key, enabled, required, path: location, status, version } = row;
    requireProof(publicId(key) && !seen.has(key) && typeof enabled === 'boolean'
      && typeof required === 'boolean' && publicId(status)
      && typeof location === 'string' && path.isAbsolute(location) && !location.includes('\0'));
    seen.add(key);
    return { id: key, enabled, required, ...pluginOrigin(row, id), path: location, status, version };
  }).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

function configuredPlugins(config) {
  if (typeof config === 'boolean') return config;
  requireProof(config?.source === 'configured' && config.path === 'pluginsEnabled');
  if (config.set === true) {
    requireProof(typeof config.value === 'boolean');
    return config.value;
  }
  requireProof(config.set === false && !Object.hasOwn(config, 'value'));
  return undefined;
}

function hostClient(io, input, result) {
  const { home: requestedHome, plugin: { id } } = input;
  let cliVersion;
  let home = requestedHome && path.isAbsolute(requestedHome) ? path.resolve(requestedHome) : requestedHome;
  let key;
  let global;
  let changingGlobal = false;
  let endpoint;
  let localStatus;
  const run = args => io.run('paseo', home ? ['--home', home, ...args] : args, 5000);
  async function read(args) {
    const response = await run(args);
    requireProof(response.code === 0 && response.timedOut === false && response.stdout.trim());
    return JSON.parse(response.stdout);
  }
  async function identify() {
    result.host = 'unavailable';
    const status = await read(['status', '--json']);
    const next = localIdentity(status, home);
    const binding = [status.host, status.listen, status.version, status.daemonVersion];
    requireProof(!key || (key === next && same(endpoint, binding)));
    endpoint = binding;
    localStatus = status;
    key = next;
    home = status.home;
    result.host = 'local';
    if (id === editor.id || input.managed) {
      const minimum = input.minimum ?? '0.22.4';
      const supported = v => /^\d+\.\d+\.\d+$/.test(v) && v.localeCompare(minimum, 'en', { numeric: true }) >= 0;
      if (!supported(status.daemonVersion ?? status.version) || !supported(cliVersion)) throw Error('INCOMPATIBLE_HOST');
    }
    return status.daemonVersion;
  }
  async function inspect() {
    global = undefined;
    const daemonVersion = await identify();
    global = configuredPlugins(await read(['daemon', 'config', 'get', 'pluginsEnabled']));
    if (changingGlobal && global !== undefined) result.globalChanged = global;
    const rows = inventory(await read(['plugin', 'ls', '--json']), id);
    if (id === editor.id && global === undefined && rows.every(row => row.status === 'disabled')) global = false;
    if (global === undefined) {
      // Só nesta versão a ausência da chave foi confirmada com plugins elegíveis parados.
      requireProof(cliVersion === '0.22.4' && daemonVersion === cliVersion
        && rows.some(row => row.enabled)
        && rows.every(row => row.status === 'disabled' && row.source === 'directory'));
      global = false;
    }
    return { global, plugin: rows.find(row => row.id === id) ?? null,
      others: rows.filter(row => row.id !== id).map(({ status, ...preference }) => preference) };
  }
  async function connect() {
    if (home !== undefined) realRoot(home);
    const cli = await io.run('paseo', ['--version'], 5000);
    requireProof(cli.code === 0 && cli.timedOut === false);
    cliVersion = cli.stdout.trim().replace(/^(?:paseo\s+)?v?/i, '');
    requireProof(version(cliVersion));
    return inspect();
  }
  async function effect(args) {
    changingGlobal = args[0] === 'daemon' || args[0] === 'reload';
    result.enabled = result.running = result.version = null;
    let response;
    try { response = await run(args); } catch { /* A resposta pode ter se perdido. */ }
    const observed = await inspect();
    changingGlobal = false;
    return { response, observed };
  }
  async function exact() {
    const rows = inventory(await read(['plugin', 'ls', id, '--json']), id);
    requireProof(rows.length === 1 && rows[0].id === id);
    return rows[0];
  }
  return {
    connect, inspect, effect, exact,
    get key() { return key; },
    get localStatus() { return localStatus; },
    get label() { return ['Paseo local', endpoint[1], key.slice(0, 12)].filter(Boolean).join(' · '); },
    get global() { return global; },
  };
}

async function integrate(input, io, host, result) {
  const rollback = input.mode === 'rollback';
  distribution(input);
  const { dest, revision, plugin } = input;
  const { id, area } = plugin;
  const automatic = plugin === editor;
  let recovery;
  function prepareRecovery(rev) {
    const prior = input.prepareReturn();
    const bytes = readQualityFile(copyPath(dest, rev, area), 'server/binding.ts');
    if (!bytes.equals(editorBinding(dest, prior.version, prior.service))) throw Error('INCOMPATIBLE_ROLLBACK');
    recovery = prior;
  }
  if (automatic) result.expectedRevision = revision;
  result.host = 'unavailable';
  let state = await host.connect();
  if (automatic) result.reason = 'ORIGIN_CONFLICT';
  const receipt = journal(dest, host.key, plugin);
  const record = receipt.record;
  if (automatic && rollback) {
    const receipts = fs.readdirSync(path.join(dest, area, 'receipts'));
    requireProof(record && receipts.length === 1 && receipts[0] === host.key + '.json');
  }
  const original = report(state.plugin, await verifyRegistration(state.plugin));
  // Após interrupção entre a preparação e a remoção, o host ainda pode usar a anterior.
  requireProof(!original || (record && (original === record.revision
    || (['prepared', 'global'].includes(record.step) && original === record.previous))));
  const awaitingProbe = !automatic && input.managed && original === revision && record?.revision === revision &&
    ['prepared', 'global', 'registered'].includes(record.step);
  const interrupted = (!original || awaitingProbe) && record?.revision === revision && record.previous
    && ['prepared', 'global', 'registered'].includes(record.step);
  const current = original === record?.revision || interrupted ? record : null;

  // A listagem geral prova ausência. Para alterar um registro, confrontar também
  // a consulta individual e reler o recibo e a cópia após a última resposta.
  async function verifyRegistration(row) {
    const individual = row && await host.exact();
    receipt.confirm();
    const copy = receipt.own(row);
    if (row) {
      requireProof(individual.id === row.id && individual.required === row.required
        && individual.source === row.source && individual.path === row.path
        && individual.enabled === row.enabled && individual.status === row.status
        && (individual.version === undefined || individual.version === copy.version));
    }
    return copy;
  }

  function report(row, copy = receipt.own(row)) {
    result.version = copy?.version ?? null;
    if (automatic) result.revision = copy?.revision ?? null;
    result.enabled = row?.enabled ?? false;
    result.running = Boolean(row?.enabled && row.status === 'running' && state.global);
    return copy?.revision ?? null;
  }
  if (automatic) {
    if (rollback && !original && !interrupted) {
      if (input.active?.()) throw Error('ACTIVE_DOCUMENTS');
      return 'reverted';
    }
    if (rollback && !current) throw Error('ORIGIN_CONFLICT');
    if (state.plugin?.enabled === false && (!rollback || current.previous)) throw Error('EDITOR_DISABLED');
    result.reason = 'INTEGRATION_FAILED';
  } else if (rollback && (!current || current.step === 'restored')) return original ? 'kept' : 'skipped';

  const updating = Boolean(original && original !== revision);
  const previous = updating ? original : current?.previous ?? null;
  const wasEnabled = updating ? state.plugin.enabled : current?.wasEnabled ?? null;
  const plan = { revision, previous, wasEnabled };
  if (original !== revision && receipt.hasCopy(revision)) receipt.verifyCopy(revision);
  if (interrupted && !rollback) receipt.verifyCopy(previous);
  const targetVersion = rollback ? receipt.verifyCopy(current.previous ?? original) : input.version;
  const healthy = !updating && result.running && !awaitingProbe;
  async function probe() {
    if (automatic || !input.managed) return true;
    try { result.probe = await io.verify(host.key, host.localStatus); }
    catch { result.probe = 'unavailable'; }
    return ['empty', 'read'].includes(result.probe);
  }
  const choice = rollback ? 'rollback' : updating || interrupted ? 'update' : !original ? 'install'
    : healthy ? 'disable' : 'reactivate';

  const ask = async action => {
    const others = state.others.filter(row => row.enabled).map(row => row.id);
    const info = { host: host.label, version: targetVersion, others };
    return (await io.ask(action, info)) === true;
  };

  // O aceite só vale para este inventário, host e par de revisões.
  async function authorize(action) {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (!await ask(action)) return false;
      const fresh = await host.inspect();
      requireProof(same(state.plugin, fresh.plugin) && fresh.global === state.global);
      await verifyRegistration(fresh.plugin);
      const unchanged = same(state.others, fresh.others);
      state = fresh;
      if (unchanged) return true;
    }
    return false;
  }

  async function confirm(rev, enabled) {
    result.running = null;
    const deadline = performance.now() + 15_000;
    let row;
    for (let attempt = 0; attempt < 3; attempt++) {
      row = await host.exact();
      requireProof(performance.now() <= deadline && receipt.own(row)?.revision === rev);
      if (!enabled || row.status !== 'loading') break;
      // Sem confirmação, encerrar pendente sem interpretar loading como falha.
      requireProof(attempt < 2 && performance.now() + 5100 <= deadline);
      await sleep(100);
    }
    const fresh = await host.inspect();
    requireProof(fresh.global === state.global && same(fresh.others, state.others)
      && fresh.plugin?.enabled === row.enabled
      && fresh.plugin.status === row.status);
    state = fresh;
    receipt.confirm();
    requireProof(report(fresh.plugin) === rev);
    return row.enabled === enabled && (enabled ? result.running : row.status === 'disabled');
  }

  if (automatic) {
    if (rollback) {
      if (!input.interactive) throw Error('ROLLBACK_CONSENT');
      if (current.previous) prepareRecovery(current.previous);
      if (!await authorize('rollback')) throw Error('ROLLBACK_CONSENT');
    } else {
      result.configuration = configuration(dest);
      if (result.configuration !== 'valid') {
        if (!original && !record) receipt.save(plan, 'prepared', distribution(input));
        throw Error('PROFILE_INVALID');
      }
      if (!state.global && (!input.interactive || !await authorize('global'))) throw Error('GLOBAL_DISABLED');
      if (healthy) {
        requireProof(await confirm(original, true));
        receipt.save(plan, 'running');
        return 'active';
      }
    }
  } else if (awaitingProbe && result.running && !rollback) {
    // A troca autorizada já ocorreu. Falta concluir a verificação ou restaurar.
    requireProof(await confirm(original, true));
  } else if (healthy && !rollback) {
    requireProof(await confirm(original, true));
    if (input.managed) return await probe() ? 'active' : 'pending';
    if (!await authorize('disable')) return 'kept';
  } else {
    // --paseo autoriza a integração local, nunca uma mudança global ou
    // a reativação de uma preferência que o operador desabilitou.
    const unattended = input.managed && !input.interactive && !rollback;
    if (unattended && (!state.global || state.plugin?.enabled === false ||
      (interrupted && wasEnabled === false))) return 'pending';
    if (!unattended && !await authorize(choice)) {
      if (rollback && original) io.tell('O registro do Monitor e suas cópias permanecem após a reversão dos arquivos.');
      if (updating) io.tell('A atualização do Monitor permanece pendente.');
      return original ? 'kept' : 'skipped';
    }
    if (!rollback && (updating || interrupted) && wasEnabled === false && !await authorize('reactivate')) return 'kept';
    if (!rollback && !state.global && !await authorize('global')) return original ? 'kept' : 'skipped';
  }

  result.status = 'pending';
  if (!rollback && original !== revision) {
    if (interrupted) receipt.verifyCopy(previous);
    if (receipt.hasCopy(revision)) receipt.verifyCopy(revision);
    receipt.save(plan, 'prepared', distribution(input));
  }

  // Conferir antes e depois de cada efeito, mesmo em caso de timeout.
  // A falta de resposta nunca justifica repetir o comando.
  async function change(args, target) {
    const before = await host.inspect();
    requireProof(same(before, state));
    const currentCopy = await verifyRegistration(before.plugin);
    if (result.filesRestored) recovery.verify();
    else distribution(input);
    if (target && target !== currentCopy?.revision) receipt.verifyCopy(target);
    const { response, observed } = await host.effect(args);
    receipt.confirm();
    requireProof(same(observed.others, before.others));
    if (args[0] === 'plugin') requireProof(observed.global === before.global);
    else requireProof(same(before.plugin && [before.plugin.path, before.plugin.enabled],
      observed.plugin && [observed.plugin.path, observed.plugin.enabled]));
    state = observed;
    report(state.plugin);
    return response;
  }

  if (!state.global && !rollback) {
    const reply = await change(['daemon', 'config', 'set', 'pluginsEnabled', 'true'], revision);
    let ack;
    if (reply?.code === 0 && !reply.timedOut && (!state.global || automatic)) {
      try { ack = JSON.parse(reply.stdout); } catch { /* A leitura posterior confirma a chave. */ }
    }
    if (!state.global || (automatic && ack?.reloadRequired === true && ack.reloaded === false)) {
      requireProof(ack?.ok === true && ack.reloadRequired === true && ack.reloaded === false);
      await change(['reload', '--json'], revision);
    }
    requireProof(state.global);
    if (original !== revision) receipt.save(plan, 'global');
  }

  async function toggle(enabled, rev) {
    await change(['plugin', enabled ? 'enable' : 'disable', id, '--json'], rev);
    requireProof(receipt.own(state.plugin)?.revision === rev);
  }

  async function remove(rev, replacement) {
    requireProof(receipt.own(state.plugin)?.revision === rev);
    await change(['plugin', 'remove', id, '--json'], replacement);
    requireProof(!state.plugin);
  }

  async function register(rev, enabled) {
    requireProof(!state.plugin && (state.global || !enabled));
    const reply = await change(['plugin', 'install', copyPath(dest, rev, area), '--json'], rev);
    if (!state.plugin) {
      // Não competir com uma instalação de resultado ainda incerto.
      requireProof(reply && !reply.timedOut && Number.isInteger(reply.code) && reply.code !== 0);
      return false;
    }
    requireProof(receipt.own(state.plugin)?.revision === rev);
    if (state.plugin.enabled !== enabled) await toggle(enabled, rev);
    return confirm(rev, enabled);
  }

  async function restore(rev, old, enabled) {
    if (old) {
      requireProof(typeof enabled === 'boolean' && (!enabled || state.global));
      receipt.verifyCopy(old);
    }
    if (automatic && input.active?.(recovery?.reader)) throw Error('ACTIVE_DOCUMENTS');
    if (state.plugin) await remove(rev, old);
    if (recovery) {
      const { restored, removed } = recovery.publish();
      result.filesRestored = restored;
      result.filesRemoved = removed;
      recovery.verify();
    }
    if (old) requireProof(await register(old, enabled));
    receipt.save({ revision: old ?? rev, previous: null, wasEnabled: null }, 'restored');
  }

  if (rollback) {
    await restore(current.revision, current.previous, current.wasEnabled);
    if (automatic) return 'reverted';
    io.tell(current.previous ? 'Registro anterior restaurado.' : 'Registro do Monitor removido. Cópias preservadas.');
    return 'kept';
  }
  if (healthy) {
    await toggle(false, original);
    requireProof(await confirm(original, false));
    receipt.save(plan, 'disabled');
    return 'kept';
  }
  if (updating) await remove(original, revision);
  if (!state.plugin) {
    if (!await register(revision, true)) {
      if ((updating || interrupted) && (!state.plugin || ['failed', 'error'].includes(state.plugin.status))) {
        if (automatic) prepareRecovery(previous);
        await restore(revision, previous, wasEnabled);
        if (automatic) throw Error('PREVIOUS_RESTORED');
        io.tell('A atualização falhou. A versão anterior do Monitor foi restaurada.');
        return 'kept';
      }
      if (state.plugin) receipt.save(plan, 'registered');
      return 'pending';
    }
  } else {
    requireProof(receipt.own(state.plugin)?.revision === revision);
    if (!state.plugin.enabled) await toggle(true, revision);
    else if (['failed', 'error'].includes(state.plugin.status)) {
      await change(['plugin', 'reload', id, '--json'], revision);
    }
    const confirmed = await confirm(revision, true);
    if (!confirmed && awaitingProbe) {
      // Só uma falha coincidente na consulta individual e no inventário
      // permite desfazer a troca. Timeout ou estado incerto mantêm o recibo.
      if (previous && ['failed', 'error'].includes(state.plugin.status)) {
        await restore(revision, previous, wasEnabled);
        report(state.plugin, await verifyRegistration(state.plugin));
        io.tell('O Monitor continuou em erro após recarga. O registro anterior foi restaurado.');
      }
      return 'pending';
    }
    requireProof(confirmed);
  }
  if (!await probe()) {
    if ((updating || interrupted) && previous) {
      await restore(revision, previous, wasEnabled);
      report(state.plugin, await verifyRegistration(state.plugin));
      io.tell('A leitura do Monitor falhou. O registro anterior foi restaurado.');
    } else receipt.save(plan, 'registered');
    return 'pending';
  }
  receipt.save(plan, 'running');
  return 'active';
}

export async function manageMonitor(input, io) {
  const result = { status: 'skipped', filesOk: input.filesOk, host: 'unchecked', enabled: null,
    globalChanged: false, version: null, running: null, client: 'unverified' };
  if (input.filesOk !== true || (input.interactive !== true && !(input.managed === true && input.mode === 'install')) || !['install', 'rollback'].includes(input.mode)) return result;

  const request = { ...input, plugin: monitor };
  const host = hostClient(io, request, result);
  try {
    result.status = await integrate(request, io, host, result);
  } catch {
    result.status = result.host === 'local' || result.status === 'pending' ? 'pending' : 'failed';
    result.running = result.enabled = result.version = null;
  }
  const label = { active: 'ativo', kept: 'mantido', skipped: 'não solicitado', pending: 'pendente', failed: 'falhou' };
  const flag = value => value === true ? 'sim' : value === false ? 'não' : 'sem confirmação';
  const lines = [
    'Host local confirmado — ' + flag(result.host === 'local' ? true : null),
    'Suporte global ligado — ' + flag(host.global),
    'Ativação global confirmada nesta operação — ' + flag(result.globalChanged),
    'Monitor — ' + label[result.status] + ' · versão ' + (result.version ?? 'sem confirmação'),
    'Habilitado — ' + flag(result.enabled) + ' · em execução — ' + flag(result.running),
    'Verificação do painel na primeira abertura. No Android, confira Configurações > Plugins > Permitir neste dispositivo.',
  ];
  if (result.globalChanged) lines.push('A chave global permanece ligada. Revise em Configurações > Plugins.');
  if (['failed', 'pending'].includes(result.status)) {
    lines.push('Confira a CLI do Paseo, o host local e a origem do Monitor antes de repetir o instalador.');
  }
  for (const line of lines) io.tell(line);
  return result;
}

function configuration(dest) {
  const run = spawnSync(process.execPath, [path.join(dest, 'bin/factory.mjs'), 'config', 'validate'],
    { encoding: 'utf8', timeout: 10000, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
  const output = JSON.parse(run.stdout);
  requireProof(output.version === 1 && output.action === 'config validate');
  if (run.status === 0 && output.status === 'ok' && output.error === null && output.result?.configVersion === 1) {
    return 'valid';
  }
  return output.error === 'CONFIG_REQUIRED' ? 'missing' : 'invalid';
}

const pending = {
  INVALID_LAUNCHER: 'Confira FABRICA_PASEO_CLI. Use o caminho absoluto de @getpaseo/cli/bin/paseo.',
  INCOMPATIBLE_HOST: 'Confira a versão da CLI e do host local do Paseo.',
  ORIGIN_CONFLICT: 'Confira o recibo, o registro individual e a origem de fabrica-config no host.',
  EDITOR_DISABLED: 'O editor está desabilitado. Habilite-o no Paseo se quiser retomar.',
  GLOBAL_DISABLED: 'Suporte global desligado. Confira os demais plugins e autorize a mudança no terminal.',
  PROFILE_INVALID: 'Confira o perfil pessoal com config validate. Nenhum padrão foi criado.',
  ROLLBACK_CONSENT: 'A reversão do editor exige confirmação em terminal.',
  INCOMPATIBLE_ROLLBACK: 'O vínculo anterior exige outra CLI. Reinstale a distribuição compatível.',
  ACTIVE_DOCUMENTS: 'Retorno bloqueado. Confira as políticas e o histórico de demandas antes de retirar o motor.',
  PREVIOUS_RESTORED: 'A troca falhou. O registro anterior foi restaurado.',
  HOST_UNAVAILABLE: 'Confira a CLI e a identidade do host local do Paseo.',
  INTEGRATION_FAILED: 'Confira o pacote, o perfil, a versão do motor e o registro no Paseo antes de repetir.',
};

export async function manageEditor(input, io) {
  const result = { status: 'pending', host: 'unchecked', expectedVersion: input.version,
    configuration: 'unchecked', enabled: null, globalChanged: false, version: null, running: null,
    expectedRevision: null, revision: null, client: 'unverified', reason: 'INTEGRATION_FAILED' };
  try {
    input.checkFiles();
    let active;
    if (!input.compatible) {
      const { activeDocuments } = await import('./project-store.mjs');
      active = activeDocuments;
      if (input.mode === 'rollback' && active()) {
        // A exceção só vale ao restaurar o pacote anterior conferido e seu
        // editor. A remoção simples continua exigindo ausência de documentos.
        let reader;
        if (!input.unregistered) {
          try { reader = input.prepareReturn().reader; } catch { /* Sem prova de compatibilidade. */ }
        }
        if (!reader || active(reader)) throw Error('ACTIVE_DOCUMENTS');
      }
    }
    const request = { ...input, plugin: editor, active };
    const host = hostClient(io, request, result);
    const status = input.unregistered ? 'reverted' : await integrate(request, io, host, result);
    if (status === 'active') {
      result.configuration = configuration(input.dest);
      if (result.configuration !== 'valid') throw Error('PROFILE_INVALID');
    }
    if (status === 'active' || status === 'reverted') {
      result.status = status;
      result.reason = null;
    }
  } catch (error) {
    if (Object.hasOwn(pending, error?.message)) result.reason = error.message;
    else if (result.host === 'unavailable') result.reason = 'HOST_UNAVAILABLE';
  }
  if (result.reason) io.tell('Editor pendente. ' + pending[result.reason]);
  else io.tell(result.status === 'active' ? 'Editor ativo no host.' : 'Reversão do editor conferida.');
  if (result.globalChanged) io.tell('A chave global permanece ligada. Revise em Configurações > Plugins.');
  if (input.mode === 'install') io.tell('Confirme a primeira abertura no cliente. No Android, confira Configurações > Plugins > Permitir neste dispositivo.');
  return result;
}
