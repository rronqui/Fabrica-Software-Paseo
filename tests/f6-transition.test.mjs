import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import fs from 'node:fs/promises'
import { syncBuiltinESMExports } from 'node:module'
import os, { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { decideF6 } from '../release-bootstrap/scripts/lib/f6-policy.mjs'
import { branchA, call, cli, fixture } from './ship-run.test.mjs'
import { failReceiptOnce, latestStates, payload, reads, receipt, resume, review, revoke, scenario, url, writes }
  from './f6-publication.test.mjs'

// Executado no filho após instalar o transporte de ship-run. Um objeto comum
// conserva grafias distintas em qualquer SO. Só saem nomes filtráveis e flags.
async function observeEnvironment() {
  const { default: child } = await import('node:child_process')
  const { syncBuiltinESMExports } = await import('node:module')
  const { writeSync } = await import('node:fs')
  const names = ['Gh_Token', 'github_token', 'GH_Enterprise_Token', 'Github_ENTERPRISE_TOKEN']
  if (process.env.FABRICA_POLICY) names.push('Fabrica_Proof', 'fabrica_policy')
  const markers = { GH_TOKEN_EXTRA: 'controle' }
  for (const name of names) {
    const key = name.toUpperCase()
    markers[key] = process.env[key] ?? 'controle-' + key
    markers[name] = 'controle-' + name
  }
  process.env = { ...process.env, ...markers }
  const intact = env => Object.entries(markers).every(([k, v]) => env[k] === v)
  const seen = { initial: false, adapter: false, gh: false, preserved: true }
  const leaked = new Set()
  for (const method of ['execFileSync', 'spawnSync']) {
    const simulated = child[method]
    child[method] = (command, args, options) => {
      const env = options?.env ?? process.env
      if (command === 'git') {
        if (args[0] === 'rev-parse' && args[1] === '--show-toplevel') seen.initial = true
        if (args[0] === 'ls-tree') seen.adapter = true
        seen.preserved &&= env.GH_TOKEN_EXTRA === markers.GH_TOKEN_EXTRA
        for (const name of Object.keys(env)) {
          if (names.some(key => key.toUpperCase() === name.toUpperCase())) leaked.add(name)
        }
      }
      if (command === 'gh') {
        seen.gh = true
        seen.preserved &&= intact(env)
      }
      return simulated(command, args, options)
    }
  }
  syncBuiltinESMExports()
  process.on('exit', () => writeSync(1, '\n' + JSON.stringify({ ...seen, coordinator: intact(process.env), leaked: [...leaked] })))
  await import(process.argv[1])
}

test('Q112a AC6.2/7 · ambiente do Git inicial e do adaptador em ship e reconcile', t => {
  const leaks = {}
  for (const command of ['ship', 'reconcile']) for (const policy of [true, false]) {
    const { root, env, remote, trees } = scenario(t, { direct: true })
    const result = spawnSync(process.execPath, [
      '--import', new URL('./ship-run.test.mjs', import.meta.url).href,
      '--input-type=module', '-e', '(' + observeEnvironment.toString() + ')()',
      new URL('../ship/bin/ship.mjs', import.meta.url).href, command, command === 'ship' ? 'Ajustar' : url,
    ], { cwd: root, encoding: 'utf8', env: {
      HOME: tmpdir(), USERPROFILE: tmpdir(), TEMP: tmpdir(), TMP: tmpdir(),
      ...(policy ? env : { GH_HOST: env.GH_HOST }),
      SHIP_RUN_DOUBLE: JSON.stringify({ branch: branchA, remote, trees }),
    } })
    if (result.error) throw result.error
    const { leaked, ...seen } = JSON.parse(result.stdout.trim().split('\n').at(-1))
    assert.equal(result.status, policy ? 0 : 1, command)
    assert.deepEqual(seen, { initial: true, adapter: policy, gh: true, preserved: true, coordinator: true })
    if (leaked.length) leaks[command + (policy ? ' com política' : ' sem política')] = leaked
  }
  assert.deepEqual(leaks, {})
})

function afterRequest(t, change, uncertain = false) {
  const setup = scenario(t, { direct: true })
  const { remote, run, privateDir } = setup
  if (uncertain) {
    let armed = false
    Object.defineProperty(remote.session, 'armed', {
      get: () => armed,
      set(value) {
        armed = value
        if (value) throw Error('Resposta perdida após o pedido')
      },
    })
  }
  let observed = 0
  remote.pullResponse = pr => {
    if (!pr.auto_merge) return pr
    // O simulador compartilha o repositório dos dois lados. Variar só um lado.
    const copy = structuredClone(pr)
    copy.head.repo = { ...copy.head.repo }
    return change(copy, ++observed, setup, pr)
  }
  const result = run()
  const current = receipt(privateDir)
  const requests = result.calls.filter(args => args.includes('--auto'))
  assert.equal(requests.length, 1)
  assert.ok(observed > 0)
  assert.deepEqual(current.actions.filter(a => a.operation === 'merge').map(a => a.answered), [!uncertain])
  const disarmed = current.actions.some(a => a.operation === 'disable' && a.confirmed)
  assert.equal(current.merge, !disarmed)
  const after = result.calls.slice(result.calls.indexOf(requests[0]) + 1)
  return { ...setup, result, current, after, disables: after.filter(args => args.includes('--disable-auto')) }
}

test('Q112b AC6.3/4 · confirmar produto pronto, reconhecer merge e não repetir pedido incerto', t => {
  for (const uncertain of [false, true]) {
    const { result, current, run, disables } = afterRequest(t, pr => pr, uncertain)
    assert.equal(result.status, 0)
    assert.equal(current.armed, true)
    assert.equal(disables.length, 0)
    assert.equal(call(resume(run), 'gh', 'pr', 'merge'), undefined)
  }
  const sha = 'c'.repeat(40)
  const merged = afterRequest(t, pr => ({ ...pr, state: 'closed', merged: true, auto_merge: null, merge_commit_sha: sha }), true)
  assert.equal(merged.current.integrated, sha)
  assert.equal(merged.current.armed, false)
  assert.equal(merged.disables.length, 0)
})

test('Q112b AC6.3/4 · a primeira resposta divergente suspende a confirmação mesmo se a próxima for íntegra', t => {
  const confirmed = []
  function check(name, mutate, { uncertain = false, canDisarm = false } = {}) {
    const { result, current, after, disables, run, remote } = afterRequest(t, (pr, n) => {
      if (n === 1) mutate(pr)
      return pr
    }, uncertain)
    assert.equal(writes(after).length, 0, name)
    if (!canDisarm) assert.equal(disables.length, 0, name)
    if (current.armed || result.status !== 1) confirmed.push(name)
    if (uncertain) {
      remote.session.armed = false
      assert.equal(call(resume(run), 'gh', 'pr', 'merge'), undefined)
    }
  }
  for (const side of ['head', 'base']) {
    for (const [field, other] of [['full_name', 'other/repo'], ['id', 77], ['ref', 'other'], ['sha', 'd'.repeat(40)]]) {
      for (const value of [undefined, other]) {
        check([side, field, value === undefined ? 'ausente' : 'divergente'].join(' '), pr => {
          const owner = ['id', 'full_name'].includes(field) ? pr[side].repo : pr[side]
          owner[field] = value
        }, {
          uncertain: side === 'base' && field === 'ref' && value === other,
          // §14.3 distingue avanço na mesma base de troca de destino.
          canDisarm: side === 'base' && field === 'sha' && value === other,
        })
      }
    }
  }
  check('fechado', pr => { pr.state = 'closed' })
  check('emissor', pr => { pr.auto_merge.enabled_by.id = 303 }, { canDisarm: true })
  check('método', pr => { pr.auto_merge.merge_method = 'merge' }, { canDisarm: true })
  assert.deepEqual(confirmed, [])
})

for (const mode of ['sem perda', 'revisão revogada', 'retirada pendente', 'falha de gravação', 'sem autoridade', 'destino mudou']) {
  test('Q112c AC6.3/4 · rascunho armado logo após pedido · ' + mode, t => {
    let fault
    const { current, remote, result, after, disables } = afterRequest(t, (pr, n, setup, source) => {
      pr.draft = true
      if (n === 1) {
        if (mode !== 'sem perda') revoke(setup)
        if (mode === 'sem autoridade') source.head.repo.permissions.push = false
        if (mode === 'retirada pendente') setup.remote.failWithdrawal = 'status'
        if (mode === 'falha de gravação') fault = failReceiptOnce(t, setup.privateDir, next => next.revoked)
      } else if (mode === 'destino mudou') pr.base.ref = 'other'
      return pr
    }, mode === 'revisão revogada')
    const allowed = !['sem autoridade', 'destino mudou'].includes(mode)
    assert.deepEqual({ armed: current.armed, status: result.status, disables: disables.length },
      { armed: false, status: 1, disables: Number(allowed) })
    assert.deepEqual(disables, allowed ? [['gh', 'pr', 'merge', url, '--disable-auto']] : [])
    assert.equal(current.merge, !allowed)
    assert.equal(remote.session.armed, !allowed)
    if (allowed) assert.ok(reads(after.slice(after.indexOf(disables[0]) + 1), '/pulls/41').length)
    const withdrawn = mode === 'revisão revogada'
    assert.deepEqual(writes(after).map(payload), withdrawn || mode === 'retirada pendente'
      ? [{ context: review, state: 'failure', description: current.ref }] : [])
    assert.deepEqual(latestStates(remote.session), [withdrawn ? 'failure' : 'success', 'success'])
    if (mode === 'falha de gravação' || mode === 'retirada pendente') {
      assert.deepEqual(current.withdrawal, [review])
      assert.match(result.stderr, /Retirada pendente/i)
      if (mode === 'falha de gravação') {
        assert.equal(fault.count, 1)
        assert.equal(current.suspendedAt, fault.next.suspendedAt)
        assert.doesNotMatch(result.stderr, /EIO|Falha pontual/)
      }
    }
  })
}

// A intenção já está em disco quando o transporte recebe o pedido. Falhar
// somente na troca que acrescenta answered, antes da primeira releitura.
function failMergeAnswer(t, uncertain, replaced, change, conflict) {
  const setup = scenario(t, { direct: true })
  const { privateDir, remote, run } = setup
  let armed = false, fault, foreign, observed = 0
  Object.defineProperty(remote.session, 'armed', {
    get: () => armed,
    set(value) {
      armed = value
      if (!value || fault) return
      fault = failReceiptOnce(t, privateDir, (next, prior) =>
        prior.actions.at(-1).operation === 'merge' && !Object.hasOwn(prior.actions.at(-1), 'answered') &&
        next.actions.at(-1).operation === 'merge' && next.actions.at(-1).answered === !uncertain, () => {
        if (!conflict) return
        const dir = join(privateDir, 'policy.json.ship')
        const file = join(dir, readdirSync(dir).find(name => name.endsWith('.json')))
        const lock = conflict === 'reserva'
        const path = lock ? file + '.lock' : file
        const bytes = JSON.stringify(lock ? { pid: process.pid, token: 'outro' } : { ...fault.prior, at: fault.prior.at + 1 })
        writeFileSync(path, bytes)
        foreign = () => readFileSync(path, 'utf8') === bytes
      }, replaced)
      if (uncertain) throw Error('Resposta perdida após o pedido')
    },
  })
  remote.pullResponse = pr => {
    if (!pr.auto_merge) return pr
    const copy = structuredClone(pr)
    copy.head.repo = { ...copy.head.repo }
    return change(copy, ++observed, setup, pr)
  }
  const result = run()
  const requests = result.calls.filter(args => args.includes('--auto'))
  assert.equal(requests.length, 1)
  assert.equal(fault.count, 1)
  assert.equal(fault.prior.merge, true)
  const after = result.calls.slice(result.calls.indexOf(requests[0]) + 1)
  assert.deepEqual(writes(after), [])
  assert.doesNotMatch(result.stderr + result.stdout, /EIO|Falha pontual/)
  const current = receipt(privateDir)
  if (conflict) {
    assert.ok(foreign(), 'imagem concorrente preservada')
    if (conflict === 'reserva') assert.deepEqual(current, fault.prior)
  } else {
    assert.ok(observed > 0, 'reler o PR após o pedido')
    assert.equal(current.ref, fault.prior.ref)
    assert.deepEqual(current.actions.filter(a => a.operation === 'merge').map(a => a.at), [fault.prior.actions.at(-1).at])
  }
  return { ...setup, result, current, after, disables: after.filter(args => args.includes('--disable-auto')) }
}

const writeError = /Falha (?:ao gravar o recibo|de gravação local)/i
for (const uncertain of [false, true]) for (const replaced of [false, true]) {
  const mode = (uncertain ? 'resposta perdida' : 'resposta normal') + (replaced ? ' após troca' : ' antes da troca')
  test('Q113a AC6.3/4/7 · preservar erro, intenção e precedência do merge · ' + mode, t => {
    const sha = 'c'.repeat(40)
    const merged = failMergeAnswer(t, uncertain, replaced, pr =>
      ({ ...pr, state: 'closed', merged: true, auto_merge: null, merge_commit_sha: sha }))
    assert.equal(merged.current.integrated, sha)
    assert.equal(merged.current.armed, false)
    assert.deepEqual(merged.disables, [])
    const pending = failMergeAnswer(t, uncertain, replaced, pr => ({ ...pr, auto_merge: null }))
    assert.equal(pending.current.merge, true)
    assert.equal(pending.current.armed, false)
    pending.remote.session.armed = false
    const again = resume(pending.run)
    assert.equal(call(again, 'gh', 'pr', 'merge'), undefined)
    assert.equal(again.status, 1)
    assert.match(pending.result.stderr, writeError)
  })

  test('Q113b AC6.3/4/7 · revogação no rascunho e retomada sem nova aprovação · ' + mode, t => {
    let original
    const { result, remote, current, after, disables, env, run, privateDir } =
      failMergeAnswer(t, uncertain, replaced, (pr, n, setup) => {
        if (n === 1) {
          original = readFileSync(setup.env.FABRICA_PROOF)
          revoke(setup)
        }
        return { ...pr, draft: true }
      })
    assert.equal(result.status, 1)
    assert.deepEqual(latestStates(remote.session), ['success', 'success'])
    const stillArmed = remote.session.armed
    writeFileSync(env.FABRICA_PROOF, original)
    delete remote.pullResponse
    const again = resume(run)
    const final = receipt(privateDir)
    assert.deepEqual({
      disables: disables.length, stillArmed, revoked: current.revoked, withdrawal: current.withdrawal,
      suspended: current.suspended, reissued: again.calls.some(args => args.includes('--auto')),
      resumed: again.status, states: latestStates(remote.session),
    }, {
      disables: 1, stillArmed: false, revoked: true, withdrawal: [review],
      suspended: true, reissued: false, resumed: 1, states: ['failure', 'success'],
    })
    assert.deepEqual(disables, [['gh', 'pr', 'merge', url, '--disable-auto']])
    assert.ok(reads(after.slice(after.indexOf(disables[0]) + 1), '/pulls/41').length)
    assert.ok(current.actions.some(a => a.operation === 'disable' && a.confirmed))
    assert.equal(current.merge, false)
    assert.equal(current.armed, false)
    assert.ok(Number.isSafeInteger(current.suspendedAt))
    assert.match(result.stderr, writeError)
    assert.match(result.stderr, /Retirada pendente/i)
    assert.deepEqual(writes(again.calls).map(payload), [{ context: review, state: 'failure', description: current.ref }])
    assert.equal(final.suspendedAt, current.suspendedAt)
    assert.equal(final.armed, false)
  })
}

test('Q113a/b AC6.3/4/7 · recusar recibo concorrente e desarme sem reserva, autoridade ou destino', t => {
  for (const guard of ['recibo', 'reserva', 'autoridade', 'destino']) {
    const conflict = ['recibo', 'reserva'].includes(guard) ? guard : undefined
    const { result, remote, disables, after } = failMergeAnswer(t, false, false, (pr, n, setup, source) => {
      if (n === 1) {
        revoke(setup)
        if (guard === 'autoridade') source.head.repo.permissions.push = false
      } else if (guard === 'destino') pr.base.ref = 'other'
      return { ...pr, draft: true }
    }, conflict)
    assert.equal(result.status, 1, guard)
    assert.equal(remote.session.armed, true, guard)
    assert.deepEqual(disables, [], guard)
    if (conflict) assert.match(result.stderr, guard === 'recibo' ? /recibo divergente/i : /reserva de publicação perdida/i)
    else assert.doesNotMatch(result.stderr, /recibo divergente/i, guard)
    if (guard === 'destino') assert.ok(reads(after, '/pulls/41').length >= 2, 'reconfirmar o destino')
  }
})

for (const uncertain of [false, true]) {
  test('Q113c AC6.3/4/7 · nome da base restaurado com pedido ativo · ' + (uncertain ? 'incerto' : 'normal'), t => {
    // Q112: sem divergência nem perda, o desarme confirmado permite retomar o produto pronto.
    const valid = afterRequest(t, pr => ({ ...pr, draft: true }), uncertain)
    assert.equal(valid.disables.length, 1)
    delete valid.remote.pullResponse
    const ready = resume(valid.run)
    assert.equal(ready.status, 0)
    assert.equal(receipt(valid.privateDir).armed, true)
    assert.deepEqual(writes(ready.calls), [])

    const { result, current, remote, run, privateDir, after, disables } = afterRequest(t, (pr, n) => {
      if (n === 1) pr.base.repo.full_name = 'other/repo'
      return pr
    }, uncertain)
    assert.equal(result.status, 1)
    assert.equal(remote.session.armed, true)
    assert.equal(current.armed, false)
    assert.deepEqual(writes(after), [])
    assert.deepEqual(disables, [])
    const again = resume(run)
    const final = receipt(privateDir)
    assert.equal(final.ref, current.ref)
    assert.deepEqual(final.generation, current.generation)
    assert.deepEqual({ suspended: current.suspended, retained: final.suspended, armed: final.armed, status: again.status },
      { suspended: true, retained: true, armed: false, status: 1 })
    assert.ok(Number.isSafeInteger(current.suspendedAt))
    assert.equal(final.suspendedAt, current.suspendedAt)
    assert.ok(!again.calls.some(args => args.includes('--auto')))
    assert.ok(!writes(again.calls).some(args => payload(args).state === 'success'))
  })
}

for (const [field, uncertain] of [['release/foo', false], ['base divergente com labels ilegíveis', true]]) {
  test('Q114a AC6.3/4/7 · distinguir leitura indisponível de ' + field, t => {
    for (const divergent of [false, true]) {
      const { result, current, remote, run, privateDir, after } = afterRequest(t, (pr, n) => {
        if (n !== 1) return pr
        if (!divergent) throw Error('Leitura indisponível')
        if (field === 'release/foo') pr.head.ref = field
        else {
          pr.base.repo.full_name = 'other/repo'
          pr.labels = null
        }
        return pr
      }, uncertain)
      assert.equal(result.status, 1)
      assert.equal(current.armed, false)
      assert.equal(remote.session.armed, true)
      assert.deepEqual(writes(after), [])
      assert.ok(!after.some(args => args.includes('--auto') || args.includes('--disable-auto')))
      delete remote.pullResponse
      const again = resume(run)
      const final = receipt(privateDir)
      assert.equal(final.ref, current.ref)
      assert.deepEqual(final.generation, current.generation)
      assert.ok(!again.calls.some(args => args.includes('--auto')))
      assert.ok(!writes(again.calls).some(args => payload(args).state === 'success'))
      assert.deepEqual({ suspended: current.suspended, retained: final.suspended, armed: final.armed, status: again.status },
        divergent ? { suspended: true, retained: true, armed: false, status: 1 }
          : { suspended: undefined, retained: undefined, armed: true, status: 0 })
      if (divergent) assert.ok(Number.isSafeInteger(current.suspendedAt))
      else {
        assert.equal(current.suspendedAt, undefined)
        assert.match(result.stderr, /Confirmação pendente/i)
        assert.equal(call(again, 'gh', 'pr', 'merge'), undefined)
      }
      assert.equal(final.suspendedAt, current.suspendedAt)
    }
  })
}

for (const replaced of [false, true]) {
  test('Q114b AC6.3/4/7 · aviso local e desarme confirmado ' + (replaced ? 'após' : 'antes da') + ' troca', t => {
    const failed = afterRequest(t, (pr, n, setup) => {
      setup.remote.failWithdrawal = 'disable'
      return { ...pr, draft: true }
    })
    assert.equal(failed.disables.length, 1)
    assert.equal(failed.remote.session.armed, true)
    assert.doesNotMatch(failed.result.stderr, writeError)

    let fault
    const { current, remote, result, after, disables } = afterRequest(t, (pr, n, setup) => {
      if (n === 1) fault = failReceiptOnce(t, setup.privateDir, (next, prior) =>
        prior.actions.at(-1).operation === 'disable' && !Object.hasOwn(prior.actions.at(-1), 'answered') &&
        next.actions.at(-1).answered === true, undefined, replaced)
      return { ...pr, draft: true }
    })
    assert.equal(fault.count, 1)
    assert.equal(result.status, 1)
    assert.deepEqual(disables, [['gh', 'pr', 'merge', url, '--disable-auto']])
    assert.ok(reads(after.slice(after.indexOf(disables[0]) + 1), '/pulls/41').length)
    assert.deepEqual(writes(after), [])
    assert.equal(remote.session.armed, false)
    assert.equal(current.armed, false)
    assert.equal(current.ref, fault.prior.ref)
    assert.deepEqual(current.actions.filter(a => a.operation === 'disable').map(a => [a.at, a.confirmed]),
      [[fault.prior.actions.at(-1).at, true]])
    assert.doesNotMatch(result.stdout + result.stderr, /EIO|Falha pontual|proof\.json|policy\.json|Desarme pendente/i)
    assert.match(result.stderr, writeError)
  })
}

for (const merged of [false, true]) {
  test('Q115 AC6.3/4/7 · pedido no PR 41 e primeira releitura do PR 42 ' + (merged ? 'integrado' : 'aberto'), t => {
    const { result, current, remote, run, privateDir, after } = afterRequest(t, (pr, n) => {
      if (n !== 1) return pr
      pr.number = 42
      pr.html_url = url.replace(/41$/, '42')
      if (merged) Object.assign(pr, { state: 'closed', merged, auto_merge: null, merge_commit_sha: 'c'.repeat(40) })
      return pr
    })
    assert.equal(result.status, 1)
    assert.equal(current.target.prNumber, 41)
    assert.equal(current.armed, false)
    assert.deepEqual(writes(after), [])
    assert.ok(!after.some(args => args.includes('--auto') || args.includes('--disable-auto')))
    assert.equal(remote.session.armed, true)
    delete remote.pullResponse
    const again = resume(run)
    const final = receipt(privateDir)
    assert.equal(final.ref, current.ref)
    assert.deepEqual(final.generation, current.generation)
    for (const record of [current, final]) assert.ok(!record.integrated && !record.mergeObserved)
    assert.ok(!again.calls.some(args => args.includes('--auto')))
    assert.ok(!writes(again.calls).some(args => payload(args).state === 'success'))
    assert.deepEqual({ suspended: current.suspended, retained: final.suspended, armed: final.armed, status: again.status },
      { suspended: true, retained: true, armed: false, status: 1 })
    assert.deepEqual(current.suspension, { expected: current.target, generation: current.generation })
    assert.ok(Number.isSafeInteger(current.suspendedAt))
    assert.equal(final.suspendedAt, current.suspendedAt)
  })
}

test('F6.04c · AC6.5–6.7 · perfil, aplicação por proposta e retorno exclusivo após interrupção', t => transition(t))

async function transition(t, exercise) {
  const dir = mkdtempSync(join(tmpdir(), 'f6-transition-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const home = join(dir, 'home')
  mkdirSync(home)
  const old = process.env
  process.env = { ...old, HOME: home, USERPROFILE: home }
  delete process.env.FABRICA_POLICY
  delete process.env.FABRICA_PROOF
  // No Windows o Node pode manter o perfil inicial mesmo após trocar process.env.
  const profile = t.mock.method(os, 'homedir', () => home)
  t.after(() => {
    process.env = old
    profile.mock.restore()
    syncBuiltinESMExports()
  })
  syncBuiltinESMExports()
  assert.equal(os.homedir(), home)
  const { runF6 } = await import('../release-bootstrap/scripts/f6.mjs')
  const bindings = () => readdirSync(home, { recursive: true }).map(name => join(home, name))
    .filter(path => statSync(path).isFile()).map(path => [path, readFileSync(path, 'utf8'), statSync(path).mtimeMs])
  const root = join(dir, 'project'), trusted = join(dir, 'trusted')
  mkdirSync(join(root, '.github'), { recursive: true })
  mkdirSync(trusted)
  const policy = join(trusted, 'policy.json'), local = join(root, '.github', 'ruleset.json')
  const json = path => JSON.parse(readFileSync(path, 'utf8'))
  const save = (path, data) => writeFileSync(path, JSON.stringify(data))
  const files = () => readdirSync(trusted).map(name => {
    const path = join(trusted, name)
    return [name, statSync(path).mtimeMs, readFileSync(path, 'utf8')]
  })
  const statusParams = rule => rule.rules.find(r => r.type === 'required_status_checks').parameters
  const checks = rule => statusParams(rule).required_status_checks
  const repo = 'fixture-owner/fixture-repo', sha = 'a'.repeat(40), time = '2026-12-14T12:00:00Z'
  const names = ['fabrica/review', 'fabrica/validation']
  const project = json(new URL('../release-bootstrap/templates/github/ruleset.json', import.meta.url))
  project.conditions.ref_name.include = ['refs/heads/main']
  checks(project).unshift({ context: 'audit', integration_id: 303 })
  const requireLocal = context => {
    const adopted = structuredClone(project)
    checks(adopted).push({ context })
    save(local, adopted)
  }
  save(local, project)
  const target = { full_name: repo, id: 42, default_branch: 'main', allow_auto_merge: true,
    fork: false, permissions: { admin: true, push: true } }
  const original = { ...structuredClone(project), id: 7, name: 'custom', bypass_actors: [] }
  let checkout
  function ship(block, env = {}, commands = ['ship']) {
    checkout ??= fixture(t, { legacy: true })
    const remote = { previous: original, rules: rule.rules, headSha: 'c'.repeat(40) }
    const results = commands.map(command => {
      const args = command === 'ship' ? ['ship', 'Ajustar'] : ['reconcile', 'https://github.com/' + repo + '/pull/41']
      const result = cli(checkout, args, { branch: branchA, remote, gitHead: remote.headSha },
        { HOME: home, USERPROFILE: home, ...env })
      assert.ok(call(result, 'gh', 'api', 'repos/' + repo))
      return result
    })
    // O legado também recusa reconcile, mas só depois de consultar o PR.
    const outcomes = results.map((result, i) => ({
      status: result.status, push: !!call(result, 'git', 'push'), merge: !!call(result, 'gh', 'pr', 'merge'),
      ...(commands[i] === 'reconcile' && { consultouPR: !!call(result, 'gh', 'api', 'repos/' + repo + '/pulls/41') })
    }))
    assert.deepEqual(outcomes, commands.map(command => ({
      status: block ? 1 : 0, push: !block, merge: !block, ...(command === 'reconcile' && { consultouPR: false })
    })), commands.join(' e ') + ' na ponta nova sem prova')
    if (block) for (const result of results) {
      assert.equal(call(result, 'git', 'add'), undefined)
      assert.ok(!result.calls.some(args => args.includes('POST')))
      if (commands.includes('reconcile')) assert.equal(call(result, 'gh', 'api', 'repos/' + repo + '/rulesets/7'), undefined)
    }
  }
  original.rules.find(r => r.type === 'pull_request').parameters.required_review_thread_resolution = true
  statusParams(original).do_not_enforce_on_create = true
  const strictCreation = structuredClone(project)
  statusParams(strictCreation).do_not_enforce_on_create = false
  let rule = structuredClone(original), additional = ['independent'], statuses = [], token = 'absent'
  const quality = { name: 'quality', head_sha: sha, app: { id: 15368, slug: 'github-actions' },
    completed_at: time, conclusion: 'success' }
  let runs = [quality]
  const user = { id: 202 }
  let onReplace, onRead, interrupt = false, interrupted = false
  const calls = [], writes = []
  const releaseLists = {}
  const marker = 'private-fixture-value'
  const reviews = { required_approving_review_count: 0, dismiss_stale_reviews: true,
    require_code_owner_reviews: false, require_last_push_approval: false }
  let classic = false, failure, admins = true, loseAfterClear = false
  let summaryChecks, fullChecks, detailUsers, summaryUsers = [{ id: 41 }], adminsUrl
  const inspections = []
  function protection(full) {
    const registered = existsSync(policy)
    const present = admins != null && !(loseAfterClear && !registered)
    const pairs = full ? fullChecks : summaryChecks
    inspections.push({ full, registered, present, contexts: [...additional], writes: writes.length })
    return {
      required_status_checks: { contexts: [...additional], strict: !(full && failure === 'strict'),
        ...(pairs && { checks: structuredClone(pairs) }) },
      required_pull_request_reviews: { ...reviews },
      ...(detailUsers && { restrictions: { users: structuredClone(full ? detailUsers : summaryUsers) } }),
      ...(present && { enforce_admins: adminsUrl
        ? { url: adminsUrl, ...(full && { enabled: admins }) }
        : { enabled: admins } }),
      ...(full && { required_linear_history: { enabled: true } })
    }
  }
  async function api(endpoint, body) {
    calls.push(endpoint)
    const [route, query] = endpoint.split('?')
    const page = Number(new URLSearchParams(query).get('page'))
    const path = route.replace('repos/' + repo, '')
    if (body) {
      assert.equal(path, '/rulesets/7')
      writes.push(json(policy).state)
      if (onReplace) await onReplace()
      rule = { ...structuredClone(body), id: 7 }
    } else if (interrupt && !existsSync(policy)) {
      interrupted = true
      throw Error('interrupted')
    } else if (onRead) await onRead(path, user)
    switch (path) {
      case 'user': return { ...user }
      case '': return { ...structuredClone(target), description: marker }
      case '/branches/main': return { name: 'main', protected: true, commit: { sha: 'b'.repeat(40) },
        protection: classic ? { enabled: true, ...protection(false) } :
          { enabled: false, required_status_checks: { contexts: [], ...(summaryChecks && { checks: summaryChecks }) } } }
      case '/branches/main/protection':
        if (!classic || failure === 'unavailable') throw Error(marker)
        if (failure === 'incomplete') return {}
        return protection(true)
      case '/rules/branches/main': return structuredClone(rule.rules).map(r => ({ ...r,
        ruleset_id: 7, ruleset_source: repo, ruleset_source_type: 'Repository' }))
      case '/rulesets/7': return { ...structuredClone(rule), source: repo, source_type: 'Repository' }
      case '/pulls': return [{ number: 1, draft: true, auto_merge: null, head: { sha, repo: { id: target.id } }, base: { ref: 'main' } }]
      case '/commits/' + sha + '/statuses': return structuredClone(statuses.slice((page - 1) * 100, page * 100))
      case '/commits/' + sha + '/check-runs':
        return { check_runs: structuredClone(runs.slice((page - 1) * 100, page * 100)) }
      case '/actions/workflows': return { workflows: releaseLists.workflows ?? [{ path: '.github/workflows/release-please.yml', state: 'active' }] }
      case '/actions/secrets':
        if (token === 'unknown') throw Error('unavailable')
        return { secrets: releaseLists.secrets ?? (token === 'present' ? [{ name: 'RELEASE_PLEASE_TOKEN', value: marker }] : []) }
      default: assert.fail('consulta inesperada: ' + path)
    }
  }
  const at = (path, op, ...flags) => runF6([op, ...flags, '--repo', repo, '--root', root, '--policy', path],
    api, () => Date.parse(time))
  const run = (op, ...flags) => at(policy, op, ...flags)
  const apply = (op, digest, ...flags) => run(op, ...flags, '--apply', '--proposal', digest)
  const unchanged = async action => {
    const before = files(), prior = bindings(), count = writes.length
    const result = await action()
    assert.deepEqual(bindings(), prior)
    assert.deepEqual(files(), before)
    assert.equal(writes.length, count)
    return result
  }
  const proposal = async (op, ...flags) => {
    const result = await unchanged(() => run(op, ...flags))
    assert.equal(result.status, 'proposal')
    const detail = result.proposal ?? result
    assert.ok(detail.delta)
    if (flags.includes('--resume')) {
      const lock = JSON.parse(files()[0][2])
      const identity = lock.reservationId ?? lock.id
      assert.ok(identity)
      assert.ok(JSON.stringify(detail).includes(JSON.stringify(identity)))
      assert.deepEqual(result.observed.requiredChecks.map(c => c.name).sort(), ['audit', 'quality'])
    }
    const digest = result.digest ?? detail.digest
    assert.match(digest, /^(sha256:)?[a-f0-9]{64}$/)
    return digest
  }
  const blocked = (result, reason) => {
    assert.equal(result.status, 'blocked')
    assert.notEqual(result.next, 'retire-issuer')
    if (reason) assert.match(result.reason, reason)
  }

  const status = context => ({ context, state: 'success', creator: { id: 202 }, created_at: '2026-12-14T11:59:00Z' })
  if (exercise) {
    const methods = source => source.rules.find(r => r.type === 'pull_request').parameters
    target.allow_squash_merge = true
    methods(rule).allowed_merge_methods = ['merge', 'squash']
    const veto = source => {
      if (source === 'repositório') target.allow_squash_merge = false
      else methods(rule).allowed_merge_methods = ['merge']
    }
    return exercise({
      run, apply, proposal, unchanged, blocked, writes, files, marker, veto, local, releaseLists,
      bindings, ship, policy, target, onRead: action => { onRead = action },
      changeProtection: value => { classic = value },
      reviews, summarizeAdmins: url => { adminsUrl = url },
      summarizeUsers: users => { summaryUsers = users },
      restrictUsers: (users, fault, summary, full = summary) => {
        detailUsers = users
        classic = users !== undefined
        summaryChecks = summary
        fullChecks = full
        additional = classic ? (summary ?? []).map(check => check.context) : ['independent']
        failure = fault
      },
      check: () => unchanged(() => run('check')),
      record: () => existsSync(policy) ? json(policy) : null,
      proveIssuer: () => {
        statuses = names.map(status)
        runs = [quality]
        return { statuses, runs, status, time }
      },
      afterPreparation: action => {
        onRead = () => {
          if (!existsSync(policy)) return
          onRead = null
          action()
        }
      },
      activate: async () => {
        await apply('upgrade', await proposal('upgrade'))
        save(policy, { ...json(policy), proofs: { cycle: true, headSha: sha, manual: true } })
      },
      existing: source => {
        veto(source)
        const active = json(policy)
        // Adesão v1 com veto já presente na referência, sem divergência concorrente.
        if (source === 'regra') {
          methods(active.previous).allowed_merge_methods = ['merge']
          save(policy, active)
        }
        return active.previous
      },
      remote: () => rule
    })
  }

  assert.equal((await unchanged(() => run('check'))).status, 'legacy')
  assert.equal((await unchanged(() => run('upgrade'))).status, 'proposal')
  summaryChecks = []
  await proposal('upgrade')
  summaryChecks = undefined
  const disabledCalls = calls.slice()
  for (const source of ['projeto', 'proteção independente', 'regra efetiva']) {
    await t.test('Q49 A · AC6.5 · indício Fabrica/Review · ' + source, async () => {
      const context = 'Fabrica/Review'
      if (source === 'projeto') requireLocal(context)
      else if (source === 'regra efetiva') checks(rule).push({ context })
      else { classic = true; additional.push(context) }
      try {
        const results = []
        for (const op of ['check', 'restore']) results.push((await unchanged(() => run(op))).status)
        assert.deepEqual(results, ['blocked', 'blocked'])
      } finally {
        save(local, project)
        rule = structuredClone(original)
        classic = false
        additional = ['independent']
      }
    })
  }
  const localOnly = []
  for (const context of names) {
    requireLocal(context)
    for (const op of ['check', 'restore']) localOnly.push(await unchanged(() => run(op)))
  }
  save(local, strictCreation)
  const relaxed = [await unchanged(() => run('upgrade'))]
  save(local, project)
  const profiles = {}, diagnoses = {}
  for (const profile of ['merge_queue', 'approval']) {
    if (profile === 'merge_queue') rule.rules.push({ type: 'merge_queue' })
    else rule.rules.find(r => r.type === 'pull_request').parameters.required_approving_review_count = 1
    const before = structuredClone(rule)
    diagnoses[profile] = await unchanged(() => run('upgrade'))
    profiles[profile] = diagnoses[profile].status
    assert.deepEqual(rule, before)
    rule = structuredClone(original)
  }
  assert.deepEqual(profiles, { merge_queue: 'blocked', approval: 'blocked' })

  classic = true
  await t.test('Q31 P1 · AC6.5 · conciliar contexto e app_id antes da proposta', async () => {
    const a = { context: 'independent', app_id: 303 }, b = { context: 'other', app_id: 404 }
    additional = [a.context, b.context]
    const pairs = [a, b]
    const swapped = [{ ...a, app_id: b.app_id }, { ...b, app_id: a.app_id }]
    const results = {}
    for (const [label, summary, full] of [
      ['equivalent', pairs, [b, { app_id: a.app_id, context: a.context }]],
      ['summaryOnly', pairs, undefined], ['fullOnly', undefined, pairs],
      ['contradiction', pairs, swapped], ['duplicate', [a, b, a], [a, b, a]],
      ['ambiguous', [a, b, swapped[0]], pairs], ['incomplete', [a], [a]]
    ]) {
      summaryChecks = summary
      fullChecks = full
      const result = await unchanged(() => run('upgrade'))
      assert.ok(!JSON.stringify(result).includes(marker))
      results[label] = result.status
    }
    summaryChecks = fullChecks = undefined
    additional = [a.context]
    assert.deepEqual(results, {
      equivalent: 'proposal', summaryOnly: 'proposal', fullOnly: 'proposal',
      contradiction: 'blocked', duplicate: 'blocked', ambiguous: 'blocked', incomplete: 'blocked'
    })
  })
  const unreadable = []
  for (failure of ['unavailable', 'incomplete']) unreadable.push(await unchanged(() => run('setup')))
  failure = null
  admins = false
  const withoutAdmins = await proposal('setup')
  admins = true
  const first = await proposal('setup')
  await t.test('Q49 A · AC6.5/7 · localização no delta e digest antes da adesão', async () => {
    const other = join(trusted, 'other.json')
    const plan = await unchanged(() => at(other, 'setup'))
    assert.equal(plan.status, 'proposal')
    assert.notEqual(plan.digest, first)
    assert.ok(JSON.stringify(plan.proposal.delta).replaceAll('\\\\', '\\').includes(home))
    blocked(await unchanged(() => at(other, 'setup', '--apply', '--proposal', first)), /proposal/)
  })
  blocked(await unchanged(() => run('setup', '--apply')), /proposal/)
  blocked(await unchanged(() => apply('setup', 'invalid')), /proposal/)
  blocked(await unchanged(() => apply('upgrade', first)), /proposal/)
  target.id = 43
  blocked(await unchanged(() => apply('setup', first)), /proposal/)
  target.id = 42
  rule.name = 'other'
  blocked(await unchanged(() => apply('setup', first)), /proposal/)
  rule.name = original.name
  await apply('setup', first)
  assert.equal(json(policy).state, 'preparing')
  assert.equal(json(policy).policyVersion, 1)
  const preparing = json(policy)
  assert.match(JSON.stringify(json(policy)), /independent/)
  assert.deepEqual(writes, [])
  assert.deepEqual(rule, original)
  assert.deepEqual(readdirSync(trusted), ['policy.json'])
  const registered = bindings()
  await t.test('Q49 A · AC6.5/7 · vínculo privado na preparação', () => {
    assert.equal(registered.length, 1)
    assert.ok(registered[0][1].replaceAll('\\\\', '\\').includes(policy))
    assert.doesNotMatch(registered[0][1], /previous|proofs|policyVersion|private-fixture-value/)
  })

  statuses = [status(names[0]), ...Array.from({ length: 99 }, (_, i) => status('other-' + i)), status(names[1])]
  const upgrade = await proposal('upgrade')
  assert.notEqual(upgrade, first)
  await apply('upgrade', upgrade)
  assert.deepEqual(writes, ['preparing'])
  assert.equal(json(policy).state, 'active')
  assert.deepEqual(checks(rule), [...checks(original), ...names.map(context => ({ context }))])
  const proofs = { cycle: true, headSha: sha, manual: true }
  save(policy, { ...json(policy), proofs })
  const check = () => unchanged(() => run('check'))
  const ready = await check()
  assert.equal(ready.status, 'ready')
  for (const creator of [202, null, 999]) {
    await t.test('Q49 A · AC6.5 · origem configurada e emissor ' + (creator ?? 'ausente'), async () => {
      const previous = statuses
      statuses = creator === null ? [status(names[1])] : [{ ...status(names[0]), creator: { id: creator } }, status(names[1])]
      try {
        const result = await check()
        assert.equal(result.status, creator === 202 ? 'ready' : 'blocked')
        assert.equal(result.issuer, creator === 202 ? 'proven' : 'verify-head-and-creator')
        assert.equal(result.issuerEvidence.entries.find(e => e.name === names[0]).origin, creator ? 'user:' + creator : null)
        assert.deepEqual(result.observed.requiredChecks.filter(c => names.includes(c.name)),
          names.map(name => ({ name, origin: 'user:202' })))
        assert.deepEqual(result.differences, [])
      } finally { statuses = previous }
    })
  }
  for (const change of [{ context: 'Fabrica/Review' }, { integration_id: 303 }]) {
    await t.test('Q49 A · AC6.5 · não projetar controle ausente ou restrito ' + JSON.stringify(change), async () => {
      const before = structuredClone(rule)
      Object.assign(checks(rule).find(c => c.context === names[0]), change)
      try {
        const result = await check()
        blocked(result)
        assert.ok(result.differences.some(d => d.field === 'requiredChecks' && d.expected.name === names[0]))
      } finally { rule = before }
    })
  }
  assert.equal(ready.releaseEvidence.workflow, true)
  assert.deepEqual(ready.release, { automatic: 'unavailable', manual: 'proven' })
  assert.equal((await unchanged(() => run('upgrade'))).status, 'ready')
  save(local, strictCreation)
  relaxed.push(await check())
  save(local, project)
  for (token of ['unknown', 'present']) assert.equal((await check()).release.automatic, 'unknown')
  save(policy, { ...json(policy), proofs: { ...proofs, permission: 'granted', automatic: true } })
  const automatic = await check()
  assert.equal(automatic.release.automatic, 'proven')
  assert.ok(!JSON.stringify(automatic).includes(marker))

  for (const key of ['admin', 'push']) {
    target.permissions[key] = false
    blocked(await check())
    target.permissions[key] = true
  }
  for (const context of names) {
    statuses.unshift({ ...status(context), creator: { id: 999 }, created_at: time })
    blocked(await check())
    statuses.shift()
  }
  assert.ok(calls.some(url => url.includes('/statuses?') && url.endsWith('page=2')))
  assert.ok(!calls.some(url => /\/status(?:\?|$)/.test(url)))
  const removed = checks(rule).pop()
  blocked(await check())
  checks(rule).push(removed)
  const changed = structuredClone(project)
  checks(changed)[0].integration_id = 404
  save(local, changed)
  blocked(await check())
  checks(changed).push({ context: 'missing', integration_id: 500 })
  checks(changed)[0].integration_id = 303
  save(local, changed)
  blocked(await check())
  save(local, project)
  additional = []
  blocked(await unchanged(() => run('restore')))
  additional = ['independent']

  const active = json(policy)
  save(policy, { ...active, protection: { contexts: [...additional], strict: true, reviews } })
  const partial = [await check(), await unchanged(() => run('restore'))]
  save(policy, active)
  admins = null
  const lost = [await check(), await unchanged(() => run('restore'))]
  admins = true
  const restore = await proposal('restore')
  let competitor
  onReplace = async () => {
    onReplace = null
    competitor = await unchanged(() => apply('restore', restore))
    interrupt = true
  }
  const pending = await apply('restore', restore)
  interrupt = false
  assert.equal(interrupted, true)
  blocked(competitor, /busy|occupied/)
  blocked(pending, /pending|reconcil/)
  assert.deepEqual(writes, ['preparing', 'restoring'])
  assert.deepEqual(rule, original)
  assert.equal(existsSync(policy), false)
  const reservation = files()
  assert.equal(reservation.length, 1)
  await t.test('Q49 A · AC6.5–7 · Ship sem variáveis entre exclusão e confirmação', async () => {
    assert.deepEqual(bindings(), registered)
    await unchanged(() => ship(true))
  })
  await t.test('Q49 A · AC6.5/7 · caminho conflitante não ignora a reserva', async () => {
    const other = join(trusted, 'other.json')
    blocked(await unchanged(() => at(other, 'check')))
    blocked(await unchanged(() => at(other, 'upgrade')))
    await unchanged(() => ship(true, { FABRICA_POLICY: other }))
  })
  const proof = reservation[0][2]
  for (const value of ['restoring', 'restore', 'custom', 'independent', 'refs/heads/main', String(process.pid)])
    assert.ok(proof.includes(value), value)
  blocked(await check())
  const resume = () => run('restore', '--resume')
  const finish = digest => apply('restore', digest, '--resume')
  blocked(await unchanged(resume), /busy|occupied/)
  blocked(await unchanged(() => finish(restore)), /busy|occupied/)
  // Simular a consulta local do PID sem enviar sinais a nenhum processo.
  let code = 'EPERM'
  t.mock.method(process, 'kill', (pid, signal) => {
    assert.equal(signal, 0)
    assert.equal(pid, process.pid)
    throw Object.assign(Error(code), { code })
  })
  blocked(await unchanged(resume), /busy|occupied/)
  blocked(await unchanged(() => finish(restore)), /busy|occupied/)
  code = 'ESRCH'
  blocked(await check(), /pending|reconcil/)
  blocked(await unchanged(() => run('upgrade', '--resume')))
  const recovery = await proposal('restore', '--resume')
  assert.notEqual(recovery, restore)
  blocked(await unchanged(() => finish(restore)), /proposal/)
  blocked(await unchanged(() => apply('restore', recovery)))
  for (additional of [[], ['independent', names[0]]]) {
    blocked(await unchanged(() => finish(recovery)))
    blocked(await unchanged(resume))
  }
  additional = ['independent']
  await t.test('Q31 P1 · AC6.5/7 · projeto impede retomada mesmo sem registro', async () => {
    requireLocal(names[1])
    const read = await unchanged(resume)
    const attempted = await unchanged(() => finish(recovery))
    save(local, project)
    for (const result of [read, attempted]) blocked(result, /pending/)
  })
  const confirmed = await proposal('restore', '--resume')
  let rival
  onRead = async () => {
    onRead = null
    assert.ok(existsSync(join(trusted, reservation[0][0])))
    rival = await unchanged(() => finish(confirmed))
  }
  const done = await finish(confirmed)
  blocked(rival, /busy|occupied/)
  assert.equal(done.status, 'restored')
  assert.equal(done.next, 'retire-issuer')
  assert.deepEqual(files(), [])
  assert.deepEqual(writes, ['preparing', 'restoring'])
  assert.deepEqual(rule, original)
  assert.equal((await check()).status, 'legacy')
  assert.equal((await unchanged(() => run('restore'))).status, 'legacy')
  await t.test('Q49 A · AC6.5–7 · legado após confirmação e retirada do vínculo', () => {
    assert.deepEqual(bindings(), [])
    ship(false)
  })

  // Mesmo destino e emissor. Desta vez a leitura após a limpeza recebe uma resposta.
  await apply('upgrade', await proposal('upgrade'))
  assert.equal(json(policy).state, 'active')
  const rollback = await proposal('restore')
  const start = inspections.length
  loseAfterClear = true
  const final = await apply('restore', rollback)
  const trace = inspections.slice(start)
  const retained = files()

  // Q29 A · coletar os cinco resultados antes de avaliar as regressões independentes.
  const difference = (result, field) => {
    const item = result.differences.find(d => d.field.split('.').at(-1) === field)
    return item && [item.expected, item.observed]
  }
  await t.test('P1 1/4 · AC6.5/7 · leitura completa e referência histórica v1', () => {
    assert.ok(disabledCalls.some(url => url.includes('/rules/branches/main')))
    assert.ok(!disabledCalls.some(url => url.endsWith('/branches/main/protection')))
    const fullReads = calls.filter(url => url.endsWith('/branches/main/protection')).length
    assert.deepEqual({
      complete: fullReads === inspections.filter(r => !r.full).length,
      persisted: JSON.stringify(preparing.protection).includes('enforce_admins'),
      unreadable: unreadable.map(r => r.status),
      partial: partial.map(r => r.status),
      lost: lost.map(r => r.status)
    }, {
      complete: true, persisted: true, unreadable: ['blocked', 'blocked'],
      partial: ['blocked', 'blocked'], lost: ['blocked', 'blocked']
    })
    assert.ok(!JSON.stringify(unreadable).includes(marker))
    assert.notEqual(first, withoutAdmins)
    const reference = JSON.parse(proof).reference
    assert.deepEqual(reference.previous, original)
    assert.deepEqual(reference.protection, preparing.protection)
    assert.deepEqual(active.protection, preparing.protection)
    for (const control of ['required_linear_history', 'dismiss_stale_reviews'])
      assert.ok(JSON.stringify(preparing.protection).includes(control), control)
  })
  await t.test('P1 2 · AC6.5 · do_not_enforce_on_create na proposta e na prontidão', () => {
    assert.deepEqual(relaxed.map(r => r.status), ['blocked', 'blocked'])
    for (const result of relaxed)
      assert.deepEqual(difference(result, 'do_not_enforce_on_create'), [false, true])
  })
  await t.test('P1 5 · AC6.5/7 · indício local impede legado em check e restore', () => {
    assert.deepEqual(localOnly.map(r => r.status), Array(4).fill('blocked'))
    for (const result of localOnly) assert.equal(result.next, 'suspend-and-reconcile')
  })
  await t.test('P2 6 · AC6.5 · fila e aprovações no diagnóstico sem dados sensíveis', () => {
    assert.ok(!JSON.stringify(diagnoses).includes(marker))
    const queue = difference(diagnoses.merge_queue, 'merge_queue')
    assert.deepEqual([queue, difference(diagnoses.approval, 'required_approving_review_count')],
      [typeof queue?.[0] === 'boolean' ? [false, true] : ['absent', 'present'], [0, 1]])
  })
  async function verifyPending(result, reservationFiles, previousDigest, repair) {
    const count = writes.length
    assert.deepEqual(rule, original)
    assert.equal(existsSync(policy), false)
    assert.deepEqual({ status: result.status, reason: result.reason, next: result.next, reservations: reservationFiles.length },
      { status: 'blocked', reason: 'restore-pending', next: 'suspend-and-reconcile', reservations: 1 })
    const { reference } = JSON.parse(reservationFiles[0][2])
    assert.equal(reference.state, 'restoring')
    assert.deepEqual(reference.previous, original)
    assert.deepEqual(reference.protection, preparing.protection)
    blocked(await check(), /pending/)
    blocked(await unchanged(resume))
    repair()
    const retry = await proposal('restore', '--resume')
    assert.notEqual(retry, previousDigest)
    blocked(await unchanged(() => finish(previousDigest)), /proposal/)
    const restored = await finish(retry)
    assert.equal(restored.status, 'restored')
    assert.equal(restored.next, 'retire-issuer')
    assert.deepEqual(files(), [])
    assert.deepEqual(rule, original)
    assert.equal(writes.length, count)
    assert.equal((await check()).status, 'legacy')
  }
  await t.test('P2 3 · AC6.5/7 · perda de enforce_admins só na confirmação pós-limpeza', async () => {
    assert.deepEqual(writes, ['preparing', 'restoring', 'preparing', 'restoring'])
    const cleared = trace.findIndex(r => !r.registered)
    assert.ok(cleared > 0 && trace[cleared - 1].writes === writes.length)
    assert.ok(trace.slice(0, cleared).every(r => r.present))
    assert.ok(trace.slice(cleared).every(r => !r.present))
    assert.ok(trace.slice(cleared).some(r => r.full))
    await verifyPending(final, retained, rollback, () => { loseAfterClear = false })
  })

  for (const [source, independent] of [['P2 proteção clássica', true], ['P1 projeto local', false]]) {
    await t.test('Q31 · AC6.5/7 · contexto F6 só na confirmação pós-limpeza · ' + source, async () => {
      await apply('upgrade', await proposal('upgrade'))
      assert.equal(json(policy).state, 'active')
      const digest = await proposal('restore')
      const offset = inspections.length, count = writes.length
      onRead = () => {
        if (existsSync(policy)) return
        onRead = null
        if (independent) additional = ['independent', names[0]]
        else requireLocal(names[1])
      }
      const result = await apply('restore', digest)
      const reads = inspections.slice(offset)
      const cleared = reads.findIndex(r => !r.registered)
      assert.ok(cleared > 0 && reads[cleared - 1].writes === count + 1)
      assert.deepEqual(writes.slice(count), ['restoring'])
      assert.equal(onRead, null)
      assert.ok(reads.slice(0, cleared).every(r => !r.contexts.includes(names[0])))
      assert.ok(reads.slice(cleared).some(r => r.full && r.contexts.includes(names[0]) === independent))
      const repair = () => {
        if (independent) additional = ['independent']
        else save(local, project)
      }
      try {
        await verifyPending(result, files(), digest, repair)
      } catch (error) {
        repair()
        throw error
      }
    })
  }
  await t.test('Q31 P1 · AC6.5/7 · indício local impede iniciar restore com registro ativo', async () => {
    await apply('upgrade', await proposal('upgrade'))
    assert.equal(json(policy).state, 'active')
    const prior = await proposal('restore')
    const before = files(), count = writes.length
    requireLocal(names[0])
    const read = await unchanged(() => run('restore'))
    const result = await apply('restore', read.digest ?? read.proposal?.digest ?? prior)
    assert.deepEqual({ read: read.status, applied: result.status, next: result.next,
      writes: writes.length - count, registered: existsSync(policy) },
      { read: 'blocked', applied: 'blocked', next: 'suspend-and-reconcile', writes: 0, registered: true })
    assert.deepEqual(files(), before)
  })

  await t.test('Q31 P2 · AC6.5/7 · check e retorno autorizado com referência v1 equivalente', async () => {
    save(local, project)
    const adopted = structuredClone(rule), results = {}
    const outcome = ({ status, reason }) => status === 'blocked' ? `blocked (${reason})` : status
    const a = { context: 'independent', app_id: 303 }, b = { context: 'other', app_id: 404 }
    for (const mode of ['reordered', 'disabled']) {
      rule = structuredClone(adopted)
      classic = mode === 'reordered'
      additional = classic ? [a.context, b.context] : []
      // Na base v1, contexts já vinha ordenado, mas checks mantinha a ordem recebida.
      const reference = classic ? structuredClone(active.protection) :
        { summary: { enabled: false, required_status_checks: { contexts: [] } }, full: null }
      if (classic) {
        for (const source of [reference.summary, reference.full]) {
          source.required_status_checks.contexts = additional
          source.required_status_checks.checks = [b, a]
        }
      }
      save(policy, { ...active, additional, protection: reference })
      summaryChecks = fullChecks = classic ? [a, b] : []
      const diagnosis = await check()
      const plan = await unchanged(() => run('restore'))
      results[mode] = { check: outcome(diagnosis), restore: outcome(plan) }
      if (plan.status === 'proposal') {
        const count = writes.length
        const result = await apply('restore', plan.digest)
        assert.equal(result.status, 'restored')
        assert.equal(result.next, 'retire-issuer')
        assert.deepEqual(writes.slice(count), ['restoring'])
        assert.deepEqual(rule, original)
        assert.deepEqual(files(), [])
        assert.equal((await unchanged(() => run('restore'))).status, 'legacy')
      }
    }
    assert.deepEqual(results, {
      reordered: { check: 'ready', restore: 'proposal' },
      disabled: { check: 'ready', restore: 'proposal' }
    })
  })
}

const enrichedUsers = [{ id: 41, login: 'fixture-user' }, { id: 42 }]

function protectionBlock(f, result) {
  f.blocked(result)
  assert.equal(result.next, 'suspend-and-reconcile')
  assert.equal(result.proposal, undefined)
  assert.equal(result.digest, undefined)
  assert.ok(!JSON.stringify(result).includes(f.marker))
  return result.reason
}

for (const [op, planUsers, applyUsers] of [['setup', [], [{ id: 42 }]], ['upgrade', [{ id: 42 }], []]]) {
  test('Q67.3 AC6.5/7 · ' + op + ' distingue usuário ausente ou trocado na proposta e aplicação', t => transition(t, async f => {
    f.restrictUsers(enrichedUsers)
    const digest = await f.proposal(op)
    const original = structuredClone(f.remote())
    f.restrictUsers(planUsers)
    const plan = await f.unchanged(() => f.run(op))
    f.restrictUsers(applyUsers)
    const applied = await f.unchanged(() => f.apply(op, digest))
    for (const result of [plan, applied]) protectionBlock(f, result)
    assert.deepEqual(f.remote(), original)
    assert.deepEqual([plan.reason, applied.reason], ['additional-protection', 'additional-protection'])

    // Q69.1 · Manter a troca 41 → 42 e variar só mais um controle no detalhe.
    let combined
    if (op === 'setup') {
      f.restrictUsers(applyUsers, 'strict')
      combined = await f.unchanged(() => f.apply(op, digest))
    } else {
      const pairs = [{ context: 'other', app_id: 404 }, { context: 'independent', app_id: 303 }]
      f.restrictUsers(planUsers, undefined, pairs)
      assert.equal(protectionBlock(f, await f.unchanged(() => f.run(op))), 'additional-protection')
      f.restrictUsers(planUsers, undefined, pairs, [{ ...pairs[0], app_id: 303 }, { ...pairs[1], app_id: 404 }])
      combined = await f.unchanged(() => f.run(op))
    }
    assert.deepEqual(f.remote(), original)
    assert.equal(protectionBlock(f, combined), 'additional-protection')

    if (op === 'setup') {
      // Q70.1 · Na troca isolada, só o detalhe acrescenta enabled à URL do resumo.
      f.restrictUsers(applyUsers)
      f.summarizeAdmins('https://example.invalid/' + f.marker + '/enforce_admins')
      const partial = await f.unchanged(() => f.apply(op, digest))
      assert.deepEqual(f.remote(), original)
      assert.equal(protectionBlock(f, partial), 'additional-protection')
    } else {
      // Q70.2 · Com strict divergente, variar apenas a revisão comum às duas fontes.
      f.restrictUsers(planUsers, 'strict')
      assert.equal(protectionBlock(f, await f.unchanged(() => f.run(op))), 'additional-protection')
      f.reviews.required_approving_review_count = 1
      f.reviews.require_code_owner_reviews = true
      const owners = await f.unchanged(() => f.run(op))
      assert.deepEqual(f.remote(), original)
      assert.equal(protectionBlock(f, owners), 'additional-protection')
    }
  }))
}

for (const op of ['setup', 'upgrade']) {
  for (const [label, users] of [['objeto', {}], ['id nulo', [{ id: null }]]]) {
    test('Q99.8b AC6.5/7 · ' + op + ' com users ilegível em ambas as leituras · ' + label, t => transition(t, async f => {
      f.restrictUsers(enrichedUsers)
      const digest = await f.proposal(op)
      const original = structuredClone(f.remote())
      f.restrictUsers(users)
      f.summarizeUsers(users)
      const plan = await f.unchanged(() => f.run(op))
      const applied = await f.unchanged(() => f.apply(op, digest))
      assert.deepEqual(f.remote(), original)
      assert.equal(f.record(), null)
      assert.deepEqual([plan, applied].map(({ status, reason }) => [status, reason]), [
        ['blocked', 'additional-protection-unavailable'],
        ['blocked', 'additional-protection-unavailable']
      ])
      for (const result of [plan, applied]) protectionBlock(f, result)
    }))
  }
}

test('Q67.3 AC6.5/7 · consulta indisponível ou inconclusiva não comprova troca de usuário', t => transition(t, async f => {
  f.restrictUsers(enrichedUsers)
  const digest = await f.proposal('upgrade')
  f.restrictUsers(enrichedUsers, 'unavailable')
  const plan = await f.unchanged(() => f.run('setup'))
  assert.equal(protectionBlock(f, plan), 'additional-protection-unavailable')
  f.onRead(path => {
    if (path === '/branches/main/protection') throw Error('additional-protection')
  })
  const unavailable = await f.unchanged(() => f.apply('upgrade', digest))
  assert.equal(protectionBlock(f, unavailable), 'additional-protection-unavailable')
  f.onRead(null)
  f.restrictUsers(enrichedUsers, 'incomplete')
  const incomplete = await f.unchanged(() => f.run('upgrade'))
  assert.equal(protectionBlock(f, incomplete), 'additional-protection-unavailable')
  f.restrictUsers(enrichedUsers)
  await f.apply('setup', await f.proposal('setup'))
  assert.equal(f.record().state, 'preparing')
  assert.deepEqual(f.record().protection.full.restrictions.users, enrichedUsers)
}))

test('AC6.5 · histórico ambíguo entre páginas impede ativação e prontidão', t => transition(t, async f => {
  await f.apply('setup', await f.proposal('setup'))
  assert.equal(f.record().state, 'preparing')
  const observe = async op => {
    const results = {}
    const names = ['Fabrica/Review', 'FABRICA/validation']
    for (const context of [...names, 'Quality']) {
      const { statuses, status, time } = f.proveIssuer()
      if (context === 'Quality') {
        while (statuses.length < 100) statuses.push(status('other-' + statuses.length))
        statuses.push(status(context))
      } else {
        const failure = { ...status(context), state: 'failure', creator: { id: 999 }, created_at: time }
        statuses.unshift(failure, ...Array.from({ length: 99 }, (_, i) => status('other-' + i)))
      }
      results['status ' + context] = await diagnosis(op)
    }
    for (const name of [...names, 'quality']) {
      const { runs } = f.proveIssuer()
      while (runs.length < 100) runs.push({ ...runs[0], name: 'other-' + runs.length })
      runs.push({ ...runs[0], name })
      results['check ' + name] = await diagnosis(op)
    }
    return results
  }
  async function diagnosis(op) {
    const { status, issuer } = await f.unchanged(() => f.run(op))
    return [status, issuer]
  }
  const upgrade = await observe('upgrade')
  f.proveIssuer()
  await f.activate()
  assert.equal((await f.check()).status, 'ready')
  const check = await observe('check')
  const blocked = Object.fromEntries(Object.keys(upgrade).map(key => [key, ['blocked', 'verify-head-and-creator']]))
  assert.deepEqual({ upgrade, check }, { upgrade: blocked, check: blocked })
}))

for (const [withLock, op] of [[true, 'setup'], [false, 'setup'], [false, 'upgrade']]) {
  const cut = withLock ? 'primeira releitura com lock' : 'antes do lock'
  test('Q50 A · AC6.5/7 · ' + op + ' · ' + cut, t => transition(t, async f => {
    if (op === 'upgrade') {
      f.proveIssuer()
      await f.activate()
      assert.equal((await f.check()).status, 'ready')
      rmSync(f.bindings()[0][0]) // Adesão v1 anterior à descoberta por destino.
    }
    const lock = f.policy + '.lock'
    const original = structuredClone(f.remote()), previous = f.record(), writes = [...f.writes]
    const prior = await f.proposal(op)
    let reservation, acquisition, guarded, stopped = false
    const interrupt = () => {
      stopped = true
      throw Object.assign(Error('interrupção na aquisição'), { code: 'EIO' })
    }
    const write = fs.writeFile
    const fault = t.mock.method(fs, 'writeFile', async (path, data, options) => {
      if (path === lock) {
        guarded = existsSync(lock + '.resume')
        acquisition = f.bindings()
        reservation = JSON.parse(data)
        if (!withLock) interrupt()
      }
      return write(path, data, options)
    })
    syncBuiltinESMExports()
    f.onRead(() => { if (existsSync(lock)) interrupt() })
    try { f.blocked(await f.apply(op, prior)) } finally {
      f.onRead(null)
      fault.mock.restore()
      syncBuiltinESMExports()
    }
    assert.ok(stopped && guarded)
    assert.equal(existsSync(lock), withLock)
    assert.equal(reservation.op, op)
    if (withLock) assert.deepEqual(JSON.parse(readFileSync(lock, 'utf8')), reservation)
    assert.deepEqual(f.record(), previous)
    assert.deepEqual(f.remote(), original)
    assert.deepEqual(f.writes, writes)
    const routes = ['ship', 'reconcile']
    if (withLock) await f.unchanged(() => f.ship(true, { FABRICA_POLICY: f.policy }, routes))
    await f.unchanged(() => f.ship(true, {}, routes))
    if (!withLock) await f.unchanged(() => f.ship(true, { FABRICA_POLICY: f.policy }, routes))
    assert.equal(acquisition.length, 1, 'aquisição visível por destino antes do lock')
    assert.deepEqual(f.bindings(), acquisition)
    const [[path, bytes]] = acquisition
    assert.equal(JSON.parse(bytes).path, f.policy)
    for (const value of [op, reservation.id, process.pid]) assert.ok(bytes.includes(JSON.stringify(value)))
    assert.match(bytes, /[a-f0-9]{64}/)
    assert.doesNotMatch(bytes, /previous|proofs|policyVersion|private-fixture-value/)

    const resume = () => f.unchanged(() => f.run(op, '--resume'))
    const finish = digest => f.apply(op, digest, '--resume')
    // Q68.1 · Conferir a precedência após exercitar também a recuperação normal.
    f.restrictUsers([])
    const live = await resume()
    if (withLock) f.blocked(live, /^busy$/)
    f.restrictUsers()
    f.blocked(await resume(), /busy/)
    let code = 'EPERM'
    t.mock.method(process, 'kill', () => { throw Object.assign(Error(), { code }) })
    f.blocked(await resume(), /busy/)
    let uncertain, dead
    if (!withLock) {
      f.restrictUsers([])
      uncertain = await f.unchanged(() => f.apply(op, prior))
    }
    code = 'ESRCH'
    if (withLock) {
      f.restrictUsers([])
      f.blocked(await resume(), /^reconciliation-pending$/)
    } else dead = await f.unchanged(() => f.run(op))
    f.restrictUsers()
    f.blocked(await f.unchanged(() => f.run('restore', '--resume')))
    f.target.id = 43
    f.blocked(await resume())
    if (!withLock) {
      f.restrictUsers([])
      f.blocked(await f.unchanged(() => f.run(op)), /^additional-protection$/)
      f.blocked(await resume(), /^additional-protection$/)
      f.restrictUsers()
    }
    f.target.id = 42
    const plan = await resume()
    assert.equal(plan.status, 'proposal')
    assert.match(plan.digest, /^[a-f0-9]{64}$/)
    assert.notEqual(plan.digest, prior)
    f.blocked(await f.unchanged(() => finish(prior)))
    if (withLock) {
      rmSync(lock)
      f.blocked(await f.unchanged(() => finish(plan.digest)))
      writeFileSync(lock, JSON.stringify(reservation))
    }
    let competitor
    f.onRead(async () => {
      if (!existsSync(lock + '.resume')) return
      f.onRead(null)
      competitor = await f.unchanged(() => finish(plan.digest))
      if (withLock) f.afterPreparation(interrupt)
    })
    let result = await finish(plan.digest)
    assert.equal(competitor?.reason, 'busy')
    if (withLock) {
      f.blocked(result)
      assert.equal(f.record()?.state, 'preparing')
      assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')), { path: f.policy })
      assert.equal(JSON.parse(readFileSync(lock, 'utf8')).id, reservation.id)
      await f.unchanged(() => f.ship(true))
      const retry = await resume()
      assert.equal(retry.status, 'proposal')
      assert.notEqual(retry.digest, plan.digest)
      result = await finish(retry.digest)
    }
    assert.equal(result.observed?.state, previous ? 'active' : 'preparing')
    assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')), { path: f.policy })
    assert.deepEqual(f.files().map(([name]) => name), ['policy.json'])
    assert.equal(f.record().state, previous ? 'active' : 'preparing')
    if (previous) assert.deepEqual(f.record(), previous)
    assert.deepEqual(f.writes, writes)
    assert.deepEqual(f.remote(), original)
    f.blocked(await f.unchanged(() => finish(plan.digest)), /missing-reservation/)
    if (!withLock) {
      const busy = { status: 'blocked', reason: 'busy', next: 'wait-for-writer' }
      assert.deepEqual({ live, uncertain, dead }, {
        live: busy, uncertain: busy,
        dead: { status: 'blocked', reason: 'reconciliation-pending', next: 'suspend-and-reconcile' }
      })
    }
  }))
}

for (const change of ['nome da regra', 'emissor de /user', 'política concorrente']) {
  test('Q51 A · AC6.5/7 · divergência sob reserva · ' + change, t => transition(t, async f => {
    const lock = f.policy + '.lock'
    const prior = await f.proposal('setup')
    let result, visible, acquisition, retained, concurrent = null, reads = 0
    const capture = () => {
      acquisition = f.bindings()
      retained = f.files().filter(([name]) => name !== 'policy.json.lock.resume')
    }
    const { unlink, lstat } = fs
    const removal = t.mock.method(fs, 'unlink', async path => {
      await unlink(path)
      if (path === lock) visible = f.bindings()
    })
    const inspection = t.mock.method(fs, 'lstat', async (path, ...args) => {
      // A primeira consulta confere a posse. A segunda inicia a releitura de setup.
      if (change === 'política concorrente' && path === f.policy && existsSync(lock) && ++reads === 2) {
        concurrent = JSON.parse(readFileSync(lock, 'utf8')).reference
        writeFileSync(path, JSON.stringify(concurrent, null, 2), { flag: 'wx' })
        capture()
      }
      return lstat(path, ...args)
    })
    syncBuiltinESMExports()
    f.onRead((path, user) => {
      if (!existsSync(lock)) return
      if (change === 'emissor de /user' && path === 'user') user.id = 203
      else if (change === 'nome da regra' && path === '/rulesets/7') f.remote().name = 'changed'
      else return
      f.onRead(null)
      capture()
    })
    try { result = await f.apply('setup', prior) } finally {
      f.onRead(null)
      inspection.mock.restore()
      removal.mock.restore()
      syncBuiltinESMExports()
    }
    assert.equal(acquisition?.length, 1, 'intervenção sob reserva com aquisição visível')
    assert.deepEqual(f.writes, [])
    if (change === 'nome da regra') {
      f.blocked(result, /^proposal-mismatch$/)
      assert.equal(visible?.length, 1, 'aquisição mantida até a retirada do lock')
      assert.deepEqual(f.bindings(), [])
      assert.deepEqual(f.files(), [])
      f.ship(false)
      return
    }
    if (change === 'política concorrente') assert.equal(concurrent.state, 'preparing')
    assert.deepEqual(f.record(), concurrent)
    await f.unchanged(() => f.ship(true, {}, ['ship', 'reconcile']))
    f.blocked(result, /^reconciliation-pending$/)
    assert.equal(visible, undefined)
    assert.deepEqual(f.bindings(), acquisition)
    assert.deepEqual(f.files(), retained)
  }))
}

test('Q49 A · AC6.5/7 · mudança só no vínculo invalida o digest de retorno', t => transition(t, async f => {
  f.proveIssuer()
  await f.activate()
  const prior = await f.proposal('restore')
  const registered = f.bindings()
  assert.equal(registered.length, 1)
  const [[path]] = registered
  rmSync(path)
  const migration = await f.proposal('restore')
  assert.notEqual(migration, prior)
  f.blocked(await f.unchanged(() => f.apply('restore', prior)), /proposal/)
  writeFileSync(path, '{')
  f.blocked(await f.unchanged(() => f.apply('restore', migration)))
  assert.equal(f.record().state, 'active')
}))

for (const keepLock of [true, false]) {
  test('Q49 A · AC6.5/7 · limpeza interrompida ' + (keepLock ? 'com' : 'sem') + ' reserva', t => transition(t, async f => {
    f.proveIssuer()
    await f.activate()
    const active = readFileSync(f.policy)
    const initial = f.bindings()
    const lock = f.policy + '.lock'
    const prior = await f.proposal('restore')
    const unlink = fs.unlink
    let reservation, marked
    // Interrompe exatamente na liberação da reserva, antes da retirada do vínculo.
    const fault = t.mock.method(fs, 'unlink', async path => {
      if (path !== lock) return unlink(path)
      reservation = JSON.parse(readFileSync(lock, 'utf8'))
      marked = f.bindings()
      if (!keepLock) await unlink(path)
      throw Object.assign(Error('interrupção simulada'), { code: 'EIO' })
    })
    syncBuiltinESMExports()
    let pending
    try { pending = await f.apply('restore', prior) } finally {
      fault.mock.restore()
      syncBuiltinESMExports()
    }
    f.blocked(pending)
    assert.equal(f.record(), null)
    assert.equal(existsSync(lock), keepLock)
    assert.ok(reservation?.id)
    assert.deepEqual(f.remote(), reservation.reference.previous)
    assert.deepEqual(f.bindings(), marked)
    await t.test('Ship bloqueia durante a limpeza ' + (keepLock ? 'com' : 'sem') + ' lock', () => f.unchanged(() => f.ship(true)))
    assert.equal(marked.length, 1, 'marcador gravado sob reserva antes de liberar o lock')
    const [[path, bytes]] = marked
    assert.equal(path, initial[0][0])
    assert.ok(bytes.includes(reservation.id))
    assert.match(bytes, /[a-f0-9]{64}/)
    assert.doesNotMatch(bytes, /previous|proofs|policyVersion|private-fixture-value/)
    const resume = () => f.unchanged(() => f.run('restore', '--resume'))
    const finish = digest => f.apply('restore', digest, '--resume')
    let divergent, unavailable
    if (keepLock) {
      f.blocked(await resume(), /busy|occupied/)
      t.mock.method(process, 'kill', () => { throw Object.assign(Error(), { code: 'ESRCH' }) })
      f.restrictUsers([{ id: 42 }])
      f.blocked(await resume(), /^restore-pending$/)
      f.restrictUsers()
    } else {
      f.blocked(await f.check())
      f.blocked(await f.unchanged(() => f.run('restore')))
      f.blocked(await f.unchanged(() => f.run('upgrade')))
      // Q68.2 · O marcador ainda identifica a limpeza após a liberação do lock.
      const upgrade = () => f.unchanged(() => f.run('upgrade'))
      f.restrictUsers([{ id: 42 }])
      divergent = await upgrade()
      f.restrictUsers(enrichedUsers, 'unavailable')
      unavailable = await upgrade()
      f.restrictUsers()
      for (const value of [initial[0][1], '{', null]) {
        rmSync(path)
        if (value === null) mkdirSync(path)
        else writeFileSync(path, value)
        f.blocked(await f.check())
        f.blocked(await resume(), value === initial[0][1] ? /missing-reservation/ : undefined)
        f.restrictUsers([{ id: 42 }])
        f.blocked(await upgrade(), /^additional-protection$/)
        f.restrictUsers()
        await f.unchanged(() => f.ship(true))
        if (value === null) rmSync(path, { recursive: true })
        writeFileSync(path, bytes)
      }
    }
    const plan = await resume()
    assert.equal(plan.status, 'proposal')
    assert.match(plan.digest, /^[a-f0-9]{64}$/)
    assert.notEqual(plan.digest, prior)
    f.blocked(await f.unchanged(() => finish(prior)))
    let competitor
    if (!keepLock) {
      for (const vary of [
        changed => { f.target.id = changed ? 43 : 42 },
        changed => { f.remote().name = changed ? 'changed' : 'custom' },
        f.changeProtection,
        changed => changed ? writeFileSync(f.policy, active) : rmSync(f.policy),
        changed => changed ? writeFileSync(lock, JSON.stringify(reservation)) : rmSync(lock)
      ]) {
        vary(true)
        f.blocked(await resume())
        f.blocked(await f.unchanged(() => finish(plan.digest)))
        vary(false)
      }
      // Mudanças depois da primeira consulta, já sob a guarda de retomada.
      for (const [file, value] of [[lock, JSON.stringify(reservation)], [path, initial[0][1]]]) {
        f.onRead(() => {
          if (!existsSync(lock + '.resume')) return
          f.onRead(null)
          writeFileSync(file, value)
        })
        f.blocked(await finish(plan.digest))
        assert.equal(readFileSync(file, 'utf8'), value)
        if (file === lock) rmSync(lock)
        else writeFileSync(path, bytes)
      }
      f.onRead(async () => {
        if (!existsSync(lock + '.resume')) return
        f.onRead(null)
        competitor = await f.unchanged(() => finish(plan.digest))
      })
    }
    const result = await finish(plan.digest)
    if (!keepLock) assert.equal(competitor?.reason, 'busy')
    assert.equal(result.status, 'restored')
    assert.equal(result.next, 'retire-issuer')
    assert.deepEqual(f.writes, ['preparing', 'restoring'])
    assert.deepEqual(f.files(), [])
    assert.deepEqual(f.bindings(), [])
    assert.equal((await f.check()).status, 'legacy')
    f.ship(false)
    if (!keepLock) {
      const restoring = { status: 'blocked', reason: 'restore-pending', next: 'suspend-and-reconcile' }
      assert.deepEqual({ divergent, unavailable }, { divergent: restoring, unavailable: restoring })
    }
  }))
}

const reviewVetoes = ['require_code_owner_review', 'require_last_push_approval']
function beforeAdoption(op, f, expected, project) {
  return decideF6(op, { expected, project, record: null, ruleset: f.remote(), effective: f.remote(),
    canWrite: true, actionsId: 15368 })
}

for (const field of reviewVetoes) {
  test('Q99.10b AC6.5/7 · veto remoto isolado com contagem zero · ' + field, t => transition(t, async f => {
    rmSync(f.local)
    const review = f.remote().rules.find(rule => rule.type === 'pull_request').parameters
    assert.equal(review.required_approving_review_count, 0)
    review[field] = true
    const differences = {}
    const expected = [{ field, expected: false, observed: true }]
    for (const op of ['check', 'setup', 'upgrade']) {
      const result = await f.unchanged(() => f.run(op))
      assert.equal(result.status, op === 'check' ? 'legacy' : 'blocked', op)
      assert.equal(result.proposal, undefined)
      assert.ok(!JSON.stringify(result).includes(f.marker))
      differences[op] = result.differences.filter(d => d.field === field)
      const decision = beforeAdoption(op, f, result.expected, null)
      assert.equal(decision.status, result.status)
      assert.equal(decision.effect, null)
      assert.deepEqual(decision.differences, expected)
    }
    assert.equal((await f.unchanged(() => f.run('restore'))).status, 'legacy')
    assert.equal(existsSync(f.local), false)
    assert.deepEqual(differences, { check: expected, setup: expected, upgrade: expected })
  }))
}

const reviewers = [{ id: 82736191 }, { id: 82736192 }]
const reviewerCount = { field: 'required_reviewers', expected: 0, observed: 2 }
const booleans = reviewVetoes.map(field => ({ field, expected: false, observed: true }))
const together = { require_code_owner_review: true, require_last_push_approval: true, required_reviewers: reviewers }
for (const [label, local, parameters, vetoes, projectCount, resumeOp] of [
  ...reviewVetoes.map((field, i) => [field, 'válido', { [field]: true }, [booleans[i]]]),
  ...['ausente', 'válido'].flatMap(local => [
    ['só revisores', local, { required_reviewers: reviewers }, [reviewerCount]],
    ['vetos simultâneos', local, together, [...booleans, reviewerCount]]
  ]),
  ['sigilo dos revisores', 'lista vazia', { required_reviewers: reviewers }, [reviewerCount], 2],
  ['formato indeterminável', 'lista vazia', { required_reviewers: reviewers[0] }, [], null],
  ['formato indeterminável', 'ausente', { required_reviewers: reviewers[0] }, [], undefined, 'setup'],
  ['formato indeterminável', 'parâmetro omitido', { required_reviewers: reviewers[0] }, [], undefined, 'upgrade'],
  ['inativos', 'lista vazia', { required_reviewers: [] }, []],
  ['opcionais ausentes', 'válido', null, []]
]) {
  const criterion = resumeOp ? 'Q99.12a/b' : 'Q99.11a/b'
  test(criterion + ' AC6.5 · ' + label + ' · projeto ' + local, t => transition(t, async f => {
    const review = rule => rule.rules.find(item => item.type === 'pull_request').parameters
    const project = JSON.parse(readFileSync(f.local, 'utf8'))
    if (local === 'ausente') rmSync(f.local)
    if (local === 'lista vazia') {
      review(project).required_reviewers = []
      writeFileSync(f.local, JSON.stringify(project))
    }
    const remote = review(f.remote())
    assert.equal(remote.required_approving_review_count, 0)
    if (parameters === null) {
      for (const field of reviewVetoes) delete remote[field]
    } else Object.assign(remote, parameters)
    const projectOK = projectCount === undefined
    const projected = projectOK ? [] : [{ field: 'project.required_reviewers', expected: 0, observed: projectCount }]
    const fields = [...reviewVetoes, 'required_reviewers', 'project.required_reviewers']
    const byField = (a, b) => a.field.localeCompare(b.field)
    const observed = {}, expected = {}, exposed = []
    if (resumeOp) {
      assert.ok(!Object.hasOwn(review(project), 'required_reviewers'))
      f.proveIssuer()
    }
    const count = parameters?.required_reviewers === undefined ? undefined :
      Array.isArray(parameters.required_reviewers) ? parameters.required_reviewers.length : null
    const inspectReport = (key, result) => {
      let invalid = false
      const serialized = JSON.stringify(result, (field, value) => {
        if (field === 'required_reviewers' && value !== count) invalid = true
        return value
      })
      if (invalid) exposed.push(key + ' · formato')
      if (reviewers.some(({ id }) => serialized.includes(String(id)))) exposed.push(key + ' · identidade')
      if (!result.proposal) return
      const { effective, previous, delta } = result.proposal
      if (resumeOp) assert.ok(delta.remote)
      const rules = { effective, previous, ...(delta.remote && { 'delta.remote': delta.remote }) }
      for (const [path, rule] of Object.entries(rules)) {
        const params = review(rule)
        if (Object.hasOwn(params, 'required_reviewers') !== (count !== undefined) ||
            params.required_reviewers !== count) exposed.push(key + ' · ' + path)
      }
    }
    let prior
    for (const op of ['check', 'setup', 'upgrade']) {
      const report = await f.unchanged(() => f.run(op))
      const decision = beforeAdoption(op, f, report.expected, local === 'ausente' ? null : project)
      const status = op === 'check' ? 'legacy' : vetoes.length || !projectOK ? 'blocked' : 'proposal'
      assert.equal(report.status, status, op)
      assert.equal(report.protection.projectOK, projectOK, op)
      assert.equal(decision.status, status, op)
      assert.equal(decision.effect, null)
      if (status === 'blocked') {
        assert.equal(report.reason, projectOK ? 'baseline' : 'project')
        assert.equal(decision.reason, vetoes.length ? 'baseline' : 'project')
      }
      if (status === 'proposal') assert.ok(report.proposal)
      else {
        assert.equal(report.proposal, undefined)
        assert.equal(decision.proposed, undefined)
      }
      if (op === resumeOp) prior = report.digest
      for (const [source, result] of [['decideF6', decision], ['runF6', report]]) {
        const key = source + ' ' + op
        inspectReport(key, result)
        observed[key] = (result.differences ?? []).filter(d => fields.includes(d.field)).sort(byField)
        expected[key] = [...vetoes, ...(source === 'runF6' ? projected : [])].sort(byField)
      }
    }
    assert.equal((await f.unchanged(() => f.run('restore'))).status, 'legacy')
    if (local === 'ausente') assert.equal(existsSync(f.local), false)
    else assert.deepEqual(JSON.parse(readFileSync(f.local, 'utf8')), project)
    assert.deepEqual(observed, expected)
    if (resumeOp) {
      remote.required_reviewers = reviewers[1]
      const next = await f.unchanged(() => f.run(resumeOp))
      assert.equal(next.status, 'proposal')
      assert.ok(next.proposal)
      inspectReport('troca ' + resumeOp, next)
      assert.match(prior, /^[a-f0-9]{64}$/)
      assert.match(next.digest, /^[a-f0-9]{64}$/)
      assert.notEqual(next.digest, prior)
      const stale = await f.unchanged(() => f.apply(resumeOp, prior))
      f.blocked(stale, /^proposal-mismatch$/)
      inspectReport('recusa', stale)

      f.afterPreparation(() => { throw Error('interrupção após preparar') })
      f.blocked(await f.apply(resumeOp, next.digest), /^reconciliation-pending$/)
      assert.deepEqual(review(f.record().previous).required_reviewers, reviewers[1])
      assert.deepEqual(f.writes, [])
      t.mock.method(process, 'kill', () => { throw Object.assign(Error(), { code: 'ESRCH' }) })
      const resumed = await f.unchanged(() => f.run(resumeOp, '--resume'))
      assert.equal(resumed.status, 'proposal')
      assert.ok(resumed.proposal)
      assert.equal(resumed.protection.projectOK, true)
      assert.deepEqual(resumed.differences.filter(d => fields.includes(d.field)), [])
      inspectReport('retomada ' + resumeOp, resumed)
      await f.apply(resumeOp, resumed.digest, '--resume')
      assert.equal(f.record().state, 'active')
      assert.deepEqual(review(f.remote()).required_reviewers, reviewers[1])
    }
    assert.deepEqual(exposed, [], 'sigilo e quantidade de revisores no relatório inteiro')
  }))
}

for (const list of ['secrets', 'workflows']) {
  test('Q99.10c AC6.6 · check isola metadados inconclusivos de ' + list, t => transition(t, async f => {
    f.proveIssuer()
    await f.activate()
    const secret = { name: 'RELEASE_PLEASE_TOKEN', value: f.marker }
    const workflow = { path: '.github/workflows/release-please.yml', state: 'active' }
    Object.assign(f.releaseLists, { secrets: [secret], workflows: [workflow] })
    const inspect = async () => {
      const result = await f.check()
      assert.ok(!JSON.stringify(result).includes(f.marker))
      return { status: result.status, release: result.release, evidence: result.releaseEvidence }
    }
    const expected = (token, workflow, automatic) => ({
      status: 'ready', release: { manual: 'proven', automatic },
      evidence: { token, workflow, permission: 'unknown', manualProven: true, automaticProven: false }
    })
    const secrets = list === 'secrets'
    const unknown = secrets ? expected('unknown', true, 'unknown') : expected('present', 'unknown', 'unknown')
    assert.deepEqual(await inspect(), expected('present', true, 'unknown'))
    f.releaseLists[list] = []
    assert.deepEqual(await inspect(), secrets
      ? expected('absent', true, 'unavailable') : expected('present', false, 'unavailable'))
    f.onRead(path => { if (path === '/actions/' + list) throw Error(f.marker) })
    assert.deepEqual(await inspect(), unknown)
    f.onRead(null)
    const cases = secrets
      ? [[null], [{}], [{ name: ' ' }], [secret, {}]]
      : [[null], [{}], [{ path: workflow.path }], [{ state: 'active' }], [workflow, null]]
    const observed = []
    for (const items of cases) {
      f.releaseLists[list] = items
      observed.push(await inspect())
    }
    f.releaseLists[secrets ? 'workflows' : 'secrets'] = []
    f.releaseLists[list] = [{}]
    observed.push(await inspect())
    assert.deepEqual(observed, [...cases.map(() => unknown), secrets
      ? expected('unknown', false, 'unavailable') : expected('absent', 'unknown', 'unavailable')])
  }))
}

for (const field of ['merge_queue', 'required_approving_review_count']) {
  test('AC6.5/7 · check pré-adesão com desvio apenas remoto · ' + field, t => transition(t, async f => {
    rmSync(f.local)
    const { rules } = f.remote()
    if (field === 'merge_queue') rules.push({ type: field })
    else rules.find(r => r.type === 'pull_request').parameters[field] = 1
    const result = await f.check()
    assert.equal(existsSync(f.local), false)
    assert.equal(result.status, 'legacy')
    assert.equal(result.next, 'keep-legacy')
    assert.ok(!JSON.stringify(result).includes(f.marker))
    const diff = result.differences.find(d => d.field.split('.').at(-1) === field)
    const queue = typeof diff?.expected === 'boolean' ? [false, true] : ['absent', 'present']
    assert.deepEqual(diff && [diff.expected, diff.observed], field === 'merge_queue' ? queue : [0, 1])
  }))
}

for (const source of ['repositório', 'regra']) {
  const name = 'AC6.5/7 · veto a squash no perfil de ' + source + ' · '
  test(name + 'check diagnostica sem alterar o legado', t => transition(t, async f => {
    f.veto(source)
    const result = await f.check()
    assert.equal(result.status, 'legacy')
    assert.ok(!JSON.stringify(result).includes(f.marker))
    assert.ok(result.differences.some(d => /squash|allowed_merge_methods/i.test(d.field)),
      'check deve indicar o veto a squash')
  }))

  for (const op of ['setup', 'upgrade']) {
    test(name + op + ' recusa proposta e preparação sem escrita', t => transition(t, async f => {
      const compatible = await f.proposal(op)
      f.veto(source)
      const before = structuredClone(f.remote())
      const plan = await f.unchanged(() => f.run(op))
      const applied = await f.apply(op, plan.digest ?? compatible)
      assert.deepEqual(f.remote(), before)
      assert.deepEqual({ proposal: plan.status, applied: applied.status, local: f.record()?.state,
        files: f.files().length, writes: f.writes }, {
        proposal: 'blocked', applied: 'blocked', local: undefined, files: 0, writes: []
      })
    }))
  }

  test(name + 'reconfere proposta compatível ao aplicar', t => transition(t, async f => {
    const digest = await f.proposal('upgrade')
    f.veto(source)
    const result = await f.apply('upgrade', digest)
    f.blocked(result)
    assert.deepEqual([f.files().length, f.writes], [0, []])
  }))

  test(name + 'interrompe após preparar e conserva a reserva', t => transition(t, async f => {
    f.proveIssuer()
    const digest = await f.proposal('upgrade')
    let changed = false
    f.afterPreparation(() => {
      f.veto(source)
      changed = true
    })
    const result = await f.apply('upgrade', digest)
    assert.ok(changed)
    assert.deepEqual([result.status, f.record()?.state, f.writes, f.files().map(([name]) => name).sort()],
      ['blocked', 'preparing', [], ['policy.json', 'policy.json.lock']])
    f.blocked(await f.check())
  }))

  test(name + 'impede prontidão e preserva restore autorizado', t => transition(t, async f => {
    f.proveIssuer()
    await f.activate()
    assert.equal((await f.check()).status, 'ready')
    const previous = f.existing(source)
    const check = await f.check()
    const upgrade = await f.unchanged(() => f.run('upgrade'))
    const restored = await f.apply('restore', await f.proposal('restore'))
    assert.equal(restored.status, 'restored')
    assert.deepEqual(f.writes, ['preparing', 'restoring'])
    assert.deepEqual(f.remote(), previous)
    assert.deepEqual(f.files(), [])
    assert.deepEqual([check.status, upgrade.status], ['blocked', 'blocked'])
  }))
}
