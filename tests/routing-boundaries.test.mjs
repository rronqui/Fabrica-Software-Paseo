import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const workspace = fileURLToPath(new URL('../', import.meta.url));
const defaults = path.join(workspace, 'config/routing.defaults.json');
const maxBytes = 1_048_576;

// Observe the filesystem boundary in the CLI process, including named node:fs imports.
function probe(files) {
  return `
    import fs from 'node:fs';
    import path from 'node:path';
    import { syncBuiltinESMExports } from 'node:module';
    import { fileURLToPath } from 'node:url';
    const files = ${JSON.stringify(files)};
    const key = file => {
      const absolute = path.resolve(file instanceof URL ? fileURLToPath(file) : String(file));
      return process.platform === 'win32' ? absolute.toLowerCase() : absolute;
    };
    const plan = key(files.plan);
    const registry = key(files.registry);
    const policy = [registry, key(files.defaults), key(files.project)];
    const runs = key(files.runs);
    const descriptors = new Map();
    const trace = { policy: 0, runs: 0, registryReads: 0, wholePlanReads: 0, largestPlanRead: 0 };
    const locate = file => typeof file === 'number' ? descriptors.get(file) : key(file);
    const touch = file => {
      if (policy.includes(file)) trace.policy++;
      if (file && (file === runs || file.startsWith(runs + path.sep))) trace.runs++;
    };
    const wrap = (name, intercept) => {
      const original = fs[name];
      fs[name] = (...args) => intercept(original, args);
    };
    const realpathNative = fs.realpathSync.native;
    for (const name of ['accessSync', 'existsSync', 'lstatSync', 'statSync', 'realpathSync',
      'readdirSync', 'opendirSync', 'mkdirSync']) {
      wrap(name, (original, args) => {
        touch(locate(args[0]));
        return original(...args);
      });
    }
    fs.realpathSync.native = (file, ...args) => {
      touch(locate(file));
      return realpathNative(file, ...args);
    };
    wrap('openSync', (original, args) => {
      const file = locate(args[0]);
      touch(file);
      const fd = original(...args);
      descriptors.set(fd, file);
      return fd;
    });
    wrap('closeSync', (original, args) => {
      descriptors.delete(args[0]);
      return original(...args);
    });
    const recordWholeRead = file => {
      touch(file);
      if (file === registry) trace.registryReads++;
      if (file === plan) trace.wholePlanReads++;
    };
    wrap('readFileSync', (original, args) => {
      recordWholeRead(locate(args[0]));
      return original(...args);
    });
    const recordChunk = (file, size) => {
      touch(file);
      if (file === registry) trace.registryReads++;
      if (file === plan) trace.largestPlanRead = Math.max(trace.largestPlanRead, size);
    };
    const readSize = ([buffer, offset, length]) => {
      if (!ArrayBuffer.isView(buffer)) return buffer?.length ?? buffer?.buffer?.byteLength ?? 16384;
      if (typeof offset === 'object') return offset?.length ?? buffer.byteLength;
      return length ?? buffer.byteLength - (offset ?? 0);
    };
    wrap('readSync', (original, args) => {
      recordChunk(locate(args[0]), readSize(args.slice(1)));
      return original(...args);
    });
    const createStream = fs.createReadStream;
    fs.createReadStream = (file, options) => {
      recordChunk(options?.fd === undefined ? locate(file) : locate(options.fd), options?.highWaterMark ?? 65536);
      return createStream(file, options);
    };
    const readFile = fs.promises.readFile;
    fs.promises.readFile = (file, ...args) => {
      recordWholeRead(locate(file));
      return readFile(file, ...args);
    };
    const open = fs.promises.open;
    fs.promises.open = async (file, ...args) => {
      const name = locate(file);
      touch(name);
      const handle = await open(file, ...args);
      const read = handle.read.bind(handle);
      const readAll = handle.readFile.bind(handle);
      handle.read = (...args) => { recordChunk(name, readSize(args)); return read(...args); };
      handle.readFile = (...args) => { recordWholeRead(name); return readAll(...args); };
      return handle;
    };
    syncBuiltinESMExports();
    process.on('exit', () => fs.writeFileSync(files.trace, JSON.stringify(trace)));
  `;
}

function fixture(t, { legacy = false, targetUnderHome } = {}) {
  const directory = realpathSync(mkdtempSync(path.join(workspace, '.routing-boundaries-')));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const home = path.join(directory, 'home');
  const target = targetUnderHome === undefined ? path.join(directory, 'target') : path.join(home, targetUnderHome);
  const registry = path.join(home, '.config/fabrica/routing.json');
  const project = path.join(target, '.factory/routing.json');
  const runs = path.join(target, '.factory/runs');
  const runId = 'boundary-c';
  const checkpoint = path.join(runs, runId, 'checkpoints/1/checkpoint.json');
  const planFile = path.join(directory, 'plan.json');
  const traceFile = path.join(directory, 'trace.json');
  mkdirSync(home, { mode: 0o700 });
  mkdirSync(path.dirname(registry), { recursive: true, mode: 0o700 });
  if (!existsSync(target)) mkdirSync(target, { mode: 0o700 });
  writeFileSync(path.join(target, 'source.mjs'), '');
  writeFileSync(registry, JSON.stringify({
    version: 1,
    targets: [{
      id: 'a', adapter: 'paseo', authority: 'local', provider: 'alpha', service: 'demo',
      model: 'm1', effort: 'normal', mode: 'read', qualityClass: 2, allowedData: ['synthetic'],
    }],
  }), { mode: 0o600 });
  const plan = {
    runId, capacity: 2, limit: 5, allowedProviders: ['alpha'],
    tests: ['source.test.mjs'], sources: ['source.mjs'],
    demand: { goal: 'Abertura local.', criteria: ['Retornar alinhamento.'], risk: 'low', delivery: 'local' },
    ...(legacy ? {
      options: [{ provider: 'alpha', model: 'm1', effort: 'normal', mode: 'read', capabilities: ['test'] }],
    } : { routing: {} }),
  };

  function cli(command, { root = target, observe = false } = {}) {
    const args = [];
    if (observe) {
      const source = probe({ plan: planFile, trace: traceFile, defaults, registry, project, runs });
      args.push('--import', 'data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
    }
    args.push(path.join(workspace, 'bin/factory.mjs'), command, root, runId);
    if (command === 'begin') args.push(planFile);
    const env = { ...process.env, HOME: home, USERPROFILE: home };
    delete env.NODE_OPTIONS;
    const child = spawnSync(process.execPath, args, { cwd: directory, env, encoding: 'utf8', timeout: 3000 });
    if (child.error) throw child.error;
    if (child.signal) throw Error('CLI terminou por sinal: ' + child.signal);
    return {
      status: child.status, stdout: child.stdout, stderr: child.stderr,
      ...(observe && { trace: JSON.parse(readFileSync(traceFile, 'utf8')) }),
    };
  }

  function begin(options, raw = JSON.stringify(plan)) {
    writeFileSync(planFile, raw);
    return cli('begin', options);
  }

  return { target, registry, project, runs, checkpoint, plan, cli, begin };
}

function expectError(result, diagnostic) {
  assert.equal(result.stderr, diagnostic + '\n');
  assert.equal(result.stdout, '');
  assert.equal(result.status, 1);
}

for (const targetUnderHome of ['.config/fabrica', '.config', '.']) {
  test(`AC05 autoridade do cadastro antes da leitura: alvo ${targetUnderHome}`, t => {
    const f = fixture(t, { targetUnderHome });
    const result = f.begin({ observe: true });
    assert.equal(result.trace.registryReads, 0, 'leitura do cadastro contido no alvo');
    expectError(result, 'ROUTING_REGISTRY_UNTRUSTED');
    assert.equal(existsSync(f.runs), false);
  });
}

for (const [label, sources, tests, directory] of [
  ['arquivo ausente e descendente ausente', ['src'], ['src/test.test.mjs']],
  ['prefixos com caixas divergentes', ['Src/source.mjs'], ['src/test.test.mjs']],
  ['caminho de arquivo inválido', ['src/bad:name.mjs'], ['source.test.mjs']],
  ['diretório existente declarado como arquivo', ['src'], ['source.test.mjs'], 'src'],
  ['arquivo existente declarado como diretório', ['source.mjs/child.mjs'], ['source.test.mjs']],
]) {
  test(`AC05–06 escopo antes da política e do estado: ${label}`, t => {
    const f = fixture(t);
    Object.assign(f.plan, { sources, tests });
    if (directory) mkdirSync(path.join(f.target, directory));
    rmSync(f.registry);
    // Um estado inválido também fica atrás da validação do escopo.
    mkdirSync(path.dirname(f.runs));
    writeFileSync(f.runs, 'estado sintético');
    const result = f.begin({ observe: true });
    expectError(result, 'ROUTING_PLAN_INVALID');
    assert.equal(result.trace.policy, 0);
    assert.equal(result.trace.runs, 0);
    assert.equal(readFileSync(f.runs, 'utf8'), 'estado sintético');
  });
}

test('AC05–06 mantém o diagnóstico de restrições do projeto com hardlink', t => {
  const f = fixture(t);
  mkdirSync(path.dirname(f.project));
  const original = path.join(f.target, 'restricoes.json');
  writeFileSync(original, JSON.stringify({ version: 1, restrictions: { capacity: 1 } }));
  linkSync(original, f.project);
  writeFileSync(f.runs, 'estado sintético');
  const result = f.begin({ observe: true });
  expectError(result, 'ROUTING_PROJECT_INVALID');
  assert.equal(result.trace.runs, 0);
});

for (const legacy of [true, false]) {
  test(`AC05 adaptador inválido precede alvo ausente no ${legacy ? 'legado' : 'opt-in'}`, t => {
    const f = fixture(t, { legacy });
    f.plan.adapter = 'invalido';
    expectError(f.begin({ root: path.join(f.target, 'ausente') }), 'INVALID_ADAPTER');
    assert.equal(existsSync(f.runs), false);
  });
}

for (const key of ['"routing"', String.raw`"r\u006futing"`]) {
  test(`AC05 plano acima de 1 MiB com chave final ${key} usa leitura incremental`, t => {
    const f = fixture(t);
    delete f.plan.routing;
    f.plan.demand.goal = 'x'.repeat(maxBytes);
    const raw = `${JSON.stringify(f.plan).slice(0, -1)},${key}:{}}`;
    const result = f.begin({ observe: true }, raw);
    expectError(result, 'ROUTING_PLAN_INVALID');
    assert.equal(result.trace.wholePlanReads, 0, 'materialização integral do plano acima do teto');
    assert.ok(result.trace.largestPlanRead > 0 && result.trace.largestPlanRead <= maxBytes,
      'a leitura do plano deve ser observada em blocos de tamanho limitado');
    assert.equal(result.trace.policy, 0);
    assert.equal(existsSync(f.runs), false);
  });
}

test('AC05 plano opt-in aceita exatamente 1 MiB', t => {
  const f = fixture(t);
  const raw = JSON.stringify(f.plan);
  const result = f.begin({}, raw + ' '.repeat(maxBytes - Buffer.byteLength(raw)));
  assert.equal(result.status, 0);
  assert.equal(JSON.parse(result.stdout).status, 'READY');
});

test('AC05 plano legado acima de 1 MiB ignora routing em strings e objetos aninhados', t => {
  const f = fixture(t, { legacy: true });
  rmSync(f.registry);
  f.plan.demand.goal = 'Texto com "routing": {} e barra \\.';
  f.plan.extra = { routing: {} };
  const result = f.begin({}, JSON.stringify(f.plan).padEnd(maxBytes + 1));
  assert.equal(result.status, 0);
  assert.equal(result.stderr, '');
  assert.equal(JSON.parse(result.stdout).status, 'READY');
  const envelope = JSON.parse(readFileSync(f.checkpoint, 'utf8'));
  assert.equal(envelope.schemaVersion, 1);
  assert.deepEqual(envelope.value.options, f.plan.options);
});

test('AC05 parseRoutingJson aceita 32 níveis e rejeita 33', async () => {
  const { parseRoutingJson } = await import('../core/routing-schema.mjs');
  const nested = count => '{"entry":' + '['.repeat(count - 1) + '0' + ']'.repeat(count - 1) + '}';
  assert.deepEqual(parseRoutingJson(Buffer.from(nested(32))), JSON.parse(nested(32)));
  assert.throws(() => parseRoutingJson(Buffer.from(nested(33))));
});

for (const version of [2, 1]) {
  for (const encoding of ['JSON', 'UTF-8']) {
    test(`AC05 checkpoint v${version} emitido e legível, depois indecifrável por ${encoding}`, t => {
      const f = fixture(t, { legacy: version === 1 });
      assert.equal(f.begin().status, 0, 'controle: emissão do checkpoint');
      const intact = readFileSync(f.checkpoint, 'utf8');
      assert.equal(JSON.parse(intact).schemaVersion, version);
      assert.equal(f.cli('status').status, 0, 'controle: leitura do checkpoint intacto');
      const corrupt = encoding === 'JSON'
        ? Buffer.from(intact.replace('"boundary-c"', 'marcador_sintetico'))
        : Buffer.concat([Buffer.from(intact.slice(0, intact.indexOf('boundary-c'))),
          Buffer.from([0xff]), Buffer.from(intact.slice(intact.indexOf('boundary-c')))]);
      writeFileSync(f.checkpoint, corrupt);
      expectError(f.cli('status'), 'ROUTING_CHECKPOINT_INVALID');
    });
  }
}

test('AC05 preserva o diagnóstico de checksum para v1 identificável', t => {
  const f = fixture(t, { legacy: true });
  assert.equal(f.begin().status, 0);
  const envelope = JSON.parse(readFileSync(f.checkpoint, 'utf8'));
  assert.equal(envelope.schemaVersion, 1);
  assert.equal(f.cli('status').status, 0);
  envelope.checksum = '0'.repeat(64);
  writeFileSync(f.checkpoint, JSON.stringify(envelope));
  expectError(f.cli('status'), 'corrupt checkpoint 1: checkpoint metadata or checksum mismatch');
});
