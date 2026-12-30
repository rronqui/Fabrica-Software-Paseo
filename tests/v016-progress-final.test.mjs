import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { readProgressPanel } from '../adapters/progress.mjs';
import { beginFactory } from '../core/factory-plan.mjs';
import { syncProgress } from '../core/progress-sync.mjs';
import { track } from '../core/registration.mjs';
import { openRun } from '../core/store.mjs';
import { fixture, put } from './v011-config.test.mjs';

// Recorte sanitizado do show. Skipped continua visível, fora do total.
const root = 'projeto-de-ensaio';
const sample = [
  'Worktree: ' + root,
  'Question mode: Work around, set by the user in Paseo.',
  'Coordenação de ensaio',
  '0 of 1 ticket done',
  'Last updated Dec 28, 8:31 PM (just now)',
  '0% done',
  '',
  'Tickets',
  '  T01  Working  [F59731bd04b28] Coordenação · Fábrica',
  '  T02  Skipped  [Feb338bcfeb12] Frente A · desenvolvimento',
].join('\r\n');

test('P06 · show conserva o ticket pulado sem incluí-lo na contagem', () => {
  let panel;
  assert.doesNotThrow(() => { panel = readProgressPanel(sample, root); });
  assert.deepEqual(panel.tickets.map(t => [t.key, t.status]), [['T01', 'Working'], ['T02', 'Skipped']]);
  assert.equal(panel.closed, false);
  assert.equal(panel.free, false);
});

test('P06 · um ticket pulado não supre a ausência de outro ticket contado', () => {
  assert.throws(() => readProgressPanel(sample.replace('0 of 1 ticket', '0 of 2 tickets'), root),
    /PROGRESS_UNAVAILABLE/);
});

test('P06 · show truncado não autoriza interpretar o painel como completo', () => {
  for (const invalid of [
    sample.replace('0 of 1 ticket done', '0 of 1 ticket do'),
    sample.replace('0 of 1 ticket done', '0 of 3 tickets done'),
    sample.split('  T01')[0],
    sample.replace(/  T02.*/, '  T02  Skip'),
  ]) assert.throws(() => readProgressPanel(invalid, root), /PROGRESS_UNAVAILABLE/);
});

// Sem contador, para que uma falha de parsing do exemplo acima não mascare
// a perda do entregável. Cada show reflete apenas os efeitos já aplicados.
function dashboard(cwd) {
  const tickets = new Map(), history = [], calls = [];
  let title, finished;
  async function transport(file, args, options) {
    calls.push({ args, cwd: options.cwd });
    const [op, verb, key] = args;
    if (op === 'show') {
      const lines = ['Worktree: ' + cwd, title ?? 'No active run.'];
      for (const [id, item] of tickets) {
        lines.push('  ' + id + '  ' + item.status + '  ' + item.title);
        if (item.detail) lines.push('      Progress: ' + item.detail + ', reported just now');
      }
      if (finished) lines.push('Finished Dec 28, 8:31 PM (just now): ' + finished, 'This run is closed.');
      return { stdout: [...lines, ...history].join('\n') };
    }
    const flag = name => args.includes(name) ? args[args.indexOf(name) + 1] : undefined;
    const status = { working: 'Working', not_started: 'Not started', skipped: 'Skipped',
      blocked: 'Blocked', done: 'Done' }[flag('--status')];
    if (op === 'start') title = verb;
    else if (op === 'ticket' && verb === 'add') {
      const id = 'T' + String(tickets.size + 1).padStart(2, '0');
      tickets.set(id, { title: key, status });
      return { stdout: id };
    } else if (op === 'ticket' && verb === 'update') {
      if (status) tickets.get(key).status = status;
      if (flag('--detail')) tickets.get(key).detail = flag('--detail');
    } else if (['activity', 'deliverable'].includes(op) && verb === 'add') {
      const id = op[0].toUpperCase() + (history.length + 1);
      const parent = flag('--ticket');
      const text = op === 'activity' ? '[' + parent + '] ' + key :
        key + ': ' + args[3] + ', ' + tickets.get(parent).title;
      history.push(id + '  ' + text + (op === 'activity' ? ' (just now)' : ''));
      return { stdout: id };
    } else if (op === 'finish') finished = verb;
    else throw Error('Comando inesperado');
    return { stdout: '' };
  }
  return { calls, history, transport };
}

async function linked(t) {
  const f = fixture(t);
  const run = openRun(f.root, f.runId);
  const profile = process.platform === 'win32' ? 'USERPROFILE' : 'HOME';
  const prior = process.env[profile];
  try {
    process.env[profile] = f.home;
    assert.equal(homedir(), f.home);
    beginFactory(run, f.root, f.plan);
  } finally {
    if (prior === undefined) delete process.env[profile];
    else process.env[profile] = prior;
  }
  const cwd = join(f.dir, 'coordenacao');
  mkdirSync(cwd);
  const origin = { cwd, hostId: 'host-a', sessionId: 'titular', workspaceId: 'ws-a',
    workspaces: [{ workspaceId: 'ws-a', cwd }, { workspaceId: 'ws-b', cwd: f.root }] };
  const panel = dashboard(cwd);
  const sync = (options = {}) => syncProgress(f.root, f.runId, {
    context: async () => structuredClone(origin), transport: panel.transport, ...options,
  });
  assert.deepEqual(await sync(), { status: 'confirmed', generation: 1 });
  const artifact = { id: 'relatorio', title: 'Resultado local', path: 'resultado.md' };
  put(join(cwd, artifact.path), 'Dados sintéticos');
  const end = await track(f.root, f.runId, ['fim', 'closure', 'coordinator', 'passed'],
    async () => ({ workspaceId: 'ws-b', monitor: false }));
  assert.equal(end.generation, 2);
  return { origin, panel, sync, run, artifact };
}

for (const failure of ['consulta interrompida', 'workspace indisponível']) {
  test('P04 P06 G05 · sync sem JSON recupera o entregável antes de encerrar após ' + failure, async t => {
    const { origin, panel, sync, run, artifact } = await linked(t);
    const before = run.read();
    const count = panel.calls.length;
    const result = await sync({ artifacts: [artifact], context: async () => {
      if (failure === 'consulta interrompida') throw Error('offline');
      return { ...origin, workspaces: [] };
    } });
    assert.ok(['unavailable', 'pending'].includes(result.status));
    assert.equal(panel.calls.length, count);
    const recovered = await sync();
    const writes = panel.calls.slice(count).map(c => c.args).filter(args => args[0] !== 'show');
    const additions = writes.filter(args => args[0] === 'deliverable');
    assert.equal(additions.length, 1, 'sync retornou ' + recovered.status +
      ' com ' + additions.length + ' entregáveis e ' + writes.filter(a => a[0] === 'finish').length + ' encerramentos');
    assert.match(additions[0][2], /Resultado local$/);
    assert.deepEqual(additions[0].slice(3), [artifact.path, '--ticket', 'T01']);
    assert.ok(writes.indexOf(additions[0]) < writes.findIndex(args => args[0] === 'finish'));
    assert.equal(panel.history.filter(line => line.includes(artifact.path)).length, 1);
    assert.deepEqual(recovered, { status: 'confirmed', generation: 2 });
    const offset = panel.calls.length;
    assert.deepEqual(await sync(), recovered);
    assert.ok(panel.calls.slice(offset).every(c => c.args[0] === 'show'));
    assert.ok(panel.calls.every(c => c.cwd === origin.cwd));
    assert.deepEqual(run.read(), before);
  });
}

test('P03 P04 · sessão divergente não deixa entregável para o titular publicar', async t => {
  const { origin, panel, sync, artifact } = await linked(t);
  const count = panel.calls.length;
  const refused = await sync({ artifacts: [artifact], context: async () => ({ ...origin, sessionId: 'outra' }) });
  assert.equal(refused.status, 'pending');
  assert.equal(panel.calls.length, count);
  assert.deepEqual(await sync(), { status: 'confirmed', generation: 2 });
  assert.ok(!panel.calls.some(c => c.args[0] === 'deliverable'));
});

// Recortes da CLI 1.24.0 com perguntas abertas e publicação por outra sessão.
test('G07 · perguntas abertas coexistem com tickets e impedem o fechamento', () => {
  const q = 'Questions waiting\n  Q1 [T01] (Regra): Qual regra? You recommended A, waiting for the answer';
  const single = sample.replace('ticket done', 'ticket done, 1 question waiting for you') + '\n' + q;
  const pair = single.replace('1 question waiting', '2 questions waiting') + '\n  Q2 [T01] (Cor): Qual cor?';
  for (const text of [single, pair, pair.replace('for you', 'for you, 1 stuck').replace('Working', 'Blocked')]) {
    const panel = readProgressPanel(text, root);
    assert.equal(panel.blocked, true);
    assert.equal(panel.tickets.length, 2);
    assert.match(panel.items.get('Q1').text, /^\[T01\]/);
  }
  for (const bad of [single.replace('1 question', '2 questions'), pair.replace('waiting for you', 'waiting for'),
    single.replace('1 ticket', '2 tickets'), single.replace('Questions waiting', 'Answered')])
    assert.throws(() => readProgressPanel(bad, root), /PROGRESS_UNAVAILABLE/);
});

test('G07 · só o resumo final comprovado de outra sessão pode repetir tickets e seus marcadores', () => {
  const text = sample.replace('1 ticket', '2 tickets').replace('Skipped', 'Not started');
  const one = '  T01  [F59731bd04b28] Coordenação · Fábrica';
  const two = '  T02  [Feb338bcfeb12] Frente A · desenvolvimento';
  const singular = ['Another session added a ticket since your last update:', two,
    'It is part of this run: work it in order after your current ticket.'].join('\n');
  const plural = ['Another session added 2 tickets since your last update:', one, two,
    'They are part of this run: work them in order after your current ticket.'].join('\n');
  const parse = tail => readProgressPanel(text + '\n\n' + tail, root);
  for (const tail of [singular, plural]) {
    const panel = parse(tail);
    assert.equal(panel.items.size, 2);
    assert.equal(panel.stdout.split('[Feb338bcfeb12]').length, 2);
  }
  for (const bad of [two, singular.replace('T02', 'T09'), singular.replace('Frente', 'Outra'),
    plural.replace(one, two), plural.replace('2 tickets','3 tickets'), plural.slice(0, -1),
    singular + '\n' + two, plural.replace(two, '')])
    assert.throws(() => parse(bad), /PROGRESS_UNAVAILABLE/);
});
