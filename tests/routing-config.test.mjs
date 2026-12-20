import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import {
  chmodSync, cpSync, existsSync, linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync,
  renameSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { routingForBegin } from '../core/routing-config.mjs';

const distributionRoot = fileURLToPath(new URL('../', import.meta.url));
const registryPath = '.config/fabrica/routing.json';
const projectPath = '.factory/routing.json';
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const readJson = file => JSON.parse(readFileSync(file, 'utf8'));

function put(file, data) {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  writeFileSync(file, JSON.stringify(data), { mode: 0o600 });
}

function canonicalJson(value) {
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  return '{' + Object.keys(value).sort().map(key =>
    JSON.stringify(key) + ':' + canonicalJson(value[key])).join(',') + '}';
}

function routingDigest({ version, policy, origins, preferences }) {
  return sha256(canonicalJson({ version, policy, origins, preferences }));
}

function envelopeChecksum({ schemaVersion, runId, version, value }) {
  return sha256(JSON.stringify({ schemaVersion, runId, version, value }));
}

function fixture(t) {
  const directory = realpathSync(mkdtempSync(join(distributionRoot, '.routing-test-')));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const home = join(directory, 'home');
  const target = join(directory, 'target');
  mkdirSync(home, { mode: 0o700 });
  mkdirSync(target, { mode: 0o700 });
  writeFileSync(join(target, 'ativos.mjs'), '');
  const planFile = join(directory, 'plano.json');
  const runId = 'demo-c';
  const runDirectory = join(target, '.factory', 'runs', runId);
  const checkpoint = join(runDirectory, 'checkpoints', '1', 'checkpoint.json');
  const targetRecord = (id, provider, model, effort, qualityClass, amount) => ({
    id, adapter: 'paseo', authority: 'local', provider, service: 'demo', model, effort,
    mode: 'native-read.v2', qualityClass, allowedData: ['synthetic'],
    cost: { amount, unit: 'execution', currency: 'USD' },
  });
  const registry = {
    version: 1,
    targets: [
      targetRecord('a', 'alpha', 'm1', 'normal', 2, 2),
      targetRecord('b', 'beta', 'm2', 'high', 3, 3),
    ],
    aliases: { preferred: 'a' },
    prefer: { target: 'b', effort: 'high' },
  };
  const plan = {
    runId, capacity: 2, limit: 5, maxCost: 3, allowedProviders: ['alpha', 'beta'],
    routing: {}, tests: ['ativos.test.mjs'], sources: ['ativos.mjs'],
    demand: {
      goal: 'Experimentar a abertura local.',
      criteria: ['Retornar alinhamento local.'],
      risk: 'low',
      delivery: 'local',
    },
  };
  const registryFile = join(home, registryPath);
  const projectFile = join(target, projectPath);
  put(registryFile, registry);

  function cli(command, args = [], { distribution = distributionRoot, root = target, profile = home } = {}) {
    const env = { ...process.env, HOME: profile, USERPROFILE: profile };
    delete env.NODE_OPTIONS;
    const result = spawnSync(process.execPath, [
      join(distribution, 'bin/factory.mjs'), command, root, runId, ...args,
    ], { cwd: directory, env, encoding: 'utf8', timeout: 2000 });
    if (result.error) throw result.error;
    if (result.signal) throw Error('CLI terminou por sinal: ' + result.signal);
    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
  }

  function begin(options, rawPlan = JSON.stringify(plan)) {
    writeFileSync(planFile, rawPlan);
    return cli('begin', [planFile], options);
  }

  return {
    directory, home, target, plan, registry, registryFile, projectFile, runDirectory,
    checkpoint, cli, begin,
  };
}

function expectError(result, diagnostic) {
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, diagnostic + '\n');
}

function rejectBegin(f, diagnostic, options, rawPlan) {
  expectError(f.begin(options, rawPlan), diagnostic);
  assert.equal(existsSync(f.runDirectory), false, 'begin recusado não preserva base nem checkpoint');
}

function successfulBegin(f, options, rawPlan) {
  const result = f.begin(options, rawPlan);
  assert.equal(result.status, 0, 'begin válido deve abrir o run local: ' + result.stderr.trim());
  assert.equal(result.stderr, '');
  assert.equal(JSON.parse(result.stdout).status, 'READY');
  return readJson(f.checkpoint);
}

function copyDistribution(f) {
  const destination = join(f.directory, 'distribution');
  for (const relative of [
    'bin/factory.mjs', 'core', 'adapters/registry.mjs', 'package.json',
    'tdd-orchestrator/lib', 'retro/lib', 'ship/bin/lib.mjs', 'deep-review/lib',
  ]) {
    const target = join(destination, relative);
    mkdirSync(dirname(target), { recursive: true });
    cpSync(join(distributionRoot, relative), target, { recursive: true });
  }
  const defaults = 'config/routing.defaults.json';
  if (existsSync(join(distributionRoot, defaults))) {
    mkdirSync(join(destination, 'config'));
    cpSync(join(distributionRoot, defaults), join(destination, defaults));
  }
  // A fixture nunca carrega o executor real, mesmo se a guarda de despacho regredir.
  writeFileSync(join(destination, 'adapters/paseo.mjs'), 'throw Error("adapter loaded");\n');
  return destination;
}

test('AC05: a abertura legada ignora cadastro ausente e os limites de entrada v1', t => {
  const f = fixture(t);
  rmSync(f.registryFile);
  mkdirSync(dirname(f.projectFile), { recursive: true });
  writeFileSync(f.projectFile, 'restrição inválida para v1');
  delete f.plan.routing;
  f.plan.options = [{
    provider: 'alpha', model: 'm1', effort: 'normal', mode: 'read', capabilities: ['test'],
  }];
  const record = successfulBegin(f, undefined, JSON.stringify(f.plan).padEnd(1_048_577));
  assert.equal(record.schemaVersion, 1);
  assert.deepEqual(record.value.options, f.plan.options);
  assert.equal(Object.hasOwn(record.value, 'routing'), false);
  assert.equal(record.value.baseline.files[projectPath], sha256(readFileSync(f.projectFile)));
});

test('AC05–06: routing vazio congela a política, lê o v2 intacto e rejeita origem obrigatória ausente', t => {
  const f = fixture(t);
  const record = successfulBegin(f);
  assert.equal(record.schemaVersion, 2);
  assert.equal(Object.hasOwn(record.value, 'options'), false);
  assert.deepEqual(record.value.jobs, []);
  assert.deepEqual(record.value.completed, []);
  const snapshot = record.value.routing;
  assert.deepEqual(Object.keys(snapshot).sort(), ['digest', 'origins', 'policy', 'preferences', 'version']);
  assert.equal(snapshot.version, 1);
  assert.equal(snapshot.policy.strategy, 'balanced');
  assert.deepEqual(snapshot.policy.qualityClasses, [1, 2, 3]);
  assert.deepEqual(snapshot.policy.floors, { routine: 1, development: 2, architecture: 2, review: 2, highRisk: 2 });
  assert.deepEqual(snapshot.policy.targets, f.registry.targets);
  assert.equal(snapshot.policy.targets[0].mode, 'native-read.v2');
  assert.deepEqual(snapshot.policy.effective, {
    capacity: 2, limit: 5, minQualityClass: 1, maxQualityClass: 3,
    allowedTargets: ['a', 'b'], allowedProviders: ['alpha', 'beta'], allowedData: ['synthetic'],
    maxCost: 3, costBasis: { unit: 'execution', currency: 'USD' },
  });
  assert.deepEqual(snapshot.preferences, [
    { origin: 'demand', outcome: 'absent' },
    { origin: 'personalProject', outcome: 'absent' },
    { origin: 'personalGlobal', outcome: 'applied', selector: f.registry.prefer },
    { origin: 'defaults', outcome: 'absent' },
  ]);
  assert.deepEqual(snapshot.origins, {
    demand: { version: 1, hasPreference: false, top: {
      capacity: 2, limit: 5, allowedProviders: ['alpha', 'beta'], maxCost: 3,
    } },
    personalProject: { version: 1, hasPreference: false },
    personalGlobal: { version: 1, hasPreference: true },
    defaults: { version: 1, hasPreference: false },
  });

  const digest = routingDigest(snapshot);
  const checksum = envelopeChecksum(record);
  assert.equal(digest, snapshot.digest);
  assert.equal(checksum, record.checksum);
  snapshot.digest = digest;
  record.checksum = checksum;
  put(f.checkpoint, record);
  const intact = f.cli('status');
  assert.equal(intact.status, 0);
  assert.equal(intact.stderr, '');
  assert.deepEqual(JSON.parse(intact.stdout).routing, snapshot);

  put(f.registryFile, { version: 1, targets: [f.registry.targets[0]] });
  const resumed = f.cli('status');
  assert.equal(resumed.status, 0);
  assert.deepEqual(JSON.parse(resumed.stdout).routing, snapshot);

  delete snapshot.origins.defaults;
  snapshot.digest = routingDigest(snapshot);
  record.checksum = envelopeChecksum(record);
  put(f.checkpoint, record);
  expectError(f.cli('status'), 'ROUTING_CHECKPOINT_INVALID');
});

test('AC05: cadastro experimental é recusado sem criar estado ou alterar o cadastro', t => {
  const f = fixture(t);
  const distribution = copyDistribution(f);
  for (const target of f.registry.targets) target.modeEvidenceRef = 'proof-' + target.id;
  put(f.registryFile, f.registry);
  const targetFiles = readdirSync(f.target, { recursive: true }).sort();
  const registryBytes = readFileSync(f.registryFile);

  rejectBegin(f, 'ROUTING_REGISTRY_INVALID', { distribution });
  assert.deepEqual(readdirSync(f.target, { recursive: true }).sort(), targetFiles);
  assert.deepEqual(readFileSync(f.registryFile), registryBytes);
});

function frozenRouting(f) {
  return {
    version: 1,
    policy: {
      strategy: 'balanced', qualityClasses: [1, 2, 3],
      floors: { routine: 1, development: 2, architecture: 2, review: 2, highRisk: 2 },
      targets: structuredClone(f.registry.targets),
      effective: {
        capacity: 2, limit: 5, minQualityClass: 1, maxQualityClass: 3,
        allowedTargets: ['a', 'b'], allowedProviders: ['alpha', 'beta'], allowedData: ['synthetic'],
        maxCost: 3, costBasis: { unit: 'execution', currency: 'USD' },
      },
    },
    origins: {
      demand: { version: 1, hasPreference: false, top: {
        capacity: 2, limit: 5, allowedProviders: ['alpha', 'beta'], maxCost: 3,
      } },
      personalProject: { version: 1, hasPreference: false },
      personalGlobal: { version: 1, hasPreference: true },
      defaults: { version: 1, hasPreference: false },
    },
    preferences: [
      { origin: 'demand', outcome: 'absent' },
      { origin: 'personalProject', outcome: 'absent' },
      { origin: 'personalGlobal', outcome: 'applied', selector: structuredClone(f.registry.prefer) },
      { origin: 'defaults', outcome: 'absent' },
    ],
  };
}

test('AC05: checkpoint experimental com digest e checksum válidos é recusado sem alterar o run', t => {
  const f = fixture(t);
  const distribution = copyDistribution(f);
  // A abertura legada prepara o estado base em ambas as versões do esquema.
  delete f.plan.routing;
  f.plan.options = [{ provider: 'alpha', model: 'm1', effort: 'normal', mode: 'read', capabilities: ['test'] }];
  const record = successfulBegin(f, { distribution });
  delete record.value.options;
  record.schemaVersion = 2;
  const snapshot = frozenRouting(f);
  for (const target of snapshot.policy.targets) target.modeEvidenceRef = 'proof-' + target.id;
  snapshot.digest = routingDigest(snapshot);
  record.value.routing = snapshot;
  record.checksum = envelopeChecksum(record);
  put(f.checkpoint, record);
  const bytes = readFileSync(f.checkpoint);
  const files = readdirSync(f.runDirectory, { recursive: true }).sort();

  const status = f.cli('status', [], { distribution });
  const request = f.cli('request', ['RED'], { distribution });
  assert.deepEqual(readFileSync(f.checkpoint), bytes);
  assert.deepEqual(readdirSync(f.runDirectory, { recursive: true }).sort(), files);
  assert.deepEqual(
    [status, request].map(({ status, stderr }) => [status, stderr]),
    [[1, 'ROUTING_CHECKPOINT_INVALID\n'], [1, 'ROUTING_CHECKPOINT_INVALID\n']],
  );
  assert.equal(status.stdout, '');
  assert.equal(request.stdout, '');
});

test('AC06: verifyLiveRouting distingue preferência de revogação material', async t => {
  const f = fixture(t);
  const snapshot = frozenRouting(f);
  snapshot.digest = routingDigest(snapshot);
  const moduleUrl = new URL('../core/routing-config.mjs', import.meta.url);
  const source = `
    import { verifyLiveRouting } from ${JSON.stringify(moduleUrl.href)};
    const [root, raw] = process.argv.slice(1);
    const snapshot = JSON.parse(raw);
    const before = JSON.stringify(snapshot);
    let result;
    try {
      verifyLiveRouting(root, snapshot);
      result = 'accepted';
    } catch (error) {
      result = error.message;
    }
    process.stdout.write(JSON.stringify({ result, unchanged: JSON.stringify(snapshot) === before }));
  `;
  const env = { ...process.env, HOME: f.home, USERPROFILE: f.home };
  delete env.NODE_OPTIONS;
  function verify(result) {
    const child = spawnSync(process.execPath, [
      '--input-type=module', '--eval', source, f.target, JSON.stringify(snapshot),
    ], { env, encoding: 'utf8', timeout: 3000 });
    if (child.error) throw child.error;
    assert.equal(child.stderr, '');
    assert.equal(child.status, 0);
    assert.deepEqual(JSON.parse(child.stdout), { result, unchanged: true });
  }

  const originalRegistry = structuredClone(f.registry);

  await t.test('mudança exclusiva das preferências global e por raiz', () => {
    f.registry.prefer = { target: 'a' };
    f.registry.projects = { [f.target]: { prefer: { target: 'a' } } };
    put(f.registryFile, f.registry);
    verify('accepted');
  });

  await t.test('revogação da classe de dados congelada', () => {
    f.registry.targets[1].allowedData = ['other-synthetic'];
    put(f.registryFile, f.registry);
    verify('Invalid routing data');
  });

  await t.test('remoção de destino com outro destino ainda autorizado', () => {
    const registry = { ...originalRegistry, prefer: { target: 'a' } };
    put(f.registryFile, registry);
    verify('accepted');
    put(f.registryFile, { ...registry, targets: registry.targets.filter(({ id }) => id !== 'b') });
    verify('Invalid routing data');
  });
});

test('AC05: despacho roteado é bloqueado antes do adaptador e sem alterar o estado', t => {
  const f = fixture(t);
  const options = { distribution: copyDistribution(f) };
  const record = successfulBegin(f, options);
  const files = readdirSync(f.target, { recursive: true }).sort();
  for (const [command, args] of [
    ['prepare', ['draft']], ['request', ['RED']], ['collect', ['synthetic']],
    ['review', ['technical']], ['validate', []],
  ]) {
    expectError(f.cli(command, args, options), 'ROUTING_DISPATCH_BLOCKED');
    assert.deepEqual(readJson(f.checkpoint), record);
    assert.deepEqual(readdirSync(f.target, { recursive: true }).sort(), files);
  }
  assert.deepEqual(record.value.jobs, []);
});

const invalidPlanCases = [
  ['options presente', p => { p.options = []; }],
  ['options nulo', p => { p.options = null; }],
  ['routing nulo', p => { p.routing = null; }],
  ['versão desconhecida', p => { p.routing.version = 2; }],
  ['estratégia desconhecida', p => { p.routing.strategy = 'custom'; }],
  ['opção de executor', p => { p.routing.command = 'synthetic'; }],
  ['seletor vazio', p => { p.routing.exact = {}; }],
  ['lista vazia', p => { p.allowedProviders = []; }],
  ['lista duplicada', p => { p.allowedProviders = ['alpha', 'alpha']; }],
  ['limite inseguro', p => { p.limit = Number.MAX_SAFE_INTEGER + 1; }],
  ['teto negativo', p => { p.maxCost = -1; }],
  ['profundidade acima de 32', p => {
    for (let i = 0; i < 32; i++) p.routing = { exact: p.routing };
  }],
];

test('AC05: plano fechado tem prioridade sobre os erros das demais fontes', async t => {
  for (const [label, mutate] of invalidPlanCases) {
    await t.test(label, sub => {
      const f = fixture(sub);
      rmSync(f.registryFile);
      mutate(f.plan);
      rejectBegin(f, 'ROUTING_PLAN_INVALID');
    });
  }
  await t.test('membro duplicado dentro de routing', sub => {
    const f = fixture(sub);
    const raw = JSON.stringify(f.plan).replace('"routing":{}', '"routing":{"version":1,"version":1}');
    rejectBegin(f, 'ROUTING_PLAN_INVALID', undefined, raw);
  });
  await t.test('JSON indecifrável sem eco', sub => {
    rejectBegin(fixture(sub), 'Plano inválido.', undefined, '{"routing": "synthetic-fragment');
  });
  await t.test('adapter inválido mantém o código de B', sub => {
    const f = fixture(sub);
    f.plan.adapter = 'synthetic-command';
    rejectBegin(f, 'INVALID_ADAPTER');
  });
});

test('AC05: balanced explícito e limite de bytes inclusivo', async t => {
  for (const bytes of [1_048_576, 1_048_577]) {
    await t.test(String(bytes), sub => {
      const f = fixture(sub);
      f.plan.routing.strategy = 'balanced';
      const json = JSON.stringify(f.plan);
      const raw = json + ' '.repeat(bytes - Buffer.byteLength(json));
      if (bytes === 1_048_577) return rejectBegin(f, 'ROUTING_PLAN_INVALID', undefined, raw);
      const { value } = successfulBegin(f, undefined, raw);
      assert.equal(value.routing.policy.strategy, 'balanced');
    });
  }
});

test('AC05: origens ausentes, inválidas ou inseguras falham antes da escrita', async t => {
  await t.test('cadastro tem prioridade sobre projeto inválido', sub => {
    const f = fixture(sub);
    rmSync(f.registryFile);
    put(f.projectFile, { version: 1, prefer: { target: 'b' } });
    rejectBegin(f, 'ROUTING_REGISTRY_REQUIRED');
  });
  await t.test('padrões ausentes têm prioridade sobre cadastro ausente', sub => {
    const f = fixture(sub);
    const distribution = copyDistribution(f);
    rmSync(join(distribution, 'config/routing.defaults.json'), { force: true });
    rmSync(f.registryFile);
    rejectBegin(f, 'ROUTING_DEFAULTS_INVALID', { distribution });
  });
  await t.test('cadastro inválido em UTF-8', sub => {
    const f = fixture(sub);
    const bytes = Buffer.from(JSON.stringify(f.registry).replace('"m1"', '"m?"'));
    bytes[bytes.indexOf('?')] = 0xff;
    writeFileSync(f.registryFile, bytes);
    rejectBegin(f, 'ROUTING_REGISTRY_INVALID');
  });
  await t.test('identidade duplicada sob IDs distintos', sub => {
    const f = fixture(sub);
    f.registry.targets.push({ ...f.registry.targets[0], id: 'duplicate' });
    put(f.registryFile, f.registry);
    rejectBegin(f, 'ROUTING_REGISTRY_INVALID');
  });
  await t.test('projeto não pode declarar preferências', sub => {
    const f = fixture(sub);
    put(f.projectFile, { version: 1, prefer: { target: 'b' } });
    rejectBegin(f, 'ROUTING_PROJECT_INVALID');
  });
  await t.test('homedir no alvo', sub => {
    const f = fixture(sub);
    put(join(f.target, registryPath), f.registry);
    rejectBegin(f, 'ROUTING_REGISTRY_UNTRUSTED', { profile: f.target });
  });
  if (process.platform !== 'win32') {
    await t.test('cadastro gravável pelo grupo', sub => {
      const f = fixture(sub);
      chmodSync(f.registryFile, 0o660);
      rejectBegin(f, 'ROUTING_REGISTRY_UNTRUSTED');
    });
  }
  const pathLink = process.platform === 'win32' ? 'junction' : 'symlink';
  for (const type of ['hardlink', pathLink]) {
    for (const origin of ['pessoal', 'projeto']) {
      await t.test(type + ' ' + origin, sub => {
        const f = fixture(sub);
        const personal = origin === 'pessoal';
        const destination = personal ? f.registryFile : f.projectFile;
        put(destination, personal ? f.registry : { version: 1, restrictions: { capacity: 1 } });
        if (type === 'junction') {
          const parent = dirname(destination);
          const original = join(f.directory, 'original-parent');
          renameSync(parent, original);
          symlinkSync(original, parent, 'junction');
        } else {
          const original = join(f.directory, 'original.json');
          renameSync(destination, original);
          if (type === 'hardlink') linkSync(original, destination);
          else symlinkSync(original, destination, 'file');
        }
        rejectBegin(f, personal ? 'ROUTING_REGISTRY_UNTRUSTED' : 'ROUTING_PROJECT_INVALID');
      });
    }
  }
});

test('AC05: guardas de versão, conteúdo e identidade do checkpoint roteado', async t => {
  const f = fixture(t);
  const original = successfulBegin(f);
  for (const [label, mutate] of [
    ['schemaVersion cruzado', r => { r.schemaVersion = 1; }],
    ['options cruzado', r => { r.value.options = []; }],
    ['digest inválido', r => { r.value.routing.digest = '0'.repeat(64); }],
    ['projeção efetiva incoerente', r => {
      r.value.routing.policy.effective.allowedProviders.reverse();
      r.value.routing.digest = routingDigest(r.value.routing);
    }],
    ['proveniência incoerente', r => {
      r.value.routing.origins.personalGlobal.hasPreference = false;
      r.value.routing.digest = routingDigest(r.value.routing);
    }],
  ]) {
    await t.test(label, () => {
      const record = structuredClone(original);
      mutate(record);
      record.checksum = envelopeChecksum(record);
      put(f.checkpoint, record);
      expectError(f.cli('status'), 'ROUTING_CHECKPOINT_INVALID');
    });
  }
  await t.test('hardlink no estado', () => {
    const linked = join(f.directory, 'checkpoint-link.json');
    put(f.checkpoint, original);
    linkSync(f.checkpoint, linked);
    expectError(f.cli('status'), 'ROUTING_CHECKPOINT_INVALID');
  });
});

test('AC05–06: referências do grafo inteiro e limites inclusivos de aliases', async t => {
  for (const [label, aliases, diagnostic] of [
    ['referência pendente', { unused: 'missing' }, 'ROUTING_REFERENCE_INVALID'],
    ['ciclo', { x: 'y', y: 'x' }, 'ROUTING_REFERENCE_INVALID'],
    ['autorreferência', { x: 'x' }, 'ROUTING_REFERENCE_INVALID'],
    ['colisão com destino', { a: 'b' }, 'ROUTING_REFERENCE_INVALID'],
    ['32 saltos', aliasChain(32), null],
    ['33 saltos', aliasChain(33), 'ROUTING_REFERENCE_INVALID'],
    ['512 membros', aliasMap(512), null],
    ['513 membros', aliasMap(513), 'ROUTING_REGISTRY_INVALID'],
  ]) {
    await t.test(label, sub => {
      const f = fixture(sub);
      f.registry.aliases = aliases;
      put(f.registryFile, f.registry);
      if (diagnostic) return rejectBegin(f, diagnostic);
      f.plan.routing.exact = { target: 'x1' };
      assert.deepEqual(successfulBegin(f).value.routing.policy.exact, { target: 'a' });
    });
  }
  await t.test('duplicação após resolução', sub => {
    const f = fixture(sub);
    f.plan.routing.restrictions = { allowedTargets: ['a', 'preferred'] };
    rejectBegin(f, 'ROUTING_REFERENCE_INVALID');
  });
});

function aliasChain(length) {
  return Object.fromEntries(Array.from({ length }, (_, index) => [
    'x' + (index + 1), index + 1 === length ? 'a' : 'x' + (index + 2),
  ]));
}

function aliasMap(length) {
  return Object.fromEntries(Array.from({ length }, (_, index) => ['x' + (index + 1), 'a']));
}

test('AC06: projeto restringe a interseção, os dados e os limites com vínculo ao inventário', t => {
  const f = fixture(t);
  f.registry.targets[0].allowedData.push('internal');
  f.registry.targets.push({ ...f.registry.targets[1], id: 'c', provider: 'gamma' });
  f.registry.restrictions = { allowedData: ['synthetic'], limit: 4, minQualityClass: 2 };
  put(f.registryFile, f.registry);
  f.plan.routing.restrictions = { maxQualityClass: 2 };
  const restrictions = { allowedProviders: ['alpha', 'gamma'], capacity: 1, maxCost: 2 };
  put(f.projectFile, { version: 1, restrictions });
  const { value } = successfulBegin(f);
  const hash = sha256(readFileSync(f.projectFile));
  assert.equal(value.baseline.files[projectPath], hash);
  assert.deepEqual(value.routing.origins.projectRestrictions, { version: 1, hash, restrictions });
  assert.deepEqual(value.routing.origins.personalGlobal.restrictions, f.registry.restrictions);
  assert.deepEqual(value.routing.origins.demand.restrictions, f.plan.routing.restrictions);
  assert.deepEqual(value.routing.policy.effective, {
    capacity: 1, limit: 4, minQualityClass: 2, maxQualityClass: 2,
    allowedTargets: ['a'], allowedProviders: ['alpha'], allowedData: ['synthetic'],
    maxCost: 2, costBasis: { unit: 'execution', currency: 'USD' },
  });
  assert.deepEqual(value.routing.policy.targets[0].allowedData, ['synthetic']);
  assert.deepEqual(value.routing.preferences[2], {
    origin: 'personalGlobal', outcome: 'incompatible', selector: f.registry.prefer,
  });
});

test('AC06: referências, interseção, exato e base de custo precedem preferências', async t => {
  for (const [label, configure, diagnostic, targets] of [
    ['exato fora da interseção', f => {
      put(f.projectFile, { version: 1, restrictions: { allowedProviders: ['alpha'] } });
      f.plan.routing.exact = { target: 'b' };
    }, 'ROUTING_EXACT_UNSATISFIED'],
    ['interseção vazia precede exato', f => {
      put(f.projectFile, { version: 1, restrictions: { allowedProviders: ['alpha'] } });
      f.plan.allowedProviders = ['beta'];
      f.plan.routing.exact = { target: 'b' };
    }, 'ROUTING_POLICY_EMPTY'],
    ['referência inválida precede interseção vazia', f => {
      put(f.projectFile, { version: 1, restrictions: { allowedProviders: ['alpha'] } });
      f.plan.allowedProviders = ['beta'];
      f.plan.routing.exact = { target: 'missing' };
    }, 'ROUTING_REFERENCE_INVALID'],
    ['base de custo mista precede preferência', f => {
      f.registry.targets[1].cost.currency = 'EUR';
      f.plan.routing.prefer = { provider: 'alpha' };
    }, 'ROUTING_COST_BASIS'],
    ['exato delimita base de custo', f => {
      f.registry.targets[1].cost.currency = 'EUR';
      f.plan.routing.exact = { target: 'preferred' };
    }, null, ['a']],
    ['teto elimina todos', f => { f.plan.maxCost = 1; }, 'ROUTING_POLICY_EMPTY'],
    ['teto elimina o exato', f => {
      f.plan.maxCost = 1;
      f.plan.routing.exact = { target: 'a' };
    }, 'ROUTING_EXACT_UNSATISFIED'],
    ['teto remove b', f => { f.plan.maxCost = 2; }, null, ['a']],
    ['intervalo de qualidade invertido', f => {
      f.registry.restrictions = { minQualityClass: 3 };
      f.plan.routing.restrictions = { maxQualityClass: 2 };
    }, 'ROUTING_POLICY_EMPTY'],
    ['destino sem classe de dados autorizada', f => {
      f.registry.targets[1].allowedData = ['internal'];
      f.plan.routing.restrictions = { allowedTargets: ['b'], allowedData: ['synthetic'] };
    }, 'ROUTING_POLICY_EMPTY'],
    ['sem teto aceita custo desconhecido', f => {
      delete f.plan.maxCost;
      delete f.registry.targets[0].cost;
    }, null, ['a', 'b']],
  ]) {
    await t.test(label, sub => {
      const f = fixture(sub);
      configure(f);
      put(f.registryFile, f.registry);
      if (diagnostic) return rejectBegin(f, diagnostic);
      const { effective } = successfulBegin(f).value.routing.policy;
      assert.deepEqual(effective.allowedTargets, targets);
      assert.equal(Object.hasOwn(effective, 'maxCost'), Object.hasOwn(f.plan, 'maxCost'));
      assert.equal(Object.hasOwn(effective, 'costBasis'), Object.hasOwn(f.plan, 'maxCost'));
    });
  }
});

test('AC06: ordem das quatro origens, raiz real, desempate e descarte da tupla inteira', async t => {
  for (const first of ['demand', 'personalProject', 'personalGlobal', 'defaults', 'none']) {
    await t.test(first, sub => {
      const f = fixture(sub);
      const distribution = copyDistribution(f);
      const defaultsFile = join(distribution, 'config/routing.defaults.json');
      const defaults = {
        version: 1, strategy: 'balanced', qualityClasses: [1, 2, 3],
        floors: { routine: 1, development: 2, architecture: 2, review: 2, highRisk: 2 },
      };
      f.registry.projects = { [f.home]: { prefer: { target: 'b' } } };
      if (first === 'demand' || first === 'personalProject') {
        f.registry.projects[f.target] = { prefer: { target: first === 'demand' ? 'b' : 'preferred' } };
      }
      if (first === 'demand') f.plan.routing.prefer = { provider: 'alpha' };
      if (first === 'defaults' || first === 'none') delete f.registry.prefer;
      if (first !== 'none') defaults.prefer = { target: first === 'personalGlobal' ? 'a' : 'preferred' };
      put(defaultsFile, defaults);
      put(f.registryFile, f.registry);

      let root = f.target;
      if (first === 'personalProject') {
        root = join(f.directory, 'target-alias');
        symlinkSync(f.target, root, process.platform === 'win32' ? 'junction' : 'dir');
      }
      const { value: { routing } } = successfulBegin(f, { distribution, root });
      const selectors = [
        f.plan.routing.prefer,
        f.registry.projects[f.target] && { target: first === 'demand' ? 'b' : 'a' },
        f.registry.prefer,
        defaults.prefer && { target: 'a' },
      ];
      const origins = ['demand', 'personalProject', 'personalGlobal', 'defaults'];
      const outcomes = {
        demand: ['applied', 'incompatible', 'incompatible', 'applied'],
        personalProject: ['absent', 'applied', 'incompatible', 'applied'],
        personalGlobal: ['absent', 'absent', 'applied', 'incompatible'],
        defaults: ['absent', 'absent', 'absent', 'applied'],
        none: ['absent', 'absent', 'absent', 'absent'],
      };
      assert.deepEqual(routing.preferences, origins.map((origin, index) => ({
        origin, outcome: outcomes[first][index], ...(selectors[index] && { selector: selectors[index] }),
      })));
      for (const [index, origin] of origins.entries()) {
        assert.equal(routing.origins[origin].version, 1);
        assert.equal(routing.origins[origin].hasPreference, Boolean(selectors[index]));
      }
      assert.deepEqual(routing.policy.targets.map(({ id }) => id), ['a', 'b']);
    });
  }
});

test('AC06: projects distingue raízes Windows canônicas que diferem apenas em caixa', {
  skip: process.platform !== 'win32',
}, t => {
  const f = fixture(t);
  const root = realpathSync.native(f.target);
  const otherRoot = join(dirname(root), 'TARGET');
  assert.notEqual(root, otherRoot);
  assert.equal(root.toLowerCase(), otherRoot.toLowerCase());

  const previousProfile = process.env.USERPROFILE;
  process.env.USERPROFILE = f.home;
  const canonicalize = fs.realpathSync;
  const registryLookups = [];
  const observeResolution = resolvePath => (file, ...args) => {
    // Simulate a separate case-sensitive directory without changing the host.
    if (file === otherRoot) {
      registryLookups.push(file);
      return otherRoot;
    }
    return resolvePath(file, ...args);
  };
  fs.realpathSync = Object.assign(observeResolution(canonicalize), {
    native: observeResolution(canonicalize.native),
  });
  t.after(() => {
    fs.realpathSync = canonicalize;
    if (previousProfile === undefined) delete process.env.USERPROFILE;
    else process.env.USERPROFILE = previousProfile;
  });

  const preferences = projects => {
    put(f.registryFile, { ...f.registry, projects });
    try {
      return routingForBegin(root, f.plan).preferences.slice(1, 3);
    } catch (error) {
      if (error.message !== 'ROUTING_REGISTRY_INVALID') throw error;
      return error.message;
    }
  };
  const unrelated = { prefer: { target: 'b' } };
  const exact = { prefer: { target: 'a' } };
  const fallback = preferences({ [otherRoot]: unrelated });
  const matched = preferences({ [otherRoot]: unrelated, [root]: exact });
  const repeated = JSON.stringify(root) + ':' + JSON.stringify(exact);
  const duplicate = JSON.stringify({ ...f.registry, projects: {} }).replace('"projects":{}',
    `"projects":{${repeated},${repeated}}`);
  writeFileSync(f.registryFile, duplicate);
  assert.throws(() => routingForBegin(root, f.plan), { message: 'ROUTING_REGISTRY_INVALID' });
  assert.equal(registryLookups.length, 0, 'Chaves de projects não autorizam resolução no sistema de arquivos');
  assert.deepEqual({ fallback, matched }, {
    fallback: [
      { origin: 'personalProject', outcome: 'absent' },
      { origin: 'personalGlobal', outcome: 'applied', selector: f.registry.prefer },
    ],
    matched: [
      { origin: 'personalProject', outcome: 'applied', selector: exact.prefer },
      { origin: 'personalGlobal', outcome: 'incompatible', selector: f.registry.prefer },
    ],
  });
});

test('AC05: manifesto inclui os módulos e padrões do roteamento', () => {
  const { files } = readJson(join(distributionRoot, 'package.json'));
  for (const relative of ['core/routing-config.mjs', 'core/routing-schema.mjs', 'config/routing.defaults.json']) {
    assert.ok(files.includes(relative), 'arquivo distribuído ausente do manifesto: ' + relative);
  }
});
