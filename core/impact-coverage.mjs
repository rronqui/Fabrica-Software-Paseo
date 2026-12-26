import { align } from './alignment.mjs';
import { digest } from './factory-config.mjs';
import { candidate } from './factory-journal.mjs';
import { mapImpact, mapWithPendingContracts } from './impact.mjs';
import { projectId } from './references.mjs';
import { parseRoutingJson } from './routing-schema.mjs';

const invalid = 'IMPACT_INVALID';
const stale = 'IMPACT_STALE';
const limit = 'IMPACT_LIMIT';
const maxBytes = 1048576;
const maxItems = 512;
const text = value => typeof value === 'string' && !!value.trim();
const positive = n => Number.isSafeInteger(n) && n > 0;
const unique = list => Array.isArray(list) && new Set(list).size === list.length;
const byComponent = entries => new Map(entries.map(entry => [entry.component, entry]));
const size = value => Buffer.byteLength(JSON.stringify(value));

function check(condition, code = invalid) {
  if (!condition) throw Error(code);
}

function decisionPairs(alignment) {
  check(alignment.status === 'READY' && !alignment.questions?.length &&
    (alignment.decisions === undefined || Array.isArray(alignment.decisions)));
  const answers = new Map();
  for (const { question, answer } of alignment.decisions ?? []) {
    check(text(question) && text(answer) && (!answers.has(question) || answers.get(question) === answer));
    answers.set(question, answer);
  }
  // Conflicting answers were rejected above, so each question has a single sort key.
  return [...answers.keys()].sort().map(question => [question, answers.get(question)]);
}

function planSlices(plan) {
  if (Object.hasOwn(plan, 'slices')) {
    check(!Object.hasOwn(plan, 'sources') && !Object.hasOwn(plan, 'tests'));
    check(Array.isArray(plan.slices) && plan.slices.length);
    return plan.slices;
  }
  return [{ id: 'slice', criteria: plan.demand.criteria.map((_, i) => i + 1),
    sources: plan.sources, tests: plan.tests }];
}

// Check only the declared scope here. The actual graph, budget and policy
// remain subject to the normal preview and opening guards.
function destinations(plan, request, map, pairs) {
  const slices = planSlices(plan);
  const writes = new Set(request.writes);
  const criteria = new Set();
  const tests = new Set();
  const owners = new Map();
  for (const slice of slices) {
    check(text(slice.id) && slice.id !== 'global' && !owners.has(slice.id));
    owners.set(slice.id, slice);
    check(unique(slice.criteria) && slice.criteria.length);
    for (const index of slice.criteria) {
      check(positive(index) && index <= plan.demand.criteria.length);
      criteria.add(index);
    }
    for (const paths of [slice.sources, slice.tests]) {
      check(unique(paths) && paths.length && paths.every(path => writes.has(path)));
    }
    for (const path of slice.tests) {
      check(path.endsWith('.test.mjs') && !tests.has(path));
      tests.add(path);
    }
  }
  check(criteria.size === plan.demand.criteria.length &&
    slices.every(slice => slice.sources.every(path => !tests.has(path))));

  const answers = new Map(pairs);
  const coverage = byComponent(request.coverage ?? []);
  check(coverage.size === (request.coverage?.length ?? 0));
  for (const [component, entry] of coverage) {
    const known = (request.tests ?? []).filter(t => t.component === component);
    if (entry.slice) {
      const slice = owners.get(entry.slice);
      check(slice && (slice.sources.includes(component) ||
        known.some(t => slice.tests.includes(t.path) && (!entry.test || entry.test === t.path))));
    }
    if (entry.test) {
      check(known.some(t => t.path === entry.test && (t.ref || tests.has(t.path))));
    }
    if (entry.ref || entry.question) {
      // mapImpact already verified the actual bytes, lines and optional anchor.
      check(answers.has(entry.question) && entry.ref);
    }
  }
  for (const { component } of map.impacts) check(coverage.has(component));
  for (const { component, ref } of map.gaps) {
    const acceptance = coverage.get(component);
    check(ref && acceptance?.ref && acceptance.question &&
      (acceptance.ref.kind === 'decision' || acceptance.ref.path === ref.path &&
        acceptance.ref.startLine <= ref.startLine && acceptance.ref.endLine >= ref.endLine));
  }
}

function writablePaths(plan) {
  const paths = new Set(plan.documents ?? []);
  for (const slice of planSlices(plan)) {
    for (const path of [...slice.sources, ...slice.tests]) paths.add(path);
  }
  return paths;
}

function origin(component, via, relation, { path, startLine, endLine }) {
  return { component, via, relation, path, startLine, endLine };
}

// Keep a witness per provider/consumer pair and each independently writable declaration.
function followOrigins(roots, origins, visit) {
  const reverse = new Map();
  const visited = new Set(roots);
  const declarations = [];
  for (const entry of origins) {
    if (!reverse.has(entry.via)) reverse.set(entry.via, new Map());
    const group = reverse.get(entry.via);
    if (!group.has(entry.component)) group.set(entry.component, entry);
    if ((entry.relation === 'contract' || entry.relation === 'manual') && visited.has(entry.path))
      declarations.push(entry);
  }
  // A declaration activates its own consumers, never the provider's other links.
  for (const entry of declarations) {
    reverse.get(entry.via).delete(entry.component);
    visit(entry);
    visited.add(entry.component);
  }
  for (const provider of visited) {
    for (const entry of reverse.get(provider)?.values() ?? []) {
      visit(entry);
      visited.add(entry.component);
    }
  }
}

function receipt(plan, request, map) {
  check(plan && typeof plan === 'object' && !Object.hasOwn(plan, 'impact') &&
    text(plan.runId) && plan.routing?.version === 2 && text(plan.routing.dataClass) &&
    plan.demand?.delivery === 'local' && plan.demand.goal === request.goal &&
    Array.isArray(plan.demand.criteria) && plan.demand.criteria.length && plan.demand.criteria.every(text));
  for (const field of ['capacity', 'limit']) {
    if (Object.hasOwn(plan, field)) check(positive(plan[field]));
  }
  const alignment = align(plan.demand);
  const pairs = decisionPairs(alignment);
  if (plan.limit !== undefined) {
    check(plan.limit >= 2 * planSlices(plan).length + (alignment.route === 'full' ? 6 : 3));
  }
  check(pairs.length === (plan.demand.decisions?.length ?? 0));
  destinations(plan, request, map, pairs);
  const { project, files, edges, gaps } = map;
  const origins = map.impacts.filter(i => i.certainty === 'confirmed')
    .map(i => origin(i.component, i.via, i.relation, i.ref));
  const seeded = byComponent(origins);
  const additional = edges.filter(e => !seeded.has(e.consumer))
    .map(e => origin(e.consumer, e.provider, e.relation, e.ref));
  const deltaOrigins = [];
  followOrigins([...writablePaths(plan)].sort(), additional, entry => deltaOrigins.push(entry));
  return {
    version: 1, project, request, files, scopeDigest: digest({ scope: request.scope, files }),
    relationsDigest: digest({ edges, gaps }), origins, ...(deltaOrigins.length && { deltaOrigins }),
    planDigest: digest(plan), decisionsDigest: digest(pairs)
  };
}

function limited(map) {
  const gap = { component: 'scope', reason: 'Limite do comprovante atingido.',
    action: 'Reduzir o recorte e repetir o levantamento.' };
  const result = { ...map, partial: true, warnings: [limit], gaps: [...map.gaps, gap] };
  if (result.gaps.length <= maxItems && size(result) <= maxBytes) return result;
  return { ...result, gaps: [gap], files: [], edges: [], impacts: [], suggestions: [],
    extensions: [], firstWave: [], cycles: [] };
}

export function prepareImpact(root, input) {
  check(input && typeof input === 'object' && !Array.isArray(input));
  const { proposedPlan, ...exploration } = input;
  if (Object.hasOwn(input, 'proposedPlan')) {
    try {
      check(proposedPlan && !Object.hasOwn(proposedPlan, 'impact'));
      parseRoutingJson(Buffer.from(JSON.stringify(proposedPlan)));
    } catch {
      throw Error('ROUTING_PLAN_INVALID');
    }
  }
  const map = mapImpact(root, exploration);
  if (!Object.hasOwn(input, 'proposedPlan') || map.warnings.includes(limit)) return map;
  // Suggestions affect neither the relation set nor the replay request.
  const { changes, capacity, ...request } = exploration;
  let impact;
  try {
    impact = receipt(proposedPlan, request, map);
  } catch {
    throw Error(invalid);
  }
  const result = { ...map, impact };
  if (size(result) > maxBytes) return limited(map);
  try {
    // Apply the existing v2 structural limits to the complete, bound plan.
    parseRoutingJson(Buffer.from(JSON.stringify({ ...proposedPlan, impact })));
  } catch {
    return limited(map);
  }
  return result;
}

// Project a caller's inventory onto the same selection as mapImpact.
// A digest of the old names alone cannot detect a newly added importer.
function projection(scope, inventory) {
  const paths = new Set(scope.files);
  const directories = new Set(scope.directories);
  for (const path of Object.keys(inventory.files)) {
    if (!/\.m?js$/.test(path)) continue;
    const split = path.lastIndexOf('/');
    if (directories.has(split < 0 ? '.' : path.slice(0, split))) paths.add(path);
    check(paths.size <= maxItems, limit);
  }
  return paths;
}

function checkFiles(paths, files, inventory) {
  check(paths.size === files.length, stale);
  for (const { path, sha256 } of files) {
    check(paths.has(path) && inventory.files[path] === sha256, stale);
  }
}

export function verifyImpact(root, plan, baseline) {
  if (!Object.hasOwn(plan, 'impact')) return true;
  try {
    const { impact, ...proposedPlan } = plan;
    check(impact.version === 1 && impact.project === projectId(root) &&
      impact.planDigest === digest(proposedPlan));
    const { request, files } = impact;
    check(!['proposedPlan', 'changes', 'capacity'].some(key => Object.hasOwn(request, key)) &&
      impact.scopeDigest === digest({ scope: request.scope, files }));
    if (baseline !== undefined) checkFiles(projection(request.scope, baseline), files, baseline);
    const fresh = prepareImpact(root, { ...request, proposedPlan });
    check(fresh.impact && digest(fresh.impact) === digest(impact));
    return true;
  } catch {
    throw Error(stale);
  }
}

export function verifyImpactDecisions(plan, alignment) {
  if (!Object.hasOwn(plan, 'impact')) return true;
  try {
    const { impact, ...base } = plan;
    check(impact.version === 1 && impact.planDigest === digest(base) &&
      impact.decisionsDigest === digest(decisionPairs(alignment)) &&
      impact.decisionsDigest === digest(decisionPairs(align(base.demand))));
    return true;
  } catch {
    throw Error(stale);
  }
}

function confirmedDelta(state, current, plan) {
  const revision = state.delivery ? state.delivery.revision : state.current.digest;
  check(current.digest === revision && revision === state.current.digest &&
    digest(current.files) === revision && digest(state.baseline.files) === state.baseline.digest);
  const before = state.baseline.files;
  const allowed = writablePaths(plan);
  const delta = new Set();
  for (const files of [before, current.files]) {
    for (const path of Object.keys(files)) {
      if (before[path] === current.files[path]) continue;
      check(allowed.has(path));
      delta.add(path);
      check(delta.size <= maxItems, limit);
    }
  }
  check(unique(state.files) && state.files.length === delta.size && state.files.every(path => delta.has(path)));
  return [...delta].sort();
}

function candidateRoot(state, current) {
  if (state.delivery || state.mode === 'shared') return state.root;
  // The caller checks ownership before and after this read. Never fall back
  // to the original checkout when a global tree is required.
  const tree = state.trees?.find(t => t.id === 'global');
  check(state.mode === 'worktree' && tree?.cwd && !tree.removed &&
    tree.current?.digest === current.digest, 'WORKTREE_BASE_MISMATCH');
  return candidate(state);
}

// Recognize only a straight-line node:test module. Read the entire token
// stream so a fragment inside a comment, template or nested scope cannot
// supply a title or shadow a binding. Unsupported forms stay pending.
function directAssertions(stream) {
  let token = stream.next().value;
  function take() {
    const current = token;
    token = stream.next().value;
    return current;
  }
  const accept = value => token?.value === value && take();
  const sequence = (...values) => values.every(accept);

  // The graph resolves named imports and their aliases. Exclude a local
  // process binding before relying on process.getBuiltinModule below.
  while (accept('import')) {
    if (!accept('{')) return;
    while (token && !accept('}')) {
      if (take().value === 'process') return;
    }
    if (!sequence('from', '#string', ';')) return;
  }
  const builtins = new Map();
  while (accept('const')) {
    const name = take()?.value;
    if (!sequence('=', 'process', '.', 'getBuiltinModule', '(')) return;
    const id = accept('#string')?.raw;
    if (!['node:test', 'node:assert/strict'].includes(id) || builtins.has(id) ||
        name === 'process' || !sequence(')', ';')) return;
    builtins.set(id, name);
  }
  const runner = builtins.get('node:test');
  const assertion = builtins.get('node:assert/strict');
  if (!runner || !assertion) return;

  const checks = new Map();
  while (token) {
    const startLine = token.row;
    if (!sequence(runner, '(')) return;
    const title = accept('#string')?.raw;
    if (!title || title.includes('\\') || checks.has(title) || checks.size >= maxItems ||
        !sequence(',', '(', ')', '=', '>', assertion, '.') ||
        !(accept('equal') || accept('strictEqual')) || !accept('(')) return;
    const local = take()?.value;
    if (!sequence('(', ')', ',', '#string', ')', ')')) return;
    const end = accept(';');
    if (!end) return;
    checks.set(title, { local, startLine, endLine: end.row });
  }
  return checks;
}

function scan(root, impact, current) {
  const { request, project } = impact;
  const physical = projectId(root);
  const present = path => Object.hasOwn(current.files, path);
  const scope = { ...request.scope, files: request.scope.files.filter(present) };
  const selected = projection(scope, current);
  const uncertain = new Set();
  const declared = new Map();
  for (const file of request.scope.files) if (!present(file)) uncertain.add(file);
  // Only declarations already bound to these bytes may assert links.
  // An edited declaration requires a new decision, even if still valid JSON.
  function replay(entries, consumers) {
    const valid = [];
    for (const entry of entries ?? []) {
      const { ref, provider } = entry;
      if (!present(provider) || ref && (ref.project !== project || ref.sha256 !== current.files[ref.path])) {
        for (const component of consumers(entry)) uncertain.add(component);
        uncertain.add(ref?.path ?? provider);
        continue;
      }
      valid.push(ref ? { ...entry, ref: { ...ref, project: physical } } : entry);
    }
    return valid;
  }
  for (const c of request.contracts ?? []) declared.set(c.id, c.provider);
  const edited = (request.contracts ?? []).filter(({ ref }) =>
    ref.project === project && present(ref.path) && ref.sha256 !== current.files[ref.path]);
  const contracts = replay(request.contracts, c => c.consumers);
  const manual = replay(request.manual, m => [m.consumer]);
  const seeds = new Map();
  for (const seed of request.seeds) {
    const resolved = seed.contract ? { path: declared.get(seed.contract) } : seed;
    seeds.set(JSON.stringify(resolved), resolved);
  }
  if (!scope.files.length && !scope.directories.length) {
    for (const file of impact.files) uncertain.add(file.path);
    return { edges: [], impacts: [], gaps: [], uncertain };
  }
  const known = new Set((request.tests ?? []).filter(t => t.ref).map(t => t.path));
  const assertions = new Map();
  const map = mapWithPendingContracts(root, {
    version: 1, goal: request.goal, scope, contracts, manual, seeds: [...seeds.values()],
    esm: (request.esm ?? []).filter(present)
  }, edited, (file, stream) => {
    if (known.has(file)) assertions.set(file, directAssertions(stream));
  });
  check(map.project === physical);
  check(!map.warnings.includes(limit), limit);
  checkFiles(selected, map.files, current);
  return { ...map, uncertain, assertions };
}

// The seed traversal alone misses dependents of a changed module that
// has itself stopped importing the seed. Follow every affected provider.
function obligations(map, impact, delta) {
  const live = byComponent(map.impacts);
  const prior = byComponent(impact.origins);
  // Only the actual delta activates historical paths outside the seeds.
  // A historical witness never substitutes for a candidate reference.
  followOrigins(delta, impact.deltaOrigins ?? [], entry => {
    if (!prior.has(entry.component)) prior.set(entry.component, entry);
  });
  const components = new Set([...prior.keys(), ...live.keys()]);
  const reverse = new Map();
  for (const edge of map.edges) {
    if (!reverse.has(edge.provider)) reverse.set(edge.provider, []);
    reverse.get(edge.provider).push(edge);
  }
  const gaps = new Map();
  for (const gap of map.gaps) {
    // Follow dependents of newly declared consumers too. Keep their
    // declaration visible even when the same module has an ESM gap.
    if (gap.ref?.kind === 'contract') components.add(gap.component);
    if (gaps.get(gap.component)?.ref?.kind !== 'contract') gaps.set(gap.component, gap);
  }
  const visited = new Set([...delta, ...components]);
  for (const provider of visited) {
    for (const { consumer, relation, ref } of reverse.get(provider) ?? []) {
      if (!live.has(consumer)) live.set(consumer, { component: consumer, via: provider, relation, ref });
      components.add(consumer);
      visited.add(consumer);
    }
  }
  for (const component of gaps.keys()) components.add(component);
  for (const entry of impact.request.coverage ?? []) {
    if (entry.question && !prior.has(entry.component)) components.add(entry.component);
  }
  for (const component of map.uncertain) components.add(component);
  check(components.size <= maxItems, limit);
  return { components, prior, live, gaps };
}

function testProof(state, current, component, entry, request, map) {
  const wave = state.waves.at(-1);
  if (!wave?.integrated || wave.proof?.revision !== current.digest || wave.stale || wave.refuted) return;
  for (const test of request.tests ?? []) {
    const { path, ref, expected } = test;
    if (test.component !== component || entry.test && entry.test !== path) continue;
    // Only a known test with a verified literal expectation for this
    // consumer can bind a slice's proof to the declared behavior.
    const hash = current.files[path];
    if (!ref || ref.subject !== component || ref.anchor !== expected ||
        !hash || ref.sha256 !== hash || state.baseline.files[path] !== hash ||
        wave.proof.tests?.[path] !== hash) continue;
    const owner = state.slices.find(s => s.tests.includes(path));
    if (!owner || entry.slice && owner.id !== entry.slice ||
        !owner.criteria?.some(i => state.routing.plan.demand.criteria[i - 1] === expected)) continue;
    // Bind the actual operand of the assertion to this provider, even
    // when several consumers cite the same title and source interval.
    const call = map.assertions?.get(path)?.get(expected);
    if (!call || call.startLine < ref.startLine || call.endLine > ref.endLine) continue;
    const imports = map.edges.filter(e => e.consumer === path && e.relation === 'import' &&
      [e.symbol].flat().some(binding => binding?.local === call.local));
    if (imports.length !== 1 || imports[0].provider !== component) continue;
    const latest = phase => state.jobs.findLast(j => j.phase === phase && j.sliceId === owner.id);
    const red = latest('RED'), green = latest('GREEN');
    if (red?.valid && !red.stale && !red.refuted && red.acceptance &&
        red.proof?.tests?.[path] === hash && green?.valid && !green.stale && !green.refuted &&
        green.proof?.tests?.[path] === hash) return path;
  }
}

function evaluate(context, component) {
  const { state, current, impact, map, prior, live, base, coverage, gaps, changed } = context;
  const old = prior.get(component);
  const now = live.get(component);
  const entry = coverage.get(component);
  const gap = gaps.get(component);
  const item = { component };
  if (old) item.origin = { ...old, sha256: base.get(old.path) };
  const pendingContract = gap?.ref?.kind === 'contract';
  const ref = pendingContract ? gap.ref : now?.ref ?? gap?.ref;
  if (ref) item.ref = { ...ref, project: impact.project };
  const result = (status, evidence, action) => ({ ...item, status, evidence, action });
  if (pendingContract) return result('unknown', gap.reason, gap.action);
  const reason = entry?.ref;
  const currentDecision = reason && entry.question && current.files[reason.path] === reason.sha256;
  const sameLink = old && now && old.via === now.via && old.relation === now.relation &&
    old.path === now.ref.path;
  if (map.uncertain.has(component) || reason && !currentDecision ||
      !now && (old || reason && !gap)) {
    return result('unknown', 'Origem ou justificativa da base sem confirmação na candidata.',
      'Rever o vínculo histórico e obter prova atual.');
  }
  if (gap && !(currentDecision && gap.ref && gap.ref.sha256 === base.get(gap.ref.path))) {
    return result('unknown', gap.reason, gap.action);
  }
  if (currentDecision && !changed.has(component) &&
      (sameLink && !changed.has(old.path) || !old && !now && gap)) {
    item.ref = reason;
    return result('justified', 'Decisão vinculada e referência conferidas na revisão.',
      'Conferir a aplicabilidade da decisão no parecer.');
  }
  if (entry && now && changed.has(component) && current.files[component]) {
    const path = testProof(state, current, component, entry, impact.request, map);
    if (path) return result('covered', 'Tratamento no delta e prova integrada em ' + path,
      'Revisar a correspondência entre o teste e o comportamento esperado.');
  }
  return result('uncovered', 'Consumidor sem prova específica de tratamento nesta revisão.',
    'Demonstrar o comportamento com teste pertinente ou justificar a compatibilidade.');
}

function compare(state, current, plan) {
  const { impact } = plan;
  check(plan.runId === state.runId && projectId(state.root) === impact.project);
  verifyImpactDecisions(plan, state.alignment);
  checkFiles(projection(impact.request.scope, state.baseline), impact.files, state.baseline);
  const delta = confirmedDelta(state, current, plan);
  const root = candidateRoot(state, current);
  const map = scan(root, impact, current);
  const { components, prior, live, gaps } = obligations(map, impact, delta);
  const context = {
    state, current, impact, map, prior, live, gaps, changed: new Set(delta),
    base: new Map(impact.files.map(f => [f.path, f.sha256])),
    coverage: byComponent(impact.request.coverage ?? [])
  };
  const result = { revision: current.digest, delta, items: [], partial: false, warnings: [] };
  let remaining = maxBytes - size(result);
  for (const component of components) {
    const item = evaluate(context, component);
    remaining -= size(item) + Number(result.items.length > 0);
    check(remaining >= 0, limit);
    result.items.push(item);
    if (item.status === 'unknown') result.partial = true;
  }
  check(projectId(state.root) === impact.project);
  return result;
}

export function compareImpact(state, current) {
  const plan = state.routing?.plan;
  if (!plan || !Object.hasOwn(plan, 'impact')) throw Error('IMPACT_NOT_AVAILABLE');
  try {
    return compare(state, current, plan);
  } catch (error) {
    if ([limit, 'WORKTREE_BASE_MISMATCH'].includes(error.message)) throw Error(error.message);
    throw Error(stale);
  }
}
