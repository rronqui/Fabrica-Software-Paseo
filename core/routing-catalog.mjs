import { externalModelId, id } from './routing-schema.mjs';

// A capability must come from the installed adapter for its current, tested
// release. Neither provider rows nor project settings supply this evidence.
export function verifiedOmission(adapter, provider, model) {
  const proof = adapter.effortProof?.(provider, model);
  return proof?.version === '0.23.0' && proof.provider === provider && proof.model === model &&
    proof.omission === true && proof.observedNull === true;
}

export function catalogModelId(value) {
  if (id(value)) return true;
  if (typeof value !== 'string' || value.length > 101) return false;
  // Variants are observed under their full key and remain outside the local ID grammar.
  const variant = /^([^[\]]+)\[([^[\]]+)\]$/.exec(value);
  return variant !== null && id(variant[1]) && id(variant[2]);
}

function normalizeModels(rows, extended, adapter, provider) {
  if (!Array.isArray(rows)) return null;
  const models = Object.create(null);
  const validModel = extended ? externalModelId : catalogModelId;
  for (const row of rows) {
    if (!validModel(row?.id)) return null;
    const explicit = Object.hasOwn(row, 'thinkingOptionIds');
    const announced = explicit ? row.thinkingOptionIds : [];
    if (!Array.isArray(announced) || !announced.every(id) || new Set(announced).size !== announced.length) return null;
    if (Object.hasOwn(models, row.id)) models[row.id] = { status: 'ambiguous', efforts: [] };
    else if (extended && Object.hasOwn(row, 'isSelectable') && row.isSelectable !== true)
      models[row.id] = { status: 'unavailable', efforts: [] };
    else {
      const verified = extended && explicit && !announced.length && verifiedOmission(adapter, provider, row.id);
      models[row.id] = { status: 'ok', efforts: announced, ...(verified && { effortVerified: true }) };
    }
  }
  return models;
}

function normalizeProviders(rows, relevant) {
  if (!Array.isArray(rows)) return null;
  const providers = Object.create(null);
  for (const provider of relevant) providers[provider] = { status: 'absent', models: null };
  for (const row of rows) {
    if (!id(row?.provider)) return null;
    const observation = providers[row.provider];
    if (!observation) continue;
    if (observation.status !== 'absent') observation.status = 'ambiguous';
    else if (typeof row.status !== 'string' || typeof row.enabled !== 'string') observation.status = 'error';
    else if (row.status === 'available' && row.enabled === 'Enabled') {
      observation.status = 'ok';
      observation.defaultMode = row.defaultMode;
      observation.modeIds = row.modeIds;
    } else observation.status = 'unavailable';
  }
  return providers;
}

export async function collectCatalog(adapter, candidates, queries, version, cwd) {
  const extended = version === 4;
  const relevant = [...new Set(candidates.map(target => target.provider))];
  if (!relevant.length) return { global: 'skipped', providers: {} };
  if (relevant.length > 512) return { global: 'failed', providers: {} };
  const deadline = performance.now() + 90_000;
  async function call(counter, invoke) {
    const timeout = Math.min(30_000, Math.floor(deadline - performance.now()));
    if (timeout <= 0) return null;
    queries[counter] = (queries[counter] ?? 0) + 1;
    try {
      const reply = await invoke(timeout);
      return performance.now() <= deadline ? reply : null;
    } catch {
      return null;
    }
  }
  const providers = normalizeProviders(await call('providers', timeout => adapter.listProviders(timeout, cwd)), relevant);
  if (!providers) return { global: 'failed', providers: {} };
  const work = Object.entries(providers).filter(([, item]) => item.status === 'ok');
  let next = 0;
  async function worker() {
    while (next < work.length && deadline - performance.now() >= 1) {
      const [provider, item] = work[next++];
      const rows = await call('models', timeout => adapter.listModels(provider, timeout, cwd));
      item.models = normalizeModels(rows, extended, adapter, provider);
      if (extended && item.models && item.modeIds === undefined && adapter.listModes) {
        const modes = await call('modes', timeout => adapter.listModes(provider, timeout, cwd));
        if (Array.isArray(modes)) item.modeIds = modes.map(mode => mode?.id);
        else if (modes !== null) item.status = 'error';
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(work.length, 4) }, worker));
  return { global: 'ok', providers };
}
