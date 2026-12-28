import fs from 'node:fs';
import path from 'node:path';
import { hash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { readQualityFile } from '../tdd-orchestrator/lib/quality.mjs';
import { isRouted, validateRoutingCheckpoint } from './routing-config.mjs';
import { confirmProgressDirectory, progressEdition, progressPublisher } from './progress-projection.mjs';
import { routingError } from './routing-authority.mjs';
import { checkpointTransition, verifyFactStep, verifyJournalStep } from './factory-state.mjs';

export { captureInventory as inventory } from '../tdd-orchestrator/lib/quality.mjs';

const sha256 = value => hash('sha256',value,'hex');
const sameDirectory = (before, after) => before.dev === after.dev && before.ino === after.ino;
const checkpointName = 'checkpoint.json';
const decoder = new TextDecoder('utf-8', { fatal: true });
const unsafePathCharacters = /[<>:"/\\|?*\x00-\x1f\x7f]/;
const windowsDeviceName = /^(?:con|prn|aux|nul|conin\$|conout\$|com[0-9¹²³]|lpt[0-9¹²³])(?: *\.|$)/i;
const portableSegment = name => name && name === name.trim() && !name.endsWith('.') &&
  name.toLowerCase() !== '.git' && !unsafePathCharacters.test(name) && !windowsDeviceName.test(name);
export const isPortableRunId = value => typeof value === 'string' && Boolean(portableSegment(value));
const basePath = runId => `.factory/runs/${runId}/base`;
// Both versions of begin persist the ordered scope as the slice task's writes.
function isSlice(state) {
  if ([3,4].includes(state.routing?.version)) return true;
  const { root, baseline, alignment, tests, sources, documents = [], tasks } = state;
  if (typeof root !== 'string' || !baseline?.files || !alignment ||
      !Array.isArray(tests) || !tests.length || !Array.isArray(sources) || !sources.length ||
      !Array.isArray(documents) || !Array.isArray(tasks)) return false;

  const scope = [...tests, ...sources, ...documents];
  return tasks.some(task => task?.taskId === 'slice' && task.cwd === root &&
    Array.isArray(task.writes) && task.writes.length === scope.length &&
    scope.every((file, index) => task.writes[index] === file));
}

function inspectDirectory(directory) {
  const stat = fs.lstatSync(directory, { bigint: true });
  if (!stat.isDirectory() || stat.isSymbolicLink() || path.relative(directory, fs.realpathSync(directory))) {
    throw Error(`checkpoint path must be a real directory: ${directory}`);
  }
  return stat;
}

function findEntry(parent, name, relative) {
  const absolute = path.join(parent, name);
  const aliases = fs.readdirSync(parent).filter(entry => entry.toLowerCase() === name.toLowerCase());
  if (!aliases.length && !fs.lstatSync(absolute, { throwIfNoEntry: false })) return;
  if (aliases.length !== 1 || aliases[0] !== name) throw Error(`noncanonical path: ${relative}`);
  return absolute;
}

function findDirectory(parent, name, create = false) {
  const directory = findEntry(parent, name, path.join(parent, name));
  if (!directory) {
    if (!create) return;
    try { fs.mkdirSync(path.join(parent, name), { mode: 0o700 }); }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
    const directory = findDirectory(parent, name);
    if (!directory) throw Error(`checkpoint directory disappeared: ${name}`);
    return directory;
  }
  return { directory, identity: inspectDirectory(directory) };
}

function findParent(root, parts, create) {
  let parent = root;
  for (const part of parts) {
    const location = findDirectory(parent, part, create);
    if (!location) return;
    parent = location.directory;
  }
  return parent;
}

// Existing operational directories only. Match case and refuse links at
// every step. One realpath of the complete chain checks all its prefixes.
function operationalDirectory(root, parts, expectedRoot) {
  let directory = root;
  let identity;
  const stat=fs.lstatSync(root,{bigint:true});
  if (!stat.isDirectory() || expectedRoot && !sameDirectory(stat,expectedRoot)) throw Error('invalid operational root');
  const entries = [[root,stat]];
  for (const part of parts) {
    const entry = findEntry(directory, part, part);
    if (!entry) {
      inspectDirectory(directory);
      return;
    }
    identity = fs.lstatSync(entry, { bigint: true });
    if (!identity.isDirectory() || identity.isSymbolicLink()) throw Error('invalid operational directory');
    entries.push([entry,identity]);
    directory = entry;
  }
  if (path.relative(directory, fs.realpathSync(directory))) throw Error('noncanonical operational directory');
  return {directory, identity, entries};
}

function samePath(before,after) {
  return after && before.entries.length===after.entries.length && before.entries.every(([name,stat],i)=>
    name===after.entries[i][0] && sameDirectory(stat,after.entries[i][1]));
}

export function runsDirectory(root) {
  inspectDirectory(root);
  return findParent(root,['.factory','runs'],true);
}

// Read-only scope for one synchronous journal inspection. Check the
// shared ancestors at both ends, including each batch directory's inode.
export function journalScope(root,runId) {
  if (!isPortableRunId(runId)) throw Error('invalid run ID');
  const parts=['.factory','runs',runId,'journal'];
  const parent=operationalDirectory(root,parts);
  const batches=new Map();
  return {
    directory(batch) {
      if (!/^[a-f0-9-]{36}$/.test(batch)) throw Error('invalid batch');
      if (!batches.has(batch)) batches.set(batch,findDirectory(parent.directory,batch));
      return batches.get(batch).directory;
    },
    // Direct children only. The batch's canonical path is checked on
    // entry and on confirmation. Pin its inode at both ends of each read.
    material(batch,name) {
      if (!/^\d+\.(data|backup|rejected)$/.test(name)) throw Error('invalid journal file');
      const directory=this.directory(batch);
      const current=fs.lstatSync(directory,{bigint:true});
      if (!current.isDirectory() || !sameDirectory(batches.get(batch).identity,current)) throw Error('batch changed');
      const absolute=findEntry(directory,name,name);
      if (!absolute) return;
      const stat=fs.lstatSync(absolute,{bigint:true});
      if (!stat.isFile() || stat.nlink!==1n) throw Error('invalid journal file');
      return {absolute,stat};
    },
    confirm() {
      const after=operationalDirectory(root,parts);
      if (!samePath(parent,after)) throw Error('journal changed');
      for (const [batch,before] of batches) {
        const now=findDirectory(after.directory,batch);
        if (!sameDirectory(before.identity,now.identity)) throw Error('batch changed');
      }
    }
  };
}

export function scopedFile(root, file, createParents = false) {
  const parts = file.split('/');
  if (!parts.every(portableSegment)) throw Error(`invalid portable path: ${file}`);
  const name = parts.pop();
  const parent = parts.length && !createParents ? operationalDirectory(root, parts)?.directory :
    findParent(root, parts, createParents);
  if (!parent) return;
  const existing = findEntry(parent, name, file);
  const stat = existing && fs.lstatSync(existing, { bigint: true });
  if (stat && (!stat.isFile() || stat.nlink !== 1n || path.relative(existing, fs.realpathSync(existing)))) {
    throw Error(`not a canonical single regular file: ${file}`);
  }
  return { absolute: path.join(parent, name), stat };
}

export function sliceBase({ runId, baseline, tests, sources, documents = [] }) {
  return [...tests, ...sources, ...documents].map(file => ({
    file,
    copy: `${basePath(runId)}/${file}`,
    hash: Object.hasOwn(baseline.files, file) ? baseline.files[file] : undefined,
  }));
}

function requireEmptyBase(root, runId) {
  if (!isPortableRunId(runId)) throw Error('invalid run ID');
  const relative = basePath(runId);
  const directory = findParent(root, relative.split('/'), false);
  if (directory && fs.readdirSync(directory).length) throw Error(`orphaned slice base: ${relative}`);
}

export function checkSlicePaths(root, files) {
  // A shared prefix must have one spelling and kind even before it exists on disk.
  const prefixes = new Map();
  for (const file of files) {
    scopedFile(root, file);
    const parts = file.split('/');
    let prefix = parts[0];
    for (let index = 0; index < parts.length; index++) {
      if (index > 0) prefix += `/${parts[index]}`;
      const key = prefix.toLowerCase();
      const isFile = index === parts.length - 1;
      const previous = prefixes.get(key);
      if (previous && (previous.prefix !== prefix || previous.isFile !== isFile)) {
        throw Error(`Invalid scope: conflicting path prefix ${prefix} (previously ${previous.prefix})`);
      }
      prefixes.set(key, { prefix, isFile });
    }
  }
}

export function checkNewSliceBase(root, runId, files) {
  inspectDirectory(root);
  requireEmptyBase(root, runId);
  checkSlicePaths(root, files);
}

export function preserveSliceBase(state) {
  const { root, runId } = state;
  inspectDirectory(root);
  requireEmptyBase(root, runId);
  for (const { file, copy, hash } of sliceBase(state)) {
    if (hash === undefined) continue;
    const bytes = readQualityFile(root, file);
    if (sha256(bytes) !== hash) throw Error(`original differs from the initial inventory: ${file}`);
    const { absolute } = scopedFile(root, copy, true);
    // Keep every earlier copy if capture is interrupted. Recovery uses the committed inventory.
    const descriptor = fs.openSync(absolute, 'wx', 0o600);
    try {
      const checked = scopedFile(root, copy)?.stat;
      if (!checked || !sameDirectory(checked, fs.fstatSync(descriptor, { bigint: true }))) {
        throw Error(`slice base file identity changed: ${copy}`);
      }
      fs.writeFileSync(descriptor, bytes);
      fs.fsyncSync(descriptor);
    } finally { fs.closeSync(descriptor); }
  }
  verifySliceBase(state);
}

export function verifySliceBase(state) {
  if (!isSlice(state)) return;
  const { root } = state;
  inspectDirectory(root);
  const files = sliceBase(state);
  checkSlicePaths(root, files.map(({ file }) => file));
  // Pin the common prefix around the batch. Each read checks its real
  // root and pins every component below it, including the open file.
  const prefix = [3,4].includes(state.routing?.version) ? basePath(state.runId).split('/') : null;
  const base = prefix && operationalDirectory(root, prefix);
  const pendingFiles = prefix && state.pending.some(p => p.kind === 'file');
  for (const { file, copy, hash } of files) {
    const present = base ? scopedFile(base.directory, file)?.stat : scopedFile(root, copy)?.stat;
    if (hash === undefined) {
      if (present) throw Error(`unexpected slice base copy for an initially absent file: ${copy}`);
    } else {
      if (!present) {
        // A pending file batch cannot resume until the original is back.
        if (pendingFiles) throw Error('RECOVERY_REQUIRED');
        throw Error(`missing slice base copy: ${copy}`);
      }
      let bytes;
      try {
        bytes = base && !file.includes('/') ? readPinned(base.directory, file, base.identity).bytes :
          readQualityFile(root, copy);
      } catch (error) {
        // An unreadable original also blocks recovery. Keep identity failures distinct.
        if (pendingFiles && ['EIO', 'ENOENT', 'EACCES', 'EPERM', 'EBUSY', 'EMFILE', 'ENFILE'].includes(error?.code) &&
            (!error.syscall || error.syscall === 'open' || error.syscall === 'read')) throw Error('RECOVERY_REQUIRED');
        throw error;
      }
      if (sha256(bytes) !== hash) throw Error(`divergent slice base copy: ${copy}`);
    }
  }
  if (base) {
    const after = operationalDirectory(root, prefix);
    if (!samePath(base,after)) throw Error('slice base directory changed');
  }
}

export function syncDirectory(directory) {
  // Node cannot open directory handles for fsync on Windows.
  if (process.platform === 'win32') return;
  const descriptor = fs.openSync(directory, 'r');
  try { fs.fsyncSync(descriptor); }
  finally { fs.closeSync(descriptor); }
}

function jsonValue(_key, value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean' || Number.isFinite(value)) return value;
  if (typeof value === 'object' && (Array.isArray(value) || [Object.prototype, null].includes(Object.getPrototypeOf(value))) && !Object.getOwnPropertySymbols(value).length) {
    return value;
  }
  throw Error('checkpoint requires a JSON value');
}

function encodeCheckpoint(runId, version, value) {
  const schemaVersion = isRouted(value) ? 2 : 1;
  const body = JSON.parse(JSON.stringify({ schemaVersion, runId, version, value }, jsonValue));
  return { ...body, checksum: sha256(JSON.stringify(body)) };
}

function latestVersion(directory) {
  const versions = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && /^\.pending-[a-zA-Z0-9]{6}$/.test(entry.name)) continue;
    const version = Number(entry.name);
    if (!entry.isDirectory() || !Number.isSafeInteger(version) || version < 1 || String(version) !== entry.name) {
      throw Error(`invalid checkpoint entry: ${entry.name}`);
    }
    versions.push(version);
  }
  versions.sort((a, b) => a - b);
  if (versions.some((version, index) => version !== index + 1)) throw Error('checkpoint history has missing versions');
  return versions.length;
}

function decodeCheckpoint(bytes, runId, version, root, validated) {
  if (validated?.version === version && validated.bytes.equals(bytes))
    return {version, value: JSON.parse(decoder.decode(bytes)).value};
  let record;
  try { record = JSON.parse(decoder.decode(bytes)); }
  catch { throw routingError('ROUTING_CHECKPOINT_INVALID'); }
  let routed = false;
  try {
    const { schemaVersion, runId: recordedRun, version: recordedVersion, value, checksum } = record;
    const body = { schemaVersion, runId: recordedRun, version: recordedVersion, value };
    routed = schemaVersion === 2 || isRouted(value);
    if (Object.keys(record).length !== 5 || schemaVersion !== (isRouted(value) ? 2 : 1) || recordedRun !== runId || recordedVersion !== version
      || !Object.hasOwn(record, 'value') || checksum !== sha256(JSON.stringify(body))) {
      throw Error('checkpoint metadata or checksum mismatch');
    }
    if (routed) validateRoutingCheckpoint(value, root, runId);
    if ([3,4].includes(value?.routing?.version)) {
      const {integrity,...contents}=value;
      if (contents.generation!==version || integrity!==sha256(JSON.stringify(contents))) throw Error();
    }
    return { version, value };
  } catch (error) {
    if (routed) throw routingError('ROUTING_CHECKPOINT_INVALID');
    throw Error(`corrupt checkpoint ${version}: ${error.message}`, { cause: error });
  }
}

function staleVersion(expectedVersion, actualVersion) {
  return Object.assign(Error(`stale checkpoint version: expected ${expectedVersion}, current ${actualVersion}`), {
    code: 'CHECKPOINT_STALE_VERSION',
  });
}

// A cache entry only attests to an exact, already verified prefix. Keep no
// caller-owned state. Reread every generation and compare all bytes with
// the verified record, falling back to its digest beyond the memory budget.
const histories=new Map();
const fileId=s=>s.dev+':'+s.ino;
function historyFor(location) {
  const key=location.directory+'\0'+fileId(location.identity);
  let chain=histories.get(key);
  if (!chain) {
    if (histories.size>=16) histories.delete(histories.keys().next().value);
    histories.set(key,chain={signatures:[],remaining:4*1024*1024,rows:[],seen:new Map()});
  }
  return chain;
}

// Keep only the latest detached checkpoint and the journal position at
// each reservation. A divergent checkpoint is readable, but cannot serve
// as the basis for effects, even after subsequent unchanged generations.
const evidence=new WeakMap();
const facts=({generation,previous,integrity,transition,...state})=>state;
function journalEvidence(parent,current) {
  const positions=parent?.positions??new Map();
  const before=parent?.confirmed;
  try {
    if (parent && !parent.valid) ensureReinstated();
    else verifyJournalStep(before,current);
    const added=current.jobs.slice(before?.jobs.length??0);
    const next=added.length?new Map(positions):positions;
    for (const j of added) next.set(j.assignmentId,current.journal.length);
    return {valid:true,confirmed:current,positions:next};
  } catch {
    // Reinstating an identical journal may repair a displaced row. It
    // cannot erase a contradictory processing step in an author's history.
    const changed=before && !isDeepStrictEqual(before.jobs,current.jobs) &&
      (current.routing.parallelism.workspace==='shared' || current.jobs.some((j,i)=>
        j.state!==before.jobs[i]?.state || !isDeepStrictEqual(j.startSettled,before.jobs[i]?.startSettled) ||
        !isDeepStrictEqual(j.absenceProof,before.jobs[i]?.absenceProof) ||
        !isDeepStrictEqual(j.diagnostic,before.jobs[i]?.diagnostic)));
    return {valid:false,confirmed:changed?undefined:before,positions};
  }
  function ensureReinstated() {
    if (!before || !isDeepStrictEqual(facts(before),facts(current))) throw Error();
  }
}

export function inheritJournalEvidence(state,source) {
  evidence.set(state,evidence.get(source));
}

export function journalPosition(state) {
  const proof=evidence.get(state);
  if (!proof?.valid || proof.confirmed.integrity!==state.integrity) throw Error('INTEGRATION_CONFLICT');
  try { verifyJournalStep(proof.confirmed,state); }
  catch { throw Error('INTEGRATION_CONFLICT'); }
  return job=>proof.positions.get(job.assignmentId);
}

function checkTransition(prior,current,parent) {
  if (![3,4].includes(current.routing.version) || current.previous!==(prior?.integrity??null))
    throw routingError('ROUTING_CHECKPOINT_INVALID');
  if (!prior) return journalEvidence(undefined,current);
  if (prior.routing.digest!==current.routing.digest || prior.baseline.digest!==current.baseline.digest ||
      prior.jobs.length>current.jobs.length || prior.jobs.some((j,i)=>{
        const next=current.jobs[i];
        return j.assignmentId!==next.assignmentId || j.correlation!==next.correlation ||
          j.revision!==next.revision || j.executionId && next.executionId!==j.executionId ||
          j.responseDigest && (next.responseDigest!==j.responseDigest || next.observedState!==j.observedState ||
            j.output && next.output!==j.output || !isDeepStrictEqual(j.delta,next.delta)) ||
          j.conflictDigest && next.conflictDigest!==j.conflictDigest ||
          j.resultDigest && next.resultDigest!==j.resultDigest ||
          j.proofDigest && next.proofDigest!==j.proofDigest ||
          j.acceptanceDigest && next.acceptanceDigest!==j.acceptanceDigest ||
          j.refuted && !isDeepStrictEqual(j.refuted,next.refuted);
      })) throw routingError('ROUTING_CHECKPOINT_INVALID');
  return journalEvidence(parent,current);
}

// The common directory is pinned around the pass, leaving only two path
// components per ancestor. Check the open descriptor against the live name.
function readPinned(folder,name,dir,scratch) {
  const file=path.join(folder,name);
  if (!dir.isDirectory() || dir.isSymbolicLink()) throw Error();
  // For base copies and the current generation, check spelling and pin
  // the name to the descriptor before consuming any bytes.
  function checkPath() {
    const parent=fs.lstatSync(folder,{bigint:true});
    if (!parent.isDirectory() || !sameDirectory(dir,parent) || !findEntry(folder,name,file)) throw Error();
  }
  const named=fs.lstatSync(file,{bigint:true});
  if (!named.isFile() || named.nlink!==1n) throw Error();
  if (!scratch) {
    checkPath();
    if (path.relative(file,fs.realpathSync(file))) throw Error();
  }
  const fd=fs.openSync(file,fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW??0) | (fs.constants.O_NONBLOCK??0));
  try {
    const start=fs.fstatSync(fd,{bigint:true});
    if (!start.isFile() || start.nlink!==1n || !sameDirectory(named,start)) throw Error();
    // The next ancestor overwrites this buffer. Never retain a view of it.
    let bytes;
    if (!scratch) {
      checkPath();
      const live=fs.lstatSync(file,{bigint:true});
      if (!live.isFile() || live.nlink!==1n || !sameDirectory(start,live)) throw Error();
      bytes=fs.readFileSync(fd);
      const after=fs.fstatSync(fd,{bigint:true});
      if (!sameDirectory(start,after) || after.nlink!==1n || after.size!==start.size || after.mtimeNs!==start.mtimeNs ||
          after.ctimeNs!==start.ctimeNs) throw Error();
      checkPath();
    } else if (start.size<=1048576n) {
      const size=Number(start.size);
      if (!scratch.bytes || scratch.bytes.length<size) scratch.bytes=Buffer.allocUnsafe(Math.max(size,65536));
      bytes=scratch.bytes.subarray(0,size);
      for (let offset=0;offset<size;) {
        const count=fs.readSync(fd,bytes,offset,size-offset);
        if (!count) throw Error();
        offset+=count;
      }
    } else bytes=fs.readFileSync(fd);
    const end=fs.lstatSync(file,{bigint:true});
    if (!end.isFile() || end.nlink!==1n || !sameDirectory(start,end) || start.size!==BigInt(bytes.length) ||
        start.size!==end.size || start.mtimeNs!==end.mtimeNs || start.ctimeNs!==end.ctimeNs ||
        !sameDirectory(dir,fs.lstatSync(folder,{bigint:true}))) throw Error();
    return {bytes,identity:fileId(dir)+'/'+fileId(end)};
  } finally { fs.closeSync(fd); }
}

function generationFile(directory,n,scratch) {
  const folder=path.join(directory,String(n));
  return readPinned(folder,checkpointName,fs.lstatSync(folder,{bigint:true}),scratch);
}

// Somente objetos oriundos de JSON.parse. Nenhuma referência mutável é
// compartilhada com quem lê o quadro ou com o estado interno da cadeia.
function freezeFrame(value) {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freezeFrame(child);
    Object.freeze(value);
  }
  return value;
}

function verifyChain(location,root,runId,snapshot,bytes,openedIdentity,monitor,recordedRoot=root) {
  const {version,value}=snapshot;
  const history=historyFor(location);
  const chain=history.signatures;
  const scratch=monitor ? undefined : {};
  if (chain.length>version) throw Error();
  function matches(n,identity,bytes) {
    const cached=chain[n-1];
    if (!cached) return false;
    if (cached.identity!==identity || !(cached.bytes ? cached.bytes.equals(bytes) : cached.hash===sha256(bytes)))
      throw Error();
    return true;
  }
  function append(current,identity,bytes) {
    const proof=checkTransition(history.tip,current,history.proof);
    if (current.routing.rule===2) {
      const added=verifyFactStep(history.tip,current,history.seen);
      for (const [key,fact] of added) history.seen.set(key,fact);
      history.rows.push(current.transition);
    }
    history.proof=proof;
    history.tip=current;
    if (bytes.length<=history.remaining) {
      chain.push({identity,bytes:Buffer.from(bytes)});
      history.remaining-=bytes.length;
    } else chain.push({identity,hash:sha256(bytes)});
  }
  for (let n=1;n<version;n++) {
    const entry=monitor && n===1 ? monitor.opening : generationFile(location.directory,n,scratch);
    if (!matches(n,entry.identity,entry.bytes)) {
      const current=decodeCheckpoint(entry.bytes,runId,n,recordedRoot).value;
      append(current,entry.identity,entry.bytes);
      // A próxima consulta relê todos os bytes. Só a validação de um
      // ancestral inédito pode ceder a vez, garantindo avanço na retomada.
      if (monitor?.yieldAfter?.()) throw monitorError('YIELD');
    }
    if (monitor?.frames) {
      // matches já reconferiu a identidade e todo o conteúdo. A referência
      // fraca não mantém o histórico decodificado vivo após o uso do corte.
      const signature=chain[n-1];
      let frame=signature.frame?.deref();
      if (!frame) {
        frame=freezeFrame({version:n,value:JSON.parse(decoder.decode(entry.bytes)).value});
        signature.frame=new WeakRef(frame);
      }
      monitor.frames.push(frame);
    }
  }
  const folder=path.join(location.directory,String(version));
  const identity=fileId(fs.lstatSync(folder,{bigint:true}))+'/'+
    fileId(fs.lstatSync(path.join(folder,checkpointName),{bigint:true}));
  if (openedIdentity && identity!==openedIdentity) throw Error();
  if (!matches(version,identity,bytes)) append(JSON.parse(decoder.decode(bytes)).value,identity,bytes);
  const after=operationalDirectory(root,['.factory','runs',runId,'checkpoints']);
  if (!samePath(location,after)) throw Error();
  evidence.set(value,history.proof);
  return history;
}

// Leitura privada do Monitor. A autorização da raiz cabe ao servidor.
// Neste percurso nunca criar diretórios, sincronizar escritas ou publicar.
const monitorError = code => Object.assign(Error(code), { code });

function readError(error) {
  const code = error?.code;
  if (['MISSING', 'INVALID', 'DENIED', 'UNAVAILABLE', 'UNSTABLE', 'INCOMPATIBLE'].includes(code))
    return monitorError(code);
  if (code === 'EACCES' || code === 'EPERM') return monitorError('DENIED');
  if (['EIO', 'EBUSY', 'EMFILE', 'ENFILE', 'ENOMEM', 'ESTALE', 'ETIMEDOUT'].includes(code))
    return monitorError('UNAVAILABLE');
  return monitorError('INVALID');
}

function monitorRoot(root) {
  if (typeof root !== 'string' || !path.isAbsolute(root) || path.resolve(root) !== root)
    throw monitorError('INVALID');
  const stat = fs.lstatSync(root, { bigint: true, throwIfNoEntry: false });
  if (!stat) return;
  if (!stat.isDirectory() || stat.isSymbolicLink() || !stat.ino || fs.realpathSync(root) !== root)
    throw monitorError('INVALID');
  return stat;
}

export function listRunIds(root) {
  try {
    const identity = monitorRoot(root);
    if (!identity) return [];
    const parts = ['.factory', 'runs'];
    const parent = operationalDirectory(root, parts, identity);
    if (!parent) return [];
    const ids = [];
    for (const name of fs.readdirSync(parent.directory)) {
      if (!isPortableRunId(name)) continue;
      try {
        const child = operationalDirectory(parent.directory, [name, 'checkpoints'], parent.identity);
        if (!child) continue;
        // Incluir uma publicação danificada para diagnóstico individual.
        // Um estágio .pending-* ou uma pasta sem publicação não é uma execução.
        const published = fs.readdirSync(child.directory).some(entry => /^[1-9]\d*$/.test(entry));
        if (published && samePath(child, operationalDirectory(parent.directory, [name, 'checkpoints'], parent.identity)))
          ids.push(name);
      } catch {
        // Não foi possível comprovar uma publicação neste filho.
      }
    }
    if (!samePath(parent, operationalDirectory(root, parts, identity))) throw monitorError('UNSTABLE');
    return ids.sort();
  } catch (error) {
    throw readError(error);
  }
}

// Conferir abertura e ponta sem percorrer os bytes do histórico. A geração
// pode avançar inclusive durante a abertura de checkpoint.json.
function publication(root, runId, expectedRoot) {
  if (!isPortableRunId(runId)) throw monitorError('INVALID');
  const identity = monitorRoot(root);
  if (expectedRoot && (!identity || !sameDirectory(expectedRoot, identity))) throw monitorError('INVALID');
  if (!identity) return null;
  const parts = ['.factory', 'runs', runId, 'checkpoints'];
  const location = operationalDirectory(root, parts, identity);
  if (!location) return null;
  const { directory, entries } = location;
  const generation = latestVersion(directory);
  if (!generation) return null;
  const opening = generationFile(directory, 1);
  const tip = generation === 1 ? opening : generationFile(directory, generation);
  const after = operationalDirectory(root, parts, identity);
  if (!samePath(location, after) || latestVersion(directory) !== generation) throw monitorError('UNSTABLE');
  const physical = entries.map(([, stat]) => fileId(stat));
  const edition = sha256(JSON.stringify([physical, opening.identity, sha256(opening.bytes)]));
  const stamp = { directory, identity: edition, generation,
    tip: sha256(JSON.stringify([edition, generation, tip.identity, sha256(tip.bytes)])) };
  return { location, stamp, opening, tip };
}

// Só para decidir se o histórico movido pode ser excluído da análise de
// impacto. O nome antigo é dado do checkpoint, nunca caminho de leitura.
export function readMovedDelivery(root, runId) {
  const { location, stamp, tip } = publication(root, runId);
  const recordedRoot = JSON.parse(decoder.decode(tip.bytes)).value.root;
  if (recordedRoot === root || !path.isAbsolute(recordedRoot) || path.resolve(recordedRoot) !== recordedRoot)
    throw Error('RECOVERY_REQUIRED');
  const snapshot = decodeCheckpoint(tip.bytes, runId, stamp.generation, recordedRoot);
  const state = snapshot.value;
  if (![3,4].includes(state.routing?.version) || state.routing.rule !== 2 || !state.delivery || !state.finished ||
      state.phase !== 'closed' || state.pending.length) throw Error('RECOVERY_REQUIRED');
  confirmProgressDirectory(root, state.rootId);
  const history = verifyChain(location, root, runId, snapshot, tip.bytes, tip.identity, undefined, recordedRoot);
  if (!history.proof.valid || !isDeepStrictEqual(history.tip, state) ||
      !isDeepStrictEqual(publication(root, runId)?.stamp, stamp)) throw Error('RECOVERY_REQUIRED');
  return snapshot;
}

export function monitorStamp(root, runId) {
  try {
    return publication(root, runId)?.stamp ?? null;
  } catch (error) {
    throw readError(error);
  }
}

function checkedRun(root, runId, rootStat, yieldAfter) {
  const current = publication(root, runId, rootStat);
  if (!current) throw monitorError('MISSING');
  const { location, stamp, opening, tip } = current;
  const version = stamp.generation;
  const snapshot = decodeCheckpoint(tip.bytes, runId, version, root);
  const { value } = snapshot;
  if (!value || value.root !== root || value.runId !== runId) throw monitorError('INCOMPATIBLE');
  if (value.rootId !== undefined) confirmProgressDirectory(root, value.rootId);

  // progressEdition exige confirmação e transições. Aqui a barreira é de
  // leitura, sem o fsync de openRun.confirm destinado ao autor da escrita.
  function confirm(generation) {
    const latest = publication(root, runId, rootStat);
    if (generation !== version || !latest || !isDeepStrictEqual(latest.stamp, stamp) ||
        !tip.bytes.equals(latest.tip.bytes)) throw monitorError('UNSTABLE');
  }

  const full = [3,4].includes(value.routing?.version) && value.routing.rule === 2;
  const frames = [];
  let history;
  if ([3,4].includes(value.routing?.version)) {
    history = verifyChain(location, root, runId, snapshot, tip.bytes, tip.identity, { opening, frames: full ? frames : null, yieldAfter });
  } else if (version > 1) {
    // Uma ponta em formato antigo não pode reclassificar uma cadeia atual.
    const first = decodeCheckpoint(opening.bytes, runId, 1, root).value;
    if (first?.root !== root || first.runId !== runId || first.routing?.digest !== value.routing?.digest)
      throw monitorError('INVALID');
  }
  frames.push(snapshot);
  let edition = null;
  let transitions = [];
  if (full) {
    if (!history.proof.valid || frames.length !== version || history.rows.length !== version ||
        !isDeepStrictEqual(history.tip, value) || !frames.every((frame, i) => frame.version === i + 1 &&
          isDeepStrictEqual(frame.value.transition, history.rows[i]))) throw monitorError('INVALID');
    transitions = structuredClone(history.rows);
    edition = progressEdition({
      projectRoot: root, runId, confirm,
      transitions(candidate) {
        if (!isDeepStrictEqual(candidate, snapshot)) throw monitorError('INVALID');
        return transitions;
      },
    }, snapshot);
  } else confirm(version);
  const cut = { snapshot, edition, frames, transitions, coverage: full ? 'full' : 'legacy' };
  confirm(version);
  return { cut, stamp };
}

// Um único orçamento de tentativas para a leitura inteira, inclusive a
// confirmação da edição. Nunca reaproveitar o resultado parcial de uma disputa.
export function readStampedRun(root, runId, yieldAfter) {
  try {
    const rootStat = monitorRoot(root);
    if (!rootStat) throw monitorError('MISSING');
    for (let attempt = 1; ; attempt++) {
      try { return checkedRun(root, runId, rootStat, yieldAfter); }
      catch (error) {
        if (error.code !== 'UNSTABLE' || attempt === 3) throw error;
      }
    }
  } catch (error) {
    if (yieldAfter && error.code === 'YIELD') throw error;
    throw readError(error);
  }
}

export function readRunFrames(root, runId) {
  return readStampedRun(root, runId).cut.frames;
}

export function openRun(root, runId, options = undefined) {
  if (!isPortableRunId(runId)) {
    throw Error('invalid run ID');
  }
  if (typeof root !== 'string' || !root.trim()) throw Error('project root required');
  const projectRoot = path.resolve(root);
  const rootIdentity = inspectDirectory(projectRoot);
  let publish;
  try { publish = progressPublisher(options?.progress); }
  catch { /* An unavailable optional destination leaves the store usable. */ }

  function checkpointDirectory(create = false) {
    const parts = ['.factory', 'runs', runId, 'checkpoints'];
    if (verified) {
      const existing = operationalDirectory(projectRoot, parts, rootIdentity);
      if (existing || !create) return existing;
    }
    const root=inspectDirectory(projectRoot);
    if (!sameDirectory(rootIdentity,root)) throw Error('project root identity changed');
    const entries=[[projectRoot,root]];
    let location = { directory: projectRoot };
    for (const name of parts) {
      location = findDirectory(location.directory, name, create);
      if (!location) return;
      entries.push([location.directory,location.identity]);
    }
    return {...location,entries};
  }

  // Cache only previously validated bytes on this handle. Always pin and
  // reread the file and return a fresh value, including during a mutation.
  let verified,history,lastSaved;
  const observed=new Set();
  let published;
  function read() {
    for (let attempt = 0; ; attempt++) {
      const location = checkpointDirectory();
      const version = location ? latestVersion(location.directory) : 0;
      if (!version) return { version: 0, value: null };
      const file = path.join(location.directory, String(version), checkpointName);
      // Once policy 3 is established, verifyChain brackets the pinned
      // directory. Read the tip relative to that same real directory.
      let bytes,openedIdentity;
      try {
        if (verified) {
          const tip=generationFile(location.directory,version);
          bytes=tip.bytes;
          openedIdentity=tip.identity;
        } else bytes=readQualityFile(projectRoot, path.relative(projectRoot, file).split(path.sep).join('/'));
      }
      catch (error) {
        // On POSIX, another writer can change the ancestor directory link count.
        if (attempt < 3 && error.message.startsWith('path identity changed:')) continue;
        throw Object.assign(routingError('ROUTING_CHECKPOINT_INVALID'), { cause: error });
      }
      const snapshot=decodeCheckpoint(bytes,runId,version,projectRoot,published??verified);
      if ([3,4].includes(snapshot.value?.routing?.version)) {
        try {
          history=verifyChain(location,projectRoot,runId,snapshot,bytes,openedIdentity);
        } catch { throw routingError('ROUTING_CHECKPOINT_INVALID'); }
        verified={version,bytes};
        published=undefined;
      }
      return snapshot;
    }
  }

  // Reutilizar a cadeia conferida nesta leitura. Nunca expor referências do cache.
  function transitions(snapshot) {
    const tip=read();
    if (tip.value?.routing?.rule!==2 || !history?.proof.valid || !isDeepStrictEqual(tip,snapshot) ||
        history.rows.length!==tip.version || latestVersion(checkpointDirectory().directory)!==tip.version)
      throw routingError('ROUTING_CHECKPOINT_INVALID');
    return structuredClone(history.rows);
  }

  // latestVersion ignora diretórios temporários durante a leitura normal.
  // Na geração zero só o nosso próprio estágio pode estar em publicação.
  function checkOpening(staging) {
    const folder=operationalDirectory(projectRoot,['.factory','runs',runId],rootIdentity);
    if (!folder && !staging) return;
    const location=checkpointDirectory();
    const entries=location ? fs.readdirSync(location.directory) : [];
    if (!fs.readdirSync(folder.directory).every(name=>name==='checkpoints') ||
        !isDeepStrictEqual(entries,staging?[path.basename(staging)]:[])) throw Error('RECOVERY_REQUIRED');
  }

  function save(value, expectedVersion, {facts=[],beforePublish}={}) {
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 0 || expectedVersion === Number.MAX_SAFE_INTEGER) {
      throw Error('invalid expected checkpoint version');
    }
    const current = read();
    if (current.version !== expectedVersion) throw staleVersion(expectedVersion, current.version);
    if (expectedVersion === 0 && value && isSlice(value) &&
        (value.runId !== runId || path.resolve(value.root) !== projectRoot)) throw Error('slice checkpoint target mismatch');
    const version = expectedVersion + 1;
    if ([3,4].includes(value?.routing?.version)) {
      const {integrity,...contents}=value;
      contents.generation=version;
      contents.previous=current.value?.integrity??null;
      if (contents.routing.rule===2) {
        try {
          if (current.version) {
            if (!contents.transition || !isDeepStrictEqual(contents.transition,history.rows[value.generation-1]))
              throw Error();
          } else if (Object.hasOwn(contents,'transition')) throw Error();
          contents.transition=checkpointTransition(current.value,contents,facts,history?.seen??new Map(),
            lastSaved===current.value?.integrity ? observed : undefined);
        } catch { throw routingError('ROUTING_CHECKPOINT_INVALID'); }
      } else if (facts.length) throw routingError('ROUTING_CHECKPOINT_INVALID');
      value={...contents,integrity:sha256(JSON.stringify(contents))};
    }
    if (current.version && (isRouted(current.value) !== isRouted(value) ||
        current.value?.routing?.digest !== value?.routing?.digest)) throw routingError('ROUTING_CHECKPOINT_INVALID');
    const factory = [3,4].includes(value?.routing?.version);
    if (!factory && isRouted(value)) validateRoutingCheckpoint(value, projectRoot, runId);
    const record = encodeCheckpoint(runId, version, value);
    // Validate the actual serialized checkpoint before publication. Reread
    // both files on first use and check the transition from the pinned parent.
    const serialized = JSON.stringify(record, null, factory ? 0 : 2) + '\n';
    const bytes = factory && Buffer.from(serialized);
    if (factory) {
      const candidate=decodeCheckpoint(bytes,runId,version,projectRoot).value;
      evidence.set(record.value,checkTransition(current.value,candidate,evidence.get(current.value)));
      if (candidate.routing.rule===2) {
        try { verifyFactStep(current.value,candidate,history?.seen??new Map()); }
        catch { throw routingError('ROUTING_CHECKPOINT_INVALID'); }
      }
    }
    const { directory, identity } = checkpointDirectory(true);
    const staging = fs.mkdtempSync(path.join(directory, '.pending-'));
    const stagingIdentity = inspectDirectory(staging);
    const stagedFile = path.join(staging, checkpointName);
    let written = false;
    let committed = false;
    try {
      const descriptor = fs.openSync(stagedFile, 'wx', 0o600);
      written = true;
      try {
        fs.writeFileSync(descriptor, serialized);
        fs.fsyncSync(descriptor);
      } finally { fs.closeSync(descriptor); }
      syncDirectory(staging);

      const checked = checkpointDirectory();
      if (!checked || !sameDirectory(identity, checked.identity) || !sameDirectory(stagingIdentity, inspectDirectory(staging))) {
        throw Error('checkpoint directory identity changed');
      }
      beforePublish?.(staging);
      // Publishing a populated directory makes the generation visible in one step.
      // An already-published generation is nonempty, so a concurrent writer cannot replace it.
      try { fs.renameSync(staging, path.join(directory, String(version))); }
      catch (error) {
        const code = error?.code;
        // Windows can report EPERM for a nonempty destination.
        const possibleCollision = code === 'EEXIST' || code === 'ENOTEMPTY' ||
          (process.platform === 'win32' && code === 'EPERM');
        if (!possibleCollision) throw error;
        const observed = read();
        if (observed.version >= version) throw staleVersion(expectedVersion, observed.version);
        throw error;
      }
      // Publication is visible here even if the durability sync below fails.
      committed = true;
      for (let ancestor = directory; ancestor !== projectRoot; ancestor = path.dirname(ancestor)) syncDirectory(ancestor);
      syncDirectory(projectRoot);
    } finally {
      if (!committed && sameDirectory(stagingIdentity, inspectDirectory(staging))) {
        if (written) fs.unlinkSync(stagedFile);
        fs.rmdirSync(staging);
      }
    }
    const saved = { version, value: record.value };
    if (factory) {
      published={version,bytes};
      if (lastSaved!==current.value?.integrity) observed.clear();
      for (const f of record.value.transition?.facts??[]) {
        if (f.type==='active') observed.add(f.assignmentId);
        if (f.type==='gap' || f.type==='end') observed.delete(f.assignmentId);
        if (f.type==='interrupt') observed.clear();
      }
      lastSaved=record.value.integrity;
    }
    if (isRouted(saved.value)) publish?.({ confirm }, current, saved);
    return saved;
  }

  function confirm(version) {
    if (!Number.isSafeInteger(version) || version < 1) throw Error('invalid checkpoint version');
    function directories() {
      if (verified) {
        // One canonical walk pins all the directories to sync. Keep the
        // same leaf-to-root order and compare every inode after the barrier.
        const location=operationalDirectory(projectRoot,['.factory','runs',runId,'checkpoints',String(version)],rootIdentity);
        if (!location) throw Error('checkpoint directory missing');
        return location.entries.reverse();
      }
      const location = checkpointDirectory();
      if (!location) throw Error('checkpoint directory missing');
      const entries = [[path.join(location.directory, String(version)),
        inspectDirectory(path.join(location.directory, String(version)))]];
      for (let directory = location.directory; ; directory = path.dirname(directory)) {
        entries.push([directory, inspectDirectory(directory)]);
        if (directory === projectRoot) return entries;
      }
    }
    const before = directories();
    const record = read();
    if (record.version !== version) throw staleVersion(version, record.version);
    for (const [directory] of before.slice(1)) syncDirectory(directory);
    const current = read();
    const after = directories();
    if (!isDeepStrictEqual(record, current) ||
        after.some(([directory, identity], index) =>
          directory !== before[index][0] || !sameDirectory(identity, before[index][1])))
      throw Error('checkpoint changed during confirmation');
  }

  checkpointDirectory();
  // Bind readers to the caller's identity independently of legacy checkpoint contents.
  return Object.defineProperties({ read, save, confirm, transitions }, {
    checkOpening: { value: checkOpening },
    projectRoot: { value: projectRoot },
    runId: { value: runId },
  });
}
