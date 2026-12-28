import { randomUUID } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { Paseo } from '../adapters/paseo.mjs';
import { ensure } from './factory-config.mjs';
import { account as accountId, grantTargets, listGrants, revokeTargets } from './project-grants.mjs';
import { projectCommand } from './project-service.mjs';
import { collectCatalog } from './routing-catalog.mjs';
import { verifyMode } from './routing-decision.mjs';
import { extendedTarget, id } from './routing-schema.mjs';

const cancelled = 'PROJECT_CANCELLED';
const invalid = 'PROJECT_GRANT_INVALID';
const unavailable = 'PROJECT_OFFER_UNVERIFIED';
const unverified = 'PROJECT_HOST_UNVERIFIED';
const clean = value => String(value).replace(/[\p{Cc}\p{Cf}]/gu, c => '\\u' + c.codePointAt(0).toString(16).padStart(4, '0'));

function terminal() {
  const reader = createInterface({ input: process.stdin, output: process.stderr, terminal: true });
  const cancel = new AbortController();
  reader.once('SIGINT', () => cancel.abort());
  reader.once('close', () => cancel.abort());
  return {
    tell: line => process.stderr.write(line + '\n'),
    async ask(prompt) {
      const timer = setTimeout(() => cancel.abort(), 60_000);
      try { return await reader.question(prompt + ' ', { signal: cancel.signal }); }
      catch { throw Error(cancelled); }
      finally { clearTimeout(timer); }
    },
    close: () => reader.close(),
  };
}

async function choose({ ask, tell }, label, rows, display = value => value) {
  ensure(rows.length, unavailable);
  rows.forEach((row, i) => tell((i + 1) + '. ' + clean(display(row))));
  const answer = await ask(label + ' (número)');
  ensure(/^[1-9]\d*$/.test(answer) && Number(answer) <= rows.length, cancelled);
  return rows[Number(answer) - 1];
}

async function confirm({ ask }, word) {
  ensure(await ask('Digite ' + word + ' para confirmar ou Enter para cancelar.') === word, cancelled);
}

function description(t) {
  const cost = t.cost ? t.cost.amount + ' ' + t.cost.currency + '/' + t.cost.unit : 'sem preço';
  return clean([t.authority, t.provider, t.model, t.effort ?? 'gerenciado pelo provedor', t.mode, t.service,
    'qualidade ' + t.qualityClass, t.allowedData.join(', '), cost].join(' · '));
}

async function identity(adapter, root) {
  const { authority, account, accounts } = await adapter.grantIdentity(root);
  ensure(id(authority) && accountId(account?.id) && account.service === false && Array.isArray(accounts) &&
    accounts.every(a => accountId(a?.id)) && new Set(accounts.map(a => a.id)).size === accounts.length, unverified);
  const owners = accounts.filter(a => a.service === false && a.role === 'owner');
  ensure(owners.some(a => a.id === account.id), unverified);
  return { authority, operator: account.id, owners };
}

function efforts(row) {
  if (row?.status !== 'ok') return [];
  return row.effortVerified ? [null] : row.efforts;
}

async function selectTarget(io, adapter, root, authority) {
  const rows = await adapter.listProviders(30_000, root);
  ensure(Array.isArray(rows) && rows.every(r => id(r?.provider)), unavailable);
  const ready = rows.filter(r => r.enabled === 'Enabled' && r.status === 'available');
  const provider = await choose(io, 'Provedor', ready.map(r => r.provider));
  const catalog = await collectCatalog(adapter, [{ provider }], {}, 4, root);
  const source = catalog.providers[provider];
  ensure(source?.status === 'ok' && source.models, unavailable);
  const keys = Object.keys(source.models).filter(key => efforts(source.models[key]).length);
  const model = await choose(io, 'Modelo', keys);
  const effort = await choose(io, 'Esforço', efforts(source.models[model]), v => v ?? 'Gerenciado pelo provedor');
  const modes = source.modeIds ?? [source.defaultMode];
  ensure(Array.isArray(modes), unavailable);
  const mode = await choose(io, 'Modo', modes.filter(m => id(m) && verifyMode(m, source, true) === 'confirmed'));
  const service = await io.ask('Serviço do contrato');
  const qualityClass = Number(await io.ask('Classe de qualidade atestada (1, 2 ou 3)'));
  const allowedData = (await io.ask('Classes de dados autorizadas, separadas por vírgula')).split(',').map(v => v.trim());
  const amount = await io.ask('Preço comprovado por unidade, com ponto decimal (Enter se ausente)');
  const target = { adapter: 'paseo', authority, provider, model, effort, mode, service, qualityClass, allowedData };
  if (amount !== '') {
    ensure(/^\d+(\.\d+)?$/.test(amount), invalid);
    target.cost = { amount: Number(amount), currency: await io.ask('Moeda (três letras maiúsculas)'),
      unit: await io.ask('Unidade de cobrança') };
  }
  try { extendedTarget({ ...target, id: 'preview' }); } catch { throw Error(invalid); }
  return target;
}

async function grant(io, root, api) {
  const { adapter } = api;
  const { revision } = api.projectCommand('read', root, {}, 'cli');
  const { authority, operator, owners } = await identity(adapter, root);
  io.tell('Host ' + authority + ' · projeto ' + clean(root));
  const { id: accountId } = await choose(io, 'Conta do Paseo', owners, a => [a.label, a.id].filter(Boolean).join(' · '));
  const targets = [];
  for (;;) {
    targets.push(await selectTarget(io, adapter, root, authority));
    if (targets.length === 50) break;
    const more = await io.ask('Adicionar outra combinação? (s/n)');
    ensure(more === 's' || more === 'n', cancelled);
    if (more === 'n') break;
  }
  const days = await io.ask('Validade em dias inteiros');
  ensure(/^[1-9]\d*$/.test(days) && Number.isFinite(new Date(Date.now() + Number(days) * 86400000).getTime()), invalid);
  const expiresAt = new Date(Date.now() + Number(days) * 86400000).toISOString();
  io.tell('Conta ' + accountId + ' · válida até ' + expiresAt);
  targets.forEach(t => io.tell(description(t)));
  io.tell('A reserva permite cadastrar no projeto e nas árvores vinculadas. O uso exige seleção e revisão próprias.');
  await confirm(io, 'CONCEDER');

  const { providers } = await collectCatalog(adapter, targets, {}, 4, root);
  for (const t of targets) {
    const p = providers[t.provider];
    ensure(p?.status === 'ok' && efforts(p.models?.[t.model]).includes(t.effort) &&
      verifyMode(t.mode, p, true) === 'confirmed', unavailable);
  }
  const live = await identity(adapter, root);
  ensure(live.authority === authority && live.operator === operator && live.owners.some(a => a.id === accountId), unverified);
  ensure(api.projectCommand('read', root, {}, 'cli').revision === revision, 'PROJECT_CONFIG_CHANGED');
  const reserved = api.grantTargets(root, { accountId, expiresAt, targets });
  return { ids: reserved.map(t => t.id), expiresAt };
}

async function grants(io, root, api, revoke) {
  const rows = api.listGrants(root).filter(row => !revoke || row.active);
  const ids = [...new Set(rows.map(row => row.target.id))];
  for (const { target, accountId, active, expiresAt, revokedAt } of rows) {
    const state = active ? 'ativa' : revokedAt ? 'revogada' : 'expirada';
    io.tell((ids.indexOf(target.id) + 1) + '. ' + target.id + ' · ' + clean(accountId) +
      ' · ' + state + ' · ' + expiresAt + ' · ' + description(target));
  }
  if (!revoke || !rows.length) return { count: rows.length };
  const selected = (await io.ask('Números para revogar, separados por vírgula')).split(',').map(v => v.trim());
  ensure(selected.every(v => /^[1-9]\d*$/.test(v) && Number(v) <= ids.length), cancelled);
  const chosen = [...new Set(selected.map(v => ids[Number(v) - 1]))];
  io.tell('Revogar em todas as contas do projeto ' + clean(root) + ' e suspender o uso de ' + chosen.join(', '));
  await confirm(io, 'REVOGAR');
  return { count: api.revokeTargets(root, chosen) };
}

async function convert(io, root, api, action) {
  const preview = api.projectCommand(action, root, {}, 'cli');
  io.tell('Projeto ' + clean(root));
  io.tell(action === 'downgrade' ? 'Arquivar a configuração estendida e voltar ao formato anterior.' :
    'Recuperar a configuração estendida após validar as concessões.');
  for (const [title, patch] of [['Antes', preview.previousPatch], ['Depois', preview.patch]]) {
    io.tell(title);
    for (const [key, value] of Object.entries(patch)) io.tell(clean(key + ' = ' + JSON.stringify(value)));
  }
  for (const warning of preview.warnings) io.tell(clean(warning));
  for (const impact of preview.impacts) io.tell(clean(JSON.stringify(impact)));
  await confirm(io, action === 'downgrade' ? 'CONVERTER' : 'RECUPERAR');
  const request = { confirm: true, previewId: preview.previewId, operationId: randomUUID() };
  const { revision } = api.projectCommand(action, root, request, 'cli');
  return { revision };
}

export async function projectGrantCommand(action, path, options = {}) {
  const interactive = options.interactive ?? (process.stdin.isTTY && process.stdout.isTTY && process.stderr.isTTY);
  const automated = Object.keys(options.env ?? process.env).some(name =>
    /^(?:CI$|GITHUB_ACTIONS$|CODEX_|CLAUDECODE$|CLAUDE_CODE_|PASEO_AGENT|PASEO_SESSION|FABRICA_RUN_ID$)/i.test(name));
  ensure(interactive && !automated, 'PROJECT_TERMINAL_REQUIRED');
  const root = realpathSync.native(path);
  const api = { adapter: new Paseo(root), projectCommand, grantTargets, listGrants, revokeTargets, ...options };
  const io = options.ask ? options : terminal();
  try {
    if (action === 'grant') return await grant(io, root, api);
    if (action === 'grants' || action === 'revoke') return await grants(io, root, api, action === 'revoke');
    ensure(action === 'downgrade' || action === 'recover', invalid);
    return await convert(io, root, api, action);
  } finally { io.close?.(); }
}
