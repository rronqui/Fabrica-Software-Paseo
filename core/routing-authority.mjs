import { realpathSync, statSync } from 'node:fs';
import { isAbsolute, relative } from 'node:path';
import { id } from './routing-schema.mjs';

const routingErrors = new WeakMap();
export function routingError(code) {
  const error = Object.assign(Error(code), { code });
  routingErrors.set(error, code);
  return error;
}
export const routingErrorCode = error => routingErrors.get(error);
const unverified = () => routingError('ROUTING_IDENTITY_UNVERIFIED');
export const workspaceRefuted = 'ROUTING_WORKSPACE_REFUTED';

export function paseoHome() {
  const home = process.env.PASEO_HOME;
  if (!home || !isAbsolute(home)) throw unverified();
  return home;
}

export function projectAuthority(status, home) {
  if (!id(status?.serverId) || status.home !== home ||
      status.localDaemon !== 'running' || status.connectedDaemon !== 'reachable') throw unverified();
  return { authority: status.serverId };
}

function absolutePath(path) {
  if (typeof path !== 'string' || path.includes('\0') || !isAbsolute(path)) return false;
  const windows = process.platform === 'win32';
  const separator = windows ? /[\\/]/ : '/';
  // A resolução pode eliminar componentes de navegação sem verificar a pasta intermediária.
  if (path.split(separator).some(component => component === '.' || component === '..')) return false;
  if (!windows || /^[a-z]:[\\/]/i.test(path)) return true;
  // UNC exige servidor e compartilhamento, fora dos namespaces de dispositivo.
  const unc = /^[\\/]{2}([^\\/]+)[\\/]([^\\/]+)(?:[\\/]|$)/.exec(path);
  return !!unc && unc[1] !== '?';
}

function readRealDirectory(path) {
  const canonical = realpathSync.native(path);
  if (statSync(canonical).isDirectory()) return canonical;
}

export function realDirectory(path) {
  if (!absolutePath(path)) return undefined;
  try {
    return readRealDirectory(path);
  } catch {
    // A listagem pode conter caminhos que não existem na máquina local.
  }
}

function recordedDirectory(root) {
  if (!absolutePath(root)) return undefined;
  try {
    // O núcleo grava a forma de realpathSync, que pode preservar a caixa no Windows.
    if (realpathSync(root) !== root) return undefined;
    const canonical = readRealDirectory(root);
    if (canonical && (canonical === root || (process.platform === 'win32' && !relative(root, canonical))) &&
        realpathSync(root) === root) return canonical;
  } catch {
    // Sem acesso à raiz original, não há confirmação positiva.
  }
}

export function compareObservedRoot(path, root) {
  if (!absolutePath(root) || !absolutePath(path)) return 'inconclusive';
  const recorded = recordedDirectory(root);
  try {
    const canonical = realpathSync.native(path);
    const entry = statSync(canonical);
    if (entry.isFile()) return 'mismatch';
    if (!entry.isDirectory()) return 'inconclusive';
    if (recorded && recordedDirectory(root) === recorded)
      return canonical === recorded ? 'match' : 'mismatch';
    // Durante uma troca, a própria grafia gravada não refuta a identidade.
    if (relative(root, path) && relative(root, canonical)) return 'mismatch';
  } catch {
    // A falha de resolução deixa a identidade inconclusiva.
  }
  return 'inconclusive';
}

export function resolveListedWorkspace(rows, root, contextId) {
  const cwd = recordedDirectory(root);
  if (!cwd || !Array.isArray(rows)) throw unverified();
  const matches = rows.filter(row => realDirectory(row?.cwd) === cwd);
  const selected = matches.length === 1 ? matches : matches.filter(row => row.workspaceId === contextId);
  if (selected.length !== 1) throw unverified();
  try {
    return projectWorkspace(rows, root, selected[0].workspaceId);
  } catch {
    throw unverified();
  }
}

export function projectWorkspace(rows, root, workspaceId) {
  if (!Array.isArray(rows) || !id(workspaceId)) throw unverified();
  const matches = rows.filter(row => row?.workspaceId === workspaceId);
  if (matches.length > 1) throw routingError(workspaceRefuted);
  if (matches.length !== 1) throw unverified();
  checkWorkspace(matches[0], root, workspaceId);
  return { workspaceId, cwd: root };
}

function checkWorkspace(workspace, root, workspaceId) {
  if (workspace?.workspaceId !== workspaceId) throw unverified();
  const binding = compareObservedRoot(workspace.cwd, root);
  if (binding === 'mismatch') throw routingError(workspaceRefuted);
  if (binding !== 'match' || compareObservedRoot(root, root) !== 'match') throw unverified();
}

async function verifyAuthority(adapter, expectedAuthority, home) {
  try {
    if (paseoHome() !== home) throw unverified();
    const authority = await adapter.authority();
    if (authority?.authority !== expectedAuthority || paseoHome() !== home) throw unverified();
  } catch {
    throw unverified();
  }
}

// Only selection of the first intent may discover an existing workspace by root.
export async function resolveRoutingWorkspace(adapter, target, root, home) {
  await verifyAuthority(adapter, target.authority, home);
  try {
    const workspace = await adapter.resolveWorkspace(root);
    const workspaceId = workspace?.workspaceId;
    if (paseoHome() !== home || !id(workspaceId)) throw unverified();
    checkWorkspace(workspace, root, workspaceId);
    return workspaceId;
  } catch {
    throw unverified();
  }
}

export async function verifyRoutingIdentity(adapter, target, root, workspaceId, home, collecting = false, options) {
  const { authority: expectedAuthority, hostId } = target;
  await verifyAuthority(adapter, expectedAuthority, home);
  try {
    const workspace = options ? await adapter.lookupWorkspace(root, workspaceId, options) :
      await adapter.lookupWorkspace(root, workspaceId);
    if (options?.uniqueRoot) await verifyAuthority(adapter, expectedAuthority, home);
    if (paseoHome() !== home) throw unverified();
    checkWorkspace(workspace, root, workspaceId);
  } catch (error) {
    if (!collecting || error?.code !== workspaceRefuted) throw unverified();
    const sameContext = () => process.env.PASEO_HOME === home && process.env.FABRICA_ROUTING_HOST_ID === hostId;
    if (!sameContext()) throw unverified();
    // Reconfirmar a origem da contradição sem presumir atomicidade entre leituras.
    try {
      const confirmation = await adapter.authority();
      if (confirmation?.authority !== expectedAuthority || !sameContext()) throw unverified();
    } catch {
      throw unverified();
    }
    throw error;
  }
}
