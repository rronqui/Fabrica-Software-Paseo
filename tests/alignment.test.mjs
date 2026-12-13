import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { align } from '../core/alignment.mjs';

const request = {
  goal: 'Ordenar as opções por nome',
  criteria: ['A lista exibe A antes de Z'],
  risk: 'low',
  delivery: 'local',
};

test('a complete request closes locally in an empty directory without side effects', () => {
  const initialDirectory = process.cwd();
  const root = mkdtempSync(join(tmpdir(), 'factory-alignment-'));
  try {
    process.chdir(root);
    assert.deepEqual(align(request), {
      ...request,
      route: 'short',
      questions: [],
      decisions: [],
      status: 'READY',
    });
    assert.deepEqual(readdirSync(root), []);
  } finally {
    process.chdir(initialDirectory);
    rmSync(root, { recursive: true, force: true });
  }
});

test('route follows risk independently of the requested delivery mode', () => {
  const highRisk = align({ ...request, risk: 'high' });
  assert.deepEqual([highRisk.route, highRisk.delivery, highRisk.status], ['full', 'local', 'READY']);
  const git = align({ ...request, delivery: 'git' });
  assert.deepEqual([git.route, git.delivery, git.status], ['short', 'git', 'READY']);
});

test('material questions stay open across rounds and resolved decisions are reused', () => {
  const ordering = 'Como ordenar nomes com acentos?';
  const casing = 'Como desempatar maiúsculas e minúsculas?';
  const first = align({ ...request, questions: [ordering, casing] });
  assert.equal(first.status, 'BLOCKED');
  assert.deepEqual(first.questions, [ordering, casing]);

  const locale = { question: ordering, answer: 'Usar pt-BR' };
  const second = align({ ...request, decisions: [locale] }, first);
  assert.equal(second.status, 'BLOCKED');
  assert.deepEqual(second.questions, [casing]);
  assert.deepEqual(second.decisions, [locale]);

  const tiebreak = { question: casing, answer: 'Preservar a ordem original' };
  const ready = align({ ...request, decisions: [tiebreak] }, second);
  assert.equal(ready.status, 'READY');
  assert.deepEqual(ready.questions, []);
  assert.deepEqual(ready.decisions, [locale, tiebreak]);
  const resumed = align({ ...request, questions: [ordering, casing] }, JSON.parse(JSON.stringify(ready)));
  assert.deepEqual(resumed, ready);
});

test('shared boundaries or interpretive ambiguity require independent analysis even when the implementation is small',()=>{
  assert.equal(align({...request,requiresAnalysis:true}).route,'full');
});
