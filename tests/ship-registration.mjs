import { syncBuiltinESMExports } from 'node:module';
import os from 'node:os';
import { after } from 'node:test';
import { beginFactory } from '../core/factory-plan.mjs';
import { openRun } from '../core/store.mjs';
import { fixture } from './v011-config.test.mjs';

// Use the real opening and monitor chain with a synthetic operator.
export function registerShipRun(root, runId, onCleanup = after) {
  const run = openRun(root, runId);
  if (run.read().version) return;
  const operator = fixture({ after: onCleanup });
  const homedir = os.homedir;
  try {
    os.homedir = () => operator.home;
    syncBuiltinESMExports();
    beginFactory(run, root, { ...operator.plan, runId });
  } finally {
    os.homedir = homedir;
    syncBuiltinESMExports();
  }
}
