import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import test from 'node:test';
import { branchA, cli, fixture } from './ship-run.test.mjs';

const repository = 'fixture-owner/fixture-repo';
const url = 'https://github.com/' + repository + '/pull/41';
const pending = { mergeable: true, mergeable_state: 'blocked' };
const ready = { mergeable: true, mergeable_state: 'clean' };
const armed = { ...pending, auto_merge: { enabled_by: { id: 202 }, merge_method: 'squash' } };
const merged = {
  state: 'closed', merged: true, merged_at: '2026-01-02T10:00:00Z',
  merge_commit_sha: 'c'.repeat(40), auto_merge: null,
};
const refusal = 'GraphQL: Pull request Auto merge is not allowed for this repository (enablePullRequestAutoMerge)';
const privateDetail = 'CORPO_INTERNO Authorization: Bearer CREDENCIAL_TESTE https://privado.invalid/p?key=VALOR_TESTE';

const integrated = /integrad[oa]\b|mergead[oa]\b|(?:merge|integração) (?:já )?(?:realizad|concluíd|efetivad|confirmad|consumad)[oa]\b/i;
const scheduled = /\b(?:agendad[oa]|armad[oa]|programad[oa])|auto-merge (?:já )?(?:habilitado|ativado|ativo)\b/i;
const previouslyReady = /já (?:estava |está |era )?(?:pronto|apto|integrável)|(?:pronto|apto).*antes|prontidão prévia/i;
const uncertain = /sem confirmação|não confirmad[oa]|não (?:foi possível|consegui) confirmar|inconclusiv[oa]|incert[oa]/i;
const denied = /\b(?:recusa|recusad[oa]|negad[oa]|rejeitad[oa])\b|não (?:é )?permitid[oa]|desabilitad[oa]/i;

const repo = { id: 42, full_name: repository, fork: false };
const head = { repo, ref: branchA, sha: 'a'.repeat(40) };
const base = { repo, ref: 'main', sha: 'b'.repeat(40) };

const scenarios = [
  ['integração imediata após prontidão', { before: ready, after: merged }, 'integrado'],
  ['pedido armado com bloqueio', { after: armed }, 'agendado'],
  ['prontidão anterior', { before: ready, after: ready }, 'pronto'],
  ['recusa explícita', { after: pending, stderr: refusal + '\n' + privateDetail }, 'recusado'],
  ['integração apesar do erro do comando', { after: merged, stderr: refusal }, 'integrado'],
  ['código zero com bloqueio', { after: pending }, 'incerto'],
  ['prontidão apenas posterior', { after: ready }, 'incerto'],
  ['consulta indisponível', { after: null }, 'incerto'],
  ['falha de transporte', { after: pending, stderr: 'connection reset\n' + privateDetail }, 'incerto'],
  ['PR divergente', { after: { ...merged, number: 42 } }, 'incerto'],
  ['repositório divergente', {
    after: { ...merged, base: { ...base, repo: { ...repo, full_name: 'other/repo' } } },
  }, 'incerto'],
  ['ponta divergente', { after: { ...armed, head: { ...head, sha: 'd'.repeat(40) } } }, 'incerto'],
];

function readsPr([cmd, action, ...args]) {
  return cmd === 'gh' && action === 'api' &&
    args.some(arg => arg.split('?')[0].replace(/^\//, '') === 'repos/' + repository + '/pulls/41');
}

function observe(t, { before = pending, after, stderr = '' }) {
  const root = fixture(t, { legacy: true });
  const remote = { legacyMerge: { before, after, stderr } };
  const result = cli(root, ['ship', 'Ajustar'], { branch: branchA, remote });
  const output = result.stdout + '\n' + result.stderr;
  const requests = result.calls.filter(([cmd, group, action]) =>
    cmd === 'gh' && group === 'pr' && action === 'merge');
  const index = result.calls.indexOf(requests[0]);

  // Keep raw diagnostics and command arguments out of the assertion diff.
  return {
    status: result.status,
    published: result.stdout.includes(url),
    attempts: requests.length,
    target: [url, '--auto', '--squash'].every(arg => requests[0]?.includes(arg)),
    before: index >= 0 && result.calls.slice(0, index).some(readsPr),
    after: index >= 0 && result.calls.slice(index + 1).some(readsPr),
    leak: /CORPO_INTERNO|Authorization|CREDENCIAL_TESTE|privado\.invalid|VALOR_TESTE|enablePullRequestAutoMerge/i.test(output),
    integrado: integrated.test(output),
    agendado: scheduled.test(output),
    pronto: previouslyReady.test(output),
    recusado: denied.test(output),
    incerto: uncertain.test(output),
    wait: /aguard|espere|quando o CI|ficar verde/i.test(output),
    cause: /repositório|política|configuração/i.test(output),
    guidance: /confira|conferir|verifi|consulte|revise|peça|solicite|contate/i.test(output),
  };
}

test('Ship legado comunica o resultado confirmado do auto-merge', t => {
  const actual = {};
  const expected = {};
  for (const [name, response, outcome] of scenarios) {
    const observation = observe(t, response);
    const checks = {
      status: 0, published: true, attempts: 1, target: true, before: true, leak: false,
      integrado: outcome === 'integrado',
      agendado: outcome === 'agendado',
      recusado: outcome === 'recusado',
    };
    if (outcome !== 'integrado') checks.pronto = outcome === 'pronto';
    if (outcome !== 'pronto') checks.incerto = outcome === 'incerto';
    if (['integrado', 'agendado', 'incerto'].includes(outcome)) checks.after = true;
    if (outcome === 'integrado') checks.wait = false;
    if (outcome === 'recusado') {
      checks.cause = true;
      checks.guidance = true;
    }
    actual[name] = Object.fromEntries(Object.keys(checks).map(key => [key, observation[key]]));
    expected[name] = checks;
  }
  assert.deepEqual(actual, expected);
});

// cli() serializes its double as JSON. Build secondPull in the child so the
// actual Ship entry point sees a different response on just the second read.
async function runWithSecondPull() {
  const { default: child } = await import('node:child_process');
  const { syncBuiltinESMExports } = await import('node:module');
  const { branchA, withTransport } = await import(process.argv.pop());
  const { before, second, after } = JSON.parse(process.argv.pop());
  let observed = false;
  const remote = {
    legacyMerge: { before, after },
    secondPull(pr) {
      observed = true;
      return { ...pr, ...second, head: { ...pr.head, ...second.head } };
    },
  };
  // withTransport restores the builtins synchronously. Keep its doubles for
  // the asynchronous entry point only in this disposable CLI process.
  const { calls, transport } = withTransport(process.cwd(), { branch: branchA, remote }, {},
    () => ({ transport: { ...child } }));
  Object.assign(child, transport);
  syncBuiltinESMExports();
  await import(process.argv[1]);
  console.log(JSON.stringify({ observed, calls }));
}

function observeSecondPull(t, second) {
  const result = spawnSync(process.execPath, [
    '--input-type=module', '-e', 'await (' + runWithSecondPull.toString() + ')()',
    new URL('../ship/bin/ship.mjs', import.meta.url).href, 'ship', 'Ajustar',
    JSON.stringify({ before: pending, second: { ...second, body: privateDetail }, after: armed }),
    new URL('./ship-run.test.mjs', import.meta.url).href,
  ], {
    cwd: fixture(t, { legacy: true }), encoding: 'utf8', timeout: 30000,
    env: { ...process.env, NODE_OPTIONS: '', GH_HOST: 'github.com',
      FABRICA_POLICY: undefined, FABRICA_PROOF: undefined, SHIP_RUN_DOUBLE: undefined },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) return { status: result.status };
  const lines = result.stdout.trimEnd().split(/\r?\n/);
  const { observed, calls } = JSON.parse(lines.pop());
  const output = lines.join('\n') + '\n' + result.stderr;
  const first = calls.findIndex(readsPr);
  const next = calls.findIndex((call, index) => index > first && readsPr(call));
  const verified = ['statuses', 'check-runs'].every(endpoint =>
    calls.slice(first + 1, next).some(([cmd, action, resource]) =>
      cmd === 'gh' && action === 'api' &&
      resource.split('?')[0] === 'repos/' + repository + '/commits/' + head.sha + '/' + endpoint));
  const requests = calls.filter(([cmd, group, action]) =>
    cmd === 'gh' && group === 'pr' && action === 'merge');
  const request = requests[0];
  const index = calls.indexOf(request);
  const flag = request?.indexOf('--match-head-commit');
  return {
    status: result.status, published: output.includes(url),
    checkedThenObserved: first >= 0 && verified && observed && next > first,
    attempts: requests.length,
    bound: index > next && flag >= 0 && request[flag + 1] === head.sha &&
      [url, '--auto', '--squash'].every(arg => request.includes(arg)),
    confirmedAfter: index >= 0 && calls.slice(index + 1).some(readsPr),
    incerto: uncertain.test(output), agendado: scheduled.test(output),
    integrado: integrated.test(output), pronto: previouslyReady.test(output), recusado: denied.test(output),
    leak: /CORPO_INTERNO|Authorization|CREDENCIAL_TESTE|privado\.invalid|VALOR_TESTE/i.test(output),
  };
}

test('Ship legado recusa troca de ponta antes do pedido de merge', t => {
  const changed = { sha: 'd'.repeat(40) };
  const stopped = {
    status: 0, published: true, checkedThenObserved: true, attempts: 0,
    bound: false, confirmedAfter: false, incerto: true, agendado: false,
    integrado: false, pronto: false, recusado: false, leak: false,
  };
  const stable = { ...stopped, attempts: 1, bound: true, confirmedAfter: true, incerto: false, agendado: true };
  const matrix = [
    ['A → A', pending, stable],
    ['A já agendada', armed, { ...stopped, incerto: false, agendado: true }],
    ['A já integrada', merged, { ...stopped, incerto: false, integrado: true }],
    ['A → B', { ...pending, head: changed }, stopped],
    ['B já agendada', { ...armed, head: changed }, stopped],
    ['B já integrada', { ...merged, head: changed }, stopped],
    ['outro PR', { ...pending, number: 42 }, stopped],
    ['outra origem', { ...pending, head: { ref: 'feat/42-outra' } }, stopped],
    ['outro repositório', { ...pending, base: { ...base, repo: { ...repo, id: 43 } } }, stopped],
  ];
  const actual = {};
  const expected = {};
  for (const [name, second, outcome] of matrix) {
    actual[name] = observeSecondPull(t, second);
    expected[name] = outcome;
  }
  assert.deepEqual(actual, expected);
});
