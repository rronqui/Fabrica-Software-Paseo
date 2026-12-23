import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { inventory, openRun } from '../core/store.mjs';
import { gateNames } from '../core/validation.mjs';
import { project, put, read } from './v011-config.test.mjs';
import { worktreeBatch } from './v011-compat.test.mjs';
import { accept, collect, green, phase, product, reviewAndValidate } from './v011-integration.test.mjs';
import { identity, resume, scenario, taps } from './v011-prefix.test.mjs';

// O dublê de v011-config encaminha as consultas de Git ao executável
// fictício. A queda só ocorre no filho descartável que executa request.
function backend(cp, fs, path, options) {
  if (!options) return;
  const { root } = options;
  const head = 'a'.repeat(40);
  const trees = new Set(options.bound);
  const spawn = cp.spawnSync;
  cp.spawnSync = (file, args, opts) => {
    if (file !== options.gitExe) return spawn(file, args, opts);
    const { cwd } = opts;
    const [, , op, arg] = args;
    const output = (stdout = '') => ({ status: 0, stdout, stderr: '' });
    if (cwd !== root && !trees.has(cwd)) throw Error('árvore desconhecida');
    if (op === 'status' && arg === '--porcelain=v2')
      return output('# branch.oid ' + head + '\0# branch.head ' + (cwd === root ? 'main' : '(detached)') + '\0');
    if (op === 'status' && arg === '--porcelain=v1') return output();
    if (op === 'ls-files' && arg === '--stage') return output(options.sources.join('\0') + '\0');
    if (op === 'rev-parse' && arg === '--show-toplevel') return output(cwd);
    const dir = args.at(-2);
    if (op === 'worktree' && arg === 'add' && cwd === root && args.at(-1) === head &&
        path.dirname(dir) === path.dirname(root) && /^\.fabrica-[a-f0-9-]{36}$/.test(path.basename(dir))) {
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
    throw Error('operação desconhecida');
  };
  if (!options.crash) return;
  const rename = fs.renameSync;
  fs.renameSync = (from, to) => {
    rename(from, to);
    if (path.basename(path.dirname(to)) !== 'checkpoints') return;
    const { value } = JSON.parse(fs.readFileSync(path.join(to, 'checkpoint.json')));
    const rows = value.journal.filter(r => r.root === options.tree);
    if (!rows.length) return;
    const done = rows.filter(r => r.status === 'COMMITTED').length;
    const pending = value.pending.some(p => p.id === rows[0].batch);
    if ((options.crash === 'antes' && !done && pending) ||
        (options.crash === 'durante' && done && done < rows.length && pending) ||
        (options.crash === 'depois' && done === rows.length && !pending)) process.exit(86);
  };
}

const preload = '--import=data:text/javascript;base64,' + Buffer.from(
  'import cp from "node:child_process";import fs from "node:fs";import path from "node:path";' +
  'import {workerData,isMainThread} from "node:worker_threads";(' + backend.toString() +
  ')(cp,fs,path,isMainThread?JSON.parse(fs.readFileSync("offline.json")):workerData?.options);'
).toString('base64');

const extended = green + 'export const resumo = value + 1;\n';
const reason = 'incluir exportação padrão preservando o resumo';
const axes = ['review-technical', 'review-requirements'];
const gates = Object.fromEntries(gateNames.map(k => [k, { status: 'PASS', evidence: 'ensaio ' + k }]));

function integrate(f, single = false) {
  const ids = single ? ['filtro'] : ['filtro', 'ordem'];
  if (single) {
    f.plan.slices.length = f.plan.demand.criteria.length = 1;
    fs.unlinkSync(product(f, 'ordem.mjs'));
  } else Object.assign(f.plan.slices[2], { sources: ['filtro.mjs'], reads: ['ordem.mjs'] });
  fs.unlinkSync(product(f, 'resumo.mjs'));
  f.config.parallelism.workspace = 'worktree';
  put(f.configFile, f.config);
  fs.mkdirSync(product(f, '.git'));
  Object.assign(f.mock, { git: true, gitExe: join(f.dir, 'git-offline'), sources: ids.map(id => id + '.mjs') });
  f.begin();
  for (const key of ['RED', 'GREEN']) worktreeBatch(f, key, ids);
  if (single) return;
  const title = JSON.stringify(f.plan.demand.criteria[2]);
  const red = "import { test } from 'node:test'; import assert from 'node:assert/strict';\n" +
    "import * as source from './filtro.mjs';\ntest(" + title + ", () => assert.equal(source.resumo, 2));\n";
  for (const [key, file, bytes] of [['RED', 'resumo.test.mjs', red], ['GREEN', 'filtro.mjs', extended]]) {
    f.wave('next');
    const job = phase(f, key).at(-1);
    assert.equal(job.sliceId, 'resumo');
    put(join(job.cwd, file), bytes);
    f.reply(job, key);
    const wave = f.wave('resume');
    if (key === 'RED') accept(f, [wave.slices[2]]);
  }
  assert.deepEqual(f.wave().slices.map(s => s.state), Array(3).fill('integrated'));
  assert.deepEqual(inventory(f.root), f.state().baseline);
}

function validate(f, reject) {
  f.wave('next');
  for (const key of axes) f.reply(phase(f, key).at(-1), 'PASS', { findings: [] });
  f.wave('resume');
  f.wave('next');
  const validator = phase(f, 'validate').at(-1);
  if (reject) {
    f.reply(validator, 'FAIL', { findings: [reason], gates: { ...gates,
      contract: { status: 'FAIL', origin: 'CODIGO', evidence: reason } } });
    collect(f, validator);
    assert.equal(phase(f, 'validate').at(-1).diagnostic.failureKind, 'QUALITY_BLOCKED');
  } else {
    f.reply(validator, 'PASS', { findings: [], gates });
    assert.equal(f.wave('resume').nextAction, 'promote');
  }
  return validator;
}

function recovery(f, point) {
  integrate(f);
  const [a, b, c] = phase(f, 'GREEN');
  const rejected = validate(f, true);
  const initial = f.state();
  const source = inventory(c.cwd);
  const request = () => f.run('request', 'GREEN', 'filtro', reason);
  const sync = () => f.state().journal.filter(r => r.root === a.cwd);
  assert.equal(sync().length, 0);
  assert.equal(read(join(a.cwd, 'filtro.mjs')), green);
  assert.equal(read(join(c.cwd, 'filtro.mjs')), extended);
  if (point === 'catálogo') {
    f.mock.efforts = [];
    const failed = request();
    delete f.mock.efforts;
    assert.equal(failed.code, 1);
    assert.match(failed.stderr, /^ROUTING_/);
  } else {
    Object.assign(f.mock, { dist: project, bound: initial.trees.map(t => t.cwd), tree: a.cwd, crash: point });
    f.env.NODE_OPTIONS = preload;
    const stopped = request();
    delete f.mock.dist;
    delete f.mock.crash;
    delete f.env.NODE_OPTIONS;
    assert.equal(stopped.code, 86);
  }
  const staged = sync();
  assert.ok(staged.length > 1);
  assert.equal(new Set(staged.map(r => r.batch)).size, 1);
  const count = staged.filter(r => r.status === 'COMMITTED').length;
  assert.equal(count, point === 'antes' ? 0 : point === 'durante' ? 1 : staged.length);
  assert.equal(f.state().pending.some(p => p.id === staged[0].batch), count !== staged.length);
  const budget = initial.limit - initial.jobs.length;
  const attempts = () => [f.state().jobs.length, f.starts().length, f.wave().remaining];
  const expected = [initial.jobs.length, initial.jobs.length, budget];
  assert.deepEqual(attempts(), expected);
  const proofs = taps(f);
  for (let i = 0; i < 2; i++) {
    const result = resume(f);
    assert.deepEqual(attempts(), expected);
    assert.equal(taps(f), proofs);
    assert.deepEqual(inventory(f.root), initial.baseline);
    assert.deepEqual(inventory(c.cwd), source);
    assert.equal(result.code, 0, 'retomar preparação de A (' + point + ') / ' + result.body?.error);
    assert.deepEqual(f.state().pending, []);
    assert.deepEqual(inventory(a.cwd), initial.current);
  }
  const prepared = sync();
  assert.deepEqual(prepared.map(r => [r.name, r.stagedId]), staged.map(r => [r.name, r.stagedId]));
  assert.ok(prepared.every(r => r.status === 'COMMITTED' && identity(join(a.cwd, r.file)) === r.output.id));
  assert.equal(f.run('request', 'GREEN', 'filtro', 'outra correção').code, 1);
  assert.equal(f.run('request', 'GREEN', 'ordem', reason).code, 1);
  const candidate = join(rejected.cwd, 'filtro.mjs');
  const changed = extended + '// edição externa\n';
  put(candidate, changed);
  assert.equal(request().code, 1);
  assert.equal(read(candidate), changed);
  assert.deepEqual(sync(), prepared);
  assert.deepEqual(inventory(a.cwd), initial.current);
  put(candidate, extended);
  assert.deepEqual(attempts(), expected);
  assert.equal(request().code, 0);
  const next = phase(f, 'GREEN').at(-1);
  assert.deepEqual([next.previousAssignmentId, next.revision, next.cwd, next.workspaceId, next.retryReason.reason],
    [a.assignmentId, rejected.revision, a.cwd, a.workspaceId, reason]);
  assert.equal(read(join(next.cwd, 'filtro.mjs')), extended);
  assert.ok(next.executionId);
  request();
  f.wave('resume');
  assert.deepEqual(attempts(), [initial.jobs.length + 1, initial.jobs.length + 1, budget - 1]);
  assert.equal(phase(f, 'GREEN').at(-1).executionId, next.executionId);
  assert.equal(f.starts().filter(s => s.labels.assignment === next.assignmentId).length, 1);
  assert.deepEqual(sync(), prepared);
  const corrected = extended + 'export default value;\n';
  put(join(next.cwd, 'filtro.mjs'), corrected);
  f.reply(next, 'GREEN');
  assert.deepEqual(f.wave('resume').slices.map(s => s.state), Array(3).fill('integrated'));
  assert.deepEqual(phase(f, 'GREEN')[1], b);
  assert.equal(phase(f, 'GREEN')[2].revalidated.correction.revision, rejected.revision);
  assert.deepEqual(inventory(c.cwd), source);
  const fresh = validate(f, false);
  assert.deepEqual(inventory(f.root), initial.baseline);
  assert.equal(f.run('promote').code, 0);
  assert.equal(f.state().delivery.revision, fresh.revision);
  assert.equal(read(product(f, 'filtro.mjs')), corrected);
}

function transfer(f, reorder) {
  integrate(f, true);
  const validator = reviewAndValidate(f, 2);
  assert.equal(f.wave('resume').nextAction, 'promote');
  // Encerrar só as sessões fictícias para permitir a retirada pelo núcleo.
  const workspaces = read(f.mock.sessions).trim().split('\n').filter(line => JSON.parse(line).created);
  put(f.mock.sessions, workspaces.join('\n') + '\n');
  const first = f.run('promote');
  assert.equal(first.code, 0);
  const run = openRun(f.root, f.runId);
  const { value, version } = run.read();
  assert.ok(value.trees.every(t => t.removed && t.archived && !fs.existsSync(t.cwd)));
  assert.equal(value.delivery.revision, validator.revision);
  const destination = value.journal.filter(r => r.root === f.root);
  const integration = value.journal.filter(r => r.root === validator.cwd);
  assert.ok(destination.length > 1 && integration.length > 1);
  assert.deepEqual(value.journal, [...integration, ...destination]);
  assert.equal(new Set(destination.map(r => r.batch)).size, 1);
  const ids = () => destination.map(r => identity(product(f, r.file)));
  const before = ids();
  assert.deepEqual(f.run('promote'), first);
  if (reorder) {
    value.journal = [...destination, ...integration];
    run.save(value, version);
    assert.deepEqual(run.read().value.journal, value.journal);
    const retry = f.run('promote');
    const resumed = resume(f);
    assert.deepEqual([retry.code, resumed.code], [1, 1], 'transferência anterior à integração não pode ser reconfirmada');
    assert.match(retry.stderr, /^(INTEGRATION_CONFLICT|RECOVERY_REQUIRED)$/);
  }
  assert.deepEqual(ids(), before);
  assert.deepEqual(inventory(f.root), value.current);
  assert.deepEqual(f.state().delivery, value.delivery);
  assert.deepEqual(f.state().journal, value.journal);
}

function replacement(f) {
  integrate(f);
  validate(f, false);
  const before = f.state();
  const c = phase(f, 'GREEN')[2];
  const tree = before.trees.find(t => t.cwd === c.cwd);
  const row = before.journal.findLast(r => r.root === c.cwd && r.file === 'ordem.mjs');
  assert.equal(row.assignmentId, tree.token);
  assert.equal(row.status, 'COMMITTED');
  assert.ok(!before.jobs.some(j => j.cwd === c.cwd && j.writes.includes(row.file)));
  const file = join(c.cwd, row.file);
  assert.equal(identity(file), row.output.id);
  assert.equal(read(file), green);
  const saved = join(f.dir, 'ordem.original');
  fs.renameSync(file, saved);
  fs.copyFileSync(saved, file);
  assert.notEqual(identity(file), row.output.id);
  assert.deepEqual(inventory(c.cwd), tree.current);
  const proofCount = taps(f);
  const result = f.run('promote');
  assert.equal(result.code, 1, 'troca da cópia sincronizada de B em C deve impedir promoção');
  assert.match(result.stderr, /^(INTEGRATION_CONFLICT|RECOVERY_REQUIRED|WORKTREE_BASE_MISMATCH)$/);
  assert.equal(taps(f), proofCount);
  assert.deepEqual(inventory(f.root), before.baseline);
  assert.deepEqual(f.state().journal, before.journal);
  assert.ok(!f.state().delivery);
  fs.renameSync(file, join(f.dir, 'ordem.substituta'));
  fs.renameSync(saved, file);
  assert.equal(f.run('promote').code, 0);
  assert.equal(read(product(f, 'filtro.mjs')), extended);
}

await scenario(import.meta.url, 'Q134 A · sincronização worktree', {
  ...Object.fromEntries(['antes', 'durante', 'depois', 'catálogo'].map(point =>
    ['V11-AC15/19/20/21/22 · A→C→A / ' + point, [2, f => recovery(f, point)]])),
  'V11-AC19/20/21/22 · controle de retirada legítima': [2, f => transfer(f, false)],
  'V11-AC19/20/21/22 · transferência antecipada': [2, f => transfer(f, true)],
  'V11-AC19/20/21/22 · cópia sincronizada recriada em C': [2, replacement],
}, [preload]);
