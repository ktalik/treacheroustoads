# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project state

**Milestones 1 and 2 are both complete as written** — 23 points and 24 points, all
`[DONE]`. `PROJECT.md` is the source of truth, **its numbering has shifted before** (points
have been inserted mid-list) and **it keeps growing** — points have been added
mid-iteration three times now — so re-read it rather than trusting remembered numbers or
assuming there is nothing left.

The game plays end to end: Molly picks Toads on day 1, the Round Table votes from day 2,
the Toads take someone each night, competitions put real equipment on the field, and a
season ends when one side wins.

A new day carries `status: 'pending'` and no scenes until it is generated. A day that
stopped part-way carries a `checkpoint` and can be carried on rather than re-run.

Not a git repo. Do not assume `git` history exists.

## Commands

No build step, no package manager, no dependencies. ES modules need a real origin, so `file://` will not work — serve the directory:

```sh
py -m http.server 8777 --bind 127.0.0.1     # `python` is the Windows Store stub here; use `py`
```

There is a PyCharm run configuration for exactly this — **Serve TreacherousToads (8777)**
in `.idea/runConfigurations/` — so the server can be started from the toolbar. It runs
`http.server` as a module against the project's interpreter, with the project root as the
working directory.

**Do not serve this from PyCharm's built-in server.** It refuses to serve dotfiles, so
`.env` returns 404 and generation fails with "No OpenRouter API key" even when the key is
there. `py -m http.server` serves it. The generate dialog now names the URL it tried and
the status it got, and offers a paste-in key as a fallback.

- App: <http://127.0.0.1:8777/index.html>
- Tests: six pages, all self-checking — `tests/index.html` (store, schedule, world, items,
  prompts, env), `tests/sim.html` (the simulation loop), `tests/ui.html` (the day player end
  to end), `tests/game.html` (two full days of game rules), `tests/estimate.html` (the call
  count), `tests/storage.html` (files on disk, checkpoints, stop-and-resume).
  See `tests/README.md`. **They never call OpenRouter** — they inject `fakeModel`, so running
  them is free. Green means pass; the `<title>` becomes `PASS` or `FAIL (n)`.

There is no Node in this environment. `sh run-tests.sh` dumps every page headlessly and
prints one line each, listing the failing checks and any console errors:

```sh
sh run-tests.sh          # all six
sh run-tests.sh sim ui   # just those
```

To look at anything else without a browser window, render it headlessly and read the DOM:

```sh
CHROME="/c/Program Files (x86)/Google/Chrome/Application/chrome.exe"
"$CHROME" --headless=new --disable-gpu --user-data-dir=/tmp/tt-profile \
  --enable-logging=stderr --log-level=0 --virtual-time-budget=15000 \
  --dump-dom "http://127.0.0.1:8777/index.html"
```

`--screenshot=<path> --window-size=1536,760` is the way to *look* at the stage; several
layout rules below were only visible in a screenshot.

**Reuse one `--user-data-dir` and delete it.** A profile is 50–150MB; a long session filled
the disk with about 130 of them and writes started failing with ENOSPC. If a run needs a
cold profile (see the caching note below), delete it afterwards rather than leaving it
behind. `run-tests.sh` now deletes its own — it was the main offender, six per run.

Uncaught JS errors show up on stderr as `INFO:CONSOLE` lines — grep for those; a silently empty `#app` almost always means a module failed to parse.

**Chrome caches the test page across runs in the same `--user-data-dir`.** If the check count does not move after you add a check, you are reading a stale render: use a fresh profile directory or append `?v=$RANDOM`.

To run a single check, comment out the others in `tests/index.html`; the checks are plain sequential statements, not a framework.

### Writing files from Bash

Heredocs in this environment collapse `\\` to `\`, which silently corrupts regex literals and escaped strings in JS. Use the Write/Edit tools for any file containing a double backslash. Single `\uXXXX` escapes survive intact.

## Workflow

`PROJECT.md` is the source of truth, written and owned by Konrad. Claude implements the entire project.

Work proceeds **milestone by milestone**. For each unit of work:
1. Read the relevant milestone points in `PROJECT.md`.
2. Plan a detailed iteration covering one or more milestone points — group points by size so an iteration fits comfortably in context.
3. Implement that iteration.

Do not invent milestones or scope. If the spec is ambiguous, state the assumption and proceed; if two readings produce materially different systems, ask.

## Domain model

The game (a Mafia/Traitors variant) is what the code simulates, so the domain vocabulary is load-bearing throughout:

- **Frogs** — faithful players. Win by staying faithful and never appearing deceptive.
- **Toads** — deceptive players. Chosen by the host from the Frogs on the evening of day 1 (2 or 3 of them). Win by surviving while passing as Frogs.
- **Molly, The Keeper of The Pond** — the host. Molly's rulings are final (notably, she corrects a departing player who misstates their role).
- **The Castle** — main location. **The Pond** — site of the Round Table. **The Chimney Room** — evening gathering.
- **The Pond Shield** — optional item won in a competition; blocks one Toads Meeting removal. Its holder may keep it secret, so it is hidden state.

### The day as the core structure

A **season** contains **days**; one **episode** covers one full day. The day schedule in `PROJECT.md` is a fixed sequence of phases (Breakfast → Molly greeting → Morning chats → Competition → Afternoon → Round Table → Evening → Toads Meeting), and it is the backbone of both the simulation and the playback timeline. It lives in `src/schedule.js` as data — `phasesForDay(n)` is the single source of truth, used by both the player and (eventually) generation. Add phase behaviour there, not inline in a view.

**Molly does not attend every phase.** `host: false` on a phase keeps her off the stage and
out of the room's audience. She hosts the greeting, the competition and the Round Table;
the arrival by boats, the morning chats, the evening and the Toads Meeting happen without
her — she waits at the castle, greets the players, and then leaves them alone until the
competition. Miss the flag and she is silently placed in `rooms[0]`, which put her in boat
one: listed as a passenger in every prompt and standing on the stage (2.6).

Two phases carry the game's state transitions:
- **Round Table (4:00pm)** — open nomination (players self-select speaking order, silence is allowed, Molly may cut off off-topic discussion or call time at 5:00pm), then a secret written vote revealed in order. Plurality leaves; role revealed at the exit door.
- **Toads Meeting (7:00pm)** — Toads-only; their sealed decision is revealed at the *next* morning's breakfast, not immediately.

Day 1 is special: arrival by boats of five (chat opportunity), no breakfast, Molly's introduction, and Toads selected that evening.

### Players are configured as models, not characters

A player is **an OpenRouter model in a numbered seat** — that is all season configuration collects. Players **choose their own names during the first day**, so `player.name` is `null` until the game sets it, and every view must fall back to `Player {seat}`. Do not reintroduce a name field in configuration or seed placeholder names. Two seats may share the same model; that is a legitimate matchup, not a validation error.

## Architecture

Dependency-free vanilla ES modules — the spec asks for HTML+JS playable locally, and nothing so far has needed more.

Views are **functions returning a DOM node**, not components. `src/app.js` mounts one at a time and fires a `view:teardown` event on the outgoing node; any view holding a timer or interval must listen for it (see `views/day.js`, which would otherwise keep playing after navigation).

| File | Responsibility |
|---|---|
| `src/app.js` | Route table, mount/teardown, breadcrumbs |
| `src/router.js` | Hash routing, `:param` capture |
| `src/store.js` | Season CRUD + validation, `localStorage` persistence |
| `src/openrouter.js` | Model catalogue: fetch, 24h cache, offline fallback |
| `src/llm.js` | OpenRouter chat completions — every LLM call goes here |
| `src/env.js` | Reads `.env` at runtime; `openRouterKey()` returns null for a placeholder |
| `src/schedule.js` | The day's phases, each naming a location (see above) |
| `src/emotions.js` | The twelve emotions, and the one place a model's answer is validated |
| `src/sim/intent.js` | Who acts next: urgency, one voice per room, the tie that interrupts |
| `src/storage/files.js` | The folder on disk: FSA store, remembered handle, `memoryStore` |
| `src/storage/vault.js` | The on-disk layout, and reading a whole vault back |
| `src/world/palette.js` | The fixed per-seat player colours |
| `src/world/locations.js` | Rooms as structures: walls, objects, and where occupants stand |
| `src/world/items.js` | The twelve portable item kinds, and where equipment is laid out |
| `src/world/iso.js` | Isometric projection and the wireframe primitives |
| `src/world/stage.js` | `buildScene` (data) + `renderScene` (SVG) |
| `src/views/*.js` | One file per route |
| `src/components/modelPicker.js` | Searchable model combobox |
| `src/components/markdown.js` | The Markdown subset the prompts use, rendered to DOM |
| `src/components/detail.js` | A log entry's payload as one box per property |
| `src/components/popup.js` | The title-bar popups: a master-detail modal shell |
| `src/defaults.js` | The model line-up a new season starts with |

### Fitting the window

**The owner's real viewport is about 1536 x 718 CSS px** — a 1920x1080 screen at 1.25 device
pixel ratio, minus Chrome's chrome. Headless screenshots at 1920x1080 are misleading; check
against ~718px of height, or drive the real browser.

The day player is a **fixed-height app, not a scrolling document**: `body` is a flex column,
`body:has(.player-page)` sets `height: 100dvh; overflow: hidden`, and the layout hands the
remaining space to the scene. Three things this depends on:

- `.player-layout` must be `align-items: stretch` on this page — the base rule uses `start`,
  which lets the stage column size to its content and overflow the row.
- Every ancestor of the scene needs `min-height: 0`, or a grid `1fr` row refuses to shrink.
- The caption is absolutely positioned over the scene's empty bottom-left corner, and the
  log list scrolls inside its own panel.

Dialogs cap at `calc(100dvh - 2rem)` with sticky actions, so the buttons stay reachable.

**The control bar is a fixed 66px and nothing on it wraps** (2.22). It used to
`flex-wrap: wrap`, so the moment the call info grew — "2 calls — 7s" is wider than
"generating…" — it took a second row, shoved the stage down, and sprang back a second
later. Every child is `flex-shrink: 0` except `.transport-position`, which is the one
thing allowed to give ground: it takes the leftover width and then `fitTransportText`
scales its own type to fit, and below `MIN_TRANSPORT_TEXT_PX` of room it hides rather than
showing a few pixels of a model name. `fitFontSize` is pure and exported so the arithmetic
is testable without a layout. **`min-width: 0` is the other half** — a grid item's default
`min-width: auto` is its min-content width, which with nothing shrinkable became the sum
of the buttons and pushed the whole page wider than the window.

**Layout sizes must not be in `rem`.** With the type scale at 156%, `18rem` is 450px — the
log column swallowed the stage. Widths and max-heights are in px or vw; only text is in rem.

**The log column is draggable.** `.layout-divider` sits between the two grid columns and
writes `--log-w` on `.player-layout`; the width lives in view state and is re-applied on
every render, because the whole layout is rebuilt on each beat. The pointermove/pointerup
listeners go on `document`, not the handle — the handle the drag started on is gone by the
next beat. The width persists through `getPref`/`setPref` in `store.js` (key
`treacheroustoads.prefs.v1`), which is kept apart from season data.

### Layout and type scale

The shell spans the **full viewport width** (`.app` has no max-width) — season cards flow
into an auto-fill grid, and the player's log column is `clamp(18rem, 24vw, 30rem)` so it
grows with the window without swallowing the stage.

`html { font-size: 156% }` is the single type-scale knob: everything in the UI is sized in
`rem`, so changing that one value rescales the whole interface. **In-scene SVG text is the
exception** — `.iso-label`, `.iso-room-label` and `.iso-bubble-text` are in SVG user units
and are scaled by hand. If you change `.iso-bubble-text`, update the geometry constants in
`speechBubble()` (`lineHeight`, `padX`, `padY`, the per-character width) in the same edit,
or the text will overflow its box.

### Speech bubbles read themselves out (2.8)

`wrap()` **never truncates**. It used to cut at two lines and add an ellipsis, so a long
speech was simply lost. Instead the bubble is a **two-line window over the whole line**
(`BUBBLE_MAX_LINES`), and the words light one at a time like karaoke:

- **The window is fixed, the text scrolls.** Height stays `visible * lineHeight`, so
  `BUBBLE_HEADROOM` — and therefore the stage's zoom — never has to grow. The current line
  is held at the *bottom* of the window, so the line before it stays readable.
- **It scrolls by whole lines, and only when the highlight leaves the window.** The spec
  says "not continuously": there is no CSS transition on the words either, because a fade
  smears two words together.
- **The bubble owns its own repaint.** `speechBubble()` returns a node with an
  `update(word)` method that redraws *only* the text group. Going through `render()`
  instead would rebuild the whole stage five times a second — and restart the emotion pop
  with it, which is why the badge is deliberately outside what `update` touches.
- **Width comes from the longest line of the whole speech**, not the visible ones, so the
  box does not jitter as it scrolls.
- **`state.word` lives in the view**, so a re-render caused by a generation event redraws
  the bubble where the highlight had got to instead of snapping back to word one. Every
  place that changes the beat resets it.
- **A word is held for as long as it is long.** `WORD_BASE_MS + chars * WORD_CHAR_MS`,
  tuned so a five-letter word lands on the ~520ms 1× pace. A flat rate gave "a" and
  "cartographer" the same moment, which stutters on the short ones and skims the long ones.
  A word that ends a sentence is timed as if it had `SENTENCE_PAUSE_CHARS` more, which is
  what makes the line breathe at every full stop.
- **The karaoke is a chain of timeouts, not an interval**, because every word now waits a
  different length. `state.word` indexes the durations, so restarting mid-line — which the
  speed slider does — picks up from wherever the highlight is.
- **A beat lasts exactly as long as its words take**, plus a tail: `beatDuration` sums the
  same per-word durations, with a `MIN_BEAT_MS` floor and **no upper cap** — the old 5.2s
  ceiling was the other half of why long lines were unreadable. `speechWords()` is the one
  place the player and the bubble agree on how the line splits; re-splitting in the view
  would drift from the wrap.
- **The current word is white and bold, never tinted** (2.17). It briefly took the
  speaker's colour, which is darker than the text around it — so the "highlight" read as
  the word being dimmed. `wordMs()` combines `WORD_MS` (520, the 1× pace) with the speed
  the user picked; it is the only place the two meet.

### Playback settings (2.17)

A second popup on the `POPUPS` registry, and the first one that is not master-detail:
`openPopup({renderBody})` skips the split and gives one pane. Karaoke speed is a
**logarithmic** slider (2.20): its value is the exponent and the speed is `2 ** t`, so 4×
slower and 4× faster sit the same distance from a middle that is exactly 1×. A linear
0.25→4 track would put 1× a fifth of the way along. `sliderToSpeed`, `speedToSlider` and
`describeSpeed` are pure and exported, so the mapping is checked as arithmetic rather than
by dragging a thumb; `describeSpeed` prints `1.41× faster` rather than rounding to whole
multiples, which on a continuous slider would say the speed had not changed. It persists
through `getPref`/`setPref`
(`karaokeSpeed`), alongside the log width, kept out of season data because it is how this
person likes to watch rather than part of the game. Changing it restarts the karaoke
ticker so it takes effect on the line already playing.

### An emotion says its own name (2.18)

`emotionFace()` draws the name to the left of the circle, capitalised, in the same colour
as the face, with a **dark** stroke under the fill (`paint-order: stroke fill` — without
it the stroke swallows a 15px glyph). It was white first (2.18) and that was wrong (2.23):
every seat colour is light against this scene, so a white halo blurred into the letters
instead of separating them. The test asserts darkness by luminance, not one literal hex.
Two things the label forced:

- **`emotionLabelWidth()`** exists so `speechBubble()` can shift its badge right by the
  width of the name. The badge rides the bubble's bottom-left corner, and the label reaches
  further left still — unshifted it hung off the left edge of the scene.
- **The badge sits below the bubble now**, not half inside it. Once it moved in off the
  corner it started clipping the last line of speech.

### The isometric world

All simulation graphics are stroke-first SVG built from tile coordinates. `project(x, y, z)` is a 2:1 isometric projection; `depth(x, y)` gives the painter's-algorithm sort key (bigger = nearer the camera).

Five rules learned by looking at the output — break them and the stage stops reading:

- **A frog is about 2.5 tiles wide once projected.** Anchor spacing below that overlaps. Rows use `gapX >= 2.6`; rings need enough radius that the arc step clears it.
- **Depth sorts whole objects.** A frog whose `x + y` is below a big prop's gets painted over by it, so the cast has to stand *in front of* the long table, not level with it.
- **Rings leave a gap at the top** (`{ gapTop: true }`) because that is where Molly stands and where the tall props sit.
- **A screen-horizontal row is a row of constant depth**, not of constant `y`. Equal `y` projects to a diagonal, which is how the competition equipment ended up marching through the cast on its first attempt. `itemSpots()` holds `x + y` fixed and varies `x - y`; `tests/index.html` asserts both the level row and that nothing sorts in front of it.
- **Walls only ever run along `x = 0` and `y = 0`.** The camera looks down the +x+y diagonal, so a near-side wall stands in front of everybody. `backWalls()` in `locations.js` is the only way to make a room's walls.

Names are drawn in a single `.iso-labels` layer above every body — per-frog labels get hidden by whoever stands in front.

Every frog is generated from identical path data and differs only by stroke colour: the silhouette must never hint at who is a Toad. `tests/index.html` asserts this.

**A location is a vector structure** (`locations.js`): `walls` are polylines with a height, `objects` are furniture / plants / decoration / doors, and every one has a stable `id`, a `kind` and a `name`. The ids are load-bearing — a log entry carries `objectIds` naming what it was about, the beat carries them into the episode, and the stage adds `is-focus` to those nodes. `findObject(id)` resolves one from anywhere in the castle.

**Portable items** (`items.js`) are the other half: a closed catalogue of twelve kinds, each with a glyph in `iso.js`. Adding a kind without a glyph is a test failure, exactly like the emotions. An item's state — where it lies, who is carrying it — lives on the log, not on the location, because it is one day's worth of state and has to travel into the checkpoint.

### Emotions

`src/emotions.js` holds the twelve ids; `iso.js` draws a stroke face for each. Adding an id
without adding a face is a test failure, not a blank bubble. Three things to keep in mind:

- **An emotion is an action *and* a modifier.** `emote` is a beat where the face is the
  move; `emotion` is also a field on `talk`/`move`/`do_nothing`, and Molly's turn carries
  one too. Both end as `emotion` on the log entry, which `formatForPrompt` renders as
  `Hazel [suspicious]: "…"` — other players read faces, they are not just decoration.
- **The badge rides on the speech bubble, it never stacks above it.** Stacking needs about
  48px more than `BUBBLE_HEADROOM` reserves, and raising that zooms every scene out.
  Standalone the bubble sits at `sy - 78` with r=20, inside the headroom that already exists.
- **A CSS `transform` animation overrides an SVG `transform` attribute on the same
  element.** The pop is therefore two nested groups: outer positions, inner animates. Put
  them on one element and the bubble snaps to the origin.
- **The pop plays once per beat, which is not once per render** (2.21). The stage is
  rebuilt on every render and the wait ticker renders once a second while generating, so
  the face used to spring back into place every second — which read as a loop. The view
  keeps `poppedBeatKey` (`cursor:beat:entryId`) and passes `animate: false` when the render
  did not move the playhead; `popClass()` then adds `is-settled`, which turns the animation
  off but still draws the badge. It is a *same beat* rule, not a once-ever one: stepping
  away and back pops again. Same class of bug as the karaoke's `bubble.update(word)`,
  fixed the other way round.

### LLM access

`src/llm.js` is the only place that calls a model. It reads the key through `src/env.js`, which fetches `.env` from the served root — no build step, so the key is readable by anything that can reach the dev server. `.env` is gitignored; `.env.example` is the template. `openRouterKey()` returns `null` for a missing file or an unfilled placeholder — treat that as "ask the user to fill in `.env`", never as a retryable error.

**Generation calls models for real**, and every call spends the user's money — do not run one to "check it works" without asking. See **Spending money** below: `fakeModel` answers every schema, and the UI exposes it as "dry run".

**A real run fails in ways a dry run never does**, and each one used to look like
the day quietly stopping. The rule now is that a day must always fail *loudly*:

- **Every request carries a deadline** (`CALL_TIMEOUT_MS`, 180s). A non-streaming
  OpenRouter call holds the connection for as long as the provider takes, and a
  queued one simply never answers — without a deadline the whole day waits for
  ever with the UI still saying "generating…". The caller's abort signal and the
  deadline are kept distinct: an abort is the user pressing Stop, a timeout is a
  fault worth reporting.
- **OpenRouter answers 200 with an `error` object** when the upstream provider
  fails mid-request. Reading `choices` off that yields `""`, so `chat()` checks
  for it explicitly.
- **A JSON schema is a request, not a guarantee.** `strict` is honoured by the
  provider, not by OpenRouter, so a model can return well-formed JSON missing
  half the contract. `schemaViolations()` checks the parsed answer against the
  `required` list that is already in the schema — which is why the check lives
  in `llm.js` and covers every call site for free. A field typed
  `['string', 'null']` is allowed to be null; a plain `string` is not.
- **Never let an entry with a non-string `text` reach the log.** It renders
  once, then throws in `renderEntryRow` on *every* subsequent frame — and that
  crash is what actually froze the player, a long way from the model that caused
  it. The renderer is now defensive as well, so one bad line costs one bad line.
- **The view must not be able to stop generation.** `createSession` calls
  `onEvent` through a guard: a `render()` that throws used to escape the pump, so
  the caller's `await` rejected and the view never ran the line that clears its
  "generating…" flag. A broken presentation is a bug to fix, not a reason to lose
  the day.
- **A failing call writes its own explanation** — the `FAILED` row in the call
  log — and then throws, which skips the engine's next drain. The session flushes
  whatever the log holds but has not yet shown, or the day stops exactly one line
  short of its own reason.
- **Never truncate a provider's refusal** (2.7). The useful half of an OpenRouter
  error is the *end* of it — `metadata.raw` names the provider and says whether
  to retry or attach your own key — so a `slice(0, 400)` cut off the only
  actionable sentence. `OpenRouterError` now keeps `body` verbatim and
  `readErrorBody()` pulls out `message`, `code`, `provider` and `raw`; the card
  leads with the sentence, lists the fields, and puts the raw payload one click
  away. The card must also wrap and cap its height — on a fixed-height page a
  wall of JSON otherwise pushes the stage off screen.
- **`fill()` names the prompt in its error.** A missing placeholder stops the
  whole day, and "placeholder "floorNote" has no value" does not say which of
  nine files asked for it (2.9).

- **A bad answer is retried three times before the day stops** (2.11).
  `isRetryable()` says which failures are worth another go — bad JSON, an empty
  or short-of-contract answer, a timeout, a 429 or a 5xx, a network blip — and
  which are not: no key, the user pressing Stop, or a 4xx that will say the same
  thing three times. `withRetry()` backs off between tries and calls `onRetry`,
  so `agents.call()` can put each failure in the call log; three silent retries
  look exactly like one very slow call. The error that escapes carries
  `attempts`, and the error card offers **Try again**, which resumes from the
  last action checkpoint rather than remaking anything. `createAgents` takes
  `retryDelayMs` purely so the tests need not wait out the backoff.

**`session.inFlight` is a list, not a single call** (2.14). It used to hold one —
whichever started last — which was wrong the moment the floor loop began asking
a whole room at once: five parallel calls looked like one. Each entry carries
`{id, model, who, purpose, startedAt}`; the log panel draws them as dashed
`is-pending` rows that tick, and they vanish when the real row is written.
Nothing is logged until an answer arrives, so without those rows a round of six
is thirty seconds of blank screen. The wait ticker re-renders every second while
generating — unconditionally, so the rows also clear on the tick *after* the
last call returns. The transport names the count and times the oldest call,
which is the one holding the round up.

**Persistence** is two stores and they are not alternatives, both reached only through
`store.js`. `localStorage` under `treacheroustoads.state.v1` is always written, so the app
works the moment it loads and the tests need no picker. A **folder on disk** is opt-in
(point 10): `connectFolder()` asks for one, and from then on every season, day log and
episode is mirrored as JSON —

```
index.json                          every season, by id
seasons/<id>/season.json            the cast, the crew, the outcome (no day logs)
seasons/<id>/day-1.episode.json     scenes, status, and the checkpoint
seasons/<id>/day-1.log.json         entries, notes, occupancy, items
```

The handle lives in IndexedDB, so `reconnectFolder()` in `app.js` reopens it silently on
the next visit when Chrome still holds the grant; asking for it back needs a click, which
the seasons page offers. Writes are **queued per season and per day, never awaited** — a
day log carries every prompt of the day and generation must not stall behind the disk. On
reconnect the folder wins for seasons it has; a season only this browser knows is kept and
written out. `memoryStore()` in `files.js` is the same interface over a Map, which is what
lets `tests/storage.html` prove the whole save / reload / resume path headlessly.

`openrouter.js` caches the catalogue separately under `treacheroustoads.models.v1`.

**Default models** (`src/defaults.js`) pre-fill the configuration screen once the catalogue
loads. They are resolved by id against the live list — a retired model leaves its slot empty
and is named in the status line, never silently substituted — and only empty slots are
touched, so a user's pick is never overwritten. Avoid `:batch` ids there; they run through
the batch API and are useless for an interactive run.

**The OpenRouter catalogue** comes from the public `GET https://openrouter.ai/api/v1/models` (no API key needed — ~430 models). The hardcoded list in `openrouter.js` is an offline fallback only; it goes stale, so never treat it as the catalogue.

### Simulation

`src/sim/` runs a day. `runDay()` in `engine.js` is an **async generator**: the UI pulls
from it, which is what makes "step / phase / run to end" one code path and lets playback
start on the first cut scenes while generation continues.

- **Every log entry stores its own `audience`, captured when appended.** A player's
  personal log is the entries they were present for. People move, so presence cannot be
  recomputed later — never try to derive it from current occupancy.
- **Invisible rooms** (`mollys-mind`, `editing-room`, `call-log`, `the-floor`) are ordinary
  entries with an empty audience, filtered at the edges. Molly's planning, the editor's
  decisions, every LLM call and every round of the floor live there.
- **A phase is a floor loop, not a fixed number of turns** — see below.
- Prompts are Markdown in `prompts/`, filled with `{{placeholder}}`. `fill()` throws on a
  missing key — a silently empty prompt section is worse than a crash.

### Who acts next (2.5)

`src/sim/intent.js` is the conversational algorithm, and it is pure — no log, no model, no
engine, so the whole thing is testable from a list of numbers. Every round of a phase:

1. **Everyone present is metaprompted** — "do you act, and how badly?" — answered as
   `{act, urgency 0-100, intent: speak|act|none, because}`. Nobody hears an intent, so the
   whole round goes out in one `Promise.all`. This is ~70% of a day's calls.
2. **`chooseFloor()` decides who acts.** Non-speakers all act — three frogs can haul on the
   same rope. Speakers contend: **one voice per room**, the highest urgency. An *exact*
   tie means they all speak, in a random order, interrupting each other.
3. **The chosen act one at a time, highest urgency first**, so each hears the one before
   and the episode gets each line the moment it exists (2.3).

Four things this rests on:

- **`actionsPerPhase` is a total, not a per-player rate** (default 10, was 2 beats each).
  It is spent across every room in the phase, so two boats share one budget. A small value
  starves a multi-room phase — the tests use 8, not 1.
- **A round where nobody wants the floor ends the phase.** That is the anti-babbling
  mechanism, not an edge case: a quiet phase is meant to be quiet and to cost one round.
- **`canTalk: false` is enforced twice.** `actionSchema({canTalk})` drops `talk` from the
  enum, and `applyAction` refuses it anyway — a JSON schema is a request, not a guarantee,
  and a provider ignoring the enum would put two voices in one room.
- **A ceremony is not a round**, so the engine bumps `log.step` before dispatching one.
  Everybody speaks at the Round Table because Molly said so, and the floor is not
  answerable for those lines.

The floor's own record (`the-floor`) carries what everyone claimed and who got it. It is
the only thing that explains why a phase went the way it did, and no player may ever read
it. `fakeModel` cycles through `INTENT_URGENCIES` chosen so a round reliably contains a
clear winner, an exact tie, and somebody with nothing to say.

**Cost.** Metaprompting everybody every round is expensive: 6 players at 10 actions/phase
measured **313 calls for one day** (220 intent + 80 turn + the rest), against ~96 under the
old step loop. `estimateCalls` therefore returns a **range** — `min` assumes every round
fills the budget, `calls` assumes one action per round — and the generate dialog shows both
before anything is spent.

### The title-bar popups

`src/components/popup.js` is a master-detail modal — a list on the left, the selected
thing on the right — and it knows nothing about players. The spec says more popups are
coming (2.4), so `day.js` holds a `POPUPS` registry and a new one is an entry plus an
`open` function.

- **The selection lives inside the popup, not in view state.** The player behind it
  re-renders on every beat; a selection kept in `state` would be reset on every frame.
- **The popup reads the log once, when it opens.** The user is reading, not watching.
- **`renderEntryRow` is view-level, not a closure in the log panel**, because a personal
  log has to render identically — same clipping, colours and expandable payload. It takes
  `{activeIds, activeBeatId, jump}`; the popup passes none of them, because moving the
  stage under a dialog someone is reading is not what clicking a line there means.
- **Secret state rides `state.showInvisible`.** Role and the Pond Shield appear under the
  same switch as the log panel's hidden rooms, which is the same gate as Molly's notebook.
  That switch is **on by default** now (2.19), so the popup shows roles by default too —
  the right coupling, not an oversight: with hidden rooms on, `mollys-mind` is on screen
  and that is where Molly writes down whose shoulders she touched. The two move together.

### Resuming a stopped run

There are **two units of resume** (`src/sim/checkpoint.js`), and they are not alternatives.

**A phase** is where the editor gets its batch, where scenes are written, and where every
state change — roles, removals, the sealed envelope — has either happened completely or
not at all. That is what "carry on generating" comes back to.

**One action of the floor loop** is the finer grain, added for 2.2: "regenerate from this
line" would be a lie if it silently restarted the whole phase. The loop snapshots after
every action it completes, and `checkpointForEntry()` finds the last one at or before a
given entry id. Four things this rests on:

- **Checkpoints carry a `scope`.** `session.phase()` and the view's save-on-checkpoint both
  key off `scope !== 'action'` — writing the whole day log after every line would make
  generation crawl. Action checkpoints are collected in memory and written out with the
  next phase boundary, in `day.checkpoints`.
- **Ceremonies emit none.** A line inside a Round Table falls back to the last action
  before the ceremony, so the whole vote is replayed — the only correct thing to do with a
  tally that has already been counted. The dialog says so when the rewind lands earlier
  than the line the user picked.
- **A mid-phase resume must not replay the phase's opening.** `resumingMidPhase` in
  `runDay` skips the header, the overnight removal, Molly's plan, the equipment, the
  introductions and her host turn — all of which are already in the log — and leaves
  occupancy as the checkpoint restored it rather than putting everyone back at the door.
- **A rewind can land inside a shot.** With no editor a shot is a stream that keeps growing
  (2.3), so `restoreDay` trims each surviving scene's beats to entries below the
  checkpoint's `nextId`, and `uncutCut(phase, startIndex)` numbers new shots past the ones
  the phase already kept.
- **The selected line is kept, not remade** (2.12). `checkpointForEntry` takes the latest
  checkpoint with `nextId <= target + 1`, so generation carries on from the line *after*
  the one the user pointed at. When no snapshot sits exactly there — the line is mid-action
  — it lands on the boundary before and the dialog says so.
- **A resumed session must not re-announce the day it was handed.** `session.seen` is
  seeded from `log.entries`, the same way the engine seeds `emitted`. `flushUnseen()` — the
  safety net that gets a failed call's own explanation onto the screen — forwards every
  entry the view has not been handed, so with an empty `seen` a resume counted the *whole
  day so far* as unflushed: the first failure, or the user pressing Stop, appended a second
  copy of everything from the arrival by boats onwards underneath the phase just generated.
  It only ever showed in `state.entries` (the saved log stays clean), but that is what the
  log panel, the personal logs and the item reconstruction all read.

### Never lose a day by accident (2.16)

A day was wiped twice. Three things chained: `openRegenerateDialog` fell back to
`openGenerateDialog()` when no checkpoint covered the selected line, silently swapping
"regenerate from here" for "regenerate everything"; that dialog decided the day was empty
from `state.checkpoint` alone, which stays null until the **first phase completes** however
many lines exist; and its primary button then discarded without asking.

The rules now:

- **`dayHasContent()` is the truth about whether there is anything to lose** — entries and
  scenes, never the checkpoint. The status pill and the dialog headings both use it, so
  neither can call a day with lines in it "Not generated".
- **`confirmDiscardDay()` is the single gate** every path that clears a day passes: Start
  over, Whole day instead, and both buttons of the generate dialog when there is no resume
  point. It names the line count in the prompt.
- **No path silently redirects to a destructive one.** A line with no restart point opens
  `openNoRestartPointDialog()`, which says exactly that and offers carrying on where it can.
- **Destructive buttons look destructive at rest**, not only on hover — the button that
  wiped the day looked like every other one.

`tests/ui.html` builds the exact reported state (lines, no checkpoint), stubs `confirm` to
refuse, walks every route out of the day view that could clear it, and asserts the day is
untouched. Keep that test honest if you touch these dialogs.

### The log follows the playhead, and nothing else (2.13, 2.15)

The log list is rebuilt on every render and starts at the top, so its offset lives in
`state.logScroll` and is restored by default. It only *re-centres* when `followLog` is set,
which the three deliberate moves do — playback's `advance()`, `goToScene()`, `stepLine()`.
Before that it re-centred on every render, so expanding a call-log row threw the list back
to the current scene, and starting generation — which resets the cursor to the first line —
threw it to the top of the day.

So the engine yields `{type: 'checkpoint'}` at every phase boundary, snapshotting roles,
removals, the Shield, the envelope, past competitions, occupancy, notes, items, and both
the entry and scene counts. `createSession({resume: true})` restores it and rewinds the log
and the episode to match — including **undoing** anything a half-finished phase already
did. Anything after the last complete phase is generated again.

Two things this depends on:

- **`session.phase()` stops on the checkpoint, not on the scenes.** Stopping on the scenes
  leaves the checkpoint unyielded inside the generator, so "one phase" has nothing to
  resume from — and a phase that cuts no scenes never terminates.
- **`log.nextId` is restored, never recomputed.** A resumed run keeps counting entry ids
  where the last one stopped, or two entries answer to the same id.

### Competition items

The three item actions (`pick_up`, `put_down`, `use`) are offered **only in the competition
phase, and only while there is something in the room to act on** — `actionSchema({items})`
builds a different enum, so nothing can pocket the Round Table. An unusable action is a
wasted beat, never an error.

Molly's morning plan is structured (`competition_plan`): a title, the plan, the hint she
teases at the greeting, two to five props, and `hide_shield`.

**The morning is starved of detail on purpose** (2.24). Breakfast is small talk; the hint
is one mysterious note struck at the end of it — a one-line riddle, two mysterious words,
or one fun word — and `hostTaskFor` hands Molly the tease together with an explicit
instruction that it is the *entire* subject. She used to be given a hint and would then
talk her way through the whole competition before anybody had finished eating. The
competition phase still gets the title, the plan and the equipment; the morning gets none
of them. And because a schema description is a request rather than a guarantee,
`shortTease()` clamps an over-long hint to its **first sentence** rather than chopping it
mid-phrase, so what survives still reads as something a host would say. Day 1's
introduction additionally opens the season — what is at stake, and why they should want to
play.

She says *whether* the Shield
is hidden; the engine picks *which* prop from the day number, so a re-run comes out the
same and no model can be talked into telling anyone. Finding it appends an entry with an
**explicit `audience` of one** — the rules let the finder tell nobody, and audience is
otherwise taken from the room.

### Game rules

`src/sim/rules.js` holds the decisions (toad count, tallying, the Pond Shield, win
conditions) and `src/sim/ceremonies.js` the three moments that change who is playing:

- **Day 1 has no vote** (point 23). Molly touches 2 or 3 shoulders at the Round Table; the
  roles land in `mollys-mind`, which no player can read.
- **From day 2** the Round Table takes secret ballots (written to `mollys-mind`), reads
  them out in order as room speech, and removes the plurality. The departing player may
  lie about their role at the exit door; Molly's correction is final.
- **The Toads Meeting** is Toads-only and seals a name that Molly opens at the next
  greeting.

### The Video Editor is optional

**A new season starts with no editor** — the checkbox on the configuration screen is off
by default, so the episode keeps every beat unless the user opts in. Switching it on
applies the default model at that moment, since `applyDefaults` skipped the slot while it
was off.

`hasEditor(season)` in `rules.js` is the single check — a season with `editor.enabled ===
false`, or no model, has none. A season created before the flag existed has no `enabled`
field and counts as **on**, so old seasons keep working.

With no editor, `uncutCut()` in `engine.js` becomes the cut: every visible beat reaches
the episode, in order, grouped into shots by room. The grouping matters — a scene names
the one room the player stages, so a phase spanning the hall and the quiet corner, or
several boats, has to become several shots or the camera shows the wrong place. Invisible
rooms stay out either way, and no editor model is called, which saves one call per phase.

**It is a stream, not a batch** (2.3). The editor path has to wait for the phase, because
the phase *is* the batch it is given; the uncut path has nothing to wait for, so
`drainEntries` cuts as it drains and the player is never more than one drain behind the
log. Three things this rests on:

- **`cut.add()` returns only the shots it had to open.** A beat belonging to the shot
  already open is pushed into it *in place*, and the view holds that same object — the
  player re-reads `scene.beats` on every frame, so a beat appended after the shot went out
  reaches the screen with no second event.
- **`sceneCount` moves as shots open, not at the phase end**, or a resumed day would
  replay a phase already on camera. The cut is reset at every phase boundary so a
  completed phase's last shot is never extended afterwards and the count stays true.
- **Entries are yielded before the shot they belong to.** The player rebuilds the field
  from the log (`itemsUpTo`), so a scene arriving ahead of its lines would stage an empty
  field. `session.step()` therefore stops on `scenes` as well as `entry`.

`passthroughScenes()` is the same cut taken in one go, kept because it is the shape a
whole phase should produce — `tests/game.html` asserts the streamed shots match it exactly.

Two rules that bite if forgotten:

- **`alive` must be recomputed every phase.** Both the vote and the night remove people
  mid-day; a day-level snapshot puts them back in the room.
- **Validate every model answer against the living cast.** A vote for a hallucinated or
  dead id falls back to a random legal choice — a bad answer must never stall the day or
  remove someone who is not in the game.

### Spending money

`src/llm.js` is the only path to a live model, and the owner's real key is in `.env`
(or pasted into the browser, which wins over `.env` when set).
**Never run a non-dry-run generation to check something works.** `src/sim/fakeModel.js`
answers every schema; the UI exposes it as "dry run", and every test page uses it.
The generate dialog shows the estimated call count before the user agrees.

### Still to build

Milestone 1 is finished, and so is **all of milestone 2 as written** (points 1–24).
**`PROJECT.md` keeps growing** — points have been added mid-iteration three times — so
re-read it before assuming there is nothing left.
- **A line mid-action still rewinds to the boundary before it.** 2.12 keeps the selected
  line when a snapshot sits exactly after it; otherwise the nearest restart point is
  earlier and the few beats above are remade too. The dialog says so, but a finer grain
  would need a checkpoint per *entry* rather than per action.
- **A paused long speech shows only its first two lines.** The karaoke makes the whole line
  readable *while playing*; stopped on a line longer than the window, the rest is in the
  log panel rather than on the stage. Growing the bubble when paused would change the
  stage's zoom mid-scene, so it was left alone.
- **`day.checkpoints` grows with the day.** One snapshot per action, each carrying the
  cast, occupancy, notes and items — a few KB each, a couple of hundred KB over a day.
  Written only at phase boundaries, so the write *frequency* is unchanged, but the day
  file is bigger than it was. If it ever matters, thinning old ones (keep every action in
  the last phase, every fifth before that) is the obvious lever.
- **Streaming is per line now, except through a metaprompt round.** The floor loop acts one
  frog at a time and drains after each, so the log and the episode both move per line. The
  gap that remains is the round itself: everyone is asked at once, and nothing reaches the
  screen while that batch is outstanding. The transport line names the model it is waiting
  on, but a round of six looks like one long wait.
- **A competition is not yet a task with a state machine.** Players pick things up, put
  them down and use them, and it is all logged — but nothing checks whether the rope
  actually got round the post, so the game is still won by talking about it.
- **Item state during replay is reconstructed from the log**, beat by beat, from the
  `placed` and `itemMove` payloads on entries. Exact, but an episode whose log was pruned
  would lose the field.
- **Ceremonies have no faces.** The vote, the exit statement and the Toads' decision are
  the most charged moments of the day and none of them carries an emotion — each would
  need its own schema field (see `.claude/iterations/05-faces-and-shorter-logs.md`).
- **Nothing measures whether Molly kept the morning short.** `shortTease()` clamps the
  *hint*; the greeting itself is prose and could still ramble. A word cap on her turn was
  rejected — cutting a host mid-sentence is worse than a long greeting.
- **The call info disappears below about 440px of stage.** The divider allows that width;
  the owner's 1536px window never reaches it.

Keep event generation and scene presentation separate: an episode is "day events" *plus*
"how they are presented on camera."
