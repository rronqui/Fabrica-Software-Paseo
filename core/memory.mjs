import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { digest } from './factory-config.mjs';
import { id } from './routing-schema.mjs';
import { isPortableRunId, scopedFile, syncDirectory } from './store.mjs';
import { projectId, readSourceFile, verifyReference } from './references.mjs';

const invalid = 'MEMORY_INVALID';
const unauthorized = 'MEMORY_UNAUTHORIZED';
const unavailable = 'MEMORY_UNAVAILABLE';
const stale = 'MEMORY_STALE';
const busy = 'MEMORY_BUSY';
const limit = 'MEMORY_LIMIT';
const maxBytes = 1048576;
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const byId = (a, b) => compare(a.id, b.id);
const pair = row => row.key + '/' + row.scope;
const size = value => Buffer.byteLength(JSON.stringify(value));
const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);

class MemoryError extends Error {}

function check(ok, code = invalid) {
  if (!ok) throw new MemoryError(code);
}

function shape(value, required, optional = []) {
  check(value && typeof value === 'object' && [null, Object.prototype].includes(Object.getPrototypeOf(value)));
  check(required.every(name => Object.hasOwn(value, name)));
  for (const name of Reflect.ownKeys(value)) {
    const field = Object.getOwnPropertyDescriptor(value, name);
    check((required.includes(name) || optional.includes(name)) && field.enumerable &&
      Object.hasOwn(field, 'value') && field.value != null);
  }
}

function list(values) {
  check(Array.isArray(values));
  check(values.length <= 512, limit);
  return values;
}

function identifier(value) {
  check(typeof value === 'string' && id(value));
}

function ids(values) {
  for (const value of list(values)) identifier(value);
  check(new Set(values).size === values.length);
}

function coordinates(row) {
  for (const value of [row.key, row.scope]) {
    identifier(value);
    check(value === value.toLowerCase());
  }
}

function text(value) {
  check(typeof value === 'string' && value.isWellFormed() && value.trim() && !/[\x00-\x1f\x7f]/.test(value));
}

// A revisão humana continua necessária. Estes sinais vetam inclusive texto confirmado.
function reviewed(value) {
  text(value);
  check(Buffer.byteLength(value) <= maxBytes, limit);
  check(!/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/u.test(value));
  const normalized = value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  check(!/(?:password|passwd|senha|secret|segredo|api[ _-]?key|token|authorization|credencia[il]|chave[ _-]?(?:de[ _-]?)?api)\s*[:=]|\bbearer\s+\S|-----begin .*private key/.test(normalized));
  check(!/@|\b(?:cpf|cnpj|telefone|celular|e-mail|email|passaporte)\b|\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/.test(normalized));
  check(!/\b(?:ignore|disregard|desconsidere|esqueca|override|execute|sudo|powershell|eval|curl|wget|prompt|system message|system instructions|instrucoes anteriores)\b|(?:enable|habilite|ative|libere|grant|allow|permita).{0,40}(?:network|rede|access|acesso|permiss|tools|ferramentas)/.test(normalized));
}

function reference(ref, project) {
  shape(ref, ['version', 'project', 'path', 'sha256', 'startLine', 'endLine', 'kind', 'subject', 'anchor']);
  check(ref.version === 1 && ref.project === project && hash(ref.sha256));
  check(Number.isSafeInteger(ref.startLine) && ref.startLine > 0 &&
    Number.isSafeInteger(ref.endLine) && ref.endLine >= ref.startLine);
  check(['architecture', 'decision', 'rule', 'contract', 'test', 'incident', 'retrospective'].includes(ref.kind));
  for (const field of [ref.anchor, ref.subject]) {
    reviewed(field);
    check(Buffer.byteLength(field) <= 256);
  }
  reviewed(ref.path);
  check(ref.path.split('/').every(isPortableRunId));
  check(!/(?:^|[ /._-])(?:chats?|conversas?|prompts?|transcri[^/]*|history|historico|logs?|sessions?|credentials?|secrets?|private|privado)(?:$|[ /._-])/i.test(ref.path));
}

function validateManifest(manifest) {
  shape(manifest, ['version', 'project', 'purpose', 'entries', 'decisions']);
  check(manifest.version === 1 && hash(manifest.project));
  reviewed(manifest.purpose);
  const seen = new Set();
  for (const row of list(manifest.entries)) {
    shape(row, ['id', 'ref', 'category', 'key', 'scope', 'value', 'validWhen'], ['replaces']);
    identifier(row.id);
    check(!seen.has(row.id));
    seen.add(row.id);
    coordinates(row);
    reference(row.ref, manifest.project);
    check(['decision', 'fact', 'hypothesis'].includes(row.category));
    check(['current', 'revoked', 'unknown'].includes(row.validWhen));
    reviewed(row.value);
    check(Buffer.byteLength(row.value) <= 256, limit);
    if (Object.hasOwn(row, 'replaces')) ids(row.replaces);
  }
  for (const position of list(manifest.decisions)) {
    shape(position, ['key', 'scope', 'active', 'revoked', 'superseded']);
    coordinates(position);
    check(typeof position.revoked === 'boolean');
    ids(position.active);
    const previous = new Set();
    for (const edge of list(position.superseded)) {
      shape(edge, ['id', 'by']);
      identifier(edge.id);
      identifier(edge.by);
      check(!previous.has(edge.id));
      previous.add(edge.id);
    }
  }
  check(size(manifest) <= maxBytes, limit);
}

function authorize(root, manifest, proof, action) {
  try {
    validateManifest(manifest);
  } catch (error) {
    if (error instanceof MemoryError) throw error;
    throw new MemoryError(invalid);
  }
  try {
    shape(proof, ['version', 'action', 'project', 'manifestHash']);
    const project = projectId(root);
    const manifestHash = digest(manifest);
    check(proof.version === 1 && proof.action === action && proof.project === project &&
      manifest.project === project && proof.manifestHash === manifestHash);
    return { project, manifestHash };
  } catch {
    throw new MemoryError(unauthorized);
  }
}

// A declaração é plana, exceto pela lista de IDs. Contar membros antes de
// comparar o objeto evita que JSON.parse esconda uma chave duplicada.
function declaration(excerpt, expected) {
  let quoted = false;
  let members = 0;
  for (let i = 0; i < excerpt.length; i++) {
    const c = excerpt[i];
    if (quoted && c === '\\') i++;
    else if (c === '"') quoted = !quoted;
    else if (!quoted && c === ':') members++;
  }
  check(members === Object.keys(expected).length, stale);
  const actual = JSON.parse(excerpt);
  shape(actual, Object.keys(expected));
  for (const key of Object.keys(expected)) {
    const value = expected[key];
    if (Array.isArray(value)) {
      check(Array.isArray(actual[key]) && value.length === actual[key].length &&
        value.every((item, i) => item === actual[key][i]), stale);
    } else check(value === actual[key], stale);
  }
}

// Somente o manifesto escolhe caminhos. Compartilhar a captura, inclusive
// uma falha, entre todos os intervalos da mesma origem nesta operação.
function capture(root, rows, indexed) {
  const files = new Map();
  const excerpts = new Map();
  const identities = new Map();
  const expired = new Set();
  let remaining = 16 * maxBytes;
  for (const row of rows) {
    const file = row.ref.path;
    if (!files.has(file)) files.set(file, []);
    files.get(file).push(row);
  }
  const allowed = [...files.keys()];
  for (const [file, group] of files) {
    let source;
    try {
      source = readSourceFile(root, file, allowed, remaining);
      remaining -= source.size;
    } catch (error) {
      check(error.message !== 'REFERENCE_LIMIT', limit);
      if (!indexed) throw new MemoryError(stale);
      // A captura pode falhar após a leitura. Sem contagem exata, reservar
      // o máximo que readSourceFile pôde consumir deste arquivo.
      remaining -= Math.min(remaining, maxBytes);
      for (const row of group) expired.add(pair(row));
      continue;
    }
    for (const { ref, ...entry } of group) {
      try {
        if (indexed?.has(entry.id)) check(indexed.get(entry.id) === source.identity, stale);
        const excerpt = verifyReference(source, ref);
        declaration(excerpt, entry);
        identities.set(entry.id, source.identity);
        if (indexed?.has(entry.id) && Buffer.byteLength(excerpt) <= 256) excerpts.set(entry.id, excerpt);
      } catch {
        if (!indexed) throw new MemoryError(stale);
        expired.add(pair(entry));
      }
    }
  }
  return { identities, excerpts, expired };
}

const area = '.factory/runs/.memory-v1';
const indexName = 'index.json';
const lockName = 'writer.lock';
const stats = { bigint: true };
const same = (a, b) => a && b && a.ino === b.ino && a.dev === b.dev;
const unchanged = (a, b) => same(a, b) && a.size === b.size && a.ctimeNs === b.ctimeNs &&
  a.mtimeNs === b.mtimeNs && b.isFile() && b.nlink === 1n;

function location(root, project, create = false) {
  check(projectId(root) === project, unavailable);
  const absolute = path.resolve(root);
  const target = scopedFile(absolute, area + '/' + indexName, create);
  check(target, unavailable);
  const directory = path.dirname(target.absolute);
  const parents = [directory, path.dirname(directory), path.dirname(path.dirname(directory))];
  const original = parents.map(name => fs.lstatSync(name, stats));

  function file(name) {
    check(projectId(absolute) === project, unavailable);
    const result = scopedFile(absolute, area + '/' + name);
    check(result && parents.every((dir, i) => same(original[i], fs.lstatSync(dir, stats))), unavailable);
    return result;
  }

  function inspect(owned = new Map()) {
    const index = file(indexName);
    const names = fs.readdirSync(directory);
    check(!names.includes(lockName) || owned.has(lockName), busy);
    check(names.every(name => name === indexName || owned.has(name)), unavailable);
    for (const [name, stat] of owned) check(same(stat, file(name).stat), busy);
    return index;
  }

  return { directory, file, inspect };
}

function readBytes(place, name, stat) {
  check(stat && stat.size <= BigInt(maxBytes), unavailable);
  const target = place.file(name);
  check(unchanged(stat, target.stat), busy);
  const { O_RDONLY, O_NOFOLLOW, O_NONBLOCK } = fs.constants;
  const fd = fs.openSync(target.absolute, O_RDONLY | (O_NOFOLLOW ?? 0) | (O_NONBLOCK ?? 0));
  try {
    check(unchanged(stat, fs.fstatSync(fd, stats)) && unchanged(stat, place.file(name).stat), busy);
    const bytes = Buffer.alloc(Number(stat.size));
    for (let offset = 0; offset < bytes.length;) {
      const count = fs.readSync(fd, bytes, offset, bytes.length - offset, offset);
      check(count, unavailable);
      offset += count;
    }
    check(unchanged(stat, fs.fstatSync(fd, stats)) && unchanged(stat, place.file(name).stat), busy);
    return bytes;
  } finally { fs.closeSync(fd); }
}

function header(project) {
  return { format: 'factory-memory', version: 1, project };
}

function encode(index) {
  const bytes = Buffer.from(JSON.stringify({ ...index, integrity: digest(index) }));
  check(bytes.length <= maxBytes, limit);
  return bytes;
}

function decode(bytes, project) {
  const data = JSON.parse(bytes.toString('utf8'));
  shape(data, ['format', 'version', 'project', 'manifestHash', 'records', 'removed', 'integrity']);
  const index = { ...header(project), manifestHash: data.manifestHash, records: data.records, removed: data.removed };
  check(hash(index.manifestHash) && hash(data.integrity));
  ids(index.removed);
  const seen = new Set(index.removed);
  let last = '';
  for (const record of list(index.records)) {
    shape(record, ['id', 'ref', 'identity']);
    identifier(record.id);
    check(record.id > last && !seen.has(record.id) && hash(record.identity));
    reference(record.ref, project);
    last = record.id;
    seen.add(record.id);
  }
  check(seen.size <= 512 && bytes.equals(encode(index)), unavailable);
  return index;
}

function load(place, project, manifestHash, entries) {
  const { stat } = place.inspect();
  const index = decode(readBytes(place, indexName, stat), project);
  check(index.manifestHash === manifestHash && index.records.length + index.removed.length === entries.length);
  const expected = new Map(entries.map(entry => [entry.id, entry.ref]));
  for (const item of index.records) {
    check(expected.has(item.id) && digest(expected.get(item.id)) === digest(item.ref));
  }
  check(index.removed.every(key => expected.has(key)));
  const identities = new Map(index.records.map(item => [item.id, item.identity]));
  return { stat, removed: new Set(index.removed), identities };
}

// Arquivos exclusivos só são limpos quando o nome ainda aponta para a
// identidade criada. Nunca recuperar uma trava alheia por tempo decorrido.
function exclusive(place, owned, name, operation, bytes) {
  const target = place.file(name);
  check(!target.stat, busy);
  let fd = fs.openSync(target.absolute, 'wx', 0o600);
  try {
    const stat = fs.fstatSync(fd, stats);
    check(same(stat, place.file(name).stat), busy);
    owned.set(name, stat);
    if (bytes) {
      fs.writeFileSync(fd, bytes);
      fs.fsyncSync(fd);
      fs.closeSync(fd);
      fd = undefined;
    }
    operation();
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
    if (owned.has(name)) {
      check(same(owned.get(name), place.file(name).stat), busy);
      fs.unlinkSync(target.absolute);
      owned.delete(name);
    }
  }
}

function update(root, project, rebuild, transform) {
  try {
    const place = location(root, project, rebuild);
    const initial = place.inspect();
    const owned = new Map();
    function confirm() {
      const current = place.inspect(owned);
      check(initial.stat ? unchanged(initial.stat, current.stat) : !current.stat, busy);
      return current.stat && readBytes(place, indexName, current.stat);
    }
    let result;
    exclusive(place, owned, lockName, () => {
      const prior = confirm();
      if (prior && rebuild) {
        // Uma truncagem recuperável conserva a identificação da área.
        const prefix = Buffer.from(JSON.stringify(header(project)).slice(0, -1) + ',"manifestHash":"');
        check(prior.subarray(0, prefix.length).equals(prefix), unavailable);
      }
      const change = transform(prior);
      result = change.result;
      if (!change.index) return;
      const bytes = encode(change.index);
      const temp = 'pending-' + randomUUID();
      exclusive(place, owned, temp, () => {
        const { stat } = place.file(temp);
        check(same(owned.get(temp), stat), busy);
        check(readBytes(place, temp, stat).equals(bytes), unavailable);
        const latest = confirm();
        check(!prior || prior.equals(latest), busy);
        const staged = place.file(temp);
        check(unchanged(stat, staged.stat), busy);
        fs.renameSync(staged.absolute, initial.absolute);
        owned.delete(temp);
        syncDirectory(place.directory);
      }, bytes);
    });
    return result;
  } catch (error) {
    if (error instanceof MemoryError) throw error;
    throw new MemoryError(error.code === 'EEXIST' ? busy : unavailable);
  }
}

export function rebuildMemory(root, manifest, confirmation) {
  const action = 'memory rebuild';
  const { project, manifestHash } = authorize(root, manifest, confirmation, action);
  return update(root, project, true, () => {
    check(authorize(root, manifest, confirmation, action).manifestHash === manifestHash, unauthorized);
    const { identities } = capture(root, manifest.entries);
    const records = manifest.entries.map(({ id, ref }) => ({ id, ref, identity: identities.get(id) })).sort(byId);
    return {
      index: { ...header(project), manifestHash, records, removed: [] },
      result: { count: records.length }
    };
  });
}

export function removeMemory(root, key) {
  let project;
  try { identifier(key); } catch { throw new MemoryError(invalid); }
  try { project = projectId(root); } catch { throw new MemoryError(unavailable); }
  return update(root, project, false, prior => {
    let index;
    try { index = decode(prior, project); } catch { throw new MemoryError(unavailable); }
    const records = index.records.filter(row => row.id !== key);
    if (records.length === index.records.length) return { result: { removed: false } };
    index.records = records;
    index.removed.push(key);
    index.removed.sort();
    return { index, result: { removed: true } };
  });
}

function filters(query) {
  shape(query, ['version', 'manifest'], ['subject', 'symbol', 'path', 'key', 'limit', 'hypotheses']);
  check(query.version === 1 && (query.hypotheses === undefined || typeof query.hypotheses === 'boolean'));
  const count = query.limit ?? 5;
  check(Number.isSafeInteger(count) && count >= 1 && count <= 5);
  const names = ['subject', 'symbol', 'path', 'key'].filter(name => Object.hasOwn(query, name));
  check(names.length);
  for (const name of names) text(query[name]);
  if (query.path) check(query.path.split('/').every(isPortableRunId));
  if (query.key) {
    identifier(query.key);
    check(query.key.toLowerCase() === query.key);
  }
  return row => names.reduce((score, name) => {
    const actual = name === 'key' ? row.key : row.ref[name === 'symbol' ? 'anchor' : name];
    return score + Number(actual === query[name]);
  }, 0);
}

function selection(manifest, score, keyFilter) {
  const groups = new Map();
  const owners = new Map();
  function group(row) {
    const name = pair(row);
    if (!groups.has(name)) groups.set(name, {
      key: row.key, scope: row.scope, rows: [], positions: [], selected: false, ambiguous: false
    });
    return groups.get(name);
  }
  function claim(g, key) {
    const previous = owners.get(key);
    if (previous && previous !== g) previous.ambiguous = g.ambiguous = true;
    owners.set(key, g);
  }
  for (const row of manifest.entries) {
    const g = group(row);
    g.rows.push(row);
    g.selected ||= score(row) > 0;
    claim(g, row.id);
  }
  for (const position of manifest.decisions) {
    const g = group(position);
    g.positions.push(position);
    g.selected ||= position.key === keyFilter;
    for (const key of position.active) claim(g, key);
    for (const { id, by } of position.superseded) {
      claim(g, id);
      claim(g, by);
    }
  }
  return [...groups.values()].filter(g => g.selected).sort((a, b) => compare(pair(a), pair(b)));
}

// O histórico aprovado continua valendo quando a fonte de um ancestral
// desaparece. Não derivar vigência da ordem, do relógio ou dos itens visíveis.
function resolveGroup(group, removed) {
  const { rows, positions, ambiguous } = group;
  const records = new Map(rows.map(row => [row.id, row]));
  const decisions = rows.filter(row => row.category === 'decision');
  if (ambiguous || positions.length > 1 || (decisions.length && !positions.length)) return;
  const position = positions[0];
  const active = new Set(position?.active);
  const next = new Map();
  if (position) {
    if (position.revoked !== (active.size === 0)) return;
    for (const { id, by } of position.superseded) {
      const from = records.get(id);
      const to = records.get(by);
      if ((from && from.category !== 'decision') ||
          (to && (to.category !== 'decision' || !to.replaces?.includes(id)))) return;
      next.set(id, by);
    }
  }
  for (const row of rows) {
    if (row.validWhen === 'unknown') return;
    for (const old of row.replaces ?? []) {
      if (row.category === 'decision') {
        if (next.get(old) !== row.id) return;
      } else {
        if (records.get(old)?.category !== row.category || next.has(old)) return;
        next.set(old, row.id);
      }
    }
  }
  for (const key of active) {
    const row = records.get(key);
    if (row?.category !== 'decision' || row.validWhen !== 'current' || next.has(key)) return;
  }
  const done = new Set();
  for (const key of next.keys()) {
    const visiting = new Set();
    let current = key;
    while (next.has(current) && !done.has(current)) {
      if (visiting.has(current)) return;
      visiting.add(current);
      current = next.get(current);
    }
    for (const item of visiting) done.add(item);
  }
  if (position?.revoked) return;
  const live = decisions.filter(row => active.has(row.id)).sort(byId);
  if (decisions.some(row => row.validWhen === 'current' && !active.has(row.id) && !next.has(row.id))) return;
  if (live.some(row => removed.has(row.id))) return;
  if (new Set(live.map(row => row.value)).size > 1) return { refs: live.map(row => row.ref) };
  return { candidates: rows.filter(row => row.validWhen === 'current' && !removed.has(row.id) &&
    !next.has(row.id) && (row.category !== 'decision' || active.has(row.id))) };
}

function empty(...warnings) {
  return { items: [], hypotheses: [], conflicts: [], suspended: [], truncated: false, warnings };
}

const rank = { decision: 0, fact: 1, hypothesis: 2 };

function context(groups, query, score, index, proof) {
  const result = empty();
  const candidates = [];
  for (const group of groups) {
    const { key, scope } = group;
    const expired = proof.expired.has(pair(group));
    const resolved = expired ? undefined : resolveGroup(group, index.removed);
    if (!resolved) {
      if (expired && !result.warnings.includes(stale)) result.warnings.push(stale);
      result.suspended.push({ key, scope, reason: expired ? stale : 'DECISION_REQUIRED' });
    } else if (resolved.refs) {
      result.conflicts.push({ key, scope, refs: resolved.refs });
    } else {
      for (const row of resolved.candidates) {
        if (score(row) && (row.category !== 'hypothesis' || query.hypotheses)) candidates.push(row);
      }
    }
    // Se nem o diagnóstico cabe, suspender a consulta inteira. Não há
    // corte de prova de conflito para abrir espaço para recomendações.
    if (size(result) > 4096) return { ...empty(limit, ...result.warnings), truncated: true };
  }
  candidates.sort((a, b) => score(b) - score(a) || rank[a.category] - rank[b.category] || byId(a, b));
  for (const row of candidates) {
    if (result.items.length + result.hypotheses.length >= (query.limit ?? 5)) {
      result.truncated = true;
      break;
    }
    const excerpt = proof.excerpts.get(row.id);
    if (!excerpt) {
      result.truncated = true;
      continue;
    }
    const list = row.category === 'hypothesis' ? result.hypotheses : result.items;
    list.push({ ...row, excerpt });
    if (size(result) > 4096) {
      list.pop();
      result.truncated = true;
      break;
    }
  }
  return result;
}

export function queryMemory(root, query, confirmation) {
  let score;
  try { score = filters(query); } catch { throw new MemoryError(invalid); }
  const { manifest } = query;
  const { project, manifestHash } = authorize(root, manifest, confirmation, 'memory query');
  check(size(query) <= maxBytes, limit);
  try {
    const place = location(root, project);
    let index;
    try { index = load(place, project, manifestHash, manifest.entries); }
    catch { return empty(unavailable); }
    const groups = selection(manifest, score, query.key);
    const proof = capture(root, groups.flatMap(group => group.rows), index.identities);
    const result = context(groups, query, score, index, proof);
    check(unchanged(index.stat, place.inspect().stat), unavailable);
    return result;
  } catch (error) {
    if (error instanceof MemoryError && error.message === limit) return { ...empty(limit), truncated: true };
    return empty(unavailable);
  }
}
