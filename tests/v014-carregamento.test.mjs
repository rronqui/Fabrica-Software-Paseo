import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../',import.meta.url));
const folder = path.join(root, 'plugins/fabrica-monitor');

test('O carregador do Paseo encontra todos os módulos relativos dentro das pastas públicas', async () => {
  const {createRequire} = await import('node:module');
  const {build} = createRequire(path.join(folder, 'package.json'))('esbuild');
  const {metafile} = await build({
    absWorkingDir: folder, entryPoints: ['index.server.ts', 'index.client.tsx'],
    platform: 'node', format: 'esm', bundle: true, packages: 'external',
    write: false, metafile: true, outdir: 'build',
  });
  const entries = new Set(['index.server.ts', 'index.client.tsx']);
  for (const name of Object.keys(metafile.inputs)) {
    if (!entries.has(name)) assert.match(name, /^(?:client|server|shared)\//, name);
  }
  const {version} = JSON.parse(fs.readFileSync(path.join(root,'package.json')));
  const stamp = fs.readFileSync(path.join(folder, 'server/version.ts'), 'utf8');
  assert.ok(stamp.includes(JSON.stringify(version)));
});
