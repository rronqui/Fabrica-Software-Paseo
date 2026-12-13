import fs from 'node:fs';
import path from 'node:path';

const attemptLimit = 3;
const fold = value => value.toLowerCase();
const identifier = value => typeof value === 'string' && value.length > 0 && value === value.trim() && !/[\x00-\x1f\x7f]/.test(value);
const uniqueIdentifiers = values => Array.isArray(values) && Array.from(values).every(identifier)
  && new Set(values.map(fold)).size === values.length;
const unsafeSegment = /[<>:"\\|?*\x00-\x1f\x7f]/;
const deviceSegment = /^(?:con|prn|aux|nul|conin\$|conout\$|com[0-9¹²³]|lpt[0-9¹²³])(?: *\.|$)/i;

function inspectWorkingDirectory(cwd) {
  if (!identifier(cwd) || !path.isAbsolute(cwd)) throw Error('task working directory must be absolute');
  const resolved = path.resolve(cwd);
  const native = process.platform === 'win32' ? cwd.replaceAll('/', '\\') : cwd;
  const stat = fs.lstatSync(resolved, { bigint: true, throwIfNoEntry: false });
  if (native !== resolved || !stat?.isDirectory() || path.relative(resolved, fs.realpathSync.native(resolved))) {
    throw Error(`task working directory must be a real, canonical directory: ${cwd}`);
  }
  return { absolute: resolved, stat };
}

function writeScope(cwd, relative) {
  const segments = relative.split('/');
  if (segments.some(segment => !identifier(segment) || segment.endsWith('.') || fold(segment) === '.git'
    || unsafeSegment.test(segment) || deviceSegment.test(segment))) {
    throw Error(`invalid portable write path: ${relative}`);
  }

  // A physical ancestor catches aliases such as bind mounts, even for a new file.
  const anchors = new Map();
  const recordAnchor = (stat, suffix) => {
    if (stat.ino !== 0n) anchors.set(`${stat.dev}:${stat.ino}`, fold(suffix));
  };
  recordAnchor(cwd.stat, segments.join('/'));
  let current = cwd.absolute;
  for (const [index, segment] of segments.entries()) {
    current = path.join(current, segment);
    const stat = fs.lstatSync(current, { bigint: true, throwIfNoEntry: false });
    if (!stat) break;
    const final = index === segments.length - 1;
    if (stat.isSymbolicLink() || (!stat.isDirectory() && (!final || !stat.isFile() || stat.nlink !== 1n))
      || path.relative(current, fs.realpathSync.native(current))) {
      throw Error(`aliased or invalid write path: ${relative}`);
    }
    recordAnchor(stat, segments.slice(index + 1).join('/'));
  }
  const absolute = path.join(cwd.absolute, ...segments).split(path.sep).join('/');
  return { absolute: fold(absolute), anchors };
}

function validateDependencies(plan) {
  const dependents = new Map([...plan.keys()].map(taskId => [taskId, []]));
  const outstanding = new Map();
  const ready = [];
  for (const { taskId, dependencies } of plan.values()) {
    outstanding.set(taskId, dependencies.length);
    if (dependencies.length === 0) ready.push(taskId);
    for (const dependency of dependencies) {
      if (!plan.has(dependency)) throw Error(`unknown dependency for ${taskId}: ${dependency}`);
      dependents.get(dependency).push(taskId);
    }
  }
  for (let index = 0; index < ready.length; index++) {
    for (const dependent of dependents.get(ready[index])) {
      const remaining = outstanding.get(dependent) - 1;
      outstanding.set(dependent, remaining);
      if (remaining === 0) ready.push(dependent);
    }
  }
  if (ready.length !== plan.size) throw Error('dependency cycle in task plan');
}

function inspectPlan(tasks) {
  if (!Array.isArray(tasks)) throw Error('task plan must be an array');
  const plan = new Map();
  const identifiers = new Set();
  for (const task of tasks) {
    if (!task || !identifier(task.taskId)) throw Error('task ID required');
    const { taskId, dependencies, resources, writes, cwd } = task;
    if (identifiers.has(fold(taskId))) throw Error(`duplicate task ID: ${taskId}`);
    if (!uniqueIdentifiers(dependencies) || !uniqueIdentifiers(resources) || !uniqueIdentifiers(writes)) {
      throw Error(`unique dependency, resource and write lists required for ${taskId}`);
    }
    identifiers.add(fold(taskId));
    plan.set(taskId, { taskId, dependencies, resources, writes, cwd });
  }
  validateDependencies(plan);
  for (const task of plan.values()) {
    const cwd = inspectWorkingDirectory(task.cwd);
    task.writes = task.writes.map(relative => writeScope(cwd, relative));
    task.resources = new Set(task.resources.map(fold));
  }
  return plan;
}

export function validatePlan(tasks) {
  inspectPlan(tasks);
}

const containsPath = (parent, child) => parent === '' || child === parent || child.startsWith(`${parent}/`);
const overlappingPaths = (left, right) => containsPath(left, right) || containsPath(right, left);

function overlappingWrites(left, right) {
  if (overlappingPaths(left.absolute, right.absolute)) return true;
  for (const [identity, suffix] of left.anchors) {
    const other = right.anchors.get(identity);
    if (other !== undefined && overlappingPaths(suffix, other)) return true;
  }
  return false;
}

function conflictingTasks(left, right) {
  for (const resource of left.resources) {
    if (right.resources.has(resource)) return true;
  }
  return left.writes.some(scope => right.writes.some(other => overlappingWrites(scope, other)));
}

// This is a read-only readiness check. The coordinator persists the reservation separately.
export function canReserve(input) {
  if (!input || !uniqueIdentifiers(input.completed) || !uniqueIdentifiers(input.active)) return false;
  const { tasks, active, completed, taskId, capacity } = input;
  if (!Number.isSafeInteger(capacity) || active.length >= capacity) return false;
  let plan;
  try { plan = inspectPlan(tasks); }
  catch { return false; }
  const candidate = plan.get(taskId);
  const done = new Set(completed);
  if (!candidate || done.has(taskId) || active.includes(taskId) || active.some(id => done.has(id))) return false;
  const dependenciesComplete = task => task && task.dependencies.every(dependency => done.has(dependency));
  if (!dependenciesComplete(candidate) || ![...active, ...completed].every(id => dependenciesComplete(plan.get(id)))) return false;
  return active.every(id => !conflictingTasks(candidate, plan.get(id)));
}

function checkAttempt(attempt) {
  if (!Number.isSafeInteger(attempt) || attempt < 0 || attempt > attemptLimit) throw Error('invalid attempt counter');
}

export function advanceTaskAttempt({ attempt = 0, reentryIds = [] }, { type, reentryId }) {
  checkAttempt(attempt);
  if (!uniqueIdentifiers(reentryIds) || reentryIds.length > attempt) throw Error('invalid task reentry history');
  if (!['transition', 'reconnect', 'collect', 'reenter'].includes(type)) throw Error('invalid task attempt event');
  if (type === 'reenter' && !identifier(reentryId)) throw Error('task reentry ID required');
  const seen = type === 'reenter' && reentryIds.some(id => fold(id) === fold(reentryId));
  if (type === 'reenter' && attempt < attemptLimit && !seen) {
    attempt++;
    reentryIds = [...reentryIds, reentryId];
  }
  return { attempt, reentryIds: [...reentryIds], blocked: attempt === attemptLimit };
}

export function nextExecutionAttempt(attempt, { terminal = false, retryAuthorized = false } = {}) {
  checkAttempt(attempt);
  if (attempt === 0) return 1;
  return attempt < attemptLimit && terminal === true && retryAuthorized === true ? attempt + 1 : null;
}

export function nextIntegrationAttempt(attempt) {
  checkAttempt(attempt);
  return attempt < attemptLimit ? attempt + 1 : null;
}

export function integrationBlocked(attempt, status) {
  checkAttempt(attempt);
  if (!['pending', 'PASS', 'FAIL'].includes(status)) throw Error('invalid integration status');
  return attempt === attemptLimit && status !== 'PASS';
}
