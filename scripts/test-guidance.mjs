import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const dir = mkdtempSync(join(tmpdir(), "cherkani-guidance-test-"));
const cli = resolve("bin/cherkani-stack.mjs");
const home = join(dir, "shared");
function run(args, cwd = dir) {
  return spawnSync(process.execPath, [cli, ...args], {
    cwd, encoding: "utf8", env: { ...process.env, CHERKANI_SHARED_HOME: home },
  });
}
try {
  const help = run(["help"]);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /Goal: none/);
  assert(!existsSync(home), "help must not write state");
  assert.match(run(["start"]).stdout, /Describe the outcome/);
  assert(!existsSync(home), "start without an outcome must not write state");
  assert.equal(run(["start", "Review", "Nutrition"]).status, 0);
  assert.match(run(["status"]).stdout, /Review Nutrition/);
  assert.match(run(["next"]).stdout, /Next:/);
  assert.match(run(["continue"]).stdout, /handoff/);
  assert.notEqual(run(["start", "Another goal"]).status, 0);
  assert.notEqual(run(["goal", "start", "Another goal"]).status, 0);
  assert.notEqual(run(["begin", "Another goal"]).status, 0);
  assert.notEqual(run(["goal", "status"], tmpdir()).status, 0);
  assert.notEqual(run(["phase", "qa"], tmpdir()).status, 0);
  assert.match(run(["status"]).stdout, /Review Nutrition/);
  assert.match(run(["review", "nutrition"]).stdout, /feature-review.md/);
  assert.notEqual(run(["review"]).status, 0);
  const other = run(["help"], tmpdir());
  assert.match(other.stdout, /other-project/);
  assert(!other.stdout.includes("Review Nutrition"), "other project goal must not be disclosed");
  console.log("daily guidance checks passed");
} finally { rmSync(dir, { recursive: true, force: true }); }
