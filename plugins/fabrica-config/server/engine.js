var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};

// core/routing-policy.mjs
function matches(target2, selector2) {
  return Object.entries(selector2).every(([key, value]) => target2[key === "target" ? "id" : key] === value);
}
function chainFor(snapshot2, assignment) {
  const selectors = snapshot2.preferences.map((item) => item.selector);
  if (![2, 3, 4].includes(snapshot2.version)) return { origins: generalOrigins, selectors };
  const map2 = snapshot2.assignmentPreferences;
  const value = Object.hasOwn(map2, assignment) ? map2[assignment] : void 0;
  const own = value === void 0 || value === null ? value : { target: value };
  return { origins: assignmentOrigins, selectors: [selectors[0], own, ...selectors.slice(1)] };
}
function preferenceChain(targets, selectors, origins = generalOrigins) {
  let candidates = targets;
  const preferences2 = origins.map((origin2, index) => {
    const selector2 = selectors[index];
    if (selector2 === null) return { origin: origin2, outcome: "incompatible" };
    if (!selector2) return { origin: origin2, outcome: "absent" };
    const preferred = candidates.filter((target2) => matches(target2, selector2));
    if (!preferred.length) return { origin: origin2, outcome: "incompatible", selector: selector2 };
    candidates = preferred;
    return { origin: origin2, outcome: "applied", selector: selector2 };
  });
  return { candidates, preferences: preferences2 };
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

// core/plan-diagnostics.mjs
var init_plan_diagnostics = __esm({
  "core/plan-diagnostics.mjs"() {
  }
});

// core/plan-capture.mjs
var maxBytes, chunkSize;
var init_plan_capture = __esm({
  "core/plan-capture.mjs"() {
    init_plan_diagnostics();
    maxBytes = 1048576;
    chunkSize = 64 * 1024;
  }
});

// core/routing-schema.mjs
function requireValid(condition) {
  if (!condition) throw Error("Invalid routing data");
}
function fields(value, required, optional3 = {}) {
  requireValid(record(value) && Object.keys(required).every((key) => Object.hasOwn(value, key)));
  for (const [key, item] of Object.entries(value)) {
    const rules = Object.hasOwn(required, key) ? required : optional3;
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
function inspectJson(source) {
  const tokens2 = /"(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"|[{}\[\],:]|[^\s"{}\[\],:]+/g;
  const stack = [];
  let depth = 0;
  let invalid4 = false;
  let previous;
  for (const match of source.matchAll(tokens2)) {
    const token = match[0];
    if (depth > 0 && depth <= 32) {
      const parent = stack[depth - 1];
      const first = parent.keys ? "{" : "[";
      if ((previous === first || previous === ",") && token !== "}" && token !== "]") {
        if (++parent.count > 512) invalid4 = true;
        else if (parent.keys && token.startsWith('"')) {
          const key = JSON.parse(token);
          if (parent.keys.has(key)) invalid4 = true;
          parent.keys.add(key);
        }
      }
    }
    if (token === "{" || token === "[") {
      depth++;
      if (depth > 32) invalid4 = true;
      else stack[depth - 1] = { count: 0, keys: token === "{" ? /* @__PURE__ */ new Set() : null };
    } else if (token === "}" || token === "]") depth--;
    previous = token;
  }
  return invalid4;
}
function parseRoutingJson(bytes) {
  requireValid(bytes.length <= maxBytes);
  const source = decoder.decode(bytes);
  requireValid(!inspectJson(source));
  return JSON.parse(source);
}
function validateTargets(targets, extended = false) {
  requireValid(list(extended === true ? extendedTarget : target)(targets));
  const identities = targets.map((entry2) => JSON.stringify(Object.keys(identityFields).map((key) => entry2[key])));
  requireValid(new Set(identities).size === targets.length && new Set(targets.map((entry2) => entry2.id)).size === targets.length);
}
function validateRegistry(value, canonicalRoot, extended = false) {
  const prefer = extended === true ? extendedSelector : selector;
  fields(value, { version, targets: Array.isArray }, {
    aliases: (value2) => map(value2, id, id),
    prefer,
    restrictions,
    preferByAssignment: (value2) => assignmentMap(value2),
    projects: (value2) => map(value2, canonicalRoot, (item) => fields(item, { prefer }))
  });
  validateTargets(value.targets, extended);
}
var forbidden, record, text, id, externalModelId, positive, quality, cost, version, strategy, adapter, hash, decoder, identityFields, extendedIdentity, selectorRules, selector, extendedSelector, ids, topFields, topOptional, restrictionRules, restrictions, costBasis, targetWith, target, extendedTarget, defaultsFields, assignmentMatrix, validateDefaults, validateProject, assignmentKey, assignmentMap;
var init_routing_schema = __esm({
  "core/routing-schema.mjs"() {
    init_plan_capture();
    init_routing_policy();
    forbidden = /* @__PURE__ */ new Set(["constructor", "prototype", "__proto__"]);
    record = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
    text = (value) => typeof value === "string" && Boolean(value.trim());
    id = (value) => text(value) && /^[A-Za-z0-9][A-Za-z0-9._-]{0,100}$/.test(value) && !forbidden.has(value);
    externalModelId = (value) => typeof value === "string" && value.length > 0 && value === value.trim() && value.isWellFormed() && !new RegExp("\\p{Cc}", "u").test(value) && Buffer.byteLength(value) <= 512;
    positive = (value) => Number.isSafeInteger(value) && value > 0;
    quality = (value) => [1, 2, 3].includes(value);
    cost = (value) => Number.isFinite(value) && value >= 0;
    version = (value) => value === 1;
    strategy = (value) => value === "balanced";
    adapter = (value) => value === "paseo";
    hash = (value) => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
    decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
    identityFields = { adapter, authority: id, provider: id, service: id, model: id, effort: id, mode: id };
    extendedIdentity = { ...identityFields, model: externalModelId, effort: (value) => value === null || id(value) };
    selectorRules = { target: id, ...identityFields, qualityClass: quality };
    selector = (value) => nonempty(value, selectorRules);
    extendedSelector = (value) => nonempty(value, { ...selectorRules, ...extendedIdentity });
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
    targetWith = (identity5) => (value) => fields(value, {
      id,
      ...identity5,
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
    assignmentMatrix = (value) => fields(value, Object.fromEntries(
      Object.entries(assignments).map(([name, spec]) => [name, (item) => fields(item, Object.fromEntries(
        Object.entries(spec).map(([key, expected2]) => [key, (observed) => observed === expected2])
      ))])
    ));
    validateDefaults = (value) => fields(value, { version, ...defaultsFields }, {
      prefer: selector,
      assignments: assignmentMatrix
    });
    validateProject = (value) => fields(value, { version, restrictions });
    assignmentKey = (value) => Object.hasOwn(assignments, value);
    assignmentMap = (value, entry2 = id) => map(value, assignmentKey, entry2) && Object.keys(value).length <= Object.keys(assignments).length;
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

// core/routing-authority.mjs
function routingError(code) {
  const error = Object.assign(Error(code), { code });
  routingErrors.set(error, code);
  return error;
}
var routingErrors, routingErrorCode;
var init_routing_authority = __esm({
  "core/routing-authority.mjs"() {
    init_routing_schema();
    routingErrors = /* @__PURE__ */ new WeakMap();
    routingErrorCode = (error) => routingErrors.get(error);
  }
});

// core/routing-stage.mjs
function baseAssignment(key) {
  if (key === "RED" || key === "GREEN") return "Slice" + key;
  if (Object.hasOwn(stages, key)) return stages[key][0];
}
function checkStage(state, key, entry2, dispatch2 = false) {
  if (!Object.hasOwn(stages, key)) throw routingError("ROUTING_REQUEST_INVALID");
  const [taskId, phase, defaultRole, axis] = stages[key];
  const tasks = state.tasks.filter((task) => task.taskId === taskId);
  let role = key === "GREEN" ? state.implementer ?? defaultRole : defaultRole;
  const { fallbackReason } = entry2;
  let validFallback = fallbackReason === void 0;
  if (axis !== void 0) {
    const prior = state.jobs.find((job) => job.phase === "REVIEW");
    validFallback = (fallbackReason == null || typeof fallbackReason === "string" && fallbackReason.trim().length > 0) && (!prior || (prior.fallbackReason ?? null) === (fallbackReason ?? null) && prior.role === entry2.role);
    if (fallbackReason) role = "peer-reviewer";
  }
  if (entry2.taskId !== taskId || entry2.phase !== phase || entry2.axis !== axis || entry2.role !== role || !validFallback || tasks.length !== 1 || tasks[0].cwd !== state.root)
    throw routingError("ROUTING_REQUEST_INVALID");
  const rule = assignments[key];
  const writes = rule.write === "none" ? [] : state[rule.write];
  if (!sameSet(entry2.writes, writes) || rule.write !== "none" && !writes.length || !Array.isArray(tasks[0].writes) || !writes.every((file) => tasks[0].writes.includes(file)) || dispatch2 && !sameSet(entry2.required === void 0 ? [] : entry2.required, rule.test ? ["test"] : []))
    throw routingError("ROUTING_SCOPE_UNRESOLVED");
}
var stages, sameSet;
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
    sameSet = (values, expected2) => Array.isArray(values) && Array.isArray(expected2) && values.length === expected2.length && new Set(values).size === values.length && values.every((item) => expected2.includes(item));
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
function routingCandidates({ snapshot: snapshot2, request, risk, scope: scope3, boundTarget }) {
  const { targets, effective, floors, exact } = snapshot2.policy;
  const factory = snapshot2.version === 3 || snapshot2.version === 4;
  const rule = assignments[request.assignment];
  const files = rule.write !== "none" && Array.isArray(scope3[rule.write]) ? scope3[rule.write] : [];
  const floor = Math.max(effective.minQualityClass, floors[rule.floor], risk === "high" ? floors.highRisk : 0);
  const staticRejection = (target2) => {
    if (!effective.allowedData.includes(request.dataClass) || !target2.allowedData.includes(request.dataClass)) return "DATA_DENIED";
    if (target2.qualityClass < floor || target2.qualityClass > effective.maxQualityClass) return "QUALITY_OUTSIDE";
    if (exact && !matches(target2, exact)) return "EXACT_MISMATCH";
    if (factory && boundTarget && target2.id !== boundTarget) return "EXACT_MISMATCH";
    if (factory && snapshot2.fixed[request.assignment] && snapshot2.fixed[request.assignment] !== target2.id) return "EXACT_MISMATCH";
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
function catalogRejection(target2, provider, extended) {
  switch (provider?.status) {
    case "absent":
      return "PROVIDER_ABSENT";
    case "unavailable":
      return "PROVIDER_UNAVAILABLE";
    case "ambiguous":
      return "CATALOG_AMBIGUOUS";
    case "ok":
      break;
    default:
      return "CATALOG_ERROR";
  }
  if (!provider.models) return "CATALOG_ERROR";
  const model = Object.hasOwn(provider.models, target2.model) ? provider.models[target2.model] : null;
  if (!model || model.status === "unavailable") return "MODEL_ABSENT";
  if (model.status === "ambiguous") return "CATALOG_AMBIGUOUS";
  if (target2.effort === null)
    return extended && model.effortVerified === true && !model.efforts.length ? null : "EFFORT_UNANNOUNCED";
  if (!model.efforts.includes(target2.effort)) return "EFFORT_UNANNOUNCED";
  return null;
}
function verifyMode(mode, { defaultMode, modeIds }, extended) {
  const hasDefault = id(defaultMode);
  if (extended && defaultMode != null && !hasDefault) return "incompatible";
  if (hasDefault && defaultMode === mode && (!extended || modeIds === void 0)) return "confirmed";
  const missing = extended ? "incompatible" : "unverified";
  if (!Array.isArray(modeIds)) return missing;
  const modes = new Set(modeIds);
  if (modes.size !== modeIds.length || ![...modes].every(id) || hasDefault && !modes.has(defaultMode)) return missing;
  return modes.has(mode) ? "confirmed" : "incompatible";
}
function costRejection(target2, { maxCost, costBasis: costBasis2 }) {
  if (maxCost === void 0) return null;
  if (!sameBasis(target2.cost, costBasis2) || !Number.isFinite(target2.cost.amount) || target2.cost.amount < 0) return "COST_UNPROVEN";
  return target2.cost.amount > maxCost ? "COST_EXCEEDED" : null;
}
function ownFields(value, keys4) {
  return value && typeof value === "object" && !Array.isArray(value) && Reflect.ownKeys(value).length === keys4.length && keys4.every((key) => Object.hasOwn(value, key));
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
  const { snapshot: snapshot2, request, risk } = input;
  const { considered, candidates, error, rule } = routingCandidates(input);
  if (!ownFields(decision2, ["request", "considered", "preferences", "selected", "reason", "observed", "error"])) return;
  const target2 = candidates.find((item) => item.id === decision2.selected);
  if (!target2 || error || decision2.error !== null || decision2.observed !== null || !ownFields(decision2.request, ["assignment", "dataClass", "risk", "origin"]) || !isDeepStrictEqual(decision2.request, {
    assignment: request.assignment,
    dataClass: request.dataClass,
    risk,
    origin: "snapshot-c"
  }) || !Array.isArray(decision2.considered) || decision2.considered.length !== considered.length) return;
  const consistent = considered.every(({ id: id3, reason }, index) => {
    const row = decision2.considered[index];
    const hasMode = row != null && Object.hasOwn(row, "modeVerification");
    if (!ownFields(row, hasMode ? ["id", "reason", "modeVerification"] : ["id", "reason"]) || row.id !== id3) return false;
    if (hasMode && (snapshot2.version === 4 || row.modeVerification !== "unverified" || !(rankedReasons.has(row.reason) || row.reason === "COST_UNPROVEN" || row.reason === "COST_EXCEEDED"))) return false;
    if (reason) return row.reason === reason;
    if (id3 === target2.id) return row.reason === "SELECTED" && !costRejection(target2, snapshot2.policy.effective);
    if (unavailable.has(row.reason)) return true;
    const cost2 = costRejection(snapshot2.policy.targets[index], snapshot2.policy.effective);
    return cost2 ? row.reason === cost2 : ["RANKED_LOWER", "PREFERENCE_FILTERED"].includes(row.reason);
  });
  if (!consistent || !consistentCatalog(candidates, decision2.considered)) return;
  const eligible2 = snapshot2.policy.targets.filter((_, index) => rankedReasons.has(decision2.considered[index].reason));
  const { origins, selectors } = chainFor(snapshot2, request.assignment);
  const preferred = preferenceChain(eligible2, selectors, origins);
  if (!Array.isArray(decision2.preferences) || !decision2.preferences.every((item) => ownFields(item, ["origin", "outcome"])) || !isDeepStrictEqual(
    decision2.preferences,
    preferred.preferences.map(({ origin: origin2, outcome }) => ({ origin: origin2, outcome }))
  )) return;
  const ranked = rankCandidates(preferred.candidates, risk === "high" ? "quality" : rule.rank);
  if (ranked.selected !== target2.id || ranked.reason !== decision2.reason) return;
  const remaining = new Set(preferred.candidates.map((item) => item.id));
  if (eligible2.every(({ id: id3 }) => decision2.considered.find((row) => row.id === id3).reason === (id3 === target2.id ? "SELECTED" : remaining.has(id3) ? "RANKED_LOWER" : "PREFERENCE_FILTERED"))) return target2;
}
function modeReceipt(target2, hostId, workspace, test, writes) {
  const { id: id3, provider, model, effort, mode, adapter: adapter2, authority } = target2;
  return {
    workspace: { id: workspace.id, root: workspace.root },
    hostId,
    target: { id: id3, provider, model, effort, mode, adapter: adapter2, authority },
    test,
    writes: [...writes]
  };
}
function validArchivedReceipt(state, entry2) {
  const key = entry2.routingKey;
  if (typeof key !== "string" || !Object.hasOwn(assignments, key) || !["routingKey", "routingDecision", "modeReceipt"].every((field) => Object.hasOwn(entry2, field)) || !id(entry2.hostId) || !id(entry2.workspaceId) || !id(entry2.dataClass) || typeof entry2.cwd !== "string" || !entry2.cwd) return false;
  const input = routingInput(state, key, entry2.dataClass);
  if ([3, 4].includes(state.routing.version) && entry2.previousAssignmentId) {
    const prior = state.jobs.find((j) => j.assignmentId === entry2.previousAssignmentId);
    if (!prior || prior.sliceId !== entry2.sliceId || prior.routingKey !== key) return false;
    input.boundTarget = prior.routingDecision.selected;
  }
  const target2 = archivedTarget(input, entry2.routingDecision);
  if (!target2) return false;
  const { provider, model, effort, mode, adapter: adapter2, authority } = target2;
  if (!isDeepStrictEqual(entry2.choice, { provider, model, effort, mode }) || entry2.adapter !== adapter2 || entry2.authority !== authority) return false;
  const { write, test } = assignments[key];
  const writes = write === "none" ? [] : input.scope[write];
  if (!Array.isArray(writes) || new Set(writes).size !== writes.length || !Array.isArray(entry2.writes) || !isDeepStrictEqual([...entry2.writes].sort(), [...writes].sort())) return false;
  const receipt3 = entry2.modeReceipt;
  const expected2 = modeReceipt(target2, entry2.hostId, { id: entry2.workspaceId, root: entry2.cwd }, test, writes);
  return ownFields(receipt3, Object.keys(expected2)) && ownFields(receipt3.workspace, Object.keys(expected2.workspace)) && ownFields(receipt3.target, Object.keys(expected2.target)) && Array.isArray(receipt3.writes) && isDeepStrictEqual(
    { ...receipt3, writes: [...receipt3.writes].sort() },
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
function decideRouting(input) {
  const { snapshot: snapshot2, request, risk, catalog } = input;
  const extended = snapshot2.version === 4;
  const { effective, exact } = snapshot2.policy;
  const result = {
    request: {
      assignment: request.assignment,
      dataClass: effective.allowedData.includes(request.dataClass) ? request.dataClass : null,
      risk,
      origin: "snapshot-c"
    },
    considered: [],
    preferences: [],
    selected: null,
    reason: null,
    observed: null,
    error: null
  };
  const { rule, candidates, considered, error } = routingCandidates(input);
  if (error) return { ...result, error };
  if (candidates.length && catalog.global === "failed") return { ...result, error: "ROUTING_CATALOG_FAILED" };
  const eligible2 = [];
  const reasons = new Map(considered.map((item) => [item.id, item]));
  for (const target2 of candidates) {
    const provider = Object.hasOwn(catalog.providers, target2.provider) ? catalog.providers[target2.provider] : null;
    const row = reasons.get(target2.id);
    row.reason = catalogRejection(target2, provider, extended);
    if (row.reason) continue;
    const mode = verifyMode(target2.mode, provider, extended);
    if (mode === "unverified") row.modeVerification = mode;
    row.reason = mode === "incompatible" ? "MODE_INCOMPATIBLE" : costRejection(target2, effective);
    if (!row.reason) eligible2.push(target2);
  }
  result.considered = considered;
  if (!eligible2.length) return { ...result, error: exact ? "ROUTING_EXACT_UNSATISFIED" : "ROUTING_NO_ELIGIBLE" };
  const { origins, selectors } = chainFor(snapshot2, request.assignment);
  const preferred = preferenceChain(eligible2, selectors, origins);
  const { selected, reason } = rankCandidates(preferred.candidates, risk === "high" ? "quality" : rule.rank);
  const ranked = new Set(preferred.candidates.map((item) => item.id));
  for (const { id: id3 } of eligible2) {
    reasons.get(id3).reason = id3 === selected ? "SELECTED" : ranked.has(id3) ? "RANKED_LOWER" : "PREFERENCE_FILTERED";
  }
  return { ...result, selected, reason, preferences: preferred.preferences.map(({ origin: origin2, outcome }) => ({ origin: origin2, outcome })) };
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
  const [canonical3] = matches2;
  const expected2 = correlatedProof(state, canonical3, identityJobs);
  const proof = canonical3.executionProof;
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

// tdd-orchestrator/lib/quality.mjs
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
function canonical(file) {
  if (!text2(file) || file.includes("\\") || /[:\x00-\x1f\x7f]/.test(file) || path.posix.isAbsolute(file)) throw Error("invalid relative path");
  if (file.split("/").some((p) => !p || p === "." || p === ".." || p !== p.trim() || p.endsWith("."))) throw Error("invalid path segment");
  if (file.split("/").some((p) => p.toLowerCase() === ".git")) throw Error("Git internal path refused");
  return file;
}
function rootPath(root) {
  if (!text2(root)) throw Error("project root required");
  const resolved = path.resolve(root);
  const stat2 = fs.lstatSync(resolved, { bigint: true });
  if (!stat2.isDirectory() || stat2.isSymbolicLink()) throw Error("root must be a real directory");
  if (fs.realpathSync(resolved).toLowerCase() !== resolved.toLowerCase()) throw Error("root has redirected ancestors");
  return resolved;
}
function inspectRegular(root, file) {
  canonical(file);
  let current = root;
  const identities = [fs.lstatSync(root, { bigint: true })];
  if (!identities[0].isDirectory() || identities[0].isSymbolicLink()) throw Error("root identity changed");
  const parts = file.split("/");
  for (const [i, part] of parts.entries()) {
    const aliases = fs.readdirSync(current).filter((name) => name.toLowerCase() === part.toLowerCase());
    if (aliases.length !== 1 || aliases[0] !== part) throw Error(`colliding or noncanonical path: ${file}`);
    current = path.join(current, part);
    const stat2 = fs.lstatSync(current, { bigint: true });
    identities.push(stat2);
    if (stat2.isSymbolicLink()) throw Error(`link refused: ${file}`);
    if (i < parts.length - 1 ? !stat2.isDirectory() : !stat2.isFile() || stat2.nlink !== 1n) throw Error(`not a single regular file: ${file}`);
  }
  const real2 = fs.realpathSync(current);
  const rel = path.relative(root, real2);
  if (rel === ".." || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) throw Error(`outside project: ${file}`);
  return { absolute: current, identities };
}
function readQualityFile(projectRoot2, file) {
  const root = rootPath(projectRoot2);
  const preflight = inspectRegular(root, file);
  const { absolute, identities } = preflight;
  const before = identities.at(-1);
  const recheck = () => {
    rootPath(root);
    const current = inspectRegular(root, file);
    if (current.identities.length !== identities.length || current.identities.some((stat2, i) => !sameIdentity(identities[i], stat2))) throw Error(`path identity changed: ${file}`);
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
  } finally {
    if (fd !== void 0) fs.closeSync(fd);
  }
}
function validPath(file) {
  try {
    canonical(file);
    return true;
  } catch {
    return false;
  }
}
function captureInventory(projectRoot2) {
  const root = rootPath(projectRoot2);
  const entries = [];
  function walk(dir, prefix = "") {
    const names = /* @__PURE__ */ new Set();
    for (const entry2 of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
      if (OMIT.has(entry2.name.toLowerCase())) continue;
      if (names.has(entry2.name.toLowerCase())) throw Error(`colliding inventory path: ${entry2.name}`);
      names.add(entry2.name.toLowerCase());
      const relative2 = prefix + entry2.name;
      canonical(relative2);
      const absolute = path.join(dir, entry2.name);
      const stat2 = fs.lstatSync(absolute, { bigint: true });
      if (stat2.isSymbolicLink()) throw Error(`link refused: ${relative2}`);
      if (factoryRunPath(relative2)) {
        if (!stat2.isDirectory()) throw Error(`checkpoint path must be a directory: ${relative2}`);
        continue;
      }
      if (stat2.isDirectory()) walk(absolute, relative2 + "/");
      else entries.push([relative2, hash2(readQualityFile(root, relative2))]);
    }
  }
  walk(root);
  const files = Object.fromEntries(entries);
  return { files, digest: digest(files) };
}
var OMIT, text2, hash2, digest, factoryRunPath, sameIdentity, documentationKeys, documentationFields, htmlBlockNames;
var init_quality = __esm({
  "tdd-orchestrator/lib/quality.mjs"() {
    OMIT = /* @__PURE__ */ new Set([".git", ".omp", "node_modules"]);
    text2 = (v) => typeof v === "string" && v.trim().length > 0;
    hash2 = (data) => createHash("sha256").update(data).digest("hex");
    digest = (files) => hash2(JSON.stringify(Object.fromEntries(Object.entries(files).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0))));
    factoryRunPath = (file) => file === ".factory/runs" || file.startsWith(".factory/runs/");
    sameIdentity = (a, b) => a.dev === b.dev && a.ino === b.ino && a.nlink === b.nlink;
    documentationKeys = ["catalog", "specification", "guide", "history"];
    documentationFields = Object.fromEntries(documentationKeys.map((key) => [key, validPath]));
    htmlBlockNames = new Set("address article aside base basefont blockquote body caption center col colgroup dd details dialog dir div dl dt fieldset figcaption figure footer form frame frameset h1 h2 h3 h4 h5 h6 head header hr html iframe legend li link main menu menuitem nav noframes ol optgroup option p param search section summary table tbody td tfoot th thead title tr track ul".split(" "));
  }
});

// core/factory-scheduler.mjs
function selectWave(graph, rows, capacity) {
  const ready = graph.filter((_, i) => rows[i].state === "ready").sort((a, b) => rows[graph.indexOf(b)].wait - rows[graph.indexOf(a)].wait);
  const held = /* @__PURE__ */ new Set(), ids2 = [], queued = [];
  for (const s of ready) {
    if (s.resources.some((r) => held.has(r))) continue;
    if (ids2.length === capacity) queued.push(s.id);
    else {
      ids2.push(s.id);
      for (const r of s.resources) held.add(r);
    }
  }
  return { ids: ids2, queued };
}
var initialRows, active, last, instance;
var init_factory_scheduler = __esm({
  "core/factory-scheduler.mjs"() {
    initialRows = (graph) => graph.map((s) => ({
      id: s.id,
      state: s.dependsOn.length ? "waiting" : "ready",
      reason: null,
      wait: 0
    }));
    active = (job) => ["intent", "unknown", "active"].includes(job.state);
    last = (state, key, id3 = "global") => state.jobs.findLast((j) => j.routingKey === key && j.sliceId === id3);
    instance = (key, id3) => JSON.stringify([key, id3]);
  }
});

// core/factory-optimization.mjs
import fs2 from "node:fs";
import path2 from "node:path";
import { isDeepStrictEqual as isDeepStrictEqual3 } from "node:util";
function recommendCapacity({ root, risk, workspace, rule, mode, base, ceiling, records }) {
  const B = Math.min(base, ceiling);
  const runs = /* @__PURE__ */ new Map();
  let invalid4 = false;
  if (mode !== "off") for (const r of records ?? []) {
    if (r.kind !== "real" || r.dataClass === "synthetic" || r.root !== root || r.workspace !== workspace || r.risk !== risk || r.rule !== rule) continue;
    if (!r.runId || !r.dataClass || !Number.isFinite(Date.parse(r.endedAt)) || runs.has(r.runId) && JSON.stringify(runs.get(r.runId)) !== JSON.stringify(r)) invalid4 = true;
    runs.set(r.runId, r);
  }
  const window = [...runs.values()].sort((a, b) => Date.parse(a.endedAt) - Date.parse(b.endedAt) || (a.runId < b.runId ? -1 : 1)).slice(-5);
  const peaks = window.map((r) => r.peak ?? null);
  let recommended = B;
  let reason = mode === "off" ? "off" : "OPTIMIZATION_BASELINE";
  const count = (n) => Number.isSafeInteger(n) && n >= 0;
  if (!invalid4 && window.length === 5 && window.every((r) => r.complete === true && r.terminalFailure === false && r.blockingFinding === false && r.saturation === false && count(r.peak) && count(r.reentries) && count(r.sliceCount) && r.sliceCount > 0)) {
    const rates = window.map((r) => r.reentries / r.sliceCount);
    const recent = rates.pop();
    rates.sort((a, b) => a - b);
    if (recent <= (rates[1] + rates[2]) / 2) {
      recommended = Math.max(B, Math.min(ceiling, B + 1, [...peaks].sort((a, b) => a - b)[2]));
      reason = "median";
    }
  }
  return {
    mode,
    sampleCount: window.length,
    recommended,
    reason,
    peaks,
    initialCapacity: mode === "auto" ? recommended : B
  };
}
function observedPeak(state, wave, phase) {
  const events = [];
  for (const j of state.jobs) {
    const span = j.running;
    if (j.phase !== phase || span?.wave !== wave.id || j.executionProof?.invalidated) continue;
    if (!j.executionProof || !j.executionId || !wave.ids.includes(j.sliceId) || !Number.isSafeInteger(span.first) || !Number.isSafeInteger(span.last) || span.first < 1 || span.last < span.first) return null;
    events.push([span.first, 1], [span.last, -1]);
  }
  if (!events.length) return null;
  let count = 0, peak = 0;
  for (const [, delta2] of events.sort(([a, x], [b, y]) => a - b || y - x)) {
    count += delta2;
    peak = Math.max(peak, count);
  }
  return peak;
}
function confirmedPeak(state, wave) {
  const phases = ["RED", "GREEN"].map((k) => observedPeak(state, wave, k));
  if (phases.includes(null) || phases[0] !== wave.peaks.RED || phases[1] !== wave.peaks.GREEN) return null;
  return Math.max(...phases);
}
function metrics(state) {
  const r = state.routing;
  const peaks = state.waves.filter((w) => w.integrated && !w.saturation && !w.conflict && !w.reentries && w.ids.length >= w.capacity).map((w) => confirmedPeak(state, w));
  return {
    root: state.root,
    runId: state.runId,
    risk: r.risk,
    rule: r.rule,
    workspace: r.parallelism.workspace,
    kind: r.kind ?? null,
    dataClass: r.dataClass,
    endedAt: state.finished,
    peak: peaks.length && !peaks.includes(null) ? Math.max(...peaks) : null,
    sliceCount: r.graph.length,
    reentries: new Set(state.jobs.map((j) => j.reentryId).filter(Boolean)).size,
    saturation: state.jobs.some((j) => j.saturation === true) || state.waves.some((w) => w.saturation),
    terminalFailure: !state.delivery || !!state.refutation,
    blockingFinding: state.jobs.some((j) => j.diagnostic?.failureKind === "QUALITY_BLOCKED"),
    complete: !!state.finished && !state.jobs.some(active) && !state.pending.some((p) => p.kind === "file")
  };
}
function history(root, mode) {
  if (mode === "off") return [];
  try {
    const records = [];
    const cutoff = Date.now();
    for (const entry2 of fs2.readdirSync(path2.join(root, ".factory", "runs"), { withFileTypes: true })) {
      if (!entry2.isDirectory() || entry2.name.startsWith(".")) continue;
      const { value } = openRun(root, entry2.name).read();
      if (![3, 4].includes(value?.routing?.version) || value.routing.kind !== "real" || value.routing.dataClass === "synthetic") continue;
      if (!value.finished && !value.metrics && value.phase !== "closed" && !value.delivery) continue;
      const expected2 = metrics(value);
      if (!Number.isFinite(Date.parse(expected2.endedAt)) || Date.parse(expected2.endedAt) > cutoff) return [];
      if (!isDeepStrictEqual3(expected2, value.metrics)) expected2.complete = false;
      records.push(expected2);
    }
    return records;
  } catch {
    return [];
  }
}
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
function unknownKeys(value, allowed, prefix, { allowNonEnumerable = /* @__PURE__ */ new Set() } = {}) {
  return Reflect.ownKeys(value).flatMap((key) => {
    if (typeof key === "symbol") return [`${prefix}.${String(key)} is not allowed`];
    const enumerable = Object.prototype.propertyIsEnumerable.call(value, key);
    if (!allowed.has(key) && !(allowNonEnumerable.has(key) && !enumerable)) {
      return [`${prefix}.${key} is not allowed`];
    }
    if (!enumerable && !allowNonEnumerable.has(key)) {
      return [`${prefix}.${key} must be an own enumerable property`];
    }
    return [];
  });
}
function unknownArrayKeys(value, prefix) {
  const errors = [];
  let ownIndexCount = 0;
  for (const key of Reflect.ownKeys(value)) {
    if (key === "length") continue;
    if (typeof key === "symbol") {
      errors.push(`${prefix}.${String(key)} is not allowed`);
      continue;
    }
    const index = Number(key);
    const isIndex = Number.isInteger(index) && index >= 0 && index < 2 ** 32 - 1 && String(index) === key;
    if (!isIndex) {
      errors.push(`${prefix}.${key} is not allowed`);
      continue;
    }
    ownIndexCount += 1;
    if (!Object.prototype.propertyIsEnumerable.call(value, key)) {
      errors.push(`${prefix}.${key} must be an own enumerable property`);
    }
  }
  if (ownIndexCount !== value.length) errors.push(`${prefix} must be a dense array without holes`);
  return errors;
}
function requireOwnEnumerable(value, fields3, prefix, errors) {
  for (const field of fields3) {
    if (!hasOwn(value, field) || !Object.prototype.propertyIsEnumerable.call(value, field)) {
      errors.push(`${prefix}.${field} must be an own enumerable property`);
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
  const prefix = `findings[${index}]`;
  if (!isRecord(finding)) return [`${prefix} must be an object`];
  const errors = [];
  for (const key of FINDING_KEYS) {
    if (!Object.prototype.propertyIsEnumerable.call(finding, key)) {
      errors.push(`${prefix}.${key} must be an own enumerable property`);
    }
  }
  errors.push(...unknownKeys(finding, FINDING_KEYS, prefix));
  if (!nonEmptyString(finding.title) || finding.title.trim().length > 80) errors.push(`${prefix}.title must be a non-empty string of at most 80 characters`);
  if (!nonEmptyString(finding.body)) errors.push(`${prefix}.body must be a non-empty string`);
  if (!Number.isInteger(finding.priority) || finding.priority < 0 || finding.priority > 3) errors.push(`${prefix}.priority must be an integer from 0 to 3`);
  if (typeof finding.confidence !== "number" || !Number.isFinite(finding.confidence) || finding.confidence < 0 || finding.confidence > 1) errors.push(`${prefix}.confidence must be a number from 0 to 1`);
  if (!nonEmptyString(finding.file_path)) errors.push(`${prefix}.file_path must be a non-empty string`);
  if (!Number.isInteger(finding.line_start) || finding.line_start < 1) errors.push(`${prefix}.line_start must be a positive integer`);
  if (!Number.isInteger(finding.line_end) || finding.line_end < 1) errors.push(`${prefix}.line_end must be a positive integer`);
  if (Number.isInteger(finding.line_start) && Number.isInteger(finding.line_end)) {
    if (finding.line_end < finding.line_start) errors.push(`${prefix}.line_end must not precede line_start`);
    if (finding.line_end - finding.line_start + 1 > 10) errors.push(`${prefix} line range must contain at most 10 lines`);
  }
  return errors;
}
function isCanonicalReviewPath(path12) {
  return nonEmptyString(path12) && !/[\\:\x00-\x1f\x7f]/.test(path12) && !path12.startsWith("/") && path12.split("/").every((part) => part !== "" && part !== "." && part !== "..");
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
function aggregateInstances(results, expectedRevision, assignments2, validate2, modeFor = (pair) => pair.protocol_mode) {
  const errors = [];
  if (!nonEmptyString(expectedRevision)) errors.push("expectedRevision must be a non-empty revision");
  if (!Array.isArray(assignments2) || assignments2.length === 0) return blocked("assignments must be an explicit non-empty array");
  errors.push(...unknownArrayKeys(assignments2, "assignments"));
  const expected2 = /* @__PURE__ */ new Map();
  const owners = /* @__PURE__ */ new Map();
  const modes = /* @__PURE__ */ new Set();
  for (const [index, assignment] of assignments2.entries()) {
    const path12 = `assignments[${index}]`;
    if (!isRecord(assignment)) {
      errors.push(`${path12} must be an object`);
      continue;
    }
    errors.push(...unknownKeys(assignment, /* @__PURE__ */ new Set(["id", "agent", "files"]), path12));
    requireOwnEnumerable(assignment, ["id", "agent", "files"], path12, errors);
    if (!nonEmptyString(assignment.id) || assignment.id.trim() !== assignment.id) errors.push(`${path12}.id must be a non-empty trimmed instance ID`);
    else {
      const key = assignment.id.toLowerCase();
      if (expected2.has(key)) errors.push(`${path12}.id duplicate instance ID`);
      else expected2.set(key, assignment);
    }
    const pair = REVIEWER_PRIORITY.find(({ agent }) => agent === assignment.agent);
    if (!pair) errors.push(`${path12}.agent must be a named reviewer type`);
    else modes.add(modeFor(pair));
    validateStringArray(assignment.files, `${path12}.files`, errors);
    if (Array.isArray(assignment.files)) for (const file of assignment.files) {
      if (!isCanonicalReviewPath(file)) {
        errors.push(`${path12}.files must use canonical relative paths`);
        continue;
      }
      const key = file.toLowerCase();
      if (owners.has(key)) errors.push(`${path12}.files overlap or duplicate: ${file}`);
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
    const path12 = `results[${index}]`;
    if (!isRecord(item)) {
      errors.push(`${path12} must be an instance envelope`);
      continue;
    }
    errors.push(...unknownKeys(item, /* @__PURE__ */ new Set(["id", "result"]), path12));
    requireOwnEnumerable(item, ["id", "result"], path12, errors);
    if (!nonEmptyString(item.id) || item.id.trim() !== item.id) {
      errors.push(`${path12}.id must be a non-empty trimmed instance ID`);
      continue;
    }
    const key = item.id.toLowerCase();
    if (actual.has(key)) errors.push(`${path12}.id duplicate instance ID`);
    actual.add(key);
    const assignment = expected2.get(key);
    if (!assignment) {
      errors.push(`${path12}.id unexpected instance ID`);
      continue;
    }
    const pair = REVIEWER_PRIORITY.find(({ agent }) => agent === assignment.agent);
    const checked = validate2(item.result, { agent: assignment.agent, reviewed_revision: expectedRevision, protocol_mode: modeFor(pair) });
    if (!checked.ok) {
      errors.push(...checked.errors.map((error) => `${path12}: ${error}`));
      continue;
    }
    for (const finding of checked.value.findings) {
      if (!isCanonicalReviewPath(finding.file_path) || !assignment.files.includes(finding.file_path)) errors.push(`${path12}: finding path is invalid or outside assignment: ${finding.file_path}`);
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
    reviewers: normalized.map(({ id: id3 }) => id3),
    reviewer_instances: normalized.map(({ id: id3, result }) => ({ id: id3, agent: result.agent })),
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
    const entry2 = gates[name];
    const status = entry2 && Object.getOwnPropertyDescriptor(entry2, "status")?.value;
    const fields3 = status === "FAIL" ? ["status", "evidence", "origin"] : ["status", "evidence"];
    if (!validStatuses.has(status) || !closedObject(entry2, fields3)) throw Error(`invalid validation gate entry: ${name}`);
    if (typeof entry2.evidence !== "string" || !entry2.evidence.trim()) throw Error(`validation evidence required: ${name}`);
    if (status === "NA" && bareNa.test(entry2.evidence.trim())) throw Error(`reason required for validation gate marked NA: ${name}`);
    if (status === "FAIL" && (!entry2.origin || !GATE_ORIGINS.has(entry2.origin))) throw Error(`invalid validation failure origin: ${name}`);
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

// core/proof.mjs
var init_proof = __esm({
  "core/proof.mjs"() {
    init_store();
  }
});

// core/factory-proof.mjs
import { isDeepStrictEqual as same } from "node:util";
function verifyResponse(state, j, r) {
  const base = { assignment: (v) => v === j.assignmentId, revision: (v) => v === j.revision, status: text3, evidence: text3 };
  if (j.phase === "REVIEW") {
    fields(r, { ...base, findings: Array.isArray });
    const id3 = j.assignmentId;
    const report = aggregatePeerInstances([{ id: id3, result: r }], j.revision, [{ id: id3, agent: j.role, files: state.files }]);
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
    evidenceDigest: digest2([job.assignmentId, job.revision, kind, exitCode, job.result ?? null])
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

// core/scheduler.mjs
function checkAttempt(attempt) {
  if (!Number.isSafeInteger(attempt) || attempt < 0 || attempt > attemptLimit) throw Error("invalid attempt counter");
}
function advanceTaskAttempt({ attempt = 0, reentryIds = [] }, { type, reentryId }) {
  checkAttempt(attempt);
  if (!uniqueIdentifiers(reentryIds) || reentryIds.length > attempt) throw Error("invalid task reentry history");
  if (!["transition", "reconnect", "collect", "reenter"].includes(type)) throw Error("invalid task attempt event");
  if (type === "reenter" && !identifier(reentryId)) throw Error("task reentry ID required");
  const seen = type === "reenter" && reentryIds.some((id3) => fold(id3) === fold(reentryId));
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

// core/factory-recovery.mjs
import { isDeepStrictEqual as same2 } from "node:util";
function matchesProof(job, proof) {
  const { evidenceDigest, ...detail } = proof;
  return detail.assignmentId === job.assignmentId && detail.revision === job.revision && detail.exitCode === job.diagnostic.exitCode && text3(detail.message) && (detail.assertion === null || text3(detail.assertion) && detail.assertion.length <= 2048) && Array.isArray(detail.tests) && detail.tests.length > 0 && detail.tests.every(text3) && evidenceDigest === digest2(detail);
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
  const origin2 = blockers.every((f) => spec.sources.includes(f.file_path)) ? "CODIGO" : blockers.every((f) => spec.tests.includes(f.file_path)) ? "TESTE" : null;
  if (origin2) return { sliceId: spec.id, origin: origin2 };
}
function failureClass(state, job) {
  const target2 = job.sliceId === "global" && blockingTarget(state, job);
  return classifyFailure(job, target2 ? { origin: target2.origin } : {});
}
function controlFact(fact) {
  const confirmation = controls.get(fact.classification);
  ensure(confirmation && !Object.hasOwn(fact, "confirmation"));
  return { ...fact, confirmation: structuredClone(confirmation) };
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
  const { stale: stale4, ...original } = job;
  if (stale4 && (stale4.assignmentId !== job.assignmentId || stale4.incidentId !== decision2.incidentId || stale4.revision !== job.revision || stale4.sliceId !== job.sliceId)) return;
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
  const { control, origin: origin2, findings } = evidence3;
  const proof = evidence3.proofFailure ?? job.proofFailure;
  const receipt3 = diagnostic2?.evidenceDigest ?? job.absenceProof ?? null;
  const evidenceDigest = receipt3 || proof || control || findings ? digest2([binding, receipt3, proof?.evidenceDigest ?? null, control ?? null, findings ?? null, origin2 ?? null]) : null;
  const decision2 = (source, cause, owner, action, pauseReason = null) => {
    const value = { ...binding, origin: source, cause, evidenceDigest, owner, action, pauseReason };
    if (control && phase === "GREEN" && ["invalid_test", "assertion", "tool"].includes(cause))
      controls.set(value, structuredClone({ control, ...origin2 && { origin: origin2 } }));
    return value;
  };
  const conflict3 = () => decision2("evidence", "conflict", "coordinator", "reconcile", "CONFLICT");
  const ambiguous = () => decision2("evidence", "ambiguous", "requirements-reader", "clarify", "EVIDENCE_REQUIRED");
  if (job.refuted || job.stale || job.conflictDigest || job.executionProof?.invalidated) return conflict3();
  if (active(job)) return decision2("execution", "uncertain", "coordinator", "reconcile", "EXECUTION_PENDING");
  if (job.state === "absent") return validAbsence(job) && !result && !diagnostic2 && !proof && !control && !findings?.length ? decision2("execution", "absent", "coordinator", "retry-absent") : conflict3();
  if (!diagnostic2) return ambiguous();
  if (findings !== void 0 && !Array.isArray(findings)) return conflict3();
  if (!possibleDiagnostic(job) || result && (result.assignment !== assignmentId2 || result.revision !== revision))
    return conflict3();
  if (job.state !== "completed" || !result) return ambiguous();
  const kind = diagnostic2.failureKind;
  if (proof && (kind !== "PROOF_FAILED" || !matchesProof(job, proof) || job.proofFailure && !same2(job.proofFailure, proof))) return conflict3();
  if (kind === "PROOF_FAILED" && !proof) return ambiguous();
  if (kind === "BLOCKED" && phase === "REVIEW" && sliceId === "global" && reviews.includes(job.routingKey) && result.status === "BLOCKED" && Array.isArray(result.findings) && !result.findings.length && text3(result.evidence) && /^ACCESS_UNAVAILABLE:\s*\S/.test(result.evidence)) {
    if (origin2 || control || findings?.length) return conflict3();
    return decision2("review", "transient", "coordinator", "retry");
  }
  if (kind === "PROOF_FAILED") {
    if (!["RED", "GREEN"].includes(phase) || ![phase, "PROPOSED"].includes(result.status)) return conflict3();
  } else if (kind !== "QUALITY_BLOCKED" || !["BLOCKED", "FAIL"].includes(result.status)) return ambiguous();
  const origins = /* @__PURE__ */ new Set();
  for (const gate of Object.values(result.gates ?? {})) if (gate.status === "FAIL") origins.add(gate.origin);
  if (control) {
    if (!boundTo(job, control) || control.status !== "FAIL" || !gateNames.includes(control.name) || !text3(control.evidence)) return conflict3();
    if (result.gates && result.gates[control.name]?.origin !== control.origin) return conflict3();
    if (control.origin !== "TOOLING" && (!control.origin || fileOrigin(job, proof, control.file) !== control.origin))
      return conflict3();
    origins.add(control.origin);
  }
  const blocking = (f) => f?.priority === 0 || f?.priority === 1;
  const recorded = result.findings ?? [];
  const extra = (findings ?? []).filter((f) => !recorded.some((entry2) => same2(entry2, f)));
  if (extra.some((f) => !boundTo(job, f))) return conflict3();
  const blockers = [...recorded, ...extra].filter(blocking);
  if (phase === "VALIDATE" && blockers.some((f) => !boundTo(job, { ...binding, ...f }))) return conflict3();
  for (const finding of blockers) {
    const source = fileOrigin(job, proof, finding.file_path);
    if (!source) return ambiguous();
    if (finding.origin && finding.origin !== source) return conflict3();
    if (sliceId === "global" && source === "CODIGO" && !origin2 && !finding.origin && !control && !origins.size) return ambiguous();
    origins.add(source);
  }
  if (origins.size > 1 || origin2 && origins.size && !origins.has(origin2)) return conflict3();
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

// core/review.mjs
function identity(id3) {
  if (typeof id3 !== "string" || !id3 || id3.trim() !== id3) throw Error("Invalid review identity");
  return id3.toLowerCase();
}
function addReviewExecution(executions, executionId) {
  const execution = identity(executionId);
  if (executions.has(execution)) throw Error("Review requires an independent execution");
  executions.add(execution);
}
function reviewInputs({ files, authors, assignments: assignments2, returns }) {
  if (![files, authors, assignments2, returns].every((list3) => Array.isArray(list3) && list3.length)) {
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
    const results = slices.map(({ id: id3 }) => ({ id: id3, result: reports.get(id3) }));
    const review2 = aggregatePeerInstances(results, revision, slices);
    if (!review2.ok) throw Error(axis + ": " + review2.errors.join(", "));
    if (!covers(inventory, slices)) {
      throw Error("Review coverage mismatch for " + axis);
    }
    if (review2.value.status !== "APPROVED") ok = false;
    findings.push(...review2.value.findings);
  }
  return { ok, findings };
}
var init_review = __esm({
  "core/review.mjs"() {
    init_protocol();
  }
});

// core/routing-transition.mjs
var terminal, conflict, settled;
var init_routing_transition = __esm({
  "core/routing-transition.mjs"() {
    init_execution_identity();
    init_routing_authority();
    terminal = (job) => ["completed", "failed"].includes(job.state);
    conflict = "Conflicting terminal results";
    settled = (job) => job.state === "absent" || job.error === conflict;
  }
});

// core/factory-journal.mjs
import fs3 from "node:fs";
import { isDeepStrictEqual as same3 } from "node:util";
import { hostname } from "node:os";
import path3 from "node:path";
function openingSeal(root, record2) {
  return digest2([root, directoryId(root), record2]);
}
function openingStatus(run) {
  const { projectRoot: root, runId } = run;
  const lock = path3.join(root, ".factory", "runs", ".integrator");
  try {
    if (run.read().version) return "published";
    if (!statAt(lock)) {
      run.checkOpening();
      return "missing";
    }
    directoryId(lock);
    ensure(same3(fs3.readdirSync(lock), ["owner.json"]));
    const old = checkOwner(
      readOperationalSource(path3.join(lock, "owner.json")).toString(),
      { runId, host: hostname(), generation: 0 },
      false,
      root
    );
    if (!inactive(old.pid)) return "opening";
    run.checkOpening();
    return "abandoned";
  } catch {
    throw Error(recovery);
  }
}
function inactive(pid) {
  try {
    process.kill(pid, 0);
    return false;
  } catch (error) {
    if (error.code === "ESRCH") return true;
    throw error;
  }
}
function checkOwner(record2, owner, dead, root) {
  const old = parseRoutingJson(Buffer.from(record2));
  fields(old, {
    runId: (v) => v === owner.runId,
    host: (v) => v === owner.host,
    batch: (v) => typeof v === "string" && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(v),
    generation: (v) => Number.isSafeInteger(v) && v >= 0 && v <= owner.generation,
    pid: (v) => Number.isSafeInteger(v) && v > 0
  }, { replaces: hash, seal: hash });
  if (owner.generation === 0 || old.seal) {
    const { seal, ...body } = old;
    ensure(old.generation === 0 && seal === openingSeal(root, body));
  }
  if (dead) ensure(inactive(old.pid));
  return old;
}
var recovery, identity2, statAt, directoryId;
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
    recovery = "RECOVERY_REQUIRED";
    identity2 = (s) => s.dev + ":" + s.ino;
    statAt = (file) => fs3.lstatSync(file, { bigint: true, throwIfNoEntry: false });
    directoryId = (dir) => {
      const stat2 = statAt(dir);
      ensure(stat2?.isDirectory() && fs3.realpathSync(dir) === dir);
      return identity2(stat2);
    };
  }
});

// core/factory-worktree.mjs
import fs4 from "node:fs";
import path4 from "node:path";
import { spawnSync } from "node:child_process";
function worktreeSupported(root) {
  const meta = fs4.lstatSync(path4.join(root, ".git"), { throwIfNoEntry: false });
  if (!meta?.isDirectory() && !meta?.isFile()) return false;
  try {
    return /^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(git(root, "rev-parse", "--verify", "HEAD"));
  } catch {
    return false;
  }
}
function git(cwd, ...args) {
  const env = { ...process.env, GIT_OPTIONAL_LOCKS: "0", GIT_TERMINAL_PROMPT: "0" };
  for (const k of ["GIT_INDEX_FILE", "GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR"]) delete env[k];
  const r = spawnSync(
    "git",
    ["-c", "core.hooksPath=" + path4.join(cwd, ".git", "disabled-hooks"), ...args],
    { cwd, env, encoding: "utf8", windowsHide: true, timeout: 1e4, shell: false }
  );
  ensure(!r.error && r.status === 0, mismatch);
  return r.stdout.trimEnd();
}
var mismatch;
var init_factory_worktree = __esm({
  "core/factory-worktree.mjs"() {
    init_routing_authority();
    init_store();
    init_routing_config();
    init_factory_config();
    init_factory_journal();
    mismatch = "WORKTREE_BASE_MISMATCH";
  }
});

// core/routing-attempt.mjs
function routingAttempts(state, job, prefix = false) {
  const jobs = prefix ? state.jobs.slice(0, state.jobs.indexOf(job) + 1) : state.jobs;
  const history2 = jobs.filter((entry2) => entry2.routingKey === job.routingKey);
  const base = baseAssignment(job.routingKey);
  if (!base || !history2.includes(job) || history2.length > 3 || history2.some((entry2, index) => entry2.executionAttempt !== index + 1 || entry2.assignmentId !== base + (index ? index + 1 : "") || entry2.previousAssignmentId !== history2[index - 1]?.assignmentId || state.jobs.filter((other) => other.assignmentId === entry2.assignmentId).length !== 1))
    throw routingError("ROUTING_EXECUTION_ATTEMPT_INVALID");
  return history2;
}
var init_routing_attempt = __esm({
  "core/routing-attempt.mjs"() {
    init_routing_authority();
    init_routing_stage();
  }
});

// core/routing-catalog.mjs
function catalogModelId(value) {
  if (id(value)) return true;
  if (typeof value !== "string" || value.length > 101) return false;
  const variant = /^([^[\]]+)\[([^[\]]+)\]$/.exec(value);
  return variant !== null && id(variant[1]) && id(variant[2]);
}
var init_routing_catalog = __esm({
  "core/routing-catalog.mjs"() {
    init_routing_schema();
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
import fs5 from "node:fs";
import { basename, dirname, join, relative, isAbsolute } from "node:path";
import { homedir, hostname as hostname2 } from "node:os";
import { randomUUID, createHash as createHash2 } from "node:crypto";
import { execFileSync } from "node:child_process";
function gitFor(root) {
  const env = { ...process.env, GIT_OPTIONAL_LOCKS: "0", GIT_TERMINAL_PROMPT: "0" };
  for (const name of ["GIT_DIR", "GIT_INDEX_FILE", "GIT_WORK_TREE", "GIT_COMMON_DIR"]) delete env[name];
  return (...args) => execFileSync(
    "git",
    ["-C", root, ...args],
    { cwd: root, env, encoding: "utf8", windowsHide: true, timeout: 3e3, stdio: ["ignore", "pipe", "ignore"] }
  );
}
function projectRoot(path12) {
  const root = real(path12);
  id2(stat(root));
  if (!stat(join(root, ".git"))?.isFile()) return root;
  const git2 = gitFor(root);
  try {
    const common = real(git2("rev-parse", "--path-format=absolute", "--git-common-dir").trim());
    const list3 = worktrees(git2);
    const primary = real(list3[0]);
    if (primary === root) return root;
    check(list3.some((p) => !relative(p, root)) && !relative(real(join(primary, ".git")), common));
    return primary;
  } catch {
    throw Error("PROJECT_IDENTITY_UNKNOWN");
  }
}
function directory(create = false) {
  let dir = real(homedir());
  for (const part of [".config", "fabrica", "projects"]) {
    dir = join(dir, part);
    if (!stat(dir)) {
      if (!create) return null;
      try {
        fs5.mkdirSync(dir, { mode: 448 });
      } catch (e) {
        if (e.code !== "EEXIST") throw e;
      }
    }
    check(stat(dir)?.isDirectory() && real(dir) === dir);
  }
  return dir;
}
function readPrivate(path12) {
  const s = stat(path12);
  if (!s) return;
  check(s.isFile() && s.nlink === 1n && s.size <= 1048576n && real(path12) === path12);
  const bytes = fs5.readFileSync(path12);
  const after = stat(path12);
  check(after?.dev === s.dev && after.ino === s.ino && after.mtimeNs === s.mtimeNs && after.size === s.size, "CONFLICT");
  return bytes;
}
function read(path12) {
  const bytes = readPrivate(path12);
  if (!bytes) return;
  try {
    const doc = parseRoutingJson(bytes);
    check((doc.version === 1 || doc.version === 2 && keyPattern.test(doc.grantRevision) && Object.keys(doc).every((key) => [
      "version",
      "root",
      "physical",
      "binding",
      "revision",
      "patch",
      "history",
      "receipts",
      "authorizationsDigest",
      "withdrawal",
      "grantRevision"
    ].includes(key))) && Number.isSafeInteger(doc.revision) && doc.revision >= 0 && typeof doc.root === "string" && isAbsolute(doc.root) && typeof doc.physical === "string" && typeof doc.binding === "string" && doc.patch && typeof doc.patch === "object" && !Array.isArray(doc.patch) && Array.isArray(doc.history) && Array.isArray(doc.receipts) && doc.history.length <= 20 && doc.receipts.length <= 32 && basename(path12, ".bak") === hash3(doc.root) + ".json");
    check(doc.version === 2 || ![doc, ...doc.history].some((row) => Object.hasOwn(row.patch, "localTargets")));
    return doc;
  } catch {
    throw Error("PROJECT_CONFIG_INVALID");
  }
}
function keys(dir) {
  if (!dir) return [];
  const names = fs5.readdirSync(dir);
  return names.filter((n) => n.endsWith(".json")).map((n) => {
    const key = n.slice(0, -5);
    check(keyPattern.test(key));
    return key;
  });
}
function hasExtendedRuns(path12) {
  const root = projectRoot(path12);
  const folders = stat(join(root, ".git", "worktrees")) ? worktrees(gitFor(root)).map(real) : [root];
  check(folders.includes(root), "PROJECT_IDENTITY_UNKNOWN");
  return folders.some((folder) => {
    check(projectRoot(folder) === root, "PROJECT_IDENTITY_UNKNOWN");
    return listRunIds(folder).some((runId) => openRun(folder, runId).read().value.routing?.version === 4);
  });
}
function pendingMove(dir, key) {
  if (!dir) return;
  let pending;
  for (const name of fs5.readdirSync(dir)) {
    if (!name.endsWith(".move")) continue;
    const [source, target2] = name.slice(0, -5).split(".");
    if (target2 && source !== key && target2 !== key) continue;
    const marker = join(dir, name);
    const bytes = readPrivate(marker);
    if (!bytes) continue;
    const record2 = parseRoutingJson(bytes);
    if (source !== key && record2.key !== key) continue;
    check(!pending && source === record2.source && (!target2 || target2 === record2.key) && [source, record2.key, record2.digest].every((k) => typeof k === "string" && keyPattern.test(k)), "RECOVERY_REQUIRED");
    pending = { ...record2, marker };
  }
  return pending;
}
function locate(path12, recover = false) {
  const root = projectRoot(path12), physical = id2(stat(root)), key = hash3(root), dir = directory();
  const pending = pendingMove(dir, key);
  check(!pending || recover && pending.key === key, "RECOVERY_REQUIRED");
  let doc = dir ? read(join(dir, key + ".json")) : void 0;
  const prior = dir && readPrivate(reference(dir, physical))?.toString();
  if (pending) {
    const from = join(dir, pending.source + ".json");
    const previous2 = read(from) ?? read(from + ".bak");
    check(previous2?.physical === physical && (!prior || prior === pending.source || prior === key), "RECOVERY_REQUIRED");
    if (doc) {
      const expected2 = moveDocument(previous2, root, doc.binding, pending.receipt);
      check(hash3(bytesFor(doc)) === pending.digest && hash3(bytesFor(expected2)) === pending.digest, "PROJECT_BINDING_CONFLICT");
    } else check(stat(from), "RECOVERY_REQUIRED");
    doc = previous2;
  } else if (prior && prior !== key) {
    check(keyPattern.test(prior));
    check(!pendingMove(dir, prior), "RECOVERY_REQUIRED");
    const candidate2 = read(join(dir, prior + ".json"));
    if (candidate2?.physical === physical) {
      check(!doc, "PROJECT_BINDING_CONFLICT");
      doc = candidate2;
    }
  }
  const previous = doc?.root ?? root;
  return {
    root,
    key,
    physical,
    doc,
    previous,
    pending,
    changed: !!doc && (doc.root !== root || doc.physical !== physical),
    digest: hash3(JSON.stringify([root, physical, doc ?? null]))
  };
}
function bindingInfo(root) {
  const { previous, digest: digest3, changed, doc, physical, pending } = locate(root, true);
  return {
    pending: pending?.receipt,
    authorizationsDigest: doc?.authorizationsDigest,
    operationIds: doc?.receipts.map((r) => r.id) ?? [],
    previous: basename(previous),
    previousPatch: doc?.patch ?? {},
    revision: doc?.revision ?? 0,
    digest: digest3,
    changed,
    replaced: !!doc && doc.physical !== physical
  };
}
function readProject(path12) {
  const { root, key, physical, doc, changed } = locate(path12);
  check(!changed, "PROJECT_BINDING_CHANGED");
  if (doc) return doc;
  const dir = directory();
  const retired = dir && read(join(dir, key + ".json.bak"));
  const binding = hash3(JSON.stringify([root, physical, retired?.binding ?? null, retired?.revision ?? 0]));
  const receipts = retired?.withdrawal?.physical === physical ? [retired.withdrawal] : [];
  return { root, physical, binding, version: 1, revision: 0, patch: {}, history: [], receipts };
}
function recoverLock(path12, key) {
  try {
    check(stat(path12)?.isDirectory() && real(path12) === path12);
    const bytes = readPrivate(join(path12, "owner"));
    const owner = parseRoutingJson(bytes);
    check(owner.key === key && owner.host === hostname2() && Number.isSafeInteger(owner.pid) && owner.pid > 0 && owner.pid <= 2147483647 && /^[0-9a-f-]{36}$/.test(owner.nonce));
    check(fs5.readdirSync(path12).length === 1);
    try {
      process.kill(owner.pid, 0);
      throw Error("PROJECT_BUSY");
    } catch (error) {
      check(error.code === "ESRCH");
    }
    const archive = path12 + ".abandoned-" + hash3(bytes);
    check(!stat(archive) && readPrivate(join(path12, "owner")).equals(bytes));
    fs5.renameSync(path12, archive);
    check(readPrivate(join(archive, "owner")).equals(bytes));
  } catch {
    throw Error("PROJECT_BUSY");
  }
}
function takeLock(dir, key) {
  const path12 = join(dir, key + ".lock");
  if (stat(path12)) recoverLock(path12, key);
  const owner = { key, host: hostname2(), pid: process.pid, nonce: randomUUID() };
  const bytes = Buffer.from(JSON.stringify(owner));
  const stage2 = join(dir, owner.nonce + ".pending");
  const file = join(stage2, "owner");
  const discard = () => {
    if (stat(file)) fs5.unlinkSync(file);
    fs5.rmdirSync(stage2);
  };
  fs5.mkdirSync(stage2, { mode: 448 });
  try {
    fs5.writeFileSync(file, bytes, { flag: "wx", mode: 384, flush: true });
    fs5.renameSync(stage2, path12);
  } catch (error) {
    discard();
    if (stat(path12)) throw Error("PROJECT_BUSY");
    throw error;
  }
  return () => {
    check(stat(path12)?.isDirectory() && readPrivate(join(path12, "owner"))?.equals(bytes), "RECOVERY_REQUIRED");
    fs5.renameSync(path12, stage2);
    discard();
  };
}
function locked(paths, run) {
  const dir = directory(true), taken = [];
  try {
    for (const key of [...new Set(paths)].sort()) {
      check(keyPattern.test(key));
      taken.push(takeLock(dir, key));
    }
    return run();
  } finally {
    let failure;
    for (const release of taken.reverse()) try {
      release();
    } catch (e) {
      failure = e;
    }
    if (failure) throw failure;
  }
}
function withProjectLock(root, run) {
  const primary = projectRoot(root);
  return locked([hash3(primary)], () => {
    check(projectRoot(root) === primary, "PROJECT_BINDING_CHANGED");
    return run();
  });
}
function publish(path12, bytes) {
  const tmp = join(dirname(path12), randomUUID() + ".tmp");
  const fd = fs5.openSync(tmp, "wx", 384);
  try {
    try {
      fs5.writeFileSync(fd, bytes);
      fs5.fsyncSync(fd);
    } finally {
      fs5.closeSync(fd);
    }
    fs5.renameSync(tmp, path12);
  } finally {
    fs5.rmSync(tmp, { force: true });
  }
}
function bytesFor(doc) {
  const bytes = Buffer.from(JSON.stringify(doc));
  parseRoutingJson(bytes);
  return bytes;
}
function readProjectRecord(doc, kind) {
  check(["grants", "archive"].includes(kind));
  const dir = directory();
  const bytes = dir && readPrivate(join(dir, hash3(doc.root) + "." + kind));
  return bytes ? parseRoutingJson(bytes) : void 0;
}
function writeProjectRecord(doc, kind, value) {
  check(["grants", "archive"].includes(kind));
  const current = readProject(doc.root);
  check(doc.binding === current.binding && doc.revision === current.revision, "CONFLICT");
  publish(join(directory(true), hash3(doc.root) + "." + kind), bytesFor(value));
}
function writeProject(path12, doc) {
  const root = projectRoot(path12);
  check(root === doc.root && id2(stat(root)) === doc.physical, "PROJECT_BINDING_CHANGED");
  const dir = directory(true), key = hash3(root), file = join(dir, key + ".json");
  const previous = readProject(path12);
  check(doc.revision === previous.revision + 1 && doc.binding === previous.binding, "CONFLICT");
  const bytes = bytesFor(previous.revision || readProjectRecord(previous, "grants")?.binding === doc.binding ? doc : { ...doc, binding: randomUUID() });
  if (previous.revision) publish(file + ".bak", bytesFor(previous));
  else publish(reference(dir, doc.physical), Buffer.from(key));
  publish(file, bytes);
}
function retire(file, receipt3) {
  const doc = read(file);
  check(doc, "CONFLICT");
  if (!receipt3) return fs5.renameSync(file, file + ".bak");
  publish(file + ".bak", bytesFor({ ...doc, withdrawal: receipt3 }));
  fs5.unlinkSync(file);
}
function detachProject(path12, receipt3) {
  const doc = readProject(path12);
  if (doc.revision) retire(join(directory(), hash3(doc.root) + ".json"), receipt3 && { ...receipt3, physical: doc.physical });
}
function moveDocument(doc, root, binding, receipt3) {
  return { ...doc, root, binding, revision: doc.revision + 1, receipts: receipt3 ? [receipt3] : [] };
}
function rebindProject(path12, ticket, receipt3, revalidate) {
  const old = locate(path12, true);
  check(old.changed && old.digest === ticket, "CONFLICT");
  return locked([old.key, hash3(old.previous)], () => {
    const { doc, key, root, physical, digest: digest3, pending } = locate(path12, true);
    check(ticket === digest3, "CONFLICT");
    if (pending) check(pending.receipt?.id === receipt3?.id && pending.receipt?.writer === receipt3?.writer && pending.receipt?.proof === receipt3?.proof, "CONFLICT");
    const dir = directory(), source = hash3(doc.root), from = join(dir, source + ".json"), to = join(dir, key + ".json");
    revalidate?.();
    if (doc.physical !== physical) return retire(from, receipt3 && { ...receipt3, physical });
    const marker = pending?.marker ?? join(dir, source + "." + key + ".move");
    if (!stat(to)) {
      const bytes = bytesFor(moveDocument(doc, root, randomUUID(), receipt3));
      publish(marker, Buffer.from(JSON.stringify({ key, source, digest: hash3(bytes), receipt: receipt3 })));
      publish(to, bytes);
    } else {
      check(pending, "PROJECT_BINDING_CONFLICT");
    }
    check(locate(path12, true).digest === ticket, "CONFLICT");
    if (stat(from)) retire(from);
    publish(reference(dir, physical), Buffer.from(key));
    fs5.unlinkSync(marker);
  });
}
function diagnoseProjects() {
  const dir = directory();
  return keys(dir).flatMap((key) => {
    if (pendingMove(dir, key)) return [];
    const d = read(join(dir, key + ".json"));
    if (stat(d.root)) return [];
    const parent = stat(dirname(d.root));
    if (!parent?.isDirectory() || String(parent.dev) !== d.physical.split("-")[0]) return [];
    return [{ key, project: basename(d.root), revision: d.revision, digest: hash3(bytesFor(d)) }];
  });
}
function orphanFile(key) {
  check(typeof key === "string" && keyPattern.test(key), "INVALID_KEY");
  const dir = directory();
  check(dir, "CONFLICT");
  return join(dir, key + ".json");
}
function orphanPreview(key) {
  const file = orphanFile(key);
  const item = diagnoseProjects().find((d) => d.key === key);
  const doc = read(file);
  check(item && doc && item.digest === hash3(bytesFor(doc)), "CONFLICT");
  return { project: item.project, previewId: item.digest, previousPatch: doc.patch, nextPatch: {}, warnings: ["PROJECT_RESET"] };
}
function orphanReceipt(key) {
  const file = orphanFile(key);
  return !stat(file) ? read(file + ".bak")?.withdrawal : void 0;
}
function retireOrphan(key, ticket, receipt3) {
  return locked([key], () => {
    const item = diagnoseProjects().find((d) => d.key === key);
    check(item && item.digest === ticket, "CONFLICT");
    const file = orphanFile(key);
    const doc = read(file);
    check(doc && hash3(bytesFor(doc)) === ticket && !doc.receipts.some((r) => r.id === receipt3?.id), "CONFLICT");
    retire(file, receipt3);
  });
}
function openingStamp(path12) {
  const root = projectRoot(path12), dir = directory();
  const linked = root !== path12 || !!stat(join(root, ".git", "worktrees"));
  return { linked, stamp: dir ? readPrivate(join(dir, hash3(root) + ".generation"))?.toString() ?? null : null };
}
var hash3, check, stat, real, keyPattern, id2, worktrees, reference;
var init_project_store = __esm({
  "core/project-store.mjs"() {
    init_routing_schema();
    init_store();
    hash3 = (text6) => createHash2("sha256").update(text6).digest("hex");
    check = (ok, code = "CONFIG_UNSAFE") => {
      if (!ok) throw Error(code);
    };
    stat = (path12) => fs5.lstatSync(path12, { bigint: true, throwIfNoEntry: false });
    real = (path12) => fs5.realpathSync.native(path12);
    keyPattern = /^[a-f0-9]{64}$/;
    id2 = (s) => {
      check(s?.isDirectory() && s.ino > 0n, "PROJECT_IDENTITY_UNKNOWN");
      return s.dev + "-" + s.ino;
    };
    worktrees = (git2) => git2("worktree", "list", "--porcelain", "-z").split("\0").filter((v) => v.startsWith("worktree ")).map((v) => v.slice(9));
    reference = (dir, physical) => join(dir, hash3(physical) + ".ref");
  }
});

// core/references.mjs
import fs6 from "node:fs";
import path5 from "node:path";
function requireValid2(condition, code = invalid) {
  if (!condition) throw new ReferenceErrorCode(code);
}
function sourcePath(file) {
  requireValid2(typeof file === "string" && file.length > 0);
  for (const name of file.split("/")) {
    requireValid2(isPortableRunId(name) && name.isWellFormed() && !privateNames.has(name.toLowerCase()) && !/(?:^|\.)(?:env|envrc|credentials?|secrets?)(?:[._-]|$)/i.test(name) && !/\.(?:pem|key|p12|pfx|jks|kdbx)$/i.test(name), denied);
  }
}
function inspect(operation) {
  try {
    return operation();
  } catch (error) {
    if (error instanceof ReferenceErrorCode) throw error;
    throw Error(error.code === "ENOENT" || error.code === "ESTALE" ? stale : denied);
  }
}
function rootPath2(root) {
  requireValid2(typeof root === "string" && root.trim() && root.isWellFormed() && !root.includes("\0"));
  const absolute = path5.resolve(root);
  requireValid2(!/^[\\/]{2}/.test(root) && !/^[\\/]{2}/.test(absolute), denied);
  return absolute;
}
function directory2(name) {
  const entry2 = fs6.lstatSync(name, stats);
  requireValid2(entry2.isDirectory() && !entry2.isSymbolicLink(), denied);
  return entry2;
}
function physicalRoot(absolute) {
  const before = directory2(absolute);
  const canonical3 = fs6.realpathSync(absolute);
  requireValid2(canonical3 === absolute, denied);
  requireValid2(same4(before, directory2(absolute)), stale);
  return { root: canonical3, rootId: identity3(before) };
}
function projectId(root) {
  return inspect(() => digest2(physicalRoot(rootPath2(root))));
}
function snapshot(root, file) {
  const project = digest2(physicalRoot(root));
  const found = scopedFile(root, file);
  requireValid2(found?.stat, stale);
  const parents = [];
  let parent = root;
  for (const name of file.split("/").slice(0, -1)) {
    parent = path5.join(parent, name);
    parents.push(directory2(parent));
  }
  return { ...found, project, parents };
}
function checkFile(expected2, current) {
  requireValid2(current.isFile() && current.nlink === 1n && same4(expected2, current) && current.size === expected2.size && current.ctimeNs === expected2.ctimeNs && current.mtimeNs === expected2.mtimeNs, stale);
}
function confirm(root, file, before) {
  const current = snapshot(root, file);
  requireValid2(current.project === before.project && before.parents.every((entry2, i) => same4(entry2, current.parents[i])), stale);
  checkFile(before.stat, current.stat);
}
function capture(root, file, before) {
  const { O_RDONLY, O_NOFOLLOW, O_NONBLOCK } = fs6.constants;
  try {
    const fd = fs6.openSync(before.absolute, O_RDONLY | (O_NOFOLLOW ?? 0) | (O_NONBLOCK ?? 0));
    try {
      checkFile(before.stat, fs6.fstatSync(fd, stats));
      confirm(root, file, before);
      const bytes = Buffer.alloc(Number(before.stat.size));
      for (let offset = 0; offset < bytes.length; ) {
        const count = fs6.readSync(fd, bytes, offset, bytes.length - offset, offset);
        requireValid2(count > 0, stale);
        offset += count;
      }
      checkFile(before.stat, fs6.fstatSync(fd, stats));
      confirm(root, file, before);
      return bytes;
    } finally {
      fs6.closeSync(fd);
    }
  } catch (error) {
    throw Error(["EACCES", "EPERM"].includes(error.code) ? denied : stale);
  }
}
function validText(text6) {
  return typeof text6 === "string" && text6.isWellFormed() && !/^\uFEFF|[\x00-\x08\x0e-\x1f\x7f]/.test(text6);
}
function readSourceFile(root, file, allowedPaths, maxBytes4 = maxSource) {
  requireValid2(Array.isArray(allowedPaths) && allowedPaths.every((name) => typeof name === "string") && new Set(allowedPaths).size === allowedPaths.length);
  requireValid2(allowedPaths.includes(file), denied);
  sourcePath(file);
  requireValid2(Number.isSafeInteger(maxBytes4) && maxBytes4 >= 0);
  const absolute = rootPath2(root);
  const before = inspect(() => snapshot(absolute, file));
  requireValid2(before.stat.size <= BigInt(Math.min(maxSource, maxBytes4)), limit);
  const bytes = capture(absolute, file, before);
  let text6;
  try {
    text6 = decoder2.decode(bytes);
  } catch {
    throw Error(invalid);
  }
  requireValid2(validText(text6));
  const source = Object.freeze({
    project: before.project,
    path: file,
    sha256: sha(bytes),
    identity: digest2(identity3(before.stat)),
    size: bytes.length,
    text: text6
  });
  offsets.set(source, [0]);
  return source;
}
function shape(value, keys4, optional3) {
  requireValid2(value && typeof value === "object" && [Object.prototype, null].includes(Object.getPrototypeOf(value)) && keys4.every((key) => Object.hasOwn(value, key)));
  for (const key of Reflect.ownKeys(value)) {
    const field = Object.getOwnPropertyDescriptor(value, key);
    requireValid2((keys4.includes(key) || key === optional3) && field.enumerable && Object.hasOwn(field, "value"));
  }
}
function short(value) {
  return validText(value) && value.trim() && Buffer.byteLength(value) <= 256;
}
function validateLocation(value) {
  const { startLine, endLine, kind, subject } = value;
  requireValid2(Number.isSafeInteger(startLine) && startLine > 0 && Number.isSafeInteger(endLine) && endLine >= startLine && kinds.has(kind) && short(subject) && (!Object.hasOwn(value, "anchor") || short(value.anchor)));
}
function checkSource(source) {
  if (offsets.has(source)) return;
  shape(source, ["project", "path", "sha256", "identity", "size", "text"]);
  sourcePath(source.path);
  requireValid2(hash4(source.project) && hash4(source.sha256) && hash4(source.identity) && Number.isSafeInteger(source.size) && source.size >= 0 && validText(source.text));
  requireValid2(source.size <= maxSource, limit);
  requireValid2(Buffer.byteLength(source.text) === source.size && sha(source.text) === source.sha256, stale);
}
function excerpt(source, location) {
  const { startLine, endLine } = location;
  const { text: text6 } = source;
  const starts = offsets.get(source) ?? [0];
  const breaks = /\r\n?|\n/g;
  breaks.lastIndex = starts.at(-1);
  while (starts.length <= endLine && breaks.exec(text6)) starts.push(breaks.lastIndex);
  requireValid2(starts.length >= endLine && starts[endLine - 1] < text6.length, stale);
  const value = text6.slice(starts[startLine - 1], starts[endLine] ?? text6.length).replace(/(?:\r\n?|\n)$/, "");
  requireValid2(!Object.hasOwn(location, "anchor") || value.includes(location.anchor), stale);
  return value;
}
function makeReference(source, location) {
  shape(location, locationKeys, "anchor");
  validateLocation(location);
  checkSource(source);
  excerpt(source, location);
  const { project, path: path12, sha256: sha2563 } = source;
  return { version: 1, project, path: path12, sha256: sha2563, ...location };
}
function verifyReference(source, ref) {
  shape(ref, refKeys, "anchor");
  requireValid2(ref.version === 1 && hash4(ref.project) && hash4(ref.sha256));
  sourcePath(ref.path);
  validateLocation(ref);
  checkSource(source);
  requireValid2(source.project === ref.project && source.path === ref.path && source.sha256 === ref.sha256, stale);
  return excerpt(source, ref);
}
var maxSource, kinds, privateNames, invalid, denied, stale, limit, stats, decoder2, hash4, identity3, same4, ReferenceErrorCode, offsets, locationKeys, refKeys;
var init_references = __esm({
  "core/references.mjs"() {
    init_factory_config();
    init_store();
    maxSource = 1048576;
    kinds = /* @__PURE__ */ new Set([
      "module",
      "contract",
      "test",
      "architecture",
      "decision",
      "rule",
      "incident",
      "retrospective"
    ]);
    privateNames = /* @__PURE__ */ new Set([
      ".factory",
      ".omp",
      "node_modules",
      ".aws",
      ".ssh",
      ".gnupg",
      ".azure",
      ".kube",
      ".docker",
      ".config",
      ".envrc",
      ".npmrc",
      ".netrc",
      "_netrc",
      ".pypirc",
      ".git-credentials",
      ".gitconfig",
      ".codex",
      ".paseo",
      ".yarnrc",
      ".yarnrc.yml",
      "id_rsa",
      "id_dsa",
      "id_ed25519",
      "id_ecdsa"
    ]);
    invalid = "REFERENCE_INVALID";
    denied = "REFERENCE_DENIED";
    stale = "REFERENCE_STALE";
    limit = "REFERENCE_LIMIT";
    stats = { bigint: true };
    decoder2 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
    hash4 = (value) => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
    identity3 = (stat2) => [String(stat2.dev), String(stat2.ino)];
    same4 = (a, b) => a.dev === b.dev && a.ino === b.ino;
    ReferenceErrorCode = class extends Error {
    };
    offsets = /* @__PURE__ */ new WeakMap();
    locationKeys = ["startLine", "endLine", "kind", "subject"];
    refKeys = ["version", "project", "path", "sha256", ...locationKeys];
  }
});

// core/impact.mjs
import fs7 from "node:fs";
import path6 from "node:path";
function check2(ok, code = invalid2) {
  if (!ok) throw Error(code);
}
function fields2(value, required, optional3 = []) {
  check2(value && typeof value === "object" && [Object.prototype, null].includes(Object.getPrototypeOf(value)));
  for (const name of required) check2(Object.hasOwn(value, name));
  for (const key of Reflect.ownKeys(value)) {
    const d = Object.getOwnPropertyDescriptor(value, key);
    check2((required.includes(key) || optional3.includes(key)) && d.enumerable && d.value !== void 0 && d.value !== null);
  }
}
function list2(values, predicate, code = invalid2) {
  check2(Array.isArray(values), code);
  check2(values.length <= maxItems, limit2);
  check2(new Set(values).size === values.length, code);
  for (const value of values) check2(predicate(value), code);
}
function portable(file) {
  return text4(file) && !/[\\:\x00-\x1f]/.test(file) && file.split("/").every((name) => isPortableRunId(name) && ![".", ".."].includes(name) && !/^(?:\.git|\.factory|\.omp|node_modules|\.aws|\.ssh|\.gnupg|\.azure|\.kube|\.docker|\.config|\.codex|\.paseo|\.npmrc|\.netrc|_netrc|\.pypirc|\.git-credentials|\.gitconfig|\.yarnrc(?:\.yml)?|id_(?:rsa|dsa|ed25519|ecdsa))$/i.test(name) && !/(?:^|\.)(?:env|envrc|credentials?|secrets?)(?:[._-]|$)|\.(?:pem|key|p12|pfx|jks|kdbx)$/i.test(name));
}
function validate(request) {
  const arrays = ["esm", "contracts", "manual", "tests", "writes", "changes", "coverage"];
  fields2(request, ["version", "goal", "seeds", "scope"], [...arrays, "capacity"]);
  const r = { capacity: 1, ...Object.fromEntries(arrays.map((key) => [key, []])), ...request };
  check2(r.version === 1 && text4(r.goal) && positive2(r.capacity));
  fields2(r.scope, ["files", "directories"]);
  list2(r.scope.files, portable);
  list2(r.scope.directories, (p) => p === "." || portable(p));
  check2(r.scope.files.length + r.scope.directories.length > 0);
  list2(r.seeds, (s) => {
    fields2(s, [], ["path", "symbol", "contract"]);
    return Object.keys(s).length === 1 && (s.path ? portable(s.path) : s.contract ? identifier2(s.contract) : text4(s.symbol) && /^[$_\p{ID_Start}][$\p{ID_Continue}]*$/u.test(s.symbol));
  });
  check2(r.seeds.length > 0 && new Set(r.seeds.map((s) => JSON.stringify(s))).size === r.seeds.length);
  list2(r.esm, (p) => portable(p) && p.endsWith(".js"));
  list2(r.writes, portable);
  list2(r.contracts, (c) => {
    fields2(c, ["id", "provider", "consumers", "ref"]);
    list2(c.consumers, portable);
    return identifier2(c.id) && portable(c.provider);
  });
  list2(r.contracts.map((c) => c.id), identifier2);
  list2(r.manual, (m) => {
    fields2(m, ["provider", "consumer"], ["ref"]);
    return portable(m.provider) && portable(m.consumer);
  });
  list2(r.manual.map((m) => JSON.stringify([m.consumer, m.provider])), text4);
  list2(r.tests, (t) => {
    fields2(t, ["component", "path", "expected"], ["ref"]);
    return portable(t.component) && portable(t.path) && text4(t.expected) && (t.ref === void 0 || t.ref.path === t.path && t.ref.kind === "test");
  });
  list2(r.tests.map((t) => JSON.stringify([t.component, t.path])), text4);
  list2(r.coverage, (c) => {
    fields2(c, ["component"], ["slice", "test", "ref", "question"]);
    return portable(c.component) && (c.slice === void 0 || identifier2(c.slice)) && (c.test === void 0 || portable(c.test)) && (c.question === void 0 || text4(c.question)) && (c.slice || c.test || c.ref && c.question);
  });
  list2(r.changes, (c) => {
    fields2(c, ["id", "component", "criteria", "sources", "tests", "reads", "resources", "dependsOn"]);
    list2(c.criteria, positive2, graphError);
    for (const key of ["sources", "tests", "reads"]) list2(c[key], portable, graphError);
    for (const key of ["resources", "dependsOn"]) list2(c[key], identifier2, graphError);
    return portable(c.component) && identifier2(c.id) && c.criteria.length && c.sources.length && c.tests.length;
  }, graphError);
  list2(r.changes.map((c) => c.id), identifier2, graphError);
  return r;
}
function directoryKey(root, relative2) {
  let current = root;
  const ids2 = [];
  for (const part of relative2 === "." ? ["."] : [".", ...relative2.split("/")]) {
    current = path6.join(current, part);
    const st = fs7.lstatSync(current, { bigint: true });
    check2(st.isDirectory() && !st.isSymbolicLink() && fs7.realpathSync(current) === current, denied2);
    if (part !== ".") check2(path6.basename(fs7.realpathSync.native(current)) === part, denied2);
    ids2.push(String(st.dev), String(st.ino));
  }
  return ids2.join("/");
}
function selection(root, scope3, project) {
  const names = new Set(scope3.files);
  const absolute = path6.resolve(root);
  for (const dir of scope3.directories) {
    check2(projectId(root) === project, stale2);
    const key = directoryKey(absolute, dir);
    const handle = fs7.opendirSync(path6.join(absolute, dir));
    try {
      check2(directoryKey(absolute, dir) === key, stale2);
      for (let entry2; entry2 = handle.readSync(); ) {
        if (!/\.m?js$/.test(entry2.name) || entry2.isDirectory()) continue;
        check2(entry2.isFile() && portable(entry2.name), denied2);
        names.add(dir === "." ? entry2.name : dir + "/" + entry2.name);
        check2(names.size <= maxItems, limit2);
      }
    } finally {
      handle.closeSync();
    }
    check2(directoryKey(absolute, dir) === key, stale2);
  }
  return [...names].sort();
}
function capture2(root, scope3, project) {
  const sources = /* @__PURE__ */ new Map();
  let remaining = 16 * maxBytes2;
  for (const file of selection(root, scope3, project)) {
    const source = readSourceFile(root, file, [file], remaining);
    check2(source.project === project, stale2);
    sources.set(file, source);
    remaining -= source.size;
  }
  return sources;
}
function canonical2(value) {
  if (Array.isArray(value)) return value.map(canonical2);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical2(value[key])]));
}
function ordered(values) {
  return values.map((value) => [JSON.stringify(canonical2(value)), value]).sort(([a], [b]) => compare(a, b)).map(([, value]) => value);
}
function parseDeclaration(raw, keys4) {
  const separators = raw.replace(/"(?:[^"\\]|\\.)*"/g, "").match(/:/g);
  check2(separators?.length === keys4.length);
  const parsed = JSON.parse(raw);
  fields2(parsed, keys4);
  return parsed;
}
function declaration(raw, expected2) {
  const parsed = parseDeclaration(raw, Object.keys(expected2));
  for (const key of Object.keys(expected2)) check2(JSON.stringify(parsed[key]) === JSON.stringify(expected2[key]));
}
function pendingDeclarations(edited, sources, gap) {
  const whole = /* @__PURE__ */ new Set();
  for (const { collection, ref } of edited) {
    let read2 = function(startLine, endLine) {
      try {
        const location = { startLine, endLine, kind: ref.kind, subject: ref.subject };
        const current = makeReference(source, location);
        const raw = verifyReference(source, current);
        const entry2 = parseDeclaration(raw, manual ? ["consumer", "provider"] : ["id", "provider", "consumers"]);
        check2((manual || identifier2(entry2.id)) && sources.has(entry2.provider));
        const consumers = manual ? [entry2.consumer] : entry2.consumers;
        list2(consumers, (c) => portable(c) && (sources.has(c) || identifier2(c)));
        return { consumers, current };
      } catch (error) {
        if (error.message === limit2) throw error;
        if (!(error instanceof SyntaxError) && ![invalid2, stale2, "REFERENCE_INVALID"].includes(error.message)) {
          throw error;
        }
      }
    };
    const source = sources.get(ref.path);
    if (!source?.size) continue;
    const manual = collection === "manual";
    const key = collection + ":" + ref.path;
    let found = read2(ref.startLine, ref.endLine);
    if (!found && !whole.has(key)) {
      whole.add(key);
      let lines = 0;
      for (const _ of source.text.matchAll(/\r\n?|\n/g)) lines++;
      if (!/[\r\n]$/.test(source.text)) lines++;
      if (ref.startLine !== 1 || ref.endLine !== lines) found = read2(1, lines);
    }
    if (!found) continue;
    const reason = manual ? "Consumidor indicado por v\xEDnculo manual alterado." : "Consumidor indicado por contrato alterado.";
    for (const component of found.consumers) {
      gap(component, reason, "Conferir a declara\xE7\xE3o atual e confirmar o v\xEDnculo.", found.current, true);
    }
  }
}
function evidence(r, sources, edge, gap) {
  function excerpt2(ref) {
    check2(ref && portable(ref.path));
    const source = sources.get(ref.path);
    check2(source, denied2);
    return verifyReference(source, ref);
  }
  for (const { id: id3, provider, consumers, ref } of r.contracts) {
    check2(sources.has(provider) && ref.kind === "contract");
    declaration(excerpt2(ref), { id: id3, provider, consumers });
    for (const consumer of consumers) {
      check2(sources.has(consumer) || identifier2(consumer));
      edge({ consumer, provider, relation: "contract", ref });
    }
  }
  for (const { consumer, provider, ref } of r.manual) {
    check2(sources.has(provider) && (sources.has(consumer) || identifier2(consumer)));
    if (ref === void 0) {
      gap(consumer, "V\xEDnculo sem prova", "Confirmar a declara\xE7\xE3o com refer\xEAncia local.");
      continue;
    }
    declaration(excerpt2(ref), { consumer, provider });
    edge({ consumer, provider, relation: "manual", ref });
  }
  for (const item of [...r.tests, ...r.coverage]) {
    if (Object.hasOwn(item, "ref")) excerpt2(item.ref);
  }
}
function* tokens(source) {
  const src = source.text;
  const name = /[$_\p{ID_Start}][$\u200c\u200d\p{ID_Continue}]*/uy;
  const decimal = /(?:\d(?:_?\d)*(?:\.(?:\d(?:_?\d)*)?)?|\.\d(?:_?\d)*)(?:[eE][+-]?\d(?:_?\d)*)?/y;
  let at = 0, line = 1, lastLine = 1, lineBreak = false, prior;
  function take() {
    lastLine = line;
    const c = src[at++];
    if (c === "\r" && src[at] === "\n") at++;
    if (c === "\r" || c === "\n") line++;
    if (c === "\r" || c === "\n" || c === "\u2028" || c === "\u2029") lineBreak = true;
    return c;
  }
  function quoted(delimiter) {
    let bracket = false;
    while (at < src.length) {
      const c = take();
      if (c === "\\") {
        if (delimiter === "/" && /[\r\n\u2028\u2029]/.test(src[at])) throw uncertain;
        take();
      } else if (/[\r\n\u2028\u2029]/.test(c)) throw uncertain;
      else if (c === delimiter && !bracket) return;
      else if (delimiter === "/") {
        if (c === "[") bracket = true;
        if (c === "]") bracket = false;
      }
    }
    throw uncertain;
  }
  function* scan(depth) {
    let previous = "", braces = 0, nesting = 0;
    const forHeaders = /* @__PURE__ */ new Set();
    while (at < src.length) {
      const start = at, row = line;
      let value = take();
      if (/\s/.test(value)) continue;
      if (value === "/" && src[at] === "/" || start === 0 && src.startsWith("#!")) {
        while (at < src.length && !/[\r\n\u2028\u2029]/.test(src[at])) at++;
        continue;
      }
      if (value === "/" && src[at] === "*") {
        at++;
        while (at < src.length && !src.startsWith("*/", at)) take();
        if (at >= src.length) throw uncertain;
        at += 2;
        continue;
      }
      if (value === '"' || value === "'") {
        quoted(value);
        yield { value: "#string", raw: src.slice(start + 1, at - 1), row, end: line };
        previous = "#string";
        continue;
      }
      if (value === "`") {
        yield { value: "{", row, template: true };
        for (; ; ) {
          if (at >= src.length || depth >= 32) throw uncertain;
          const c = take();
          if (c === "`") break;
          if (c === "\\") take();
          else if (c === "$" && src[at] === "{") {
            at++;
            yield* scan(depth + 1);
          }
        }
        yield { value: "}", row: line };
        previous = "#template";
        continue;
      }
      if (value === "/" && (previous === "#ambiguousUpdate" || lineBreak && prior?.declarator === "uncertain")) throw uncertain;
      if (value === "/" && (literalPrefix.has(previous) || lineBreak && (statementEnd.has(previous) || prior?.specifier || prior?.declarator))) {
        quoted("/");
        while (/[A-Za-z]/.test(src[at] ?? "")) at++;
        value = "#regex";
      } else if (value === "/" && [")", "}"].includes(previous) || value === "\\") {
        throw uncertain;
      } else if (value === "{") braces++;
      else if (value === "}") {
        if (depth && !braces) return;
        braces--;
      } else if (value === "#") {
        name.lastIndex = at;
        if (!name.test(src)) throw uncertain;
        at = name.lastIndex;
        value = "#private";
      } else {
        name.lastIndex = decimal.lastIndex = start;
        const match = name.exec(src);
        if (match) {
          value = match[0];
          at = name.lastIndex;
        } else if (value === "." && src.startsWith("..", at)) {
          value = "...";
          at += 2;
        } else if (decimal.test(src)) {
          value = "#number";
          at = decimal.lastIndex;
        } else if ((value === "+" || value === "-") && src[at] === value) value += take();
      }
      if (value === "++" || value === "--") {
        if (!lineBreak && previous === ")") value = "#ambiguousUpdate";
        else if (lineBreak || literalPrefix.has(previous) || !(word.test(previous) || ["]", "#property", "#private"].includes(previous)))
          value = "#prefixUpdate";
      }
      yield { value, row };
      if (previous === "." && word.test(value)) {
        previous = "#property";
        continue;
      }
      if ((previous === "break" || previous === "continue") && !prior.breakBefore && word.test(value)) {
        previous = "#label";
        continue;
      }
      if (previous === "for" && value === "await") continue;
      if (value === "(" || value === "[" || value === "{") {
        nesting++;
        if (value === "(" && previous === "for") forHeaders.add(nesting);
      } else if (value === ")" || value === "]" || value === "}") forHeaders.delete(nesting--);
      else if (value === ";" || value === "=" || value === "in") forHeaders.delete(nesting);
      else if (value === "of" && !literalPrefix.has(previous) && !["const", "let", "var"].includes(previous) && forHeaders.delete(nesting)) value = "#forOf";
      previous = value;
    }
    if (depth) throw uncertain;
  }
  try {
    for (const token of scan(0)) {
      token.breakBefore = lineBreak;
      lineBreak = false;
      prior = token;
      yield token;
    }
  } catch (err) {
    if (err !== uncertain) throw err;
    yield { value: "#uncertain", row: Math.min(line, lastLine) };
  }
}
function moduleEdges(source, modules, symbols, edge, gap) {
  const consumer = source.path;
  const stream = tokens(source);
  let current = stream.next().value;
  const next = () => {
    const token = current;
    current = stream.next().value;
    return token;
  };
  const accept = (value) => current?.value === value && next();
  const binding = () => {
    if (!current || !word.test(current.value)) throw uncertain;
    return next().value;
  };
  const ref = (startLine, endLine, subject) => makeReference(source, { startLine, endLine, kind: "module", subject });
  const pending = (row, reason) => gap(
    consumer,
    reason,
    "Confirmar o destino no recorte ou fornecer v\xEDnculo manual verific\xE1vel.",
    ref(row, row, "ESM")
  );
  function dependency(token) {
    const exporting = token.value === "export";
    const names = [];
    function add(imported, local) {
      check2(names.length < maxItems && Buffer.byteLength(imported) + Buffer.byteLength(local) <= 512, limit2);
      names.push({ imported, local });
    }
    const sideEffect = !exporting && current?.value === "#string";
    if (!sideEffect) {
      let named = true;
      if (!exporting && current && word.test(current.value)) {
        add("default", binding());
        named = !!accept(",");
      }
      if (named) {
        if (accept("*")) {
          if (accept("as")) add("*", binding());
          else if (!exporting) throw uncertain;
        } else if (accept("{")) {
          while (!accept("}")) {
            const imported = binding();
            add(imported, accept("as") ? binding() : imported);
            if (!accept(",")) {
              if (!accept("}")) throw uncertain;
              break;
            }
          }
          if (exporting && current?.value !== "from") return;
        } else throw uncertain;
      }
      if (!accept("from")) throw uncertain;
    }
    if (current?.value !== "#string") throw uncertain;
    current.specifier = true;
    const spec = next();
    const file = spec.raw;
    const literal = /^\.\.?\//.test(file) && !/[\\%?#\x00-\x1f]/.test(file) && /\.m?js$/.test(file);
    const provider = literal && path6.posix.join(path6.posix.dirname(consumer), file);
    if (!modules.has(provider)) {
      pending(token.row, "Destino n\xE3o resolvido no conjunto ESM");
      return;
    }
    const relation = exporting ? "reexport" : sideEffect ? "side-effect" : "import";
    const item = { consumer, provider, relation, ref: ref(token.row, spec.end, relation) };
    if (names.length) item.symbol = names.length === 1 ? names[0] : names;
    edge(item);
  }
  const stack = [];
  const close = /* @__PURE__ */ new Map([["(", ")"], ["[", "]"], ["{", "}"]]);
  const declarations = /* @__PURE__ */ new Map();
  let previous, patternDepth, asyncPosition;
  while (current) {
    const token = next();
    const { value, row } = token;
    if (value === "#uncertain") {
      pending(row, "Contexto l\xE9xico incerto");
      return;
    }
    const depth = stack.length;
    if (patternDepth !== void 0 && depth > patternDepth) symbols.delete(value);
    if (token.declarator) {
      const nextValue = current?.value;
      const bare = !current || current.breakBefore || nextValue === ";" || nextValue === ",";
      if (!depth && token.declarator === "binding" && (nextValue === "=" || bare && declarations.get(depth) !== "const"))
        symbols.get(value)?.add(consumer);
      if (nextValue !== "=" && nextValue !== ",") declarations.delete(depth);
    }
    if (value === ";" || !depth && previous !== "." && value === "export") declarations.delete(depth);
    if (previous === "#arrowEnd" && token.breakBefore && value !== "," && value !== ":")
      declarations.delete(depth);
    if (token.breakBefore && ["++", "--", "#ambiguousUpdate"].includes(previous) && (value === "(" || value === "[")) declarations.delete(depth);
    if (token.breakBefore && declarations.has(depth) && (word.test(previous) || previous.startsWith("#") || [")", "]", "}", "++", "--"].includes(previous)) && (word.test(value) || value.startsWith("#") || ["{", "!", "~", "++", "--"].includes(value)))
      declarations.set(depth, "uncertain");
    const pattern = current?.value === "{" || current?.value === "[";
    const declaration2 = depth ? (value === "var" || value === "let") && (pattern || word.test(current?.value ?? "")) : ["const", "let", "var"].includes(value);
    if (value === "import" && previous !== "." && current?.value === "(") {
      pending(row, "Importa\xE7\xE3o din\xE2mica");
    } else if (value === "require" && current?.value === "(") {
      pending(row, "Carregamento CommonJS");
    } else if (previous !== "." && (declaration2 || value === "," && declarations.has(depth))) {
      if (declaration2) declarations.set(depth, value);
      const kind = declarations.get(depth);
      if (word.test(current?.value ?? ""))
        current.declarator = kind === "uncertain" ? "uncertain" : "binding";
      if (!depth || kind !== "let") {
        if (pattern) patternDepth ??= depth;
        else if (depth || kind === "uncertain") symbols.delete(current?.value);
      }
    } else if (!depth && previous !== ".") {
      const operand = literalPrefix.has(previous);
      const start = !previous || [";", "}", "export", "default"].includes(previous) || token.breakBefore && !operand;
      const position = start ? "declaration" : operand ? "expression" : "uncertain";
      if (value === "async") asyncPosition = position;
      if (value === "import" && current?.value !== "." || value === "export" && ["*", "{"].includes(current?.value)) {
        declarations.delete(depth);
        try {
          dependency(token);
        } catch (err) {
          if (err !== uncertain) throw err;
          pending(row, "Declara\xE7\xE3o ESM incerta");
          return;
        }
      } else if (value === "class" || value === "function") {
        if (value === "function") accept("*");
        const asyncFunction = value === "function" && previous === "async" && !token.breakBefore;
        const context3 = asyncFunction ? asyncPosition : position;
        if (context3 === "declaration") symbols.get(current?.value)?.add(consumer);
        else if (context3 !== "expression") symbols.delete(current?.value);
      }
    }
    if (close.has(value)) {
      if (stack.length >= 512) {
        pending(row, "Aninhamento fora da cobertura");
        return;
      }
      const arrowBody = previous === "=>" && value === "{" && !token.template;
      stack.push(arrowBody ? "#arrowEnd" : close.get(value));
    } else if ([")", "]", "}"].includes(value)) {
      declarations.delete(depth);
      const end = stack.pop();
      if (end === "#arrowEnd" && value === "}") {
        previous = end;
        continue;
      }
      if (end !== value) {
        pending(row, "Delimitador inesperado");
        return;
      }
      if (stack.length === patternDepth) patternDepth = void 0;
    }
    if (previous === "." && word.test(value)) previous = "#property";
    else if (previous === "=" && value === ">") previous = "=>";
    else previous = declaration2 ? "" : value;
  }
  if (stack.length) pending(1, "Delimitador n\xE3o fechado");
  else return true;
}
function analyze(r, sources, edge, gap) {
  const modules = new Set(r.esm);
  for (const file of modules) check2(sources.has(file));
  for (const file of sources.keys()) if (file.endsWith(".mjs")) modules.add(file);
  const symbols = new Map(r.seeds.filter((s) => s.symbol).map((s) => [s.symbol, /* @__PURE__ */ new Set()]));
  evidence(r, sources, edge, gap);
  let complete = true;
  for (const [file, source] of sources) {
    if (modules.has(file)) {
      if (!moduleEdges(source, modules, symbols, edge, gap)) complete = false;
    } else if (!/\.(?:md|txt|json|jsonl)$/i.test(file)) {
      const location = source.size ? makeReference(source, {
        startLine: 1,
        endLine: 1,
        kind: "module",
        subject: "ESM"
      }) : void 0;
      gap(
        file,
        "Tecnologia fora da cobertura ESM",
        "Declarar ESM para .js quando aplic\xE1vel ou conferir v\xEDnculos manualmente.",
        location
      );
    }
  }
  const roots = /* @__PURE__ */ new Set();
  for (const seed of r.seeds) {
    let file = seed.path;
    if (seed.contract) file = r.contracts.find((c) => c.id === seed.contract)?.provider;
    if (seed.symbol) {
      const matches2 = symbols.get(seed.symbol);
      if (complete && matches2?.size === 1) file = matches2.values().next().value;
    }
    if (sources.has(file)) roots.add(file);
    else gap(
      seed.path ?? seed.contract ?? seed.symbol,
      "Semente ausente ou amb\xEDgua",
      "Indicar um provedor \xFAnico com origem no recorte autorizado."
    );
  }
  return roots;
}
function adjacency(edges) {
  const reverse = /* @__PURE__ */ new Map();
  for (const edge of edges) {
    if (!reverse.has(edge.provider)) reverse.set(edge.provider, []);
    reverse.get(edge.provider).push(edge);
  }
  for (const group of reverse.values()) {
    group.sort((a, b) => compare(a.consumer, b.consumer) || a.ref.startLine - b.ref.startLine);
  }
  return reverse;
}
function cycles(reverse) {
  const indices = /* @__PURE__ */ new Map(), low = /* @__PURE__ */ new Map(), pending = /* @__PURE__ */ new Set(), stack = [], groups = [];
  function visit(node) {
    indices.set(node, indices.size);
    low.set(node, indices.get(node));
    stack.push(node);
    pending.add(node);
    const adjacent = reverse.get(node) ?? [];
    for (const { consumer } of adjacent) {
      if (!indices.has(consumer)) {
        visit(consumer);
        low.set(node, Math.min(low.get(node), low.get(consumer)));
      } else if (pending.has(consumer)) low.set(node, Math.min(low.get(node), indices.get(consumer)));
    }
    if (low.get(node) !== indices.get(node)) return;
    const group = [];
    do {
      group.push(stack.pop());
      pending.delete(group.at(-1));
    } while (group.at(-1) !== node);
    if (group.length > 1 || adjacent.some((e) => e.consumer === node)) groups.push(group.sort());
  }
  for (const node of reverse.keys()) if (!indices.has(node)) visit(node);
  return groups.sort((a, b) => compare(a[0], b[0]));
}
function traverse(roots, reverse, r, append) {
  const visited = new Set(roots);
  const tests = /* @__PURE__ */ new Map();
  const changing = new Set(r.changes.map((c) => c.component));
  for (const test of r.tests) {
    if (!tests.has(test.component) || test.ref && !tests.get(test.component).ref) tests.set(test.component, test);
  }
  let level = [...roots].sort();
  for (let distance = 1; level.length; distance++) {
    const next = /* @__PURE__ */ new Map();
    for (const provider of level) {
      for (const e of reverse.get(provider) ?? []) {
        if (!visited.has(e.consumer) && !next.has(e.consumer)) next.set(e.consumer, e);
      }
    }
    level = [...next.keys()].sort();
    for (const component of level) {
      const { provider, ref, relation } = next.get(component);
      visited.add(component);
      append("impacts", {
        component,
        distance,
        relation,
        via: provider,
        ref,
        change: changing.has(component) ? "adapt" : "verify",
        risk: distance === 1 ? "Alto por depender diretamente do provedor." : "Indireto por depender de um consumidor afetado.",
        test: tests.get(component) ?? { expected: "Preservar o comportamento do consumidor ap\xF3s a mudan\xE7a." },
        certainty: "confirmed"
      });
    }
  }
  return visited;
}
function suggest(r, sources, affected, append) {
  const writers = /* @__PURE__ */ new Map(), tests = /* @__PURE__ */ new Set(), spellings = /* @__PURE__ */ new Map();
  const slices = /* @__PURE__ */ new Map(), withheld = /* @__PURE__ */ new Set();
  for (const { component, ...change2 } of r.changes) {
    const slice = { ...change2, dependsOn: [...change2.dependsOn] };
    slices.set(slice.id, slice);
    for (const file of slice.tests) {
      check2(!tests.has(file), graphError);
      tests.add(file);
    }
    for (const file of [...slice.sources, ...slice.tests]) {
      const key = file.toLowerCase();
      check2(!spellings.has(key) || spellings.get(key) === file, graphError);
      spellings.set(key, file);
      if (!writers.has(file)) writers.set(file, []);
      writers.get(file).push(slice.id);
    }
  }
  for (const { id: id3, reads, sources: files } of r.changes) {
    const slice = slices.get(id3);
    for (const file of files) check2(!tests.has(file), graphError);
    for (const file of reads) {
      const writePath = spellings.get(file.toLowerCase());
      check2(!writePath || writePath === file, graphError);
      check2(sources.has(file) || writers.has(file));
      for (const writer of writers.get(file) ?? []) {
        if (writer !== id3 && !slice.dependsOn.includes(writer)) slice.dependsOn.push(writer);
      }
    }
  }
  const ancestors = /* @__PURE__ */ new Map(), visiting = /* @__PURE__ */ new Set();
  function dependencies(id3) {
    if (ancestors.has(id3)) return ancestors.get(id3);
    check2(slices.has(id3) && !visiting.has(id3), graphError);
    visiting.add(id3);
    const result = /* @__PURE__ */ new Set();
    for (const dep of slices.get(id3).dependsOn) {
      result.add(dep);
      for (const earlier of dependencies(dep)) result.add(earlier);
    }
    visiting.delete(id3);
    ancestors.set(id3, result);
    return result;
  }
  for (const id3 of slices.keys()) dependencies(id3);
  for (const owners of writers.values()) {
    for (const a of owners) for (const b of owners) {
      check2(a === b || ancestors.get(a).has(b) || ancestors.get(b).has(a), graphError);
    }
  }
  const allowed = new Set(r.writes);
  const testPaths = /* @__PURE__ */ new Map();
  for (const { component, path: path12 } of r.tests) {
    if (!testPaths.has(component)) testPaths.set(component, /* @__PURE__ */ new Set());
    testPaths.get(component).add(path12);
  }
  for (const c of r.changes) {
    check2(affected.has(c.component) && sources.has(c.component));
    for (const file of c.sources) {
      const anchored = !sources.has(file) && r.coverage.some((entry2) => entry2.component === file && entry2.slice === c.id && entry2.ref && entry2.question);
      check2(anchored || affected.has(file) && sources.has(file));
    }
    for (const file of c.tests) check2(testPaths.get(c.component)?.has(file));
    for (const file of [...c.sources, ...c.tests]) {
      if (allowed.has(file)) continue;
      withheld.add(c.id);
      for (const criterion of c.criteria) append("extensions", {
        path: file,
        criterion,
        reason: "Escrita necess\xE1ria \xE0 inten\xE7\xE3o fora do per\xEDmetro autorizado.",
        consequence: "Sem autoriza\xE7\xE3o, replanejar a mudan\xE7a e a prova deste crit\xE9rio."
      });
    }
  }
  const ready = [];
  for (const slice of slices.values()) {
    if (withheld.has(slice.id) || [...ancestors.get(slice.id)].some((id3) => withheld.has(id3))) continue;
    append("suggestions", slice);
    ready.push(slice);
  }
  for (const id3 of selectWave(ready, initialRows(ready), r.capacity).ids) append("firstWave", id3);
}
function emptyMap(project) {
  return {
    project,
    files: [],
    edges: [],
    impacts: [],
    gaps: [],
    cycles: [],
    suggestions: [],
    extensions: [],
    firstWave: [],
    partial: false,
    warnings: []
  };
}
function mapImpact(root, request) {
  return mapWithPendingDeclarations(root, request, []);
}
function mapWithPendingDeclarations(root, request, edited, inspectTest) {
  const project = projectId(root);
  const result = emptyMap(project);
  let remaining = maxBytes2 - Buffer.byteLength(JSON.stringify(result));
  function append(key, item) {
    check2(result[key].length < maxItems, limit2);
    remaining -= Buffer.byteLength(JSON.stringify(item)) + Number(result[key].length > 0);
    check2(remaining >= 0, limit2);
    result[key].push(item);
  }
  function gap(component, reason, action, ref, pendingDeclaration = false) {
    const item = { component, reason, action };
    if (ref) item.ref = ref;
    if (pendingDeclaration) item.pendingDeclaration = true;
    append("gaps", item);
    result.partial = true;
  }
  try {
    const r = validate(request);
    const sources = capture2(root, r.scope, project);
    for (const { path: path12, sha256: sha2563, identity: identity5 } of sources.values()) append("files", { path: path12, sha256: sha2563, identity: identity5 });
    const roots = analyze(r, sources, (e) => append("edges", e), gap);
    pendingDeclarations(edited, sources, gap);
    if (inspectTest) {
      for (const [file, source] of sources) {
        if (file.endsWith(".test.mjs")) inspectTest(file, tokens(source));
      }
    }
    result.edges = ordered(result.edges);
    result.gaps = ordered(result.gaps);
    const reverse = adjacency(result.edges);
    for (const group of cycles(reverse)) append("cycles", group);
    const affected = traverse(roots, reverse, r, append);
    suggest(r, sources, affected, append);
    check2(projectId(root) === project, stale2);
    return result;
  } catch (error) {
    if ([limit2, "REFERENCE_LIMIT"].includes(error.message)) {
      return { ...emptyMap(project), partial: true, warnings: [limit2], gaps: [{
        component: "scope",
        reason: "Limite de an\xE1lise atingido.",
        action: "Reduzir o recorte autorizado e repetir o levantamento."
      }] };
    }
    if ([invalid2, graphError, denied2, stale2, "REFERENCE_INVALID"].includes(error.message)) {
      throw Error(error.message);
    }
    if (error.code) throw Error(error.code === "ENOENT" ? stale2 : denied2);
    throw Error(invalid2);
  }
}
var maxBytes2, maxItems, invalid2, limit2, graphError, stale2, denied2, positive2, text4, identifier2, compare, word, literalPrefix, statementEnd, uncertain;
var init_impact = __esm({
  "core/impact.mjs"() {
    init_references();
    init_store();
    init_factory_scheduler();
    maxBytes2 = 1048576;
    maxItems = 512;
    invalid2 = "IMPACT_INVALID";
    limit2 = "IMPACT_LIMIT";
    graphError = "SLICE_GRAPH_INVALID";
    stale2 = "REFERENCE_STALE";
    denied2 = "REFERENCE_DENIED";
    positive2 = (n) => Number.isSafeInteger(n) && n > 0;
    text4 = (s) => typeof s === "string" && s.isWellFormed() && !!s.trim() && !s.includes("\0");
    identifier2 = (s) => text4(s) && /^[A-Za-z0-9][A-Za-z0-9._-]{0,100}$/.test(s) && !["constructor", "prototype", "__proto__"].includes(s);
    compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
    word = /^[$_\p{ID_Start}][$\u200c\u200d\p{ID_Continue}]*$/u;
    literalPrefix = /* @__PURE__ */ new Set([
      "",
      "(",
      "[",
      "{",
      ",",
      ";",
      ":",
      "=",
      "!",
      "?",
      "+",
      "-",
      "*",
      "/",
      "...",
      "%",
      "&",
      "|",
      "^",
      "~",
      "<",
      ">",
      "return",
      "throw",
      "yield",
      "await",
      "case",
      "void",
      "typeof",
      "delete",
      "in",
      "instanceof",
      "new",
      "extends",
      "=>",
      "#forOf",
      "#prefixUpdate",
      "default",
      "else",
      "do"
    ]);
    statementEnd = /* @__PURE__ */ new Set(["debugger", "break", "continue", "#label"]);
    uncertain = /* @__PURE__ */ Symbol("uncertain");
  }
});

// core/impact-coverage.mjs
function check3(condition, code = invalid3) {
  if (!condition) throw Error(code);
}
function decisionPairs(alignment) {
  check3(alignment.status === "READY" && !alignment.questions?.length && (alignment.decisions === void 0 || Array.isArray(alignment.decisions)));
  const answers = /* @__PURE__ */ new Map();
  for (const { question, answer } of alignment.decisions ?? []) {
    check3(text5(question) && text5(answer) && (!answers.has(question) || answers.get(question) === answer));
    answers.set(question, answer);
  }
  return [...answers.keys()].sort().map((question) => [question, answers.get(question)]);
}
function planSlices(plan) {
  if (Object.hasOwn(plan, "slices")) {
    check3(!Object.hasOwn(plan, "sources") && !Object.hasOwn(plan, "tests"));
    check3(Array.isArray(plan.slices) && plan.slices.length);
    return plan.slices;
  }
  return [{
    id: "slice",
    criteria: plan.demand.criteria.map((_, i) => i + 1),
    sources: plan.sources,
    tests: plan.tests
  }];
}
function destinations(plan, request, map2, pairs) {
  const slices = planSlices(plan);
  const writes = new Set(request.writes);
  const criteria = /* @__PURE__ */ new Set();
  const tests = /* @__PURE__ */ new Set();
  const owners = /* @__PURE__ */ new Map();
  for (const slice of slices) {
    check3(text5(slice.id) && slice.id !== "global" && !owners.has(slice.id));
    owners.set(slice.id, slice);
    check3(unique(slice.criteria) && slice.criteria.length);
    for (const index of slice.criteria) {
      check3(positive3(index) && index <= plan.demand.criteria.length);
      criteria.add(index);
    }
    for (const paths of [slice.sources, slice.tests]) {
      check3(unique(paths) && paths.length && paths.every((path12) => writes.has(path12)));
    }
    for (const path12 of slice.tests) {
      check3(path12.endsWith(".test.mjs") && !tests.has(path12));
      tests.add(path12);
    }
  }
  check3(criteria.size === plan.demand.criteria.length && slices.every((slice) => slice.sources.every((path12) => !tests.has(path12))));
  const answers = new Map(pairs);
  const coverage = byComponent(request.coverage ?? []);
  check3(coverage.size === (request.coverage?.length ?? 0));
  for (const [component, entry2] of coverage) {
    const known = (request.tests ?? []).filter((t) => t.component === component);
    if (entry2.slice) {
      const slice = owners.get(entry2.slice);
      check3(slice && (slice.sources.includes(component) || known.some((t) => slice.tests.includes(t.path) && (!entry2.test || entry2.test === t.path))));
    }
    if (entry2.test) {
      check3(known.some((t) => t.path === entry2.test && (t.ref || tests.has(t.path))));
    }
    if (entry2.ref || entry2.question) {
      check3(answers.has(entry2.question) && entry2.ref);
    }
  }
  for (const { component } of map2.impacts) check3(coverage.has(component));
  for (const { component, ref } of map2.gaps) {
    const acceptance = coverage.get(component);
    check3(ref && acceptance?.ref && acceptance.question && (acceptance.ref.kind === "decision" || acceptance.ref.path === ref.path && acceptance.ref.startLine <= ref.startLine && acceptance.ref.endLine >= ref.endLine));
  }
}
function writablePaths(plan) {
  const paths = new Set(plan.documents ?? []);
  for (const slice of planSlices(plan)) {
    for (const path12 of [...slice.sources, ...slice.tests]) paths.add(path12);
  }
  return paths;
}
function origin(component, via, relation, { path: path12, startLine, endLine }) {
  return { component, via, relation, path: path12, startLine, endLine };
}
function followOrigins(roots, origins, visit) {
  const reverse = /* @__PURE__ */ new Map();
  const visited = new Set(roots);
  const declarations = [];
  for (const entry2 of origins) {
    if (!reverse.has(entry2.via)) reverse.set(entry2.via, /* @__PURE__ */ new Map());
    const group = reverse.get(entry2.via);
    if (!group.has(entry2.component)) group.set(entry2.component, entry2);
    if ((entry2.relation === "contract" || entry2.relation === "manual") && visited.has(entry2.path))
      declarations.push(entry2);
  }
  for (const entry2 of declarations) {
    reverse.get(entry2.via).delete(entry2.component);
    visit(entry2);
    visited.add(entry2.component);
  }
  for (const provider of visited) {
    for (const entry2 of reverse.get(provider)?.values() ?? []) {
      visit(entry2);
      visited.add(entry2.component);
    }
  }
}
function receipt(plan, request, map2) {
  check3(plan && typeof plan === "object" && !Object.hasOwn(plan, "impact") && text5(plan.runId) && plan.routing?.version === 2 && text5(plan.routing.dataClass) && plan.demand?.delivery === "local" && plan.demand.goal === request.goal && Array.isArray(plan.demand.criteria) && plan.demand.criteria.length && plan.demand.criteria.every(text5));
  for (const field of ["capacity", "limit"]) {
    if (Object.hasOwn(plan, field)) check3(positive3(plan[field]));
  }
  const alignment = align(plan.demand);
  const pairs = decisionPairs(alignment);
  if (plan.limit !== void 0) {
    check3(plan.limit >= 2 * planSlices(plan).length + (alignment.route === "full" ? 6 : 3));
  }
  check3(pairs.length === (plan.demand.decisions?.length ?? 0));
  destinations(plan, request, map2, pairs);
  const { project, files, edges, gaps } = map2;
  const origins = map2.impacts.filter((i) => i.certainty === "confirmed").map((i) => origin(i.component, i.via, i.relation, i.ref));
  const seeded = byComponent(origins);
  const additional = edges.filter((e) => !seeded.has(e.consumer)).map((e) => origin(e.consumer, e.provider, e.relation, e.ref));
  const deltaOrigins = [];
  followOrigins([...writablePaths(plan)].sort(), additional, (entry2) => deltaOrigins.push(entry2));
  return {
    version: 1,
    project,
    request,
    files,
    scopeDigest: digest2({ scope: request.scope, files }),
    relationsDigest: digest2({ edges, gaps }),
    origins,
    ...deltaOrigins.length && { deltaOrigins },
    planDigest: digest2(plan),
    decisionsDigest: digest2(pairs)
  };
}
function limited(map2) {
  const gap = {
    component: "scope",
    reason: "Limite do comprovante atingido.",
    action: "Reduzir o recorte e repetir o levantamento."
  };
  const result = { ...map2, partial: true, warnings: [limit3], gaps: [...map2.gaps, gap] };
  if (result.gaps.length <= maxItems2 && size(result) <= maxBytes3) return result;
  return {
    ...result,
    gaps: [gap],
    files: [],
    edges: [],
    impacts: [],
    suggestions: [],
    extensions: [],
    firstWave: [],
    cycles: []
  };
}
function prepareImpact(root, input) {
  check3(input && typeof input === "object" && !Array.isArray(input));
  const { proposedPlan, ...exploration } = input;
  if (Object.hasOwn(input, "proposedPlan")) {
    try {
      check3(proposedPlan && !Object.hasOwn(proposedPlan, "impact"));
      parseRoutingJson(Buffer.from(JSON.stringify(proposedPlan)));
    } catch {
      throw Error("ROUTING_PLAN_INVALID");
    }
  }
  const map2 = mapImpact(root, exploration);
  if (!Object.hasOwn(input, "proposedPlan") || map2.warnings.includes(limit3)) return map2;
  const { changes: changes2, capacity, ...request } = exploration;
  let impact;
  try {
    impact = receipt(proposedPlan, request, map2);
  } catch {
    throw Error(invalid3);
  }
  const result = { ...map2, impact };
  if (size(result) > maxBytes3) return limited(map2);
  try {
    parseRoutingJson(Buffer.from(JSON.stringify({ ...proposedPlan, impact })));
  } catch {
    return limited(map2);
  }
  return result;
}
function projection(scope3, inventory) {
  const paths = new Set(scope3.files);
  const directories = new Set(scope3.directories);
  for (const path12 of Object.keys(inventory.files)) {
    if (!/\.m?js$/.test(path12)) continue;
    const split = path12.lastIndexOf("/");
    if (directories.has(split < 0 ? "." : path12.slice(0, split))) paths.add(path12);
    check3(paths.size <= maxItems2, limit3);
  }
  return paths;
}
function checkFiles(paths, files, inventory) {
  check3(paths.size === files.length, stale3);
  for (const { path: path12, sha256: sha2563 } of files) {
    check3(paths.has(path12) && inventory.files[path12] === sha2563, stale3);
  }
}
function verifyImpact(root, plan, baseline) {
  if (!Object.hasOwn(plan, "impact")) return true;
  try {
    const { impact, ...proposedPlan } = plan;
    check3(impact.version === 1 && impact.project === projectId(root) && impact.planDigest === digest2(proposedPlan));
    const { request, files } = impact;
    check3(!["proposedPlan", "changes", "capacity"].some((key) => Object.hasOwn(request, key)) && impact.scopeDigest === digest2({ scope: request.scope, files }));
    if (baseline !== void 0) checkFiles(projection(request.scope, baseline), files, baseline);
    const fresh = prepareImpact(root, { ...request, proposedPlan });
    check3(fresh.impact && digest2(fresh.impact) === digest2(impact));
    return true;
  } catch {
    throw Error(stale3);
  }
}
var invalid3, stale3, limit3, maxBytes3, maxItems2, text5, positive3, unique, byComponent, size;
var init_impact_coverage = __esm({
  "core/impact-coverage.mjs"() {
    init_alignment();
    init_factory_config();
    init_factory_journal();
    init_impact();
    init_references();
    init_routing_schema();
    invalid3 = "IMPACT_INVALID";
    stale3 = "IMPACT_STALE";
    limit3 = "IMPACT_LIMIT";
    maxBytes3 = 1048576;
    maxItems2 = 512;
    text5 = (value) => typeof value === "string" && !!value.trim();
    positive3 = (n) => Number.isSafeInteger(n) && n > 0;
    unique = (list3) => Array.isArray(list3) && new Set(list3).size === list3.length;
    byComponent = (entries) => new Map(entries.map((entry2) => [entry2.component, entry2]));
    size = (value) => Buffer.byteLength(JSON.stringify(value));
  }
});

// core/factory-plan.mjs
import fs8 from "node:fs";
import { isDeepStrictEqual as isDeepStrictEqual4 } from "node:util";
function validatePlan(plan) {
  try {
    ensure(isDeepStrictEqual4(plan, parseRoutingJson(Buffer.from(JSON.stringify(plan)))));
    fields(plan, {
      runId: (v) => id(v) && isPortableRunId(v),
      routing: (r) => fields(r, { version: (v) => v === 2, dataClass: id }, {
        restrictions,
        exact: selector,
        prefer: selector,
        kind: (v) => v === "drill" || v === "real" && r.dataClass !== "synthetic"
      }),
      demand: (d) => fields(d, { goal: text3, criteria: list(text3), risk: (v) => ["low", "high"].includes(v), delivery: (v) => v === "local" }, {
        requiresAnalysis: (v) => typeof v === "boolean",
        questions: list(text3, true),
        decisions
      }),
      ...Object.hasOwn(plan, "slices") ? { slices: Array.isArray } : { tests: list(text3), sources: list(text3) }
    }, {
      ...topFields,
      ...topOptional,
      adapter: (v) => v === "paseo",
      documents: list(text3),
      impact: (v) => v !== null && typeof v === "object" && !Array.isArray(v),
      implementer: (v) => ["backend-developer", "frontend-developer"].includes(v),
      specialties: list(id),
      reviewRound: positive4,
      maxReviewRounds: positive4,
      parentRunId: id,
      roundOverrideReason: text3
    });
    validateSpecialties(plan);
    const alignment = align(plan.demand);
    return { alignment, documents: documentation(plan, alignment), ...reviewRoundConfig(plan) };
  } catch {
    throw Error("ROUTING_PLAN_INVALID");
  }
}
function graphFor(root, plan, documents) {
  const graph = plan.slices ?? [{
    id: "slice",
    tests: plan.tests,
    sources: plan.sources,
    criteria: plan.demand.criteria.map((_, i) => i + 1),
    dependsOn: [],
    resources: [],
    reads: []
  }];
  try {
    let visit = function(key) {
      if (ancestors.has(key)) return ancestors.get(key);
      ensure(nodes.has(key) && !stack.has(key));
      stack.add(key);
      const deps = new Set(nodes.get(key).dependsOn);
      for (const dep of nodes.get(key).dependsOn) for (const parent of visit(dep)) deps.add(parent);
      ancestors.set(key, deps);
      stack.delete(key);
      return deps;
    };
    ensure(list((s) => fields(s, {
      id: (v) => id(v) && v !== "global",
      tests: list(text3),
      sources: list(text3),
      criteria: list((n) => positive4(n) && n <= plan.demand.criteria.length),
      dependsOn: list(id, true),
      resources: list(id, true),
      reads: list(text3, true)
    }))(graph));
    const nodes = new Map(graph.map((s) => [s.id, s]));
    ensure(nodes.size === graph.length && new Set(graph.flatMap((s) => s.criteria)).size === plan.demand.criteria.length);
    const ancestors = /* @__PURE__ */ new Map(), stack = /* @__PURE__ */ new Set();
    const tests = graph.flatMap((s) => s.tests);
    const sources = [...new Set(graph.flatMap((s) => s.sources))];
    const names = [...tests, ...sources, ...documents];
    ensure(new Set(names).size === names.length && tests.every((f) => f.endsWith(".test.mjs")) && !sources.some((f) => /\.(test|spec)\./i.test(f)));
    const all = [...names, ...graph.flatMap((s) => s.reads)];
    ensure(!all.some((f) => /(^|\/)(\.factory|\.omp|node_modules)(\/|$)/i.test(f)));
    checkSlicePaths(root, all);
    for (const s of graph) visit(s.id);
    for (const a of graph) {
      const writes = /* @__PURE__ */ new Set([...a.tests, ...a.sources]);
      for (const b of graph) {
        if (a === b || ancestors.get(b.id).has(a.id)) continue;
        ensure(!b.reads.some((f) => writes.has(f)));
        if (!ancestors.get(a.id).has(b.id)) ensure(!b.sources.some((f) => writes.has(f)));
      }
    }
    return { graph, tests, sources };
  } catch {
    throw Error("SLICE_GRAPH_INVALID");
  }
}
function policyFor(root, plan, registry, project, graph, initial, records, rule = 2, example2) {
  const { config, defaults, profiles } = registry;
  const { risk, route } = initial.alignment;
  const { dataClass, kind } = plan.routing;
  const profile2 = profiles[risk], fixed = profile2.fixed;
  const normalize2 = normalizer(config);
  ensure(!Object.keys(fixed).length || !plan.routing.prefer, "ROUTING_PLAN_INVALID");
  const top = normalize2.restrictions(Object.fromEntries(Object.keys({ ...topFields, ...topOptional }).filter((k) => Object.hasOwn(plan, k)).map((k) => [k, plan[k]])));
  const demand = normalize2.restrictions(plan.routing.restrictions) ?? {};
  const origin2 = normalize2.restrictions(project?.restrictions);
  const personal = normalize2.restrictions(config.restrictions);
  const sliceCount = example2?.slices ?? graph.length;
  const minimum = sliceCount * 2 + (route === "full" ? 6 : 3);
  const tier = example2?.structural ? { limit: Number.MAX_SAFE_INTEGER } : config.sizing.tiers.find((t) => t.upTo >= sliceCount);
  const budgetError = (code) => Object.assign(Error(code), { budget: { sliceCount, minimum } });
  if (!tier) throw budgetError("CONFIG_SIZE_UNCOVERED");
  const limits = [top, demand, personal, profile2.restrictions, origin2].filter(Boolean);
  const limit4 = Math.min(tier.limit, ...limits.map((l) => l.limit ?? Infinity));
  if (!example2?.structural && limit4 < minimum) throw Object.assign(budgetError("CONFIG_LIMIT_INSUFFICIENT"), { limit: limit4 });
  const origins = {
    demand: { top: { ...top, limit: limit4 }, restrictions: demand },
    personalGlobal: { restrictions: personal },
    profile: { restrictions: profile2.restrictions },
    ...project && { projectRestrictions: { hash: project.hash, restrictions: origin2 } }
  };
  const exact = normalize2.selector(plan.routing.exact);
  const { floors, qualityClasses } = defaults;
  const universe = config.targets.filter((t) => t.allowedData.includes(dataClass)).map((t) => ({ ...t, allowedData: [dataClass] }));
  const policy = { floors, qualityClasses, ...materialize(universe, origins, exact), ...exact && { exact } };
  const selectors = Object.keys(fixed).length ? [] : [
    plan.routing.prefer,
    config.projects?.[fs8.realpathSync.native(root)]?.prefer,
    config.prefer,
    defaults.prefer
  ].map(normalize2.selector);
  const { preferences: preferences2 } = preferenceChain(policy.targets, selectors);
  const { parallelism } = config;
  const { workspace } = parallelism;
  const ceiling = policy.effective.capacity;
  const optimization = recommendCapacity({
    records,
    root,
    risk,
    workspace,
    rule,
    mode: config.optimization.mode,
    base: parallelism.default,
    ceiling
  });
  const version3 = registry.patch?.localTargets?.length ? 4 : 3;
  const body = {
    version: version3,
    rule,
    ...rule === 2 && { autonomy: config.autonomy ?? "manual" },
    root,
    plan,
    route,
    risk,
    dataClass,
    ...kind && { kind },
    graph,
    parallelism,
    policy,
    origins,
    tier,
    minimum,
    limit: limit4,
    ceiling,
    fixed,
    preferences: preferences2,
    assignmentPreferences: profile2.preferences,
    optimization,
    ...registry.projectRevision && { projectRevision: registry.projectRevision }
  };
  const eligibility = [];
  const authorities = /* @__PURE__ */ new Set();
  for (const assignment of Object.keys(assignments)) {
    if (route === "short" && ["draft", "requirements", "architecture"].includes(assignment)) continue;
    for (const slice of ["RED", "GREEN"].includes(assignment) ? graph : [{ id: "global" }]) {
      const { candidates, error } = routingCandidates({
        snapshot: body,
        risk,
        request: { assignment, dataClass },
        scope: { ...slice, documents: initial.documents }
      });
      ensure(!error && candidates.length, exact || fixed[assignment] ? "ROUTING_EXACT_UNSATISFIED" : "ROUTING_POLICY_EMPTY");
      candidates.forEach((t) => authorities.add(t.authority));
      eligibility.push({ assignment, sliceId: slice.id, targets: candidates.map((t) => t.id) });
    }
  }
  ensure(authorities.size === 1, "ROUTING_POLICY_EMPTY");
  body.eligibility = eligibility;
  return { ...body, digest: digest2(body) };
}
function resolvePlan(root, plan, provided) {
  const initial = validatePlan(plan);
  const stat2 = fs8.lstatSync(root, { bigint: true });
  ensure(stat2.isDirectory() && fs8.realpathSync(root) === root, "ROUTING_IDENTITY_UNVERIFIED");
  verifyImpact(root, plan);
  const registry = provided ?? resolveProjectConfig(root, loadConfig(root));
  const project = registry.project;
  const { graph, tests, sources } = graphFor(root, plan, initial.documents);
  const routing = policyFor(root, plan, registry, project, graph, initial, history(root, registry.config.optimization.mode));
  const after = fs8.lstatSync(root, { bigint: true });
  ensure(stat2.dev === after.dev && stat2.ino === after.ino, "ROUTING_IDENTITY_UNVERIFIED");
  return { ...initial, tests, sources, routing, root, runId: plan.runId, rootId: [String(stat2.dev), String(stat2.ino)] };
}
function preview(root, plan, registry, forecast = false) {
  const { routing: r } = resolvePlan(root, plan, registry);
  const result = previewResult(r);
  if (forecast) result.eligibility = r.eligibility.map((row) => ({ ...row, ...hypothesis(r, row, registry?.runtime) }));
  return result;
}
function hypothesis(r, { assignment, targets }, runtime) {
  const { selectors, origins } = chainFor(r, assignment);
  const options2 = r.policy.targets.filter((t) => targets.includes(t.id));
  const { candidates, preferences: preferences2 } = preferenceChain(options2, selectors, origins);
  const { selected, reason } = rankCandidates(candidates, r.risk === "high" ? "quality" : assignments[assignment].rank);
  const preferred = r.fixed[assignment] ?? (preferences2.some((p) => p.outcome === "applied") ? candidates[0].id : null);
  if (runtime) {
    if (runtime.authority && options2.some((t) => t.authority !== runtime.authority)) {
      return {
        preferred,
        selected: null,
        reason: "CATALOG_AUTHORITY",
        alternatives: [],
        blockers: targets.map((id3) => id3 + " \xB7 CATALOG_AUTHORITY")
      };
    }
    const decision2 = decideRouting({
      snapshot: r,
      request: { assignment, dataClass: r.dataClass },
      risk: r.risk,
      scope: { tests: ["test"], sources: ["source"], documents: ["document"] },
      catalog: runtime
    });
    const choices = decision2.considered.filter((row) => targets.includes(row.id));
    const alternatives = choices.filter((row) => ["RANKED_LOWER", "PREFERENCE_FILTERED"].includes(row.reason));
    const blocked2 = choices.filter((row) => !["SELECTED", "RANKED_LOWER", "PREFERENCE_FILTERED"].includes(row.reason));
    const target2 = options2.find((t) => t.id === decision2.selected);
    const preferredOrigin = decision2.preferences.find((p) => p.outcome === "applied")?.origin;
    return {
      preferred,
      selected: decision2.selected,
      reason: decision2.error ?? (r.fixed[assignment] ? "FIXED" : preferredOrigin ?? decision2.reason),
      blockers: blocked2.map((row) => row.id + " \xB7 " + row.reason),
      alternatives: alternatives.map((row) => row.id),
      ...target2?.cost && { cost: target2.cost }
    };
  }
  return {
    preferred,
    selected,
    reason: r.fixed[assignment] ? "FIXED" : preferred ? "PREFERENCE" : reason,
    alternatives: targets.filter((id3) => id3 !== selected)
  };
}
function previewResult(r) {
  const { mode, sampleCount, recommended, reason, initialCapacity } = r.optimization;
  return {
    runId: r.plan.runId,
    autonomy: r.autonomy,
    route: r.route,
    risk: r.risk,
    workspace: r.parallelism.workspace,
    sliceCount: r.graph.length,
    minimum: r.minimum,
    limit: r.limit,
    theoreticalMaximum: 3 * r.minimum,
    margin: r.limit - r.minimum,
    ceiling: r.ceiling,
    initialCapacity,
    firstWave: selectWave(r.graph, initialRows(r.graph), initialCapacity).ids,
    eligibility: r.eligibility,
    optimization: { mode, sampleCount, recommended, reason },
    policyDigest: r.digest
  };
}
function projectExample(root, registry, { risk, route, slices, dataClass }, records, structural = false) {
  const graph = [{ id: "slice", tests: ["test"], sources: ["source"], dependsOn: [], resources: [] }];
  const initial = { alignment: { route, risk }, documents: ["document"] };
  const r = policyFor(root, { routing: { dataClass } }, registry, registry.project, graph, initial, records, 2, { slices, structural });
  const { runId, firstWave, policyDigest, ...result } = previewResult(r);
  const eligibility = r.eligibility.map(({ assignment, targets }) => {
    const choice = hypothesis(r, { assignment, targets }, structural ? void 0 : registry.runtime);
    return { assignment, targets, ...structural ? { preferred: choice.preferred } : choice };
  });
  if (structural) {
    const { ceiling, initialCapacity, optimization } = result;
    return { dataClass, ceiling, initialCapacity, optimization, eligibility };
  }
  return { ...result, sliceCount: slices, dataClass, eligibility, hypothetical: true };
}
function livePolicy(state, provided) {
  const { root, routing: r } = state;
  try {
    const registry = provided ?? resolveProjectConfig(root, loadConfig(root));
    const project = registry.project;
    ensure(project?.hash === r.origins.projectRestrictions?.hash, "ROUTING_PROJECT_INVALID");
    const config = { ...registry.config, sizing: { tiers: [r.tier] } };
    const plan = structuredClone(r.plan);
    delete plan.routing.prefer;
    const current = policyFor(root, plan, { ...registry, config }, project, r.graph, state, [], r.rule);
    ensure(current.limit >= r.limit, "limit");
    ensure(current.ceiling >= r.ceiling, "capacity");
    ensure(current.parallelism.workspace === r.parallelism.workspace, "workspace");
    ensure(current.policy.effective.maxQualityClass >= r.policy.effective.maxQualityClass, "maxQualityClass");
    ensure(current.policy.effective.minQualityClass <= r.policy.effective.minQualityClass, "minQualityClass");
    ensure((current.policy.effective.maxCost ?? Infinity) >= (r.policy.effective.maxCost ?? Infinity), "maxCost");
    for (const t of r.policy.targets) ensure(isDeepStrictEqual4(t, current.policy.targets.find((v) => v.id === t.id)), "targets");
    r.eligibility.forEach((e, i) => ensure(e.targets.every((id3) => current.eligibility[i].targets.includes(id3)), e.assignment));
    if (r.rule === 1) return "manual";
    ensure(r.rule === 2 && autonomyModes.includes(r.autonomy));
    return autonomyModes[Math.min(autonomyModes.indexOf(r.autonomy), autonomyModes.indexOf(current.autonomy))];
  } catch (error) {
    throw Object.assign(Error("ROUTING_LIVE_VETO"), { reason: error.message });
  }
}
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

// core/project-grants.mjs
import { randomUUID as randomUUID2 } from "node:crypto";
import { isDeepStrictEqual as isDeepStrictEqual5 } from "node:util";
function grantState(doc) {
  if (!doc.root) return { rows: [], revision: null };
  const file = readProjectRecord(doc, "grants");
  if (!file || file.binding !== doc.binding || file.root !== doc.root || file.physical !== doc.physical)
    return { rows: [], revision: null };
  try {
    fields(file, {
      version: (n) => n === 1,
      binding: Boolean,
      root: Boolean,
      physical: Boolean,
      generation: id,
      grants: list(entry, true, (g) => JSON.stringify([g.accountId, g.target.id]))
    });
    const now = Date.now();
    const rows = file.grants.map((g) => ({ ...g, active: !g.revokedAt && Date.parse(g.expiresAt) > now }));
    return { rows, revision: digest2([file.root, file.physical, file.binding, file.generation, rows]) };
  } catch {
    throw Error("PROJECT_GRANT_INVALID");
  }
}
function save(doc, grants) {
  const { root, physical, binding } = doc;
  ensure(grants.length <= 512, "PROJECT_GRANT_LIMIT");
  writeProjectRecord(doc, "grants", { version: 1, root, physical, binding, generation: randomUUID2(), grants });
}
function grantTargets(root, { accountId, expiresAt, targets }, { checkOwner: checkOwner2, dryRun = false, onSaved } = {}) {
  ensure(account(accountId) && instant(expiresAt) && Date.parse(expiresAt) > Date.now(), "PROJECT_GRANT_INVALID");
  ensure(Array.isArray(targets) && targets.length > 0 && targets.length <= 50, "PROJECT_GRANT_LIMIT");
  const reserve2 = () => {
    const doc = readProject(root);
    const registry = loadConfig(root), { config } = registry;
    const state = grantState(doc);
    const grants = state.rows.map(({ active: active2, ...row }) => row);
    const aliases = /* @__PURE__ */ new Set([...Object.keys(config.aliases ?? {}), ...Object.keys(doc.patch.aliases ?? {})]);
    const registered = [...config.targets, ...doc.patch.localTargets ?? [], ...grants.map((g) => g.target)];
    const batch = /* @__PURE__ */ new Map();
    for (const target2 of targets) {
      ensure(target2 && !Object.hasOwn(target2, "id"), "PROJECT_GRANT_INVALID");
      const key = identity4(target2), previous = batch.get(key);
      if (previous) {
        ensure(isDeepStrictEqual5(previous, { ...target2, id: previous.id }), "PROJECT_GRANT_CONFLICT");
        continue;
      }
      ensure(!config.targets.some((t) => identity4(t) === key), "PROJECT_TARGET_EXISTS");
      const reserved = registered.find((t) => identity4(t) === key)?.id ?? "local-" + randomUUID2();
      const row = { ...target2, id: reserved };
      try {
        extendedTarget(row);
      } catch {
        throw Error("PROJECT_GRANT_INVALID");
      }
      ensure(!aliases.has(reserved) && registered.every((t) => t.id !== reserved || identity4(t) === key), "PROJECT_GRANT_CONFLICT");
      const index = grants.findIndex((g) => g.target.id === reserved && g.accountId === accountId);
      ensure(checkOwner2 || !state.rows[index]?.active || !state.rows[index].owner, "PROJECT_GRANT_CONFLICT");
      if (checkOwner2) {
        checkOwner2(doc, registry, state, row);
        ensure(!state.rows[index]?.active, "PROJECT_GRANT_CONFLICT");
      }
      grants[index < 0 ? grants.length : index] = { accountId, expiresAt, target: row, ...checkOwner2 && { owner: true } };
      batch.set(key, row);
      registered.push(row);
    }
    if (dryRun) ensure(grants.length <= 512, "PROJECT_GRANT_LIMIT");
    else {
      save(doc, grants);
      onSaved?.(doc);
    }
    return [...batch.values()];
  };
  return dryRun ? reserve2() : withProjectLock(root, reserve2);
}
function revokeTargets(root, ids2, { accountId, checkRevision, onSaved } = {}) {
  ensure(list(id)(ids2), "PROJECT_GRANT_INVALID");
  return withProjectLock(root, () => {
    const doc = readProject(root), state = grantState(doc);
    checkRevision?.(doc, state);
    const selected = state.rows.filter((g) => g.active && ids2.includes(g.target.id) && (accountId === void 0 || g.owner && g.accountId === accountId));
    ensure(ids2.every((value) => selected.some((g) => g.target.id === value)), "PROJECT_GRANT_REQUIRED");
    const revokedAt = (/* @__PURE__ */ new Date()).toISOString();
    for (const row of selected) row.revokedAt = revokedAt;
    save(doc, state.rows.map(({ active: active2, ...row }) => row));
    onSaved?.(doc);
    return ids2.length;
  });
}
function authorized(grants, target2, actor, ownerOnly = false) {
  return grants.rows.some(({ active: active2, accountId, target: bound2, owner }) => active2 && (!ownerOnly || owner) && (actor === void 0 || actor === archivedPolicy || actor === "paseo:" + accountId) && bound2.id === target2.id && identity4(bound2) === identity4(target2) && bound2.qualityClass === target2.qualityClass && target2.allowedData.every((item) => bound2.allowedData.includes(item)) && (!target2.cost || isDeepStrictEqual5(target2.cost, bound2.cost)));
}
var identity4, account, instant, entry, archivedPolicy, ownerAuthorized;
var init_project_grants = __esm({
  "core/project-grants.mjs"() {
    init_factory_config();
    init_project_store();
    init_routing_schema();
    identity4 = (t) => JSON.stringify(Object.keys(identityFields).map((key) => t[key]));
    account = (s) => typeof s === "string" && s.length > 0 && s.length <= 512 && !/[\u0000-\u001f\u007f]/u.test(s);
    instant = (s) => typeof s === "string" && Number.isFinite(Date.parse(s)) && new Date(s).toISOString() === s;
    entry = (v) => fields(v, { accountId: account, expiresAt: instant, target: extendedTarget }, { revokedAt: instant, owner: (v2) => v2 === true });
    archivedPolicy = /* @__PURE__ */ Symbol("archivedPolicy");
    ownerAuthorized = (grants, target2, actor) => authorized(grants, target2, actor, true);
  }
});

// core/project-config.mjs
import fs9 from "node:fs";
import path7 from "node:path";
import { isDeepStrictEqual as isDeepStrictEqual6 } from "node:util";
function validatePatch(patch) {
  fields(patch, {}, {
    localTargets: list(extendedTarget, false, (t) => t.id),
    prefer: optional(patch.localTargets ? extendedSelector : selector),
    restrictions,
    aliases: (map2) => object(map2) && Object.entries(map2).every(([name, target2]) => id(name) && id(target2)),
    profiles: (v) => fields(v, {}, keys2(risks, (p) => fields(p, {}, profileFields))),
    parallelism: (v) => fields(v, {}, {
      workspace: (w) => ["shared", "worktree"].includes(w),
      mode: (m) => ["adaptive", "static"].includes(m),
      default: positive4,
      increaseAfter: optional(positive4),
      decreaseFactor: optional((f) => Number.isFinite(f) && f > 0 && f < 1)
    }),
    sizing: (v) => fields(v, { tiers: Array.isArray }),
    optimization: (v) => fields(v, { mode: (m) => ["off", "observe", "auto"].includes(m) }),
    autonomy: (v) => autonomyModes.includes(v)
  });
}
function overlay(base, patch) {
  const result = { ...base };
  for (const [key, value] of Object.entries(patch ?? {})) {
    if (value === null) delete result[key];
    else result[key] = object(value) ? overlay(base?.[key], value) : value;
  }
  return result;
}
function intersect(base, local, strict = false) {
  const result = { ...base };
  for (const [key, value] of Object.entries(local ?? {})) {
    const bound2 = base?.[key];
    if (bound2 === void 0) result[key] = value;
    else if (Array.isArray(value)) {
      result[key] = value.filter((item) => bound2.includes(item));
      ensure(result[key].length, "ROUTING_POLICY_EMPTY");
      ensure(!strict || result[key].length === value.length, "PROJECT_RESTRICTION_DENIED");
    } else {
      result[key] = key === "minQualityClass" ? Math.max(bound2, value) : Math.min(bound2, value);
      ensure(!strict || result[key] === value, "PROJECT_RESTRICTION_DENIED");
    }
  }
  return result;
}
function expandedFields(base, proposed) {
  return Object.keys(base).filter((key) => {
    const a = base[key], b = proposed[key];
    return b === void 0 || (Array.isArray(a) ? b.some((item) => !a.includes(item)) : key === "minQualityClass" ? b < a : b > a);
  });
}
function resolveProfile(risk, registry, patch, normalize2, context3) {
  const base = registry.config.profiles[risk];
  const result = overlay(structuredClone(base), patch);
  const previous = registry.profiles[risk].restrictions;
  const requested = normalize2.restrictions(result.restrictions);
  const more = expandedFields(previous, requested);
  if (base.strategy === "fixed" && (result.strategy !== "fixed" || Object.keys(assignments).some((key) => {
    const target2 = result.fixedByAssignment?.[key] ?? result.defaultTarget;
    return target2 && normalize2.selector({ target: target2 }).target !== registry.profiles[risk].fixed[key];
  }))) more.push("strategy");
  for (const key of more) context3.expansions.push("profiles." + risk + "." + (key === "strategy" ? key : "restrictions." + key));
  if (context3.suspend && more.length) {
    result.restrictions = intersect(previous, requested);
    if (base.strategy === "fixed") {
      ensure(result.strategy === "balanced" || !more.includes("strategy"), "PROJECT_REVIEW_REQUIRED");
      Object.assign(result, { strategy: "fixed", defaultTarget: base.defaultTarget, fixedByAssignment: base.fixedByAssignment });
      delete result.preferByAssignment;
    }
    context3.warnings.push("PROJECT_REVIEW_REQUIRED");
  }
  const unused = result.strategy === "fixed" ? ["preferByAssignment"] : ["defaultTarget", "fixedByAssignment"];
  for (const key of unused) {
    ensure(context3.suspend || patch?.[key] == null, "CONFIG_INVALID");
    delete result[key];
  }
  if (result.strategy === "balanced" && !context3.strict) {
    for (const [key, target2] of Object.entries(result.preferByAssignment ?? {})) {
      try {
        normalize2.selector({ target: target2 });
      } catch {
        delete result.preferByAssignment[key];
        context3.warnings.push("PROJECT_PREFERENCE_UNAVAILABLE");
      }
    }
  }
  for (const key of ["preferByAssignment", "fixedByAssignment", "defaultTarget"])
    if (result[key] === void 0 || object(result[key]) && !Object.keys(result[key]).length) delete result[key];
  return result;
}
function revisionFor(doc, sourceDigest) {
  return digest2([
    doc.version ?? 1,
    doc.binding,
    doc.revision,
    doc.patch ?? null,
    doc.authorizationsDigest ?? null,
    sourceDigest,
    ...doc.version === 2 ? [doc.grantRevision] : []
  ]);
}
function compose(root, registry, patch, saved, doc, actor) {
  validatePatch(patch);
  const { config: base, defaults } = registry;
  const grants = grantState(doc);
  const { localTargets = [], prefer, aliases, restrictions: local, profiles: overrides, ...operational } = patch;
  const added = localTargets.filter((t) => !doc.patch?.localTargets?.some((previous) => isDeepStrictEqual6(t, previous)));
  ensure(added.length <= 50, "PROJECT_GRANT_LIMIT");
  const suspended = /* @__PURE__ */ new Set();
  for (const target2 of localTargets) {
    const author = added.includes(target2) ? actor : void 0;
    const exception = base.restrictions.allowedProviders && !base.restrictions.allowedProviders.includes(target2.provider);
    if (!authorized(grants, target2, author) || exception && !ownerAuthorized(grants, target2, author)) {
      ensure(saved, "PROJECT_GRANT_REQUIRED");
      suspended.add(target2.id);
    }
  }
  const project = loadProject(root);
  const { projects, ...personal } = base;
  const canonical3 = fs9.realpathSync.native(root);
  const legacyPrefer = projects?.[canonical3]?.prefer ?? null;
  const authorizationsDigest = digest2({
    targets: base.targets,
    aliases: base.aliases ?? {},
    restrictions: base.restrictions,
    ...localTargets.length && { localTargets },
    profiles: risks.map((risk) => [registry.profiles[risk].restrictions, registry.profiles[risk].fixed]),
    floors: defaults.floors,
    root: project?.hash ?? null
  });
  const sourceDigest = digest2({
    personal,
    legacyPrefer,
    defaults,
    root: project?.hash ?? null,
    ...grants.revision && { grants: grants.revision }
  });
  const context3 = { warnings: [], expansions: [], strict: !saved, suspend: !!saved && saved.authorizationsDigest !== authorizationsDigest };
  const config = overlay({ ...personal, parallelism: { ...base.parallelism } }, operational);
  config.targets = [...base.targets, ...localTargets];
  for (const alias of Object.keys(aliases ?? {}))
    ensure(!Object.hasOwn(base.aliases ?? {}, alias) && !config.targets.some((t) => t.id === alias) && !grants.rows.some((g) => g.target.id === alias), "ROUTING_REFERENCE_INVALID");
  if (Object.keys(aliases ?? {}).length) config.aliases = { ...base.aliases, ...aliases };
  const normalize2 = normalizer(config);
  const personalRules = normalize2.restrictions(base.restrictions);
  if (personalRules.allowedProviders && localTargets.length) {
    const allowed = new Set(personalRules.allowedProviders);
    const extra = localTargets.filter((t) => !allowed.has(t.provider));
    if (extra.length) {
      const ids2 = new Set(extra.map((t) => t.id));
      personalRules.allowedTargets = config.targets.filter((t) => (!personalRules.allowedTargets || personalRules.allowedTargets.includes(t.id)) && (allowed.has(t.provider) || ids2.has(t.id))).map((t) => t.id);
      personalRules.allowedProviders = [.../* @__PURE__ */ new Set([...allowed, ...extra.map((t) => t.provider)])];
    }
  }
  config.restrictions = intersect(personalRules, normalize2.restrictions(local), context3.strict);
  const rootRules = normalize2.restrictions(project?.restrictions);
  if (context3.strict && rootRules) intersect(rootRules, normalize2.restrictions(local), true);
  const limits = intersect(config.restrictions, rootRules);
  if (context3.strict && (added.length || local?.allowedTargets || risks.some((r) => overrides?.[r]?.restrictions?.allowedTargets))) {
    const granted = materialize(config.targets, { demand: {}, personalGlobal: { restrictions: limits } }).effective.allowedTargets;
    ensure(
      added.every((t) => granted.includes(t.id) && t.allowedData.every((d) => !limits.allowedData || limits.allowedData.includes(d))),
      "PROJECT_RESTRICTION_DENIED"
    );
    for (const rule of [local, ...risks.map((r) => overrides?.[r]?.restrictions)]) {
      if (!rule?.allowedTargets) continue;
      const ids2 = normalize2.restrictions({ allowedTargets: rule.allowedTargets }).allowedTargets;
      ensure(ids2.every((target2) => granted.includes(target2)), "PROJECT_RESTRICTION_DENIED");
    }
  }
  const { parallelism } = config;
  if (parallelism.mode === "static") {
    for (const key of ["increaseAfter", "decreaseFactor"]) {
      ensure(patch.parallelism?.[key] == null, "CONFIG_INVALID");
      delete parallelism[key];
    }
  }
  const requestedDefault = parallelism.default;
  if (requestedDefault > config.restrictions.capacity) {
    ensure(!context3.strict, "PROJECT_CAPACITY_EXCEEDED");
    parallelism.default = config.restrictions.capacity;
    context3.warnings.push("PROJECT_CAPACITY_LIMITED");
  }
  let selected = prefer === void 0 ? legacyPrefer : prefer;
  if (selected) {
    try {
      normalize2.selector(selected);
    } catch (error) {
      if (context3.strict) throw error;
      context3.warnings.push("PROJECT_PREFERENCE_UNAVAILABLE");
      selected = null;
    }
    if (selected) config.projects = { [canonical3]: { prefer: selected } };
  }
  config.profiles = {};
  for (const risk of risks) {
    const change2 = overrides?.[risk];
    if (context3.strict && change2?.restrictions) {
      const supplied = overlay({}, change2.restrictions);
      intersect(limits, normalize2.restrictions(supplied), true);
    }
    config.profiles[risk] = resolveProfile(risk, registry, change2, normalize2, context3);
  }
  const profiles = validateConfig(config, localTargets.length > 0);
  if (suspended.size) {
    let restrict = function(rule) {
      if (rule.allowedTargets) rule.allowedTargets = rule.allowedTargets.filter(usable);
      if (rule.allowedData) rule.allowedData = rule.allowedData.filter((d) => config.targets.some((t) => t.allowedData.includes(d)));
      if (rule.allowedProviders) rule.allowedProviders = rule.allowedProviders.filter((p) => config.targets.some((t) => t.provider === p && (!rule.allowedTargets || rule.allowedTargets.includes(t.id))));
    };
    context3.warnings.push("PROJECT_GRANT_REQUIRED");
    config.targets = config.targets.filter((t) => !suspended.has(t.id));
    const usable = (target2) => !suspended.has(normalize2.selector({ target: target2 }).target);
    if (config.aliases) config.aliases = Object.fromEntries(Object.entries(config.aliases).filter(([target2]) => usable(target2)));
    if (config.projects) {
      try {
        normalizer(config).selector(selected);
      } catch {
        delete config.projects;
      }
    }
    restrict(config.restrictions);
    for (const risk of risks) {
      const profile2 = config.profiles[risk];
      restrict(profiles[risk].restrictions);
      profile2.restrictions = profiles[risk].restrictions;
      if (profile2.preferByAssignment) {
        profile2.preferByAssignment = Object.fromEntries(Object.entries(profile2.preferByAssignment).filter(([, name]) => usable(name)));
        profiles[risk].preferences = Object.fromEntries(Object.entries(profiles[risk].preferences).filter(([, name]) => usable(name)));
      }
      if (profile2.strategy === "fixed") {
        delete profile2.defaultTarget;
        profile2.fixedByAssignment = Object.fromEntries(Object.entries(profiles[risk].fixed).filter(([, name]) => usable(name)));
      }
    }
  }
  const projectRevision = saved?.revision ? revisionFor(saved, sourceDigest) : null;
  return {
    config,
    profiles,
    defaults,
    project,
    personal,
    legacyPrefer,
    requestedDefault,
    projectRevision,
    sourceDigest,
    grantRevision: grants.revision,
    authorizationsDigest,
    patch,
    expansions: context3.expansions,
    warnings: context3.warnings
  };
}
function resolveProjectConfig(root, registry, patch, document, actor = "cli") {
  const doc = document ?? readProject(root);
  const saved = patch === void 0 ? doc : null;
  try {
    return compose(root, registry, patch ?? saved?.patch, saved, doc, actor);
  } catch (error) {
    if (/^(CONFIG|PROJECT|ROUTING)_[A-Z_]+$/.test(error.message)) throw error;
    throw Error("CONFIG_INVALID");
  }
}
function legacyField(patch) {
  if (patch.restrictions) return "restrictions";
  if (patch.autonomy) return "autonomy";
  if (patch.parallelism?.workspace) return "parallelism.workspace";
  for (const [risk, p] of Object.entries(patch.profiles ?? {})) {
    for (const key of ["restrictions", "defaultTarget", "fixedByAssignment", "strategy"]) {
      if (key === "strategy" ? p.strategy === "fixed" : p[key] != null) return "profiles." + risk + "." + key;
    }
  }
}
function impactOf(state, version3, registry) {
  const route = state.routing?.version === 4 ? "v4" : state.routing?.version === 3 ? "v3" : state.routing ? "v1/v2" : "options";
  const result = { runId: state.runId, version: version3, route, veto: false };
  if (route !== "v3" && route !== "v4") {
    const field = legacyField(registry.patch);
    return field ? { ...result, veto: true, reason: field } : { ...result, ignored: Object.keys(registry.patch) };
  }
  try {
    const autonomy = livePolicy(state, registry);
    return { ...result, autonomy };
  } catch (error) {
    return { ...result, veto: true, reason: error.reason ?? "ROUTING_LIVE_VETO" };
  }
}
function activeImpacts(root, registry, plans) {
  try {
    const lock = path7.join(root, ".factory", "runs", ".integrator", "owner.json");
    const bytes = readSource(lock);
    if (bytes) {
      const { runId, generation } = parseRoutingJson(bytes);
      ensure(isPortableRunId(runId), "RECOVERY_REQUIRED");
      if (generation === 0) ensure(["opening", "published"].includes(openingStatus(openRun(root, runId))), "RECOVERY_REQUIRED");
    } else ensure(!fs9.lstatSync(path7.dirname(lock), { throwIfNoEntry: false }), "RECOVERY_REQUIRED");
    return listRunIds(root).flatMap((runId) => {
      let snapshot2;
      try {
        snapshot2 = openRun(root, runId).read();
      } catch {
        const report = reportView(readMovedDelivery(root, runId));
        ensure(report.nextAction === "done" && !report.pending.length, "RECOVERY_REQUIRED");
        return [];
      }
      const { value: state, version: version3 } = snapshot2;
      ensure(state?.runId === runId && state.root === root, "RECOVERY_REQUIRED");
      if ([3, 4].includes(state.routing?.version) && state.routing.plan) plans.set(runId, state.routing.plan);
      if (state.kind === "legacy-handoff" || state.delivery || state.finished) return [];
      return [impactOf(state, version3, registry)];
    });
  } catch {
    throw Error("RECOVERY_REQUIRED");
  }
}
function example(root, registry, input, records, structural = false) {
  const { risk = "low", route = "full", slices = 10 } = input;
  const data = [...new Set(registry.config.targets.flatMap((t) => t.allowedData))];
  let error;
  for (const dataClass of input.dataClass ? [input.dataClass] : data) {
    try {
      return projectExample(root, registry, { slices, route, risk, dataClass }, records, structural);
    } catch (e) {
      error = e;
    }
  }
  throw error;
}
function simulation(root, registry, input, records) {
  try {
    if (Object.hasOwn(input, "plan")) {
      fields(input, { plan: object });
      return preview(root, input.plan, registry, true);
    }
    fields(input, {}, {
      slices: (n) => positive4(n) && n <= 512,
      route: (r) => ["short", "full"].includes(r),
      risk: (r) => risks.includes(r),
      dataClass: id
    });
    return example(root, registry, input, records);
  } catch (e) {
    return {
      error: /^(ROUTING|CONFIG|IMPACT|SLICE)_[A-Z_]+$/.test(e.message) ? e.message : "CONFIG_INVALID",
      ...e.budget,
      ...e.limit !== void 0 && { limit: e.limit }
    };
  }
}
function projectSourceDigest(root) {
  return resolveProjectConfig(root, loadConfig(root)).sourceDigest;
}
function buildProjectView(root, patch, input = {}, document, actor, runtime) {
  root = fs9.realpathSync.native(root);
  const registry = resolveProjectConfig(root, loadConfig(root), patch, document, actor);
  if (runtime) registry.runtime = runtime;
  const { personal, legacyPrefer, project, requestedDefault, expansions, warnings, sourceDigest, authorizationsDigest } = registry;
  const { projects, ...effective } = registry.config;
  effective.projectPrefer = projects?.[fs9.realpathSync.native(root)]?.prefer ?? null;
  const records = history(root, effective.optimization.mode);
  const byRisk = {};
  for (const risk of risks) {
    try {
      byRisk[risk] = example(root, registry, { risk }, records, true);
    } catch (error) {
      if (patch !== void 0) throw error;
      byRisk[risk] = { error: error.message, eligibility: [] };
      warnings.push(error.message);
    }
    if (effective.profiles[risk].strategy === "fixed") warnings.push("PROJECT_FIXED_PREFERENCE_CONFLICT_" + risk.toUpperCase());
  }
  const worktree = worktreeSupported(root);
  if (effective.parallelism.workspace === "worktree" && !worktree) {
    ensure(patch?.parallelism?.workspace !== "worktree", "WORKTREE_BASE_MISMATCH");
    warnings.push("WORKTREE_BASE_MISMATCH");
  }
  if (openingStamp(root).linked) warnings.push("PROJECT_LINKED_SCOPE");
  const plans = /* @__PURE__ */ new Map();
  const impacts = activeImpacts(root, registry, plans);
  if (Object.hasOwn(input, "runId")) {
    ensure(Object.keys(input).length === 1 && plans.has(input.runId), "INVALID_RUN_ID");
    input = { plan: plans.get(input.runId) };
  }
  return {
    plans: [...plans.keys()],
    personal,
    effective,
    requestedDefault,
    legacyPrefer,
    rootRestrictions: project?.restrictions ?? {},
    risks: byRisk,
    simulation: simulation(root, registry, input, records),
    impacts,
    warnings: [...new Set(warnings)],
    sourceDigest,
    ...registry.grantRevision && { grantRevision: registry.grantRevision },
    authorizationsDigest,
    expansions,
    worktree
  };
}
var risks, object, optional, keys2, assignmentMap2, profileFields;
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
    risks = ["low", "high"];
    object = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
    optional = (valid) => (v) => v === null || valid(v);
    keys2 = (names, rule) => Object.fromEntries(names.map((name) => [name, rule]));
    assignmentMap2 = optional((v) => fields(v, {}, keys2(Object.keys(assignments), optional(id))));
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
function reviewRoundConfig(plan) {
  const { reviewRound, maxReviewRounds, parentRunId, roundOverrideReason } = plan;
  if (reviewRound === void 0 && maxReviewRounds === void 0 && parentRunId === void 0 && roundOverrideReason === void 0) {
    return {};
  }
  const round = reviewRound === void 0 ? 1 : reviewRound;
  const max = maxReviewRounds === void 0 ? 2 : maxReviewRounds;
  if (!positiveInt(round) || !positiveInt(max)) throw Error("Invalid review round limit");
  if (parentRunId !== void 0 && (!validRunId(parentRunId) || parentRunId === plan.runId)) {
    throw Error("Invalid parentRunId");
  }
  if (round > 1 && !validRunId(parentRunId)) throw Error("Follow-up review round requires a valid parentRunId");
  const override = typeof roundOverrideReason === "string" ? roundOverrideReason.trim() : "";
  if (round > max && !override) throw Error("BLOCKED: review round limit reached");
  return {
    reviewRound: round,
    maxReviewRounds: max,
    ...parentRunId ? { parentRunId } : {},
    ...override ? { roundOverrideReason: override } : {}
  };
}
function context(state) {
  const blocked2 = state.progress.find((entry2) => entry2.taskId === "slice" && entry2.blocked);
  if (blocked2) throw Error("BLOCKED: " + (blocked2.reason || "task retry limit"));
  const { goal, criteria, delivery, route, status, decisions: decisions2 } = state.alignment;
  if (status !== "READY") throw Error("Requires an aligned demand");
  preparedRevision(state);
  return [
    route === "short" ? "Contrato local v1. " + goal : goal + " Leia os documentos aprovados: " + state.documents.join(", "),
    "Aceite: " + criteria.join(" / "),
    delivery === "git" ? "O respons\xE1vel pela entrega Git receber\xE1 o resultado local." : "Entrega local.",
    ...decisions2.map(({ question, answer }) => `Decis\xE3o registrada para \u201C${question}\u201D
${answer}`),
    "Plano: RED, revis\xE3o do teste, GREEN, revis\xE3o por eixos e valida\xE7\xE3o. C\xF3digo: " + state.sources.join(", "),
    "Execute node --test " + state.tests.join(" ") + " no diret\xF3rio atual."
  ].join("\n");
}
function verifyProof(state, phase, identityJobs) {
  const proof = state[phase.toLowerCase()];
  const job = state.jobs.findLast((j) => j.phase === phase);
  if (!proof || !job?.valid || !hasExecutionProof(state, job, identityJobs) || job.state !== "completed" || job.result?.status !== phase || job.output !== proof.revision || job.executionId !== proof.author || job.assignmentId !== proof.assignmentId)
    throw Error("Invalidated " + phase + " proof");
}
var validRunId, positiveInt;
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
    validRunId = (value) => typeof value === "string" && /^[a-zA-Z0-9][\w.-]{0,100}$/.test(value);
    positiveInt = (value) => Number.isSafeInteger(value) && value > 0;
  }
});

// core/wave.mjs
function checkSlice(state) {
  if (state.progress.some((p) => p.blocked)) throw Error("Blocked task");
  context(state);
  verifyProof(state, "RED");
  verifyProof(state, "GREEN");
  const current = captureInventory(state.root);
  if (state.green.revision !== current.digest || JSON.stringify(delta(state.baseline, current)) !== JSON.stringify(state.files) || state.files.some((file) => ![...state.sources, ...state.tests, ...state.documents ?? []].includes(file)))
    throw Error("Stale revision or unexpected delta");
  return current.digest;
}
function integratedRevision(state) {
  const revision = checkSlice(state);
  if (state.integration.revision !== revision) throw Error("Integration required");
  return revision;
}
function blockedReaderResult(job, revision) {
  return job?.state === "completed" && job.executionId && job.revision === revision && job.output === revision && job.delta.length === 0 && job.result?.assignment === job.assignmentId && job.result?.revision === revision && job.result.status === "BLOCKED" && Array.isArray(job.result.findings) && job.result.findings.length === 0;
}
function accessUnavailableResult(job, revision) {
  const prefix = "ACCESS_UNAVAILABLE:";
  const evidence3 = job?.result?.evidence;
  return blockedReaderResult(job, revision) && typeof evidence3 === "string" && evidence3.startsWith(prefix) && Boolean(evidence3.slice(prefix.length).trim());
}
function accessUnavailable(job, revision) {
  return job?.valid && accessUnavailableResult(job, revision);
}
function validationPassed(job) {
  if (job?.valid && job.result?.status === "PASS") {
    try {
      return checkGates(readGates(job.result));
    } catch {
    }
  }
  return false;
}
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
function reportView(snapshot2) {
  const s = snapshot2.value;
  if (s.delivery) ensure(s.finished && s.phase === "closed" && digest2(receipt2(s)) === digest2(s.delivery), conflict2);
  return describe(snapshot2);
}
function describe({ value: s, version: version3 }) {
  const pending = [...s.pending, ...s.jobs.filter(active).map((j) => ({ kind: "attempt", id: j.assignmentId, reason: j.state }))];
  for (const j of s.jobs) {
    if (last(s, j.routingKey, j.sliceId) !== j || j.stale) continue;
    if (j.state === "absent" || j.sliceId === "global" && j.diagnostic)
      pending.push({ kind: "attempt", id: j.assignmentId, reason: j.diagnostic?.failureKind ?? "absent" });
  }
  return {
    runId: s.runId,
    generation: version3,
    phase: s.phase,
    capacity: s.scheduler.capacity,
    occupied: s.jobs.filter(active).length,
    remaining: s.limit - s.jobs.length,
    pending,
    slices: s.slices.map(({ id: id3, state, reason }) => {
      const j = last(s, "RED", id3);
      return { id: id3, state, reason, ...state === "redReview" && { assignmentId: j.assignmentId, proofDigest: j.proofDigest } };
    }),
    nextAction: s.refutation ? "blocked" : s.delivery ? "done" : s.finished ? "blocked" : s.alignment.status === "BLOCKED" ? "answer" : s.pending.length || s.jobs.some(active) ? "wave resume" : pending.some((p) => p.reason === "absent") ? "retry-absent" : pending.some((p) => p.reason === "QUALITY_BLOCKED") || interrupted(s) && ["stale", "green"].includes(rowFor(s, interrupted(s).sliceId).state) || s.reopening && last(s, s.reopening.firstPhase, s.reopening.sliceId)?.assignmentId === s.reopening.previousAssignmentId ? "request" : pending.length ? "blocked" : s.slices.some((r) => r.state === "redReview") ? "accept" : s.slices.some((r) => r.state === "blocked") ? "request" : s.phase === "promotion" ? "promote" : "wave next"
  };
}
function checkOpinions(state) {
  const reports = reviews.map((k) => last(state, k));
  ensure(reports.every((j) => passed(j) && j.output === state.current.digest && j.revision === state.current.digest && j.result.status === "PASS"), conflict2);
  const result = checkReview({
    revision: state.current.digest,
    files: state.files,
    authors: state.jobs.filter((j) => j.executionId && j.writes.length).map(executionKey),
    assignments: reports.map(({ assignmentId: assignmentId2, axis, role }) => ({ assignmentId: assignmentId2, axis, role, files: state.files })),
    returns: reports.map((j) => ({ ...j.result, assignmentId: j.assignmentId, executionId: executionKey(j) }))
  });
  ensure(result.ok, conflict2);
  return result.findings;
}
function checkIntegration(state, allowReaders = false) {
  const revision = state.current.digest;
  const final = state.waves.at(-1);
  ensure(!state.refutation && state.slices.every((s) => s.state === "integrated") && !state.jobs.some((j) => active(j) && !(allowReaders && globalProofs.includes(j.routingKey))) && final?.integrated && final.proof.revision === revision && state.tests.every((f) => final.proof.tests[f] === state.current.files[f]) && digest2(changes(state.baseline, state.current)) === digest2(state.files) && state.files.every((f) => allWrites(state).includes(f) && state.current.files[f]), conflict2);
  if (state.routing.route === "full") {
    const draft = last(state, "draft");
    const prepared = draft?.receipt?.output ?? draft?.output;
    ensure(passed(draft) && draft.revision === state.baseline.digest && state.documents.every((f) => state.current.files[f]) && ["requirements", "architecture"].every((k) => {
      const reader = last(state, k);
      return passed(reader) && reader.revision === prepared && reader.output === prepared && reader.result.status === "COMPLETE" && digest2(reader.result.sources) === digest2(state.documents) && state.documents.every((f) => reader.base.files[f] === state.current.files[f]);
    }), conflict2);
  }
  for (const s of state.slices) {
    const red = last(state, "RED", s.id), green = last(state, "GREEN", s.id);
    ensure(passed(red) && passed(green) && red.acceptance?.proofDigest === red.proofDigest && Object.entries(red.proof.tests).every(([f, h]) => state.current.files[f] === h), conflict2);
  }
}
function receipt2(state) {
  checkIntegration(state);
  const revision = state.current.digest;
  const findings = checkOpinions(state);
  const validator = last(state, "validate");
  ensure(passed(validator) && validator.revision === revision && validator.output === revision && validator.result.status === "PASS" && !validator.result.findings?.length, conflict2);
  const gates = readGates(validator.result);
  ensure(checkGates(gates), conflict2);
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
var conflict2, rowFor, currentWave, passed, allWrites;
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
    conflict2 = "INTEGRATION_CONFLICT";
    rowFor = (state, id3) => state.slices.find((s) => s.id === id3);
    currentWave = (state) => state.waves.find((w) => !w.integrated);
    passed = (j) => j?.valid && !j.stale && j.state === "completed";
    allWrites = (state) => [...state.tests, ...state.sources, ...state.documents];
  }
});

// core/progress-projection.mjs
import { createHmac } from "node:crypto";
import { lstatSync, realpathSync } from "node:fs";
import { isAbsolute as isAbsolute2 } from "node:path";
function projectedJobStatus(value, job) {
  if (!job) return "pending";
  if (!matchesStageOrigin(value, job)) return "unconfirmed";
  if (job.state === "intent" || job.state === "unknown") return "uncertain";
  if (job.executionProof?.invalidated === true || terminal(job) && settled(job)) return "invalid";
  switch (job.state) {
    case "active":
    case "completed":
    case "failed":
      return job.state;
    case "absent":
      try {
        checkAbsence(value, job, "ROUTING_COLLECTION_INCONCLUSIVE");
        return "absent";
      } catch {
        return "unconfirmed";
      }
    default:
      return "unconfirmed";
  }
}
function projection2(snapshot2) {
  const { value, version: version3 } = snapshot2;
  const stages2 = Object.fromEntries(routingStageKeys.map((key) => [key, projectedJobStatus(value, latestStageJob(value, key))]));
  return { version: 1, revision: version3, stages: stages2, promotion: value.delivery ? "recorded" : "pending" };
}
function confirmProgressDirectory(path12, identity5) {
  if (typeof path12 !== "string" || !isAbsolute2(path12) || process.platform === "win32" && !/^[a-z]:\\/i.test(path12) || !Array.isArray(identity5) || identity5.length !== 2 || realpathSync(path12) !== path12)
    throw Error(unavailable2);
  const stat2 = lstatSync(path12, { bigint: true });
  if (!stat2.isDirectory() || !stat2.ino || String(stat2.dev) !== identity5[0] || String(stat2.ino) !== identity5[1])
    throw Error(unavailable2);
}
function progressPublisher(progress) {
  const { scopeKey, destination } = progress ?? {};
  if (!(scopeKey instanceof Uint8Array) || scopeKey.byteLength !== 32 || typeof destination?.upsert !== "function") return;
  const secret = Buffer.from(scopeKey);
  const hmac = (input) => createHmac("sha256", secret).update(input).digest("hex");
  const runKey = hmac("fabrica-progress-run-v1");
  return (run, previous, saved) => {
    try {
      const before = previous.version && projection2(previous);
      const result = projection2(saved);
      let transition;
      if (!before) transition = "opened";
      else if (before.promotion === "pending" && result.promotion === "recorded") transition = "promoted";
      else if (routingStageKeys.some((key2) => {
        const prior = latestStageJob(previous.value, key2);
        const next = latestStageJob(saved.value, key2);
        if (before.stages[key2] !== result.stages[key2]) return true;
        if (!next || prior?.assignmentId === next.assignmentId || !matchesStageOrigin(saved.value, next))
          return false;
        const history2 = routingAttempts(saved.value, next);
        return history2.at(-1) === next && history2.at(-2)?.assignmentId === prior?.assignmentId;
      })) transition = "stage-changed";
      if (!transition) return;
      confirmRouting(run, saved.version);
      const key = hmac(JSON.stringify(["fabrica-progress-event-v1", runKey, transition, result.revision]));
      Promise.resolve(destination.upsert({ ...result, runKey, key, transition })).catch(() => {
      });
    } catch {
    }
  };
}
var routingStageKeys, latestStageJob, unavailable2;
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
    latestStageJob = (state, key) => state.jobs.findLast((job) => job.routingKey === key);
    unavailable2 = "PROGRESS_UNAVAILABLE";
  }
});

// core/store.mjs
import fs10 from "node:fs";
import path8 from "node:path";
import { hash as hash5 } from "node:crypto";
import { isDeepStrictEqual as isDeepStrictEqual7 } from "node:util";
function isSlice(state) {
  if ([3, 4].includes(state.routing?.version)) return true;
  const { root, baseline, alignment, tests, sources, documents = [], tasks } = state;
  if (typeof root !== "string" || !baseline?.files || !alignment || !Array.isArray(tests) || !tests.length || !Array.isArray(sources) || !sources.length || !Array.isArray(documents) || !Array.isArray(tasks)) return false;
  const scope3 = [...tests, ...sources, ...documents];
  return tasks.some((task) => task?.taskId === "slice" && task.cwd === root && Array.isArray(task.writes) && task.writes.length === scope3.length && scope3.every((file, index) => task.writes[index] === file));
}
function inspectDirectory(directory3) {
  const stat2 = fs10.lstatSync(directory3, { bigint: true });
  if (!stat2.isDirectory() || stat2.isSymbolicLink() || path8.relative(directory3, fs10.realpathSync(directory3))) {
    throw Error(`checkpoint path must be a real directory: ${directory3}`);
  }
  return stat2;
}
function findEntry(parent, name, relative2) {
  const absolute = path8.join(parent, name);
  const aliases = fs10.readdirSync(parent).filter((entry2) => entry2.toLowerCase() === name.toLowerCase());
  if (!aliases.length && !fs10.lstatSync(absolute, { throwIfNoEntry: false })) return;
  if (aliases.length !== 1 || aliases[0] !== name) throw Error(`noncanonical path: ${relative2}`);
  return absolute;
}
function findDirectory(parent, name, create = false) {
  const directory3 = findEntry(parent, name, path8.join(parent, name));
  if (!directory3) {
    if (!create) return;
    try {
      fs10.mkdirSync(path8.join(parent, name), { mode: 448 });
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
    const directory4 = findDirectory(parent, name);
    if (!directory4) throw Error(`checkpoint directory disappeared: ${name}`);
    return directory4;
  }
  return { directory: directory3, identity: inspectDirectory(directory3) };
}
function findParent(root, parts, create) {
  let parent = root;
  for (const part of parts) {
    const location = findDirectory(parent, part, create);
    if (!location) return;
    parent = location.directory;
  }
  return parent;
}
function operationalDirectory(root, parts, expectedRoot) {
  let directory3 = root;
  let identity5;
  const stat2 = fs10.lstatSync(root, { bigint: true });
  if (!stat2.isDirectory() || expectedRoot && !sameDirectory(stat2, expectedRoot)) throw Error("invalid operational root");
  const entries = [[root, stat2]];
  for (const part of parts) {
    const entry2 = findEntry(directory3, part, part);
    if (!entry2) {
      inspectDirectory(directory3);
      return;
    }
    identity5 = fs10.lstatSync(entry2, { bigint: true });
    if (!identity5.isDirectory() || identity5.isSymbolicLink()) throw Error("invalid operational directory");
    entries.push([entry2, identity5]);
    directory3 = entry2;
  }
  if (path8.relative(directory3, fs10.realpathSync(directory3))) throw Error("noncanonical operational directory");
  return { directory: directory3, identity: identity5, entries };
}
function samePath(before, after) {
  return after && before.entries.length === after.entries.length && before.entries.every(([name, stat2], i) => name === after.entries[i][0] && sameDirectory(stat2, after.entries[i][1]));
}
function scopedFile(root, file, createParents = false) {
  const parts = file.split("/");
  if (!parts.every(portableSegment)) throw Error(`invalid portable path: ${file}`);
  const name = parts.pop();
  const parent = parts.length && !createParents ? operationalDirectory(root, parts)?.directory : findParent(root, parts, createParents);
  if (!parent) return;
  const existing = findEntry(parent, name, file);
  const stat2 = existing && fs10.lstatSync(existing, { bigint: true });
  if (stat2 && (!stat2.isFile() || stat2.nlink !== 1n || path8.relative(existing, fs10.realpathSync(existing)))) {
    throw Error(`not a canonical single regular file: ${file}`);
  }
  return { absolute: path8.join(parent, name), stat: stat2 };
}
function checkSlicePaths(root, files) {
  const prefixes = /* @__PURE__ */ new Map();
  for (const file of files) {
    scopedFile(root, file);
    const parts = file.split("/");
    let prefix = parts[0];
    for (let index = 0; index < parts.length; index++) {
      if (index > 0) prefix += `/${parts[index]}`;
      const key = prefix.toLowerCase();
      const isFile = index === parts.length - 1;
      const previous = prefixes.get(key);
      if (previous && (previous.prefix !== prefix || previous.isFile !== isFile)) {
        throw Error(`Invalid scope: conflicting path prefix ${prefix} (previously ${previous.prefix})`);
      }
      prefixes.set(key, { prefix, isFile });
    }
  }
}
function syncDirectory(directory3) {
  if (process.platform === "win32") return;
  const descriptor = fs10.openSync(directory3, "r");
  try {
    fs10.fsyncSync(descriptor);
  } finally {
    fs10.closeSync(descriptor);
  }
}
function jsonValue(_key, value) {
  if (value === null || typeof value === "string" || typeof value === "boolean" || Number.isFinite(value)) return value;
  if (typeof value === "object" && (Array.isArray(value) || [Object.prototype, null].includes(Object.getPrototypeOf(value))) && !Object.getOwnPropertySymbols(value).length) {
    return value;
  }
  throw Error("checkpoint requires a JSON value");
}
function encodeCheckpoint(runId, version3, value) {
  const schemaVersion = isRouted(value) ? 2 : 1;
  const body = JSON.parse(JSON.stringify({ schemaVersion, runId, version: version3, value }, jsonValue));
  return { ...body, checksum: sha256(JSON.stringify(body)) };
}
function latestVersion(directory3) {
  const versions = [];
  for (const entry2 of fs10.readdirSync(directory3, { withFileTypes: true })) {
    if (entry2.isDirectory() && /^\.pending-[a-zA-Z0-9]{6}$/.test(entry2.name)) continue;
    const version3 = Number(entry2.name);
    if (!entry2.isDirectory() || !Number.isSafeInteger(version3) || version3 < 1 || String(version3) !== entry2.name) {
      throw Error(`invalid checkpoint entry: ${entry2.name}`);
    }
    versions.push(version3);
  }
  versions.sort((a, b) => a - b);
  if (versions.some((version3, index) => version3 !== index + 1)) throw Error("checkpoint history has missing versions");
  return versions.length;
}
function decodeCheckpoint(bytes, runId, version3, root, validated) {
  if (validated?.version === version3 && validated.bytes.equals(bytes))
    return { version: version3, value: JSON.parse(decoder3.decode(bytes)).value };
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
    if (Object.keys(record2).length !== 5 || schemaVersion !== (isRouted(value) ? 2 : 1) || recordedRun !== runId || recordedVersion !== version3 || !Object.hasOwn(record2, "value") || checksum !== sha256(JSON.stringify(body))) {
      throw Error("checkpoint metadata or checksum mismatch");
    }
    if (routed) validateRoutingCheckpoint(value, root, runId);
    if ([3, 4].includes(value?.routing?.version)) {
      const { integrity, ...contents } = value;
      if (contents.generation !== version3 || integrity !== sha256(JSON.stringify(contents))) throw Error();
    }
    return { version: version3, value };
  } catch (error) {
    if (routed) throw routingError("ROUTING_CHECKPOINT_INVALID");
    throw Error(`corrupt checkpoint ${version3}: ${error.message}`, { cause: error });
  }
}
function staleVersion(expectedVersion, actualVersion) {
  return Object.assign(Error(`stale checkpoint version: expected ${expectedVersion}, current ${actualVersion}`), {
    code: "CHECKPOINT_STALE_VERSION"
  });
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
    const changed = before && !isDeepStrictEqual7(before.jobs, current.jobs) && (current.routing.parallelism.workspace === "shared" || current.jobs.some((j, i) => j.state !== before.jobs[i]?.state || !isDeepStrictEqual7(j.startSettled, before.jobs[i]?.startSettled) || !isDeepStrictEqual7(j.absenceProof, before.jobs[i]?.absenceProof) || !isDeepStrictEqual7(j.diagnostic, before.jobs[i]?.diagnostic)));
    return { valid: false, confirmed: changed ? void 0 : before, positions };
  }
  function ensureReinstated() {
    if (!before || !isDeepStrictEqual7(facts(before), facts(current))) throw Error();
  }
}
function checkTransition(prior, current, parent) {
  if (![3, 4].includes(current.routing.version) || current.previous !== (prior?.integrity ?? null))
    throw routingError("ROUTING_CHECKPOINT_INVALID");
  if (!prior) return journalEvidence(void 0, current);
  if (prior.routing.digest !== current.routing.digest || prior.baseline.digest !== current.baseline.digest || prior.jobs.length > current.jobs.length || prior.jobs.some((j, i) => {
    const next = current.jobs[i];
    return j.assignmentId !== next.assignmentId || j.correlation !== next.correlation || j.revision !== next.revision || j.executionId && next.executionId !== j.executionId || j.responseDigest && (next.responseDigest !== j.responseDigest || next.observedState !== j.observedState || j.output && next.output !== j.output || !isDeepStrictEqual7(j.delta, next.delta)) || j.conflictDigest && next.conflictDigest !== j.conflictDigest || j.resultDigest && next.resultDigest !== j.resultDigest || j.proofDigest && next.proofDigest !== j.proofDigest || j.acceptanceDigest && next.acceptanceDigest !== j.acceptanceDigest || j.refuted && !isDeepStrictEqual7(j.refuted, next.refuted);
  })) throw routingError("ROUTING_CHECKPOINT_INVALID");
  return journalEvidence(parent, current);
}
function readPinned(folder, name, dir, scratch) {
  const file = path8.join(folder, name);
  if (!dir.isDirectory() || dir.isSymbolicLink()) throw Error();
  function checkPath() {
    const parent = fs10.lstatSync(folder, { bigint: true });
    if (!parent.isDirectory() || !sameDirectory(dir, parent) || !findEntry(folder, name, file)) throw Error();
  }
  const named = fs10.lstatSync(file, { bigint: true });
  if (!named.isFile() || named.nlink !== 1n) throw Error();
  if (!scratch) {
    checkPath();
    if (path8.relative(file, fs10.realpathSync(file))) throw Error();
  }
  const fd = fs10.openSync(file, fs10.constants.O_RDONLY | (fs10.constants.O_NOFOLLOW ?? 0) | (fs10.constants.O_NONBLOCK ?? 0));
  try {
    const start = fs10.fstatSync(fd, { bigint: true });
    if (!start.isFile() || start.nlink !== 1n || !sameDirectory(named, start)) throw Error();
    let bytes;
    if (!scratch) {
      checkPath();
      const live = fs10.lstatSync(file, { bigint: true });
      if (!live.isFile() || live.nlink !== 1n || !sameDirectory(start, live)) throw Error();
      bytes = fs10.readFileSync(fd);
      const after = fs10.fstatSync(fd, { bigint: true });
      if (!sameDirectory(start, after) || after.nlink !== 1n || after.size !== start.size || after.mtimeNs !== start.mtimeNs || after.ctimeNs !== start.ctimeNs) throw Error();
      checkPath();
    } else if (start.size <= 1048576n) {
      const size2 = Number(start.size);
      if (!scratch.bytes || scratch.bytes.length < size2) scratch.bytes = Buffer.allocUnsafe(Math.max(size2, 65536));
      bytes = scratch.bytes.subarray(0, size2);
      for (let offset = 0; offset < size2; ) {
        const count = fs10.readSync(fd, bytes, offset, size2 - offset);
        if (!count) throw Error();
        offset += count;
      }
    } else bytes = fs10.readFileSync(fd);
    const end = fs10.lstatSync(file, { bigint: true });
    if (!end.isFile() || end.nlink !== 1n || !sameDirectory(start, end) || start.size !== BigInt(bytes.length) || start.size !== end.size || start.mtimeNs !== end.mtimeNs || start.ctimeNs !== end.ctimeNs || !sameDirectory(dir, fs10.lstatSync(folder, { bigint: true }))) throw Error();
    return { bytes, identity: fileId(dir) + "/" + fileId(end) };
  } finally {
    fs10.closeSync(fd);
  }
}
function generationFile(directory3, n, scratch) {
  const folder = path8.join(directory3, String(n));
  return readPinned(folder, checkpointName, fs10.lstatSync(folder, { bigint: true }), scratch);
}
function freezeFrame(value) {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) freezeFrame(child);
    Object.freeze(value);
  }
  return value;
}
function verifyChain(location, root, runId, snapshot2, bytes, openedIdentity, monitor, recordedRoot = root) {
  const { version: version3, value } = snapshot2;
  const history2 = historyFor(location);
  const chain = history2.signatures;
  const scratch = monitor ? void 0 : {};
  if (chain.length > version3) throw Error();
  function matches2(n, identity6, bytes2) {
    const cached = chain[n - 1];
    if (!cached) return false;
    if (cached.identity !== identity6 || !(cached.bytes ? cached.bytes.equals(bytes2) : cached.hash === sha256(bytes2)))
      throw Error();
    return true;
  }
  function append(current, identity6, bytes2) {
    const proof = checkTransition(history2.tip, current, history2.proof);
    if (current.routing.rule === 2) {
      const added = verifyFactStep(history2.tip, current, history2.seen);
      for (const [key, fact] of added) history2.seen.set(key, fact);
      history2.rows.push(current.transition);
    }
    history2.proof = proof;
    history2.tip = current;
    if (bytes2.length <= history2.remaining) {
      chain.push({ identity: identity6, bytes: Buffer.from(bytes2) });
      history2.remaining -= bytes2.length;
    } else chain.push({ identity: identity6, hash: sha256(bytes2) });
  }
  for (let n = 1; n < version3; n++) {
    const entry2 = monitor && n === 1 ? monitor.opening : generationFile(location.directory, n, scratch);
    if (!matches2(n, entry2.identity, entry2.bytes)) {
      const current = decodeCheckpoint(entry2.bytes, runId, n, recordedRoot).value;
      append(current, entry2.identity, entry2.bytes);
      if (monitor?.yieldAfter?.()) throw monitorError("YIELD");
    }
    if (monitor?.frames) {
      const signature = chain[n - 1];
      let frame = signature.frame?.deref();
      if (!frame) {
        frame = freezeFrame({ version: n, value: JSON.parse(decoder3.decode(entry2.bytes)).value });
        signature.frame = new WeakRef(frame);
      }
      monitor.frames.push(frame);
    }
  }
  const folder = path8.join(location.directory, String(version3));
  const identity5 = fileId(fs10.lstatSync(folder, { bigint: true })) + "/" + fileId(fs10.lstatSync(path8.join(folder, checkpointName), { bigint: true }));
  if (openedIdentity && identity5 !== openedIdentity) throw Error();
  if (!matches2(version3, identity5, bytes)) append(JSON.parse(decoder3.decode(bytes)).value, identity5, bytes);
  const after = operationalDirectory(root, [".factory", "runs", runId, "checkpoints"]);
  if (!samePath(location, after)) throw Error();
  evidence2.set(value, history2.proof);
  return history2;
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
  if (typeof root !== "string" || !path8.isAbsolute(root) || path8.resolve(root) !== root)
    throw monitorError("INVALID");
  const stat2 = fs10.lstatSync(root, { bigint: true, throwIfNoEntry: false });
  if (!stat2) return;
  if (!stat2.isDirectory() || stat2.isSymbolicLink() || !stat2.ino || fs10.realpathSync(root) !== root)
    throw monitorError("INVALID");
  return stat2;
}
function listRunIds(root) {
  try {
    const identity5 = monitorRoot(root);
    if (!identity5) return [];
    const parts = [".factory", "runs"];
    const parent = operationalDirectory(root, parts, identity5);
    if (!parent) return [];
    const ids2 = [];
    for (const name of fs10.readdirSync(parent.directory)) {
      if (!isPortableRunId(name)) continue;
      try {
        const child = operationalDirectory(parent.directory, [name, "checkpoints"], parent.identity);
        if (!child) continue;
        const published = fs10.readdirSync(child.directory).some((entry2) => /^[1-9]\d*$/.test(entry2));
        if (published && samePath(child, operationalDirectory(parent.directory, [name, "checkpoints"], parent.identity)))
          ids2.push(name);
      } catch {
      }
    }
    if (!samePath(parent, operationalDirectory(root, parts, identity5))) throw monitorError("UNSTABLE");
    return ids2.sort();
  } catch (error) {
    throw readError(error);
  }
}
function publication(root, runId, expectedRoot) {
  if (!isPortableRunId(runId)) throw monitorError("INVALID");
  const identity5 = monitorRoot(root);
  if (expectedRoot && (!identity5 || !sameDirectory(expectedRoot, identity5))) throw monitorError("INVALID");
  if (!identity5) return null;
  const parts = [".factory", "runs", runId, "checkpoints"];
  const location = operationalDirectory(root, parts, identity5);
  if (!location) return null;
  const { directory: directory3, entries } = location;
  const generation = latestVersion(directory3);
  if (!generation) return null;
  const opening = generationFile(directory3, 1);
  const tip = generation === 1 ? opening : generationFile(directory3, generation);
  const after = operationalDirectory(root, parts, identity5);
  if (!samePath(location, after) || latestVersion(directory3) !== generation) throw monitorError("UNSTABLE");
  const physical = entries.map(([, stat2]) => fileId(stat2));
  const edition = sha256(JSON.stringify([physical, opening.identity, sha256(opening.bytes)]));
  const stamp = {
    directory: directory3,
    identity: edition,
    generation,
    tip: sha256(JSON.stringify([edition, generation, tip.identity, sha256(tip.bytes)]))
  };
  return { location, stamp, opening, tip };
}
function readMovedDelivery(root, runId) {
  const { location, stamp, tip } = publication(root, runId);
  const recordedRoot = JSON.parse(decoder3.decode(tip.bytes)).value.root;
  if (recordedRoot === root || !path8.isAbsolute(recordedRoot) || path8.resolve(recordedRoot) !== recordedRoot)
    throw Error("RECOVERY_REQUIRED");
  const snapshot2 = decodeCheckpoint(tip.bytes, runId, stamp.generation, recordedRoot);
  const state = snapshot2.value;
  if (![3, 4].includes(state.routing?.version) || state.routing.rule !== 2 || !state.delivery || !state.finished || state.phase !== "closed" || state.pending.length) throw Error("RECOVERY_REQUIRED");
  confirmProgressDirectory(root, state.rootId);
  const history2 = verifyChain(location, root, runId, snapshot2, tip.bytes, tip.identity, void 0, recordedRoot);
  if (!history2.proof.valid || !isDeepStrictEqual7(history2.tip, state) || !isDeepStrictEqual7(publication(root, runId)?.stamp, stamp)) throw Error("RECOVERY_REQUIRED");
  return snapshot2;
}
function openRun(root, runId, options2 = void 0) {
  if (!isPortableRunId(runId)) {
    throw Error("invalid run ID");
  }
  if (typeof root !== "string" || !root.trim()) throw Error("project root required");
  const projectRoot2 = path8.resolve(root);
  const rootIdentity = inspectDirectory(projectRoot2);
  let publish3;
  try {
    publish3 = progressPublisher(options2?.progress);
  } catch {
  }
  function checkpointDirectory(create = false) {
    const parts = [".factory", "runs", runId, "checkpoints"];
    if (verified) {
      const existing = operationalDirectory(projectRoot2, parts, rootIdentity);
      if (existing || !create) return existing;
    }
    const root2 = inspectDirectory(projectRoot2);
    if (!sameDirectory(rootIdentity, root2)) throw Error("project root identity changed");
    const entries = [[projectRoot2, root2]];
    let location = { directory: projectRoot2 };
    for (const name of parts) {
      location = findDirectory(location.directory, name, create);
      if (!location) return;
      entries.push([location.directory, location.identity]);
    }
    return { ...location, entries };
  }
  let verified, history2, lastSaved;
  const observed = /* @__PURE__ */ new Set();
  let published;
  function read2() {
    for (let attempt = 0; ; attempt++) {
      const location = checkpointDirectory();
      const version3 = location ? latestVersion(location.directory) : 0;
      if (!version3) return { version: 0, value: null };
      const file = path8.join(location.directory, String(version3), checkpointName);
      let bytes, openedIdentity;
      try {
        if (verified) {
          const tip = generationFile(location.directory, version3);
          bytes = tip.bytes;
          openedIdentity = tip.identity;
        } else bytes = readQualityFile(projectRoot2, path8.relative(projectRoot2, file).split(path8.sep).join("/"));
      } catch (error) {
        if (attempt < 3 && error.message.startsWith("path identity changed:")) continue;
        throw Object.assign(routingError("ROUTING_CHECKPOINT_INVALID"), { cause: error });
      }
      const snapshot2 = decodeCheckpoint(bytes, runId, version3, projectRoot2, published ?? verified);
      if ([3, 4].includes(snapshot2.value?.routing?.version)) {
        try {
          history2 = verifyChain(location, projectRoot2, runId, snapshot2, bytes, openedIdentity);
        } catch {
          throw routingError("ROUTING_CHECKPOINT_INVALID");
        }
        verified = { version: version3, bytes };
        published = void 0;
      }
      return snapshot2;
    }
  }
  function transitions(snapshot2) {
    const tip = read2();
    if (tip.value?.routing?.rule !== 2 || !history2?.proof.valid || !isDeepStrictEqual7(tip, snapshot2) || history2.rows.length !== tip.version || latestVersion(checkpointDirectory().directory) !== tip.version)
      throw routingError("ROUTING_CHECKPOINT_INVALID");
    return structuredClone(history2.rows);
  }
  function checkOpening(staging) {
    const folder = operationalDirectory(projectRoot2, [".factory", "runs", runId], rootIdentity);
    if (!folder && !staging) return;
    const location = checkpointDirectory();
    const entries = location ? fs10.readdirSync(location.directory) : [];
    if (!fs10.readdirSync(folder.directory).every((name) => name === "checkpoints") || !isDeepStrictEqual7(entries, staging ? [path8.basename(staging)] : [])) throw Error("RECOVERY_REQUIRED");
  }
  function save2(value, expectedVersion, { facts: facts2 = [], beforePublish } = {}) {
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 0 || expectedVersion === Number.MAX_SAFE_INTEGER) {
      throw Error("invalid expected checkpoint version");
    }
    const current = read2();
    if (current.version !== expectedVersion) throw staleVersion(expectedVersion, current.version);
    if (expectedVersion === 0 && value && isSlice(value) && (value.runId !== runId || path8.resolve(value.root) !== projectRoot2)) throw Error("slice checkpoint target mismatch");
    const version3 = expectedVersion + 1;
    if ([3, 4].includes(value?.routing?.version)) {
      const { integrity, ...contents } = value;
      contents.generation = version3;
      contents.previous = current.value?.integrity ?? null;
      if (contents.routing.rule === 2) {
        try {
          if (current.version) {
            if (!contents.transition || !isDeepStrictEqual7(contents.transition, history2.rows[value.generation - 1]))
              throw Error();
          } else if (Object.hasOwn(contents, "transition")) throw Error();
          contents.transition = checkpointTransition(
            current.value,
            contents,
            facts2,
            history2?.seen ?? /* @__PURE__ */ new Map(),
            lastSaved === current.value?.integrity ? observed : void 0
          );
        } catch {
          throw routingError("ROUTING_CHECKPOINT_INVALID");
        }
      } else if (facts2.length) throw routingError("ROUTING_CHECKPOINT_INVALID");
      value = { ...contents, integrity: sha256(JSON.stringify(contents)) };
    }
    if (current.version && (isRouted(current.value) !== isRouted(value) || current.value?.routing?.digest !== value?.routing?.digest)) throw routingError("ROUTING_CHECKPOINT_INVALID");
    const factory = [3, 4].includes(value?.routing?.version);
    if (!factory && isRouted(value)) validateRoutingCheckpoint(value, projectRoot2, runId);
    const record2 = encodeCheckpoint(runId, version3, value);
    const serialized = JSON.stringify(record2, null, factory ? 0 : 2) + "\n";
    const bytes = factory && Buffer.from(serialized);
    if (factory) {
      const candidate2 = decodeCheckpoint(bytes, runId, version3, projectRoot2).value;
      evidence2.set(record2.value, checkTransition(current.value, candidate2, evidence2.get(current.value)));
      if (candidate2.routing.rule === 2) {
        try {
          verifyFactStep(current.value, candidate2, history2?.seen ?? /* @__PURE__ */ new Map());
        } catch {
          throw routingError("ROUTING_CHECKPOINT_INVALID");
        }
      }
    }
    const { directory: directory3, identity: identity5 } = checkpointDirectory(true);
    const staging = fs10.mkdtempSync(path8.join(directory3, ".pending-"));
    const stagingIdentity = inspectDirectory(staging);
    const stagedFile = path8.join(staging, checkpointName);
    let written = false;
    let committed = false;
    try {
      const descriptor = fs10.openSync(stagedFile, "wx", 384);
      written = true;
      try {
        fs10.writeFileSync(descriptor, serialized);
        fs10.fsyncSync(descriptor);
      } finally {
        fs10.closeSync(descriptor);
      }
      syncDirectory(staging);
      const checked = checkpointDirectory();
      if (!checked || !sameDirectory(identity5, checked.identity) || !sameDirectory(stagingIdentity, inspectDirectory(staging))) {
        throw Error("checkpoint directory identity changed");
      }
      beforePublish?.(staging);
      try {
        fs10.renameSync(staging, path8.join(directory3, String(version3)));
      } catch (error) {
        const code = error?.code;
        const possibleCollision = code === "EEXIST" || code === "ENOTEMPTY" || process.platform === "win32" && code === "EPERM";
        if (!possibleCollision) throw error;
        const observed2 = read2();
        if (observed2.version >= version3) throw staleVersion(expectedVersion, observed2.version);
        throw error;
      }
      committed = true;
      for (let ancestor = directory3; ancestor !== projectRoot2; ancestor = path8.dirname(ancestor)) syncDirectory(ancestor);
      syncDirectory(projectRoot2);
    } finally {
      if (!committed && sameDirectory(stagingIdentity, inspectDirectory(staging))) {
        if (written) fs10.unlinkSync(stagedFile);
        fs10.rmdirSync(staging);
      }
    }
    const saved = { version: version3, value: record2.value };
    if (factory) {
      published = { version: version3, bytes };
      if (lastSaved !== current.value?.integrity) observed.clear();
      for (const f of record2.value.transition?.facts ?? []) {
        if (f.type === "active") observed.add(f.assignmentId);
        if (f.type === "gap" || f.type === "end") observed.delete(f.assignmentId);
        if (f.type === "interrupt") observed.clear();
      }
      lastSaved = record2.value.integrity;
    }
    if (isRouted(saved.value)) publish3?.({ confirm: confirm2 }, current, saved);
    return saved;
  }
  function confirm2(version3) {
    if (!Number.isSafeInteger(version3) || version3 < 1) throw Error("invalid checkpoint version");
    function directories() {
      if (verified) {
        const location2 = operationalDirectory(projectRoot2, [".factory", "runs", runId, "checkpoints", String(version3)], rootIdentity);
        if (!location2) throw Error("checkpoint directory missing");
        return location2.entries.reverse();
      }
      const location = checkpointDirectory();
      if (!location) throw Error("checkpoint directory missing");
      const entries = [[
        path8.join(location.directory, String(version3)),
        inspectDirectory(path8.join(location.directory, String(version3)))
      ]];
      for (let directory3 = location.directory; ; directory3 = path8.dirname(directory3)) {
        entries.push([directory3, inspectDirectory(directory3)]);
        if (directory3 === projectRoot2) return entries;
      }
    }
    const before = directories();
    const record2 = read2();
    if (record2.version !== version3) throw staleVersion(version3, record2.version);
    for (const [directory3] of before.slice(1)) syncDirectory(directory3);
    const current = read2();
    const after = directories();
    if (!isDeepStrictEqual7(record2, current) || after.some(([directory3, identity5], index) => directory3 !== before[index][0] || !sameDirectory(identity5, before[index][1])))
      throw Error("checkpoint changed during confirmation");
  }
  checkpointDirectory();
  return Object.defineProperties({ read: read2, save: save2, confirm: confirm2, transitions }, {
    checkOpening: { value: checkOpening },
    projectRoot: { value: projectRoot2 },
    runId: { value: runId }
  });
}
var sha256, sameDirectory, checkpointName, decoder3, unsafePathCharacters, windowsDeviceName, portableSegment, isPortableRunId, histories, fileId, evidence2, facts, monitorError;
var init_store = __esm({
  "core/store.mjs"() {
    init_quality();
    init_routing_config();
    init_progress_projection();
    init_routing_authority();
    init_factory_state();
    init_quality();
    sha256 = (value) => hash5("sha256", value, "hex");
    sameDirectory = (before, after) => before.dev === after.dev && before.ino === after.ino;
    checkpointName = "checkpoint.json";
    decoder3 = new TextDecoder("utf-8", { fatal: true });
    unsafePathCharacters = /[<>:"/\\|?*\x00-\x1f\x7f]/;
    windowsDeviceName = /^(?:con|prn|aux|nul|conin\$|conout\$|com[0-9¹²³]|lpt[0-9¹²³])(?: *\.|$)/i;
    portableSegment = (name) => name && name === name.trim() && !name.endsWith(".") && name.toLowerCase() !== ".git" && !unsafePathCharacters.test(name) && !windowsDeviceName.test(name);
    isPortableRunId = (value) => typeof value === "string" && Boolean(portableSegment(value));
    histories = /* @__PURE__ */ new Map();
    fileId = (s) => s.dev + ":" + s.ino;
    evidence2 = /* @__PURE__ */ new WeakMap();
    facts = ({ generation, previous, integrity, transition, ...state }) => state;
    monitorError = (code) => Object.assign(Error(code), { code });
  }
});

// core/selection.mjs
var init_selection = __esm({
  "core/selection.mjs"() {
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
function validateSpecialties(plan) {
  if (plan.specialties !== void 0 && (!Array.isArray(plan.specialties) || plan.specialties.some((key) => !specialties.has(key)))) throw Error("Invalid specialties");
}
function delta(base, after) {
  return [.../* @__PURE__ */ new Set([...Object.keys(base.files), ...Object.keys(after.files)])].filter((file) => base.files[file] !== after.files[file]).sort();
}
var specialties;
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
    specialties = /* @__PURE__ */ new Map([
      ["react-next", "tdd-orchestrator/references/react-next.md"],
      ["postgresql", "tdd-orchestrator/references/postgresql.md"]
    ]);
  }
});

// core/routing-history.mjs
function lastAssignment(state, key, legacyId) {
  if (!Object.hasOwn(state, "routing")) return state.jobs.find((job) => job.assignmentId === legacyId);
  return state.jobs.findLast((job) => job.routingKey === key && job.state !== "absent");
}
var init_routing_history = __esm({
  "core/routing-history.mjs"() {
  }
});

// core/planning.mjs
function documentation(plan, alignment) {
  const docs = plan.documents ?? [];
  if (!Array.isArray(docs) || docs.some((f) => typeof f !== "string" || !f.endsWith(".md"))) throw Error("Invalid documents");
  if (alignment.route === "short") {
    if (docs.length) throw Error("Use full route for SDD preparation");
  } else {
    const required = ["spec.md", "plan.md", "tasks.md", "contracts/interface-contract.md"];
    if (docs.length !== 5 || required.some((name, i) => !("/" + docs[i]).endsWith("/" + name)))
      throw Error("Expected spec, plan, tasks, contract and guide");
  }
  return docs;
}
function hasPlanningProof(state, job, identityJobs) {
  const sources = job?.result?.sources;
  return job?.valid && hasExecutionProof(state, job, identityJobs) && job.role === roles[job.routingKey ?? job.assignmentId] && job.result?.status === "COMPLETE" && Array.isArray(sources) && sources.length === state.documents.length && state.documents.every((path12) => sources.includes(path12));
}
function planningProof(state, step, identityJobs) {
  const job = lastAssignment(state, step, step);
  if (!hasPlanningProof(state, job, identityJobs)) throw Error("Incomplete planning proof: " + step);
  return job;
}
function preparedRevision(state, live = true, identityJobs) {
  if (state.alignment.route === "short") return state.baseline.digest;
  const [draft, ...readers] = planningSteps.map((step) => planningProof(state, step, identityJobs));
  const identities = new Set([draft, ...readers].map((j) => routedJob(j) ? executionKey(j) : j.executionId));
  const current = live ? captureInventory(state.root) : void 0;
  if (identities.size !== 3 || draft.revision !== state.baseline.digest || readers.some((job) => job.revision !== draft.output || job.output !== draft.output || current && state.documents.some((file) => !current.files[file] || current.files[file] !== job.base.files[file])))
    throw Error("Stale documentation or dependent review");
  return draft.output;
}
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
function stageRevision(state, key, live = false, identityJobs) {
  if (key === "draft") return state.baseline.digest;
  if (key === "requirements" || key === "architecture") return planningProof(state, "draft", identityJobs).output;
  if (key === "RED") return preparedRevision(state, live, identityJobs);
  if (key === "GREEN") {
    if (live) preparedRevision(state);
    verifyProof(state, "RED", identityJobs);
    return state.red.revision;
  }
  if (live) return integratedRevision(state);
  verifyProof(state, "RED", identityJobs);
  verifyProof(state, "GREEN", identityJobs);
  if (state.integration.revision === state.green.revision) return state.integration.revision;
}
function matchesStageOrigin(state, entry2) {
  try {
    const key = entry2.routingKey;
    checkStage(state, key, entry2);
    if (!validArchivedReceipt(state, entry2) || entry2.adapter !== (state.adapter ?? "paseo") || entry2.runId !== state.runId || entry2.cwd !== state.root) return false;
    const first = state.jobs.find((job) => job.routingKey !== void 0);
    return Boolean(first && ["adapter", "authority", "cwd", "workspaceId", "hostId", "dataClass"].every((field) => entry2[field] === first[field]));
  } catch {
    return false;
  }
}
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
function correctableTerminal(state, job, identityJobs) {
  if (!["completed", "failed"].includes(job.state) || job.error === "Conflicting terminal results" || !hasExecutionProof(state, job, identityJobs) || !hash(job.output) || !hash(job.responseDigest) || job.base?.digest !== job.revision || !Array.isArray(job.writes) || !Array.isArray(job.delta) || job.delta.some((file) => !job.writes.includes(file)) || job.delta.length === 0 !== (job.output === job.revision) || job.state === "completed" && !job.valid) return false;
  if (job.phase === "REVIEW") return job.output === job.revision && job.delta.length === 0 && accessUnavailable(job, job.revision);
  if (job.phase === "VALIDATE") return !validationPassed(job);
  return ["RED", "GREEN"].includes(job.phase) && job.error !== "Unexpected change" && state[job.phase.toLowerCase()]?.assignmentId !== job.assignmentId;
}
function validCharges(state, jobs, progress, complete, identityJobs) {
  const { reentryIds } = progress;
  if (!Array.isArray(reentryIds)) return false;
  let count = 0;
  const prior = /* @__PURE__ */ new Map();
  for (const entry2 of jobs) {
    const previous = prior.get(entry2.routingKey);
    if (previous && ["completed", "failed"].includes(previous.state)) {
      if (entry2.reentryId !== previous.assignmentId || reentryIds[count] !== previous.assignmentId || !correctableTerminal(state, previous, identityJobs) || !matchesStageOrigin(state, previous)) return false;
      count++;
    }
    if (entry2.attempt !== count) return false;
    prior.set(entry2.routingKey, entry2);
  }
  if (!complete) {
    const consumed = advanceTaskAttempt({ attempt: count, reentryIds: reentryIds.slice(0, count) }, { type: "collect" });
    return consumed.reentryIds.length === count;
  }
  if (!Number.isSafeInteger(progress.attempt)) return false;
  const checked = advanceTaskAttempt(progress, { type: "collect" });
  return checked.attempt === count && checked.reentryIds.length === count && (progress.blocked ?? false) === checked.blocked;
}
function checkRoutingChain(state, history2, job, code, { current = false, reserve: reserve2 = false } = {}) {
  const refuse = () => {
    throw routingError(code);
  };
  const first = history2[0];
  const original = history2.find((entry2) => entry2.assignmentId === job.assignmentId);
  const end = state.jobs.indexOf(original);
  const scope3 = current ? state.jobs : state.jobs.slice(0, end + 1);
  const scopedState = { ...state, jobs: scope3 };
  const jobs = scope3.filter((entry2) => entry2.taskId === job.taskId);
  const rows = state.progress.filter((entry2) => entry2.taskId === job.taskId);
  const complete = current || end === state.jobs.length - 1;
  try {
    if (end < 0 || rows.length !== 1 || !validCharges(scopedState, jobs, rows[0], complete, state.jobs)) refuse();
  } catch {
    refuse();
  }
  const badRevision = () => {
    throw routingError(reserve2 ? "ROUTING_STALE" : code);
  };
  let revision;
  try {
    revision = stageRevision(scopedState, job.routingKey, false, state.jobs);
  } catch {
    badRevision();
  }
  if (!revision) badRevision();
  let terminal2, previous;
  for (const entry2 of [...history2.slice(0, job.executionAttempt - 1), job]) {
    if (!matchesStageOrigin(scopedState, entry2) || !id(entry2.correlation) || state.jobs.filter((other) => other.correlation === entry2.correlation).length !== 1 || entry2.routingDecision.selected !== first.routingDecision?.selected || entry2.workspaceId !== first.workspaceId || entry2.hostId !== first.hostId || entry2.dataClass !== first.dataClass) refuse();
    if (entry2.revision !== revision) badRevision();
    if (terminal2) {
      if (entry2.reentryId !== terminal2.assignmentId || typeof entry2.retryReason !== "string" || !entry2.retryReason.trim() || entry2.attempt !== terminal2.attempt + 1 || rows[0].reentryIds[entry2.attempt - 1] !== terminal2.assignmentId || previous !== terminal2 && entry2.retryReason !== previous.retryReason) refuse();
    } else if (Object.hasOwn(entry2, "reentryId") || Object.hasOwn(entry2, "retryReason")) refuse();
    if (!validAbsence(entry2)) {
      if (terminal2 && entry2.phase === "REVIEW" || !correctableTerminal(scopedState, entry2, state.jobs)) refuse();
      terminal2 = entry2;
      revision = entry2.output;
    }
    previous = entry2;
  }
  if (job.state !== "absent" && rows[0].reentryIds.includes(job.assignmentId)) refuse();
  return revision;
}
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
function confirmRouting(run, version3) {
  try {
    if (!Number.isSafeInteger(version3) || version3 < 1 || run.confirm(version3) !== void 0) throw Error();
  } catch (error) {
    if (routingErrorCode(error) === "ROUTING_CHECKPOINT_INVALID") throw error;
    throw routingError("ROUTING_RESERVATION_CONFLICT");
  }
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
function checkAbsence(value, job, code, options2) {
  const history2 = routingAttempts(value, job, !options2?.current);
  if (job.state !== "absent" || !eligible(job)) throw routingError(code);
  checkRoutingChain(value, history2, job, code, options2);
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
import { isDeepStrictEqual as same5 } from "node:util";
import path9 from "node:path";
function taskAttempt(progress, prior, taskId) {
  if (taskId === "global") return { attempt: !prior ? 0 : prior.attempt + Number(prior.state !== "absent") };
  const index = progress.findIndex((p) => p.taskId === taskId);
  const before = progress[index] ?? {};
  const reentryId = prior?.state === "absent" ? prior.reentryId : prior?.assignmentId;
  const next = advanceTaskAttempt(before, reentryId ? { type: "reenter", reentryId } : { type: "transition" });
  ensure(!reentryId || next.reentryIds.includes(reentryId), "ROUTING_DISPATCH_LIMIT");
  const entry2 = { taskId, ...next };
  if (index < 0) progress.push(entry2);
  else progress[index] = entry2;
  return { attempt: next.attempt, ...reentryId && { reentryId } };
}
function assignmentId(key, sliceId, attempt) {
  const prefix = baseAssignment(key);
  return prefix + (sliceId === "global" || sliceId === "slice" ? "" : "-" + digest2([sliceId, key])) + (attempt === 1 ? "" : attempt);
}
function scopeFor(state, key, sliceId) {
  const slice = state.routing.graph.find((s) => s.id === sliceId);
  const [, phase, defaultRole, axis] = stages[key];
  const role = key === "GREEN" ? state.routing.plan.implementer ?? defaultRole : defaultRole;
  return { phase, role, ...axis && { axis }, writes: key === "draft" ? state.documents : key === "RED" ? slice.tests : key === "GREEN" ? slice.sources : [] };
}
function verifySnapshot(snapshot2) {
  const entries = Object.entries(snapshot2.files).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  ensure(snapshot2.digest === sha(JSON.stringify(Object.fromEntries(entries))));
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
  ensure(p.expected === j.phase && hash(p.revision) && p.exitCode === (red ? 1 : 0) && j.proofDigest === digest2([j.assignmentId, slice.id, p]) && same5(Object.keys(p.tests), slice.tests) && Object.values(p.tests).every(hash));
  const t = p.tap;
  ensure(t.testCount > 0 && t.testCount === t.passed + t.failed && !t.cancelled && !t.skipped && !t.todo && !t.otherFailures && !t.fileOnlyResult && t.assertionFailures === t.failures.length);
  if (red) {
    ensure(t.failed > 0 && slice.criteria.every((i) => t.failures.includes(
      state.alignment.criteria[i - 1].replaceAll("\\", "\\\\").replaceAll("#", "\\#")
    )));
    if (j.acceptance) {
      const a = j.acceptance;
      ensure(a.assignmentId === j.assignmentId && a.proofDigest === j.proofDigest && text3(a.reason) && text3(a.reviewer) && a.reviewer.trim() === a.reviewer && a.reviewer !== j.executionId && j.acceptanceDigest === digest2(a));
    }
  } else ensure(!t.failed && !t.assertionFailures);
}
function verifyStorage(state) {
  const trees = /* @__PURE__ */ new Set(), workspaces = /* @__PURE__ */ new Set();
  for (const t of state.trees) {
    ensure(state.routing.parallelism.workspace === "worktree" && !trees.has(t.id) && (t.id === "global" || state.slices.some((s) => s.id === t.id)) && /^[a-f0-9-]{36}$/.test(t.token) && t.cwd === path9.join(path9.dirname(state.root), ".fabrica-" + t.token) && t.cwd !== state.root);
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
    const scope3 = shared ? job?.writes : tree?.id === "global" && job?.phase === "GREEN" ? [...slice.tests, ...slice.sources] : tree && tree.token === r.assignmentId || !tree && job?.phase === "VALIDATE" ? [...state.tests, ...state.sources, ...state.documents] : [];
    const seen = batches.get(r.batch) ?? /* @__PURE__ */ new Set();
    ensure((tree || r.root === state.root) && scope3?.includes(r.file) && !seen.has(r.file) && /^[a-f0-9-]{36}$/.test(r.batch) && hash(r.baseDigest) && r.name === ".factory/runs/" + state.runId + "/journal/" + r.batch + "/" + seen.size && (r.before === null ? !r.original : hash(r.before) && r.original.hash === r.before) && (hash(r.after) || r.after === null && r.original && tree?.token === r.assignmentId && !r.output) && r.before !== r.after && ["STAGED", "BACKED_UP", "COMMITTED", "RESTORED"].includes(r.status));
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
  ensure(same5(next, row));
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
    ensure(j.proofFailure && matchesProof(j, j.proofFailure) && same5(j.proofFailure.tests, spec.tests));
  }
  const unexpected = j.delta.some((f) => j.proposalDir || !j.writes.includes(f));
  ensure(!!j.delta.length === (j.output !== j.revision) && (j.processed === void 0 || typeof j.processed === "boolean"));
  if (old.diagnostic) ensure(j.state === old.state && same5(j.result, old.result) && same5(j.manifest, old.manifest));
  else {
    ensure(!old.processed && !j.refuted);
    if (j.stale) ensure(active(old) && !j.processed && same5(old.stale, j.stale) && state.refutation && state.jobs.some((source) => same5(source.refuted, j.stale)));
  }
  if (j.state === "failed" || negative) {
    ensure(!j.manifest);
    if (!old.diagnostic) ensure(active(old) && !j.processed);
    if (j.state === "failed") verifyRejection(j, kind, unexpected);
    else ensure(j.state === "completed" && j.observedState === "completed" && !unexpected && (j.result.status === "BLOCKED" || j.phase === "VALIDATE") && kind === negative);
  } else {
    ensure(old.state === "completed" && j.state === "completed" && j.observedState === "completed" && same5(old.result, j.result) && !unexpected && j.sliceId !== "global" && ["RED", "GREEN"].includes(j.phase));
    if (shared) ensure(j.result.status === "PROPOSED" && hash(j.result.manifestHash) && (kind === "PROOF_FAILED" || kind === "PROPOSAL_INVALID") && !j.manifest);
    else {
      ensure(kind === "PROOF_FAILED" && j.result.status === j.phase && j.processed === true && j.delta.length);
      if (!old.diagnostic) {
        const tree = state.trees.find((t) => t.id === j.sliceId);
        const wave = state.waves.find((w) => !w.integrated);
        ensure(!old.manifest && tree.current.digest === j.output && wave?.key === j.phase && wave.ids.includes(j.sliceId) && last(state, j.routingKey, j.sliceId) === j && same5(j.delta, changes(j.base, tree.current)) && same5(j.manifest, derived(j.cwd, j.base, tree.current, j.writes)));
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
    ensure(next?.id === wave.id && same5(next.ids, wave.ids));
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
      ensure(same5(j.receipt, old.receipt) && same5(j.proof, old.proof) && (j.valid === old.valid || j.refuted && j.valid === false) && same5(j.diagnostic, old.diagnostic));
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
      ensure(same5(old.diagnostic, j.diagnostic));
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
      if (j.routingKey === "draft") ensure(!j.proof && same5(j.receipt, {
        status: "COMPLETE",
        sources: state.documents,
        manifestHash: j.result.manifestHash,
        output: state.current.digest
      }));
      else ensure(!j.receipt && j.proof?.revision === state.current.digest && j.proofDigest && Object.entries(j.proof.tests).every(([file, hash6]) => state.current.files[file] === hash6));
    }
  }
  const expected2 = applied ? digest2({ ...before.current.files, ...Object.fromEntries(applied.map((r) => [r.file, r.after])) }) : before.current.digest;
  ensure(state.current.digest === expected2);
}
function verifyParticipants(state, batch) {
  const wave = state.waves.find((w) => !w.integrated);
  const jobs = wave ? wave.ids.map((id3) => last(state, wave.key, id3)) : [last(state, "draft")];
  ensure(jobs.every((j) => j && !active(j) && j.state !== "absent" && j.diagnostic?.failureKind !== "PROPOSAL_INVALID" && (j.processed || !j.diagnostic && j.result?.status === "PROPOSED")));
  const writers = jobs.filter((j) => !j.processed);
  ensure(writers.every((j) => !j.stale && j.state === "completed"));
  const groups = batch.filter((r, i) => r.assignmentId !== batch[i - 1]?.assignmentId);
  ensure(same5(groups.map((r) => r.assignmentId), writers.map((j) => j.assignmentId)));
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
  if (old?.startSettled) ensure(same5(old.startSettled, j.startSettled));
  else if (Object.hasOwn(j, "startSettled")) ensure(old?.state === "intent" && hasSettledStart(j));
  if (old?.state === "absent") {
    ensure(j.state === "absent" && same5(old.absenceProof, j.absenceProof));
  } else if (j.state === "absent") {
    ensure(validAbsence(j));
    if (j.absenceProof.kind === "not-invoked")
      ensure(old.state === "intent" && same5(j, { ...old, state: "absent", absenceProof: j.absenceProof }));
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
    if (old?.responseDigest) ensure(j.state === old.state && same5(old.result, j.result));
    else if (j.result) {
      ensure(active(old) && j.state === "completed" && j.observedState === "completed" && j.delta.every((f) => !j.proposalDir && j.writes.includes(f)));
      if (j.phase === "REVIEW") ensure(same5(state.files, changes(state.baseline, j.base)));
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
    ensure((!j.processed || next.processed) && (!j.diagnostic || same5(j.diagnostic, next.diagnostic)) && same5(j.retryReason, next.retryReason));
    ensure(j.cwd === next.cwd && j.workspaceId === next.workspaceId && j.adapter === next.adapter && j.authority === next.authority && j.hostId === next.hostId && j.dataClass === next.dataClass);
  }
  if (shared) verifyProcessing(before, state, open, pending);
  else {
    if (before.origin) ensure(same5(before.origin, state.origin));
    for (const t of before.trees) {
      const next = state.trees.find((tree) => tree.id === t.id);
      ensure(next?.token === t.token && (!t.binding || same5(t.binding, next.binding)) && (!t.creation || same5(t.creation, next.creation)) && (!t.workspaceId || t.workspaceId === next.workspaceId));
    }
  }
  const start = open ? prior.findIndex((r) => r.batch === open) : prior.length;
  ensure(start >= 0 && rows.length >= prior.length);
  for (let i = 0; i < start; i++) ensure(same5(prior[i], rows[i]));
  if (before.delivery) ensure(same5(state.delivery, before.delivery));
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
  ensure(rows.length === prior.length && (!pending || pending === open) && same5(before.reopening, state.reopening));
  let changed = false;
  for (const [i, row] of batch.entries()) {
    const old = prior[start + i];
    if (same5(old, row)) continue;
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
  const add = (type, id3, data = {}) => facts2.push({ type, id: id3, at, source: "local", ...data });
  if (!before) add("open", "open");
  if (!before || before.phase !== s.phase || integrated(before) !== integrated(s))
    add("phase", "phase-" + s.generation, { phase: s.phase, integrated: integrated(s) });
  const decisions2 = s.alignment.decisions;
  const prior = before?.alignment.decisions ?? [];
  ensure(same5(prior, decisions2.slice(0, prior.length)));
  for (const answer of decisions2.slice(prior.length)) add("decision", digest2(answer));
  for (const [i, j] of s.jobs.entries()) {
    const old = before?.jobs[i];
    if (j.diagnostic && !old?.diagnostic || j.state === "absent" && old?.state !== "absent") {
      const classification = failureClass(s, j);
      const { evidenceDigest } = classification;
      const incidentId = evidenceDigest ?? digest2(["failure", j.assignmentId, j.revision]);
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
      add("decision", digest2([j.assignmentId, j.retryReason]), bound(j));
  }
  if (s.delivery && !before?.delivery) add("decision", digest2(s.delivery), bound(last(s, "validate")));
  const from = humanWait(before), to = humanWait(s);
  if (from !== to) {
    const waitId = to ? "human-" + s.generation : [...seen.values()].findLast((f) => f.type === "wait" && f.kind === "human").waitId;
    add(to ? "wait" : "resume", (to ? "wait-" : "resume-") + waitId, { waitId, kind: "human" });
  }
  if (s.finished && !before?.finished) add("finish", "finish", { at: s.finished });
  return facts2;
}
function checkpointTransition(before, s, extra, seen, continuous) {
  const at = (/* @__PURE__ */ new Date()).toISOString();
  const facts2 = milestones(before, s, at, seen);
  ensure(Array.isArray(extra));
  extra = extra.filter((f) => !same5(seen.get(factKey(f)), f)).map((f) => f.type === "failure" ? controlFact(f) : f);
  for (const [i, j] of s.jobs.entries()) {
    const old = before?.jobs[i];
    if (!j.executionProof) continue;
    const supplied = (type) => extra.some((f) => f.type === type && f.assignmentId === j.assignmentId);
    const sample = (type) => {
      if (!supplied(type)) facts2.push({ type, id: digest2([type, j.assignmentId, at]), at, source: "local", ...bound(j) });
    };
    if (j.state === "active" && (j.running?.last === s.generation || old?.state !== "active" || !old.executionProof || supplied("active"))) {
      if (!continuous?.has(j.assignmentId) && old?.executionProof && old.state === "active") sample("gap");
      sample("active");
    }
    if (j.state === "unknown" && old?.state === "active" && old.executionProof) sample("gap");
    if (j.responseDigest && !old?.responseDigest) sample("end");
    if (j.executionProof.invalidated && !old?.executionProof?.invalidated) {
      for (const f of seen.values()) {
        if (f.assignmentId === j.assignmentId && f.type === "active" && !seen.has(factKey({ type: "refute", id: "refute-" + f.id })))
          facts2.push({ type: "refute", id: "refute-" + f.id, at, source: "local", refId: f.id, ...bound(j) });
      }
    }
  }
  const unique2 = /* @__PURE__ */ new Map();
  for (const f of [...facts2, ...extra]) {
    const key = factKey(f);
    const previous = unique2.get(key) ?? seen.get(key);
    if (previous) ensure(same5(previous, f));
    else unique2.set(key, f);
  }
  return { generation: s.generation, at, facts: [...unique2.values()] };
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
    const optional3 = f.type === "failure" ? { confirmation: Boolean } : attempt;
    fields(f, { type: text3, id: text3, at: utc, source: (v) => ["local", "executor"].includes(v), ...types[f.type] }, optional3);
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
  ensure(same5(current.slice(0, links.length), links) && current.length <= links.length + 1);
  if (!same5(s.coordination, before?.coordination)) {
    ensure(before && s.coordination?.generation === s.generation && !(before.coordination?.stage === "closure" && before.coordination.status === "passed"));
  }
  ensure(same5(facts2.slice(0, expected2.length), expected2));
  if (before) {
    const reintegrated = before.reopening && !s.reopening && s.waves.at(-1)?.integrated;
    ensure(s.parentRunId === before.parentRunId && s.maxReviewRounds === before.maxReviewRounds && (s.reviewRound ?? 1) === (before.reviewRound ?? 1) + Number(!!reintegrated));
    for (const [i, wave] of s.waves.entries()) {
      const prior = before.waves[i]?.repairs ?? [], repairs = wave.repairs ?? [];
      ensure(same5(prior, repairs.slice(0, prior.length)) && repairs.length <= prior.length + 1);
      if (repairs.length > prior.length) {
        const repair = repairs.at(-1);
        const failed = last(before, "GREEN", repair.sliceId);
        ensure(!before.pending.length && !before.jobs.some(active) && before.waves[i]?.key === "GREEN" && !before.waves[i].integrated && wave.key === "RED" && failed?.assignmentId === repair.assignmentId && !failed.stale && failed.processed && failed.diagnostic?.failureKind === "PROOF_FAILED" && repair.incidentId === testIncident(failed, [...seen.values()]));
      }
    }
    ensure((!before.finished || s.finished === before.finished) && same5(before.rootId, s.rootId));
    for (const [i, j] of before.jobs.entries()) {
      const next = s.jobs[i];
      ensure(j.started === next.started && (!j.ended || j.ended === next.ended) && j.authority === next.authority && j.hostId === next.hostId && j.workspaceId === next.workspaceId && (!j.proofFailure || same5(j.proofFailure, next.proofFailure)) && (!j.diagnostic || same5(j.diagnostic, next.diagnostic)) && same5(j.retryReason, next.retryReason) && (!j.acceptance || same5(j.acceptance, next.acceptance)));
    }
  }
  const added = /* @__PURE__ */ new Map();
  const priorFacts = () => [...seen.values(), ...added.values()];
  let references;
  for (const [i, f] of facts2.entries()) {
    const key = factKey(f);
    const previous = added.get(key) ?? seen.get(key);
    if (previous) {
      ensure(same5(previous, f));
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
function validateCoordination(event, generation) {
  fields(event, {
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
  ensure(decisionHistory(state.alignment.decisions) && same5(state.alignment, align({ ...r.plan.demand, decisions: state.alignment.decisions }, align(r.plan.demand))) && (!jobs.length || state.alignment.status === "READY"));
  ensure(expected2 === digest2(body) && state.root === r.root && state.runId === r.plan.runId && state.limit === r.limit && state.capacity === r.ceiling && r.plan.routing.version === 2 && r.dataClass === r.plan.routing.dataClass && state.alignment.risk === r.risk && state.alignment.route === r.route && state.alignment.delivery === "local" && same5(state.alignment.criteria, r.plan.demand.criteria));
  ensure(same5(state.tests, r.graph.flatMap((s) => s.tests)) && same5(state.sources, [...new Set(r.graph.flatMap((s) => s.sources))]) && same5(state.documents, r.plan.documents ?? []) && same5(state.slices.map((s) => s.id), r.graph.map((s) => s.id)) && same5(state.scheduler.parallelism, r.parallelism) && state.scheduler.ceiling === r.ceiling && state.scheduler.capacity >= 1 && state.scheduler.capacity <= r.ceiling);
  for (const snapshot2 of [state.baseline, state.current]) {
    verifySnapshot(snapshot2);
    verifyProjectInventory(r, snapshot2);
  }
  verifyStorage(state);
  ensure(!Object.hasOwn(r.plan, "autonomy") && !Object.hasOwn(r.plan.routing, "autonomy"));
  if (r.rule === 1) ensure(!Object.hasOwn(r, "autonomy") && !Object.hasOwn(state, "transition"));
  else {
    ensure(r.rule === 2 && autonomyModes.includes(r.autonomy));
    validateTransition(state);
  }
  ensure(r.minimum === 2 * r.graph.length + (r.route === "short" ? 3 : 6) && same5(r.graph, r.plan.slices ?? [{
    id: "slice",
    tests: r.plan.tests,
    sources: r.plan.sources,
    criteria: r.plan.demand.criteria.map((_, i) => i + 1),
    dependsOn: [],
    resources: [],
    reads: []
  }]) && r.limit === r.policy.effective.limit && r.ceiling === r.policy.effective.capacity);
  for (const wave of state.waves) if (wave.integrated) {
    ensure(wave.proof?.expected === "GREEN" && wave.proof.exitCode === 0 && wave.proofDigest === digest2(wave.proof) && !wave.conflict);
  }
  const attempts = /* @__PURE__ */ new Map(), correlations = /* @__PURE__ */ new Set(), executions = /* @__PURE__ */ new Set(), workspaces = /* @__PURE__ */ new Map();
  const progress = [];
  for (const j of jobs) {
    const { routingKey: key, sliceId, executionAttempt: n } = j;
    const prior = attempts.get(instance(key, sliceId));
    ensure(r.eligibility.some((e) => e.assignment === key && e.sliceId === sliceId && e.targets.includes(j.routingDecision.selected)));
    const scope3 = scopeFor(state, key, sliceId);
    ensure(j.runId === state.runId && j.dataClass === r.dataClass && j.hostId === jobs[0].hostId && j.authority === jobs[0].authority && id(j.correlation) && !correlations.has(j.correlation) && hash(j.revision) && n === (prior?.executionAttempt ?? 0) + 1 && n <= 3 && j.assignmentId === assignmentId(key, sliceId, n) && j.previousAssignmentId === prior?.assignmentId && (!prior || !active(prior) && prior.routingDecision.selected === j.routingDecision.selected));
    correlations.add(j.correlation);
    if (j.executionId !== void 0) {
      const identity5 = executionKey(j);
      ensure(identity5 && !executions.has(identity5));
      executions.add(identity5);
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
      ensure(proof && (terminal2 ? !invalidated || j.refuted : j.state === "unknown" || j.state === "active" && !invalidated) && same5(j.executionProof, invalidated ? { ...proof, invalidated: true } : proof));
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
    ensure(decisionId === sliceId && Object.entries(scope3).every(([k, v]) => same5(j[k], v)) && validArchivedReceipt(slice ? { ...state, tests: slice.tests, sources: slice.sources } : state, { ...j, routingDecision: decision2 }));
    ensure(j.proposalDir === (r.parallelism.workspace === "shared" && j.writes.length ? proposalPath(j) : void 0));
    if (j.result) ensure(j.result.assignment === j.assignmentId && j.result.revision === j.revision && j.resultDigest === digest2([proof, j.responseDigest, j.result]));
    if (j.diagnostic) {
      const d = j.diagnostic;
      ensure(d.phase === j.phase && d.sliceId === sliceId && d.evidenceDigest === digest2([j.assignmentId, j.revision, d.failureKind, d.exitCode, j.result ?? null]));
    }
    const proved = j.valid || j.refuted && j.proof;
    if (proved) ensure(j.state === "completed" && j.processed && !j.diagnostic && j.result && (j.proposalDir && j.result.status === "PROPOSED" ? hash(j.result.manifestHash) : j.result.status === (slice ? j.phase : j.phase === "SDD" ? "COMPLETE" : "PASS")));
    if (slice && proved) verifyProof2(j, slice, state);
    if (slice && key === "GREEN") {
      const red = attempts.get(instance("RED", sliceId));
      ensure((red?.valid || red?.refuted && red.proof && j.stale) && red.acceptance && (!proved || same5(red.proof.tests, j.proof.tests)));
    }
    if (prior && prior.state !== "absent") ensure(text3(j.retryReason?.reason) && (prior.diagnostic && j.retryReason.diagnostic === prior.diagnostic.evidenceDigest || prior.stale));
    if (prior?.state === "absent" && !prior.stale) ensure(j.revision === prior.revision && same5(j.retryReason, prior.retryReason) && same5(j.choice, prior.choice) && j.attempt === prior.attempt && j.reentryId === prior.reentryId);
    attempts.set(instance(key, sliceId), j);
  }
  if (state.refutation) ensure(jobs.some((j) => same5(j.refuted, state.refutation)));
  ensure(same5(progress, state.progress) && jobs.length + r.minimum - attempts.size <= r.limit);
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
import fs11 from "node:fs";
import path10 from "node:path";
import { createHash as createHash3 } from "node:crypto";
function canonicalJson(value) {
  if (Array.isArray(value)) return "[" + value.map(canonicalJson).join(",") + "]";
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  const entries = Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + canonicalJson(value[key]));
  return "{" + entries.join(",") + "}";
}
function inspectPath(file, privateRoot, operational) {
  const root = path10.parse(file).root;
  const parts = path10.relative(root, file).split(path10.sep);
  const identities = [];
  let current = root;
  for (let index = 0; index < parts.length; index++) {
    const part = parts[index];
    current = path10.join(current, part);
    const stat2 = fs11.lstatSync(current, { bigint: true, throwIfNoEntry: false });
    if (!stat2) {
      if (operational) requireValid(pathKey(fs11.realpathSync(path10.dirname(current))) === pathKey(path10.dirname(current)));
      return;
    }
    const last2 = index === parts.length - 1;
    requireValid(!stat2.isSymbolicLink() && (last2 ? stat2.isFile() && stat2.nlink === 1n : stat2.isDirectory()));
    if (!operational || last2) requireValid(pathKey(fs11.realpathSync(current)) === pathKey(current));
    if (privateRoot && !windows && (current === privateRoot || current.startsWith(privateRoot + path10.sep))) {
      requireValid(stat2.uid === BigInt(process.geteuid()) && (stat2.mode & 0o022n) === 0n);
    }
    identities.push(stat2);
  }
  return identities;
}
function readSource(file, privateRoot) {
  return readPinned2(file, privateRoot, false);
}
function readOperationalSource(file) {
  return readPinned2(file, void 0, true);
}
function readPinned2(file, privateRoot, operational) {
  const checked = inspectPath(file, privateRoot, operational);
  if (!checked) return;
  const fd = fs11.openSync(file, fs11.constants.O_RDONLY | (fs11.constants.O_NOFOLLOW ?? 0) | (fs11.constants.O_NONBLOCK ?? 0));
  try {
    const opened = fs11.fstatSync(fd, { bigint: true });
    const recheck = () => {
      const current = inspectPath(file, privateRoot, operational);
      requireValid(current && current.slice(0, -1).every((stat2, i) => sameIdentity2(stat2, checked[i])) && sameFile(opened, current.at(-1)) && sameFile(opened, fs11.fstatSync(fd, { bigint: true })));
    };
    requireValid(sameFile(checked.at(-1), opened) && opened.isFile());
    recheck();
    const bound2 = Number(opened.size > BigInt(maxBytes) ? BigInt(maxBytes + 1) : opened.size);
    const bytes = Buffer.alloc(bound2);
    let length = 0;
    while (length < bound2) {
      const count = fs11.readSync(fd, bytes, length, bound2 - length, null);
      if (!count) break;
      length += count;
    }
    recheck();
    requireValid(length === bound2);
    return bytes;
  } finally {
    fs11.closeSync(fd);
  }
}
function inside(root, file) {
  const relative2 = path10.relative(root, file);
  return !path10.isAbsolute(relative2) && relative2 !== ".." && !relative2.startsWith(".." + path10.sep);
}
function loadDefaults() {
  try {
    let bytes;
    if (true) {
      bytes = Buffer.from('{\n  "version": 1,\n  "strategy": "balanced",\n  "qualityClasses": [1, 2, 3],\n  "floors": {\n    "routine": 1,\n    "development": 2,\n    "architecture": 2,\n    "review": 2,\n    "highRisk": 2\n  },\n  "assignments": {\n    "draft": {"floor": "routine", "write": "documents", "test": false, "rank": "economy"},\n    "requirements": {"floor": "routine", "write": "none", "test": false, "rank": "economy"},\n    "architecture": {"floor": "architecture", "write": "none", "test": false, "rank": "quality"},\n    "RED": {"floor": "development", "write": "tests", "test": true, "rank": "fit"},\n    "GREEN": {"floor": "development", "write": "sources", "test": true, "rank": "fit"},\n    "review-technical": {"floor": "review", "write": "none", "test": false, "rank": "quality"},\n    "review-requirements": {"floor": "review", "write": "none", "test": false, "rank": "quality"},\n    "validate": {"floor": "routine", "write": "none", "test": true, "rank": "fit"}\n  }\n}\n');
    } else {
      const file = new URL("../config/routing.defaults.json", import.meta.url);
      requireValid(fs11.statSync(file).size <= maxBytes);
      bytes = fs11.readFileSync(file);
    }
    const defaults = parseRoutingJson(bytes);
    validateDefaults(defaults);
    return defaults;
  } catch {
    fail("ROUTING_DEFAULTS_INVALID");
  }
}
function loadProject(root) {
  try {
    const bytes = readSource(path10.join(root, projectFile));
    if (!bytes) return;
    const value = parseRoutingJson(bytes);
    validateProject(value);
    return { ...value, hash: sha2562(bytes) };
  } catch {
    fail("ROUTING_PROJECT_INVALID");
  }
}
function normalizer({ targets, aliases = {} }) {
  const ids2 = new Set(targets.map((target2) => target2.id));
  const resolve = (name) => {
    const seen = /* @__PURE__ */ new Set();
    while (has(aliases, name)) {
      if (ids2.has(name) || seen.has(name) || seen.size === 32) fail("ROUTING_REFERENCE_INVALID");
      seen.add(name);
      name = aliases[name];
    }
    if (!ids2.has(name)) fail("ROUTING_REFERENCE_INVALID");
    return name;
  };
  for (const alias of Object.keys(aliases)) resolve(alias);
  const references = /* @__PURE__ */ new Map();
  for (const key of Object.keys(targets[0])) {
    references.set(key, new Set(targets.map((target2) => target2[key])));
  }
  const data = new Set(targets.flatMap((target2) => target2.allowedData));
  const checkList = (values, known) => {
    if (new Set(values).size !== values.length || values.some((value) => !known.has(value))) fail("ROUTING_REFERENCE_INVALID");
    return values;
  };
  return {
    selector(value) {
      if (!value) return;
      return Object.fromEntries(Object.entries(value).map(([key, entry2]) => {
        if (key === "qualityClass") return [key, entry2];
        if (key === "target") return [key, resolve(entry2)];
        return [key, checkList([entry2], references.get(key))[0]];
      }));
    },
    restrictions(value) {
      if (!value) return;
      return {
        ...value,
        ...value.allowedTargets && { allowedTargets: checkList(value.allowedTargets.map(resolve), ids2) },
        ...value.allowedProviders && { allowedProviders: checkList(value.allowedProviders, references.get("provider")) },
        ...value.allowedData && { allowedData: checkList(value.allowedData, data) }
      };
    }
  };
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
  const lists = Object.fromEntries(listFields.map((field) => [field, values(field).map((list3) => new Set(list3))]));
  const allowed = (field, item) => lists[field].every((list3) => list3.has(item));
  const capacity = Math.min(...values("capacity"));
  const limit4 = Math.min(...values("limit"));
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
      limit: limit4,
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
  const origin2 = routing.origins.projectRestrictions;
  const names = Object.keys(baseline.files).filter((file) => file.toLowerCase() === projectFile);
  requireValid(origin2 ? names.length === 1 && names[0] === projectFile && origin2.hash === baseline.files[projectFile] : !names.length);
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
    const { digest: digest3, ...body } = state.routing;
    const { policy, origins, preferences: preferences2 } = body;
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
    requireValid(same6(targets, policy.targets) && same6(effective, policy.effective));
    const known = new Set(targets.map((target2) => target2.id));
    requireValid(!v2 || assignmentMap(body.assignmentPreferences, (value) => value === null || known.has(value)));
    requireValid(state.capacity === effective.capacity && state.limit === effective.limit && state.maxCost === (effective.maxCost ?? null) && same6(state.allowedProviders, effective.allowedProviders));
    requireValid(preferences2.length === generalOrigins.length);
    for (const [i, origin2] of generalOrigins.entries()) {
      fields(preferences2[i], { origin: (value) => value === origin2, outcome: id }, { selector });
      requireValid(has(preferences2[i], "selector") === origins[origin2].hasPreference);
    }
    requireValid(same6(preferences2, preferenceChain(targets, preferences2.map((entry2) => entry2.selector)).preferences));
    requireValid(digest3 === sha2562(canonicalJson(body)));
  } catch {
    throw routingError(checkpointInvalid);
  }
  validateRoutingHistory(state);
}
var projectFile, listFields, sha2562, has, versionOne, windows, pathKey, fail, isRouted, same6, sameIdentity2, sameFile, checkpointInvalid, routeMarkers;
var init_routing_config = __esm({
  "core/routing-config.mjs"() {
    init_factory_state();
    init_routing_authority();
    init_routing_decision();
    init_routing_schema();
    init_routing_policy();
    projectFile = ".factory/routing.json";
    listFields = ["allowedTargets", "allowedProviders", "allowedData"];
    sha2562 = (bytes) => createHash3("sha256").update(bytes).digest("hex");
    has = (value, key) => value != null && Object.hasOwn(value, key);
    versionOne = (value) => value === 1;
    windows = process.platform === "win32";
    pathKey = (value) => windows ? value.toLowerCase() : value;
    fail = (code) => {
      throw Error(code);
    };
    isRouted = (state) => has(state, "routing");
    same6 = (a, b) => canonicalJson(a) === canonicalJson(b);
    sameIdentity2 = (a, b) => a.dev === b.dev && a.ino === b.ino;
    sameFile = (a, b) => sameIdentity2(a, b) && a.nlink === 1n && b.nlink === 1n && a.size === b.size && a.mtimeNs === b.mtimeNs && a.ctimeNs === b.ctimeNs;
    checkpointInvalid = "ROUTING_CHECKPOINT_INVALID";
    routeMarkers = ["routingKey", "routingDecision", "modeReceipt", "workspaceId", "hostId", "dataClass", "executionAttempt"];
  }
});

// core/factory-config.mjs
import fs12 from "node:fs";
import path11 from "node:path";
import { homedir as homedir2 } from "node:os";
import { createHash as createHash4 } from "node:crypto";
function ensure(condition, code = "ROUTING_REQUEST_INVALID") {
  if (!condition) throw Error(code);
}
function profile(p) {
  const common = {
    strategy: (v) => ["balanced", "fixed"].includes(v),
    restrictions: (r) => restrictions(r) && !!r.allowedTargets
  };
  return fields(p, common, p?.strategy === "balanced" ? { preferByAssignment: (v) => assignmentMap(v) } : { defaultTarget: id, fixedByAssignment: (v) => assignmentMap(v) });
}
function validateConfig(config, extended = false) {
  const { profiles, sizing, parallelism, optimization, autonomy, ...registry } = config;
  ensure(!Object.hasOwn(config, "autonomy") || autonomyModes.includes(autonomy), "CONFIG_INVALID");
  validateRegistry(registry, (key) => path11.isAbsolute(key) && path11.resolve(key) === key, extended);
  ensure(!registry.preferByAssignment && registry.restrictions?.capacity);
  fields(profiles, { low: profile, high: profile });
  fields(sizing, { tiers: list((t) => fields(t, { upTo: positive4, limit: positive4 })) });
  ensure(sizing.tiers.every((t, i, a) => !i || t.upTo > a[i - 1].upTo && t.limit >= a[i - 1].limit));
  fields(
    parallelism,
    {
      workspace: (v) => ["shared", "worktree"].includes(v),
      mode: (v) => ["adaptive", "static"].includes(v),
      default: (n) => positive4(n) && n <= registry.restrictions.capacity
    },
    parallelism.mode === "adaptive" ? { increaseAfter: positive4, decreaseFactor: (n) => Number.isFinite(n) && n > 0 && n < 1 } : {}
  );
  fields(optimization, { mode: (v) => v === "off" || parallelism.mode === "adaptive" && ["observe", "auto"].includes(v) });
  const normalize2 = normalizer(config);
  normalize2.restrictions(config.restrictions);
  normalize2.selector(config.prefer);
  for (const entry2 of Object.values(config.projects ?? {})) normalize2.selector(entry2.prefer);
  const resolve = (target2) => normalize2.selector({ target: target2 }).target;
  const resolved = {};
  for (const [risk, p] of Object.entries(profiles)) {
    const limits = normalize2.restrictions(p.restrictions);
    const fixed = {}, preferences2 = {};
    for (const [key, value] of Object.entries(p.preferByAssignment ?? {})) preferences2[key] = resolve(value);
    if (p.strategy === "fixed") {
      if (p.defaultTarget) ensure(limits.allowedTargets.includes(resolve(p.defaultTarget)), "ROUTING_REFERENCE_INVALID");
      for (const key of Object.keys(assignments)) {
        const target2 = p.fixedByAssignment?.[key] ?? p.defaultTarget;
        ensure(target2 && limits.allowedTargets.includes(resolve(target2)), "ROUTING_REFERENCE_INVALID");
        fixed[key] = resolve(target2);
      }
    }
    resolved[risk] = { restrictions: limits, fixed, preferences: preferences2 };
  }
  return resolved;
}
function loadConfig(root) {
  const defaults = loadDefaults();
  let bytes;
  try {
    const home = homedir2(), canonical3 = fs12.realpathSync(home);
    const file = path11.join(canonical3, ".config", "fabrica", "factory.json");
    ensure(path11.isAbsolute(home) && canonical3 !== path11.parse(canonical3).root);
    ensure(!root || ![home, canonical3, file, path11.join(home, ".config", "fabrica", "factory.json")].some((p) => inside(root, p)));
    const before = fs12.statSync(canonical3, { bigint: true });
    bytes = readSource(file);
    const after = fs12.statSync(home, { bigint: true });
    ensure(fs12.realpathSync(home) === canonical3 && before.dev === after.dev && before.ino === after.ino);
  } catch {
    throw Error("CONFIG_UNREADABLE");
  }
  ensure(bytes, "CONFIG_REQUIRED");
  try {
    const config = parseRoutingJson(bytes);
    return { config, defaults, profiles: validateConfig(config) };
  } catch (e) {
    if (e.message === "ROUTING_REFERENCE_INVALID") throw e;
    throw Error("CONFIG_INVALID");
  }
}
var sha, digest2, autonomyModes, positive4, text3, decision, decisionKey, decisions, decisionHistory;
var init_factory_config = __esm({
  "core/factory-config.mjs"() {
    init_routing_policy();
    init_routing_schema();
    init_routing_config();
    sha = (bytes) => createHash4("sha256").update(bytes).digest("hex");
    digest2 = (value) => sha(canonicalJson(value));
    autonomyModes = Object.freeze(["manual", "advance", "recover"]);
    positive4 = (n) => Number.isSafeInteger(n) && n > 0;
    text3 = (v) => typeof v === "string" && !!v.trim();
    decision = (v) => fields(v, { question: text3, answer: text3 });
    decisionKey = ({ question, answer }) => JSON.stringify([question, answer]);
    decisions = list(decision, true, decisionKey);
    decisionHistory = (rows) => Array.isArray(rows) && rows.every(decision) && new Set(rows.map(decisionKey)).size === rows.length;
  }
});

// core/project-service.mjs
init_factory_config();
init_project_grants();
init_routing_config();
init_project_config();
init_project_store();
init_routing_schema();
import { basename as basename2 } from "node:path";
import { realpathSync as realpathSync2 } from "node:fs";
import { isDeepStrictEqual as isDeepStrictEqual8 } from "node:util";
var optional2 = (value) => value ?? null;
var summary = ({ revision, at, fields: fields3 }) => ({ revision, at, fields: fields3 });
var validOperation = (id3) => ensure(typeof id3 === "string" && /^[A-Za-z0-9_-]{12,100}$/.test(id3), "INVALID_OPERATION");
var normalize = (value) => parseRoutingJson(Buffer.from(JSON.stringify(value)));
function scope(root, actor) {
  return digest2([root, actor]);
}
function view2(root, doc, patch, simulation2, actor, runtime) {
  const { personal, effective, sourceDigest, ...rest } = buildProjectView(root, patch, simulation2, doc, actor, runtime);
  const revision = revisionFor(doc, sourceDigest);
  return { project: basename2(root), revision, base: personal, config: effective, patch: patch ?? doc.patch, ...rest };
}
function review(root, doc, request, actor, runtime) {
  const { revision, restore, simulation: simulation2 } = request;
  let patch = restore === void 0 ? request.patch : doc.history.find((r) => r.revision === restore)?.patch;
  ensure(patch && typeof patch === "object" && !Array.isArray(patch), "INVALID_PATCH");
  if (Array.isArray(patch.localTargets)) {
    const { localTargets, ...rest } = patch;
    const unique2 = [...new Map(localTargets.map((t) => [digest2(t), t])).values()];
    patch = unique2.length ? { ...rest, localTargets: unique2 } : rest;
  }
  const result = view2(root, doc, patch, simulation2, actor, runtime);
  ensure(result.revision === revision, "CONFLICT");
  const previewId = digest2([scope(root, actor), openingStamp(root), revision, patch, result.impacts, result.authorizationsDigest]);
  return { ...result, previewId };
}
function reservationCheck({ base, config, patch, rootRestrictions }, grants) {
  const { allowedProviders, ...limits } = base.restrictions;
  const normalize2 = normalizer({
    targets: [...base.targets, ...patch.localTargets ?? []],
    aliases: { ...base.aliases, ...patch.aliases }
  });
  const origins = {
    demand: {},
    personalGlobal: { restrictions: normalize2.restrictions(limits) },
    projectRestrictions: { restrictions: normalize2.restrictions(rootRestrictions) }
  };
  const eligible2 = (t) => !allowedProviders || allowedProviders.includes(t.provider);
  const candidates = config.targets.filter((t) => eligible2(t) || ownerAuthorized(grants, t));
  return ({ target: target2, owner }) => {
    if (!owner && !eligible2(target2)) return;
    const others = candidates.filter((t) => t.id !== target2.id);
    try {
      return materialize([...others, target2], origins).targets.find((t) => t.id === target2.id);
    } catch (error) {
      if (!["ROUTING_POLICY_EMPTY", "ROUTING_COST_BASIS"].includes(error.message)) throw error;
    }
  };
}
function ownerAccount(actor) {
  ensure(typeof actor === "string" && actor.startsWith("paseo:") && account(actor.slice(6)), "DENIED");
  return actor.slice(6);
}
function grantConfig(root, doc, state, revision, registry = loadConfig(root)) {
  const current = resolveProjectConfig(root, registry, void 0, doc);
  ensure(revisionFor(doc, current.sourceDigest) === revision && current.grantRevision === state.revision, "CONFLICT");
  return current;
}
function listProjectGrants(path12, { actor, revision }) {
  const accountId = ownerAccount(actor);
  const root = realpathSync2.native(path12), doc = readProject(root), state = grantState(doc);
  grantConfig(root, doc, state, revision);
  const grants = state.rows.filter((g) => g.owner && g.accountId === accountId).map(({ target: target2, expiresAt, active: active2, revokedAt }) => ({ target: target2, expiresAt, active: active2, ...revokedAt && { revokedAt } }));
  return { revision, grants };
}
function revokeProjectGrant(path12, { actor, revision, id: id3 }) {
  const accountId = ownerAccount(actor);
  const root = realpathSync2.native(path12);
  let savedRevision;
  revokeTargets(root, [id3], {
    accountId,
    checkRevision(doc, state) {
      grantConfig(root, doc, state, revision);
    },
    onSaved(doc) {
      savedRevision = revisionFor(doc, projectSourceDigest(root));
    }
  });
  return { revision: savedRevision };
}
function grantProjectTarget(path12, { actor, revision, target: target2, expiresAt, dryRun = false }) {
  const accountId = ownerAccount(actor);
  ensure(typeof dryRun === "boolean", "PROJECT_GRANT_INVALID");
  const root = realpathSync2.native(path12);
  let savedRevision;
  const [reserved] = grantTargets(root, { accountId, targets: [target2], expiresAt }, {
    dryRun,
    checkOwner(doc, registry, state, row) {
      const current = grantConfig(root, doc, state, revision, registry);
      const check5 = reservationCheck({
        base: current.personal,
        config: current.config,
        patch: doc.patch,
        rootRestrictions: current.project?.restrictions
      }, state);
      const option = check5({ target: row, owner: true });
      ensure(option && option.allowedData.length === row.allowedData.length, "PROJECT_GRANT_RESTRICTED");
    },
    onSaved(doc) {
      savedRevision = revisionFor(doc, projectSourceDigest(root));
    }
  });
  if (!dryRun) return { revision: savedRevision, target: reserved };
}
function prepare(root, doc, request, actor) {
  ensure(id(request.authority) && actor.startsWith("paseo:"), "DENIED");
  const grants = grantState(doc);
  const current = view2(root, doc);
  const { revision, grantRevision } = current;
  ensure(request.revision === revision && grants.revision === (grantRevision ?? null), "CONFLICT");
  const check5 = reservationCheck(current, grants);
  const reservations = [];
  for (const row of grants.rows) {
    if (!row.active || actor !== "paseo:" + row.accountId || row.target.authority !== request.authority) continue;
    const option = check5(row);
    if (option) reservations.push(option);
  }
  return { revision, reservations };
}
function commit(root, doc, request, actor) {
  const { operationId, previewId, patch, revision } = request;
  validOperation(operationId);
  const writer = scope(root, actor);
  const proof = digest2([writer, revision, patch ?? null, previewId ?? null]);
  const receipt3 = doc.receipts.find((r) => r.id === operationId);
  if (receipt3) {
    ensure(receipt3.proof === proof, "CONFLICT");
    return { ...view2(root, doc), appliedRevision: receipt3.revision };
  }
  const result = review(root, doc, request, actor);
  ensure(previewId === result.previewId, "CONFLICT");
  if (isDeepStrictEqual8(result.patch, doc.patch) && (!result.expansions.length || result.authorizationsDigest === doc.authorizationsDigest)) return view2(root, doc);
  return publish2(root, doc, result, { id: operationId, proof, writer });
}
function publish2(root, doc, result, receipt3, conversion) {
  const fields3 = [.../* @__PURE__ */ new Set([...Object.keys(doc.patch), ...Object.keys(result.patch)])].filter((k) => !isDeepStrictEqual8(doc.patch[k], result.patch[k]));
  const next = { ...doc, patch: result.patch, revision: doc.revision + 1, authorizationsDigest: result.authorizationsDigest };
  if (next.patch.localTargets || doc.version === 2) {
    next.version = 2;
    next.grantRevision = result.grantRevision ?? digest2([]);
  }
  const at = (/* @__PURE__ */ new Date()).toISOString();
  next.history = [{ revision: doc.revision, at, fields: fields3, actor: receipt3.writer, patch: doc.patch }, ...doc.history].slice(0, 20);
  next.receipts = [{ ...receipt3, revision: next.revision }, ...doc.receipts].slice(0, 32);
  if (conversion === "downgrade") {
    writeProjectRecord(doc, "archive", doc);
    next.version = 1;
    delete next.grantRevision;
    next.history = doc.history.filter((row) => !row.patch.localTargets && !row.fields.includes("localTargets"));
  } else if (conversion) {
    next.version = 2;
    next.grantRevision = result.grantRevision ?? digest2([]);
    next.history = [next.history[0], ...conversion.history].slice(0, 20);
  }
  while (Buffer.byteLength(JSON.stringify(next)) > maxBytes) {
    if (next.history.length) next.history.pop();
    else if (next.receipts.length > 1) next.receipts.pop();
    else throw Error("CONFIG_TOO_LARGE");
  }
  writeProject(root, next);
  return view2(root, readProject(root));
}
function convert(action, root, input) {
  const doc = readProject(root);
  const recover = action === "recover";
  const archive = recover && readProjectRecord(doc, "archive");
  if (recover) {
    ensure(archive?.version === 2 && archive.root === doc.root && archive.binding === doc.binding && archive.physical === doc.physical && doc.version === 1 && doc.revision === archive.revision + 1, "CONFLICT");
  } else {
    ensure(!hasExtendedRuns(root), "PROJECT_DOWNGRADE_BLOCKED");
    ensure(doc.version === 2, "PROJECT_UNCHANGED");
  }
  const patch = recover ? archive.patch : [doc, ...doc.history].find((row) => !row.patch.localTargets)?.patch ?? {};
  const result = view2(root, doc, patch, void 0, recover ? archivedPolicy : "cli");
  const writer = scope(root, "cli");
  const previewId = digest2([writer, action, openingStamp(root), result.revision, patch, result.impacts, archive]);
  if (!input.confirm) return { ...result, previousPatch: doc.patch, previewId };
  validOperation(input.operationId);
  ensure(previewId === input.previewId && !doc.receipts.some((r) => r.id === input.operationId), "CONFLICT");
  ensure(!result.impacts.some((i) => i.veto), "ACTIVE_CONFLICT");
  return publish2(root, doc, result, { id: input.operationId, proof: previewId, writer }, archive || "downgrade");
}
function lifecycle(action, root, input, actor) {
  const bind = action === "rebind";
  const info = bindingInfo(root);
  ensure(info.changed === bind, bind ? "PROJECT_UNCHANGED" : "PROJECT_BINDING_CHANGED");
  if (info.pending) ensure(info.pending.writer === scope(root, actor), "CONFLICT");
  const moving = bind && !info.replaced;
  const nextPatch = moving ? info.previousPatch : {};
  const document = { binding: info.digest, revision: info.revision, patch: nextPatch, authorizationsDigest: info.authorizationsDigest };
  const check5 = () => view2(root, document, moving ? void 0 : nextPatch);
  const key = (value) => digest2([action, scope(root, actor), openingStamp(root), info.digest, value.revision, value.impacts, value.warnings]);
  const result = check5();
  const previewId = key(result);
  const preview2 = {
    ...info.pending && { retryOperationId: info.pending.id },
    previous: info.previous,
    project: basename2(root),
    revision: info.digest,
    previewId,
    previousPatch: info.previousPatch,
    nextPatch,
    after: result,
    impacts: result.impacts,
    warnings: [...result.warnings, moving ? "PROJECT_MOVED" : "PROJECT_RESET"]
  };
  if (!input.confirm) return preview2;
  validOperation(input.operationId);
  ensure(previewId === input.previewId && !info.operationIds.includes(input.operationId), "CONFLICT");
  if (info.pending) ensure(input.operationId === info.pending.id, "CONFLICT");
  const receipt3 = info.pending ?? { id: input.operationId, writer: scope(root, actor), proof: previewId, revision: moving ? info.revision + 1 : 0 };
  const revalidate = () => {
    ensure(bindingInfo(root).digest === info.digest, "CONFLICT");
    const current = check5();
    ensure(key(current) === previewId, "CONFLICT");
    ensure(!current.impacts.some((i) => i.veto), "ACTIVE_CONFLICT");
  };
  if (bind) rebindProject(root, info.digest, receipt3, revalidate);
  else withProjectLock(root, () => {
    revalidate();
    ensure(info.revision > 0, "CONFLICT");
    detachProject(root, receipt3);
  });
  return view2(root, readProject(root));
}
function projectCommand(action, path12, body = {}, actor = "cli", runtime) {
  const root = realpathSync2.native(path12);
  const request = normalize(body);
  ensure(request.confirm === void 0 || typeof request.confirm === "boolean", "INVALID_CONFIRMATION");
  if (action === "diagnose" && actor === "cli") return { orphans: diagnoseProjects() };
  if (request.key !== void 0) {
    ensure(actor === "cli" && ["detach", "status"].includes(action), "DENIED");
    const writer = scope(request.key, actor);
    if (action === "status") {
      validOperation(request.operationId);
      const proof = orphanReceipt(request.key);
      const applied = proof?.id === request.operationId && proof.writer === writer;
      return { applied, revision: applied ? proof.revision : null };
    }
    const preview2 = orphanPreview(request.key);
    if (!request.confirm) return preview2;
    validOperation(request.operationId);
    retireOrphan(request.key, request.previewId, { id: request.operationId, writer, proof: request.previewId, revision: 0 });
    return { detached: true };
  }
  if (action === "rebind" || action === "detach") return lifecycle(action, root, request, actor);
  if (action === "downgrade" || action === "recover") {
    ensure(actor === "cli", "DENIED");
    return request.confirm ? withProjectLock(root, () => convert(action, root, request)) : convert(action, root, request);
  }
  if (action === "apply") return withProjectLock(root, () => commit(root, readProject(root), request, actor));
  if (action === "status" && bindingInfo(root).changed) {
    validOperation(request.operationId);
    return { applied: false, revision: null };
  }
  const doc = readProject(root);
  if (action === "prepare") return prepare(root, doc, request, actor);
  if (action === "preview") return review(root, doc, request, actor, runtime);
  if (action === "history" && request.restore !== void 0) {
    const patch = doc.history.find((r) => r.revision === request.restore)?.patch;
    ensure(patch && request.revision === revisionFor(doc, projectSourceDigest(root)), "CONFLICT");
    return { patch };
  }
  if (action === "history") return { history: doc.history.map(summary) };
  if (action === "status") {
    validOperation(request.operationId);
    const receipt3 = doc.receipts.find((r) => r.id === request.operationId && r.writer === scope(root, actor));
    return { applied: !!receipt3, revision: optional2(receipt3?.revision) };
  }
  ensure(["read", "watch", "options"].includes(action));
  if (action === "watch" || action === "read" && request.ifRevision && !request.simulation) {
    const revision = revisionFor(doc, projectSourceDigest(root));
    if (action === "watch" || request.ifRevision === revision) return { revision, unchanged: request.ifRevision === revision };
  }
  const current = view2(root, doc, void 0, request.simulation, actor, runtime);
  if (action === "options") return { targets: current.config.targets };
  return current;
}

// editor.mjs
init_routing_catalog();
init_project_store();

// core/project-catalog.mjs
init_factory_config();
init_project_config();
init_routing_schema();
init_project_store();
init_routing_config();
init_routing_policy();
init_routing_decision();
import { isDeepStrictEqual as same7 } from "node:util";
var keys3 = Object.keys(assignments);
var shortKeys = keys3.filter((key) => !["draft", "requirements", "architecture"].includes(key));
var scope2 = { documents: ["document"], tests: ["test"], sources: ["source"] };
var classes = (config) => new Set(config.targets.flatMap((t) => t.allowedData));
function options(config, rootRestrictions, floors, risk, dataClass, fields3, replace = false) {
  const normalize2 = normalizer(config);
  const profile2 = config.profiles[risk];
  const origins = {
    demand: {},
    personalGlobal: { restrictions: normalize2.restrictions(config.restrictions) },
    projectRestrictions: { restrictions: normalize2.restrictions(rootRestrictions) },
    profile: { restrictions: normalize2.restrictions(profile2.restrictions) }
  };
  const universe = config.targets.filter((t) => t.allowedData.includes(dataClass));
  const result = /* @__PURE__ */ new Map();
  const rejected = /* @__PURE__ */ new Map();
  let policy;
  try {
    policy = { ...materialize(universe, origins), floors };
  } catch (error) {
    if (!["ROUTING_COST_BASIS", "ROUTING_POLICY_EMPTY"].includes(error.message)) throw error;
    return { result, rejected, error: error.message };
  }
  const fixed = {};
  for (const assignment of fields3) {
    if (!replace && profile2.strategy === "fixed") {
      const target2 = profile2.fixedByAssignment?.[assignment] ?? profile2.defaultTarget;
      if (!target2) continue;
      fixed[assignment] = normalize2.selector({ target: target2 }).target;
    }
    const { candidates, considered } = routingCandidates({
      snapshot: { version: 4, policy, fixed },
      risk,
      scope: scope2,
      request: { assignment, dataClass }
    });
    for (const { id: id3, reason } of considered) if (reason) {
      if (!rejected.has(id3)) rejected.set(id3, {});
      rejected.get(id3)[assignment] = reason;
    }
    for (const target2 of candidates) {
      if (!result.has(target2.id)) result.set(target2.id, /* @__PURE__ */ new Set());
      result.get(target2.id).add(assignment);
    }
  }
  const covered = new Set([...result.values()].flatMap((set) => [...set]));
  const complete = fields3.every((key) => covered.has(key));
  const authorities = new Set(config.targets.filter((t) => result.has(t.id)).map((t) => t.authority));
  return { result, rejected, origins, complete, mixed: authorities.size > 1 };
}
function catalogChoices(root, input, actor) {
  const { risk, route, field } = input;
  const patch = parseRoutingJson(Buffer.from(JSON.stringify(input.patch)));
  if (["fixed", "default", "restriction"].includes(field) && patch.profiles?.[risk]) {
    const profile2 = patch.profiles[risk];
    profile2.strategy = "balanced";
    delete profile2.fixedByAssignment;
    delete profile2.defaultTarget;
  }
  const { config, project, defaults } = resolveProjectConfig(root, loadConfig(root), patch, readProject(root), actor);
  const dataClass = input.dataClass ?? classes(config).values().next().value;
  const fields3 = route === "short" ? shortKeys : keys3;
  const { result, error, rejected, origins, mixed, complete } = options(
    config,
    project?.restrictions,
    defaults.floors,
    risk,
    dataClass,
    fields3,
    ["fixed", "default", "restriction"].includes(field)
  );
  const maxCost = Math.min(...Object.values(origins ?? {}).map((o) => o.restrictions?.maxCost ?? Infinity));
  return config.targets.map((target2) => {
    const assignments2 = mixed || !complete ? [] : [...result.get(target2.id) ?? []].filter((key) => !input.assignments?.length || input.assignments.includes(key));
    const reason = mixed ? "CATALOG_AUTHORITY" : !target2.allowedData.includes(dataClass) ? "DATA_DENIED" : Number.isFinite(maxCost) && (!target2.cost || target2.cost.amount > maxCost) ? "ROUTING_COST_BASIS" : error ?? Object.values(rejected.get(target2.id) ?? {})[0] ?? "PROJECT_RESTRICTION_DENIED";
    const exclusions = { ...rejected.get(target2.id) };
    if (route === "short") for (const key of ["draft", "requirements", "architecture"]) exclusions[key] = "SHORT_ROUTE";
    return { target: target2, id: target2.id, assignments: assignments2, ...assignments2.length && Object.keys(exclusions).length ? { exclusions } : {}, reasons: assignments2.length ? [] : [reason] };
  });
}
function preferences(config, risk, key) {
  const normalize2 = normalizer(config);
  const profile2 = config.profiles[risk];
  if (profile2.strategy === "fixed") {
    const target3 = profile2.fixedByAssignment?.[key] ?? profile2.defaultTarget;
    return [target3 ? normalize2.selector({ target: target3 }) : null];
  }
  const target2 = profile2.preferByAssignment?.[key];
  return [target2 ? normalize2.selector({ target: target2 }) : null, normalize2.selector(config.projectPrefer)];
}
function catalogProof(saved, proposal) {
  const before = saved.config, after = proposal.config;
  const old = new Map(before.targets.map((t) => [t.id, t]));
  const required = /* @__PURE__ */ new Set();
  const alternatives = /* @__PURE__ */ new Map();
  for (const target2 of after.targets) {
    const original = old.get(target2.id);
    if (!original || target2.allowedData.some((data) => !original.allowedData.includes(data)) || !same7({ ...original, allowedData: target2.allowedData }, target2)) required.add(target2.id);
  }
  const { floors } = loadDefaults();
  for (const risk of ["low", "high"]) {
    const changed = [];
    for (const key of keys3) {
      const was = preferences(before, risk, key);
      preferences(after, risk, key).forEach((selector2, index) => {
        if (selector2 && !same7(was[index], selector2)) {
          if (selector2.target) required.add(selector2.target);
          changed.push({ key, selector: selector2 });
        }
      });
    }
    for (const dataClass of classes(after)) for (const route of [keys3, shortKeys]) {
      const prior = options(before, saved.rootRestrictions, floors, risk, dataClass, route);
      const { result: current, mixed, complete } = options(after, proposal.rootRestrictions, floors, risk, dataClass, route);
      const reactivated = complete && !mixed && (!prior.complete || prior.mixed);
      for (const [id3, eligible2] of current) {
        for (const key of eligible2) if (reactivated || !prior.result.get(id3)?.has(key)) {
          ensure(!mixed, "ROUTING_POLICY_EMPTY");
          required.add(id3);
        }
      }
      for (const { key, selector: selector2 } of changed) {
        const rows = after.targets.filter((t) => current.get(t.id)?.has(key) && matches(t, selector2));
        if (!rows.length) continue;
        if (rows.length === 1) required.add(rows[0].id);
        else alternatives.set(JSON.stringify(rows.map((t) => t.id)), rows);
      }
    }
  }
  const result = after.targets.filter((t) => required.has(t.id));
  for (const rows of alternatives.values()) if (!rows.some((t) => required.has(t.id))) result.push(rows);
  return result;
}

// editor.mjs
init_routing_schema();

// core/project-access.mjs
init_project_store();
import { realpathSync as realpathSync3 } from "node:fs";
import { isAbsolute as isAbsolute3 } from "node:path";
function check4(ok) {
  if (!ok) throw Error("DENIED");
}
async function authorize(context3, workspaceId) {
  const { account: account2, paseo } = context3;
  check4(account2?.service === false && typeof account2.id === "string" && account2.id.length > 0 && Array.isArray(account2.permissions) && account2.permissions.includes("daemon.manage") && account2.permissions.includes("workspace.read") && typeof paseo?.workspaces?.ref === "function");
  const api = paseo.workspaces;
  const current = await api.ref(workspaceId).refresh();
  check4(current?.id === workspaceId && isAbsolute3(current.workspaceDirectory));
  const root = realpathSync3.native(current.workspaceDirectory);
  const primary = projectRoot(root);
  if (primary !== root) {
    let cursor;
    let allowed = false;
    const seen = /* @__PURE__ */ new Set();
    do {
      const page = await api.list(cursor ? { page: { cursor, limit: 20 } } : {});
      for (const entry2 of page.entries) {
        if (entry2.workspaceDirectory !== primary) continue;
        const ws = await api.ref(entry2.id).refresh();
        if (ws?.id === entry2.id && ws.workspaceDirectory === primary) allowed = true;
      }
      if (!page.pageInfo.hasMore) break;
      cursor = page.pageInfo.nextCursor;
      check4(cursor && !seen.has(cursor));
      seen.add(cursor);
    } while (!allowed);
    check4(allowed);
  }
  return { root, actor: "paseo:" + account2.id };
}

// editor.mjs
var version2 = "0.16.0";
export {
  authorize,
  catalogChoices,
  catalogModelId,
  catalogProof,
  externalModelId,
  grantProjectTarget,
  id,
  listProjectGrants,
  projectCommand,
  projectRoot,
  revokeProjectGrant,
  version2 as version
};
