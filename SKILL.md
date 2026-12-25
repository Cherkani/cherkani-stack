---
name: cherkani-stack
description: Unified Cherkani product workflow for goals, discovery, specifications, planning, implementation, testing, review, shipping, learning, and durable Codex sessions.
---

# Cherkani Stack

Use this skill as the single entrypoint for Cherkani development work. Cherkani
Stack coordinates the best parts of CStack, GStack, and specialist engineering
skills without inheriting redundant parent routing.

## Visual work

For substantial product or engineering work, use the installed
`cherkani-visual-work` skill when available. Capture safe baseline evidence,
map roles and logic, review requested concepts and track acceptance checks.
Keep the route proportional to the task.

## Workflow

1. Follow the user's selected task until its acceptance checks are verified
   or a genuine blocker is documented. Use `references/task-execution.md` for
   adaptive routing and handoffs.
2. Select the relevant lifecycle phases for the task. Use deeper design,
   architecture, security and release reviews when risk warrants them.
3. Read the nearest `AGENTS.md`, project docs, current status, and session
   handoff before acting.
4. Consult relevant capability references as needed. Use Graphify when helpful
   and available, and verify important findings in source.
5. Add specialist skills only when their capability is relevant.
6. Verify each meaningful slice and record exact evidence.
7. End every phase and command with a concise report and a situation-specific
   `Next:` action. Use the cross-platform matrix when the surface spans devices
   or runtimes.

For completion summaries, contextual learning and morning greetings, follow
`references/learning-and-briefings.md`. Keep learning optional and tied to the
verified change. Ask before fetching a morning news briefing.

## Command routing

- `$cstack help` or `status` reports project, branch, goal, phase, blockers and
  next action. Inspect project handoff and working tree; distinguish missing or
  unrelated goal state from verified progress. Help is read-only.
- `$cstack start` resumes an existing relevant goal or asks for the outcome and
  acceptance checks. Discuss the plan before implementation. Never overwrite
  another active goal.
- `$cstack continue` checks the handoff and actual working tree before resuming.
- `$cstack next` recommends the next action from verified project context.
- `$cstack review <feature>` reads `references/feature-review.md` and reviews
  the full feature across relevant roles. Present evidence, scores, priorities
  and trade-offs. Discuss findings before implementing any changes.

These are agent instructions. The matching CLI commands provide state or
guidance and do not perform browser investigation or implementation.

- For poster, cover, thumbnail and image-prompt requests, read `references/visual-prompting.md`. Use the image-generation skill or tool when relevant. In Codex, `$cstack poster <project>` can request this route.

## Video editing

For `$cstack video <task>` or requests to edit footage, read
`references/video-editing.md` in the stack repository. Route through
video-studio and the relevant installed stage skills when available. Prefer a
short preview, explain choices simply and preserve editable files. Use Kdenlive
for timeline control, Remotion for custom motion and FFmpeg for processing
when useful. Check actual exports and report unverified steps.

## Non-negotiables

- Follow the user's explicit approvals and project rules.
- Never push, deploy, apply remote migrations, modify production data, or write
  external tracking without current-task approval.
- Reuse existing components and dependencies before adding new ones.
- For UI work, complete the design, accessibility, theme, and browser-review
  gate described in `AGENTS.md`.
- Keep external references as guidance only; do not copy proprietary assets or
  credentials.
- Do not complete a goal without acceptance checks and verification evidence.

When this repository is available, read its root `AGENTS.md` for the complete
contract. When installed as a standalone skill, use the project's own rules as
the source of truth.
