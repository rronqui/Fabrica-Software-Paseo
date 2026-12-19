// Exercise the public CLI in a disposable target without contacting Paseo.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../bin/factory.mjs', import.meta.url));
const plan = fileURLToPath(new URL('./plano.json', import.meta.url));
const target = mkdtempSync(join(realpathSync(tmpdir()), 'fabrica-demo-'));
const run = (command, ...args) => JSON.parse(execFileSync(process.execPath,
  [cli, command, target, 'demo-1', ...args], { encoding: 'utf8', windowsHide: true }));

try {
  writeFileSync(join(target, 'ativos.mjs'), 'export function ativos(itens) { return itens; }\n');
  const alignment = run('begin', plan);
  const { runId, current, handoff } = run('summary');
  for (const [key, value] of Object.entries({
    runId, 'begin.status': alignment.status, route: alignment.route,
    'current.status': current.status, 'handoff.jobs.length': handoff.jobs.length,
    'handoff.nextAction': handoff.nextAction
  })) console.log(key.padEnd(23) + value);
} finally {
  rmSync(target, { recursive: true, force: true });
}
