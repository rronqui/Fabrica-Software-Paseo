import path from 'node:path';
import { migrateProgress, validateProgress } from '../tdd-orchestrator/lib/state.mjs';
import { inventory } from './store.mjs';

export function importProgress(run, root, runId, input) {
  if (typeof runId !== 'string' || !runId.trim() || runId !== runId.trim()) throw Error('destination run ID required');
  if (typeof root !== 'string' || !root.trim()) throw Error('project root required');
  const sourceSchema = input?.schema_version;
  const migrated = migrateProgress(input);
  if (!migrated.ok) throw Error(`legacy progress import failed (${migrated.errors[0]})`);
  const validated = validateProgress(migrated.value, { allowLegacyPendingReview: sourceSchema === '2.1' });
  if (!validated.ok) throw Error(`legacy progress validation failed (${validated.errors[0]})`);

  const projectRoot = path.resolve(root);
  const handoff = {
    kind: 'legacy-handoff',
    runId,
    root: projectRoot,
    sourceSchema,
    revision: inventory(projectRoot).digest,
    progress: validated.value,
  };
  return run.save(handoff, 0).value;
}
