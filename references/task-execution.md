# Task execution

Work on the task the user selected or defined. Obsidian can hold personal
priorities and ticket status when the user requests tracking. Do not silently
change external trackers. Keep shared technical decisions in the repository.

## Choose the route

- Quick changes use relevant source, a focused edit and the applicable check.
- Standard features use acceptance criteria, a small plan, implementation,
  focused tests and review.
- High-risk changes include an explicit risk assessment and targeted checks
  for authorization, privacy, data integrity, compatibility and recovery.
  Apply mobile, infrastructure, migration and release checks when affected.

Inspect the current worktree and relevant instructions before editing. Reuse
existing decisions and patterns. Load only the references needed for the task.
Use Graphify when available and helpful for navigation, and verify important
edges in source. Respect indexing exclusions and data boundaries. Use Google
Stitch for useful UI exploration with synthetic content when the user has
authorized external processing. Keep design tokens and accessible behavior
consistent with the project. Prefer local diagrams or previews when sufficient.

## Execute and verify

Continue through implementation, focused checks, review and fixes until the
requested outcome is verified. Investigate failures introduced by the change.
Report pre-existing failures and genuine blockers with evidence and next action.
For mobile, check affected platforms, native compatibility, accessibility and
device behavior as applicable. For sensitive changes, test negative permissions
and tenant boundaries. Use CI evidence for the exact revision when available.

## Decide release readiness

Distinguish implemented, locally verified, release-ready and released. Record
which checks ran, their results, what remains untested and residual risks.
For feature flags, consider ownership, safe defaults, server-side enforcement,
enabled and disabled behavior, rollback and removal. A flag cannot replace
authorization. Review migration compatibility, monitoring and rollback when
relevant. Recommend hold or release with reasons. Publishing, deploying and
production changes require the user's current authorization.

## Resume and hand off

When work spans sessions, use a project-scoped handoff with the task, acceptance
checks, branch and worktree state, decisions, changed files, verification,
risks and next action. Follow the repository's handoff convention. Verify it
against current files on resume. Keep credentials and sensitive personal data
out of handoffs. Update the personal ticket when tracking is requested.
