import { isDeepStrictEqual } from 'node:util';
import { listRunIds, readStampedRun } from './store.mjs';

// A identidade física inclui a abertura, mesmo na substituição por uma
// cópia idêntica. Guardar só o digest enquanto o próprio corte estiver vivo.
const publications = new WeakMap();

export function readMonitorRun(root, runId, yieldAfter) {
  const { cut, stamp } = readStampedRun(root, runId, yieldAfter);
  publications.set(cut, stamp.tip);
  return cut;
}

export function confirmMonitorRun(root, runId, cut) {
  const original = publications.get(cut);
  if (!original) return false;
  try {
    // Uma ponta idêntica não basta. Reler também os bytes de cada ancestral.
    const current = readStampedRun(root, runId);
    return original === current.stamp.tip && isDeepStrictEqual(current.cut, cut);
  } catch {
    return false;
  }
}

export function listMonitorRuns(root) {
  return listRunIds(root).map(runId => {
    try {
      const { coverage } = readMonitorRun(root, runId);
      return { runId, status: coverage === 'full' ? 'ok' : 'legacy' };
    } catch (error) {
      const invalid = error.code === 'INVALID' || error.code === 'INCOMPATIBLE';
      return { runId, status: invalid ? 'invalid' : 'unavailable' };
    }
  });
}
