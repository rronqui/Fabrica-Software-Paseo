import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const suites = readdirSync(new URL('../tests/', import.meta.url))
  .filter(name => name.endsWith('.test.mjs'))
  .map(name => 'tests/' + name)
  .sort();

// Installing checks the source directory's link count. On Linux, another
// suite creating a temporary subdirectory changes that count mid-read.
const installers = ['tests/documentation.test.mjs', 'tests/install.test.mjs'];
const rest = suites.filter(file => !installers.includes(file));
// Several suites run their own subprocesses with short deadlines.
const concurrency = Math.min(4, availableParallelism());
for (const group of [installers, rest]) {
  if (!group.length) continue;
  const result = spawnSync(process.execPath, ['--test', '--test-concurrency=' + concurrency, '--', ...group],
    { cwd, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
