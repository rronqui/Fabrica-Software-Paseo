import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { decide, facts, hostId, now, setup, targets } from './routing-decision.test.mjs';

const entry = fileURLToPath(new URL('../bin/factory.mjs', import.meta.url));
const zero = { providers: 0, models: 0 };
const marker = 'private-fixture-marker';

const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
}

function install(childProcess, fs, deniedApis, syncBuiltinESMExports, promisify, options) {
  const trace = { calls: [], forbidden: [], active: 0, peak: 0, checkpointReads: 0, injectedRecords: 0, genericReadFailures: 0 };
  if (options.diagnosticFailure) {
    const slice = process.argv.slice.bind(process.argv);
    process.argv.slice = (start, ...rest) => {
      if (start === 3 && rest.length === 0) throw Error(options.marker);
      return slice(start, ...rest);
    };
  }
  const writeSource = fs.writeFileSync;
  const clock = { ms: 0 };
  const RealDate = Date;
  globalThis.Date = class extends RealDate {
    constructor(...args) {
      super(...(args.length ? args : [options.now + clock.ms]));
    }
    static now() { return options.now + clock.ms; }
  };
  if (options.virtual) {
    Object.defineProperty(performance, 'now', { value: () => clock.ms });
    process.hrtime = start => {
      const ns = Math.round(clock.ms * 1e6) - (start ? start[0] * 1e9 + start[1] : 0);
      return [Math.floor(ns / 1e9), ns % 1e9];
    };
    process.hrtime.bigint = () => BigInt(Math.round(clock.ms * 1e6));
  }
  const deny = name => () => {
    trace.forbidden.push(name);
    throw Error(options.marker);
  };
  for (const [api, names] of deniedApis) {
    for (const name of names) api[name] = deny(name);
  }
  const mutating = flags => typeof flags === 'number'
    ? Boolean(flags & (fs.constants.O_WRONLY | fs.constants.O_RDWR | fs.constants.O_CREAT | fs.constants.O_TRUNC))
    : typeof flags === 'string' && /[wa+]/.test(flags);
  const guarded = (name, predicate) => {
    const original = fs[name];
    fs[name] = (...args) => predicate(...args) ? deny(name)() : original(...args);
  };
  const statePath = file => String(file).toLowerCase().startsWith(options.target.toLowerCase());
  const checkpointHandles = new Set();
  const readdir = fs.readdirSync;
  fs.readdirSync = (directory, ...args) => {
    if (options.genericFinalRead && trace.checkpointReads === 1 && trace.calls.length > 0 && directory === options.generations) {
      trace.genericReadFailures++;
      throw Object.assign(Error(options.marker), { code: 'ROUTING_CHECKPOINT_INVALID' });
    }
    return readdir(directory, ...args);
  };
  const open = fs.openSync;
  fs.openSync = (file, flags, ...args) => {
    if (statePath(file) && mutating(flags)) return deny('openSync')();
    if (String(file) === options.checkpoint) {
      trace.checkpointReads++;
      if (options.invalidCheckpoint) throw Object.assign(Error(options.marker), { code: 'EACCES' });
      const fd = open(file, flags, ...args);
      if (options.checkpointRecord && trace.checkpointReads === options.recordRead) checkpointHandles.add(fd);
      return fd;
    }
    return open(file, flags, ...args);
  };
  const read = fs.readFileSync;
  fs.readFileSync = (file, ...args) => {
    if (!checkpointHandles.has(file)) return read(file, ...args);
    trace.injectedRecords++;
    return Buffer.from(JSON.stringify(options.checkpointRecord));
  };
  const close = fs.closeSync;
  fs.closeSync = fd => {
    checkpointHandles.delete(fd);
    return close(fd);
  };
  for (const name of ['writeFileSync', 'appendFileSync', 'mkdirSync', 'renameSync', 'rmSync', 'unlinkSync', 'rmdirSync']) {
    guarded(name, file => statePath(file));
  }
  const pending = [];
  const advance = () => {
    pending.sort((a, b) => a.end - b.end);
    pending.shift().finish();
    if (pending.length) setImmediate(advance);
  };
  childProcess.execFile = (_program, args, limits, callback) => {
    const at = args.lastIndexOf('provider');
    const operation = args[at + 1];
    const provider = args[at + 3];
    if (at < 0 || !['ls', 'models', 'diagnostic'].includes(operation) ||
      (operation !== 'ls' && (args[at + 2] !== '--' || !provider))) {
      return deny('external-command')();
    }
    const call = { operation, provider, timeout: limits.timeout, maxBuffer: limits.maxBuffer, at: clock.ms };
    trace.calls.push(call);
    trace.active++;
    trace.peak = Math.max(trace.peak, trace.active);
    if (options.stale && operation === 'ls') writeSource(options.source, 'mudança injetada');
    const rows = operation === 'ls' ? options.providers :
      operation === 'models' ? [{ id: 'm1', thinkingOptionIds: ['normal'] }] : null;
    const key = operation + ':' + (provider ?? '');
    const reply = options.replies[key] ?? rows;
    const duration = operation === 'ls' ? 25_000 : provider === 'provider-0' ? 0 :
      operation === 'models' && Number(provider.split('-').at(-1)) % 2 === 1 ? 1_000 : 26_000;
    const end = clock.ms + (options.virtual ? duration : 0);
    const finish = () => {
      trace.active--;
      clock.ms = Math.max(clock.ms, end);
      const failure = options.failures[key];
      call.finished = clock.ms;
      call.succeeded = !failure;
      if (!failure) return callback(null, JSON.stringify(reply), '');
      const error = Object.assign(Error(options.marker), {
        code: failure === 'timeout' ? 'ETIMEDOUT' : 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER',
        killed: failure === 'timeout',
        stdout: JSON.stringify(reply), stderr: options.marker,
      });
      callback(error, error.stdout, error.stderr);
    };
    // O dublê pode entregar sucesso tardio mesmo após o timeout solicitado.
    if (options.virtual) {
      if (!pending.length) setImmediate(advance);
      pending.push({ end, finish });
    } else {
      setImmediate(finish);
    }
  };
  childProcess.execFile[promisify.custom] = (...args) => new Promise((resolve, reject) => {
    childProcess.execFile(...args, (error, stdout, stderr) => error ? reject(error) : resolve({ stdout, stderr }));
  });
  syncBuiltinESMExports();
  process.on('exit', () => process.stderr.write('\n@@trace@@' + JSON.stringify(trace)));
}

function command(f, { action = 'simulate', assignment = 'draft', id = f.plan.runId,
  target = f.target, query, extra = [], omitQuery = false, stale = false, virtual = false,
  failures = {}, replies = {}, providers, invalidCheckpoint = false, diagnosticFailure = false,
  routing = true, trustedHost = hostId, checkpointRecord, recordRead = 1, genericFinalRead = false } = {}) {
  const local = dirname(f.target);
  const queryFile = join(local, 'query.json');
  writeFileSync(queryFile, query ?? JSON.stringify({ version: 1, assignment, dataClass: 'internal' }), { mode: 0o600 });
  const options = { target: f.target, source: join(f.target, 'source.mjs'), now, marker, stale, virtual, replies, failures,
    diagnosticFailure, invalidCheckpoint, checkpoint: join(f.runs, f.plan.runId, 'checkpoints/1/checkpoint.json'),
    checkpointRecord, recordRead, genericFinalRead,
    generations: join(f.runs, f.plan.runId, 'checkpoints'),
    providers: providers ?? [...f.plan.allowedProviders, 'forbidden'].map(provider => ({
      provider, status: 'available', enabled: 'Enabled', defaultMode: 'fixture-mode',
    })) };
  const fixtureFile = join(local, 'catalog-fixture.json');
  writeFileSync(fixtureFile, JSON.stringify(options));
  const preload = `
    import childProcess from 'node:child_process';
    import fs from 'node:fs';
    import net from 'node:net';
    import dgram from 'node:dgram';
    import dns from 'node:dns';
    import { syncBuiltinESMExports } from 'node:module';
    import { promisify } from 'node:util';
    (${install})(childProcess, fs, [
      [childProcess, ['exec','execSync','execFileSync','spawn','spawnSync','fork']],
      [childProcess.ChildProcess.prototype, ['spawn']], [globalThis, ['fetch']],
      [net.Socket.prototype, ['connect']], [dgram, ['createSocket']],
      ...[dns, dns.promises].map(api => [api, Object.keys(api).filter(key =>
        /^(lookup|resolve|reverse)/.test(key) && typeof api[key] === 'function')]),
    ], syncBuiltinESMExports, promisify, JSON.parse(fs.readFileSync(${JSON.stringify(fixtureFile)}, 'utf8')));
  `;
  const child = spawnSync(process.execPath, [
    '--import', 'data:text/javascript;base64,' + Buffer.from(preload).toString('base64'),
    entry, ...(routing ? ['routing'] : []), action, target, id, ...(omitQuery ? [] : [queryFile]), ...extra,
  ], {
    cwd: local, encoding: 'utf8', timeout: 4500, windowsHide: true,
    env: { HOME: f.home, USERPROFILE: f.home, LOCALAPPDATA: f.home,
      TEMP: f.temp, TMP: f.temp, TMPDIR: f.temp,
      ...(trustedHost === null ? {} : { FABRICA_ROUTING_HOST_ID: trustedHost }) },
  });
  if (child.error || child.signal) throw Error('Falha no processo filho: ' + (child.error?.code ?? child.signal));
  const [stderr, rawTrace] = child.stderr.split('\n@@trace@@');
  if (!rawTrace || /^node:internal/m.test(stderr)) throw Error('Falha de inicialização do processo filho');
  const trace = JSON.parse(rawTrace);
  const output = child.stdout.trim() ? JSON.parse(child.stdout) : null;
  const actual = output ?? { error: 'NO_ROUTING_JSON' };
  return { actual, output, stderr, stdout: child.stdout, status: child.status, trace };
}

function tree(root) {
  return Object.fromEntries(readdirSync(root, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile()).map(entry => {
      const name = join(entry.parentPath, entry.name);
      return [name, readFileSync(name).toString('base64')];
    }));
}

function observation(f, options) {
  const before = tree(f.target);
  const result = command(f, options);
  const after = tree(f.target);
  if (options?.stale) {
    const source = join(f.target, 'source.mjs');
    result.injected = before[source] !== after[source];
    before[source] = after[source];
  }
  assert.deepEqual(after, before, 'inventário e checkpoint permanecem intactos');
  assert.deepEqual(result.trace.forbidden, []);
  return result;
}

function envelope(result, action, error, queries) {
  assert.equal(result.actual.error, error, 'código JSON do diagnóstico');
  assert.deepEqual(Object.keys(result.output).sort(), ['action', 'decision', 'error', 'queries', 'status', 'version']);
  assert.equal(result.output.action, action);
  assert.equal(result.output.version, 1);
  assert.equal(result.output.status, error ? 'blocked' : 'ok');
  assert.equal(result.status, error ? 1 : 0);
  assert.equal(result.stderr, '');
  assert.equal(result.stdout.trimEnd().split('\n').length, 1);
  assert.doesNotMatch(result.stdout, /private-|fixture-mode|other-mode|fixture-host|p-[ABC]/u);
  if (queries) assert.deepEqual(result.output.queries, queries);
  const counts = result.trace.calls.reduce((count, call) => {
    const counter = { ls: 'providers', models: 'models' }[call.operation];
    assert.ok(counter, 'somente consultas de provedores e modelos');
    count[counter]++;
    return count;
  }, { ...zero });
  assert.deepEqual(result.output.queries, counts);
  return result.output.decision;
}

function ready(f) {
  assert.equal(f.opening.status, 0, f.opening.stderr);
  assert.deepEqual([f.opening.trace.externalAttempts, f.checkpoint().schemaVersion], [0, 2]);
  return f;
}

for (const action of ['discover', 'doctor', 'simulate', 'explain']) {
  test(`AC07/10 · ${action} usa os mesmos fatos A/B/C e não produz efeitos`, async t => {
    const f = ready(setup(t));
    const result = observation(f, { action });
    const decision = envelope(result, action, null, { providers: 1, models: 3 });
    assert.equal(decision.selected, 'A');
    assert.equal(decision.reason, 'LOW_COST');
    assert.equal(decision.observed, null);
    assert.deepEqual(decision, await decide(facts(f)));
    assert.equal(result.trace.calls.some(call => call.provider === 'forbidden'), false);
    for (const call of result.trace.calls) {
      assert.ok(call.timeout > 0 && call.timeout <= 30_000);
      assert.equal(call.maxBuffer, 16 * 1024 * 1024);
    }
  });
}

test('AC07 · deduplica por provedor e recoleta após mudança da oferta', t => {
  const f = ready(setup(t, { targets: [targets[0], { ...targets[1], provider: 'p-A', mode: 'other-mode' }, targets[2]] }));
  const queries = { providers: 1, models: 2 };
  const first = envelope(observation(f), 'simulate', null, queries);
  assert.equal(first.selected, 'A');
  const second = envelope(observation(f, { replies: {
    'models:p-A': [{ id: 'm1', thinkingOptionIds: [] }],
  } }), 'simulate', null, queries);
  assert.equal(second.selected, 'C');
  assert.deepEqual(second.considered.slice(0, 2), [
    { id: 'A', reason: 'EFFORT_UNANNOUNCED' }, { id: 'B', reason: 'EFFORT_UNANNOUNCED' },
  ]);
});

test('AC07 · duplicata bruta de provedor só exclui o provedor afetado', t => {
  const f = ready(setup(t));
  const providers = ['p-A', 'p-A', 'p-B', 'p-C'].map(provider => ({
    provider, status: 'available', enabled: 'Enabled',
  }));
  const result = observation(f, { providers });
  const decision = envelope(result, 'simulate', null, { providers: 1, models: 2 });
  assert.equal(decision.selected, 'B');
  assert.deepEqual(decision.considered, [
    { id: 'A', reason: 'CATALOG_AMBIGUOUS' },
    { id: 'B', reason: 'SELECTED', modeVerification: 'unverified' },
    { id: 'C', reason: 'RANKED_LOWER', modeVerification: 'unverified' },
  ]);
  assert.equal(result.trace.calls.some(call => call.provider === 'p-A'), false);
});

test('AC07 · duplicata bruta de modelo preserva outro modelo do mesmo provedor', t => {
  const f = ready(setup(t, { targets: [targets[0], { ...targets[1], provider: 'p-A', model: 'm2' }, targets[2]] }));
  const replies = { 'models:p-A': ['m1', 'm1', 'm2'].map(id => ({ id, thinkingOptionIds: ['normal'] })) };
  const decision = envelope(observation(f, { replies }), 'simulate', null, { providers: 1, models: 2 });
  assert.equal(decision.selected, 'B');
  assert.deepEqual(decision.considered, [
    { id: 'A', reason: 'CATALOG_AMBIGUOUS' }, { id: 'B', reason: 'SELECTED' }, { id: 'C', reason: 'RANKED_LOWER' },
  ]);
});

for (const failure of ['timeout', 'maxBuffer-stdout', 'maxBuffer-stderr']) {
  test(`AC07 · ${failure} descarta a resposta inteira sem retry`, async t => {
    const f = ready(setup(t));
    await t.test('falha global', () => {
      const decision = envelope(observation(f, { failures: { 'ls:': failure } }),
        'simulate', 'ROUTING_CATALOG_FAILED', { providers: 1, models: 0 });
      assert.deepEqual([decision.selected, decision.considered], [null, []]);
    });
    await t.test('falha parcial', () => {
      const providers = targets.map(({ id, provider }) => ({
        provider, status: 'available', enabled: 'Enabled', defaultMode: id === 'A' ? 'other-mode' : 'fixture-mode',
      }));
      const result = observation(f, { providers, failures: { 'models:p-B': failure } });
      const decision = envelope(result, 'simulate', null);
      assert.equal(decision.selected, 'A');
      assert.deepEqual(decision.considered, [
        { id: 'A', reason: 'SELECTED', modeVerification: 'unverified' },
        { id: 'B', reason: 'CATALOG_ERROR' }, { id: 'C', reason: 'RANKED_LOWER' },
      ]);
      const calls = result.trace.calls.map(call => [call.operation, call.provider].join(':'));
      assert.equal(new Set(calls).size, calls.length);
    });
  });
}

test('AC07 · 512 provedores, concorrência máxima de quatro e saldo global monotônico', t => {
  const many = Array.from({ length: 512 }, (_, index) => ({
    ...targets[0], id: 't-' + index, provider: 'provider-' + index,
  }));
  const f = ready(setup(t, { targets: many }));
  assert.equal(f.checkpoint().value.routing.policy.targets.length, 512);
  const result = observation(f, { virtual: true });
  assert.ok(result.output, 'prazo global deve produzir um diagnóstico JSON');
  const decision = envelope(result, 'simulate', null);
  assert.equal(result.trace.peak, 4);
  assert.ok(result.trace.calls.every(({ at, timeout, maxBuffer }) =>
    at < 90_000 && timeout === Math.min(30_000, 90_000 - at) && maxBuffer === 16 * 1024 * 1024));
  assert.ok(result.trace.calls.some(({ at, timeout }) => at > 60_000 && timeout === 90_000 - at));
  assert.ok(result.trace.calls.length < 1 + 512);
  assert.equal(result.trace.calls.some(call => call.provider === 'forbidden'), false);
  assert.equal(decision.considered.length, 512);
  assert.ok(decision.considered.some(item => item.reason === 'CATALOG_ERROR'));
  assert.equal(decision.selected, 't-0');
  const calls = new Map(result.trace.calls.map(call => [call.operation + ':' + call.provider, call]));
  assert.equal(calls.size, result.trace.calls.length, 'nenhuma operação repetida');
  assert.equal(result.output.queries.providers, 1);
  const inTime = call => call?.succeeded && call.finished <= 90_000;
  const covered = new Set();
  for (const [index, { id, provider }] of many.entries()) {
    const models = calls.get('models:' + provider);
    const reason = inTime(models) ? (index === 0 ? 'SELECTED' : 'RANKED_LOWER') : 'CATALOG_ERROR';
    assert.deepEqual(decision.considered[index], { id, reason });
    if (!inTime(models)) {
      if (models) assert.ok(models.succeeded && models.finished > 90_000);
      covered.add(models ? 'tardia' : 'em fila');
    }
  }
  assert.deepEqual(covered, new Set(['tardia', 'em fila']));
  assert.equal(result.output.queries.models, result.trace.calls.length - 1);

});

test('AC09 · teto congela apenas A e arquitetura bloqueia pelo piso antes da coleta', t => {
  const { cost, ...unpriced } = targets[1];
  const f = ready(setup(t, { targets: [targets[0], unpriced], plan: { maxCost: 4 } }));
  assert.deepEqual(f.checkpoint().value.routing.policy.targets.map(target => target.id), ['A']);
  const decision = envelope(observation(f, { assignment: 'architecture' }), 'simulate', 'ROUTING_NO_ELIGIBLE', zero);
  assert.deepEqual(decision.considered, [{ id: 'A', reason: 'QUALITY_OUTSIDE' }]);
});

test('AC09 · abertura real em C exige base única sob teto', t => {
  const { cost, ...unpriced } = targets[1];
  for (const entries of [[unpriced], [targets[0], { ...targets[1], cost: { ...cost, currency: 'BRL' } }]]) {
    const f = setup(t, { targets: entries, plan: { maxCost: 4 } });
    assert.deepEqual([f.opening.status, f.opening.stderr.trim(), f.opening.trace.externalAttempts],
      [1, 'ROUTING_COST_BASIS', 0]);
    assert.equal(existsSync(f.runs), false);
  }
});

test('AC10 · erro inesperado da CLI conserva envelope sanitizado e somente dois contadores', t => {
  const f = ready(setup(t));
  const result = observation(f, { diagnosticFailure: true });
  assert.equal(envelope(result, 'simulate', 'ROUTING_DIAGNOSTIC_FAILED', zero), null);
  assert.deepEqual(result.trace.calls, []);
  assert.equal(result.trace.checkpointReads, 0);
});

test('AC10 · aridade, ação e consulta precedem elegibilidade e checkpoint', async t => {
  const f = ready(setup(t));
  for (const id of ['CON', f.plan.runId]) {
    for (const [label, options] of [
      ['argumento ausente', { omitQuery: true }], ['argumento excedente', { extra: ['private-extra'] }],
      ['ação inválida', { action: marker }], ['consulta inválida', { query: '{"version":1,"assignment":' + JSON.stringify(marker) + '}' }],
      ['sintaxe JSON inválida', { query: '{"version":1,"assignment":"' + marker + '",' }],
    ]) {
      await t.test(label + (id === 'CON' ? ' com ID não portátil' : ' com checkpoint inválido'), () => {
        const result = observation(f, { ...options, id, invalidCheckpoint: true, failures: { 'ls:': 'timeout' } });
        assert.equal(envelope(result, options.action === marker ? null : 'simulate', 'ROUTING_QUERY_INVALID', zero), null);
        assert.equal(result.trace.checkpointReads, 0);
      });
    }
  }
});

for (const [kind, options, error] of [
  ['ID não portátil', { id: 'CON' }, 'ROUTING_RUN_INELIGIBLE'],
  ['run ausente', { id: 'missing' }, 'ROUTING_RUN_INELIGIBLE'],
  ['alvo ausente', {}, 'ROUTING_RUN_INELIGIBLE'],
  ['checkpoint inválido', { invalidCheckpoint: true }, 'ROUTING_CHECKPOINT_INVALID'],
  ['snapshot obsoleto antes da sonda', {}, 'ROUTING_STALE'],
  ['snapshot obsoleto durante a sonda', { stale: true }, 'ROUTING_STALE'],
]) {
  test(`AC10 · ${kind} prevalece sobre falha na coleta`, t => {
    const f = ready(setup(t));
    if (kind === 'snapshot obsoleto antes da sonda') writeFileSync(join(f.target, 'source.mjs'), 'mudança prévia');
    const target = kind === 'alvo ausente' ? join(dirname(f.target), marker) : f.target;
    const result = observation(f, { ...options, target, failures: { 'ls:': 'timeout' } });
    assert.equal(envelope(result, 'simulate', error, options.stale ? { ...zero, providers: 1 } : zero), null);
    if (options.stale) assert.equal(result.injected, true);
    if (options.invalidCheckpoint) assert.ok(result.trace.checkpointReads > 0);
    if (error === 'ROUTING_RUN_INELIGIBLE') assert.equal(result.trace.checkpointReads, 0);
  });
}

test('AC08 · títulos permitem modo alternativo com marcador e lista completa o exclui', async t => {
  const f = ready(setup(t, { targets: [targets[0]] }));
  const queries = { providers: 1, models: 1 };
  for (const [label, modes, error, selected, row] of [
    ['padrão', { defaultMode: 'fixture-mode' }, null, 'A', { id: 'A', reason: 'SELECTED' }],
    ['títulos', { defaultMode: 'other-mode', modes: ['fixture-mode', marker] }, null, 'A',
      { id: 'A', reason: 'SELECTED', modeVerification: 'unverified' }],
    ['lista completa', { defaultMode: 'other-mode', modeIds: ['other-mode'] }, 'ROUTING_NO_ELIGIBLE', null,
      { id: 'A', reason: 'MODE_INCOMPATIBLE' }],
  ]) {
    await t.test(label, () => {
      const providers = [{ provider: 'p-A', status: 'available', enabled: 'Enabled', ...modes }];
      const result = observation(f, { providers });
      const decision = envelope(result, 'simulate', error, queries);
      assert.deepEqual([decision.selected, decision.considered], [selected, [row]]);
      for (const path of [f.home, f.target]) {
        assert.equal(result.stdout.includes(JSON.stringify(path).slice(1, -1)), false);
      }
    });
  }
});

for (const module of ['routing-catalog', 'routing-decision', 'routing-diagnostics']) {
  test('AC07/10 · importação independente de ' + module, () => {
    const url = new URL('../core/' + module + '.mjs', import.meta.url);
    const child = spawnSync(process.execPath, ['--input-type=module', '--eval', 'await import(' + JSON.stringify(url.href) + ')'],
      { encoding: 'utf8', timeout: 4500, windowsHide: true });
    assert.deepEqual([child.error, child.status, child.stderr], [undefined, 0, '']);
  });
}

test('AC08/10 · checkpoint C v2 rejeita matriz da distribuição com integridade válida', t => {
  const f = ready(setup(t));
  const { checksum, ...body } = f.checkpoint();
  const { digest: routingDigest, ...routing } = body.value.routing;
  assert.equal(checksum, digest(body));
  assert.equal(routingDigest, digest(canonical(routing)));
  assert.equal(Object.hasOwn(routing.policy, 'assignments'), false);
  assert.equal(envelope(observation(f), 'simulate', null, { providers: 1, models: 3 }).selected, 'A');

  routing.policy.assignments = {
    draft: { floor: 'routine', write: 'documents', test: false, rank: 'economy' },
    requirements: { floor: 'routine', write: 'none', test: false, rank: 'economy' },
    architecture: { floor: 'architecture', write: 'none', test: false, rank: 'quality' },
    RED: { floor: 'development', write: 'tests', test: true, rank: 'fit' },
    GREEN: { floor: 'development', write: 'sources', test: true, rank: 'fit' },
    'review-technical': { floor: 'review', write: 'none', test: false, rank: 'quality' },
    'review-requirements': { floor: 'review', write: 'none', test: false, rank: 'quality' },
    validate: { floor: 'routine', write: 'none', test: true, rank: 'fit' },
  };
  body.value.routing.digest = digest(canonical(routing));
  const checkpointRecord = { ...body, checksum: digest(body) };
  const malformed = observation(f, { checkpointRecord, query: '{"version":1,"assignment":"' + marker + '",' });
  assert.equal(envelope(malformed, 'simulate', 'ROUTING_QUERY_INVALID', zero), null);
  assert.equal(malformed.trace.checkpointReads, 0);

  const result = observation(f, { checkpointRecord });
  assert.ok(result.trace.injectedRecords > 0);
  assert.equal(envelope(result, 'simulate', 'ROUTING_CHECKPOINT_INVALID', zero), null);
  assert.equal(result.trace.calls.length, 0);
});

test('AC10 · checkpoint legado é recusado e o despacho roteado segue bloqueado', async t => {
  await t.test('legado', () => {
    const f = setup(t, { plan: { maxCost: 0 } });
    assert.equal(f.opening.status, 1);
    const legacy = f.begin(f.legacy);
    assert.equal(legacy.status, 0, legacy.stderr);
    assert.equal(envelope(observation(f), 'simulate', 'ROUTING_RUN_INELIGIBLE', zero), null);
  });
  await t.test('guarda de despacho', () => {
    const f = ready(setup(t));
    const result = observation(f, { routing: false, action: 'request', omitQuery: true, extra: ['RED'] });
    assert.deepEqual([result.status, result.stdout, result.stderr.trim(), result.trace.calls],
      [1, '', 'ROUTING_DISPATCH_BLOCKED', []]);
  });
});

test('AC14.7.7: final diagnostic reread preserves authenticated checkpoint errors', t => {
  const f = ready(setup(t));
  const { checksum, ...body } = f.checkpoint();
  const { digest: previousDigest, ...routing } = body.value.routing;
  assert.equal(checksum, digest(body));
  assert.equal(previousDigest, digest(canonical(routing)));
  routing.policy.assignments = {};
  body.value.routing.digest = digest(canonical(routing));
  const checkpointRecord = { ...body, checksum: digest(body) };
  const result = observation(f, { checkpointRecord, recordRead: 2 });
  assert.equal(result.trace.checkpointReads, 2);
  assert.equal(result.trace.injectedRecords, 1);
  assert.equal(envelope(result, 'simulate', 'ROUTING_CHECKPOINT_INVALID', { providers: 1, models: 3 }), null);
});

test('AC14.7.7: generic failure at the final diagnostic reread remains stale', t => {
  const f = ready(setup(t));
  const result = observation(f, { genericFinalRead: true });
  assert.equal(result.trace.checkpointReads, 1);
  assert.equal(result.trace.genericReadFailures, 1);
  assert.equal(envelope(result, 'simulate', 'ROUTING_STALE', { providers: 1, models: 3 }), null);
});
