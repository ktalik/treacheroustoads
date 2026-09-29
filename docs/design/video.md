# A day as a video (section 20)

> Written for iteration 68. Section numbers cite `PROJECT.md`; the record with every
> measurement is `.claude/iterations/68-a-day-as-a-video.md`.

"On every Day, a button for generating a video of that day automatically … without user's
interaction … quick, but the video recorded into an mp4 file will play in a normal speed."

**Chromium only, by decision.** Konrad films in Chrome. Nothing is special-cased for any
other browser: one without WebCodecs or an H.264 encoder gets `UNSUPPORTED`, one sentence
saying videos are made in Chrome or another Chromium browser. (Firefox 156 was probed before
the decision and could encode H.264 too; that is recorded, not relied on.)

## The shape: offline rendering, never screen recording

"Quick" and "plays at 1×" rule out anything that records a *playing* player — a
`MediaRecorder` on a captured stream runs in real time by construction, and tab capture
needs a permission prompt. So nothing plays. For each moment of the episode the view is asked
what the stage looks like **at that moment**, the picture is drawn to a canvas, encoded with
WebCodecs with that moment as its timestamp, and the samples are wrapped in an MP4 written by
hand. Time in the file is decoupled from the time spent making it.

| File | Job |
|---|---|
| `src/video/timeline.js` | Pure. Segments end to end; `positionAt(t)`, `nextChange(t)`, the 30fps grid |
| `src/video/raster.js` | A mounted stage frame → an SVG `<foreignObject>` image → a canvas; bakes animations and scroll |
| `src/video/mp4.js` | Pure. `ftyp` + `moov` + one `mdat`, variable sample durations |
| `src/video/record.js` | The loop: film view, timeline, raster, `VideoEncoder`, mux |
| `src/video/jobs.js` | The one job in flight, outside every view; auto-download when done |
| `views/season.js` | `videoControl` / `videoControlState` beside each day row |

## The player films itself: `dayView({film: true})`

**There is no second definition of pacing or of drawing.** `dayView` takes `film: true` and
returns a root carrying `root.film` instead of rendering:

- `segments()` walks the playhead in `advance()`'s order — each beat, then its cards — and asks
  `beatDuration` and `beatWordDurations` how long each position is held and when each word
  lights. `karaokeSpeed()` answers **1** while filming: the slider is how one viewer likes to
  watch, and a file is watched by somebody else.
- `frame(position, now)` sets the playhead and returns `renderStage()`'s own `.stage-frame`.
- `settle(frame)` is the tail of `render()` — `follow`, `fit` (roster), `fit` (addressee chip) —
  for a frame the caller has mounted.
- `arrivals()` and `ceremonyUntil()` are what the baking needs (below).

Film mode registers **no** Spacebar handler, no save-error or other-tab listener, and never
calls `render()`. Every branch on `filming` is a no-op for the player, and the suite is the
judge of "byte for byte": all six pages stayed green.

## Freshness becomes *when*, not *whether*

The player animates each entrance once per beat by passing `animate: freshX` and letting CSS
run it (see `animation.md`). A film cannot let CSS run anything — an SVG image runs its CSS
animations on a clock of its own that starts when the image loads, so every entrance would be
drawn at its first keyframe (a title card at opacity 0). So while filming:

- every overlay is built **entering** (`enterBeat` and friends are `true`), and
- the view records **when** each of the player's four freshness keys last changed —
  `filming.arrivals = {beat, chart, card, roster}`, set exactly where `poppedBeatKey`,
  `chartedKey`, `thoughtedKey` and `rosteredKey` change;
- `bakeAnimations(frame, {now, arrivals})` then pauses every running CSS animation at
  `now - arrival` with a negative `animation-delay` — the idiom the silence label's blink
  already uses (section 12 point 3). `arrivalFor(node)` maps a node to its key by layer:
  `.stage-chart` → chart, `.thought-layer` → card, `.stage-roster` → roster (a `.is-new` row's
  preference → beat), everything else → beat. The blink itself is `-(now % period)`.
- the ceremony ticker's arithmetic is reproduced at speed 1 off the film's clock:
  `animT = min(end(scene), (now - arrivals.beat) / durationMs)`.

A settled render and a baked render past the end of an entrance are the same picture, which is
why "always entering" is safe.

**Only animated nodes are asked.** `frame.getAnimations({subtree: true})` finds them; asking
every node's computed style was most of a frame's render cost.

## Drawing a frame

- **The stylesheet goes in, read from `document.styleSheets`, never fetched** — a video makes
  no network request at all, and `tests/live-video.html` stubs `fetch` to throw to prove it.
  The image's root is `<svg>`, so `rem` is pointed at it (`:root { font-size }` copied from
  `<html>`) and the wrapper carries `<body>`'s computed font and colour.
- **A `data:` URL, never a `blob:` one.** Chrome 154 taints the canvas for a foreignObject
  image from a `blob:` URL (`getImageData` and `new VideoFrame` both throw `SecurityError`);
  the same bytes as `data:` do not.
- **Scroll is baked into markup** (`bakeScroll`): a scroll offset is not serialised, so the
  thought card's window would come back at line one. Asked of every node, not one class.
- **Laid out at 1280 × 720, drawn at 1920 × 1080** (`VIDEO_SCALE` 1.5; 3 for 4K, below). Every overlay is sized
  in px/rem against the owner's ~1536 × 718 window; laid out at 1920 wide the cards and charts
  would be small islands. The SVG `viewBox` does the scaling, so it is vector all the way — a
  drawn frame is crisp.
- **`.video-film`, never `.player-page`.** The stage rules are shared by selector list
  (`.player-page .stage-frame, .video-film .stage-frame`), not copied. `.player-page` itself
  would trip `body:has(.player-page)` and lock the season page's scroll while filming.
- **The scene is 70% of the frame's width** (`.video-film > .stage-frame > .iso-stage`). A room
  projects to about 2:1 and 16:9 is nearly that, so at full width the floor touched both edges
  and a bubble over a frog near an edge (bubbles overhang the stage) was cut off — Molly's line
  at the head of the hall lost its last words. The player's ~3:1 frame letterboxes the scene
  with room either side; 70% gives the video the same side bands, where the roster and the
  caption already live. 76% still clipped that bubble by a few pixels.
- The frame is mounted off screen (`position: fixed; left: -100000px`), never `display: none`:
  the roster, the card's scroll and the addressee's chip all measure.

## Quick: draw only what changes

A day is mostly still. A frame is drawn when the playhead moves (a new line, card or word:
`nextChange`) and at 30fps only while something moves — an entrance still running
(`motionUntil` from the baked animations), a ceremony (`ceremonyUntil`), or the blink (which
never stops, so it is 30fps for as long as it is up). Everything else is **one sample held for
as long as it lasts**; `stts` carries variable durations, run-length encoded. A key frame is
forced at least every 2s of media time so the file can be scrubbed.

Measured (Chrome 154, this machine; the record has the tables): a six-player, four-actions day
1 is 1439s of episode, **6674 frames drawn of 43168 nominal (15.5%)**, made in **324s — 4.4×
faster than real time** in a real (GPU) window, about 2.6–3× headless. Per drawn frame about
14ms of render and 29ms of rasterising; the encoder keeps up.

## Encoding and the file

- `VideoEncoder`, `avc1.42002a` — **Baseline** profile, level 4.2, because Baseline has no
  B-frames and `mp4.js` writes no `ctts`. Main/High are fallbacks only, and any output whose
  timestamps come back out of order is refused rather than written wrongly.
- `avc: {format: 'avc'}` hands back length-prefixed NAL units and the `avcC` description,
  which is exactly what an MP4 sample entry wants.
- 3 Mbps (`VIDEO_BITRATE`). The rate control budgets per *frame* (bitrate / 30), not per second
  of media, so the file size follows frames drawn: ~73–89MB for a 19–24 minute day. 6 Mbps was
  the first setting and made 138MB with no visible difference.
- **The encoder's queue is waited on with the `dequeue` event, never a timer.** The first
  version polled with `setTimeout(…, 2)`; in a window the browser considers hidden, chained
  timers are throttled (Chrome's intensive throttling: one wake-up a minute after five
  minutes), and a video 90% made stalled at five frames a minute. Every wait in the loop is now
  an event, so switching tabs does not stall it.
- `mp4.js`: `moov` first (faststart — everything is in memory, so it costs nothing), one chunk
  (`stsc`/`stco` one entry each), `mdhd` at 90kHz. A file over 4GB is refused (32-bit `stco`).

## Two sizes: 1080p and 4K (iteration 69)

`RESOLUTIONS` in `record.js` is two frozen presets, `{id, label, scale, bitrate, codecs}`, and a
job carries its `resolution` from the button to `recordDay` to the file name.

- **1080p is the default and is iteration 68's settings by reference** — `VIDEO_SCALE`,
  `VIDEO_BITRATE`, `CODECS` — and `tests/index.html` asserts each, so a change to 4K cannot move it.
- **4K is the same layout drawn bigger**: scale 3 on the same 1280 × 720, so every overlay keeps its
  proportions and the picture is the 1080p one, sharper (crops of the two, decoded out of the files,
  were compared: the vector path scales cleanly).
- **Level 5.1, Baseline first.** Chrome refuses `avc1.42002a` (level 4.2) at 3840 × 2160 outright;
  `avc1.420033` / `4d0033` / `640033` are offered. A browser that encodes H.264 but not at 4K gets
  `unsupportedSize`, one sentence, 6.5's register.
- **10 Mbps, measured rather than scaled.** Chosen at *full* resolution on edge pixels, because the
  live page's thumbnail difference cannot tell 8 from 12 Mbps at 4K: 8 was worse than 1080p on
  edges on three frames of four, 10 was at or better on all four, 12 costs 19% more file for a
  little more. See the record for the table.
- **What it costs** (the same 24-minute day, back to back): in a real window **1.6× as long**
  (615s against 386s) and **3.3× the file** (293MB against 89MB); headless 2.4× as long and just
  about real time (1393s for 1439s of episode). **Rasterising does not scale with pixels** —
  `drawSvg` is ~34ms a frame at both sizes. The cost is `new VideoFrame(canvas)` reading the canvas
  back (2 → 20ms a frame in a window, 43 → 172ms headless) and the encoder's queue (1.6 → 15.5ms).
- **Memory tracks the file, not the frame.** The canvas is reused and every `VideoFrame` closed;
  the encoded chunks are all held until the MP4 is written, so the JS heap peaks at about the file
  size plus ~70MB (365MB for the 4K day). 32-bit `stco` allows ~5½ hours of 4K.
- **The choice is one per-viewer preference** (`videoResolution`, `getPref`/`setPref`, like the
  karaoke speed) shown as a small `<select>` before Make video on every row; changing one row moves
  them all. While 4K is chosen a line **under** each filmable day says the cost in words — beside
  the select it squeezed the day's row, iteration 68's lesson a second time. A 4K file is named
  `… - Day n (4K).mp4`; a 1080p one keeps its name.
- **Two test hooks on `recordDay`**: `bitrate` overrides the preset (measuring) and `untilMs` films
  only the opening (`truncateTimeline`, pure). The live page films 30 seconds at 4K after the whole
  1080p day.
- **A decoded 1080p frame is 1920 × 1088** (`codedHeight`: 16-pixel macroblocks). Anything checking
  a decoded size reads `displayWidth`/`displayHeight`.

## The button

`dayItem` in `views/season.js`: the row is a link and a button inside a link navigates, so the
control is its sibling; `.day-video` is `display: contents`, its actions in the second column
and its line under both (a line in the button's column squeezed "Day 1" onto two lines). Not
`btn-danger`, not in 6.4's `day-takeback` disclosure. Disabled with a reason on a day with no
episode (`canFilm`) and while another day is being filmed — **one job at a time**, held in
`jobs.js` outside every view because the page redraws itself and the encoder must keep
reporting to somebody. Progress is the share of the episode's time done and the wall clock;
Cancel aborts (`AbortController`); a failure is a gold line, never `setFault`. When done the
file downloads by itself through `downloadBlob` (now shared with 6.7's season export) and the
line offers **Save again**, for a browser that holds back a second automatic download.

## Testing

- `tests/index.html`: the timeline arithmetic, `stts` run-lengths, and the MP4 read back by an
  independent box walker (sizes add up, `stsz`, `stts`, `stss`, the chunk offset lands on the
  first sample, `avcC` byte for byte, a file must open on a key frame), plus the file name and
  `canFilm`.
- `tests/ui.html`: the button in every state, the control's sentences, the film timeline
  (every beat, cards after their beat, 1× whatever the slider says), a title card baked at 0ms
  (opacity 0) and at 4s (1), every baked animation paused, the arrival mapping, scroll baking,
  and a frame serialising to well-formed SVG. **The encoder is a `SKIP` line there**: under
  `--virtual-time-budget` `VideoEncoder.flush()` never settles, the wall IndexedDB hits (6.3).
- `tests/live-video.html` via `sh run-live-video.sh [--headful] ['players=10&actions=10']` — not
  routine; run it after touching `src/video/` or the film half of `views/day.js`. Since iteration
  69 it films the whole day at 1080p and then the first 30 seconds at 4K (`&short4k=0` skips it,
  `&res=4k` films the whole day at 4K — set `TT_LIVE_SECONDS=2400` for that headless), and checks
  both files' `tkhd`/`avc1` sizes and a decoded frame's size. **A whole-day run outlives
  `clean-chrome.sh`'s five minutes**, and the SubagentStop hook runs that sweep whenever any agent
  finishes — one run was killed at 98% that way — so a `tt-livevid-` profile is given two hours. It generates a
  dry-run day, films it with `fetch` stubbed to throw, walks the file with its own box reader,
  **decodes four samples with `VideoDecoder` and compares each with the canvas that was drawn
  for it** (mean difference ~1–2 of 255 in a real window, 3–9 headless where the software
  encoder loses more detail; the bar is "much nearer its own frame than any other"),
  and has a `<video>` read the duration. Two things it cannot do, both Chrome's: a headless
  `<video>` loads the file but never presents a frame (so pictures are checked through
  `VideoDecoder`), and a hidden window — the off-screen `--headful` run — never loads media at
  all (so there the `<video>` check is a NOTE).
