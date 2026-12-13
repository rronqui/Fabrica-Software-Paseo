import assert from 'node:assert/strict';
import test from 'node:test';
import { selectCandidate } from '../core/selection.mjs';

function candidate(model, options = {}) {
  return {
    provider: 'primary',
    model,
    effort: 'medium',
    capabilities: ['read', 'write'],
    profile: 'development',
    cost: 2,
    available: true,
    ...options,
  };
}

test('selection excludes disallowed, unavailable, incapable and unaffordable candidates', () => {
  const eligible = candidate('eligible', { provider: 'alternate', effort: 'high' });
  const candidates = [
    candidate('disallowed', { provider: 'outside', cost: 0 }),
    candidate('unavailable', { available: false, cost: 0 }),
    candidate('read-only', { capabilities: ['read'], cost: 0 }),
    candidate('expensive', { cost: 3 }),
    candidate('unpriced', { cost: null }),
    eligible,
  ];

  assert.deepEqual(selectCandidate({
    candidates,
    allowedProviders: ['primary', 'alternate'],
    required: ['read', 'write'],
    preferredProfile: 'development',
    preferredProvider: 'primary',
    maxCost: 2,
  }), eligible);
});

test('selection ranks eligible candidates by profile, provider and then known cost', () => {
  const cheapest = candidate('cheapest', { profile: 'economy', cost: 0 });
  const profileMatch = candidate('profile-match', { provider: 'alternate', cost: 1 });
  const providerMatch = candidate('provider-match', { cost: 3 });
  const options = {
    allowedProviders: ['primary', 'alternate'],
    required: ['write'],
    preferredProfile: 'development',
    preferredProvider: 'primary',
  };

  assert.deepEqual(selectCandidate({
    ...options,
    candidates: [cheapest, profileMatch],
  }), profileMatch);
  assert.deepEqual(selectCandidate({
    ...options,
    candidates: [cheapest, profileMatch, providerMatch],
  }), providerMatch);

  const unpriced = candidate('unpriced', { cost: null });
  const lowerCost = candidate('lower-cost', { cost: 1 });
  assert.deepEqual(selectCandidate({
    ...options,
    candidates: [unpriced, providerMatch, lowerCost],
  }), lowerCost);
});

test('an unpriced candidate is available without a cap and rejected with a monetary cap', () => {
  const unpriced = candidate('unpriced', { cost: null });
  const options = {
    candidates: [unpriced],
    allowedProviders: ['primary'],
    required: ['write'],
  };

  assert.deepEqual(selectCandidate(options), unpriced);
  assert.throws(() => selectCandidate({ ...options, maxCost: 2 }));
});
