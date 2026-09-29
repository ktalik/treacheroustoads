# Iteration 69 — a 4K option for the day video

**Status: plan.** The implementing agent rewrites this into a record, with a **"Where the plan
was wrong"** section. Contradicting the plan with a measurement is a success.

## The request

Not a `PROJECT.md` point — Konrad asked in conversation (2026-09-29), after iteration 68
(section 20, Videos) landed: *"Can we make a video 4K?"* and then *"yes, add the 4K option"*,
agreeing to: a 1080p / 4K choice beside the Make video button, **1080p stays the default**,
and the real speed and size measured.

Chromium only (Konrad's decision during iteration 68).

## What is known (measured before this plan, headless Chrome 154, this machine)

- `avc1.42002a` (Baseline 4.2) at 3840×2160: **`isConfigSupported` false**.
- `avc1.420033`, `avc1.4d0033`, `avc1.640033` (level 5.1) at 3840×2160: **supported**.
- 30 synthetic frames: 1080p 844ms, 4K 1704ms to encode (software). Encoding is ~2× per frame,
  not 4×.

## Design, with hypotheses marked

- `VIDEO_SCALE` becomes a per-job choice: 1.5 (1920×1080) or 3 (3840×2160). The layout stays
  1280×720 CSS px (see the comment on `VIDEO_WIDTH` in `src/video/record.js` for why), so the
  overlays keep their proportions and only the drawing is sharper. *Hypothesis: `raster.js`
  scales cleanly to 3 because the whole path is vector — verify by looking at a 4K frame
  crop, e.g. a speech bubble's text, side by side with 1080p.*
- Codec list per resolution: level 5.1 strings for 4K (Baseline first, for the same no-B-frames
  reason as `CODECS` today; keep the reordering refusal). Do not change the 1080p list.
- Bitrate per resolution. *Hypothesis: ~4× (12 Mbps) is needed for 4K to look as clean as
  1080p does at 3 Mbps; measure file size and the decoded-frame mean difference at 8 and 12
  Mbps and pick the lower one that holds the 1080p quality.*
- *Hypothesis: 4K is 3–5× slower overall* because rasterising (already 20–45ms/frame at 1080p)
  scales with pixels. Measure on a real day in a real window and headless. If it is much
  slower than the episode itself, say so in the UI next to the choice (e.g. "slower, larger
  file") — do not hide it.
- Memory: a 4K canvas is 33MB of RGBA; check there is no per-frame allocation that makes a long
  day balloon, and that `VideoFrame`s are closed.
- The MP4 muxer: `tkhd`/`avc1` width and height must carry 3840×2160; `mp4.js` refuses files
  over 4GB (32-bit `stco`) — check a long 4K day stays well under, or switch to `co64` if not.
- UI: a small choice (select or two-option toggle) beside Make video on each day row; the
  choice may be remembered with `getPref`/`setPref` (a per-viewer preference, like the karaoke
  speed). Filename carries the resolution when it is 4K. Screenshot at 1536×718.

## What must not break

- 1080p output identical in settings to today (codec, bitrate, scale).
- The whole suite green; `sh run-live-video.sh` extended to make a short 4K file and check its
  dimensions and a decoded frame.
- No model calls; nothing written to the season.

## Record

Measured numbers for both resolutions on the same day: wall time, speed ratio, ms/frame split
(render / rasterise / encode), file size, decoded-frame difference. Update
`docs/design/video.md`; open items to `docs/design/still-to-build.md`.
