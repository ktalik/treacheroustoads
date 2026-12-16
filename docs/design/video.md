# A day as a video (section 20)

> Written for iteration 68. Section numbers cite `PROJECT.md`; the record with every
> measurement is `.agents/iterations/68-a-day-as-a-video.md`.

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
| `src/video/mp4.js` | Pure. `ftyp` + `moov` + one `mdat`, variable sample durations; an optional AAC track |
| `src/video/audio.js` | The soundtrack: the music folder's listing, the mix, `AudioEncoder` (iteration 70) |
| `src/video/nowplaying.js` | The track's name in the corner: its fade, and drawing it over the frame (iteration 71) |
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
  no network request for its pictures, and `tests/live-video.html` stubs `fetch` to throw to prove it
  (since iteration 70 the soundtrack's own files are the one thing let through).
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

## The soundtrack (iteration 70)

Konrad's request: the `.mp3`/`.ogg` files in `assets/music/` "one after another, in loop if
needed", and `assets/sounds/bubble_4.wav` "when a player or host is speaking". His answers to the
two questions it left open: **once per line**, at the moment the bubble appears (not per word,
not looped), and the music in **alphabetical order**, round again from the first. Title cards and
boat cards make no sound. The player in the browser stays silent — only the file has sound.

`src/video/audio.js` makes it; `mp4.js` wraps it as a second track.

- **The music is found by reading the folder's listing**, because `assets/music/` is gitignored
  (the files are Konrad's to have, not the repository's to publish) and so no manifest could
  keep in step with it. `py -m http.server` answers `GET assets/music/` with an HTML list;
  `trackNamesFromListing` takes every `.mp3`/`.ogg` link straight inside the folder, decoded, once.
  **Alphabetical is `localeCompare(…, 'en', {sensitivity: 'base', numeric: true})`**, with
  code-unit order as the tie-break so the order is total: case ignored, "Track 2" before
  "Track 10". A 404, or a server that lists nothing (PyCharm's), is a video **with no music**,
  said in one line after the file name in the day's status — never a failure. A track that will
  not decode is skipped and named in that line.
- **The speech sound goes where the stage draws a spoken bubble.** `film.segments()` carries
  `speech: thought === null && bubbleKind(beat) === 'speech'` — the player's own predicate
  (2.29), so an **act** bubble (narration), a thought card, a title card and a caption are all
  silent. `tests/ui.html` renders every segment of a filmed day and asserts the flag is true
  exactly when the frame shows `.iso-bubble:not(.is-act)`. **A boat card rides the first line of
  its boat**, which is a player speaking: the card itself is silent and the line under it keeps its
  sound (read as Konrad's "no sound on boat cards" being about the card; flagged for him).
- **Made while the frames are.** The soundtrack needs only the timeline, so `recordDay` starts it
  before the first frame and awaits it after the last: decoding and AAC encoding run off the main
  thread and the mixing is one second of samples at a time between them. On the dry-run day it
  was never waited for (0.00s after the last frame). **What it costs**, the same 24-minute day in a
  real window back to back, with and without: 1080p **368 → 373s (+1.2%)** and **88.7 → 112.5MB**;
  4K **599 → 620s (+3.6%)** and **294 → 317MB**. The soundtrack itself is ~35s of work and 23.6MB
  (128 kbps × 1439s); the JS heap peak rises ~35–40MB (one decoded track).
- **As long as the video track, not the timeline.** The video's last sample runs to the 30fps
  grid, a few ms past the timeline's end; a soundtrack cut to the timeline came out exactly one
  AAC frame short (the live page caught it). It is `frameAtOrAfter(total) * FRAME_MS` long, and
  the encoder's frames are cut at `ceil(samples / 1024)`, so the sound ends within one frame
  (21.3ms) after the picture.
- **One track decoded at a time.** A decoded four-minute track is ~90MB of float PCM and a
  24-minute day plays seven, so `playlist()` decodes the next only when the current one runs out
  and lets it go. `decodeAudioData` in an `OfflineAudioContext` at 48kHz resamples anything
  else; all eleven files are 48kHz stereo already. Tracks join back to back with no crossfade:
  every one begins at exactly zero and ends within 6·10⁻⁴ of it, so there is no click to hide.
- **A file request that fails outright is retried** (four attempts, 1–3s apart) before its track
  is skipped. Measured: the second video made in one page lost its first four tracks to
  `TypeError: Failed to fetch` and fetched the fifth; a transient refusal is not a track that will
  not play. A status (404) or a decoding error is final.
- **Levels** (`MUSIC_GAIN` 0.25, -12 dB; then `SPEECH_GAIN` 3.5, +10.9 dB, now 0.58 for the
  made pop, see below): the music is a bed; the
  blip as recorded peaks at only 0.165, under the bed's loud passages, so it is brought up to
  ~0.58 against a bed whose RMS is 0.02–0.10 under the title cards. The loudest the files can sum
  to (1.309 × 0.25 + 0.165 × 3.5 = 0.90) is under full scale, so nothing clips by construction;
  the clamp is a guard and `stats.sound.clamped` counts it (0 on every run; peak 0.65–0.79).
  The whole mix fades out over the last 2s. **Chosen by measurement, not by ear** — Konrad to
  judge; both are constants.
- **AAC-LC, `mp4a.40.2`, 48kHz stereo, 128 kbps**, WebCodecs `AudioEncoder`. Chrome 154 here
  supports AAC-LC, HE-AAC and Opus encoding (not FLAC or MP3). AAC is the one every OS player
  plays in an MP4. A browser without it gets a silent file and the line says so.
- **No priming offset, so no `edts`.** An impulse at sample *n* comes back out of the WebCodecs
  round trip at sample *n* (from 600 onwards; the first ~500 samples of a stream are lost to the
  codec's cold start, which is silence at the head of every track), and the finished file,
  decoded by Chrome's own MP4 demuxer (`decodeAudioData`), puts every one of 88 speech sounds at
  a lag of **0 samples** from where it was placed. A player that honours an `elst` and one that
  does not play it the same.
- **The muxer**: without `audio`, `mp4Parts` writes the file byte for byte as before (asserted).
  With it, `moov` gains track 2 — `tkhd` (volume 1.0, alternate group 1), `mdhd` at the sample
  rate, `hdlr soun`, `smhd`, `stsd` → `mp4a` → `esds` (ES_Descriptor › DecoderConfigDescriptor
  0x40/audio › DecoderSpecificInfo = the AudioSpecificConfig the encoder hands back, `11 90`),
  one `stts` run of 1024, `stsz`, and no `stss` (every AAC frame is a sync sample) — and `mdat`
  gains the AAC frames **after** the video's. **One chunk per track, not interleaved**: the file is
  made in memory and played from disk, where a reader seeks by `stco`; the video track's own
  boxes are unchanged but for their chunk offset (asserted). `mvhd` lasts as long as the longer
  track. The 4GB guard counts both.
- **The only requests a video makes are for these files**, from its own origin. The live page's
  `fetch` stub lets `/assets/music/` through and throws on anything else.
- **The speech sound is made, not loaded** (since the MIT license): `bubble_4.wav` had no known
  source, so it was removed and `bubbleSound()` synthesises a pop in its place, pure and the same
  on every run. A bubble rings at a pitch set by its size and the pitch rises as it shrinks at the
  surface, so the pop is one sine sweeping up (`BUBBLE`: 450 → 1400 Hz over 60ms, 2ms attack,
  15ms decay, the last 5ms ramped to zero), normalised to a peak of exactly 1. `SPEECH_GAIN` is
  therefore 0.58, the peak the recorded blip was brought up to, and the sum bound becomes
  1.309 × 0.25 + 1 × 0.58 = 0.91. Konrad chose these defaults by ear, on a preview page with a
  slider for each parameter (since deleted).

## The track's name in the corner (iteration 71)

Konrad: "When playing a track, show its name in top right corner, without file extension … The
title fades in and out slowly, staying on screen for 10 seconds." `src/video/nowplaying.js`.

- **Every time a track starts**, the first at 0:00 and each one that comes round again. The name
  is the file name less its last extension (`trackTitle`), nothing else changed.
- **2s in, 10s fully visible, 2s out** (`TITLE_FADE_IN_MS`, `TITLE_HOLD_MS`,
  `TITLE_FADE_OUT_MS`), smoothstep-eased so the ends are soft. "Staying on screen for 10
  seconds" is read as ten seconds at full strength. A track that ends sooner ends its name with
  it (fading out by its own end, never reaching full strength if it cannot); the video's last
  track is cut at the video's end, so its name fades with the picture.
- **Drawn on the canvas after the stage, never built into the stage's DOM.** It is a function of
  the film's time and of nothing on the stage, so `dayView` does not know it exists and the
  browser player cannot grow one. And it makes the fades cheap: a fade wants every frame, the
  stage behind it is usually still, so the loop keeps the stage's decoded picture
  (`loadSvg`, split out of `drawSvg`) and a frame that only the name changes is `drawImage` of
  that picture plus the plate — no render, no rasterising.
- **Deduplication sees it.** The sample after a frame lasts until the stage next changes *or* the
  name next starts or stops changing (`titleMotion`), whichever is sooner; while it fades, every
  frame is drawn. The stage's own change points are untouched, so the stage picture of every
  frame is what it was before.
- **The times come from the mix, which writes each track down as it starts it** (`trackLog` in
  `audio.js`). The mix places each track at the sample where the one before ran out, so the sums
  are exactly where the music changes: the name and the music cannot disagree. Planning the
  schedule before the first frame would mean decoding every track twice. The frames wait on the
  log (`until(ms)`) only when a track boundary could fall inside the sample they are about to
  hold; the mix runs ~10× faster than the frames, so in practice they wait once, at the start,
  for the listing and the first decode (~1s). The log is finished however the mix ends, so a
  failure or a cancel cannot leave the frames waiting.
- **No music, no name.** `soundtrack: false`, no AAC encoder, an empty or unlisted folder: the
  log is empty and nothing is drawn.
- **The look**, in the 1280 × 720 layout's pixels (× 1.5 at 1080p, × 3 at 4K): 13px weight-600
  text in `--text`, on the chart panels' plate (`rgba(6,16,14,.8)`, a 1px `rgba(122,168,150,.3)`
  line, radius 6), 10 × 6 padding, a small quaver drawn in `--accent` before it, 12px in from the
  top-right corner. The stage's own font (the film host's computed `font-family`). A name wider
  than 40% of the frame is set smaller, down to 9px, and then cut with an ellipsis.
- **It yields the corner to the ballot.** The Round Table's tally is top-right (5.7) and grows a
  bar at a time, so a name under it would step down the frame as the papers are read. While a
  `.stage-chart.is-ballot` is on the stage the name sits **bottom-right** instead, where the floor
  chart lives — `chartFor` shows one chart or the other, never both. A name that is up when the
  ballot appears therefore moves corners mid-display; it happens only when a track starts within
  about 14 seconds before a Round Table's vote.
- **What it costs** (the same 24-minute day in a real window, back to back, with and without):
  1080p **333 → 347s (+4.1%)**, 112.6 → 120.8MB; 4K **540 → 563s (+4.3%)**, 317.9 → 342.8MB.
  The stage is rendered the same 6674 times either way; the 714 extra samples are fade frames
  over a reused stage picture, so the cost is the canvas read-back, the encoder and the bytes.
- `recordDay({titles: false})` leaves it off (measuring); `stats.titles` is the schedule,
  `stats.titleSamples`, `stats.reusedFrames`, `stats.stageDraws`, `stats.titleWaitMs`.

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
  `clean-chrome.sh`'s five minutes**, and the end-of-agent hook runs that sweep whenever any agent
  finishes — one run was killed at 98% that way — so a `tt-livevid-` profile is given two hours. It generates a
  dry-run day, films it with `fetch` stubbed to throw, walks the file with its own box reader,
  **decodes four samples with `VideoDecoder` and compares each with the canvas that was drawn
  for it** (mean difference ~1–2 of 255 in a real window, 3–9 headless where the software
  encoder loses more detail; the bar is "much nearer its own frame than any other"),
  and has a `<video>` read the duration. Two things it cannot do, both Chrome's: a headless
  `<video>` loads the file but never presents a frame (so pictures are checked through
  `VideoDecoder`), and a hidden window — the off-screen `--headful` run — never loads media at
  all (so there the `<video>` check is a NOTE).
- **Since iteration 70 both passes check the sound**, and the page needs `assets/music/` copied
  in (it is gitignored; without it the checks say "no music" and still run). The second track's
  boxes are walked by hand; then the **whole file is decoded by Chrome's own demuxer**
  (`decodeAudioData`, ~3–4s for a day) and read back: both tracks as long as each other within
  one AAC frame; the speech sound found at every line by normalised correlation with
  the speech sound itself (`bubble_4.wav` then, 0.81–1.00; `bubbleSound()` now, not yet re-measured), at a lag of **0 samples** searched ±10ms, which is the A/V sync; no
  such match at any title card (best 0.11); music RMS 0.02–0.10 in the middle of every title
  card's hold; silence in the last 20ms; the tracks in alphabetical order from the first; nothing
  clamped. `&sound=0` films without the soundtrack, for measuring what it costs. **Since iteration 71
  both passes check the track's name**: a name for every track played, in order, without its
  extension; each within a frame of its track's start and at full strength for 10s to the frame;
  no fading sample longer than one frame; and the top-right corner of a decoded frame mid-hold
  nearer the frame drawn than the stage without the name, and after the fade equal to the stage
  alone. `&titles=0` films without the name. **Since iteration 72** `&moments=1` has a kind
  per step of the season's last ending (`finale-open`, `-name`, `-leave`, `-end`); a
  six-player day 2 reaches it when the vote takes a Frog. **Since iteration 73** `&table=1`
  films a **day 2 that ended at the Round Table** instead of day 1, rolling five-player seasons
  until one does (`players=5`), and `&moments=1` adds `finale-vote`; the file is then "Day 2". **Never edit
  `run-live-video.sh` while it runs** — `sh` reads a script as it goes, and a comment added above
  the wait loop made the running copy execute half a line ("e: command not found") and lose the
  run.
