# Iteration 71 — the track name on screen

**Status: done.** Not a `PROJECT.md` point: Konrad asked in conversation (2026-09-29), after
iterations 68 (video), 69 (4K) and 70 (soundtrack). Chromium only. Design reference:
`docs/design/video.md`, "The track's name in the corner".

## The request, verbatim (Konrad, in conversation, 2026-09-29)

> When playing a track, show its name in top right corner, without file extension. For example,
> for "Simon Swerwer - Bonecrafter.mp3" show "Simon Swerwer - Bonecrafter", and for "Simon
> Swerwer - Whip Vine.ogg" show "Simon Swerwer - Whip Vine". The title fades in and out slowly,
> staying on screen for 10 seconds.

## Readings (assumptions, stated)

- **Video only.** The browser player has no music, so no title; nothing in `dayView` changed.
- **Every time a track starts**, the first at 0:00 and each one that comes round again.
- **The name is the file name less its last extension** (`trackTitle`), nothing else changed.
- **"Staying on screen for 10 seconds" = 10 seconds at full strength**, with a 2s fade either
  side. A track that ends sooner ends its name with it; the video's end cuts the last one.
- **Top right**, yielding to the Round Table's ballot (below).

## What was built

- **`src/video/nowplaying.js`** (new): `titleSpan`, `titleOpacity` (smoothstep-eased ramps),
  `nowPlayingAt`, `titleMotion` (is it changing at t, and when does it next start/stop),
  `titleCorner` (bottom while a `.stage-chart.is-ballot` is on the stage), `drawNowPlaying`
  (canvas: plate, a drawn quaver, the name; shrinks to fit 40% of the width, then ellipsis).
- **`src/video/audio.js`**: `trackTitle`, `trackSchedule(played, totalMs)` (pure),
  `trackLog(totalMs)` — the mix writes each track to it as it starts playing it (`onPlay` in
  `playlist`), and the frames read it; `until(ms)` resolves once every start at or before `ms` is
  known or the mix has finished. `makeSoundtrack({tracks})` always finishes the log (wrapped in a
  `try/finally`), so a failure or a cancel cannot leave the frames waiting.
- **`src/video/raster.js`**: `loadSvg` split out of `drawSvg` (which stays, as a wrapper).
- **`src/video/record.js`**: the loop keeps the stage's decoded picture and the frame index it
  holds until; a frame the stage has not changed for reuses it (no render, no raster). The
  sample's length is the stage's hold or the name's next change, whichever is sooner; every
  frame while the name fades. The name is drawn on the canvas after the stage. `titles: false`
  (measuring); `stats.titles`, `titleSamples`, `reusedFrames`, `stageDraws`, `titleWaitMs`;
  `inspect` also gets `title` and `stageImage`.
- **Tests.** `tests/index.html` +13 (the name, the schedule — a repeat, a cut last track, none —
  the log's `until`, the opacity curve rising/holding exactly 10s/falling, a short track, the
  motion points, the corner, the plate's place and its shrinking). `tests/live-video.html`: a
  `checkTitles` on both passes (below), `&titles=0`; the whole-day comparison frames are now
  picked by time (see "Where the plan was wrong"). `run-live-video.sh`: header comment only.

## The numbers chosen

| | |
|---|---|
| Fade in / hold / fade out | **2000 / 10000 / 2000 ms**, smoothstep |
| Position | 12px in from the top-right corner (layout px of the 1280 × 720 frame; ×1.5 at 1080p, ×3 at 4K) — the ballot's own corner margin |
| While a ballot is up | 12px in from the bottom-right corner (where the floor chart would be) |
| Type | 13px, weight 600, `--text` `#e7f2ec`, the stage's font (host's computed `font-family`) |
| Plate | `rgba(6,16,14,.8)`, 1px `rgba(122,168,150,.3)`, radius 6, padding 10 × 6 — the chart panels' look |
| Icon | an 11px quaver drawn in `--accent`, 7px before the name (added unasked) |
| Longest | 40% of the frame's width, then smaller down to 9px, then an ellipsis |

2s rather than the plan's 1.5s: "slowly" was the emphasis, and eased ramps spend their first and
last few hundred ms nearly invisible, so 2s reads as a gentle fade rather than a long one.

## The ballot

The tally is top-right and **grows a bar at a time**, so a name under it would step down the
frame with every paper read. While the ballot is up the name sits **bottom-right** — `chartFor`
returns the ballot *or* the floor chart, never both, so that corner is empty for exactly as long
as the ballot is up. A name already up when the ballot appears changes corners once; that only
happens to a track starting within ~14s before a vote. Looked at: a day 2 filmed with a silent
pad track so that "Whip Vine" starts 5s before the ballot, at 1080p and at 4K — before (top-right,
mid-fade, clear of the top of Molly's bubble by ~110 pixels of 1080) and at +1.5, +6, +9.5, +14s (bottom-right,
under nothing; the caption is bottom-left).

## Measured

**Real window (GPU), same 6-player 4-action day 1, 1438.8s of episode, back to back, with and
without the name:**

| run | wall without | wall with | added | file without | file with | frames without → with | heap peak |
|---|---|---|---|---|---|---|---|
| 1080p | 333.1s | 346.9s | **+13.8s (+4.1%)** | 112.58MB | 120.82MB (+8.2MB) | 6674 → 7388 | 214 → 213MB |
| 4K | 540.2s | 563.3s | **+23.1s (+4.3%)** | 317.88MB | 342.82MB (+24.9MB) | 6674 → 7388 | 398 → 420MB |

The stage is rendered the same 6674 times either way; the 714 extra samples all reuse the stage's
picture (seven names × ~102 fade frames each, less those that were already being drawn), so what
they cost is `new VideoFrame` + encoding + file size. Headless, the whole 1080p day took 718.5s
with names against iteration 70's 717–734s without. The frames waited **~1s** in all for the
track log, all of it at 0:00 (the listing and the first decode); never again.

**Timing on the day**: names at 0.0, 177.5, 421.5, 647.6, 895.2, 1098.2, 1359.1s; each appears
0.5–33.3ms after its track starts (the next frame on the grid) and is at full strength
10.00–10.03s; 1076 samples carry a name, and every fading sample is one frame long (118 of them for the one
name in the 30s 4K pass).

**Decoded**: the top-right corner of a decoded frame mid-hold (7.1s) differs 2.5 of 255 from the
frame drawn and ~7 from the stage without the name; at 16.2s it differs 0.4 from the stage alone.

**Frames looked at** (canvases uploaded from the live page): 4K arrival at 1s (mid-fade, over the
phase title card's veil) and 5s (full, over the river); 1080p over the grounds (the greenest room,
competition), the hall, the pond, a thought card's veil and the choosing's roster; the 1080p and 4K
ballot frames above. Every room in this game is dark; the plate is what keeps the name legible and
nothing on the stage reaches the 12–42px strip it sits in.

**Suite** (`TT_PORT=8798 sh run-tests.sh`): index **1233** (+13), sim 321, ui 797, game 156,
estimate 57, storage 239 — all PASS, 2803 checks.
**`sh run-live-video.sh`** (headless, whole day at 1080p then 30s at 4K): **PASS, 78 checks** (66
before; +6 per pass), the day made in 595.6s. The headful measurement runs: PASS 39 (with the
name) / 33 (without), at both sizes.

## Where the plan was wrong

- **"The track schedule has to be known before frames are drawn … decode each once, keep only
  its duration."** It does not, and doing that would decode every track twice. The mix already
  learns each track's length the moment it starts it, and runs ~10× faster than the frames, so
  the frames read a log the mix writes (`trackLog`) and wait only when a track boundary could fall
  inside a sample they are about to hold: ~1s in all, at the start. It is also stronger than a
  plan the mix and overlay both read: there is one writer, so they cannot disagree even when a
  fetch fails on one pass and not another.
- **"An overlay drawn by the film view … the frame key must include the opacity."** Neither: the
  name is drawn on the canvas after the stage, so `dayView` is untouched and there is no key to
  extend. Deduplication is two holds combined — the stage's and the name's — and a frame only the
  name changes reuses the stage's decoded picture, which is what keeps the fades to +4% of wall
  time rather than a render and a raster per fade frame (~40ms each in a window).
- **"~1.5s each way."** 2s, eased (see above).
- **"Stack below the ballot, or sit above it in a thin strip."** Below it moves with every paper
  read (the tally grows downward); above it there is no room (the ballot is 12px from the top).
  Bottom-right is empty for exactly the ballot's lifetime.
- **Not in the plan: the live page's frame comparison was keyed on drawn-frame indices.** With
  extra fade frames, "frame 400" moved back into the arrival, too like frame 0 for the "much nearer
  its own frame than any other" bar (headless: 3.38 against 4.85). The pictures were right; the
  frames chosen were not far apart any more. They are chosen by time now (0, 300, 700, 1100s).
- **Not in the plan: a dry-run day's length is not quite fixed.** Back-to-back runs of the same
  day 1 came out at 1438.7–1439.0s (43160–43169 nominal frames); day 2 varied more. Comparisons
  above are of runs of the same code path, not of byte-identical days.

## Konrad to check by eye

1. Make a video in Chrome and watch the first 15 seconds: the name "Simon Swerwer - Bonecrafter"
   fades in top-right, holds, and fades out. **Is 2s in / 10s / 2s out the "slowly" you meant**,
   or should the 10s include the fades? (Three constants at the top of `src/video/nowplaying.js`.)
2. **Size and look**: is 13px (≈20px on a 1080p screen) quiet enough and still readable? Keep or
   drop the little quaver?
3. Each track change (≈3, 7, 11, 15, 18, 22 minutes into a 24-minute day) brings the new name.
4. **On a day 2 Round Table**, if a track happens to start just before the vote, the name moves
   to the bottom-right while the tally is up. Is that acceptable, or should it hide instead?
5. The same at 4K — it should look identical, only sharper.
