import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { digest } from '../core/factory-config.mjs';
import * as monitor from '../core/monitor.mjs';
import * as history from '../core/monitor-history.mjs';
import * as reader from '../core/monitor-reader.mjs';
import { appendProduction } from '../core/production.mjs';
import { track } from '../core/registration.mjs';
import { progressPlan } from '../core/progress-projection.mjs';
import { listRunIds, monitorStamp, openRun } from '../core/store.mjs';
import { fixture, put } from './v011-config.test.mjs';
import { green, propose, reviewAndValidate, sharedGreen } from './v011-integration.test.mjs';

const alias = 'D1';
const read = f => reader.readMonitorRun(f.root, f.runId);
const project = f => monitor.projectProduction(read(f), { alias });
const all = { version: 1, filter: 'all' };
const task = (id, dependsOn = [], criteria = []) => ({
  id, title: 'Frente ' + id.at(-1), phase: 'implementation', role: 'developer', dependsOn, criteria,
});
const plan = (tasks, revision = 1) => ({
  type: 'plan', revision, previous: revision === 1 ? null : revision - 1, status: 'confirmed',
  reason: 'motivo-privado', authorization: digest('aprovação privada'), tasks,
});

async function manual(t, tasks) {
  const f = fixture(t);
  f.begin();
  const append = event => appendProduction(f.root, f.runId, { revision: 1, ...event });
  await append(plan(tasks));
  return { f, append };
}

// Exercitar os esquemas, o serviço e o filtro em memória, sem reader gerado ou host.
const plugin = new URL('../plugins/fabrica-monitor/', import.meta.url);
const require = createRequire(new URL('package.json', plugin));
const { outputFiles } = require('esbuild').buildSync({
  stdin: { resolveDir: fileURLToPath(plugin), contents: `
    export { createMonitorService } from './server/service.ts'
    export { demandMatch } from './client/production.ts'
  ` },
  bundle: true, write: false, platform: 'node', format: 'cjs',
});
const mod = { exports: {} };
new Function('module', 'exports', 'require', outputFiles[0].text)(mod, mod.exports, require);
const { createMonitorService, demandMatch } = mod.exports;

function server(t, f, unavailable = false, overrides = {}) {
  const ws = { id: 'ws-original', workspaceDirectory: f.root, projectDisplayName: 'Orla' };
  const entries = [ws];
  if (unavailable) entries.push({ id: 'ws-privado', workspaceDirectory: f.dir, projectDisplayName: 'Sigiloso' });
  const context = { paseo: { workspaces: {
    list: async () => ({ entries, pageInfo: { hasMore: false } }),
    ref: id => ({ async refresh() {
      if (id === ws.id) return ws;
      throw Error('falha-privada');
    } }),
  } } };
  let scans = 0;
  const service = createMonitorService({
    token: () => 'chave-de-ensaio', now: () => 1800000000000,
    reader: { ...reader, ...monitor, ...history, listRunIds, monitorStamp, ...overrides,
      monitorHistory(...args) { scans++; return history.monitorHistory(...args); } },
  });
  t.after(service.dispose);
  return async (method = 'portfolio', input = all) => {
    const reply = await service[method](input, context);
    assert.equal(reply.ok, true, method + ' deve devolver o corte autorizado, recebeu ' + reply.code);
    if (method === 'portfolio') assert.equal(scans, 0, 'A abertura não pagina o histórico');
    return reply.data;
  };
}

test('G06 · impedimento exclusivo de uma tarefa manual continua registrado após encerramento', async t => {
  const { f, append } = await manual(t, [task('A')]);
  await append({ type: 'block', task: 'A', reason: 'requirement' });
  const result = await track(f.root, f.runId, ['fim', 'closure', 'coordinator', 'passed'],
    async () => ({ workspaceId: 'laboratorio', monitor: true }));
  assert.deepEqual([result.status, result.generation], ['ok', 4]);
  const cut = read(f);
  assert.equal(progressPlan(cut).preventFinish, true);
  const [row] = (await server(t, f)()).rows;
  assert.deepEqual([row.summary.group, row.summary.outcome, row.tasks[0].state], ['closed', 'open', 'blocked']);
  assert.deepEqual([row.summary.next.verb, row.summary.next.reason], ['blocked', 'correction']);
  assert.deepEqual(row.summary.reasons, [row.summary.next]);
});

test('R04 · requisito manual entra em Decisões e sai ao retomar a tarefa', async t => {
  const { f, append } = await manual(t, [task('A')]);
  const query = server(t, f);
  await append({ type: 'block', task: 'A', reason: 'requirement' });
  const [held] = (await query()).rows;
  await append({ type: 'start', task: 'A' });
  const [resumed] = (await query()).rows;
  const filter = row => demandMatch(row, { section: 'demands', filter: 'decision' }, '');
  const { group, next, reasons } = held.summary;
  assert.deepEqual([group, next.verb, next.role, next.reason, ...[held, resumed].map(filter)],
    ['decision', 'answer', 'owner', 'requirement', true, false]);
  assert.ok(reasons.some(a => a.verb === 'answer' && a.reason === 'requirement'));
  assert.equal(resumed.summary.reasons.some(a => a.reason === 'requirement'), false);
});

test('R06 · impacto manual exclui netas e espera o outro pai da sucessora compartilhada', async t => {
  const { f, append } = await manual(t, [task('B'), task('C'), task('D', ['B', 'C']),
    task('E', ['D']), task('F', ['B'])]);
  await append({ type: 'block', task: 'B', reason: 'proof' });
  await append({ type: 'block', task: 'C', reason: 'proof' });
  const both = project(f);
  await append({ type: 'start', task: 'C' });
  const pending = project(f);
  await append({ type: 'accept', task: 'C', proof: digest('C aceita') });
  const single = project(f);
  assert.deepEqual([pending, single].map(row => row.tasks.find(x => x.title === 'Frente D').state),
    ['waiting', 'waiting']);
  assert.deepEqual([both, pending, single].map(row => row.summary.impact), [1, 1, 2],
    'Só F depende apenas da ação em B. Depois do aceite de C, D também conta, E ainda depende de D');
});

test('R06 · prioridade nativa preserva o alcance transitivo no detalhe v1', t => {
  const f = fixture(t, 2);
  const [a, b, c] = f.plan.slices;
  b.dependsOn = [a.id];
  c.dependsOn = [b.id];
  c.reads = b.sources;
  f.begin();
  f.wave('next');
  f.wave('resume');
  const cut = read(f);
  const v1 = monitor.projectMonitor(cut, { alias });
  assert.equal(v1.jobs[0].state, 'active');
  assert.deepEqual(monitor.monitorImpact(v1, 'A').pending, ['B', 'C']);
  const row = monitor.projectProduction(cut, { alias });
  assert.deepEqual([v1.summary.impact, row.summary.impact], [2, 1], 'A só libera B diretamente');
});

test('C17 · refresh indisponível conta uma origem uma vez e preserva apenas o projeto autorizado', async t => {
  const f = fixture(t);
  f.begin();
  const page = await server(t, f, true)();
  assert.deepEqual(page.projects.map(p => p.projectName), ['Orla']);
  assert.deepEqual(page.rows.map(r => r.target.project), [page.projects[0].project]);
  assert.doesNotMatch(JSON.stringify(page), /Sigiloso|ws-privado|falha-privada|\.factory|simples-011/);
  assert.deepEqual([page.partial, page.unavailable, page.cursor], [true, 1, null]);
});

const privateTask = 'privado-A';
const criterion = 'privado-saldo';
const proof = digest('prova-privada');
const unit = digest('aceite da unidade');
const hidden = new RegExp(['privado', proof, unit, plan([]).authorization].join('|'));

async function quality(t) {
  const first = task(privateTask, [], [criterion]);
  const { f, append } = await manual(t, [first]);
  const event = (type, extra) => append({ type, task: privateTask, ...extra });
  await event('ready');
  await event('reserve');
  await event('start');
  await event('accept', { criterion, proof });
  await event('accept', { proof: unit });
  // Uma geração sem evento não pode duplicar o último aceite.
  const store = openRun(f.root, f.runId);
  const { version, value } = store.read();
  store.save(value, version);
  await event('invalidate', { proof });
  await event('block', { reason: 'requirement' });
  await append(plan([first, task('privado-B', [privateTask])], 2));
  return f;
}

test('C09/C11 · histórico manual conserva ponto, vínculo de prova e revisão, sem reescrever o passado', async t => {
  const f = await quality(t);
  const cut = read(f);
  const input = { after: 1, through: 11, limit: 50, offset: 0 };
  const page = options => history.monitorHistory(cut, { ...input, production: true, ...options });
  const manualFacts = page().events.filter(e => e.production);
  assert.deepEqual(manualFacts.filter(e => e.production.type === 'plan').map(e => e.production.status),
    ['confirmed', 'confirmed']);
  assert.deepEqual(manualFacts.map(e => [e.point.generation, e.production.type, e.production.revision, e.production.total]),
    [[2, 'plan', 1, 1], [3, 'ready', 1, 1], [4, 'reserve', 1, 1], [5, 'start', 1, 1],
      [6, 'accept', 1, 1], [7, 'accept', 1, 1], [9, 'invalidate', 1, 1], [10, 'block', 1, 1], [11, 'plan', 2, 2]]);
  assert.deepEqual(page({ through: 7 }).events.filter(e => e.production), manualFacts.slice(0, 6));
  const [, , , , accepted, completed, invalidated, blocked] = manualFacts;
  const ref = accepted.production;
  assert.equal(ref.task, project(f).tasks[0].id);
  assert.ok(ref.criterion && ref.proof && completed.production.proof);
  assert.equal(completed.production.criterion, null);
  assert.notEqual(ref.proof, completed.production.proof);
  assert.deepEqual([invalidated.production.task, invalidated.production.criterion, invalidated.production.proof,
    invalidated.related], [ref.task, ref.criterion, ref.proof, accepted.point]);
  assert.deepEqual(page({ after: 8, filters: { incident: 'requirement' } }).events, [blocked]);
  assert.ok(manualFacts.every(e => e.at === cut.transitions[e.point.generation - 1].at && !e.job));
  assert.doesNotMatch(JSON.stringify(manualFacts), hidden);
  const query = server(t, f);
  const [{ target }] = (await query()).rows;
  const request = { version: 1, target, after: 1, through: 11 };
  const original = await query('events', request);
  assert.deepEqual(original.events, history.monitorHistory(cut, input).events);
  assert.ok(original.events.every(e => !Object.hasOwn(e, 'production')));
  assert.deepEqual((await query('events', { ...request, production: true })).events, page().events);
});

test('C09/C20 · o núcleo projeta a aceitação e o escopo da geração escolhida, inclusive após invalidação', async t => {
  const f = await quality(t);
  const cut = read(f);
  const snapshot = generation => {
    const row = monitor.projectProduction(cut, { alias, generation });
    const [first] = row.tasks;
    return [row.generation, row.planVersion, row.tasks.length, first.state, first.accepted];
  };
  assert.deepEqual([6, 7, 9, 11].map(snapshot), [
    [6, 1, 1, 'running', 1], [7, 1, 1, 'done', 1], [9, 1, 1, 'reopened', 0], [11, 2, 2, 'blocked', 0],
  ]);
  assert.throws(() => snapshot(12), { code: 'MISSING' });
});

test('C09/C20 · qualidade sob demanda separa critério, aceite da unidade, invalidação e novo escopo', async t => {
  const f = await quality(t);
  const query = server(t, f);
  const [row] = (await query()).rows;
  const { target } = row;
  const request = { version: 1, target, generation: 7 };
  const original = await query('detail', request);
  assert.equal(Object.hasOwn(original, 'production'), false);
  assert.equal(Object.hasOwn(row, 'evidence'), false);
  const snapshots = [];
  for (const generation of [5, 6, 7, 9, 11]) {
    const detail = await query('detail', { ...request, production: true, generation });
    assert.equal(detail.live.frame.generation, generation);
    assert.ok(detail.production, 'O detalhe solicitado precisa dos aceites daquela geração');
    snapshots.push(detail.production);
  }
  assert.deepEqual(snapshots.map(p => [p.planVersion, p.complete, p.tasks.length]),
    [[1, true, 1], [1, true, 1], [1, true, 1], [1, true, 1], [2, true, 2]]);
  const id = row.tasks[0].id;
  const refs = snapshots.map(p => p.evidence.filter(e => e.task === id));
  const key = refs[0].find(e => e.criterion)?.criterion;
  assert.ok(key);
  const proofs = refs.map(list => [key, null].map(k => list.find(e => e.criterion === k)?.proof));
  const [accepted, finished] = proofs[2];
  assert.ok(accepted && finished && accepted !== finished);
  assert.deepEqual(proofs, [[null, null], [accepted, null], [accepted, finished], [null, null], [null, null]]);
  const events = (await query('events', { version: 1, target, after: 5, through: 7, production: true })).events;
  assert.deepEqual(events.filter(e => e.production).map(({ production: p }) => [p.task, p.criterion, p.proof]),
    [[id, key, accepted], [id, null, finished]]);
  assert.doesNotMatch(JSON.stringify(snapshots), hidden);
});

test('C18 · a carteira mantém a rota e o limite congelados e retira o veto superado', async t => {
  const f = fixture(t);
  f.begin();
  const { route, limit } = f.state().routing;
  const query = server(t, f);
  const row = async () => (await query()).rows[0];
  const before = await row();
  const veto = structuredClone(f.config);
  veto.restrictions.allowedTargets = ['alto'];
  f.mock.revokeOnIntent = veto;
  f.wave('next', 'ROUTING_LIVE_VETO');
  delete f.mock.revokeOnIntent;
  const [absent] = f.state().jobs;
  assert.equal(absent.absenceProof.kind, 'not-invoked');
  const held = await row();
  put(f.configFile, f.config);
  assert.equal(f.run('retry-absent', absent.assignmentId).code, 0);
  const resumed = await row();
  assert.deepEqual([before, held, resumed].map(r => [r.initialRoute, r.initialLimit, r.veto]),
    [[route, limit, null], [route, limit, 'targets'], [route, limit, null]]);
  assert.doesNotMatch(JSON.stringify(held), /allowedTargets|alto|modelo-a|provedor-a/);
});

test('C14 · entrega usa a data do recibo local mesmo após outra geração', async t => {
  const f = fixture(t);
  const [job] = sharedGreen(f);
  propose(f, job, green);
  f.wave('resume');
  reviewAndValidate(f, 2);
  assert.equal(f.wave('resume').nextAction, 'promote');
  const query = server(t, f);
  const [approved] = (await query()).rows;
  assert.equal(f.run('promote').code, 0);
  const store = openRun(f.root, f.runId);
  const { version, value } = store.read();
  const receipt = value.transition.facts.find(e => e.type === 'decision' && e.id === digest(value.delivery));
  assert.ok(receipt?.at);
  store.save(value, version);
  const [later] = (await query()).rows;
  assert.equal(later.summary.outcome, 'delivered');
  assert.ok(Date.parse(later.at) > Date.parse(receipt.at));
  assert.deepEqual([approved.deliveredAt, later.deliveredAt], [null, receipt.at]);
});
test('C21 · a carteira revalida as marcas sem reconstruir planos estáveis já cobertos da abertura à ponta', async t => {
  const { f, append } = await manual(t, [task('A')]);
  let reads = 0, stamps = 0;
  const query = server(t, f, false, {
    readMonitorRun(...args) { reads++; return reader.readMonitorRun(...args); },
    monitorStamp(...args) { stamps++; return monitorStamp(...args); },
  });
  const initial = await query();
  assert.equal(initial.rows[0].generation, 2);
  const before = reads;
  stamps = 0;
  const again = await query();
  assert.deepEqual(again.rows, initial.rows);
  assert.ok(stamps >= 2, 'Reconfirmar a publicação após a autorização final');
  const repeats = reads - before;
  await append({ type: 'block', task: 'A', reason: 'requirement' });
  assert.equal((await query()).rows[0].generation, 3);
  const previous = reads;
  assert.equal((await query()).rows[0].summary.group, 'decision');
  assert.ok(reads > previous, 'O selo de abertura e ponta não cobre o ancestral intermediário');
  assert.equal(repeats, 0, 'Plano inalterado consumiu novamente o orçamento da varredura');
});

for (const autonomy of ['manual', 'advance', 'recover']) {
  test('R14 · carteira conserva a autonomia de abertura · ' + autonomy, async t => {
    const f = fixture(t);
    put(f.configFile, { ...f.config, autonomy });
    f.begin();
    assert.equal(f.state().routing.autonomy, autonomy);
    put(f.configFile, { ...f.config, autonomy: autonomy === 'manual' ? 'recover' : 'manual' });
    const result = await server(t, f)();
    assert.equal(result.rows[0].initialAutonomy, autonomy);
  });
}
