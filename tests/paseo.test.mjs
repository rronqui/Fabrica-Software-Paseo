import assert from 'node:assert/strict';
import test from 'node:test';
import { parseResult } from '../adapters/paseo.mjs';

const assignment = {
  assignmentId: 'T008-REV',
  revision: 'd2de27c431385cb7c0849fd7ca7716b56010dead',
};
const result = {
  assignment: assignment.assignmentId,
  revision: assignment.revision,
  status: 'BLOCKED',
  evidence: 'A revisão encontrou um teste falhando.',
};
const json = JSON.stringify(result);

test('preserves the flat result and optional fields in plain JSON', () => {
  const report = {
    ...result,
    artifacts: ['tests/paseo.test.mjs'],
    findings: [{ severity: 'P1', evidence: 'Falha de validação.' }],
  };
  assert.deepEqual(parseResult(JSON.stringify(report, null, 2), assignment), report);
});

test('accepts a result with the standalone delimiter observed in CLI logs', () => {
  assert.deepEqual(parseResult(`\n\n---\n\n${json}\n`, assignment), result);
});

test('rejects results bound to a different assignment or revision', () => {
  assert.throws(() => parseResult(JSON.stringify({ ...result, assignment: 'T008-DEV' }), assignment));
  assert.throws(() => parseResult(JSON.stringify({ ...result, revision: 'revisao-anterior' }), assignment));
});

test('rejects missing or blank evidence', () => {
  assert.throws(() => parseResult(JSON.stringify({ ...result, evidence: undefined }), assignment));
  assert.throws(() => parseResult(JSON.stringify({ ...result, evidence: ' \n ' }), assignment));
});

test('rejects prose, malformed JSON, and messages with multiple results', () => {
  const invalidMessages = [
    'Execução concluída.',
    `Execução concluída.\n---\n${json}`,
    `${json}\nExecução concluída.`,
    json.slice(0, -1),
    `${json}\n---\n${JSON.stringify({ ...result, status: 'PASS' })}`,
  ];
  for (const message of invalidMessages) {
    assert.throws(() => parseResult(message, assignment), `Accepted message: ${message}`);
  }
});
