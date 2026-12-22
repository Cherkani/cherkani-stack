# Reporting Contract

Lead with the outcome. Use the following handoff fields when they add value
to a substantive response. Keep simple answers short.

- **Done:** what changed or what was learned.
- **Evidence:** checks, sources, screenshots, browser/device coverage, or
  explicit unknowns.
- **Risks:** unresolved security, data, compatibility, migration, dependency,
  infrastructure, scope, or release risks.
- **Next:** one recommended action, followed by at most two optional actions
  when they materially improve the result.

Use situation-specific suggestions, not a generic checklist. Examples:

- after research: compare the recommendation against the product goal;
- after design direction: choose whether a mock is needed; if yes, create the
  HTML/React preview and request design review;
- after implementation: run the smallest relevant accessibility, responsive,
  motion, device, and browser review;
- after implementation: run focused tests, then the broader project checks;
- after a bug fix: verify the regression and test the failure boundary;
- after backend or migration work: report the trace, compatibility window,
  scan results, migration status, rollback path, and environment tested;
- before release: review scope, security, observability, rollback, and approval;
- after a session: save the handoff with moved-from → moved-to state.

Never claim a platform, browser, device, API, or deployment was verified when
it was only inferred from source code. Separate passed, not run, and blocked.

For implementation work, follow `references/learning-and-briefings.md` for
an optional short learning recap after a divider. Include relevant risks and
next actions in the main handoff. Avoid repetitive boilerplate.
