import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import test from 'node:test';

const id = 'fabrica-monitor';
const serverId = 'servidor-local';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));

function write(file, bytes) {
  fs.mkdirSync(dirname(file), { recursive: true });
  fs.writeFileSync(file, bytes);
}

// Incluir regravações idênticas, temporários e diretórios criados durante uma recusa.
function snapshot(root) {
  return sha(JSON.stringify(fs.readdirSync(root).sort().map(name => {
    const file = join(root, name);
    const st = fs.lstatSync(file, { bigint: true });
    assert.ok(st.isDirectory() || (st.isFile() && st.nlink === 1n));
    return [name, String(st.ino), String(st.mtimeNs), st.isDirectory() ? snapshot(file) : sha(fs.readFileSync(file))];
  })));
}

function stage(root, version) {
  const source = join(root, 'fonte ' + version);
  const dest = join(root, 'destino');
  const plugin = {
    'index.client.tsx': 'export default {};',
    'index.server.ts': 'export default {};',
    'package.json': JSON.stringify({ name: id, version, type: 'module' }),
    'paseo-plugin.json': JSON.stringify({ name: 'Monitor', id, version, client: 'index.client.tsx', server: 'index.server.ts' }),
    'server/reader.js': 'export const reader = {};',
    'shared/contract.ts': 'export const protocol = 1;',
  };
  const names = Object.keys(plugin).sort();
  const revision = sha(JSON.stringify(names.map(name => [name, sha(plugin[name])])));
  const prefix = 'plugins/' + id + '/';
  const files = ['package.json', ...names.map(name => prefix + name)];
  for (const base of [source, dest]) {
    write(join(base, 'package.json'), JSON.stringify({ version, files }));
    for (const name of names) write(join(base, prefix, name), plugin[name]);
  }
  return { source, dest, version, revision, home: join(root, 'perfil local'),
    filesOk: true, interactive: true, mode: 'install' };
}

function row(path, enabled = true) {
  return { name: id, id, required: false, enabled, status: enabled ? 'running' : 'disabled',
    path, installation: { identity: { kind: 'directory', path } } };
}

function fixture(parent, action) {
  const root = fs.mkdtempSync(join(parent, 'c-'));
  const old = stage(root, '0.14.0');
  const { home, dest, revision } = old;
  fs.mkdirSync(home);
  const area = join(dest, '.factory-install', 'monitor');
  const copy = join(area, revision);
  fs.cpSync(join(old.source, 'plugins', id), copy, { recursive: true });
  const hostKey = sha(JSON.stringify([serverId, home]));
  const receipt = join(area, 'receipts', hostKey + '.json');
  const enabled = action !== 'reactivate';
  write(receipt, JSON.stringify({ version: 1, hostKey, pluginId: id, revision,
    previous: null, wasEnabled: null, step: enabled ? 'running' : 'disabled' }) + '\n');
  const input = action === 'update' ? stage(root, '0.14.1') : { ...old };
  if (action === 'rollback') input.mode = 'rollback';
  return { root, copy, receipt, input, monitor: row(copy, enabled), target: join(area, input.revision) };
}

const success = data => ({ code: 0, timedOut: false, stderr: 'diagnostico-privado',
  stdout: (typeof data === 'string' ? data : JSON.stringify(data)) + '\n' });

async function drive(manage, f, action, fault = '') {
  const { input, receipt, root, copy, target } = f;
  const { home } = input;
  const status = { serverId, home, localDaemon: 'running', connectedDaemon: 'reachable',
    listen: '127.0.0.1:16769', daemonVersion: '0.22.4' };
  const config = { source: 'configured', path: 'pluginsEnabled', set: true, value: true };
  const other = { ...row(join(home, 'outro')), id: 'outro', name: 'Outro' };
  const foreign = row(join(home, 'externo'), f.monitor.enabled);
  const commands = {
    version: ['--version'],
    status: ['status', '--json'],
    get: ['daemon', 'config', 'get', 'pluginsEnabled'],
    list: ['plugin', 'ls', '--json'],
    exact: ['plugin', 'ls', id, '--json'],
    remove: ['plugin', 'remove', id, '--json'],
    install: ['plugin', 'install', action === 'rollback' ? copy : target, '--json'],
    disable: ['plugin', 'disable', id, '--json'],
    enable: ['plugin', 'enable', id, '--json'],
  };
  const events = [], effects = [], violations = [], messages = [], prompts = [];
  let accepted = false;
  let injected = false;
  let expected = snapshot(root);

  function invoke(file, argv, ms) {
    assert.equal(file, 'paseo');
    assert.equal(ms, 5000);
    const op = Object.keys(commands).find(key => {
      const args = key === 'version' ? commands[key] : ['--home', home, ...commands[key]];
      return JSON.stringify(argv) === JSON.stringify(args);
    });
    assert.ok(op, 'comando ou perfil fora do contrato');
    assert.ok(events.length < 120, 'consultas sem limite');
    const prepared = read(receipt).step === 'prepared';
    events.push({ op, prepared });
    switch (op) {
      case 'version': return success('0.22.4');
      case 'status': return success(status);
      case 'get': return success(config);
      case 'list':
        if (accepted && fault === 'inventário') {
          injected = true;
          return success([other, foreign]);
        }
        return success(f.monitor ? [other, f.monitor] : [other]);
      case 'exact': {
        if (!f.monitor) return success([]);
        // A outra origem é internamente coerente. Só a comparação entre consultas a distingue.
        if (fault === 'entrada' || (accepted && fault === 'origem') || (prepared && fault === 'preparação')) {
          injected = true;
          return success([foreign]);
        }
        if (accepted) {
          const row = f.monitor;
          const variants = {
            preferência: [{ ...row, enabled: !row.enabled }],
            estado: [{ ...row, status: 'failed' }],
            obrigatório: [{ ...row, required: true }],
            identidade: [{ ...row, installation: foreign.installation }],
            duplicata: [row, row],
          };
          if (Object.hasOwn(variants, fault)) {
            injected = true;
            return success(variants[fault]);
          }
        }
        return success([f.monitor]);
      }
    }
    effects.push(op);
    assert.ok(accepted, 'efeito sem consentimento');
    if (op === 'remove') {
      assert.ok(f.monitor);
      f.monitor = null;
      if (fault === 'após remoção') {
        write(join(target, 'server/reader.js'), 'alterado por terceiro');
        injected = true;
      }
    } else if (op === 'install') {
      assert.equal(f.monitor, null);
      f.monitor = row(commands.install[2]);
    } else {
      assert.ok(f.monitor);
      f.monitor = row(f.monitor.path, op === 'enable');
    }
    return success({ ok: true, reloaded: true, reloadRequired: false });
  }

  const result = await manage(input, {
    async run(...args) {
      // A captura de falhas de transporte pelo instalador não pode ocultar erros do adaptador.
      try { return invoke(...args); }
      catch (error) {
        violations.push(error);
        return { code: 1, timedOut: false, stdout: '', stderr: '' };
      }
    },
    async ask(choice, info) {
      prompts.push({ choice, info });
      events.push({ op: '?' + choice });
      if (choice !== action || accepted) return false;
      accepted = true;
      if (fault === 'bytes') {
        write(join(copy, 'server/reader.js'), 'alterado por terceiro');
        expected = snapshot(root);
        injected = true;
      }
      return true;
    },
    tell(message) { messages.push(message); },
  });
  if (violations.length) throw violations[0];
  assert.equal(result.filesOk, true);
  assert.equal(result.client, 'unverified');
  assert.equal(result.globalChanged, false);
  const report = JSON.stringify([result, prompts, messages]);
  for (const value of [root, 'diagnostico-privado']) {
    assert.ok(!report.includes(JSON.stringify(value).slice(1, -1)), 'dado privado no relatório');
  }
  return { result, events, effects, injected, expected };
}

function checked(events, from, to, reads) {
  const names = events.map(event => event.op);
  const start = names.indexOf(from);
  const end = names.indexOf(to, start + 1);
  assert.ok(start >= 0 && end > start, 'faltou ' + from + ' antes de ' + to);
  const between = events.slice(start + 1, end);
  for (const read of reads) {
    assert.ok(between.some(event => event.op === read), 'faltou ' + read + ' entre ' + from + ' e ' + to);
  }
  return between;
}

function pending(run) {
  assert.ok(run.injected, 'divergência não exercitada');
  assert.ok(['failed', 'pending'].includes(run.result.status));
  assert.notEqual(run.result.running, true);
}

test('Instalador reconfirma origem individual e inventário antes de modificar ou remover o Monitor', async t => {
  const url = new URL('../core/monitor-install.mjs', import.meta.url);
  if (!fs.existsSync(url)) assert.fail('Falta core/monitor-install.mjs');
  const { manageMonitor } = await import(url.href);
  assert.equal(typeof manageMonitor, 'function');
  const temp = fs.realpathSync.native(tmpdir());
  const parent = fs.mkdtempSync(join(temp, 'posse-'));
  t.after(() => {
    assert.ok(dirname(parent) === temp && fs.realpathSync.native(parent) === parent);
    fs.rmSync(parent, { recursive: true });
  });

  const common = ['entrada', 'origem', 'inventário', 'bytes', 'preferência'];
  for (const fault of [...common, 'estado', 'obrigatório', 'identidade', 'duplicata']) {
    const actions = common.includes(fault) ? ['rollback', 'update', 'disable', 'reactivate'] : ['rollback'];
    for (const action of actions) {
      const f = fixture(parent, action);
      const original = JSON.stringify(f.monitor);
      const run = await drive(manageMonitor, f, action, fault);
      const label = action + ' com divergência de ' + fault;
      assert.deepEqual(run.effects, [], label + ' não pode alterar o host');
      assert.ok(JSON.stringify(f.monitor) === original, label);
      assert.equal(snapshot(f.root), run.expected, label + ' deve preservar recibo, cópias e demais arquivos');
      pending(run);
      assert.ok(run.events.some(e => e.op === 'list'));
      if (fault === 'entrada') assert.ok(run.events.some(e => e.op === 'exact'));
      else assert.ok(run.events.some(e => e.op === '?' + action));
    }
  }

  // Provar novamente a posse após a publicação de prepared e antes de remover.
  const late = fixture(parent, 'update');
  const changed = await drive(manageMonitor, late, 'update', 'preparação');
  assert.deepEqual(changed.effects, []);
  pending(changed);
  assert.ok(late.monitor?.path === late.copy);
  assert.equal(read(late.receipt).step, 'prepared');
  assert.equal(read(late.receipt).previous, basename(late.copy));

  const damaged = fixture(parent, 'update');
  const interrupted = await drive(manageMonitor, damaged, 'update', 'após remoção');
  assert.deepEqual(interrupted.effects, ['remove']);
  pending(interrupted);
  assert.equal(damaged.monitor, null);
  assert.ok(fs.existsSync(damaged.copy));

  // Caminho positivo da mesma CLI, sem versão na listagem. Uma recusa universal não basta.
  const f = fixture(parent, 'update');
  const update = await drive(manageMonitor, f, 'update');
  assert.deepEqual(update.effects, ['remove', 'install']);
  assert.equal(update.result.status, 'active');
  assert.equal(update.result.version, f.input.version);
  assert.ok(f.monitor.path === f.target);
  const reads = ['status', 'get', 'list', 'exact'];
  const before = checked(update.events, '?update', 'remove', reads);
  for (const op of ['list', 'exact']) {
    assert.ok(before.some(e => e.op === op && !e.prepared), op + ' antes da preparação');
    assert.ok(before.some(e => e.op === op && e.prepared), op + ' após a preparação');
  }
  checked(update.events, 'remove', 'install', ['list']);
  assert.equal(read(f.receipt).previous, basename(f.copy));
  assert.equal(read(f.receipt).step, 'running');

  f.input.mode = 'rollback';
  const back = await drive(manageMonitor, f, 'rollback');
  assert.deepEqual(back.effects, ['remove', 'install']);
  checked(back.events, '?rollback', 'remove', reads);
  checked(back.events, 'remove', 'install', ['list']);
  assert.equal(back.result.status, 'kept');
  assert.ok(f.monitor.path === f.copy && f.monitor.enabled);
  assert.equal(read(f.receipt).step, 'restored');
  assert.equal(read(f.receipt).revision, basename(f.copy));

  const same = fixture(parent, 'disable');
  for (const [action, effect, step] of [['disable', 'disable', 'disabled'], ['reactivate', 'enable', 'running']]) {
    const run = await drive(manageMonitor, same, action);
    assert.deepEqual(run.effects, [effect]);
    checked(run.events, '?' + action, effect, reads);
    assert.equal(same.monitor.enabled, effect === 'enable');
    assert.equal(read(same.receipt).step, step);
  }
});
