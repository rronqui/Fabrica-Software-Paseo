import { routingError } from './routing-authority.mjs';

import { baseAssignment } from './routing-stage.mjs';

export function routingAttempts(state, job, prefix = false) {
  const jobs = prefix ? state.jobs.slice(0, state.jobs.indexOf(job) + 1) : state.jobs;
  const history = jobs.filter(entry => entry.routingKey === job.routingKey);
  const base = baseAssignment(job.routingKey);
  if (!base || !history.includes(job) || history.length > 3 ||
      history.some((entry, index) => entry.executionAttempt !== index + 1 ||
        entry.assignmentId !== base + (index ? index + 1 : '') ||
        entry.previousAssignmentId !== history[index - 1]?.assignmentId ||
        state.jobs.filter(other => other.assignmentId === entry.assignmentId).length !== 1))
    throw routingError('ROUTING_EXECUTION_ATTEMPT_INVALID');
  return history;
}
