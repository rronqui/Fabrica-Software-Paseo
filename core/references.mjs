import fs from 'node:fs';
import path from 'node:path';
import { digest, sha } from './factory-config.mjs';
import { isPortableRunId, scopedFile } from './store.mjs';

const maxSource = 1048576;
const kinds = new Set(['module', 'contract', 'test', 'architecture', 'decision', 'rule',
  'incident', 'retrospective']);
const privateNames = new Set([
  '.factory', '.omp', 'node_modules', '.aws', '.ssh', '.gnupg', '.azure', '.kube',
  '.docker', '.config', '.envrc', '.npmrc', '.netrc', '_netrc', '.pypirc', '.git-credentials',
  '.gitconfig', '.codex', '.paseo', '.yarnrc', '.yarnrc.yml', 'id_rsa', 'id_dsa', 'id_ed25519', 'id_ecdsa'
]);
const invalid = 'REFERENCE_INVALID';
const denied = 'REFERENCE_DENIED';
const stale = 'REFERENCE_STALE';
const limit = 'REFERENCE_LIMIT';
const stats = { bigint: true };
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const hash = value => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
const identity = stat => [String(stat.dev), String(stat.ino)];
const same = (a, b) => a.dev === b.dev && a.ino === b.ino;

class ReferenceErrorCode extends Error {}

function requireValid(condition, code = invalid) {
  if (!condition) throw new ReferenceErrorCode(code);
}

function sourcePath(file) {
  requireValid(typeof file === 'string' && file.length > 0);
  for (const name of file.split('/')) {
    requireValid(isPortableRunId(name) && name.isWellFormed() &&
      !privateNames.has(name.toLowerCase()) &&
      !/(?:^|\.)(?:env|envrc|credentials?|secrets?)(?:[._-]|$)/i.test(name) &&
      !/\.(?:pem|key|p12|pfx|jks|kdbx)$/i.test(name), denied);
  }
}

// Never expose an OS diagnostic or a path from scopedFile.
function inspect(operation) {
  try {
    return operation();
  } catch (error) {
    if (error instanceof ReferenceErrorCode) throw error;
    throw Error(error.code === 'ENOENT' || error.code === 'ESTALE' ? stale : denied);
  }
}

function rootPath(root) {
  requireValid(typeof root === 'string' && root.trim() && root.isWellFormed() && !root.includes('\0'));
  const absolute = path.resolve(root);
  requireValid(!/^[\\/]{2}/.test(root) && !/^[\\/]{2}/.test(absolute), denied);
  return absolute;
}

function directory(name) {
  const entry = fs.lstatSync(name, stats);
  requireValid(entry.isDirectory() && !entry.isSymbolicLink(), denied);
  return entry;
}

function physicalRoot(absolute) {
  const before = directory(absolute);
  const canonical = fs.realpathSync(absolute);
  requireValid(canonical === absolute, denied);
  requireValid(same(before, directory(absolute)), stale);
  return { root: canonical, rootId: identity(before) };
}

export function projectId(root) {
  return inspect(() => digest(physicalRoot(rootPath(root))));
}

function snapshot(root, file) {
  const project = digest(physicalRoot(root));
  const found = scopedFile(root, file);
  requireValid(found?.stat, stale);
  const parents = [];
  let parent = root;
  for (const name of file.split('/').slice(0, -1)) {
    parent = path.join(parent, name);
    parents.push(directory(parent));
  }
  return { ...found, project, parents };
}

function checkFile(expected, current) {
  requireValid(current.isFile() && current.nlink === 1n && same(expected, current) &&
    current.size === expected.size && current.ctimeNs === expected.ctimeNs &&
    current.mtimeNs === expected.mtimeNs, stale);
}

function confirm(root, file, before) {
  const current = snapshot(root, file);
  requireValid(current.project === before.project &&
    before.parents.every((entry, i) => same(entry, current.parents[i])), stale);
  checkFile(before.stat, current.stat);
}

// Pin the named file before reading. Never grow the allocation on a concurrent append.
function capture(root, file, before) {
  const { O_RDONLY, O_NOFOLLOW, O_NONBLOCK } = fs.constants;
  try {
    const fd = fs.openSync(before.absolute, O_RDONLY | (O_NOFOLLOW ?? 0) | (O_NONBLOCK ?? 0));
    try {
      checkFile(before.stat, fs.fstatSync(fd, stats));
      confirm(root, file, before);
      const bytes = Buffer.alloc(Number(before.stat.size));
      for (let offset = 0; offset < bytes.length;) {
        const count = fs.readSync(fd, bytes, offset, bytes.length - offset, offset);
        requireValid(count > 0, stale);
        offset += count;
      }
      checkFile(before.stat, fs.fstatSync(fd, stats));
      confirm(root, file, before);
      return bytes;
    } finally {
      fs.closeSync(fd);
    }
  } catch (error) {
    throw Error(['EACCES', 'EPERM'].includes(error.code) ? denied : stale);
  }
}

function validText(text) {
  return typeof text === 'string' && text.isWellFormed() &&
    !/^\uFEFF|[\x00-\x08\x0e-\x1f\x7f]/.test(text);
}

// Only immutable captures share line offsets. No path lookup or authorization is cached.
const offsets = new WeakMap();

export function readSourceFile(root, file, allowedPaths, maxBytes = maxSource) {
  requireValid(Array.isArray(allowedPaths) && allowedPaths.every(name => typeof name === 'string') &&
    new Set(allowedPaths).size === allowedPaths.length);
  requireValid(allowedPaths.includes(file), denied);
  sourcePath(file);
  requireValid(Number.isSafeInteger(maxBytes) && maxBytes >= 0);
  const absolute = rootPath(root);
  const before = inspect(() => snapshot(absolute, file));
  requireValid(before.stat.size <= BigInt(Math.min(maxSource, maxBytes)), limit);
  const bytes = capture(absolute, file, before);
  let text;
  try {
    text = decoder.decode(bytes);
  } catch {
    throw Error(invalid);
  }
  requireValid(validText(text));
  const source = Object.freeze({
    project: before.project, path: file, sha256: sha(bytes), identity: digest(identity(before.stat)),
    size: bytes.length, text
  });
  offsets.set(source, [0]);
  return source;
}

const locationKeys = ['startLine', 'endLine', 'kind', 'subject'];
const refKeys = ['version', 'project', 'path', 'sha256', ...locationKeys];

function shape(value, keys, optional) {
  requireValid(value && typeof value === 'object' &&
    [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
    keys.every(key => Object.hasOwn(value, key)));
  for (const key of Reflect.ownKeys(value)) {
    const field = Object.getOwnPropertyDescriptor(value, key);
    requireValid((keys.includes(key) || key === optional) && field.enumerable && Object.hasOwn(field, 'value'));
  }
}

function short(value) {
  return validText(value) && value.trim() && Buffer.byteLength(value) <= 256;
}

function validateLocation(value) {
  const { startLine, endLine, kind, subject } = value;
  requireValid(Number.isSafeInteger(startLine) && startLine > 0 &&
    Number.isSafeInteger(endLine) && endLine >= startLine && kinds.has(kind) &&
    short(subject) && (!Object.hasOwn(value, 'anchor') || short(value.anchor)));
}

function checkSource(source) {
  if (offsets.has(source)) return;
  shape(source, ['project', 'path', 'sha256', 'identity', 'size', 'text']);
  sourcePath(source.path);
  requireValid(hash(source.project) && hash(source.sha256) && hash(source.identity) &&
    Number.isSafeInteger(source.size) && source.size >= 0 && validText(source.text));
  requireValid(source.size <= maxSource, limit);
  requireValid(Buffer.byteLength(source.text) === source.size && sha(source.text) === source.sha256, stale);
}

function excerpt(source, location) {
  const { startLine, endLine } = location;
  const { text } = source;
  const starts = offsets.get(source) ?? [0];
  const breaks = /\r\n?|\n/g;
  breaks.lastIndex = starts.at(-1);
  while (starts.length <= endLine && breaks.exec(text)) starts.push(breaks.lastIndex);
  requireValid(starts.length >= endLine && starts[endLine - 1] < text.length, stale);
  const value = text.slice(starts[startLine - 1], starts[endLine] ?? text.length).replace(/(?:\r\n?|\n)$/, '');
  requireValid(!Object.hasOwn(location, 'anchor') || value.includes(location.anchor), stale);
  return value;
}

export function makeReference(source, location) {
  shape(location, locationKeys, 'anchor');
  validateLocation(location);
  checkSource(source);
  excerpt(source, location);
  const { project, path, sha256 } = source;
  return { version: 1, project, path, sha256, ...location };
}

export function verifyReference(source, ref) {
  shape(ref, refKeys, 'anchor');
  requireValid(ref.version === 1 && hash(ref.project) && hash(ref.sha256));
  sourcePath(ref.path);
  validateLocation(ref);
  checkSource(source);
  requireValid(source.project === ref.project && source.path === ref.path && source.sha256 === ref.sha256, stale);
  return excerpt(source, ref);
}
