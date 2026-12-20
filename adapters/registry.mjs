import { routingError } from '../core/routing-authority.mjs';

export function adapterName(plan) {
  if (Object.hasOwn(plan, 'adapter') && plan.adapter !== 'paseo') throw Error('INVALID_ADAPTER');
  return 'paseo';
}

// Keep the module specifier fixed and defer loading until a remote action needs it.
export async function loadAdapter(plan, expectedCwd) {
  adapterName(plan);
  try {
    const { Paseo } = await import('./paseo.mjs');
    return new Paseo(expectedCwd);
  } catch {
    throw routingError('ADAPTER_UNAVAILABLE');
  }
}
