import { createRequire } from 'node:module';
import { execFile } from 'node:child_process';
import { join, relative, resolve } from 'node:path';
import { promisify } from 'node:util';
import {
  compareObservedRoot, paseoHome, projectAuthority, projectWorkspace, resolveListedWorkspace, routingError,
} from '../core/routing-authority.mjs';
import { nativeId } from '../core/execution-identity.mjs';
import { verifiedOmission } from '../core/routing-catalog.mjs';

const execute = promisify(execFile);
const cancelledStatuses = new Set(['cancelled', 'canceled', 'stopped']);
const incompleteStatuses = new Set(['error', 'failed', 'pending', 'queued', 'running', 'in_progress']);
const readable = value => typeof value === 'string' && value.trim().length > 0;

function required(value, field) {
  if (typeof value !== 'string' || !value.trim()) throw Error(`Invalid ${field}`);
  return value;
}

function readResultEnvelope(text) {
  const result = JSON.parse(required(text, 'text').trim().replace(/^---[ \t]*\r?\n/, ''));
  required(result.assignment, 'assignment');
  required(result.revision, 'revision');
  required(result.status, 'status');
  required(result.evidence, 'evidence');
  return result;
}

export function parseResult(text, assignment) {
  const result = readResultEnvelope(text);
  if (result.assignment !== assignment.assignmentId || result.revision !== assignment.revision) {
    throw Error('Assignment or revision mismatch');
  }
  return result;
}

function hasResultEnvelope(text) {
  try {
    readResultEnvelope(text);
    return true;
  } catch {
    return false;
  }
}

function hasHistoryOpening(item) {
  return (item?.type === 'user_message' && readable(item.text)) ||
    (item?.type === 'tool_call' && item.name === 'agent_message' &&
      item.status === 'completed' && (readable(item.agentMessage) ||
        (item.agentMessage?.event === 'message' && readable(item.agentMessage.text))));
}

function command() {
  if (process.platform !== 'win32') return { file: 'paseo', prefix: [] };
  // Mirror the desktop launcher without passing prompts through cmd.exe.
  const root = join(process.env.LOCALAPPDATA, 'Programs', 'Paseo');
  const resources = join(root, 'resources');
  return {
    file: join(root, 'Paseo.exe'),
    prefix: [
      '--disable-warning=DEP0040',
      join(resources, 'app.asar.unpacked', 'dist', 'daemon', 'node-entrypoint-runner.js'),
      'node-script',
      join(resources, 'app.asar', 'node_modules', '@getpaseo', 'cli', 'dist', 'index.js'),
    ],
    env: {
      ...process.env, ELECTRON_RUN_AS_NODE: '1', PASEO_NODE_ENV: 'production',
      PASEO_CLI: join(resources, 'bin', 'paseo.cmd'),
    },
  };
}

async function cli(...args) {
  return invoke(args);
}

async function invoke(args, { timeout = 30_000, diagnostic = false, signal, remaining, cwd } = {}) {
  const { file, prefix, env } = command();
  try {
    signal?.throwIfAborted();
    if (remaining) {
      timeout = Math.min(timeout, Math.floor(remaining()));
      // Em execFile, zero desativa o prazo.
      if (timeout <= 0) throw Error('Collection expired');
    }
    const { stdout } = await execute(file, [...prefix, '--json', ...args], {
      ...(signal && { signal }),
      env, cwd, shell: false, windowsHide: true, timeout, maxBuffer: 16 * 1024 * 1024,
      ...(diagnostic && { killSignal: 'SIGKILL' }),
    });
    return JSON.parse(stdout.trim());
  } catch (error) {
    // execFile errors include the entire prompt. Keep only the operation and exit code.
    const failure = Error(`Paseo ${args[0]} failed (${error.killed ? 'timeout' : error.code ?? 'invalid response'})`);
    if (args[0] === 'run' && error.stdout) {
      try {
        const { agentId, cwd } = JSON.parse(error.stdout);
        if (agentId) Object.assign(failure, { executionId: agentId, cwd });
      } catch { /* Reconcile by labels when the response was interrupted. */ }
    }
    throw failure;
  }
}

function labels({ runId, assignmentId }) {
  return ['--label', `run=${required(runId, 'runId')}`, '--label', `assignment=${required(assignmentId, 'assignmentId')}`];
}

function handle(executionId, cwd, routed = false) {
  if (!routed) required(executionId, 'executionId');
  else if (!nativeId(executionId)) throw Error('Invalid executionId');
  if (typeof cwd !== 'string' || !cwd.trim()) {
    throw Object.assign(Error('Missing execution directory'), { executionId });
  }
  return { executionId, cwd };
}

async function identity(executionId, routed = false, collection) {
  const info = await invoke(['inspect', '--', routed ? executionId : required(executionId, 'executionId')], collection);
  if (routed) return info;
  if (info?.Id !== executionId) throw Error('Execution identity mismatch');
  return info;
}

// Verificação de presença. Nunca criar um workspace nem alterar plugins.
export async function visibleWorkspace(root) {
  const rows = await invoke(['workspace', 'ls'], { timeout: 5000 });
  return resolveListedWorkspace(rows.filter(row => !row.background), root, process.env.PASEO_WORKSPACE_ID);
}

// O lançador público do Progress aceita o diretório do plugin. Descobri-lo
// uma vez por sincronização evita uma partida do Paseo por comando do painel.
export async function progressPluginDirectory(signal) {
  const rows = await invoke(['plugin', 'ls', 'progress'], { signal, timeout: 3000 });
  const active = rows.filter(p => p.id === 'progress');
  if (active.length !== 1 || !active[0].enabled || active[0].status !== 'running') return;
  return active[0].path;
}

export async function monitorPresence(root) {
  const { workspaceId } = await visibleWorkspace(root);
  let monitor = false;
  try {
    const plugins = await invoke(['plugin', 'ls'], { timeout: 5000 });
    const matches = plugins.filter(p => p.id === 'fabrica-monitor');
    monitor = matches.length === 1 && matches[0].enabled === true && matches[0].status === 'running';
  } catch { /* Workspace acessível, sem confirmação do plugin. */ }
  return { workspaceId, monitor };
}

export class Paseo {
  parseResult = parseResult;
  #expectedCwd;

  constructor(expectedCwd) {
    this.#expectedCwd = expectedCwd;
  }

  listProviders(timeout, cwd) {
    return invoke(['provider', 'ls'], { timeout, cwd, diagnostic: true });
  }

  listModels(provider, timeout, cwd) {
    return invoke(['provider', 'models', '--', provider], { timeout, cwd, diagnostic: true });
  }

  async grantIdentity(cwd) {
    const read = (...args) => invoke(args, { cwd, diagnostic: true });
    const before = await read('status');
    const access = await read('access', 'status');
    const listing = await read('access', 'ls');
    const after = await read('status');
    if (![before, after].every(s => s?.localDaemon === 'running' && s.connectedDaemon === 'reachable') ||
        before.serverId !== after.serverId || before.home !== after.home || access.offline !== false ||
        listing.offline === true || !Array.isArray(listing.accounts)) throw Error('PROJECT_HOST_UNVERIFIED');
    // The local assistant only needs account identities, never device or invitation data.
    const project = ({ id, service, label, role }) => ({ id, service, label, role });
    return { authority: after.serverId, account: project(access.account), accounts: listing.accounts.map(project) };
  }

  async catalog(provider) {
    const providers = await cli('provider', 'ls');
    const entry = providers.find(row => row.provider === provider);
    if (!entry || entry.status !== 'available' || entry.enabled !== 'Enabled') return [];
    const models = await cli('provider', 'models', '--', provider);
    return models.map(row => ({
      provider, model: required(row.id, 'model'),
      efforts: (row.thinkingOptionIds ?? []).map(id => required(id, 'effort')), available: true,
    }));
  }

  async workspace(cwd) {
    const path = resolve(required(cwd, 'cwd'));
    const workspaces = await cli('workspace', 'ls', '--background');
    const matches = workspaces.filter(row => row.cwd && !relative(path, row.cwd));
    if (matches.length > 1) throw Error('Ambiguous workspace');
    const row = matches[0] ?? await cli('workspace', 'create', '--isolation', 'local', '--path', path);
    if (relative(path, required(row.cwd, 'cwd'))) throw Error('Workspace path mismatch');
    return { workspaceId: required(row.workspaceId, 'workspaceId'), cwd: row.cwd };
  }

  async authority() {
    const home = paseoHome();
    return projectAuthority(await invoke(['status'], this.collection), home);
  }

  async lookupWorkspace(root, id, { uniqueRoot = false } = {}) {
    const rows = await invoke(['workspace', 'ls', '--background'], this.collection);
    const bound = projectWorkspace(rows, root, id);
    // A temporary correction must also have a unique canonical directory
    // in this same listing. Never fall back to the operator's workspace.
    if (uniqueRoot && resolveListedWorkspace(rows, root).workspaceId !== id)
      throw routingError('ROUTING_IDENTITY_UNVERIFIED');
    return bound;
  }

  async createTemporary(root,beforeCreate) {
    const rows=await cli('workspace','ls','--background');
    if (rows.some(row=>row.cwd && !relative(root,row.cwd))) throw Error('Workspace already exists');
    beforeCreate?.(rows.map(row=>required(row.workspaceId,'workspaceId')));
    const created=await cli('workspace','create','--isolation','local','--path',root);
    if (rows.some(row=>row.workspaceId===created.workspaceId)) throw Error('Workspace already exists');
    return this.lookupWorkspace(root,created.workspaceId);
  }

  async locateTemporary(root) {
    return resolveListedWorkspace(await cli('workspace','ls','--background'),root);
  }

  async archiveTemporary(root,id) {
    await this.lookupWorkspace(root,id);
    const sessions=await cli('ls','--global','--all');
    if (!Array.isArray(sessions)||sessions.some(s=>!s.workspaceId||s.workspaceId===id)) return false;
    await this.lookupWorkspace(root,id);
    const result=await cli('workspace','archive','--',id);
    return result.workspaceId===id;
  }

  async resolveWorkspace(root) {
    const contextId = process.env.PASEO_WORKSPACE_ID;
    try {
      return resolveListedWorkspace(await cli('workspace', 'ls', '--background'), root, contextId);
    } catch {
      throw routingError('ROUTING_IDENTITY_UNVERIFIED');
    }
  }

  runArguments({ workspaceId, provider, model, effort, mode, prompt, assignmentId, runId, correlation }) {
    const correlationLabel = correlation === undefined ? [] : ['--label', `correlation=${required(correlation, 'correlation')}`];
    const thinking = effort === null && correlation !== undefined && verifiedOmission(this, provider, model)
      ? [] : ['--thinking', required(effort, 'effort')];
    return ['run', '--no-wait', '--workspace', required(workspaceId, 'workspaceId'),
      '--provider', required(provider, 'provider'), '--model', required(model, 'model'),
      ...thinking, '--mode', required(mode, 'mode'),
      '--title', assignmentId, ...labels({ assignmentId, runId }), ...correlationLabel, '--', required(prompt, 'prompt')];
  }

  async start(request) {
    const row = await cli(...this.runArguments(request));
    return handle(row.agentId, row.cwd, request.correlation !== undefined);
  }

  executionSettings(info) {
    const { Provider: provider, Model: model, Thinking: effort, Mode: mode } = info;
    const verified = Object.hasOwn(info, 'Thinking') && effort === null && verifiedOmission(this, provider, model);
    return { provider, model, effort: effort ?? null, mode: mode ?? null, ...(verified && { effortVerified: true }) };
  }

  async find({ assignmentId, runId, workspaceId, correlation, cwd, executionId }) {
    required(workspaceId, 'workspaceId');
    const correlationLabel = correlation === undefined ? [] : ['--label', `correlation=${required(correlation, 'correlation')}`];
    const rows = await invoke(['ls', '--global', '--all', ...labels({ assignmentId, runId }), ...correlationLabel],
      this.collection);
    if (!Array.isArray(rows)) throw Error('Invalid execution list');
    if (rows.length === 0) return null;
    const [row] = rows;
    if (correlation !== undefined) {
      const root = cwd;
      let complete = 0;
      let contradictory = false;
      for (const entry of rows) {
        const fields = [
          [entry?.labels?.run, runId], [entry?.labels?.assignment, assignmentId],
          [entry?.labels?.correlation, correlation], [entry?.workspaceId, workspaceId],
        ];
        const hasId = nativeId(entry?.id);
        const rootBinding = compareObservedRoot(entry?.cwd, root);
        if (fields.some(([value, expected]) => readable(value) && value !== expected) ||
            rootBinding === 'mismatch' ||
            (hasId && executionId !== undefined && entry.id !== executionId)) contradictory = true;
        else if (hasId && rootBinding === 'match' && fields.every(([value]) => readable(value))) complete++;
      }
      if (contradictory || complete > 1)
        throw Error('Ambiguous execution identity');
      if (rows.length !== 1 || complete !== 1 || compareObservedRoot(root, root) !== 'match')
        throw Error('Incomplete execution identity');
      return handle(row.id, cwd, true);
    }
    if (rows.length !== 1 || row?.labels?.run !== runId || row.labels?.assignment !== assignmentId ||
        row.workspaceId !== workspaceId) throw Error('Ambiguous execution identity');
    return handle(row.id, row.cwd);
  }

  async inspect(executionId, routedCwd) {
    const routed = arguments.length > 1;
    const root = routedCwd;
    if (routed && (compareObservedRoot(root, root) !== 'match' || !nativeId(executionId)))
      throw Error('Incomplete execution identity');
    const home = process.env.PASEO_HOME;
    const host = process.env.FABRICA_ROUTING_HOST_ID;
    const info = await identity(executionId, routed, this.collection);
    if (routed) {
      if (process.env.PASEO_HOME !== home || process.env.FABRICA_ROUTING_HOST_ID !== host)
        throw Error('Cannot verify execution');
      if (nativeId(info?.Id) && info.Id !== executionId) throw Error('Execution identity mismatch');
      const rootBinding = compareObservedRoot(info?.Cwd, root);
      if (rootBinding === 'mismatch') throw Error('Workspace path mismatch');
      if (!nativeId(info?.Id) || rootBinding !== 'match' || compareObservedRoot(root, root) !== 'match')
        throw Error('Incomplete execution identity');
    }
    const execution = handle(executionId, routed ? routedCwd : info.Cwd, routed);
    if (this.#expectedCwd) {
      const binding = routed ? compareObservedRoot(this.#expectedCwd, root) : undefined;
      if (routed && binding === 'inconclusive') throw Error('Incomplete execution identity');
      if (routed ? binding === 'mismatch' : relative(this.#expectedCwd, execution.cwd))
        throw Error('Workspace path mismatch');
    }
    // A prova de uma sessão roteada fechada precisa do histórico inteiro.
    const routedClosed = routed && info.Status === 'closed';
    const tail = routedClosed ? [] : ['--tail', '80'];
    const timeline = await invoke(['logs', ...tail, '--', executionId], this.collection);
    if (routed) {
      if (process.env.PASEO_HOME !== home || process.env.FABRICA_ROUTING_HOST_ID !== host)
        throw Error('Cannot verify execution');
      if (nativeId(timeline?.agentId) && timeline.agentId !== executionId) throw Error('Log identity mismatch');
      const rootBinding = compareObservedRoot(timeline?.cwd, root);
      if (rootBinding === 'mismatch') throw Error('Workspace path mismatch');
      if (!nativeId(timeline?.agentId) || (Object.hasOwn(timeline, 'cwd') && rootBinding !== 'match') ||
          compareObservedRoot(root, root) !== 'match')
        throw Error('Incomplete log identity');
    } else if (timeline.agentId !== executionId) throw Error('Log identity mismatch');
    const items = timeline.items;
    if (routed && !Array.isArray(items)) throw Error('Incomplete log identity');
    const last = items.at(-1);
    const text = last?.type === 'assistant_message' && typeof last.text === 'string' ? last.text : '';
    const cancelled = cancelledStatuses.has(info.Status);
    let state = new Map([
      ['running', 'active'], ['idle', 'completed'], ['failed', 'failed'], ['error', 'failed'],
    ]).get(info.Status) ?? 'unknown';
    if (cancelled) state = 'failed';
    // O núcleo valida a atribuição e a revisão do envelope.
    if (routedClosed && typeof info.Archived === 'boolean' && !info.Error &&
        Array.isArray(info.PendingPermissions) && info.PendingPermissions.length === 0 &&
        !timeline.error && !incompleteStatuses.has(timeline.status) && !cancelledStatuses.has(timeline.status) &&
        !timeline.truncated && hasHistoryOpening(items[0]) && hasResultEnvelope(text) &&
        !items.some(item => !readable(item?.type) || item.type === 'error' || item.error ||
          (item.type === 'tool_call' && item.status !== 'completed') ||
          incompleteStatuses.has(item.status) || cancelledStatuses.has(item.status) ||
          cancelledStatuses.has(item.type))) {
      state = 'completed';
    }
    return {
      ...execution, ...this.executionSettings(info), state, text,
      // Only an explicit capacity signal from the bound inspect response counts.
      ...(routed && (info.Saturation === true || info.saturation === true) &&
        info.Saturation !== false && info.saturation !== false ? { saturation: true } : {}),
      ...(cancelled ? { cancelled: true } : {}),
      createdAt: info.CreatedAt ?? null, updatedAt: info.UpdatedAt ?? null, usage: info.LastUsage ?? null,
    };
  }

  async cancel(executionId) {
    // stop accepts prefixes. Verify the full id before interrupting any agent.
    await identity(executionId);
    await cli('stop', '--', executionId);
  }
}

// O transporte só admite o mesmo daemon local verificado pela CLI.
export async function withMonitorRpc(operate, { expectedHost, home, localStatus } = {}) {
  const status = localStatus ?? await invoke([...(home ? ['--home',home] : []),'status'], {timeout:5000});
  const { localIdentity } = await import('../core/monitor-install.mjs');
  const key = localIdentity(status, home);
  if ((expectedHost && expectedHost !== key) || !status.listen ||
      (process.env.FABRICA_ROUTING_HOST_ID && process.env.FABRICA_ROUTING_HOST_ID !== status.serverId))
    throw Error('HOST_UNAVAILABLE');
  const { randomUUID } = await import('node:crypto');
  const { DaemonClient } = createRequire(import.meta.url)('./monitor-client.cjs');
  const client = new DaemonClient({url:'ws://'+status.listen+'/ws',clientId:randomUUID(),
    clientType:'cli',reconnect:{enabled:false},connectTimeoutMs:3000});
  let timer;
  const work = async () => {
    await client.connect();
    if ((await client.listHosts()).self.serverId !== status.serverId) throw Error('HOST_UNAVAILABLE');
    return operate((method,input) => client.invokePluginRpc('fabrica-monitor',method,input),status.serverId);
  };
  try {
    return await Promise.race([work(),new Promise((_,reject) => {
      timer=setTimeout(()=>reject(Error('MONITOR_PENDING')),10000);
    })]);
  } finally {
    clearTimeout(timer);
    await client.close();
  }
}

export async function probeMonitor(expectedHost, home, localStatus) {
  const { CatalogReplySchema, LiveReplySchema } = createRequire(import.meta.url)('./monitor-client.cjs');
  return withMonitorRpc(async rpc => {
    const cursors = new Set();
    let cursor, incomplete=false;
    do {
      const page = await rpc('monitor.catalog',{version:1,filter:'all',...(cursor && {cursor})});
      if (!CatalogReplySchema.safeParse(page).success || !page.ok) return 'unavailable';
      const {rows,unavailable,partial}=page.data;
      incomplete ||= unavailable > 0 || (partial && !page.data.cursor);
      if (rows.length) {
        const {target,generation}=rows[0];
        const response=await rpc('monitor.read',{version:1,target});
        return LiveReplySchema.safeParse(response).success && response.ok && response.data.frame.generation >= generation &&
          ['project','run','edition'].every(k=>target[k] && response.data.target?.[k]===target[k])
          ? 'read' : 'unavailable';
      }
      cursor=page.data.cursor;
      if (cursors.has(cursor)) return 'unavailable';
      cursors.add(cursor);
    } while (cursor);
    return incomplete ? 'unavailable' : 'empty';
  }, {expectedHost,home,localStatus});
}
