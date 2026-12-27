import assert from 'node:assert/strict';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { digest, sha } from '../core/factory-config.mjs';
import { mapImpact } from '../core/impact.mjs';
import { compareImpact, prepareImpact, verifyImpact } from '../core/impact-coverage.mjs';
import { queryMemory, rebuildMemory } from '../core/memory.mjs';
import { makeReference, projectId, readSourceFile, verifyReference } from '../core/references.mjs';

const goal = 'Adicionar classificação ao cadastro de clientes';
const api = 'api.mjs';
const form = 'form.mjs';
const scope = { files: [], directories: ['.'] };
const write = (root, path, data) => fs.writeFileSync(join(root, path), data);

function project(t, contents = {}) {
  const root = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), 'regressoes-')));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const [path, data] of Object.entries(contents)) write(root, path, data);
  return root;
}

function reference(root, path, kind, subject, anchor, endLine = 1) {
  return makeReference(readSourceFile(root, path, [path]), {
    kind, subject, anchor, startLine: 1, endLine
  });
}

test('Homônimos em múltiplos declaradores impedem confirmar um provedor único', t => {
  const root = project(t, {
    [api]: 'export const Cliente = {};\n',
    [form]: "import { Cliente } from './api.mjs';\n"
  });
  const request = { version: 1, goal, scope, seeds: [{ symbol: 'Cliente' }] };
  const unique = mapImpact(root, request);
  assert.equal(unique.partial, false);
  assert.deepEqual(unique.impacts.map(i => [i.component, i.via, i.certainty]), [[form, api, 'confirmed']]);

  write(root, 'lista.mjs', "import { Cliente } from './outro.mjs';\n");
  for (const kind of ['const', 'let', 'var']) {
    write(root, 'outro.mjs', 'export ' + kind + ' auxiliar = 0, Cliente = {};\n');
    const result = mapImpact(root, request);
    assert.equal(result.partial, true, kind);
    assert.ok(result.gaps.some(g => g.reason && g.action), kind);
    assert.ok(!result.impacts.some(i => i.certainty === 'confirmed'), kind);
  }
});

function inventory(root) {
  const files = Object.fromEntries(fs.readdirSync(root).sort().map(path =>
    [path, sha(fs.readFileSync(join(root, path)))]));
  return { files, digest: digest(files) };
}

// Uma única fatia em shared. A decisão vincula a obrigação que não exige edição.
function freeze(root, { sources, tests, criterion, decision, contracts = [], manual = [], behaviors = [] }) {
  const { component, question, answer } = decision;
  const path = 'decisao.md';
  write(root, path, question + '\n' + answer);
  const ref = reference(root, path, 'decision', component, question, 2);
  const slice = { id: 'cadastro', criteria: [1], sources, tests,
    reads: sources.includes(api) ? [] : [api], resources: [], dependsOn: [] };
  const demand = { goal, criteria: [criterion], risk: 'low', delivery: 'local',
    questions: [question], decisions: [{ question, answer }] };
  const proposedPlan = {
    runId: 'cadastro', routing: { version: 2, dataClass: 'synthetic', kind: 'drill' },
    demand, slices: [slice]
  };
  const declarations = [...contracts, ...manual].filter(entry => entry.ref);
  const { impact } = prepareImpact(root, {
    version: 1, goal, seeds: [{ path: api }], proposedPlan,
    scope: { ...scope, files: [path, ...declarations.map(entry => entry.ref.path)] },
    writes: [...sources, ...tests], contracts, manual, tests: behaviors,
    coverage: [...behaviors.map(b => ({ component: b.component, slice: slice.id, test: b.path })),
      { component, ref, question },
      ...(decision.also ?? []).map(subject => ({ component: subject, ref: { ...ref, subject }, question }))]
  });
  assert.ok(impact);
  const plan = { ...proposedPlan, impact };
  const baseline = inventory(root);
  assert.equal(verifyImpact(root, plan, baseline), true);
  return {
    root, baseline, runId: plan.runId, phase: 'review', mode: 'shared', routing: { version: 3, plan },
    alignment: { ...demand, questions: [], status: 'READY', route: 'short' },
    slices: plan.slices, sources, tests, delivery: null, documents: [], trees: [], waves: [], jobs: []
  };
}

function candidate(base) {
  const current = inventory(base.root);
  const files = Object.keys(current.files).filter(path => current.files[path] !== base.baseline.files[path]);
  return { ...base, current, files };
}

function item(report, component) {
  const matches = report.items.filter(i => i.component === component);
  assert.equal(matches.length, 1, component);
  assert.ok(matches[0].evidence && matches[0].action);
  return matches[0];
}

test('Comparação mantém o consumidor anterior e identifica o novo em contrato editado', t => {
  const path = 'cliente.json';
  const contract = { id: 'Cliente', provider: api, consumers: ['relatorio'] };
  const root = project(t, { [api]: 'export const Cliente = { id: 1 };\n', [path]: JSON.stringify(contract) });
  const ref = reference(root, path, 'contract', contract.id, contract.id);
  const base = freeze(root, {
    sources: [api, path], tests: ['api.test.mjs'], criterion: 'API preserva clientes antigos',
    contracts: [{ ...contract, ref }],
    decision: { component: 'relatorio', question: 'Relatório permanece compatível?',
      answer: 'Sim, só usa o identificador preservado.' }
  });
  write(root, api, 'export const Cliente = { id: 1, classe: null };\n');
  const first = candidate(base);
  const valid = item(compareImpact(first, first.current), 'relatorio');
  assert.equal(valid.status, 'justified');
  assert.equal(valid.origin.sha256, ref.sha256);

  const edited = JSON.stringify({ ...contract, consumers: ['outro'] });
  write(root, path, edited);
  const state = candidate(base);
  const report = compareImpact(state, state.current);
  assert.equal(report.partial, true);
  const previous = item(report, 'relatorio');
  assert.equal(previous.status, 'unknown');
  assert.deepEqual(previous.origin, { component: 'relatorio', via: api, relation: 'contract',
    path, startLine: 1, endLine: 1, sha256: ref.sha256 });
  const added = item(report, 'outro');
  assert.equal(added.status, 'unknown');
  assert.equal(added.origin, undefined);
  assert.equal(added.ref?.path, path);
  assert.equal(added.ref.sha256, state.current.files[path]);
  assert.equal(verifyReference(readSourceFile(root, path, [path]), added.ref), edited);
});

test('Vínculo manual editado preserva a origem e alcança o importador do novo consumidor', t => {
  const path = 'vinculo.json';
  const link = { consumer: form, provider: api };
  const root = project(t, {
    [api]: 'export const Cliente = {};',
    [form]: 'export const form = 1;',
    [path]: JSON.stringify(link),
    'novo.mjs': 'export const novo = 2;',
    'uso.mjs': "import './novo.mjs';"
  });
  const ref = reference(root, path, 'architecture', 'Cliente', form);
  const base = freeze(root, {
    sources: [path], tests: ['vinculo.test.mjs'], criterion: 'Preservar o cadastro no formulário',
    manual: [{ ...link, ref }],
    decision: { component: form, question: 'O formulário permanece compatível?',
      answer: 'Sim, o identificador foi preservado.' }
  });
  function compare(text) {
    write(root, path, text);
    const state = candidate(base);
    const report = compareImpact(state, state.current);
    assert.deepEqual(report.delta, [path]);
    assert.equal(report.partial, true);
    assert.equal(item(report, path).status, 'unknown');
    const previous = item(report, form);
    assert.equal(previous.status, 'unknown');
    assert.deepEqual(previous.origin, { component: form, via: api, relation: 'manual',
      path, startLine: 1, endLine: 1, sha256: ref.sha256 });
    return report;
  }

  const ambiguous = compare('{"consumer":"form.mjs","consumer":"novo.mjs","provider":"api.mjs"}');
  assert.deepEqual(ambiguous.items.map(i => i.component).sort(), [form, path]);

  const edited = JSON.stringify({ ...link, consumer: 'novo.mjs' }, null, 2);
  const report = compare(edited);
  assert.deepEqual(report.items.map(i => i.component).sort(), [form, 'novo.mjs', 'uso.mjs', path]);
  const added = item(report, 'novo.mjs');
  assert.equal(added.status, 'unknown');
  assert.equal(added.origin, undefined);
  assert.equal(added.ref?.path, path);
  assert.equal(added.ref.sha256, sha(Buffer.from(edited)));
  assert.equal(verifyReference(readSourceFile(root, path, [path]), added.ref), edited);
  assert.equal(item(report, 'uso.mjs').status, 'uncovered');
});

// Projeção da prova consumida por compareImpact. As duas fases e a onda
// usam os mesmos bytes de testes, com revisões capturadas nas respectivas etapas.
function integrated(state, red) {
  const sliceId = state.slices[0].id;
  const tests = Object.fromEntries(state.tests.map(path => {
    assert.equal(red.files[path], state.current.files[path]);
    return [path, red.files[path]];
  }));
  const before = { revision: red.digest, tests };
  const after = { revision: state.current.digest, tests };
  const acceptance = { reviewer: 'revisor', reason: 'Falha na exibição da classe' };
  return {
    ...state,
    jobs: [
      { phase: 'RED', sliceId, valid: true, proof: before, acceptance },
      { phase: 'GREEN', sliceId, valid: true, proof: after }
    ],
    waves: [{ integrated: true, proof: after }]
  };
}

test('Cobertura exige prova específica do comportamento esperado do consumidor', t => {
  const exporter = 'export.mjs';
  const known = 'form.test.mjs';
  const incidental = 'export.test.mjs';
  const expected = 'Exibir classe do cliente no formulário';
  const imports = "import { Cliente } from './api.mjs';\n";
  const checks = "const check = process.getBuiltinModule('node:test');\n" +
    "const assert = process.getBuiltinModule('node:assert/strict');\n";
  const root = project(t, {
    [api]: 'export const Cliente = { id: 1, classe: "A" };\n',
    [form]: imports + 'export const mostrar = () => String(Cliente.id);\n',
    [exporter]: imports + 'export const exportar = () => String(Cliente.id);\n',
    [known]: "import { mostrar } from './form.mjs';\n" + checks +
      "check('" + expected + "', () => assert.equal(mostrar(), 'A'));\n"
  });
  const ref = reference(root, known, 'test', form, expected, 4);
  const base = freeze(root, {
    sources: [form, exporter], tests: [known, incidental], criterion: expected,
    behaviors: [
      { component: form, path: known, expected, ref },
      { component: exporter, path: incidental, expected: 'Exportar a classe do cliente' }
    ],
    decision: { component: known, question: 'Manter a verificação existente do formulário?',
      answer: 'Sim, o teste já exige a classe do cliente.' }
  });

  // A falha de mostrar() pertence ao teste conhecido. O outro arquivo importa
  // o exportador mas sua única asserção verifica o identificador na API.
  write(root, incidental, "import './export.mjs';\n" + imports + checks +
    "check('Preservar identificador', () => assert.equal(Cliente.id, 1));\n");
  const red = inventory(root);
  write(root, form, imports + 'export const mostrar = () => Cliente.classe;\n');
  write(root, exporter, imports + 'export const exportar = () => JSON.stringify({ id: Cliente.id });\n');
  const snapshot = candidate(base);
  const unproven = item(compareImpact(snapshot, snapshot.current), form);
  assert.ok(['uncovered', 'unknown'].includes(unproven.status));
  const state = integrated(snapshot, red);
  const report = compareImpact(state, state.current);
  assert.equal(report.revision, state.waves[0].proof.revision);
  assert.ok(report.delta.includes(form) && report.delta.includes(exporter) && report.delta.includes(incidental));
  assert.equal(item(report, form).status, 'covered');
  const pending = item(report, exporter);
  assert.ok(['uncovered', 'unknown'].includes(pending.status), pending.status);
});

test('O teto agregado de leitura vale também para fontes que se tornaram inválidas', t => {
  const root = project(t);
  const subject = 'Cliente';
  const entries = Array.from({ length: 17 }, (_, i) => {
    const path = 'fonte-' + i + '.json';
    const row = { id: 'F' + i, category: 'fact', key: 'campo' + i, scope: 'cliente',
      value: 'Campo opcional', validWhen: 'current' };
    write(root, path, JSON.stringify(row));
    return { ...row, ref: reference(root, path, 'test', subject, row.id) };
  });
  const projectKey = projectId(root);
  const manifest = { version: 1, project: projectKey, purpose: 'Conferir cadastro', entries, decisions: [] };
  const confirmation = action => ({ version: 1, action, project: projectKey, manifestHash: digest(manifest) });
  const query = () => queryMemory(root, { version: 1, manifest, subject }, confirmation('memory query'));
  assert.deepEqual(rebuildMemory(root, manifest, confirmation('memory rebuild')), { count: 17 });

  const mib = 1024 * 1024;
  const invalid = Buffer.alloc(mib, 0xff);
  const identity = stat => String(stat.dev) + '/' + String(stat.ino);
  const bytes = new Map();
  for (const { ref } of entries) {
    bytes.set(identity(fs.statSync(join(root, ref.path), { bigint: true })), 0);
  }
  // Contar retornos reais, inclusive leituras parciais, sem cobrar o índice.
  const read = fs.readSync;
  let result;
  try {
    fs.readSync = (fd, ...args) => {
      const count = read(fd, ...args);
      const id = identity(fs.fstatSync(fd, { bigint: true }));
      if (bytes.has(id)) bytes.set(id, bytes.get(id) + count);
      return count;
    };
    assert.ok(query().items.length > 0);
    assert.equal(bytes.size, entries.length);
    for (const { ref } of entries) {
      const stat = fs.statSync(join(root, ref.path), { bigint: true });
      const id = identity(stat);
      assert.equal(bytes.get(id), Number(stat.size));
      bytes.set(id, 0);
      write(root, ref.path, invalid);
    }
    result = query();
  } finally {
    fs.readSync = read;
  }
  const total = [...bytes.values()].reduce((sum, count) => sum + count, 0);
  assert.ok(total <= 16 * mib, 'Bytes lidos das fontes inválidas: ' + total);
  assert.ok([...bytes.values()].every(count => count <= mib));
  assert.deepEqual(result.items, []);
  assert.ok(result.truncated && result.warnings.includes('MEMORY_LIMIT') ||
    result.warnings.includes('MEMORY_STALE') && result.suspended.length === entries.length);
});

test('Literal decimal terminado em ponto não oculta um declarador homônimo', t => {
  const root = project(t, {
    [api]: 'export const Cliente = {};\n',
    [form]: "import { Cliente } from './api.mjs';\n",
    'outro.mjs': 'export const auxiliar = 0., Cliente = {};\n',
    'lista.mjs': "import { Cliente } from './outro.mjs';\n"
  });
  const result = mapImpact(root, { version: 1, goal, scope, seeds: [{ symbol: 'Cliente' }] });
  assert.equal(result.partial, true);
  assert.ok(result.gaps.some(g => g.reason && g.action));
  assert.ok(!result.impacts.some(i => i.certainty === 'confirmed'));
});

function compareKnownTests(t, { shared }) {
  const exporter = 'export.mjs';
  const known = 'form.test.mjs';
  const other = shared ? known : 'export.test.mjs';
  const expected = 'Preservar a classe do cliente';
  const imports = "import { Cliente } from './api.mjs';\n";
  const importExporter = "import { exportar } from './export.mjs';\n";
  const checks = "const check = process.getBuiltinModule('node:test');\n" +
    "const assert = process.getBuiltinModule('node:assert/strict');\n";
  const root = project(t, {
    [api]: 'export const Cliente = { id: 1, classe: "A" };\n',
    [form]: imports + 'export const mostrar = () => String(Cliente.id);\n',
    [exporter]: imports + 'export const exportar = () => String(Cliente.id);\n',
    [known]: (shared ? importExporter : '') + "import { mostrar } from './form.mjs';\n" + checks +
      "check('" + expected + "', () => assert.equal(mostrar(), 'A'));\n"
  });
  if (!shared) {
    write(root, other, importExporter + imports + checks + '// ' + expected + '\n' +
      "check('Preservar identificador', () => assert.equal(Cliente.id, 1));\n");
  }
  const ref = reference(root, known, 'test', form, expected, shared ? 5 : 4);
  const exportRef = shared ? { ...ref, subject: exporter } :
    reference(root, other, 'test', exporter, expected, 6);
  const tests = shared ? [known] : [known, other];
  const base = freeze(root, {
    sources: [form, exporter], tests, criterion: expected,
    behaviors: [
      { component: form, path: known, expected, ref },
      { component: exporter, path: other, expected, ref: exportRef }
    ],
    decision: { component: known, also: tests.slice(1), question: 'Manter os testes existentes?',
      answer: 'Sim, as verificações existentes continuam válidas.' }
  });

  // Só mostrar() é exercitado pela asserção que passa após a mudança.
  const red = inventory(root);
  write(root, form, imports + 'export const mostrar = () => Cliente.classe;\n');
  write(root, exporter, imports + 'export const exportar = () => JSON.stringify({ id: Cliente.id });\n');
  const state = integrated(candidate(base), red);
  const report = compareImpact(state, state.current);
  assert.equal(report.revision, state.waves[0].proof.revision);
  assert.ok(report.delta.includes(form) && report.delta.includes(exporter));
  assert.equal(item(report, form).status, 'covered');
  return item(report, exporter);
}

test('Comentário com a expectativa e import nominal não provam o comportamento do consumidor', t => {
  const pending = compareKnownTests(t, { shared: false });
  assert.ok(['uncovered', 'unknown'].includes(pending.status), pending.status);
});

test('Prova compartilhada não concede cobertura a um segundo consumidor sem asserção', t => {
  const pending = compareKnownTests(t, { shared: true });
  assert.ok(['uncovered', 'unknown'].includes(pending.status), pending.status);
});

test('Ponto decimal não oculta o provedor da declaração seguinte sem ponto e vírgula', t => {
  const root = project(t, {
    [api]: 'export const Cliente = {};\n',
    [form]: "import { Cliente } from './api.mjs';\n",
    'outro.mjs': 'const objeto1 = { import: () => 1..toString() }\nobjeto1.\nimport()\n'
  });
  const request = { version: 1, goal, scope, seeds: [{ symbol: 'Cliente' }] };
  // O ponto após o identificador pertence ao acesso, mesmo com a quebra de linha.
  const unique = mapImpact(root, request);
  assert.equal(unique.partial, false);
  assert.deepEqual(unique.gaps, []);
  assert.deepEqual(unique.impacts.map(i => [i.component, i.via, i.certainty]), [[form, api, 'confirmed']]);

  write(root, 'lista.mjs', "import { Cliente } from './outro.mjs';\n");
  for (const [value, declaration] of [
    ['0.;', 'const Cliente = {}'],
    ['0.', 'const Cliente = {}'],
    ['42.', 'let Cliente = {}'],
    ['1_000.', 'class Cliente {}'],
    ['1.e+3', 'const Cliente = {}'],
    ['1..toString()', 'const Cliente = {}']
  ]) {
    write(root, 'outro.mjs', 'export const auxiliar = ' + value + '\n' + declaration + '\nexport { Cliente }\n');
    const result = mapImpact(root, request);
    assert.equal(result.partial, true, value);
    assert.ok(result.gaps.some(g => g.component === 'Cliente' && g.reason && g.action), value);
    assert.ok(!result.impacts.some(i => i.certainty === 'confirmed'), value);
  }

  // Sem homônimo, o decimal também deve permitir confirmar a definição local.
  write(root, 'outro.mjs', 'export const auxiliar = 0.\nconst Cliente = {}\nexport { Cliente }\n');
  write(root, api, 'export { Cliente } from "./outro.mjs";\n');
  const local = mapImpact(root, request);
  assert.equal(local.partial, false);
  assert.ok(local.impacts.some(i => i.component === 'lista.mjs' && i.via === 'outro.mjs' &&
    i.certainty === 'confirmed'));
});

test('Declaração var em bloco não permite confirmar provedor homônimo como único', t => {
  const root = project(t, {
    [api]: 'export const Cliente = {};',
    [form]: "import { Cliente } from './api.mjs';",
    'lista.mjs': "import { Cliente } from './outro.mjs';"
  });
  const request = { version: 1, goal, scope, seeds: [{ symbol: 'Cliente' }] };
  for (const declaration of ['var Cliente = {}', 'var auxiliar = 0, Cliente = {}']) {
    write(root, 'outro.mjs', 'if (true) { ' + declaration + '; } export { Cliente };');
    const result = mapImpact(root, request);
    assert.equal(result.partial, true, declaration);
    assert.ok(result.gaps.some(g => g.reason && g.action));
    assert.ok(!result.impacts.some(i => i.certainty === 'confirmed'));
  }
});

test('Divisão após propriedade não oculta homônimo em outro declarador', t => {
  const root = project(t, {
    [api]: 'export const Cliente = {};',
    [form]: "import { Cliente } from './api.mjs';",
    'lista.mjs': "import { Cliente } from './outro.mjs';"
  });
  const request = { version: 1, goal, scope, seeds: [{ symbol: 'Cliente' }] };
  for (const property of ['default', 'return', 'export', 'of']) {
    write(root, 'outro.mjs', 'const cfg = {' + property + ': 8}; export const taxa = cfg.' +
      property + ' / 2, Cliente = 6 / 2;');
    const result = mapImpact(root, request);
    assert.equal(result.partial, true, property);
    assert.ok(result.gaps.some(g => g.reason && g.action));
    assert.ok(!result.impacts.some(i => i.certainty === 'confirmed'));
  }
});

test('Divisão por identificador contextual não permite confirmar provedor ambíguo', t => {
  const root = project(t, {
    [api]: 'export const Cliente = {};',
    [form]: "import { Cliente } from './api.mjs';",
    'lista.mjs': "import { Cliente } from './outro.mjs';",
    'outro.mjs': 'const of = 8; export const taxa = of / 2, Cliente = 6 / 2;'
  });
  const request = { version: 1, goal, scope, seeds: [{ symbol: 'Cliente' }] };
  const result = mapImpact(root, request);
  assert.ok(result.partial && result.gaps.some(g => g.reason && g.action));
  assert.ok(!result.impacts.some(i => i.certainty === 'confirmed'));
});

test('Uma propriedade privada seguida de divisão não oculta um segundo provedor', t => {
  const root = project(t, {
    [api]: 'export const Cliente = {};',
    [form]: "import { Cliente } from './api.mjs';"
  });
  const request = { version: 1, goal, scope, seeds: [{ symbol: 'Cliente' }] };
  for (const key of ['default', 'return', 'export']) {
    write(root, 'outro.mjs', 'class C { #' + key + ' = 8; taxa = this.#' + key +
      ' / 2; } export const Cliente = { id: 6 / 2 };');
    const result = mapImpact(root, request);
    assert.ok(result.partial && result.gaps.length, key);
    assert.ok(!result.impacts.some(i => i.certainty === 'confirmed'));
  }
});

test('Vírgula de expressão após fim de declaração não transforma uso em definição', t => {
  const root = project(t, { [form]: "import './api.mjs';" });
  const request = { version: 1, goal, scope, seeds: [{ symbol: 'Math' }] };
  for (const statement of ['export const taxa = 8,\n Math = {};', 'export const taxa = 8\n, Math = {};']) {
    write(root, api, statement);
    const result = mapImpact(root, request);
    assert.equal(result.partial, false);
    assert.deepEqual(result.impacts.map(i => i.via), [api]);
  }
  for (const separator of ['\n', '/* fim\r\nde linha */', '\u2028', '\u2029']) {
    write(root, api, 'export const taxa = 8' + separator + 'Math.trunc(taxa), Math.round(taxa);');
    const result = mapImpact(root, request);
    assert.ok(result.partial && result.gaps.length);
    assert.ok(!result.impacts.some(i => i.certainty === 'confirmed'));
  }
});

test('Uma declaração sem inicializador não inclui a expressão da linha seguinte', t => {
  const root = project(t, { [form]: "import './api.mjs';" });
  const request = { version: 1, goal, scope, seeds: [{ symbol: 'Math' }] };
  for (const kind of ['let', 'var']) {
    for (const list of ['taxa,\n Math', 'taxa\n, Math', 'taxa\n = 8, Math']) {
      write(root, api, 'export ' + kind + ' ' + list + ';');
      assert.deepEqual(mapImpact(root, request).impacts.map(i => i.via), [api]);
    }
    for (const expression of ['(taxa = 8)', '[taxa]', '+taxa']) {
      write(root, api, 'export ' + kind + ' taxa\n' + expression + ', Math.round(taxa);');
      const result = mapImpact(root, request);
      assert.ok(result.partial && result.gaps.length, expression);
      assert.ok(!result.impacts.some(i => i.certainty === 'confirmed'));
    }
  }
});

test('Expressão regular depois de import ou declaração sem inicializador não declara símbolos', t => {
  const root = project(t, { [form]: "import './api.mjs';", 'base.mjs': '' });
  const request = { version: 1, goal, scope, seeds: [{ symbol: 'Cliente' }] };
  for (const statement of [
    "import './base.mjs'", "import {} from './base.mjs'", "export * from './base.mjs'",
    'export let taxa', 'var taxa, outro'
  ]) {
    for (const end of [';', '', ' /* fim */']) {
      write(root, api, statement + end + "\n/const Cliente/.test('x');");
      const result = mapImpact(root, request);
      assert.ok(result.partial && result.gaps.length, statement + end);
      assert.ok(!result.impacts.some(i => i.certainty === 'confirmed'));
    }
  }
});

test('Expressão regular depois de uma instrução não cria provedor nem dependência', t => {
  const root = project(t, { [form]: "import './api.mjs';" });
  const request = { version: 1, goal, scope, seeds: [{ symbol: 'Cliente' }] };
  for (const end of [';\n', '\n', ' /* fim\n */']) {
    write(root, api, 'debugger' + end + "/const Cliente/.test('x');");
    const missing = mapImpact(root, request);
    assert.ok(missing.partial && missing.gaps.length);
    assert.ok(!missing.impacts.some(i => i.certainty === 'confirmed'));
    for (const statement of ['break', 'continue', 'break loop', 'continue loop']) {
      write(root, api, 'loop: while (false) { ' + statement + end +
        "/import(x)/.test('x'); } export const Cliente = 1;");
      const result = mapImpact(root, request);
      assert.equal(result.partial, false, statement);
      assert.deepEqual(result.impacts.map(i => i.via), [api]);
    }
  }
  for (const property of ['debugger', 'break', 'continue']) {
    write(root, api, 'const cfg = {' + property + ': 8}; export const a = cfg.' +
      property + '\n / 2, Cliente = 6 / 2;');
    assert.deepEqual(mapImpact(root, request).impacts.map(i => i.via), [api]);
  }
});

test('Declarações aninhadas não expõem símbolos do corpo de uma regex ao módulo', t => {
  const root = project(t, { [form]: "import './api.mjs';" });
  const request = { version: 1, goal, scope, seeds: [{ symbol: 'Cliente' }] };
  for (const binding of ['let m', 'var m', 'let a = 1, m', 'var a, m']) {
    write(root, api, 'function ler(s) { ' + binding + '\n/} class Cliente { campo/.test(s) }');
    const missing = mapImpact(root, request);
    assert.ok(missing.partial && !missing.impacts.some(i => i.certainty === 'confirmed'), binding);
  }
  write(root, api, 'function ler() { let Cliente = 6, m = Cliente\n/ 2; } export const Cliente = 1;');
  const real = mapImpact(root, request);
  assert.equal(real.partial, false);
  assert.deepEqual(real.impacts.map(i => i.via), [api]);
});

test('Início de operando distingue regex de divisão após atualização', t => {
  const root = project(t, { [form]: "import './api.mjs';" });
  const request = { version: 1, goal, scope, seeds: [{ symbol: 'Cliente' }] };
  for (const code of ['const n = ++/class Cliente/.lastIndex;', 'const n = --/class Cliente/.lastIndex;',
    'class Filtro extends /class Cliente/.constructor {}', 'class Filtro extends class Cliente {} {}',
    'class Filtro extends function Cliente() {} {}']) {
    write(root, api, code);
    const result = mapImpact(root, request);
    assert.ok(result.partial && !result.impacts.some(i => i.certainty === 'confirmed'), code);
  }
  for (const op of ['++', '--']) {
    write(root, api, 'let i = 8; export const taxa = i' + op + '\n / 2, Cliente = 6 / 2;');
    assert.deepEqual(mapImpact(root, request).impacts.map(i => i.via), [api]);
  }
});

test('Expressão após atualização pós-fixada não prolonga a lista de declarações', t => {
  const root = project(t, { [form]: "import './api.mjs';" });
  const request = { version: 1, goal, scope, seeds: [{ symbol: 'Math' }] };
  for (const op of ['++', '--']) {
    for (const expression of ['(0)', '[0]']) {
      write(root, api, 'let i = 0; export const taxa = i' + op + '\n' + expression + ', Math.round(i);');
      const result = mapImpact(root, request);
      assert.ok(result.partial && !result.impacts.some(i => i.certainty === 'confirmed'), op + expression);
    }
    write(root, api, 'let i = 0; export const taxa = i' + op + '\n, Math = {};');
    assert.deepEqual(mapImpact(root, request).impacts.map(i => i.via), [api]);
  }
});

test('Operando de new não declara classe, função ou texto de regex no módulo', t => {
  const root = project(t, { [form]: "import './api.mjs';" });
  const request = { version: 1, goal, scope, seeds: [{ symbol: 'Cliente' }] };
  for (const operand of ['class Cliente {}', 'function Cliente() {}', '/const Cliente = 1/.constructor()']) {
    write(root, api, 'const instancia = new\n' + operand + ';');
    const result = mapImpact(root, request);
    assert.ok(result.partial && !result.impacts.some(i => i.certainty === 'confirmed'), operand);
  }
  write(root, api, 'const cfg = {new: 8}; const n = cfg.new / 2; export class Cliente {}');
  assert.deepEqual(mapImpact(root, request).impacts.map(i => i.via), [api]);
});

test('Corpo de seta encerra a lista antes de uma nova expressão, mas admite outro declarador', t => {
  const root = project(t, { [form]: "import './api.mjs';" });
  const request = { version: 1, goal, scope, seeds: [{ symbol: 'Math' }] };
  for (const kind of ['let', 'var']) {
    for (const expression of ['(0)', '[1].forEach(f)', '+1']) {
      write(root, api, kind + ' f = () => { if (true) {} }\n' + expression + ', Math;');
      const result = mapImpact(root, request);
      assert.ok(result.partial && !result.impacts.some(i => i.certainty === 'confirmed'), expression);
    }
    for (const init of ['() => {}\n, Math', 'function () {}\n(0), Math', '({})\n[0], Math']) {
      write(root, api, kind + ' f = ' + init + ';');
      assert.deepEqual(mapImpact(root, request).impacts.map(i => i.via), [api]);
    }
  }
});

test('Declaração possível após do…while impede provar um fornecedor único', t => {
  const root = project(t, {
    [api]: 'export class Cliente {}',
    [form]: "import { Cliente } from './api.mjs';",
    'lista.mjs': "import './outro.mjs';"
  });
  const request = { version: 1, goal, scope, seeds: [{ symbol: 'Cliente' }] };
  for (const declaration of ['class Cliente {}', 'function Cliente() {}',
    'function* Cliente() {}', 'async function Cliente() {}']) {
    write(root, 'outro.mjs', 'do {} while (false) ' + declaration + ' export { Cliente };');
    const result = mapImpact(root, request);
    assert.ok(result.partial && result.gaps.some(g => g.component === 'Cliente'), declaration);
    assert.ok(!result.impacts.some(i => i.certainty === 'confirmed'), declaration);
    write(root, 'outro.mjs', 'const local =\n' + declaration + ';');
    const unique = mapImpact(root, request);
    assert.equal(unique.partial, false, declaration);
    assert.deepEqual(unique.impacts.map(i => [i.component, i.via]), [[form, api]]);
  }
});
