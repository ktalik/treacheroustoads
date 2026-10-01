// The places a day happens in, and where everyone stands while it does.
//
// A location is a vector structure (PROJECT.md milestone 1.15): a floor grid,
// the `walls` that enclose it as polylines, and the `objects` standing on it —
// furniture, plants and decoration, each with a stable id and a name. The ids
// are the point: a log entry can say *which* thing was used, and the episode
// can put the camera on it.
//
// Coordinates are in tile units on a flat grid; `iso.js` turns them into screen
// space. Each location owns its own contents and decides where its occupants
// go, so a phase only has to name a location and hand over the cast.

const TAU = Math.PI * 2;

/**
 * `count` positions evenly spaced on a circle — round tables, camp fires.
 * `gapTop` rotates the seats by half a step so the far side of the circle is
 * left empty, which is where Molly stands and where the tall props sit.
 */
function ring(cx, cy, radius, count, { gapTop = false } = {}) {
  const offset = gapTop ? -0.25 + 0.5 / count : -0.25;
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count + offset) * TAU;
    return { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius, facing: angle + Math.PI };
  });
}

/** `count` positions in rows of `perRow`, centred on (cx, cy). */
function rows(cx, cy, count, perRow, gapX = 1.8, gapY = 1.9) {
  const rowCount = Math.ceil(count / perRow);
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    const inRow = Math.min(perRow, count - row * perRow);
    return {
      x: cx + (col - (inRow - 1) / 2) * gapX,
      y: cy + (row - (rowCount - 1) / 2) * gapY,
      facing: Math.PI / 2,
    };
  });
}

/**
 * Two facing benches, the way five people sit in a small boat.
 *
 * `BENCH_ALONG` and `BENCH_SIDE` are declared with the hull further down, not
 * here: it is the seating and the hull *together* that either hold the cast or
 * do not (4.2), and a spacing changed without the hull is how the frogs came to
 * be sitting outside the boat in the first place.
 */
function benches(cx, cy, count) {
  return Array.from({ length: count }, (_, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const along = Math.floor(i / 2) - (Math.ceil(count / 2) - 1) / 2;
    return {
      x: cx + along * BENCH_ALONG,
      y: cy + side * BENCH_SIDE,
      facing: side < 0 ? Math.PI / 2 : -Math.PI / 2,
    };
  });
}

/**
 * The two walls an isometric room can show. The camera looks down the +x+y
 * diagonal, so `x = 0` and `y = 0` are the far edges: a wall there frames the
 * room without ever standing in front of anybody. Near-side walls are
 * deliberately absent — they would hide the whole cast.
 */
function backWalls(prefix, w, h, height) {
  return [
    { id: `${prefix}-wall-north`, name: 'the north wall', points: [[0, 0], [w, 0]], height },
    { id: `${prefix}-wall-west`, name: 'the west wall', points: [[0, 0], [0, h]], height },
  ];
}

// --- the breakfast table, and the hall that has to hold it (5.5) ------------
//
// "A bigger breakfast table — one that could fit up to 10 players on one side,
// and 20 players both sides."
//
// **The room is the binding constraint, not the table**, and the arithmetic
// says so before any code is written. A frog is about 2.5 tiles wide once
// projected, so a row of them steps `HALL_SEAT_STEP` (2.6) at a time; ten in a
// row therefore span 9 × 2.6 = **23.4 tiles**, and the hall was **twelve** wide.
// Widening the table alone cannot do it: a hall long enough for ten seats is
// more than twice the hall that existed, and every scene in it is drawn at the
// zoom that room implies. Breakfast, the morning chats and the afternoon all
// happen here, so that zoom is not a detail — it is the cost of the point.
//
// Which is why **this is the one location whose size is a function of the
// cast**, and that is a real change to what a location is rather than a bigger
// number. `hallPlan(count)` solves the room from the seating, `fit(count)`
// hands the stage a location built to it, and the static `grid`/`walls`/
// `objects` above are the same plan at `HALL_DEFAULT_CAST` for the callers that
// only want names and ids. A five-player breakfast therefore still happens in a
// five-player hall — the alternative, one room sized for twenty, would draw
// five frogs at half the size they are today for no reason at all.
//
// Two rules hold the geometry up, and both are checked as arithmetic:
//
//   - **`HALL_SEAT_OFFSET` is solved against the tabletop, not chosen.** The
//     far row stands *behind* the table, and depth sorts whole objects — so, by
//     4.2's rule, the table sorts by its far corner and every diner is drawn
//     over it. That is only right if the far row's feet land **above** the
//     table's far top edge on screen, or they would appear to be standing on
//     the tabletop. In screen units the feet sit at `-offset * TILE_HALF_H`
//     from the table's centre line and the far top edge at
//     `-(TABLE_DEPTH/2) * TILE_HALF_H - height * UNIT_Z`, which reduces to
//     `offset > TABLE_DEPTH/2 + height * UNIT_Z / TILE_HALF_H` — 1.90 tiles.
//     2.6 clears it, and being exactly `HALL_SEAT_STEP` it also lines the two
//     rows up in columns: `sx` is `(x - y) * TILE_HALF_W`, so a far diner sits
//     exactly two seats along from a near one instead of at an arbitrary
//     fraction of a step, which is the difference between reading as two sides
//     of a table and reading as one long zigzag.
//   - **A long table cannot sort between two rows of diners.** There is no
//     single depth key that is behind everyone on the far side and in front of
//     everyone on the near side once the table is longer than the rows are
//     apart, which at ten seats it always is. So it goes behind all of them —
//     the boat's lever (4.2), for the boat's reason: its diners are on both
//     sides of it and cannot be moved out of its way.
//
// **The cast is always split evenly between the two sides**, and the point's
// two numbers are then the same table read twice: ten a side is what twenty
// need, so a table that seats twenty seats ten on one side. The alternative
// reading — everyone on one side until there are more than ten of them — was
// tried and rejected on the pictures. It makes a ten-player hall *thirty* tiles
// long for a single row, draws its frogs at 24px where an even split draws them
// at 32, and is not what a breakfast table looks like anyway. Konrad plays a
// season of ten; that is the case it would have cost most.
//
// The one consequence to know: `HALL_PER_SIDE` is a **capacity**, asserted at a
// cast of twenty, and not a seating rule. Nothing caps a side at ten, so a cast
// of forty (which `MAX_SEATS` allows and nothing has ever measured) gets a
// twenty-a-side table and a very small frog rather than a third row.

/** Along the table, per seat. CLAUDE.md's row rule, on the axis it was written for. */
const HALL_SEAT_STEP = 2.6;
/**
 * The point's own number, and a **capacity** rather than a seating rule: the
 * table has to hold ten a side, which it does at a cast of twenty.
 */
export const HALL_PER_SIDE = 10;
/** From the table's centre line to a diner's feet — solved above, not chosen. */
const HALL_SEAT_OFFSET = 2.6;
/** The table itself. */
const HALL_TABLE_DEPTH = 1.5;
const HALL_TABLE_HEIGHT = 0.75;
/** How far the table runs past its end seats, both ends together. */
const HALL_TABLE_END = 1.8;
/** A table is a table even for a small cast; three players do not get a stool. */
const HALL_MIN_SEATS = 4;
/** West wall → the table's left end, and its right end → the east wall. */
const HALL_LEFT = 1.6;
const HALL_RIGHT = 1.6;
/** Back wall → the far row, and the near row → the front edge. */
const HALL_BACK = 2.0;
const HALL_FRONT = 1.9;
/**
 * Back wall → the table's centre line **when nobody sits behind it**.
 *
 * Only a cast of one leaves the far side empty, but paying for a far band that
 * holds nobody is the shape of "five people lost in a banqueting hall": the
 * room's depth is what the seating needs and no more, exactly as its width is.
 */
const HALL_TABLE_BACK = 2.2;
/**
 * Molly's two numbers: how far behind the far row she stands, and how much
 * screen room she needs beside the last diner (2.7 tiles of `x - y` is 70px,
 * against her own reach of 32 and a player's of 31).
 */
const HALL_HOST_BACK = 1.0;
const HALL_HOST_CLEAR = 2.7;
/** The cast the literal `castle-hall` above is written for. */
const HALL_DEFAULT_CAST = 6;

/**
 * From Molly's table's centre line to a chair, in her own chamber (section 7
 * point 1) — solved against the tabletop the way `HALL_SEAT_OFFSET` is, and
 * against a smaller table: `0.6 + 0.7 * UNIT_Z / TILE_HALF_H` is 1.68 tiles, so
 * 2.0 clears it with room to spare. See the location itself.
 */
const STUDY_SEAT_OFFSET = 2.0;

/**
 * How the cast divides between the two sides of the table: evenly, with the odd
 * one on the near side where the camera is.
 */
export function hallSides(count) {
  const n = Math.max(1, Math.round(Number(count) || 0) || 1);
  const near = Math.ceil(n / 2);
  return { near, far: n - near };
}

const round1 = (value) => Math.round(value * 10) / 10;

/**
 * The hall solved from the cast: the table, the two seat rows and the room.
 *
 * Pure and exported, so the whole of 5.5 is checkable as numbers — that ten a
 * side fit inside the table, that the table fits inside the room, that no two
 * neighbours are closer than the overlap rule allows, and that a small cast
 * still gets a small hall.
 */
export function hallPlan(count) {
  const { near, far } = hallSides(count);
  const perSide = Math.max(HALL_MIN_SEATS, near, far);
  const tableLen = (perSide - 1) * HALL_SEAT_STEP;
  const tableW = tableLen + HALL_TABLE_END;
  const cx = round1(HALL_LEFT + tableW / 2);
  const cy = far > 0 ? HALL_BACK + HALL_SEAT_OFFSET : HALL_TABLE_BACK;
  const nearY = round1(cy + HALL_SEAT_OFFSET);
  const farY = round1(cy - HALL_SEAT_OFFSET);

  // Molly's place: the head of the table, at the far end, standing back from
  // the row behind it. **Which end is arithmetic, not taste.** On screen the far
  // row is shifted right of the near row by exactly two seats — `sx` is
  // `(x - y)` and `2 * HALL_SEAT_OFFSET === 2 * HALL_SEAT_STEP` — so the far row
  // always reaches furthest right and the near row furthest left, and the two
  // ends are not symmetric. Standing her level with the *near* row put her at
  // the extreme screen left, well away from the table and in the corner the
  // speech bubbles live in; a step behind the *far* row puts her beside the
  // table's own right-hand end, which is what "the head of the table" looks
  // like. It is also cheaper: from there she needs 0.8 of a tile past the table
  // rather than three.
  const hostY = round1(Math.max(0.8, farY - HALL_HOST_BACK));
  const lastFar = far ? cx + ((far - 1) / 2) * HALL_SEAT_STEP : cx - tableW / 2;
  const hostX = round1(Math.max(
    cx + tableW / 2 + 0.4,
    lastFar - farY + HALL_HOST_CLEAR + hostY,
  ));
  const w = round1(Math.max(HALL_LEFT + tableW + HALL_RIGHT, hostX + 1.2));
  const h = round1(nearY + HALL_FRONT);
  return {
    near, far, perSide, tableLen, tableW,
    w, h, cx, cy, nearY, farY, hostX, hostY,
    step: HALL_SEAT_STEP,
  };
}

/** Where the cast stands: the near side of the table first, then the far side. */
export function hallAnchors(count) {
  const plan = hallPlan(count);
  const spot = (seats, index, y, facing) => ({
    x: round1(plan.cx + (index - (seats - 1) / 2) * plan.step),
    y,
    facing,
  });
  return [
    ...Array.from({ length: plan.near }, (_, i) => spot(plan.near, i, plan.nearY, -Math.PI / 2)),
    ...Array.from({ length: plan.far }, (_, i) => spot(plan.far, i, plan.farY, Math.PI / 2)),
  ];
}

/**
 * Molly's place — solved in `hallPlan`, because the room has to be wide enough
 * to hold her and that is one of the numbers `w` is the maximum of.
 *
 * Not *behind* the table, which is the obvious spot and the wrong one: behind a
 * table ten seats long she is drawn before every diner and lands squarely
 * behind whichever seat happens to share her screen x.
 */
function hallHost(plan) {
  return { x: plan.hostX, y: plan.hostY };
}

/**
 * The named things in the hall (1.15).
 *
 * **The ids and the names never move**, whatever the cast: a log entry names
 * what it was about, `objectsOf` puts those names in every prompt, and
 * `findObject` resolves one from anywhere in the castle. Only the coordinates
 * are a function of the plan.
 */
function hallObjects(plan) {
  return [
    {
      id: 'hall-long-table', kind: 'furniture', name: 'the long table', shape: 'box',
      x: plan.cx, y: plan.cy, w: plan.tableW, h: HALL_TABLE_DEPTH, height: HALL_TABLE_HEIGHT,
      // Behind everything it seats — 4.2's rule, and the reason is the same:
      // there are diners on both sides and they cannot be moved out of its way.
      // The pad is what the boat did not need: its passengers sit *inside* the
      // hull, where the plan corner is enough, and these stand a seat offset
      // clear of the table, which is further back than any corner of it.
      sortBy: 'far',
      sortPad: HALL_SEAT_OFFSET,
    },
    { id: 'hall-hearth', kind: 'furniture', name: 'the hearth', shape: 'box', x: 1.3, y: 1.1, w: 1.1, h: 1.1, height: 1.8 },
    { id: 'hall-door', kind: 'door', name: 'the hall door', shape: 'door', x: plan.cx, y: round1(plan.h - 0.15), w: 1.8 },
    // The posts sit level with the table rather than at the front corners: a
    // post at the front of a wide hall shares its screen x with whoever stands
    // at that end of the near row, and being nearer the camera it is drawn over
    // them.
    { id: 'hall-pillar-west', kind: 'decoration', name: 'the west pillar', shape: 'post', x: 1.6, y: round1(plan.cy + 1.0) },
    { id: 'hall-pillar-east', kind: 'decoration', name: 'the east pillar', shape: 'post', x: round1(plan.w - 1.0), y: round1(plan.cy + 1.0) },
    { id: 'hall-fern-west', kind: 'plant', name: 'the potted fern by the pillar', shape: 'fern', x: 3.2, y: 0.9 },
    { id: 'hall-fern-east', kind: 'plant', name: 'the tall fern by the stairs', shape: 'fern', x: round1(plan.w - 1.2), y: 0.9 },
  ];
}

/** The hall as a location, built for one cast size. */
function hallStructure(count) {
  const plan = hallPlan(count);
  return {
    grid: { w: plan.w, h: plan.h },
    walls: backWalls('hall', plan.w, plan.h, 3),
    objects: hallObjects(plan),
    host: hallHost(plan),
  };
}

/**
 * The hall at `HALL_DEFAULT_CAST`, which is what `LOCATIONS` carries as its
 * literal. Built rather than written out, so the two can never drift: a
 * hand-copied grid went stale the first time a constant here moved.
 */
const HALL_DEFAULT = hallStructure(HALL_DEFAULT_CAST);

/** The kinds an object can be, for prompts and for styling. */
export const OBJECT_KINDS = ['furniture', 'plant', 'decoration', 'door'];

export const LOCATIONS = {
  'the-river': {
    id: 'the-river',
    name: 'The River',
    grid: { w: 13, h: 9 },
    ground: 'water',
    // Open water: nothing encloses it, and the boats are added per-room by
    // `boatRooms()` because each boat is its own room.
    walls: [],
    objects: [
      { id: 'river-reeds-nw', kind: 'plant', name: 'the near reeds', shape: 'reed', x: 1, y: 1.2 },
      { id: 'river-reeds-sw', kind: 'plant', name: 'the west reeds', shape: 'reed', x: 1.8, y: 7.8 },
      { id: 'river-reeds-ne', kind: 'plant', name: 'the east reeds', shape: 'reed', x: 12, y: 1.6 },
      { id: 'river-reeds-se', kind: 'plant', name: 'the far reeds', shape: 'reed', x: 11.3, y: 8 },
    ],
    host: { x: 6.5, y: 0.7 },
    anchors: (count) => rows(6.5, 4.5, count, 4, 2.6, 2.4),
  },

  'castle-hall': {
    id: 'castle-hall',
    name: 'The Castle',
    // The grid, the walls, the objects and the host are the hall at
    // `HALL_DEFAULT_CAST` — for the callers that have no cast to hand:
    // `objectsOf`, `wallsOf` and `findObject`, which want the room's *names and
    // ids* for a prompt and never its coordinates. The stage takes the fitted
    // room instead; see `fitLocation` and `hallPlan` above.
    ...HALL_DEFAULT,
    ground: 'stone',
    anchors: (count) => hallAnchors(count),
    /** The one room whose size is a function of the cast (5.5). */
    fit: (count) => hallStructure(count),
  },

  'the-grounds': {
    id: 'the-grounds',
    name: 'The Grounds',
    // Bigger than the rooms indoors: this is the one place that has to hold the
    // whole cast *and* the day's equipment laid out in front of them (1.17).
    grid: { w: 15, h: 11 },
    ground: 'grass',
    // Outdoors, but the castle wall runs along the back of the field.
    walls: [{ id: 'grounds-castle-wall', name: 'the castle wall', points: [[0, 0], [15, 0]], height: 1.7 }],
    objects: [
      // Kept to the back and the sides: the near edge is where the equipment
      // goes, and a post standing there would be drawn through it.
      { id: 'grounds-post-nw', kind: 'decoration', name: 'the north-west marker post', shape: 'post', x: 4.5, y: 1 },
      { id: 'grounds-post-ne', kind: 'decoration', name: 'the north-east marker post', shape: 'post', x: 10.5, y: 1 },
      { id: 'grounds-post-west', kind: 'decoration', name: 'the west marker post', shape: 'post', x: 1.2, y: 3 },
      { id: 'grounds-post-east', kind: 'decoration', name: 'the east marker post', shape: 'post', x: 13.8, y: 3 },
      { id: 'grounds-crate', kind: 'furniture', name: 'the equipment crate', shape: 'crate', x: 7.5, y: 2 },
      { id: 'grounds-hedge-west', kind: 'plant', name: 'the west hedge', shape: 'fern', x: 0.9, y: 5.4 },
      { id: 'grounds-hedge-east', kind: 'plant', name: 'the east hedge', shape: 'fern', x: 14.1, y: 2 },
    ],
    host: { x: 7.5, y: 0.9 },
    anchors: (count) => rows(7.5, 5.4, count, 4, 2.6, 2.4),
  },

  'the-pond': {
    id: 'the-pond',
    name: 'The Pond',
    grid: { w: 12, h: 10 },
    ground: 'water',
    walls: [],
    objects: [
      { id: 'pond-round-table', kind: 'furniture', name: 'the Round Table', shape: 'disc', x: 6, y: 5.4, r: 1.95, height: 0.72 },
      { id: 'pond-exit-door', kind: 'door', name: 'the exit door', shape: 'door', x: 6, y: 9.7, w: 1.6 },
      { id: 'pond-reeds-west', kind: 'plant', name: 'the west reeds', shape: 'reed', x: 1.1, y: 1.7 },
      { id: 'pond-reeds-east', kind: 'plant', name: 'the east reeds', shape: 'reed', x: 10.9, y: 8.5 },
    ],
    host: { x: 6, y: 1 },
    anchors: (count) => ring(6, 5.4, 3.2, count, { gapTop: true }),
    // The circuit Molly walks at the choosing (2.36), around the outside of the
    // seated ring. The radius is picked so that the top of the circle — where
    // the ring's own gap is, and where she stands the rest of the time — is
    // exactly `host`: the walk therefore begins and ends where she already is,
    // with nothing to slide into place first. 4.4 also clears the seats at 3.2
    // by more than the 1.1 tiles a frog is wide, so she passes *behind* each
    // chair rather than through it.
    walk: { x: 6, y: 5.4, r: 4.4 },
  },

  // The season's last ending (section 21): the envelope opened at the Round
  // Table, on the night it gives the Toads the castle.
  //
  // **Built like the stair it replaces, not like the Pond it stands for**, and
  // the reason is the frame. A room's viewBox is fitted to its grid, and the
  // Pond's 12×10 is built for a whole cast voting: in the owner's ~1536×718
  // window the three or four players left at the end came out the size of a
  // thumbnail, and the name card had nowhere to go but on top of them. The
  // stair solved both on the other nights — `ground: 'void'`, a 9×9 grid that
  // is the *frame* rather than a floor, and everything drawn in the left third
  // so the words can take the right half. This does the same with a table in
  // it: the same scale as the stair, so the two endings of a season look like
  // one family, and a ring of seats at the stair's own axis.
  //
  // The ring seats seven, one more than the largest cast a decisive night can
  // hold — three Toads and three Frogs before the name is read, since a night
  // is decisive only when it is entered level (the Toads must outnumber). `host` is where Molly stands,
  // at the top of `aisle`, the circle the departing player walks round;
  // `exit` is where they walk off into the dark (`finale.js`). The aisle is
  // deliberately **not** called `walk`: that is the choosing's circuit, and
  // only the Pond has one.
  'pond-at-night': {
    id: 'pond-at-night',
    name: 'The Pond, at night',
    grid: { w: 9, h: 9 },
    ground: 'void',
    walls: [],
    objects: [
      { id: 'night-round-table', kind: 'furniture', name: 'the Round Table', shape: 'disc', x: 3.75, y: 9.25, r: 1.15, height: 0.72 },
    ],
    host: { x: 3.75, y: 6.05 },
    anchors: (count) => ring(3.75, 9.25, 2.1, count, { gapTop: true }),
    aisle: { x: 3.75, y: 9.25, r: 3.2 },
    exit: { x: 0.5, y: 9.5 },
  },
  'chimney-room': {
    id: 'chimney-room',
    name: 'The Chimney Room',
    grid: { w: 11, h: 8 },
    ground: 'stone',
    walls: backWalls('chimney', 11, 8, 2.7),
    objects: [
      { id: 'chimney-stack', kind: 'furniture', name: 'the chimney', shape: 'box', x: 5.5, y: 1.1, w: 2.2, h: 0.9, height: 2 },
      { id: 'chimney-fire', kind: 'decoration', name: 'the fire', shape: 'fire', x: 5.5, y: 2 },
      { id: 'chimney-snack-table', kind: 'furniture', name: 'the snack table', shape: 'box', x: 1.8, y: 6.3, w: 2, h: 0.9, height: 0.6 },
      { id: 'chimney-door', kind: 'door', name: 'the side door', shape: 'door', x: 10.7, y: 4, w: 0.35, h: 1.6 },
      { id: 'chimney-fern', kind: 'plant', name: 'the fern by the fire', shape: 'fern', x: 8.2, y: 1.6 },
    ],
    host: null, // Molly leaves the players to themselves in the evening.
    anchors: (count) => ring(5.5, 4.9, 2.9, count, { gapTop: true }),
  },

  'castle-nook': {
    id: 'castle-nook',
    name: 'The Castle — quiet corner',
    grid: { w: 9, h: 7 },
    ground: 'stone',
    walls: backWalls('nook', 9, 7, 2.7),
    objects: [
      { id: 'nook-window-seat', kind: 'furniture', name: 'the window seat', shape: 'box', x: 1.4, y: 1.4, w: 1.2, h: 1.2, height: 1.7 },
      { id: 'nook-pillar', kind: 'decoration', name: 'the corner pillar', shape: 'post', x: 7.6, y: 1.4 },
      { id: 'nook-door', kind: 'door', name: 'the corner door', shape: 'door', x: 4.5, y: 6.7, w: 1.6 },
      { id: 'nook-fern', kind: 'plant', name: 'the fern in the corner', shape: 'fern', x: 8, y: 5.4 },
    ],
    host: null, // Molly does not follow people into corners.
    anchors: (count) => ring(4.5, 3.8, 2.4, count, { gapTop: true }),
  },

  'secret-chamber': {
    id: 'secret-chamber',
    name: 'The Secret Chamber',
    grid: { w: 9, h: 7 },
    ground: 'stone',
    walls: backWalls('chamber', 9, 7, 2.5),
    objects: [
      { id: 'chamber-table', kind: 'furniture', name: 'the chamber table', shape: 'disc', x: 4.5, y: 3.5, r: 1.35, height: 0.7 },
      { id: 'chamber-pillar-west', kind: 'decoration', name: 'the west pillar', shape: 'post', x: 1.1, y: 1.1 },
      { id: 'chamber-pillar-east', kind: 'decoration', name: 'the east pillar', shape: 'post', x: 7.9, y: 1.1 },
      { id: 'chamber-door', kind: 'door', name: 'the chamber door', shape: 'door', x: 4.5, y: 6.7, w: 1.4 },
    ],
    host: null, // The Toads meet alone; Molly only collects the envelope.
    anchors: (count) => ring(4.5, 3.7, 2.4, count, { gapTop: true }),
  },

  // Molly's own room, and the first location in the castle built for **two**
  // people (section 7 point 1). Everywhere else is a ring, a row or a bench: a
  // shape that holds a cast and grows with it. An interview is one player and
  // the host across a small table, and that is a different drawing.
  //
  // The seating is the hall's, at a twentieth of the size, and it is the hall's
  // arithmetic that makes it legal. `STUDY_SEAT_OFFSET` has to clear the
  // tabletop's far top edge on screen, or the far chair's occupant is drawn
  // standing *on* the table:
  //   `offset > depth/2 + height * UNIT_Z / TILE_HALF_H`
  //   = 0.6 + 0.7 * 20 / 13 = **1.68 tiles**, and 2.0 clears it.
  // The table then sorts by its far corner (`sortBy: 'far'`, 4.2 and 5.5), for
  // the reason those two share: its two occupants are on opposite sides of it
  // and neither can be moved out of its way.
  //
  // Across the depth axis rather than across the screen, which is also the
  // hall's answer: at an offset of 2.0 the two chairs are 104px apart on screen
  // horizontally and 52px vertically, against a frog 57px wide at the largest
  // build. Side by side at constant depth they would share the table's own
  // sort key, which is a tie with a filled box in the middle of it.
  'mollys-chamber': {
    id: 'mollys-chamber',
    name: 'Molly’s Chamber',
    grid: { w: 7, h: 6.2 },
    ground: 'stone',
    walls: backWalls('study', 7, 6.2, 2.6),
    objects: [
      {
        id: 'study-table', kind: 'furniture', name: 'the small table', shape: 'box',
        x: 3.5, y: 3, w: 2.4, h: 1.2, height: 0.7,
        sortBy: 'far', sortPad: STUDY_SEAT_OFFSET,
      },
      // Behind and to the left of her chair, so it is drawn before her rather
      // than growing out of her chest — the lesson the sealing's candle cost
      // (2.39). Its depth is 2.6 against her 4.5.
      { id: 'study-hearth', kind: 'furniture', name: 'the little hearth', shape: 'box', x: 1.1, y: 0.9, w: 1.2, h: 0.9, height: 1.9 },
      { id: 'study-fire', kind: 'decoration', name: 'the fire in the grate', shape: 'fire', x: 1.1, y: 1.7 },
      { id: 'study-shelf', kind: 'furniture', name: 'the shelf of ledgers', shape: 'box', x: 6, y: 0.9, w: 1, h: 0.8, height: 1.6 },
      { id: 'study-door', kind: 'door', name: 'the chamber door', shape: 'door', x: 3.5, y: 6.05, w: 1.4 },
      { id: 'study-fern', kind: 'plant', name: 'the fern by the door', shape: 'fern', x: 6.3, y: 4.6 },
    ],
    // Her chair, on the far side of the table. She is here for the whole phase;
    // the players come to her one at a time.
    host: { x: 3.5, y: 3 - STUDY_SEAT_OFFSET },
    // The near side of the table. Only ever one person in practice — that is
    // what the phase is — but a row rather than a single literal, so handing it
    // a bigger cast degrades into a row instead of throwing.
    anchors: (count) => Array.from({ length: count }, (_, i) => ({
      x: round1(3.5 + (i - (count - 1) / 2) * HALL_SEAT_STEP),
      y: 3 + STUDY_SEAT_OFFSET,
      facing: -Math.PI / 2,
    })),
  },

  // The ending screen (2.40), and the one entry here that is **not a room**.
  //
  // Everything else in this file is a place with a floor, walls, furniture and
  // people standing on it. The stair has none of those and cannot: it is
  // endless, so a floor grid under it would be a room with a staircase in it,
  // and a wall would give the endlessness an edge. `ground: 'void'` draws
  // nothing at all, `walls` and `objects` are empty, and `anchors: null` says
  // nobody stands here — `placeOccupants` returns an empty cast rather than
  // trying to seat one.
  //
  // The grid is therefore not a floor, it is the **frame**: `renderScene` fits
  // the viewBox to it, so 9×9 is the window the flight runs out of, top and
  // bottom. `stair` is the axis it turns about, read by `staircase.js` the way
  // `walk` is read by `choosing.js`.
  'the-spiral-stair': {
    id: 'the-spiral-stair',
    name: 'The Endless Stair',
    grid: { w: 9, h: 9 },
    ground: 'void',
    walls: [],
    objects: [],
    host: null, // Molly is drawn by the animation, not seated as an occupant.
    anchors: null,
    // Off-centre on purpose, and it is the composition of the whole shot: the
    // frame is much wider than the flight, so the stair takes the left third
    // and the closing card takes the right half. Centred, the card sat straight
    // on top of Molly — which was only visible in a screenshot. `sx` is
    // proportional to `x - y`, so the offset is one coordinate up and the other
    // down; `x + y` is unchanged, which keeps the axis vertically centred.
    stair: { x: 2.6, y: 6.4 },
  },
};

// The same finale on the day the **Round Table's vote** gives the Toads the
// castle (section 21 point 3): the day ends at the table, straight after the
// vote, so it is four in the afternoon and not night. One room drawn two ways
// would have needed the caption to lie about one of them, so this is the same
// geometry under the name it has at four — derived from `pond-at-night` rather
// than written twice, so the two finales cannot drift apart in the frame. The
// table gets an id of its own because object ids are looked up castle-wide
// (`findObject`).
LOCATIONS['pond-by-day'] = {
  ...LOCATIONS['pond-at-night'],
  id: 'pond-by-day',
  name: 'The Pond, by day',
  objects: LOCATIONS['pond-at-night'].objects.map((object) => ({
    ...object, id: object.id.replace(/^night-/, 'day-'),
  })),
};

export function getLocation(id) {
  return LOCATIONS[id] ?? null;
}

/**
 * The location as it is drawn **for this cast** (5.5).
 *
 * Only `castle-hall` has a `fit`, and only because ten seats a side do not go
 * into a twelve-tile room; every other location answers with itself. The stage
 * goes through this, and so does `placeOccupants`, so the room and the seating
 * can never be built to two different plans.
 *
 * `getLocation` is deliberately left alone: `objectsOf`, `wallsOf` and
 * `findObject` want a room's names and ids for a prompt and have no cast to
 * hand, and those never move.
 */
export function fitLocation(id, count) {
  const location = getLocation(id);
  if (!location?.fit) return location;
  return { ...location, ...location.fit(count) };
}

/** The named things standing in a location (1.15). */
export function objectsOf(locationId) {
  return getLocation(locationId)?.objects ?? [];
}

export function wallsOf(locationId) {
  return getLocation(locationId)?.walls ?? [];
}

/** One object by id, from anywhere in the castle. */
export function findObject(objectId) {
  for (const location of Object.values(LOCATIONS)) {
    const found = location.objects.find((object) => object.id === objectId);
    if (found) return { ...found, locationId: location.id };
  }
  return null;
}

/**
 * The room's contents as a model reads them: `the long table (id: …)`. Ids go
 * in because an action names the thing it acts on, and a name is not unique
 * across the castle.
 */
export function describeObjects(objects) {
  if (!objects?.length) return 'nothing in particular';
  return objects.map((object) => `${object.name} (id: ${object.id})`).join(', ');
}

export const BOAT_CAPACITY = 5;

/**
 * The hull, and the two numbers the seating has to agree with (4.2).
 *
 * A boat has to be big enough for the frogs in it, and "big enough" is
 * arithmetic rather than taste. `benches()` puts the end pairs `BENCH_ALONG`
 * from the middle and `BENCH_SIDE` either side of the keel; a frog reaches
 * `FROG_REACH` × the largest build (30.7px) either side of its anchor. Projected,
 * a screen half-width of that is `(BENCH_ALONG + BENCH_SIDE) * TILE_HALF_W +
 * 30.7 = 114px`, and the hull's own screen half-width is
 * `(BOAT_W / 2 - bow + BOAT_H / 2) * TILE_HALF_W` — so **6.8 × 3.4 with a tenth
 * of the length given to the bow taper reaches 114.4px and the cast is inside
 * it, with 0.5px to spare**. It was 6.6 × 2.1 as a kite, which reached 85.8 and
 * left the bow pair's bodies hanging 28px past the ends.
 *
 * That is also why the beam is half the length: the two ends of the frame are
 * fixed by the bench, and the projection turns *beam* into screen length just as
 * readily as it turns *length* into it. A slimmer hull that still held its cast
 * would have to be over two tiles longer, which does not fit the river.
 */
export const BOAT_W = 6.8;
export const BOAT_H = 3.4;
/** Along the boat, and either side of the keel: one bench pair per station. */
const BENCH_ALONG = 2.4;
const BENCH_SIDE = 0.8;

/**
 * How far off the river's centre line each boat sits, alternating (4.2).
 *
 * Equal x and y shifts move a boat straight down the screen, so boats spaced
 * only along the river would stack up; the stagger is what opens a gap. It went
 * **2.2 → 3.1** with the hull, and had to: the wider hull is 117px tall on
 * screen against the old 86, and at two boats the old stagger left 41px of gap
 * — 24 short of what the new hull needs. At 3.1 the four boat counts the river
 * can hold clear each other by 11.3px, 5.8px and 2.4px.
 *
 * A lone boat is **centred instead**. The stagger exists to separate boats and
 * there is nothing to separate, and at 3.1 an off-centre single boat put its bow
 * exactly on the far bank.
 */
const BOAT_STAGGER = 3.1;

/**
 * What a boat is called, and the only place it is spelled (5.13).
 *
 * `boatRooms` names the room, the hull and the hull's label from this, and so
 * does the card that announces a boat, so a boat cannot be called one thing on
 * the stage and another on a card.
 */
export function boatName(number) {
  return `Boat ${number}`;
}

/**
 * The number in a boat's room id, or null for anything that is not one (5.13).
 *
 * A boat's identity lives in its room id and nowhere else — a shot names the
 * room it happened in, and that is the only record of which boat the camera was
 * in. Reading it back is therefore a shape test with a home, rather than a
 * `startsWith('boat-')` repeated in three files: the hull id `boat-2-hull` also
 * starts with it and is *not* a room.
 */
export function boatNumberOf(roomId) {
  const match = /^boat-([1-9][0-9]*)$/.exec(roomId ?? '');
  return match ? Number(match[1]) : null;
}

/**
 * Day 1 arrival: the cast travels in boats of five, and each boat is its own
 * room (PROJECT.md milestone 1.6 — conversations there run concurrently).
 * Returns one room per boat, with the boat drawn as its own object.
 *
 * @param {Array} players the passengers to seat, in order
 * @param {object} [options]
 * @param {number} [options.from] the number of the **first** boat built, 1 by
 *   default (5.13). A shot of the arrival is staged for one boat's passengers
 *   alone, so this is handed five players and builds one boat — and numbering
 *   that boat from its position in the list it had just made labelled every
 *   shot of the arrival "Boat 1". The identity is in the room id the scene
 *   names; it is carried in here rather than re-derived.
 */
export function boatRooms(players, { from = 1 } = {}) {
  const river = LOCATIONS['the-river'].grid;
  const boatCount = Math.max(1, Math.ceil(players.length / BOAT_CAPACITY));
  const spacing = river.h / (boatCount + 1);

  return Array.from({ length: boatCount }, (_, index) => {
    const occupants = players.slice(index * BOAT_CAPACITY, (index + 1) * BOAT_CAPACITY);
    const number = from + index;
    const cy = spacing * (index + 1);
    // Stagger along the other axis so boats do not stack up in screen space:
    // equal x and y shifts move a boat straight down the screen, so they need
    // to differ to open a gap. One boat has nothing to be staggered against and
    // is centred — see `BOAT_STAGGER`.
    //
    // **Keyed on the position in this list, never on the boat's number.** Where
    // a boat sits is a fact about the boats drawn beside it, not about what it
    // is called: a lone boat 2 on a stage of its own is centred, exactly as a
    // lone boat 1 is, which is why the wrong label was invisible.
    const cx = river.w / 2
      + (boatCount === 1 ? 0 : (index % 2 === 0 ? -BOAT_STAGGER : BOAT_STAGGER));
    return {
      id: `boat-${number}`,
      name: boatName(number),
      locationId: 'the-river',
      objects: [
        {
          id: `boat-${number}-hull`,
          kind: 'furniture',
          name: boatName(number),
          shape: 'boat',
          x: cx,
          y: cy,
          w: BOAT_W,
          h: BOAT_H,
          // Behind its own passengers (4.2) — see `renderScene`.
          sortBy: 'far',
        },
      ],
      seats: benches(cx, cy, occupants.length),
      players: occupants,
    };
  });
}

/**
 * Where everyone stands for a phase. Returns occupants carrying their own
 * coordinates, which is what the renderer and (later) the simulation read.
 *
 * @param {string} locationId
 * @param {Array<{id: string, seat: number, color: string, name: ?string}>} players
 * @param {?object} host  Molly, or null for phases she is not present at.
 */
export function placeOccupants(locationId, players, host = null) {
  // Fitted, not static: in the hall the host's place is the head of a table
  // whose length is the cast's (5.5), so it moves with the seating it belongs
  // to. Every other room answers with itself.
  const location = fitLocation(locationId, players.length);
  if (!location) return [];
  // A location with no anchors is one nobody stands in — the endless stair
  // (2.40), which has no floor to stand on. Not an empty room: a room seats
  // whoever is handed to it, and this one seats nobody however many arrive.
  if (!location.anchors) return [];

  const spots = location.anchors(players.length);
  const placed = players.map((player, index) => ({
    ...player,
    kind: 'player',
    x: spots[index].x,
    y: spots[index].y,
    facing: spots[index].facing ?? 0,
  }));

  if (host && location.host) {
    placed.push({ ...host, kind: 'host', x: location.host.x, y: location.host.y, facing: Math.PI / 2 });
  }
  return placed;
}
