import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

test('AC6.5 · modelo padrão exige quality do GitHub Actions sem ativar F6', async t => {
  const url = new URL('../release-bootstrap/templates/github/ruleset.json', import.meta.url)
  const ruleset = JSON.parse(await readFile(url, 'utf8'))
  const checks = ruleset.rules
    .filter(rule => rule.type === 'required_status_checks')
    .flatMap(rule => rule.parameters.required_status_checks)

  assert.equal(ruleset.enforcement, 'active')
  assert.equal(checks.some(check => ['fabrica/review', 'fabrica/validation'].includes(check.context)), false)
  const quality = checks.filter(check => check.context === 'quality')
  assert.equal(quality.length, 1)
  assert.equal(quality[0].integration_id, 15368, 'quality deve exigir o GitHub Actions no modelo para GitHub.com')

  // GREEN · checkPolicy(expected, observed) conforme §14.4 e decideF6(op, snapshot)
  // pura → { status, effect, release }. Cada chamada autoriza no máximo um efeito
  // { type: 'save' | 'replace' | 'clear', value } ou null. Reavaliar após releitura.
  const { checkPolicy, decideF6, normalizeProtection, projectDifferences } = await import('../release-bootstrap/scripts/lib/f6-policy.mjs')
  const expected = {
    host: 'github.com', repositoryId: '42', branch: 'refs/heads/main',
    policyVersion: 1, state: 'active', strict: true, requirePullRequest: true, allowAutoMerge: true,
    requiredChecks: [
      { name: 'quality', origin: 'app:15368' },
      { name: 'fabrica/review', origin: 'user:202' },
      { name: 'fabrica/validation', origin: 'user:202' }
    ]
  }
  const extra = { name: 'audit', origin: 'app:303' }
  const observed = { ...expected, requiredChecks: [...expected.requiredChecks, extra] }
  assert.deepEqual(checkPolicy(expected, observed), { ok: true, differences: [] })
  const wrong = structuredClone(expected)
  wrong.requiredChecks[0].origin = 'app:999'
  for (const [field, value] of [
    ['requiredChecks', wrong.requiredChecks],
    ['requiredChecks', expected.requiredChecks.slice(0, 2)],
    ['state', 'preparing'], ['policyVersion', 2], ['repositoryId', '43'],
    ['host', 'git.example'], ['branch', 'refs/heads/dev'],
    ['strict', false], ['requirePullRequest', false], ['allowAutoMerge', false]
  ]) {
    const result = checkPolicy(expected, { ...expected, [field]: value })
    assert.equal(result.ok, false, field)
    assert.ok(result.differences.some(diff => diff.field === field && 'expected' in diff && 'observed' in diff), field)
  }

  const required = rule => rule.rules.find(item => item.type === 'required_status_checks')
    .parameters.required_status_checks
  const previous = structuredClone(ruleset)
  previous.conditions.ref_name.include = [expected.branch]
  required(previous).push({ context: 'audit', integration_id: 303 })
  const release = { workflow: true, token: 'absent', permission: 'unknown', manualProven: true, automaticProven: false }
  const initial = {
    expected, record: null, ruleset: previous, effective: previous, release,
    actionsId: 15368, issuerProven: true, canWrite: true, cycleProven: false
  }
  const decide = (op, snapshot) => decideF6(op, structuredClone(snapshot))
  const apply = (op, snapshot) => decide(op, { ...snapshot, apply: true })
  function noWrite(result, status) {
    assert.equal(result.status, status)
    assert.equal(result.effect, null)
  }
  noWrite(decide('check', initial), 'legacy')
  noWrite(decide('upgrade', initial), 'proposal')
  noWrite(apply('upgrade', { ...initial, canWrite: false }), 'blocked')
  const prepare = apply('upgrade', initial).effect
  assert.equal(prepare.type, 'save')
  assert.equal(prepare.value.state, 'preparing')
  assert.deepEqual(prepare.value.previous, previous)
  const pending = { ...initial, record: prepare.value }
  noWrite(decide('check', pending), 'blocked')
  noWrite(apply('upgrade', { ...pending, issuerProven: false }), 'blocked')
  const concurrent = structuredClone(previous)
  required(concurrent).push({ context: 'security' })
  noWrite(apply('upgrade', { ...pending, ruleset: concurrent, effective: concurrent }), 'blocked')

  const update = apply('upgrade', pending).effect
  assert.equal(update.type, 'replace')
  const upgraded = update.value
  assert.deepEqual(required(upgraded).map(item => item.context).sort(),
    ['audit', 'fabrica/review', 'fabrica/validation', 'quality'])
  for (const check of required(previous)) {
    assert.deepEqual(required(upgraded).find(item => item.context === check.context), check)
  }
  const partial = { ...pending, ruleset: upgraded }
  noWrite(decide('check', partial), 'blocked')
  const activate = apply('upgrade', { ...partial, effective: upgraded }).effect
  assert.equal(activate.type, 'save')
  assert.equal(checkPolicy(expected, activate.value).ok, true)
  const active = { ...partial, effective: upgraded, record: activate.value, cycleProven: true }
  noWrite(apply('upgrade', active), 'ready')
  const foreign = structuredClone(upgraded)
  required(foreign).find(item => item.context === 'quality').integration_id = 999
  noWrite(decide('check', { ...active, ruleset: foreign, effective: foreign }), 'blocked')
  noWrite(decide('check', { ...active, issuerProven: false }), 'blocked')
  noWrite(decide('check', { ...active, effective: previous }), 'blocked')
  noWrite(decide('check', { ...active, record: null }), 'blocked')

  // AC6.6 · A prova manual não comprova a geração automática pelo Release Please.
  for (const [changes, automatic] of [
    [{}, 'unavailable'],
    [{ token: 'present' }, 'unknown'],
    [{ token: 'present', permission: 'granted', automaticProven: true }, 'proven']
  ]) {
    const diagnosis = decide('check', { ...active, release: { ...release, ...changes } })
    noWrite(diagnosis, 'ready')
    assert.equal(diagnosis.release.manual, 'proven')
    assert.equal(diagnosis.release.automatic, automatic)
  }

  noWrite(decide('restore', active), 'proposal')
  const restore = apply('restore', active).effect
  assert.equal(restore.type, 'save')
  assert.equal(restore.value.state, 'restoring')
  const restoring = { ...active, record: restore.value }
  const undo = apply('restore', restoring).effect
  assert.equal(undo.type, 'replace')
  assert.deepEqual(undo.value, previous)
  const unconfirmed = { ...restoring, ruleset: undo.value }
  noWrite(apply('restore', unconfirmed), 'blocked')
  assert.equal(apply('restore', { ...unconfirmed, effective: previous }).effect.type, 'clear')

  assert.deepEqual(projectDifferences(previous, previous, expected, initial.actionsId), [])
  noWrite(decide('setup', initial), 'proposal')
  assert.equal(apply('setup', initial).effect.type, 'save')
  for (const op of ['setup', 'upgrade']) {
    for (const [origin, valid] of [
      [0, false], ['303', false], [1.5, false], [Number.MAX_SAFE_INTEGER + 1, false],
      [303, true], [null, true], [undefined, true]
    ]) {
      const label = origin === undefined ? 'ausente' : JSON.stringify(origin)
      await t.test('Q90.3 AC6.5 · ' + op + ' · audit com integration_id ' + label, () => {
        const rule = structuredClone(previous)
        const audit = required(rule).find(check => check.context === 'audit')
        if (origin === undefined) delete audit.integration_id
        else audit.integration_id = origin
        const snapshot = { ...initial, ruleset: rule, effective: rule }
        const proposal = decide(op, snapshot)
        const application = apply(op, snapshot)
        if (!valid) {
          const blocked = ['blocked', 'baseline', null]
          assert.deepEqual([proposal, application].map(({ status, reason, effect }) =>
            [status, reason, effect?.type ?? effect]), [blocked, blocked])
          return
        }
        noWrite(proposal, 'proposal')
        assert.equal(application.status, 'pending')
        assert.equal(application.effect.type, 'save')
        assert.equal(application.effect.value.state, 'preparing')
        assert.deepEqual(application.effect.value.previous, rule)
      })
    }
  }
  for (const change of [{ context: 'Quality' }, { integration_id: 999 }]) {
    const rule = structuredClone(previous)
    Object.assign(required(rule).find(check => check.context === 'quality'), change)
    noWrite(apply('setup', { ...initial, ruleset: rule, effective: rule }), 'blocked')
  }
  const collisions = [
    ['quality/Quality', 'Quality', 'setup'],
    ['audit/Audit', 'Audit', 'upgrade']
  ]
  for (const [name, context, op] of [
    ...collisions,
    ['nome em branco', '  ', 'setup'],
    ['nome não textual', 42, 'upgrade']
  ]) {
    const rule = structuredClone(previous)
    required(rule).push({ context, integration_id: 404 })
    await t.test('Q56 AC6.5 · projeto incompatível com ' + name, () => {
      assert.ok(projectDifferences(rule, rule, expected, initial.actionsId).length > 0, name)
    })
    for (const [phase, run] of [['proposta', decide], ['aplicação', apply]]) {
      await t.test('Q56 AC6.5 · ' + op + ' recusa ' + phase + ' com ' + name, () => {
        noWrite(run(op, { ...initial, ruleset: rule, effective: rule }), 'blocked')
      })
    }
  }

  await t.test('Q57 AC6.5 · decideF6 bloqueia proposta e aplicação quando só o projeto tem colisão', () => {
    const observed = []
    for (const [name, context, op] of collisions) {
      const project = structuredClone(previous)
      const snapshot = { ...initial, project }
      noWrite(decide(op, snapshot), 'proposal')
      assert.equal(apply(op, snapshot).effect.type, 'save')
      required(project).push({ context, integration_id: 404 })
      assert.equal(apply(op, { ...snapshot, canWrite: false }).reason, 'permission')
      for (const [phase, run] of [['proposta', decide], ['aplicação', apply]]) {
        const { status, effect } = run(op, snapshot)
        observed.push({ name, op, phase, status, effect: effect?.type ?? effect })
      }
    }
    assert.deepEqual(observed, collisions.flatMap(([name, , op]) => ['proposta', 'aplicação'].map(phase =>
      ({ name, op, phase, status: 'blocked', effect: null }))))
  })

  const user = { id: 41, login: 'fixture-user' }
  const withUsers = users => ({
    ...initial,
    protection: {
      summary: { enabled: true, required_status_checks: { contexts: [] }, restrictions: { users: [{ id: 41 }] } },
      full: { required_status_checks: { contexts: [], strict: true }, enforce_admins: { enabled: true },
        restrictions: { users } }
    }
  })
  await t.test('Q59 AC6.5/7 · proteção aceita usuário enriquecido e identidade adicional', () => {
    const snapshot = withUsers([user, { id: 42 }])
    for (const op of ['setup', 'upgrade']) {
      noWrite(decide(op, snapshot), 'proposal')
      const { status, effect } = apply(op, snapshot)
      assert.equal(status, 'pending')
      assert.equal(effect.type, 'save')
      assert.equal(effect.value.state, 'preparing')
      assert.deepEqual(effect.value.protection, snapshot.protection)
    }
  })

  await t.test('Q59 AC6.5/7 · usuário ausente, trocado ou contraditório bloqueia proposta e aplicação', () => {
    const observed = []
    const blocked = []
    for (const [name, users] of [
      ['ausente', []], ['trocado', [{ id: 42 }]], ['contraditório', [user, { ...user, login: 'other' }]]
    ]) {
      const snapshot = withUsers(users)
      for (const op of ['setup', 'upgrade']) {
        for (const [phase, run] of [['proposta', decide], ['aplicação', apply]]) {
          const { status, reason, effect } = run(op, snapshot)
          observed.push([name, op, phase, status, reason, effect?.type ?? effect])
          blocked.push([name, op, phase, 'blocked', 'additional-protection', null])
        }
      }
    }
    assert.deepEqual(observed, blocked)
  })

  for (const [label, users] of [['objeto', {}], ['id nulo', [{ id: null }]]]) {
    await t.test('Q99.8b AC6.5/7 · resumo e detalhe com users ilegível · ' + label, () => {
      const snapshot = withUsers(users)
      snapshot.protection.summary.restrictions.users = structuredClone(users)
      const observed = { normalized: normalizeProtection(snapshot.protection) !== null }
      const expected = { normalized: false }
      for (const op of ['setup', 'upgrade']) {
        for (const [phase, run] of [['proposta', decide], ['aplicação', apply]]) {
          const { status, reason, effect } = run(op, snapshot)
          observed[op + ' ' + phase] = [status, reason, effect?.type ?? effect]
          expected[op + ' ' + phase] = ['blocked', 'additional-protection', null]
        }
      }
      assert.deepEqual(observed, expected)
    })
  }

  await t.test('Q56 AC6.5 · restore autorizado preserva extras históricos audit/Audit', () => {
    const historical = structuredClone(restoring)
    const prior = historical.record.previous
    const index = required(prior).length
    for (const rule of [prior, historical.ruleset]) required(rule).splice(index, 0, { context: 'Audit', integration_id: 404 })
    historical.effective = historical.ruleset
    assert.deepEqual(apply('restore', historical).effect, { type: 'replace', value: prior })
    assert.deepEqual(apply('restore', { ...historical, project: prior }).effect, { type: 'replace', value: prior })
  })
})
