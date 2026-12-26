import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeReference, projectId, readSourceFile } from '../core/references.mjs';

const moduleURL = new URL('../core/impact-coverage.mjs', import.meta.url);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const digest = value => sha(JSON.stringify(value, (_, item) =>
  item && typeof item === 'object' && !Array.isArray(item)
    ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]]))
    : item));

const api = 'api.mjs';
const form = 'form.mjs';
const exporter = 'export.mjs';
const goal = 'Adicionar classificação ao cadastro de clientes';
const decisions = [
  { question: 'Preservar clientes antigos?', answer: 'Sim' },
  { question: 'Classificação obrigatória?', answer: 'Não' }
];
const files = {
  [api]: 'export const Cliente = {};\n',
  [form]: "import { Cliente } from './api.mjs';\nexport const mostrar = () => Cliente;\n"
};

function project(t, contents = files) {
  const root = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), 'cobertura-')));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const [file, text] of Object.entries(contents)) fs.writeFileSync(join(root, file), text);
  return root;
}

function inventory(root) {
  const files = Object.fromEntries(fs.readdirSync(root).sort().map(path =>
    [path, sha(fs.readFileSync(join(root, path)))]));
  return snapshot(files);
}

function snapshot(files) {
  return { files, digest: digest(files) };
}

function request() {
  return {
    version: 1, goal, seeds: [{ path: api }], scope: { files: [], directories: ['.'] },
    writes: [api, 'api.test.mjs', form, 'form.test.mjs'],
    tests: [{ component: form, path: 'form.test.mjs', expected: 'Aceitar cliente sem classificação' }],
    coverage: [{ component: form, slice: 'formulario' }],
    proposedPlan: {
      runId: 'cadastro', routing: { version: 2, dataClass: 'synthetic', kind: 'drill' },
      demand: {
        goal, criteria: ['API preserva clientes antigos', 'Formulário aceita classificação opcional'],
        risk: 'low', delivery: 'local', questions: decisions.map(d => d.question),
        decisions: structuredClone(decisions)
      },
      slices: [
        { id: 'api', criteria: [1], sources: [api], tests: ['api.test.mjs'],
          reads: [], resources: [], dependsOn: [] },
        { id: 'formulario', criteria: [2], sources: [form], tests: ['form.test.mjs'],
          reads: [api], resources: [], dependsOn: ['api'] }
      ]
    }
  };
}

function alignment(plan) {
  return { ...structuredClone(plan.demand), questions: [], status: 'READY', route: 'short' };
}

function stale(operation) {
  assert.throws(operation, { name: 'Error', message: 'IMPACT_STALE' });
}

function bind(ops, root, input) {
  const copy = structuredClone(input);
  const result = ops.prepareImpact(root, input);
  assert.deepEqual(input, copy);
  assert.ok(result.impact);
  const plan = { ...input.proposedPlan, impact: result.impact };
  assert.equal(ops.verifyImpact(root, plan, inventory(root)), true);
  return plan;
}

function receipt(ops, root) {
  const input = request();
  const { proposedPlan, ...base } = input;
  const map = ops.prepareImpact(root, base);
  assert.equal(Object.hasOwn(map, 'impact'), false);
  assert.equal(ops.verifyImpact(root, proposedPlan), true);
  assert.equal(ops.verifyImpactDecisions(proposedPlan, { status: 'PENDING' }), true);

  input.capacity = 2;
  input.changes = [{ ...proposedPlan.slices[1], component: form, dependsOn: [] }];
  const plan = bind(ops, root, input);
  assert.deepEqual(plan.impact, {
    version: 1, project: projectId(root), request: base, files: map.files,
    scopeDigest: digest({ scope: base.scope, files: map.files }),
    relationsDigest: digest({ edges: map.edges, gaps: map.gaps }),
    origins: [{ component: form, via: api, relation: 'import', path: form, startLine: 1, endLine: 1 }],
    planDigest: digest(proposedPlan),
    decisionsDigest: digest([['Classificação obrigatória?', 'Não'], ['Preservar clientes antigos?', 'Sim']])
  });
  assert.deepEqual(plan.impact.files.map(f => [f.path, f.sha256]),
    [[api, sha(files[api])], [form, sha(files[form])]]);
  assert.equal(ops.verifyImpact(root, plan), true);

  for (const alter of [
    p => { p.runId = 'outro'; },
    p => { p.slices[0].resources.push('registro'); },
    p => { p.demand.decisions[0].answer = 'Não'; },
    p => { p.impact.decisionsDigest = digest([]); },
    p => { p.impact.relationsDigest = digest({ edges: [], gaps: [] }); },
    p => { p.impact.origins[0].startLine = 2; p.impact.origins[0].endLine = 2; },
    p => { p.impact.files[0].identity = sha('outra');
      p.impact.scopeDigest = digest({ scope: base.scope, files: p.impact.files }); }
  ]) {
    const changed = structuredClone(plan);
    alter(changed);
    stale(() => ops.verifyImpact(root, changed));
  }
  const ready = alignment(plan);
  ready.decisions.reverse();
  ready.decisions.push({ ...decisions[0] });
  assert.equal(ops.verifyImpactDecisions(plan, ready), true);
  for (const effective of [
    { ...ready, status: 'PENDING' },
    { ...ready, decisions: decisions.slice(1) },
    ...['sim', 'Sim ', 'Não'].map(answer => ({ ...ready, decisions: [
      { ...decisions[0], answer }, decisions[1]
    ] })),
    { ...ready, decisions: [...decisions, { question: 'Ampliar?', answer: 'Sim' }] }
  ]) stale(() => ops.verifyImpactDecisions(plan, effective));
  return plan;
}

// Uma pendência pode aparecer no mapa ou bloquear a entrada. Nunca pode gerar comprovante.
function noReceipt(ops, root, input) {
  let result;
  try {
    result = ops.prepareImpact(root, input);
  } catch (error) {
    assert.ok(error instanceof Error);
    assert.ok(['IMPACT_INVALID', 'IMPACT_STALE', 'ROUTING_PLAN_INVALID'].includes(error.message));
    return;
  }
  assert.ok(Array.isArray(result.impacts));
  assert.equal(Object.hasOwn(result, 'impact'), false);
}

function eligibility(ops, root, plan) {
  for (const change of [
    r => { r.proposedPlan = plan; },
    r => { r.goal = 'Outro objetivo'; },
    r => { r.proposedPlan.demand.decisions.pop(); },
    r => { r.writes.splice(2, 1); },
    r => { r.writes.pop(); },
    r => { r.coverage[0].slice = 'ausente'; }
  ]) {
    const input = request();
    change(input);
    noReceipt(ops, root, input);
  }
  const unassigned = join(root, exporter);
  fs.writeFileSync(unassigned, "export { mostrar } from './form.mjs';\n");
  noReceipt(ops, root, request());
  fs.unlinkSync(unassigned);
  const plugin = join(root, 'plugin.mjs');
  fs.writeFileSync(plugin, 'const carregar = nome => import(nome);\n');
  noReceipt(ops, root, request());
  fs.writeFileSync(plugin, ' '.repeat(1048577));
  const limited = ops.prepareImpact(root, request());
  assert.equal(limited.partial, true);
  assert.ok(limited.warnings.includes('IMPACT_LIMIT'));
  assert.ok(limited.gaps.some(gap => gap.action.trim()));
  assert.equal(Object.hasOwn(limited, 'impact'), false);
  fs.unlinkSync(plugin);
}

function freshness(t, ops, root, plan) {
  stale(() => ops.verifyImpact(project(t), plan));
  const baseline = inventory(root);
  const outside = join(root, 'notas.txt');
  fs.writeFileSync(outside, 'fora do recorte');
  assert.equal(ops.verifyImpact(root, plan, inventory(root)), true);
  const changed = { ...baseline.files, [api]: sha('outra captura') };
  for (const projection of [changed, { [api]: baseline.files[api] },
    { ...baseline.files, 'novo.mjs': sha('novo') }]) {
    stale(() => ops.verifyImpact(root, plan, snapshot(projection)));
  }
  const added = join(root, 'novo.mjs');
  fs.writeFileSync(added, "import './form.mjs';\n");
  stale(() => ops.verifyImpact(root, plan, baseline));
  fs.unlinkSync(added);
  const path = join(root, form);
  fs.writeFileSync(path, 'export const mostrar = () => null;\n');
  stale(() => ops.verifyImpact(root, plan));
  assert.equal(ops.verifyImpactDecisions(plan, alignment(plan)), true);
  fs.writeFileSync(path, files[form]);
  const saved = join(root, 'anterior.txt');
  fs.renameSync(path, saved);
  stale(() => ops.verifyImpact(root, plan));
  fs.writeFileSync(path, files[form]); // O arquivo anterior ainda existe com outro nome.
  stale(() => ops.verifyImpact(root, plan));
  const successor = bind(ops, root, request());
  assert.notEqual(successor.impact.scopeDigest, plan.impact.scopeDigest);
}

test('Comprovante de impacto identifica revisão vencida e vincula plano e decisões', async t => {
  assert.ok(fs.existsSync(moduleURL), 'Falta o módulo de cobertura de impacto');
  const ops = await import(moduleURL.href);
  const root = project(t);
  const plan = receipt(ops, root);
  eligibility(ops, root, plan);
  freshness(t, ops, root, plan);
});

function candidate(root, plan, baseline, cwd = root) {
  const current = inventory(cwd);
  const paths = new Set([...Object.keys(current.files), ...Object.keys(baseline.files)]);
  return {
    root, runId: plan.runId, phase: 'review', routing: { version: 3, plan },
    mode: cwd === root ? 'shared' : 'worktree',
    alignment: alignment(plan), baseline, current, delivery: null,
    files: [...paths].filter(p => current.files[p] !== baseline.files[p]).sort(),
    trees: cwd === root ? [] : [{ id: 'global', cwd, current }],
    slices: plan.slices, sources: plan.slices.flatMap(s => s.sources),
    tests: plan.slices.flatMap(s => s.tests), documents: [], waves: [], jobs: []
  };
}

function comparison(ops, state, expectedDelta) {
  const before = structuredClone(state);
  const result = ops.compareImpact(state, state.current);
  assert.deepEqual(state, before);
  assert.equal(result.revision, before.current.digest);
  assert.deepEqual([...result.delta].sort(), expectedDelta);
  assert.equal(typeof result.partial, 'boolean');
  assert.ok(Array.isArray(result.warnings));
  assert.equal(JSON.stringify(result).includes(JSON.stringify(state.root).slice(1, -1)), false);
  return result;
}

function item(result, name) {
  const found = result.items.filter(i => i.component === name);
  assert.equal(found.length, 1, name);
  const [entry] = found;
  assert.ok(entry.evidence && entry.action);
  return entry;
}

function historical(entry, plan) {
  const proof = plan.impact.origins.find(o => o.component === entry.component);
  assert.ok(proof);
  for (const key of ['via', 'relation', 'path', 'startLine', 'endLine']) {
    assert.equal(entry.origin[key], proof[key], key);
  }
  const baseHash = plan.impact.files.find(f => f.path === proof.path).sha256;
  assert.ok(Object.values(entry.origin).includes(baseHash));
}

function integrated(t, ops) {
  const contents = {
    ...files,
    [exporter]: "export { mostrar } from './form.mjs';\n",
    'ponte.mjs': 'export const ponte = 1;\n',
    'tela.mjs': "import './ponte.mjs';\n",
    'cores.mjs': "export const cor = 'azul';\n"
  };
  const root = project(t, contents);
  const input = request();
  const ui = input.proposedPlan.slices[1];
  ui.sources.push(exporter, 'ponte.mjs');
  ui.tests.push('export.test.mjs');
  input.writes.push(exporter, 'ponte.mjs', 'export.test.mjs');
  input.tests.push({ component: exporter, path: 'export.test.mjs', expected: 'Preservar exportação' });
  input.coverage.push({ component: exporter, slice: ui.id });
  const plan = bind(ops, root, input);
  const baseline = inventory(root);
  const legacy = candidate(root, input.proposedPlan, baseline);
  assert.throws(() => ops.compareImpact(legacy, baseline), { message: 'IMPACT_NOT_AVAILABLE' });

  // O caminho sugerido existe no delta, mas não há prova de compatibilidade.
  fs.writeFileSync(join(root, api), 'export const Cliente = { classe: 1 };\n');
  fs.writeFileSync(join(root, 'export.test.mjs'), '// sem asserção sobre o consumidor\n');
  const first = candidate(root, plan, baseline);
  const report = comparison(ops, first, [api, 'export.test.mjs']);
  const omitted = item(report, exporter);
  assert.equal(omitted.status, 'uncovered');
  historical(omitted, plan);
  assert.equal(omitted.origin.via, form);
  assert.equal(omitted.origin.relation, 'reexport');
  assert.equal(item(report, form).status, 'uncovered');

  // A relação antiga desaparece e uma nova cadeia passa a depender da mesma API.
  fs.writeFileSync(join(root, form), 'export const mostrar = () => null;\n');
  fs.writeFileSync(join(root, 'ponte.mjs'), "// adaptador\nimport './api.mjs';\n");
  const second = candidate(root, plan, baseline);
  stale(() => ops.compareImpact(second, first.current));
  const delta = [api, 'export.test.mjs', form, 'ponte.mjs'];
  const next = comparison(ops, second, delta);
  assert.notEqual(next.revision, report.revision);
  for (const name of [form, exporter]) {
    const old = item(next, name);
    historical(old, plan);
    assert.ok(['uncovered', 'unknown'].includes(old.status));
  }
  assert.notEqual(second.current.files[form], baseline.files[form]);
  assert.equal(next.items.some(i => i.component === 'cores.mjs'), false);
  for (const [name, line] of [['ponte.mjs', 2], ['tela.mjs', 1]]) {
    const fresh = item(next, name);
    assert.equal(fresh.status, 'uncovered');
    assert.equal(fresh.ref.path, name);
    assert.equal(fresh.ref.startLine, line);
    assert.equal(fresh.ref.sha256, second.current.files[name]);
    assert.equal(fresh.ref.project, plan.impact.project);
  }
  assert.deepEqual(inventory(root), second.current);
}

function globalTree(t, ops) {
  // O chamador já confirmou a posse. Aqui só se testa a escolha da árvore e a origem lógica.
  const root = project(t);
  const input = request();
  input.writes.push('novo.mjs');
  input.proposedPlan.slices[1].sources.push('novo.mjs');
  const plan = bind(ops, root, input);
  const baseline = inventory(root);
  const cwd = project(t, {
    ...files, [api]: 'export const Cliente = { classe: 2 };\n',
    'novo.mjs': "import './form.mjs';\n"
  });
  const state = candidate(root, plan, baseline, cwd);
  const result = comparison(ops, state, [api, 'novo.mjs']);
  const fresh = item(result, 'novo.mjs');
  assert.equal(fresh.status, 'uncovered');
  assert.equal(fresh.ref.sha256, state.current.files['novo.mjs']);
  assert.equal(fresh.ref.project, plan.impact.project);
  historical(item(result, form), plan);
  assert.deepEqual(inventory(root), baseline);
  assert.deepEqual(inventory(cwd), state.current);
}

function contractChange(t, ops) {
  const path = 'cliente.json';
  const contract = { id: 'Cliente', provider: api, consumers: ['relatorio'] };
  const question = 'Relatório permanece compatível com o campo opcional?';
  const answer = 'Sim, o relatório usa apenas o identificador preservado.';
  const reason = 'decisao.md';
  const root = project(t, {
    ...files, [path]: JSON.stringify(contract), [reason]: question + '\n' + answer
  });
  const input = request();
  const ref = makeReference(readSourceFile(root, path, [path]), {
    kind: 'contract', subject: 'Cliente', startLine: 1, endLine: 1
  });
  const decision = makeReference(readSourceFile(root, reason, [reason]), {
    kind: 'decision', subject: 'relatorio', startLine: 1, endLine: 2
  });
  input.scope.files.push(path, reason);
  input.contracts = [{ ...contract, ref }];
  input.writes.push(path);
  input.proposedPlan.slices[0].sources.push(path);
  input.proposedPlan.demand.questions.push(question);
  input.proposedPlan.demand.decisions.push({ question, answer });
  input.coverage.push({ component: 'relatorio', ref: decision, question });
  const plan = bind(ops, root, input);
  const baseline = inventory(root);
  const editedContract = JSON.stringify({ ...contract, consumers: ['outro'] });
  fs.writeFileSync(join(root, path), editedContract);
  stale(() => ops.verifyImpact(root, plan));
  fs.writeFileSync(join(root, path), JSON.stringify(contract));
  assert.equal(ops.verifyImpact(root, plan), true);
  const missing = structuredClone(input);
  missing.coverage[1].question = 'Outra decisão?';
  noReceipt(ops, root, missing);

  fs.writeFileSync(join(root, api), 'export const Cliente = { classe: null };\n');
  const compatible = comparison(ops, candidate(root, plan, baseline), [api]);
  const justified = item(compatible, 'relatorio');
  assert.equal(justified.status, 'justified');
  historical(justified, plan);
  fs.writeFileSync(join(root, path), editedContract);
  const changed = comparison(ops, candidate(root, plan, baseline), [api, path]);
  const uncertain = item(changed, 'relatorio');
  assert.equal(uncertain.status, 'unknown');
  historical(uncertain, plan);
  assert.equal(uncertain.origin.relation, 'contract');
  assert.equal(uncertain.origin.path, path);
}

test('Comparação identifica consumidor sem cobertura no delta da candidata e conserva a prova de origem', async t => {
  assert.ok(fs.existsSync(moduleURL), 'Falta o módulo de cobertura de impacto');
  const ops = await import(moduleURL.href);
  integrated(t, ops);
  globalTree(t, ops);
  contractChange(t, ops);
});

test('Comparação preserva consumidor desligado de provedor alterado fora das sementes', async t => {
  const ops = await import(moduleURL);
  const root = project(t, {
    [api]: files[api],
    [form]: 'export const mostrar = () => 1;',
    [exporter]: "import { mostrar } from './form.mjs';",
    'uso.mjs': "import './export.mjs';",
    'avulso.mjs': "import './par.mjs';",
    'par.mjs': 'export const par = true;'
  });
  const input = request();
  input.writes.push(exporter);
  input.proposedPlan.slices[1].sources.push(exporter);
  const plan = bind(ops, root, input);
  const baseline = inventory(root);
  fs.writeFileSync(join(root, form), files[form]);
  fs.writeFileSync(join(root, exporter), 'export const exportar = () => 1;');
  const result = comparison(ops, candidate(root, plan, baseline), [exporter, form]);
  const removed = item(result, exporter);
  assert.equal(removed.origin?.via, form);
  assert.equal(removed.origin.sha256, baseline.files[exporter]);
  assert.ok(['unknown', 'uncovered'].includes(removed.status));
  assert.ok(['unknown', 'uncovered'].includes(item(result, 'uso.mjs').status));
  assert.ok(!result.items.some(i => i.component === 'avulso.mjs'));
});

test('Comparação percorre consumidores quando só a declaração contratual fora das sementes muda', async t => {
  const ops = await import(moduleURL);
  const path = 'cliente.json';
  const contract = { id: 'Cliente', provider: 'outro.mjs', consumers: [form] };
  const root = project(t, {
    [api]: files[api],
    'outro.mjs': 'export const outro = 1;',
    [form]: 'export const mostrar = 1;',
    'uso.mjs': "import './form.mjs';",
    [path]: JSON.stringify(contract)
  });
  const input = request();
  input.scope.files.push(path);
  const ref = makeReference(readSourceFile(root, path, [path]), {
    kind: 'contract', subject: 'Cliente', startLine: 1, endLine: 1
  });
  input.contracts = [{ ...contract, ref }];
  input.writes.push(path);
  input.proposedPlan.slices[0].sources.push(path);
  const plan = bind(ops, root, input);
  const baseline = inventory(root);
  fs.writeFileSync(join(root, path), JSON.stringify({ ...contract, consumers: [] }));
  const result = comparison(ops, candidate(root, plan, baseline), [path]);
  const removed = item(result, form);
  assert.equal(removed.origin?.path, path);
  assert.equal(removed.origin.via, contract.provider);
  assert.equal(removed.origin.sha256, baseline.files[path]);
  assert.equal(removed.status, 'unknown');
  assert.ok(['unknown', 'uncovered'].includes(item(result, 'uso.mjs').status));
});
