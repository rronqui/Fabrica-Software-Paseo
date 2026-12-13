import { isDeepStrictEqual } from 'node:util';
import { openRun } from './store.mjs';
import { status } from './wave.mjs';

const testProof = proof => ({
  assignment_id: proof.assignmentId,
  revision: proof.revision,
  exit_code: proof.exitCode,
});

// The caller supplies the report already validated against its independent context.
export function verifyGitHandoff(root, runId, report) {
  const run = openRun(root, runId);
  const checkpoint = run.read();
  const { value: state } = checkpoint;
  if (state?.root !== root || state.runId !== runId) {
    throw Error('Execução desconhecida ou vinculada a outra raiz');
  }
  if (state.alignment?.delivery !== 'git') throw Error('A execução não está em modo Git');

  const current = status({ read: () => checkpoint });
  if (current.status !== 'APPROVED' || !isDeepStrictEqual(state.delivery, current)) {
    throw Error(`A execução exige promoção vigente e íntegra (${current.status})`);
  }
  if (report?.context?.run_id !== runId) throw Error('O relatório pertence a outra execução');
  if (report.revision !== current.revision || report.baseline?.digest !== state.baseline.digest) {
    throw Error('A revisão ou a baseline do relatório diverge da promoção');
  }
  if (run.read().version !== checkpoint.version) throw Error('A execução mudou durante a conferência');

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
