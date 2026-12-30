import { createRequire, isBuiltin } from 'node:module';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { editorFiles } from './build-config.mjs';
import { packageFiles } from '../core/package.mjs';
import { readQualityFile } from '../tdd-orchestrator/lib/quality.mjs';

const plugin = 'plugins/fabrica-monitor';
const transport = 'adapters/monitor-client.cjs';
const reader = 'server/reader.js';
// O Paseo só resolve módulos em server/, client/ e shared/. A entrada
// confere a versão de construção independentemente do leitor carregado.
const stamp = 'server/version.ts';
const stampBytes = version => Buffer.from(
  'export default { name: "fabrica-monitor", version: ' + JSON.stringify(version) + ' } as const\n');
const metadata = ['package.json', 'paseo-plugin.json'];
const lock = plugin + '/package-lock.json';

function rootVersion(root) {
  const { version } = JSON.parse(readQualityFile(root, 'package.json'));
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.+-]+)?$/.test(version)) {
    throw Error('Versão inválida na raiz');
  }
  return version;
}

// A distribuição instalada não pressupõe node_modules nem acesso à rede.
async function compileTransport(root) {
  const dir = join(root, plugin);
  const local = createRequire(join(dir, 'package.json'));
  const { build } = local('esbuild');
  const pkg = JSON.parse(readQualityFile(root, lock)).packages['node_modules/@getpaseo/client'];
  if (pkg?.version !== '0.22.4') throw Error('Revalidar a interface do cliente do Monitor');
  const { outputFiles, metafile } = await build({
    absWorkingDir: dir,
    stdin: { resolveDir: dir, contents: `
      export { DaemonClient } from ${JSON.stringify(local.resolve('@getpaseo/client/internal/daemon-client'))};
      export { CatalogReplySchema, LiveReplySchema, ReplayPageReplySchema, ResolveReplySchema }
        from './shared/contract.ts';` },
    nodePaths: (process.env.NODE_PATH ?? '').split(process.platform === 'win32' ? ';' : ':').filter(Boolean),
    bundle: true, write: false, platform: 'node', format: 'cjs', target: 'node20',
    minify: true, legalComments: 'eof', metafile: true,
    define: { 'process.env.WS_NO_BUFFER_UTIL': 'true', 'process.env.WS_NO_UTF_8_VALIDATE': 'true' },
  });
  if (outputFiles.length !== 1 || Object.values(metafile.outputs).some(output =>
    output.imports.some(item => !item.external || !isBuiltin(item.path)))) {
    throw Error('O transporte do Monitor exige dependências externas');
  }
  return outputFiles[0].contents;
}

async function compileReader(root, version) {
  const { build } = createRequire(join(root, plugin, 'package.json'))('esbuild');
  const contents = `
    export { listRunIds, monitorStamp } from './core/store.mjs';
    export { listMonitorRuns, readMonitorRun, confirmMonitorRun, monitorReference } from './core/monitor-reader.mjs';
    import { monitorImpact } from './core/monitor.mjs';
    export { monitorImpact };
    export { projectMonitor, projectProduction } from './core/monitor.mjs';
    export { monitorHistory, monitorWaveWindow, monitorTiming, monitorBalance, monitorEstimate }
      from './core/monitor-history.mjs';

    export const version = ${JSON.stringify(version)};
    export function selfCheck() {
      const slices = [
        { key: 'A', dependsOn: [], state: 'integrated' },
        { key: 'B', dependsOn: ['A'], state: 'ready' },
      ];
      const impact = monitorImpact({ slices }, 'B');
      return impact.predecessors.length === 1 && impact.predecessors[0] === 'A' &&
        impact.missing.length === 0 && impact.pending.length === 0;
    }
  `;
  const { outputFiles, metafile } = await build({
    absWorkingDir: root, stdin: { contents, resolveDir: root, sourcefile: 'reader.mjs' },
    bundle: true, write: false, platform: 'node', format: 'esm', target: 'node20',
    sourcemap: false, metafile: true,
  });
  if (outputFiles.length !== 1 || Object.values(metafile.outputs).some(output =>
    output.imports.some(item => !item.external || !isBuiltin(item.path)))) {
    throw Error('O leitor exige dependências externas');
  }
  return outputFiles[0].contents;
}

function versioned(bytes, version) {
  const data = JSON.parse(bytes);
  if (data.version === version) return bytes;
  return Buffer.from(JSON.stringify({ ...data, version }, null, 2) + '\n');
}

// Recusar redirecionamentos também nos componentes que já existiam antes do build.
function ensureDirectory(dir) {
  const stat = lstatSync(dir, { throwIfNoEntry: false });
  if (!stat) {
    if (dirname(dir) === dir) throw Error('Raiz de saída indisponível');
    ensureDirectory(dirname(dir));
    mkdirSync(dir);
  } else if (!stat.isDirectory() || relative(dir, realpathSync.native(dir))) {
    throw Error('Diretório de saída inválido');
  }
}

function writeGenerated(base, name, bytes) {
  const file = join(base, name);
  ensureDirectory(dirname(file));
  if (lstatSync(file, { throwIfNoEntry: false })) {
    if (readQualityFile(base, name).equals(bytes)) return;
    writeFileSync(file, bytes);
  } else {
    writeFileSync(file, bytes, { flag: 'wx' });
  }
}

export async function buildMonitor({ root, outDir }) {
  root = resolve(root);
  outDir = resolve(outDir);
  const version = rootVersion(root);
  const bytes = await compileReader(root, version);
  writeGenerated(outDir, reader, bytes);
  writeGenerated(outDir, stamp, stampBytes(version));
  return { file: join(outDir, reader), version };
}

// A árvore conferida não pode ganhar arquivos que o inventário não declarou.
function verifyTree(dir, expected, allowMissingLock = false) {
  const missing = new Set(expected.keys());
  function visit(prefix) {
    for (const name of readdirSync(join(dir, prefix))) {
      const file = prefix + name;
      const stat = lstatSync(join(dir, file));
      if (stat.isDirectory()) {
        if (![...missing].some(path => path.startsWith(file + '/'))) throw Error('Diretório inesperado: ' + file);
        visit(file + '/');
      } else if (!stat.isFile() || stat.nlink !== 1 || !missing.delete(file) ||
          !readFileSync(join(dir, file)).equals(expected.get(file))) {
        throw Error('Arquivo divergente: ' + file);
      }
    }
  }
  visit('');
  if (allowMissingLock && missing.size && [...missing].every(f=>[lock,"plugins/fabrica-config/package-lock.json"].includes(f))) {
    console.warn('O npm omitiu ' + lock + '. Use a distribuição completa de --dist-dir para instalar.');
  } else if (missing.size) {
    throw Error('Distribuição incompleta: ' + [...missing].join(', '));
  }
}

function distributionFiles(root) {
  const { files } = JSON.parse(readQualityFile(root, 'package.json'));
  const paths = packageFiles(root);
  if (paths.some((file, i) => file !== files[i]) || !paths.includes(lock) || !paths.includes(plugin + '/' + stamp) ||
      !paths.includes('package.json') || !paths.includes(plugin + '/' + reader) ||
      metadata.some(name => !paths.includes(plugin + '/' + name))) {
    throw Error('Inventário inválido do Monitor');
  }
  return new Map(paths.map(file => [file, readQualityFile(root, file)]));
}

export function comparePackage(dist, extracted) {
  verifyTree(extracted, distributionFiles(dist), true);
}

async function buildDistribution(root, dest) {
  const rel = relative(root, dest);
  if ((!isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + sep)) ||
      lstatSync(dest, { throwIfNoEntry: false })) {
    throw Error('Use um destino novo fora da árvore de origem');
  }
  const files = distributionFiles(root);
  const version = rootVersion(root);
  for (const name of metadata) {
    const file = plugin + '/' + name;
    files.set(file, versioned(files.get(file), version));
  }
  files.set(plugin + '/' + stamp, stampBytes(version));
  files.set(transport, await compileTransport(root));
  files.set(plugin + '/' + reader, await compileReader(root, version));
  for(const [name,bytes] of await editorFiles(root,version)) {
    if(!files.has(name)) throw Error('Arquivo do editor ausente no inventário');
    files.set(name,bytes);
  }
  ensureDirectory(dirname(dest));
  mkdirSync(dest);
  for (const [file, bytes] of files) {
    const target = join(dest, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, bytes, { flag: 'wx' });
  }
  verifyTree(dest, files);
}

async function main(args) {
  const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
  if (args.length) {
    const [flag, value] = args;
    if (args.length !== 2 || !value || value.startsWith('--') ||
        !['--dist-dir', '--out-dir'].includes(flag)) {
      throw Error('Uso: node scripts/build-monitor.mjs [--out-dir DIRETORIO | --dist-dir DIRETORIO]');
    }
    if (flag === '--dist-dir') return buildDistribution(root, resolve(value));
    return buildMonitor({ root, outDir: value });
  }

  writeGenerated(root, transport, await compileTransport(root));
  const outDir = join(root, plugin);
  const { version } = await buildMonitor({ root, outDir });
  for(const [name,bytes] of await editorFiles(root,version)) writeGenerated(root,name,bytes);
  for (const name of metadata) {
    writeGenerated(outDir, name, versioned(readQualityFile(outDir, name), version));
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main(process.argv.slice(2));
}
