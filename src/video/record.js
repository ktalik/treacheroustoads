// A day, filmed (section 20): the episode rendered frame by frame at a virtual
// clock, encoded with WebCodecs and wrapped in an MP4.
//
// "Quick, but plays at normal speed" rules out recording the screen: anything
// that captures a live player runs in real time by construction. So nothing
// here *plays*. The view is asked what the stage looks like at a given moment
// of the episode, that picture is drawn and encoded with that moment as its
// timestamp, and time in the file is decoupled from the time spent making it.
//
// **The lever that makes it quick is not drawing what does not change.** A day
// is mostly still: a word lights every half second or so and nothing else
// moves. A frame is drawn when the playhead moves (a new line, card or word)
// and at `FPS` only while something is animating — a ceremony, an entrance, the
// silence label's blink. Everything in between is one sample held for as long
// as it lasts, which MP4's variable sample durations say directly.
//
// Nothing here calls a model or writes to the store: it reads a day that is
// already generated. The only requests it makes are for the soundtrack's own
// files — the listing of `assets/music/`, the tracks, and the speech sound
// (iteration 70), all from the app's own origin. `tests/live-video.html` holds
// that with `fetch` stubbed to throw on anything else.

import { el } from '../dom.js';
import { getSeason, getDay } from '../store.js';
import { dayView } from '../views/day.js';
import { compileTimeline, truncateTimeline, positionAt, nextChange, frameAtOrAfter, positionKey, FRAME_MS } from './timeline.js';
import { appStylesheet, bakeAnimations, bakeScroll, frameSvg, loadSvg } from './raster.js';
import { mp4Parts, msToTicks } from './mp4.js';
import { makeSoundtrack, speechStarts, trackLog } from './audio.js';
import { nowPlayingAt, titleMotion, titleCorner, drawNowPlaying } from './nowplaying.js';

/**
 * The frame is laid out at this size in CSS pixels — 16:9, so the file plays
 * full-frame anywhere — and drawn at `VIDEO_SCALE` times it, 1920 × 1080.
 *
 * Laid out small and drawn large rather than laid out at 1080p: every overlay
 * on the stage is sized in `px` and `rem` against the owner's ~1536 × 718
 * window (see `docs/design/player-view.md`), and at a 1920-pixel-wide layout
 * the cards and charts would be small islands in a big stage. At 1280 × 720 the
 * stage frame is about the shape the player gives it, and the drawing is
 * vector all the way to the canvas, so the scale costs no sharpness.
 */
export const VIDEO_WIDTH = 1280;
export const VIDEO_HEIGHT = 720;
export const VIDEO_SCALE = 1.5;
/** A key frame at least this often, so the file can be scrubbed. */
export const KEY_EVERY_MS = 2000;
export const VIDEO_BITRATE = 3_000_000;
/**
 * Baseline profile first, because it has no B-frames and `mp4.js` writes no
 * `ctts`. Level 4.2 is the smallest that holds 1080p at 30fps. The others are
 * only tried if a browser offers no Baseline encoder; their output is checked
 * for reordering and refused rather than written wrongly.
 */
export const CODECS = ['avc1.42002a', 'avc1.4d002a', 'avc1.64002a'];

/**
 * The two sizes a video can be made at (iteration 69). The *layout* is the
 * same 1280 × 720 for both — only the drawing is scaled — so the overlays keep
 * their proportions and 4K is the same picture, sharper.
 *
 * 1080p is the default and its numbers are exactly iteration 68's. 4K needs
 * level 5.1: Chrome refuses Baseline 4.2 (`avc1.42002a`) at 3840 × 2160
 * outright; Baseline stays first for the same no-B-frames reason. Its bitrate
 * was measured rather than scaled — see `docs/design/video.md`.
 */
export const RESOLUTIONS = Object.freeze({
  '1080p': Object.freeze({
    id: '1080p', label: '1080p', scale: VIDEO_SCALE, bitrate: VIDEO_BITRATE, codecs: CODECS,
  }),
  '4k': Object.freeze({
    id: '4k', label: '4K', scale: 3, bitrate: 10_000_000,
    codecs: ['avc1.420033', 'avc1.4d0033', 'avc1.640033'],
  }),
});
export const DEFAULT_RESOLUTION = '1080p';

/** The preset for an id; anything unknown is the default. */
export function resolutionOf(id) {
  return RESOLUTIONS[id] ?? RESOLUTIONS[DEFAULT_RESOLUTION];
}

const ENCODER_QUEUE = 4;

function encoderConfig(codec, preset, bitrate = preset.bitrate) {
  return {
    codec,
    width: VIDEO_WIDTH * preset.scale,
    height: VIDEO_HEIGHT * preset.scale,
    bitrate,
    framerate: 30,
    avc: { format: 'avc' },
  };
}

/**
 * Whether this browser can make an MP4 at all, and with what — or, when it
 * cannot, a sentence saying so (the register of 6.5: information, not a fault).
 *
 * **Chromium is the target, and the only one verified.** Konrad films in
 * Chrome, so no other browser is special-cased: one that lacks WebCodecs or an
 * H.264 encoder is simply told it is not supported.
 */
export const UNSUPPORTED = 'This browser cannot make an MP4 (it offers no H.264 video encoder to web '
  + 'pages). Videos are made in Chrome or another Chromium browser.';

/** A browser that encodes H.264 but not at this size (4K wants level 5.1). */
export function unsupportedSize(preset) {
  return `This browser cannot make an MP4 at ${preset.label} (${VIDEO_WIDTH * preset.scale} × `
    + `${VIDEO_HEIGHT * preset.scale}). Make it at 1080p instead.`;
}

export async function videoSupport({ resolution = DEFAULT_RESOLUTION } = {}) {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    return { ok: false, reason: UNSUPPORTED };
  }
  const preset = resolutionOf(resolution);
  for (const codec of preset.codecs) {
    try {
      const answer = await VideoEncoder.isConfigSupported(encoderConfig(codec, preset));
      if (answer.supported) return { ok: true, codec };
    } catch { /* try the next */ }
  }
  return { ok: false, reason: preset.id === DEFAULT_RESOLUTION ? UNSUPPORTED : unsupportedSize(preset) };
}

/**
 * A file name for a day's video: the season's name, made safe for a file
 * system. A 4K file says so, so the two sizes of one day do not collide in a
 * downloads folder; 1080p keeps iteration 68's name.
 */
export function videoFileName(season, dayNumber, resolution = DEFAULT_RESOLUTION) {
  const name = String(season?.name ?? 'Season').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ').trim() || 'Season';
  const preset = resolutionOf(resolution);
  const suffix = preset.id === DEFAULT_RESOLUTION ? '' : ` (${preset.label})`;
  return `${name} - Day ${dayNumber}${suffix}.mp4`;
}

/** Whether a day has an episode to film. */
export function canFilm(day) {
  return Boolean(day) && (day.scenes ?? []).some((scene) => (scene.beats ?? []).length > 0);
}

/**
 * Resolves when the encoder takes a frame off its queue.
 *
 * **An event, never a timer.** The first version polled with
 * `setTimeout(…, 2)`, and in a window the browser considers hidden — a
 * background tab, or a minimised one — chained timers are throttled, after
 * five minutes to one wake-up a minute (Chrome's intensive throttling). A
 * video that was 90% made stalled at five frames a minute for exactly that
 * reason. Every other wait in the loop is already an event (an image
 * decoding, the encoder's output), so this makes the whole loop immune.
 * The timer is kept only for an encoder with no `dequeue` event.
 */
function dequeued(encoder) {
  return new Promise((resolve) => {
    if ('ondequeue' in encoder) {
      encoder.addEventListener('dequeue', () => resolve(), { once: true });
    } else {
      setTimeout(resolve, 4);
    }
  });
}

function abortError() {
  return new DOMException('The video was cancelled.', 'AbortError');
}

/**
 * Films one day.
 *
 * @param {object} options
 * @param {string} options.seasonId
 * @param {number|string} options.dayNumber
 * @param {(progress: {done: number, frames: number, mediaMs: number, totalMs: number}) => void} [options.onProgress]
 * @param {AbortSignal} [options.signal]
 * @param {string} [options.resolution]  `'1080p'` (the default) or `'4k'`
 * @param {number} [options.bitrate]  measurement hook: overrides the preset's bitrate
 * @param {number} [options.untilMs]  test hook: film only the episode's first `untilMs`
 * @param {boolean} [options.soundtrack]  false makes a silent file (measuring; and
 *   a browser with no AAC encoder gets one anyway, said in `stats.soundNote`)
 * @param {boolean} [options.titles]  false leaves the track's name off the
 *   picture (iteration 71; measuring what it costs)
 * @returns {Promise<{blob: Blob, name: string, stats: object}>}
 */
export async function recordDay({
  seasonId, dayNumber, onProgress = () => {}, signal = null, resolution = DEFAULT_RESOLUTION,
  inspect = null, bitrate = null, untilMs = null, soundtrack = true, titles = true,
}) {
  const preset = resolutionOf(resolution);
  const { scale } = preset;
  const season = getSeason(seasonId);
  const day = season ? getDay(seasonId, dayNumber) : null;
  if (!canFilm(day)) throw new Error('This day has no episode yet, so there is nothing to film.');
  const support = await videoSupport({ resolution: preset.id });
  if (!support.ok) throw new Error(support.reason);
  const startedAt = performance.now();

  const host = el('div', {
    class: 'video-film',
    // Laid out, never seen: `display: none` would leave nothing to measure and
    // the roster, the card's scroll and the addressee's frame all measure.
    style: `position:fixed;left:-100000px;top:0;width:${VIDEO_WIDTH}px;height:${VIDEO_HEIGHT}px;`
      + 'pointer-events:none;',
    'aria-hidden': 'true',
  });
  document.body.append(host);
  const view = dayView({ params: { seasonId, dayNumber: String(dayNumber) }, film: true });
  const film = view.film;

  const canvas = document.createElement('canvas');
  canvas.width = VIDEO_WIDTH * scale;
  canvas.height = VIDEO_HEIGHT * scale;
  const context = canvas.getContext('2d');
  const css = appStylesheet();
  const rootFontSize = getComputedStyle(document.documentElement).fontSize;
  // The stage's own face, for the track's name (iteration 71).
  const fontFamily = getComputedStyle(host).fontFamily;

  const chunks = [];
  let description = null;
  let encodeError = null;
  const encoder = new VideoEncoder({
    output: (chunk, metadata) => {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      chunks.push({ data, key: chunk.type === 'key', timestamp: chunk.timestamp });
      if (metadata?.decoderConfig?.description) {
        const raw = metadata.decoderConfig.description;
        description = raw instanceof ArrayBuffer
          ? new Uint8Array(raw.slice(0))
          : new Uint8Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
      }
    },
    error: (error) => { encodeError = error; },
  });
  encoder.configure(encoderConfig(support.codec, preset, bitrate ?? preset.bitrate));

  const timeline = truncateTimeline(compileTimeline(film.segments()), untilMs);
  const stats = {
    codec: support.codec, resolution: preset.id, bitrate: bitrate ?? preset.bitrate,
    width: canvas.width, height: canvas.height,
    mediaMs: timeline.total, nominalFrames: frameAtOrAfter(timeline.total),
    frames: 0, renderMs: 0, rasterMs: 0, encodeWaitMs: 0, encodeMs: 0,
    // Iteration 71: how many times the stage was rendered, how many samples
    // showed the track's name, how many samples reused the stage picture before
    // them (a name fading over a still stage), and how long the frames waited
    // to learn when a track starts.
    stageDraws: 0, titleSamples: 0, reusedFrames: 0, titleWaitMs: 0,
  };
  const durations = [];
  const timestamps = [];

  // The soundtrack needs only the timeline, so it is made while the frames are
  // (iteration 70): decoding and encoding happen off this thread, and the
  // mixing is a second of samples at a time between them. Its failure is kept
  // and rethrown after the frames, never left as an unhandled rejection.
  // A cancelled or failed film stops it too.
  const soundStop = new AbortController();
  signal?.addEventListener('abort', () => soundStop.abort(), { once: true });
  // As long as the video *track*, which ends on the 30fps grid and so runs a
  // few ms past the timeline: cut to the timeline, the sound came up a whole
  // AAC frame short of the picture.
  const soundMs = Math.max(1, frameAtOrAfter(timeline.total)) * FRAME_MS;
  // Which track starts when: written by the mix as it plays each one, read by
  // the frames to put its name on screen (iteration 71). No soundtrack, no names.
  const tracks = soundtrack ? trackLog(soundMs) : null;
  const sound = soundtrack
    ? makeSoundtrack({
      totalMs: soundMs,
      speechMs: speechStarts(timeline),
      signal: soundStop.signal,
      tracks,
    })
      .then((made) => ({ made }), (error) => ({ error }))
    : null;

  let filmed = false;
  try {
    let frameIndex = 0;
    let lastKeyAt = -Infinity;
    const lastFrame = Math.max(1, frameAtOrAfter(timeline.total));
    // The stage's picture, and the frame index it holds until (exclusive).
    let stage = null;
    while (frameIndex < lastFrame) {
      if (signal?.aborted) throw abortError();
      if (encodeError) throw encodeError;
      const t = frameIndex * FRAME_MS;
      const position = positionAt(timeline, t);
      const key = positionKey(position);

      if (!stage || frameIndex >= stage.until) {
        const renderStart = performance.now();
        const frame = film.frame(position, t);
        host.replaceChildren(frame);
        film.settle(frame);
        const motion = bakeAnimations(frame, { now: t, arrivals: film.arrivals() });
        bakeScroll(frame);
        const svgText = frameSvg(frame, {
          width: VIDEO_WIDTH, height: VIDEO_HEIGHT, scale, css, host, rootFontSize,
        });
        stats.renderMs += performance.now() - renderStart;

        // Drawn every `FRAME_MS` while anything moves, and otherwise held until
        // the playhead next moves. A ceremony on the registry is asked
        // separately, because it paints by moving nodes rather than by CSS and
        // so `bakeAnimations` cannot see it.
        const moving = motion.forever || motion.motionUntil > t || film.ceremonyUntil() > t;
        let until = frameIndex + 1;
        if (!moving) {
          until = Math.max(until, frameAtOrAfter(nextChange(timeline, t)));
        }

        const rasterStart = performance.now();
        const image = await loadSvg(svgText);
        stats.rasterMs += performance.now() - rasterStart;
        stage = { image, until: Math.min(until, lastFrame), frame, corner: titleCorner(frame) };
        stats.stageDraws += 1;
      } else {
        // Only the track's name is changing (iteration 71): the stage is the
        // picture it was, so it is neither rendered nor rasterised again.
        stats.reusedFrames += 1;
      }
      let next = stage.until;

      // The track's name (iteration 71), drawn over the stage at the film's own
      // time. While it fades every frame is drawn; while it holds, or when there
      // is none, the sample lasts as long as the stage's does or until the name
      // next starts to change, whichever is sooner.
      let title = null;
      if (tracks && titles) {
        const waitStart = performance.now();
        await tracks.until(next * FRAME_MS);
        stats.titleWaitMs += performance.now() - waitStart;
        const entries = tracks.entries();
        const change = titleMotion(entries, t);
        next = change.moving ? frameIndex + 1
          : Math.min(next, Math.max(frameIndex + 1, frameAtOrAfter(change.next)));
        title = nowPlayingAt(entries, t);
      }
      next = Math.min(next, lastFrame);

      context.drawImage(stage.image, 0, 0, canvas.width, canvas.height);
      if (title) {
        drawNowPlaying(context, {
          title: title.title, opacity: title.opacity, scale, width: VIDEO_WIDTH, height: VIDEO_HEIGHT,
          fontFamily, corner: stage.corner,
        });
        stats.titleSamples += 1;
      }
      // A test hook: `tests/live-video.html` looks at the canvas itself, which is
      // the only way to tell a drawing fault from a decoding one.
      // `stageImage` is the picture under the track's name, for telling the two apart.
      if (inspect) {
        await inspect(canvas, t, {
          position, frame: stage.frame, totalMs: timeline.total, title, stageImage: stage.image,
        });
      }

      const duration = (next - frameIndex) * FRAME_MS;
      const timestamp = Math.round(t * 1000);
      const encodeStart = performance.now();
      const videoFrame = new VideoFrame(canvas, { timestamp, duration: Math.round(duration * 1000) });
      const keyFrame = t - lastKeyAt >= KEY_EVERY_MS;
      if (keyFrame) lastKeyAt = t;
      encoder.encode(videoFrame, { keyFrame });
      videoFrame.close();
      stats.encodeMs += performance.now() - encodeStart;
      durations.push(duration);
      timestamps.push(timestamp);
      stats.frames += 1;

      const waitStart = performance.now();
      while (encoder.encodeQueueSize > ENCODER_QUEUE && !encodeError) {
        await dequeued(encoder);
      }
      stats.encodeWaitMs += performance.now() - waitStart;

      frameIndex = next;
      onProgress({
        done: Math.min(1, (frameIndex * FRAME_MS) / timeline.total),
        frames: stats.frames, mediaMs: frameIndex * FRAME_MS, totalMs: timeline.total, key, stats,
      });
    }
    await encoder.flush();
    if (encodeError) throw encodeError;
    filmed = true;
  } finally {
    if (!filmed) soundStop.abort();
    if (encoder.state !== 'closed') encoder.close();
    view.dispatchEvent(new Event('view:teardown'));
    host.remove();
  }

  if (chunks.length !== durations.length) {
    throw new Error(`The encoder returned ${chunks.length} frames for ${durations.length} drawn.`);
  }
  // Baseline has no B-frames; if an encoder reordered anyway, a file without
  // `ctts` would play its frames in the wrong order, so refuse it.
  if (chunks.some((chunk, index) => chunk.timestamp !== timestamps[index])) {
    throw new Error('The encoder returned frames out of order, which this app cannot write into an MP4.');
  }
  if (!description) throw new Error('The encoder gave no H.264 configuration, so the MP4 cannot be written.');

  let audio = null;
  if (sound) {
    const soundWaitStart = performance.now();
    const { made, error } = await sound;
    stats.soundWaitMs = performance.now() - soundWaitStart;
    if (error) throw error;
    audio = made.audio;
    stats.soundNote = made.note;
    stats.sound = made.stats;
  }
  // When each track's name was up (iteration 71), for `tests/live-video.html`.
  stats.titles = tracks ? tracks.entries() : [];

  const parts = mp4Parts({
    width: canvas.width,
    height: canvas.height,
    avcC: description,
    audio,
    samples: chunks.map((chunk, index) => ({ data: chunk.data, key: chunk.key, ticks: msToTicks(durations[index]) })),
  });
  const blob = new Blob(parts, { type: 'video/mp4' });
  stats.wallMs = performance.now() - startedAt;
  stats.bytes = blob.size;
  return { blob, name: videoFileName(season, dayNumber, preset.id), stats };
}
