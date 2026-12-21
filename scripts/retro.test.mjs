// Dois executores: Vitest quando VITEST está definido, node:test nos demais casos.
const {test, afterEach} = process.env.VITEST ? await import('vitest') : await import('node:test');
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {validateQuality} from '../tdd-orchestrator/lib/quality.mjs';
import {triageRetro, validateRetro} from '../retro/lib/control.mjs';
import * as control from '../retro/lib/control.mjs';
import {triage} from '../core/retro.mjs';
import * as coreRetro from '../core/retro.mjs';
import {prepareRetroIssues,publishRetroIssue,retroIssuesStatus} from '../core/retro-issues.mjs';
import {begin} from '../core/slice.mjs';
import {openRun} from '../core/store.mjs';
import {gateNames} from '../core/validation.mjs';
import {promote} from '../core/wave.mjs';

// All projects, identities and reviews below are synthetic, never claims about this run.
// Fixture hashes/context are independent of production capture/digest implementations.
const home=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../.test-temp');
const roots=[];
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const jsonHash=v=>hash(JSON.stringify(canonical(v)));
const clone=v=>structuredClone(v);
function root(){fs.mkdirSync(home,{recursive:true});const r=fs.mkdtempSync(path.join(home,'retro-'));roots.push(r);return r;}
afterEach(()=>{for(const r of roots.splice(0))fs.rmSync(r,{recursive:true,force:true});});
function put(r,p,b){fs.mkdirSync(path.dirname(path.join(r,p)),{recursive:true});fs.writeFileSync(path.join(r,p),b);}
function proof(r,p,b='Synthetic independent observation.'){put(r,p,b);return {path:p,sha256:hash(b)};}
function inventory(r){const files={};function walk(d,rel=''){for(const e of fs.readdirSync(d,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)){if(['.omp','.git','node_modules'].includes(e.name.toLowerCase()))continue;const p=rel?`${rel}/${e.name}`:e.name;if(e.isDirectory())walk(path.join(d,e.name),p);else files[p]=hash(fs.readFileSync(path.join(d,e.name)));}}walk(r);return {files,digest:hash(JSON.stringify(Object.fromEntries(Object.entries(files).sort(([a],[b])=>a<b?-1:a>b?1:0))))};}
function digest(q){const omit=v=>Object.fromEntries(Object.entries(v).filter(([k])=>!['evidence','context_digest'].includes(k)));return jsonHash({schema_version:q.schema_version,baseline:{digest:q.baseline.digest},revision:q.revision,context:q.context,changes:q.changes,documentation:q.documentation,security:{...q.security,checks:q.security.checks.map(omit),findings:q.security.findings.map(omit)},review:omit(q.review)});}
function fixture(deliveryTarget){
 const r=root();put(r,'src/main.mjs','export const answer=1;\n');put(r,'tests/main.test.mjs','// synthetic acceptance source\n');
 put(r,'docs/guide.md','# Feature\nF-001 AC-009 returns one. Usage: answer. History: initial.\n');
 put(r,'README.md','[catalog](docs/guide.md)\n[specification](docs/guide.md)\n[guide](docs/guide.md)\n[history](docs/guide.md)\n');
 const baseline=inventory(r);put(r,'src/main.mjs','export const answer=2;\n');put(r,'docs/guide.md','# Feature\nF-001 AC-009 returns two. Usage: answer. History: changed from one to two.\n');
 const revision=inventory(r).digest;
 const instructions=proof(r,'.omp/state/instructions.md','Synthetic authorized source: inspect current delivery.');
 const q={schema_version:1,baseline,revision,context:{run_id:'synthetic-retro-run',criteria:[{id:'AC-009',description:'Retrospective decisions revalidate current delivery.',type:'behavioral'}],environment:{runtime:process.version,platform:process.platform},purpose:'Synthetic retro contract fixture',instructions:[instructions]},
 changes:[{path:'src/main.mjs',impact:'functional',reason:'Answer changes',features:['F-001'],acceptance:['AC-009'],tests:['tests/main.test.mjs'],docs:['docs/guide.md']},{path:'docs/guide.md',impact:'none',reason:'Document answer behavior',features:[],acceptance:[],tests:[],docs:[]}],
 documentation:Object.fromEntries(['catalog','specification','guide','history'].map(k=>[k,'docs/guide.md'])),
 security:{risk:'low',rationale:'Local fixture without network or private data',checks:['secrets','dependencies'].map(id=>({id,status:'PASS',method:'Synthetic independent inspection',revision})),findings:[]},
 review:{author:'synthetic-author',reviewer:'synthetic-independent-peer',independent:true,revision,documentation_current:true,security_reviewed:true}};
 if(deliveryTarget!==undefined)q.context.environment.deliveryTarget={...deliveryTarget};
 const expected=digest(q);
 const source=proof(r,'.omp/state/review-source.txt');q.review.context_digest=expected;q.review.evidence=proof(r,'.omp/state/review.json',JSON.stringify({author:q.review.author,reviewer:q.review.reviewer,revision,context_digest:expected,source}));
 for(const c of q.security.checks){c.context_digest=expected;const source=proof(r,`.omp/state/${c.id}-source.txt`);c.evidence=proof(r,`.omp/state/${c.id}.json`,JSON.stringify({revision,context_digest:expected,source}));}
 put(r,'.omp/state/delivery.json',JSON.stringify(q));
 const evidence=proof(r,'.omp/state/episode.txt','Synthetic failure repeated twice; diagnosis is a hypothesis.');
 const input={run_id:q.context.run_id,delivery_report:'.omp/state/delivery.json',route:'full',reason:'Synthetic full route',evidence:[evidence],expectedContextDigest:expected,requested:false,opt_out:false,first_pilot:false,significant_failure:false,significant_rework:false,user_unblock:false};
 const report={run_id:input.run_id,delivery_revision:revision,status:'COMPLETE',sources:[evidence],findings:[],proposals:[],limitations:[],next_action:'nenhuma ação proposta'};
 // Setup failure here is explicitly not a retro behavioral RED.
 const gate=validateQuality(r,q,{stage:'delivery',expectedContextDigest:expected});assert.equal(gate.ok,true,`QUALITY_FIXTURE_SETUP: ${JSON.stringify(gate.errors)}`);
 return {r,q,input,report,evidence,expected};
}
const complete=d=>{assert.equal(d.decision_status,'COMPLETE');assert.equal(d.delivery_status,'PASS');assert.deepEqual(d.errors,[]);};
const incomplete=d=>{assert.equal(d.decision_status,'INCOMPLETE');assert.equal(d.delivery_status,'UNKNOWN');assert.equal(d.required,null);assert.ok(Array.isArray(d.errors)&&d.errors.length>0);};
const pass=v=>{assert.equal(v.ok,true,JSON.stringify(v.errors));assert.deepEqual(v.errors,[]);};
const fail=v=>{assert.equal(v.ok,false);assert.ok(Array.isArray(v.errors)&&v.errors.length>0);};
const tri=f=>triageRetro(f.r,f.input);
function seedHandoff(run, f) {
  const {version, value: state} = run.read();
  const {revision, baseline} = f.q;
  const files = f.q.changes.map(change => change.path).sort();
  const gates = Object.fromEntries(gateNames.map(name => [name, {status: 'PASS', evidence: 'Synthetic gate'}]));
  const job = (taskId, phase, role, axis = null) => ({
    taskId, assignmentId: taskId, phase, role, axis, files, revision, output: revision,
    executionId: 'instance-' + taskId, valid: true, state: 'completed', delta: [], attempt: 0,
    writes: role === 'backend-developer' ? files : [],
    responseDigest: hash(taskId),
    result: {assignment: taskId, revision, status: ['RED', 'GREEN'].includes(phase) ? phase : 'PASS',
      evidence: 'Synthetic observed result', findings: [], ...(phase === 'VALIDATE' ? {gates} : {})},
  });
  const red = job('SliceRED', 'RED', 'test-author');
  const green = job('SliceGREEN', 'GREEN', 'backend-developer');
  const jobs = [red, green, job('Review-technical', 'REVIEW', 'deep-reviewer', 'technical'),
    job('Review-requirements', 'REVIEW', 'deep-reviewer', 'requirements'), job('Validate', 'VALIDATE', 'validator')];
  const result = (entry, exitCode) => ({
    revision, assignmentId: entry.assignmentId, author: entry.executionId, exitCode,
  });
  run.save({
    ...state, baseline, files, sources: files, tests: ['tests/main.test.mjs'], jobs,
    alignment: {...state.alignment, status: 'READY', goal: 'Expose the fixture value', criteria: ['Returns two'], decisions: []},
    progress: jobs.map(({taskId}) => ({taskId, attempt: 0})),
    tasks: jobs.map(({taskId}) => ({taskId})), integration: {revision},
    red: result(red, 1), green: result(green, 0),
  }, version);
  assert.equal(promote(run).revision, revision);
}

test('AC-020 Git hands retrospective ownership to Ship and records once after quality revalidation', () => {
  const f = fixture();
  const run = openRun(f.r, f.input.run_id);
  run.save({root: f.r, runId: f.input.run_id, alignment: {delivery: 'git', route: 'short'}}, 0);
  const input = {
    caller: 'tdd', reason: 'Pilot with significant rework', evidence: [f.evidence],
    requested: false, opt_out: false, first_pilot: true, significant_failure: false,
    significant_rework: true, user_unblock: false,
  };
  assert.equal(triage(run, input).decision_status, 'DEFERRED');
  assert.equal(run.read().version, 1);

  input.caller = 'ship';
  input.reportPath = f.input.delivery_report;
  input.contextPath = '.omp/state/context.json';
  assert.equal(triage(run, input).delivery_status, 'UNKNOWN');
  assert.equal(run.read().version, 1);
  put(f.r, input.contextPath, JSON.stringify({schema_version: 1, context_digest: f.expected}));
  assert.equal(triage(run, input).delivery_status, 'UNKNOWN');
  assert.equal(run.read().version, 1);

  seedHandoff(run, f);
  const version = run.read().version;
  const decision = triage(run, input);
  assert.equal(decision.owner, 'ship');
  assert.equal(decision.decision_status, 'COMPLETE');
  assert.equal(decision.required, true);
  assert.deepEqual(decision.triggers, ['first_pilot', 'significant_rework']);
  assert.equal(run.read().version, version + 1);
  assert.deepEqual(triage(run, input), decision);
  assert.equal(run.read().version, version + 1);

  const proposal = {id: 'P-1', evidence: [f.evidence], action: 'Propose a local guard',
    priority: 'medium', success_criterion: 'Measure recurrence on the next delivery', target: 'product'};
  const excessive = Array.from({length: 4}, (_, index) => ({...proposal, id: 'P-' + index}));
  assert.throws(() => triage(run, {...input, analysis: {...f.report, proposals: excessive}}), /three proposals/);
  assert.equal(run.read().version, version + 1);
  const analysis = {...f.report, proposals: [proposal]};
  assert.doesNotThrow(() => triage(run, {...input, analysis}), 'análise de produto com target product deve ser aceita');
  assert.deepEqual(run.read().value.retro.analysis, analysis);
  assert.equal(run.read().version, version + 2);
  put(f.r, '.omp/state/review-source.txt', 'Original review changed');
  assert.equal(triage(run, input).decision_status, 'INCOMPLETE');
  assert.equal(run.read().version, version + 2);
});
const val=(f,d=tri(f),report=f.report,options={expectedContextDigest:f.expected})=>validateRetro(f.r,d,report,options);
function save(f){put(f.r,f.input.delivery_report,JSON.stringify(f.q));}

test('AC-009 full delivery yields exact COMPLETE decision and empty analysis passes',()=>{const f=fixture(),d=tri(f);assert.deepEqual(Object.keys(d).sort(),['schema_version','run_id','delivery_revision','delivery_report','context_digest','opt_out','delivery_status','decision_status','required','triggers','reason','evidence','errors'].sort());complete(d);assert.equal(d.schema_version,1);assert.equal(d.required,true);assert.equal(d.opt_out,false);assert.equal(d.run_id,f.input.run_id);assert.equal(d.delivery_report,f.input.delivery_report);assert.equal(d.delivery_revision,f.q.revision);assert.equal(d.context_digest,f.expected);assert.deepEqual(d.triggers,['full']);assert.deepEqual(d.evidence,[f.evidence]);assert.ok(d.reason.trim());pass(val(f,d));});
test('AC-009 short route without triggers is genuine dispensation and never validates analysis',()=>{const f=fixture();f.input.route='short';const d=tri(f);complete(d);assert.equal(d.required,false);assert.deepEqual(d.triggers,[]);fail(val(f,d));});
for(const flag of ['requested','first_pilot','significant_failure','significant_rework','user_unblock'])test(`AC-009 short route ${flag} alone requires analysis`,()=>{const f=fixture();f.input.route='short';f.input[flag]=true;const d=tri(f);complete(d);assert.equal(d.required,true);assert.deepEqual(d.triggers,[flag]);pass(val(f,d));});
test('AC-009 repeated failure user request and all triggers are unique in canonical order',()=>{const f=fixture();for(const k of ['requested','first_pilot','significant_failure','significant_rework','user_unblock'])f.input[k]=true;assert.deepEqual(tri(f).triggers,['full','requested','first_pilot','significant_failure','significant_rework','user_unblock']);});
test('AC-009 opt out retains triggers and takes precedence over explicit request',()=>{const f=fixture();f.input.requested=true;f.input.opt_out=true;const d=tri(f);complete(d);assert.equal(d.required,false);assert.equal(d.opt_out,true);assert.deepEqual(d.triggers,['full','requested']);fail(val(f,d));});
for(const flag of ['requested','opt_out','first_pilot','significant_failure','significant_rework','user_unblock'])for(const invalid of [undefined,null,0,'false',{},[]])test(`AC-009 strict ${flag} rejects ${JSON.stringify(invalid)}`,()=>{const f=fixture();if(invalid===undefined)delete f.input[flag];else f.input[flag]=invalid;const d=tri(f);incomplete(d);assert.equal(d.opt_out,flag==='opt_out'?null:false);});
for(const [label,mutate] of [
 ['extra input key',f=>f.input.command='echo malicious'],['bad route',f=>f.input.route='automatic'],['blank reason',f=>f.input.reason=' '],['missing evidence',f=>delete f.input.evidence],['empty evidence',f=>f.input.evidence=[]],['bad expected digest',f=>f.input.expectedContextDigest='x'],['absent expected digest',f=>delete f.input.expectedContextDigest],['different trusted context',f=>f.input.expectedContextDigest='0'.repeat(64)],['wrong run',f=>f.input.run_id='other-run'],['stale inventory',f=>put(f.r,'src/main.mjs','changed after delivery')],['stale evidence',f=>put(f.r,f.evidence.path,'rewritten')],['stale review source',f=>put(f.r,'.omp/state/review-source.txt','rewritten')],['non independent review',f=>{f.q.review.reviewer=f.q.review.author;save(f);}],['invalid delivery JSON',f=>put(f.r,f.input.delivery_report,'{')],['missing delivery',f=>fs.unlinkSync(path.join(f.r,f.input.delivery_report))],['directory delivery',f=>{fs.unlinkSync(path.join(f.r,f.input.delivery_report));fs.mkdirSync(path.join(f.r,f.input.delivery_report));}],
])test(`AC-009 triage incomplete for ${label}`,()=>{const f=fixture();mutate(f);incomplete(tri(f));});
test('AC-009 missing delivery with opt out remains unknown and preserves opt out',()=>{const f=fixture();f.input.opt_out=true;fs.unlinkSync(path.join(f.r,f.input.delivery_report));const d=tri(f);incomplete(d);assert.equal(d.opt_out,true);});
for(const [field,value]of [['run_id',' '],['run_id',null],['delivery_report','../escape'],['delivery_report','C:/escape'],['delivery_report','.git/config']])test(`AC-009 unsafe diagnostic ${field} ${JSON.stringify(value)} is null`,()=>{const f=fixture();f.input[field]=value;const d=tri(f);incomplete(d);assert.equal(d[field],null);});
for(const p of ['../escape','.git/config','.GIT/config','nested/.git/config','C:/outside','/outside','a\\b','a//b','./a','a/../b','a:b','a\nfile'])test(`AC-009 rejects unsafe proof path ${JSON.stringify(p)}`,()=>{const f=fixture();f.input.evidence=[{path:p,sha256:f.evidence.sha256}];incomplete(tri(f));});
for(const field of ['evidence','sources'])test(`AC-009 ${field} hash must be lowercase exact SHA256`,()=>{const f=fixture();if(field==='evidence'){f.input.evidence=[{...f.evidence,sha256:f.evidence.sha256.toUpperCase()}];incomplete(tri(f));}else{f.report.sources=[{...f.evidence,sha256:'0'.repeat(64)}];fail(val(f));}});
// O link simbólico real exige privilégio ausente no Windows: registrado só sob Vitest, com skip justificado por EPERM.
for(const kind of process.env.VITEST?['hardlink','junction','symlink']:['hardlink','junction'])test(`AC-009 safe reads refuse real ${kind} evidence`,context=>{const f=fixture(),outside=root();put(outside,'proof.txt','external fixture');let p='.omp/state/alias.txt';if(kind==='hardlink')fs.linkSync(path.join(outside,'proof.txt'),path.join(f.r,p));else if(kind==='junction'){p='.omp/alias/proof.txt';fs.symlinkSync(outside,path.join(f.r,'.omp/alias'),'junction');}else{try{fs.symlinkSync(path.join(outside,'proof.txt'),path.join(f.r,p),'file');}catch(e){if(e.code==='EPERM'){context.skip('Symbolic-link privilege unavailable; junction/hardlink still run');return;}throw e;}}f.input.evidence=[{path:p,sha256:hash('external fixture')}];incomplete(tri(f));});
test('AC-009 delivery report alias is refused despite valid target bytes',()=>{const f=fixture();fs.linkSync(path.join(f.r,f.input.delivery_report),path.join(f.r,'.omp/state/alias.json'));f.input.delivery_report='.omp/state/alias.json';incomplete(tri(f));});
test('AC-009 root junction is refused',()=>{const f=fixture(),holder=root();fs.symlinkSync(f.r,path.join(holder,'alias'),'junction');incomplete(triageRetro(path.join(holder,'alias'),f.input));});

test('AC23 product category and three product proposal priorities validate',()=>{const f=fixture();f.report.findings=[{category:'product',evidence:[f.evidence],consequence:'Synthetic delay',cause:'Hypothesis: missing guard',recurrence:'Observed twice in fixture'}];f.report.proposals=['high','medium','low'].map((priority,i)=>({id:`P-${i}`,evidence:[f.evidence],action:'Propose a regression guard',priority,success_criterion:'Repeated fixture is rejected before delivery',target:'product'}));pass(val(f));});
// Caso invertido: as três categorias antigas deixam de ser aceitas.
for(const category of ['environment','instruction','execution'])test(`AC23 validateRetro refuses ${category} finding with product scope`,()=>{const f=fixture();f.report.findings=[{category,evidence:[f.evidence],consequence:'Synthetic delay',cause:'Hypothesis: missing guard'}];const v=val(f);assert.equal(v.ok,false,`${category} must be refused`);assert.match(v.errors.join(' '),/product scope/);});
for(const [label,mutate]of [
 ['report incomplete',r=>r.status='INCOMPLETE'],['wrong run',r=>r.run_id='other'],['stale revision',r=>r.delivery_revision='0'.repeat(64)],['missing sources',r=>r.sources=[]],['extra report field',r=>r.command='echo malicious'],['blank next action',r=>r.next_action=' '],['invalid limitations',r=>r.limitations=[42]],['blank limitation',r=>r.limitations=[' ']],['missing findings',r=>delete r.findings],['unknown status',r=>r.status='PASS'],
])test(`AC-009 analysis rejects ${label}`,()=>{const f=fixture();mutate(f.report);fail(val(f));});
const finding=e=>({category:'product',evidence:[e],consequence:'Synthetic rework',cause:'Hypothesis requiring further observation'});
for(const [label,mutate]of [['category',v=>v.category='security'],['evidence',v=>v.evidence=[]],['consequence',v=>v.consequence=' '],['cause',v=>v.cause=''],['recurrence',v=>v.recurrence=null],['extra key',v=>v.severity='high']])test(`AC-009 finding rejects invalid ${label}`,()=>{const f=fixture(),v=finding(f.evidence);mutate(v);f.report.findings=[v];fail(val(f));});
test('AC-009 finding recurrence is optional',()=>{const f=fixture();f.report.findings=[finding(f.evidence)];pass(val(f));});
const proposal=e=>({id:'P-1',evidence:[e],action:'Propose a local guard',priority:'medium',success_criterion:'Observed recurrence decreases',target:'product'});
for(const [label,mutate]of [['priority',v=>v.priority='urgent'],['evidence',v=>v.evidence=[]],['id',v=>v.id=' '],['action',v=>v.action=''],['success criterion',v=>v.success_criterion=' '],['extra key',v=>v.execute=true]])test(`AC-009 proposal rejects invalid ${label}`,()=>{const f=fixture(),v=proposal(f.evidence);mutate(v);f.report.proposals=[v];fail(val(f));});
test('AC-009 four proposals and duplicate IDs fail',()=>{const f=fixture();f.report.proposals=Array.from({length:4},(_,i)=>({...proposal(f.evidence),id:`P-${i}`}));fail(val(f));f.report.proposals=[proposal(f.evidence),proposal(f.evidence)];fail(val(f));});
for(const kind of ['source','finding','proposal'])test(`AC-009 current ${kind} proof revalidated after decision`,()=>{const f=fixture(),d=tri(f);const e=proof(f.r,`.omp/state/${kind}-late.txt`);if(kind==='source')f.report.sources=[e];if(kind==='finding')f.report.findings=[{...finding(e)}];if(kind==='proposal')f.report.proposals=[proposal(e)];put(f.r,e.path,'stale now');fail(val(f,d));});
for(const [label,mutate]of [['required false',d=>d.required=false],['incomplete',d=>{d.decision_status='INCOMPLETE';d.delivery_status='UNKNOWN';d.required=null;}],['wrong run',d=>d.run_id='other'],['stale revision',d=>d.delivery_revision='0'.repeat(64)],['stale context',d=>d.context_digest='0'.repeat(64)],['extra key',d=>d.approved=true],['duplicate triggers',d=>d.triggers=['full','full']],['unknown trigger',d=>d.triggers=['repeated_failure']]])test(`AC-009 analysis rejects decision ${label}`,()=>{const f=fixture(),d=tri(f);mutate(d);fail(val(f,d));});
for(const options of [undefined,{},null,{expectedContextDigest:'0'.repeat(64)},{expectedContextDigest:'invalid'},{expectedContextDigest:null}])test(`AC-009 validation options fail closed ${JSON.stringify(options)}`,()=>{const f=fixture(),d=tri(f);fail(validateRetro(f.r,d,f.report,options));});
test('AC-009 validation reopens current delivery and native review source',()=>{const f=fixture(),d=tri(f);put(f.r,'.omp/state/review-source.txt','source replaced after triage');fail(val(f,d));});
test('AC-009 validation refuses newly changed product after decision',()=>{const f=fixture(),d=tri(f);put(f.r,'src/new.mjs','new product file');fail(val(f,d));});
test('AC-009 validation does not infer context from rewritten report',()=>{const f=fixture(),d=tri(f);f.q.context.environment.mode='changed';save(f);fail(val(f,d));});
test('AC-009 null and malformed top level data return diagnostics',()=>{const f=fixture();for(const bad of [null,undefined,[],true,'command']){incomplete(triageRetro(f.r,bad));fail(validateRetro(f.r,bad,f.report,{expectedContextDigest:f.expected}));fail(validateRetro(f.r,tri(f),bad,{expectedContextDigest:f.expected}));}});
function tree(r){const files={};function walk(d,p=''){for(const e of fs.readdirSync(d,{withFileTypes:true})){const rel=p?`${p}/${e.name}`:e.name;if(e.isDirectory())walk(path.join(d,e.name),rel);else files[rel]=hash(fs.readFileSync(path.join(d,e.name)));}}walk(r);return files;}
test('AC-009 command text stays data APIs leave filesystem and arguments unchanged',()=>{const f=fixture();f.input.reason='node --eval "throw Error(123)"';f.report.next_action='node --eval "throw Error(456)"';f.report.proposals=[{...proposal(f.evidence),action:'node --eval "throw Error(789)"'}];const before=tree(f.r),input=clone(f.input),report=clone(f.report);const d=tri(f),decision=clone(d);complete(d);pass(val(f,d));assert.deepEqual(tree(f.r),before);assert.deepEqual(f.input,input);assert.deepEqual(f.report,report);assert.deepEqual(d,decision);});

// RED_REVISION: ordinary passive Array subclasses are outside the closed JSON boundary.
// This subclass has no custom methods, accessors, callbacks or iterator.
class PlainSubclass extends Array {}
const passiveArrayCases = [
 ['input evidence', (f,d) => [f.input,'evidence']],
 ['decision evidence', (f,d) => [d,'evidence']],
 ['decision triggers', (f,d) => [d,'triggers']],
 ['decision errors', (f,d) => [d,'errors']],
 ['report sources', (f,d) => [f.report,'sources']],
 ['report findings', (f,d) => [f.report,'findings']],
 ['report proposals', (f,d) => [f.report,'proposals']],
 ['report limitations', (f,d) => [f.report,'limitations']],
 ['finding evidence', (f,d) => [f.report.findings[0],'evidence']],
 ['proposal evidence', (f,d) => [f.report.proposals[0],'evidence']],
];
for (const [label, locate] of passiveArrayCases) {
 for (const subclass of [false,true]) {
  test(`AC-009 passive JSON array boundary ${label} ${subclass?'refuses PlainSubclass':'accepts ordinary Array'}`, () => {
   const f=fixture();
   f.report.findings=[finding(f.evidence)];
   f.report.proposals=[proposal(f.evidence)];
   f.report.limitations=['Synthetic observation only'];
   const d=tri(f);complete(d);
   const [owner,key]=locate(f,d),original=owner[key];
   owner[key]=subclass?new PlainSubclass(...original):[...original];
   assert.equal(JSON.stringify(owner[key]),JSON.stringify(original),'Array content remains identical');
   assert.equal(Object.getPrototypeOf(owner[key]),subclass?PlainSubclass.prototype:Array.prototype);
   if(label==='input evidence') {
    const result=tri(f);
    if(subclass) {
     assert.equal(result.decision_status,'INCOMPLETE','Closed JSON boundary must refuse passive Array subclass');
     incomplete(result);
    } else {complete(result);pass(val(f,result));}
   } else {
    const result=val(f,d);
    if(subclass) {
     assert.equal(result.ok,false,'Closed JSON boundary must refuse passive Array subclass');
     fail(result);
    } else pass(result);
   }
  });
 }
}

// AC23 · Somente o produto, vínculo da entrega Git e leitura atual (contrato §18).
const shipInput=f=>({caller:'ship',reason:'Synthetic requested retrospective',evidence:[f.evidence],requested:true,opt_out:false,first_pilot:false,significant_failure:false,significant_rework:false,user_unblock:false,reportPath:f.input.delivery_report,contextPath:'.omp/state/context.json'});
const tddInput=f=>({caller:'tdd',reason:'Synthetic requested retrospective',evidence:[f.evidence],requested:true,opt_out:false,first_pilot:false,significant_failure:false,significant_rework:false,user_unblock:false});
function routeRun(f,delivery){
 const run=openRun(f.r,f.input.run_id);
 run.save({root:f.r,runId:f.input.run_id,alignment:{delivery,route:'short'}},0);
 if(delivery==='git')put(f.r,'.omp/state/context.json',JSON.stringify({schema_version:1,context_digest:f.expected}));
 seedHandoff(run,f);
 return run;
}
const shipBinding={host:'github.com',repositoryId:101,repository:'alfa-org/alfa'};
const productFinding=e=>({category:'product',evidence:[e],consequence:'A importação recusa colunas vazias',cause:'Hipótese: validação estrita demais'});
const productProposal=(e,id='P-1')=>({id,evidence:[e],action:'Aceitar colunas vazias na importação',priority:'high',success_criterion:'Uma planilha com colunas vazias é importada sem erro',target:'product'});
const productReport=f=>({...f.report,findings:[productFinding(f.evidence)],proposals:[productProposal(f.evidence)]});
const decisionShape=d=>({status:d.decision_status,delivery:d.delivery_status,required:d.required,triggers:d.triggers,opt_out:d.opt_out});
function thrown(fn){try{fn();}catch(error){return error;}return null;}
const outOfScope=[
 ['achado environment',(r,e)=>{r.findings=[{...productFinding(e),category:'environment'}];}],
 ['achado instruction',(r,e)=>{r.findings=[{...productFinding(e),category:'instruction'}];}],
 ['achado execution sobre retrabalho dos agentes',(r,e)=>{r.findings=[{...productFinding(e),category:'execution',consequence:'Retrabalho dos agentes na revisão'}];}],
 ['proposta sem target',(r,e)=>{const p=productProposal(e);delete p.target;r.proposals=[p];}],
 ['proposta com target factory',(r,e)=>{r.proposals=[{...productProposal(e),target:'factory'}];}],
 ['proposta com target process',(r,e)=>{r.proposals=[{...productProposal(e),target:'process'}];}],
 ['proposta de reorganizar a equipe sem achado',(r,e)=>{r.findings=[];r.proposals=[{...productProposal(e),action:'Reorganizar a equipe de agentes',target:'process'}];}],
 ['mera operação do time',(r,e)=>{r.findings=[{...productFinding(e),category:'execution',consequence:'Troca do agente que implementou a demanda'}];r.proposals=[{...productProposal(e),action:'Trocar o agente implementador',target:'team'}];}],
];

test('AC23 checkProductScope is exported by the shared validator and refuses out-of-scope reports',()=>{
 assert.equal(typeof control.checkProductScope,'function','retro/lib/control.mjs deve exportar checkProductScope');
 const f=fixture();
 assert.doesNotThrow(()=>control.checkProductScope(productReport(f)));
 for(const [label,mutate] of outOfScope){const r=productReport(f);mutate(r,f.evidence);assert.throws(()=>control.checkProductScope(r),/product scope/,label);}
});
for(const [label,mutate] of outOfScope)test(`AC23 validateRetro refuses ${label} with product scope`,()=>{
 const f=fixture(),d=tri(f);const before=decisionShape(d);const r=productReport(f);mutate(r,f.evidence);
 const v=val(f,d,r);assert.equal(v.ok,false,`${label} deve ser recusado`);assert.match(v.errors.join(' '),/product scope/);
 assert.deepEqual(decisionShape(tri(f)),before,'gatilhos idênticos');
});
test('AC23 triage refuses every out-of-scope analysis before saving, keeps triggers and accepts the Factory as product',()=>{
 const f=fixture(),run=routeRun(f,'git'),input=shipInput(f);
 const decision=triage(run,input);assert.equal(decision.decision_status,'COMPLETE','FIXTURE_SETUP: triagem do Ship completa');
 const version=run.read().version;
 for(const [label,mutate] of outOfScope){
  const r=productReport(f);mutate(r,f.evidence);
  const error=thrown(()=>triage(run,{...input,analysis:r}));
  assert.match(error?.message??'',/product scope/,label);
  assert.equal(run.read().version,version,`${label}: checkpoint inalterado`);
  assert.equal(run.read().value.retro.analysis,undefined,`${label}: análise não gravada`);
  assert.deepEqual(decisionShape(triage(run,input)),decisionShape(decision),`${label}: gatilhos idênticos`);
 }
 const factory={...f.report,findings:[{...productFinding(f.evidence),consequence:'O diagnóstico exibido ao operador omite o código'}],
  proposals:[{...productProposal(f.evidence),action:'Corrigir o diagnóstico exibido ao operador',success_criterion:'O diagnóstico mostra o código da recusa'}]};
 assert.deepEqual(decisionShape(triage(run,{...input,analysis:factory})),decisionShape(decision),'Fábrica como produto aceita com gatilhos idênticos');
 assert.deepEqual(run.read().value.retro.analysis,factory);
 assert.equal(run.read().version,version+1);
});
test('AC23 limit of three product proposals, dispensation and opt out are preserved',()=>{
 const f=fixture();const four=Array.from({length:4},(_,i)=>productProposal(f.evidence,`P-${i}`));
 assert.match(val(f,tri(f),{...f.report,proposals:four}).errors.join(' '),/three proposals/);
 pass(val(f,tri(f),{...f.report,proposals:four.slice(0,3)}));
 f.input.route='short';const d=tri(f);assert.equal(d.required,false);fail(val(f,d,productReport(f)));
 f.input.route='full';f.input.opt_out=true;const o=tri(f);assert.equal(o.required,false);assert.deepEqual(o.triggers,['full']);fail(val(f,o,productReport(f)));
});

test('AC15 Ship triage records the verified delivery binding in delivery_proof.target',()=>{
 const f=fixture(shipBinding),run=routeRun(f,'git');
 const decision=triage(run,{...shipInput(f),deliveryTarget:{...shipBinding}});
 assert.equal(decision.decision_status,'COMPLETE',JSON.stringify(decision.reason));
 assert.deepEqual(decision.delivery_proof.target,shipBinding);
 assert.deepEqual(run.read().value.retro.decision.delivery_proof.target,shipBinding);
 assert.equal(decision.required,true);assert.deepEqual(decision.triggers,['requested']);
});
test('AC15 Ship triage without binding keeps the previous decision shape',()=>{
 const f=fixture(),run=routeRun(f,'git');
 const decision=triage(run,shipInput(f));
 assert.equal(decision.decision_status,'COMPLETE','FIXTURE_SETUP: triagem do Ship completa');
 assert.equal(Object.hasOwn(decision.delivery_proof,'target'),false);
 assert.deepEqual(Object.keys(decision.delivery_proof).sort(),['contextPath','proof','reportPath','revision','validator']);
 assert.equal(decision.required,true);assert.deepEqual(decision.triggers,['requested']);
});
test('AC15 invalid delivery binding leaves Ship triage INCOMPLETE without saving',()=>{
 const f=fixture(shipBinding),run=routeRun(f,'git'),version=run.read().version;
 for(const [label,target] of [
  ['campo ausente',{host:'github.com',repositoryId:101}],['campo extra',{...shipBinding,url:'https://github.com/alfa-org/alfa'}],
  ['host diferente',{...shipBinding,host:'gitlab.com'}],['ID fracionário',{...shipBinding,repositoryId:101.5}],
  ['ID texto',{...shipBinding,repositoryId:'101'}],['ID negativo',{...shipBinding,repositoryId:-1}],
  ['repositório sem dono',{...shipBinding,repository:'alfa'}],['repositório com espaço',{...shipBinding,repository:'alfa org/alfa'}],['lista',[shipBinding]],
 ]){
  const d=triage(run,{...shipInput(f),deliveryTarget:target});
  assert.equal(d.decision_status,'INCOMPLETE',label);assert.equal(d.required,null,label);
  assert.equal(run.read().version,version,`${label}: nada gravado`);
 }
});
test('AC15 TDD owner refuses deliveryTarget like reportPath',()=>{
 const f=fixture(),run=routeRun(f,'local');
 assert.equal(triage(run,tddInput(f)).decision_status,'COMPLETE','FIXTURE_SETUP: triagem local completa');
 const version=run.read().version;
 assert.throws(()=>triage(run,{...tddInput(f),deliveryTarget:{...shipBinding}}));
 assert.equal(run.read().version,version);
});

const recorded=(run,input)=>{let d;assert.doesNotThrow(()=>{d=triage(run,input);},'triagem com análise de produto deve ser aceita');return d;};
function current(run){assert.equal(typeof coreRetro.currentRetro,'function','core/retro.mjs deve exportar currentRetro');return coreRetro.currentRetro(run);}
const codeFrom=fn=>{try{fn();return 'NO_ERROR';}catch(error){return error?.code??error?.message;}};
test('AC14 currentRetro reproduces the Ship decision with the recorded binding and the analysis, read only',()=>{
 const f=fixture(shipBinding),run=routeRun(f,'git'),analysis=productReport(f);
 const decision=recorded(run,{...shipInput(f),deliveryTarget:{...shipBinding},analysis});
 assert.equal(decision.decision_status,'COMPLETE',JSON.stringify(decision.reason));
 const version=run.read().version;
 const result=current(run);
 assert.deepEqual(Object.keys(result).sort(),['analysis','decision','owner','root','runId']);
 assert.equal(result.owner,'ship');assert.equal(result.root,f.r);assert.equal(result.runId,f.input.run_id);
 assert.deepEqual(result.decision,run.read().value.retro.decision);
 assert.deepEqual(result.decision.delivery_proof.target,shipBinding);
 assert.deepEqual(result.analysis,analysis);
 assert.equal(run.read().version,version,'nenhuma gravação');
});
test('AC14 currentRetro returns the Ship decision without binding unchanged',()=>{
 const f=fixture(),run=routeRun(f,'git'),analysis=productReport(f);
 recorded(run,{...shipInput(f),analysis});
 const result=current(run);
 assert.equal(Object.hasOwn(result.decision.delivery_proof,'target'),false);
 assert.deepEqual(result.decision,run.read().value.retro.decision);
});
test('AC14 currentRetro returns the local TDD analysis for a delivery: local handoff',()=>{
 const f=fixture(),run=routeRun(f,'local'),analysis=productReport(f);
 assert.equal(run.read().value.alignment.delivery,'local','FIXTURE_SETUP: handoff ajustado para entrega local');
 const decision=recorded(run,{...tddInput(f),analysis});
 assert.equal(decision.decision_status,'COMPLETE','FIXTURE_SETUP: triagem local completa');
 const version=run.read().version;
 const result=current(run);
 assert.equal(result.owner,'tdd');assert.deepEqual(result.analysis,analysis);assert.deepEqual(result.decision,decision);
 assert.equal(run.read().version,version);
});
test('AC14 currentRetro refuses a proof changed after the analysis with RETRO_DELIVERY_UNVERIFIED',()=>{
 const f=fixture(),run=routeRun(f,'git');
 recorded(run,{...shipInput(f),analysis:productReport(f)});
 const version=run.read().version;
 put(f.r,'.omp/state/review-source.txt','Original review changed');
 assert.equal(codeFrom(()=>current(run)),'RETRO_DELIVERY_UNVERIFIED');
 assert.equal(run.read().version,version);
});
for(const [delivery,input] of [['local',tddInput],['git',shipInput]]){
 test(`AC14 currentRetro refuses changed triage evidence alone for ${delivery} without writing`,()=>{
  const f=fixture(),run=routeRun(f,delivery),analysis=productReport(f);
  const evidence=proof(f.r,'.omp/state/triage.txt','Independent retrospective request');
  const decision=recorded(run,{...input(f),evidence:[evidence],analysis});
  assert.equal(decision.decision_status,'COMPLETE',JSON.stringify(decision.reason));
  assert.deepEqual(current(run).analysis,analysis);
  put(f.r,evidence.path,'Changed request after analysis');
  const before=tree(f.r);
  assert.equal(before[f.evidence.path],f.evidence.sha256,'fonte da análise intacta');
  assert.equal(codeFrom(()=>current(run)),'RETRO_DELIVERY_UNVERIFIED');
  assert.deepEqual(tree(f.r),before,'checkpoint e arquivos inalterados');
 });
 for(const [label,change] of [
  ['missing triggers on a required decision',{triggers:[]}],
  ['string triggers',{triggers:'requested,first_pilot'}],
  ['reordered triggers',{triggers:['first_pilot','requested']}],
  ['duplicate triggers',{triggers:['requested','requested','first_pilot']}],
  ['unknown trigger',{triggers:['requested','first_pilot','other']}],
  ['full trigger on a short route',{triggers:['full','requested','first_pilot']}],
  ['opt-out on a required decision',{opt_out:true}],
  ['unknown decision version',{schema_version:2}],
 ])test(`AC14 currentRetro refuses ${label} for ${delivery}`,()=>{
  const f=fixture(),run=routeRun(f,delivery);
  const decision=recorded(run,{...input(f),first_pilot:true,analysis:productReport(f)});
  assert.deepEqual(decision.triggers,['requested','first_pilot']);
  assert.deepEqual(current(run).decision,decision);
  const {version,value}=run.read();
  Object.assign(value.retro.decision,change);
  run.save(value,version);
  const before=tree(f.r);
  assert.equal(codeFrom(()=>current(run)),'RETRO_DELIVERY_UNVERIFIED');
  assert.deepEqual(tree(f.r),before);
 });
 test(`AC14 currentRetro refuses an invalid delivery target for ${delivery}`,()=>{
  const f=fixture(),run=routeRun(f,delivery);
  recorded(run,{...input(f),analysis:productReport(f)});
  const {version,value}=run.read();
  value.retro.decision.delivery_proof.target=delivery==='git'?{...shipBinding,repositoryId:0}:shipBinding;
  run.save(value,version);
  assert.equal(codeFrom(()=>current(run)),'RETRO_DELIVERY_UNVERIFIED');
 });
 test(`AC14 currentRetro distinguishes missing analysis from tampered required for ${delivery}`,()=>{
  const f=fixture(),run=routeRun(f,delivery);
  assert.equal(triage(run,input(f)).required,true);
  assert.equal(codeFrom(()=>current(run)),'RETRO_ANALYSIS_UNAVAILABLE');
  const {version,value}=run.read();
  value.retro.decision.required=false;
  run.save(value,version);
  const before=tree(f.r);
  assert.equal(codeFrom(()=>current(run)),'RETRO_DELIVERY_UNVERIFIED');
  assert.deepEqual(tree(f.r),before);
 });
 for(const opt_out of [false,true])test(`AC14 currentRetro preserves dispensation with opt_out=${opt_out} for ${delivery} and checks run identity`,()=>{
  const f=fixture(),run=routeRun(f,delivery);
  const decision=triage(run,{...input(f),requested:opt_out,opt_out});
  assert.equal(decision.required,false);
  assert.deepEqual(decision.triggers,opt_out?['requested']:[]);
  const before=tree(f.r),result=current(run);
  assert.deepEqual(result.decision,decision);
  assert.equal(Object.hasOwn(result,'analysis'),false);
  assert.deepEqual(tree(f.r),before);
  const {version,value}=run.read();
  value.retro.decision.run_id='other-run';
  run.save(value,version);
  assert.equal(codeFrom(()=>current(run)),'RETRO_DELIVERY_UNVERIFIED');
 });
}
test('AC23 historical analysis with an old category stays intact and is RETRO_SCOPE_INVALID',()=>{
 const f=fixture(),run=routeRun(f,'git');
 triage(run,shipInput(f));
 const {version,value}=run.read();
 const historical={...f.report,findings:[{...productFinding(f.evidence),category:'execution'}],proposals:[{...productProposal(f.evidence)}]};
 delete historical.proposals[0].target;
 run.save({...value,retro:{...value.retro,analysis:historical}},version);
 const saved=run.read();
 assert.equal(codeFrom(()=>current(run)),'RETRO_SCOPE_INVALID');
 assert.deepEqual(run.read(),saved,'análise histórica preservada sem regravação');
});

// Observe the real reader on local fixtures only. A diverted root must not even be stat'ed.
function observeAccess(paths, read){
 const accesses=[],methods=['lstatSync','statSync','realpathSync','readdirSync','openSync','readFileSync'];
 const originals=methods.map(name=>[name,fs[name]]);
 try{
  for(const [name,fn] of originals)fs[name]=new Proxy(fn,{apply(target,self,args){
   const file=args[0];
   if(typeof file==='string'&&paths.some(p=>file===p||file.startsWith(p+path.sep)))accesses.push(name);
   return Reflect.apply(target,self,args);
  }});
  const result=read();
  assert.deepEqual(accesses,[],'nenhum acesso por origem ou identidade divergente');
  return result;
 }finally{for(const [name,fn] of originals)fs[name]=fn;}
}
for(const [delivery,input] of [['local',tddInput],['git',shipInput]]){
 for(const field of ['root','runId'])for(const operation of ['triage','currentRetro']){
  test('AC14 '+operation+' rejects a different '+field+' before delivery I/O for '+delivery,()=>{
   const f=fixture(),run=routeRun(f,delivery),request=input(f);
   if(operation==='currentRetro'){
    recorded(run,{...request,analysis:productReport(f)});
    assert.deepEqual(current(run).analysis,productReport(f));
   }
   const {version,value}=run.read();
   value[field]=field==='root'?root():'different-run';
   run.save(value,version);
   const paths=field==='root'?[value.root]:['.omp','src','docs','tests'].map(p=>path.join(f.r,p));
   const before=tree(f.r);
   if(operation==='triage')assert.equal(observeAccess(paths,()=>triage(run,request)).decision_status,'INCOMPLETE');
   else assert.equal(observeAccess(paths,()=>codeFrom(()=>current(run))),'RETRO_ANALYSIS_UNAVAILABLE');
   assert.deepEqual(tree(f.r),before);
  });
 }
}

const betaBinding={host:'github.com',repositoryId:202,repository:'beta-org/beta'};
for(const [label,attested] of [['absent',undefined],['different',betaBinding],['different ID',{...shipBinding,repositoryId:202}]]){
 test('AC15 Ship refuses deliveryTarget when the independent context target is '+label,()=>{
  const f=fixture(attested),run=routeRun(f,'git'),before=tree(f.r);
  const result=triage(run,{...shipInput(f),deliveryTarget:shipBinding});
  assert.equal(result.decision_status,'INCOMPLETE');
  assert.deepEqual(tree(f.r),before);
 });
}
function operatorHome(){
 const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'retro-operator-'));
 roots.push(temporary);
 return fs.realpathSync.native(temporary);
}
const remote=(f,target)=>put(f.r,'.git/config','[remote "origin"]\n url = https://github.com/'+target.repository+'.git\n');
if(process.platform==='win32')test('AC14 Windows prepare reopens a local run begun with a different spelling of the native root',async()=>{
 const f=fixture(),native=fs.realpathSync.native(f.r),runId=f.input.run_id;
 const typed=path.join(path.dirname(native),path.basename(native).toUpperCase());
 const opened=fs.realpathSync(typed); // Same resolver used by the begin CLI.
 assert.notEqual(opened,native);
 assert.equal(fs.realpathSync.native(opened),native);
 const identity=p=>{const {dev,ino}=fs.statSync(p,{bigint:true});return {dev,ino};};
 assert.deepEqual(identity(typed),identity(native));
 const run=openRun(opened,runId);
 const {value:initial}=begin(run,opened,{
  runId,capacity:1,limit:5,allowedProviders:['synthetic'],options:[{provider:'synthetic',model:'fixture'}],
  demand:{goal:'Expose the fixture value',criteria:['Returns two'],risk:'low',delivery:'local'},
  tests:['tests/main.test.mjs'],sources:['src/main.mjs'],
 });
 assert.equal(run.read().value.root,opened);
 const source='export const answer=1+1;\n';
 put(opened,'src/main.mjs',source);
 const revision=jsonHash({...initial.baseline.files,'src/main.mjs':hash(source)});
 seedHandoff(run,{q:{revision,baseline:initial.baseline,changes:[{path:'src/main.mjs'}]}});
 const analysis={...productReport(f),delivery_revision:revision};
 recorded(run,{...tddInput(f),analysis});
 assert.deepEqual(current(run).analysis,analysis);
 remote(f,shipBinding);
 const before=tree(native);
 const result=await prepareRetroIssues({root:typed,runId},{home:operatorHome()});
 assert.equal(result.items[0]?.state,'AWAITING_APPROVAL',JSON.stringify(result));
 assert.deepEqual(tree(native),before);
});
test('AC15 changing both the checkpoint and remote to Beta is blocked before authorizeRead',async()=>{
 const f=fixture(shipBinding),run=routeRun(f,'git'),calls=[];
 const deps={home:operatorHome(),operator:{channel:()=>({interactive:true}),authorizeRead(){calls.push('authorizeRead');return null;}},
  github(){calls.push('github');throw Error('unexpected GitHub call');}};
 const request={root:f.r,runId:f.input.run_id,proposal:'P-1'};
 remote(f,shipBinding);
 recorded(run,{...shipInput(f),deliveryTarget:shipBinding,analysis:productReport(f)});
 const initial=await retroIssuesStatus(request,deps);
 assert.equal(initial.items[0]?.state,'AWAITING_APPROVAL',JSON.stringify(initial));
 const {version,value}=run.read();
 value.retro.decision.delivery_proof.target=betaBinding;
 run.save(value,version);
 remote(f,betaBinding);
 const before=tree(f.r);
 const result=await publishRetroIssue(request,deps);
 assert.deepEqual(calls,[]);
 assert.equal(result.error,'RETRO_DELIVERY_UNVERIFIED');
 assert.equal(codeFrom(()=>current(run)),'RETRO_DELIVERY_UNVERIFIED');
 assert.deepEqual(tree(f.r),before);
});
test('AC15 no Ship binding remains pending even if the quality report has a target',async()=>{
 const f=fixture(shipBinding),run=routeRun(f,'git');
 remote(f,shipBinding);
 recorded(run,{...shipInput(f),analysis:productReport(f)});
 assert.equal(Object.hasOwn(current(run).decision.delivery_proof,'target'),false);
 const result=await retroIssuesStatus({root:f.r,runId:f.input.run_id},{home:operatorHome()});
 assert.equal(result.items[0]?.code,'RETRO_TARGET_UNRESOLVED',JSON.stringify(result));
});
for(const [delivery,input] of [['local',tddInput],['git',shipInput]]){
 test('AC23 '+delivery+' preserves a legacy proposal ID with a bidi control only on replay',()=>{
  const f=fixture(),run=routeRun(f,delivery),request=input(f);
  const decision=triage(run,request);
  const {version,value}=run.read();
  const historical=productReport(f);
  historical.proposals[0].id='P-\u202E1';
  assert.throws(()=>triage(run,{...request,analysis:historical}),/Invalid or duplicate proposal/);
  delete historical.proposals[0].target;
  value.retro.analysis=historical;
  run.save(value,version);
  const before=tree(f.r);
  assert.deepEqual(triage(run,request),decision);
  assert.throws(()=>triage(run,{...request,analysis:historical}),/product scope/);
  assert.equal(codeFrom(()=>current(run)),'RETRO_SCOPE_INVALID');
  assert.deepEqual(tree(f.r),before);
 });
 test('AC23 repeated '+delivery+' triage preserves legacy analysis but rechecks its evidence',()=>{
  const f=fixture(),run=routeRun(f,delivery),request=input(f);
  const decision=triage(run,request);
  const {version,value}=run.read();
  const historical=productReport(f);
  historical.findings[0].category='execution';
  delete historical.proposals[0].target;
  const separate=proof(f.r,'.omp/state/legacy.txt','Historical proposal evidence');
  historical.proposals[0].evidence=[separate];
  value.retro.analysis=historical;
  run.save(value,version);
  const before=tree(f.r);
  assert.deepEqual(triage(run,request),decision);
  assert.throws(()=>triage(run,{...request,analysis:historical}),/product scope/);
  assert.throws(()=>triage(run,{...request,reason:'Different decision'}),/different evidence or decision/);
  assert.equal(codeFrom(()=>current(run)),'RETRO_SCOPE_INVALID');
  assert.deepEqual(tree(f.r),before);
  put(f.r,separate.path,'Altered');
  assert.throws(()=>triage(run,request),/proof hash mismatch/);
  assert.equal(run.read().version,version+1);
 });
}
