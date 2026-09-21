// Isometric wireframe primitives. Everything the simulation draws is vector,
// stroke-first, and built here from tile coordinates (PROJECT.md milestone 1.4).

import { normalizeEmotion } from '../emotions.js';
import { appearanceForSeat, HOST_APPEARANCE, HOST_BROW, HOST_EYES } from './appearance.js';
import { HOST_COLOR, ROBE_COLOR } from './palette.js';

export const SVG_NS = 'http://www.w3.org/2000/svg';

// Half-width and half-height of one floor tile, plus the screen height of one
// unit of elevation. A 2:1 ratio gives the standard isometric look.
export const TILE_HALF_W = 26;
export const TILE_HALF_H = 13;
export const UNIT_Z = 20;

/**
 * The speech bubble's vertical padding — and it is **two** numbers, not one
 * doubled (4.3).
 *
 * The emotion badge is centred six units under the box's bottom edge with
 * `EMOTION_BADGE_R = 19`, so it reaches thirteen units back *up into* the box.
 * With a single `padY` of 9 the last line's descenders sat two units inside
 * that arc and the badge — which is filled, and drawn after the text — took a
 * bite out of them. The bottom is therefore its own constant and is larger:
 * 15 puts the badge's top arc four units clear of an 18px bold descender,
 * measured rather than guessed (the bbox descent of this face is 5.0).
 *
 * The top is *smaller* than the old 9 and that is not a saving hunted for its
 * own sake: 9 was tuned when the header row lived inside the box and had to
 * clear its own cap. With the header gone to a tab (4.4) the only thing under
 * the box's top edge is the first line of speech, whose cap sits `padTop + 4`
 * below it — so 6 reproduces exactly the ten units of air the header used to
 * have, and the arithmetic is honest rather than inherited.
 *
 * Declared up here, above `BUBBLE_HEADROOM`, because that constant is
 * arithmetic on all of them and they must never be able to drift apart — the
 * headroom is what the stage reserves, and the bubble is what fills it.
 */
export const BUBBLE_PAD_TOP = 6;
export const BUBBLE_PAD_BOTTOM = 15;

/**
 * Height of the tab glued to the top of the box that names the speaker (4.4).
 *
 * **2.32 put this row inside the box and 4.4 takes it out again**, on purpose:
 * "the title of the message bubble should be divided from the text. Make the
 * title appear as a tab or label glued to the top of the bubble." The half of
 * 2.32's reasoning that was engineering rather than taste is kept — the tab
 * carries the box's own dark fill, so it stays legible over a lit scene, and it
 * shares the box's top edge with no gap, so it reads as attached rather than as
 * a caption floating overhead.
 *
 * **27 units for a 21px name** (4.12, up from 23 for 17px, itself up from 14px
 * in 4.11). The face's cap height is 0.72em and its descenders reach 0.235em
 * below the baseline, so at 21px a cap is 15.1 and a descender 4.9: a baseline
 * at `BUBBLE_TAB_BASELINE` leaves 4.9 units of air over the caps and 2.1 under
 * the descenders, which is exactly the proportion 4.4 measured at 17px. The
 * name is the only thing that grew — the model is still 14px — so this is the
 * whole of what 4.12 costs, and it costs it in `BUBBLE_HEADROOM`.
 */
export const BUBBLE_TAB_H = 27;
export const BUBBLE_TAB_BASELINE = 20;
const BUBBLE_TAB_PAD_X = 11;
const BUBBLE_TAB_R = 6;

/**
 * The team dot on the tab (section 19 point 1): its radius, the gap after it,
 * and how far above the baseline its centre sits — all in user units.
 *
 * **It costs width and never height**, which is the whole constraint:
 * `BUBBLE_HEADROOM` sets every scene's zoom and 4.12 spent the last of its
 * slack. So the dot is sized to the name's **caps** and centred on them — a cap
 * is 0.72em, 15.1 units at 21px, so its middle is 7.6 above the baseline, and a
 * dot 11 across spans 2.0..13.1 above it: inside the caps, and 4.9 + 2.0 clear
 * of the tab's top and bottom edges. It is a `<circle>` rather than 19.1's glyph
 * on the stage because the tab is **start**-anchored at a known x, so there is
 * nothing to measure — and a drawn circle does not depend on which font a
 * machine falls back to for U+25CF.
 */
const BUBBLE_TAB_DOT_R = 5.5;
const BUBBLE_TAB_DOT_GAP = 7;
const BUBBLE_TAB_DOT_RISE = 7.6;
/** How much wider a tab with a dot is than the same tab without one. */
export const BUBBLE_TAB_DOT_W = 2 * BUBBLE_TAB_DOT_R + BUBBLE_TAB_DOT_GAP;

/**
 * Headroom a two-line speech bubble needs above a frog, in screen units:
 * clearance over the head, the name tab (4.4), two lines of speech, and the
 * padding above and below them.
 *
 * This is what sets every scene's zoom, so it is the number a decoration is not
 * allowed to grow casually. It went **145 → 150** in 4.3 + 4.4 + 4.11, and that
 * five units was paid for rather than simply taken: the header row and its gap
 * cost 21 inside the box, the tab costs 23 outside it, the top padding came
 * down from 9 to 6, and only the badge clearance at the bottom (9 → 15) is new
 * height. Four of the nine day-2 scenes are bound by this number rather than by
 * their tallest wall, so the five units are real — see
 * `.claude/iterations/34-the-two-text-boxes.md` for which rooms moved and by
 * how much.
 *
 * **4.12 then took it 150 → 154, and that four units is not paid for at all.**
 * The point asks for a bigger player name and there was nothing left to fund it
 * with: the top padding is already down to the six units the first line of
 * speech needs, and the bottom fifteen are solved against the emotion badge
 * (`padBottom >= EMOTION_BADGE_R - 5`), so a unit off either would put ink back
 * under the badge. Six of the ten day-1/day-2 scenes are bubble-bound and every
 * one of them rezoomed by about 1% — measured, listed, and left in place,
 * because the name is what a viewer is looking for on a stage of six frogs. See
 * `.claude/iterations/36-five-small-tweaks.md` for the table.
 */
export const BUBBLE_HEADROOM = 58 + BUBBLE_TAB_H + 2 * 24 + BUBBLE_PAD_TOP + BUBBLE_PAD_BOTTOM;

/** SVG element helper — createElement does not work in the SVG namespace. */
export function s(tag, props = {}, ...children) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    node.setAttribute(key, String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

/** Tile space -> screen space. `z` is elevation in tile-height units. */
export function project(x, y, z = 0) {
  return {
    sx: (x - y) * TILE_HALF_W,
    sy: (x + y) * TILE_HALF_H - z * UNIT_Z,
  };
}

function pt(x, y, z = 0) {
  const { sx, sy } = project(x, y, z);
  return `${sx.toFixed(1)},${sy.toFixed(1)}`;
}

/**
 * Depth key for painter's-algorithm sorting. Higher draws later (in front).
 * Anything sharing a tile is separated by its elevation.
 */
export function depth(x, y, z = 0) {
  return x + y + z * 0.01;
}

/** The floor: a wireframe grid with an outlined edge. */
export function floor(w, h, ground = 'stone') {
  // `void` is the absence of a floor, not a floor with no texture (2.40). The
  // endless stair has nothing under it — an outlined grid there would give the
  // drop a bottom, and the whole point of the shot is that there isn't one.
  // The group is still returned so the caller has a node to append.
  if (ground === 'void') return s('g', { class: 'iso-ground is-void' });

  const lines = [];
  for (let x = 0; x <= w; x += 1) {
    lines.push(s('line', { class: 'iso-grid', x1: project(x, 0).sx, y1: project(x, 0).sy, x2: project(x, h).sx, y2: project(x, h).sy }));
  }
  for (let y = 0; y <= h; y += 1) {
    lines.push(s('line', { class: 'iso-grid', x1: project(0, y).sx, y1: project(0, y).sy, x2: project(w, y).sx, y2: project(w, y).sy }));
  }

  const edge = s('polygon', {
    class: `iso-floor is-${ground}`,
    points: [pt(0, 0), pt(w, 0), pt(w, h), pt(0, h)].join(' '),
  });

  return s('g', { class: 'iso-ground' }, edge, ...lines, ...groundTexture(w, h, ground));
}

/** A little character per ground type, drawn inside the floor outline. */
function groundTexture(w, h, ground) {
  if (ground === 'water') {
    // Ripples running along the tile grid.
    return Array.from({ length: Math.floor(h) }, (_, i) => {
      const y = i + 0.5;
      const x0 = 0.6 + ((i * 1.7) % 2);
      return s('path', {
        class: 'iso-ripple',
        d: `M ${pt(x0, y)} L ${pt(x0 + 1.6, y)} M ${pt(x0 + 2.8, y)} L ${pt(x0 + 4.1, y)}`
          + ` M ${pt(Math.min(w - 1.4, x0 + 5.6), y)} L ${pt(Math.min(w - 0.2, x0 + 6.8), y)}`,
      });
    });
  }
  if (ground === 'grass') {
    const blades = [];
    for (let i = 0; i < 34; i += 1) {
      // Deterministic scatter: the same field every render.
      const x = ((i * 5.13) % (w - 1)) + 0.5;
      const y = ((i * 3.41) % (h - 1)) + 0.5;
      const { sx, sy } = project(x, y);
      blades.push(s('path', { class: 'iso-blade', d: `M ${sx.toFixed(1)},${sy.toFixed(1)} l -3,-7 m 3,7 l 3,-7` }));
    }
    return blades;
  }
  return [];
}

/** A rectangular block: top face plus the two faces the camera can see. */
export function box(x, y, w, h, height, color) {
  const x0 = x - w / 2;
  const y0 = y - h / 2;
  const x1 = x + w / 2;
  const y1 = y + h / 2;
  const stroke = color ? { stroke: color } : {};

  return s(
    'g',
    { class: 'iso-solid', ...stroke },
    s('polygon', { class: 'iso-face is-left', points: [pt(x0, y1, height), pt(x1, y1, height), pt(x1, y1), pt(x0, y1)].join(' ') }),
    s('polygon', { class: 'iso-face is-right', points: [pt(x1, y0, height), pt(x1, y1, height), pt(x1, y1), pt(x1, y0)].join(' ') }),
    s('polygon', { class: 'iso-face is-top', points: [pt(x0, y0, height), pt(x1, y0, height), pt(x1, y1, height), pt(x0, y1, height)].join(' ') }),
  );
}

/** A cylinder: the Round Table, and anything else round with a height. */
export function disc(x, y, r, height, color) {
  const top = project(x, y, height);
  const base = project(x, y, 0);
  const rx = r * TILE_HALF_W;
  const ry = r * TILE_HALF_H;
  const stroke = color ? { stroke: color } : {};

  return s(
    'g',
    { class: 'iso-solid', ...stroke },
    s('path', {
      class: 'iso-face is-left',
      d: `M ${(top.sx - rx).toFixed(1)},${top.sy.toFixed(1)}`
        + ` A ${rx.toFixed(1)},${ry.toFixed(1)} 0 0 0 ${(top.sx + rx).toFixed(1)},${top.sy.toFixed(1)}`
        + ` L ${(base.sx + rx).toFixed(1)},${base.sy.toFixed(1)}`
        + ` A ${rx.toFixed(1)},${ry.toFixed(1)} 0 0 1 ${(base.sx - rx).toFixed(1)},${base.sy.toFixed(1)} Z`,
    }),
    s('ellipse', { class: 'iso-face is-top', cx: top.sx.toFixed(1), cy: top.sy.toFixed(1), rx: rx.toFixed(1), ry: ry.toFixed(1) }),
  );
}

/** A thin upright: pillars, torch posts, jetty piles. */
export function post(x, y, height = 2.2) {
  const base = project(x, y);
  const top = project(x, y, height);
  return s(
    'g',
    { class: 'iso-solid' },
    s('line', { class: 'iso-edge', x1: base.sx, y1: base.sy, x2: top.sx, y2: top.sy }),
    s('ellipse', { class: 'iso-face is-top', cx: top.sx.toFixed(1), cy: top.sy.toFixed(1), rx: 7, ry: 3.5 }),
  );
}

/** A doorway marker on the floor — the exit door at the Pond, among others. */
export function door(x, y, w = 1.8, h = 0.35) {
  return s('polygon', {
    class: 'iso-door',
    points: [pt(x - w / 2, y - h / 2), pt(x + w / 2, y - h / 2), pt(x + w / 2, y + h / 2), pt(x - w / 2, y + h / 2)].join(' '),
  });
}

/** Reeds at the water's edge. */
export function reed(x, y) {
  const { sx, sy } = project(x, y);
  return s('path', {
    class: 'iso-reed',
    d: `M ${sx},${sy} l -4,-22 m 4,22 l 1,-27 m -1,27 l 6,-19`,
  });
}

/** A fire: concentric arcs, no fill, still reads as flame in wireframe. */
export function fire(x, y) {
  const { sx, sy } = project(x, y);
  return s(
    'g',
    { class: 'iso-fire' },
    s('path', { d: `M ${sx - 9},${sy} q 9,-22 18,0 q -9,8 -18,0 Z` }),
    s('path', { d: `M ${sx - 4},${sy - 2} q 4,-12 8,0 q -4,5 -8,0 Z` }),
  );
}

/**
 * How far in from the bow and the stern the hull reaches its full beam (4.2),
 * as a fraction of the boat's length.
 *
 * **The plan-form is a hexagon, not a kite, and that is the whole of 4.2.** The
 * old outline was four points — bow, one point either side, stern — so the beam
 * existed at exactly one station and the hull tapered away to nothing at both
 * ends. The forward bench sits at 2.4 tiles from the middle, where a kite of any
 * size is already narrow: at the size it was drawn, the bow pair's feet were a
 * third of a tile outside the hull and their bodies hung 28px past its ends. It
 * could not be fixed by scaling — a kite that carries 1.4 tiles of half-beam out
 * to 2.4 would have to be sixteen tiles long.
 *
 * So the hull carries its beam amidships and tapers only over the last tenth at
 * each end, which is what a boat's waterline plan actually looks like.
 */
const BOAT_BOW = 0.1;
const BOAT_STERN = 0.1;
/** Height of the gunwale above the waterline, in units of elevation. */
const BOAT_LIP = 0.5;

/**
 * A rowing boat, seen from the same angle as everything else.
 *
 * The default size is `boatRooms()`'s size, which is the only caller — the
 * containment arithmetic lives beside the benches in `locations.js`, because it
 * is the seating and the hull together that either hold the cast or do not.
 */
export function boat(x, y, w = 6.8, h = 3.4) {
  const bow = w * BOAT_BOW;
  const stern = w * BOAT_STERN;
  const x0 = x - w / 2;
  const x1 = x + w / 2;
  const y0 = y - h / 2;
  const y1 = y + h / 2;

  // Bow at -x, stern at +x; the two shoulders either side of each.
  const outline = (z) => [
    pt(x0, y, z),
    pt(x0 + bow, y0, z),
    pt(x1 - stern, y0, z),
    pt(x1, y, z),
    pt(x1 - stern, y1, z),
    pt(x0 + bow, y1, z),
  ].join(' ');

  // A vertical at each corner of the plan, so the gunwale reads as the top of a
  // side and not as a second boat floating over the first.
  const rib = (rx, ry) => s('line', {
    class: 'iso-edge',
    x1: project(rx, ry).sx, y1: project(rx, ry).sy,
    x2: project(rx, ry, BOAT_LIP).sx, y2: project(rx, ry, BOAT_LIP).sy,
  });

  return s(
    'g',
    { class: 'iso-boat' },
    s('polygon', { class: 'iso-hull', points: outline(0) }),
    s('polygon', { class: 'iso-gunwale', points: outline(BOAT_LIP) }),
    rib(x0, y),
    rib(x0 + bow, y0),
    rib(x1 - stern, y0),
    rib(x1, y),
    rib(x1 - stern, y1),
    rib(x0 + bow, y1),
  );
}

/** A supply crate. */
export function crate(x, y) {
  return box(x, y, 1.1, 1.1, 0.9);
}

/** A fern or a hedge — the greenery a room is decorated with (1.15). */
export function fern(x, y) {
  const { sx, sy } = project(x, y);
  return s(
    'g',
    { class: 'iso-fern' },
    s('ellipse', { class: 'iso-fern-pot', cx: sx.toFixed(1), cy: sy.toFixed(1), rx: 8, ry: 4 }),
    s('path', {
      class: 'iso-frond',
      d: `M ${sx},${sy - 3} q -10,-8 -13,-20 M ${sx},${sy - 3} q -4,-13 -3,-25`
        + ` M ${sx},${sy - 3} q 5,-12 12,-21 M ${sx},${sy - 3} q 10,-6 16,-11`,
    }),
  );
}

/**
 * A wall, as a polyline of tile points raised to `height` (PROJECT.md 1.15).
 *
 * Only the two far edges of a room are ever given walls — the camera looks
 * down the +x+y diagonal, so a near-side wall would stand in front of the whole
 * cast. See `backWalls()` in locations.js.
 */
export function wall(points, height = 3) {
  const faces = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    faces.push(
      s('polygon', {
        class: 'iso-wall-face',
        points: [pt(x0, y0), pt(x1, y1), pt(x1, y1, height), pt(x0, y0, height)].join(' '),
      }),
    );
  }
  // A line up each corner: without them a long flat face reads as a backdrop
  // rather than as masonry.
  const uprights = points.map(([x, y]) => {
    const base = project(x, y);
    const top = project(x, y, height);
    return s('line', { class: 'iso-wall-edge', x1: base.sx.toFixed(1), y1: base.sy.toFixed(1), x2: top.sx.toFixed(1), y2: top.sy.toFixed(1) });
  });
  return s('g', { class: 'iso-wall' }, ...faces, ...uprights);
}

/** The far corner of a wall — how it sorts against everything standing on the floor. */
export function wallDepth(points) {
  return points.reduce((min, [x, y]) => Math.min(min, depth(x, y)), Infinity);
}

// ------------------------------------------------------------------- items

/**
 * The glyph for each portable item kind (1.17). Drawn at the local origin,
 * sitting on the ground and growing upward, about two thirds of a tile wide.
 *
 * Every id in `ITEM_KINDS` must appear here; `tests/index.html` asserts it, and
 * that no two kinds draw the same thing.
 */
function itemShapes(kind) {
  const line = (d) => s('path', { d });
  switch (kind) {
    case 'rope':
      return [s('ellipse', { cx: 0, cy: -4, rx: 11, ry: 5 }), s('ellipse', { cx: 0, cy: -8, rx: 8, ry: 3.6 }),
        line('M 9,-5 q 8,2 6,7')];
    case 'lantern':
      return [line('M -6,-6 h 12 v -12 h -12 z'), line('M -3,-18 q 3,-6 6,0'), line('M 0,-10 l 0,-5'),
        line('M -6,-6 h 12')];
    case 'banner':
      return [line('M 0,0 l 0,-26'), line('M 0,-26 q 8,3 14,-1 q -4,7 0,12 q -8,3 -14,-1 z')];
    case 'barrel':
      return [s('ellipse', { cx: 0, cy: -17, rx: 8, ry: 3.6 }), line('M -8,-17 l -1,15 q 9,4 18,0 l -1,-15'),
        line('M -8.6,-10 q 9,4 17.2,0')];
    case 'plank':
      return [line('M -14,-1 l 20,-8 l 9,3 l -20,8 z'), line('M -5,-4.5 l 9,3')];
    case 'bucket':
      return [line('M -8,-14 l 2,13 q 6,3 12,0 l 2,-13 z'), s('ellipse', { cx: 0, cy: -14, rx: 8, ry: 3.4 }),
        line('M -8,-14 q 8,-11 16,0')];
    case 'bell':
      return [line('M -9,-4 q 0,-16 9,-16 q 9,0 9,16 z'), line('M 0,-20 l 0,-4'), s('circle', { cx: 0, cy: -2, r: 2 })];
    case 'sack':
      return [line('M -9,-3 q -2,-13 4,-16 q 5,-3 10,0 q 6,3 4,16 z'), line('M -5,-19 q 5,-4 10,0')];
    case 'key':
      return [s('circle', { cx: -7, cy: -12, r: 5 }), line('M -2,-12 l 15,0'), line('M 9,-12 l 0,5'),
        line('M 13,-12 l 0,4')];
    case 'chest':
      return [line('M -11,-2 l 0,-9 l 22,0 l 0,9 z'), line('M -11,-11 q 11,-9 22,0'), line('M -1,-8 l 2,0 l 0,5 l -2,0 z')];
    case 'ball':
      return [s('circle', { cx: 0, cy: -9, r: 9 }), line('M -8,-13 q 8,5 16,0'), line('M -8,-5 q 8,-5 16,0')];
    case 'torch':
      return [line('M -2,0 l 3,-15 l 3,0 l -3,15 z'), line('M -3,-15 q 5,-13 11,-2 q -5,6 -11,2 z')];
    default:
      return null;
  }
}

/** Whether `iso.js` can draw this item kind at all. */
export function hasItemGlyph(kind) {
  return itemShapes(kind) !== null;
}

/**
 * One item on the floor, or in somebody's hands. Returns null for a kind we
 * cannot draw, so a bad plan leaves the field empty rather than drawing a blank.
 */
export function item(x, y, kind, { color = null, held = false, focus = false } = {}) {
  const shapes = itemShapes(kind);
  if (!shapes) return null;
  const { sx, sy } = project(x, y);
  const cls = ['iso-item', `is-${kind}`, held && 'is-held', focus && 'is-focus'].filter(Boolean).join(' ');
  return s(
    'g',
    { class: cls, transform: `translate(${sx.toFixed(1)}, ${sy.toFixed(1)})`, 'data-kind': kind, ...(color ? { stroke: color } : {}) },
    s('ellipse', { class: 'iso-item-shadow', cx: 0, cy: 0, rx: 10, ry: 4.5 }),
    ...shapes,
  );
}

/** A small tag under an item, so the audience knows what it is. */
export function itemLabel(x, y, label) {
  const { sx, sy } = project(x, y);
  return s(
    'text',
    { class: 'iso-item-label', x: sx.toFixed(1), y: (sy + 16).toFixed(1), 'text-anchor': 'middle' },
    label,
  );
}

// ------------------------------------------------------------------- frogs
//
// A frog's shape varies from seat to seat (2.34) and from **nothing else**.
// `appearance.js` explains why that is the only safe axis: the seat is fixed at
// season creation, before roles exist, so the silhouette cannot correlate with
// who is a Toad. Everything below is driven by an appearance record and never
// sees a role, a removal, or the Pond Shield.
//
// The whole frog is drawn against a body about 21 units tall with the anchor at
// its feet, and each half is mirrored with `scale(-1, 1)` rather than by
// negating coordinates by hand — one set of numbers to keep honest, and a -1
// scale leaves stroke widths alone.

/**
 * The two budgets every appearance has to stay inside, in local units before
 * the stage's scale — asserted in `tests/index.html` against the spacing in
 * `locations.js` and against `BUBBLE_HEADROOM`, so widening a leg or raising a
 * brow past them fails a check rather than quietly overlapping a neighbour.
 *
 * `FROG_REACH` is how far the widest variant goes either side of its anchor;
 * `FROG_RISE` is how far the tallest one goes above it.
 */
export const FROG_REACH = 20;
export const FROG_RISE = 29;

/** The blob every frog shares: a chubby squatting body with the head built in. */
const FROG_SILHOUETTE = 'M -12.4,-3.2 C -15.4,-9.6 -13.6,-17.6 -7.6,-20.4'
  + ' C -3.6,-22.2 3.6,-22.2 7.6,-20.4 C 13.6,-17.6 15.4,-9.6 12.4,-3.2'
  + ' C 8,0.6 -8,0.6 -12.4,-3.2 Z';

/** The grin, with the corners curled up, and two nostrils above it. */
const FROG_MOUTH = 'M -9.6,-16 Q -9,-13.8 -5.8,-12.8 Q 0,-11 5.8,-12.8 Q 9,-13.8 9.6,-16';

/** Where an eye bulge sits on top of the head, and its base radius. */
const EYE_X = 6.4;
const EYE_Y = -20.4;
const EYE_R = 4.2;

/**
 * The two colours every frog's eyes are made of, whatever their seat colour.
 *
 * Both are constants rather than `currentColor`, and both are set as
 * presentation attributes rather than as rules in `styles.css` — the
 * stylesheet fills `.iso-frog-body` dark and the shapes inherit that, so an
 * attribute on the shape is what wins. (`.iso-frog-pupil` still exists and is
 * still the frog's own colour: it is what the nostrils use.)
 */
const EYE_WHITE = '#f3f8f5';
const EYE_PUPIL = '#0a1412';

/**
 * Shut eyes (2.36) — and the one eye id in this file that is **not** an
 * appearance trait.
 *
 * `EYE_TYPES` and `HOST_EYES` are dealt by seat and never change; this is
 * transient *scene* state. At the choosing everybody shuts their eyes at the
 * same moment and opens them at the same moment, so it applies to every player
 * on the stage equally and to none of them individually. That is the whole
 * reason it lives here rather than in `appearance.js`: putting it in a
 * catalogue would make it something a *frog* could be, and the safety property
 * of 2.34 is that nothing about one frog's drawing may ever differ from
 * another's for a reason other than the seat. `frog()` takes it as a flag about
 * the scene, and `tests/index.html` holds it out of every catalogue.
 *
 * Molly is the exception: she is the one doing the walking, so she keeps
 * `HOST_EYES` throughout.
 */
export const CLOSED_EYES = 'shut';

const n = (value) => Number(value.toFixed(2));

/**
 * The right-hand eye for one type, at `size` (a multiplier from `EYE_SIZES`).
 * Mirrored for the left, so both eyes always match — an odd eye would be a
 * per-frog tell that reads as a wink rather than as a species.
 *
 * Every id in `EYE_TYPES` must appear here; `tests/index.html` asserts it.
 */
function eyeShapes(type, size) {
  const r = EYE_R * size;
  // A white eyeball with a dark circle in it, on every frog and every eye type.
  // The stage is a dark room and the rest of the frog is bare stroke, so this
  // is the one place a fill earns its keep: an eye that is only an outline has
  // nothing to look at you with, and the cast reads as wireframe rather than as
  // creatures. The two colours are constants, not the seat's colour — a tinted
  // eyeball goes muddy against a light stroke and loses the pupil.
  const ball = (props) => s(props.r ? 'circle' : 'ellipse', { ...props, fill: EYE_WHITE });
  const pupil = (cx, cy, pr) => s('circle', {
    class: 'iso-frog-eye', cx: n(cx), cy: n(cy), r: n(pr), fill: EYE_PUPIL, stroke: 'none',
  });
  switch (type) {
    case 'round':
      return [ball({ cx: EYE_X, cy: EYE_Y, r: n(r) }), pupil(EYE_X + 0.4, EYE_Y + 0.2, r * 0.44)];
    case 'wide':
      return [ball({ cx: EYE_X, cy: EYE_Y, rx: n(r * 1.14), ry: n(r * 0.92) }),
        pupil(EYE_X + 0.5, EYE_Y + 0.2, r * 0.48)];
    case 'oval':
      return [ball({ cx: EYE_X, cy: EYE_Y - 0.4, rx: n(r * 0.8), ry: n(r * 1.2) }),
        pupil(EYE_X + 0.3, EYE_Y - 0.7, r * 0.4)];
    case 'hooded':
      return [ball({ cx: EYE_X, cy: EYE_Y, r: n(r) }),
        // A shallow lid capping the top of the eye, not covering it: a deeper
        // curve changes the frog's expression rather than its eye type, and
        // three sleepy frogs among twelve wide-awake ones look like a different
        // character model.
        // The lid is filled dark rather than left as a line, so it reads as a
        // lid lowered over the white rather than as a stray stroke across it.
        s('path', {
          fill: EYE_PUPIL,
          d: `M ${n(EYE_X - r * 0.92)},${n(EYE_Y - r * 0.42)}`
            + ` Q ${EYE_X},${n(EYE_Y - r * 1.24)} ${n(EYE_X + r * 0.92)},${n(EYE_Y - r * 0.42)}`,
        }),
        pupil(EYE_X + 0.3, EYE_Y + r * 0.3, r * 0.38)];
    case 'beady':
      // A small ball with a big pupil. It used to carry a brow of its own;
      // brows are their own trait now, so it would have worn two.
      return [ball({ cx: EYE_X, cy: EYE_Y, r: n(r * 0.8) }),
        pupil(EYE_X, EYE_Y, r * 0.46)];
    case CLOSED_EYES:
      // Not a trait. See the note over `CLOSED_EYES`.
      //
      // The bulge keeps its outline so the head does not change shape, but the
      // white ball and the pupil are gone — that is most of what reads as
      // "shut" at the ~55px a frog is actually drawn at, because the white is
      // the only fill on the whole face and its absence is visible across the
      // room. The lid is a bow curving *down* into the eye, with a lash at each
      // end, so a closed eye is never mistaken for the plain circle of a frog
      // drawn before the eyes were added.
      return [
        s('circle', { cx: EYE_X, cy: EYE_Y, r: n(r), fill: 'none' }),
        s('path', {
          class: 'iso-frog-shut',
          fill: 'none',
          d: `M ${n(EYE_X - r * 0.86)},${n(EYE_Y - r * 0.24)}`
            + ` Q ${EYE_X},${n(EYE_Y + r * 0.82)} ${n(EYE_X + r * 0.86)},${n(EYE_Y - r * 0.24)}`,
        }),
        s('path', {
          class: 'iso-frog-shut',
          fill: 'none',
          d: `M ${n(EYE_X - r * 0.86)},${n(EYE_Y - r * 0.24)} l ${n(-r * 0.34)},${n(r * 0.3)}`
            + ` M ${n(EYE_X + r * 0.86)},${n(EYE_Y - r * 0.24)} l ${n(r * 0.34)},${n(r * 0.3)}`,
        }),
      ];
    case HOST_EYES:
      // Molly's, and only Molly's: half closed, watching from under the lid.
      //
      // The lid follows the ball's *own* top arc rather than a curve of its
      // own — the `hooded` lid is a shallow cap and leaves a white crescent
      // above it, which at half height would read as a stray band across the
      // eye instead of a lowered lid. So: the upper semicircle, closed by a
      // gently bowed edge just past the middle, filled in the pupil's dark.
      // The pupil then sits low in what is left, so she is still looking at
      // the room rather than asleep in it.
      return [ball({ cx: EYE_X, cy: EYE_Y, r: n(r) }),
        s('path', {
          fill: EYE_PUPIL,
          d: `M ${n(EYE_X - r)},${EYE_Y}`
            + ` A ${n(r)},${n(r)} 0 0 1 ${n(EYE_X + r)},${EYE_Y}`
            + ` Q ${EYE_X},${n(EYE_Y + r * 0.08)} ${n(EYE_X - r)},${EYE_Y} Z`,
        }),
        // Half, and no more. The lid first dipped to `0.3r` below centre,
        // which is about two thirds of the eye — at stage scale, where she is
        // 40px tall, that left too little white and both eyes read as dark
        // smudges rather than as eyes. The pupil is large in what remains so
        // there is still something looking back from across the room.
        pupil(EYE_X + 0.3, EYE_Y + r * 0.42, r * 0.4)];
    default:
      return null;
  }
}

/**
 * The right-hand eyebrow, above an eye of radius `r`. Mirrored for the left.
 *
 * **Every shape here is symmetric about the eye and level end to end.** Brows
 * are the strongest mood signal a face has, and mood is already taken: an
 * emotion is drawn by `emotionFace()` in a badge beside the frog, and it
 * changes from beat to beat. A brow angled down toward the nose reads angry in
 * every scene and flatly contradicts the badge the moment it says `happy`; up
 * toward the nose reads worried the same way. So the catalogue is arches,
 * flats, tufts and ridges — shapes that read as *character* — and the
 * expressive diagonals are deliberately not in it.
 *
 * The brow rides on the eye rather than at a fixed height, so a large-eyed frog
 * does not wear its brow on its eyelid. The highest anything reaches is
 * `EYE_Y - r * 1.28 - 1.9` — about 28.5 units on the biggest eyes, inside
 * `FROG_RISE` and therefore inside `BUBBLE_HEADROOM`.
 *
 * Every id in `BROW_TYPES` must appear here; `tests/index.html` asserts it.
 * `bare` draws nothing on purpose, exactly as `plain` does for a belly.
 */
function browShapes(type, size) {
  const r = EYE_R * size;
  const by = EYE_Y - r * 1.28;
  // `.iso-frog-brow` is the brow line itself, written with absolute commands
  // only and level end to end — `tests/index.html` reads the first and last
  // coordinate off every one of these and asserts they sit at the same height.
  // A tuft is a decoration standing on that line, and is tagged separately so
  // it is not mistaken for a slant.
  const line = (d) => s('path', { class: 'iso-frog-brow', fill: 'none', d });
  const tuft = (d) => s('path', { class: 'iso-frog-brow-tuft', fill: 'none', d });
  switch (type) {
    case 'bare':
      return [];
    case 'flat':
      return [line(`M ${n(EYE_X - r * 0.9)},${n(by + 0.4)} L ${n(EYE_X + r * 0.9)},${n(by + 0.4)}`)];
    case 'arched':
      return [line(`M ${n(EYE_X - r * 0.95)},${n(by + 0.9)}`
        + ` Q ${EYE_X},${n(by - 1.6)} ${n(EYE_X + r * 0.95)},${n(by + 0.9)}`)];
    case 'bushy':
      // Three tufts standing on a shallow line: reads as a bristly brow rather
      // than as any particular feeling about anything.
      return [line(`M ${n(EYE_X - r * 0.8)},${n(by + 0.8)} Q ${EYE_X},${n(by - 0.2)} ${n(EYE_X + r * 0.8)},${n(by + 0.8)}`),
        tuft(`M ${n(EYE_X - r * 0.55)},${n(by + 0.5)} l -0.3,-1.6`),
        tuft(`M ${EYE_X},${n(by - 0.1)} l 0,-1.8`),
        tuft(`M ${n(EYE_X + r * 0.55)},${n(by + 0.5)} l 0.3,-1.6`)];
    case 'ridge':
      // Two shallow arcs hugging the eye — a heavy brow bone, level end to end.
      return [line(`M ${n(EYE_X - r)},${n(by + 1)} Q ${EYE_X},${n(by - 0.8)} ${n(EYE_X + r)},${n(by + 1)}`),
        line(`M ${n(EYE_X - r * 0.8)},${n(by + 2.1)} Q ${EYE_X},${n(by + 0.5)} ${n(EYE_X + r * 0.8)},${n(by + 2.1)}`)];
    case HOST_BROW:
      // Molly's, and only Molly's: a big, high, sweeping arch that peaks
      // outward of the eye rather than over its centre, and reaches well past
      // it at both ends — wider than the eye is across, which is most of what
      // reads as "big" at stage scale. Weight is the other half, but only some
      // of it is available: an explicit stroke width is needed anyway, because
      // `.iso-frog.is-host` sets a heavier 1.8 on everything else she is drawn
      // with and children merely inherit it, so an attribute wins — and it has
      // to stay under a player's 1.5 or the line stops reading as *groomed*
      // and starts reading as bushy, which is the opposite of the intent.
      // `tests/index.html` holds it there.
      //
      // Height is bounded, not free: the ends sit at `by + 3` and the control
      // at `by - 6`, so the curve peaks at `by - 1.5` — about 28.1 units up on
      // her eyes, still inside `FROG_RISE` and therefore inside the bubble
      // headroom. Arching it further is what would push a scene to zoom out.
      //
      // Still level end to end, like every other brow here: she has moods too,
      // and they belong to her badge.
      return [s('path', {
        class: 'iso-frog-brow',
        fill: 'none',
        'stroke-width': 1.4,
        // The inner end stops at `r * 0.92`, and that number is a floor, not a
        // taste: the brow is mirrored, so an inner end past `EYE_X` (6.4)
        // crosses the centreline and meets its own reflection. At `1.35` it
        // did exactly that and the pair read as one unbroken bar across both
        // eyes — a unibrow, which is not the word anybody used. The size goes
        // outward instead, where there is nothing to collide with.
        d: `M ${n(EYE_X - r * 0.92)},${n(by + 3)}`
          + ` Q ${n(EYE_X + r * 0.3)},${n(by - 6)} ${n(EYE_X + r * 1.8)},${n(by + 3)}`,
      })];
    default:
      return null;
  }
}

/**
 * The right-hand legs — one hind leg and one little foreleg — for one type, at
 * `size` (a multiplier from `LEG_SIZES`). Mirrored for the left.
 *
 * Every reach is written as `base + span * size` so the widest possible frog is
 * arithmetic rather than a guess: at `size` 1.22 no leg passes 19 units, which
 * is the width budget `appearance.js` sets out.
 *
 * Every id in `LEG_TYPES` must appear here; `tests/index.html` asserts it.
 */
function legShapes(type, size) {
  const line = (d) => s('path', { d });
  // The little front foot is the same on every frog: it is what makes the pose
  // read as "sitting", and varying it as well made the poses look unrelated.
  const front = line('M 5.4,-2.8 q 2.2,1.8 1.3,3.2 M 6.7,0.4 l 1.7,-1 M 6.7,0.4 l 1.6,0.7');
  switch (type) {
    // Each thigh starts near the body's own edge and bulges *outside* the
    // silhouette before dropping to the foot. Drawn any tighter it disappears
    // behind the body's fill and every leg type looks like the same pair of
    // toes; the legs are drawn before the body so the join is hidden and only
    // the haunch shows.
    case 'splayed': {
      const out = 11.4 + 4.4 * size;
      return [
        line(`M 9.5,-13 C 15,-13.4 ${n(out + 2)},-8.6 ${n(out)},-1.8`),
        line(`M ${n(out)},-1.8 q 0.7,1.4 -0.4,1.8`),
        line(`M ${n(out - 0.4)},0 l 1.9,-1.4 M ${n(out - 0.4)},0 l 2.2,0.2 M ${n(out - 0.4)},0 l 1.3,1.3`),
        front,
      ];
    }
    case 'tucked': {
      // A tighter knee, not a shorter leg. Drawn any closer in than this the
      // foot lands under the body outline and the frog looks legless.
      const out = 10.8 + 3.6 * size;
      return [
        line(`M 8.6,-14 C 14.4,-15.4 ${n(out + 2.6)},-10.4 ${n(out)},-2.2`),
        line(`M ${n(out)},-2.2 q 1,1.5 0,2.2`),
        line(`M ${n(out)},0 l 1.6,-1.2 M ${n(out)},0 l 1.8,0.5`),
        front,
      ];
    }
    case 'webbed': {
      const out = 11 + 4.2 * size;
      return [
        line(`M 9.5,-12.4 C 14.6,-12.8 ${n(out + 2)},-7.6 ${n(out - 0.6)},-2`),
        // The web itself: a fan between the toes, with the toe bones across it.
        line(`M ${n(out - 2.8)},-0.4 Q ${n(out + 0.4)},-2.8 ${n(out + 2.3)},0.2`
          + ` Q ${n(out - 0.2)},1.1 ${n(out - 2.8)},-0.4 Z`),
        line(`M ${n(out - 0.6)},-2 L ${n(out - 2)},-0.1 M ${n(out - 0.6)},-2 L ${n(out + 0.3)},-1`
          + ` M ${n(out - 0.6)},-2 L ${n(out + 1.7)},-0.2`),
        front,
      ];
    }
    case 'sturdy': {
      const out = 11 + 3.8 * size;
      return [
        line(`M 9,-13.8 C 14.8,-14 ${n(out + 2.4)},-9 ${n(out + 0.6)},-1.6`),
        line(`M 9.6,-8.6 C 12.4,-9 ${n(out - 1.6)},-6.4 ${n(out - 2.4)},-1.6`),
        line(`M ${n(out - 2.6)},-1.6 q -0.2,1.6 0.4,1.9 l 3.4,0 q 0.6,-0.5 0.4,-1.9`),
        front,
      ];
    }
    default:
      return null;
  }
}

/**
 * The belly marking, drawn low and centred so it never fights the mouth.
 * Symmetric, so unlike the eyes and legs it is drawn whole rather than mirrored.
 *
 * `patch` and `speckled` are the only things in the world besides a pupil that
 * carry a fill, and they get it as an attribute rather than a rule in
 * `styles.css`: the stylesheet fills `.iso-frog-body` dark and children inherit
 * that, so a presentation attribute on the mark is what wins.
 *
 * Every id in `BELLY_TYPES` must appear here; `tests/index.html` asserts it.
 * `plain` draws nothing on purpose — an empty list is a valid answer, `null` is
 * what "I cannot draw this" means.
 */
function bellyShapes(type) {
  const line = (d) => s('path', { d });
  const dot = (cx, cy, r, fill) => s('circle', { cx, cy, r, fill });
  switch (type) {
    case 'plain':
      return [];
    // Every marking is kept to about the same number of strokes as the next
    // one. A busy belly beside a plain one stops reading as the same species
    // once the stage shrinks the frog to ~55px, which is the size that counts.
    case 'dotted':
      return [dot(-4.4, -8.4, 1.3, 'none'), dot(0.8, -9.4, 1.2, 'none'), dot(4.8, -7.4, 1.3, 'none'),
        dot(-1.6, -4.8, 1.2, 'none')];
    case 'speckled':
      return [dot(-4.6, -8.8, 0.8, 'currentColor'), dot(-0.6, -9.6, 0.75, 'currentColor'),
        dot(3.6, -8.4, 0.8, 'currentColor'), dot(-3.2, -5.4, 0.75, 'currentColor'),
        dot(1.2, -5, 0.8, 'currentColor')];
    case 'banded':
      return [line('M -8,-9 q 8,3.2 16,0'), line('M -6.6,-4.8 q 6.6,2.6 13.2,0')];
    case 'patch':
      // The one filled marking the spec asks for. It has to be *lighter* than
      // the body it sits on — a dark blob on a stroke-only character reads as a
      // hole punched through the frog rather than as a belly.
      return [s('ellipse', {
        cx: 0, cy: -7, rx: 6.4, ry: 4.2, fill: 'currentColor', 'fill-opacity': 0.5,
      })];
    case 'chevron':
      return [line('M -6.2,-9.4 l 6.2,3.6 l 6.2,-3.6'), line('M -6.2,-5.2 l 6.2,3.6 l 6.2,-3.6')];
    default:
      return null;
  }
}

/** Whether `iso.js` can draw every part of this appearance. */
export function hasAppearanceShapes({ eyes, legs, belly, brow }) {
  return eyeShapes(eyes, 1) !== null && legShapes(legs, 1) !== null
    && bellyShapes(belly) !== null && browShapes(brow, 1) !== null;
}

/**
 * How big one frog is drawn, the single source of truth for the whole stage.
 *
 * `frogLabel` needs the identical number to sit a name under its owner, so it
 * calls this rather than repeating the expression — with per-seat builds a
 * second copy would drift and names would land on the wrong frogs.
 */
export function frogScale({ host = false, build = 1 } = {}) {
  return (host ? 1.62 : 1.45) * build * (TILE_HALF_W / 26);
}

/** The appearance for one occupant: the host's fixed look, or the seat's. */
function lookOf(seat, host) {
  return host ? HOST_APPEARANCE : appearanceForSeat(seat);
}

/**
 * One frog, told apart by `color`, `label`, and the appearance its **seat**
 * gives it. Nothing here reads a role: see the note at the top of this section
 * and the head of `appearance.js`.
 */
export function frog(x, y, {
  color, dimmed = false, host = false, seat = null, eyesClosed = false,
} = {}) {
  const { sx, sy } = project(x, y);
  const look = lookOf(seat, host);
  // Scene state, not a trait (2.36): the same substitution for every player on
  // the stage, decided by what moment of the day it is and by nothing about
  // whose frog this is. Molly keeps her own eyes — she is the one walking.
  const eyes = eyesClosed && !host ? CLOSED_EYES : look.eyes;
  // Sized against the tile, so a frog stays about a tile wide whatever the
  // room. Molly is a touch bigger than the players.
  const scale = frogScale({ host, build: look.build });
  const cls = ['iso-frog', dimmed && 'is-dimmed', host && 'is-host'].filter(Boolean).join(' ');

  // Both halves from one set of numbers: the right side is drawn, then drawn
  // again inside a mirror.
  const paired = (shapes) => [
    s('g', {}, shapes()),
    s('g', { transform: 'scale(-1, 1)' }, shapes()),
  ];

  const body = s(
    'g',
    { class: 'iso-frog-body' },
    // Legs first, so the body sits in front of where they meet it.
    ...paired(() => legShapes(look.legs, look.legSize)),
    s('path', { d: FROG_SILHOUETTE }),
    ...bellyShapes(look.belly),
    s('path', { d: FROG_MOUTH }),
    s('circle', { class: 'iso-frog-pupil', cx: -2.8, cy: -17.6, r: 0.7 }),
    s('circle', { class: 'iso-frog-pupil', cx: 2.8, cy: -17.6, r: 0.7 }),
    // Eyes last: the bulges sit on top of the head and cover its outline.
    ...paired(() => eyeShapes(eyes, look.eyeSize)),
    // Brows last, over the eyeball they sit on.
    ...paired(() => browShapes(look.brow, look.eyeSize)),
  );

  return s(
    'g',
    { class: cls, transform: `translate(${sx.toFixed(1)}, ${sy.toFixed(1)})`, stroke: color, fill: 'none' },
    s(
      'g',
      { transform: `scale(${scale.toFixed(3)})` },
      s('ellipse', { class: 'iso-shadow', cx: 0, cy: 1.4, rx: 14, ry: 6.4 }),
      body,
    ),
  );
}

// --------------------------------------------------------------- emotions

/** The radius the faces below are drawn against; every other size scales to it. */
export const EMOTION_BUBBLE_R = 20;
/**
 * The face that rides on a speech bubble when a frog talks and emotes at once.
 * Barely smaller than the standalone one: at r=14 the strokes collapsed into a
 * blob next to 18px bubble text.
 */
export const EMOTION_BADGE_R = 19;

/**
 * The face for one emotion, in the design radius above. Strokes only — the
 * whole world is wireframe and an emoji glyph would sit outside the language.
 *
 * Every id in `EMOTIONS` must appear here; `tests/index.html` asserts it, and
 * that each face is drawn differently.
 */
function faceShapes(emotion) {
  const dot = (cx, cy, r = 1.8) => s('circle', { class: 'iso-emotion-pupil', cx, cy, r });
  const line = (d) => s('path', { d });
  // Anger and sadness are the one pair separated by which end of the brow is
  // the lower one — the mouth is turned down in both, so the mouth cannot
  // carry it (4.13). The brows are marked so a test can read that direction
  // off the endpoints rather than comparing markup, which two faces a unit
  // apart satisfy. A brow drawn as one straight `M x,y l dx,dy`.
  const brow = (d) => s('path', { class: 'iso-emotion-brow', d });

  switch (emotion) {
    case 'happy':
      return [line('M -9,-6 q 3,-4 6,0'), line('M 3,-6 q 3,-4 6,0'), line('M -8,2 q 8,9 16,0')];
    case 'sad':
      // Inner ends *up*, which is the whole of what separates this from
      // `angry` (4.13). It used to be `M -10,-11 l 6,3` — inner end down, the
      // same lean as anger, one unit shallower — so the two were the same
      // picture and the badge said the wrong word.
      return [dot(-5, -5), dot(5, -5), brow('M -11,-6 l 7,-5'), brow('M 11,-6 l -7,-5'),
        line('M -7,9 q 7,-7 14,0')];
    case 'surprised':
      return [s('circle', { cx: -5, cy: -5, r: 3.2 }), s('circle', { cx: 5, cy: -5, r: 3.2 }),
        s('circle', { cx: 0, cy: 6, r: 3.4 })];
    case 'smiling':
      return [dot(-5, -5), dot(5, -5), line('M -6,3 q 6,5 12,0')];
    case 'angry':
      return [dot(-5, -4), dot(5, -4), brow('M -11,-11 l 7,4'), brow('M 11,-11 l -7,4'),
        line('M -8,9 q 8,-8 16,0')];
    case 'confused':
      return [dot(-5, -5), line('M 2,-5 l 7,0'), line('M -7,5 q 3.5,-4 7,0 q 3.5,4 7,0'),
        line('M 8,-14 q 5,-3 5,1 q 0,3 -3,4')];
    case 'suspicious':
      return [line('M -10,-5 l 9,0'), line('M 1,-5 l 9,0'), dot(-5, -4, 1.4), dot(5, -4, 1.4),
        line('M 1,-11 q 4,-4 9,-1'), line('M -5,7 l 10,0')];
    case 'thoughtful':
      return [dot(-5, -6, 1.7), dot(5, -6, 1.7), line('M -4,7 l 8,-2'),
        s('circle', { cx: 11, cy: 9, r: 1.4 }), s('circle', { cx: 14, cy: 12.5, r: 1 })];
    case 'amused':
      return [line('M -9,-6 q 3,-4 6,0'), dot(5, -5), line('M -6,3 q 8,6 13,-2')];
    case 'nervous':
      return [dot(-5, -5, 1.5), dot(5, -5, 1.5), line('M -7,7 q 3,-3 6,0 q 3,3 6,0'),
        line('M 12,-8 q 3.5,4.5 0,6.5 q -3.5,-2 0,-6.5')];
    case 'relieved':
      return [line('M -9,-5 q 3,4 6,0'), line('M 3,-5 q 3,4 6,0'), line('M -6,4 q 6,4 12,0'),
        line('M 11,2 q 4,1 6,-1')];
    case 'smug':
      return [line('M -10,-4 q 4.5,-3 9,0'), line('M 1,-4 q 4.5,-3 9,0'), dot(-5, -4, 1.2),
        dot(5, -4, 1.2), line('M -5,5 q 6,5 11,-3'), line('M -11,-11 q 5,-3 9,-1')];
    default:
      return [];
  }
}

/**
 * One emotion as a round bubble, drawn at the local origin. Returns null for
 * anything that is not a known emotion, so a bad model answer draws nothing
 * rather than an empty box.
 */
/**
 * How far left of a face its name reaches (2.18), so a caller can leave room.
 * Measured rather than rendered — `.iso-emotion-name` is 15px bold, about
 * 8.6 user units a character, plus the gap.
 */
export function emotionLabelWidth(emotion) {
  const id = normalizeEmotion(emotion);
  return id ? id.length * 8.6 + 7 : 0;
}

export function emotionFace(emotion, { color, r = EMOTION_BUBBLE_R, tail = false, label = true } = {}) {
  const id = normalizeEmotion(emotion);
  if (!id) return null;
  const scale = r / EMOTION_BUBBLE_R;

  return s(
    'g',
    { class: `iso-emotion is-${id}`, stroke: color, fill: 'none', 'data-emotion': id },
    // The name of the face, to its left, in the same colour it is drawn in
    // (2.18). The stroke behind the glyphs — `paint-order` puts it underneath
    // — is black (2.23): every player colour is a light one against this
    // scene, so a white halo washed the letters out instead of separating
    // them. Dark behind light is what actually reads.
    label
      ? s(
        'text',
        {
          class: 'iso-emotion-name',
          x: (-r - 7).toFixed(1),
          y: (r * 0.34).toFixed(1),
          'text-anchor': 'end',
          fill: color,
          stroke: '#04100d',
        },
        id.charAt(0).toUpperCase() + id.slice(1),
      )
      : null,
    s('circle', { class: 'iso-emotion-box', cx: 0, cy: 0, r }),
    // An open V rather than a filled triangle: a solid tail would need to hide
    // the circle's stroke behind it, and nothing else here is filled.
    tail ? s('path', { class: 'iso-emotion-tail', d: `M ${-0.3 * r},${0.85 * r} l ${0.1 * r},${0.55 * r} l ${0.4 * r},${-0.4 * r}` }) : null,
    s('g', { class: 'iso-emotion-face', transform: `scale(${scale.toFixed(3)})` }, faceShapes(id)),
  );
}

/**
 * An emotion popping up over a frog's head (PROJECT.md 1.16), for a beat where
 * nobody is speaking. Sits inside the headroom a speech bubble already reserves.
 */
export function emotionBubble(x, y, { emotion, color, animate = true } = {}) {
  const face = emotionFace(emotion, { color, tail: true });
  if (!face) return null;
  const { sx, sy } = project(x, y);
  // Two nested groups on purpose: a CSS `transform` animation overrides an SVG
  // `transform` attribute on the same element, which would snap the bubble to
  // the origin. The outer group positions, the inner one animates.
  return s(
    'g',
    { transform: `translate(${sx.toFixed(1)}, ${(sy - 78).toFixed(1)})` },
    s('g', { class: popClass(animate) }, face),
  );
}

/**
 * The pop plays once per beat, not once per render (2.21).
 *
 * The stage is rebuilt on every render, and while generation runs the wait
 * ticker renders once a second — so an emotion that should appear once was
 * springing back into place every second for as long as the beat was on
 * screen. The animation therefore only goes on when the caller says this is a
 * new beat; the rest of the time the group is styled but still.
 */
function popClass(animate) {
  return animate ? 'iso-emotion-pop' : 'iso-emotion-pop is-settled';
}

/**
 * A speech bubble above a frog (PROJECT.md 1.12). Wraps to a fixed width and
 * grows downward from a fixed top edge, so a long line never leaves the frame.
 *
 * `emotion` rides on the box's bottom-left corner rather than stacking above
 * it: a second bubble overhead would need headroom the viewBox does not have.
 */
/**
 * Lines of a speech bubble visible at once (2.8).
 *
 * A window, not a limit: longer speech scrolls through it a line at a time as
 * the karaoke highlight moves. The bubble's height comes from this, and
 * `BUBBLE_HEADROOM` from that, so raising it zooms every scene out.
 */
export const BUBBLE_MAX_LINES = 2;

/**
 * The stage-direction chevrons that flank an `act` bubble (2.29) — how far
 * clear of the box they sit, and how big they are.
 *
 * They are horizontal, so they cost nothing in headroom: `BUBBLE_HEADROOM` is
 * what sets every scene's zoom, and growing it to make room for a decoration
 * would pull the whole castle away from the camera.
 */
const CHEVRON_GAP = 9;
const CHEVRON_W = 11;
const CHEVRON_H = 15;

/**
 * Screen width of one character of `.iso-bubble-text`, for sizing the box.
 *
 * Tuned against the 18px face in styles.css and deliberately generous. That
 * slack is what let the act variant go italic without a second constant: the
 * same face obliqued lays out to the same advances, and the overhang on the
 * last glyph is a fraction of the margin already there.
 *
 * **Re-measured for the all-bold rule (4.8) and left where it was**, which is
 * the answer the rule in CLAUDE.md is asking for rather than an exemption from
 * it. Every word in the box is now `font-weight: 700`, so the box has to fit
 * bold rather than regular; over the worst realistic 34-character line the
 * advance goes 8.58 → 9.19 units a character, or 291.8 → 312.3 for the line,
 * against the 377.4 of inner width this reserves. Bold eats 20 units of the 85
 * that were spare and leaves 65. Measured, not assumed — and `tests/ui.html`
 * puts the real rendered bold line against the real box, which is what actually
 * keeps this honest.
 */
const CHAR_W = 11.1;

/**
 * Screen width of one character of the header row (2.32) — the plain half, and
 * the bold half, which is the model and is wider.
 *
 * The same measurement as `CHAR_W`, and generous for the same reason. It exists
 * so a header can never be the thing that overflows the box: `tabW` is one of
 * the widths `width` takes a maximum over.
 *
 * **The name half is re-measured every time the name grows**, and that is the
 * rule in CLAUDE.md rather than an option. 8.8 covered a worst realistic 8.23
 * units a character at 14px with barely 7% to spare; 4.11 took the name to 17px
 * and 10.7; **4.12 takes it to 21px and 13.2**. Measured rather than scaled:
 * across every name the game has produced plus three long invented ones, the
 * widest is `Willowmere` at 9.79 units a character at 17px and **12.09 at
 * 21px**, and 13.2 restores the same 9% of margin 10.7 had. The model half is
 * untouched because the model is untouched: both points ask for a bigger
 * *player name*, and leaving the model at 14px is what makes the name read as
 * the bigger of the two.
 *
 * `.iso-bubble-model` is set in caps, and capitals are much wider — that is
 * where the 9.9 comes from against a measured worst realistic 8.23. Change
 * `text-transform` or either font size on those classes and these numbers have
 * to move in the same edit; `tests/ui.html` measures the real rendered header
 * against the real box, which is what actually keeps them honest.
 */
const HEADER_CHAR_W = 13.2;
const HEADER_BOLD_CHAR_W = 9.9;

/**
 * The frame round the `→ Corvin:` run (section 8 point 2), in the **target's**
 * seat colour.
 *
 * Padding either side of the run and the corner radius, in user units. The box
 * cannot grow to make room for any of it: `BUBBLE_HEADROOM` sets every scene's
 * zoom, 4.12 spent the last of the slack, and the bottom edge is solved against
 * the emotion badge (4.3). So the frame is drawn *behind* text that is already
 * placed, and costs nothing at all.
 *
 * **The horizontal padding is bounded by the space after the colon, and it is
 * not a matter of taste.** A word of this face at 18px advances a space of
 * about 4.7 units, and the frame is measured to the run's ink — so at 4 either
 * side the frame's right edge landed exactly on the first glyph of the next
 * word, measured at **-0.0 units of gap**, and the sentence read as starting
 * inside the chip. 2.5 leaves about 1.7, which is the most there is to have
 * while the run stays part of the line it is in. `tests/ui.html` prints that
 * gap in its own label, so the next person to reach for a rounder number sees
 * what it costs.
 */
const BUBBLE_TO_PAD_X = 2.5;
const BUBBLE_TO_PAD_Y = 2.5;
const BUBBLE_TO_R = 3.5;

/**
 * @param {number} x
 * @param {number} y
 * @param {object} options
 * @param {string} [options.variant] `'speech'` (the default) or `'act'` — a
 *   beat where the frog *did* something rather than said it (2.29). Same box,
 *   same karaoke, but dotted, italic, and flanked by chevrons so a narrated
 *   line is never mistaken for a line somebody spoke.
 * @param {?string} [options.toColor] the seat colour of the player this line is
 *   addressed to (section 8 point 2). The `→ Corvin:` run is drawn in it and
 *   framed with it; without it the run is drawn exactly as it always was.
 * @param {?{name: string, model: ?string, mark: ?string}} [options.speaker] the
 *   name tab (2.32, moved out of the box in 4.4): who is talking, in their own
 *   colour, and the shortened model behind them in bold parentheses. Omitted
 *   entirely when not given, which is what keeps a bare bubble the size it
 *   always was. `mark` is the team dot's colour (section 19 point 1), drawn left
 *   of the name; it widens the tab by `BUBBLE_TAB_DOT_W` and never heightens it.
 */
export function speechBubble(x, y, {
  text, color, to = null, toColor = null, maxChars = 34, emotion = null, word = null,
  animate = true, variant = 'speech', speaker = null,
} = {}) {
  const { sx, sy } = project(x, y);
  const act = variant === 'act';
  const lines = wrap(to ? `${toPrefix(to)} ${text}` : text, maxChars);
  const words = wordsOf(lines);
  // How many of those words are the addressee's (section 8 point 2). Counted
  // off the same string the prefix is composed from rather than assumed to be
  // two, because a chosen name is a model's own and could be more than one word.
  const toWords = to ? toPrefix(to).split(' ').filter(Boolean).length : 0;
  // Tuned to the 18px bubble text in styles.css — change both together.
  const lineHeight = 24;
  const padX = 17;
  const padTop = BUBBLE_PAD_TOP;
  const padBottom = BUBBLE_PAD_BOTTOM;
  // The window is fixed at BUBBLE_MAX_LINES however long the speech is, so the
  // headroom the stage reserves never has to grow (2.8). Longer text scrolls.
  const visible = Math.min(Math.max(lines.length, 1), BUBBLE_MAX_LINES);

  // The title is a **tab glued to the top of the box** (4.4), not a row inside
  // it. 2.32 chose the opposite and Konrad has overridden the aesthetic half of
  // that on purpose — he wants it to read as a separate object, divided from
  // what was said. The engineering half of 2.32 survives intact: the tab takes
  // the box's own dark fill, so it stays legible over a lit scene, and its
  // bottom edge *is* the box's top edge, so it is attached rather than floating.
  const header = speaker?.name
    ? {
      name: String(speaker.name),
      model: speaker.model ? String(speaker.model) : null,
      // The team dot's colour (section 19 point 1), or null before the Toads
      // are chosen and for Molly always.
      mark: speaker.mark ?? null,
    }
    : null;
  const tabH = header ? BUBBLE_TAB_H : 0;
  const dotW = header?.mark ? BUBBLE_TAB_DOT_W : 0;
  // A tab wider than the box's top edge would hang off the corner, so its width
  // is measured and folded into the box's like any other line. The name is
  // exactly its own characters; the model span carries the space and the
  // brackets, which is what the `+ 3` pays for; the dot is its own constant.
  const tabW = header
    ? dotW
      + header.name.length * HEADER_CHAR_W
      + (header.model ? (header.model.length + 3) * HEADER_BOLD_CHAR_W : 0)
      + BUBBLE_TAB_PAD_X * 2
    : 0;

  const width = Math.max(140, Math.min(maxChars, longest(lines)) * CHAR_W + padX * 2, tabW);
  const height = visible * lineHeight + padTop + padBottom;
  // Sit clear of the frog's head, which reaches about 55px above the anchor.
  // The box's *bottom* edge is what is pinned here and its top is derived, so
  // every extra unit of height — the bottom padding included — is paid for out
  // of BUBBLE_HEADROOM, and the tab above it on top of that.
  const top = sy - 58 - height;

  const lineGroup = s('g', { class: 'iso-bubble-lines' });
  // The frame round the addressee's name (section 8 point 2). Its own group,
  // drawn *before* `lineGroup` so it sits behind the words, and refilled by
  // `frameTo()` below rather than by `paint` — see the comment there for why it
  // is measured and not computed.
  const toGroup = s('g', { class: 'iso-bubble-to' });

  /**
   * Draws the window as it stands at `at` — the index of the word currently
   * being spoken, or null for "all of it, lit".
   *
   * The scroll is by whole lines and only when the highlight leaves the window
   * ("not continuously"): the current line is held at the bottom of the window,
   * so the line before it stays readable.
   */
  function paint(at) {
    const spoken = at === null ? words.length - 1 : Math.max(0, Math.min(at, words.length - 1));
    // `null` means "no karaoke": every word lit, and the window at the top,
    // because the start of a sentence is where a reader wants to begin.
    const currentLine = at === null ? 0 : (words[spoken]?.line ?? 0);
    const topLine = Math.max(0, Math.min(currentLine - (visible - 1), lines.length - visible));

    while (lineGroup.firstChild) lineGroup.removeChild(lineGroup.firstChild);
    for (let index = topLine; index < topLine + visible && index < lines.length; index += 1) {
      const row = s('text', {
        class: 'iso-bubble-text',
        x: 0,
        y: (top + padTop + 17 + (index - topLine) * lineHeight).toFixed(1),
        'text-anchor': 'middle',
      });
      for (const one of words.filter((candidate) => candidate.line === index)) {
        // A space of its own between words: `text-anchor: middle` centres the
        // whole line, so the gaps have to be real characters, not spacing.
        if (row.childNodes.length) row.append(document.createTextNode(' '));
        // The addressee's own words, marked so `frameTo()` can find them.
        // `data-to` carries the wrapped line they landed on, because the run
        // can straddle the wrap and each line it occupies gets a frame of its
        // own.
        //
        // **Marked, not tinted.** Painting the two words in the target's colour
        // was the obvious other half of this and it fights the karaoke: a word
        // is `--word-unsaid` before it is spoken, `--text` after and white
        // while (2.17, 5.11), and a word wearing a seat colour instead is a
        // word the reader cannot tell has been said. The frame is what carries
        // the colour; the words stay part of the sentence.
        const isTo = toWords > 0 && one.index < toWords;
        row.append(s(
          'tspan',
          {
            class: 'iso-bubble-word'
              + (at === null || one.index < spoken ? ' is-said' : '')
              + (at !== null && one.index === spoken ? ' is-now' : '')
              + (isTo ? ' is-to' : ''),
            ...(isTo ? { 'data-to': String(index) } : {}),
            // No inline fill on the current word (2.17): it used to take the
            // speaker's colour, which against near-white text reads as *darker*
            // — the opposite of a highlight. The stylesheet makes it white.
          },
          one.text,
        ));
      }
      lineGroup.append(row);
    }
    frameTo();
  }

  /**
   * Draws the frame round whatever of the `→ Corvin:` run is on screen — **by
   * measuring the glyphs, never by counting characters** (section 8 point 2).
   *
   * The arithmetic version was written first and cannot work, and the reason is
   * worth keeping. A line is one `<text x="0" text-anchor="middle">`: the
   * browser centres it on its *rendered* width, which depends on every
   * character in it. `CHAR_W` is 11.1 and is deliberately generous — a real
   * bold 18px line measures about 8 units a character — so a frame placed from
   * `-line.length * CHAR_W / 2` starts a couple of characters left of the text
   * and is a third too wide. Worse, the error is content-dependent: a line of
   * `i`s and a line of `W`s centre in different places, so no single per-glyph
   * constant fixes both the width and the origin.
   *
   * So it is `getBBox()` on the marked words, which is exact and needs no
   * constant at all. The price is that it only answers **once the stage is in
   * the document** — `renderScene` builds detached, where a bbox is zeroes —
   * which is `followWord`'s and `fitRoster`'s situation exactly: the node
   * carries a `fit()` and `day.js` calls it at the tail of `render()`. The
   * karaoke's own repaints already run mounted, so they need nothing.
   *
   * A run scrolled out of the two-line window has no words drawn and so gets no
   * frame, which falls out of `paint` only drawing the visible lines.
   */
  function frameTo() {
    while (toGroup.firstChild) toGroup.removeChild(toGroup.firstChild);
    if (!toWords || !toColor) return;
    /** @type {Map<string, {x0: number, y0: number, x1: number, y1: number}>} */
    const byLine = new Map();
    for (const span of lineGroup.querySelectorAll('[data-to]')) {
      let box;
      try { box = span.getBBox(); } catch { return; }
      // Detached, or a line that has not been laid out: nothing to frame, and
      // a zero-width rect on the left edge of the box would be worse than none.
      if (!box || box.width <= 0 || box.height <= 0) continue;
      const key = span.getAttribute('data-to');
      const seen = byLine.get(key);
      const one = { x0: box.x, y0: box.y, x1: box.x + box.width, y1: box.y + box.height };
      byLine.set(key, seen ? {
        x0: Math.min(seen.x0, one.x0), y0: Math.min(seen.y0, one.y0),
        x1: Math.max(seen.x1, one.x1), y1: Math.max(seen.y1, one.y1),
      } : one);
    }
    for (const box of byLine.values()) {
      toGroup.append(s('rect', {
        class: 'iso-bubble-to-frame',
        stroke: toColor,
        // The same colour behind it at a low `fill-opacity` (the stylesheet's).
        // A hairline outline in a seat colour is almost nothing at the size a
        // bubble is drawn; the wash is what actually says whose name this is,
        // and it stays well clear of the text's own contrast.
        fill: toColor,
        x: (box.x0 - BUBBLE_TO_PAD_X).toFixed(1),
        y: (box.y0 - BUBBLE_TO_PAD_Y).toFixed(1),
        width: (box.x1 - box.x0 + BUBBLE_TO_PAD_X * 2).toFixed(1),
        height: (box.y1 - box.y0 + BUBBLE_TO_PAD_Y * 2).toFixed(1),
        rx: BUBBLE_TO_R,
      }));
    }
  }

  paint(word);

  // The brackets a stage direction is written between (2.29). Drawn rather than
  // set as glyphs so they take the speaker's own stroke, like everything else
  // on this stage, and so their size does not follow the text.
  const chevronY = top + height / 2;
  const chevron = (side) => {
    const outer = side * (width / 2 + CHEVRON_GAP + CHEVRON_W);
    const inner = side * (width / 2 + CHEVRON_GAP);
    return s('path', {
      class: 'iso-bubble-chevron',
      stroke: color,
      d: `M ${inner.toFixed(1)},${(chevronY - CHEVRON_H).toFixed(1)}`
        + ` L ${outer.toFixed(1)},${chevronY.toFixed(1)}`
        + ` L ${inner.toFixed(1)},${(chevronY + CHEVRON_H).toFixed(1)}`,
    });
  };

  // The tab (4.4), drawn *before* the box so the box's own top line lands on
  // top of it: the tab's path has no bottom segment of its own, so what closes
  // it — and what fills it — is the edge it shares with the box. That is the
  // whole of "glued": one line between the two, drawn once, by the box.
  const tab = header
    ? s('path', {
      class: 'iso-bubble-tab',
      stroke: color,
      d: `M ${(-width / 2).toFixed(1)},${top}`
        + ` v ${-(tabH - BUBBLE_TAB_R)}`
        + ` a ${BUBBLE_TAB_R},${BUBBLE_TAB_R} 0 0 1 ${BUBBLE_TAB_R},${-BUBBLE_TAB_R}`
        + ` h ${(tabW - 2 * BUBBLE_TAB_R).toFixed(1)}`
        + ` a ${BUBBLE_TAB_R},${BUBBLE_TAB_R} 0 0 1 ${BUBBLE_TAB_R},${BUBBLE_TAB_R}`
        + ` v ${tabH - BUBBLE_TAB_R}`,
    })
    : null;

  const bubble = s(
    'g',
    { class: `iso-bubble${act ? ' is-act' : ''}`, transform: `translate(${sx.toFixed(1)}, 0)` },
    tab,
    s('path', {
      class: 'iso-bubble-box',
      stroke: color,
      d: `M ${-width / 2},${top} h ${width} a 7,7 0 0 1 7,7 v ${height - 14}`
        + ` a 7,7 0 0 1 -7,7 h ${-(width / 2 - 8)} l -8,11 l -3,-11 h ${-(width / 2 - 3)}`
        + ` a 7,7 0 0 1 -7,-7 v ${-(height - 14)} a 7,7 0 0 1 7,-7 z`,
    }),
    act ? chevron(-1) : null,
    act ? chevron(1) : null,
    // The header sits outside `lineGroup` on purpose (2.32). `update()` redraws
    // only that group, five times a second while the karaoke runs — a header
    // inside it would be torn down and rebuilt on every word.
    // The team dot, left of the name (section 19 point 1). Outside `lineGroup`
    // for the header's own reason, and outside the header's `<text>` because it
    // is drawn rather than typed.
    header?.mark
      ? s('circle', {
        class: 'iso-bubble-dot',
        cx: (-width / 2 + BUBBLE_TAB_PAD_X + BUBBLE_TAB_DOT_R).toFixed(1),
        cy: (top - tabH + BUBBLE_TAB_BASELINE - BUBBLE_TAB_DOT_RISE).toFixed(1),
        r: BUBBLE_TAB_DOT_R,
        fill: header.mark,
      })
      : null,
    header
      ? s(
        'text',
        {
          class: 'iso-bubble-header',
          x: (-width / 2 + BUBBLE_TAB_PAD_X + dotW).toFixed(1),
          y: (top - tabH + BUBBLE_TAB_BASELINE).toFixed(1),
          'text-anchor': 'start',
        },
        s('tspan', { class: 'iso-bubble-speaker', fill: color }, header.name),
        header.model ? s('tspan', { class: 'iso-bubble-model' }, ` (${header.model})`) : null,
      )
      : null,
    toGroup,
    lineGroup,
    (() => {
      const face = emotionFace(emotion, { color, r: EMOTION_BADGE_R });
      if (!face) return null;
      // The badge rides the bubble's bottom-left corner, and its name reaches
      // further left still (2.18) — so shift the whole thing right by the width
      // of the name. Everything then sits inside the bubble's own footprint
      // instead of hanging off the left edge of the scene.
      const shift = -width / 2 + emotionLabelWidth(emotion);
      // Sitting mostly *below* the bubble now rather than half inside it: once
      // the badge moved in off the corner it started clipping the last line.
      return s(
        'g',
        { transform: `translate(${shift.toFixed(1)}, ${(top + height + 6).toFixed(1)})` },
        s('g', { class: popClass(animate) }, face),
      );
    })(),
  );

  /**
   * Advances the karaoke without rebuilding the bubble.
   *
   * Only the text is redrawn: the box keeps its size, and — the reason this is
   * a method rather than a re-render — the emotion badge keeps its pop, which
   * would otherwise replay on every word.
   */
  bubble.update = paint;
  // The one layout read this box needs, and it can only be taken once the stage
  // is mounted — `renderScene` builds detached, where every bbox is zeroes. Same
  // shape and same reason as `thoughts.js`'s `follow()` and `roster.js`'s
  // `fit()`; `day.js` calls all three at the tail of `render()`.
  bubble.fit = frameTo;
  bubble.wordCount = words.length;
  return bubble;
}

/**
 * The `→ Corvin:` run, spelled in one place.
 *
 * It used to be written out twice — once in `speechBubble` and once in
 * `speechWords` — and those two have to agree about how a line splits or the
 * karaoke and the drawing disagree about how many words there are (2.29's
 * lesson: the line went out fully lit and was gone in `MIN_BEAT_MS`). Since
 * section 8 point 2 a third caller counts its words to know how much of the
 * line to frame, which made one place to spell it worth having.
 */
export function toPrefix(to) {
  return `→ ${to}:`;
}

/** How many words a line of speech will be lit one at a time (2.8). */
export function speechWordCount(text, { to = null, maxChars = 34 } = {}) {
  return speechWords(text, { to, maxChars }).length;
}

/**
 * The words a bubble will light, in order, each knowing its wrapped line and
 * whether it ends a sentence.
 *
 * Exported because the player paces the karaoke by how long each word is, and
 * that has to be the *same* split the bubble draws — a count would not say how
 * long anything is, and re-splitting in the view would drift from the wrap.
 */
export function speechWords(text, { to = null, maxChars = 34 } = {}) {
  return wordsOf(wrap(to ? `${toPrefix(to)} ${text}` : text, maxChars));
}

function longest(lines) {
  return lines.reduce((max, line) => Math.max(max, line.length), 0);
}

/** Every word, flattened, each knowing which wrapped line it landed on. */
function wordsOf(lines) {
  const out = [];
  lines.forEach((line, lineIndex) => {
    for (const text of line.split(' ')) {
      if (text) {
        out.push({
          text,
          line: lineIndex,
          index: out.length,
          // Trailing quotes and brackets come after the full stop, so look past
          // them: `alone."` ends a sentence just as much as `alone.` does.
          endsSentence: /[.!?…][)"'”’\]]*$/.test(text),
        });
      }
    }
  });
  return out;
}

/**
 * Wraps to `maxChars`, and **never truncates** (2.8). It used to cut at two
 * lines with an ellipsis, which is what made long speeches unreadable; the
 * bubble now shows a two-line window over the whole thing and scrolls it.
 */
function wrap(text, maxChars) {
  const words = String(text ?? '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    if (!line.length) line = word;
    else if (line.length + word.length + 1 <= maxChars) line += ` ${word}`;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * The team dot's glyph (section 19 point 1), and the gap between it and the
 * name, in user units.
 *
 * **A glyph, not a `<circle>`, because the name is centred and unmeasured.** A
 * tag is one `<text text-anchor="middle">`, so the browser places it off its
 * *rendered* width — and 8.2 learned that a position computed from a character
 * count misses that by a couple of characters and differently for every name.
 * A glyph inside the text flows with it, so it lands left of the name wherever
 * the name lands, with nothing to measure and nothing for `moveOccupant` to
 * carry separately: moving the text moves the dot.
 */
export const TEAM_DOT = '●';
const TEAM_DOT_GAP = 3;

/**
 * A frog's name tag. Drawn separately from the frog so every tag can sit in a
 * layer above every body — otherwise a frog in front hides the name behind it.
 *
 * `mark` is the team dot's colour (section 19 point 1), or null for none — which
 * is every tag until the Toads are chosen, and Molly's always. The tag knows a
 * colour and nothing about teams: which colour is `day.js`'s question, answered
 * off the log at the moment on screen.
 *
 * **The name stays centred under its owner, dot or no dot.** A dot added to the
 * front of a centred run pushes the name right by half its own width — about
 * five units, enough to read as a tag that has slid off its frog, which is the
 * drift `frogLabelAt` exists to prevent. So an invisible copy of the dot closes
 * the run, and the name is the middle of it. `visibility` rather than a zero
 * opacity so the dark halo the label is stroked with is not drawn round
 * nothing.
 */
export function frogLabel(x, y, { color, label, host = false, seat = null, mark = null } = {}) {
  const at = frogLabelAt(x, y, { host, seat });
  const dot = (hidden) => s('tspan', {
    class: 'iso-label-dot',
    ...(hidden ? { visibility: 'hidden', dx: TEAM_DOT_GAP } : { fill: mark }),
  }, TEAM_DOT);
  return s(
    'text',
    {
      class: 'iso-label',
      x: at.x.toFixed(1),
      y: at.y.toFixed(1),
      'text-anchor': 'middle',
      fill: color,
    },
    ...(mark
      ? [dot(false), s('tspan', { class: 'iso-label-name', dx: TEAM_DOT_GAP }, label), dot(true)]
      : [label]),
  );
}

/**
 * Where that tag sits, in screen units.
 *
 * Split out of `frogLabel` because a frog that *moves* after it is drawn — Molly
 * on her circuit of the Round Table (2.36) — has to take its name with it, and
 * the scale is per-seat (2.34): a second copy of the expression would drift and
 * a name would slide off its owner.
 */
export function frogLabelAt(x, y, { host = false, seat = null } = {}) {
  const { sx, sy } = project(x, y);
  const scale = frogScale({ host, build: lookOf(seat, host).build });
  return { x: sx, y: sy + 12 * scale + 16 };
}

// ------------------------------------------------------------ the touch (2.36)

/**
 * How far above a frog's anchor the fingertips land, in the frog's **own local
 * units** — the same units `FROG_RISE` is in, and one unit clear of it.
 *
 * It is local, and therefore scaled per frog, because a fixed screen distance
 * is a fixed distance from the *floor*, not from the head: a big frog was
 * touched on the brow and a small one had a hand hovering 13px over its crown.
 * The build varies by seat (2.34), so the reach has to as well.
 *
 * It clears the tallest brow a frog of that size can wear, so a bare-browed one
 * is touched with a few pixels to spare rather than through the skull. Going
 * finer than that would mean a per-brow height table for about five pixels.
 */
export const TOUCH_RISE = 30;
export const TOUCH_HAND_H = 34;

/**
 * …and the same thing in screen units, for one frog.
 *
 * The budget it answers to is `BUBBLE_HEADROOM`, exactly like `FROG_RISE`: the
 * viewBox reserves that much over the highest occupant and nothing else, so a
 * decoration reaching past it would zoom every scene in the castle out.
 * `tests/index.html` checks the worst case — the biggest build — against it.
 */
export function touchReach({ seat = null, host = false } = {}) {
  return TOUCH_RISE * frogScale({ host, build: lookOf(seat, host).build });
}

/**
 * A hand coming down on the top of a frog's head (2.36).
 *
 * Wireframe like everything else on this stage — an emoji or a raster glyph
 * would sit outside the language — and drawn once, at the local origin, with
 * the fingertips at (0, 0) and the wrist growing upward. The caller positions
 * it and animates it: two nested groups, because a transform written onto the
 * group that is being moved would fight the one that placed it (the same rule
 * the emotion pop is built on).
 *
 * @returns {SVGElement} whose `.pose(pose)` sets the frame from `touchPose`.
 */
export function touchHand(x, y, { color, seat = null } = {}) {
  const { sx, sy } = project(x, y);
  const reach = touchReach({ seat });
  const inner = s(
    'g',
    // Tipped over a little, and not symmetric: a hand square on to the camera
    // with four even fingers under a dome reads as a rake standing in a bucket.
    // The tilt, the thumb out to one side and the knuckle line across the back
    // are what make it a hand at the ~30px it is actually drawn at.
    { class: 'iso-touch-arm-tilt', transform: 'rotate(-13)' },
    // The back of the hand, filled with the scene's own dark so the fingers in
    // front of the frog's head stay readable.
    s('path', { class: 'iso-touch-palm', d: 'M -8.6,-11 C -10.4,-18.6 -7,-23.6 0,-23.6 C 7,-23.6 10.4,-18.6 8.6,-11 Z' }),
    s('path', { class: 'iso-touch-knuckles', d: 'M -8.6,-11.4 Q 0,-8.6 8.6,-11.4' }),
    // Four fingers, unevenly long and splaying slightly, reaching for the crown.
    s('path', {
      class: 'iso-touch-finger',
      d: 'M -7.2,-11 q -1.6,5.4 -1.2,9.4 M -2.4,-10.2 q -0.8,6.6 -0.2,10.6'
        + ' M 2.4,-10.2 q 0.8,6.4 0.4,9.8 M 6.8,-11 q 1.8,5 1.6,8.4',
    }),
    // The thumb, folded out to one side.
    s('path', { class: 'iso-touch-finger', d: 'M 8.8,-16.4 q 7,0.4 6.4,6.2 q -0.6,4 -4.6,4.2' }),
    // A wrist and a cuff, so the hand belongs to somebody.
    s('path', {
      class: 'iso-touch-cuff',
      d: `M -6.2,-22.4 L -7.6,-${TOUCH_HAND_H - 4} M 6.2,-22.4 L 7.6,-${TOUCH_HAND_H - 4}`
        + ` M -8.4,-${TOUCH_HAND_H - 4} Q 0,-${TOUCH_HAND_H} 8.4,-${TOUCH_HAND_H - 4}`,
    }),
  );
  // Three groups, not two, and for the same reason the emotion pop needs two:
  // whatever writes a transform owns that element's transform completely. The
  // outer one places the hand over the head, the middle one is the frame the
  // walk writes, and the tilt lives one level further in where nothing
  // overwrites it.
  const arm = s('g', { class: 'iso-touch-arm' }, inner);
  const node = s(
    'g',
    { class: 'iso-touch', transform: `translate(${sx.toFixed(1)}, ${(sy - reach).toFixed(1)})`, stroke: color, fill: 'none' },
    arm,
  );
  node.pose = (pose) => {
    arm.setAttribute('transform', `translate(0, ${(-pose.lift).toFixed(1)}) scale(${(1 + pose.press).toFixed(3)})`);
    node.setAttribute('opacity', pose.opacity.toFixed(2));
  };
  return node;
}

// ------------------------------------------- the robe (2.37) and the seal (2.39)

/**
 * A hooded figure's hem, shoulders, collar and peak, in screen units. Every one
 * of them is a floor rather than a taste, and every one was moved by looking at
 * a screenshot of the real stage.
 *
 * **The robe does not hide the frog by covering it.** That was the first design
 * and it failed twice, in the same way both times: a frog is 57px wide, 42px
 * tall and widest at the belly, so a shape that contains it at every build in
 * the catalogue is a shape 64 wide by 64 tall — and a garment with those
 * proportions reads as a lampshade, then as a rocket, then as a hooded lamp.
 * Worse, "contains it" is a geometry argument that has to hold at every build,
 * and each time it very nearly did: the frog's own outline came through the
 * seam where the hood met the shoulders, in the seat's own colour, which is
 * exactly the tell the robe exists to hide.
 *
 * So `paintRobes` draws the frog at **opacity 0** for as long as it is hooded,
 * and the robe is free to be shaped for legibility instead. Nothing to leak is
 * a stronger guarantee than something covered up, and it is a one-line
 * assertion rather than a containment proof. What is left here is proportion:
 *
 * - **The shoulders are much wider than the collar.** That step is the whole
 *   difference between a hooded figure and a chess pawn, and freeing the
 *   geometry is what finally allowed a real one: 24 out at the shoulder against
 *   15 at the collar.
 * - **The collar sits low**, well below the eyes of the largest build, because
 *   the reveal is the hood going back and the face coming out from under it —
 *   and the cowl bunches on the collar rather than vanishing, so there has to be
 *   room for the bunch under the eyes as well.
 * - **The hem reaches below the anchor**, not exactly to it: a hem that met the
 *   floor at `y = 0` cut a flat line across the bottom of the cloth.
 */
export const ROBE_HEM_HALF = 28;
export const ROBE_HEM_Y = 1.5;
export const ROBE_SHOULDER_HALF = 24;
export const ROBE_SHOULDER_Y = -22;
export const ROBE_COLLAR_Y = -14;
export const ROBE_COLLAR_HALF = 16;
export const ROBE_TOP = -50;

/**
 * How far out the cowl itself swells, above the collar (5.3).
 *
 * The third shape 2.37 arrived at was still the second one: an ogive 40 wide
 * and 44 tall, tapering smoothly from the collar to a rounded point, which is a
 * **nose cone** whatever is drawn on it. Two numbers fix that and they pull
 * against each other, which is why both are named:
 *
 * - **The cowl is wider than it is tall.** 39 across against 36 up from the
 *   collar, where it used to be 40 across against 44. Cloth thrown over a head
 *   bulges out past the neck it lands on; a cone is the one silhouette that
 *   cannot.
 * - **…and still much narrower than the shoulders.** That step is 2.37's own
 *   rule and it is the whole difference between a hooded figure and a chess
 *   pawn, so the swell stops at 19.5 against the shoulders' 24. Widening it to
 *   the shoulders is the *other* failure mode — the tub — and there is a check
 *   on each side of it now rather than one.
 */
export const ROBE_COWL_HALF = 19.5;

/**
 * The head opening: wide, low, and the thing the point is actually about
 * (`PROJECT.md` section 5 point 3).
 *
 * It was a circle 19 across and 14 tall sitting two thirds of the way up a
 * cone, which reads as a porthole in a nose cone rather than as an opening in
 * cloth. **Wider than it is tall** is the rule — a cone's opening is the
 * opposite — and it sits low, close to the collar, where a face in a hood
 * actually is.
 *
 * `ROBE_BRIM` is the rolled front edge, drawn *outside* the opening rather than
 * across it: a hood's edge is a doubled band of cloth, and it is that band,
 * more than the silhouette, that says the shape is draped rather than moulded.
 */
export const ROBE_FACE = { cy: -29, rx: 12.5, ry: 9 };
export const ROBE_BRIM = { half: 15, y: -30, low: -17.2 };

/**
 * The eyes in the opening — fixed, and a function of **nothing** (5.3).
 *
 * This is the one part of the robe that had to be argued rather than drawn.
 * Point 3 asks for eyeballs with black pupils, and eyes are the strongest
 * identity signal a face has: `appearanceForSeat` deals five eye types and
 * three eye sizes precisely so that a frog's eyes say which seat it is. So
 * these are **not** eyes — they are the same two circles on every wearer, in
 * this file's constants, and `robe()` has no seat, no appearance and no build
 * to draw them from. They belong to the garment the way the brim does.
 *
 * They are the one deliberate fill in this world, following the same rule as a
 * frog's: a white ball with a dark circle in it, both set as presentation
 * attributes because the cowl's own fill is inherited and an attribute is what
 * beats it. An outline-only eye on this dark stage has nothing to look at you
 * with — which is the whole of "a nice comic style".
 */
export const ROBE_EYE = { x: 5.2, y: -29.4, r: 3.5, pupil: 1.6 };

/**
 * How far back the hood has to be before the garment's eyes have gone (5.3).
 *
 * The one frame this drawing must never produce is four eyes in one face: the
 * hood's pair and the wearer's, both half there. The face only clears the
 * collapsing cowl at about `hood = 0.79` (see `hoodBack` in `robes.js`), so a
 * third is early enough that the two never overlap, and late enough that the
 * eyes are not simply snapped off the moment the hood begins to move.
 *
 * It is one number because both halves of the crossing are solved against it —
 * the garment's eyes reach nothing here, and a host's head starts from nothing
 * here.
 */
export const EYES_GONE = 1 / 3;

/**
 * How much of the cowl is left standing when the hood is all the way back.
 *
 * A bunched collar, not nothing: it is still a robe. The floor is the eyes of
 * the largest build — a bunch any taller than 31 units is still across them and
 * the reveal shows a frog with no eyes — and `tests/index.html` checks the
 * arithmetic rather than the number.
 */
export const ROBE_HOOD_COLLAPSE = 0.92;

/**
 * Where the head in a host's robe is drawn, relative to the robe's own anchor
 * (`PROJECT.md` section 3 point 5).
 *
 * `frog()` draws from the feet up, so a frog placed at the robe's anchor stands
 * inside the cloth and only what rises past it is seen. That is the whole trick
 * — no clipping, no second drawing of a head, and her `HOST_BROW` and
 * `HOST_EYES` are the ones every other scene draws. Two numbers tune it and
 * both came out of a screenshot at 1536×760:
 *
 * - **The lift clears the *bunched cowl*, not the cloth.** At the bare anchor
 *   the collapsed cowl — which is opaque and drawn over her — lies across her
 *   grin, and what is left is eyes and brows over a collar. That is precisely
 *   the frame `SHED_FROM` exists to avoid at the Toads' reveal ("we see their
 *   faces" wants the mouth), and here the robe never fades, so nothing would
 *   ever finish the job. At 13 the whole face is above the bunch.
 * - **The scale is under 1.** Her own 1.62 puts the widest part of her body
 *   level with the shoulder seam, so her outline crosses the cloth's edge and
 *   the figure reads as a barrel with a face on it rather than as a head coming
 *   out of a hood. At 0.86 nothing crosses the seam and what clears the cloth
 *   is a head.
 */
export const ROBE_HEAD_LIFT = 13;
export const ROBE_HEAD_SCALE = 0.86;

/**
 * A hooded figure (2.37), and the one drawing in this file that is deliberately
 * a function of **nothing**.
 *
 * `frog()` is a pure function of a seat — five eye types, five brows, four leg
 * types, six bellies and three size multipliers, all dealt by
 * `appearanceForSeat`. That is what makes 1.4 hold, and it is exactly what
 * makes a *robed* frog dangerous: point 37 asks for figures we cannot identify,
 * and a hood over a body whose build still varies by seat says which seat it is
 * at a glance. A robe sized to the frog underneath would say it just as loudly.
 *
 * So this takes no seat, no appearance and no build. Every hooded figure in the
 * castle is the same shape, the same size and the same colour, and none of them
 * carries `data-seat`. `tests/index.html` renders a chamber of them twice with
 * the cast permuted and asserts every `.iso-robe` is byte-identical.
 *
 * **`host: true` is the one exception, and it is Molly's alone** (`PROJECT.md`
 * section 3 point 5). It draws a frog in the opening, so the figure collecting
 * the envelope has a face instead of being a fourth stranger in the room. It
 * takes no seat and no appearance either — it is a flag, and the frog it draws
 * is always `HOST_APPEARANCE` in `HOST_COLOR`, hard-wired here rather than
 * passed in. That is what keeps the two halves of this primitive from pulling
 * against each other: **a robe with a head in it can never be handed a seat**,
 * so no amount of calling it differently can make a Toad identifiable. The head
 * sits *behind* the cloth and *behind* the cowl, so with the hood up it is
 * covered by the cowl's own opaque fill and only a hood posed back shows it.
 *
 * @returns {SVGElement} with `.place(x, y)` in tile coordinates and
 *   `.pose({hood, opacity})`, where `hood` is 0 for up over the head and 1 for
 *   fallen back on the shoulders.
 */
export function robe(x, y, { color = ROBE_COLOR, host = false } = {}) {
  const W = ROBE_COWL_HALF;
  // The opening and what is in it, in one group so the hood going back takes
  // the whole face away at once: a stray eyeball over a frog that has come into
  // view would be the two-faces frame the reveal exists to avoid.
  const opening = s(
    'g',
    { class: 'iso-robe-opening' },
    // The dark inside the hood. **Wide, low, and wider than it is tall** — a
    // small round void high in a tall shape is a porthole, which is how this
    // read for four iterations. Unstroked it is invisible on this dark stage
    // and the cowl goes back to being a solid dome, so the rim is what makes it
    // a hole rather than a smudge.
    s('ellipse', {
      class: 'iso-robe-void', cx: 0, cy: ROBE_FACE.cy, rx: ROBE_FACE.rx, ry: ROBE_FACE.ry,
    }),
    // Two eyes, and the same two on every wearer (5.3). See `ROBE_EYE`: they
    // are the garment's, not a frog's, and there is no seat here to draw them
    // from. They are a group of their own because they go **before** the dark
    // they sit in — see `pose`.
    s('g', { class: 'iso-robe-eyes' }, ...[-1, 1].flatMap((side) => [
      s('circle', {
        class: 'iso-robe-eye',
        cx: n(side * ROBE_EYE.x), cy: ROBE_EYE.y, r: ROBE_EYE.r, fill: EYE_WHITE,
      }),
      s('circle', {
        class: 'iso-robe-pupil',
        cx: n(side * ROBE_EYE.x), cy: ROBE_EYE.y, r: ROBE_EYE.pupil,
        fill: EYE_PUPIL, stroke: 'none',
      }),
    ])),
  );
  const cowl = s(
    'g',
    { class: 'iso-robe-cowl' },
    s('path', {
      class: 'iso-robe-hood',
      // Drawn *up* from the collar rather than down from the peak, because the
      // collar is the join that has to read — and the collar sits *below* the
      // body's own shoulder line, so the cloth overlaps it rather than meeting
      // it, the way a cowl is draped over shoulders rather than bolted to them.
      //
      // It is as low as it is because of the reveal: at a collar 20 up the hood
      // came back and the frogs read as peering over a wall, with the grin
      // still under the cloth. "We see their faces" wants the mouth too.
      //
      // **It swells out past the collar and then comes back in to it** (5.3),
      // which is the difference between cloth thrown over a head and a cone
      // machined onto a neck, and the crown is off centre so the point falls to
      // one side the way a hood's does. See `ROBE_COWL_HALF`.
      d: `M ${-ROBE_COLLAR_HALF},${ROBE_COLLAR_Y}`
        + ` C ${-W - 1},-22 ${-W - 0.5},-35 -13.5,-42`
        + ` L -2,${ROBE_TOP}`
        + ` C 7,-47 ${W - 3},-39 ${W - 1.5},-30`
        + ` C ${W + 0.5},-24 ${W - 1},-17 ${ROBE_COLLAR_HALF},${ROBE_COLLAR_Y} Z`,
    }),
    opening,
    // The brim: the rolled front edge, drawn **outside** the opening rather
    // than across it. A hood's edge is a doubled band of cloth, and that band
    // is what says the face is *inside* the hood rather than painted on it.
    s('path', {
      class: 'iso-robe-brim',
      fill: 'none',
      d: `M ${-ROBE_BRIM.half},${ROBE_BRIM.y} Q ${-ROBE_BRIM.half + 0.5},${ROBE_BRIM.low - 0.4}`
        + ` 0,${ROBE_BRIM.low} Q ${ROBE_BRIM.half - 0.5},${ROBE_BRIM.low - 0.4}`
        + ` ${ROBE_BRIM.half},${ROBE_BRIM.y}`,
    }),
  );
  const body = s(
    'g',
    { class: 'iso-robe-body' },
    s('path', {
      class: 'iso-robe-cloth',
      d: `M ${-ROBE_HEM_HALF},${ROBE_HEM_Y} C -28,-9 -26,-17 ${-ROBE_SHOULDER_HALF},${ROBE_SHOULDER_Y}`
        + ` Q 0,-15 ${ROBE_SHOULDER_HALF},${ROBE_SHOULDER_Y}`
        + ` C 26,-17 28,-9 ${ROBE_HEM_HALF},${ROBE_HEM_Y}`
        + ` Q 0,10 ${-ROBE_HEM_HALF},${ROBE_HEM_Y} Z`,
    }),
    // **Sleeves, meeting in front.** After the hood this is the strongest cue
    // that the shape is a person in a garment rather than an object: two arms
    // coming down and hands folded at the waist. Without them a straight-sided
    // cloak is a bell. They sit below the collar, where the hood's own fill
    // cannot cover them.
    s('path', {
      class: 'iso-robe-sleeve',
      fill: 'none',
      d: 'M -21,-19 Q -16,-8 -4,-7 M 21,-19 Q 16,-8 4,-7',
    }),
    s('path', {
      class: 'iso-robe-fold',
      fill: 'none',
      // Folds falling to the hem, and the hem itself: without them the cloth is
      // one flat shape and the figure has no front.
      d: 'M -12,-6 L -14,2 M 12,-6 L 14,2 M -25,0 Q 0,7 25,0',
    }),
  );
  // The head in the opening — Molly's, and only ever Molly's. It is the **first**
  // child, so the cloth is drawn over her body and the cowl over her face: with
  // the hood up she is a faceless cowl exactly as before, and only a hood posed
  // back shows her. No seat and no appearance reach this; see the note above.
  const head = host
    ? s(
      'g',
      {
        class: 'iso-robe-head',
        transform: `translate(0, ${-ROBE_HEAD_LIFT}) scale(${ROBE_HEAD_SCALE})`,
      },
      frog(0, 0, { host: true, color: HOST_COLOR }),
    )
    : null;
  // Two groups for the same reason the emotion pop needs two: whatever writes a
  // transform owns that element's transform completely, so the group that is
  // *placed* can never be the group that is *posed*.
  const node = s('g', { class: 'iso-robe', stroke: color, fill: 'none' }, head, body, cowl);
  const voidNode = cowl.querySelector('.iso-robe-void');
  const eyesNode = cowl.querySelector('.iso-robe-eyes');
  const headNode = node.querySelector('.iso-robe-head');
  // `z` so a robed figure can stand on something that is not the floor — the
  // endless stair (2.40) is 45 treads over one footprint. Optional, so the
  // sealing's `place(x, y)` is unchanged.
  node.place = (tx, ty, tz = 0) => {
    const spot = project(tx, ty, tz);
    node.setAttribute('transform', `translate(${spot.sx.toFixed(1)}, ${spot.sy.toFixed(1)})`);
    return node;
  };
  node.pose = ({ hood = 0, opacity = 1 } = {}) => {
    const k = Math.min(1, Math.max(0, Number(hood) || 0));
    // The hood falls *back*, which in an isometric view is up and away from the
    // camera: it collapses onto the collar and bunches there. Scaling about that
    // line rather than sliding the whole cowl down is what keeps the collar in
    // place while the face comes out from under it.
    //
    // `ROBE_HOOD_COLLAPSE` is a floor rather than a taste; see the note on it.
    cowl.setAttribute(
      'transform',
      `translate(${(-6 * k).toFixed(1)}, ${(-3 * k).toFixed(1)})`
      + ` translate(0, ${ROBE_COLLAR_Y}) scale(1, ${(1 - ROBE_HOOD_COLLAPSE * k).toFixed(3)})`
      + ` translate(0, ${-ROBE_COLLAR_Y})`,
    );
    // The void goes first and fastest: a dark hole still sitting over a face
    // that has come into view reads as a smudge rather than as a hood going back.
    //
    // **And the eyes go faster still** (5.3), because they are the one thing on
    // this stage that the frog underneath also has. The face only clears the
    // collapsing cowl at about `hood = 0.79`, so gone by a third the garment's
    // pair has left long before the wearer's arrives and there is never a frame
    // with two sets of eyes in it.
    voidNode.setAttribute('opacity', Math.max(0, 1 - k * 2).toFixed(2));
    eyesNode.setAttribute('opacity', Math.max(0, 1 - k / EYES_GONE).toFixed(2));
    // **And the head comes in on the hood, exactly as a Toad's does** (5.3).
    // Molly is the only figure that has one, and she is never posed with the
    // hood up — but "covered by the cowl" was a containment argument, which is
    // the one thing 2.37 learned not to trust: her brow arcs reach 21 units out
    // where the cowl reaches 19, so a hooded host has always shown a pair of
    // white eyes and two brows either side of the cloth. `paintRobes` answers
    // that for a Toad by not drawing the frog at all, and this is the same
    // answer inside the primitive. Nothing to leak, rather than something
    // covered up.
    //
    // It waits for `EYES_GONE`, so it starts from nothing at the moment the
    // garment's own pair has finished going and reaches 1 with the hood: the
    // one frame this drawing must never produce is a face with four eyes in it.
    headNode?.setAttribute(
      'opacity',
      Math.max(0, (k - EYES_GONE) / (1 - EYES_GONE)).toFixed(2),
    );
    node.setAttribute('opacity', Math.min(1, Math.max(0, Number(opacity))).toFixed(2));
    return node;
  };
  node.place(x, y);
  node.pose({ hood: 0, opacity: 1 });
  return node;
}

/** The red of a sealing candle, and of the wax it drips (2.39). */
export const WAX_RED = '#c2413a';

/**
 * A sheet of paper lying flat on a table (2.39).
 *
 * A rhombus rather than a rectangle: everything else on this floor is projected,
 * and a screen-aligned rectangle reads as a sticker stuck over the scene rather
 * than as an object lying on the table.
 *
 * @returns {SVGElement} with `.place(x, y, z)` in tile coordinates and
 *   `.pose({written, lift, opacity})`, where `written` is how much of the name
 *   has been put down, 0 to 1.
 */
export function sheet() {
  const lines = [-3.2, -1, 1.2].map((dy, index) => s('path', {
    class: 'iso-prop-ink',
    fill: 'none',
    d: `M ${-8 + index},${dy} L ${6 - index},${dy - 1.6}`,
  }));
  const node = s(
    'g',
    { class: 'iso-sheet', fill: 'none' },
    s('path', { class: 'iso-prop-paper', d: 'M 0,-7 L 15,0 L 0,7 L -15,0 Z' }),
    s('g', { class: 'iso-prop-writing' }, ...lines),
  );
  let base = project(0, 0, 0);
  let raised = 0;
  const settle = () => {
    node.setAttribute('transform', `translate(${base.sx.toFixed(1)}, ${(base.sy - raised).toFixed(1)})`);
  };
  node.place = (x, y, z = 0) => { base = project(x, y, z); settle(); return node; };
  node.pose = ({ written = 1, lift = 0, opacity = 1 } = {}) => {
    raised = Number(lift) || 0;
    settle();
    node.setAttribute('opacity', Math.min(1, Math.max(0, Number(opacity))).toFixed(2));
    // The strokes appear one at a time, so the writing *happens* rather than
    // simply being there when the frame arrives.
    lines.forEach((line, index) => {
      const share = Math.min(1, Math.max(0, Number(written) * lines.length - index));
      line.setAttribute('opacity', share.toFixed(2));
    });
    return node;
  };
  node.pose({});
  return node;
}

/**
 * The envelope the name goes into: a flap that shuts, and a wax seal that grows
 * on it (2.39).
 *
 * @returns {SVGElement} with `.place(x, y, z)` and
 *   `.pose({flap, seal, lift, opacity})` — `flap` 1 is open, 0 is shut;
 *   `seal` 0 to 1 grows the wax.
 */
export function envelope() {
  const flapNode = s('path', { class: 'iso-prop-flap', fill: 'none', d: 'M -18,0 L 0,-8.5 L 18,0' });
  const wax = s('circle', { class: 'iso-prop-wax', cx: 0, cy: 0, r: 4.4, fill: WAX_RED, stroke: WAX_RED });
  const node = s(
    'g',
    { class: 'iso-envelope', fill: 'none' },
    s('path', { class: 'iso-prop-paper', d: 'M 0,-8.5 L 18,0 L 0,8.5 L -18,0 Z' }),
    flapNode,
    wax,
  );
  let base = project(0, 0, 0);
  let raised = 0;
  let sized = 1;
  const settle = () => {
    node.setAttribute(
      'transform',
      `translate(${base.sx.toFixed(1)}, ${(base.sy - raised).toFixed(1)})`
      + (sized === 1 ? '' : ` scale(${sized.toFixed(3)})`),
    );
  };
  node.place = (x, y, z = 0) => { base = project(x, y, z); settle(); return node; };
  // `scale` so the same envelope can be a prop on a table and a thing carried
  // in a hand (2.40). At full size in Molly's hands it is 36 units across
  // against her 48-unit shoulders and read as a shield rather than as post.
  node.pose = ({ flap = 0, seal = 0, lift = 0, opacity = 1, scale = 1 } = {}) => {
    const open = Math.min(1, Math.max(0, Number(flap)));
    raised = Number(lift) || 0;
    sized = Number(scale) || 1;
    settle();
    node.setAttribute('opacity', Math.min(1, Math.max(0, Number(opacity))).toFixed(2));
    // The flap stands up as it opens, scaled about the fold, so the two lower
    // corners stay pinned to the envelope's own edge.
    flapNode.setAttribute('transform', `scale(1, ${(1 + open * 1.1).toFixed(3)})`);
    const grown = Math.min(1, Math.max(0, Number(seal)));
    wax.setAttribute('r', (4.4 * grown).toFixed(2));
    wax.setAttribute('opacity', grown > 0 ? '1' : '0');
    return node;
  };
  node.pose({});
  return node;
}

/**
 * A red candle, upright, with a flame (2.39). It tips over to drip on the seal.
 *
 * @returns {SVGElement} with `.place(x, y, z)` and `.pose({tilt, flame, opacity})`.
 */
export function candle() {
  const flameNode = s('path', {
    class: 'iso-prop-flame',
    d: 'M 0,-26 C 3.4,-21.5 3.2,-17.5 0,-16 C -3.2,-17.5 -3.4,-21.5 0,-26 Z',
    fill: '#f2c14e',
    stroke: '#f2c14e',
  });
  const inner = s(
    'g',
    { class: 'iso-candle-stick' },
    s('path', {
      class: 'iso-prop-wax-body',
      d: 'M -3.4,0 L -3.4,-16 L 3.4,-16 L 3.4,0 Z',
      fill: WAX_RED,
      stroke: WAX_RED,
    }),
    s('path', { class: 'iso-prop-wick', fill: 'none', d: 'M 0,-16 L 0,-19' }),
    flameNode,
  );
  const node = s('g', { class: 'iso-candle', fill: 'none' }, inner);
  node.place = (x, y, z = 0) => {
    const spot = project(x, y, z);
    node.setAttribute('transform', `translate(${spot.sx.toFixed(1)}, ${spot.sy.toFixed(1)})`);
    return node;
  };
  node.pose = ({ tilt = 0, flame = 1, opacity = 1 } = {}) => {
    node.setAttribute('opacity', Math.min(1, Math.max(0, Number(opacity))).toFixed(2));
    inner.setAttribute('transform', `rotate(${Number(tilt).toFixed(1)})`);
    flameNode.setAttribute('opacity', Math.min(1, Math.max(0, Number(flame))).toFixed(2));
    return node;
  };
  node.pose({});
  return node;
}
