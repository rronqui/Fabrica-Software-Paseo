// Candidate GitHub repository of a run root, read from .git/config as text (contract §18, destination).
// Never runs Git nor reads included files. The Factory installation, the working directory and the account never choose it.
import fs from 'node:fs';
import path from 'node:path';

const NAME = '[A-Za-z0-9._-]+';
const FORMS = [
  new RegExp(`^https://github\\.com/(${NAME})/(${NAME})$`),
  new RegExp(`^git@github\\.com:(${NAME})/(${NAME})$`),
  new RegExp(`^ssh://git@github\\.com/(${NAME})/(${NAME})$`),
];
const dots = value => value === '.' || value === '..';

function parseRemote(url) {
  for (const form of FORMS) {
    const match = form.exec(url);
    if (!match) continue;
    const owner = match[1];
    const repo = match[2].endsWith('.git') ? match[2].slice(0, -4) : match[2];
    if (!repo || dots(owner) || dots(repo)) return null;
    return { owner, repo };
  }
  return null;
}

// A key without '=' can enable a boolean. Never follow a worktree path or load config.worktree.
function uncertainWorktree(section, line) {
  if (!section || section.sub !== undefined || !['core', 'extensions'].includes(section.name)) return false;
  const key = /^[A-Za-z][A-Za-z0-9-]*/.exec(line)?.[0].toLowerCase();
  if (section.name === 'core' && key === 'worktree') return true;
  if (key !== (section.name === 'core' ? 'bare' : 'worktreeconfig')) return false;
  return !/^\s*=\s*(?:false|no|off|0|"(?:false|no|off|0)")\s*(?:[#;].*)?$/i.test(line.slice(key.length));
}

// Remote URLs and whether some other origin is possible. Section and key names are case-insensitive.
// Includes, URL rewrites and unreadable section headers count as an uncertain origin; nothing is followed.
function scanConfig(text) {
  const urls = [];
  let uncertain = false;
  let section = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith(';')) continue;
    // A continued value can hide a second remote across physical lines.
    if (line.endsWith('\\')) { uncertain = true; continue; }
    if (line.startsWith('[')) {
      const header = /^\[\s*([A-Za-z0-9.-]+)(?:\s+"([^"\\]*)")?\s*\]$/.exec(line);
      if (!header) { uncertain = true; section = null; continue; }
      let name = header[1].toLowerCase();
      let sub = header[2];
      const dot = name.indexOf('.');
      if (sub === undefined && dot !== -1) { sub = name.slice(dot + 1); name = name.slice(0, dot); }
      if (name === 'include' || name === 'includeif') uncertain = true;
      section = { name, sub };
      continue;
    }
    if (uncertainWorktree(section, line)) uncertain = true;
    const entry = /^([A-Za-z][A-Za-z0-9-]*)\s*=\s*(.*)$/.exec(line);
    if (!entry || !section) continue;
    const key = entry[1].toLowerCase();
    if (section.name === 'remote' && section.sub !== undefined && key === 'url') urls.push(entry[2].trim());
    else if (section.name === 'url' && (key === 'insteadof' || key === 'pushinsteadof')) uncertain = true;
  }
  return { urls, uncertain };
}

/**
 * Resolve the candidate repository from the original real root of the run.
 * @returns {{ host: 'github.com', owner: string, repo: string } | { code: string }}
 */
export function resolveProject(root) {
  const unresolved = { code: 'RETRO_TARGET_UNRESOLVED' };
  let text;
  try {
    const git = path.join(root, '.git');
    const stat = fs.lstatSync(git);
    if (!stat.isDirectory() || stat.isSymbolicLink()) return unresolved;
    const config = path.join(git, 'config');
    const file = fs.lstatSync(config);
    if (!file.isFile() || file.isSymbolicLink()) return unresolved;
    text = fs.readFileSync(config, 'utf8');
  } catch { return unresolved; }
  const candidates = new Map();
  const scanned = scanConfig(text);
  let uncertain = scanned.uncertain;
  for (const url of scanned.urls) {
    // Git can concatenate quoted and unquoted parts anywhere in the hostname.
    if (url.includes('"') || url.includes('\\')) { uncertain = true; continue; }
    const remote = parseRemote(url);
    if (!remote) {
      if (/github\.com/i.test(url)) uncertain = true;
      continue;
    }
    const key = `${remote.owner}/${remote.repo}`.toLowerCase();
    if (!candidates.has(key)) candidates.set(key, remote);
  }
  if (candidates.size === 0) return unresolved;
  if (candidates.size > 1 || uncertain) return { code: 'RETRO_TARGET_AMBIGUOUS' };
  const [{ owner, repo }] = candidates.values();
  return { host: 'github.com', owner, repo };
}
