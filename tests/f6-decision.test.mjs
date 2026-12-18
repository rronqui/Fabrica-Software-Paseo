import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { register } from 'node:module';
import test from 'node:test';
import { inventory } from '../core/store.mjs';
import { gateNames } from '../core/validation.mjs';
import { promote } from '../core/wave.mjs';

// Only the handoff's checkpoint reader is in memory. Keep the real inventory,
// promotion, review, gates and status checks. No run directory is created.
const moduleURL = source => 'data:text/javascript,' + encodeURIComponent(source);
const reader = moduleURL(`
  export const run = {};
  export const openRun = () => run;
`);
const handoff = new URL('../core/handoff.mjs', import.meta.url).href;
register(moduleURL(`
  export function resolve(name, context, next) {
    if (context.parentURL === ${JSON.stringify(handoff)} && name === './store.mjs')
      return { shortCircuit: true, url: ${JSON.stringify(reader)} };
    return next(name, context);
  }
`));
const { run } = await import(reader);
const { verifyGitHandoff } = await import(handoff);

function fixture() {
  const root = realpathSync(new URL('../core/', import.meta.url));
  const runId = 'f6-single';
  const { digest: revision, files: entries } = inventory(root);
  const before = { ...entries };
  delete before['handoff.mjs'];
  const digest = data => createHash('sha256').update(JSON.stringify(data)).digest('hex');
  const baseline = { files: before, digest: digest(before) };
  const files = ['handoff.mjs'];
  const job = (taskId, phase, result, output = revision) => ({
    taskId, assignmentId: taskId, executionId: 'instance-' + taskId, phase,
    valid: true, state: 'completed', revision: output, output, attempt: 1, delta: [], writes: [],
    result: { assignment: taskId, revision: output, status: 'PASS', evidence: 'Local fixture', ...result },
  });
  const red = job('SliceRED', 'RED', { status: 'RED' }, baseline.digest);
  const green = { ...job('SliceGREEN', 'GREEN', { status: 'GREEN' }), writes: files };
  const reviews = ['technical', 'requirements'].map(axis => ({
    ...job('Review-' + axis, 'REVIEW', { findings: [] }), axis, role: 'deep-reviewer', files,
  }));
  const gates = Object.fromEntries(gateNames.map(name => [name, { status: 'PASS', evidence: name }]));
  const validator = { ...job('Validate', 'VALIDATE', { gates }), role: 'validator' };
  validator.responseDigest = digest(validator.result);
  const jobs = [red, green, ...reviews, validator];
  const proof = (j, exitCode) => ({
    assignmentId: j.assignmentId, author: j.executionId, revision: j.output, exitCode,
  });
  const value = {
    root, runId, baseline, files, jobs, tests: ['handoff.test.mjs'], sources: files,
    alignment: { route: 'short', status: 'READY', delivery: 'git', criteria: [], decisions: [] },
    progress: jobs.map(({ taskId, attempt }) => ({ taskId, attempt })),
    tasks: jobs.map(({ taskId }) => ({ taskId })), integration: { revision },
    red: proof(red, 1), green: proof(green, 0),
  };
  promote({ read: () => ({ value, version: 1 }), save() {} });
  run.read = () => structuredClone({ value, version: 2 });
  return { root, runId, report: { context: { run_id: runId }, baseline, revision }, reviews, validator };
}

test('AC6.2 / AC6.7 single: preservar o handoff legado e exigir a ponta comprovada', async t => {
  const { root, runId, report } = fixture();
  const proven = {
    host: 'example.org', repositoryId: 42, repository: 'org/project', prNumber: 7, prClass: 'product',
    baseRef: 'main', baseSha: 'a'.repeat(40), sourceRepository: 'org/project',
    sourceRef: 'feature', headSha: 'b'.repeat(40),
  };
  const expected = {
    host: 'example.org', repositoryId: 42, repository: 'org/project', prNumber: 7, prClass: 'product',
    baseRef: 'main', baseSha: 'a'.repeat(40), sourceRepository: 'org/project',
    sourceRef: 'feature', headSha: 'b'.repeat(40),
  };
  const verify = binding => verifyGitHandoff(root, runId, report, binding);
  const legacy = verifyGitHandoff(root, runId, report);
  assert.equal(legacy.revision, report.revision);
  assert.deepEqual(verify({ expected, proven }), legacy);
  assert.throws(() => verifyGitHandoff(root, runId, { ...report, revision: '0'.repeat(64) },
    { expected, proven }), /revisão/);
  for (const [field, value] of [['headSha', 'c'.repeat(40)], ['baseSha', null], ['prNumber', 8]]) {
    await t.test(field, () => {
      assert.throws(() => verify({ expected: { ...expected, [field]: value }, proven }), error =>
        error instanceof Error && error.message.includes(field) &&
        !error.message.includes(proven.headSha) && !error.message.includes('c'.repeat(40)));
    });
  }
  for (const [label, invalidate] of [
    ['eixo incompleto', ({ reviews }) => { reviews[0].files = []; }],
    ['parecer repetido', ({ reviews }) => { reviews[1].executionId = reviews[0].executionId; }],
    ['validador repetido', ({ reviews, validator }) => { validator.executionId = reviews[0].executionId; }],
    ['controle ausente', ({ validator }) => { delete validator.result.gates.tests; }],
    ...[0, 1].map(priority => ['P' + priority, ({ reviews }) => {
      reviews[0].result.findings.push({
        title: 'Destino divergente', body: 'A prova pertence a outra ponta.', priority,
        confidence: 1, file_path: 'handoff.mjs', line_start: 1, line_end: 1,
      });
    }]),
  ]) {
    await t.test(label, () => {
      invalidate(fixture());
      assert.throws(() => verify({ expected, proven }), /promoção vigente/);
    });
  }
});
