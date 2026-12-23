# Cherkani Stack setup handoff

## Status
Full setup and harness changes are locally verified. Publish the reviewed
changes to the existing stack repository branch and verify the remote SHA.

## Goal and acceptance checks
- Preserve existing profiles and vault files during full setup.
- Configure shared harness instructions, pinned starter skills and workspace.
- Document setup, release and recovery with diagrams.
- Run local checks and publish the reviewed changes.

## Decisions
Full setup is opt-in. Desktop apps and authentication remain separate.
The desktop manager uses its own state and opens its wizard interactively.
The starter bundle copies pinned instructions without executing their scripts.

## Moved from → moved to
Manual setup of starter skills and vault → `setup --full`.
Release guidance → `references/solo-release-workflow.md`.

## Files and working tree
Review `git status --short` and `git diff` for the CLI, tests, documentation,
and shared instructions. Preserve unrelated changes.

## Verification
- `npm run check` passed.
- Isolated `setup --full --count 2 --vault <temporary-folder>` passed twice.
- The repeated setup preserved the existing vault note and profile count.

## Risks and approvals
Desktop launch and sign-in require interactive verification on the target OS.
Full setup downloads pinned skills and can leave completed steps after failure.
Remote writes require current authorization.

## Next action
Verify the published remote SHA after the approved push. Use the desktop
wizard to test the installed app on the target machine.
