import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { selectRoute } from "../bin/task-route.mjs";

assert.equal(selectRoute(["--type", "bug", "--risk", "low"]).route.level, "quick");
assert.equal(selectRoute(["--type", "ui"]).route.level, "standard");
assert.equal(selectRoute(["--type", "database", "--risk", "low"]).route.level, "high");
assert.throws(() => selectRoute(["--risk", "unknown"]), /Usage/);
assert.match(selectRoute(["--type", "release"]).route.steps.join(" "), /develop-to-master/);

const dir = mkdtempSync(join(tmpdir(), "cherkani-harness-test-"));
const repo = join(dir, "repo");
const cli = resolve("bin/cherkani-stack.mjs");
function git(args) {
  const result = spawnSync("git", args, { cwd: repo, encoding: "utf8" });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr);
}
function run(args) {
  return spawnSync(process.execPath, [cli, ...args], {
    cwd: repo, encoding: "utf8", env: { ...process.env, CHERKANI_SHARED_HOME: join(dir, "state") },
  });
}
function pass(args) {
  const result = run(args);
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}
try {
  const { mkdirSync } = await import("node:fs");
  mkdirSync(repo);
  git(["init", "-q"]);
  writeFileSync(join(repo, "example.txt"), "one");
  git(["add", "example.txt"]);
  git(["-c", "core.hooksPath=/dev/null", "-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "initial"]);
  assert.equal(JSON.parse(pass(["route", "--type", "security", "--json"])).level, "high");
  pass(["begin", "Test harness", "--check", "Example works"]);
  pass(["goal", "done", "1"]);
  pass(["phase", "review"]);
  assert.notEqual(run(["verify"]).status, 0);
  assert.notEqual(run(["goal", "complete"]).status, 0);
  const ok = 'node -e "process.exit(0)"';
  const fail = 'node -e "process.exit(1)"';
  pass(["verify", "--verify", ok]);
  assert.notEqual(run(["verify", "--verify", fail]).status, 0);
  assert.notEqual(run(["goal", "complete"]).status, 0);
  pass(["verify", "--verify", ok]);
  writeFileSync(join(repo, "example.txt"), "two");
  assert.match(run(["goal", "complete"]).stderr, /stale/);
  pass(["finish", "--verify", ok]);
  assert.match(pass(["goal", "status"]), /"status": "complete"/);
  console.log("harness route and verification checks passed");
} finally { rmSync(dir, { recursive: true, force: true }); }
