import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { projectMonitor } from '../core/monitor.mjs';
import { readMonitorRun } from '../core/monitor-reader.mjs';
import { track } from '../core/registration.mjs';
import { fixture } from './v011-config.test.mjs';

test('Coordenação por geração preserva o vínculo, a privacidade, o histórico e as provas nativas', async t => {
  const f = fixture(t);
  f.begin();
  const record = args => track(f.root, f.runId, args, async () => ({ workspaceId: 'privado-ws', monitor: true }));
  const external = join(f.dir, 'privado-versao');
  mkdirSync(external);
  assert.equal((await record(['privado-chave', 'release', 'operator', 'running'])).generation, 2);
  assert.equal((await record(['link', external])).generation, 3);
  const cut = structuredClone(readMonitorRun(f.root, f.runId));
  const frame = generation => projectMonitor(cut, { alias: 'D8', generation });
  const native = frame(1);
  const event = { stage: 'release', role: 'operator', status: 'running', generation: 2 };
  assert.ok(!('coordination' in native.summary));
  assert.deepEqual(frame(2).summary.coordination, event);
  assert.deepEqual(frame(3).summary.coordination, event, 'o vínculo mantém a etapa registrada');
  assert.doesNotMatch(JSON.stringify(frame(3)), /privado/);
  const privateFields = { key: 'privado-chave', path: '/privado', user: 'privado', text: 'privado', id: 'privado' };
  // Exercitar a projeção isoladamente, sem publicar dados artificiais no armazenamento.
  const setLast = value => {
    cut.snapshot.value.coordination = cut.frames[2].value.coordination = { ...value, ...privateFields };
  };
  setLast(event);
  assert.doesNotMatch(JSON.stringify(frame(3)), /privado/);
  cut.snapshot.value.finished = cut.frames[2].value.finished = true;
  assert.ok(!('coordination' in frame(3).summary), 'o encerramento nativo tem precedência');
  cut.snapshot.value.finished = cut.frames[2].value.finished = false;
  for (const status of ['failed', 'waiting']) {
    setLast({ ...event, status, generation: 3 });
    assert.equal(frame(3).summary.group, 'blocked');
  }
  setLast({ ...event, status: 'passed', generation: 3 });
  assert.equal(frame(3).summary.group, 'normal');
  setLast({ stage: 'closure', role: 'coordinator', status: 'passed', generation: 3 });
  const end = frame(3);
  assert.equal(end.summary.group, 'closed');
  assert.equal(end.summary.outcome, 'open', 'encerramento coordenado não dá recibo de promoção');
  for (const key of ['integrated', 'slices', 'jobs', 'active', 'occupied']) assert.deepEqual(end[key], native[key]);
  for (const key of ['stage', 'role', 'status']) {
    setLast({ ...event, generation: 3, [key]: 'privado' });
    assert.throws(() => frame(3), { code: 'INVALID' });
  }
});
