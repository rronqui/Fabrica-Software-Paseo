import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const template = fileURLToPath(new URL("../bug-diagnosis/scripts/hitl-loop.template.sh", import.meta.url));
const candidates = process.platform === "win32"
  ? ["C:/Program Files/Git/bin/bash.exe", "C:/Program Files/Git/usr/bin/bash.exe", "bash"]
  : ["bash"];
const bash = candidates.find((candidate) =>
  spawnSync(candidate, ["-c", "((BASH_VERSINFO[0] > 4 || (BASH_VERSINFO[0] == 4 && BASH_VERSINFO[1] >= 1)))"], {
    stdio: "ignore",
    timeout: 5000,
  }).status === 0,
);
const awk = bash && spawnSync(bash, ["-c", "command -v awk"], { stdio: "ignore" }).status === 0;
const missing = !bash ? "Bash 4.1+ indisponível" : !awk ? "AWK indisponível" : "";
const test = missing ? it.skip : it;

test(`HITL redacts a trace before persistence and preserves an existing destination${missing ? ` (${missing})` : ""}`, (context) => {
  const temporary = realpathSync(tmpdir());
  const directory = realpathSync(mkdtempSync(join(temporary, "factory-diagnosis-")));
  context.onTestFinished(() => {
    if (dirname(realpathSync(directory)) !== temporary) throw new Error("Unexpected fixture path");
    rmSync(directory, { recursive: true, force: true });
  });
  const file = join(directory, "captured.trace");
  const syntheticValue = "dummy-value-for-local-test";
  const capture = (lines) => spawnSync(bash, [template], {
    input: ["", "y", ...lines, "__END__", ""].join("\n"),
    encoding: "utf8",
    env: { ...process.env, TRACE_FILE: file },
  });

  const result = capture([
    "normal: catalog returned an inactive item",
    "[DEBUG-fixture] remove this probe",
    `ENCRYPTION_KEY=${syntheticValue}`,
  ]);
  if (result.error) throw result.error;
  expect(result.status, result.stderr).toBe(0);
  const persisted = readFileSync(file, "utf8");
  for (const output of [result.stdout, persisted]) {
    expect(output).toContain("<REDACTED>");
    expect(output).toContain("catalog returned an inactive item");
    expect(output).not.toContain(syntheticValue);
    expect(output).not.toContain("[DEBUG-fixture]");
  }

  const repeated = capture(["replacement must be refused"]);
  if (repeated.error) throw repeated.error;
  expect(repeated.status).toBe(1);
  expect(readFileSync(file, "utf8")).toBe(persisted);
  expect(readdirSync(directory)).toEqual(["captured.trace"]);
});
