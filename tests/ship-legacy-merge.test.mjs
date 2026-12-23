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
