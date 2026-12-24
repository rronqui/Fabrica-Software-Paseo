import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { realpathSync } from 'node:fs';
import { createServer } from 'node:net';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';
import { fields, id } from '../core/routing-schema.mjs';
import { projectionGuard } from '../core/progress-projection.mjs';

const executeFile = promisify(execFile);
const unavailable = 'PROGRESS_UNAVAILABLE';
const transports = new WeakMap();
const normalize = text => text.trim().replace(/\s+/gu, ' ');

function execute(file, args, options) {
  if (process.platform === 'win32') {
    const launcher = join(homedir(), '.local', 'bin', file);
    return executeFile(process.execPath, [launcher, ...args], options);
  }
  return executeFile(file, args, options);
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

export function progressDestination(binding, transport = execute) {
  try {
    fields(binding, { root: singleLine, runId: id, title: singleLine,
      ticket: s => typeof s === 'string' && /^T\d+$/.test(s) });
  } catch {
    return { async upsert() { return unavailable; } };
  }
  const { root, runId, title, ticket } = binding;
  if (!transports.has(transport)) transports.set(transport, new Map());
  const streams = transports.get(transport);
  const key = JSON.stringify([root, runId, title, ticket]);
  if (!streams.has(key)) streams.set(key, { latest: 0, tail: Promise.resolve() });
  const stream = streams.get(key);

  async function publish(view, confirm, controller) {
    const { signal } = controller;
    const { generation, detail } = view;
    if (signal.aborted || generation < stream.latest) return;
    function call(args) {
      signal.throwIfAborted();
      if (realpathSync(root) !== root) throw Error(unavailable);
      return transport('paseo-progress', args, {
        cwd: root, shell: false, windowsHide: true, timeout: 3000, signal, encoding: 'utf8',
      });
    }
    const lock = await acquireDestination(key, controller);
    try {
      if (generation < stream.latest) return;
      const { stdout } = await call(['show']);
      signal.throwIfAborted();
      const visible = visibleDetail(stdout, { root, title, ticket });
      if (generation < stream.latest || visible === normalize(detail)) return;
      confirm();
      await call(['ticket', 'update', ticket, '--detail', detail]);
      signal.throwIfAborted();
    } finally {
      lock.close();
    }
  }

  // Mesmo se o transporte ignorar o cancelamento, a fila só libera outra
  // substituição quando a anterior terminar. O motor não precisa esperar por ela.
  async function upsert(view) {
    let timer;
    try {
      const confirm = projectionGuard(view, root, runId);
      if (view.generation < stream.latest) return;
      stream.latest = view.generation;
      const controller = new AbortController();
      const deadline = new Promise(resolve => {
        timer = setTimeout(() => {
          controller.abort();
          resolve(unavailable);
        }, 6000);
      });
      stream.tail = stream.tail.then(() => publish(view, confirm, controller)).catch(() => unavailable);
      return await Promise.race([stream.tail, deadline]);
    } catch {
      return unavailable;
    } finally {
      clearTimeout(timer);
    }
  }
  return { upsert };
}
