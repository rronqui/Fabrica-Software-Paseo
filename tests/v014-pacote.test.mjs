import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync,
  realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire, isBuiltin } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, posix } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual as same } from 'node:util';

const root = realpathSync(fileURLToPath(new URL('..', import.meta.url)));
const plugin = 'plugins/fabrica-monitor';
const script = 'scripts/build-monitor.mjs';
const reader = plugin + '/server/reader.js';
const cli = 'bin/factory.mjs';
const read = file => readFileSync(file, 'utf8');
const json = file => JSON.parse(read(file));
const load = file => import(pathToFileURL(file).href);
const api = [
  'listRunIds', 'listMonitorRuns', 'readMonitorRun', 'confirmMonitorRun', 'monitorStamp',
  'projectMonitor', 'monitorImpact', 'monitorHistory', 'monitorWaveWindow', 'monitorTiming',
  'monitorBalance', 'monitorEstimate', 'monitorReference', 'projectProduction',
];
const modules = ['core/store.mjs', 'core/monitor-reader.mjs', 'core/monitor.mjs', 'core/monitor-history.mjs'];
const required = [
  ...modules, 'core/production.mjs', 'core/progress-sync.mjs', 'core/monitor-sync.mjs',
  'adapters/monitor-client.cjs', 'core/monitor-install.mjs', script, cli, 'package.json', 'core/package.mjs', 'install.mjs',
  'README.md', 'README.en.md', 'ROADMAP.md', 'docs/monitor.md', 'docs/monitor-ensaio.md',
  'docs/arquitetura.md', 'docs/catalogo.md', 'docs/cli.md', 'docs/installation.md', 'docs/metrics.md',
  'docs/paseo.md', 'docs/recovery.md', 'ship/SKILL.md', 'tdd-orchestrator/references/quality-policy.md',
  ...['package.json', 'package-lock.json', 'paseo-plugin.json', 'OVERVIEW.md', 'index.client.tsx',
    'index.server.ts', 'shared/contract.ts', 'shared/model.ts', 'client/Monitor.tsx', 'client/Flow.tsx',
    'client/Views.tsx', 'client/Portfolio.tsx', 'client/indicators.ts', 'client/production.ts', 'client/theme.ts',
    'server/service.ts', 'server/reader.d.ts', 'server/reader.js',
  ].map(name => plugin + '/' + name),
];

function node(cwd, entry, args, success = true, buildPath, timeout = 12000) {
  const env = { HOME: cwd, USERPROFILE: cwd, TEMP: cwd, TMP: cwd, TMPDIR: cwd, PATH: '' };
  if (buildPath) env.NODE_PATH = buildPath;
  if (process.platform === 'win32') env.SystemRoot = process.env.SystemRoot;
  const result = spawnSync(process.execPath, [entry, ...args], {
    cwd, env, encoding: 'utf8', timeout, windowsHide: true, shell: false,
  });
  assert.ifError(result.error);
  assert.notEqual(result.status, null, 'O processo local deve terminar');
  assert.equal(result.status === 0, success, posix.basename(entry.replaceAll('\\', '/')) + ' ' + args[0]);
  return result.stdout.trim();
}

function metadata(base, version) {
  const folder = join(base, plugin);
  const pkg = json(join(folder, 'package.json'));
  const manifest = json(join(folder, 'paseo-plugin.json'));
  assert.equal(pkg.name, 'fabrica-monitor');
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.version, version);
  assert.equal(manifest.id, pkg.name);
  assert.equal(manifest.title ?? manifest.name, 'Monitor da Fábrica');
  assert.equal(manifest.version, version);
  assert.equal(manifest.requirements?.paseo, '>=0.22.4');
  assert.ok(read(join(folder, 'server/version.ts')).includes(JSON.stringify(version)));
  assert.equal(Object.hasOwn(manifest, 'permissions'), false);
  assert.equal(manifest.client, 'index.client.tsx');
  assert.equal(manifest.server, 'index.server.ts');
  assert.equal(pkg.scripts.typecheck, 'tsc --noEmit');
  assert.match(pkg.scripts.test, /(?:^|\s|\/)vitest(?:\.mjs)? run --config shared\/checks\.ts --no-cache$/);
  assert.doesNotMatch(pkg.scripts.test, /\bnpx\b|npm (?:exec|install)/);
  const lock = json(join(folder, 'package-lock.json'));
  assert.deepEqual(lock.packages[''].devDependencies, pkg.devDependencies);
  for (const [name, pinned] of Object.entries({
    '@getpaseo/plugin': '0.22.4', esbuild: '0.28.2', i18next: '26.3.4', semver: '7.8.6',
    react: '19.1.0', 'react-native': '0.81.5',
  })) assert.equal(lock.packages['node_modules/' + name].version, pinned);
  assert.match(lock.packages['node_modules/zod'].version, /^4\./);
}

function workflow(scripts) {
  assert.equal(scripts['build:monitor'], 'node ' + script);
  assert.match(scripts.prepack, /(?:npm run build:monitor|node scripts\/build-monitor\.mjs)\b/);
  assert.match(scripts.test, /node scripts\/test-node\.mjs/);
  assert.match(scripts.test, /vitest run/);
  const ci = read(join(root, '.github/workflows/ci.yml')).replace(/^\s*#.*$/gm, '');
  const suite = ci.split(/^  tests:\s*$/m)[1]?.split(/^  [\w-]+:/m)[0] ?? '';
  for (const os of ['ubuntu-latest', 'windows-latest']) assert.ok(suite.includes(os), os);
  const steps = suite.split(/^\s*-\s+(?=(?:name|uses|run|if|shell|working-directory):)/m)
    .filter(step => /\brun:/.test(step))
    .map(step => step.replace(/^name:.*$/m, ''));
  const pluginStep = step => step.includes(plugin);
  const command = (pattern, local) => steps.findIndex(step => pluginStep(step) === local && pattern.test(step));
  const install = /\bnpm\b[^\n]*\bci\b/;
  const tests = /\bnpm\b[^\n]*\b(?:run\s+)?test(?:\s|$)/;
  const rootCi = command(install, false), pluginCi = command(install, true);
  const rootTest = command(tests, false), pluginTest = command(tests, true);
  const types = command(/\bnpm\b[^\n]*\btypecheck\b/, true);
  assert.ok(rootCi >= 0 && pluginCi >= 0 && pluginTest > pluginCi && types > pluginCi && pluginTest > rootCi,
    'Preparar os dois locks e executar typecheck e Vitest do plugin');
  const build = /(?:npm run build:monitor|node scripts\/build-monitor\.mjs)(?:\s|$)/;
  const pack = steps.findIndex(step => /npm pack\b[^\n]*--ignore-scripts/.test(step));
  assert.ok(rootTest > Math.max(rootCi, pluginCi) && pack > rootTest);
  assert.ok(steps.slice(Math.max(rootCi, pluginCi) + 1, rootTest).some(step => build.test(step)));
  assert.ok(build.test(steps.slice(rootTest + 1, pack + 1).join('\n').split('npm pack')[0]));
  assert.match(suite + '\n' + read(join(root, script)), /package-lock\.json/);
  assert.match(suite, /(?:compare|verif|check[-:]?(?:pack|dist)|cmp\b|\.equals\(|deepStrictEqual|assert\.deepEqual|sha256|diff\b)/i,
    'Conferir a distribuição contra o arquivo npm extraído');
  for (const token of ['--dist-dir', 'factory.mjs', '--version', '.release-please-manifest.json', 'test:bootstrap'])
    assert.ok(suite.includes(token), token);
}

function inventory(base, prefix = '') {
  const files = [];
  for (const name of readdirSync(join(base, prefix))) {
    const file = prefix + name;
    const stat = lstatSync(join(base, file));
    if (stat.isDirectory()) files.push(...inventory(base, file + '/'));
    else {
      assert.ok(stat.isFile() && stat.nlink === 1, 'A cópia exige arquivos regulares independentes');
      files.push(file);
    }
  }
  return files.sort();
}

function links(base, files) {
  const parsed = new Map();
  function parse(file) {
    if (parsed.has(file)) return parsed.get(file);
    const ids = new Set(), seen = new Set(), refs = [];
    let fence = false;
    for (const line of read(join(base, file)).split(/\r?\n/)) {
      if (/^\s*(?:\x60{3}|~~~)/.test(line)) { fence = !fence; continue; }
      if (fence) continue;
      for (const [, id] of line.matchAll(/<[^>]*\b(?:id|name)=["']([^"']+)["']/g)) ids.add(id);
      const heading = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
      if (heading) {
        const slug = heading[1].replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]*>/g, '')
          .trim().toLowerCase().replace(/[^\p{L}\p{N}\p{M}_\- ]/gu, '').replace(/ /g, '-');
        let key = slug;
        for (let n = 1; seen.has(key); n++) key = slug + '-' + n;
        seen.add(key);
        ids.add(key);
      }
      for (const [, ref] of line.matchAll(/(?:\]\(|\b(?:href|src)=["'])([^\s"')]+)/g)) {
        if (!/^(?:https?:|mailto:)/i.test(ref)) refs.push(ref);
      }
    }
    parsed.set(file, { ids, refs });
    return parsed.get(file);
  }
  const guides = files.filter(f => f.endsWith('.md') && (f.startsWith('docs/') || required.includes(f)));
  for (const file of guides) {
    for (const ref of parse(file).refs) {
      const [path, hash] = ref.split('#');
      const target = path ? posix.join(posix.dirname(file), decodeURIComponent(path.split('?')[0])) : file;
      assert.ok(files.includes(target), file + ' → ' + target);
      if (hash) assert.ok(parse(target).ids.has(decodeURIComponent(hash)), file + ' → ' + ref);
    }
  }
}

// Construir as entradas da cópia sem carregar RN no Node. Só os módulos
// públicos do host são simulados. O leitor deve resolver apenas nativos.
async function closure(build, folder, entry, standalone = false) {
  const host = /^(?:@getpaseo\/plugin(?:\/.*)?|react(?:\/.*)?|react-native|zod)$/;
  const { outputFiles } = await build({
    absWorkingDir: folder, entryPoints: [entry], bundle: true, write: false,
    platform: 'node', format: 'esm', jsx: 'automatic', logLevel: 'silent',
    plugins: [{ name: 'host-local', setup(b) {
      b.onResolve({ filter: /.*/ }, ({ path, kind }) => {
        if (kind === 'entry-point') return;
        if (isBuiltin(path) || (!standalone && host.test(path))) return { external: true };
        if (!standalone && path.startsWith('.')) return;
        return { errors: [{ text: 'Dependência externa à cópia' }] };
      });
    } }],
  });
  assert.equal(outputFiles.length, 1);
  assert.ok(outputFiles[0].contents.length);
}

async function parity(base, dist, bundled) {
  const [store, reads, projection, history] = await Promise.all(modules.map(file => load(join(root, file))));
  const source = { ...store, ...reads, ...projection, ...history };
  const target = join(base, 'projeto local');
  mkdirSync(target);
  const examples = [...read(join(dist, 'docs/propostas/guia-0.11.0.md'))
    .matchAll(/\x60{3}json\s*([\s\S]*?)\x60{3}/g)].map(m => JSON.parse(m[1]));
  const [profile, , plan] = examples;
  const { runId } = plan;
  function compare(name, call) {
    const expected = call(source), actual = call(bundled);
    assert.ok(same(actual, expected), 'Divergência em ' + name);
    return actual;
  }
  function fails(name, code, ...args) {
    for (const module of [source, bundled]) {
      assert.throws(() => module[name](...args), { code }, name);
    }
  }
  assert.deepEqual(compare('lista vazia', m => m.listMonitorRuns(target)), []);
  fails('readMonitorRun', 'MISSING', target, runId);
  fails('monitorStamp', 'INVALID', target, '../fora');
  fails('listRunIds', 'INVALID', 'relativo');
  assert.deepEqual(readdirSync(target), []);

  // Apenas begin local com o cadastro sintético publicado. Sem despacho.
  const config = join(base, '.config/fabrica/factory.json');
  mkdirSync(dirname(config), { recursive: true });
  writeFileSync(config, JSON.stringify(profile));
  for (const file of plan.slices.flatMap(s => s.sources)) writeFileSync(join(target, file), 'export default 1\n');
  const input = join(base, 'plano.json');
  writeFileSync(input, JSON.stringify(plan));
  const opened = JSON.parse(node(base, join(dist, cli), ['begin', target, runId, input]));
  assert.equal(opened.runId, runId);
  assert.deepEqual(compare('listRunIds', m => m.listRunIds(target)), [runId]);
  assert.deepEqual(compare('listMonitorRuns', m => m.listMonitorRuns(target)), [{ runId, status: 'ok' }]);
  assert.equal(compare('monitorStamp', m => m.monitorStamp(target, runId)).generation, 1);
  const cuts = new Map([source, bundled].map(m => [m, m.readMonitorRun(target, runId)]));
  assert.ok(same(cuts.get(source), cuts.get(bundled)), 'Cortes distintos');
  const confirm = m => m.confirmMonitorRun(target, runId, cuts.get(m));
  assert.equal(compare('confirmMonitorRun', confirm), true);
  const run = store.openRun(target, runId);
  run.save(run.read().value, 1);
  assert.equal(compare('corte superado', confirm), false);
  const cut = compare('readMonitorRun', m => m.readMonitorRun(target, runId));
  assert.equal(cut.snapshot.version, 2);
  const frame = compare('projectMonitor', m => m.projectMonitor(cut, { alias: 'D1' }));
  assert.deepEqual(compare('monitorImpact', m => m.monitorImpact(frame, 'C')).predecessors, ['A', 'B']);
  const query = { after: 0, through: 2, offset: 0, limit: 10 };
  assert.ok(compare('monitorHistory', m => m.monitorHistory(cut, query)).events.length);
  compare('monitorTiming', m => m.monitorTiming(cut, 2));
  compare('monitorBalance', m => m.monitorBalance(cut, 2));
  compare('monitorEstimate', m => m.monitorEstimate(cut, [], 'live'));
  fails('projectMonitor', 'MISSING', cut, { alias: 'D1', generation: 3 });
  fails('monitorImpact', 'MISSING', frame, 'Z');
  fails('monitorHistory', 'INVALID', cut, { ...query, limit: 0 });
  fails('monitorWaveWindow', 'MISSING', cut, 2, 'W1');
  fails('monitorTiming', 'MISSING', cut, 3);
  fails('monitorBalance', 'MISSING', cut, 3);
  fails('monitorEstimate', 'INVALID', { ...cut, frames: [] }, [], 'live');

  // Janela de onda em memória, sem alterar os checkpoints da demanda.
  const selected = structuredClone(cut);
  selected.frames[1].value.waves.push({ id: 'onda', ids: ['filtro'], key: 'RED',
    capacity: 1, queued: [], peaks: { RED: 0, GREEN: 0 }, reentries: 0, conflict: false, saturation: false });
  selected.snapshot = selected.frames[1];
  assert.equal(compare('monitorWaveWindow', m => m.monitorWaveWindow(selected, 2, 'W1')).wave, 'W1');

  const valid = new Map([source, bundled].map(m => [m, m.readMonitorRun(target, runId)]));
  const opening = join(target, '.factory/runs', runId, 'checkpoints/1/checkpoint.json');
  writeFileSync(opening, '{');
  assert.equal(compare('reconfirmação após corrupção', m => m.confirmMonitorRun(target, runId, valid.get(m))), false);
  fails('readMonitorRun', 'INVALID', target, runId);
  assert.deepEqual(compare('corrupção', m => m.listMonitorRuns(target)), [{ runId, status: 'invalid' }]);
}

test('Constrói e distribui plugin autocontido e tipado da mesma versão com paridade do leitor', async t => {
  // RED exige uma asserção no próprio critério, antes de importar ou construir.
  for (const file of [script, reader, ...required, '.github/workflows/ci.yml', plugin + '/tsconfig.json']) {
    if (!existsSync(join(root, file))) assert.fail('Falta ' + file);
  }
  const { packageFiles } = await load(join(root, 'core/package.mjs'));
  const pkg = json(join(root, 'package.json'));
  const files = packageFiles(root);
  assert.deepEqual(pkg.files, files, 'Inventário explícito em ordem lexical');
  assert.deepEqual(required.filter(file => !files.includes(file)), []);
  assert.deepEqual(Object.keys(pkg.dependencies ?? {}), []);
  assert.equal(pkg.version, json(join(root, '.release-please-manifest.json'))['.']);
  const original = new Map();
  for (const file of files) {
    assert.doesNotMatch(file, /(?:^|\/)(?:node_modules|tests|runs|proposals)(?:\/|$)/);
    if (file.startsWith(plugin + '/')) assert.doesNotMatch(file, /(?:\/checks\.ts|\.(?:test|spec)\.[jt]sx?|\.map)$/);
    const path = join(root, file);
    if (!existsSync(path)) assert.fail('Falta ' + file);
    assert.ok(lstatSync(path).isFile(), file);
    original.set(file, readFileSync(path));
  }
  metadata(root, pkg.version);
  workflow(pkg.scripts);
  const local = createRequire(join(root, plugin, 'package.json'));
  for (const name of ['esbuild', 'typescript/bin/tsc']) {
    try { local.resolve(name); } catch { assert.fail('Falta ' + name); }
  }
  const { build } = local('esbuild');
  const config = json(join(root, plugin, 'tsconfig.json'));
  assert.equal(config.compilerOptions.strict, true);
  const base = mkdtempSync(join(realpathSync(tmpdir()), 'monitor local '));
  t.after(() => rmSync(base, { recursive: true, force: true, maxRetries: 3 }));
  // A análise estrita do plugin inteiro disputa CPU com as suítes da distribuição.
  node(base, local.resolve('typescript/bin/tsc'), ['--noEmit', '--project', join(root, plugin, 'tsconfig.json')],
    true, undefined, 60000);

  const source = join(root, script);
  const delivered = original.get(reader);
  assert.ok(delivered.length && !delivered.includes(root) && !delivered.includes(root.replaceAll('\\', '/')));
  assert.doesNotMatch(delivered.toString(), /sourceMappingURL=/);
  const { buildMonitor } = await load(source);
  assert.equal(typeof buildMonitor, 'function');
  const outDir = join(base, 'api');
  mkdirSync(outDir);
  const result = await buildMonitor({ root, outDir });
  assert.equal(result.file, join(outDir, 'server/reader.js'));
  assert.equal(result.version, pkg.version);
  assert.ok(readFileSync(result.file).equals(delivered), 'O leitor versionado difere do build');
  const fresh = join(base, 'regenerado');
  node(base, source, ['--out-dir', fresh]);
  assert.ok(readFileSync(join(fresh, 'server/reader.js')).equals(delivered), 'Regeneração divergente');

  // Copiar somente o leitor, sem a árvore de desenvolvimento ou o core da distribuição.
  const isolated = join(base, 'leitor');
  mkdirSync(isolated);
  writeFileSync(join(isolated, 'package.json'), '{"type":"module"}');
  const file = join(isolated, 'reader.js');
  writeFileSync(file, delivered);
  await closure(build, isolated, 'reader.js', true);
  const bundled = await load(file);
  assert.deepEqual(Object.keys(bundled).sort(), [...api, 'version', 'selfCheck'].sort());
  for (const name of api) assert.equal(typeof bundled[name], 'function', name);
  assert.equal(bundled.version, pkg.version);
  assert.equal(bundled.selfCheck(), true);

  const dist = join(base, 'distribuicao');
  node(base, source, ['--dist-dir', dist, '--out-dir', join(base, 'outro')], false);
  assert.equal(existsSync(dist), false);
  node(base, source, ['--dist-dir', dist]);
  assert.deepEqual(inventory(dist), files);
  assert.deepEqual(packageFiles(dist), files);
  metadata(dist, pkg.version);
  for (const [name, bytes] of original) {
    assert.ok(readFileSync(join(dist, name)).equals(bytes), 'Conteúdo divergente em ' + name);
    assert.ok(readFileSync(join(root, name)).equals(bytes), 'Fonte alterada em ' + name);
  }
  links(dist, files);
  for (const entry of ['index.client.tsx', 'index.server.ts']) await closure(build, join(dist, plugin), entry);
  assert.equal(node(base, join(dist, cli), ['--version']), pkg.version);
  assert.equal((await load(join(dist, reader))).selfCheck(), true);
  await parity(base, dist, bundled);
  const sentinel = join(dist, 'preservar.txt');
  writeFileSync(sentinel, 'anterior');
  node(base, source, ['--dist-dir', dist], false);
  assert.equal(read(sentinel), 'anterior');

  // Simular a troca de versão somente na cópia descartável. O caminho de
  // desenvolvimento é fornecido só ao processo de construção dessa cópia.
  const buildPath = dirname(dirname(dirname(local.resolve('esbuild'))));
  const copyBuild = (name, success) => {
    const to = join(base, name);
    node(base, join(dist, script), ['--dist-dir', to], success, buildPath);
    return to;
  };
  const version = '99.7.3-local.1';
  writeFileSync(join(dist, 'package.json'), JSON.stringify({ ...pkg, version }));
  const next = copyBuild('nova versao', true);
  assert.deepEqual(inventory(next), files);
  metadata(next, version);
  assert.equal((await load(join(next, reader))).version, version);
  assert.equal(node(base, join(next, cli), ['--version']), version);
  assert.ok(readFileSync(join(next, plugin, 'package-lock.json')).equals(original.get(plugin + '/package-lock.json')));
  assert.ok(readFileSync(join(dist, reader)).equals(delivered));
  const docs = join(dist, 'docs');
  const moved = join(base, 'guias');
  renameSync(docs, moved);
  copyBuild('incompleta', false);
  symlinkSync(moved, docs, process.platform === 'win32' ? 'junction' : 'dir');
  copyBuild('redirecionada', false);
});
