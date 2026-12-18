import { isDeepStrictEqual } from 'node:util';
import { openRun } from './store.mjs';
import { status } from './wave.mjs';

const testProof = proof => ({
  assignment_id: proof.assignmentId,
  revision: proof.revision,
  exit_code: proof.exitCode,
});

const fields = ['host', 'repositoryId', 'repository', 'prNumber', 'prClass',
  'baseRef', 'baseSha', 'sourceRepository', 'sourceRef', 'headSha'];

const present = (side, field) => side && Object.hasOwn(side, field) && side[field] != null;

// Withdrawal checks both records independently of v1's first differing field.
export function hasTargetFields(binding) {
  return fields.every(field => present(binding?.expected, field) && present(binding?.proven, field));
}

function valid(field, value) {
  if (field === 'repositoryId' || field === 'prNumber') return Number.isSafeInteger(value) && value > 0;
  if (typeof value !== 'string' || !value || value.trim() !== value) return false;
  if (field === 'headSha' || field === 'baseSha') return /^[0-9a-f]{40}$/.test(value);
  if (field === 'repository' || field === 'sourceRepository') return /^[^/\s]+\/[^/\s]+$/.test(value);
  return true;
}

// Only compare independent inputs. Never include private values in diagnostics.
export function verifyTarget(binding) {
  const { expected, proven } = binding ?? {};
  const target = {};
  for (const field of fields) {
    for (const side of [expected, proven]) {
      if (!present(side, field)) throw Error('missing:' + field);
      if (!valid(field, side[field])) throw Error('mismatch:' + field);
    }
    if (expected[field] !== proven[field]) throw Error('mismatch:' + field);
    target[field] = expected[field];
  }
  if (expected === proven) throw Error('mismatch:binding');
  return target;
}

// The caller supplies the report already validated against its independent context.
// Keep legacy diagnostics and tag known refusals separately from read errors.
export function verifyGitHandoff(root, runId, report, binding = undefined) {
  if (arguments.length > 3) verifyTarget(binding);
  const run = openRun(root, runId);
  const checkpoint = run.read();
  const { value: state } = checkpoint;
  if (state?.root !== root || state.runId !== runId) {
    throw Error('Execução desconhecida ou vinculada a outra raiz', { cause: state ? 'mismatch' : 'missing' });
  }
  if (state.alignment?.delivery !== 'git') throw Error('A execução não está em modo Git', { cause: 'mismatch' });

  const current = status({ read: () => checkpoint });
  if (current.status !== 'APPROVED' || !isDeepStrictEqual(state.delivery, current)) {
    const cause = current.status === 'BLOCKED' ? 'rejected' : 'stale';
    throw Error(`A execução exige promoção vigente e íntegra (${current.status})`, { cause });
  }
  if (report?.context?.run_id !== runId) throw Error('O relatório pertence a outra execução', { cause: 'mismatch' });
  if (report.revision !== current.revision || report.baseline?.digest !== state.baseline.digest) {
    throw Error('A revisão ou a baseline do relatório diverge da promoção', { cause: 'mismatch' });
  }
  if (run.read().version !== checkpoint.version) throw Error('A execução mudou durante a conferência', { cause: 'stale' });

  return {
    run_id: runId,
    revision: current.revision,
    baseline_digest: state.baseline.digest,
    validator: current.validator,
    validation_source_digest: current.sourceDigest,
    red: testProof(state.red),
    green: testProof(state.green),
  };
}
