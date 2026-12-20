// Consumers bind to the latest real assignment, independently of the send counter.
export function lastAssignment(state, key, legacyId) {
  if (!Object.hasOwn(state, 'routing')) return state.jobs.find(job => job.assignmentId === legacyId);
  return state.jobs.findLast(job => job.routingKey === key && job.state !== 'absent');
}
