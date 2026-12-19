import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFileSync(file, 'utf8');

test('the installed getting-started example works offline, from any directory, without a provider', t => {
  const base = mkdtempSync(join(realpathSync(tmpdir()), 'fabrica docs '));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const node = (...args) => execFileSync(process.execPath, args, { cwd: base, encoding: 'utf8' });
  const result = JSON.parse(node(join(root, 'install.mjs'), '--dest', base));
  assert.equal(result.ok, true);
  const example = join(base, 'examples', 'demo.mjs');
  assert.ok(existsSync(example), 'The installed CLI needs its local demo');
  const before = readdirSync(base);
  const output = execFileSync(process.execPath, [example], {
    cwd: root, encoding: 'utf8', env: { ...process.env, PATH: '', TEMP: base, TMP: base, TMPDIR: base }
  }).trim();
  const expected = ['demo-1', 'READY', 'short', 'PENDING', '0', 'Preparar RED'];
  const rows = output.split(/\r?\n/);
  assert.deepEqual(rows.map(s => s.split(/\s{2,}/).at(-1)), expected);
  assert.deepEqual(readdirSync(base), before);
  assert.equal(existsSync(join(base, '.factory')), false);
  for (const name of ['README.md', 'README.en.md']) {
    const intro = read(join(base, name));
    assert.ok(intro.includes('node examples/demo.mjs'));
    for (const [, src] of intro.matchAll(/<img[^>]*src="([^"]+)"/g)) {
      if (!src.startsWith('https://')) assert.ok(existsSync(join(base, src)), src);
    }
    for (const [, link] of intro.matchAll(/\]\(([^\s()]+)\)/g)) {
      if (!/^(https?:|#|mailto:)/.test(link)) assert.ok(existsSync(join(base, link.split('#')[0])), link);
    }
  }
  const demo = read(join(base, 'docs/assets/demo.svg'));
  for (const value of expected) assert.ok(demo.includes('>' + value + '<'), value);
});
