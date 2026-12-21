import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { readQualityFile } from '../tdd-orchestrator/lib/quality.mjs';
import { isRouted, validateRoutingCheckpoint } from './routing-config.mjs';
import { progressPublisher } from './progress-projection.mjs';
import { routingError } from './routing-authority.mjs';

export { captureInventory as inventory } from '../tdd-orchestrator/lib/quality.mjs';

const sha256 = value => createHash('sha256').update(value).digest('hex');
const sameDirectory = (before, after) => before.dev === after.dev && before.ino === after.ino;
const checkpointName = 'checkpoint.json';
const decoder = new TextDecoder('utf-8', { fatal: true });
const unsafePathCharacters = /[<>:"/\\|?*\x00-\x1f\x7f]/;
const windowsDeviceName = /^(?:con|prn|aux|nul|conin\$|conout\$|com[0-9¹²³]|lpt[0-9¹²³])(?: *\.|$)/i;
const portableSegment = name => name && name === name.trim() && !name.endsWith('.') &&
  name.toLowerCase() !== '.git' && !unsafePathCharacters.test(name) && !windowsDeviceName.test(name);
export const isPortableRunId = value => typeof value === 'string' && Boolean(portableSegment(value));
const basePath = runId => `.factory/runs/${runId}/base`;
// Both versions of begin persist the ordered scope as the slice task's writes.
function isSlice(state) {
  const { root, baseline, alignment, tests, sources, documents = [], tasks } = state;
  if (typeof root !== 'string' || !baseline?.files || !alignment ||
      !Array.isArray(tests) || !tests.length || !Array.isArray(sources) || !sources.length ||
      !Array.isArray(documents) || !Array.isArray(tasks)) return false;

  const scope = [...tests, ...sources, ...documents];
  return tasks.some(task => task?.taskId === 'slice' && task.cwd === root &&
    Array.isArray(task.writes) && task.writes.length === scope.length &&
    scope.every((file, index) => task.writes[index] === file));
}

function inspectDirectory(directory) {
  const stat = fs.lstatSync(directory, { bigint: true });
  if (!stat.isDirectory() || stat.isSymbolicLink() || path.relative(directory, fs.realpathSync(directory))) {
    throw Error(`checkpoint path must be a real directory: ${directory}`);
  }
  return stat;
}

function findEntry(parent, name, relative) {
  const absolute = path.join(parent, name);
  const aliases = fs.readdirSync(parent).filter(entry => entry.toLowerCase() === name.toLowerCase());
  if (!aliases.length && !fs.lstatSync(absolute, { throwIfNoEntry: false })) return;
  if (aliases.length !== 1 || aliases[0] !== name) throw Error(`noncanonical path: ${relative}`);
  return absolute;
}

function findDirectory(parent, name, create = false) {
  const directory = findEntry(parent, name, path.join(parent, name));
  if (!directory) {
    if (!create) return;
    try { fs.mkdirSync(path.join(parent, name), { mode: 0o700 }); }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
    const directory = findDirectory(parent, name);
    if (!directory) throw Error(`checkpoint directory disappeared: ${name}`);
    return directory;
  }
  return { directory, identity: inspectDirectory(directory) };
}

function findParent(root, parts, create) {
  let parent = root;
  for (const part of parts) {
    const location = findDirectory(parent, part, create);
    if (!location) return;
    parent = location.directory;
  }
  return parent;
}

function scopedFile(root, file, createParents = false) {
  const parts = file.split('/');
  if (!parts.every(portableSegment)) throw Error(`invalid portable path: ${file}`);
  const name = parts.pop();
  const parent = findParent(root, parts, createParents);
  if (!parent) return;
  const existing = findEntry(parent, name, file);
  const stat = existing && fs.lstatSync(existing, { bigint: true });
  if (stat && (!stat.isFile() || stat.nlink !== 1n || path.relative(existing, fs.realpathSync(existing)))) {
    throw Error(`not a canonical single regular file: ${file}`);
  }
  return { absolute: path.join(parent, name), stat };
}

export function sliceBase({ runId, baseline, tests, sources, documents = [] }) {
  return [...tests, ...sources, ...documents].map(file => ({
    file,
    copy: `${basePath(runId)}/${file}`,
    hash: Object.hasOwn(baseline.files, file) ? baseline.files[file] : undefined,
  }));
}

function requireEmptyBase(root, runId) {
  if (!isPortableRunId(runId)) throw Error('invalid run ID');
  const relative = basePath(runId);
  const directory = findParent(root, relative.split('/'), false);
  if (directory && fs.readdirSync(directory).length) throw Error(`orphaned slice base: ${relative}`);
}

export function checkSlicePaths(root, files) {
  // A shared prefix must have one spelling and kind even before it exists on disk.
  const prefixes = new Map();
  for (const file of files) {
    scopedFile(root, file);
    const parts = file.split('/');
    let prefix = parts[0];
    for (let index = 0; index < parts.length; index++) {
      if (index > 0) prefix += `/${parts[index]}`;
      const key = prefix.toLowerCase();
      const isFile = index === parts.length - 1;
      const previous = prefixes.get(key);
      if (previous && (previous.prefix !== prefix || previous.isFile !== isFile)) {
        throw Error(`Invalid scope: conflicting path prefix ${prefix} (previously ${previous.prefix})`);
      }
      prefixes.set(key, { prefix, isFile });
    }
  }
}

export function checkNewSliceBase(root, runId, files) {
  inspectDirectory(root);
  requireEmptyBase(root, runId);
  checkSlicePaths(root, files);
}

export function preserveSliceBase(state) {
  const { root, runId } = state;
  inspectDirectory(root);
  requireEmptyBase(root, runId);
  for (const { file, copy, hash } of sliceBase(state)) {
    if (hash === undefined) continue;
    const bytes = readQualityFile(root, file);
    if (sha256(bytes) !== hash) throw Error(`original differs from the initial inventory: ${file}`);
    const { absolute } = scopedFile(root, copy, true);
    // Keep every earlier copy if capture is interrupted. Recovery uses the committed inventory.
    const descriptor = fs.openSync(absolute, 'wx', 0o600);
    try {
      const checked = scopedFile(root, copy)?.stat;
      if (!checked || !sameDirectory(checked, fs.fstatSync(descriptor, { bigint: true }))) {
        throw Error(`slice base file identity changed: ${copy}`);
      }
      fs.writeFileSync(descriptor, bytes);
      fs.fsyncSync(descriptor);
    } finally { fs.closeSync(descriptor); }
  }
  verifySliceBase(state);
}

export function verifySliceBase(state) {
  if (!isSlice(state)) return;
  const { root } = state;
  inspectDirectory(root);
  const files = sliceBase(state);
  checkSlicePaths(root, files.map(({ file }) => file));
  for (const { copy, hash } of files) {
    const present = scopedFile(root, copy)?.stat;
    if (hash === undefined) {
      if (present) throw Error(`unexpected slice base copy for an initially absent file: ${copy}`);
    } else {
      if (!present) throw Error(`missing slice base copy: ${copy}`);
      if (sha256(readQualityFile(root, copy)) !== hash) throw Error(`divergent slice base copy: ${copy}`);
    }
  }
}

function syncDirectory(directory) {
  // Node cannot open directory handles for fsync on Windows.
  if (process.platform === 'win32') return;
  const descriptor = fs.openSync(directory, 'r');
  try { fs.fsyncSync(descriptor); }
  finally { fs.closeSync(descriptor); }
}

function jsonValue(_key, value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean' || Number.isFinite(value)) return value;
  if (typeof value === 'object' && (Array.isArray(value) || [Object.prototype, null].includes(Object.getPrototypeOf(value))) && !Object.getOwnPropertySymbols(value).length) {
    return value;
  }
  throw Error('checkpoint requires a JSON value');
}

function encodeCheckpoint(runId, version, value) {
  const schemaVersion = isRouted(value) ? 2 : 1;
  const body = JSON.parse(JSON.stringify({ schemaVersion, runId, version, value }, jsonValue));
  return { ...body, checksum: sha256(JSON.stringify(body)) };
}

function latestVersion(directory) {
  const versions = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && /^\.pending-[a-zA-Z0-9]{6}$/.test(entry.name)) continue;
    const version = Number(entry.name);
    if (!entry.isDirectory() || !Number.isSafeInteger(version) || version < 1 || String(version) !== entry.name) {
      throw Error(`invalid checkpoint entry: ${entry.name}`);
    }
    versions.push(version);
  }
  versions.sort((a, b) => a - b);
  if (versions.some((version, index) => version !== index + 1)) throw Error('checkpoint history has missing versions');
  return versions.length;
}

function decodeCheckpoint(bytes, runId, version, root) {
  let record;
  try { record = JSON.parse(decoder.decode(bytes)); }
  catch { throw routingError('ROUTING_CHECKPOINT_INVALID'); }
  let routed = false;
  try {
    const { schemaVersion, runId: recordedRun, version: recordedVersion, value, checksum } = record;
    const body = { schemaVersion, runId: recordedRun, version: recordedVersion, value };
    routed = schemaVersion === 2 || isRouted(value);
    if (Object.keys(record).length !== 5 || schemaVersion !== (isRouted(value) ? 2 : 1) || recordedRun !== runId || recordedVersion !== version
      || !Object.hasOwn(record, 'value') || checksum !== sha256(JSON.stringify(body))) {
      throw Error('checkpoint metadata or checksum mismatch');
    }
    if (routed) validateRoutingCheckpoint(value, root, runId);
    return { version, value };
  } catch (error) {
    if (routed) throw routingError('ROUTING_CHECKPOINT_INVALID');
    throw Error(`corrupt checkpoint ${version}: ${error.message}`, { cause: error });
  }
}

function staleVersion(expectedVersion, actualVersion) {
  return Object.assign(Error(`stale checkpoint version: expected ${expectedVersion}, current ${actualVersion}`), {
    code: 'CHECKPOINT_STALE_VERSION',
  });
}

export function openRun(root, runId, options = undefined) {
  if (!isPortableRunId(runId)) {
    throw Error('invalid run ID');
  }
  if (typeof root !== 'string' || !root.trim()) throw Error('project root required');
  const projectRoot = path.resolve(root);
  const rootIdentity = inspectDirectory(projectRoot);
  let publish;
  try { publish = progressPublisher(options?.progress); }
  catch { /* An unavailable optional destination leaves the store usable. */ }

  function checkpointDirectory(create = false) {
    if (!sameDirectory(rootIdentity, inspectDirectory(projectRoot))) throw Error('project root identity changed');
    let location = { directory: projectRoot };
    for (const name of ['.factory', 'runs', runId, 'checkpoints']) {
      location = findDirectory(location.directory, name, create);
      if (!location) return;
    }
    return location;
  }

  function read() {
    for (let attempt = 0; ; attempt++) {
      const location = checkpointDirectory();
      const version = location ? latestVersion(location.directory) : 0;
      if (!version) return { version: 0, value: null };
      const file = path.join(location.directory, String(version), checkpointName);
      const relative = path.relative(projectRoot, file).split(path.sep).join('/');
      let bytes;
      try { bytes = readQualityFile(projectRoot, relative); }
      catch (error) {
        // On POSIX, another writer can change the ancestor directory link count.
        if (attempt < 3 && error.message.startsWith('path identity changed:')) continue;
        throw Object.assign(routingError('ROUTING_CHECKPOINT_INVALID'), { cause: error });
      }
      return decodeCheckpoint(bytes, runId, version, projectRoot);
    }
  }

  function save(value, expectedVersion) {
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 0 || expectedVersion === Number.MAX_SAFE_INTEGER) {
      throw Error('invalid expected checkpoint version');
    }
    const current = read();
    if (current.version !== expectedVersion) throw staleVersion(expectedVersion, current.version);
    if (expectedVersion === 0 && value && isSlice(value) &&
        (value.runId !== runId || path.resolve(value.root) !== projectRoot)) throw Error('slice checkpoint target mismatch');
    const version = expectedVersion + 1;
    if (current.version && (isRouted(current.value) !== isRouted(value) ||
        current.value?.routing?.digest !== value?.routing?.digest)) throw routingError('ROUTING_CHECKPOINT_INVALID');
    if (isRouted(value)) validateRoutingCheckpoint(value, projectRoot, runId);
    const record = encodeCheckpoint(runId, version, value);
    const { directory, identity } = checkpointDirectory(true);
    const staging = fs.mkdtempSync(path.join(directory, '.pending-'));
    const stagingIdentity = inspectDirectory(staging);
    const stagedFile = path.join(staging, checkpointName);
    let written = false;
    let committed = false;
    try {
      const descriptor = fs.openSync(stagedFile, 'wx', 0o600);
      written = true;
      try {
        fs.writeFileSync(descriptor, `${JSON.stringify(record, null, 2)}\n`);
        fs.fsyncSync(descriptor);
      } finally { fs.closeSync(descriptor); }
      syncDirectory(staging);

      const checked = checkpointDirectory();
      if (!checked || !sameDirectory(identity, checked.identity) || !sameDirectory(stagingIdentity, inspectDirectory(staging))) {
        throw Error('checkpoint directory identity changed');
      }
      // Publishing a populated directory makes the generation visible in one step.
      // An already-published generation is nonempty, so a concurrent writer cannot replace it.
      try { fs.renameSync(staging, path.join(directory, String(version))); }
      catch (error) {
        const code = error?.code;
        // Windows can report EPERM for a nonempty destination.
        const possibleCollision = code === 'EEXIST' || code === 'ENOTEMPTY' ||
          (process.platform === 'win32' && code === 'EPERM');
        if (!possibleCollision) throw error;
        const observed = read();
        if (observed.version >= version) throw staleVersion(expectedVersion, observed.version);
        throw error;
      }
      // Publication is visible here even if the durability sync below fails.
      committed = true;
      for (let ancestor = directory; ancestor !== projectRoot; ancestor = path.dirname(ancestor)) syncDirectory(ancestor);
      syncDirectory(projectRoot);
    } finally {
      if (!committed && sameDirectory(stagingIdentity, inspectDirectory(staging))) {
        if (written) fs.unlinkSync(stagedFile);
        fs.rmdirSync(staging);
      }
    }
    const saved = { version, value: record.value };
    if (isRouted(saved.value)) publish?.({ confirm }, current, saved);
    return saved;
  }

  function confirm(version) {
    if (!Number.isSafeInteger(version) || version < 1) throw Error('invalid checkpoint version');
    function directories() {
      const location = checkpointDirectory();
      if (!location) throw Error('checkpoint directory missing');
      const entries = [[path.join(location.directory, String(version)),
        inspectDirectory(path.join(location.directory, String(version)))]];
      for (let directory = location.directory; ; directory = path.dirname(directory)) {
        entries.push([directory, inspectDirectory(directory)]);
        if (directory === projectRoot) return entries;
      }
    }
    const before = directories();
    const record = read();
    if (record.version !== version) throw staleVersion(version, record.version);
    for (const [directory] of before.slice(1)) syncDirectory(directory);
    const current = read();
    const after = directories();
    if (!isDeepStrictEqual(record, current) ||
        after.some(([directory, identity], index) =>
          directory !== before[index][0] || !sameDirectory(identity, before[index][1])))
      throw Error('checkpoint changed during confirmation');
  }

  checkpointDirectory();
  // Bind readers to the caller's identity independently of legacy checkpoint contents.
  return Object.defineProperties({ read, save, confirm }, {
    projectRoot: { value: projectRoot },
    runId: { value: runId },
  });
}
