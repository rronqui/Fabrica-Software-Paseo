import { execFile } from 'node:child_process';
import { join, relative, resolve } from 'node:path';
import { promisify } from 'node:util';

const execute = promisify(execFile);

function required(value, field) {
  if (typeof value !== 'string' || !value.trim()) throw Error(`Invalid ${field}`);
  return value;
}

export function parseResult(text, assignment) {
  const result = JSON.parse(required(text, 'text').trim().replace(/^---[ \t]*\r?\n/, ''));
  if (required(result.assignment, 'assignment') !== assignment.assignmentId ||
      required(result.revision, 'revision') !== assignment.revision) {
    throw Error('Assignment or revision mismatch');
  }
  required(result.status, 'status');
  required(result.evidence, 'evidence');
  return result;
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
  const { file, prefix, env } = command();
  try {
    const { stdout } = await execute(file, [...prefix, '--json', ...args], {
      env, shell: false, windowsHide: true, timeout: 30_000, maxBuffer: 16 * 1024 * 1024,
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

function handle(executionId, cwd) {
  required(executionId, 'executionId');
  if (typeof cwd !== 'string' || !cwd.trim()) {
    throw Object.assign(Error('Missing execution directory'), { executionId });
  }
  return { executionId, cwd };
}

async function identity(executionId) {
  const info = await cli('inspect', '--', required(executionId, 'executionId'));
  if (info.Id !== executionId) throw Error('Execution identity mismatch');
  return info;
}

export class Paseo {
  parseResult = parseResult;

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

  async start({ workspaceId, provider, model, effort, mode, prompt, assignmentId, runId }) {
    const row = await cli('run', '--no-wait', '--workspace', required(workspaceId, 'workspaceId'),
      '--provider', required(provider, 'provider'), '--model', required(model, 'model'),
      '--thinking', required(effort, 'effort'), '--mode', required(mode, 'mode'),
      '--title', assignmentId, ...labels({ assignmentId, runId }), '--', required(prompt, 'prompt'));
    return handle(row.agentId, row.cwd);
  }

  async find({ assignmentId, runId, workspaceId }) {
    required(workspaceId, 'workspaceId');
    const rows = await cli('ls', '--global', '--all', ...labels({ assignmentId, runId }));
    if (!Array.isArray(rows)) throw Error('Invalid execution list');
    if (rows.length === 0) return null;
    const [row] = rows;
    if (rows.length !== 1 || row.labels?.run !== runId || row.labels?.assignment !== assignmentId ||
        row.workspaceId !== workspaceId) throw Error('Ambiguous execution identity');
    return handle(row.id, row.cwd);
  }

  async inspect(executionId) {
    const info = await identity(executionId);
    const timeline = await cli('logs', '--tail', '80', '--', executionId);
    if (timeline.agentId !== executionId) throw Error('Log identity mismatch');
    const last = timeline.items.at(-1);
    const text = last?.type === 'assistant_message' && typeof last.text === 'string' ? last.text : '';
    const state = new Map([
      ['running', 'active'], ['idle', 'completed'], ['failed', 'failed'], ['error', 'failed'],
      ['cancelled', 'failed'], ['canceled', 'failed'], ['stopped', 'failed'],
    ]).get(info.Status) ?? 'unknown';
    return {
      ...handle(executionId, info.Cwd), provider: info.Provider, model: info.Model,
      effort: info.Thinking ?? null, mode: info.Mode ?? null, state, text,
      createdAt: info.CreatedAt ?? null, updatedAt: info.UpdatedAt ?? null, usage: info.LastUsage ?? null,
    };
  }

  async cancel(executionId) {
    // stop accepts prefixes. Verify the full id before interrupting any agent.
    await identity(executionId);
    await cli('stop', '--', executionId);
  }
}


