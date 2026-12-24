import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { inventory } from './store.mjs';

const runtimeOverrides = new Set(['NODE_OPTIONS', 'NODE_PATH', 'NODE_TEST_CONTEXT', 'NODE_V8_COVERAGE', 'FORCE_COLOR']);
const resultLine = /^( *)(not ok|ok) \d+ - (.+)$/;
const tapTotals = /(?:^|\n)1\.\.\d+\n# tests (\d+)\n# suites \d+\n# pass (\d+)\n# fail (\d+)\n# cancelled (\d+)\n# skipped (\d+)\n# todo (\d+)\n# duration_ms [\d.]+\n*$/;

function testPaths(tests) {
  if (!Array.isArray(tests) || tests.length === 0) throw Error('project-relative test paths required');
  const unique = new Set();
  for (const file of tests) {
    if (typeof file !== 'string' || !file.endsWith('.test.mjs') || /[\\:<>|?*"\x00-\x1f\x7f]/.test(file)
      || file.split('/').some(part => !part || part !== part.trim() || part.endsWith('.'))) {
      throw Error('expected canonical project-relative .test.mjs paths');
    }
    const key = file.toLowerCase();
    if (unique.has(key)) throw Error('duplicate test path');
    unique.add(key);
  }
  return [...tests];
}

function diagnostics(lines, start, indent) {
  const prefix = `${indent}  `;
  if (lines[start] !== `${prefix}---`) return {};
  let failureType;
  let code;
  let errorLine;
  for (let index = start + 1; lines[index]?.startsWith(prefix); index++) {
    const field = lines[index].slice(prefix.length);
    if (field === '...') return { failureType, code, errorLine };
    if (field.startsWith('error: ')) errorLine = index;
    const type = /^failureType: '([a-zA-Z]+)'$/.exec(field);
    if (type) failureType = type[1];
    const errorCode = /^code: '([A-Z_]+)'$/.exec(field);
    if (errorCode) code = errorCode[1];
  }
  return {};
}

// Só o campo error do diagnóstico TAP. Não incluir console, pilha ou outros casos.
function assertionExcerpt(lines, index, indent) {
  if (index === undefined) return null;
  const continuation = indent + '    ';
  let value = lines[index].slice(indent.length + '  error: '.length);
  const limit = 2048;
  while (value.length < limit && lines[++index]?.startsWith(continuation)) {
    value += '\n' + lines[index].slice(continuation.length);
  }
  return value.slice(0, limit);
}

function collectTap(stdout, files, root, detail) {
  const output = stdout.replaceAll('\r\n', '\n');
  const totals = tapTotals.exec(output);
  if (!output.startsWith('TAP version 13\n') || !totals) throw Error('test execution did not produce complete TAP');
  const [testCount, passed, failed, cancelled, skipped, todo] = totals.slice(1).map(Number);
  if (![testCount, passed, failed, cancelled, skipped, todo].every(Number.isSafeInteger)
    || testCount !== passed + failed + cancelled + skipped + todo) throw Error('invalid TAP test totals');

  const escapeTitle = title => title.replaceAll('\\', '\\\\').replaceAll('#', '\\#');
  const fileLabels = new Set(files.map(file => escapeTitle(path.resolve(root, file))));
  const lines = output.slice(0, totals.index).split('\n');
  let assertionFailures = 0;
  const failures = [];
  let otherFailures = 0;
  let fileOnlyResult = false;
  for (const [index, line] of lines.entries()) {
    const result = resultLine.exec(line);
    if (!result) continue;
    const [, indent, status, title] = result;
    if (!indent && fileLabels.has(title)) fileOnlyResult = true;
    if (status !== 'not ok' || / # TODO(?: |$)/.test(title)) continue;
    const { failureType, code, errorLine } = diagnostics(lines, index + 1, indent);
    if (failureType === 'testCodeFailure' && code === 'ERR_ASSERTION') {
      detail.assertion ??= assertionExcerpt(lines, errorLine, indent);
      assertionFailures++;
      failures.push(title);
    }
    else if (failureType !== 'subtestsFailed') otherFailures++;
  }
  return { testCount, passed, failed, cancelled, skipped, todo, assertionFailures, otherFailures, fileOnlyResult, failures };
}

export function prove(root, tests, expected, criteria) {
  const detail = { assertion: null };
  try {
    return runProof(root, tests, expected, criteria, detail);
  } catch (error) {
    // Manter o erro original e impedir a serialização acidental do recorte privado.
    Object.defineProperty(error, 'proofFailure', {
      value: { message: error.message, exitCode: error.exitCode ?? null, assertion: detail.assertion },
    });
    throw error;
  }
}

function runProof(root, tests, expected, criteria, detail) {
  if (!['RED', 'GREEN'].includes(expected)) throw Error('expected test outcome must be RED or GREEN');
  const files = testPaths(tests);
  if (typeof root !== 'string' || !root.trim()) throw Error('project root required');
  const cwd = path.resolve(root);
  const beforeRoot = fs.lstatSync(cwd, { bigint: true });
  if (!beforeRoot.isDirectory() || path.relative(cwd, fs.realpathSync.native(cwd))) throw Error('project root must be a real directory');
  const before = inventory(cwd);
  const hashes = Object.fromEntries(files.map(file => {
    if (!Object.hasOwn(before.files, file)) throw Error(`test path is absent from the project inventory: ${file}`);
    return [file, before.files[file]];
  }));
  const options = ['--test', '--test-reporter=tap', '--test-timeout=25000', '--'];
  const command = ['node', ...options, ...files];
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !runtimeOverrides.has(key.toUpperCase())));
  env.NO_COLOR = '1';
  // Absolute arguments distinguish Node's synthetic file-only result from a test named after its file.
  const args = [...options, ...files.map(file => path.resolve(cwd, file))];
  const result = spawnSync(process.execPath, args, {
    cwd, env, shell: false, windowsHide: true, encoding: 'utf8', timeout: 30_000, killSignal: 'SIGKILL', maxBuffer: 1024 * 1024,
  });

  const afterRoot = fs.lstatSync(cwd, { bigint: true });
  if (beforeRoot.dev !== afterRoot.dev || beforeRoot.ino !== afterRoot.ino || inventory(cwd).digest !== before.digest) {
    throw Error('product revision changed during test execution');
  }
  if (result.error || result.signal || result.status === null) throw Error('test execution failed to finish within runner limits');
  const tap = collectTap(result.stdout, files, cwd, detail);
  if (expected === 'RED' && (result.status !== 1 || tap.failed === 0 || tap.assertionFailures === 0
    || tap.cancelled || tap.otherFailures || tap.fileOnlyResult || (criteria && (tap.skipped || tap.todo ||
      !criteria.every(title=>tap.failures.includes(title.replaceAll('\\','\\\\').replaceAll('#','\\#'))))))) {
    throw Object.assign(Error('RED requires an assertion failure in a test case and complete test execution'),{exitCode:result.status});
  }
  if (expected === 'GREEN' && (result.status !== 0 || tap.testCount === 0 || tap.passed !== tap.testCount
    || tap.fileOnlyResult || tap.assertionFailures || tap.otherFailures)) {
    throw Object.assign(Error('GREEN requires every test case to run and pass'),{exitCode:result.status});
  }
  const evidence = expected === 'RED'
    ? `TAP recorded ${tap.assertionFailures} ERR_ASSERTION failure(s) and ${tap.passed} passing test(s).`
    : `TAP recorded ${tap.passed} passing test(s) and zero skipped tests.`;
  return { revision: before.digest, tests: hashes, expected, command, exitCode: result.status, evidence,
    ...(criteria && {tap}) };
}
