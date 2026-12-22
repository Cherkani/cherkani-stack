# Feature review

Review one complete feature across its relevant roles. The goal is a useful
decision about what to improve next. Start with the user's outcome and project
instructions, existing handoff, Git state, feature docs, routes, APIs and tests.
Keep unrelated changes intact.

## Investigate

1. Map the intended users, their tasks, entry points and connected roles. Trace
   important state transitions from UI to API and persistence. Include empty,
   loading, error, permission and recovery states.
2. Where local browser control is available, inspect the actual experience.
   Check desktop and mobile, keyboard/focus, accessibility, localization and
   RTL where relevant. Capture safe screenshots when useful. Use synthetic
   accounts through approved local authentication. Never expose secrets or
   private health records. Do not access production without approval.
3. Check business rules, calculations, validation, ownership, tenant isolation
   and role handoffs. Consider privacy boundaries even when roles share a workflow.
   Trace only roles that legitimately participate.
4. Use focused local API and Playwright tests where authorized. Avoid destructive
   actions or changing records without permission. Report unavailable checks.
5. When useful, research current credible sources such as Google Design,
   Material Design and user research guidance. Cite links and adapt principles
   to the product. Treat assumptions about user needs as hypotheses until
   validated with representative users.

## Report and discuss

- Summarize the user journey and what works well.
- Separate confirmed bugs, observed usability issues and proposed opportunities.
  Attach evidence, affected roles and reproduction steps where available.
- Score UI, ease of use, business logic, role interactions, accessibility,
  privacy and completeness out of 10 where evidence supports it. Explain each
  score and confidence. Mark unverified areas unscored.
- Prioritize by user impact, privacy and effort. Recommend what to do first,
  what can wait, and what to leave alone. For each major recommendation explain
  the trade-offs and a concrete acceptance test.
- Challenge weak decisions directly with evidence and alternatives. Walk
  through important screens with the user when possible. Ask for a decision
  before implementation. Review requests authorize investigation and reporting;
  obtain approval for changes or external actions as required.

## Example invocation

`$cstack review nutrition` or `$cstack-feature-review nutrition` asks the
agent to perform this review. The CLI review command prints guidance only.
