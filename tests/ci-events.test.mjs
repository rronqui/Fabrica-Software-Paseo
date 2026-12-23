import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const workflows = ['.github/workflows/ci.yml', 'release-bootstrap/templates/github/ci.yml'];

// Apenas os blocos de mapeamento usados nestes workflows. Respeitar o nível de cada chave.
function fields(lines = []) {
  const result = {};
  const indent = lines[0]?.search(/\S/);
  let current;
  for (const line of lines) {
    if (line.search(/\S/) !== indent) {
      current.push(line);
      continue;
    }
    const [, key, value] = line.trim().match(/^['"]?([\w-]+)['"]?\s*:\s*(.*)$/);
    current = result[key] = value ? [value] : [];
  }
  return result;
}

function steps(lines) {
  const groups = [];
  for (const line of lines) {
    if (/^\s*-\s+/.test(line)) groups.push([]);
    groups.at(-1).push(line.replace(/^(\s*)-(?=\s)/, '$1 '));
  }
  return groups.map(fields);
}

const workflow = path => fields(read(path).split(/\r?\n/)
  .map(line => line.replace(/(?:^|\s+)#.*$/, '').trimEnd()).filter(Boolean));
const compact = lines => lines?.join('').replace(/\s+/g, '');
const list = lines => lines?.join(',').replace(/[\[\]'"]/g, '').split(',')
  .map(item => item.trim().replace(/^-\s+/, '')).filter(Boolean).sort();

test('CI preserva o quality do rascunho ao marcar pronto', () => {
  // Sem evento de prontidão não há nova execução que cancele a do mesmo PR.
  // synchronize exige nova prova. O filtro de push impede o check dispensado de CAP-038.
  const actual = workflows.map(path => {
    const { push, pull_request, ...other } = fields(workflow(path).on);
    const { types, ...filters } = fields(pull_request);
    const { branches, ...extraPush } = fields(push);
    return { path, events: list(types), branches: list(branches), filters, extraPush, other };
  });
  const expected = workflows.map(path => ({
    path, events: ['edited', 'labeled', 'opened', 'reopened', 'synchronize', 'unlabeled'],
    branches: ['main'], filters: {}, extraPush: {}, other: {},
  }));
  const guide = read('release-bootstrap/SKILL.md').replace(/\s+/g, ' ');
  const ci = guide.split(/ - \*\*/).find(item => item.includes('templates/github/ci.yml')) ?? '';
  const adaptsMain = /\bmain\b/.test(ci) && /branch padrão/i.test(ci) && /\bpush(?:es)?\b/i.test(ci);
  assert.deepEqual({ workflows: actual, adaptsMain }, { workflows: expected, adaptsMain: true });
});

for (const path of workflows) {
  test(path + ' verifica rascunhos com a mesma matriz e permissões de leitura', () => {
    const { concurrency, permissions, jobs } = workflow(path);
    const { security, tests, quality } = fields(jobs);
    const check = fields(security);
    const suite = fields(tests);
    const gate = fields(quality);
    const eligible = "github.event_name=='pull_request'||(github.event_name=='push'&&github.ref_type=='branch'&&github.ref_name==github.event.repository.default_branch)";
    assert.equal(compact(check.if), '${{' + eligible + '}}');
    assert.equal(compact(suite.if), compact(check.if));
    assert.equal(compact(gate.if), '${{always()&&(' + eligible + ')}}');
    assert.equal(compact(fields(concurrency).group), 'ci-${{github.event_name}}-${{github.ref}}');
    assert.equal(compact(fields(concurrency)['cancel-in-progress']), 'true');
    assert.deepEqual(fields(permissions), { contents: ['read'] });
    assert.deepEqual(fields(check.permissions), { contents: ['read'], issues: ['read'] });
    for (const job of [suite, gate]) assert.deepEqual(fields(job.permissions ?? permissions), fields(permissions));
    assert.equal(compact(gate.name) ?? 'quality', 'quality');
    const strategy = fields(suite.strategy);
    assert.deepEqual(Object.keys(strategy).sort(), ['fail-fast', 'matrix']);
    assert.deepEqual(Object.keys(fields(strategy.matrix)), ['os']);
    assert.equal(compact(strategy['fail-fast']), 'false');
    assert.deepEqual(list(fields(strategy.matrix).os), ['ubuntu-latest', 'windows-latest']);
    assert.equal(compact(suite['runs-on']), '${{matrix.os}}');
    const linked = steps(check.steps).find(step => compact(step.run)?.endsWith('/check-linked-issue.mjs'));
    assert.equal(compact(linked?.if), "github.event_name=='pull_request'");
    for (const job of [security, tests, quality]) {
      assert.doesNotMatch(job.join('\n'), /pull_request\.draft|ready_for_review|continue-on-error:\s*(?!false\b)\S/);
    }
  });

  test(path + ' só aprova quality com sucesso explícito de security e tests', () => {
    const quality = fields(fields(workflow(path).jobs).quality);
    assert.deepEqual(list(quality.needs), ['security', 'tests']);
    const step = steps(quality.steps).find(item => fields(item.env).SECURITY_RESULT);
    assert.ok(step);
    assert.equal(step.if, undefined);
    const env = fields(step.env);
    assert.equal(compact(env.SECURITY_RESULT), '${{needs.security.result}}');
    assert.equal(compact(env.TESTS_RESULT), '${{needs.tests.result}}');
    assert.deepEqual(step.run.map(line => line.trim().replace(/\s+/g, ' ')), [
      '|', 'set -e', 'test "$SECURITY_RESULT" = success', 'test "$TESTS_RESULT" = success',
    ]);
  });
}
