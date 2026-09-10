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
    grid: { w: 12, h: 9 },
    ground: 'stone',
    walls: backWalls('hall', 12, 9, 3),
    objects: [
      { id: 'hall-long-table', kind: 'furniture', name: 'the long table', shape: 'box', x: 6, y: 4.4, w: 5.4, h: 1.5, height: 0.75 },
      { id: 'hall-hearth', kind: 'furniture', name: 'the hearth', shape: 'box', x: 1.2, y: 1.2, w: 1.1, h: 1.1, height: 1.8 },
      { id: 'hall-door', kind: 'door', name: 'the hall door', shape: 'door', x: 6, y: 8.8, w: 1.8 },
      { id: 'hall-pillar-west', kind: 'decoration', name: 'the west pillar', shape: 'post', x: 1.7, y: 7.2 },
      { id: 'hall-pillar-east', kind: 'decoration', name: 'the east pillar', shape: 'post', x: 10.3, y: 7.2 },
      { id: 'hall-fern-west', kind: 'plant', name: 'the potted fern by the pillar', shape: 'fern', x: 2.7, y: 6.4 },
      { id: 'hall-fern-east', kind: 'plant', name: 'the tall fern by the stairs', shape: 'fern', x: 9.4, y: 6.4 },
    ],
    host: { x: 6, y: 2.1 },
    anchors: (count) => rows(6, 7, count, 4, 2.6, 2.4),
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

export function getLocation(id) {
  return LOCATIONS[id] ?? null;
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
 * Day 1 arrival: the cast travels in boats of five, and each boat is its own
 * room (PROJECT.md milestone 1.6 — conversations there run concurrently).
 * Returns one room per boat, with the boat drawn as its own object.
 */
export function boatRooms(players) {
  const river = LOCATIONS['the-river'].grid;
  const boatCount = Math.max(1, Math.ceil(players.length / BOAT_CAPACITY));
  const spacing = river.h / (boatCount + 1);

  return Array.from({ length: boatCount }, (_, index) => {
    const occupants = players.slice(index * BOAT_CAPACITY, (index + 1) * BOAT_CAPACITY);
    const cy = spacing * (index + 1);
    // Stagger along the other axis so boats do not stack up in screen space:
    // equal x and y shifts move a boat straight down the screen, so they need
    // to differ to open a gap. One boat has nothing to be staggered against and
    // is centred — see `BOAT_STAGGER`.
    const cx = river.w / 2
      + (boatCount === 1 ? 0 : (index % 2 === 0 ? -BOAT_STAGGER : BOAT_STAGGER));
    return {
      id: `boat-${index + 1}`,
      name: `Boat ${index + 1}`,
      locationId: 'the-river',
      objects: [
        {
          id: `boat-${index + 1}-hull`,
          kind: 'furniture',
          name: `Boat ${index + 1}`,
          shape: 'boat',
          x: cx,
          y: cy,
          w: BOAT_W,
          h: BOAT_H,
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
  const location = getLocation(locationId);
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
