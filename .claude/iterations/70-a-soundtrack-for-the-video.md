# Iteration 70 — a soundtrack for the day video

**Status: done.** Not a `PROJECT.md` point: Konrad asked in conversation (2026-09-29), after
iterations 68 (section 20, Videos) and 69 (4K). Chromium only. Design reference:
`docs/design/video.md`, "The soundtrack".

## The request, verbatim

> when rendering the video, play the mp3 and ogg files audio, from the assets/music folder,
> inside the rendered video, one after another, in loop if needed. when a player or hist is
> speaking, play the sound from assets/sounds/bubble_4.wav file

("hist" is "host".) His answers to the follow-ups: **one speech sound per line**, when the bubble
appears; **music in alphabetical order**, looping back to the first; **no sound on title cards or
boat cards**. The day player in the browser stays silent.

## What was built

- **`src/video/audio.js`** (new): `trackNamesFromListing` (the playlist from `py -m http.server`'s
  HTML listing of `assets/music/`, `.mp3`/`.ogg` only, sorted by `compareTrackNames` —
  `localeCompare(…, 'en', {sensitivity: 'base', numeric: true})`, code-unit order as tie-break);
  `speechStarts(timeline)`; `addSpeech` and `finishBlock` (the mix: speech sound per block, 2s fade
  at the end, clamp); `playlist()` (decodes one track at a time, loops, skips and names a track that
  will not play); `soundtrackNote` (the one line the status says); `makeSoundtrack` (decode with
  `OfflineAudioContext.decodeAudioData` at 48kHz, mix a second at a time, encode with WebCodecs
  `AudioEncoder` as AAC-LC `mp4a.40.2`, 48kHz stereo, 128 kbps). A file request that fails outright
  is retried (four attempts, 1–3s apart) before its track is skipped.
- **`src/video/mp4.js`**: `mp4Parts({…, audio})` — optional. Without it the file is byte for byte
  iteration 69's (asserted). With it: track 2 (`tkhd` volume 1.0, `mdhd` at 48000, `hdlr soun`,
  `smhd`, `stsd`→`mp4a`→`esds` carrying the encoder's AudioSpecificConfig, one `stts` run of 1024,
  `stsz`, `stsc`, `stco`, no `stss`), `mvhd` next track 3 and the longer track's duration, the AAC
  frames after the video's in `mdat`, the 4GB guard counting both. `esdsBox` and `AAC_FRAME`
  exported.
- **`src/views/day.js`**: each film segment carries `speech: thought === null &&
  bubbleKind(beat) === 'speech'` — the player's own predicate, no second definition.
- **`src/video/record.js`**: `makeSoundtrack` starts before the first frame (it needs only the
  timeline) and is awaited after the last; its length is the video *track's*
  (`frameAtOrAfter(total) * FRAME_MS`). A cancelled or failed film stops it. `soundtrack: false`
  makes a silent file (measuring). `stats.sound`, `stats.soundNote`, `stats.soundWaitMs`.
- **`src/views/season.js`**: the done line gains the soundtrack's note ("No music: …", "Skipped
  “…”, which would not play.") after the file's own sentence.
- **`assets/sounds/bubble_4.wav`** committed (the feature depends on it). **`/assets/music/`**
  added to `.gitignore`, exactly as in the main tree; no music file is committed.
- Tests: `tests/index.html` +17 (the listing and its order, speech placing, the mix arithmetic,
  levels under full scale, the note's sentences, the second track's boxes read back by hand, the
  video track unchanged but for its chunk offset, a silent file byte-identical); `tests/ui.html` +3
  (**every** segment of a filmed day rendered, and `speech` true exactly when the frame shows
  `.iso-bubble:not(.is-act)`; no title card or thought card carries it; the done line with a note).
  `tests/live-video.html`: `fetch` lets the soundtrack's own files through and throws on anything
  else; a `checkSound` on both passes (below); `&sound=0`.

## Measured

**Codec support** (Chrome 154, this machine, `AudioEncoder.isConfigSupported`, 48k and 44.1k
stereo): `mp4a.40.2` (AAC-LC) yes, `mp4a.40.5` (HE-AAC) yes, `opus` yes, `flac` no, `mp3` no.
AAC-LC was used; no fallback was needed. The AudioSpecificConfig handed back is `11 90` (AAC-LC,
48kHz, stereo).

**The listing parses**: `py -m http.server` answers `GET /assets/music/` with `<a href="Simon%20
Swerwer%20-%20Bonecrafter.mp3">…` for all eleven files.

**The files**: all eleven decode to 48kHz stereo, 170–261s each, 0.8–1.5s to decode each;
decoded peaks up to **1.309** (ZTIQ — lossy decodes overshoot full scale), RMS 0.137–0.288. Every
track starts at exactly 0 and ends within 6·10⁻⁴ of it, so joining them back to back cannot click;
no crossfade. `bubble_4.wav` is 48kHz stereo, 40ms, **peak 0.165, RMS 0.052** — recorded quiet.

**Priming / A/V sync**: an impulse at sample *n* comes out of the `AudioEncoder`→`AudioDecoder`
round trip at sample *n* (tested at 600, 1100, 2000, 10000, 30000, 50000, 140000; the one at 100 is
lost — the first ~500 samples of a stream are the codec's cold start). 48000 samples in give 47
frames (48128), no extra frame on flush. **Decision: no `edts`/`elst`, no shift.** Confirmed on the
finished files through Chrome's own MP4 demuxer (`decodeAudioData` on the whole MP4): the speech
sound found at **all 88 lines at a lag of 0 samples** (searched ±480), normalised correlation
0.83–1.00 (median 0.97), loudness rising a median 4.2× over the 100ms before.

**At a title card**: best correlation with the speech sound at any of the 10 title cards **0.11**;
music alone in the middle of their holds RMS 0.023–0.102 (median 0.063). Last 20ms of the day:
RMS 0.0001 (the fade).

**Duration**: sound 1438.869s against picture 1438.867s (one AAC frame is 0.0213s).

**Levels**: `MUSIC_GAIN` 0.25 (-12 dB), `SPEECH_GAIN` 3.5 (+10.9 dB). Why: the music is the bed and
the blip must sit clearly over it, but the blip as recorded (0.165) is under the bed's own loud
passages even at -12 dB (0.33). At 3.5 it peaks ~0.58 against a bed RMS of 0.02–0.10; the worst
sum the files can make, 1.309 × 0.25 + 0.165 × 3.5 = 0.90, is under full scale, so nothing clips
by construction. Measured on the day: **peak 0.758, 0 samples clamped** (0.65–0.79 over every run).
**Not listened to** — no speaker here; Konrad to judge.

**Cost** (same 6-player, 4-action dry-run day, 1438.8s of episode, 6674 frames drawn; real window,
GPU, back to back):

| run | wall without sound | wall with | added | file without | file with | added | heap peak |
|---|---|---|---|---|---|---|---|
| 1080p | 368.2s | 372.7s | **+4.5s (+1.2%)** | 88.69MB | 112.51MB | **+23.8MB** | 185 → 225MB |
| 4K | 599.0s | 620.3s | **+21.3s (+3.6%)** | 294.10MB | 317.45MB | **+23.4MB** | 363 → 396MB |

The soundtrack is 33–37s of its own work (decode, mix, encode), all of it while the frames are
drawn: it was waited for **0.00s** after the last frame in every run. 23.57MB is 67447 AAC frames at
128 kbps. Headless, 1080p made the whole day in 717–734s with sound (iteration 69 measured 576–659s
without, on a machine shared with other agents; the window runs above are the comparison to trust).

**Suite** (`TT_PORT=8797 sh run-tests.sh`): index 1220, sim 321, ui 797, game 156, estimate 57,
storage 239 — all PASS, 2790 checks (+17 index, +3 ui).
**`sh run-live-video.sh`** (headless, whole day at 1080p then 30s at 4K): **PASS, 66 checks**.
The four `--headful` measurement runs: PASS 33 / 23 / 33 / 23 checks (with / without sound).

## Decisions

- **Speech sound = a spoken bubble, from `bubbleKind`.** An act bubble (narration), a thought
  card, a title card and a boat card make no sound. **A boat card rides the first line of its
  boat**, a player speaking; the line keeps its sound — the card itself is what is silent. That is
  one reading of "no sound on boat cards"; the other is one line in `film.segments()`.
- **AAC-LC 128 kbps**, not 160: a music bed under a video, and a quarter of a 1080p file already.
- **One chunk per track, not interleaved.** The file is played from disk; the video track's boxes
  stay what they were but for their chunk offset.
- **Made concurrently with the frames**, awaited at the end — which is why it adds only 1–4%.
- **As long as the video track** (on the 30fps grid), not the timeline.
- **A failed fetch is retried; a 404 or an undecodable file is skipped and named.** An empty or
  missing folder is a video with no music and one line saying so.

## Where the plan was wrong

- **"A whole-episode OfflineAudioContext is too big; mix in chunks."** Right, and the bigger cost
  was the *decoded tracks*: ~90MB of float PCM each, and a day plays seven. So tracks are decoded
  one at a time as the playlist reaches them, not up front (all eleven up front would be ~900MB).
- **"Mind the encoder's priming samples; an `edts` may be needed."** There are none to mind: Chrome's
  WebCodecs AAC encoder here puts sample *n* out at sample *n*, and the finished file lines up to
  the sample through Chrome's demuxer. No `edts`.
- **"Music at -12 dB and the blip at full scale."** The blip at "full scale" (gain 1) is its
  recorded 0.165 — quieter than the music's loud passages at -12 dB. It needed +10.9 dB.
- **"Audio decode + mix + encode should be cheap."** Cheap in wall time only because it runs
  alongside the frames (1–4% added); it is ~35s of work on its own.
- **"The audio runs for exactly the video's duration."** Not the timeline's duration: the video
  track rounds up to the 30fps grid, and a soundtrack cut to the timeline came out exactly one AAC
  frame short — the live page's first run failed on it (and on Chrome's decoded duration, the same
  cause). It is the track's length now.
- **"Title cards get no sound … Molly's line on a boat card."** A boat card has no line of Molly's;
  it is the first line of a boat, spoken by a player (1 of the 2 boat cards on the measured day).
- **Not in the plan: a second video in one page lost its first tracks.** The live page's second
  pass (4K, after the 1080p day) got `TypeError: Failed to fetch` on the first four or five tracks,
  then fetched the next one; a fresh page fetching the same files three times over never failed.
  Cause not established (it followed the page decoding a whole day's audio, so memory pressure is
  the guess). The loader retries now, and one retry after 1s recovered it every time it was seen.
- **Not in the plan: editing a running shell script breaks it.** A comment added to
  `run-live-video.sh` while it ran made `sh` execute half a line ("e: command not found") and the
  run was lost. Written into `video.md`.

## Konrad to check by ear

1. Make a video of a day in Chrome and play it in the Windows player (Films & TV / Media Player):
   **there is sound**, the music starts with "Bonecrafter" and runs through the folder
   alphabetically, and the file plays through to the end.
2. **The bubble sound lands with the bubble** — as the speech bubble appears, not before or after.
   Measured at 0 samples in Chrome; the OS player is the untested half.
3. **The balance**: is the blip clearly audible over the music, and is the music too loud or too
   soft? (`MUSIC_GAIN`, `SPEECH_GAIN` in `src/video/audio.js`.)
4. **No sound on a title card**, no sound on an act ("Hazel picks up the rope.") or a thought card;
   the first line of boat two **does** make the sound — say if the boat card should silence it.
5. The track changes are clean (no click) and the end fades out over two seconds.
