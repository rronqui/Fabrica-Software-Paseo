// Minimal GitHub client for retrospective issues (contract §18, adapter).
// Fixed host, no redirects, 10 s per call, strict response shapes and only six
// read or create methods. The credential appears only in the authorization header.

const API = 'https://api.github.com';
const NAME = /^[A-Za-z0-9._-]+$/;
const MAX_PAGE = 10;
const TIMEOUT_MS = 10000;
const VISIBILITY = ['public', 'private', 'internal'];

const failure = (code, method) => Object.assign(new Error(`${code} ${method}`), { code });
const text = value => typeof value === 'string' && value !== '';
const positive = value => Number.isSafeInteger(value) && value > 0;
const name = value => typeof value === 'string' && NAME.test(value) && value !== '.' && value !== '..';
const iso = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(Date.parse(value));
const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const segment = value => encodeURIComponent(value);

// Check the original RFC 3986 spelling before URL parsing can strip tabs or
// accept stray percent signs. Only a Link target may be a relative reference.
function validLinkUri(value, base) {
  if (/[^a-zA-Z0-9._~:/?#\[\]@!$&'()*+,;=%-]/.test(value) || /%(?![0-9a-fA-F]{2})/.test(value)) return false;
  const [prefix, scheme, authority] = /^(?:([a-z][a-z0-9+.-]*):)?(?:\/\/([^/?#]*))?/i.exec(value);
  if (!scheme && !base) return false;
  if (/^https?$/i.test(scheme) && !authority) return false;

  // Brackets delimit an IP literal in the host. URL parsing checks the IPv6 address.
  if (authority !== undefined && !/^(?:[^@\[\]]*@)?(?:\[[0-9a-f:.]+\]|[^@:\[\]]*)(?::[0-9]*)?$/i.test(authority))
    return false;
  const tail = value.slice(prefix.length);
  if (/[\[\]]/.test(tail) || tail.indexOf('#') !== tail.lastIndexOf('#')) return false;
  if (!scheme && authority === undefined && /^[^/?#]*:/.test(tail)) return false;
  return URL.canParse(value, base);
}

// RFC 8288 Link values. Consume each URI and quoted string as a unit so their
// delimiters cannot introduce relations. Only the flag leaves this parser.
function hasNextPage(link) {
  if (link === null) return false;
  const invalid = () => { throw failure('INVALID_RESPONSE', 'listIssues'); };
  let offset = 0;
  function take(pattern) {
    pattern.lastIndex = offset;
    const match = pattern.exec(link);
    if (!match) return null;
    offset = pattern.lastIndex;
    return match[0];
  }
  const token = () => take(/[!#$%&'*+.^_\x60|~0-9A-Za-z-]+/y);
  const space = () => take(/[ \t]*/y);
  function parameterValue() {
    if (link[offset] !== '"') return token() ?? invalid();
    const quoted = take(/"(?:[^\x00-\x08\x0a-\x1f\x7f"\\]|\\[\t\x20-\x7e\x80-\xff])*"/y);
    if (!quoted) invalid();
    return quoted.slice(1, -1).replace(/\\(.)/g, '$1');
  }

  let next = false;
  do {
    space();
    const target = take(/<[^>]*>/y);
    if (!target || !validLinkUri(target.slice(1, -1), API)) invalid();
    space();
    let hasRel = false;
    while (take(/;/y)) {
      space();
      const name = token();
      if (!name) invalid();
      space();
      let value = null;
      if (take(/=/y)) {
        space();
        value = parameterValue();
        space();
      }
      if (name.toLowerCase() !== 'rel') continue;
      if (hasRel || !value) invalid();
      hasRel = true;
      for (const relation of value.split(/ +/)) {
        if (!/^[a-z][a-z0-9.-]*$/i.test(relation) && !validLinkUri(relation)) invalid();
        if (relation.toLowerCase() !== 'next') continue;
        if (next) invalid();
        next = true;
      }
    }
    if (!hasRel) invalid();
  } while (take(/,/y));
  if (offset !== link.length) invalid();
  return next;
}

/**
 * @param {{ host: string, credential: string, fetch?: typeof fetch }} options
 * The fetch implementation is replaced only through this internal API by tests.
 */
export function createGitHubIssues({ host, credential, fetch: fetchImpl = globalThis.fetch } = {}) {
  if (host !== 'github.com' || !text(credential) || typeof fetchImpl !== 'function')
    throw failure('INVALID_REQUEST', 'createGitHubIssues');

  async function request(method, verb, route, { query, body, notFoundNull = false } = {}) {
    const url = new URL(API + route);
    for (const [key, value] of Object.entries(query ?? {})) url.searchParams.set(key, String(value));
    const headers = {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${credential}`,
      'user-agent': 'fabrica-retro-issues',
      ...(body !== undefined && { 'content-type': 'application/json' }),
    };
    let response;
    try {
      response = await fetchImpl(url.toString(), {
        method: verb, headers, redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS),
        ...(body !== undefined && { body: JSON.stringify(body) }),
      });
    } catch (error) {
      throw failure(['TimeoutError', 'AbortError'].includes(error?.name) ? 'TIMEOUT' : 'NETWORK', method);
    }
    const status = response.status;
    if (status === 429 || (status === 403 && response.headers.get('x-ratelimit-remaining') === '0'))
      throw failure('RATE_LIMITED', method);
    if (status === 401 || status === 403) throw failure('FORBIDDEN', method);
    if (status === 404) {
      if (notFoundNull) return { value: null, response };
      throw failure('NOT_FOUND', method);
    }
    if (status >= 500) throw failure('NETWORK', method);
    if (status < 200 || status > 299) throw failure('INVALID_RESPONSE', method);
    let value;
    try { value = JSON.parse(await response.text()); } catch { throw failure('INVALID_RESPONSE', method); }
    return { value, response };
  }

  const check = (condition, method) => { if (!condition) throw failure('INVALID_RESPONSE', method); };
  const requireArgs = (condition, method) => { if (!condition) throw failure('INVALID_REQUEST', method); };
  const issueUrl = (owner, repo, number, kind = 'issues') => `https://github.com/${owner}/${repo}/${kind}/${number}`;

  function convertIssue(value, owner, repo, method) {
    check(plain(value) && positive(value.number) && typeof value.title === 'string' &&
      (value.body === null || typeof value.body === 'string') && Array.isArray(value.labels) &&
      value.labels.every(label => plain(label) && typeof label.name === 'string') &&
      plain(value.user) && text(value.user.login) && iso(value.created_at) && typeof value.html_url === 'string', method);
    const isPullRequest = value.pull_request !== undefined && value.pull_request !== null;
    const expected = issueUrl(owner, repo, value.number, isPullRequest ? 'pull' : 'issues').toLowerCase();
    check(value.html_url.toLowerCase() === expected, method);
    return {
      number: value.number, url: value.html_url, title: value.title, body: value.body ?? '',
      labels: value.labels.map(label => label.name), author: value.user.login, createdAt: value.created_at, isPullRequest,
    };
  }

  return {
    async getRepository({ owner, repo } = {}) {
      const method = 'getRepository';
      requireArgs(name(owner) && name(repo), method);
      const { value } = await request(method, 'GET', `/repos/${segment(owner)}/${segment(repo)}`);
      check(plain(value) && positive(value.id) && typeof value.full_name === 'string' &&
        /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(value.full_name) && VISIBILITY.includes(value.visibility) &&
        typeof value.archived === 'boolean' && typeof value.fork === 'boolean' && typeof value.has_issues === 'boolean', method);
      return { id: value.id, fullName: value.full_name, visibility: value.visibility, archived: value.archived,
        fork: value.fork, hasIssues: value.has_issues };
    },
    async getActor() {
      const method = 'getActor';
      const { value } = await request(method, 'GET', '/user');
      check(plain(value) && text(value.login), method);
      return { login: value.login };
    },
    async getLabel({ owner, repo, name: label } = {}) {
      const method = 'getLabel';
      requireArgs(name(owner) && name(repo) && text(label), method);
      const { value } = await request(method, 'GET', `/repos/${segment(owner)}/${segment(repo)}/labels/${segment(label)}`,
        { notFoundNull: true });
      if (value === null) return null;
      check(plain(value) && typeof value.name === 'string', method);
      return { name: value.name };
    },
    async createIssue({ owner, repo, title, body, labels } = {}) {
      const method = 'createIssue';
      requireArgs(name(owner) && name(repo) && text(title) && typeof body === 'string' &&
        Array.isArray(labels) && labels.every(text), method);
      const { value } = await request(method, 'POST', `/repos/${segment(owner)}/${segment(repo)}/issues`,
        { body: { title, body, labels: [...labels] } });
      check(plain(value) && positive(value.number) && typeof value.html_url === 'string' &&
        value.html_url.toLowerCase() === issueUrl(owner, repo, value.number).toLowerCase(), method);
      return { number: value.number, url: value.html_url };
    },
    async getIssue({ owner, repo, number } = {}) {
      const method = 'getIssue';
      requireArgs(name(owner) && name(repo) && positive(number), method);
      const { value } = await request(method, 'GET', `/repos/${segment(owner)}/${segment(repo)}/issues/${number}`);
      return convertIssue(value, owner, repo, method);
    },
    async listIssues({ owner, repo, label, since, page } = {}) {
      const method = 'listIssues';
      const unfiltered = label === undefined && since === undefined;
      requireArgs(name(owner) && name(repo) && (unfiltered || (text(label) && iso(since))) &&
        positive(page) && page <= MAX_PAGE, method);
      const { value, response } = await request(method, 'GET', `/repos/${segment(owner)}/${segment(repo)}/issues`, {
        query: unfiltered ? { state: 'all', per_page: 100, page }
          : { labels: label, state: 'all', since, per_page: 100, page },
      });
      check(response.status === 200 && !response.headers.has('content-range') &&
        Array.isArray(value) && value.length <= 100, method);
      const items = value.map(entry => convertIssue(entry, owner, repo, method));
      return { items, next: hasNextPage(response.headers.get('link')) };
    },
  };
}
