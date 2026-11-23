# AGENTS.md

This file provides guidance to any coding agent working in this repository. It is the
agent-neutral source; `CLAUDE.md` only imports it. Agent-owned files live in `.agents/`
(see `.agents/README.md`); a tool-specific folder such as `.claude/` holds nothing but that
tool's wiring of what is written here.

**This file is the core; the detail lives in `docs/design/`.** Everything that used to be here
was moved there verbatim (see the index at the bottom). **Before touching a subsystem, read its
design doc**: nearly every rule in those docs was learned from a bug, and most of those bugs
failed silently.

## Project state

A Mafia/Traitors variant simulated with LLM players, played back as an isometric episode.
Milestone 1 is complete; milestone 2 is done up to point 42 plus 49 and 50; sections 3–20
of `PROJECT.md` are finished (an earlier section 20, ending titles, was built and then removed
at Konrad's request — do not rebuild it; section 20 is now Videos, a day filmed to an MP4 in
Chromium). The game plays end to end. Full narrative:
`docs/design/history.md`; open items and accepted limitations: `docs/design/still-to-build.md`.

`PROJECT.md` is the source of truth. **Its numbering has shifted before, it keeps growing
mid-iteration, and it has been restructured into sections** — re-read it rather than trusting
remembered numbers, and quote a point's text rather than its number. A point covered by a
documented iteration is marked `[ITERATION n]`, replaced by `[DONE]` when the work lands.
Iteration records live in `.agents/iterations/`.

## Commands

No build step, no package manager, no dependencies. Serve the directory (ES modules need a real
origin; `python` is the Windows Store stub here, use `py`):

```sh
py -m http.server 8777 --bind 127.0.0.1
```

- App: <http://127.0.0.1:8777/index.html>. **Not** PyCharm's built-in server — it refuses
  dotfiles, so `.env` 404s. The PyCharm run configuration **Serve TreacherousToads (8777)** is
  the right one.
- **8777 serves Konrad's working tree live** — a half-finished edit reaches his browser. Do
  anything structural in a `git worktree` on its own port (`TT_PORT`).
- Tests: `sh run-tests.sh` (all six pages, ~1 min), `sh run-tests.sh sim ui` (some),
  `TT_PORT=8791 sh run-tests.sh` (another checkout). The script refuses to run against a port
  serving a different tree. Pages: `tests/index.html`, `sim`, `ui`, `game`, `estimate`,
  `storage`. They never call OpenRouter.
- `tests/live-store.html` (`sh run-live-store.sh`) is **not** routine — run it only after
  touching `storage/state.js`, `storage/transfer.js` or the persistence half of `store.js`.
  Nor is `tests/live-video.html` (`sh run-live-video.sh`, minutes) — only after touching
  `src/video/` or the film half of `views/day.js`. WebCodecs never answers under virtual time.
- No Node. To inspect anything else, render headlessly with Chrome (`--dump-dom`, or
  `--screenshot --window-size=1536,760`). Grep stderr for `INFO:CONSOLE` for JS errors.
- **Before pushing to `master`, or when asked, run the Slop Gate**: follow
  `.agents/gates/slop-gate/README.md` (`.agents/gates/slop-gate/slop-gate.py`, exit 0/10/20 for
  Low/Medium/High, 2 for an invalid `agnec.yaml`). **`agnec.yaml` changes in the same change
  that adds, removes or moves a component.**
- **The Issue Reaper** (`.agents/apps/issue-reaper/`) is a GitHub App that works on issues as
  an agent and opens a PR as itself; the repository variable `ISSUE_REAPER_ENVIRONMENT` says
  whether Konrad's machine (`reaper.py poll`) or GitHub CI runs it. The `issue-reaper` label
  is permanent and shared by every future reaper. `INSTALL.md` there installs it elsewhere, under an app the other repository's owner creates. `reaper.py check` spends nothing;
  `reaper.py --self-test` needs no network. A change to its trigger label changes the
  workflow's `if:` and `README.md` in the same edit.

Full detail — title states (`FAIL`/`CUT OFF`/`DID NOT RUN`/`DID NOT LOAD`), `TT_BUDGET` and
virtual time, stale-cache symptoms, Chrome profile hygiene, `clean-chrome.sh`, the two `/tmp`s:
`docs/design/testing.md`.

## Hard rules

Each of these is expanded, with its history, in the design doc named after it.

**Environment and safety**
- **Never run a non-dry-run generation to check something** — every call spends Konrad's
  money. `src/sim/fakeModel.js` answers every schema ("dry run"). *(testing.md)*
- **Nothing may be called `/tmp/tt-*`** except Chrome profiles and their `.err` files —
  `clean-chrome.sh` deletes by that prefix. Scratch copies go in the agent's session scratchpad (any directory outside the repo and `/tmp/tt-*`).
  Reuse one `--user-data-dir` and delete it. *(testing.md)*
- **Heredocs collapse `\\` to `\`** — use a file-editing tool for any file with a double backslash.
- **Run `sh clean-chrome.sh` whenever a session or a sub-agent ends**, however it ended. If
  your agent has hooks, wire it there (Claude Code's is in `.claude/settings.json`). *(testing.md)*
- `openRouterKey()` returning null means "ask the user to fill in `.env`", never a retry.

**Schedule and phases** *(domain.md)*
- `phasesForDay(n)` in `src/schedule.js` is the single source of truth; add phase behaviour
  there, not in a view. Select standard phases **by id, never by index**.
- A phase with no `HOST_TASKS` entry needs `host: false`, and a `HOST_TASKS` entry needs a
  phase. Molly is drawn where the *shot* says she was, not where the phase says.
- Breakfast and Molly's greeting are one phase with id `molly-greeting`, titled Breakfast.
- Budget scaling is `actionScale` on the phase, applied only through `phaseActions()`; phase
  flags (`floor: false`, `preferences: true`) are read by both engine and estimate — never
  test a phase id at one call site only.

**The log and the stage** *(simulation.md, overlays.md)*
- Every log entry stores its own `audience` at append time; never derive presence later.
- The stage's cast is the **union** of a shot's audiences, and the phase header sets it: take
  a player out of occupancy **before** the header when they are gone; mark the header when
  they are present but must not be seen yet.
- An episode beat carries **no `detail`** — anything deciding how a beat behaves looks the
  entry up in `state.entries`.
- Overlays (charts, cards, title, roster, preferences) are **derived lookups over the log,
  never stored**, and look backwards only — forward only as a bounded fallback for something
  already recorded.
- A role at a past beat comes from `roleAt`, never `season.players[n].role` (current state).
- Invisible rooms (`mollys-mind`, `editing-room`, `call-log`, `the-floor`, `the-thoughts`)
  have an empty audience; nothing in `entry.detail` may ever be fed into a prompt.
- Model ids never reach a prompt. Validate every model answer against the living cast.
- `alive` is recomputed every phase.

**Rendering** *(world.md, speech-bubbles.md, animation.md, player-view.md)*
- A frog's look is a pure function of its seat — never of role or anything later. Scene
  state (shut eyes) goes on the scene, not in a catalogue.
- Walls only along `x = 0` / `y = 0`; a screen row is constant `x + y`; move an occupant only
  with `moveOccupant`/`slotByDepth`, never by re-rendering.
- Everything that animates does so once per beat, keyed off `freshBeat` (or a key when it
  outlives a beat) — and check `getComputedStyle(...).animationName`, not the class.
- State that says where the playhead is may only be written where the playhead moves.
- Layout sizes are px or vw, never `rem`. Changing `.iso-bubble-text` or the tab font means
  re-measuring `CHAR_W` / `HEADER_CHAR_W` and friends in the same edit. `BUBBLE_HEADROOM` has
  no slack left — any increase is a decision for Konrad.
- The owner's viewport is ~1536 × 718 CSS px; check layout there, not at 1920 × 1080.

**Prompts** *(simulation.md, game-rules.md)*
- `fill()` throws on a missing placeholder — keep it that way.
- Say what a removal **is**, never what it is not; no violent word and no detective-genre word
  in any prompt (the tests check two whole days).
- Do not add a word budget to a private thought; lengthen the argument in the prompt instead.
- Authored text (rules, silence notes, halfway line) stays authored where a generated line
  would carry a secret or cost a call.

**Persistence** *(persistence.md, resume.md)*
- Read and write only through `store.js`. The synchronous getters stay synchronous;
  `ready()` is awaited at boot.
- Never replace a season or day object in memory (runs hold references) — merge in place.
- `index.json` is merged, never overwritten; `mergeIndex` is pure and `update()`'s callback
  synchronous.
- Every path that clears a day passes `confirmDiscardDay()`; destructive buttons look
  destructive at rest; removing a day goes only through `removeLastDay`.
- A checkpoint names its phase and leg by id; `log.nextId` is restored, never recomputed.

## Workflow

`PROJECT.md` is the source of truth, written and owned by Konrad. The coding agent implements the entire project.

Work proceeds **milestone by milestone**. For each unit of work:
1. Read the relevant milestone points in `PROJECT.md`.
2. Plan a detailed iteration covering one or more milestone points — group points by size so an iteration fits comfortably in context.
3. Implement that iteration.

Do not invent milestones or scope. If the spec is ambiguous, state the assumption and proceed; if two readings produce materially different systems, ask.

When an iteration lands, record what it learned in the relevant `docs/design/*.md` (and its
open items in `still-to-build.md`) — **not** in this file. This file holds the rules only.

## Domain vocabulary

- **Frogs** — faithful players. **Toads** — deceptive players, 2 or 3, chosen by Molly from the
  Frogs on the evening of day 1.
- **Molly, The Keeper of The Pond** — the host; her rulings are final.
- **The Castle** (main location), **The Pond** (Round Table), **The Chimney Room** (evening).
- **The Pond Shield** — optional competition prize; blocks one Toads Meeting removal; hidden state.
- A **season** holds **days**; one **episode** covers one day. The season carries what a day
  *decided*, the day carries what happened.
- A player is **an OpenRouter model in a numbered seat**; `player.name` is `null` until the
  player chooses one on day 1, so views fall back to `Player {seat}`. Two seats may share a model.

Phases, the day-1 specials, the overnight envelope and cast-size rules: `docs/design/domain.md`.

## Architecture

Dependency-free vanilla ES modules — the spec asks for HTML+JS playable locally, and nothing so far has needed more.

Views are **functions returning a DOM node**, not components. `src/app.js` mounts one at a time and fires a `view:teardown` event on the outgoing node; any view holding a timer or interval must listen for it (see `views/day.js`, which would otherwise keep playing after navigation).

| File | Responsibility |
|---|---|
| `src/app.js` | Route table, mount/teardown, breadcrumbs |
| `src/router.js` | Hash routing, `:param` capture |
| `src/store.js` | Season CRUD + validation, `localStorage` persistence, the inverse of a day |
| `src/openrouter.js` | Model catalogue: fetch, 24h cache, offline fallback |
| `src/llm.js` | OpenRouter chat completions — every LLM call goes here |
| `src/env.js` | Reads `.env` at runtime; `openRouterKey()` returns null for a placeholder |
| `src/schedule.js` | The day's phases, each naming a location (see above) |
| `src/emotions.js` | The twelve emotions, and the one place a model's answer is validated |
| `src/sim/intent.js` | Who acts next: urgency, one voice per room, the tie that interrupts |
| `src/storage/files.js` | The folder on disk: FSA store, remembered handle, `memoryStore` |
| `src/storage/state.js` | The store always written: IndexedDB, and the one-time import off `localStorage` |
| `src/storage/vault.js` | The on-disk layout, reading a whole vault back, and the merge two tabs share |
| `src/storage/transfer.js` | A season in a file: the download, and reading one back |
| `src/world/palette.js` | The fixed per-seat player colours, and the same colour at an alpha |
| `src/world/chart.js` | The two vote charts: derived from the log, drawn over the stage |
| `src/world/ceremony.js` | The registry of stage animations: one contract, one ticker |
| `src/world/thoughts.js` | The inner-thought cards: which beat gets one, and the card itself |
| `src/world/title.js` | The phase title card, and the quieter one that says which boat this is |
| `src/world/roster.js` | Who is on screen and which model is playing them — read off the stage's labels |
| `src/world/preferences.js` | Who wants to be a Toad, and who was chosen: the lookup the roster's rows read |
| `src/world/choosing.js` | Day 1's choosing on camera: the shut-eye window, Molly's circuit, the face as she passes, the touch |
| `src/world/robes.js` | The Toads' robed arrival: the file-in, the hold, the unhooding |
| `src/world/sealing.js` | The envelope written, sealed, left, and collected |
| `src/world/staircase.js` | The ending screen: the endless stair, and the card over it |
| `src/world/finale.js` | The season's last ending: the envelope opened, the name, the leaver walking out, the closing card |
| `src/world/field.js` | The competition's props naming themselves, one label at a time |
| `src/world/locations.js` | Rooms as structures: walls, objects, where occupants stand — and, for the hall alone, a room built to the size of the cast |
| `src/world/items.js` | The twelve portable item kinds, and where equipment is laid out |
| `src/world/iso.js` | Isometric projection and the wireframe primitives |
| `src/world/stage.js` | `buildScene` (data) + `renderScene` (SVG) |
| `src/video/record.js` | A day filmed to an MP4: the film view, the frame loop, `VideoEncoder` |
| `src/video/raster.js` | A stage frame drawn to a canvas through an SVG image; animations and scroll baked |
| `src/video/timeline.js`, `mp4.js`, `jobs.js` | Where the playhead is at time t; the MP4 muxer; the one video job |
| `src/video/audio.js` | The video's soundtrack: the music folder's listing, the mix, `AudioEncoder` (AAC) |
| `src/video/nowplaying.js` | The track's name in the video's corner: its fade, and drawing it over the frame |
| `src/views/*.js` | One file per route |
| `src/components/modelPicker.js` | Searchable model combobox |
| `src/components/markdown.js` | The Markdown subset the prompts use, rendered to DOM |
| `src/components/detail.js` | A log entry's payload as one box per property |
| `src/components/popup.js` | The title-bar popups: a master-detail modal shell |
| `src/defaults.js` | The model line-up a new season starts with |

## Design docs index

Read the matching doc before changing the code it covers.

| Touching… | Read |
|---|---|
| Serving, tests, headless Chrome, `fakeModel` knobs, spending money | `docs/design/testing.md` |
| `schedule.js`, phases, Molly's attendance, overnight, cast size | `docs/design/domain.md` |
| `views/day.js` layout, control bar, log/detail/timeline scroll, popups, Spacebar, discard gates | `docs/design/player-view.md` |
| `speechBubble()`, karaoke, tabs, addressee chip, act bubbles, emotion labels | `docs/design/speech-bubbles.md` |
| `chart.js`, `title.js`, `roster.js`, `preferences.js`, team dots | `docs/design/overlays.md` |
| `thoughts.js`, cards as playhead positions | `docs/design/thought-cards.md` |
| `iso.js`, `locations.js`, `appearance.js`, boats, the hall | `docs/design/world.md` |
| Emotions, animation freshness keys, `ceremony.js`, stair, robes, hood | `docs/design/animation.md` |
| `llm.js`, retries, schema salvage, error card | `docs/design/llm.md` |
| `store.js`, `storage/*`, two tabs, export/import, day removal, rename | `docs/design/persistence.md` |
| Configuration screen defaults, presets, estimates | `docs/design/config-screen.md` |
| `engine.js` basics, night framing, notebook, editor, beat `detail` | `docs/design/simulation.md` |
| `intent.js`, silence, legs, `closeFloor` | `docs/design/floor-loop.md` |
| `estimateCalls`, measured call counts | `docs/design/cost.md` |
| Checkpoints, resume, rewind | `docs/design/resume.md` |
| Competition plan, early exit, halfway, field labels, equipment | `docs/design/competition.md` |
| `rules.js`, `ceremonies.js`: Interviews, welcome rules, choosing, Round Table, Toads Meeting | `docs/design/game-rules.md` |
| `src/video/*`, `dayView({film: true})`, the Make video button | `docs/design/video.md` |
| Open items and accepted limitations | `docs/design/still-to-build.md` |
| How the project got here | `docs/design/history.md` |
| `agnec.yaml`, `.agents/gates/` | `docs/agnec/README.md`, `.agents/gates/slop-gate/README.md` |
| `.agents/apps/`, `.github/workflows/`, the GitHub App | `.agents/apps/issue-reaper/README.md` |
