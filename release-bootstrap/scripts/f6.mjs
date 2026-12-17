import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { lstat, readFile, realpath, rename, unlink, writeFile } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual as equal, parseArgs } from 'node:util'
import { readBinding } from './lib/f6-binding.mjs'
import {
  checkPolicy, decideF6, normalizeProtection, projectDifferences, readableProtectionSources
} from './lib/f6-policy.mjs'

const contexts = ['fabrica/review', 'fabrica/validation']
const shaPattern = /^[a-f0-9]{40}$/

function requireFact(ok, reason) {
  if (!ok) throw new Error(reason)
}

async function location(root, policy) {
  const checkout = await realpath(root)
  const directory = await realpath(dirname(resolve(policy)))
  const path = join(directory, basename(policy))
  const rel = relative(checkout, path)
  requireFact((await lstat(checkout)).isDirectory() &&
    (isAbsolute(rel) || rel.startsWith('..' + sep)), 'policy-location')
  return { checkout, path }
}

async function readJSON(path) {
  const stat = await lstat(path).catch(error => {
    if (error.code !== 'ENOENT') throw error
  })
  if (!stat) return null
  requireFact(stat.isFile() && stat.nlink === 1, 'file')
  const data = JSON.parse(await readFile(path, 'utf8'))
  requireFact(data && typeof data === 'object' && !Array.isArray(data), 'json')
  return data
}

async function create(path, value) {
  await writeFile(path, JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o600, flush: true })
}

async function save(path, value, beforeRename) {
  const temporary = path + '.' + randomUUID()
  await create(temporary, value)
  try {
    if (beforeRename) await beforeRename()
    await rename(temporary, path)
  } catch (error) {
    await unlink(temporary)
    throw error
  }
}

// O gh usa a sessão existente. Nunca propagar stderr ou dados brutos no diagnóstico.
function github(endpoint, body) {
  const args = ['api', '--hostname', 'github.com', endpoint]
  if (body) args.push('--method', 'PUT', '--input', '-')
  return new Promise((resolve, reject) => {
    const child = execFile('gh', args, { shell: false, timeout: 20000, maxBuffer: 8388608 }, (error, stdout) => {
      if (error) return reject(new Error('gh'))
      try { resolve(JSON.parse(stdout)) } catch { reject(new Error('response')) }
    })
    child.stdin.on('error', reject)
    child.stdin.end(body ? JSON.stringify(body) : undefined)
  })
}

async function pages(get, url, key) {
  const rows = []
  for (let page = 1; page <= 100; page++) {
    const data = await get(url + (url.includes('?') ? '&' : '?') + 'per_page=100&page=' + page)
    const batch = key ? data[key] : data
    requireFact(Array.isArray(batch), 'pagination')
    rows.push(...batch)
    if (batch.length < 100) {
      requireFact(data.total_count == null || rows.length === data.total_count, 'incomplete')
      return rows
    }
  }
  throw new Error('pagination')
}

async function releaseInfo(get, proofs) {
  // Uma entrada ilegível invalida só a lista correspondente, mesmo após um acerto.
  async function metadata(key, fields) {
    const items = await pages(get, '/actions/' + key, key).catch(() => null)
    return items?.every(item => fields.every(field =>
      typeof item?.[field] === 'string' && item[field].trim())) ? items : null
  }
  const workflows = await metadata('workflows', ['path', 'state'])
  const secrets = await metadata('secrets', ['name'])
  const workflow = workflows?.some(item => item.path === '.github/workflows/release-please.yml' &&
    item.state === 'active') ?? 'unknown'
  return {
    workflow,
    token: secrets === null ? 'unknown' : secrets.some(item => item.name === 'RELEASE_PLEASE_TOKEN') ? 'present' : 'absent',
    permission: ['granted', 'denied'].includes(proofs?.permission) ? proofs.permission : 'unknown',
    automaticProven: proofs?.automatic === true,
    manualProven: proofs?.manual === true
  }
}

async function issuer(get, sha, user, now) {
  if (!shaPattern.test(sha)) return null
  const statuses = await pages(get, '/commits/' + sha + '/statuses')
  const checks = await pages(get, '/commits/' + sha + '/check-runs?filter=latest', 'check_runs')
  // Verificar colisões em todas as páginas antes de selecionar o último status.
  if (statuses.some(({ context }) => {
    const name = context.toLowerCase()
    return !name || name === 'quality' || (contexts.includes(name) && context !== name)
  }) || checks.some(item => contexts.includes(item.name.toLowerCase()))) return null
  const quality = checks.filter(item => item.name.toLowerCase() === 'quality')
  const recent = date => now >= Date.parse(date) && now - Date.parse(date) <= 7 * 86400000
  const actions = quality.length === 1 && quality[0].name === 'quality' &&
    quality[0].app?.slug === 'github-actions' && quality[0].app.id === 15368 &&
    quality[0].head_sha === sha && quality[0].conclusion === 'success' && recent(quality[0].completed_at)
  const entries = contexts.map(name => {
    // /statuses retorna primeiro a entrada mais recente de cada contexto.
    const latest = statuses.find(item => item.context === name)
    const id = latest?.creator?.id
    const origin = Number.isSafeInteger(id) && id > 0 ? 'user:' + id : null
    return { name, origin, proven: id === user && latest.state === 'success' && recent(latest.created_at) }
  })
  return { actions, entries }
}

function normalizeRules(rules) {
  return rules.map(({ ruleset_id, ruleset_source, ruleset_source_type, ...rule }) => {
    if (rule.type === 'required_status_checks') {
      const checks = rule.parameters.required_status_checks
      for (const check of checks) if (check.integration_id === null) delete check.integration_id
      // A decisão acrescenta o par ao fim da lista, na ordem dos contextos.
      checks.sort((a, b) => contexts.indexOf(a.context) - contexts.indexOf(b.context) ||
        a.context.localeCompare(b.context))
    }
    return rule
  }).sort((a, b) => a.type.localeCompare(b.type))
}

class ProtectionError extends Error {}

// O resumo da branch não substitui a proteção clássica. Conservar as duas
// leituras na referência privada, inclusive controles fora da projeção v1.
async function inspectProtection(get, ref, summary) {
  requireFact(typeof summary?.enabled === 'boolean', 'additional-protection')
  const full = summary.enabled ? await get('/branches/' + ref + '/protection') : null
  function controls({ url, required_status_checks: status, ...rest }) {
    // Preservar a projeção do transporte sem descartar campos do histórico.
    if (Array.isArray(status?.checks)) {
      status = { ...status, checks: status.checks.map(({ context, app_id }) => ({ context, app_id })) }
    }
    return { ...rest, required_status_checks: status }
  }
  const sources = { summary: controls(summary), full: full && controls(full) }
  const protection = normalizeProtection(sources)
  if (!protection) {
    throw new ProtectionError(readableProtectionSources(sources)
      ? 'additional-protection' : 'additional-protection-unavailable')
  }
  return { protection, additional: protection.summary.required_status_checks.contexts }
}

async function inspect(repo, checkout, path, api, now) {
  const record = await readJSON(path)
  const get = suffix => api('repos/' + repo + suffix)
  const target = await get('')
  const user = await api('user')
  requireFact(target.full_name?.toLowerCase() === repo.toLowerCase() && Number.isSafeInteger(target.id) &&
    target.id > 0 && Number.isSafeInteger(user.id) && user.id > 0 && target.default_branch, 'target')
  const branch = 'refs/heads/' + target.default_branch
  const expected = {
    host: 'github.com', repositoryId: String(target.id), branch, policyVersion: 1, state: 'active',
    strict: true, requirePullRequest: true, allowAutoMerge: true,
    requiredChecks: [{ name: 'quality', origin: 'app:15368' },
      ...contexts.map(name => ({ name, origin: 'user:' + user.id }))]
  }
  const ref = encodeURIComponent(target.default_branch)
  const branchInfo = await get('/branches/' + ref)
  requireFact(branchInfo.name === target.default_branch && branchInfo.protected === true &&
    shaPattern.test(branchInfo.commit?.sha), 'branch')
  const { protection, additional } = await inspectProtection(get, ref, branchInfo.protection).catch(error => {
    const failure = error instanceof ProtectionError ? error : new ProtectionError('additional-protection-unavailable')
    failure.target = { host: expected.host, repositoryId: expected.repositoryId, branch }
    throw failure
  })
  const effective = await pages(get, '/rules/branches/' + ref)
  const ids = new Set(effective.map(rule => rule.ruleset_id))
  requireFact(ids.size === 1 && effective.every(rule => rule.ruleset_source_type === 'Repository' &&
    rule.ruleset_source === target.full_name && Number.isSafeInteger(rule.ruleset_id)), 'ruleset-source')
  const [id] = ids
  const remote = structuredClone(await get('/rulesets/' + id))
  requireFact(remote.id === id && remote.source_type === 'Repository' && remote.source === target.full_name &&
    Array.isArray(remote.bypass_actors), 'ruleset')
  const { name, enforcement, conditions, bypass_actors, rules, target: scope } = remote
  const ruleset = { id, name, target: scope, enforcement, conditions, bypass_actors, rules: normalizeRules(rules) }
  const applied = { ...ruleset, rules: normalizeRules(structuredClone(effective)) }
  const pulls = await pages(get, '/pulls?state=open&base=' + ref)
  const pr = pulls[0]
  const conflict = pulls.length > 1 || !!pr && (pr.auto_merge !== null || pr.head?.repo?.id !== target.id ||
    !shaPattern.test(pr.head.sha) || pr.base?.ref !== target.default_branch)
  const sha = pr?.head?.sha ?? record?.proofs?.headSha
  const issuerEvidence = await issuer(get, sha, user.id, now()).catch(() => null)
  const issuerProven = issuerEvidence?.actions === true && issuerEvidence.entries.every(item => item.proven)
  const release = await releaseInfo(get, record?.proofs)
  // Incluir mudanças locais ocorridas durante a releitura remota pós-limpeza.
  const project = await readJSON(join(checkout, '.github', 'ruleset.json'))
  const differences = projectDifferences(project, applied, expected, 15368)
  return {
    expected, record, binding: readBinding(checkout, expected, path),
    ruleset, effective: applied, release, actionsId: 15368, issuerProven, issuerEvidence,
    cycleProven: record?.state === 'active' && record.proofs?.cycle === true,
    canWrite: target.permissions?.admin === true, canPublish: target.permissions?.push === true,
    autoMerge: target.allow_auto_merge === true, allowSquashMerge: target.allow_squash_merge !== false,
    internal: target.fork === false,
    project, differences, projectOK: !differences.length, conflict, sha, prNumber: pr?.number, draft: pr?.draft, additional,
    protection,
    baseSha: branchInfo.commit?.sha
  }
}

function evaluate(op, snapshot) {
  const decision = decideF6(op, snapshot)
  if (decision.status === 'legacy') return decision
  const { autoMerge, projectOK, conflict, draft, record, internal } = snapshot
  const reason = conflict ? 'pull-requests' : !internal ? 'fork' : op === 'restore' ? null :
    !autoMerge ? 'allowAutoMerge' : !projectOK ? 'project' :
      record?.state === 'preparing' && draft !== true ? 'draft' : null
  return reason ? { ...decision, status: 'blocked', reason, effect: null } : decision
}

function report(snapshot, decision) {
  const { expected, record, ruleset, effective, issuerProven, canWrite, release, autoMerge, projectOK } = snapshot
  const required = effective.rules.find(item => item.type === 'required_status_checks')?.parameters
  // A regra exige o nome. A autoria na ponta é avaliada separadamente em issuer.
  const configuredOrigin = name => contexts.includes(name)
    ? record?.requiredChecks?.find(item => item.name === name)?.origin ?? null : null
  const observed = {
    ...expected, state: record?.state ?? null, allowAutoMerge: autoMerge,
    strict: required?.strict_required_status_checks_policy, requirePullRequest: effective.rules.some(item => item.type === 'pull_request'),
    requiredChecks: (required?.required_status_checks ?? []).map(check => ({
      name: check.context, origin: check.integration_id != null ? 'app:' + check.integration_id : configuredOrigin(check.context)
    }))
  }
  const { effect, ...summary } = decision
  return {
    ...summary, expected, observed, differences: [...snapshot.differences, ...(decision.differences ?? []), ...checkPolicy(expected, observed).differences],
    protection: { rule: ruleset.id, projectOK, canWrite, canPublish: snapshot.canPublish, cycleProven: snapshot.cycleProven,
      bypasses: ruleset.bypass_actors.length, branchChecks: snapshot.additional, pr: snapshot.prNumber },
    issuer: issuerProven ? 'proven' : 'verify-head-and-creator',
    issuerEvidence: snapshot.issuerEvidence,
    releaseEvidence: release,
    next: decision.status === 'restored' ? 'retire-issuer' :
      decision.status === 'ready' ? 'verify-before-ship' : decision.status === 'legacy' ? 'keep-legacy' :
      decision.status === 'proposal' ? 'review-before-apply' : 'suspend-and-reconcile',
    releaseNext: { automatic: 'verify-release-please-run', manual: 'verify-manual-run' }
  }
}

// Objetos em ordem canônica, listas na ordem da política normalizada.
function hash(value) {
  const json = JSON.stringify(value, (_, item) => item && typeof item === 'object' && !Array.isArray(item)
    ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item)
  return createHash('sha256').update(json).digest('hex')
}

function absent(pid) {
  if (!Number.isSafeInteger(pid) || pid <= 0) return false
  try { process.kill(pid, 0) } catch (error) { return error.code === 'ESRCH' }
  return false
}

// Uma queda durante a própria retomada também pode deixar a exclusão
// transitória no disco. Disputar o mesmo sucessor por criação exclusiva,
// sem apagar o marcador antigo antes de confirmar a nova autorização.
async function resumeGuard(lock, apply) {
  const stale = []
  let path = lock + '.resume'
  for (;;) {
    const writer = await readJSON(path).catch(() => ({}))
    if (!writer) {
      const owner = { pid: process.pid, id: randomUUID() }
      if (apply) await create(path, owner)
      return { path, stale, owner }
    }
    if (writer.pid === process.pid || !absent(writer.pid) || !writer.id || stale.includes(path)) return null
    stale.push(path)
    path = lock + '.resume.' + hash(writer)
  }
}

function blocked(reason) {
  return { status: 'blocked', reason, next: reason.startsWith('proposal') ? 'review-new-proposal' :
    reason === 'busy' ? 'wait-for-writer' : 'suspend-and-reconcile' }
}

function after(snapshot, { type, value }) {
  return type === 'replace' ? { ...snapshot, ruleset: value, effective: value } : { ...snapshot, record: value }
}

// Na retomada só aceitar fronteiras da transição autorizada, inclusive a última
// sem adesão. A referência restaurável não depende da existência desse arquivo.
function boundary({ expected, record, ruleset, protection }) {
  return hash({ expected, record, ruleset, protection })
}

function matchesBoundary(snapshot, { reference, boundaries }) {
  const historical = reference?.protection
  if (!Array.isArray(boundaries) || !equal(normalizeProtection(historical), snapshot.protection)) return false
  // A base v1 usava a apresentação gravada. Só ela pode recompor a leitura
  // equivalente no hash, mantendo o registro real, inclusive após a limpeza.
  return boundaries.includes(boundary(snapshot)) ||
    boundaries.includes(boundary({ ...snapshot, protection: historical }))
}

function restored(snapshot, reference, decision) {
  return decision.status === 'legacy' && evaluate('check', snapshot).status === 'legacy' &&
    reference?.state === 'restoring' &&
    evaluate('restore', { ...snapshot, record: reference, apply: true }).effect?.type === 'clear'
}

// A preparação confirmada pode aguardar o primeiro status sem reter o escritor.
function confirmed(snapshot, decision) {
  if (snapshot.record?.state === 'active') return decision.status === 'ready' || decision.reason === 'cycle'
  if (snapshot.record?.state !== 'preparing' || !equal(snapshot.record.previous, snapshot.ruleset)) return false
  const check = decideF6('upgrade', snapshot)
  return snapshot.projectOK && snapshot.autoMerge && !snapshot.conflict && snapshot.internal &&
    (check.reason === 'issuer' || check.status === 'proposal')
}

// Após liberar a reserva, só esta fronteira autoriza concluir a limpeza.
function cleanupMarker(target, { record, ruleset, protection }, id) {
  return { id, digest: hash({ target, record, ruleset, protection }) }
}

function reservationFor(plan, { id, pid }) {
  const { op, target } = plan.result.proposal
  return { id, op, pid, target, reference: plan.reference, boundaries: plan.boundaries }
}

function acquisitionFor({ id, op, pid, target }, proposal) {
  return { id, op, pid, digest: hash({ id, op, pid, target, proposal }) }
}

function pendingTransition(op) {
  return blocked(op === 'restore' ? 'restore-pending' : 'reconciliation-pending')
}

function acquisitionBlock(op, acquisition, resume) {
  if (!absent(acquisition.pid)) return blocked('busy')
  if (!resume || acquisition.op !== op) return pendingTransition(op)
}

function propose(op, destination, snapshot, reservation, resume = false) {
  const { binding } = snapshot
  const acquisition = binding.value?.acquisition
  if (!acquisition) return transitionPlan(op, destination, snapshot, reservation, resume)
  const refusal = acquisitionBlock(op, acquisition, resume)
  if (refusal) return { result: refusal }
  const pending = { result: pendingTransition(op) }

  // Reconstituir a autorização que originou a aquisição. A nova proposta
  // inclui a leitura real, inclusive a presença ou ausência da reserva.
  const original = { ...snapshot, binding: { ...binding, value: null } }
  const plan = transitionPlan(op, destination, original, null)
  if (!plan.effects) return pending
  const expected = reservationFor(plan, acquisition)
  if (!equal(acquisition, acquisitionFor(expected, plan.result.digest)) ||
      (reservation && !equal(reservation, expected))) return pending
  const { proposal } = plan.result
  proposal.reservationId = expected.id
  proposal.delta.binding = { ...proposal.delta.binding, ...binding, create: false, normalize: true }
  proposal.delta.releaseReservation = true
  plan.result.digest = hash({ proposal, snapshot, reservation, effects: plan.effects })
  return { ...plan, acquisitionLock: expected }
}

function transitionPlan(op, destination, snapshot, reservation, resume = false) {
  const { host, repositoryId, branch } = snapshot.expected
  const target = { ...destination, host, repositoryId, branch, rule: snapshot.ruleset.id }
  const decision = evaluate(op, snapshot)
  const result = report(snapshot, decision)
  const { binding, record } = snapshot
  const marker = binding.value?.cleanup
  if (!reservation && resume && !marker) return { result: blocked('missing-reservation') }
  if (marker) {
    if (op !== 'restore' || !resume || record || decision.status !== 'legacy' ||
        evaluate('check', snapshot).status !== 'legacy' ||
        !equal(marker, cleanupMarker(target, snapshot, reservation?.id ?? marker.id))) {
      return { result: blocked('restore-pending') }
    }
  } else if (binding.value && !record && !reservation) {
    return { result: blocked('reconciliation-pending') }
  }
  if (reservation) {
    if (!equal(target, reservation.target) || !matchesBoundary(snapshot, reservation)) {
      return { result: blocked(op === 'restore' ? 'restore-pending' : 'reconciliation-pending') }
    }
  }
  // Simular apenas o delta. Cada efeito será decidido de novo com dados reais.
  let current = { ...snapshot, apply: true }
  const effects = []
  const boundaries = [boundary(current)]
  while (effects.length < 3) {
    const { effect } = evaluate(op, current)
    if (!effect) break
    effects.push(effect)
    current = after(current, effect)
    boundaries.push(boundary(current))
    if (effect.type === 'clear') break
  }
  if (!effects.length && reservation) {
    if (op === 'restore' ? !restored(snapshot, reservation.reference, decision) : !confirmed(snapshot, decision)) {
      return { result: blocked(op === 'restore' ? 'restore-pending' : 'reconciliation-pending') }
    }
  } else if (!effects.length && !marker) {
    // Adesão v1 anterior ao vínculo: propor só sua inclusão, sem regravar a política.
    const migrate = !binding.value && op !== 'check' && op !== 'restore' && confirmed(snapshot, decision)
    if (!migrate) return { result }
  }
  const reference = reservation?.reference ?? effects.find(effect => effect.type === 'save')?.value ?? snapshot.record
  const delta = {
    binding: { ...binding, create: binding.value === null, markAfterRestore: op === 'restore' && !marker,
      removeAfterRestore: op === 'restore' },
    local: effects.filter(step => step.type !== 'replace').map(step => step.value?.state ?? 'clear'),
    remote: effects.find(step => step.type === 'replace')?.value ?? null,
    releaseReservation: !!reservation
  }
  const proposal = { op, target, delta, reservationId: reservation?.id ?? marker?.id, effective: snapshot.effective,
    additional: snapshot.additional, previous: reference?.previous }
  const digest = hash({ proposal, snapshot, reservation, effects })
  delete result.reason
  return { effects, reference, boundaries, result: { ...result, status: 'proposal', next: 'review-before-apply', proposal, digest } }
}

// Comparar a referência privada antes de cada efeito e após a liberação do lock.
function verifyBinding({ checkout, path }, { expected, binding }) {
  requireFact(equal(readBinding(checkout, expected, path), binding), 'concurrent-change')
}

async function verifyWriter(destination, snapshot, guard, lock, reservation) {
  requireFact(equal(await readJSON(guard.path), guard.owner) && equal(await readJSON(lock), reservation) &&
    equal(await readJSON(destination.path), snapshot.record) &&
    equal(await readJSON(join(destination.checkout, '.github', 'ruleset.json')), snapshot.project), 'concurrent-change')
  verifyBinding(destination, snapshot)
}

async function finishRestore(destination, snapshot, lock, guard) {
  requireFact(snapshot.binding.value?.cleanup && equal(await readJSON(guard.path), guard.owner) &&
    !await readJSON(destination.path) && !await readJSON(lock),
    'restore-pending')
  verifyBinding(destination, snapshot)
  await unlink(snapshot.binding.file)
  verifyBinding(destination, { ...snapshot, binding: { ...snapshot.binding, value: null } })
  return report(snapshot, { ...evaluate('restore', snapshot), status: 'restored' })
}

async function execute(op, destination, api, read, snapshot, effects, lock, reservation, guard) {
  const { repo, path } = destination
  const { binding } = snapshot
  requireFact(equal(await readJSON(lock), reservation) && equal(await readJSON(path), snapshot.record),
    'concurrent-change')
  verifyBinding(destination, snapshot)
  if (!binding.value) {
    await create(binding.file, { path })
    binding.value = { path }
    verifyBinding(destination, snapshot)
  }
  // A primeira leitura sob exclusão já reconstruiu a proposta autorizada.
  for (const [index, effect] of effects.entries()) {
    const { type, value } = effect
    requireFact((index === 0 || equal(snapshot, await read())) && equal(await readJSON(lock), reservation) &&
      equal(await readJSON(path), snapshot.record) &&
      equal(evaluate(op, { ...snapshot, apply: true }).effect, effect), 'concurrent-change')
    verifyBinding(destination, snapshot)
    if (type === 'save') await save(path, value)
    if (type === 'clear') await unlink(path)
    if (type === 'replace') {
      const { id, ...body } = value
      await api('repos/' + repo + '/rulesets/' + id, body)
    }
    const wanted = after(snapshot, effect)
    snapshot = await read()
    requireFact(equal(snapshot.binding, binding) && equal(snapshot.expected, wanted.expected) && equal(snapshot.record, wanted.record) &&
      equal(snapshot.ruleset, wanted.ruleset) && equal(snapshot.effective, wanted.ruleset) &&
      equal(snapshot.protection, wanted.protection) && equal(snapshot.project, wanted.project) &&
      snapshot.baseSha === wanted.baseSha && snapshot.prNumber === wanted.prNumber &&
      snapshot.draft === wanted.draft && (!snapshot.prNumber || snapshot.sha === wanted.sha) &&
      snapshot.canWrite && !snapshot.conflict && snapshot.internal, 'unconfirmed')
  }
  const decision = evaluate(op, snapshot)
  requireFact(equal(await readJSON(path), snapshot.record) && equal(await readJSON(lock), reservation), 'concurrent-change')
  verifyBinding(destination, snapshot)
  if (op === 'restore') {
    requireFact(restored(snapshot, reservation.reference, decision), 'unconfirmed')
    const cleanup = cleanupMarker(reservation.target, snapshot, reservation.id)
    if (!binding.value.cleanup) {
      const value = { path, cleanup }
      await save(binding.file, value, () => verifyBinding(destination, snapshot))
      snapshot = { ...snapshot, binding: { file: binding.file, value } }
    }
    requireFact(equal(snapshot.binding.value.cleanup, cleanup) && equal(await readJSON(guard.path), guard.owner) && !await readJSON(path) &&
      equal(await readJSON(lock), reservation), 'restore-pending')
    verifyBinding(destination, snapshot)
    await unlink(lock)
    return finishRestore(destination, snapshot, lock, guard)
  }
  requireFact(confirmed(snapshot, decision), 'unconfirmed')
  await unlink(lock)
  return report(snapshot, decision)
}

// Copiar só na saída: digest, efeitos e retomada dependem das regras originais.
function publicReport(value) {
  if (Array.isArray(value)) return value.map(publicReport)
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(Object.entries(value).map(([key, item]) => {
    if (key === 'required_reviewers') return [key, Array.isArray(item) ? item.length : null]
    return [key, publicReport(item)]
  }))
}

// Transporte e relógio substituíveis para ensaio local sem acesso ao GitHub.
export async function runF6(args, api = github, now = Date.now) {
  return publicReport(await runTransition(args, api, now))
}

async function runTransition(args, api, now) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
    repo: { type: 'string' }, root: { type: 'string' }, policy: { type: 'string' }, apply: { type: 'boolean' },
    proposal: { type: 'string' }, resume: { type: 'boolean' }
  } })
  const [op] = positionals
  const { repo, root, policy, apply, proposal, resume } = values
  requireFact(positionals.length === 1 && ['check', 'setup', 'upgrade', 'restore'].includes(op) &&
    root && policy && /^[\w-]+\/[\w.-]+$/.test(repo) && !['.', '..'].includes(repo.split('/')[1]) &&
    !(op === 'check' && (apply || resume)), 'arguments')
  const { checkout, path } = await location(root, policy)
  const destination = { repo, checkout, path }
  const lock = path + '.lock'
  const read = () => inspect(repo, checkout, path, api, now)
  let reservation, guard
  const pending = () => blocked(reservation?.op === 'restore' ? 'restore-pending' : 'reconciliation-pending')
  try {
    if (process.env.FABRICA_POLICY !== undefined) {
      const configured = process.env.FABRICA_POLICY
      if (!isAbsolute(configured) || (await location(checkout, configured)).path !== path) {
        return blocked('reconciliation-pending')
      }
    }
    reservation = await readJSON(lock).catch(() => ({}))
    if (reservation) {
      if (!absent(reservation.pid)) return blocked('busy')
      if (!resume || op !== reservation.op || !reservation.id ||
          Object.keys(destination).some(key => reservation.target?.[key] !== destination[key])) return pending()
      // A aquisição ainda exige validar a nova proposta antes de escrever a guarda.
      if (!readBinding(checkout, reservation.target, path).value?.acquisition) {
        guard = await resumeGuard(lock, apply)
        if (!guard || !equal(reservation, await readJSON(lock)) || !absent(reservation.pid)) return blocked('busy')
      }
    }
    if (resume && !guard && !await resumeGuard(lock, false)) return blocked('busy')

    let snapshot = await read()
    if (!equal(reservation, await readJSON(lock))) return blocked('busy')
    if (!equal(snapshot.record, await readJSON(path))) return reservation ? pending() : blocked('concurrent-change')
    const plan = propose(op, destination, snapshot, reservation, resume)
    if (!apply || !plan.effects) return plan.result
    if (!proposal) return blocked('proposal-missing')
    if (!/^[a-f0-9]{64}$/.test(proposal)) return blocked('proposal-invalid')
    if (proposal !== plan.result.digest) return blocked('proposal-mismatch')

    // A guarda serializa a preparação. Só o vínculo torna a aquisição
    // visível ao Ship antes de existir a reserva durável.
    if (!guard) guard = await resumeGuard(lock, true)
    if (!guard || !equal(await readJSON(lock), reservation)) return blocked('busy')
    const verify = () => verifyWriter(destination, snapshot, guard, lock, reservation)
    if (resume && (!reservation || plan.acquisitionLock)) {
      snapshot = await read()
      if (!equal(await readJSON(lock), reservation)) return blocked('busy')
      const renewed = propose(op, destination, snapshot, reservation, true).result
      if (renewed.reason === 'busy') return renewed
      if (renewed.digest !== proposal) return blocked('proposal-mismatch')
    }
    await verify()
    if (!reservation && (!resume || plan.acquisitionLock)) {
      const { binding: prior, expected, record } = snapshot
      const next = plan.acquisitionLock ?? reservationFor(plan, { id: randomUUID(), pid: process.pid })
      if (!prior.value) {
        const value = { path, acquisition: acquisitionFor(next, proposal) }
        await create(prior.file, value)
        snapshot = { ...snapshot, binding: { file: prior.file, value } }
        await verify()
      }
      const acquired = snapshot.binding
      reservation = next
      await create(lock, reservation)
      await verify()
      snapshot = await read()
      await verify()
      if (!equal(snapshot.binding, acquired) || snapshot.ruleset.id !== reservation.target.rule) return pending()
      // Descontar apenas a criação própria, jamais a aquisição retomada.
      const observed = prior.value ? snapshot : { ...snapshot, binding: prior }
      const checked = propose(op, destination, observed, null, resume).result
      if (checked.reason === 'busy') return checked
      if (checked.digest !== proposal) {
        // A posse atual não comprova que o alvo, o emissor e a política continuam os autorizados.
        if (!equal(snapshot.expected, expected) || !equal(snapshot.record, record)) return pending()
        // Falhas de consulta opcionais no diagnóstico não provam divergência.
        if (resume || snapshot.conflict || !equal(snapshot.ruleset, snapshot.effective) ||
            (shaPattern.test(snapshot.sha) && !snapshot.issuerEvidence) ||
            snapshot.release.workflow === 'unknown' || snapshot.release.token === 'unknown') return pending()
        await verify()
        await unlink(lock)
        reservation = null
        if (!prior.value) {
          await verify()
          await unlink(acquired.file)
        }
        return blocked('proposal-mismatch')
      }
    }
    if (snapshot.binding.value?.acquisition) {
      if (resume && !absent(reservation.pid)) return blocked('busy')
      if (!matchesBoundary(snapshot, reservation)) return pending()
      // Até a troca atômica, a reserva mantém o PID da aquisição.
      const value = { path }
      await save(snapshot.binding.file, value, verify)
      snapshot = { ...snapshot, binding: { ...snapshot.binding, value } }
      await verify()
    }
    if (resume && reservation) {
      const claimed = { ...reservation, pid: process.pid, boundaries: plan.boundaries }
      await save(lock, claimed, verify)
      reservation = claimed
    }
    const result = reservation
      ? await execute(op, destination, api, read, snapshot, plan.effects, lock, reservation, guard)
      : await finishRestore(destination, snapshot, lock, guard)
    for (const path of guard.stale.reverse()) await unlink(path)
    return result
  } catch (error) {
    if (error.code === 'EEXIST') return blocked('busy')
    if (!reservation && error instanceof ProtectionError) {
      if (op !== 'setup' && op !== 'upgrade') return blocked('additional-protection-unavailable')
      // Sem proteção confirmada, o vínculo só pode justificar um bloqueio prioritário.
      let value
      try { value = readBinding(checkout, error.target, path).value } catch { return blocked(error.message) }
      if (value?.cleanup) return blocked('restore-pending')
      if (value?.acquisition) return acquisitionBlock(op, value.acquisition, resume) ?? blocked(error.message)
      return blocked(error.message)
    }
    return reservation ? pending() : blocked('verify-inputs-access-and-reconcile')
  } finally {
    if (apply && guard && equal(await readJSON(guard.path).catch(() => null), guard.owner)) await unlink(guard.path)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = await runF6(process.argv.slice(2))
    console.log(JSON.stringify(result))
    if (result.status === 'blocked') process.exitCode = 1
  } catch {
    console.error(JSON.stringify({ status: 'blocked', next: 'verify-inputs-access-and-reconcile' }))
    process.exitCode = 1
  }
}
