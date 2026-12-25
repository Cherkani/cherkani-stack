#!/usr/bin/env node
import { fileURLToPath } from "node:url";

import { existsSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { configureLaunchers, readProfiles, manifestPath, colorValue, launchProfile, applyColor, defaultDesktop, installStackLauncher } from "./profiles.mjs";
import { runDesktop } from "./desktop-manager.mjs";
import { createSetupUI } from "./setup-ui.mjs";
import { runSkills } from "./skill-manager.mjs";
import { installStarterBundle } from "./starter-bundle.mjs";
import { runLearning, runBriefing } from "./learning-briefing.mjs";
import { runWorkspace } from "./workspace-setup.mjs";
import { runPipeline, runQuality } from "./quality-reports.mjs";
import { projectRoot, readGuidance, printGuidance, printReview } from "./command-guidance.mjs";
import { printRoute } from "./task-route.mjs";
import { chmod, cp, mkdir, readFile, realpath, rm, writeFile, symlink } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { spawnSync } from "node:child_process";
import { homedir, platform } from "node:os";
import { dirname, join, resolve } from "node:path";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SHARED_HOME = process.env.CHERKANI_SHARED_HOME || join(homedir(), ".codex_shared");
const DEFAULT_HOME = process.env.CODEX_HOME || join(homedir(), ".codex");
const START = "<!-- cherkani-stack:start -->";
const END = "<!-- cherkani-stack:end -->";

async function ensureDir(path) { await mkdir(path, { recursive: true }); }

async function writeManaged(file, content) {
  await ensureDir(dirname(file));
  const block = `${START}\n${content.trim()}\n${END}\n`;
  let current = existsSync(file) ? await readFile(file, "utf8") : "";
  const pattern = new RegExp(`${START}[\\s\\S]*?${END}\\n?`, "m");
  const next = pattern.test(current) ? current.replace(pattern, block) : `${current.trimEnd()}${current.trim() ? "\n\n" : ""}${block}`;
  await writeFile(file, next, "utf8");
}

async function copyDir(source, target) {
  await ensureDir(dirname(target));
  await cp(source, target, { recursive: true, force: true });
}

async function removeStaleReferences(target) {
  for (const file of ["cstack-knowledge.md", "gstack-knowledge.md"]) {
    await rm(join(target, file), { force: true });
  }
}

async function linkOrCreate(target, source) {
  if (existsSync(target)) return;
  await ensureDir(dirname(target));
  try { await symlink(source, target, platform() === "win32" ? "junction" : "dir"); }
  catch { await ensureDir(target); }
}

function loginProfiles(profiles) {
  const command = platform() === "win32" ? "codex.exe" : "codex";
  for (const profile of profiles) {
    console.log(`\n=== Sign in to ${profile.name} ===`);
    console.log("Follow the official Codex device-login instructions shown below. Cherkani does not read or store your code or credentials.");
    const result = spawnSync(command, ["login", "--device-auth"], {
      env: { ...process.env, CODEX_HOME: profile.home },
      stdio: "inherit",
    });
    if (result.error) throw new Error(`Could not start Codex login for ${profile.name}: ${result.error.message}`);
    if (result.status !== 0) throw new Error(`${profile.name} login did not complete. Re-run \`cherkani-stack setup --login\` or \`codex${profile.name.slice(5)} login\` when ready.`);
    console.log(`${profile.name} login completed.`);
  }
}

async function configureProfile(name, profileHome, sharedSessions) {
  await ensureDir(profileHome);
  const installedSkill = join(profileHome, "skills", "cherkani-stack");
  // Existing installations may link the skill directly to this checkout.
  const linkedCheckout = existsSync(installedSkill) && await realpath(installedSkill) === await realpath(ROOT);
  if (!linkedCheckout) {
    await copyDir(join(ROOT, "skills", "cherkani-stack"), installedSkill);
    await copyDir(join(ROOT, "references"), join(installedSkill, "references"));
    await removeStaleReferences(join(installedSkill, "references"));
  }
  for (const name of ["cstack", "cstack-feature-review", "cherkani-visual-work"]) {
    await copyDir(join(ROOT, "skills", name), join(profileHome, "skills", name));
  }
  await writeManaged(join(profileHome, "AGENTS.md"), await readFile(join(ROOT, "AGENTS.md"), "utf8"));
  await linkOrCreate(join(profileHome, "shared-sessions"), sharedSessions);
  return { name, home: profileHome };
}

async function setup({ count: requestedCount, add: requestedAdd, nonInteractive = false, login = false, colors = [], desktop, full = false, vault, installObsidian = false, desktopWizard = false } = {}, ui) {
  const rl = nonInteractive ? null : createInterface({ input, output });
  let openDesktop = false;
  let openWorkspace = false;
  let openSkills = false;
  let count = Number(requestedCount || 0);
  const add = Number(requestedAdd || 0);
  const sharedRoot = join(SHARED_HOME, "cherkani-stack");
  const installFile = join(sharedRoot, "install.json");
  let previousProfiles = [];
  if (existsSync(installFile)) {
    try { previousProfiles = JSON.parse(await readFile(installFile, "utf8")).profiles || []; }
    catch { previousProfiles = []; }
  }
  if (!previousProfiles.length) {
    for (let i = 1; existsSync(join(homedir(), `.codex${i}`)); i++) previousProfiles.push({name:`codex${i}`,home:join(homedir(), `.codex${i}`)});
    if (!previousProfiles.length && existsSync(DEFAULT_HOME)) previousProfiles = [{ name: "codex1", home: DEFAULT_HOME }];
  }
  if (requestedCount !== undefined && (!Number.isSafeInteger(count) || count < 1)) throw new Error("--count must be a positive integer.");
  if (requestedAdd !== undefined && (!Number.isSafeInteger(add) || add < 1)) throw new Error("--add must be a positive integer.");
  if (requestedCount !== undefined && requestedAdd !== undefined) throw new Error("Choose --count or --add, not both.");
  if (!count && add) count = previousProfiles.length + add;
  if (!count && !rl) count = previousProfiles.length || 1;
  if (rl) {
    if (!input.isTTY) { rl.close(); throw new Error("Interactive setup needs a terminal. Use --count N or --add N for automation."); }
    const controller = new AbortController();
    rl.on("SIGINT", () => controller.abort());
    const ask = async (question, fallback = "") => (await rl.question(ui.prompt(question.replace(/:\s*$/, "")), { signal: controller.signal })).trim() || fallback;
    const yesNo = async (question, fallback = "n") => {
      for (;;) {
        const answer = await ask(question, fallback);
        if (/^y(es)?$/i.test(answer)) return true;
        if (/^n(o)?$/i.test(answer)) return false;
        ui.note("Enter y or n.");
      }
    };
    const number = async (question, fallback, minimum = 1) => {
      for (;;) {
        const value = Number(await ask(question, String(fallback)));
        if (Number.isSafeInteger(value) && value >= minimum) return value;
        console.log(`Enter a whole number of at least ${minimum}.`);
      }
    };
    try {
      ui.banner();
      ui.section(1, "Installation");
      if (previousProfiles.length) {
        ui.note(`Found ${previousProfiles.length} existing profiles.`);
        ui.menu([["1", "Refresh profiles", "Keep the current count"], ["2", "Add profiles", "Keep existing profiles"], ["3", "Set total count"], ["4", "Cancel"]]);
        let choice;
        do {
          choice = await ask("Choose an option [1]: ", "1");
          if (!["1","2","3","4"].includes(choice)) ui.note("Choose a number from 1 to 4.");
        } while (!["1","2","3","4"].includes(choice));
        if (choice === "4") return { cancelled: true };
        if (choice === "1") count = previousProfiles.length;
        if (choice === "2") count = previousProfiles.length + await number("How many profiles to add [1]: ", 1);
        if (choice === "3") count = await number(`Total profiles [${previousProfiles.length}]: `, previousProfiles.length, previousProfiles.length);
      } else count = await number("How many profiles? [1]: ", 1);
      ui.section(2, "Appearance");
      if (!colors.length) {
        if (await yesNo("Choose profile colors? [y/N]: ")) {
          for (let i=1; i<=count; i++) {
            for (;;) {
              const answer = await ask(`Profile ${i} color (hex or name, Enter for default): `);
              try { colors.push(answer ? colorValue(answer) : undefined); break; }
              catch (error) { ui.error(error.message); }
            }
          }
        }
      }
      ui.section(3, "Desktop and sign-in");
      if (!desktop) {
        let saved; try { saved = (await readProfiles()).desktopPath; } catch {}
        const detected = saved || defaultDesktop();
        if (await yesNo(`Change desktop app path${detected ? ` (${detected})` : ""} [y/N]: `)) {
          desktop = await ask(`Desktop app path${detected ? ` [${detected}]` : ""}: `, detected || "");
          if (!desktop || !existsSync(desktop)) { console.log("Desktop app not found. You can set --desktop later."); desktop = saved; }
        }
      }
      if (!login) login = await yesNo("Sign in using Codex device login now? [y/N]: ");
      openDesktop = await yesNo("Open Cherkani Desktop Hub setup after this? [Y/n]: ", "y");
      openWorkspace = await yesNo("Set up an Obsidian workspace after setup? [y/N]: ");
      openSkills = await yesNo("Choose optional specialist skills after setup? [y/N]: ");
      ui.section(4, "Review");
      ui.note(`Profiles: ${count}  ·  Desktop setup: ${openDesktop ? "open" : "skip"}  ·  Sign-in: ${login ? "start" : "skip"}  ·  Obsidian: ${openWorkspace ? "set up" : "skip"}  ·  Skills: ${openSkills ? "choose" : "skip"}`);
      if (login) console.log("Codex will ask you to sign in to each selected profile.");
      if (!await yesNo("Apply setup? [y/N]: ")) return { cancelled: true };
    } catch (error) {
      if (error.name === "AbortError") return { cancelled: true };
      throw error;
    } finally { rl.close(); }
  }
  if (!Number.isSafeInteger(count) || count < 1) throw new Error("Profile count must be a positive integer.");
  if (count < previousProfiles.length) throw new Error("Setup preserves existing profiles. Choose at least the current count.");
  colors = colors.map(value => value ? colorValue(value) : undefined);
  if (requestedAdd !== undefined && (!Number.isSafeInteger(add) || add < 1)) throw new Error("Additional profile count must be a positive integer.");

  ui.step("Updating shared instructions and session handoffs");
  await ensureDir(SHARED_HOME);
  const sharedSessions = join(sharedRoot, "shared-sessions");
  await ensureDir(sharedSessions);
  await copyDir(join(ROOT, "references", "session-handoff.md"), join(sharedSessions, "SESSION_TEMPLATE.md"));
  await writeFile(join(sharedSessions, "README.md"), "# Shared Codex Sessions\n\nStore handoffs here, not credentials or Codex history databases.\n", "utf8");
  await writeManaged(join(SHARED_HOME, "AGENTS.md"), await readFile(join(ROOT, "AGENTS.md"), "utf8"));
  const sharedSkill = join(SHARED_HOME, "skills", "cherkani-stack");
  await copyDir(join(ROOT, "skills", "cherkani-stack"), sharedSkill);
  for (const name of ["cstack", "cstack-feature-review", "cherkani-visual-work"]) {
    await copyDir(join(ROOT, "skills", name), join(SHARED_HOME, "skills", name));
  }
  await copyDir(join(ROOT, "references"), join(sharedSkill, "references"));
  await removeStaleReferences(join(sharedSkill, "references"));

  const profiles = [];
  for (let index = 1; index <= count; index += 1) {
    const name = `codex${index}`;
    ui.step(`Configuring ${name}`);
    const existing = previousProfiles[index - 1];
    const legacyHome = join(homedir(), `.codex${index}`);
    const profileHome = existing?.home || (existsSync(legacyHome) ? legacyHome : index === 1 ? DEFAULT_HOME : join(homedir(), name));
    if (colors[index-1]) await applyColor(index, colors[index-1], true);
    const configured = await configureProfile(name, profileHome, sharedSessions);
    profiles.push(await configureLaunchers({ ...configured, color: colors[index-1] || existing?.color }, index));
    ui.ok(`${name} configured`);
  }

  const binDir = platform() === "win32" ? join(homedir(), "cherkani-stack", "bin") : join(homedir(), ".local", "bin");
  let previousDesktop;
  try { previousDesktop = (await readProfiles()).desktopPath; } catch {}
  ui.step("Finalizing Stack launcher and profile manifest");
  await installStackLauncher();
  await writeFile(manifestPath, `${JSON.stringify({ version: "0.2.0", profiles, desktopPath: desktop || previousDesktop || defaultDesktop(), sharedSessions, installedAt: new Date().toISOString() }, null, 2)}\n`, "utf8");

  ui.ok(`Configured ${count} Codex profile${count === 1 ? "" : "s"}`);
  for (const profile of profiles) console.log(`  ${profile.name}: ${profile.home}`);
  console.log(`Shared session handoffs: ${sharedSessions}`);
  console.log("Authentication remains separate. Run `codex1 login`, `codex2 login`, etc. for each account.");
  console.log(`Add ${binDir} to PATH if the launchers are not found.`);
  if (login) loginProfiles(add ? profiles.slice(previousProfiles.length) : profiles);
  if (openDesktop) {
    ui.step("Opening Cherkani Desktop Hub");
    await runDesktop(["setup"]);
  }
  if (openWorkspace) {
    ui.step("Opening Obsidian workspace setup");
    await runWorkspace(["setup"]);
  }
  if (openSkills) {
    ui.step("Opening specialist skill selection");
    await runSkills(["setup"]);
  }
  if (full) {
    if (platform() === "linux" && process.env.XDG_CURRENT_DESKTOP?.toLowerCase().includes("gnome") && !process.env.CHERKANI_SKIP_TOPBAR) {
      ui.step("Setting up the GNOME quota indicator");
      const result = spawnSync("bash", [join(ROOT, "scripts", "install-quota-topbar.sh")], { stdio: "inherit" });
      if (result.status !== 0) console.log("Next: run cherkani-stack topbar setup from your GNOME session.");
    }
    ui.step("Installing reviewed starter skills");
    await installStarterBundle();
    ui.step("Configuring the Obsidian workspace");
    await runWorkspace(["setup", "--yes", ...(vault ? ["--vault", vault] : []),
      ...(installObsidian ? ["--install-app"] : [])]);
    if (desktopWizard) {
      ui.step("Opening Cherkani Desktop Hub");
      await runDesktop(["setup"]);
    } else {
      console.log("Next: run cherkani-stack desktop setup in a terminal to configure desktop profiles.");
    }
  }
  return { cancelled: false };
}

async function runSetup(options) {
  const ui = createSetupUI(SHARED_HOME);
  ui.log("INFO", "Setup started");
  try {
    const result = await setup(options, ui);
    if (result?.cancelled) ui.note("Setup cancelled. No profile changes were applied.");
    ui.log("INFO", result?.cancelled ? "Setup cancelled" : "Setup completed");
  } catch (error) {
    ui.error(error.message);
    ui.log("ERROR", "Setup stopped. Review the preceding events for completed steps.");
    process.exitCode = 1;
  } finally {
    if (ui.file()) ui.note(`Setup log: ${ui.file()}`);
  }
}

async function showSetupLog(follow = false) {
  const { readdir, open } = await import("node:fs/promises");
  const dir = join(SHARED_HOME, "cherkani-stack", "logs");
  if (!existsSync(dir)) throw new Error("No setup logs found yet. Run cherkani-stack setup first.");
  const files = (await readdir(dir)).filter(name => /^setup-.*\.log$/.test(name)).sort();
  if (!files.length) throw new Error("No setup logs found yet.");
  const file = join(dir, files.at(-1));
  console.log(file);
  if (!follow) { console.log(await readFile(file, "utf8")); return; }
  const handle = await open(file, "r");
  let offset = 0;
  const readNew = async () => {
    const { size } = await handle.stat();
    if (size < offset) offset = 0;
    while (offset < size) {
      const buffer = Buffer.alloc(Math.min(size - offset, 65536));
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, offset);
      if (!bytesRead) break;
      offset += bytesRead;
      output.write(buffer.subarray(0, bytesRead));
    }
  };
  try {
    await readNew();
    console.log("\nFollowing this setup log. Press Ctrl+C to stop viewing.");
    let stopped = false;
    const stop = () => { stopped = true; };
    process.once("SIGINT", stop);
    try {
      while (!stopped) {
        await new Promise(resolve => setTimeout(resolve, 500));
        await readNew();
      }
    } finally { process.removeListener("SIGINT", stop); }
  } finally { await handle.close(); }
}

async function session(command, name = "session") {
  const sessions = join(SHARED_HOME, "cherkani-stack", "shared-sessions");
  await ensureDir(sessions);
  if (command === "list") {
    const { readdir } = await import("node:fs/promises");
    for (const file of (await readdir(sessions)).filter((entry) => entry.endsWith(".md") && entry !== "README.md" && entry !== "SESSION_TEMPLATE.md")) console.log(file);
    return;
  }
  if (command !== "new") throw new Error("Usage: cherkani-stack session [new|list] [name]");
  const safeName = name.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "") || "session";
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const file = join(sessions, `${stamp}-${safeName}.md`);
  const template = existsSync(join(sessions, "SESSION_TEMPLATE.md")) ? await readFile(join(sessions, "SESSION_TEMPLATE.md"), "utf8") : "# Session Handoff\n\n## Status\nactive\n\n## Goal and acceptance checks\n\n## Moved from → moved to\n\n## Next action\n";
  await writeFile(file, template, "utf8");
  console.log(file);
  console.log("Next: write the goal, acceptance checks, moved-from/moved-to state, and next action in this handoff.");
}

function sharedRoot() { return join(SHARED_HOME, "cherkani-stack"); }
function goalFile() { return join(sharedRoot(), "goal.json"); }
async function emitEvent(type, payload) {
  const events = join(sharedRoot(), "events");
  await ensureDir(events);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  await writeFile(join(events, `${stamp}-${type}.json`), `${JSON.stringify({ type, ...payload, at: new Date().toISOString() }, null, 2)}\n`, "utf8");
}
async function readGoal() {
  if (!existsSync(goalFile())) throw new Error("No active goal. Start one with: cherkani-stack goal start \"Your outcome\"");
  const current = JSON.parse(await readFile(goalFile(), "utf8"));
  if (!current.projectRoot || resolve(current.projectRoot) !== projectRoot())
    throw new Error("The shared goal belongs to another project or has no project scope. Inspect its handoff before continuing.");
  return current;
}
async function writeGoal(goal, keepVerification = false) {
  if (!keepVerification) delete goal.verification;
  await ensureDir(sharedRoot());
  goal.updatedAt = new Date().toISOString();
  await writeFile(goalFile(), `${JSON.stringify(goal, null, 2)}\n`, "utf8");
  await emitEvent("goal-updated", { goal });
}
// Compare Git-visible state without storing file contents or filenames in evidence.
function workspaceFingerprint() {
  const run = args => spawnSync("git", args, { cwd: projectRoot(), maxBuffer: 32 * 1024 * 1024 });
  const status = run(["status", "--porcelain=v1", "-z"]);
  const diff = run(["diff", "--no-ext-diff", "--no-textconv", "--binary", "HEAD", "--"]);
  const head = run(["rev-parse", "HEAD"]);
  const untracked = run(["ls-files", "--others", "--exclude-standard", "-z"]);
  if ([status, diff, head, untracked].some(result => result.status !== 0)) return null;
  const hash = createHash("sha256").update(head.stdout).update(status.stdout).update(diff.stdout);
  // Include metadata for untracked files without reading potentially private content.
  for (const name of untracked.stdout.toString().split("\0").filter(Boolean)) {
    try {
      const info = statSync(join(projectRoot(), name));
      hash.update(name).update(String(info.size)).update(String(info.mtimeMs));
    } catch { return null; }
  }
  return hash.digest("hex");
}

async function goal(command, title, freshlyVerified = false) {
  if (command === "start") {
    if (!title) throw new Error("Usage: cherkani-stack goal start \"Outcome in one sentence\"");
    const guidance = await readGuidance(goalFile());
    if (["active", "unscoped", "unreadable", "other-project"].includes(guidance.goalState))
      throw new Error("A shared goal already exists or needs review. Inspect it before starting another.");
    const now = new Date().toISOString();
    const goalState = { title, projectRoot: projectRoot(), status: "active", phase: "brief", acceptanceChecks: [], risks: [], nextAction: "Challenge the outcome with a CEO/product review.", createdAt: now, updatedAt: now };
    await writeGoal(goalState);
    console.log(`Goal started: ${title}`);
    console.log("Next: run discovery and add acceptance checks to the goal/session handoff.");
    return;
  }
  const current = await readGoal();
  if (command === "status") {
    console.log(JSON.stringify(current, null, 2));
    console.log(`Next: ${current.nextAction}`);
    return;
  }
  if (command === "next") { console.log(`Next: ${current.nextAction}`); return; }
  if (command === "check") {
    if (!title) throw new Error("Usage: cherkani-stack goal check \"Acceptance check\"");
    current.acceptanceChecks = [...(current.acceptanceChecks || []), { text: title, done: false }];
    current.nextAction = "Complete the acceptance checks, then move through test and review.";
    await writeGoal(current);
    console.log(`Acceptance check added: ${title}`);
    console.log(`Next: ${current.nextAction}`);
    return;
  }
  if (command === "done") {
    const checkIndex = Number(title) - 1;
    if (!Number.isInteger(checkIndex) || checkIndex < 0 || checkIndex >= (current.acceptanceChecks || []).length) throw new Error("Usage: cherkani-stack goal done <check-number>");
    current.acceptanceChecks[checkIndex].done = true;
    current.nextAction = "Run or record the remaining acceptance checks, then continue to review.";
    await writeGoal(current);
    console.log(`Acceptance check ${checkIndex + 1} marked done.`);
    console.log(`Next: ${current.nextAction}`);
    return;
  }
  if (command === "complete") {
    if (!current.acceptanceChecks?.length) throw new Error("Cannot complete a goal without acceptance checks. Add one with: cherkani-stack goal check \"...\"");
    if (current.acceptanceChecks.some((check) => !check.done)) throw new Error("Cannot complete a goal while acceptance checks remain open. Mark them with: cherkani-stack goal done <check-number>");
    if (!["adversarial-review", "review", "ship", "learn"].includes(current.phase)) throw new Error(`Cannot complete from phase '${current.phase}'. Move through QA, security, and adversarial review first.`);
    if (!current.verification?.commands?.length || current.verification.passed !== true)
      throw new Error('Cannot complete without recorded verification. Run cherkani-stack finish --verify "your test command".');
    if (!freshlyVerified && (!current.verification.fingerprint ||
      current.verification.fingerprint !== workspaceFingerprint()))
      throw new Error('Verification may be stale. Run cherkani-stack finish --verify "your test command".');
    current.status = "complete";
    current.phase = "learn";
    current.nextAction = "Record the learning and choose the next measurable outcome.";
    await writeGoal(current, true);
    console.log("Goal marked complete.");
    console.log(`Next: ${current.nextAction}`);
    return;
  }
  throw new Error("Usage: cherkani-stack goal [start|status|next|check|done|complete] [title]");
}

function options(args) {
  const result = { checks: [], verify: [], phase: "goal" };
  const title = [];
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--check") result.checks.push(args[++index]);
    else if (arg === "--verify") result.verify.push(args[++index]);
    else if (arg === "--phase") result.phase = args[++index];
    else title.push(arg);
  }
  return { ...result, title: title.join(" ").trim() };
}

async function begin(args) {
  const config = options(args);
  if (!config.title) throw new Error("Usage: cherkani-stack begin \"Outcome\" --check \"Acceptance check\" [--check \"...\"]");
  await goal("start", config.title);
  for (const check of config.checks) await goal("check", check);
  await phase(config.phase);
  await session("new", config.title);
  console.log("Next: work through the lifecycle and run `cherkani-stack verify` before finishing.");
}

async function verify(args) {
  const config = options(args);
  const current = await readGoal();
  const failures = [];
  if (!current.title) failures.push("goal has no outcome");
  if (!current.acceptanceChecks?.length) failures.push("no acceptance checks recorded");
  if (current.acceptanceChecks?.some((check) => !check.done)) failures.push("one or more acceptance checks are still open");
  if (!["qa", "security", "adversarial-review", "review", "ship", "learn"].includes(current.phase)) failures.push(`goal is in '${current.phase}', not a verification-ready phase`);
  if (!config.verify.length || config.verify.some(command => !command?.trim()))
    failures.push("at least one non-empty --verify command is required");
  if (failures.length) {
    console.error("Verification failed: " + failures.join("; "));
    console.error("Next: resolve the listed items and provide --verify with a test command.");
    process.exitCode = 1;
    return false;
  }
  // Clear previous evidence before running checks, including when a check fails.
  delete current.verification;
  await writeGoal(current);
  for (const command of config.verify) {
    console.log(`Verify: ${command}`);
    const result = spawnSync(command, { shell: true, stdio: "inherit", cwd: process.cwd() });
    if (result.status !== 0) failures.push(`verification command failed: ${command}`);
  }
  if (failures.length) {
    console.error("Verification failed:");
    for (const failure of failures) console.error(`- ${failure}`);
    console.error("Next: resolve the listed items, then run `cherkani-stack verify` again.");
    process.exitCode = 1;
    return false;
  }
  current.verification = { passed: true, commands: config.verify, at: new Date().toISOString(), fingerprint: workspaceFingerprint() };
  await writeGoal(current, true);
  await emitEvent("verified", { goal: current, commands: config.verify });
  console.log("Verification passed: goal state and requested checks are valid.");
  console.log("Next: run `cherkani-stack finish` after review and release approval where required.");
  return true;
}

async function finish(args) {
  if (!(await verify(args))) return;
  await goal("complete", undefined, true);
  console.log("Next: record the learning and start the next measurable goal.");
}

async function phase(nextPhase) {
  const current = await readGoal();
  const aliases = { goal: "brief", discover: "context", specify: "spec", test: "qa", review: "adversarial-review" };
  const phases = ["brief", "ceo", "context", "spec", "taste", "design-preview", "design-review", "architecture", "dx", "plan", "build", "qa", "security", "adversarial-review", "ship", "learn"];
  const canonicalPhase = aliases[nextPhase] || nextPhase;
  if (!phases.includes(canonicalPhase)) throw new Error(`Phase must be one of: ${phases.join(", ")}`);
  const nextActions = {
    brief: "Challenge the outcome with a CEO/product review.",
    ceo: "Inspect the product, users, rules, code, and existing patterns.",
    context: "Write the user outcome, scope, non-goals, and acceptance checks.",
    spec: "Set the taste/design direction when UI is involved, then create a visual mock.",
    taste: "Create a reviewable HTML or React visual mock with the relevant states.",
    "design-preview": "Run design review and request approval before production UI implementation.",
    "design-review": "Record the approved direction, then define boundaries, data flow, risks, and recovery.",
    architecture: "Review setup, commands, debugging, testing, and handoff DX.",
    dx: "Break the work into thin vertical slices with verification commands.",
    plan: "Implement the smallest complete vertical slice.",
    build: "Run focused QA, then security and resilience checks where relevant.",
    qa: "Run security/resilience checks and record exact evidence.",
    security: "Perform adversarial review across behavior, quality, and scope.",
    "adversarial-review": "Confirm explicit release approval, then ship and verify rollback readiness.",
    ship: "Record learning and choose the next measurable outcome.",
    learn: "Choose the next measurable outcome or update one canonical stack rule with evidence.",
  };
  current.phase = canonicalPhase;
  current.nextAction = nextActions[canonicalPhase];
  await writeGoal(current);
  console.log(`Goal phase: ${nextPhase}`);
  console.log(`Next: ${current.nextAction}`);
}

async function main() {
  const [command = "help", ...args] = process.argv.slice(2);
  const index = args.indexOf("--count");
  const count = index >= 0 ? args[index + 1] : undefined;
  const addIndex = args.indexOf("--add");
  const add = addIndex >= 0 ? args[addIndex + 1] : undefined;
  const login = args.includes("--login");
  const colors = args.flatMap((arg,i) => arg === "--color" ? [args[i+1]] : []);
  const desktopIndex = args.indexOf("--desktop");
  const desktop = desktopIndex >= 0 ? args[desktopIndex+1] : undefined;
  const full = args.includes("--full");
  const vaultIndex = args.indexOf("--vault");
  const vault = vaultIndex >= 0 ? args[vaultIndex+1] : undefined;
  const installObsidian = args.includes("--install-obsidian");
  const desktopWizard = full && !count && !add && !args.includes("--yes") && input.isTTY && output.isTTY;
  if (["setup", "install"].includes(command)) {
    if (desktopIndex >= 0 && (!desktop || desktop.startsWith("--"))) throw new Error("--desktop needs a path.");
    if (vaultIndex >= 0 && (!vault || vault.startsWith("--"))) throw new Error("--vault needs a path.");
    if ((vaultIndex >= 0 || installObsidian) && !full) throw new Error("--vault and --install-obsidian require --full.");
  }
  if (["help", "--help", "-h", "status", "next", "continue"].includes(command)) {
    printGuidance(await readGuidance(goalFile()), ["--help", "-h"].includes(command) ? "help" : command);
  }
  else if (command === "start") {
    const state = await readGuidance(goalFile());
    const title = args.join(" ").trim();
    if (!title) {
      printGuidance(state, "status");
      console.log(state.goalState === "active" ? "Resume the existing goal with continue." : "Describe the outcome and acceptance checks before starting.");
    } else {
      if (["active", "unscoped", "unreadable", "other-project"].includes(state.goalState)) throw new Error("A shared goal already exists or needs review. Inspect it before starting another.");
      await goal("start", title);
    }
  }
  else if (command === "route") printRoute(args);
  else if (command === "review") printReview(args.join(" "));
  else if (command === "setup" || command === "install") await runSetup({ count, add, login, colors, desktop, full, vault, installObsidian, desktopWizard, nonInteractive: Boolean(count || add || full || args.includes("--yes")) });
  else if (command === "video") {
    if (args[0] === "library") {
      const result = spawnSync("python3", [join(ROOT, "scripts", "video-library.py"), ...args.slice(1)], { stdio: "inherit" });
      if (result.error) throw result.error;
      process.exitCode = result.status ?? 1;
    } else if (args[0] === "live") {
      const result = spawnSync(process.execPath, [join(ROOT, "scripts", "video-live.mjs"), ...args.slice(1)], { stdio: "inherit" });
      if (result.error) throw result.error;
      process.exitCode = result.status ?? 1;
    } else if (args[0] === "setup") {
      const result = spawnSync("python3", [join(ROOT, "scripts", "video-setup.py"), ...args.slice(1)], { stdio: "inherit" });
      if (result.error) throw result.error;
      process.exitCode = result.status ?? 1;
    } else if (args[0] === "study" || args[0] === "knowledge") {
      const options = args[0] === "study" ? args.slice(1) : ["--init-knowledge", ...args.slice(1)];
      const result = spawnSync("python3", [join(ROOT, "scripts", "video-study.py"), ...options], { stdio: "inherit" });
      if (result.error) throw result.error;
      process.exitCode = result.status ?? 1;
    } else if (args[0] === "catalog") {
      const result = spawnSync("python3", [join(ROOT, "scripts", "video-catalog.py"), ...args.slice(1)], { stdio: "inherit" });
      if (result.error) throw result.error;
      process.exitCode = result.status ?? 1;
    } else {
      console.log('Video guide: ' + join(ROOT, "references", "video-editing.md"));
      console.log('Setup: cherkani-stack video setup');
      console.log('Study: cherkani-stack video study "/path/to/reference.mp4" [--profile]');
      console.log('Knowledge: cherkani-stack video knowledge');
      console.log('Live preview: cherkani-stack video live /path/to/project/src/index.ts');
      console.log('Library: cherkani-stack video library --help');
      console.log('Next: cherkani-stack video catalog "/path/to/footage" --output "/path/to/new-board"');
    }
  }
  else if (command === "learning") await runLearning(args);
  else if (command === "briefing") await runBriefing(args);
  else if (command === "skills") await runSkills(args);
  else if (command === "workspace") await runWorkspace(args);
  else if (command === "pipeline") await runPipeline(args);
  else if (command === "quality") await runQuality(args);
  else if (command === "setup-log") await showSetupLog(args.includes("--follow"));
  else if (command === "desktop") await runDesktop(args);
  else if (command === "topbar") {
    if (platform() !== "linux") throw new Error("The topbar indicator requires Linux with GNOME Shell.");
    const action = args[0];
    let commandArgs;
    if (action === "setup") commandArgs = ["bash", [join(ROOT, "scripts", "install-quota-topbar.sh")]];
    else if (action === "status" || action === "disable")
      commandArgs = ["bash", [join(ROOT, "scripts", "quota-topbar-control.sh"), action]];
    else throw new Error("Usage: cherkani-stack topbar setup|status|disable");
    const result = spawnSync(commandArgs[0], commandArgs[1], { stdio: "inherit" });
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
  }
  else if (command === "quota") {
    const action = args[0];
    if (platform() !== "linux") throw new Error("Quota notifications require Linux and systemd.");
    let command, commandArgs;
    if (action === "setup") {
      command = "bash"; commandArgs = [join(ROOT, "scripts", "install-quota-notifier.sh")];
    } else if (action === "status") {
      command = "systemctl"; commandArgs = ["--user", "status", "cherkani-quota-notifier.timer", "--no-pager"];
    } else if (action === "disable") {
      command = "systemctl"; commandArgs = ["--user", "disable", "--now", "cherkani-quota-notifier.timer"];
    } else if (action === "test") {
      command = join(ROOT, "bin", "cq"); commandArgs = ["--test-notification"];
    } else if (action === "preview") {
      command = join(ROOT, "bin", "cq"); commandArgs = ["--notify", "--dry-run"];
    } else throw new Error("Usage: cherkani-stack quota setup|status|test|preview|disable");
    const result = spawnSync(command, commandArgs, { stdio: "inherit" });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exitCode = result.status || 1;
  }
  else if (command === "profile") {
    const [action, id, value, ...rest] = args;
    if (action === "list") console.log(JSON.stringify((await readProfiles()).profiles, null, 2));
    else if (action === "launch") await launchProfile(id, value, rest);
    else if (action === "color") {
      const manifest = await readProfiles(); const p = manifest.profiles[Number(id)-1];
      if (!p || p.name !== `codex${id}`) throw new Error("Unknown profile.");
      p.color = colorValue(value);
      await applyColor(Number(id), p.color, true);
      await configureLaunchers(p, Number(id));
      await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
      console.log(`Profile ${id} color set to ${p.color}. Launchers and VS Code colors updated.`);
    } else throw new Error("Usage: cherkani-stack profile list|color ID COLOR|launch codex|code|desktop ID [args]");
  }
  else if (command === "multi-codex") {
    const result = spawnSync("go", ["run", "./cmd/multi-codex-app", ...args], {cwd:join(ROOT,"vendor","multi-codex-app"),stdio:"inherit"});
    if (result.error) throw new Error("The bundled Multi Codex source requires Go 1.24 or newer.");
    if (result.status !== 0) process.exitCode = result.status || 1;
  }
  else if (command === "begin") await begin(args);
  else if (command === "verify") await verify(args);
  else if (command === "finish") await finish(args);
  else if (command === "session") await session(args[0] || "new", args[1] || "session");
  else if (command === "goal") await goal(args[0] || "status", args.slice(1).join(" "));
  else if (command === "phase") await phase(args[0]);
  else if (command === "doctor") console.log(JSON.stringify({ root: ROOT, sharedHome: SHARED_HOME, defaultHome: DEFAULT_HOME, node: process.version, platform: platform() }, null, 2));
  else { console.log("Usage: cherkani-stack [help|start|status|next|continue|route|review|setup|install|setup-log|workspace|skills|video|learning|briefing|pipeline|quality|quota|topbar|profile|desktop|multi-codex|begin|verify|finish|doctor|session|goal|phase] [--count N] [--add N] [--login]"); process.exitCode = 1; }
}

main().catch((error) => { console.error(`cherkani-stack: ${error.message}`); process.exitCode = 1; });
