// Read-only retrospective control. Commands in descriptions are never evaluated.
import {createHash} from 'node:crypto';
import {issuePreview} from './issues.mjs';
import {readQualityFile, validateQuality} from '../../tdd-orchestrator/lib/quality.mjs';

const HASH = /^[a-f0-9]{64}$/;
const FLAGS = ['requested','opt_out','first_pilot','significant_failure','significant_rework','user_unblock'];
const TRIGGERS = ['full', ...FLAGS.filter(k => k !== 'opt_out')];
const INPUT = ['run_id','delivery_report','route','reason','evidence','expectedContextDigest',...FLAGS];
const DECISION = ['schema_version','run_id','delivery_revision','delivery_report','context_digest','opt_out','delivery_status','decision_status','required','triggers','reason','evidence','errors'];
const REPORT = ['run_id','delivery_revision','status','sources','findings','proposals','limitations','next_action'];
const text = v => typeof v === 'string' && v.trim().length > 0;
const id = v => text(v) && v === v.trim() && !/[\x00-\x1f\x7f]/.test(v);
export const validProposalId = value => text(value) && value === value.trim() && !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(value);
const hash = v => typeof v === 'string' && HASH.test(v);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const message = e => e instanceof Error ? e.message : 'Invalid retrospective data';
const requireValue = (condition, label) => { if (!condition) throw Error(label); };

// Reject active properties, non-JSON values, decorated arrays and cyclic inputs
// before inspecting caller data. No normalization changes their meaning.
export function assertRetroJSON(value, ancestors = new Set()) {
  if (value === null || ['string','boolean'].includes(typeof value)) return;
  if (typeof value === 'number' && Number.isFinite(value)) return;
  requireValue(value && typeof value === 'object' && !ancestors.has(value), 'Acyclic JSON data required');
  requireValue(Array.isArray(value) ? Object.getPrototypeOf(value) === Array.prototype : [Object.prototype,null].includes(Object.getPrototypeOf(value)), 'Plain JSON objects and arrays required');
  requireValue(!Object.getOwnPropertySymbols(value).length, 'Symbol properties refused');
  requireValue(Object.getOwnPropertyNames(value).length === Object.keys(value).length + (Array.isArray(value) ? 1 : 0), 'Hidden properties refused');
  if (Array.isArray(value)) requireValue(Object.keys(value).length === value.length, 'Dense undecorated arrays required');
  ancestors.add(value);
  try {
    for (const key of Object.keys(value)) {
      const descriptor = Object.getOwnPropertyDescriptor(value,key);
      requireValue(Object.hasOwn(descriptor,'value'), 'Accessor properties refused');
      assertRetroJSON(descriptor.value,ancestors);
    }
  } finally { ancestors.delete(value); }
}
function closed(value, keys, optional = []) {
  requireValue(value !== null && typeof value === 'object' && !Array.isArray(value), 'Object required');
  requireValue(Object.keys(value).every(k => keys.includes(k) || optional.includes(k)) && keys.every(k => Object.hasOwn(value,k)), 'Missing or unknown object fields');
}
function relative(file) {
  return text(file) && !file.includes('\\') && !/[:\x00-\x1f\x7f]/.test(file) &&
    file.split('/').every(p => p && p !== '.' && p !== '..' && p === p.trim() && !p.endsWith('.') && p.toLowerCase() !== '.git');
}
function proofs(root, values, label) {
  requireValue(Array.isArray(values) && values.length > 0, `${label}: nonempty proofs required`);
  for (const proof of values) {
    closed(proof,['path','sha256']);
    requireValue(relative(proof.path) && hash(proof.sha256), `${label}: canonical path and lowercase SHA256 required`);
    requireValue(sha(readQualityFile(root,proof.path)) === proof.sha256, `${label}: proof hash mismatch`);
  }
}
function delivery(root, file, runId, expected) {
  requireValue(relative(file) && id(runId) && hash(expected), 'Delivery path, run and independent context digest required');
  const bytes = readQualityFile(root,file);
  const report = JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,''));
  const result = validateQuality(root,report,{stage:'delivery',expectedContextDigest:expected});
  requireValue(result.ok, `Delivery validation failed: ${result.errors.join('; ')}`);
  requireValue(report.context?.run_id === runId && hash(report.revision), 'Delivery run or revision mismatch');
  requireValue(bytes.equals(readQualityFile(root,file)), 'Delivery changed during validation');
  return report.revision;
}

export function checkTriageEvidence(root, route, request) {
  assertRetroJSON(request);
  closed(request,['reason','evidence',...FLAGS]);
  requireValue(FLAGS.every(k => typeof request[k] === 'boolean'), 'All retrospective flags must be explicit booleans');
  requireValue(['full','short'].includes(route) && text(request.reason), 'Valid route and descriptive reason required');
  proofs(root,request.evidence,'Decision evidence');
  return TRIGGERS.filter(k => k === 'full' ? route === 'full' : request[k]);
}

/** Revalidate the delivery and decide whether retrospective analysis is required. */
export function triageRetro(root,input) {
  const decision = {schema_version:1,run_id:null,delivery_revision:null,delivery_report:null,
    context_digest:null,opt_out:null,delivery_status:'UNKNOWN',decision_status:'INCOMPLETE',
    required:null,triggers:[],reason:'Retrospective triage is incomplete.',evidence:[],errors:[]};
  try {
    // Preserve only safe diagnostic values even when another required field fails.
    if (input && typeof input === 'object' && !Array.isArray(input)) {
      const own = key => Object.getOwnPropertyDescriptor(input,key)?.value;
      if (id(own('run_id'))) decision.run_id = own('run_id');
      if (relative(own('delivery_report'))) decision.delivery_report = own('delivery_report');
      if (typeof own('opt_out') === 'boolean') decision.opt_out = own('opt_out');
    }
    assertRetroJSON(input);
    closed(input,INPUT);
    requireValue(id(input.run_id) && relative(input.delivery_report), 'Valid run_id and delivery_report required');
    requireValue(hash(input.expectedContextDigest), 'Independent expectedContextDigest required');
    const {run_id,delivery_report,route,expectedContextDigest,...request}=input;
    const triggers = checkTriageEvidence(root,route,request);
    const revision = delivery(root,input.delivery_report,input.run_id,input.expectedContextDigest);
    decision.delivery_revision = revision;
    decision.context_digest = input.expectedContextDigest;
    decision.triggers = triggers;
    decision.reason = input.reason;
    decision.evidence = input.evidence.map(p => ({...p}));
    decision.delivery_status = 'PASS';
    decision.decision_status = 'COMPLETE';
    decision.required = !input.opt_out && decision.triggers.length > 0;
  } catch (error) { decision.errors.push(message(error)); }
  return decision;
}

function portableRecommendation(proposal) {
  const {id,priority,success_criterion}=proposal;
  // Only the filter and title are needed. No issue or marker is registered.
  const preview=issuePreview(proposal,'0'.repeat(32));
  if (!preview.ok) return {id,priority,code:preview.code,nextAction:'Revisar em privado.'};
  return {id,priority,title:preview.title,success_criterion,
    nextAction:'Confirmar o destino, verificar duplicidades com leitura autorizada e pedir decisão individual.'};
}

/** Validate an analysis against a complete required decision and current sources. */
export function validateRetro(root,decision,report,options) {
  try {
    for (const value of [decision,report,options]) assertRetroJSON(value);
    closed(options,['expectedContextDigest']);
    requireValue(hash(options.expectedContextDigest), 'Independent expectedContextDigest required');
    closed(decision,DECISION);
    requireValue(decision.schema_version === 1 && decision.decision_status === 'COMPLETE' && decision.delivery_status === 'PASS' && decision.required === true && decision.opt_out === false, 'Complete required decision with delivery PASS required');
    requireValue(id(decision.run_id) && hash(decision.delivery_revision) && hash(decision.context_digest) && relative(decision.delivery_report) && text(decision.reason), 'Invalid decision identity or reason');
    requireValue(Array.isArray(decision.errors) && decision.errors.length === 0, 'Complete decision cannot contain errors');
    requireValue(Array.isArray(decision.triggers) && decision.triggers.length > 0 && decision.triggers.every((k,i,a) => TRIGGERS.includes(k) && (i === 0 || TRIGGERS.indexOf(a[i-1]) < TRIGGERS.indexOf(k))), 'Triggers must be unique and in canonical order');
    requireValue(decision.context_digest === options.expectedContextDigest, 'Decision context mismatch');
    const revision = delivery(root,decision.delivery_report,decision.run_id,options.expectedContextDigest);
    requireValue(revision === decision.delivery_revision, 'Decision revision mismatch');
    proofs(root,decision.evidence,'Decision evidence');
    checkAnalysis(root, decision, report);
    const result={ok:true,errors:[]};
    if (report.proposals.length) result.followUp={items:report.proposals.map(portableRecommendation)};
    return result;
  } catch (error) { return {ok:false,errors:[message(error)]}; }
}

/**
 * Every finding and proposal belongs to the delivered product: findings declare
 * `category: "product"` and proposals declare `target: "product"`. The declaration
 * is necessary, not sufficient; the coordinator checks the meaning against the
 * product evidence. No word list decides relevance.
 */
export function checkProductScope(report) {
  requireValue(report !== null && typeof report === 'object' && !Array.isArray(report), 'Analysis outside product scope: report object required');
  for (const field of ['findings','proposals'])
    requireValue(!Object.hasOwn(report,field) || Array.isArray(report[field]), `Analysis outside product scope: ${field} array required`);
  for (const finding of report.findings ?? [])
    requireValue(finding !== null && typeof finding === 'object' && finding.category === 'product', 'Finding outside product scope: category product required');
  for (const proposal of report.proposals ?? [])
    requireValue(proposal !== null && typeof proposal === 'object' && Object.hasOwn(proposal,'target') && proposal.target === 'product', 'Proposal outside product scope: target product required');
}

export function checkAnalysis(root, decision, report) {
  verifyAnalysis(root, decision, report, false);
}

// Only for replaying an unchanged triage without a new report. The old decision
// may be returned, but the stored report never becomes eligible for publication.
export function checkStoredAnalysis(root, decision, report) {
  verifyAnalysis(root, decision, report, true);
}

function verifyAnalysis(root, decision, report, stored) {
  assertRetroJSON(report);
  requireValue(decision.decision_status === 'COMPLETE' && decision.required === true, 'Complete required triage before analysis');
  closed(report,REPORT);
  requireValue(report.status === 'COMPLETE' && report.run_id === decision.run_id && report.delivery_revision === decision.delivery_revision, 'Complete analysis for current run and revision required');
  proofs(root,report.sources,'Report sources');
  requireValue(Array.isArray(report.findings), 'Findings array required');
  const legacy = stored && Array.isArray(report.proposals) &&
    report.proposals.every(proposal => proposal && !Object.hasOwn(proposal,'target'));
  if (!legacy) checkProductScope(report);
  const categories = legacy ? ['product','environment','instruction','execution'] : ['product'];
  for (const finding of report.findings) {
    closed(finding,['category','evidence','consequence','cause'],['recurrence']);
    requireValue(categories.includes(finding.category) && text(finding.consequence) && text(finding.cause) && (!Object.hasOwn(finding,'recurrence') || text(finding.recurrence)), 'Invalid finding category or description');
    proofs(root,finding.evidence,'Finding evidence');
  }
  requireValue(Array.isArray(report.proposals) && report.proposals.length <= 3, 'At most three proposals allowed');
  const proposalId = legacy ? id : validProposalId;
  const seen = new Set();
  for (const proposal of report.proposals) {
    closed(proposal,['id','evidence','action','priority','success_criterion',...(legacy ? [] : ['target'])]);
    requireValue(proposalId(proposal.id) && !seen.has(proposal.id) && text(proposal.action) && text(proposal.success_criterion) && ['high','medium','low'].includes(proposal.priority), 'Invalid or duplicate proposal');
    seen.add(proposal.id);
    proofs(root,proposal.evidence,'Proposal evidence');
  }
  requireValue(Array.isArray(report.limitations) && report.limitations.every(text) && text(report.next_action), 'Descriptive limitations and next_action required');
}
