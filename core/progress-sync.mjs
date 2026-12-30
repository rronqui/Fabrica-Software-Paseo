import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import { dirname, isAbsolute } from 'node:path';
import { isDeepStrictEqual as same } from 'node:util';
import { checkProgressBinding, progressContext, progressDeadline, readProgressPanel, withProgressLock,
  withProgressPanel } from '../adapters/progress.mjs';
import { digest } from './factory-config.mjs';
import { confirmProgressDirectory, progressEvents, progressPlan } from './progress-projection.mjs';
import { realDirectory, resolveListedWorkspace } from './routing-authority.mjs';
import { id } from './routing-schema.mjs';
import { isPortableRunId, monitorStamp, readStampedRun, scopedFile, syncDirectory } from './store.mjs';

const unavailable = 'PROGRESS_UNAVAILABLE';
const conflict = 'PROGRESS_CONFLICT';
const uncertain = 'PROGRESS_UNCONFIRMED';
const invalid = 'PROGRESS_INVALID';
const stale = 'PROGRESS_STALE';
const reasons = new Set([unavailable, conflict, uncertain, invalid, stale, 'PROGRESS_ORIGIN', 'PROGRESS_BLOCKED']);
function requireProof(ok, reason = conflict) {
  if (!ok) throw Error(reason);
}

/** @returns {ProgressResult} */
function failure(error, generation) {
  const reason = reasons.has(error?.message) ? error.message : unavailable;
  return { status: reason === unavailable ? 'unavailable' : 'pending', generation, reason };
}

function identity(path) {
  const stat = fs.lstatSync(path, { bigint: true });
  return [String(stat.dev), String(stat.ino)];
}

// Registro privado na área operacional já validada por readStampedRun.
// A intenção precede o efeito. Uma queda nunca exige regravar a cadeia.
function journal(root, runId, stamp, cut, guard) {
  const { absolute: file, stat } = scopedFile(root, '.factory/runs/' + runId + '/progress.json');
  const dir = dirname(file);
  const edition = cut.edition ?? stamp.identity;
  let data = { version: 2, edition, physical: stamp.identity, generation: null, items: {}, artifacts: [] };
  if (stat) {
    data = JSON.parse(fs.readFileSync(file, 'utf8'));
    // A mesma cadeia de bytes pode ter sido reposta em outra abertura física.
    // Um diário antigo sem prova de posse só é reaproveitável antes do vínculo.
    if (data.version === 1 && data.generation === null && !data.origin && !data.grant && !data.start)
      data = { ...data, version: 2, physical: stamp.identity };
    requireProof(data.version === 2 && data.physical === stamp.identity, conflict);
    requireProof(data.edition === edition && (data.generation === null ||
      Number.isSafeInteger(data.generation) && data.generation >= 1 && data.generation <= stamp.generation &&
      (!cut.edition || data.integrity === cut.frames[data.generation - 1].value.integrity)), invalid);
  }
  function save() {
    guard();
    const temp = file + '.' + randomUUID();
    fs.writeFileSync(temp, JSON.stringify(data), { flag: 'wx', mode: 0o600, flush: true });
    try {
      guard();
      fs.renameSync(temp, file);
      syncDirectory(dir);
    } finally {
      fs.rmSync(temp, { force: true });
    }
  }
  return { data, save };
}

function resolveOrigin(context, binding, prior) {
  requireProof(id(context?.sessionId) && id(context.hostId), 'PROGRESS_ORIGIN');
  const { hostId, sessionId, workspaceId, workspaces, cwd } = context;
  const panelRoot = prior?.panelRoot ?? binding?.panelRoot ?? binding?.root ?? realDirectory(cwd);
  requireProof(panelRoot && (workspaceId || prior || binding), 'PROGRESS_ORIGIN');
  const expected = prior?.workspaceId ?? workspaceId;
  const active = workspaces.filter(row => !row?.background);
  let row;
  try { row = resolveListedWorkspace(active, panelRoot, expected); }
  catch { throw Error('PROGRESS_ORIGIN'); }
  requireProof((!expected || expected === row.workspaceId) && (!workspaceId || workspaceId === row.workspaceId));
  if (!prior && !binding) requireProof(realDirectory(cwd) === realDirectory(panelRoot));
  const panelRootId = identity(panelRoot);
  confirmProgressDirectory(panelRoot, panelRootId);
  const origin = { hostId, sessionId, workspaceId: row.workspaceId, panelRoot, panelRootId };
  requireProof(!prior || same(prior, origin));
  if (binding) {
    requireProof((binding.panelRoot ?? binding.root) === panelRoot);
    if (binding.version === 2) requireProof(same(binding.panelRootId, panelRootId));
  }
  return origin;
}

// Sob a trava do painel, todas as demandas consultam o mesmo registro,
// inclusive quando os alvos estão em outras pastas. A marca é de uso único.
function claimReservation(data, grant, first) {
  if (!grant.ticket || !grant.marker) return;
  const { origin, physical, edition } = data;
  const owner = digest([origin, physical, edition, grant.ticket, grant.title]);
  const path = '.factory/runs/.progress-' + digest(grant.marker);
  const record = scopedFile(origin.panelRoot, path, first);
  requireProof(record);
  if (record.stat) {
    requireProof(record.stat.size === BigInt(owner.length) && fs.readFileSync(record.absolute, 'utf8') === owner);
    return;
  }
  // Nunca recriar uma prova perdida durante a retomada. Uma gravação
  // interrompida deixa conflito em vez de permitir troca de titular.
  requireProof(first);
  fs.writeFileSync(record.absolute, owner, { flag: 'wx', mode: 0o600, flush: true });
  syncDirectory(dirname(record.absolute));
}

function validateBinding(input, root, runId, cut, data) {
  if (input === undefined) return;
  const binding = structuredClone(input);
  if (binding?.version === 2 && binding.edition === 'open') {
    requireProof(cut.snapshot.version === 1 || (data.confirmedOpening && data.grant?.marker));
    binding.edition = cut.edition;
  }
  checkProgressBinding(binding);
  requireProof(binding.root === root && binding.runId === runId);
  if (binding.version === 2) requireProof(binding.edition === cut.edition &&
    same(binding.rootId, cut.snapshot.value.rootId));
  const prior = data.grant ?? data.request;
  if (prior) {
    requireProof(prior.ticket === binding.ticket && prior.title === binding.title && prior.marker === binding.marker);
    requireProof((binding.panelRoot ?? binding.root) === data.origin.panelRoot);
    if (binding.version === 2) requireProof(same(binding.panelRootId, data.origin.panelRootId));
  }
  return binding;
}

function validateArtifact({ id: key, title, path }, panelRoot) {
  requireProof(id(key) && typeof title === 'string' && title.trim() && title.length <= 100 &&
    !/[\p{Cc}\p{Zl}\p{Zp}\[\]\\/]/u.test(title), invalid);
  requireProof(typeof path === 'string' && !isAbsolute(path) && !path.startsWith('-') &&
    path.split(/[\\/]/).every(s => isPortableRunId(s) && !/^\.factory/i.test(s)), invalid);
  requireProof(scopedFile(panelRoot, path.replaceAll('\\', '/'))?.stat, invalid);
  return { id: key, title, path };
}

function queueArtifacts(data, entries) {
  const artifacts = [...data.artifacts];
  for (const entry of entries) {
    const artifact = validateArtifact(entry, data.origin.panelRoot);
    const prior = artifacts.find(a => a.id === artifact.id);
    if (prior) requireProof(same(prior, artifact));
    else artifacts.push(artifact);
  }
  data.artifacts = artifacts;
}

// Na queda da consulta só podemos guardar referências na origem já vinculada.
// A publicação continua exigindo nova confirmação de workspace, painel e arquivo.
function queueOffline(data, entries, current, injected) {
  // A solicitação já passou pela validação da edição e da origem. Ela
  // autoriza guardar a referência local, nunca escrever no painel antes
  // de verificar o ticket e confirmar a reserva na retomada.
  if (!entries?.length || !data.origin || !(data.grant || data.request?.marker)) return;
  const origin = data.origin;
  if (current) {
    requireProof(current.hostId === origin.hostId && current.sessionId === origin.sessionId &&
      (!current.workspaceId || current.workspaceId === origin.workspaceId));
  } else if (!injected) {
    const { PASEO_AGENT_ID, PASEO_WORKSPACE_ID } = process.env;
    requireProof(PASEO_AGENT_ID === origin.sessionId &&
      (!PASEO_WORKSPACE_ID || PASEO_WORKSPACE_ID === origin.workspaceId));
  }
  confirmProgressDirectory(origin.panelRoot, origin.panelRootId);
  queueArtifacts(data, entries);
}

const mark = (edition, key) => '[F' + digest([edition, key]).slice(0, 12) + ']';
const statuses = { working: 'Working', blocked: 'Blocked', not_started: 'Not started', done: 'Done', skipped: 'Skipped' };
function once(panel, marker) {
  // O entregável também exibe o título do ticket pai.
  const references = [...panel.items.values()].filter(row => row.key.startsWith('D') &&
    panel.tickets.some(t => t.title.includes(marker) && row.text.endsWith(', ' + t.title)));
  // O resumo Stuck ecoa o título exato do ticket bloqueado.
  const blocked = panel.tickets.filter(t => t.status === 'Blocked' && t.title.includes(marker));
  const echoed = blocked.length === 1 && panel.stdout.split(/\r?\n/).some(line =>
    line.trimStart().startsWith(blocked[0].title + ' (blocked), since '));
  return panel.stdout.split(marker).length === 2 + references.length + Number(echoed);
}

function verifyPanel(panel, data) {
  const { grant, items } = data;
  requireProof(!panel.free && panel.title === grant.title);
  if (grant.marker) requireProof(once(panel, grant.marker));
  if (grant.ticket) {
    const row = panel.items.get(grant.ticket);
    requireProof(row?.title && (!grant.marker || row.title === 'Fábrica [' + grant.marker + ']'));
    if (grant.ticketTitle) requireProof(row.title === grant.ticketTitle);
    else grant.ticketTitle = row.title;
  }
  for (const { key, title, marker } of Object.values(items)) {
    if (key.startsWith('T')) requireProof(panel.items.get(key)?.title === title && once(panel, marker));
  }
}

function matchItem(panel, { type, marker, title, parent, path }) {
  requireProof(once(panel, marker), uncertain);
  const row = [...panel.items.values()].find(item => item.text.includes(marker));
  requireProof(row?.key.startsWith(type) && (type === 'T' ? row.title === title : row.text.includes(title)), uncertain);
  if (type === 'A') {
    const text = row.text.replace(/ \((?:just now|[^()]+ ago)\)$/u, '');
    requireProof(text === '[' + parent + '] ' + title || text === title + ' --ticket ' + parent, uncertain);
  }
  if (type === 'D') {
    const display = title + ': ' + path + ', ' + panel.items.get(parent)?.title;
    const canonical = value => value.replaceAll('\\', '/');
    requireProof(canonical(row.text) === canonical(display) ||
      row.text === title + ' ' + path + ' --ticket ' + parent, uncertain);
  }
  return row.key;
}

async function publish(call, book, cut, block) {
  const { data, save } = book;
  const { edition, origin, items } = data;
  // O diário precede o efeito. Só desfazer uma intenção nova se a chamada
  // parar antes do transporte. Depois disso, só a releitura pode confirmá-la.
  async function issue(field, value, args) {
    let dispatched = false;
    try {
      return await call(args, {
        prepare() { data[field] = value; save(); },
        onDispatch() { dispatched = true; },
      });
    } finally {
      // O sincronismo grava a pendência e o diário juntos ao sair.
      if (!dispatched) delete data[field];
    }
  }

  const read = async () => readProgressPanel(await call(['show']), origin.panelRoot);
  let panel = await read();
  const shared = data.request;
  if (!data.grant) {
    if (shared) {
      requireProof(!data.start);
      verifyPanel(panel, { grant: shared, items });
      requireProof(!panel.closed && panel.items.get(shared.ticket).status === 'Working');
      claimReservation(data, shared, true);
      data.grant = shared;
    } else {
      const marker = mark(edition, 'panel');
      const title = marker + ' Fábrica · projeto ' + digest(cut.snapshot.value.root ?? edition).slice(0, 6);
      if (!data.start) {
        requireProof(panel.free || panel.closed);
        const before = panel;
        panel = await read();
        requireProof(panel.title === before.title && panel.closed === before.closed && panel.free === before.free);
        await issue('start', title, ['start', title]);
        panel = await read();
      }
      requireProof(data.start === title && panel.title === title && once(panel, marker) && !panel.closed, uncertain);
      data.grant = { title, marker };
      delete data.start;
    }
    verifyPanel(panel, data);
    delete data.request;
    save();
  } else {
    claimReservation(data, data.grant, false);
  }
  const grant = data.grant;
  verifyPanel(panel, data);
  const plan = progressPlan(cut, data.activityAt, block);
  const owns = !grant.ticket;
  const exclusive = () => [...panel.items.keys()].every(key => Object.values(items).some(item => item.key === key));
  if (panel.closed) {
    requireProof(owns && plan.end && data.finish === plan.end && panel.finished.endsWith(': ' + data.finish) &&
      exclusive() && data.artifacts.every(a => items['artifact-' + a.id]));
    return;
  }
  requireProof(!data.finish, uncertain);

  async function refresh() {
    panel = await read();
    verifyPanel(panel, data);
    requireProof(!panel.closed);
  }

  function reconcile(result = undefined) {
    const { name, ...wanted } = data.intent;
    const key = matchItem(panel, wanted);
    if (result !== undefined) {
      const receipt = /^(?:Added|Logged) ([TAD]\d+)(?: on (T\d+))?: /.exec(result);
      requireProof(result === key || (receipt?.[1] === key &&
        (!receipt[2] || receipt[2] === wanted.parent)), uncertain);
    }
    requireProof(!Object.values(items).some(item => item.key === key) && grant.ticket !== key);
    items[name] = { ...wanted, key };
    delete data.intent;
    save();
    return key;
  }

  // Uma retomada pode trazer eventos novos à frente de um entregável antigo.
  // Primeiro localizar o efeito em dúvida, sem reenviar nem mudar o painel.
  if (data.intent) reconcile();

  async function add(name, type, text, command, args, parent = undefined) {
    const marker = mark(edition, name);
    // Em show, reticências no fim do ticket indicam possível truncamento.
    const title = type === 'T' && /(?:…|\.\.\.)$/u.test(text) ?
      text + ' ' + marker : marker + ' ' + text;
    if (items[name]) {
      requireProof(items[name].title === title && items[name].parent === parent);
      return items[name].key;
    }
    requireProof(!panel.stdout.includes(marker));
    const intent = { name, type, marker, title, ...(parent && { parent }), ...(type === 'D' && { path: args[0] }) };
    const result = await issue('intent', intent, [command, 'add', title, ...args, ...(parent ? ['--ticket', parent] : [])]);
    await refresh();
    return reconcile(result);
  }

  async function update(key, status, detail) {
    const row = panel.items.get(key);
    const args = ['ticket', 'update', key];
    if (status && row.status !== statuses[status]) args.push('--status', status);
    if (detail && row.detail !== detail) args.push('--detail', detail);
    if (args.length === 3) return;
    await call(args);
    await refresh();
    const next = panel.items.get(key);
    requireProof(next && (!detail || next.detail === detail) && (!status || next.status === statuses[status]), uncertain);
  }

  // Compatibilidade com a autorização limitada de 0.12 (somente detalhe).
  if (grant.ticket && !grant.marker) {
    await update(grant.ticket, undefined, plan.detail);
    requireProof(!data.artifacts.length, uncertain);
    return;
  }

  const main = grant.ticket ?? await add('root', 'T', 'Coordenação · Fábrica', 'ticket', ['--status', 'working']);
  const terminal = ['Done', 'Skipped'].includes(panel.items.get(main).status);
  if (terminal) requireProof(plan.end);
  const expected = new Set(plan.units.map(unit => 'unit-' + unit.name));
  for (const [name, item] of Object.entries(items)) {
    // O aceite anterior continua no histórico. Só a unidade vigente conta no painel.
    if (name.startsWith('unit-') && !expected.has(name))
      await update(item.key, 'skipped', undefined);
  }
  for (const unit of plan.units) {
    const name = 'unit-' + unit.name;
    const ticket = await add(name, 'T', unit.title, 'ticket', ['--status', unit.status]);
    await update(ticket, unit.status, ['done', 'skipped'].includes(unit.status) ? undefined : unit.detail);
  }
  const blocked = plan.blocked || plan.preventFinish || block;
  if (!terminal) await update(main, blocked ? 'blocked' : 'working', plan.detail);
  for (const { version, text } of progressEvents(cut.frames, data.generation ?? 0))
    await add('event-' + version, 'A', text, 'activity', [], main);
  for (const artifact of data.artifacts) {
    if (!items['artifact-' + artifact.id]) validateArtifact(artifact, origin.panelRoot);
    await add('artifact-' + artifact.id, 'D', artifact.title, 'deliverable', [artifact.path], main);
  }
  requireProof(!data.intent, uncertain);
  if (!plan.end) return;
  requireProof(!plan.preventFinish, 'PROGRESS_BLOCKED');
  await update(main, 'done', undefined);
  if (!owns) return;
  await refresh();
  requireProof(exclusive() && !panel.blocked &&
    panel.tickets.every(row => ['Done', 'Skipped'].includes(row.status)), 'PROGRESS_BLOCKED');
  await issue('finish', plan.end, ['finish', plan.end]);
  panel = await read();
  verifyPanel(panel, data);
  requireProof(panel.closed && panel.finished.endsWith(': ' + plan.end), uncertain);
}

/**
 * @typedef {{id: string, title: string, path: string}} Artifact
 * @typedef {{hostId: string, sessionId: string, cwd: string, workspaceId?: string,
 *   workspaces: {workspaceId: string, cwd: string, background?: boolean}[]}} Context
 * @typedef {{status: 'confirmed'|'pending'|'unavailable', generation: number|null, reason?: string}} ProgressResult
 *
 * Publicar depois da confirmação local. A reserva é conferida antes do
 * despacho e da nova autorização do efeito. A atividade exige observação nova.
 * @param {string} root
 * @param {string} runId
 * @param {{binding?: object, activityAt?: string, artifacts?: Artifact[],
 *   signal?: AbortSignal, timeout?: number, block?: { version:number, integrity:string, reason:'conflict'|'resume'|'clear' },
 *   context?: () => Promise<Context>, transport?: Function}} opts
 * @returns {Promise<ProgressResult>}
 */
export async function syncProgress(root, runId, opts = {}) {
  const controller = new AbortController();
  // A primeira publicação cria e relê vários itens. Em caso de expiração,
  // o próximo sincronismo retoma o diário em vez de reenviar inclusões.
  const budget = Math.min(15000, opts.timeout ?? 15000);
  const deadline = performance.now() + budget;
  const abort = () => controller.abort();
  const timer = setTimeout(abort, budget);
  let generation = null;
  try {
    opts.signal?.throwIfAborted();
    opts.signal?.addEventListener('abort', abort, { once: true });
    requireProof(budget > 0 && isPortableRunId(runId) && realDirectory(root), invalid);
    root = fs.realpathSync(root);
    // Iniciar a consulta injetada antes da exclusão entre chamadas concorrentes.
    // Falha de consulta (null) difere da ausência de sessão (undefined).
    const context = opts.context && progressDeadline(controller.signal, opts.context).catch(() => null);
    const key = JSON.stringify(['run', identity(root), runId]);
    return await withProgressLock(key, controller, async () => {
      const { cut, stamp } = readStampedRun(root, runId);
      const guard = () => requireProof(same(monitorStamp(root, runId), stamp), stale);
      const book = journal(root, runId, stamp, cut, guard);
      const { data, save } = book;
      generation = data.generation;
      // A decisão pertence à edição física do diário e ao corte que a produziu.
      // Um sync sem nova decisão não equivale a uma reconciliação da árvore.
      const { version, value: { integrity } } = cut.snapshot;
      const decision = opts.block;
      if (decision?.version === version && decision.integrity === integrity) {
        requireProof(['conflict', 'resume', 'clear'].includes(decision.reason), invalid);
        if (decision.reason === 'clear') delete data.block;
        else data.block = { version, integrity, reason: decision.reason };
        // Mesmo se não houver vínculo ou transporte disponível na primeira tentativa.
        save();
      } else if (data.block && (data.block.version !== version || data.block.integrity !== integrity)) {
        delete data.block;
      }
      const block = data.block?.reason;
      requireProof(!data.block || block === 'conflict' || block === 'resume', invalid);
      /** @type {ProgressResult} */
      let result;
      try {
        const binding = validateBinding(opts.binding, root, runId, cut, data);
        const current = opts.context || opts.transport ? await context :
          await progressDeadline(controller.signal, () => progressContext(data.origin, binding, controller.signal))
            .catch(() => null);
        if (current === null || current?.workspaces?.length === 0)
          queueOffline(data, opts.artifacts, current, opts.context);
        requireProof(current, unavailable);
        const origin = resolveOrigin(current, binding, data.origin);
        if (binding) {
          requireProof(!data.start);
          if (!data.grant && !data.request)
            data.request = { title: binding.title, ticket: binding.ticket, marker: binding.marker };
        }
        data.origin = origin;
        if (opts.artifacts?.length) queueArtifacts(data, opts.artifacts);
        if (opts.activityAt) {
          const time = Date.parse(opts.activityAt);
          requireProof(time <= Date.now() && new Date(time).toISOString() === opts.activityAt, invalid);
          if (!data.activityAt || opts.activityAt > data.activityAt) data.activityAt = opts.activityAt;
        }
        save();
        await withProgressPanel(root, origin, controller, deadline, opts.transport, guard,
          call => publish(call, book, cut, block));
        guard();
        data.generation = stamp.generation;
        data.integrity = cut.snapshot.value.integrity;
        if (stamp.generation === 1 && data.grant?.ticket && data.grant.marker)
          data.confirmedOpening = true;
        result = { status: 'confirmed', generation: stamp.generation };
      } catch (error) {
        result = failure(error, generation);
      }
      data.last = { ...result, at: new Date().toISOString(), expected: stamp.generation };
      save();
      return result;
    });
  } catch (error) {
    return failure(error, generation);
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', abort);
  }
}
