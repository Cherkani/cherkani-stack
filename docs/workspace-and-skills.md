# Obsidian, skills and engineering reports

## Set up the workspace

```sh
cherkani-stack workspace doctor
cherkani-stack workspace setup
```

For an existing vault, use `cherkani-stack workspace use --vault PATH` to link it without changing its files. Full setup then preserves the linked vault.

The wizard reuses the configured vault. On a fresh setup it suggests
`~/Documents/Obsidian/Codex Vault`. Choose a location outside the repository.
Setup links existing Obsidian vaults without adding files. For a new vault it
creates missing template notes and preserves existing files. Open the folder in Obsidian through Manage vaults →
Open folder as vault. The template lives in `templates/obsidian-vault`.
The local path is recorded under `~/.codex_shared/cherkani-stack/workspace.json`.

Obsidian is detected first. If missing, the wizard offers installation through
Flatpak on Linux, Homebrew on macOS or WinGet on Windows. Configure the relevant
package manager first, or use the [official download](https://obsidian.md/download).
No community plugins or sync services are enabled. Keep private notes,
credentials and patient information out of public repositories.

```sh
cherkani-stack workspace setup --vault "$HOME/Documents/Obsidian/Codex Vault" --yes
cherkani-stack workspace install-app
```

The install-app command explicitly invokes the platform package manager.
On Linux it requires Flatpak and the Flathub remote. Setup with `--yes` skips
app installation unless `--install-app` is also supplied.

## Discover and install skills

```sh
cherkani-stack skills list
cherkani-stack skills assess "review authentication and tests"
cherkani-stack skills recommend "review authentication and tests"
cherkani-stack skills setup
cherkani-stack skills install cloudflare security-audit
cherkani-stack skills install cloudflare security-audit --apply
cherkani-stack skills installed
```

Assessment ranks individual curated skills using task keywords and checks managed
files against their local installation manifests. A matching catalog pin is
provenance evidence, not a security audit or proof that a skill fits the task.
Unmanaged and modified folders are preserved. Review the source, dependencies
and requirements before installing a missing skill. The command does not
install anything or inspect Codex conversation history.

After actually using a managed skill, record your assessment explicitly.

```sh
cherkani-stack skills record-use security-audit --result verified
```

The private local record contains the skill, commit, time and self-reported
result. Use `unverified` if the outcome was not checked. These records are
optional attestations and do not establish successful task execution. Keep
specific verification evidence in the project handoff. No past use is inferred.

The first install command previews the pinned source and destination. Fetching
a preview populates the private Git cache. Applying installs a local snapshot
under `~/.agents/skills`. Restart Codex to discover it. Set
`CHERKANI_SKILLS_DIR` to choose another discovery directory. Existing unmanaged
or locally edited skills are never overwritten. Review upstream scripts and
requirements before use. Some skills depend on upstream runtime files outside
their folder and require a separate installation.

```sh
cherkani-stack skills search --community "accessibility testing"
cherkani-stack skills inspect owner/repository
cherkani-stack skills install owner/repository skill-name --ref FULL_COMMIT_SHA --apply
```

Community search sends the query to GitHub. Use generic terms without private
project information. Inspect results and review the exact commit before
installing. Community search returns repositories, which may contain multiple
skills. Root-level standalone skill files are listed by inspect; install
currently supports named skill subfolders.

## Update sources

```sh
cherkani-stack skills diff gstack
cherkani-stack skills sync gstack
cherkani-stack skills sync gstack --apply
cherkani-stack skills update gstack
cherkani-stack skills update gstack --apply
```

Sync fetches and records the latest source revision in the local cache.
Update also refreshes installed managed skills for that source. Preview shows
the current and proposed revisions. Review the upstream diff before applying.
Use `--ref FULL_COMMIT_SHA` to select a specific revision. No background
updates or upstream setup scripts run automatically.

## Quality and deployment evidence

```sh
cherkani-stack quality report
cherkani-stack quality report --run
cherkani-stack quality report --online
cherkani-stack pipeline status
cherkani-stack pipeline report
cherkani-stack pipeline watch --wait 120
```

Quality reports scan tracked text for a small set of credential patterns.
They omit matching values and list skipped files. This is a heuristic scan.
`--run` executes existing npm lint, typecheck, test and build scripts, so
review the project's scripts first. `--online` requests npm audit and sends
dependency metadata to the configured registry.

Pipeline commands require an authenticated GitHub CLI and inspect workflows
and deployment records for the current local commit. Push that commit first
to see its GitHub runs. Watch follows pending runs and writes a report.
These commands do not push, deploy or verify a live endpoint. GitHub deployment
records can be absent even when a workflow deploys externally. Check the
service's own smoke tests and monitoring for actual health.

Reports are saved outside the repository under
`~/.codex_shared/cherkani-stack/reports/<project-id>/`. Treat reports as
private project information. No scheduled monitoring is installed.

Pipeline commands exit with 1 for failures and 2 when evidence is pending or unavailable. Watch waits up to 15 seconds for a new run by default. Use `--wait SECONDS` to change that window.

After pushing, run `cherkani-stack pipeline watch --wait 120` to wait for GitHub to register the current commit’s workflows and follow them. The watch is opt-in.
