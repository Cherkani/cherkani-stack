---
name: cherkani-visual-work
description: Plan and track substantial product or engineering work with evidence, role actions, logic diagrams, privacy-safe screenshots and reviewed UI concepts.
---

# Cherkani visual work

Use Cherkani Stack as the coordinator. Adapt the evidence to the task and
respect project rules and current permissions.

## Workflow

1. Read the project instructions, current worktree and active handoff. Identify
   the outcome, affected roles, risks and acceptance checks.
2. Inspect the existing implementation and capture a baseline when UI is
   relevant. Use authorized local synthetic accounts and redact sensitive
   details. Label reconstructions and unavailable evidence explicitly.
3. Explain each role's current behavior, proposed actions and permission
   boundaries. Separate observed behavior from proposals and open decisions.
4. Draw the actual or proposed logic, including rejection and recovery paths.
   Use Archify for a detailed diagram when available. Mermaid is a portable
   alternative. Verify claims against source.
5. For substantial or uncertain UI work, use the existing design system and
   a relevant design skill. Generate a synthetic concept when requested.
   Keep private screenshots and records away from external services. Use a
   reviewable HTML or React preview for interactions and record approval
   before production implementation.
6. Split work into prioritized tickets with owners, acceptance checks and
   dependencies. Update personal tracking when requested. Preserve external
   tracking until authorized.
7. Implement a small slice, run focused tests and relevant browser or device
   checks, then record evidence, risks and the next action in the handoff.
   Keep unverified work open.

## Integrated browser

For UI or desktop feature work, open the affected running local web view in
the integrated chat browser when available. Reuse the tab and refresh after
meaningful changes so the owner can follow along. Verify the visible state
with privacy-safe local data. For native-only surfaces, use the native app
and share safe screenshots when possible. Report limitations. Do not expose
private data or create public tunnels for previews.

## Scale to the task

For small reversible fixes, use source evidence and focused tests. For
backend-only work, prefer a logic diagram when useful. For sensitive data,
verify server-side access and privacy before visual polish. Screenshots and
generated concepts never establish authorization, runtime behavior or
release readiness.

## Deliverables

Provide links to the plan, evidence and diagrams. Identify what was tested,
what was inferred, the decisions still needed and the next concrete action.
Never push, deploy, change external tickets or send private data without the
required authorization.
