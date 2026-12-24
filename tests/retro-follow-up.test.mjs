import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { triageRetro, validateRetro } from '../retro/lib/control.mjs';
import { qualityContextDigest } from '../tdd-orchestrator/lib/quality.mjs';
import { inventory, openRun } from '../core/store.mjs';
import { gateNames } from '../core/validation.mjs';
import { promote } from '../core/wave.mjs';
import { factoryOperation } from '../core/factory-cli.mjs';
import { openRetroIssueStore } from '../core/retro-issues-store.mjs';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const runId = 'retro-local';
const delivery_report = '.omp/state/delivery.json';

function put(root, file, value) {
  const bytes = typeof value === 'string' ? value : JSON.stringify(value);
  const target = path.join(root, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, bytes);
  return { path: file, sha256: sha(bytes) };
}

// Entrega mínima com inventário real e recibos sintéticos verificáveis.
function delivery(root) {
  put(root, 'README.md', '[Guia](docs/guide.md)');
  put(root, 'docs/guide.md', 'F-001 AC-009 retorna um.');
  put(root, 'src/main.mjs', 'export const answer = 1;');
  put(root, 'tests/main.test.mjs', '// Verificar o valor retornado.');
  const baseline = inventory(root);
  put(root, 'docs/guide.md', 'F-001 AC-009 passa a retornar dois.');
  put(root, 'src/main.mjs', 'export const answer = 2;');
  const revision = inventory(root).digest;
  const review = { author: 'autor', reviewer: 'revisor', independent: true, revision,
    documentation_current: true, security_reviewed: true };
  const checks = ['secrets', 'dependencies'].map(id => ({
    id, status: 'PASS', method: 'Inspeção sintética local', revision
  }));
  const report = {
    schema_version: 1, baseline, revision,
    context: { run_id: runId, purpose: 'Validar a entrega local', environment: { runtime: process.version, platform: process.platform },
      criteria: [{ id: 'AC-009', description: 'Retornar dois', type: 'behavioral' }],
      instructions: [put(root, '.omp/state/instructions.md', 'Conferir o valor do produto.')] },
    changes: [
      { path: 'src/main.mjs', impact: 'functional', reason: 'Alterar o valor', features: ['F-001'],
        acceptance: ['AC-009'], tests: ['tests/main.test.mjs'], docs: ['docs/guide.md'] },
      { path: 'docs/guide.md', impact: 'none', reason: 'Atualizar o guia', features: [], acceptance: [], tests: [], docs: [] }
    ],
    documentation: Object.fromEntries(['catalog', 'specification', 'guide', 'history'].map(k => [k, 'docs/guide.md'])),
    security: { risk: 'low', rationale: 'Ensaio local com dados sintéticos', checks, findings: [] }, review
  };
  const expectedContextDigest = qualityContextDigest(report);
  for (const owner of [review, ...checks]) {
    const name = owner.id ?? 'review';
    const source = put(root, '.omp/state/' + name + '.txt', 'Observação independente de ' + name);
    owner.context_digest = expectedContextDigest;
    owner.evidence = put(root, '.omp/state/' + name + '.json', {
      revision, context_digest: expectedContextDigest, source,
      ...(owner === review && { author: review.author, reviewer: review.reviewer })
    });
  }
  put(root, delivery_report, report);
  return { baseline, revision, expectedContextDigest };
}

// A operação das políticas vigentes lê a aprovação pelo mesmo contrato de run local.
function approvedRun(root, { baseline, revision }) {
  const run = openRun(root, runId);
  const files = ['docs/guide.md', 'src/main.mjs'];
  const gates = Object.fromEntries(gateNames.map(k => [k, { status: 'PASS', evidence: 'Ensaio local de ' + k }]));
  const job = (taskId, phase, role, axis = null) => ({
    taskId, assignmentId: taskId, phase, role, axis, files, revision, output: revision,
    executionId: 'instance-' + taskId, valid: true, state: 'completed', delta: [], attempt: 0,
    writes: phase === 'GREEN' ? files : [], responseDigest: sha(taskId),
    result: { assignment: taskId, revision, status: ['RED', 'GREEN'].includes(phase) ? phase : 'PASS',
      evidence: 'Observação sintética local', findings: [], ...(phase === 'VALIDATE' && { gates }) }
  });
  const jobs = [job('SliceRED', 'RED', 'test-author'), job('SliceGREEN', 'GREEN', 'backend-developer'),
    job('Review-technical', 'REVIEW', 'deep-reviewer', 'technical'),
    job('Review-requirements', 'REVIEW', 'deep-reviewer', 'requirements'), job('Validate', 'VALIDATE', 'validator')];
  const proof = ({ assignmentId, executionId }, exitCode) => ({ revision, assignmentId, author: executionId, exitCode });
  run.save({
    root, runId, baseline, files, sources: files, tests: ['tests/main.test.mjs'], jobs,
    alignment: { delivery: 'local', route: 'short', status: 'READY', goal: 'Atualizar o valor', criteria: ['Retornar dois'], decisions: [] },
    progress: jobs.map(({ taskId }) => ({ taskId, attempt: 0 })), tasks: jobs.map(({ taskId }) => ({ taskId })),
    integration: { revision }, red: proof(jobs[0], 1), green: proof(jobs[1], 0)
  }, 0);
  assert.equal(promote(run).revision, revision);
  return run;
}

function recommendations(followUp) {
  const items = Array.isArray(followUp) ? followUp : followUp?.items;
  assert.ok(Array.isArray(items), 'followUp deve listar as recomendações');
  const byId = new Map(items.map(item => [item.id ?? item.proposal, item]));
  assert.equal(items.length, 2);
  assert.deepEqual([...byId.keys()].sort(), ['P-1', 'P-2']);
  for (const item of items) assert.match(next(item), /\S/u, 'Cada proposta precisa de uma próxima ação');
  return [byId.get('P-1'), byId.get('P-2')];
}
const next = item => item.nextAction ?? item.next_action ?? item.next;

test('A retrospectiva apresenta as recomendações e a próxima ação antes de encerrar', async t => {
  const base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'retro-local-')));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const root = path.join(base, 'produto');
  const home = path.join(base, 'operador');
  fs.mkdirSync(home);
  t.mock.method(os, 'homedir', () => home);
  const network = t.mock.method(globalThis, 'fetch', () => { throw Error('Rede proibida'); });
  const store = openRetroIssueStore({ home });
  const fixture = delivery(root);
  const evidence = [put(root, '.omp/state/observacao-privada.txt', 'Observação sintética')];
  const request = { reason: 'Revisar o produto', evidence, requested: true, opt_out: false, first_pilot: false,
    significant_failure: false, significant_rework: false, user_unblock: false };
  const safe = { id: 'P-1', priority: 'high', target: 'product', evidence,
    action: 'Conferir o valor', success_criterion: 'A saída contém dois' };
  const retained = { ...safe, id: 'P-2', priority: 'low', action: 'Revisar campo interno',
    success_criterion: 'Conferir coluna A/B' };
  const analysis = { status: 'COMPLETE', run_id: runId, delivery_revision: fixture.revision,
    sources: evidence, findings: [], proposals: [safe, retained], limitations: [], next_action: 'Avaliar as duas propostas' };

  const options = { expectedContextDigest: fixture.expectedContextDigest };
  const decision = triageRetro(root, { ...request, ...options, run_id: runId, route: 'full', delivery_report });
  assert.equal(decision.required, true);
  const validate = report => validateRetro(root, decision, report, options);
  assert.deepEqual(validate({ ...analysis, proposals: [] }), { ok: true, errors: [] });
  const invalid = validate({ ...analysis, delivery_revision: '0'.repeat(64) });
  assert.equal(invalid.ok, false);
  assert.ok(invalid.errors.length > 0);
  assert.equal(Object.hasOwn(invalid, 'followUp'), false);
  const portable = validate(analysis);
  assert.equal(portable.ok, true);
  assert.deepEqual(portable.errors, []);
  assert.equal(store.inspect(), false);
  assert.equal(fs.existsSync(path.join(root, '.factory')), false);

  const run = approvedRun(root, fixture);
  const cliState = run.read().value;
  const retro = async (data, target = run) => {
    const file = path.join(base, 'entrada.json');
    fs.writeFileSync(file, JSON.stringify({ caller: 'tdd', ...request, ...data }));
    return factoryOperation(target, 'retro', [file]);
  };
  const emptyId = 'retro-sem-propostas';
  const emptyRun = openRun(root, emptyId);
  emptyRun.save({ ...run.read().value, runId: emptyId }, 0);
  const empty = await retro({ analysis: { ...analysis, run_id: emptyId, proposals: [] } }, emptyRun);
  assert.equal(empty.status, 'ok');
  assert.equal(Object.hasOwn(empty, 'followUp'), false);
  assert.equal(store.inspect(), false);
  const triage = await retro({});
  assert.equal(triage.status, 'ok');
  assert.equal(Object.hasOwn(triage, 'followUp'), false);
  assert.equal(store.inspect(), false);
  const result = await retro({ analysis });
  assert.equal(result.status, 'ok');
  const saved = run.read();
  assert.deepEqual(saved.value.retro.analysis, analysis);
  assert.equal(saved.value.delivery.status, 'APPROVED');
  assert.equal(JSON.stringify(saved.value).includes('"followUp"'), false);
  assert.equal(network.mock.callCount(), 0);

  assert.deepEqual([Boolean(portable.followUp), Boolean(result.followUp)], [true, true],
    'A validação portátil e a operação retro devem devolver followUp na própria resposta');
  for (const response of [portable, result]) {
    const output = JSON.stringify(response);
    for (const privateText of [retained.action, retained.success_criterion, evidence[0].path, evidence[0].sha256, 'https://'])
      assert.equal(output.includes(privateText), false, 'O retorno deve omitir material privado e links sem confirmação');
  }
  const [publicItem, privateItem] = recommendations(portable.followUp);
  assert.equal(publicItem.priority, safe.priority);
  assert.equal(privateItem.priority, retained.priority);
  assert.ok(JSON.stringify(publicItem).includes(safe.action));
  assert.ok(JSON.stringify(publicItem).includes(safe.success_criterion));
  assert.match(next(privateItem), /privad|private|review|revis/i);
  assert.notEqual(next(privateItem), next(publicItem));

  // Sem destino comprovado, preparar deve registrar pendências, sem consentimento.
  for (const item of recommendations(result.followUp)) assert.equal(item.state, 'PENDING');
  const records = store.list({ root, runId });
  assert.deepEqual(records.map(r => [r.origin.proposal, r.state, r.code, r.decision, r.intentAt]), [
    ['P-1', 'PENDING', 'RETRO_TARGET_UNRESOLVED', null, null],
    ['P-2', 'PENDING', 'RETRO_TARGET_UNRESOLVED', null, null]
  ]);
  assert.equal(Object.hasOwn(await retro({}), 'followUp'), false);
  const [first] = records;
  const refusal = { ...first, project: { host: 'github.com', owner: 'exemplo', repo: 'produto',
    id: null, fullName: null, visibility: null }, actor: 'operador', state: 'SKIPPED',
    code: 'RETRO_CONSENT_REFUSED', decision: 'refused', decidedAt: '2026-01-01T00:00:00.000Z' };
  assert.equal(store.put(first.key, refusal), true);
  const replay = await retro({ analysis });
  assert.equal(recommendations(replay.followUp)[0].state, 'SKIPPED');
  assert.deepEqual(store.read(first.key), refusal);
  assert.equal(run.read().version, saved.version);
  assert.equal(network.mock.callCount(), 0);

  // Entrada real sem routing, com evidência de triagem distinta da análise privada.
  const { spawnSync } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const cli = fileURLToPath(new URL('../bin/factory.mjs', import.meta.url));
  const cliId = 'retro-cli-local';
  const cliRun = openRun(root, cliId);
  assert.equal(Object.hasOwn(cliState, 'routing'), false);
  cliRun.save({ ...cliState, runId: cliId }, 0);
  const cliAnalysis = { ...analysis, run_id: cliId };
  const cliEvidence = [put(root, '.omp/state/triagem.txt', 'Triagem sintética')];
  const input = path.join(base, 'retro-cli.json');
  fs.writeFileSync(input, JSON.stringify({ caller: 'tdd', ...request, evidence: cliEvidence, analysis: cliAnalysis }));
  // O mock de fetch do processo pai não acompanha o filho.
  const guard = 'data:text/javascript,' + encodeURIComponent('globalThis.fetch = () => process.exit(97)');
  const child = spawnSync(process.execPath, ['--import', guard, cli, 'retro', root, cliId, input], {
    cwd: base, encoding: 'utf8', timeout: 15000, env: { HOME: home, USERPROFILE: home }
  });
  assert.equal(child.status, 0, 'A CLI retro deve concluir sem chamar fetch');
  assert.equal(child.stderr, '');
  for (const privateText of [retained.action, retained.success_criterion, evidence[0].path, evidence[0].sha256, 'https://'])
    assert.equal(child.stdout.includes(privateText), false, 'A CLI deve resguardar a análise e omitir links sem confirmação');
  const { followUp, ...legacy } = JSON.parse(child.stdout);
  const checkpoint = cliRun.read().value;
  assert.equal(legacy.decision_status, 'COMPLETE');
  assert.deepEqual(legacy, checkpoint.retro.decision);
  assert.deepEqual(checkpoint.retro.analysis, cliAnalysis);
  assert.equal(checkpoint.delivery.status, 'APPROVED');
  assert.equal(JSON.stringify(checkpoint).includes('"followUp"'), false);
  assert.ok(followUp, 'A CLI retro sem routing deve devolver followUp junto da decisão COMPLETE com propostas');
  for (const item of recommendations(followUp)) assert.equal(item.state, 'PENDING');
  const pending = store.list({ root, runId: cliId });
  assert.deepEqual(pending.map(r => [r.origin.proposal, r.state, r.code, r.decision, r.intentAt, r.number, r.url]), [
    ['P-1', 'PENDING', 'RETRO_TARGET_UNRESOLVED', null, null, null, null],
    ['P-2', 'PENDING', 'RETRO_TARGET_UNRESOLVED', null, null, null, null]
  ]);
});
