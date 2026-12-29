import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { view } from '../core/factory-wave.mjs';
import { put } from './v011-config.test.mjs';
import { assertion, propose } from './v011-integration.test.mjs';
import { coordinator, detail, latest, question, reader, title } from './v013-conducao.test.mjs';

function readOnly(c, args) {
  const local = c.invoke(args, null);
  const linked = c.invoke(args);
  assert.deepEqual(local.commands, []);
  assert.deepEqual(linked.commands, [], args[0] + ' é consulta');
  assert.equal(local.result.code, 0, args[0]);
  assert.deepEqual(linked.result, local.result);
  return linked.result.body;
}

function reports(c) {
  const { f, run, wave } = c;
  const snapshot = reader(f).read();
  const report = readOnly(c, run('report')).result;
  assert.equal(report.generation, snapshot.version);
  assert.equal(report.nextAction, view(snapshot).nextAction);
  assert.ok(report.metrics && report.pending.length);
  assert.equal(report.pending[0].id, latest(f, 'RED').assignmentId);
  const meta = { from: report.window.started, to: report.window.cutoff, target: 'demo',
    source: 'motor', observer: 'equipe', runId: 'ensaio01' };
  const exported = readOnly(c, run('report', '--f9', put(join(f.dir, 'meta.json'), meta)));
  assert.equal(exported.records[0].summary.runId, meta.runId);
  assert.equal(exported.records[0].kind, 'drill');
  assert.doesNotMatch(JSON.stringify([report, exported]), /FABRICA_PROGRESS|panelRoot|reported just now/);
  readOnly(c, ['balance', put(join(f.dir, 'balance.json'), exported)]);
  readOnly(c, wave('status'));
  readOnly(c, run('summary'));
  readOnly(c, run('status'));
  readOnly(c, ['config', 'validate']);
  const query = { version: 2, assignment: 'RED', sliceId: 'slice', dataClass: 'synthetic' };
  const routing = ['routing', 'simulate', f.root, f.runId, put(join(f.dir, 'query.json'), query)];
  const simulation = c.invoke(routing);
  assert.deepEqual(simulation.commands, []);
  assert.equal(simulation.result.code, 0);
  assert.deepEqual(reader(f).read(), snapshot);
}

function explicit(t) {
  const c = coordinator(t, 'recover');
  const { f, open, invoke, legacy, run } = c;
  f.plan.demand.questions = [question];
  put(f.planFile, f.plan);
  const legacyOpen = invoke(open, legacy);
  assert.deepEqual(legacyOpen.commands, ['show', 'ticket']);
  assert.deepEqual(legacyOpen.writes, [detail(c, true)]);
  assert.deepEqual(legacyOpen.result.body.warnings, []);
  const local = invoke(run('resume'), null).result;
  const failed = invoke(run('resume'), legacy, 'partial');
  assert.deepEqual(failed.commands, ['show']);
  assert.deepEqual(failed.result, { ...local, body: { ...local.body, warnings: ['PROGRESS_UNAVAILABLE'] } });
  const malformed = invoke(run('resume'), { ...legacy, version: 2 });
  assert.deepEqual(malformed.commands, []);
  assert.deepEqual(malformed.result, local);
  assert.deepEqual(f.starts(), []);
}

test('A ausência de vínculo ou falha do painel preserva o fluxo, o relatório local e a compatibilidade', t => {
  const c = coordinator(t);
  const { f, binding, run, wave, invoke } = c;
  const opened = invoke(c.open, null, 'missing');
  assert.equal(opened.result.code, 0);
  assert.deepEqual(opened.events, []);
  c.pin();
  const snapshot = reader(f).read();
  const resume = run('resume');
  const control = invoke(resume, null, 'missing');
  assert.equal(control.result.code, 0);
  assert.deepEqual(control.events, []);
  assert.deepEqual(invoke(resume, binding, 'missing').result, control.result);
  const partial = invoke(resume, binding, 'partial');
  assert.deepEqual(partial.commands, ['show'], 'a retomada vinculada deve conferir o painel incompleto');
  assert.deepEqual(partial.result, control.result);

  const duplicate = '{"ticket":"T07",' + JSON.stringify(binding).slice(1);
  for (const context of [c.legacy, { ...binding, edition: 'open' }, { ...binding, edition: '0'.repeat(64) },
    { ...binding, marker: undefined }, { ...binding, extra: 1 }, duplicate]) {
    const ignored = invoke(resume, context);
    assert.deepEqual(ignored.commands, []);
    assert.deepEqual(ignored.result, control.result);
  }

  const timeout = invoke(resume, binding, 'timeout');
  assert.deepEqual(timeout.commands, ['show']);
  assert.equal(timeout.events.filter(e => e.op === 'timeout').length, 1);
  assert.deepEqual(timeout.result, control.result);
  const lost = invoke(resume, binding, 'lost');
  assert.deepEqual(lost.commands, ['show', 'ticket']);
  assert.deepEqual(lost.result, control.result);
  assert.deepEqual(lost.writes, [detail(c)]);
  const reconnected = invoke(resume, binding, 'ok', lost.writes[0]);
  assert.deepEqual(reconnected.commands, ['show']);
  assert.deepEqual(reconnected.result, control.result);
  assert.deepEqual(reader(f).read(), snapshot);
  assert.deepEqual(f.starts(), []);

  const race = invoke(resume, binding, 'race');
  assert.deepEqual(race.commands, ['show'], 'descartar a geração superada durante show');
  const winner = reader(f).read();
  assert.equal(winner.version, snapshot.version + 1);
  assert.deepEqual(winner.value.jobs, []);
  assert.equal(f.starts().length, 0);

  const next = invoke(wave('next'), binding, 'partial');
  assert.deepEqual(next.commands, ['show']);
  assert.equal(next.result.code, 0);
  assert.deepEqual(next.result.body.result, view(reader(f).read()));
  reports(c);
  const job = latest(f, 'RED');
  const collect = run('collect', job.assignmentId);
  propose(f, job, assertion(f, job.sliceId));
  const receipt = invoke(collect, binding, 'lost');
  assert.deepEqual(receipt.commands, ['show', 'ticket']);
  assert.equal(receipt.result.code, 0);
  assert.equal(receipt.result.body.status, 'completed');
  assert.deepEqual(receipt.result, invoke(collect, null).result);
  const after = view(reader(f).read());
  assert.deepEqual([after.remaining, after.occupied, f.starts().length], [19, 0, 1]);
  assert.equal(invoke(wave('resume'), binding, 'partial').result.code, 0);
  assert.equal(view(reader(f).read()).nextAction, 'accept');
  assert.equal(f.starts().length, 1);
  explicit(t);
});

test('Um transporte que ignora o primeiro cancelamento não impede a CLI de encerrar', t => {
  const c = coordinator(t);
  const { f, invoke, run } = c;
  assert.equal(invoke(c.open, null).result.code, 0);
  c.pin();
  const before = reader(f).read();
  const { result, commands, events } = invoke(run('resume'), c.binding, 'stubborn');
  assert.deepEqual(commands, ['show']);
  assert.deepEqual([result.code, result.body.result.status, result.body.warnings], [130, 'interrupted', []]);
  assert.deepEqual(reader(f).read(), before);
  assert.deepEqual(f.starts(), []);
  assert.deepEqual(events.filter(e => e.op === 'abort' || e.op === 'closed'),
    [{ op: 'abort' }, { op: 'closed', signal: 'SIGKILL' }],
    'o transporte deve encerrar antes da saída de segurança da simulação');
});

test('Configuração explícita inválida preserva o aviso anterior sem autorizar publicação automática', t => {
  const c = coordinator(t, 'advance');
  const { f, invoke, run, legacy } = c;
  f.plan.demand.questions = [question];
  put(f.planFile, f.plan);
  const invalid = invoke(c.open, { root: f.root, runId: f.runId, title });
  assert.deepEqual(invalid.commands, []);
  assert.deepEqual([invalid.result.code, invalid.result.body.result.nextAction], [0, 'answer']);
  c.pin();
  const before = reader(f).read();
  const resume = run('resume');
  const local = invoke(resume, null);
  assert.deepEqual(local.commands, []);
  assert.deepEqual(local.result.body.warnings, []);
  assert.deepEqual(invalid.result.body.result, local.result.body.result);
  const partial = invoke(resume, { ...c.binding, marker: undefined });
  assert.deepEqual(partial.commands, []);
  assert.deepEqual(partial.result, local.result);
  const repeated = invoke(resume, '{"ticket":"T07",' + JSON.stringify(c.binding).slice(1));
  assert.deepEqual(repeated.commands, []);
  assert.deepEqual(repeated.result, local.result, 'reserva v2 duplicada deve ser recusada sem aviso legado');
  const duplicate = invoke(resume, '{"ticket":"T07",' + JSON.stringify(legacy).slice(1));
  assert.deepEqual(duplicate.commands, []);
  assert.deepEqual(reader(f).read(), before);
  assert.deepEqual(f.starts(), []);
  assert.deepEqual(invalid.result.body.warnings, ['PROGRESS_UNAVAILABLE']);
  assert.deepEqual(duplicate.result, { ...local.result,
    body: { ...local.result.body, warnings: ['PROGRESS_UNAVAILABLE'] } });
});

test('Publicar o veto anterior à reserva no mesmo resume com vínculo automático', t => {
  const c = coordinator(t, 'advance');
  const { f } = c;
  f.mock.panel = { runId: f.runId };
  f.begin();
  c.pin();
  f.config.restrictions.limit = 18;
  put(f.configFile, { ...f.config, autonomy: 'advance' });
  const { result, writes } = c.invoke(c.run('resume'));
  const state = f.state();
  assert.equal(result.body.error, 'ROUTING_LIVE_VETO');
  assert.deepEqual(state.liveVeto, { generation: state.generation, reason: 'limit' });
  assert.deepEqual(f.starts(), []);
  assert.deepEqual(writes, [detail(c)]);
  assert.match(writes[0], /veto por limite/i);
});
