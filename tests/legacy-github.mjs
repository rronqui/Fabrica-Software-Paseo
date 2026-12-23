// Read-only REST responses for repositories that have not adopted F6.
// The older --jq calls still receive their usual scalar from the caller.
export function legacyGitHub(args, repo = 'owner/repository') {
  const base = 'a'.repeat(40), head = 'b'.repeat(40);
  const prefix = 'repos/' + repo;
  const route = args[1].slice(prefix.length);
  if (args[1].startsWith(prefix)) {
    if (!route) return JSON.stringify({ id: 42, full_name: repo, default_branch: 'main' });
    if (route === '/branches/main') return JSON.stringify({
      name: 'main', commit: { sha: base }, protection: { enabled: false, required_status_checks: { contexts: [] } },
    });
    if (route === '/rules/branches/main?per_page=100' ||
        route === '/commits/' + head + '/statuses?per_page=100') return '[[]]';
    if (route === '/commits/' + head + '/check-runs?filter=latest&per_page=100')
      return JSON.stringify([{ total_count: 0, check_runs: [] }]);
    if (/^\/pulls\/\d+$/.test(route)) {
      const number = Number(route.split('/').at(-1));
      const repository = { id: 42, full_name: repo };
      return JSON.stringify({
        number, html_url: 'https://github.com/' + repo + '/pull/' + number,
        head: { sha: head, ref: 'feat/12-quality', repo: repository },
        base: { sha: base, ref: 'main', repo: repository },
        state: 'open', draft: false, merged: false, auto_merge: null,
        user: { type: 'User', login: 'fixture-author' }, title: 'Fixture', labels: [],
      });
    }
  }
  throw Error('Unexpected fixture API call: ' + args[1]);
}
