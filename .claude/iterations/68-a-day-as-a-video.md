# Iteration 68 — a day as a video (PROJECT.md section 20)

**Status: plan.** The implementing agent rewrites this file into a record when the work lands,
including a **"Where the plan was wrong"** section. Contradicting this plan with a measurement is
a success, not a deviation. (Iteration 67, ending titles, was built and reverted; its number is
not reused.)

## The point, verbatim

> ## 20. Videos
>
> 1. On the Season's Days list view, on every Day, provide a button for generating a video of
> that day automatically. The app will record the video without user's interaction needed. The
> entire process will be quick, but the video recorded into an mp4 file will play in a normal
> speed.

## What the constraint really is

Three requirements pull against each other:

1. **An mp4 file**, downloaded, that plays at the normal (1×) pace of the day player.
2. **Quick** — the process must not take as long as watching the day. A ten-player day 1 is
   ~20 minutes of episode (see `docs/design/cost.md`, beats and seconds). Screen recording
   (`MediaRecorder` on a `captureStream`) runs in real time and therefore fails "quick" by
   construction. **It is not an option**, even as a fallback.
3. **No user interaction** after the button: no screen-share picker, no tab-capture prompt,
   no watching it play.

So the only shape that satisfies all three is **offline rendering**: compute what the stage
looks like at time *t* for every frame, rasterise each frame to a canvas, encode it with an
explicit timestamp, and mux. Time in the file is then decoupled from wall-clock time spent
producing it.

## Assumptions (stated, not asked)

- **What is filmed is the stage frame**: the isometric scene plus every overlay on it (bubbles,
  charts, cards, title and boat cards, roster, ceremonies, caption). Not the log column, the
  control bar or the phase timeline. That is "a video of that day" as an episode.
- **1× means 1×**: the karaoke speed slider (a per-viewer preference) is ignored; the video
  uses speed 1.
- **Only a generated day gets a working button.** A `pending` day, or one with no scenes, shows
  it disabled with a reason, not hidden (consistent with the rest of the page). A day still
  generating in *another* tab is out of scope.
- **Resolution 1920×1080 by default** (hypothesis: the stage frame's aspect ratio is ~3:1, so
  either letterbox it into 16:9 or pick a size that matches the frame — decide by looking at a
  rendered frame, and record why).
- **No audio**: the game has none (verified: no `Audio` in `src/`).
- **No new dependencies.** The muxer is written here (see below). If that proves unreasonable,
  stop and report rather than vendoring a library silently — vendoring is a decision for Konrad.

## Design, with hypotheses marked

### 1. A timeline compiled from the episode — pure

The player already knows how long everything lasts: `wordDurations`, `beatMs`, `cardMs`,
`beatDuration`, ceremony bounds (`ceremonyBound`/`maxEnd`), `TITLE_HOLD_MS`. Compile the whole
episode into a flat list of **segments** `{start, end, cursor, beat, card}` at speed 1, from the
same functions the player uses — never a second definition of pacing (the Spacebar/`togglePlay`
lesson: a second definition drifts). Then *any* frame is `positionAt(t)` →
`{cursor, beat, card, word, animT}`.

*Hypothesis:* `beatDuration` and friends read view `state`; they may need a small refactor so
they can be called with an explicit position rather than the live playhead. Keep the player's
behaviour byte-for-byte; `tests/ui.html` is the judge.

`tests/index.html` (or a new block in `ui.html`) should assert: the timeline's total equals the
sum the player would take; segments are contiguous; a card sits between its beat and the next;
`positionAt` round-trips at segment boundaries.

### 2. Rendering a frame at time *t* — the hard part

The player renders DOM into `.stage-frame`. To film it offline, the view must be able to render
**at a given virtual time** rather than at `Date.now()`:

- `state.word`, `state.thought`, `state.animT` come from `positionAt(t)`.
- Ceremony painting takes `t` already (`frame(t, scene)` + `paint`), so drive it directly.
- **CSS animations do not follow a virtual clock.** Every entrance (title card, chart bars,
  roster, emotion pop, thought card) and the silence label's wall-clock blink run on the
  browser's own clock. Options, in order of preference:
  - (a) set `is-settled` on everything and accept no entrances in the video; or
  - (b) drive them with a negative `animation-delay` and `animation-play-state: paused` computed
    from how long ago the thing arrived (the blink already uses exactly that trick,
    `blinkDelay(now)`), so an entrance is filmed mid-flight. *Hypothesis: (b) is feasible for
    all of them via one helper; measure before committing.*
- **Rasterising.** *Hypothesis:* serialise the mounted `.stage-frame` into an SVG
  `<foreignObject>` with `assets/styles.css` inlined, load it as an `Image` from a Blob URL, and
  `drawImage` onto an `OffscreenCanvas`/canvas. The app uses system fonts only (verified), so no
  font embedding is needed. **Verify in both Chrome and Firefox** that (i) the canvas is not
  tainted (so `VideoFrame` can be built from it), (ii) computed styles like `paint-order`,
  `outline`, `-webkit-line-clamp` survive, (iii) the SVG stage nested in the foreignObject draws.
  Record per-frame cost — it decides whether "quick" holds.
- Render off-screen into a container sized to the target resolution, not into the visible
  player, and tear it down (`view:teardown`) afterwards.

### 3. Encoding and muxing

- **WebCodecs `VideoEncoder`, H.264 (`avc1.*`), `avc: {format: 'avc'}`** so the encoder hands
  back length-prefixed NAL units and an `avcC` description — which is what MP4 wants.
  *Hypothesis to verify first:* Konrad uses **Firefox** (see `docs/design/persistence.md`,
  6.7). WebCodecs shipped in Firefox 130; whether its `VideoEncoder` supports H.264 on Windows
  must be checked with `VideoEncoder.isConfigSupported`, in both browsers, before anything
  else is built on it. If H.264 encoding is unavailable, say so on screen and name the browser
  — do not fall back to real-time recording (fails "quick") or to WebM (fails "mp4") silently;
  report back instead.
- **A hand-written MP4 muxer** (`src/video/mp4.js`, pure): `ftyp`, `moov` (`mvhd`, one `trak`
  with `tkhd`, `mdia`/`mdhd`/`hdlr`/`minf`/`vmhd`/`dinf`/`stbl` with `stsd`→`avc1`→`avcC`,
  `stts`, `stss`, `stsc`, `stsz`, `stco`), then `mdat`. Non-fragmented, `moov` first
  (faststart) or last — either is valid; pick one and say why. `stts` supports **variable sample
  durations**, which matters below. Test it byte-structurally in `tests/index.html` (box sizes
  add up, sample count, total duration), and end-to-end by loading the Blob into a `<video>` and
  reading `duration` — *hypothesis: that works headlessly; if not, it is a `live-store`-style
  manual check, recorded as such.*

### 4. "Quick" — the lever is not rendering what does not change

A day is mostly static between word changes (~2 per second). *Hypothesis:* build a cheap
**frame key** (position + word + animT bucket + which entrances are mid-flight); when the key
equals the previous frame's, extend the previous sample's duration in `stts` instead of
rasterising and encoding a new frame. Encode at 30 fps nominal only while something moves
(ceremonies, entrances, the blink). Measure: frames actually rasterised for a real dry-run day,
ms per frame, total wall time, against the episode's own length. Report the ratio.

If the blink (a 2.4s infinite cycle whenever the silence label is up) defeats deduplication,
that is a concrete trade to report, not to hide.

### 5. UI

- A button on each day row of the season page (`src/views/season.js`, `dayRow`) — "Make video"
  or similar, **not** `btn-danger`, and **not** inside 6.4's `day-takeback` disclosure.
- While running: progress (percentage of the episode's time rendered, and elapsed), a Cancel
  button (an `AbortController`), and nothing that blocks the rest of the page more than it must.
- When done: download `<season name> — Day N.mp4` via the same object-URL `<a download>` path
  `transfer.js` uses. Revoke the URL.
- Failures are said on screen in words (unsupported codec, tainted canvas, encoder error), in
  the register of 6.5 — information, not `setFault`.

## What must not break

- The day player's own playback, pacing and every "animates once per beat" rule. Anything
  refactored out of `day.js` for the timeline keeps the player byte-for-byte; run the whole
  suite.
- No model calls. Making a video reads a stored day; it must never call OpenRouter (assert it
  on a page with `fetch` stubbed to throw).
- No writes to the season or day. A video is derived, never stored (not in IndexedDB either).
- Konrad's 8777 tree: work in the worktree only, serve it on its own port (`TT_PORT`).

## Tests the plan expects (adjust with reasons)

- Pure: timeline compile, `positionAt`, frame key dedupe, MP4 box structure.
- `tests/ui.html`: the button exists on a generated day and is disabled on a pending one; a
  short dry-run day produces a Blob with an `ftyp` box and a plausible duration (if WebCodecs is
  unavailable headlessly — *hypothesis: it may be* — skip with an explicit `SKIP` label rather
  than passing vacuously, and say so in the record).
- A real-browser check, by hand or via a headful run, in Chrome **and** Firefox if available on
  this machine: the file downloads and plays at 1× in the OS's player. Record what was verified
  and what could not be.

## Record to write

Replace this plan with what was built; keep "Where the plan was wrong"; add measured numbers
(ms/frame, frames rasterised vs nominal, wall time vs episode length, file size). Add a
`docs/design/video.md` and one line in `CLAUDE.md`'s index table (and a hard rule only if one
genuinely emerged). Put open items in `docs/design/still-to-build.md`.
