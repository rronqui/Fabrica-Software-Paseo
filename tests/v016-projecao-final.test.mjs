import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { assignmentId, proposalPath } from '../core/factory-state.mjs';
import { digest } from '../core/factory-config.mjs';
import * as monitor from '../core/monitor.mjs';
import * as history from '../core/monitor-history.mjs';
import * as reader from '../core/monitor-reader.mjs';
import { appendProduction } from '../core/production.mjs';
import { progressPlan } from '../core/progress-projection.mjs';
import { track } from '../core/registration.mjs';
import { listRunIds, monitorStamp, openRun } from '../core/store.mjs';
import { gateNames } from '../core/validation.mjs';
import { fixture, put } from './v011-config.test.mjs';
import { accept, assertion, collect, green, propose, reviewAndValidate, sharedGreen } from './v011-integration.test.mjs';

const plugin = new URL('../plugins/fabrica-monitor/', import.meta.url);
const require = createRequire(new URL('package.json', plugin));
const { outputFiles } = require('esbuild').buildSync({
  stdin: { resolveDir: fileURLToPath(plugin), contents: `
    export { createMonitorService } from './server/service.ts'
    export { CatalogReplySchema, DetailReplySchema, PortfolioReplySchema } from './shared/contract.ts'
  ` },
  bundle: true, write: false, platform: 'node', format: 'cjs',
});
const mod = { exports: {} };
new Function('module', 'exports', 'require', outputFiles[0].text)(mod, mod.exports, require);
const { createMonitorService, CatalogReplySchema, DetailReplySchema, PortfolioReplySchema } = mod.exports;
const all = { version: 1, filter: 'all' };
const read = f => reader.readMonitorRun(f.root, f.runId);
const marker = 'privado-criterio';
const opaque = /^[a-f0-9]{64}$/;
const stages = ['RED', 'GREEN', 'integration', 'review-technical', 'review-requirements',
  'security', 'validate', 'promote'];

function server(t, f, projectProduction = monitor.projectProduction) {
  const ws = { id: 'ws-original', projectDisplayName: 'Orla', workspaceDirectory: f.root };
  const workspaces = {
    list: async () => ({ entries: [ws], pageInfo: { hasMore: false } }),
    ref: () => ({ refresh: async () => ws }),
  };
  const context = { paseo: { workspaces } };
  const service = createMonitorService({
    token: () => 'ensaio-local', now: () => 1800000000000,
    reader: { ...reader, ...monitor, ...history, listRunIds, monitorStamp, projectProduction },
  });
  t.after(service.dispose);
  async function call(method, input, schema) {
    const reply = schema.parse(await service[method](input, context));
    assert.equal(reply.ok, true, method + ' devolveu ' + reply.code);
    return reply.data;
  }
  return {
    workspaces,
    catalog: () => call('catalog', all, CatalogReplySchema),
    row: async () => (await call('portfolio', all, PortfolioReplySchema)).rows[0],
    detail: (target, generation, production = true) => call('detail', {
      version: 1, target, generation, ...(production && { production: true }),
    }, DetailReplySchema),
  };
}

test('R07/C07 · só a coleta ativa confirmada publica o modelo permitido na tentativa V2 autorizada', async t => {
  const f = fixture(t);
  f.begin();
  f.wave('next');
  const [session] = f.starts();
  const [job] = f.state().jobs;
  const options = { alias: 'D1' };
  // O simulador só anuncia provedor-a. Na fronteira da projeção, representar
  // o mesmo ciclo com um provedor público sem tocar no checkpoint conferido.
  function project(cut, query = options, model = session.Model) {
    const copy = structuredClone(cut);
    Object.assign(copy.snapshot.value.jobs[0].choice, { provider: 'codex', model });
    return monitor.projectProduction(copy, query);
  }
  assert.deepEqual(project(read(f)).jobs, [], 'O identificador devolvido pelo envio não confirma o modelo');
  put(f.mock.sessions, { ...session, Model: 'outro-modelo' });
  collect(f, job);
  assert.equal(f.state().jobs[0].state, 'unknown');
  assert.deepEqual(project(read(f)).jobs, []);
  put(f.mock.sessions, session);
  assert.equal(collect(f, job).code, 0);
  const cut = read(f);
  const [privateJob] = monitor.projectProduction(cut, options).jobs;
  assert.equal(privateJob.provider, null);
  assert.equal(Object.hasOwn(privateJob, 'model'), false);
  for (const model of ['privado/modelo', 'www.exemplo.com', 'a'.repeat(40)])
    assert.equal(Object.hasOwn(project(cut, options, model).jobs[0], 'model'), false);
  const api = server(t, f, project);
  const row = await api.row();
  const [active] = row.jobs;
  assert.deepEqual([active.provider, active.model], ['codex', session.Model]);
  const { live } = await api.detail(row.target, row.generation);
  assert.deepEqual(live.row.jobs, row.jobs);
  assert.equal(Object.hasOwn(live.frame.jobs[0], 'model'), false);
  assert.doesNotMatch(JSON.stringify(row), /choice|modo-a|provedor-a|exec-|ws-original/);
  const other = { id: 'outra', workspaceDirectory: f.root, projectDisplayName: 'Orla' };
  api.workspaces.list = async () => ({ entries: [other], pageInfo: { hasMore: false } });
  api.workspaces.ref = () => ({ refresh: async () => other });
  assert.deepEqual((await api.row()).jobs, [], 'A mesma pasta não autoriza o vínculo em outro workspace');
});

async function coordinate(f, key, stage, role, status) {
  const result = await track(f.root, f.runId, [marker + '-' + key, stage, role, status],
    async () => ({ workspaceId: 'ws-original', monitor: true }));
  assert.equal(result.status, 'ok');
  return { stage, role, status, generation: result.generation, at: f.state().transition.at };
}

test('R03 R05 R08 · fila e detalhe conservam a origem e a maior espera comprovada de cada etapa', async t => {
  const f = fixture(t);
  f.begin();
  await appendProduction(f.root, f.runId, {
    type: 'plan', revision: 1, previous: null, status: 'confirmed', reason: 'Conferência manual',
    authorization: digest('aprovação do plano'),
    tasks: [{ id: 'A', title: 'Conferir total', phase: 'implementation', role: 'developer', dependsOn: [], criteria: [] }],
  });
  const review = await coordinate(f, 'espera', 'review', 'reviewer', 'waiting');
  const failure = await coordinate(f, 'falha', 'validation', 'validator', 'failed');
  await coordinate(f, 'outra', 'implementation', 'developer', 'passed');
  const api = server(t, f);
  const row = await api.row();
  assert.equal(row.summary.waitingSince, review.at);
  assert.deepEqual(row.pendingCoordination, [review, failure]);
  assert.equal(row.summary.coordination.stage, 'implementation');
  assert.deepEqual(row.summary.reasons, [row.summary.next]);
  assert.doesNotMatch(JSON.stringify(row), /privado-criterio/);
  await coordinate(f, 'retomar', 'review', 'reviewer', 'running');
  await coordinate(f, 'repetir', 'validation', 'validator', 'running');
  const held = await api.row();
  assert.deepEqual(held.pendingCoordination, [failure]);
  assert.equal(held.summary.waitingSince, failure.at);
  await coordinate(f, 'aprovar', 'validation', 'validator', 'passed');
  const cleared = await api.row();
  assert.deepEqual([cleared.pendingCoordination, cleared.summary.waitingSince], [undefined, null]);
  const past = await api.detail(row.target, row.generation);
  assert.deepEqual(past.live.row, row);
  const original = await api.detail(row.target, row.generation, false);
  assert.deepEqual(original.live.frame, past.live.frame);
  assert.equal(original.live.frame.summary.group, 'normal');
  assert.equal(Object.hasOwn(original.live, 'row'), false);
  for (const change of [{ stage: 'privado' }, { stage: 'validation' }, { key: marker },
    { generation: cleared.generation }, { at: '2099-01-01T00:00:00.000Z' }]) {
    const invalid = structuredClone(past);
    Object.assign(invalid.live.row.pendingCoordination[0], change);
    assert.equal(DetailReplySchema.safeParse({ version: 1, ok: true, data: invalid }).success, false);
  }
});

test('R03 R05 R08 · sem plano, o encerramento conserva as origens e o relógio inseguro não mede espera', async t => {
  const f = fixture(t);
  f.begin();
  const failure = await coordinate(f, 'falha', 'validation', 'validator', 'failed');
  await coordinate(f, 'esperar', 'validation', 'validator', 'waiting');
  const review = await coordinate(f, 'revisar', 'review', 'reviewer', 'waiting');
  await coordinate(f, 'fim', 'closure', 'coordinator', 'passed');
  const row = await server(t, f).row();
  assert.deepEqual([row.summary.group, row.summary.waitingSince], ['closed', null]);
  assert.deepEqual(row.pendingCoordination, [failure, review]);
  const cut = structuredClone(read(f));
  const options = { alias: 'D1', generation: review.generation };
  const open = monitor.projectProduction(cut, options);
  assert.equal(open.summary.waitingSince, failure.at);
  const index = review.generation - 1;
  cut.frames[index].value.transition.at = cut.transitions[index].at = '2000-01-01T00:00:00.000Z';
  const uncertain = monitor.projectProduction(cut, options);
  assert.deepEqual([uncertain.summary.coverage, uncertain.summary.waitingSince], ['partial', null]);
  assert.deepEqual(uncertain.pendingCoordination, [failure, review].map(event => ({ ...event, at: null })));
});

for (const [event, state, pending] of [
  ['reserve', 'reserved', true], ['start', 'running', true], ['ready', 'ready', false],
]) test('G06 · ressalva administrativa no Monitor e no Progress após ' + event, async t => {
  const f = fixture(t);
  f.begin();
  await appendProduction(f.root, f.runId, {
    type: 'plan', revision: 1, previous: null, status: 'confirmed', reason: 'Conferência manual',
    authorization: digest('aprovação do plano'),
    tasks: [{ id: 'A', title: 'Conferir total', phase: 'implementation', role: 'developer', dependsOn: [], criteria: [] }],
  });
  await appendProduction(f.root, f.runId, { type: event, revision: 1, task: 'A' });
  const result = await track(f.root, f.runId, ['fim', 'closure', 'coordinator', 'passed'],
    async () => ({ workspaceId: 'ws-original', monitor: true }));
  assert.deepEqual([result.status, result.generation], ['ok', 4]);
  const cut = read(f);
  const plan = progressPlan(cut);
  const row = await server(t, f).row();
  const { summary } = row;
  assert.deepEqual([row.generation, summary.group, summary.outcome, row.deliveredAt, row.tasks[0].state],
    [4, 'closed', 'open', null, state]);
  assert.deepEqual([!!plan.preventFinish, plan.detail.includes('impedimento pendente')], [pending, pending]);
  assert.equal(summary.next.verb === 'blocked' && summary.next.reason === 'correction', pending);
  if (pending) assert.deepEqual(summary.reasons, [summary.next]);
});

function sliceEvidence(detail) {
  const { frame } = detail.live;
  const { production } = detail;
  assert.ok(production, 'Qualidade precisa do plano nativo no corte ' + frame.generation);
  const [slice] = frame.slices;
  const task = production.tasks.find(t => t.id === slice.key);
  assert.ok(task);
  const rows = production.evidence.filter(e => e.task === task.id);
  const criteria = rows.filter(e => e.criterion !== null);
  const unit = rows.find(e => e.criterion === null);
  assert.ok(unit?.trace, 'O aceite agregado não identifica as provas da fatia');
  const steps = new Map(unit.trace.map(s => [s.stage, s]));
  assert.deepEqual([...steps.keys()].sort(), [...stages].sort());
  assert.equal(unit.trace.length, steps.size);
  for (const step of unit.trace) {
    if (step.point) assert.ok(step.point.generation <= frame.generation);
    if (step.job) {
      const job = frame.jobs.find(j => j.key === step.job);
      assert.equal(job?.stage, step.stage === 'security' ? 'validate' : step.stage);
      if (['RED', 'GREEN'].includes(step.stage)) assert.equal(job.slice, slice.key);
    }
    if (step.status === 'missing') assert.equal(step.proof, null);
    if (step.status === 'accepted') {
      assert.match(step.proof, opaque);
      assert.match(step.revision, opaque);
      assert.ok(step.point);
    }
  }
  return { task, criteria, unit, steps, statuses: stages.map(key => steps.get(key).status) };
}

test('C09 · Qualidade nativa por critério no replay, do RED produzido ao recibo, sem antecipar pareceres', async t => {
  const f = fixture(t);
  f.plan.demand.criteria = [marker + '-A', marker + '-B'];
  f.begin();
  f.wave('next');
  propose(f, f.state().jobs.at(-1), assertion(f, 'slice') +
    "\ntest('" + marker + "-B', () => assert.ok(value > 0));");
  const proposed = f.wave('resume');
  accept(f, proposed.slices);
  f.wave('next');
  propose(f, f.state().jobs.at(-1), green);
  const integrated = f.wave('resume');
  assert.equal(integrated.slices[0].state, 'integrated');
  reviewAndValidate(f, 2);
  const approved = f.wave('resume');
  assert.equal(approved.nextAction, 'promote');
  assert.equal(f.run('promote').code, 0);
  const api = server(t, f);
  const row = await api.row();
  assert.equal(row.summary.outcome, 'delivered');
  assert.equal(Object.hasOwn(row, 'evidence'), false);
  const detail = (generation, enabled) => api.detail(row.target, generation, enabled);
  const original = await detail(integrated.generation, false);
  assert.equal(Object.hasOwn(original, 'production'), false);
  assert.equal(original.live.frame.integrated, 1);
  const replay = await detail(integrated.generation);
  assert.deepEqual(replay.live.frame, original.live.frame);
  const middle = sliceEvidence(replay);
  const red = sliceEvidence(await detail(proposed.generation));
  const prior = sliceEvidence(await detail(approved.generation));
  const final = await detail(row.generation);
  const end = sliceEvidence(final);
  // A entrega não apaga a onda da tarefa. A relação de uma fatia não deve
  // vazar para as tarefas globais.
  const known = live => live.frame.waves.filter(w => w.slices.includes('A')).map(w => w.key);
  assert.deepEqual(known(final.live), ['W1']);
  assert.deepEqual(row.tasks.find(t => t.id === 'A').waves, known(final.live));
  assert.deepEqual(final.live.row.tasks.find(t => t.id === 'A').waves, known(final.live));
  assert.ok(row.tasks.filter(t => t.id !== 'A').every(t => !t.waves?.length));
  assert.deepEqual(red.statuses, ['produced', ...Array(7).fill('missing')]);
  assert.ok(red.criteria.every(c => c.proof === null));
  assert.equal(red.unit.proof, null);
  assert.deepEqual(middle.statuses, ['accepted', 'accepted', 'accepted', ...Array(5).fill('missing')]);
  assert.deepEqual(middle.criteria.map(e => e.criterionNumber).sort(), [1, 2]);
  assert.equal(new Set(middle.criteria.map(e => e.criterion)).size, 2);
  for (const e of middle.criteria) {
    assert.match(e.criterion, opaque);
    assert.match(e.proof, opaque);
  }
  assert.deepEqual(middle.criteria.map(e => e.criterion), red.criteria.map(e => e.criterion));
  assert.deepEqual(end.criteria, middle.criteria);
  assert.match(middle.unit.proof, opaque);
  for (const stage of ['RED', 'GREEN']) {
    const step = middle.steps.get(stage);
    assert.ok(step.job);
    assert.deepEqual(step.changes, { authorized: 1, outside: 0 });
  }
  assert.equal(middle.steps.get('RED').proof, red.steps.get('RED').proof);
  assert.deepEqual(prior.statuses, [...Array(7).fill('accepted'), 'missing']);
  assert.deepEqual(end.statuses, Array(8).fill('accepted'));
  const revision = end.steps.get('integration').revision;
  for (const stage of stages.slice(3)) assert.equal(end.steps.get(stage).revision, revision);
  assert.equal(end.steps.get('security').job, end.steps.get('validate').job);
  assert.deepEqual(end.steps.get('promote').point, final.balance.receipt);
  const serialized = JSON.stringify(final.production);
  assert.doesNotMatch(serialized, /privado-criterio|filtro\.mjs|filtro\.test|reviewer-offline|simples-011|\.factory|exec-/);
  const state = f.state();
  for (const raw of [state.current.digest, ...state.jobs.flatMap(j => [j.assignmentId, j.proofDigest]).filter(Boolean)])
    assert.ok(!serialized.includes('"' + raw + '"'), 'Não publicar chaves privadas nem digests de origem');
  const future = structuredClone(replay);
  future.production.evidence.find(e => e.trace).trace.find(s => s.stage === 'RED').point.generation = row.generation;
  assert.equal(DetailReplySchema.safeParse({ version: 1, ok: true, data: future }).success, false);
});

test('C09 · recusa de segurança, retirada da revisão anterior e revalidação sem crédito herdado', t => {
  const f = fixture(t);
  const [job] = sharedGreen(f);
  propose(f, job, green);
  f.wave('resume');
  function validate(reject) {
    f.wave('next');
    for (const review of f.state().jobs.slice(-2)) f.reply(review, 'PASS', { findings: [] });
    f.wave('resume');
    f.wave('next');
    const validator = f.state().jobs.at(-1);
    const gates = Object.fromEntries(gateNames.map(k => [k, { status: 'PASS', evidence: marker }]));
    if (reject) gates.security = { status: 'FAIL', origin: 'CODIGO', evidence: marker };
    const finding = { priority: 1, file_path: 'filtro.mjs', title: marker, body: marker,
      confidence: 1, line_start: 1, line_end: 1 };
    f.reply(validator, reject ? 'FAIL' : 'PASS', { findings: reject ? [finding] : [], gates });
    assert.equal(collect(f, validator).code, 0);
  }
  validate(true);
  const failed = f.wave();
  assert.equal(failed.nextAction, 'request');
  assert.equal(f.run('request', 'GREEN', 'slice', marker).code, 0);
  const reopened = read(f).snapshot.version;
  propose(f, f.state().jobs.at(-1), green + 'export default value;\n');
  f.wave('resume');
  validate(false);
  const approved = f.wave('resume');
  assert.equal(approved.nextAction, 'promote');
  const cut = read(f);
  function evidence(generation) {
    const options = { alias: 'D1', generation };
    const frame = monitor.projectMonitor(cut, options);
    const production = monitor.projectProduction(cut, { ...options, evidence: true });
    assert.ok(production.evidence?.length, 'Projeção nativa precisa identificar a revisão e o resultado de cada controle');
    assert.doesNotMatch(JSON.stringify(production.evidence), /privado-criterio|filtro\.mjs/);
    return sliceEvidence({ live: { frame }, production });
  }
  const rejected = evidence(failed.generation);
  assert.deepEqual(rejected.statuses.slice(-3), ['rejected', 'rejected', 'missing']);
  assert.equal(rejected.task.accepted, 1);
  const stale = evidence(reopened);
  assert.equal(stale.task.accepted, 0);
  assert.equal(stale.criteria[0].proof, null);
  assert.equal(stale.unit.proof, null);
  for (const key of ['integration', 'review-technical', 'review-requirements'])
    assert.equal(stale.steps.get(key).status, 'invalid');
  const repaired = evidence(approved.generation);
  assert.deepEqual(repaired.statuses, [...Array(7).fill('accepted'), 'missing']);
  assert.equal(repaired.criteria[0].criterion, rejected.criteria[0].criterion);
  assert.notEqual(repaired.criteria[0].proof, rejected.criteria[0].proof);
  assert.notEqual(repaired.steps.get('validate').revision, rejected.steps.get('validate').revision);
  assert.notEqual(repaired.steps.get('review-technical').job, rejected.steps.get('review-technical').job);
});

test('C18 · proposta inválida após reserva comprova ausência, sem atribuir veto de política', async t => {
  const f = fixture(t);
  f.begin();
  // A própria guarda do despacho detecta o manifesto no intervalo entre reserva e envio.
  const id = assignmentId('RED', 'slice', 1);
  const path = proposalPath({ runId: f.runId, assignmentId: id });
  put(join(f.root, path, 'manifest.json'), { marker });
  f.wave('next', 'PROPOSAL_INVALID');
  assert.equal(f.starts().length, 0);
  const [attempt] = f.state().jobs;
  assert.equal(attempt.absenceProof.kind, 'not-invoked');
  const row = await server(t, f).row();
  assert.equal(row.summary.next.verb, 'retry');
  assert.equal(row.veto, null,
    'A ausência comprovada não identifica o motivo do impedimento');
});

test('R16/R27 · catálogo v1 diferencia workspace inacessível de vazio comprovado sem vazar a origem', async t => {
  const f = fixture(t);
  const api = server(t, f);
  const view = page => [page.rows.length, page.partial, page.unavailable, page.cursor];
  assert.deepEqual(view(await api.catalog()), [0, false, 0, null]);
  let checks = 0;
  api.workspaces.ref = () => ({ async refresh() { checks++; throw Error('privado-refresh'); } });
  const failed = await api.catalog();
  assert.equal(checks, 2);
  assert.doesNotMatch(JSON.stringify(failed), /privado-refresh|ws-original|Orla|\.factory|simples-011/);
  assert.equal(Object.hasOwn(failed, 'initial'), false);
  assert.deepEqual(view(failed), [0, true, 1, null],
    'As duas falhas de confirmação da mesma origem não podem autorizar o diagnóstico empty');
});

test('C10 · alteração fora da proposta é recusada sem publicar o arquivo nem o diagnóstico', t => {
  const f = fixture(t);
  f.begin();
  f.wave('next');
  const [red] = f.state().jobs;
  put(join(f.root, 'fora-privado.mjs'), 'export const segredo = 7;\n');
  f.reply(red, 'BLOCKED', { evidence: marker });
  collect(f, red);
  const cut = read(f);
  const [job] = cut.snapshot.value.jobs;
  assert.equal(job.diagnostic?.failureKind, 'UNEXPECTED_CHANGE');
  assert.deepEqual(job.delta, ['fora-privado.mjs']);
  const production = monitor.projectProduction(cut, { alias: 'D1', evidence: true });
  const step = production.evidence?.find(e => e.task === 'A' && e.criterion === null)?.trace
    ?.find(s => s.stage === 'RED');
  assert.deepEqual([step?.status, step?.changes], ['rejected', { authorized: 0, outside: 1 }]);
  assert.doesNotMatch(JSON.stringify(production), /fora-privado|privado-criterio|segredo|Unexpected change/);
});

test('C18 · veto por limite anterior à reserva distingue a restrição atual do orçamento inicial', async t => {
  const f = fixture(t);
  f.begin();
  const api = server(t, f);
  const initial = await api.row();
  const reduced = initial.initialLimit - 2;
  put(f.configFile, { ...f.config, restrictions: { ...f.config.restrictions, limit: reduced } });
  f.wave('next', 'ROUTING_LIVE_VETO');
  assert.equal(f.state().jobs.length, 0);
  assert.equal(f.starts().length, 0);
  const held = await api.row();
  assert.deepEqual([held.initialLimit, held.remaining], [initial.initialLimit, initial.remaining]);
  assert.equal(held.veto, 'limit',
    'A restrição observada pelo motor precisa chegar à carteira mesmo sem tentativa');
  assert.ok(held.generation > initial.generation);
  assert.deepEqual(f.state().liveVeto, { generation: held.generation, reason: 'limit' });
  put(f.configFile, f.config);
  f.wave('next');
  const resumed = await api.row();
  assert.equal(resumed.veto, null);
  assert.equal(resumed.initialLimit, initial.initialLimit);
  const cut = read(f);
  const past = generation => monitor.projectProduction(cut, { alias: 'D1', generation }).veto;
  assert.equal(past(initial.generation), null);
  assert.equal(past(held.generation), 'limit');
});

test('C18 · o motivo persistido em duas gerações só vale no corte em que foi observado', t => {
  const f = fixture(t);
  f.begin();
  const store = openRun(f.root, f.runId);
  for (let i = 1; i <= 2; i++) store.save(store.read().value, i);
  // Fronteira da projeção. O dublê conserva o último registro também no
  // quadro seguinte, sem publicar nenhuma mudança de política na fixture.
  const cut = structuredClone(read(f));
  for (const frame of cut.frames.slice(1)) frame.value.liveVeto = { generation: 2, reason: 'capacity' };
  cut.snapshot = cut.frames.at(-1);
  const veto = generation => monitor.projectProduction(cut, { alias: 'D1', generation }).veto;
  assert.deepEqual([veto(1), veto(2), veto(3)], [null, 'capacity', null]);
});

test('R21 · ondas da fatia antes do primeiro envio e durante a reserva sem agente ativo', async t => {
  const f = fixture(t);
  f.begin();
  f.wave('next');
  const api = server(t, f);
  const row = await api.row();
  const actual = [];
  for (const generation of [2, 3]) {
    const { live } = await api.detail(row.target, generation);
    assert.deepEqual(live.frame.waves.map(w => [w.key, w.slices]), [['W1', ['A']]]);
    const task = live.row.tasks.find(t => t.id === 'A');
    actual.push([task.state, task.agent, task.waves]);
  }
  assert.deepEqual(actual, [['ready', null, ['W1']], ['reserved', null, ['W1']]]);
});
