// Portable, read-only checks for the existing documentation/security gates.
// A report records human review; this module does not perform that review or run commands.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const OMIT = new Set(['.git', '.omp', 'node_modules']);
const HASH = /^[a-f0-9]{64}$/;
const text = v => typeof v === 'string' && v.trim().length > 0;
// Diagnostics must not coerce malformed JSON while inspecting other fields.
const diagnosticLabel = value => typeof value === 'string' ? value : '<invalid>';
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const missing = (value, ...keys) => value == null || (object(value) && keys.some(key => value[key] == null));
// Classify the inputs to this check, independently of the first v1 diagnostic.
const fieldCause = (value, ...keys) => missing(value, ...keys) ? 'missing' : 'rejected';
const hash = data => createHash('sha256').update(data).digest('hex');
const digest = files => hash(JSON.stringify(Object.fromEntries(Object.entries(files).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0))));
const factoryRunPath = file => file === '.factory/runs' || file.startsWith('.factory/runs/');

function canonical(file) {
  if (!text(file) || file.includes('\\') || /[:\x00-\x1f\x7f]/.test(file) || path.posix.isAbsolute(file)) throw Error('invalid relative path');
  if (file.split('/').some(p => !p || p === '.' || p === '..' || p !== p.trim() || p.endsWith('.'))) throw Error('invalid path segment');
  if (file.split('/').some(p => p.toLowerCase() === '.git')) throw Error('Git internal path refused');
  return file;
}

// Only the named proof envelopes are omitted. Nested decisions remain JSON data.
function canonicalJSON(value, ancestors = new Set()) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'object' || ancestors.has(value)) throw Error('context requires finite, acyclic JSON');
  if (!Array.isArray(value) && ![Object.prototype, null].includes(Object.getPrototypeOf(value))) throw Error('context requires plain JSON objects');
  ancestors.add(value);
  try {
    if (Object.getOwnPropertySymbols(value).length) throw Error('context cannot contain symbol keys');
    if (Array.isArray(value)) {
      if (Object.keys(value).length !== value.length) throw Error('context cannot contain sparse or decorated arrays');
      return Array.from(value, item => canonicalJSON(item, ancestors));
    }
    return Object.fromEntries(Object.keys(value).sort().map(key => {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!('value' in descriptor)) throw Error('context cannot contain accessors');
      return [key, canonicalJSON(descriptor.value, ancestors)];
    }));
  } finally { ancestors.delete(value); }
}

export function qualityContextDigest(report) {
  if (!object(report) || !object(report.baseline) || !object(report.security)) throw Error('complete quality context report required');
  const omit = value => {
    if (!object(value)) throw Error('context metadata must be an object');
    return Object.fromEntries(Object.entries(value).filter(([key]) => key !== 'evidence' && key !== 'context_digest'));
  };
  const review = report.review === undefined ? {} : report.review;
  return hash(JSON.stringify(canonicalJSON({
    schema_version: report.schema_version, baseline: { digest: report.baseline.digest }, revision: report.revision,
    context: report.context, changes: report.changes, documentation: report.documentation,
    security: { ...report.security, checks: report.security.checks?.map(omit), findings: report.security.findings?.map(omit) },
    review: omit(review),
  })));
}

function rootPath(root) {
  if (!text(root)) throw Error('project root required');
  const resolved = path.resolve(root);
  const stat = fs.lstatSync(resolved, { bigint: true });
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw Error('root must be a real directory');
  if (fs.realpathSync(resolved).toLowerCase() !== resolved.toLowerCase()) throw Error('root has redirected ancestors');
  return resolved;
}

function inspectRegular(root, file) {
  canonical(file);
  let current = root;
  const identities = [fs.lstatSync(root, { bigint: true })];
  if (!identities[0].isDirectory() || identities[0].isSymbolicLink()) throw Error('root identity changed');
  const parts = file.split('/');
  for (const [i, part] of parts.entries()) {
    const aliases = fs.readdirSync(current).filter(name => name.toLowerCase() === part.toLowerCase());
    if (aliases.length !== 1 || aliases[0] !== part) throw Error(`colliding or noncanonical path: ${file}`);
    current = path.join(current, part);
    const stat = fs.lstatSync(current, { bigint: true });
    identities.push(stat);
    if (stat.isSymbolicLink()) throw Error(`link refused: ${file}`);
    if (i < parts.length - 1 ? !stat.isDirectory() : !stat.isFile() || stat.nlink !== 1n) throw Error(`not a single regular file: ${file}`);
  }
  const real = fs.realpathSync(current);
  const rel = path.relative(root, real);
  if (rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) throw Error(`outside project: ${file}`);
  return { absolute: current, identities };
}

function regular(root, file) { return inspectRegular(root, file).absolute; }

const sameIdentity = (a, b) => a.dev === b.dev && a.ino === b.ino && a.nlink === b.nlink;

// A pathname check alone is not permission to read. Pin the file descriptor,
// compare identity, and recheck every ancestor before reading any bytes.
// This is bounded Node filesystem validation, not an OS-wide sandbox claim.
export function readQualityFile(projectRoot, file) {
  const root = rootPath(projectRoot);
  const preflight = inspectRegular(root, file);
  const { absolute, identities } = preflight;
  const before = identities.at(-1);
  const recheck = () => {
    rootPath(root);
    const current = inspectRegular(root, file);
    if (current.identities.length !== identities.length || current.identities.some((stat, i) => !sameIdentity(identities[i], stat))) throw Error(`path identity changed: ${file}`);
  };
  let fd;
  try {
    fd = fs.openSync(absolute, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0) | (fs.constants.O_NONBLOCK ?? 0));
    const opened = fs.fstatSync(fd, { bigint: true });
    if (!opened.isFile() || opened.nlink !== 1n || !sameIdentity(before, opened)) throw Error(`file identity changed before read: ${file}`);
    recheck();
    const bytes = fs.readFileSync(fd);
    const after = fs.fstatSync(fd, { bigint: true });
    recheck();
    if (!sameIdentity(opened, after) || opened.size !== after.size || opened.mtimeNs !== after.mtimeNs || opened.ctimeNs !== after.ctimeNs) throw Error(`file changed during read: ${file}`);
    return bytes;
  } finally { if (fd !== undefined) fs.closeSync(fd); }
}

const parseQualityJSON = bytes => JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/, ''));

export function readQualityJSON(root, file) {
  return parseQualityJSON(readQualityFile(root, file));
}

export function readQualityContext(root, file, report, reportPath) {
  return contextFromJSON(file, report, reportPath, readQualityJSON(root, file));
}

function contextFromJSON(file, report, reportPath, value, { includeCause = false, losses, rejected } = {}) {
  canonical(file);
  // Keep the first v1 diagnostic while inspecting any distinct context.
  const checks = report?.security?.checks;
  let firstError;
  if (report == null || (includeCause && !object(report)) || (checks != null && !Array.isArray(checks))) {
    firstError = Error('invalid quality report', includeCause ? { cause: fieldCause(report) } : undefined);
  } else if (checks?.some(check => check == null)) {
    firstError = Error('security check required', includeCause ? { cause: 'missing' } : undefined);
  }
  // Finding evidence must be distinct from the context, but remains eligible as a receipt source.
  const findings = report?.security?.findings;
  const findingPaths = Array.isArray(findings) ? findings.map(finding => finding?.evidence?.path) : [];
  if (proofArtifactPaths(report, [reportPath, ...findingPaths]).has(file.toLowerCase())) {
    throw firstError ?? Error('independent quality context must not be report or receipt', includeCause ? { cause: 'mismatch' } : undefined);
  }
  const fields = { schema_version: version => version === 1, context_digest: digestField };
  const violation = groupCause(value, fields);
  const extra = object(value) && Object.keys(value).some(key => !Object.hasOwn(fields, key));
  if (violation || extra) {
    // A missing field takes diagnostic precedence even when another rule fails.
    if (losses) losses.common = true;
    if (rejected && (violation === 'rejected' || extra)) rejected.common = true;
    const cause = fieldCause(value, ...Object.keys(fields));
    firstError ??= Error('invalid independent quality context', includeCause ? { cause } : undefined);
  }
  if (firstError) throw firstError;
  return value.context_digest;
}

const proofReads = () => ({ hashes: new Map(), conflicted: false });

function recordProof(proofs, file, bytes) {
  const sha256 = hash(bytes);
  if (proofs.hashes.has(file) && proofs.hashes.get(file) !== sha256) {
    // Keep the first hash for the final comparison, even after A/B/A.
    proofs.conflicted = true;
    throw Error(`proof changed during validation: ${file}`);
  }
  proofs.hashes.set(file, sha256);
  return sha256;
}

function revalidateProofs(root, proofs, onLosses) {
  let stable = false;
  try {
    for (const [file, sha256] of proofs.hashes) {
      if (hash(readQualityFile(root, file)) !== sha256) throw Error(`proof changed during validation: ${file}`);
    }
    stable = !proofs.conflicted;
    return stable;
  } finally {
    // A first diagnostic may still be valid for refusal. Signal separately
    // that it cannot stand in for evidence of a loss in this decision.
    if (!stable) onLosses?.onUnavailable?.();
  }
}

function proofReference(value) {
  return object(value) && typeof value.path === 'string' && typeof value.sha256 === 'string' && HASH.test(value.sha256);
}

const documentationKeys = ['catalog', 'specification', 'guide', 'history'];
const documentationFields = Object.fromEntries(documentationKeys.map(key => [key, validPath]));
const changeLists = ['features', 'acceptance', 'tests', 'docs'];
const requiredChecks = risk => ['secrets', 'dependencies', ...(risk === 'high' ? ['threat-model'] : [])];
const criterionFields = { id: text, description: text, type: value => ['behavioral', 'normative'].includes(value) };
const instructionsPresent = context => Array.isArray(context.instructions) &&
  (context.instructions.length > 0 || text(context.instructions_rationale));
const evidenceFields = value => proofReference(value) && text(value.path);
const supportedReport = report => object(report) && report.schema_version === 1;
const riskCause = security => groupCause(security, {
  risk: value => ['low', 'medium', 'high'].includes(value), rationale: text,
});
// Missing fields prevent approval, but only the checks that need them.
// A present invalid field independently establishes rejection.
function groupCause(value, rules) {
  if (!object(value)) return fieldCause(value);
  let cause;
  for (const [key, valid] of Object.entries(rules)) {
    if (value[key] == null) cause = 'missing';
    else if (!valid(value[key])) return 'rejected';
  }
  return cause;
}

const affirmative = value => value === true;
const semanticCause = review => groupCause(review, {
  documentation_current: affirmative, security_reviewed: affirmative,
});
function independenceCause(review) {
  const cause = groupCause(review, { author: text, reviewer: text, independent: affirmative });
  if (text(review?.author) && text(review?.reviewer) &&
      review.author.trim().toLowerCase() === review.reviewer.trim().toLowerCase()) return 'rejected';
  return cause;
}

// Keep v1 diagnostics in order. Withdrawal runs the same checks without a
// checkout, replacing receipt and evidence reads with structural checks.
function checkContext(context, reject, evidence) {
  canonicalJSON(context);
  const identity = groupCause(context, { run_id: text, purpose: text });
  if (identity) reject('context run_id and purpose required', identity);
  if (!object(context.environment) || !Object.keys(context.environment).length) reject('context environment required', fieldCause(context.environment));
  const criteria = new Set();
  if (!Array.isArray(context.criteria) || !context.criteria.length) reject('context criteria required', fieldCause(context.criteria));
  for (const criterion of Array.isArray(context.criteria) ? context.criteria : []) {
    const cause = groupCause(criterion, criterionFields);
    const duplicate = text(criterion?.id) && criteria.has(criterion.id);
    if (cause || duplicate) reject('invalid or duplicate context criterion', duplicate ? 'rejected' : cause);
    if (text(criterion?.id)) criteria.add(criterion.id);
  }
  if (!instructionsPresent(context)) reject('context instructions or explicit absence rationale required',
    fieldCause(Array.isArray(context.instructions) ? context.instructions_rationale : context.instructions));
  for (const instruction of Array.isArray(context.instructions) ? context.instructions : []) evidence(instruction, 'context instruction');
}

function documentationUpdated(docs, delta, current) {
  if (docs == null) return false;
  if (!Array.isArray(docs)) return undefined;
  for (const doc of docs) {
    // Preserve v1 short-circuit order without throwing on a non-text reference.
    if (typeof doc !== 'string') return undefined;
    const file = doc.split('#')[0];
    if (delta.has(file) && current.files[file]) return true;
  }
  return false;
}

function checkChanges(changes, reject, {
  delta, current, deltaError, fail, checkReference = canonical, referenceError = (file, message) => reject(message, fieldCause(file)),
} = {}) {
  const seen = new Set();
  let missingPath = false;
  if (!Array.isArray(changes)) reject('changes inventory required', fieldCause(changes));
  for (const change of Array.isArray(changes) ? changes : []) {
    if (missing(change, 'path')) missingPath = true;
    if (!object(change)) { reject('invalid change', fieldCause(change)); continue; }
    const label = diagnosticLabel(change.path);
    if (!validPath(change.path)) {
      reject('invalid change path', fieldCause(change.path));
      if (delta) continue; // Only the structural pass can proceed without a path.
    } else {
      if (seen.has(change.path)) reject(`duplicate change: ${label}`);
      seen.add(change.path);
      if (delta && !delta.has(change.path)) deltaError(`change not in delta: ${label}`);
    }
    const cause = groupCause(change, { impact: value => ['functional', 'none'].includes(value), reason: text });
    if (cause) reject(`impact and reason required: ${label}`, cause);
    for (const field of changeLists) {
      const values = change[field];
      if (!Array.isArray(values) || values.some(v => !text(v))) {
        const malformed = Array.isArray(values) ? values.some(v => v != null && !text(v)) : values != null;
        reject(`${label}: ${field} must be strings`, malformed ? 'rejected' : 'missing');
      }
      if (change.impact === 'functional' && !values?.length) reject(`${label}: functional ${field} required`, fieldCause(values));
    }
    for (const field of ['tests', 'docs']) for (const ref of Array.isArray(change[field]) ? change[field] : []) {
      const file = typeof ref === 'string' ? ref.split('::')[0].split('#')[0] : ref;
      try { checkReference(file); }
      catch { referenceError(file, `${label}: invalid ${field} reference: ${diagnosticLabel(ref)}`); }
    }
    if (delta && change.impact === 'functional') {
      const updated = documentationUpdated(change.docs, delta, current);
      if (updated === undefined) fail('inconclusive', `${label}: cannot compare functional documentation`);
      else if (!updated) deltaError(`${label}: functional documentation not updated`, fieldCause(change.docs));
    }
  }
  // An absent path leaves coverage unknown for otherwise unmatched files.
  if (delta) for (const file of delta) if (!seen.has(file)) {
    deltaError(`unclassified change: ${file}`, missingPath ? 'missing' : fieldCause(changes));
  }
}

function checkSecurity(security, reject, checkReceipt, evidence, structural = false) {
  const checks = security?.checks;
  if (!Array.isArray(checks)) reject('security checks required', fieldCause(checks));
  const checkIds = new Set();
  for (const check of Array.isArray(checks) ? checks : []) {
    if (!object(check) || !['secrets', 'dependencies', 'threat-model'].includes(check.id) || checkIds.has(check.id)) {
      reject('invalid or duplicate security check', fieldCause(check, 'id'));
      // A missing ID prevents receipt reads, not inspection of the fields.
      if (!structural || !object(check)) continue;
    } else checkIds.add(check.id);
    const label = diagnosticLabel(check.id);
    const cause = groupCause(check, { status: value => ['PASS', 'NA'].includes(value), method: text });
    if (cause) reject(`${label}: security status/method required`, cause);
    if (check.status === 'NA' && (!text(check.reason) || /(?:unavailable|not installed|missing tool|indispon[ií]vel|n[aã]o instalad|sem ferramenta)/i.test(check.reason))) reject(`${label}: NA needs content-based reason, not missing tool`, fieldCause(check.reason));
    if (check.id === 'threat-model' && security.risk === 'high' && check.status !== 'PASS') reject('high risk threat-model must PASS', fieldCause(check.status));
    checkReceipt(check, label);
  }
  for (const id of requiredChecks(security?.risk)) if (!checkIds.has(id)) reject(`missing security check: ${id}`, 'missing');
  if (!Array.isArray(security?.findings)) reject('security findings array required', fieldCause(security?.findings));
  const findingIds = new Set();
  for (const finding of Array.isArray(security?.findings) ? security.findings : []) {
    const cause = groupCause(finding, {
      id: text, severity: value => ['critical', 'high', 'medium', 'low'].includes(value),
      status: value => ['open', 'fixed'].includes(value),
    });
    const duplicate = text(finding?.id) && findingIds.has(finding.id);
    if (cause || duplicate) {
      reject('invalid security finding', duplicate ? 'rejected' : cause);
      if (!structural || !object(finding)) continue;
    }
    if (text(finding.id)) findingIds.add(finding.id);
    const label = diagnosticLabel(finding.id);
    if (finding.status === 'open' && ['critical', 'high'].includes(finding.severity)) reject(`blocking security finding: ${label}`);
    evidence(finding.evidence, `finding ${label}`);
  }
}

function validPath(file) {
  try { canonical(file); return true; } catch { return false; }
}

const digestField = value => typeof value === 'string' && HASH.test(value);
const evidenceCause = value => groupCause(value, { path: validPath, sha256: digestField });
const receiptDigestCause = owner => groupCause(owner, { revision: digestField, context_digest: digestField });

export function hasQualityReview(review, rejected = undefined) {
  const causes = [independenceCause(review), semanticCause(review), evidenceCause(review?.evidence), receiptDigestCause(review)];
  if (rejected && causes.includes('rejected')) rejected.review = true;
  return !causes.some(Boolean);
}

export function hasQualityMaterial(report, rejected = undefined) {
  let valid = true;
  const commonFailure = (_, category = 'rejected') => {
    valid = false;
    if (rejected && category === 'rejected') rejected.common = true;
  };
  const collect = cause => {
    if (cause) commonFailure(null, cause);
  };
  const evidence = value => collect(evidenceCause(value));
  if (!supportedReport(report)) collect(fieldCause(report, 'schema_version'));
  if (!object(report)) return false;
  const { baseline, context, changes, documentation, security } = report;
  // Inspect each envelope independently in both copies. No checkout, digest
  // comparison or receipt read is required to reject a malformed field.
  if (!digestField(report.revision)) collect(fieldCause(report.revision));
  snapshot(baseline, commonFailure, true);
  collect(groupCause(documentation, documentationFields));
  collect(riskCause(security));
  checkSecurity(security, commonFailure, check => {
    evidence(check.evidence);
    collect(receiptDigestCause(check));
  }, evidence, true);
  checkChanges(changes, commonFailure);
  if (!object(context)) collect(fieldCause(context));
  else {
    collect(groupCause(context.environment, { branch: value => text(value) && value.trim() === value }));
    try { checkContext(context, commonFailure, evidence); }
    catch { commonFailure('invalid JSON context'); }
  }
  return valid;
}

function artifactRole(value) {
  if (!object(value)) return null;
  if (value.schema_version === 1 && object(value.baseline) && object(value.context) && object(value.security) && object(value.review)) return 'quality report';
  if (value.schema_version === 1 && typeof value.context_digest === 'string' && Object.keys(value).every(key => ['schema_version', 'context_digest'].includes(key))) return 'quality context';
  const controlReceipt = proofReference(value.source) &&
    HASH.test(value.revision) && HASH.test(value.context_digest);
  return controlReceipt ? 'receipt' : null;
}

function proofArtifactPaths(report, extra = []) {
  const checks = report?.security?.checks;
  return new Set([
    ...extra,
    report?.review?.evidence?.path,
    ...(Array.isArray(checks) ? checks : []).map(check => check?.evidence?.path),
  ].filter(text).map(file => file.toLowerCase()));
}

// Internal consumer seam: fingerprint the exact bytes used by this validation,
// not a separately reread/reconstructed graph. This is distinct from context.
export function validateQualityReportFile(root, reportPath, contextPath, stage = 'delivery',
  { includeCause = false, onLosses } = {}) {
  const proofs = proofReads();
  const read = file => {
    if (includeCause) {
      try { canonical(file); }
      catch (error) { throw Error(error.message, { cause: file == null ? 'missing' : 'rejected' }); }
    }
    return readQualityFile(root, file);
  };
  const reportBytes = read(reportPath);
  recordProof(proofs, reportPath, reportBytes);
  const report = parseQualityJSON(reportBytes);
  const rejected = onLosses ? { common: false, review: false } : undefined;
  const losses = onLosses ? {
    common: !hasQualityMaterial(report, rejected),
    review: !hasQualityReview(report?.review, rejected),
  } : undefined;
  let expectedContextDigest;
  try {
    const contextBytes = read(contextPath);
    recordProof(proofs, contextPath, contextBytes);
    expectedContextDigest = contextFromJSON(contextPath, report, reportPath, parseQualityJSON(contextBytes), {
      includeCause, losses, rejected,
    });
  } catch (error) {
    // The context alone can establish a loss. Recheck all consumed bytes
    // before the caller can use either the observations or the first cause.
    if (losses) {
      let stable;
      try { stable = revalidateProofs(root, proofs, onLosses); }
      catch { throw error; }
      losses.common ||= error.cause === 'missing' || error.cause === 'rejected';
      rejected.common ||= error.cause === 'rejected';
      if (stable && (losses.common || losses.review)) onLosses(losses, rejected);
    }
    throw error;
  }
  // Structural absence can coexist with a refusal from a different origin.
  // Publish both observations only after revalidating the consumed bytes.
  const validation = validateQualityInternal(root, report, {
    stage,
    includeCause,
    losses,
    rejected,
    expectedContextDigest,
    forbiddenPaths: [reportPath, contextPath],
  }, proofs);
  // The report must remain the exact artifact that was consumed through the
  // validation decision, not merely the object parsed before context loading.
  const stable = revalidateProofs(root, proofs, onLosses);
  // The v1 default cause also covers diagnostics without a proven loss.
  // Supply the empty result in that case instead of blaming both controls.
  if (stable && losses && (losses.common || losses.review || validation.cause === 'rejected')) {
    onLosses(losses, rejected);
  }
  return { ...validation, report: validation.ok ? report : null, proofDigest: validation.ok ? digest(Object.fromEntries(proofs.hashes)) : null };
}

// Bounded README navigation adapted from OpenBot-Skill-Workflow/quality-control.mjs.
// Source SHA256: a2b580b0ec08e49341f8659c192dbaffaf3fc3ba5041ae50e6e9936ab46d2e71; only Markdown extraction is reused.
// Files remain subject to this module's pinned-FD confinement, never the source engine.
const markdownEscape=(text,i)=>{const c=text.charCodeAt(i+1);return text[i]==='\\'&&((c>=33&&c<=47)||(c>=58&&c<=64)||(c>=91&&c<=96)||(c>=123&&c<=126));};
const fenceStart=line=>{const m=line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);return m&&(m[1][0]!=='`'||!m[2].includes('`'))?m:null;};
const quoteContent=line=>line.match(/^ {0,3}> ?(.*)$/)?.[1];
const thematic=line=>/^ {0,3}(?:(?:\* *){3,}|(?:- *){3,}|(?:_ *){3,})$/.test(line);
function listMarker(line){const m=line.match(/^( {0,3})([*+-]|\d{1,9}[.)])(?:( +)(.*)|$)/);if(!m)return null;const spaces=m[3]?.length??1;const padding=spaces>4?1:spaces;return {indent:m[1].length+m[2].length+padding,content:line.slice(m[1].length+m[2].length+padding),interrupt:(!/^\d/.test(m[2])||/^1[.)]$/.test(m[2]))&&!!m[4]};}
const htmlBlockNames=new Set('address article aside base basefont blockquote body caption center col colgroup dd details dialog dir div dl dt fieldset figcaption figure footer form frame frameset h1 h2 h3 h4 h5 h6 head header hr html iframe legend li link main menu menuitem nav noframes ol optgroup option p param search section summary table tbody td tfoot th thead title tr track ul'.split(' '));
function htmlBlock(line,paragraph){
 const s=line.replace(/^ {0,3}/,'');if(/^<(pre|script|style|textarea)(?:[ \t>]|$)/i.test(s))return {end:/<\/(?:pre|script|style|textarea)>/i};
 for(const [start,end]of [['<!--',/-->/],['<?',/\?>/],['<![CDATA[',/\]\]>/]])if(s.startsWith(start))return {end};
 if(/^<![A-Za-z]/.test(s))return {end:/>/};
 const tag=s.match(/^<\/?([A-Za-z][A-Za-z0-9-]*)(?=[ \t>]|\/>|$)/)?.[1]?.toLowerCase();if(htmlBlockNames.has(tag))return {blank:true};
 // Type 7 requires a complete tag alone on its line and cannot interrupt prose.
 const name='[A-Za-z][A-Za-z0-9-]*',attribute='[A-Za-z_:][A-Za-z0-9_.:-]*';
 const value="(?:[^\\s\"'=<>`]+|'[^']*'|\"[^\"]*\")";
 const fullTag=new RegExp(`^(?:<${name}(?:[ \\t]+${attribute}(?:[ \\t]*=[ \\t]*${value})?)*[ \\t]*/?>|</${name}[ \\t]*>)[ \\t]*$`);
 return !paragraph&&fullTag.test(s)?{blank:true}:null;
}
const heading=line=>/^ {0,3}#{1,6}(?: +|$)/.test(line);
function interruptsParagraph(line){return !!fenceStart(line)||quoteContent(line)!==undefined||heading(line)||thematic(line)||/^ {0,3}=+ *$/.test(line)||!!htmlBlock(line,true)||!!listMarker(line)?.interrupt;}
function markdownProseBlocks(text){
 // Block structure precedes inline recognition (CommonMark 0.31.2 §§4–6).
 // Eligible records are leaf paragraphs/headings; raw HTML records preserve literal
 // context across paragraph boundaries. Container
 // boundaries and literal blocks cannot accidentally pair inline delimiters.
 const lines=text.replace(/\r\n?/g,'\n').split('\n').map(line=>{let col=0;return line.replace(/\t|[^\t]/g,c=>{if(c==='\t'){const n=4-col%4;col+=n;return ' '.repeat(n);}col++;return c;});});
 let work=0;const budget=Math.max(8192,text.length*128);
 function parse(input,depth=0){
  if(depth>32)throw Error('README Markdown container nesting exceeds 32');
  const blocks=[];let paragraph=[],open=false;
  const flush=()=>{if(paragraph.length){blocks.push({text:paragraph.join('\n'),eligible:true});paragraph=[];}};
  for(let i=0;i<input.length;){const line=input[i];work+=line.length+1;if(work>budget)throw Error('README Markdown block parsing budget exceeded');
   if(!line.trim()){flush();open=false;i++;continue;}
   const fence=fenceStart(line);
   if(fence){flush();open=false;i++;while(i<input.length){const close=input[i++].match(/^ {0,3}(`{3,}|~{3,}) *$/);if(close&&close[1][0]===fence[1][0]&&close[1].length>=fence[1].length)break;}continue;}
   const html=htmlBlock(line,paragraph.length>0);
   if(html){flush();open=false;const first=i;do{const current=input[i++];if(html.end?.test(current))break;}while(i<input.length&&(!html.blank||input[i].trim()));blocks.push({text:input.slice(first,i).join('\n'),eligible:false});continue;}
   if(quoteContent(line)!==undefined){
    flush();open=false;const child=[];let j=i,preview;
    while(j<input.length){const content=quoteContent(input[j]);if(content!==undefined){child.push(content);if(preview?.open&&content.trim()&&!interruptsParagraph(content))preview.blocks[preview.blocks.length-1].text+='\n'+content.trimStart();else preview=undefined;j++;continue;}
     if(!input[j].trim()||interruptsParagraph(input[j]))break;
     preview??=parse(child,depth+1);
     if(!preview.open)break;preview.blocks[preview.blocks.length-1].text+='\n'+input[j].trimStart();child.push(input[j++]);
    }
    const result=preview??parse(child,depth+1);blocks.push(...result.blocks);open=result.open;i=j;continue;
   }
   const marker=listMarker(line);
   if(marker&&(!paragraph.length||marker.interrupt)&&!thematic(line)){
    flush();open=false;const child=[marker.content];let j=i+1,preview;
    while(j<input.length){const next=input[j];if(!next.trim()){child.push('');preview=undefined;j++;continue;}
     if(next.startsWith(' '.repeat(marker.indent))){const content=next.slice(marker.indent);child.push(content);if(preview?.open&&content.trim()&&!interruptsParagraph(content))preview.blocks[preview.blocks.length-1].text+='\n'+content.trimStart();else preview=undefined;j++;continue;}
     if(listMarker(next)||interruptsParagraph(next))break;
     preview??=parse(child,depth+1);
     if(!preview.open)break;preview.blocks[preview.blocks.length-1].text+='\n'+next.trimStart();child.push(next);j++;
    }
    const result=preview??parse(child,depth+1);blocks.push(...result.blocks);open=result.open;i=j;continue;
   }
   if(heading(line)){flush();blocks.push({text:line.replace(/^ {0,3}#{1,6}(?: +|$)/,''),eligible:true});open=false;i++;continue;}
   if(paragraph.length&&/^ {0,3}(?:=+|-+) *$/.test(line)){flush();open=false;i++;continue;}
   if(thematic(line)){flush();open=false;i++;continue;}
   if(!paragraph.length&&/^ {4}/.test(line)){open=false;i++;continue;}
   paragraph.push(line.trimStart());open=true;i++;
  }
  flush();return {blocks,open};
 }
 return parse(lines).blocks;
}
const inlineTokenLimit=8192;
const rawTextElements=new Set(['script','style','textarea','title','xmp','iframe','noembed','noframes','plaintext','noscript']);
const tokenLimitError=()=>{throw Error('README inline literal token exceeds 8192 characters');};
function inlineTagToken(text,start){
 const limit=Math.min(text.length,start+inlineTokenLimit);let i=start+1;
 const char=(at=i)=>{if(at>=limit&&at<text.length)tokenLimitError();return text[at];};
 const space=()=>{let lines=0;while(char()===' '||char()==='\t'||char()==='\n'){if(char()==='\n'&&++lines>1)return false;i++;}return true;};
 const nameStart=c=>c!==undefined&&/^[A-Za-z]$/.test(c),namePart=c=>c!==undefined&&/^[A-Za-z0-9-]$/.test(c);
 const closing=char()==='/';if(closing)i++;if(!nameStart(char()))return null;const begin=i;while(namePart(char()))i++;const tag=text.slice(begin,i).toLowerCase();
 const finish=()=>({end:i+1,tag,closing,rawTag:!closing&&rawTextElements.has(tag)?tag:null});
 if(closing){if(!space()||char()!=='>')return null;return finish();}
 while(i<limit){const before=i;if(!space())return null;if(char()==='>')return finish();if(char()==='/'&&char(i+1)==='>'){i++;return finish();}if(i===before)return null;
  if(char()===undefined||!/^[A-Za-z_:]$/.test(char()))return null;i++;while(char()!==undefined&&/^[A-Za-z0-9_.:-]$/.test(char()))i++;
  const attributeEnd=i;if(!space())return null;if(char()!=='='){i=attributeEnd;continue;}i++;if(!space())return null;
  const quote=char();if(quote==='"'||quote==="'"){i++;while(char()!==undefined&&char()!==quote)i++;if(char()!==quote)return null;i++;}
  else{const valueStart=i;while(char()!==undefined&&!/[ \t\n\r"'=<>`]/.test(char()))i++;if(i===valueStart)return null;}
 }
 if(i<text.length)tokenLimitError();return null;
}
function rawTextClose(text,start,tag){
 if(tag==='plaintext')return null;
 const pattern=new RegExp('</'+tag+'[ \\t\\r\\n]*>','ig');pattern.lastIndex=start;const found=pattern.exec(text);if(found?.[0].length>inlineTokenLimit)tokenLimitError();return found?found.index+found[0].length:null;
}
const uriAutolinkPattern=/^<[A-Za-z][A-Za-z0-9+.-]{1,31}:[^\x00-\x20\x7f<>]*>/;
const emailAutolinkPattern=/^<[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*>/;
function emailPrefix(candidate){
 const body=candidate.slice(1),at=body.indexOf('@'),local=at<0?body:body.slice(0,at);if(!/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local))return false;if(at<0)return true;
 const labels=body.slice(at+1).split('.');return labels.every((label,i)=>i===labels.length-1?label===''||/^[A-Za-z0-9][A-Za-z0-9-]{0,62}$/.test(label):/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label));
}
function literalInlineToken(text,start){
 if(text[start]!=='<')return null;const candidate=text.slice(start,start+8192);
 const auto=candidate.match(uriAutolinkPattern)??candidate.match(emailAutolinkPattern);if(auto)return {end:start+auto[0].length,autolink:true};const prefix=candidate.match(/^<[A-Za-z][A-Za-z0-9+.-]{1,31}:/);if(candidate.length===inlineTokenLimit&&start+inlineTokenLimit<text.length&&((prefix&&/^[^\x00-\x20\x7f<>]*$/.test(candidate.slice(prefix[0].length)))||emailPrefix(candidate)))tokenLimitError();
 const tag=inlineTagToken(text,start);if(tag)return tag;
 if(candidate.startsWith('<!-->'))return {end:start+5};if(candidate.startsWith('<!--->'))return {end:start+6};
 for(const [prefix,suffix]of [['<!--','-->'],['<?','?>'],['<![CDATA[',']]>']])if(candidate.startsWith(prefix)){const end=candidate.indexOf(suffix,prefix.length);if(end<0&&candidate.length===inlineTokenLimit&&start+inlineTokenLimit<text.length)tokenLimitError();return end<0?null:{end:start+end+suffix.length};}
 if(/^<![A-Za-z]/.test(candidate)){const end=candidate.indexOf('>',3);if(end>=0)return {end:start+end+1};if(candidate.length===inlineTokenLimit&&start+inlineTokenLimit<text.length)tokenLimitError();}
 return null;
}
function inlineCodeEnds(text){
 const runs=new Map(),ends=new Map();for(const m of text.matchAll(/`+/g)){const previous=runs.get(m[0].length);if(previous!==undefined)ends.set(previous,m.index+m[0].length);runs.set(m[0].length,m.index);}return ends;
}
function inlineDestination(text,start,codeEnds,image=false){
 // Bounded scanner: nested labels/parentheses up to 32, candidate up to 8192
 // characters. Backslash punctuation escapes are decoded before URI decoding.
 const limit=Math.min(text.length,start+8192);let i=start+1,depth=1;
 const bounded=()=>{if(image&&limit<text.length)throw Error('README inline image exceeds parser limits');return null;};
 const nesting=()=>{if(image)throw Error('README inline image exceeds parser limits');return null;};
 for(;i<limit;i++){if(markdownEscape(text,i)){i++;continue;}const token=literalInlineToken(text,i);const end=token?.end??codeEnds.get(i);if(end){if(end>limit)return bounded();if(token?.autolink&&!image)return null;i=end-1;continue;}if(text[i]==='['&&++depth>32)return nesting();if(text[i]===']'&&--depth===0)break;}
 if(depth)return i>=limit?bounded():null;if(++i>=limit)return bounded();if(text[i]!=='(')return null;i++;while(i<limit&&/[ \t\r\n]/.test(text[i]))i++;
 let destination='',angled=text[i]==='<';if(angled)i++;depth=0;let closed=false;
 for(;i<limit;i++){const c=text[i];if(markdownEscape(text,i)){destination+=text[++i];continue;}if(angled){if(c==='>'){i++;closed=true;break;}if(c==='<'||c==='\n'||c==='\r')return null;}else{if(c==='('){if(++depth>32)return nesting();}else if(c===')'){if(!depth){closed=true;break;}depth--;}else if(/\s/.test(c)){if(depth)return null;closed=true;break;}else if(c==='<'||c==='>')return null;}destination+=c;}
 if(!closed||depth)return i>=limit?bounded():null;
 const beforeSpace=i;while(i<limit&&/\s/.test(text[i]))i++;
 if(i>=limit)return bounded();if(text[i]!==')'){if(i===beforeSpace)return null;const quote=text[i++],closing=quote==='('?')':quote;if(!['"',"'",'('].includes(quote))return null;let titleClosed=false;for(;i<limit;i++){if(markdownEscape(text,i)){i++;continue;}if(text[i]===closing){i++;titleClosed=true;break;}if(quote==='('&&text[i]==='(')return null;}if(!titleClosed)return i>=limit?bounded():null;while(i<limit&&/\s/.test(text[i]))i++;}
 if(i>=limit)return bounded();
 return text[i]===')'?{destination,end:i+1}:null;
}
function localMarkdownLinks(text,root,readme,unreadable){
 const links=new Set();let hidden=null;for(const block of markdownProseBlocks(text)){text=block.text;const codeEnds=block.eligible?inlineCodeEnds(text):new Map();
 for(let i=0;i<text.length;i++){
  if(hidden){const close=rawTextClose(text,i,hidden);if(close===null)break;hidden=null;i=close-1;continue;}
  if(block.eligible&&markdownEscape(text,i)){i++;continue;}const token=literalInlineToken(text,i);if(token?.rawTag){hidden=token.rawTag;i=token.end-1;continue;}const end=token?.end??codeEnds.get(i);if(end){i=end-1;continue;}if(!block.eligible)continue;const image=text[i]==='!'&&text[i+1]==='[';if(text[i]!=='['&&!image)continue;const parsed=inlineDestination(text,image?i+1:i,codeEnds,image);if(!parsed)continue;i=parsed.end-1;if(image)continue;
  try{const raw=parsed.destination.split('#')[0];if(!raw||/%(?:2f|5c|00)/i.test(raw))continue;const dest=decodeURIComponent(raw);if(/[\\:\u0000-\u001f]/.test(dest)||path.isAbsolute(dest)||raw.split('/').some(p=>/%2e/i.test(p)&&['.','..'].includes(decodeURIComponent(p))))continue;
   const file=path.relative(root,path.resolve(root,readme,'..',dest)).split(path.sep).join('/');
   try{readQualityFile(root,file);links.add(file);}catch{unreadable.add(file);}
  }catch{/* Malformed/unsafe links cannot satisfy document coverage. */}
 }}
 return links;
}

export function captureInventory(projectRoot) {
  const root = rootPath(projectRoot);
  const entries = [];
  function walk(dir, prefix = '') {
    const names = new Set();
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
      if (OMIT.has(entry.name.toLowerCase())) continue;
      if (names.has(entry.name.toLowerCase())) throw Error(`colliding inventory path: ${entry.name}`);
      names.add(entry.name.toLowerCase());
      const relative = prefix + entry.name;
      canonical(relative);
      const absolute = path.join(dir, entry.name);
      const stat = fs.lstatSync(absolute, { bigint: true });
      if (stat.isSymbolicLink()) throw Error(`link refused: ${relative}`);
      if (factoryRunPath(relative)) {
        if (!stat.isDirectory()) throw Error(`checkpoint path must be a directory: ${relative}`);
        continue;
      }
      if (stat.isDirectory()) walk(absolute, relative + '/');
      else entries.push([relative, hash(readQualityFile(root, relative))]);
    }
  }
  walk(root);
  const files = Object.fromEntries(entries);
  return { files, digest: digest(files) };
}

function snapshot(value, reject, structural = false) {
  // Keep the original v1 diagnostic path. Structural inspection also
  // requires string hashes, even when a value would coerce to one.
  const validDigest = structural ? digestField : sha => HASH.test(sha);
  const cause = groupCause(value, { files: object, digest: validDigest });
  if (cause) {
    reject('baseline inventory required', cause);
    if (!structural || !object(value?.files)) return false;
  }
  const names = new Set();
  for (const [file, sha] of Object.entries(value.files)) {
    try { canonical(file); } catch { reject(`invalid baseline path: ${file}`); }
    if (factoryRunPath(file) || file.split('/').some(p => OMIT.has(p.toLowerCase()))) reject(`excluded baseline path: ${file}`);
    if (!validDigest(sha)) reject(`invalid baseline hash: ${file}`, fieldCause(sha));
    if (names.has(file.toLowerCase())) reject(`colliding baseline path: ${file}`);
    names.add(file.toLowerCase());
  }
  return !cause;
}

export function validateQuality(projectRoot, report, { stage = 'delivery', expectedContextDigest } = {}) {
  const proofs = proofReads();
  const validation = validateQualityInternal(projectRoot, report, { stage, expectedContextDigest }, proofs);
  try { revalidateProofs(projectRoot, proofs); }
  catch (error) { return { ok: false, errors: [...validation.errors, error.message] }; }
  return validation;
}

function validateQualityInternal(projectRoot, report, { stage, expectedContextDigest, forbiddenPaths = [], includeCause, losses, rejected }, proofs) {
  const errors = [];
  // Keep the first specific cause: a stale revision can also invalidate receipts.
  // Existing consumers still receive only the original errors and verdict.
  let cause;
  let origin = 'common';
  // Implicit rejections contribute to withdrawal without setting the first
  // specific v1 cause. Comparisons and uncertain reads remain diagnostics only.
  const reject = (message, category = 'rejected') => {
    if (losses) losses[origin] = true;
    if (rejected && category === 'rejected') rejected[origin] = true;
    errors.push(message);
  };
  const fail = (category, message) => {
    cause ??= category;
    if (category === 'missing' || category === 'rejected') reject(message, category);
    else errors.push(message);
  };
  const verdict = () => {
    const result = { ok: errors.length === 0, errors };
    if (includeCause && !result.ok) result.cause = cause ?? 'rejected';
    return result;
  };
  try {
    const root = rootPath(projectRoot);
    if (!['planning', 'delivery'].includes(stage)) throw Error('unknown quality stage');
    if (!supportedReport(report)) {
      fail(missing(report, 'schema_version') ? 'missing' : 'rejected', 'quality schema_version must be 1');
      return verdict();
    }
    if (!snapshot(report.baseline, reject)) {
      if (missing(report.baseline, 'files', 'digest')) cause = 'missing';
      return verdict();
    }
    const baselineMatches = digest(report.baseline.files) === report.baseline.digest;
    if (!baselineMatches) errors.push('baseline digest mismatch');
    const current = captureInventory(root);
    const security = report.security;
    const risk = riskCause(security);
    if (risk) reject('security risk and rationale required', risk);
    const context = report.context;
    if (!object(context)) {
      fail(context == null ? 'missing' : 'rejected', 'quality context required');
      return verdict();
    }
    // Apply the same reference and path checks at every hop. Only failures
    // after this preflight can be inconclusive reads.
    const evidence = (value, label, visited) => {
      const absent = missing(value, 'path', 'sha256');
      if (absent || !evidenceFields(value)) {
        if (rejected && evidenceCause(value) === 'rejected') rejected[origin] = true;
        return fail(absent ? 'missing' : 'rejected', `${label} evidence: path and sha256 required`);
      }
      try { canonical(value.path); }
      catch (error) { return fail('rejected', `${label} evidence: ${error.message}`); }
      if (visited) {
        const key = value.path.toLowerCase();
        if (artifacts.has(key)) throw Error('receipt source must be an original proof, not a quality artifact');
        if (visited.has(key)) throw Error('receipt source cycle');
        visited.add(key);
      }
      try {
        const bytes = readQualityFile(root, value.path);
        // Revalidate consumed bytes even when the declared hash differs.
        if (recordProof(proofs, value.path, bytes) !== value.sha256) return fail('mismatch', `${label} evidence: hash mismatch`);
        return bytes;
      } catch (error) { fail('inconclusive', `${label} evidence: ${error.message}`); }
    };
    checkContext(context, reject, evidence);
    if (stage === 'planning') {
      if (current.digest !== report.baseline.digest) errors.push('planning baseline is stale');
      for (const field of ['documentation', 'security', 'review']) if (!text(report.plan?.[field])) errors.push(`plan.${field} required`);
      if (expectedContextDigest !== undefined) {
        try {
          const contextDigest = qualityContextDigest(report);
          if (typeof expectedContextDigest !== 'string' || !HASH.test(expectedContextDigest)) errors.push('independent expected context digest required');
          else if (expectedContextDigest !== contextDigest) errors.push('independent expected context digest mismatch');
        } catch (error) { errors.push(error.message); }
      }
      return { ok: errors.length === 0, errors };
    }
    // The digest consumes these envelopes before their detailed checks below.
    // A malformed in-memory record is distinct from an unreadable file.
    const incomplete = missing(report, 'revision', 'changes', 'documentation', 'review', 'security') ||
      missing(security, 'checks', 'findings');
    if (incomplete) cause ??= 'missing';
    let contextDigest;
    try { contextDigest = qualityContextDigest(report); }
    catch (error) {
      if (report.review !== undefined && !object(report.review)) origin = 'review';
      // Preserve the v1 digest diagnostic, but an absent envelope cannot
      // independently disqualify the remaining evidence.
      const missingFinding = Array.isArray(security?.findings) && security.findings.includes(null);
      cause ??= 'rejected';
      reject(error.message, incomplete || missingFinding ? 'missing' : 'rejected');
      return verdict();
    }
    if (typeof expectedContextDigest !== 'string' || !HASH.test(expectedContextDigest)) reject('independent expected context digest required');
    else if (expectedContextDigest !== contextDigest) fail('mismatch', 'independent expected context digest mismatch');
    if (report.revision !== current.digest) fail('stale', 'stale report revision');
    const artifacts = proofArtifactPaths(report, forbiddenPaths);
    const proofSource = (sourceRef, label, ownerPath) => {
      let reference = sourceRef;
      const visited = new Set([ownerPath.toLowerCase()]);
      while (true) {
        const sourceBytes = evidence(reference, `${label} source`, visited);
        if (!sourceBytes) return;
        let source;
        try { source = parseQualityJSON(sourceBytes); } catch { return; }
        const role = artifactRole(source);
        if (role) throw Error(`receipt source must not be a ${role} artifact`);
        if (!Object.prototype.hasOwnProperty.call(source, 'source')) return;
        // A source field is metadata unless it itself carries proof-reference
        // shape. Only then does it participate in the controlled proof graph.
        const nested = source.source;
        if (!object(nested) || (!Object.hasOwn(nested, 'path') && !Object.hasOwn(nested, 'sha256'))) return;
        reference = nested;
      }
    };
    const receipt = (owner, label, isReview = false) => {
      const invalid = (category, message) => fail(category, `${label} receipt evidence: ${message}`);
      try {
        if (owner?.context_digest !== contextDigest) {
          return invalid(missing(owner, 'context_digest') ? 'missing' : 'mismatch', 'receipt owner context mismatch');
        }
        const bytes = evidence(owner?.evidence, label);
        if (!bytes) return;
        const value = parseQualityJSON(bytes);
        if (!object(value) || value.revision !== current.digest || value.context_digest !== contextDigest ||
            value.context_digest !== expectedContextDigest) {
          const cause = missing(value, 'revision', 'context_digest') ? 'missing' :
            !object(value) ? 'rejected' : value.revision !== current.digest ? 'stale' : 'mismatch';
          return invalid(cause, 'receipt revision/context mismatch');
        }
        if (isReview && (value.author !== owner.author || value.reviewer !== owner.reviewer)) {
          return invalid(missing(value, 'author', 'reviewer') ? 'missing' : 'mismatch', 'receipt author/reviewer identity mismatch');
        }
        proofSource(value.source, label, owner.evidence.path);
      } catch (error) {
        invalid(error instanceof SyntaxError ? 'inconclusive' : 'rejected', error.message);
      }
    };
    const delta = new Set([...Object.keys(report.baseline.files), ...Object.keys(current.files)].filter(f => report.baseline.files[f] !== current.files[f]));
    // A different checkout or baseline can legitimately produce another delta.
    const sameRevision = report.revision === current.digest;
    const diagnostic = message => errors.push(message);
    const deltaError = baselineMatches && sameRevision ? reject : diagnostic;
    // A failed read alone is inconclusive. A malformed path or an omission
    // from the matching inventory can be established without another read.
    const referenceError = (file, message) => {
      try { canonical(file); } catch { return reject(message, fieldCause(file)); }
      const tracked = !factoryRunPath(file) && !file.split('/').some(p => OMIT.has(p.toLowerCase()));
      if (sameRevision && tracked && !Object.hasOwn(current.files, file)) reject(message);
      else diagnostic(message);
    };
    checkChanges(report.changes, reject, {
      delta, current, deltaError, fail, referenceError, checkReference: file => regular(root, file),
    });
    let readme;
    try { readme = readQualityFile(root, 'README.md').toString('utf8'); } catch { referenceError('README.md', 'README.md required'); }
    const unreadable = new Set();
    const linked = localMarkdownLinks(readme ?? '', root, 'README.md', unreadable);
    for (const key of documentationKeys) {
      const file = report.documentation?.[key];
      try { regular(root, file); } catch { referenceError(file, `documentation.${key}: regular file required`); }
      if (file !== 'README.md' && !linked.has(file)) {
        const linkError = sameRevision && readme !== undefined && !unreadable.has(file) ? reject : diagnostic;
        linkError(`README missing documentation link: ${key}`, fieldCause(file));
      }
    }
    // Include failures down the receipt's source chain, even after a prior error.
    origin = 'review';
    const review = report.review;
    const independence = independenceCause(review);
    if (independence) reject('independent review with author and reviewer required', independence);
    if (review?.revision !== current.digest) fail(missing(review, 'revision') ? 'missing' : 'stale', 'stale review revision');
    const semantic = semanticCause(review);
    if (semantic) reject('semantic documentation and security review required', semantic);
    receipt(review, 'review', true);
    origin = 'common';
    checkSecurity(security, reject, (check, label) => {
      if (check.revision !== current.digest) fail(missing(check, 'revision') ? 'missing' : 'stale', `${label}: stale security revision`);
      receipt(check, label);
    }, evidence);
  } catch (error) { fail('inconclusive', error.message); }
  return verdict();
}
