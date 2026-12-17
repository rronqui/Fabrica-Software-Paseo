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
