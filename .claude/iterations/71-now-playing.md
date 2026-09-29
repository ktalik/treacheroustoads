# Iteration 71 — the track name on screen

**Status: plan.** The implementing agent rewrites this into a record, with a **"Where the plan
was wrong"** section. Contradicting the plan with a measurement is a success.

Builds on 68 (video), 69 (4K) and 70 (soundtrack), all merged.

## The request, verbatim (Konrad, in conversation, 2026-09-29)

> When playing a track, show its name in top right corner, without file extension. For example,
> for "Simon Swerwer - Bonecrafter.mp3" show "Simon Swerwer - Bonecrafter", and for "Simon
> Swerwer - Whip Vine.ogg" show "Simon Swerwer - Whip Vine". The title fades in and out slowly,
> staying on screen for 10 seconds.

## Reading of it (assumptions, stated)

- **Video only.** Music only exists in the video (70); the browser player is silent and gets no
  title.
- **Every time a track starts**, including the first one at 0:00 and every track that comes round
  again when the playlist loops.
- **The name is the file name minus its last extension**, decoded from the URL (the listing gives
  `%20` etc.) — nothing else stripped or reformatted. A name with a dot in it (`A.B - C.ogg`)
  keeps everything before the last dot.
- **Timing:** *"staying on screen for 10 seconds"* is read as **10 seconds fully visible**, with a
  slow fade in before and fade out after. *Hypothesis:* ~1.5s each way reads as "slowly" at 30fps;
  look at it and choose, and record the numbers. If a track is shorter than the whole title's
  life, the title ends early with the track.
- **Top right of the video frame.** It must not collide with anything that already lives there:
  the **ballot chart is top-right** during the Round Table (5.7, `overlays.md`), and the frame's
  own margins. Decide by looking: e.g. stack below the ballot while it is up, or sit above it in
  a thin strip. Check at 1080p and 4K.
- **Style:** quiet, like a broadcast "now playing" caption — small, `--text` colour over a dark
  translucent plate or text shadow, system font like the rest of the stage. It must read over a
  bright and a dark room. Not a card, not a seat colour.

## Design, with hypotheses marked

- **The track schedule has to be known before frames are drawn.** Today (70) the soundtrack is
  decoded lazily alongside the frames. The overlay needs each track's start time up front.
  *Hypothesis:* get durations without holding decoded audio — decode each once, keep only its
  duration and drop the buffer, or read it from the container headers — and build a pure
  `trackSchedule(durations, videoLength)` → `[{name, start, end}]` that both the mix and the
  overlay read, so they cannot disagree. Measure the time this adds.
- **An overlay drawn by the film view**, driven by the film's own time `t` (never `Date.now()`, never
  a CSS animation on its own clock) — opacity is a pure function `nowPlayingOpacity(t, entry)`.
- **Frame deduplication** (68) must see the fade: while the opacity is changing, frames are drawn
  at the full 30fps; while it is steady, the title changes nothing and a held frame stays held.
  The frame key must include the opacity (quantised), or the fade will be skipped.
- Tests: pure schedule (loop, a short final track, empty folder → no titles), the name strip,
  the opacity curve (0 → 1 → 1 → 0, monotonic ramps, exactly 10s at 1). In `run-live-video.sh`, a
  decoded frame mid-title shows it, and one after it has faded does not.

## What must not break

The picture and sound otherwise unchanged at both resolutions; a video with no music has no
title; the browser player unchanged; the whole suite green; no model calls.

## Record

The numbers chosen (fade lengths, position, size), how the ballot collision was resolved, time
added, and frames at both resolutions looked at. Update `docs/design/video.md` and
`still-to-build.md`.
