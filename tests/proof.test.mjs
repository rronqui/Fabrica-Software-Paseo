import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { prove } from '../core/proof.mjs';
import { inventory } from '../core/store.mjs';

function fixture(t) {
  const root = realpathSync(mkdtempSync(path.join(tmpdir(), 'factory-proof-')));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return { root, write: (file, content) => writeFileSync(path.join(root, file), content) };
}

const nodeTest = "import { test } from 'node:test'; import assert from 'node:assert/strict';";

test('records genuine RED and GREEN against the same test without storing its diagnostic output', (t) => {
  const { root, write } = fixture(t);
  write('product.mjs', "export default 'source-secret-red';");
  write('product.test.mjs', `${nodeTest}
    import value from './product.mjs';
    test('case-secret-title', async t => {
      await t.test('behavior', () => {
        console.log('stdout-secret-value');
        assert.equal(value, 'assertion-secret-green');
      });
    });`);

  const red = prove(root, ['product.test.mjs'], 'RED');
  assert.equal(red.expected, 'RED');
  assert.equal(red.exitCode, 1);
  assert.equal(red.revision, inventory(root).digest);
  assert.match(red.tests['product.test.mjs'], /^[0-9a-f]{64}$/);
  assert.match(JSON.stringify(red.command), /--test/);
  assert.match(red.evidence, /ERR_ASSERTION/);
  assert.doesNotMatch(JSON.stringify(red), /source-secret|assertion-secret|case-secret|stdout-secret/);
  assert.throws(() => prove(root, ['product.test.mjs'], 'GREEN'));

  write('product.mjs', "export default 'assertion-secret-green';");
  const green = prove(root, ['product.test.mjs'], 'GREEN');
  assert.equal(green.expected, 'GREEN');
  assert.equal(green.exitCode, 0);
  assert.deepEqual(green.tests, red.tests);
  assert.notEqual(green.revision, red.revision);
  assert.doesNotMatch(JSON.stringify(green), /source-secret|assertion-secret|case-secret|stdout-secret/);
  assert.throws(() => prove(root, ['product.test.mjs'], 'RED'));
});

test('rejects tool failures, setup failures, mixed results, empty files and skipped tests', (t) => {
  const { root, write } = fixture(t);
  write('syntax.test.mjs', 'import broken source');
  write('import.test.mjs', "import './missing.mjs';");
  write('generic.test.mjs', `${nodeTest} test('sample', () => { throw new Error('runtime'); });`);
  write('setup.test.mjs', `${nodeTest} assert.equal(1, 2);`);
  write('assertion.test.mjs', `${nodeTest} test('sample', () => assert.equal(1, 2));`);
  write('empty.test.mjs', '');
  write('skip.test.mjs', `${nodeTest} test('sample', { skip: true }, () => {});`);
  for (const file of ['syntax.test.mjs', 'import.test.mjs', 'generic.test.mjs', 'setup.test.mjs']) {
    assert.throws(() => prove(root, [file], 'RED'), /assertion|test execution/i);
  }
  assert.throws(() => prove(root, ['assertion.test.mjs', 'syntax.test.mjs'], 'RED'), /assertion|test execution/i);
  assert.throws(() => prove(root, ['empty.test.mjs'], 'GREEN'), /test/i);
  assert.throws(() => prove(root, ['skip.test.mjs'], 'GREEN'), /test/i);
});

test('only executes listed, real project test files and rejects changes during the proof', (t) => {
  const { root, write } = fixture(t);
  mkdirSync(path.join(root, 'real'));
  symlinkSync(path.join(root, 'real'), path.join(root, 'alias'), process.platform === 'win32' ? 'junction' : 'dir');
  write('real/actual.test.mjs', `${nodeTest} test('sample', () => {});`);
  assert.throws(() => prove(root, ['alias/actual.test.mjs'], 'GREEN'), /link|path/i);
  assert.throws(() => prove(root, ['../outside.test.mjs'], 'GREEN'), /relative|path/i);
  assert.throws(() => prove(root, [path.join(root, 'real', 'actual.test.mjs')], 'GREEN'), /relative|path/i);
  unlinkSync(path.join(root, 'alias'));
  write('mutation.test.mjs', `${nodeTest}
    import { writeFileSync } from 'node:fs';
    test('sample', () => writeFileSync('product-change.txt', 'mutation'));`);
  assert.throws(() => prove(root, ['mutation.test.mjs'], 'GREEN'), /revision|inventory/i);
});
