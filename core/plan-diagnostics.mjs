// Bound grammar state independently of the opt-in schema's 32-level limit.
const maxDepth = 65_536;
const maxTrackedString = 42; // Seven UTF-16 code units, each escaped as \uXXXX.
const digit = /^[0-9]$/;
const hex = /^[0-9a-fA-F]$/;
const escapes = '"\\/bfnrt';

const numberTransitions = {
  minus: { zero: 'zero', digit: 'integer' },
  zero: { dot: 'dot', exponent: 'exponent' },
  integer: { zero: 'integer', digit: 'integer', dot: 'dot', exponent: 'exponent' },
  dot: { zero: 'fraction', digit: 'fraction' },
  fraction: { zero: 'fraction', digit: 'fraction', exponent: 'exponent' },
  exponent: { sign: 'exponentSign', zero: 'exponentDigits', digit: 'exponentDigits' },
  exponentSign: { zero: 'exponentDigits', digit: 'exponentDigits' },
  exponentDigits: { zero: 'exponentDigits', digit: 'exponentDigits' },
};
const completeNumber = new Set(['zero', 'integer', 'fraction', 'exponentDigits']);
const literals = { t: 'true', f: 'false', n: 'null' };

function numberSymbol(char) {
  if (char === '0') return 'zero';
  if (digit.test(char)) return 'digit';
  if (char === '.') return 'dot';
  if (char === 'e' || char === 'E') return 'exponent';
  if (char === '+' || char === '-') return 'sign';
}

function invalidPlan() {
  throw Error('Unclassifiable plan');
}

// Validate a complete JSON object incrementally. Retain only grammar states and
// bounded candidates for the two root keys and the adapter string.
export function planClassifier() {
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  const stack = [];
  let started = false;
  let invalid = false;
  let routing = false;
  let invalidAdapter = false;
  let rootKey;
  let stringRole;
  let candidate;
  let escaped = false;
  let unicodeDigits = 0;
  let literal = '';
  let number;

  function push(state) {
    if (stack.length === maxDepth) invalidPlan();
    stack.push(state);
  }

  function startString(role) {
    stringRole = role;
    candidate = role === 'other' ? undefined : '';
  }

  function scanString(char) {
    if (unicodeDigits) {
      if (!hex.test(char)) invalidPlan();
      unicodeDigits--;
    } else if (escaped) {
      if (char === 'u') unicodeDigits = 4;
      else if (!escapes.includes(char)) invalidPlan();
      escaped = false;
    } else if (char === '"') {
      const value = candidate === undefined ? undefined : JSON.parse('"' + candidate + '"');
      if (stringRole === 'key') rootKey = value;
      if (stringRole === 'adapter') invalidAdapter = value !== 'paseo';
      stringRole = undefined;
      return;
    } else if (char === '\\') {
      escaped = true;
    } else if (char < ' ') {
      invalidPlan();
    }
    if (candidate !== undefined) {
      candidate = candidate.length < maxTrackedString ? candidate + char : undefined;
    }
  }

  function startValue(char, isAdapter) {
    if (isAdapter) invalidAdapter = true;
    if (char === '"') startString(isAdapter ? 'adapter' : 'other');
    else if (char === '{') push('firstKey');
    else if (char === '[') push('firstItem');
    else if (Object.hasOwn(literals, char)) literal = literals[char].slice(1);
    else if (char === '-') number = 'minus';
    else if (char === '0') number = 'zero';
    else if (digit.test(char)) number = 'integer';
    else invalidPlan();
  }

  function scan(source) {
    for (let index = 0; index < source.length; index++) {
      const char = source[index];
      if (stringRole) {
        scanString(char);
        continue;
      }
      if (literal) {
        if (char !== literal[0]) invalidPlan();
        literal = literal.slice(1);
        continue;
      }
      if (number) {
        const next = numberTransitions[number][numberSymbol(char)];
        if (next) {
          number = next;
          continue;
        }
        if (!completeNumber.has(number)) invalidPlan();
        number = undefined;
        // The first character after a number belongs to the container grammar.
      }
      if (char === ' ' || char === '\t' || char === '\r' || char === '\n') continue;
      const top = stack.length - 1;
      switch (stack[top]) {
        case undefined:
          if (started || char !== '{') invalidPlan();
          started = true;
          push('firstKey');
          break;
        case 'firstKey':
        case 'key':
          if (char === '}' && stack[top] === 'firstKey') stack.pop();
          else {
            if (char !== '"') invalidPlan();
            stack[top] = 'colon';
            startString(top === 0 ? 'key' : 'other');
          }
          break;
        case 'colon':
          if (char !== ':') invalidPlan();
          stack[top] = 'value';
          break;
        case 'value':
          stack[top] = 'objectTail';
          if (top === 0 && rootKey === 'routing') routing = true;
          startValue(char, top === 0 && rootKey === 'adapter');
          break;
        case 'firstItem':
        case 'item':
          if (char === ']' && stack[top] === 'firstItem') stack.pop();
          else {
            stack[top] = 'arrayTail';
            startValue(char, false);
          }
          break;
        case 'objectTail':
          if (char === '}') stack.pop();
          else if (char === ',') stack[top] = 'key';
          else invalidPlan();
          break;
        case 'arrayTail':
          if (char === ']') stack.pop();
          else if (char === ',') stack[top] = 'item';
          else invalidPlan();
          break;
      }
    }
  }

  return {
    scan(bytes, length) {
      if (invalid) return;
      try {
        scan(decoder.decode(bytes.subarray(0, length), { stream: true }));
      } catch {
        // Let capture finish checking source I/O and stability before diagnosing.
        invalid = true;
      }
    },
    finish() {
      if (invalid) invalidPlan();
      scan(decoder.decode());
      if (!started || stack.length) invalidPlan();
      return { routing, invalidAdapter };
    },
  };
}
