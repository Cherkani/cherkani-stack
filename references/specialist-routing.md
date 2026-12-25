# Specialist routing

Cherkani owns the goal, approvals and final evidence. Start with the project's
instructions and existing tools. Use the smallest relevant capability. The
catalog is available with `cherkani-stack skills assess "<task>"`. This
command ranks local descriptions and does not download anything.

## Selection

| Need | Preferred route | Escalate when |
|---|---|---|
| Small implementation | Existing project conventions, Ponytail perspective | Scope or complexity grows |
| Bug or regression | Matt Pocock diagnosis or Superpowers debugging and TDD | Root cause remains uncertain |
| Code review | Matt code review or GStack review | Independent review adds evidence |
| Auth, data boundaries, security | Cloudflare security audit guidance and project tests | High-risk paths need a scoped audit |
| Architecture | Archify diagram or project ADR | A diagram clarifies real dependencies |
| UI | Existing design system, then one of Impeccable, Hallmark, Uns­lop or UI UX Pro Max | User-facing design needs critique |
| Video | Read video-editing.md; video-studio and relevant stage skills | Use Kdenlive, Remotion or FFmpeg when the edit needs them |
| Build and release | Project checks, GStack build-check or canary, GitHub pipeline report | Deployment evidence is needed |
| Memory | Project handoffs and optional Obsidian notes | Evaluate a separate memory service only with consent |

## Independent agents

When the user requests delegation and the host supports it, assign independent
read-only review tasks such as test evidence, security boundaries or deployment
status. Give each agent a bounded scope and revision. Keep implementation
ownership explicit and avoid concurrent edits to the same files. Collect
findings with file references, reproduction evidence and confidence. The
coordinator verifies findings and records checks. Use sequential work for small
changes. A skill cannot enable subagents or grant permissions by itself.

## Trust and updates

Install only reviewed skills. Their instructions and scripts are third-party
content. Review the pinned revision and dependencies before enabling them.
Do not execute bundled scripts, install dependencies, enable telemetry, send
source code to a service, or deploy automatically. GStack skills may require
its own runtime and setup. Review those instructions separately. The catalog
does not install Claude-Mem's observer service.
