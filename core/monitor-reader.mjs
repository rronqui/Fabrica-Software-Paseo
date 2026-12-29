import { isDeepStrictEqual } from 'node:util';
import { createHash } from 'node:crypto';
import { listRunIds, readStampedRun } from './store.mjs';

// A identidade física inclui a abertura, mesmo na substituição por uma
// cópia idêntica. Guardar só o digest enquanto o próprio corte estiver vivo.
const publications = new WeakMap();

export function readMonitorRun(root, runId, yieldAfter) {
  const { cut, stamp } = readStampedRun(root, runId, yieldAfter);
  publications.set(cut, { tip: stamp.tip, identity: stamp.identity });
  return cut;
}

export function confirmMonitorRun(root, runId, cut, expected) {
  const original = publications.get(cut);
  if (!original || (expected && original.tip !== expected.tip)) return false;
  try {
    // Uma ponta idêntica não basta. Reler também os bytes de cada ancestral.
    const current = readStampedRun(root, runId);
    return original.tip === current.stamp.tip && isDeepStrictEqual(current.cut, cut);
  } catch {
    return false;
  }
}

// Domínio próprio, sem chave de sessão nem geração. A marca inclui a origem
// física e a abertura. O consumidor deve sempre autorizar o workspace.
export function monitorReference(root, runId, cut) {
  if (cut?.coverage !== 'full' || !cut.edition)
    throw Object.assign(Error('INCOMPATIBLE'), { code: 'INCOMPATIBLE' });
  if (!confirmMonitorRun(root, runId, cut))
    throw Object.assign(Error('UNSTABLE'), { code: 'UNSTABLE' });
  return createHash('sha256').update(JSON.stringify([
    'fabrica.monitor.resolve.v1', root, runId, publications.get(cut).identity, cut.edition,
  ])).digest('base64url');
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
