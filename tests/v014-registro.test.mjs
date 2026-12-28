import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { fixture, put } from './v011-config.test.mjs';
import { listMonitorRuns, readMonitorRun } from '../core/monitor-reader.mjs';
import { openRun } from '../core/store.mjs';

test('0.14.2 · provas sem demanda não habilitam o fluxo controlado', async t => {
  const f = fixture(t);
  const orphan = join(f.root, '.factory/runs/abertura-android/quality.json');
  put(orphan, { status: 'PASS' });
  assert.deepEqual(listMonitorRuns(f.root), []);
  assert.throws(() => readMonitorRun(f.root, 'abertura-android'), { code: 'MISSING' });
  const result = f.run('track', 'check');
  assert.equal(result.code, 1);
  assert.equal(result.body?.error, 'REGISTRATION_REQUIRED');
  const { requireRegistration } = await import('../core/registration.mjs');
  assert.throws(() => requireRegistration(f.root, 'abertura-android'), /REGISTRATION_REQUIRED/);
  assert.deepEqual(JSON.parse(fs.readFileSync(orphan)), { status: 'PASS' });
  assert.deepEqual(listMonitorRuns(f.root), []);
});

test('coordenação · somente o alvo visível inicia, retoma sem duplicar e guarda o resultado offline', async t => {
  const f = fixture(t);
  f.begin();
  const { track } = await import('../core/registration.mjs');
  const visible = async () => ({ workspaceId: 'ws-visible', monitor: true });
  const missing = async () => { throw Error('detalhe privado'); };
  const event = ['fix-1', 'implementation', 'developer', 'running'];
  const call = (args, probe = visible) => track(f.root, f.runId, args, probe);
  assert.equal((await call(event, missing)).error, 'WORKSPACE_UNAVAILABLE');
  assert.equal(readMonitorRun(f.root, f.runId).snapshot.version, 1);
  const first = await call(event);
  assert.equal(first.generation, 2);
  assert.equal((await call(event)).generation, 2);
  assert.equal((await call(['fix-1', 'review', 'reviewer', 'running'])).error, 'EVENT_CONFLICT');
  const local = await call(['review-1', 'review', 'reviewer', 'passed'], missing);
  assert.equal(local.generation, 3);
  assert.ok(local.warnings.includes('VISIBILITY_LOST'));
  const paused = await call(['check'], async () => ({ workspaceId: 'ws-visible', monitor: false }));
  assert.ok(paused.warnings.includes('VISIBILITY_LOST'));
  await call(['done', 'closure', 'coordinator', 'passed']);
  const report = await call(['history'], missing);
  assert.deepEqual(report.history.map(e => e.key), ['fix-1', 'review-1', 'done']);
  assert.equal(report.generation, 4);
  assert.equal((await call(['restart', ...event.slice(1)])).error, 'RUN_CLOSED');
  assert.equal(listMonitorRuns(f.root).length, 1);
  const tip = readMonitorRun(f.root, f.runId).snapshot;
  assert.equal(tip.value.coordination.stage, 'closure');
  assert.equal(tip.value.jobs.length, 0);
  assert.equal(tip.value.delivery, undefined);
  assert.throws(() => openRun(f.root, f.runId).save({ ...tip.value,
    coordination: { ...tip.value.coordination, role: 'private', generation: 5 } }, 4));
});

test('fluxo real · abertura confirma o leitor e avisa sobre plugin ausente antes de qualquer envio', t => {
  const f = fixture(t);
  Object.assign(f.plan.routing, { kind: 'real', dataClass: 'internal' });
  for (const target of f.config.targets) target.allowedData = ['internal'];
  f.env.FABRICA_ROUTING_DATA_CLASS = 'internal';
  put(f.configFile, f.config);
  const opened = f.cli('run', f.root, put(f.planFile, f.plan));
  assert.equal(opened.code, 0);
  assert.ok(opened.body.warnings.includes('VISIBILITY_LOST'));
  assert.equal(readMonitorRun(f.root, f.runId).snapshot.version, 1);
  assert.equal(f.starts().length, 0);
  const started = f.run('track', 'begin', 'implementation', 'developer', 'running');
  assert.equal(started.code, 0);
  assert.equal(f.cli('wave', 'next', f.root, f.runId).body.error, 'COORDINATED_RUN');
  assert.equal(f.starts().length, 0);
});

test('reserva real · o projeto arquivado depois da consulta inicial não recebe envio', t => {
  const f = fixture(t);
  Object.assign(f.plan.routing, { kind: 'real', dataClass: 'internal' });
  for (const target of f.config.targets) target.allowedData = ['internal'];
  f.env.FABRICA_ROUTING_DATA_CLASS = 'internal';
  put(f.configFile, f.config);
  f.begin();
  f.mock.archiveAfterCheck = true;
  const result = f.cli('wave', 'next', f.root, f.runId);
  assert.equal(result.body.error, 'ROUTING_IDENTITY_UNVERIFIED');
  assert.equal(f.starts().length, 0);
});

test('versão · pasta externa exige vínculo com a mesma identidade física e a cadeia íntegra', async t => {
  const f = fixture(t);
  f.begin();
  const { requireRegistration, track } = await import('../core/registration.mjs');
  const ext = join(f.dir, 'version');
  fs.mkdirSync(ext);
  const check = () => requireRegistration(ext, f.runId, f.root);
  assert.throws(check, /REGISTRATION_REQUIRED/);
  const link = () => track(f.root, f.runId, ['link', ext], async () => ({ workspaceId: 'ws', monitor: true }));
  assert.equal((await link()).generation, 2);
  assert.equal((await link()).generation, 2);
  assert.equal(check().snapshot.version, 2);
  fs.renameSync(ext, ext + '-old');
  fs.mkdirSync(ext);
  assert.throws(check, /REGISTRATION_REQUIRED/);
  fs.appendFileSync(join(f.runDir, 'checkpoints/1/checkpoint.json'), '!');
  assert.throws(() => requireRegistration(f.root, f.runId), /REGISTRATION_REQUIRED/);
});

test('coordenação · dois workspaces na mesma raiz exigem contexto visível e inequívoco', t => {
  const f = fixture(t);
  f.begin();
  put(f.mock.sessions, { created: true, workspaceId: 'ws-secundario', cwd: f.root });
  f.env.PASEO_WORKSPACE_ID = 'ws-ausente';
  assert.equal(f.run('track', 'check').body.error, 'WORKSPACE_UNAVAILABLE');
  f.env.PASEO_WORKSPACE_ID = 'ws-secundario';
  assert.equal(f.run('track', 'check').body.workspaceId, 'ws-secundario');
  put(f.mock.sessions, { created: true, workspaceId: 'ws-secundario', cwd: f.root, background: true });
  assert.equal(f.run('track', 'check').body.workspaceId, 'ws-original');
});
