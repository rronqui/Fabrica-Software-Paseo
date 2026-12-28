import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync,
  readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { packageFiles } from '../core/package.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFileSync(file, 'utf8');
const modules = ['core/references.mjs', 'core/impact.mjs', 'core/impact-coverage.mjs', 'core/memory.mjs'];
const guides = ['README.md', 'README.en.md', 'docs/arquitetura.md', 'docs/catalogo.md',
  'docs/installation.md', 'docs/recovery.md', 'docs/paseo.md', 'docs/execucao.md',
  'alignment/SKILL.md', 'architecture/SKILL.md'];

function assemble(files, dist) {
  // O exemplo público consulta.json não autoriza levar outras consultas ou planos.
  const publicJson = new Set([
    'plugins/fabrica-config/paseo-plugin.json', 'plugins/fabrica-config/package.json',
    'plugins/fabrica-config/package-lock.json', 'plugins/fabrica-config/tsconfig.json',
    'plugins/fabrica-monitor/paseo-plugin.json', 'plugins/fabrica-monitor/package.json',
    'plugins/fabrica-monitor/package-lock.json',
    'package.json', 'config/routing.defaults.json', 'examples/cadastro-ficticio.json',
    'examples/cadastro-por-atribuicao.json', 'examples/consulta.json', 'examples/plano-012.json',
    'examples/plano-roteado.json', 'examples/plano.json', 'release-bootstrap/templates/commitlintrc.json',
    'release-bootstrap/templates/github/ruleset.json', 'release-bootstrap/templates/release-please-config.json',
    'release-bootstrap/templates/release-please-manifest.json', 'release-bootstrap/templates/ship.config.json'
  ]);
  const privateName = /(?:^|[._/-])(?:runs|proposals|checkpoints?|snapshots?|piloto?|coleta|private|privad[oa]s?|memory-v1|v\d+-guia|grafo|prompts?|transcripts?|credentials?|secrets?)(?:[._/-]|$)/i;
  for (const file of files) {
    assert.ok(!privateName.test(file), 'Material operacional na lista do pacote');
    assert.ok(!/\.(?:jsonl?|ndjson|log|csv|env|key|pem|zip|tgz)$/i.test(file) || publicJson.has(file),
      'Arquivo de dados sem previsão na distribuição');
    const source = join(root, file);
    assert.ok(existsSync(source) && lstatSync(source).isFile(), 'A lista deve conter apenas arquivos regulares');
    const dest = join(dist, file);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(source, dest);
  }
  const pkg = JSON.parse(read(join(dist, 'package.json')));
  assert.deepEqual(Object.keys(pkg.dependencies ?? {}), []);
  assert.equal(existsSync(join(dist, 'node_modules')), false);
}

function checkGuides(dist) {
  for (const file of guides) {
    const text = read(join(dist, file));
    assert.match(text, /impact|mapa de (?:consumidores|dependências)/iu, file);
    assert.match(text, /memória|memory/iu, file);
    assert.ok(!/\.factory[\\/]runs[\\/]v\d+|v\d+-guia/i.test(text), file);
    if (file.startsWith('README')) {
      assert.match(text, /ESM|import(?:s|ações)? estátic|static imports?/iu, file);
      assert.match(text, /opcional|optional|opt-in|desativad|desligad|off by default|disabled by default/iu, file);
    }
  }
  const recovery = read(join(dist, 'docs/recovery.md'));
  assert.match(recovery, /0\.12\.0/);
  assert.match(recovery, /--version/);
  assert.match(recovery, /compatível|compatíveis/iu);
  const guide = read(join(dist, 'docs/cli.md')).split('id="v013-analise-local"')[1];
  assert.ok(guide, 'Guia local ausente');
  for (const command of ['impact map ALVO PEDIDO.json', 'impact compare ALVO cadastro',
    'memory rebuild ALVO FONTES.json', 'memory query ALVO CONSULTA.json', 'memory remove ALVO D1']) {
    assert.ok(guide.includes('node bin/factory.mjs ' + command), command);
  }
  return Array.from(guide.matchAll(/```json\r?\n([\s\S]*?)\r?\n```/g), m => JSON.parse(m[1]));
}

function runCli(dist, target, action, arg, confirmation, error = null) {
  const env = { PATH: '', HOME: dirname(target), USERPROFILE: dirname(target) };
  if (process.platform === 'win32') env.SystemRoot = process.env.SystemRoot;
  if (confirmation) env.FABRICA_MEMORY_CONFIRMATION = JSON.stringify(confirmation);
  const proc = spawnSync(process.execPath, [join(dist, 'bin/factory.mjs'), ...action.split(' '), target, arg],
    { cwd: dirname(target), env, encoding: 'utf8', windowsHide: true });
  assert.equal(proc.status, error ? 1 : 0, action);
  assert.equal(proc.stderr, '', action);
  const body = JSON.parse(proc.stdout);
  assert.deepEqual([body.version, body.action, body.status, body.error, body.warnings],
    [1, action, error ? 'blocked' : 'ok', error, []]);
  if (error) assert.equal(body.result, null);
  return body;
}

async function exerciseExamples(dist, target, examples) {
  const { projectId } = await import(pathToFileURL(join(dist, 'core/references.mjs')));
  const { digest } = await import(pathToFileURL(join(dist, 'core/factory-config.mjs')));
  const project = projectId(target);
  const input = (name, data) => {
    const path = join(dirname(target), name);
    writeFileSync(path, JSON.stringify(data));
    return path;
  };
  writeFileSync(join(target, 'api.mjs'), 'export const Cliente = {};\n');
  writeFileSync(join(target, 'form.mjs'), "import { Cliente } from './api.mjs';\n");
  const request = examples.find(row => row.seeds);
  const proposedPlan = examples.find(row => row.runId === 'cadastro');
  assert.ok(request && proposedPlan);
  const { result } = runCli(dist, target, 'impact map', input('PEDIDO.json', { ...request, proposedPlan }));
  assert.equal(result.project, project);
  assert.deepEqual(result.impacts.map(i => [i.component, i.distance, i.ref.startLine]), [['form.mjs', 1, 1]]);
  assert.equal(result.impact?.planDigest, digest(proposedPlan));
  // O mapa não abre a demanda. A comparação precisa recusar a ausência de execução.
  runCli(dist, target, 'impact compare', proposedPlan.runId, null, 'ROUTING_RUN_INELIGIBLE');
  assert.deepEqual(readdirSync(target).sort(), ['api.mjs', 'form.mjs']);

  const declaration = examples.find(row => row.id === 'D1');
  const manifest = examples.find(row => Array.isArray(row.entries));
  const query = examples.find(row => row.manifest);
  const expected = examples.find(row => row.action === 'memory rebuild');
  assert.ok(declaration && manifest && query && expected);
  const source = JSON.stringify(declaration);
  writeFileSync(join(target, 'decisoes.jsonl'), source);
  const ref = manifest.entries[0].ref;
  assert.deepEqual([manifest.project, ref.project, ref.sha256], ['PROJECT', 'PROJECT', 'SHA']);
  manifest.project = ref.project = project;
  ref.sha256 = createHash('sha256').update(source).digest('hex');
  const proof = action => ({ version: 1, action, project, manifestHash: digest(manifest) });
  const rebuild = runCli(dist, target, 'memory rebuild', input('FONTES.json', manifest), proof('memory rebuild'));
  assert.deepEqual(rebuild, expected);
  assert.equal(rebuild.result.count, 1);
  const path = input('CONSULTA.json', { ...query, manifest });
  const { items } = runCli(dist, target, 'memory query', path, proof('memory query')).result;
  assert.deepEqual(items.map(item => [item.id, item.ref, item.excerpt]), [['D1', ref, source]]);
  assert.equal(runCli(dist, target, 'memory remove', items[0].id).result.removed, true);
  assert.equal(read(join(target, 'decisoes.jsonl')), source);
  assert.equal(existsSync(join(dist, '.factory')), false);
}

test('A distribuição inclui as funcionalidades e os guias de uso sem dados privados', async t => {
  const files = packageFiles(root);
  assert.deepEqual(modules.filter(file => !files.includes(file)), [], 'Módulos ausentes da distribuição');
  for (const file of [...modules, ...guides, 'docs/cli.md', 'bin/factory.mjs', 'core/factory-cli.mjs',
    'core/factory-config.mjs', 'package.json']) {
    assert.ok(files.includes(file) && existsSync(join(root, file)), file);
  }
  const base = mkdtempSync(join(realpathSync(tmpdir()), 'fabrica local '));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const dist = join(base, 'pacote local');
  const target = join(base, 'cadastro ficticio');
  mkdirSync(target);
  assemble(files, dist);
  await exerciseExamples(dist, target, checkGuides(dist));
});
