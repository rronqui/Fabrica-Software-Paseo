import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { fixture } from './routing-snapshot.test.mjs';

const limit = 1_048_576;
const invalid = 'Plano inválido.';
const invalidAdapter = 'INVALID_ADAPTER';
const invalidRouting = 'ROUTING_PLAN_INVALID';

function members(plan) {
  return JSON.stringify(plan).slice(1, -1);
}

// Put the two halves of a token on either side of a 64 KiB read boundary.
function acrossBoundary(prefix, first, last) {
  const head = Buffer.from(prefix);
  const left = Buffer.from(first);
  return Buffer.concat([
    head, Buffer.alloc(limit - head.length - left.length, 0x20), left, Buffer.from(last),
  ]);
}

function noOpening(f, result, diagnostic, { targetError, fullScan, privateCapture } = {}) {
  const { trace } = result;
  assert.equal(trace.targetError, targetError ?? null);
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.equal(trace.policy, 0);
  assert.equal(trace.runs, 0);
  assert.equal(trace.externalAttempts, 0);
  assert.equal(existsSync(f.runs), false);
  assert.deepEqual(readdirSync(f.target), ['source.mjs']);
  assert.deepEqual(readdirSync(f.temp), []);
  assert.equal(trace.sourceOpen, false);
  assert.equal(trace.openCaptureHandles, 0);
  assert.equal(trace.opens, 1);
  assert.equal(trace.outOfOrderReads, 0);
  assert.ok(trace.largestRequest > 0 && trace.largestRequest < limit);
  assert.equal(trace.wholeSource, 0);
  assert.equal(trace.wholeCapture, 0);
  if (fullScan !== undefined) {
    assert.equal(trace.bytes, fullScan);
    assert.ok(trace.sourceStats >= 2);
  }
  if (privateCapture) {
    assert.ok(trace.temporary.length > 0);
    for (const file of trace.temporary) {
      assert.equal(file.exclusive, true);
      if (process.platform !== 'win32') assert.equal(file.privateMode, true);
    }
  } else {
    assert.equal(trace.tempDirectories, 0);
    assert.deepEqual(trace.temporary, []);
  }
  assert.equal(result.stderr, diagnostic + '\n');
}

for (const [name, fields, options] of [
  ['duplicata em routing', '"routing":{"strategy":"balanced","strategy":"balanced"}'],
  ['estrutura opt-in incompatível', '"routing":{},"options":[]'],
  ['escopo conflitante', '"routing":{}', { conflictingScope: true }],
  ['profundidade 33', '"routing":{"prefer":' + '['.repeat(31) + '0' + ']'.repeat(31) + '}'],
  ['ID CON', '"routing":{}', { id: 'CON' }],
  ['alvo irresolvível', '"routing":{}', { targetError: 'EACCES' }],
]) {
  for (const adapterFirst of [true, false]) {
    test('AC05.5 · adapter inválido e ' + name + (adapterFirst ? ' (adapter primeiro)' : ' (adapter último)'), t => {
      const f = fixture(t);
      const { routing, ...plan } = f.plan;
      if (options?.id) plan.runId = options.id;
      if (options?.conflictingScope) {
        plan.sources = ['ausente', 'ausente/filho.mjs'];
      }
      const extra = adapterFirst ? ['"adapter":null', fields] : [fields, '"adapter":null'];
      // Falhar antes de consultar o alvo no percurso em memória.
      noOpening(f, f.begin('{' + [members(plan), ...extra].join(',') + '}', options), invalidAdapter);
    });
  }
  if (!options?.targetError) {
    test('AC05.5 · adaptador válido preserva a recusa por ' + name, t => {
      const f = fixture(t);
      const { routing, ...plan } = f.plan;
      if (options?.id) plan.runId = options.id;
      if (options?.conflictingScope) plan.sources = ['ausente', 'ausente/filho.mjs'];
      const input = '{' + members({ ...plan, adapter: 'paseo' }) + ',' + fields + '}';
      noOpening(f, f.begin(input, options), invalidRouting);
    });
  }
}

for (const [label, adapter, expected] of [
  ['último inválido', String.raw`"adapter":"paseo","ada\u0070ter":null`, invalidAdapter],
  ['último válido', String.raw`"adapter":null,"ada\u0070ter":"p\u0061seo"`, invalidRouting],
  ['somente adaptador inválido', '"adapter":null', invalidAdapter],
  ['adaptador válido e duplicata em routing', '"adapter":"paseo"', invalidRouting],
]) {
  test('AC05.5 · ' + label, t => {
    const f = fixture(t);
    const { routing, ...plan } = f.plan;
    const route = label === 'adaptador válido e duplicata em routing'
      ? '{"strategy":"balanced","strategy":"balanced"}'
      : '{}';
    noOpening(f, f.begin('{' + members(plan) + ',' + adapter + ',"routing":' + route + '}'), expected);
  });
}

for (const targetError of [undefined, 'EACCES', 'ELOOP']) {
  const route = targetError ?? 'captura privada';
  for (const [label, value, expected] of [
    ['adaptador tardio inválido', 'null', invalidAdapter],
    ['adaptador tardio válido', String.raw`"p\u0061seo"`, invalidRouting],
  ]) {
    test('AC05.5 · opt-in grande sob ' + route + ' com ' + label, t => {
      const f = fixture(t);
      const { routing, ...plan } = f.plan;
      const prefix = '{' + members(plan) + ',';
      const input = acrossBoundary(prefix, '"ada\\u00', '70ter":' + value + ',"\\u0072outing":{}}');
      noOpening(f, f.begin(input, { targetError }), expected, {
        targetError, fullScan: input.length, privateCapture: !targetError,
      });
    });
  }
}

const badSyntax = [
  ['vírgula final', ',', '}'],
  ['membro sem valor', ',"note":', '}'],
  ['escape inválido', ',"note":"\\u00', 'x0"}'],
  ['delimitadores incorretos', ',"note":[0', '}}'],
  ['lixo após a raiz', '}', 'x'],
  ['UTF-8 inválido', Buffer.concat([Buffer.from(',"note":"'), Buffer.from([0xc3])]), '("}'],
];

for (const [label, first, last] of badSyntax) {
  for (const route of ['memória', 'captura privada', 'EACCES']) {
    test('AC05.5 · ' + label + ' com opt-in e adaptador aparente sob ' + route, t => {
      const f = fixture(t);
      const prefix = '{' + members({ ...f.plan, adapter: null });
      const input = route === 'memória'
        ? Buffer.concat([Buffer.from(prefix), Buffer.from(first), Buffer.from(last)])
        : acrossBoundary(prefix, first, last);
      const targetError = route === 'EACCES' ? route : undefined;
      noOpening(f, f.begin(input, { targetError }), invalid, {
        targetError, fullScan: input.length, privateCapture: route === 'captura privada',
      });
    });
  }
}

for (const [label, first, last] of [
  ['virgula-final', '{"adapter":null,', '}'],
  ['valor-ausente', '{"adapter":', '}'],
]) {
  test('AC05.5 · legado sem routing e isolamento inconclusivo · ' + label, t => {
    const f = fixture(t);
    const input = acrossBoundary('', first, last);
    const targetError = 'EACCES';
    noOpening(f, f.begin(input, { targetError }), invalid, { targetError, fullScan: input.length });
  });
}

test('AC05.5 · texto e membros aninhados não escolhem adaptador nem rota', t => {
  const f = fixture(t);
  const legacy = { ...f.legacy, note: { adapter: null, routing: {} } };
  function input(adapter = '') {
    const prefix = '{' + members(legacy) + adapter + ',"description":';
    const left = Buffer.concat([Buffer.from('"texto com \\"adapter\\":null, \\"routing\\":{} e '), Buffer.from([0xc3])]);
    return acrossBoundary(prefix, left, Buffer.from([0xa1, 0x22, 0x7d]));
  }
  const targetError = 'EACCES';
  for (const [bytes, expected] of [[input(), invalid], [input(',"adapter":null'), invalidAdapter]]) {
    noOpening(f, f.begin(bytes, { targetError }), expected, { targetError, fullScan: bytes.length });
  }
  const result = f.begin(input());
  assert.equal(result.status, 0);
  assert.equal(result.stderr, '');
  assert.equal(JSON.parse(result.stdout).status, 'READY');
  assert.equal(f.checkpoint().schemaVersion, 1);
  assert.equal(result.trace.policy, 0);
  assert.equal(result.trace.externalAttempts, 0);
  assert.deepEqual(readdirSync(f.temp), []);
});

for (const fault of ['read', 'metadata', 'write']) {
  test('AC05.5 · falha de captura privada prevalece sobre adapter nulo · ' + fault, t => {
    const f = fixture(t);
    const prefix = '{' + members({ ...f.plan, adapter: null });
    const input = acrossBoundary(prefix, '', ' '.repeat(131_072) + '}');
    const result = f.begin(input, { fault });
    assert.equal(result.trace.injected, true);
    noOpening(f, result, invalid, { privateCapture: true });
  });
}
