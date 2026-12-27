import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { dirname, join, relative } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { manageMonitor } from '../core/monitor-install.mjs';

const id = 'fabrica-monitor';
const version = '0.14.0';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const unset = { source: 'configured', path: 'pluginsEnabled', set: false };
const configured = value => ({ ...unset, set: true, value });
const marker = 'diagnostico-privado-do-adaptador';

function workspace(t) {
  let parent = fileURLToPath(new URL('..', import.meta.url));
  for (const name of ['.factory', 'runs', 'operacao-014']) {
    parent = join(parent, name);
    fs.mkdirSync(parent, { recursive: true });
    assert.ok(fs.lstatSync(parent).isDirectory() && !relative(parent, fs.realpathSync.native(parent)));
  }
  const root = fs.mkdtempSync(join(parent, 'cli-'));
  t.after(() => {
    assert.ok(dirname(root) === parent && !relative(root, fs.realpathSync.native(root)));
    fs.rmSync(root, { recursive: true });
  });
  return root;
}

// Incluir diretórios vazios e regravações de arquivos na prova de recusa.
function snapshot(dir) {
  return fs.readdirSync(dir).sort().map(name => {
    const file = join(dir, name);
    const st = fs.lstatSync(file, { bigint: true });
    assert.ok(st.isDirectory() || (st.isFile() && st.nlink === 1n));
    return [name, st.ino, st.mtimeNs, st.isDirectory() ? snapshot(file) : sha(fs.readFileSync(file))];
  });
}

function fixture(root, config = unset, legacy = false) {
  const box = fs.mkdtempSync(join(root, 'c-'));
  const [source, dest, home] = ['s', 'd', 'perfil local'].map(name => join(box, name));
  fs.mkdirSync(home);
  const plugin = {
    'index.client.tsx': 'export default {};',
    'index.server.ts': 'export default {};',
    'package.json': JSON.stringify({ name: id, version, type: 'module' }),
    'paseo-plugin.json': JSON.stringify({ id, version, name: 'Monitor', client: 'index.client.tsx', server: 'index.server.ts' }),
    'server/reader.js': 'export const reader = {};',
    'shared/contract.ts': 'export const protocol = 1;',
  };
  const names = Object.keys(plugin).sort();
  const revision = sha(JSON.stringify(names.map(name => [name, sha(plugin[name])])));
  const prefix = 'plugins/' + id + '/';
  const files = ['package.json', ...names.map(name => prefix + name)];
  for (const base of [source, dest]) {
    for (const name of names) {
      const file = join(base, prefix, name);
      fs.mkdirSync(dirname(file), { recursive: true });
      fs.writeFileSync(file, plugin[name]);
    }
    fs.writeFileSync(join(base, 'package.json'), JSON.stringify({ version, files }));
  }
  const input = { source, dest, home, revision, version, mode: 'install', filesOk: true, interactive: true };
  const area = join(dest, '.factory-install', 'monitor');
  const copy = join(area, revision);
  const serverId = 'servidor-local';
  const hostKey = sha(JSON.stringify([serverId, home]));
  const receipt = join(area, 'receipts', hostKey + '.json');
  const status = legacy ? { serverId, home, local: true, running: true, version: '0.22.4' }
    : { serverId, home, localDaemon: 'running', connectedDaemon: 'reachable',
      listen: '127.0.0.1:16769', daemonVersion: '0.22.4' };

  function row(key, path, enabled, running) {
    const origin = legacy ? { source: 'directory' } : { installation: { identity: { kind: 'directory', path } } };
    return { id: key, path, enabled, required: false, status: running ? 'running' : 'disabled', name: key, ...origin };
  }
  const on = config === true || config?.value === true;
  const others = ['alpha', 'beta', 'quieto'].map((key, i) => row(key, join(home, key), i < 2, on && i < 2));
  const host = { status, config, others, monitor: null };

  function verify(step) {
    assert.ok(fs.existsSync(receipt), 'faltou o recibo por host');
    assert.deepEqual(JSON.parse(fs.readFileSync(receipt, 'utf8')), {
      version: 1, hostKey, pluginId: id, revision, previous: null, wasEnabled: null, step,
    });
    for (const name of names) assert.equal(fs.readFileSync(join(copy, name), 'utf8'), plugin[name]);
  }

  return { box, input, host, copy, verify, row };
}

const success = data => ({ code: 0, timedOut: false, stderr: marker,
  stdout: (typeof data === 'string' ? data : JSON.stringify(data)) + '\n' });
const timeout = { code: null, timedOut: true, stderr: marker, stdout: '' };
const yes = { install: true, global: true };

async function drive(f, answers = yes, options = {}) {
  const { host, input, copy } = f;
  const events = [], prompts = [], messages = [], effects = [], violations = [];
  const initialHome = snapshot(input.home);
  const initialSource = snapshot(input.source);
  const commands = {
    version: ['--version'],
    status: ['status', '--json'],
    get: ['daemon', 'config', 'get', 'pluginsEnabled'],
    list: ['plugin', 'ls', '--json'],
    exact: ['plugin', 'ls', id, '--json'],
    global: ['daemon', 'config', 'set', 'pluginsEnabled', 'true'],
    install: ['plugin', 'install', copy, '--json'],
  };

  function invoke(file, argv, ms) {
    assert.equal(file, 'paseo');
    assert.equal(ms, 5000);
    const op = Object.keys(commands).find(key => {
      const args = key === 'version' ? commands[key] : ['--home', input.home, ...commands[key]];
      return JSON.stringify(argv) === JSON.stringify(args);
    });
    assert.ok(op, 'comando ou perfil fora do contrato');
    events.push(op);
    assert.ok(events.length <= 100, 'leituras sem limite');
    const monitor = host.monitor ? [host.monitor] : [];
    switch (op) {
      case 'version': return success('0.22.4');
      case 'status': return success(host.status);
      case 'get': return success(host.config);
      case 'list': return success([...host.others, ...monitor]);
      case 'exact': return success(options.exact ? options.exact(structuredClone(monitor)) : monitor);
      case 'global':
        effects.push(op);
        f.verify('prepared');
        host.config = configured(true);
        for (const other of host.others) if (other.enabled) other.status = 'running';
        break;
      case 'install':
        effects.push(op);
        assert.ok(host.config === true || host.config.value === true);
        assert.equal(host.monitor, null);
        f.verify(effects.includes('global') ? 'global' : 'prepared');
        host.monitor = f.row(id, copy, true, true);
        break;
    }
    return options.lost === op ? timeout : success({ ok: true, reloaded: true, reloadRequired: false });
  }

  const result = await manageMonitor(input, {
    async run(...args) {
      // manageMonitor trata falhas de transporte. Preservar as violações do adaptador.
      try { return invoke(...args); }
      catch (error) { violations.push(error); return timeout; }
    },
    async ask(action, info) {
      prompts.push({ action, info: structuredClone(info) });
      events.push('?' + action);
      options.onAsk?.(action, host);
      return answers[action] ?? false;
    },
    tell(message) { messages.push(message); },
  });
  if (violations.length) throw violations[0];
  assert.equal(result.client, 'unverified');
  assert.equal(result.filesOk, true);
  assert.deepEqual(snapshot(input.home), initialHome);
  assert.deepEqual(snapshot(input.source), initialSource);
  const report = JSON.stringify([prompts, messages, result]);
  for (const value of [marker, input.home, input.source, input.dest]) {
    assert.ok(!report.includes(JSON.stringify(value).slice(1, -1)), 'dado privado no relatório');
  }
  return { result, prompts, actions: prompts.map(p => p.action), effects, events };
}

function ordered(events, ...steps) {
  let position = -1;
  for (const step of steps) {
    position = events.indexOf(step, position + 1);
    assert.ok(position >= 0, 'faltou ' + step + ' em ' + events.join(', '));
  }
}

async function activate(f, changeGlobal, options) {
  const before = structuredClone(f.host.others);
  const run = await drive(f, yes, options);
  assert.equal(run.result.status, 'active', 'o formato observado deve permitir adesão e confirmação local');
  assert.deepEqual(run.result, { status: 'active', filesOk: true, host: 'local', version,
    enabled: true, running: true, globalChanged: changeGlobal, client: 'unverified' });
  assert.deepEqual(run.actions, changeGlobal ? ['install', 'global'] : ['install']);
  assert.deepEqual(run.effects, changeGlobal ? ['global', 'install'] : ['install']);
  ordered(run.events, 'version', 'status', '?install', 'install', 'exact');
  for (const read of ['get', 'list']) ordered(run.events, read, '?install');
  for (const { info } of run.prompts) {
    assert.ok(info.host && info.host === run.prompts[0].info.host);
    assert.equal(info.version, version);
  }
  if (changeGlobal) {
    assert.deepEqual([...run.prompts[1].info.others].sort(), ['alpha', 'beta']);
    for (const read of ['status', 'get', 'list']) {
      ordered(run.events, '?install', read, '?global', read, 'global', read, 'install');
    }
  }
  ordered(run.events, 'install', 'list');
  assert.deepEqual(f.host.others, before.map(row => row.enabled ? { ...row, status: 'running' } : row));
  assert.ok(f.host.monitor.path === f.copy);
  f.verify('running');
}

async function unchanged(f, answers, options) {
  const before = snapshot(f.box);
  const run = await drive(f, answers, options);
  assert.deepEqual(run.effects, []);
  assert.equal(run.result.globalChanged, false);
  assert.notEqual(run.result.status, 'active');
  assert.deepEqual(snapshot(f.box), before);
  return run;
}

async function uncertain(f) {
  const run = await unchanged(f, { ...yes, disable: true, reactivate: true, update: true });
  assert.ok(['failed', 'pending'].includes(run.result.status));
  assert.notEqual(run.result.running, true);
  assert.deepEqual(run.actions, []);
}

test('Monitor interpreta os formatos da CLI 0.22.4 e reconcilia consentimento e registro local com segurança', async t => {
  const root = workspace(t);
  const first = fixture(root);
  await activate(first, true);
  const kept = await unchanged(first, { disable: false });
  assert.deepEqual(kept.actions, ['disable']);
  assert.equal(kept.result.status, 'kept');
  assert.equal(kept.result.running, true);
  assert.equal(kept.result.version, version);
  assert.ok(kept.events.includes('exact'));

  for (const choice of ['install', 'global']) {
    const f = fixture(root);
    const before = structuredClone(f.host);
    const refusal = await unchanged(f, { ...yes, [choice]: false });
    assert.deepEqual(refusal.actions, choice === 'install' ? ['install'] : ['install', 'global']);
    assert.equal(refusal.result.status, 'skipped');
    assert.deepEqual(f.host, before);
  }

  await activate(fixture(root, configured(false)), true, { lost: 'global' });
  await activate(fixture(root, configured(true)), false, { lost: 'install' });
  await activate(fixture(root, true, true), false);
  const mixed = fixture(root, configured(true));
  mixed.host.others[0].source = 'directory';
  await activate(mixed, false);

  for (const config of [
    null, { ...unset, set: true }, { ...unset, value: false }, configured('false'),
    { ...unset, path: 'outraChave' }, { ...unset, source: 'unknown' },
  ]) await uncertain(fixture(root, config));

  for (const change of [
    h => { delete h.status.daemonVersion; },
    h => { h.status.daemonVersion = '0.23.0'; },
    h => { h.status.listen = '192.0.2.1:16769'; },
    h => { h.others = []; },
    h => { h.others = [h.others[2]]; },
    h => { h.others[0].status = 'running'; },
    h => { h.others[1].id = h.others[0].id; },
    h => { h.others[0].enabled = 'true'; },
    h => { h.others[0].path = h.others[0].installation.identity.path = 'relativo'; },
    h => { h.others[0].installation.identity.path = h.others[1].path; },
    h => { h.others[0].source = 'registry'; },
  ]) {
    const f = fixture(root);
    change(f.host);
    await uncertain(f);
  }

  // A chave explícita isola a estabilidade do host da regra específica para set:false.
  for (const patch of [{ serverId: 'outro' }, { daemonVersion: '0.22.5' }, { listen: '127.0.0.1:16770' }]) {
    const run = await unchanged(fixture(root, configured(false)), yes, {
      onAsk(action, h) { if (action === 'global') Object.assign(h.status, patch); },
    });
    assert.deepEqual(run.actions, ['install', 'global']);
    assert.ok(['pending', 'failed'].includes(run.result.status));
  }

  const decisions = { ...yes };
  const changed = await unchanged(fixture(root), decisions, {
    onAsk(action, h) {
      if (action !== 'global') return;
      decisions.global = !h.others[2].enabled;
      h.others[2].enabled = true;
    },
  });
  assert.deepEqual(changed.actions, ['install', 'global', 'global']);
  assert.deepEqual(changed.prompts.slice(1).map(p => [...p.info.others].sort()),
    [['alpha', 'beta'], ['alpha', 'beta', 'quieto']]);

  // Nem o inventário completo nem a consulta individual bastam isoladamente.
  for (const exact of [
    rows => { rows[0].installation.identity.path = join(root, 'outra'); return rows; },
    rows => [{ ...rows[0], status: 'disabled' }],
    rows => [rows[0], rows[0]],
  ]) {
    const run = await drive(fixture(root, configured(true)), yes, { exact });
    assert.deepEqual(run.effects, ['install']);
    assert.ok(run.events.includes('exact'));
    assert.equal(run.result.status, 'pending');
    assert.notEqual(run.result.running, true);
  }

  // Reconsultar a instalação comprovada, variando uma evidência de posse por vez.
  const own = first.host.monitor;
  for (const patch of [
    { required: true }, { version: '9.9.9' }, { source: 'registry' },
    { installation: { identity: { kind: 'directory', path: join(root, 'alheio') } } },
    { installation: { identity: { kind: 'registry', path: own.path } } },
  ]) {
    first.host.monitor = { ...own, ...patch };
    await uncertain(first);
  }
  first.host.monitor = own;
  const serverId = first.host.status.serverId;
  first.host.status.serverId = 'sem-recibo';
  await uncertain(first);
  first.host.status.serverId = serverId;
  fs.writeFileSync(join(first.copy, 'server/reader.js'), 'bytes divergentes');
  await uncertain(first);
});
