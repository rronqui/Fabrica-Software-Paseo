// Private durable registry of retrospective issue occurrences (contract §18, registry).
// Lives in HOME/.config/fabrica/retro-issues/, outside the target and the distribution.
// Nothing stored here grants permission; credentials are never written. Per key: a draft before the
// reservation, an immutable decision receipt published exclusively, immutable receipts of each advance
// (known number, PARTIAL, CONFIRMED) also published exclusively, and the current state after it.
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { validProposalId } from '../retro/lib/control.mjs';
import { isPortableRunId } from './store.mjs';

export const RETRO_STATES = ['SKIPPED', 'PENDING', 'AWAITING_APPROVAL', 'UNKNOWN', 'PARTIAL', 'CONFIRMED'];
const PRE_RESERVATION = ['PENDING', 'AWAITING_APPROVAL'];
const DECIDED = ['SKIPPED', 'UNKNOWN', 'PARTIAL', 'CONFIRMED'];
const AFTER = { SKIPPED: ['SKIPPED'], UNKNOWN: ['UNKNOWN', 'PARTIAL', 'CONFIRMED'], PARTIAL: ['PARTIAL', 'CONFIRMED'],
  CONFIRMED: ['CONFIRMED'] };
const NEXT = { UNKNOWN: ['UNKNOWN', 'PARTIAL', 'CONFIRMED'], PARTIAL: ['CONFIRMED'], CONFIRMED: [] };
const FIELDS = ['actor', 'code', 'contentDigest', 'decidedAt', 'decision', 'intentAt', 'key', 'marker', 'number',
  'origin', 'preview', 'project', 'proof', 'revision', 'state', 'url', 'version'];
const FROZEN = ['actor', 'contentDigest', 'decidedAt', 'decision', 'intentAt', 'key', 'marker', 'origin', 'preview',
  'project', 'proof', 'revision', 'version'];
const PROJECT = ['fullName', 'host', 'id', 'owner', 'repo', 'visibility'];
const NAME = /^[A-Za-z0-9._-]+$/;
const HEX64 = /^[0-9a-f]{64}$/;
const RECORD_FILE = /^([0-9a-f]{64})\.json$/;
const DECISION_FILE = /^([0-9a-f]{64})\.decision$/;
const CURRENT_FILE = /^([0-9a-f]{64})\.current$/;
const ADVANCE_FILE = /^([0-9a-f]{64})\.(known|partial|confirmed)$/;
// Advance levels after the reservation; a higher level always prevails, whatever the current file says.
const ADVANCES = ['known', 'partial', 'confirmed'];
const advanceOf = record => record.state === 'CONFIRMED' ? 'confirmed' : record.state === 'PARTIAL' ? 'partial'
  : record.state === 'UNKNOWN' && record.number !== null ? 'known' : null;
const rank = record => ADVANCES.indexOf(advanceOf(record));
const TEMP_FILE = /^\.tmp-[0-9a-f]{64}-[0-9a-f]{16}$/;

const sha256 = value => createHash('sha256').update(value).digest('hex');
const untrusted = () => Object.assign(Error('RETRO_STORE_UNTRUSTED'), { code: 'RETRO_STORE_UNTRUSTED' });
const trust = condition => { if (!condition) throw untrusted(); };
const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const keys = (value, expected) => plain(value) && Object.keys(value).sort().join() === [...expected].sort().join();
const nullable = (value, check) => value === null || check(value);
const text = value => typeof value === 'string' && value !== '';
const positive = value => Number.isSafeInteger(value) && value > 0;
// Only existing records may use the original ID grammar. All writes use validProposalId.
const historicalProposalId = value => text(value) && value === value.trim() && !/[\x00-\x1f\x7f]/.test(value);
const samePath = (a, b) => process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;

// Windows may briefly hold a just-written file (indexing or antivirus). Retry a few times, synchronously.
const TRANSIENT = ['EPERM', 'EACCES', 'EBUSY'];
const pause = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
function retrying(operation) {
  for (let attempt = 1; ; attempt++) {
    try { return operation(); } catch (error) {
      if (attempt >= 20 || !TRANSIENT.includes(error?.code)) throw error;
      pause(attempt * 5);
    }
  }
}
// A leftover temporary is ignored by every reader; removal is best effort.
const discard = name => { try { retrying(() => fs.rmSync(name, { force: true })); } catch { /* ignored by readers */ } };

export const retroIssueKey = ({ root, runId, proposal }) => sha256(JSON.stringify([root, runId, proposal]));

// Nullable fields become mandatory as soon as the corresponding fact is recorded.
function coherent(record) {
  const { project, state, decision, code, number, url, actor, preview, decidedAt, intentAt, contentDigest } = record;
  if (PRE_RESERVATION.includes(state)) {
    return [decision, actor, decidedAt, intentAt, contentDigest, number, url].every(value => value === null) &&
      (state === 'PENDING' ? text(code) && preview === null : code === null && project !== null && preview !== null);
  }
  if (!project || !text(actor) || !Number.isFinite(Date.parse(decidedAt))) return false;
  if (state === 'SKIPPED') {
    return decision === 'refused' && code === 'RETRO_CONSENT_REFUSED' &&
      [intentAt, contentDigest, number, url, preview].every(value => value === null);
  }
  const name = project.owner + '/' + project.repo;
  if (decision !== 'approved' || !positive(project.id) || !project.visibility ||
      project.fullName?.toLowerCase() !== name.toLowerCase() || !Number.isFinite(Date.parse(intentAt)) || !preview) return false;
  const { body, labels, title } = preview;
  if (contentDigest !== sha256(JSON.stringify({ body, labels, title })) ||
      !body.endsWith('<!-- factory-retro:' + record.marker + ' -->')) return false;
  if (number === null) return state === 'UNKNOWN' && code === 'RETRO_RESULT_UNKNOWN' && url === null;
  if (url?.toLowerCase() !== 'https://github.com/' + name.toLowerCase() + '/issues/' + number) return false;
  return (state === 'UNKNOWN' && code === 'RETRO_RESULT_UNKNOWN') ||
    (state === 'PARTIAL' && code === 'LABEL_REPAIR_REQUIRED') || (state === 'CONFIRMED' && code === null);
}

function validRecord(record, key, checkId = validProposalId) {
  if (!keys(record, FIELDS) || record.version !== 1 || record.key !== key || !HEX64.test(key)) return false;
  const { origin, project, preview } = record;
  if (!keys(origin, ['proposal', 'root', 'runId']) || !text(origin.root) || !path.isAbsolute(origin.root) ||
    !isPortableRunId(origin.runId) || !checkId(origin.proposal) || retroIssueKey(origin) !== key) return false;
  if (!nullable(project, value => keys(value, PROJECT) && value.host === 'github.com' && NAME.test(value.owner) &&
    NAME.test(value.repo) && nullable(value.id, positive) && nullable(value.fullName, text) &&
    nullable(value.visibility, v => ['public', 'private', 'internal'].includes(v)))) return false;
  if (!nullable(preview, value => keys(value, ['body', 'labels', 'title']) && typeof value.title === 'string' &&
    typeof value.body === 'string' && Array.isArray(value.labels) && value.labels.every(text))) return false;
  return RETRO_STATES.includes(record.state) && nullable(record.code, text) && typeof record.revision === 'string' &&
    nullable(record.proof, text) && nullable(record.actor, text) && nullable(record.decision, v => ['approved', 'refused'].includes(v)) &&
    nullable(record.decidedAt, text) && nullable(record.contentDigest, v => HEX64.test(v)) &&
    typeof record.marker === 'string' && /^[0-9a-f]{32}$/.test(record.marker) && nullable(record.intentAt, text) &&
    nullable(record.number, positive) && nullable(record.url, text) && coherent(record);
}

/**
 * Open the private registry of the current account. Opening never creates the
 * directory; the first write does, with mode 0o700.
 */
export function openRetroIssueStore({ home }) {
  trust(text(home) && path.isAbsolute(home));
  const parts = ['.config', 'fabrica', 'retro-issues'];
  const directory = path.join(home, ...parts);

  // Every existing component from home is a real directory, without link or junction.
  function inspect() {
    let base;
    try { base = fs.realpathSync(home); } catch { throw untrusted(); }
    let current = home;
    let expected = base;
    for (const part of parts) {
      current = path.join(current, part);
      expected = path.join(expected, part);
      let stat;
      try { stat = fs.lstatSync(current); } catch (error) {
        if (error.code === 'ENOENT') return false;
        throw untrusted();
      }
      trust(stat.isDirectory() && !stat.isSymbolicLink());
      let real;
      try { real = fs.realpathSync(current); } catch { throw untrusted(); }
      trust(samePath(real, expected));
    }
    if (process.platform !== 'win32' && typeof process.getuid === 'function') {
      const stat = fs.statSync(directory);
      trust(stat.uid === process.getuid() && (stat.mode & 0o077) === 0);
    }
    return true;
  }

  function ensure() {
    if (inspect()) return;
    try { fs.mkdirSync(directory, { recursive: true, mode: 0o700 }); } catch { throw untrusted(); }
    trust(inspect());
  }

  const file = name => path.join(directory, name);
  const exists = name => {
    try { fs.lstatSync(file(name)); return true; } catch (error) {
      if (error.code === 'ENOENT') return false;
      throw untrusted();
    }
  };
  const readJson = name => {
    let stat;
    try { stat = fs.lstatSync(file(name)); } catch { throw untrusted(); }
    trust(stat.isFile() && !stat.isSymbolicLink());
    try { return JSON.parse(fs.readFileSync(file(name), 'utf8')); } catch { throw untrusted(); }
  };
  const draftName = key => `${key}.json`;
  const decisionName = key => `${key}.decision`;
  const currentName = key => `${key}.current`;
  const advanceName = (key, level) => `${key}.${level}`;
  const decided = (record, key) => validRecord(record, key, historicalProposalId) && DECIDED.includes(record.state) &&
    record.decision === (record.state === 'SKIPPED' ? 'refused' : 'approved');

  // The decision of a key prevails over any earlier record; a late draft never hides it. The receipt
  // of the decision is immutable; the current state and the advance receipts only advance from it, and
  // the most advanced one prevails, so a late writer of an older current state never moves it back.
  function load(key) {
    if (exists(decisionName(key))) {
      const receipt = readJson(decisionName(key));
      trust(keys(receipt, ['decision', 'version']) && receipt.version === 1 && decided(receipt.decision, key));
      const decision = receipt.decision;
      trust(['SKIPPED', 'UNKNOWN'].includes(decision.state) && decision.number === null);
      const follows = record => decided(record, key) && AFTER[decision.state].includes(record.state) &&
        FROZEN.every(name => JSON.stringify(decision[name]) === JSON.stringify(record[name])) &&
        (decision.number === null || (decision.number === record.number && decision.url === record.url));
      const found = [decision];
      const current = exists(currentName(key)) ? readJson(currentName(key)) : undefined;
      for (const level of ADVANCES) {
        if (!exists(advanceName(key, level))) continue;
        const receipt = readJson(advanceName(key, level));
        trust(keys(receipt, ['advance', 'version']) && receipt.version === 1 && follows(receipt.advance) &&
          advanceOf(receipt.advance) === level);
        found.push(receipt.advance);
      }
      // The mutable copy may lag, but only a durable receipt can prove an advance.
      if (current !== undefined) {
        trust(follows(current) && found.some(record => record.state === current.state &&
          record.number === current.number && record.url === current.url));
      }
      // Every known number is the same.
      const numbered = found.filter(record => record.number !== null);
      trust(numbered.every(record => record.number === numbered[0].number && record.url === numbered[0].url));
      return found.reduce((best, record) => rank(record) > rank(best) ? record : best);
    }
    trust(!exists(currentName(key)) && ADVANCES.every(level => !exists(advanceName(key, level))));
    if (!exists(draftName(key))) return null;
    const record = readJson(draftName(key));
    trust(validRecord(record, key, historicalProposalId) && PRE_RESERVATION.includes(record.state));
    return record;
  }

  // Complete record in an own temporary file, synchronized and closed before publication.
  function temporary(key, value) {
    const temp = file(`.tmp-${key}-${randomBytes(8).toString('hex')}`);
    const fd = fs.openSync(temp, 'wx', 0o600);
    try {
      try {
        const bytes = Buffer.from(JSON.stringify(value));
        let offset = 0;
        while (offset < bytes.length) {
          const count = fs.writeSync(fd, bytes, offset, bytes.length - offset);
          trust(count > 0);
          offset += count;
        }
        fs.fsyncSync(fd);
      } finally { fs.closeSync(fd); }
    } catch (error) {
      discard(temp);
      throw error;
    }
    return temp;
  }

  function replace(key, name, record) {
    const temp = temporary(key, record);
    try { retrying(() => fs.renameSync(temp, file(name))); } finally { discard(temp); }
  }

  // Exclusive publication of a complete receipt: a hard link of the closed temporary fails when the
  // name exists, on Windows and Ubuntu. A receipt is never replaced afterwards.
  function exclusive(key, name, value) {
    const temp = temporary(key, value);
    try {
      try { retrying(() => fs.linkSync(temp, file(name))); } catch (error) {
        if (error.code === 'EEXIST') return false;
        throw untrusted();
      }
    } finally { discard(temp); }
    return true;
  }

  function decide(key, record) {
    if (!exclusive(key, decisionName(key), { version: 1, decision: record })) return false;
    // The current state starts at the decision; without it, readers use the receipt.
    try { replace(key, currentName(key), record); } catch { /* the receipt alone is the decision */ }
    prune(key);
    return true;
  }

  // Removes a draft left beside a decision, for instance by a late preparation.
  function prune(key) {
    if (exists(decisionName(key))) discard(file(draftName(key)));
  }

  return {
    directory,
    inspect,
    keyOf: retroIssueKey,
    read(key) {
      trust(HEX64.test(key));
      return inspect() ? load(key) : null;
    },
    list({ root, runId }) {
      if (!inspect()) return [];
      const seen = new Set();
      const found = [];
      for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        if (TEMP_FILE.test(entry.name)) continue;
        trust(entry.isFile());
        const match = RECORD_FILE.exec(entry.name) ?? DECISION_FILE.exec(entry.name) ?? CURRENT_FILE.exec(entry.name) ??
          ADVANCE_FILE.exec(entry.name);
        trust(match);
        if (seen.has(match[1])) continue;
        seen.add(match[1]);
        const value = load(match[1]);
        if (value && value.origin.root === root && value.origin.runId === runId) found.push(value);
      }
      return found.sort((a, b) => a.origin.proposal < b.origin.proposal ? -1 : a.origin.proposal > b.origin.proposal ? 1 : 0);
    },
    /** Write a state before the reservation, or the refusal as the exclusive decision. */
    put(key, record) {
      trust(validRecord(record, key) && [...PRE_RESERVATION, 'SKIPPED'].includes(record.state));
      trust(record.state !== 'SKIPPED' || record.decision === 'refused');
      ensure();
      const previous = load(key);
      if (previous && DECIDED.includes(previous.state)) return false;
      if (record.state === 'SKIPPED') return decide(key, record);
      if (previous && JSON.stringify(previous) === JSON.stringify(record)) return true;
      replace(key, draftName(key), record);
      return true;
    },
    /** Exclusive reservation of the complete intent: true only for the single winner. */
    reserve(key, record) {
      trust(validRecord(record, key) && record.state === 'UNKNOWN' && record.decision === 'approved' && text(record.intentAt));
      ensure();
      const previous = load(key);
      if (previous && DECIDED.includes(previous.state)) return false;
      return decide(key, record);
    },
    /** Transitions after the reservation never return to an earlier state nor change the frozen identity. */
    update(key, record) {
      trust(validRecord(record, key));
      const previous = load(key);
      trust(previous && previous.state !== 'SKIPPED' && NEXT[previous.state]?.includes(record.state));
      trust(FROZEN.every(name => JSON.stringify(previous[name]) === JSON.stringify(record[name])));
      trust(previous.number === null || (previous.number === record.number && previous.url === record.url));
      // The advance receipt is durable before the current file; a concurrent equal advance already holds it.
      const level = advanceOf(record);
      if (level) exclusive(key, advanceName(key, level), { version: 1, advance: record });
      const best = load(key);
      replace(key, currentName(key), rank(best) > rank(record) ? best : record);
      prune(key);
      return true;
    },
    /** Removes a draft left beside an existing decision. */
    prune(key) {
      trust(HEX64.test(key));
      if (inspect()) prune(key);
    },
  };
}
