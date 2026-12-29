import assert from 'node:assert/strict';
import { join } from 'node:path';
import test from 'node:test';
import { Paseo } from '../adapters/paseo.mjs';
import { factoryCommand } from '../core/factory-cli.mjs';
import { livePolicy } from '../core/factory-plan.mjs';
import { monitorHistory } from '../core/monitor-history.mjs';
import { readMonitorRun } from '../core/monitor-reader.mjs';
import { projectMonitor } from '../core/monitor.mjs';
import { confirmedSummary, progressEdition } from '../core/progress-projection.mjs';
import { grantTargets, revokeTargets } from '../core/project-grants.mjs';
import { projectCommand } from '../core/project-service.mjs';
import { routingDiagnostic } from '../core/routing-diagnostics.mjs';
import { openRun } from '../core/store.mjs';
import { fixture, put } from './v011-config.test.mjs';

function setup(t) {
  const f = fixture(t);
  for (const name of ['HOME', 'USERPROFILE', 'PASEO_HOME', 'PASEO_WORKSPACE_ID', 'FABRICA_ROUTING_HOST_ID',
    'FABRICA_ROUTING_DATA_CLASS', 'GIT_CEILING_DIRECTORIES', 'GIT_CONFIG_NOSYSTEM', 'GIT_CONFIG_GLOBAL']) {
    const old = process.env[name];
    process.env[name] = f.env[name];
    t.after(() => { if (old === undefined) delete process.env[name]; else process.env[name] = old; });
  }
  return f;
}

function register(f, effort) {
  const { id, ...base } = f.config.targets[0];
  const accountId = 'gestor';
  const actor = 'paseo:' + accountId;
  const localTargets = grantTargets(f.root, { accountId, expiresAt: new Date(Date.now() + 3600000).toISOString(),
    targets: [{ ...base, model: 'família/Alfa:2[v]', effort }] });
  const target = localTargets[0];
  const patch = { localTargets, profiles: { low: {
    restrictions: { allowedTargets: [id, 'alto', target.id] }, preferByAssignment: { RED: target.id },
  } } };
  const { revision } = projectCommand('read', f.root);
  const { previewId } = projectCommand('preview', f.root, { revision, patch }, actor);
  projectCommand('apply', f.root, { revision, patch, previewId, operationId: 'simular-reserva' }, actor);
  return target;
}

function offline(t, f, target) {
  const { provider, authority, mode, model, effort } = target;
  const execution = { executionId: 'sessao', cwd: f.root };
  const workspace = { workspaceId: 'ws-original', cwd: f.root };
  const requests = [];
  const observation = { ...execution, state: 'active', text: '', provider, mode, model, effort,
    ...(effort === null && { effortVerified: true }) };
  const methods = {
    listProviders: () => [{ provider, enabled: 'Enabled', status: 'available', defaultMode: mode }],
    listModels: () => [{ id: model, thinkingOptionIds: effort === null ? [] : [effort] }],
    authority: () => ({ authority }), resolveWorkspace: () => workspace, lookupWorkspace: () => workspace,
    start(request) { requests.push(this.runArguments(request)); return execution; },
    find: () => execution, inspect: () => observation,
  };
  for (const [key, method] of Object.entries(methods)) t.mock.method(Paseo.prototype, key, method);
  if (effort === null) {
    Paseo.prototype.effortProof = () => ({ version: '0.23.0', provider, model, omission: true, observedNull: true });
    t.after(() => { delete Paseo.prototype.effortProof; });
  }
  return { requests, observation };
}

for (const effort of ['medium', null]) test('C20/C33/C34/C37 · despacho e retomada de v4 com esforço ' +
  (effort ?? 'gerenciado'), async t => {
  const f = setup(t);
  const target = register(f, effort);
  const { requests, observation } = offline(t, f, target);
  const preview = f.preview();
  assert.ok(preview.eligibility.find(e => e.assignment === 'RED').targets.includes(target.id));
  assert.equal(f.begin().policyDigest, preview.policyDigest);
  assert.equal(f.state().routing.version, 4);
  const query = put(join(f.dir, 'consulta.json'), { version: 2, assignment: 'RED', sliceId: 'slice', dataClass: 'synthetic' });
  const simulation = await routingDiagnostic(['simulate', f.root, f.runId, query]);
  assert.equal(simulation.version, 4);
  assert.equal(simulation.decision?.selected, target.id);
  assert.equal(requests.length, 0);
  const wave = async verb => {
    const response = await factoryCommand(['wave', verb, f.root, f.runId]);
    assert.equal(response.error, null, verb);
  };
  await wave('next');
  assert.equal(requests.length, 1);
  assert.equal(requests[0][requests[0].indexOf('--model') + 1], target.model);
  assert.equal(requests[0].includes('--thinking'), effort !== null);
  const [job] = f.state().jobs;
  assert.equal(job.modeReceipt.target.id, target.id);
  assert.equal(job.modeReceipt.target.model, target.model);
  assert.equal(job.choice.effort, target.effort);
  Object.assign(observation, { state: 'completed', effort: 'other' });
  await wave('resume');
  assert.equal(f.state().jobs[0].state, 'unknown');
  await wave('next');
  Object.assign(observation, { state: 'active', effort });
  await wave('resume');
  assert.equal(requests.length, 1);
  const run = openRun(f.root, f.runId);
  const snapshot = run.read();
  assert.equal(snapshot.value.jobs[0].executionId, 'sessao');
  assert.equal(snapshot.value.jobs[0].executionProof.correlation, job.correlation);
  const cut = readMonitorRun(f.root, f.runId);
  assert.equal(progressEdition(run, snapshot), cut.edition);
  assert.equal(confirmedSummary(run, snapshot).stages.RED.slice, 'active');
  assert.equal(projectMonitor(cut, { alias: 'D1' }).occupied, 1);
  assert.ok(monitorHistory(cut, { after: 0, through: snapshot.version, limit: 50, offset: 0 }).events.length);
  assert.equal(f.run('report').body.result.generation, snapshot.version);
  assert.throws(() => projectCommand('downgrade', f.root), /PROJECT_DOWNGRADE_BLOCKED/);
  revokeTargets(f.root, [target.id]);
  assert.throws(() => livePolicy(snapshot.value), /ROUTING_LIVE_VETO/);
  assert.equal(run.read().value.jobs[0].modeReceipt.target.model, target.model);
});

test('C20/C30 · uma demanda v3 conserva a política após um cadastro no projeto', t => {
  const f = setup(t);
  const { policyDigest } = f.begin();
  register(f, 'medium');
  assert.equal(f.state().routing.version, 3);
  assert.equal(f.state().routing.digest, policyDigest);
  assert.equal(f.simulate('RED').body.decision.selected, 'medio');
  f.wave('next');
  assert.equal(f.state().jobs[0].modeReceipt.target.id, 'medio');
});
