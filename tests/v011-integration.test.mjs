import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { test as nodeTest } from 'node:test';
import { fileURLToPath } from 'node:url';
import { inventory } from '../core/store.mjs';
import { gateNames } from '../core/validation.mjs';
import { documents, fixture, hash, put, read } from './v011-config.test.mjs';

const test = resolve(process.argv[1]) === fileURLToPath(import.meta.url) ? nodeTest : () => {};
const original = 'export const value = 0;\n';
const green = 'export const value = 1;\n';
const wrong = 'export const value = 2;\n';
const product = (f, file) => join(f.root, file);
const phase = (f, key) => f.state().jobs.filter(j => j.routingKey === key);
const sliceId = job => job.sliceId ?? job.routingDecision.sliceId;
const spec = (f, id) => f.plan.slices?.find(s => s.id === id) ?? f.plan;
const status = f => f.wave().slices.map(s => s.state);

function assertion(f, id) {
  const slice = spec(f, id);
  const title = f.plan.demand.criteria[(slice.criteria?.[0] ?? 1) - 1];
  return [
    "import { test } from 'node:test';",
    "import assert from 'node:assert/strict';",
    "import { value } from './" + slice.sources[0] + "';",
    'test(' + JSON.stringify(title) + ', () => assert.equal(value, 1));',
  ].join('\n');
}

// O caminho atribuído vem da tentativa ou da instrução entregue ao autor.
function proposalDir(f, job) {
  const prompt = f.starts().find(s => s.labels.assignment === job.assignmentId).prompt.replaceAll('\\', '/');
  const assigned = job.proposalDir ?? job.proposalPath ??
    prompt.match(/\.factory\/runs\/[A-Za-z0-9_./-]+/)?.[0];
  assert.ok(assigned, 'a tentativa deve identificar a própria pasta de proposta');
  const dir = resolve(f.root, assigned.replace(/\/manifest\.json$/, ''));
  const sub = relative(f.runDir, dir);
  assert.ok(sub && !sub.startsWith('..') && dir.startsWith(f.runDir + sep));
  return dir;
}

function propose(f, job, bytes, edit = () => {}) {
  const slice = spec(f, sliceId(job));
  const path = (job.routingKey === 'RED' ? slice.tests : slice.sources)[0];
  const target = product(f, path);
  const file = { path, before: fs.existsSync(target) ? hash(read(target)) : null,
    after: hash(bytes), size: Buffer.byteLength(bytes) };
  edit(file);
  const dir = proposalDir(f, job);
  const payload = put(join(dir, 'payload/0'), bytes);
  const manifest = { version: 1, assignment: job.assignmentId, revision: job.revision, files: [file] };
  const raw = JSON.stringify(manifest);
  put(join(dir, 'manifest.json'), raw);
  f.reply(job, 'PROPOSED', { manifestHash: hash(raw) });
  return payload;
}

function collect(f, job) {
  return f.run('collect', job.assignmentId);
}

function decision(f, row, patch = {}) {
  const { assignmentId, proofDigest } = row;
  return f.run('accept', 'RED', row.id, put(join(f.dir, 'decision.json'), {
    assignmentId, proofDigest, reviewer: 'reviewer-offline', reason: 'Falha de asserção conferida.', ...patch,
  }));
}

function accept(f, rows) {
  for (const row of rows) {
    assert.equal(row.state, 'redReview');
    assert.match(row.proofDigest, /^[0-9a-f]{64}$/);
    assert.equal(decision(f, row).code, 0);
  }
}

function start(f) {
  f.begin();
  f.wave('next');
  const red = phase(f, 'RED');
  assert.equal(red.length, f.plan.slices ? 2 : 1);
  return red;
}

function sharedRed(f) {
  const jobs = start(f);
  const dirs = new Set();
  for (const job of jobs.toReversed()) {
    dirs.add(propose(f, job, assertion(f, sliceId(job))));
    assert.equal(collect(f, job).code, 0);
    if (dirs.size < jobs.length) assert.ok(!fs.existsSync(product(f, 'ordem.test.mjs')));
  }
  assert.equal(dirs.size, jobs.length);
  f.wave('resume');
  const rows = f.wave().slices.slice(0, jobs.length);
  assert.deepEqual(rows.map(r => r.state), jobs.map(() => 'redReview'));
  return rows;
}

function sharedGreen(f) {
  accept(f, sharedRed(f));
  f.wave('next');
  const jobs = phase(f, 'GREEN');
  assert.equal(jobs.length, f.plan.slices ? 2 : 1);
  return jobs;
}

test('V11-AC14 · B antes de A, provas TAP em ordem e barreira antes de GREEN', t => {
  const f = fixture(t, 2);
  const rows = sharedRed(f);
  assert.deepEqual(rows.map(s => s.id), ['filtro', 'ordem']);
  const files = f.calls().filter(c => c.op === 'tap').flatMap(c =>
    c.args.filter(a => a.endsWith('.test.mjs')).map(a => relative(f.root, a)));
  assert.deepEqual(files.slice(0, 2), ['filtro.test.mjs', 'ordem.test.mjs']);
  assert.equal(status(f)[2], 'waiting');
  assert.equal(f.run('promote').code, 1);
  assert.equal(f.starts().length, 2);
  assert.equal(f.wave('resume').remaining, 18);
});

for (const kind of ['payload', 'path', 'base', 'direct']) {
  test('V11-AC14 · adulteração bloqueia lote inteiro / ' + kind, t => {
    const f = fixture(t, 2);
    const [a, b] = start(f);
    propose(f, a, assertion(f, 'filtro'));
    collect(f, a);
    const file = propose(f, b, assertion(f, 'ordem'), entry => {
      if (kind === 'path') entry.path = 'filtro.test.mjs';
      if (kind === 'base') entry.before = hash('absent');
    });
    if (kind === 'payload') put(file, 'troca');
    if (kind === 'direct') put(product(f, 'filtro.mjs'), wrong);
    collect(f, b);
    f.cli('wave', 'resume', f.root, f.runId);
    assert.ok(!fs.existsSync(product(f, 'filtro.test.mjs')));
    assert.ok(!fs.existsSync(product(f, 'ordem.test.mjs')));
    assert.equal(read(product(f, 'filtro.mjs')), kind === 'direct' ? wrong : original);
    assert.equal(f.run('promote').code, 1);
    assert.equal(f.calls().filter(c => c.op === 'tap').length, 0);
  });
}

for (const key of ['RED', 'GREEN']) test('V11-AC15 · recuperação parcial e reentrada de B / ' + key, t => {
  const f = fixture(t, 2);
  const red = key === 'RED';
  const [a, b] = red ? start(f) : sharedGreen(f);
  propose(f, a, red ? assertion(f, 'filtro') : green);
  propose(f, b, red ? "import './ausente.mjs';" : wrong);
  collect(f, b);
  collect(f, a);
  f.cli('wave', 'resume', f.root, f.runId);
  assert.equal(read(product(f, 'filtro.test.mjs')), assertion(f, 'filtro'));
  assert.equal(read(product(f, 'filtro.mjs')), red ? original : green);
  assert.equal(read(product(f, 'ordem.mjs')), original);
  if (red) assert.ok(!fs.existsSync(product(f, 'ordem.test.mjs')));
  else assert.equal(read(product(f, 'ordem.test.mjs')), assertion(f, 'ordem'));
  const failed = phase(f, key).at(-1);
  const d = failed.diagnostic;
  assert.deepEqual([d.phase, d.sliceId, d.exitCode], [key, 'ordem', 1]);
  assert.ok(d.failureKind);
  assert.match(d.evidenceDigest, /^[0-9a-f]{64}$/);
  const current = inventory(f.root).digest;
  assert.equal(f.run('request', key, 'ordem', 'corrigir falha de prova').code, 0);
  const attempts = phase(f, key);
  assert.equal(attempts.length, 3);
  const retry = attempts.at(-1);
  assert.equal(retry.revision, current);
  assert.equal(retry.previousAssignmentId, b.assignmentId);
  assert.ok(JSON.stringify(retry.retryReason).includes(d.evidenceDigest));
  assert.equal(retry.routingDecision.selected, b.routingDecision.selected);
  assert.equal(attempts.filter(j => sliceId(j) === 'filtro').length, 1);
});

export function reviewAndValidate(f, count) {
  const reviewers = [];
  while (reviewers.length < 2) {
    f.wave('next');
    const jobs = f.state().jobs.filter(j => j.phase === 'REVIEW' && !reviewers.includes(j.assignmentId));
    assert.equal(jobs.length, count);
    for (const job of jobs) {
      reviewers.push(job.assignmentId);
      f.reply(job, 'PASS', { findings: [] });
      assert.equal(collect(f, job).code, 0);
    }
  }
  assert.equal(f.run('promote').code, 1);
  f.wave('next');
  const [validator] = phase(f, 'validate');
  const all = f.state().jobs;
  assert.deepEqual(all.filter(j => j.phase === 'REVIEW').map(j => j.routingKey).sort(),
    ['review-requirements', 'review-technical']);
  assert.equal(new Set(all.map(j => j.executionId)).size, all.length);
  assert.ok(all.filter(j => j.phase === 'REVIEW').every(j => j.revision === validator.revision));
  assert.equal(gateNames.length, 10);
  const gates = Object.fromEntries(gateNames.map(name => [name, { status: 'PASS', evidence: 'fixture ' + name }]));
  f.reply(validator, 'PASS', { findings: [], gates });
  assert.equal(collect(f, validator).code, 0);
  return validator;
}

test('V11-AC19 · cópia obrigatória mesmo sem tarefa de nome slice', t => {
  for (const remove of [false, true]) {
    const f = fixture(t, 2);
    f.begin();
    const copy = join(f.runDir, 'base/filtro.mjs');
    assert.equal(read(copy), original);
    if (remove) fs.unlinkSync(copy);
    else put(copy, wrong);
    assert.equal(f.cli('wave', 'next', f.root, f.runId).code, 1);
    assert.equal(f.starts().length, 0);
    assert.equal(read(product(f, 'filtro.mjs')), original);
    assert.equal(fs.existsSync(copy), !remove);
  }
});

test('V11-AC21 · disputa de envio, identidades por fatia e recoleta sem nova intenção', async t => {
  const f = fixture(t, 2);
  f.begin();
  await f.race(['wave', 'next', f.root, f.runId]);
  f.cli('wave', 'next', f.root, f.runId);
  const jobs = phase(f, 'RED');
  assert.deepEqual(jobs.map(sliceId), ['filtro', 'ordem']);
  for (const key of ['assignmentId', 'correlation', 'executionId']) {
    assert.ok(jobs.every(j => j[key]));
    assert.equal(new Set(jobs.map(j => j[key])).size, 2);
  }
  for (const j of jobs.toReversed()) {
    assert.equal(j.cwd, f.root);
    assert.equal(j.workspaceId, 'ws-original');
    f.reply(j, 'BLOCKED');
    collect(f, j);
    collect(f, j);
  }
  const after = f.wave();
  assert.deepEqual([after.remaining, after.occupied, f.starts().length], [18, 0, 2]);
  assert.equal(f.wave('resume').remaining, 18);
  assert.equal(f.starts().length, 2);
});

test('V11-AC21 · resposta perdida ocupa vaga até reconciliação pela correlação original', t => {
  const f = fixture(t);
  f.begin();
  f.mock.lost = true;
  f.cli('wave', 'next', f.root, f.runId);
  const uncertain = f.wave();
  assert.deepEqual([uncertain.remaining, uncertain.occupied], [19, 1]);
  const [first] = f.starts();
  assert.equal(first.labels.correlation, phase(f, 'RED')[0].correlation);
  delete f.mock.lost;
  f.wave('resume');
  f.wave('resume');
  assert.equal(phase(f, 'RED')[0].executionId, first.id);
  assert.equal(f.wave().remaining, 19);
  assert.equal(f.starts().length, 1);
});

test('V11-AC22 · recusar autoaceite, digest incorreto e decisão atrasada', t => {
  const f = fixture(t);
  const [row] = sharedRed(f);
  const [author] = phase(f, 'RED');
  for (const patch of [{ reviewer: author.executionId }, { proofDigest: hash('stale') }, { reason: '  ' }]) {
    assert.equal(decision(f, row, patch).code, 1);
    assert.equal(status(f)[0], 'redReview');
  }
  accept(f, [row]);
  assert.equal(decision(f, row).code, 1);
  put(product(f, 'filtro.test.mjs'), '/* alteração externa */');
  assert.equal(f.cli('wave', 'next', f.root, f.runId).code, 1);
  assert.equal(f.starts().length, 1);
  assert.equal(f.run('promote').code, 1);
});

test('V11-AC11/22 · uma vaga, dois eixos, revisão obsoleta não é promovida nem autoriza correção', t => {
  const f = fixture(t);
  f.plan.capacity = 1;
  const [job] = sharedGreen(f);
  propose(f, job, green);
  collect(f, job);
  f.wave('resume');
  reviewAndValidate(f, 1);
  assert.equal(f.starts().length, 5);
  const jobs = f.state().jobs;
  put(product(f, 'filtro.mjs'), wrong);
  f.wave('resume', 'INTEGRATION_CONFLICT');
  assert.equal(f.run('promote').code, 1);
  assert.equal(f.run('request', 'GREEN', 'slice', 'editar fora do diário').code, 1);
  assert.equal(read(product(f, 'filtro.mjs')), wrong);
  assert.deepEqual(f.state().jobs.map(j => j.assignmentId), jobs.map(j => j.assignmentId));
  assert.equal(f.starts().length, 5);
});

test('V11-AC03/14 · draft sem delta exige cinco fontes na ordem e leitores independentes', t => {
  const f = fixture(t, 2);
  f.full();
  const base = inventory(f.root);
  f.begin();
  f.wave('next');
  const [draft] = phase(f, 'draft');
  f.reply(draft, 'COMPLETE', { sources: documents });
  assert.equal(collect(f, draft).code, 0);
  f.wave('resume');
  f.wave('next');
  const readers = f.state().jobs.slice(1);
  assert.deepEqual(readers.map(j => j.routingKey).sort(), ['architecture', 'requirements']);
  assert.equal(new Set([draft, ...readers].map(j => j.executionId)).size, 3);
  assert.equal(f.wave().remaining, 17);
  assert.deepEqual(inventory(f.root), base);
  assert.ok(!f.calls().some(c => c.op === 'tap'));
});

export { accept, assertion, collect, green, original, phase, product, propose, sharedGreen, sliceId, spec, status, wrong };

test('V11-AC22 · sucessão de GREEN revalida C, conserva B e substitui os pareceres e a validação', t => {
  const f = fixture(t, 2);
  f.plan.demand.criteria[0] = 'Exportar o valor 1 por nome e como padrão.';
  for (const job of sharedGreen(f)) propose(f, job, green);
  f.wave('resume');
  f.wave('next');
  const redC = phase(f, 'RED').at(-1);
  assert.equal(sliceId(redC), 'resumo');
  propose(f, redC, assertion(f, 'resumo') +
    "\nimport { value as input } from './filtro.mjs';\ntest('entrada', () => assert.equal(input, 1));");
  accept(f, [f.wave('resume').slices[2]]);
  f.wave('next');
  propose(f, phase(f, 'GREEN').at(-1), green);
  assert.deepEqual(f.wave('resume').slices.map(s => s.state), Array(3).fill('integrated'));

  const axes = ['review-technical', 'review-requirements'];
  f.wave('next');
  for (const key of axes) f.reply(phase(f, key)[0], 'PASS', { findings: [] });
  f.wave('resume');
  f.wave('next');
  const [validator] = phase(f, 'validate');
  const gates = Object.fromEntries(gateNames.map(k => [k, { status: 'PASS', evidence: 'fixture ' + k }]));
  const reason = 'filtro.mjs deve fornecer também a exportação padrão de value';
  f.reply(validator, 'FAIL', { findings: [reason], gates: { ...gates,
    contract: { status: 'FAIL', origin: 'CODIGO', evidence: reason } } });
  collect(f, validator);
  const before = f.state().jobs;
  assert.equal(f.run('promote').code, 1);
  assert.equal(f.run('request', 'GREEN', 'filtro', reason).code, 0);
  assert.deepEqual(status(f), ['green', 'integrated', 'stale']);
  const successor = (key, id, revision) => {
    const jobs = phase(f, key).filter(j => sliceId(j) === id);
    assert.equal(jobs.length, 2);
    const [prior, current] = jobs;
    assert.equal(current.previousAssignmentId, prior.assignmentId);
    assert.equal(current.executionAttempt, prior.executionAttempt + 1);
    assert.equal(current.routingDecision.selected, prior.routingDecision.selected);
    assert.notEqual(current.correlation, prior.correlation);
    assert.notEqual(current.executionId, prior.executionId);
    assert.equal(current.revision, revision);
    return current;
  };
  const retry = successor('GREEN', 'filtro', validator.revision);
  propose(f, retry, 'export const value = 1; export default value;\n');
  const index = f.calls().length;
  assert.equal(f.wave('resume').remaining, 10);
  assert.equal(f.starts().length, 10);
  assert.equal(f.run('promote').code, 1);
  const next = f.cli('wave', 'next', f.root, f.runId);
  assert.deepEqual([next.code, next.body.error, ...status(f)], [0, null, 'integrated', 'integrated', 'integrated'],
    'C deve voltar a integrada por prova local após a correção de A');
  assert.ok(f.calls().slice(index).some(c => c.op === 'tap' && c.args.some(a => a.endsWith('resumo.test.mjs'))));
  const revision = inventory(f.root).digest;
  assert.notEqual(revision, validator.revision);
  const jobs = f.state().jobs;
  assert.deepEqual(jobs.slice(0, before.length).map(j => j.assignmentId), before.map(j => j.assignmentId));
  assert.deepEqual(jobs.filter(j => sliceId(j) === 'ordem'), before.filter(j => sliceId(j) === 'ordem'));
  for (const key of axes) f.reply(successor(key, 'global', revision), 'PASS', { findings: [] });
  f.wave('resume');
  assert.equal(f.run('promote').code, 1);
  f.wave('next');
  f.reply(successor('validate', 'global', revision), 'PASS', { findings: [], gates });
  assert.equal(f.wave('resume').remaining, 7);
  assert.equal(f.run('promote').code, 0);
});

test('V11-AC14 · COMPLETE sem delta não admite fonte trocada, omitida ou manifesto', t => {
  for (const invalid of ['order', 'missing', 'manifest', 'changed']) {
    const f = fixture(t);
    f.full();
    f.begin();
    f.wave('next');
    const [draft] = phase(f, 'draft');
    const fields = { sources: [...documents] };
    if (invalid === 'order') fields.sources.reverse();
    if (invalid === 'missing') fields.sources.pop();
    if (invalid === 'manifest') fields.manifestHash = hash('extra');
    if (invalid === 'changed') put(product(f, documents[0]), '# Outra revisão\n');
    f.reply(draft, 'COMPLETE', fields);
    collect(f, draft);
    f.cli('wave', 'resume', f.root, f.runId);
    f.cli('wave', 'next', f.root, f.runId);
    assert.equal(f.starts().length, 1);
    assert.equal(f.run('promote').code, 1);
  }
});

test('V11-AC22 · correção autorizada de A invalida C e os pareceres, mantendo B', async t => {
  const f = fixture(t, 2);
  const { policyDigest } = f.begin();
  const { staleProofs } = await import('../core/factory-proof.mjs');
  const slices = f.plan.slices;
  const revision = inventory(f.root).digest;
  const correction = { origin: 'request', reason: 'Correção local autorizada no escopo',
    previousAssignmentId: 'prior-filtro', sliceId: 'filtro', revision, policyDigest };
  for (const [file, firstPhase] of [['filtro.mjs', 'GREEN'], ['filtro.test.mjs', 'RED']]) {
    const affected = staleProofs({ slices, correction, changed: [file] });
    assert.equal(affected.firstPhase, firstPhase);
    assert.deepEqual(affected.sliceIds, ['filtro', 'resumo']);
    assert.deepEqual(affected.global, ['review-technical', 'review-requirements', 'validate']);
  }
  assert.throws(() => staleProofs({ slices, correction, changed: ['outside.mjs'] }));
  assert.equal(f.wave().remaining, 20);
  assert.deepEqual(f.starts(), []);
});
