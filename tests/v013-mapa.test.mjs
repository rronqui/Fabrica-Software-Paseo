import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { makeReference, projectId, readSourceFile, verifyReference } from '../core/references.mjs';
import { initialRows, selectWave } from '../core/factory-scheduler.mjs';

const moduleUrl = new URL('../core/impact.mjs', import.meta.url);
const api = 'api.mjs';
const form = 'form.mjs';
const colors = 'cores.mjs';
const customer = {
  [api]: 'export const Cliente = {};\n',
  [form]: "import { Cliente } from './api.mjs';\nexport const mostrar = () => Cliente;\n",
  'export.mjs': "export { mostrar } from './form.mjs';\n",
  'plugin.mjs': 'const carregar = nome => import(nome);\n',
  [colors]: "export const cor = 'azul';\n"
};

function write(root, path, text) {
  const file = join(root, path);
  fs.mkdirSync(dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

function fixture(files, run) {
  const root = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), 'mapa local ')));
  try {
    for (const [path, text] of Object.entries(files)) write(root, path, text);
    run(root);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

function request(files, options = {}) {
  return {
    version: 1, goal: 'Adicionar classificação ao cadastro de clientes',
    seeds: [{ path: api }], scope: { files, directories: [] }, ...options
  };
}

function reference(root, path, kind, line = 1) {
  return makeReference(readSourceFile(root, path, [path]), {
    kind, subject: 'Cliente', startLine: line, endLine: line
  });
}

function nonempty(value) {
  assert.equal(typeof value, 'string');
  assert.ok(value.trim());
}

function gapAt(map, component, line) {
  assert.equal(map.partial, true);
  const gap = map.gaps.find(g => g.component === component && g.ref?.startLine === line);
  assert.ok(gap, component);
  assert.equal(gap.ref.path, component);
  nonempty(gap.reason);
  nonempty(gap.action);
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map(k => [k, canonical(value[k])]));
}

function ordered(items) {
  const keys = items.map(i => JSON.stringify(canonical(i)));
  assert.deepEqual(keys, [...keys].sort());
}

function example(mapImpact) {
  fixture({ [api]: customer[api], [form]: customer[form] }, root => {
    const expected = 'Aceitar cliente sem classificação';
    const map = mapImpact(root, request([], {
      scope: { files: [], directories: ['.'] },
      writes: [api, 'api.test.mjs', form, 'form.test.mjs'],
      tests: [{ component: form, path: 'form.test.mjs', expected }],
      coverage: [{ component: form, slice: 'formulario' }]
    }));
    assert.deepEqual(map.impacts.map(i => [i.component, i.ref.startLine, i.distance]), [[form, 1, 1]]);
    assert.equal(map.impacts[0].test.expected, expected);
    assert.equal(map.impacts[0].test.ref, undefined);
    assert.deepEqual(map.suggestions, []);
  });
}

function cadastro(mapImpact) {
  const contract = { id: 'Cliente', provider: api, consumers: [] };
  const path = 'contratos/cliente.json';
  const files = {
    ...customer, [path]: JSON.stringify(contract),
    'form.test.mjs': '// Aceitar cliente sem classificação\n',
    'export.test.mjs': '// Preservar cadastro antigo\n'
  };
  fixture(files, root => {
    const tests = [
      { component: form, path: 'form.test.mjs', expected: 'Aceitar cliente sem classificação' },
      { component: 'export.mjs', path: 'export.test.mjs', expected: 'Preservar cadastro antigo' }
    ].map(t => ({ ...t, ref: reference(root, t.path, 'test') }));
    const input = request(Object.keys(files).reverse(), {
      seeds: [{ contract: 'Cliente' }],
      contracts: [{ ...contract, ref: reference(root, path, 'contract') }], tests
    });
    const original = structuredClone(input);
    const map = mapImpact(root, input);
    assert.deepEqual(input, original);
    assert.deepEqual(mapImpact(root, original), map);
    assert.equal(map.project, projectId(root));
    assert.deepEqual(map.files.map(f => f.path), Object.keys(files).sort());
    for (const file of map.files) {
      assert.equal(file.sha256, createHash('sha256').update(files[file.path]).digest('hex'));
      assert.equal(file.identity, readSourceFile(root, file.path, [file.path]).identity);
      assert.equal(Object.hasOwn(file, 'text'), false);
    }
    assert.deepEqual(map.impacts.map(i => [i.component, i.distance, i.relation, i.via]), [
      [form, 1, 'import', api], ['export.mjs', 2, 'reexport', form]
    ]);
    for (const [index, impact] of map.impacts.entries()) {
      assert.equal(impact.certainty, 'confirmed');
      assert.ok(['adapt', 'verify', 'read', 'investigate'].includes(impact.change));
      nonempty(impact.risk);
      assert.equal(impact.test.path, tests[index].path);
      assert.equal(impact.test.expected, tests[index].expected);
      assert.deepEqual(impact.test.ref, tests[index].ref);
      assert.equal(impact.ref.path, impact.component);
      assert.equal(impact.ref.startLine, 1);
      verifyReference(readSourceFile(root, impact.component, input.scope.files), impact.ref);
      assert.ok(map.edges.some(e => e.consumer === impact.component && e.provider === impact.via &&
        e.relation === impact.relation && e.ref.sha256 === impact.ref.sha256));
    }
    gapAt(map, 'plugin.mjs', 1);
    assert.deepEqual(map.suggestions, []);
    assert.deepEqual(map.firstWave, []);
    assert.equal(fs.existsSync(join(root, '.factory')), false);

    const external = { ...contract, consumers: ['erp'] };
    write(root, path, JSON.stringify(external));
    const ref = reference(root, path, 'contract');
    const revised = mapImpact(root, { ...input, contracts: [{ ...external, ref }] });
    const service = revised.impacts.find(i => i.component === 'erp');
    assert.ok(service);
    assert.deepEqual([service.relation, service.via, service.distance, service.certainty],
      ['contract', api, 1, 'confirmed']);
    assert.deepEqual(service.ref, ref);
    assert.ok(revised.edges.some(e => e.consumer === 'erp' && e.provider === api && e.relation === 'contract'));
    unproven(() => mapImpact(root, {
      ...input, contracts: [{ ...external, consumers: ['outro'], ref }]
    }), 'outro');
    write(root, path, JSON.stringify(contract));
    unproven(() => mapImpact(root, { ...input, contracts: [{ ...external, ref }] }), 'erp', true);
  });
}

// A divergência pode invalidar a entrada ou deixar uma lacuna explícita.
function unproven(run, component, stale = false) {
  let result;
  try {
    result = run();
  } catch (error) {
    assert.match(error.message, stale ? /^(REFERENCE_STALE|IMPACT_STALE)$/ :
      /^(IMPACT_INVALID|REFERENCE_INVALID|REFERENCE_STALE)$/);
    return;
  }
  assert.equal(result.partial, true);
  assert.ok(result.gaps.length);
  assert.ok(!result.impacts.some(i => i.component === component && i.certainty === 'confirmed'));
  assert.ok(!result.edges.some(e => e.consumer === component));
}

function esm(mapImpact) {
  const files = {
    [api]: customer[api] + 'globalThis.__v013MapaExecutado = true;\n',
    'a.mjs': "// cabeçalho\r\nimport {\r\n Cliente as Local\r\n} from './api.mjs';\r\nexport { Local };",
    'b.js': "import './api.mjs';",
    'c.mjs': "export { Local } from './a.mjs';\nimport './b.js';",
    'd.mjs': "import './c.mjs';\nimport './e.mjs';",
    'e.mjs': "import './d.mjs';",
    'texto.mjs': [
      "// import './api.mjs';", "/* export { Cliente } from './api.mjs'; */",
      "const frase = \"import './api.mjs';\";",
      "const modelo = \x60exemplo\nimport './api.mjs';\x60;",
      "const padrao = /import '.\\/api.mjs';/;"
    ].join('\n')
  };
  fixture(files, root => {
    const input = request(Object.keys(files), { esm: ['b.js'], seeds: [{ symbol: 'Cliente' }] });
    try {
      const map = mapImpact(root, input);
      assert.equal(globalThis.__v013MapaExecutado, undefined);
      assert.equal(map.partial, false);
      assert.deepEqual(map.gaps, []);
      assert.deepEqual(map.impacts.map(i => [i.component, i.distance, i.certainty]), [
        ['a.mjs', 1, 'confirmed'], ['b.js', 1, 'confirmed'], ['c.mjs', 2, 'confirmed'],
        ['d.mjs', 3, 'confirmed'], ['e.mjs', 4, 'confirmed']
      ]);
      assert.deepEqual(map.edges.map(e => [e.consumer, e.provider, e.relation, e.ref.startLine])
        .sort(), [
        ['a.mjs', api, 'import', 2], ['b.js', api, 'side-effect', 1],
        ['c.mjs', 'a.mjs', 'reexport', 1], ['c.mjs', 'b.js', 'side-effect', 2],
        ['d.mjs', 'c.mjs', 'side-effect', 1], ['d.mjs', 'e.mjs', 'side-effect', 2],
        ['e.mjs', 'd.mjs', 'side-effect', 1]
      ].sort());
      ordered(map.edges);
      const imported = map.edges.find(e => e.consumer === 'a.mjs');
      assert.ok(imported.symbol);
      const alias = JSON.stringify(imported);
      assert.match(alias, /Cliente/);
      assert.match(alias, /Local/);
      assert.equal(map.impacts[2].via, 'a.mjs');
      assert.deepEqual(map.cycles.map(group => [...group].sort()), [['d.mjs', 'e.mjs']]);
      for (const impact of map.impacts) nonempty(impact.test.expected);
      assert.deepEqual(mapImpact(root, { ...input, scope: {
        files: [...input.scope.files].reverse(), directories: []
      } }), map);
      const undeclared = mapImpact(root, { ...input, esm: [] });
      assert.ok(!undeclared.edges.some(e => e.consumer === 'b.js'));
      assert.ok(undeclared.gaps.some(g => g.component === 'b.js'));
      write(root, 'outro.mjs', customer[api]);
      for (const symbol of ['Cliente', 'Inexistente']) {
        const uncertain = mapImpact(root, request([...Object.keys(files), 'outro.mjs'], {
          esm: ['b.js'], seeds: [{ symbol }]
        }));
        assert.equal(uncertain.partial, true);
        assert.ok(uncertain.gaps.length);
        assert.ok(!uncertain.impacts.some(i => i.certainty === 'confirmed'));
      }
      assert.equal(globalThis.__v013MapaExecutado, undefined);
    } finally {
      delete globalThis.__v013MapaExecutado;
    }
  });
}

// Observar a abertura física das fontes na mesma guarda. Restaurar antes da próxima chamada.
function observeReads(root, run) {
  const original = fs.openSync;
  const reads = new Map();
  try {
    fs.openSync = function (path, ...args) {
      if (typeof path === 'string') {
        const file = resolve(path);
        reads.set(file, (reads.get(file) ?? 0) + 1);
      }
      return original.call(this, path, ...args);
    };
    const map = run();
    for (const { path } of map.files) assert.equal(reads.get(join(root, path)), 1, path);
    for (const path of ['outra.mjs', 'pasta/sub/privado.mjs', 'pasta/oculto.txt']) {
      assert.equal(reads.has(join(root, path)), false, path);
    }
    return map;
  } finally {
    fs.openSync = original;
  }
}

function boundaries(mapImpact) {
  const link = { consumer: 'legado.py', provider: api };
  const files = {
    [api]: customer[api],
    'legado.py': 'print("cliente")\n',
    'manual.json': '\n' + JSON.stringify(link),
    'dinamico.mjs': "\nconst abrir = nome => import(nome);",
    'pacote.mjs': "import '@app/api';",
    'antigo.mjs': "const api = require('./api.mjs');",
    'sem.mjs': "import './api';",
    'fora.mjs': "import './outra.mjs';",
    'pasta/local.mjs': "import '../api.mjs';"
  };
  fixture(files, root => {
    write(root, 'outra.mjs', Buffer.from([0xff]));
    write(root, 'pasta/sub/privado.mjs', "import '../../api.mjs';");
    write(root, 'pasta/oculto.txt', Buffer.from([0xff]));
    const scope = { files: Object.keys(files).filter(p => !p.includes('/')), directories: ['pasta'] };
    const input = request([], { scope, manual: [link] });
    const map = observeReads(root, () => mapImpact(root, input));
    assert.deepEqual(map.files.map(f => f.path), Object.keys(files).sort());
    for (const path of ['pacote.mjs', 'antigo.mjs', 'sem.mjs', 'fora.mjs']) gapAt(map, path, 1);
    gapAt(map, 'dinamico.mjs', 2);
    ordered(map.gaps);
    assert.ok(map.gaps.some(g => g.component === link.consumer && g.action && g.reason));
    assert.deepEqual(map.impacts.filter(i => i.certainty === 'confirmed').map(i => i.component),
      ['pasta/local.mjs']);
    assert.ok(!map.edges.some(e => e.relation === 'manual' || e.provider === 'outra.mjs'));
    const ref = reference(root, 'manual.json', 'contract', 2);
    const verified = mapImpact(root, { ...input, manual: [{ ...link, ref }] });
    const legacy = verified.impacts.find(i => i.component === link.consumer);
    assert.ok(legacy);
    assert.deepEqual([legacy.relation, legacy.certainty, legacy.via, legacy.ref],
      ['manual', 'confirmed', api, ref]);
    unproven(() => mapImpact(root, {
      ...input, manual: [{ ...link, consumer: 'sem.mjs', ref }]
    }), 'sem.mjs');
    for (const patch of [{ version: 2 }, { seeds: [] }, { extra: true }, { writes: null }]) {
      assert.throws(() => mapImpact(root, { ...input, ...patch }), { message: 'IMPACT_INVALID' });
    }
  });
}

test('Mapa rastreia consumidores ESM e contratos, separa lacunas e não executa o alvo', async () => {
  assert.ok(fs.existsSync(moduleUrl), 'core/impact.mjs');
  const { mapImpact } = await import(moduleUrl);
  assert.equal(typeof mapImpact, 'function');
  example(mapImpact);
  cadastro(mapImpact);
  esm(mapImpact);
  boundaries(mapImpact);
});

function proposal() {
  const components = [api, form, colors];
  const tests = components.map(component => ({
    component, path: component.replace('.mjs', '.test.mjs'),
    expected: component === colors ? 'Usar azul por padrão' : 'Aceitar cliente sem classificação'
  }));
  const changes = components.map((component, index) => ({
    id: ['A', 'B', 'C'][index], component, criteria: [index + 1],
    sources: [component], tests: [tests[index].path], reads: ['regra.md'],
    resources: ['r' + index], dependsOn: []
  }));
  changes[1].reads.push(api);
  return request([...components, 'regra.md'], {
    goal: 'Atualizar API e formulário e ajustar a cor padrão',
    seeds: [{ path: api }, { path: colors }], capacity: 2,
    writes: [...components, ...tests.map(t => t.path)], tests, changes
  });
}

function invalidGraph(run) {
  assert.throws(run, { message: 'SLICE_GRAPH_INVALID' });
}

function waves(mapImpact) {
  const files = {
    [api]: customer[api], [form]: customer[form], [colors]: customer[colors],
    'regra.md': 'Manter clientes antigos e o azul padrão.'
  };
  fixture(files, root => {
    const input = proposal();
    const copy = structuredClone(input);
    const map = mapImpact(root, input);
    assert.deepEqual(input, copy);
    assert.deepEqual(map.extensions, []);
    assert.deepEqual(map.suggestions.map(s => s.id), ['A', 'B', 'C']);
    for (const [index, s] of map.suggestions.entries()) {
      const intent = input.changes[index];
      assert.equal(Object.hasOwn(s, 'component'), false);
      for (const key of ['criteria', 'sources', 'tests', 'resources']) assert.deepEqual(s[key], intent[key]);
      for (const path of intent.reads) assert.ok(s.reads.includes(path));
      assert.deepEqual(s.dependsOn, index === 1 ? ['A'] : []);
    }
    const rows = initialRows(map.suggestions);
    assert.deepEqual(map.firstWave, ['A', 'C']);
    assert.deepEqual(map.firstWave, selectWave(map.suggestions, rows, 2).ids);
    const single = proposal();
    delete single.capacity;
    assert.deepEqual(mapImpact(root, single).firstWave, ['A']);
    const shared = proposal();
    shared.changes[2].resources = [...shared.changes[0].resources];
    const serial = mapImpact(root, shared);
    assert.deepEqual(serial.firstWave, ['A']);
    assert.deepEqual(serial.suggestions[2].dependsOn, []);

    const independent = proposal();
    independent.changes[1].reads = ['regra.md'];
    independent.seeds.push({ path: form });
    assert.deepEqual(mapImpact(root, independent).firstWave, ['A', 'B']);

    const cyclic = proposal();
    cyclic.changes[0].dependsOn = ['B'];
    cyclic.changes[1].dependsOn = ['A'];
    invalidGraph(() => mapImpact(root, cyclic));
    const duplicateTest = proposal();
    duplicateTest.changes[1].tests.push('api.test.mjs');
    invalidGraph(() => mapImpact(root, duplicateTest));

    const sameSource = proposal();
    sameSource.changes[1].reads = ['regra.md'];
    sameSource.changes[1].sources.push(api);
    let merged;
    try {
      merged = mapImpact(root, sameSource);
      assert.ok(merged);
    } catch (error) {
      assert.equal(error.message, 'SLICE_GRAPH_INVALID');
    }
    if (merged !== undefined) {
      const owners = merged.suggestions.filter(s => s.sources.includes(api));
      assert.ok(owners.length === 1 || (owners.length === 2 &&
        owners.some(s => s.dependsOn.includes(owners.find(o => o !== s).id))));
      assert.ok(owners.filter(s => merged.firstWave.includes(s.id)).length <= 1);
      assert.deepEqual(merged.suggestions.flatMap(s => s.criteria).sort(), [1, 2, 3]);
      assert.deepEqual(merged.suggestions.flatMap(s => s.tests).sort(), input.tests.map(t => t.path).sort());
    }
    assert.deepEqual(fs.readdirSync(root).sort(), Object.keys(files).sort());
    for (const [path, text] of Object.entries(files)) assert.equal(fs.readFileSync(join(root, path), 'utf8'), text);
  });
}

function permissions(mapImpact) {
  fixture({ ...customer, 'regra.md': 'Preservar cadastro antigo.' }, root => {
    const input = proposal();
    input.goal = 'Adicionar classificação preservando o formulário';
    input.scope.files.push('export.mjs', 'plugin.mjs');
    input.seeds.pop();
    input.changes.pop();
    input.tests.pop();
    input.writes = [api, 'api.test.mjs'];
    const restricted = mapImpact(root, input);
    assert.deepEqual(restricted.extensions.map(e => e.path).sort(), [form, 'form.test.mjs']);
    for (const extension of restricted.extensions) {
      assert.equal(extension.criterion, 2);
      nonempty(extension.reason);
      nonempty(extension.consequence);
    }
    for (const s of restricted.suggestions) {
      for (const path of [...s.sources, ...s.tests]) assert.ok(input.writes.includes(path));
    }
    assert.deepEqual(restricted.firstWave, ['A']);
    const readOnly = structuredClone(input);
    delete readOnly.writes;
    const denied = mapImpact(root, readOnly);
    assert.deepEqual(denied.suggestions.flatMap(s => [...s.sources, ...s.tests]), []);
    assert.deepEqual(denied.extensions.map(e => e.path).sort(),
      [api, form, 'api.test.mjs', 'form.test.mjs'].sort());

    input.writes.push(form, 'form.test.mjs', colors, 'sem-prova.test.mjs');
    const authorized = mapImpact(root, input);
    assert.deepEqual(authorized.extensions, []);
    assert.deepEqual(authorized.suggestions.flatMap(s => s.sources).sort(), [api, form]);
    assert.deepEqual(authorized.suggestions.flatMap(s => s.tests).sort(), ['api.test.mjs', 'form.test.mjs']);
    input.changes[1].tests.push('sem-prova.test.mjs');
    let result;
    try {
      result = mapImpact(root, input);
    } catch (error) {
      assert.match(error.message, /^(IMPACT_INVALID|SLICE_GRAPH_INVALID)$/);
      return;
    }
    assert.ok(!result.suggestions.some(s => s.tests.includes('sem-prova.test.mjs')));
  });
}

function limited(map) {
  assert.equal(map.partial, true);
  assert.ok(map.warnings.includes('IMPACT_LIMIT'));
  assert.ok(map.gaps.some(g => g.reason && g.action));
  assert.equal(Object.hasOwn(map, 'impact'), false);
  assert.ok(Buffer.byteLength(JSON.stringify(map)) <= 1048576);
  for (const value of Object.values(map)) {
    if (Array.isArray(value)) assert.ok(value.length <= 512);
  }
}

function complete(map, count) {
  assert.equal(map.partial, false);
  assert.ok(!map.warnings.includes('IMPACT_LIMIT'));
  assert.equal(map.files.length, count);
}

function limits(mapImpact) {
  // Enumerar novamente o mesmo recorte a cada chamada, sem reutilizar o resultado anterior.
  fixture({}, root => {
    const directories = Array.from({ length: 16 }, (_, n) => 'grupo' + n);
    const name = n => directories[n % directories.length] + '/m' + n + '.mjs';
    const input = request([], { seeds: [{ path: name(0) }], scope: { files: [], directories } });
    for (let n = 0; n < 511; n++) write(root, name(n), 'export const x = 1;\n');
    complete(mapImpact(root, input), 511);
    write(root, name(511), 'export const x = 2;\n');
    complete(mapImpact(root, input), 512);
    write(root, name(512), 'export const x = 3;\n');
    limited(mapImpact(root, input));
  });

  const mib = 1048576;
  const padded = bytes => '//' + 'a'.repeat(bytes - 3) + '\n';
  fixture({}, root => {
    for (const size of [mib - 1, mib, mib + 1]) {
      write(root, api, padded(size));
      const map = mapImpact(root, request([api]));
      if (size > mib) limited(map);
      else complete(map, 1);
    }
    const paths = Array.from({ length: 16 }, (_, i) => 'p' + i + '.mjs');
    const full = padded(mib);
    for (const path of paths) write(root, path, full);
    const input = request(paths, { seeds: [{ path: paths[0] }] });
    write(root, paths[0], padded(mib - 1));
    complete(mapImpact(root, input), 16);
    write(root, paths[0], full);
    complete(mapImpact(root, input), 16);
    write(root, 'z.mjs', '\n');
    limited(mapImpact(root, request([...paths, 'z.mjs'], { seeds: input.seeds })));
  });

  // Ultrapassar o teto de arestas com poucos módulos e sem repetir especificadores por origem.
  fixture({ [api]: customer[api] }, root => {
    const providers = Array.from({ length: 27 }, (_, n) => 'p' + n + '.mjs');
    for (const path of providers) write(root, path, "import './api.mjs';\n");
    const imports = providers.map(path => "import './" + path + "';").join('\n');
    for (let i = 0; i < 17; i++) write(root, 'c' + i + '.mjs', imports);
    for (const extra of [25, 26, 27]) {
      write(root, 'ultimo.mjs', imports.split('\n').slice(0, extra).join('\n'));
      const map = mapImpact(root, request([], { scope: { files: [], directories: ['.'] } }));
      const count = 27 + 17 * 27 + extra;
      if (count > 512) limited(map);
      else {
        complete(map, 46);
        assert.equal(map.edges.length, count);
        assert.equal(map.impacts.length, 45);
      }
    }
  });
}

test('Sugestões respeitam evidência, dependências, conflitos, teto de leitura e escopo', async () => {
  assert.ok(fs.existsSync(moduleUrl), 'core/impact.mjs');
  const { mapImpact } = await import(moduleUrl);
  assert.equal(typeof mapImpact, 'function');
  waves(mapImpact);
  permissions(mapImpact);
  limits(mapImpact);
});
