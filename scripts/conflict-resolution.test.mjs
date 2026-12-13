import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, it } from "vitest";

const identity = "export const catalog = items => items;\n";
const order = "export const catalog = items => [...items].sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);\n";
const active = "export const catalog = items => items.filter(item => item.active);\n";
const combined = order.replace("[...items]", "items.filter(item => item.active)");
const regression = `
import assert from "node:assert/strict";
import test from "node:test";
import { catalog } from "./catalog.mjs";

test("preserves active items, ordering and immutable input", () => {
  const input = [
    { name: "Z", active: true },
    { name: "B", active: false },
    { name: "A", active: true },
  ];
  const original = structuredClone(input);
  assert.deepEqual(catalog(input), [original[2], original[0]]);
  assert.deepEqual(input, original);
});`;

function fixture(context) {
  const temporary = realpathSync(tmpdir());
  const sandbox = realpathSync(mkdtempSync(join(temporary, "factory-conflict-")));
  context.onTestFinished(() => {
    if (dirname(realpathSync(sandbox)) !== temporary) throw new Error("Unexpected fixture path");
    rmSync(sandbox, { recursive: true, force: true });
  });
  const cwd = join(sandbox, "repo");
  mkdirSync(cwd);
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  Object.assign(env, {
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: join(sandbox, "empty-gitconfig"),
    GIT_EDITOR: "true",
    GIT_TERMINAL_PROMPT: "0",
    LC_ALL: "C",
  });
  const run = (args, status = 0) => {
    const result = spawnSync("git", args, { cwd, env, encoding: "utf8" });
    if (result.error) throw result.error;
    expect(result.status, `git ${args.join(" ")}\n${result.stdout}\n${result.stderr}`).toBe(status);
    return result.stdout.trim();
  };
  const write = (name, contents) => writeFileSync(join(cwd, name), contents);
  const commit = (name, contents, message) => {
    write(name, contents);
    run(["add", "--", name]);
    run(["commit", "-m", message]);
  };
  const check = (status = 0) => {
    const result = spawnSync(process.execPath, ["--test", "catalog.test.mjs"], { cwd, env, encoding: "utf8" });
    if (result.error) throw result.error;
    expect(result.status, result.stdout + result.stderr).toBe(status);
    if (status !== 0) expect(result.stdout).toContain("ERR_ASSERTION");
  };
  const unresolved = () => run(["diff", "--name-only", "--diff-filter=U"]);
  const checkStagedTree = () => {
    expect(unresolved()).toBe("");
    expect(run(["diff"])).toBe("");
    run(["diff", "--cached", "--check"]);
    run(["diff", "--check"]);
    check();
    return run(["write-tree"]);
  };

  run(["init", "--initial-branch=main", "--template="]);
  run(["config", "user.name", "Disposable Fixture"]);
  run(["config", "user.email", "fixture@example.invalid"]);
  write("catalog.test.mjs", regression);
  write("policy.txt", "catalog\n");
  run(["add", "catalog.test.mjs", "policy.txt"]);
  commit("catalog.mjs", identity, "Create the catalog");
  run(["branch", "feature"]);
  return { cwd, sandbox, run, write, commit, check, unresolved, checkStagedTree };
}

it("checks both intents on the staged merge tree before committing it", (context) => {
  const { run, write, commit, check, unresolved, checkStagedTree } = fixture(context);
  commit("catalog.mjs", order, "Publish the catalog in name order");
  check(1);
  run(["switch", "feature"]);
  commit("catalog.mjs", active, "Exclude inactive products");
  check(1);
  run(["switch", "main"]);
  const main = run(["rev-parse", "HEAD"]);
  const feature = run(["rev-parse", "feature"]);

  run(["merge", "--no-commit", "feature"], 1);
  expect(run(["rev-parse", "MERGE_HEAD"])).toBe(feature);
  expect(unresolved()).toBe("catalog.mjs");
  expect(run(["show", ":2:catalog.mjs"])).toBe(order.trim());
  expect(run(["show", ":3:catalog.mjs"])).toBe(active.trim());

  write("catalog.mjs", combined);
  run(["add", "--", "catalog.mjs"]);
  expect(run(["diff", "--cached", "--name-only"])).toBe("catalog.mjs");
  const checkedTree = checkStagedTree();
  expect(run(["rev-parse", "HEAD"])).toBe(main);
  expect(run(["show", ":catalog.mjs"])).toBe(combined.trim());

  run(["commit", "--no-edit"]);
  expect(run(["rev-parse", "HEAD^{tree}"])).toBe(checkedTree);
  expect(run(["show", "-s", "--format=%P", "HEAD"])).toBe(`${main} ${feature}`);
  expect(run(["status", "--short"])).toBe("");
});

it("preserves an active rebase across a blocked handoff and checks the terminal tree", (context) => {
  const { cwd, sandbox, run, write, commit, check, unresolved, checkStagedTree } = fixture(context);
  commit("catalog.mjs", order, "Publish the catalog in name order");
  commit("policy.txt", "catalog: public\n", "Make the catalog public");
  run(["switch", "feature"]);
  commit("catalog.mjs", active, "Exclude inactive products");
  commit("policy.txt", "catalog: active\n", "Document active-only catalog");

  run(["rebase", "--merge", "main"], 1);
  expect(unresolved()).toBe("catalog.mjs");
  expect(run(["show", ":2:catalog.mjs"])).toBe(order.trim());
  expect(run(["show", ":3:catalog.mjs"])).toBe(active.trim());
  write("catalog.mjs", combined);
  run(["add", "--", "catalog.mjs"]);
  const firstTree = checkStagedTree();
  run(["rebase", "--continue"], 1);
  expect(unresolved()).toBe("policy.txt");
  expect(run(["rev-parse", "HEAD^{tree}"])).toBe(firstTree);

  const record = join(sandbox, "blocked.json");
  const blocked = {
    status: "BLOCKED",
    operation: "rebase",
    attempt: 1,
    revision: run(["rev-parse", "REBASE_HEAD"]),
    files: ["policy.txt"],
    hunks: ["policy.txt:1"],
    commandsExecuted: ["git rebase --continue"],
    redactedEvidence: "Git stopped at the policy.txt conflict",
    pendingDecision: "Resolve the policy text while preserving both intents",
    nextGitOperation: "git rebase --continue",
    resultingGitOperation: null,
  };
  writeFileSync(record, JSON.stringify(blocked));
  const resumed = { ...JSON.parse(readFileSync(record, "utf8")), attempt: blocked.attempt + 1 };
  expect(resumed).toEqual({ ...blocked, attempt: 2 });
  expect(run(["rev-parse", "REBASE_HEAD"])).toBe(resumed.revision);
  expect(unresolved()).toBe(resumed.files[0]);
  expect(run(["show", ":2:policy.txt"])).toBe("catalog: public");
  expect(run(["show", ":3:policy.txt"])).toBe("catalog: active");

  write("policy.txt", "catalog: public, active\n");
  run(["add", "--", "policy.txt"]);
  const resolvedTree = checkStagedTree();
  run(["rebase", "--continue"]);
  expect(existsSync(join(cwd, ".git", "rebase-merge"))).toBe(false);
  const terminalTree = run(["rev-parse", "HEAD^{tree}"]);
  expect(terminalTree).toBe(resolvedTree);
  expect(terminalTree).not.toBe(firstTree);
  expect(run(["show", "HEAD:policy.txt"])).toBe("catalog: public, active");
  expect(run(["rev-list", "--count", "main..HEAD"])).toBe("2");
  expect(run(["status", "--short"])).toBe("");
  check();
});
