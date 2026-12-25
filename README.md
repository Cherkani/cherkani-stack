# Cherkani Stack

A Codex workflow for planning, building, reviewing and verifying work. CStack
coordinates specialist skills, project rules and session handoffs. It also
includes a local video-editing workflow.

## Quick start

From a checkout, run the guided installer for your platform.

```sh
./install.sh
```

On Windows use `./install.ps1`. For full setup options and prerequisites, see
[setup and architecture](docs/setup-architecture.md).

In Codex, start with `$cstack help` or describe a task. From the terminal,

```sh
cherkani-stack status
cherkani-stack next
```

## Folder locations

CStack reuses your saved Obsidian link. On a fresh setup, the default is
`~/Documents/Obsidian/Codex Vault`. Run `cherkani-stack workspace doctor`
to check which vault is active.

```text
~/
├── Documents/
│   ├── Obsidian/Codex Vault/   Notes, decisions and project tracking
│   ├── Project Docs/           Project documents and deliverables
│   └── video-library/          Local catalog and media
│       ├── incoming/           New footage grouped by trip and day
│       ├── media/              Managed originals
│       ├── assets/             Reusable audio and graphics
│       ├── boards/             Clip selection and thumbnails
│       ├── knowledge/          Reference studies
│       ├── projects/           Editable timelines
│       └── exports/            Finished videos
├── Projects/                   Application repositories
└── Tools/
    ├── cherkani-stack/         CStack checkout
    └── video-tools/            Editing tools and analysis runtime
```

The checkout and project locations are suggested conventions. To link a
different existing vault, use `cherkani-stack workspace use --vault "/path/to/vault"`.
See the [workspace guide](docs/workspace-and-skills.md) for setup details.

## How the workflow fits together

```mermaid
flowchart LR
  A["Task"] --> B["Read project rules and context"]
  B --> C{"Assess risk"}
  C -->|Low| D["Quick route"]
  C -->|Medium| E["Standard route"]
  C -->|High| F["High-risk route"]
  D --> G["Select skills and implement"]
  E --> G
  F --> G
  G --> H["Verify and review"]
  H --> I{"Checks pass?"}
  I -->|No| G
  I -->|Yes| J["Record results and handoff"]
```

The route is advisory. Codex checks the project rules and chooses the
appropriate skills. Tracked goals require verification evidence.

## Video editing

Use CStack for travel vlogs, Reels, Stories and Shorts. Keep footage in a
folder and describe the story, length and format.

```text
$cstack video plan a 120-second travel vlog from ./footage.
Inspect the clips, suggest transitions and show the story before editing.
Open a live preview when the project is runnable.
```

```mermaid
flowchart TD
  A["Footage folder"] --> B["Inspect clips"]
  B --> C["Selection board · include or skip"]
  C --> D["Timecoded story plan"]
  R["CapCut link or reference video"] --> S["Review techniques"]
  S --> D
  D --> E["Remotion Studio preview"]
  E --> F{"Approve?"}
  F -->|Revise by timestamp| D
  F -->|Yes| G["Editable project and MP4"]
```

### Travel story example

A two-minute edit can contain 50 or more clips. The plan groups clips into
chapters and records source ranges, timeline positions and transitions.

```mermaid
flowchart LR
  A["0–5s · Hook"] --> B["5–20s · Journey"]
  B --> C["20–65s · Explore"]
  C --> D["65–85s · Food"]
  D --> E["85–105s · Experiences"]
  E --> F["105–120s · Farewell"]
```

| Source clip | Source range | Edit position | Connection |
|---|---|---|---|
| airport.mp4 | 00:04–00:07 | 00:05–00:08 | Cut on movement |
| flight.mp4 | 00:10–00:14 | 00:08–00:12 | Match direction |

These timings are illustrative. Source range refers to the original file.
Edit position refers to the finished sequence.

### Live review

```mermaid
sequenceDiagram
  participant User
  participant Codex
  participant Studio as Remotion Studio
  Codex->>Studio: Start composition
  User->>Studio: Play or seek
  User->>Codex: Request a change at 00:35
  Codex->>Studio: Update composition
  Studio-->>User: Refresh preview
```

The local selection board exports choices for Codex to analyze. Remotion Studio
requires a runnable project. Kdenlive supports native timeline editing;
changes between editors do not automatically synchronize. Use a trusted
network for Studio and stop it when finished.

[Video editing guide](references/video-editing.md) ·
[Editing handbook](references/video-editing-handbook.md) ·
[Editing research and recipes](references/video-editing-research.md) ·
[Managed video library](references/video-library.md)

## Setup and tools

| Task | Start here |
|---|---|
| Configure profiles | `cherkani-stack setup` |
| Configure the Desktop Hub | `cherkani-stack desktop setup` |
| Set up an Obsidian workspace | `cherkani-stack workspace setup` |
| Assess specialist skills | `cherkani-stack skills assess "security review"` |
| Inspect quality reports | `cherkani-stack quality report` |
| Check documentation and code | `npm run check` |

Full installation, profile management, quota notifications, learning
briefings and troubleshooting are in the [usage reference](docs/usage-reference.md).

## Documentation

- [Setup and architecture](docs/setup-architecture.md)
- [Workspace and skills](docs/workspace-and-skills.md)
- [Learning and briefings](references/learning-and-briefings.md)
- [Harness principles](references/harness-principles.md)
- [Visual work and tracking](skills/cherkani-visual-work/SKILL.md)
- [Repository contract](AGENTS.md)

## Development

```sh
npm test
npm run docs:check
npm run check
```

Copy or adapt `AGENTS.md` for project-specific rules. Keep credentials and
private workspace data outside the repository.
