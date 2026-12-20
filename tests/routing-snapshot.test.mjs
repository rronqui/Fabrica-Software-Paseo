import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { test as nodeTest } from 'node:test';
import { fileURLToPath } from 'node:url';

const workspace = fileURLToPath(new URL('../', import.meta.url));
const limit = 1_048_576;
const captureError = 'Plano inválido.';
// A suíte de diagnósticos reutiliza a fixture sem registrar estes testes.
const test = process.argv[1] === fileURLToPath(import.meta.url) ? nodeTest : () => {};

// Installed in the isolated CLI process before it imports its fs bindings.
function installProbe(fs, path, fileURLToPath, syncBuiltinESMExports, files, fault, targetError, effects) {
  const descriptors = new Map();
  let captureWrites = 0;
  const trace = { opens: 0, bytes: 0, largestRead: 0, wholeSource: 0, wholeCapture: 0,
    policy: 0, defaultsReads: 0, runs: 0, temporary: [], tempDirectories: 0,
    injected: false, targetError: null, sourceStats: 0, outOfOrderReads: 0,
    largestRequest: 0, sourceOpen: false, openCaptureHandles: 0, externalAttempts: 0 };
  const inside = (file, directory) => file === directory || file?.startsWith(directory + path.sep);
  const locate = file => {
    if (typeof file === 'number') return descriptors.get(file);
    return path.resolve(file instanceof URL ? fileURLToPath(file) : String(file));
  };
  const observe = file => {
    if (files.policy.includes(file)) trace.policy++;
    if (inside(file, files.runs)) trace.runs++;
  };
  const wrap = (name, intercept) => {
    const original = fs[name];
    fs[name] = (...args) => intercept(original, args);
  };
  const realpathNative = fs.realpathSync.native;
  const failTargetLookup = file => {
    if (file !== files.target || !targetError) return;
    trace.targetError = targetError;
    throw Object.assign(Error('synthetic-private-target-detail'), { code: targetError });
  };
  for (const name of ['accessSync', 'existsSync', 'lstatSync', 'statSync', 'realpathSync',
    'readdirSync', 'opendirSync', 'mkdirSync']) {
    wrap(name, (original, args) => {
      const file = locate(args[0]);
      observe(file);
      if (name === 'statSync' || name === 'lstatSync' || name === 'realpathSync') failTargetLookup(file);
      if (name === 'mkdirSync' && inside(file, files.temp)) trace.tempDirectories++;
      return original(...args);
    });
  }
  fs.realpathSync.native = (file, ...args) => {
    const resolved = locate(file);
    observe(resolved);
    failTargetLookup(resolved);
    return realpathNative(file, ...args);
  };
  wrap('mkdtempSync', (original, args) => {
    if (inside(locate(args[0]), files.temp)) trace.tempDirectories++;
    return original(...args);
  });
  const recordCreation = (file, flags, mode) => {
    const exclusive = typeof flags === 'number' ? Boolean(flags & fs.constants.O_EXCL) :
      String(flags).includes('x');
    trace.temporary.push({ exclusive, privateMode: ((mode ?? 0o666) & 0o077) === 0 });
  };
  wrap('openSync', (original, args) => {
    const file = locate(args[0]);
    observe(file);
    if (file === files.plan) trace.opens++;
    const [ , flags, mode] = args;
    const creates = typeof flags === 'number' ? flags & fs.constants.O_CREAT : /[wa]/u.test(flags ?? '');
    if (creates && inside(file, files.temp)) recordCreation(file, flags, mode);
    const fd = original(...args);
    descriptors.set(fd, file);
    return fd;
  });
  wrap('closeSync', (original, args) => {
    const result = original(...args);
    descriptors.delete(args[0]);
    return result;
  });
  wrap('readFileSync', (original, args) => {
    const file = locate(args[0]);
    observe(file);
    if (file === files.defaults) trace.defaultsReads++;
    if (inside(file, files.temp)) trace.wholeCapture++;
    if (file === files.plan) {
      trace.wholeSource++;
      if (fault === 'changed-after-scan' && trace.bytes >= files.size) {
        return Buffer.from('{"routing":{}}' + ' '.repeat(files.size));
      }
    }
    return original(...args);
  });
  wrap('readSync', (original, args) => {
    if (locate(args[0]) !== files.plan) return original(...args);
    const length = args[3] ?? args[2]?.length ?? args[1].byteLength;
    const position = args[4] ?? args[2]?.position;
    trace.largestRequest = Math.max(trace.largestRequest, length);
    if (position != null && Number(position) !== trace.bytes) trace.outOfOrderReads++;
    if (fault === 'changed-after-scan' && trace.bytes >= files.size && args[4] === 0) {
      const replacement = Buffer.from('{"routing":{}}' + ' '.repeat(files.size));
      const count = replacement.copy(args[1], args[2], 0, args[3]);
      trace.bytes += count;
      return count;
    }
    if (fault === 'read' && trace.bytes > 1_048_576) {
      trace.injected = true;
      throw Error('synthetic-private-capture-detail');
    }
    const count = original(...args);
    trace.bytes += count;
    trace.largestRead = Math.max(trace.largestRead, count);
    return count;
  });
  wrap('fstatSync', (original, args) => {
    const result = original(...args);
    if (locate(args[0]) !== files.plan) return result;
    trace.sourceStats++;
    if (fault === 'metadata' && trace.bytes > 1_048_576) {
      trace.injected = true;
      result.mtimeMs += typeof result.mtimeMs === 'bigint' ? 1000n : 1000;
      if (typeof result.mtimeNs === 'bigint') result.mtimeNs += 1_000_000_000n;
    }
    return result;
  });
  for (const name of ['writeSync', 'writeFileSync', 'appendFileSync']) {
    wrap(name, (original, args) => {
      const file = locate(args[0]);
      if (!inside(file, files.temp)) return original(...args);
      if (fault === 'write' && captureWrites > 0) {
        trace.injected = true;
        throw Error('synthetic-private-capture-detail');
      }
      const result = original(...args);
      captureWrites++;
      return result;
    });
  }
  for (const [object, methods] of effects) {
    for (const name of methods) {
      object[name] = () => {
        trace.externalAttempts++;
        throw Error('synthetic-forbidden-external-effect');
      };
    }
  }
  syncBuiltinESMExports();
  process.on('exit', () => {
    trace.sourceOpen = [...descriptors.values()].includes(files.plan);
    trace.openCaptureHandles = [...descriptors.values()].filter(file => inside(file, files.temp)).length;
    process.stderr.write('\n@@trace@@' + JSON.stringify(trace));
  });
}

export function fixture(t) {
  const directory = realpathSync(mkdtempSync(path.join(workspace, '.routing-snapshot-')));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const target = path.join(directory, 'target');
  const home = path.join(directory, 'home');
  const temp = path.join(directory, 'temp');
  const runs = path.join(target, '.factory/runs');
  const registry = path.join(home, '.config/fabrica/routing.json');
  const planFile = path.join(directory, 'plan.json');
  const runId = 'snapshot-c';
  mkdirSync(target, { mode: 0o700 });
  mkdirSync(temp, { mode: 0o700 });
  mkdirSync(path.dirname(registry), { recursive: true, mode: 0o700 });
  writeFileSync(path.join(target, 'source.mjs'), '');
  const makeTarget = (id, provider, qualityClass) => ({
    id, provider, qualityClass, adapter: 'paseo', authority: 'local', service: 'demo',
    model: 'm1', effort: 'normal', mode: 'read', allowedData: ['synthetic'],
  });
  writeFileSync(registry, JSON.stringify({
    version: 1, targets: [makeTarget('a', 'alpha', 2), makeTarget('b', 'beta', 3)],
    prefer: { target: 'b' },
  }), { mode: 0o600 });
  const plan = {
    runId, capacity: 2, limit: 5, allowedProviders: ['alpha', 'beta'],
    tests: ['source.test.mjs'], sources: ['source.mjs'],
    demand: { goal: 'Abrir captura local.', criteria: ['Alinhamento local.'], risk: 'low', delivery: 'local' },
    routing: {},
  };
  const { routing, ...legacy } = plan;
  legacy.options = [{ provider: 'alpha', model: 'm1', effort: 'normal', mode: 'read', capabilities: ['test'] }];
  const env = { ...process.env, HOME: home, USERPROFILE: home, TEMP: temp, TMP: temp, TMPDIR: temp };
  delete env.NODE_OPTIONS;
  function begin(input = plan, { id = runId, fault, targetError } = {}) {
    const bytes = typeof input === 'string' || Buffer.isBuffer(input) ? input : JSON.stringify(input);
    writeFileSync(planFile, bytes);
    const defaults = path.join(workspace, 'config/routing.defaults.json');
    const files = { plan: planFile, target, temp, runs, defaults, size: Buffer.byteLength(bytes),
      policy: [registry, defaults, path.join(target, '.factory/routing.json')] };
    const preload = `
      import fs from 'node:fs';
      import childProcess from 'node:child_process';
      import { Socket } from 'node:net';
      import path from 'node:path';
      import { syncBuiltinESMExports } from 'node:module';
      import { fileURLToPath } from 'node:url';
      (${installProbe})(fs, path, fileURLToPath, syncBuiltinESMExports,
        ${JSON.stringify(files)}, ${JSON.stringify(fault)}, ${JSON.stringify(targetError)}, [
          [globalThis, ['fetch']],
          [Socket.prototype, ['connect']],
          [childProcess.ChildProcess.prototype, ['spawn']],
          [childProcess, ['spawnSync', 'execSync', 'execFileSync']],
        ]);
    `;
    const child = spawnSync(process.execPath, [
      '--import', 'data:text/javascript;base64,' + Buffer.from(preload).toString('base64'),
      path.join(workspace, 'bin/factory.mjs'), 'begin', target, id, planFile,
    ], { cwd: directory, env, encoding: 'utf8', timeout: 3000 });
    if (child.error) throw child.error;
    assert.equal(child.signal, null);
    const [stderr, trace] = child.stderr.split('\n@@trace@@');
    assert.ok(trace, 'o dublê deve emitir a observação do subprocesso');
    return { status: child.status, stdout: child.stdout, stderr, trace: JSON.parse(trace) };
  }
  const checkpoint = () => JSON.parse(readFileSync(path.join(runs, runId, 'checkpoints/1/checkpoint.json'), 'utf8'));
  return { begin, checkpoint, legacy, plan, runs, target, temp };
}

function ready(result) {
  assert.equal(result.stderr, '', 'begin válido deve retornar READY');
  assert.equal(result.status, 0);
  assert.equal(JSON.parse(result.stdout).status, 'READY');
}

function refused(f, result, diagnostic) {
  assert.equal(result.stderr, diagnostic + '\n');
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.equal(existsSync(f.runs), false);
  assert.deepEqual(readdirSync(f.target), ['source.mjs']);
}

function captureCleaned(f, trace) {
  assert.ok(trace.temporary.length > 0, 'plano grande usa uma área temporária fora do alvo');
  for (const file of trace.temporary) {
    assert.equal(file.exclusive, true);
    if (process.platform !== 'win32') assert.equal(file.privateMode, true);
  }
  assert.equal(trace.openCaptureHandles, 0);
  assert.deepEqual(readdirSync(f.temp), []);
}

function pad(text, size) {
  return text + ' '.repeat(size - Buffer.byteLength(text));
}

function largeLegacy(plan, size) {
  return pad(JSON.stringify(plan).slice(0, -1), size - 1) + '}';
}

test('AC05.1 · legado grande consome a versão classificada mesmo se uma releitura oferecer outra', t => {
  const f = fixture(t);
  const legacy = { ...f.legacy, note: { routing: true },
    demand: { ...f.legacy.demand, goal: 'Texto sintético com "routing": {}.' } };
  const result = f.begin(largeLegacy(legacy, limit + 1), { fault: 'changed-after-scan' });
  ready(result);
  assert.equal(f.checkpoint().value.alignment.goal, legacy.demand.goal);
  assert.equal(f.checkpoint().schemaVersion, 1);
  assert.equal(result.trace.policy, 0);
  assert.equal(result.trace.opens, 1);
  assert.equal(result.trace.bytes, limit + 1);
  assert.equal(result.trace.wholeSource, 0);
  assert.ok(result.trace.largestRead < limit);
  captureCleaned(f, result.trace);
});

test('AC05.1 · limite de bytes inclusivo sem temporário', t => {
  const f = fixture(t);
  const result = f.begin(pad(JSON.stringify(f.plan), limit));
  ready(result);
  assert.equal(f.checkpoint().schemaVersion, 2);
  assert.deepEqual(result.trace.temporary, []);
  assert.deepEqual(readdirSync(f.temp), []);
});

for (const key of ['routing', String.raw`\u0072outing`]) {
  test(`AC05.1 · limite + 1 com chave final ${key}`, t => {
    const f = fixture(t);
    const { routing, ...plan } = f.plan;
    const tail = `,"${key}":{}}`;
    const text = pad(JSON.stringify(plan).slice(0, -1), limit + 1 - Buffer.byteLength(tail)) + tail;
    const result = f.begin(text);
    refused(f, result, 'ROUTING_PLAN_INVALID');
    assert.equal(result.trace.opens, 1);
    assert.equal(result.trace.wholeSource, 0);
    assert.equal(result.trace.wholeCapture, 0);
    assert.ok(result.trace.largestRead < limit);
    assert.equal(result.trace.policy, 0);
    assert.equal(result.trace.runs, 0);
    captureCleaned(f, result.trace);
  });
}

for (const fault of ['metadata', 'read', 'write']) {
  test(`AC05.1 · falha de captura (${fault}) é sanitizada e limpa os recursos`, t => {
    const f = fixture(t);
    const result = f.begin(largeLegacy(f.legacy, limit + 131_072), { fault });
    refused(f, result, captureError);
    assert.equal(result.trace.injected, true);
    assert.equal(result.trace.policy, 0);
    assert.equal(result.trace.runs, 0);
    captureCleaned(f, result.trace);
  });
}

for (const [label, second, rejected] of [
  ['mesma ordem', { question: 'Q', answer: 'A' }, true],
  ['ordem invertida', { answer: 'A', question: 'Q' }, true],
  ['respostas conflitantes para a mesma pergunta', { answer: 'B', question: 'Q' }, true],
  ['perguntas distintas com a mesma resposta', { question: 'R', answer: 'A' }, false],
]) {
  test(`AC05.2 · decisões com ${label}`, t => {
    const f = fixture(t);
    const decisions = [{ question: 'Q', answer: 'A' }, second];
    const result = f.begin({ ...f.plan, demand: { ...f.plan.demand, decisions } });
    if (rejected) refused(f, result, 'ROUTING_PLAN_INVALID');
    else {
      ready(result);
      assert.deepEqual(f.checkpoint().value.alignment.decisions, decisions);
    }
  });
}

for (const [adapter, diagnostic] of [[{}, 'ROUTING_PLAN_INVALID'], [{ adapter: null }, 'INVALID_ADAPTER']]) {
  test(`AC05.3 · ID reservado com diagnóstico ${diagnostic} antes de política e runs`, t => {
    const f = fixture(t);
    const result = f.begin({ ...f.plan, ...adapter, runId: 'CON' }, { id: 'CON' });
    refused(f, result, diagnostic);
    assert.equal(result.trace.policy, 0);
    assert.equal(result.trace.runs, 0);
  });
}

test('AC06.1 · classe válida ausente deixa a próxima preferência aplicar', t => {
  const f = fixture(t);
  ready(f.begin({ ...f.plan, routing: { prefer: { qualityClass: 1 } } }));
  const preferences = f.checkpoint().value.routing.preferences;
  assert.deepEqual(preferences.find(entry => entry.origin === 'demand'), {
    origin: 'demand', outcome: 'incompatible', selector: { qualityClass: 1 },
  });
  assert.deepEqual(preferences.find(entry => entry.origin === 'personalGlobal'), {
    origin: 'personalGlobal', outcome: 'applied', selector: { target: 'b' },
  });
});

for (const [routing, diagnostic] of [
  [{ exact: { qualityClass: 1 } }, 'ROUTING_EXACT_UNSATISFIED'],
  [{ prefer: { qualityClass: 4 } }, 'ROUTING_PLAN_INVALID'],
  [{ prefer: { target: 'absent' } }, 'ROUTING_REFERENCE_INVALID'],
]) {
  test(`AC06.1 · ${diagnostic}`, t => {
    const f = fixture(t);
    refused(f, f.begin({ ...f.plan, routing }), diagnostic);
  });
}

test('AC05.3 e AC06.1 · ID portátil e exigência de classe presente abrem a demanda', t => {
  const f = fixture(t);
  ready(f.begin({ ...f.plan, routing: { exact: { qualityClass: 2 } } }));
  const { runId, value } = f.checkpoint();
  assert.equal(runId, f.plan.runId);
  assert.deepEqual(value.routing.policy.effective.allowedTargets, ['a']);
});

function isolatedFailure(f, result, targetError, diagnostic) {
  const { trace } = result;
  assert.equal(trace.targetError, targetError, 'a consulta ao alvo deve receber o erro injetado');
  assert.equal(trace.tempDirectories, 0);
  assert.deepEqual(trace.temporary, []);
  assert.deepEqual(readdirSync(f.temp), []);
  assert.equal(trace.wholeSource, 0);
  assert.equal(trace.wholeCapture, 0);
  assert.equal(trace.policy, 0);
  assert.equal(trace.defaultsReads, 0);
  assert.equal(trace.runs, 0);
  assert.equal(trace.externalAttempts, 0);
  assert.equal(trace.sourceOpen, false);
  refused(f, result, diagnostic);
  assert.equal(trace.opens, 1);
  assert.equal(trace.outOfOrderReads, 0);
  assert.ok(trace.largestRequest < limit, 'ler em blocos menores que o teto');
}

function largeWithTail(plan, tail) {
  return pad(JSON.stringify(plan).slice(0, -1), limit + 1 - Buffer.byteLength(tail)) + tail;
}

for (const [label, targetError, firstAdapter, tail, diagnostic] of [
  ['adapter nulo', 'EACCES', { adapter: null }, '}', 'INVALID_ADAPTER'],
  ['adapter nulo tardio', 'ELOOP', {}, ',"adapter":null}', 'INVALID_ADAPTER'],
  ['último adapter escapado e nulo', 'EACCES', { adapter: 'paseo' },
    String.raw`,"ada\u0070ter":null}`, 'INVALID_ADAPTER'],
  ['último adapter com valor válido escapado', 'ELOOP', { adapter: null },
    String.raw`,"ada\u0070ter":"p\u0061seo"}`, captureError],
  ['adapter ausente', 'EACCES', {}, '}', captureError],
]) {
  test(`AC05.4 · legado grande com ${label} sob ${targetError}`, t => {
    const f = fixture(t);
    const plan = { ...f.legacy, ...firstAdapter,
      note: [String.raw`texto "adapter": null, "routing": {}, \\ e }`, { adapter: null, routing: {} }] };
    const input = largeWithTail(plan, tail);
    const result = f.begin(input, { targetError });
    isolatedFailure(f, result, targetError, diagnostic);
    assert.equal(result.trace.bytes, Buffer.byteLength(input), 'classificar toda a origem uma única vez');
    assert.ok(result.trace.sourceStats >= 2, 'conferir os metadados antes e depois da leitura');
  });
}

for (const [key, targetError] of [['routing', 'EACCES'], [String.raw`\u0072outing`, 'ELOOP']]) {
  test(`AC05.4 · opt-in grande com chave final ${key} sob ${targetError}`, t => {
    const f = fixture(t);
    const { routing, ...plan } = f.plan;
    const input = largeWithTail({ ...plan, adapter: null }, `,"${key}":{}}`);
    const result = f.begin(input, { targetError });
    isolatedFailure(f, result, targetError, 'INVALID_ADAPTER');
    assert.equal(result.trace.bytes, Buffer.byteLength(input));
    assert.ok(result.trace.sourceStats >= 2);
  });
}

for (const fault of ['read', 'metadata']) {
  test(`AC05.4 · falha de captura (${fault}) prevalece sobre adapter inválido`, t => {
    const f = fixture(t);
    const targetError = 'EACCES';
    const input = largeLegacy({ ...f.legacy, adapter: null }, limit + 131_072);
    const result = f.begin(input, { targetError, fault });
    assert.equal(result.trace.targetError, targetError);
    assert.equal(result.trace.injected, true, 'deve alcançar a falha de captura durante o diagnóstico');
    isolatedFailure(f, result, targetError, captureError);
  });
}

test('AC05.4 · legado grande com adapter válido abre se o alvo é resolvível', t => {
  const f = fixture(t);
  const result = f.begin(largeLegacy({ ...f.legacy, adapter: 'paseo' }, limit + 1));
  ready(result);
  assert.equal(f.checkpoint().schemaVersion, 1);
  assert.equal(result.trace.opens, 1);
  assert.equal(result.trace.bytes, limit + 1);
  assert.equal(result.trace.wholeSource, 0);
  assert.ok(result.trace.largestRead < limit);
  assert.equal(result.trace.policy, 0);
  assert.equal(result.trace.externalAttempts, 0);
  captureCleaned(f, result.trace);
});

test('P2 · abertura opt-in lê os padrões distribuídos e a sonda registra a leitura', t => {
  const f = fixture(t);
  const result = f.begin();
  ready(result);
  assert.equal(f.checkpoint().schemaVersion, 2);
  assert.ok(result.trace.defaultsReads > 0, 'a leitura real dos padrões deve ser observada');
  assert.ok(result.trace.policy >= result.trace.defaultsReads);
});
