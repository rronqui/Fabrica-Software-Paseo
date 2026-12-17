import { isDeepStrictEqual as equal } from 'node:util';
import { isValidSemVer } from '../bin/lib.mjs';

// Compare validated SemVer values without rounding numeric identifiers.
export function semverLessThan(left, right) {
  const split = value => value.split('+')[0].split(/-(.*)/s);
  const [leftCore, leftPre] = split(left), [rightCore, rightPre] = split(right);
  const leftParts = leftCore.split('.').map(BigInt), rightParts = rightCore.split('.').map(BigInt);
  for (let i = 0; i < 3; i++) if (leftParts[i] !== rightParts[i]) return leftParts[i] < rightParts[i];
  if (leftPre === undefined || rightPre === undefined) return leftPre !== undefined && rightPre === undefined;
  const a = leftPre.split('.'), b = rightPre.split('.');
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] === b[i]) continue;
    if (a[i] === undefined || b[i] === undefined) return a[i] === undefined;
    const an = /^\d+$/.test(a[i]), bn = /^\d+$/.test(b[i]);
    if (an && bn) return BigInt(a[i]) < BigInt(b[i]);
    if (an !== bn) return an;
    return a[i] < b[i];
  }
  return false;
}

const manifest = '.release-please-manifest.json';
const lock = 'package-lock.json';
const changelog = 'CHANGELOG.md';
const decode = blob => new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(blob.bytes);

function json(blob) {
  const source = decode(blob);
  // JSON.parse discards duplicate keys. Count all member names before accepting
  // its projection, including escaped spellings and nested lockfile entries.
  let members = 0;
  const value = JSON.parse(source, (_, item) => {
    if (item && typeof item === 'object' && !Array.isArray(item)) members += Object.keys(item).length;
    return item;
  });
  for (const token of source.matchAll(/"(?:[^"\\]|\\.)*"\s*(:)?/g)) if (token[1]) members--;
  if (members || !value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid release JSON');
  return value;
}

function addedSection(before, after, target, prior, version) {
  const prefix = '# Changelog\n\n';
  if (!before.startsWith(prefix) || !after.startsWith(prefix) || !after.endsWith(before.slice(prefix.length))) return false;
  const section = after.slice(prefix.length, after.length - (before.length - prefix.length));
  const compare = 'https://' + target.host + '/' + target.repository + '/compare/v' + prior + '...v' + version;
  const [heading, ...notes] = section.split('\n');
  const link = '## [' + version + '](' + compare + ')';
  return heading.startsWith(link) && /^ \(\d{4}-\d{2}-\d{2}\)$/.test(heading.slice(link.length)) &&
    section.endsWith('\n\n') && notes.some(line => /^\* \S/.test(line)) &&
    notes.every(line => !line || /^(?:### |\* )\S/.test(line));
}

// Identify the root Node release from the protected base alone, even when
// the proposed title or generated files cannot yet be verified.
export function versionIdentity(base, baseRef) {
  const config = json(base.get('release-please-config.json'));
  const unit = config.packages?.['.'];
  if (unit?.['release-type'] !== 'node' || unit['include-component-in-tag'] !== false ||
    Object.keys(config.packages).length !== 1) return null;
  const pkg = json(base.get('package.json'));
  const component = unit.component ?? pkg.name;
  if (typeof component !== 'string' || !component.trim() || !pkg.name) return null;
  return { pkg, sourceRef: 'release-please--branches--' + baseRef + '--components--' + component };
}

// Compare the raw Git trees before any local text equivalences or ignored
// files are added to the inventories.
export function generatedVersion(base, head, target) {
  const files = new Set(['package.json', manifest, changelog]);
  if (base.has(lock)) files.add(lock);
  if (base.size !== head.size) return null;
  for (const [name, blob] of base) {
    const next = head.get(name);
    if (blob.mode !== next?.mode || files.has(name) !== (blob.digest !== next.digest)) return null;
  }
  const identity = versionIdentity(base, target.baseRef);
  if (!identity || target.sourceRef !== identity.sourceRef) return null;
  const { pkg } = identity, proposed = json(head.get('package.json'));
  const prior = pkg.version, version = proposed.version;
  if (!isValidSemVer(prior) || !isValidSemVer(version) || !semverLessThan(prior, version) ||
    !equal({ ...pkg, version }, proposed)) return null;
  const previous = json(base.get(manifest));
  if (previous['.'] !== prior || !equal({ ...previous, '.': version }, json(head.get(manifest)))) return null;
  if (files.has(lock)) {
    const expected = json(base.get(lock));
    if (expected.version !== prior || expected.packages?.['']?.version !== prior) return null;
    expected.version = expected.packages[''].version = version;
    if (!equal(expected, json(head.get(lock)))) return null;
  }
  return addedSection(decode(base.get(changelog)), decode(head.get(changelog)), target, prior, version)
    ? version : null;
}
