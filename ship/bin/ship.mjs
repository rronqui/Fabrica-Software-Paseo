#!/usr/bin/env node
// ship.mjs — motor determinístico do fluxo de releases (skill "ship").
// Subcomandos: setup | new | plan | ship | reconcile | deploy. Requer: Node; exceto plan, git e gh autenticado.
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, existsSync, lstatSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { extractServedVersion, flagValue, isValidSemVer, performBackup, qualityOrigin, qualityPaths, requireBackupPrerequisites, resolveSchemaWatch, slugify, validateShipPlanning, validateShipQuality } from "./lib.mjs";
import { verifyGitHandoff } from "../../core/handoff.mjs";
import { openRun } from "../../core/store.mjs";
import { delivery, prepareDelivery } from "../lib/f6-publish.mjs";
import { gitEnvironment, github } from "../lib/f6-github.mjs";
import { semverLessThan } from "../lib/f6-version.mjs";

const [cmd, ...rest] = process.argv.slice(2);
const gitEnv = cmd === "ship" || cmd === "reconcile" ? gitEnvironment() : process.env;
const gitRoot = cmd === "plan" ? process.cwd() : execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8", env: gitEnv }).trim();
const root = cmd === "ship" ? realpathSync(gitRoot) : gitRoot;
const CONFIG = path.join(root, "ship.config.json");
const defaults = qualityPaths();
function readConfig() {
  const value = JSON.parse(readFileSync(CONFIG, "utf8"));
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("ship.config.json deve conter um objeto JSON");
  }
  return value;
}
function backupDirFor(cfg) {
  if (!cfg.dbPath) return null;
  return path.resolve(root, cfg.backupDir ?? path.join(path.dirname(cfg.dbPath), "backup"));
}

function gh(args) {
  return execFileSync("gh", args, { encoding: "utf8", cwd: root }).trim();
}
function git(args) {
  return execFileSync("git", args, { encoding: "utf8", cwd: root, env: gitEnv }).trim();
}
function runShell(command) {
  return spawnSync(command, { shell: true, cwd: root, stdio: "inherit" }).status === 0;
}
function fail(message) {
  console.error(message);
  process.exit(1);
}

function versionSourceError(message) {
  throw new Error(message);
}

function readJsonObject(file, label) {
  let value;
  try {
    value = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    versionSourceError(`${label} ausente ou inválido`);
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    versionSourceError(`${label} deve conter um objeto JSON`);
  }
  return value;
}

function pathInsideRepo(realPath, label) {
  const repoPath = realpathSync(root);
  const relative = path.relative(repoPath, realPath);
  if (!relative || relative.startsWith(`..${path.sep}`) || relative === ".." || path.isAbsolute(relative)) {
    versionSourceError(`${label} está fora do repositório`);
  }
}
function repoRegularPath(file, label) {
  let stats;
  try {
    stats = lstatSync(file);
  } catch {
    versionSourceError(`${label} ausente ou inacessível`);
  }
  if (stats.isSymbolicLink() || !stats.isFile()) {
    versionSourceError(`${label} deve ser um arquivo regular dentro do repositório`);
  }
  let realPath;
  try {
    realPath = realpathSync(file);
  } catch {
    versionSourceError(`${label} inacessível`);
  }
  pathInsideRepo(realPath, label);
  return realPath;
}

function releaseConfigPathOrNull(file) {
  let stats;
  try {
    stats = lstatSync(file);
  } catch (err) {
    if (err?.code === "ENOENT") return null;
    versionSourceError(`release-please-config.json inacessível`);
  }
  if (stats.isSymbolicLink()) {
    versionSourceError("release-please-config.json não pode ser um link simbólico");
  }
  if (!stats.isFile()) {
    versionSourceError("release-please-config.json não é um arquivo regular");
  }
  try {
    const realPath = realpathSync(file);
    pathInsideRepo(realPath, "release-please-config.json");
    return realPath;
  } catch (err) {
    if (err?.message?.includes("fora do repositório")) throw err;
    versionSourceError("release-please-config.json inacessível");
  }
}

function packagePathForUnit(unit) {
  if (typeof unit !== "string" || !unit.trim() || path.isAbsolute(unit)) {
    versionSourceError(`unidade '${String(unit)}' não é um caminho de package válido`);
  }
  const packagePath = path.resolve(root, unit, "package.json");
  const relative = path.relative(root, packagePath);
  if (!relative || relative.startsWith(`..${path.sep}`) || relative === ".." || path.isAbsolute(relative)) {
    versionSourceError(`unidade '${unit}' está fora do repositório`);
  }
  return repoRegularPath(packagePath, `package.json da unidade '${unit}'`);
}

function validateVersionSources() {
  const rootPackagePath = path.join(root, "package.json");
  const releaseConfigPath = path.join(root, "release-please-config.json");
  const releaseConfigRealPath = releaseConfigPathOrNull(releaseConfigPath);
  const versions = new Map();
  if (!releaseConfigRealPath) {
    const rootPackage = readJsonObject(repoRegularPath(rootPackagePath, "package.json raiz"), "package.json raiz");
    if (!isValidSemVer(rootPackage.version)) {
      versionSourceError("package.json raiz não contém uma versão SemVer resolvível");
    }
    versions.set(".", rootPackage.version);
    return versions;
  }

  const releaseConfig = readJsonObject(releaseConfigRealPath, "release-please-config.json");
  const packages = releaseConfig.packages;
  if (!packages || typeof packages !== "object" || Array.isArray(packages) || !Object.keys(packages).length) {
    versionSourceError("release-please-config.json não declara unidades em packages");
  }
  if (Object.hasOwn(releaseConfig, "release-as")) {
    versionSourceError("release-please-config.json não pode congelar a versão com release-as");
  }

  const manifestPath = path.join(root, ".release-please-manifest.json");
  const manifest = readJsonObject(repoRegularPath(manifestPath, ".release-please-manifest.json"), ".release-please-manifest.json");
  const units = Object.keys(packages);
  const manifestUnits = Object.keys(manifest);
  if (manifestUnits.length !== units.length || units.some((unit) => !Object.hasOwn(manifest, unit))) {
    versionSourceError("manifesto release-please não corresponde às unidades declaradas em packages");
  }

  for (const unit of units) {
    const unitConfig = packages[unit];
    if (!unitConfig || typeof unitConfig !== "object" || Array.isArray(unitConfig) || unitConfig["release-type"] !== "node") {
      versionSourceError(`unidade '${unit}' não usa uma fonte release-please Node`);
    }
    if (units.length > 1 && unitConfig["include-component-in-tag"] !== true) {
      versionSourceError(`unidade '${unit}' deve exigir include-component-in-tag=true para múltiplas unidades`);
    }
    if (units.length === 1 && unitConfig["include-component-in-tag"] !== false) {
      versionSourceError(`unidade '${unit}' deve exigir include-component-in-tag=false para unidade única`);
    }
    if (Object.hasOwn(unitConfig, "release-as")) {
      versionSourceError(`unidade '${unit}' não pode congelar a versão com release-as`);
    }
    if (!isValidSemVer(unitConfig["initial-version"])) {
      versionSourceError(`initial-version inválida para a unidade '${unit}'`);
    }
    const packagePath = packagePathForUnit(unit);
    const packageJson = readJsonObject(packagePath, `package.json da unidade '${unit}'`);
    if (!isValidSemVer(packageJson.version)) {
      versionSourceError(`package.json da unidade '${unit}' não contém uma versão SemVer resolvível`);
    }
    if (!isValidSemVer(manifest[unit])) {
      versionSourceError(`versão inválida no manifesto para a unidade '${unit}'`);
    }
    if (manifest[unit] !== packageJson.version) {
      versionSourceError(`manifesto e package.json divergem para a unidade '${unit}'`);
    }
    if (semverLessThan(packageJson.version, unitConfig["initial-version"])) {
      versionSourceError(`versão da unidade '${unit}' é inferior a initial-version`);
    }
    versions.set(unit, packageJson.version);
  }
  return versions;
}

function requireVersionSources() {
  try {
    return validateVersionSources();
  } catch (err) {
    fail(`E_VERSION_SOURCE: ${err instanceof Error ? err.message : String(err)}`);
  }
}
function validateVersionCheckUnit(cfg, versions) {
  if (!cfg.versionCheckUrl) return null;
  const unit = cfg.versionCheckUnit ?? ".";
  if (!versions.has(unit)) {
    throw new Error(`versionCheckUnit desconhecida: unidade '${unit}' não foi encontrada nas fontes SemVer`);
  }
  return unit;
}

function deploymentVersion(cfg) {
  try {
    const versions = validateVersionSources();
    const unit = validateVersionCheckUnit(cfg, versions);
    return unit === null ? null : versions.get(unit);
  } catch (err) {
    throw new Error(`E_VERSION_SOURCE: ${err.message}`);
  }
}


function validateOptionalString(value, field) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${field} deve ser uma string não vazia ou null`);
  }
  return value;
}

function validateCommand(value, field, { required = false } = {}) {
  const normalized = validateOptionalString(value, field);
  if (normalized === null && required) {
    throw new Error(`${field} é obrigatório quando stopCommand é usado`);
  }
  return normalized;
}

function validateDeployConfig(cfg) {
  if (!cfg || typeof cfg !== "object" || Array.isArray(cfg)) {
    throw new Error("ship.config.json deve conter um objeto JSON");
  }
  validateOptionalString(cfg.dbPath, "dbPath");
  validateOptionalString(cfg.backupDir, "backupDir");
  if (cfg.schemaWatchPaths !== undefined && cfg.schemaWatchPaths !== null && (!Array.isArray(cfg.schemaWatchPaths) || cfg.schemaWatchPaths.some((item) => typeof item !== "string"))) {
    throw new Error("schemaWatchPaths deve ser uma lista de strings");
  }
  const stopCommand = validateCommand(cfg.stopCommand, "stopCommand");
  const startCommand = validateCommand(cfg.startCommand, "startCommand", { required: Boolean(stopCommand) });
  const buildCommand = validateCommand(cfg.buildCommand, "buildCommand");
  const versionCheckUrl = validateCommand(cfg.versionCheckUrl, "versionCheckUrl");
  if (versionCheckUrl) {
    try {
      const parsed = new URL(versionCheckUrl);
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("protocolo");
    } catch {
      throw new Error("versionCheckUrl deve ser uma URL HTTP(S) válida");
    }
  }
  if (cfg.versionCheckUnit !== undefined && (typeof cfg.versionCheckUnit !== "string" || !cfg.versionCheckUnit.trim())) {
    throw new Error("versionCheckUnit deve ser uma unidade não vazia");
  }
  if (cfg.versionCheckTimeoutMs !== undefined && (typeof cfg.versionCheckTimeoutMs !== "number" || !Number.isFinite(cfg.versionCheckTimeoutMs))) {
    throw new Error("versionCheckTimeoutMs deve ser numérico");
  }
  if (cfg.dbPath && !stopCommand) {
    throw new Error("dbPath configurado exige stopCommand para comprovar quiescência");
  }
  return { ...cfg, dbPath: cfg.dbPath ?? null, stopCommand, startCommand, buildCommand, versionCheckUrl };
}



function requireGhAuth() {
  try {
    gh(["auth", "status"]);
  } catch {
    fail("Pré-requis ausente: gh não está autenticado. Execute 'gh auth login' e tente novamente.");
  }
}

function requirePushRemote() {
  try {
    git(["remote", "get-url", "--push", "origin"]);
  } catch {
    fail("Pré-requisito ausente: remote de push 'origin' indisponível. Configure git remote antes de continuar.");
  }
}

const releaseTypes = {
  fix: { legacyFlag: "--bug", issuePrefix: "bug", label: "bug" },
  feat: { legacyFlag: "--feat", issuePrefix: "feat", label: "enhancement" },
  docs: { issuePrefix: "docs", label: "documentation" },
  refactor: { issuePrefix: "refactor", label: "refactor" },
  chore: { issuePrefix: "chore", label: "chore" },
};
const legacyNewTypes = Object.fromEntries(Object.entries(releaseTypes).flatMap(([type, { legacyFlag }]) =>
  legacyFlag ? [[legacyFlag, type]] : [],
));
const newTypeNames = Object.keys(releaseTypes).filter(type => !releaseTypes[type].legacyFlag);

function lookupIssueLabel({ label, legacyFlag }) {
  const requiredError = `Pré-requisito ausente: a label '${label}' não existe no repositório. Crie-a antes de continuar.`;
  let raw;
  try {
    raw = gh(["api", `repos/${repoSlug()}/labels`, "--paginate", "-q", ".[].name"]);
  } catch {
    fail(legacyFlag ? requiredError : `Não consegui consultar o rótulo opcional '${label}'. Nenhuma issue foi criada.`);
  }
  if (raw.split(/\r?\n/).some(item => item.trim() === label)) return label;
  if (legacyFlag) fail(requiredError);
  console.warn(`Rótulo opcional '${label}' ausente. A issue será criada sem ele.`);
  return null;
}

function releaseDescription(raw, route) {
  let description = String(raw ?? "").trim();
  let breaking = /BREAKING\s+CHANGE\s*:/i.test(description);
  const prefixed = description.match(/^([a-z]+)(!)?:\s*/i);
  const prefixType = prefixed?.[1].toLowerCase();
  const allowNewPrefixes = route && !route.legacyFlag;
  if (prefixed && Object.hasOwn(releaseTypes, prefixType) && (allowNewPrefixes || releaseTypes[prefixType].legacyFlag)) {
    breaking ||= Boolean(prefixed[2]);
    description = description.slice(prefixed[0].length).trim();
  }
  if (/^!:\s*/.test(description)) {
    breaking = true;
    description = description.replace(/^!:\s*/, "").trim();
  }
  return { description, breaking };
}

function requireReleaseDescription(raw, route) {
  const normalized = releaseDescription(raw, route);
  if (!normalized.description) {
    throw new Error("descrição normalizada vazia");
  }
  return normalized;
}

function releaseTitle(type, { description, breaking }, issue = null) {
  const prefix = `${type}${breaking ? "!" : ""}: `;
  const suffix = issue === null ? "" : ` (#${issue})`;
  const available = Math.max(1, 72 - prefix.length - suffix.length);
  return `${prefix}${description.slice(0, available)}${suffix}`;
}

function mergePrBody(existingBody, payload, issue) {
  const closeMarker = /^\s*Closes\s+#(\d+)\s*$/i;
  const breaking = /^\s*BREAKING\s+CHANGE\s*:/i;
  const existingLines = String(existingBody ?? "").split("\n");
  let hasClose = false;
  let hasBreaking = false;
  let existingCloseSeen = false;
  const canonicalLines = [];
  for (const line of existingLines) {
    const marker = line.match(closeMarker);
    if (marker) {
      if (!existingCloseSeen) {
        canonicalLines.push(`Closes #${issue}`);
        existingCloseSeen = true;
        hasClose = true;
      }
      continue;
    }
    if (breaking.test(line)) {
      if (!hasBreaking) {
        canonicalLines.push(line);
        hasBreaking = true;
      }
      continue;
    }
    canonicalLines.push(line);
  }

  let payloadHasClose = false;
  const payloadBreaking = [];
  const payloadContent = [];
  for (const line of String(payload ?? "").split("\n")) {
    const marker = line.match(closeMarker);
    if (marker) {
      if (marker[1] !== String(issue)) {
        throw new Error(`body contém marcador Closes de outra issue (#${marker[1]})`);
      }
      payloadHasClose = true;
    } else if (breaking.test(line)) {
      if (!hasBreaking && !payloadBreaking.length) payloadBreaking.push(line);
    } else {
      payloadContent.push(line);
    }
  }
  const sanitized = [...payloadBreaking, ...payloadContent].join("\n");
  const markerOnlyPayload = !payloadContent.some((line) => line.trim()) && (payloadHasClose || payloadBreaking.length > 0);
  const payloadHasContent = Boolean(sanitized.trim());
  let body = canonicalLines.join("\n");

  if (!hasClose && payloadHasClose) {
    const separator = markerOnlyPayload ? "\n" : "\n\n";
    body = body.trim() ? `Closes #${issue}${separator}${body}` : `Closes #${issue}`;
    hasClose = true;
  }
  if (markerOnlyPayload) {
    if (payloadBreaking.length && !hasBreaking) {
      body = body.trim() ? `${body}\n${payloadBreaking[0]}` : payloadBreaking[0];
    }
    return body;
  }
  if (!sanitized.trim()) return body;
  if (body.endsWith(sanitized)) return body;
  return `${body}${sanitized.startsWith("\n") ? sanitized : `\n\n${sanitized}`}`;
}
function repoSlug() {
  return gh(["repo", "view", "--json", "nameWithOwner", "-q", ".nameWithOwner"]);
}
function defaultBranch(repository = repoSlug()) {
  return gh(["api", `repos/${repository}`, "-q", ".default_branch"]);
}
function validatedDefaultBranch(raw) {
  const value = String(raw ?? "").trim();
  if (
    !value ||
    value.startsWith("-") ||
    !/^[A-Za-z0-9._/-]+$/.test(value) ||
    value.includes("..") ||
    value.includes("//") ||
    value.endsWith(".") ||
    value.includes("@{")
  ) {
    throw new Error(`branch default inválida: '${value}'`);
  }
  try {
    git(["check-ref-format", "--branch", value]);
  } catch {
    throw new Error(`branch default inválida: '${value}'`);
  }
  return value;
}
function redactUrlForMessage(raw) {
  const value = String(raw ?? "").trim();
  try {
    const parsed = new URL(value);
    parsed.username = "";
    parsed.password = "";
    parsed.search = "";
    parsed.hash = "";
    return parsed.toString();
  } catch {
    return "<URL inválida>";
  }
}
function redactUrlsInMessage(raw) {
  return String(raw ?? "").replace(/https?:\/\/[^\s"'`<>]+/gi, (candidate) => redactUrlForMessage(candidate));
}
function validateResourceUrl(raw, repository, resource) {
  const value = String(raw ?? "").trim();
  if (!value) return null;
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }
  const expectedHost = String(process.env.GH_HOST ?? "github.com").trim().toLowerCase();
  if (
    !["http:", "https:"].includes(parsed.protocol) ||
    parsed.hostname.toLowerCase() !== expectedHost ||
    parsed.port ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash
  ) {
    return null;
  }
  const prefix = `/${repository}/${resource}/`;
  if (!parsed.pathname.startsWith(prefix)) return null;
  const number = parsed.pathname.slice(prefix.length);
  if (!/^\d+$/.test(number)) return null;
  return { url: value, number };
}
const githubHost = () => (process.env.GH_HOST ?? "github.com").trim().toLowerCase();
function deliverProduct(prUrl, options) {
  const result = delivery({ ...options, url: prUrl });
  if (!result.legacy) {
    console.log(result.message);
    return;
  }
  reportLegacyMerge(prUrl, options, result.verifiedHeadSha);
}

function reportLegacyMerge(prUrl, options, verifiedHeadSha) {
  const { repository, branch, prepared } = options;
  const number = Number(prUrl.split("/").at(-1));
  const service = github(options);
  const uncertain = () => console.warn("Auto-merge sem confirmação. Confira o mesmo PR e a mesma ponta antes de retomar.");

  // pull validates the PR number, canonical URL, SHAs and product classification.
  function observe() {
    try {
      const pr = service.pull(number);
      const matches = repo => repo?.id === prepared.repo.id && repo.full_name === repository;
      if (pr.head.sha === verifiedHeadSha && matches(pr.base.repo) && matches(pr.head.repo) &&
          pr.base.ref === prepared.repo.default_branch && pr.head.ref === branch) return pr;
    } catch {
      // Never print a remote response or command error.
    }
    return null;
  }

  function reportConfirmed(pr) {
    if (pr.merged && pr.state === "closed") {
      console.log("PR integrado.");
      return true;
    }
    if (!pr.merged && pr.state === "open" && !pr.draft && pr.auto_merge?.merge_method === "squash") {
      console.log("Auto-merge agendado. Acompanhe os controles do PR.");
      return true;
    }
    return false;
  }

  const before = observe();
  if (!before) return uncertain();
  if (reportConfirmed(before)) return;
  if (before.state !== "open" || before.merged || before.auto_merge) return uncertain();

  const auto = spawnSync("gh", ["pr", "merge", prUrl, "--auto", "--squash", "--match-head-commit", verifiedHeadSha],
    { cwd: root, encoding: "utf8" });
  const after = observe();
  if (!after) return uncertain();
  if (reportConfirmed(after)) return;
  if (after.state !== "open" || after.merged || after.auto_merge) return uncertain();

  const denied = /^GraphQL: Pull request auto[- ]merge is not allowed for this repository(?: \(enablePullRequestAutoMerge\))?$/i;
  if (auto.status === 1 && denied.test(auto.stderr?.split(/\r?\n/, 1)[0])) {
    console.warn("Auto-merge recusado pela política do repositório. Confira a configuração com o responsável.");
  } else if (auto.status === 0 && !before.draft && before.mergeable === true && before.mergeable_state === "clean") {
    console.log("O PR já estava pronto antes do pedido. Integração sem confirmação. Confira o estado do PR.");
  } else {
    uncertain();
  }
}

function cmdReconcile(argv) {
  if (argv.length !== 1) usage();
  requireGhAuth();
  const repository = repoSlug();
  const pr = validateResourceUrl(argv[0], repository, "pull");
  if (!pr) fail("URL do PR inválido para o repositório.");
  deliverProduct(pr.url, { root, host: githubHost(), repository, reconcile: true });
}

function usage() {
  console.log(`Uso:
  ship.mjs setup
  ship.mjs new (--bug <título> | --feat <título> | --type <${newTypeNames.join("|")}> <título>) [--desc <texto>] [--run <id>]
  ship.mjs plan --target <branch> [--root <diretório>] [--run <id>] [--report <arquivo relativo>] [--context <arquivo relativo>]
  ship.mjs ship <descrição> [--body-file <arquivo>] [--run <id> | [--quality-report <arquivo relativo>] [--quality-context <arquivo relativo>]]
  ship.mjs reconcile <URL_DO_PR>
  ship.mjs deploy`);
  process.exit(1);
}

// ---------- readonly external plan ----------
function parsePlanInput(argv) {
  const allowed = new Set(["--root", "--target", "--run", "--report", "--context"]);
  const values = Object.create(null);
  for (let index = 0; index < argv.length; index += 2) {
    const name = argv[index];
    if (!allowed.has(name)) throw new Error(`Opção inesperada de plan: ${name}`);
    if (Object.hasOwn(values, name)) throw new Error(`${name} não pode ser informado mais de uma vez`);
    const value = flagValue(argv, name);
    if (value === null || !value.trim()) throw new Error(`${name} exige um valor não vazio que não seja outra opção`);
    values[name] = value;
  }
  if (!Object.hasOwn(values, "--target")) throw new Error("plan exige --target <branch>");
  return values;
}

function cmdPlan(argv) {
  const values = parsePlanInput(argv);
  const workspace = path.resolve(values["--root"] ?? process.cwd());
  const runId = values["--run"];
  const directory = runId ? `.factory/runs/${runId}` : qualityOrigin(values["--report"]);
  const paths = directory ? qualityPaths(directory) : {};
  const reportPath = values["--report"] ?? paths.reportPath;
  const contextPath = values["--context"] ?? paths.contextPath;
  if (runId && (!reportPath.startsWith(directory + "/") || !contextPath.startsWith(directory + "/"))) {
    throw new Error("Qualidade bloqueou o plano: caminhos fora da execução selecionada");
  }
  const quality = validateShipQuality(workspace, {
    required: true,
    reportPath,
    contextPath,
  });
  if (!quality.ok || quality.legacy !== false) {
    throw new Error(`Qualidade bloqueou o plano: ${quality.errors.join("; ") || "relatório corrente e contexto independente obrigatórios"}`);
  }
  const handoff = runId ? verifyGitHandoff(workspace, runId, quality.report) : null;
  console.log(JSON.stringify({
    schema_version: 1,
    mode: "external",
    dry_run: true,
    status: "PLANNED",
    merge_target: values["--target"],
    ...(handoff ? { handoff } : {}),
    quality: { status: "PASS", legacy: false,
      ...(handoff ? { report_path: reportPath, context_path: contextPath, proof_digest: quality.proofDigest } : {}),
    },
    steps: ["issue", "branch", "commit", "push", "pull_request", "ci", "release"]
      .map((step) => ({ step, status: "NOT_EXECUTED" })),
  }));
}

// ---------- setup ----------
function normalizeGitignore() {
  const gi = path.join(root, ".gitignore");
  const existed = existsSync(gi);
  const original = existed ? readFileSync(gi, "utf8") : "";
  const lines = original.replace(/\r\n?/g, "\n").split("\n").filter((line, index, all) => !(line === ".omp/" && all.indexOf(line) !== index));
  while (lines.at(-1) === "") lines.pop();
  if (!lines.includes(".omp/")) lines.push(".omp/");
  if (!lines.includes("/.factory/runs/")) lines.push("/.factory/runs/");
  if (!lines.includes("/.factory-install/") && !lines.includes(".factory-install/")) lines.push("/.factory-install/");
  const normalized = `${lines.join("\n")}\n`;
  if (!existed || normalized !== original) {
    writeFileSync(gi, normalized);
    console.log("Diretórios operacionais normalizados no .gitignore");
  }
}

function setup() {
  normalizeGitignore();
  if (existsSync(CONFIG)) {
    console.log("ship.config.json já existe:");
    console.log(readFileSync(CONFIG, "utf8"));
    return;
  }
  writeFileSync(
    CONFIG,
    JSON.stringify(
      { dbPath: null, buildCommand: null, stopCommand: null, startCommand: null, versionCheckUrl: null, qualityPolicyVersion: 1, qualityReport: defaults.reportPath, qualityContext: defaults.contextPath },
      null,
      2,
    ) + "\n",
  );
  console.log("ship.config.json criado — edite com os valores do projeto.");
}

function resolveRunQuality(runId) {
  // Opening the store validates the ID. Checkpoint writes require an explicit save.
  openRun(root, runId);
  return { runId, ...qualityPaths(`.factory/runs/${runId}`) };
}

function requireQualityRun(report, runId) {
  if (report.context.run_id !== runId) {
    throw new Error("O relatório pertence a outra execução");
  }
}

// ---------- new ----------
function parseNewInput(argv) {
  const allowed = new Set([...Object.keys(legacyNewTypes), "--type", "--desc", "--run"]);
  const values = Object.create(null);
  let typedTitle;
  for (let i = 0; i < argv.length; i += 2) {
    const name = argv[i];
    if (!allowed.has(name)) throw new Error(`argumento não reconhecido: ${name}`);
    if (Object.hasOwn(values, name)) {
      throw new Error(`${name} não pode ser informado mais de uma vez`);
    }
    const value = argv[i + 1];
    if (!value || value.startsWith("--")) {
      throw new Error(`${name} exige um valor não vazio que não seja outra opção`);
    }
    values[name] = value;
    // Consume the title here so options cannot split the --type selection.
    if (name === "--type") {
      if (!Object.hasOwn(releaseTypes, value) || releaseTypes[value].legacyFlag) {
        throw new Error(`--type aceita somente ${newTypeNames.join(", ")}`);
      }
      typedTitle = argv[i + 2];
      if (!typedTitle || typedTitle.startsWith("--")) {
        throw new Error("--type exige um título imediatamente após o tipo");
      }
      i += 1;
    }
  }
  const selections = Object.keys(values).filter(name => name === "--type" || Object.hasOwn(legacyNewTypes, name));
  if (values["--bug"] && values["--feat"] && !values["--type"]) {
    throw new Error("--bug e --feat não podem ser usados simultaneamente; escolha exatamente um.");
  }
  if (selections.length > 1) {
    throw new Error("Escolha exatamente um seletor entre --bug, --feat e --type.");
  }
  const [selection] = selections;
  if (!selection) {
    throw new Error("new exige exatamente um título em --bug ou --feat, ou um tipo e título em --type");
  }
  return {
    type: selection === "--type" ? values[selection] : legacyNewTypes[selection],
    title: typedTitle ?? values[selection],
    desc: values["--desc"],
    runId: values["--run"],
  };
}
// Only implicit selection (including the setup template) may consult the old
// pair. Explicit paths stay pinned even when they spell the current defaults.
function configuredQuality(config, runQuality, reportOverride, contextOverride) {
  if (runQuality) return { ...runQuality, required: true };
  const { qualityReport, qualityContext, qualityPolicyVersion } = config;
  const configured = qualityReport !== undefined || qualityContext !== undefined;
  const required = qualityPolicyVersion === 1 || configured;
  if (reportOverride !== undefined || contextOverride !== undefined) {
    // A single override must not borrow a proof from another origin.
    const origin = qualityOrigin(reportOverride);
    const sameOrigin = origin && origin === qualityOrigin(qualityContext);
    return {
      required,
      reportPath: reportOverride,
      contextPath: contextOverride ?? (sameOrigin ? qualityContext : undefined),
    };
  }
  if (!configured || (qualityReport === defaults.reportPath && qualityContext === defaults.contextPath)) {
    return { required };
  }
  return { required, reportPath: qualityReport, contextPath: qualityContext };
}

function validatePlanningQuality(qualityConfig, runQuality) {
  const checked = validateShipPlanning(root, configuredQuality(qualityConfig, runQuality));
  if (!checked.ok) throw new Error(checked.errors.join("; "));
  if (runQuality) requireQualityRun(checked.report, runQuality.runId);
  return checked;
}

function cmdNew(argv) {
  let parsed;
  try {
    parsed = parseNewInput(argv);
  } catch (err) {
    console.error(`Título/descrição inválido: ${err.message}`);
    process.exit(1);
  }
  const { type, title, desc, runId } = parsed;
  const route = releaseTypes[type];
  try {
    requireReleaseDescription(title, route);
  } catch (err) {
    console.error(`Título/descrição inválido: ${err.message}`);
    process.exit(1);
  }
  if (git(["status", "--porcelain"]) !== "") {
    console.error("Working tree sujo — commit ou descarte as mudanças antes.");
    process.exit(1);
  }
  requireVersionSources();
  const qualityConfig = existsSync(CONFIG) ? readConfig() : {};
  if (qualityConfig.qualityPolicyVersion !== undefined && qualityConfig.qualityPolicyVersion !== 1) fail("E_QUALITY: qualityPolicyVersion não suportada");
  let runQuality;
  let planningQuality;
  try {
    if (runId !== undefined) runQuality = resolveRunQuality(runId);
    planningQuality = validatePlanningQuality(qualityConfig, runQuality);
  } catch (err) {
    fail(`E_QUALITY: ${err instanceof Error ? err.message : String(err)}`);
  }
  if (planningQuality.legacy) console.warn("E_QUALITY_LEGACY: gate de qualidade automático inativo; migre qualityPolicyVersion=1 antes de usar o fluxo atualizado.");
  requireGhAuth();
  requirePushRemote();
  const label = lookupIssueLabel(route);
  const repository = repoSlug();
  let def;
  try {
    def = validatedDefaultBranch(defaultBranch(repository));
  } catch (err) {
    fail(`Não consegui validar a branch default '${err instanceof Error ? err.message : String(err)}'. Nenhuma issue foi criada.`);
  }
  const originalBranch = git(["branch", "--show-current"]);
  let originalHead = "";
  try {
    originalHead = git(["rev-parse", "--verify", "HEAD"]);
  } catch {
    // orphan branches have no HEAD to restore
  }
  const restoreBranch = () => {
    try {
      if (originalBranch && originalBranch !== def) {
        try {
          git(["switch", "--no-guess", originalBranch]);
        } catch {
          if (originalHead) {
            try {
              git(["switch", "--discard-changes", "--no-guess", originalBranch]);
            } catch {
              git(["switch", "--detach", originalHead]);
            }
          } else {
            git(["symbolic-ref", "HEAD", `refs/heads/${originalBranch}`]);
            git(["read-tree", "--empty"]);
            git(["clean", "-fd"]);
          }
        }
      } else if (!originalBranch && originalHead) {
        git(["switch", "--detach", originalHead]);
      }
    } catch {
      // preserve the original failure if restoration is unavailable
    }
  };
  try {
    git(["switch", def]);
    git(["pull", "--ff-only", "origin", def]);
  } catch {
    restoreBranch();
    console.error(`Não consegui atualizar a branch default '${def}' antes de criar a issue. Nenhuma issue foi criada.`);
    process.exit(1);
  }
  try {
    validateVersionSources();
  } catch {
    restoreBranch();
    console.error(`Não consegui atualizar a branch default '${def}' antes de criar a issue. Nenhuma issue foi criada.`);
    process.exit(1);
  }
  try {
    const currentQualityConfig = existsSync(CONFIG) ? readConfig() : {};
    if (currentQualityConfig.qualityPolicyVersion !== undefined && currentQualityConfig.qualityPolicyVersion !== 1) {
      throw new Error("qualityPolicyVersion não suportada");
    }
    if (!planningQuality.legacy && (
      currentQualityConfig.qualityPolicyVersion !== qualityConfig.qualityPolicyVersion ||
      (!runQuality && (
        currentQualityConfig.qualityReport !== qualityConfig.qualityReport ||
        currentQualityConfig.qualityContext !== qualityConfig.qualityContext
      ))
    )) {
      throw new Error("A política ou os caminhos de qualidade mudaram após atualizar a branch default");
    }
    const currentPlanningQuality = validatePlanningQuality(currentQualityConfig, runQuality);
    if (!planningQuality.legacy && (
      currentPlanningQuality.legacy ||
      currentPlanningQuality.proofDigest !== planningQuality.proofDigest
    )) {
      throw new Error("O planejamento de qualidade mudou após atualizar a branch default");
    }
  } catch (err) {
    restoreBranch();
    fail(`E_QUALITY: ${err instanceof Error ? err.message : String(err)}`);
  }
  const unconfirmedIssue = "Criação da issue sem confirmação. Confira o repositório antes de repetir.";
  let url;
  try {
    url = gh([
      "issue", "create",
      "--title", `[${route.issuePrefix}] ${title}`,
      ...(label === null ? [] : ["--label", label]),
      "--body", desc || "—",
    ]);
  } catch (err) {
    restoreBranch();
    if (err?.code !== "ENOENT") console.error(unconfirmedIssue);
    throw err;
  }
  const issue = validateResourceUrl(url, repository, "issues");
  if (!issue) {
    restoreBranch();
    console.error(`Não consegui validar a URL da issue criada: ${redactUrlForMessage(url)}`);
    console.error(unconfirmedIssue);
    process.exit(1);
  }
  const n = issue.number;
  const branch = `${type}/${n}-${slugify(title)}`;
  try {
    git(["switch", "-c", branch]);
  } catch (err) {
    restoreBranch();
    let closed = true;
    try {
      gh(["issue", "close", n, "--comment", "Issue fechada automaticamente: não foi possível criar a branch correspondente."]);
    } catch {
      closed = false;
      console.error(`Não consegui fechar a issue ${n} após a falha de criação da branch.`);
    }
    console.error(
      closed
        ? `Não consegui criar a branch ${branch}; a issue ${n} foi fechada para não ficar órfã.`
        : `Não consegui criar a branch ${branch}; a issue ${n} permanece aberta e requer ação manual.`,
    );
    process.exit(1);
  }
  console.log(`Issue ${url}`);
  console.log(`Branch ${branch} criada a partir de ${def}.`);
}

// ---------- ship ----------
function cmdShip(argv) {
  let runQuality;
  const runIndex = argv.indexOf("--run");
  if (runIndex !== -1) {
    if (argv.indexOf("--run", runIndex + 1) !== -1) fail("E_QUALITY: --run não pode ser informado mais de uma vez");
    if (argv.includes("--quality-report") || argv.includes("--quality-context")) {
      fail("E_QUALITY: --run é incompatível com --quality-report e --quality-context");
    }
    const runId = flagValue(argv, "--run");
    if (runId === null) fail("E_QUALITY: --run exige um ID");
    try {
      runQuality = resolveRunQuality(runId);
    } catch (err) {
      fail(`E_QUALITY: ${err.message}`);
    }
  }
  if (argv.filter(arg => arg === "--body-file").length > 1) fail("--body-file não pode ser informado mais de uma vez");
  const contextIndex = argv.indexOf("--quality-context");
  let contextOverride;
  if (contextIndex !== -1) {
    contextOverride = argv[contextIndex + 1];
    if (!contextOverride || contextOverride.startsWith("--") || argv.indexOf("--quality-context", contextIndex + 1) !== -1) fail("E_QUALITY: --quality-context exige um único arquivo relativo");
    argv = argv.filter((_, i) => i !== contextIndex && i !== contextIndex + 1);
  }
  const qualityIndex = argv.indexOf("--quality-report");
  let qualityOverride;
  if (qualityIndex !== -1) {
    qualityOverride = argv[qualityIndex + 1];
    if (!qualityOverride || qualityOverride.startsWith("--") || argv.indexOf("--quality-report", qualityIndex + 1) !== -1) fail("E_QUALITY: --quality-report exige um único arquivo relativo");
    argv = argv.filter((_, i) => i !== qualityIndex && i !== qualityIndex + 1);
  }
  const bodyFile = flagValue(argv, "--body-file");
  const flagIndex = argv.indexOf("--body-file");
  if (flagIndex !== -1) {
    if (!bodyFile) usage();
    argv = argv.filter((_, i) => i !== flagIndex && i !== flagIndex + 1);
  }
  if (runQuality) {
    const selectorIndex = argv.indexOf("--run");
    argv = argv.filter((_, i) => i !== selectorIndex && i !== selectorIndex + 1);
  }
  const rawDescription = argv.join(" ").trim();
  const branch = git(["branch", "--show-current"]);
  const m = branch.match(/^([^/]+)\/(\d+)-/);
  const route = m && Object.hasOwn(releaseTypes, m[1]) ? releaseTypes[m[1]] : null;
  let normalized;
  try {
    normalized = requireReleaseDescription(rawDescription, route);
  } catch (err) {
    fail(`Descrição inválida: ${err.message}`);
  }
  if (!route) {
    const formats = Object.keys(releaseTypes).map(type => `${type}/#N-…`).join(" ou ");
    console.error(`Branch atual '${branch}' não segue ${formats} — use 'ship.mjs new' primeiro.`);
    process.exit(1);
  }
  const [, type, n] = m;

  let rawPayload = "";
  if (bodyFile) {
    const bodyPath = path.resolve(root, bodyFile);
    if (!existsSync(bodyPath)) {
      console.error(`--body-file: arquivo não encontrado: ${bodyFile}`);
      process.exit(1);
    }
    rawPayload = readFileSync(bodyPath, "utf8");
    try {
      // Validate the payload before any auth, PR lookup, commit, push or PR creation.
      mergePrBody("", rawPayload, n);
    } catch (err) {
      console.error(`--body-file inválido: ${err?.message ?? err}`);
      process.exit(1);
    }
  }

  requireVersionSources();
  const qualityConfig = existsSync(CONFIG) ? readConfig() : {};
  if (qualityConfig.qualityPolicyVersion !== undefined && qualityConfig.qualityPolicyVersion !== 1) fail("E_QUALITY: qualityPolicyVersion não suportada");
  const qualityOptions = configuredQuality(qualityConfig, runQuality, qualityOverride, contextOverride);
  let approvedContext;
  let approvedProof;
  const checkQuality = () => {
    const checked = validateShipQuality(root, qualityOptions);
    if (!checked.ok) fail(`E_QUALITY: ${checked.errors.join("; ")}`);
    if (runQuality) {
      try {
        requireQualityRun(checked.report, runQuality.runId);
        if (checked.report.context.environment.branch !== branch || git(["branch", "--show-current"]) !== branch) {
          throw new Error("A branch corrente diverge da branch aprovada no contexto de qualidade");
        }
        verifyGitHandoff(root, runQuality.runId, checked.report);
      } catch (err) {
        fail(`E_QUALITY: ${err.message}`);
      }
    }
    const currentContext = checked.legacy ? null : checked.report.review.context_digest;
    if (approvedContext !== undefined && approvedContext !== currentContext) fail("E_QUALITY: contexto aprovado mudou durante a operação");
    const currentProof = checked.legacy ? null : checked.proofDigest;
    if (approvedProof !== undefined && approvedProof !== currentProof) fail("E_QUALITY: provas aprovadas mudaram durante a operação");
    approvedContext = currentContext;
    approvedProof = currentProof;
    return checked;
  };
  const quality = checkQuality();
  if (quality.legacy) console.warn("E_QUALITY_LEGACY: gate de qualidade automático inativo; migre qualityPolicyVersion=1 antes de usar o fluxo atualizado.");
  requireGhAuth();
  requirePushRemote();
  const repository = repoSlug();
  let def = "";
  let prUrl = "";
  try {
    def = defaultBranch(repository);
    prUrl = gh([
      "pr", "list", "--head", branch, "--base", def, "--state", "open",
      "--json", "url,headRepository",
      "-q", `map(select(.headRepository.nameWithOwner == "${repository}")) | .[0].url`,
    ]);
    if (prUrl === "null") prUrl = "";
  } catch {
    fail("Não consegui determinar a branch default/PR existente; nenhuma alteração foi publicada.");
  }
  if (prUrl && !validateResourceUrl(prUrl, repository, "pull")) {
    fail(`PR existente retornou URL inválida: ${redactUrlForMessage(prUrl)}`);
  }
  const options = { root, host: githubHost(), repository, branch };
  const prepared = prepareDelivery({ ...options, url: prUrl });
  if (prepared.repo.default_branch !== def) fail("Branch padrão divergente. Reconcilie o destino.");
  if (prepared.resumeOnly) {
    checkQuality();
    deliverProduct(prUrl, { ...options, prepared });
    return;
  }
  if (!prUrl) {
    checkQuality();
    if (route.legacyFlag) lookupIssueLabel(route);
  }
  // Retry body-only is deliberately independent of the local commit state.
  if (bodyFile && prUrl) {
    checkQuality();
    const existingBodyJson = gh(["pr", "view", prUrl, "--json", "body"]);
    const existingBody = JSON.parse(existingBodyJson).body ?? "";
    const payloadHasCloseMarker = String(rawPayload).split(/\r?\n/).some((line) => /^\s*Closes\s+#\d+\s*$/i.test(line));
    const mergePayload = payloadHasCloseMarker ? rawPayload : `${rawPayload}\nCloses #${n}`;
    const mergedBody = rawPayload.trim() ? mergePrBody(existingBody, mergePayload, n) : existingBody;
    if (mergedBody !== existingBody) { checkQuality(); gh(["pr", "edit", prUrl, "--body", mergedBody]); }
    checkQuality();
    deliverProduct(prUrl, { ...options, prepared });
    return;
  }


  // Retry body-only is deliberately independent of the local commit state.
  const bodyExtra = rawPayload.trim() ? `\n\n${rawPayload}` : "";

  const commitTitle = releaseTitle(type, normalized, n);
  checkQuality();
  // Existing repositories may not have rerun setup since adopting the factory.
  const operational = [".factory/runs", ".omp", ".factory-install"];
  if (git(["ls-files", "--", ...operational])) fail("Remova o estado operacional do índice antes da entrega.");
  // A literal ignored prefix makes git add fail even for a negative pathspec.
  // Match the entry itself and all descendants, including before setup.
  const excluded = operational.map(dir => dir.replace(/^\./, "[.]")).flatMap(dir =>
    [":(exclude,top,glob)" + dir, ":(exclude,top,glob)" + dir + "/**"]);
  git(["add", "-A", "--", ".", ...excluded]);
  if (spawnSync("git", ["diff", "--cached", "--quiet"], { cwd: root, env: gitEnv }).status === 0) {
    const unpublished = Number(git(["rev-list", "--count", "HEAD", "--not", "--remotes"]));
    if (!unpublished) {
      try {
        checkQuality();
        git(["fetch", "origin", def]);
        const branchCommits = Number(git(["rev-list", "--count", `origin/${def}..HEAD`]));
        if (!branchCommits) {
          console.error("Nada para commitar.");
          process.exit(1);
        }
      } catch {
        console.warn("Não consegui comparar com a branch default local; tentando criar o PR mesmo assim.");
      }
    } else {
      console.log(`Árvore limpa — publicando ${unpublished} commit(s) local(is) não publicado(s).`);
    }
  } else {
    checkQuality();
    git(["commit", "-m", commitTitle]);
  }
  // A commit hook may have changed product files: never publish a stale approval.
  checkQuality();
  try {
    git(["push", "-u", "origin", branch]);
  } catch {
    fail("Falha no remote de push; commit local preservado, mas PR não foi criado.");
  }
  if (!prUrl) {
    checkQuality();
    prUrl = gh([
      "pr", "create",
      "--base", def,
      "--title", releaseTitle(type, normalized),
      "--body", mergePrBody(`Closes #${n}\n\n${normalized.description}`, bodyExtra, n),
    ]);
  }
  const pr = validateResourceUrl(prUrl, repository, "pull");
  if (!pr) {
    fail(`PR create retornou URL vazia ou inválida: ${redactUrlForMessage(prUrl)}`);
  }
  console.log(`PR ${prUrl}`);
  checkQuality();
  deliverProduct(prUrl, { ...options, prepared });
}

function runRollbackCommand(failures, command, failureMessage) {
  try {
    if (!runShell(command)) {
      failures.push(failureMessage);
      return false;
    }
    return true;
  } catch (err) {
    failures.push(`${failureMessage}: ${err?.message ?? err}`);
    return false;
  }
}

async function restoreStoppedDeployment(oldHead, oldCfg, activeCfg, quiescenceConfirmed, result) {
  const failures = [];
  if (!quiescenceConfirmed) {
    const stopCommands = [...new Set([activeCfg?.stopCommand, oldCfg?.stopCommand].filter((command) => typeof command === "string" && command.trim()))];
    for (const [index, command] of stopCommands.entries()) {
      const stopLabel = index === 0 ? "stopCommand ativo" : "stopCommand da revisão anterior";
      if (runRollbackCommand(failures, command, `não consegui parar o processo parcialmente iniciado (${stopLabel})`)) {
        quiescenceConfirmed = true;
        break;
      }
    }
  }
  if (!quiescenceConfirmed) {
    failures.push("não consegui comprovar quiescência; reset/start da revisão anterior foram bloqueados");
    console.error(`rollback do deploy incompleto: ${failures.join("; ")}.`);
    return;
  }
  let resetSucceeded = true;
  try {
    git(["reset", "--hard", oldHead]);
  } catch (err) {
    resetSucceeded = false;
    failures.push(`não consegui restaurar o revision ${oldHead}: ${err?.message ?? err}`);
  }
  if (!resetSucceeded) {
    console.error(`rollback do deploy incompleto: ${failures.join("; ")}.`);
    return;
  }
  if (oldCfg.buildCommand && !runRollbackCommand(failures, oldCfg.buildCommand, "o build da revisão anterior falhou")) {
    console.error(`rollback do deploy incompleto: ${failures.join("; ")}.`);
    return;
  }
  if (!oldCfg.startCommand || !runRollbackCommand(failures, oldCfg.startCommand, "o startCommand da revisão anterior falhou")) {
    if (!oldCfg.startCommand) failures.push("startCommand da revisão anterior não está configurado");
    console.error(`rollback do deploy incompleto: ${failures.join("; ")}.`);
    return;
  }
  // A parada alternativa pode ter funcionado após a falha da primeira.
  if (failures.length) console.error(failures.join("; "));
  if (!oldCfg.versionCheckUrl) {
    console.error("rollback do deploy sem sinal de versão anterior.");
    return;
  }
  await checkServedVersion(oldCfg, result.recoveryExpected, version => { result.recoveryObserved = version; });
  result.recovery = "CONFIRMED";
  result.action = "Mantenha a versão anterior e investigue a falha antes de tentar novamente.";
  console.error("rollback do deploy confirmado pela versão servida.");
}

async function checkServedVersion(cfg, expectedVersion, observe) {
  let lastError = new Error("versão servida ausente, inválida ou divergente");
  const timeoutValue = cfg.versionCheckTimeoutMs;
  const timeoutMs = typeof timeoutValue === "number" && Number.isFinite(timeoutValue) && timeoutValue > 0
    ? Math.min(timeoutValue, 2_147_483_647)
    : 10_000;
  const maxAttempts = 20;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(cfg.versionCheckUrl, { signal: controller.signal });
      const status = response?.status;
      if (!response || typeof status !== "number" || status < 200 || status >= 300) {
        await response?.body?.cancel?.();
        throw new Error(`HTTP ${status ?? "desconhecido"} não é 2xx`);
      }
      const served = extractServedVersion(await response.text());
      if (!served) throw new Error("versão servida ausente ou não é SemVer estrito");
      observe(served);
      if (served !== expectedVersion) {
        throw new Error(`versão servida v${served} ≠ unidade resolvida v${expectedVersion}`);
      }
      console.log(`Versão servida confere: v${served}`);
      return;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt < maxAttempts - 1) await new Promise((resolve) => setTimeout(resolve, 100));
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error(`Não consegui validar ${redactUrlForMessage(cfg.versionCheckUrl)} após ${maxAttempts} tentativas: ${redactUrlsInMessage(lastError.message)}`);
}

// ---------- deploy ----------
async function deploy() {
  const started = performance.now();
  const result = {
    status: "BLOCKED", expected: null, observed: null, cause: "CONFIG", durationMs: 0,
    recovery: "NOT_ATTEMPTED", recoveryExpected: null, recoveryObserved: null,
    action: "Corrija a pré-condição antes de tentar novamente.",
  };
  try {
    await runDeployment(result);
    result.status = result.expected === null ? "UNVERIFIED" : "CONFIRMED";
    result.recovery = "NOT_REQUIRED";
    result.cause = null;
    result.action = result.expected === null
      ? "Saúde desconhecida. Se houver serviço, verifique manualmente."
      : "Acompanhe o serviço.";
    console.log("Deploy concluído.");
  } catch (err) {
    reportCliError(err, "Deploy falhou");
  }
  result.durationMs = Math.round(performance.now() - started);
  const failed = result.cause !== null;
  const emit = failed ? console.error : console.log;
  emit(`DEPLOY ${JSON.stringify(result)}`);
  if (failed) {
    // Aguarde o resumo mesmo quando stderr for assíncrono.
    await new Promise(resolve => process.stderr.write("", resolve));
    process.exit(1);
  }
}

async function runDeployment(result) {
  if (!existsSync(CONFIG)) {
    throw new Error("ship.config.json ausente — rode 'ship.mjs setup' e preencha.");
  }
  let cfg;
  try {
    cfg = validateDeployConfig(readConfig());
  } catch (err) {
    throw new Error(`ship.config.json inválido: ${err?.message ?? err}`);
  }
  result.cause = "VERSION_SOURCE";
  const previous = deploymentVersion(cfg);
  result.cause = "BRANCH";
  const def = defaultBranch();
  const cur = git(["branch", "--show-current"]);
  if (cur !== def) {
    throw new Error(`Deploy roda na branch default (${def}); a atual é '${cur}'.`);
  }
  if (git(["status", "--porcelain"]) !== "") {
    throw new Error(`Deploy bloqueado: a árvore da branch default '${def}' está suja. Faça commit ou descarte as mudanças antes de continuar.`);
  }
  let ahead;
  try {
    git(["fetch", "origin", def]);
    ahead = Number(git(["rev-list", "--count", `origin/${def}..HEAD`]));
  } catch {
    throw new Error(`Não consegui verificar se '${def}' está alinhada com origin/${def}; deploy cancelado por segurança.`);
  }
  if (ahead > 0) {
    throw new Error(`Deploy bloqueado: a branch '${def}' tem ${ahead} commit(s) local(is) à frente de origin/${def}. Publique ou reconcilie antes de tentar o deploy.`);
  }
  const oldHead = git(["rev-parse", "HEAD"]);
  const oldCfg = cfg;
  const prePullDbPath = cfg.dbPath;
  const prePullBackupDir = backupDirFor(cfg);
  result.cause = "BACKUP_PREREQUISITES";
  try { requireBackupPrerequisites(cfg); }
  catch (error) { throw new Error(`Deploy cancelado antes de stopCommand: ${error.message}`); }

  result.status = "FAILED";
  result.action = "Verifique o estado manualmente antes de retomar.";
  let stopped = false;
  let quiescenceConfirmed = false;
  try {
    if (cfg.stopCommand) {
      // Mesmo uma parada parcial exige retorno.
      result.cause = "STOP";
      stopped = true;
      let stopResult;
      try {
        stopResult = spawnSync(cfg.stopCommand, { shell: true, cwd: root, stdio: "inherit" });
      } catch (err) {
        throw new Error(`Deploy cancelado: stopCommand lançou exceção; operação fail-closed (${err?.message ?? err}).`);
      }
      if (stopResult?.status !== 0) {
        throw new Error(`Deploy cancelado: stopCommand falhou; operação fail-closed para não continuar em estado inseguro${cfg.dbPath ? " antes do snapshot" : ""}.`);
      }
      quiescenceConfirmed = true;
    }
    result.cause = "BACKUP";
    let backupDest;
    try {
      backupDest = performBackup(cfg, root);
    } catch (err) {
      throw new Error(`Backup falhou: ${err instanceof Error ? err.message : String(err)}`);
    }
    if (backupDest === false) {
      throw new Error("Backup não produziu um snapshot verificável.");
    }
    if (backupDest) console.log(`Backup: ${backupDest}`);
    else if (cfg.dbPath) console.warn(`Backup pulado: '${cfg.dbPath}' no manifesto não existe no repo.`);

    result.cause = "PULL";
    try {
      git(["pull", "--ff-only", "origin", def]);
    } catch {
      throw new Error(`git pull --ff-only falhou — ${def} local divergente do origin (commits fora do fluxo?). Reconcilie manualmente e rode deploy de novo.`);
    }
    result.cause = "CONFIG";
    try {
      cfg = validateDeployConfig(readConfig());
    } catch (err) {
      throw new Error(`ship.config.json ficou inválido após o pull: ${err?.message ?? err}`);
    }
    result.cause = "VERSION_SOURCE";
    result.expected = deploymentVersion(cfg);
    result.cause = "BACKUP_PREREQUISITES";
    requireBackupPrerequisites(cfg);
    const postPullQuiescenceChanged =
      cfg.stopCommand !== oldCfg.stopCommand ||
      cfg.dbPath !== prePullDbPath ||
      backupDirFor(cfg) !== prePullBackupDir;
    if (stopped && !cfg.startCommand) {
      result.cause = "CONFIG";
      throw new Error("Deploy cancelado: o serviço foi parado, mas a configuração pós-pull não tem startCommand.");
    }
    if (postPullQuiescenceChanged) {
      // A changed stop or snapshot boundary must be re-established with the
      // post-pull command. Mark stopped first: a partial stop is unsafe.
      if (cfg.stopCommand && cfg.stopCommand !== oldCfg.stopCommand) {
        result.cause = "STOP";
        quiescenceConfirmed = false;
        stopped = true;
        let postPullStop;
        try {
          postPullStop = spawnSync(cfg.stopCommand, { shell: true, cwd: root, stdio: "inherit" });
        } catch (err) {
          throw new Error(`stopCommand pós-pull lançou exceção: ${err?.message ?? err}`);
        }
        if (postPullStop?.status !== 0) {
          throw new Error("stopCommand pós-pull falhou ao comprovar quiescência.");
        }
        quiescenceConfirmed = true;
      }
      if (cfg.dbPath !== prePullDbPath || backupDirFor(cfg) !== prePullBackupDir) {
        result.cause = "BACKUP";
        let postPullBackup;
        try {
          postPullBackup = performBackup(cfg, root);
        } catch (err) {
          throw new Error(`Backup pós-pull falhou: ${err instanceof Error ? err.message : String(err)}`);
        }
        if (postPullBackup === false) throw new Error("Backup pós-pull não produziu um snapshot verificável.");
        if (postPullBackup) console.log(`Backup pós-pull: ${postPullBackup}`);
        else if (cfg.dbPath) console.warn(`Backup pulado: '${cfg.dbPath}' no manifesto não existe no repo.`);
      }
    }

    result.cause = "DIFF";
    let changed;
    try {
      changed = git(["diff", "--name-only", oldHead, "HEAD"])
        .split("\n")
        .map((file) => file.replace(/\r$/, "").replaceAll("\\", "/"))
        .filter(Boolean);
    } catch (err) {
      throw new Error(`Leitura do diff falhou: ${err?.message ?? err}`);
    }
    const watch = resolveSchemaWatch(cfg.schemaWatchPaths);
    const hits = watch.filter((watched) => {
      const absolute = path.resolve(root, watched);
      const relative = path.relative(root, absolute).replaceAll("\\", "/").replace(/^\.\/+/, "").replace(/\/+$/, "");
      return changed.some((file) => !relative || file === relative || file.startsWith(`${relative}/`));
    });
    if (hits.length) {
      console.warn(`ATENÇÃO: possível migração de schema neste pull: ${hits.join(", ")} (forward-only).`);
    }

    result.cause = "BUILD";
    if (cfg.buildCommand) {
      if (!runShell(cfg.buildCommand)) throw new Error("Build falhou — a revisão nova não foi iniciada.");
    } else {
      console.log("build: NA (reason: Nenhum build configurado; evidence: ship.config.json: buildCommand=null)");
    }
    if (cfg.startCommand) {
      result.cause = "START";
      // O processo pode iniciar mesmo se o comando falhar.
      quiescenceConfirmed = false;
      if (!runShell(cfg.startCommand)) {
        throw new Error("Start falhou — veja a saída acima / o log do seu startCommand.");
      }
    }
    if (cfg.versionCheckUrl) {
      result.cause = "VERSION_SOURCE";
      if (deploymentVersion(cfg) !== result.expected) {
        throw new Error("A versão da unidade mudou após o pull.");
      }
      result.cause = "VERSION_CHECK";
      await checkServedVersion(cfg, result.expected, version => {
        result.observed = version;
        if (version !== result.expected) result.cause = "VERSION_MISMATCH";
      });
    }
  } catch (err) {
    if (stopped) {
      result.recovery = "PENDING";
      result.recoveryExpected = previous;
      result.action = "Suspenda a promoção e abra incidente.";
      try {
        await restoreStoppedDeployment(oldHead, oldCfg, cfg, quiescenceConfirmed, result);
      } catch (recoveryError) {
        console.error(`rollback do deploy incompleto: ${recoveryError.message}`);
      }
    }
    throw err;
  }
}

function reportCliError(err, prefix = "ship.mjs") {
  if (err && err.code === "ENOENT") {
    const bin = typeof err.syscall === "string" ? err.syscall.replace(/^spawn(Sync)?\s*/i, "") : "binário";
    console.error(`ship.mjs: binário ausente ou fora do PATH: ${bin}. Instale/corrija (git, gh) e rode de novo.`);
  } else {
    console.error(`${prefix}: ${redactUrlsInMessage(err?.message ?? err)}`);
  }
}

// ---------- dispatch ----------
try {
  if (cmd === "setup") setup();
  else if (cmd === "new") cmdNew(rest);
  else if (cmd === "ship") cmdShip(rest);
  else if (cmd === "reconcile") cmdReconcile(rest);
  else if (cmd === "plan") cmdPlan(rest);
  else if (cmd === "deploy") await deploy();
  else usage();
} catch (err) {
  reportCliError(err);
  process.exit(1);
}
