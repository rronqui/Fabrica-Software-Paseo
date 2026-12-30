import fs from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { align } from './alignment.mjs';
import { verifyImpact } from './impact-coverage.mjs';
import { validateSpecialties } from './dispatch.mjs';
import { openExclusive } from './factory-journal.mjs';
import { documentation } from './planning.mjs';
import { reviewRoundConfig } from './slice.mjs';
import { inventory, checkNewSliceBase, checkSlicePaths, preserveSliceBase, isPortableRunId, listRunIds, monitorStamp, openRun } from './store.mjs';
import { monitorReference, readMonitorRun } from './monitor-reader.mjs';
import { outstandingStages, productionView } from './production.mjs';
import { validateReplacement } from './factory-state.mjs';
import { fields, id, list, restrictions, selector, topFields, topOptional, parseRoutingJson } from './routing-schema.mjs';
import { normalizer, materialize, verifyProjectInventory } from './routing-config.mjs';
import { assignments, chainFor, preferenceChain } from './routing-policy.mjs';
import { routingCandidates, rankCandidates, decideRouting } from './routing-decision.mjs';
import { active, initialRows, selectWave } from './factory-scheduler.mjs';
import { recommendCapacity, history } from './factory-optimization.mjs';
import { autonomyModes, decisions, digest, ensure, loadConfig, positive, text } from './factory-config.mjs';
import { resolveProjectConfig } from './project-config.mjs';
import { withOpeningLock } from './project-store.mjs';

function validatePlan(plan) {
  try {
    ensure(isDeepStrictEqual(plan,parseRoutingJson(Buffer.from(JSON.stringify(plan)))));
    fields(plan,{
      runId:v=>id(v)&&isPortableRunId(v),
      routing:r=>fields(r,{version:v=>v===2,dataClass:id},{
        restrictions, exact:selector, prefer:selector,
        kind:v=>v==='drill'||v==='real'&&r.dataClass!=='synthetic'
      }),
      demand:d=>fields(d,{goal:text,criteria:list(text),risk:v=>['low','high'].includes(v),delivery:v=>v==='local'},{
        requiresAnalysis:v=>typeof v==='boolean',questions:list(text,true),
        decisions
      }),
      ...(Object.hasOwn(plan,'slices') ? {slices:Array.isArray} : {tests:list(text),sources:list(text)})
    },{...topFields,...topOptional,adapter:v=>v==='paseo',documents:list(text),
      replaces:v=>validateReplacement(v,plan.runId),
      impact:v=>v!==null && typeof v==='object' && !Array.isArray(v),
      implementer:v=>['backend-developer','frontend-developer'].includes(v),specialties:list(id),
      reviewRound:positive,maxReviewRounds:positive,parentRunId:id,roundOverrideReason:text});
    validateSpecialties(plan);
    const alignment = align(plan.demand);
    return {alignment,documents:documentation(plan,alignment),...reviewRoundConfig(plan)};
  } catch { throw Error('ROUTING_PLAN_INVALID'); }
}

export function graphFor(root,plan,documents) {
  const graph = plan.slices ?? [{id:'slice',tests:plan.tests,sources:plan.sources,
    criteria:plan.demand.criteria.map((_,i)=>i+1),dependsOn:[],resources:[],reads:[]}];
  try {
    ensure(list(s=>fields(s,{id:v=>id(v)&&v!=='global',tests:list(text),sources:list(text),
      criteria:list(n=>positive(n)&&n<=plan.demand.criteria.length),
      dependsOn:list(id,true),resources:list(id,true),reads:list(text,true)}))(graph));
    const nodes = new Map(graph.map(s=>[s.id,s]));
    ensure(nodes.size===graph.length && new Set(graph.flatMap(s=>s.criteria)).size===plan.demand.criteria.length);
    const ancestors = new Map(), stack = new Set();
    function visit(key) {
      if (ancestors.has(key)) return ancestors.get(key);
      ensure(nodes.has(key)&&!stack.has(key));
      stack.add(key);
      const deps = new Set(nodes.get(key).dependsOn);
      for (const dep of nodes.get(key).dependsOn) for (const parent of visit(dep)) deps.add(parent);
      ancestors.set(key,deps);
      stack.delete(key);
      return deps;
    }
    const tests = graph.flatMap(s=>s.tests);
    const sources = [...new Set(graph.flatMap(s=>s.sources))];
    const names = [...tests,...sources,...documents];
    ensure(new Set(names).size===names.length && tests.every(f=>f.endsWith('.test.mjs')) &&
      !sources.some(f=>/\.(test|spec)\./i.test(f)));
    const all = [...names,...graph.flatMap(s=>s.reads)];
    ensure(!all.some(f=>/(^|\/)(\.factory|\.omp|node_modules)(\/|$)/i.test(f)));
    checkSlicePaths(root,all);
    for (const s of graph) visit(s.id);
    for (const a of graph) {
      const writes = new Set([...a.tests,...a.sources]);
      for (const b of graph) {
        if (a===b || ancestors.get(b.id).has(a.id)) continue;
        ensure(!b.reads.some(f=>writes.has(f)));
        if (!ancestors.get(a.id).has(b.id)) ensure(!b.sources.some(f=>writes.has(f)));
      }
    }
    return {graph,tests,sources};
  } catch { throw Error('SLICE_GRAPH_INVALID'); }
}

function policyFor(root,plan,registry,project,graph,initial,records,rule=2,example) {
  const {config,defaults,profiles} = registry;
  const {risk,route} = initial.alignment;
  const {dataClass,kind} = plan.routing;
  const profile = profiles[risk], fixed = profile.fixed;
  const normalize = normalizer(config);
  ensure(!Object.keys(fixed).length || !plan.routing.prefer,'ROUTING_PLAN_INVALID');
  const top = normalize.restrictions(Object.fromEntries(Object.keys({...topFields,...topOptional})
    .filter(k=>Object.hasOwn(plan,k)).map(k=>[k,plan[k]])));
  const demand = normalize.restrictions(plan.routing.restrictions) ?? {};
  const origin = normalize.restrictions(project?.restrictions);
  const personal = normalize.restrictions(config.restrictions);
  const sliceCount = example?.slices ?? graph.length;
  const minimum = sliceCount*2+(route==='full'?6:3);
  const tier = example?.structural ? {limit:Number.MAX_SAFE_INTEGER} : config.sizing.tiers.find(t=>t.upTo>=sliceCount);
  const budgetError=code=>Object.assign(Error(code),{budget:{sliceCount,minimum}});
  if (!tier) throw budgetError('CONFIG_SIZE_UNCOVERED');
  const limits = [top,demand,personal,profile.restrictions,origin].filter(Boolean);
  const limit = Math.min(tier.limit,...limits.map(l=>l.limit??Infinity));
  if (!example?.structural && limit<minimum) throw Object.assign(budgetError('CONFIG_LIMIT_INSUFFICIENT'),{limit});
  const origins = {demand:{top:{...top,limit},restrictions:demand},personalGlobal:{restrictions:personal},
    profile:{restrictions:profile.restrictions},...(project&&{projectRestrictions:{hash:project.hash,restrictions:origin}})};
  const exact = normalize.selector(plan.routing.exact);
  const {floors,qualityClasses} = defaults;
  const universe = config.targets.filter(t=>t.allowedData.includes(dataClass))
    .map(t=>({...t,allowedData:[dataClass]}));
  const policy = {floors,qualityClasses,...materialize(universe,origins,exact),...(exact&&{exact})};
  const selectors = Object.keys(fixed).length ? [] : [plan.routing.prefer,config.projects?.[fs.realpathSync.native(root)]?.prefer,
    config.prefer,defaults.prefer].map(normalize.selector);
  const {preferences} = preferenceChain(policy.targets,selectors);
  const {parallelism} = config;
  const {workspace} = parallelism;
  const ceiling = policy.effective.capacity;
  const optimization = recommendCapacity({records,root,risk,workspace,rule,mode:config.optimization.mode,
    base:parallelism.default,ceiling});
  const version = registry.patch?.localTargets?.length ? 4 : 3;
  const body = {version,rule,...(rule===2 && {autonomy:config.autonomy??'manual'}),root,plan,route,risk,dataClass,...(kind&&{kind}),graph,parallelism,
    ...(initial.replacedTip && {replacedTip:initial.replacedTip}),
    policy,origins,tier,minimum,limit,ceiling,fixed,preferences,assignmentPreferences:profile.preferences,optimization,
    ...(registry.projectRevision && {projectRevision:registry.projectRevision})};
  const eligibility = [];
  const authorities = new Set();
  for (const assignment of Object.keys(assignments)) {
    if (route==='short' && ['draft','requirements','architecture'].includes(assignment)) continue;
    for (const slice of ['RED','GREEN'].includes(assignment)?graph:[{id:'global'}]) {
      const {candidates,error} = routingCandidates({snapshot:body,risk,request:{assignment,dataClass},
        scope:{...slice,documents:initial.documents}});
      ensure(!error && candidates.length,exact||fixed[assignment]?'ROUTING_EXACT_UNSATISFIED':'ROUTING_POLICY_EMPTY');
      candidates.forEach(t=>authorities.add(t.authority));
      eligibility.push({assignment,sliceId:slice.id,targets:candidates.map(t=>t.id)});
    }
  }
  ensure(authorities.size===1,'ROUTING_POLICY_EMPTY');
  body.eligibility = eligibility;
  return {...body,digest:digest(body)};
}

// A referência identifica a abertura. Fixar também a publicação exata do
// encerramento, sem copiar tarefas, provas ou aceites para a nova edição.
function replacementTip(root,plan,graph) {
  const {runId,reference,generation}=plan.replaces;
  try {
    const stamp=monitorStamp(root,runId);
    ensure(stamp?.generation===generation);
    const cut=readMonitorRun(root,runId);
    const {value:s,version}=cut.snapshot;
    const closed=s.coordination?.stage==='closure' && s.coordination.status==='passed' &&
      !s.jobs.length && !s.waves.length;
    ensure(cut.coverage==='full' && version===generation && (s.finished || closed) &&
      !s.pending.length && !s.jobs.some(active) && s.routing.kind===plan.routing.kind &&
      s.routing.dataClass===plan.routing.dataClass && !isDeepStrictEqual(s.routing.graph,graph));
    // O encerramento administrativo não resolve falhas ou trabalho manual pendente.
    ensure(!outstandingStages(cut.frames,version).length);
    if (s.production) {
      const {tasks}=productionView(s.production,version);
      for (const task of tasks.values()) ensure(!['blocked','reserved','running'].includes(task.state));
    }
    ensure(monitorReference(root,runId,cut)===reference && monitorStamp(root,runId)?.tip===stamp.tip);
    return stamp.tip;
  } catch { throw Error('ROUTING_PLAN_INVALID'); }
}

function resolvePlan(root,plan,provided) {
  const initial = validatePlan(plan);
  const stat = fs.lstatSync(root,{bigint:true});
  ensure(stat.isDirectory() && fs.realpathSync(root)===root,'ROUTING_IDENTITY_UNVERIFIED');
  verifyImpact(root,plan);
  const registry = provided ?? resolveProjectConfig(root,loadConfig(root));
  const project = registry.project;
  const {graph,tests,sources} = graphFor(root,plan,initial.documents);
  const basis = plan.replaces ? {...initial,replacedTip:replacementTip(root,plan,graph)} : initial;
  const routing = policyFor(root,plan,registry,project,graph,basis,history(root,registry.config.optimization.mode));
  const after = fs.lstatSync(root,{bigint:true});
  ensure(stat.dev===after.dev && stat.ino===after.ino,'ROUTING_IDENTITY_UNVERIFIED');
  return {...initial,tests,sources,routing,root,runId:plan.runId,rootId:[String(stat.dev),String(stat.ino)]};
}

export function preview(root,plan,registry,forecast=false) {
  const {routing:r} = resolvePlan(root,plan,registry);
  const result=previewResult(r);
  if(forecast) result.eligibility=r.eligibility.map(row=>({...row,...hypothesis(r,row,registry?.runtime)}));
  return result;
}

function hypothesis(r,{assignment,targets},runtime) {
  const {selectors,origins}=chainFor(r,assignment);
  const options=r.policy.targets.filter(t=>targets.includes(t.id));
  const {candidates,preferences}=preferenceChain(options,selectors,origins);
  const {selected,reason}=rankCandidates(candidates,r.risk==='high'?'quality':assignments[assignment].rank);
  const preferred=r.fixed[assignment]??(preferences.some(p=>p.outcome==='applied')?candidates[0].id:null);
  if(runtime) {
    if(runtime.authority && options.some(t=>t.authority!==runtime.authority)) {
      return {preferred,selected:null,reason:'CATALOG_AUTHORITY',alternatives:[],
        blockers:targets.map(id=>id+' · CATALOG_AUTHORITY')};
    }
    // A captura chega separada do formulário e nunca entra no estado congelado.
    const decision=decideRouting({snapshot:r,request:{assignment,dataClass:r.dataClass},risk:r.risk,
      scope:{tests:['test'],sources:['source'],documents:['document']},catalog:runtime});
    const choices=decision.considered.filter(row=>targets.includes(row.id));
    const alternatives=choices.filter(row=>['RANKED_LOWER','PREFERENCE_FILTERED'].includes(row.reason));
    const blocked=choices.filter(row=>!['SELECTED','RANKED_LOWER','PREFERENCE_FILTERED'].includes(row.reason));
    const target=options.find(t=>t.id===decision.selected);
    const preferredOrigin=decision.preferences.find(p=>p.outcome==='applied')?.origin;
    return {preferred,selected:decision.selected,
      reason:decision.error??(r.fixed[assignment]?'FIXED':preferredOrigin??decision.reason),
      blockers:blocked.map(row=>row.id+' · '+row.reason), alternatives:alternatives.map(row=>row.id),
      ...(target?.cost&&{cost:target.cost})};
  }
  return {preferred,selected,reason:r.fixed[assignment]?'FIXED':preferred?'PREFERENCE':reason,
    alternatives:targets.filter(id=>id!==selected)};
}

function previewResult(r) {
  const {mode,sampleCount,recommended,reason,initialCapacity} = r.optimization;
  return {runId:r.plan.runId,autonomy:r.autonomy,route:r.route,risk:r.risk,workspace:r.parallelism.workspace,sliceCount:r.graph.length,
    minimum:r.minimum,limit:r.limit,theoreticalMaximum:3*r.minimum,margin:r.limit-r.minimum,ceiling:r.ceiling,
    initialCapacity,firstWave:selectWave(r.graph,initialRows(r.graph),initialCapacity).ids,eligibility:r.eligibility,
    optimization:{mode,sampleCount,recommended,reason},policyDigest:r.digest};
}

// Sem plano, uma única fatia representa o escopo de RED/GREEN. O tamanho
// informado seleciona a faixa, sem inventar dependências ou uma primeira onda.
export function projectExample(root,registry,{risk,route,slices,dataClass},records,structural=false) {
  const graph = [{id:'slice',tests:['test'],sources:['source'],dependsOn:[],resources:[]}];
  const initial = {alignment:{route,risk},documents:['document']};
  const r = policyFor(root,{routing:{dataClass}},registry,registry.project,graph,initial,records,2,{slices,structural});
  const {runId,firstWave,policyDigest,...result} = previewResult(r);
  const eligibility = r.eligibility.map(({assignment,targets})=>{
    const choice=hypothesis(r,{assignment,targets},structural?undefined:registry.runtime);
    return {assignment,targets,...(structural?{preferred:choice.preferred}:choice)};
  });
  if (structural) {
    const {ceiling,initialCapacity,optimization}=result;
    return {dataClass,ceiling,initialCapacity,optimization,eligibility};
  }
  return {...result,sliceCount:slices,dataClass,eligibility,hypothetical:true};
}

export function beginFactory(run,root,plan) {
  ensure(!run.read().version,'ROUTING_RESERVATION_CONFLICT');
  if ('projectRoot' in run || 'runId' in run)
    ensure(run.projectRoot===root && run.runId===plan.runId,'ROUTING_IDENTITY_UNVERIFIED');
  // Validar antes de tomar uma trava abandonada e congelar a política sob exclusão.
  resolvePlan(root,plan);
  return openExclusive(root,plan.runId,(confirm,lockedRun)=>withOpeningLock(root,()=>
    captureBase(lockedRun,resolvePlan(root,plan),confirm,run.onOpened)));
}

function captureBase(run,state,confirm,onOpened) {
  const {root,routing:{plan}}=state;
  ensure(run.projectRoot===root && run.runId===plan.runId,'ROUTING_IDENTITY_UNVERIFIED');
  const {routing:r,tests,sources,documents} = state;
  // A trava de abertura já serializa todas as edições desta raiz.
  if (plan.replaces) for (const id of listRunIds(root)) {
    if (id===plan.replaces.runId) continue;
    const prior=openRun(root,id).read().value?.routing?.plan?.replaces;
    ensure(prior?.reference!==plan.replaces.reference,'ROUTING_RESERVATION_CONFLICT');
  }
  checkNewSliceBase(root,plan.runId,[...tests,...sources,...documents]);
  const baseline = inventory(root);
  verifyImpact(root,plan,baseline);
  verifyProjectInventory(r,baseline);
  Object.assign(state,{baseline,current:baseline,limit:r.limit,capacity:r.ceiling,
    jobs:[],waves:[],journal:[],trees:[],pending:[],slices:initialRows(r.graph),progress:[],
    scheduler:{capacity:r.optimization.initialCapacity,ceiling:r.ceiling,parallelism:r.parallelism,streak:0},
    phase:r.route==='full'?'preparation':'implementation'});
  confirm();
  const opened = run.save(state,0,{beforePublish(staging) {
    if (plan.replaces)
      ensure(monitorStamp(root,plan.replaces.runId)?.tip===r.replacedTip,'ROUTING_IDENTITY_UNVERIFIED');
    confirm(staging);
  }});
  onOpened?.(opened);
  preserveSliceBase(opened.value);
  return opened;
}

// Planning preferences, tiers and learning are frozen. Re-evaluate only authorization.
export function livePolicy(state,provided) {
  const {root,routing:r} = state;
  try {
    const registry = provided ?? resolveProjectConfig(root,loadConfig(root));
    const project = registry.project;
    ensure(project?.hash===r.origins.projectRestrictions?.hash,'ROUTING_PROJECT_INVALID');
    const config = {...registry.config,sizing:{tiers:[r.tier]}};
    const plan = structuredClone(r.plan);
    // Preferências ficaram congeladas. A remoção de um alias preferencial
    // não revoga um destino que continua elegível.
    delete plan.routing.prefer;
    const current = policyFor(root,plan,{...registry,config},project,r.graph,state,[],r.rule);
    ensure(current.limit>=r.limit,'limit');
    ensure(current.ceiling>=r.ceiling,'capacity');
    ensure(current.parallelism.workspace===r.parallelism.workspace,'workspace');
    ensure(current.policy.effective.maxQualityClass>=r.policy.effective.maxQualityClass,'maxQualityClass');
    ensure(current.policy.effective.minQualityClass<=r.policy.effective.minQualityClass,'minQualityClass');
    ensure((current.policy.effective.maxCost??Infinity)>=(r.policy.effective.maxCost??Infinity),'maxCost');
    for (const t of r.policy.targets) ensure(isDeepStrictEqual(t,current.policy.targets.find(v=>v.id===t.id)),'targets');
    r.eligibility.forEach((e,i)=>ensure(e.targets.every(id=>current.eligibility[i].targets.includes(id)),e.assignment));
    if (r.rule===1) return 'manual';
    ensure(r.rule===2 && autonomyModes.includes(r.autonomy));
    return autonomyModes[Math.min(autonomyModes.indexOf(r.autonomy),autonomyModes.indexOf(current.autonomy))];
  } catch (error) { throw Object.assign(Error('ROUTING_LIVE_VETO'),{reason:error.message}); }
}
