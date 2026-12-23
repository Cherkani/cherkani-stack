// Advisory task sizing. The caller supplies risk; this never grants permissions.
const types = {
  implementation: ["Inspect existing patterns", "Implement the smallest complete change", "Run focused checks"],
  bug: ["Reproduce and identify the cause", "Fix and add a regression check", "Verify the original symptom"],
  ui: ["Inspect existing components and states", "Choose a preview when direction is uncertain", "Implement and check accessibility and responsive behavior"],
  architecture: ["Map boundaries and constraints", "Compare options and record the decision", "Validate the proposed design"],
  security: ["Identify assets and trust boundaries", "Review authorization and failure paths", "Verify negative cases"],
  database: ["Check compatibility and data boundaries", "Plan migration and recovery", "Test against a safe environment"],
  release: ["Verify develop and the release version", "Obtain approval for the develop-to-master merge request and release", "Verify the production pipeline and rollback readiness"],
  documentation: ["Check source evidence", "Update the smallest relevant documentation", "Validate links and examples"],
};
const risks = ["low", "medium", "high"];

export function selectRoute(args) {
  let type = "implementation", risk = "medium", json = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--json") json = true;
    else if (arg === "--type" && Object.hasOwn(types, args[i + 1])) type = args[++i];
    else if (arg === "--risk" && risks.includes(args[i + 1])) risk = args[++i];
    else throw new Error("Usage: cherkani-stack route [--type implementation|bug|ui|architecture|security|database|release|documentation] [--risk low|medium|high] [--json]");
  }
  const sensitive = ["security", "database", "release"].includes(type);
  const level = sensitive || risk === "high" ? "high" : risk === "low" ? "quick" : "standard";
  const checks = [...types[type]];
  if (level === "high") checks.splice(1, 0, "Record risks, approval boundaries and recovery");
  return { json, route: { type, risk, level, steps: checks,
    note: "Advisory route. Follow current project rules and obtain required approvals." } };
}

export function printRoute(args) {
  const { json, route } = selectRoute(args);
  if (json) console.log(JSON.stringify(route, null, 2));
  else {
    console.log(`Route: ${route.level} (${route.type}, ${route.risk} risk)`);
    route.steps.forEach((step, index) => console.log(`${index + 1}. ${step}`));
    console.log(`Next: ${route.note}`);
  }
}
