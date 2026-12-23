import { fileURLToPath } from "node:url";
import { strict as assert } from "node:assert";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const root = fileURLToPath(new URL("..", import.meta.url));
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit" });
  assert.equal(result.status, 0, `${command} ${args.join(" ")} failed`);
}

run(process.execPath, [join(root, "scripts", "test-cli.mjs")]);
run(process.execPath, [join(root, "scripts", "test-guidance.mjs")]);
run(process.execPath, [join(root, "scripts", "test-harness.mjs")]);
run(process.execPath, [join(root, "scripts", "test-starter-bundle.mjs")]);
run(process.execPath, [join(root, "scripts", "test-learning-briefing.mjs")]);
run(process.execPath, [join(root, "scripts", "test-profiles.mjs")]);
run(process.execPath, [join(root, "scripts", "test-desktop.mjs")]);
run(process.execPath, [join(root, "scripts", "test-quota-topbar.mjs")]);
run(process.execPath, ["--check", join(root, "extensions", "cherkani-quota@local", "extension.js")]);
run(process.execPath, [join(root, "scripts", "test-setup-ui.mjs")]);
run(process.execPath, [join(root, "scripts", "test-workspace-skills.mjs")]);
run(process.execPath, [join(root, "scripts", "test-skill-assessment.mjs")]);
if (process.platform === "linux") run("python3", [join(root, "scripts", "test-cq.py")]);
run(process.execPath, [join(root, "scripts", "check-docs.mjs")]);
const entries = await readdir(join(root, "bin"));
for (const entry of entries.filter((file) => file.endsWith(".mjs"))) run(process.execPath, ["--check", join(root, "bin", entry)]);
run(process.execPath, ["--check", join(root, "extensions", "cherkani-stack-notifier", "extension.mjs")]);
run("git", ["diff", "--check"]);
console.log("local quality gate passed");
