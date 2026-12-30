import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixture } from './v011-config.test.mjs';
import { digest } from '../core/factory-config.mjs';
import { openRun } from '../core/store.mjs';
import { readMonitorRun } from '../core/monitor-reader.mjs';
import { projectMonitor, projectProduction } from '../core/monitor.mjs';
import { accept, assertion, green, propose } from './v011-integration.test.mjs';

const url = new URL('../core/production.mjs', import.meta.url);
const task = { id: 'interno', title: 'Preparar conferência', role: 'developer', phase: 'implementation',
  dependsOn: [], criteria: ['um', 'dois'] };
const plan = { type: 'plan', key: 'plano', revision: 1, previous: null, status: 'confirmed',
  tasks: [task], title: 'Conferência', authorization: digest('decisão'), reason: 'Plano inicial' };

test('O leitor rejeita reescrita de fatos de produção publicados em geração anterior', t => {
  const f = fixture(t);
  f.begin();
  const store = openRun(f.root, f.runId);
  const { value } = store.read();
  const production = { version: 1, mode: 'manual', events: [{ ...structuredClone(plan), generation: 2 }] };
  store.save({ ...value, production }, 1);
  const saved = store.read();
  saved.value.production.events[0].title = 'Adulterado';
  assert.throws(() => store.save(saved.value, 2));
  assert.equal(store.read().version, 2);
});

test('Publicação manual persiste uma geração por chave e rejeita conflito', async t => {
  const f = fixture(t);
  f.begin();
  const store = openRun(f.root, f.runId);
  const { appendProduction } = await import(url);
  const publish = event => appendProduction(f.root, f.runId, event);
  assert.deepEqual(await publish(plan), { generation: 2 });
  const start = { type: 'start', revision: 1, task: task.id };
  assert.deepEqual(await publish(start), { generation: 3 });
  assert.deepEqual(await publish({ ...start }), { generation: 3 });
  assert.deepEqual(await publish(structuredClone(plan)), { generation: 2 });
  await assert.rejects(publish({ ...plan, title: 'Outro' }), { message: 'EVENT_CONFLICT' });
  const { value, version } = store.read();
  assert.equal(version, 3);
  assert.deepEqual(value.production.events.map(e => e.generation), [2, 3]);
  const cut = readMonitorRun(f.root, f.runId);
  assert.equal(cut.snapshot.version, 3);
  assert.equal(cut.snapshot.value.production.events[0].title, plan.title);
  assert.equal(projectMonitor(cut, { alias: 'D1' }).jobs.length, 0);
});

test('Uma revisão que só acrescenta tarefa mantém o trabalho em curso e o bloqueio, sem criar outro aceite', async t => {
  const f = fixture(t);
  f.begin();
  const { appendProduction } = await import(url);
  const publish = event => appendProduction(f.root, f.runId, event);
  const tasks = ['a', 'b'].map(id => ({ ...task, id, title: 'Conferir ' + id }));
  await publish({ ...plan, tasks });
  await publish({ type: 'start', task: 'a', revision: 1 });
  await publish({ type: 'start', task: 'b', revision: 1 });
  await publish({ type: 'block', reason: 'proof', task: 'b', revision: 1 });
  await publish({ ...plan, tasks: [...tasks, task], key: 'ampliar', previous: 1, revision: 2 });
  const row = projectProduction(readMonitorRun(f.root, f.runId), { alias: 'D1' });
  assert.deepEqual(row.tasks.map(t => t.state), ['running', 'blocked', 'planned']);
  assert.equal(row.summary.group, 'blocked');
});

test('A ordem de declaração do grafo nativo não muda a prontidão confirmada pelo motor', t => {
  const f = fixture(t, 2);
  const [first, second] = f.plan.slices;
  f.plan.slices = [{ ...second, dependsOn: [first.id] }, first];
  f.plan.demand.criteria.pop();
  f.begin();
  f.wave('next');
  propose(f, f.state().jobs.at(-1), assertion(f, first.id));
  accept(f, f.wave('resume').slices.filter(s => s.id === first.id));
  f.wave('next');
  propose(f, f.state().jobs.at(-1), green);
  assert.equal(f.wave('resume').slices[0].state, 'ready');
  const row = projectProduction(readMonitorRun(f.root, f.runId), { alias: 'D1' });
  assert.equal(row.tasks.find(task => task.id === 'A').state, 'ready');
});

test('Recusar grafo inválido, conteúdo privado, prova incompleta e mistura de modos sem avançar a geração', async t => {
  const f = fixture(t);
  f.begin();
  const { appendProduction } = await import(url);
  const publish = event => appendProduction(f.root, f.runId, event);
  const invalid = async event => assert.rejects(publish(event), { message: 'PRODUCTION_INVALID' });
  for (const change of [
    { tasks: [task, task] }, { tasks: [{ ...task, dependsOn: ['ausente'] }] },
    { tasks: [{ ...task, dependsOn: [task.id] }] }, { title: 'C:\\privado\\arquivo' },
    { prompt: 'privado' }, { generation: 4 }, { previous: 4 },
  ]) await invalid({ ...plan, ...change });
  assert.equal(f.state().generation, 1);
  await publish(plan);
  await publish({ type: 'start', task: task.id, revision: 1 });
  const accept = { type: 'accept', task: task.id, revision: 1, proof: digest('aceite') };
  await invalid({ ...accept, criterion: 'inexistente' });
  await invalid(accept);
  await invalid({ ...plan, key: 'revisao', previous: 1, revision: 2, authorization: undefined });
  assert.equal(f.state().generation, 3);
  const native = fixture(t);
  native.begin();
  native.wave('next');
  const before = native.state().generation;
  await assert.rejects(appendProduction(native.root, native.runId, plan), { message: 'NATIVE_EXECUTION' });
  assert.equal(native.state().generation, before);
});

test('R21 · plano parcial retira a prontidão sem liberar reserva ou bloqueio', async t => {
  const f = fixture(t);
  f.begin();
  const { appendProduction } = await import(url);
  const { progressPlan } = await import('../core/progress-projection.mjs');
  const publish = event => appendProduction(f.root, f.runId, event);
  const tasks = ['a', 'b', 'c'].map(id => ({ ...task, id, title: 'Conferir ' + id }));
  await publish({ ...plan, tasks });
  await publish({ type: 'ready', task: 'a', revision: 1 });
  await publish({ type: 'reserve', task: 'b', revision: 1 });
  await publish({ type: 'block', task: 'c', revision: 1, reason: 'proof' });
  const project = () => projectProduction(readMonitorRun(f.root, f.runId), { alias: 'D1' });
  const states = () => project().tasks.map(t => t.state);
  await publish({ ...plan, tasks, key: 'confirmar', revision: 2, previous: 1 });
  assert.deepEqual(states(), ['ready', 'reserved', 'blocked']);
  await publish({ ...plan, tasks, key: 'parcial', status: 'partial', revision: 3, previous: 2 });
  await assert.rejects(publish({ type: 'start', task: 'a', revision: 3 }), /PRODUCTION_INVALID/);
  assert.equal(project().complete, false);
  assert.deepEqual(states(), ['planned', 'reserved', 'blocked']);
  assert.match(progressPlan(readMonitorRun(f.root, f.runId)).units[0].detail, /planejada/);
  await publish({ ...plan, tasks, key: 'reconfirmar', revision: 4, previous: 3 });
  assert.deepEqual(states(), ['planned', 'reserved', 'blocked']);
  await publish({ type: 'ready', task: 'a', revision: 4 });
  assert.deepEqual(states(), ['ready', 'reserved', 'blocked']);
});
