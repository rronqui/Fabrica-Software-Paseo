import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test as nodeTest } from 'node:test';
import { fileURLToPath } from 'node:url';
import { progressDestination } from '../adapters/progress.mjs';
import { progressObserver } from '../core/factory-run.mjs';
import { view } from '../core/factory-wave.mjs';
import { monitorReference, readMonitorRun } from '../core/monitor-reader.mjs';
import { projectProduction } from '../core/monitor.mjs';
import { confirmedSummary, factoryProjection, progressEdition } from '../core/progress-projection.mjs';
import { track } from '../core/registration.mjs';
import { openRun } from '../core/store.mjs';
import { fixture, put } from './v011-config.test.mjs';

// Na base 0.15, exercitar o observador sem vínculo e a publicação real da
// reserva com transporte injetado. Não simular o resultado de uma sincronização.
async function publish015(root, runId, { binding, transport }) {
  const run = openRun(root, runId);
  const cut = run.read();
  if (!binding) return progressObserver(run, binding)?.publish(cut);
  const projection = factoryProjection(cut, confirmedSummary(run, cut), view(cut),
    undefined, { edition: binding.edition });
  return progressDestination(binding, transport).upsert(projection);
}

const entry = new URL('../core/progress-sync.mjs', import.meta.url);
const sync = existsSync(entry) ? (await import(entry)).syncProgress : publish015;
const marker = 'b47c30ca17d7480eb55c995da04d0631';
const title = 'Coordenação de ensaio';
const foreign = 'Outra equipe';
const privateText = 'reservado-816';
const identity = path => {
  const { dev, ino } = lstatSync(path, { bigint: true });
  return [String(dev), String(ino)];
};

function project(t, autonomy = 'manual') {
  const f = fixture(t, 2);
  put(f.configFile, { ...f.config, autonomy });
  f.plan.demand.goal = privateText;
  f.begin();
  const run = openRun(f.root, f.runId);
  const panelRoot = join(f.dir, 'origem');
  mkdirSync(panelRoot);
  const binding = { version: 2, root: f.root, rootId: identity(f.root), runId: f.runId,
    panelRoot, panelRootId: identity(panelRoot), title, ticket: 'T02', marker,
    edition: progressEdition(run, run.read()) };
  const origin = { hostId: 'local-a', sessionId: 'coordenador', cwd: panelRoot,
    workspaceId: 'ws-a', workspaces: [
      { workspaceId: 'ws-b', cwd: f.root }, { workspaceId: 'ws-outro', cwd: panelRoot },
      { workspaceId: 'ws-a', cwd: panelRoot },
    ] };
  async function record(stage, role, status) {
    const generation = run.read().version + 1;
    const result = await track(f.root, f.runId, [privateText + generation, stage, role, status],
      async () => ({ workspaceId: 'ws-b', monitor: false }));
    assert.equal(result.generation, generation);
    assert.ok(result.warnings.includes('VISIBILITY_LOST'));
  }
  const publish = (p, options = {}) => sync(f.root, f.runId, {
    context: async () => structuredClone(origin), transport: p.send, ...options,
  });
  return { run, origin, binding, record, publish, env: f.env, source: f };
}

// A leitura é independente da resposta ao comando. Uma escrita pode ser
// aceita sem efeito, ou ter efeito e perder a resposta. Nunca executar a CLI externa.
function panel(root, shared = true) {
  const calls = [], tickets = new Map(), history = [];
  if (shared) {
    tickets.set('T01', { title: foreign, status: 'Working', detail: 'em curso' });
    tickets.set('T02', { title: 'Fábrica [' + marker + ']', status: 'Working' });
  }
  const state = {
    title: shared ? title : undefined, calls, tickets, history,
    writes: () => calls.filter(c => c.args[0] !== 'show').map(c => c.args),
    show() {
      const lines = ['Worktree: ' + root, state.title ?? 'No active run.'];
      for (const [id, item] of tickets) {
        lines.push('  ' + id + '  ' + item.status + '  1m  ' + item.title);
        if (item.detail) lines.push('      Progress: ' + item.detail + ', reported just now');
      }
      return [...lines, ...history].join('\n');
    },
    async send(file, args, { cwd, shell }) {
      calls.push({ file, args, cwd, shell });
      if (state.offline) throw Error(privateText);
      const [command, verb, id] = args;
      const flag = key => args.includes(key) ? args[args.indexOf(key) + 1] : undefined;
      const status = { working: 'Working', done: 'Done', blocked: 'Blocked', skipped: 'Skipped',
        not_started: 'Not started' }[flag('--status')];
      if (command === 'show') return { stdout: state.show() };
      if (state.discard) return { stdout: '' };
      let stdout = '';
      if (command === 'start') {
        state.title = flag('--title') ?? verb;
        tickets.clear();
      } else if (command === 'ticket' && verb === 'add') {
        stdout = 'T' + String(tickets.size + 1).padStart(2, '0');
        tickets.set(stdout, { title: flag('--title') ?? id, status: status ?? 'Not started' });
        if (state.verbose) stdout = 'Added ' + stdout + ': ' + id;
      } else if (command === 'ticket' && verb === 'update') {
        const item = tickets.get(id);
        if (status) item.status = status;
        if (flag('--detail')) item.detail = flag('--detail');
      } else if (['activity', 'deliverable', 'question'].includes(command) && verb === 'add') {
        stdout = command[0].toUpperCase() + (history.length + 1);
        history.push(stdout + '  ' + args.slice(2).join(' '));
        if (state.verbose) stdout = 'Logged ' + stdout + ' on ' + flag('--ticket') + ': ' + id;
      }
      if (state.lose === command && (command !== 'ticket' || verb === 'update' && id === 'T02')) {
        state.lose = undefined;
        state.offline = true;
        throw Error(privateText);
      }
      return { stdout };
    },
  };
  return state;
}

// Novo processo em B. Só a saída visível do painel sobrevive no dublê.
const resuming = process.argv[2] === '--resume-progress-test';
const test = resuming ? () => {} : nodeTest;
if (resuming) {
  const { root, runId, origin, visible } = JSON.parse(readFileSync(0, 'utf8'));
  const calls = [];
  const context = async () => origin;
  const transport = async (file, args, { cwd, shell }) => {
    calls.push({ file, args, cwd, shell });
    return { stdout: args[0] === 'show' ? visible : '' };
  };
  const result = await sync(root, runId, { context, transport });
  console.log(JSON.stringify({ calls, result }));
}

test('P04 · resposta Added e título repetido em Stuck confirmam o mesmo item', async t => {
  const f = project(t);
  const p = panel(f.origin.cwd, false);
  p.verbose = true;
  const show = p.show;
  p.show = () => {
    const stuck = [...p.tickets.values()].filter(row => row.status === 'Blocked')
      .map(row => '  ' + row.title + ' (blocked), since Dec 28, 7:32 PM (just now)');
    return [show(), ...(stuck.length ? ['Stuck', ...stuck] : [])].join('\n');
  };
  confirmed(await f.publish(p), 1);
  const root = p.tickets.get('T01');
  root.status = 'Blocked';
  confirmed(await f.publish(p), 1);
  assert.equal(root.status, 'Working');
});

test('C26 · cada canal se recupera sem repetir produção nem criar geração', async t => {
  const {synchronize} = await import('../core/monitor-sync.mjs');
  const {run,origin,record} = project(t);
  const p = panel(origin.cwd,false);
  const target = {project:'a'.repeat(43),run:'b'.repeat(43),edition:'c'.repeat(43)};
  const {projectMonitor}=await import('../core/monitor.mjs');
  const {readMonitorRun}=await import('../core/monitor-reader.mjs');
  const frame = generation => projectMonitor(readMonitorRun(run.projectRoot,run.runId),{alias:'D23',generation});
  const checkedAt=new Date().toISOString();
  const rpc = async name => ({ok:true,version:1,data:{
    'monitor.resolve':{target,generation:2},
    'monitor.read':{target,frame:frame(2),checkedAt,estimate:null},
    'monitor.replay':{target,first:1,through:2,coverage:'full',frames:[frame(1),frame(2)],cursor:null,
      checkedAt,reused:false,prefix:'v'.repeat(43)},
  }[name]});
  const check = monitor => synchronize(run.projectRoot,run.runId,{
    presence:{workspaceId:'ws-b',monitor,rpc},
    context:async()=>origin,transport:p.send
  });
  const first = await check(false);
  assert.equal(first.complete,false);
  confirmed(first.progress,1);
  await record('implementation','developer','running');
  p.offline=true;
  const second = await check(true);
  assert.equal(second.complete,false);
  assert.equal(second.monitor.generation,2);
  assert.equal(second.progress.generation,1);
  p.offline=false;
  assert.equal((await check(true)).complete,true);
  const writes=p.writes();
  assert.equal((await check(true)).complete,true);
  assert.deepEqual(p.writes(),writes);
  assert.equal(run.read().version,2);
});

function confirmed(result, generation) {
  assert.deepEqual(result, { status: 'confirmed', generation });
}

function pending(result, generation = null) {
  assert.equal(result?.status, 'pending');
  assert.equal(result.generation, generation);
  assert.ok(result.reason?.trim());
  assert.ok(!result.reason.includes(privateText));
}

function onlyOrigin(p, origin) {
  assert.ok(p.calls.length, 'faltou consultar o Progress da coordenação');
  for (const { file, cwd, shell } of p.calls) {
    assert.equal(file, 'paseo-progress');
    assert.equal(cwd, origin.cwd);
    assert.equal(shell, false);
  }
  assert.ok(!JSON.stringify(p.writes()).includes(privateText));
}

function compete(p, first, second) {
  let release, arrived = 0;
  const gate = new Promise(resolve => { release = resolve; });
  return Promise.all([first, second].map(f => f.publish(p, {
    async context() {
      if (++arrived === 2) release();
      await gate;
      return structuredClone(f.origin);
    },
  })));
}

test('P01 P03 · abertura nativa sem FABRICA_PROGRESS disputa um único painel em A para o plano de B', async t => {
  const f = project(t, 'advance');
  const p = panel(f.origin.cwd, false);
  const before = f.run.read();
  const results = await compete(p, f, f);
  assert.equal(p.writes().filter(a => a[0] === 'start').length, 1, 'um único início na origem');
  onlyOrigin(p, f.origin);
  assert.ok(p.tickets.size >= 3, 'plano com duas frentes e a dependente');
  assert.match(p.show(), /C aguarda A.*B|C depende de A.*B/i);
  assert.ok([...p.tickets.values()].some(row => row.status === 'Working'));
  for (const result of results) confirmed(result, before.version);
  assert.deepEqual(f.run.read(), before);
});

test('P01 P03 · duas edições manuais sem vínculo disputam A, só o titular pode continuar', async t => {
  const first = project(t), second = project(t);
  const p = panel(first.origin.cwd, false);
  first.origin.workspaces.push({ workspaceId: 'ws-c', cwd: second.binding.root });
  Object.assign(second.origin, first.origin, { sessionId: 'segunda-sessao' });
  assert.notEqual(first.binding.edition, second.binding.edition);
  const results = await compete(p, first, second);
  const starts = () => p.writes().filter(a => a[0] === 'start');
  assert.equal(starts().length, 1, 'a trava deve cobrir o painel antes de existir ticket');
  const winner = results.findIndex(r => r?.status === 'confirmed');
  assert.notEqual(winner, -1);
  pending(results[1 - winner]);
  const owner = [first, second][winner];
  await owner.record('review', 'reviewer', 'waiting');
  confirmed(await owner.publish(p), 2);
  assert.match(p.show(), /revisão/i);
  assert.equal(starts().length, 1);
  onlyOrigin(p, first.origin);
});

test('P02 P07 · reserva compartilhada publica a etapa manual, responsável e situação sem Monitor', async t => {
  const f = project(t);
  const p = panel(f.origin.cwd);
  await f.record('review', 'reviewer', 'waiting');
  const result = await f.publish(p, { binding: f.binding });
  onlyOrigin(p, f.origin);
  const detail = p.tickets.get('T02').detail;
  assert.match(detail, /revisão/i);
  assert.match(detail, /revisor/i);
  assert.match(detail, /aguard|esper/i);
  assert.equal(p.calls.at(-1).args[0], 'show');
  confirmed(result, 2);
});

test('P03 · sessão alheia não pode usar a reserva mesmo com título, ticket e marcador válidos', async t => {
  const f = project(t);
  const p = panel(f.origin.cwd);
  await f.publish(p, { binding: f.binding });
  assert.ok(p.tickets.get('T02').detail);
  const offset = p.writes().length;
  // Forçar uma diferença visível mesmo se a projeção ignorar a etapa manual.
  p.tickets.get('T02').detail = 'atualizado pelo titular';
  await f.record('validation', 'validator', 'running');
  f.origin.sessionId = 'outra-sessao';
  const result = await f.publish(p, { binding: f.binding });
  assert.deepEqual(p.writes().slice(offset), []);
  pending(result, 1);
});

test('P03 · duas raízes para o mesmo ID não autorizam o primeiro destino listado', async t => {
  const f = project(t);
  const p = panel(f.origin.cwd, false);
  f.origin.workspaces.unshift({ workspaceId: 'ws-a', cwd: f.binding.root });
  const result = await f.publish(p);
  assert.deepEqual(p.writes(), []);
  pending(result);
});

test('P04 · sucesso do comando sem efeito visível exige releitura e deixa confirmação pendente', async t => {
  const f = project(t);
  const p = panel(f.origin.cwd);
  p.discard = true;
  const result = await f.publish(p, { binding: f.binding });
  assert.ok(p.writes().length);
  assert.equal(p.calls.at(-1).args[0], 'show', 'o recibo depende da releitura depois da escrita');
  pending(result);
});

test('P04 · resposta perdida após efeito recupera a reserva em A a partir de B, sem repetir a escrita', async t => {
  const f = project(t);
  const p = panel(f.origin.cwd);
  p.lose = 'ticket';
  await f.publish(p, { binding: f.binding });
  assert.ok(p.tickets.get('T02').detail);
  assert.ok(p.offline, 'o dublê perdeu a resposta após aplicar o detalhe');
  const { root, runId } = f.binding;
  const origin = { ...f.origin, workspaceId: undefined, cwd: root };
  const env = { ...f.env };
  delete env.PASEO_WORKSPACE_ID;
  const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--resume-progress-test'], {
    cwd: root, env, encoding: 'utf8', windowsHide: true, timeout: 10000,
    input: JSON.stringify({ root, runId, origin, visible: p.show() }),
  });
  assert.ifError(child.error);
  assert.equal(child.status, 0, child.stderr);
  const { calls, result } = JSON.parse(child.stdout);
  assert.ok(calls.some(c => c.args[0] === 'show'), 'revalidar o vínculo persistido');
  p.calls.push(...calls);
  onlyOrigin(p, f.origin);
  assert.equal(p.writes().filter(a => a.includes('--detail') && a.includes('T02')).length, 1);
  confirmed(result, 1);
});

test('P05 · nova observação atualiza só o horário no detalhe, sem geração ou histórico artificial', async t => {
  const f = project(t);
  const p = panel(f.origin.cwd);
  await f.record('implementation', 'developer', 'running');
  const before = f.run.read();
  const at = new Date(Date.parse(before.value.transition.at) + 60_000).toISOString();
  const opts = { binding: f.binding };
  await f.publish(p, opts);
  const initial = p.tickets.get('T02').detail;
  t.mock.method(Date, 'now', () => Date.parse(at));
  const offset = p.writes().length;
  await f.publish(p, { ...opts, activityAt: at });
  const updated = p.tickets.get('T02').detail;
  assert.notEqual(updated, initial, 'a atividade observada deve ficar visível');
  assert.ok(updated.includes(at.slice(11, 16)), 'mostrar a hora da observação em UTC');
  assert.doesNotMatch(updated, /\d+%/);
  await f.publish(p, { ...opts, activityAt: at });
  const writes = p.writes().slice(offset);
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0], ['ticket', 'update', 'T02', '--detail', updated]);
  assert.deepEqual(f.run.read(), before);
});

for (const duplicate of [false, true]) {
  test('P03 P04 P06 · inclusão sem resposta com marcador ' + (duplicate ? 'duplicado' : 'único'), async t => {
    const f = project(t);
    const p = panel(f.origin.cwd);
    const opts = { binding: f.binding };
    await f.publish(p, opts);
    const artifact = { id: 'report', title: 'Relatório revisável', path: 'relatorio.md' };
    put(join(f.origin.cwd, artifact.path), '# Evidência sintética');
    await f.record('review', 'reviewer', 'running');
    p.lose = 'deliverable';
    await f.publish(p, { ...opts, artifacts: [artifact] });
    const additions = () => p.writes().filter(a => a[0] === 'deliverable' && a[1] === 'add');
    assert.equal(additions().length, 1, 'publicar o artefato autorizado assim que ficar revisável');
    const item = p.history.find(line => line.includes(artifact.title));
    assert.match(item, /\[[^\]]+\]/, 'marca verificável além do título humano');
    if (duplicate) p.history.push(item.replace(/^D\d+/, 'D99'));
    p.offline = false;
    const result = await f.publish(p, opts);
    assert.equal(additions().length, 1, 'não reenviar às cegas após a queda');
    if (duplicate) pending(result, 1);
    else confirmed(result, 2);
    onlyOrigin(p, f.origin);
  });
}

test('P04 P06 · recupera falha, correção e encerramento administrativo offline sem fechar painel alheio', async t => {
  const f = project(t);
  const p = panel(f.origin.cwd);
  const opts = { binding: f.binding };
  await f.publish(p, opts);
  const other = structuredClone(p.tickets.get('T01'));
  p.offline = true;
  await f.record('validation', 'validator', 'failed');
  await f.publish(p, opts);
  await f.record('validation', 'validator', 'passed');
  await f.record('closure', 'coordinator', 'passed');
  const cut = f.run.read();
  assert.equal(cut.value.delivery, undefined);
  const offline = await f.publish(p, opts);
  p.offline = false;
  const result = await f.publish(p, opts);
  const visible = p.history.join('\n');
  assert.match(visible, /falh[\s\S]*(aprov|passou|resol|corrig|sucesso)[\s\S]*encerr/i);
  assert.doesNotMatch(visible, /entrega local concluída|publicação concluída/i);
  assert.equal(p.tickets.get('T02').status, 'Done');
  assert.deepEqual(p.tickets.get('T01'), other);
  assert.ok(!p.writes().some(a => ['start', 'ticker', 'finish'].includes(a[0]) || a.includes('T01')));
  assert.ok(['pending', 'unavailable'].includes(offline?.status));
  assert.equal(offline.generation, 1);
  confirmed(result, cut.version);
  const writes = p.writes();
  await f.publish(p, opts);
  assert.deepEqual(p.writes(), writes);
  assert.deepEqual(f.run.read(), cut);
});

// Formatos públicos observados em "show". O título do ticket também aparece
// ao lado do entregável, sem constituir uma segunda reserva.
function dashboard(root, shared) {
  const p = panel(root, shared);
  const send = p.send;
  p.send = async (file, args, options) => {
    const before = p.history.length;
    if (args[0] === 'finish') p.outcome = args[1];
    const result = await send(file, args, options);
    if (p.history.length > before) {
      const parent = args[args.indexOf('--ticket') + 1];
      if (args[0] === 'activity') p.history[before] = result.stdout + '  [' + parent + '] ' + args[2] + ' (just now)';
      if (args[0] === 'deliverable') p.history[before] = result.stdout + '  ' + args[2] + ': ' +
        args[3] + ', ' + p.tickets.get(parent).title;
    }
    if (args[0] !== 'show') return result;
    const lines = result.stdout.split('\n');
    lines.splice(1, 0, 'Question mode: Work around, set by the user in Paseo.', '');
    if (!p.title) lines[3] = 'No run yet. Start one with: paseo-progress start "<title>"';
    else {
      const counted = [...p.tickets.values()].filter(r => r.status !== 'Skipped');
      const summary = [counted.filter(r => r.status === 'Done').length + ' of ' + counted.length + ' tickets done'];
      if (p.outcome) summary.push('Finished Dec 28, 7:07 PM (just now): ' + p.outcome,
        'This run is closed. Start new work with: paseo-progress start "<title>"');
      lines.splice(4, 0, ...summary, 'Last updated Dec 28, 7:07 PM (just now)', 'Tickets');
    }
    return { stdout: lines.join('\r\n') };
  };
  return p;
}

test('P04 P06 · retoma start e finish sem resposta uma vez no painel próprio', async t => {
  const f = project(t);
  const p = dashboard(f.origin.cwd, false);
  p.lose = 'start';
  assert.notEqual((await f.publish(p)).status, 'confirmed');
  p.offline = false;
  confirmed(await f.publish(p), 1);
  await f.record('closure', 'coordinator', 'passed');
  p.lose = 'finish';
  assert.notEqual((await f.publish(p)).status, 'confirmed');
  p.offline = false;
  confirmed(await f.publish(p), 2);
  assert.equal(p.writes().filter(a => a[0] === 'start').length, 1);
  assert.equal(p.writes().filter(a => a[0] === 'finish').length, 1);
  assert.match(p.outcome, /administrativo/);
});

test('P03 P06 · o entregável identifica o ticket pai, inclusive com o título da reserva repetido', async t => {
  const f = project(t);
  const p = dashboard(f.origin.cwd, true);
  put(join(f.origin.cwd, 'guia.md'), 'Guia');
  const artifacts = [{ id: 'guide', title: 'Guia', path: 'guia.md' }];
  confirmed(await f.publish(p, { binding: f.binding, artifacts }), 1);
  await f.record('review', 'reviewer', 'failed');
  confirmed(await f.publish(p), 2);
  assert.equal(p.tickets.get('T02').status, 'Blocked');
  assert.equal(p.tickets.get('T01').status, 'Working');
  assert.equal(p.writes().filter(a => a[0] === 'deliverable').length, 1);
});

test('P03 · reserva externa antes de finish preserva o painel e o item concorrente', async t => {
  const f = project(t);
  const p = dashboard(f.origin.cwd, false);
  confirmed(await f.publish(p), 1);
  await f.record('closure', 'coordinator', 'passed');
  const send = p.send;
  p.send = async (...args) => {
    const result = await send(...args);
    if (args[1].includes('done')) p.tickets.set('T99', { title: foreign, status: 'Working' });
    return result;
  };
  pending(await f.publish(p), 1);
  assert.ok(!p.writes().some(a => a.includes('T99') || a[0] === 'finish'));
  assert.equal(p.tickets.get('T99').status, 'Working');
});

test('P04 · reconciliar a inclusão anterior antes de projetar uma nova geração', async t => {
  const f = project(t);
  const p = panel(f.origin.cwd);
  put(join(f.origin.cwd, 'revisao.md'), 'Revisão');
  p.lose = 'deliverable';
  const artifacts = [{ id: 'review', title: 'Revisão', path: 'revisao.md' }];
  await f.publish(p, { binding: f.binding, artifacts });
  await f.record('validation', 'validator', 'passed');
  p.offline = false;
  confirmed(await f.publish(p), 2);
  assert.equal(p.writes().filter(a => a[0] === 'deliverable').length, 1);
  assert.match(p.history.at(-1), /Validação/);
});

for (const remaining of [0, 1]) {
  test('P04 · retomar entre atividades com ' + remaining + ' ms para a próxima inclusão e releitura', async t => {
    const f = project(t);
    const p = dashboard(f.origin.cwd, true);
    confirmed(await f.publish(p, { binding: f.binding }), 1);
    await f.record('validation', 'validator', 'failed');
    await f.record('validation', 'validator', 'passed');
    const cut = f.run.read();

    // A releitura da primeira atividade consome quase ou todo o ciclo.
    // O transporte registra até tentativas sem tempo para produzir efeito.
    const budget = 15_000;
    let elapsed = 0, attempts = 0;
    t.mock.method(performance, 'now', () => elapsed);
    const transport = async (file, args, options) => {
      if (args[0] === 'activity' && args[1] === 'add') {
        attempts++;
        if (options.timeout < 100) throw Error('PROGRESS_UNAVAILABLE');
        elapsed += 100;
      }
      const result = await p.send(file, args, options);
      if (args[0] === 'show' && p.history.length === 1) elapsed = budget - remaining;
      return result;
    };
    const interrupted = await f.publish(p, { timeout: budget, transport });
    assert.ok(['pending', 'unavailable'].includes(interrupted.status) && interrupted.reason);
    assert.equal(interrupted.generation, 1);
    assert.equal(p.history.length, 1);
    const first = p.history[0];
    assert.match(first, /falha/i);
    assert.equal(attempts, 1, 'sem saldo para add e show, não despachar a segunda atividade');

    // Novo ciclo com orçamento inteiro, mesmo painel e nenhum novo checkpoint.
    confirmed(await f.publish(p), cut.version);
    assert.equal(p.history.length, 2);
    assert.equal(p.history[0], first);
    assert.match(p.history[1], /aprovada/i);
    assert.equal(p.writes().filter(a => a[0] === 'activity').length, 2);
    assert.deepEqual(f.run.read(), cut);
  });
}

test('P04 · ausência de sessão autorizada mantém o motor e o painel intactos', async t => {
  const f = project(t);
  const p = panel(f.origin.cwd, false);
  const before = f.run.read();
  const result = await f.publish(p, { context: async () => undefined });
  assert.equal(result.status, 'unavailable');
  assert.equal(result.generation, null);
  assert.deepEqual(p.calls, []);
  assert.deepEqual(f.run.read(), before);
});

test('P02 P04 · cinquenta transições observadas sem repetir eventos ou perder o término', async t => {
  const f = project(t);
  const p = dashboard(f.origin.cwd, true);
  confirmed(await f.publish(p, { binding: f.binding }), 1);
  const times = [];
  const statuses = ['running', 'waiting', 'failed', 'passed'];
  for (let i = 0; i < 50; i++) {
    if (i === 49) await f.record('closure', 'coordinator', 'passed');
    else await f.record('validation', 'validator', statuses[i % statuses.length]);
    const start = performance.now();
    confirmed(await f.publish(p), i + 2);
    times.push(performance.now() - start);
  }
  assert.equal(p.history.length, 50);
  assert.equal(new Set(p.history.map(line => line.match(/\[F\w+\]/)?.[0])).size, 50);
  assert.match(p.history.at(-1), /encerramento administrativo/i);
  const p95 = times.sort((a, b) => a - b)[Math.ceil(times.length * 0.95) - 1];
  t.diagnostic('p95 local com transporte simulado = ' + Math.round(p95) + ' ms');
  assert.ok(p95 <= 5000);
});

test('P02 · plano de produção manual preserva a frente paralela, a dependência e a mudança de escopo', async t => {
  const { appendProduction } = await import('../core/production.mjs');
  const f = project(t);
  const p = dashboard(f.origin.cwd, false);
  confirmed(await f.publish(p), 1);
  const task = (id, title, dependsOn = []) => ({ id, title, dependsOn,
    phase: 'implementation', role: 'developer', criteria: [] });
  const a = task('a', 'Conferir filtro'), b = task('b', 'Ordenar nomes');
  const c = task('c', 'Gerar resumo', ['a', 'b']);
  const plan = { type: 'plan', previous: null, revision: 1, status: 'confirmed', tasks: [a, b, c],
    authorization: 'a'.repeat(64), reason: privateText };
  async function publish(event) {
    const { generation } = await appendProduction(f.binding.root, f.binding.runId, { revision: 1, ...event });
    confirmed(await f.publish(p), generation);
  }
  await publish(plan);
  await publish({ type: 'start', task: 'a' });
  await publish({ type: 'start', task: 'b' });
  await publish({ type: 'block', task: 'a', reason: 'proof' });
  const status = title => [...p.tickets.values()].find(row => row.title.includes(title))?.status;
  assert.equal(status(a.title), 'Blocked');
  assert.equal(status(b.title), 'Working');
  assert.equal(status(c.title), 'Not started');
  assert.match(p.show(), /aguarda A.*B/i);
  await publish({ ...plan, previous: 1, revision: 2, tasks: [...plan.tasks, task('d', 'Conferir totais')] });
  assert.match(p.history.at(-1), /3.*4/);
  assert.doesNotMatch(p.show(), /reservado-816/);
});

test('P03 P04 · primeira consulta offline mantém a reserva informada para a próxima chamada sem variável', async t => {
  const f = project(t);
  const p = panel(f.origin.cwd);
  p.offline = true;
  assert.equal((await f.publish(p, { binding: f.binding })).status, 'unavailable');
  p.offline = false;
  confirmed(await f.publish(p), 1);
  assert.ok(p.tickets.get('T02').detail);
  assert.ok(!p.writes().some(args => args[0] === 'start'));
});

test('P04 P06 · entregável recebido durante reserva pendente aguarda confirmação da origem', async t => {
  const f = project(t);
  const p = dashboard(f.origin.cwd, true);
  p.offline = true;
  assert.equal((await f.publish(p, { binding: f.binding })).status, 'unavailable');
  const artifact = { id: 'proof', title: 'Resultado verificável', path: 'prova.md' };
  put(join(f.origin.cwd, artifact.path), 'Prova local');
  const request = async sessionId => f.publish(p, {
    artifacts: [{ ...artifact, id: sessionId === f.origin.sessionId ? 'proof' : 'other' }],
    context: async () => ({ ...f.origin, sessionId, workspaces: [] })
  });
  assert.notEqual((await request('outra-sessao')).status, 'confirmed');
  assert.notEqual((await request(f.origin.sessionId)).status, 'confirmed');
  assert.equal(p.writes().length, 0);
  p.offline = false;
  confirmed(await f.publish(p), 1);
  confirmed(await f.publish(p), 1);
  const additions = p.writes().filter(a => a[0] === 'deliverable');
  assert.equal(additions.length, 1);
  assert.deepEqual(additions[0].slice(3), ['prova.md', '--ticket', 'T02']);
  assert.ok(!p.writes().some(a => ['start', 'finish'].includes(a[0])));
});

test('P04 · leitura lenta dentro do orçamento global não interrompe a criação do ticket', async t => {
  const f = project(t);
  const p = dashboard(f.origin.cwd, false);
  let delayed = false;
  const transport = async (file, args, options) => {
    if (args[0] === 'ticket' && args[1] === 'add' && !delayed) {
      delayed = true;
      await new Promise(resolve => setTimeout(resolve, 3100));
      options.signal.throwIfAborted();
    }
    return p.send(file, args, options);
  };
  confirmed(await f.publish(p, { transport, timeout: 8000 }), 1);
  assert.equal(delayed, true);
  assert.equal(p.tickets.size, 4);
  assert.equal(p.writes().filter(([cmd, op, title]) => cmd === 'ticket' && op === 'add' &&
    title.endsWith('Coordenação · Fábrica')).length, 1);
});

test('P04 · limitar transporte parado e permitir nova sincronização sem manter trava', async t => {
  const f = project(t);
  const p = panel(f.origin.cwd);
  const transport = async () => new Promise(resolve => setTimeout(() => resolve({ stdout: p.show() }), 500));
  const start = performance.now();
  const result = await f.publish(p, { binding: f.binding, transport, timeout: 100 });
  assert.equal(result.status, 'unavailable');
  assert.ok(performance.now() - start < 450, 'o prazo não pode aguardar um transporte que ignora o cancelamento');
  confirmed(await f.publish(p, { binding: f.binding }), 1);
});

test('P03 · uma nova edição de painel nunca recebe atualizações do vínculo anterior', async t => {
  const f = project(t);
  const p = panel(f.origin.cwd, false);
  confirmed(await f.publish(p), 1);
  const before = p.writes();
  p.title = 'Sucessor';
  p.tickets.clear();
  p.tickets.set('T01', { title: foreign, status: 'Working' });
  await f.record('closure', 'coordinator', 'passed');
  pending(await f.publish(p), 1);
  assert.deepEqual(p.writes(), before);
});

for (const [event, status, reason] of [
  ['reserve', 'Not started', /reservada/i],
  ['start', 'Working', /em execução/i],
  ['accept', 'Done'],
]) test('P04 P06 · encerramento administrativo recuperado após ' + event, async t => {
  const { appendProduction } = await import('../core/production.mjs');
  const f = project(t);
  const p = dashboard(f.origin.cwd, false);
  const append = entry => appendProduction(f.binding.root, f.binding.runId, { revision: 1, ...entry });
  const tasks = ['A', 'B'].map(id => ({ id, title: 'Etapa ' + id, phase: 'implementation',
    role: 'developer', dependsOn: [], criteria: [] }));
  await append({ type: 'plan', previous: null, status: 'confirmed', tasks,
    authorization: 'a'.repeat(64), reason: privateText });
  await append({ type: event === 'reserve' ? 'reserve' : 'start', task: 'A' });
  confirmed(await f.publish(p), 3);
  p.offline = true;
  if (event === 'accept') await append({ type: 'accept', task: 'A', proof: 'b'.repeat(64) });
  await f.record('closure', 'coordinator', 'passed');
  assert.notEqual((await f.publish(p)).status, 'confirmed');
  p.offline = false;
  const result = await f.publish(p);
  const main = p.tickets.get('T01');
  const task = id => [...p.tickets.values()].find(row => row.title.endsWith('Etapa ' + id));
  const endings = p.writes().filter(args => args[0] === 'finish');
  assert.equal(task('B').status, 'Skipped');
  if (reason) {
    assert.deepEqual([task('A').status, main.status, endings.length], [status, 'Blocked', 0]);
    assert.match(task('A').detail, reason);
    assert.match(main.detail, reason);
    assert.deepEqual(result, { status: 'pending', generation: 3, reason: 'PROGRESS_BLOCKED' });
  } else {
    assert.deepEqual([task('A').status, main.status, endings.length], ['Done', 'Done', 1]);
    confirmed(result, 5);
  }
});

for (const change of ['invalidação', 'ampliação']) test('C20 P06 · pendências próprias após ' + change, async t => {
  const { appendProduction, productionView } = await import('../core/production.mjs');
  const f = project(t);
  const { root, runId, plan, planFile, cli } = f.source;
  const p = dashboard(f.origin.cwd, false);
  let revision = 1;
  const append = event => appendProduction(root, runId, { revision, ...event });
  const task = (id, dependsOn = ['A']) => ({ id, title: 'Etapa ' + id, dependsOn,
    phase: 'implementation', role: 'developer', criteria: id === 'D' ? ['saldo'] : [] });
  const tasks = [task('A', []), task('B'), task('C', ['F']), task('D'), task('E'), task('F')];
  const declaration = { type: 'plan', status: 'confirmed', tasks, previous: null,
    authorization: 'a'.repeat(64), reason: privateText };
  await append(declaration);
  for (const id of ['A', 'F']) {
    await append({ type: 'start', task: id });
    await append({ type: 'accept', task: id, proof: id.toLowerCase().repeat(64) });
  }
  await append({ type: 'block', task: 'B', reason: 'proof' });
  await append({ type: 'reserve', task: 'C' });
  await append({ type: 'start', task: 'D' });
  await append({ type: 'accept', task: 'D', criterion: 'saldo', proof: 'd'.repeat(64) });
  await append({ type: 'ready', task: 'E' });
  const row = () => projectProduction(readMonitorRun(root, runId), { alias: 'D1' }).tasks;
  assert.equal(row()[3].accepted, 1);
  if (change === 'invalidação') await append({ type: 'invalidate', task: 'A', proof: 'a'.repeat(64) });
  else {
    revision++;
    await append({ ...declaration, previous: 1, tasks: [...tasks, task('G')] });
  }
  const lost = row();
  assert.equal(lost.some(t => t.state === 'done' || t.state === 'ready' || t.accepted), false);
  assert.equal(lost[4].state, 'waiting');
  await assert.rejects(append({ type: 'accept', task: 'D', criterion: 'saldo', proof: 'e'.repeat(64) }),
    { message: 'PRODUCTION_INVALID' });
  const generation = f.run.read().version;
  confirmed(await f.publish(p), generation);
  const ticket = id => [...p.tickets.values()].find(t => t.title.endsWith('Etapa ' + id));
  const held = ticket('D').detail;
  if (change === 'invalidação') {
    await append({ type: 'start', task: 'A', key: 'retomar' });
    await append({ type: 'accept', task: 'A', proof: 'b'.repeat(64) });
    // Uma versão anterior podia registrar novo início após a recomposição de A.
    const { value: { production }, version } = f.run.read();
    production.events.push({ type: 'start', task: 'D', key: 'reinicio', revision, generation: version + 1 });
    assert.equal(productionView(production, version + 1).tasks.get('D').state, 'running');
  }
  await f.record('closure', 'coordinator', 'passed');
  const closed = readMonitorRun(root, runId);
  const result = await f.publish(p);
  const next = structuredClone(plan);
  next.runId = 'sucessora';
  next.slices[1].dependsOn = [next.slices[0].id];
  next.replaces = { runId, generation: closed.snapshot.version, reference: monitorReference(root, runId, closed),
    authorization: 'b'.repeat(64), reason: 'Reordenar frentes' };
  const opened = cli('begin', root, next.runId, put(planFile, next));
  const states = tasks => tasks.slice(1, 4).map(t => t.state);
  const pendingStates = ['blocked', 'reserved', 'running'];
  assert.deepEqual({
    lost: states(lost), closed: states(row()), tickets: ['B', 'C', 'D'].map(id => ticket(id).status),
    main: p.tickets.get('T01').status, finished: !!p.outcome, replacement: opened.code,
  }, {
    lost: pendingStates, closed: pendingStates, tickets: ['Blocked', 'Not started', 'Working'],
    main: 'Blocked', finished: false, replacement: 1,
  });
  assert.deepEqual(result, { status: 'pending', generation, reason: 'PROGRESS_BLOCKED' });
  assert.match(ticket('B').detail, /prova recusada/i);
  assert.match(ticket('C').detail, /reservada/i);
  assert.match(held, /em execução/i);
  assert.match(held, /aguarda A/i);
});

test('C20 · revisão de escopo preserva o trabalho pelo ID até a resolução', async t => {
  const { appendProduction, productionView } = await import('../core/production.mjs');
  const f = fixture(t);
  f.begin();
  const append = event => appendProduction(f.root, f.runId, event);
  const plan = (revision, tasks) => ({ type: 'plan', status: 'confirmed', revision,
    previous: revision === 1 ? null : revision - 1, tasks, authorization: 'b'.repeat(64), reason: privateText });
  const a = { id: 'A', title: 'Etapa A', phase: 'implementation', role: 'developer', dependsOn: [], criteria: [] };
  const b = { ...a, id: 'B', title: 'Etapa B' };
  await append(plan(1, [a, b]));
  await append({ revision: 1, type: 'start', task: 'B' });
  await append(plan(2, [a, { ...b, title: 'Conferir extrato' }]));
  const { production, generation } = f.state();
  const held = productionView(production, generation).tasks.get('B');
  const remove = plan(3, [a]);
  // A regra de publicação nova não pode tornar um histórico antigo ilegível.
  const history = [...production.events, { ...remove, generation: generation + 1 }];
  assert.equal(productionView({ ...production, events: history }, generation + 1).plan.revision, 3);
  const result = await append(remove).catch(error => error.message);
  assert.deepEqual([held.state, held.spec.title, result, f.state().generation],
    ['running', 'Conferir extrato', 'PRODUCTION_INVALID', generation]);
  await append({ revision: 2, type: 'accept', task: 'B', proof: 'c'.repeat(64) });
  assert.deepEqual(await append(remove), { generation: generation + 2 });
});

test('P06 · encerramento administrativo sem resolução de falha preserva o impedimento', async t => {
  const f = project(t);
  const p = dashboard(f.origin.cwd, false);
  await f.record('validation', 'validator', 'failed');
  confirmed(await f.publish(p), 2);
  await f.record('closure', 'coordinator', 'passed');
  pending(await f.publish(p), 2);
  assert.ok([...p.tickets.values()].some(ticket => ticket.status === 'Blocked'));
  assert.ok(!p.writes().some(args => args[0] === 'finish'));
});

test('P06 · encerramento administrativo com espera externa mantém a coordenação bloqueada', async t => {
  const f = project(t);
  const p = dashboard(f.origin.cwd, false);
  await f.record('validation', 'validator', 'waiting');
  confirmed(await f.publish(p), 2);
  await f.record('closure', 'coordinator', 'passed');
  const result = await f.publish(p);
  const main = p.tickets.get('T01');
  assert.deepEqual([main.status, p.writes().some(args => args[0] === 'finish')], ['Blocked', false]);
  assert.match(main.detail, /administrativo.*validação/i);
  assert.deepEqual(result, { status: 'pending', generation: 2, reason: 'PROGRESS_BLOCKED' });
});

test('P02 · aprovação de outra etapa mantém a atividade atual e o impedimento no ticket próprio', async t => {
  const f = project(t);
  const p = dashboard(f.origin.cwd, false);
  await f.record('validation', 'validator', 'failed');
  confirmed(await f.publish(p), 2);
  await f.record('implementation', 'developer', 'passed');
  confirmed(await f.publish(p), 3);
  const main = p.tickets.get('T01');
  assert.equal(main.status, 'Blocked');
  assert.match(main.detail, /implementação.*aprovada/i);
  assert.match(main.detail, /validação/i);
  await f.record('review', 'reviewer', 'waiting');
  await f.record('validation', 'validator', 'passed');
  confirmed(await f.publish(p), 5);
  assert.equal(main.status, 'Blocked');
  assert.match(main.detail, /revisão/i);
  await f.record('review', 'reviewer', 'running');
  confirmed(await f.publish(p), 6);
  assert.equal(main.status, 'Working');
  assert.doesNotMatch(main.detail, /impedimento|validação/i);
  await f.record('closure', 'coordinator', 'passed');
  confirmed(await f.publish(p), 7);
  assert.equal(main.status, 'Done');
  assert.match(p.outcome, /administrativo/i);
});

for (const action of ['answer', 'accept']) test('P02 P04 · conflito prevalece sobre ' + action + ' até reconciliação', async t => {
  const f = fixture(t);
  if (action === 'answer') f.plan.demand.questions = [privateText];
  f.begin();
  if (action === 'accept') {
    const { assertion, propose } = await import('./v011-integration.test.mjs');
    f.wave('next');
    const [red] = f.state().jobs;
    propose(f, red, assertion(f, red.sliceId));
    f.wave('resume');
  }
  const cut = openRun(f.root, f.runId).read();
  assert.equal(view(cut).nextAction, action);
  const p = dashboard(f.root, false);
  const origin = { hostId: 'local-a', sessionId: 'coordenador', cwd: f.root,
    workspaceId: 'ws-a', workspaces: [{ workspaceId: 'ws-a', cwd: f.root }] };
  async function publish(reason) {
    const block = reason && { version: cut.version, integrity: cut.value.integrity, reason };
    confirmed(await sync(f.root, f.runId, { context: async () => origin, transport: p.send, block }), cut.version);
    return { ...p.tickets.get('T01') };
  }
  const normal = await publish();
  const conflict = await publish('conflict');
  const repeated = await publish();
  const resolved = await publish('clear');
  for (const ticket of [normal, resolved]) {
    assert.equal(ticket.status, 'Working');
    assert.match(ticket.detail, new RegExp('\\?.*' + action));
    assert.doesNotMatch(ticket.detail, /conflito/i);
  }
  for (const ticket of [conflict, repeated]) {
    assert.equal(ticket.status, 'Blocked');
    assert.match(ticket.detail, /conflito.*coordenação.*reconcilia.*resume/i);
    assert.doesNotMatch(ticket.detail, /answer|accept/i);
  }
});

test('P02 · o ticket da coordenação segue o veto de limite e volta ao trabalho na retomada', async t => {
  const f = fixture(t);
  f.begin();
  const p = dashboard(f.root, false);
  const origin = { hostId: 'local-a', sessionId: 'coordenador', cwd: f.root,
    workspaceId: 'ws-a', workspaces: [{ workspaceId: 'ws-a', cwd: f.root }] };
  const publish = () => sync(f.root, f.runId, { context: async () => origin, transport: p.send });
  confirmed(await publish(), 1);
  put(f.configFile, { ...f.config, restrictions: { ...f.config.restrictions, limit: 18 } });
  f.wave('next', 'ROUTING_LIVE_VETO');
  confirmed(await publish(), f.state().generation);
  const ticket = p.tickets.get('T01');
  assert.equal(ticket.status, 'Blocked');
  assert.match(ticket.detail, /limite/i);
  assert.doesNotMatch(ticket.detail, /wave next|avançar/i);
  put(f.configFile, f.config);
  f.wave('next');
  confirmed(await publish(), f.state().generation);
  assert.equal(ticket.status, 'Working');
  assert.equal(p.history.filter(x => /limite/i.test(x)).length, 1);
});

const manualTask = (id, dependsOn = []) => ({ id, title: 'Etapa ' + id, dependsOn,
  phase: 'implementation', role: 'developer', criteria: [] });

async function manualPanel(t, tasks, shared = false) {
  const { appendProduction } = await import('../core/production.mjs');
  const f = project(t);
  const { root, runId } = f.binding;
  const p = dashboard(f.origin.cwd, shared);
  const plan = { type: 'plan', previous: null, status: 'confirmed', tasks,
    authorization: 'a'.repeat(64), reason: privateText };
  const append = event => appendProduction(root, runId, { revision: 1, ...event });
  await append(plan);
  return { p, append, plan, record: f.record,
    publish: () => f.publish(p, shared ? { binding: f.binding } : {}),
    summary: () => projectProduction(readMonitorRun(root, runId), { alias: 'D1' }).summary };
}

for (const [change, revalidate] of [
  ['mesma ordem', false], ['mesma ordem', true], ['reordenação', false], ['reordenação', true],
  ['novo título', true], ['remoção em painel compartilhado', false],
]) test('R10 P02 · crédito só da revisão vigente após ' + change + (revalidate ? ' com prova' : ' sem prova'), async t => {
  const a = manualTask('A'), b = manualTask('B', ['A']);
  const shared = change.startsWith('remoção');
  const { p, append, plan, publish } = await manualPanel(t, [a, b], shared);
  if (shared) p.tickets.set('T01', { title: foreign, status: 'Done' });
  const previous = shared ? 'T03' : 'T02';
  const main = shared ? 'T02' : 'T01';
  const proof = 'c'.repeat(64);
  await append({ type: 'start', task: 'A' });
  await append({ type: 'accept', task: 'A', proof });
  confirmed(await publish(), 4);
  assert.equal(p.tickets.get(previous).status, 'Done');
  const tasks = shared ? [manualTask('B')] : change === 'reordenação' ? [b, a] :
    change === 'novo título' ? [{ ...a, title: 'Etapa revista' }, b] : [a, b];
  await append({ ...plan, previous: 1, revision: 2, tasks,
    revalidated: revalidate ? [{ task: 'A', proof }] : [] });
  confirmed(await publish(), 5);
  const own = [...p.tickets.values()].filter(row => row.title !== foreign);
  assert.ok(p.tickets.get(main).detail.includes(Number(revalidate) + '/' + tasks.length + ' concluídas'));
  assert.equal(own.filter(row => row.status === 'Done').length, Number(revalidate));
  assert.equal(own.filter(row => row.status !== 'Skipped').length, 1 + tasks.length);
  if (change !== 'mesma ordem') assert.equal(p.tickets.get(previous).status, 'Skipped');
  if (shared) {
    assert.deepEqual(p.tickets.get('T01'), { title: foreign, status: 'Done' });
    assert.equal(p.writes().some(args => args[2] === 'T01'), false);
  }
  const writes = p.writes().length;
  confirmed(await publish(), 5);
  assert.equal(p.writes().length, writes);
  assert.equal(p.history.filter(x => x.includes('aceite confirmado')).length, 1);
});

test('R10 P04 · a retirada do crédito precisa de releitura antes de confirmar a revisão', async t => {
  const { p, append, plan, publish } = await manualPanel(t, [manualTask('A')]);
  await append({ type: 'start', task: 'A' });
  await append({ type: 'accept', task: 'A', proof: 'c'.repeat(64) });
  confirmed(await publish(), 4);
  await append({ ...plan, previous: 1, revision: 2, tasks: [manualTask('B')] });
  p.lose = 'ticket';
  assert.deepEqual(await publish(), { status: 'unavailable', generation: 4, reason: 'PROGRESS_UNAVAILABLE' });
  p.offline = false;
  confirmed(await publish(), 5);
  assert.equal(p.tickets.get('T02').status, 'Skipped');
  assert.equal(p.writes().filter(args => args[2] === 'T02' && args.includes('skipped')).length, 1);
  assert.equal(p.history.filter(x => x.includes('aceite confirmado')).length, 1);
});

function requirementNotice(detail, impact) {
  assert.match(detail, /responsável.*responder.*requisito/i);
  assert.match(detail, new RegExp(impact + ' sucessora', 'i'));
  assert.ok(detail.length <= 200);
}

test('R10 P02 · a decisão de requisito identifica quem responde, quem executa e a consequência', async t => {
  const { p, append, publish, summary } = await manualPanel(t, [manualTask('A'), manualTask('B', ['A'])]);
  await append({ type: 'block', task: 'A', reason: 'requirement' });
  confirmed(await publish(), 3);
  const { group, next, impact } = summary();
  assert.deepEqual([group, next.verb, next.role, impact], ['decision', 'answer', 'owner', 1]);
  const main = p.tickets.get('T01'), task = p.tickets.get('T02');
  assert.equal(task.status, 'Blocked');
  assert.match(task.detail, /desenvolvedor/i);
  requirementNotice(main.detail, impact);
  requirementNotice(task.detail, impact);
  assert.match(p.tickets.get('T03').detail, /aguarda A/);
  assert.doesNotMatch(p.show(), /reservado-816/);
});

test('R10 P02 · decisões simultâneas persistem por tarefa até a resolução e excluem junções pendentes', async t => {
  const { p, append, publish, record, summary } = await manualPanel(t, [
    manualTask('A'), manualTask('B'), manualTask('C', ['A']), manualTask('D', ['A', 'B']),
  ]);
  await append({ type: 'block', task: 'B', reason: 'requirement' });
  await append({ type: 'block', task: 'A', reason: 'requirement' });
  await record('implementation', 'developer', 'passed');
  confirmed(await publish(), 5);
  const main = p.tickets.get('T01'), a = p.tickets.get('T02'), b = p.tickets.get('T03');
  assert.equal(summary().impact, 1);
  requirementNotice(main.detail, 1);
  assert.match(main.detail, /\bA\b/);
  requirementNotice(a.detail, 1);
  requirementNotice(b.detail, 0);
  await append({ type: 'start', task: 'A' });
  confirmed(await publish(), 6);
  assert.equal(summary().impact, 0);
  requirementNotice(main.detail, 0);
  assert.match(main.detail, /\bB\b/);
  assert.doesNotMatch(a.detail, /responder/i);
  await append({ type: 'accept', task: 'A', proof: 'c'.repeat(64) });
  confirmed(await publish(), 7);
  assert.equal(summary().impact, 1);
  requirementNotice(main.detail, 1);
  requirementNotice(b.detail, 1);
  await append({ type: 'ready', task: 'B' });
  confirmed(await publish(), 8);
  assert.doesNotMatch(main.detail + b.detail, /responder/i);
  assert.equal(p.history.filter(x => x.includes('decisão de requisito')).length, 2);
});

test('P02 · responsável pelo bloqueio não é o executor nem a última frente que avançou', async t => {
  const { p, append, publish, summary } = await manualPanel(t, [
    { ...manualTask('A'), role: 'reviewer' }, manualTask('B'), manualTask('C', ['A']),
  ]);
  await append({ type: 'block', task: 'A', reason: 'proof' });
  await append({ type: 'start', task: 'B' });
  confirmed(await publish(), 4);
  const { next, impact } = summary();
  assert.deepEqual([next.verb, next.role, impact], ['blocked', 'coordinator', 1]);
  const main = p.tickets.get('T01'), task = p.tickets.get('T02');
  assert.match(task.detail, /revisor/i);
  for (const ticket of [task, main]) {
    assert.match(ticket.detail, /coordenação.*resolver.*A.*prova recusada.*1 sucessora/i);
    assert.ok(ticket.detail.length <= 200);
  }
  await append({ type: 'block', task: 'B', reason: 'requirement' });
  confirmed(await publish(), 5);
  requirementNotice(main.detail, 0);
  assert.match(task.detail, /coordenação.*resolver/i);
  await append({ type: 'ready', task: 'B' });
  await append({ type: 'start', task: 'A' });
  confirmed(await publish(), 7);
  assert.doesNotMatch(main.detail + task.detail, /resolver|responder/i);
});

test('P02 · recuperação distingue os aceites de critérios do único aceite da tarefa', async t => {
  const task = { ...manualTask('A'), criteria: ['restrito-K', 'restrito-L'] };
  const { p, append, publish } = await manualPanel(t, [task]);
  await append({ type: 'start', task: 'A' });
  await append({ type: 'accept', task: 'A', criterion: task.criteria[0], proof: 'c'.repeat(64) });
  await append({ type: 'accept', task: 'A', criterion: task.criteria[1], proof: 'd'.repeat(64) });
  confirmed(await publish(), 5);
  const main = p.tickets.get('T01'), unit = p.tickets.get('T02');
  assert.equal(unit.status, 'Working');
  assert.match(unit.detail, /2\/2 critérios/);
  assert.match(main.detail, /0\/1/);
  const partial = main.detail;
  await append({ type: 'accept', task: 'A', proof: 'e'.repeat(64) });
  confirmed(await publish(), 6);
  confirmed(await publish(), 6);
  assert.equal(unit.status, 'Done');
  assert.match(main.detail, /1\/1/);
  const accepts = p.history.filter(x => /aceit/i.test(x));
  assert.equal(accepts.length, 3);
  for (const text of [...accepts.slice(0, 2), partial]) {
    assert.match(text, /A · .*critério/i);
    assert.doesNotMatch(text, /aceite confirmado|tarefa concluída/i);
  }
  for (const text of [accepts[2], main.detail]) assert.match(text, /A · aceite confirmado.*tarefa/i);
  assert.match(p.show(), /Plano de produção · 1 tarefa\b/);
  assert.doesNotMatch(p.show(), /restrito-|[cde]{64}|1 tarefas/);
});

test('P02 · impedimentos simultâneos seguem o plano e o encerramento retira as orientações', async t => {
  const { p, append, publish, summary, record } = await manualPanel(t, [
    { ...manualTask('A'), role: 'validator' }, manualTask('B'), manualTask('C', ['A', 'B']),
  ]);
  await append({ type: 'block', task: 'B', reason: 'review' });
  await append({ type: 'block', task: 'A', reason: 'uncertain' });
  await record('validation', 'validator', 'waiting');
  confirmed(await publish(), 5);
  const main = p.tickets.get('T01'), a = p.tickets.get('T02'), b = p.tickets.get('T03');
  assert.equal(summary().next.role, 'coordinator');
  assert.match(a.detail, /validador.*coordenação.*resolver.*A.*confirmação pendente.*0 sucessoras/i);
  assert.match(main.detail, /coordenação.*resolver.*A.*confirmação pendente.*0 sucessoras.*Validação/i);
  assert.match(b.detail, /coordenação.*resolver.*B.*parecer pendente.*0 sucessoras/i);
  await append({ type: 'ready', task: 'A' });
  confirmed(await publish(), 6);
  assert.match(main.detail, /coordenação.*resolver.*B.*parecer pendente/i);
  assert.doesNotMatch(a.detail, /resolver|responder/i);
  await record('closure', 'coordinator', 'passed');
  assert.equal((await publish()).reason, 'PROGRESS_BLOCKED');
  assert.deepEqual([main.status, a.status, b.status], ['Blocked', 'Skipped', 'Blocked']);
  assert.match(b.detail, /parecer pendente/i);
  assert.doesNotMatch(main.detail + b.detail, /resolver|responder/i);
  assert.ok([...p.writes()].filter(args => args.includes('--detail'))
    .every(args => args[args.indexOf('--detail') + 1].length <= 200));
});

for (const title of ['Aguardar...', 'Aguardar…']) {
  test('P04 P06 · reticências literais no ticket de ' + title, async t => {
    const { p, append, publish } = await manualPanel(t, [{ ...manualTask('A'), title }]);
    confirmed(await publish(), 2);
    const original = p.tickets.get('T02').title;
    assert.ok(original.includes(title));
    await append({ type: 'start', task: 'A' });
    confirmed(await publish(), 3);
    assert.equal(p.tickets.get('T02').status, 'Working');
    assert.equal(p.tickets.get('T02').title, original);
    const before = p.writes().length;
    confirmed(await publish(), 3);
    assert.equal(p.writes().length, before);
    assert.equal(p.tickets.size, 2);
  });
}

test('P04 P06 · texto de tarefa não bloqueia o encerramento do Progress', async t => {
  const { p, append, publish, record } = await manualPanel(t, [
    { ...manualTask('A'), title: 'Investigate 2 stuck jobs' },
  ]);
  await append({ type: 'start', task: 'A' });
  await append({ type: 'accept', task: 'A', proof: 'c'.repeat(64) });
  confirmed(await publish(), 4);
  await record('closure', 'coordinator', 'passed');
  confirmed(await publish(), 5);
  confirmed(await publish(), 5);
  assert.match(p.tickets.get('T02').title, /Investigate 2 stuck jobs/);
  assert.equal(p.writes().filter(args => args[0] === 'finish').length, 1);
});

test('P04 P06 · bloqueio do painel distingue contador e seção de texto livre', async () => {
  const { readProgressPanel } = await import('../adapters/progress.mjs');
  const blocked = (count, extra) => readProgressPanel([
    'Worktree: exemplo', 'Fábrica', '0 of 1 ticket done' + count, ...extra, 'Tickets', '  T01  Working  Unidade',
  ].join('\n'), 'exemplo').blocked;
  assert.equal(blocked(', 1 stuck', []), true);
  assert.equal(blocked('', ['Stuck', '  Unidade (blocked), since just now']), true);
  assert.equal(blocked('', ['Now: resolver 1 stuck ticket']), false);
});
