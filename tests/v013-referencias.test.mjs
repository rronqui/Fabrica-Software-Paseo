import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { digest } from '../core/factory-config.mjs';

const moduleUrl = new URL('../core/references.mjs', import.meta.url);
const file = 'docs/cliente.md';
const text = 'início\r\nD1 Cliente\rcompatível\nfim\r\n';
const location = Object.freeze({
  startLine: 2, endLine: 3, kind: 'decision', subject: 'Cliente', anchor: 'D1'
});
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

function identity(name) {
  const { dev, ino } = fs.statSync(name, { bigint: true });
  return [String(dev), String(ino)];
}

function fixture(t) {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(tmpdir(), 'referencias local-')));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const root = path.join(base, 'P');
  const absolute = path.join(root, file);
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
  fs.writeFileSync(absolute, text);
  return { base, root, absolute };
}

function fails(code, operation) {
  assert.throws(operation, error => error instanceof Error && error.message === code, code);
}

async function checkLocalReference(t) {
  const { projectId, readSourceFile, makeReference, verifyReference } = await import(moduleUrl);
  const { root, absolute } = fixture(t);
  const project = digest({ root: fs.realpathSync(root), rootId: identity(root) });
  assert.equal(projectId(root), project);
  const source = Object.freeze(readSourceFile(root, file, Object.freeze([file])));
  assert.deepEqual(source, {
    project, path: file, sha256: hash(Buffer.from(text)), identity: digest(identity(absolute)),
    size: Buffer.byteLength(text), text
  });
  const ref = Object.freeze(makeReference(source, location));
  assert.deepEqual(ref, { version: 1, project, path: file, sha256: hash(text), ...location });
  assert.equal(verifyReference(source, ref), 'D1 Cliente\rcompatível');
  const last = makeReference(source, { startLine: 4, endLine: 4, kind: 'rule', subject: 'Fim' });
  assert.ok(!Object.hasOwn(last, 'anchor'));
  assert.equal(verifyReference(source, last), 'fim');
  fails('REFERENCE_DENIED', () => readSourceFile(root, file, ['docs/cliente.md.bak']));
}

// T04 e T08 · bytes iguais em outro caminho ou projeto não transferem a referência
async function checkOriginChanges(t) {
  const { readSourceFile, makeReference, verifyReference } = await import(moduleUrl);
  const { base, root, absolute } = fixture(t);
  const read = (dir = root, name = file) => readSourceFile(dir, name, [name]);
  const original = read();
  const ref = makeReference(original, location);
  const other = path.join(base, 'Q');
  fs.mkdirSync(path.join(other, 'docs'), { recursive: true });
  fs.copyFileSync(absolute, path.join(other, file));
  fs.copyFileSync(absolute, path.join(root, 'outro.md'));
  for (const copy of [read(other), read(root, 'outro.md')]) {
    assert.equal(copy.sha256, original.sha256);
    fails('REFERENCE_STALE', () => verifyReference(copy, ref));
  }

  // Mudar só os bytes fora do trecho, mantendo o tamanho e a âncora.
  fs.writeFileSync(absolute, text.replace('fim', 'FIM'));
  const changed = read();
  assert.equal(changed.size, original.size);
  assert.notEqual(changed.sha256, original.sha256);
  fails('REFERENCE_STALE', () => verifyReference(changed, ref));
  fs.renameSync(absolute, absolute + '.old');
  fails('REFERENCE_STALE', () => read());
  fs.writeFileSync(absolute, text);
  assert.notEqual(read().identity, original.identity);

  fs.renameSync(root, path.join(base, 'anterior'));
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
  fs.writeFileSync(absolute, text);
  const replacement = read();
  assert.notEqual(replacement.project, original.project);
  fails('REFERENCE_STALE', () => verifyReference(replacement, ref));
}

// Referência v1 exige forma fechada, linhas reais e âncora dentro do trecho
async function checkReferenceShape(t) {
  const { readSourceFile, makeReference, verifyReference } = await import(moduleUrl);
  const { root } = fixture(t);
  const source = readSourceFile(root, file, [file]);
  const ref = makeReference(source, location);
  for (const kind of ['module', 'contract', 'test', 'architecture', 'decision', 'rule', 'incident', 'retrospective']) {
    const whole = makeReference(source, { ...location, kind, startLine: 1, endLine: 4 });
    assert.equal(whole.kind, kind);
    assert.equal(verifyReference(source, whole), text.slice(0, -2));
  }
  for (const patch of [
    { startLine: 0 }, { startLine: 2.5 }, { endLine: '3' }, { endLine: 1 },
    { endLine: Number.MAX_SAFE_INTEGER + 1 }, { kind: 'other' }, { subject: '' },
    { anchor: null }, { anchor: '' }, { extra: true }
  ]) {
    fails('REFERENCE_INVALID', () => makeReference(source, { ...location, ...patch }));
    fails('REFERENCE_INVALID', () => verifyReference(source, { ...ref, ...patch }));
  }
  for (const patch of [{ version: 2 }, { sha256: 'abc' }, { project: null }]) {
    fails('REFERENCE_INVALID', () => verifyReference(source, { ...ref, ...patch }));
  }
  for (const key of ['version', 'project', 'path', 'sha256', 'startLine', 'endLine', 'kind', 'subject']) {
    const partial = { ...ref };
    delete partial[key];
    fails('REFERENCE_INVALID', () => verifyReference(source, partial));
  }
  for (const patch of [{ endLine: 5 }, { anchor: 'início' }, { anchor: 'D.' }]) {
    for (const operation of [
      () => makeReference(source, { ...location, ...patch }),
      () => verifyReference(source, { ...ref, ...patch })
    ]) assert.throws(operation, /^(?:Error: )?REFERENCE_(INVALID|STALE)$/);
  }
}

// Apenas durante a chamada síncrona. Observar também imports nomeados de node:fs.
function observe(methods, intercept, operation) {
  const original = new Map(methods.map(name => [name, fs[name]]));
  try {
    for (const [name, fn] of original) {
      fs[name] = (...args) => intercept(name, args, () => fn(...args));
    }
    syncBuiltinESMExports();
    return operation();
  } finally {
    for (const [name, fn] of original) fs[name] = fn;
    syncBuiltinESMExports();
  }
}

// T12 · recorte exato precede acesso e a seleção não autoriza caminhos privados ou links
async function checkScopeBeforeAccess(t) {
  const { readSourceFile } = await import(moduleUrl);
  const { base, root, absolute } = fixture(t);
  const outside = path.join(base, 'fora');
  fs.mkdirSync(outside);
  fs.writeFileSync(path.join(outside, 'dado.md'), 'sintético');
  fs.symlinkSync(outside, path.join(root, 'atalho'), process.platform === 'win32' ? 'junction' : 'dir');
  fs.linkSync(path.join(outside, 'dado.md'), path.join(root, 'duplo.md'));
  const privatePaths = ['.factory/runs/x/dado', '.git/config', '.omp/dado', 'node_modules/x/a.js',
    '.env', 'docs/.env.local', '.aws/credentials'];
  for (const name of privatePaths) {
    const target = path.join(root, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, 'sintético');
  }

  const accesses = [];
  observe(['statSync', 'lstatSync', 'existsSync', 'openSync', 'readFileSync'], (name, [target], run) => {
    if (target === absolute) accesses.push(name);
    return run();
  }, () => {
    for (const allowed of [[], ['docs'], ['docs/Cliente.md'], ['docs/cliente.md.bak']]) {
      fails('REFERENCE_DENIED', () => readSourceFile(root, file, allowed));
    }
  });
  assert.deepEqual(accesses, []);

  const attempted = [];
  observe(['openSync', 'readFileSync', 'readSync', 'readvSync'], (name) => {
    attempted.push(name);
    throw Error('acesso indevido');
  }, () => {
    for (const name of [
      ...privatePaths, 'atalho/dado.md', 'duplo.md', 'docs/Cliente.md', 'Docs/cliente.md',
      '../fora/dado.md', 'docs/../docs/cliente.md', absolute, 'C:/fora/dado.md',
      '//servidor/pasta/dado.md', 'docs\\cliente.md', 'docs/cliente.md:fluxo', 'CON.txt'
    ]) fails('REFERENCE_DENIED', () => readSourceFile(root, name, [name]));
  });
  assert.deepEqual(attempted, []);
  assert.equal(fs.readFileSync(absolute, 'utf8'), text);
}

// T12 · descarta troca de identidade e alteração de tamanho constante durante a captura
async function checkCaptureChanges(t) {
  const { readSourceFile } = await import(moduleUrl);
  const { root, absolute } = fixture(t);
  const read = () => readSourceFile(root, file, [file]);

  let swapped = false;
  observe(['openSync'], (name, [target], run) => {
    if (!swapped && target === absolute) {
      swapped = true;
      fs.renameSync(absolute, absolute + '.old');
      fs.copyFileSync(absolute + '.old', absolute);
    }
    return run();
  }, () => fails('REFERENCE_STALE', read));
  assert.ok(swapped);
  assert.equal(read().sha256, hash(text));

  let changed = false;
  observe(['readSync', 'readFileSync', 'readvSync'], (name, [fd], run) => {
    const result = run();
    if (!changed && typeof fd === 'number') {
      changed = true;
      fs.writeFileSync(absolute, text.replace('fim', 'FIM'));
      fs.utimesSync(absolute, 1000000000, 1000000000);
    }
    return result;
  }, () => fails('REFERENCE_STALE', read));
  assert.ok(changed);
  assert.equal(read().sha256, hash(text.replace('fim', 'FIM')));
}

// T14 · aplica o teto por bytes antes de ler e recusa BOM, binário e UTF-8 inválido
async function checkByteLimitsAndEncoding(t) {
  const { readSourceFile } = await import(moduleUrl);
  const { root, absolute } = fixture(t);
  const read = limit => readSourceFile(root, file, [file], limit);
  const size = Buffer.byteLength(text);
  // Somar bytes, sem contar duas vezes readSync interno de readFileSync.
  let total = 0;
  let depth = 0;
  const captured = observe(['readSync', 'readFileSync', 'readvSync'], (name, args, run) => {
    depth++;
    try {
      const result = run();
      if (depth === 1) total += typeof result === 'number' ? result : Buffer.byteLength(result);
      return result;
    } finally {
      depth--;
    }
  }, () => read(size));
  assert.equal(captured.text, text);
  assert.equal(total, size);
  fails('REFERENCE_LIMIT', () => read(size - 1));
  fails('REFERENCE_LIMIT', () => read(0));
  fs.writeFileSync(absolute, '');
  assert.equal(read(0).size, 0);
  for (const bytes of [Buffer.from([0xc3, 0x28]), Buffer.from('a\0b'), Buffer.from('\ufeffabc')]) {
    fs.writeFileSync(absolute, bytes);
    fails('REFERENCE_INVALID', () => read());
  }

  const max = 1048576;
  for (const length of [max - 1, max]) {
    const bytes = Buffer.alloc(length, 97);
    fs.writeFileSync(absolute, bytes);
    const source = read();
    assert.equal(source.size, length);
    assert.equal(source.sha256, hash(bytes));
  }
  fs.appendFileSync(absolute, 'a');
  let reads = 0;
  observe(['readSync', 'readFileSync', 'readvSync'], (name, args, run) => {
    reads++;
    return run();
  }, () => fails('REFERENCE_LIMIT', () => read()));
  assert.equal(reads, 0);
}

test('Referências locais vinculam projeto, bytes, linhas e escopo sem ler caminhos indevidos', async t => {
  assert.ok(fs.existsSync(moduleUrl), 'core/references.mjs ausente');
  await checkLocalReference(t);
  await checkOriginChanges(t);
  await checkReferenceShape(t);
  await checkScopeBeforeAccess(t);
  await checkCaptureChanges(t);
  await checkByteLimitsAndEncoding(t);
});
