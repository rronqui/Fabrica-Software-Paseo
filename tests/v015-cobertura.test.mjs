import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const req = createRequire(new URL('../plugins/fabrica-config/package.json', import.meta.url));
const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const risks = ['low', 'high'];
const assignments = ['draft', 'requirements', 'architecture', 'RED', 'GREEN',
  'review-technical', 'review-requirements', 'validate'];
const limits = ['allowedData', 'allowedTargets', 'allowedProviders', 'capacity', 'limit',
  'minQualityClass', 'maxQualityClass', 'maxCost'];
const criteria = ['target', 'adapter', 'authority', 'provider', 'service', 'model', 'effort', 'mode', 'qualityClass'];
const group = (prefix, keys) => keys.map(k => prefix + '.' + k);

// Matriz do cadastro. Os campos de um seletor filtram identidades já concedidas.
// O adaptador da identidade é fixo, inclusive quando usado como critério.
const matrix = {
  protocol: ['version', 'targets.adapter'],
  derived: ['projects', 'projects.prefer'],
  authorized: ['targets.id', 'targets.authority', 'targets.provider', 'targets.service',
    'targets.model', 'targets.effort', 'targets.mode', 'targets.qualityClass', 'targets.allowedData',
    ...group('targets.cost', ['amount', 'currency', 'unit'])],
  // validateRegistry admite este mapa legado. validateConfig só permite a versão por risco.
  legacy: ['preferByAssignment'],
  editable: ['aliases', 'autonomy', 'optimization.mode', 'sizing.tiers', 'prefer',
    ...group('parallelism', ['workspace', 'mode', 'default', 'increaseAfter', 'decreaseFactor']),
    ...group('restrictions', limits), ...risks.flatMap(risk => {
      const profile = 'profiles.' + risk;
      return [profile + '.strategy', profile + '.defaultTarget', ...group(profile + '.restrictions', limits),
        ...group(profile + '.preferByAssignment', assignments), ...group(profile + '.fixedByAssignment', assignments)];
    })],
};

// Instrumentar somente em memória o ponto único de validação dos objetos.
// Registrar as chaves exigidas e opcionais, inclusive as ausentes do exemplo.
async function load(inspect) {
  const { outputFiles } = await req('esbuild').build({
    stdin: { resolveDir: root, contents: [
      "export { validateConfig } from './core/factory-config.mjs'",
      "export { validatePatch } from './core/project-config.mjs'",
      "export { fields } from './plugins/fabrica-config/client/fields.tsx'",
      "export { selectors, activities } from './plugins/fabrica-config/client/model.ts'",
    ].join('\n') },
    bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic',
    define: { 'import.meta.url': JSON.stringify(import.meta.url) },
    external: ['react', 'react-native', '@getpaseo/plugin/client/ui'],
    plugins: [{ name: 'campos-aceitos', setup(build) {
      build.onLoad({ filter: /routing-schema\.mjs$/ }, ({ path }) => {
        const source = readFileSync(path, 'utf8');
        const signature = /export function fields\([^)]*\)\s*\{/;
        assert.match(source, signature, 'Rever a coleta dos campos do esquema');
        return { contents: source.replace(signature, '$&\n inspect(value, required, optional);') };
      });
      build.onLoad({ filter: /project-config\.mjs$/ }, ({ path }) =>
        ({ contents: readFileSync(path, 'utf8') + '\nexport { validatePatch };' }));
    } }],
  });
  const mod = { exports: {} };
  const require = key => ['react-native', '@getpaseo/plugin/client/ui'].includes(key) ? {} : req(key);
  Function('module', 'require', 'inspect', outputFiles[0].text)(mod, require, inspect);
  return mod.exports;
}

test('C25 · cada campo aceito tem classificação e cada ajuste local tem controle no editor', async () => {
  const names = new WeakMap();
  const rules = new Map();
  function index(value, prefix) {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) return value.forEach(v => index(v, prefix));
    names.set(value, prefix);
    for (const [key, item] of Object.entries(value)) {
      index(item, prefix === 'projects' && key === root ? prefix : prefix ? prefix + '.' + key : key);
    }
  }
  const api = await load((value, required, optional) => {
    // O registro é o resto da desestruturação da configuração, com identidade própria.
    const name = names.get(value) ?? (required.targets ? 'registry' : undefined);
    if (name === undefined) return;
    const seen = rules.get(name) ?? new Set();
    for (const key of Object.keys({ ...required, ...optional })) seen.add(key);
    rules.set(name, seen);
  });
  function verify(name, keys) {
    assert.deepEqual(rules.get(name), new Set(keys), 'Atualizar a matriz de campos em ' + name);
  }
  const prefer = { target: 'alto' };
  const restrictions = { capacity: 8, allowedTargets: ['alto'] };
  const target = { id: 'alto', adapter: 'paseo', authority: 'lab', provider: 'teste', service: 'local',
    model: 'modelo', effort: 'high', mode: 'auto', qualityClass: 3, allowedData: ['synthetic'],
    cost: { amount: 0, currency: 'USD', unit: 'request' } };
  const editable = new Set();
  const tops = new Set();
  const forms = [];
  for (const strategy of ['balanced', 'fixed']) {
    const profile = { strategy, restrictions,
      ...(strategy === 'fixed' ? { defaultTarget: target.id, fixedByAssignment: { RED: target.id } } :
        { preferByAssignment: { RED: target.id } }) };
    const base = { version: 1, targets: [target], aliases: { rapido: target.id }, prefer, projects: { [root]: { prefer: { ...prefer } } },
      restrictions: { capacity: 8 }, profiles: { low: profile, high: structuredClone(profile) }, autonomy: 'manual',
      sizing: { tiers: [{ upTo: 15, limit: 40 }] },
      parallelism: { default: 3, mode: strategy === 'fixed' ? 'static' : 'adaptive', workspace: 'shared' },
      optimization: { mode: strategy === 'fixed' ? 'off' : 'observe' } };
    index(base, '');
    api.validateConfig(new Proxy(base, { get(object, key) { tops.add(key); return object[key]; } }));
    const { version, targets, projects, ...patch } = base;
    forms.push(patch);
    for (const risk of risks) for (const page of [1, 2, 3, 4]) {
      const form = { saved: { base }, draft: {}, advanced: true };
      for (const key of api.fields(form, page, risk)) editable.add(key);
    }
  }
  const registry = [...new Set([...matrix.protocol, ...matrix.derived, ...matrix.authorized, ...matrix.legacy]
    .map(path => path.split('.')[0]))];
  registry.push('prefer', 'restrictions', 'aliases');
  const local = ['profiles', 'autonomy', 'sizing', 'parallelism', 'optimization'];
  const execution = ['default', 'mode', 'workspace', 'increaseAfter', 'decreaseFactor'];
  const profile = ['strategy', 'defaultTarget', 'restrictions', 'fixedByAssignment', 'preferByAssignment'];
  verify('registry', registry);
  assert.deepEqual(tops, new Set([...local, ...registry.filter(k => !matrix.legacy.includes(k))]));
  verify('projects', matrix.derived.slice(1).map(path => path.split('.')[1]));
  verify('projects.prefer', criteria);
  const targetKeys = [...matrix.authorized, ...matrix.protocol].filter(key => key.startsWith('targets.'));
  verify('targets', targetKeys.map(path => path.split('.')[1]));
  verify('targets.cost', targetKeys.filter(key => key.startsWith('targets.cost.')).map(path => path.split('.')[2]));
  verify('sizing.tiers', ['upTo', 'limit']);
  function common() {
    verify('prefer', criteria);
    verify('restrictions', limits);
    verify('profiles', risks);
    verify('parallelism', execution);
    verify('optimization', ['mode']);
    verify('sizing', ['tiers']);
    for (const risk of risks) {
      verify('profiles.' + risk, profile);
      verify('profiles.' + risk + '.restrictions', limits);
    }
  }
  common();
  rules.clear();
  for (const patch of forms) {
    names.set(patch, 'patch');
    for (const [key, value] of Object.entries(patch)) index(value, key);
    api.validatePatch(patch);
  }
  verify('patch', [...local, 'prefer', 'restrictions', 'aliases', 'localTargets']);
  common();
  for (const risk of risks) for (const mode of ['fixedByAssignment', 'preferByAssignment'])
    verify('profiles.' + risk + '.' + mode, assignments);
  assert.deepEqual(new Set(Object.keys(api.activities)), new Set(assignments));
  assert.deepEqual(new Set(Object.keys(api.selectors)), new Set(criteria));
  assert.deepEqual(editable, new Set(matrix.editable));
});
