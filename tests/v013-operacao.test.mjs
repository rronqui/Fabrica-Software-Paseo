import { attachPanel } from './v013-conducao.test.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { digest } from '../core/factory-config.mjs';
import { inventory, openRun } from '../core/store.mjs';
import { gateNames } from '../core/validation.mjs';
import { next } from '../core/factory-wave.mjs';
import { fixture, hash, project, put, read } from './v011-config.test.mjs';
import { collect, green, phase, propose, sharedGreen } from './v011-integration.test.mjs';

const marker = 'Conservar coluna violeta';
const question = 'Preservar a coluna anterior?';
const decision = { question, answer: 'Sim' };
const extra = { question: 'Incluir mais uma tela?', answer: 'Sim' };
const consumer = 'exportador.mjs';
const product = (f, name) => join(f.root, name);
const snapshot = f => openRun(f.root, f.runId).read();
const request = f => ({
  version: 1, goal: f.plan.demand.goal, seeds: [{ path: 'filtro.mjs' }],
  scope: { files: [], directories: ['.'] }, writes: [...f.plan.sources, ...f.plan.tests]
});

async function bind(f, input = request(f)) {
  const url = new URL('../core/impact-coverage.mjs', import.meta.url);
  assert.ok(fs.existsSync(url));
  const { prepareImpact } = await import(url);
  const { impact } = prepareImpact(f.root, { ...input, proposedPlan: f.plan });
  assert.ok(impact);
  f.plan.impact = impact;
  put(f.planFile, f.plan);
}

function response(out, action, error = null) {
  assert.deepEqual([out.code, out.stderr, out.body?.action, out.body?.error],
    [error ? 1 : 0, '', action, error]);
  const { result, warnings } = out.body;
  assert.ok(Array.isArray(warnings));
  assert.deepEqual(out.body, { version: 1, action, status: error ? 'blocked' : 'ok', warnings, error, result });
  if (error) assert.equal(result, null);
  else assert.ok(result && !Object.hasOwn(result, 'warnings'));
  return result;
}

function local(f, action, arg, error) {
  const out = f.cli(...action.split(' '), f.root, arg);
  const result = response(out, action, error);
  assert.ok(!JSON.stringify(out).includes(JSON.stringify(f.dir).slice(1, -1)));
  if (error) assert.ok(!JSON.stringify(out).includes(marker));
  return result;
}

async function memory(f) {
  const url = new URL('../core/references.mjs', import.meta.url);
  assert.ok(fs.existsSync(url));
  const { projectId } = await import(url);
  const project = projectId(f.root);
  const entry = { id: 'D1', category: 'decision', key: 'campo', scope: 'cliente',
    value: marker, validWhen: 'current' };
  const source = JSON.stringify(entry);
  const path = 'decisoes.jsonl';
  put(product(f, path), source);
  const ref = { version: 1, project, path, sha256: hash(source), startLine: 1, endLine: 1,
    kind: 'decision', subject: 'Cliente', anchor: 'D1' };
  const manifest = { version: 1, project, purpose: 'Conferir compatibilidade do cadastro',
    entries: [{ ...entry, ref }], decisions: [{ key: 'campo', scope: 'cliente',
      active: ['D1'], revoked: false, superseded: [] }] };
  const proof = action => ({ version: 1, action, project, manifestHash: digest(manifest) });
  return { manifest, proof, source, ref, index: product(f, '.factory/runs/.memory-v1/index.json') };
}

test('CLI de impacto e memória opera localmente sem alterar comandos anteriores', async t => {
  const f = fixture(t);
  put(product(f, consumer), "export { value } from './filtro.mjs';\n");
  const input = { ...request(f), coverage: [{ component: consumer, test: f.plan.tests[0] }],
    tests: [{ component: consumer, path: f.plan.tests[0], expected: 'Exportar o valor anterior' }] };
  const file = put(join(f.dir, 'pedido local.json'), input);
  const before = inventory(f.root);
  const map = local(f, 'impact map', file);
  assert.deepEqual(map.impacts.map(i => [i.component, i.distance, i.ref.startLine]), [[consumer, 1, 1]]);
  assert.equal(map.partial, false);
  assert.ok(!Object.hasOwn(map, 'impact'));
  assert.equal(read(file), JSON.stringify(input));
  const approved = { ...input, proposedPlan: f.plan };
  const planBytes = read(f.planFile);
  const bound = local(f, 'impact map', put(file, approved));
  assert.equal(bound.impact.planDigest, digest(f.plan));
  assert.equal(read(file), JSON.stringify(approved));
  assert.equal(read(f.planFile), planBytes);
  local(f, 'impact map', put(file, { ...input, version: 2, goal: marker }), 'IMPACT_INVALID');
  const large = put(product(f, 'grande.mjs'), ' '.repeat(1048577));
  const limited = f.cli('impact', 'map', f.root, put(file, approved));
  const partial = response(limited, 'impact map');
  assert.ok(limited.body.warnings.includes('IMPACT_LIMIT'));
  assert.equal(partial.partial, true);
  assert.ok(partial.gaps.some(g => g.action));
  assert.ok(!Object.hasOwn(partial, 'impact'));
  fs.unlinkSync(large);
  const unknown = f.cli('impact', marker, f.root, file);
  assert.equal(unknown.code, 1);
  assert.equal(unknown.body?.action, null);
  assert.equal(unknown.body?.status, 'blocked');
  assert.ok(!JSON.stringify(unknown).includes(marker));
  assert.deepEqual(inventory(f.root), before);
  assert.ok(!fs.existsSync(f.runDir));

  const m = await memory(f);
  const original = inventory(f.root);
  const manifestFile = put(join(f.dir, 'fontes.json'), m.manifest);
  const query = put(join(f.dir, 'consulta.json'), { version: 1, manifest: m.manifest, subject: 'Cliente', limit: 1 });
  const confirm = action => { f.env.FABRICA_MEMORY_CONFIRMATION = JSON.stringify(m.proof(action)); };
  local(f, 'memory rebuild', manifestFile, 'MEMORY_UNAUTHORIZED');
  assert.ok(!fs.existsSync(m.index));
  confirm('memory query');
  const empty = f.cli('memory', 'query', f.root, query);
  assert.deepEqual(response(empty, 'memory query').items, []);
  assert.ok(empty.body.warnings.includes('MEMORY_UNAVAILABLE'));
  confirm('memory rebuild');
  assert.deepEqual(local(f, 'memory rebuild', manifestFile), { count: 1 });
  const bytes = read(m.index);
  local(f, 'memory query', query, 'MEMORY_UNAUTHORIZED');
  confirm('memory query');
  const { items } = local(f, 'memory query', query);
  assert.deepEqual(items.map(i => [i.id, i.ref, i.excerpt]), [['D1', m.ref, m.source]]);
  assert.equal(read(m.index), bytes);
  delete f.env.FABRICA_MEMORY_CONFIRMATION;
  local(f, 'memory query', query, 'MEMORY_UNAUTHORIZED');
  for (const removed of [true, false])
    assert.deepEqual(local(f, 'memory remove', 'D1'), { removed });
  confirm('memory query');
  assert.deepEqual(local(f, 'memory query', query).items, []);
  delete f.env.FABRICA_MEMORY_CONFIRMATION;
  assert.deepEqual(inventory(f.root), original);
  assert.equal(read(manifestFile), JSON.stringify(m.manifest));
  assert.deepEqual(fs.readdirSync(product(f, '.factory/runs')), ['.memory-v1']);
  assert.deepEqual(f.calls(), []);

  const preview = f.preview();
  assert.equal(f.begin().policyDigest, preview.policyDigest);
  const opened = snapshot(f);
  local(f, 'impact compare', f.runId, 'IMPACT_NOT_AVAILABLE');
  assert.deepEqual(snapshot(f), opened);
  assert.equal(f.run('answer', put(join(f.dir, 'resposta.json'), [extra])).code, 0);
  assert.deepEqual(f.state().alignment.decisions, [extra]);
  assert.deepEqual(f.calls(), []);
});

function refusal(out, code) {
  assert.deepEqual([out.code, out.body, out.stderr], [1, null, code]);
}

// Alterar a fonte na enumeração do inventário, já sob exclusão, sem depender de temporização.
async function raceAtOpening(t) {
  const f = fixture(t);
  await bind(f);
  const signal = join(f.dir, 'troca');
  put(join(f.dir, 'bin/factory.mjs'), [
    "import fs from 'node:fs';",
    'const list = fs.readdirSync;',
    'fs.readdirSync = (dir, options) => {',
    '  if (dir === ' + JSON.stringify(f.root) + ' && options?.withFileTypes &&',
    '      fs.existsSync(' + JSON.stringify(product(f, '.factory/runs/.integrator')) + ')) {',
    '    fs.readdirSync = list;',
    '    fs.writeFileSync(' + JSON.stringify(product(f, 'filtro.mjs')) + ', "export const value = 7;");',
    '    fs.writeFileSync(' + JSON.stringify(signal) + ', "ok");',
    '  }',
    '  return list(dir, options);',
    '};',
    'await import(' + JSON.stringify(new URL('../bin/factory.mjs', import.meta.url).href) + ');'
  ].join('\n'));
  f.mock.dist = f.dir;
  const out = f.run('begin', f.planFile);
  assert.ok(fs.existsSync(signal));
  refusal(out, 'IMPACT_STALE');
  assert.equal(snapshot(f).version, 0);
  assert.deepEqual(f.calls(), []);
}

// Cada ponto usa uma demanda nova e o estado relido sob exclusão para preservar as provas.
async function dispatchGuards(t) {
  const { exclusive } = await import('../core/factory-journal.mjs');
  const saved = process.env;
  try {
    for (const point of [0, 1, 2]) {
      process.env = saved;
      const f = fixture(t);
      Object.assign(f.plan.demand, { questions: [question], decisions: [decision] });
      await bind(f);
      f.begin();
      process.env = { ...f.env };
      const run = openRun(f.root, f.runId);
      const snap = run.read();
      let state;
      let checks = 0, sends = 0, catalogs = 0;
      const workspace = { workspaceId: 'ws-original', cwd: f.root };
      const change = () => state.alignment.decisions.push(extra);
      const adapter = {
        listProviders() {
          catalogs++;
          return [{ provider: 'provedor-a', status: 'available', enabled: 'Enabled', defaultMode: 'modo-a' }];
        },
        listModels: () => [{ id: 'modelo-a', thinkingOptionIds: ['medium', 'high'] }],
        authority: () => ({ authority: 'local-a' }),
        resolveWorkspace: () => workspace,
        lookupWorkspace() {
          if (++checks === point) change();
          return workspace;
        },
        start() { sends++; }
      };
      await assert.rejects(exclusive(run, ctx => {
        state = ctx.state;
        if (!point) change();
        ctx.beforeEffect = () => {};
        return next(ctx, adapter);
      }, false, snap), { message: 'IMPACT_STALE' });
      assert.equal(sends, 0);
      if (!point) assert.equal(catalogs, 0);
      assert.equal(state.jobs.length, point === 2 ? 1 : 0);
      if (point === 2) {
        assert.equal(state.jobs[0].state, 'absent');
        assert.equal(state.jobs[0].absenceProof.kind, 'not-invoked');
      }
    }
  } finally { process.env = saved; }
}

test('Abertura e retomada preservam o vínculo de impacto antes da reserva e informam erros estáveis', async t => {
  const f = fixture(t);
  Object.assign(f.plan.demand, { questions: [question], decisions: [decision] });
  await bind(f);
  const preview = f.preview();
  assert.deepEqual([preview.autonomy, preview.minimum, preview.firstWave], ['manual', 5, ['slice']]);
  const bytes = read(f.planFile);
  const added = put(product(f, consumer), "import './filtro.mjs';\n");
  f.preview('IMPACT_STALE');
  refusal(f.run('begin', f.planFile), 'IMPACT_STALE');
  const denied = f.cli('run', f.root, f.planFile);
  assert.deepEqual([denied.code, denied.body?.action, denied.body?.error, denied.stderr],
    [1, 'run', 'IMPACT_STALE', '']);
  assert.equal(snapshot(f).version, 0);
  assert.deepEqual(f.calls(), []);
  assert.equal(read(f.planFile), bytes);
  fs.unlinkSync(added);
  put(product(f, 'fora.txt'), marker);
  assert.equal(f.preview().policyDigest, preview.policyDigest);
  const opened = f.cli('run', f.root, f.planFile);
  assert.deepEqual([opened.code, opened.body?.result?.generation, opened.body?.result?.nextAction],
    [0, 1, 'wave next']);
  const frozen = f.state().routing;
  assert.deepEqual([frozen.version, frozen.rule, frozen.plan, frozen.digest], [3, 2, f.plan, preview.policyDigest]);
  const answer = row => f.run('answer', put(join(f.dir, 'resposta.json'), [row]));
  assert.equal(answer(decision).code, 0);
  const before = snapshot(f);
  assert.deepEqual(before.value.alignment.decisions, [decision]);
  for (const row of [{ question, answer: marker }, extra]) {
    refusal(answer(row), 'IMPACT_STALE');
    assert.deepEqual(snapshot(f), before);
  }
  assert.equal(f.run('resume').body.result.remaining, frozen.limit);
  assert.deepEqual(f.state().routing, frozen);
  assert.deepEqual(f.state().jobs, []);
  assert.deepEqual(f.calls(), []);
  await dispatchGuards(t);

  // Reproduzir uma resposta adicional gravada por leitor anterior, com geração e integridade válidas.
  const run = openRun(f.root, f.runId);
  const old = run.read();
  old.value.alignment.decisions.push(extra);
  run.save(old.value, old.version);
  f.wave('next', 'IMPACT_STALE');
  assert.equal(f.wave().remaining, frozen.limit);
  assert.deepEqual(f.state().jobs, []);
  assert.deepEqual(f.starts(), []);
  await raceAtOpening(t);
});

// Dublê do executável do cenário worktree. O adaptador offline intercepta os
// processos e encaminha somente as operações simuladas para este identificador.
function repository(cp, fs, path, options) {
  const { root, gitExe, sources, bound, faultAt } = options;
  const known = new Set(bound);
  const head = 'a'.repeat(40);
  const spawn = cp.spawnSync;
  let observations = 0;
  cp.spawnSync = (exe, args, opts) => {
    if (exe !== gitExe) return spawn(exe, args, opts);
    const { cwd } = opts;
    if (cwd !== root && !known.has(cwd)) throw Error('Árvore desconhecida');
    const [, , op, arg] = args;
    const ok = (stdout = '') => ({ status: 0, stderr: '', stdout });
    if (op === 'status' && arg === '--porcelain=v2') {
      const changed = cwd !== root && ++observations === faultAt;
      const branch = cwd === root ? 'main' : changed ? 'outra' : '(detached)';
      return ok('# branch.oid ' + head + '\0# branch.head ' + branch + '\0');
    }
    if (op === 'ls-files' && arg === '--stage') return ok(sources.join('\0') + '\0');
    if (op === 'status' && arg === '--porcelain=v1') return ok();
    if (op === 'rev-parse' && arg === '--show-toplevel') return ok(cwd);
    const dir = args.at(-2);
    if (op === 'worktree' && arg === 'add' && cwd === root && args.at(-1) === head &&
        path.dirname(dir) === path.dirname(root) && /^\.fabrica-[a-f0-9-]{36}$/.test(path.basename(dir))) {
      fs.mkdirSync(dir);
      fs.writeFileSync(path.join(dir, '.git'), 'fixture');
      for (const name of sources) fs.copyFileSync(path.join(root, name), path.join(dir, name));
      known.add(dir);
      return ok();
    }
    if (op === 'worktree' && arg === 'remove' && cwd === root && known.delete(args.at(-1))) {
      fs.renameSync(args.at(-1), args.at(-1) + '.retirada');
      return ok();
    }
    throw Error('Operação não prevista');
  };
}

function treeCommand(f, action, faultAt = 0, row) {
  const drive = action === 'resume';
  const launch = drive ? f.dir : project;
  if (drive) put(join(f.dir, 'bin/factory.mjs'),
    'import { simulate } from "' + new URL('./v012-conducao.test.mjs', import.meta.url).href + '";\n' +
    'simulate("normal");\nawait import("' + new URL('../bin/factory.mjs', import.meta.url).href + '");');
  const script = 'import cp from "node:child_process";import fs from "node:fs";import path from "node:path";' +
    'if(fs.existsSync("offline.json"))(' + repository.toString() + ')(cp,fs,path,JSON.parse(fs.readFileSync("offline.json")));';
  const mock = { dist: launch, git: true, gitExe: join(f.dir, 'git-offline'), faultAt,
    sources: ['filtro.mjs', consumer, 'regra.md'], bound: f.state().trees.map(t => t.cwd) };
  Object.assign(f.mock, mock);
  f.env.NODE_OPTIONS = '--import=data:text/javascript;base64,' + Buffer.from(script).toString('base64');
  try {
    if (action === 'accept') {
      const { assignmentId, proofDigest, id } = row;
      return f.run('accept', 'RED', id, put(join(f.dir, 'aceite.json'), {
        assignmentId, proofDigest, reviewer: 'revisor-local', reason: 'Asserção conferida.'
      }));
    }
    return action === 'compare' ? f.cli('impact', 'compare', f.root, f.runId) : f.run(action);
  } finally {
    for (const key of Object.keys(mock)) delete f.mock[key];
    delete f.env.NODE_OPTIONS;
  }
}

async function worktree(t) {
  const f = fixture(t);
  f.config.parallelism.workspace = 'worktree';
  put(f.configFile, { ...f.config, autonomy: 'recover' });
  fs.mkdirSync(product(f, '.git'));
  put(product(f, consumer), "export { value } from './filtro.mjs';\n");
  const reason = 'A exportação mantém o nome value.';
  put(product(f, 'regra.md'), reason);
  Object.assign(f.plan.demand, { questions: [question], decisions: [decision] });
  const { projectId } = await import('../core/references.mjs');
  const ref = { version: 1, project: projectId(f.root), path: 'regra.md', sha256: hash(reason),
    startLine: 1, endLine: 1, kind: 'decision', subject: 'Exportação' };
  await bind(f, { ...request(f), scope: { files: ['filtro.mjs', consumer, ref.path], directories: [] },
    coverage: [{ component: consumer, question, ref }] });
  f.begin();
  assert.equal(treeCommand(f, 'resume').body?.result?.nextAction, 'accept');
  assert.equal(treeCommand(f, 'accept', 0, f.wave().slices[0]).code, 0);
  assert.equal(treeCommand(f, 'resume').body?.result?.nextAction, 'promote');
  const saved = snapshot(f);
  const { trees, current, baseline } = saved.value;
  const global = trees.find(tree => tree.id === 'global');
  assert.equal(inventory(f.root).digest, baseline.digest);
  assert.notEqual(current.digest, baseline.digest);
  assert.equal(inventory(global.cwd).digest, current.digest);
  const calls = f.calls().length;
  const result = response(treeCommand(f, 'compare'), 'impact compare');
  assert.equal(result.revision, current.digest);
  assert.deepEqual(result.items.map(i => [i.component, i.status]), [[consumer, 'justified']]);
  for (const at of [1, 2]) {
    response(treeCommand(f, 'compare', at), 'impact compare', 'WORKTREE_BASE_MISMATCH');
    assert.equal(inventory(global.cwd).digest, current.digest);
  }
  const metadata = join(global.cwd, '.git');
  const held = join(f.dir, 'vinculo');
  fs.renameSync(metadata, held);
  try {
    assert.equal(inventory(global.cwd).digest, current.digest);
    response(treeCommand(f, 'compare'), 'impact compare', 'WORKTREE_BASE_MISMATCH');
  } finally { fs.renameSync(held, metadata); }
  const reads = f.calls().slice(calls);
  assert.ok(reads.some(c => c.op === 'git'));
  assert.ok(reads.every(c => c.op === 'git' && ['status', 'ls-files'].includes(c.args[2])));
  assert.deepEqual(snapshot(f), saved);
  // Encerrar as sessões simuladas e manter os workspaces para o núcleo arquivar.
  const sessions = read(f.mock.sessions).trim().split('\n').map(line => JSON.parse(line));
  put(f.mock.sessions, sessions.filter(row => row.created).map(row => JSON.stringify(row)).join('\n') + '\n');
  assert.equal(f.starts().length, 0);
  assert.equal(treeCommand(f, 'promote').code, 0);
  const delivered = snapshot(f);
  assert.equal(delivered.value.delivery.revision, current.digest);
  assert.ok(trees.every(tree => !fs.existsSync(tree.cwd)));
  const effects = f.calls();
  const final = local(f, 'impact compare', f.runId);
  assert.equal(final.revision, current.digest);
  assert.deepEqual(final.items, result.items);
  assert.deepEqual(snapshot(f), delivered);
  assert.deepEqual(f.calls(), effects);
}

function privateDataAbsent(value, m) {
  const output = JSON.stringify(value);
  for (const token of [marker, m.manifest.purpose, digest(m.manifest), '.memory-v1', 'FABRICA_MEMORY_CONFIRMATION'])
    assert.ok(!output.includes(token), 'Dado de memória na saída operacional');
}

function promptFor(f, job, comparison) {
  const prompt = f.starts().find(s => s.labels.assignment === job.assignmentId)?.prompt;
  assert.equal(typeof prompt, 'string');
  assert.equal(job.revision, comparison.revision);
  assert.ok(prompt.includes(comparison.revision));
  assert.ok(prompt.includes(consumer), 'Consumidor indireto ausente do delta precisa constar da pendência');
  assert.match(prompt, /uncovered|sem cobertura|sem prova|não cobert/iu);
  assert.match(prompt, /impact compare|impacto|cobertura/iu);
  assert.ok(JSON.stringify(prompt).length < 30000);
  return prompt;
}

test('Revisão e validação recebem a cobertura da candidata sem divulgar memória', async t => {
  const f = fixture(t);
  const m = await memory(f);
  put(product(f, 'base.mjs'), 'export const base = 1;\n');
  put(product(f, consumer), "export { value } from './filtro.mjs';\n");
  // Antes de GREEN o exportador não depende da semente. Só a candidata revela o caminho.
  await bind(f, { ...request(f), seeds: [{ path: 'base.mjs' }],
    scope: { files: ['base.mjs', 'filtro.mjs', consumer], directories: [] } });
  assert.deepEqual(f.plan.impact.origins, []);
  const url = new URL('../core/memory.mjs', import.meta.url);
  assert.ok(fs.existsSync(url));
  const { rebuildMemory, queryMemory } = await import(url);
  assert.deepEqual(rebuildMemory(f.root, m.manifest, m.proof('memory rebuild')), { count: 1 });
  const query = { version: 1, manifest: m.manifest, subject: 'Cliente' };
  assert.equal(queryMemory(f.root, query, m.proof('memory query')).items[0]?.excerpt, m.source);

  const [first] = sharedGreen(f);
  propose(f, first, 'export const value = 2;\n');
  assert.equal(collect(f, first).code, 0);
  f.wave('resume');
  assert.equal(phase(f, 'GREEN')[0].diagnostic?.failureKind, 'PROOF_FAILED');
  assert.equal(f.run('request', 'GREEN', 'slice', 'Corrigir o valor de retorno').code, 0);
  const retry = phase(f, 'GREEN').at(-1);
  assert.equal(retry.previousAssignmentId, first.assignmentId);
  propose(f, retry, "import './base.mjs';\n" + green);
  assert.equal(collect(f, retry).code, 0);
  f.wave('resume');
  const integrated = snapshot(f);
  const effects = f.calls();
  const comparison = local(f, 'impact compare', f.runId);
  assert.deepEqual(snapshot(f), integrated);
  assert.deepEqual(f.calls(), effects);
  assert.equal(comparison.revision, inventory(f.root).digest);
  assert.notEqual(comparison.revision, integrated.value.baseline.digest);
  assert.ok(!comparison.delta.includes(consumer));
  assert.equal(comparison.items.find(i => i.component === consumer)?.status, 'uncovered');
  const evidence = consumer + ' sem prova de compatibilidade em ' + comparison.revision;
  f.wave('next');
  const reviews = f.state().jobs.filter(j => j.phase === 'REVIEW');
  assert.deepEqual(reviews.map(j => j.axis).sort(), ['requirements', 'technical']);
  for (const job of reviews) {
    const prompt = promptFor(f, job, comparison);
    assert.match(prompt, /evidence/);
    f.reply(job, 'PASS', { findings: [], evidence });
    assert.equal(collect(f, job).code, 0);
  }
  fs.unlinkSync(m.index);
  assert.deepEqual(local(f, 'impact compare', f.runId), comparison);
  f.wave('next');
  const [validator] = phase(f, 'validate');
  const prompt = promptFor(f, validator, comparison);
  for (const word of ['traceability', 'contract', 'BLOCKED', 'FAIL', 'SPEC-CONTRATO'])
    assert.ok(prompt.includes(word));
  assert.equal(gateNames.length, 10);
  const gates = Object.fromEntries(gateNames.map(key => [key, { status: 'PASS', evidence: 'Conferido ' + key }]));
  gates.traceability = { status: 'FAIL', origin: 'SPEC-CONTRATO', evidence };
  f.reply(validator, 'BLOCKED', { findings: [], evidence, gates });
  assert.equal(collect(f, validator).code, 0);
  assert.deepEqual(phase(f, 'validate')[0].result.gates, gates);
  const starts = f.starts();
  assert.equal(f.run('promote').code, 1);
  assert.equal(f.run('request', 'RED', 'slice', 'Lacuna sem causa atribuída').code, 1);
  assert.deepEqual(f.starts(), starts);
  assert.ok(!f.state().delivery);
  assert.deepEqual(f.state().routing.plan.impact, f.plan.impact);
  const status = f.run('status'), report = f.run('report');
  assert.deepEqual([status.code, report.code], [0, 0]);
  const { started, cutoff } = report.body.result.window;
  const f9 = f.run('report', '--f9', put(join(f.dir, 'f9.json'), {
    from: started, to: cutoff, target: 'demo', source: 'motor', observer: 'equipe', runId: 'ensaio01'
  }));
  assert.equal(f9.code, 0);
  assert.equal(f9.body.records.length, 1);
  privateDataAbsent([status.body, report.body, f9.body, starts, comparison], m);
  await worktree(t);

  // A decisão da pausa é mais específica do que o comando genérico da onda.
  const panel = attachPanel(f);
  panel.pin();
  const { result, commands, writes } = panel.invoke(panel.run('resume'));
  assert.equal(result.body.result.owner, 'requirements-reader');
  assert.deepEqual(commands, ['show', 'ticket']);
  assert.deepEqual(f.starts(), starts);
  assert.match(writes[0], /leitor.*requisitos|requirements-reader/i);
  assert.match(writes[0], /esclarec|clarify/i);
  assert.doesNotMatch(writes[0], /request|privad[oa]|exportador|violeta/i);
});

for (const [origin, owner, role, path] of [
  ['CODIGO', 'implementer', 'GREEN', 'filtro.mjs'],
  ['TESTE', 'test-author', 'RED', 'filtro.test.mjs']
]) {
  test('Responsável pela correção no painel coincide com a retomada manual de ' + role, t => {
    const f = fixture(t);
    const [job] = sharedGreen(f);
    propose(f, job, green);
    f.wave('resume');
    f.wave('next');
    for (const key of ['review-technical', 'review-requirements'])
      f.reply(phase(f, key)[0], 'PASS', { findings: [] });
    f.wave('resume');
    f.wave('next');
    const [validator] = phase(f, 'validate');
    const evidence = 'Diagnóstico privado';
    const gates = Object.fromEntries(gateNames.map(key => [key, { status: 'PASS', evidence }]));
    gates.contract = { status: 'FAIL', origin, evidence };
    f.reply(validator, 'FAIL', { gates, findings: [{ priority: 1, file_path: path, title: evidence,
      body: evidence, confidence: 1, line_start: 1, line_end: 1 }] });
    assert.equal(collect(f, validator).code, 0);
    const panel = attachPanel(f);
    panel.pin();
    const before = snapshot(f);
    const starts = f.starts();
    const { result, writes } = panel.invoke(panel.run('resume'));
    assert.equal(result.body.result.owner, owner);
    assert.equal(result.body.result.generation, before.version);
    assert.deepEqual(f.starts(), starts);
    assert.equal(writes.length, 1);
    assert.doesNotMatch(writes[0], /privado|filtro/i);
    assert.ok(writes[0].includes(role), writes[0]);
    assert.match(writes[0], /request/);
  });
}
