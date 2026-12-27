import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { lstatSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test as nodeTest } from 'node:test';
import { fileURLToPath } from 'node:url';
import { openRun } from '../core/store.mjs';
import { sha } from '../core/factory-config.mjs';
import { recordTerminal } from '../core/factory-optimization.mjs';
import { recordFailure } from '../core/factory-proof.mjs';
import { confirmedFailure } from '../core/factory-recovery.mjs';
import { checkpointTransition } from '../core/factory-state.mjs';
import { view } from '../core/factory-wave.mjs';
import { gateNames } from '../core/validation.mjs';
import * as projection from '../core/progress-projection.mjs';
import { fixture, project, put, read } from './v011-config.test.mjs';
import { assertion, green, propose } from './v011-integration.test.mjs';

const test = resolve(process.argv[1]) === fileURLToPath(import.meta.url) ? nodeTest : () => {};
const question = 'Conservar o filtro privado?';
const title = 'Coordenação sintética';
const ticket = 'T07';
const latest = (f, key) => f.state().jobs.findLast(job => job.routingKey === key);
const reader = f => openRun(f.root, f.runId);

function identity(path) {
  const { dev, ino } = lstatSync(path, { bigint: true });
  return [String(dev), String(ino)];
}

// Executado no filho da fixture, depois do bloqueio de rede e processos externos.
// O arquivo do lançador é vazio. Interceptar execFile antes de importar a CLI.
async function offlinePanel(base) {
  const { default: cp } = await import('node:child_process');
  const { default: fs } = await import('node:fs');
  const { join } = await import('node:path');
  const { EventEmitter } = await import('node:events');
  const { syncBuiltinESMExports } = await import('node:module');
  const { promisify } = await import('node:util');
  const { root, trace, panel, completeRed } = JSON.parse(fs.readFileSync('offline.json'));
  const { runId, mode, launcher, header, visible } = panel;
  const record = row => fs.appendFileSync(trace, JSON.stringify(row) + '\n');
  const leaks = opts => Object.keys(opts.env ?? process.env).some(k => k.toUpperCase() === 'FABRICA_PROGRESS');
  const { execFile, spawnSync } = cp;
  cp.spawnSync = (file, args, opts) => {
    if (leaks(opts)) record({ op: 'leak' });
    return spawnSync(file, args, opts);
  };
  cp.execFile = (file, args, opts, callback) => {
    if (leaks(opts)) record({ op: 'leak' });
    if (file !== launcher && !(file === process.execPath && args[0] === launcher))
      return execFile(file, args, opts, callback);
    const argv = file === launcher ? args : args.slice(1);
    const locked = fs.existsSync(join(root, '.factory/runs/.integrator'));
    record({ op: 'panel', argv, locked, cwd: opts.cwd, timeout: opts.timeout, shell: opts.shell });
    const child = new EventEmitter();
    const finish = (err, text = '') => {
      callback(err, text, '');
      child.emit('close', err ? 1 : 0);
    };
    if (mode === 'stubborn' && argv[0] === 'show') {
      // O callback de aborto não fecha os canais. Este temporizador mantém
      // a CLI viva até close e limita o ensaio mesmo na implementação RED.
      Object.assign(child, { killed: false, exitCode: null, signalCode: null });
      const fallback = setTimeout(() => close('fallback'), 1500);
      function close(signal) {
        if (child.signalCode !== null) return;
        clearTimeout(fallback);
        child.signalCode = signal;
        record({ op: 'closed', signal });
        child.emit('close', null, signal);
      }
      child.kill = (signal = 'SIGTERM') => {
        child.killed = true;
        if (signal === 'SIGKILL' || signal === 9) setImmediate(() => close('SIGKILL'));
        return true; // SIGTERM entregue, mas ignorado pelo filho.
      };
      opts.signal.addEventListener('abort', () => {
        record({ op: 'abort' });
        child.kill(opts.killSignal);
        callback(Error('falha privada simulada'), '', '');
      }, { once: true });
      queueMicrotask(() => process.emit('SIGINT'));
      return child;
    }
    queueMicrotask(async () => {
      const failure = Error('falha privada simulada');
      if (argv[0] !== 'show') return finish(mode === 'lost' ? failure : null);
      if (mode === 'timeout') {
        opts.signal.addEventListener('abort', () => {
          record({ op: 'timeout' });
          finish(failure);
        }, { once: true });
        return;
      }
      if (mode === 'race') {
        const { openRun } = await import(new URL('core/store.mjs', base));
        const { exclusive } = await import(new URL('core/factory-journal.mjs', base));
        await exclusive(openRun(root, runId), ctx => ctx.save());
      }
      if (mode === 'partial') return finish(null, header.split('\n')[0]);
      finish(null, header + (visible ? '\n  Progress: ' + visible + ', reported just now' : ''));
    });
    return child;
  };
  cp.execFile[promisify.custom] = execFile[promisify.custom];
  syncBuiltinESMExports();
  if (completeRed) {
    const { Paseo } = await import(new URL('adapters/paseo.mjs', base));
    const { openRun } = await import(new URL('core/store.mjs', base));
    const inspect = Paseo.prototype.inspect;
    Paseo.prototype.inspect = async function (id, cwd) {
      const info = await inspect.call(this, id, cwd);
      const job = openRun(root, runId).read().value.jobs.at(-1);
      const text = JSON.stringify({ assignment: job.assignmentId, revision: job.revision,
        evidence: 'Dependência indisponível', status: 'BLOCKED' });
      return { ...info, state: 'completed', text };
    };
  }
  await import(new URL('bin/factory.mjs', base));
}

function coordinator(t, autonomy = 'manual', index = 1) {
  const f = fixture(t, index);
  put(f.configFile, { ...f.config, autonomy });
  return attachPanel(f);
}

export function attachPanel(f) {
  const panelRoot = join(f.dir, 'painel da coordenação');
  mkdirSync(panelRoot);
  const marker = randomBytes(16).toString('hex');
  const legacy = { root: f.root, runId: f.runId, title, ticket };
  const binding = { ...legacy, version: 2, rootId: identity(f.root), panelRoot,
    panelRootId: identity(panelRoot), marker, edition: 'open' };
  const bin = join(f.home, '.local/bin');
  const launcher = join(bin, 'paseo-progress');
  f.env.PATH = bin;
  f.mock.dist = f.dir;
  put(join(f.dir, 'bin/factory.mjs'), 'await (' + offlinePanel.toString() + ')(' +
    JSON.stringify(new URL('../', import.meta.url).href) + ');');
  const open = ['run', f.root, f.planFile];
  const run = (action, ...args) => [action, f.root, f.runId, ...args];
  const wave = verb => ['wave', verb, f.root, f.runId];
  function pin() {
    assert.equal(typeof projection.progressEdition, 'function');
    const run = reader(f);
    binding.edition = projection.progressEdition(run, run.read());
    assert.match(binding.edition, /^[a-f0-9]{64}$/);
  }

  function invoke(args, context = binding, mode = 'ok', visible = '') {
    const explicit = context === legacy;
    const folder = explicit ? f.root : panelRoot;
    const name = explicit ? 'Explícito' : 'Fábrica [' + marker + ']';
    const header = ['Worktree: ' + folder, title, ticket + '  Working  15m  ' + name].join('\n');
    f.mock.panel = { header, launcher, visible, mode, runId: f.runId };
    if (mode !== 'missing') put(launcher, '');
    const offset = f.calls().length;
    if (context !== null)
      f.env.FABRICA_PROGRESS = typeof context === 'string' ? context : JSON.stringify(context);
    let result;
    try { result = f.cli(...args); }
    finally { delete f.env.FABRICA_PROGRESS; }
    const events = f.calls().slice(offset);
    const calls = events.filter(e => e.op === 'panel');
    if (!explicit) assert.ok(!events.some(e => e.op === 'leak'), 'vínculo propagado a um filho');
    assert.doesNotMatch(JSON.stringify(result), /falha privada simulada/);
    assert.ok(!JSON.stringify(result).includes(marker));
    for (const c of calls) {
      assert.deepEqual([c.cwd === folder, c.locked, c.shell], [true, false, false]);
      assert.ok(c.timeout > 0 && c.timeout <= 3000);
      if (c.argv[0] === 'show') assert.deepEqual(c.argv, ['show']);
      else {
        assert.deepEqual(c.argv.slice(0, 4), ['ticket', 'update', ticket, '--detail']);
        assert.equal(c.argv.length, 5);
      }
    }
    return { result, events, commands: calls.map(c => c.argv[0]),
      writes: calls.filter(c => c.argv[0] === 'ticket').map(c => c.argv[4]) };
  }
  return { f, open, run, wave, binding, legacy, pin, invoke };
}

function detail(c, explicit = false) {
  const run = reader(c.f);
  const snapshot = run.read();
  const summary = projection.confirmedSummary(run, snapshot);
  return projection.factoryProjection(snapshot, summary, view(snapshot), undefined,
    explicit ? undefined : { edition: c.binding.edition }).detail;
}

export { coordinator, detail, latest, question, reader, title };

// Mostrar uma versão vazia do ticket para exigir a recomposição do corte
// publicado mesmo quando duas operações têm a mesma descrição pública.
function published(c, args, code = 0) {
  const { result, commands, writes } = c.invoke(args);
  assert.equal(result.code, code, args[0]);
  assert.deepEqual(commands, ['show', 'ticket'], args[0] + ' deve atualizar a reserva');
  if (c.binding.edition === 'open') c.pin();
  assert.deepEqual(writes, [detail(c)]);
  assert.equal(c.f.state().routing.autonomy, 'manual');
  assert.ok(!JSON.stringify(c.f.state()).includes(c.binding.marker));
  return result.body;
}

function manual(c) {
  const { f, open, run, wave } = c;
  f.plan.demand.questions = [question];
  put(f.planFile, f.plan);
  const opened = published(c, open);
  assert.deepEqual([opened.result.nextAction, opened.result.remaining, opened.result.generation],
    ['answer', 20, 1]);
  assert.deepEqual(f.starts(), []);
  const before = reader(f).read();
  const resumed = published(c, run('resume'));
  assert.deepEqual(resumed.result, opened.result);
  assert.deepEqual(reader(f).read(), before);
  assert.deepEqual(f.calls().filter(e => e.op !== 'panel'), []);
  assert.equal(c.invoke(open, { ...c.binding, edition: 'open' }).result.code, 1);
  assert.equal(f.calls().filter(e => e.op === 'panel').length, 4, 'conflito não resolve open');

  published(c, run('answer', put(join(f.dir, 'answer.json'), [{ question, answer: 'Sim' }])));
  assert.equal(view(reader(f).read()).nextAction, 'wave next');
  const active = published(c, wave('next')).result;
  assert.deepEqual([active.occupied, active.remaining, f.starts().length], [1, 19, 1]);
  const red = latest(f, 'RED');
  propose(f, red, assertion(f, red.sliceId));
  const receipt = published(c, run('collect', red.assignmentId));
  assert.deepEqual(receipt, { version: 1, operation: 'collect', stage: 'RED', status: 'completed', error: null });
  const review = published(c, wave('resume')).result;
  assert.deepEqual([review.nextAction, review.occupied, review.remaining], ['accept', 0, 19]);
  assert.match(detail(c), /revisor independente/i);
  assert.equal(f.starts().length, 1);
  const [{ id, assignmentId, proofDigest }] = review.slices;
  published(c, run('accept', 'RED', id, put(join(f.dir, 'accept.json'),
    { assignmentId, proofDigest, reviewer: 'leitor', reason: 'Falha conferida' })));
  published(c, wave('next'));
  propose(f, latest(f, 'GREEN'), green);
  published(c, wave('resume'));

  published(c, wave('next'));
  f.reply(latest(f, 'review-technical'), 'BLOCKED', { findings: [], evidence: 'ACCESS_UNAVAILABLE: leitura' });
  f.reply(latest(f, 'review-requirements'), 'PASS', { findings: [] });
  published(c, wave('resume'));
  published(c, run('review', 'technical', '--retry', 'Acesso renovado'));
  f.reply(latest(f, 'review-technical'), 'PASS', { findings: [] });
  published(c, wave('resume'));
  published(c, wave('next'));
  const gates = Object.fromEntries(gateNames.map(k => [k, { status: 'PASS', evidence: 'Prova ' + k }]));
  f.reply(latest(f, 'validate'), 'FAIL', { findings: [], gates: {
    ...gates, tests: { status: 'FAIL', origin: 'TOOLING', evidence: 'Ferramenta indisponível' },
  } });
  published(c, wave('resume'));
  published(c, run('validate', 'Ferramenta restabelecida'));
  f.reply(latest(f, 'validate'), 'PASS', { gates, findings: [] });
  const ready = published(c, wave('resume')).result;
  assert.deepEqual([ready.nextAction, ready.remaining, ready.occupied], ['promote', 13, 0]);
  assert.match(detail(c), /operador/i);
  assert.ok(!f.state().delivery);
  published(c, run('promote'));
  assert.ok(f.state().delivery);
  assert.equal(view(reader(f).read()).nextAction, 'done');
  assert.equal(f.starts().length, 7);
  assert.ok(!JSON.stringify(f.starts()).includes(c.binding.marker));
}

function correction(c) {
  const { f, run, wave } = c;
  published(c, run('begin', f.planFile));
  published(c, wave('next'));
  f.reply(latest(f, 'RED'), 'BLOCKED');
  assert.equal(published(c, wave('resume')).result.nextAction, 'request');
  f.mock.revokeOnIntent = { ...f.config, restrictions: { ...f.config.restrictions, allowedTargets: ['alto'] } };
  published(c, run('request', 'RED', 'slice', 'Rever o teste'), 1);
  delete f.mock.revokeOnIntent;
  const absent = latest(f, 'RED');
  assert.deepEqual([absent.state, f.starts().length, view(reader(f).read()).remaining], ['absent', 1, 18]);
  put(f.configFile, f.config);
  published(c, run('retry-absent', absent.assignmentId));
  assert.equal(latest(f, 'RED').previousAssignmentId, absent.assignmentId);
  assert.deepEqual([f.starts().length, view(reader(f).read()).remaining], [2, 17]);
}

function advance(t) {
  const drive = linked => {
    const c = coordinator(t, 'advance');
    const { f, invoke, open } = c;
    f.mock.completeRed = true;
    const { result, writes } = invoke(open, linked ? c.binding : null);
    assert.equal(result.code, 0);
    const { status, nextAction, owner, reason, remaining, generation, phase } = result.body.result;
    assert.deepEqual([nextAction, remaining, f.starts().length, f.state().jobs.length], ['request', 19, 1, 1]);
    if (linked) {
      c.pin();
      assert.ok(writes.some(line => /RED ativa/i.test(line)), 'publicar também a onda em curso');
      assert.equal(writes.at(-1), detail(c));
      assert.deepEqual(result.body.warnings, []);
    } else assert.deepEqual(writes, []);
    return { status, nextAction, owner, reason, remaining, generation, phase,
      occupied: view(reader(f).read()).occupied, sessions: f.state().jobs.map(j => j.routingKey) };
  };
  assert.deepEqual(drive(true), drive(false));

  const c = coordinator(t, 'advance');
  const { f } = c;
  f.mock.revokeOnIntent = { ...f.config, autonomy: 'manual' };
  const stopped = c.invoke(c.open);
  assert.equal(stopped.result.body.result.remaining, 19);
  assert.deepEqual([f.starts().length, f.state().jobs.length], [0, 1]);
  const last = stopped.writes.at(-1);
  assert.match(last, /saldo 19/);
  assert.match(last, /reconcili|retom/i);
  assert.doesNotMatch(last, /avançar|wave next/i);
  delete f.mock.revokeOnIntent;
  c.pin();
  const snapshot = reader(f).read();
  const resumed = c.invoke(c.run('resume'));
  assert.deepEqual(resumed.writes, [detail(c)]);
  assert.deepEqual(reader(f).read(), snapshot);
  assert.equal(f.starts().length, 0);
}

test('A condução manual e as ondas atualizam o Progress sem configuração pelo usuário nem alteração da autonomia', t => {
  manual(coordinator(t));
  correction(coordinator(t));
  advance(t);
  const guide = read(join(project, 'tdd-orchestrator/SKILL.md'));
  for (const term of ['paseo-progress show', 'FABRICA_PROGRESS', 'panelRoot', 'progressEdition', 'randomBytes(16)'])
    assert.ok(guide.includes(term), 'instrução da coordenação incompleta para ' + term);
  assert.match(guide, /Fábrica \[[^\]]+\]/u);
});

function toolingDetail(t, terminal = false) {
  const f = fixture(t);
  f.begin();
  const before = reader(f).read().value;
  const { integrity, ...value } = structuredClone(before);
  const revision = value.current.digest;
  const gates = Object.fromEntries(gateNames.map(k => [k, { status: 'PASS', evidence: 'Prova ' + k }]));
  gates.tests = { status: 'FAIL', origin: 'TOOLING', evidence: 'diagnóstico privado' };
  const job = { assignmentId: 'Validate', revision, phase: 'VALIDATE', routingKey: 'validate',
    sliceId: 'global', state: 'completed', processed: true,
    result: { assignment: 'Validate', revision, status: 'FAIL', evidence: 'falha privada', gates, findings: [] } };
  recordFailure(job, 'QUALITY_BLOCKED');

  // O núcleo gera o fato da falha em memória, sem repetir o ciclo de T20
  // nem escrever outra geração no checkpoint da abertura.
  value.jobs.push(job);
  for (const slice of value.slices) slice.state = 'integrated';
  value.phase = 'validation';
  if (terminal) {
    value.maxReviewRounds = 2;
    value.reviewRound = value.maxReviewRounds;
    recordTerminal(value);
    assert.ok(value.finished);
  }
  value.previous = integrity;
  value.generation++;
  value.transition = checkpointTransition(before, value, [], new Map());
  value.integrity = sha(JSON.stringify(value));
  const snapshot = { version: value.generation, value };
  const run = {
    projectRoot: f.root, runId: f.runId, read: () => structuredClone(snapshot),
    confirm(version) { assert.equal(version, snapshot.version); },
    transitions(cut) {
      assert.deepEqual(cut, snapshot);
      return structuredClone([before.transition, value.transition]);
    },
  };
  const failure = confirmedFailure(job, value.transition.facts)?.classification;
  assert.deepEqual([failure?.origin, failure?.pauseReason, failure?.owner, failure?.action],
    ['TOOLING', 'TOOL_REQUIRED', 'host-operator', 'repair']);
  const current = view(snapshot);
  assert.equal(current.nextAction, terminal ? 'blocked' : 'request');
  const summary = projection.confirmedSummary(run, snapshot);
  const edition = projection.progressEdition(run, snapshot);
  const { detail } = projection.factoryProjection(snapshot, summary, current, undefined, { edition });
  return detail;
}

test('Uma falha de ferramenta confirmada orienta o operador do ambiente a reparar a ferramenta', t => {
  const detail = toolingDetail(t);
  assert.match(detail, /operador.*ambiente|host-operator/i);
  assert.match(detail, /repar|repair|consert|restabelec/i);
  assert.match(detail, /ferramenta/i);
  assert.doesNotMatch(detail, /request|privad[oa]/i);
});

test('Retomada bloqueada não recomenda avançar ou promover a demanda', t => {
  const c = coordinator(t);
  const { f, invoke, run } = c;
  assert.equal(invoke(c.open, null).result.code, 0);
  c.pin();
  const before = reader(f).read();
  assert.equal(view(before).nextAction, 'wave next');
  put(join(f.root, 'divergencia-privada.mjs'), 'export const externo = true;\n');
  const { result, commands, writes } = invoke(run('resume'));
  const { status, reason, owner, nextAction, generation } = result.body.result;
  assert.deepEqual([result.code, result.body.error, status, reason, owner, nextAction, generation],
    [1, 'INTEGRATION_CONFLICT', 'blocked', 'INTEGRATION_CONFLICT', 'coordinator', 'resume', before.version]);
  assert.deepEqual(reader(f).read(), before);
  assert.deepEqual(f.starts(), []);
  assert.deepEqual(commands, ['show', 'ticket']);
  assert.doesNotMatch(writes[0], /wave next|avan[cç]|promov|promote|autorizar promo|divergencia-privada/i);
  assert.match(writes[0], /coord/i);
  assert.match(writes[0], /reconcili|resolver.*(?:conflito|diverg)/i);
  assert.match(writes[0], /retom|resume/i);
});

test('Validação terminal por ferramenta preserva o responsável pelo reparo sem sugerir novo despacho', t => {
  const detail = toolingDetail(t, true);
  assert.match(detail, /operador.*ambiente|host-operator/i);
  assert.match(detail, /repar|repair|consert|restabelec/i);
  assert.match(detail, /ferramenta/i);
  assert.doesNotMatch(detail, /request|validate|retry|wave next|despach|reenvi|nova tentativa|avan[cç]|privad[oa]/i);
});

test('Retomada automática divergente com resposta perdida nunca recomenda avanço', t => {
  const history = ['advance', 'recover'].map(mode => {
    const c = coordinator(t, mode);
    const { f, invoke, run, binding } = c;
    // Abrir sem conduzir a primeira onda, para divergir antes de resume.
    f.mock.panel = { runId: f.runId };
    f.begin();
    c.pin();
    const before = reader(f).read();
    assert.equal(before.value.routing.autonomy, mode);
    assert.equal(view(before).nextAction, 'wave next');
    put(join(f.root, 'divergencia-privada.mjs'), 'export const externo = true;\n');
    const { result, commands, writes } = invoke(run('resume'), binding, 'lost');
    const { status, reason, owner, nextAction, generation } = result.body.result;
    assert.deepEqual([result.code, result.body.error, status, reason, owner, nextAction, generation],
      [1, 'INTEGRATION_CONFLICT', 'blocked', 'INTEGRATION_CONFLICT', 'coordinator', 'resume', before.version], mode);
    assert.deepEqual(reader(f).read(), before, mode);
    assert.deepEqual(f.starts(), [], mode);
    assert.deepEqual(commands, ['show', 'ticket'], mode);
    return writes;
  });

  // A atualização teve efeito antes da perda da resposta. Conferir todas as escritas.
  const lines = history.flat();
  assert.doesNotMatch(lines.join('\n'), /wave next|avan[cç]|promov|promote|autorizar promo|divergencia-privada/i);
  for (const line of lines) {
    assert.match(line, /coord/i);
    assert.match(line, /reconcili|resolver.*(?:conflito|diverg)/i);
    assert.match(line, /retom|resume/i);
  }
});

test('Pausa em advance após coleta da repetição de RED libera a vaga no ticket', t => {
  const c = coordinator(t, 'advance');
  const { f, invoke, run } = c;
  f.mock.panel = { runId: f.runId };
  f.config.autonomy = 'advance';
  f.begin();
  f.wave('next');
  f.reply(latest(f, 'RED'), 'BLOCKED');
  assert.equal(f.wave('resume').nextAction, 'request');
  f.mock.revokeOnIntent = { ...f.config, restrictions: { ...f.config.restrictions, allowedTargets: ['alto'] } };
  assert.equal(f.run('request', 'RED', 'slice', 'Rever o teste').code, 1);
  delete f.mock.revokeOnIntent;
  const absent = latest(f, 'RED');
  assert.equal(absent.state, 'absent');
  put(f.configFile, f.config);
  assert.equal(f.run('retry-absent', absent.assignmentId).code, 0);
  c.pin();
  const red = latest(f, 'RED');
  propose(f, red, assertion(f, red.sliceId));
  const first = invoke(run('resume'));
  const saved = reader(f).read();
  const { status, reason, remaining, generation } = first.result.body.result;
  assert.deepEqual([status, reason, remaining, generation, view(saved).occupied],
    ['blocked', 'RECOVERY_REQUIRED', 17, saved.version, 0]);
  const again = invoke(run('resume'));
  const local = invoke(run('resume'), null);
  assert.deepEqual(again.result, local.result);
  assert.deepEqual(reader(f).read(), saved);
  assert.equal(f.starts().length, 2);
  assert.match(first.writes[0], /RED ativa/i);
  const final = first.writes.at(-1);
  assert.match(final, /0\/3 vagas.*saldo 17.*bloqueio.*coordena/i);
  assert.doesNotMatch(final, /RED ativa|wave next|avan[cç]/i);
  assert.deepEqual(again.writes, [final]);
});
