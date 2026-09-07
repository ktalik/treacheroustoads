// The places a day happens in, and where everyone stands while it does.
//
// Coordinates are in tile units on a flat grid; `iso.js` turns them into screen
// space. Each location owns its props and decides where its occupants go, so a
// phase only has to name a location and hand over the cast.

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
 * Two facing benches, the way five people sit in a small boat. Spacing is wide
 * enough that neighbouring frogs do not overlap once projected.
 */
function benches(cx, cy, count) {
  return Array.from({ length: count }, (_, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const along = Math.floor(i / 2) - (Math.ceil(count / 2) - 1) / 2;
    return { x: cx + along * 2.4, y: cy + side * 0.8, facing: side < 0 ? Math.PI / 2 : -Math.PI / 2 };
  });
}

export const LOCATIONS = {
  'the-river': {
    id: 'the-river',
    name: 'The River',
    grid: { w: 13, h: 9 },
    ground: 'water',
    // Boats are added per-room by `boatRooms()`; the river itself is open water.
    props: [
      { type: 'reed', x: 1, y: 1.2 },
      { type: 'reed', x: 1.8, y: 7.8 },
      { type: 'reed', x: 12, y: 1.6 },
      { type: 'reed', x: 11.3, y: 8 },
    ],
    host: { x: 6.5, y: 0.7 },
    anchors: (count) => rows(6.5, 4.5, count, 4, 2.6, 2.4),
  },

  'castle-hall': {
    id: 'castle-hall',
    name: 'The Castle',
    grid: { w: 12, h: 9 },
    ground: 'stone',
    props: [
      { type: 'box', x: 6, y: 4.4, w: 5.4, h: 1.5, height: 0.75, label: 'long table' },
      { type: 'box', x: 1.2, y: 1.2, w: 1.1, h: 1.1, height: 1.8, label: 'hearth' },
      { type: 'door', x: 6, y: 8.8, w: 1.8 },
      { type: 'post', x: 1.7, y: 7.2 },
      { type: 'post', x: 10.3, y: 7.2 },
    ],
    host: { x: 6, y: 2.1 },
    anchors: (count) => rows(6, 7, count, 4, 2.6, 2.4),
  },

  'the-grounds': {
    id: 'the-grounds',
    name: 'The Grounds',
    grid: { w: 13, h: 9 },
    ground: 'grass',
    props: [
      { type: 'post', x: 2.6, y: 2.4 },
      { type: 'post', x: 10.4, y: 2.4 },
      { type: 'post', x: 2.6, y: 7.4 },
      { type: 'post', x: 10.4, y: 7.4 },
      { type: 'crate', x: 6.5, y: 1.9 },
    ],
    host: { x: 6.5, y: 0.9 },
    anchors: (count) => rows(6.5, 5.6, count, 4, 2.6, 2.4),
  },

  'the-pond': {
    id: 'the-pond',
    name: 'The Pond',
    grid: { w: 12, h: 10 },
    ground: 'water',
    props: [
      { type: 'disc', x: 6, y: 5.4, r: 1.95, height: 0.72, label: 'Round Table' },
      { type: 'door', x: 6, y: 9.7, w: 1.6, label: 'exit' },
      { type: 'reed', x: 1.1, y: 1.7 },
      { type: 'reed', x: 10.9, y: 8.5 },
    ],
    host: { x: 6, y: 1 },
    anchors: (count) => ring(6, 5.4, 3.2, count, { gapTop: true }),
  },

  'chimney-room': {
    id: 'chimney-room',
    name: 'The Chimney Room',
    grid: { w: 11, h: 8 },
    ground: 'stone',
    props: [
      { type: 'box', x: 5.5, y: 1.1, w: 2.2, h: 0.9, height: 2, label: 'chimney' },
      { type: 'fire', x: 5.5, y: 2 },
      { type: 'box', x: 1.8, y: 6.3, w: 2, h: 0.9, height: 0.6, label: 'snacks' },
      { type: 'door', x: 10.7, y: 4, w: 0.35, h: 1.6 },
    ],
    host: null, // Molly leaves the players to themselves in the evening.
    anchors: (count) => ring(5.5, 4.9, 2.9, count, { gapTop: true }),
  },

  'castle-nook': {
    id: 'castle-nook',
    name: 'The Castle — quiet corner',
    grid: { w: 9, h: 7 },
    ground: 'stone',
    props: [
      { type: 'box', x: 1.4, y: 1.4, w: 1.2, h: 1.2, height: 1.7, label: 'window seat' },
      { type: 'post', x: 7.6, y: 1.4 },
      { type: 'door', x: 4.5, y: 6.7, w: 1.6 },
    ],
    host: null, // Molly does not follow people into corners.
    anchors: (count) => ring(4.5, 3.8, 2.4, count, { gapTop: true }),
  },

  'secret-chamber': {
    id: 'secret-chamber',
    name: 'The Secret Chamber',
    grid: { w: 9, h: 7 },
    ground: 'stone',
    props: [
      { type: 'disc', x: 4.5, y: 3.5, r: 1.35, height: 0.7, label: 'table' },
      { type: 'post', x: 1.1, y: 1.1 },
      { type: 'post', x: 7.9, y: 1.1 },
      { type: 'door', x: 4.5, y: 6.7, w: 1.4 },
    ],
    host: null, // The Toads meet alone; Molly only collects the envelope.
    anchors: (count) => ring(4.5, 3.7, 2.4, count, { gapTop: true }),
  },
};

export function getLocation(id) {
  return LOCATIONS[id] ?? null;
}

export const BOAT_CAPACITY = 5;

/**
 * Day 1 arrival: the cast travels in boats of five, and each boat is its own
 * room (PROJECT.md milestone 1.5 — conversations there run concurrently).
 * Returns one room per boat, with the boat drawn as its own prop.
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
    // to differ to open a gap.
    const cx = river.w / 2 + (index % 2 === 0 ? -2.2 : 2.2);
    return {
      id: `boat-${index + 1}`,
      name: `Boat ${index + 1}`,
      locationId: 'the-river',
      props: [{ type: 'boat', x: cx, y: cy, w: 6.6, h: 2.1 }],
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
