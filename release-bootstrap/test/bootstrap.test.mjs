import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const installer = fileURLToPath(new URL("../scripts/install-hooks.mjs", import.meta.url));

test("instala hooks no alvo explícito e protege a branch padrão descoberta", (t) => {
  const workspace = realpathSync.native(mkdtempSync(join(tmpdir(), "release bootstrap ")));
  t.after(() => rmSync(workspace, { recursive: true, force: true }));
  const target = join(workspace, "alvo Git");
  mkdirSync(target);
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  env.GIT_CONFIG_NOSYSTEM = "1";
  env.GIT_CONFIG_GLOBAL = join(workspace, "gitconfig-vazio");

  function run(file, args, { cwd = target, status = 0 } = {}) {
    const result = spawnSync(file, args, { cwd, env, encoding: "utf8", windowsHide: true, timeout: 120_000 });
    assert.ifError(result.error);
    assert.equal(result.status, status, [file, args[0], result.stdout, result.stderr].join(" "));
    return result;
  }

  const branch = "entrega/estavel";
  run("git", ["init", "-q", "--initial-branch", branch]);
  run("git", ["-c", "user.name=Teste", "-c", "user.email=teste@example.invalid", "commit", "--allow-empty", "-qm", "test: criar fixture"]);
  const sha = run("git", ["rev-parse", "HEAD"]).stdout.trim();
  run("git", ["update-ref", `refs/remotes/origin/${branch}`, sha]);
  run("git", ["symbolic-ref", "refs/remotes/origin/HEAD", `refs/remotes/origin/${branch}`]);
  const defaultRef = run("git", ["symbolic-ref", "refs/remotes/origin/HEAD"]).stdout.trim();
  assert.equal(defaultRef, `refs/remotes/origin/${branch}`);
  run("git", ["switch", "-qc", "feat/teste"]);

  const hook = join(target, ".git", "hooks", "pre-push");
  const nested = join(target, "subdiretório");
  mkdirSync(nested);
  const wrongTarget = run(process.execPath, [installer, "--repo", nested], { cwd: workspace, status: 1 });
  assert.match(wrongTarget.stderr, /raiz da árvore de trabalho/);
  assert.equal(existsSync(hook), false);

  run(process.execPath, [installer, "--repo", target], { cwd: workspace });
  const hookBefore = readFileSync(hook);
  run(process.execPath, [installer, "--repo", target], { cwd: workspace });
  assert.deepEqual(readFileSync(hook), hookBefore);

  const input = join(workspace, "refs.txt");
  const protectedRef = `refs/heads/${branch}`;
  const feature = "refs/heads/feat/teste";
  for (const [local, remote, status] of [[protectedRef, feature, 1], [feature, protectedRef, 1], [feature, feature, 0]]) {
    writeFileSync(input, `${local} ${sha} ${remote} ${sha}\n`);
    const result = run("git", ["hook", "run", `--to-stdin=${input}`, "pre-push", "--", "origin"], { status });
    if (status === 1) assert.match(result.stderr, /entrega\/estavel.*está bloqueado/);
  }
  writeFileSync(input, "");
  run("git", ["hook", "run", `--to-stdin=${input}`, "pre-push", "--", "origin"]);

  const commitMsg = join(target, ".git", "hooks", "commit-msg");
  const unmanaged = "# hook do consumidor\n";
  writeFileSync(commitMsg, unmanaged);
  const refusal = run(process.execPath, [installer, "--repo", target], { cwd: workspace, status: 1 });
  assert.match(refusal.stderr, /arquivo regular do consumidor/);
  assert.equal(readFileSync(commitMsg, "utf8"), unmanaged);
  assert.deepEqual(readFileSync(hook), hookBefore);
});
