import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync,
  readdirSync, realpathSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { packageFiles } from '../core/package.mjs';
import { balance } from '../core/summary.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const routed = 'examples/plano-roteado.json';
const registry = 'examples/cadastro-ficticio.json';
const query = 'examples/consulta.json';
const assignmentRegistry = 'examples/cadastro-por-atribuicao.json';
const legacy = 'examples/plano.json';
const defaults = 'config/routing.defaults.json';
const adapter = 'adapters/paseo.mjs';
const runId = 'demo-roteado';

// Run the real CLI while denying network and external process entry points.
const offline = `
import child from 'node:child_process';
import net from 'node:net';
import dgram from 'node:dgram';
import dns from 'node:dns';
import { syncBuiltinESMExports } from 'node:module';
const deny = () => {
  process.stderr.write('OFFLINE_VIOLATION\\n');
  throw Error('External operation forbidden');
};
for (const method of ['exec', 'execSync', 'execFile', 'execFileSync', 'spawn', 'spawnSync', 'fork'])
  child[method] = deny;
globalThis.fetch = net.Socket.prototype.connect = dgram.createSocket = deny;
for (const api of [dns, dns.promises])
  for (const key of Object.keys(api))
    if (/^(lookup|resolve|reverse)/.test(key) && typeof api[key] === 'function') api[key] = deny;
syncBuiltinESMExports();
`;

test('R2: retired modules are absent from disk and manifest', () => {
  const { files } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const retired = ['core/mode-evidence.mjs', 'core/routing-version.mjs'];
  assert.deepEqual({
    manifest: retired.filter(file => files.includes(file)),
    disk: retired.filter(file => existsSync(join(root, file))),
  }, { manifest: [], disk: [] });
});

function distributedText(files, file) {
  assert.ok(files.includes(file), `${file} deve constar do manifesto`);
  assert.ok(existsSync(join(root, file)), `${file} deve existir antes da leitura`);
  return readFileSync(join(root, file), 'utf8');
}

function workflow(text, anchor) {
  const lines = text.split(/\r?\n/);
  const heading = /^(#{1,6})\s+(.+?)\s*#*\s*$/;
  const htmlAnchor = /^\s*<a\s+(?:id|name)=["']([^"']+)["']\s*><\/a>\s*$/i;
  const slug = title => title.normalize('NFC').toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}_\s-]/gu, '').replace(/\s/g, '-');
  let fenced = false;
  const headings = lines.flatMap((line, index) => {
    if (/^\s*```/.test(line)) fenced = !fenced;
    const match = !fenced && line.match(heading);
    return match ? [{ index, level: match[1].length, slug: slug(match[2]) }] : [];
  });
  const first = headings.find(section => section.slug === anchor
    || lines.slice(0, section.index).reverse().find(line => line.trim())?.match(htmlAnchor)?.[1] === anchor
    || lines.slice(section.index + 1).find(line => line.trim())?.match(htmlAnchor)?.[1] === anchor);
  assert.ok(first, `Roteiro vigente ausente: #${anchor}`);
  const next = headings.find(section => section.index > first.index && section.level <= first.level);
  return lines.slice(first.index + 1, next?.index).join('\n');
}

function localLinks(text, file) {
  return Array.from(text.matchAll(/\]\(([^\s)#]+)(?:#([^\s)]+))?\)/g), ([, path, anchor]) => ({
    file: posix.normalize(posix.join(posix.dirname(file), path)), anchor,
  }));
}

function documentsUnverifiedMode(text) {
  return /(?<![\w-])(?:"modeVerification"|'modeVerification'|modeVerification)\s*:\s*(?:"unverified"|'unverified'|unverified(?![\w-]|\.[\w]))/u.test(
    text.replace(/[`*]/g, '').replace(/_{1,2}(modeVerification|unverified)_{1,2}/g, '$1'));
}

function requiresRetiredEvidence(text) {
  const action = /\b(?:copie|instale|crie|gere|forneça|inclua|configure|use|salve|grave|mantenha|carregue|leia|informe|adicione|exige|requer|obrigatóri[oa])\b/iu;
  const negative = /\b(?:não|nunca|jamais)\s+(?:(?:é|se|deve)\s+)*$/iu;
  return text.replace(/[`*]/g, '').split(/\n\s*\n|[.!?;]\s+|,\s*(?=sem\s)|\s+(?:mas|porém)\s+/iu)
    .some(clause => {
      if (!/\bmode-evidence\.json\b/i.test(clause)) return false;
      if (/^\s*(?:[-–]\s+)?(?:histórico\b|anteriormente\b|na (?:versão|candidata) experimental\b)/iu.test(clause)) return false;
      const instruction = clause.match(action);
      return instruction && !negative.test(clause.slice(0, instruction.index));
    });
}

const cliFile = 'docs/cli.md';
const cliUsage = 'simular-e-configurar-o-envio';
const localDrill = 'ensaio-local-t16';
const installFile = 'docs/installation.md';
const installUsage = 'proteger-o-perfil-e-a-configuração';

test('AC17 · controles de âncora, marcador e orientação histórica ou negativa', () => {
  assert.equal(workflow('## ENSAIO local T16!\ncomando\n## Outro\nfora', localDrill), 'comando');
  assert.match(workflow('<a id="ensaio-local-t16"></a>\n\n## Título novo\ncomando', localDrill), /comando/);
  assert.throws(() => workflow('## Outro\ncomando', localDrill), { code: 'ERR_ASSERTION' });
  assert.equal(documentsUnverifiedMode('**`modeVerification`**: `"unverified"`.'), true);
  assert.equal(documentsUnverifiedMode('`"modeVerification": "verified"`. Veja `unverified`.'), false);
  assert.equal(documentsUnverifiedMode('`modeVerification: "unverified.pending"`.'), false);
  assert.equal(requiresRetiredEvidence('Copie `mode-evidence.json` para o perfil.'), true);
  assert.equal(requiresRetiredEvidence('Não use `mode-evidence.json`.'), false);
  assert.equal(requiresRetiredEvidence('Copie o cadastro, sem incluir `mode-evidence.json`.'), false);
  assert.equal(requiresRetiredEvidence('Na candidata experimental, copie `mode-evidence.json`.'), false);
  assert.equal(requiresRetiredEvidence('Não gere outro arquivo, mas use `mode-evidence.json`.'), true);
});

for (const [file, anchors] of [
  [cliFile, [localDrill, cliUsage]],
  ['docs/arquitetura.md', ['roteamento-local']],
  [installFile, [installUsage]],
]) {
  test(`AC17.1 · roteiro distribuído dispensa arquivo de prova em ${file}`, () => {
    const text = distributedText(packageFiles(root), file);
    const obsolete = anchors.filter(anchor => requiresRetiredEvidence(workflow(text, anchor)));
    assert.deepEqual(obsolete, [], 'o roteiro de uso ainda instrui a usar mode-evidence.json');
  });
}

test('AC16.2 / AC17.3 · instalação aponta ao ensaio distribuído de balance', () => {
  const files = packageFiles(root);
  const installation = workflow(distributedText(files, installFile), installUsage);
  const drill = workflow(distributedText(files, cliFile), localDrill);
  assert.match(drill, /^\s*node\s+bin\/factory\.mjs\s+balance\s+(?:"[^"\n]+"|'[^'\n]+'|[^\s`]+)\s*$/m,
    'o ensaio da CLI deve fornecer o comando balance com um arquivo de entrada');
  const input = drill.match(/```json\s*\n([\s\S]*?)\n```/i);
  assert.ok(input, 'o ensaio da CLI deve fornecer a entrada fictícia de balance');
  const result = balance(JSON.parse(input[1]));
  assert.deepEqual([result.real.length, result.drills.length], [0, 1]);
  assert.ok(localLinks(installation, installFile).some(link => link.file === cliFile && link.anchor === localDrill),
    'a instalação deve apontar para cli.md#ensaio-local-t16, que fornece o comando balance e sua entrada');
});

for (const [file, anchor] of [
  [cliFile, cliUsage],
  ['README.md', 'uso-vigente'],
  ['README.en.md', 'current-workflow'],
]) {
  test(`AC17.2–3 · marcador, cadastro e contrato no roteiro distribuído de ${file}`, () => {
    const files = packageFiles(root);
    const usage = workflow(distributedText(files, file), anchor);
    const contract = 'contracts/interface-contract.md';
    const links = localLinks(usage, file);
    const registryLink = links.some(link => link.file === registry);
    if (registryLink) distributedText(files, registry);
    const anchors = ['v090-routing-decision', 'v090-routing-schema', 'v090-t17-contrato'];
    const contractLink = links.find(link => link.file === contract && anchors.includes(link.anchor));
    assert.deepEqual({
      marker: documentsUnverifiedMode(usage),
      registry: registryLink || /(?:^|[\s`~/])\.config\/fabrica\/routing\.json\b/m.test(usage),
      contract: Boolean(contractLink && distributedText(files, contract).includes(`id="${contractLink.anchor}"`)),
    }, { marker: true, registry: true, contract: true });
  });
}

test('AC16.1–4: o pacote distribui exemplos seguros e funciona localmente sem Paseo', { timeout: 20_000 }, async t => {
  const files = packageFiles(root);
  const examples = [routed, registry, query, 'examples/plano-012.json'];
  const missingFromManifest = examples.filter(file => !files.includes(file));
  const missingOnDisk = examples.filter(file => !existsSync(join(root, file)));
  assert.deepEqual({ missingFromManifest, missingOnDisk }, { missingFromManifest: [], missingOnDisk: [] },
    'AC16.1: os quatro exemplos devem existir e constar explicitamente no manifesto');
  assert.deepEqual({ manifest: files.includes(assignmentRegistry), disk: existsSync(join(root, assignmentRegistry)) },
    { manifest: true, disk: true }, `${assignmentRegistry} deve constar do manifesto e existir antes do uso (§17)`);

  const modules = readdirSync(join(root, 'core')).filter(name => /^routing-.*\.mjs$/.test(name));
  for (const file of [legacy, defaults, 'bin/factory.mjs', 'adapters/registry.mjs', adapter,
    'core/progress-projection.mjs', ...modules.map(name => `core/${name}`)]) {
    assert.ok(files.includes(file) && existsSync(join(root, file)), file);
  }
  assert.deepEqual(files.filter(file => /^examples\/.*\.json$/.test(file)), [...examples, assignmentRegistry, legacy].sort());

  const scratch = realpathSync(mkdtempSync(join(root, '.t16-package-')));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  const distribution = join(scratch, 'distribution');
  const profile = join(scratch, 'profile');
  const target = join(scratch, 'target');
  const registryFile = join(profile, '.config', 'fabrica', 'routing.json');
  mkdirSync(dirname(registryFile), { recursive: true, mode: 0o700 });
  mkdirSync(target, { mode: 0o700 });
  for (const file of files.filter(file => file !== adapter)) {
    const destination = join(distribution, file);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(join(root, file), destination);
  }
  assert.equal(existsSync(join(distribution, adapter)), false);
  const module = file => import(pathToFileURL(join(distribution, 'core', file)).href);
  const { maxBytes, parseRoutingJson } = await module('routing-schema.mjs');
  const { readRoutingQuery } = await module('routing-query.mjs');
  const { openRun } = await module('store.mjs');
  const read = file => parseRoutingJson(readFileSync(join(distribution, file)));
  const put = (file, value) => writeFileSync(file, JSON.stringify(value), { mode: 0o600 });
  const previous = read(legacy);
  const plan = read(routed);
  const registration = read(registry);
  const policy = read(defaults);
  assert.deepEqual(plan, {
    runId, capacity: 1, limit: 5, maxCost: 5, allowedProviders: ['provedor-ficticio'], routing: {},
    demand: previous.demand, tests: previous.tests, sources: previous.sources,
  });
  const destination = {
    id: 'destino-ficticio', adapter: 'paseo', authority: 'autoridade-ficticia', provider: 'provedor-ficticio',
    service: 'servico-ficticio', model: 'modelo-ficticio', effort: 'normal', mode: 'modo-ficticio',
    qualityClass: 2, allowedData: ['synthetic'],
    cost: { amount: 1, unit: 'execution', currency: 'USD' },
  };
  assert.deepEqual(registration, { version: 1, targets: [destination] });
  const queryArgs = ['simulate', target, runId, join(distribution, query)];
  const consultation = readRoutingQuery(queryArgs);
  assert.deepEqual(consultation, { version: 1, assignment: 'RED', dataClass: 'synthetic' });
  assert.ok(destination.allowedData.includes(consultation.dataClass));
  assert.ok(destination.qualityClass >= policy.floors[policy.assignments[consultation.assignment].floor]);
  assert.equal(policy.strategy, 'balanced');
  assert.equal(policy.assignments.draft.rank, 'economy');
  for (const role of ['architecture', 'review-technical', 'review-requirements']) {
    assert.equal(policy.assignments[role].rank, 'quality');
  }

  const cli = (...args) => {
    const child = spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(offline)}`,
      join(distribution, 'bin/factory.mjs'), ...args], {
      cwd: distribution, env: { HOME: profile, USERPROFILE: profile, LOCALAPPDATA: profile, PATH: '' },
      encoding: 'utf8', timeout: 2000, windowsHide: true,
    });
    if (child.error) throw child.error;
    assert.equal(child.signal, null);
    assert.doesNotMatch(child.stderr, /OFFLINE_VIOLATION/);
    return child;
  };
  const success = (...args) => {
    const child = cli(...args);
    assert.equal(child.status, 0, child.stderr);
    assert.equal(child.stderr, '');
    return JSON.parse(child.stdout);
  };
  const refuse = (code, ...args) => {
    const child = cli(...args);
    assert.deepEqual([child.status, child.stdout, child.stderr.trim()], [1, '', code]);
  };
  const rejectBegin = (code, file = routed) => {
    refuse(code, 'begin', target, runId, file);
    assert.deepEqual(readdirSync(target), []);
  };

  const bad = join(scratch, 'invalid.json');
  const badQueryArgs = [...queryArgs.slice(0, -1), bad];
  put(bad, { ...consultation, assignment: 'invalid' });
  assert.throws(() => readRoutingQuery(badQueryArgs), /^Error: ROUTING_QUERY_INVALID$/);
  const queryText = JSON.stringify(consultation);
  writeFileSync(bad, queryText.padEnd(maxBytes, ' '));
  assert.deepEqual(readRoutingQuery(badQueryArgs), consultation);
  writeFileSync(bad, queryText.padEnd(maxBytes + 1, ' '));
  assert.throws(() => readRoutingQuery(badQueryArgs), /^Error: ROUTING_QUERY_INVALID$/);
  rejectBegin('ROUTING_REGISTRY_REQUIRED');
  linkSync(join(distribution, registry), registryFile);
  rejectBegin('ROUTING_REGISTRY_UNTRUSTED');
  unlinkSync(registryFile);
  put(registryFile, { ...registration, version: 0 });
  rejectBegin('ROUTING_REGISTRY_INVALID');
  put(registryFile, registration);
  put(bad, { ...plan, options: previous.options });
  rejectBegin('ROUTING_PLAN_INVALID', bad);
  put(bad, { ...plan, routing: { restrictions: { minQualityClass: 3 } } });
  rejectBegin('ROUTING_POLICY_EMPTY', bad);
  const { cost, ...unpriced } = destination;
  put(registryFile, { version: 1, targets: [unpriced] });
  rejectBegin('ROUTING_COST_BASIS');
  copyFileSync(join(distribution, registry), registryFile);

  const opening = success('begin', target, runId, routed);
  assert.equal(opening.status, 'READY');
  assert.equal(opening.route, 'short');
  const run = openRun(target, runId);
  const checkpoint = run.read();
  assert.ok(checkpoint.version > 0);
  const status = success('status', target, runId);
  assert.equal(status.runId, runId);
  assert.equal(status.implementer, 'backend-developer');
  assert.deepEqual(status.jobs, []);
  assert.equal(status.routing.policy.strategy, 'balanced');
  assert.deepEqual(status.routing, checkpoint.value.routing);
  assert.deepEqual(success('summary', target, runId), {
    version: 1, revision: checkpoint.version, promotion: 'pending',
    stages: Object.fromEntries(Object.keys(policy.assignments).map(key => [key, 'pending'])),
  });
  const instant = '2026-01-01T00:00:00Z';
  const observation = { target: 'alvo-demo', source: 'ensaio-local', observer: 'operador-demo' };
  put(bad, { from: instant, to: instant, records: [{ ...observation, kind: 'drill', summary: { runId } }] });
  const balance = success('balance', bad);
  assert.deepEqual(balance.real, []);
  assert.equal(balance.drills.length, 1);
  const { target: alias, source, observer, runId: drillRun } = balance.drills[0];
  assert.deepEqual({ target: alias, source, observer, runId: drillRun }, { ...observation, runId });
  put(bad, {});
  refuse('Não foi possível gerar o balanço.', 'balance', bad);
  assert.deepEqual(run.read(), checkpoint);
  assert.deepEqual(readdirSync(target), ['.factory']);
  // A abertura compartilha a trava do editor. A execução legada não deixa política nem trava.
  assert.deepEqual(readdirSync(dirname(registryFile)).sort(), ['projects', 'routing.json']);
  assert.deepEqual(readdirSync(join(dirname(registryFile), 'projects')), []);
  assert.deepEqual(readFileSync(registryFile), readFileSync(join(distribution, registry)));
  for (const directory of [profile, distribution]) assert.equal(existsSync(join(directory, '.factory')), false);

  assert.deepEqual(success('begin', target, previous.runId, legacy), opening);
  const oldStatus = success('status', target, previous.runId);
  assert.equal(oldStatus.implementer, status.implementer);
  for (const field of ['options', 'sources', 'tests']) assert.deepEqual(oldStatus[field], previous[field]);
  assert.equal(Object.hasOwn(oldStatus, 'routing'), false);
  const oldSummary = success('summary', target, previous.runId);
  assert.deepEqual(Object.keys(oldSummary).sort(),
    ['current', 'delivery', 'finished', 'handoff', 'integration', 'metrics', 'runId', 'started']);
  assert.equal(oldSummary.runId, previous.runId);
  assert.deepEqual(oldSummary.handoff.jobs, []);

  await t.test('AC16–17 · simulação do pacote com catálogo local e sem efeitos', () => {
    const checkpoints = join(target, '.factory', 'runs', runId, 'checkpoints');
    const generations = readdirSync(checkpoints);
    const targetFiles = readdirSync(target, { recursive: true }).sort();
    const catalog = join(distribution, adapter);
    for (const [defaultMode, modeIds, verification, reason] of [
      [destination.mode, undefined, undefined, 'SELECTED'],
      ['modo-padrao', undefined, 'unverified', 'SELECTED'],
      ['modo-padrao', ['modo-padrao'], undefined, 'MODE_INCOMPATIBLE'],
    ]) {
      const provider = {
        provider: destination.provider, status: 'available', enabled: 'Enabled',
        defaultMode, modes: [destination.mode], modeIds,
      };
      const models = [{ id: destination.model, thinkingOptionIds: [destination.effort] }];
      writeFileSync(catalog, `export class Paseo {
        listProviders() { return ${JSON.stringify([provider])}; }
        listModels(provider) {
          if (provider !== ${JSON.stringify(destination.provider)}) throw Error('Unexpected provider');
          return ${JSON.stringify(models)};
        }
      }`);
      const selected = reason === 'SELECTED';
      const child = cli('routing', ...queryArgs);
      const error = selected ? null : 'ROUTING_NO_ELIGIBLE';
      assert.deepEqual([child.status, child.stderr], [selected ? 0 : 1, '']);
      const result = JSON.parse(child.stdout);
      assert.equal(result.status, selected ? 'ok' : 'blocked');
      assert.equal(result.error, error);
      assert.deepEqual(result.queries, { providers: 1, models: 1 });
      assert.equal(result.decision.selected, selected ? destination.id : null);
      assert.equal(result.decision.observed, null);
      assert.deepEqual(result.decision.considered, [{ id: destination.id, reason,
        ...(verification && { modeVerification: verification }),
      }]);
      assert.deepEqual(run.read(), checkpoint);
      assert.deepEqual(readdirSync(checkpoints), generations);
      assert.deepEqual(readdirSync(target, { recursive: true }).sort(), targetFiles);
      assert.deepEqual(readFileSync(registryFile), readFileSync(join(distribution, registry)));
    }
  });

  await t.test('AC07–08 · exemplo por atribuição abre run v2 e a simulação empacotada usa o envelope v2', () => {
    const assignmentRun = 'demo-atribuicao';
    const assignmentPlan = join(scratch, 'assignment-plan.json');
    const assignmentQuery = join(scratch, 'assignment-query.json');
    const example = read(assignmentRegistry);
    assert.equal(example.version, 1);
    assert.deepEqual(Object.keys(example.preferByAssignment), ['review-requirements']);
    copyFileSync(join(distribution, assignmentRegistry), registryFile);
    put(assignmentPlan, { ...plan, runId: assignmentRun });
    put(assignmentQuery, { ...consultation, assignment: 'review-requirements' });
    assert.equal(success('begin', target, assignmentRun, assignmentPlan).status, 'READY');
    const assignmentState = openRun(target, assignmentRun);
    const opened = assignmentState.read();
    const { routing } = opened.value;
    assert.equal(routing.version, 2, 'o exemplo distribuído deve abrir run com snapshot v2');
    assert.deepEqual(routing.assignmentPreferences, { 'review-requirements': 'destino-ficticio-revisao' });

    const provider = {
      provider: destination.provider, status: 'available', enabled: 'Enabled',
      defaultMode: destination.mode, modes: [destination.mode],
    };
    const models = example.targets.map(entry => ({ id: entry.model, thinkingOptionIds: [entry.effort] }));
    writeFileSync(join(distribution, adapter), `export class Paseo {
      listProviders() { return ${JSON.stringify([provider])}; }
      listModels(provider) {
        if (provider !== ${JSON.stringify(destination.provider)}) throw Error('Unexpected provider');
        return ${JSON.stringify(models)};
      }
    }`);
    const checkpoints = join(target, '.factory', 'runs', assignmentRun, 'checkpoints');
    const generations = readdirSync(checkpoints);
    const targetFiles = readdirSync(target, { recursive: true }).sort();
    const position = outcome => ['demand', 'personalAssignment', 'personalProject', 'personalGlobal', 'defaults']
      .map(origin => ({ origin, outcome: origin === 'personalAssignment' ? outcome : 'absent' }));
    for (const [file, selected, outcome] of [
      [assignmentQuery, 'destino-ficticio-revisao', 'applied'],
      [join(distribution, query), destination.id, 'absent'],
    ]) {
      const child = cli('routing', 'simulate', target, assignmentRun, file);
      assert.deepEqual([child.status, child.stderr], [0, '']);
      const result = JSON.parse(child.stdout);
      assert.deepEqual(Object.keys(result).sort(), ['action', 'decision', 'error', 'queries', 'status', 'version']);
      assert.deepEqual([result.version, result.action, result.status, result.error], [2, 'simulate', 'ok', null],
        'sob snapshot v2 válido o diagnóstico simulado usa o envelope version: 2');
      assert.deepEqual(result.queries, { providers: 1, models: 1 });
      assert.equal(result.decision.selected, selected);
      assert.equal(result.decision.observed, null);
      assert.deepEqual(result.decision.preferences, position(outcome));
      for (const secret of ['revisor-ficticio', profile, JSON.stringify(profile).slice(1, -1)]) {
        assert.equal(child.stdout.includes(secret), false, 'o diagnóstico não expõe alias nem caminho privado');
      }
      assert.deepEqual(assignmentState.read(), opened);
      assert.deepEqual(readdirSync(checkpoints), generations);
      assert.deepEqual(readdirSync(target, { recursive: true }).sort(), targetFiles);
      assert.deepEqual(readFileSync(registryFile), readFileSync(join(distribution, assignmentRegistry)));
    }
  });
});

const core = new URL('../core/', import.meta.url);
for (const module of readdirSync(core).filter(name => name.endsWith('.mjs')).sort()) {
  test('AC07–10 · importação independente de ' + module, () => {
    const href = new URL(module, core).href;
    const result = spawnSync(process.execPath, ['--input-type=module', '--eval', 'await import(' + JSON.stringify(href) + ')'],
      { encoding: 'utf8', timeout: 3000 });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, 0, result.stderr.trim());
  });
}
