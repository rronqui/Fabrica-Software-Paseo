import { aggregatePeerInstances } from '../deep-review/lib/protocol.mjs';

function identity(id) {
  if (typeof id !== 'string' || !id || id.trim() !== id) throw Error('Invalid review identity');
  return id.toLowerCase();
}

export function checkReview({ revision, files, authors, assignments, returns }) {
  if (![files, authors, assignments, returns].every(list => Array.isArray(list) && list.length)) {
    throw Error('Incomplete review inputs');
  }
  const inventory = new Set(files);
  if (inventory.size !== files.length) throw Error('Duplicate inventory path');

  const axes = new Map([['technical', []], ['requirements', []]]);
  const ids = new Set();
  for (const { assignmentId, axis, role, files } of assignments) {
    const key = identity(assignmentId);
    if (ids.has(key) || !axes.has(axis) || role !== assignments[0].role || !Array.isArray(files)) {
      throw Error('Invalid or duplicate review assignment');
    }
    ids.add(key);
    axes.get(axis).push({ id: assignmentId, files, agent: role });
  }

  const executions = new Set(authors.map(identity));
  const reports = new Map();
  for (const report of returns) {
    const execution = identity(report.executionId);
    if (executions.has(execution)) throw Error('Review requires an independent execution');
    if (reports.has(report.assignmentId)) throw Error('Duplicate review report');
    executions.add(execution);
    reports.set(report.assignmentId, report);
  }
  if (reports.size !== assignments.length) throw Error('Review count mismatch');

  const findings = [];
  let ok = true;
  for (const [axis, slices] of axes) {
    const results = slices.map(({ id }) => ({ id, result: reports.get(id) }));
    const review = aggregatePeerInstances(results, revision, slices);
    if (!review.ok) throw Error(axis + ': ' + review.errors.join(', '));
    // The protocol checks each slice for canonical, non-overlapping paths.
    const covered = slices.flatMap(slice => slice.files);
    if (covered.length !== inventory.size || covered.some(file => !inventory.has(file))) {
      throw Error('Review coverage mismatch for ' + axis);
    }
    if (review.value.status !== 'APPROVED') ok = false;
    findings.push(...review.value.findings);
  }
  return { ok, findings };
}
