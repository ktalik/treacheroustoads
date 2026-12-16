// The day video's soundtrack (iteration 70): Konrad's music, one track after
// another in alphabetical order and round again, with one bubble pop at the
// moment each spoken line's bubble appears.
//
// Offline, like the pictures: nothing plays. The tracks are decoded with
// `decodeAudioData`, mixed in JavaScript a second at a time at the running
// position of the looped playlist, and encoded with WebCodecs' `AudioEncoder`
// as AAC-LC, which `mp4.js` wraps as a second track. The video only ever needs
// the *times* of the lines — the timeline the frames are drawn from — so the
// whole soundtrack can be made while the frames are, and is (see `record.js`).
//
// Three decisions a reader would otherwise have to rediscover:
//
// - **The tracks are found by reading the folder's listing.** `assets/music/`
//   is gitignored (the files are Konrad's, and not ours to publish), so there is
//   no manifest to keep in step with it; `py -m http.server` answers a folder
//   with an HTML list of links, and the `.mp3`/`.ogg` ones are the playlist.
//   A server that answers anything else — PyCharm's, a 404 — means a video with
//   no music, said in one line, never a failure.
// - **One track decoded at a time.** A decoded four-minute track is ~90MB of
//   float samples and a day wants about seven of them, so the playlist is walked
//   as it plays and each track is let go when the next one starts.
// - **No compensation for encoder delay**, because there is none to compensate:
//   an impulse at sample *n* comes back out of the round trip at sample *n*
//   (measured, see `docs/design/video.md`). `tests/live-video.html` checks the
//   same in the finished file through Chrome's own MP4 demuxer.

import { AAC_FRAME } from './mp4.js';

export const AUDIO_CODEC = 'mp4a.40.2'; // AAC-LC
export const AUDIO_SAMPLE_RATE = 48000;
export const AUDIO_CHANNELS = 2;
export const AUDIO_BITRATE = 128_000;

/**
 * The levels, as linear gains. The music is a bed at -12 dB; the speech sound
 * is made at a peak of exactly 1 and played at 0.58 (-4.7 dB), the level the
 * recorded blip it replaced was brought up to, against the bed's RMS of
 * 0.03–0.07. The loudest sum the two can make (0.33 + 0.58) stays under full
 * scale, so nothing is clipped by construction; the clamp is a guard, and the
 * stats count it.
 */
export const MUSIC_GAIN = 0.25;
export const SPEECH_GAIN = 0.58;
/** The whole mix fades out over the video's last this-many milliseconds. */
export const FADE_OUT_MS = 2000;
/** How much is mixed and handed to the encoder at once. */
const BLOCK = AUDIO_SAMPLE_RATE;
const ENCODER_QUEUE = 4;
/** A file request that fails outright is tried this many times, waiting a little longer each time. */
const FETCH_ATTEMPTS = 4;
const FETCH_RETRY_MS = 1000;

const APP_ROOT = new URL('../../', import.meta.url);
export const MUSIC_FOLDER = 'assets/music/';

/**
 * The speech sound's shape. A bubble rings at a pitch set by its size, and the
 * pitch rises as it reaches the surface and shrinks; so the pop is one sine
 * sweeping from `fromHz` to `toHz` over `ms`, reaching full strength in
 * `attackMs` and dying away with a time constant of `decayMs`.
 */
export const BUBBLE = Object.freeze({ fromHz: 450, toHz: 1400, ms: 60, attackMs: 2, decayMs: 15 });
/** The pop's last this-many milliseconds are ramped to zero, so it ends without a click. */
const BUBBLE_TAIL_MS = 5;

/**
 * The speech sound, made rather than loaded: `[left, right]` at `sampleRate`,
 * the same samples in both, peaking at exactly 1. Pure.
 */
export function bubbleSound(sampleRate = AUDIO_SAMPLE_RATE, shape = BUBBLE) {
  const { fromHz, toHz, ms, attackMs, decayMs } = shape;
  const length = Math.max(1, Math.round(ms * sampleRate / 1000));
  const sweep = (toHz - fromHz) / (length / sampleRate);
  const tail = Math.max(1, BUBBLE_TAIL_MS * sampleRate / 1000);
  const wave = new Float32Array(length);
  let peak = 0;
  for (let i = 0; i < length; i += 1) {
    const t = i / sampleRate;
    const phase = 2 * Math.PI * (fromHz * t + sweep * t * t / 2);
    const attack = attackMs > 0 ? Math.min(1, t * 1000 / attackMs) : 1;
    const envelope = attack * Math.exp(-t * 1000 / decayMs) * Math.min(1, (length - i) / tail);
    wave[i] = Math.sin(phase) * envelope;
    peak = Math.max(peak, Math.abs(wave[i]));
  }
  if (peak > 0) for (let i = 0; i < length; i += 1) wave[i] /= peak;
  return [wave, wave];
}

/**
 * Alphabetical, as a person reads it: `localeCompare` in English, case and
 * accents ignored, digits as numbers ("Track 2" before "Track 10"). Plain
 * code-unit order is the tie-break, so the order is total and the same on
 * every machine.
 */
export function compareTrackNames(a, b) {
  return a.localeCompare(b, 'en', { sensitivity: 'base', numeric: true }) || (a < b ? -1 : a > b ? 1 : 0);
}

/**
 * The playlist in a directory listing: every link to an `.mp3` or `.ogg`
 * straight inside the folder, decoded and sorted. Pure.
 */
export function trackNamesFromListing(html) {
  const names = new Set();
  for (const [, href] of String(html ?? '').matchAll(/href\s*=\s*"([^"]*)"/gi)) {
    let name;
    try { name = decodeURIComponent(href); } catch { continue; }
    // Only a file in this folder: no parent, no subfolder, no other origin.
    if (/[/\\?#]/.test(name) || name.startsWith('.')) continue;
    if (/\.(mp3|ogg)$/i.test(name)) names.add(name);
  }
  return [...names].sort(compareTrackNames);
}

/**
 * When the speech sound plays, in ms: the start of every segment whose beat
 * shows a **spoken** bubble (`segment.speech`, set by the player from its own
 * `bubbleKind` — an act bubble is narration and a card is a thought). A title
 * card or a boat card is never speech, so it is silent. Pure.
 */
export function speechStarts(timeline) {
  return timeline.segments.filter((segment) => segment.speech && segment.start < timeline.total)
    .map((segment) => segment.start);
}

export function msToSamples(ms) {
  return Math.round(ms * AUDIO_SAMPLE_RATE / 1000);
}

/**
 * Adds the speech sound into one block of the mix wherever it overlaps.
 * `starts` are sample positions, sorted; `from` is the block's first sample.
 * Pure: exported for `tests/index.html`.
 */
export function addSpeech(left, right, from, starts, sound, gain = SPEECH_GAIN) {
  if (!sound) return 0;
  const [soundLeft, soundRight] = sound;
  const length = soundLeft.length;
  const to = from + left.length;
  let placed = 0;
  for (const start of starts) {
    if (start >= to) break;
    if (start + length <= from) continue;
    const begin = Math.max(start, from);
    const end = Math.min(start + length, to);
    for (let at = begin; at < end; at += 1) {
      left[at - from] += soundLeft[at - start] * gain;
      right[at - from] += soundRight[at - start] * gain;
    }
    placed += 1;
  }
  return placed;
}

/**
 * The fade at the very end and the clamp to full scale, in place. Returns how
 * many samples had to be clamped. Pure.
 */
export function finishBlock(left, right, from, total, fadeSamples = msToSamples(FADE_OUT_MS)) {
  let clamped = 0;
  const fadeFrom = total - fadeSamples;
  for (let i = 0; i < left.length; i += 1) {
    const at = from + i;
    const fade = at >= fadeFrom ? Math.max(0, (total - at) / fadeSamples) : 1;
    for (const channel of [left, right]) {
      let value = channel[i] * fade;
      if (value > 1) { value = 1; clamped += 1; } else if (value < -1) { value = -1; clamped += 1; }
      channel[i] = value;
    }
  }
  return clamped;
}

/**
 * What the screen calls a track (iteration 71): its file name without its last
 * extension, and nothing else changed — "Simon Swerwer - Whip Vine.ogg" is
 * "Simon Swerwer - Whip Vine", and "A.B - C.mp3" keeps "A.B - C". Pure.
 */
export function trackTitle(name) {
  const text = String(name ?? '');
  const dot = text.lastIndexOf('.');
  return dot > 0 ? text.slice(0, dot) : text;
}

/**
 * When each track plays, in ms: the tracks as the mix actually played them —
 * `[{name, samples}]` in order, a skipped file already left out — laid end to
 * end from zero, the last one cut at the end of the video and anything after it
 * dropped. `[{name, title, start, end}]`. Pure.
 *
 * It is the mix's own arithmetic read back rather than a second plan of it:
 * the mix puts each track straight after the one before, at the sample where
 * it ran out, so the sums here are exactly where the music changes.
 */
export function trackSchedule(played, totalMs) {
  const entries = [];
  let at = 0;
  for (const { name, samples } of played ?? []) {
    const start = at * 1000 / AUDIO_SAMPLE_RATE;
    at += samples;
    if (!(start < totalMs)) break;
    entries.push({ name, title: trackTitle(name), start, end: Math.min(totalMs, at * 1000 / AUDIO_SAMPLE_RATE) });
  }
  return entries;
}

/**
 * The running record of which track started when, shared by the mix (which
 * writes it as it decodes each track) and the frames (which draw its name).
 *
 * **Read as it is written, not planned up front.** A track's start is known
 * the moment the one before it is decoded, and the mix runs about ten times
 * faster than the frames, so the frames almost never wait — only at the very
 * start, for the listing and the first track. Knowing the schedule before the
 * first frame would mean decoding every track twice (once for its length),
 * and a second decode is a second chance for a file to fail differently.
 *
 * `until(ms)` resolves once every track that starts at or before `ms` is
 * known, or once the mix has finished (or failed, or been cancelled) and there
 * is nothing more to know.
 */
export function trackLog(totalMs) {
  const played = [];
  let knownSamples = 0;
  let done = false;
  let waiting = [];
  const wake = () => {
    const list = waiting;
    waiting = [];
    for (const resolve of list) resolve();
  };
  const knownMs = () => knownSamples * 1000 / AUDIO_SAMPLE_RATE;
  return {
    played,
    add(name, samples) {
      played.push({ name, samples });
      knownSamples += samples;
      wake();
    },
    finish() {
      done = true;
      wake();
    },
    get done() { return done; },
    entries() { return trackSchedule(played, totalMs); },
    async until(ms) {
      // A track starting exactly at `knownMs()` is the next one to be decoded,
      // so "every start at or before `ms`" needs `knownMs()` strictly past it.
      while (!done && !(knownMs() > ms)) await new Promise((resolve) => waiting.push(resolve));
    },
  };
}

function stereo(buffer) {
  const left = buffer.getChannelData(0);
  return [left, buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left];
}

/**
 * The looped playlist, read a block at a time. Decodes a track when the
 * previous one runs out and lets go of it when the next one starts. A track
 * that will not load or decode is skipped and remembered; if a whole round of
 * the list produced nothing, the rest of the video has no music.
 */
function playlist(names, { load, decode, skipped, why = [], onPlay = () => {}, onEnd = () => {} }) {
  let index = -1;
  let current = null;
  let position = 0;
  let failedInARow = 0;
  const used = [];
  return {
    used,
    async read(left, right) {
      let filled = 0;
      while (filled < left.length && names.length) {
        if (!current || position >= current[0].length) {
          if (failedInARow >= names.length) { onEnd(); return; }
          index = (index + 1) % names.length;
          current = null;
          position = 0;
          const name = names[index];
          try {
            const buffer = await decode(await load(MUSIC_FOLDER + encodeURIComponent(name)));
            if (!buffer.length) throw new Error('empty');
            current = stereo(buffer);
            failedInARow = 0;
            used.push(name);
            onPlay(name, current[0].length);
          } catch (error) {
            if (error?.name === 'AbortError') throw error;
            failedInARow += 1;
            why.push(`${name}: ${error?.name ?? 'Error'}: ${error?.message ?? error}`);
            if (!skipped.includes(name)) skipped.push(name);
            continue;
          }
        }
        const take = Math.min(left.length - filled, current[0].length - position);
        for (let i = 0; i < take; i += 1) {
          left[filled + i] = current[0][position + i] * MUSIC_GAIN;
          right[filled + i] = current[1][position + i] * MUSIC_GAIN;
        }
        filled += take;
        position += take;
      }
    },
  };
}

function abortError() {
  return new DOMException('The video was cancelled.', 'AbortError');
}

/** Whether this browser can encode the soundtrack. */
export async function audioSupport() {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined'
    || typeof OfflineAudioContext === 'undefined') return false;
  try {
    const answer = await AudioEncoder.isConfigSupported(encoderConfig());
    return Boolean(answer.supported);
  } catch {
    return false;
  }
}

function encoderConfig() {
  return {
    codec: AUDIO_CODEC, sampleRate: AUDIO_SAMPLE_RATE, numberOfChannels: AUDIO_CHANNELS, bitrate: AUDIO_BITRATE,
  };
}

/** The one line the finished video says about its sound, or null when there is nothing to say. */
export function soundtrackNote({ supported = true, found = 0, skipped = [] } = {}) {
  if (!supported) return 'The video is silent: this browser cannot encode AAC audio.';
  const parts = [];
  const names = skipped.map((name) => `“${name}”`).join(', ');
  if (!found) parts.push(`No music: there are no .mp3 or .ogg files in ${MUSIC_FOLDER}.`);
  else if (skipped.length >= found) parts.push(`No music: none of the files in ${MUSIC_FOLDER} would play (${names}).`);
  else if (skipped.length) parts.push(`Skipped ${names}, which would not play.`);
  return parts.join(' ') || null;
}

/**
 * Makes the soundtrack for a video `totalMs` long, with the speech sound at
 * each of `speechMs`.
 *
 * @returns {Promise<{audio: ?object, note: ?string, stats: object}>} `audio` is
 *   what `mp4Parts` takes, or null for a silent file.
 *
 * `tracks` is a `trackLog`: each track is written to it the moment the mix
 * starts playing it, and it is finished however this ends, so the frames that
 * draw the track's name (iteration 71) can never be left waiting.
 */
export async function makeSoundtrack({
  totalMs, speechMs = [], signal = null, fetchAsset = (url) => fetch(url), root = APP_ROOT, tracks = null,
}) {
  // Whatever happens below — a silent file, a failure, a cancel — the frames
  // waiting on the track log are released: the log says what was played.
  try {
    return await mixSoundtrack({ totalMs, speechMs, signal, fetchAsset, root, tracks });
  } finally {
    tracks?.finish();
  }
}

async function mixSoundtrack({ totalMs, speechMs, signal, fetchAsset, root, tracks }) {
  const startedAt = performance.now();
  const stats = {
    tracks: [], skipped: [], why: [], retries: [], speech: 0, peak: 0, clamped: 0, frames: 0, bytes: 0, ms: 0,
  };
  if (!(await audioSupport())) {
    return { audio: null, note: soundtrackNote({ supported: false }), stats };
  }
  // A request that fails outright is tried again before its track is skipped.
  // Measured: a second video made in the same page lost its first four tracks
  // to `TypeError: Failed to fetch` and then fetched the fifth, with nothing
  // wrong with the files — a transient refusal is not a track that will not
  // play. A status (404) or a decoding error is final.
  const load = async (path, as = 'arrayBuffer') => {
    for (let attempt = 1; ; attempt += 1) {
      if (signal?.aborted) throw abortError();
      let response = null;
      try {
        response = await fetchAsset(new URL(path, root).href);
        if (response.ok) return await response[as]();
      } catch (error) {
        if (attempt >= FETCH_ATTEMPTS) throw error;
        stats.retries.push(`${decodeURIComponent(path)}: ${error?.name}: ${error?.message}`);
        await new Promise((resolve) => setTimeout(resolve, FETCH_RETRY_MS * attempt));
        continue;
      }
      throw new Error(`${path}: ${response.status}`);
    }
  };
  // `decodeAudioData` resamples to the context's rate, so every track arrives
  // at 48kHz whatever it was made at (all eleven are 48kHz already).
  const context = new OfflineAudioContext(AUDIO_CHANNELS, 1, AUDIO_SAMPLE_RATE);
  const decode = (bytes) => context.decodeAudioData(bytes);

  let names = [];
  try {
    names = trackNamesFromListing(await load(MUSIC_FOLDER, 'text'));
  } catch (error) {
    // No folder (a 404), or a server that lists none: no music, said in the note.
    if (error?.name === 'AbortError') throw error;
  }
  const sound = bubbleSound();

  const total = msToSamples(totalMs);
  const starts = speechMs.map(msToSamples).sort((a, b) => a - b);
  const music = playlist(names, {
    load, decode, skipped: stats.skipped, why: stats.why,
    onPlay: (name, samples) => tracks?.add(name, samples),
    onEnd: () => tracks?.finish(),
  });
  if (!names.length) tracks?.finish();

  const frames = [];
  let asc = null;
  let encodeError = null;
  const encoder = new AudioEncoder({
    output: (chunk, metadata) => {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      frames.push(data);
      if (metadata?.decoderConfig?.description) {
        const raw = metadata.decoderConfig.description;
        asc = raw instanceof ArrayBuffer
          ? new Uint8Array(raw.slice(0))
          : new Uint8Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
      }
    },
    error: (error) => { encodeError = error; },
  });
  encoder.configure(encoderConfig());
  try {
    for (let from = 0; from < total; from += BLOCK) {
      if (signal?.aborted) throw abortError();
      if (encodeError) throw encodeError;
      const count = Math.min(BLOCK, total - from);
      const planes = new Float32Array(count * 2);
      const left = planes.subarray(0, count);
      const right = planes.subarray(count);
      await music.read(left, right);
      addSpeech(left, right, from, starts, sound);
      stats.clamped += finishBlock(left, right, from, total);
      for (let i = 0; i < planes.length; i += 1) stats.peak = Math.max(stats.peak, Math.abs(planes[i]));
      encoder.encode(new AudioData({
        format: 'f32-planar', sampleRate: AUDIO_SAMPLE_RATE, numberOfFrames: count,
        numberOfChannels: AUDIO_CHANNELS, timestamp: Math.round(from * 1e6 / AUDIO_SAMPLE_RATE), data: planes,
      }));
      // Waited on with the `dequeue` event, never a timer: a hidden window
      // throttles timers to one a minute (the video's own lesson, iteration 68).
      while (encoder.encodeQueueSize > ENCODER_QUEUE && !encodeError) {
        await new Promise((resolve) => encoder.addEventListener('dequeue', resolve, { once: true }));
      }
    }
    await encoder.flush();
    if (encodeError) throw encodeError;
  } finally {
    if (encoder.state !== 'closed') encoder.close();
  }
  if (!asc) throw new Error('The audio encoder gave no AAC configuration, so the soundtrack cannot be written.');
  // The encoder pads its last frame out to `AAC_FRAME`; anything past the
  // frames that cover the video would make the sound outlast the picture.
  frames.length = Math.min(frames.length, Math.ceil(total / AAC_FRAME));
  stats.tracks = music.used;
  stats.frames = frames.length;
  stats.bytes = frames.reduce((sum, frame) => sum + frame.byteLength, 0);
  stats.ms = performance.now() - startedAt;
  stats.speech = starts.filter((start) => start < total).length;
  // Where each one was put, in ms, for `tests/live-video.html` to find it again.
  stats.speechMs = speechMs.filter((ms) => msToSamples(ms) < total);
  const note = soundtrackNote({ found: names.length, skipped: stats.skipped });
  return {
    audio: {
      sampleRate: AUDIO_SAMPLE_RATE, channels: AUDIO_CHANNELS, bitrate: AUDIO_BITRATE, asc, frames,
    },
    note,
    stats,
  };
}
