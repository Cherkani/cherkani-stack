# Full setup and architecture

## Components

```mermaid
flowchart TD
  U["Owner"] --> I["install.sh / install.ps1"]
  I --> S["Cherkani setup"]
  S --> P["Codex profiles and launchers"]
  S --> H["Shared instructions and harness skills"]
  S --> B["Pinned starter skills"]
  S --> V["Obsidian workspace"]
  P --> C["Codex CLI / VS Code"]
  P --> D["Desktop launchers"]
  D --> A["Installed desktop app"]
  S --> M["Cherkani Desktop Hub"]
  M --> D
  H --> P
  B --> P
```

The installer configures launchers and instructions. Codex, VS Code and the
supported ChatGPT/Codex desktop application must be installed separately.
Desktop launch support depends on the app accepting separate user-data
directories. Linux and Windows desktop integration remains experimental.

The Cherkani Desktop Hub uses the bundled Multi Codex manager, which has separate state from Stack's profile manifest.
The wizard can build the bundled manager with Go 1.24 or newer when needed.
On macOS the build also requires Xcode command-line tools. Review the wizard's
sharing choices yourself. Account sign-in stays in the official Codex flow.

## Setup paths

```mermaid
flowchart LR
  A["Normal setup"] --> B["Profiles and shared harness"]
  F["--full"] --> B
  B --> C["Pinned starter skills"]
  C --> D["Create missing vault files"]
  D --> E{"Interactive terminal?"}
  E -->|"Yes, without --count / --add / --yes"| W["Desktop setup"]
  E -->|"No"| N["Run desktop setup later"]
```

Normal setup leaves optional skills and the vault untouched unless selected
in the wizard. Full setup installs the reviewed starter set from public Git
repositories and initializes a vault. Use `--vault` to select an existing
vault or a new folder outside the checkout. Existing notes and settings are
preserved. Setup reuses the configured vault. Fresh installations default to
`~/Documents/Obsidian/Codex Vault`. Existing Obsidian vaults are linked without adding templates.

```sh
./install.sh --full --count 2 --vault "$HOME/Documents/Obsidian/Codex Vault"
# Windows PowerShell
# .\install.ps1 --full --count 2 --vault "$HOME\Documents\Obsidian\Codex Vault"
cherkani-stack desktop setup
```

For a guided desktop setup after full setup, run `./install.sh --full` in
a terminal. It keeps the existing profile count, or creates one on a fresh
installation. Use `--count N` or `--add N` to specify profiles. These options
and `--yes` keep setup non-interactive. Add `--login` only when you intend to
start official Codex sign-in. Add `--install-obsidian` only when you want the
platform package manager to install Obsidian. Open the vault in Obsidian using
Manage vaults → Open folder as vault.

To use an existing Obsidian vault without adding or changing any files, link it
before running full setup.

```sh
cherkani-stack workspace use --vault "/path/to/existing/vault"
cherkani-stack workspace doctor
```

Linked vaults are revalidated during setup and are never initialized. Switching
a linked vault requires another explicit `workspace use` command. Only the
Stack's local configuration is written by linking.

The starter set includes Archify and Archify PR for architecture diagrams and
visual change reviews. Archify adds approximately 28 MB of files. Its pinned
bundle has a specific installer allowance. Graphify and ImageGen depend on the
host installation. Mermaid diagrams can be authored directly in Markdown.

## State and privacy

| Location | Purpose |
|---|---|
| `~/.codex*/` | Separate Codex profile homes and authentication |
| `~/.agents/skills/` | Pinned, managed starter skills |
| `~/.codex_shared/cherkani-stack/` | Profile manifest, goals, handoffs and local reports |
| Selected vault | Private notes and reusable templates |
| Multi Codex state directory | Desktop manager profiles and optional sharing settings |

Paths can vary with environment overrides and operating system. Stack never
bundles personal notes or copies authentication files. Skills are copied as
instructions and resources; their scripts, external services and telemetry are
not executed by setup. Review third-party instructions before using them.

## Failure and recovery

Check `cherkani-stack setup-log` after an interruption. Setup can leave
completed profile changes in place if a later network or desktop step fails.
Fix the reported prerequisite and rerun with the same profile count and vault.
Existing unmanaged or modified skills are protected from replacement. Back up
your profile configuration and vault before changing setup. Desktop app
behavior requires a real interactive check on the target operating system.
