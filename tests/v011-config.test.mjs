import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { test as nodeTest } from 'node:test';
import { fileURLToPath } from 'node:url';
import { MessageChannel, receiveMessageOnPort, Worker } from 'node:worker_threads';
import { openRun, inventory } from '../core/store.mjs';
import { copyFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { packageFiles } from '../core/package.mjs';
import { prove } from '../core/proof.mjs';

const test = resolve(process.argv[1]) === fileURLToPath(import.meta.url) ? nodeTest : () => {};
export const project = fileURLToPath(new URL('../', import.meta.url));
const guide = fs.readFileSync(join(project, 'docs/propostas/guia-0.11.0.md'), 'utf8');
const examples = [...guide.matchAll(/```json\s*([\s\S]*?)```/g)].map(m => JSON.parse(m[1]));
export const documents = ['spec.md', 'plan.md', 'tasks.md', 'contracts/interface-contract.md', 'guia.md'];
export const hash = bytes => createHash('sha256').update(bytes).digest('hex');
export const read = file => fs.readFileSync(file, 'utf8');
export function put(file, data) {
  fs.mkdirSync(dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof data === 'string' ? data : JSON.stringify(data));
  return file;
}

// Instalado no processo filho, antes de carregar o adaptador. Só os comandos
// reais de prova local e Git da árvore descartável podem criar subprocessos.
function offline(cp, fs, path, net, syncBuiltinESMExports, promisify, options) {
  const base = path.dirname(options.root);
  const { root, configFile, sessions, trace } = options;
  // A abertura também consulta o workspace. Arquivar entre a conferência e
  // a reserva do comando sob teste, sem contar consultas do processo anterior.
  let visibleChecks = 0;
  const record = event => fs.appendFileSync(trace, JSON.stringify(event) + '\n');
  const deny = () => { record({ op: 'forbidden' }); throw Error('offline'); };
  net.Socket.prototype.connect = globalThis.fetch = deny;
  const rows = () => fs.existsSync(sessions) ?
    fs.readFileSync(sessions, 'utf8').trim().split('\n').map(s => JSON.parse(s)) : [];
  const workspaces = () => [{ workspaceId: 'ws-original', cwd: root }, ...rows().filter(r => r.created)];
  const local = cwd => cwd && path.resolve(cwd).startsWith(base + path.sep);
  const spawnSync = cp.spawnSync;
  // Na base descartável com HEAD válido, o Git pode devolver raiz, objeto e
  // branch juntos. Consumir só a sequência contígua no mesmo diretório.
  let readings = [];
  function gitRead(file, args, opts) {
    const query = args.slice(3).join(' ');
    const key = JSON.stringify([opts.cwd, ...args.slice(0, 3)]);
    const next = readings.shift();
    if (next?.key === key && next.query === query) return next.result;
    readings = [];
    if (args[2] === 'rev-parse' && query === '--show-toplevel') {
      const result = spawnSync(file, [...args, 'HEAD', '--abbrev-ref', 'HEAD'], opts);
      const lines = result.stdout?.trimEnd().split(/\r?\n/);
      if (result.status === 0 && !result.stderr && lines.length === 3 && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(lines[1])) {
        const part = stdout => ({ ...result, stdout: stdout + '\n' });
        readings = [{ key, query: '--verify HEAD', result: part(lines[1]) },
          { key, query: '--abbrev-ref HEAD', result: part(lines[2]) }];
        queueMicrotask(() => { readings = []; });
        return part(lines[0]);
      }
    }
    return spawnSync(file, args, opts);
  }
  cp.spawnSync = (file, args, opts) => {
    if (!local(opts?.cwd) || opts.shell || !(file === process.execPath && args.includes('--test') ||
        options.git && file === 'git')) return deny();
    record({ op: file === 'git' ? 'git' : 'tap', args });
    if (file === 'git' && options.gitExe) return gitRead(options.gitExe, args, opts);
    readings = [];
    return spawnSync(file, args, opts);
  };
  for (const name of ['exec', 'execSync', 'fork', 'spawn']) cp[name] = deny;
  const execFileSync = cp.execFileSync;
  cp.execFileSync = (file, args, opts) => options.git && file === 'git' && local(opts?.cwd) && !opts.shell
    ? execFileSync(file, args, opts) : deny();
  const execFile = cp.execFile;
  cp.execFile = (file, argv, opts, cb) => {
    if (options.git && file === 'git' && local(opts?.cwd) && !opts.shell) return execFile(file, argv, opts, cb);
    if (!argv.includes('--json')) return deny();
    const cli = argv.slice(argv.indexOf('--json') + 1);
    const arg = flag => cli[cli.indexOf(flag) + 1];
    const op = ['workspace', 'provider'].includes(cli[0]) ? cli.slice(0, 2).join(' ') : cli[0];
    const labels = Object.fromEntries(cli.flatMap((a, i) => a === '--label' ? [cli[i + 1].split('=')] : []));
    const id = cli.at(-1);
    const observed = options.observeReservation && ['plugin', 'run'].includes(op)
      ? { locked: fs.existsSync(path.join(root, '.factory/runs/.integrator')),
        generation: fs.readdirSync(path.join(root, '.factory/runs', options.observeReservation, 'checkpoints'))
        .filter(key => /^\d+$/.test(key)).length } : {};
    record({ op, labels, ...observed, ...(op === 'workspace archive' ? { id } : {}) });
    const reply = value => queueMicrotask(() => cb(null, JSON.stringify(value), ''));
    const fail = () => queueMicrotask(() => cb(Error('offline fixture'), '', ''));
    if (op === 'provider ls') return reply([{ provider: 'provedor-a', status: 'available',
      enabled: 'Enabled', defaultMode: options.mode ?? 'modo-a', modeIds: [options.mode ?? 'modo-a'] }]);
    if (op === 'provider models') return reply([{ id: 'modelo-a', thinkingOptionIds: options.efforts ?? ['medium', 'high'] }]);
    if (op === 'status') return reply({ serverId: 'local-a', home: process.env.PASEO_HOME,
      localDaemon: 'running', connectedDaemon: 'reachable' });
    if (op === 'workspace ls') {
      if (options.archiveAfterCheck && !cli.includes('--background') && ++visibleChecks > 1) return reply([]);
      return reply(workspaces());
    }
    if (op === 'workspace create') {
      const cwd = arg('--path');
      if (!local(cwd) || cwd === root) return deny();
      const ws = { created: true, workspaceId: 'ws-' + rows().length, cwd };
      fs.appendFileSync(sessions, JSON.stringify(ws) + '\n');
      if (options.lostWorkspace) return fail();
      return reply(ws);
    }
    if (op === 'workspace archive') return reply({ workspaceId: id });
    if (op === 'run') {
      const workspaceId = arg('--workspace');
      const cwd = workspaces().find(ws => ws.workspaceId === workspaceId)?.cwd;
      const row = { id: 'exec-' + labels.assignment, labels, workspaceId, cwd, prompt: cli.at(-1),
        Provider: arg('--provider'), Model: arg('--model'), Thinking: arg('--thinking'), Mode: arg('--mode') };
      fs.appendFileSync(sessions, JSON.stringify(row) + '\n');
      return options.lost ? fail() : reply({ agentId: row.id, cwd });
    }
    if (op === 'ls') return reply(rows().filter(r => r.labels && Object.entries(labels)
      .every(([k, v]) => r.labels[k] === v)).map(({ id, cwd, workspaceId, labels }) => ({ id, cwd, workspaceId, labels })));
    const row = rows().find(r => r.id === id);
    if (!row) return fail();
    const answer = options.replies[row.labels.assignment];
    if (op === 'inspect') return reply({ ...row, Id: id, Cwd: row.cwd, Status: answer ? 'idle' : 'running' });
    if (op === 'logs') return reply({ agentId: id, cwd: row.cwd, items: answer ?
      [{ type: 'assistant_message', text: JSON.stringify(answer) }] : [] });
    return fail();
  };
  cp.execFile[promisify.custom] = (file, args, opts) => new Promise((ok, fail) =>
    cp.execFile(file, args, opts, (e, stdout, stderr) => e ? fail(e) : ok({ stdout, stderr })));
  if (options.revokeOnIntent) {
    const move = fs.renameSync;
    fs.renameSync = (from, to) => {
      move(from, to);
      if (path.basename(path.dirname(to)) !== 'checkpoints') return;
      const checkpoint = JSON.parse(fs.readFileSync(path.join(to, 'checkpoint.json')));
      if (checkpoint.value.jobs.at(-1)?.state === 'intent') {
        fs.writeFileSync(configFile, JSON.stringify(options.revokeOnIntent));
        record({ op: 'revoke' });
      }
    };
  }
  if (options.readFault) {
    const open = fs.openSync;
    fs.openSync = (file, ...args) => {
      if (file !== configFile) return open(file, ...args);
      if (options.readFault === 'deny') throw Object.assign(Error('denied'), { code: 'EACCES' });
      const fd = open(file, ...args);
      fs.renameSync(file, file + '.old');
      fs.copyFileSync(file + '.old', file);
      return fd;
    };
  }
  if (options.fault) {
    const { method, target, after, code } = options.fault;
    const original = fs[method];
    fs[method] = (file, ...args) => {
      if (file !== target || (method === 'openSync' && !String(args[0]).includes('x') &&
          !(Number(args[0]) & fs.constants.O_EXCL))) return original(file, ...args);
      if (after) original(file, ...args);
      record({ op: 'fault', code });
      if (after) process.exit(86);
      throw Object.assign(Error(code), { code });
    };
  }
  syncBuiltinESMExports();
}

const imports = [
  "import cp from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';",
  "import net from 'node:net'; import {syncBuiltinESMExports} from 'node:module';",
  "import {promisify} from 'node:util'; import {pathToFileURL} from 'node:url';",
].join('\n');
const install = '(' + offline.toString() + ')(cp,fs,path,net,syncBuiltinESMExports,promisify,';
const bootstrap = imports + install + "JSON.parse(fs.readFileSync('offline.json')));await import(pathToFileURL(process.argv[1]));";

// Uma instância do dublê por cenário. A CLI é recarregada a cada chamada e lê
// os checkpoints reais. Mantemos processos próprios para disputas e quedas.
function session(t, env, entry, mock) {
  const { port1, port2 } = new MessageChannel();
  const flag = new Int32Array(new SharedArrayBuffer(4));
  const code = imports + [
    "import {workerData} from 'node:worker_threads'; import os from 'node:os';",
    'const {port, flag, entry, options} = workerData;',
    'os.homedir = () => process.env.USERPROFILE;',
    install + 'options);',
    'let generation = 0;',
    'port.on("message", async request => {',
    '  const result = { signal: null, stdout: "", stderr: "" };',
    '  try {',
    '    for (const key of Object.keys(options)) delete options[key]; Object.assign(options, request.mock);',
    '    process.env = request.env;',
    '    process.argv = [process.execPath, entry, ...request.argv];',
    '    process.exitCode = 0;',
    '    console.log = value => { result.stdout += value + "\\n"; };',
    '    console.error = value => { result.stderr += value + "\\n"; };',
    '    await import(pathToFileURL(entry).href + "?call=" + ++generation);',
    '    result.status = process.exitCode;',
    '  } catch (error) { result.error = error; }',
    '  port.postMessage(result); Atomics.store(flag, 0, 1); Atomics.notify(flag, 0);',
    '});',
  ].join('\n');
  const worker = new Worker(new URL('data:text/javascript,' + encodeURIComponent(code)), {
    env, workerData: { port: port2, flag, entry, options: mock }, transferList: [port2],
  });
  t.after(async () => { port1.close(); await worker.terminate(); });
  return argv => {
    Atomics.store(flag, 0, 0);
    port1.postMessage({ argv, env, mock });
    assert.notEqual(Atomics.wait(flag, 0, 0, 12000), 'timed-out', 'tempo da CLI offline');
    return receiveMessageOnPort(port1).message;
  };
}

export function fixture(t, index = 1) {
  const dir = fs.realpathSync(fs.mkdtempSync(join(process.cwd(), '.v011-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }));
  const root = join(dir, 'target');
  const home = join(dir, 'operator');
  const configFile = join(home, '.config/fabrica/factory.json');
  const sessions = join(dir, 'sessions.jsonl');
  const trace = join(dir, 'trace.jsonl');
  const config = structuredClone(examples[0]);
  const plan = structuredClone(examples[index]);
  const { runId } = plan;
  const runDir = join(root, '.factory/runs', runId);
  const planFile = join(dir, 'plan.json');
  const mock = { root, home, configFile, trace, sessions, replies: {} };
  const env = { HOME: home, USERPROFILE: home, LOCALAPPDATA: home, APPDATA: home, TEMP: dir, TMP: dir, TMPDIR: dir,
    PASEO_HOME: join(home, 'paseo'), PASEO_WORKSPACE_ID: 'ws-original', FABRICA_ROUTING_HOST_ID: 'fixture',
    FABRICA_ROUTING_DATA_CLASS: 'synthetic', GIT_CEILING_DIRECTORIES: dir, GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: join(dir, 'empty.gitconfig'), GIT_TERMINAL_PROMPT: '0', NO_COLOR: '1' };
  for (const name of ['PATH', 'SystemRoot', 'ComSpec', 'PATHEXT'])
    if (process.env[name]) env[name] = process.env[name];
  fs.mkdirSync(root);
  fs.mkdirSync(env.PASEO_HOME, { recursive: true });
  put(configFile, config);
  put(planFile, plan);
  for (const file of plan.sources ?? plan.slices.flatMap(s => s.sources))
    put(join(root, file), 'export const value = 0;\n');
  function full(risk = 'high') {
    Object.assign(plan.demand, { risk, requiresAnalysis: true });
    plan.documents = documents;
    for (const file of documents) put(join(root, file), '# Ensaio ' + file + '\n');
  }
  const rows = file => fs.existsSync(file) ? read(file).trim().split('\n').map(s => JSON.parse(s)) : [];
  const calls = () => rows(trace);
  const starts = () => rows(sessions).filter(r => r.labels);
  const state = () => openRun(root, runId).read().value;
  const reply = (job, status, fields = {}) => {
    mock.replies[job.assignmentId] = { assignment: job.assignmentId, revision: job.revision, status,
      evidence: 'Ensaio local ' + job.routingKey, ...fields };
  };
  const opts = { cwd: dir, env, encoding: 'utf8', timeout: 12000, windowsHide: true };
  function args(argv) {
    put(join(dir, 'offline.json'), mock);
    return ['--input-type=module', '-e', bootstrap, join(mock.dist ?? project, 'bin/factory.mjs'), ...argv];
  }
  let reuse;
  function cli(...argv) {
    const separate = mock.revokeOnIntent || mock.fault || mock.readFault || mock.dist;
    const child = separate ? spawnSync(process.execPath, args(argv), opts) :
      (reuse ??= session(t, env, join(project, 'bin/factory.mjs'), mock))(argv);
    assert.ifError(child.error);
    assert.equal(child.signal, null);
    assert.doesNotMatch(child.stderr, /ERR_MODULE_NOT_FOUND|SyntaxError|ReferenceError|TypeError/);
    assert.ok(!calls().some(c => c.op === 'forbidden'), 'operação externa indevida');
    const body = child.stdout.trim() ? JSON.parse(child.stdout) : null;
    return { code: child.status, body, stderr: child.stderr.trim() };
  }
  async function race(a, b = a) {
    const commands = [args(a), args(b)];
    return Promise.all(commands.map(cmd => new Promise((ok, fail) => {
      const p = spawn(process.execPath, cmd, opts);
      p.stdout.resume();
      p.stderr.resume();
      p.on('error', fail);
      p.on('close', ok);
    })));
  }
  function envelope(argv, error = null) {
    const { code, body } = cli(...argv);
    const action = argv.slice(0, 2).join(' ');
    assert.deepEqual([code, body?.action, body?.status, body?.error],
      [error ? 1 : 0, action, error ? 'blocked' : 'ok', error], action + ' / ' + (error ?? 'ok'));
    assert.equal(body.version, 1);
    assert.ok(Array.isArray(body.warnings));
    assert.ok(Object.hasOwn(body, 'result'));
    const output = JSON.stringify(body);
    for (const text of [dir, home, root, 'private-fixture-marker'])
      assert.ok(!output.includes(JSON.stringify(text).slice(1, -1)));
    return body.result;
  }
  const validate = error => envelope(['config', 'validate'], error);
  const preview = error => envelope(['config', 'preview', root, put(planFile, plan)], error);
  const wave = (action = 'status', error) => envelope(['wave', action, root, runId], error);
  const run = (verb, ...argv) => cli(verb, root, runId, ...argv);
  function begin() {
    const out = run('begin', put(planFile, plan));
    assert.deepEqual([out.code, out.body?.version, out.body?.runId], [0, 2, runId],
      'begin deve aceitar plano 2 e devolver a política congelada (' + out.stderr.slice(0, 55) + ')');
    assert.match(out.body.policyDigest, /^[0-9a-f]{64}$/);
    return out.body;
  }
  function simulate(assignment, extra = {}) {
    const query = { version: 2, assignment, dataClass: 'synthetic',
      ...(['RED', 'GREEN'].includes(assignment) ? { sliceId: 'slice' } : {}), ...extra };
    return cli('routing', 'simulate', root, runId, put(join(dir, 'query.json'), query));
  }
  return { dir, root, home, configFile, config, plan, runId, runDir, planFile, mock, env, full,
    calls, starts, state, reply, cli, race, envelope, validate, preview, wave, run, begin, simulate };
}

const checkpoint = f => join(f.runDir, 'checkpoints/1/checkpoint.json');

test('V11-AC04 · coexistência de options, políticas 1, 2 e 3 sem regravação', t => {
  const archived = [];
  for (const version of [0, 1, 2]) {
    const f = fixture(t);
    const registry = { version: 1, targets: f.config.targets };
    if (version === 2) registry.preferByAssignment = { RED: 'medio' };
    const earlier = put(join(dirname(f.configFile), 'routing.json'), registry);
    put(f.configFile, 'inválido para a política 3');
    Object.assign(f.plan, { capacity: 1, limit: 5, allowedProviders: ['provedor-a'] });
    if (version === 0) {
      delete f.plan.routing;
      f.plan.options = [{ provider: 'provedor-a', model: 'modelo-a', effort: 'medium', mode: 'modo-a',
        capabilities: ['read', 'write', 'test'], profile: 'development' }];
    } else f.plan.routing = version === 1 ? {} : { version: 1 };
    const old = f.run('begin', put(f.planFile, f.plan));
    assert.equal(old.code, 0);
    assert.equal(old.body.status, 'READY');
    const bytes = read(checkpoint(f));
    const record = JSON.parse(bytes);
    assert.equal(record.schemaVersion, version ? 2 : 1);
    assert.equal(record.value.routing?.version ?? 0, version);
    if (version) {
      const simulation = f.simulate('RED', { version: 1, sliceId: undefined });
      assert.equal(simulation.code, 0);
      assert.equal(simulation.body.version, version);
      assert.equal(simulation.body.decision.selected, 'medio');
      assert.deepEqual(f.calls().map(c => c.op), ['provider ls', 'provider models']);
    }
    unlinkSync(earlier);
    put(f.configFile, f.config);
    archived.push({ f, bytes });
  }
  for (const { f, bytes } of archived) {
    assert.equal(f.run('status').code, 0);
    assert.equal(read(checkpoint(f)), bytes);
  }
  const f = fixture(t);
  const opened = f.begin();
  const bytes = read(checkpoint(f));
  const record = JSON.parse(bytes);
  assert.deepEqual([record.schemaVersion, record.version, record.value.routing.version], [2, 1, 3]);
  assert.equal(record.value.routing.digest, opened.policyDigest);
  unlinkSync(f.configFile);
  assert.equal(f.wave().generation, 1);
  assert.equal(read(checkpoint(f)), bytes);
});

test('V11-AC04 · checksum externo válido não legitima digest, grafo ou política adulterados', t => {
  const f = fixture(t, 2);
  f.begin();
  const bytes = read(checkpoint(f));
  for (const edit of [
    r => { r.version = 4; },
    r => { r.digest = '0'.repeat(64); },
    r => {
      function corrupt(obj) {
        if (!obj || typeof obj !== 'object') return false;
        if (obj.id === 'resumo' && Array.isArray(obj.dependsOn)) {
          obj.dependsOn = [];
          return true;
        }
        return Object.values(obj).some(corrupt);
      }
      assert.ok(corrupt(r));
    },
  ]) {
    const { checksum, ...record } = JSON.parse(bytes);
    edit(record.value.routing);
    put(checkpoint(f), { ...record, checksum: hash(JSON.stringify(record)) });
    const corrupt = read(checkpoint(f));
    f.wave('next', 'ROUTING_CHECKPOINT_INVALID');
    assert.equal(read(checkpoint(f)), corrupt);
    assert.deepEqual(readdirSync(join(f.runDir, 'checkpoints')), ['1']);
    assert.deepEqual(f.calls(), []);
  }
});

test('V11-AC24 · cópia portátil com módulos novos, exemplos manuais e cadastro antigo intacto', t => {
  const f = fixture(t, 2);
  const files = packageFiles(project);
  const modules = readdirSync(join(project, 'core')).filter(name => /^factory-.*\.mjs$/.test(name));
  for (const name of modules) assert.ok(files.includes('core/' + name), name);
  assert.deepEqual(files.filter(name => /(^|\/)(\.factory|\.config|factory\.json|tests)(\/|$)/.test(name)), []);
  const old = put(join(dirname(f.configFile), 'routing.json'), { version: 1, targets: f.config.targets });
  const previous = read(old);
  f.mock.dist = join(f.dir, 'portable');
  for (const file of new Set([...files, 'package.json'])) {
    const to = join(f.mock.dist, file);
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(join(project, file), to);
  }
  assert.deepEqual(f.validate(), { configVersion: 1, targetCount: 2 });
  const p = f.preview();
  assert.deepEqual([p.minimum, p.limit, p.margin, p.firstWave], [9, 20, 11, ['filtro', 'ordem']]);
  assert.equal(f.begin().policyDigest, p.policyDigest);
  assert.equal(read(old), previous);
  assert.equal(read(f.configFile), JSON.stringify(f.config));
  assert.deepEqual(f.calls(), []);
});

test('V11-AC16 · origem suja é preservada sem despacho', async t => {
  const { disposable } = await import('./v011-compat.test.mjs');
  const { product, wrong } = await import('./v011-integration.test.mjs');
  const f = fixture(t, 2);
  const git = disposable(f);
  const initial = git();
  f.begin();
  put(product(f, 'filtro.mjs'), wrong);
  assert.equal(f.cli('wave', 'next', f.root, f.runId).code, 1);
  assert.equal(f.starts().length, 0);
  assert.deepEqual(git(), initial);
  assert.equal(read(product(f, 'filtro.mjs')), wrong);
});

test('V11-AC18 · resposta perdida na criação exige conferir o workspace pendente sem descartá-lo', async t => {
  const { disposable } = await import('./v011-compat.test.mjs');
  const f = fixture(t, 2);
  disposable(f);
  f.begin();
  f.mock.lostWorkspace = true;
  assert.equal(f.cli('wave', 'next', f.root, f.runId).code, 1);
  delete f.mock.lostWorkspace;
  const [created] = read(f.mock.sessions).trim().split('\n').map(line => JSON.parse(line));
  assert.ok(created.created && created.cwd.startsWith(f.dir + sep) && created.cwd !== f.root);
  put(join(f.root, '.git/info/exclude'), 'node_modules/\n');
  const ignored = put(join(created.cwd, 'node_modules/local.txt'), 'conteúdo exclusivo');
  const pending = f.wave().pending.find(p => p.kind === 'workspace');
  assert.ok(pending?.reason);
  const index = f.calls().length;
  f.cli('wave', 'resume', f.root, f.runId);
  const after = f.wave();
  assert.deepEqual([after.remaining, f.starts().length], [20, 0]);
  assert.equal(f.calls().filter(c => c.op === 'workspace create').length, 1);
  assert.ok(!f.calls().some(c => c.op === 'workspace archive'));
  assert.equal(read(ignored), 'conteúdo exclusivo');
  assert.deepEqual(inventory(created.cwd), inventory(f.root));
  assert.ok(f.calls().slice(index).some(c => c.op === 'workspace ls'),
    'resume deve consultar o vínculo incerto da árvore já criada');
  const tree = f.state().trees.find(x => x.cwd === created.cwd);
  assert.ok(after.pending.some(p => p.id === pending.id) || tree?.workspaceId === created.workspaceId);
});

test('V11-AC17 · provas individuais verdes não liberam sucessora se a integração falhar', async t => {
  const { disposable, worktreeBatch } = await import('./v011-compat.test.mjs');
  const { collect, green, phase, sliceId, spec } = await import('./v011-integration.test.mjs');
  const f = fixture(t, 2);
  disposable(f);
  const base = inventory(f.root);
  f.begin();
  const ids = ['filtro', 'ordem'];
  worktreeBatch(f, 'RED', ids, id => id === 'ordem' ?
    "\nimport { value as other } from './filtro.mjs';\ntest('compatibilidade', () => assert.equal(other, 0));" : '');
  f.wave('next');
  const jobs = phase(f, 'GREEN');
  assert.equal(jobs.length, 2);
  for (const j of jobs) {
    const s = spec(f, sliceId(j));
    assert.ok(j.cwd.startsWith(f.dir + sep) && j.cwd !== f.root);
    put(join(j.cwd, s.sources[0]), green);
    const proof = prove(j.cwd, s.tests, 'GREEN');
    f.reply(j, 'GREEN', { evidence: proof.evidence });
    collect(f, j);
  }
  f.cli('wave', 'resume', f.root, f.runId);
  f.cli('wave', 'next', f.root, f.runId);
  assert.equal(f.starts().length, 4);
  assert.equal(f.run('promote').code, 1);
  assert.deepEqual(inventory(f.root), base);
  assert.ok(f.calls().some(c => c.op === 'tap' && c.args.filter(a => a.endsWith('.test.mjs')).length === 2));
});

test('V11-AC01 · perfil comum, ancestral redirecionado e alvo sem Git', t => {
  const f = fixture(t);
  const initial = fs.statSync(f.configFile).mode;
  assert.deepEqual(f.validate(), { configVersion: 1, targetCount: 2 });
  const alias = join(f.dir, 'alias');
  fs.symlinkSync(f.home, alias, process.platform === 'win32' ? 'junction' : 'dir');
  f.env.HOME = f.env.USERPROFILE = alias;
  assert.equal(f.preview().workspace, 'shared');
  assert.equal(fs.statSync(f.configFile).mode, initial);
  assert.deepEqual(fs.readdirSync(f.root), ['filtro.mjs']);
  assert.deepEqual(f.calls(), []);
});

test('V11-AC01 · cadastro ausente, ilegível, trocado ou dentro do alvo não aciona legado', t => {
  const f = fixture(t);
  put(join(dirname(f.configFile), 'routing.json'), { version: 1, targets: f.config.targets });
  fs.unlinkSync(f.configFile);
  f.validate('CONFIG_REQUIRED');
  put(f.configFile, f.config);
  for (const fault of ['deny', 'swap']) {
    f.mock.readFault = fault;
    f.preview('CONFIG_UNREADABLE');
  }
  delete f.mock.readFault;
  fs.linkSync(f.configFile, join(f.dir, 'second'));
  f.preview('CONFIG_UNREADABLE');
  f.env.HOME = f.env.USERPROFILE = join(f.root, 'inside');
  put(join(f.env.HOME, '.config/fabrica/factory.json'), f.config);
  assert.equal(f.run('begin', f.planFile).code, 1);
  assert.equal(fs.existsSync(f.runDir), false);
});

test('V11-AC02 · JSON fechado, limites inclusivos e referências inativas', t => {
  const f = fixture(t);
  const raw = JSON.stringify(f.config);
  const padded = raw.padEnd(1048576);
  put(f.configFile, padded);
  assert.equal(f.validate().targetCount, 2);
  const ids = Array.from({ length: 512 }, (_, i) => 'data-' + i);
  f.config.targets[0].allowedData = ids;
  put(f.configFile, f.config);
  assert.equal(f.validate().targetCount, 2);
  ids.push('excess');
  for (const bad of [f.config, padded + ' ', '\uFEFF' + raw, '{"version":1,' + raw.slice(1),
    { ...examples[0], token: 'private-fixture-marker' }, { ...examples[0], parallelism: null },
    raw.replace('"observe"', '['.repeat(33) + '0' + ']'.repeat(33)),
    { ...examples[0], preferByAssignment: { RED: 'alto' } },
    { ...examples[0], parallelism: { workspace: 'shared', mode: 'static', default: 3, increaseAfter: 2 } }]) {
    put(f.configFile, bad);
    f.validate('CONFIG_INVALID');
  }
  put(f.configFile, { ...examples[0], aliases: { a: 'b', b: 'a' } });
  f.validate('ROUTING_REFERENCE_INVALID');
  const inactive = structuredClone(examples[0]);
  inactive.profiles.high.defaultTarget = 'missing';
  put(f.configFile, inactive);
  f.preview('ROUTING_REFERENCE_INVALID');
});

test('V11-AC03 · prévia, begin por CLI, abertura única e política 3', t => {
  const f = fixture(t);
  const p = f.preview();
  assert.deepEqual([p.route, p.sliceCount, p.minimum, p.limit, p.margin, p.firstWave],
    ['short', 1, 5, 20, 15, ['slice']]);
  assert.equal(fs.existsSync(join(f.root, '.factory')), false);
  assert.equal(f.preview().policyDigest, p.policyDigest);
  assert.equal(f.begin().policyDigest, p.policyDigest);
  assert.equal(f.state().routing.version, 3);
  assert.equal(f.run('begin', f.planFile).code, 1);
  assert.deepEqual(f.calls(), []);
});

test('V11-AC03 · a API abre plano 2 sem reservar e coincide com a previsão da CLI', t => {
  const api = fixture(t);
  const expected = api.cli('config', 'preview', api.root, api.planFile);
  const script = [
    "import {begin} from './core/slice.mjs'; import {openRun} from './core/store.mjs';",
    "import {readFileSync} from 'node:fs';",
    "const [root,file] = process.argv.slice(1), plan = JSON.parse(readFileSync(file));",
    "const {value} = await begin(openRun(root,plan.runId),root,plan);",
    "console.log(JSON.stringify([value.routing.version,value.routing.digest,value.jobs.length]));",
  ].join('\n');
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', script, api.root, api.planFile],
    { cwd: project, env: api.env, encoding: 'utf8', timeout: 5000 });
  assert.ifError(child.error);
  assert.doesNotMatch(child.stderr, /ERR_MODULE_NOT_FOUND|SyntaxError|ReferenceError|TypeError/);
  assert.equal(child.status, 0, 'API begin deve aceitar plano 2 (' + (child.stderr.match(/ROUTING_[A-Z_]+/)?.[0] ?? 'begin') + ')');
  assert.equal(expected.code, 0);
  assert.deepEqual(JSON.parse(child.stdout), [3, expected.body.result.policyDigest, 0]);
});

test('V11-AC03 · mistura, entrega Git, versão futura e perguntas pendentes', t => {
  const f = fixture(t);
  for (const patch of [{ options: [] }, { demand: { ...f.plan.demand, delivery: 'git' } },
    { routing: { ...f.plan.routing, version: 9 } }, { routing: { ...f.plan.routing, kind: 'real' } }]) {
    put(f.planFile, { ...f.plan, ...patch });
    f.envelope(['config', 'preview', f.root, f.planFile], 'ROUTING_PLAN_INVALID');
    assert.equal(f.run('begin', f.planFile).code, 1);
    assert.equal(fs.existsSync(f.runDir), false);
  }
  f.plan.demand.questions = ['Qual ordem?'];
  assert.equal(f.begin().alignment.status, 'BLOCKED');
  f.cli('wave', 'next', f.root, f.runId);
  assert.equal(f.state().jobs.length, 0);
  assert.deepEqual(f.calls(), []);
});

for (const risk of ['low', 'high']) test('V11-AC05 · oito decisões e despacho em rota completa ' + risk, t => {
  const f = fixture(t);
  f.full(risk);
  const p = f.preview();
  const map = f.config.profiles.low.preferByAssignment;
  assert.deepEqual([p.risk, p.route, p.minimum], [risk, 'full', 8]);
  assert.deepEqual(p.eligibility.map(e => e.assignment), Object.keys(map));
  f.begin();
  for (const [key, target] of Object.entries(map)) {
    const { code, body } = f.simulate(key);
    assert.deepEqual([code, body.version, body.decision.selected], [0, 3, risk === 'low' ? target : 'alto']);
    assert.equal(body.decision.sliceId, ['RED', 'GREEN'].includes(key) ? 'slice' : 'global');
  }
  f.mock.efforts = risk === 'low' ? ['high'] : ['medium'];
  const result = f.simulate('draft');
  if (risk === 'low') {
    assert.equal(result.body.decision.selected, 'alto');
    f.wave('next');
    assert.equal(f.state().jobs[0].routingDecision.selected, result.body.decision.selected);
    assert.equal(f.starts()[0].Thinking, 'high');
  } else {
    assert.equal(result.code, 1);
    assert.equal(f.cli('wave', 'next', f.root, f.runId).code, 1);
    assert.equal(f.state().jobs.length, 0);
  }
});

test('V11-AC06 · interseção estática antes da abertura, preço, dados e obrigação', t => {
  const f = fixture(t);
  const { targets } = f.config;
  const price = { amount: 2, currency: 'USD', unit: 'request' };
  const cases = [
    [{ routing: { ...f.plan.routing, dataClass: 'internal' } }, {}, 'ROUTING_POLICY_EMPTY'],
    [{ maxCost: 3 }, { targets: targets.map((x, i) => ({ ...x, cost: { ...price, unit: i ? 'token' : 'request' } })) },
      'ROUTING_COST_BASIS'],
    [{}, { targets: [targets[0], { ...targets[1], authority: 'other' }] }, 'ROUTING_POLICY_EMPTY'],
    [{ routing: { ...f.plan.routing, exact: { target: 'alto' }, restrictions: { allowedTargets: ['medio'] } } },
      {}, 'ROUTING_EXACT_UNSATISFIED'],
  ];
  for (const [plan, config, error] of cases) {
    put(f.configFile, { ...f.config, ...config });
    put(f.planFile, { ...f.plan, ...plan });
    f.envelope(['config', 'preview', f.root, f.planFile], error);
    assert.equal(f.run('begin', f.planFile).code, 1);
    assert.ok(!fs.existsSync(f.runDir));
  }
  put(join(f.root, '.factory/routing.json'), { version: 1, restrictions: { allowedTargets: ['alto'] } });
  f.plan.routing.prefer = { target: 'medio' };
  assert.ok(f.preview().eligibility.every(e => e.targets.length === 1 && e.targets[0] === 'alto'));
});

test('V11-AC06 · classe divergente antes do catálogo e modo incompatível antes da reserva', t => {
  const f = fixture(t);
  f.begin();
  assert.equal(f.simulate('RED', { dataClass: 'internal' }).code, 1);
  f.env.FABRICA_ROUTING_DATA_CLASS = 'internal';
  assert.equal(f.cli('wave', 'next', f.root, f.runId).code, 1);
  assert.deepEqual(f.calls(), []);
  f.env.FABRICA_ROUTING_DATA_CLASS = 'synthetic';
  f.mock.mode = 'incompatible';
  assert.equal(f.cli('wave', 'next', f.root, f.runId).code, 1);
  assert.equal(f.state().jobs.length, 0);
  assert.equal(f.starts().length, 0);
});

test('V11-AC07 · preferência congelada, veto vigente e coleta pelo vínculo original', t => {
  const f = fixture(t);
  const before = f.begin();
  f.config.profiles.low.preferByAssignment.RED = 'alto';
  f.config.sizing.tiers[0].limit = 19;
  f.config.optimization.mode = 'off';
  put(f.configFile, f.config);
  assert.equal(f.wave('next').remaining, 19);
  const [red] = f.state().jobs;
  assert.equal(red.routingDecision.selected, 'medio');
  f.config.restrictions.allowedTargets = ['alto'];
  put(f.configFile, f.config);
  f.reply(red, 'BLOCKED');
  f.run('collect', red.assignmentId);
  assert.equal(f.state().jobs[0].result.status, 'BLOCKED');
  assert.equal(f.run('request', 'RED', 'slice', 'corrigir').code, 1);
  assert.equal(f.state().routing.digest, before.policyDigest);
  assert.equal(f.starts().length, 1);
  const g = fixture(t);
  g.begin();
  g.config.restrictions.capacity = 4;
  put(g.configFile, g.config);
  g.wave('next', 'ROUTING_LIVE_VETO');
  assert.equal(g.wave().remaining, 20);
  assert.deepEqual(g.starts(), []);
});

test('V11-AC07/21 · veto entre intenção e envio, ausência comprovada e destino vinculado', t => {
  const f = fixture(t);
  f.begin();
  const revoked = structuredClone(f.config);
  revoked.restrictions.allowedTargets = ['alto'];
  f.mock.revokeOnIntent = revoked;
  f.wave('next', 'ROUTING_LIVE_VETO');
  delete f.mock.revokeOnIntent;
  assert.equal(f.calls().filter(c => c.op === 'revoke').length, 1);
  assert.equal(f.starts().length, 0);
  const [first] = f.state().jobs;
  assert.equal(first.state, 'absent');
  assert.equal(f.wave().remaining, 19);
  assert.equal(f.run('retry-absent', first.assignmentId).code, 1);
  f.config.profiles.low.preferByAssignment.RED = 'alto';
  put(f.configFile, f.config);
  assert.equal(f.run('retry-absent', first.assignmentId).code, 0);
  const [, second] = f.state().jobs;
  assert.equal(second.previousAssignmentId, first.assignmentId);
  assert.equal(second.routingDecision.selected, first.routingDecision.selected);
  assert.notEqual(second.correlation, first.correlation);
  assert.equal(f.wave().remaining, 18);
  assert.equal(f.starts().length, 1);
});
