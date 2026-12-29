import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

const project = dirname(import.meta.dirname);
const hash = value => createHash('sha256').update(value).digest('hex');
const read = file => fs.readFileSync(file, 'utf8');
function put(file, data) {
  fs.mkdirSync(dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof data === 'string' ? data : JSON.stringify(data));
  return file;
}

const id = 'fabrica-config';
const version = '1.2.3';

// A CLI do Paseo e o terminal são fronteiras simuladas no processo filho.
// O estado sobrevive entre chamadas, inclusive em caso de resposta perdida.
function simulate(cp, readline, fs, syncBuiltinESMExports) {
  const { HOST_FILE: file, PASEO_HOME: home, TTY } = process.env;
  const h = JSON.parse(fs.readFileSync(file));
  const save = () => fs.writeFileSync(file, JSON.stringify(h));
  const original = cp.execFile;
  cp.execFile = (command, args, options, callback) => {
    if (command === process.execPath) {
      const index = args.indexOf(process.env.FABRICA_PASEO_CLI);
      if (index < 0) return original(command, args, options, callback);
      h.npmLauncher = true;
      command = 'paseo';
      args = args.slice(index + 1);
    }
    const [scope, action, value] = args[0] === '--home' ? args.slice(2) : args;
    h.calls++;
    let data, error;
    if (command !== 'paseo' || options.shell || (scope !== '--version' && args[1] !== home)) {
      h.forbidden = true;
    } else if (scope === '--version') data = h.version;
    else if (scope === 'status') data = { local: true, running: !h.offline,
      serverId: 'ensaio', home, version: h.version, listen: '127.0.0.1:7777' };
    else if (scope === 'daemon' && action === 'config' && value === 'get') data = h.global;
    else if (scope === 'plugin' && action === 'ls') {
      const rows = h.editor ? [...h.others, h.editor] : [...h.others];
      if (h.monitor) rows.push(h.monitor);
      data = value === '--json' ? rows : rows.filter(row => row.id === value);
    } else if (scope === 'plugin' && action === 'install' && value.includes('monitor') && !h.monitor && h.global) {
      h.monitor = { id:'fabrica-monitor', required:false, enabled:true, source:'directory',
        status:'running', path:value };
      h.monitorEffects.push('install');
      data = {ok:true};
    } else if (scope === 'plugin' && action === 'remove' && value === 'fabrica-monitor' && h.monitor) {
      h.monitor = null;
      h.monitorEffects.push('remove');
      data = {ok:true};
    } else {
      h.effects.push(action);
      if (scope === 'daemon' && args.slice(-3).join(' ') === 'set pluginsEnabled true') h.global = true;
      else if (scope === 'plugin' && action === 'install' && !h.editor && h.global) {
        if (h.fault === 'before') error = { code: 1 };
        else {
          h.editor = { id: 'fabrica-config', required: false, enabled: true, source: 'directory',
            status: h.fault === 'after' ? 'failed' : 'running', path: value };
          if (h.fault === 'lost') error = { killed: true };
        }
        delete h.fault;
      } else if (scope === 'plugin' && value === 'fabrica-config' && action === 'remove') h.editor = null;
      else h.forbidden = true;
      data = { ok: true };
    }
    save();
    callback(error, typeof data === 'string' ? data : JSON.stringify(data));
    return {};
  };
  if (TTY) {
    for (const stream of [process.stdin, process.stdout, process.stderr]) Object.defineProperty(stream, 'isTTY', { value: true });
    readline.createInterface = () => ({
      once() {}, close() {},
      async question(question) {
        h.questions.push(question);
        if (h.mutate) { h.others[0].enabled = false; delete h.mutate; }
        save();
        return h.answers.shift() ?? '';
      },
    });
  }
  syncBuiltinESMExports();
}

function fixture(t) {
  const temp = fs.realpathSync(tmpdir());
  const box = fs.mkdtempSync(join(temp, 'config-install-'));
  t.after(() => {
    assert.equal(dirname(box), temp);
    fs.rmSync(box, { recursive: true, force: true });
  });
  const source = join(box, 'src'), dest = join(box, 'destino local'), home = join(box, 'perfil');
  for (const dir of [dest, home]) fs.mkdirSync(dir);
  const files = ['package.json'];
  function add(name, bytes) {
    files.push(name);
    return put(join(source, name), bytes);
  }
  for (const name of ['install.mjs', 'core/package.mjs', 'tdd-orchestrator/lib/fs-transaction/index.mjs',
    'tdd-orchestrator/lib/quality.mjs', ...fs.readdirSync(join(project, 'core')).filter(n => n.endsWith('install.mjs')).map(n => 'core/' + n)]) {
    add(name, read(join(project, name)));
  }
  for (const name of [id, 'fabrica-monitor']) {
    const dir = 'plugins/' + name + '/';
    add(dir + 'package.json', { name, version, type: 'module' });
    add(dir + 'paseo-plugin.json', { id: name, version, server: 'index.server.ts', client: 'index.client.tsx',
      requirements: { paseo: '>=0.22.4' } });
    for (const entry of ['index.server.ts', 'index.client.tsx', 'shared/contract.ts', 'server/version.ts',
      ...(name === id ? ['server/engine.js','server/binding.ts'] : ['server/reader.js'])]) add(dir + entry, 'export default null;');
  }
  const service = 'export const schema = 1;';
  add('adapters/paseo.mjs', `
    export async function probeMonitor(key,home,status) {
      if (!key || home!==process.env.PASEO_HOME || status.serverId!=='ensaio') throw Error('host');
      return 'empty';
    }
  `);
  add('core/project-service.mjs', service);
  add('core/project-store.mjs', 'export const activeDocuments = () => Number(process.env.DOCS);');
  add('bin/factory.mjs', `
    import fs from 'node:fs';
    import {homedir} from 'node:os';
    const valid = process.argv.slice(2).join(' ') === 'config validate' && fs.readFileSync(homedir() + '/factory.json', 'utf8') === 'valido';
    console.log(JSON.stringify({version:1,action:'config validate',status:valid?'ok':'blocked',error:valid?null:'CONFIG_INVALID',
      result: valid ? {configVersion:1,targetCount:2}: null}));
    if (!valid) process.exitCode = 1;
  `);
  put(join(source,'package.json'), { type: 'module', version, files: files.sort() });
  const profile = put(join(home,'factory.json'),'valido');
  const entry = join(source,'plugins',id,'index.client.tsx');
  const preload = put(join(box,'preload.mjs'), `
    import cp from 'node:child_process';
    import readline from 'node:readline/promises';
    import fs from 'node:fs';
    import {syncBuiltinESMExports} from 'node:module';
    (${simulate})(cp,readline,fs,syncBuiltinESMExports);
  `);
  const h = { global: true, version: '0.22.4', editor: null, others: [{ id: 'externo', enabled: true, required: false,
    path: join(home, 'outro'), status: 'running', installation: { identity: { kind: 'npm', packageName: 'exemplo' } } }] };
  const hostFile = join(box,'paseo.json');
  const area = join(dest, '.factory-install/config');
  function run(code, args = ['--paseo'], answers, docs = 0, cli = '') {
    put(hostFile, { ...h, effects: [], monitorEffects: [], calls: 0, questions: [], answers });
    const r = spawnSync(process.execPath, ['--import', pathToFileURL(preload).href, join(source,'install.mjs'), '--dest', dest, ...args],
      { encoding: 'utf8', timeout: 60_000, windowsHide: true, input: '', cwd: box,
        env: { ...process.env, NODE_OPTIONS: '', USERPROFILE: home, HOME: home, PASEO_HOME: home, FABRICA_PASEO_CLI: cli,
          TTY: answers ? 'true' : '', DOCS: String(docs), HOST_FILE: hostFile } });
    assert.ifError(r.error);
    for (const k of Object.keys(h)) delete h[k];
    Object.assign(h, JSON.parse(read(hostFile)));
    assert.ok(!h.forbidden);
    assert.equal(r.status, code, r.stderr);
    if (code === 1) return;
    assert.equal(r.stdout.trim().split('\n').length, 1);
    const result = JSON.parse(r.stdout);
    assert.equal(result.ok, true);
    if (result.editor && args[0] !== '--rollback') {
      assert.match(r.stderr, /código local/i);
      assert.match(r.stderr, /Android/);
      assert.equal(result.editor.client, 'unverified');
      assert.equal(result.editor.expectedVersion, JSON.parse(read(join(source,'package.json'))).version);
    }
    return result;
  }
  return { run, h, profile, entry, dest, area, service, home };
}

test('C38 · recusar Monitor preserva editor automático, vínculo do perfil e reinstalação sem recarga', t => {
  const { run, h, profile, area, dest, service, home } = fixture(t);
  const others = structuredClone(h.others);
  const { editor, monitor } = run(2, [], ['']);
  assert.equal(monitor.status,'skipped');
  assert.deepEqual(h.monitorEffects,[]);
  assert.equal(editor?.status, 'active');
  assert.equal(editor.configuration, 'valid');
  assert.equal(editor.version, version);
  assert.equal(editor.host, 'local');
  assert.ok(editor.running && editor.enabled);
  assert.deepEqual(h.effects, ['install']);
  assert.equal(h.questions.length, 1);
  assert.match(h.questions[0], /Monitor/);
  assert.equal(dirname(h.editor.path), area);
  const binding = read(join(h.editor.path,'server/binding.ts'));
  assert.ok(binding.includes(JSON.stringify({ cli: join(dest,'bin/factory.mjs'), profile: hash(fs.realpathSync.native(home)), version, service: hash(service) })));
  const copy = h.editor.path;
  const enabled = run(0);
  assert.equal(enabled.editor.status, 'active');
  assert.equal(enabled.monitor.status, 'active');
  assert.equal(enabled.monitor.probe, 'empty');
  assert.deepEqual(h.monitorEffects,['install']);
  assert.equal(run(0).monitor.status,'active');
  assert.deepEqual(h.monitorEffects,[]);
  assert.equal(h.editor.path, copy);
  assert.deepEqual(h.effects, []);
  assert.deepEqual(h.others, others);
  assert.equal(read(profile), 'valido');
  assert.equal(fs.readdirSync(join(area, 'receipts')).length, 1);
});

test('C39 · pendências distintas, autorização global específica e revalidação do inventário', t => {
  const { run, h, profile } = fixture(t);
  h.offline = true;
  assert.equal(run(2).editor.host, 'unavailable');
  h.offline = false;
  h.version = '0.19.0';
  assert.equal(run(2).editor.reason, 'INCOMPATIBLE_HOST');
  h.version = '0.22.4';
  put(profile, 'inválido');
  assert.equal(run(2).editor.configuration, 'invalid');
  assert.equal(read(profile), 'inválido');
  assert.deepEqual(h.effects, []);
  put(profile,'valido');
  h.global = false;
  assert.equal(run(2).editor.reason, 'GLOBAL_DISABLED');
  assert.deepEqual(h.effects, []);
  h.mutate = true;
  run(2, [], ['ligar plugins', '']);
  assert.equal(h.global, false);
  assert.deepEqual(h.effects, []);
  // O perfil inválido do editor não impediu a instalação independente
  // do Monitor. Ligar os plugins reconfirma a cópia sem nova autorização.
  assert.equal(h.monitor?.id,'fabrica-monitor');
  const activation = run(0, [], ['ligar plugins']);
  assert.equal(activation.editor.status, 'active');
  assert.equal(activation.monitor.status, 'active');
  assert.deepEqual(h.monitorEffects, []);
  assert.deepEqual(h.effects, ['config','install']);
  h.editor.enabled = false;
  h.editor.status = 'disabled';
  assert.equal(run(2).editor.reason, 'EDITOR_DISABLED');
  assert.deepEqual(h.effects, []);
  h.editor.path = h.others[0].path;
  assert.equal(run(2).editor.reason, 'ORIGIN_CONFLICT');
  assert.deepEqual(h.effects, []);
});

test('C40 · falhas antes e depois da troca, retomada, legado, check e reversão assistida', t => {
  const { run, h, dest, entry, profile } = fixture(t);
  for (const mode of ['--check','--rollback']) run(1, ['--paseo',mode]);
  assert.deepEqual(fs.readdirSync(dest), []);
  assert.equal(run(0, []).editor, undefined);
  assert.equal(h.calls, 0);
  assert.equal(run(0).editor.status, 'active');
  const original = h.editor.path;
  put(entry, 'export default "nova";');
  for (const fault of ['before','after']) {
    h.fault = fault;
    assert.notEqual(run(2).editor.status, 'active');
    assert.equal(h.editor.path, original);
    assert.ok(h.global && h.editor.enabled);
  }
  h.fault = 'lost';
  assert.equal(run(0).editor.status, 'active');
  assert.notEqual(h.editor.path, original);
  assert.ok(fs.existsSync(join(original, 'index.server.ts')));
  assert.deepEqual(run(0, ['--check'], []).drift, []);
  assert.equal(h.calls, 0);
  const manifest = join(dest,'.factory-install/manifest.json');
  const previous = read(manifest);
  run(2, ['--rollback']);
  assert.equal(read(manifest), previous);
  assert.deepEqual(h.effects, []);
  run(2, ['--rollback'], ['reverter'], 1);
  assert.equal(read(manifest), previous);
  assert.deepEqual(h.effects, []);
  assert.equal(read(profile), 'valido');
  assert.ok(fs.existsSync(h.editor.path));
});

test('C26 · remoção autorizada do primeiro registro antes de desfazer arquivos, sem alterar perfil ou chave', t => {
  const { run, h, dest, profile } = fixture(t);
  assert.equal(run(0).editor.status, 'active');
  const copy = h.editor.path;
  const outcome = run(0, ['--rollback'], ['reverter']);
  assert.deepEqual(h.effects, ['remove']);
  assert.equal(h.editor,null);
  assert.equal(h.global,true);
  assert.ok(outcome.removed.includes('bin/factory.mjs'));
  assert.ok(fs.existsSync(copy));
  assert.equal(fs.existsSync(join(dest,'bin/factory.mjs')), false);
  assert.equal(read(profile), 'valido');
});

test('C40 · atualização incompatível que falha restaura arquivos e registro da mesma distribuição', t => {
  const { run, h, dest, entry, service, profile } = fixture(t);
  run(0);
  const prior = h.editor.path;
  const source = join(dirname(dest), 'src');
  const pkg = JSON.parse(read(join(source, 'package.json')));
  const after = '1.3.0';
  for (const name of ['package.json','plugins/fabrica-config/package.json','plugins/fabrica-config/paseo-plugin.json',
    'plugins/fabrica-monitor/package.json','plugins/fabrica-monitor/paseo-plugin.json']) {
    const file = join(source,name);
    put(file, { ...JSON.parse(read(file)), version: after });
  }
  put(join(source, 'core/project-service.mjs'), 'export const schema = 2;');
  put(entry, 'export default "nova versão";');
  for (const fault of ['before','after']) {
    h.fault = fault;
    const {editor} = run(2);
    assert.equal(editor.reason, 'PREVIOUS_RESTORED');
    assert.equal(h.editor?.path, prior);
    assert.equal(editor.version, version);
    assert.deepEqual(JSON.parse(read(join(dest, 'package.json'))), pkg);
    assert.equal(read(join(dest,'core/project-service.mjs')), service);
    assert.equal(read(join(dest,'plugins/fabrica-config/index.client.tsx')), 'export default null;');
  }
  assert.equal(run(0).editor.version, after);
  assert.notEqual(h.editor.path, prior);
  assert.equal(read(profile), 'valido');
});

test('C31 · cópia sem editor bloqueia retirada de motor com documentos ativos sem consultar o host', t => {
  const { run, h, dest } = fixture(t);
  run(0, []);
  const manifest = join(dest,'.factory-install/manifest.json');
  const before = read(manifest);
  const {editor} = run(2,['--rollback'],undefined,1);
  assert.equal(editor.reason,'ACTIVE_DOCUMENTS');
  assert.equal(h.calls,0);
  assert.equal(read(manifest),before);
  assert.ok(fs.existsSync(join(dest,'bin/factory.mjs')));
});

test('C38 · lançador npm explícito usa Node sem shell, valida a origem e não cai no desktop', t => {
  const { run, h, home } = fixture(t);
  const npm = join(home, 'node_modules/@getpaseo/cli');
  const cli = put(join(npm,'bin/paseo'),'#!/usr/bin/env node\n');
  const meta = put(join(npm,'package.json'),{name:'outro',bin:{paseo:'bin/paseo'}});
  run(2, ['--paseo'], undefined, 0, cli);
  assert.equal(h.calls,0);
  put(meta,{name:'@getpaseo/cli',version:'0.23.0',bin:{paseo:'bin/paseo'}});
  h.version='0.23.0';
  assert.equal(run(0, ['--paseo'], undefined, 0, cli).editor.status,'active');
  assert.equal(h.npmLauncher, true);
});
