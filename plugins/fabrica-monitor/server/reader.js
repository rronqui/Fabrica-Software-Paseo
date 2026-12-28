var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};

// tdd-orchestrator/lib/quality.mjs
import path from "node:path";
function canonical(file) {
  if (!text(file) || file.includes("\\") || /[:\x00-\x1f\x7f]/.test(file) || path.posix.isAbsolute(file)) throw Error("invalid relative path");
  if (file.split("/").some((p) => !p || p === "." || p === ".." || p !== p.trim() || p.endsWith("."))) throw Error("invalid path segment");
  if (file.split("/").some((p) => p.toLowerCase() === ".git")) throw Error("Git internal path refused");
  return file;
}
function validPath(file) {
  try {
    canonical(file);
    return true;
  } catch {
    return false;
  }
}
var text, documentationKeys, documentationFields, htmlBlockNames;
var init_quality = __esm({
  "tdd-orchestrator/lib/quality.mjs"() {
    text = (v) => typeof v === "string" && v.trim().length > 0;
    documentationKeys = ["catalog", "specification", "guide", "history"];
    documentationFields = Object.fromEntries(documentationKeys.map((key) => [key, validPath]));
    htmlBlockNames = new Set("address article aside base basefont blockquote body caption center col colgroup dd details dialog dir div dl dt fieldset figcaption figure footer form frame frameset h1 h2 h3 h4 h5 h6 head header hr html iframe legend li link main menu menuitem nav noframes ol optgroup option p param search section summary table tbody td tfoot th thead title tr track ul".split(" "));
  }
});

// core/alignment.mjs
function isTextList(value) {
  return Array.isArray(value) && [...value].every(isText);
}
function align(input, previous) {
  const { goal, criteria, risk, delivery, questions = [], decisions: decisions2 = [] } = input ?? {};
  if (!isText(goal) || !isTextList(criteria) || criteria.length === 0) {
    throw new TypeError("Alignment requires a goal and at least one acceptance criterion");
  }
  if (!["low", "high"].includes(risk) || !["local", "git"].includes(delivery)) {
    throw new TypeError("Alignment requires a valid risk and delivery mode");
  }
  const previousQuestions = previous?.questions ?? [];
  if (!isTextList(questions) || !isTextList(previousQuestions)) {
    throw new TypeError("Alignment questions must be nonempty strings");
  }
  const previousDecisions = previous?.decisions ?? [];
  if (!Array.isArray(decisions2) || !Array.isArray(previousDecisions)) {
    throw new TypeError("Alignment decisions must be arrays");
  }
  const answers = /* @__PURE__ */ new Map();
  for (const decision2 of [...previousDecisions, ...decisions2]) {
    const { question, answer } = decision2 ?? {};
    if (!isText(question) || !isText(answer)) {
      throw new TypeError("Alignment decisions require a nonempty question and answer");
    }
    if (answers.has(question) && answers.get(question) !== answer) {
      throw new Error(`Conflicting answers for alignment question: ${question}`);
    }
    answers.set(question, answer);
  }
  const pending = [.../* @__PURE__ */ new Set([...previousQuestions, ...questions])].filter((question) => !answers.has(question));
  const analysis = input.requiresAnalysis ?? previous?.requiresAnalysis ?? false;
  if (typeof analysis !== "boolean") throw Error("Invalid analysis flag");
  return {
    goal,
    criteria: [...criteria],
    risk,
    delivery,
    ...analysis ? { requiresAnalysis: true } : {},
    route: risk === "low" && !analysis ? "short" : "full",
    questions: pending,
    decisions: [...answers].map(([question, answer]) => ({ question, answer })),
    status: pending.length === 0 ? "READY" : "BLOCKED"
  };
}
var isText;
var init_alignment = __esm({
  "core/alignment.mjs"() {
    isText = (value) => typeof value === "string" && value.trim().length > 0;
  }
});

// core/plan-diagnostics.mjs
var init_plan_diagnostics = __esm({
  "core/plan-diagnostics.mjs"() {
  }
});

// core/plan-capture.mjs
var chunkSize;
var init_plan_capture = __esm({
  "core/plan-capture.mjs"() {
    init_plan_diagnostics();
    chunkSize = 64 * 1024;
  }
});

// core/routing-policy.mjs
function matches(target2, selector2) {
  return Object.entries(selector2).every(([key, value]) => target2[key === "target" ? "id" : key] === value);
}
function chainFor(snapshot, assignment) {
  const selectors = snapshot.preferences.map((item) => item.selector);
  if (![2, 3, 4].includes(snapshot.version)) return { origins: generalOrigins, selectors };
  const map2 = snapshot.assignmentPreferences;
  const value = Object.hasOwn(map2, assignment) ? map2[assignment] : void 0;
  const own = value === void 0 || value === null ? value : { target: value };
  return { origins: assignmentOrigins, selectors: [selectors[0], own, ...selectors.slice(1)] };
}
function preferenceChain(targets, selectors, origins = generalOrigins) {
  let candidates = targets;
  const preferences = origins.map((origin, index) => {
    const selector2 = selectors[index];
    if (selector2 === null) return { origin, outcome: "incompatible" };
    if (!selector2) return { origin, outcome: "absent" };
    const preferred = candidates.filter((target2) => matches(target2, selector2));
    if (!preferred.length) return { origin, outcome: "incompatible", selector: selector2 };
    candidates = preferred;
    return { origin, outcome: "applied", selector: selector2 };
  });
  return { candidates, preferences };
}
var assignments, routingActions, generalOrigins, assignmentOrigins;
var init_routing_policy = __esm({
  "core/routing-policy.mjs"() {
    assignments = Object.freeze(Object.fromEntries([
      ["draft", "routine", "documents", false, "economy"],
      ["requirements", "routine", "none", false, "economy"],
      ["architecture", "architecture", "none", false, "quality"],
      ["RED", "development", "tests", true, "fit"],
      ["GREEN", "development", "sources", true, "fit"],
      ["review-technical", "review", "none", false, "quality"],
      ["review-requirements", "review", "none", false, "quality"],
      ["validate", "routine", "none", true, "fit"]
    ].map(([assignment, floor, write, test, rank]) => [assignment, Object.freeze({ floor, write, test, rank })])));
    routingActions = Object.freeze(["discover", "doctor", "simulate", "explain"]);
    generalOrigins = Object.freeze(["demand", "personalProject", "personalGlobal", "defaults"]);
    assignmentOrigins = Object.freeze(["demand", "personalAssignment", ...generalOrigins.slice(1)]);
  }
});

// core/routing-schema.mjs
function requireValid(condition) {
  if (!condition) throw Error("Invalid routing data");
}
function fields(value, required, optional2 = {}) {
  requireValid(record(value) && Object.keys(required).every((key) => Object.hasOwn(value, key)));
  for (const [key, item] of Object.entries(value)) {
    const rules = Object.hasOwn(required, key) ? required : optional2;
    requireValid(Object.hasOwn(rules, key) && rules[key](item));
  }
  return true;
}
function list(rule, empty = false, key = JSON.stringify) {
  return (value) => Array.isArray(value) && value.length <= 512 && (empty || value.length > 0) && value.every(rule) && new Set(value.map((item) => key(item))).size === value.length;
}
function map(value, keyRule, valueRule) {
  return record(value) && Object.keys(value).length > 0 && Object.entries(value).every(([key, item]) => keyRule(key) && valueRule(item));
}
function nonempty(value, rules) {
  return fields(value, {}, rules) && Object.keys(value).length > 0;
}
function validateTargets(targets, extended = false) {
  requireValid(list(extended === true ? extendedTarget : target)(targets));
  const identities = targets.map((entry) => JSON.stringify(Object.keys(identityFields).map((key) => entry[key])));
  requireValid(new Set(identities).size === targets.length && new Set(targets.map((entry) => entry.id)).size === targets.length);
}
var forbidden, record, text2, id, externalModelId, positive, quality, cost, strategy, adapter, hash, decoder, identityFields, extendedIdentity, selectorRules, selector, ids, topFields, topOptional, restrictionRules, restrictions, costBasis, targetWith, target, extendedTarget, defaultsFields, assignmentKey, assignmentMap;
var init_routing_schema = __esm({
  "core/routing-schema.mjs"() {
    init_plan_capture();
    init_routing_policy();
    forbidden = /* @__PURE__ */ new Set(["constructor", "prototype", "__proto__"]);
    record = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
    text2 = (value) => typeof value === "string" && Boolean(value.trim());
    id = (value) => text2(value) && /^[A-Za-z0-9][A-Za-z0-9._-]{0,100}$/.test(value) && !forbidden.has(value);
    externalModelId = (value) => typeof value === "string" && value.length > 0 && value === value.trim() && value.isWellFormed() && !new RegExp("\\p{Cc}", "u").test(value) && Buffer.byteLength(value) <= 512;
    positive = (value) => Number.isSafeInteger(value) && value > 0;
    quality = (value) => [1, 2, 3].includes(value);
    cost = (value) => Number.isFinite(value) && value >= 0;
    strategy = (value) => value === "balanced";
    adapter = (value) => value === "paseo";
    hash = (value) => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
    decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
    identityFields = { adapter, authority: id, provider: id, service: id, model: id, effort: id, mode: id };
    extendedIdentity = { ...identityFields, model: externalModelId, effort: (value) => value === null || id(value) };
    selectorRules = { target: id, ...identityFields, qualityClass: quality };
    selector = (value) => nonempty(value, selectorRules);
    ids = list(id);
    topFields = { capacity: positive, limit: positive };
    topOptional = { allowedProviders: ids, maxCost: cost };
    restrictionRules = {
      ...topFields,
      ...topOptional,
      allowedTargets: ids,
      allowedData: ids,
      minQualityClass: quality,
      maxQualityClass: quality
    };
    restrictions = (value) => nonempty(value, restrictionRules);
    costBasis = { unit: id, currency: (value) => typeof value === "string" && /^[A-Z]{3}$/.test(value) };
    targetWith = (identity2) => (value) => fields(value, {
      id,
      ...identity2,
      qualityClass: quality,
      allowedData: ids
    }, { cost: (value2) => fields(value2, { amount: cost, ...costBasis }) });
    target = targetWith(identityFields);
    extendedTarget = targetWith(extendedIdentity);
    defaultsFields = {
      strategy,
      qualityClasses: (value) => Array.isArray(value) && value.length === 3 && value.every((item, index) => item === index + 1),
      floors: (value) => fields(value, {
        routine: (value2) => value2 === 1,
        development: (value2) => value2 === 2,
        architecture: (value2) => value2 === 2,
        review: (value2) => value2 === 2,
        highRisk: (value2) => value2 === 2
      })
    };
    assignmentKey = (value) => Object.hasOwn(assignments, value);
    assignmentMap = (value, entry = id) => map(value, assignmentKey, entry) && Object.keys(value).length <= Object.keys(assignments).length;
  }
});

// core/routing-authority.mjs
function routingError(code) {
  const error = Object.assign(Error(code), { code });
  routingErrors.set(error, code);
  return error;
}
var routingErrors;
var init_routing_authority = __esm({
  "core/routing-authority.mjs"() {
    init_routing_schema();
    routingErrors = /* @__PURE__ */ new WeakMap();
  }
});

// core/routing-stage.mjs
function baseAssignment(key) {
  if (key === "RED" || key === "GREEN") return "Slice" + key;
  if (Object.hasOwn(stages, key)) return stages[key][0];
}
var stages;
var init_routing_stage = __esm({
  "core/routing-stage.mjs"() {
    init_routing_policy();
    init_routing_authority();
    stages = {
      draft: ["draft", "SDD", "spec-kit-author"],
      requirements: ["requirements", "SDD", "requirements-reader"],
      architecture: ["architecture", "SDD", "architect"],
      RED: ["slice", "RED", "test-author"],
      GREEN: ["slice", "GREEN", "backend-developer"],
      "review-technical": ["Review-technical", "REVIEW", "deep-reviewer", "technical"],
      "review-requirements": ["Review-requirements", "REVIEW", "deep-reviewer", "requirements"],
      validate: ["Validate", "VALIDATE", "validator"]
    };
  }
});

// core/routing-decision.mjs
import { isDeepStrictEqual } from "node:util";
function routingInput(state, key, dataClass) {
  return {
    snapshot: state.routing,
    request: { version: 1, assignment: key, dataClass },
    risk: state.alignment.risk,
    scope: { documents: state.documents, tests: state.tests, sources: state.sources }
  };
}
function routingCandidates({ snapshot, request, risk, scope, boundTarget }) {
  const { targets, effective, floors, exact } = snapshot.policy;
  const factory = snapshot.version === 3 || snapshot.version === 4;
  const rule = assignments[request.assignment];
  const files = rule.write !== "none" && Array.isArray(scope[rule.write]) ? scope[rule.write] : [];
  const floor = Math.max(effective.minQualityClass, floors[rule.floor], risk === "high" ? floors.highRisk : 0);
  const staticRejection = (target2) => {
    if (!effective.allowedData.includes(request.dataClass) || !target2.allowedData.includes(request.dataClass)) return "DATA_DENIED";
    if (target2.qualityClass < floor || target2.qualityClass > effective.maxQualityClass) return "QUALITY_OUTSIDE";
    if (exact && !matches(target2, exact)) return "EXACT_MISMATCH";
    if (factory && boundTarget && target2.id !== boundTarget) return "EXACT_MISMATCH";
    if (factory && snapshot.fixed[request.assignment] && snapshot.fixed[request.assignment] !== target2.id) return "EXACT_MISMATCH";
    return null;
  };
  const considered = targets.map((target2) => ({ id: target2.id, reason: staticRejection(target2) }));
  return {
    rule,
    files,
    considered,
    error: rule.write !== "none" && !files.length ? "ROUTING_SCOPE_UNRESOLVED" : null,
    candidates: targets.filter((_, index) => considered[index].reason === null)
  };
}
function costRejection(target2, { maxCost, costBasis: costBasis2 }) {
  if (maxCost === void 0) return null;
  if (!sameBasis(target2.cost, costBasis2) || !Number.isFinite(target2.cost.amount) || target2.cost.amount < 0) return "COST_UNPROVEN";
  return target2.cost.amount > maxCost ? "COST_EXCEEDED" : null;
}
function ownFields(value, keys2) {
  return value && typeof value === "object" && !Array.isArray(value) && Reflect.ownKeys(value).length === keys2.length && keys2.every((key) => Object.hasOwn(value, key));
}
function recordFact(facts2, key, value) {
  if (facts2.has(key)) return facts2.get(key) === value;
  facts2.set(key, value);
  return true;
}
function recordMode(modes, target2, row) {
  const verification = row.reason === "MODE_INCOMPATIBLE" ? "incompatible" : Object.hasOwn(row, "modeVerification") ? "unverified" : "confirmed";
  const provider = modes.get(target2.provider) ?? /* @__PURE__ */ new Map();
  modes.set(target2.provider, provider);
  return recordFact(provider, target2.mode, verification);
}
function consistentModes(modes) {
  for (const provider of modes.values()) {
    const results = [...provider.values()];
    if (results.includes("unverified") && (results.includes("incompatible") || results.filter((result) => result === "confirmed").length > 1)) return false;
  }
  return true;
}
function consistentCatalog(candidates, considered) {
  const rows = new Map(considered.map((row) => [row.id, row]));
  const providers = /* @__PURE__ */ new Map();
  const models = /* @__PURE__ */ new Map();
  const efforts = /* @__PURE__ */ new Map();
  const managed = /* @__PURE__ */ new Map();
  const modes = /* @__PURE__ */ new Map();
  for (const target2 of candidates) {
    const row = rows.get(target2.id);
    const { reason } = row;
    const providerFailed = providerFailures.has(reason);
    if (!recordFact(providers, target2.provider, providerFailed ? reason : "ok")) return false;
    if (providerFailed) continue;
    const modelStatus = ["CATALOG_AMBIGUOUS", "MODEL_ABSENT"].includes(reason) ? reason : "ok";
    if (!recordFact(models, JSON.stringify([target2.provider, target2.model]), modelStatus)) return false;
    if (modelStatus !== "ok") continue;
    const announced = reason !== "EFFORT_UNANNOUNCED";
    if (!recordFact(efforts, JSON.stringify([target2.provider, target2.model, target2.effort]), announced)) return false;
    if (announced && !recordFact(managed, JSON.stringify([target2.provider, target2.model]), target2.effort === null)) return false;
    if (announced && !recordMode(modes, target2, row)) return false;
  }
  return consistentModes(modes);
}
function archivedTarget(input, decision2) {
  const { snapshot, request, risk } = input;
  const { considered, candidates, error, rule } = routingCandidates(input);
  if (!ownFields(decision2, ["request", "considered", "preferences", "selected", "reason", "observed", "error"])) return;
  const target2 = candidates.find((item) => item.id === decision2.selected);
  if (!target2 || error || decision2.error !== null || decision2.observed !== null || !ownFields(decision2.request, ["assignment", "dataClass", "risk", "origin"]) || !isDeepStrictEqual(decision2.request, {
    assignment: request.assignment,
    dataClass: request.dataClass,
    risk,
    origin: "snapshot-c"
  }) || !Array.isArray(decision2.considered) || decision2.considered.length !== considered.length) return;
  const consistent = considered.every(({ id: id2, reason }, index) => {
    const row = decision2.considered[index];
    const hasMode = row != null && Object.hasOwn(row, "modeVerification");
    if (!ownFields(row, hasMode ? ["id", "reason", "modeVerification"] : ["id", "reason"]) || row.id !== id2) return false;
    if (hasMode && (snapshot.version === 4 || row.modeVerification !== "unverified" || !(rankedReasons.has(row.reason) || row.reason === "COST_UNPROVEN" || row.reason === "COST_EXCEEDED"))) return false;
    if (reason) return row.reason === reason;
    if (id2 === target2.id) return row.reason === "SELECTED" && !costRejection(target2, snapshot.policy.effective);
    if (unavailable.has(row.reason)) return true;
    const cost2 = costRejection(snapshot.policy.targets[index], snapshot.policy.effective);
    return cost2 ? row.reason === cost2 : ["RANKED_LOWER", "PREFERENCE_FILTERED"].includes(row.reason);
  });
  if (!consistent || !consistentCatalog(candidates, decision2.considered)) return;
  const eligible2 = snapshot.policy.targets.filter((_, index) => rankedReasons.has(decision2.considered[index].reason));
  const { origins, selectors } = chainFor(snapshot, request.assignment);
  const preferred = preferenceChain(eligible2, selectors, origins);
  if (!Array.isArray(decision2.preferences) || !decision2.preferences.every((item) => ownFields(item, ["origin", "outcome"])) || !isDeepStrictEqual(
    decision2.preferences,
    preferred.preferences.map(({ origin, outcome }) => ({ origin, outcome }))
  )) return;
  const ranked = rankCandidates(preferred.candidates, risk === "high" ? "quality" : rule.rank);
  if (ranked.selected !== target2.id || ranked.reason !== decision2.reason) return;
  const remaining = new Set(preferred.candidates.map((item) => item.id));
  if (eligible2.every(({ id: id2 }) => decision2.considered.find((row) => row.id === id2).reason === (id2 === target2.id ? "SELECTED" : remaining.has(id2) ? "RANKED_LOWER" : "PREFERENCE_FILTERED"))) return target2;
}
function modeReceipt(target2, hostId, workspace, test, writes) {
  const { id: id2, provider, model, effort, mode, adapter: adapter2, authority } = target2;
  return {
    workspace: { id: workspace.id, root: workspace.root },
    hostId,
    target: { id: id2, provider, model, effort, mode, adapter: adapter2, authority },
    test,
    writes: [...writes]
  };
}
function validArchivedReceipt(state, entry) {
  const key = entry.routingKey;
  if (typeof key !== "string" || !Object.hasOwn(assignments, key) || !["routingKey", "routingDecision", "modeReceipt"].every((field) => Object.hasOwn(entry, field)) || !id(entry.hostId) || !id(entry.workspaceId) || !id(entry.dataClass) || typeof entry.cwd !== "string" || !entry.cwd) return false;
  const input = routingInput(state, key, entry.dataClass);
  if ([3, 4].includes(state.routing.version) && entry.previousAssignmentId) {
    const prior = state.jobs.find((j) => j.assignmentId === entry.previousAssignmentId);
    if (!prior || prior.sliceId !== entry.sliceId || prior.routingKey !== key) return false;
    input.boundTarget = prior.routingDecision.selected;
  }
  const target2 = archivedTarget(input, entry.routingDecision);
  if (!target2) return false;
  const { provider, model, effort, mode, adapter: adapter2, authority } = target2;
  if (!isDeepStrictEqual(entry.choice, { provider, model, effort, mode }) || entry.adapter !== adapter2 || entry.authority !== authority) return false;
  const { write, test } = assignments[key];
  const writes = write === "none" ? [] : input.scope[write];
  if (!Array.isArray(writes) || new Set(writes).size !== writes.length || !Array.isArray(entry.writes) || !isDeepStrictEqual([...entry.writes].sort(), [...writes].sort())) return false;
  const receipt2 = entry.modeReceipt;
  const expected2 = modeReceipt(target2, entry.hostId, { id: entry.workspaceId, root: entry.cwd }, test, writes);
  return ownFields(receipt2, Object.keys(expected2)) && ownFields(receipt2.workspace, Object.keys(expected2.workspace)) && ownFields(receipt2.target, Object.keys(expected2.target)) && Array.isArray(receipt2.writes) && isDeepStrictEqual(
    { ...receipt2, writes: [...receipt2.writes].sort() },
    { ...expected2, writes: expected2.writes.sort() }
  );
}
function rankCandidates(candidates, rank) {
  let group = candidates;
  let reason = "APPROVED_ORDER";
  if (rank !== "economy") {
    const score = rank === "quality" ? (item) => -item.qualityClass : (item) => Math.abs(item.qualityClass - 2);
    const highest = Math.min(...group.map(score));
    group = group.filter((item) => score(item) === highest);
    if (group.length < candidates.length) reason = rank === "quality" ? "HIGH_QUALITY" : "CLASS_FIT";
  }
  if (group.length > 1 && group.every((item) => sameBasis(item.cost, group[0].cost))) {
    const cheapest = Math.min(...group.map((item) => item.cost.amount));
    const lowest = group.filter((item) => item.cost.amount === cheapest);
    if (reason === "APPROVED_ORDER" && lowest.length < group.length) reason = "LOW_COST";
    group = lowest;
  }
  return { selected: group[0].id, reason };
}
var sameBasis, providerFailures, unavailable, rankedReasons;
var init_routing_decision = __esm({
  "core/routing-decision.mjs"() {
    init_routing_policy();
    init_routing_schema();
    sameBasis = (price, basis) => price && basis && price.unit === basis.unit && price.currency === basis.currency;
    providerFailures = /* @__PURE__ */ new Set(["PROVIDER_ABSENT", "PROVIDER_UNAVAILABLE", "CATALOG_ERROR"]);
    unavailable = /* @__PURE__ */ new Set([
      ...providerFailures,
      "CATALOG_AMBIGUOUS",
      "MODEL_ABSENT",
      "EFFORT_UNANNOUNCED",
      "MODE_INCOMPATIBLE"
    ]);
    rankedReasons = /* @__PURE__ */ new Set(["SELECTED", "RANKED_LOWER", "PREFERENCE_FILTERED"]);
  }
});

// core/execution-identity.mjs
import { isDeepStrictEqual as isDeepStrictEqual2 } from "node:util";
function executionKey({ adapter: adapter2, authority, executionId }) {
  if (adapter2 !== "paseo" || !id(authority) || !nativeId(executionId)) return null;
  return Buffer.from(JSON.stringify([adapter2, authority, executionId]), "utf8").toString("hex");
}
function keyAvailable(state, current, key) {
  return Boolean(key) && !state.jobs.some((job) => job !== current && executionKey(job) === key);
}
function correlatedProof(state, job, identityJobs = state.jobs) {
  const { runId, assignmentId: assignmentId2, correlation, hostId, workspaceId, cwd } = job;
  const key = executionKey(job);
  if (!routedJob(job) || runId !== state.runId || !nativeId(runId) || cwd !== state.root || !nativeId(cwd) || ![assignmentId2, correlation, hostId, workspaceId].every(id) || identityJobs.some((other) => other !== job && (other.assignmentId === assignmentId2 || other.correlation === correlation)) || !keyAvailable({ jobs: identityJobs }, job, key)) return null;
  return { kind: "correlated-v1", key, runId, assignmentId: assignmentId2, correlation, hostId, workspaceId, cwd };
}
function hasExecutionProof(state, job, identityJobs = state.jobs) {
  if (!routedJob(job)) return !Object.hasOwn(state, "routing");
  if ([3, 4].includes(state.routing?.version) && (job.refuted || job.stale)) return false;
  const matches2 = state.jobs.filter((current) => current.assignmentId === job.assignmentId);
  if (matches2.length !== 1 || !isDeepStrictEqual2(matches2[0], job)) return false;
  const [canonical2] = matches2;
  const expected2 = correlatedProof(state, canonical2, identityJobs);
  const proof = canonical2.executionProof;
  return Boolean(expected2 && proof && !Object.hasOwn(proof, "invalidated") && Object.entries(expected2).every(([field, value]) => Object.hasOwn(proof, field) && proof[field] === value));
}
var nativeId, routedJob;
var init_execution_identity = __esm({
  "core/execution-identity.mjs"() {
    init_routing_schema();
    nativeId = (value) => typeof value === "string" && value.length > 0;
    routedJob = (job) => job?.routingKey !== void 0;
  }
});

// core/selection.mjs
var init_selection = __esm({
  "core/selection.mjs"() {
  }
});

// core/scheduler.mjs
function checkAttempt(attempt) {
  if (!Number.isSafeInteger(attempt) || attempt < 0 || attempt > attemptLimit) throw Error("invalid attempt counter");
}
function advanceTaskAttempt({ attempt = 0, reentryIds = [] }, { type, reentryId }) {
  checkAttempt(attempt);
  if (!uniqueIdentifiers(reentryIds) || reentryIds.length > attempt) throw Error("invalid task reentry history");
  if (!["transition", "reconnect", "collect", "reenter"].includes(type)) throw Error("invalid task attempt event");
  if (type === "reenter" && !identifier(reentryId)) throw Error("task reentry ID required");
  const seen = type === "reenter" && reentryIds.some((id2) => fold(id2) === fold(reentryId));
  if (type === "reenter" && attempt < attemptLimit && !seen) {
    attempt++;
    reentryIds = [...reentryIds, reentryId];
  }
  return { attempt, reentryIds: [...reentryIds], blocked: attempt === attemptLimit };
}
var attemptLimit, fold, identifier, uniqueIdentifiers;
var init_scheduler = __esm({
  "core/scheduler.mjs"() {
    attemptLimit = 3;
    fold = (value) => value.toLowerCase();
    identifier = (value) => typeof value === "string" && value.length > 0 && value === value.trim() && !/[\x00-\x1f\x7f]/.test(value);
    uniqueIdentifiers = (values) => Array.isArray(values) && Array.from(values).every(identifier) && new Set(values.map(fold)).size === values.length;
  }
});

// core/routing-attempt.mjs
var init_routing_attempt = __esm({
  "core/routing-attempt.mjs"() {
    init_routing_authority();
    init_routing_stage();
  }
});

// core/routing-catalog.mjs
var init_routing_catalog = __esm({
  "core/routing-catalog.mjs"() {
    init_routing_schema();
  }
});

// core/proof.mjs
var init_proof = __esm({
  "core/proof.mjs"() {
    init_store();
  }
});

// adapters/registry.mjs
var init_registry = __esm({
  "adapters/registry.mjs"() {
    init_routing_authority();
  }
});

// core/routing-reentry.mjs
var init_routing_reentry = __esm({
  "core/routing-reentry.mjs"() {
    init_routing_authority();
    init_routing_attempt();
    init_routing_dispatch();
  }
});

// core/project-store.mjs
var init_project_store = __esm({
  "core/project-store.mjs"() {
    init_routing_schema();
    init_store();
  }
});

// core/factory-config.mjs
import { createHash } from "node:crypto";
function ensure(condition, code = "ROUTING_REQUEST_INVALID") {
  if (!condition) throw Error(code);
}
var sha, digest, autonomyModes, text3, decision, decisionKey, decisions, decisionHistory;
var init_factory_config = __esm({
  "core/factory-config.mjs"() {
    init_routing_policy();
    init_routing_schema();
    init_routing_config();
    sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
    digest = (value) => sha(canonicalJson(value));
    autonomyModes = Object.freeze(["manual", "advance", "recover"]);
    text3 = (v) => typeof v === "string" && !!v.trim();
    decision = (v) => fields(v, { question: text3, answer: text3 });
    decisionKey = ({ question, answer }) => JSON.stringify([question, answer]);
    decisions = list(decision, true, decisionKey);
    decisionHistory = (rows) => Array.isArray(rows) && rows.every(decision) && new Set(rows.map(decisionKey)).size === rows.length;
  }
});

// core/routing-transition.mjs
var init_routing_transition = __esm({
  "core/routing-transition.mjs"() {
    init_execution_identity();
    init_routing_authority();
  }
});

// core/factory-scheduler.mjs
var active, last, instance;
var init_factory_scheduler = __esm({
  "core/factory-scheduler.mjs"() {
    active = (job) => ["intent", "unknown", "active"].includes(job.state);
    last = (state, key, id2 = "global") => state.jobs.findLast((j) => j.routingKey === key && j.sliceId === id2);
    instance = (key, id2) => JSON.stringify([key, id2]);
  }
});

// core/factory-optimization.mjs
var init_factory_optimization = __esm({
  "core/factory-optimization.mjs"() {
    init_factory_scheduler();
    init_store();
  }
});

// deep-review/lib/protocol.mjs
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function nonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}
function hasOwn(value, key) {
  return Object.prototype.hasOwnProperty.call(value, key);
}
function errorsResult(errors, value) {
  const normalizedErrors = [...new Set(errors.filter(nonEmptyString))];
  const output = {
    ok: normalizedErrors.length === 0,
    errors: normalizedErrors
  };
  if (value !== void 0) {
    output.value = value;
    for (const [key, item] of Object.entries(value)) {
      Object.defineProperty(output, key, {
        value: item,
        enumerable: false,
        writable: false,
        configurable: false
      });
    }
  } else {
    Object.defineProperty(output, "status", {
      value: "BLOCKED",
      enumerable: false,
      writable: false,
      configurable: false
    });
  }
  return output;
}
function validResult(value) {
  return errorsResult([], value);
}
function blocked(...errors) {
  return errorsResult(errors);
}
function unknownKeys(value, allowed, prefix2, { allowNonEnumerable = /* @__PURE__ */ new Set() } = {}) {
  return Reflect.ownKeys(value).flatMap((key) => {
    if (typeof key === "symbol") return [`${prefix2}.${String(key)} is not allowed`];
    const enumerable = Object.prototype.propertyIsEnumerable.call(value, key);
    if (!allowed.has(key) && !(allowNonEnumerable.has(key) && !enumerable)) {
      return [`${prefix2}.${key} is not allowed`];
    }
    if (!enumerable && !allowNonEnumerable.has(key)) {
      return [`${prefix2}.${key} must be an own enumerable property`];
    }
    return [];
  });
}
function unknownArrayKeys(value, prefix2) {
  const errors = [];
  let ownIndexCount = 0;
  for (const key of Reflect.ownKeys(value)) {
    if (key === "length") continue;
    if (typeof key === "symbol") {
      errors.push(`${prefix2}.${String(key)} is not allowed`);
      continue;
    }
    const index = Number(key);
    const isIndex = Number.isInteger(index) && index >= 0 && index < 2 ** 32 - 1 && String(index) === key;
    if (!isIndex) {
      errors.push(`${prefix2}.${key} is not allowed`);
      continue;
    }
    ownIndexCount += 1;
    if (!Object.prototype.propertyIsEnumerable.call(value, key)) {
      errors.push(`${prefix2}.${key} must be an own enumerable property`);
    }
  }
  if (ownIndexCount !== value.length) errors.push(`${prefix2} must be a dense array without holes`);
  return errors;
}
function requireOwnEnumerable(value, fields2, prefix2, errors) {
  for (const field of fields2) {
    if (!hasOwn(value, field) || !Object.prototype.propertyIsEnumerable.call(value, field)) {
      errors.push(`${prefix2}.${field} must be an own enumerable property`);
    }
  }
}
function validateStringArrayItems(value, name, errors) {
  for (const key of Object.keys(value)) {
    const index = Number(key);
    if (!nonEmptyString(value[index])) errors.push(`${name}[${index}] must be a non-empty string`);
  }
}
function validateStringArray(value, name, errors, { allowEmpty = false } = {}) {
  if (!Array.isArray(value)) {
    errors.push(`${name} must be a non-empty array`);
    return;
  }
  errors.push(...unknownArrayKeys(value, name));
  if (!allowEmpty && value.length === 0) {
    errors.push(`${name} must be a non-empty array`);
    return;
  }
  validateStringArrayItems(value, name, errors);
}
function validateFinding(finding, index) {
  const prefix2 = `findings[${index}]`;
  if (!isRecord(finding)) return [`${prefix2} must be an object`];
  const errors = [];
  for (const key of FINDING_KEYS) {
    if (!Object.prototype.propertyIsEnumerable.call(finding, key)) {
      errors.push(`${prefix2}.${key} must be an own enumerable property`);
    }
  }
  errors.push(...unknownKeys(finding, FINDING_KEYS, prefix2));
  if (!nonEmptyString(finding.title) || finding.title.trim().length > 80) errors.push(`${prefix2}.title must be a non-empty string of at most 80 characters`);
  if (!nonEmptyString(finding.body)) errors.push(`${prefix2}.body must be a non-empty string`);
  if (!Number.isInteger(finding.priority) || finding.priority < 0 || finding.priority > 3) errors.push(`${prefix2}.priority must be an integer from 0 to 3`);
  if (typeof finding.confidence !== "number" || !Number.isFinite(finding.confidence) || finding.confidence < 0 || finding.confidence > 1) errors.push(`${prefix2}.confidence must be a number from 0 to 1`);
  if (!nonEmptyString(finding.file_path)) errors.push(`${prefix2}.file_path must be a non-empty string`);
  if (!Number.isInteger(finding.line_start) || finding.line_start < 1) errors.push(`${prefix2}.line_start must be a positive integer`);
  if (!Number.isInteger(finding.line_end) || finding.line_end < 1) errors.push(`${prefix2}.line_end must be a positive integer`);
  if (Number.isInteger(finding.line_start) && Number.isInteger(finding.line_end)) {
    if (finding.line_end < finding.line_start) errors.push(`${prefix2}.line_end must not precede line_start`);
    if (finding.line_end - finding.line_start + 1 > 10) errors.push(`${prefix2} line range must contain at most 10 lines`);
  }
  return errors;
}
function isCanonicalReviewPath(path4) {
  return nonEmptyString(path4) && !/[\\:\x00-\x1f\x7f]/.test(path4) && !path4.startsWith("/") && path4.split("/").every((part) => part !== "" && part !== "." && part !== "..");
}
function aggregatePeerInstances(results, expectedRevision, assignments2) {
  return aggregateInstances(results, expectedRevision, assignments2, (report, expected2) => {
    if (report?.revision !== expected2.reviewed_revision || !["PASS", "BLOCKED"].includes(report.status) || !nonEmptyString(report.evidence) || !Array.isArray(report.findings)) return blocked("invalid peer report");
    const errors = unknownArrayKeys(report.findings, "findings");
    for (const [index, finding] of report.findings.entries()) {
      errors.push(...validateFinding(finding, index));
    }
    return errors.length ? blocked(...errors) : validResult({
      agent: expected2.agent,
      findings: report.findings,
      status: report.status
    });
  }, (pair) => pair.agent === "peer-reviewer" ? "TDD_PEER_REVIEW" : pair.protocol_mode);
}
function aggregateInstances(results, expectedRevision, assignments2, validate, modeFor = (pair) => pair.protocol_mode) {
  const errors = [];
  if (!nonEmptyString(expectedRevision)) errors.push("expectedRevision must be a non-empty revision");
  if (!Array.isArray(assignments2) || assignments2.length === 0) return blocked("assignments must be an explicit non-empty array");
  errors.push(...unknownArrayKeys(assignments2, "assignments"));
  const expected2 = /* @__PURE__ */ new Map();
  const owners = /* @__PURE__ */ new Map();
  const modes = /* @__PURE__ */ new Set();
  for (const [index, assignment] of assignments2.entries()) {
    const path4 = `assignments[${index}]`;
    if (!isRecord(assignment)) {
      errors.push(`${path4} must be an object`);
      continue;
    }
    errors.push(...unknownKeys(assignment, /* @__PURE__ */ new Set(["id", "agent", "files"]), path4));
    requireOwnEnumerable(assignment, ["id", "agent", "files"], path4, errors);
    if (!nonEmptyString(assignment.id) || assignment.id.trim() !== assignment.id) errors.push(`${path4}.id must be a non-empty trimmed instance ID`);
    else {
      const key = assignment.id.toLowerCase();
      if (expected2.has(key)) errors.push(`${path4}.id duplicate instance ID`);
      else expected2.set(key, assignment);
    }
    const pair = REVIEWER_PRIORITY.find(({ agent }) => agent === assignment.agent);
    if (!pair) errors.push(`${path4}.agent must be a named reviewer type`);
    else modes.add(modeFor(pair));
    validateStringArray(assignment.files, `${path4}.files`, errors);
    if (Array.isArray(assignment.files)) for (const file of assignment.files) {
      if (!isCanonicalReviewPath(file)) {
        errors.push(`${path4}.files must use canonical relative paths`);
        continue;
      }
      const key = file.toLowerCase();
      if (owners.has(key)) errors.push(`${path4}.files overlap or duplicate: ${file}`);
      else owners.set(key, assignment.id);
    }
  }
  if (modes.size > 1) errors.push("instances must use a single protocol_mode; fallback requires its own round");
  if (!Array.isArray(results) || results.length === 0) errors.push("results must be a non-empty array");
  else errors.push(...unknownArrayKeys(results, "results"));
  if (errors.length) return blocked(...errors);
  const actual = /* @__PURE__ */ new Set();
  const normalized = [];
  for (const [index, item] of results.entries()) {
    const path4 = `results[${index}]`;
    if (!isRecord(item)) {
      errors.push(`${path4} must be an instance envelope`);
      continue;
    }
    errors.push(...unknownKeys(item, /* @__PURE__ */ new Set(["id", "result"]), path4));
    requireOwnEnumerable(item, ["id", "result"], path4, errors);
    if (!nonEmptyString(item.id) || item.id.trim() !== item.id) {
      errors.push(`${path4}.id must be a non-empty trimmed instance ID`);
      continue;
    }
    const key = item.id.toLowerCase();
    if (actual.has(key)) errors.push(`${path4}.id duplicate instance ID`);
    actual.add(key);
    const assignment = expected2.get(key);
    if (!assignment) {
      errors.push(`${path4}.id unexpected instance ID`);
      continue;
    }
    const pair = REVIEWER_PRIORITY.find(({ agent }) => agent === assignment.agent);
    const checked = validate(item.result, { agent: assignment.agent, reviewed_revision: expectedRevision, protocol_mode: modeFor(pair) });
    if (!checked.ok) {
      errors.push(...checked.errors.map((error) => `${path4}: ${error}`));
      continue;
    }
    for (const finding of checked.value.findings) {
      if (!isCanonicalReviewPath(finding.file_path) || !assignment.files.includes(finding.file_path)) errors.push(`${path4}: finding path is invalid or outside assignment: ${finding.file_path}`);
    }
    normalized.push({ id: assignment.id, result: checked.value });
  }
  for (const [key, assignment] of expected2) if (!actual.has(key)) errors.push(`missing expected instance: ${assignment.id}`);
  if (errors.length || normalized.length !== assignments2.length) return blocked(...errors, ...normalized.length !== assignments2.length ? ["instance result set must match assignments exactly"] : []);
  const findings = normalized.flatMap(({ result }) => result.findings.map((finding) => ({ ...finding })));
  const counts = Object.fromEntries(PRIORITIES.map((priority) => [priority, 0]));
  for (const finding of findings) counts[`P${finding.priority}`] += 1;
  const blockers = findings.filter((finding) => finding.priority <= 1);
  return validResult({
    status: blockers.length || normalized.some(({ result }) => result.status === "BLOCKED") ? "BLOCKED" : "APPROVED",
    protocol_mode: [...modes][0],
    reviewed_revision: expectedRevision,
    blockers,
    findings,
    counts,
    reviewers: normalized.map(({ id: id2 }) => id2),
    reviewer_instances: normalized.map(({ id: id2, result }) => ({ id: id2, agent: result.agent })),
    fallback_agent: [...modes][0] === "DEEP_REVIEW_FALLBACK" ? "peer-reviewer" : ""
  });
}
var REVIEW_MODES, REVIEWER_AGENTS, PROTOCOL_MODES, REMOTE_PATCH_KINDS, LOCAL_CONTEXT_KEYS, FINDING_KEYS, PRIORITIES, LOCAL_REVIEW_MODES, REVIEWER_PRIORITY;
var init_protocol = __esm({
  "deep-review/lib/protocol.mjs"() {
    REVIEW_MODES = Object.freeze([
      "PR",
      "BRANCH_BASE",
      "COMMIT",
      "CUSTOM",
      "UNCOMMITTED"
    ]);
    REVIEWER_AGENTS = Object.freeze(["deep-reviewer", "peer-reviewer"]);
    PROTOCOL_MODES = Object.freeze([
      "DEEP_REVIEW",
      "DEEP_REVIEW_FALLBACK",
      "TDD_PEER_REVIEW"
    ]);
    REMOTE_PATCH_KINDS = Object.freeze(["gh-pr-diff", "pr-uri"]);
    LOCAL_CONTEXT_KEYS = Object.freeze({
      BRANCH_BASE: /* @__PURE__ */ new Set([
        "mode",
        "revision",
        "base_ref",
        "head_ref",
        "base_revision",
        "head_revision",
        "diff"
      ]),
      COMMIT: /* @__PURE__ */ new Set(["mode", "revision", "commit_ref", "commit_revision", "diff"]),
      CUSTOM: /* @__PURE__ */ new Set(["mode", "revision", "instructions", "files", "diff", "restrictions", "excluded"]),
      UNCOMMITTED: /* @__PURE__ */ new Set(["mode", "revision", "staged", "unstaged", "untracked"])
    });
    FINDING_KEYS = /* @__PURE__ */ new Set([
      "title",
      "body",
      "priority",
      "confidence",
      "file_path",
      "line_start",
      "line_end"
    ]);
    PRIORITIES = Object.freeze(["P0", "P1", "P2", "P3"]);
    LOCAL_REVIEW_MODES = new Set(REVIEW_MODES.filter((mode) => mode !== "PR"));
    REVIEWER_PRIORITY = Object.freeze([
      Object.freeze({ agent: "deep-reviewer", protocol_mode: "DEEP_REVIEW" }),
      Object.freeze({ agent: "peer-reviewer", protocol_mode: "DEEP_REVIEW_FALLBACK" })
    ]);
  }
});

// tdd-orchestrator/lib/state.mjs
var GATES, GATE_ORIGINS, FEATURE_NAME_PATTERN, SPEC_PATH_RE, PLAN_PATH_RE, TASKS_PATH_RE, AC_SOURCE_RE;
var init_state = __esm({
  "tdd-orchestrator/lib/state.mjs"() {
    GATES = [
      "tests",
      "traceability",
      "spec_kit",
      "coverage",
      "lint",
      "type_check",
      "build",
      "security",
      "contract",
      "git_sanity"
    ];
    GATE_ORIGINS = /* @__PURE__ */ new Set(["", "TESTE", "CODIGO", "TOOLING", "REFACTOR", "SPEC-CONTRATO"]);
    FEATURE_NAME_PATTERN = "specs\\d{3}-[a-z0-9]+(?:-[a-z0-9]+)*";
    SPEC_PATH_RE = new RegExp(`^\\.\\/specs\\/${FEATURE_NAME_PATTERN}\\/spec\\.md$`);
    PLAN_PATH_RE = new RegExp(`^\\.\\/specs\\/${FEATURE_NAME_PATTERN}\\/plan\\.md$`);
    TASKS_PATH_RE = new RegExp(`^\\.\\/specs\\/${FEATURE_NAME_PATTERN}\\/tasks\\.md$`);
    AC_SOURCE_RE = new RegExp(`^\\.\\/specs\\/${FEATURE_NAME_PATTERN}\\/spec\\.md#\\S+$`);
  }
});

// core/validation.mjs
function readGates(result) {
  const parts = result.evidence.split(/\r?\nGates: /);
  if (parts.length === 1) {
    if (Object.hasOwn(result, "gates")) return result.gates;
    throw Error("Missing or ambiguous gate report", { cause: "missing:gates" });
  }
  if (parts.length !== 2 || Object.hasOwn(result, "gates")) throw Error("Missing or ambiguous gate report");
  const rows = parts[1].split("; ");
  if (rows.length !== gateNames.length) throw Error("Incomplete gate record");
  return Object.fromEntries(rows.map((row, index) => {
    const parsed = /^([a-z_]+) (PASS|NA) — ([^;\r\n]+)$/.exec(row);
    if (!parsed || parsed[1] !== gateNames[index]) throw Error("Unexpected gate entry");
    return [parsed[1], { status: parsed[2], evidence: parsed[3] }];
  }));
}
function closedObject(value, expectedKeys) {
  if (value === null || typeof value !== "object" || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return false;
  if (Reflect.ownKeys(value).length !== expectedKeys.length) return false;
  return expectedKeys.every((key) => {
    const field = Object.getOwnPropertyDescriptor(value, key);
    return field?.enumerable === true && Object.hasOwn(field, "value");
  });
}
function checkGates(gates) {
  if (!closedObject(gates, gateNames)) throw Error("validation gate report must contain exactly the canonical gates");
  let approved = true;
  for (const name of gateNames) {
    const entry = gates[name];
    const status = entry && Object.getOwnPropertyDescriptor(entry, "status")?.value;
    const fields2 = status === "FAIL" ? ["status", "evidence", "origin"] : ["status", "evidence"];
    if (!validStatuses.has(status) || !closedObject(entry, fields2)) throw Error(`invalid validation gate entry: ${name}`);
    if (typeof entry.evidence !== "string" || !entry.evidence.trim()) throw Error(`validation evidence required: ${name}`);
    if (status === "NA" && bareNa.test(entry.evidence.trim())) throw Error(`reason required for validation gate marked NA: ${name}`);
    if (status === "FAIL" && (!entry.origin || !GATE_ORIGINS.has(entry.origin))) throw Error(`invalid validation failure origin: ${name}`);
    if (status === "FAIL" || status === "NA" && requiredPass.has(name)) approved = false;
  }
  return approved;
}
var gateNames, requiredPass, validStatuses, bareNa;
var init_validation = __esm({
  "core/validation.mjs"() {
    init_state();
    gateNames = Object.freeze([...GATES]);
    requiredPass = /* @__PURE__ */ new Set(["tests", "traceability", "spec_kit", "security", "contract"]);
    validStatuses = /* @__PURE__ */ new Set(["PASS", "NA", "FAIL"]);
    bareNa = /^(?:n\s*\/?\s*a|not applicable|n[aã]o se aplica)[.! ]*$/i;
  }
});

// core/factory-proof.mjs
import { isDeepStrictEqual as same } from "node:util";
function verifyResponse(state, j, r) {
  const base = { assignment: (v) => v === j.assignmentId, revision: (v) => v === j.revision, status: text3, evidence: text3 };
  if (j.phase === "REVIEW") {
    fields(r, { ...base, findings: Array.isArray });
    const id2 = j.assignmentId;
    const report = aggregatePeerInstances([{ id: id2, result: r }], j.revision, [{ id: id2, agent: j.role, files: state.files }]);
    ensure(report.ok && (r.status === "PASS" ? report.value.status === "APPROVED" : !r.findings.length || report.value.blockers.length));
  } else if (j.phase === "VALIDATE") {
    fields(r, base, { gates: Boolean, findings: Array.isArray });
    const approved = checkGates(readGates(r));
    ensure(["PASS", "BLOCKED", "FAIL"].includes(r.status) && (r.status === "PASS" ? approved && !r.findings?.length : !approved));
  } else if (r.status === "BLOCKED") fields(r, base);
  else if (j.proposalDir && r.status === "PROPOSED") fields(r, { ...base, manifestHash: hash });
  else if (j.phase === "SDD") {
    fields(r, { ...base, sources: (v) => same(v, state.documents) });
    ensure(r.status === "COMPLETE");
  } else if (j.sliceId !== "global") {
    fields(r, base);
    ensure(!j.proposalDir && r.status === j.phase);
  } else ensure(false);
  return r;
}
function negativeResult(job) {
  if (!["BLOCKED", "FAIL"].includes(job.result?.status)) return;
  return job.phase === "VALIDATE" || job.phase === "REVIEW" && job.result.findings.length ? "QUALITY_BLOCKED" : "BLOCKED";
}
function diagnostic(job, kind, exitCode) {
  return {
    phase: job.phase,
    sliceId: job.sliceId,
    exitCode,
    failureKind: kind,
    evidenceDigest: digest([job.assignmentId, job.revision, kind, exitCode, job.result ?? null])
  };
}
function possibleDiagnostic(job) {
  const { failureKind, exitCode } = job.diagnostic;
  const maximum = process.platform === "win32" ? 4294967295 : 255;
  return (exitCode === null || failureKind === "PROOF_FAILED" && Number.isSafeInteger(exitCode) && exitCode >= 0 && exitCode <= maximum) && same(job.diagnostic, diagnostic(job, failureKind, exitCode));
}
var reviews, globalProofs, rejectionErrors;
var init_factory_proof = __esm({
  "core/factory-proof.mjs"() {
    init_factory_optimization();
    init_protocol();
    init_validation();
    init_routing_schema();
    init_factory_config();
    init_factory_scheduler();
    init_proof();
    reviews = ["review-technical", "review-requirements"];
    globalProofs = [...reviews, "validate"];
    rejectionErrors = Object.freeze({
      UNEXPECTED_CHANGE: "Unexpected change",
      EXECUTION_FAILED: "Execution failed",
      INVALID_SETTINGS: "Unexpected execution settings",
      INVALID_RESPONSE: "Invalid response",
      PROPOSAL_INVALID: "Invalid response"
    });
  }
});

// core/factory-journal.mjs
var init_factory_journal = __esm({
  "core/factory-journal.mjs"() {
    init_routing_transition();
    init_routing_absence();
    init_routing_authority();
    init_store();
    init_routing_schema();
    init_routing_config();
    init_factory_config();
    init_factory_state();
    init_factory_scheduler();
    init_factory_proof();
  }
});

// core/references.mjs
var decoder2, locationKeys, refKeys;
var init_references = __esm({
  "core/references.mjs"() {
    init_factory_config();
    init_store();
    decoder2 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
    locationKeys = ["startLine", "endLine", "kind", "subject"];
    refKeys = ["version", "project", "path", "sha256", ...locationKeys];
  }
});

// core/impact.mjs
var init_impact = __esm({
  "core/impact.mjs"() {
    init_references();
    init_store();
    init_factory_scheduler();
  }
});

// core/impact-coverage.mjs
var init_impact_coverage = __esm({
  "core/impact-coverage.mjs"() {
    init_alignment();
    init_factory_config();
    init_factory_journal();
    init_impact();
    init_references();
    init_routing_schema();
  }
});

// core/factory-plan.mjs
var init_factory_plan = __esm({
  "core/factory-plan.mjs"() {
    init_alignment();
    init_impact_coverage();
    init_dispatch();
    init_factory_journal();
    init_planning();
    init_slice();
    init_store();
    init_routing_schema();
    init_routing_config();
    init_routing_policy();
    init_routing_decision();
    init_factory_scheduler();
    init_factory_optimization();
    init_factory_config();
    init_project_config();
    init_project_store();
  }
});

// core/factory-worktree.mjs
var init_factory_worktree = __esm({
  "core/factory-worktree.mjs"() {
    init_routing_authority();
    init_store();
    init_routing_config();
    init_factory_config();
    init_factory_journal();
  }
});

// core/project-grants.mjs
var init_project_grants = __esm({
  "core/project-grants.mjs"() {
    init_factory_config();
    init_project_store();
    init_routing_schema();
  }
});

// core/review.mjs
function identity(id2) {
  if (typeof id2 !== "string" || !id2 || id2.trim() !== id2) throw Error("Invalid review identity");
  return id2.toLowerCase();
}
function addReviewExecution(executions, executionId) {
  const execution = identity(executionId);
  if (executions.has(execution)) throw Error("Review requires an independent execution");
  executions.add(execution);
}
function reviewInputs({ files, authors, assignments: assignments2, returns }) {
  if (![files, authors, assignments2, returns].every((list2) => Array.isArray(list2) && list2.length)) {
    throw Error("Incomplete review inputs");
  }
  const inventory = new Set(files);
  if (inventory.size !== files.length) throw Error("Duplicate inventory path");
  const axes2 = /* @__PURE__ */ new Map([["technical", []], ["requirements", []]]);
  const ids2 = /* @__PURE__ */ new Set();
  for (const { assignmentId: assignmentId2, axis, role, files: files2 } of assignments2) {
    const key = identity(assignmentId2);
    if (ids2.has(key) || !axes2.has(axis) || role !== assignments2[0].role || !Array.isArray(files2)) {
      throw Error("Invalid or duplicate review assignment");
    }
    ids2.add(key);
    axes2.get(axis).push({ id: assignmentId2, files: files2, agent: role });
  }
  const executions = new Set(authors.map(identity));
  const reports = /* @__PURE__ */ new Map();
  for (const report of returns) {
    addReviewExecution(executions, report.executionId);
    if (reports.has(report.assignmentId)) throw Error("Duplicate review report");
    reports.set(report.assignmentId, report);
  }
  if (reports.size !== assignments2.length) throw Error("Review count mismatch");
  return { inventory, axes: axes2, reports };
}
function covers(inventory, slices) {
  const covered = slices.flatMap((slice) => slice.files);
  return covered.length === inventory.size && new Set(covered).size === inventory.size && covered.every((file) => inventory.has(file));
}
function checkReview(input) {
  const { revision } = input;
  const { inventory, axes: axes2, reports } = reviewInputs(input);
  const findings = [];
  let ok = true;
  for (const [axis, slices] of axes2) {
    const results = slices.map(({ id: id2 }) => ({ id: id2, result: reports.get(id2) }));
    const review = aggregatePeerInstances(results, revision, slices);
    if (!review.ok) throw Error(axis + ": " + review.errors.join(", "));
    if (!covers(inventory, slices)) {
      throw Error("Review coverage mismatch for " + axis);
    }
    if (review.value.status !== "APPROVED") ok = false;
    findings.push(...review.value.findings);
  }
  return { ok, findings };
}
var init_review = __esm({
  "core/review.mjs"() {
    init_protocol();
  }
});

// core/routing-observation.mjs
var init_routing_observation = __esm({
  "core/routing-observation.mjs"() {
    init_registry();
    init_execution_identity();
    init_routing_absence();
    init_routing_authority();
    init_routing_schema();
  }
});

// core/factory-recovery.mjs
import { isDeepStrictEqual as same2 } from "node:util";
function matchesProof(job, proof) {
  const { evidenceDigest, ...detail } = proof;
  return detail.assignmentId === job.assignmentId && detail.revision === job.revision && detail.exitCode === job.diagnostic.exitCode && text3(detail.message) && (detail.assertion === null || text3(detail.assertion) && detail.assertion.length <= 2048) && Array.isArray(detail.tests) && detail.tests.length > 0 && detail.tests.every(text3) && evidenceDigest === digest(detail);
}
function boundTo(job, record2) {
  return record2?.assignmentId === job.assignmentId && record2.revision === job.revision && record2.phase === job.phase && record2.sliceId === job.sliceId;
}
function fileOrigin(job, proof, file) {
  if (!text3(file)) return;
  if (proof?.tests.includes(file)) return "TESTE";
  if (job.phase === "GREEN" && job.writes?.includes(file)) return "CODIGO";
  if (job.sliceId === "global" && Object.hasOwn(job.base?.files ?? {}, file))
    return file.endsWith(".test.mjs") ? "TESTE" : "CODIGO";
}
function blockingTarget(state, job) {
  const blockers = job.result?.findings?.filter((f) => f?.priority === 0 || f?.priority === 1) ?? [];
  if (!blockers.length) return;
  const owners = state.routing.graph.filter((s) => blockers.every((f) => s.sources.includes(f.file_path) || s.tests.includes(f.file_path)));
  if (owners.length !== 1) return;
  const [spec] = owners;
  const origin = blockers.every((f) => spec.sources.includes(f.file_path)) ? "CODIGO" : blockers.every((f) => spec.tests.includes(f.file_path)) ? "TESTE" : null;
  if (origin) return { sliceId: spec.id, origin };
}
function failureClass(state, job) {
  const target2 = job.sliceId === "global" && blockingTarget(state, job);
  return classifyFailure(job, target2 ? { origin: target2.origin } : {});
}
function matchesControl(job, fact) {
  const { confirmation, classification: c, evidenceDigest } = fact;
  return job.phase === "GREEN" && job.diagnostic?.failureKind === "PROOF_FAILED" && job.proofFailure && fact.source === "local" && fact.id === evidenceDigest && fact.incidentId === evidenceDigest && fact.assignmentId === job.assignmentId && fact.revision === job.revision && confirmation?.control && ["invalid_test", "assertion", "tool"].includes(c.cause) && c.evidenceDigest === evidenceDigest && same2(c, classifyFailure(job, confirmation));
}
function confirmedFailure(job, facts2) {
  if (!job || job.refuted || job.executionProof?.invalidated || job.conflictDigest) return;
  const entries = facts2.filter((f) => f.type === "failure" && f.assignmentId === job.assignmentId);
  if (entries.some((f) => f.revision !== job.revision || !boundTo(job, f.classification) || !hash(f.evidenceDigest) || f.classification.evidenceDigest !== f.evidenceDigest || facts2.some((r) => r.type === "refute" && r.refId === f.id))) return;
  const [initial, decision2] = entries;
  if (entries.length === 1 && !initial.confirmation) return initial;
  if (entries.length !== 2 || initial.classification.cause !== "ambiguous") return;
  const { stale, ...original } = job;
  if (stale && (stale.assignmentId !== job.assignmentId || stale.incidentId !== decision2.incidentId || stale.revision !== job.revision || stale.sliceId !== job.sliceId)) return;
  if (matchesControl(original, decision2)) return decision2;
}
function testIncident(job, facts2) {
  const decision2 = confirmedFailure(job, facts2);
  ensure(decision2?.confirmation && decision2.classification.cause === "invalid_test", "INTEGRATION_CONFLICT");
  return decision2.incidentId;
}
function classifyFailure(job, evidence3 = {}) {
  const { phase, sliceId, assignmentId: assignmentId2, revision, result, diagnostic: diagnostic2 } = job;
  const binding = { phase, sliceId, assignmentId: assignmentId2, revision };
  const { control, origin, findings } = evidence3;
  const proof = evidence3.proofFailure ?? job.proofFailure;
  const receipt2 = diagnostic2?.evidenceDigest ?? job.absenceProof ?? null;
  const evidenceDigest = receipt2 || proof || control || findings ? digest([binding, receipt2, proof?.evidenceDigest ?? null, control ?? null, findings ?? null, origin ?? null]) : null;
  const decision2 = (source, cause, owner, action2, pauseReason = null) => {
    const value = { ...binding, origin: source, cause, evidenceDigest, owner, action: action2, pauseReason };
    if (control && phase === "GREEN" && ["invalid_test", "assertion", "tool"].includes(cause))
      controls.set(value, structuredClone({ control, ...origin && { origin } }));
    return value;
  };
  const conflict2 = () => decision2("evidence", "conflict", "coordinator", "reconcile", "CONFLICT");
  const ambiguous = () => decision2("evidence", "ambiguous", "requirements-reader", "clarify", "EVIDENCE_REQUIRED");
  if (job.refuted || job.stale || job.conflictDigest || job.executionProof?.invalidated) return conflict2();
  if (active(job)) return decision2("execution", "uncertain", "coordinator", "reconcile", "EXECUTION_PENDING");
  if (job.state === "absent") return validAbsence(job) && !result && !diagnostic2 && !proof && !control && !findings?.length ? decision2("execution", "absent", "coordinator", "retry-absent") : conflict2();
  if (!diagnostic2) return ambiguous();
  if (findings !== void 0 && !Array.isArray(findings)) return conflict2();
  if (!possibleDiagnostic(job) || result && (result.assignment !== assignmentId2 || result.revision !== revision))
    return conflict2();
  if (job.state !== "completed" || !result) return ambiguous();
  const kind = diagnostic2.failureKind;
  if (proof && (kind !== "PROOF_FAILED" || !matchesProof(job, proof) || job.proofFailure && !same2(job.proofFailure, proof))) return conflict2();
  if (kind === "PROOF_FAILED" && !proof) return ambiguous();
  if (kind === "BLOCKED" && phase === "REVIEW" && sliceId === "global" && reviews.includes(job.routingKey) && result.status === "BLOCKED" && Array.isArray(result.findings) && !result.findings.length && text3(result.evidence) && /^ACCESS_UNAVAILABLE:\s*\S/.test(result.evidence)) {
    if (origin || control || findings?.length) return conflict2();
    return decision2("review", "transient", "coordinator", "retry");
  }
  if (kind === "PROOF_FAILED") {
    if (!["RED", "GREEN"].includes(phase) || ![phase, "PROPOSED"].includes(result.status)) return conflict2();
  } else if (kind !== "QUALITY_BLOCKED" || !["BLOCKED", "FAIL"].includes(result.status)) return ambiguous();
  const origins = /* @__PURE__ */ new Set();
  for (const gate of Object.values(result.gates ?? {})) if (gate.status === "FAIL") origins.add(gate.origin);
  if (control) {
    if (!boundTo(job, control) || control.status !== "FAIL" || !gateNames.includes(control.name) || !text3(control.evidence)) return conflict2();
    if (result.gates && result.gates[control.name]?.origin !== control.origin) return conflict2();
    if (control.origin !== "TOOLING" && (!control.origin || fileOrigin(job, proof, control.file) !== control.origin))
      return conflict2();
    origins.add(control.origin);
  }
  const blocking = (f) => f?.priority === 0 || f?.priority === 1;
  const recorded = result.findings ?? [];
  const extra = (findings ?? []).filter((f) => !recorded.some((entry) => same2(entry, f)));
  if (extra.some((f) => !boundTo(job, f))) return conflict2();
  const blockers = [...recorded, ...extra].filter(blocking);
  if (phase === "VALIDATE" && blockers.some((f) => !boundTo(job, { ...binding, ...f }))) return conflict2();
  for (const finding of blockers) {
    const source = fileOrigin(job, proof, finding.file_path);
    if (!source) return ambiguous();
    if (finding.origin && finding.origin !== source) return conflict2();
    if (sliceId === "global" && source === "CODIGO" && !origin && !finding.origin && !control && !origins.size) return ambiguous();
    origins.add(source);
  }
  if (origins.size > 1 || origin && origins.size && !origins.has(origin)) return conflict2();
  if (origins.has("TOOLING")) return decision2("TOOLING", "tool", "host-operator", "repair", "TOOL_REQUIRED");
  if (!control && !blockers.length) return ambiguous();
  if (origins.has("TESTE")) return decision2("TESTE", "invalid_test", "test-author", "request");
  if (origins.has("CODIGO") && (!proof || proof.assertion))
    return decision2("CODIGO", "assertion", "implementer", "request");
  return ambiguous();
}
var controls;
var init_factory_recovery = __esm({
  "core/factory-recovery.mjs"() {
    init_factory_config();
    init_factory_proof();
    init_factory_scheduler();
    init_scheduler();
    init_routing_absence();
    init_validation();
    init_routing_schema();
    controls = /* @__PURE__ */ new WeakMap();
  }
});

// core/factory-dispatch.mjs
var init_factory_dispatch = __esm({
  "core/factory-dispatch.mjs"() {
    init_routing_absence();
    init_store();
    init_dispatch();
    init_routing_authority();
    init_routing_transition();
    init_routing_dispatch();
    init_routing_catalog();
    init_routing_decision();
    init_routing_observation();
    init_execution_identity();
    init_routing_schema();
    init_validation();
    init_factory_config();
    init_factory_plan();
    init_impact_coverage();
    init_factory_scheduler();
    init_factory_state();
    init_factory_proof();
    init_factory_recovery();
    init_factory_optimization();
    init_factory_worktree();
    init_factory_journal();
  }
});

// core/factory-wave.mjs
function interrupted(state) {
  const wave = currentWave(state);
  if (wave?.key === "RED") return wave.repairs?.at(-1);
}
function reportView(snapshot) {
  const s = snapshot.value;
  if (s.delivery) ensure(s.finished && s.phase === "closed" && digest(receipt(s)) === digest(s.delivery), conflict);
  return describe(snapshot);
}
function describe({ value: s, version: version2 }) {
  const pending = [...s.pending, ...s.jobs.filter(active).map((j) => ({ kind: "attempt", id: j.assignmentId, reason: j.state }))];
  for (const j of s.jobs) {
    if (last(s, j.routingKey, j.sliceId) !== j || j.stale) continue;
    if (j.state === "absent" || j.sliceId === "global" && j.diagnostic)
      pending.push({ kind: "attempt", id: j.assignmentId, reason: j.diagnostic?.failureKind ?? "absent" });
  }
  return {
    runId: s.runId,
    generation: version2,
    phase: s.phase,
    capacity: s.scheduler.capacity,
    occupied: s.jobs.filter(active).length,
    remaining: s.limit - s.jobs.length,
    pending,
    slices: s.slices.map(({ id: id2, state, reason }) => {
      const j = last(s, "RED", id2);
      return { id: id2, state, reason, ...state === "redReview" && { assignmentId: j.assignmentId, proofDigest: j.proofDigest } };
    }),
    nextAction: s.refutation ? "blocked" : s.delivery ? "done" : s.finished ? "blocked" : s.alignment.status === "BLOCKED" ? "answer" : s.pending.length || s.jobs.some(active) ? "wave resume" : pending.some((p) => p.reason === "absent") ? "retry-absent" : pending.some((p) => p.reason === "QUALITY_BLOCKED") || interrupted(s) && ["stale", "green"].includes(rowFor(s, interrupted(s).sliceId).state) || s.reopening && last(s, s.reopening.firstPhase, s.reopening.sliceId)?.assignmentId === s.reopening.previousAssignmentId ? "request" : pending.length ? "blocked" : s.slices.some((r) => r.state === "redReview") ? "accept" : s.slices.some((r) => r.state === "blocked") ? "request" : s.phase === "promotion" ? "promote" : "wave next"
  };
}
function checkOpinions(state) {
  const reports = reviews.map((k) => last(state, k));
  ensure(reports.every((j) => passed(j) && j.output === state.current.digest && j.revision === state.current.digest && j.result.status === "PASS"), conflict);
  const result = checkReview({
    revision: state.current.digest,
    files: state.files,
    authors: state.jobs.filter((j) => j.executionId && j.writes.length).map(executionKey),
    assignments: reports.map(({ assignmentId: assignmentId2, axis, role }) => ({ assignmentId: assignmentId2, axis, role, files: state.files })),
    returns: reports.map((j) => ({ ...j.result, assignmentId: j.assignmentId, executionId: executionKey(j) }))
  });
  ensure(result.ok, conflict);
  return result.findings;
}
function checkIntegration(state, allowReaders = false) {
  const revision = state.current.digest;
  const final = state.waves.at(-1);
  ensure(!state.refutation && state.slices.every((s) => s.state === "integrated") && !state.jobs.some((j) => active(j) && !(allowReaders && globalProofs.includes(j.routingKey))) && final?.integrated && final.proof.revision === revision && state.tests.every((f) => final.proof.tests[f] === state.current.files[f]) && digest(changes(state.baseline, state.current)) === digest(state.files) && state.files.every((f) => allWrites(state).includes(f) && state.current.files[f]), conflict);
  if (state.routing.route === "full") {
    const draft = last(state, "draft");
    const prepared = draft?.receipt?.output ?? draft?.output;
    ensure(passed(draft) && draft.revision === state.baseline.digest && state.documents.every((f) => state.current.files[f]) && ["requirements", "architecture"].every((k) => {
      const reader = last(state, k);
      return passed(reader) && reader.revision === prepared && reader.output === prepared && reader.result.status === "COMPLETE" && digest(reader.result.sources) === digest(state.documents) && state.documents.every((f) => reader.base.files[f] === state.current.files[f]);
    }), conflict);
  }
  for (const s of state.slices) {
    const red = last(state, "RED", s.id), green = last(state, "GREEN", s.id);
    ensure(passed(red) && passed(green) && red.acceptance?.proofDigest === red.proofDigest && Object.entries(red.proof.tests).every(([f, h]) => state.current.files[f] === h), conflict);
  }
}
function receipt(state) {
  checkIntegration(state);
  const revision = state.current.digest;
  const findings = checkOpinions(state);
  const validator = last(state, "validate");
  ensure(passed(validator) && validator.revision === revision && validator.output === revision && validator.result.status === "PASS" && !validator.result.findings?.length, conflict);
  const gates = readGates(validator.result);
  ensure(checkGates(gates), conflict);
  return {
    status: "APPROVED",
    revision,
    validator: validator.executionId,
    sourceDigest: validator.responseDigest,
    findings,
    format: validator.result.gates ? "object" : "ordered-record",
    gates
  };
}
var conflict, rowFor, currentWave, passed, allWrites;
var init_factory_wave = __esm({
  "core/factory-wave.mjs"() {
    init_review();
    init_execution_identity();
    init_routing_absence();
    init_scheduler();
    init_factory_optimization();
    init_routing_authority();
    init_store();
    init_proof();
    init_validation();
    init_factory_config();
    init_factory_scheduler();
    init_factory_journal();
    init_factory_worktree();
    init_factory_dispatch();
    init_factory_proof();
    init_factory_recovery();
    init_factory_plan();
    conflict = "INTEGRATION_CONFLICT";
    rowFor = (state, id2) => state.slices.find((s) => s.id === id2);
    currentWave = (state) => state.waves.find((w) => !w.integrated);
    passed = (j) => j?.valid && !j.stale && j.state === "completed";
    allWrites = (state) => [...state.tests, ...state.sources, ...state.documents];
  }
});

// core/project-config.mjs
var optional, keys, assignmentMap2, profileFields;
var init_project_config = __esm({
  "core/project-config.mjs"() {
    init_factory_config();
    init_factory_plan();
    init_factory_journal();
    init_factory_optimization();
    init_factory_worktree();
    init_routing_config();
    init_routing_schema();
    init_project_grants();
    init_routing_policy();
    init_store();
    init_factory_wave();
    init_project_store();
    optional = (valid) => (v) => v === null || valid(v);
    keys = (names, rule) => Object.fromEntries(names.map((name) => [name, rule]));
    assignmentMap2 = optional((v) => fields(v, {}, keys(Object.keys(assignments), optional(id))));
    profileFields = {
      strategy: (v) => ["fixed", "balanced"].includes(v),
      restrictions: (v) => fields(v, {}, Object.fromEntries(Object.entries(restrictionRules).map(([k, fn]) => [k, k === "allowedTargets" ? fn : optional(fn)]))),
      preferByAssignment: assignmentMap2,
      fixedByAssignment: assignmentMap2,
      defaultTarget: optional(id)
    };
  }
});

// core/slice.mjs
var init_slice = __esm({
  "core/slice.mjs"() {
    init_alignment();
    init_dispatch();
    init_store();
    init_proof();
    init_planning();
    init_registry();
    init_routing_config();
    init_routing_schema();
    init_routing_reentry();
    init_routing_origin();
    init_execution_identity();
    init_routing_authority();
    init_project_store();
    init_project_config();
    init_factory_plan();
  }
});

// core/wave.mjs
var axes, reviewId, validatorId, expected;
var init_wave = __esm({
  "core/wave.mjs"() {
    init_store();
    init_dispatch();
    init_slice();
    init_review();
    init_validation();
    init_scheduler();
    init_execution_identity();
    init_routing_config();
    init_routing_authority();
    init_routing_reentry();
    init_routing_origin();
    init_routing_schema();
    init_factory_wave();
    init_project_config();
    axes = ["technical", "requirements"];
    reviewId = (axis) => "Review-" + axis;
    validatorId = "Validate";
    expected = [...axes.map(reviewId), validatorId];
  }
});

// core/routing-dispatch.mjs
var init_routing_dispatch = __esm({
  "core/routing-dispatch.mjs"() {
    init_execution_identity();
    init_routing_authority();
    init_routing_absence();
    init_routing_chain();
    init_routing_attempt();
    init_routing_catalog();
    init_routing_config();
    init_routing_decision();
    init_routing_origin();
    init_routing_stage();
    init_routing_schema();
    init_scheduler();
    init_store();
    init_wave();
    init_project_config();
  }
});

// core/routing-reconcile.mjs
var init_routing_reconcile = __esm({
  "core/routing-reconcile.mjs"() {
    init_routing_authority();
    init_routing_absence();
    init_routing_chain();
    init_routing_attempt();
    init_routing_config();
    init_routing_schema();
    init_routing_observation();
    init_routing_transition();
    init_routing_observation();
  }
});

// core/dispatch.mjs
var init_dispatch = __esm({
  "core/dispatch.mjs"() {
    init_store();
    init_selection();
    init_scheduler();
    init_routing_config();
    init_routing_authority();
    init_routing_dispatch();
    init_project_config();
    init_routing_reconcile();
  }
});

// core/routing-history.mjs
var init_routing_history = __esm({
  "core/routing-history.mjs"() {
  }
});

// core/planning.mjs
var roles, planningSteps;
var init_planning = __esm({
  "core/planning.mjs"() {
    init_dispatch();
    init_routing_history();
    init_store();
    init_execution_identity();
    init_routing_config();
    init_routing_dispatch();
    init_routing_origin();
    init_routing_reentry();
    roles = { draft: "spec-kit-author", requirements: "requirements-reader", architecture: "architect" };
    planningSteps = Object.keys(roles);
  }
});

// core/routing-origin.mjs
var init_routing_origin = __esm({
  "core/routing-origin.mjs"() {
    init_planning();
    init_routing_authority();
    init_routing_decision();
    init_routing_stage();
    init_slice();
    init_store();
    init_wave();
    init_routing_decision();
  }
});

// core/routing-chain.mjs
var init_routing_chain = __esm({
  "core/routing-chain.mjs"() {
    init_execution_identity();
    init_routing_absence();
    init_routing_authority();
    init_routing_origin();
    init_routing_schema();
    init_scheduler();
    init_wave();
  }
});

// core/routing-absence.mjs
function exactData(value, expected2) {
  if (!value || typeof value !== "object" || ![null, Object.prototype].includes(Object.getPrototypeOf(value)) || Reflect.ownKeys(value).length !== Object.keys(expected2).length) return false;
  return Object.entries(expected2).every(([field, expectedValue]) => {
    const property = Object.getOwnPropertyDescriptor(value, field);
    return property && Object.hasOwn(property, "value") && property.value === expectedValue;
  });
}
function settledStartMatches(job) {
  const marker = Object.getOwnPropertyDescriptor(job, "startSettled");
  return exactData(marker?.value, { correlation: job.correlation });
}
function definitiveAbsence(job, value) {
  const binding = absenceBinding(job);
  if (!bindingFields.slice(0, -2).every((field) => typeof binding[field] === "string" && binding[field]) || !Number.isSafeInteger(binding.attempt) || binding.attempt < 0 || !Number.isSafeInteger(binding.executionAttempt)) return;
  const proof = { kind: "definitive-absence", submissionEnded: true, executionId: null, ...binding };
  if (exactData(value, proof)) return proof;
}
function validAbsence(job) {
  if (job.state !== "absent" || !eligible(job)) return false;
  return Object.hasOwn(job, "startSettled") ? settledStartMatches(job) && Boolean(definitiveAbsence(job, job.absenceProof)) : exactData(job.absenceProof, { kind: "not-invoked", correlation: job.correlation });
}
var bindingFields, absenceBinding, eligible, hasSettledStart;
var init_routing_absence = __esm({
  "core/routing-absence.mjs"() {
    init_routing_chain();
    init_routing_attempt();
    init_routing_authority();
    init_routing_schema();
    bindingFields = [
      "adapter",
      "authority",
      "hostId",
      "workspaceId",
      "cwd",
      "runId",
      "assignmentId",
      "correlation",
      "revision",
      "routingKey",
      "attempt",
      "executionAttempt"
    ];
    absenceBinding = (job) => Object.fromEntries(bindingFields.map((field) => [field, job[field]]));
    eligible = (job) => job.executionId === void 0 && job.executionProof === void 0 && job.error !== "Conflicting terminal results" && id(job.correlation);
    hasSettledStart = (job) => job.state === "unknown" && eligible(job) && settledStartMatches(job);
  }
});

// core/factory-state.mjs
import { isDeepStrictEqual as same3 } from "node:util";
import path2 from "node:path";
function taskAttempt(progress, prior, taskId) {
  if (taskId === "global") return { attempt: !prior ? 0 : prior.attempt + Number(prior.state !== "absent") };
  const index = progress.findIndex((p) => p.taskId === taskId);
  const before = progress[index] ?? {};
  const reentryId = prior?.state === "absent" ? prior.reentryId : prior?.assignmentId;
  const next = advanceTaskAttempt(before, reentryId ? { type: "reenter", reentryId } : { type: "transition" });
  ensure(!reentryId || next.reentryIds.includes(reentryId), "ROUTING_DISPATCH_LIMIT");
  const entry = { taskId, ...next };
  if (index < 0) progress.push(entry);
  else progress[index] = entry;
  return { attempt: next.attempt, ...reentryId && { reentryId } };
}
function assignmentId(key, sliceId, attempt) {
  const prefix2 = baseAssignment(key);
  return prefix2 + (sliceId === "global" || sliceId === "slice" ? "" : "-" + digest([sliceId, key])) + (attempt === 1 ? "" : attempt);
}
function scopeFor(state, key, sliceId) {
  const slice = state.routing.graph.find((s) => s.id === sliceId);
  const [, phase, defaultRole, axis] = stages[key];
  const role = key === "GREEN" ? state.routing.plan.implementer ?? defaultRole : defaultRole;
  return { phase, role, ...axis && { axis }, writes: key === "draft" ? state.documents : key === "RED" ? slice.tests : key === "GREEN" ? slice.sources : [] };
}
function verifySnapshot(snapshot) {
  const entries = Object.entries(snapshot.files).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  ensure(snapshot.digest === sha(JSON.stringify(Object.fromEntries(entries))));
}
function changes(before, after) {
  return [.../* @__PURE__ */ new Set([...Object.keys(before.files), ...Object.keys(after.files)])].filter((file) => before.files[file] !== after.files[file]).sort();
}
function derived(source, base, after, writes) {
  return changes(base, after).map((file) => {
    ensure(writes.includes(file) && hash(after.files[file]), "INTEGRATION_CONFLICT");
    return { source, file, path: file, before: base.files[file] ?? null, after: after.files[file] };
  });
}
function verifyProof2(j, slice, state) {
  const p = j.proof;
  const red = j.phase === "RED";
  ensure(p.expected === j.phase && hash(p.revision) && p.exitCode === (red ? 1 : 0) && j.proofDigest === digest([j.assignmentId, slice.id, p]) && same3(Object.keys(p.tests), slice.tests) && Object.values(p.tests).every(hash));
  const t = p.tap;
  ensure(t.testCount > 0 && t.testCount === t.passed + t.failed && !t.cancelled && !t.skipped && !t.todo && !t.otherFailures && !t.fileOnlyResult && t.assertionFailures === t.failures.length);
  if (red) {
    ensure(t.failed > 0 && slice.criteria.every((i) => t.failures.includes(
      state.alignment.criteria[i - 1].replaceAll("\\", "\\\\").replaceAll("#", "\\#")
    )));
    if (j.acceptance) {
      const a = j.acceptance;
      ensure(a.assignmentId === j.assignmentId && a.proofDigest === j.proofDigest && text3(a.reason) && text3(a.reviewer) && a.reviewer.trim() === a.reviewer && a.reviewer !== j.executionId && j.acceptanceDigest === digest(a));
    }
  } else ensure(!t.failed && !t.assertionFailures);
}
function verifyStorage(state) {
  const trees = /* @__PURE__ */ new Set(), workspaces = /* @__PURE__ */ new Set();
  for (const t of state.trees) {
    ensure(state.routing.parallelism.workspace === "worktree" && !trees.has(t.id) && (t.id === "global" || state.slices.some((s) => s.id === t.id)) && /^[a-f0-9-]{36}$/.test(t.token) && t.cwd === path2.join(path2.dirname(state.root), ".fabrica-" + t.token) && t.cwd !== state.root);
    trees.add(t.id);
    if (t.current) verifySnapshot(t.current);
    if (t.workspaceId) {
      ensure(id(t.workspaceId) && !workspaces.has(t.workspaceId) && t.binding && t.creation && !t.creation.existing.includes(sha(t.workspaceId)));
      workspaces.add(t.workspaceId);
    }
  }
  const batches = /* @__PURE__ */ new Map();
  for (const r of state.journal) {
    const tree = state.trees.find((t) => t.cwd === r.root);
    const job = state.jobs.find((j) => j.assignmentId === r.assignmentId);
    const shared = state.routing.parallelism.workspace === "shared";
    const slice = state.routing.graph.find((s) => s.id === job?.sliceId);
    const scope = shared ? job?.writes : tree?.id === "global" && job?.phase === "GREEN" ? [...slice.tests, ...slice.sources] : tree && tree.token === r.assignmentId || !tree && job?.phase === "VALIDATE" ? [...state.tests, ...state.sources, ...state.documents] : [];
    const seen = batches.get(r.batch) ?? /* @__PURE__ */ new Set();
    ensure((tree || r.root === state.root) && scope?.includes(r.file) && !seen.has(r.file) && /^[a-f0-9-]{36}$/.test(r.batch) && hash(r.baseDigest) && r.name === ".factory/runs/" + state.runId + "/journal/" + r.batch + "/" + seen.size && (r.before === null ? !r.original : hash(r.before) && r.original.hash === r.before) && (hash(r.after) || r.after === null && r.original && tree?.token === r.assignmentId && !r.output) && r.before !== r.after && ["STAGED", "BACKED_UP", "COMMITTED", "RESTORED"].includes(r.status));
    if (r.status === "COMMITTED" && r.after !== null) ensure(r.output?.hash === r.after);
    if (r.intent || ["STAGED", "BACKED_UP"].includes(r.status))
      ensure(state.pending.some((p) => p.kind === "file" && p.id === r.batch));
    seen.add(r.file);
    batches.set(r.batch, seen);
  }
}
function advanceRow(old, row) {
  const next = { ...old };
  if (old.status === "STAGED") {
    if (old.original && !old.intent) next.intent = "backup";
    else if (old.after === null) {
      ensure(old.intent === "backup");
      next.status = "COMMITTED";
      delete next.intent;
    } else Object.assign(next, { status: "BACKED_UP", intent: "create" });
  } else if (old.status === "BACKED_UP") {
    ensure(row.output?.id && row.output.hash === old.after);
    Object.assign(next, { status: "COMMITTED", output: row.output });
    delete next.intent;
  } else {
    ensure(old.status === "COMMITTED");
    if (!old.intent) next.intent = "undo";
    else if (old.original && old.intent === "undo") next.intent = "restore";
    else {
      if (old.original) {
        ensure(row.restored?.id && row.restored.hash === old.before && row.restored.mode === old.original.mode);
        next.restored = row.restored;
      }
      next.status = "RESTORED";
      delete next.intent;
    }
  }
  ensure(same3(next, row));
}
function fileBatch(state) {
  const pending = state.pending.filter((p) => p.kind === "file");
  ensure(!pending.length || pending.length === 1 && id(pending[0].id));
  return pending[0]?.id;
}
function verifyRejection(j, kind, unexpected) {
  ensure(!j.result && !j.resultDigest && ["completed", "failed"].includes(j.observedState));
  if (unexpected) ensure(kind === "UNEXPECTED_CHANGE");
  else if (j.observedState === "failed") ensure(kind === "EXECUTION_FAILED");
  else ensure(kind === "INVALID_SETTINGS" || kind === "INVALID_RESPONSE" || kind === "PROPOSAL_INVALID" && j.proposalDir);
  ensure(j.conflictDigest || j.error === rejectionErrors[kind]);
}
function verifyFailure(old, j, state, shared) {
  const negative = negativeResult(j);
  if (!Object.hasOwn(j, "diagnostic")) return ensure(j.state !== "failed" && !negative);
  const kind = j.diagnostic.failureKind;
  ensure(old && possibleDiagnostic(j) && j.valid === false && !j.proof && !j.proofDigest && !j.receipt && !j.acceptance && hash(j.responseDigest) && hash(j.output) && Array.isArray(j.delta));
  if (kind === "PROOF_FAILED" && state.routing.rule === 2) {
    const spec = state.routing.graph.find((s) => s.id === j.sliceId);
    ensure(j.proofFailure && matchesProof(j, j.proofFailure) && same3(j.proofFailure.tests, spec.tests));
  }
  const unexpected = j.delta.some((f) => j.proposalDir || !j.writes.includes(f));
  ensure(!!j.delta.length === (j.output !== j.revision) && (j.processed === void 0 || typeof j.processed === "boolean"));
  if (old.diagnostic) ensure(j.state === old.state && same3(j.result, old.result) && same3(j.manifest, old.manifest));
  else {
    ensure(!old.processed && !j.refuted);
    if (j.stale) ensure(active(old) && !j.processed && same3(old.stale, j.stale) && state.refutation && state.jobs.some((source) => same3(source.refuted, j.stale)));
  }
  if (j.state === "failed" || negative) {
    ensure(!j.manifest);
    if (!old.diagnostic) ensure(active(old) && !j.processed);
    if (j.state === "failed") verifyRejection(j, kind, unexpected);
    else ensure(j.state === "completed" && j.observedState === "completed" && !unexpected && (j.result.status === "BLOCKED" || j.phase === "VALIDATE") && kind === negative);
  } else {
    ensure(old.state === "completed" && j.state === "completed" && j.observedState === "completed" && same3(old.result, j.result) && !unexpected && j.sliceId !== "global" && ["RED", "GREEN"].includes(j.phase));
    if (shared) ensure(j.result.status === "PROPOSED" && hash(j.result.manifestHash) && (kind === "PROOF_FAILED" || kind === "PROPOSAL_INVALID") && !j.manifest);
    else {
      ensure(kind === "PROOF_FAILED" && j.result.status === j.phase && j.processed === true && j.delta.length);
      if (!old.diagnostic) {
        const tree = state.trees.find((t) => t.id === j.sliceId);
        const wave = state.waves.find((w) => !w.integrated);
        ensure(!old.manifest && tree.current.digest === j.output && wave?.key === j.phase && wave.ids.includes(j.sliceId) && last(state, j.routingKey, j.sliceId) === j && same3(j.delta, changes(j.base, tree.current)) && same3(j.manifest, derived(j.cwd, j.base, tree.current, j.writes)));
      }
    }
  }
  if (j.sliceId !== "global" && (j.processed || kind === "PROOF_FAILED") && last(state, j.routingKey, j.sliceId) === j && !j.stale) {
    const row = state.slices.find((s) => s.id === j.sliceId);
    ensure(row.state === "blocked" && row.reason === kind);
  }
}
function verifyProcessing(before, state, open, pending) {
  for (const [i, wave] of before.waves.entries()) {
    const next = state.waves[i];
    ensure(next?.id === wave.id && same3(next.ids, wave.ids));
    if (open || pending) ensure(next.key === wave.key && next.integrated === wave.integrated);
  }
  let applied;
  for (const [i, j] of state.jobs.entries()) {
    if (j.sliceId === "global" && j.routingKey !== "draft") continue;
    const old = before.jobs[i];
    ensure(j.processed === void 0 || typeof j.processed === "boolean");
    if (!old) {
      ensure(j.state === "intent" && !j.processed && !j.diagnostic && !j.result && !j.proof && !j.receipt);
      continue;
    }
    if (old.processed) {
      ensure(same3(j.receipt, old.receipt) && same3(j.proof, old.proof) && (j.valid === old.valid || j.refuted && j.valid === false) && same3(j.diagnostic, old.diagnostic));
      continue;
    }
    const proposed = j.result?.status === "PROPOSED";
    const failure = j.diagnostic?.failureKind;
    const row = state.slices.find((s) => s.id === j.sliceId);
    const blocked2 = row?.state === "blocked" && row.reason === failure;
    if (!j.processed) ensure(!j.proof && !j.receipt && !j.valid);
    if (!old.responseDigest) {
      ensure(!j.processed);
      if (!j.responseDigest) ensure(!j.result && !j.diagnostic);
      else if (j.state === "failed") ensure(!j.result && ["INVALID_RESPONSE", "INVALID_SETTINGS", "UNEXPECTED_CHANGE", "EXECUTION_FAILED", "PROPOSAL_INVALID"].includes(failure));
      else ensure(j.state === "completed" && (j.result.status === "BLOCKED" ? failure === "BLOCKED" : !j.diagnostic && (proposed || j.routingKey === "draft" && j.result.status === "COMPLETE")));
      continue;
    }
    if (!proposed) {
      ensure(same3(old.diagnostic, j.diagnostic));
      if (j.processed) ensure(!open && !pending && (failure ? !j.valid && (!row || blocked2) : j.routingKey === "draft" && j.valid && j.result.status === "COMPLETE"));
      continue;
    }
    ensure(j.output === j.revision && !j.delta.length && (!j.stale || state.refutation));
    if (!state.refutation) {
      const wave = state.waves.find((w) => !w.integrated);
      ensure(last(state, j.routingKey, j.sliceId) === j && (row ? wave?.key === j.routingKey && wave.ids.includes(j.sliceId) : !wave));
    }
    if (!j.processed && !j.diagnostic) continue;
    ensure(!j.refuted && (!failure || blocked2 && j.valid === false));
    if (failure === "PROPOSAL_INVALID") {
      ensure(!open && !pending && j.processed === true && j.diagnostic.exitCode === null && !j.proof && !j.receipt);
      continue;
    }
    ensure(open && pending === open);
    const batch = before.journal.filter((r) => r.batch === open);
    const own = batch.filter((r) => r.assignmentId === j.assignmentId);
    ensure(own.length && batch.slice(0, batch.indexOf(own[0])).every((r) => before.jobs.find((p) => p.assignmentId === r.assignmentId)?.processed));
    if (failure) {
      ensure(failure === "PROOF_FAILED" && !j.proof && !j.receipt);
      if (!old.diagnostic) ensure(!j.processed && own.every((r) => r.status === "COMMITTED" && !r.intent) && state.journal.find((r) => r.name === own.at(-1).name)?.intent === "undo");
      if (j.processed) ensure(old.diagnostic && own.every((r) => r.status === "RESTORED" && !r.intent));
    } else {
      ensure(!applied && j.processed === true && j.valid && own.every((r) => r.status === "COMMITTED" && !r.intent));
      applied = own;
      if (j.routingKey === "draft") ensure(!j.proof && same3(j.receipt, {
        status: "COMPLETE",
        sources: state.documents,
        manifestHash: j.result.manifestHash,
        output: state.current.digest
      }));
      else ensure(!j.receipt && j.proof?.revision === state.current.digest && j.proofDigest && Object.entries(j.proof.tests).every(([file, hash3]) => state.current.files[file] === hash3));
    }
  }
  const expected2 = applied ? digest({ ...before.current.files, ...Object.fromEntries(applied.map((r) => [r.file, r.after])) }) : before.current.digest;
  ensure(state.current.digest === expected2);
}
function verifyParticipants(state, batch) {
  const wave = state.waves.find((w) => !w.integrated);
  const jobs = wave ? wave.ids.map((id2) => last(state, wave.key, id2)) : [last(state, "draft")];
  ensure(jobs.every((j) => j && !active(j) && j.state !== "absent" && j.diagnostic?.failureKind !== "PROPOSAL_INVALID" && (j.processed || !j.diagnostic && j.result?.status === "PROPOSED")));
  const writers = jobs.filter((j) => !j.processed);
  ensure(writers.every((j) => !j.stale && j.state === "completed"));
  const groups = batch.filter((r, i) => r.assignmentId !== batch[i - 1]?.assignmentId);
  ensure(same3(groups.map((r) => r.assignmentId), writers.map((j) => j.assignmentId)));
  ensure(writers.every((j) => j.revision === batch[0].baseDigest));
}
function verifyAdvance(before, state, batch, i, undo, shared, transfer) {
  const row = batch[i];
  const own = (r) => !shared || r.assignmentId === row.assignmentId;
  if (undo) {
    ensure(transfer || shared && state.jobs.find((j) => j.assignmentId === row.assignmentId)?.diagnostic?.failureKind === "PROOF_FAILED");
    ensure(batch.slice(i + 1).every((r) => own(r) ? r.status === "RESTORED" : r.status === "STAGED" && !r.intent));
    ensure(batch.slice(0, i).every((r) => !own(r) || r.status === "COMMITTED" && !r.intent));
  } else {
    ensure(batch.slice(0, i).every((r) => !r.intent && (r.status === "COMMITTED" || !own(r) && r.status === "RESTORED")));
    ensure(batch.slice(i + 1).every((r) => r.status === "STAGED" && !r.intent));
  }
  if (shared) {
    const processed = new Set(before.jobs.filter((j) => j.processed).map((j) => j.assignmentId));
    ensure(!processed.has(row.assignmentId) && batch.slice(0, i).every((r) => own(r) || processed.has(r.assignmentId)));
  }
}
function verifyStart(old, j) {
  if (!old) ensure(j.state === "intent");
  if (j.state === "intent") {
    ensure(!old || old.state === "intent");
    ensure(!j.executionId && !j.executionProof && !j.startSettled && !j.absenceProof && !j.responseDigest);
  }
  if (old?.startSettled) ensure(same3(old.startSettled, j.startSettled));
  else if (Object.hasOwn(j, "startSettled")) ensure(old?.state === "intent" && hasSettledStart(j));
  if (old?.state === "absent") {
    ensure(j.state === "absent" && same3(old.absenceProof, j.absenceProof));
  } else if (j.state === "absent") {
    ensure(validAbsence(j));
    if (j.absenceProof.kind === "not-invoked")
      ensure(old.state === "intent" && same3(j, { ...old, state: "absent", absenceProof: j.absenceProof }));
    else ensure(hasSettledStart(old));
  } else ensure(!Object.hasOwn(j, "absenceProof"));
}
function verifyJournalStep(before, state) {
  const rows = state.journal, pending = fileBatch(state);
  if (!before) return ensure(!rows.length && !pending && !state.delivery && !state.jobs.length);
  const prior = before.journal, open = fileBatch(before);
  const shared = state.routing.parallelism.workspace === "shared";
  for (const [i, j] of state.jobs.entries()) {
    const old = before.jobs[i];
    verifyStart(old, j);
    if (old?.responseDigest) ensure(j.state === old.state && same3(old.result, j.result));
    else if (j.result) {
      ensure(active(old) && j.state === "completed" && j.observedState === "completed" && j.delta.every((f) => !j.proposalDir && j.writes.includes(f)));
      if (j.phase === "REVIEW") ensure(same3(state.files, changes(state.baseline, j.base)));
      verifyResponse(state, j, j.result);
    }
    verifyFailure(old, j, state, shared);
    if (j.retryReason?.diagnostic !== void 0) {
      const predecessor = state.jobs.find((p) => p.assignmentId === j.previousAssignmentId);
      ensure(j.retryReason.diagnostic === (predecessor?.state === "absent" ? predecessor.retryReason?.diagnostic : predecessor?.diagnostic?.evidenceDigest));
    }
  }
  for (const [i, j] of before.jobs.entries()) {
    const next = state.jobs[i];
    ensure((!j.processed || next.processed) && (!j.diagnostic || same3(j.diagnostic, next.diagnostic)) && same3(j.retryReason, next.retryReason));
    ensure(j.cwd === next.cwd && j.workspaceId === next.workspaceId && j.adapter === next.adapter && j.authority === next.authority && j.hostId === next.hostId && j.dataClass === next.dataClass);
  }
  if (shared) verifyProcessing(before, state, open, pending);
  else {
    if (before.origin) ensure(same3(before.origin, state.origin));
    for (const t of before.trees) {
      const next = state.trees.find((tree) => tree.id === t.id);
      ensure(next?.token === t.token && (!t.binding || same3(t.binding, next.binding)) && (!t.creation || same3(t.creation, next.creation)) && (!t.workspaceId || t.workspaceId === next.workspaceId));
    }
  }
  const start = open ? prior.findIndex((r) => r.batch === open) : prior.length;
  ensure(start >= 0 && rows.length >= prior.length);
  for (let i = 0; i < start; i++) ensure(same3(prior[i], rows[i]));
  if (before.delivery) ensure(same3(state.delivery, before.delivery));
  if (!open && !pending) return ensure(rows.length === prior.length && (shared || before.delivery || !state.delivery));
  ensure(!before.delivery && state.jobs.length === before.jobs.length);
  const batch = rows.slice(start);
  const transfer = !shared && batch[0]?.root === state.root;
  if (!open) {
    ensure(batch.length && !prior.some((r) => r.batch === pending) && !state.delivery);
    for (const [i, r] of batch.entries()) {
      ensure(r.batch === pending && r.root === batch[0].root && r.baseDigest === batch[0].baseDigest && r.status === "STAGED" && !r.output && !r.restored && r.stagedId && (!r.intent || i === 0 && r.original && r.intent === "backup"));
    }
    if (shared) verifyParticipants(before, batch);
    else if (transfer) {
      const validator = last(before, "validate");
      ensure(before.phase === "promotion" && before.waves.at(-1)?.integrated && validator?.valid && !validator.stale && validator.revision === before.current.digest && batch.every((r) => r.assignmentId === validator.assignmentId && r.baseDigest === before.baseline.digest));
    } else ensure(!prior.some((r) => r.root === state.root));
    return;
  }
  ensure(rows.length === prior.length && (!pending || pending === open) && same3(before.reopening, state.reopening));
  let changed = false;
  for (const [i, row] of batch.entries()) {
    const old = prior[start + i];
    if (same3(old, row)) continue;
    ensure(pending && !changed);
    changed = true;
    advanceRow(old, row);
    verifyAdvance(before, state, batch, i, old.status === "COMMITTED", shared, transfer);
  }
  if (pending) return ensure(!state.delivery);
  for (const r of batch) {
    ensure(!r.intent);
    if (shared) {
      const j = state.jobs.find((j2) => j2.assignmentId === r.assignmentId);
      ensure(j.processed && (j.valid ? r.status === "COMMITTED" : j.diagnostic?.failureKind === "PROOF_FAILED" && r.status === "RESTORED"));
    } else ensure(r.status === (transfer && !state.delivery ? "RESTORED" : "COMMITTED"));
  }
}
function humanWait(s) {
  return !!s && !s.finished && !s.refutation && !s.pending.length && !s.jobs.some(active) && (s.alignment.status === "BLOCKED" || s.phase === "promotion" || s.slices.some((row) => row.state === "redReview"));
}
function milestones(before, s, at, seen) {
  const facts2 = [];
  const add = (type, id2, data = {}) => facts2.push({ type, id: id2, at, source: "local", ...data });
  if (!before) add("open", "open");
  if (!before || before.phase !== s.phase || integrated(before) !== integrated(s))
    add("phase", "phase-" + s.generation, { phase: s.phase, integrated: integrated(s) });
  const decisions2 = s.alignment.decisions;
  const prior = before?.alignment.decisions ?? [];
  ensure(same3(prior, decisions2.slice(0, prior.length)));
  for (const answer of decisions2.slice(prior.length)) add("decision", digest(answer));
  for (const [i, j] of s.jobs.entries()) {
    const old = before?.jobs[i];
    if (j.diagnostic && !old?.diagnostic || j.state === "absent" && old?.state !== "absent") {
      const classification = failureClass(s, j);
      const { evidenceDigest } = classification;
      const incidentId = evidenceDigest ?? digest(["failure", j.assignmentId, j.revision]);
      add("failure", incidentId, { ...bound(j), incidentId, evidenceDigest, classification });
    }
    if (j.valid && !old?.valid && j.previousAssignmentId) {
      const prior2 = /* @__PURE__ */ new Set();
      for (let n = i - 1; n >= 0; n--) {
        const p = s.jobs[n];
        if (p.routingKey !== j.routingKey || p.sliceId !== j.sliceId) continue;
        if (p.valid) break;
        prior2.add(p.assignmentId);
      }
      const closed = /* @__PURE__ */ new Set();
      for (const f of seen.values()) {
        if (f.type === "restore") closed.add(f.incidentId);
        if (f.type === "refute") closed.add(f.refId);
      }
      for (const f of seen.values()) {
        if (f.type === "failure" && prior2.has(f.assignmentId) && !closed.has(f.incidentId) && !closed.has(f.id))
          add("restore", "restore-" + f.incidentId, { ...bound(j), incidentId: f.incidentId });
      }
    }
    if (j.acceptance && !old?.acceptance) add("decision", j.acceptanceDigest, bound(j));
    if (j.retryReason && !old && j.previousAssignmentId && s.jobs.find((p) => p.assignmentId === j.previousAssignmentId)?.state !== "absent")
      add("decision", digest([j.assignmentId, j.retryReason]), bound(j));
  }
  if (s.delivery && !before?.delivery) add("decision", digest(s.delivery), bound(last(s, "validate")));
  const from = humanWait(before), to = humanWait(s);
  if (from !== to) {
    const waitId = to ? "human-" + s.generation : [...seen.values()].findLast((f) => f.type === "wait" && f.kind === "human").waitId;
    add(to ? "wait" : "resume", (to ? "wait-" : "resume-") + waitId, { waitId, kind: "human" });
  }
  if (s.finished && !before?.finished) add("finish", "finish", { at: s.finished });
  return facts2;
}
function validateTransition(s) {
  const row = s.transition;
  ensure(s.routing.kind === s.routing.plan.routing.kind && (!s.finished || utc(s.finished)) && s.jobs.every((j) => utc(j.started) && (!Object.hasOwn(j, "ended") || utc(j.ended))));
  fields(row, { generation: (n) => Number.isSafeInteger(n) && n > 0 && n === s.generation, at: utc, facts: Array.isArray });
  const wait = { waitId: text3, kind: (k) => ["human", "operational"].includes(k) };
  const attempt = { assignmentId: id, revision: hash };
  const types = {
    open: {},
    phase: { phase: (v) => v === s.phase, integrated: (n) => n === integrated(s) },
    finish: {},
    interrupt: {},
    decision: {},
    active: attempt,
    gap: attempt,
    end: attempt,
    wait,
    resume: wait,
    refute: { refId: text3 },
    restore: { ...attempt, incidentId: text3 },
    failure: { ...attempt, incidentId: text3, evidenceDigest: (v) => v === null || hash(v), classification: Boolean }
  };
  for (const f of row.facts) {
    ensure(Object.hasOwn(types, f.type));
    const optional2 = f.type === "failure" ? { confirmation: Boolean } : attempt;
    fields(f, { type: text3, id: text3, at: utc, source: (v) => ["local", "executor"].includes(v), ...types[f.type] }, optional2);
    if (!f.assignmentId) {
      ensure(!f.revision && f.source === "local");
      continue;
    }
    const j = s.jobs.find((j2) => j2.assignmentId === f.assignmentId);
    ensure(j && j.revision === f.revision);
    if (["active", "gap", "end"].includes(f.type)) ensure(j.executionProof && j.executionId);
    if (f.type === "failure") {
      if (f.confirmation) {
        fields(f.confirmation, { control: Boolean }, { origin: text3 });
        fields(f.confirmation.control, {
          ...attempt,
          phase: text3,
          sliceId: id,
          name: text3,
          status: text3,
          origin: text3,
          file: text3,
          evidence: text3
        });
      }
      const c = f.classification;
      fields(c, {
        ...attempt,
        phase: text3,
        sliceId: id,
        origin: text3,
        cause: text3,
        owner: text3,
        action: text3,
        pauseReason: (v) => v === null || text3(v),
        evidenceDigest: (v) => hash(v) || v === null && text3(c.pauseReason)
      });
      ensure((j.diagnostic || j.proofFailure || j.refuted || ["absent", "unknown", "failed"].includes(j.state)) && c.assignmentId === j.assignmentId && c.revision === j.revision && c.phase === j.phase && c.sliceId === j.sliceId && c.evidenceDigest === f.evidenceDigest && ["uncertain", "absent", "transient", "assertion", "invalid_test", "tool", "ambiguous", "conflict"].includes(c.cause));
    }
  }
}
function verifyFactStep(before, s, seen) {
  const { at, facts: facts2 } = s.transition;
  const expected2 = milestones(before, s, at, seen);
  const links = before?.coordinationLinks ?? [];
  const current = s.coordinationLinks ?? [];
  ensure(same3(current.slice(0, links.length), links) && current.length <= links.length + 1);
  if (!same3(s.coordination, before?.coordination)) {
    ensure(before && s.coordination?.generation === s.generation && !(before.coordination?.stage === "closure" && before.coordination.status === "passed"));
  }
  ensure(same3(facts2.slice(0, expected2.length), expected2));
  if (before) {
    const reintegrated = before.reopening && !s.reopening && s.waves.at(-1)?.integrated;
    ensure(s.parentRunId === before.parentRunId && s.maxReviewRounds === before.maxReviewRounds && (s.reviewRound ?? 1) === (before.reviewRound ?? 1) + Number(!!reintegrated));
    for (const [i, wave] of s.waves.entries()) {
      const prior = before.waves[i]?.repairs ?? [], repairs = wave.repairs ?? [];
      ensure(same3(prior, repairs.slice(0, prior.length)) && repairs.length <= prior.length + 1);
      if (repairs.length > prior.length) {
        const repair = repairs.at(-1);
        const failed = last(before, "GREEN", repair.sliceId);
        ensure(!before.pending.length && !before.jobs.some(active) && before.waves[i]?.key === "GREEN" && !before.waves[i].integrated && wave.key === "RED" && failed?.assignmentId === repair.assignmentId && !failed.stale && failed.processed && failed.diagnostic?.failureKind === "PROOF_FAILED" && repair.incidentId === testIncident(failed, [...seen.values()]));
      }
    }
    ensure((!before.finished || s.finished === before.finished) && same3(before.rootId, s.rootId));
    for (const [i, j] of before.jobs.entries()) {
      const next = s.jobs[i];
      ensure(j.started === next.started && (!j.ended || j.ended === next.ended) && j.authority === next.authority && j.hostId === next.hostId && j.workspaceId === next.workspaceId && (!j.proofFailure || same3(j.proofFailure, next.proofFailure)) && (!j.diagnostic || same3(j.diagnostic, next.diagnostic)) && same3(j.retryReason, next.retryReason) && (!j.acceptance || same3(j.acceptance, next.acceptance)));
    }
  }
  const added = /* @__PURE__ */ new Map();
  const priorFacts = () => [...seen.values(), ...added.values()];
  let references;
  for (const [i, f] of facts2.entries()) {
    const key = factKey(f);
    const previous = added.get(key) ?? seen.get(key);
    if (previous) {
      ensure(same3(previous, f));
      continue;
    }
    if (i >= expected2.length) ensure(!["open", "phase", "decision", "finish"].includes(f.type));
    if (f.type === "wait" || f.type === "resume") {
      ensure(f.kind !== "human" || i < expected2.length);
      const pair = priorFacts().filter((p) => p.waitId === f.waitId);
      if (f.type === "wait") ensure(!pair.length);
      else ensure(pair.length === 1 && pair[0].type === "wait" && pair[0].kind === f.kind);
    }
    if (f.type === "refute") {
      if (!references) {
        references = /* @__PURE__ */ new Map();
        for (const p of seen.values()) references.set(p.id, references.has(p.id) ? null : p);
      }
      const original = references.get(f.refId);
      ensure(original && original.type !== "refute" && (!f.assignmentId || original.assignmentId === f.assignmentId));
    }
    if (f.type === "failure" || f.type === "restore") {
      const incident = priorFacts().filter((p) => p.incidentId === f.incidentId);
      if (f.type === "failure") {
        if (i >= expected2.length) {
          const job = s.jobs.find((j) => j.assignmentId === f.assignmentId);
          ensure(job.processed && !job.stale && last(s, "GREEN", job.sliceId) === job && matchesControl(job, f) && [...seen.values()].some((p) => p.type === "failure" && p.assignmentId === job.assignmentId && p.classification.cause === "ambiguous"));
        }
        ensure(!incident.length && !priorFacts().some((p) => p.type === "failure" && p.assignmentId === f.assignmentId && p.evidenceDigest === f.evidenceDigest));
      } else {
        const j = s.jobs.find((j2) => j2.assignmentId === f.assignmentId);
        const failed = s.jobs.find((j2) => j2.assignmentId === incident[0]?.assignmentId);
        ensure(incident.length === 1 && incident[0].type === "failure" && j.valid && j.routingKey === failed.routingKey && j.sliceId === failed.sliceId);
      }
    }
    if (f.type === "active" || f.type === "end") {
      const j = s.jobs.find((j2) => j2.assignmentId === f.assignmentId);
      ensure(!j.executionProof.invalidated && (f.type === "end" ? j.responseDigest : j.state === "active" || f.source === "executor" && j.responseDigest));
    }
    added.set(key, f);
  }
  return added;
}
function validateCoordination(event2, generation) {
  fields(event2, {
    key: (v) => typeof v === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(v),
    generation: (v) => Number.isSafeInteger(v) && v > 1 && v <= generation,
    stage: (v) => ["planning", "implementation", "review", "validation", "delivery", "release", "deployment", "closure"].includes(v),
    role: (v) => ["coordinator", "developer", "reviewer", "validator", "operator"].includes(v),
    status: (v) => ["running", "waiting", "passed", "failed"].includes(v)
  });
}
function validateState(state) {
  if (Object.hasOwn(state, "coordination")) validateCoordination(state.coordination, state.generation);
  if (Object.hasOwn(state, "coordinationLinks")) {
    const links = state.coordinationLinks;
    ensure(Array.isArray(links) && links.every(hash) && new Set(links).size === links.length);
  }
  const { routing: r, jobs } = state;
  const { digest: expected2, ...body } = r;
  ensure(decisionHistory(state.alignment.decisions) && same3(state.alignment, align({ ...r.plan.demand, decisions: state.alignment.decisions }, align(r.plan.demand))) && (!jobs.length || state.alignment.status === "READY"));
  ensure(expected2 === digest(body) && state.root === r.root && state.runId === r.plan.runId && state.limit === r.limit && state.capacity === r.ceiling && r.plan.routing.version === 2 && r.dataClass === r.plan.routing.dataClass && state.alignment.risk === r.risk && state.alignment.route === r.route && state.alignment.delivery === "local" && same3(state.alignment.criteria, r.plan.demand.criteria));
  ensure(same3(state.tests, r.graph.flatMap((s) => s.tests)) && same3(state.sources, [...new Set(r.graph.flatMap((s) => s.sources))]) && same3(state.documents, r.plan.documents ?? []) && same3(state.slices.map((s) => s.id), r.graph.map((s) => s.id)) && same3(state.scheduler.parallelism, r.parallelism) && state.scheduler.ceiling === r.ceiling && state.scheduler.capacity >= 1 && state.scheduler.capacity <= r.ceiling);
  for (const snapshot of [state.baseline, state.current]) {
    verifySnapshot(snapshot);
    verifyProjectInventory(r, snapshot);
  }
  verifyStorage(state);
  ensure(!Object.hasOwn(r.plan, "autonomy") && !Object.hasOwn(r.plan.routing, "autonomy"));
  if (r.rule === 1) ensure(!Object.hasOwn(r, "autonomy") && !Object.hasOwn(state, "transition"));
  else {
    ensure(r.rule === 2 && autonomyModes.includes(r.autonomy));
    validateTransition(state);
  }
  ensure(r.minimum === 2 * r.graph.length + (r.route === "short" ? 3 : 6) && same3(r.graph, r.plan.slices ?? [{
    id: "slice",
    tests: r.plan.tests,
    sources: r.plan.sources,
    criteria: r.plan.demand.criteria.map((_, i) => i + 1),
    dependsOn: [],
    resources: [],
    reads: []
  }]) && r.limit === r.policy.effective.limit && r.ceiling === r.policy.effective.capacity);
  for (const wave of state.waves) if (wave.integrated) {
    ensure(wave.proof?.expected === "GREEN" && wave.proof.exitCode === 0 && wave.proofDigest === digest(wave.proof) && !wave.conflict);
  }
  const attempts = /* @__PURE__ */ new Map(), correlations = /* @__PURE__ */ new Set(), executions = /* @__PURE__ */ new Set(), workspaces = /* @__PURE__ */ new Map();
  const progress = [];
  for (const j of jobs) {
    const { routingKey: key, sliceId, executionAttempt: n } = j;
    const prior = attempts.get(instance(key, sliceId));
    ensure(r.eligibility.some((e) => e.assignment === key && e.sliceId === sliceId && e.targets.includes(j.routingDecision.selected)));
    const scope = scopeFor(state, key, sliceId);
    ensure(j.runId === state.runId && j.dataClass === r.dataClass && j.hostId === jobs[0].hostId && j.authority === jobs[0].authority && id(j.correlation) && !correlations.has(j.correlation) && hash(j.revision) && n === (prior?.executionAttempt ?? 0) + 1 && n <= 3 && j.assignmentId === assignmentId(key, sliceId, n) && j.previousAssignmentId === prior?.assignmentId && (!prior || !active(prior) && prior.routingDecision.selected === j.routingDecision.selected));
    correlations.add(j.correlation);
    if (j.executionId !== void 0) {
      const identity2 = executionKey(j);
      ensure(identity2 && !executions.has(identity2));
      executions.add(identity2);
    }
    ensure(active(j) || ["absent", "failed", "completed"].includes(j.state));
    if (j.state === "absent") ensure(validAbsence(j) && !j.result && !j.proof && !j.diagnostic && !j.output && !j.manifest && !j.delta && !j.responseDigest);
    verifySnapshot(j.base);
    const task = taskAttempt(progress, prior, sliceId);
    ensure(j.base.digest === j.revision && j.taskId === sliceId && j.attempt === task.attempt && j.reentryId === task.reentryId);
    const terminal2 = j.state === "completed" || j.state === "failed";
    const proof = (terminal2 || Object.hasOwn(j, "executionProof")) && correlatedProof({ ...state, root: j.cwd }, j);
    if (terminal2 || Object.hasOwn(j, "executionProof")) {
      const invalidated = j.executionProof?.invalidated === true;
      ensure(proof && (terminal2 ? !invalidated || j.refuted : j.state === "unknown" || j.state === "active" && !invalidated) && same3(j.executionProof, invalidated ? { ...proof, invalidated: true } : proof));
    }
    if (terminal2) ensure(hash(j.responseDigest) && (j.result || j.diagnostic));
    if (j.error === "Conflicting terminal results" || Object.hasOwn(j, "conflictDigest"))
      ensure(j.refuted && j.valid === false && j.executionProof?.invalidated === true && j.error === "Conflicting terminal results" && hash(j.conflictDigest));
    if (["active", "completed"].includes(j.state)) ensure(j.executionId);
    if (j.refuted) ensure(terminal2 && j.stale && state.refutation && j.refuted.assignmentId === j.assignmentId && ["ROUTING_IDENTITY_UNVERIFIED", "ROUTING_COLLECTION_INCONCLUSIVE"].includes(j.refuted.reason));
    if (j.running) {
      const { first, last: last2, wave } = j.running;
      ensure(j.executionId && Number.isSafeInteger(first) && Number.isSafeInteger(last2) && first > 0 && first <= last2 && last2 <= state.generation && state.waves.some((w) => w.id === wave && w.ids.includes(sliceId)));
    }
    const tree = state.trees.find((t) => t.id === sliceId);
    ensure(r.parallelism.workspace === "shared" ? j.cwd === state.root : tree && j.cwd === tree.cwd && j.workspaceId === tree.workspaceId);
    ensure(!workspaces.has(j.cwd) || workspaces.get(j.cwd) === j.workspaceId);
    workspaces.set(j.cwd, j.workspaceId);
    const { sliceId: decisionId, ...decision2 } = j.routingDecision;
    const slice = r.graph.find((s) => s.id === sliceId);
    ensure(decisionId === sliceId && Object.entries(scope).every(([k, v]) => same3(j[k], v)) && validArchivedReceipt(slice ? { ...state, tests: slice.tests, sources: slice.sources } : state, { ...j, routingDecision: decision2 }));
    ensure(j.proposalDir === (r.parallelism.workspace === "shared" && j.writes.length ? proposalPath(j) : void 0));
    if (j.result) ensure(j.result.assignment === j.assignmentId && j.result.revision === j.revision && j.resultDigest === digest([proof, j.responseDigest, j.result]));
    if (j.diagnostic) {
      const d = j.diagnostic;
      ensure(d.phase === j.phase && d.sliceId === sliceId && d.evidenceDigest === digest([j.assignmentId, j.revision, d.failureKind, d.exitCode, j.result ?? null]));
    }
    const proved = j.valid || j.refuted && j.proof;
    if (proved) ensure(j.state === "completed" && j.processed && !j.diagnostic && j.result && (j.proposalDir && j.result.status === "PROPOSED" ? hash(j.result.manifestHash) : j.result.status === (slice ? j.phase : j.phase === "SDD" ? "COMPLETE" : "PASS")));
    if (slice && proved) verifyProof2(j, slice, state);
    if (slice && key === "GREEN") {
      const red = attempts.get(instance("RED", sliceId));
      ensure((red?.valid || red?.refuted && red.proof && j.stale) && red.acceptance && (!proved || same3(red.proof.tests, j.proof.tests)));
    }
    if (prior && prior.state !== "absent") ensure(text3(j.retryReason?.reason) && (prior.diagnostic && j.retryReason.diagnostic === prior.diagnostic.evidenceDigest || prior.stale));
    if (prior?.state === "absent" && !prior.stale) ensure(j.revision === prior.revision && same3(j.retryReason, prior.retryReason) && same3(j.choice, prior.choice) && j.attempt === prior.attempt && j.reentryId === prior.reentryId);
    attempts.set(instance(key, sliceId), j);
  }
  if (state.refutation) ensure(jobs.some((j) => same3(j.refuted, state.refutation)));
  ensure(same3(progress, state.progress) && jobs.length + r.minimum - attempts.size <= r.limit);
}
function proposalPath(job) {
  return ".factory/runs/" + job.runId + "/proposals/" + job.assignmentId;
}
var utc, integrated, bound, factKey;
var init_factory_state = __esm({
  "core/factory-state.mjs"() {
    init_alignment();
    init_routing_schema();
    init_routing_stage();
    init_routing_decision();
    init_routing_config();
    init_routing_absence();
    init_execution_identity();
    init_factory_config();
    init_factory_scheduler();
    init_scheduler();
    init_factory_recovery();
    init_factory_proof();
    utc = (value) => text3(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
    integrated = (s) => s.slices.filter((row) => row.state === "integrated").length;
    bound = ({ assignmentId: assignmentId2, revision }) => ({ assignmentId: assignmentId2, revision });
    factKey = (f) => JSON.stringify([f.type, f.id]);
  }
});

// core/routing-config.mjs
import { createHash as createHash2 } from "node:crypto";
function canonicalJson(value) {
  if (Array.isArray(value)) return "[" + value.map(canonicalJson).join(",") + "]";
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  const entries = Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + canonicalJson(value[key]));
  return "{" + entries.join(",") + "}";
}
function materialize(targets, origins, exact) {
  const contributions = [
    origins.demand.top,
    origins.demand.restrictions,
    origins.personalGlobal.restrictions,
    origins.projectRestrictions?.restrictions,
    origins.profile?.restrictions
  ].filter(Boolean);
  const values = (field) => contributions.filter((source) => has(source, field)).map((source) => source[field]);
  const lists = Object.fromEntries(listFields.map((field) => [field, values(field).map((list2) => new Set(list2))]));
  const allowed = (field, item) => lists[field].every((list2) => list2.has(item));
  const capacity = Math.min(...values("capacity"));
  const limit = Math.min(...values("limit"));
  const maxCost = Math.min(...values("maxCost"));
  const minQualityClass = Math.max(1, ...values("minQualityClass"));
  const maxQualityClass = Math.min(3, ...values("maxQualityClass"));
  targets = targets.filter((target2) => allowed("allowedTargets", target2.id) && allowed("allowedProviders", target2.provider) && target2.qualityClass >= minQualityClass && target2.qualityClass <= maxQualityClass).map((target2) => ({ ...target2, allowedData: target2.allowedData.filter((item) => allowed("allowedData", item)) })).filter((target2) => target2.allowedData.length);
  if (!targets.length) fail("ROUTING_POLICY_EMPTY");
  const emptyCode = exact ? "ROUTING_EXACT_UNSATISFIED" : "ROUTING_POLICY_EMPTY";
  if (exact) targets = targets.filter((target2) => matches(target2, exact));
  if (!targets.length) fail(emptyCode);
  let basis = {};
  if (Number.isFinite(maxCost)) {
    const prices = targets.flatMap((target2) => target2.cost ? [target2.cost] : []);
    const { unit, currency } = prices[0] ?? {};
    if (!prices.length || prices.some((price) => price.unit !== unit || price.currency !== currency)) fail("ROUTING_COST_BASIS");
    basis = { maxCost, costBasis: { unit, currency } };
    targets = targets.filter((target2) => target2.cost && target2.cost.amount <= maxCost);
    if (!targets.length) fail(emptyCode);
  }
  return {
    targets,
    effective: {
      capacity,
      limit,
      minQualityClass,
      maxQualityClass,
      allowedTargets: targets.map((target2) => target2.id),
      allowedProviders: [...new Set(targets.map((target2) => target2.provider))],
      allowedData: [...new Set(targets.flatMap((target2) => target2.allowedData))],
      ...basis
    }
  };
}
function verifyProjectInventory(routing, baseline) {
  const origin = routing.origins.projectRestrictions;
  const names = Object.keys(baseline.files).filter((file) => file.toLowerCase() === projectFile);
  requireValid(origin ? names.length === 1 && names[0] === projectFile && origin.hash === baseline.files[projectFile] : !names.length);
}
function validateRoutingHistory(state) {
  try {
    if ([3, 4].includes(state.routing?.version)) return validateState(state);
    requireValid(Array.isArray(state.jobs) && state.jobs.every((job) => job && typeof job === "object" && (!routeMarkers.some((field) => has(job, field)) || validArchivedReceipt(state, job))));
  } catch {
    throw routingError(checkpointInvalid);
  }
}
function validateRoutingCheckpoint(state, root, runId) {
  try {
    requireValid(!has(state, "options") && state.root === root && state.runId === runId);
    requireValid(!has(state, "adapter") || state.adapter === "paseo");
    if ([3, 4].includes(state.routing.version)) return validateState(state);
    const v2 = has(state.routing, "version") && state.routing.version === 2;
    fields(state.routing, {
      version: (value) => value === (v2 ? 2 : 1),
      policy: Boolean,
      origins: Boolean,
      preferences: Array.isArray,
      digest: hash,
      ...v2 && { assignmentPreferences: Boolean }
    });
    const { digest: digest2, ...body } = state.routing;
    const { policy, origins, preferences } = body;
    const originFields = { version: versionOne, hasPreference: (value) => typeof value === "boolean" };
    fields(origins, {
      demand: (value) => fields(value, { ...originFields, top: (value2) => fields(value2, topFields, topOptional) }, { restrictions }),
      personalProject: (value) => fields(value, originFields),
      personalGlobal: (value) => fields(value, originFields, { restrictions }),
      defaults: (value) => fields(value, originFields)
    }, { projectRestrictions: (value) => fields(value, { version: versionOne, hash, restrictions }) });
    verifyProjectInventory(state.routing, state.baseline);
    fields(policy, { ...defaultsFields, targets: Array.isArray, effective: Boolean }, { exact: selector });
    validateTargets(policy.targets);
    requireValid(policy.targets.length <= 512 && policy.targets.every((target2) => target2.adapter === (state.adapter ?? "paseo")));
    const { targets, effective } = materialize(policy.targets, origins, policy.exact);
    requireValid(same4(targets, policy.targets) && same4(effective, policy.effective));
    const known2 = new Set(targets.map((target2) => target2.id));
    requireValid(!v2 || assignmentMap(body.assignmentPreferences, (value) => value === null || known2.has(value)));
    requireValid(state.capacity === effective.capacity && state.limit === effective.limit && state.maxCost === (effective.maxCost ?? null) && same4(state.allowedProviders, effective.allowedProviders));
    requireValid(preferences.length === generalOrigins.length);
    for (const [i, origin] of generalOrigins.entries()) {
      fields(preferences[i], { origin: (value) => value === origin, outcome: id }, { selector });
      requireValid(has(preferences[i], "selector") === origins[origin].hasPreference);
    }
    requireValid(same4(preferences, preferenceChain(targets, preferences.map((entry) => entry.selector)).preferences));
    requireValid(digest2 === sha256(canonicalJson(body)));
  } catch {
    throw routingError(checkpointInvalid);
  }
  validateRoutingHistory(state);
}
var projectFile, listFields, sha256, has, versionOne, windows, fail, isRouted, same4, checkpointInvalid, routeMarkers;
var init_routing_config = __esm({
  "core/routing-config.mjs"() {
    init_factory_state();
    init_routing_authority();
    init_routing_decision();
    init_routing_schema();
    init_routing_policy();
    projectFile = ".factory/routing.json";
    listFields = ["allowedTargets", "allowedProviders", "allowedData"];
    sha256 = (bytes) => createHash2("sha256").update(bytes).digest("hex");
    has = (value, key) => value != null && Object.hasOwn(value, key);
    versionOne = (value) => value === 1;
    windows = process.platform === "win32";
    fail = (code) => {
      throw Error(code);
    };
    isRouted = (state) => has(state, "routing");
    same4 = (a, b) => canonicalJson(a) === canonicalJson(b);
    checkpointInvalid = "ROUTING_CHECKPOINT_INVALID";
    routeMarkers = ["routingKey", "routingDecision", "modeReceipt", "workspaceId", "hostId", "dataClass", "executionAttempt"];
  }
});

// core/progress-projection.mjs
import { lstatSync, realpathSync } from "node:fs";
import { isAbsolute } from "node:path";
import { isDeepStrictEqual as same5 } from "node:util";
function confirmProgressDirectory(path4, identity2) {
  if (typeof path4 !== "string" || !isAbsolute(path4) || process.platform === "win32" && !/^[a-z]:\\/i.test(path4) || !Array.isArray(identity2) || identity2.length !== 2 || realpathSync(path4) !== path4)
    throw Error(unavailable2);
  const stat = lstatSync(path4, { bigint: true });
  if (!stat.isDirectory() || !stat.ino || String(stat.dev) !== identity2[0] || String(stat.ino) !== identity2[1])
    throw Error(unavailable2);
}
function progressEdition(run, snapshot) {
  return checkedEdition(run, snapshot).edition;
}
function checkedEdition(run, snapshot) {
  const { value, version: version2 } = snapshot;
  const { root, rootId, runId, routing, baseline, integrity } = value;
  if (![3, 4].includes(routing.version) || routing.rule !== 2 || run.projectRoot !== root || run.runId !== runId || !id(runId) || !isPortableRunId(runId) || value.generation !== version2 || !hash(integrity) || !hash(routing.digest) || !hash(baseline.digest))
    throw Error(unavailable2);
  if (!Number.isSafeInteger(version2) || version2 < 1 || run.confirm(version2) !== void 0)
    throw Error(unavailable2);
  const chain = run.transitions(snapshot);
  const first = chain[0];
  const opening = first?.facts?.[0];
  if (chain.length !== version2 || first?.generation !== 1 || opening?.type !== "open" || opening.id !== "open" || opening.source !== "local" || !same5(chain.at(-1), value.transition))
    throw Error(unavailable2);
  confirmProgressDirectory(root, rootId);
  return { edition: digest([rootId, runId, routing.digest, baseline.digest, first]), chain };
}
var routingStageKeys, unavailable2;
var init_progress_projection = __esm({
  "core/progress-projection.mjs"() {
    init_factory_config();
    init_factory_recovery();
    init_factory_scheduler();
    init_factory_wave();
    init_routing_schema();
    init_store();
    init_routing_absence();
    init_routing_attempt();
    init_routing_origin();
    init_routing_policy();
    init_routing_transition();
    routingStageKeys = Object.freeze(Object.keys(assignments));
    unavailable2 = "PROGRESS_UNAVAILABLE";
  }
});

// core/store.mjs
import fs from "node:fs";
import path3 from "node:path";
import { hash as hash2 } from "node:crypto";
import { isDeepStrictEqual as isDeepStrictEqual3 } from "node:util";
function inspectDirectory(directory) {
  const stat = fs.lstatSync(directory, { bigint: true });
  if (!stat.isDirectory() || stat.isSymbolicLink() || path3.relative(directory, fs.realpathSync(directory))) {
    throw Error(`checkpoint path must be a real directory: ${directory}`);
  }
  return stat;
}
function findEntry(parent, name, relative) {
  const absolute = path3.join(parent, name);
  const aliases = fs.readdirSync(parent).filter((entry) => entry.toLowerCase() === name.toLowerCase());
  if (!aliases.length && !fs.lstatSync(absolute, { throwIfNoEntry: false })) return;
  if (aliases.length !== 1 || aliases[0] !== name) throw Error(`noncanonical path: ${relative}`);
  return absolute;
}
function operationalDirectory(root, parts, expectedRoot) {
  let directory = root;
  let identity2;
  const stat = fs.lstatSync(root, { bigint: true });
  if (!stat.isDirectory() || expectedRoot && !sameDirectory(stat, expectedRoot)) throw Error("invalid operational root");
  const entries = [[root, stat]];
  for (const part of parts) {
    const entry = findEntry(directory, part, part);
    if (!entry) {
      inspectDirectory(directory);
      return;
    }
    identity2 = fs.lstatSync(entry, { bigint: true });
    if (!identity2.isDirectory() || identity2.isSymbolicLink()) throw Error("invalid operational directory");
    entries.push([entry, identity2]);
    directory = entry;
  }
  if (path3.relative(directory, fs.realpathSync(directory))) throw Error("noncanonical operational directory");
  return { directory, identity: identity2, entries };
}
function samePath(before, after) {
  return after && before.entries.length === after.entries.length && before.entries.every(([name, stat], i) => name === after.entries[i][0] && sameDirectory(stat, after.entries[i][1]));
}
function latestVersion(directory) {
  const versions = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && /^\.pending-[a-zA-Z0-9]{6}$/.test(entry.name)) continue;
    const version2 = Number(entry.name);
    if (!entry.isDirectory() || !Number.isSafeInteger(version2) || version2 < 1 || String(version2) !== entry.name) {
      throw Error(`invalid checkpoint entry: ${entry.name}`);
    }
    versions.push(version2);
  }
  versions.sort((a, b) => a - b);
  if (versions.some((version2, index) => version2 !== index + 1)) throw Error("checkpoint history has missing versions");
  return versions.length;
}
function decodeCheckpoint(bytes, runId, version2, root, validated) {
  if (validated?.version === version2 && validated.bytes.equals(bytes))
    return { version: version2, value: JSON.parse(decoder3.decode(bytes)).value };
  let record2;
  try {
    record2 = JSON.parse(decoder3.decode(bytes));
  } catch {
    throw routingError("ROUTING_CHECKPOINT_INVALID");
  }
  let routed = false;
  try {
    const { schemaVersion, runId: recordedRun, version: recordedVersion, value, checksum } = record2;
    const body = { schemaVersion, runId: recordedRun, version: recordedVersion, value };
    routed = schemaVersion === 2 || isRouted(value);
    if (Object.keys(record2).length !== 5 || schemaVersion !== (isRouted(value) ? 2 : 1) || recordedRun !== runId || recordedVersion !== version2 || !Object.hasOwn(record2, "value") || checksum !== sha2562(JSON.stringify(body))) {
      throw Error("checkpoint metadata or checksum mismatch");
    }
    if (routed) validateRoutingCheckpoint(value, root, runId);
    if ([3, 4].includes(value?.routing?.version)) {
      const { integrity, ...contents } = value;
      if (contents.generation !== version2 || integrity !== sha2562(JSON.stringify(contents))) throw Error();
    }
    return { version: version2, value };
  } catch (error) {
    if (routed) throw routingError("ROUTING_CHECKPOINT_INVALID");
    throw Error(`corrupt checkpoint ${version2}: ${error.message}`, { cause: error });
  }
}
function historyFor(location) {
  const key = location.directory + "\0" + fileId(location.identity);
  let chain = histories.get(key);
  if (!chain) {
    if (histories.size >= 16) histories.delete(histories.keys().next().value);
    histories.set(key, chain = { signatures: [], remaining: 4 * 1024 * 1024, rows: [], seen: /* @__PURE__ */ new Map() });
  }
  return chain;
}
function journalEvidence(parent, current) {
  const positions = parent?.positions ?? /* @__PURE__ */ new Map();
  const before = parent?.confirmed;
  try {
    if (parent && !parent.valid) ensureReinstated();
    else verifyJournalStep(before, current);
    const added = current.jobs.slice(before?.jobs.length ?? 0);
    const next = added.length ? new Map(positions) : positions;
    for (const j of added) next.set(j.assignmentId, current.journal.length);
    return { valid: true, confirmed: current, positions: next };
  } catch {
    const changed = before && !isDeepStrictEqual3(before.jobs, current.jobs) && (current.routing.parallelism.workspace === "shared" || current.jobs.some((j, i) => j.state !== before.jobs[i]?.state || !isDeepStrictEqual3(j.startSettled, before.jobs[i]?.startSettled) || !isDeepStrictEqual3(j.absenceProof, before.jobs[i]?.absenceProof) || !isDeepStrictEqual3(j.diagnostic, before.jobs[i]?.diagnostic)));
    return { valid: false, confirmed: changed ? void 0 : before, positions };
  }
  function ensureReinstated() {
    if (!before || !isDeepStrictEqual3(facts(before), facts(current))) throw Error();
  }
}
function checkTransition(prior, current, parent) {
  if (![3, 4].includes(current.routing.version) || current.previous !== (prior?.integrity ?? null))
    throw routingError("ROUTING_CHECKPOINT_INVALID");
  if (!prior) return journalEvidence(void 0, current);
  if (prior.routing.digest !== current.routing.digest || prior.baseline.digest !== current.baseline.digest || prior.jobs.length > current.jobs.length || prior.jobs.some((j, i) => {
    const next = current.jobs[i];
    return j.assignmentId !== next.assignmentId || j.correlation !== next.correlation || j.revision !== next.revision || j.executionId && next.executionId !== j.executionId || j.responseDigest && (next.responseDigest !== j.responseDigest || next.observedState !== j.observedState || j.output && next.output !== j.output || !isDeepStrictEqual3(j.delta, next.delta)) || j.conflictDigest && next.conflictDigest !== j.conflictDigest || j.resultDigest && next.resultDigest !== j.resultDigest || j.proofDigest && next.proofDigest !== j.proofDigest || j.acceptanceDigest && next.acceptanceDigest !== j.acceptanceDigest || j.refuted && !isDeepStrictEqual3(j.refuted, next.refuted);
  })) throw routingError("ROUTING_CHECKPOINT_INVALID");
  return journalEvidence(parent, current);
}
function readPinned(folder, name, dir, scratch) {
  const file = path3.join(folder, name);
  if (!dir.isDirectory() || dir.isSymbolicLink()) throw Error();
  function checkPath() {
    const parent = fs.lstatSync(folder, { bigint: true });
    if (!parent.isDirectory() || !sameDirectory(dir, parent) || !findEntry(folder, name, file)) throw Error();
  }
  const named = fs.lstatSync(file, { bigint: true });
  if (!named.isFile() || named.nlink !== 1n) throw Error();
  if (!scratch) {
    checkPath();
    if (path3.relative(file, fs.realpathSync(file))) throw Error();
  }
  const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0) | (fs.constants.O_NONBLOCK ?? 0));
  try {
    const start = fs.fstatSync(fd, { bigint: true });
    if (!start.isFile() || start.nlink !== 1n || !sameDirectory(named, start)) throw Error();
    let bytes;
    if (!scratch) {
      checkPath();
      const live = fs.lstatSync(file, { bigint: true });
      if (!live.isFile() || live.nlink !== 1n || !sameDirectory(start, live)) throw Error();
      bytes = fs.readFileSync(fd);
      const after = fs.fstatSync(fd, { bigint: true });
      if (!sameDirectory(start, after) || after.nlink !== 1n || after.size !== start.size || after.mtimeNs !== start.mtimeNs || after.ctimeNs !== start.ctimeNs) throw Error();
      checkPath();
    } else if (start.size <= 1048576n) {
      const size = Number(start.size);
      if (!scratch.bytes || scratch.bytes.length < size) scratch.bytes = Buffer.allocUnsafe(Math.max(size, 65536));
      bytes = scratch.bytes.subarray(0, size);
      for (let offset = 0; offset < size; ) {
        const count = fs.readSync(fd, bytes, offset, size - offset);
        if (!count) throw Error();
        offset += count;
      }
    } else bytes = fs.readFileSync(fd);
    const end = fs.lstatSync(file, { bigint: true });
    if (!end.isFile() || end.nlink !== 1n || !sameDirectory(start, end) || start.size !== BigInt(bytes.length) || start.size !== end.size || start.mtimeNs !== end.mtimeNs || start.ctimeNs !== end.ctimeNs || !sameDirectory(dir, fs.lstatSync(folder, { bigint: true }))) throw Error();
    return { bytes, identity: fileId(dir) + "/" + fileId(end) };
  } finally {
    fs.closeSync(fd);
  }
}
function generationFile(directory, n, scratch) {
  const folder = path3.join(directory, String(n));
  return readPinned(folder, checkpointName, fs.lstatSync(folder, { bigint: true }), scratch);
}
function freezeFrame(value) {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) freezeFrame(child);
    Object.freeze(value);
  }
  return value;
}
function verifyChain(location, root, runId, snapshot, bytes, openedIdentity, monitor, recordedRoot = root) {
  const { version: version2, value } = snapshot;
  const history3 = historyFor(location);
  const chain = history3.signatures;
  const scratch = monitor ? void 0 : {};
  if (chain.length > version2) throw Error();
  function matches2(n, identity3, bytes2) {
    const cached = chain[n - 1];
    if (!cached) return false;
    if (cached.identity !== identity3 || !(cached.bytes ? cached.bytes.equals(bytes2) : cached.hash === sha2562(bytes2)))
      throw Error();
    return true;
  }
  function append(current, identity3, bytes2) {
    const proof = checkTransition(history3.tip, current, history3.proof);
    if (current.routing.rule === 2) {
      const added = verifyFactStep(history3.tip, current, history3.seen);
      for (const [key, fact] of added) history3.seen.set(key, fact);
      history3.rows.push(current.transition);
    }
    history3.proof = proof;
    history3.tip = current;
    if (bytes2.length <= history3.remaining) {
      chain.push({ identity: identity3, bytes: Buffer.from(bytes2) });
      history3.remaining -= bytes2.length;
    } else chain.push({ identity: identity3, hash: sha2562(bytes2) });
  }
  for (let n = 1; n < version2; n++) {
    const entry = monitor && n === 1 ? monitor.opening : generationFile(location.directory, n, scratch);
    if (!matches2(n, entry.identity, entry.bytes)) {
      const current = decodeCheckpoint(entry.bytes, runId, n, recordedRoot).value;
      append(current, entry.identity, entry.bytes);
      if (monitor?.yieldAfter?.()) throw monitorError("YIELD");
    }
    if (monitor?.frames) {
      const signature = chain[n - 1];
      let frame = signature.frame?.deref();
      if (!frame) {
        frame = freezeFrame({ version: n, value: JSON.parse(decoder3.decode(entry.bytes)).value });
        signature.frame = new WeakRef(frame);
      }
      monitor.frames.push(frame);
    }
  }
  const folder = path3.join(location.directory, String(version2));
  const identity2 = fileId(fs.lstatSync(folder, { bigint: true })) + "/" + fileId(fs.lstatSync(path3.join(folder, checkpointName), { bigint: true }));
  if (openedIdentity && identity2 !== openedIdentity) throw Error();
  if (!matches2(version2, identity2, bytes)) append(JSON.parse(decoder3.decode(bytes)).value, identity2, bytes);
  const after = operationalDirectory(root, [".factory", "runs", runId, "checkpoints"]);
  if (!samePath(location, after)) throw Error();
  evidence.set(value, history3.proof);
  return history3;
}
function readError(error) {
  const code = error?.code;
  if (["MISSING", "INVALID", "DENIED", "UNAVAILABLE", "UNSTABLE", "INCOMPATIBLE"].includes(code))
    return monitorError(code);
  if (code === "EACCES" || code === "EPERM") return monitorError("DENIED");
  if (["EIO", "EBUSY", "EMFILE", "ENFILE", "ENOMEM", "ESTALE", "ETIMEDOUT"].includes(code))
    return monitorError("UNAVAILABLE");
  return monitorError("INVALID");
}
function monitorRoot(root) {
  if (typeof root !== "string" || !path3.isAbsolute(root) || path3.resolve(root) !== root)
    throw monitorError("INVALID");
  const stat = fs.lstatSync(root, { bigint: true, throwIfNoEntry: false });
  if (!stat) return;
  if (!stat.isDirectory() || stat.isSymbolicLink() || !stat.ino || fs.realpathSync(root) !== root)
    throw monitorError("INVALID");
  return stat;
}
function listRunIds(root) {
  try {
    const identity2 = monitorRoot(root);
    if (!identity2) return [];
    const parts = [".factory", "runs"];
    const parent = operationalDirectory(root, parts, identity2);
    if (!parent) return [];
    const ids2 = [];
    for (const name of fs.readdirSync(parent.directory)) {
      if (!isPortableRunId(name)) continue;
      try {
        const child = operationalDirectory(parent.directory, [name, "checkpoints"], parent.identity);
        if (!child) continue;
        const published = fs.readdirSync(child.directory).some((entry) => /^[1-9]\d*$/.test(entry));
        if (published && samePath(child, operationalDirectory(parent.directory, [name, "checkpoints"], parent.identity)))
          ids2.push(name);
      } catch {
      }
    }
    if (!samePath(parent, operationalDirectory(root, parts, identity2))) throw monitorError("UNSTABLE");
    return ids2.sort();
  } catch (error) {
    throw readError(error);
  }
}
function publication(root, runId, expectedRoot) {
  if (!isPortableRunId(runId)) throw monitorError("INVALID");
  const identity2 = monitorRoot(root);
  if (expectedRoot && (!identity2 || !sameDirectory(expectedRoot, identity2))) throw monitorError("INVALID");
  if (!identity2) return null;
  const parts = [".factory", "runs", runId, "checkpoints"];
  const location = operationalDirectory(root, parts, identity2);
  if (!location) return null;
  const { directory, entries } = location;
  const generation = latestVersion(directory);
  if (!generation) return null;
  const opening = generationFile(directory, 1);
  const tip = generation === 1 ? opening : generationFile(directory, generation);
  const after = operationalDirectory(root, parts, identity2);
  if (!samePath(location, after) || latestVersion(directory) !== generation) throw monitorError("UNSTABLE");
  const physical = entries.map(([, stat]) => fileId(stat));
  const edition = sha2562(JSON.stringify([physical, opening.identity, sha2562(opening.bytes)]));
  const stamp = {
    directory,
    identity: edition,
    generation,
    tip: sha2562(JSON.stringify([edition, generation, tip.identity, sha2562(tip.bytes)]))
  };
  return { location, stamp, opening, tip };
}
function monitorStamp(root, runId) {
  try {
    return publication(root, runId)?.stamp ?? null;
  } catch (error) {
    throw readError(error);
  }
}
function checkedRun(root, runId, rootStat, yieldAfter) {
  const current = publication(root, runId, rootStat);
  if (!current) throw monitorError("MISSING");
  const { location, stamp, opening, tip } = current;
  const version2 = stamp.generation;
  const snapshot = decodeCheckpoint(tip.bytes, runId, version2, root);
  const { value } = snapshot;
  if (!value || value.root !== root || value.runId !== runId) throw monitorError("INCOMPATIBLE");
  if (value.rootId !== void 0) confirmProgressDirectory(root, value.rootId);
  function confirm(generation) {
    const latest = publication(root, runId, rootStat);
    if (generation !== version2 || !latest || !isDeepStrictEqual3(latest.stamp, stamp) || !tip.bytes.equals(latest.tip.bytes)) throw monitorError("UNSTABLE");
  }
  const full = [3, 4].includes(value.routing?.version) && value.routing.rule === 2;
  const frames = [];
  let history3;
  if ([3, 4].includes(value.routing?.version)) {
    history3 = verifyChain(location, root, runId, snapshot, tip.bytes, tip.identity, { opening, frames: full ? frames : null, yieldAfter });
  } else if (version2 > 1) {
    const first = decodeCheckpoint(opening.bytes, runId, 1, root).value;
    if (first?.root !== root || first.runId !== runId || first.routing?.digest !== value.routing?.digest)
      throw monitorError("INVALID");
  }
  frames.push(snapshot);
  let edition = null;
  let transitions = [];
  if (full) {
    if (!history3.proof.valid || frames.length !== version2 || history3.rows.length !== version2 || !isDeepStrictEqual3(history3.tip, value) || !frames.every((frame, i) => frame.version === i + 1 && isDeepStrictEqual3(frame.value.transition, history3.rows[i]))) throw monitorError("INVALID");
    transitions = structuredClone(history3.rows);
    edition = progressEdition({
      projectRoot: root,
      runId,
      confirm,
      transitions(candidate2) {
        if (!isDeepStrictEqual3(candidate2, snapshot)) throw monitorError("INVALID");
        return transitions;
      }
    }, snapshot);
  } else confirm(version2);
  const cut = { snapshot, edition, frames, transitions, coverage: full ? "full" : "legacy" };
  confirm(version2);
  return { cut, stamp };
}
function readStampedRun(root, runId, yieldAfter) {
  try {
    const rootStat = monitorRoot(root);
    if (!rootStat) throw monitorError("MISSING");
    for (let attempt = 1; ; attempt++) {
      try {
        return checkedRun(root, runId, rootStat, yieldAfter);
      } catch (error) {
        if (error.code !== "UNSTABLE" || attempt === 3) throw error;
      }
    }
  } catch (error) {
    if (yieldAfter && error.code === "YIELD") throw error;
    throw readError(error);
  }
}
var sha2562, sameDirectory, checkpointName, decoder3, unsafePathCharacters, windowsDeviceName, portableSegment, isPortableRunId, histories, fileId, evidence, facts, monitorError;
var init_store = __esm({
  "core/store.mjs"() {
    init_quality();
    init_routing_config();
    init_progress_projection();
    init_routing_authority();
    init_factory_state();
    init_quality();
    sha2562 = (value) => hash2("sha256", value, "hex");
    sameDirectory = (before, after) => before.dev === after.dev && before.ino === after.ino;
    checkpointName = "checkpoint.json";
    decoder3 = new TextDecoder("utf-8", { fatal: true });
    unsafePathCharacters = /[<>:"/\\|?*\x00-\x1f\x7f]/;
    windowsDeviceName = /^(?:con|prn|aux|nul|conin\$|conout\$|com[0-9¹²³]|lpt[0-9¹²³])(?: *\.|$)/i;
    portableSegment = (name) => name && name === name.trim() && !name.endsWith(".") && name.toLowerCase() !== ".git" && !unsafePathCharacters.test(name) && !windowsDeviceName.test(name);
    isPortableRunId = (value) => typeof value === "string" && Boolean(portableSegment(value));
    histories = /* @__PURE__ */ new Map();
    fileId = (s) => s.dev + ":" + s.ino;
    evidence = /* @__PURE__ */ new WeakMap();
    facts = ({ generation, previous, integrity, transition, ...state }) => state;
    monitorError = (code) => Object.assign(Error(code), { code });
  }
});

// core/monitor-reader.mjs
import { isDeepStrictEqual as isDeepStrictEqual4 } from "node:util";
function readMonitorRun(root, runId, yieldAfter) {
  const { cut, stamp } = readStampedRun(root, runId, yieldAfter);
  publications.set(cut, stamp.tip);
  return cut;
}
function confirmMonitorRun(root, runId, cut) {
  const original = publications.get(cut);
  if (!original) return false;
  try {
    const current = readStampedRun(root, runId);
    return original === current.stamp.tip && isDeepStrictEqual4(current.cut, cut);
  } catch {
    return false;
  }
}
function listMonitorRuns(root) {
  return listRunIds(root).map((runId) => {
    try {
      const { coverage } = readMonitorRun(root, runId);
      return { runId, status: coverage === "full" ? "ok" : "legacy" };
    } catch (error) {
      const invalid = error.code === "INVALID" || error.code === "INCOMPATIBLE";
      return { runId, status: invalid ? "invalid" : "unavailable" };
    }
  });
}
var publications;
var init_monitor_reader = __esm({
  "core/monitor-reader.mjs"() {
    init_store();
    publications = /* @__PURE__ */ new WeakMap();
  }
});

// reader.mjs
init_store();
init_monitor_reader();

// core/monitor.mjs
init_execution_identity();
init_factory_scheduler();
init_factory_wave();
import { isDeepStrictEqual as same8 } from "node:util";

// core/monitor-history.mjs
init_factory_config();
import { isDeepStrictEqual as same7 } from "node:util";

// core/factory-report.mjs
import { isDeepStrictEqual as same6 } from "node:util";

// core/summary.mjs
init_planning();
init_execution_identity();
init_routing_history();

// core/factory-report.mjs
init_factory_config();
init_routing_schema();
init_factory_recovery();
var measure = (value, unit, source, coverage = value == null ? "unknown" : "complete") => ({ value, unit, source, coverage });
var time = (value, coverage) => measure(value, "ms", "transitions", coverage);
var causes = /* @__PURE__ */ new Set(["assertion", "invalid_test", "transient", "tool"]);
var usable = (job) => job?.executionId && !job.refuted && !job.executionProof?.invalidated;
function history2({ version: version2, value }, transitions, view2) {
  ensure(value.routing.rule === 2, "ROUTING_RUN_INELIGIBLE");
  ensure(view2.runId === value.runId && view2.phase === value.phase && view2.generation === version2 && transitions.length === version2 && same6(transitions.at(-1), value.transition), "RECOVERY_REQUIRED");
  const unique = /* @__PURE__ */ new Map(), withdrawn = /* @__PURE__ */ new Set();
  let finishRow;
  let previous = -Infinity, reliable = true;
  for (const [i, row] of transitions.entries()) {
    ensure(row.generation === i + 1, "RECOVERY_REQUIRED");
    const at = Date.parse(row.at);
    if (!(at >= previous)) reliable = false;
    previous = at;
    for (const fact of row.facts) {
      const key = JSON.stringify([fact.type, fact.id]);
      if (unique.has(key)) ensure(same6(unique.get(key), fact), "RECOVERY_REQUIRED");
      else unique.set(key, fact);
      if (fact.type === "finish") finishRow ??= row;
      if (fact.type === "refute") withdrawn.add(fact.refId);
    }
  }
  const facts2 = [...unique.values()];
  const confirmed = facts2.filter((f) => !withdrawn.has(f.id));
  const started = confirmed.find((f) => f.type === "open")?.at ?? null;
  const cutoff = value.transition.at;
  const finish = confirmed.find((f) => f.type === "finish")?.at;
  const finished = finish && Date.parse(finish) <= previous && Date.parse(finish) >= Date.parse(started) ? finish : null;
  reliable &&= Date.parse(started) <= previous && (!finish || !!finished);
  const window = { started, cutoff, finished: reliable ? finished : null };
  const promotionResume = window.finished && finishRow.facts.find((f) => f.type === "resume" && f.kind === "human" && f.at === finishRow.at);
  return { facts: facts2, confirmed, withdrawn, window, reliable, promotionResume };
}
function intervals(history3, jobs, start, stop) {
  const events = [], running = /* @__PURE__ */ new Map(), waiting = /* @__PURE__ */ new Map(), seen = /* @__PURE__ */ new Set();
  let partial = false;
  function add(kind, a, b) {
    if (a < start || b > stop || !(a <= b)) {
      partial = true;
      return;
    }
    if (a === b) return;
    events.push({ at: a, kind, delta: 1 }, { at: b, kind, delta: -1 });
  }
  function close(id2, end) {
    const span = running.get(id2);
    running.delete(id2);
    if (span?.executor != null && end >= span.executor) {
      add("active", span.executor, end);
    } else if (span) {
      partial = true;
      add("active", span.first, span.at);
    } else partial = true;
  }
  for (const fact of history3.facts) {
    const { type, assignmentId: assignmentId2, source, waitId, kind } = fact;
    const at = Date.parse(fact.at);
    const removed = history3.withdrawn.has(fact.id);
    if (type === "wait" || type === "resume") {
      const prior2 = waiting.get(waitId);
      if (removed) partial = true;
      else if (type === "wait") {
        if (!prior2) waiting.set(waitId, { at, kind });
        continue;
      } else if (prior2 && prior2.kind === kind) {
        const end = fact === history3.promotionResume && at > stop ? stop : at;
        add(kind, prior2.at, end);
      } else partial = true;
      waiting.delete(waitId);
      continue;
    }
    if (!["active", "gap", "end"].includes(type)) continue;
    const job = jobs.get(assignmentId2);
    const prior = running.get(assignmentId2);
    if (removed || type === "gap" || !usable(job) || job.revision !== fact.revision || !(at >= start && at <= stop) || prior && at < prior.at) {
      partial = true;
      close(assignmentId2);
      continue;
    }
    if (type === "end") {
      close(assignmentId2, source === "executor" ? at : void 0);
      continue;
    }
    const span = prior ?? { first: at };
    if (source === "executor" && span.executor == null) {
      if (prior) {
        add("active", span.first, span.at);
        partial = true;
      }
      span.first = span.executor = at;
    }
    span.at = at;
    running.set(assignmentId2, span);
    seen.add(assignmentId2);
  }
  for (const id2 of running.keys()) close(id2);
  for (const { at, kind } of waiting.values()) add(kind, at, stop);
  for (const job of jobs.values()) {
    if (job.executionId && !seen.has(job.assignmentId)) partial = true;
  }
  return { events, partial };
}
function durations(history3, jobs) {
  const { window: { started, cutoff, finished }, reliable } = history3;
  const start = Date.parse(started), stop = Date.parse(finished ?? cutoff);
  const observed = reliable ? stop - start : null;
  const { events, partial } = intervals(history3, jobs, start, stop);
  const count = { active: 0, human: 0, operational: 0 };
  const totals = { active: 0, human: 0, operational: 0, unclassified: 0 };
  let last2 = start, effort = 0, peak = 0;
  function advance(at) {
    const kind = count.active ? "active" : count.human ? "human" : count.operational ? "operational" : "unclassified";
    totals[kind] += at - last2;
    effort += count.active * (at - last2);
    last2 = at;
  }
  for (const { at, kind, delta: delta2 } of events.sort((a, b) => a.at - b.at || a.delta - b.delta)) {
    advance(at);
    count[kind] += delta2;
    peak = Math.max(peak, count.active);
  }
  advance(stop);
  const coveredMs = reliable ? observed - totals.unclassified : null;
  const coverage = !reliable ? "unknown" : partial || totals.unclassified ? "partial" : "complete";
  const metric = (value, unit = "ms") => coveredMs === 0 && (partial || observed > 0) ? measure(null, unit, "transitions") : measure(reliable ? value : null, unit, "transitions", coverage);
  return {
    observedMs: time(observed),
    localMs: time(finished ? observed : null, !finished && reliable ? "pending" : void 0),
    activeMs: metric(totals.active),
    effortMs: metric(effort),
    peak: metric(peak, "executions"),
    average: { ...measure(
      coveredMs > 0 ? effort / coveredMs : null,
      "executions",
      "transitions",
      coveredMs > 0 ? coverage : "unknown"
    ), coveredMs },
    humanMs: metric(totals.human),
    operationalMs: metric(totals.operational),
    unclassifiedMs: time(reliable ? totals.unclassified : null)
  };
}
function globalReason(state, link, facts2) {
  const reasons = /* @__PURE__ */ new Set();
  for (const job of state.jobs) {
    if (job.sliceId !== "global" || job.revision !== link.revision || job.diagnostic?.failureKind !== "QUALITY_BLOCKED" || !same6(job.stale, { ...link, previousAssignmentId: job.assignmentId })) continue;
    const target2 = blockingTarget(state, job);
    const decision2 = confirmedFailure(job, facts2)?.classification;
    if (!decision2 || target2?.sliceId !== link.sliceId || decision2.cause !== (target2.origin === "TESTE" ? "invalid_test" : "assertion") || !same6(decision2, failureClass(state, { ...job, stale: void 0 }))) return null;
    reasons.add(decision2.cause);
  }
  return reasons.size === 1 ? [...reasons][0] : null;
}
function reasonFor(state, jobs, origin, retries, facts2) {
  if (!usable(origin) || !retries.length || retries.some((j) => j.phase !== origin.phase || j.retryReason?.diagnostic !== origin.diagnostic?.evidenceDigest)) return null;
  const link = origin.stale;
  if (!link) {
    const cause = confirmedFailure(origin, facts2)?.classification.cause;
    return causes.has(cause) ? cause : null;
  }
  if (link.sliceId !== origin.sliceId || link.policyDigest !== state.routing.digest) return null;
  if (link.origin === "request" && origin.valid && link.previousAssignmentId === origin.assignmentId)
    return globalReason(state, link, facts2);
  const failed = jobs.get(link.assignmentId);
  if (!failed || !same6(failed.stale, link) || failed.revision !== link.revision || !state.waves.some((w) => w.repairs?.some((repair) => same6(repair, link))) || origin.assignmentId !== (origin.phase === "RED" ? link.previousAssignmentId : link.assignmentId)) return null;
  const fact = confirmedFailure(failed, facts2);
  return fact?.incidentId === link.incidentId && fact?.classification.cause === "invalid_test" ? "invalid_test" : null;
}
function corrections(state, jobs, facts2) {
  if (!Array.isArray(state.progress)) return null;
  const tasks = /* @__PURE__ */ new Map(), rows = [];
  for (const { taskId, reentryIds } of state.progress) {
    if (!Array.isArray(reentryIds)) return null;
    if (!tasks.has(taskId)) tasks.set(taskId, /* @__PURE__ */ new Set());
    for (const id2 of reentryIds) tasks.get(taskId).add(id2);
  }
  for (const [i, [taskId, ids2]] of [...tasks].entries()) {
    for (const [j, id2] of [...ids2].entries()) {
      const origin = jobs.get(id2);
      const retries = state.jobs.filter((job) => job.taskId === taskId && job.reentryId === id2);
      const reason = origin?.taskId === taskId ? reasonFor(state, jobs, origin, retries, facts2) : null;
      rows.push({ taskId: "t" + (i + 1), reentryId: "r" + (i + 1) + "_" + (j + 1), reason });
    }
  }
  if (!rows.length && state.jobs.some((j) => j.taskId !== "global" && j.reentryId)) return null;
  return rows;
}
function firstPass(state) {
  let numerator = 0, denominator = 0;
  for (const { id: id2 } of state.slices) {
    const attempts = state.jobs.filter((j) => j.taskId === id2 && j.state !== "absent" && !j.refuted);
    const first = attempts.find((j) => j.routingKey === "GREEN");
    if (first?.valid && first.proof && !first.attempt) {
      numerator++;
      denominator++;
    } else if (attempts.some((j) => j.reentryId || j.processed && j.diagnostic)) denominator++;
  }
  const pending = state.slices.length - denominator;
  return { ...measure(
    denominator ? numerator / denominator : null,
    "ratio",
    "jobs",
    !denominator ? "pending" : pending ? "partial" : "complete"
  ), numerator, denominator, pending };
}
function recovery(history3, failures, jobs) {
  const { confirmed, reliable, window } = history3;
  const restored = /* @__PURE__ */ new Map();
  for (const f of confirmed) {
    if (f.type !== "restore" || !f.incidentId || restored.has(f.incidentId)) continue;
    const job = jobs.get(f.assignmentId);
    if (f.assignmentId && (!job?.valid || job.refuted || job.revision !== f.revision)) continue;
    restored.set(f.incidentId, f.at);
  }
  const incidents = [], seen = /* @__PURE__ */ new Set();
  for (const { at: failed, incidentId } of failures) {
    if (!incidentId || seen.has(incidentId)) continue;
    seen.add(incidentId);
    const end = restored.get(incidentId);
    const valid = reliable && Date.parse(failed) >= Date.parse(window.started) && Date.parse(failed) <= Date.parse(window.cutoff);
    const closed = valid && Date.parse(end) >= Date.parse(failed) && Date.parse(end) <= Date.parse(window.cutoff);
    incidents.push({
      failed,
      restored: closed ? end : null,
      recoveryMs: time(
        closed ? Date.parse(end) - Date.parse(failed) : null,
        !valid || end && !closed ? "unknown" : closed ? "complete" : "pending"
      )
    });
  }
  const none = window.finished && reliable && !failures.length && !history3.withdrawn.size && [...jobs.values()].every((j) => j.valid && !j.refuted);
  const recoveryMs = incidents.length === 1 ? incidents[0].recoveryMs : time(null, none ? "na" : incidents.length ? "partial" : "unknown");
  return { incidents, recoveryMs };
}
function costOf(jobs) {
  const seen = /* @__PURE__ */ new Set();
  let total = 0, currency;
  for (const job of jobs) {
    if (job.state === "absent") continue;
    const cost2 = job.observed?.usage?.cost;
    if (!usable(job) || seen.has(job.executionId) || !Number.isFinite(cost2?.amount) || cost2.amount < 0 || cost2.coverage !== "complete" || !cost2.source || typeof cost2.currency !== "string" || !/^[A-Z]{3}$/.test(cost2.currency) || currency && currency !== cost2.currency)
      return measure(null, "currency", "usage");
    currency = cost2.currency;
    total += cost2.amount;
    seen.add(job.executionId);
  }
  return measure(currency && Number.isFinite(total) ? total : null, currency ?? "currency", "usage");
}
function situation(view2, facts2) {
  if (view2.nextAction === "done") return "delivered";
  if (facts2.some((f) => f.type === "interrupt")) return "interrupted";
  if (["blocked", "request", "retry-absent"].includes(view2.nextAction)) return "blocked";
  if (view2.phase === "promotion" && view2.pending.some((p) => p.kind === "file") && !view2.pending.some((p) => p.kind === "attempt")) return "waiting_decision";
  return view2.nextAction === "wave resume" ? "waiting_execution" : "waiting_decision";
}
var synthetic = /* @__PURE__ */ Symbol("synthetic");
function factoryReport(snapshot, transitions, view2) {
  const state = snapshot.value;
  const historyAtTip = history2(snapshot, transitions, view2);
  const { confirmed, window } = historyAtTip;
  const jobs = new Map(state.jobs.map((job) => [job.assignmentId, job]));
  const failures = confirmed.filter((f) => f.type === "failure" && !f.confirmation && !jobs.get(f.assignmentId)?.refuted);
  if (state.finished) {
    for (const wave of state.waves) {
      if (wave.conflict) failures.push({ incidentId: "integration-" + wave.id, at: state.finished });
    }
  }
  const { incidents, recoveryMs } = recovery(historyAtTip, failures, jobs);
  const rework = corrections(state, jobs, historyAtTip.facts);
  const interventions = confirmed.filter((f) => f.type === "decision" && f.unplanned === true && !["accept", "promote"].includes(f.action));
  const metrics2 = {
    ...durations(historyAtTip, jobs),
    firstPass: firstPass(state),
    rework: measure(
      rework?.length ?? null,
      "pairs",
      "progress",
      rework?.some((row) => !row.reason) ? "partial" : void 0
    ),
    interventions: measure(interventions.length || null, "decisions", "transitions"),
    deliveryMs: measure(null, "ms", "external"),
    defects: measure(null, "defects", "external"),
    recoveryMs,
    cost: costOf(state.jobs)
  };
  const { runId, generation, phase, nextAction } = view2;
  const pending = view2.pending.map(({ kind, id: id2, reason }) => ({ kind, id: id2, reason }));
  const report = {
    version: 1,
    runId,
    generation,
    kind: state.routing.kind ?? null,
    phase,
    status: situation(view2, state.transition.facts),
    pending,
    nextAction,
    window,
    metrics: metrics2,
    rework,
    incidents
  };
  return Object.defineProperty(report, synthetic, { value: state.routing.dataClass === "synthetic" });
}
function remainingSample(cycle, phase, integrated2) {
  const { value: s, version: generation, transitions } = cycle;
  if (s.phase !== "closed" || !hash(s.delivery?.revision) || !s.finished || s.refutation || s.pending.length || s.slices.some((row) => row.state !== "integrated") || s.jobs.some((j) => j.refuted || j.executionProof?.invalidated || ["active", "unknown", "intent"].includes(j.state))) return;
  const { confirmed, withdrawn, window, reliable } = history2(
    cycle,
    transitions,
    { runId: s.runId, phase: s.phase, generation }
  );
  if (!reliable || withdrawn.size || window.finished !== s.finished) return;
  const entry = confirmed.find((f) => f.type === "phase" && f.phase === phase && f.integrated === integrated2);
  const start = Date.parse(entry?.at), end = Date.parse(window.finished);
  if (Date.parse(window.started) <= start && start <= end) return end - start;
}
function estimateRemaining({ value: current }, cycles) {
  const r = current.routing;
  if (current.finished || current.refutation || !current.root || !r.risk || !r.parallelism?.workspace || ![3, 4].includes(r.version) || r.rule !== 2 || r.kind !== "real" || !r.dataClass || r.dataClass === "synthetic") return;
  const integrated2 = current.slices.filter((row) => row.state === "integrated").length;
  const samples = /* @__PURE__ */ new Map();
  for (const cycle of cycles ?? []) {
    const s = cycle?.value, route = s?.routing;
    if (!s?.runId || s.runId === current.runId || s.root !== current.root || !same6(s.rootId, current.rootId) || route?.version !== r.version || route.kind !== "real" || !route.dataClass || route.dataClass === "synthetic" || route.rule !== r.rule || route.risk !== r.risk || route.parallelism?.workspace !== r.parallelism.workspace || s.slices?.length !== current.slices.length) continue;
    let ms;
    try {
      ms = remainingSample(cycle, current.phase, integrated2);
    } catch {
      ms = void 0;
    }
    if (samples.has(s.runId) && samples.get(s.runId) !== ms) ms = void 0;
    samples.set(s.runId, ms);
  }
  const times = [...samples.values()].filter(Number.isFinite).sort((a, b) => a - b);
  const count = times.length;
  if (count < 5) return;
  const medianMs = (times[Math.floor((count - 1) / 2)] + times[Math.floor(count / 2)]) / 2;
  return { medianMs, minMs: times[0], maxMs: times.at(-1), count };
}

// core/monitor-history.mjs
init_factory_wave();
function fail2(code = "INVALID") {
  throw Object.assign(new Error(code), { code });
}
var natural = (n) => Number.isSafeInteger(n) && n >= 0;
var iso = (ms) => new Date(ms).toISOString();
var time2 = (s) => typeof s === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(s) && Number.isFinite(Date.parse(s)) && iso(Date.parse(s)).slice(0, 19) === s.slice(0, 19) ? s : null;
var phases = /* @__PURE__ */ new Set(["preparation", "implementation", "integration", "review", "validation", "promotion", "closed"]);
var pauses = /* @__PURE__ */ new Set(["operational", "human"]);
var byPoint = (a, b) => a.generation - b.generation || a.position - b.position;
var usable2 = (j) => j?.executionId && !j.refuted && !j.executionProof?.invalidated;
function alias(i) {
  let key = "";
  do {
    key = String.fromCharCode(65 + i % 26) + key;
    i = Math.floor(i / 26) - 1;
  } while (i >= 0);
  return key;
}
function prefix(cut, g) {
  if (cut?.coverage === "legacy") fail2("INCOMPATIBLE");
  const tip = cut?.snapshot?.version;
  if (cut?.coverage !== "full" || !natural(tip) || !tip || !cut.edition || !Array.isArray(cut.frames) || !Array.isArray(cut.transitions) || cut.frames.length !== tip || cut.transitions.length !== tip) fail2();
  if (!natural(g) || !g || g > tip) fail2("MISSING");
  const snapshot = cut.frames[g - 1];
  if (g === tip && !same7(snapshot, cut.snapshot)) fail2();
  const transitions = cut.transitions.slice(0, g);
  const state = snapshot?.value;
  if (!state?.routing || !Array.isArray(state.routing.graph)) fail2();
  for (let i = 0; i < g; i++) {
    const frame = cut.frames[i], s = frame?.value, t = transitions[i];
    if (frame?.version !== i + 1 || s?.generation !== i + 1 || t?.generation !== i + 1 || !Array.isArray(t.facts) || !same7(s.transition, t) || ![3, 4].includes(s.routing?.version) || s.routing.rule !== 2 || s.runId !== state.runId || s.routing.digest !== state.routing.digest || !same7(s.rootId, state.rootId) || s.root !== state.root) fail2();
  }
  try {
    const report = factoryReport(snapshot, transitions, reportView(snapshot));
    return { snapshot, transitions, report, state };
  } catch {
    fail2();
  }
}
function factType(f) {
  switch (f.type) {
    case "open":
    case "phase":
    case "finish":
    case "refute":
    case "decision":
    case "wait":
    case "resume":
      return f.type;
    case "failure":
      return f.confirmation ? "attempt" : "failure";
    case "restore":
      return "resolved";
    case "active":
    case "gap":
    case "end":
      return "attempt";
    default:
      return "unknown";
  }
}
function reasonFor2(f) {
  switch (f.type) {
    case "failure":
      switch (f.classification?.cause) {
        case "absent":
          return "absence";
        case "conflict":
          return "conflict";
        case "assertion":
        case "invalid_test":
          return "proof";
        case "tool":
          return "resource";
        default:
          return "uncertain";
      }
    case "gap":
    case "interrupt":
      return "gap";
    case "refute":
      return "conflict";
    case "restore":
      return "correction";
    default:
      return null;
  }
}
function event(point, at, type, owner, reason = null, related = null) {
  return { point, at: time2(at), type, slice: owner?.slice ?? null, job: owner?.job ?? null, reason, related };
}
function nativeFacts(index, row) {
  const { jobs, seen, ids: ids2, incidents, failures, withdrawn, emit, facts: facts2, gaps } = index;
  for (const [position, f] of row.facts.entries()) {
    const key = JSON.stringify([f.type, f.id]);
    if (seen.has(key)) continue;
    seen.add(key);
    const point = { generation: row.generation, position };
    const owner = jobs.get(f.assignmentId);
    const type = factType(f);
    let related = null;
    if (f.type === "failure") {
      if (f.confirmation) related = failures.get(f.assignmentId)?.point ?? null;
      else failures.set(f.assignmentId, { point, f });
      incidents.set(f.incidentId, failures.get(f.assignmentId));
    } else if (f.type === "restore") {
      const incident = incidents.get(f.incidentId);
      const job = owner?.value;
      if (!incident || !job?.valid || job.revision !== f.revision || job.refuted || withdrawn.has(incident.f.id) || withdrawn.has(f.id) || withdrawn.has(f.incidentId) || !index.report.incidents.some((i) => i.failed === incident.f.at && i.restored === f.at)) {
        gaps.add("gap");
        continue;
      }
      if (incident.restored) continue;
      incident.restored = point;
      related = incident.point;
    } else if (f.type === "refute") {
      related = ids2.get(f.refId) ?? null;
      gaps.add("gap");
    } else if (f.type === "wait") {
      if (!pauses.has(f.kind) || index.waits.has(f.waitId)) gaps.add("gap");
      index.waits.set(f.waitId, { point, kind: f.kind });
    } else if (f.type === "resume") {
      const start = index.waits.get(f.waitId);
      if (start && start.kind === f.kind) related = start.point;
      else gaps.add("gap");
      index.waits.delete(f.waitId);
    }
    if (!time2(f.at) || f.type === "gap" || type === "unknown") gaps.add("gap");
    const e = event(point, f.at, type, pauses.has(f.kind) ? null : owner, reasonFor2(f), related);
    emit(e);
    facts2.push({ f, point });
    ids2.set(f.id, point);
    if (owner) owner.last = point;
    if (type === "decision" && !withdrawn.has(f.id)) {
      index.decisions.push(point);
      if (f.id === index.receiptId) index.receipt = point;
    }
  }
}
function monitorRowPoints(row, state) {
  const start = row.facts.length;
  const slices = start + 2 * state.waves.length;
  const point = (position) => ({ generation: row.generation, position });
  return {
    wave: (i, integrated2 = false) => point(start + 2 * i + Number(integrated2)),
    slice: (i) => point(slices + i),
    job: (i) => point(slices + state.slices.length + i)
  };
}
function waveMarks(index, s, row, defect, points) {
  const { waves, emit, gaps } = index;
  if (s.waves.length < waves.length) fail2();
  let release = null;
  for (const [i, w] of s.waves.entries()) {
    const wave = "W" + (i + 1);
    let record2 = waves[i];
    if (!record2) {
      if (waves.some((r) => r.id === w.id)) fail2();
      const point = points.wave(i);
      const window2 = {
        wave,
        from: defect ? null : row.at,
        to: null,
        selected: point,
        integrated: null,
        coverage: "partial",
        gaps: []
      };
      record2 = { id: w.id, ids: w.ids, window: window2 };
      waves.push(record2);
      emit({ ...event(point, window2.from, "waveSelected"), wave });
    }
    const { window } = record2;
    if (w.id !== record2.id || !same7(w.ids, record2.ids) || window.integrated && !w.integrated) fail2();
    if (window.integrated) continue;
    if (defect && !window.gaps.includes(defect)) window.gaps.push(defect);
    if (!w.integrated) continue;
    const integrated2 = points.wave(i, true);
    window.integrated = integrated2;
    if (!w.proof?.revision || w.proof.revision !== s.current?.digest || w.conflict || !w.ids.every((id2) => s.slices.some((r) => r.id === id2 && r.state === "integrated"))) {
      if (!window.gaps.includes("gap")) window.gaps.push("gap");
      gaps.add("gap");
    }
    if (!window.gaps.length) {
      window.to = row.at;
      window.coverage = "full";
      release = integrated2;
    }
    emit({ ...event(integrated2, window.to, "waveIntegrated", null, null, window.selected), wave });
  }
  return release;
}
function changes2(index, s, prior, row, defect) {
  const { jobs, emit, slices, waiting, intervals: intervals2, gaps } = index;
  const points = monitorRowPoints(row, s);
  const release = waveMarks(index, s, row, defect, points);
  function add(point, type, owner, reason, related) {
    emit(event(point, row.at, type, owner, reason, related));
    return point;
  }
  const done = new Set(s.slices.filter((r) => r.state === "integrated").map((r) => r.id));
  for (const [i, spec] of s.routing.graph.entries()) {
    const current = s.slices[i], old = prior?.slices[i];
    const slice = slices.get(spec.id);
    if (!slice || current?.id !== spec.id) fail2();
    const held = spec.dependsOn.some((id2) => !done.has(id2));
    const start = waiting.get(slice);
    const entered = current.state === "integrated" && old?.state !== "integrated";
    const stale = old?.state === "integrated" && !done.has(spec.id);
    const point = points.slice(i);
    if (entered) add(point, "integration", { slice }, old?.state === "stale" ? "revalidation" : null, release);
    else if (stale) add(point, "refute", { slice }, "revalidation");
    else if (held !== !!start) add(point, "phase", { slice }, "dependency", start?.point);
    else if (old && (current.state !== old.state || current.reason !== old.reason)) add(point, "phase", { slice }, null);
    if (held && !start) waiting.set(slice, { point, at: defect ? null : row.at, initial: !prior });
    if (!held && start) {
      waiting.delete(slice);
      if (!release || !start.at) gaps.add("gap");
      else intervals2.push({
        kind: "dependency",
        slice,
        job: null,
        from: start.point,
        to: release,
        start: start.at,
        end: row.at,
        initial: start.initial
      });
    }
  }
  for (const [i, j] of s.jobs.entries()) {
    const owner = jobs.get(j.assignmentId), old = prior?.jobs[i];
    if (!owner || owner.job !== "J" + (i + 1)) fail2();
    const previous = jobs.get(j.previousAssignmentId ?? j.reentryId);
    if (!old && previous) {
      const link = index.failures.get(previous.value.assignmentId)?.point ?? previous.last;
      owner.reentry = owner.last = add(points.job(i), "reentry", owner, j.reentryId ? "correction" : "uncertain", link);
    } else if (j.revalidated && !old?.revalidated) {
      owner.last = add(points.job(i), "integration", owner, "revalidation", owner.last);
    } else if (j.stale && !old?.stale) {
      owner.last = add(points.job(i), "refute", owner, "revalidation", owner.last);
    } else if ((!old || j.state !== old.state || j.valid !== old.valid) && owner.last?.generation !== row.generation) {
      owner.last = add(points.job(i), "attempt", owner, j.state === "absent" ? "absence" : null, owner.last);
    }
  }
}
function buildIndex(cut, g, emit = () => {
}) {
  const data = prefix(cut, g);
  const { state, transitions } = data;
  const slices = new Map(state.routing.graph.map(({ id: id2 }, i) => [id2, alias(i)]));
  const jobs = new Map(state.jobs.map((value, i) => [
    value.assignmentId,
    { value, job: "J" + (i + 1), slice: slices.get(value.sliceId) ?? null }
  ]));
  const withdrawn = /* @__PURE__ */ new Set();
  for (const t of transitions) {
    for (const f of t.facts) if (f.type === "refute") withdrawn.add(f.refId);
  }
  const index = {
    ...data,
    slices,
    jobs,
    withdrawn,
    emit,
    facts: [],
    waves: [],
    intervals: [],
    decisions: [],
    receiptId: state.delivery ? digest(state.delivery) : null,
    receipt: null,
    gaps: /* @__PURE__ */ new Set(),
    seen: /* @__PURE__ */ new Set(),
    ids: /* @__PURE__ */ new Map(),
    incidents: /* @__PURE__ */ new Map(),
    failures: /* @__PURE__ */ new Map(),
    waiting: /* @__PURE__ */ new Map(),
    waits: /* @__PURE__ */ new Map()
  };
  let prior, clock = -Infinity;
  for (const row of transitions) {
    const s = cut.frames[row.generation - 1].value;
    const at = Date.parse(time2(row.at));
    const defect = !Number.isFinite(at) ? "gap" : at < clock ? "clock" : null;
    if (defect) index.gaps.add(defect);
    else clock = at;
    nativeFacts(index, row);
    const refuted = row.facts.some((f) => (f.type === "phase" || f.type === "open") && withdrawn.has(f.id));
    changes2(index, s, prior, row, refuted ? "gap" : defect);
    prior = s;
  }
  for (const [slice, start] of index.waiting) {
    index.intervals.push({
      kind: "dependency",
      slice,
      job: null,
      from: start.point,
      to: null,
      start: start.at,
      end: null,
      initial: start.initial
    });
  }
  for (const { f, restored } of index.failures.values()) {
    if (!restored && !withdrawn.has(f.id) && (state.finished || state.jobs.some((j) => j.valid && j.previousAssignmentId === f.assignmentId))) index.gaps.add("gap");
  }
  return index;
}
function monitorHistory(cut, { after, through, limit, offset, filters = {} }) {
  if (!natural(after) || after > through || !natural(offset) || !natural(limit) || !limit || limit > 50) fail2();
  const events = [];
  let skipped = 0, nextOffset = null;
  const index = buildIndex(cut, through, (e) => {
    const g = e.point.generation;
    if (g <= after || nextOffset !== null) return;
    const phase = cut.frames[g - 1].value.phase;
    if (filters.phase !== void 0 && filters.phase !== (phases.has(phase) ? phase : "unknown") || filters.slice !== void 0 && filters.slice !== e.slice || filters.job !== void 0 && filters.job !== e.job || filters.incident !== void 0 && filters.incident !== e.reason) return;
    if (skipped++ < offset) return;
    if (events.length === limit) nextOffset = offset + limit;
    else events.push(e);
  });
  return { events, nextOffset, coverage: index.gaps.size ? "partial" : "full" };
}
function findWave(index, wave) {
  if (typeof wave !== "string" || !/^W[1-9]\d*$/.test(wave)) fail2("MISSING");
  const record2 = index.waves[Number(wave.slice(1)) - 1];
  if (record2?.window.wave !== wave) fail2("MISSING");
  return record2.window;
}
function monitorWaveWindow(cut, generation, wave) {
  return findWave(buildIndex(cut, generation), wave);
}
function collectIntervals(index) {
  const { facts: facts2, withdrawn, report, intervals: intervals2, jobs, gaps } = index;
  const { started, finished, cutoff } = report.window;
  const lo = Date.parse(started), hi = Date.parse(finished ?? cutoff);
  const running = /* @__PURE__ */ new Map(), waiting = /* @__PURE__ */ new Map();
  function record2(kind, owner, start, end, partial = false) {
    const a = Date.parse(start.f.at), b = end ? Date.parse(end.f.at) : hi;
    if (!time2(start.f.at) || end && !time2(end.f.at) || !(lo <= a && a <= b && b <= hi)) {
      gaps.add(a > b ? "clock" : "gap");
      return;
    }
    if (end && a === b) return;
    intervals2.push({
      kind,
      slice: owner?.slice ?? null,
      job: owner?.job ?? null,
      partial,
      start: start.f.at,
      end: end?.f.at ?? null,
      from: start.point,
      to: end?.point ?? null
    });
  }
  function close(id2, end) {
    const span = running.get(id2);
    running.delete(id2);
    if (!span) return gaps.add("gap");
    const owner = jobs.get(id2);
    if (end && span.executor) record2("execution", owner, span.first, end);
    else {
      gaps.add("gap");
      record2("execution", owner, span.first, span.last, true);
    }
  }
  for (const entry of facts2) {
    const { f, point } = entry;
    const { type, assignmentId: id2, kind, waitId } = f;
    const removed = withdrawn.has(f.id);
    if (type === "wait" || type === "resume") {
      const prior = waiting.get(waitId);
      waiting.delete(waitId);
      if (removed || !pauses.has(kind)) gaps.add("gap");
      else if (type === "wait" && !prior) waiting.set(waitId, entry);
      else if (type === "resume" && prior?.f.kind === kind) {
        const row = index.transitions[point.generation - 1];
        const promotion = finished && kind === "human" && row.at === f.at && row.facts.some((item) => item.type === "finish") && Date.parse(f.at) > hi;
        record2(kind, null, prior, promotion ? { point, f: { at: finished } } : entry);
      } else gaps.add("gap");
      continue;
    }
    if (!["active", "gap", "end"].includes(type)) continue;
    const job = jobs.get(id2)?.value, span = running.get(id2);
    const at = Date.parse(f.at);
    if (removed || type === "gap" || !usable2(job) || job.revision !== f.revision || !(at >= lo && at <= hi) || span && at < Date.parse(span.last.f.at)) {
      close(id2);
      continue;
    }
    const executor = f.source === "executor";
    if (type === "end") close(id2, executor ? entry : null);
    else if (!span || executor && !span.executor) {
      if (span) close(id2);
      running.set(id2, { executor, first: entry, last: entry });
    } else span.last = entry;
  }
  for (const [id2, span] of running) {
    close(id2);
    if (jobs.get(id2)?.value.state === "active") record2("execution", jobs.get(id2), span.last, null, true);
  }
  for (const item of waiting.values()) record2(item.f.kind, null, item, null);
  for (const { f, point, restored } of index.failures.values()) {
    const owner = jobs.get(f.assignmentId);
    if (withdrawn.has(f.id) || owner?.value.refuted || owner?.value.executionProof?.invalidated) continue;
    const end = restored && {
      point: restored,
      f: index.transitions[restored.generation - 1].facts[restored.position]
    };
    record2("correction", owner, { f, point }, end);
  }
}
function bounds(index, selector2) {
  const { window, metrics: metrics2 } = index.report;
  let from = Date.parse(window.started), to = Date.parse(window.finished ?? window.cutoff);
  let wave;
  if (selector2 !== void 0) {
    if (!selector2 || typeof selector2 !== "object" || Array.isArray(selector2)) fail2();
    const keys2 = Object.keys(selector2);
    if (keys2.length === 1 && keys2[0] === "wave" && typeof selector2.wave === "string" && /^W[1-9]\d*$/.test(selector2.wave)) {
      wave = findWave(index, selector2.wave);
      from = Date.parse(wave.from);
      if (wave.integrated || wave.gaps.length) to = Date.parse(wave.to);
    } else if (keys2.length === 2 && keys2.includes("from") && keys2.includes("to") && time2(selector2.from) && time2(selector2.to) && Date.parse(selector2.from) < Date.parse(selector2.to)) {
      from = Math.max(from, Date.parse(selector2.from));
      to = Math.min(to, Date.parse(selector2.to));
    } else fail2();
  }
  const complete = !wave || !!wave.to;
  const reliable = metrics2.observedMs.value !== null && from <= to;
  return { from, to, wave, complete, reliable };
}
function clip(span, from, to, stop) {
  const a = Date.parse(span.start), b = span.end ? Date.parse(span.end) : Infinity;
  const left = Math.max(a, from), right = Math.min(b, to);
  const justOpened = span.end === null && a === to && to === stop && from <= a;
  if (!(left < right) && !justOpened) return null;
  const leftClipped = a < from || !!span.initial;
  const rightClipped = (span.end === null ? stop : b) > to;
  const partial = !span.end || span.partial || leftClipped || rightClipped;
  const observed = span.kind !== "execution" || span.end !== null;
  return {
    kind: span.kind,
    slice: span.slice,
    job: span.job,
    start: iso(left),
    end: span.end ? iso(right) : null,
    from: span.from,
    to: span.to,
    ms: observed && right > left ? right - left : null,
    leftClipped,
    rightClipped,
    coverage: partial ? "partial" : "full"
  };
}
function activeTotals(spans) {
  let union = 0, effort = 0, end = -Infinity;
  for (const span of spans) {
    if (span.kind !== "execution") continue;
    const next = Date.parse(span.end);
    union += Math.max(0, next - Math.max(end, Date.parse(span.start)));
    end = Math.max(end, next);
    effort += span.ms;
  }
  return { union, effort };
}
function timing(index, selector2) {
  const { from, to, wave, complete, reliable } = bounds(index, selector2);
  const { metrics: metrics2 } = index.report;
  const gaps = new Set(index.gaps), spans = [], open = [];
  if (!reliable && !gaps.size) gaps.add("gap");
  if (reliable) {
    const { finished, cutoff } = index.report.window;
    const stop = Date.parse(finished ?? cutoff);
    for (const span of index.intervals) {
      if (!complete && span.end !== null) continue;
      const part = clip(span, from, to, stop);
      if (part) (part.end ? spans : open).push(part);
    }
  }
  spans.sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || byPoint(a.from, b.from));
  open.sort((a, b) => b.ms - a.ms || byPoint(a.from, b.from));
  const best = /* @__PURE__ */ new Map();
  for (const span of spans) {
    if (span.kind === "execution") continue;
    const previous = best.get(span.kind);
    if (!previous || span.ms > previous.ms || span.ms === previous.ms && byPoint(span.from, previous.from) < 0) best.set(span.kind, span);
  }
  const longest = [...best.values()].sort((a, b) => b.ms - a.ms || byPoint(a.from, b.from));
  const elapsedMs = reliable && complete ? to - from : null;
  let unionMs = null, effortMs = null;
  if (elapsedMs !== null) {
    if (selector2 === void 0) {
      unionMs = metrics2.activeMs.value;
      effortMs = metrics2.effortMs.value;
    } else {
      const { union, effort } = activeTotals(spans);
      if (union || spans.some((s) => pauses.has(s.kind)) || !elapsedMs) {
        unionMs = union;
        effortMs = effort;
      }
    }
  }
  const partial = gaps.size || open.length || spans.some((s) => s.coverage !== "full") || (selector2 === void 0 ? metrics2.activeMs.coverage !== "complete" : unionMs !== elapsedMs) || wave?.coverage === "partial";
  return {
    spans,
    elapsedMs,
    unionMs,
    effortMs,
    longest,
    open,
    coverage: !reliable ? "unknown" : partial ? "partial" : "full",
    gaps: [...gaps]
  };
}
function monitorTiming(cut, generation, selector2) {
  const index = buildIndex(cut, generation);
  collectIntervals(index);
  return timing(index, selector2);
}
function correctionPairs(index) {
  const { report, state, jobs } = index;
  const pairs = [];
  const tasks = /* @__PURE__ */ new Map();
  for (const { taskId, reentryIds } of state.progress ?? []) {
    if (!tasks.has(taskId)) tasks.set(taskId, /* @__PURE__ */ new Set());
    for (const id2 of reentryIds ?? []) tasks.get(taskId).add(id2);
  }
  const reasons = new Map(report.rework?.map((r) => [r.reentryId, r.reason]));
  for (const [i, [taskId, ids2]] of [...tasks].entries()) {
    for (const [j, id2] of [...ids2].entries()) {
      const before = jobs.get(id2);
      const after = state.jobs.find((job) => job.taskId === taskId && job.reentryId === id2);
      const retry = jobs.get(after?.assignmentId);
      if (!before || before.value.taskId !== taskId || !retry?.reentry || before === retry) {
        index.gaps.add("gap");
        continue;
      }
      const cause = reasons.get("r" + (i + 1) + "_" + (j + 1));
      const reason = cause === "tool" ? "resource" : cause === "transient" ? "uncertain" : cause === "assertion" || cause === "invalid_test" ? "correction" : null;
      pairs.push({ before: before.job, after: retry.job, reason, point: retry.reentry });
    }
  }
  return pairs;
}
function monitorBalance(cut, generation, selector2) {
  const index = buildIndex(cut, generation);
  if (!index.state.finished) {
    bounds(index, selector2);
    return null;
  }
  const delivered = index.report.status === "delivered";
  if (delivered && !index.receipt) fail2();
  collectIntervals(index);
  const selected = timing(index, selector2);
  const records = selector2 === void 0 ? index.waves : index.waves.filter((r) => r.window.wave === selector2.wave);
  const waves = records.map(({ window }) => {
    const { longest: longest2, open, coverage } = selector2 ? selected : timing(index, { wave: window.wave });
    return { window, longest: longest2, open, coverage };
  });
  const corrections2 = correctionPairs(index);
  const { longest } = selected;
  const question = longest.some((s) => s.kind === "dependency") ? "dependency" : corrections2.length ? "correction" : longest.length ? "wait" : "coverage";
  const partial = index.gaps.size || corrections2.some((c) => !c.reason) || waves.some((r) => r.coverage !== "full") || !index.report.rework;
  return {
    waves,
    outcome: delivered ? "delivered" : "adverse",
    receipt: delivered ? index.receipt : null,
    decisions: index.decisions,
    corrections: corrections2,
    longest,
    question,
    coverage: partial && selected.coverage === "full" ? "partial" : selected.coverage
  };
}
function monitorEstimate(cut, cycles, mode) {
  if (mode !== "live" || cut?.coverage !== "full" || !Array.isArray(cycles)) return null;
  const { snapshot, state } = prefix(cut, cut.snapshot.version);
  if (state.finished || state.refutation || state.routing.kind !== "real" || state.routing.dataClass === "synthetic") return null;
  const samples = [];
  for (const cycle of cycles) {
    if (cycle?.coverage !== "full") continue;
    try {
      const sample = prefix(cycle, cycle.snapshot.version);
      samples.push({ ...sample.snapshot, transitions: sample.transitions });
    } catch {
    }
  }
  return estimateRemaining(snapshot, samples) ?? null;
}

// core/monitor.mjs
var phases2 = ["preparation", "implementation", "integration", "review", "validation", "promotion", "closed"];
var localStages = ["RED", "accept", "GREEN", "integration"];
var stages2 = [
  "draft",
  "requirements",
  "architecture",
  ...localStages,
  "review-technical",
  "review-requirements",
  "validate",
  "promote"
];
var roles2 = /* @__PURE__ */ new Map([
  ["spec-kit-author", "author"],
  ["requirements-reader", "reviewer"],
  ["architect", "architect"],
  ["test-author", "author"],
  ["backend-developer", "developer"],
  ["frontend-developer", "developer"],
  ["deep-reviewer", "reviewer"],
  ["peer-reviewer", "reviewer"],
  ["validator", "validator"]
]);
var verbs = new Map([
  ["wave next", "next"],
  ["wave resume", "resume"],
  ["retry-absent", "retry"],
  ...["answer", "accept", "promote", "request", "blocked", "done"].map((v) => [v, v])
]);
function fail3(code = "INVALID") {
  throw Object.assign(new Error(code), { code });
}
function check(ok) {
  if (!ok) fail3();
}
var known = (list2, value) => list2.includes(value) ? value : "unknown";
var kindOf = (state) => known(["real", "drill"], state.routing?.kind);
var utc2 = (value) => typeof value === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value ? value : null;
function letters(index) {
  let name = "";
  for (let n = index + 1; n; n = Math.floor((n - 1) / 26))
    name = String.fromCharCode(65 + (n - 1) % 26) + name;
  return name;
}
var indexes = /* @__PURE__ */ new WeakMap();
function topology(rows, identity2 = rows) {
  const saved = indexes.get(identity2);
  if (saved && saved.size === rows.length && rows.every((r, i) => {
    const node = saved.get(r.key);
    return node?.order === i && same8(node.parents, r.dependsOn);
  })) return saved;
  const nodes = new Map(rows.map(({ key, dependsOn }, order) => {
    check(typeof key === "string" && /^[A-Z]{1,32}$/.test(key) && Array.isArray(dependsOn) && new Set(dependsOn).size === dependsOn.length);
    return [key, { order, parents: [...dependsOn], children: [] }];
  }));
  check(nodes.size === rows.length);
  const byOrder = (a, b) => nodes.get(a).order - nodes.get(b).order;
  const ready = [], degree = /* @__PURE__ */ new Map();
  for (const [key, node] of nodes) {
    for (const id2 of node.parents) {
      check(nodes.has(id2));
      nodes.get(id2).children.push(key);
    }
    if (!node.parents.length) ready.push(key);
    degree.set(key, node.parents.length);
    node.ordered = [...node.parents].sort(byOrder);
  }
  for (const key of ready) {
    for (const child of nodes.get(key).children) {
      degree.set(child, degree.get(child) - 1);
      if (!degree.get(child)) ready.push(child);
    }
  }
  check(ready.length === nodes.size);
  indexes.set(identity2, nodes);
  return nodes;
}
function pendingBranch(nodes, rows, key) {
  const seen = new Set(nodes.get(key).children);
  for (const child of seen)
    for (const next of nodes.get(child).children) seen.add(next);
  return [...seen].filter((id2) => rows[nodes.get(id2).order].state !== "integrated").sort((a, b) => nodes.get(a).order - nodes.get(b).order);
}
function monitorImpact(frame, slice) {
  if (frame?.summary?.coverage === "legacy") fail3("INCOMPATIBLE");
  check(Array.isArray(frame?.slices));
  const rows = frame.slices;
  const nodes = topology(rows);
  const node = nodes.get(slice);
  if (!node) fail3("MISSING");
  return {
    predecessors: [...node.ordered],
    successors: [...node.children],
    missing: node.ordered.filter((id2) => rows[nodes.get(id2).order].state !== "integrated"),
    pending: pendingBranch(nodes, rows, slice)
  };
}
function plan(state, opening) {
  const { graph, eligibility, route } = state.routing;
  check(["short", "full"].includes(route) && graph.length === state.slices.length && state.routing.digest === opening.routing.digest);
  const aliases = new Map(graph.map(({ id: id2 }, i) => {
    check(typeof id2 === "string" && id2 !== "global" && state.slices[i].id === id2);
    return [id2, letters(i)];
  }));
  check(aliases.size === graph.length);
  const keyOf = (id2) => {
    check(aliases.has(id2));
    return aliases.get(id2);
  };
  const rows = graph.map((s) => ({ key: keyOf(s.id), dependsOn: s.dependsOn.map(keyOf) }));
  const original = opening.routing.graph;
  check(graph.length === original.length && graph.every((s, i) => s.id === original[i].id && same8(s.dependsOn, original[i].dependsOn)));
  const nodes = topology(rows, original);
  const eligible2 = new Set(eligibility.map((e) => JSON.stringify([e.assignment, e.sliceId])));
  const applicable = stages2.slice(route === "short" ? 3 : 0);
  for (const stage2 of applicable) {
    if (stage2 === "accept" || stage2 === "integration" || stage2 === "promote") continue;
    for (const id2 of localStages.includes(stage2) ? aliases.keys() : ["global"])
      check(eligible2.has(JSON.stringify([stage2, id2])));
  }
  return { nodes, rows, keyOf, route: phases2.slice(route === "short" ? 1 : 0), stages: applicable };
}
function evidence2(cut, generation, state, gaps) {
  const selected = [], attempts = [], changes3 = [], facts2 = [];
  const withdrawn = /* @__PURE__ */ new Set(), seen = /* @__PURE__ */ new Set();
  let lastTime = null, prior;
  for (let i = 0; i < generation; i++) {
    const { version: version2, value } = cut.frames[i];
    const row = cut.transitions[i];
    check(version2 === i + 1 && value.generation === version2 && row.generation === version2 && [3, 4].includes(value.routing.version) && value.routing.rule === 2 && value.routing.digest === state.routing.digest && same8(value.transition, row) && Array.isArray(row.facts) && value.slices.length === state.slices.length);
    const at = utc2(row.at);
    if (!at || lastTime && at < lastTime) gaps.add("clock");
    lastTime = at;
    const points = monitorRowPoints(row, value);
    const native = /* @__PURE__ */ new Map();
    for (const [p, fact] of row.facts.entries()) {
      const id2 = JSON.stringify([fact.type, fact.id]);
      if (seen.has(id2)) continue;
      seen.add(id2);
      const point = { generation: version2, position: p };
      facts2.push({ fact, point });
      if (fact.assignmentId && fact.type !== "restore" && !native.has(fact.assignmentId))
        native.set(fact.assignmentId, point);
      if (fact.type === "refute") withdrawn.add(fact.refId);
    }
    check(value.waves.length >= selected.length && value.jobs.length >= attempts.length);
    for (const [w, wave] of value.waves.entries()) {
      const final = state.waves[w];
      check(wave.id === final.id && same8(wave.ids, final.ids) && (!wave.integrated || final.integrated));
      selected[w] ??= points.wave(w);
    }
    for (const [s, slice] of value.slices.entries()) {
      check(slice.id === state.slices[s].id);
      const old = prior?.slices[s];
      if (!old) {
        changes3[s] = slice.state === "integrated" || value.routing.graph[s].dependsOn.length ? points.slice(s) : null;
      } else if (old.state !== slice.state || old.reason !== slice.reason) changes3[s] = points.slice(s);
    }
    for (let j = attempts.length; j < value.jobs.length; j++) {
      const job = value.jobs[j];
      check(job.assignmentId === state.jobs[j].assignmentId);
      const w = job.sliceId === "global" ? -1 : value.waves.findIndex((wave) => !wave.integrated && wave.ids.includes(job.sliceId));
      const point = job.previousAssignmentId || job.reentryId ? points.job(j) : native.get(job.assignmentId) ?? points.job(j);
      attempts.push({ wave: w < 0 ? null : "W" + (w + 1), point });
    }
    prior = value;
  }
  const byJob = /* @__PURE__ */ new Map(), waits = /* @__PURE__ */ new Map();
  let opened = null, phase = null, finish = null;
  for (const { fact, point } of facts2) {
    if (withdrawn.has(fact.id)) {
      gaps.add("gap");
      continue;
    }
    const at = utc2(fact.at);
    if (!at) gaps.add("clock");
    if (fact.type === "open") opened = at;
    if (fact.type === "phase") phase = point;
    if (fact.type === "finish") finish = point;
    if (fact.type === "wait") waits.set(fact.waitId, { at, point, kind: fact.kind });
    if (fact.type === "resume") waits.delete(fact.waitId);
    if (!fact.assignmentId) continue;
    const item = byJob.get(fact.assignmentId) ?? {};
    if (fact.type === "active") item.started ??= at;
    if (fact.type === "end") item.ended = at;
    if (fact.type === "gap") gaps.add("gap");
    if (fact.type === "failure" || fact.type === "refute") item.incident = point;
    byJob.set(fact.assignmentId, item);
  }
  if (!opened) gaps.add("missing");
  const since = (point) => point ? utc2(cut.transitions[point.generation - 1].at) : null;
  return {
    opened,
    at: lastTime,
    selected,
    attempts,
    changes: changes3,
    byJob,
    phase,
    finish,
    since,
    human: [...waits.values()].find((w) => w.kind === "human")
  };
}
function failureReason(code) {
  if (code === "INTEGRATION_CONFLICT") return "conflict";
  if (["PROOF_FAILED", "QUALITY_BLOCKED", "PROPOSAL_INVALID", "INVALID_RESPONSE"].includes(code)) return "proof";
  if (["ROUTING_IDENTITY_UNVERIFIED", "ROUTING_COLLECTION_INCONCLUSIVE"].includes(code)) return "uncertain";
  return "unknown";
}
function jobStatus(job, confirmed) {
  if (job.refuted) return "refuted";
  if (active(job)) {
    if (job.state === "intent") return "reserved";
    return job.state === "active" && confirmed ? "active" : "reconciling";
  }
  if (job.stale) return "stale";
  if (job.executionProof?.invalidated) return "invalid";
  if (job.state === "absent") return "absent";
  if (!["completed", "failed"].includes(job.state)) return "unknown";
  if (!confirmed) return "invalid";
  return job.state;
}
function proofOf(job, status) {
  if (["invalid", "stale", "refuted"].includes(status) || job.executionProof?.invalidated) return "invalid";
  if (["unknown", "absent"].includes(status)) return "unknown";
  if (status === "failed" || job.diagnostic || job.valid === false) return "failed";
  if (status === "completed" && job.valid === true && job.processed && (job.sliceId === "global" || job.proof && job.proofDigest)) return "passed";
  return "pending";
}
function projectJobs(state, plan2, marks, gaps) {
  const latest = /* @__PURE__ */ new Map(), agents = /* @__PURE__ */ new Set(), perSlice = /* @__PURE__ */ new Map();
  const jobs = state.jobs.map((job, i) => {
    const slice = job.sliceId === "global" ? null : plan2.keyOf(job.sliceId);
    const stage2 = known(plan2.stages, job.routingKey);
    const pair = JSON.stringify([job.routingKey, slice]);
    const prior = latest.get(pair);
    check(job.previousAssignmentId === prior?.assignmentId);
    const role = roles2.get(job.role) ?? "unknown";
    const confirmed = hasExecutionProof(state.routing.parallelism?.workspace === "worktree" ? { ...state, root: job.cwd } : state, job);
    const provider = confirmed && ["codex", "opencode"].includes(job.choice?.provider) ? job.choice.provider : null;
    const status = jobStatus(job, confirmed);
    if (status === "active") agents.add(executionKey(job));
    if ([stage2, role, status].includes("unknown")) gaps.add("unknown");
    const proof = proofOf(job, status);
    const { point, wave } = marks.attempts[i];
    const events = marks.byJob.get(job.assignmentId);
    const reserved = utc2(job.started);
    let started = confirmed ? events?.started ?? null : null;
    let ended = confirmed ? events?.ended ?? utc2(job.ended) : null;
    if (!reserved) gaps.add("missing");
    if (started && reserved && started < reserved || ended && (reserved && ended < reserved || started && ended < started)) {
      gaps.add("clock");
      started = ended = null;
    }
    let reason = null;
    if (status === "absent" || status === "reconciling" && prior?.row.state === "absent") reason = "absence";
    else if (["refuted", "reconciling", "invalid"].includes(status)) reason = "uncertain";
    else if (status === "stale") reason = "revalidation";
    else if (proof === "failed") reason = failureReason(job.diagnostic?.failureKind);
    else if (prior) reason = prior.row.state === "absent" ? "absence" : job.retryReason ? "correction" : "unknown";
    const row = {
      key: "J" + (i + 1),
      slice,
      stage: stage2,
      role,
      provider,
      attempt: (prior?.row.attempt ?? 0) + 1,
      wave,
      state: status,
      previous: prior?.row.key ?? null,
      reason,
      reserved,
      started,
      ended,
      proof,
      point: events?.incident ?? point
    };
    latest.set(pair, { row, assignmentId: job.assignmentId });
    if (slice) {
      if (!perSlice.has(slice)) perSlice.set(slice, []);
      perSlice.get(slice).push(row);
    }
    return row;
  });
  return { jobs, perSlice, latest, active: agents.size };
}
function projectSlices(state, view2, plan2, batch, marks, gaps) {
  const wave = state.waves.find((w) => !w.integrated);
  const held = new Set(state.routing.graph.filter((s) => wave?.ids.includes(s.id)).flatMap((s) => s.resources));
  const rows = plan2.rows.map(({ key, dependsOn }, i) => {
    const source = view2.slices[i];
    const jobs = batch.perSlice.get(key) ?? [];
    const last2 = jobs.at(-1);
    let status = known(["waiting", "ready", "green", "redReview", "proved", "stale", "blocked", "integrated"], source.state);
    let reason = null;
    if (source.state === "red" || source.state === "green" && last2?.stage === "GREEN") {
      status = last2?.state ?? "unknown";
      reason = last2?.reason ?? null;
    }
    if (status === "unknown") {
      gaps.add("unknown");
      reason = "unknown";
    }
    if (status === "waiting") reason = "dependency";
    if (status === "redReview") reason = "review";
    if (status === "blocked") reason = failureReason(source.reason);
    if (status === "stale") reason = source.reason ? failureReason(source.reason) : state.reopening?.sliceId === source.id ? "correction" : "revalidation";
    if (status === "ready" && wave && !wave.ids.includes(source.id)) {
      if (wave.queued?.includes(source.id)) reason = "capacity";
      else if (state.routing.graph[i].resources.some((r) => held.has(r))) reason = "resource";
    }
    return {
      key,
      dependsOn,
      state: status,
      reason,
      impact: null,
      stages: [...localStages],
      jobs: jobs.map((j) => j.key),
      point: marks.changes[i]
    };
  });
  indexes.set(rows, plan2.nodes);
  for (const row of rows) row.impact = pendingBranch(plan2.nodes, rows, row.key).length;
  return rows;
}
function action(verb, reason = null, slice = null, point = null) {
  const role = verb === "accept" ? "reviewer" : verb === "answer" ? "owner" : ["unknown", "done"].includes(verb) ? "unknown" : "coordinator";
  return { verb, role, slice, reason, point };
}
function projectCoordination(state) {
  const current = state.coordination;
  if (current === void 0 || state.jobs.length || state.waves.length || state.delivery || state.finished) return;
  const { stage: stage2, role, status, generation } = current;
  check(Number.isSafeInteger(generation) && generation > 0 && generation <= state.generation && ["planning", "implementation", "review", "validation", "delivery", "release", "deployment", "closure"].includes(stage2) && ["coordinator", "developer", "reviewer", "validator", "operator"].includes(role) && ["running", "waiting", "passed", "failed"].includes(status));
  return { stage: stage2, role, status, generation };
}
function summary(alias2, state, view2, slices, batch, nodes, marks, gaps) {
  const phase = known(phases2, view2.phase);
  const verb = verbs.get(view2.nextAction) ?? "unknown";
  const outcome = state.delivery ? "delivered" : state.finished ? "adverse" : "open";
  if (phase === "unknown" || verb === "unknown") gaps.add("unknown");
  const reasons = [];
  if (verb === "answer") reasons.push(action(verb, "requirement", null, marks.human?.point ?? marks.phase));
  if (verb === "promote") reasons.push(action(verb, "promotion", null, marks.human?.point ?? marks.phase));
  for (const s of slices) {
    if (s.state === "redReview" && outcome === "open") reasons.push(action("accept", "review", s.key, s.point));
    if (s.state === "blocked") reasons.push(action(outcome === "open" ? "request" : "blocked", s.reason, s.key, s.point));
  }
  for (const { row } of batch.latest.values()) {
    if (row.state === "stale") continue;
    const absent = row.state === "absent";
    if (!absent && row.proof !== "failed" && !["invalid", "refuted"].includes(row.state)) continue;
    if (row.slice && reasons.some((a) => a.slice === row.slice && a.reason === row.reason)) continue;
    const step = outcome !== "open" ? "blocked" : absent ? "retry" : row.slice || verb === "request" ? "request" : "blocked";
    reasons.push(action(step, row.reason, row.slice, row.point));
  }
  if (verb === "request" && !reasons.some((a) => a.verb === verb)) {
    const target2 = slices.find((s) => s.reason === "correction");
    reasons.push(action(verb, "correction", target2?.key ?? null, target2 ? target2.point : marks.phase));
  }
  const next = reasons.find((a) => a.verb === verb) ?? action(verb, verb === "blocked" ? "unknown" : null, null, marks.finish ?? marks.phase);
  const decision2 = reasons.some((a) => ["accept", "answer", "promote"].includes(a.verb));
  const coordination = projectCoordination(state);
  const nativeGroup = outcome !== "open" ? "closed" : decision2 ? "decision" : reasons.length || verb === "blocked" ? "blocked" : verb === "unknown" ? "unknown" : "normal";
  const group = !coordination ? nativeGroup : coordination.stage === "closure" && coordination.status === "passed" ? "closed" : ["failed", "waiting"].includes(coordination.status) ? "blocked" : "normal";
  const affected = /* @__PURE__ */ new Set();
  const branches = reasons.length ? reasons.map((a) => a.slice) : batch.jobs.filter((j) => ["reserved", "reconciling", "active"].includes(j.state)).map((j) => j.slice);
  for (const key of new Set(branches)) {
    if (key) for (const id2 of pendingBranch(nodes, slices, key)) affected.add(id2);
  }
  const waits = reasons.filter((a) => !decision2 || ["accept", "answer", "promote"].includes(a.verb)).map((a) => marks.since(a.point)).filter(Boolean);
  let waitingSince = group === "closed" ? null : decision2 && marks.human?.at || waits.sort()[0] || null;
  if (waitingSince && (gaps.has("clock") || !marks.opened || waitingSince < marks.opened || waitingSince > marks.at)) {
    gaps.add("clock");
    waitingSince = null;
  }
  return {
    alias: alias2,
    kind: kindOf(state),
    opened: marks.opened,
    phase,
    outcome,
    group,
    ...coordination && { coordination },
    impact: affected.size,
    waitingSince,
    next,
    reasons,
    coverage: gaps.size ? "partial" : "full"
  };
}
function legacyFrame(snapshot, alias2) {
  const state = snapshot.value;
  const version2 = state.routing?.version;
  check(version2 === void 0 || [1, 2, 3, 4].includes(version2));
  const routed = [3, 4].includes(version2);
  if (routed) check(state.routing.rule === 1);
  const view2 = routed ? reportView(snapshot) : null;
  const verb = verbs.get(view2?.nextAction) ?? "unknown";
  const reason = verb === "answer" ? "requirement" : verb === "promote" ? "promotion" : verb === "accept" ? "review" : "legacy";
  const outcome = !routed ? "unknown" : state.delivery ? "delivered" : state.finished ? "adverse" : "open";
  const group = !routed ? "unknown" : state.finished ? "closed" : ["answer", "accept", "promote"].includes(verb) ? "decision" : ["request", "blocked", "retry"].includes(verb) ? "blocked" : "normal";
  return {
    generation: snapshot.version,
    at: null,
    summary: {
      alias: alias2,
      kind: routed ? kindOf(state) : "unknown",
      opened: null,
      phase: known(phases2, view2?.phase),
      outcome,
      group,
      impact: null,
      waitingSince: null,
      next: action(verb, reason),
      reasons: [],
      coverage: "legacy"
    },
    route: [],
    stages: [],
    waves: [],
    slices: [],
    jobs: [],
    capacity: null,
    occupied: null,
    active: null,
    remaining: null,
    integrated: null,
    total: null,
    gaps: ["legacy"]
  };
}
function project(cut, alias2, generation) {
  const { snapshot, frames, transitions, coverage } = cut;
  const tip = snapshot.version;
  check(typeof alias2 === "string" && /^D[1-9][0-9]{0,30}$/.test(alias2));
  check(Number.isSafeInteger(tip) && tip > 0 && Array.isArray(frames) && Array.isArray(transitions));
  if (coverage === "legacy") {
    check(frames.length === 1 && same8(frames[0], snapshot) && !transitions.length && cut.edition === null);
    if (generation !== tip) fail3("MISSING");
    return legacyFrame(frames[0], alias2);
  }
  check(coverage === "full" && typeof cut.edition === "string" && cut.edition.length && frames.length === tip && transitions.length === tip);
  if (!Number.isSafeInteger(generation) || generation < 1 || generation > tip) fail3("MISSING");
  const selected = frames[generation - 1];
  if (generation === tip) check(same8(selected, snapshot));
  const state = selected.value;
  const gaps = /* @__PURE__ */ new Set();
  const marks = evidence2(cut, generation, state, gaps);
  const layout = plan(state, frames[0].value);
  const view2 = reportView(selected);
  check(Number.isSafeInteger(view2.capacity) && view2.capacity > 0 && Number.isSafeInteger(view2.remaining) && view2.remaining >= 0);
  const waves = state.waves.map((wave, i) => {
    check(wave.integrated === void 0 || typeof wave.integrated === "boolean");
    const stage2 = known(["RED", "GREEN"], wave.key);
    if (stage2 === "unknown") gaps.add("unknown");
    return {
      key: "W" + (i + 1),
      stage: stage2,
      slices: wave.ids.map(layout.keyOf),
      integrated: wave.integrated === true,
      point: marks.selected[i]
    };
  });
  const batch = projectJobs(state, layout, marks, gaps);
  const slices = projectSlices(state, view2, layout, batch, marks, gaps);
  return {
    generation,
    at: marks.at,
    summary: summary(alias2, state, view2, slices, batch, layout.nodes, marks, gaps),
    route: layout.route,
    stages: layout.stages,
    waves,
    slices,
    jobs: batch.jobs,
    capacity: view2.capacity,
    occupied: state.jobs.filter(active).length,
    active: batch.active,
    remaining: view2.remaining,
    integrated: slices.filter((s) => s.state === "integrated").length,
    total: slices.length,
    gaps: [...gaps]
  };
}
function projectMonitor(cut, options) {
  try {
    return project(cut, options.alias, options.generation === void 0 ? cut.snapshot.version : options.generation);
  } catch (error) {
    fail3(error?.code === "MISSING" ? "MISSING" : "INVALID");
  }
}

// reader.mjs
var version = "0.15.0";
function selfCheck() {
  const slices = [
    { key: "A", dependsOn: [], state: "integrated" },
    { key: "B", dependsOn: ["A"], state: "ready" }
  ];
  const impact = monitorImpact({ slices }, "B");
  return impact.predecessors.length === 1 && impact.predecessors[0] === "A" && impact.missing.length === 0 && impact.pending.length === 0;
}
export {
  confirmMonitorRun,
  listMonitorRuns,
  listRunIds,
  monitorBalance,
  monitorEstimate,
  monitorHistory,
  monitorImpact,
  monitorStamp,
  monitorTiming,
  monitorWaveWindow,
  projectMonitor,
  readMonitorRun,
  selfCheck,
  version
};
