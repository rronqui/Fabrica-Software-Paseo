import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { publishRetroIssue } from '../core/retro-issues.mjs';
import { openRetroIssueStore } from '../core/retro-issues-store.mjs';

const title = 'Revisar a importação de planilhas';
const label = 'factory:retrospective';
const repo = '/repos/alfa/produto';
const url = 'https://github.com/alfa/produto/issues/';
const proposal = 'P-1';
const start = Date.UTC(2026, 11, 21, 12);

function fixture(t) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'retro-duplicates-'));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const home = path.join(base, 'operador');
  const root = path.join(base, 'produto');
  fs.mkdirSync(home);
  fs.mkdirSync(path.join(root, '.git'), { recursive: true });
  fs.writeFileSync(path.join(root, '.git', 'config'), '[remote "origin"]\n\turl = https://github.com/alfa/produto.git\n');
  const proof = 'Evidência sintética de importação.';
  fs.writeFileSync(path.join(root, 'prova.txt'), proof);
  const evidence = [{ path: 'prova.txt', sha256: createHash('sha256').update(proof).digest('hex') }];
  const revision = 'a'.repeat(64);
  const runId = 'run-alfa';
  const decision = {
    schema_version: 1, owner: 'tdd', run_id: runId, delivery_status: 'PASS', decision_status: 'COMPLETE',
    required: true, triggers: ['requested'], opt_out: false, delivery_revision: revision, evidence,
    delivery_proof: { revision, proof: 'b'.repeat(64), validator: 'validador-sintetico' },
    reason: 'Retrospectiva solicitada',
  };
  const analysis = {
    run_id: runId, delivery_revision: revision, status: 'COMPLETE', sources: evidence,
    findings: [{ category: 'product', evidence, consequence: 'Importação interrompida', cause: 'Colunas vazias' }],
    proposals: [{ id: proposal, evidence, action: title, priority: 'high', target: 'product',
      success_criterion: 'Planilhas com colunas vazias são importadas' }],
    limitations: [], next_action: 'Apresentar a prévia',
  };
  const request = { root: fs.realpathSync.native(root), runId, proposal };
  const store = openRetroIssueStore({ home });
  return { home, request, record: () => store.read(store.keyOf(request)),
    view: { owner: 'tdd', root, runId, decision, analysis } };
}

const issue = (number, text, extra = {}) => ({
  number, title: text, state: 'open', labels: [], body: 'Texto remoto privado', user: { login: 'outra-pessoa' },
  created_at: '2024-01-01T00:00:00Z', html_url: url + number, ...extra,
});
const pull = issue(1, title, { pull_request: {}, html_url: 'https://github.com/alfa/produto/pull/1' });
const different = issue(2, title + ' antigas');
const closed = issue(3, '  REVISAR   A IMPORTAÇÃO DE PLANILHAS.  '.normalize('NFD'), { state: 'closed' });
const reply = (value, next = false) => Response.json(value, {
  headers: next ? { link: '<https://api.github.com/repos/alfa/produto/issues?page=2>; rel="next"' } : {},
});

const identity = ['destino', 'ator', 'label'];
const first = ['canal', 'local', 'leitura', ...identity];
const second = [...first, 'p1', 'aprovação', ...identity, 'local'];
const duplicate = 'RETRO_DUPLICATE_FOUND';
const failed = 'RETRO_NETWORK_FAILED';

function publisher(t) {
  // Exercita o adaptador real. Nenhum pedido sai do processo.
  let respond;
  t.mock.method(globalThis, 'fetch', (input, init) => respond(new URL(input), init));

  function scenario({ list = () => reply([pull, different]), read = true, approve = true, lost = false,
    recover, action = title } = {}) {
    const { home, request, record, view } = fixture(t);
    view.analysis.proposals[0].action = action;
    const events = [];
    const queries = [];
    let now = start;
    let preview;
    let created;
    let posted;
    const operator = {
      channel() { events.push('canal'); return { interactive: true }; },
      authorizeRead() { events.push('leitura'); return read ? { credential: 'simulada' } : null; },
      approve(value) { events.push('aprovação'); preview = structuredClone(value); return approve; },
    };
    const localStates = [];
    const current = () => {
      events.push('local');
      localStates.push(record()?.state);
      return structuredClone(view);
    };
    respond = (target, init) => {
      const route = target.pathname;
      if (target.origin !== 'https://api.github.com') throw Error('Destino inesperado');
      if (route === repo && init.method === 'GET') {
        events.push('destino');
        return reply({ id: 42, full_name: 'alfa/produto', visibility: 'private', archived: false,
          fork: false, has_issues: true });
      }
      if (route === '/user' && init.method === 'GET') {
        events.push('ator');
        return reply({ login: 'operador' });
      }
      if (route === repo + '/labels/' + encodeURIComponent(label) && init.method === 'GET') {
        events.push('label');
        return reply({ name: label });
      }
      if (route === repo + '/issues' && init.method === 'GET') {
        const page = Number(target.searchParams.get('page'));
        events.push('p' + page);
        queries.push({ params: [...target.searchParams].sort(), body: init.body, state: record()?.state });
        if (created) {
          if (recover) return recover(page, created);
          const other = { ...created, number: 8, html_url: url + 8, body: created.body.split('<!--')[0] };
          return reply([other, created]);
        }
        const advance = ms => { now += ms; };
        return list(page, Boolean(preview), advance, view);
      }
      if (route === repo + '/issues' && init.method === 'POST') {
        events.push('POST');
        posted = { data: JSON.parse(init.body), state: record()?.state };
        const { body, labels, title: sent } = posted.data;
        created = issue(9, sent, { body, labels: labels.map(name => ({ name })),
          user: { login: 'operador' }, created_at: new Date(now).toISOString() });
        if (lost) throw Error('Resposta perdida');
        return reply(created);
      }
      if (route === repo + '/issues/9' && init.method === 'GET') {
        events.push('confirmação');
        return reply(created);
      }
      events.push('inesperado');
      throw Error('Pedido inesperado');
    };
    const publish = () => publishRetroIssue(request, { home, operator, current, clock: { now: () => now } });
    function checkPages(pages) {
      assert.deepEqual(queries, pages.map(page => ({
        params: Object.entries({ state: 'all', per_page: '100', page: String(page) }).sort(),
        body: undefined, state: undefined,
      })), 'Listar todas as issues sem enviar conteúdo e antes de reservar');
    }
    return { publish, events, localStates, record, queries, checkPages, posted: () => posted, preview: () => preview };
  }

  async function blocked(list, code, pages, late = false, name, action) {
    const s = scenario({ list, action });
    const result = await s.publish();
    if (name) assert.deepEqual([result.error, s.events.includes('POST')], [code, false], name);
    assert.deepEqual(s.events.slice(0, first.length), first, 'Canal, leitura e identidade válidos');
    assert.equal(result.error, code, 'A busca deve impedir a publicação antes da reserva');
    assert.deepEqual(result, { version: 1, operation: 'publish', status: 'blocked', error: code,
      items: [{ proposal, state: 'PENDING', code, preview: null, issue: null }] });
    assert.deepEqual(s.events, [...(late ? second : first), ...pages.map(page => 'p' + page)]);
    s.checkPages(late ? [1, ...pages] : pages);
    assert.equal(s.record(), null);
    assert.equal(s.posted(), undefined);
  }

  return { scenario, blocked };
}

test('O publicador confere duplicidades antes da aprovação e da criação', async t => {
  const { scenario, blocked } = publisher(t);
  await blocked(page => page === 1 ? reply([pull, different], true) : reply([closed]), duplicate, [1, 2]);
  await blocked((page, approved) => {
    if (!approved) return reply([pull, different]);
    return page === 1 ? reply([different], true) : reply([issue(4, title.toUpperCase() + '.')]);
  }, duplicate, [1, 2], true);

  await blocked(page => reply([different], page <= 10), failed, Array.from({ length: 10 }, (_, i) => i + 1));
  await blocked(() => reply([{ ...different, title: null }]), failed, [1]);
  await blocked(() => new Response(null, { status: 403 }), 'RETRO_ACCESS_DENIED', [1]);
  await blocked((page, approved) => approved ? new Response(null, { status: 503 }) : reply([]), failed, [1], true);
  await blocked((page, approved, advance) => { advance(10001); return reply([]); }, failed, [1]);
  await blocked((page, approved, advance) => { advance(10000); return reply([]); }, failed, [1], true);

  const denied = scenario({ read: false });
  assert.equal((await denied.publish()).error, 'RETRO_READ_DECLINED');
  assert.deepEqual(denied.events, ['canal', 'local', 'leitura']);
  assert.equal(denied.record(), null);
  const cancelled = scenario({ approve: null });
  assert.equal((await cancelled.publish()).error, 'RETRO_APPROVAL_CANCELLED');
  assert.deepEqual(cancelled.events, [...first, 'p1', 'aprovação']);
  assert.equal(cancelled.record(), null);

  const range = { 'Content-Range': 'bytes 0-1/100' };
  for (const late of [false, true]) {
    const phase = late ? 'após aprovação' : 'antes da aprovação';
    for (const [name, init] of [
      ['HTTP 206 com Content-Range incompleto', { status: 206, headers: range }],
      ['HTTP 206 sem Content-Range', { status: 206 }],
      ['HTTP 200 com Content-Range incompleto', { status: 200, headers: range }],
    ]) {
      // [] é JSON válido de dois bytes. Só a resposta da fase sob teste é parcial.
      await blocked((page, approved) => approved === late ? Response.json([], init) : reply([]),
        failed, [1], late, name + ' ' + phase);
    }

    for (const [local, remote] of [['Straße', 'STRASSE'], ['ς', 'Σ']]) {
      await blocked((page, approved) => approved === late ? reply([issue(6, remote)]) : reply([]),
        duplicate, [1], late, local + '/' + remote + ' ' + phase, local);
    }
  }
});

test('A05 Bloquear duplicata encontrada na página seguinte', async t => {
  const { scenario, blocked } = publisher(t);
  // Somente a relação interessa. A página 2 deve ser construída no destino verificado.
  const target = '<https://pagina.invalid/fora?page=99>';
  const linked = (items, link) => Response.json(items, { headers: { link } });
  const conflict = target + '; rel=prev; REL="next"';
  for (const late of [false, true]) {
    const phase = late ? 'após aprovação' : 'antes da aprovação';
    for (const link of [
      target + '; rel=next',
      target + '; REL="next"',
      target + '; rel="last next"',
      '<https://pagina.invalid/a,b;c>; title="a, \\"b\\"; c"; rel=prev, ' + target + '; rel="next last"',
    ]) {
      await blocked((page, approved) => {
        if (approved !== late) return reply([]);
        return page === 1 ? linked([pull, different], link) : reply([closed]);
      }, duplicate, [1, 2], late, link + ' ' + phase);
    }

    // A06 exige interrupção mesmo se a primeira página for uma lista JSON completa.
    for (const link of [conflict, target + '; rel="next', target + '; rel=']) {
      await blocked((page, approved) => approved === late ? linked([], link) : reply([]),
        failed, [1], late, link + ' ' + phase);
    }
  }

  const decoy = '<https://pagina.invalid/a,b;rel=next>; title="a, \\"b\\"; rel=next"; x-rel="next"; rel=prev';
  const clean = scenario({ list: () => linked([pull, different], decoy) });
  assert.equal((await clean.publish()).status, 'ok', 'Só o parâmetro rel indica continuação');
  clean.checkPages([1, 1]);

  // A mesma paginação vale na reconciliação filtrada, sem repetir a criação.
  for (const ambiguous of [true, false]) {
    const s = scenario({ lost: true, recover(page, created) {
      if (ambiguous) return linked([created], conflict);
      return page === 1 ? linked([], target + '; rel=next') : reply([created]);
    } });
    assert.equal((await s.publish()).error, 'RETRO_RESULT_UNKNOWN');
    s.events.length = 0;
    const result = await s.publish();
    assert.deepEqual(s.events, ['canal', 'leitura', 'destino', 'p1', ...(ambiguous ? [] : ['p2'])]);
    assert.equal(result.error, ambiguous ? 'RETRO_RESULT_UNKNOWN' : null);
    assert.equal(s.record().state, ambiguous ? 'UNKNOWN' : 'CONFIRMED');
  }
});

test('A07 Distinguir o i sem ponto na comparação de títulos', async t => {
  const { scenario, blocked } = publisher(t);
  for (const [local, remote] of [['ı', 'i'], ['I', 'ı'], ['İ', 'i'], ['ı', 'İ']]) {
    const s = scenario({ action: local, list: () => reply([issue(7, remote)]) });
    assert.equal((await s.publish()).status, 'ok', local + ' e ' + remote + ' são distintos');
    s.checkPages([1, 1]);
    assert.equal(s.preview().title, local);
    assert.deepEqual(s.posted().data, { title: local, body: s.preview().body, labels: [label] });
    assert.equal(s.record().state, 'CONFIRMED');
  }
  for (const [local, remote] of [['I', 'i'], ['İ', 'i\u0307'], ['ı', 'ı']]) {
    await blocked(() => reply([issue(7, remote)]), duplicate, [1], false, local + '/' + remote, local);
  }
});

test('A08 Recusar proposta alterada durante a consulta final', async t => {
  const { scenario } = publisher(t);
  const changed = 'RETRO_PREVIEW_CHANGED';
  for (const [name, mutate, code] of [
    ['ação', view => { view.analysis.proposals[0].action = 'Revisar a exportação de planilhas'; }, changed],
    ['corpo', view => { view.analysis.proposals[0].success_criterion = 'Todas as linhas são importadas'; }, changed],
    ['prova', view => { view.decision.delivery_proof.proof = 'c'.repeat(64); }, changed],
    ['proposta ausente', view => { view.analysis.proposals[0].id = 'P-2'; }, 'RETRO_PROPOSAL_UNKNOWN'],
  ]) {
    const s = scenario({ list(page, approved, advance, view) {
      if (approved) mutate(view);
      return reply([pull, different]);
    } });
    const result = await s.publish();
    assert.deepEqual([result.status, result.error, s.record()?.state, s.events.includes('POST')],
      ['blocked', code, undefined, false], name);
    assert.equal(s.preview().title, title);
    assert.deepEqual(s.events, [...second, 'p1', 'local']);
    assert.deepEqual(s.localStates, [undefined, undefined, undefined]);
    s.checkPages([1, 1]);
    assert.equal(s.record(), null);
    assert.equal(s.posted(), undefined);
  }

  for (const lost of [false, true]) {
    const s = scenario({ lost });
    let result = await s.publish();
    assert.deepEqual(s.events, [...second, 'p1', 'local', 'POST', ...(lost ? [] : ['confirmação'])]);
    s.checkPages([1, 1]);
    assert.deepEqual(s.localStates, [undefined, undefined, undefined]);
    const preview = s.preview();
    assert.equal(preview.title, title);
    assert.deepEqual(s.posted(), { state: 'UNKNOWN', data: { title, body: preview.body, labels: [label] } });
    if (lost) {
      assert.equal(result.error, 'RETRO_RESULT_UNKNOWN');
      assert.equal(s.record().state, 'UNKNOWN');
      s.events.length = 0;
      result = await s.publish();
      assert.deepEqual(s.events, ['canal', 'leitura', 'destino', 'p1']);
      assert.deepEqual(s.queries.at(-1), { state: 'UNKNOWN', body: undefined, params: Object.entries({
        labels: label, state: 'all', since: new Date(start - 300000).toISOString(), per_page: '100', page: '1',
      }).sort() });
    }
    assert.equal(result.status, 'ok');
    assert.deepEqual(result.items, [{ proposal, state: 'CONFIRMED', code: null, preview: null,
      issue: { number: 9, url: url + 9 } }]);
    assert.equal(s.record().state, 'CONFIRMED');
    s.events.length = 0;
    assert.deepEqual(await s.publish(), result);
    assert.deepEqual(s.events, ['canal']);
  }

  const accent = scenario({ list: () => reply([issue(5, 'Revisar a importacao de planilhas')]) });
  assert.equal((await accent.publish()).status, 'ok', 'Títulos com e sem acentos são distintos');
  assert.deepEqual(accent.events, [...second, 'p1', 'local', 'POST', 'confirmação']);
  assert.deepEqual(accent.localStates, [undefined, undefined, undefined]);
  accent.checkPages([1, 1]);
  assert.equal(accent.posted().data.title, title);
});

test('A06 Interromper a paginação diante de uma relação URI inválida', async t => {
  const { scenario, blocked } = publisher(t);
  const target = '<https://pagina.invalid/itens%20novos?page=99>';
  const relation = 'https://rel.invalid/itens%20novos';
  for (const [link, valid] of [
    [target + '; rel="' + relation + ' next"', true],
    [target + '; rel="https://rel.invalid/itens%ZZnovos"', false],
    [target + '; rel="' + relation + '\tnext"', false],
    ['<https://pagina.invalid/itens%ZZnovos>; rel=next', false],
  ]) {
    const linked = items => Response.json(items, { headers: { link } });
    for (const late of [false, true]) {
      await blocked((page, approved) => {
        if (approved !== late) return reply([]);
        return page === 1 ? linked([]) : reply([closed]);
      }, valid ? duplicate : failed, valid ? [1, 2] : [1], late,
        link + (late ? ' após aprovação' : ' antes da aprovação'));
    }

    // Uma correspondência já na primeira página não torna um Link inválido conclusivo.
    const s = scenario({ lost: true, recover(page, created) {
      if (page === 1) return linked(valid ? [] : [created]);
      return reply([created]);
    } });
    const uncertain = await s.publish();
    assert.equal(uncertain.error, 'RETRO_RESULT_UNKNOWN');
    assert.equal(s.record().state, 'UNKNOWN');
    assert.equal(s.events.filter(event => event === 'POST').length, 1);
    s.events.length = 0;
    const result = await s.publish();
    assert.deepEqual(s.events, ['canal', 'leitura', 'destino', 'p1', ...(valid ? ['p2'] : [])], link);
    assert.equal(s.record().state, valid ? 'CONFIRMED' : 'UNKNOWN', link);
    if (valid) assert.equal(result.status, 'ok', link);
    else assert.deepEqual(result, uncertain, link);
  }
});
