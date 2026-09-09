// The field names itself, one prop at a time (`PROJECT.md` section 4 point 6).
//
// When the competition's equipment goes out, `layOutEquipment` appends one
// visible line — "Waiting on the field: the long rope, the tall post." — with
// every item's id in `objectIds` and the full records in `detail.placed`. The
// stage focuses all of them, so `renderScene` used to draw **every** label at
// once and hold them up for the whole beat. Konrad liked the idea and asked for
// the sequence instead: each label alone for three seconds, then the next, then
// on with the episode.
//
// That is a *continuous thing painted across one beat*, which is exactly what
// the ceremony registry is for (2.36–2.40) — as against the inner-thought cards
// (2.41), which are playhead positions you step through with the arrow keys. A
// label is not somewhere the playhead can stop.
//
// Three things it inherits from the four animations before it, unchanged:
//
//   - **Derived, never stored.** `detail.placed` has been written since
//     milestone 1, so every day already on disk animates without being
//     regenerated. Nothing about the sequence reaches the episode, a scene, a
//     beat or a caption.
//   - **`paint` moves nodes, it never re-renders.** A render per frame would
//     restart the karaoke, the emotion pop and the chart. The labels are
//     already on the stage; this only shows and hides them.
//   - **Three seconds is `durationMs`, not a wait.** `startAnim` divides it by
//     `karaokeSpeed()`, so the speed slider governs the sequence the way it
//     governs every other duration in the player.
//
// The one thing it does *not* inherit is a constant `maxEnd`: see below.

import { isInvisible } from '../sim/logs.js';

/**
 * How long one label is up, at 1× playback, in ms.
 *
 * Konrad's number, and `t` is measured in labels rather than in whole
 * sequences: `end(scene)` is the item **count**, so `t` runs `0..n` and this
 * stays "one label" however many props the competition put out.
 */
export const LABEL_MS = 3000;

/**
 * What the field is naming at the beat `entryId`, or null.
 *
 * One beat wide, and the marker is the payload the engine has always written:
 * `detail.placed`, the item records the player already replays the field from
 * (`itemsUpTo`). There is nothing new on the log for this, which is why a day
 * generated months ago gets the sequence.
 *
 * **What hides the Pond Shield is deliberately not in `placed`** — `conceals`
 * is stripped there because the log is something the user reads — and nothing
 * here may put it back or label a prop differently for holding it.
 *
 * @returns {?{key: string, items: Array<{id: string, name: string}>, count: number}}
 */
export function fieldFor(entries, entryId) {
  const target = (entries ?? []).find((entry) => entry.id === entryId);
  if (!target || isInvisible(target.roomId)) return null;
  const placed = target.detail?.placed;
  if (!Array.isArray(placed) || !placed.length) return null;
  const items = placed
    .filter((item) => item && item.id && item.name)
    .map((item) => ({ id: item.id, name: item.name }));
  if (!items.length) return null;
  return { key: `field:${target.id}`, items, count: items.length };
}

/**
 * Which labels this stage actually drew, in the order they were laid out.
 *
 * `renderScene` labels a focused item that nobody is carrying, so the drawn set
 * can be narrower than `detail.placed` — a prop already in somebody's hands, or
 * a room that is not this one. The sequence walks what is on screen; `maxEnd`
 * is the bound over what might be.
 */
export function fieldScene(built, data) {
  const drawn = new Set(
    (built.items ?? [])
      .filter((entry) => entry.focus && !entry.holderId)
      .map((entry) => entry.id),
  );
  const labels = data.items.filter((item) => drawn.has(item.id));
  return labels.length ? { labels } : null;
}

/** One unit of `t` per label, so the sequence lasts `n * LABEL_MS` at 1×. */
export function fieldEnd(scene) {
  return scene.labels.length;
}

/**
 * Which label is up at `t`.
 *
 * `t` counts labels, so `Math.floor` is the whole of it. The last one is
 * clamped rather than dropped: `t` reaches exactly `n` on the final frame, and
 * ending on an unlabelled field would read as the sequence failing rather than
 * finishing.
 */
export function fieldFrame(t, { labels }) {
  const index = Math.max(0, Math.min(labels.length - 1, Math.floor(Number(t) || 0)));
  return {
    index,
    shown: labels[index].id,
    ids: labels.map((label) => label.id),
  };
}

/**
 * Shows one already-rendered label and hides the rest.
 *
 * One at a time, the previous going as the next arrives — which is what "show
 * text label of each item for 3 seconds, one item after another" asks for, and
 * the opposite of what the field did before, which was all of them up at once
 * for the whole beat.
 *
 * The nodes are found by `data-item`, stamped by `renderScene` for exactly this
 * reason, the way `data-occupant` makes a frog addressable to `moveOccupant`
 * (2.36). Hiding is `display`, not `opacity`: a label at zero opacity is still
 * a hit target and still in the accessibility tree, and this is a label rather
 * than a fade.
 */
export function paintField(svg, frame) {
  for (const id of frame.ids) {
    const node = svg.querySelector(`.iso-item-label[data-item="${id}"]`);
    if (!node) continue;
    if (id === frame.shown) node.removeAttribute('display');
    else node.setAttribute('display', 'none');
  }
}
