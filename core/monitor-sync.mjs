import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { isDeepStrictEqual as same } from 'node:util';
import { scopedFile } from './store.mjs';
import * as reader from './monitor-reader.mjs';
import { digest } from './factory-config.mjs';

const validRef = ref => typeof ref === 'string' && /^[A-Za-z0-9_-]{43}$/.test(ref);
const successful = (schema, reply) => reply?.ok === true && schema.safeParse(reply).success ? reply.data : null;

// Conferir a identidade emitida por esta sessão e a continuidade desde o
// último recibo. O RPC v1 exige início de página alinhado mesmo na retomada.
async function verify(rpc, workspaceId, reference, generation, previous) {
  const { ResolveReplySchema, LiveReplySchema, ReplayPageReplySchema } =
    createRequire(import.meta.url)('../adapters/monitor-client.cjs');
  const result = successful(ResolveReplySchema, await rpc('monitor.resolve', {version:1, workspaceId, reference, generation}));
  const target = result?.target;
  if (result?.generation !== generation || !target ||
    ![target.project, target.run, target.edition].every(validRef)) return false;
  const live = successful(LiveReplySchema, await rpc('monitor.read', {version:1, target}));
  if (!same(live?.target,target) || live.frame?.generation !== generation) return false;
  const alias = live.frame.summary?.alias;
  if (!alias) return false;
  let first = Math.floor(Math.min(previous,generation-1)/50)*50+1;
  let cursor, prefix;
  while (first <= generation) {
    const page = successful(ReplayPageReplySchema, await rpc('monitor.replay',
      {version:1, target, through:generation, first, ...(cursor && {cursor})}));
    if (!same(page?.target,target) || page.first !== first || page.through !== generation ||
        page.coverage !== 'full' || !Array.isArray(page.frames) ||
        page.frames.length !== Math.min(50,generation-first+1) ||
        (prefix && page.prefix !== prefix)) return false;
    for (const frame of page.frames) {
      if (frame.generation !== first++ || frame.summary?.alias !== alias) return false;
    }
    if (first > generation) return page.cursor === null && same(page.frames.at(-1).summary,live.frame.summary);
    if (!validRef(page.cursor) || !validRef(page.prefix)) return false;
    cursor = page.cursor;
    prefix = page.prefix;
  }
  return false;
}

function receipt(root,runId) {
  return scopedFile(root,'.factory/runs/'+runId+'/monitor-receipt.json');
}

function previousReceipt(root, runId, identity, cut) {
  try {
    const file = receipt(root,runId);
    if (!file?.stat || file.stat.size > 1024n) return 0;
    const data=JSON.parse(fs.readFileSync(file.absolute,'utf8'));
    if (data.identity===identity && Number.isSafeInteger(data.generation) && data.generation>0 &&
        cut.frames[data.generation-1]?.value.integrity===data.integrity) return data.generation;
  } catch { /* Sem recibo verificável, reler a sequência inteira. */ }
  return 0;
}

function saveReceipt(root, runId, identity, cut) {
  const {version:generation,value:{integrity}}=cut.snapshot;
  const file=receipt(root,runId).absolute;
  const temp=file+'.'+randomUUID();
  fs.writeFileSync(temp,JSON.stringify({identity,generation,integrity,at:new Date().toISOString()}),
    {flag:'wx',mode:0o600});
  try { fs.renameSync(temp,file); }
  finally { fs.rmSync(temp,{force:true}); }
}

// Nenhuma escrita no produto ou no histórico da demanda. A geração do
// checkpoint é a obrigação durável, mesmo se o processo morrer antes daqui.
export async function syncMonitor(root, runId, cut, presence, persist = true) {
  const pending = reason => ({status:'pending', generation:null, reason});
  if (!presence?.workspaceId || !presence.monitor) return pending('VISIBILITY_LOST');
  try {
    const reference = reader.monitorReference(root,runId,cut);
    if (!validRef(reference)) return pending('EDITION_UNKNOWN');
    const {workspaceId}=presence;
    const generation=cut.snapshot.version;
    const check = async (rpc,host) => {
      const identity=digest([host,workspaceId,reference]);
      const previous=previousReceipt(root,runId,identity,cut);
      return await verify(rpc,workspaceId,reference,generation,previous) ? identity : null;
    };
    const identity = presence.rpc ? await check(presence.rpc,'test') :
      await (await import('../adapters/paseo.mjs')).withMonitorRpc(check);
    if (!identity || !reader.confirmMonitorRun(root,runId,cut)) return pending('MONITOR_STALE');
    if (persist) saveReceipt(root,runId,identity,cut);
    return {status:'confirmed',generation};
  } catch { return pending('MONITOR_UNAVAILABLE'); }
}

export async function synchronize(root, runId, opts={}) {
  const {requireRegistration}=await import('./registration.mjs');
  const cut=requireRegistration(root,runId,root);
  const generation=cut.snapshot.version;
  const monitor = async () => syncMonitor(root,runId,cut,opts.presence ??
    await (await import('../adapters/paseo.mjs')).monitorPresence(root));
  const progress = async () => (await import('./progress-sync.mjs')).syncProgress(root,runId,opts);
  const pending = () => ({status:'pending',generation:null});
  const [m,p]=await Promise.all([monitor().catch(pending),progress().catch(pending)]);
  const complete=[m,p].every(c=>c?.status==='confirmed' && c.generation===generation) &&
    reader.confirmMonitorRun(root,runId,cut);
  return {generation,monitor:m,progress:p,complete,...(!complete && {
    checkedAt:new Date().toISOString(),recovery:'track sync'
  })};
}

// Usado por comandos que já confirmaram a mudança. Inspeções puras não
// publicam e ensaios não consultam o painel pessoal da sessão.
export async function publishRun(run, binding, options={}) {
  try {
    const snapshot=run.read();
    const {routing}=snapshot.value ?? {};
    if (routing?.kind!=='real' || routing.rule!==2) return;
    return await synchronize(run.projectRoot,run.runId,{binding,...options});
  } catch {
    return {complete:false,reason:'REGISTRATION_CHANGED'};
  }
}
