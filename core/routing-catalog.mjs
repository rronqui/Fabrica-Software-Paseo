import { id } from './routing-schema.mjs';

function catalogModelId(value) {
  if (id(value)) return true;
  if (typeof value !== 'string' || value.length > 101) return false;
  // Variants are observed under their full key and remain outside the local ID grammar.
  const variant = /^([^[\]]+)\[([^[\]]+)\]$/.exec(value);
  return variant !== null && id(variant[1]) && id(variant[2]);
}

function normalizeModels(rows) {
  if (!Array.isArray(rows)) return null;
  const models = Object.create(null);
  for (const row of rows) {
    if (!catalogModelId(row?.id)) return null;
    const announced = Object.hasOwn(row, 'thinkingOptionIds') ? row.thinkingOptionIds : [];
    if (!Array.isArray(announced) || !announced.every(id) || new Set(announced).size !== announced.length) return null;
    models[row.id] = Object.hasOwn(models, row.id)
      ? { status: 'ambiguous', efforts: [] }
      : { status: 'ok', efforts: announced };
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

export async function collectCatalog(adapter, candidates, queries) {
  const relevant = [...new Set(candidates.map(target => target.provider))];
  if (!relevant.length) return { global: 'skipped', providers: {} };
  if (relevant.length > 512) return { global: 'failed', providers: {} };
  const deadline = performance.now() + 90_000;
  async function call(counter, invoke) {
    const timeout = Math.min(30_000, Math.floor(deadline - performance.now()));
    if (timeout <= 0) return null;
    queries[counter]++;
    try {
      const reply = await invoke(timeout);
      return performance.now() <= deadline ? reply : null;
    } catch {
      return null;
    }
  }
  const providers = normalizeProviders(await call('providers', timeout => adapter.listProviders(timeout)), relevant);
  if (!providers) return { global: 'failed', providers: {} };
  const work = Object.entries(providers).filter(([, item]) => item.status === 'ok');
  let next = 0;
  async function worker() {
    while (next < work.length && deadline - performance.now() >= 1) {
      const [provider, item] = work[next++];
      item.models = normalizeModels(await call('models', timeout => adapter.listModels(provider, timeout)));
    }
  }
  await Promise.all(Array.from({ length: Math.min(work.length, 4) }, worker));
  return { global: 'ok', providers };
}
