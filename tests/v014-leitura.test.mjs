import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';
import { test } from 'node:test';
import { isDeepStrictEqual as same } from 'node:util';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const checkpoints = f => join(f.runDir, 'checkpoints');
const file = (f, n) => join(checkpoints(f), String(n), 'checkpoint.json');

// O inventário do produto exclui a área operacional. Conferir também diretórios,
// identidades, escritas de bytes idênticos e links, sem seguir os atalhos.
function inventory(root) {
  const rows = [];
  function visit(path) {
    const stat = fs.lstatSync(path, { bigint: true });
    const content = stat.isSymbolicLink() ? fs.readlinkSync(path) :
      stat.isFile() ? sha(fs.readFileSync(path)) : null;
    rows.push([path.slice(root.length), stat.dev, stat.ino, stat.mode, stat.mtimeNs, stat.ctimeNs, content]);
    if (stat.isDirectory() && !stat.isSymbolicLink()) {
      for (const name of fs.readdirSync(path).sort()) visit(join(path, name));
    }
  }
  visit(root);
  return rows;
}

function unchanged(root, read) {
  const before = inventory(root);
  const result = read();
  assert.ok(same(inventory(root), before), 'a consulta alterou a árvore observada');
  return result;
}

// Somente a abertura do arquivo é interceptada, no processo deste teste.
// A leitura, a publicação concorrente e todas as validações são reais.
function onOpen(intercept, read) {
  const original = fs.openSync;
  try {
    fs.openSync = function (path, ...args) {
      intercept(path);
      return original.call(this, path, ...args);
    };
    syncBuiltinESMExports();
    return read();
  } finally {
    fs.openSync = original;
    syncBuiltinESMExports();
  }
}

test('Lista e lê somente cortes íntegros autorizados sem criar arquivos e isola legado e corrupção', async t => {
  const url = new URL('../core/monitor-reader.mjs', import.meta.url);
  if (!fs.existsSync(url)) assert.fail('Falta core/monitor-reader.mjs');
  const store = new URL('../core/store.mjs', import.meta.url);
  if (!fs.existsSync(store)) assert.fail('Falta core/store.mjs');
  const { listMonitorRuns, readMonitorRun, confirmMonitorRun } = await import(url.href);
  const { listRunIds, readRunFrames, monitorStamp, openRun } = await import(store.href);
  for (const fn of [listRunIds, readRunFrames, monitorStamp, listMonitorRuns, readMonitorRun, confirmMonitorRun])
    assert.equal(typeof fn, 'function');

  const { progressEdition } = await import('../core/progress-projection.mjs');
  const { digest } = await import('../core/factory-config.mjs');
  const { fixture } = await import('./v011-config.test.mjs');
  const { sharedGreen, propose, green, reviewAndValidate } = await import('./v011-integration.test.mjs');
  const p = fixture(t);
  const { root, runId } = p;
  const runs = join(root, '.factory', 'runs');
  const empty = join(p.dir, 'vazio');
  fs.mkdirSync(empty);

  for (const target of [empty, root]) unchanged(target, () => {
    assert.deepEqual(listRunIds(target), []);
    assert.deepEqual(listMonitorRuns(target), []);
    assert.equal(monitorStamp(target, runId), null);
    assert.throws(() => readMonitorRun(target, runId), { code: 'MISSING' });
    assert.equal(fs.existsSync(join(target, '.factory')), false);
  });

  // P. Nenhum estágio, diretório sem publicação ou descendente indireto é uma demanda.
  p.begin();
  const run = openRun(root, runId);
  const opening = run.read();
  const expected = [opening, run.save(opening.value, 1)];
  const onlyPending = join(runs, 'rascunho', 'checkpoints', '.pending-abc123');
  fs.mkdirSync(onlyPending, { recursive: true });
  fs.writeFileSync(join(onlyPending, 'checkpoint.json'), '{');
  fs.mkdirSync(join(checkpoints(p), '.pending-ABC456'));
  fs.mkdirSync(join(runs, 'grupo', 'oculta', 'checkpoints', '1'), { recursive: true });
  fs.copyFileSync(file(p, 1), join(runs, 'grupo', 'oculta', 'checkpoints', '1', 'checkpoint.json'));

  function full(f, frames) {
    const source = openRun(f.root, f.runId);
    const snapshot = source.read();
    const edition = progressEdition(source, snapshot);
    const transitions = source.transitions(snapshot);
    assert.equal(frames.length, snapshot.version);
    assert.ok(same(frames.at(-1), snapshot));
    assert.ok(same(transitions, frames.map(row => row.value.transition)));
    assert.ok(same(readRunFrames(f.root, f.runId), frames), 'prefixo incompleto ou divergente no store');
    const cut = readMonitorRun(f.root, f.runId);
    assert.ok(same(cut, { snapshot, edition, frames, transitions, coverage: 'full' }), 'corte divergente do motor');
    assert.equal(confirmMonitorRun(f.root, f.runId, cut), true);
    return cut;
  }

  const good = { runId, status: 'ok' };
  const stamp = () => monitorStamp(root, runId);
  const first = unchanged(root, () => {
    assert.deepEqual(listRunIds(root), [runId]);
    assert.deepEqual(listMonitorRuns(root), [good]);
    assert.equal(monitorStamp(root, 'rascunho'), null);
    const s = stamp();
    assert.equal(s.directory, checkpoints(p));
    assert.equal(s.generation, 2);
    assert.equal(typeof s.identity, 'string');
    assert.equal(typeof s.tip, 'string');
    assert.ok(s.identity && s.tip);
    const cut = full(p, expected);
    assert.deepEqual(cut.frames.map(frame => frame.version), [1, 2]);
    assert.deepEqual(stamp(), s);
    for (const change of [
      c => { c.edition = digest('outra'); },
      c => { c.frames[0].value.alignment.goal = 'outra'; },
      c => { c.snapshot.value.alignment.goal = 'outra'; },
      c => { c.transitions[0].facts.length = 0; },
    ]) {
      const altered = structuredClone(cut);
      change(altered);
      assert.equal(confirmMonitorRun(root, runId, altered), false);
    }
    // Alterar valores devolvidos nunca deve contaminar os prefixos do cache.
    const detached = readRunFrames(root, runId);
    // Enquanto o corte está vivo, a confirmação reaproveita o ancestral
    // já decodificado apenas depois de comparar identidade e bytes.
    assert.equal(detached[0], cut.frames[0]);
    assert.ok(Object.isFrozen(detached[0]) && Object.isFrozen(detached[0].value.alignment));
    assert.ok(Object.isFrozen(detached[0].value.transition.facts));
    Reflect.set(detached[0].value.alignment, 'goal', 'mutação');
    Reflect.set(cut.transitions[0].facts[0], 'type', 'mutação');
    Reflect.set(cut.frames[0].value.alignment, 'goal', 'mutação');
    return { cut: full(p, expected), stamp: s };
  });

  // A regra 1 continua legível pelo motor e não fornece transições de replay.
  function seed(id, goal, rule) {
    const state = structuredClone(opening.value);
    delete state.transition;
    const policy = state.routing;
    delete policy.digest;
    policy.rule = rule;
    if (rule === 1) delete policy.autonomy;
    policy.plan.runId = state.runId = id;
    policy.plan.demand.goal = state.alignment.goal = goal;
    policy.digest = digest(policy);
    return state;
  }
  const oldId = 'Z-legado';
  const old = openRun(root, oldId);
  let last = old.save(seed(oldId, 'Anterior', 1), 0);
  while (last.version < 7) last = old.save(last.value, last.version);
  const legacy = { runId: oldId, status: 'legacy' };
  unchanged(root, () => {
    assert.deepEqual(listRunIds(root), [oldId, runId]);
    assert.deepEqual(listMonitorRuns(root), [legacy, good]);
    const snapshot = old.read();
    assert.equal(snapshot.version, 7);
    assert.equal(monitorStamp(root, oldId).generation, 7);
    assert.ok(same(readRunFrames(root, oldId), [snapshot]));
    const cut = readMonitorRun(root, oldId);
    assert.ok(same(cut, { snapshot, edition: null, frames: [snapshot], transitions: [], coverage: 'legacy' }));
    assert.equal(cut.frames.length, 1);
    assert.equal(cut.frames[0].version, 7);
    assert.equal(confirmMonitorRun(root, oldId, first.cut), false);
  });

  // H. O motor local conduz as duas revisões e a promoção com o adaptador
  // offline da suíte. Comparar cada quadro aos bytes publicados, inclusive no retorno.
  const h = fixture(t);
  assert.equal(h.runId, runId);
  const [job] = sharedGreen(h);
  propose(h, job, green);
  assert.equal(h.wave('resume').phase, 'review');
  reviewAndValidate(h, 2);
  assert.equal(h.wave('resume').nextAction, 'promote');
  const prior = unchanged(h.root, () => readMonitorRun(h.root, runId));
  const cold = await import('../core/store.mjs?catalogo');
  unchanged(h.root, () => {
    const batch = () => cold.readStampedRun(h.root, runId, () => true);
    for (let i = 1; i < prior.snapshot.version; i++) {
      assert.throws(batch, { code: 'YIELD' }, 'somente ancestrais inéditos consomem o orçamento');
    }
    assert.ok(same(batch().cut, prior), 'a retomada reconfere a cadeia e devolve o corte inteiro');
  });
  assert.equal(h.run('promote').code, 0);
  unchanged(h.root, () => {
    assert.equal(confirmMonitorRun(h.root, runId, prior), false);
    assert.equal(confirmMonitorRun(h.root, runId, first.cut), false);
    assert.deepEqual(listMonitorRuns(h.root), [good]);
    const count = openRun(h.root, runId).read().version;
    const frames = Array.from({ length: count }, (_, i) => {
      const { version, value } = JSON.parse(fs.readFileSync(file(h, i + 1), 'utf8'));
      assert.equal(version, i + 1);
      return { version, value };
    });
    const cut = full(h, frames);
    assert.equal(cut.edition, prior.edition);
    assert.notEqual(cut.edition, first.cut.edition);
    assert.equal(confirmMonitorRun(root, runId, cut), false);
    assert.ok(same(readMonitorRun(h.root, runId), cut));
  });

  // A raiz é fornecida pelo servidor. Recusar componentes não canônicos
  // e atalhos mesmo quando apontam para outra execução real com o mesmo ID.
  const shortcut = join(runs, 'atalho');
  fs.symlinkSync(h.runDir, shortcut, process.platform === 'win32' ? 'junction' : 'dir');
  const refused = error => ['MISSING', 'INVALID', 'DENIED', 'UNAVAILABLE', 'INCOMPATIBLE'].includes(error?.code);
  unchanged(root, () => {
    assert.ok(!listRunIds(root).includes('atalho'));
    assert.ok(!listMonitorRuns(root).some(row => row.runId === 'atalho' && ['ok', 'legacy'].includes(row.status)));
    for (const id of ['atalho', '../runs/' + runId, '..\\runs\\' + runId, runId.toUpperCase(), '.', 'CON']) {
      assert.throws(() => readMonitorRun(root, id), refused);
      assert.throws(() => readRunFrames(root, id));
      assert.equal(confirmMonitorRun(root, id, first.cut), false);
    }
  });
  fs.unlinkSync(shortcut);

  const alias = join(p.dir, 'segunda-entrada');
  fs.linkSync(file(p, 2), alias);
  unchanged(root, () => {
    assert.throws(() => readMonitorRun(root, runId), refused);
    assert.throws(() => readRunFrames(root, runId));
    assert.equal(confirmMonitorRun(root, runId, first.cut), false);
    assert.ok(same(readMonitorRun(root, oldId).snapshot, last));
  });
  fs.unlinkSync(alias);

  unchanged(root, () => onOpen(path => {
    if (path === file(p, 2)) throw Object.assign(Error('indisponível'), { code: 'EACCES' });
  }, () => {
    assert.throws(() => readMonitorRun(root, runId), e => ['DENIED', 'UNAVAILABLE'].includes(e?.code));
    assert.equal(confirmMonitorRun(root, runId, first.cut), false);
    assert.deepEqual(listMonitorRuns(root), [legacy, { runId, status: 'unavailable' }]);
  }));

  // C13. Avançar depois de escolhida a geração, antes de abrir seus bytes.
  // A guarda evita reentrada pelo próprio escritor.
  function advanceDuringRead(limit) {
    let publishing = false;
    return onOpen(path => {
      if (publishing || expected.length >= limit || path !== file(p, expected.length)) return;
      publishing = true;
      try {
        const tip = expected.at(-1);
        expected.push(run.save(tip.value, tip.version));
      } finally { publishing = false; }
    }, () => readMonitorRun(root, runId));
  }
  const advanced = advanceDuringRead(3);
  assert.equal(expected.length, 3);
  assert.ok(same(advanced, full(p, expected)));
  assert.equal(advanced.edition, first.cut.edition);
  assert.equal(confirmMonitorRun(root, runId, first.cut), false);
  assert.equal(stamp().generation, 3);
  assert.notEqual(stamp().tip, first.stamp.tip);
  assert.throws(() => advanceDuringRead(12), { code: 'UNSTABLE' });
  // Uma tentativa pode abrir a ponta para o sinal, o corte e a confirmação.
  assert.ok(expected.length > 3 && expected.length < 12, 'a leitura deve desistir durante a disputa');
  const previous = full(p, expected);
  const previousStamp = stamp();

  // Substituir a edição na mesma raiz, no mesmo ID e na mesma geração.
  fs.renameSync(p.runDir, join(p.dir, 'anterior'));
  const replacement = openRun(root, runId);
  const frames = [replacement.save(seed(runId, 'X'.repeat(240 * 1024), 2), 0)];
  function extend(count) {
    while (frames.length < count) {
      const tip = frames.at(-1);
      frames.push(replacement.save(tip.value, tip.version));
    }
  }
  extend(expected.length);
  unchanged(root, () => {
    const current = full(p, frames);
    assert.equal(current.snapshot.version, previous.snapshot.version);
    assert.notEqual(current.edition, previous.edition);
    assert.notEqual(stamp().identity, previousStamp.identity);
    assert.notEqual(stamp().tip, previousStamp.tip);
    assert.equal(confirmMonitorRun(root, runId, previous), false);
  });

  // Mais de 4 MiB até a penúltima geração. A releitura precisa
  // reconstruir até os quadros cujo cache reteve apenas o digest.
  extend(11);
  const prefixBytes = frames.slice(0, -1).reduce((n, row) => n + fs.statSync(file(p, row.version)).size, 0);
  assert.ok(prefixBytes > 4 * 1024 * 1024);
  const warm = unchanged(root, () => {
    const cut = full(p, frames);
    assert.ok(same(readMonitorRun(root, runId), cut));
    assert.deepEqual(listMonitorRuns(root), [legacy, good]);
    return cut;
  });

  // Romper somente o elo anterior à ponta. Recalcular os selos locais
  // preserva o formato e obriga a conferir o encadeamento também a frio.
  const broken = file(p, 10);
  const record = JSON.parse(fs.readFileSync(broken, 'utf8'));
  delete record.checksum;
  delete record.value.integrity;
  record.value.previous = frames[0].value.integrity;
  record.value.integrity = sha(JSON.stringify(record.value));
  record.checksum = sha(JSON.stringify(record));
  const tipHash = sha(fs.readFileSync(file(p, 11)));
  fs.writeFileSync(broken, JSON.stringify(record) + '\n');
  function rejectBroken() {
    unchanged(root, () => {
      assert.equal(sha(fs.readFileSync(file(p, 11))), tipHash);
      assert.throws(() => readMonitorRun(root, runId), { code: 'INVALID' });
      assert.throws(() => readRunFrames(root, runId));
      assert.equal(confirmMonitorRun(root, runId, warm), false);
      assert.deepEqual(listMonitorRuns(root), [legacy, { runId, status: 'invalid' }]);
      assert.ok(same(readMonitorRun(root, oldId).snapshot, last));
    });
  }
  rejectBroken();
  const stale = join(p.dir, 'quente');
  fs.renameSync(checkpoints(p), stale);
  fs.cpSync(stale, checkpoints(p), { recursive: true });
  rejectBroken();

  // Mesmo caminho e checkpoints, nova raiz física. Recusar o corte anterior
  // sem rebaixar a leitura full para legado.
  const intact = readMonitorRun(h.root, runId);
  const moved = join(h.dir, 'raiz-antiga');
  fs.renameSync(h.root, moved);
  fs.mkdirSync(h.root);
  fs.renameSync(join(moved, '.factory'), join(h.root, '.factory'));
  unchanged(h.root, () => {
    assert.equal(confirmMonitorRun(h.root, runId, intact), false);
    assert.throws(() => readMonitorRun(h.root, runId), refused);
    assert.ok(!listMonitorRuns(h.root).some(row => ['ok', 'legacy'].includes(row.status)));
  });
});
