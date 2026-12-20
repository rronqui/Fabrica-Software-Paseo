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

export function preferenceChain(targets, selectors) {
  const origins = ['demand', 'personalProject', 'personalGlobal', 'defaults'];
  let candidates = targets;
  const preferences = origins.map((origin, index) => {
    const selector = selectors[index];
    if (!selector) return { origin, outcome: 'absent' };
    const preferred = candidates.filter(target => matches(target, selector));
    if (!preferred.length) return { origin, outcome: 'incompatible', selector };
    candidates = preferred;
    return { origin, outcome: 'applied', selector };
  });
  return { candidates, preferences };
}
