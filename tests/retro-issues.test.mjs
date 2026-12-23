import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { openRun } from '../core/store.mjs';

// Recomendações da retrospectiva: contrato §18 (recomendacoes-da-retrospectiva-contrato), AC14–AC23.
// Projetos e registro reais em diretórios temporários; GitHub, operador, relógio, fetch e leitura atual
// são dublês injetados só pela API interna. Sem rede, credencial real, Git, instalação ou terminal humano.

const repository = fileURLToPath(new URL('../', import.meta.url));
const factoryEntry = path.join(repository, 'bin', 'factory.mjs');
const LABEL = 'factory:retrospective';
const RUN = 'run-alfa';
const REV = 'a'.repeat(64);
const PROOF = 'b'.repeat(64);
const ACTOR = 'operador-sintetico';
const CREDENTIAL = 'credencial-ficticia-operador';
const ACTION = 'Aceitar colunas vazias na importação de planilhas';
const CRITERION = 'Uma planilha com colunas vazias é importada sem erro';
const ALFA = 'https://github.com/alfa-org/alfa.git';
const BETA = 'https://github.com/beta-org/beta.git';
const sha256 = value => createHash('sha256').update(value).digest('hex');

// ---------------------------------------------------------------------------
// Auxiliares fixados pelo SDD: loadRetroIssues, loadGitHubIssues, fakeCurrent, fakeGitHub,
// fakeOperator, fakeClock, fakeFetch e aptFacts.

async function protectedImport(relative, names) {
  let module = null;
  let failure = null;
  try { module = await import(new URL(relative, import.meta.url)); }
  catch (error) { failure = error; }
  assert.ok(module, `${relative} indisponível: ${failure?.code ?? failure?.message}`);
  for (const name of names) assert.equal(typeof module[name], 'function', `${relative} deve exportar ${name}`);
  return module;
}
const loadRetroIssues = () => protectedImport('../core/retro-issues.mjs',
  ['parseRetroIssuesArgs', 'operatorChannel', 'prepareRetroIssues', 'retroIssuesStatus', 'publishRetroIssue']);
const loadGitHubIssues = () => protectedImport('../adapters/github-issues.mjs', ['createGitHubIssues']);

function fakeCurrent(value, code = null) {
  const current = async request => {
    current.calls.push(structuredClone(request));
    if (current.code) throw Object.assign(new Error(current.code), { code: current.code });
    return structuredClone(current.value);
  };
  current.calls = [];
  current.value = value;
  current.code = code;
  return current;
}

function fakeClock(start = Date.UTC(2026, 11, 21, 12)) {
  let now = start;
  return { now: () => now, advance(ms) { now += ms; } };
}

const repoRecord = (id, fullName, extra = {}) => ({
  id, fullName, visibility: 'public', archived: false, fork: false, hasIssues: true, ...extra,
});
const SIX = ['getRepository', 'getActor', 'getLabel', 'createIssue', 'getIssue', 'listIssues'];

function fakeGitHub({ clock, latency = 0, repos, actors = [ACTOR], labels = ['alfa-org/alfa', 'beta-org/beta', 'fabrica-org/fabrica'],
  create = 'ok', fail = {} } = {}) {
  const state = {
    repos: repos ?? {
      'alfa-org/alfa': repoRecord(101, 'alfa-org/alfa'),
      'beta-org/beta': repoRecord(202, 'beta-org/beta'),
      'fabrica-org/fabrica': repoRecord(303, 'fabrica-org/fabrica'),
    },
    actors: [...actors], actor: actors[0], labels: new Set(labels), issues: [], next: 42, create, fail, pages: null,
  };
  const calls = [];
  const factoryCalls = [];
  const unexpected = [];
  const reject = code => { throw Object.assign(new Error(code), { code }); };
  const key = (owner, repo) => `${owner}/${repo}`.toLowerCase();
  const visible = issue => ({
    number: issue.number, url: issue.url, title: issue.title, body: issue.body, labels: [...issue.labels],
    author: issue.author, createdAt: issue.createdAt, isPullRequest: issue.isPullRequest,
  });
  const methods = {
    async getRepository({ owner, repo }) {
      const found = state.repos[key(owner, repo)];
      return found ? { ...found } : reject('NOT_FOUND');
    },
    async getActor() {
      state.actor = state.actors.length > 1 ? state.actors.shift() : state.actors[0];
      return { login: state.actor };
    },
    async getLabel({ owner, repo, name }) {
      return name === LABEL && state.labels.has(key(owner, repo)) ? { name: LABEL } : null;
    },
    async createIssue({ owner, repo, title, body, labels }) {
      const number = state.next++;
      const issue = {
        owner, repo, number, url: `https://github.com/${owner}/${repo}/issues/${number}`, title, body,
        labels: state.create === 'omitLabel' ? [] : [...labels], author: state.actor,
        createdAt: new Date(clock ? clock.now() : Date.UTC(2026, 11, 21, 12)).toISOString(), isPullRequest: false,
      };
      state.issues.push(issue);
      if (state.create === 'lost') reject('TIMEOUT');
      return { number, url: issue.url };
    },
    async getIssue({ owner, repo, number }) {
      const issue = state.issues.find(entry => key(entry.owner, entry.repo) === key(owner, repo) && entry.number === number);
      return issue ? visible(issue) : reject('NOT_FOUND');
    },
    async listIssues({ owner, repo, label, page }) {
      const items = state.issues.filter(entry => key(entry.owner, entry.repo) === key(owner, repo) && entry.labels.includes(label))
        .map(visible);
      if (state.pages) return state.pages(page, items);
      return page === 1 ? { items, next: false } : { items: [], next: false };
    },
  };
  const github = options => {
    factoryCalls.push({ host: options?.host, credential: options?.credential });
    return new Proxy({}, {
      get(_, property) {
        if (typeof property !== 'string' || property === 'then') return undefined;
        if (!SIX.includes(property)) {
          unexpected.push(property);
          return () => { throw new assert.AssertionError({ message: `método fora dos seis: ${property}` }); };
        }
        return async args => {
          calls.push([property, structuredClone(args ?? null)]);
          if (clock && latency) clock.advance(latency);
          const failure = typeof state.fail[property] === 'function' ? state.fail[property](args) : state.fail[property];
          if (failure) reject(failure);
          return methods[property](args ?? {});
        };
      },
    });
  };
  return Object.assign(github, {
    state, calls, factoryCalls, unexpected,
    writes: () => calls.filter(([name]) => name === 'createIssue'),
    owners: () => calls.map(([, args]) => args?.owner).filter(Boolean),
  });
}

function fakeOperator({ channel = { interactive: true }, read = { credential: CREDENTIAL }, approve = true } = {}) {
  const calls = [];
  return {
    calls,
    names: () => calls.map(([name]) => name),
    channel() { calls.push(['channel']); return channel; },
    async authorizeRead(view) {
      calls.push(['authorizeRead', structuredClone(view)]);
      return typeof read === 'function' ? read(view) : read;
    },
    async approve(preview) {
      calls.push(['approve', structuredClone(preview)]);
      return typeof approve === 'function' ? approve(preview) : approve;
    },
  };
}

function fakeFetch(answers) {
  const queue = [...answers];
  const fetch = async (url, init) => {
    fetch.calls.push({ url: String(url), init });
    if (!queue.length) {
      fetch.overflow++;
      throw new assert.AssertionError({ message: 'chamada além da lista de fakeFetch' });
    }
    const answer = queue.shift();
    if (answer.reject) throw answer.reject;
    const body = answer.body === undefined ? null : typeof answer.body === 'string' ? answer.body : JSON.stringify(answer.body);
    return new Response(body, { status: answer.status ?? 200, headers: answer.headers ?? { 'content-type': 'application/json' } });
  };
  fetch.calls = [];
  fetch.overflow = 0;
  return fetch;
}

function aptFacts(platform) {
  if (platform === 'win32') {
    return {
      platform: 'win32', stdinTTY: true, stdoutTTY: true, envNames: ['PATH', 'USERPROFILE'],
      home: 'C:\\Users\\operador', distribution: 'C:\\Users\\operador\\fabrica', entryIsFile: true,
      target: 'D:\\projetos\\alfa', storeTrusted: true, uid: null, checkpointOwner: null, homeMode: null,
    };
  }
  return {
    platform: 'linux', stdinTTY: true, stdoutTTY: true, envNames: ['PATH', 'HOME'],
    home: '/home/operador', distribution: '/home/operador/fabrica', entryIsFile: true,
    target: '/srv/projetos/alfa', storeTrusted: true, uid: 1001, checkpointOwner: 1000, homeMode: 0o750,
  };
}

// ---------------------------------------------------------------------------
// Fixtures pequenas: projeto com .git/config em texto, evidência real e leitura atual dublê.

let realFetch = null;
function trapFetch(t) {
  const trap = { calls: 0 };
  if (!realFetch) {
    realFetch = globalThis.fetch;
    t.after(() => { globalThis.fetch = realFetch; realFetch = null; });
  }
  globalThis.fetch = async () => {
    trap.calls++;
    throw new assert.AssertionError({ message: 'fetch real proibido nas provas' });
  };
  return trap;
}

function sandbox(t) {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'retro-issues-')));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const home = path.join(base, 'operador');
  fs.mkdirSync(home);
  return { base, home };
}

function writeRemotes(root, remotes) {
  const sections = Object.entries(remotes).map(([name, url]) =>
    `[remote "${name}"]\n\turl = ${url}\n\tfetch = +refs/heads/*:refs/remotes/${name}/*\n`);
  fs.writeFileSync(path.join(root, '.git', 'config'), '[core]\n\trepositoryformatversion = 0\n' + sections.join(''));
}

function project(base, name, remotes) {
  const root = path.join(base, name);
  fs.mkdirSync(path.join(root, '.git'), { recursive: true });
  writeRemotes(root, remotes);
  fs.writeFileSync(path.join(root, 'evidencia.txt'), `Prova sintética do produto ${name}.\n`);
  return root;
}

const evidenceOf = root => [{ path: 'evidencia.txt', sha256: sha256(fs.readFileSync(path.join(root, 'evidencia.txt'))) }];
const proposalOf = (root, id, action = ACTION, extra = {}) => ({
  id, evidence: evidenceOf(root), action, priority: 'high', success_criterion: CRITERION, target: 'product', ...extra,
});
const findingOf = (root, extra = {}) => ({
  category: 'product', evidence: evidenceOf(root), consequence: 'A importação recusa colunas vazias',
  cause: 'Hipótese: validação estrita demais', ...extra,
});
const analysisOf = (root, proposals, findings = [findingOf(root)]) => ({
  run_id: RUN, delivery_revision: REV, status: 'COMPLETE', sources: evidenceOf(root), findings, proposals,
  limitations: [], next_action: 'Apresentar as prévias ao operador',
});
function decisionOf(owner, root, { target, required = true, optOut = false } = {}) {
  return {
    schema_version: 1, run_id: RUN, owner, delivery_status: 'PASS', decision_status: 'COMPLETE', required,
    triggers: required || optOut ? ['requested'] : [], opt_out: optOut, delivery_revision: REV,
    delivery_proof: {
      revision: REV, proof: PROOF, validator: 'validador-sintetico',
      ...(owner === 'ship' && { reportPath: '.omp/state/delivery.json', contextPath: '.omp/state/context.json' }),
      ...(target && { target }),
    },
    reason: 'Retrospectiva solicitada', evidence: evidenceOf(root),
  };
}

function scenario(t, { box, name = 'alfa', remotes = { origin: ALFA }, owner = 'tdd', target, proposals, findings,
  required = true, optOut = false } = {}) {
  const { base, home } = box ?? sandbox(t);
  const root = project(base, name, remotes);
  const list = proposals ? proposals(root) : [proposalOf(root, 'P-1')];
  const value = {
    owner, root, runId: RUN, decision: decisionOf(owner, root, { target, required, optOut }),
    ...(required && { analysis: analysisOf(root, list, findings ? findings(root) : [findingOf(root)]) }),
  };
  return { base, home, root, value, current: fakeCurrent(value) };
}

const storeDirectory = home => path.join(home, '.config', 'fabrica', 'retro-issues');
function tree(directory) {
  const files = {};
  if (!fs.existsSync(directory)) return files;
  const walk = (current, prefix) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(path.join(current, entry.name), relative);
      else files[relative] = fs.readFileSync(path.join(current, entry.name), 'utf8');
    }
  };
  walk(directory, '');
  return files;
}
function records(home) {
  return Object.values(tree(storeDirectory(home))).flatMap(text => {
    try {
      const value = JSON.parse(text);
      return value && typeof value === 'object' && 'key' in value && 'origin' in value ? [value] : [];
    } catch { return []; }
  });
}
const keyOf = (root, proposal, runId = RUN) => sha256(JSON.stringify([fs.realpathSync(root), runId, proposal]));
const recordOf = (home, root, proposal) => records(home).find(record => record.key === keyOf(root, proposal));

const ENVELOPE = ['error', 'items', 'operation', 'status', 'version'];
const ITEM = ['code', 'issue', 'preview', 'proposal', 'state'];
function envelope(result, operation) {
  assert.deepEqual(Object.keys(result ?? {}).sort(), ENVELOPE, 'envelope com exatamente cinco campos');
  assert.equal(result.version, 1);
  assert.equal(result.operation, operation);
  assert.ok(Array.isArray(result.items));
  for (const item of result.items) assert.deepEqual(Object.keys(item).sort(), ITEM, 'item com exatamente cinco campos');
  return result;
}
const itemOf = (result, proposal) => result.items.find(item => item.proposal === proposal);
const markerOf = body => /<!-- factory-retro:([0-9a-f]{32}) -->$/.exec(body ?? '')?.[1];
const bodyOf = (action, criterion, priority, marker) =>
  [action, '', `Critério de sucesso — ${criterion}`, `Prioridade — ${priority}`, '', `<!-- factory-retro:${marker} -->`].join('\n');

const prepare = async (module, s, current = s.current) =>
  envelope(await module.prepareRetroIssues({ root: s.root, runId: RUN }, { home: s.home, current }), 'prepare');
const status = async (module, s, current = s.current) =>
  envelope(await module.retroIssuesStatus({ root: s.root, runId: RUN }, { home: s.home, current }), 'status');
const publish = async (module, s, proposal, deps) =>
  envelope(await module.publishRetroIssue({ root: s.root, runId: RUN, proposal },
    { home: s.home, current: s.current, ...deps }), 'publish');

function pendingAfterPublish(result, proposal, code) {
  assert.equal(result.status, 'blocked');
  assert.equal(result.error, code);
  assert.deepEqual(itemOf(result, proposal), { proposal, state: 'PENDING', code, preview: null, issue: null });
}

// ---------------------------------------------------------------------------
// Aridade

test('aridade · parseRetroIssuesArgs aceita três e quatro elementos e recusa as demais formas', async () => {
  const { parseRetroIssuesArgs } = await loadRetroIssues();
  assert.deepEqual(parseRetroIssuesArgs(['prepare', 'ALVO', 'run-1']),
    { ok: true, operation: 'prepare', target: 'ALVO', runId: 'run-1', proposal: null });
  assert.deepEqual(parseRetroIssuesArgs(['status', 'ALVO', 'run-1']),
    { ok: true, operation: 'status', target: 'ALVO', runId: 'run-1', proposal: null });
  assert.deepEqual(parseRetroIssuesArgs(['publish', 'ALVO', 'run-1', 'P-1']),
    { ok: true, operation: 'publish', target: 'ALVO', runId: 'run-1', proposal: 'P-1' });
  const refused = operation => ({ ok: false, operation, code: 'RETRO_REQUEST_INVALID' });
  for (const [label, argv, operation] of [
    ['operação desconhecida', ['apagar', 'ALVO', 'run-1'], null],
    ['sem argumentos', [], null],
    ['prepare sem run', ['prepare', 'ALVO'], 'prepare'],
    ['prepare com extra', ['prepare', 'ALVO', 'run-1', 'P-1'], 'prepare'],
    ['status com extra', ['status', 'ALVO', 'run-1', 'x'], 'status'],
    ['publish sem proposta', ['publish', 'ALVO', 'run-1'], 'publish'],
    ['publish com extra', ['publish', 'ALVO', 'run-1', 'P-1', 'x'], 'publish'],
    ['alvo vazio', ['prepare', '', 'run-1'], 'prepare'],
    ['run CON', ['prepare', 'ALVO', 'CON'], 'prepare'],
    ['run com barra', ['status', 'ALVO', '../run'], 'status'],
    ['run com espaço nas pontas', ['status', 'ALVO', ' run-1'], 'status'],
    ['proposta vazia', ['publish', 'ALVO', 'run-1', ''], 'publish'],
    ['proposta com espaço nas pontas', ['publish', 'ALVO', 'run-1', ' P-1'], 'publish'],
    ['proposta com controle', ['publish', 'ALVO', 'run-1', 'P-\u0001'], 'publish'],
  ]) assert.deepEqual(parseRetroIssuesArgs(argv), refused(operation), label);
});

test('aridade · funções compartilhadas recusam os mesmos IDs sem chamar a leitura atual', async t => {
  const trap = trapFetch(t);
  const module = await loadRetroIssues();
  const s = scenario(t);
  for (const runId of ['CON', '../run', ' run-alfa']) {
    for (const call of [module.prepareRetroIssues, module.retroIssuesStatus]) {
      const result = await call({ root: s.root, runId }, { home: s.home, current: s.current });
      assert.equal(result.status, 'blocked');
      assert.equal(result.error, 'RETRO_REQUEST_INVALID');
      assert.deepEqual(result.items, []);
    }
  }
  const github = fakeGitHub();
  for (const proposal of ['', ' P-1', 'P-\u0007']) {
    const result = await module.publishRetroIssue({ root: s.root, runId: RUN, proposal },
      { home: s.home, current: s.current, github, operator: fakeOperator(), clock: fakeClock() });
    assert.equal(result.error, 'RETRO_REQUEST_INVALID');
  }
  assert.equal(s.current.calls.length, 0);
  assert.equal(github.factoryCalls.length, 0);
  assert.deepEqual(tree(s.home), {});
  assert.equal(trap.calls, 0);
});

// ---------------------------------------------------------------------------
// Canal do operador

test('canal · operatorChannel decide só pelos fatos sintéticos das duas plataformas', async () => {
  const { operatorChannel } = await loadRetroIssues();
  const no = reason => ({ interactive: false, reason });
  const check = (platform, change, expected, label) => {
    const facts = aptFacts(platform);
    change(facts);
    assert.deepEqual(operatorChannel(facts), expected, `${platform}: ${label}`);
  };
  for (const platform of ['win32', 'linux']) {
    const sep = platform === 'win32' ? '\\' : '/';
    check(platform, () => {}, { interactive: true }, 'apto');
    check(platform, f => { f.stdinTTY = false; }, no('tty'), 'stdin sem TTY');
    check(platform, f => { f.stdoutTTY = false; }, no('tty'), 'stdout sem TTY');
    for (const name of ['CI', 'GITHUB_ACTIONS', 'PASEO_AGENT'])
      check(platform, f => { f.envNames.push(name); }, no('automation'), `automação ${name}`);
    check(platform, f => { f.distribution = platform === 'win32' ? 'D:\\fabrica' : '/opt/fabrica'; }, no('distribution'), 'distribuição fora do perfil');
    check(platform, f => { f.distribution = f.home; }, no('distribution'), 'distribuição igual ao perfil');
    check(platform, f => { f.target = f.distribution; }, no('distribution'), 'distribuição igual ao alvo');
    check(platform, f => { f.target = f.home; f.distribution = f.home + sep + 'fabrica'; }, no('distribution'), 'distribuição dentro do alvo');
    check(platform, f => { f.target = f.distribution + sep + 'alvo'; }, no('distribution'), 'distribuição contendo o alvo');
    check(platform, f => { f.entryIsFile = false; }, no('distribution'), 'entrada não é arquivo');
    check(platform, f => { f.target = f.home + sep + 'projetos' + sep + 'alfa'; }, no('account'), 'alvo no perfil');
    check(platform, f => { f.storeTrusted = false; }, no('store'), 'registro não confiável');
    check(platform, f => { delete f.homeMode; }, no('facts'), 'fato ausente');
    check(platform, f => { f.extra = true; }, no('facts'), 'fato extra');
    check(platform, f => { f.target = 'projetos' + sep + 'alfa'; }, no('facts'), 'caminho relativo');
    check(platform, f => { f.stdinTTY = false; f.envNames.push('CI'); f.storeTrusted = false; }, no('tty'), 'ordem');
  }
  check('win32', f => { f.envNames.push('ci'); }, no('automation'), 'ci minúsculo');
  check('win32', f => { f.target = 'c:\\USERS\\Operador\\projetos\\alfa'; }, no('account'), 'alvo no perfil com outra caixa');
  check('linux', f => { f.checkpointOwner = f.uid; }, no('account'), 'checkpoints da mesma conta');
  check('linux', f => { f.uid = null; }, no('account'), 'uid ausente');
  check('linux', f => { f.homeMode = 0o775; }, no('account'), 'perfil com escrita do grupo');
  check('linux', f => { f.homeMode = 0o757; }, no('account'), 'perfil com escrita de outros');
  check('linux', f => { f.platform = 'darwin'; }, no('platform'), 'plataforma fora das duas');
});

test('canal · sem canal interativo publish encerra sem leitura, rede nem gravação', async t => {
  const trap = trapFetch(t);
  const module = await loadRetroIssues();
  const s = scenario(t);
  const github = fakeGitHub();
  const operator = fakeOperator({ channel: { interactive: false, reason: 'tty' } });
  const result = await publish(module, s, 'P-1', { github, operator, clock: fakeClock() });
  assert.deepEqual(result, { version: 1, operation: 'publish', status: 'blocked', items: [], error: 'RETRO_OPERATOR_CHANNEL_UNAVAILABLE' });
  assert.deepEqual(operator.names(), ['channel']);
  assert.equal(s.current.calls.length, 0);
  assert.equal(github.factoryCalls.length, 0);
  assert.equal(fs.existsSync(storeDirectory(s.home)), false, 'registro não criado');
  assert.equal(trap.calls, 0);
});

// ---------------------------------------------------------------------------
// Preparo e consulta locais

test('preparo · Alfa com três propostas: prévia exata, recusável e texto retido, sem rede', async t => {
  const trap = trapFetch(t);
  const module = await loadRetroIssues();
  const security = 'Corrigir a vulnerabilidade da importação';
  const s = scenario(t, { proposals: root => [
    proposalOf(root, 'P-1'),
    proposalOf(root, 'P-2', 'Mostrar o total de linhas importadas', { priority: 'medium' }),
    proposalOf(root, 'P-3', security, { priority: 'low' }),
  ] });
  const result = await prepare(module, s);
  assert.equal(result.status, 'ok');
  assert.equal(result.error, null);
  assert.deepEqual(result.items.map(item => [item.proposal, item.state, item.code]), [
    ['P-1', 'AWAITING_APPROVAL', null], ['P-2', 'AWAITING_APPROVAL', null], ['P-3', 'PENDING', 'RETRO_REVIEW_REQUIRED'],
  ]);
  const first = itemOf(result, 'P-1');
  const marker = markerOf(first.preview.body);
  assert.ok(marker, 'marcador opaco de 32 hexadecimais');
  assert.deepEqual(first.preview, { title: ACTION, body: bodyOf(ACTION, CRITERION, 'alta', marker), labels: [LABEL] });
  assert.equal(first.issue, null);
  const second = itemOf(result, 'P-2');
  assert.equal(second.preview.body, bodyOf('Mostrar o total de linhas importadas', CRITERION, 'média', markerOf(second.preview.body)));
  assert.notEqual(markerOf(second.preview.body), marker);
  assert.deepEqual(itemOf(result, 'P-3'), { proposal: 'P-3', state: 'PENDING', code: 'RETRO_REVIEW_REQUIRED', preview: null, issue: null });
  assert.equal(JSON.stringify(result).includes(security), false, 'texto retido fora da saída');
  assert.equal(JSON.stringify(result).includes('evidencia.txt'), false, 'evidência fora da saída');
  const record = recordOf(s.home, s.root, 'P-1');
  assert.ok(record, 'registro privado da ocorrência');
  assert.deepEqual(record.origin, { root: s.root, runId: RUN, proposal: 'P-1' });
  assert.equal(record.marker, marker);
  assert.equal(record.state, 'AWAITING_APPROVAL');
  assert.deepEqual(tree(path.join(s.root, '.git')), { config: fs.readFileSync(path.join(s.root, '.git', 'config'), 'utf8') });
  assert.equal(trap.calls, 0);
});

test('preparo · 0 propostas, dispensa e opção de não participar saem skipped sem gravar', async t => {
  const trap = trapFetch(t);
  const module = await loadRetroIssues();
  for (const [label, options] of [
    ['zero propostas', { proposals: () => [] }],
    ['dispensa', { required: false }],
    ['opção de não participar', { required: false, optOut: true }],
  ]) {
    const s = scenario(t, options);
    for (const result of [await prepare(module, s), await status(module, s)]) {
      assert.equal(result.status, 'skipped', label);
      assert.equal(result.error, null, label);
      assert.deepEqual(result.items, [], label);
    }
    assert.deepEqual(records(s.home), [], label);
  }
  assert.equal(trap.calls, 0);
});

test('preparo · título longo é truncado e espaços repetidos são reduzidos', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  const long = 'Aceitar  colunas vazias ' + 'e linhas vazias '.repeat(6) + 'na importação';
  const s = scenario(t, { proposals: root => [proposalOf(root, 'P-1', long)] });
  const { preview } = itemOf(await prepare(module, s), 'P-1');
  const collapsed = long.replace(/ {2,}/g, ' ');
  assert.ok(collapsed.length > 80);
  assert.equal(preview.title, collapsed.slice(0, 79) + '…');
  assert.equal(preview.title.length, 80);
});

test('preparo · texto fora da lista positiva fica retido sem prévia', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  for (const action of [
    'Ajustar o arquivo src/importador.mjs',
    'Remover o token do exemplo de importação',
    'Consultar https://exemplo.invalid antes de importar',
    'Avisar @mantenedor sobre a importação',
    'Corrigir a falha de segurança da importação',
    'Usar o identificador abcdefghijklmnopqrstuvwxyz0123 na importação',
  ]) {
    const s = scenario(t, { proposals: root => [proposalOf(root, 'P-1', action)] });
    const result = await prepare(module, s);
    assert.equal(result.status, 'ok', action);
    assert.deepEqual(itemOf(result, 'P-1'), { proposal: 'P-1', state: 'PENDING', code: 'RETRO_REVIEW_REQUIRED', preview: null, issue: null }, action);
    assert.equal(JSON.stringify(result).includes(action), false, action);
  }
});

test('preparo · destino: sem GitHub, remotos distintos, .git em arquivo e credencial na URL ficam pendentes', async t => {
  const trap = trapFetch(t);
  const module = await loadRetroIssues();
  for (const [label, remotes, code] of [
    ['sem remoto', {}, 'RETRO_TARGET_UNRESOLVED'],
    ['remoto fora do GitHub', { origin: 'https://gitlab.com/beta-org/beta.git' }, 'RETRO_TARGET_UNRESOLVED'],
    ['credencial na URL', { origin: 'https://usuario:segredo-ficticio@github.com/alfa-org/alfa.git' }, 'RETRO_TARGET_UNRESOLVED'],
    ['remotos distintos', { origin: ALFA, upstream: BETA }, 'RETRO_TARGET_AMBIGUOUS'],
  ]) {
    const s = scenario(t, { remotes });
    const result = await prepare(module, s);
    assert.equal(result.status, 'ok', label);
    assert.deepEqual(itemOf(result, 'P-1'), { proposal: 'P-1', state: 'PENDING', code, preview: null, issue: null }, label);
    assert.equal(JSON.stringify(result).includes('segredo-ficticio'), false, label);
  }
  const same = scenario(t, { remotes: { origin: ALFA, espelho: 'git@github.com:alfa-org/alfa.git' } });
  assert.equal(itemOf(await prepare(module, same), 'P-1').state, 'AWAITING_APPROVAL', 'mesmo repositório sob dois nomes');
  const ssh = scenario(t, { remotes: { origin: 'ssh://git@github.com/alfa-org/alfa' } });
  assert.equal(itemOf(await prepare(module, ssh), 'P-1').state, 'AWAITING_APPROVAL', 'URL ssh aceita');
  const file = scenario(t);
  fs.rmSync(path.join(file.root, '.git'), { recursive: true });
  fs.writeFileSync(path.join(file.root, '.git'), 'gitdir: ../outro/.git\n');
  assert.deepEqual(itemOf(await prepare(module, file), 'P-1'),
    { proposal: 'P-1', state: 'PENDING', code: 'RETRO_TARGET_UNRESOLVED', preview: null, issue: null }, '.git em arquivo');
  assert.equal(trap.calls, 0);
});

test('preparo · Alfa e Beta com a mesma proposta têm chaves e destinos distintos', async t => {
  const trap = trapFetch(t);
  const module = await loadRetroIssues();
  const box = sandbox(t);
  const alfa = scenario(t, { box, name: 'alfa', remotes: { origin: ALFA } });
  const beta = scenario(t, { box, name: 'beta', remotes: { origin: BETA } });
  const [a, b] = [await prepare(module, alfa), await prepare(module, beta)];
  assert.equal(itemOf(a, 'P-1').preview.title, itemOf(b, 'P-1').preview.title);
  assert.notEqual(keyOf(alfa.root, 'P-1'), keyOf(beta.root, 'P-1'));
  assert.deepEqual(records(box.home).map(record => record.key).sort(), [keyOf(alfa.root, 'P-1'), keyOf(beta.root, 'P-1')].sort());
  assert.equal(trap.calls, 0);
  const clock = fakeClock();
  const github = fakeGitHub({ clock });
  const first = await publish(module, alfa, 'P-1', { github, operator: fakeOperator(), clock });
  const second = await publish(module, beta, 'P-1', { github, operator: fakeOperator(), clock });
  assert.match(itemOf(first, 'P-1').issue?.url ?? '', /^https:\/\/github\.com\/alfa-org\/alfa\/issues\/\d+$/);
  assert.match(itemOf(second, 'P-1').issue?.url ?? '', /^https:\/\/github\.com\/beta-org\/beta\/issues\/\d+$/);
  assert.deepEqual(github.writes().map(([, args]) => args.owner), ['alfa-org', 'beta-org']);
});

test('preparo · status não grava, prepare repetido é idempotente e nada chega à fábrica github', async t => {
  const trap = trapFetch(t);
  const module = await loadRetroIssues();
  const s = scenario(t);
  const first = await prepare(module, s);
  const stored = tree(s.home);
  assert.notDeepEqual(stored, {}, 'prepare grava no registro privado');
  const again = await prepare(module, s);
  assert.deepEqual(again, first, 'prepare repetido devolve o mesmo envelope');
  assert.deepEqual(tree(s.home), stored, 'prepare repetido não regrava');
  const view = await status(module, s);
  assert.deepEqual(view.items, first.items);
  assert.equal(view.status, 'ok');
  assert.deepEqual(tree(s.home), stored, 'status não grava');
  const fresh = scenario(t);
  await status(module, fresh);
  assert.deepEqual(records(fresh.home), [], 'status sem prepare não cria registro');
  assert.equal(trap.calls, 0);
});

test('preparo · escopo: categoria antiga, processo em Alfa e proposta sem achado ficam RETRO_SCOPE_INVALID', async t => {
  const trap = trapFetch(t);
  const module = await loadRetroIssues();
  for (const [label, options] of [
    ['análise histórica com categoria antiga', { findings: root => [findingOf(root, { category: 'execution' })] }],
    ['retrabalho dos agentes', { findings: root => [findingOf(root, { category: 'execution', consequence: 'Retrabalho dos agentes' })] }],
    ['reorganizar a equipe sem achado', { findings: () => [], proposals: root => [proposalOf(root, 'P-1', 'Reorganizar a equipe de agentes', { target: 'process' })] }],
    ['proposta sem destino', { proposals: root => { const p = proposalOf(root, 'P-1'); delete p.target; return [p]; } }],
    ['proposta com destino factory', { proposals: root => [proposalOf(root, 'P-1', ACTION, { target: 'factory' })] }],
  ]) {
    const s = scenario(t, options);
    const result = await prepare(module, s);
    assert.deepEqual(result, { version: 1, operation: 'prepare', status: 'blocked', items: [], error: 'RETRO_SCOPE_INVALID' }, label);
    assert.deepEqual(records(s.home), [], label);
    const github = fakeGitHub();
    const published = await publish(module, s, 'P-1', { github, operator: fakeOperator(), clock: fakeClock() });
    assert.equal(published.error, 'RETRO_SCOPE_INVALID', label);
    assert.equal(github.factoryCalls.length, 0, label);
  }
  assert.equal(trap.calls, 0);
});

test('preparo · com a Fábrica como produto, uma funcionalidade entregue é elegível', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  const action = 'Corrigir o diagnóstico exibido ao operador';
  const s = scenario(t, {
    name: 'fabrica', remotes: { origin: 'https://github.com/fabrica-org/fabrica.git' },
    findings: root => [findingOf(root, { consequence: 'O diagnóstico omite o código da recusa' })],
    proposals: root => [proposalOf(root, 'P-1', action)],
  });
  const result = await prepare(module, s);
  assert.equal(result.status, 'ok');
  assert.equal(itemOf(result, 'P-1').state, 'AWAITING_APPROVAL');
  assert.equal(itemOf(result, 'P-1').preview.title, action);
});

test('preparo · raiz movida não reproduz o run e responde RETRO_ANALYSIS_UNAVAILABLE sem prévia', async t => {
  const trap = trapFetch(t);
  const module = await loadRetroIssues();
  const s = scenario(t);
  const moved = path.join(s.base, 'alfa-copia');
  fs.mkdirSync(moved);
  s.current.value = { ...s.value, root: moved };
  for (const call of [prepare, status]) {
    const result = await call(module, s);
    assert.equal(result.status, 'blocked');
    assert.equal(result.error, 'RETRO_ANALYSIS_UNAVAILABLE');
    assert.deepEqual(result.items, []);
  }
  assert.deepEqual(records(s.home), []);
  assert.equal(trap.calls, 0);
});

test('preparo · Ship: remoto trocado para Beta e decisão sem vínculo ficam pendentes', async t => {
  const trap = trapFetch(t);
  const module = await loadRetroIssues();
  const target = { host: 'github.com', repositoryId: 101, repository: 'alfa-org/alfa' };
  const bound = scenario(t, { owner: 'ship', target });
  assert.equal(itemOf(await prepare(module, bound), 'P-1').state, 'AWAITING_APPROVAL', 'controle: vínculo de Alfa');
  writeRemotes(bound.root, { origin: BETA });
  const switched = await prepare(module, bound);
  assert.deepEqual(itemOf(switched, 'P-1'), { proposal: 'P-1', state: 'PENDING', code: 'RETRO_TARGET_MISMATCH', preview: null, issue: null });
  const unbound = scenario(t, { owner: 'ship' });
  assert.deepEqual(itemOf(await prepare(module, unbound), 'P-1'),
    { proposal: 'P-1', state: 'PENDING', code: 'RETRO_TARGET_UNRESOLVED', preview: null, issue: null });
  assert.equal(trap.calls, 0);
});

// ---------------------------------------------------------------------------
// Publicação

test('publicação · Alfa até CONFIRMED #42 com conteúdo e label aprovados; repetição sem rede', async t => {
  const trap = trapFetch(t);
  const module = await loadRetroIssues();
  const s = scenario(t);
  const prepared = itemOf(await prepare(module, s), 'P-1');
  const clock = fakeClock();
  const github = fakeGitHub({ clock });
  const operator = fakeOperator();
  const result = await publish(module, s, 'P-1', { github, operator, clock });
  const issue = { number: 42, url: 'https://github.com/alfa-org/alfa/issues/42' };
  assert.deepEqual(result, { version: 1, operation: 'publish', status: 'ok', error: null,
    items: [{ proposal: 'P-1', state: 'CONFIRMED', code: null, preview: null, issue }] });
  assert.deepEqual(operator.names(), ['channel', 'authorizeRead', 'approve']);
  assert.deepEqual(operator.calls[1][1], { host: 'github.com', owner: 'alfa-org', repo: 'alfa', proposal: 'P-1' });
  assert.deepEqual(operator.calls[2][1], {
    destination: { host: 'github.com', fullName: 'alfa-org/alfa', id: 101, visibility: 'public', actor: ACTOR },
    operation: 'create-issue', proposal: 'P-1', title: prepared.preview.title, body: prepared.preview.body, labels: [LABEL],
  });
  assert.deepEqual(github.writes().map(([, args]) => args), [{
    owner: 'alfa-org', repo: 'alfa', title: prepared.preview.title, body: prepared.preview.body, labels: [LABEL],
  }]);
  assert.ok(github.factoryCalls.every(call => call.host === 'github.com' && call.credential === CREDENTIAL));
  assert.deepEqual(github.unexpected, []);
  const record = recordOf(s.home, s.root, 'P-1');
  assert.deepEqual(Object.keys(record).sort(), ['actor', 'code', 'contentDigest', 'decidedAt', 'decision', 'intentAt', 'key',
    'marker', 'number', 'origin', 'preview', 'project', 'proof', 'revision', 'state', 'url', 'version'].sort());
  assert.deepEqual([record.version, record.state, record.number, record.url, record.actor, record.revision],
    [1, 'CONFIRMED', 42, issue.url, ACTOR, REV]);
  assert.deepEqual(record.project, { host: 'github.com', owner: 'alfa-org', repo: 'alfa', id: 101, fullName: 'alfa-org/alfa', visibility: 'public' });
  assert.equal(record.marker, markerOf(prepared.preview.body));
  assert.match(record.contentDigest, /^[0-9a-f]{64}$/);
  assert.equal(JSON.stringify(tree(s.home)).includes(CREDENTIAL), false, 'credencial nunca gravada');
  assert.equal(JSON.stringify(result).includes(CREDENTIAL), false);

  const before = { current: s.current.calls.length, factory: github.factoryCalls.length, calls: github.calls.length };
  const repeatOperator = fakeOperator();
  const again = await publish(module, s, 'P-1', { github, operator: repeatOperator, clock });
  assert.deepEqual(again, result, 'mesmo número e link');
  assert.deepEqual(repeatOperator.names(), ['channel']);
  assert.deepEqual({ current: s.current.calls.length, factory: github.factoryCalls.length, calls: github.calls.length }, before,
    'CONFIRMED sem leitura atual nem fábrica github');
  assert.equal(trap.calls, 0);
});

test('publicação · recusa grava SKIPPED sem nova pergunta; leitura recusada e cancelamento não gravam', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  const s = scenario(t, { proposals: root => [proposalOf(root, 'P-1'), proposalOf(root, 'P-2', 'Mostrar o total de linhas importadas')] });
  await prepare(module, s);
  const clock = fakeClock();
  const github = fakeGitHub({ clock });
  const refused = await publish(module, s, 'P-2', { github, operator: fakeOperator({ approve: false }), clock });
  assert.notEqual(refused.status, 'blocked');
  assert.equal(refused.error, null);
  assert.deepEqual(itemOf(refused, 'P-2'), { proposal: 'P-2', state: 'SKIPPED', code: 'RETRO_CONSENT_REFUSED', preview: null, issue: null });
  assert.equal(recordOf(s.home, s.root, 'P-2')?.decision, 'refused');
  const before = { current: s.current.calls.length, factory: github.factoryCalls.length };
  const operator = fakeOperator();
  const again = await publish(module, s, 'P-2', { github, operator, clock });
  assert.equal(itemOf(again, 'P-2').state, 'SKIPPED');
  assert.deepEqual(operator.names(), ['channel'], 'recusa não é reapresentada');
  assert.deepEqual({ current: s.current.calls.length, factory: github.factoryCalls.length }, before);

  const stored = tree(s.home);
  const declined = await publish(module, s, 'P-1', { github, operator: fakeOperator({ read: null }), clock });
  assert.equal(declined.status, 'blocked');
  assert.equal(declined.error, 'RETRO_READ_DECLINED');
  assert.equal(github.factoryCalls.length, before.factory, 'leitura recusada sem rede');
  assert.deepEqual(tree(s.home), stored);
  const cancelled = await publish(module, s, 'P-1', { github, operator: fakeOperator({ approve: null }), clock });
  assert.equal(cancelled.status, 'blocked');
  assert.equal(cancelled.error, 'RETRO_APPROVAL_CANCELLED');
  assert.equal(github.writes().length, 0);
  assert.deepEqual(tree(s.home), stored, 'cancelamento sem registro');
});

test('publicação · retido e proposta inexistente não usam rede', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  const s = scenario(t, { proposals: root => [proposalOf(root, 'P-3', 'Corrigir a vulnerabilidade da importação')] });
  await prepare(module, s);
  const github = fakeGitHub();
  const operator = fakeOperator();
  pendingAfterPublish(await publish(module, s, 'P-3', { github, operator, clock: fakeClock() }), 'P-3', 'RETRO_REVIEW_REQUIRED');
  const unknown = await publish(module, s, 'P-9', { github, operator, clock: fakeClock() });
  assert.equal(unknown.status, 'blocked');
  assert.equal(unknown.error, 'RETRO_PROPOSAL_UNKNOWN');
  assert.equal(github.factoryCalls.length, 0);
  assert.equal(operator.names().includes('authorizeRead'), false);
});

test('publicação · fork, arquivado, identidade divergente e acesso negado não escrevem', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  for (const [label, options, code] of [
    ['fork', { repos: { 'alfa-org/alfa': repoRecord(101, 'alfa-org/alfa', { fork: true }) } }, 'RETRO_TARGET_AMBIGUOUS'],
    ['arquivado', { repos: { 'alfa-org/alfa': repoRecord(101, 'alfa-org/alfa', { archived: true }) } }, 'RETRO_TARGET_MISMATCH'],
    ['identidade divergente', { repos: { 'alfa-org/alfa': repoRecord(101, 'outra-org/alfa') } }, 'RETRO_TARGET_MISMATCH'],
    ['não encontrado', { repos: {} }, 'RETRO_ACCESS_DENIED'],
    ['acesso negado', { fail: { getRepository: 'FORBIDDEN' } }, 'RETRO_ACCESS_DENIED'],
    ['label ausente', { labels: [] }, 'LABEL_SETUP_REQUIRED'],
  ]) {
    const s = scenario(t);
    await prepare(module, s);
    const clock = fakeClock();
    const github = fakeGitHub({ clock, ...options });
    const operator = fakeOperator();
    pendingAfterPublish(await publish(module, s, 'P-1', { github, operator, clock }), 'P-1', code);
    assert.equal(operator.names().includes('approve'), false, label);
    assert.equal(github.writes().length, 0, label);
    assert.deepEqual(github.unexpected, [], `${label}: nenhuma label criada nem método fora dos seis`);
  }
});

test('publicação · Ship: remoto trocado antes do primeiro envio e ID remoto divergente', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  const target = { host: 'github.com', repositoryId: 101, repository: 'alfa-org/alfa' };
  const s = scenario(t, { owner: 'ship', target });
  await prepare(module, s);
  writeRemotes(s.root, { origin: BETA });
  const github = fakeGitHub();
  const operator = fakeOperator();
  pendingAfterPublish(await publish(module, s, 'P-1', { github, operator, clock: fakeClock() }), 'P-1', 'RETRO_TARGET_MISMATCH');
  assert.equal(operator.names().includes('authorizeRead'), false);
  assert.equal(github.factoryCalls.length, 0, 'sem consulta a Beta');

  const other = scenario(t, { owner: 'ship', target: { ...target, repositoryId: 999 } });
  await prepare(module, other);
  const remote = fakeGitHub();
  const approver = fakeOperator();
  pendingAfterPublish(await publish(module, other, 'P-1', { github: remote, operator: approver, clock: fakeClock() }), 'P-1', 'RETRO_TARGET_MISMATCH');
  assert.equal(approver.names().includes('approve'), false);
  assert.equal(remote.writes().length, 0);
  assert.deepEqual([...new Set(remote.owners())], ['alfa-org']);
});

test('publicação · ator ou prévia alterados entre aprovação e reserva resultam em RETRO_PREVIEW_CHANGED', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  const actorChanged = scenario(t);
  await prepare(module, actorChanged);
  const clock = fakeClock();
  const github = fakeGitHub({ clock, actors: [ACTOR, 'outro-ator'] });
  const first = await publish(module, actorChanged, 'P-1', { github, operator: fakeOperator(), clock });
  assert.equal(first.status, 'blocked');
  assert.equal(first.error, 'RETRO_PREVIEW_CHANGED');
  assert.equal(github.writes().length, 0);

  const previewChanged = scenario(t);
  await prepare(module, previewChanged);
  const remote = fakeGitHub({ clock });
  const operator = fakeOperator({ approve: () => {
    previewChanged.current.value.analysis.proposals[0].action = 'Aceitar colunas e linhas vazias na importação';
    return true;
  } });
  const second = await publish(module, previewChanged, 'P-1', { github: remote, operator, clock });
  assert.equal(second.status, 'blocked');
  assert.equal(second.error, 'RETRO_PREVIEW_CHANGED');
  assert.equal(remote.writes().length, 0);
});

test('publicação · rede acumulada acima de 20 s, TIMEOUT e RATE_LIMITED antes da reserva', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  for (const [label, options] of [
    ['rede acumulada', { latency: 6000 }],
    ['chamada acima de 10 s', { latency: 11000 }],
    ['TIMEOUT', { fail: { getRepository: 'TIMEOUT' } }],
    ['RATE_LIMITED', { fail: { getActor: 'RATE_LIMITED' } }],
  ]) {
    const s = scenario(t);
    await prepare(module, s);
    const clock = fakeClock();
    const github = fakeGitHub({ clock, ...options });
    pendingAfterPublish(await publish(module, s, 'P-1', { github, operator: fakeOperator(), clock }), 'P-1', 'RETRO_NETWORK_FAILED');
    assert.equal(github.writes().length, 0, label);
    assert.equal(recordOf(s.home, s.root, 'P-1')?.intentAt ?? null, null, `${label}: sem reserva`);
  }
});

test('publicação · registro com link, forma inválida ou origem divergente é RETRO_STORE_UNTRUSTED', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  const corrupt = scenario(t);
  await prepare(module, corrupt);
  for (const file of Object.keys(tree(storeDirectory(corrupt.home))))
    fs.writeFileSync(path.join(storeDirectory(corrupt.home), file), '{');
  const broken = await status(module, corrupt);
  assert.equal(broken.status, 'blocked');
  assert.equal(broken.error, 'RETRO_STORE_UNTRUSTED');

  const moved = scenario(t);
  await prepare(module, moved);
  const [record] = records(moved.home);
  assert.ok(record, 'registro preparado');
  for (const [file, text] of Object.entries(tree(storeDirectory(moved.home)))) {
    if (text.includes(record.key)) fs.writeFileSync(path.join(storeDirectory(moved.home), file),
      JSON.stringify({ ...JSON.parse(text), origin: { ...record.origin, proposal: 'P-9' } }));
  }
  const diverged = await status(module, moved);
  assert.equal(diverged.error, 'RETRO_STORE_UNTRUSTED');

  const linked = scenario(t);
  const outside = path.join(linked.base, 'fora');
  fs.mkdirSync(outside);
  fs.mkdirSync(path.join(linked.home, '.config'));
  fs.symlinkSync(outside, path.join(linked.home, '.config', 'fabrica'), 'junction');
  const redirected = await prepare(module, linked);
  assert.equal(redirected.status, 'blocked');
  assert.equal(redirected.error, 'RETRO_STORE_UNTRUSTED');
  assert.deepEqual(tree(outside), {}, 'nada gravado pelo redirecionamento');
});

// ---------------------------------------------------------------------------
// Label, incerteza, reconciliação e concorrência

async function lostAlfa(t, create = 'lost') {
  const module = await loadRetroIssues();
  const s = scenario(t);
  await prepare(module, s);
  const clock = fakeClock();
  const github = fakeGitHub({ clock, create });
  const first = await publish(module, s, 'P-1', { github, operator: fakeOperator(), clock });
  return { module, s, clock, github, first };
}

test('incerteza · resposta perdida fica UNKNOWN e a reconciliação confirma sem nova criação', async t => {
  trapFetch(t);
  const { module, s, clock, github, first } = await lostAlfa(t);
  assert.equal(first.status, 'blocked');
  assert.equal(first.error, 'RETRO_RESULT_UNKNOWN');
  assert.deepEqual(itemOf(first, 'P-1'), { proposal: 'P-1', state: 'UNKNOWN', code: 'RETRO_RESULT_UNKNOWN', preview: null, issue: null });
  assert.equal(recordOf(s.home, s.root, 'P-1')?.state, 'UNKNOWN');
  const calls = s.current.calls.length;
  const operator = fakeOperator();
  const second = await publish(module, s, 'P-1', { github, operator, clock });
  assert.deepEqual(itemOf(second, 'P-1'), { proposal: 'P-1', state: 'CONFIRMED', code: null, preview: null,
    issue: { number: 42, url: 'https://github.com/alfa-org/alfa/issues/42' } });
  assert.equal(second.status, 'ok');
  assert.equal(github.writes().length, 1, 'um único pedido de criação');
  assert.deepEqual(operator.names(), ['channel', 'authorizeRead']);
  assert.equal(s.current.calls.length, calls, 'reconciliação sem leitura atual');
});

test('incerteza · zero, várias, PR, marcador copiado, autor diferente e página incompleta mantêm UNKNOWN', async t => {
  trapFetch(t);
  for (const [label, change] of [
    ['zero', state => { state.issues = []; }],
    ['várias', state => { state.issues.push({ ...state.issues[0], number: 43, url: 'https://github.com/alfa-org/alfa/issues/43' }); }],
    ['PR', state => { state.issues[0].isPullRequest = true; }],
    ['marcador copiado', state => { state.issues[0].title = 'Outro título com o mesmo marcador'; }],
    ['autor diferente', state => { state.issues[0].author = 'outro-ator'; }],
    ['criada antes da janela', state => { state.issues[0].createdAt = '2026-12-21T11:00:00.000Z'; }],
    ['página incompleta', state => { state.pages = (page, items) => {
      if (page === 1) return { items, next: true };
      throw Object.assign(new Error('NETWORK'), { code: 'NETWORK' });
    }; }],
  ]) {
    const { module, s, clock, github } = await lostAlfa(t);
    change(github.state);
    const stored = tree(s.home);
    const result = await publish(module, s, 'P-1', { github, operator: fakeOperator(), clock });
    assert.equal(result.status, 'blocked', label);
    assert.equal(result.error, 'RETRO_RESULT_UNKNOWN', label);
    assert.deepEqual(itemOf(result, 'P-1'), { proposal: 'P-1', state: 'UNKNOWN', code: 'RETRO_RESULT_UNKNOWN', preview: null, issue: null }, label);
    assert.equal(github.writes().length, 1, `${label}: nenhum segundo pedido`);
    assert.deepEqual(tree(s.home), stored, `${label}: sem gravar`);
  }
});

test('incerteza · depois da mudança da árvore e do remoto, reconcilia só no destino congelado de Alfa', async t => {
  trapFetch(t);
  for (const create of ['lost', 'omitLabel']) {
    const { module, s, clock, github, first } = await lostAlfa(t, create);
    assert.equal(itemOf(first, 'P-1')?.state, create === 'lost' ? 'UNKNOWN' : 'PARTIAL', `${create}: estado inicial`);
    if (create === 'omitLabel') github.state.issues[0].labels = [LABEL];
    s.current.code = 'RETRO_DELIVERY_UNVERIFIED';
    writeRemotes(s.root, { origin: BETA });
    fs.writeFileSync(path.join(s.root, 'evidencia.txt'), 'Outra revisão da árvore.\n');
    const calls = s.current.calls.length;
    const before = github.calls.length;
    const operator = fakeOperator();
    const result = await publish(module, s, 'P-1', { github, operator, clock });
    assert.deepEqual(itemOf(result, 'P-1'), { proposal: 'P-1', state: 'CONFIRMED', code: null, preview: null,
      issue: { number: 42, url: 'https://github.com/alfa-org/alfa/issues/42' } }, create);
    assert.equal(s.current.calls.length, calls, `${create}: sem leitura atual`);
    assert.deepEqual(operator.names(), ['channel', 'authorizeRead'], `${create}: sem nova aprovação`);
    assert.deepEqual(operator.calls[1][1], { host: 'github.com', owner: 'alfa-org', repo: 'alfa', proposal: 'P-1' });
    assert.deepEqual([...new Set(github.calls.slice(before).map(([, args]) => args?.owner).filter(Boolean))], ['alfa-org']);
    assert.equal(github.writes().length, 1);
  }
  const { module, s, clock, github } = await lostAlfa(t);
  github.state.issues = [];
  s.current.code = 'RETRO_DELIVERY_UNVERIFIED';
  writeRemotes(s.root, { origin: BETA });
  const stored = tree(s.home);
  const result = await publish(module, s, 'P-1', { github, operator: fakeOperator(), clock });
  assert.equal(itemOf(result, 'P-1')?.state, 'UNKNOWN');
  assert.equal(result.error, 'RETRO_RESULT_UNKNOWN');
  assert.deepEqual(tree(s.home), stored);
});

test('label · omitida depois da criação fica PARTIAL com o número e confirma após reparo', async t => {
  trapFetch(t);
  const { module, s, clock, github, first } = await lostAlfa(t, 'omitLabel');
  const issue = { number: 42, url: 'https://github.com/alfa-org/alfa/issues/42' };
  assert.equal(first.status, 'blocked');
  assert.equal(first.error, 'LABEL_REPAIR_REQUIRED');
  assert.deepEqual(itemOf(first, 'P-1'), { proposal: 'P-1', state: 'PARTIAL', code: 'LABEL_REPAIR_REQUIRED', preview: null, issue });
  const still = await publish(module, s, 'P-1', { github, operator: fakeOperator(), clock });
  assert.deepEqual(itemOf(still, 'P-1'), { proposal: 'P-1', state: 'PARTIAL', code: 'LABEL_REPAIR_REQUIRED', preview: null, issue });
  github.state.issues[0].labels = [LABEL];
  const operator = fakeOperator();
  const repaired = await publish(module, s, 'P-1', { github, operator, clock });
  assert.deepEqual(itemOf(repaired, 'P-1'), { proposal: 'P-1', state: 'CONFIRMED', code: null, preview: null, issue });
  assert.equal(github.writes().length, 1);
  assert.equal(operator.names().includes('approve'), false);
  assert.deepEqual(github.unexpected, []);
});

test('incerteza · status lista as ocorrências reservadas mesmo quando a entrega atual não confere', async t => {
  trapFetch(t);
  const { module, s } = await lostAlfa(t);
  s.current.code = 'RETRO_DELIVERY_UNVERIFIED';
  const stored = tree(s.home);
  for (const call of [status, prepare]) {
    const result = await call(module, s);
    assert.equal(result.status, 'blocked');
    assert.equal(result.error, 'RETRO_DELIVERY_UNVERIFIED');
    assert.deepEqual(result.items, [{ proposal: 'P-1', state: 'UNKNOWN', code: 'RETRO_RESULT_UNKNOWN', preview: null, issue: null }]);
  }
  assert.deepEqual(tree(s.home), stored);
});

test('concorrência · duas publicações simultâneas fazem um único createIssue', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  const s = scenario(t);
  await prepare(module, s);
  const clock = fakeClock();
  const github = fakeGitHub({ clock });
  let arrived = 0;
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const approve = async () => {
    if (++arrived === 2) release();
    await Promise.race([gate, new Promise(resolve => setTimeout(resolve, 200))]);
    return true;
  };
  const results = await Promise.all([1, 2].map(() =>
    publish(module, s, 'P-1', { github, operator: fakeOperator({ approve }), clock })));
  assert.equal(github.writes().length, 1);
  assert.ok(results.some(result => itemOf(result, 'P-1')?.state === 'CONFIRMED'));
  assert.equal(recordOf(s.home, s.root, 'P-1')?.state, 'CONFIRMED');
});

// ---------------------------------------------------------------------------
// Entrega intacta

test('entrega intacta · revisão, decisão, análise e alvo idênticos antes e depois das operações', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  const s = scenario(t);
  const value = structuredClone(s.value);
  const target = tree(s.root);
  const clock = fakeClock();
  const github = fakeGitHub({ clock });
  for (const [label, run] of [
    ['prepare', () => prepare(module, s)],
    ['status', () => status(module, s)],
    ['publish', () => publish(module, s, 'P-1', { github, operator: fakeOperator(), clock })],
    ['publish repetido', () => publish(module, s, 'P-1', { github, operator: fakeOperator(), clock })],
  ]) {
    const result = await run();
    assert.notEqual(result.error, 'RETRO_REQUEST_INVALID', label);
    assert.deepEqual(s.current.value, value, `${label}: decisão e análise intactas`);
    assert.deepEqual(tree(s.root), target, `${label}: alvo sem arquivo deste fluxo`);
  }
  assert.equal(recordOf(s.home, s.root, 'P-1')?.state, 'CONFIRMED');
});

// ---------------------------------------------------------------------------
// Adaptador GitHub com fetch dublê

const ADAPTER_CREDENTIAL = 'credencial-ficticia-adaptador';
const repoBody = { id: 101, full_name: 'alfa-org/alfa', visibility: 'public', archived: false, fork: false, has_issues: true };
const issueBody = (number = 42, extra = {}) => ({
  number, html_url: `https://github.com/alfa-org/alfa/issues/${number}`, title: 'Título', body: 'Corpo',
  labels: [{ name: LABEL }], user: { login: ACTOR }, created_at: '2026-12-21T12:00:00.000Z', ...extra,
});
const codeOf = error => error?.code ?? null;

async function adapter(t, answers, call) {
  const trap = trapFetch(t);
  const { createGitHubIssues } = await loadGitHubIssues();
  const fetch = fakeFetch(answers);
  const client = createGitHubIssues({ host: 'github.com', credential: ADAPTER_CREDENTIAL, fetch });
  let result;
  let error = null;
  try { result = await call(client); } catch (failure) { error = failure; }
  assert.equal(trap.calls, 0, 'nenhum fetch real');
  assert.equal(fetch.overflow, 0, 'nenhuma chamada além da lista');
  for (const { url, init } of fetch.calls) {
    assert.ok(url.startsWith('https://api.github.com/'), url);
    assert.equal(url.includes(ADAPTER_CREDENTIAL), false);
    assert.equal(init.redirect, 'error');
    assert.ok(init.signal instanceof AbortSignal && !init.signal.aborted, 'signal ativo');
    const headers = new Headers(init.headers);
    assert.equal(headers.get('authorization'), `Bearer ${ADAPTER_CREDENTIAL}`);
    assert.equal(headers.get('accept'), 'application/vnd.github+json');
    assert.equal(headers.get('user-agent'), 'fabrica-retro-issues');
    assert.equal(String(init.body ?? '').includes(ADAPTER_CREDENTIAL), false);
  }
  assert.equal(String(error?.message ?? '').includes(ADAPTER_CREDENTIAL), false);
  assert.equal(JSON.stringify(result ?? null).includes(ADAPTER_CREDENTIAL), false);
  return { result, error, fetch };
}

test('adaptador · host diferente, credencial vazia e parâmetros fora da forma recusam sem chamar fetch', async t => {
  const trap = trapFetch(t);
  const { createGitHubIssues } = await loadGitHubIssues();
  const fetch = fakeFetch([]);
  for (const options of [{ host: 'gitlab.com', credential: 'x' }, { host: 'github.com', credential: '' }, { host: 'github.com' }]) {
    let error = null;
    try { createGitHubIssues({ ...options, fetch }); } catch (failure) { error = failure; }
    assert.equal(codeOf(error), 'INVALID_REQUEST', JSON.stringify(options.host));
  }
  const client = createGitHubIssues({ host: 'github.com', credential: ADAPTER_CREDENTIAL, fetch });
  for (const call of [
    () => client.getRepository({ owner: 'alfa org', repo: 'alfa' }),
    () => client.getIssue({ owner: 'alfa-org', repo: 'alfa', number: 0 }),
    () => client.listIssues({ owner: 'alfa-org', repo: 'alfa', label: LABEL, since: '2026-12-21T11:55:00.000Z', page: 11 }),
  ]) {
    let error = null;
    try { await call(); } catch (failure) { error = failure; }
    assert.equal(codeOf(error), 'INVALID_REQUEST');
  }
  assert.equal(fetch.calls.length, 0);
  assert.equal(trap.calls, 0);
});

test('adaptador · seis métodos com pedidos e conversões do contrato', async t => {
  let r = await adapter(t, [{ body: repoBody }], client => client.getRepository({ owner: 'alfa-org', repo: 'alfa' }));
  assert.deepEqual(r.result, { id: 101, fullName: 'alfa-org/alfa', visibility: 'public', archived: false, fork: false, hasIssues: true });
  assert.equal(r.fetch.calls[0].url, 'https://api.github.com/repos/alfa-org/alfa');
  assert.equal(r.fetch.calls[0].init.method, 'GET');
  r = await adapter(t, [{ body: { login: ACTOR } }], client => client.getActor());
  assert.deepEqual(r.result, { login: ACTOR });
  assert.equal(r.fetch.calls[0].url, 'https://api.github.com/user');
  r = await adapter(t, [{ body: { name: LABEL } }], client => client.getLabel({ owner: 'alfa-org', repo: 'alfa', name: LABEL }));
  assert.deepEqual(r.result, { name: LABEL });
  assert.equal(r.fetch.calls[0].url, 'https://api.github.com/repos/alfa-org/alfa/labels/' + encodeURIComponent(LABEL));
  r = await adapter(t, [{ status: 404, body: { message: 'Not Found' } }], client => client.getLabel({ owner: 'alfa-org', repo: 'alfa', name: LABEL }));
  assert.equal(r.error, null);
  assert.equal(r.result, null);
  r = await adapter(t, [{ status: 201, body: { number: 42, html_url: 'https://github.com/ALFA-ORG/alfa/issues/42' } }],
    client => client.createIssue({ owner: 'alfa-org', repo: 'alfa', title: 'T', body: 'B', labels: [LABEL] }));
  assert.equal(r.error, null, 'html_url sem distinção de caixa em OWNER/REPO');
  assert.equal(r.result?.number, 42);
  assert.equal(r.result?.url?.toLowerCase(), 'https://github.com/alfa-org/alfa/issues/42');
  assert.equal(r.fetch.calls[0].init.method, 'POST');
  assert.equal(r.fetch.calls[0].url, 'https://api.github.com/repos/alfa-org/alfa/issues');
  assert.deepEqual(JSON.parse(r.fetch.calls[0].init.body), { title: 'T', body: 'B', labels: [LABEL] });
  assert.equal(new Headers(r.fetch.calls[0].init.headers).get('content-type'), 'application/json');
  r = await adapter(t, [{ body: issueBody(42, { body: null }) }], client => client.getIssue({ owner: 'alfa-org', repo: 'alfa', number: 42 }));
  assert.deepEqual(r.result, { number: 42, url: 'https://github.com/alfa-org/alfa/issues/42', title: 'Título', body: '',
    labels: [LABEL], author: ACTOR, createdAt: '2026-12-21T12:00:00.000Z', isPullRequest: false });
  assert.equal(r.fetch.calls[0].url, 'https://api.github.com/repos/alfa-org/alfa/issues/42');
  const pull = issueBody(43, { html_url: 'https://github.com/alfa-org/alfa/pull/43', pull_request: { url: 'x' } });
  r = await adapter(t, [
    { body: [issueBody(), pull], headers: { 'content-type': 'application/json', link: '<https://api.github.com/x?page=2>; rel="next"' } },
    { body: [], headers: { 'content-type': 'application/json' } },
  ], async client => [
    await client.listIssues({ owner: 'alfa-org', repo: 'alfa', label: LABEL, since: '2026-12-21T11:55:00.000Z', page: 1 }),
    await client.listIssues({ owner: 'alfa-org', repo: 'alfa', label: LABEL, since: '2026-12-21T11:55:00.000Z', page: 2 }),
  ]);
  assert.equal(r.error, null);
  assert.deepEqual(r.result.map(page => [page.items.map(item => [item.number, item.isPullRequest]), page.next]),
    [[[[42, false], [43, true]], true], [[], false]]);
  const url = new URL(r.fetch.calls[0].url);
  assert.equal(url.pathname, '/repos/alfa-org/alfa/issues');
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    labels: LABEL, state: 'all', since: '2026-12-21T11:55:00.000Z', per_page: '100', page: '1',
  });
});

test('adaptador · falhas de transporte e HTTP viram os códigos do contrato', async t => {
  const repo = client => client.getRepository({ owner: 'alfa-org', repo: 'alfa' });
  for (const [label, answer, code] of [
    ['TimeoutError', { reject: new DOMException('prazo', 'TimeoutError') }, 'TIMEOUT'],
    ['AbortError', { reject: new DOMException('abortado', 'AbortError') }, 'TIMEOUT'],
    ['TypeError', { reject: new TypeError('falha de rede') }, 'NETWORK'],
    ['401', { status: 401, body: {} }, 'FORBIDDEN'],
    ['403', { status: 403, body: {} }, 'FORBIDDEN'],
    ['404', { status: 404, body: {} }, 'NOT_FOUND'],
    ['429', { status: 429, body: {} }, 'RATE_LIMITED'],
    ['403 sem cota', { status: 403, body: {}, headers: { 'content-type': 'application/json', 'x-ratelimit-remaining': '0' } }, 'RATE_LIMITED'],
    ['500', { status: 500, body: {} }, 'NETWORK'],
    ['503', { status: 503, body: {} }, 'NETWORK'],
    ['corpo não JSON', { body: '<html>' }, 'INVALID_RESPONSE'],
    ['campo ausente', { body: { ...repoBody, id: undefined } }, 'INVALID_RESPONSE'],
    ['id 2 ** 53', { body: { ...repoBody, id: 2 ** 53 } }, 'INVALID_RESPONSE'],
    ['id negativo', { body: { ...repoBody, id: -1 } }, 'INVALID_RESPONSE'],
    ['id texto', { body: { ...repoBody, id: '101' } }, 'INVALID_RESPONSE'],
  ]) {
    const { error } = await adapter(t, [answer], repo);
    assert.equal(codeOf(error), code, label);
  }
  const create = client => client.createIssue({ owner: 'alfa-org', repo: 'alfa', title: 'T', body: 'B', labels: [LABEL] });
  for (const [label, body] of [
    ['number zero', { number: 0, html_url: 'https://github.com/alfa-org/alfa/issues/0' }],
    ['html_url de outro host', { number: 42, html_url: 'https://exemplo.invalid/alfa-org/alfa/issues/42' }],
    ['html_url de outro repositório', { number: 42, html_url: 'https://github.com/beta-org/beta/issues/42' }],
  ]) {
    const { error } = await adapter(t, [{ status: 201, body }], create);
    assert.equal(codeOf(error), 'INVALID_RESPONSE', label);
  }
});

// ---------------------------------------------------------------------------
// CLI real sem canal interativo: exatamente três subprocessos em toda a seleção focal.

test('CLI · prepare sem retrospectiva, publish sem canal e operação desconhecida', t => {
  const { base, home } = sandbox(t);
  const root = project(base, 'alfa', { origin: ALFA });
  const run = openRun(root, 'run-sem-retro');
  run.save({ root, runId: 'run-sem-retro', alignment: { delivery: 'local', route: 'short' } }, 0);
  let spawned = 0;
  const publishHome = path.join(base, 'operador-publicacao');
  fs.mkdirSync(publishHome);
  const cli = (args, profile = home) => {
    spawned++;
    const result = spawnSync(process.execPath, [factoryEntry, 'retro-issues', ...args], {
      cwd: repository, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], timeout: 20000,
      env: { ...process.env, HOME: profile, USERPROFILE: profile },
    });
    const lines = (result.stdout ?? '').trim().split('\n').filter(Boolean);
    let body = null;
    try { body = lines.length === 1 ? JSON.parse(lines[0]) : null; } catch { body = null; }
    return { status: result.status, body, lines };
  };
  const prepared = cli(['prepare', root, 'run-sem-retro']);
  const published = cli(['publish', root, 'run-sem-retro', 'P-1'], publishHome);
  const storeCreated = fs.existsSync(storeDirectory(publishHome));
  const unknown = cli(['apagar', root, 'run-sem-retro']);
  assert.equal(spawned, 3);
  assert.deepEqual([prepared, published, unknown].map(result => [result.body, result.status]), [
    [{ version: 1, operation: 'prepare', status: 'blocked', items: [], error: 'RETRO_ANALYSIS_UNAVAILABLE' }, 1],
    [{ version: 1, operation: 'publish', status: 'blocked', items: [], error: 'RETRO_OPERATOR_CHANNEL_UNAVAILABLE' }, 1],
    [{ version: 1, operation: null, status: 'blocked', items: [], error: 'RETRO_REQUEST_INVALID' }, 1],
  ]);
  assert.equal(storeCreated, false, 'publish sem canal não cria registro');
});

// ---------------------------------------------------------------------------
// Prova complementar de T17: isolamento do registro, destino incerto e decisão exclusiva
// (contrato §18: recomendacoes-da-retrospectiva-isolamento, -destino, -publicacao e -registro).
// AC15, AC16, AC19, AC20 e AC21. Ensaios funcionais sobre os mesmos dublês e diretórios sintéticos.

const UNKNOWN_ITEM = { proposal: 'P-1', state: 'UNKNOWN', code: 'RETRO_RESULT_UNKNOWN', preview: null, issue: null };
const CONFIRMED_ITEM = { proposal: 'P-1', state: 'CONFIRMED', code: null, preview: null,
  issue: { number: 42, url: 'https://github.com/alfa-org/alfa/issues/42' } };
const SKIPPED_ITEM = { proposal: 'P-1', state: 'SKIPPED', code: 'RETRO_CONSENT_REFUSED', preview: null, issue: null };
const untrustedEnvelope = operation => ({ version: 1, operation, status: 'blocked', items: [], error: 'RETRO_STORE_UNTRUSTED' });

function writeConfig(root, text) {
  fs.writeFileSync(path.join(root, '.git', 'config'), '[core]\n\trepositoryformatversion = 0\n' + text);
}
const remoteSection = (name, url) => `[remote "${name}"]\n\turl = ${url}\n\tfetch = +refs/heads/*:refs/remotes/${name}/*\n`;

// Suspende um método do dublê GitHub na entrada, sem relógio: a chamada só prossegue com open().
function held(github, method) {
  let open;
  const opened = new Promise(resolve => { open = resolve; });
  let arrive;
  const arrived = new Promise(resolve => { arrive = resolve; });
  const factory = options => {
    const client = github(options);
    return new Proxy({}, {
      get(_, property) {
        if (property !== method) return client[property];
        return async args => { arrive(); await opened; return client[property](args); };
      },
    });
  };
  return Object.assign(factory, { open, arrived });
}
// Guarda contra espera indefinida; o resultado é afirmado pelo valor, não pelo tempo.
async function reaches(promise, ms = 5000) {
  let timer;
  const result = await Promise.race([promise.then(() => true), new Promise(resolve => { timer = setTimeout(() => resolve(false), ms); })]);
  clearTimeout(timer);
  return result;
}
// Prepare tardio: devolve os arquivos da prévia anterior à reserva por cima do registro.
function restore(home, snapshot) {
  for (const [file, text] of Object.entries(snapshot)) fs.writeFileSync(path.join(storeDirectory(home), file), text);
}

test('isolamento · registro dentro do alvo, contendo o alvo ou sobreposto à distribuição recusa antes de gravar', async t => {
  const trap = trapFetch(t);
  const module = await loadRetroIssues();

  // Registro dentro do alvo: home igual à raiz do alvo.
  const s = scenario(t);
  const inside = { ...s, home: s.root };
  const original = tree(s.root);
  assert.deepEqual(await prepare(module, inside), untrustedEnvelope('prepare'), 'prepare com home=s.root');
  assert.deepEqual(await status(module, inside), untrustedEnvelope('status'), 'status com home=s.root');
  const github = fakeGitHub();
  const operator = fakeOperator();
  assert.deepEqual(await publish(module, inside, 'P-1', { github, operator, clock: fakeClock() }), untrustedEnvelope('publish'));
  assert.deepEqual(operator.names(), ['channel'], 'publish recusa logo depois do canal');
  assert.equal(s.current.calls.length, 0, 'sem leitura atual');
  assert.equal(github.factoryCalls.length, 0, 'sem rede');
  assert.deepEqual(tree(s.root), original, 'alvo sem nenhum byte alterado');

  // Registro dentro de um subdiretório do alvo.
  const nested = scenario(t, { name: 'alfa-perfil' });
  const nestedHome = path.join(nested.root, 'perfil');
  fs.mkdirSync(nestedHome);
  const nestedTree = tree(nested.root);
  assert.deepEqual(await prepare(module, { ...nested, home: nestedHome }), untrustedEnvelope('prepare'), 'perfil dentro do alvo');
  assert.equal(nested.current.calls.length, 0);
  assert.deepEqual(tree(nested.root), nestedTree);

  // Registro contendo o alvo.
  const box = sandbox(t);
  fs.mkdirSync(storeDirectory(box.home), { recursive: true, mode: 0o700 });
  const contained = scenario(t, { box: { base: storeDirectory(box.home), home: box.home } });
  const containedTree = tree(contained.root);
  for (const call of [prepare, status])
    assert.deepEqual(await call(module, contained), untrustedEnvelope(call === prepare ? 'prepare' : 'status'), 'registro contém o alvo');
  assert.equal(contained.current.calls.length, 0);
  assert.deepEqual(tree(contained.root), containedTree);

  // Registro sobreposto à distribuição em execução: home igual à raiz do pacote. Só operações sem escrita.
  const dist = scenario(t);
  const overlapped = { ...dist, home: repository };
  const configBefore = fs.existsSync(path.join(repository, '.config'));
  assert.deepEqual(await status(module, overlapped), untrustedEnvelope('status'), 'registro dentro da distribuição');
  const distOperator = fakeOperator({ read: null, approve: null });
  const distGitHub = fakeGitHub();
  assert.deepEqual(await publish(module, overlapped, 'P-1', { github: distGitHub, operator: distOperator, clock: fakeClock() }),
    untrustedEnvelope('publish'));
  assert.deepEqual(distOperator.names(), ['channel']);
  assert.equal(dist.current.calls.length, 0);
  assert.equal(distGitHub.factoryCalls.length, 0);
  assert.equal(fs.existsSync(path.join(repository, '.config')), configBefore, 'distribuição sem diretório novo');
  assert.equal(trap.calls, 0);
});

test('isolamento · grafias do mesmo alvo usam a raiz canônica nativa, inclusive a caixa no Windows', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  const s = scenario(t);
  const native = fs.realpathSync.native(s.root);
  const alias = path.join(s.base, 'alfa-atalho');
  fs.symlinkSync(s.root, alias, 'junction');
  const spellings = [['atalho', alias]];
  if (process.platform === 'win32') spellings.push(['caixa trocada', path.join(s.base, 'ALFA')]);
  const expectedKey = sha256(JSON.stringify([native, RUN, 'P-1']));
  for (const [label, root] of spellings) {
    const result = envelope(await module.prepareRetroIssues({ root, runId: RUN }, { home: s.home, current: s.current }), 'prepare');
    assert.equal(result.status, 'ok', label);
    assert.equal(itemOf(result, 'P-1')?.state, 'AWAITING_APPROVAL', label);
    const view = envelope(await module.retroIssuesStatus({ root, runId: RUN }, { home: s.home, current: s.current }), 'status');
    assert.deepEqual(view.items, result.items, `${label}: status pela mesma grafia`);
    const stored = records(s.home);
    assert.equal(stored.length, 1, `${label}: uma única ocorrência para as grafias do mesmo diretório`);
    assert.equal(stored[0]?.origin.root, native, `${label}: raiz original real nativa, sem conversão de caixa`);
    assert.equal(stored[0]?.key, expectedKey, `${label}: chave pela raiz nativa`);
  }
  const canonical = await status(module, s);
  assert.equal(itemOf(canonical, 'P-1')?.state, 'AWAITING_APPROVAL');
});

test('destino · origem incerta junto de candidato aceito é RETRO_TARGET_AMBIGUOUS sem authorizeRead nem rede', async t => {
  const trap = trapFetch(t);
  const module = await loadRetroIssues();
  const PORT = 'ssh://git@github.com:22/beta-org/beta.git';
  for (const [label, config] of [
    ['Beta com porta não reconhecida', remoteSection('origin', ALFA) + remoteSection('beta', PORT)],
    ['URL entre aspas', remoteSection('origin', ALFA) + remoteSection('beta', '"https://github.com/beta-org/beta.git"')],
    ['URL credenciada', remoteSection('origin', ALFA) + remoteSection('copia', 'https://usuario:segredo-ficticio@github.com/alfa-org/alfa.git')],
    ['URL com usuário', remoteSection('origin', ALFA) + remoteSection('beta', 'https://usuario@github.com/beta-org/beta.git')],
    ['GitHub em outra caixa', remoteSection('origin', ALFA) + remoteSection('beta', 'https://GitHub.com/beta-org/beta.git')],
    ['seção e chave em outra caixa', remoteSection('origin', ALFA) + `[REMOTE "beta"]\n\tURL = ${PORT}\n`],
    ['sintaxe remote.NOME', remoteSection('origin', ALFA) + '[remote.beta]\n\turl = https://github.com/beta-org/beta.git\n'],
    ['include', remoteSection('origin', ALFA) + '[include]\n\tpath = outra-origem.config\n'],
    ['Include em outra caixa', remoteSection('origin', ALFA) + '[Include]\n\tpath = outra-origem.config\n'],
    ['includeIf', remoteSection('origin', ALFA) + '[includeIf "gitdir:~/beta/"]\n\tpath = beta.config\n'],
    ['insteadOf', remoteSection('origin', ALFA) + '[url "git@github.com:beta-org/"]\n\tinsteadOf = https://github.com/alfa-org/\n'],
    ['pushInsteadOf', remoteSection('origin', ALFA) + '[url "ssh://git@github.com:22/beta-org/"]\n\tpushInsteadOf = https://github.com/alfa-org/\n'],
  ]) {
    const s = scenario(t);
    writeConfig(s.root, config);
    const prepared = await prepare(module, s);
    assert.equal(prepared.status, 'ok', label);
    assert.deepEqual(itemOf(prepared, 'P-1'), { proposal: 'P-1', state: 'PENDING', code: 'RETRO_TARGET_AMBIGUOUS', preview: null, issue: null }, label);
    assert.equal(JSON.stringify(prepared).includes('segredo-ficticio'), false, `${label}: sem ecoar a URL`);
    const github = fakeGitHub();
    const operator = fakeOperator();
    const published = await publish(module, s, 'P-1', { github, operator, clock: fakeClock() });
    pendingAfterPublish(published, 'P-1', 'RETRO_TARGET_AMBIGUOUS');
    assert.equal(operator.names().includes('authorizeRead'), false, `${label}: sem authorizeRead`);
    assert.equal(github.factoryCalls.length, 0, `${label}: sem rede`);
    assert.equal(JSON.stringify(published).includes('segredo-ficticio'), false, label);
    assert.deepEqual(tree(path.join(s.root, '.git')), { config: '[core]\n\trepositoryformatversion = 0\n' + config }, `${label}: .git intacto`);
  }
  for (const [label, config] of [
    ['única origem com porta', remoteSection('origin', PORT)],
    ['única URL entre aspas', remoteSection('origin', '"https://github.com/alfa-org/alfa.git"')],
    ['só include', '[include]\n\tpath = outra-origem.config\n'],
  ]) {
    const s = scenario(t);
    writeConfig(s.root, config);
    fs.writeFileSync(path.join(s.root, '.git', 'outra-origem.config'), remoteSection('origin', ALFA));
    assert.deepEqual(itemOf(await prepare(module, s), 'P-1'),
      { proposal: 'P-1', state: 'PENDING', code: 'RETRO_TARGET_UNRESOLVED', preview: null, issue: null }, label);
  }
  const other = scenario(t);
  writeConfig(other.root, remoteSection('origin', ALFA) + remoteSection('gitlab', 'https://gitlab.com/beta-org/beta.git'));
  assert.equal(itemOf(await prepare(module, other), 'P-1')?.state, 'AWAITING_APPROVAL', 'outro host reconhecível segue ignorado');
  assert.equal(trap.calls, 0);
});

test('decisão exclusiva · recusa tardia depois de outro publicador confirmar ou reservar não devolve SKIPPED falso', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();

  // Outro publicador conclui a criação durante approve da recusa.
  const s = scenario(t);
  await prepare(module, s);
  const clock = fakeClock();
  const github = fakeGitHub({ clock });
  let winner = null;
  const late = await publish(module, s, 'P-1', { github, clock, operator: fakeOperator({ approve: async () => {
    winner = await publish(module, s, 'P-1', { github, operator: fakeOperator(), clock });
    return false;
  } }) });
  assert.deepEqual(winner?.items, [CONFIRMED_ITEM], 'o publicador que aprovou confirma');
  assert.deepEqual(late, { version: 1, operation: 'publish', status: 'ok', error: null, items: [CONFIRMED_ITEM] },
    'a recusa tardia apresenta a decisão vencedora');
  assert.equal(github.writes().length, 1);
  assert.equal(recordOf(s.home, s.root, 'P-1')?.state, 'CONFIRMED');
  assert.equal(recordOf(s.home, s.root, 'P-1')?.decision, 'approved');

  // Outro publicador reservou e está suspenso na entrada de createIssue durante approve da recusa.
  const r = scenario(t);
  await prepare(module, r);
  const rClock = fakeClock();
  const base = fakeGitHub({ clock: rClock });
  const gated = held(base, 'createIssue');
  let running = null;
  let reserved = false;
  const refused = await publish(module, r, 'P-1', { github: base, clock: rClock, operator: fakeOperator({ approve: async () => {
    running = publish(module, r, 'P-1', { github: gated, operator: fakeOperator(), clock: rClock });
    reserved = await reaches(gated.arrived);
    return false;
  } }) });
  gated.open();
  const finished = await running;
  assert.equal(reserved, true, 'o outro publicador chegou a createIssue depois da reserva');
  assert.deepEqual(refused, { version: 1, operation: 'publish', status: 'blocked', error: 'RETRO_RESULT_UNKNOWN', items: [UNKNOWN_ITEM] },
    'a recusa tardia sai no estado e no código registrados');
  assert.deepEqual(finished?.items, [CONFIRMED_ITEM]);
  assert.equal(base.writes().length, 1);
  assert.equal(recordOf(r.home, r.root, 'P-1')?.state, 'CONFIRMED');
  assert.equal([refused, finished].filter(result => result.status === 'ok' && itemOf(result, 'P-1')?.state === 'SKIPPED').length, 0,
    'nunca dois sucessos por decisões incompatíveis');
});

test('decisão exclusiva · aprovação tardia depois de recusa registrada apresenta a recusa sem criar', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  const s = scenario(t);
  await prepare(module, s);
  const preview = tree(storeDirectory(s.home));
  const clock = fakeClock();
  const github = fakeGitHub({ clock });
  let first = null;
  const approved = await publish(module, s, 'P-1', { github, clock, operator: fakeOperator({ approve: async () => {
    first = await publish(module, s, 'P-1', { github, operator: fakeOperator({ approve: false }), clock });
    return true;
  } }) });
  assert.deepEqual(first?.items, [SKIPPED_ITEM]);
  assert.deepEqual(approved, { version: 1, operation: 'publish', status: 'ok', error: null, items: [SKIPPED_ITEM] },
    'processos concorrentes apresentam a mesma decisão vencedora');
  assert.equal(github.writes().length, 0, 'nenhum createIssue depois da recusa');

  // A recusa prevalece sobre uma prévia restaurada por prepare tardio.
  restore(s.home, preview);
  assert.deepEqual((await status(module, s)).items, [SKIPPED_ITEM], 'status mantém a recusa');
  const operator = fakeOperator();
  const again = await publish(module, s, 'P-1', { github, operator, clock });
  assert.deepEqual(again.items, [SKIPPED_ITEM]);
  assert.deepEqual(operator.names(), ['channel'], 'recusa não é reapresentada');
  assert.equal(github.writes().length, 0);
  assert.equal(recordOf(s.home, s.root, 'P-1')?.decision, 'refused');
});

test('decisão exclusiva · interrupção depois da reserva e prévia tardia preservam a intenção e a recuperação por leitura', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  const s = scenario(t);
  await prepare(module, s);
  const preview = tree(storeDirectory(s.home));
  const clock = fakeClock();
  const github = fakeGitHub({ clock, create: 'lost' });
  const gated = held(github, 'createIssue');
  const running = publish(module, s, 'P-1', { github: gated, operator: fakeOperator(), clock });
  const reserved = await reaches(gated.arrived);
  let during = null;
  let afterLate = null;
  if (reserved) {
    during = await status(module, s);
    restore(s.home, preview);
    afterLate = await status(module, s);
  }
  gated.open();
  const interrupted = await running;
  assert.equal(reserved, true, 'publicação suspensa na entrada de createIssue');
  assert.deepEqual(during?.items, [UNKNOWN_ITEM], 'status lista a reserva em andamento');
  assert.deepEqual(afterLate?.items, [UNKNOWN_ITEM], 'prévia tardia não oculta a intenção');
  assert.deepEqual(interrupted.items, [UNKNOWN_ITEM]);

  // Depois da interrupção, outra prévia tardia ainda não apaga a identidade congelada.
  restore(s.home, preview);
  assert.deepEqual((await status(module, s)).items, [UNKNOWN_ITEM]);
  const calls = s.current.calls.length;
  const operator = fakeOperator();
  const reconciled = await publish(module, s, 'P-1', { github, operator, clock });
  assert.deepEqual(reconciled, { version: 1, operation: 'publish', status: 'ok', error: null, items: [CONFIRMED_ITEM] },
    'reconciliação só por leitura no destino congelado');
  assert.deepEqual(operator.names(), ['channel', 'authorizeRead'], 'sem nova aprovação');
  assert.equal(s.current.calls.length, calls, 'sem leitura atual');
  assert.equal(github.writes().length, 1, 'um único pedido de criação');
  const record = recordOf(s.home, s.root, 'P-1');
  assert.deepEqual(record?.project, { host: 'github.com', owner: 'alfa-org', repo: 'alfa', id: 101, fullName: 'alfa-org/alfa', visibility: 'public' });
  assert.equal(record?.actor, ACTOR);

  // CONFIRMED nunca retrocede, mesmo com put tardio da prévia.
  restore(s.home, preview);
  assert.deepEqual((await status(module, s)).items, [CONFIRMED_ITEM], 'status mantém CONFIRMED');
  const before = github.calls.length;
  const repeat = fakeOperator();
  assert.deepEqual((await publish(module, s, 'P-1', { github, operator: repeat, clock })).items, [CONFIRMED_ITEM]);
  assert.deepEqual(repeat.names(), ['channel']);
  assert.equal(github.calls.length, before, 'CONFIRMED sem rede');
});

test('decisão exclusiva · escritor antigo que termina tarde não faz CONFIRMED nem o número conhecido retrocederem', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  const s = scenario(t);
  await prepare(module, s);
  const clock = fakeClock();
  const github = fakeGitHub({ clock, create: 'omitLabel' });
  const PARTIAL_ITEM = { proposal: 'P-1', state: 'PARTIAL', code: 'LABEL_REPAIR_REQUIRED', preview: null, issue: CONFIRMED_ITEM.issue };
  const ok = { version: 1, operation: 'publish', status: 'ok', error: null, items: [CONFIRMED_ITEM] };

  // Bytes do registro durante a reserva, com a publicação suspensa na entrada de createIssue.
  const gated = held(github, 'createIssue');
  const running = publish(module, s, 'P-1', { github: gated, operator: fakeOperator(), clock });
  const reserved = await reaches(gated.arrived);
  const reservation = reserved ? tree(storeDirectory(s.home)) : {};
  gated.open();
  const partial = await running;
  assert.equal(reserved, true, 'publicação suspensa na entrada de createIssue');
  assert.deepEqual(partial, { version: 1, operation: 'publish', status: 'blocked', error: 'LABEL_REPAIR_REQUIRED', items: [PARTIAL_ITEM] });
  const partialBytes = tree(storeDirectory(s.home));

  // Escritor antigo que leu a reserva termina tarde: o número conhecido não se perde.
  restore(s.home, reservation);
  assert.deepEqual((await status(module, s)).items, [PARTIAL_ITEM], 'PARTIAL com número não volta a UNKNOWN');

  // Reparo manual da label e confirmação só por leitura.
  github.state.issues[0].labels = [LABEL];
  const operator = fakeOperator();
  assert.deepEqual(await publish(module, s, 'P-1', { github, operator, clock }), ok, 'confirma após o reparo');
  assert.deepEqual(operator.names(), ['channel', 'authorizeRead'], 'sem nova aprovação');

  // Reconciliador ou publicador antigo grava tarde os bytes anteriores por cima dos nomes que gravou.
  for (const [label, snapshot] of [['PARTIAL tardio', partialBytes], ['reserva tardia', reservation]]) {
    restore(s.home, snapshot);
    assert.deepEqual((await status(module, s)).items, [CONFIRMED_ITEM], `${label}: status mantém CONFIRMED`);
    const before = github.calls.length;
    const repeat = fakeOperator();
    assert.deepEqual(await publish(module, s, 'P-1', { github, operator: repeat, clock }), ok, `${label}: publish mantém CONFIRMED`);
    assert.deepEqual(repeat.names(), ['channel'], `${label}: sem leitura nem aprovação`);
    assert.equal(github.calls.length, before, `${label}: CONFIRMED sem rede`);
  }
  assert.equal(github.writes().length, 1, 'um único pedido de criação');
  assert.deepEqual(github.unexpected, []);
});

test('destino · continuação de linha em URL de outro remoto impede autorização', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  for (const newline of ['\n', '\r\n']) {
    const s = scenario(t);
    writeConfig(s.root, remoteSection('origin', ALFA) +
      remoteSection('beta', 'https://git\\' + newline + 'hub.com/beta-org/beta.git'));
    const operator = fakeOperator();
    const github = fakeGitHub();
    const result = await prepare(module, s);
    assert.equal(itemOf(result, 'P-1').code, 'RETRO_TARGET_AMBIGUOUS');
    pendingAfterPublish(await publish(module, s, 'P-1', { github, operator, clock: fakeClock() }), 'P-1', 'RETRO_TARGET_AMBIGUOUS');
    assert.deepEqual(operator.names(), ['channel']);
    assert.equal(github.factoryCalls.length, 0);
  }
});

test('texto público · endereços sem esquema não chegam à prévia', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  for (const [field, value] of [
    ['action', 'Consultar www.exemplo.invalid antes de importar'],
    ['success_criterion', 'Leia (WWW.exemplo.invalid).'],
    ['action', 'Abrir exemplo.invalid para conferir o resultado'],
  ]) {
    const s = scenario(t, { proposals: root => [proposalOf(root, 'P-1', ACTION, { [field]: value })] });
    const result = await prepare(module, s);
    assert.deepEqual(itemOf(result, 'P-1'), { proposal: 'P-1', state: 'PENDING', code: 'RETRO_REVIEW_REQUIRED', preview: null, issue: null });
    const operator = fakeOperator();
    const github = fakeGitHub();
    pendingAfterPublish(await publish(module, s, 'P-1', { operator, github, clock: fakeClock() }), 'P-1', 'RETRO_REVIEW_REQUIRED');
    assert.deepEqual(operator.names(), ['channel']);
    assert.equal(github.factoryCalls.length, 0);
  }
});

for (const limit of [7, 0]) {
  test('reserva · primeira gravação limitada a ' + limit + ' bytes não publica uma intenção truncada', async t => {
    trapFetch(t);
    const module = await loadRetroIssues();
    const s = scenario(t);
    await prepare(module, s);
    const github = fakeGitHub();
    const write = fs.writeSync;
    let intercepted = false;
    const operator = fakeOperator({ approve() {
      fs.writeSync = (fd, data, ...args) => {
        if (intercepted) return write(fd, data, ...args);
        intercepted = true;
        return write(fd, Buffer.from(data), 0, limit);
      };
      return true;
    } });
    let result;
    try { result = await publish(module, s, 'P-1', { operator, github, clock: fakeClock() }); }
    finally { fs.writeSync = write; }
    assert.equal(intercepted, true);
    assert.equal(github.writes().length, limit ? 1 : 0);
    assert.equal(result.error, limit ? null : 'RETRO_STORE_UNTRUSTED');
    const view = await status(module, s);
    assert.equal(itemOf(view, 'P-1').state, limit ? 'CONFIRMED' : 'AWAITING_APPROVAL');
    assert.equal(fs.readdirSync(storeDirectory(s.home)).some(name => name.startsWith('.tmp-')), false);
  });
}

test('rede · o adaptador cancela a próxima consulta com o saldo de 100 ms', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  const s = scenario(t);
  await prepare(module, s);
  const clock = fakeClock();
  const operator = fakeOperator();
  const responses = fakeFetch([{ body: repoBody }, { body: { login: ACTOR } }]);
  const timeout = AbortSignal.timeout;
  let cancelled = false;
  try {
    AbortSignal.timeout = ms => ms === 100 ? AbortSignal.abort(new DOMException('fim', 'TimeoutError')) : new AbortController().signal;
    globalThis.fetch = async (url, init) => {
      if (responses.calls.length === 2) {
        cancelled = init.signal.aborted;
        throw new DOMException('fim', 'TimeoutError');
      }
      clock.advance(9950);
      return responses(url, init);
    };
    const result = await publish(module, s, 'P-1', { operator, clock });
    pendingAfterPublish(result, 'P-1', 'RETRO_NETWORK_FAILED');
    assert.equal(responses.calls.length, 2);
    assert.equal(cancelled, true);
    assert.equal(operator.names().includes('approve'), false);
  } finally { AbortSignal.timeout = timeout; }
});

test('destino · aspas internas e barras invertidas deixam a origem incerta', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  for (const url of ['https://git"hub".com/beta-org/beta.git', 'git@gi""thub.com:beta-org/beta.git', 'C:\\\\repos\\\\beta']) {
    const s = scenario(t);
    writeConfig(s.root, remoteSection('origin', ALFA) + remoteSection('beta', url));
    const github = fakeGitHub();
    const operator = fakeOperator();
    assert.equal(itemOf(await prepare(module, s), 'P-1').code, 'RETRO_TARGET_AMBIGUOUS');
    pendingAfterPublish(await publish(module, s, 'P-1', { github, operator }), 'P-1', 'RETRO_TARGET_AMBIGUOUS');
    assert.deepEqual(operator.names(), ['channel']);
    assert.equal(github.factoryCalls.length, 0);
  }
});

test('propostas · controles Unicode são recusados antes da prévia e da leitura remota', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  for (const id of ['P\u202e1', 'P\u20281', 'P\u20291', 'P\u009b1']) {
    const s = scenario(t, { proposals: root => [proposalOf(root, id)] });
    const operator = fakeOperator();
    const github = fakeGitHub();
    assert.equal(module.parseRetroIssuesArgs(['publish', s.root, RUN, id]).ok, false);
    assert.equal((await publish(module, s, id, { operator, github })).error, 'RETRO_REQUEST_INVALID');
    assert.deepEqual(operator.names(), ['channel']);
    assert.equal(github.factoryCalls.length, 0);
    assert.equal((await prepare(module, s)).error, 'RETRO_DELIVERY_UNVERIFIED');
  }
});

test('incerteza · número conhecido exige o conteúdo e a data da intenção original', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  const s = scenario(t);
  await prepare(module, s);
  const clock = fakeClock();
  const github = fakeGitHub({ clock, fail: { getIssue: 'TIMEOUT' } });
  const send = () => publish(module, s, 'P-1', { github, operator: fakeOperator(), clock });
  assert.equal((await send()).error, 'RETRO_RESULT_UNKNOWN');
  const original = structuredClone(github.state.issues[0]);
  assert.equal(recordOf(s.home, s.root, 'P-1').number, original.number);
  const before = tree(s.home);
  delete github.state.fail.getIssue;
  for (const patch of [
    { title: 'Outra recomendação' }, { body: 'Sem marcador' },
    { body: 'Outro texto ' + original.body }, { createdAt: '2026-12-21T11:00:00.000Z' },
  ]) {
    github.state.issues[0] = { ...original, ...patch };
    assert.equal(itemOf(await send(), 'P-1').state, 'UNKNOWN', Object.keys(patch)[0]);
    assert.deepEqual(tree(s.home), before);
  }
  github.state.issues[0] = original;
  assert.equal(itemOf(await send(), 'P-1').state, 'CONFIRMED');
  assert.equal(github.writes().length, 1);
});

test('aprovação · login remoto não pode alterar a apresentação no terminal', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  for (const login of ['pessoa\nDestino falso','usuario\u001b[2J', 'nome\u202eabc', 'abc\u009b2J']) {
    const s = scenario(t);
    await prepare(module, s);
    const operator = fakeOperator();
    const github = fakeGitHub({ actors: [login] });
    const result = await publish(module, s, 'P-1', { github, operator });
    assert.deepEqual(operator.names(), ['channel', 'authorizeRead']);
    pendingAfterPublish(result, 'P-1', 'RETRO_NETWORK_FAILED');
    assert.equal(github.writes().length, 0);
    assert.ok(!JSON.stringify(result).includes(login));
  }
});

for (const [reason, patch] of [
  ['confirmação sem número', { state: 'CONFIRMED', code: null }],
  ['cópia atual nula', null],
  ['confirmação sem recibo', { state: 'CONFIRMED', code: null, ...CONFIRMED_ITEM.issue }],
  ['parcial sem vínculo', { state: 'PARTIAL', code: 'LABEL_REPAIR_REQUIRED' }],
  ['link de outro projeto', { number: 42, url: 'https://github.com/beta-org/beta/issues/42' }],
  ['código divergente', { code: null }],
]) {
  test('registro inconsistente · ' + reason, async t => {
    trapFetch(t);
    const module = await loadRetroIssues();
    const s = scenario(t);
    await prepare(module, s);
    const github = fakeGitHub({ create: 'lost' });
    const pending = await publish(module, s, 'P-1', { github, operator: fakeOperator() });
    assert.deepEqual(pending.items, [UNKNOWN_ITEM]);
    const record = recordOf(s.home, s.root, 'P-1');
    const file = path.join(storeDirectory(s.home), record.key + '.current');
    assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), record);
    fs.writeFileSync(file, JSON.stringify(patch === null ? null : { ...record, ...patch }));
    const before = github.calls.length;
    assert.deepEqual(await status(module, s), untrustedEnvelope('status'));
    assert.deepEqual(await publish(module, s, 'P-1', { github, operator: fakeOperator() }), untrustedEnvelope('publish'));
    assert.equal(github.calls.length, before);
    assert.equal(github.writes().length, 1);
  });
}

test('destino · a raiz Git deve corresponder à árvore do run', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  for (const core of ['[core]\nbare', '[CoRe]\nBaRe = true', '[core]\nbare = 1', '[core]\nworktree = ../beta',
    '[core]\nbare # implícito', '[core]\nbare = yes\nbare = false',
    '[extensions]\nworktreeConfig = true']) {
    const s = scenario(t);
    writeConfig(s.root, core + '\n' + remoteSection('origin', ALFA));
    const github = fakeGitHub();
    const operator = fakeOperator();
    assert.equal(itemOf(await prepare(module, s), 'P-1').code, 'RETRO_TARGET_AMBIGUOUS', core);
    pendingAfterPublish(await publish(module, s, 'P-1', { github, operator }), 'P-1', 'RETRO_TARGET_AMBIGUOUS');
    assert.deepEqual(operator.names(), ['channel']);
    assert.equal(github.factoryCalls.length, 0);
  }
  const valid = scenario(t);
  writeConfig(valid.root, '[core]\nbare = false\n' + remoteSection('origin', ALFA));
  assert.equal(itemOf(await prepare(module, valid), 'P-1').state, 'AWAITING_APPROVAL');
});

test('Retrospectiva retém telefone e documento antes da prévia pública', async t => {
  const trap = trapFetch(t);
  const module = await loadRetroIssues();
  const longPrefix = 'Conferir os resultados da importação de planilhas antes de concluir a revisão do exemplo ';
  assert.ok(longPrefix.length > 80);
  for (const [kind, sample] of [
    ['celular com DDD', '(11) 90000-0000'],
    ['fixo com DDD', '(21) 3000-0000'],
    ['CPF com verificadores inválidos', '123.456.789-00'],
  ]) {
    for (const field of ['action', 'success_criterion']) {
      for (const prefix of ['Conferir o exemplo ', longPrefix]) {
        const label = `${kind} em ${field}, posição ${prefix.length}`;
        const s = scenario(t, { proposals: root => [
          proposalOf(root, 'P-1', ACTION, { [field]: prefix + sample }),
        ] });
        const github = fakeGitHub();
        const operator = fakeOperator({ approve: null });
        const prepared = await prepare(module, s);
        const attempted = await publish(module, s, 'P-1', { github, operator, clock: fakeClock() });

        assert.equal(prepared.status, 'ok', label);
        const item = itemOf(prepared, 'P-1');
        assert.equal(item.code, 'RETRO_REVIEW_REQUIRED', label);
        assert.equal(item.state, 'PENDING', label);
        assert.ok(item.preview === null && item.issue === null, label);
        assert.equal(JSON.stringify([prepared, attempted]).includes(sample), false, label);
        pendingAfterPublish(attempted, 'P-1', 'RETRO_REVIEW_REQUIRED');
        assert.deepEqual(operator.names(), ['channel'], label);
        assert.equal(github.factoryCalls.length, 0, label);
        assert.equal(github.calls.length, 0, label);
        assert.equal(trap.calls, 0, label);
      }
    }
  }
});

test('Retrospectiva retém outras formas de telefone com DDD', async t => {
  const trap = trapFetch(t);
  const module = await loadRetroIssues();
  const longPrefix = 'Conferir os resultados da importação de planilhas antes de concluir a revisão do exemplo ';
  assert.ok(longPrefix.length > 80);
  const code = 'RETRO_REVIEW_REQUIRED';
  const retained = result => {
    const item = itemOf(result, 'P-1');
    return result.items.length === 1 && item?.state === 'PENDING' && item.code === code &&
      item.preview === null && item.issue === null;
  };
  const actual = [];
  const expected = [];
  for (const [kind, sample] of [
    ['nono dígito separado', '(11) 9 0000-0000'],
    ['nono dígito separado sem parênteses', '11 9 0000-0000'],
    ['blocos com ponto', '11.90000.0000'],
    ['fixo com ponto', '(21) 3000.0000'],
    ['celular contínuo', '(11) 900000000'],
    ['fixo contínuo', '(21)30000000'],
  ]) {
    for (const field of ['action', 'success_criterion']) {
      for (const prefix of ['Conferir o exemplo ', longPrefix]) {
        const label = `${kind} em ${field}, posição ${prefix.length}`;
        const s = scenario(t, { proposals: root => [
          proposalOf(root, 'P-1', ACTION, { [field]: prefix + sample }),
        ] });
        const github = fakeGitHub();
        const operator = fakeOperator({ approve: null });
        const prepared = await prepare(module, s);
        const attempted = await publish(module, s, 'P-1', { github, operator, clock: fakeClock() });

        actual.push({
          label,
          prepare: prepared.status === 'ok' && retained(prepared),
          publish: attempted.status === 'blocked' && attempted.error === code && retained(attempted),
          exposed: JSON.stringify([prepared, attempted]).includes(sample),
          operator: operator.names(), clients: github.factoryCalls.length, calls: github.calls.length,
        });
        expected.push({
          label, prepare: true, publish: true, exposed: false,
          operator: ['channel'], clients: 0, calls: 0,
        });
      }
    }
  }
  assert.deepEqual({ cases: actual, fetch: trap.calls }, { cases: expected, fetch: 0 });
});

test('privacidade · versão, data, percentual e número de issue chegam à aprovação', async t => {
  const trap = trapFetch(t);
  const module = await loadRetroIssues();
  const action = 'Validar a versão 0.11.1 em 2026-12-23';
  const criterion = 'Atingir 95% de cobertura na issue 49';
  const s = scenario(t, { proposals: root => [
    proposalOf(root, 'P-1', action, { success_criterion: criterion }),
  ] });
  const item = itemOf(await prepare(module, s), 'P-1');
  assert.equal(item.state, 'AWAITING_APPROVAL');
  assert.equal(item.code, null);
  const marker = markerOf(item.preview.body);
  assert.ok(marker);
  assert.deepEqual(item.preview, { title: action, body: bodyOf(action, criterion, 'alta', marker), labels: [LABEL] });

  const github = fakeGitHub();
  const operator = fakeOperator({ approve: null });
  const result = await publish(module, s, 'P-1', { github, operator, clock: fakeClock() });
  assert.deepEqual(operator.names(), ['channel', 'authorizeRead', 'approve']);
  assert.equal(operator.calls[2][1].body, item.preview.body);
  assert.equal(result.status, 'blocked');
  assert.equal(result.error, 'RETRO_APPROVAL_CANCELLED');
  assert.equal(github.writes().length, 0);
  assert.deepEqual(itemOf(await status(module, s), 'P-1'), item);
  assert.equal(trap.calls, 0);
});

test('privacidade · segurança em inglês retém ação e critério antes de qualquer leitura', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  for (const key of ['action', 'success_criterion']) {
    const s = scenario(t, { proposals: root => [proposalOf(root, 'P-1', ACTION, { [key]: 'Fix critical security flaw in import' })] });
    const github = fakeGitHub();
    const operator = fakeOperator();
    const result = itemOf(await prepare(module, s), 'P-1');
    assert.equal(result.code, 'RETRO_REVIEW_REQUIRED', key);
    assert.equal(result.preview, null);
    pendingAfterPublish(await publish(module, s, 'P-1', { github, operator }), 'P-1', 'RETRO_REVIEW_REQUIRED');
    assert.deepEqual(operator.names(), ['channel']);
    assert.equal(github.factoryCalls.length, 0);
  }
});

test('canal · pipe ou automação recusa publicação antes de resolver qualquer caminho', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  const prior = process.env.CI;
  const calls = [];
  const native = fs.realpathSync.native;
  try {
    process.env.CI = 'true';
    fs.realpathSync.native = root => { calls.push(root); throw Error('sem acesso'); };
    const result = await module.publishRetroIssue({ root: process.cwd(), runId: RUN, proposal: 'P-1' });
    assert.equal(result.error, 'RETRO_OPERATOR_CHANNEL_UNAVAILABLE');
    assert.equal(calls.length, 0);
  } finally {
    fs.realpathSync.native = native;
    if (prior === undefined) delete process.env.CI;
    else process.env.CI = prior;
  }
});

test('origem · caminhos de rede são recusados antes da resolução nativa', async t => {
  trapFetch(t);
  const module = await loadRetroIssues();
  const calls = [];
  const native = fs.realpathSync.native;
  try {
    fs.realpathSync.native = root => { calls.push(root); throw Error('sem acesso'); };
    for (const root of ['\\\\host.invalid\\share', '//host.invalid/share', '\\\\?\\UNC\\host.invalid\\share']) {
      for (const read of [module.prepareRetroIssues, module.retroIssuesStatus]) {
        assert.equal((await read({ root, runId: RUN })).error, 'RETRO_ANALYSIS_UNAVAILABLE');
      }
    }
    assert.equal(calls.length, 0);
  } finally { fs.realpathSync.native = native; }
});

test('concorrência · reconciliação tardia apresenta a confirmação já registrada', async t => {
  trapFetch(t);
  const { module, s, github, clock } = await lostAlfa(t);
  const delayed = held(github, 'listIssues');
  const resume = service => publish(module, s, 'P-1', { github: service, operator: fakeOperator(), clock });
  const late = resume(delayed);
  let winner;
  try {
    assert.ok(await reaches(delayed.arrived));
    winner = await resume(github);
    assert.equal(itemOf(winner, 'P-1').state, 'CONFIRMED');
  } finally { delayed.open(); }
  assert.deepEqual(await late, winner);
  assert.equal(github.writes().length, 1);
});

test('concorrência · falha ou lista vazia tardia preserva a confirmação vencedora', async t => {
  trapFetch(t);
  for (const mode of ['timeout', 'empty']) {
    const { module, s, github, clock } = await lostAlfa(t);
    const delayed = held(github, 'listIssues');
    const resume = service => publish(module, s, 'P-1', { github: service, operator: fakeOperator(), clock });
    const late = resume(delayed);
    let winner;
    try {
      assert.ok(await reaches(delayed.arrived));
      winner = await resume(github);
      assert.equal(itemOf(winner, 'P-1').state, 'CONFIRMED');
      if (mode === 'timeout') github.state.fail.listIssues = 'TIMEOUT';
      else github.state.pages = () => ({ items: [], next: false });
    } finally { delayed.open(); }
    assert.deepEqual(await late, winner, mode);
    assert.equal(github.writes().length, 1);
  }
});
