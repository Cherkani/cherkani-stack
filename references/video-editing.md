# Video editing with Codex

See [Managed video library](video-library.md) for persistent metadata,
reviewed archiving and reuse.

See [editing research and recipes](video-editing-research.md) for community
findings, transition ideas and source links.

Use this route for Reels, Stories, Shorts, travel vlogs and other footage edits.
Explain choices in plain language. The owner is learning and may describe a look
instead of naming an effect. Suggest a small first version and explain one or
two decisions that will help them learn.

## Study an existing video

For `$cstack video study <local-file>`, read
[the editing handbook](video-editing-handbook.md). Use the installed
`analyze-video-editing` skill for evidence and `video-craft` for interpretation.
Use `remotion-markup` for custom animation, `qingyun-cine-skill` for cinematic
planning or `ripple` for measured style profiles when relevant. These are
specialists under CStack. Check their current instructions and availability.

1. Run `cherkani-stack video study "/path/to/reference.mp4" --profile`.
   Omit `--profile` to skip the additional Ripple measurements. Use
   `--start 0 --end 60` to bound a long video. Only use accessible local
   references. For social links, ask for an authorized local copy if needed.
2. The command saves evidence and a draft study.md in the local knowledge
   directory. Inspect the contact sheet, frames and event strips. Examine
   neighboring frames around cuts to distinguish dissolves, masks and camera
   movement. Listen when audio tools support it. Mark unverified audio.
3. Complete study.md with timestamps, observed techniques, story purpose,
   confidence and how to apply each to original footage. Distinguish measured
   facts from interpretation. Record reusable lessons and ask before making
   the reference a standing style preference.
4. Use `cherkani-stack video knowledge` to locate the local handbook and
   study index. Consult relevant prior studies when planning a new edit.
   Keep personal notes and media out of the stack repository. The index
   initially marks studies as needing visual review. Update the study status
   and matching index entry after reviewing evidence.
5. Offer a storyboard for the user's own footage, with practical steps for
   transitions, captions, color and sound. Honor user selection and preserve
   originals. Borrow general techniques, respect rights and avoid copying
   protected music or distinctive creative material.

The default knowledge directory is `~/Documents/video-library/knowledge`.
Set `CSTACK_VIDEO_LIBRARY` for the library root, or `CSTACK_VIDEO_KNOWLEDGE` / `--knowledge <directory>` to override the study location.
The command measures media and creates review artifacts. It does not
automatically understand every transition or listen semantically. Optional
cloud audio analysis needs separate credentials and authorization. Do not
upload private footage without permission.

## Learn from the owner's finished edits

The optional `reverse-engineer` skill provides a second measurement workflow.
For a local reference, use the installed analyzer Python and skill script
with `--file`, `--slug` and a new `--out` directory. Review its sheets and
report before interpreting style. Keep source media private and avoid the
skill's URL-download or automatic update paths. The standard CStack study
command remains the default.

Use `pacing`, `production-motion`, `j-l-cuts`, `music-bed`,
`sound-designer`, `audio-ducking`, `vlog-editor`, `colourist`,
`caption-styling` and `motion-graphics` as focused craft references when
relevant. Some Vidmoat instructions name proprietary editor actions. Translate
the technique to the available Kdenlive, Remotion or FFmpeg tools and verify
the result. Those actions require the corresponding service and are not
installed by CStack.

The pinned sources retain their license files. Open Edits is MIT. Vidmoat
code is Apache-2.0 and its skill text is CC BY 4.0. Preserve attribution and
license notices when redistributing adapted material.

Study each supplied local finished video with the command above. Compare
observed pacing, transitions, sound and music characteristics across examples.
Confirm which recurring traits the owner wants before recording standing
preferences in private project notes or VIDEO.md. Use licensed audio for new
edits. See [reference learning recipes](video-editing-research.md#learn-from-your-own-finished-videos).

## Clip selection and creative inspiration

For `$cstack video analyze <folder>`, offer the local selection board. It is
optional for a single clip. Ask for the folder path if missing. No footage is
uploaded by the catalog tool. The user controls selections and the story.

1. Create a fresh board with
   `cherkani-stack video catalog "/path/to/footage"` to create a board under the library, or pass `--output` to choose a path.
   The command uses ffprobe and ffmpeg. It writes thumbnails, catalog.json and
   index.html. It never changes source files. Review errors for unsupported files.
2. Inspect the generated thumbnails with available image tools. For each video,
   inspect additional frames and audio as needed. Three sampled frames cannot
   establish the full contents. Write factual descriptions and suggested uses
   into catalog.json fields `description` and `suggestion`. Mark uncertainty.
   Do not infer location, identity or events from appearance alone.
3. Suggest three distinct stories in the catalog's `concepts` array, each with
   `title` and `description`. Use a hook, sequence, ending and the actual
   clip IDs. Suggest suitable transitions, caption treatment and audio mood.
   Offer cinematic travel, energetic Reel and personal vlog as starting ideas.
4. Run `cherkani-stack video catalog --output "/path/to/new-board" --render-only`
   after updating the catalog. Open index.html locally when supported and share
   its path. The board lets the user preview clips, include or skip them, add
   timestamp notes, choose a story and format, and export choices as JSON.
   Explain that the downloaded JSON must be provided back to Codex.
5. Read the exported choices and match paths against the catalog. Honor skips,
   include selections and timestamp notes. Ask about unresolved choices when
   consequential. Present a short storyboard and wait for the user's selection
   before editing when they requested a choice. Preserve prior exports.
6. If the user wants current inspiration, research public Instagram/creator
   examples or Meta Edits and TikTok Creative Center through available web
   tools. Cite links and dates, separate observed trends from suggestions,
   and adapt techniques to the user's footage. Ask for links or screenshots
   when posts are inaccessible. Never upload private footage for research or
   scrape logged-in accounts. Trends do not guarantee reach.

The board works offline. It does not run vision analysis or collect live trends
itself. Codex supplies descriptions and research when tools permit. A file
browser may not play every codec. Use the generated thumbnails or a local player.

## Start

1. Identify source clips, audience, platform, desired length and style. If not
   specified, propose 9:16 for social or 16:9 for a horizontal vlog. Ask only
   for information that materially changes the edit. Use supplied music or
   silence. Check rights before adding external media.
2. Inspect local files with ffprobe and sample frames. Review the actual
   footage and audio where supported. Note orientation, duration, speech,
   quality and strong moments. Keep originals untouched.
3. Make a rough cut with a clear opening, useful sequence and ending. Keep
   speech intelligible. If the selection is subjective, share a short preview
   with timestamps so the owner can react.
4. Add purposeful motion, captions, color and audio. Export a preview and
   inspect frames from the opening, cuts, transitions and ending. Listen to
   audio when possible. Fix visible defects and note anything unverified.
5. Save the editable project or scene files, source references, cut list and
   export separately. Record the version and explain the next action. Publish
   only when explicitly requested and authorized.

## Choose tools

- Orkas VideoStudio (ovs) is the Codex-first starting point for footage
  selection, trimming, reframing, captions, audio and scene-based graphics.
  Load the installed video-studio skill and relevant stage skills when useful.
  Run `ovs doctor` if setup is uncertain. Check the current CLI help for
  supported operations. Use its page/scene rendering for custom motion.
- Kdenlive is the visual timeline for manual adjustments and native effects.
  The registered kdenlive MCP uses a companion project. Its direct .kdenlive
  export has limitations for native transitions. Verify transitions in the
  actual editor and export; use the documented OTIO route where appropriate.
- HarnessGG Kdenlive offers a local CLI bridge for project operations. Start
  the bridge and check its status before use. The Linux diagnostic now passes with a local
  fixture fix and explicit binary paths. Verify a short export for each project. HarnessGG Studio is an optional AppImage available through
  `harnessgg-studio`; its GUI was not verified during installation.
- Remotion is useful for custom animated titles, overlays and programmatic
  transitions. It needs a project with matching dependencies and a browser
  for rendering. Check its license for the intended use. FFmpeg handles
  media inspection, processing and export.
- Installed tools live in ~/Documents/Codex/video-tools. Commands ovs,
  remotion and harnessgg-kdenlive are on the user PATH. Codex MCP registrations
  are ovs and kdenlive. Restart Codex if a new integration is not visible.
  Check availability in the current session before choosing a tool.

## Editing choices

| Goal | Try | Example |
|---|---|---|
| Clear speech | J/L cut or clean cut | Let the next scene's audio start under the previous shot. |
| Emphasize a detail | Keyframed zoom | Ease from 100% to 110% over half a second, keep the subject in frame. |
| Energetic movement | Whip or directional blur | Use briefly between shots moving in the same direction. |
| Time or mood change | Cross dissolve | Try 0.3–0.6 seconds when the footage supports it. |
| Reveal | Mask or wipe | Reveal behind a moving object when the mask tracks cleanly. |
| Action | Speed ramp | Ramp around a movement; inspect for stutter and audio artifacts. |
| Silent viewing | Captions | Use readable contrast, short lines and clear safe areas. |
| Personal vlog | B-roll and ambience | Leave room for atmosphere and natural reactions. |

These are starting points. Hard cuts often work best. Use a small consistent
set of transitions, add subtle sound effects where useful and keep speech
above background audio. For vertical video, reframe each shot around the
subject and keep essential text clear of platform overlays. For horizontal
vlogs, preserve scene context and vary pacing. Never apply every effect just
because it is available.

## Beginner examples

- Reel · 20 seconds. Open with the best result, cut to two or three supporting
  shots, use one motivated zoom and readable captions, then end cleanly.
- Story · 10 seconds. Show one moment, add a short title in the safe area,
  keep the transition simple and leave enough time to read.
- Travel vlog · 3 minutes. Establish the location with a wide shot, alternate
  details and narration, use ambient sound between scenes and save dissolves
  for a change in time or place.

## Inspiration

- https://www.reddit.com/r/codex/comments/1r06baw — creator's iterative
  Remotion workflow, including text behind a person and frame previews.
- https://www.reddit.com/r/buildinpublic/comments/1y5ls8k — creator describes
  zooming into a demo UI and editing to music.
- https://www.reddit.com/r/codex/comments/1sgtlof — object tracking, masks
  and compositing with Codex.
- https://www.youtube.com/watch?v=tHzP9kJQJeg — Kdenlive masking and speed
  ramp tutorial. https://www.youtube.com/watch?v=e9H5MEGVJBI — Remotion
  transition examples.
- https://docs.kdenlive.org/en/compositing.html — Kdenlive compositing guide.

Use these as references for pacing and technique. Respect rights in footage,
music and graphics. Do not assume a demo's effect works with every shot.

## Prompts

`$cstack video make a 20-second Reel from ./footage. I am a beginner. Pick the
best shots, add gentle zooms and readable captions, and show a preview. Explain
your choices simply. Keep the original files.`

`$cstack video edit this vlog. Keep the natural dialogue, remove obvious
pauses, add B-roll where available and use gentle transitions between places.
Save the editable project and tell me how to revise a timestamp.`

`$cstack video review the latest export. Do not edit yet. Show me any
unreadable captions, awkward cuts or audio problems with timestamps and explain
what to fix first.`

For revisions, use a timestamp and a desired change, such as “At 00:08,
slow the zoom and keep my face visible.” Preserve previous exports.

## Review

Check the actual export for correct aspect and duration, readable captions,
framing, smooth motion, missing media, clean audio and a clear ending. Report
blockers with timestamps and a concrete fix. Optional polish can wait.
Show the preview and offer one next step in everyday language.

## Install on another Linux machine

Install Python 3.11+ with venv support, Git, Node.js 22+, npm, FFmpeg,
ffprobe and Kdenlive using your distribution's package manager. Ensure
`~/.local/bin` is on PATH. Then run

```bash
cherkani-stack video setup --register-codex
cherkani-stack video knowledge
ripple doctor
```

The setup command downloads pinned skill sources, installs the Orkas and
Remotion npm packages in `~/Documents/Codex/video-tools`, prepares the
analysis Python environment and links user skills and commands. It preserves
existing skill links and MCP registrations. Omit `--register-codex` to leave
Codex MCP configuration untouched. Restart Codex after registration. Review
existing installations when setup reports that it preserved them.

The setup needs network access for downloads. It does not install system
packages, cloud credentials, or paid services. Ripple's local transcription
and OCR are optional. Its doctor lists missing tools and models. Install
whisper.cpp and a compatible model for speech transcription, ImageMagick for
title-card fallback, and Tesseract for OCR if needed. The HarnessGG desktop
and Kdenlive bridge are optional separate integrations. Check their upstream
Linux instructions and verify a short render before using them. No private
footage is sent by the setup or local study commands.

To use a different tools directory, pass `--tools PATH` to setup. Set
`CSTACK_ANALYZER_PYTHON` if the analyzer environment lives elsewhere.

## Plan a long travel edit

For a two-minute film with 50 or more clips, make the plan before rendering.
Inspect each candidate clip, sampling additional moments and listening when
possible. Record its filename, usable source range, visible action, framing,
motion, sound, quality and uncertainty. Mark unused clips with a reason.
Respect included and excluded clips and timestamp notes. If all included clips
cannot fit comfortably, explain the tradeoff and ask which constraint to adjust.

Group shots into chapters such as arrival, exploration, experience and
farewell. Build a timecoded sequence with source in/out, timeline in/out,
story purpose, framing, transition to the next shot, sound and text. Explain
why each transition fits both adjacent shots. Prefer clean cuts where movement
or composition already connects them. Check total duration, overlaps,
available source handles and readable caption time. Vary shot lengths to
give important moments room. Flag unknowns instead of inventing locations.

Show the plan and a short representative preview when practical. Let the
owner approve the story and reference choices before a full render. Save the
plan alongside the editable project so a timestamp can be revised.

## Review a template together

Ask for a CapCut template link, screenshot or authorized local reference.
Inspect what is accessible. A screenshot can show styling, while motion
timing needs a playable video. If a link cannot be viewed, request a local
copy the user is allowed to share. Never assume a link exposes template
parameters or that native CapCut effects import into Kdenlive.

For each interesting moment, show the timestamp or short preview, what is
visible, how it might be built, where it could fit the user's footage, and
any limitations. Offer Use, Adjust or Skip for each technique. Record the
owner's decision and include only approved techniques in the plan. Recreate
general techniques with available Kdenlive effects or Remotion keyframes,
using the user's footage and authorized assets. Explain approximate matches
and preview them before applying broadly. Do not copy protected music or
third-party assets without rights.

The selection board includes a reference preview, local path, link, notes
and a review decision. A browser file picker cannot reveal the full path to
Codex. Enter the path separately if analysis is needed. The board exports
these fields with the clip choices. It does not analyze the reference itself.

Example prompt

> $cstack video plan my 120-second travel vlog from the selected clips.
> Inspect each clip and show a timecoded story with source ranges and
> transitions. Study my reference at 00:04 and preview a similar directional
> transition on my footage. Let me choose before the full render.

## Live editing preview

For editing requests, offer a single playable Remotion Studio composition
covering the whole planned video. After story approval, create a runnable
composition early, with the selected footage and the full sequence. Mark
unfinished sections as placeholders. Keep the composition and its timing
data in the editable project. Add effects incrementally and keep Studio
running so code changes refresh the preview.

Start it from the project directory:

```bash
cherkani-stack video live src/index.tsx --project /path/to/project
```

Use the actual entry file. The command starts Remotion Studio and normally
opens the system browser. If using the integrated browser, add `--no-open`,
open the exact local URL printed by Studio and verify it loads. Keep the
process running in a separate terminal session while editing. Check the
composition plays, seeks and includes the entire intended duration. Test a
small change and confirm the preview refreshes. Report any failed checks.
Studio may listen on network interfaces. Use a trusted network and stop it
when finished. A compatible Remotion project and dependencies are required.

Invite timestamp feedback, for example “At 00:35 slow the transition.”
Update the composition, check the affected section and preserve earlier
versions. Studio playback can be slow on heavy footage. Use proxies or render
a short preview when necessary. Remotion code changes do not automatically
update a Kdenlive project. If delivering both, verify each separately.
Kdenlive's Project Monitor and timeline are the alternative for native
manual editing. Avoid simultaneous writes to the same project.
