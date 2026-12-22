# Specialist integration review

Research date 2026-12-22. The catalog records exact upstream commit IDs and
selected skill paths in [skill-sources.json](skill-sources.json). Repository
metadata and skill trees were inspected. Upstream behavior, licensing and
requirements can change. Review a new revision before applying it.

| Source | Decision | Reason and limits |
|---|---|---|
| [Vercel Skills](https://github.com/vercel-labs/skills) | Discovery reference | Standard skill discovery and installation conventions. The local catalog works offline. Community search is opt-in. |
| [Claude-Mem](https://github.com/claude-mem/claude-mem) | Evaluate separately | Persistent observation service can collect session activity and may involve hosted services or cost. No observer or cloud sync is installed. |
| [Ponytail](https://github.com/DietrichGebert/ponytail) | Optional simplification | Useful for reducing unnecessary complexity. Preserve required tests and safety checks. |
| [Superpowers](https://github.com/obra/superpowers) | Selected testing skills | Debugging, TDD and verification complement the coordinator. Avoid loading its competing full workflow. |
| [Matt Pocock Skills](https://github.com/mattpocock/skills) | Selected engineering skills | Review, diagnosis, TDD and domain modeling are useful for focused work. |
| [Cloudflare Security Audit](https://github.com/cloudflare/security-audit-skill) | Optional security review | Supports evidence-based audits. Deep validation needs an isolated environment. Never run untrusted target code with production credentials. |
| [Archify](https://github.com/tt-a1i/archify) | Optional architecture | Useful diagrams and PR walkthroughs. Use for complex changes. |
| [HyperFrames](https://github.com/heygen-com/hyperframes) | Video only | Specialized rendering and media tooling can add dependencies. Keep it out of normal coding routes. |
| [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | Optional design | Design-system and styling guidance. Some assets and CLI functionality live outside individual skill folders. |
| [Hallmark](https://github.com/Nutlope/hallmark) | Optional design critique | Helps identify generic interfaces. Use one design reviewer at a time. |
| [Unslop](https://github.com/heydamir/unslop) | Optional design refinement | Focused interface critique. Preserve attribution under its declared CC BY 4.0 license. |
| [Impeccable](https://github.com/pbakaus/impeccable) | Optional design critique | Supports critique and polish. Some commands may need the upstream plugin runtime. |
| [GStack](https://github.com/garrytan/gstack) | Optional delivery guidance | Review, QA, build and canary skills overlap with Stack. Sync revisions explicitly. Upstream setup and runtime tools are separate. |

The supplied spellings for Claude-Mem, Ponytail, Cloudflare and Hallmark were
resolved to the linked repositories. The Cloudflare repository uses the
singular `security-audit-skill`. The catalog does not redistribute upstream
source code. The installer preserves available root license files with each
local skill snapshot. Check attribution and any additional notices before reuse.

## Operational boundaries

Skills are installed into the user-level Codex discovery directory only
after an explicit apply. A skill snapshot may depend on files outside its
folder. Inspect the upstream instructions and install any required runtime
separately after review. The manager never executes downloaded scripts.
Updates fetch Git revisions and refuse to replace locally modified skills.
A failed multi-skill update may have applied earlier skills. Inspect
`skills installed` and retry after resolving the reported issue.

GStack sync uses a private Git object cache and records a revision. It does
not run GStack setup. Updating an installed skill copies the selected folder
at the new revision. Review upstream changes before applying.

## Reference material

- [OpenAI Codex skills](https://developers.openai.com/codex/skills)
- [Agent Skills specification](https://agentskills.io/)
- [Vercel skills documentation](https://www.skills.sh/docs)
- [Obsidian vault management](https://obsidian.md/help/manage-vaults)
- [Obsidian installation](https://obsidian.md/help/install)
- [OpenAI multi-agent guidance](https://developers.openai.com/api/docs/guides/responses-multi-agent)
