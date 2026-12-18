import { aggregatePeerInstances } from '../deep-review/lib/protocol.mjs';

function identity(id) {
  if (typeof id !== 'string' || !id || id.trim() !== id) throw Error('Invalid review identity');
  return id.toLowerCase();
}

// The same execution cannot sign two opinions or review its own work.
export function addReviewExecution(executions, executionId) {
  const execution = identity(executionId);
  if (executions.has(execution)) throw Error('Review requires an independent execution');
  executions.add(execution);
}

function reviewInputs({ files, authors, assignments, returns }) {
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
    addReviewExecution(executions, report.executionId);
    if (reports.has(report.assignmentId)) throw Error('Duplicate review report');
    reports.set(report.assignmentId, report);
  }
  if (reports.size !== assignments.length) throw Error('Review count mismatch');
  return { inventory, axes, reports };
}

function covers(inventory, slices) {
  const covered = slices.flatMap(slice => slice.files);
  return covered.length === inventory.size && new Set(covered).size === inventory.size &&
    covered.every(file => inventory.has(file));
}

// Withdrawal only. Inspect each original opinion at its own revision. A
// different revision alone neither proves loss nor approves a joint review.
export function hasReviewEvidence(input) {
  const { inventory, axes, reports } = reviewInputs(input);
  for (const slices of axes.values()) {
    if (!covers(inventory, slices)) return false;
    for (const slice of slices) {
      const result = reports.get(slice.id);
      const peer = aggregatePeerInstances([{ id: slice.id, result }], result?.revision, [slice]);
      if (!peer.ok || peer.value.status !== 'APPROVED') return false;
    }
  }
  return true;
}

export function checkReview(input) {
  const { revision } = input;
  const { inventory, axes, reports } = reviewInputs(input);
  const findings = [];
  let ok = true;
  for (const [axis, slices] of axes) {
    const results = slices.map(({ id }) => ({ id, result: reports.get(id) }));
    const review = aggregatePeerInstances(results, revision, slices);
    if (!review.ok) throw Error(axis + ': ' + review.errors.join(', '));
    // The protocol checks each slice for canonical, non-overlapping paths.
    if (!covers(inventory, slices)) {
      throw Error('Review coverage mismatch for ' + axis);
    }
    if (review.value.status !== 'APPROVED') ok = false;
    findings.push(...review.value.findings);
  }
  return { ok, findings };
}
