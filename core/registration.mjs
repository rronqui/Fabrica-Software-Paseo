import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual as same } from 'node:util';
import { exclusive } from './factory-journal.mjs';
import { digest } from './factory-config.mjs';
import { validateCoordination } from './factory-state.mjs';
import { confirmMonitorRun, monitorReference, readMonitorRun } from './monitor-reader.mjs';
import { isPortableRunId, openRun } from './store.mjs';

function identity(root) {
  const stat = fs.lstatSync(root, { bigint: true });
  if (!stat.isDirectory()) throw Error('REGISTRATION_REQUIRED');
  return [String(stat.dev), String(stat.ino)];
}

function binding(root) {
  return digest([root, identity(root)]);
}

// A pasta de provas e o pathname do clone não são autoridade sobre uma demanda.
export function requireRegistration(target, runId, source = process.env.FABRICA_RUN_ROOT) {
  try {
    if (!isPortableRunId(runId) || (source !== undefined && !path.isAbsolute(source))) throw Error();
    const cwd = fs.realpathSync(target);
    const root = source === undefined ? cwd : fs.realpathSync(source);
    const cut = readMonitorRun(root, runId);
    const state = cut.snapshot.value;
    if (cut.coverage !== 'full' || state.root !== root || state.runId !== runId ||
        !same(state.rootId, identity(root)) ||
        (cwd !== root && !state.coordinationLinks?.includes(binding(cwd)))) throw Error();
    return cut;
  } catch {
    throw Error('REGISTRATION_REQUIRED');
  }
}

function timeline(cut) {
  return cut.frames.flatMap(({ value, version }) => {
    const event = value.coordination;
    return event?.generation === version ? [{ ...event, at: value.transition.at }] : [];
  });
}

// Eventos de coordenação não concedem aceite, promoção, sessão ou prova de execução.
export async function track(target, runId, args, probe) {
  const warnings = [];
  const blocked = error => ({ version: 1, action: 'track', status: 'blocked', error, warnings });
  const [key, stage, role, status] = args;
  const check = key === 'check' && args.length === 1;
  const history = key === 'history' && args.length === 1;
  const link = key === 'link' && args.length === 2;
  if (!check && !history && !link && args.length !== 4) return blocked('TRACK_INVALID');
  let root, cut;
  try {
    root = fs.realpathSync(target);
    cut = requireRegistration(root, runId, root);
  } catch { return blocked('REGISTRATION_REQUIRED'); }
  let presence;
  try {
    const inspect = probe ?? (await import('../adapters/paseo.mjs')).monitorPresence;
    presence = await inspect(root);
  } catch { /* A leitura local continua disponível. */ }
  if (!presence?.monitor) warnings.push('VISIBILITY_LOST');
  if (!presence?.workspaceId && (check || link || status === 'running')) return blocked('WORKSPACE_UNAVAILABLE');
  const { value, version } = cut.snapshot;
  let change;
  if (!check && !history) {
    if (value.routing.autonomy !== 'manual' || value.jobs.length || value.waves.length ||
        value.pending.length || value.finished || value.delivery) return blocked('NATIVE_EXECUTION');
    if (link) {
      let external;
      try {
        external = fs.realpathSync(stage);
        if (external === root) return blocked('TRACK_INVALID');
        const links = value.coordinationLinks ?? [];
        const id = binding(external);
        if (!links.includes(id)) change = { coordinationLinks: [...links,id] };
      } catch { return blocked('TRACK_INVALID'); }
    } else {
      const event = { key, stage, role, status, generation: version + 1 };
      try { validateCoordination(event, event.generation); } catch { return blocked('TRACK_INVALID'); }
      const prior = timeline(cut).find(e => e.key === key);
      if (!prior) change = { coordination: event };
      else if (prior.stage !== stage || prior.role !== role || prior.status !== status) return blocked('EVENT_CONFLICT');
    }
  }
  try {
    if (!confirmMonitorRun(root, runId, cut)) return blocked('REGISTRATION_CHANGED');
    if (change) {
      if (value.coordination?.stage === 'closure' && value.coordination.status === 'passed') return blocked('RUN_CLOSED');
      const run = openRun(root, runId);
      const saved = await exclusive(run, ctx => {
        Object.assign(ctx.state, change);
        ctx.save();
        return ctx.state.integrity;
      }, false, cut.snapshot);
      cut = requireRegistration(root, runId, root);
      if (cut.frames[version]?.value.integrity !== saved) return blocked('REGISTRATION_CHANGED');
    }
    // A presença isolada não confirma que a edição atual foi publicada.
    // Consultar o quadro não cria um checkpoint nem consome um recibo.
    if (check && (presence?.rpc || (!probe && value.routing.kind === 'real'))) {
      const {syncMonitor}=await import('./monitor-sync.mjs');
      const observed=await syncMonitor(root,runId,cut,presence,false);
      if (observed.status!=='confirmed') warnings.push('MONITOR_PENDING');
    }
    return { version: 1, action: 'track', status: 'ok', error: null, warnings,
      runId, generation: cut.snapshot.version, reader: 'verified',
      workspaceId: presence?.workspaceId ?? null, plugin: presence?.monitor ? 'running' : 'unconfirmed',
      ...(history ? { reference: monitorReference(root, runId, cut),
        history: timeline(cut), native: cut.frames.map(({ version, value }) => ({
        generation: version, phase: value.phase, at: value.transition.at,
        events: value.transition.facts.map(f => f.type), assignments: value.jobs.length
      })) } : {}) };
  } catch { return blocked('REGISTRATION_CHANGED'); }
}
