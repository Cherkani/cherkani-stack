# Cherkani Stack

One portable Codex operating system for Cherkani projects.

Cherkani Stack is the coordinating operating system for solo-founder product
work. It moves one goal through founder, product, design, engineering, DX, QA,
security, review, shipping, and learning gates while selecting the best capability from
CStack, GStack, and the engineering skill collection. The integration matrix
removes duplicated routing and keeps each system in its strongest role.

![Cherkani Stack workflow overview](docs/assets/cherkani-stack-overview.png)

## How it works

```mermaid
flowchart TD
  A["Your request"] --> B["Cherkani Stack"]
  B --> C["Read project rules, Git state and handoff"]
  C --> D{"Task risk"}
  D -->|"Low"| E["Quick route"]
  D -->|"Medium"| F["Standard route"]
  D -->|"High"| G["High-risk route"]
  E --> H["Select relevant skills"]
  F --> H
  G --> H
  H --> I["Implement and verify"]
  I --> J{"Checks pass?"}
  J -->|"No"| I
  J -->|"Yes"| K["Review and record evidence"]
  K --> L["Complete tracked goal"]
```

The route selector provides advice. Codex assesses risk and follows project
rules. Tracked goal completion requires recorded successful verification.

## Video editing with Codex

CStack guides a beginner-friendly workflow for travel vlogs, Reels, Stories
and Shorts. Keep your original footage in a folder and tell Codex your story,
target length and preferred format.

```text
$cstack video plan a 120-second travel vlog from ./Italy-trip.
Inspect my selected clips, suggest a story and transitions, and show me
a timecoded plan before editing. Open a live preview when the project runs.
```

### What happens

1. **Select footage.** Codex can create a local selection board with
   `cherkani-stack video catalog ./Italy-trip --output ./italy-board`.
   Open `italy-board/index.html`, preview clips, include or skip them,
   add timestamp notes and export your choices for Codex.
2. **Review the story.** Codex inspects the footage and proposes source ranges,
   timeline positions, framing, transitions, captions and sound. For 50+
   clips, group the sequence into chapters and vary the pacing.
3. **Add inspiration.** Share a CapCut template link or an authorized local
   reference video. The board accepts a reference path, link and notes. Ask
   Codex to explain a moment, preview a similar technique on your footage
   and let you choose what to use.
4. **Watch the edit.** Once a Remotion composition is runnable, Codex can start
   Studio with `cherkani-stack video live src/index.tsx --project /path/to/project`.
   Use the actual entry file. Studio opens in the browser and refreshes as
   code changes. Keep the process running during editing.
5. **Review and finish.** Play or seek through the composition, request
   changes by timestamp, and save the editable project and MP4 export.
   Kdenlive can provide a native timeline for manual finishing. Changes in
   Remotion and Kdenlive do not automatically synchronize.

### Editing at a glance

```mermaid
flowchart TD
  A["Your footage folder"] --> B["Codex inspects clips"]
  B --> C["Selection board · you include or skip"]
  C --> D["Story plan · chapters and timestamps"]
  R["CapCut link or reference video"] --> S["Review techniques together"]
  S --> D
  D --> E["Remotion Studio · live preview"]
  E --> F{"Happy with the edit?"}
  F -->|Changes| D
  F -->|Yes| G["Editable project + MP4 export"]
```

### How clips become a story

This example shows a 120-second travel vlog. Each chapter can contain many
short clips. Your actual sequence depends on the footage.

```mermaid
flowchart LR
  A["0–5s · Scenic hook"] --> B["5–20s · Journey"]
  B --> C["20–65s · Explore"]
  C --> D["65–85s · Food"]
  D --> E["85–105s · Experiences"]
  E --> F["105–120s · Farewell"]
```

| Source clip | Source time | Position in edit | Suggested connection |
|---|---|---|---|
| airport.mp4 | 00:04–00:07 | 00:05–00:08 | Cut on walking motion |
| flight.mp4 | 00:10–00:14 | 00:08–00:12 | Match the direction of movement |
| city.mp4 | 00:02–00:06 | 00:12–00:16 | Clean cut to a wide view |

Source time is the position inside the original file. Edit time is the
position in the finished sequence. These values are examples.

### Borrow a transition

```mermaid
flowchart LR
  A["Reference at 00:04"] --> B["Observe zoom direction and speed"]
  B --> C["Choose two compatible clips"]
  C --> D["Preview a similar transition"]
  D --> E{"Use, adjust or skip?"}
```

A reference link may require a playable local copy for motion analysis.
CapCut effects do not automatically transfer into other editors.

### Live feedback loop

```mermaid
sequenceDiagram
  participant You
  participant Codex
  participant Studio as Remotion Studio
  Codex->>Studio: Start runnable composition
  You->>Studio: Play or seek to 00:35
  You->>Codex: Slow this transition
  Codex->>Studio: Update composition
  Studio-->>You: Refreshed preview
  You->>Codex: Approve or request another change
```

### Useful requests

- “At 00:35, slow down the transition and keep the street sound.”
- “Use the sunset as the ending and skip the blurry clip.”
- “I like the zoom at 00:04 in this reference. Show a short preview using my clips.”

The selection board runs locally and does not analyze footage by itself.
Codex performs the analysis with available tools. Reference links may be
inaccessible, in which case share a local copy you are permitted to use.
Studio playback depends on project dependencies and device performance.
Studio may listen on network interfaces, so use a trusted network and stop
it when finished.

See the [video editing guide](references/video-editing.md) and
[editing handbook](references/video-editing-handbook.md) for setup, tool
choices, planning and review.

## Install the full stack

```sh
./install.sh --full --count 2 --vault "$HOME/Documents/Cherkani Vault"
cherkani-stack desktop setup
```

On Windows use `.\install.ps1 --full --count 2 --vault "$HOME\Documents\Cherkani Vault"`.
Full setup configures profiles, shared harness instructions, 19 pinned starter
skills and missing Obsidian workspace files. Install Codex, VS Code and the
supported desktop app separately. Use the desktop setup for Multi Codex
configuration and optional sharing. Go 1.24+ is needed to build its bundled
manager when no installed binary is available.

```mermaid
flowchart LR
  I["Full setup"] --> P["Codex profiles"]
  I --> S["Shared harness and skills"]
  I --> V["Obsidian templates"]
  I --> D["Desktop setup"]
  P --> C["Codex / VS Code launchers"]
  D --> A["Installed desktop app"]
```

See [full setup and architecture](docs/setup-architecture.md) for prerequisites,
privacy, platform limits and recovery. No login or app installation occurs
without an explicit option.

## Obsidian and specialist skills

Set up a private vault and choose optional specialist skills with the guided
commands below.

```sh
cherkani-stack workspace setup
cherkani-stack skills setup
cherkani-stack skills assess "security review"
cherkani-stack skills recommend "security review"
cherkani-stack quality report
cherkani-stack pipeline status
```

See [workspace, skills and reports](docs/workspace-and-skills.md) for
installation, updates and verification. The [integration review](docs/skill-integration-review.md)
explains the source choices and their tradeoffs. No personal vault is bundled.

## Learning and morning briefings

Codex can finish substantive changes with a brief learning recap, a verified
file location, a tradeoff and an optional recall question. Say `learning off`
to skip it for the conversation. Say “good morning Codex” to be offered a
tech briefing. News is fetched only after opt-in.

```sh
cherkani-stack learning list
cherkani-stack learning suggest "slow query indexing"
cherkani-stack learning show cache
cherkani-stack briefing local
cherkani-stack briefing news
cherkani-stack briefing
```

The local briefing reads the current Git checkout. The news command fetches
public RSS headlines from the last 48 hours. See the
[learning and briefing guide](references/learning-and-briefings.md) for sources,
privacy and maintenance.

## Codex quota notifications on Ubuntu

`cq` shows each configured Codex profile's quota. The optional systemd
user timer checks every five minutes and sends desktop notifications through
`notify-send`. It alerts when the five-hour window has at most one hour
until reset, when at most 10% of quota remains, and when quota is exhausted.
Alerts are deduplicated per profile and reset window. Time until reset and
remaining usage are separate measures. The notifier does not switch models.

```bash
cherkani-stack quota setup    # install and enable locally
cherkani-stack quota status   # inspect the timer
cherkani-stack quota test     # send a test notification
cherkani-stack quota preview  # preview pending alerts
cherkani-stack quota disable  # stop and disable the timer
cq --watch 60                 # terminal view
```

Setup requires Linux, systemd user services, Codex and a desktop notification
service. Quota checks use the configured local Codex profiles. Notification
state lives in `~/.local/state/cherkani-stack/`. Setup backs up an existing
different `cq` before replacing it.

## Ubuntu GNOME quota top bar

Full setup installs the GNOME indicator on supported Linux desktops. Use the
following commands to manage it separately.

```bash
cherkani-stack topbar setup
cherkani-stack topbar status
cherkani-stack topbar disable
```

The bar shows the remaining five-hour quota for each profile. Open its menu
for full account names, five-hour and weekly windows, reset countdowns and a
manual refresh. Data is refreshed every five minutes using local `cq --json`.
Unknown data is shown as unavailable. GNOME may require logging out and back
in to discover a newly installed extension on Wayland. Existing copies are
backed up before replacement. This indicator does not change models or accounts.

## Daily CStack commands

In Codex, use `$cstack help` to see where work stands and the next action.
Use `$cstack start` to define or resume a goal, `$cstack continue` to resume
from the handoff, and `$cstack next` for a recommendation. `$cstack status`
shows the current state. Use `$cstack review nutrition` or
`$cstack-feature-review nutrition` for a cross-role feature review. Reviews
present evidence and priorities for discussion before implementation.

The CLI provides read-only guidance with `cherkani-stack help`, `status`,
`next`, and `continue`. `cherkani-stack start "Outcome"` records a goal
when no conflicting shared goal exists. `cherkani-stack review nutrition`
prints review guidance. Browser investigation requires the Codex skill.

Run setup again after updating the checkout to install the new skill aliases.

## Install and configure profiles

Cherkani Stack manages `codex1`, `code1`, and `codex-desktop1` for each profile. Repeat with any positive account count. Codex and Visual Studio Code must be installed separately. The setup requires Node 18 or newer.

From a local checkout run the installer for your platform.

```sh
./install.sh --count 2 --color '#2563EB' --color '#9333EA'
```

```powershell
.\install.ps1 --count 2 --color "#2563EB" --color "#9333EA"
```

For the guided installer, run without arguments.

```sh
./install.sh
```

```powershell
.\install.ps1
```

The wizard asks whether to refresh or add profiles when an installation exists, whether to choose colors, whether to change the detected desktop app path, whether to sign in, whether to open the Desktop Hub setup, and whether to apply the plan. Press Enter to accept a default. Cancel at the final prompt to leave the installation unchanged. For unattended setup, pass `--count N` or `--add N` and optional `--color`, `--desktop` and `--login` flags. `--yes` refreshes the existing count without questions.

### Setup progress and logs

Setup displays each configuration step and writes a local log under
`~/.codex_shared/cherkani-stack/logs/` (or the configured
`CHERKANI_SHARED_HOME`). Logs contain installer events and errors. Interactive
answers and sign-in output are excluded.

From another terminal, inspect or follow the latest setup run.

```sh
cherkani-stack setup-log
cherkani-stack setup-log --follow
```

Press Ctrl+C to stop following the log. This leaves the installer running.
The installer runs in the foreground. If you started it with shell job control,
use `jobs -l` in that shell to see its background jobs.

You can also run the CLI directly.

```sh
node bin/cherkani-stack.mjs setup --count 2 --color '#2563EB' --color '#9333EA'
```

After installing the package, the same command is `cherkani-stack setup --count 2`. On Windows use double quotes around hex colors. Setup preserves existing profile homes recorded by Stack, and adopts `~/.codex1`, `~/.codex2`, etc. when present on first setup. Existing launcher files are backed up with `.cherkani-backup` before replacement. Review the setup output and keep your profile data backed up.

Sign in separately using `codex1 login` and `codex2 login`, or add `--login` to setup to use the official device login flow. Sign in to the desired accounts in each `codeN` and `codex-desktopN` window. VS Code uses separate settings and extension directories. Desktop launch requires the official app and its CLI support for a separate user data directory. Linux detects `/usr/bin/chatgpt`; on other installations specify `--desktop /path/to/app` or set `CHERKANI_CODEX_DESKTOP`. On macOS use the `.app` path. Windows and macOS desktop launch behavior requires verification on those systems.

```sh
cherkani-stack setup --add 1        # keep existing profiles and add one
cherkani-stack setup                # refresh setup using the existing count
cherkani-stack profile list
cherkani-stack profile color 2 '#16A34A'
cherkani-stack profile launch code 2
cherkani-stack profile launch desktop 2
```

Colors accept a hex value or blue, purple, teal, orange, pink, green, red or yellow. They set VS Code title and activity bar colors and Linux launcher icons. Existing VS Code JSON with comments must be edited in VS Code when changing colors. Linux also creates desktop entries with colored numbered icons. Icon filenames include the color to refresh desktop-shell caches when setup changes them. If GNOME still shows an old icon, log out and back in, then open the Cherkani launcher. Colors apply to Cherkani launcher icons and the separate VS Code profiles. The official Codex desktop app retains its own window theme and icon. On macOS and Windows use the generated command launchers. Add `~/.local/bin` to PATH on Linux and macOS, or `~/cherkani-stack/bin` on Windows.

### Cherkani Desktop Hub

Open Desktop Setup with `cherkani-stack desktop setup`. The previous
`desktop wizard` command remains an alias. The Hub uses the bundled Multi Codex
manager and retains its existing profile data and state paths.

The guided installer offers to open the Desktop Hub setup after Stack setup.
It detects the existing desktop manager and uses its existing profiles, colors
and chat/memory sharing settings. In Desktop Setup choose full setup, edit a
profile, view details, add/remove a profile, or manage sharing. The desktop
manager and Stack's numbered launchers have separate configuration files.

```sh
cherkani-stack desktop                 # open the desktop setup
cherkani-stack desktop list            # show profiles and colors
cherkani-stack desktop doctor          # check installation
cherkani-stack desktop icon 1 '#0474BA'
cherkani-stack desktop icon 2 '#F17720'
```

The complete manager source and license are included in
`vendor/multi-codex-app`. No separate source checkout is required. An installed
manager can run without Go. For a fresh desktop installation or to build the
bundled source, install Go 1.24 or newer on PATH and run:

```sh
cherkani-stack desktop build
```

The build opens Desktop Setup. To install the rebuilt executable, choose
**Full setup**, retain your existing profile count and settings, then apply.
On macOS, building the native helper also requires Xcode command-line tools.
Linux requires `xdg-mime` and Python 3 with Tk for the callback chooser. Desktop
launching and callback routing are experimental on Linux and Windows. Install
the Codex desktop app separately. For unattended Stack setup, `--count`,
`--add` and `--yes` skip the desktop setup.

Stack also shares credential-free session handoff files through its shared
sessions folder. For live chat and memory sharing, use the Desktop Hub setup.
Codex threads remain tied to their original accounts. Review
[the bundled source notes](vendor/multi-codex-app/CHERKANI-NOTES.md) for attribution.

Create or list a shared, credential-free session handoff:

```bash
cherkani-stack session new feature-name
cherkani-stack session list
```

Track a goal and its next action:

```bash
cherkani-stack goal start "Ship the first useful onboarding flow"
cherkani-stack goal check "A new user can finish onboarding"
cherkani-stack goal done 1
cherkani-stack goal status
cherkani-stack phase discover
cherkani-stack goal next
cherkani-stack phase review
cherkani-stack finish --verify "npm test"
```

Choose a task route with `cherkani-stack route --type bug --risk medium`.
The route is advisory. See [harness principles](references/harness-principles.md)
for risk sizing, evidence and recovery.

For the recommended compact workflow, combine the common steps:

```bash
cherkani-stack begin "Ship the first useful onboarding flow" \
  --check "A new user can finish onboarding" \
  --check "The flow works on mobile"

cherkani-stack verify --verify "npm test" --verify "npm run lint"
cherkani-stack finish --verify "npm test"
```

`begin` creates the goal, checks, phase, and shared session handoff. `verify`
checks the specification state and runs only the commands you explicitly give
it. At least one `--verify` command is required. Successful results are recorded
in the goal, and changes to goal state invalidate them. `finish` runs fresh
checks and requires completed acceptance checks and a review phase. Direct
`goal complete` also checks the recorded Git fingerprint. See the harness
principles for fingerprint limitations.

## Local quality and documentation checks

Run the local quality gate before committing:

```bash
npm run check
```

It validates the package contract, Markdown links and source metadata, Node
syntax, and whitespace. It does not require hosted CI or external services.

When a task depends on changing framework or platform behavior, follow
`references/documentation-integration.md` and record reusable authoritative
sources in `docs/SOURCES.md`. The local checker validates the registry format;
it does not pretend that a static check can prove an online page is current.

Then invoke the installed skill explicitly as `$cherkani-stack` when you want
the unified workflow. Project `AGENTS.md` files remain the source of
project-specific rules.

## Optional VS Code notifications

The repository includes a local notifier extension under
`extensions/cherkani-stack-notifier`. It watches goal/session events and shows a
notification with the next action. Install it locally with the commands in its
README; it is intentionally optional and does not access credentials.

## Use as a repository contract

Copy or adapt the root `AGENTS.md` into a project. Keep project-specific
commands, architecture, environment, and release boundaries in that project's
own rules file.

## Design principle

One goal, one lifecycle, explicit evidence, focused specialist skills, durable
handoffs, and a clear next action after every command.


## Visual work and tracking

Cherkani Stack includes `cherkani-visual-work` for substantial feature planning.
It connects role and logic review, privacy-safe baselines, design concepts,
acceptance checks and session handoffs. Profile setup installs the skill.
See `skills/cherkani-visual-work/SKILL.md` for the workflow.
