import assert from 'node:assert/strict';
import { cpSync, mkdirSync, renameSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { digest } from '../core/factory-config.mjs';
import { appendProduction } from '../core/production.mjs';
import { track } from '../core/registration.mjs';
import * as monitor from '../core/monitor.mjs';
import * as reader from '../core/monitor-reader.mjs';
import { listRunIds, monitorStamp, openRun } from '../core/store.mjs';
import { fixture, put } from './v011-config.test.mjs';
import { accept, assertion, green, propose, reviewAndValidate } from './v011-integration.test.mjs';

const marker = 'privado-meta-016';
const alias = 'D17';
const read = f => reader.readMonitorRun(f.root, f.runId);
const frame = cut => monitor.projectMonitor(cut, { alias });
// Comparar com a visão efetivamente disponível em 0.15.0 até existir o complemento.
// O fallback é só da prova RED. O contrato v1 deve continuar fechado.
const project = cut => (monitor.projectProduction ?? monitor.projectMonitor)(cut, { alias });
const units = row => row.tasks ?? row.slices;
const done = row => row.tasks ? row.tasks.filter(t => t.state === 'done').length : row.integrated;

function opening(t) {
  const f = fixture(t);
  f.plan.demand.goal = marker;
  f.begin();
  return f;
}

function serial(t) {
  const f = fixture(t, 2);
  f.plan.demand.goal = marker;
  f.plan.slices.pop();
  f.plan.demand.criteria.pop();
  const [first, second] = f.plan.slices;
  second.dependsOn = [first.id];
  f.begin();
  return f;
}

test('Projetar tarefas, backlog, dependências, progresso e evidência no núcleo', t => {
  const f = serial(t);
  const initial = read(f);
  const v1 = frame(initial);
  assert.deepEqual(v1.slices.map(s => s.state), ['ready', 'waiting']);
  assert.equal(Object.hasOwn(v1, 'tasks'), false);
  const row = project(initial);
  assert.equal(units(row).length, 6, 'Duas fatias, dois pareceres, validação e entrega antes da primeira reserva');
  assert.deepEqual([row.planVersion, row.complete, row.started, row.title, row.deadline], [1, true, false, null, null]);
  assert.deepEqual([row.summary, row.at, row.generation, row.capacity, row.remaining],
    [v1.summary, v1.at, v1.generation, v1.capacity, v1.remaining]);
  assert.doesNotMatch(JSON.stringify(row), /privado-meta-016|filtro|ordem\.mjs|onda-011/i);
  const tasks = row.tasks;
  assert.equal(new Set(tasks.map(task => task.id)).size, 6);
  assert.ok(tasks.every(task => task.title.trim() && task.role && task.phase && task.agent === null));
  const a = tasks.find(task => task.state === 'ready');
  const b = tasks.find(task => task.dependsOn.includes(a.id));
  const reviews = tasks.filter(task => task.dependsOn.includes(b.id));
  assert.equal(reviews.length, 2);
  const validation = tasks.find(task => task.dependsOn.length === 2);
  const delivery = tasks.find(task => task.dependsOn.includes(validation.id));
  assert.deepEqual(new Set(validation.dependsOn), new Set(reviews.map(task => task.id)));
  assert.deepEqual(delivery.dependsOn, [validation.id]);
  assert.deepEqual(tasks.filter(task => task !== a).map(task => task.state), Array(5).fill('waiting'));
  assert.deepEqual(frame(initial), v1);
  assert.ok(reader.confirmMonitorRun(f.root, f.runId, initial));
});

test('G06 · encerramento administrativo distingue espera e falha pendentes de etapa reaprovada no corte', async t => {
  async function close(status, corrected = false) {
    const f = serial(t);
    let generation = 1;
    const record = async (key, stage, status) => {
      const r = await track(f.root, f.runId, [key, stage, 'coordinator', status],
        async () => ({ workspaceId: 'laboratorio', monitor: true }));
      assert.deepEqual([r.status, r.generation], ['ok', ++generation]);
    };
    await record('verificar', 'validation', status);
    if (corrected) await record('corrigir', 'validation', 'passed');
    await record('concluir', 'closure', 'passed');
    return read(f);
  }
  const cut = await close('failed');
  const past = monitor.projectProduction(cut, { alias, generation: 3 }).summary;
  const now = project(await close('failed', true)).summary;
  assert.deepEqual([past.group, now.group, past.outcome, now.outcome], ['closed', 'closed', 'open', 'open']);
  assert.equal(monitor.projectMonitor(cut, { alias, generation: 3 }).summary.group, 'closed');
  assert.notEqual(now.next.verb, 'blocked');
  assert.deepEqual([past.next.verb, past.next.reason], ['blocked', 'correction']);
  assert.deepEqual(past.reasons, [past.next]);
  const waiting = project(await close('waiting')).summary;
  assert.deepEqual([waiting.group, waiting.next.verb, waiting.next.reason], ['closed', 'blocked', 'correction']);
  assert.deepEqual(waiting.reasons, [waiting.next]);
});

test('R03 R08 · aprovação de outra etapa preserva a falha em V2 até a aprovação da própria etapa', async t => {
  const f = serial(t);
  const record = async (key, stage, role, status) => {
    const result = await track(f.root, f.runId, [key, stage, role, status],
      async () => ({ workspaceId: 'laboratorio', monitor: true }));
    assert.equal(result.status, 'ok');
  };
  await record('verificar', 'validation', 'validator', 'failed');
  await record('implementar', 'implementation', 'developer', 'passed');
  await record('retomar', 'validation', 'validator', 'running');
  await record('aprovar', 'validation', 'validator', 'passed');
  const cut = read(f);
  const now = project(cut).summary;
  assert.equal(now.group, 'normal');
  assert.notEqual(now.next.verb, 'blocked');
  const previous = monitor.projectMonitor(cut, { alias, generation: 3 }).summary;
  assert.equal(previous.group, 'normal');
  assert.deepEqual(previous.coordination, { stage: 'implementation', role: 'developer', status: 'passed', generation: 3 });
  for (const generation of [3, 4]) {
    const summary = monitor.projectProduction(cut, { alias, generation }).summary;
    assert.equal(summary.coordination.generation, generation);
    assert.deepEqual([summary.group, summary.next.verb, summary.next.reason], ['blocked', 'blocked', 'correction']);
    assert.deepEqual(summary.reasons, [summary.next]);
  }
});

test('R03 R04 · espera externa preserva a decisão pendente da tarefa e termina com a retomada da etapa', async t => {
  const f = serial(t);
  const append = event => appendProduction(f.root, f.runId, { revision: 1, ...event });
  await append({ type: 'plan', previous: null, status: 'confirmed',
    authorization: digest('plano aprovado'), reason: 'Publicar tarefa',
    tasks: [{ id: 'A', title: 'Frente A', phase: 'implementation', role: 'developer',
      dependsOn: [], criteria: [] }] });
  const record = async status => {
    const result = await track(f.root, f.runId, [status, 'review', 'reviewer', status],
      async () => ({ workspaceId: 'laboratorio', monitor: true }));
    assert.equal(result.status, 'ok');
    return project(read(f)).summary;
  };
  await record('waiting');
  await append({ type: 'block', task: 'A', reason: 'requirement' });
  const held = project(read(f)).summary;
  const resumed = await record('running');
  assert.deepEqual([held.group, held.next.verb, held.next.reason], ['decision', 'answer', 'requirement']);
  assert.deepEqual(resumed.next, held.next);
  assert.deepEqual(resumed.reasons, [held.next]);
  assert.deepEqual(new Set(held.reasons.map(a => a.reason)), new Set(['requirement', 'correction']));
});

test('C20 · RED, GREEN e reserva não rendem crédito, integração vale 1/6 e entrega exige recibo', t => {
  const f = serial(t);
  for (const spec of f.plan.slices) {
    f.wave('next');
    f.wave('resume'); // Amostrar a execução antes da proposta do dublê.
    propose(f, f.state().jobs.at(-1), assertion(f, spec.id));
    const review = f.wave('resume');
    accept(f, review.slices.filter(s => s.id === spec.id));
    f.wave('next');
    propose(f, f.state().jobs.at(-1), green);
    f.wave('resume');
  }
  reviewAndValidate(f, 2);
  f.wave('resume');
  const approved = read(f);
  assert.equal(frame(approved).summary.next.verb, 'promote');
  assert.deepEqual([frame(approved).summary.next.role, project(approved).summary.next.role], ['owner', 'owner']);
  const prefix = predicate => {
    const end = approved.frames.findIndex(({ value }) => predicate(value)) + 1;
    assert.ok(end > 0, 'O corte de referência precisa existir no histórico do motor');
    return { ...approved, frames: approved.frames.slice(0, end), snapshot: approved.frames[end - 1],
      transitions: approved.transitions.slice(0, end) };
  };
  const reservation = prefix(s => s.jobs[0]?.state === 'intent');
  const handle = prefix(s => s.jobs[0]?.state === 'active' && !s.jobs[0].executionProof);
  const active = prefix(s => s.jobs[0]?.state === 'active' && s.jobs[0].executionProof);
  assert.equal(frame(handle).jobs[0].state, 'reconciling');
  assert.deepEqual([project(handle).started, project(handle).jobs], [null, []]);
  const proved = prefix(s => s.slices[0].state === 'proved');
  const integrated = prefix(s => s.slices[0].state === 'integrated');
  assert.equal(frame(proved).jobs.at(-1).proof, 'passed');
  assert.equal(frame(integrated).integrated, 1);
  const rows = [reservation, active, proved, integrated, approved].map(project);
  assert.deepEqual(rows.map(done), [0, 0, 0, 1, 5], 'Só contam resultados aceitos e vigentes');
  const [held, running] = rows;
  assert.deepEqual([held.started, held.jobs, running.started, running.jobs.length], [false, [], true, 1]);
  const task = held.tasks.find(task => task.state === 'reserved');
  assert.equal(task.agent, null);
  assert.equal(running.tasks.find(t => t.id === task.id).state, 'running');
  assert.ok(running.jobs.every(j => j.state === 'active'));
  assert.ok(rows.every(r => r.complete && r.tasks.length === 6 && r.summary.outcome === 'open'));
  assert.deepEqual(rows.at(-1).jobs, []);
  assert.equal(f.run('promote').code, 0);
  const delivered = project(read(f));
  assert.deepEqual([done(delivered), delivered.summary.outcome], [6, 'delivered']);
  assert.deepEqual(delivered.tasks.map(t => t.id), held.tasks.map(t => t.id));
});

function manual(t) {
  const f = opening(t);
  const store = openRun(f.root, f.runId);
  return event => {
    const { value, version } = store.read();
    const events = [...(value.production?.events ?? []), { ...event, generation: version + 1 }];
    store.save({ ...value, production: { version: 1, mode: 'manual', events },
      coordination: { key: 'plano', generation: 2, stage: 'planning', role: 'coordinator', status: 'running' } }, version);
    return project(read(f));
  };
}

test('C28 · planejamento manual e legado distinguem backlog confirmado de início desconhecido', t => {
  const append = manual(t);
  const pending = append({ type: 'plan', revision: 1, previous: null, status: 'pending', tasks: [] });
  const tasks = ['extrato', 'entrega'].map((id, i) => ({ id, title: i ? 'Entregar' : 'Conferir extrato',
    phase: i ? 'promotion' : 'implementation', role: i ? 'coordinator' : 'developer',
    dependsOn: i ? ['extrato'] : [], criteria: i ? [] : ['saldo', 'data'] }));
  const planned = append({ type: 'plan', revision: 2, previous: 1, status: 'confirmed', tasks,
    authorization: digest('aprovação'), reason: 'Relação publicada' });
  const started = append({ type: 'start', revision: 2, task: 'extrato' });
  const proof = digest('prova de saldo');
  const partial = append({ type: 'accept', revision: 2, task: 'extrato', criterion: 'saldo', proof });
  const revoked = append({ type: 'invalidate', revision: 2, task: 'extrato', proof });
  const snapshot = { version: 7, value: { runId: marker } };
  const legacy = project({ coverage: 'legacy', edition: null, frames: [snapshot], snapshot, transitions: [] });
  assert.deepEqual([pending, planned, started, legacy].map(row => [units(row).length, row.started, row.complete]),
    [[0, false, false], [2, false, true], [2, true, true], [0, null, false]]);
  assert.equal(legacy.planVersion, null);
  assert.deepEqual([planned.planVersion, started.planVersion], [2, 2]);
  const extract = row => row.tasks.find(task => task.title === 'Conferir extrato');
  assert.equal(extract(planned).state, 'planned');
  assert.deepEqual([extract(partial).state, extract(partial).accepted, extract(partial).criteria,
    done(partial), extract(revoked).accepted], ['running', 1, 2, 0, 0]);
  assert.deepEqual(partial.jobs, []);
  assert.equal(extract(partial).agent, null);
  assert.doesNotMatch(JSON.stringify(partial), new RegExp(marker + '|' + proof));
});

test('C20 · ampliação manual leva 3/4 a 3/6 somente com revalidação explícita dos aceites', t => {
  const append = manual(t);
  const tasks = Array.from('ABCDEF', id => ({ id, title: 'Etapa ' + id, phase: 'implementation',
    role: 'developer', dependsOn: [], criteria: [] }));
  const plan = (revision, status, count, revalidated = []) => append({ type: 'plan', revision,
    previous: revision === 1 ? null : revision - 1, status, tasks: tasks.slice(0, count),
    reason: 'Atualização do escopo', authorization: digest(['decisão', revision]), revalidated });
  const partial = plan(1, 'partial', 2);
  plan(2, 'confirmed', 4);
  const proofs = tasks.slice(0, 3).map(({ id }) => ({ task: id, proof: digest(['aceite', id]) }));
  for (const entry of proofs) {
    append({ type: 'start', revision: 2, task: entry.task });
    append({ type: 'accept', revision: 2, ...entry });
  }
  append({ type: 'start', revision: 2, task: 'D' });
  const blocked = append({ type: 'block', revision: 2, task: 'D', reason: 'proof' });
  const revoked = append({ type: 'invalidate', revision: 2, ...proofs[2] });
  append({ type: 'start', revision: 2, task: 'C' });
  proofs[2] = { task: 'C', proof: digest('aceite corrigido') };
  const restored = append({ type: 'accept', revision: 2, ...proofs[2] });
  const expanded = plan(3, 'confirmed', 6, proofs);
  const revised = plan(4, 'confirmed', 6, proofs.slice(0, 2));
  const rows = [blocked, revoked, restored, expanded, revised];
  assert.deepEqual(rows.map(row => [done(row), units(row).length]),
    [[3, 4], [2, 4], [3, 4], [3, 6], [2, 6]]);
  assert.deepEqual([partial.tasks.length, partial.complete], [2, false]);
  assert.deepEqual(rows.map(row => row.planVersion), [2, 2, 2, 3, 4]);
  assert.ok(rows.every(row => row.complete && row.started && row.summary.outcome === 'open'));
  for (const task of blocked.tasks)
    assert.equal(expanded.tasks.find(other => task.title === other.title).id, task.id);
});

test('C31 · concluir B e C não declara D pronta sem confirmação. Invalidar B reabre a dependência', t => {
  const append = manual(t);
  const tasks = ['B', 'C', 'D'].map(id => ({ id, title: 'Frente ' + id, phase: 'implementation',
    role: 'developer', dependsOn: id === 'D' ? ['B', 'C'] : [], criteria: [] }));
  append({ type: 'plan', revision: 1, previous: null, status: 'confirmed', tasks,
    authorization: digest('autorizado'), reason: 'Frentes paralelas' });
  const event = (type, task, extra) => append({ type, task, revision: 1, ...extra });
  event('start', 'B');
  event('start', 'C');
  const blocked = event('block', 'B', { reason: 'proof' });
  event('start', 'B');
  const one = event('accept', 'B', { proof: digest('prova B') });
  const both = event('accept', 'C', { proof: digest('prova C') });
  const ready = event('ready', 'D');
  const reopened = event('invalidate', 'B', { proof: digest('prova B') });
  const rows = [blocked, one, both, ready, reopened];
  assert.deepEqual(rows.map(done), [0, 1, 2, 2, 1], 'A nova tentativa de B não cria outra unidade');
  const task = (row, id) => row.tasks.find(t => t.title === 'Frente ' + id);
  assert.deepEqual([task(blocked, 'B').state, task(blocked, 'C').state, task(reopened, 'B').state],
    ['blocked', 'running', 'reopened']);
  const parents = ['B', 'C'].map(id => task(blocked, id).id);
  for (const row of rows) {
    assert.equal(row.tasks.length, 3);
    assert.deepEqual(new Set(task(row, 'D').dependsOn), new Set(parents));
  }
  assert.deepEqual(rows.map(row => task(row, 'D').state),
    ['waiting', 'waiting', 'planned', 'ready', 'waiting']);
});

// A edição lógica pode se repetir byte por byte. A publicação física muda.
const reference = (f, cut) => reader.monitorReference
  ? reader.monitorReference(f.root, f.runId, cut) : cut.edition;

function replaceOpening(f) {
  const directory = join(f.runDir, 'checkpoints');
  const old = join(f.dir, 'publicacao-anterior');
  renameSync(directory, old);
  cpSync(old, directory, { recursive: true });
}

test('C27 · correlação estável entre gerações muda ao substituir a abertura por cópia idêntica', t => {
  const f = opening(t);
  const initial = read(f);
  const key = reference(f, initial);
  openRun(f.root, f.runId).save(initial.snapshot.value, 1);
  const next = read(f);
  assert.equal(reference(f, next), key);
  replaceOpening(f);
  const replaced = read(f);
  assert.equal(replaced.edition, next.edition);
  assert.equal(reader.confirmMonitorRun(f.root, f.runId, next), false);
  assert.notEqual(reference(f, replaced), key, 'O vínculo antigo não pode identificar a nova publicação');
  assert.match(key, /^[A-Za-z0-9_-]{43}$/);
  assert.doesNotMatch(key, /simples-011|privado/);
});

// Carregar o servidor e os esquemas reais. Injetar o núcleo em vez de gerar
// reader.js e usar apenas workspaces temporários visíveis ao chamador fictício.
const plugin = new URL('../plugins/fabrica-monitor/', import.meta.url);
const require = createRequire(new URL('package.json', plugin));
function server(t) {
  const { buildSync } = require('esbuild');
  const { outputFiles } = buildSync({
    stdin: { contents: "export { default } from './index.server.ts'; export * from './shared/contract.ts'",
      resolveDir: fileURLToPath(plugin) },
    bundle: true, write: false, format: 'cjs', platform: 'node', external: ['*/reader.js'],
  });
  const mod = { exports: {} };
  const core = { ...monitor, ...reader, listRunIds, monitorStamp,
    version: require('./package.json').version, selfCheck: () => true };
  new Function('module', 'exports', 'require', outputFiles[0].text)(mod, mod.exports,
    name => name.endsWith('/reader.js') ? core : require(name));
  const api = mod.exports;
  const methods = new Map();
  const close = api.default({ handle(contract, handler) { methods.set(contract.name, { contract, handler }); } });
  t.after(close);
  async function call(name, input, context) {
    const { contract, handler } = methods.get('monitor.' + name);
    assert.deepEqual(contract.permissions, ['workspace.read']);
    const reply = await handler(contract.input.parse(input), context);
    return contract.output.parse(reply);
  }
  return { api, methods, call, close };
}

function caller(entries, sessionId = 'sessao-1') {
  const workspaces = {
    list: async () => ({ entries, pageInfo: { hasMore: false } }),
    ref: id => ({ refresh: async () => entries.find(ws => ws.id === id) }),
  };
  return { account: { id: 'conta' }, origin: { sessionId }, paseo: { workspaces } };
}
const workspace = (f, id = 'ws-original') =>
  ({ id, workspaceDirectory: f.root, projectDisplayName: 'Orla' });
const all = { version: 1, filter: 'all' };

test('C20 · outra edição nativa conserva o corte anterior e só substitui a origem autorizada', async t => {
  const f = serial(t);
  const previous = reference(f, read(f));
  const open = (runId, change = {}) => {
    const plan = structuredClone(f.plan);
    plan.runId = runId;
    plan.slices[1].dependsOn = [];
    plan.replaces = { runId: f.runId, reference: previous, generation: 2,
      authorization: digest('mudança aprovada'), reason: 'Separar frentes', ...change };
    return f.cli('begin', f.root, runId, put(f.planFile, plan));
  };
  assert.equal(open('aberta', { generation: 1 }).code, 1);
  const closed = await track(f.root, f.runId, ['fim', 'closure', 'coordinator', 'passed'],
    async () => ({ workspaceId: 'ws-original', monitor: true }));
  assert.equal(closed.generation, 2);
  const frozen = read(f);
  const history = await track(f.root, f.runId, ['history'],
    async () => ({ workspaceId: 'ws-original', monitor: true }));
  assert.equal(history.reference, previous);
  assert.equal(history.generation, 2);
  assert.equal(open('outra', { reference: 'z'.repeat(43) }).code, 1);
  assert.equal(open('antiga', { generation: 1 }).code, 1);
  const result = open('replanejada');
  assert.equal(result.code, 0, result.stderr);
  assert.equal(open('ramificada').code, 1);
  assert.deepEqual(read(f), frozen);
  const { call } = server(t);
  const view = await call('portfolio', all, caller([workspace(f)]));
  assert.equal(view.ok, true);
  assert.equal(view.data.rows.length, 2);
  const prior = view.data.rows.find(r => r.generation === 2);
  const current = view.data.rows.find(r => r.generation === 1);
  assert.deepEqual(current.replaces, { target: prior.target, generation: 2 });
  assert.equal(done(current), 0);
  assert.doesNotMatch(JSON.stringify(view), /replanejada|Separar frentes|privado-meta-016/);
  replaceOpening(f);
  const changed = await call('portfolio', all, caller([workspace(f)]));
  assert.equal(changed.ok, true);
  assert.equal(changed.data.rows.find(r => r.generation === 1)?.replaces, undefined);
});

for (const { scenario, actions = [], validation = [], allowed = false } of [
  { scenario: 'tarefa bloqueada', actions: ['block'] },
  { scenario: 'tarefa reservada', actions: ['reserve'] },
  { scenario: 'tarefa em execução', actions: ['start'] },
  { scenario: 'validação reprovada', validation: ['failed'] },
  { scenario: 'validação em espera', validation: ['waiting'] },
  { scenario: 'tarefa aceita e validação retomada após espera',
    actions: ['start', 'accept'], validation: ['waiting', 'running'], allowed: true },
  { scenario: 'tarefa aceita e validação reaprovada antes do encerramento',
    actions: ['block', 'start', 'accept'], validation: ['failed', 'passed'], allowed: true },
]) test('C20 · substituição após encerramento administrativo com ' + scenario, async t => {
  const f = serial(t);
  if (actions.length) {
    const append = event => appendProduction(f.root, f.runId, { revision: 1, ...event });
    await append({ type: 'plan', previous: null, status: 'confirmed',
      authorization: digest('plano aprovado'), reason: 'Publicar tarefa',
      tasks: [{ id: 'A', title: 'Frente A', phase: 'implementation', role: 'developer',
        dependsOn: [], criteria: [] }] });
    for (const type of actions) await append({ type, task: 'A',
      ...(type === 'block' && { reason: 'proof' }), ...(type === 'accept' && { proof: digest('aceite') }) });
  }
  const record = async (stage, status) => {
    const result = await track(f.root, f.runId, [stage + '-' + status, stage, 'coordinator', status],
      async () => ({ workspaceId: 'ws-original', monitor: true }));
    assert.equal(result.status, 'ok');
  };
  for (const status of validation) await record('validation', status);
  await record('closure', 'passed');
  const closed = read(f);
  const plan = structuredClone(f.plan);
  plan.runId = 'sucessora';
  plan.slices[1].dependsOn = [];
  plan.replaces = { runId: f.runId, reference: reference(f, closed), generation: closed.snapshot.version,
    authorization: digest('mudança aprovada'), reason: 'Separar frentes' };
  const result = f.cli('begin', f.root, plan.runId, put(f.planFile, plan));
  assert.deepEqual([result.code, listRunIds(f.root).includes(plan.runId)], [allowed ? 0 : 1, allowed]);
  assert.deepEqual(read(f), closed);
  if (allowed) {
    const next = reader.readMonitorRun(f.root, plan.runId);
    assert.deepEqual([done(project(closed)), done(project(next))], [1, 0]);
  }
});

test('C07 · uma segunda origem da pasta não autoriza o agente do workspace ausente', async t => {
  const f = opening(t);
  f.wave('next');
  f.wave('resume');
  assert.equal(frame(read(f)).jobs[0].state, 'active');
  const original = workspace(f);
  const other = workspace(f, 'outra');
  const { call, methods } = server(t);
  const visible = async ws => {
    const context = caller([ws]);
    const query = { version: 1, workspaceId: ws.id };
    if (methods.has('monitor.portfolio')) {
      const reply = await call('portfolio', { ...query, filter: 'workspace' }, context);
      assert.equal(reply.ok, true);
      return reply.data.rows[0];
    }
    const catalog = await call('catalog', { ...query, filter: 'all' }, context);
    return catalog.data.initial.frame;
  };
  const authorized = await visible(original);
  const restricted = await visible(other);
  assert.deepEqual([authorized.jobs.length, restricted.jobs.length], [1, 0],
    'O resumo da demanda continua acessível, mas a sessão não é compartilhada');
  assert.equal(authorized.jobs[0].state, 'active');
  assert.ok(restricted.tasks.every(task => task.agent === null));
  assert.doesNotMatch(JSON.stringify(authorized), /ws-original|exec-|simples-011|privado-meta-016/);
});

test('C02/C17 · carteira preserva projeto vazio, deduplica pasta e reconfirma acesso sem ampliar v1', async t => {
  const f = opening(t);
  const empty = join(f.dir, 'vazio');
  mkdirSync(empty);
  const org = workspace(f);
  const entries = [org, workspace(f, 'outra'), { id: 'vazio', workspaceDirectory: empty, projectDisplayName: 'Norte' }];
  const context = caller(entries);
  const { call, api, methods } = server(t);
  const catalog = await call('catalog', all, context);
  assert.equal(catalog.ok, true);
  assert.equal(catalog.data.rows.length, 1);
  const [v1] = catalog.data.rows;
  assert.equal(Object.hasOwn(v1, 'tasks'), false);
  const response = await call(methods.has('monitor.portfolio') ? 'portfolio' : 'catalog', all, context);
  assert.equal(response.ok, true);
  const { projects, rows, partial, unavailable, cursor } = response.data;
  assert.deepEqual((projects ?? rows).map(p => p.projectName).sort(), ['Norte', 'Orla'],
    'Um projeto sem demanda também precisa aparecer, mesmo havendo duas origens para Orla');
  assert.deepEqual([rows.length, partial, unavailable, cursor], [1, false, 0, null]);
  assert.deepEqual(rows[0].target, v1.target);
  assert.equal(projects.find(p => p.projectName === 'Orla').project, v1.target.project);
  assert.equal(rows[0].tasks.length, 5);
  assert.doesNotMatch(JSON.stringify(response), /privado-meta-016|ws-original|simples-011|\.factory/i);
  assert.equal(api.monitorCatalog.output.safeParse(response).success, false);
  const schema = api.monitorPortfolio;
  assert.equal(schema.name, 'monitor.portfolio');
  assert.equal(schema.input.safeParse({ version: 1, filter: 'workspace' }).success, false);
  const duplicate = structuredClone(response);
  duplicate.data.rows[0].tasks.push(duplicate.data.rows[0].tasks[0]);
  assert.equal(schema.output.safeParse(duplicate).success, false);
  const cyclic = structuredClone(response);
  const [task] = cyclic.data.rows[0].tasks;
  task.dependsOn = [task.id];
  assert.equal(schema.output.safeParse(cyclic).success, false);
  const restricted = { version: 1, filter: 'workspace', workspaceId: org.id };
  const selected = await call('portfolio', restricted, context);
  assert.deepEqual(selected.data.projects.map(p => p.projectName), ['Orla']);
  let page = 0;
  const revoked = caller(entries);
  revoked.paseo.workspaces.list = async () => ({ entries: ++page === 1 ? entries : entries.slice(1),
    pageInfo: { hasMore: false } });
  assert.deepEqual(await call('portfolio', restricted, revoked), { version: 1, ok: false, code: 'DENIED' });
});

test('C27 · reencontrar a edição no servidor reiniciado exige origem autorizada e geração mínima', async t => {
  const f = opening(t);
  const first = server(t);
  const ws = workspace(f);
  const old = await first.call('catalog', all, caller([ws]));
  assert.equal(old.ok, true);
  const [{ target }] = old.data.rows;
  const key = reference(f, read(f));
  first.close();
  const current = server(t);
  const context = caller([ws], 'sessao-2');
  const catalog = await current.call('catalog', all, context);
  const [row] = catalog.data.rows;
  assert.notDeepEqual(row.target, target);
  const secondId = 'segunda-016';
  const seed = structuredClone(read(f).snapshot.value);
  delete seed.transition;
  delete seed.routing.digest;
  seed.runId = seed.routing.plan.runId = secondId;
  seed.routing.digest = digest(seed.routing);
  openRun(f.root, secondId).save(seed, 0);
  const other = reference({ root: f.root, runId: secondId }, reader.readMonitorRun(f.root, secondId));
  assert.notEqual(key, other);
  assert.equal((await current.call('catalog', all, context)).data.rows.length, 2);
  const input = { version: 1, workspaceId: ws.id, reference: key, generation: 1 };
  const query = (changes = {}, ctx = context) => current.call('resolve', { ...input, ...changes }, ctx);
  const result = current.methods.has('monitor.resolve') ? await query()
    : await current.call('read', { version: 1, target }, context);
  assert.deepEqual(result, { version: 1, ok: true, data: { target: row.target, generation: 1 } },
    'Reencontrar pela referência da edição sem reutilizar o alvo da sessão anterior');
  assert.deepEqual(await query({ generation: 2 }), { version: 1, ok: false, code: 'UNSTABLE' });
  assert.deepEqual(await query({}, caller([workspace(f, 'outra')])), { version: 1, ok: false, code: 'DENIED' });
  assert.equal(read(f).snapshot.version, 1);
  const second = await query({ reference: other });
  assert.equal(second.ok, true);
  assert.notDeepEqual(second.data.target, row.target);
  assert.deepEqual(await query(), result);
  replaceOpening(f);
  assert.equal((await query()).ok, false);
  assert.deepEqual(await query({ reference: other }), second);
});

test('R21 · Promoção e Entrega permanecem separadas no detalhe e no filtro de tarefas', t => {
  const tasks = ['promotion', 'delivery'].map((phase, i) => ({
    id: i ? 'B' : 'A', title: i ? 'Confirmar recibo' : 'Promover revisão', phase,
    role: 'coordinator', dependsOn: i ? ['A'] : [], criteria: [],
  }));
  const row = manual(t)({ type: 'plan', revision: 1, previous: null, status: 'confirmed', tasks,
    authorization: digest('aprovação'), reason: 'Fases distintas' });
  const { outputFiles } = require('esbuild').buildSync({
    entryPoints: [fileURLToPath(new URL('client/production.ts', plugin))],
    bundle: true, write: false, format: 'cjs', platform: 'node',
  });
  const api = { exports: {} };
  new Function('module', 'exports', 'require', outputFiles[0].text)(api, api.exports, require);
  const phases = ['Promoção', 'Entrega'];
  const selected = phases.map(phase => row.tasks.filter(task =>
    api.exports.taskMatch(row, task, { phase }, '')).map(task => task.title));
  assert.deepEqual(selected, tasks.map(task => [task.title]));
  assert.deepEqual(row.tasks.map(task => task.phase), phases);
});
