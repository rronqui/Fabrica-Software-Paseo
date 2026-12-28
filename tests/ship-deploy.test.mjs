import assert from 'node:assert/strict';
import processes from 'node:child_process';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import path from 'node:path';
import { Writable } from 'node:stream';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ship = fileURLToPath(new URL('../ship/bin/ship.mjs', import.meta.url));
const cwd = fileURLToPath(new URL('..', import.meta.url));
const head = 'a'.repeat(40);
const url = stage => 'https://privado.invalid/' + stage;
const marker = 'EVENTO ';

function simulate(scenario) {
  if (scenario === 'bloqueio assíncrono') {
    const stderr = new Writable({
      write(chunk, _encoding, done) {
        setImmediate(() => {
          fs.writeSync(2, chunk);
          done();
        });
      },
    });
    Object.defineProperty(process, 'stderr', { value: stderr });
  }
  const root = process.cwd();
  const record = event => fs.writeSync(2, marker + event + '\n');
  let stage = 'antiga';
  const versions = { 'privado-antiga': '1.0.0', 'privado-nova': '1.1.0' };
  const unit = { 'release-type': 'node', 'initial-version': '1.0.0', 'include-component-in-tag': true };
  function config() {
    if (scenario === 'pacote') return {};
    const commands = {
      stopCommand: 'privado-stop', startCommand: 'privado-start-' + stage, buildCommand: 'privado-build-' + stage,
    };
    if (scenario === 'build falho sem stop') delete commands.stopCommand;
    if (scenario === 'sem sinal' && stage === 'antiga') return commands;
    return { ...commands, versionCheckUnit: 'privado-' + stage, versionCheckUrl: url(stage),
      versionCheckTimeoutMs: stage === 'nova' ? 500 : 750 };
  }

  // Os arquivos da implantação só existem no subprocesso, em memória.
  const files = new Map([
    ['ship.config.json', config],
    ['release-please-config.json', () => ({ packages: { 'privado-antiga': unit, 'privado-nova': unit } })],
    ['.release-please-manifest.json', () => versions],
    ...Object.keys(versions).map(name => [path.join(name, 'package.json'), () => ({ version: versions[name] })]),
  ]);
  const lookup = file => typeof file === 'string' && files.get(path.relative(root, file));
  const { existsSync, readFileSync, realpathSync, lstatSync } = fs;
  fs.existsSync = file => Boolean(lookup(file)) || existsSync(file);
  fs.readFileSync = (file, ...args) => lookup(file) ? JSON.stringify(lookup(file)()) : readFileSync(file, ...args);
  fs.realpathSync = file => lookup(file) ? file : realpathSync(file);
  fs.lstatSync = file => lstatSync(lookup(file) ? ship : file);

  const unexpected = () => { record('inesperado'); throw Error('processo inesperado'); };
  for (const method of ['exec', 'execSync', 'execFile', 'spawn', 'fork']) processes[method] = unexpected;
  processes.execFileSync = (cmd, args) => {
    if (cmd === 'gh' && args[0] === 'repo') {
      if (scenario === 'gh ausente') {
        record('gh ausente');
        throw Object.assign(new Error('spawnSync gh ENOENT'), { code: 'ENOENT', syscall: 'spawnSync gh' });
      }
      return 'privado/projeto';
    }
    if (cmd === 'gh' && args[0] === 'api') return 'main';
    if (cmd !== 'git') return unexpected();
    switch (args[0]) {
      case 'rev-parse': return args[1] === '--show-toplevel' ? root : head;
      case 'branch': return 'main';
      case 'status': return ['bloqueio', 'bloqueio assíncrono'].includes(scenario) ? ' M privado' : '';
      case 'rev-list': return '0';
      case 'fetch': case 'diff': return '';
      case 'pull': record('pull'); stage = 'nova'; return '';
      case 'reset': record(args.join(' ')); stage = 'antiga'; return '';
      default: return unexpected();
    }
  };
  processes.spawnSync = command => {
    record(command);
    if (scenario === 'alvo alterado no start' && command === 'privado-start-nova') versions['privado-nova'] = '9.9.9';
    if (scenario === 'build falho sem stop' && command === 'privado-build-nova') return { status: 1 };
    const partial = scenario === 'start parcial' && command === 'privado-start-nova';
    const unsafe = scenario === 'sem parada' && stage === 'nova' && command === 'privado-stop';
    return { status: partial || unsafe ? 1 : 0 };
  };
  syncBuiltinESMExports();
  const schedule = globalThis.setTimeout;
  globalThis.setTimeout = (callback, ms) => {
    record('timer ' + ms);
    return schedule(callback, ms === 100 ? 0 : ms);
  };
  globalThis.fetch = async endpoint => {
    record(endpoint);
    const old = endpoint === url('antiga');
    if (old && scenario === 'silêncio') throw Error('privado-erro');
    const status = old && scenario === 'HTTP inválido' ? 503 : 200;
    const exact = old ? scenario !== 'divergência' : scenario === 'sucesso';
    const version = exact ? (old ? '1.0.0' : '1.1.0') : (old ? '8.8.8' : '9.9.9');
    return { status, text: async () => 'privado-corpo v' + version };
  };
}

function deploy(scenario, runId) {
  const result = processes.spawnSync(process.execPath, ['--import', import.meta.url, ship, 'deploy'], {
    cwd, encoding: 'utf8', timeout: 2000, env: { ...process.env, NODE_OPTIONS: '', SHIP_DEPLOY_DOUBLE: scenario,
      FABRICA_RUN_ROOT: undefined, FABRICA_RUN_ID: runId },
  });
  if (result.error) throw result.error;
  return result;
}

function probe(stage, count) {
  const timeout = stage === 'nova' ? 500 : 750;
  return Array.from({ length: count }, (_, i) =>
    [...(i ? ['timer 100'] : []), 'timer ' + timeout, url(stage)]).flat();
}

if (process.env.SHIP_DEPLOY_DOUBLE) {
  simulate(process.env.SHIP_DEPLOY_DOUBLE);
} else {
  test('0142 · deploy da demanda sem registro bloqueia antes da parada', () => {
    const result = deploy('sucesso', 'registro-ausente-0142');
    assert.equal(result.status, 1);
    assert.match(result.stderr, /REGISTRATION_REQUIRED/);
    assert.match(result.stderr, /^DEPLOY .*"status":"BLOCKED"/m);
    assert.doesNotMatch(result.stderr, /^EVENTO /m);
  });

  test('deploy · preserva resumo de bloqueio com stderr assíncrono', () => {
    const result = deploy('bloqueio assíncrono');
    assert.equal(result.status, 1, result.stderr);
    assert.doesNotMatch(result.stderr, /^EVENTO /m);
    const lines = result.stderr.trimEnd().split(/\r?\n/);
    assert.equal(lines.filter(line => line.startsWith('DEPLOY ')).length, 1, 'Resumo DEPLOY perdido antes da saída');
    assert.match(lines.at(-1), /^DEPLOY .*"status":"BLOCKED"/);
  });

  test('deploy · preserva orientação legada quando gh está ausente', () => {
    const result = deploy('gh ausente');
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /^EVENTO gh ausente\r?$/m);
    assert.match(result.stderr, /binário ausente ou fora do PATH: gh/, 'Diagnóstico legado de gh ausente foi perdido');
    const lines = result.stderr.trimEnd().split(/\r?\n/);
    assert.equal(lines.filter(line => line.startsWith('DEPLOY ')).length, 1, 'Esperado um único resumo para a falha de gh');
    assert.match(lines.at(-1), /^DEPLOY .*"status":"BLOCKED"/);
  });

  const update = ['privado-stop', 'pull', 'privado-build-nova', 'privado-start-nova'];
  const restore = ['privado-stop', 'reset --hard ' + head, 'privado-build-antiga', 'privado-start-antiga'];
  for (const scenario of ['sucesso', 'pacote', 'bloqueio', 'retorno', 'silêncio', 'HTTP inválido',
    'divergência', 'sem sinal', 'sem parada', 'start parcial', 'alvo alterado no start', 'build falho sem stop']) {
    test('deploy · ' + scenario, () => {
      const result = deploy(scenario);
      const stderr = result.stderr.trimEnd().split(/\r?\n/);
      const stdout = result.stdout.trimEnd().split(/\r?\n/);
      const events = stderr.filter(line => line.startsWith(marker)).map(line => line.slice(marker.length));
      const status = ({ sucesso: 'CONFIRMED', pacote: 'UNVERIFIED', bloqueio: 'BLOCKED' })[scenario] ?? 'FAILED';
      const failed = status === 'FAILED';
      const code = Number(failed || status === 'BLOCKED');
      assert.equal(result.status, code, result.stderr);
      assert.ok(!events.includes('inesperado'), result.stderr);
      assert.ok(events.includes('pull') || scenario === 'bloqueio', result.stderr);
      const summaries = [...stdout, ...stderr].filter(line => line.startsWith('DEPLOY '));
      assert.equal(summaries.length, 1, 'Esperado um único resumo final DEPLOY');
      const [line] = summaries;
      assert.equal((code ? stderr : stdout).at(-1), line);
      assert.doesNotMatch(line, /privado|https?:|[/\\]|reset --hard|restaur.*dados/i);
      const summary = JSON.parse(line.slice(7));
      assert.equal(line, 'DEPLOY ' + JSON.stringify(summary));
      const { durationMs, cause, action, ...fields } = summary;
      assert.ok(Number.isFinite(durationMs) && durationMs >= 0);
      if (code) assert.match(cause, /^[\w.-]+$/);
      else assert.equal(cause, null);
      assert.match(action, /\S/);

      const changed = scenario === 'alvo alterado no start';
      const noStop = scenario === 'build falho sem stop';
      if (changed) assert.equal(cause, 'VERSION_SOURCE');
      if (noStop) assert.match(action, /manual|human[ao]|operador/i);
      const confirmed = changed || ['retorno', 'start parcial'].includes(scenario);
      const noProbe = scenario === 'start parcial' || changed || noStop;
      const signal = failed && !noStop && scenario !== 'sem sinal';
      const recovery = !code ? 'NOT_REQUIRED' : !failed || noStop ? 'NOT_ATTEMPTED' : confirmed ? 'CONFIRMED' : 'PENDING';
      assert.deepEqual(fields, {
        status, recovery, expected: failed || scenario === 'sucesso' ? '1.1.0' : null,
        observed: scenario === 'sucesso' ? '1.1.0' : failed && !noProbe ? '9.9.9' : null,
        recoveryExpected: signal ? '1.0.0' : null,
        recoveryObserved: confirmed ? '1.0.0' : scenario === 'divergência' ? '8.8.8' : null,
      });
      if (recovery === 'PENDING') {
        assert.match(action, /promoção/i);
        assert.match(action, /incidente/i);
      }
      if (confirmed) assert.match(action, /anterior.*investig/i);
      const expected = scenario === 'bloqueio' ? [] : scenario === 'pacote' ? ['pull'] :
        noStop ? ['pull', 'privado-build-nova'] : [...update, ...probe('nova', noProbe ? 0 : failed ? 20 : 1)];
      if (failed && !noStop) {
        if (scenario === 'sem parada') expected.push('privado-stop');
        else expected.push(...restore, ...probe('antiga', !signal ? 0 : confirmed ? 1 : 20));
      }
      assert.deepEqual(events, expected);
    });
  }
}
