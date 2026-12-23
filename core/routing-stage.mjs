import { assignments } from './routing-policy.mjs';
import { routingError } from './routing-authority.mjs';

export const stages = {
  draft: ['draft', 'SDD', 'spec-kit-author'],
  requirements: ['requirements', 'SDD', 'requirements-reader'],
  architecture: ['architecture', 'SDD', 'architect'],
  RED: ['slice', 'RED', 'test-author'],
  GREEN: ['slice', 'GREEN', 'backend-developer'],
  'review-technical': ['Review-technical', 'REVIEW', 'deep-reviewer', 'technical'],
  'review-requirements': ['Review-requirements', 'REVIEW', 'deep-reviewer', 'requirements'],
  validate: ['Validate', 'VALIDATE', 'validator'],
};

export function baseAssignment(key) {
  if (key === 'RED' || key === 'GREEN') return 'Slice' + key;
  if (Object.hasOwn(stages, key)) return stages[key][0];
}

export function stageKey({ phase, taskId, axis }) {
  if (phase === 'SDD') return taskId;
  if (phase === 'REVIEW') return 'review-' + axis;
  if (phase === 'VALIDATE') return 'validate';
  return phase;
}

const sameSet = (values, expected) => Array.isArray(values) && Array.isArray(expected) &&
  values.length === expected.length && new Set(values).size === values.length &&
  values.every(item => expected.includes(item));

// E1 persists the assignment and choice, without repeating request-only powers.
export function checkStage(state, key, entry, dispatch = false) {
  if (!Object.hasOwn(stages, key)) throw routingError('ROUTING_REQUEST_INVALID');
  const [taskId, phase, defaultRole, axis] = stages[key];
  const tasks = state.tasks.filter(task => task.taskId === taskId);
  let role = key === 'GREEN' ? state.implementer ?? defaultRole : defaultRole;
  const { fallbackReason } = entry;
  let validFallback = fallbackReason === undefined;
  if (axis !== undefined) {
    const prior = state.jobs.find(job => job.phase === 'REVIEW');
    validFallback = (fallbackReason == null ||
      (typeof fallbackReason === 'string' && fallbackReason.trim().length > 0)) &&
      (!prior || (prior.fallbackReason ?? null) === (fallbackReason ?? null) && prior.role === entry.role);
    if (fallbackReason) role = 'peer-reviewer';
  }
  if (entry.taskId !== taskId || entry.phase !== phase || entry.axis !== axis ||
      entry.role !== role || !validFallback || tasks.length !== 1 || tasks[0].cwd !== state.root)
    throw routingError('ROUTING_REQUEST_INVALID');
  const rule = assignments[key];
  const writes = rule.write === 'none' ? [] : state[rule.write];
  if (!sameSet(entry.writes, writes) || (rule.write !== 'none' && !writes.length) ||
      !Array.isArray(tasks[0].writes) || !writes.every(file => tasks[0].writes.includes(file)) ||
      (dispatch && !sameSet(entry.required === undefined ? [] : entry.required, rule.test ? ['test'] : [])))
    throw routingError('ROUTING_SCOPE_UNRESOLVED');
}
