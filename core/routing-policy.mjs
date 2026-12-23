// Matriz v1 compartilhada por snapshots C e diagnósticos D.
export const assignments = Object.freeze(Object.fromEntries([
  ['draft', 'routine', 'documents', false, 'economy'],
  ['requirements', 'routine', 'none', false, 'economy'],
  ['architecture', 'architecture', 'none', false, 'quality'],
  ['RED', 'development', 'tests', true, 'fit'],
  ['GREEN', 'development', 'sources', true, 'fit'],
  ['review-technical', 'review', 'none', false, 'quality'],
  ['review-requirements', 'review', 'none', false, 'quality'],
  ['validate', 'routine', 'none', true, 'fit'],
].map(([assignment, floor, write, test, rank]) => [assignment, Object.freeze({ floor, write, test, rank })])));

export const routingActions = Object.freeze(['discover', 'doctor', 'simulate', 'explain']);

export function matches(target, selector) {
  return Object.entries(selector).every(([key, value]) => target[key === 'target' ? 'id' : key] === value);
}

export const generalOrigins = Object.freeze(['demand', 'personalProject', 'personalGlobal', 'defaults']);
export const assignmentOrigins = Object.freeze(['demand', 'personalAssignment', ...generalOrigins.slice(1)]);

// Selectors for one key: four general positions in v1, plus the frozen map in v2.
// A null marker names a preference that did not survive the opening filters.
export function chainFor(snapshot, assignment) {
  const selectors = snapshot.preferences.map(item => item.selector);
  if (snapshot.version !== 2 && snapshot.version !== 3) return { origins: generalOrigins, selectors };
  const map = snapshot.assignmentPreferences;
  const value = Object.hasOwn(map, assignment) ? map[assignment] : undefined;
  const own = value === undefined || value === null ? value : { target: value };
  return { origins: assignmentOrigins, selectors: [selectors[0], own, ...selectors.slice(1)] };
}

export function preferenceChain(targets, selectors, origins = generalOrigins) {
  let candidates = targets;
  const preferences = origins.map((origin, index) => {
    const selector = selectors[index];
    if (selector === null) return { origin, outcome: 'incompatible' };
    if (!selector) return { origin, outcome: 'absent' };
    const preferred = candidates.filter(target => matches(target, selector));
    if (!preferred.length) return { origin, outcome: 'incompatible', selector };
    candidates = preferred;
    return { origin, outcome: 'applied', selector };
  });
  return { candidates, preferences };
}
