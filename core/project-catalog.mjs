import { isDeepStrictEqual as same } from 'node:util';
import { ensure, loadConfig } from './factory-config.mjs';
import { resolveProjectConfig } from './project-config.mjs';
import { parseRoutingJson } from './routing-schema.mjs';
import { readProject } from './project-store.mjs';
import { materialize, normalizer, loadDefaults } from './routing-config.mjs';
import { assignments, matches } from './routing-policy.mjs';
import { routingCandidates } from './routing-decision.mjs';

const keys=Object.keys(assignments);
const shortKeys=keys.filter(key=>!['draft','requirements','architecture'].includes(key));
const scope={documents:['document'],tests:['test'],sources:['source']};
const classes=config=>new Set(config.targets.flatMap(t=>t.allowedData));

// Usar as mesmas duas etapas do despacho. Para editar o próprio campo fixo,
// testar o substituto sem eliminar os demais candidatos pela escolha antiga.
function options(config,rootRestrictions,floors,risk,dataClass,fields,replace=false) {
  const normalize=normalizer(config);
  const profile=config.profiles[risk];
  const origins={demand:{},personalGlobal:{restrictions:normalize.restrictions(config.restrictions)},
    projectRestrictions:{restrictions:normalize.restrictions(rootRestrictions)},
    profile:{restrictions:normalize.restrictions(profile.restrictions)}};
  const universe=config.targets.filter(t=>t.allowedData.includes(dataClass));
  const result=new Map();
  const rejected=new Map();
  let policy;
  try { policy={...materialize(universe,origins),floors}; }
  catch(error) {
    if(!['ROUTING_COST_BASIS','ROUTING_POLICY_EMPTY'].includes(error.message)) throw error;
    return {result,rejected,error:error.message};
  }
  const fixed={};
  for(const assignment of fields) {
    if(!replace && profile.strategy==='fixed') {
      const target=profile.fixedByAssignment?.[assignment]??profile.defaultTarget;
      if(!target) continue;
      fixed[assignment]=normalize.selector({target}).target;
    }
    const {candidates,considered}=routingCandidates({snapshot:{version:4,policy,fixed},risk,scope,
      request:{assignment,dataClass}});
    for(const {id,reason} of considered) if(reason) {
      if(!rejected.has(id)) rejected.set(id,{});
      rejected.get(id)[assignment]=reason;
    }
    for(const target of candidates) {
      if(!result.has(target.id)) result.set(target.id,new Set());
      result.get(target.id).add(assignment);
    }
  }
  const covered=new Set([...result.values()].flatMap(set=>[...set]));
  const complete=fields.every(key=>covered.has(key));
  const authorities=new Set(config.targets.filter(t=>result.has(t.id)).map(t=>t.authority));
  return {result,rejected,origins,complete,mixed:authorities.size>1};
}

export function catalogChoices(root,input,actor) {
  const {risk,route,field}=input;
  const patch=parseRoutingJson(Buffer.from(JSON.stringify(input.patch)));
  // Durante a edição o perfil fixo pode não ter cobertura completa ainda.
  // Desconsiderar as escolhas em construção somente para listar substitutos.
  if(['fixed','default','restriction'].includes(field) && patch.profiles?.[risk]) {
    const profile=patch.profiles[risk];
    profile.strategy='balanced';
    delete profile.fixedByAssignment;
    delete profile.defaultTarget;
  }
  const {config,project,defaults}=resolveProjectConfig(root,loadConfig(root),patch,readProject(root),actor);
  const dataClass=input.dataClass??classes(config).values().next().value;
  const fields=route==='short'?shortKeys:keys;
  const {result,error,rejected,origins,mixed,complete}=options(config,project?.restrictions,defaults.floors,risk,dataClass,
    fields,['fixed','default','restriction'].includes(field));
  const maxCost=Math.min(...Object.values(origins??{}).map(o=>o.restrictions?.maxCost??Infinity));
  return config.targets.map(target=>{
    const assignments=mixed||!complete?[]:[...(result.get(target.id)??[])]
      .filter(key=>!input.assignments?.length||input.assignments.includes(key));
    const reason=mixed?'CATALOG_AUTHORITY':!target.allowedData.includes(dataClass)?'DATA_DENIED':
      Number.isFinite(maxCost)&&(!target.cost||target.cost.amount>maxCost)?'ROUTING_COST_BASIS':
      error??Object.values(rejected.get(target.id)??{})[0]??'PROJECT_RESTRICTION_DENIED';
    const exclusions={...rejected.get(target.id)};
    if(route==='short') for(const key of ['draft','requirements','architecture']) exclusions[key]='SHORT_ROUTE';
    return {target,id:target.id,assignments,...(assignments.length&&Object.keys(exclusions).length?{exclusions}:{}),reasons:assignments.length?[]:[reason]};
  });
}

function preferences(config,risk,key) {
  const normalize=normalizer(config);
  const profile=config.profiles[risk];
  if(profile.strategy==='fixed') {
    const target=profile.fixedByAssignment?.[key]??profile.defaultTarget;
    return [target?normalize.selector({target}):null];
  }
  const target=profile.preferByAssignment?.[key];
  return [target?normalize.selector({target}):null,normalize.selector(config.projectPrefer)];
}

// Comparar as duas visões sem reler o projeto ou consultar o provedor.
export function catalogProof(saved,proposal) {
  const before=saved.config, after=proposal.config;
  const old=new Map(before.targets.map(t=>[t.id,t]));
  const required=new Set();
  const alternatives=new Map();
  for(const target of after.targets) {
    const original=old.get(target.id);
    if(!original || target.allowedData.some(data=>!original.allowedData.includes(data)) ||
       !same({...original,allowedData:target.allowedData},target)) required.add(target.id);
  }
  const {floors}=loadDefaults();
  for(const risk of ['low','high']) {
    const changed=[];
    for(const key of keys) {
      const was=preferences(before,risk,key);
      preferences(after,risk,key).forEach((selector,index)=>{
        if(selector && !same(was[index],selector)) {
          // Uma troca explícita de ID ou apelido também precisa de prova se o perfil o filtra.
          if(selector.target) required.add(selector.target);
          changed.push({key,selector});
        }
      });
    }
    for(const dataClass of classes(after)) for(const route of [keys,shortKeys]) {
      const prior=options(before,saved.rootRestrictions,floors,risk,dataClass,route);
      const {result:current,mixed,complete}=options(after,proposal.rootRestrictions,floors,risk,dataClass,route);
      // Uma restrição pode viabilizar uma classe antes bloqueada por mistura de hosts.
      const reactivated=complete&&!mixed&&(!prior.complete||prior.mixed);
      for(const [id,eligible] of current) {
        for(const key of eligible) if(reactivated||!prior.result.get(id)?.has(key)) {
          ensure(!mixed,'ROUTING_POLICY_EMPTY');
          required.add(id);
        }
      }
      for(const {key,selector} of changed) {
        const rows=after.targets.filter(t=>current.get(t.id)?.has(key)&&matches(t,selector));
        if(!rows.length) continue;
        if(rows.length===1) required.add(rows[0].id);
        else alternatives.set(JSON.stringify(rows.map(t=>t.id)),rows);
      }
    }
  }
  const result=after.targets.filter(t=>required.has(t.id));
  for(const rows of alternatives.values()) if(!rows.some(t=>required.has(t.id))) result.push(rows);
  return result;
}
