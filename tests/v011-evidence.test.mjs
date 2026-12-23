import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gateNames } from '../core/validation.mjs';
import { fixture, hash, put, read } from './v011-config.test.mjs';
import { collect, green, phase, product, propose, reviewAndValidate, sharedGreen, wrong } from './v011-integration.test.mjs';

const inconclusive = 'ROUTING_COLLECTION_INCONCLUSIVE';
const sessions = (f, rows) => put(f.mock.sessions, rows.map(r => JSON.stringify(r)).join('\n') + '\n');
const receipt = (stage, status, error = null) => ({
  code: error ? 1 : 0, body: { version: 1, operation: 'collect', stage, status, error }, stderr: '',
});

function integrated(t) {
  const f = fixture(t);
  const [writer] = sharedGreen(f);
  propose(f, writer, green);
  assert.equal(f.wave('resume').phase, 'review');
  return f;
}

function validated(t) {
  const f = integrated(t);
  reviewAndValidate(f, 2);
  assert.equal(f.wave('resume').nextAction, 'promote');
  return f;
}

const recovery = 'V11-AC14 a AC21: fluxo e recuperação comuns e worktree, manifesto/diário e prova real por fatia, identidade por escopo e retomada idempotente. Não tocar em Git do projeto. Operações Git somente em repositórios descartáveis de testes por subprocessos sob controle da suíte quando cabível.';

test(recovery, t => {
  const f = validated(t);
  const [job] = phase(f, 'validate');
  const before = f.state();
  const rows = f.starts();
  f.env.FABRICA_ROUTING_HOST_ID = 'outro-host';
  assert.deepEqual(collect(f, job), { code: 1, body: null, stderr: 'ROUTING_CONTEXT_INVALID' });
  f.env.FABRICA_ROUTING_HOST_ID = job.hostId;
  sessions(f, rows.filter(r => r.id !== job.executionId));
  const absent = collect(f, job);
  assert.deepEqual(f.state(), before);
  sessions(f, rows);
  assert.deepEqual(collect(f, job), receipt('validate', 'completed'));
  assert.deepEqual(f.state(), before);
  assert.deepEqual(absent, receipt('validate', 'completed', inconclusive),
    'sessão ausente após admissão exige JSON em stdout, estado confirmado e stderr vazio');
});

test(recovery, t => {
  const f = validated(t);
  const [job] = phase(f, 'validate');
  const file = product(f, 'filtro.mjs');
  const before = f.state();
  assert.equal(job.output, before.current.digest);
  assert.deepEqual(collect(f, job), receipt('validate', 'completed'));
  put(file, wrong);
  const changed = collect(f, job);
  assert.equal(read(file), wrong);
  assert.deepEqual(f.state(), before);
  put(file, green);
  assert.deepEqual(collect(f, job), receipt('validate', 'completed'));
  assert.deepEqual(f.state(), before);
  assert.deepEqual(changed, receipt('validate', 'completed', inconclusive),
    'edição posterior ao terminal impede confirmação sem avançar a geração');
});

test(recovery, t => {
  const f = validated(t);
  const [job] = phase(f, 'validate');
  const rows = f.starts();
  delete rows.find(r => r.id === job.executionId).Mode;
  sessions(f, rows);
  const file = product(f, 'filtro.mjs');
  put(file, wrong);
  const before = f.state();
  const same = collect(f, job);
  const snapshot = f.state();
  // Com digest diferente, o conflito precede tanto a configuração quanto o inventário.
  const changed = { ...f.mock.replies[job.assignmentId], evidence: 'segunda observação' };
  f.mock.replies[job.assignmentId] = changed;
  assert.deepEqual(collect(f, job), receipt('validate', 'invalid', inconclusive));
  const [final] = phase(f, 'validate');
  assert.equal(final.error, 'Conflicting terminal results');
  assert.equal(final.conflictDigest, hash(JSON.stringify([job.executionId, 'completed', JSON.stringify(changed)])));
  assert.equal(final.responseDigest, job.responseDigest);
  assert.deepEqual(final.result, job.result);
  assert.equal(final.executionProof.invalidated, true);
  assert.equal(read(file), wrong);
  assert.deepEqual(same, receipt('validate', 'completed', inconclusive),
    'mesmo digest e inventário divergente não assentam rejeição por configuração');
  assert.deepEqual(snapshot, before);
});

test('V11-AC21 · a evolução comprovada de outra fatia preserva a correlação do RED histórico', t => {
  const f = fixture(t, 2);
  const writers = sharedGreen(f);
  const [red] = phase(f, 'RED');
  const prior = f.state().current.digest;
  assert.ok(red.valid && red.acceptance);
  for (const writer of writers) propose(f, writer, green);
  assert.deepEqual(f.wave('resume').slices.slice(0, 2).map(s => s.state), ['integrated', 'integrated']);
  const before = f.state();
  assert.notEqual(before.current.digest, prior);
  assert.equal(read(product(f, 'ordem.mjs')), green);
  assert.deepEqual(collect(f, red), receipt('RED', 'completed'));
  assert.deepEqual(f.state(), before);
  assert.equal(f.starts().length, before.jobs.length);
});

const promotion = 'V11-AC22 a AC24: revisão, promoção, compatibilidade de pacote incluindo módulos novos. TDD cobre aceites executáveis na suíte focal node --test com limite de 30 s da prova e dados fictícios, sem criar arquivos persistentes fora do escopo. Piloto externo, documentação distribuída e testes de plataforma conduzidos pela coordenação separadamente. Não simular aprovação ou execução real. Escopo funcional completo, evitar implementação superficial.';

for (const field of ['Thinking', 'Mode']) test(promotion, t => {
  const f = integrated(t);
  f.wave('next');
  for (const job of f.state().jobs.filter(j => j.phase === 'REVIEW')) f.reply(job, 'PASS', { findings: [] });
  assert.equal(f.wave('resume').phase, 'validation');
  f.wave('next');
  const validator = () => phase(f, 'validate')[0];
  const job = validator();
  const rows = f.starts();
  const incomplete = structuredClone(rows);
  const row = incomplete.find(r => r.id === job.executionId);
  assert.ok(row[field]);
  delete row[field];
  sessions(f, incomplete);
  const gates = Object.fromEntries(gateNames.map(k => [k, { status: 'PASS', evidence: 'ensaio ' + k }]));
  f.reply(job, 'PASS', { findings: [], gates });
  const a = f.mock.replies[job.assignmentId];
  const before = f.wave();
  const first = collect(f, job);
  const rejected = validator();
  const saved = f.wave();
  sessions(f, rows);
  // Uma repetição com a configuração completa não pode convalidar A.
  if (field === 'Mode') collect(f, job);
  const replay = validator();
  const replayGeneration = f.wave().generation;
  const b = { ...a, evidence: 'outro laudo na mesma sessão' };
  f.mock.replies[job.assignmentId] = b;
  const conflict = collect(f, job);
  const final = validator();
  const after = f.wave();
  assert.deepEqual([saved.remaining, after.remaining, f.starts().length], [before.remaining, before.remaining, rows.length]);
  assert.deepEqual({
    terminal: rejected.observedState, digestA: rejected.responseDigest === hash(JSON.stringify(a)),
    correlated: rejected.executionProof?.correlation === job.correlation,
    diagnostic: rejected.error, valid: rejected.valid, persisted: saved.generation > before.generation,
    occupied: saved.occupied, replayValid: !!replay.valid, conflict: final.error,
    invalidated: final.executionProof?.invalidated, digestB: final.conflictDigest ===
      hash(JSON.stringify([job.executionId, 'completed', JSON.stringify(b)])),
  }, {
    terminal: 'completed', digestA: true, correlated: true, diagnostic: 'Unexpected execution settings',
    valid: false, persisted: true, occupied: 0, replayValid: false,
    conflict: 'Conflicting terminal results', invalidated: true, digestB: true,
  }, 'primeira resposta sem ' + field + ' permanece rejeitada e prevalece sobre B');
  assert.equal(first.body?.stage, 'validate');
  assert.equal(first.stderr, '');
  assert.equal(replayGeneration, saved.generation);
  assert.deepEqual(replay, rejected);
  assert.ok(after.generation > saved.generation);
  assert.deepEqual(conflict, receipt('validate', 'invalid', inconclusive));
  assert.equal(final.responseDigest, rejected.responseDigest);
  assert.equal(final.valid, false);
  assert.deepEqual(final.executionProof, { ...rejected.executionProof, invalidated: true });
  assert.deepEqual(collect(f, job), conflict);
  assert.deepEqual(f.wave(), after);
  assert.equal(f.run('promote').code, 1);
  assert.ok(!f.state().delivery);
});
