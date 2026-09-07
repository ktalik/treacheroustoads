// The emotions a player or Molly can show (PROJECT.md 1.16).
//
// Shared vocabulary: the action schema in `sim/agents.js` offers exactly this
// list, `sim/engine.js` validates against it, and `world/iso.js` draws a face
// for every one of them. Adding an id here without adding a face there is a
// test failure, not a silent blank bubble.
//
// The six the spec names come first; the rest are the invented ones it asks for.

export const EMOTIONS = [
  'happy',
  'sad',
  'surprised',
  'smiling',
  'angry',
  'confused',
  'suspicious',
  'thoughtful',
  'amused',
  'nervous',
  'relieved',
  'smug',
];

const KNOWN = new Set(EMOTIONS);

/** The id if it is one we can draw, otherwise null. Model answers go through here. */
export function normalizeEmotion(value) {
  if (typeof value !== 'string') return null;
  const id = value.trim().toLowerCase();
  return KNOWN.has(id) ? id : null;
}

/**
 * How an emotion reads in the log and in the transcript other models are shown.
 * One phrasing for all of them: the face is the information, and "looks angry"
 * survives being read back by a model far better than a literary flourish.
 */
export function emotionLine(name, emotion) {
  return `${name} looks ${emotion}.`;
}
