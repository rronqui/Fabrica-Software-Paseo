import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { realpathSync } from 'node:fs';
import { createServer } from 'node:net';
import { homedir } from 'node:os';
import { delimiter, isAbsolute, join, relative, sep } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { isPortableRunId } from '../core/store.mjs';
import { fields, hash, id } from '../core/routing-schema.mjs';
import { confirmProgressDirectory, projectionGuard } from '../core/progress-projection.mjs';

const unavailable = 'PROGRESS_UNAVAILABLE';
const transports = new WeakMap();
const normalize = text => text.trim().replace(/\s+/gu, ' ');

// Não resolver PATH relativo ao cwd do painel nem executar um lançador do alvo.
function launcher(file, root) {
  const dirs = process.platform === 'win32' ? [join(homedir(), '.local', 'bin')] :
    (process.env.PATH ?? '').split(delimiter);
  for (const dir of dirs) {
    if (!isAbsolute(dir)) continue;
    const candidate = join(dir, file);
    let resolved;
    try { resolved = realpathSync(candidate); }
    catch { continue; }
    for (const path of [candidate, resolved]) {
      const rel = relative(root, path);
      if (!isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + sep)) throw Error(unavailable);
    }
    return resolved;
  }
  throw Error(unavailable);
}

function execute(file, args, options, root) {
  return executeCommand(launcher(file, root), args, options);
}

function executeCommand(command, args, options) {
  const windows = process.platform === 'win32';
  // execFile pode avisar do aborto antes de o filho terminar. Reter o nome IPC
  // até close, mesmo quando o chamador já recebeu o aviso de indisponibilidade.
  return new Promise((resolve, reject) => {
    let failure, output;
    const child = execFile(windows ? process.execPath : command, windows ? [command, ...args] : args,
      options, (error, stdout) => { failure = error; output = stdout; });
    // killed só indica que o sinal foi enviado. Um lançador pode ignorar SIGTERM.
    let escalation;
    const cancel = () => {
      escalation = setTimeout(() => {
        if (child.exitCode !== null || child.signalCode !== null) return;
        try { child.kill('SIGKILL'); }
        catch { failure = Error(unavailable); }
      }, 150);
    };
    child.once('close', () => {
      clearTimeout(escalation);
      options.signal.removeEventListener('abort', cancel);
      if (failure) reject(failure);
      else resolve({ stdout: output });
    });
    if (options.signal.aborted) cancel();
    else options.signal.addEventListener('abort', cancel, { once: true });
  });
}

// A posse do nome IPC é exclusiva e termina com o processo, inclusive em queda.
// Não há porta de rede, arquivo de trava ou troca de dados pelo canal.
async function acquireDestination(key, controller) {
  const { signal } = controller;
  const name = 'fabrica-progress-' + createHash('sha256').update(key).digest('hex');
  const path = process.platform === 'win32' ? '\\\\.\\pipe\\' + name : '\0' + name;
  for (;;) {
    signal.throwIfAborted();
    const lock = createServer(socket => socket.destroy());
    try {
      await once(lock.listen({ path, exclusive: true }), 'listening');
      lock.on('error', () => controller.abort());
      return lock.unref();
    } catch (error) {
      if (error.code !== 'EADDRINUSE' && !(process.platform === 'win32' && error.code === 'EACCES'))
        throw error;
      await sleep(25, undefined, { signal });
    }
  }
}

function visibleDetail(stdout, { root, title, ticket }) {
  const lines = stdout.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const headers = lines.filter(line => line.startsWith('Worktree:'));
  const titleIndex = lines[1]?.startsWith('Question mode: ') ? 2 : 1;
  if (headers.length !== 1 || lines[0] !== 'Worktree: ' + root ||
      lines.indexOf(title) !== titleIndex || lines.lastIndexOf(title) !== titleIndex)
    throw Error(unavailable);
  let found = false, current = false, detail;
  for (const line of lines.slice(titleIndex + 1)) {
    const row = /^(T\d+)\b/.exec(line);
    if (row) {
      current = row[1] === ticket;
      if (current) {
        if (found || !/^T\d+\s+(?:[^,]+,\s*\S|Working\s{2,}\S+\s{2,}\S)/.test(line))
          throw Error(unavailable);
        found = true;
      }
    } else if (current && line.startsWith('Progress:')) {
      if (detail !== undefined) throw Error(unavailable);
      detail = normalize(line.slice('Progress:'.length)).replace(/, reported (?:just now|[^,]+ ago)$/u, '');
    }
  }
  if (!found) throw Error(unavailable);
  return detail;
}

const singleLine = s => typeof s === 'string' && s.length > 0 && s === s.trim() && !/[\p{Cc}\p{Zl}\p{Zp}]/u.test(s);
const identity = pair => Array.isArray(pair) && pair.length === 2 &&
  [pair[0], pair[1]].every(v => typeof v === 'string' && /^\d+$/.test(v));
const explicit = { root: singleLine, runId: id, title: singleLine,
  ticket: s => typeof s === 'string' && /^T\d+$/.test(s) };
const automatic = { ...explicit, version: n => n === 2, rootId: identity, panelRoot: singleLine,
  panelRootId: identity, marker: s => typeof s === 'string' && /^[0-9a-f]{32}$/.test(s), edition: hash };

function reservationDetail(stdout, { panelRoot, title, ticket, marker }) {
  const lines = stdout.split(/\r?\n/).filter(line => line.trim());
  if (lines[0] !== 'Worktree: ' + panelRoot ||
      lines.filter(line => line.trimStart().startsWith('Worktree:')).length !== 1 ||
      stdout.split(marker).length !== 2 || lines.some(line => /[\p{Cc}\p{Zl}\p{Zp}]/u.test(line)))
    throw Error(unavailable);
  const index = /^Question mode: \S/.test(lines[1]) ? 2 : 1;
  if (lines[index] !== title || lines.filter(line => line.trim() === title).length !== 1)
    throw Error(unavailable);

  const ids = new Set();
  const dependencies = new Set();
  const duration = /^\d+(?:[smhd]\d+)*[smhd]$/;
  const metadata = /^(?:Now:|Last updated\b|\d+% (?:done|of estimated work done)\b|Stuck$|Tickets?$|Etapas?$)/i;
  const countLike = /^[+-]?\d+\s*(?:$|\/|o(?:f)?\b)|\bof\s+\d+\b|\b\d+\s+(?:tickets?|etapas?)\b|\b(?:tickets?|etapas?)\s+done\b/i;
  let current, indent, detail, total;
  for (let i = index + 1; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trimStart();
    const spaces = raw.length - line.length;
    if (/^(?:All tickets done|(?:Panel |Progress )?(?:closed|finished|ended|cancelled|canceled))\b/i.test(line))
      throw Error(unavailable);
    if (/^T\d/.test(line)) {
      // Só contar linhas completas. Uma duração sem nome pode indicar truncagem.
      const columns = line.split(/ {2,}/);
      const [number, state] = columns;
      const name = columns.at(-1);
      const status = /^(Working|Done|Blocked|Not started|Skipped|Waiting for (T\d+))(?:, \S+(?: \S+)* stage)?$/.exec(state);
      if (!/^T\d+$/.test(number) || ids.has(number) || ![3, 4].includes(columns.length) ||
          !status || status[2] === number || (columns.length === 4 && !duration.test(columns[2])) ||
          !singleLine(name) || duration.test(name) || /(?:…|\.\.\.)$/u.test(name) ||
          (number === ticket && (status[1] !== 'Working' || name !== 'Fábrica [' + marker + ']')))
        throw Error(unavailable);
      ids.add(number);
      if (status[2]) dependencies.add(status[2]);
      current = number;
      indent = spaces;
    } else if (line.startsWith('Progress:')) {
      if (!current || spaces <= indent) throw Error(unavailable);
      if (current !== ticket) continue;
      if (detail !== undefined) throw Error(unavailable);
      detail = normalize(line.slice('Progress:'.length))
        .replace(/, reported (?:just now|\d+ ?(?:s|m|h|d|seconds?|minutes?|hours?|days?) ago)$/u, '');
      if (!detail || /(?:…|\.\.\.)$/u.test(detail)) throw Error(unavailable);
    } else if (/^(?:Question mode:|Progress\b|…|\.\.\.)/.test(line)) {
      throw Error(unavailable);
    } else if (!metadata.test(line) && countLike.test(line)) {
      // Só o subtítulo pode separar o contador do título. Falha de leitura não é ausência.
      const count = /^(\d+) of (\d+) (?:tickets?|etapas?) done(?:, (\d+) stuck)?$/.exec(raw);
      if (!count || total !== undefined || ids.size || i > index + 2 ||
          (i === index + 2 && metadata.test(lines[i - 1].trimStart()))) throw Error(unavailable);
      const done = Number(count[1]);
      total = Number(count[2]);
      const stuck = Number(count[3] ?? 0);
      if (![done, total, stuck].every(Number.isSafeInteger) || done >= total || stuck > total - done)
        throw Error(unavailable);
    } else if (current && spaces <= indent) {
      current = undefined;
    }
  }
  if (!ids.has(ticket) || total !== undefined && ids.size !== total) throw Error(unavailable);
  for (const dependency of dependencies) if (!ids.has(dependency)) throw Error(unavailable);
  return detail;
}

export function progressDestination(input, transport = execute) {
  let binding;
  try {
    binding = structuredClone(input);
    fields(binding, Object.hasOwn(binding, 'version') ? automatic : explicit);
    if (binding.version && !isPortableRunId(binding.runId)) throw Error(unavailable);
    if (typeof transport !== 'function') throw Error(unavailable);
  } catch {
    return { async upsert() { return unavailable; } };
  }
  const { root, runId, ticket, panelRoot = root, rootId, panelRootId, edition } = binding;
  const folder = process.platform === 'win32' ? panelRoot.toLowerCase() : panelRoot;
  const key = JSON.stringify([folder, ticket]);
  const source = JSON.stringify([root, runId, edition]);
  if (!transports.has(transport)) transports.set(transport, new Map());
  const streams = transports.get(transport);
  if (!streams.has(key)) streams.set(key, { latest: new Map(), tail: Promise.resolve() });
  const stream = streams.get(key);
  const stale = generation => generation < (stream.latest.get(source) ?? 0);

  async function publish({ generation, detail }, confirm, controller, deadline) {
    const { signal } = controller;
    if (signal.aborted || stale(generation)) return;
    async function call(args) {
      signal.throwIfAborted();
      if (edition) {
        confirmProgressDirectory(root, rootId);
        confirmProgressDirectory(panelRoot, panelRootId);
      } else if (realpathSync(root) !== root) throw Error(unavailable);
      const timeout = Math.min(3000, Math.floor(deadline - performance.now()));
      if (timeout <= 0) throw Error(unavailable);
      const env = { ...process.env };
      for (const name of Object.keys(env))
        if (name.toUpperCase() === 'FABRICA_PROGRESS') delete env[name];
      const options = { cwd: panelRoot, shell: false, windowsHide: true, timeout, signal, encoding: 'utf8', env };
      const timer = setTimeout(() => controller.abort(), timeout);
      try {
        const reply = transport === execute ? await execute('paseo-progress', args, options, root) :
          await transport('paseo-progress', args, options);
        signal.throwIfAborted();
        if (typeof reply?.stdout !== 'string') throw Error(unavailable);
        return reply.stdout;
      } finally {
        clearTimeout(timer);
      }
    }
    const lock = await acquireDestination(panelKey(panelRoot), controller);
    try {
      if (stale(generation)) return;
      if (edition) confirm();
      const stdout = await call(['show']);
      const visible = edition ? reservationDetail(stdout, binding) : visibleDetail(stdout, binding);
      if (stale(generation) || visible === normalize(detail)) return;
      confirm();
      await call(['ticket', 'update', ticket, '--detail', detail]);
    } catch (error) {
      if (error?.code !== 'CHECKPOINT_STALE_VERSION') throw error;
    } finally {
      lock.close();
    }
  }

  // Resolver o prazo do chamador não libera a fila do transporte em curso.
  /** @param {{generation: number, detail: string}} view @param {{signal?: AbortSignal, timeout?: number}} [options] */
  async function upsert(view, { signal, timeout = 6000 } = {}) {
    const controller = new AbortController();
    const abort = () => controller.abort();
    let timer;
    try {
      signal?.throwIfAborted();
      const budget = Math.min(6000, timeout);
      if (!(budget > 0)) throw Error(unavailable);
      const deadline = performance.now() + budget;
      const confirm = edition ? projectionGuard(view, root, runId, edition) : projectionGuard(view, root, runId);
      if (stale(view.generation)) return;
      stream.latest.set(source, view.generation);
      const canceled = new Promise(resolve => {
        controller.signal.addEventListener('abort', () => resolve(unavailable), { once: true });
      });
      signal?.addEventListener('abort', abort, { once: true });
      timer = setTimeout(abort, budget);
      stream.tail = stream.tail.then(() => publish(view, confirm, controller, deadline)).catch(() => unavailable);
      return await Promise.race([stream.tail, canceled]);
    } catch {
      return unavailable;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
    }
  }
  return { upsert };
}

// O daemon é local. A raiz física também serializa os observadores antigos,
// que não conhecem o identificador do host ou a edição do novo produtor.
function panelKey(root) {
  const path = realpathSync.native(root);
  return JSON.stringify(['panel', process.platform === 'win32' ? path.toLowerCase() : path]);
}

export async function withProgressLock(key, controller, action) {
  const lock = await acquireDestination(key, controller);
  try {
    controller.signal.throwIfAborted();
    return await action();
  } finally {
    lock.close();
  }
}

// A consulta de contexto e os transportes injetados podem não consumir o
// sinal. O processo real continua retendo a trava até o evento close.
export async function progressDeadline(signal, action) {
  signal.throwIfAborted();
  let abort;
  const cancelled = new Promise((_, reject) => {
    abort = () => reject(Error(unavailable));
    signal.addEventListener('abort', abort, { once: true });
  });
  try { return await Promise.race([cancelled, action()]); }
  finally { signal.removeEventListener('abort', abort); }
}

export function checkProgressBinding(binding) {
  fields(binding, binding.version === 2 ? automatic : explicit);
}

// Não procurar o primeiro workspace pelo caminho. Em retomada, a origem
// registrada pode ser diferente do diretório de trabalho do novo processo.
export async function progressContext(previous, binding, signal) {
  const { PASEO_AGENT_ID: sessionId, PASEO_AGENT_CWD, PASEO_WORKSPACE_ID } = process.env;
  if (!id(sessionId) || process.env.FABRICA_PROGRESS !== undefined) return;
  const cwd = realpathSync(PASEO_AGENT_CWD || process.cwd());
  const root = previous?.panelRoot ?? binding?.panelRoot ?? binding?.root ?? cwd;
  const { Paseo, visibleWorkspace } = await import('./paseo.mjs');
  const client = new Paseo(root);
  Object.assign(client, { collection: { signal, timeout: 3000 } });
  const { authority: hostId } = await client.authority();
  const row = !PASEO_WORKSPACE_ID && previous
    ? await client.lookupWorkspace(root, previous.workspaceId)
    : await visibleWorkspace(root);
  signal.throwIfAborted();
  if ((await client.authority()).authority !== hostId) throw Error(unavailable);
  return { hostId, sessionId, cwd, workspaceId: PASEO_WORKSPACE_ID, workspaces: [row] };
}

export async function withProgressPanel(root, origin, controller, deadline, transport, guard, action) {
  const { panelRoot, panelRootId } = origin;
  const { signal } = controller;
  let directory;
  if (!transport && !process.env.PASEO_PROGRESS_PLUGIN_DIR) {
    const { progressPluginDirectory } = await import('./paseo.mjs');
    const found = await progressPluginDirectory(signal).catch(() => undefined);
    signal.throwIfAborted();
    if (typeof found === 'string' && isAbsolute(found)) {
      const resolved = realpathSync(found);
      for (const base of [root, panelRoot]) {
        const rel = relative(base, resolved);
        if (!isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + sep)) throw Error(unavailable);
      }
      directory = resolved;
    }
  }
  return withProgressLock(panelKey(panelRoot), controller, async () => {
    // Custos deste ciclo e destino. Até observar a primeira escrita, usar
    // o custo de show como estimativa da inicialização da mesma CLI.
    let readMs = 1, writeMs = 0;
    async function call(args, intent) {
      signal.throwIfAborted();
      const minimum = intent ? (writeMs || readMs) + readMs : 1;
      function available() {
        const remaining = Math.floor(deadline - performance.now());
        if (remaining < minimum) throw Error(unavailable);
        return remaining;
      }
      if (intent) {
        available();
        intent.prepare();
      }
      const start = performance.now();
      guard();
      confirmProgressDirectory(panelRoot, panelRootId);
      const env = { ...process.env };
      if (directory) env.PASEO_PROGRESS_PLUGIN_DIR = directory;
      for (const key of Object.keys(env))
        if (key.toUpperCase() === 'FABRICA_PROGRESS') delete env[key];
      const command = transport ? undefined : launcher('paseo-progress', root);
      // Reavaliar após o diário e as conferências. A reserva de show só
      // decide a admissão. Uma escrita admitida dispõe de todo o saldo.
      signal.throwIfAborted();
      const timeout = available();
      const options = { cwd: panelRoot, env, timeout, signal, shell: false, windowsHide: true, encoding: 'utf8' };
      const timer = setTimeout(() => controller.abort(), timeout);
      try {
        intent?.onDispatch();
        const response = transport
          ? await progressDeadline(signal, () => transport('paseo-progress', args, options))
          : await executeCommand(command, args, options);
        signal.throwIfAborted();
        guard();
        confirmProgressDirectory(panelRoot, panelRootId);
        if (typeof response?.stdout !== 'string') throw Error(unavailable);
        const elapsed = Math.ceil(performance.now() - start);
        if (args[0] === 'show') readMs = Math.max(readMs, elapsed);
        else writeMs = Math.max(writeMs, elapsed);
        return response.stdout.trimEnd();
      } finally {
        clearTimeout(timer);
      }
    }
    return action(call);
  });
}

// "show" é uma janela de itens recentes, nunca prova da ausência de um
// efeito. Só os cabeçalhos explícitos de painel vazio autorizam o primeiro start.
export function readProgressPanel(stdout, root) {
  const lines = stdout.split(/\r?\n/).filter(line => line.trim());
  if (lines.shift() !== 'Worktree: ' + root ||
      lines.some(s => /^\s*Worktree:/.test(s) || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(s)))
    throw Error(unavailable);
  if (lines[0]?.startsWith('Question mode: ')) lines.shift();
  const title = lines.shift();
  if (!singleLine(title) || /(?:…|\.\.\.)$/u.test(title)) throw Error(unavailable);
  const free = !lines.length && (title === 'No run yet. Start one with: paseo-progress start "<title>"' ||
    title === 'No active run.');
  const items = new Map();
  // A CLI repete os títulos adicionados por outra sessão em um rodapé.
  // Só o retire da conferência de marcadores após validar cada referência.
  const at = lines.findIndex(line => line.startsWith('Another session added '));
  const echoes = at < 0 ? [] : lines.splice(at);
  let ticket, total, done, stuck, finished, waiting = 0, open = 0, inQuestions = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (raw === 'Questions waiting') inQuestions = true;
    else if (!raw.startsWith(' ')) inQuestions = false;
    const count = /^(\d+) of (\d+) (?:tickets?|etapas?) done(?:, ([1-9]\d*) question(s?) waiting for you)?(?:, (\d+) stuck)?$/i.exec(line);
    if (count) {
      if (total !== undefined || items.size) throw Error(unavailable);
      done = Number(count[1]);
      total = Number(count[2]);
      waiting = Number(count[3] ?? 0);
      if (waiting && count[4] !== (waiting === 1 ? '' : 's')) throw Error(unavailable);
      stuck = Number(count[5] ?? 0);
      if (![done, total, stuck].every(Number.isSafeInteger) || done + stuck > total) throw Error(unavailable);
    } else if (/^[+-]?\d+\s+(?:of\b|\/)/.test(line)) throw Error(unavailable);
    if (line.startsWith('Progress:')) {
      if (!ticket || ticket.detail !== undefined || !raw.startsWith(' ')) throw Error(unavailable);
      ticket.detail = normalize(line.slice(9)).replace(/, reported (?:just now|[^,]+ ago)$/u, '');
      continue;
    }
    ticket = undefined;
    if (line.startsWith('Finished ')) finished = line;
    const item = /^([TDAQS]\d+)\s+(.+)$/u.exec(line);
    if (!item) {
      if (/^[TDAQS]\d|^(?:…|\.\.\.)/.test(line)) throw Error(unavailable);
      continue;
    }
    const [, key, text] = item;
    if (items.has(key)) throw Error(unavailable);
    if (inQuestions && key.startsWith('Q')) open++;
    const row = { key, text };
    if (key[0] === 'T') {
      const parts = /^(Working|Done|Blocked|Not started|Skipped|Waiting for T\d+)(?:, .+? stage)?  +(?:\d+(?:[smhd]\d+)*[smhd]  +)?(.+)$/.exec(text);
      if (!parts || /(?:…|\.\.\.)$/u.test(text)) throw Error(unavailable);
      row.status = parts[1];
      row.title = parts[2];
      ticket = row;
    }
    items.set(key, row);
  }
  const tickets = [...items.values()].filter(row => row.key.startsWith('T'));
  if (waiting !== open) throw Error(unavailable);
  if (echoes.length) {
    const header = /^Another session added (a|[1-9]\d*) (ticket|etapa)(s?) since your last update:$/.exec(echoes.shift());
    if (!header || total === undefined) throw Error(unavailable);
    const [, amount, label, suffix] = header;
    const one = amount === 'a';
    const end = one ? 'It is part of this run: work it' : 'They are part of this run: work them';
    if (echoes.pop() !== end + ' in order after your current ' + label + '.' ||
        (one ? suffix || echoes.length !== 1 : !suffix || echoes.length < 2 || echoes.length !== Number(amount)))
      throw Error(unavailable);
    const seen = new Set();
    for (const echo of echoes) {
      const match = /^  (T\d+)  (.+)$/.exec(echo);
      if (!match || seen.has(match[1]) || items.get(match[1])?.title !== match[2]) throw Error(unavailable);
      seen.add(match[1]);
    }
    stdout = stdout.slice(0, stdout.lastIndexOf('\nAnother session added '));
  }
  // O show lista os pulados, mas os exclui do total e das conclusões.
  if (total !== undefined) {
    const counted = tickets.filter(t => t.status !== 'Skipped');
    if (counted.length !== total || counted.filter(t => t.status === 'Done').length !== done)
      throw Error(unavailable);
  }
  for (const row of tickets) {
    const dependency = /^Waiting for (T\d+)$/.exec(row.status)?.[1];
    if (dependency && (dependency === row.key || !items.has(dependency))) throw Error(unavailable);
  }
  const closed = lines.some(s => s.startsWith('This run is closed.'));
  if (closed !== Boolean(finished)) throw Error(unavailable);
  return { title, free, closed, finished, items, tickets, stdout,
    // O contador vem do resumo validado. Títulos e atividades também podem mencionar "2 stuck".
    blocked: open > 0 || (stuck ?? 0) > 0 || lines.some(s => /^(?:Stuck\b|Open questions?\b)/i.test(s.trim())) };
}
