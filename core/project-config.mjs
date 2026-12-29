import fs from 'node:fs';
import path from 'node:path';
import { autonomyModes, digest, ensure, loadConfig, positive, validateConfig } from './factory-config.mjs';
import { livePolicy, preview, projectExample } from './factory-plan.mjs';
import { openingStatus } from './factory-journal.mjs';
import { history } from './factory-optimization.mjs';
import { worktreeSupported } from './factory-worktree.mjs';
import { loadProject, materialize, normalizer, readSource } from './routing-config.mjs';
import { extendedSelector, extendedTarget, fields, id, list, parseRoutingJson, restrictionRules, restrictions, selector } from './routing-schema.mjs';
import { authorized, grantState, ownerAuthorized } from './project-grants.mjs';
import { isDeepStrictEqual } from 'node:util';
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
    localTargets: list(extendedTarget,false,t=>t.id),
    prefer: optional(patch.localTargets ? extendedSelector : selector), restrictions,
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
  return digest([doc.version??1,doc.binding,doc.revision,doc.patch??null,doc.authorizationsDigest??null,sourceDigest,
    ...(doc.version===2 ? [doc.grantRevision] : [])]);
}

function compose(root,registry,patch,saved,doc,actor) {
  validatePatch(patch);
  const {config:base,defaults}=registry;
  const grants=grantState(doc);
  const {localTargets=[],prefer,aliases,restrictions:local,profiles:overrides,...operational}=patch;
  const added=localTargets.filter(t=>!doc.patch?.localTargets?.some(previous=>isDeepStrictEqual(t,previous)));
  ensure(added.length<=50,'PROJECT_GRANT_LIMIT');
  const suspended=new Set();
  for(const target of localTargets) {
    const author=added.includes(target) ? actor : undefined;
    const exception=base.restrictions.allowedProviders && !base.restrictions.allowedProviders.includes(target.provider);
    if(!authorized(grants,target,author) || (exception && !ownerAuthorized(grants,target,author))) {
      ensure(saved,'PROJECT_GRANT_REQUIRED');
      suspended.add(target.id);
    }
  }
  const project=loadProject(root);
  const {projects,...personal}=base;
  const canonical=fs.realpathSync.native(root);
  const legacyPrefer=projects?.[canonical]?.prefer ?? null;
  const authorizationsDigest=digest({
    targets:base.targets,aliases:base.aliases??{},restrictions:base.restrictions,
    ...(localTargets.length && {localTargets}),
    profiles:risks.map(risk=>[registry.profiles[risk].restrictions,registry.profiles[risk].fixed]),
    floors:defaults.floors,root:project?.hash??null,
  });
  const sourceDigest=digest({personal,legacyPrefer,defaults,root:project?.hash??null,
    ...(grants.revision && {grants:grants.revision})});
  const context={warnings:[],expansions:[],strict:!saved,suspend:!!saved && saved.authorizationsDigest!==authorizationsDigest};
  const config=overlay({...personal,parallelism:{...base.parallelism}},operational);
  config.targets=[...base.targets,...localTargets];
  for (const alias of Object.keys(aliases??{}))
    ensure(!Object.hasOwn(base.aliases??{},alias) && !config.targets.some(t=>t.id===alias) &&
      !grants.rows.some(g=>g.target.id===alias),'ROUTING_REFERENCE_INVALID');
  if (Object.keys(aliases??{}).length) config.aliases={...base.aliases,...aliases};
  const normalize=normalizer(config);
  const personalRules=normalize.restrictions(base.restrictions);
  // Uma exceção por combinação nunca habilita os demais modelos do mesmo provedor.
  if (personalRules.allowedProviders && localTargets.length) {
    const allowed=new Set(personalRules.allowedProviders);
    // Na leitura, resolva primeiro as referências antigas. Os suspensos são
    // excluídos abaixo antes de entregar qualquer opção ao motor.
    const extra=localTargets.filter(t=>!allowed.has(t.provider));
    if (extra.length) {
      const ids=new Set(extra.map(t=>t.id));
      personalRules.allowedTargets=config.targets.filter(t=>
        (!personalRules.allowedTargets || personalRules.allowedTargets.includes(t.id)) &&
        (allowed.has(t.provider)||ids.has(t.id))).map(t=>t.id);
      personalRules.allowedProviders=[...new Set([...allowed,...extra.map(t=>t.provider)])];
    }
  }
  config.restrictions=intersect(personalRules,normalize.restrictions(local),context.strict);
  const rootRules=normalize.restrictions(project?.restrictions);
  if (context.strict && rootRules) intersect(rootRules,normalize.restrictions(local),true);
  const limits=intersect(config.restrictions,rootRules);
  if (context.strict && (added.length || local?.allowedTargets || risks.some(r=>overrides?.[r]?.restrictions?.allowedTargets))) {
    const granted=materialize(config.targets,{demand:{},personalGlobal:{restrictions:limits}}).effective.allowedTargets;
    ensure(added.every(t=>granted.includes(t.id) && t.allowedData.every(d=>!limits.allowedData || limits.allowedData.includes(d))),
      'PROJECT_RESTRICTION_DENIED');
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
  const profiles=validateConfig(config,localTargets.length>0);
  if(suspended.size) {
    context.warnings.push('PROJECT_GRANT_REQUIRED');
    // Manter o pedido original no rascunho e no histórico. Nenhuma combinação
    // suspensa pode entrar no universo de execução, nem por meio de alias.
    config.targets=config.targets.filter(t=>!suspended.has(t.id));
    const usable=target=>!suspended.has(normalize.selector({target}).target);
    if(config.aliases) config.aliases=Object.fromEntries(Object.entries(config.aliases).filter(([target])=>usable(target)));
    if(config.projects) {
      try { normalizer(config).selector(selected); }
      catch { delete config.projects; }
    }
    function restrict(rule) {
      if(rule.allowedTargets) rule.allowedTargets=rule.allowedTargets.filter(usable);
      if(rule.allowedData) rule.allowedData=rule.allowedData.filter(d=>config.targets.some(t=>t.allowedData.includes(d)));
      if(rule.allowedProviders) rule.allowedProviders=rule.allowedProviders.filter(p=>config.targets.some(t=>
        t.provider===p && (!rule.allowedTargets || rule.allowedTargets.includes(t.id))));
    }
    restrict(config.restrictions);
    for(const risk of risks) {
      const profile=config.profiles[risk];
      restrict(profiles[risk].restrictions);
      profile.restrictions=profiles[risk].restrictions;
      if(profile.preferByAssignment) {
        profile.preferByAssignment=Object.fromEntries(Object.entries(profile.preferByAssignment).filter(([,name])=>usable(name)));
        profiles[risk].preferences=Object.fromEntries(Object.entries(profiles[risk].preferences).filter(([,name])=>usable(name)));
      }
      // Manter os fixos resolvidos no motor para que uma obrigação suspensa
      // bloqueie a atividade em vez de escolher automaticamente um substituto.
      if(profile.strategy==='fixed') {
        delete profile.defaultTarget;
        profile.fixedByAssignment=Object.fromEntries(Object.entries(profiles[risk].fixed).filter(([,name])=>usable(name)));
      }
    }
  }
  const projectRevision=saved?.revision ? revisionFor(saved,sourceDigest) : null;
  return {config,profiles,defaults,project,personal,legacyPrefer,requestedDefault,projectRevision,
    sourceDigest,grantRevision:grants.revision,authorizationsDigest,patch,expansions:context.expansions,warnings:context.warnings};
}

export function resolveProjectConfig(root,registry,patch,document,actor='cli') {
  const doc=document??readProject(root);
  const saved=patch===undefined ? doc : null;
  try { return compose(root,registry,patch??saved?.patch,saved,doc,actor); }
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
  const {patch}=resolveProjectConfig(root,loadConfig(root),undefined,saved);
  const field=legacyField(patch);
  if (field) throw Error('PROJECT_LEGACY_BLOCKED '+route+' '+field);
  return Object.keys(patch);
}

function impactOf(state,version,registry) {
  const route=state.routing?.version===4 ? 'v4' : state.routing?.version===3 ? 'v3' : state.routing ? 'v1/v2' : 'options';
  const result={runId:state.runId,version,route,veto:false};
  if (route!=='v3' && route!=='v4') {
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
      if ([3,4].includes(state.routing?.version) && state.routing.plan) plans.set(runId,state.routing.plan);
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
      return preview(root,input.plan,registry,true);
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

export function buildProjectView(root,patch,input={},document,actor,runtime) {
  root=fs.realpathSync.native(root);
  const registry=resolveProjectConfig(root,loadConfig(root),patch,document,actor);
  if(runtime) registry.runtime=runtime;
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
    ...(registry.grantRevision && {grantRevision:registry.grantRevision}),authorizationsDigest,expansions,worktree};
}
