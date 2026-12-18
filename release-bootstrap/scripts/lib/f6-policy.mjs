import { isDeepStrictEqual as equal } from 'node:util'

const contexts = ['fabrica/review', 'fabrica/validation']
const fields = {
  host: value => typeof value === 'string' && !!value.trim(),
  repositoryId: value => typeof value === 'string' && /^[1-9]\d*$/.test(value),
  branch: value => typeof value === 'string' && /^refs\/heads\/.+/.test(value),
  policyVersion: value => value === 1,
  state: value => ['preparing', 'active', 'restoring'].includes(value),
  strict: value => value === true,
  requirePullRequest: value => value === true,
  allowAutoMerge: value => value === true
}

// A origem lógica é parte da intenção. A prova física vem do transporte.
export function checkPolicy(expected, observed) {
  const differences = []
  function diff(field, wanted, actual) {
    differences.push({ field, expected: wanted ?? null, observed: actual ?? null })
  }
  for (const [field, valid] of Object.entries(fields)) {
    const wanted = expected?.[field]
    if (!valid(wanted) || wanted !== observed?.[field]) diff(field, wanted, observed?.[field])
  }
  const wanted = Array.isArray(expected?.requiredChecks) ? expected.requiredChecks : []
  const actual = Array.isArray(observed?.requiredChecks) ? observed.requiredChecks : []
  const names = new Set(['quality', ...contexts, ...wanted.map(item => item?.name)])
  for (const name of names) {
    const items = wanted.filter(item => item?.name === name)
    const matches = actual.filter(item => item?.name === name)
    const origin = items[0]?.origin
    const format = name === 'quality' ? /^app:[1-9]\d*$/ : contexts.includes(name) ? /^user:[1-9]\d*$/ : /\S/
    if (!name || items.length !== 1 || typeof origin !== 'string' || !format.test(origin) ||
        matches.length !== 1 || matches[0]?.origin !== origin) {
      diff('requiredChecks', items[0] ?? { name }, matches.length > 1 ? matches : matches[0])
    }
  }
  return { ok: !differences.length, differences }
}

function diagnoseRelease(info = {}) {
  const unavailable = info.workflow === false || info.token === 'absent' || info.permission === 'denied'
  const proven = info.workflow === true && info.token === 'present' &&
    info.permission === 'granted' && info.automaticProven === true
  return {
    automatic: unavailable ? 'unavailable' : proven ? 'proven' : 'unknown',
    manual: info.manualProven === true ? 'proven' : 'unknown'
  }
}

function checks(rule) {
  return rule?.rules?.find(item => item.type === 'required_status_checks')?.parameters?.required_status_checks
}

// Um indício impede legado, mas só o nome canônico satisfaz o controle.
const indication = name => typeof name === 'string' && contexts.includes(name.toLowerCase())

function requiresF6(source) {
  return source?.rules?.some(rule => rule.type === 'required_status_checks' &&
    rule.parameters?.required_status_checks?.some(item => indication(item?.context)))
}

function approvalDifference(review) {
  const count = review?.required_approving_review_count
  return { field: 'required_approving_review_count', expected: 0,
    observed: Number.isSafeInteger(count) ? count : null }
}

function reviewerCount(reviewers) {
  return Array.isArray(reviewers) ? reviewers.length : null
}

function profileDifferences(rule, { reportReviewVetoes = false } = {}) {
  const differences = []
  if (rule?.rules?.some(item => item.type === 'merge_queue')) {
    differences.push({ field: 'merge_queue', expected: 'absent', observed: 'present' })
  }
  const review = rule?.rules?.find(item => item.type === 'pull_request')?.parameters
  if (review?.required_approving_review_count !== 0) differences.push(approvalDifference(review))
  if (reportReviewVetoes) {
    for (const field of ['require_code_owner_review', 'require_last_push_approval']) {
      if (review?.[field] === true) differences.push({ field, expected: false, observed: true })
    }
    const count = reviewerCount(review?.required_reviewers)
    if (count > 0) differences.push({ field: 'required_reviewers', expected: 0, observed: count })
  }
  return differences
}

// O Ship usa squash. O retorno conserva a regra anterior mesmo com esse veto.
function adoptionDifferences({ effective, allowSquashMerge, record }) {
  const differences = profileDifferences(effective, { reportReviewVetoes: record === null })
  if (allowSquashMerge === false) {
    differences.push({ field: 'allow_squash_merge', expected: true, observed: false })
  }
  const methods = effective.rules?.find(item => item.type === 'pull_request')?.parameters?.allowed_merge_methods
  if (methods != null && (!Array.isArray(methods) || !methods.includes('squash'))) {
    differences.push({ field: 'allowed_merge_methods.squash', expected: true, observed: false })
  }
  return differences
}

function compatible(rule, policy, actionsId, { restoring = false } = {}) {
  const ref = rule?.conditions?.ref_name
  const list = checks(rule)
  if (rule?.target !== 'branch' || rule.enforcement !== 'active' ||
      !equal(ref, { include: [policy.branch], exclude: [] }) ||
      !equal(rule.bypass_actors ?? [], []) || !Array.isArray(list) ||
      profileDifferences(rule).length ||
      rule.rules.filter(item => item.type === 'pull_request').length !== 1 ||
      rule.rules.filter(item => item.type === 'required_status_checks').length !== 1 ||
      rule.rules.find(item => item.type === 'required_status_checks').parameters.strict_required_status_checks_policy !== true ||
      list.some(item => item == null)) return false
  // Na adesão, comparar como o Ship. No retorno, manter a unicidade histórica exata.
  if (!restoring && !list.every(item => typeof item.context === 'string' && item.context.trim())) return false
  const names = list.map(item => restoring ? item.context : item.context.toLowerCase())
  if (new Set(names).size !== list.length) return false
  const review = rule.rules.find(item => item.type === 'pull_request').parameters
  if (review.require_code_owner_review || review.require_last_push_approval || review.required_reviewers?.length) return false
  const quality = list.find(item => item.context === 'quality')
  return Number.isSafeInteger(actionsId) && quality?.integration_id === actionsId &&
    policy.requiredChecks.every(({ name, origin }) => contexts.includes(name) ||
      list.some(item => item.context === name && origin === 'app:' + item.integration_id))
}

// Dispensar uma verificação na criação relaxa a regra. Para exigências
// positivas, ativar um controle opcional no servidor fortalece a proteção.
function satisfies(key, expected, observed) {
  if (equal(expected, observed)) return true
  if (key === 'do_not_enforce_on_create') return expected === true && observed === false
  return expected === false && (observed === true || observed == null) &&
    ['dismiss_stale_reviews_on_push', 'required_review_thread_resolution',
      'require_code_owner_review', 'require_last_push_approval'].includes(key)
}

// Requisitos do projeto são um mínimo. O servidor pode conservar outros controles.
export function projectDifferences(project, effective, expected, actionsId) {
  if (!project) return []
  if (!compatible(project, expected, actionsId)) {
    const profile = profileDifferences(project)
    if (profile.length) return profile.map(item => ({ ...item, field: 'project.' + item.field }))
    return [{ field: 'project', expected: 'supported-profile', observed: 'incompatible' }]
  }
  const differences = []
  for (const rule of project.rules) {
    const actual = effective.rules.find(item => item.type === rule.type)
    if (!actual) {
      differences.push({ field: 'project.rules', expected: rule.type, observed: null })
      continue
    }
    for (const [key, value] of Object.entries(rule.parameters ?? {})) {
      if (key === 'required_status_checks') {
        for (const check of value) {
          const found = checks(effective)?.find(item => item?.context === check.context)
          if (!found || (check.integration_id != null && check.integration_id !== found.integration_id)) {
            differences.push({ field: 'project.requiredChecks', expected: check, observed: found ?? null })
          }
        }
      } else if (!satisfies(key, value, actual.parameters?.[key])) {
        // Comparar as listas originais, mas relatar apenas quantidades para preservar o sigilo.
        const observed = actual.parameters?.[key] ?? null
        if (key === 'required_reviewers') {
          differences.push({ field: 'project.required_reviewers', expected: reviewerCount(value), observed: reviewerCount(observed) })
        } else {
          differences.push({ field: 'project.' + key, expected: value, observed })
        }
      }
    }
  }
  return differences
}

// Apenas o id explícito liga entradas no mesmo caminho de controle, inclusive
// as adicionais que não participam da cobertura do resumo.
function coherentIdentities(values) {
  const [first] = values
  if (first === null || typeof first !== 'object') return values.every(value => value === first)
  const list = Array.isArray(first)
  const groups = new Map()
  for (const value of values) {
    if (value === null || typeof value !== 'object' || Array.isArray(value) !== list) return false
    for (const [key, child] of Object.entries(value)) {
      const scope = list ? (child?.id ?? Symbol()) : key
      if (!groups.has(scope)) groups.set(scope, [])
      groups.get(scope).push(child)
    }
  }
  return [...groups.values()].every(coherentIdentities)
}

// Cada entrada exigida usa uma entrada distinta. Reatribuir correspondências
// permite que o detalhe enriqueça entradas com requisitos sobrepostos.
function coversControl(detail, summary) {
  if (summary === null || typeof summary !== 'object') return detail === summary
  if (Array.isArray(summary)) {
    if (!Array.isArray(detail) || detail.length < summary.length) return false
    const matches = new Map()
    function match(entry, seen) {
      return detail.some((candidate, index) => {
        if (seen.has(index) || !coversControl(candidate, entry)) return false
        seen.add(index)
        if (matches.has(index) && !match(matches.get(index), seen)) return false
        matches.set(index, entry)
        return true
      })
    }
    return summary.every(entry => match(entry, new Set()))
  }
  return detail !== null && typeof detail === 'object' && !Array.isArray(detail) &&
    Object.entries(summary).every(([key, value]) => Object.hasOwn(detail, key) && coversControl(detail[key], value))
}

// Os consumidores validam habilitação, contextos e origens separadamente.
// A projeção é só para cobertura, sem alterar a referência histórica v1.
export function consistentProtectionControls(brief, detail) {
  function common({ enabled, url, required_status_checks, ...rest }) {
    const { contexts, checks, ...settings } = required_status_checks
    return { ...rest, required_status_checks: settings }
  }
  const summary = common(brief)
  if (!detail) return coherentIdentities([summary])
  const full = common(detail)
  return coherentIdentities([summary, full]) && coversControl(full, summary)
}

// Cada fonte que informa origens deve cobrir seus próprios contextos uma única vez.
function readableContexts({ contexts, checks }) {
  if (!Array.isArray(contexts) || !contexts.every(name => typeof name === 'string' && name.trim())) return false
  const pending = new Set(contexts)
  if (pending.size !== contexts.length) return false
  if (checks === undefined) return true
  if (!Array.isArray(checks) || checks.length !== contexts.length) return false
  for (const check of checks) {
    if (!check || !pending.delete(check.context) ||
        !(check.app_id === null || (Number.isSafeInteger(check.app_id) && check.app_id > 0))) return false
  }
  return true
}

// O detalhe comprova strict e enabled por si. Uma exigência de revisão
// pode vetar a adesão sem comprometer a leitura do controle.
function readableProtection(source, complete) {
  const status = source.required_status_checks
  if (!status || !readableContexts(status)) return false
  const admins = source.enforce_admins
  if ((complete || status.strict !== undefined) && typeof status.strict !== 'boolean') return false
  if ((complete || admins?.enabled !== undefined) && typeof admins?.enabled !== 'boolean') return false
  if (admins !== undefined && (!admins || typeof admins !== 'object' || Array.isArray(admins) ||
      (admins.url !== undefined && typeof admins.url !== 'string'))) return false
  const reviews = source.required_pull_request_reviews
  if (reviews != null && (!Number.isSafeInteger(reviews.required_approving_review_count) ||
      [reviews.dismiss_stale_reviews, reviews.require_code_owner_reviews, reviews.require_last_push_approval]
        .some(value => value !== undefined && typeof value !== 'boolean'))) return false
  const { restrictions } = source
  if (restrictions != null && (typeof restrictions !== 'object' || Array.isArray(restrictions))) return false
  const users = restrictions?.users
  if (users !== undefined && (!Array.isArray(users) ||
      !users.every(user => Number.isSafeInteger(user?.id) && user.id > 0))) return false
  return consistentProtectionControls(source)
}

export function readableProtectionSources({ summary, full }) {
  if (summary.enabled !== true || !full || (full.enabled !== undefined && full.enabled !== true)) return false
  return readableProtection(summary, false) && readableProtection(full, true)
}

// Vista temporária para a leitura e o histórico v1. Cada fonte comprova as
// próprias origens antes da ordenação, sem completar lacunas com a outra.
export function normalizeProtection(protection) {
  // O modelo isolado admite a ausência da leitura. O transporte sempre a exige.
  if (protection === undefined) return undefined
  const { summary, full } = protection ?? {}
  if (typeof summary?.enabled !== 'boolean') return null
  if (summary.enabled && !readableProtectionSources(protection)) return null
  function controls(source) {
    const status = source.required_status_checks
    if (!summary.enabled && (!status || !readableContexts(status))) return null
    const normalized = { ...status, contexts: [...status.contexts].sort() }
    if (status.checks !== undefined) {
      const pairs = new Map(status.checks.map(check => [check.context, check]))
      normalized.checks = normalized.contexts.map(name => pairs.get(name))
      if (!summary.enabled && !normalized.contexts.length) delete normalized.checks
    }
    const reviews = source.required_pull_request_reviews
    if (reviews != null && (!Number.isSafeInteger(reviews.required_approving_review_count) ||
        reviews.require_code_owner_reviews || reviews.require_last_push_approval)) return null
    return { ...source, required_status_checks: normalized }
  }
  const brief = controls(summary)
  if (!brief) return null
  const status = brief.required_status_checks
  if (!summary.enabled) {
    if (full !== null || status.contexts.length || summary.required_pull_request_reviews ||
        Object.values(summary).some(control => control?.enabled === true) ||
        !consistentProtectionControls(brief)) return null
    return { ...protection, summary: brief }
  }
  const detail = controls(full)
  const complete = detail?.required_status_checks
  if (!complete ||
      !equal(status.contexts, complete.contexts) ||
      (status.checks && complete.checks && !equal(status.checks, complete.checks)) ||
      !consistentProtectionControls(brief, detail)) return null
  return { ...protection, summary: brief, full: detail }
}

// Uma decisão autoriza no máximo um efeito. Após cada efeito reler o alvo inteiro.
export function decideF6(op, snapshot) {
  const { expected, record, ruleset, effective, actionsId, canWrite, issuerProven, cycleProven, apply } = snapshot
  const release = diagnoseRelease(snapshot.release)
  const result = (status, effect = null, details = {}) => ({ status, effect, release, ...details })
  const blocked = (reason, differences = []) => result('blocked', null, { reason, differences })
  // Conferir o projeto só ao autorizar a adesão, sem ocultar recusas anteriores.
  const authorize = (status, effect, details) => {
    if ((op === 'setup' || op === 'upgrade') &&
        projectDifferences(snapshot.project, effective, expected, actionsId).length) return blocked('project')
    return result(status, effect, details)
  }
  const change = (type, value) => {
    if (op === 'check') return blocked('transition')
    if (apply !== true) return authorize('proposal', null, { proposed: type, contexts })
    return authorize('pending', { type, value })
  }
  if (!['check', 'setup', 'upgrade', 'restore'].includes(op)) return blocked('operation')
  if (!ruleset || !equal(ruleset, effective)) return blocked('effective')
  const { additional = [], protection, canPublish = canWrite } = snapshot
  for (const source of [protection?.summary, protection?.full]) {
    const review = source?.required_pull_request_reviews
    if (review && review.required_approving_review_count !== 0) return blocked('branch-reviews', [approvalDifference(review)])
  }
  if (!Array.isArray(additional) || additional.some(name => typeof name !== 'string' ||
      !name.trim() || indication(name)) || protection?.checks?.some(check => indication(check.context)) ||
      [protection?.summary, protection?.full].some(source => source?.required_status_checks?.contexts?.some(indication)) ||
      (record && !equal(record.additional, additional))) {
    return blocked('additional-protection', [{ field: 'additional', expected: record?.additional ?? [], observed: additional }])
  }
  const observed = normalizeProtection(protection)
  if (observed === null || (record && !equal(normalizeProtection(record.protection), observed))) {
    return blocked('additional-protection', [{ field: 'protection', expected: 'preserved',
      observed: record?.protection?.summary ? 'changed' : 'missing-reference' }])
  }
  const localF6 = requiresF6(snapshot.project)
  const profile = op === 'restore' ? profileDifferences(effective) : adoptionDifferences(snapshot)
  if (record === null) {
    if (localF6 || requiresF6(ruleset)) return blocked('missing-record')
    if (op === 'check' && profile.length) return result('legacy', null, { differences: profile })
    if (op === 'check' || op === 'restore') return result('legacy')
  }
  if (op === 'restore' && localF6) return blocked('project')
  if (canWrite !== true || (op !== 'restore' && canPublish !== true)) return blocked('permission')
  const comparison = checkPolicy(expected, record ? { ...record, state: 'active' } : expected)
  if (!comparison.ok || expected.state !== 'active') return blocked('policy', comparison.differences)
  const previous = record === null ? ruleset : record?.previous
  if (profile.length) return blocked('baseline', profile)
  if (!compatible(previous, record ?? expected, actionsId, { restoring: op === 'restore' }) || requiresF6(previous)) {
    return blocked('baseline')
  }
  const upgraded = structuredClone(previous)
  checks(upgraded).push(...contexts.map(context => ({ context })))
  const before = equal(ruleset, previous)
  const after = equal(ruleset, upgraded)
  if (!before && !after) return blocked('concurrent-change')
  // Só na adesão, validar também as origens extras antes de propor ou gravar.
  if ((op === 'setup' || op === 'upgrade') && checks(effective).some(item =>
    Object.hasOwn(item, 'integration_id') && item.integration_id !== null &&
    (!Number.isSafeInteger(item.integration_id) || item.integration_id <= 0))) return blocked('baseline')
  if (record === null) return change('save', { ...expected, state: 'preparing', previous, additional, protection })
  if (!['active', 'preparing', 'restoring'].includes(record.state)) return blocked('state')
  if (record.state === 'active' && !after) return blocked('removed')
  if (op === 'restore') {
    if (record.state !== 'restoring') return change('save', { ...record, state: 'restoring' })
    return before ? change('clear', null) : change('replace', previous)
  }
  if (record.state === 'restoring') return blocked('restoring')
  if (issuerProven !== true) return blocked('issuer')
  if (record.state === 'preparing') {
    return before ? change('replace', upgraded) : change('save', { ...record, state: 'active' })
  }
  return cycleProven === true ? authorize('ready') : blocked('cycle')
}
