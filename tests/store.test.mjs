import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { inventory, openRun } from '../core/store.mjs';

async function temporaryRoot(t) {
  const root = await mkdtemp(join(tmpdir(), 'factory-store-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

test('a reopened run resumes its latest checkpoint and rejects stale writes', async (t) => {
  const root = await temporaryRoot(t);
  const primary = await openRun(root, 'run-1');
  const stale = await openRun(root, 'run-1');
  assert.deepEqual(await stale.read(), { version: 0, value: null });

  const pending = { phase: 'RED', evidence: ['red.txt'] };
  assert.deepEqual(await primary.save(pending, 0), { version: 1, value: pending });
  const resumed = await openRun(root, 'run-1');
  assert.deepEqual(await resumed.read(), { version: 1, value: pending });

  const updated = { phase: 'GREEN', evidence: ['red.txt', 'green.txt'] };
  assert.deepEqual(await resumed.save(updated, 1), { version: 2, value: updated });
  await assert.rejects(async () => stale.save({ phase: 'BLOCKED' }, 0));
  const reopened = await openRun(root, 'run-1');
  assert.deepEqual(await reopened.read(), { version: 2, value: updated });
});

test('reopening fails when the persisted checkpoint value is changed in place', async (t) => {
  const root = await temporaryRoot(t);
  const run = await openRun(root, 'run-1');
  const original = 'original-checkpoint-evidence';
  const value = { evidence: original };
  await run.save(value, 0);
  assert.deepEqual(await run.read(), { version: 1, value });

  const runDirectory = join(root, '.factory', 'runs', 'run-1');
  const entries = await readdir(runDirectory, { recursive: true, withFileTypes: true });
  let changed = 0;
  for (const entry of entries.filter((item) => item.isFile())) {
    const path = join(entry.parentPath, entry.name);
    const content = await readFile(path, 'utf8');
    if (content.includes(original)) {
      await writeFile(path, content.replaceAll(original, 'modified-checkpoint-evidence'));
      changed += 1;
    }
  }
  assert.ok(changed > 0, 'the checkpoint value was located in the run directory');

  await assert.rejects(async () => {
    const reopened = await openRun(root, 'run-1');
    await reopened.read();
  });
});

test('progress preserves product revision while edits to product files change it', async (t) => {
  const root = await temporaryRoot(t);
  const product = join(root, 'spec.md');
  await writeFile(product, 'Initial specification');
  const baseline = await inventory(root);

  const run = await openRun(root, 'run-1');
  await run.save({ phase: 'RED' }, 0);
  assert.deepEqual(await inventory(root), baseline);

  await writeFile(product, 'Revised specification');
  const revised = await inventory(root);
  assert.notEqual(revised.digest, baseline.digest);

  const nearbyProduct = join(root, '.factory', 'docs', 'guide.md');
  await mkdir(join(root, '.factory', 'docs'), { recursive: true });
  await writeFile(nearbyProduct, 'Guide');
  const withGuide = await inventory(root);
  assert.notEqual(withGuide.digest, revised.digest);
  assert.notDeepEqual(withGuide.files, revised.files);
});
