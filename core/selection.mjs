const nonempty = value => typeof value === 'string' && value.trim().length > 0;
const price = value => Number.isFinite(value) && value >= 0;

export function selectCandidate({ candidates, allowedProviders, required, preferredProfile, preferredProvider, maxCost }) {
  if (!Array.isArray(allowedProviders) || !Array.isArray(required) || !required.every(nonempty) ||
      (maxCost != null && !price(maxCost))) throw Error('Invalid selection policy');

  const eligible = candidates.filter(option =>
    option?.available === true && [option.provider, option.model, option.effort].every(nonempty) &&
    allowedProviders.includes(option.provider) && Array.isArray(option.capabilities) &&
    required.every(capability => option.capabilities.includes(capability)) &&
    (option.cost == null ? maxCost == null : price(option.cost) && (maxCost == null || option.cost <= maxCost)));
  if (!eligible.length) throw Error('No eligible candidate');
  const prefer = (a, b, key, desired) => desired == null ? 0 :
    Number(b[key] === desired) - Number(a[key] === desired);
  return eligible.sort((a, b) =>
    prefer(a, b, 'profile', preferredProfile) || prefer(a, b, 'provider', preferredProvider) ||
    (a.cost ?? Infinity) - (b.cost ?? Infinity))[0];
}
