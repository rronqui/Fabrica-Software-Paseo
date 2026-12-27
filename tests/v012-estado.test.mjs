import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import os from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { digest } from '../core/factory-config.mjs';
import { exclusive, openExclusive } from '../core/factory-journal.mjs';
import { recommendCapacity } from '../core/factory-optimization.mjs';
import { livePolicy } from '../core/factory-plan.mjs';
import { openRun } from '../core/store.mjs';
import { fixture, hash, project, put, read } from './v011-config.test.mjs';

const first = f => join(f.runDir, 'checkpoints/1/checkpoint.json');
const owner = f => join(f.root, '.factory/runs/.integrator/owner.json');

test('A autonomia local é estrita e congelada sem alterar a operação manual anterior', async t => {
  const f = fixture(t);
  const configure = autonomy => put(f.configFile, { ...f.config, autonomy });
  const initial = f.preview();
  assert.equal(initial.autonomy, 'manual');
  checkPolicyReadback(t);
  await checkManualAnswer(t);
  for (const invalid of [null, true, 'Recover', 'advance ']) {
    configure(invalid);
    f.validate('CONFIG_INVALID');
  }
  configure('manual');
  assert.equal(f.preview().autonomy, 'manual');
  for (const scope of [f.plan, f.plan.routing]) {
    scope.autonomy = 'recover';
    f.preview('ROUTING_PLAN_INVALID');
    assert.equal(f.run('begin', f.planFile).code, 1);
    delete scope.autonomy;
  }
  assert.ok(!existsSync(f.runDir));
  configure('advance');
  const preview = f.preview();
  assert.equal(preview.autonomy, 'advance');
  assert.notEqual(preview.policyDigest, initial.policyDigest);
  assert.equal(f.begin().policyDigest, preview.policyDigest);
  const state = f.state();
  const { digest: frozen, ...policy } = state.routing;
  assert.deepEqual([policy.version, policy.rule, policy.autonomy], [3, 2, 'advance']);
  assert.equal(frozen, digest(policy));
  assert.equal(frozen, preview.policyDigest);

  const home = t.mock.method(os, 'homedir', () => f.home);
  try {
    syncBuiltinESMExports();
    configure('recover');
    assert.equal(livePolicy(state), 'advance');
    configure('manual');
    assert.equal(livePolicy(state), 'manual');
  } finally {
    home.mock.restore();
    syncBuiltinESMExports();
  }
  assert.deepEqual(f.starts(), []);
  assert.equal(f.wave('next').occupied, 1);
  assert.equal(f.starts().length, 1);
  assert.deepEqual(f.state().routing, state.routing);
});

test('A capacidade em auto exige cinco encerramentos favoráveis da mesma regra', () => {
  const key = { root: 'alvo', risk: 'low', workspace: 'shared' };
  const sample = (rule, i) => ({ ...key, rule, runId: 'ciclo-' + i, kind: 'real', dataClass: 'internal',
    endedAt: new Date(i * 1000).toISOString(), complete: true, terminalFailure: false,
    blockingFinding: false, saturation: false, peak: 5, sliceCount: 5, reentries: 0 });
  for (const rule of [1, 2]) {
    const records = [1, 2, 3, 4].map(i => sample(rule, i));
    const decide = () => {
      const result = recommendCapacity({ ...key, rule, records, mode: 'auto', base: 3, ceiling: 8 });
      return [result.sampleCount, result.initialCapacity];
    };
    records.push(sample(rule === 1 ? 2 : 1, 5));
    assert.deepEqual(decide(), [4, 3]);
    records.push(sample(rule, 6));
    assert.deepEqual(decide(), [5, 4]);
  }
});

// Recalcular os dois selos externos para exercitar a validação do conteúdo.
function writeFirst(f, original, edit) {
  const { checksum, ...record } = JSON.parse(original);
  const { integrity, ...state } = record.value;
  edit(state);
  record.value = { ...state, integrity: hash(JSON.stringify(state)) };
  put(first(f), { ...record, checksum: hash(JSON.stringify(record)) });
}

function checkPolicyReadback(t) {
  const f = fixture(t);
  // O leitor da regra anterior não deve herdar o cache do autor da abertura.
  f.mock.dist = project;
  f.begin();
  delete f.mock.dist;
  const original = read(first(f));
  function policy(rule, autonomy) {
    writeFirst(f, original, state => {
      const { digest: previous, ...body } = state.routing;
      body.rule = rule;
      if (autonomy === undefined) delete body.autonomy;
      else body.autonomy = autonomy;
      if (rule === 1) delete state.transition;
      state.routing = { ...body, digest: digest(body) };
    });
  }
  for (const [rule, mode] of [[3, 'manual'], [2, null], [2, undefined], [1, 'recover']]) {
    policy(rule, mode);
    f.wave('next', 'ROUTING_CHECKPOINT_INVALID');
  }
  assert.deepEqual(f.calls(), []);
  policy(1);
  const legacy = read(first(f));
  assert.equal(f.wave('next').occupied, 1);
  const state = f.state();
  assert.equal(state.routing.rule, 1);
  assert.ok(!Object.hasOwn(state.routing, 'autonomy') && !Object.hasOwn(state, 'transition'));
  assert.equal(read(first(f)), legacy);
}

async function checkManualAnswer(t) {
  const f = fixture(t);
  const question = 'Preservar a ordem?';
  f.plan.demand.questions = [question];
  f.begin();
  const run = openRun(f.root, f.runId);
  const initial = run.read();
  assert.equal(initial.value.transition?.generation, 1);
  assert.equal(f.run('answer', put(join(f.dir, 'resposta.json'), [{ question, answer: 'Sim' }])).code, 0);
  const tip = run.read();
  assert.equal(tip.version, 2);
  const rows = run.transitions(tip);
  assert.deepEqual(rows, [initial.value.transition, tip.value.transition]);
  assert.deepEqual(rows.map(row => row.generation), [1, 2]);
  assert.deepEqual(rows.map(row => row.facts.filter(fact => fact.type === 'open').length), [1, 0]);
  assert.ok(rows[1].facts.some(fact => fact.type === 'decision'));
  for (const { at, facts } of rows) {
    assert.equal(new Date(at).toISOString(), at);
    for (const fact of facts) {
      assert.ok(fact.id && fact.source === 'local');
      assert.equal(new Date(fact.at).toISOString(), fact.at);
    }
  }
  assert.throws(() => run.transitions(initial));
  const event = { type: 'interrupt', id: 'pausa-1', source: 'local', at: rows[1].at };
  await exclusive(run, ctx => {
    ctx.save(undefined, { facts: [event] });
    assert.deepEqual(ctx.state.transition, run.read().value.transition);
    assert.ok(ctx.state.transition.facts.some(fact => fact.id === event.id && fact.type === event.type));
  });
  const confirmed = run.read();
  const changed = { ...event, at: new Date(Date.parse(event.at) - 1000).toISOString() };
  await assert.rejects(exclusive(run, ctx => ctx.save(undefined, { facts: [changed] })));
  assert.deepEqual(run.read(), confirmed);
  writeFirst(f, read(first(f)), state => {
    state.transition.at = new Date(Date.parse(state.transition.at) + 1000).toISOString();
  });
  assert.throws(() => run.transitions(confirmed));
  f.wave('next', 'ROUTING_CHECKPOINT_INVALID');
  assert.deepEqual(f.starts(), []);
}

function interruptOpening(f, method, target) {
  f.mock.fault = { method, target, after: true, code: 'queda' };
  const result = f.run('begin', f.planFile);
  delete f.mock.fault;
  assert.equal(result.code, 86);
  assert.equal(JSON.parse(read(owner(f))).generation, 0);
}

test('A abertura recupera somente a geração zero abandonada e preserva a base publicada', async t => {
  const f = fixture(t);
  interruptOpening(f, 'mkdirSync', f.runDir);
  const run = openRun(f.root, f.runId);
  assert.equal(run.read().version, 0);
  const abandoned = read(owner(f));
  put(f.configFile, { ...f.config, autonomy: null });
  assert.equal(f.run('begin', f.planFile).code, 1);
  assert.equal(read(owner(f)), abandoned);
  put(f.configFile, f.config);
  const source = f.plan.sources[0];
  const bytes = 'export const value = 2;\n';
  put(join(f.root, source), bytes);
  const results = await f.race(['begin', f.root, f.runId, f.planFile]);
  assert.deepEqual(results.sort(), [0, 1], 'uma única abertura deve recuperar a trava abandonada');
  assert.ok(!existsSync(owner(f)));
  const published = run.read();
  assert.equal(published.version, 1);
  assert.equal(published.value.baseline.files[source], hash(bytes));
  const copy = join(f.runDir, 'base', source);
  assert.equal(read(copy), bytes);
  put(join(f.root, source), 'edição posterior');
  assert.equal(f.run('begin', f.planFile).code, 1);
  assert.deepEqual(run.read(), published);
  assert.equal(read(copy), bytes);
  assert.deepEqual(f.starts(), []);
});

// Dois processos reais. A barreira ordena as publicações sem substituir o resultado do FS.
function delayedOpening() {
  const fs = require('node:fs');
  const { basename } = require('node:path');
  const rename = fs.renameSync;
  const mark = name => fs.writeFileSync(name, '1', { flag: 'wx' });
  const wait = name => {
    const end = Date.now() + 7000;
    while (!fs.existsSync(name)) {
      if (Date.now() > end) {
        mark('timeout-' + name);
        process.exit(87);
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
    }
  };
  let first;
  fs.renameSync = (from, to, ...args) => {
    const claim = basename(from) === 'claim' && basename(to) === 'takeover';
    if (first === undefined && (claim || /^\.opening-[a-f0-9]{64}$/.test(basename(to)))) {
      try {
        mark('first');
        first = true;
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
        first = false;
      }
      if (first) {
        process.once('exit', () => mark('finished'));
        wait('second');
      } else {
        mark('second');
        wait('retired');
        try {
          return rename(from, to, ...args);
        } finally {
          mark('attempted');
          wait('finished');
        }
      }
    }
    const result = rename(from, to, ...args);
    if (first && basename(from) === 'takeover' && basename(to) === 'retired') {
      mark('retired');
      wait('attempted');
    }
    return result;
  };
  require('node:module').syncBuiltinESMExports();
}

test('Um concorrente atrasado na abertura não invalida a posse do sucessor', async t => {
  const f = fixture(t);
  interruptOpening(f, 'mkdirSync', f.runDir);
  const source = f.plan.sources[0];
  const bytes = 'export const value = 7;\n';
  put(join(f.root, source), bytes);
  put(join(f.dir, 'delayed.cjs'), '(' + delayedOpening.toString() + ')();');
  f.env.NODE_OPTIONS = '--require=./delayed.cjs';
  const results = await f.race(['begin', f.root, f.runId, f.planFile]);
  assert.ok(!results.includes(87), 'prazo da barreira excedido');
  for (const name of ['first', 'second', 'retired', 'attempted', 'finished'])
    assert.ok(existsSync(join(f.dir, name)), 'barreira ausente ' + name);
  assert.deepEqual(results.sort(), [0, 1], 'uma única abertura deve recuperar a trava abandonada');
  const published = openRun(f.root, f.runId).read();
  assert.equal(published.version, 1);
  assert.equal(published.value.baseline.files[source], hash(bytes));
  assert.equal(read(join(f.runDir, 'base', source)), bytes);
  assert.ok(!existsSync(join(f.root, '.factory/runs/.integrator')));
  assert.deepEqual(f.starts(), []);
});

test('A reserva interrompida não concede posse nem impede recuperar um dono comprovado', t => {
  for (const moment of ['reserved', 'retired']) {
    const f = fixture(t);
    interruptOpening(f, 'mkdirSync', f.runDir);
    const original = read(owner(f));
    put(join(f.dir, 'stop.cjs'), String.raw`
      const fs = require('node:fs'), { basename } = require('node:path');
      const rename = fs.renameSync;
      fs.renameSync = (from, to, ...args) => {
        const result = rename(from, to, ...args);
        const at = /^\.opening-[a-f0-9]{64}$/.test(basename(to)) ? 'reserved' : basename(to);
        if (at === process.env.STOP_AT) process.exit(86);
        return result;
      };
    `);
    f.mock.dist = project;
    f.env.NODE_OPTIONS = '--require=./stop.cjs';
    f.env.STOP_AT = moment;
    assert.equal(f.run('begin', f.planFile).code, 86, moment);
    assert.equal(read(owner(f)) === original, moment === 'reserved');
    assert.equal(openRun(f.root, f.runId).read().version, 0);
    delete f.env.NODE_OPTIONS;
    assert.equal(f.run('begin', f.planFile).code, 0);
    assert.equal(f.run('begin', f.planFile).code, 1);
    assert.equal(openRun(f.root, f.runId).read().version, 1);
    assert.ok(!existsSync(owner(f)));
    assert.deepEqual(f.starts(), []);
  }
});

test('Abertura incerta conserva proprietário, lote pendente e publicação inconclusiva', t => {
  const f = fixture(t);
  interruptOpening(f, 'mkdirSync', f.runDir);
  const original = read(owner(f));
  const record = JSON.parse(original);
  function refused(target, token) {
    put(owner(target), token);
    const before = read(owner(target));
    let entered = false;
    assert.throws(() => openExclusive(target.root, target.runId, () => { entered = true; }), /RECOVERY_REQUIRED/);
    assert.equal(entered, false);
    assert.equal(read(owner(target)), before);
    assert.equal(openRun(target.root, target.runId).read().version, 0);
  }
  for (const patch of [{ pid: process.pid }, { host: record.host + '-outro' },
    { runId: 'outra' }, { generation: 1 }, { batch: 'inválido' }]) {
    refused(f, { ...record, ...patch });
  }
  refused(f, original.slice(0, -1));
  refused(fixture(t), original);
  const pending = put(join(f.runDir, 'checkpoints/.pending-ABC123/checkpoint.json'), 'parcial');
  refused(f, original);
  assert.equal(read(pending), 'parcial');
  const other = fixture(t);
  interruptOpening(other, 'mkdirSync', other.runDir);
  const token = read(owner(other));
  const batch = put(join(other.root, '.factory/runs/.integrator/pending.json'), token);
  refused(other, token);
  assert.equal(read(batch), token);
});

test('Queda durante a cópia mantém o checkpoint e impede despacho com base incompleta', t => {
  const f = fixture(t, 2);
  const base = file => join(f.runDir, 'base', file);
  interruptOpening(f, 'openSync', base('ordem.mjs'));
  const published = read(first(f));
  const original = read(base('filtro.mjs'));
  assert.equal(original, read(join(f.root, 'filtro.mjs')));
  assert.equal(read(base('ordem.mjs')), '');
  assert.ok(!existsSync(base('resumo.mjs')));
  assert.equal(f.run('begin', f.planFile).code, 1);
  for (const verb of ['resume', 'next']) {
    assert.equal(f.cli('wave', verb, f.root, f.runId).code, 1);
    assert.equal(read(first(f)), published);
    assert.equal(f.state().generation, 1);
    assert.equal(read(base('filtro.mjs')), original);
    assert.equal(read(base('ordem.mjs')), '');
    assert.ok(!existsSync(base('resumo.mjs')));
  }
  assert.deepEqual(f.starts(), []);
});
