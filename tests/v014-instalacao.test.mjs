import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const id = 'fabrica-monitor';
const prefix = 'plugins/' + id;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const json = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const secret = 'mensagem interna do ensaio ' + process.pid;
const commands = {
  version: ['--version'],
  status: ['status', '--json'],
  get: ['daemon', 'config', 'get', 'pluginsEnabled'],
  list: ['plugin', 'ls', '--json'],
  exact: ['plugin', 'ls', id, '--json'],
  global: ['daemon', 'config', 'set', 'pluginsEnabled', 'true'],
  reload: ['reload', '--json'],
  enable: ['plugin', 'enable', id, '--json'],
  disable: ['plugin', 'disable', id, '--json'],
  remove: ['plugin', 'remove', id, '--json'],
  uninstall: ['plugin', 'uninstall', id, '--json'],
  refresh: ['plugin', 'reload', id, '--json'],
};
const write = (file, bytes) => {
  fs.mkdirSync(dirname(file), { recursive: true });
  fs.writeFileSync(file, bytes);
};

function tree(dir) {
  return fs.readdirSync(dir).sort().flatMap(name => {
    const path = join(dir, name);
    const stat = fs.lstatSync(path);
    assert.ok(!stat.isSymbolicLink());
    if (stat.isDirectory()) return tree(path).map(([key, hash]) => [name + '/' + key, hash]);
    assert.ok(stat.isFile() && stat.nlink === 1);
    return [[name, sha(fs.readFileSync(path))]];
  });
}

// Distribuição mínima independente do GREEN de pacote. source e dest são raízes da Fábrica.
function stage(box, version = '1.2.3') {
  const source = join(box, 'fonte ' + version);
  const dest = join(box, 'destino local');
  const home = join(box, 'perfil local');
  fs.mkdirSync(home, { recursive: true });
  const plugin = {
    'paseo-plugin.json': JSON.stringify({ id, name: 'Monitor da Fábrica', version,
      client: 'index.client.tsx', server: 'index.server.ts' }),
    'package.json': JSON.stringify({ name: id, version, private: true, type: 'module' }),
    'index.client.tsx': 'export default {};\n',
    'index.server.ts': 'export default {};\n',
    'server/reader.js': 'export const version = ' + JSON.stringify(version) + ';\n',
    'shared/contract.ts': 'export const protocol = 1;\n',
  };
  const files = ['package.json', ...Object.keys(plugin).map(name => prefix + '/' + name)].sort();
  for (const base of [source, dest]) {
    write(join(base, 'package.json'), JSON.stringify({ version, type: 'module', files }));
    for (const [name, bytes] of Object.entries(plugin)) write(join(base, prefix, name), bytes);
  }
  const revision = sha(JSON.stringify(tree(join(source, prefix))));
  return { mode: 'install', source, dest, version, revision, interactive: true, filesOk: true, home };
}

const area = input => join(input.dest, '.factory-install', 'monitor');
const copy = input => join(area(input), input.revision);
function verifyCopy(input) {
  assert.deepEqual(tree(copy(input)), tree(join(input.source, prefix)));
  assert.equal(sha(JSON.stringify(tree(copy(input)))), input.revision);
  const manifest = json(join(copy(input), 'paseo-plugin.json'));
  assert.equal(manifest.id, id);
  assert.equal(manifest.version, input.version);
  assert.ok(!Object.hasOwn(manifest, 'permissions'));
}

function receipt(input, step, previous = null) {
  const dir = join(area(input), 'receipts');
  const names = fs.readdirSync(dir);
  assert.equal(names.length, 1);
  assert.match(names[0], /^[a-f0-9]{64}\.json$/);
  const record = json(join(dir, names[0]));
  assert.ok([true, false, null].includes(record.wasEnabled));
  assert.deepEqual(record, { version: 1, hostKey: names[0].slice(0, -5), pluginId: id,
    revision: input.revision, previous, wasEnabled: record.wasEnabled, step });
  return record;
}

function plugin(name, path, enabled = true) {
  return { id: name, name, enabled, required: false, source: 'directory', path,
    status: enabled ? 'running' : 'disabled' };
}

function host(input) {
  return {
    identity: { serverId: 'host-a', host: 'host-a', local: true, running: true,
      version: '0.22.4', listen: '127.0.0.1:6767', home: input.home },
    others: ['alpha', 'beta', 'quieto'].map(name => plugin(name, join(input.home, name), name !== 'quieto')),
    global: false, monitor: null, disabledOnInstall: false,
  };
}

const success = data => ({ code: 0, stdout: (typeof data === 'string' ? data : JSON.stringify(data)) + '\n',
  stderr: '', timedOut: false });
const error = { code: 1, stdout: '', stderr: secret, timedOut: false };
const timeout = { code: null, stdout: '', stderr: secret, timedOut: true };

// A fronteira simula apenas a CLI e as respostas humanas. Não usa binário, configuração ou rede reais.
async function drive(manage, input, h, answers = {}, options = {}) {
  const events = [], prompts = [], messages = [], effects = [], violations = [];
  const before = structuredClone(h.others);
  const homeBefore = tree(input.home);
  let injected = false;

  function invoke(file, argv, ms) {
    assert.equal(file, 'paseo');
    assert.equal(ms, 5000);
    assert.ok(Array.isArray(argv) && argv.every(arg => typeof arg === 'string'));
    const args = [...argv];
    const pos = args.indexOf('--home');
    if (pos !== -1) assert.deepEqual(args.splice(pos, 2), ['--home', input.home]);
    else assert.deepEqual(args, commands.version);
    let op = Object.keys(commands).find(key => JSON.stringify(commands[key]) === JSON.stringify(args));
    if (args[0] === 'plugin' && args[1] === 'install') {
      assert.deepEqual(args, ['plugin', 'install', args[2], '--json']);
      op = 'install';
    }
    assert.ok(op, 'argv não autorizado');
    if (op === 'uninstall') op = 'remove';
    events.push(op);
    assert.ok(events.length < 150, 'repetição sem limite');
    const rows = [...h.others, ...(h.monitor ? [h.monitor] : [])];
    const reads = {
      version: '0.22.4', status: h.identity, get: String(h.global), list: rows,
      exact: rows.filter(row => row.id === id),
    };
    if (Object.hasOwn(reads, op)) {
      return options.read?.(op, h, events) ?? success(reads[op]);
    }

    effects.push(op);
    const fault = !injected && options.fault?.op === op ? options.fault : null;
    if (fault) injected = true;
    if (fault?.when === 'before') return fault.response ?? timeout;
    switch (op) {
      case 'global':
        h.global = !h.needsReload;
        if (h.needsReload) h.saved = true;
        break;
      case 'install':
        assert.ok(h.global && !h.monitor, 'substituição sem remover registro ou suporte desligado');
        assert.ok([copy(input), options.previous && copy(options.previous)].includes(args[2]));
        verifyCopy(args[2] === copy(input) ? input : options.previous);
        h.monitor = plugin(id, args[2], !h.disabledOnInstall);
        break;
      case 'remove':
        assert.ok(h.monitor);
        h.monitor = null;
        break;
      case 'enable':
      case 'disable':
        h.monitor.enabled = op === 'enable';
        h.monitor.status = h.monitor.enabled ? 'running' : 'disabled';
        break;
      case 'reload':
        assert.ok(h.saved && !h.global, 'recarga global redundante');
        h.global = true;
        h.needsReload = false;
        break;
      case 'refresh':
        break;
      default: assert.fail('efeito não autorizado');
    }
    options.after?.(op, h);
    if (fault) return timeout;
    if (op === 'global' && h.needsReload) return success({ ok: true, reloaded: false, reloadRequired: true });
    return success({ ok: true, reloaded: true, reloadRequired: false });
  }

  const result = await manage(input, {
    verify: options.verify,
    async run(...args) {
      // Uma captura ampla em GREEN não pode engolir as asserções do simulador.
      try { return invoke(...args); }
      catch (e) { violations.push(e); return error; }
    },
    async ask(choice, info) {
      events.push('?' + choice);
      prompts.push({ choice, info: structuredClone(info) });
      const decision = answers[choice];
      return typeof decision === 'function' ? decision(h, info) : decision ?? false;
    },
    tell(message) { messages.push(message); },
  });
  if (violations.length) throw violations[0];
  if (options.fault) assert.ok(injected, 'efeito sob falha não exercitado');
  assert.ok(['active', 'kept', 'skipped', 'failed', 'pending'].includes(result.status));
  assert.ok(['local', 'unchecked', 'unavailable'].includes(result.host));
  assert.equal(result.filesOk, input.filesOk);
  assert.equal(result.client, 'unverified');
  assert.equal(typeof result.globalChanged, 'boolean');
  assert.ok([true, false, null].includes(result.enabled));
  assert.ok([true, false, null].includes(result.running));
  assert.ok(result.version === null || typeof result.version === 'string');
  assert.deepEqual(tree(input.home), homeBefore);
  for (const other of before) assert.deepEqual(h.others.find(row => row.id === other.id), other);
  for (const { choice, info } of prompts) {
    assert.ok(['install', 'update', 'reactivate', 'global', 'rollback', 'disable'].includes(choice));
    assert.ok(info.host && typeof info.host === 'string');
    assert.ok(info.version && typeof info.version === 'string');
    assert.ok(Array.isArray(info.others));
  }
  for (const message of messages) assert.equal(typeof message, 'string');
  const report = JSON.stringify([prompts, messages, result]);
  for (const forbidden of [secret, input.home, input.source, input.dest]) {
    assert.ok(!report.includes(JSON.stringify(forbidden).slice(1, -1)), 'dado privado no relatório');
  }
  return { result, events, prompts, messages, effects };
}

function ordered(events, ...steps) {
  let index = -1;
  for (const step of steps) {
    index = events.indexOf(step, index + 1);
    assert.ok(index >= 0, 'esperado ' + step + ' em ' + events.join(', '));
  }
}

function stopped(run) {
  assert.deepEqual(run.effects, []);
  assert.notEqual(run.result.status, 'active');
  assert.equal(run.result.globalChanged, false);
}

function active(run, version, changed) {
  assert.deepEqual(run.result, { status: 'active', filesOk: true, host: 'local',
    enabled: true, globalChanged: changed, version, running: true, client: 'unverified' });
}

test('Instala e reverte o Monitor com consentimento separado e preserva automação, CLI e demais plugins', async t => {
  const url = new URL('../core/monitor-install.mjs', import.meta.url);
  if (!fs.existsSync(url)) assert.fail('Falta core/monitor-install.mjs');
  if (!fs.existsSync(join(root, 'install.mjs'))) assert.fail('Falta install.mjs');
  const { manageMonitor } = await import(url.href);
  assert.equal(typeof manageMonitor, 'function');

  const temp = fs.realpathSync(tmpdir());
  const sandbox = fs.mkdtempSync(join(temp, 'monitor-instalacao-'));
  t.after(() => {
    assert.equal(dirname(sandbox), temp);
    fs.rmSync(sandbox, { recursive: true, force: true });
  });
  function setup(global = false) {
    const box = fs.mkdtempSync(join(sandbox, 'caso-'));
    const input = stage(box);
    const h = host(input);
    h.global = global;
    const run = (answers, options, patch) => drive(manageMonitor, { ...input, ...patch }, h, answers, options);
    return { box, input, h, run };
  }
  const yes = { install: true, global: true };

  function mixed(global = true) {
    const f = setup(global);
    const [git, npm] = f.h.others;
    git.source = 'git';
    git.installation = { identity: { kind: 'git', remote: 'https://example.invalid/' + secret, pluginPath: 'plugins/a' } };
    delete npm.source;
    delete npm.name;
    npm.installation = { identity: { kind: 'npm', packageName: '@teste/beta', pluginPath: '.',
      registry: { url: 'https://example.invalid', id: secret } } };
    return f;
  }

  await t.test('check, automação e falha nos arquivos não consultam o host', async () => {
    for (const patch of [{ mode: 'check' }, { interactive: false }, { filesOk: false },
      { mode: 'rollback', interactive: false }, { mode: 'rollback', filesOk: false }]) {
      const { input, run } = setup();
      const before = tree(input.dest);
      const r = await run(yes, {}, patch);
      assert.deepEqual(r.events, []);
      assert.deepEqual(tree(input.dest), before);
      stopped(r);
      if (patch.mode === 'check') assert.deepEqual(r.result, { status: 'skipped', filesOk: true,
        host: 'unchecked', enabled: null, globalChanged: false, version: null, running: null, client: 'unverified' });
    }
  });

  await t.test('C24 · instalação integrada autorizada reconfirma sem solicitar desativação', async () => {
    const { h, run } = setup(true);
    const managed = { managed: true, interactive: false };
    const healthy = { verify: async () => 'read' };
    const first = await run({}, healthy, managed);
    assert.equal(first.result.status, 'active');
    assert.equal(first.result.probe, 'read');
    assert.deepEqual(first.effects, ['install']);
    const second = await run({ disable: true }, healthy, managed);
    assert.equal(second.result.status, 'active');
    assert.equal(second.result.probe, 'read');
    assert.deepEqual(second.effects, []);
    assert.deepEqual(second.prompts, []);
    assert.equal(h.monitor.enabled, true);
    const off = setup(false);
    const missing = await off.run({}, {}, managed);
    assert.equal(missing.result.status, 'pending');
    assert.deepEqual(missing.effects, []);
  });

  await t.test('adesão e chave vinculadas ao inventário, cópia por revisão e reinstalação', async () => {
    const { input, h, run } = setup();
    const progress = join(input.dest, 'adapters/progress.mjs');
    write(progress, 'export default {};');
    const files = tree(join(input.dest, 'plugins'));
    h.disabledOnInstall = true;
    const r = await run(yes);
    active(r, input.version, true);
    assert.deepEqual(r.effects, ['global', 'install', 'enable']);
    assert.deepEqual(r.prompts.map(p => p.choice), ['install', 'global']);
    assert.deepEqual(r.prompts[1].info.others.slice().sort(), ['alpha', 'beta']);
    assert.equal(r.prompts[0].info.host, r.prompts[1].info.host);
    assert.equal(r.prompts[0].info.version, input.version);
    ordered(r.events, 'version', 'status', '?install', '?global', 'global', 'get', 'install', 'enable', 'exact');
    for (const [from, to] of [['?global', 'global'], ['global', 'install'], ['install', 'enable']]) {
      for (const read of ['status', 'list']) ordered(r.events, from, read, to);
    }
    for (const read of ['list', 'get']) ordered(r.events, read, '?install');
    assert.equal(h.monitor.path, copy(input));
    assert.equal(h.monitor.enabled, true);
    assert.equal(h.monitor.required, false);
    verifyCopy(input);
    receipt(input, 'running');
    const again = await run({ disable: false });
    assert.deepEqual(again.effects, []);
    assert.ok(again.prompts.some(p => p.choice === 'disable'));
    assert.ok(!again.events.includes('?global'));
    assert.equal(again.result.running, true);
    assert.equal(again.result.globalChanged, false);
    assert.deepEqual((await run({ disable: true })).effects, ['disable']);
    assert.equal(h.monitor.enabled, false);
    receipt(input, 'disabled');
    const refused = await run({ install: true, reactivate: false });
    stopped(refused);
    assert.ok(refused.events.includes('?reactivate'));
    assert.equal(h.monitor.enabled, false);
    h.global = false;
    stopped(await run({ reactivate: true, global: false }));
    const resumed = await run({ reactivate: true, global: true });
    ordered(resumed.events, '?reactivate', '?global', 'global', 'enable', 'exact');
    active(resumed, input.version, true);
    assert.deepEqual(tree(join(input.dest, 'plugins')), files);
    assert.equal(fs.readFileSync(progress, 'utf8'), 'export default {};');
  });

  await t.test('recusa, cancelamento, troca de host e inventário obsoleto', async () => {
    for (const [choice, answer] of [['install', false], ['global', false], ['global', () => undefined],
      ['install', () => { throw new Error(secret); }], ['global', () => 'yes']]) {
      const { run, h } = setup();
      const r = await run({ ...yes, [choice]: answer });
      stopped(r);
      assert.deepEqual(r.prompts.map(p => p.choice), choice === 'install' ? ['install'] : ['install', 'global']);
      assert.equal(h.global, false);
    }
    const changed = setup();
    const r = await changed.run({ install: true, global(h) {
      if (h.others.length > 3) return false;
      h.others.push(plugin('novo', join(changed.input.home, 'novo')));
      return true;
    } });
    stopped(r);
    assert.deepEqual(r.prompts.filter(p => p.choice === 'global').map(p => p.info.others.slice().sort()),
      [['alpha', 'beta'], ['alpha', 'beta', 'novo']]);
    const swapped = setup();
    stopped(await swapped.run({ install: true, global(h) {
      h.identity.serverId = h.identity.host = 'host-b';
      return true;
    } }));
    const empty = setup();
    empty.h.others = [];
    const enabled = await empty.run(yes);
    assert.deepEqual(enabled.prompts.find(p => p.choice === 'global').info.others, []);
    active(enabled, empty.input.version, true);
  });

  await t.test('destino incerto, CLI indisponível, chave desconhecida e registro alheio', async () => {
    for (const [op, response] of [['version', error], ['status', timeout], ['get', error],
      ['get', success('')], ['get', success('null')], ['list', success([{ id: 'incompleto' }])],
      ['list', success('{')], ['status', success({ running: true })]]) {
      const { run } = setup();
      stopped(await run(yes, { read: key => key === op ? response : undefined }));
    }
    for (const change of [
      h => Object.assign(h.identity, { local: false, listen: 'remoto.invalid:6767', host: 'remoto.invalid' }),
      h => { h.identity.running = false; },
      h => { h.monitor = plugin(id, join(h.identity.home, 'alheio')); },
    ]) {
      const { run, h } = setup();
      change(h);
      const before = structuredClone(h);
      stopped(await run(yes));
      assert.deepEqual(h, before);
    }
  });

  await t.test('divergência dos bytes, redirecionamento e origem trocada após a decisão', async () => {
    for (const target of ['source', 'dest', 'copy', 'redirect', 'foreign']) {
      const { input, run, box, h } = setup(true);
      const outside = join(box, 'externo');
      fs.mkdirSync(outside);
      if (target === 'redirect') {
        fs.mkdirSync(join(input.dest, '.factory-install'));
        fs.symlinkSync(outside, area(input), process.platform === 'win32' ? 'junction' : 'dir');
      }
      if (target === 'copy') {
        fs.cpSync(join(input.source, prefix), copy(input), { recursive: true });
        write(join(copy(input), 'server/reader.js'), 'divergente');
        h.monitor = plugin(id, copy(input));
      }
      const r = await run({ install() {
        if (target === 'foreign') h.monitor = plugin(id, outside);
        if (['source', 'dest'].includes(target)) write(join(input[target], prefix, 'index.server.ts'), 'alterado');
        return true;
      } });
      stopped(r);
      if (target === 'foreign') assert.equal(h.monitor.path, outside);
      if (target === 'source' || target === 'dest') assert.ok(r.events.includes('?install'));
      assert.deepEqual(fs.readdirSync(outside), []);
    }
  });

  await t.test('Git e npm exigem aceite global separado e novo aceite se a identidade mudar sob o mesmo ID', async () => {
    const { run, input } = mixed(false);
    const refused = await run({ install: true, global: false });
    stopped(refused);
    assert.deepEqual(refused.prompts.map(p => p.choice), ['install', 'global']);
    assert.deepEqual(refused.prompts[1].info.others, ['alpha', 'beta']);

    for (const change of [
      ([git]) => { git.remote += '/outro'; },
      ([git]) => { git.pluginPath = 'plugins/b'; },
      ([, npm]) => { npm.packageName = '@teste/outro'; },
      ([, npm]) => { npm.registry.url += '/outro'; },
      ([, npm]) => { npm.registry.id += '-novo'; },
    ]) {
      let requests = 0;
      const renewed = await run({ install: true, global: () => ++requests === 1 }, {
        read(op, h) {
          if (op !== 'list' || !requests) return;
          const rows = structuredClone(h.others);
          change(rows.map(row => row.installation?.identity));
          return success(rows);
        },
      });
      stopped(renewed);
      assert.equal(requests, 2);
    }
    assert.ok(!fs.existsSync(area(input)));
    const accepted = await run(yes);
    active(accepted, input.version, true);
    assert.deepEqual(accepted.effects, ['global', 'install']);
  });

  await t.test('inventário misto incompleto ou contraditório impede consentimento e escrita', async () => {
    for (const invalidate of [
      (git) => { git.source = 'directory'; },
      (git) => { git.installation.identity.remote = ' '; },
      (git) => { git.installation.identity.path = git.path; },
      (git) => { git.path = 'relativo'; },
      (_, npm) => { delete npm.installation.identity.packageName; },
      (_, npm) => { npm.installation.identity.registry = { id: 'origem' }; },
      (_, npm) => { npm.installation.identity.pluginPath = false; },
    ]) {
      const { input, h, run } = mixed();
      invalidate(...h.others);
      const blocked = await run(yes);
      stopped(blocked);
      assert.deepEqual(blocked.prompts, []);
      assert.ok(!fs.existsSync(area(input)));
    }
  });

  await t.test('troca e reversão da cópia própria entre plugins de diretório, Git e npm', async () => {
    const { input: a, run, box, h } = mixed();
    const first = await run({ install: true });
    active(first, a.version, false);
    assert.deepEqual(first.effects, ['install']);
    assert.deepEqual(first.prompts.map(p => p.choice), ['install']);
    const b = stage(box, '1.2.4');
    const own = h.monitor;
    h.monitor = { ...own, source: 'git', installation: h.others[0].installation };
    const conflict = await run({ update: true }, {}, b);
    stopped(conflict);
    assert.deepEqual(conflict.prompts, []);
    assert.ok(!fs.existsSync(copy(b)));
    h.monitor = own;
    const rejected = await run({ update: false }, {}, b);
    assert.ok(rejected.events.includes('?update'));
    assert.deepEqual(rejected.effects, []);
    assert.equal(h.monitor.path, copy(a));
    assert.notEqual(rejected.result.version, b.version);
    const next = await run({ update: true }, { previous: a }, b);
    active(next, b.version, false);
    ordered(next.events, '?update', 'remove', 'install', 'exact');
    assert.equal(h.monitor.path, copy(b));
    receipt(b, 'running', a.revision);
    const rollback = { ...b, mode: 'rollback' };
    const keep = await run({ rollback: false }, {}, rollback);
    assert.ok(keep.events.includes('?rollback'));
    assert.deepEqual(keep.effects, []);
    assert.equal(h.monitor.path, copy(b));
    verifyCopy(a);
    verifyCopy(b);
    const back = await run({ rollback: true }, { previous: a }, rollback);
    ordered(back.events, '?rollback', 'remove', 'install', 'exact');
    assert.equal(h.monitor.path, copy(a));
    assert.equal(h.monitor.status, 'running');
    assert.equal(h.global, true);
    verifyCopy(a);

    for (const foreign of [false, true]) {
      const fresh = setup();
      await fresh.run(yes);
      if (foreign) fresh.h.monitor.path = join(fresh.box, 'outro');
      const removed = await fresh.run({ rollback: true }, {}, { mode: 'rollback' });
      assert.deepEqual(removed.effects, foreign ? [] : ['remove']);
      if (foreign) assert.equal(fresh.h.monitor.path, join(fresh.box, 'outro'));
      else assert.equal(fresh.h.monitor, null);
      assert.equal(fresh.h.global, true);
    }
  });

  await t.test('recarga global somente quando exigida e ainda necessária', async () => {
    const { run, h, input } = setup();
    h.needsReload = true;
    const r = await run(yes);
    assert.deepEqual(r.effects, ['global', 'reload', 'install']);
    ordered(r.events, '?global', 'global', 'get', 'reload', 'get', 'install', 'exact');
    active(r, input.version, true);
  });

  await t.test('timeout antes e depois de cada efeito exige reconciliação', async () => {
    for (const op of ['global', 'reload', 'install', 'enable', 'disable', 'remove']) {
      for (const when of ['before', 'after']) {
        const changesGlobal = op === 'global' || op === 'reload';
        const { input, run, h } = setup(!changesGlobal);
        h.needsReload = op === 'reload';
        if (op === 'disable' || op === 'remove') active(await run(yes), input.version, false);
        h.disabledOnInstall = op === 'enable';
        const r = await run({ ...yes, disable: true, rollback: true }, { fault: { op, when } },
          { mode: op === 'remove' ? 'rollback' : 'install' });
        const index = r.events.indexOf(op);
        assert.ok(index >= 0);
        const tail = r.events.slice(index + 1);
        const next = tail.findIndex(event => r.effects.includes(event));
        const reads = next < 0 ? tail : tail.slice(0, next);
        assert.ok(changesGlobal ? reads.includes('get') : reads.some(key => ['exact', 'list'].includes(key)),
          'reconciliar ' + op + ' ' + when + ' antes de outro efeito');
        if (when === 'after') assert.equal(r.effects.filter(effect => effect === op).length, 1);
        assert.equal(r.result.globalChanged, changesGlobal && h.global);
        if (!changesGlobal || when === 'after') assert.equal(h.global, true);
        if (r.result.status === 'active') {
          assert.equal(h.monitor?.path, copy(input));
          assert.equal(h.monitor.status, 'running');
          assert.equal(h.global, true);
        }
        if (h.monitor) verifyCopy(input);
      }
    }
  });

  for (const status of ['failed', 'error']) await t.test('C25 · recarga confirma falha após interrupção ' + status, async () => {
    const { input: a, run, h, box } = setup();
    active(await run(yes), a.version, true);
    const b = stage(box, '1.2.5');
    const interrupted = await run({ update: true }, { previous: a,
      after(op, host) { if (op === 'install') host.monitor.status = status; },
      read(op, host) { if (op === 'exact' && host.monitor?.path === copy(b)) return timeout; }
    }, { ...b, managed: true });
    assert.equal(interrupted.result.status, 'pending');
    receipt(b, 'prepared', a.revision);
    const resumed = await run({}, { previous: a }, { ...b, interactive: false, managed: true });
    assert.equal(resumed.result.status, 'pending');
    assert.deepEqual(resumed.effects, ['refresh', 'remove', 'install']);
    assert.equal(h.monitor.path, copy(a));
    assert.equal(h.monitor.status, 'running');
    receipt(a, 'restored');
  });

  for (const probe of ['read', 'unavailable']) await t.test('C25 · retoma após registro e antes da leitura ' + probe, async () => {
    const { input: a, run, h, box } = setup();
    active(await run(yes), a.version, true);
    const b = stage(box, '1.2.5');
    const interrupted = await run({ update: true }, { previous: a,
      read(op, host) { if (op === 'exact' && host.monitor?.path === copy(b)) return timeout; }
    }, { ...b, managed: true });
    assert.equal(interrupted.result.status, 'pending');
    assert.equal(h.monitor.path, copy(b));
    receipt(b, 'prepared', a.revision);
    const resumed = await run({}, { previous: a, verify: async () => probe }, { ...b, managed: true });
    assert.equal(resumed.result.probe, probe);
    if (probe === 'read') {
      assert.equal(resumed.result.status, 'active');
      receipt(b, 'running', a.revision);
    } else {
      assert.equal(resumed.result.status, 'pending');
      assert.equal(h.monitor.path, copy(a));
      receipt(a, 'restored');
    }
  });

  await t.test('C25 · registro ativo com RPC incompatível restaura a revisão anterior verificada', async () => {
    const { input: a, run, h, box } = setup();
    active(await run(yes), a.version, true);
    const b = stage(box, '1.2.5');
    const update = await run({ update: true }, { previous: a, verify: async () => 'unavailable' },
      { ...b, managed: true });
    assert.equal(update.result.status, 'pending');
    assert.equal(update.result.probe, 'unavailable');
    assert.equal(h.monitor.path, copy(a));
    assert.equal(h.monitor.status, 'running');
  });

  await t.test('chave efetiva, carregamento, falha do autoteste e reversão de atualização interrompida', async () => {
    const denied = setup();
    const refused = await denied.run(yes, { fault: { op: 'global', when: 'before', response: error } });
    assert.deepEqual(refused.effects, ['global']);
    assert.equal(denied.h.global, false);
    assert.equal(refused.result.globalChanged, false);
    assert.notEqual(refused.result.status, 'active');
    const partial = setup();
    const uncertain = await partial.run(yes, { fault: { op: 'install', when: 'after' },
      read(op, h) { if (h.monitor && ['exact', 'list'].includes(op)) return timeout; } });
    assert.deepEqual(uncertain.effects, ['global', 'install']);
    assert.equal(uncertain.result.status, 'pending');
    assert.equal(uncertain.result.globalChanged, true);
    assert.equal(partial.h.global, true);
    assert.notEqual(uncertain.result.running, true);
    verifyCopy(partial.input);

    const waiting = setup(true);
    let polls = 0;
    const loaded = await waiting.run(yes, { read(op, h) {
      if (h.monitor && op === 'exact' && ++polls === 1) return success([{ ...h.monitor, status: 'loading' }]);
    } });
    assert.ok(polls >= 2);
    active(loaded, waiting.input.version, false);

    for (const damage of ['intact', 'corrupt', 'foreign']) {
      const { input: a, run, h, box } = setup();
      active(await run(yes), a.version, true);
      const b = stage(box, '1.2.5');
      const other = join(box, 'externo');
      const r = await run({ update: true }, { previous: a, after(op, state) {
        if (op !== 'install' || state.monitor.path !== copy(b)) return;
        state.monitor.status = 'failed';
        state.monitor.error = secret;
        if (damage === 'corrupt') write(join(copy(a), 'index.server.ts'), 'alterado');
        if (damage === 'foreign') state.monitor.path = other;
      } }, b);
      ordered(r.events, '?update', 'remove', 'install');
      assert.equal(h.global, true);
      assert.ok(!(r.result.status === 'active' && r.result.version === b.version));
      if (damage === 'intact') {
        ordered(r.events, 'install', 'remove', 'install', 'exact');
        assert.equal(h.monitor.path, copy(a));
        assert.equal(h.monitor.status, 'running');
        verifyCopy(a);
      } else {
        assert.equal(r.result.status, 'pending');
        assert.notEqual(h.monitor?.path, copy(a));
        if (damage === 'foreign') assert.equal(h.monitor.path, other);
        assert.ok(fs.existsSync(copy(a)));
        verifyCopy(b);
      }
    }
  });

  await t.test('install.mjs preserva JSON único, stderr, códigos, originais e cópias em uso', () => {
    const { input, box } = setup();
    const dest = join(box, 'cli destino');
    fs.mkdirSync(dest);
    exerciseInstaller({ ...input, dest }, box);
  });
});

// Processo filho só para a CLI da Fábrica. Interceptar também as tentativas de chamar o Paseo
// em automação, sem interferir na transação local de arquivos do Windows.
function exerciseInstaller(input, box) {
  const { source, dest, home } = input;
  const packageFile = join(source, 'package.json');
  const pkg = json(packageFile);
  for (const name of ['install.mjs', 'core/package.mjs', 'core/monitor-install.mjs',
    'tdd-orchestrator/lib/fs-transaction/index.mjs', 'tdd-orchestrator/lib/quality.mjs']) {
    write(join(source, name), fs.readFileSync(join(root, name)));
    pkg.files.push(name);
  }
  pkg.files.sort();
  write(packageFile, JSON.stringify(pkg));
  const original = 'versão original';
  const live = join(dest, 'package.json');
  write(live, original);
  const guard = join(box, 'terminal.mjs');
  const trace = join(box, 'trace');
  write(guard, [
    "import cp from 'node:child_process';",
    "import fs from 'node:fs';",
    "import { syncBuiltinESMExports } from 'node:module';",
    "if (process.env.FAKE_TTY === '1') for (const stream of [process.stdin, process.stdout, process.stderr])",
    "  Object.defineProperty(stream, 'isTTY', { value: true });",
    "for (const name of ['spawn', 'spawnSync', 'execFile', 'execFileSync', 'exec', 'execSync', 'fork']) {",
    "  const original = cp[name];",
    "  cp[name] = (file, args, opts) => {",
    "    if (process.platform === 'win32' && name === 'spawnSync' && /powershell[.]exe$/i.test(file)",
    "      && args.includes('-NonInteractive') && typeof opts.input === 'string') return original(file, args, opts);",
    "    fs.appendFileSync(process.env.TRACE, JSON.stringify([file, args, Boolean(opts?.shell)]) + '\\n');",
    "    throw Object.assign(new Error('sentinela-privada-47'), { code: 'ENOENT' });",
    "  };",
    "}",
    "syncBuiltinESMExports();",
  ].join('\n'));

  function cli(mode, code, tty = false, expectProbe = false) {
    write(trace, '');
    const args = ['--import', pathToFileURL(guard).href, join(source, 'install.mjs'), '--dest', dest];
    if (mode !== 'install') args.push('--' + mode);
    const result = spawnSync(process.execPath, args, { cwd: box, encoding: 'utf8', timeout: 20_000,
      input: '', windowsHide: true, env: { ...process.env, NODE_OPTIONS: '', PASEO_HOME: home,
        FAKE_TTY: tty ? '1' : '0', TRACE: trace } });
    assert.ifError(result.error);
    assert.equal(result.status, code);
    assert.doesNotMatch(result.stderr, /sentinela-privada-47/);
    const calls = fs.readFileSync(trace, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
    if (expectProbe) {
      assert.ok(calls.length > 0);
      for (const [file, argv, shell] of calls) {
        assert.equal(file, 'paseo');
        assert.equal(shell, false);
        assert.ok(argv.includes('--version'));
      }
      assert.match(result.stderr, /monitor|paseo/i);
    } else {
      assert.deepEqual(calls, []);
      if (!tty) assert.equal(result.stderr, '');
    }
    assert.equal(result.stdout.trim().split('\n').length, 1);
    const output = JSON.parse(result.stdout);
    assert.equal(output.ok, code === 0);
    assert.equal(output.mode, mode);
    return output;
  }

  const initial = tree(dest);
  const drift = cli('check', 1, true);
  assert.ok(drift.drift.includes('package.json'));
  assert.deepEqual(tree(dest), initial);
  const installed = cli('install', 0);
  assert.deepEqual(Object.keys(installed).sort(), ['backups', 'changed', 'mode', 'ok']);
  assert.ok(installed.changed.includes('package.json'));
  assert.deepEqual(json(live), pkg);
  assert.deepEqual(cli('check', 0), { ok: true, mode: 'check', drift: [] });
  assert.deepEqual(cli('install', 0, true, true), { ok: true, mode: 'install', changed: [], backups: [] });
  fs.cpSync(join(source, prefix), copy(input), { recursive: true });
  const checked = tree(dest);
  assert.deepEqual(cli('check', 0, true), { ok: true, mode: 'check', drift: [] });
  assert.deepEqual(tree(dest), checked);
  const rollback = cli('rollback', 0);
  assert.deepEqual(Object.keys(rollback).sort(), ['mode', 'ok', 'preserved', 'removed', 'restored']);
  assert.deepEqual(rollback.restored, ['package.json']);
  assert.equal(fs.readFileSync(live, 'utf8'), original);
  verifyCopy(input);
  assert.deepEqual(fs.readdirSync(home), []);
}
