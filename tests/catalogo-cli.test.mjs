import assert from 'node:assert/strict';
import test from 'node:test';
import { factoryCommand } from '../core/factory-cli.mjs';

const root = process.cwd();

test('C31 · a CLI recusa concessões sem terminal e não aceita lote por argumento', async () => {
  const result = await factoryCommand(['config', 'grant', root]);
  assert.equal(result.error, 'PROJECT_TERMINAL_REQUIRED');
  assert.ok((await factoryCommand(['config', 'grant', root, 'escopo.json'])).error);
});

function fixture(answers) {
  const calls = [], prompts = [];
  const account = { id: 'acc_demo', service: false, role: 'owner' };
  const target = { adapter: 'paseo', authority: 'host', provider: 'p', model: 'a/M:1[v]',
    effort: 'medium', mode: 'normal', service: 's', qualityClass: 2, allowedData: ['internal'] };
  const reserved = { ...target, id: 'd1' };
  const access = { authority: 'host', account, accounts: [account, { id: 'robot:controle/1', service: true }] };
  const options = {
    interactive: true, env: {}, tell: line => prompts.push(line), ask: async () => answers.shift() ?? '',
    adapter: {
      grantIdentity: async () => access,
      listProviders: () => [{ provider: 'p', enabled: 'Enabled', status: 'available', defaultMode: 'normal' }],
      listModels: () => [{ id: target.model, thinkingOptionIds: ['medium'] }],
    },
    grantTargets(path, request) { calls.push({ path, ...request }); return [reserved]; },
    listGrants: () => [{ accountId: account.id, active: true, expiresAt: '2099-01-01T00:00:00.000Z', target: reserved }],
    revokeTargets(path, ids) { calls.push({ path, ids }); return ids.length; },
    projectCommand(action, path, input) {
      if (action === 'read') return { revision: 'r1' };
      if (input.confirm) { calls.push({ action, path, input }); return { revision: 'r2' }; }
      return { previewId: 'review', previousPatch: { localTargets: [reserved] }, patch: {}, impacts: [], warnings: [] };
    },
  };
  return { options, calls, prompts, target, access };
}

test('C09/C31 · o operador concede apenas a combinação mostrada, com prazo e confirmação', async () => {
  const { projectGrantCommand } = await import('../core/project-grant-cli.mjs');
  const flow = ['1', '1', '1', '1', '1', 's', '2', 'internal', '', 'n', '7'];
  const { options, calls, prompts, target } = fixture([...flow, 'CONCEDER']);
  await projectGrantCommand('grant', root, options);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].accountId, 'acc_demo');
  assert.deepEqual(calls[0].targets, [target]);
  assert.ok(Date.parse(calls[0].expiresAt) > Date.now());
  assert.match(prompts.join(' '), /a\/M:1\[v\]/);
  assert.doesNotMatch(prompts.join(' '), /robot/);
  for (const env of [{ CI: 'true' }, { PASEO_AGENT_ID: 'agent' }, { CODEX_THREAD_ID: 'thread' }]) {
    await assert.rejects(projectGrantCommand('grant', root, { ...options, env }), /PROJECT_TERMINAL_REQUIRED/);
  }
  for (const mutation of ['cancel', 'account', 'duplicate', 'offer']) {
    const f = fixture([...flow, mutation === 'cancel' ? '' : 'CONCEDER']);
    if (mutation === 'account') f.access.account.service = true;
    if (mutation === 'duplicate') f.access.accounts[1].id = f.access.account.id;
    if (mutation === 'offer') f.options.adapter.listModels = () => [{ id: target.model, thinkingOptionIds: [] }];
    await assert.rejects(projectGrantCommand('grant', root, f.options));
    assert.equal(f.calls.length, 0);
  }
});

test('C31/C37 · revogação e retorno confirmam escopo ou prévia sem editar JSON', async () => {
  const { projectGrantCommand } = await import('../core/project-grant-cli.mjs');
  const { options, calls } = fixture(['1', 'REVOGAR', 'CONVERTER', 'RECUPERAR']);
  await projectGrantCommand('revoke', root, options);
  assert.deepEqual(calls[0].ids, ['d1']);
  for (const action of ['downgrade', 'recover']) {
    await projectGrantCommand(action, root, options);
    assert.equal(calls.at(-1).action, action);
    assert.equal(calls.at(-1).input.confirm, true);
    assert.equal(calls.at(-1).input.previewId, 'review');
    assert.ok(calls.at(-1).input.operationId);
  }
});
