import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFileSync(file, 'utf8');

test('the installed getting-started example works offline, from any directory, without a provider', t => {
  const base = mkdtempSync(join(realpathSync(tmpdir()), 'fabrica docs '));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const node = (...args) => execFileSync(process.execPath, args, { cwd: base, encoding: 'utf8' });
  const result = JSON.parse(node(join(root, 'install.mjs'), '--dest', base));
  assert.equal(result.ok, true);
  const example = join(base, 'examples', 'demo.mjs');
  assert.ok(existsSync(example), 'The installed CLI needs its local demo');
  const before = readdirSync(base);
  const output = execFileSync(process.execPath, [example], {
    cwd: root, encoding: 'utf8', env: { ...process.env, PATH: '', TEMP: base, TMP: base, TMPDIR: base }
  }).trim();
  const expected = ['demo-1', 'READY', 'short', 'PENDING', '0', 'Preparar RED'];
  const rows = output.split(/\r?\n/);
  assert.deepEqual(rows.map(s => s.split(/\s{2,}/).at(-1)), expected);
  assert.deepEqual(readdirSync(base), before);
  assert.equal(existsSync(join(base, '.factory')), false);
  for (const name of ['README.md', 'README.en.md']) {
    const intro = read(join(base, name));
    assert.ok(intro.includes('node examples/demo.mjs'));
    for (const [, src] of intro.matchAll(/<img[^>]*src="([^"]+)"/g)) {
      if (!src.startsWith('https://')) assert.ok(existsSync(join(base, src)), src);
    }
    for (const [, link] of intro.matchAll(/\]\(([^\s()]+)\)/g)) {
      if (!/^(https?:|#|mailto:)/.test(link)) assert.ok(existsSync(join(base, link.split('#')[0])), link);
    }
  }
  const demo = read(join(base, 'docs/assets/demo.svg'));
  for (const value of expected) assert.ok(demo.includes('>' + value + '<'), value);
  return verificarGuias(t, base);
});

// ---------------------------------------------------------------------------
// Permanent usage guides (AC09–AC11). These cases read the guides as installed
// by `install.mjs`, so they observe what a reader of the distribution sees.
// ---------------------------------------------------------------------------
import { dirname, relative, resolve } from 'node:path';

function installedGuides(base) {
  const files = ['README.md', 'README.en.md'];
  for (const entry of readdirSync(join(base, 'docs'), { recursive: true, withFileTypes: true })) {
    if (entry.isFile() && /\.md$/i.test(entry.name)) {
      files.push(relative(base, join(entry.parentPath, entry.name)).replaceAll('\\', '/'));
    }
  }
  return new Map(files.map(file => [file, parseGuide(read(join(base, file)))]));
}

const SHORTCUTS = [
  ['v090', 'docs/recovery.md', 'compatibilidade'],
  ['v090-d-uso', 'docs/cli.md', 'simular-e-configurar-o-envio'],
  ['v090-ac07-g-uso', 'docs/cli.md', 'catalogo-e-modos'],
  ['v090-e1-uso', 'docs/cli.md', 'primeiro-envio'],
  ['v090-e-identidade-uso', 'docs/recovery.md', 'identidade'],
  ['v090-e-recoleta-uso', 'docs/recovery.md', 'recoleta'],
  ['v090-e-conflito-uso', 'docs/recovery.md', 'conflito'],
  ['v090-e-geracao-uso', 'docs/recovery.md', 'geracao'],
  ['v090-e-transicao-uso', 'docs/recovery.md', 'transicao'],
  ['v090-e-persistencia-uso', 'docs/recovery.md', 'persistencia'],
  ['v090-e-colisao-uso', 'docs/recovery.md', 'colisao'],
  ['v090-e2-t14-uso', 'docs/recovery.md', 'resposta-incerta'],
  ['v090-ac14-7-uso', 'docs/recovery.md', 'checkpoint'],
  ['v090-t14-admissibilidade-uso', 'docs/recovery.md', 'historico'],
  ['v090-t15-uso', 'docs/cli.md', 'operacao-roteada'],
  ['v090-t16-uso', 'README.md', 'ensaio-roteado']
];
const LEGACY_IDS = new Set(SHORTCUTS.map(([id]) => id));

const slugOf = text => text
  .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]*>/g, '').replace(/[`*]/g, '')
  .trim().toLowerCase().replace(/[^\p{L}\p{N}\p{M}_\- ]/gu, '').replace(/ /g, '-');

// Lines of a markdown file outside fenced code, with headings and explicit ids.
function parseGuide(text) {
  const lines = text.split(/\r?\n/);
  const ids = new Map();
  const slugs = new Map();
  const headings = [];
  const prose = [];
  let fence = false;
  lines.forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) { fence = !fence; prose.push(false); return; }
    prose.push(!fence);
    if (fence) return;
    for (const [, id] of line.matchAll(/<a\s+id="([^"]+)"/g)) ids.set(id, i);
    const h = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if (h) {
      let slug = slugOf(h[2]);
      const seen = slugs.get(slug) ?? 0;
      slugs.set(slug, seen + 1);
      if (seen) slug += '-' + seen;
      headings.push({ level: h[1].length, line: i, slug, text: h[2] });
    }
  });
  return { lines, ids, headings, prose };
}

// Text of the section an anchor opens (explicit id or heading), or null when it does not resolve.
function sectionOf(doc, anchor) {
  let start = null;
  let heading = doc.headings.find(h => h.slug === anchor);
  if (!heading && doc.ids.has(anchor)) {
    const at = doc.ids.get(anchor);
    const next = doc.headings.find(h => h.line > at && doc.lines.slice(at + 1, h.line).every(l => !l.trim() || /^<a\s+id=/.test(l.trim())));
    heading = next ?? [...doc.headings].reverse().find(h => h.line < at);
    if (!heading) return { found: true, text: doc.lines.slice(at).join('\n') };
  }
  if (!heading) return null;
  start = heading.line;
  const end = doc.headings.find(h => h.line > start && h.level <= heading.level)?.line ?? doc.lines.length;
  return { found: true, text: doc.lines.slice(start, end).join('\n') };
}

function localLinks(doc) {
  const links = [];
  doc.lines.forEach((line, i) => {
    if (!doc.prose[i]) return;
    for (const [, target] of line.matchAll(/\]\(([^\s()]+)\)/g)) links.push({ target, line: i + 1 });
    for (const [, target] of line.matchAll(/href="([^"]+)"/g)) links.push({ target, line: i + 1 });
  });
  return links.filter(({ target }) => !/^(https?:|mailto:)/.test(target));
}

function resolveLink(base, from, target) {
  const [path, rawAnchor = ''] = target.split('#');
  const file = path ? relative(base, resolve(dirname(join(base, from)), path)).replaceAll('\\', '/') : from;
  return { file, anchor: decodeURIComponent(rawAnchor) };
}

// Compare the shared examples by purpose. Other examples and translated prose may differ.
const CLI = 'node bin/factory.mjs ';
const COMMANDS = [
  ['abrir-e-retomar-uma-demanda-por-fatias', 'start-and-resume-a-request-in-slices',
    ['config preview', 'run', 'resume', 'report'].map(action => CLI + action)],
  ['uso-vigente', 'current-workflow', [CLI + '--version', CLI + 'routing simulate']],
  ['primeira-demanda', 'first-run', ['node examples/demo.mjs', 'node --test']],
  ['ensaio-roteado', 'local-routing-drill', [CLI + 'begin', CLI + 'summary']],
  ['estado-e-retomada', 'resume-work', [CLI + 'summary', CLI + 'status']],
  ['recomendacoes-da-retrospectiva', 'retrospective-recommendations',
    [CLI + 'retro-issues prepare', CLI + 'retro-issues status', CLI + 'retro-issues publish']]
];

const matchesPrefix = (command, prefix) => command === prefix || command.startsWith(prefix + ' ');

function sharedCommands(doc, anchor, prefixes) {
  const text = sectionOf(doc, anchor)?.text ?? '';
  const commands = [];
  for (const [, command] of text.matchAll(/(?:^[ \t]*|`)(node[ \t]+[^`\r\n]+)/gm)) {
    // Preserve spaces in quoted arguments and translate only whole placeholders.
    const tokens = command.match(/"[^"]*"|'[^']*'|\S+/g);
    const normalized = tokens.map(token => token === '"TARGET"' ? '"ALVO"' : token).join(' ');
    if (prefixes.some(prefix => matchesPrefix(normalized, prefix))) {
      commands.push(normalized);
    }
  }
  return commands;
}

function commandProblems(docs) {
  const problems = [];
  for (const [pt, en, prefixes] of COMMANDS) {
    const left = sharedCommands(docs.get('README.md'), pt, prefixes);
    const right = sharedCommands(docs.get('README.en.md'), en, prefixes);
    for (const prefix of prefixes) {
      if (!left.some(command => matchesPrefix(command, prefix))) {
        problems.push(`README.md#${pt} lacks ${prefix}`);
      }
    }
    if (left.join('\n') !== right.join('\n')) {
      problems.push(`README.md#${pt} [${left.join(', ')}] differs from README.en.md#${en} [${right.join(', ')}]`);
    }
  }
  return problems;
}

function linkProblems(base, docs) {
  const problems = [];
  const destinations = new Map(docs);
  for (const [file, doc] of docs) {
    for (const { target, line } of localLinks(doc)) {
      const link = resolveLink(base, file, target);
      if (!existsSync(join(base, link.file))) { problems.push(`${file}:${line} ${target} has no file`); continue; }
      if (!link.anchor || !/\.md$/i.test(link.file)) continue;
      if (!destinations.has(link.file)) destinations.set(link.file, parseGuide(read(join(base, link.file))));
      if (!sectionOf(destinations.get(link.file), link.anchor)) problems.push(`${file}:${line} ${target} has no anchor`);
      if (link.file === 'README.md' && LEGACY_IDS.has(link.anchor)) problems.push(`${file}:${line} ${target} uses a legacy ID`);
    }
  }
  return problems;
}

// Reuse the demo installation for all guide cases.
async function verificarGuias(t, base) {
  const docs = installedGuides(base);
  await t.test('the portable contributor and agent guides link to the same documentation policy', () => {
    const policy = 'docs/documentation-policy.md';
    assert.ok(docs.has(policy), policy);
    for (const file of ['AGENTS.md', 'CONTRIBUTING.md']) {
      const guide = parseGuide(read(join(base, file)));
      assert.ok(localLinks(guide).some(({ target }) => target === policy), file);
    }
  });

  await t.test('both introductions link directly to the latest release without a version pin or badge', () => {
    const release = 'https://github.com/rronqui/Fabrica-Software-Paseo/releases/latest';
    for (const file of ['README.md', 'README.en.md']) {
      const { lines, headings } = docs.get(file);
      const intro = lines.slice(0, headings.find(h => h.level === 2)?.line).join('\n');
      const links = [...intro.matchAll(/(?<!!)\[([^\]\n]+)\]\(([^)]+)\)/g)];
      assert.ok(links.some(([, label, url]) => url === release && !label.includes('![')), file);
      assert.doesNotMatch(intro, /shields\.io\/github\/v\/release\/|\bv?\d+\.\d+\.\d+\b/i, file);
    }
  });

  await t.test('the installed entry shortcuts lead to the command and entry they promise', () => {
    const promises = [
      ['README.md', 'uso-vigente', ['node bin/factory.mjs']],
      ['README.md', 'primeira-demanda', ['node examples/demo.mjs']],
      ['README.md', 'ensaio-roteado', ['node bin/factory.mjs begin', 'examples/plano-roteado.json']],
      ['README.en.md', 'current-workflow', ['node bin/factory.mjs']],
      ['README.en.md', 'first-run', ['node examples/demo.mjs']],
      ['docs/cli.md', 'ensaio-local-t16', ['node bin/factory.mjs begin', 'examples/plano-roteado.json']]
    ];
    const problems = [];
    for (const [file, anchor, commands] of promises) {
      const section = sectionOf(docs.get(file), anchor);
      if (!section) { problems.push(`${file}#${anchor} does not resolve`); continue; }
      for (const command of commands) {
        if (!section.text.includes(command)) problems.push(`${file}#${anchor} lacks ${command}`);
      }
    }
    assert.deepEqual(problems, []);
  });

  await t.test('every legacy shortcut stays in README.md beside a visible link to a canonical destination that resolves', () => {
    const readme = docs.get('README.md');
    const problems = [];
    for (const [id, file, anchor] of SHORTCUTS) {
      const destination = sectionOf(docs.get(file), anchor);
      if (!destination) problems.push(`${file}#${anchor} (canonical destination of ${id}) does not resolve`);
      if (!readme.ids.has(id)) { problems.push(`README.md lost the legacy anchor ${id}`); continue; }
      const near = [];
      for (let i = readme.ids.get(id) + 1; i < readme.lines.length && near.length < 10; i++) {
        const line = readme.lines[i];
        if (/<a\s+id="/.test(line) && near.length) break;
        if (line.trim() && !/<a\s+id="/.test(line)) near.push(line);
      }
      const linked = localLinks({ lines: near, prose: near.map(() => true) })
        .map(({ target }) => resolveLink(base, 'README.md', target))
        .some(link => link.file === file && link.anchor === anchor);
      if (!linked) problems.push(`README.md#${id} has no visible link to ${file}#${anchor}`);
    }
    assert.deepEqual(problems, []);
  });

  await t.test('the installed guides resolve every local link and point to canonical destinations, not legacy IDs', () => {
    assert.deepEqual(linkProblems(base, docs), []);
  });

  await t.test('the installed Portuguese and English READMEs agree on shared commands', () => {
    assert.deepEqual(commandProblems(docs), []);
  });

  await t.test('a divergent flag in one README is reported with the command', () => {
    const changed = new Map(docs);
    const file = 'README.en.md';
    const text = docs.get(file).lines.join('\n').replace(/retro-issues[ \t]+publish\b/, '$& --unexpected');
    changed.set(file, parseGuide(text));
    assert.match(commandProblems(changed).join('\n'),
      /README\.en\.md#retrospective-recommendations .*retro-issues publish --unexpected/);
  });

  await t.test('missing v2 report in one language breaks command parity', () => {
    const changed = new Map(docs);
    const file = 'README.en.md';
    const text = docs.get(file).lines.filter(line => !line.startsWith(CLI + 'report ')).join('\n');
    changed.set(file, parseGuide(text));
    assert.match(commandProblems(changed).join('\n'), /start-and-resume-a-request-in-slices/);
  });

  await t.test('a broken anchor in a nested installed guide is reported with its source and target', () => {
    const changed = new Map(docs);
    const file = [...docs.keys()].find(name => /^docs\/.+\//.test(name));
    assert.ok(file, 'Expected to discover a guide in a subdirectory of docs/');
    const target = relative(dirname(file), 'README.md').replaceAll('\\', '/') + '#missing-test-anchor';
    changed.set(file, parseGuide(`[broken](${target})\n` + docs.get(file).lines.join('\n')));
    assert.deepEqual(linkProblems(base, changed), [`${file}:1 ${target} has no anchor`]);
  });

  await t.test('the sections of current use carry no transition markers', () => {
    const active = [
      ['README.md', 'uso-vigente'], ['README.md', 'primeira-demanda'], ['README.md', 'ensaio-roteado'],
      ['README.md', 'estado-e-retomada'], ['README.en.md', 'current-workflow'], ['README.en.md', 'first-run'],
      ['README.en.md', 'resume-work'], ['docs/cli.md', 'ensaio-local-t16'], ['docs/cli.md', 'revisar-e-retomar']
    ];
    const marker = /\b(?:[Cc]andidat[ae]s?|R2|T\d{2}|(?:Fase|Phase) [A-G]\d?)\b/g;
    const problems = [];
    for (const [file, anchor] of active) {
      const section = sectionOf(docs.get(file), anchor);
      if (!section) continue; // resolution is proved by the shortcut cases
      const text = section.text.replace(/\]\([^)]*\)/g, ']').replace(/<[^>]*>/g, '');
      for (const found of new Set(text.match(marker) ?? [])) problems.push(`${file}#${anchor} contains "${found}"`);
    }
    assert.deepEqual(problems, []);
  });
}
