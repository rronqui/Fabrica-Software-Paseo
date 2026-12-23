import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { once } from 'node:events';
import { isMainThread, Worker, workerData } from 'node:worker_threads';
import { inventory, openRun } from '../core/store.mjs';
import { gateNames } from '../core/validation.mjs';
import { routingErrorCode } from '../core/routing-authority.mjs';
import { documents, fixture, hash, put, read } from './v011-config.test.mjs';
import { worktreeBatch } from './v011-compat.test.mjs';
import { accept, assertion, collect, green, phase, product, propose, reviewAndValidate,
  sharedGreen, status, wrong } from './v011-integration.test.mjs';

// Base fixa do ensaio. Interceptar o executável fictício antes do dublê
// offline. O núcleo continua responsável por inventário, diário, TAP e retirada.
function backend(cp, fs, path, options) {
  if (!options) return;
  const { root } = options;
  const base = path.dirname(root);
  const head = 'a'.repeat(40);
  const trees = new Set();
  const spawn = cp.spawnSync;
  cp.spawnSync = (file, args, opts) => {
    if (file !== options.gitExe) {
      const result = spawn(file, args, opts);
      if (options.afterProof && file === process.execPath && opts.cwd === root &&
          args.includes('--test') && result.status === 0) {
        fs.writeFileSync(options.afterProof, 'troca após TAP');
        delete options.afterProof;
      }
      return result;
    }
    const { cwd } = opts;
    const [, , op, arg] = args;
    const output = (stdout = '') => ({ status: 0, stdout, stderr: '' });
    if (cwd !== root && !trees.has(cwd) &&
        !(options.revokeOnIntent && options.bound.includes(cwd))) throw Error('árvore desconhecida');
    if (op === 'status' && arg === '--porcelain=v2')
      return output('# branch.oid ' + head + '\0# branch.head ' + (cwd === root ? 'main' : '(detached)') + '\0');
    if (op === 'status' && arg === '--porcelain=v1') return output();
    if (op === 'ls-files' && arg === '--stage') return output(options.sources.join('\0') + '\0');
    if (op === 'rev-parse' && arg === '--show-toplevel') return output(cwd);
    const dir = args.at(-2);
    if (op === 'worktree' && arg === 'add' && cwd === root && args.at(-1) === head &&
        path.dirname(dir) === base && /^\.fabrica-[a-f0-9-]{36}$/.test(path.basename(dir))) {
      fs.mkdirSync(dir);
      fs.writeFileSync(path.join(dir, '.git'), 'fixture');
      for (const name of options.sources) fs.copyFileSync(path.join(root, name), path.join(dir, name));
      trees.add(dir);
      return output();
    }
    if (op === 'worktree' && arg === 'remove' && cwd === root && trees.delete(args.at(-1))) {
      fs.renameSync(args.at(-1), args.at(-1) + '.retirada');
      return output();
    }
    throw Error('operação inesperada na base de teste');
  };
}

const preload = '--import=data:text/javascript;base64,' + Buffer.from(
  'import cp from "node:child_process";import fs from "node:fs";import path from "node:path";' +
  'import {workerData,isMainThread} from "node:worker_threads";(' + backend.toString() +
  ')(cp,fs,path,isMainThread?JSON.parse(fs.readFileSync("offline.json")):workerData?.options);'
).toString('base64');

function treeBase(f, single = true) {
  if (single) {
    f.plan.slices.length = f.plan.demand.criteria.length = 1;
    fs.unlinkSync(product(f, 'ordem.mjs'));
  }
  fs.unlinkSync(product(f, 'resumo.mjs'));
  f.config.parallelism.workspace = 'worktree';
  put(f.configFile, f.config);
  fs.mkdirSync(product(f, '.git'));
  Object.assign(f.mock, { git: true, gitExe: join(f.dir, 'git-offline'),
    sources: single ? ['filtro.mjs'] : ['filtro.mjs', 'ordem.mjs'] });
  f.begin();
  worktreeBatch(f, 'RED', single ? ['filtro'] : ['filtro', 'ordem']);
}

const identity = file => {
  const s = fs.statSync(file, { bigint: true });
  return s.dev + ':' + s.ino;
};
const gates = Object.fromEntries(gateNames.map(k => [k, { status: 'PASS', evidence: 'ensaio ' + k }]));
const axes = ['review-technical', 'review-requirements'];

function validate(f, reason) {
  f.wave('next');
  for (const key of axes) f.reply(phase(f, key).at(-1), 'PASS', { findings: [] });
  f.wave('resume');
  f.wave('next');
  const v = phase(f, 'validate').at(-1);
  if (reason) {
    f.reply(v, 'FAIL', { findings: [reason], gates: { ...gates,
      contract: { status: 'FAIL', origin: 'CODIGO', evidence: reason } } });
    collect(f, v);
    assert.equal(phase(f, 'validate').at(-1).diagnostic.failureKind, 'QUALITY_BLOCKED');
  } else {
    f.reply(v, 'PASS', { findings: [], gates });
    assert.equal(f.wave('resume').nextAction, 'promote');
  }
  return v;
}

function deliver(f) {
  const before = f.state();
  const result = f.run('promote');
  assert.equal(result.code, 0, 'promoção da revisão aprovada / ' + result.stderr);
  const published = f.state();
  assert.equal(published.delivery.revision, before.current.digest);
  assert.deepEqual(inventory(f.root), before.current);
  assert.deepEqual(f.run('promote'), result);
  assert.deepEqual(f.state().journal, published.journal);
  assert.deepEqual(f.state().delivery, published.delivery);
  return result;
}

// Uma alteração por vez. Aceitar também rejeição autenticada pelo próprio
// store para entradas que não são sequer checkpoints admissíveis.
function perturb(f, changes) {
  const run = openRun(f.root, f.runId);
  const before = inventory(f.root);
  const errors = {};
  for (const [name, change] of Object.entries(changes)) {
    const { value, version } = run.read();
    const copy = structuredClone(value);
    change(copy);
    assert.notDeepEqual(copy, value);
    try { run.save(copy, version); }
    catch (e) {
      assert.equal(routingErrorCode(e), 'ROUTING_CHECKPOINT_INVALID');
      assert.equal(run.read().version, version);
      continue;
    }
    const p = f.run('promote');
    const after = run.read();
    if (p.code !== 1 || !/^(INTEGRATION_CONFLICT|RECOVERY_REQUIRED|PROPOSAL_INVALID|ROUTING_CHECKPOINT_INVALID)$/.test(p.stderr))
      errors[name] = [p.code, p.stderr];
    assert.deepEqual(inventory(f.root), before);
    assert.deepEqual(after.value.delivery, value.delivery, name);
    run.save(value, after.version);
  }
  return errors;
}

function documentsFlow(f, scenario) {
  f.full();
  f.begin();
  f.wave('next');
  const [d] = phase(f, 'draft');
  const delta = scenario !== 'COMPLETE';
  const path = documents[0];
  const bytes = 'Documentação revisada\n';
  if (delta) {
    const dir = product(f, d.proposalDir);
    const raw = JSON.stringify({ version: 1, assignment: d.assignmentId, revision: d.revision, files: [
      { path, before: hash(read(product(f, path))), after: hash(bytes), size: Buffer.byteLength(bytes) },
    ] });
    put(join(dir, 'payload/0'), bytes);
    put(join(dir, 'manifest.json'), raw);
    f.reply(d, 'PROPOSED', { manifestHash: hash(raw) });
  } else f.reply(d, 'COMPLETE', { sources: documents });
  assert.equal(collect(f, d).code, 0);
  f.wave('resume');
  const prepared = inventory(f.root);
  const [draft] = phase(f, 'draft');
  const receipt = draft.receipt ?? draft.result;
  assert.deepEqual([receipt.status, receipt.sources, draft.receipt?.output ?? draft.output],
    ['COMPLETE', documents, prepared.digest]);
  assert.equal(f.state().journal.length, Number(delta));
  if (delta) assert.equal(read(product(f, path)), bytes);
  else assert.deepEqual(prepared, draft.base);
  f.wave('next');
  const readers = f.state().jobs.slice(1);
  assert.deepEqual(readers.map(j => j.routingKey).sort(), ['architecture', 'requirements']);
  for (const j of readers) {
    assert.equal(j.revision, prepared.digest);
    f.reply(j, 'COMPLETE', { sources: documents });
  }
  f.wave('resume');
  f.wave('next');
  const [red] = phase(f, 'RED');
  assert.equal(red.revision, prepared.digest);
  propose(f, red, assertion(f, 'slice'));
  accept(f, f.wave('resume').slices);
  f.wave('next');
  const [job] = phase(f, 'GREEN');
  propose(f, job, green);
  f.wave('resume');
  reviewAndValidate(f, 2);
  assert.equal(f.wave('resume').nextAction, 'promote');
  if (!delta) return deliver(f);
  const run = openRun(f.root, f.runId);
  const { value, version } = run.read();
  const [row] = value.journal;
  assert.equal(row.assignmentId, d.assignmentId);
  const data = product(f, row.name + '.data');
  const before = inventory(f.root);
  if (scenario === 'íntegro e reconfirmação') {
    assert.equal(collect(f, job).code, 0);
    deliver(f);
    const delivery = f.state().delivery;
    const errors = perturb(f, {
      ordem: s => s.journal.push(s.journal.shift()),
      revisão: s => { s.journal[0].baseDigest = prepared.digest; },
      elo: s => { s.journal.shift(); },
    });
    const payload = product(f, d.proposalDir + '/payload/0');
    assert.equal(read(payload), bytes);
    put(payload, 'proposta divergente');
    const proposal = f.run('promote');
    put(payload, bytes);
    fs.renameSync(data, data + '.original');
    put(data, bytes);
    assert.notEqual(identity(data), row.stagedId);
    const swapped = f.run('promote');
    fs.renameSync(data, data + '.substituta');
    fs.renameSync(data + '.original', data);
    assert.equal(identity(data), row.stagedId);
    put(data, 'conteúdo adulterado');
    const damaged = f.run('promote');
    const resume = f.cli('wave', 'resume', f.root, f.runId);
    assert.deepEqual(f.state().delivery, delivery);
    assert.deepEqual(inventory(f.root), before);
    assert.deepEqual({ errors, proposal: proposal.code, swapped: swapped.code, damaged: damaged.code, resume: resume.code },
      { errors: {}, proposal: 1, swapped: 1, damaged: 1, resume: 1 });
    return;
  }
  if (scenario === 'após prova') f.mock.afterProof = data;
  else {
    value.journal = value.journal.filter(r => r.batch !== row.batch);
    run.save(value, version);
    const saved = run.read().value;
    assert.equal(saved.journal.length, 2);
    assert.deepEqual(saved.jobs[0].receipt, receipt);
    assert.equal(read(data), bytes);
    assert.deepEqual(inventory(f.root), before);
  }
  const p = f.run('promote');
  const delivered = !!f.state().delivery;
  if (scenario === 'após prova') assert.equal(read(data), 'troca após TAP');
  const checkpoint = run.read();
  const replay = collect(f, job);
  assert.deepEqual(run.read(), checkpoint);
  assert.deepEqual(inventory(f.root), before);
  assert.deepEqual({ code: p.code, delivered, replay: replay.code, error: replay.body.error },
    { code: 1, delivered: false, replay: 1, error: 'ROUTING_COLLECTION_INCONCLUSIVE' });
  assert.match(p.stderr, /^(INTEGRATION_CONFLICT|RECOVERY_REQUIRED|PROPOSAL_INVALID)$/);
}

function retry(f) {
  treeBase(f);
  f.wave('next');
  const [job] = phase(f, 'GREEN');
  const file = join(job.cwd, 'filtro.mjs');
  put(file, wrong);
  f.reply(job, 'GREEN');
  f.wave('resume');
  const [failed] = phase(f, 'GREEN');
  assert.equal(failed.diagnostic.failureKind, 'PROOF_FAILED');
  assert.equal(failed.output, inventory(job.cwd).digest);
  const revoke = structuredClone(f.config);
  revoke.restrictions.allowedTargets = [job.routingDecision.selected === 'alto' ? 'medio' : 'alto'];
  // O veto do dublê usa um filho separado com as árvores já vinculadas.
  f.mock.bound = f.state().trees.map(tree => tree.cwd);
  f.mock.revokeOnIntent = revoke;
  f.env.NODE_OPTIONS = preload;
  const reason = 'corrigir a prova local';
  const request = f.run('request', 'GREEN', 'filtro', reason);
  delete f.mock.revokeOnIntent;
  delete f.env.NODE_OPTIONS;
  put(f.configFile, f.config);
  assert.equal(request.code, 1);
  assert.equal(f.calls().filter(c => c.op === 'revoke').length, 1);
  const [, absent] = phase(f, 'GREEN');
  assert.deepEqual([absent.state, absent.absenceProof, absent.executionId, absent.executionProof],
    ['absent', { kind: 'not-invoked', correlation: absent.correlation }, undefined, undefined]);
  assert.equal(f.wave().remaining, 17);
  assert.equal(f.run('retry-absent', absent.assignmentId).code, 0);
  const attempts = phase(f, 'GREEN');
  const last = attempts[2];
  assert.deepEqual(attempts.map(j => [j.executionAttempt, j.attempt]), [[1, 0], [2, 1], [3, 1]]);
  for (const k of ['assignmentId', 'correlation']) assert.equal(new Set(attempts.map(j => j[k])).size, 3);
  for (const [i, next] of attempts.entries()) {
    assert.equal(next.routingDecision.selected, failed.routingDecision.selected);
    assert.deepEqual([next.cwd, next.workspaceId], [job.cwd, job.workspaceId]);
    if (!i) continue;
    assert.equal(next.previousAssignmentId, attempts[i - 1].assignmentId);
    assert.equal(next.reentryId, job.assignmentId);
    assert.equal(next.revision, failed.output);
    assert.deepEqual(next.retryReason, { reason, diagnostic: failed.diagnostic.evidenceDigest });
  }
  assert.equal(read(file), wrong);
  assert.equal(f.wave().remaining, 16);
  assert.equal(f.state().waves[0].reentries, 1);
  assert.equal(f.starts().length, 3);
  assert.notEqual(failed.executionId, last.executionId);
  assert.ok(!f.starts().some(s => s.labels.assignment === absent.assignmentId));
  put(file, green);
  f.reply(last, 'GREEN');
  f.wave('resume');
  validate(f);
  assert.equal(f.wave().remaining, 13);
  assert.equal(f.starts().length, 6);
  const [historical, , winner] = phase(f, 'GREEN');
  assert.equal(historical.valid, false);
  assert.deepEqual(historical.diagnostic, failed.diagnostic);
  assert.ok(winner.valid);
  assert.equal(winner.proof.revision, winner.output);
  const [accepted] = phase(f, 'RED');
  assert.equal(accepted.acceptance.proofDigest, accepted.proofDigest);
  assert.deepEqual(winner.proof.tests, accepted.proof.tests);
  const jobs = s => s.jobs.filter(j => j.phase === 'GREEN');
  const errors = perturb(f, {
    ausência: s => { jobs(s)[1].absenceProof.correlation = last.correlation; },
    motivo: s => { jobs(s)[2].retryReason.reason = 'outra correção'; },
    diagnóstico: s => { jobs(s)[2].retryReason.diagnostic = hash('outro'); },
    predecessor: s => { jobs(s)[2].previousAssignmentId = job.assignmentId; },
    base: s => { jobs(s)[0].manifest[0].before = hash('base divergente'); },
  });
  assert.deepEqual(errors, {});
  deliver(f);
  assert.equal(f.state().metrics.reentries, 1);
  assert.equal(read(product(f, 'filtro.mjs')), green);
}

function succession(f, tree) {
  Object.assign(f.plan.slices[2], { sources: ['filtro.mjs'], reads: ['ordem.mjs'] });
  if (tree) {
    treeBase(f, false);
    worktreeBatch(f, 'GREEN', ['filtro', 'ordem']);
  } else {
    fs.unlinkSync(product(f, 'resumo.mjs'));
    for (const job of sharedGreen(f)) propose(f, job, green);
    f.wave('resume');
  }
  const [a, b] = phase(f, 'GREEN');
  assert.deepEqual(status(f), ['integrated', 'integrated', 'ready']);
  const extended = green + 'export const resumo = value + 1;\n';
  const corrected = extended + 'export default value;\n';
  const title = JSON.stringify(f.plan.demand.criteria[2]);
  const red = "import { test } from 'node:test'; import assert from 'node:assert/strict';\n" +
    "import * as source from './filtro.mjs';\ntest(" + title + ", () => assert.equal(source.resumo, 2));\n";
  function edit(job, file, bytes) {
    if (!tree) return propose(f, job, bytes);
    put(join(job.cwd, file), bytes);
    f.reply(job, job.phase);
  }
  for (const [key, file, bytes] of [['RED', 'resumo.test.mjs', red], ['GREEN', 'filtro.mjs', extended]]) {
    f.wave('next');
    const job = phase(f, key).at(-1);
    assert.equal(job.sliceId, 'resumo');
    edit(job, file, bytes);
    const wave = f.wave('resume');
    if (key === 'RED') accept(f, [wave.slices[2]]);
  }
  const reason = 'incluir exportação padrão preservando o resumo';
  const rejected = validate(f, reason);
  assert.equal(f.run('request', 'GREEN', 'filtro', reason).code, 0);
  const next = phase(f, 'GREEN').at(-1);
  assert.deepEqual([next.previousAssignmentId, next.revision, read(join(next.cwd, 'filtro.mjs'))],
    [a.assignmentId, rejected.revision, extended]);
  assert.deepEqual(status(f), ['green', 'integrated', 'stale']);
  edit(next, 'filtro.mjs', corrected);
  f.wave('resume');
  assert.deepEqual(status(f), Array(3).fill('integrated'));
  const [old, independent, consumer, current] = phase(f, 'GREEN');
  const state = f.state();
  const wave = state.waves.at(-1);
  const root = rejected.cwd;
  assert.deepEqual(independent, b);
  assert.deepEqual(old.proof, a.proof);
  assert.equal(old.stale.previousAssignmentId, a.assignmentId);
  assert.equal(consumer.revalidated.wave, wave.id);
  assert.equal(consumer.revalidated.proofDigest, wave.proofDigest);
  assert.equal(consumer.revalidated.correction.revision, rejected.revision);
  assert.equal(wave.proof.tests['resumo.test.mjs'], hash(red));
  assert.equal(wave.proof.revision, inventory(root).digest);
  assert.notEqual(wave.proof.revision, rejected.revision);
  const rows = state.journal.filter(r => r.root === root && r.file === 'filtro.mjs');
  assert.deepEqual(rows.map(r => r.assignmentId), [a.assignmentId, consumer.assignmentId, current.assignmentId]);
  for (const i of [1, 2]) assert.deepEqual([rows[i].original.id, rows[i].before],
    [rows[i - 1].output.id, rows[i - 1].after]);
  assert.equal(read(join(root, 'filtro.mjs')), corrected);
  assert.equal(read(join(root, 'ordem.mjs')), green);
  assert.equal(f.run('promote').code, 1);
  const validator = validate(f);
  for (const key of [...axes, 'validate']) {
    const [previous, fresh] = phase(f, key);
    assert.ok(previous.stale && !fresh.stale);
    assert.equal(fresh.revision, wave.proof.revision);
    assert.equal(fresh.previousAssignmentId, previous.assignmentId);
  }
  assert.equal(f.starts().length, 13);
  if (tree) assert.deepEqual(inventory(f.root), state.baseline);
  const byId = (s, job) => s.jobs.find(j => j.assignmentId === job.assignmentId);
  const errors = perturb(f, {
    físico: s => { s.journal.find(r => r.name === rows[2].name).original.id = rows[0].output.id; },
    autorização: s => { byId(s, a).stale.previousAssignmentId = consumer.assignmentId; },
    consumidora: s => { delete byId(s, consumer).revalidated; },
    acumulada: s => { byId(s, consumer).revalidated.proofDigest = state.waves[0].proofDigest; },
    parecer: s => { s.jobs.findLast(j => j.routingKey === axes[0]).stale = old.stale; },
  });
  assert.deepEqual(errors, {});
  deliver(f);
  assert.equal(f.state().delivery.revision, validator.revision);
  assert.equal(read(product(f, 'filtro.mjs')), corrected);
}

function retired(f) {
  treeBase(f);
  worktreeBatch(f, 'GREEN', ['filtro']);
  const validator = reviewAndValidate(f, 2);
  assert.equal(f.wave('resume').nextAction, 'promote');
  const trees = f.state().trees;
  assert.deepEqual(trees.map(t => t.id).sort(), ['filtro', 'global']);
  assert.ok(trees.every(t => t.owned && fs.existsSync(t.cwd)));
  // Encerrar só as sessões. Os workspaces ficam para o núcleo arquivar.
  const rows = read(f.mock.sessions).trim().split('\n').map(line => JSON.parse(line));
  put(f.mock.sessions, rows.filter(r => r.created).map(r => JSON.stringify(r)).join('\n') + '\n');
  assert.equal(f.starts().length, 0);
  const first = f.run('promote');
  assert.equal(first.code, 0);
  const published = f.state();
  assert.equal(published.delivery.revision, validator.revision);
  assert.deepEqual(inventory(f.root), published.current);
  assert.equal(published.trees.length, trees.length);
  assert.deepEqual(published.pending, []);
  assert.ok(published.trees.every(t => t.archived && t.removed && !fs.existsSync(t.cwd)));
  assert.deepEqual(f.calls().filter(c => c.op === 'workspace archive').map(c => c.id).sort(),
    trees.map(t => t.workspaceId).sort());
  const destination = () => published.files.map(file => [identity(product(f, file)), read(product(f, file))]);
  const files = destination();
  const repeat = f.run('promote');
  assert.deepEqual(destination(), files);
  assert.deepEqual(f.state().journal, published.journal);
  assert.deepEqual(f.state().delivery, published.delivery);
  const row = published.journal.find(r => r.root === validator.cwd && r.file === 'filtro.mjs');
  const data = product(f, row.name + '.data');
  assert.equal(read(data), green);
  put(data, wrong);
  const damaged = f.run('promote');
  assert.deepEqual(destination(), files);
  assert.deepEqual(f.state().delivery, published.delivery);
  assert.deepEqual(f.state().journal, published.journal);
  assert.ok(trees.every(t => !fs.existsSync(t.cwd)));
  assert.deepEqual(repeat, first);
  assert.equal(damaged.code, 1);
  assert.match(damaged.stderr, /^(INTEGRATION_CONFLICT|RECOVERY_REQUIRED)$/);
}

const cases = [
  ['14/19/20/21/22', 'lote documental ausente'],
  ['14/19/20/21/22', 'íntegro e reconfirmação'],
  ['14/19/20/21/22', 'após prova'],
  ['14/19/20/21/22', 'COMPLETE'],
  ['15/19/20/21/22', 'retry-absent'],
  ['14/15/19/20/21/22', 'shared'],
  ['14/15/19/20/21/22', 'worktree'],
  ['19/20/21/22', 'retirada'],
];

if (isMainThread) {
  describe('Q134 A · continuidade', { concurrency: true }, () => {
    for (const [ids, scenario] of cases) test('V11-AC' + ids + ' · ' + scenario, async () => {
      const env = { ...process.env };
      if (process.platform === 'win32') {
        const key = Object.keys(env).find(k => k.toUpperCase() === 'PATH');
        if (key && key !== 'PATH') { env.PATH = env[key]; delete env[key]; }
      }
      const worker = new Worker(new URL(import.meta.url), { env, execArgv: [preload], workerData: { scenario } });
      const [code] = await once(worker, 'exit');
      assert.equal(code, 0);
    });
  });
} else {
  const { scenario } = workerData;
  const cleanup = [];
  try {
    const f = fixture({ after: fn => cleanup.push(fn) }, cases.slice(0, 4).some(c => c[1] === scenario) ? 1 : 2);
    if (scenario === 'retry-absent') retry(f);
    else if (scenario === 'retirada') retired(f);
    else if (['shared', 'worktree'].includes(scenario)) succession(f, scenario === 'worktree');
    else documentsFlow(f, scenario);
  } finally {
    for (const fn of cleanup.reverse()) await fn();
  }
}
