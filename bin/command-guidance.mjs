import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

function git(cwd, args) {
  const result = spawnSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  return result.status === 0 ? result.stdout.trim() : null;
}

export function projectRoot(cwd = process.cwd()) {
  return git(cwd, ["rev-parse", "--show-toplevel"]) || resolve(cwd);
}

export async function readGuidance(goalPath, cwd = process.cwd()) {
  const root = projectRoot(cwd);
  let goal = null;
  let goalState = "none";
  try {
    const stored = JSON.parse(await readFile(goalPath, "utf8"));
    if (!stored.projectRoot) goalState = "unscoped";
    else if (resolve(stored.projectRoot) !== root) goalState = stored.status === "active" ? "other-project" : "other-project-finished";
    else { goal = stored; goalState = stored.status === "active" ? "active" : "finished"; }
  } catch (error) {
    if (error.code !== "ENOENT") goalState = "unreadable";
  }
  return {
    root, branch: git(root, ["branch", "--show-current"]) || "unknown",
    changes: git(root, ["status", "--porcelain"]),
    goal, goalState,
  };
}

export function printGuidance(state, command) {
  const { root, branch, changes, goal, goalState } = state;
  const next = goalState === "active" ? (goal.nextAction || "Review the active goal and its acceptance checks.")
    : goalState === "unscoped" || goalState === "unreadable"
      ? "Review the existing shared goal before starting a new one."
      : "Run cherkani-stack start to define a goal for this project.";
  if (command !== "next") {
    console.log("Project: " + root);
    console.log("Branch: " + branch);
    console.log("Working tree: " + (changes === null ? "unknown" : changes ? "changes present" : "clean"));
    console.log("Goal: " + (goal ? goal.title + " (" + goal.status + ")" : goalState));
    if (goal) {
      console.log("Phase: " + goal.phase);
      console.log("Acceptance checks: " + (goal.acceptanceChecks || []).filter(c => c.done).length + "/" + (goal.acceptanceChecks || []).length);
      if (goal.risks?.length) console.log("Risks: " + goal.risks.join(", "));
    }
  }
  console.log("Next: " + next);
  if (command === "continue") console.log("Read the project handoff and verify the working tree before resuming.");
  if (command === "help") console.log("Commands: help | start [outcome] | status | next | continue | review <feature> | learning list | briefing");
}

export function printReview(feature) {
  if (!feature.trim()) throw new Error("Usage: cherkani-stack review <feature> | learning list | briefing");
  console.log("Feature review: " + feature);
  console.log("Read references/feature-review.md and review the complete feature across relevant roles.");
  console.log("Next: inspect the local experience and report evidence, priorities and trade-offs for discussion.");
}
