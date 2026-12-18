import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { verifyGitHandoff } from '../core/handoff.mjs';
import { inventory, openRun } from '../core/store.mjs';
import { gateNames } from '../core/validation.mjs';
import { promote } from '../core/wave.mjs';
import { validateShipQuality } from '../ship/bin/lib.mjs';
import { decideF6 } from '../ship/lib/f6-decision.mjs';
import { scenario as productScenario, successes } from './f6-publication.test.mjs';
import {
  endpoint, headSha, json, post, prior, pull, receiptFile, reconcile, renewalRecord, review, scenario, validation,
} from './f6-version.test.mjs';
import { qualityContextDigest } from '../tdd-orchestrator/lib/quality.mjs';

// AC6.2 / AC6.7. Synthetic coordinator targets and independently recorded evaluations.
const target = (prNumber, sourceRef, base, head) => ({
  host: 'fixture.invalid', repositoryId: 104, repository: 'synthetic/answer', prNumber,
  prClass: 'product', baseRef: 'main', baseSha: base.repeat(40),
  sourceRepository: 'synthetic/answer', sourceRef, headSha: head.repeat(40),
});
const expected = {
  single: target(41, 'feat/first', '1', '2'), second: target(42, 'feat/second', '2', '3'),
  direct: target(43, 'feat/direct', '1', '4'), consolidated: target(44, 'feat/total', '1', '5'),
};
const proven = {
  single: target(41, 'feat/first', '1', '2'), second: target(42, 'feat/second', '2', '3'),
  direct: target(43, 'feat/direct', '1', '4'), consolidated: target(44, 'feat/total', '1', '5'),
};
const binding = id => structuredClone({ expected: expected[id], proven: proven[id] });
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const docs = 'README.md', source = 'answer.mjs', tests = 'answer.test.mjs';

function write(root, name, value) {
  const bytes = typeof value === 'string' ? value : JSON.stringify(value);
  const file = path.join(root, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, bytes);
  return { path: name, sha256: hash(bytes) };
}

function product(root, answer) {
  write(root, source, `export const answer = ${answer};\n`);
  write(root, docs, `# Synthetic answer\nAC1: ${answer}\n`);
  write(root, tests, '// Synthetic acceptance reference\n');
  return inventory(root);
}

function writeQuality(root, report) {
  const { revision, review, security } = report;
  const dir = '.omp/' + report.context.run_id;
  const context_digest = qualityContextDigest(report);
  for (const owner of [...security.checks, review]) {
    const name = owner.id ?? 'review';
    const source = write(root, `${dir}/${name}.txt`, 'Synthetic evidence for ' + name);
    owner.context_digest = context_digest;
    owner.evidence = write(root, `${dir}/${name}.json`, {
      revision, context_digest, source, ...(owner.id ? {} : { author: review.author, reviewer: review.reviewer }),
    });
  }
  const reportPath = write(root, dir + '/quality.json', report).path;
  const contextPath = write(root, dir + '/context.json', { schema_version: 1, context_digest }).path;
  return { reportPath, contextPath, contextDigest: context_digest };
}

function quality(root, report) {
  const { reportPath, contextPath, contextDigest } = writeQuality(root, report);
  const checked = validateShipQuality(root, { reportPath, contextPath, required: true });
  if (!checked.ok) throw Error('Invalid synthetic quality fixture');
  return { root, reportPath, contextPath, report, revision: report.revision, contextDigest, proofDigest: checked.proofDigest };
}

function evaluation(root, runId, baseline) {
  const { digest: revision } = inventory(root);
  const files = [docs, source];
  const job = (assignmentId, phase, result, output = revision) => ({
    assignmentId, taskId: assignmentId, phase, executionId: runId + '-' + assignmentId,
    state: 'completed', valid: true, attempt: 1, output, revision: output, delta: [], writes: [],
    result: { assignment: assignmentId, revision: output, status: 'PASS', evidence: 'Synthetic run', ...result },
  });
  const red = job('SliceRED', 'RED', { status: 'RED' }, baseline.digest);
  const green = { ...job('SliceGREEN', 'GREEN', { status: 'GREEN' }), writes: files };
  const reviews = ['technical', 'requirements'].map(axis => ({
    ...job('Review-' + axis, 'REVIEW', { findings: [] }), axis, role: 'deep-reviewer', files,
  }));
  const gates = Object.fromEntries(gateNames.map(name => [name, { status: 'PASS', evidence: name }]));
  const current = { ...job('Validate', 'VALIDATE', { gates }), role: 'validator' };
  current.responseDigest = hash(JSON.stringify([runId, current.result]));
  const jobs = [red, green, ...reviews, current];
  const material = quality(root, {
    schema_version: 1, baseline, revision,
    context: {
      run_id: runId, environment: { branch: proven[runId].sourceRef }, purpose: 'Synthetic delivery',
      criteria: [{ id: 'AC1', description: 'Expose the answer', type: 'behavioral' }],
      instructions: [], instructions_rationale: 'Standalone fixture',
    },
    changes: [
      { path: source, impact: 'functional', reason: 'Change answer', features: ['F1'], acceptance: ['AC1'], tests: [tests], docs: [docs] },
      { path: docs, impact: 'none', reason: 'Explain answer', features: [], acceptance: [], tests: [], docs: [] },
    ],
    documentation: { catalog: docs, specification: docs, guide: docs, history: docs },
    security: { risk: 'low', rationale: 'Local fixture', findings: [], checks: ['secrets', 'dependencies'].map(id =>
      ({ id, status: 'PASS', method: 'Fixture inspection', revision })) },
    review: { author: green.executionId, reviewer: reviews[0].executionId, independent: true,
      revision, documentation_current: true, security_reviewed: true },
  });
  const review = {
    revision, files, authors: jobs.filter(j => j.writes.length).map(j => j.executionId),
    assignments: reviews.map(({ assignmentId, axis, role, files }) => ({ assignmentId, axis, role, files })),
    returns: reviews.map(({ assignmentId, executionId, result }) => ({ assignmentId, executionId, ...result })),
  };
  const validation = { current, revision, executionId: current.executionId,
    sourceDigest: current.responseDigest, gates: structuredClone(gates) };
  const proof = (j, exitCode) => ({ assignmentId: j.assignmentId, author: j.executionId, revision: j.output, exitCode });
  return { material, review, validation, jobs, red: proof(red, 1), green: proof(green, 0) };
}

function promotion({ material, review: { files }, jobs, red, green }) {
  const { root, report, revision } = material;
  const runId = report.context.run_id;
  const run = openRun(root, runId);
  run.save({
    root, runId, baseline: report.baseline, files, tests: [tests], sources: files, jobs, red, green,
    alignment: { route: 'short', status: 'READY', delivery: 'git', goal: 'Synthetic', criteria: [], decisions: [] },
    progress: jobs.map(({ taskId, attempt }) => ({ taskId, attempt })),
    tasks: jobs.map(({ taskId }) => ({ taskId })), integration: { revision, status: 'PENDING' },
  }, 0);
  promote(run);
  const destination = binding(runId);
  return { ...destination, handoff: verifyGitHandoff(root, runId, report, destination) };
}

const tree = ({ files }) => Object.fromEntries(Object.entries(files).map(([file, digest]) => [file, { digest, mode: '100644' }]));
const tdd = proof => ({ assignment_id: proof.assignmentId, revision: proof.revision, exit_code: proof.exitCode });

function fixture(t, route, unchanged) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'f6-routes-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const root = path.join(fs.realpathSync(tmp), 'evaluated');
  const mirror = path.join(tmp, 'delivered');
  if (unchanged) for (const dir of [root, mirror]) write(dir, unchanged, '#!/usr/bin/env node\n');
  const base = product(root, 1);
  const middle = product(root, 2);
  const promotions = [];
  let wave = evaluation(root, route === 'direct' ? 'direct' : 'single', base);
  if (route !== 'direct') promotions.push(promotion(wave));
  if (route === 'consolidated') {
    product(root, 3);
    promotions.push(promotion(evaluation(root, 'second', middle)));
    wave = evaluation(root, route, base);
  }
  const { material, review, validation } = wave;
  if (route === 'direct') Object.assign(material, { red: tdd(wave.red), green: tdd(wave.green) });
  material.evaluated = { base: tree(base), head: tree(inventory(root)) };
  material.delivered = { base: tree(product(mirror, 1)), head: tree(product(mirror, route === 'consolidated' ? 3 : 2)) };
  return { route, ...binding(route), material, review, validation, promotions };
}

for (const route of ['direct', 'single', 'consolidated']) {
  test(`AC6.7 ${route} aceita a prova completa`, t => {
    const input = fixture(t, route);
    const { root, report, revision, contextDigest, proofDigest } = input.material;
    if (route === 'single') assert.deepEqual(verifyGitHandoff(root, route, report), input.promotions[0].handoff);
    assert.deepEqual(decideF6(input), { eligible: true, route, target: expected[route], revision, contextDigest, proofDigest });
  });

  test(`AC6.2 ${route} recusa outra ponta com os mesmos bytes`, t => {
    const input = fixture(t, route);
    input.expected.headSha = '9'.repeat(40);
    assert.deepEqual(decideF6(input), { eligible: false, reason: 'E_QUALITY:mismatch:headSha' });
  });
}

test('AC6.4 · na suspensão a divergência não oculta reprovação nem prova perda sozinha', t => {
  const input = fixture(t, 'direct');
  const failure = { status: 'FAIL', origin: 'CODIGO', evidence: 'Synthetic failure' };
  function suspended(field, change) {
    const candidate = structuredClone(input);
    const { current, gates } = candidate.validation;
    if (field === 'validation') candidate.validation.sourceDigest = hash('other digest');
    change?.(current.result, gates);
    const result = decideF6(candidate, { withdrawal: { suspended: true } });
    assert.equal(result.eligible, false);
    assert.equal(result.reason, 'E_QUALITY:mismatch:' + field);
    return result.lost;
  }
  const lost = { review: false, validation: true };
  assert.deepEqual({
    digest: suspended('validation'),
    original: suspended('gates', result => { result.gates.tests = failure; }),
    copia: suspended('gates', (_, gates) => { gates.tests = failure; }),
    ambos: suspended('validation', (result, gates) => {
      result.gates.tests = failure;
      gates.tests = { ...failure };
    }),
    validador: suspended('validation', result => { result.status = 'FAIL'; }),
  }, { digest: { review: false, validation: false }, original: lost, copia: lost, ambos: lost, validador: lost });
});

test('AC6.2 direct rejeita status inválido em Gates inline', t => {
  const input = fixture(t, 'direct');
  const { result } = input.validation.current;
  delete result.gates;
  result.evidence += '\nGates: ' + gateNames.map(name => `${name} PASS — ${name}`).join('; ');
  assert.equal(decideF6(input).eligible, true);

  result.evidence = result.evidence.replace(' PASS — ', ' OTHER — ');
  assert.deepEqual(decideF6(input), { eligible: false, reason: 'E_QUALITY:rejected:gates' });
});

test('AC6.2 direct rejeita gates presentes com false, zero ou string vazia em ambos os registros', t => {
  const input = fixture(t, 'direct');
  const rejected = { eligible: false, reason: 'E_QUALITY:rejected:gates' };
  const decisions = [false, 0, ''].map(value => {
    const saved = structuredClone(input);
    const current = structuredClone(input);
    saved.validation.gates = value;
    current.validation.current.result.gates = value;
    return [decideF6(saved), decideF6(current)];
  });
  assert.deepEqual(decisions, decisions.map(() => [rejected, rejected]));
});

test('AC6.2 direct rejeita controle acessor enumerável sem executar o getter', t => {
  const input = fixture(t, 'direct');
  let reads = 0;
  Object.defineProperty(input.validation.gates, gateNames[0], {
    enumerable: true,
    get() { reads++; throw Error('Getter proibido'); },
  });
  const decision = decideF6(input);
  assert.equal(reads, 0);
  assert.deepEqual(decision, { eligible: false, reason: 'E_QUALITY:rejected:gates' });
});

for (const [route, label, category, change] of [
  ['direct', 'GREEN negativo', 'rejected:tdd', ({ material }) => { material.green.exit_code = 1; }],
  ['single', 'origem da validação', 'mismatch:handoff', ({ promotions }) => {
    promotions[0].handoff.validation_source_digest = '8'.repeat(64);
  }],
  ['single', 'handoff vencido', 'stale:handoff', ({ promotions }) => {
    promotions[0].handoff.red.revision = '7'.repeat(64);
  }],
  ['consolidated', 'continuidade', 'mismatch:continuity', ({ promotions, material }) => {
    promotions[1].handoff.baseline_digest = material.report.baseline.digest;
  }],
  ['consolidated', 'material entregue', 'mismatch:inventory', ({ material }) => {
    material.delivered.head[source].digest = hash('other bytes');
  }],
  ['consolidated', 'validação não agregada', 'mismatch:aggregate', ({ promotions, validation }) => {
    promotions[1].handoff.validation_source_digest = validation.sourceDigest;
  }],
  ['direct', 'controle reprovado', 'rejected:gates', ({ validation }) => {
    validation.gates.tests = { status: 'FAIL', origin: 'CODIGO', evidence: 'Synthetic failure' };
    validation.current.result.gates = structuredClone(validation.gates);
  }],
  ['direct', 'validação negativa', 'rejected:gates', ({ validation }) => { validation.current.result.status = 'FAIL'; }],
  ['direct', 'contexto ilegível', 'inconclusive:quality', ({ material }) => { material.contextPath = '.omp/absent.json'; }],
]) {
  test(`AC6.2 ${route} recusa por ${label}`, t => {
    const input = fixture(t, route);
    change(input);
    assert.deepEqual(decideF6(input), { eligible: false, reason: 'E_QUALITY:' + category });
  });
}

for (const [route, label, category, change] of [
  ['single', 'branch divergente', 'mismatch', input => {
    for (const dest of [input, input.promotions[0]]) dest.expected.sourceRef = dest.proven.sourceRef = 'feat/other';
  }],
  ['direct', 'branch ausente', 'missing', ({ material }) => {
    material.report.context.environment = { platform: 'synthetic' };
    Object.assign(material, quality(material.root, material.report));
  }],
  ['direct', 'autor incompatível', 'mismatch|rejected', ({ review }) => { review.authors = ['another-writer']; }],
  ['direct', 'validador autor do relatório', 'mismatch|rejected', ({ review, validation, material }) => {
    review.authors = ['another-writer'];
    validation.executionId = validation.current.executionId = material.report.review.author;
  }],
  ['direct', 'revisor autor do relatório', 'mismatch|rejected', ({ review, material }) => {
    review.authors = ['another-writer'];
    review.returns[1].executionId = material.report.review.author;
  }],
  ['direct', 'autor duplicado', 'mismatch|rejected', ({ review }) => {
    review.authors.push(review.authors[0].toUpperCase());
  }],
  ['single', 'relatório de outra execução', 'mismatch', ({ material }) => {
    const { root, report } = material;
    report.context.run_id = 'other-run';
    Object.assign(material, quality(root, report));
    assert.throws(() => verifyGitHandoff(root, 'single', report), /relatório pertence a outra execução/);
  }],
  ['single', 'promoção vencida', 'stale', ({ material: { root, report } }) => {
    const run = openRun(root, 'single');
    const { value, version } = run.read();
    value.integration.revision = '6'.repeat(64);
    run.save(value, version);
    assert.throws(() => verifyGitHandoff(root, 'single', report), /promoção vigente e íntegra/);
  }],
]) {
  test(`AC6.2 ${route} recusa e categoriza ${label}`, t => {
    const input = fixture(t, route);
    change(input);
    const result = decideF6(input);
    assert.equal(result.eligible, false);
    assert.match(result.reason, new RegExp(`^E_QUALITY:(?:${category}):[a-zA-Z]+$`));
    assert.deepEqual(Object.keys(result).sort(), ['eligible', 'reason']);
  });
}

for (const route of ['direct', 'single', 'consolidated']) {
  test(`AC6.2 ${route} recusa o validador como revisor do relatório com recibos coerentes`, t => {
    const input = fixture(t, route);
    const { material, validation } = input;
    assert.equal(decideF6(input).eligible, true);

    // Reproduce the exact collision on direct and vary only casing on the other routes.
    material.report.review.reviewer = route === 'direct' ? validation.executionId : validation.executionId.toUpperCase();
    Object.assign(material, quality(material.root, material.report));
    const result = decideF6(input);
    assert.equal(result.eligible, false);
    assert.deepEqual(result, { eligible: false, reason: 'E_QUALITY:mismatch:validator' });
  });

  test(`AC6.2 ${route} recusa um parecer de outra revisão`, t => {
    const input = fixture(t, route);
    input.review.returns[1].revision = input.material.report.baseline.digest;
    assert.deepEqual(decideF6(input), { eligible: false, reason: 'E_QUALITY:stale:review' });
  });

  test(`AC6.2 ${route} recusa validação de outra revisão`, t => {
    const input = fixture(t, route);
    input.validation.revision = input.material.report.baseline.digest;
    assert.deepEqual(decideF6(input), { eligible: false, reason: 'E_QUALITY:stale:validation' });
  });
}

test('AC6.2 direct recusa o revisor do relatório que também é coautor', t => {
  const input = fixture(t, 'direct');
  const { material, review } = input;
  review.authors.push('second-writer');
  assert.equal(decideF6(input).eligible, true);
  material.report.review.reviewer = 'SECOND-WRITER';
  Object.assign(material, quality(material.root, material.report));
  const result = decideF6(input);
  assert.equal(result.eligible, false);
  assert.match(result.reason, /^E_QUALITY:(mismatch|rejected):review(er)?$/);
  assert.deepEqual(Object.keys(result).sort(), ['eligible', 'reason']);
});

for (const [label, change] of [
  ['autor no eixo técnico', review => { review.returns[0].executionId = review.authors[0]; }],
  ['autor no eixo de requisitos', review => { review.returns[1].executionId = review.authors[0].toUpperCase(); }],
  ['mesmo revisor nos dois eixos', review => { review.returns[1].executionId = review.returns[0].executionId.toUpperCase(); }],
]) {
  test(`AC6.2 direct recusa ${label} com autoria válida`, t => {
    const input = fixture(t, 'direct');
    change(input.review);
    const result = decideF6(input);
    assert.equal(result.eligible, false);
    assert.match(result.reason, /^E_QUALITY:(mismatch|rejected):review(er)?$/);
    assert.deepEqual(Object.keys(result).sort(), ['eligible', 'reason']);
  });
}

for (const [label, category, change] of [
  ['validador autor com autoria válida', 'mismatch:validator', ({ validation, review }) => {
    // Keep the recorded identity and its current source in sync.
    validation.executionId = validation.current.executionId = review.authors[0].toUpperCase();
  }],
  ['validador no eixo técnico', 'mismatch:validator', ({ review, validation }) => {
    review.returns[0].executionId = validation.executionId;
  }],
  ['validador no eixo de requisitos', 'mismatch:validator', ({ review, validation }) => {
    review.returns[1].executionId = validation.executionId.toUpperCase();
  }],
  ['parecer bloqueado', 'rejected:review', ({ review }) => { review.returns[0].status = 'BLOCKED'; }],
  ['relatório vencido após alteração local', 'stale:quality', ({ material }) => {
    write(material.root, source, 'export const answer = 3;\n');
  }],
  ['digest independente divergente', 'mismatch:quality', ({ material }) => {
    write(material.root, material.contextPath, { schema_version: 1, context_digest: hash('another context') });
  }],
  ['evidência sem path', 'missing:quality', ({ material }) => {
    delete material.report.review.evidence.path;
    write(material.root, material.reportPath, material.report);
  }],
  ['recibo de revisão sem source.path', 'missing:quality', ({ material }) => {
    const { root, report, reportPath } = material;
    const file = report.review.evidence.path;
    const receipt = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
    delete receipt.source.path;
    report.review.evidence = write(root, file, receipt);
    write(root, reportPath, report);
  }],
  ['segmento ponto em review.evidence.path', 'rejected:quality', ({ material }) => {
    const { evidence } = material.report.review;
    evidence.path = './' + evidence.path;
    write(material.root, material.reportPath, material.report);
  }],
  ['validação sem resultado atual', 'missing:validation', ({ validation }) => {
    delete validation.current.result;
  }],
  ['revisão sem files', 'missing:review', ({ review }) => { delete review.files; }],
  ['contexto com schema_version 2', 'rejected:quality', ({ material }) => {
    write(material.root, material.contextPath, { schema_version: 2, context_digest: material.contextDigest });
  }],
  ['relatório usado como contexto', 'mismatch:quality', ({ material }) => {
    material.contextPath = material.reportPath;
  }],
  ['leitura inconclusiva do contexto truncado', 'inconclusive:quality', ({ material }) => {
    write(material.root, material.contextPath, '{');
  }],
]) {
  test(`AC6.2 direct recusa por ${label}`, t => {
    const input = fixture(t, 'direct');
    change(input);
    assert.deepEqual(decideF6(input), { eligible: false, reason: 'E_QUALITY:' + category });
  });
}

test('Q80.1 AC6.4/7 · falta no contexto não oculta violações dos campos presentes', t => {
  const input = fixture(t, 'direct');
  const { root, contextPath } = input.material;
  const inspect = context => {
    write(root, contextPath, context);
    let rejected;
    const decision = decideF6(input, { withdrawal: { suspended: false, onRejected: flags => { rejected = flags; } } });
    assert.deepEqual(decision, { eligible: false, reason: 'E_QUALITY:missing:quality',
      lost: { review: true, validation: true } });
    return rejected;
  };
  assert.deepEqual(inspect({ schema_version: 1 }), { review: false, validation: false });
  const both = { review: true, validation: true };
  assert.deepEqual({
    version: inspect({ schema_version: 2 }),
    digest: inspect({ context_digest: 'x' }),
    extra: inspect({ schema_version: 1, extra: true }),
  }, { version: both, digest: both, extra: both });
});

test('Q80.2 AC6.4/7 · docs [null] mantém a primeira causa v1 na alteração funcional', t => {
  const { material: { root, report } } = fixture(t, 'direct');
  report.changes[0].docs = [null];
  const { reportPath, contextPath } = writeQuality(root, report);
  const result = validateShipQuality(root, { reportPath, contextPath, required: true, includeCause: true });
  assert.equal(result.ok, false);
  assert.equal(result.cause, 'inconclusive');
});

test('Q81.1 AC6.4/7 · controle nulo só em disco não oculta a versão inválida do contexto', t => {
  const input = fixture(t, 'direct');
  const { root, report, reportPath, contextPath } = input.material;
  const disk = structuredClone(report);
  disk.security.checks.push(null);
  write(root, reportPath, disk);
  for (const schema_version of [1, 2]) {
    write(root, contextPath, { schema_version });
    let rejected;
    const decision = decideF6(input, { withdrawal: { suspended: false, onRejected: flags => { rejected = flags; } } });
    assert.deepEqual(decision, { eligible: false, reason: 'E_QUALITY:missing:quality',
      lost: { review: true, validation: true } });
    assert.deepEqual(rejected, { review: schema_version === 2, validation: schema_version === 2 },
      `schema_version ${schema_version} sem digest`);
  }
});

test('Q81.2 AC6.4/7 · docs {} mantém rejeição estrutural e primeira causa v1 na alteração funcional', t => {
  const { material: { root, report } } = fixture(t, 'direct');
  report.changes[0].docs = {};
  const { reportPath, contextPath } = writeQuality(root, report);
  let rejected;
  const result = validateShipQuality(root, { reportPath, contextPath, required: true, includeCause: true,
    onLosses: (_, flags) => { rejected = flags; } });
  assert.equal(result.ok, false);
  assert.deepEqual(rejected, { common: true, review: false });
  assert.equal(result.cause, 'inconclusive');
});

test('Q82.1 AC6.4/7 · evidência de achado só permite rejeição do contexto em caminho distinto', t => {
  const input = fixture(t, 'direct');
  const { root, report, reportPath, contextPath } = input.material;
  const disk = structuredClone(report);
  disk.security.checks.push(null);
  const context = { schema_version: 2 };
  const same = write(root, contextPath, context);
  const distinct = write(root, contextPath + '.finding', context);
  const variant = { ...same, path: contextPath.replace('context.json', 'Context.json') };
  const inspect = evidence => {
    disk.security.findings = [{ id: 'finding', severity: 'low', status: 'fixed', evidence }];
    write(root, reportPath, disk);
    let rejected;
    const decision = decideF6(input, { withdrawal: { suspended: false, onRejected: flags => { rejected = flags; } } });
    assert.deepEqual(decision, { eligible: false, reason: 'E_QUALITY:missing:quality',
      lost: { review: true, validation: true } }, evidence.path);
    return rejected;
  };
  const neither = { review: false, validation: false };
  assert.deepEqual({ distinct: inspect(distinct), same: inspect(same), case: inspect(variant) },
    { distinct: { review: true, validation: true }, same: neither, case: neither });
});

test('AC6.7 preserva o formato legado do Ship sem relatório obrigatório', t => {
  const { material } = fixture(t, 'direct');
  assert.deepEqual(validateShipQuality(material.root), { ok: true, errors: [], report: null, legacy: true });
});

// §14.1: independent coordinator snapshots, including the last attempt's actual base.
const fingerprint = value => hash(JSON.stringify(value, (_, item) =>
  item && typeof item === 'object' && !Array.isArray(item)
    ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item));
const reference = ({ material, promotions, local }) =>
  fingerprint([material.report.baseline.digest, material.revision, promotions, local.integration]);

function localFixture(t, unchanged) {
  const input = fixture(t, 'consolidated', unchanged);
  const { material, review } = input;
  const { root, report, evaluated, delivered } = material;
  const legacy = 'legacy.mjs';
  const base = { ...report.baseline.files, [legacy]: hash('obsolete') };
  delete base[tests];
  report.baseline = { files: base, digest: fingerprint(base) };
  report.changes.push({ ...report.changes[0], path: legacy, reason: 'Remove legacy implementation' },
    { ...report.changes[1], path: tests, reason: 'Add bootstrap coverage' });
  review.files.push(legacy, tests); // Both assignments share this scope.
  report.review.reviewer = 'report-reviewer'; // Exercise independence from each axis separately.
  Object.assign(material, quality(root, report));
  evaluated.base = tree(report.baseline);
  delivered.base = tree(report.baseline);
  evaluated.head[source].mode = delivered.head[source].mode = '100755';
  const head = inventory(root).files;

  function origin(id, start, effective, output) {
    const revision = fingerprint(output), validator = id + '-validator', sourceDigest = hash(validator);
    const paths = [...new Set([base, start, effective, output].flatMap(Object.keys))].sort()
      .filter(file => [start, effective, output].some(snapshot => snapshot[file] !== base[file]))
      .map(file => [file, start[file] ?? null, effective[file] ?? null, output[file] ?? null]);
    const approval = { status: 'APPROVED', revision, validator, sourceDigest,
      redExecution: id + '-red', greenExecution: id + '-green' };
    const handoff = { run_id: id, baseline_digest: fingerprint(effective), revision, validator,
      validation_source_digest: sourceDigest,
      red: tdd({ assignmentId: 'RED', revision: hash(id + '-test'), exitCode: 1 }),
      green: tdd({ assignmentId: 'GREEN', revision, exitCode: 0 }) };
    return { paths, approval, handoff };
  }
  const a = { ...base, [source]: hash('ship') };
  const b = { ...a };
  delete b[legacy];
  const sdd = { ...b, [docs]: hash('updated SDD') };
  const d = { ...sdd, [docs]: hash('ship guide') };
  const side = { ...base, [tests]: head[tests] }; // Already added by a superseded attempt.
  const c = { ...side, [docs]: hash('bootstrap guide') };
  const merged = { ...d, [tests]: head[tests], [docs]: hash('merged SDD') };
  input.promotions = [
    origin('ship', base, base, a), origin('publish', a, a, b), origin('version', sdd, sdd, d),
    origin('bootstrap', base, side, c), origin('local', merged, merged, { ...merged, [source]: head[source] }),
  ];
  for (const { approval } of input.promotions) review.authors.push(approval.redExecution, approval.greenExecution);
  input.local = { integration: [
    [docs, head[docs], '100644', 'Reconcile Ship and bootstrap guides with the updated SDD'],
    [source, head[source], '100755', 'Combine Ship and local changes and enable executable mode'],
  ] };
  input.local.reference = reference(input);
  return input;
}

function modeFixture(t, file) {
  const input = localFixture(t, file);
  const { material, local, review } = input;
  const { evaluated, delivered } = material;
  const { digest } = evaluated.base[file];
  review.files.push(file); // Both axes share this scope.
  evaluated.head[file].mode = delivered.head[file].mode = '100755';
  local.integration.push([file, digest, '100755', 'Allow direct execution of install.mjs']);
  local.reference = reference(input);
  return input;
}

function changeValidator(input, field, id = input.validation.executionId.toUpperCase()) {
  const candidate = structuredClone(input);
  const record = field === 'current' ? candidate.validation.current : candidate.validation;
  assert.notEqual(record.executionId, id);
  record.executionId = id;
  return candidate;
}

test('AC6.2 e AC6.7 · consolidação local revisa o modo isolado fora do delta de bytes v1', t => {
  const file = 'install.mjs';
  const input = modeFixture(t, file);
  const { material, local, review } = input;
  const { evaluated, delivered, report, revision, contextDigest, proofDigest } = material;
  const { digest } = evaluated.base[file];
  assert.equal(evaluated.head[file].digest, digest);
  assert.equal(report.changes.some(change => change.path === file), false);
  for (const field of ['current', 'validation']) {
    assert.deepEqual(decideF6(changeValidator(input, field)),
      { eligible: false, reason: 'E_QUALITY:mismatch:validation' }, field);
  }

  for (const [label, change, rebind] of [
    ['sem autorização', x => x.local.integration.pop(), true],
    ['modo não autorizado', x => { x.local.integration.at(-1)[2] = '100644'; }, true],
    ['sem justificativa', x => { x.local.integration.at(-1)[3] = ''; }, true],
    ['justificativa trocada', x => { x.local.integration.at(-1)[3] = 'Another reason'; }],
    ['escopo incompleto', x => { x.review.files = x.review.files.filter(path => path !== file); }],
    ...review.assignments.map(({ axis }, i) => [axis, x => {
      x.review.assignments[i].files = x.review.files.filter(path => path !== file);
    }]),
    ['modo da base entregue', x => { x.material.delivered.base[file].mode = '100755'; }],
    ['modo da ponta entregue', x => { x.material.delivered.head[file].mode = '100644'; }],
  ]) {
    const candidate = structuredClone(input);
    change(candidate);
    if (rebind) candidate.local.reference = reference(candidate);
    const result = decideF6(candidate);
    assert.equal(result.eligible, false, label);
    assert.match(result.reason, /^E_QUALITY:(missing|mismatch|rejected):[a-zA-Z]+$/, label);
  }

  const approved = { eligible: true, route: 'consolidated', target: expected.consolidated,
    revision, contextDigest, proofDigest };
  const enable = decideF6(input);
  evaluated.base[file].mode = delivered.base[file].mode = '100755';
  evaluated.head[file].mode = delivered.head[file].mode = '100644';
  local.integration[local.integration.length - 1] = [file, digest, '100644', 'Disable direct execution of install.mjs'];
  local.reference = reference(input);
  assert.deepEqual({ enable, disable: decideF6(input) }, { enable: approved, disable: approved });
});

function suspendedMode(t) {
  const file = 'install.mjs';
  const input = modeFixture(t, file);
  const approval = { ...decideF6(input), evidence: [], fingerprint: fingerprint(input),
    executions: [...input.review.returns, input.validation].map(row => row.executionId.toLowerCase()) };
  assert.equal(approval.eligible, true);

  const coverage = structuredClone(input);
  assert.equal(coverage.review.files.pop(), file);
  for (const axis of coverage.review.assignments) assert.equal(axis.files.includes(file), false);
  const permission = structuredClone(input);
  assert.equal(permission.local.integration.pop()[0], file);
  const both = { ...coverage, local: permission.local };

  function suspended(candidate, diagnostic, options = {}) {
    const result = decideF6(candidate, { withdrawal: { suspended: true, approval, ...options } });
    assert.equal(result.eligible, false);
    assert.equal(result.reason, 'E_QUALITY:mismatch:' + diagnostic);
    return result.lost;
  }

  return { input, coverage, permission, both, suspended, approval };
}

test('Q67.2 AC6.2/4/7 · só a caixa do ID varia na suspensão de modo', t => {
  const { coverage, permission, both, suspended } = suspendedMode(t);
  assert.deepEqual({
    current: suspended(changeValidator(coverage, 'current'), 'diff'),
    validation: suspended(changeValidator(coverage, 'validation'), 'diff'),
    // A grafia diverge na validação estrita antes de conferir a integração.
    permission: suspended(changeValidator(permission, 'validation'), 'validation'),
    both: suspended(changeValidator(both, 'current'), 'diff'),
  }, {
    current: { review: true, validation: false },
    validation: { review: true, validation: false },
    permission: { review: false, validation: true },
    both: { review: true, validation: true },
  });
});

test('AC6.2, AC6.4 e AC6.7 · suspensão retira apenas as provas perdidas do modo isolado', t => {
  const { input, coverage, permission, both, suspended, approval } = suspendedMode(t);
  const intact = { review: false, validation: false };
  const divergent = structuredClone(input);
  divergent.local.integration.at(-1)[1] = hash('other bytes');
  assert.deepEqual(suspended(divergent, 'integration'), intact);
  assert.deepEqual(suspended(both, 'diff', { approval: undefined }), intact);
  assert.deepEqual(suspended(both, 'diff', { reconstructed: false }), intact);
  const replacement = structuredClone(both);
  replacement.validation.executionId = replacement.validation.current.executionId = 'other-validator';
  assert.deepEqual(suspended(replacement, 'diff'), intact);
  for (const field of ['current', 'validation']) {
    assert.deepEqual(suspended(changeValidator(both, field, 'other-validator'), 'diff'), intact, field);
  }

  assert.deepEqual({
    coverage: suspended(coverage, 'diff'),
    permission: suspended(permission, 'integration'),
    both: suspended(both, 'diff'),
  }, {
    coverage: { review: true, validation: false },
    permission: { review: false, validation: true },
    both: { review: true, validation: true },
  });

  const noReturns = structuredClone(permission);
  delete noReturns.review.returns;
  const noCurrent = structuredClone(coverage);
  delete noCurrent.validation.current;
  const missingReview = decideF6(noReturns, { withdrawal: { suspended: true, approval } });
  assert.equal(missingReview.eligible, false);
  assert.equal(missingReview.reason, 'E_QUALITY:missing:review');
  assert.deepEqual({
    permissionWithoutReturns: missingReview.lost,
    coverageWithoutCurrent: suspended(noCurrent, 'diff'),
  }, {
    permissionWithoutReturns: { review: true, validation: true },
    coverageWithoutCurrent: { review: true, validation: true },
  });

  const invalidReturns = structuredClone(permission);
  invalidReturns.review.returns = {};
  const rejectedReview = decideF6(invalidReturns, { withdrawal: { suspended: true, approval } });
  assert.equal(rejectedReview.eligible, false);
  assert.equal(rejectedReview.reason, 'E_QUALITY:rejected:review');
  assert.deepEqual(rejectedReview.lost, { review: true, validation: true });
});

test('Q75.2 AC6.4/7 · ausência de rota com duas promoções locais não reprova nenhum controle', t => {
  const input = localFixture(t);
  input.promotions = input.promotions.slice(0, 2);
  const { digest, mode } = input.material.evaluated.head[tests];
  input.local.integration.push([tests, digest, mode, 'Include bootstrap coverage in the final integration']);
  input.local.reference = reference(input);
  assert.equal(input.promotions.length, 2);
  assert.equal(decideF6(input).eligible, true);

  delete input.route;
  let rejected;
  const decision = decideF6(input, { withdrawal: { suspended: false, onRejected: flags => { rejected = flags; } } });
  assert.deepEqual(decision, { eligible: false, reason: 'E_QUALITY:missing:route',
    lost: { review: true, validation: true } });
  assert.deepEqual(rejected, { review: false, validation: false });
});

test('AC6.2.1–2 consolidated aceita origens locais sequenciais e laterais no único PR final', t => {
  const input = localFixture(t);
  const { revision, contextDigest, proofDigest } = input.material;
  assert.deepEqual(decideF6(input), { eligible: true, route: 'consolidated', target: expected.consolidated,
    revision, contextDigest, proofDigest });

  const { promotions, review } = input;
  const repeated = promotions[1].approval;
  review.authors = review.authors.filter(id => id !== repeated.redExecution);
  repeated.redExecution = promotions[0].approval.redExecution.toUpperCase();
  review.authors.push('earlier-attempt-author');
  input.local.reference = reference(input);
  assert.equal(decideF6(input).eligible, true, 'autor repetido entre fatias e outro de tentativa anterior');
});

for (const [label, field, participant] of [
  ['RED', 'redExecution'],
  ['GREEN', 'greenExecution'],
  ['RED na revisão do relatório', 'redExecution', x => x.material.report.review.reviewer],
  ['GREEN no eixo técnico', 'greenExecution', x => x.review.returns[0].executionId],
  ['RED no eixo de requisitos', 'redExecution', x => x.review.returns[1].executionId],
  ['GREEN na validação agregada', 'greenExecution', x => x.validation.executionId],
]) {
  test(`AC6.2.2 consolidated recusa omissão de autor local ${label}`, t => {
    const input = localFixture(t);
    const { approval } = input.promotions.at(-1);
    input.review.authors = input.review.authors.filter(id => id !== approval[field]);
    if (participant) {
      approval[field] = participant(input).toUpperCase();
      input.local.reference = reference(input);
      input.review.authors.push(approval[field]);
      assert.equal(decideF6(input).eligible, false, 'conflito com autor declarado');
      input.review.authors.pop();
    }
    const result = decideF6(input);
    assert.equal(result.eligible, false, 'autor omitido com referência válida');
    assert.match(result.reason, /^E_QUALITY:(missing|mismatch|rejected):.+$/);
  });
}

test('AC6.2.1–2 consolidated exige o conjunto local íntegro e a reconciliação completa', t => {
  const input = localFixture(t);
  const git = fixture(t, 'consolidated');
  assert.equal(decideF6(git).eligible, true);
  // Keep the original external reference for omissions and substitutions.
  // Rebind malformed records to exercise the checks beyond the reference.
  for (const [label, change, preserveReference] of [
    ['ponta', x => { x.expected.headSha = '9'.repeat(40); }],
    ['mistura', x => Object.assign(x.promotions[0], binding('single'))],
    ['promoção única', x => x.promotions.splice(1)],
    ['omissão', x => x.promotions.splice(2, 1), true],
    ['troca', x => { x.promotions[2].handoff.run_id = 'replacement'; }, true],
    ['resolução trocada', x => { x.local.integration[0][3] = 'Another merge'; }, true],
    ['duplicação', x => x.promotions.push(x.promotions[2])],
    ['revogação', x => { x.promotions[0].approval.status = 'REVOKED'; }],
    ['aprovação vencida', x => { x.promotions[0].approval.revision = x.material.revision; }],
    ['base superada', x => { x.promotions[3].handoff.baseline_digest = x.material.report.baseline.digest; }],
    ['mesma execução', x => { x.promotions[0].approval.greenExecution = 'SHIP-RED'; }],
    ['GREEN negativo', x => { x.promotions[0].handoff.green.exit_code = 1; }],
    ['validador divergente', x => { x.promotions[0].approval.validator = 'other'; }],
    ['digest divergente', x => { x.promotions[0].approval.sourceDigest = hash('other'); }],
    ['conflito aberto', x => x.local.integration.shift()],
    ['modo diferente', x => { x.local.integration[0][2] = '100755'; }],
    ['perda lateral', x => {
      const { paths, handoff, approval } = x.promotions[3];
      const output = { ...x.material.report.baseline.files };
      for (const [file, , , digest] of paths) output[file] = digest;
      output[tests] = paths.find(([file]) => file === tests)[3] = hash('missing bootstrap bytes');
      handoff.revision = handoff.green.revision = approval.revision = fingerprint(output);
    }],
    ['ajuste alheio', x => x.local.integration.push(['extra.mjs', hash('extra'), '100644', 'Extra file'])],
    ['revisão parcial', x => { x.review.assignments[1].files = [docs]; }],
    ['gate ausente', x => { delete x.validation.gates[gateNames[0]]; }],
  ]) {
    const candidate = structuredClone(input);
    change(candidate);
    if (!preserveReference) candidate.local.reference = reference(candidate);
    const result = decideF6(candidate);
    assert.equal(result.eligible, false, label);
    assert.match(result.reason, /^E_QUALITY:(missing|mismatch|stale|rejected):.+$/, label);
  }
  assert.equal(decideF6({ ...git, local: null }).eligible, false, 'sem fallback para Git');
});

test('AC6.2.3 consolidated distingue suspensão, perda local e perdas simultâneas', t => {
  const input = localFixture(t);
  const cases = [
    ['ponta em suspensão', x => { x.expected.headSha = '9'.repeat(40); }, false, false],
    ['origem ausente', x => { delete x.promotions[0].approval; }, false, true],
    ['revisão isolada', x => { delete x.review.returns; }, true, false],
    ['ambas', x => { delete x.promotions[0].approval; delete x.review.returns; }, true, true],
    ['comum', x => { delete x.promotions[0].approval; delete x.proven.headSha; }, true, true],
  ];
  const losses = cases.map(([label, change]) => {
    const candidate = structuredClone(input);
    change(candidate);
    const result = decideF6(candidate, { withdrawal: { suspended: true } });
    assert.equal(result.eligible, false, label);
    return [label, result.lost];
  });
  assert.deepEqual(losses, cases.map(([label, , review, validation]) => [label, { review, validation }]));
});

for (const [label, reason, invalidate] of [
  ['divergência isolada', 'stale:approval'],
  ['GREEN negativo antes', 'rejected:tdd', p => { p[0].handoff.green.exit_code = 1; }],
  ['GREEN negativo na mesma promoção', 'rejected:tdd', p => { p[1].handoff.green.exit_code = 1; }],
  ['GREEN negativo depois', 'stale:approval', p => { p[2].handoff.green.exit_code = 1; }],
  ['saída ausente depois', 'missing:tdd', p => { delete p[2].handoff.green.exit_code; }],
  ['atores coincidentes na mesma aprovação', 'stale:approval', p => {
    p[1].approval.greenExecution = p[1].approval.redExecution.toUpperCase();
  }],
]) {
  test(`AC6.2.3 consolidated em suspensão com approval.revision divergente — ${label}`, t => {
    const input = localFixture(t);
    input.promotions[1].approval.revision = hash('other revision');
    invalidate?.(input.promotions);
    input.local.reference = reference(input);
    const result = decideF6(input, { withdrawal: { suspended: true } });
    assert.equal(result.eligible, false);
    assert.equal(result.reason, 'E_QUALITY:' + reason);
    assert.deepEqual(result.lost, { review: false, validation: Boolean(invalidate) });
  });
}

const divergent = 'chore(main): release ' + prior;
const effect = args => post(args) || args.some(arg =>
  ['POST', 'PUT', 'PATCH', 'DELETE', '--disable-auto', '--auto'].includes(arg));

for (const profile of ['produto', 'versão']) {
  for (const [label, side, name] of [
    ['destino íntegro'],
    ['origem sem nome', 'head'],
    ['origem divergente', 'head', 'other/repo'],
    ['base sem nome', 'base'],
    ['base divergente', 'base', 'other/repo'],
  ]) {
    test('Q111a AC6.3/4 · consulta final · ' + profile + ' · ' + label, t => {
      const version = profile === 'versão';
      const s = version ? scenario(t) : productScenario(t, { direct: true });
      const { remote } = s;
      // Só a primeira consulta do PR após reconfirmar quality recebe a alteração.
      let checks = 0, final = false;
      Object.defineProperty(remote, 'checkName', { get() {
        if (successes(remote.session).length === 2) checks++;
        return 'quality';
      } });
      remote.pullResponse = pr => {
        if (checks < 2 || final) return pr;
        final = true;
        if (!side) return pr;
        const repo = { ...pr[side].repo };
        if (name) repo.full_name = name;
        else delete repo.full_name;
        return { ...pr, [side]: { ...pr[side], repo } };
      };
      const { calls, status, stdout, stderr } = version ? reconcile(s) : s.run();
      assert.ok(final, 'releitura após os três sucessos');
      assert.deepEqual(successes(remote.session), [review, validation]);
      const merges = calls.filter(([cmd, op, action, ...args]) =>
        cmd === 'gh' && op === 'pr' && action === 'merge' && !args.includes('--disable-auto'));
      assert.equal(merges.length, side || version ? 0 : 1);
      assert.equal(status, side ? 1 : 0, stderr);
      if (version && !side) assert.match(stdout, /merge manual/);
    });
  }
}

for (const [label, { applied = false, both, current, valid, guard, blank }] of [
  ['espaço sem executions', { blank: ' ' }],
  ['espaço com lista impossível', { blank: ' ', guard: 'impossible' }],
  ['tabulação sem executions', { blank: '\t' }],
  ['tabulação com lista impossível', { blank: '\t', guard: 'impossible' }],
  ['pré-Q110 sem efeito', {}],
  ['pré-Q110 com efeito', { applied: true }],
  ['pré-Q110 com duas retiradas sem efeito inicial', { both: true }],
  ['pré-Q110 com revisão aplicada e validação devida', { applied: true, both: true }],
  ['captura incerta Q110', { current: true }],
  ['recibo íntegro com IDs conhecidos', { current: true, valid: true }],
  ['lista canônica removida do recibo', { current: true, valid: true, guard: 'removed' }],
  ['execuções declaradas em outra ordem', { guard: 'ids' }],
  ['prova substituída e restaurada', { guard: 'proof' }],
  ['título alterado e restaurado', { guard: 'title' }],
  ['conflito na segunda página', { guard: 'conflict' }],
  ['histórico incompleto', { guard: 'history' }],
]) {
  const criterion = guard === 'removed' ? 'Q111b' : blank ? 'Q99.16' : 'Q99.15';
  test(criterion + ' AC6.4/7 · negativa de versão · ' + label, { timeout: 25000 }, t => {
    const s = scenario(t);
    const { proof, remote } = s;
    delete proof.review.files;
    const reviewer = proof.review.returns[0];
    reviewer.status = 'BLOCKED';
    reviewer.executionId = blank ?? (valid ? 'Review-A' : 'Review-A ');
    if (both) {
      const v = proof.validation;
      v.current.result.status = 'FAIL';
      v.sourceDigest = v.current.responseDigest = hash(JSON.stringify(v.current.result));
    }
    const due = both ? [review, validation] : [review];
    const history = endpoint('/commits/' + headSha + '/statuses');
    function attempt() {
      const { calls, status, stdout, stderr } = reconcile(s);
      assert.deepEqual([status, stdout], [1, '']);
      if (blank || current) assert.match(stderr, /^E_QUALITY:missing:review\./);
      assert.ok(!remote.session.armed);
      assert.ok(calls.filter(effect).every(post));
      let start = 0;
      for (const [index, args] of calls.entries()) {
        if (!post(args)) continue;
        const checks = calls.slice(start, index);
        assert.ok(checks.some(pull));
        assert.ok(checks.some(endpoint('/branches/main')));
        assert.ok(checks.some(call => history(call) && call.includes('--paginate')));
        start = index + 1;
      }
      return { posts: calls.filter(post).length, stderr };
    }

    // O transporte registra o efeito antes da resposta vazia.
    let sent;
    remote.postResponse = ({ context, state, description }) => {
      sent = [context, state, description];
      if (!applied) remote.session.statuses.shift();
    };
    const first = attempt();
    delete remote.postResponse;
    assert.equal(first.posts, 1);
    assert.match(first.stderr, /^E_QUALITY:missing:review\..*Retirada pendente\./);
    const file = receiptFile(s), initial = json(file);
    assert.deepEqual(sent, [review, 'failure', initial.ref]);
    assert.ok(!initial.suspended && !initial.suspendedAt);
    assert.deepEqual(initial.target, proof.proven);
    assert.equal(initial.proof.stage, 'decision');
    assert.equal(initial.proof.reason, 'E_QUALITY:missing:review');
    assert.equal(initial.proof.releaseTitle, remote.title);
    assert.deepEqual(initial.withdrawal, due);
    assert.deepEqual(initial.actions.map(a => [a.context, a.state, a.answered, !!a.confirmed]),
      [[review, 'failure', false, applied]]);
    assert.equal(remote.session.statuses.length, Number(applied));
    if (valid) assert.deepEqual(initial.proof.executions, ['review-a', 'fixture-review-requirements', 'val-21']);
    else assert.ok(!Object.hasOwn(initial.proof, 'executions'));

    if (guard === 'removed') {
      delete initial.proof.executions;
      fs.writeFileSync(file, JSON.stringify(initial));
      assert.deepEqual([attempt().posts, attempt().posts], [0, 0]);
      assert.deepEqual(remote.session.statuses, []);
      assert.deepEqual(json(file), initial);
      return;
    }

    // Pré-Q110 preservava o espaço final, mas omitia a lista inteira para IDs em branco.
    if ((!current && !blank) || guard === 'impossible') {
      initial.proof.executions = [blank ?? 'review-a ', 'fixture-review-requirements', 'val-21'];
      if (guard === 'ids') initial.proof.executions.reverse();
      fs.writeFileSync(file, JSON.stringify(initial));
    }
    if (guard) {
      const { title } = remote, { evidence } = reviewer;
      if (guard === 'title') remote.title = divergent;
      if (guard === 'proof') reviewer.evidence += ' v2';
      if (guard === 'conflict') remote.secondStatus = { [headSha]: review };
      if (guard === 'history') remote.unavailableStatuses = headSha;
      assert.equal(attempt().posts, 0);
      const blocked = json(file);
      if (guard === 'impossible') {
        assert.deepEqual(blocked, initial);
        assert.equal(attempt().posts, 0);
        assert.deepEqual(json(file), initial);
      }
      if (guard === 'title' || guard === 'proof') {
        assert.equal(blocked.suspended, true);
        assert.ok(blocked.suspendedAt > 0);
        remote.title = title;
        reviewer.evidence = evidence;
        assert.equal(attempt().posts, 0);
        assert.deepEqual(json(file), blocked);
      }
      assert.equal(blocked.ref, initial.ref);
      assert.deepEqual(blocked.proof, initial.proof);
      assert.deepEqual(blocked.actions, initial.actions);
      assert.deepEqual(remote.session.statuses, []);
      return;
    }

    const retry = attempt(), settled = json(file);
    const again = attempt();
    const stderr = 'E_QUALITY:missing:review. Entrega recusada.';
    assert.deepEqual([retry, again], [{ posts: due.length - Number(applied), stderr }, { posts: 0, stderr }]);
    const rows = remote.session.statuses.toReversed();
    assert.deepEqual(rows.map(r => [r.context, r.state, r.description]),
      due.map(context => [context, 'failure', initial.ref]));
    assert.deepEqual(settled.actions.map(a => [a.context, a.state, a.confirmed, a.id]),
      rows.map(r => [r.context, r.state, true, r.id]));
    assert.deepEqual(settled, { ...initial, actions: settled.actions });
    assert.deepEqual(json(file), settled);
  });
}

for (const [origin, confidence, rejected] of [
  ['lista', undefined, false], ['lista', 1, true],
  ['privado', undefined, false], ['privado', 1, true],
  ['disco', undefined, false], ['disco', 1, true],
  ['independente', undefined, false], ['independente', 2, true],
]) {
  test('Q111c AC6.4/7 · ' + origin + ' · P3 confidence ' + (confidence ?? 'ausente'), t => {
    const s = scenario(t);
    const { review: r, material } = s.proof;
    delete r.files;
    const second = r.returns[1];
    const disk = json(path.join(material.root, material.reportPath));
    assert.deepEqual(disk, material.report);
    if (origin === 'lista') r.authors.push(second.executionId);
    else delete r.authors;
    if (origin === 'privado') material.report.review.author = second.executionId;
    if (origin === 'disco') {
      material.report.review.author = 'outro-autor';
      second.executionId = disk.review.author;
    }
    const finding = { title: 'Ajuste menor', body: 'Rever descrição.', priority: 3,
      file_path: 'package.json', line_start: 1, line_end: 1 };
    if (confidence !== undefined) finding.confidence = confidence;
    second.findings.push(finding);
    const { status, stdout, stderr, calls } = reconcile(s);
    assert.deepEqual([status, stdout], [1, '']);
    assert.match(stderr, /^E_QUALITY:missing:review\./);
    assert.ok(!s.remote.session.armed);
    assert.equal(calls.filter(post).length, Number(rejected));
    assert.deepEqual(s.remote.session.statuses.map(row => [row.context, row.state]),
      rejected ? [[review, 'failure']] : []);
  });
}

for (const [label, count, corrupt] of [
  ['space', 1, p => { p.review.returns[0].executionId += ' '; }],
  ['padding', 1, p => { p.review.returns[0].executionId = ' new-validator'; }],
  ['validator', 1, p => {
    p.validation.executionId = p.validation.current.executionId = p.material.release.executionId = ' new-validator';
  }],
  ['dois pareceres e ID inválido no elo antigo', 2],
]) {
  test('Q110 AC6.4/7 · renovação após troca de título · ' + label, { timeout: 25000 }, t => {
    const s = scenario(t);
    const { proof, remote } = s;
    const original = structuredClone(proof.review);
    delete proof.review.files;
    proof.review.returns = original.returns.slice(0, count).map(row => ({ ...row, status: 'BLOCKED' }));
    corrupt?.(proof);
    remote.pullResponse = (pr, read) => read >= 3 ? { ...pr, title: divergent } : pr;
    const first = reconcile(s);
    assert.equal(first.status, 1);
    assert.equal(first.stdout, '');
    assert.ok(first.stderr.startsWith('E_QUALITY:missing:review.'), first.stderr);
    assert.ok(!remote.session.armed);
    assert.ok(!first.calls.some(effect));
    assert.deepEqual(remote.session.statuses, []);
    const file = receiptFile(s), suspended = json(file);
    assert.equal(suspended.suspended, true);
    assert.ok(suspended.suspendedAt > 0);
    assert.deepEqual(suspended.actions, []);
    assert.deepEqual(suspended.withdrawal, label === 'validator' ? [review, validation] : [review]);
    const ids = [...proof.review.returns, proof.validation].map(row => row.executionId);
    assert.equal(suspended.proof.reason, 'E_QUALITY:missing:review');

    function blocked(previous, cause) {
      const { status, stdout, stderr, calls } = reconcile(s);
      const after = json(file);
      assert.deepEqual({
        status, posts: calls.filter(post).length, replaced: after.ref !== previous.ref,
        captured: Object.hasOwn(previous.proof, 'executions'),
      }, { status: 1, posts: 0, replaced: false, captured: !corrupt });
      assert.equal(stdout, '');
      assert.match(stderr, cause);
      assert.ok(!calls.some(effect));
      assert.ok(!remote.session.armed);
      assert.deepEqual(after, previous);
    }
    delete remote.pullResponse;
    proof.review = original;
    const record = renewalRecord(proof, suspended, []);
    proof.material.release.executionId = record.validation.executionId;
    write(s.dir, 'proof.json.renewal.json', record);
    if (corrupt) {
      blocked(suspended, /^E_QUALITY:missing:review\. Decisão suspensa/);
      return;
    }

    assert.deepEqual(suspended.proof.executions, ids);
    const { calls, status, stderr } = reconcile(s);
    const posts = calls.filter(post).length;
    assert.deepEqual({ status, posts }, { status: 0, posts: 4 }, stderr);
    assert.equal(stderr, '');
    assert.ok(!remote.session.armed);
    const current = json(file);
    assert.notEqual(current.ref, suspended.ref);
    assert.deepEqual(current.previous, suspended);
    assert.equal(current.user, suspended.user);
    assert.deepEqual(current.target, suspended.target);
    const history = endpoint('/commits/' + headSha + '/statuses');
    assert.ok(calls.filter(effect).every(post));
    let start = 0;
    for (const [index, args] of calls.entries()) {
      if (!post(args)) continue;
      const checks = calls.slice(start, index);
      assert.ok(checks.some(pull));
      assert.ok(checks.some(call => history(call) && call.includes('--paginate')));
      start = index + 1;
    }
    assert.deepEqual(remote.session.statuses.toReversed().map(row => [row.context, row.state, row.description]),
      [[review, 'pending'], [validation, 'pending'], [review, 'success'], [validation, 'success']]
        .map(([context, state]) => [context, state, current.ref]));

    // A aprovação intermediária não apaga as execuções da primeira negativa.
    remote.events = [{ id: 71, event: 'closed' }, { id: 72, event: 'reopened' }];
    assert.equal(reconcile(s).status, 1);
    const reopened = json(file);
    assert.equal(reopened.suspended, true);
    assert.deepEqual(reopened.proof.executions,
      [...record.review.returns, record.validation].map(row => row.executionId));
    const next = renewalRecord(proof, reopened, [71, 72]);
    // Só o elo antigo é inválido. A nova validação também deve ser inédita.
    assert.deepEqual(reopened.previous, suspended);
    reopened.previous.proof.executions[1] += ' ';
    fs.writeFileSync(file, JSON.stringify(reopened));
    next.validation.current.executionId = next.validation.executionId =
      proof.material.release.executionId = 'third-validator';
    write(s.dir, 'proof.json.renewal.json', next);
    blocked(reopened, /E_QUALITY:execução anterior ou incerta/);
  });
}

for (const [label, options] of [
  ['audit sem adesão', {}],
  ['sufixo nas duas consultas', { context: 'fabrica/review-extra' }],
  ['URL nas duas consultas', { metadata: true }],
  ['sufixo e URL só na releitura', { second: 'fabrica/review-extra', metadata: 'second' }],
  ['sufixo local', { local: 'fabrica/review-extra' }],
  ['variante local', { local: 'Fabrica/Review', refusal: 1 }],
  ['contexto exato na releitura', { second: review, refusal: 2 }],
  ['variante no resumo', { summary: 'Fabrica/Review', refusal: 1 }],
  ['variante em checks prevalece sobre inconsistência na releitura', { check: 'Fabrica/Validation', refusal: 2 }],
  ['contexto ilegível na releitura', { second: ' ', refusal: 2 }],
]) {
  test('Q99.17a AC6.5/7 · legado · ' + label, t => {
    const rules = context => [{ type: 'required_status_checks', parameters: { required_status_checks: [{ context }] } }];
    const { local, context, metadata, second, summary, check, refusal } = options;
    // A cópia local tem regras próprias. Exercitar o adaptador sem refazer o relatório da CLI.
    const s = productScenario(t, { effective: rules(context ?? 'audit'), localRule: !!local, direct: !!local });
    delete s.env.FABRICA_POLICY;
    delete s.env.FABRICA_PROOF;
    if (local) write(s.root, '.github/ruleset.json', { rules: rules(local) });
    if (second) s.remote.secondRules = rules(second);
    const status = { contexts: ['audit'], strict: true };
    const full = { enforce_admins: { enabled: true }, required_status_checks: status };
    const url = 'https://git.example/repos/fabrica/review-app/branches/main/protection';
    if (metadata === 'second') s.remote.secondFull = { ...full, url };
    else if (metadata) full.url = url;
    s.remote.protection = { summary: { enabled: true, required_status_checks:
      summary ? { ...status, contexts: [summary] } : status }, full };
    if (check) s.remote.secondFull = { ...full, required_status_checks:
      { ...status, checks: [{ context: check, app_id: 303 }] } };

    const { calls, status: exit, stderr } = s.run();
    assert.equal(exit, refusal ? 1 : 0, stderr);
    for (const route of ['/rules/branches/main', '/fixture-repo/branches/main', '/branches/main/protection']) {
      assert.equal(calls.filter(endpoint(route)).length, refusal ?? 2, route);
    }
    assert.equal(calls.filter(args => args.includes('--auto')).length, refusal || local ? 0 : 1);
    assert.deepEqual(calls.filter(post), []);
    if (refusal) assert.match(stderr, second === ' ' ? /proteção inconclusiva/i : /indício de adesão/i);
  });
}

for (const field of ['próprio', 'base.repo.full_name', 'head.ref']) {
  test('Q99.17b AC6.3/4/7 · PR 41 integrado após pedido · ' + field, t => {
    const { run, remote, privateDir } = productScenario(t, { direct: true });
    const sha = 'c'.repeat(40);
    let url;
    remote.pullResponse = pr => {
      if (!pr.auto_merge || url) return pr;
      url = pr.html_url;
      const response = { ...pr, labels: [], merged: true, state: 'closed', auto_merge: null, merge_commit_sha: sha };
      if (field === 'base.repo.full_name') response.base = { ...pr.base, repo: { ...pr.base.repo, full_name: 'other/repo' } };
      if (field === 'head.ref') response.head = { ...pr.head, ref: 'feat/other' };
      return response;
    };
    const { calls, status, stdout, stderr } = run();
    const requests = calls.filter(args => args.includes('--auto'));
    assert.equal(requests.length, 1);
    assert.ok(requests[0].includes(url) && url.endsWith('/pull/41'));
    const file = receiptFile({ dir: privateDir });
    const current = json(file);
    assert.equal(current.target.prNumber, 41);
    if (field === 'próprio') {
      assert.equal(current.integrated, sha);
      assert.match(stdout + stderr, /Merge consumado/i);
      return;
    }
    assert.equal(status, 1);
    assert.match(stderr, /(?:destino|origem).*divergente/i);
    assert.deepEqual(calls.slice(calls.indexOf(requests[0]) + 1).filter(effect), []);
    assert.deepEqual(current.suspension, { expected: current.target, generation: current.generation });
    assert.ok(Number.isSafeInteger(current.suspendedAt));
    delete remote.pullResponse;
    const again = run(['reconcile', url]);
    const final = json(file);
    assert.equal(again.status, 1);
    assert.equal(final.ref, current.ref);
    assert.equal(final.suspendedAt, current.suspendedAt);
    assert.deepEqual(final.generation, current.generation);
    for (const record of [current, final]) {
      assert.equal(record.suspended, true);
      assert.equal(record.armed, false);
      assert.ok(!record.integrated && !record.mergeObserved);
    }
    assert.ok(!again.calls.some(args => args.includes('--auto')));
    assert.deepEqual(successes(remote.session), [review, validation]);
    assert.doesNotMatch(stdout + stderr, /Merge consumado|other\/repo|feat\/other|proof\.json|policy\.json/i);
  });
}
