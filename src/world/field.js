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
import { s, project, depth } from './iso.js';
import { slotByDepth } from './stage.js';
import { SPOTLIGHT_COLOR } from './palette.js';

/**
 * How long one label is up, at 1× playback, in ms.
 *
 * Konrad's number, and `t` is measured in labels rather than in whole
 * sequences: `end(scene)` is the item **count**, so `t` runs `0..n` and this
 * stays "one label" however many props the competition put out.
 */
export const LABEL_MS = 3000;

// ------------------------------------------------- the ring round the prop
//
// A label arriving quietly at the bottom of a wide field is easy to miss, which
// is what 4.6a says: circle the item in yellow, pulse the circle twice, and let
// it go before the next label arrives.
//
// **The pulse is a pure function of the label's own progress.** That is the rule
// 2.36 arrived at for the touching hand — "the timing has to be the walk's
// timing, and a second clock would drift away from it" — and it decides the
// whole implementation here. A CSS keyframe would run on a clock of its own,
// ignore the karaoke speed slider, and start again every time the stage is
// rebuilt, which is the trap that has now caught six animations in this project.
// `ringPose(p)` takes how far through *this* label's window the sequence has
// got and returns a scale and an opacity; `paintField` turns those into an `r`
// and an `opacity` on one circle. It is the shape 2.50 preferred to a freshness
// key: the frame answers "is this arriving?" on its own, so a re-render lands
// the ring exactly where it had got to with nothing to keep in sync.

/** How many times the ring swells and falls back, from the point itself. */
export const RING_PULSES = 2;

/**
 * How much of one label's window the ring lives in.
 *
 * "…and then disappear" — so both pulses are over with a third of the label's
 * three seconds left, and the name is alone on the field before the next prop
 * takes over. The ring is a fraction of the window rather than a duration of
 * its own, which keeps it on the speed slider like everything else in the
 * player.
 */
export const RING_WINDOW = 0.66;

/** The last part of the ring's own window, over which it fades out. */
export const RING_FADE = 0.22;

/**
 * The unscaled radius, and where its centre sits above the prop's feet.
 *
 * **One radius for every kind, not one per glyph.** Sizing it from the item
 * would mean measuring the drawing, and a glyph is a handful of `<path>`s whose
 * bounding box needs a layout — `paintField` runs against a *detached* `svg`
 * (`renderStage` paints the ceremony in before wrapping it in `.stage-frame`),
 * where `getBBox` is zeroes. The alternative, a radius per kind, is a second
 * catalogue beside `itemShapes` that can silently drift out of step with it.
 * So: one radius that clears the largest glyph, measured rather than guessed —
 * `tests/ui.html` walks all twelve kinds in a real layout and asserts the ring
 * at its *smallest* still contains each one.
 *
 * The glyphs run from `y = -27` (the banner's flag) to `y = +4.5` (every item's
 * shadow ellipse) and 29 units across (the rope's curl and the plank), so the
 * centre is the height that balances the tallest against the widest: at
 * `y = -11` the worst reach is 21.6 and moving it either way makes one of those
 * two worse. `RING_R * RING_MIN_SCALE` is 24.7, so the trough of the pulse
 * clears the largest glyph by three units.
 */
export const RING_R = 26;
export const RING_CY = -11;

/** The trough and the peak of the pulse, as multiples of `RING_R`. */
export const RING_MIN_SCALE = 0.95;
export const RING_MAX_SCALE = 1.3;

const TAU = Math.PI * 2;

/**
 * The ring's shape at `p`, how far through one label's window the sequence is.
 *
 * `null` once the pulses are done, which is what draws no ring at all.
 *
 * The wave is `(1 - cos)/2` over `RING_PULSES` periods, so it leaves and
 * returns to the trough exactly twice: two maxima, at a quarter and three
 * quarters of the ring's window, and nothing left over at the end. A sine would
 * start the ring half-grown and end it half-grown, which is one and a half
 * pulses however it is described.
 *
 * It **fades** over the last `RING_FADE` of its window rather than being cut
 * off: the wave has already brought it back to its smallest by then, so the ring
 * dies at its dimmest and its smallest instead of a bright circle blinking out.
 * Opacity is the only thing that fade touches — the scale stays the wave's, so
 * the two pulses are still two whole pulses.
 *
 * @param {number} p  0 at the moment the label appears, 1 when the next arrives
 * @returns {?{scale: number, opacity: number}}
 */
export function ringPose(p) {
  const u = (Number(p) || 0) / RING_WINDOW;
  if (u < 0 || u >= 1) return null;
  const wave = (1 - Math.cos(TAU * RING_PULSES * u)) / 2;
  const scale = RING_MIN_SCALE + (RING_MAX_SCALE - RING_MIN_SCALE) * wave;
  const opacity = u <= 1 - RING_FADE ? 1 : Math.max(0, (1 - u) / RING_FADE);
  return { scale, opacity };
}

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
  // Where each drawn prop stands, so the ring can be put round it (4.6a). The
  // tile coordinates rather than the screen ones, because `fieldFrame` is the
  // one place the two meet and everything on this stage projects there.
  const drawn = new Map(
    (built.items ?? [])
      .filter((entry) => entry.focus && !entry.holderId)
      .map((entry) => [entry.id, entry]),
  );
  const labels = data.items
    .filter((item) => drawn.has(item.id))
    .map((item) => ({ ...item, x: drawn.get(item.id).x, y: drawn.get(item.id).y }));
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
  const at = Number(t) || 0;
  const index = Math.max(0, Math.min(labels.length - 1, Math.floor(at)));
  const label = labels[index];
  // How far through *this* label's own window we are. `t` counts labels, so it
  // is the fractional part — clamped, so the frames past the end of the
  // sequence hold the last label with no ring rather than pulsing again.
  const pose = ringPose(Math.max(0, Math.min(1, at - index)));
  const spot = project(label.x, label.y);
  return {
    index,
    shown: label.id,
    ids: labels.map((one) => one.id),
    // Screen geometry, so `paint` has nothing to work out. The depth is the
    // prop's own key for an item on the ground (`renderScene` uses `0.2`), which
    // puts the ring in the painter's stack beside the thing it is pointing at
    // rather than over everybody's heads.
    ring: pose && {
      cx: spot.sx,
      cy: spot.sy + RING_CY,
      r: RING_R * pose.scale,
      scale: pose.scale,
      opacity: pose.opacity,
      depth: depth(label.x, label.y, 0.2),
    },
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
  paintRing(svg, frame.ring);
}

/**
 * The yellow ring round whichever prop is being named (4.6a).
 *
 * One node, brought in and taken away by the frame — there is nothing to
 * remember between frames and nothing to keep in sync, so a stage rebuilt by
 * the wait ticker comes back with the ring exactly where the pulse had got to
 * rather than starting it again.
 *
 * **Stroke, never fill.** A filled disc would cover the prop the ring exists to
 * point at, and this stage is stroke-first everywhere except a frog's eyes and
 * its belly patch. The colour is a presentation attribute for the same reason
 * those two are (see `iso.js`): it must not be something a stylesheet rule can
 * inherit its way past.
 *
 * `slotByDepth` puts it in the painter's stack at the prop's own depth, so it
 * sorts with the thing it circles — and, being below the `.iso-labels` layer,
 * always behind the name it is drawing attention to.
 */
function paintRing(svg, ring) {
  const existing = svg.querySelector('.iso-item-ring');
  if (!ring) {
    existing?.remove();
    return;
  }
  const node = existing ?? s('circle', {
    class: 'iso-item-ring', fill: 'none', stroke: SPOTLIGHT_COLOR,
  });
  node.setAttribute('cx', ring.cx.toFixed(1));
  node.setAttribute('cy', ring.cy.toFixed(1));
  node.setAttribute('r', ring.r.toFixed(1));
  node.setAttribute('opacity', ring.opacity.toFixed(3));
  // Only when it has actually moved: re-slotting is a DOM move, and this runs
  // twenty times a second.
  if (node.dataset.depth !== String(ring.depth)) slotByDepth(svg, node, ring.depth);
}
