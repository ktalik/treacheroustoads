// A day's episode as a timeline (section 20): where the playhead is at any
// moment of the video, at 1×. Pure.
//
// The *durations* are never computed here. They come from the player itself —
// `dayView({film: true}).film.segments()` walks the playhead the way
// `advance()` does and asks `beatDuration` and `beatWordDurations` how long each
// position is held and when each word lights. This file only lays those end to
// end and looks things up in them, which is why the video and the player cannot
// disagree about pacing.

/** Frames a second while something on the stage is moving. */
export const FPS = 30;
export const FRAME_MS = 1000 / FPS;

/**
 * Lays the segments end to end.
 *
 * Each segment is `{cursor, beat, thought, duration, words}` as the player
 * reported it; this adds `start`, `end` and `wordStarts` — when each word is
 * lit, relative to the segment. Word 0 is lit from the start and word `i` from
 * the sum of the durations before it, which is the karaoke's own chain of
 * timeouts (`startKaraoke`: the wait before leaving a word is that word's own
 * duration).
 *
 * @returns {{segments: object[], total: number}}
 */
export function compileTimeline(segments) {
  let at = 0;
  const out = segments.map((segment) => {
    const words = segment.words ?? [];
    const wordStarts = [];
    let sum = 0;
    for (let index = 0; index < words.length; index += 1) {
      wordStarts.push(sum);
      sum += words[index];
    }
    const compiled = { ...segment, start: at, end: at + segment.duration, wordStarts };
    at += segment.duration;
    return compiled;
  });
  return { segments: out, total: at };
}

/**
 * The first `untilMs` of a timeline: the segments that start before it, the
 * last one cut short. A test hook (iteration 69) — `tests/live-video.html`
 * films only the opening of a day at 4K. A word timed past the cut is simply
 * never reached.
 */
export function truncateTimeline(timeline, untilMs) {
  if (!(untilMs > 0) || untilMs >= timeline.total) return timeline;
  const segments = timeline.segments
    .filter((segment) => segment.start < untilMs)
    .map((segment) => (segment.end > untilMs ? { ...segment, end: untilMs, duration: untilMs - segment.start } : segment));
  return { segments, total: untilMs };
}

/** Which word is lit `elapsed` ms into a segment. */
export function wordAt(wordStarts, elapsed) {
  let word = 0;
  // A line the karaoke never steps through (one word, or none) stays on word
  // 0, and so does this: the loop finds nothing past it.
  for (let index = 1; index < wordStarts.length; index += 1) {
    if (wordStarts[index] <= elapsed) word = index;
    else break;
  }
  return word;
}

/** The index of the segment holding time `t` (the last one for `t >= total`). */
export function segmentIndexAt(timeline, t) {
  const { segments } = timeline;
  let lo = 0;
  let hi = segments.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (segments[mid].start <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/**
 * Where the playhead is at time `t`: `{index, cursor, beat, thought, word,
 * elapsed}` — the arguments `film.frame()` takes, plus how far into its
 * segment `t` is.
 */
export function positionAt(timeline, t) {
  const index = segmentIndexAt(timeline, t);
  const segment = timeline.segments[index];
  const elapsed = Math.max(0, t - segment.start);
  return {
    index,
    cursor: segment.cursor,
    beat: segment.beat,
    thought: segment.thought,
    word: wordAt(segment.wordStarts, elapsed),
    elapsed,
  };
}

/**
 * The first moment after `t` at which the playhead moves — a new segment or a
 * new word — or the end of the video. Between two of these, and with nothing
 * animating, every frame is the same picture.
 */
export function nextChange(timeline, t) {
  const index = segmentIndexAt(timeline, t);
  const segment = timeline.segments[index];
  const elapsed = t - segment.start;
  for (const start of segment.wordStarts) {
    if (start > elapsed) return segment.start + start;
  }
  return Math.min(timeline.total, segment.end > t ? segment.end : timeline.total);
}

/** The frame index at or after time `t` on the `FPS` grid. */
export function frameAtOrAfter(t) {
  // The epsilon keeps a time that is a whole number of frames from being
  // pushed to the next one by floating-point dust.
  return Math.ceil(t / FRAME_MS - 1e-6);
}

/** A key for "the same position": two frames with equal keys and nothing moving are the same picture. */
export function positionKey(position) {
  return `${position.cursor}:${position.beat}:${position.thought ?? ''}:${position.word}`;
}
