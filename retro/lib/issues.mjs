// Fixed issue template for retrospective recommendations (contract §18, text section).
// Pure and local: no agent, network or disk. Evidence never enters the public text.

export const RETRO_LABEL = 'factory:retrospective';

const PRIORITY = { high: 'alta', medium: 'média', low: 'baixa' };
const MAX_TEXT = 1000;
const MAX_TITLE = 80;
// Positive list: letters, digits, space and .,;:!?()'"%-–— only.
const ALLOWED = /^[\p{L}\p{Nd} .,;:!?()'"%\-–—]*$/u;
const LONG_TOKEN = /[\p{L}\p{Nd}_-]{24,}/u;
const ADDRESS = /(?:\bwww\.|[\p{L}\p{Nd}]\.\p{L}{2,}(?![\p{L}\p{Nd}])|\b(?:\d{1,3}\.){3}\d{1,3}\b)/iu;
const SENSITIVE = /vulnerab|seguran[cç]a|security|\bcve\b|exploit|senha|password|token|credencia|credential|segredo|secret/iu;

// Retain formatted Brazilian numbers even when the CPF check digits are invalid.
const PHONE_WITH_DDD = /(?:\(\p{Nd}{2}\)[-.–— ]*|\p{Nd}{2}[-.–— ]+)(?:\p{Nd}[-.–— ]*)?\p{Nd}{4}[-.–— ]*\p{Nd}{4}/u;
const CPF = /\p{Nd}{3}\.\p{Nd}{3}\.\p{Nd}{3}[-–—]\p{Nd}{2}/u;

const safe = value => typeof value === 'string' && value.trim() !== '' && value.length <= MAX_TEXT &&
  ALLOWED.test(value) && !LONG_TOKEN.test(value) && !SENSITIVE.test(value) && !ADDRESS.test(value) &&
  !PHONE_WITH_DDD.test(value) && !CPF.test(value);

/**
 * Build the public preview of one proposal, or retain it for private review.
 * Retention is conservative and is not a relevance classifier.
 * @returns {{ ok: true, title: string, body: string, labels: string[] } | { ok: false, code: 'RETRO_REVIEW_REQUIRED' }}
 */
export function issuePreview(proposal, marker) {
  const { action, success_criterion: criterion, priority } = proposal ?? {};
  if (!safe(action) || !safe(criterion) || !Object.hasOwn(PRIORITY, priority) ||
    typeof marker !== 'string' || !/^[0-9a-f]{32}$/.test(marker)) return { ok: false, code: 'RETRO_REVIEW_REQUIRED' };
  const collapsed = action.replace(/ {2,}/g, ' ');
  const title = collapsed.length > MAX_TITLE ? collapsed.slice(0, MAX_TITLE - 1) + '…' : collapsed;
  const body = [action, '', `Critério de sucesso — ${criterion}`, `Prioridade — ${PRIORITY[priority]}`, '',
    `<!-- factory-retro:${marker} -->`].join('\n');
  return { ok: true, title, body, labels: [RETRO_LABEL] };
}
