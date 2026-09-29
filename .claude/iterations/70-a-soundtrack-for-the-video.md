# Iteration 70 — a soundtrack for the day video

**Status: plan.** The implementing agent rewrites this into a record, with a **"Where the plan
was wrong"** section. Contradicting the plan with a measurement is a success.

Builds on iteration 68 (section 20, Videos) and 69 (4K option) — **start from a master that
has 69 merged**; both touch `src/video/record.js` and `src/video/mp4.js`.

## The request, verbatim (Konrad, in conversation, 2026-09-29)

> when rendering the video, play the mp3 and ogg files audio, from the assets/music folder,
> inside the rendered video, one after another, in loop if needed. when a player or hist is
> speaking, play the sound from assets/sounds/bubble_4.wav file

("hist" is "host" — Molly.) Answers to two follow-up questions:

- **The speech sound plays once per line**: one `bubble_4.wav` when a speech bubble appears,
  then silence while it reads out. Not per word, not looped.
- **Music in alphabetical order** of file name, same order every video, looping back to the
  first track when the list runs out.

Video only — the day player in the browser stays silent (not asked for).

## Facts checked before this plan

- `assets/music/` holds 11 files (4 `.mp3`, 7 `.ogg`, "Simon Swerwer - …", 3.7–9.9MB each).
  **It is gitignored** (`/assets/music/` in `.gitignore`), so a worktree does not have it: copy
  the files in from the main checkout to work and test, and **never commit them**. The app
  cannot rely on a hard-coded list either — see "discovering the tracks".
- `assets/sounds/bubble_4.wav` (8KB) is untracked, not ignored — Konrad's file; committing it is
  fine and probably right, since the feature depends on it. Say which you did.
- The game has no audio anywhere today.

## Design, with hypotheses marked

### Discovering the tracks
No manifest exists and the folder is ignored. *Hypothesis:* `py -m http.server` answers
`GET assets/music/` with an HTML directory listing; parse the `href`s ending in `.mp3`/`.ogg`,
decode the names, sort alphabetically (state the collation — `localeCompare` with a fixed
locale, or plain code-unit order; pick one and test it). An empty or missing folder means a
video with **no music**, said in one line in the status, not a failure. A file that fails to
decode is skipped and named.

### Placing the sound
- **When a line is spoken**: from the timeline iteration 68 compiled (`src/video/timeline.js`),
  the start time of every beat whose bubble is a **spoken** one — players and Molly. Reuse the
  player's own predicate (`bubbleKind`, 2.29), never a second definition: an **act** bubble is
  narration and gets no sound; captions, moves, emotes get none. **Title cards get no sound**
  (Konrad, 2026-09-29): Molly's line on a phase title card (5.1) or a boat card is silent,
  even though she speaks it to camera.
- A card (inner thought) is not speech: no sound.
- One sound per line, at the moment the bubble appears.

### Mixing, offline and in chunks
- Decode every track and the wav with `AudioContext.decodeAudioData` (or `OfflineAudioContext`)
  — decoding is offline, nothing plays.
- *Hypothesis:* a whole-episode `OfflineAudioContext` (20+ minutes stereo 48kHz ≈ 460MB of
  float PCM) is too big; mix in JS **in chunks** (e.g. 1s at a time): music at its running
  position across the concatenated, looped playlist, plus every bubble sound overlapping the
  chunk. Resample to one rate if the files differ (decodeAudioData already resamples to the
  context's rate — verify). Measure memory.
- Levels: music as a bed under the blips. *Hypothesis:* music at about -12 dB (gain 0.25) and
  the blip at full scale is a sensible starting point; clamp the sum to [-1, 1]. Listen to a
  sample (or at least measure peak/RMS) and record the levels chosen. A short fade (e.g. 1–2s)
  at the very end of the video; tracks join back to back as asked (no crossfade unless there is
  a click — say what you found).
- The audio runs for exactly the video's duration.

### Encoding and muxing
- **WebCodecs `AudioEncoder`, AAC-LC (`mp4a.40.2`)**, 48kHz stereo, ~128–160 kbps.
  *Hypothesis to verify first:* Chrome on this machine supports AAC encoding via
  `AudioEncoder.isConfigSupported`. If it does not, Opus in MP4 is the fallback candidate —
  but check the Windows player plays it before choosing it, and report either way rather than
  shipping a file that plays silently.
- `mp4.js` gains a second `trak`: `hdlr soun`, `smhd`, `stsd`→`mp4a`→`esds` (with the
  AudioSpecificConfig the encoder hands back as `decoderConfig.description`), its own `stts`,
  `stsz`, `stsc`, `stco`, timescale = sample rate. Every AAC frame is 1024 samples. Mind the
  encoder's priming samples (an `edts`/`elst` to trim them keeps A/V in sync — measure the
  offset and decide). Interleaving: one chunk per track is valid; interleaved chunks play
  better when streamed — pick and say why. Keep the >4GB guard (and `co64` if 69 added it).
- Byte-structure tests for the new boxes in `tests/index.html`; the live page
  (`run-live-video.sh`) checks the file has two tracks, the audio duration matches the video
  within one AAC frame, and a decoded audio sample is non-silent where a bubble should be and
  where only music is.

### Cost
Audio decode + mix + encode should be cheap next to rasterising frames. Measure it: wall time
added to a 1080p and a 4K video of the same dry-run day, and file size added.

## What must not break

- A video with no music folder still works (silent bed, bubbles only).
- 1080p and 4K from 69 unchanged apart from the added audio track.
- The day player stays silent; nothing written to the season; no model calls.
- Whole suite green; `run-live-video.sh` extended and passing.

## Record

Levels chosen, sync offset measured, codec support found, time and size added at both
resolutions. Update `docs/design/video.md` and
`docs/design/still-to-build.md`.
