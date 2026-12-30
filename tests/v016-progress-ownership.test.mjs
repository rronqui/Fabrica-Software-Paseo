import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, lstatSync, mkdirSync, readFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { test as nodeTest } from 'node:test';
import { fileURLToPath } from 'node:url';
import { syncProgress } from '../core/progress-sync.mjs';
import { track } from '../core/registration.mjs';
import { readStampedRun } from '../core/store.mjs';
import { fixture, put } from './v011-config.test.mjs';

const title = 'Coordenação compartilhada';
const marker = 'a'.repeat(32);
const other = 'b'.repeat(32);
const identity = path => {
  const { dev, ino } = lstatSync(path, { bigint: true });
  return [String(dev), String(ino)];
};

// Cada publicação tem memória nova. Só persistem os arquivos reais dos
// projetos de ensaio e o que um usuário poderia reler no painel simulado.
const child = process.argv[2] === '--publish-once';
const test = child ? () => {} : nodeTest;
if (child) {
  const { root, runId, origin, panel, binding } = JSON.parse(readFileSync(0, 'utf8'));
  const { tickets, events } = panel;
  const writes = [], destinations = [];
  async function transport(file, args, { cwd }) {
    destinations.push(cwd);
    const [command, verb, value] = args;
    if (command === 'show') {
      const rows = ['Worktree: ' + cwd, title];
      for (const [key, item] of Object.entries(tickets)) {
        rows.push('  ' + key + '  ' + item.status + '  1m  ' + item.title);
        if (item.detail) rows.push('      Progress: ' + item.detail + ', reported just now');
      }
      return { stdout: [...rows, ...events].join('\n') };
    }
    writes.push(args);
    const flag = name => args.includes(name) ? args[args.indexOf(name) + 1] : undefined;
    const status = { working: 'Working', done: 'Done', not_started: 'Not started',
      skipped: 'Skipped', blocked: 'Blocked' }[flag('--status')];
    if (command === 'ticket' && verb === 'add') {
      const id = 'T' + String(Object.keys(tickets).length + 1).padStart(2, '0');
      tickets[id] = { title: value, status: status ?? 'Not started' };
      return { stdout: id };
    }
    if (command === 'ticket' && verb === 'update') {
      if (status) tickets[value].status = status;
      if (flag('--detail')) tickets[value].detail = flag('--detail');
      return { stdout: '' };
    }
    if (command === 'activity' && verb === 'add') {
      const id = 'A' + (events.length + 1);
      events.push(id + '  ' + args.slice(2).join(' '));
      return { stdout: id };
    }
    throw Error('Comando inesperado no painel compartilhado');
  }
  // Uma leitura nova não herda o cache de identidades do processo que abriu a demanda.
  const { cut, stamp } = readStampedRun(root, runId);
  const result = await syncProgress(root, runId, { binding, context: async () => origin, transport });
  console.log(JSON.stringify({ panel, result, writes, destinations,
    physical: stamp.identity, edition: cut.edition, integrity: cut.snapshot.value.integrity }));
}

function scenario(t) {
  const base = fixture(t, 2);
  const cwd = join(base.dir, 'origem');
  mkdirSync(cwd);
  const origin = { cwd, hostId: 'local', sessionId: 'coordenador', workspaceId: 'painel',
    workspaces: [{ workspaceId: 'painel', cwd }] };
  const panel = { tickets: {
    T01: { title: 'Fábrica [' + marker + ']', status: 'Working' },
    T02: { title: 'Fábrica [' + other + ']', status: 'Working' },
  }, events: [] };

  function demand(runId, f = base) {
    const { root } = f;
    origin.workspaces.push({ workspaceId: runId, cwd: root });
    put(f.configFile, { ...f.config, autonomy: 'manual' });
    const start = f.cli('begin', root, runId, put(f.planFile, { ...f.plan, runId }));
    assert.equal(start.code, 0, start.stderr);
    const read = () => readStampedRun(root, runId);
    const binding = { version: 2, root, rootId: identity(root), runId, title, marker, ticket: 'T01',
      panelRoot: cwd, panelRootId: identity(cwd), edition: read().cut.edition };
    async function record(stage, role, status) {
      const generation = read().stamp.generation + 1;
      const result = await track(root, runId, ['passo-' + generation, stage, role, status],
        async () => ({ workspaceId: runId, monitor: false }));
      assert.equal(result.generation, generation, result.error);
    }
    function publish(binding) {
      const out = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--publish-once'], {
        cwd: root, env: base.env, encoding: 'utf8', windowsHide: true, timeout: 12000,
        input: JSON.stringify({ root, runId, origin, panel, binding }),
      });
      assert.ifError(out.error);
      assert.equal(out.status, 0, out.stderr);
      const reply = JSON.parse(out.stdout);
      assert.ok(reply.destinations.every(path => path === cwd), 'publicação fora da origem');
      Object.assign(panel, reply.panel);
      return reply;
    }
    return { binding, record, publish, read, dir: join(root, '.factory/runs', runId) };
  }
  return { demand, panel, dir: base.dir };
}

function confirmed(reply, generation) {
  assert.deepEqual(reply.result, { status: 'confirmed', generation });
  assert.ok(reply.destinations.length, 'faltou reler o painel');
}

function refused(reply) {
  assert.deepEqual(reply.writes, [], 'o vínculo recusado não permite nenhuma escrita');
  assert.ok(['pending', 'unavailable'].includes(reply.result.status));
  assert.ok(reply.result.reason?.trim());
}

test('G03 G07 P03 · outra demanda não pode tomar a reserva nem concluir o ticket após reinício', async t => {
  const { demand, panel } = scenario(t);
  const owner = demand('primeira');
  const second = demand('segunda', fixture(t, 2));
  assert.notEqual(owner.binding.edition, second.binding.edition);
  await owner.record('implementation', 'developer', 'running');
  confirmed(owner.publish(owner.binding), 2);
  assert.match(panel.tickets.T01.detail, /implementação/i);
  const before = structuredClone(panel);

  await second.record('review', 'reviewer', 'waiting');
  const update = second.publish(second.binding);
  await second.record('closure', 'coordinator', 'passed');
  const close = second.publish(second.binding);
  assert.deepEqual([update, close].map(({ result, writes }) => ({
    status: result.status, writes: writes.length,
    closed: writes.some(args => args.includes('T01') && args.includes('done')),
  })), [
    { status: 'pending', writes: 0, closed: false },
    { status: 'pending', writes: 0, closed: false },
  ]);
  refused(update);
  refused(close);
  assert.deepEqual(panel, before);
  const again = owner.publish();
  confirmed(again, 2);
  assert.deepEqual(again.writes, []);
});

test('G07 P03 · duas reservas distintas no mesmo painel preservam o outro titular', async t => {
  const { demand, panel } = scenario(t);
  const first = demand('primeira');
  const second = demand('segunda', fixture(t, 2));
  confirmed(first.publish(first.binding), 1);
  const before = structuredClone(panel.tickets.T01);
  const binding = { ...second.binding, ticket: 'T02', marker: other };
  confirmed(second.publish(binding), 1);
  await second.record('closure', 'coordinator', 'passed');
  const close = second.publish();
  confirmed(close, 2);
  assert.equal(panel.tickets.T02.status, 'Done');
  assert.deepEqual(panel.tickets.T01, before);
  assert.ok(!close.writes.some(args => args.includes('T01') || args[0] === 'finish'));
});

for (const copyRun of [false, true]) {
  test('G03 P03 · cópia idêntica ' + (copyRun ? 'da demanda com journal' : 'da abertura com journal preservado') +
    ' não herda a reserva', async t => {
    const { demand, panel, dir } = scenario(t);
    const run = demand('original');
    confirmed(run.publish(run.binding), 1);
    await run.record('review', 'reviewer', 'waiting');
    const before = structuredClone(panel);
    const { stamp, cut } = run.read();
    const journal = join(run.dir, 'progress.json');
    const saved = readFileSync(journal);
    const original = join(dir, 'original');
    const source = copyRun ? run.dir : join(run.dir, 'checkpoints/1/checkpoint.json');
    renameSync(source, original);
    cpSync(original, source, { recursive: true });
    assert.deepEqual(readFileSync(journal), saved);
    const attempt = run.publish(copyRun ? run.binding : undefined);
    assert.notEqual(attempt.physical, stamp.identity);
    assert.equal(attempt.edition, cut.edition);
    assert.equal(attempt.integrity, cut.snapshot.value.integrity);
    refused(attempt);
    assert.equal(attempt.result.status, 'pending');
    assert.deepEqual(panel, before);
    refused(run.publish());
  });
}

test('G03 P03 · open confirmado na abertura acompanha a mesma edição e repetir não duplica efeitos', async t => {
  const { demand, panel } = scenario(t);
  const run = demand('abertura');
  const open = { ...run.binding, edition: 'open' };
  confirmed(run.publish(open), 1);
  await run.record('review', 'reviewer', 'waiting');
  refused(run.publish({ ...open, ticket: 'T02', marker: other }));
  confirmed(run.publish(open), 2);
  assert.match(panel.tickets.T01.detail, /revisão/i);
  const retry = run.publish(open);
  confirmed(retry, 2);
  assert.deepEqual(retry.writes, []);
  assert.equal(run.read().stamp.generation, 2);
});

test('P03 · open tardio sem confirmação inicial exige a edição explícita', async t => {
  const { demand } = scenario(t);
  const run = demand('tardia');
  await run.record('review', 'reviewer', 'waiting');
  refused(run.publish({ ...run.binding, edition: 'open' }));
  confirmed(run.publish(run.binding), 2);
});
