#!/usr/bin/env node
import {readFileSync,realpathSync} from 'node:fs';
import {factoryCommand, factoryOperation, collectDiagnostic, retroOperation} from '../core/factory-cli.mjs';
import {progressBlock, progressObserver, takeProgress} from '../core/factory-run.mjs';
import {loadAdapter} from '../adapters/registry.mjs';
import {readBeginPlan} from '../core/routing-schema.mjs';
import {isRouted} from '../core/routing-config.mjs';
import {routingError,routingErrorCode} from '../core/routing-authority.mjs';
import {routingActions} from '../core/routing-policy.mjs';
import {publicRoutingError,routedLocalActions,routedPublicAction,routingOperation} from '../core/routing-operation.mjs';
import {publishRun} from '../core/monitor-sync.mjs';
import {openRun,inventory} from '../core/store.mjs';
import {importProgress} from '../core/legacy.mjs';
import {prepare} from '../core/planning.mjs';
import {begin,answer,requestChange,acceptChange} from '../core/slice.mjs';
import {reconcile} from '../core/dispatch.mjs';
import {integrate,requestReview,requestValidation,promote,status} from '../core/wave.mjs';
import {balance,summary} from '../core/summary.mjs';

const progress=takeProgress();
const [command,directory,runId,arg,...extra]=process.argv.slice(2);
const json=file=>JSON.parse(readFileSync(file,'utf8'));
let publicErrors=routedPublicAction(command);
const mutations=new Set(['begin','answer','request','accept','collect','review','validate','promote','retry-absent']);
let operation;
if (command!=='memory') delete process.env.FABRICA_MEMORY_CONFIRMATION;

// begin has its own stderr protocol. Never forward filesystem details for a bound plan.
const openingErrors=new Set([
  'IMPACT_STALE','IMPACT_INVALID','IMPACT_LIMIT','ROUTING_PLAN_INVALID','SLICE_GRAPH_INVALID',
  'CONFIG_INVALID','CONFIG_LIMIT_INSUFFICIENT','CONFIG_REQUIRED','CONFIG_SIZE_UNCOVERED','CONFIG_UNREADABLE',
  'ROUTING_CHECKPOINT_INVALID','ROUTING_COST_BASIS','ROUTING_DEFAULTS_INVALID','ROUTING_EXACT_UNSATISFIED',
  'ROUTING_IDENTITY_UNVERIFIED','ROUTING_POLICY_EMPTY','ROUTING_PROJECT_INVALID','ROUTING_REFERENCE_INVALID',
  'ROUTING_RESERVATION_CONFLICT','RECOVERY_REQUIRED'
]);

async function main() {
  if (command==='balance') {
    try {
      if (!directory || runId !== undefined || /^[\\/]{2}/.test(directory)) throw Error();
      return balance(json(directory));
    } catch {
      throw Error('Não foi possível gerar o balanço.');
    }
  }
  if (!directory || !runId) throw Error('Uso: factory <ação> <pasta> <runId> [argumentos]');
  const plan=command==='begin' ? readBeginPlan(arg,runId,directory) : null;
  if (plan && Object.hasOwn(plan,'impact')) {
    if (plan.routing?.version!==2) throw Error('ROUTING_PLAN_INVALID');
    publicErrors='mapped-begin';
  }
  const root=realpathSync(directory);
  // Check the routed inputs before touching the run directory.
  let opened;
  const open=()=>opened ??= openRun(root,runId);
  if (mutations.has(command) && command!=='begin') operation={open,version:0};
  const run=command==='begin' && isRouted(plan) ? {
    read: () => open().read(),
    save: (value,version) => open().save(value,version),
    onOpened: saved => { operation={open,version:0,opening:saved.value.integrity}; },
  } : open();
  if (command==='import') return importProgress(run,root,runId,json(arg));
  if (command==='begin') {
    if (plan.runId!==runId) throw Error('Run id mismatch');
    if (plan.routing?.version===2 && extra.length) throw Error('ROUTING_PLAN_INVALID');
    const opening=begin(run,root,plan);
    if (opening.ignored) console.error('PROJECT_V3_ONLY '+opening.ignored.join(', '));
    const {alignment,routing}=opening.value;
    if ([3,4].includes(routing?.version) && routing.rule===2 && progress?.version===2)
      await progressObserver(open(),progress,{opening})?.publish();
    return [3,4].includes(routing?.version) ? {version:2,runId,alignment,policyDigest:routing.digest} : alignment;
  }
  const snapshot=run.read();
  if (operation) operation.version=snapshot.version;
  const {value}=snapshot;
  if (value?.root!==root || value.runId!==runId) throw Error('Unknown run or root changed');
  if (value.kind==='legacy-handoff') {
    publicErrors=false;
    if (!['status','summary'].includes(command)) throw Error('Imported history requires reconciliation');
    return {...value,current:{status:value.revision===inventory(root).digest?'HANDOFF':'STALE'}};
  }
  const routed=isRouted(value);
  if ([3,4].includes(value.routing?.version)) {
    publicErrors='factory';
    const result=await factoryOperation(run,command,arg===undefined?[]:[arg,...extra],snapshot,progress,operation);
    if (command==='collect' && result.error) {
      const diagnostic=collectDiagnostic(result);
      if (diagnostic) console.error(diagnostic);
      process.exitCode=1;
    }
    return result;
  }
  publicErrors=routed && command!=='status';
  if (publicErrors && !routedLocalActions.includes(command)) {
    if (!routedPublicAction(command)) throw routingError('ROUTING_REQUEST_INVALID');
    const result=await routingOperation(run,snapshot,command,arg===undefined ? [] : [arg,...extra]);
    if (result.diagnostic) console.error(result.diagnostic);
    process.exitCode=result.exitCode;
    return result.body;
  }
  if (command==='retro') {
    const {decision,followUp}=await retroOperation(run,json(arg));
    if (!publicErrors) return followUp ? {...decision,followUp} : decision;
    return {version:1,operation:command,status:'ok',...(followUp && {followUp})};
  }
  const result=await localOrLegacy(run,value);
  return publicErrors ? {version:1,operation:command,status:'ok'} : result;
}

async function localOrLegacy(run,value) {
  switch (command) {
    case 'answer': return answer(run,json(arg));
    case 'prepare': return prepare(run,await loadAdapter(value),arg);
    case 'request': return requestChange(run,await loadAdapter(value),arg,extra[0]);
    case 'collect': {
      const job=value.jobs.find(job=>job.assignmentId===arg);
      if (!job) throw Error('Unknown assignment');
      if (['completed','failed','absent'].includes(job.state)) return job;
      return reconcile(run,await loadAdapter(value,job.cwd),arg);
    }
    case 'accept': return acceptChange(run,arg,{reason:extra[0],reviewer:extra[1] ?? null});
    case 'integrate': return integrate(run);
    case 'review': {
      const adapter=await loadAdapter(value);
      if (extra[0]==='--retry') return requestReview(run,adapter,arg,undefined,extra[1] ?? '');
      return arg && arg!=='both' ? requestReview(run,adapter,arg,extra[0]) :
      Promise.all(['technical','requirements'].map(axis=>requestReview(run,adapter,axis,extra[0])));
    }
    case 'validate': return requestValidation(run,await loadAdapter(value),arg);
    case 'promote': return promote(run);
    case 'summary': return {...summary(value),current:status(run)};
    case 'status': return {...value,current:status(run)};
    default: throw Error('Unknown action');
  }
}
// Retrospective recommendations: one JSON line, exit 1 when blocked (contract §18).
async function retroIssues(argv) {
  const {parseRetroIssuesArgs,prepareRetroIssues,retroIssuesStatus,publishRetroIssue}=await import('../core/retro-issues.mjs');
  const parsed=parseRetroIssuesArgs(argv);
  if (!parsed.ok) return {version:1,operation:parsed.operation,status:'blocked',items:[],error:parsed.code};
  const {operation,target,runId,proposal}=parsed;
  if (operation==='publish') return publishRetroIssue({root:target,runId,proposal});
  return (operation==='prepare' ? prepareRetroIssues : retroIssuesStatus)({root:target,runId});
}

async function observed(result, dir, id, options) {
  if (!dir || !id) return result;
  let tracking;
  try { tracking=await publishRun(openRun(realpathSync(dir),id),progress,options); }
  catch { tracking={complete:false,reason:'REGISTRATION_CHANGED'}; }
  if (tracking) {
    result.tracking=tracking;
    if (!tracking.complete && result.warnings && !result.warnings.includes('TRACKING_PENDING'))
      result.warnings.push('TRACKING_PENDING');
  }
  return result;
}

try {
  // Com etapa, papel e situação, o primeiro argumento é sempre a chave do evento.
  const trackEvent=command==='track' && extra.length===3;
  if (command==='production' || (command==='track' && arg==='sync' && !trackEvent)) {
    const {track}=await import('../core/registration.mjs');
    const check=await track(directory,runId,['check']);
    const produce=command==='production';
    if (check.error && (produce || check.error!=='WORKSPACE_UNAVAILABLE')) {
      console.log(JSON.stringify(check));
      process.exitCode=1;
    } else {
      const out={version:1,action:produce?'production':'track sync',status:'ok',warnings:[],error:null};
      try {
        if (produce) {
          if (!arg || extra.length) throw Error('PRODUCTION_INVALID');
          const {appendProduction}=await import('../core/production.mjs');
          out.result=await appendProduction(realpathSync(directory),runId,json(arg));
        } else if (extra.length>1) throw Error('TRACK_INVALID');
        const options=extra.length ? {artifacts:json(extra[0])} : {};
        if (extra.length && !Array.isArray(options.artifacts)) throw Error('TRACK_INVALID');
        await observed(out,directory,runId,options);
        if (!out.tracking?.complete) {
          out.status='pending';
          if (!produce) process.exitCode=2;
        }
      } catch (err) {
        out.status='blocked';
        out.error=['NATIVE_EXECUTION','EVENT_CONFLICT','RUN_CLOSED','REGISTRATION_CHANGED'].includes(err.message)
          ? err.message : produce?'PRODUCTION_INVALID':'TRACK_INVALID';
        process.exitCode=1;
      }
      console.log(JSON.stringify(out));
    }
  } else if (command==='track') {
    const { track } = await import('../core/registration.mjs');
    const result = await track(directory,runId,process.argv.slice(5));
    if (!result.error && (trackEvent || arg==='link')) await observed(result,directory,runId);
    console.log(JSON.stringify(result));
    process.exitCode = result.error ? 1 : 0;
  } else if (['impact','memory','config','wave','run','resume','report'].includes(command)) {
    const result=await factoryCommand(process.argv.slice(2),progress);
    if (['run','resume'].includes(command) && result.result?.runId)
      await observed(result,directory,result.result.runId,{block:progressBlock(result.result)});
    if (command==='wave' && ['next','resume'].includes(directory) && result.result)
      await observed(result,runId,arg,{block:progressBlock(result.result)});
    console.log(JSON.stringify(result));
    process.exitCode=['run','resume'].includes(command) && result.result?.status==='interrupted' ? 130 : result.error ? 1 : 0;
  } else if (command==='retro-issues') {
    let result;
    try { result=await retroIssues(process.argv.slice(3)); }
    catch { result={version:1,operation:null,status:'blocked',items:[],error:'RETRO_REQUEST_INVALID'}; }
    console.log(JSON.stringify(result));
    process.exitCode=result.status==='blocked' ? 1 : 0;
  } else if (command==='routing') {
    let result;
    try {
      const {routingDiagnostic}=await import('../core/routing-diagnostics.mjs');
      result=await routingDiagnostic(process.argv.slice(3));
    } catch {
      result={
        version:1,action:routingActions.includes(directory) ? directory : null,status:'blocked',
        decision:null,queries:{providers:0,models:0},error:'ROUTING_DIAGNOSTIC_FAILED',
      };
    }
    console.log(JSON.stringify(result));
    process.exitCode=result.error ? 1 : 0;
  } else if (command==='--version' && process.argv.length===3)
    console.log(json(new URL('../package.json',import.meta.url)).version);
  else {
    const result=await main();
    if (mutations.has(command) && result && typeof result==='object') await observed(result,directory,runId);
    console.log(JSON.stringify(result,null,2));
  }
}
catch(error) {
  // Preservar o erro original. Depois da liberação, recuperar também uma
  // intenção ou confirmação inconclusiva gravada antes da exceção.
  // A recusa já tentou os dois canais, inclusive quando não gerou checkpoint.
  if (operation?.refusalTracking) {
    console.log(JSON.stringify({status:'blocked',tracking:operation.refusalTracking}));
  } else if (operation) {
    try {
      const saved=operation.open().read();
      if (saved.version>operation.version && (!operation.opening || saved.value?.integrity===operation.opening) &&
          saved.value?.routing?.kind==='real' && saved.value.routing.rule===2) {
        const out=await observed({status:'blocked'},directory,runId);
        if (out.tracking) console.log(JSON.stringify(out));
      }
    } catch { /* O erro da operação continua sendo o diagnóstico principal. */ }
  }
  const code=routingErrorCode(error);
  const integration=publicErrors==='factory' && (code==='INTEGRATION_CONFLICT' ||
    code==='RECOVERY_REQUIRED' || command==='promote' && code==='PROPOSAL_INVALID');
  if (publicErrors==='mapped-begin')
    console.error(openingErrors.has(error.message) || /^PROJECT_[A-Z_]+$/.test(error.message)?error.message:'ROUTING_PLAN_INVALID');
  else console.error(integration ? code : publicErrors ? publicRoutingError(error) : error.message);
  process.exitCode=1;
}
