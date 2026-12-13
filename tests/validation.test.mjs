import assert from 'node:assert/strict';
import test from 'node:test';
import { checkGates, gateNames } from '../core/validation.mjs';

const names = ['tests', 'traceability', 'spec_kit', 'coverage', 'lint', 'type_check', 'build', 'security', 'contract', 'git_sanity'];
const allPassing = () => Object.fromEntries([...names].reverse().map(name => [name, { status: 'PASS', evidence: `${name} verified on the candidate revision` }]));

test('validates the full gate set independently of JSON key order and accepts justified optional NA', () => {
  assert.deepEqual(gateNames, names);
  const gates = allPassing();
  gates.git_sanity = { status: 'NA', evidence: 'The local delivery is outside a Git repository' };
  gates.build = { status: 'NA', evidence: 'The package ships source modules interpreted directly by Node' };
  assert.equal(checkGates(gates), true);
});

test('a valid FAIL or NA on a mandatory gate blocks approval', () => {
  for (const name of ['tests', 'traceability', 'spec_kit', 'security', 'contract']) {
    const gates = allPassing();
    gates[name] = { status: 'NA', evidence: 'No current proof was available' };
    assert.equal(checkGates(gates), false, name);
  }
  const gates = allPassing();
  gates.lint = { status: 'FAIL', evidence: 'Syntax check command did not start', origin: 'TOOLING' };
  assert.equal(checkGates(gates), false);
});

test('throws for incomplete reports, unexpected keys and invalid gate entries', () => {
  assert.throws(() => checkGates(null), /gate/i);
  const incomplete = allPassing();
  delete incomplete.contract;
  assert.throws(() => checkGates(incomplete), /gate|contract/i);
  assert.throws(() => checkGates({ ...allPassing(), extra: { status: 'PASS', evidence: 'extra' } }), /gate|extra/i);
  assert.throws(() => checkGates(Object.create(allPassing())), /gate|object/i);

  for (const tests of [
    { status: 'PASS', evidence: '   ' },
    { status: 'NA', evidence: 'N/A' },
    { status: 'FAIL', evidence: 'regression' },
    { status: 'FAIL', evidence: 'regression', origin: 'OTHER' },
    { status: 'PASS', evidence: 'suite complete', origin: 'TESTE' },
    { status: 'pending', evidence: 'awaiting results' },
  ]) {
    assert.throws(() => checkGates({ ...allPassing(), tests }), /tests/i);
  }
  const failing = allPassing();
  failing.tests = { status: 'FAIL', evidence: 'failed current candidate', origin: 'CODIGO' };
  Object.defineProperty(failing.security, 'evidence', { get() { throw Error('unexpected getter execution'); } });
  assert.throws(() => checkGates(failing), /security/i);
});

test('recovery accepts an exact ordered gate record and never fills in missing or ambiguous entries', async()=>{
  const {readGates}=await import('../core/validation.mjs');
  const rows=names.map(name=>name+' PASS — observed '+name);
  const record=entries=>({evidence:'Command output\nGates: '+entries.join('; ')});
  assert.equal(checkGates(readGates(record(rows))),true);
  assert.throws(()=>readGates(record(rows.slice(1))));
  assert.throws(()=>readGates(record([...rows.slice(1),rows[1]])));
  assert.throws(()=>readGates({...record(rows),gates:{}}));
  assert.throws(()=>readGates(record([...rows,'unexpected PASS — other'])));
  const mandatory=readGates(record(rows.map(line=>line.replace('tests PASS','tests NA'))));
  assert.equal(checkGates(mandatory),false);
});
