// The ending screen (PROJECT.md 2.40): an endless spiral stair, turning, with a
// robed Molly standing still on it and the sealed envelope in her hand.
//
// It is the sixth entry on `ceremony.js`'s registry and the first one that does
// **not** paint over a room. Every animation before it — the choosing's circuit,
// the robed arrival, the sealing — moves nodes around a location with a floor,
// walls, furniture and occupants. The stair has none of those and cannot: it is
// endless, so it has no floor to stand on and no wall to end at. `locations.js`
// gives it `ground: 'void'`, no walls, no objects and `anchors: null`, so
// `renderScene` hands this module an empty frame and everything in the shot is
// drawn here.
//
// **The illusion, which is the whole of the module.** A spiral stair of `STEPS`
// treads to the revolution is *periodic*: turn the whole flight by one tread's
// angle and drop it by one tread's rise, and what you are looking at is
// identical to what you were looking at before. So the animation's period is one
// **step**, not one revolution:
//
//   - it loops with no seam at all — `stairFrame(t)` and
//     `stairFrame(t + 1/STEPS)` are byte-identical, not merely similar, and
//     `tests/index.html` asserts exactly that;
//   - which is what makes the stair endless rather than very long: there is no
//     top and no bottom to arrive at, because every step puts the picture back;
//   - and Molly is stationary because the stairs move under her. She is drawn at
//     one fixed point and never translated at all, which is what the point asks
//     for and is also the easy half.
//
// Two things follow from the periodicity and are worth stating, because they are
// the difference between an endless stair and a stair that slides off screen:
//
//   - **The drawn index range is fixed.** The geometry uses `t`'s position
//     *within* the current step (`stepPhase`), never `t` itself. Using `t`
//     directly would be the same picture for the first step and then a flight
//     descending 120px a revolution out of the bottom of the frame.
//   - **Both ends of the flight are off screen**, by `STAIR_REACH`. The step
//     that vanishes at the bottom of each period and the one that appears at the
//     top are the seam; they are simply not in the frame. `STAIR_REACH` is
//     therefore a floor rather than a taste, and `tests/index.html` checks the
//     arithmetic that puts it there.

import { el } from '../dom.js';
import { creditsList, measureRollEnd } from './credits.js';
import { isInvisible } from '../sim/logs.js';
import { slotByDepth } from './stage.js';
import { s, project, robe, envelope, TILE_HALF_W, TILE_HALF_H, UNIT_Z } from './iso.js';

const TAU = Math.PI * 2;

/** Treads to one revolution. */
export const STAIR_STEPS = 12;

/**
 * How far one tread rises, in tile-height units.
 *
 * This is the number the drawing lives or dies by, and it is not free: it has
 * to make the *rise of one revolution* match the *screen height of the flight's
 * own ellipse*. A revolution climbs `STEPS * RISE * UNIT_Z` screen units, and a
 * circle of radius `STAIR_R1` projects to an ellipse `2 * R1 * TILE_HALF_H * √2`
 * tall. When the climb is the larger of the two, each turn closes into a disc
 * with clear air above it and the drawing is three flying saucers on a pole —
 * which is what 0.5 gave. Matched, the turn arrives back at the front exactly
 * where the turn below it left off, and the flight is one continuous helix.
 * `tests/index.html` checks the match rather than the number.
 */
export const STAIR_RISE = 0.38;

/** The newel's radius, and the outer edge of a tread, in tiles. */
export const STAIR_R0 = 0.6;
export const STAIR_R1 = 2.5;

/**
 * The handrail, in tile-height units above the tread it stands on.
 *
 * 1 was a fence: at 20 screen units the balusters were as tall as the flight's
 * own rise per revolution is deep, and 45 of them closed the picture up.
 */
export const STAIR_RAIL_H = 0.62;

/**
 * How far the outer skirt hangs below its tread, in treads.
 *
 * A floor, not a taste, and the single change that turned the drawing from a
 * stack of flying saucers into a staircase. One tread's worth of skirt is ten
 * screen units, which hides nothing: the far side of each revolution showed
 * straight through the near side, so every turn read as a closed disc rather
 * than as a flight passing behind itself. At 2.2 treads the skirt is a
 * continuous opaque helical band that covers the two turns below it, which is
 * what a spiral stair's outer stringer actually does.
 */
export const STAIR_SKIRT = 2.2;

/**
 * Treads drawn above and below the walker, and how many of them at each end are
 * faded out.
 *
 * These two exist to hide the one place the periodicity shows. Over each period
 * both ends of the drawn range slide down by one tread and then snap back, so
 * *somewhere* a tread appears and a tread vanishes every step. Off screen that
 * costs nothing, and `renderScene` fits the viewBox to the 9×9 grid the location
 * declares, which is 143 screen units either side of the axis; a tread's nearest
 * corner hangs `STAIR_R1 * TILE_HALF_H * √2` — about 46 units — below its own
 * height, so the flight leaves the frame once `REACH * STAIR_RISE * UNIT_Z`
 * clears 189. `tests/index.html` checks that arithmetic rather than the number.
 *
 * But how much of the frame the viewBox actually covers depends on the shape of
 * the stage, and the log column beside it is **draggable**: a tall narrow stage
 * scales the viewBox by width and then overflows vertically, so "off screen"
 * is not a fixed distance. Hence the fade: the last `STAIR_FADE` treads at each
 * end ramp to nothing, so the flight ends in darkness rather than in mid air
 * wherever the frame happens to stop, and the tread that comes and goes each
 * period does it at opacity zero. The ramp is a function of the tread's
 * *position in the flight*, never of its index, or it would flicker.
 */
export const STAIR_REACH = 34;
export const STAIR_FADE = 5;

/** One revolution at 1× playback, in ms. Twelve treads, so about 1.7 a second. */
export const STAIR_MS = 7000;

/**
 * Revolutions the stair turns for before it comes to rest.
 *
 * Long enough to read the card over, and it is the last beat of the day, so
 * playback stops on it rather than moving on. It comes to rest rather than
 * turning for ever on purpose: a timer alive indefinitely on a screen nobody is
 * watching is worse than a still frame, and the beat can always be stepped onto
 * again. Three turns is 36 periods, and `t = 3` lands on `stepPhase` zero — so
 * the frame it stops on is exactly the frame it started from.
 */
export const STAIR_TURNS = 3;

/** One tread's share of a turn. */
export const STEP_ANGLE = TAU / STAIR_STEPS;

/**
 * Where the walker stands, as an angle about the axis.
 *
 * `π/4` is the *front* of the stair: `project` puts `sx ∝ (x - y)` and
 * `sy ∝ (x + y)`, so `x + y` is largest — nearest the camera — at 45°, and that
 * is also where `sx` is zero, which puts her dead centre of the frame. She
 * therefore stands in front of the whole flight and nothing is ever drawn over
 * her but the rail she has her hand on.
 */
export const STAIR_FRONT = Math.PI / 4;

/** The radius she walks at: the middle of a tread. */
const WALK_R = (STAIR_R0 + STAIR_R1) / 2;

/**
 * How the painter's stack sorts in this room, which is *not* `iso.depth`.
 *
 * `depth(x, y, z)` weights elevation at 0.01 — a tie-break for two things on one
 * tile, which is all any room has ever needed. A helix stacks 45 treads over the
 * same footprint, so elevation is the main term and its weight has to be the
 * real one. Two points project to the same place when `x - y` and
 * `(x + y) * TILE_HALF_H - z * UNIT_Z` both match, so along the camera ray
 * `x + y` and `z` move together at `UNIT_Z / TILE_HALF_H` — and nearer the camera
 * is larger in both.
 */
export const Z_DEPTH = UNIT_Z / TILE_HALF_H;

export function stairDepth(axis, r, theta, z) {
  return axis.x + axis.y + r * (Math.cos(theta) + Math.sin(theta)) + Z_DEPTH * z;
}

/** Where in the current tread the flight has got to, 0 to 1. */
export function stepPhase(t) {
  const u = Math.max(0, Number(t) || 0) * STAIR_STEPS;
  return u - Math.floor(u);
}

/**
 * What the ending is showing at the beat `entryId`, or null.
 *
 * One beat wide: the ending phase writes exactly one line and nothing else, so
 * there is nothing else for it to be. The marker is `detail.ending`, which
 * carries the day, the winner and the card's title — a beat cannot carry it,
 * because `toBeat()` drops `detail` (see CLAUDE.md), so this reads the log the
 * way every `for()` on the registry does.
 *
 * The text is the entry's own `text`: authored by `endingText()` in `engine.js`
 * and, above all, naming nobody. What is in the envelope is what the next
 * morning's breakfast exists to reveal.
 *
 * @returns {?{key: string, title: string, text: string, day: ?number, winner: ?string}}
 */
export function endingFor(entries, entryId) {
  const list = entries ?? [];
  const target = list.find((entry) => entry.id === entryId);
  if (!target || isInvisible(target.roomId)) return null;
  const ending = target.detail?.ending;
  if (!ending) return null;
  return {
    key: `ending:${target.id}`,
    title: ending.title ?? '',
    text: typeof target.text === 'string' ? target.text : '',
    day: ending.day ?? null,
    winner: ending.winner ?? null,
  };
}

/** The axis the flight turns about — declared by the location, like `walk`. */
export function stairScene(built, _data) {
  const axis = built?.location?.stair;
  if (!axis) return null;
  return { axis: { x: axis.x, y: axis.y } };
}

export function stairEnd() {
  return STAIR_TURNS;
}

const at = (axis, r, theta, z) => project(axis.x + r * Math.cos(theta), axis.y + r * Math.sin(theta), z);
const xy = (spot) => `${spot.sx.toFixed(1)},${spot.sy.toFixed(1)}`;

/**
 * The whole flight at `t`, as plain data.
 *
 * Pure, and the corners come out already projected: the periodicity this module
 * rests on is then a string comparison rather than a claim about geometry, which
 * is exactly what `tests/index.html` needs.
 */
export function stairFrame(t, { axis }) {
  const phase = stepPhase(t);
  const treads = [];

  for (let i = -STAIR_REACH; i <= STAIR_REACH; i += 1) {
    // The tread's own position in the flight. `phase` rather than `t`: the set
    // of treads must stay in the frame, and it does because the picture repeats
    // every whole step.
    const step = i - phase;
    const a0 = step * STEP_ANGLE;
    const a1 = (step + 1) * STEP_ANGLE;
    const z = step * STAIR_RISE;
    const mid = (a0 + a1) / 2;

    const inner0 = at(axis, STAIR_R0, a0, z);
    const outer0 = at(axis, STAIR_R1, a0, z);
    const outer1 = at(axis, STAIR_R1, a1, z);
    const inner1 = at(axis, STAIR_R0, a1, z);
    const under0 = at(axis, STAIR_R1, a0, z - STAIR_RISE * STAIR_SKIRT);
    const under1 = at(axis, STAIR_R1, a1, z - STAIR_RISE * STAIR_SKIRT);
    const rail0 = at(axis, STAIR_R1, a0, z + STAIR_RAIL_H);
    const rail1 = at(axis, STAIR_R1, a1, z + STAIR_RAIL_H);

    treads.push({
      i,
      depth: stairDepth(axis, WALK_R, mid, z),
      // Keyed on `step`, which slides continuously, so the tread that enters
      // the range at one end and leaves it at the other does so at zero.
      opacity: Math.min(1, Math.max(0, (STAIR_REACH - Math.abs(step)) / STAIR_FADE)),
      // The tread you walk on.
      top: `M ${xy(inner0)} L ${xy(outer0)} L ${xy(outer1)} L ${xy(inner1)} Z`,
      // The outer skin of the helix, hanging below the tread. This is the one
      // filled face, and it is what makes the flight solid rather than a stack
      // of floating tiles: without it the far side of the helix shows straight
      // through the near side. A second face across the radial edge — the riser
      // you would actually step up — was drawn here first and taken out again:
      // at 45 treads it filled the middle of the picture with crossing lines
      // and cost the flight its shape.
      riser: `M ${xy(outer0)} L ${xy(outer1)} L ${xy(under1)} L ${xy(under0)} Z`,
      // The rail, and the baluster holding it up. One chord a tread: a 12-gon
      // at this radius is 0.03 tiles off a true circle, which is a tenth of the
      // stroke it is drawn with.
      rail: `M ${xy(outer0)} L ${xy(rail0)} M ${xy(rail0)} L ${xy(rail1)}`,
    });
  }

  // The newel, spanning further than the flight so it has no visible end
  // either. Two lines rather than a solid column: this world is stroke-first,
  // and a filled column would have to be split front from back to sort against
  // 45 treads that pass on both sides of it.
  const half = STAIR_R0 * TILE_HALF_W * Math.SQRT2;
  const spine = project(axis.x, axis.y, 0);
  const reach = (STAIR_REACH + 3) * STAIR_RISE * UNIT_Z;

  // Fixed, every frame, for ever: the point says the stairs turn and she does
  // not. Her height is the middle of the range the tread under her sweeps
  // through as it passes, so the half-tread of slack is shared either side
  // rather than showing up as a step she is standing through.
  const hostZ = (STAIR_FRONT / STEP_ANGLE - 0.5) * STAIR_RISE;
  const host = {
    x: axis.x + WALK_R * Math.cos(STAIR_FRONT),
    y: axis.y + WALK_R * Math.sin(STAIR_FRONT),
    z: hostZ,
    depth: stairDepth(axis, WALK_R, STAIR_FRONT, hostZ),
  };

  return {
    phase,
    treads,
    newel: {
      left: `M ${(spine.sx - half).toFixed(1)},${(spine.sy - reach).toFixed(1)}`
        + ` L ${(spine.sx - half).toFixed(1)},${(spine.sy + reach).toFixed(1)}`,
      right: `M ${(spine.sx + half).toFixed(1)},${(spine.sy - reach).toFixed(1)}`
        + ` L ${(spine.sx + half).toFixed(1)},${(spine.sy + reach).toFixed(1)}`,
    },
    host,
    // Beside her, at her own depth. See `ENVELOPE_SIDE`.
    envelope: { x: host.x + ENVELOPE_SIDE, y: host.y - ENVELOPE_SIDE },
  };
}

/**
 * Paints one frame onto the (empty) stage.
 *
 * Everything in the shot belongs to this module, so it all lives in one
 * `.iso-stair` group: the newel, one node per tread, the robed Molly and the
 * envelope in her hand. The group is built once and only its attributes are
 * rewritten afterwards — the same discipline as every other `paint`, and it
 * matters more here than anywhere else, because there are 45 treads and this
 * runs thirty times a second.
 *
 * The children are re-ordered by depth, but **only when the order has actually
 * changed**: over one step the near treads overtake their neighbours a handful
 * of times, so most frames need no DOM moves at all.
 */
export function paintEnding(svg, frame) {
  const group = stairGroup(svg, frame.treads.length);

  group.newelLeft.setAttribute('d', frame.newel.left);
  group.newelRight.setAttribute('d', frame.newel.right);

  frame.treads.forEach((tread, index) => {
    const node = group.steps[index];
    node.parts.top.setAttribute('d', tread.top);
    node.parts.riser.setAttribute('d', tread.riser);
    node.parts.rail.setAttribute('d', tread.rail);
    node.setAttribute('opacity', tread.opacity.toFixed(2));
  });

  // She is a `robe()` node this module owns, exactly as the sealing's Molly is:
  // `the-spiral-stair` has no host anchor and no occupants, so there is nobody
  // for `moveOccupant` to move. Still a robe, because the point says she is
  // wearing one — but **hood back, with her head in it**, the same as the
  // sealing twenty seconds earlier (section 3 point 5). The bug named the
  // sealing only; a head there and a cowl here would read as a fault rather
  // than as a choice, and the card beside her says "Molly climbs", which a
  // faceless figure contradicts. Nothing was ever hidden on this screen: she is
  // alone on it and named in the card.
  group.host.place(frame.host.x, frame.host.y, frame.host.z);
  group.host.pose({ hood: 1, opacity: 1 });
  // The envelope she is carrying, in her hand rather than on a table: sealed
  // (the flap shut, the wax full) because that is what the night just did to it.
  group.envelope.place(frame.envelope.x, frame.envelope.y, frame.host.z);
  group.envelope.pose({
    flap: 0, seal: 1, lift: ENVELOPE_LIFT, opacity: 1, scale: ENVELOPE_SCALE,
  });

  // Depth order: the treads, plus the one figure standing among them. She is in
  // the same stack rather than on top of it, so the rail she is behind is drawn
  // over her hand and the flight reads as something she is *in*.
  const order = [
    ...frame.treads.map((tread, index) => ({ depth: tread.depth, node: group.steps[index] })),
    { depth: frame.host.depth, node: group.host },
    { depth: frame.host.depth + 0.01, node: group.envelope },
  ].sort((a, b) => a.depth - b.depth);

  const key = order.map((one) => one.node.dataset.stairId).join(',');
  if (key !== group.dataset.order) {
    group.dataset.order = key;
    for (const one of order) group.append(one.node);
  }
}

/**
 * The envelope in her hand: how high she holds it above her own anchor, how big
 * it is drawn, and how far to one side.
 *
 * All three came out of one screenshot. Centred on her at full size the
 * envelope is 36 units across against 48 units of shoulder, and it read as a
 * shield strapped to her front: it covered the sleeves, which are the strongest
 * cue that the robe contains a person. Two thirds of the size, at hand height,
 * and off to the screen-right of her, and it reads as something being carried.
 *
 * `ENVELOPE_SIDE` is applied as `+d` on `x` and `-d` on `y`, which is a pure
 * *screen*-horizontal shift (`sx ∝ x - y`) and leaves `x + y` — and therefore
 * her depth — untouched, so the envelope cannot sort away from its owner.
 */
const ENVELOPE_LIFT = 13;
const ENVELOPE_SCALE = 0.62;
const ENVELOPE_SIDE = 0.42;

/**
 * The nodes, built once. Rebuilt only if the tread count changed, which it
 * cannot — `STAIR_REACH` is a constant — but a mismatch would otherwise paint
 * half a flight for the rest of the beat.
 */
function stairGroup(svg, count) {
  const existing = svg.querySelector('.iso-stair');
  if (existing && existing.steps?.length === count) return existing;
  existing?.remove();

  const group = s('g', { class: 'iso-stair' });
  group.newelLeft = s('path', { class: 'iso-stair-newel', fill: 'none' });
  group.newelRight = s('path', { class: 'iso-stair-newel', fill: 'none' });
  group.append(group.newelLeft, group.newelRight);

  group.steps = Array.from({ length: count }, (_, index) => {
    const riser = s('path', { class: 'iso-face is-left' });
    const top = s('path', { class: 'iso-face is-top' });
    const rail = s('path', { class: 'iso-stair-rail', fill: 'none' });
    const node = s('g', { class: 'iso-stair-step' }, riser, top, rail);
    node.parts = { top, riser, rail };
    node.dataset.stairId = `s${index}`;
    return node;
  });
  group.append(...group.steps);

  // `host: true` puts her own head in the opening, and is the only way to put a
  // head in a robe: it takes no seat, so a Toad can never be given one.
  group.host = robe(0, 0, { host: true });
  group.host.dataset.robe = 'molly';
  group.host.dataset.stairId = 'host';
  group.envelope = envelope();
  group.envelope.dataset.stairId = 'envelope';
  group.append(group.host, group.envelope);

  // The stage is otherwise empty, so there is nothing to sort against; this is
  // only how the group gets in front of the ground layer and behind the names.
  slotByDepth(svg, group, 0);
  return group;
}

// ------------------------------------------------------------------ the card

/**
 * The closing text, as an **HTML layer over the stage** rather than as SVG
 * inside it.
 *
 * The same call `chart.js` made and 2.41's card made again, and for the same
 * reason: anything drawn into the isometric `<svg>` is scaled by the viewBox, so
 * prose is tiny in a wide frame and enormous in a narrow one — and this text is
 * the one thing on screen the viewer is meant to read.
 *
 * **No karaoke.** A title card is read at a glance; the karaoke exists so that a
 * long line of *speech* is never lost, which is a different problem. It fades in
 * over the turning stair and stays up.
 *
 * **Since section 20 the card is the first thing in a roll.** Everything sits in
 * `.ending-roll`, which fills the frame: the card in an opening block exactly
 * one frame tall — so it stands where it always stood — and the notebooks under
 * it, off the bottom of the frame until the roll starts to climb
 * (`credits.js`). The roll is moved with a `transform` by its own `roll(px)`,
 * never by a re-render, which is the discipline of every `paint` and of the
 * karaoke's `update(word)`: the stage is rebuilt once a second while a day
 * generates, and the node built then is placed from `offset` so it comes up
 * where the last one had got to. With no `credits` the roll holds only the card
 * and never moves, which is the ending as 2.40 built it.
 *
 * @param {?object} data from `endingFor`
 * @param {{animate?: boolean, credits?: ?object, offset?: number}} [options]
 *   `animate` is false on a render that did not move the playhead, so the fade
 *   does not replay once a second while generating (2.21); `credits` is what
 *   `creditsFor` returned; `offset` is how far the roll has climbed, in px.
 */
export function endingCard(data, { animate = true, credits = null, offset = 0 } = {}) {
  if (!data) return null;
  const roll = el(
    'div',
    { class: 'ending-roll' },
    el(
      'div',
      { class: 'ending-opening' },
      el(
        'div',
        { class: 'ending-card' },
        el('p', { class: 'ending-kicker' }, 'Treacherous Toads'),
        el('h2', { class: 'ending-title' }, data.title),
        el('p', { class: 'ending-text' }, data.text),
      ),
    ),
    creditsList(credits),
  );
  /** Moves the roll without rebuilding it. Whole pixels, so the text stays crisp. */
  roll.roll = (px) => {
    roll.style.transform = px > 0 ? `translateY(${-Math.round(px)}px)` : '';
    // The soft edges are for a moving roll only; see `.ending-layer.is-rolling`.
    roll.parentNode?.classList.toggle('is-rolling', px > 0);
  };
  /** How far it can climb, or null with no layout or nothing to climb past. */
  roll.rollEnd = () => (roll.querySelector('.ending-credits') ? measureRollEnd(roll) : null);
  const layer = el(
    'div',
    {
      class: `ending-layer${animate ? '' : ' is-settled'}`,
      // The log panel beside it prints the same line; a screen reader following
      // the day would otherwise hear the ending twice.
      'aria-hidden': 'true',
    },
    roll,
  );
  // After the roll is in the layer, so the soft edges go on with it.
  roll.roll(offset);
  return layer;
}
