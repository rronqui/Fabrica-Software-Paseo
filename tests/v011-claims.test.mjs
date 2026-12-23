import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import fs from 'node:fs';
import { basename, join } from 'node:path';
import { openExclusive } from '../core/factory-journal.mjs';
import { fixture, hash, project, put, read } from './v011-config.test.mjs';
import { collect, green, original, product, propose, sharedGreen } from './v011-integration.test.mjs';

const lockFor = f => product(f, '.factory/runs/.integrator');
const identity = file => fs.statSync(file, { bigint: true }).ino;
const recovery = 'RECOVERY_REQUIRED';

test('V11-AC20 · aquisição inicial nunca publica o registro incompleto', t => {
  const f = fixture(t);
  const write = fs.writeFileSync;
  let entered = 0;
  const open = () => openExclusive(f.root, f.runId, () => entered++);
  for (const bytes of [-1, 0, 7]) {
    let injected = false;
    const fault = t.mock.method(fs, 'writeFileSync', (file, data, options) => {
      if (basename(file) !== 'owner.json') return write(file, data, options);
      injected = true;
      if (bytes >= 0) write(file, Buffer.from(data).subarray(0, bytes), options);
      throw Object.assign(Error('ENOSPC'), { code: 'ENOSPC' });
    });
    try { assert.throws(open, /RECOVERY_REQUIRED/); }
    finally { fault.mock.restore(); }
    assert.ok(injected);
    assert.equal(entered, 0);
    assert.ok(!fs.existsSync(lockFor(f)));
  }
  f.begin();
  assert.equal(f.wave().remaining, 20);
});

function pending(t) {
  const f = fixture(t);
  const [job] = sharedGreen(f);
  propose(f, job, green);
  assert.equal(collect(f, job).code, 0);
  const target = product(f, 'filtro.mjs');
  const resume = ['wave', 'resume', f.root, f.runId];
  f.mock.fault = { method: 'openSync', target, code: 'ENOSPC' };
  const result = f.cli(...resume);
  delete f.mock.fault;
  assert.equal(result.code, 1);
  assert.ok(f.calls().some(c => c.op === 'fault' && c.code === 'ENOSPC'));
  const row = f.state().journal.find(r => r.assignmentId === job.assignmentId);
  assert.equal(row.status, 'BACKED_UP');
  const lock = lockFor(f);
  const file = join(lock, 'pending.json');
  return { f, target, resume, lock, file, owner: join(lock, 'owner.json'), claim: join(lock, 'takeover'),
    record: read(file), row, generation: f.wave().generation, backup: product(f, row.name + '.backup'),
    staged: product(f, row.name + '.data') };
}

// Instalar somente no filho da CLI offline. Os cortes após a escrita e a
// retirada encerram o processo real, sem passar pelos finally do integrador.
function interrupt({ f, resume, file, owner, claim }, point, bytes = 0, marker = '') {
  const code = `
    import fs from 'node:fs';
    import {basename} from 'node:path';
    const {owner, file, claim, point, bytes, marker} = ${JSON.stringify({ owner, file, claim, point, bytes, marker })};
    const {writeFileSync, unlinkSync, renameSync} = fs;
    fs.writeFileSync = (path, data, options) => {
      if (path !== owner) return writeFileSync(path, data, options);
      if (point === 'antes') process.exit(86);
      if (point === 'disco' || point === 'parcial') {
        writeFileSync(path, Buffer.from(data).subarray(0, bytes), options);
        if (fs.statSync(path).size !== bytes) process.exit(85);
        if (point === 'parcial') process.exit(86);
        fs.appendFileSync(${JSON.stringify(f.mock.trace)}, JSON.stringify({op:'partial', bytes}) + '\\n');
        throw Object.assign(Error('ENOSPC'), {code:'ENOSPC'});
      }
      return writeFileSync(path, data, options);
    };
    fs.renameSync = (from, to) => {
      renameSync(from, to);
      if (point === 'retirada' && from === claim && fs.existsSync(to + '/' + marker)) process.exit(86);
    };
    fs.unlinkSync = path => {
      unlinkSync(path);
      if (point === 'publicado' && path === file) process.exit(86);
      if ((point === 'limpeza' || point === 'retirada') && basename(path) === marker) process.exit(86);
    };`;
  f.mock.dist = project;
  f.env.NODE_OPTIONS = '--import=data:text/javascript;base64,' + Buffer.from(code).toString('base64');
  const result = f.cli(...resume);
  delete f.env.NODE_OPTIONS;
  delete f.mock.dist;
  if (point === 'disco') {
    assert.ok(f.calls().some(c => c.op === 'partial' && c.bytes === bytes));
    assert.deepEqual([result.code, result.body?.error], [1, recovery]);
  } else assert.equal(result.code, 86);
}

function preserved({ f, target, row, generation, backup, staged }) {
  const wave = f.wave();
  assert.equal(wave.generation, generation);
  assert.ok(wave.pending.some(p => p.id === row.batch));
  assert.equal(read(backup), original);
  assert.equal(read(staged), green);
  assert.ok(!fs.existsSync(target));
}

async function recover(state) {
  const { f, resume, target, row, backup } = state;
  preserved(state);
  const codes = await f.race(resume);
  assert.ok(codes.every(code => code === 0 || code === 1));
  assert.equal(Math.min(...codes), 0, 'ao menos um integrador deve retomar a pendência comprovada');
  const id = identity(target);
  assert.equal(f.wave('resume').pending.length, 0);
  assert.equal(f.wave('resume').slices[0].state, 'integrated');
  assert.equal(identity(target), id);
  assert.equal(read(target), green);
  assert.equal(read(backup), original);
  const saved = f.state();
  assert.deepEqual(saved.journal.filter(r => r.assignmentId === row.assignmentId).map(r => r.status), ['COMMITTED']);
  assert.equal(saved.waves[0].integrationAttempt, 1);
  assert.equal(f.starts().length, 2);
}

describe('Transferência com pendência', { concurrency: 2 }, () => {
  for (const bytes of [0, 7]) {
    test('V11-AC19/20 · ENOSPC na sucessão de pending após criar owner.json / ' + bytes + ' bytes', async t => {
      const state = pending(t);
      interrupt(state, 'disco', bytes);
      assert.equal(read(state.file), state.record);
      await recover(state);
    });
  }

  for (const point of ['parcial', 'publicado']) {
    test('V11-AC20 · queda na transferência / ' + point, async t => {
      const state = pending(t);
      interrupt(state, point, 7);
      if (point === 'parcial') assert.equal(read(state.file), state.record);
      else assert.equal(JSON.parse(read(state.owner)).replaces, hash(state.record));
      await recover(state);
    });
  }

  for (const point of ['retirada', 'limpeza']) {
    test('V11-AC20 · queda após ' + point + ' de takeover morto', async t => {
      const state = pending(t);
      interrupt(state, 'antes');
      const [marker] = fs.readdirSync(state.claim);
      const receipt = JSON.parse(read(join(state.claim, marker)));
      assert.equal(receipt.replaces, hash(state.record));
      assert.equal(marker, receipt.batch + '.json');
      interrupt(state, point, 0, marker);
      assert.equal(read(state.file), state.record);
      const active = fs.existsSync(state.claim);
      await recover(state);
      assert.equal(active, false, 'retirar takeover inteiro antes de apagar o marcador');
    });
  }

  test('V11-AC19/20 · preservar dono vivo, material ambíguo e cópia trocada com bytes iguais', t => {
    const state = pending(t);
    const { f, file, owner, record, backup } = state;
    for (const data of [{ ...JSON.parse(record), pid: process.pid, replaces: hash(record) }, '{"runId', '']) {
      put(owner, data);
      const id = identity(owner);
      const before = read(owner);
      f.wave('resume', recovery);
      assert.equal(identity(owner), id);
      assert.equal(read(owner), before);
      assert.equal(read(file), record);
      preserved(state);
      fs.unlinkSync(owner);
    }
    const old = join(f.dir, 'preservada');
    fs.renameSync(backup, old);
    fs.copyFileSync(old, backup);
    assert.notEqual(identity(backup), identity(old));
    f.wave('resume', recovery);
    preserved(state);
    assert.equal(read(old), original);
  });
});
