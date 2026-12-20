import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmdirSync, statSync, symlinkSync, unlinkSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, join } from 'node:path';
import { after, before, test } from 'node:test';
import { promisify } from 'node:util';
import { adapterName } from '../adapters/registry.mjs';
import { correlatedProof, hasExecutionProof } from '../core/execution-identity.mjs';
import { observeRouting } from '../core/routing-observation.mjs';
import { reconcileRouted } from '../core/routing-reconcile.mjs';

const cwd = realpathSync('adapters');
const otherRoot = realpathSync('core');
const workspaceId = 'workspace-1';
const executionId = 'session-1';
const job = {
  adapter: 'paseo', authority: 'authority-1', hostId: 'host-1', workspaceId,
  cwd, runId: 'run-1', assignmentId: 'SliceRED', correlation: 'correlation-1',
  routingKey: 'routing-1', revision: 'revision-1', attempt: 0, executionAttempt: 1,
};
const state = { root: cwd, runId: job.runId };
const envelope = JSON.stringify({
  assignment: job.assignmentId, revision: job.revision, status: 'RED', evidence: 'Synthetic assertion.',
});
const identityError = { code: 'ROUTING_IDENTITY_UNVERIFIED' };
const originalExecFile = childProcess.execFile;
let Paseo;
let replies;
let calls;
let unexpected;

before(async () => {
  const execFile = (_file, args, _options) => {
    const cli = args.slice(args.indexOf('--json') + 1);
    calls.push(cli);
    const operation = cli[0] === 'workspace' ? cli.slice(0, 2).join(' ') : cli[0];
    if (!Object.hasOwn(replies, operation)) {
      unexpected.push(cli);
      throw Error('Unexpected synthetic CLI command');
    }
    const reply = replies[operation];
    if (reply instanceof Error) throw reply;
    return { stdout: JSON.stringify(typeof reply === 'function' ? reply(cli) : reply), stderr: '' };
  };
  execFile[promisify.custom] = async (...args) => execFile(...args);
  childProcess.execFile = execFile;
  syncBuiltinESMExports();
  ({ Paseo } = await import('../adapters/paseo.mjs'));
});

after(() => {
  childProcess.execFile = originalExecFile;
  syncBuiltinESMExports();
});

function environment(t, key, value) {
  const previous = process.env[key];
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
  t.after(() => {
    if (previous === undefined) delete process.env[key];
    else process.env[key] = previous;
  });
}

function fake(t, responses, root = cwd) {
  replies = responses;
  calls = [];
  unexpected = [];
  t.after(() => assert.deepEqual(unexpected, [], 'Somente as operações locais previstas'));
  return new Paseo(root);
}

const row = (id = workspaceId, root = cwd) => ({ workspaceId: id, cwd: root });

test('AC03: registro fechado mantém Paseo como padrão', () => {
  assert.equal(adapterName({}), 'paseo');
  assert.equal(adapterName({ adapter: 'paseo' }), 'paseo');
  for (const adapter of [null, '', './adapters/paseo.mjs', 'paseo run']) {
    assert.throws(() => adapterName({ adapter }), { message: 'INVALID_ADAPTER' });
  }
});

test('AC04: resolve workspace pela raiz real com uma única leitura e sem criação', async t => {
  const adapter = fake(t, { 'workspace ls': [row()] });
  assert.equal(typeof adapter.resolveWorkspace, 'function', 'O adaptador expõe resolveWorkspace(root)');

  const outcomes = [
    ['única sem contexto', [row()], undefined, workspaceId],
    ['única com contexto de outra pasta', [row(), row('other', otherRoot)], 'other', workspaceId],
    ['desempate válido', [row(), row('second')], 'second', 'second'],
    ['lista vazia', [], undefined],
    ['pai, filho e outra pasta', [row('parent', dirname(cwd)), row('child', join(cwd, 'missing')), row('other', otherRoot)], undefined],
    ['ambígua sem contexto', [row(), row('second')], undefined],
    ['ambígua com contexto de outra pasta', [row(), row('second'), row('other', otherRoot)], 'other'],
    ['ambígua com contexto inválido', [row(), row('second')], 'constructor'],
    ['contexto duplicado fora da raiz', [row(), row('second'), row('second', otherRoot)], 'second'],
    ['ID duplicado fora da raiz', [row(), row(workspaceId, otherRoot)], undefined],
    ['lista inválida', {}, undefined],
    ['falha na consulta', Error('Synthetic transport failure'), undefined],
    ['ID mínimo', [row('a')], undefined, 'a'],
    ['ID máximo', [row('a'.repeat(101))], undefined, 'a'.repeat(101)],
    ...['', '-bad', 'a/b', 'constructor', 'prototype', '__proto__', 'a'.repeat(102)]
      .map(id => ['ID nativo inválido', [row(id)], undefined]),
  ];
  if (process.platform === 'win32') {
    const equivalent = cwd.replaceAll('\\', '/');
    outcomes.push(['separadores Windows equivalentes', [row(workspaceId, equivalent)], undefined, workspaceId]);
  }
  for (const [name, rows, context, expected] of outcomes) {
    await t.test(name, async subtest => {
      environment(subtest, 'PASEO_WORKSPACE_ID', context);
      replies['workspace ls'] = rows;
      calls.length = 0;
      if (expected) assert.deepEqual(await adapter.resolveWorkspace(cwd), { workspaceId: expected, cwd });
      else await assert.rejects(() => adapter.resolveWorkspace(cwd), identityError);
      assert.deepEqual(calls, [['workspace', 'ls', '--background']]);
    });
  }
});

test('AC04: lookup aceita raiz equivalente para o ID fixado', async t => {
  const equivalent = process.platform === 'win32' ? cwd.replaceAll('\\', '/') : cwd;
  const adapter = fake(t, { 'workspace ls': [row(workspaceId, equivalent)] });
  await assert.doesNotReject(async () => {
    assert.deepEqual(await adapter.lookupWorkspace(cwd, workspaceId), { workspaceId, cwd });
  });
  assert.deepEqual(calls, [['workspace', 'ls', '--background']]);
});

for (const invalid of ['constructor', 'prototype', '__proto__', 'a'.repeat(102)]) {
  test(`AC04: lookup recusa ID fixado inválido (${invalid.length} caracteres, valor ${invalid.slice(0, 11)})`, async t => {
    const adapter = fake(t, { 'workspace ls': [row(invalid)] });
    await assert.rejects(() => adapter.lookupWorkspace(cwd, invalid));
  });
}

test('AC04: lookup recusa raiz diferente para o ID fixado', async t => {
  const adapter = fake(t, { 'workspace ls': [row(workspaceId, otherRoot)] });
  await assert.rejects(() => adapter.lookupWorkspace(cwd, workspaceId));
  assert.deepEqual(calls, [['workspace', 'ls', '--background']]);
});

test('AC04: workspace legado preserva criação quando não há correspondência', async t => {
  const adapter = fake(t, { 'workspace ls': [], 'workspace create': row() });
  assert.deepEqual(await adapter.workspace(cwd), { workspaceId, cwd });
  assert.deepEqual(calls, [
    ['workspace', 'ls', '--background'],
    ['workspace', 'create', '--isolation', 'local', '--path', cwd],
  ]);
});

function session(t, archived = false, root = cwd) {
  environment(t, 'PASEO_HOME', otherRoot);
  environment(t, 'FABRICA_ROUTING_HOST_ID', job.hostId);
  const listRow = { id: executionId, cwd: root, workspaceId, labels: {
    run: job.runId, assignment: job.assignmentId, correlation: job.correlation,
  } };
  const info = {
    Id: executionId, Cwd: root, Status: 'closed', Archived: archived, PendingPermissions: [],
    Provider: 'provider-1', Model: 'model-1', Thinking: 'low', Mode: 'mode-1',
  };
  const history = [{ type: 'user_message', text: 'Synthetic request.' },
    { type: 'assistant_message', text: envelope }];
  return fake(t, {
    status: { serverId: job.authority, home: otherRoot, localDaemon: 'running', connectedDaemon: 'reachable' },
    'workspace ls': [row(workspaceId, root)], ls: [listRow], inspect: info,
    logs: { agentId: executionId, cwd: root, items: history },
  }, root);
}

for (const archived of [false, true]) {
  test(`AC04: closed com Archived=${archived} e histórico suficiente usa a assinatura da rota`, async t => {
    const adapter = session(t, archived);
    assert.equal((await adapter.inspect(executionId)).state, 'unknown');
    calls.length = 0;
    const inspect = adapter.inspect.bind(adapter);
    const inspected = [];
    adapter.inspect = (...args) => {
      inspected.push(args);
      return inspect(...args);
    };
    const { confirmedId, observation } = await observeRouting(state, job, adapter);
    assert.deepEqual(inspected, [[executionId, cwd]]);
    assert.equal(confirmedId, executionId);
    assert.deepEqual(calls.map(([operation]) => operation), ['status', 'workspace', 'ls', 'inspect', 'logs', 'status']);
    assert.equal(observation?.state, 'completed');
    assert.deepEqual([observation.provider, observation.model, observation.effort, observation.mode],
      ['provider-1', 'model-1', 'low', 'mode-1']);
    assert.equal(observation.text, envelope);
  });
}

for (const [name, mutate, expected] of [
  ['erro em inspect', r => { r.inspect.Error = 'Synthetic error'; }, 'unknown'],
  ['permissão pendente', r => { r.inspect.PendingPermissions = [{ id: 'permission-1' }]; }, 'unknown'],
  ['arquivamento ausente', r => { delete r.inspect.Archived; }, 'unknown'],
  ['arquivamento de tipo inválido', r => { r.inspect.Archived = 'true'; }, 'unknown'],
  ['envelope inválido', r => { r.logs.items.at(-1).text = '{"status":"RED"}'; }, 'unknown'],
  ['erro anterior', r => { r.logs.items.unshift({ type: 'error' }); }, 'unknown'],
  ['operação anterior pendente', r => { r.logs.items.unshift({ type: 'tool_call', status: 'pending' }); }, 'unknown'],
  ['erro oculto por cauda de 80 itens', r => {
    const logs = r.logs;
    const items = [{ type: 'error' },
      ...Array.from({ length: 79 }, () => ({ type: 'assistant_message', text: 'Synthetic event.' })),
      logs.items.at(-1)];
    r.logs = cli => {
      const tail = cli.indexOf('--tail');
      return { ...logs, items: tail < 0 ? items : items.slice(-Number(cli[tail + 1])) };
    };
  }, 'unknown'],
  ['idle', r => { r.inspect.Status = 'idle'; }, 'completed'],
  ['running', r => { r.inspect.Status = 'running'; }, 'active'],
  ['cancelamento', r => { r.inspect.Status = 'cancelled'; }, 'failed'],
  ['erro terminal', r => { r.inspect.Status = 'error'; }, 'failed'],
]) {
  test(`AC04: ${name}`, async t => {
    const adapter = session(t, true);
    mutate(replies);
    const { observation } = await observeRouting(state, job, adapter);
    assert.equal(observation?.state, expected);
    if (name === 'cancelamento') assert.equal(observation.cancelled, true);
  });
}

for (const [name, mutate, inspected, contradictory] of [
  ['correlação divergente', r => { r.ls[0].labels.correlation = 'other'; }, false, true],
  ['run divergente', r => { r.ls[0].labels.run = 'other'; }, false, true],
  ['atribuição divergente', r => { r.ls[0].labels.assignment = 'other'; }, false, true],
  ['workspace divergente', r => { r.ls[0].workspaceId = 'other'; }, false, true],
  ['pasta divergente', r => { r.inspect.Cwd = otherRoot; }, true, true],
  ['ID de logs divergente', r => { r.logs.agentId = 'other'; }, true, true],
  ['ID de logs ausente', r => { delete r.logs.agentId; }, true, false],
  ['lista de sessões vazia', r => { r.ls = []; }, false, false],
]) {
  test(`AC04: ${name} torna a coleta inconclusiva sem fallback`, async t => {
    const adapter = session(t, false);
    mutate(replies);
    const observation = await observeRouting(state, job, adapter);
    assert.equal(observation.observation, undefined);
    assert.equal(Boolean(observation.contradictory), contradictory);
    assert.equal(calls.filter(([operation]) => operation === 'inspect').length, Number(inspected));
  });
}

test('AC04: caminho fornecido inválido recusa a inspeção sem usar o legado', async t => {
  const adapter = session(t, true);
  const confirmed = await adapter.find(job);
  assert.equal(confirmed.executionId, executionId);
  await assert.rejects(() => adapter.inspect(confirmed.executionId, null));
  assert.equal(calls.filter(([operation]) => operation === 'logs').length, 0);
  assert.ok(calls.filter(([operation]) => operation === 'inspect').length <= 1);
});

test('AC04: ausência positiva vinculada no dublê dispensa inspeção', async t => {
  const adapter = session(t);
  adapter.find = async ({ executionId: expectedId, ...binding }) => ({
    kind: 'definitive-absence', submissionEnded: true, executionId: null, ...binding,
  });
  const observed = await observeRouting(state, job, adapter);
  assert.equal(observed.negative, true);
  assert.equal(observed.absenceProof?.correlation, job.correlation);
  assert.deepEqual(calls.map(([operation]) => operation), ['status', 'workspace']);
});

const requestTool = {
  type: 'tool_call', name: 'agent_message', agentMessage: 'Synthetic request.',
  status: 'completed', error: null,
};

for (const [name, event, text, expected, withSender = true] of [
  ['mensagem válida', 'message', 'Synthetic request.', 'completed'],
  ['mensagem sem sender', 'message', 'Synthetic request.', 'completed', false],
  ['texto ilegível', 'message', 7, 'unknown'],
  ['texto ausente', 'message', undefined, 'unknown'],
  ['texto em branco', 'message', '   ', 'unknown'],
  ['evento errado', 'other', 'Synthetic request.', 'unknown'],
]) {
  test(`AC04 Windows · abertura em objeto com ${name}`, async t => {
    const adapter = session(t, true);
    replies.logs.items[0] = { ...requestTool, agentMessage: {
      event, text, ...(withSender ? { sender: { id: 'display-only', title: 'Synthetic sender' } } : {}),
    } };
    assert.deepEqual(await adapter.find(job), { executionId, cwd });
    const observation = await adapter.inspect(executionId, cwd);
    assert.deepEqual(calls.filter(([operation]) => operation === 'logs'), [['logs', '--', executionId]]);
    assert.equal(observation.state, expected);
    if (expected === 'completed') assert.equal(observation.text, envelope);
  });
}

for (const [name, fields, expected] of [
  ['estado ausente', {}, 'unknown'],
  ['estado nulo', { status: null }, 'unknown'],
  ['estado ilegível', { status: { value: 'completed' } }, 'unknown'],
  ['estado intermediário', { status: 'running' }, 'unknown'],
  ['estado desconhecido', { status: 'unrecognized' }, 'unknown'],
  ['completed com erro', { status: 'completed', error: 'Synthetic failure' }, 'unknown'],
  ['completed sem erro', { status: 'completed' }, 'completed'],
]) {
  test(`AC04: chamada intermediária com ${name}`, async t => {
    const adapter = session(t);
    replies.logs.items.splice(1, 0, { type: 'tool_call', name: 'synthetic_tool', ...fields });
    const { observation } = await observeRouting(state, job, adapter);
    assert.deepEqual(calls.filter(([operation]) => operation === 'logs'), [['logs', '--', executionId]]);
    assert.equal(observation?.state, expected);
  });
}

test('AC04: descoberta e observação preservam a grafia original no Windows', {
  skip: process.platform !== 'win32',
}, async t => {
  const root = realpathSync('ADAPTERS');
  const canonical = realpathSync.native('adapters');
  assert.notEqual(root, canonical);
  assert.equal(realpathSync.native(root), canonical);
  const adapter = session(t, false, canonical);

  await t.test('descoberta', async () => {
    assert.deepEqual(await adapter.resolveWorkspace(root), { workspaceId, cwd: root });
  });
  await t.test('observação', async () => {
    const { observation } = await observeRouting({ ...state, root }, { ...job, cwd: root }, adapter);
    assert.equal(observation?.state, 'completed');
    assert.equal(observation.cwd, root);
  });
});

test('AC04 R2: descoberta Windows exige unidade explícita ou UNC completo antes de resolver', {
  skip: process.platform !== 'win32',
}, async t => {
  const adapter = fake(t, { 'workspace ls': [row()] });
  const native = realpathSync.native;
  const unc = '\\\\synthetic-server\\synthetic-share';
  const rejected = [cwd.slice(2), `${cwd.slice(0, 2)}${cwd.slice(3)}`,
    '\\\\synthetic-server', `\\\\?\\${cwd}`, `\\\\.\\${cwd}`];
  // Simula o resultado da leitura de um compartilhamento, usando uma pasta real como destino.
  const resolve = t.mock.method(realpathSync, 'native', path =>
    path === unc || rejected.includes(path) ? native(cwd) : native(path));

  for (const path of [cwd, unc]) {
    replies['workspace ls'] = [row(workspaceId, path)];
    assert.deepEqual(await adapter.resolveWorkspace(cwd), { workspaceId, cwd });
  }
  for (const [index, path] of rejected.entries()) {
    await t.test(['volume implícito', 'relativo à unidade', 'UNC sem compartilhamento',
      'namespace estendido', 'namespace de dispositivo'][index], async () => {
      replies['workspace ls'] = [row(workspaceId, path)];
      resolve.mock.resetCalls();
      await assert.rejects(() => adapter.resolveWorkspace(cwd), identityError);
      assert.equal(resolve.mock.calls.some(call => call.arguments[0] === path), false);
    });
  }
  assert.deepEqual(calls, Array.from({ length: 7 }, () => ['workspace', 'ls', '--background']));
});

for (const [name, history, expected, metadata] of [
  ['abertura observada na CLI', [requestTool], 'completed'],
  ['somente envelope final', [], 'unknown'],
  ['evento inicial genérico', [{ type: 'tool_call', name: 'other', status: 'completed' }], 'unknown'],
  ['mensagem inicial em branco', [{ type: 'user_message', text: '  ' }], 'unknown'],
  ['histórico marcado como truncado', [requestTool], 'unknown', { truncated: true }],
  ['erro após abertura válida', [requestTool, { type: 'error' }], 'unknown'],
  ['cancelamento no histórico', [requestTool, { type: 'tool_call', status: 'cancelled' }], 'unknown'],
]) {
  test(`AC04 R2: closed com ${name}`, async t => {
    const adapter = session(t);
    const logs = replies.logs;
    const items = [...history, logs.items.at(-1)];
    replies.logs = { ...logs, ...metadata, items };

    const { observation } = await observeRouting(state, job, adapter);
    assert.deepEqual(calls.filter(([operation]) => operation === 'logs'), [['logs', '--', executionId]]);
    assert.equal(observation?.state, expected);
    if (expected === 'completed') assert.equal(observation.text, envelope);
  });
}

function redirectableRoot(t) {
  const fixture = mkdtempSync(join(process.cwd(), '.routing-root-'));
  const folder = join(fixture, 'root');
  const destination = join(fixture, 'other');
  mkdirSync(folder);
  mkdirSync(destination);
  let redirected = false;
  t.after(() => {
    if (redirected && process.platform !== 'win32') unlinkSync(folder);
    else rmdirSync(folder);
    rmdirSync(destination);
    rmdirSync(fixture);
  });
  const root = realpathSync(folder);
  const other = realpathSync(destination);
  assert.notEqual(root, other);

  const redirect = () => {
    rmdirSync(folder);
    try {
      symlinkSync(destination, folder, process.platform === 'win32' ? 'junction' : 'dir');
    } catch (error) {
      mkdirSync(folder);
      throw error;
    }
    redirected = true;
  };
  return { root, other, redirect, redirected: () => redirected };
}

for (const stage of ['workspace ls', 'ls', 'inspect', 'logs']) {
  test(`AC04 R2: coleta recusa raiz redirecionada em ${stage}`, async t => {
    const { root, other, redirect, redirected } = redirectableRoot(t);
    const adapter = session(t, false, root);
    const responses = replies;
    if (stage === 'workspace ls') {
      responses[stage] = () => {
        redirect();
        return [row(workspaceId, other)];
      };
    } else if (stage === 'ls') {
      const [listed] = responses.ls;
      responses.ls = () => {
        redirect();
        return [{ ...listed, cwd: other }];
      };
    } else if (stage === 'inspect') {
      const info = responses.inspect;
      responses.inspect = () => {
        redirect();
        return { ...info, Cwd: other };
      };
    } else {
      const { agentId, items } = responses.logs;
      responses.logs = () => {
        redirect();
        return { agentId, items };
      };
    }
    if (stage === 'workspace ls' || stage === 'ls') {
      responses.inspect.Cwd = other;
      responses.logs.cwd = other;
    }

    const observed = await observeRouting({ ...state, root }, { ...job, cwd: root }, adapter);
    assert.equal(redirected(), true, 'A coleta chegou ao ponto de troca da raiz');
    assert.equal(realpathSync(root) === other, true, 'O caminho passou a resolver para outra pasta');
    assert.equal(observed.observation?.state, undefined, 'A troca da raiz invalida a observação roteada');
    if (stage === 'inspect') {
      assert.deepEqual(calls.slice(2), [['ls', '--global', '--all', '--label', `run=${job.runId}`,
        '--label', `assignment=${job.assignmentId}`, '--label', `correlation=${job.correlation}`],
      ['inspect', '--', executionId], ['status']]);
      assert.equal(observed.confirmedId, executionId);
      assert.equal(observed.contradictory, true, 'A contradição na resposta de inspect refuta o vínculo');
    }
  });
}

for (const [name, change, refuted] of [
  ['ID contraditório durante troca', (row, fixture) => {
    fixture.redirect();
    return [{ ...row, id: 'other-session' }];
  }, true],
  ['raiz contraditória durante troca', (row, fixture) => {
    fixture.redirect();
    return [{ ...row, cwd: fixture.other }];
  }, true],
  ['troca sem contradição', (row, fixture) => {
    fixture.redirect();
    return [row];
  }, false],
  ['dados insuficientes', () => [null], false],
  ['contradição com perda de conexão', (row, fixture) => {
    process.env.PASEO_HOME = fixture.other;
    return [{ ...row, id: 'other-session' }];
  }, false],
]) {
  test(`AC04: recoleta com ${name}`, async t => {
    const fixture = redirectableRoot(t);
    const recollect = terminalRecollection(t, fixture.root);
    const [listed] = replies.ls;
    replies.ls = () => change(listed, fixture);
    await recollect(refuted, ['status', 'workspace', 'ls', ...(refuted ? ['status'] : [])]);
  });
}

test('AC13: sessão vinculada perde a raiz real durante a reconfirmação', async t => {
  const { root, other, redirect } = redirectableRoot(t);
  const adapter = session(t, false, root);
  const responses = replies;
  const status = responses.status;
  let observedLogs = false;
  const logs = responses.logs;
  responses.logs = () => {
    observedLogs = true;
    return logs;
  };
  responses.status = () => {
    if (observedLogs) redirect();
    return status;
  };
  const result = await observeRouting({ ...state, root }, { ...job, cwd: root }, adapter);
  assert.equal(result.observation, undefined);
  assert.notEqual(result.contradictory, true);
  assert.equal(realpathSync(root), other);
  assert.deepEqual(calls.map(([operation]) => operation), ['status', 'workspace', 'ls', 'inspect', 'logs', 'status']);
});

function terminalRecollection(t, root = cwd) {
  const adapter = session(t, false, root);
  const original = { ...job, cwd: root, executionId, state: 'completed', valid: true };
  const value = { ...state, root, jobs: [original] };
  original.executionProof = correlatedProof(value, original);
  assert.equal(hasExecutionProof(value, original), true);
  const before = { version: 1, value };
  let snapshot = before;
  const run = {
    read: () => snapshot,
    save(next, version) {
      assert.equal(version, snapshot.version);
      snapshot = { version: version + 1, value: next };
    },
  };

  return async (refuted, expectedCalls) => {
    await assert.rejects(() => reconcileRouted(run, adapter, before, job.assignmentId,
      () => assert.fail('A recoleta não pode produzir resultado terminal'),
      () => assert.fail('A recoleta não pode aceitar resultado')), { code: 'ROUTING_COLLECTION_INCONCLUSIVE' });
    const expected = structuredClone(before);
    if (refuted) {
      expected.version++;
      expected.value.jobs[0].executionProof.invalidated = true;
    }
    const [saved] = snapshot.value.jobs;
    assert.equal(saved.executionProof.invalidated, refuted ? true : undefined,
      'Somente uma contradição da origem confirmada invalida a prova');
    assert.deepEqual(snapshot, expected);
    assert.equal(hasExecutionProof(snapshot.value, saved), !refuted);
    assert.deepEqual(calls.map(([operation]) => operation), expectedCalls);
  };
}

for (const operation of ['workspace ls', 'ls', 'inspect', 'logs']) {
  test(`AC04 R2: recoleta refuta raiz que é arquivo regular em ${operation}`, async t => {
    const recollect = terminalRecollection(t);
    const file = realpathSync(join(cwd, 'paseo.mjs'));
    assert.equal(statSync(file).isFile(), true);
    if (operation === 'workspace ls') replies[operation][0].cwd = file;
    else if (operation === 'ls') replies.ls[0].cwd = file;
    else if (operation === 'inspect') replies.inspect.Cwd = file;
    else replies.logs.cwd = file;
    const sequence = ['status', 'workspace', 'ls', 'inspect', 'logs'];
    const expected = operation === 'workspace ls' ? ['status', 'workspace', 'status'] :
      [...sequence.slice(0, sequence.indexOf(operation) + 1), 'status'];
    await recollect(true, expected);
  });
}

for (const code of ['ENOENT', 'ENOTDIR']) {
  for (const [operation, sequence, setPath] of [
    ['workspace ls', ['status', 'workspace'], (r, path) => { r['workspace ls'][0].cwd = path; }],
    ['find', ['status', 'workspace', 'ls'], (r, path) => { r.ls[0].cwd = path; }],
    ['inspect', ['status', 'workspace', 'ls', 'inspect'], (r, path) => { r.inspect.Cwd = path; }],
    ['logs', ['status', 'workspace', 'ls', 'inspect', 'logs'], (r, path) => { r.logs.cwd = path; }],
  ]) {
    test(`AC04/AC13 R2: ${code} em ${operation} preserva prova e reserva`, async t => {
      const recollect = terminalRecollection(t);
      const file = join(cwd, 'paseo.mjs');
      const path = code === 'ENOENT' ? join(cwd, 'absent-routing-fixture') : join(file, 'child');
      if (code === 'ENOENT') {
        assert.throws(() => realpathSync.native(path), { code });
      } else {
        assert.equal(statSync(file).isFile(), true);
        // O código nativo para um descendente de arquivo pode variar por plataforma.
        const native = realpathSync.native;
        t.mock.method(realpathSync, 'native', candidate => {
          if (candidate === path) throw Object.assign(Error('Falha sintética de resolução'), { code });
          return native(candidate);
        });
      }
      setPath(replies, path);
      await recollect(false, sequence);
    });
  }
}

test('AC04/AC13 R2: ID divergente nos logs refuta mesmo com raiz não resolvida', async t => {
  const recollect = terminalRecollection(t);
  const path = join(cwd, 'absent-routing-fixture');
  assert.throws(() => realpathSync.native(path), { code: 'ENOENT' });
  replies.logs.cwd = path;
  replies.logs.agentId = 'other-session';
  await recollect(true, ['status', 'workspace', 'ls', 'inspect', 'logs', 'status']);
});

test('AC04 R2: recoleta refuta a raiz trocada dentro da resposta de inspect', async t => {
  const { root, other, redirect, redirected } = redirectableRoot(t);
  const recollect = terminalRecollection(t, root);
  const info = replies.inspect;
  replies.inspect = () => {
    redirect();
    return { ...info, Cwd: other };
  };
  await recollect(true, ['status', 'workspace', 'ls', 'inspect', 'status']);
  assert.equal(redirected(), true);
});

test('AC04 R2: recoleta preserva a prova diante de caminho ilegível', async t => {
  const recollect = terminalRecollection(t);
  const native = realpathSync.native;
  t.mock.method(realpathSync, 'native', path => {
    if (path === otherRoot) throw Object.assign(Error('Leitura sintética recusada'), { code: 'EACCES' });
    return native(path);
  });
  replies['workspace ls'][0].cwd = otherRoot;
  await recollect(false, ['status', 'workspace']);
});

test('AC04 R2: recoleta preserva a prova diante de caminho Windows sem volume', {
  skip: process.platform !== 'win32',
}, async t => {
  const recollect = terminalRecollection(t);
  const implicit = cwd.slice(2);
  assert.equal(realpathSync.native(implicit), realpathSync.native(cwd));
  replies['workspace ls'][0].cwd = implicit;
  await recollect(false, ['status', 'workspace']);
});

for (const [name, confirm, refuted] of [
  ['autoridade mudou', status => ({ ...status, serverId: 'other-authority' }), false],
  ['falha de consulta', () => { throw Error('Falha sintética na reconfirmação'); }, false],
  ['home retornado mudou', status => ({ ...status, home: cwd }), false],
  ['contexto local mudou', status => {
    process.env.FABRICA_ROUTING_HOST_ID = 'other-host';
    return status;
  }, false],
  ['origem reconfirmada', status => status, true],
]) {
  test(`AC04 R2: recoleta com raiz contraditória e ${name}`, async t => {
    const recollect = terminalRecollection(t);
    const status = replies.status;
    let workspaceRead = false;
    replies['workspace ls'] = () => {
      workspaceRead = true;
      return [row(workspaceId, otherRoot)];
    };
    replies.status = () => workspaceRead ? confirm(status) : status;
    await recollect(refuted, ['status', 'workspace', 'status']);
  });
}
