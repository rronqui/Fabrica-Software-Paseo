import fs from 'node:fs';
import path from 'node:path';
import { autonomyModes, digest, ensure, loadConfig, positive, validateConfig } from './factory-config.mjs';
import { livePolicy, preview, projectExample } from './factory-plan.mjs';
import { openingStatus } from './factory-journal.mjs';
import { history } from './factory-optimization.mjs';
import { worktreeSupported } from './factory-worktree.mjs';
import { loadProject, materialize, normalizer, readSource } from './routing-config.mjs';
import { fields, id, parseRoutingJson, restrictionRules, restrictions, selector } from './routing-schema.mjs';
import { assignments } from './routing-policy.mjs';
import { isPortableRunId, listRunIds, openRun, readMovedDelivery } from './store.mjs';
import { reportView } from './factory-wave.mjs';
import { openingStamp, readProject } from './project-store.mjs';

const risks = ['low', 'high'];
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const optional = valid => v => v === null || valid(v);
const keys = (names,rule) => Object.fromEntries(names.map(name => [name,rule]));
const assignmentMap = optional(v => fields(v,{},keys(Object.keys(assignments),optional(id))));
const profileFields = {
  strategy: v => ['fixed','balanced'].includes(v),
  restrictions: v => fields(v,{},Object.fromEntries(Object.entries(restrictionRules)
    .map(([k,fn]) => [k,k==='allowedTargets' ? fn : optional(fn)]))),
  preferByAssignment: assignmentMap, fixedByAssignment: assignmentMap, defaultTarget: optional(id),
};

function validatePatch(patch) {
  fields(patch,{},{
    prefer: optional(selector), restrictions,
    aliases: map => object(map) && Object.entries(map).every(([name,target]) => id(name) && id(target)),
    profiles: v => fields(v,{},keys(risks,p=>fields(p,{},profileFields))),
    parallelism: v => fields(v,{},{
      workspace: w => ['shared','worktree'].includes(w),
      mode: m => ['adaptive','static'].includes(m), default: positive,
      increaseAfter: optional(positive), decreaseFactor: optional(f=>Number.isFinite(f) && f>0 && f<1),
    }),
    sizing: v => fields(v,{tiers:Array.isArray}),
    optimization: v => fields(v,{mode:m=>['off','observe','auto'].includes(m)}),
    autonomy: v => autonomyModes.includes(v),
  });
}

// Nulo remove um campo opcional. Ausência continua acompanhando a origem.
function overlay(base,patch) {
  const result = {...base};
  for (const [key,value] of Object.entries(patch ?? {})) {
    if (value===null) delete result[key];
    else result[key] = object(value) ? overlay(base?.[key],value) : value;
  }
  return result;
}

function intersect(base,local,strict=false) {
  const result = {...base};
  for (const [key,value] of Object.entries(local ?? {})) {
    const bound = base?.[key];
    if (bound===undefined) result[key] = value;
    else if (Array.isArray(value)) {
      result[key] = value.filter(item=>bound.includes(item));
      ensure(result[key].length,'ROUTING_POLICY_EMPTY');
      ensure(!strict || result[key].length===value.length,'PROJECT_RESTRICTION_DENIED');
    } else {
      result[key] = key==='minQualityClass' ? Math.max(bound,value) : Math.min(bound,value);
      ensure(!strict || result[key]===value,'PROJECT_RESTRICTION_DENIED');
    }
  }
  return result;
}

function expandedFields(base,proposed) {
  return Object.keys(base).filter(key=>{
    const a=base[key], b=proposed[key];
    return b===undefined || (Array.isArray(a) ? b.some(item=>!a.includes(item)) :
      key==='minQualityClass' ? b<a : b>a);
  });
}

function resolveProfile(risk,registry,patch,normalize,context) {
  const base=registry.config.profiles[risk];
  const result=overlay(structuredClone(base),patch);
  const previous=registry.profiles[risk].restrictions;
  const requested=normalize.restrictions(result.restrictions);
  const more=expandedFields(previous,requested);
  if (base.strategy==='fixed' && (result.strategy!=='fixed' || Object.keys(assignments).some(key=>{
    const target=result.fixedByAssignment?.[key]??result.defaultTarget;
    return target && normalize.selector({target}).target!==registry.profiles[risk].fixed[key];
  }))) more.push('strategy');
  for (const key of more) context.expansions.push('profiles.'+risk+'.'+(key==='strategy'?key:'restrictions.'+key));
  if (context.suspend && more.length) {
    result.restrictions=intersect(previous,requested);
    if (base.strategy==='fixed') {
      ensure(result.strategy==='balanced' || !more.includes('strategy'),'PROJECT_REVIEW_REQUIRED');
      Object.assign(result,{strategy:'fixed',defaultTarget:base.defaultTarget,fixedByAssignment:base.fixedByAssignment});
      delete result.preferByAssignment;
    }
    context.warnings.push('PROJECT_REVIEW_REQUIRED');
  }
  const unused=result.strategy==='fixed' ? ['preferByAssignment'] : ['defaultTarget','fixedByAssignment'];
  for (const key of unused) {
    ensure(context.suspend || patch?.[key]==null,'CONFIG_INVALID');
    delete result[key];
  }
  if (result.strategy==='balanced' && !context.strict) {
    for (const [key,target] of Object.entries(result.preferByAssignment ?? {})) {
      try { normalize.selector({target}); }
      catch {
        delete result.preferByAssignment[key];
        context.warnings.push('PROJECT_PREFERENCE_UNAVAILABLE');
      }
    }
  }
  for (const key of ['preferByAssignment','fixedByAssignment','defaultTarget'])
    if (result[key]===undefined || (object(result[key]) && !Object.keys(result[key]).length)) delete result[key];
  return result;
}

export function revisionFor(doc,sourceDigest) {
  return digest([doc.version??1,doc.binding,doc.revision,doc.patch??null,doc.authorizationsDigest??null,sourceDigest]);
}

function compose(root,registry,patch,saved) {
  validatePatch(patch);
  const {config:base,defaults}=registry;
  const project=loadProject(root);
  const {projects,...personal}=base;
  const canonical=fs.realpathSync.native(root);
  const legacyPrefer=projects?.[canonical]?.prefer ?? null;
  const authorizationsDigest=digest({
    targets:base.targets,aliases:base.aliases??{},restrictions:base.restrictions,
    profiles:risks.map(risk=>[registry.profiles[risk].restrictions,registry.profiles[risk].fixed]),
    floors:defaults.floors,root:project?.hash??null,
  });
  const sourceDigest=digest({personal,legacyPrefer,defaults,root:project?.hash??null});
  const context={warnings:[],expansions:[],strict:!saved,suspend:!!saved && saved.authorizationsDigest!==authorizationsDigest};
  const {prefer,aliases,restrictions:local,profiles:overrides,...operational}=patch;
  const config=overlay({...personal,parallelism:{...base.parallelism}},operational);
  for (const alias of Object.keys(aliases??{}))
    ensure(!Object.hasOwn(base.aliases??{},alias) && !base.targets.some(t=>t.id===alias),'ROUTING_REFERENCE_INVALID');
  if (Object.keys(aliases??{}).length) config.aliases={...base.aliases,...aliases};
  const normalize=normalizer(config);
  config.restrictions=intersect(normalize.restrictions(base.restrictions),normalize.restrictions(local),context.strict);
  const rootRules=normalize.restrictions(project?.restrictions);
  if (context.strict && rootRules) intersect(rootRules,normalize.restrictions(local),true);
  const limits=intersect(config.restrictions,rootRules);
  if (context.strict && (local?.allowedTargets || risks.some(r=>overrides?.[r]?.restrictions?.allowedTargets))) {
    const granted=materialize(config.targets,{demand:{},personalGlobal:{restrictions:limits}}).effective.allowedTargets;
    for (const rule of [local,...risks.map(r=>overrides?.[r]?.restrictions)]) {
      if (!rule?.allowedTargets) continue;
      const ids=normalize.restrictions({allowedTargets:rule.allowedTargets}).allowedTargets;
      ensure(ids.every(target=>granted.includes(target)),'PROJECT_RESTRICTION_DENIED');
    }
  }
  const {parallelism}=config;
  if (parallelism.mode==='static') {
    for (const key of ['increaseAfter','decreaseFactor']) {
      ensure(patch.parallelism?.[key]==null,'CONFIG_INVALID');
      delete parallelism[key];
    }
  }
  const requestedDefault=parallelism.default;
  if (requestedDefault>config.restrictions.capacity) {
    ensure(!context.strict,'PROJECT_CAPACITY_EXCEEDED');
    parallelism.default=config.restrictions.capacity;
    context.warnings.push('PROJECT_CAPACITY_LIMITED');
  }
  let selected=prefer===undefined ? legacyPrefer : prefer;
  if (selected) {
    try { normalize.selector(selected); }
    catch (error) {
      if (context.strict) throw error;
      context.warnings.push('PROJECT_PREFERENCE_UNAVAILABLE');
      selected=null;
    }
    if (selected) config.projects={[canonical]:{prefer:selected}};
  }
  config.profiles={};
  for (const risk of risks) {
    const change=overrides?.[risk];
    if (context.strict && change?.restrictions) {
      const supplied=overlay({},change.restrictions);
      intersect(limits,normalize.restrictions(supplied),true);
    }
    config.profiles[risk]=resolveProfile(risk,registry,change,normalize,context);
  }
  const profiles=validateConfig(config);
  const projectRevision=saved?.revision ? revisionFor(saved,sourceDigest) : null;
  return {config,profiles,defaults,project,personal,legacyPrefer,requestedDefault,projectRevision,
    sourceDigest,authorizationsDigest,patch,expansions:context.expansions,warnings:context.warnings};
}

export function resolveProjectConfig(root,registry,patch,document) {
  const saved=patch===undefined ? document??readProject(root) : null;
  try { return compose(root,registry,patch??saved?.patch,saved); }
  catch (error) {
    if (/^(CONFIG|PROJECT|ROUTING)_[A-Z_]+$/.test(error.message)) throw error;
    throw Error('CONFIG_INVALID');
  }
}

function legacyField(patch) {
  if (patch.restrictions) return 'restrictions';
  if (patch.autonomy) return 'autonomy';
  if (patch.parallelism?.workspace) return 'parallelism.workspace';
  for (const [risk,p] of Object.entries(patch.profiles??{})) {
    for (const key of ['restrictions','defaultTarget','fixedByAssignment','strategy']) {
      if (key==='strategy' ? p.strategy==='fixed' : p[key]!=null) return 'profiles.'+risk+'.'+key;
    }
  }
}

export function checkLegacyProject(root,route) {
  const saved=readProject(root);
  if (!saved.revision || !Object.keys(saved.patch).length) return [];
  const {patch}=compose(root,loadConfig(root),saved.patch,saved);
  const field=legacyField(patch);
  if (field) throw Error('PROJECT_LEGACY_BLOCKED '+route+' '+field);
  return Object.keys(patch);
}

function impactOf(state,version,registry) {
  const route=state.routing?.version===3 ? 'v3' : state.routing ? 'v1/v2' : 'options';
  const result={runId:state.runId,version,route,veto:false};
  if (route!=='v3') {
    const field=legacyField(registry.patch);
    return field ? {...result,veto:true,reason:field} : {...result,ignored:Object.keys(registry.patch)};
  }
  try {
    const autonomy=livePolicy(state,registry);
    return {...result,autonomy};
  } catch (error) {
    return {...result,veto:true,reason:error.reason??'ROUTING_LIVE_VETO'};
  }
}

function activeImpacts(root,registry,plans) {
  try {
    const lock=path.join(root,'.factory','runs','.integrator','owner.json');
    const bytes=readSource(lock);
    if (bytes) {
      const {runId,generation}=parseRoutingJson(bytes);
      ensure(isPortableRunId(runId),'RECOVERY_REQUIRED');
      if (generation===0) ensure(['opening','published'].includes(openingStatus(openRun(root,runId))),'RECOVERY_REQUIRED');
    } else ensure(!fs.lstatSync(path.dirname(lock),{throwIfNoEntry:false}),'RECOVERY_REQUIRED');
    return listRunIds(root).flatMap(runId=>{
      let snapshot;
      try { snapshot=openRun(root,runId).read(); }
      catch {
        // Sem consultar o alvo antigo, conferir também o recibo fechado.
        const report=reportView(readMovedDelivery(root,runId));
        ensure(report.nextAction==='done' && !report.pending.length,'RECOVERY_REQUIRED');
        return [];
      }
      const {value:state,version}=snapshot;
      ensure(state?.runId===runId && state.root===root,'RECOVERY_REQUIRED');
      if (state.routing?.version===3 && state.routing.plan) plans.set(runId,state.routing.plan);
      if (state.kind==='legacy-handoff' || state.delivery || state.finished) return [];
      return [impactOf(state,version,registry)];
    });
  } catch { throw Error('RECOVERY_REQUIRED'); }
}

function example(root,registry,input,records,structural=false) {
  const {risk='low',route='full',slices=10}=input;
  const data=[...new Set(registry.config.targets.flatMap(t=>t.allowedData))];
  let error;
  for (const dataClass of input.dataClass ? [input.dataClass] : data) {
    try {
      return projectExample(root,registry,{slices,route,risk,dataClass},records,structural);
    } catch (e) { error=e; }
  }
  throw error;
}

function simulation(root,registry,input,records) {
  try {
    if (Object.hasOwn(input,'plan')) {
      fields(input,{plan:object});
      return preview(root,input.plan,registry);
    }
    fields(input,{},{
      slices:n=>positive(n) && n<=512,route:r=>['short','full'].includes(r),risk:r=>risks.includes(r),dataClass:id,
    });
    return example(root,registry,input,records);
  } catch (e) {
    return {error:/^(ROUTING|CONFIG|IMPACT|SLICE)_[A-Z_]+$/.test(e.message)?e.message:'CONFIG_INVALID',
      ...e.budget,...(e.limit!==undefined && {limit:e.limit})};
  }
}

export function projectSourceDigest(root) {
  return resolveProjectConfig(root,loadConfig(root)).sourceDigest;
}

export function buildProjectView(root,patch,input={},document) {
  root=fs.realpathSync.native(root);
  const registry=resolveProjectConfig(root,loadConfig(root),patch,document);
  const {personal,legacyPrefer,project,requestedDefault,expansions,warnings,sourceDigest,authorizationsDigest}=registry;
  const {projects,...effective}=registry.config;
  effective.projectPrefer=projects?.[fs.realpathSync.native(root)]?.prefer ?? null;
  const records=history(root,effective.optimization.mode);
  const byRisk={};
  for (const risk of risks) {
    try { byRisk[risk]=example(root,registry,{risk},records,true); }
    catch (error) {
      if (patch!==undefined) throw error;
      byRisk[risk]={error:error.message,eligibility:[]};
      warnings.push(error.message);
    }
    if (effective.profiles[risk].strategy==='fixed') warnings.push('PROJECT_FIXED_PREFERENCE_CONFLICT_'+risk.toUpperCase());
  }
  const worktree=worktreeSupported(root);
  if (effective.parallelism.workspace==='worktree' && !worktree) {
    ensure(patch?.parallelism?.workspace!=='worktree','WORKTREE_BASE_MISMATCH');
    warnings.push('WORKTREE_BASE_MISMATCH');
  }
  if(openingStamp(root).linked) warnings.push('PROJECT_LINKED_SCOPE');
  const plans=new Map();
  const impacts=activeImpacts(root,registry,plans);
  if (Object.hasOwn(input,'runId')) {
    ensure(Object.keys(input).length===1 && plans.has(input.runId),'INVALID_RUN_ID');
    input={plan:plans.get(input.runId)};
  }
  return {plans:[...plans.keys()],personal,effective,requestedDefault,legacyPrefer,rootRestrictions:project?.restrictions??{},risks:byRisk,
    simulation:simulation(root,registry,input,records),impacts,warnings:[...new Set(warnings)],sourceDigest,
    authorizationsDigest,expansions,worktree};
}
