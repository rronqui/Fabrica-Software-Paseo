import assert from 'node:assert/strict';
import test from 'node:test';
import { checkReview } from '../core/review.mjs';

function round() {
  const files = ['a.js', 'b.js'];
  const assignments = [
    { assignmentId: 'T1', axis: 'technical', files: ['a.js'] },
    { assignmentId: 'T2', axis: 'technical', files: ['b.js'] },
    { assignmentId: 'R', axis: 'requirements', files: [...files] },
  ].map(row => ({ ...row, role: 'peer-reviewer' }));
  const returns = assignments.map(({ assignmentId }, i) => ({
    assignmentId, executionId: 'review-' + i, revision: 'current',
    status: 'PASS', evidence: 'Verified AC-012', findings: [],
  }));
  return { revision: 'current', files, authors: ['dev'], assignments, returns };
}

const finding = priority => ({
  title: 'Missing check', body: 'The handler accepts an empty value.',
  file_path: 'a.js', line_start: 1, line_end: 2, priority, confidence: 0.9,
});

test('AC-012 combines disjoint slices independently per axis, preserving all priorities', () => {
  for (const priority of [2, 3, 1, 0]) {
    const input = round();
    const findings = [finding(3), finding(priority)];
    input.returns[0].findings.push(findings[0]);
    input.returns[2].findings.push(findings[1]);
    input.returns.reverse();
    assert.deepEqual(checkReview(input), { ok: priority > 1, findings });
  }
  const input = round();
  input.returns[1].status = 'BLOCKED';
  assert.equal(checkReview(input).ok, false);
});

test('AC-012 refuses incomplete or overlapping coverage, nonindependent and stale reports', () => {
  for (const mutate of [
    r => { r.assignments.pop(); r.returns.pop(); },
    r => r.assignments[2].files.pop(),
    r => r.assignments[1].files.push('a.js'),
    r => { r.assignments[1].role = 'developer'; },
    r => { r.assignments[1].assignmentId = r.returns[1].assignmentId = 'R'; },
    r => { r.authors = []; },
    r => { r.returns[0].executionId = 'dev'; },
    r => { r.returns[2].executionId = 'review-0'; },
    r => r.returns.pop(),
    r => r.returns.push(r.returns[0]),
    r => { r.returns[1].assignmentId = 'T1'; },
    r => { r.returns[2].revision = 'old'; },
    r => { r.returns[1].status = 'FAILED'; },
    r => { r.returns[1].evidence = ' '; },
    r => r.returns[1].findings.push(finding(1)),
    r => r.returns[0].findings.push(finding(4)),
  ]) {
    const input = round();
    mutate(input);
    assert.throws(() => checkReview(input), String(mutate));
  }
});

test('AC-015 dedicated reviewers cover both axes and fallback requires a separate round', () => {
  const input = round();
  for (const assignment of input.assignments) assignment.role = 'deep-reviewer';
  assert.equal(checkReview(input).ok, true);
  input.returns[2].findings.push(finding(1));
  assert.equal(checkReview(input).ok, false);
  input.assignments[2].role = 'peer-reviewer';
  assert.throws(() => checkReview(input), /assignment/);
});
