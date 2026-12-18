import { createHash } from 'node:crypto';
import { isDeepStrictEqual as equal } from 'node:util';
import { hasTargetFields, verifyGitHandoff, verifyTarget } from '../../core/handoff.mjs';
import { addReviewExecution, checkReview, hasReviewEvidence } from '../../core/review.mjs';
import { checkGates, gateNames, readGates } from '../../core/validation.mjs';
import { aggregatePeerInstances, resolveReviewer } from '../../deep-review/lib/protocol.mjs';
import { captureInventory, hasQualityMaterial, hasQualityReview, qualityContextDigest } from '../../tdd-orchestrator/lib/quality.mjs';
import { GATE_ORIGINS } from '../../tdd-orchestrator/lib/state.mjs';
import { isValidSemVer, validateShipQuality } from '../bin/lib.mjs';
import { semverLessThan } from './f6-version.mjs';

class Refusal extends Error {}
const requireProof = (ok, reason) => { if (!ok) throw new Refusal(reason); };
// Check presence before comparing independent records. False and zero are
// meaningful results, and must still reach the corresponding policy check.
const required = (stage, ...values) => requireProof(values.every(value => value != null), 'missing:' + stage);
const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const text = value => typeof value === 'string' && value.trim() === value && value.length > 0;
const nonemptyList = rows => Array.isArray(rows) && rows.length > 0;
const validAuthors = authors => nonemptyList(authors) && authors.every(text);
const blobMode = mode => mode === '100644' || mode === '100755';

// The core can reject a readable record either by returning false or throwing.
function requireApproval(stage, check) {
  let approved;
  try { approved = check(); }
  catch { throw new Refusal('rejected:' + stage); }
  requireProof(approved, 'rejected:' + stage);
}

function targetOf(binding) {
  try { return verifyTarget(binding); }
  catch (error) {
    if (/^(missing|mismatch):[a-zA-Z]+$/.test(error.message)) throw new Refusal(error.message);
    throw error;
  }
}

function checkRoute(route) {
  required('route', route);
  requireProof(['direct', 'single', 'consolidated'].includes(route), 'rejected:route');
}

function decisionTarget(input) {
  const target = targetOf(input);
  requireProof(target.prClass === 'product' || (target.prClass === 'version' && input.route === 'direct'),
    'rejected:prClass');
  return target;
}

// Both inventories contain base and head maps of path -> { digest, mode }.
// The digest uses the same path ordering and blob hashes as captureInventory.
function revisionOf(tree) {
  const files = Object.keys(tree).sort().map(path => {
    const { digest, mode } = tree[path];
    requireProof(text(path) && hash(digest) && blobMode(mode), 'rejected:blob');
    return [path, digest];
  });
  return createHash('sha256').update(JSON.stringify(Object.fromEntries(files))).digest('hex');
}

function checkReviewScope(review) {
  required('review', review?.files, review?.revision);
  requireProof(Array.isArray(review.files) && review.files.every(text), 'rejected:review');
}

function requireMaterial(material, reconstructed) {
  required('material', material);
  const { root, reportPath, contextPath, report, revision, contextDigest, proofDigest,
    evaluated, delivered } = material;
  required('material', root, reportPath, contextPath, report, evaluated, revision, contextDigest, proofDigest);
  if (reconstructed) required('material', delivered);
}

function checkMaterialInputs(material, target, reconstructed, inspect) {
  // Only the first version refusal continues past missing or unreadable
  // fields. The joint decision still checks presence before any format.
  const common = check => inspect ? inspect('common', check) : check();
  common(() => requireMaterial(material, reconstructed));
  const field = (name, valid) => common(() => {
    const value = material?.[name];
    if (inspect && value == null) return;
    requireProof(valid(value), 'rejected:material');
  });
  for (const name of ['root', 'reportPath', 'contextPath']) field(name, text);
  field('report', Boolean);
  field('evaluated', Boolean);
  if (reconstructed) field('delivered', Boolean);
  for (const name of ['revision', 'contextDigest', 'proofDigest']) field(name, hash);
  common(() => {
    const branch = material?.report?.context?.environment?.branch;
    required('branch', branch);
    requireProof(text(branch), 'rejected:branch');
    requireProof(branch === target.sourceRef, 'mismatch:branch');
  });
}

function readQuality({ root, reportPath, contextPath }) {
  let losses, rejected, unavailable = false;
  const onLosses = (origins, refusals) => { losses = origins; rejected = refusals; };
  onLosses.onUnavailable = () => { unavailable = true; };
  const quality = validateShipQuality(root, { reportPath, contextPath, required: true, includeCause: true,
    onLosses });
  return { ...quality, losses, rejected, unavailable };
}

function checkQuality({ report, revision, proofDigest, contextDigest }, quality, inspectReport) {
  if (quality.ok !== true || quality.legacy) {
    // Only withdrawal uses the accumulated losses. The joint decision keeps
    // the first v1 cause regardless of which receipt produced it.
    if (inspectReport && quality.unavailable) return;
    if (inspectReport && quality.losses) return inspectReport(quality);
    const cause = ['missing', 'stale', 'mismatch', 'rejected'].includes(quality.cause) ? quality.cause : 'inconclusive';
    throw new Refusal(cause + ':quality');
  }
  if (inspectReport) inspectReport(quality);
  else requireProof(equal(report, quality.report) && quality.proofDigest === proofDigest &&
    qualityContextDigest(report) === contextDigest, 'mismatch:proof');
  requireProof(revision === report.revision, 'stale:revision');
}

function checkInventoryEntries({ base, head }) {
  required('inventory', base, head);
  for (const tree of [base, head]) {
    for (const blob of Object.values(tree)) required('blob', blob?.digest, blob?.mode);
  }
}

// A partial tree can prove a format violation without supplying a revision.
function checkBlobFormats(tree) {
  if (!tree || typeof tree !== 'object' || Array.isArray(tree)) return;
  for (const [path, blob] of Object.entries(tree)) {
    requireProof(text(path) && (blob?.digest == null || hash(blob.digest)) &&
      (blob?.mode == null || blobMode(blob.mode)), 'rejected:blob');
  }
}

function inventoryDiff({ evaluated, delivered, report, revision }) {
  const { base, head } = evaluated;
  requireProof(base && head && equal(evaluated, delivered) &&
    revisionOf(base) === report.baseline.digest && revisionOf(head) === revision, 'mismatch:inventory');
  const paths = new Set([...Object.keys(base), ...Object.keys(head)]);
  return [...paths].filter(path => !equal(base[path], head[path])).sort();
}

// The joint decision stops at the first refusal in v1 order. Withdrawal
// visits the same checks independently, including those interleaved here.
function checkMaterial(input, target, {
  inspect = (_, check) => check(), reconstructed = true, rootVerified = true, inspectReport, read = readQuality,
  versionVerdicts = false,
} = {}) {
  const { material, review } = input;
  inspect('common', () => checkMaterialInputs(material, target, reconstructed, versionVerdicts ? inspect : undefined));
  inspect('review', () => checkReviewScope(review));
  if (rootVerified) inspect('common', () => checkQuality(material, read(material), inspectReport));
  inspect('review', () => requireProof(material.revision === review.revision, 'stale:revision'));
  inspect('common', () => checkInventoryEntries(material.evaluated));
  if (reconstructed) {
    inspect('common', () => checkInventoryEntries(material.delivered));
    // Equal but incomplete trees can also fail revisionOf. Only present
    // fields establish a blob rejection for the first direct version refusal.
    const diff = inspect('common', () => inventoryDiff(material), { lossOnly: versionVerdicts && input.route === 'direct' });
    if (diff) {
      inspect('review', () => requireProof(equal(diff, [...review.files].sort()), 'mismatch:diff'));
      inspect('common', () => {
        // The local v1 report tracks bytes. Review and integration still cover mode changes.
        const localProduct = input.route === 'consolidated' && Object.hasOwn(input, 'local') &&
          target?.prClass === 'product' && material.documentationOnly !== true;
        const { base, head } = material.evaluated;
        const reportDiff = localProduct ? diff.filter(path => base[path]?.digest !== head[path]?.digest) : diff;
        requireProof(equal(reportDiff, material.report.changes.map(change => change.path).sort()), 'mismatch:diff');
      });
    }
  }
}

function requireAssignment(row) {
  required('review', row?.assignmentId, row?.axis, row?.role, row?.files);
}

function requireReturn(row) {
  required('review', row?.assignmentId, row?.executionId, row?.revision, row?.status, row?.evidence, row?.findings);
}

function checkReturn(row, revision) {
  requireReturn(row);
  requireProof(text(row.executionId) && text(row.revision), 'rejected:review');
  requireProof(row.revision === revision, 'stale:review');
}

// Mirror validateFinding for partial v1 records. A missing field prevents
// aggregation, but cannot hide a malformed sibling or another finding.
const findingText = value => typeof value === 'string' && value.trim().length > 0;
const findingLine = value => Number.isInteger(value) && value > 0;
const findingFields = {
  title: value => findingText(value) && value.trim().length <= 80,
  body: findingText,
  file_path: findingText,
  priority: value => Number.isInteger(value) && value >= 0 && value <= 3,
  confidence: value => Number.isFinite(value) && value >= 0 && value <= 1,
  line_start: findingLine,
  line_end: findingLine,
};

function checkFindingFormat(finding) {
  requireProof(finding && typeof finding === 'object' && !Array.isArray(finding), 'rejected:review');
  for (const key of Reflect.ownKeys(finding)) {
    const field = Object.getOwnPropertyDescriptor(finding, key);
    requireProof(Object.hasOwn(findingFields, key) && field.enumerable && Object.hasOwn(field, 'value') &&
      (field.value == null || findingFields[key](field.value)), 'rejected:review');
  }
  const { line_start: start, line_end: end } = finding;
  if (start != null && end != null) requireProof(end >= start && end - start < 10, 'rejected:review');
}

function requireFindingFields(row) {
  for (const finding of row.findings) {
    for (const key of Object.keys(findingFields)) {
      requireProof(Object.hasOwn(finding, key) && finding[key] != null, 'missing:review');
    }
  }
}

// An opinion needs its own assignment and revision. Only joint approval
// requires the inventory and the other reviewers' coverage.
function checkOpinion(row, revision, assignments, executions, directVersion) {
  checkReturn(row, revision);
  const assignment = assignments.get(row.assignmentId);
  requireAssignment(assignment);
  const { assignmentId: id, role: agent, files } = assignment;
  if (directVersion) requireFindingFields(row);
  requireApproval('review', () => { addReviewExecution(executions, row.executionId); return true; });
  requireApproval('review', () => {
    const peer = aggregatePeerInstances([{ id, result: row }], revision, [{ id, agent, files }]);
    return peer.ok && peer.value.status === 'APPROVED';
  });
}

const reviewLists = review => [review?.files, review?.authors, review?.assignments, review?.returns];

// Present fields can disprove a review before there is enough evidence to
// compare participants, bind an opinion or check dispatch coverage.
function checkReviewFormats(review, link) {
  requireProof(reviewLists(review).every(rows => rows == null || nonemptyList(rows)), 'rejected:review');
  if (review?.authors != null) requireProof(validAuthors(review.authors), 'rejected:author');
  for (const id of [review?.revision, link?.author, link?.reviewer]) {
    if (id != null) requireProof(text(id), 'rejected:review');
  }
  for (const row of review?.returns ?? []) {
    for (const value of [row?.assignmentId, row?.executionId, row?.revision]) {
      if (value != null) requireProof(text(value), 'rejected:review');
    }
    // A well-formed BLOCKED is only a verdict once checkOpinion binds it.
    if (row?.status != null) requireProof(['PASS', 'BLOCKED'].includes(row.status), 'rejected:review');
    if (row?.evidence != null) requireProof(typeof row.evidence === 'string' && row.evidence.trim(), 'rejected:review');
    if (row?.findings != null) {
      requireProof(Array.isArray(row.findings), 'rejected:review');
      for (const finding of row.findings) checkFindingFormat(finding);
    }
  }
}

// Preserve the original evidence for checkReview. Only comparisons use folded IDs.
function checkParticipants(review, link, expectedRevision, directVersion = false) {
  const { author, reviewer } = link ?? {};
  required('author', review.authors, author);
  requireProof(validAuthors(review.authors) && text(author), 'rejected:author');
  const participants = new Set(review.authors.map(id => id.toLowerCase()));
  requireProof(participants.size === review.authors.length && participants.has(author.toLowerCase()), 'mismatch:author');
  required('review', reviewer, review.assignments, review.returns);
  requireProof(text(reviewer) && [review.assignments, review.returns].every(nonemptyList), 'rejected:review');
  requireProof(!participants.has(reviewer.toLowerCase()), 'mismatch:reviewer');
  for (const row of review.assignments) requireAssignment(row);
  for (const row of review.returns) {
    checkReturn(row, review.revision);
    participants.add(row.executionId.toLowerCase());
  }
  // Only the aggregate check needs the inventory. Participant formats
  // remain independently verifiable when coverage cannot be established.
  checkReviewScope(review);
  // A review and its opinions can agree on the same obsolete revision.
  requireProof(review.revision === expectedRevision, 'stale:revision');
  if (directVersion) review.returns.forEach(requireFindingFields);
  // The core checks independence across axes and authors. The report reviewer
  // may share an axis, but every participant must be distinct from the validator.
  requireApproval('review', () => checkReview(review).ok);
  participants.add(reviewer.toLowerCase());
  return participants;
}

function gateField(record, name) {
  const field = Object.getOwnPropertyDescriptor(record, name);
  requireProof(!field || Object.hasOwn(field, 'value'), 'rejected:gates');
  return field?.value;
}

// current is the coordinator's fresh validator job, separate from the recorded
// execution, revision, sourceDigest and gates supplied for this decision.
function requireValidation(validation, bindingOnly = false) {
  required('validation', validation);
  const { current, executionId, revision, sourceDigest } = validation;
  required('validation', current, executionId, revision, sourceDigest);
  if (!bindingOnly) required('validation', gateField(validation, 'gates'));
  const { result } = current;
  required('validation', result, current.valid, current.state, current.role, current.phase, current.revision,
    current.output, current.delta, current.assignmentId, current.executionId, current.responseDigest);
  required('validation', result.assignment, result.revision);
  if (!bindingOnly) required('validation', gateField(result, 'status'), gateField(result, 'evidence'));
}

function checkValidator(validation, binding) {
  const { current, executionId, revision, sourceDigest } = validation;
  const { result } = current;
  requireProof(text(executionId) && hash(sourceDigest) && current.valid === true &&
    current.state === 'completed' && current.role === 'validator' && current.phase === 'VALIDATE' &&
    equal(current.delta, []) && text(current.assignmentId), 'rejected:validation');
  requireProof(current.revision === revision && current.output === revision &&
    revision === binding.revision && result.revision === revision, 'stale:validation');
  requireProof(result.assignment === current.assignmentId && current.executionId === executionId &&
    current.responseDigest === sourceDigest, 'mismatch:validation');
}

function checkValidation(validation, binding, participants) {
  requireValidation(validation);
  checkValidator(validation, binding);
  const { current: { result }, executionId, gates } = validation;
  requireProof(!participants.has(executionId.toLowerCase()), 'mismatch:validator');
  requireProof(result.status === 'PASS', 'rejected:gates');
  const { recorded, approvals } = gateReports(result, gates);
  requireProof(equal(recorded, gates), 'mismatch:gates');
  requireProof(approvals.every(Boolean), 'rejected:gates');
}

function originalGates(result) {
  // readGates also accepts the original inline evidence without a gates field.
  gateField(result, 'gates');
  try { return readGates(result); }
  catch (error) {
    if (error?.cause === 'missing:gates') throw new Refusal('missing:validation');
    throw new Refusal('rejected:gates');
  }
}

function gateReports(result, gates) {
  const recorded = originalGates(result);
  // Check both shapes before deep comparison, which could invoke accessors.
  // A well-formed negative verdict still participates in the comparison.
  const approvals = [recorded, gates].map(report => {
    required('validation', report);
    requireProof(typeof report === 'object' && !Array.isArray(report), 'rejected:gates');
    for (const name of gateNames) {
      const field = Object.getOwnPropertyDescriptor(report, name);
      required('gates', field);
      if (Object.hasOwn(field, 'value')) required('gates', field.value);
    }
    try { return checkGates(report); }
    catch { throw new Refusal('rejected:gates'); }
  });
  return { recorded, approvals };
}

// Without a verdict, an origin can be checked but cannot imply FAIL or
// conflict with PASS. Inspect only the supplied data, never invoke getters.
function inspectUnratedGate(entry, evidence) {
  requireProof([Object.prototype, null].includes(Object.getPrototypeOf(entry)), 'rejected:gates');
  for (const key of Reflect.ownKeys(entry)) {
    requireProof(['status', 'evidence', 'origin'].includes(key) &&
      Object.getOwnPropertyDescriptor(entry, key).enumerable, 'rejected:gates');
  }
  requireProof(evidence == null || (typeof evidence === 'string' && evidence.trim()), 'rejected:gates');
  if (Object.hasOwn(entry, 'origin')) {
    const origin = gateField(entry, 'origin');
    requireProof(origin && GATE_ORIGINS.has(origin), 'rejected:gates');
  }
}

// Only for collecting rejections. Use a neutral slot for the core's complete
// report check after inspecting any fields supplied without a verdict.
function inspectGateVerdicts(report) {
  required('validation', report);
  requireProof(typeof report === 'object' && !Array.isArray(report), 'rejected:gates');
  const fields = Object.getOwnPropertyDescriptors(report);
  for (const name of gateNames) {
    const entry = gateField(report, name);
    if (entry == null) {
      fields[name] = { enumerable: true, value: { status: 'PASS', evidence: 'unexamined' } };
    } else if (typeof entry === 'object' && !Array.isArray(entry)) {
      const status = gateField(entry, 'status');
      const evidence = gateField(entry, 'evidence');
      if (status == null) {
        inspectUnratedGate(entry, evidence);
        fields[name].value = { status: 'PASS', evidence: 'unexamined' };
      } else if (evidence == null) {
        const parts = Object.getOwnPropertyDescriptors(entry);
        parts.evidence = { enumerable: true, value: 'unexamined' };
        fields[name].value = Object.create(Object.getPrototypeOf(entry), parts);
      }
    }
  }
  requireApproval('gates', () => checkGates(Object.create(Object.getPrototypeOf(report), fields)));
}

function inspectValidationVerdicts({ validation, material }, inspect) {
  const bound = inspect('validation', () => {
    requireValidation(validation, true);
    checkValidator(validation, material);
    return true;
  });
  if (!bound) return;
  const { result } = validation.current;
  inspect('validation', () => {
    const status = gateField(result, 'status');
    required('validation', status);
    requireProof(status === 'PASS', 'rejected:gates');
  });
  inspect('validation', () => {
    // Structured gates carry their own evidence. Keep the v1 parser for
    // inline reports and for detecting ambiguous combinations.
    const evidence = gateField(result, 'evidence');
    inspectGateVerdicts(evidence == null ? gateField(result, 'gates') : originalGates(result));
  });
  inspect('validation', () => inspectGateVerdicts(gateField(validation, 'gates')));
}

function requireTdd(proof) {
  const { red, green } = proof ?? {};
  for (const run of [red, green]) required('tdd', run?.assignment_id, run?.revision, run?.exit_code);
}

function checkTdd(proof, revision) {
  requireTdd(proof);
  const { red, green } = proof;
  requireProof(text(red.assignment_id) && text(green.assignment_id), 'rejected:tdd');
  requireProof(red.assignment_id !== green.assignment_id && hash(red.revision) && red.revision !== revision &&
    green.revision === revision && red.exit_code === 1 && green.exit_code === 0, 'rejected:tdd');
}

// Format is independent of trial identity and operational verdicts. Missing
// fields are handled by the joint v1 check, never as malformed observations.
function checkReleaseFormat(trial) {
  if (trial == null) return;
  const { version, revision, executionId, package: pkg, installation, rollback } = trial;
  const valid = (check, ...values) => values.every(value => value == null || check(value));
  requireProof(valid(record => typeof record === 'object' && !Array.isArray(record),
    trial, pkg, installation, rollback) &&
    valid(hash, revision, pkg?.sha256, installation?.observedSha256, rollback?.fromSha256,
      rollback?.previousSha256, rollback?.observedSha256) &&
    valid(isValidSemVer, version, pkg?.observedVersion, installation?.observedVersion,
      rollback?.previousVersion, rollback?.observedVersion) &&
    valid(text, executionId, installation?.isolatedTarget, rollback?.isolatedTarget) &&
    valid(value => value === 'PASS' || value === 'FAIL', pkg?.inspection) &&
    valid(Number.isInteger, installation?.exitCode, rollback?.exitCode), 'rejected:release');
}

// The coordinator measured the tarballs and processes. Ship checks that all
// observations describe one trial for the independently reconstructed release.
function checkRelease({ material, validation }, generated) {
  const trial = material?.release;
  required('release', trial);
  const { version, revision, executionId, package: pkg, installation, rollback } = trial;
  for (const record of [trial, pkg, installation, rollback]) {
    required('release', record);
    requireProof(typeof record === 'object' && !Array.isArray(record), 'rejected:release');
  }
  required('release', version, revision, executionId);
  required('release', pkg.sha256, pkg.inspection, pkg.observedVersion,
    installation.isolatedTarget, installation.observedSha256, installation.exitCode, installation.observedVersion,
    rollback.isolatedTarget, rollback.fromSha256, rollback.previousVersion, rollback.previousSha256,
    rollback.observedSha256, rollback.exitCode, rollback.observedVersion);
  checkReleaseFormat(trial);
  requireProof(pkg.inspection === 'PASS' && installation.exitCode === 0 && rollback.exitCode === 0, 'rejected:release');
  requireProof(revision === material.revision, 'stale:release');
  requireProof(executionId === validation?.executionId && (!generated || version === generated.version) &&
    pkg.observedVersion === version && installation.observedVersion === version &&
    installation.observedSha256 === pkg.sha256 && rollback.fromSha256 === pkg.sha256 &&
    installation.isolatedTarget === rollback.isolatedTarget && rollback.previousSha256 !== pkg.sha256 &&
    rollback.observedSha256 === rollback.previousSha256 && rollback.observedVersion === rollback.previousVersion &&
    semverLessThan(rollback.previousVersion, version), 'mismatch:release');
}

function currentTrial({ material, validation }, generated) {
  const trial = material?.release;
  if (!trial || !hash(trial.revision) || trial.revision !== material.revision ||
      !text(trial.executionId) || trial.executionId !== validation?.executionId ||
      !isValidSemVer(trial.version) || trial.version !== generated?.version) return;
  return trial;
}

// An exit code is available even when the subsequent version read is not.
// Bind each verdict to its own artifact within the current trial.
function inspectReleaseVerdicts(trial) {
  const { package: pkg, installation, rollback, version } = trial;
  if (!hash(pkg?.sha256)) return;
  if (pkg.observedVersion === version && pkg.inspection != null) {
    requireProof(pkg.inspection === 'PASS', 'rejected:release');
  }
  if (!text(installation?.isolatedTarget)) return;
  if (installation.observedSha256 === pkg.sha256 && installation.exitCode != null) {
    requireProof(installation.exitCode === 0, 'rejected:release');
  }
  if (rollback?.isolatedTarget === installation.isolatedTarget && rollback.fromSha256 === pkg.sha256 &&
      hash(rollback.previousSha256) && rollback.previousSha256 !== pkg.sha256 &&
      rollback.observedSha256 === rollback.previousSha256 && isValidSemVer(rollback.previousVersion) &&
      semverLessThan(rollback.previousVersion, version) && rollback.exitCode != null) {
    requireProof(rollback.exitCode === 0, 'rejected:release');
  }
}

function requireHandoff(handoff) {
  required('handoff', handoff?.run_id, handoff?.validator, handoff?.validation_source_digest,
    handoff?.revision, handoff?.baseline_digest);
}

const minimumPromotions = route => route === 'direct' ? 0 : route === 'single' ? 1 : 2;

function checkHandoffFields(handoff) {
  requireHandoff(handoff);
  requireProof(text(handoff.run_id) && text(handoff.validator) &&
    hash(handoff.validation_source_digest) && hash(handoff.revision), 'rejected:handoff');
}

function checkHandoff(handoff, runs) {
  checkHandoffFields(handoff);
  requireProof(!runs.has(handoff.run_id), 'mismatch:run');
  runs.add(handoff.run_id);
}

// The coordinator checks historical receipts and supplies only JSON. Keep
// array order (including promotion order) while sorting every inventory/map.
function localDigest(value) {
  const json = JSON.stringify(value, (_, item) => item && typeof item === 'object' && !Array.isArray(item)
    ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item);
  return createHash('sha256').update(json).digest('hex');
}

function requireRows(rows, stage) {
  required(stage, rows);
  requireProof(Array.isArray(rows), 'rejected:' + stage);
  let previous = '';
  for (const row of rows) {
    requireProof(Array.isArray(row) && row.length === 4, 'rejected:' + stage);
    const [path, first, second, last] = row;
    requireProof(text(path) && path > previous && !/[\\:\x00-\x1f\x7f]/.test(path) &&
      path.split('/').every(part => text(part) && !part.endsWith('.') && part.toLowerCase() !== '.git'),
      'rejected:paths');
    previous = path;
    if (stage === 'integration') {
      requireProof(text(last) && (first === null ? second === null :
        hash(first) && ['100644', '100755'].includes(second)), 'rejected:integration');
    } else {
      requireProof([first, second, last].every(value => value === null || hash(value)), 'rejected:paths');
    }
  }
}

// Presence is checked independently during suspension, before a mismatch
// against a possible replacement can obscure a missing historical receipt.
function requireLocal({ local, promotions }) {
  required('local', local?.reference, local?.integration);
  requireProof(hash(local.reference), 'rejected:reference');
  requireRows(local.integration, 'integration');
  for (const step of promotions) {
    required('promotion', step);
    requireProof(!Object.hasOwn(step, 'expected') && !Object.hasOwn(step, 'proven'), 'rejected:local');
    const { handoff, approval, paths } = step;
    requireHandoff(handoff);
    requireTdd(handoff);
    required('approval', approval?.status, approval?.revision, approval?.validator, approval?.sourceDigest,
      approval?.redExecution, approval?.greenExecution);
    requireProof(approval.status === 'APPROVED' && text(approval.validator) &&
      hash(approval.revision) && hash(approval.sourceDigest) && hash(handoff.baseline_digest), 'rejected:approval');
    requireRows(paths, 'paths');
  }
}

function checkLocalActors(approval) {
  const actors = [approval.redExecution, approval.greenExecution, approval.validator];
  requireProof(actors.every(text) && new Set(actors.map(id => id.toLowerCase())).size === 3, 'rejected:actors');
}

// The local reference binds the approvals, but the coordinator supplies the
// full author list separately, including contributions from earlier attempts.
function checkLocalAuthors(input) {
  if (input.route !== 'consolidated' || !Object.hasOwn(input, 'local') || !Array.isArray(input.promotions)) return;
  const authors = new Set(input.review.authors.map(id => id.toLowerCase()));
  for (const step of input.promotions) {
    // Missing or invalid actors belong to validation during withdrawal.
    for (const id of [step?.approval?.redExecution, step?.approval?.greenExecution]) {
      if (text(id)) requireProof(authors.has(id.toLowerCase()), 'mismatch:author');
    }
  }
}

function checkLocalPromotions(input) {
  requireLocal(input);
  const { local, promotions, material, validation } = input;
  const { report, revision, evaluated: { base, head } } = material;
  const runs = new Set([report.context.run_id]);
  const sources = new Set([validation.sourceDigest]);
  const accumulated = new Map(Object.entries(base));
  const phase = new Map(Object.entries(base).map(([path, blob]) => [path, blob.digest]));
  const touched = new Set();
  const unresolved = new Set();
  for (const { handoff, approval, paths } of promotions) {
    checkHandoff(handoff, runs);
    checkTdd(handoff, handoff.revision);
    requireProof(approval.revision === handoff.revision, 'stale:approval');
    requireProof(approval.validator === handoff.validator && approval.sourceDigest === handoff.validation_source_digest &&
      !sources.has(approval.sourceDigest), 'mismatch:validator');
    sources.add(approval.sourceDigest);
    checkLocalActors(approval);

    // Each snapshot is relative to the phase. Earlier attempts can already
    // have contributed files by the time the final RED starts.
    const effective = new Map(phase);
    const output = new Map(phase);
    for (const [path, start, lastBase, end] of paths) {
      const initial = phase.get(path) ?? null;
      requireProof(start !== initial || lastBase !== initial || end !== initial, 'rejected:paths');
      if (lastBase === null) effective.delete(path);
      else effective.set(path, lastBase);
      if (end === null) output.delete(path);
      else output.set(path, end);
      if (start === end) continue;
      const current = accumulated.get(path);
      const matches = start === (current?.digest ?? null);
      if (!matches || touched.has(path)) unresolved.add(path);
      touched.add(path);
      if (!matches) continue;
      if (end === null) accumulated.delete(path);
      else accumulated.set(path, { digest: end, mode: current?.mode ?? head[path]?.mode });
    }
    requireProof(localDigest(Object.fromEntries(effective)) === handoff.baseline_digest &&
      localDigest(Object.fromEntries(output)) === handoff.revision, 'mismatch:origin');
  }
  // Overlaps and divergent starts always need a resolution. Other rows
  // must actually change the accumulated result, including mode-only edits.
  for (const [path, digest, mode] of local.integration) {
    const result = digest === null ? undefined : { digest, mode };
    requireProof(unresolved.delete(path) || !equal(accumulated.get(path), result), 'rejected:integration');
    if (digest === null) accumulated.delete(path);
    else accumulated.set(path, result);
  }
  requireProof(!unresolved.size && equal(Object.fromEntries(accumulated), head), 'mismatch:integration');
  requireProof(localDigest([report.baseline.digest, revision, promotions, local.integration]) === local.reference,
    'mismatch:reference');
}

// A consolidated chain uses trusted handoffs recorded by the coordinator
// while each promotion was current. Reopening them on the final tree would
// incorrectly invalidate all earlier revisions. Single runs are reread live.
function checkPromotions(input, target, rootVerified = true) {
  const { route, promotions, material, validation } = input;
  const { report, revision } = material;
  required('promotions', promotions);
  requireProof(Array.isArray(promotions), 'rejected:promotions');
  // During withdrawal the route can be absent. The records still carry
  // their own evidence, but their count cannot establish the route.
  if (route != null) {
    const minimum = minimumPromotions(route);
    requireProof(route === 'consolidated' ? promotions.length >= minimum : promotions.length === minimum,
      'mismatch:promotions');
  }
  if (Object.hasOwn(input, 'local')) {
    requireProof((route == null || route === 'consolidated') && target.prClass === 'product', 'rejected:local');
    return checkLocalPromotions(input);
  }
  if (route === 'direct') {
    if (target.prClass === 'version') return;
    // Only explicitly classified documentation may rely on semantic evidence.
    if (material.documentationOnly === true) {
      requireProof(report.changes.every(change => /\.md$/i.test(change.path)), 'mismatch:documentation');
    } else checkTdd(material, revision);
    return;
  }
  const single = route === 'single';
  let previous = report.baseline.digest;
  const runs = new Set();
  for (const step of promotions) {
    const destination = targetOf(step);
    const { handoff } = step;
    requireProof(destination.prClass === target.prClass, 'mismatch:prClass');
    checkHandoff(handoff, runs);
    requireProof(handoff.baseline_digest === previous, 'mismatch:continuity');
    checkTdd(handoff, handoff.revision);
    previous = handoff.revision;
    if (single) {
      requireProof(equal(destination, target) && handoff.validator === validation.executionId &&
        handoff.validation_source_digest === validation.sourceDigest, 'mismatch:handoff');
      requireProof(rootVerified, 'inconclusive:handoff');
      try {
        const live = verifyGitHandoff(material.root, handoff.run_id, report, step);
        requireProof(equal(live, handoff), 'stale:handoff');
      } catch (error) {
        if (['missing', 'mismatch', 'stale', 'rejected'].includes(error?.cause)) {
          throw new Refusal(error.cause + ':handoff');
        }
        throw error;
      }
    } else if (route === 'consolidated') {
      requireProof(handoff.run_id !== report.context.run_id &&
        handoff.validation_source_digest !== validation.sourceDigest, 'mismatch:aggregate');
    }
  }
  requireProof(previous === revision, 'mismatch:revision');
}

// Compare keys only. The private baseline belongs to the evaluation itself.
// Git trees belong to the observed target, never to a replacement commit.
function requireCoverage(tree, files) {
  requireProof(Object.keys(files).every(file => Object.hasOwn(tree, file)), 'missing:inventory');
}

function checkCoverage({ material, expected, proven }, reconstructed, rootVerified) {
  const { report, evaluated, delivered } = material;
  requireCoverage(evaluated.base, report.baseline.files);
  if (reconstructed && expected.host === proven.host && expected.repositoryId === proven.repositoryId) {
    if (expected.baseSha === proven.baseSha) requireCoverage(evaluated.base, delivered.base);
    if (expected.sourceRepository === proven.sourceRepository && expected.headSha === proven.headSha) {
      requireCoverage(evaluated.head, delivered.head);
      return;
    }
  }
  // Never use a supplied delivery map after incomplete reconstruction.
  if (rootVerified) {
    const current = captureInventory(material.root);
    if (current.digest === material.revision) requireCoverage(evaluated.head, current.files);
    else if (!reconstructed) return current;
  }
}

// A failed receipt link excludes only that reference from withdrawal checks.
function matchesReceiptTarget(expected, proven) {
  try {
    verifyTarget({ expected, proven });
    return true;
  } catch { return false; }
}

function inspectQuality({ material, review, proven }, { report: reference, proofDigest }, inspect, current, approval) {
  const { report, evaluated } = material;
  const { review: link, ...common } = report;
  const { review: receipt, ...expected } = reference;
  const sameProof = proofDigest === material.proofDigest;
  const sameContext = receipt.context_digest === material.contextDigest;
  // The previous decision can establish coverage, never supply candidate data.
  const bound = sameProof || sameContext || (approval && matchesReceiptTarget(approval.target, proven) &&
    (proofDigest === approval.proofDigest || receipt.context_digest === approval.contextDigest));
  const sameBase = reference.baseline.digest === report.baseline.digest;
  const sameHead = reference.revision === material.revision;
  // A divergent material revision can still leave the verified checkout
  // bound to the original report. Reuse the snapshot taken before validation.
  if (bound && current?.digest === reference.revision) requireCoverage(evaluated.head, current.files);
  if (bound || sameBase) {
    for (const file of Object.keys(reference.baseline.files)) {
      requireProof(Object.hasOwn(report.baseline.files, file) && Object.hasOwn(evaluated.base, file), 'missing:inventory');
    }
  }
  if (bound || (sameBase && sameHead)) {
    const changed = new Set(report.changes.map(change => change.path));
    const paths = reference.changes.map(change => change.path);
    requireProof(paths.every(file => changed.has(file)), 'missing:changes');
    inspect('review', () => {
      const covered = new Set(review.files);
      requireProof(paths.every(file => covered.has(file)), 'missing:review');
    });
  }
  // Keep the private review link separate even before the first suspension.
  inspect('review', () => requireProof(equal(link, receipt), 'mismatch:proof'));
  requireProof(sameProof && sameContext && equal(common, expected), 'mismatch:proof');
}

// Mode-only paths are absent from the v1 report. Use the reconstructed
// delivery only for the original evaluation, and check presence, not values.
function inspectModePresence({ route, proven, material, review, validation, local }, quality, approval, inspect) {
  if (route !== 'consolidated' || approval.route !== route || !local || proven?.prClass !== 'product' ||
      material.documentationOnly === true || !matchesReceiptTarget(approval.target, proven) ||
      quality.report.revision !== approval.revision ||
      (quality.proofDigest !== approval.proofDigest && quality.report.review.context_digest !== approval.contextDigest) ||
      !Array.isArray(approval.executions)) return;
  // Only a valid foreign ID excludes the evaluation. Missing or malformed
  // evidence leaves the other origin usable. The validator is last in the receipt.
  const validatorIds = [validation?.current?.executionId, validation?.executionId];
  if (validatorIds.some(id => text(id) && id.toLowerCase() !== approval.executions.at(-1))) return;
  const expected = new Set(approval.executions.slice(0, -1));
  const reviewers = new Set();
  const returns = review?.returns;
  for (const row of Array.isArray(returns) ? returns : []) {
    if (!text(row?.executionId)) continue;
    const id = row.executionId.toLowerCase();
    if (!expected.has(id)) return;
    reviewers.add(id);
  }

  const { base, head } = material.delivered;
  const paths = Object.keys(base).filter(path => base[path].digest === head[path]?.digest &&
    base[path].mode !== head[path].mode);
  if (!paths.length) return;
  inspect('review', () => {
    if (!equal(reviewers, expected)) return;
    const covered = new Set(review.files);
    requireProof(paths.every(path => covered.has(path)), 'missing:review');
  });
  inspect('validation', () => {
    if (!validatorIds.every(text)) return;
    const authorized = new Set(local.integration.map(row => row[0]));
    requireProof(paths.every(path => authorized.has(path)), 'missing:integration');
  });
}

// Bind each copy independently, even when the other report is absent or stale.
function reviewAuthor(report, material) {
  const link = report?.review;
  if (report?.revision === material.revision && link?.revision === material.revision &&
      hash(material.contextDigest) && link.context_digest === material.contextDigest && text(link.author)) {
    return link.author.toLowerCase();
  }
}

// Overlap ignores case, but coverage must preserve the original spelling.
function addDispatchPaths(paths, seen) {
  requireProof(Array.isArray(paths) && paths.length, 'rejected:review');
  for (const path of paths) {
    requireProof(text(path) && !/[\\:\x00-\x1f\x7f]/.test(path) &&
      path.split('/').every(part => part && part !== '.' && part !== '..') &&
      !seen.has(path.toLowerCase()), 'rejected:review');
    seen.set(path.toLowerCase(), path);
  }
}

// A partial dispatch can prove a structural error without proving any opinion.
function checkReviewDispatch({ revision, files, assignments, returns }, expectedRevision) {
  const ids = new Map();
  const roles = new Set();
  const axes = new Map([['technical', new Map()], ['requirements', new Map()]]);
  const incomplete = new Set();
  if (files != null) addDispatchPaths(files, new Map());
  for (const row of assignments ?? []) {
    const { assignmentId, role, axis, files: paths } = row ?? {};
    if (role != null) roles.add(role);
    if (assignmentId != null) {
      requireProof(text(assignmentId) && !ids.has(assignmentId.toLowerCase()), 'rejected:review');
      ids.set(assignmentId.toLowerCase(), assignmentId);
    }
    if (axis != null) requireProof(axes.has(axis), 'rejected:review');
    if (paths == null) incomplete.add(axis);
    else addDispatchPaths(paths, axes.get(axis) ?? new Map());
  }
  if (roles.size) requireProof(roles.size === 1 &&
    resolveReviewer({ projectCandidates: [...roles], userCandidates: [] }).ok, 'rejected:review');
  if (files && assignments?.every(row => row?.axis != null)) {
    for (const [axis, covered] of axes) {
      if (!incomplete.has(axis)) requireProof(covered.size === files.length &&
        files.every(path => covered.get(path.toLowerCase()) === path), 'rejected:review');
    }
  }
  // Even a partial dispatch can prove a duplicate or a case mismatch.
  // Only a complete ID set can establish that a report has no assignment.
  if (!text(expectedRevision) || revision !== expectedRevision) return;
  const seen = new Set();
  for (const row of returns ?? []) {
    if (row?.revision !== expectedRevision || row.assignmentId == null) continue;
    const id = row.assignmentId;
    requireProof(text(id) && !seen.has(id), 'rejected:review');
    seen.add(id);
    const assignedId = ids.get(id.toLowerCase());
    if (assignedId !== undefined || ids.size === assignments?.length) {
      requireProof(assignedId === id, 'rejected:review');
    }
  }
}

// A replacement can differ at any earlier comparison. Inspect the original
// records by origin first, without relying on the first v1 refusal.
function inspectPresence(input, reconstructed, approval, inspect, rejected) {
  const { route, material, review, validation, promotions } = input;
  // Inspect both private origins before unrelated missing fields can stop them.
  inspect('common', () => requireProof(hasQualityMaterial(material?.report, rejected), 'missing:material'));
  inspect('review', () => requireProof(hasQualityReview(material?.report?.review, rejected), 'missing:review'));
  const versionVerdicts = rejected && input.expected?.prClass === 'version';
  const directVersion = versionVerdicts && route === 'direct';
  const reviewers = directVersion ? new Set() : undefined;
  if (directVersion) {
    inspect('review', () => {
      checkReviewFormats(review, material?.report?.review);
      if (review) checkReviewDispatch(review, material?.revision);
    });
    const inventories = [material?.evaluated];
    if (reconstructed) inventories.push(material?.delivered);
    for (const inventory of inventories) {
      inspect('common', () => checkBlobFormats(inventory?.base));
      inspect('common', () => checkBlobFormats(inventory?.head));
    }
  }
  if (rejected && text(review?.revision) && review.revision === material?.revision &&
      Array.isArray(review.assignments) && Array.isArray(review.returns)) {
    const assignments = new Map(review.assignments.map(row => [row?.assignmentId, row]));
    const authors = Array.isArray(review.authors) ? review.authors.filter(text) : [];
    const executions = new Set(authors.map(id => id.toLowerCase()));
    const author = reviewers && reviewAuthor(material.report, material);
    if (author) executions.add(author);
    for (const row of review.returns) inspect('review', () => {
      checkOpinion(row, review.revision, assignments, executions, directVersion);
      // Only complete opinions can collide with the author verified on disk.
      reviewers?.add(row.executionId.toLowerCase());
    });
  }
  inspect('common', () => {
    required('route', route);
    requireProof(hasTargetFields(input), 'missing:target');
    requireMaterial(material, reconstructed);
    const { evaluated, delivered, baseBytes } = material;
    for (const inventory of reconstructed ? [evaluated, delivered] : [evaluated]) {
      checkInventoryEntries(inventory);
      for (const tree of [inventory.base, inventory.head]) {
        requireProof(typeof tree === 'object' && !Array.isArray(tree) && Object.keys(tree).every(text), 'missing:inventory');
      }
    }
    if (approval) {
      for (const { side, name } of approval.evidence) {
        if (side === 'base') requireProof(text(baseBytes?.[name]), 'missing:baseBytes');
      }
    }
  });
  inspect('review', () => {
    const lists = reviewLists(review);
    if (versionVerdicts && !directVersion) {
      requireProof(lists.every(rows => rows == null || Array.isArray(rows)), 'rejected:review');
    }
    required('review', review?.revision, ...lists);
    // The aggregate verifier also refuses incomplete opinions. Keep missing
    // fields distinct from a verdict against the review.
    if (Array.isArray(review.assignments)) review.assignments.forEach(requireAssignment);
    if (Array.isArray(review.returns)) review.returns.forEach(requireReturn);
    if (directVersion) review.returns.forEach(requireFindingFields);
    // Withdrawal checks each opinion at its own revision. Only a current
    // set can establish a joint rejection alongside the individual checks.
    const lossOnly = directVersion && (review.revision !== material?.revision ||
      review.returns.some(row => row.revision !== material.revision));
    inspect('review', () => requireApproval('review', () => hasReviewEvidence(review)), { lossOnly });
    if (lossOnly) requireProof(review.authors.length && review.authors.every(text) &&
      review.assignments.length === review.returns.length, 'rejected:review');
  });
  if (versionVerdicts) inspectValidationVerdicts(input, inspect);
  inspect('validation', () => {
    requireValidation(validation);
    // A mismatch can mask rejection in either report in the joint decision.
    const { result } = validation.current;
    requireProof(result.status === 'PASS', 'rejected:gates');
    const { approvals } = gateReports(result, validation.gates);
    requireProof(approvals.every(Boolean), 'rejected:gates');
  }, { lossOnly: versionVerdicts });
  inspect('validation', () => {
    required('promotions', promotions);
    requireProof(Array.isArray(promotions) && (route == null || promotions.length >= minimumPromotions(route)), 'missing:promotions');
    if ((route == null || route === 'consolidated') && Object.hasOwn(input, 'local')) {
      requireLocal(input);
      // A replacement can differ at any step, even within the same approval.
      // Check each record on its own before comparing runs or revisions.
      for (const { handoff, approval } of promotions) {
        checkHandoffFields(handoff);
        checkTdd(handoff, handoff.revision);
        checkLocalActors(approval);
      }
      return;
    }
    if (route === 'direct') {
      if (input.expected?.prClass !== 'version' && material.documentationOnly !== true) requireTdd(material);
      return;
    }
    for (const step of promotions) {
      requireProof(hasTargetFields(step), 'missing:target');
      requireHandoff(step.handoff);
      requireTdd(step.handoff);
    }
  });
  return reviewers;
}

// Withdrawal only. A refused review cannot supply the revision for the
// validator. Check its own evidence against the material instead. Absence of
// a proven loss here never grants eligibility or replaces the joint decision.
export function lostF6Controls(input, options = {}) {
  return inspectLosses(input, options, undefined, options.generated);
}

function inspectLosses(input, { suspended = true, reconstructed = true, rootVerified = reconstructed, approval,
  onRejected }, read, generated) {
  const { material, review, validation } = input;
  const lost = { common: false, review: false, validation: false };
  const rejected = { ...lost };
  const versionVerdicts = onRejected && input.expected?.prClass === 'version';
  function inspect(origin, check, { boundTrial, lossOnly } = {}) {
    // A loss settles withdrawal, but can precede an independent rejection.
    const settled = onRejected ? rejected : lost;
    if (settled.common || settled[origin]) return;
    try { return check(); }
    catch (error) {
      // Divergence can belong to a replacement evaluation during suspension.
      // A read error never proves loss, and cannot hide another failed check.
      if (!(error instanceof Refusal)) return;
      const [category] = error.message.split(':');
      // A v1 rejected:gates from the joint check may mean only missing status.
      // For a first version refusal, inspectPresence assessed those verdicts.
      if (category === 'rejected' && !lossOnly) rejected[origin] = true;
      if (category === 'missing' || category === 'rejected' || (!suspended && category === 'stale') ||
        (category === 'mismatch' && (!suspended || boundTrial))) lost[origin] = true;
    }
  }
  const original = approval?.eligible === true && matchesReceiptTarget(approval.target, input.expected)
    ? approval : undefined;
  const reviewers = inspectPresence(input, reconstructed, original, inspect, onRejected ? rejected : undefined);
  const current = inspect('common', () => checkCoverage(input, reconstructed, rootVerified));
  inspect('common', () => {
    checkRoute(input.route);
    decisionTarget(input);
  });
  const comparable = suspended && original && text(validation?.executionId);
  const replaced = comparable && validation.executionId.toLowerCase() !== original.executions?.at(-1);
  if (input.expected?.prClass === 'version' && !replaced) {
    // A replacement trial cannot establish a mismatch in the suspended receipt.
    const boundTrial = comparable && matchesReceiptTarget(original.target, input.proven) &&
      material?.release?.executionId === validation.executionId;
    if (versionVerdicts) {
      inspect('validation', () => checkReleaseFormat(material?.release));
      const trial = inspect('validation', () => currentTrial(input, generated));
      if (trial) inspect('validation', () => inspectReleaseVerdicts(trial));
    }
    // The joint check preserves v1 losses. Only the per-stage checks above
    // can attribute a negative verdict to this artifact and operation.
    inspect('validation', () => checkRelease(input, generated), { boundTrial, lossOnly: versionVerdicts });
  }
  checkMaterial(input, input.expected, { inspect, reconstructed, rootVerified, read, versionVerdicts,
    inspectReport(quality) {
      if (quality.losses) {
        lost.common ||= quality.losses.common;
        lost.review ||= quality.losses.review;
        if (quality.rejected?.common) rejected.common = true;
        if (quality.rejected?.review) rejected.review = true;
      }
      if (quality.ok && reconstructed && suspended && original && !replaced) {
        inspect('common', () => inspectModePresence(input, quality, original, inspect));
      }
      if (quality.ok && !quality.unavailable && reviewers?.size && quality.proofDigest === material.proofDigest) {
        inspect('review', () => requireProof(!reviewers.has(reviewAuthor(quality.report, material)), 'rejected:review'));
      }
      if (quality.ok) return inspectQuality(input, quality, inspect, current, original);
    } });
  const directVersion = versionVerdicts && input.route === 'direct';
  const participants = inspect('review', () => checkParticipants(review, material.report.review,
    directVersion ? material.revision : review.revision, directVersion));
  inspect('validation', () => checkValidation(validation, material, participants ?? new Set()), { lossOnly: versionVerdicts });
  inspect('validation', () => checkPromotions(input, input.expected, rootVerified));
  inspect('review', () => checkLocalAuthors(input));
  onRejected?.({ review: rejected.common || rejected.review, validation: rejected.common || rejected.validation });
  return { review: lost.common || lost.review, validation: lost.common || lost.validation };
}

// Ship supplies independent trusted inputs per §14.1. material contains the
// validated report, root and report/context paths, its three digests and both
// inventories. Direct TDD uses handoff-shaped red/green records. Git steps
// bind expected/proven. Local steps bind approval and paths to the handoff.
// This decision neither publishes a status nor authorizes merge.
export function decideF6(input, options = {}) {
  let stage = 'input';
  // Share the pinned validation only within this decision and its withdrawal.
  let quality;
  const read = material => quality ??= readQuality(material);
  try {
    const { route, material, review, validation } = input ?? {};
    checkRoute(route);
    const target = decisionTarget(input);
    required('proof', material, review, validation);
    stage = 'material';
    if (target.prClass === 'version') {
      // Only the adapter supplies this binding. JSON fields cannot grant it.
      const { generated } = options;
      requireProof(generated && generated.target === input.expected && generated.delivered === material.delivered &&
        isValidSemVer(generated.version) && material.documentationOnly !== true, 'rejected:generated');
    }
    checkMaterial(input, target, { read });
    stage = 'review';
    const participants = checkParticipants(review, material.report.review, material.revision);
    stage = 'validation';
    checkValidation(validation, review, participants);
    if (target.prClass === 'version') checkRelease(input, options.generated);
    stage = 'promotions';
    checkPromotions(input, target);
    checkLocalAuthors(input);
    const { revision, contextDigest, proofDigest } = material;
    return { eligible: true, route, target, revision, contextDigest, proofDigest };
  } catch (error) {
    const reason = error instanceof Refusal ? error.message : 'inconclusive:' + stage;
    const result = { eligible: false, reason: 'E_QUALITY:' + reason };
    if (options?.withdrawal) result.lost = inspectLosses(input, options.withdrawal, read, options.generated);
    return result;
  }
}
