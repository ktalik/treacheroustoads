// Isometric wireframe primitives. Everything the simulation draws is vector,
// stroke-first, and built here from tile coordinates (PROJECT.md milestone 1.4).

import { normalizeEmotion } from '../emotions.js';

export const SVG_NS = 'http://www.w3.org/2000/svg';

// Half-width and half-height of one floor tile, plus the screen height of one
// unit of elevation. A 2:1 ratio gives the standard isometric look.
export const TILE_HALF_W = 26;
export const TILE_HALF_H = 13;
export const UNIT_Z = 20;

/** Headroom a two-line speech bubble needs above a frog, in screen units. */
export const BUBBLE_HEADROOM = 58 + 2 * 24 + 2 * 13;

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

/** A rowing boat, seen from the same angle as everything else. */
export function boat(x, y, w = 4.6, h = 1.9) {
  const x0 = x - w / 2;
  const x1 = x + w / 2;
  const y0 = y - h / 2;
  const y1 = y + h / 2;
  const lip = 0.42;

  return s(
    'g',
    { class: 'iso-boat' },
    s('polygon', {
      class: 'iso-hull',
      points: [pt(x0, y), pt(x + w * 0.1, y0), pt(x1, y), pt(x + w * 0.1, y1)].join(' '),
    }),
    s('polygon', {
      class: 'iso-gunwale',
      points: [pt(x0, y, lip), pt(x + w * 0.1, y0, lip), pt(x1, y, lip), pt(x + w * 0.1, y1, lip)].join(' '),
    }),
    s('line', { class: 'iso-edge', x1: project(x0, y).sx, y1: project(x0, y).sy, x2: project(x0, y, lip).sx, y2: project(x0, y, lip).sy }),
    s('line', { class: 'iso-edge', x1: project(x1, y).sx, y1: project(x1, y).sy, x2: project(x1, y, lip).sx, y2: project(x1, y, lip).sy }),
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

/**
 * One frog. Every frog is drawn from exactly the same path data — the shape can
 * never hint at who is a Toad — and is told apart only by `color` and `label`.
 */
export function frog(x, y, { color, dimmed = false, host = false } = {}) {
  const { sx, sy } = project(x, y);
  // Sized against the tile, so a frog stays about a tile wide whatever the
  // room. Molly is a touch bigger than the players.
  const scale = (host ? 1.62 : 1.45) * (TILE_HALF_W / 26);
  const cls = ['iso-frog', dimmed && 'is-dimmed', host && 'is-host'].filter(Boolean).join(' ');

  const body = s(
    'g',
    { class: 'iso-frog-body' },
    // Haunches and feet.
    s('path', { d: 'M -13,-4 q -5,4 -3,8 M 13,-4 q 5,4 3,8' }),
    s('path', { d: 'M -16,4 l -5,2 m 5,-2 l -4,4 M 16,4 l 5,2 m -5,-2 l 4,4' }),
    // Body.
    s('ellipse', { cx: 0, cy: -8, rx: 13, ry: 9 }),
    // Head.
    s('path', { d: 'M -10,-15 q 10,-9 20,0 q -10,5 -20,0 Z' }),
    // Eyes — same on every frog.
    s('circle', { cx: -5.4, cy: -17.4, r: 3.1 }),
    s('circle', { cx: 5.4, cy: -17.4, r: 3.1 }),
    s('circle', { class: 'iso-frog-pupil', cx: -5.4, cy: -17.4, r: 1 }),
    s('circle', { class: 'iso-frog-pupil', cx: 5.4, cy: -17.4, r: 1 }),
  );

  return s(
    'g',
    { class: cls, transform: `translate(${sx.toFixed(1)}, ${sy.toFixed(1)})`, stroke: color, fill: 'none' },
    s(
      'g',
      { transform: `scale(${scale.toFixed(3)})` },
      s('ellipse', { class: 'iso-shadow', cx: 0, cy: 2, rx: 15, ry: 7 }),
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

  switch (emotion) {
    case 'happy':
      return [line('M -9,-6 q 3,-4 6,0'), line('M 3,-6 q 3,-4 6,0'), line('M -8,2 q 8,9 16,0')];
    case 'sad':
      return [dot(-5, -5), dot(5, -5), line('M -10,-11 l 6,3'), line('M 10,-11 l -6,3'),
        line('M -7,9 q 7,-7 14,0')];
    case 'surprised':
      return [s('circle', { cx: -5, cy: -5, r: 3.2 }), s('circle', { cx: 5, cy: -5, r: 3.2 }),
        s('circle', { cx: 0, cy: 6, r: 3.4 })];
    case 'smiling':
      return [dot(-5, -5), dot(5, -5), line('M -6,3 q 6,5 12,0')];
    case 'angry':
      return [dot(-5, -4), dot(5, -4), line('M -11,-11 l 7,4'), line('M 11,-11 l -7,4'),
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

export function speechBubble(x, y, { text, color, to = null, maxChars = 34, emotion = null, word = null, animate = true } = {}) {
  const { sx, sy } = project(x, y);
  const lines = wrap(to ? `→ ${to}: ${text}` : text, maxChars);
  const words = wordsOf(lines);
  // Tuned to the 18px bubble text in styles.css — change both together.
  const lineHeight = 24;
  const padX = 17;
  const padY = 13;
  // The window is fixed at BUBBLE_MAX_LINES however long the speech is, so the
  // headroom the stage reserves never has to grow (2.8). Longer text scrolls.
  const visible = Math.min(Math.max(lines.length, 1), BUBBLE_MAX_LINES);
  const width = Math.max(140, Math.min(maxChars, longest(lines)) * 11.1 + padX * 2);
  const height = visible * lineHeight + padY * 2;
  // Sit clear of the frog's head, which reaches about 55px above the anchor.
  const top = sy - 58 - height;

  const lineGroup = s('g', { class: 'iso-bubble-lines' });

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
        y: (top + padY + 17 + (index - topLine) * lineHeight).toFixed(1),
        'text-anchor': 'middle',
      });
      for (const one of words.filter((candidate) => candidate.line === index)) {
        // A space of its own between words: `text-anchor: middle` centres the
        // whole line, so the gaps have to be real characters, not spacing.
        if (row.childNodes.length) row.append(document.createTextNode(' '));
        row.append(s(
          'tspan',
          {
            class: 'iso-bubble-word'
              + (at === null || one.index < spoken ? ' is-said' : '')
              + (at !== null && one.index === spoken ? ' is-now' : ''),
            // No inline fill on the current word (2.17): it used to take the
            // speaker's colour, which against near-white text reads as *darker*
            // — the opposite of a highlight. The stylesheet makes it white.
          },
          one.text,
        ));
      }
      lineGroup.append(row);
    }
  }
  paint(word);

  const bubble = s(
    'g',
    { class: 'iso-bubble', transform: `translate(${sx.toFixed(1)}, 0)` },
    s('path', {
      class: 'iso-bubble-box',
      stroke: color,
      d: `M ${-width / 2},${top} h ${width} a 7,7 0 0 1 7,7 v ${height - 14}`
        + ` a 7,7 0 0 1 -7,7 h ${-(width / 2 - 8)} l -8,11 l -3,-11 h ${-(width / 2 - 3)}`
        + ` a 7,7 0 0 1 -7,-7 v ${-(height - 14)} a 7,7 0 0 1 7,-7 z`,
    }),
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
  bubble.wordCount = words.length;
  return bubble;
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
  return wordsOf(wrap(to ? `→ ${to}: ${text}` : text, maxChars));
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
 * A frog's name tag. Drawn separately from the frog so every tag can sit in a
 * layer above every body — otherwise a frog in front hides the name behind it.
 */
export function frogLabel(x, y, { color, label, host = false } = {}) {
  const { sx, sy } = project(x, y);
  const scale = (host ? 1.62 : 1.45) * (TILE_HALF_W / 26);
  return s(
    'text',
    {
      class: 'iso-label',
      x: sx.toFixed(1),
      y: (sy + 12 * scale + 16).toFixed(1),
      'text-anchor': 'middle',
      fill: color,
    },
    label,
  );
}
