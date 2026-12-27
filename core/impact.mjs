import fs from 'node:fs';
import path from 'node:path';
import { projectId, readSourceFile, makeReference, verifyReference } from './references.mjs';
import { isPortableRunId } from './store.mjs';
import { initialRows, selectWave } from './factory-scheduler.mjs';

const maxBytes = 1048576;
const maxItems = 512;
const invalid = 'IMPACT_INVALID';
const limit = 'IMPACT_LIMIT';
const graphError = 'SLICE_GRAPH_INVALID';
const stale = 'REFERENCE_STALE';
const denied = 'REFERENCE_DENIED';
const positive = n => Number.isSafeInteger(n) && n > 0;
const text = s => typeof s === 'string' && s.isWellFormed() && !!s.trim() && !s.includes('\0');
const identifier = s => text(s) && /^[A-Za-z0-9][A-Za-z0-9._-]{0,100}$/.test(s) &&
  !['constructor', 'prototype', '__proto__'].includes(s);
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;

function check(ok, code = invalid) {
  if (!ok) throw Error(code);
}

function fields(value, required, optional = []) {
  check(value && typeof value === 'object' &&
    [Object.prototype, null].includes(Object.getPrototypeOf(value)));
  for (const name of required) check(Object.hasOwn(value, name));
  for (const key of Reflect.ownKeys(value)) {
    const d = Object.getOwnPropertyDescriptor(value, key);
    check((required.includes(key) || optional.includes(key)) &&
      d.enumerable && d.value !== undefined && d.value !== null);
  }
}

function list(values, predicate, code = invalid) {
  check(Array.isArray(values), code);
  check(values.length <= maxItems, limit);
  check(new Set(values).size === values.length, code);
  for (const value of values) check(predicate(value), code);
}

function portable(file) {
  return text(file) && !/[\\:\x00-\x1f]/.test(file) && file.split('/').every(name =>
    isPortableRunId(name) && !['.', '..'].includes(name) &&
    !/^(?:\.git|\.factory|\.omp|node_modules|\.aws|\.ssh|\.gnupg|\.azure|\.kube|\.docker|\.config|\.codex|\.paseo|\.npmrc|\.netrc|_netrc|\.pypirc|\.git-credentials|\.gitconfig|\.yarnrc(?:\.yml)?|id_(?:rsa|dsa|ed25519|ecdsa))$/i.test(name) &&
    !/(?:^|\.)(?:env|envrc|credentials?|secrets?)(?:[._-]|$)|\.(?:pem|key|p12|pfx|jks|kdbx)$/i.test(name));
}

function validate(request) {
  const arrays = ['esm', 'contracts', 'manual', 'tests', 'writes', 'changes', 'coverage'];
  fields(request, ['version', 'goal', 'seeds', 'scope'], [...arrays, 'capacity']);
  const r = { capacity: 1, ...Object.fromEntries(arrays.map(key => [key, []])), ...request };
  check(r.version === 1 && text(r.goal) && positive(r.capacity));
  fields(r.scope, ['files', 'directories']);
  list(r.scope.files, portable);
  list(r.scope.directories, p => p === '.' || portable(p));
  check(r.scope.files.length + r.scope.directories.length > 0);
  list(r.seeds, s => {
    fields(s, [], ['path', 'symbol', 'contract']);
    return Object.keys(s).length === 1 && (s.path ? portable(s.path) :
      s.contract ? identifier(s.contract) : text(s.symbol) && /^[$_\p{ID_Start}][$\p{ID_Continue}]*$/u.test(s.symbol));
  });
  check(r.seeds.length > 0 && new Set(r.seeds.map(s => JSON.stringify(s))).size === r.seeds.length);
  list(r.esm, p => portable(p) && p.endsWith('.js'));
  list(r.writes, portable);
  list(r.contracts, c => {
    fields(c, ['id', 'provider', 'consumers', 'ref']);
    list(c.consumers, portable);
    return identifier(c.id) && portable(c.provider);
  });
  list(r.contracts.map(c => c.id), identifier);
  list(r.manual, m => {
    fields(m, ['provider', 'consumer'], ['ref']);
    return portable(m.provider) && portable(m.consumer);
  });
  list(r.manual.map(m => JSON.stringify([m.consumer, m.provider])), text);
  list(r.tests, t => {
    fields(t, ['component', 'path', 'expected'], ['ref']);
    return portable(t.component) && portable(t.path) && text(t.expected) &&
      (t.ref === undefined || t.ref.path === t.path && t.ref.kind === 'test');
  });
  list(r.tests.map(t => JSON.stringify([t.component, t.path])), text);
  list(r.coverage, c => {
    fields(c, ['component'], ['slice', 'test', 'ref', 'question']);
    return portable(c.component) && (c.slice === undefined || identifier(c.slice)) &&
      (c.test === undefined || portable(c.test)) && (c.question === undefined || text(c.question)) &&
      (c.slice || c.test || c.ref && c.question);
  });
  list(r.changes, c => {
    fields(c, ['id', 'component', 'criteria', 'sources', 'tests', 'reads', 'resources', 'dependsOn']);
    list(c.criteria, positive, graphError);
    for (const key of ['sources', 'tests', 'reads']) list(c[key], portable, graphError);
    for (const key of ['resources', 'dependsOn']) list(c[key], identifier, graphError);
    return portable(c.component) && identifier(c.id) && c.criteria.length && c.sources.length && c.tests.length;
  }, graphError);
  list(r.changes.map(c => c.id), identifier, graphError);
  return r;
}

// Enumerate only immediate module names. Recheck the directory chain around the scan.
function directoryKey(root, relative) {
  let current = root;
  const ids = [];
  for (const part of relative === '.' ? ['.'] : ['.', ...relative.split('/')]) {
    current = path.join(current, part);
    const st = fs.lstatSync(current, { bigint: true });
    check(st.isDirectory() && !st.isSymbolicLink() && fs.realpathSync(current) === current, denied);
    if (part !== '.') check(path.basename(fs.realpathSync.native(current)) === part, denied);
    ids.push(String(st.dev), String(st.ino));
  }
  return ids.join('/');
}

function selection(root, scope, project) {
  const names = new Set(scope.files);
  const absolute = path.resolve(root);
  for (const dir of scope.directories) {
    check(projectId(root) === project, stale);
    const key = directoryKey(absolute, dir);
    const handle = fs.opendirSync(path.join(absolute, dir));
    try {
      check(directoryKey(absolute, dir) === key, stale);
      for (let entry; (entry = handle.readSync());) {
        if (!/\.m?js$/.test(entry.name) || entry.isDirectory()) continue;
        check(entry.isFile() && portable(entry.name), denied);
        names.add(dir === '.' ? entry.name : dir + '/' + entry.name);
        check(names.size <= maxItems, limit);
      }
    } finally {
      handle.closeSync();
    }
    check(directoryKey(absolute, dir) === key, stale);
  }
  return [...names].sort();
}

function capture(root, scope, project) {
  const sources = new Map();
  let remaining = 16 * maxBytes;
  for (const file of selection(root, scope, project)) {
    const source = readSourceFile(root, file, [file], remaining);
    check(source.project === project, stale);
    sources.set(file, source);
    remaining -= source.size;
  }
  return sources;
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
}

function ordered(values) {
  return values.map(value => [JSON.stringify(canonical(value)), value])
    .sort(([a], [b]) => compare(a, b)).map(([, value]) => value);
}

// Both permitted declarations are flat JSON objects with only strings or
// string arrays as values. Count keys outside strings before accepting JSON.
function parseDeclaration(raw, keys) {
  const separators = raw.replace(/"(?:[^"\\]|\\.)*"/g, '').match(/:/g);
  check(separators?.length === keys.length);
  const parsed = JSON.parse(raw);
  fields(parsed, keys);
  return parsed;
}

function declaration(raw, expected) {
  const parsed = parseDeclaration(raw, Object.keys(expected));
  for (const key of Object.keys(expected)) check(JSON.stringify(parsed[key]) === JSON.stringify(expected[key]));
}

// An edited declaration can raise questions, never authorize an edge.
// Try the bound interval and allow a standalone JSON object to change height.
function pendingDeclarations(edited, sources, gap) {
  const whole = new Set();
  for (const { collection, ref } of edited) {
    const source = sources.get(ref.path);
    if (!source?.size) continue;
    const manual = collection === 'manual';
    const key = collection + ':' + ref.path;
    function read(startLine, endLine) {
      try {
        const location = { startLine, endLine, kind: ref.kind, subject: ref.subject };
        const current = makeReference(source, location);
        const raw = verifyReference(source, current);
        const entry = parseDeclaration(raw, manual ? ['consumer', 'provider'] : ['id', 'provider', 'consumers']);
        check((manual || identifier(entry.id)) && sources.has(entry.provider));
        const consumers = manual ? [entry.consumer] : entry.consumers;
        list(consumers, c => portable(c) && (sources.has(c) || identifier(c)));
        return { consumers, current };
      } catch (error) {
        if (error.message === limit) throw error;
        // Invalid or missing evidence leaves the original obligations open.
        if (!(error instanceof SyntaxError) && ![invalid, stale, 'REFERENCE_INVALID'].includes(error.message)) {
          throw error;
        }
      }
    }
    let found = read(ref.startLine, ref.endLine);
    if (!found && !whole.has(key)) {
      whole.add(key);
      let lines = 0;
      for (const _ of source.text.matchAll(/\r\n?|\n/g)) lines++;
      if (!/[\r\n]$/.test(source.text)) lines++;
      if (ref.startLine !== 1 || ref.endLine !== lines) found = read(1, lines);
    }
    if (!found) continue;
    const reason = manual ? 'Consumidor indicado por vínculo manual alterado.' : 'Consumidor indicado por contrato alterado.';
    for (const component of found.consumers) {
      gap(component, reason, 'Conferir a declaração atual e confirmar o vínculo.', found.current, true);
    }
  }
}

function evidence(r, sources, edge, gap) {
  function excerpt(ref) {
    check(ref && portable(ref.path));
    const source = sources.get(ref.path);
    check(source, denied);
    return verifyReference(source, ref);
  }
  for (const { id, provider, consumers, ref } of r.contracts) {
    check(sources.has(provider) && ref.kind === 'contract');
    declaration(excerpt(ref), { id, provider, consumers });
    for (const consumer of consumers) {
      check(sources.has(consumer) || identifier(consumer));
      edge({ consumer, provider, relation: 'contract', ref });
    }
  }
  for (const { consumer, provider, ref } of r.manual) {
    check(sources.has(provider) && (sources.has(consumer) || identifier(consumer)));
    if (ref === undefined) {
      gap(consumer, 'Vínculo sem prova', 'Confirmar a declaração com referência local.');
      continue;
    }
    declaration(excerpt(ref), { consumer, provider });
    edge({ consumer, provider, relation: 'manual', ref });
  }
  for (const item of [...r.tests, ...r.coverage]) {
    if (Object.hasOwn(item, 'ref')) excerpt(item.ref);
  }
}

// Stream tokens instead of keeping a syntax tree. Stop at a lexical ambiguity:
// resuming inside a literal could turn its contents into a spurious import.
const word = /^[$_\p{ID_Start}][$\u200c\u200d\p{ID_Continue}]*$/u;
const literalPrefix = new Set(['', '(', '[', '{', ',', ';', ':', '=', '!', '?', '+', '-', '*', '/', '...',
  '%', '&', '|', '^', '~', '<', '>', 'return', 'throw', 'yield', 'await', 'case', 'void',
  'typeof', 'delete', 'in', 'instanceof', 'new', 'extends', '=>', '#forOf', '#prefixUpdate', 'default', 'else', 'do']);
// These statements have no expression operand. A jump may end in a label.
const statementEnd = new Set(['debugger', 'break', 'continue', '#label']);
const uncertain = Symbol('uncertain');

function* tokens(source) {
  const src = source.text;
  const name = /[$_\p{ID_Start}][$\u200c\u200d\p{ID_Continue}]*/uy;
  // In 1..toString() only the first dot belongs to the decimal literal.
  const decimal = /(?:\d(?:_?\d)*(?:\.(?:\d(?:_?\d)*)?)?|\.\d(?:_?\d)*)(?:[eE][+-]?\d(?:_?\d)*)?/y;
  let at = 0, line = 1, lastLine = 1, lineBreak = false, prior;
  function take() {
    lastLine = line;
    const c = src[at++];
    if (c === '\r' && src[at] === '\n') at++;
    if (c === '\r' || c === '\n') line++;
    // ECMAScript also treats these as line breaks, unlike source references.
    if (c === '\r' || c === '\n' || c === '\u2028' || c === '\u2029') lineBreak = true;
    return c;
  }
  function quoted(delimiter) {
    let bracket = false;
    while (at < src.length) {
      const c = take();
      if (c === '\\') {
        if (delimiter === '/' && /[\r\n\u2028\u2029]/.test(src[at])) throw uncertain;
        take();
      } else if (/[\r\n\u2028\u2029]/.test(c)) throw uncertain;
      else if (c === delimiter && !bracket) return;
      else if (delimiter === '/') {
        if (c === '[') bracket = true;
        if (c === ']') bracket = false;
      }
    }
    throw uncertain;
  }
  function* scan(depth) {
    let previous = '', braces = 0, nesting = 0;
    const forHeaders = new Set();
    while (at < src.length) {
      const start = at, row = line;
      let value = take();
      if (/\s/.test(value)) continue;
      if (value === '/' && src[at] === '/' || start === 0 && src.startsWith('#!')) {
        while (at < src.length && !/[\r\n\u2028\u2029]/.test(src[at])) at++;
        continue;
      }
      if (value === '/' && src[at] === '*') {
        at++;
        while (at < src.length && !src.startsWith('*/', at)) take();
        if (at >= src.length) throw uncertain;
        at += 2;
        continue;
      }
      if (value === '"' || value === "'") {
        quoted(value);
        yield { value: '#string', raw: src.slice(start + 1, at - 1), row, end: line };
        previous = '#string';
        continue;
      }
      if (value === '\x60') {
        yield { value: '{', row, template: true };
        for (;;) {
          if (at >= src.length || depth >= 32) throw uncertain;
          const c = take();
          if (c === '\x60') break;
          if (c === '\\') take();
          else if (c === '$' && src[at] === '{') {
            at++;
            yield* scan(depth + 1);
          }
        }
        yield { value: '}', row: line };
        previous = '#template';
        continue;
      }
      // Only treat a newline as a new expression when the preceding
      // statement cannot continue with division. Keep ambiguous lists open
      // for manual confirmation instead of scanning inside a possible regex.
      if (value === '/' && (previous === '#ambiguousUpdate' ||
          lineBreak && prior?.declarator === 'uncertain')) throw uncertain;
      if (value === '/' && (literalPrefix.has(previous) ||
          lineBreak && (statementEnd.has(previous) || prior?.specifier || prior?.declarator))) {
        quoted('/');
        while (/[A-Za-z]/.test(src[at] ?? '')) at++;
        value = '#regex';
      } else if ((value === '/' && [')', '}'].includes(previous)) || value === '\\') {
        throw uncertain;
      } else if (value === '{') braces++;
      else if (value === '}') {
        if (depth && !braces) return;
        braces--;
      } else if (value === '#') {
        // A private name is one operand, never a keyword or a module binding.
        name.lastIndex = at;
        if (!name.test(src)) throw uncertain;
        at = name.lastIndex;
        value = '#private';
      } else {
        name.lastIndex = decimal.lastIndex = start;
        const match = name.exec(src);
        if (match) {
          value = match[0];
          at = name.lastIndex;
        } else if (value === '.' && src.startsWith('..', at)) {
          value = '...';
          at += 2;
        } else if (decimal.test(src)) {
          value = '#number';
          at = decimal.lastIndex;
        } else if ((value === '+' || value === '-') && src[at] === value) value += take();
      }
      // A prefix update expects an operand. A postfix update requires a
      // reference on the same line. A closing parenthesis could also end
      // a control header, so leave any following slash unresolved there.
      if (value === '++' || value === '--') {
        if (!lineBreak && previous === ')') value = '#ambiguousUpdate';
        else if (lineBreak || literalPrefix.has(previous) ||
            !(word.test(previous) || [']', '#property', '#private'].includes(previous)))
          value = '#prefixUpdate';
      }
      yield { value, row };
      // A keyword after member access ends an expression, even in cfg?.default / 2.
      if (previous === '.' && word.test(value)) {
        previous = '#property';
        continue;
      }
      if ((previous === 'break' || previous === 'continue') && !prior.breakBefore && word.test(value)) {
        previous = '#label';
        continue;
      }
      // Only a for (or for await) header can introduce a regex with "of".
      if (previous === 'for' && value === 'await') continue;
      if (value === '(' || value === '[' || value === '{') {
        nesting++;
        if (value === '(' && previous === 'for') forHeaders.add(nesting);
      } else if (value === ')' || value === ']' || value === '}') forHeaders.delete(nesting--);
      else if (value === ';' || value === '=' || value === 'in') forHeaders.delete(nesting);
      else if (value === 'of' && !literalPrefix.has(previous) &&
          !['const', 'let', 'var'].includes(previous) && forHeaders.delete(nesting)) value = '#forOf';
      previous = value;
    }
    if (depth) throw uncertain;
  }
  try {
    for (const token of scan(0)) {
      token.breakBefore = lineBreak;
      lineBreak = false;
      prior = token;
      yield token;
    }
  } catch (err) {
    if (err !== uncertain) throw err;
    yield { value: '#uncertain', row: Math.min(line, lastLine) };
  }
}

function moduleEdges(source, modules, symbols, edge, gap) {
  const consumer = source.path;
  const stream = tokens(source);
  let current = stream.next().value;
  const next = () => {
    const token = current;
    current = stream.next().value;
    return token;
  };
  const accept = value => current?.value === value && next();
  const binding = () => {
    if (!current || !word.test(current.value)) throw uncertain;
    return next().value;
  };
  const ref = (startLine, endLine, subject) =>
    makeReference(source, { startLine, endLine, kind: 'module', subject });
  const pending = (row, reason) => gap(consumer, reason,
    'Confirmar o destino no recorte ou fornecer vínculo manual verificável.', ref(row, row, 'ESM'));

  function dependency(token) {
    const exporting = token.value === 'export';
    const names = [];
    function add(imported, local) {
      check(names.length < maxItems && Buffer.byteLength(imported) + Buffer.byteLength(local) <= 512, limit);
      names.push({ imported, local });
    }
    const sideEffect = !exporting && current?.value === '#string';
    if (!sideEffect) {
      let named = true;
      if (!exporting && current && word.test(current.value)) {
        add('default', binding());
        named = !!accept(',');
      }
      if (named) {
        if (accept('*')) {
          if (accept('as')) add('*', binding());
          else if (!exporting) throw uncertain;
        } else if (accept('{')) {
          while (!accept('}')) {
            const imported = binding();
            add(imported, accept('as') ? binding() : imported);
            if (!accept(',')) {
              if (!accept('}')) throw uncertain;
              break;
            }
          }
          if (exporting && current?.value !== 'from') return;
        } else throw uncertain;
      }
      if (!accept('from')) throw uncertain;
    }
    if (current?.value !== '#string') throw uncertain;
    current.specifier = true;
    const spec = next();
    const file = spec.raw;
    const literal = /^\.\.?\//.test(file) && !/[\\%?#\x00-\x1f]/.test(file) && /\.m?js$/.test(file);
    const provider = literal && path.posix.join(path.posix.dirname(consumer), file);
    if (!modules.has(provider)) {
      pending(token.row, 'Destino não resolvido no conjunto ESM');
      return;
    }
    const relation = exporting ? 'reexport' : sideEffect ? 'side-effect' : 'import';
    const item = { consumer, provider, relation, ref: ref(token.row, spec.end, relation) };
    if (names.length) item.symbol = names.length === 1 ? names[0] : names;
    edge(item);
  }

  const stack = [];
  const close = new Map([['(', ')'], ['[', ']'], ['{', '}']]);
  const declarations = new Map();
  let previous, patternDepth, asyncPosition;
  while (current) {
    const token = next();
    const { value, row } = token;
    if (value === '#uncertain') {
      pending(row, 'Contexto léxico incerto');
      return;
    }
    // A pattern may bind the requested name or only mention it. In that
    // case we cannot prove uniqueness, even if another module defines it.
    const depth = stack.length;
    if (patternDepth !== undefined && depth > patternDepth) symbols.delete(value);
    // Only an initializer or another declarator can continue a bare binding.
    if (token.declarator) {
      // Wait for the binding's right boundary before crediting a name.
      // A use such as Math.round(...) cannot be a declarator.
      const nextValue = current?.value;
      const bare = !current || current.breakBefore || nextValue === ';' || nextValue === ',';
      if (!depth && token.declarator === 'binding' &&
          (nextValue === '=' || bare && declarations.get(depth) !== 'const'))
        symbols.get(value)?.add(consumer);
      if (nextValue !== '=' && nextValue !== ',') declarations.delete(depth);
    }
    if (value === ';' || !depth && previous !== '.' && value === 'export') declarations.delete(depth);
    // An unparenthesized arrow with a block body is complete. Only a
    // comma (next binding) or a conditional colon can continue this list
    // on a new line. Calls and indexing instead start a new expression.
    if (previous === '#arrowEnd' && token.breakBefore && value !== ',' && value !== ':')
      declarations.delete(depth);
    // A postfix result cannot be called or indexed. A new expression
    // here ends the declaration even when its first token is ( or [.
    if (token.breakBefore && ['++', '--', '#ambiguousUpdate'].includes(previous) &&
        (value === '(' || value === '[')) declarations.delete(depth);
    // After a possible statement boundary a comma may be an expression
    // operator. Never use it to prove a unique binding in a previous list.
    if (token.breakBefore && declarations.has(depth) &&
        (word.test(previous) || previous.startsWith('#') || [')', ']', '}', '++', '--'].includes(previous)) &&
        (word.test(value) || value.startsWith('#') || ['{', '!', '~', '++', '--'].includes(value)))
      declarations.set(depth, 'uncertain');
    const pattern = current?.value === '{' || current?.value === '[';
    const declaration = depth
      ? (value === 'var' || value === 'let') && (pattern || word.test(current?.value ?? ''))
      : ['const', 'let', 'var'].includes(value);
    if (value === 'import' && previous !== '.' && current?.value === '(') {
      pending(row, 'Importação dinâmica');
    } else if (value === 'require' && current?.value === '(') {
      pending(row, 'Carregamento CommonJS');
    } else if (previous !== '.' && (declaration || value === ',' && declarations.has(depth))) {
      // Every bare binding affects the next slash, even inside a function.
      // Only module declarations prove ownership. A nested var can still
      // shadow a candidate at module scope, whereas a nested let cannot.
      if (declaration) declarations.set(depth, value);
      const kind = declarations.get(depth);
      if (word.test(current?.value ?? ''))
        current.declarator = kind === 'uncertain' ? 'uncertain' : 'binding';
      if (!depth || kind !== 'let') {
        if (pattern) patternDepth ??= depth;
        else if (depth || kind === 'uncertain') symbols.delete(current?.value);
      }
    } else if (!depth && previous !== '.') {
      // Only a proven operand can safely be ignored. A possible declaration
      // (e.g. after do…while on the same line) invalidates uniqueness.
      const operand = literalPrefix.has(previous);
      const start = !previous || [';', '}', 'export', 'default'].includes(previous) ||
        token.breakBefore && !operand;
      const position = start ? 'declaration' : operand ? 'expression' : 'uncertain';
      if (value === 'async') asyncPosition = position;
      if (value === 'import' && current?.value !== '.' ||
          value === 'export' && ['*', '{'].includes(current?.value)) {
        declarations.delete(depth);
        try {
          dependency(token);
        } catch (err) {
          if (err !== uncertain) throw err;
          pending(row, 'Declaração ESM incerta');
          return;
        }
      } else if (value === 'class' || value === 'function') {
        if (value === 'function') accept('*');
        const asyncFunction = value === 'function' && previous === 'async' && !token.breakBefore;
        const context = asyncFunction ? asyncPosition : position;
        if (context === 'declaration') symbols.get(current?.value)?.add(consumer);
        else if (context !== 'expression') symbols.delete(current?.value);
      }
    }
    if (close.has(value)) {
      if (stack.length >= 512) {
        pending(row, 'Aninhamento fora da cobertura');
        return;
      }
      const arrowBody = previous === '=>' && value === '{' && !token.template;
      stack.push(arrowBody ? '#arrowEnd' : close.get(value));
    } else if ([')', ']', '}'].includes(value)) {
      declarations.delete(depth);
      const end = stack.pop();
      if (end === '#arrowEnd' && value === '}') {
        previous = end;
        continue;
      }
      if (end !== value) {
        pending(row, 'Delimitador inesperado');
        return;
      }
      if (stack.length === patternDepth) patternDepth = undefined;
    }
    if (previous === '.' && word.test(value)) previous = '#property';
    else if (previous === '=' && value === '>') previous = '=>';
    else previous = declaration ? '' : value;
  }
  if (stack.length) pending(1, 'Delimitador não fechado');
  else return true;
}

function analyze(r, sources, edge, gap) {
  const modules = new Set(r.esm);
  for (const file of modules) check(sources.has(file));
  for (const file of sources.keys()) if (file.endsWith('.mjs')) modules.add(file);
  const symbols = new Map(r.seeds.filter(s => s.symbol).map(s => [s.symbol, new Set()]));
  evidence(r, sources, edge, gap);
  let complete = true;
  for (const [file, source] of sources) {
    if (modules.has(file)) {
      if (!moduleEdges(source, modules, symbols, edge, gap)) complete = false;
    } else if (!/\.(?:md|txt|json|jsonl)$/i.test(file)) {
      const location = source.size ? makeReference(source, {
        startLine: 1, endLine: 1, kind: 'module', subject: 'ESM'
      }) : undefined;
      gap(file, 'Tecnologia fora da cobertura ESM',
        'Declarar ESM para .js quando aplicável ou conferir vínculos manualmente.', location);
    }
  }
  const roots = new Set();
  for (const seed of r.seeds) {
    let file = seed.path;
    if (seed.contract) file = r.contracts.find(c => c.id === seed.contract)?.provider;
    if (seed.symbol) {
      const matches = symbols.get(seed.symbol);
      if (complete && matches?.size === 1) file = matches.values().next().value;
    }
    if (sources.has(file)) roots.add(file);
    else gap(seed.path ?? seed.contract ?? seed.symbol, 'Semente ausente ou ambígua',
      'Indicar um provedor único com origem no recorte autorizado.');
  }
  return roots;
}

function adjacency(edges) {
  const reverse = new Map();
  for (const edge of edges) {
    if (!reverse.has(edge.provider)) reverse.set(edge.provider, []);
    reverse.get(edge.provider).push(edge);
  }
  for (const group of reverse.values()) {
    group.sort((a, b) => compare(a.consumer, b.consumer) || a.ref.startLine - b.ref.startLine);
  }
  return reverse;
}

// Strongly connected components of the module graph are evidence, not slice dependencies.
function cycles(reverse) {
  const indices = new Map(), low = new Map(), pending = new Set(), stack = [], groups = [];
  function visit(node) {
    indices.set(node, indices.size);
    low.set(node, indices.get(node));
    stack.push(node);
    pending.add(node);
    const adjacent = reverse.get(node) ?? [];
    for (const { consumer } of adjacent) {
      if (!indices.has(consumer)) {
        visit(consumer);
        low.set(node, Math.min(low.get(node), low.get(consumer)));
      } else if (pending.has(consumer)) low.set(node, Math.min(low.get(node), indices.get(consumer)));
    }
    if (low.get(node) !== indices.get(node)) return;
    const group = [];
    do {
      group.push(stack.pop());
      pending.delete(group.at(-1));
    } while (group.at(-1) !== node);
    if (group.length > 1 || adjacent.some(e => e.consumer === node)) groups.push(group.sort());
  }
  for (const node of reverse.keys()) if (!indices.has(node)) visit(node);
  return groups.sort((a, b) => compare(a[0], b[0]));
}

function traverse(roots, reverse, r, append) {
  const visited = new Set(roots);
  const tests = new Map();
  const changing = new Set(r.changes.map(c => c.component));
  for (const test of r.tests) {
    if (!tests.has(test.component) || test.ref && !tests.get(test.component).ref) tests.set(test.component, test);
  }
  let level = [...roots].sort();
  for (let distance = 1; level.length; distance++) {
    const next = new Map();
    for (const provider of level) {
      for (const e of reverse.get(provider) ?? []) {
        if (!visited.has(e.consumer) && !next.has(e.consumer)) next.set(e.consumer, e);
      }
    }
    level = [...next.keys()].sort();
    for (const component of level) {
      const { provider, ref, relation } = next.get(component);
      visited.add(component);
      append('impacts', {
        component, distance, relation, via: provider, ref,
        change: changing.has(component) ? 'adapt' : 'verify',
        risk: distance === 1 ? 'Alto por depender diretamente do provedor.' :
          'Indireto por depender de um consumidor afetado.',
        test: tests.get(component) ?? { expected: 'Preservar o comportamento do consumidor após a mudança.' },
        certainty: 'confirmed'
      });
    }
  }
  return visited;
}

function suggest(r, sources, affected, append) {
  const writers = new Map(), tests = new Set(), spellings = new Map();
  const slices = new Map(), withheld = new Set();
  for (const { component, ...change } of r.changes) {
    const slice = { ...change, dependsOn: [...change.dependsOn] };
    slices.set(slice.id, slice);
    for (const file of slice.tests) {
      check(!tests.has(file), graphError);
      tests.add(file);
    }
    for (const file of [...slice.sources, ...slice.tests]) {
      const key = file.toLowerCase();
      check(!spellings.has(key) || spellings.get(key) === file, graphError);
      spellings.set(key, file);
      if (!writers.has(file)) writers.set(file, []);
      writers.get(file).push(slice.id);
    }
  }
  for (const { id, reads, sources: files } of r.changes) {
    const slice = slices.get(id);
    for (const file of files) check(!tests.has(file), graphError);
    for (const file of reads) {
      const writePath = spellings.get(file.toLowerCase());
      check(!writePath || writePath === file, graphError);
      check(sources.has(file) || writers.has(file));
      for (const writer of writers.get(file) ?? []) {
        if (writer !== id && !slice.dependsOn.includes(writer)) slice.dependsOn.push(writer);
      }
    }
  }
  const ancestors = new Map(), visiting = new Set();
  function dependencies(id) {
    if (ancestors.has(id)) return ancestors.get(id);
    check(slices.has(id) && !visiting.has(id), graphError);
    visiting.add(id);
    const result = new Set();
    for (const dep of slices.get(id).dependsOn) {
      result.add(dep);
      for (const earlier of dependencies(dep)) result.add(earlier);
    }
    visiting.delete(id);
    ancestors.set(id, result);
    return result;
  }
  for (const id of slices.keys()) dependencies(id);
  for (const owners of writers.values()) {
    for (const a of owners) for (const b of owners) {
      check(a === b || ancestors.get(a).has(b) || ancestors.get(b).has(a), graphError);
    }
  }
  const allowed = new Set(r.writes);
  const testPaths = new Map();
  for (const { component, path } of r.tests) {
    if (!testPaths.has(component)) testPaths.set(component, new Set());
    testPaths.get(component).add(path);
  }
  for (const c of r.changes) {
    check(affected.has(c.component) && sources.has(c.component));
    for (const file of c.sources) {
      // A new path needs an explicit destination with verified evidence for this slice.
      const anchored = !sources.has(file) && r.coverage.some(entry =>
        entry.component === file && entry.slice === c.id && entry.ref && entry.question);
      check(anchored || affected.has(file) && sources.has(file));
    }
    for (const file of c.tests) check(testPaths.get(c.component)?.has(file));
    for (const file of [...c.sources, ...c.tests]) {
      if (allowed.has(file)) continue;
      withheld.add(c.id);
      for (const criterion of c.criteria) append('extensions', {
        path: file, criterion, reason: 'Escrita necessária à intenção fora do perímetro autorizado.',
        consequence: 'Sem autorização, replanejar a mudança e a prova deste critério.'
      });
    }
  }
  // An incomplete change cannot be scheduled, nor can a consumer of its result.
  const ready = [];
  for (const slice of slices.values()) {
    if (withheld.has(slice.id) || [...ancestors.get(slice.id)].some(id => withheld.has(id))) continue;
    append('suggestions', slice);
    ready.push(slice);
  }
  for (const id of selectWave(ready, initialRows(ready), r.capacity).ids) append('firstWave', id);
}

function emptyMap(project) {
  return { project, files: [], edges: [], impacts: [], gaps: [], cycles: [],
    suggestions: [], extensions: [], firstWave: [], partial: false, warnings: [] };
}

export function mapImpact(root, request) {
  return mapWithPendingDeclarations(root, request, []);
}

// Internal comparison path. Keep historical declarations outside the request
// and inspect them against the same bounded capture as the current graph.
export function mapWithPendingDeclarations(root, request, edited, inspectTest) {
  const project = projectId(root);
  const result = emptyMap(project);
  let remaining = maxBytes - Buffer.byteLength(JSON.stringify(result));
  function append(key, item) {
    check(result[key].length < maxItems, limit);
    remaining -= Buffer.byteLength(JSON.stringify(item)) + Number(result[key].length > 0);
    check(remaining >= 0, limit);
    result[key].push(item);
  }
  function gap(component, reason, action, ref, pendingDeclaration = false) {
    const item = { component, reason, action };
    if (ref) item.ref = ref;
    if (pendingDeclaration) item.pendingDeclaration = true;
    append('gaps', item);
    result.partial = true;
  }
  try {
    const r = validate(request);
    const sources = capture(root, r.scope, project);
    for (const { path, sha256, identity } of sources.values()) append('files', { path, sha256, identity });
    const roots = analyze(r, sources, e => append('edges', e), gap);
    pendingDeclarations(edited, sources, gap);
    // Inspect known tests against these exact bytes, without another read
    // or retaining test contents in the graph or receipt.
    if (inspectTest) {
      for (const [file, source] of sources) {
        if (file.endsWith('.test.mjs')) inspectTest(file, tokens(source));
      }
    }
    result.edges = ordered(result.edges);
    result.gaps = ordered(result.gaps);
    const reverse = adjacency(result.edges);
    for (const group of cycles(reverse)) append('cycles', group);
    const affected = traverse(roots, reverse, r, append);
    suggest(r, sources, affected, append);
    check(projectId(root) === project, stale);
    return result;
  } catch (error) {
    if ([limit, 'REFERENCE_LIMIT'].includes(error.message)) {
      return { ...emptyMap(project), partial: true, warnings: [limit], gaps: [{
        component: 'scope', reason: 'Limite de análise atingido.',
        action: 'Reduzir o recorte autorizado e repetir o levantamento.'
      }] };
    }
    if ([invalid, graphError, denied, stale, 'REFERENCE_INVALID'].includes(error.message)) {
      throw Error(error.message);
    }
    if (error.code) throw Error(error.code === 'ENOENT' ? stale : denied);
    throw Error(invalid);
  }
}
