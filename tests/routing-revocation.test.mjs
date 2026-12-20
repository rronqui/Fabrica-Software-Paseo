import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import childProcess from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, join } from 'node:path';
import { test as nodeTest } from 'node:test';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { begin, requestChange } from '../core/slice.mjs';
import { prepare, hasPlanningProof } from '../core/planning.mjs';
import { dispatch, reconcile } from '../core/dispatch.mjs';
import { status as runStatus } from '../core/wave.mjs';
import { retryAbsent } from '../core/routing-recovery.mjs';
import { openRun } from '../core/store.mjs';
import { decideRouting } from '../core/routing-decision.mjs';
import { routingErrorCode } from '../core/routing-authority.mjs';
import { matchesStageOrigin } from '../core/routing-origin.mjs';
import { correlatedProof } from '../core/execution-identity.mjs';
import { facts, hostId, now, targets } from './routing-decision.test.mjs';

const identityError = 'ROUTING_IDENTITY_UNVERIFIED';
const privateDetail = 'synthetic-private-exec-detail';
const workspaceId = 'private-workspace';
const otherWorkspaceId = 'other-workspace';
const selectedEntries = targets.slice(1);
const test = process.argv[1] === fileURLToPath(import.meta.url) ? nodeTest : () => {};
export const documents = ['spec.md', 'plan.md', 'tasks.md', 'contracts/interface-contract.md', 'README.md'];

export async function fixture(t, { legacy = false, full = false, planOverrides = {}, registryOverrides = {} } = {}) {
  const directory = realpathSync(mkdtempSync(join(process.cwd(), '.routing-revocation-')));
  const root = join(directory, 'target');
  const home = join(directory, 'operator');
  const paseoHome = join(home, 'paseo');
  const config = join(home, '.config', 'fabrica');
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  mkdirSync(root);
  mkdirSync(config, { recursive: true, mode: 0o700 });
  writeFileSync(join(root, 'source.mjs'), 'export const value = 1;\n');
  if (full) {
    for (const document of documents) {
      const path = join(root, document);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, '# Base de ensaio\n');
    }
  }
  const previousEnv = new Map();
  const setEnv = (key, value) => {
    if (!previousEnv.has(key)) previousEnv.set(key, process.env[key]);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  };
  t.after(() => {
    for (const [key, previous] of previousEnv) {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    }
  });
  setEnv('HOME', home);
  setEnv('USERPROFILE', home);
  setEnv('PASEO_HOME', paseoHome);
  setEnv('PASEO_WORKSPACE_ID', workspaceId);
  setEnv('FABRICA_ROUTING_HOST_ID', hostId);
  setEnv('FABRICA_ROUTING_DATA_CLASS', 'internal');
  t.mock.timers.enable({ apis: ['Date'], now });
  const registry = { version: 1, targets: selectedEntries, prefer: { target: 'B' }, ...registryOverrides };
  const writeConfig = (name, value) => writeFileSync(join(config, name), JSON.stringify(value), { mode: 0o600 });
  const writeRegistry = overrides => writeConfig('routing.json', { ...registry, ...overrides });
  writeRegistry();
  const plan = {
    runId: 'e1-red', capacity: 2, limit: 3, maxCost: 10, adapter: 'paseo',
    demand: { goal: 'Autorizar RED local.', criteria: ['Iniciar uma atribuição.'], risk: 'low', delivery: 'local',
      requiresAnalysis: full },
    tests: ['source.test.mjs'], sources: ['source.mjs'],
    ...(full ? { documents } : {}),
    ...(legacy ? { allowedProviders: ['p-B'], options: [{ provider: 'p-B', model: 'm1', effort: 'normal', mode: 'fixture-mode',
      cost: 3, capabilities: ['read', 'write', 'test'] }] } : { routing: {} }),
    ...planOverrides,
  };
  const run = openRun(root, plan.runId);
  const opened = begin(run, root, plan);
  const decisionInput = (assignment, checkpoint = opened) =>
    facts({ checkpoint: () => checkpoint, plan: { documents: [], ...plan }, target: root }, assignment);
  const input = legacy ? null : decisionInput('RED');
  const status = { serverId: 'local', home: paseoHome, localDaemon: 'running', connectedDaemon: 'reachable' };
  const workspace = [{ workspaceId: otherWorkspaceId, cwd: root }, { workspaceId, cwd: root }];
  const calls = [];
  const hooks = {};
  const replies = {
    'provider ls': targets.map(({ provider }) => ({ provider, status: 'available', enabled: 'Enabled', defaultMode: 'fixture-mode' })),
    'provider models': [{ id: 'm1', thinkingOptionIds: ['normal'] }],
    status,
    'workspace ls': legacy ? workspace.slice(1) : workspace,
    run: cli => ({ agentId: legacy ? 'native-fixture' : 'native-' + cli[cli.indexOf('--title') + 1], cwd: root }),
  };
  const realExecFile = childProcess.execFile;
  childProcess.execFile = (_file, args, options, callback) => {
    const cli = args.slice(args.indexOf('--json') + 1);
    const operation = ['provider', 'workspace'].includes(cli[0]) ? cli.slice(0, 2).join(' ') : cli[0];
    calls.push({ operation, cli, json: args.includes('--json'), home: (options.env ?? process.env).PASEO_HOME });
    const count = calls.filter(call => call.operation === operation).length;
    const response = replies[operation];
    const body = typeof response === 'function' ? response(cli) : response;
    Promise.resolve().then(() => hooks[operation]?.(count, body) ?? body).then(
      value => callback(null, typeof value === 'string' ? value : JSON.stringify(value), ''),
      error => callback(error, '', privateDetail),
    );
  };
  childProcess.execFile[promisify.custom] = (file, args, options) => new Promise((resolve, reject) => {
    childProcess.execFile(file, args, options, (error, stdout, stderr) => {
      if (error) reject(error);
      else resolve({ stdout, stderr });
    });
  });
  syncBuiltinESMExports();
  t.after(() => {
    childProcess.execFile = realExecFile;
    syncBuiltinESMExports();
  });
  // A consulta nova evita reutilizar o execFile capturado pela instância de outro teste.
  const { Paseo } = await import(`../adapters/paseo.mjs?fixture=${encodeURIComponent(directory)}`);
  const adapter = new Paseo(root);
  const identityCalls = [];
  for (const operation of ['authority', 'resolveWorkspace', 'lookupWorkspace']) {
    const original = adapter[operation].bind(adapter);
    adapter[operation] = (...args) => {
      identityCalls.push([operation, ...args]);
      return original(...args);
    };
  }
  const jobs = () => run.read().value.jobs;
  return { adapter, calls, decisionInput, hooks, identityCalls, input, jobs, opened, paseoHome, plan, root, run, setEnv,
    status, workspace, writeRegistry, start: () => requestChange(run, adapter, 'RED') };
}

// Captura somente o resultado observável. Erros do dublê e de preparo não contam como RED.
export async function outcome(start) {
  try {
    return { job: await start() };
  } catch (error) {
    return { code: error.code ?? error.message, message: error.message };
  }
}

function receipt(f, selected, testPower, writes, id = workspaceId) {
  const { id: targetId, provider, model, effort, mode, adapter, authority } = targets.find(target => target.id === selected);
  return { workspace: { id, root: f.root }, hostId,
    target: { id: targetId, provider, model, effort, mode, adapter, authority }, test: testPower, writes: [...writes] };
}

function archivedJob(f, key, assignmentId, id = workspaceId) {
  const routingDecision = decideRouting(f.decisionInput(key));
  assert.equal(routingDecision.error, null);
  const isDraft = key === 'draft';
  const writes = isDraft ? documents : [];
  const modeReceipt = receipt(f, routingDecision.selected, false, writes, id);
  const { provider, model, effort, mode, adapter, authority } = modeReceipt.target;
  return {
    assignmentId, routingKey: key, taskId: key, phase: 'SDD', role: isDraft ? 'spec-kit-author' : 'requirements-reader',
    runId: f.plan.runId, cwd: f.root, hostId, dataClass: 'internal', workspaceId: id, adapter, authority,
    writes, choice: { provider, model, effort, mode }, routingDecision, modeReceipt,
    revision: f.opened.value.baseline.digest, base: f.opened.value.baseline, correlation: 'correlation-' + assignmentId,
    state: 'intent', attempt: 0, executionAttempt: 1,
  };
}

export function seedDraft(f, absent = false) {
  const { version, value: state } = f.run.read();
  const first = archivedJob(f, 'draft', 'draft');
  const draft = absent ? archivedJob(f, 'draft', 'draft2') : first;
  if (absent) {
    Object.assign(first, { state: 'absent', absenceProof: { kind: 'not-invoked', correlation: first.correlation } });
    Object.assign(draft, { executionAttempt: 2, previousAssignmentId: first.assignmentId });
    state.jobs.push(first);
  }
  Object.assign(draft, { state: 'completed', executionId: 'native-draft', valid: true, output: draft.revision,
    result: { assignment: draft.assignmentId, revision: draft.revision, status: 'COMPLETE', sources: documents } });
  draft.responseDigest = createHash('sha256')
    .update(JSON.stringify([draft.executionId, draft.state, JSON.stringify(draft.result)])).digest('hex');
  state.jobs.push(draft);
  draft.executionProof = correlatedProof(state, draft);
  assert.ok(draft.executionProof);
  state.progress.push({ taskId: 'draft', attempt: 0, reentryIds: [] });
  return f.run.save(state, version);
}

for (const confirmed of [true, false]) {
  test(`AC11.1/AC12.2 · paridade D, recibo no CAS e modo ${confirmed ? 'confirmado' : 'não confirmado'}`, async t => {
    const f = await fixture(t);
    if (!confirmed) {
      const mode = { defaultMode: 'other-mode', modes: ['fixture-mode'] };
      Object.assign(f.input.catalog.providers['p-B'], mode);
      f.hooks['provider ls'] = (_, rows) => rows.map(row => row.provider === 'p-B' ? { ...row, ...mode } : row);
    }
    const expected = decideRouting(f.input);
    assert.equal(expected.selected, 'B');
    let atStart;
    f.hooks.run = () => { atStart = f.jobs(); };
    const result = await outcome(f.start);
    assert.equal(result.code, undefined, 'o run roteado READY deve autorizar o início interno');
    assert.equal(atStart?.length, 1);
    const [intent] = atStart;
    assert.equal(intent.state, 'intent');
    assert.equal(intent.routingKey, 'RED');
    assert.equal(intent.revision, f.opened.value.baseline.digest);
    assert.deepEqual(intent.writes, ['source.test.mjs']);
    assert.deepEqual(intent.routingDecision, expected);
    assert.deepEqual(intent.routingDecision.considered.find(row => row.id === 'B'), {
      id: 'B', reason: 'SELECTED', ...(!confirmed && { modeVerification: 'unverified' }),
    });
    assert.deepEqual([intent.choice.provider, intent.choice.model, intent.choice.effort, intent.choice.mode],
      ['p-B', 'm1', 'normal', 'fixture-mode']);
    assert.deepEqual([intent.authority, intent.hostId, intent.cwd, intent.workspaceId, intent.dataClass],
      ['local', hostId, f.root, workspaceId, 'internal']);
    assert.deepEqual(intent.modeReceipt, receipt(f, 'B', true, ['source.test.mjs']));
    assert.equal(matchesStageOrigin(f.run.read().value, result.job), true);
    assert.ok(typeof intent.correlation === 'string' && intent.correlation.length > 0);
    assert.notEqual(intent.correlation, f.opened.value.runId);
    const observed = f.calls.map(call => call.operation);
    assert.equal(observed.filter(operation => operation === 'provider ls').length, 1);
    assert.equal(observed.filter(operation => operation === 'provider models').length, 2);
    assert.deepEqual(observed.filter(operation => operation.startsWith('provider ')),
      ['provider ls', 'provider models', 'provider models']);
    assert.deepEqual(f.identityCalls, [
      ['authority'], ['resolveWorkspace', f.root],
      ['authority'], ['lookupWorkspace', f.root, workspaceId],
      ['authority'], ['lookupWorkspace', f.root, workspaceId],
    ]);
    assert.deepEqual(observed.filter(operation => !operation.startsWith('provider ')),
      ['status', 'workspace ls', 'status', 'workspace ls', 'status', 'workspace ls', 'run']);
    for (const call of f.calls) {
      assert.equal(call.json, true);
      assert.equal(call.home, f.paseoHome);
      if (call.operation === 'status') assert.deepEqual(call.cli, ['status']);
      if (call.operation === 'workspace ls') assert.deepEqual(call.cli, ['workspace', 'ls', '--background']);
    }
    const { cli } = f.calls.at(-1);
    assert.equal(cli[cli.indexOf('--workspace') + 1], intent.workspaceId);
    assert.equal(cli[cli.indexOf('--mode') + 1], 'fixture-mode');
    assert.ok(cli.some((value, index) => cli[index - 1] === '--label' && value === `correlation=${intent.correlation}`));
    assert.deepEqual(f.jobs(), [result.job]);
    assert.deepEqual([result.job.state, result.job.executionId], ['active', 'native-SliceRED']);
    assert.deepEqual(f.run.read().value.completed, []);
  });
}

test('AC12.1 · resolução inicial usa raiz equivalente e ignora contexto de outra pasta', async t => {
  const f = await fixture(t);
  f.setEnv('PASEO_WORKSPACE_ID', otherWorkspaceId);
  f.hooks['workspace ls'] = (_, rows) => [
    { ...rows[0], cwd: dirname(f.root) }, { ...rows[1], cwd: f.root + '/' },
  ];
  const result = await outcome(f.start);
  assert.equal(result.code, undefined);
  assert.equal(result.job.workspaceId, workspaceId);
  assert.equal(result.job.cwd, f.root);
  assert.equal(f.calls.filter(call => call.operation === 'run').length, 1);
});

test('AC12.1 · duas correspondências sem contexto confiável impedem a primeira reserva', async t => {
  const f = await fixture(t);
  f.setEnv('PASEO_WORKSPACE_ID', undefined);
  assert.deepEqual(await outcome(f.start), { code: identityError, message: identityError });
  assert.deepEqual(f.identityCalls, [['authority'], ['resolveWorkspace', f.root]]);
  assert.deepEqual(f.run.read(), f.opened);
  assert.ok(f.calls.every(call => call.operation !== 'run'));
});

test('AC11.1 · catálogo que exclui o modo autorizado impede a reserva', async t => {
  const f = await fixture(t);
  f.hooks['provider ls'] = (_, rows) => rows.map(row => ({
    ...row, defaultMode: 'other-mode', modeIds: ['other-mode'],
  }));
  assert.equal((await outcome(f.start)).code, 'ROUTING_NO_ELIGIBLE');
  assert.deepEqual(f.identityCalls, []);
  assert.deepEqual(f.run.read(), f.opened);
  assert.ok(f.calls.every(call => call.operation !== 'run'));
});

test('AC12.2/AC13 · origem aceita um recibo fechado válido', async t => {
  const f = await fixture(t, { full: true });
  const job = archivedJob(f, 'draft', 'draft');
  assert.equal(matchesStageOrigin({ ...f.opened.value, jobs: [job] }, job), true);
});

for (const [label, alter] of [
  ['ausente', job => { delete job.modeReceipt; }],
  ['ID adulterado', job => { job.modeReceipt.workspace.id = otherWorkspaceId; }],
  ['raiz adulterada', job => { job.modeReceipt.workspace.root = dirname(job.cwd); }],
  ['host adulterado', job => { job.modeReceipt.hostId = 'other-host'; }],
  ['alvo adulterado', job => { job.modeReceipt.target.mode = 'other-mode'; }],
  ['poder adulterado', job => { job.modeReceipt.test = true; }],
  ['escrita duplicada', job => { job.modeReceipt.writes.push(job.modeReceipt.writes[0]); }],
  ['campo aposentado', job => { job.modeReceipt.modeEvidenceRef = 'obsolete'; }],
  ['campo extra', job => { job.modeReceipt.extra = true; }],
]) {
  test(`AC12.2/AC13 · origem da etapa recusa recibo ${label}`, async t => {
    const f = await fixture(t, { full: true });
    const state = f.opened.value;
    const job = archivedJob(f, 'draft', 'draft');
    const invalid = structuredClone(job);
    alter(invalid);
    assert.equal(matchesStageOrigin({ ...state, jobs: [invalid] }, invalid), false);
  });
}

for (const absent of [false, true]) {
  test(`AC12.1/AC13 · usa o ID durável em outra chave com primeira intenção ${absent ? 'ausente' : 'concluída'}`, async t => {
    const f = await fixture(t, { full: true, registryOverrides: { prefer: undefined } });
    const before = seedDraft(f, absent);
    f.setEnv('PASEO_WORKSPACE_ID', otherWorkspaceId);
    const result = await outcome(() => prepare(f.run, f.adapter, 'architecture'));
    assert.equal(result.code, undefined, 'a segunda chave usa o workspace persistido');
    const { job } = result;
    assert.equal(job.state, 'active');
    assert.equal(job.routingKey, 'architecture');
    assert.equal(before.value.jobs[0].routingDecision.selected, 'B');
    assert.equal(job.routingDecision.selected, 'C');
    assert.equal(job.workspaceId, workspaceId);
    assert.ok(before.value.jobs.every(prior => prior.correlation !== job.correlation));
    assert.deepEqual(f.identityCalls, Array.from({ length: 3 }, () => [
      ['authority'], ['lookupWorkspace', f.root, workspaceId],
    ]).flat(1));
    assert.equal(f.calls.filter(call => call.operation === 'run').length, 1);
  });
}

for (const changedContext of [false, true]) {
  test(`AC12.1 · ID substituto na mesma raiz é recusado ${changedContext ? 'com contexto alterado' : 'com contexto original'}`, async t => {
    const f = await fixture(t, { full: true });
    const before = seedDraft(f, true);
    if (changedContext) f.setEnv('PASEO_WORKSPACE_ID', otherWorkspaceId);
    f.hooks['workspace ls'] = (_, rows) => rows.slice(0, 1);
    const result = await outcome(() => prepare(f.run, f.adapter, 'requirements'));
    assert.deepEqual(result, { code: identityError, message: identityError });
    assert.deepEqual(f.identityCalls, [['authority'], ['lookupWorkspace', f.root, workspaceId]]);
    assert.deepEqual(f.run.read(), before);
    assert.ok(f.calls.every(call => call.operation !== 'run'));
  });
}

test('AC13 · recibo coerente com a etapa ainda deve manter o vínculo da primeira intenção ausente', async t => {
  const f = await fixture(t, { full: true });
  const { value: state } = seedDraft(f, true);
  const valid = archivedJob(f, 'requirements', 'requirements');
  const switched = archivedJob(f, 'requirements', 'requirements', otherWorkspaceId);
  assert.equal(matchesStageOrigin({ ...state, jobs: [...state.jobs, switched] }, switched), false);
  assert.equal(matchesStageOrigin({ ...state, jobs: [...state.jobs, valid] }, valid), true);
});

test('AC12.2/AC13 · ID nativo já vinculado deixa nova intenção inconclusiva', async t => {
  const f = await fixture(t, { full: true });
  const before = seedDraft(f);
  f.hooks.run = () => ({ agentId: 'native-draft', cwd: f.root });
  const result = await outcome(() => prepare(f.run, f.adapter, 'requirements'));
  assert.deepEqual(result, { code: 'ROUTING_START_UNCONFIRMED', message: 'ROUTING_START_UNCONFIRMED' });
  assert.equal(f.jobs().length, 2);
  const [draft, pending] = f.jobs();
  assert.deepEqual(draft, before.value.jobs[0]);
  assert.equal(pending.state, 'unknown');
  assert.equal(pending.executionId, undefined);
  assert.equal(pending.absenceProof, undefined);
  assert.notEqual(pending.correlation, draft.correlation);
  assert.equal(f.calls.filter(call => call.operation === 'run').length, 1);
});

for (const [label, operation, reply] of [
  ['serverId ausente', 'status', ({ serverId, ...rest }) => rest],
  ['serverId de tipo errado', 'status', status => ({ ...status, serverId: 7 })],
  ['serverId fora do formato C', 'status', status => ({ ...status, serverId: 'invalid id' })],
  ['daemon divergente', 'status', status => ({ ...status, serverId: 'other-daemon' })],
  ['home divergente', 'status', status => ({ ...status, home: `${status.home}-other` })],
  ['home vazio', 'status', status => ({ ...status, home: '' })],
  ['home ausente', 'status', ({ home, ...rest }) => rest],
  ['home de tipo errado', 'status', status => ({ ...status, home: [status.home] })],
  ['estado local ausente', 'status', ({ localDaemon, ...rest }) => rest],
  ['estado local de tipo errado', 'status', status => ({ ...status, localDaemon: { status: 'running' } })],
  ['estado local divergente', 'status', status => ({ ...status, localDaemon: 'stopped' })],
  ['estado remoto ausente', 'status', ({ connectedDaemon, ...rest }) => rest],
  ['estado remoto de tipo errado', 'status', status => ({ ...status, connectedDaemon: true })],
  ['estado remoto divergente', 'status', status => ({ ...status, connectedDaemon: 'unreachable' })],
  ['workspace ausente', 'workspace ls', () => []],
  ['ID ausente', 'workspace ls', rows => [{ cwd: rows[1].cwd }]],
  ['ID de tipo errado', 'workspace ls', rows => [{ ...rows[1], workspaceId: [rows[1].workspaceId] }]],
  ['ID fora do formato C', 'workspace ls', rows => [{ ...rows[1], workspaceId: 'invalid id' }]],
  ['raiz ausente', 'workspace ls', rows => [{ workspaceId: rows[1].workspaceId }]],
  ['raiz de tipo errado', 'workspace ls', rows => [{ ...rows[1], cwd: null }]],
  ['raiz divergente', 'workspace ls', rows => [{ ...rows[1], cwd: dirname(rows[1].cwd) }]],
  ['raiz com navegação não verificável', 'workspace ls', rows => [{ ...rows[1], cwd: join(rows[1].cwd, 'sub') + '/..' }]],
  ['ID repetido com só uma raiz correta', 'workspace ls', rows => [...rows, { ...rows[1], cwd: 'other' }]],
  ['JSON inválido', 'workspace ls', () => '{'],
  ['falha da consulta', 'status', () => { throw Object.assign(Error(privateDetail), { code: 'EIO' }); }],
  ['timeout da consulta', 'workspace ls', () => { throw Object.assign(Error(privateDetail), { killed: true }); }],
]) {
  for (const [barrier, position] of ['inicial', 'pré-CAS', 'pré-início'].entries()) {
    test(`AC12.1 · ${label} na barreira ${position}`, async t => {
      const f = await fixture(t);
      let reserved;
      f.hooks[operation] = (count, value) => {
        if (count !== barrier + 1) return value;
        reserved = f.run.read();
        return reply(value);
      };
      const result = await outcome(f.start);
      assert.equal(result.code, identityError);
      assert.equal(result.message, identityError);
      assert.equal(f.calls.filter(call => call.operation === operation).length, barrier + 1);
      assert.ok(f.calls.every(call => call.operation !== 'run'));
      const current = f.run.read();
      if (barrier < 2) {
        assert.deepEqual(current, f.opened);
        return;
      }
      assert.equal(reserved.version, f.opened.version + 1);
      assert.equal(current.version, reserved.version + 1);
      const [intent] = reserved.value.jobs;
      assert.equal(intent.state, 'intent');
      assert.deepEqual(current.value.jobs, [{
        ...intent, state: 'absent', absenceProof: { kind: 'not-invoked', correlation: intent.correlation },
      }]);
      assert.deepEqual(current.value.progress, reserved.value.progress);
    });
  }
}

for (const [label, edit, barrier, expected] of [
  ['revogação anterior ao catálogo', f => f.writeRegistry({ targets: selectedEntries.slice(0, 1) }), 0, 'ROUTING_LIVE_VETO'],
  ['revogação de outro alvo durante o lookup', f => f.writeRegistry({ targets: selectedEntries.slice(0, 1) }), 2, 'ROUTING_LIVE_VETO'],
  ['teto estreitado após reserva', f => f.writeRegistry({ restrictions: { maxCost: 5 } }), 3, 'ROUTING_LIVE_VETO'],
  ['modo nativo alterado após reserva', f => f.writeRegistry({
    targets: [{ ...selectedEntries[0], mode: 'other-mode' }, selectedEntries[1]],
  }), 3, 'ROUTING_LIVE_VETO'],
  ['classe de dados revogada após reserva', f => f.writeRegistry({
    targets: [{ ...selectedEntries[0], allowedData: ['public'] }, selectedEntries[1]],
  }), 3, 'ROUTING_LIVE_VETO'],
  ['workspace duplicado após reserva', () => {}, 3, identityError],
]) {
  test(`AC12.1/AC12.2 · ${label}`, async t => {
    const f = await fixture(t);
    let reserved;
    if (barrier === 0) edit(f);
    else f.hooks['workspace ls'] = (count, rows) => {
      if (count !== barrier) return rows;
      [reserved] = f.jobs();
      edit(f);
      return expected === identityError ? [...rows, rows.at(-1)] : rows;
    };
    assert.equal((await outcome(f.start)).code, expected);
    assert.ok(f.calls.every(call => call.operation !== 'run'));
    if (barrier === 0) assert.deepEqual(f.calls, []);
    if (barrier < 3) assert.deepEqual(f.jobs(), []);
    else {
      assert.equal(reserved?.state, 'intent');
      const [job] = f.jobs();
      assert.equal(job?.state, 'absent');
      assert.deepEqual(job.absenceProof, { kind: 'not-invoked', correlation: reserved.correlation });
      assert.equal((await outcome(f.start)).code, 'ROUTING_STAGE_RESERVED');
      assert.equal(f.jobs().length, 1);
      assert.ok(f.calls.every(call => call.operation !== 'run'));
      if (expected === identityError) {
        assert.deepEqual(f.run.read().value.progress, [{ taskId: 'slice', attempt: 0, reentryIds: [] }]);
      }
    }
  });
}

test('AC12.1 · preferência e concessão vencedora de nova abertura preservam snapshot e escolha D', async t => {
  const f = await fixture(t);
  let later;
  f.hooks['workspace ls'] = count => {
    if (count !== 2) return;
    const granted = { ...targets[0], qualityClass: 2 };
    f.writeRegistry({ targets: [granted, ...selectedEntries], prefer: { target: 'A' } });
    const plan = { ...f.plan, runId: 'e1-later' };
    later = f.decisionInput('RED', begin(openRun(f.root, plan.runId), f.root, plan));
  };
  const result = await outcome(f.start);
  assert.equal(result.code, undefined);
  assert.equal(decideRouting(later).selected, 'A');
  assert.equal(decideRouting(f.input).selected, 'B');
  assert.deepEqual(result.job.routingDecision, decideRouting(f.input));
  assert.deepEqual(f.run.read().value.routing, f.input.snapshot);
  assert.equal(f.calls.filter(call => call.operation === 'run').length, 1);
});

for (const [name, value] of [
  ['FABRICA_ROUTING_HOST_ID', 'other-host'],
  ['FABRICA_ROUTING_DATA_CLASS', 'public'],
]) {
  test(`AC12.1 · ${name} válido diverge em outra etapa após a primeira intenção`, async t => {
    const f = await fixture(t, {
      full: true,
      registryOverrides: { targets: selectedEntries.map(target => ({ ...target, allowedData: ['internal', 'public'] })) },
    });
    const before = seedDraft(f);
    f.setEnv(name, value);
    const calls = f.calls.length;
    assert.equal((await outcome(() => prepare(f.run, f.adapter, 'requirements'))).code, 'ROUTING_CONTEXT_INVALID');
    assert.deepEqual(f.run.read(), before);
    assert.equal(f.calls.length, calls);
  });
}

test('AC12.2 · gravação concorrente entre a releitura e o CAS ganha sem início pelo perdedor', async t => {
  const f = await fixture(t);
  const competitor = openRun(f.root, f.plan.runId);
  const save = f.run.save;
  let winner;
  f.run.save = (value, version) => {
    const current = competitor.read();
    winner = competitor.save(current.value, current.version);
    return save(value, version);
  };
  const result = await outcome(f.start);
  assert.equal(result.code, 'ROUTING_RESERVATION_CONFLICT');
  assert.equal(winner.version, f.opened.version + 1);
  assert.deepEqual(f.run.read(), winner);
  assert.deepEqual(winner.value, f.opened.value);
  assert.equal(f.calls.filter(call => call.operation === 'run').length, 0);

  f.run.save = save;
  assert.equal((await outcome(f.start)).job?.state, 'active');
  assert.equal(f.calls.filter(call => call.operation === 'run').length, 1);
});

for (const [name, value, expected] of [
  ['PASEO_HOME', undefined, identityError],
  ['PASEO_HOME', 'relative-home', identityError],
  ['FABRICA_ROUTING_HOST_ID', undefined, 'ROUTING_CONTEXT_INVALID'],
  ['FABRICA_ROUTING_DATA_CLASS', 'invalid class', 'ROUTING_CONTEXT_INVALID'],
]) {
  test(`AC12.1 · contexto inicial inválido para ${name} (${value ?? 'ausente'})`, async t => {
    const f = await fixture(t);
    f.setEnv(name, value);
    assert.equal((await outcome(f.start)).code, expected);
    assert.deepEqual(f.jobs(), []);
    assert.ok(f.calls.every(call => call.operation !== 'run'));
  });
}

test('AC12.2 · duas requisições concorrentes disputam uma única reserva', async t => {
  const f = await fixture(t);
  const results = await Promise.all([outcome(f.start), outcome(f.start)]);
  assert.equal(results.filter(result => result.job?.state === 'active').length, 1);
  const [loser] = results.filter(result => !result.job);
  assert.match(loser.code, /^ROUTING_(RESERVATION_CONFLICT|STAGE_RESERVED|STALE)$/);
  assert.equal(f.jobs().length, 1);
  assert.equal(f.calls.filter(call => call.operation === 'run').length, 1);
});

for (const [label, react, expected] of [
  ['resposta de início perdida', () => { throw Object.assign(Error(privateDetail), { killed: true }); }, 'ROUTING_START_UNCONFIRMED'],
  ['erro de modo após invocação', () => { throw Object.assign(Error(privateDetail), { code: 1 }); }, 'ROUTING_START_UNCONFIRMED'],
  ['resposta sem ID', f => ({ cwd: f.root }), 'ROUTING_START_UNCONFIRMED'],
  ['conflito ao confirmar início', (f, value, version) => { f.run.save(value, version); }, 'ROUTING_RESERVATION_CONFLICT'],
]) {
  test(`AC12.2 · ${label} conserva a reserva`, async t => {
    const f = await fixture(t);
    let correlation;
    let reservedProgress;
    f.hooks.run = () => {
      const { version, value } = f.run.read();
      correlation = value.jobs[0].correlation;
      reservedProgress = value.progress;
      return react(f, value, version);
    };
    const result = await outcome(f.start);
    assert.equal(result.code, expected);
    assert.ok(!result.message.includes(privateDetail));
    const [job] = f.jobs();
    assert.equal(job.correlation, correlation);
    assert.match(job.state, /^(intent|unknown)$/);
    assert.equal(job.absenceProof, undefined);
    assert.equal(f.jobs().length, 1);
    assert.ok((await outcome(f.start)).code);
    assert.equal(f.calls.filter(call => call.operation === 'run').length, 1);
    assert.deepEqual(f.run.read().value.progress, reservedProgress);
  });
}

test('AC12.2 · intenção alterada na barreira impede desistência por CAS', async t => {
  const f = await fixture(t);
  f.hooks['workspace ls'] = count => {
    if (count !== 3) return;
    const { version, value } = f.run.read();
    value.jobs[0].correlation = 'correlation-replaced-by-fixture';
    f.run.save(value, version);
  };
  assert.equal((await outcome(f.start)).code, 'ROUTING_RESERVATION_CONFLICT');
  const [job] = f.jobs();
  assert.equal(job.correlation, 'correlation-replaced-by-fixture');
  assert.match(job.state, /^(intent|unknown)$/);
  assert.equal(job.absenceProof, undefined);
  assert.ok(f.calls.every(call => call.operation !== 'run'));
});

for (const [label, change, error] of [
  ['papel', { role: 'backend-developer' }, 'ROUTING_REQUEST_INVALID'],
  ['eixo', { axis: 'technical' }, 'ROUTING_REQUEST_INVALID'],
  ['escrita excedente', { writes: ['source.test.mjs', 'source.mjs'] }, 'ROUTING_SCOPE_UNRESOLVED'],
  ['poder de teste ausente', { required: [] }, 'ROUTING_SCOPE_UNRESOLVED'],
  ['revisão divergente', { revision: '0'.repeat(64) }, 'ROUTING_STALE'],
]) {
  test(`AC11.1 · recusa ${label} sem efeitos`, async t => {
    const f = await fixture(t);
    const request = { phase: 'RED', taskId: 'slice', assignmentId: 'SliceRED', role: 'test-author',
      revision: f.opened.value.baseline.digest, writes: ['source.test.mjs'], required: ['test'], instruction: 'Teste.' };
    const result = await outcome(() => dispatch(f.run, f.adapter, { ...request, ...change }));
    assert.equal(result.code, error);
    assert.deepEqual(f.calls, []);
    assert.deepEqual(f.jobs(), []);
  });
}

test('AC11.1 · controle legado continua a usar options sem consultas de identidade', async t => {
  const f = await fixture(t, { legacy: true });
  const result = await outcome(f.start);
  assert.equal(result.code, undefined);
  const { job } = result;
  assert.equal(job.state, 'active');
  assert.equal(job.choice.provider, 'p-B');
  assert.equal(job.routingDecision, undefined);
  assert.ok(f.calls.every(call => call.operation !== 'status'));
  assert.equal(f.calls.filter(call => call.operation === 'run').length, 1);
});

test('AC11.2 · a CLI bloqueia despacho e coleta roteados sem classe de dados', async t => {
  const f = await fixture(t);
  const entry = fileURLToPath(new URL('../bin/factory.mjs', import.meta.url));
  const denyExternal = `
    import childProcess from 'node:child_process';
    import { syncBuiltinESMExports } from 'node:module';
    childProcess.execFile = () => { throw Error('unexpected external invocation'); };
    syncBuiltinESMExports();
  `;
  const preload = 'data:text/javascript,' + encodeURIComponent(denyExternal);
  const env = { ...process.env };
  delete env.FABRICA_ROUTING_DATA_CLASS;
  for (const [command, argument] of [['request', 'RED'], ['collect', 'SliceRED']]) {
    const result = childProcess.spawnSync(process.execPath,
      ['--import', preload, entry, command, f.root, f.opened.value.runId, argument],
      { encoding: 'utf8', timeout: 2500, env });
    assert.ifError(result.error);
    assert.equal(result.status, 1);
    assert.equal(result.stderr.trim(), 'ROUTING_DISPATCH_BLOCKED');
  }
  assert.deepEqual(f.run.read(), f.opened);
});

const checkpointInvalid = 'ROUTING_CHECKPOINT_INVALID';

test('AC11-13 P1: requirements rejects a completed draft without its receipt', async t => {
  const f = await fixture(t, { full: true });
  const before = seedDraft(f);
  const [draft] = before.value.jobs;
  assert.ok(hasPlanningProof(before.value, draft));
  assert.ok(matchesStageOrigin(before.value, draft));
  const saves = [];
  const run = {
    ...f.run,
    read() {
      const snapshot = f.run.read();
      delete snapshot.value.jobs[0].modeReceipt;
      return snapshot;
    },
    save(...args) {
      saves.push(args[1]);
      return f.run.save(...args);
    },
  };
  const result = await outcome(() => prepare(run, f.adapter, 'requirements'));
  assert.deepEqual({
    code: result.code, message: result.message, calls: f.calls.length,
    starts: f.calls.filter(call => call.operation === 'run').length,
    identityCalls: f.identityCalls.length, saves: saves.length,
    unchanged: f.run.read().version === before.version,
  }, {
    code: checkpointInvalid, message: checkpointInvalid, calls: 0, starts: 0,
    identityCalls: 0, saves: 0, unchanged: true,
  });
  assert.deepEqual(f.run.read(), before);
});

for (const [label, action] of [
  ['status', run => runStatus(run)],
  ['prepare', (run, adapter) => prepare(run, adapter, 'requirements')],
  ['reconcile', (run, adapter) => reconcile(run, adapter, 'draft')],
  ['retryAbsent', (run, adapter) => retryAbsent(run, adapter, 'draft')],
]) {
  test(`AC11-14: ${label} rejects an inconsistent receipt with a valid checkpoint checksum`, async t => {
      const f = await fixture(t, { full: true });
      const before = seedDraft(f);
      const file = join(f.root, '.factory', 'runs', f.plan.runId, 'checkpoints',
        String(before.version), 'checkpoint.json');
      const reopened = openRun(f.root, f.plan.runId);
      assert.ok(runStatus(reopened).status);
      const generations = readdirSync(dirname(dirname(file)));
      const { checksum, ...record } = JSON.parse(readFileSync(file, 'utf8'));
      const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
      assert.equal(hash(record), checksum);
      record.value.jobs[0].modeReceipt.workspace.id = otherWorkspaceId;
      const altered = JSON.stringify({ ...record, checksum: hash(record) });
      writeFileSync(file, altered);
    const result = await outcome(() => action(reopened, f.adapter));
    assert.deepEqual({
      code: result.code, message: result.message, calls: f.calls.length,
      starts: f.calls.filter(call => call.operation === 'run').length,
      identityCalls: f.identityCalls.length,
      unchanged: readFileSync(file, 'utf8') === altered,
      generations: readdirSync(dirname(dirname(file))).length - generations.length,
    }, {
      code: checkpointInvalid, message: checkpointInvalid, calls: 0,
      starts: 0, identityCalls: 0, unchanged: true, generations: 0,
    });
    assert.deepEqual(readdirSync(dirname(dirname(file))), generations);
  });
}

for (const [label, change] of [
  ['routing key as a JSON list', jobs => {
    const [draft] = jobs;
    draft.routingKey = ['draft'];
    draft.routingDecision.request.assignment = ['draft'];
  }],
  ...['routingKey', 'routingDecision', 'modeReceipt', 'workspaceId', 'hostId', 'dataClass', 'executionAttempt']
    .map(field => [`isolated routing marker ${field}`, jobs => {
      jobs.push({ assignmentId: 'IncompleteSuffix', [field]: jobs[0][field] });
    }]),
  ['same provider recorded as selected and absent', jobs => {
    jobs[0].routingDecision.considered.find(row => row.id === 'C').reason = 'PROVIDER_ABSENT';
  }],
]) {
  test(`AC11-14: status rejects ${label} on disk`, async t => {
    const f = await fixture(t, { full: true, registryOverrides: {
      targets: [targets[1], { ...targets[2], provider: targets[1].provider, model: 'm2' }],
    } });
    const before = seedDraft(f);
    const [draft] = before.value.jobs;
    assert.ok(matchesStageOrigin(before.value, draft));
    assert.deepEqual(draft.routingDecision.considered, [
      { id: 'B', reason: 'SELECTED' }, { id: 'C', reason: 'PREFERENCE_FILTERED' },
    ]);
    const reopened = openRun(f.root, f.plan.runId);
    assert.ok(runStatus(reopened).status);
    const directory = join(f.root, '.factory', 'runs', f.plan.runId, 'checkpoints');
    const file = join(directory, String(before.version), 'checkpoint.json');
    const { checksum, ...record } = JSON.parse(readFileSync(file, 'utf8'));
    const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
    assert.equal(hash(record), checksum);
    const generations = readdirSync(directory);
    change(record.value.jobs);
    const altered = JSON.stringify({ ...record, checksum: hash(record) });
    writeFileSync(file, altered);
    const result = await outcome(() => runStatus(reopened));
    assert.deepEqual(f.calls, []);
    assert.deepEqual(f.identityCalls, []);
    assert.equal(readFileSync(file, 'utf8'), altered);
    assert.deepEqual(readdirSync(directory), generations);
    assert.deepEqual([result.code, result.message], [checkpointInvalid, checkpointInvalid]);
  });
}

for (const [label, change] of [
  ['missing receipt', draft => { delete draft.modeReceipt; }],
  ['routing key as a JSON list', draft => { draft.routingKey = ['draft']; }],
]) {
  test(`AC14.7: injected status rejects ${label} without effects`, async t => {
    const f = await fixture(t, { full: true });
    const before = seedDraft(f);
    assert.ok(matchesStageOrigin(before.value, before.value.jobs[0]));
    const snapshot = structuredClone(before);
    const effects = [];
    const run = {
      read: () => snapshot,
      save: () => effects.push('save'),
      confirm: () => effects.push('confirm'),
    };
    assert.deepEqual(runStatus(run), { status: 'PENDING' });
    assert.deepEqual(snapshot, before);

    change(snapshot.value.jobs[0]);
    const injected = structuredClone(snapshot);
    assert.throws(() => runStatus(run), error =>
      routingErrorCode(error) === checkpointInvalid && error.message === checkpointInvalid);
    assert.deepEqual(effects, []);
    assert.deepEqual(f.calls, []);
    assert.deepEqual(f.identityCalls, []);
    assert.deepEqual(snapshot, injected);
    assert.deepEqual(f.run.read(), before);
  });
}

test('AC14.8.3: a non-routed suffix contributes to global execution uniqueness', async t => {
  const f = await fixture(t, { full: true });
  const { value, version } = seedDraft(f);
  const [draft] = value.jobs;
  assert.ok(hasPlanningProof(value, draft));
  const { adapter, authority, executionId } = draft;
  const suffix = { assignmentId: 'LegacySuffix', adapter, authority, executionId };
  f.run.save({ ...value, jobs: [draft, suffix] }, version);

  const reopened = openRun(f.root, f.plan.runId).read();
  assert.deepEqual(reopened.value.jobs, [draft, suffix]);
  assert.equal(hasPlanningProof(reopened.value, reopened.value.jobs[0]), false);
  assert.deepEqual(f.calls, []);
  assert.deepEqual(f.identityCalls, []);
});
