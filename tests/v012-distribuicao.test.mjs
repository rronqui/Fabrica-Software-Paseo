import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { packageFiles } from '../core/package.mjs';
import { fixture, project, read } from './v011-config.test.mjs';

test('A distribuição entrega os comandos e módulos operacionais sem artefatos de piloto', t => {
  const files = packageFiles(project);
  const example = 'examples/plano-012.json';
  const plan = files.includes(example) ? JSON.parse(read(join(project, example))) : null;
  assert.deepEqual([plan?.routing?.version, plan?.routing?.dataClass, plan?.routing?.kind, plan?.demand?.delivery],
    [2, 'synthetic', 'drill', 'local'], 'O pacote deve oferecer um plano v2 para ensaio local com dados sintéticos');
  const privateMaterial = /(^|[\/_.-])(piloto?|privad[oa]s?|private|runs|grafo|coletor(?:es)?|coleta|baseline|amostras?|comparacao)([\/_.-]|$)/i;
  assert.deepEqual(files.filter(file => privateMaterial.test(file)), []);

  // A CLI roda em processos novos, somente com os arquivos declarados e o cadastro fictício sem autonomia.
  const f = fixture(t);
  f.mock.dist = join(f.dir, 'pacote');
  for (const file of files) {
    const dest = join(f.mock.dist, file);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(join(project, file), dest);
  }
  for (const name of ['README.md', 'README.en.md']) {
    const guide = read(join(f.mock.dist, name));
    for (const term of ['run', 'resume', 'report', 'manual']) {
      assert.match(guide, new RegExp('\\b' + term + '\\b', 'i'), name + ' deve orientar sobre ' + term);
    }
  }

  function command(action, arg = plan.runId) {
    const { code, body } = f.cli(action, f.root, arg);
    assert.deepEqual([code, body?.action, body?.status, body?.error], [0, action, 'ok', null]);
    assert.deepEqual([body.result.runId, body.result.generation], [plan.runId, 1]);
    return body.result;
  }
  const opened = command('run', join(f.mock.dist, example));
  assert.equal(opened.status, 'waiting_decision');
  assert.ok(opened.nextAction);
  assert.deepEqual(command('resume'), opened);
  const report = command('report');
  assert.deepEqual([report.kind, report.phase, report.nextAction, report.window.finished],
    ['drill', opened.phase, opened.nextAction, null]);
  assert.deepEqual(f.calls(), []);
});
