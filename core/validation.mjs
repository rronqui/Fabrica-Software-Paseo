import { GATES, GATE_ORIGINS } from '../tdd-orchestrator/lib/state.mjs';

export const gateNames = Object.freeze([...GATES]);

const requiredPass = new Set(['tests', 'traceability', 'spec_kit', 'security', 'contract']);
const validStatuses = new Set(['PASS', 'NA', 'FAIL']);
const bareNa = /^(?:n\s*\/?\s*a|not applicable|n[aã]o se aplica)[.! ]*$/i;

// Recover only a complete, unambiguous record from the original response.
// No semantic inference. FAIL requires a structured origin and cannot use this form.
export function readGates(result) {
  const parts=result.evidence.split(/\r?\nGates: /);
  if (parts.length===1) {
    if (Object.hasOwn(result,'gates')) return result.gates;
    throw Error('Missing or ambiguous gate report', { cause: 'missing:gates' });
  }
  if (parts.length!==2 || Object.hasOwn(result,'gates')) throw Error('Missing or ambiguous gate report');
  const rows=parts[1].split('; ');
  if (rows.length!==gateNames.length) throw Error('Incomplete gate record');
  return Object.fromEntries(rows.map((row,index)=>{
    const parsed=/^([a-z_]+) (PASS|NA) — ([^;\r\n]+)$/.exec(row);
    if (!parsed || parsed[1]!==gateNames[index]) throw Error('Unexpected gate entry');
    return [parsed[1],{status:parsed[2],evidence:parsed[3]}];
  }));
}

function closedObject(value, expectedKeys) {
  if (value === null || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return false;
  if (Reflect.ownKeys(value).length !== expectedKeys.length) return false;
  return expectedKeys.every(key => {
    const field = Object.getOwnPropertyDescriptor(value, key);
    return field?.enumerable === true && Object.hasOwn(field, 'value');
  });
}

export function checkGates(gates) {
  if (!closedObject(gates, gateNames)) throw Error('validation gate report must contain exactly the canonical gates');
  let approved = true;
  for (const name of gateNames) {
    const entry = gates[name];
    const status = entry && Object.getOwnPropertyDescriptor(entry, 'status')?.value;
    const fields = status === 'FAIL' ? ['status', 'evidence', 'origin'] : ['status', 'evidence'];
    if (!validStatuses.has(status) || !closedObject(entry, fields)) throw Error(`invalid validation gate entry: ${name}`);
    if (typeof entry.evidence !== 'string' || !entry.evidence.trim()) throw Error(`validation evidence required: ${name}`);
    if (status === 'NA' && bareNa.test(entry.evidence.trim())) throw Error(`reason required for validation gate marked NA: ${name}`);
    if (status === 'FAIL' && (!entry.origin || !GATE_ORIGINS.has(entry.origin))) throw Error(`invalid validation failure origin: ${name}`);
    if (status === 'FAIL' || (status === 'NA' && requiredPass.has(name))) approved = false;
  }
  return approved;
}
