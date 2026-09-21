// Turns a phase plus a cast into the isometric scene the player draws.
//
// `buildScene` is pure data — walls, objects, items and coordinates, which is
// what the simulation reads too. `renderScene` is the only part that touches
// SVG.

import { getLocation, fitLocation, placeOccupants, boatRooms, boatNumberOf } from './locations.js';
import { HOST_COLOR, TEAM_COLORS } from './palette.js';
import * as iso from './iso.js';

const MOLLY = { id: 'molly', name: 'Molly', color: HOST_COLOR };

/** How far beside a frog a carried item is drawn, in tiles. */
const CARRY_OFFSET = { x: 0.62, y: 0.18 };

/**
 * @param {object}  options
 * @param {object}  options.phase   an entry from schedule.js
 * @param {Array}   options.players season players, each carrying `seat`, `color`, `name`
 * @param {?string} [options.roomId]         the room the scene happened in, if not the phase's own
 * @param {Array}   [options.items]          items in this room, from `log.items` (1.17)
 * @param {Array}   [options.focusObjectIds] ids the current beat refers to, highlighted (1.15)
 * @param {boolean} [options.eyesClosed]     the choosing: every *player* has their eyes
 *   shut for this beat (2.36). Scene state — it is true for everybody or for
 *   nobody, and is never derived from anything about one player — so it goes on
 *   the scene and not into an appearance.
 * @param {?boolean} [options.host]  whether Molly stands in this room, or null
 *   for "ask the phase", which is what a stage with no shot behind it has to do.
 *
 *   A phase she attends places her in `rooms[0]` and leaves her there, so for
 *   every phase before section 7 point 1 the two answers are the same. The
 *   Interviews are the first phase in which she *moves*: she invites them in
 *   the hall and then goes through to her chamber, and drawing her from the
 *   phase alone would put her at the head of the breakfast table for the rest
 *   of the afternoon while the log said she was next door. `stageFor` answers
 *   it from the shot's own audience — which is where "who was in this room"
 *   has lived since the first commit.
 * @param {?function} [options.teamOf] player id -> `TOAD`, `FROG` or null: the team
 *   a player is on **at the moment on screen** (section 19 point 1), which only
 *   the caller can answer — it is `roleAt` off the log, never
 *   `player.role`, because the season's record is current state and a
 *   rewatched morning of day 1 would carry dots that did not exist yet (5.12).
 *   It reaches the name tag and nothing else: `frog()` is told a seat and never
 *   anything else (1.4, 2.34).
 * @returns {{location, walls, objects, items, occupants, rooms}}
 */
export function buildScene({
  phase, players, roomId = null, items = [], focusObjectIds = [], eyesClosed = false,
  host = null, teamOf = null,
}) {
  // A scene from the episode names the room it happened in; the phase overview
  // just uses the phase's own location.
  // The room as it is drawn for *this* cast (5.5). Only the castle hall has a
  // size that depends on one — ten seats a side do not fit a twelve-tile room —
  // and it is `fitLocation` rather than a special case here so the scene, the
  // seating and the viewBox are all built from one plan.
  //
  // A boat is a room without being a *location* — the five of them are rooms on
  // one river — so a boat room id resolves to the river and is remembered
  // separately. It is the whole of a shot's record of which boat the camera was
  // in (5.13), and throwing it away here is what labelled every boat "Boat 1".
  const boatNumber = boatNumberOf(roomId);
  const wanted = !boatNumber && roomId && roomId !== phase.location ? roomId : phase.location;
  const location = fitLocation(wanted, players.length);
  if (!location) return null;

  const focus = new Set(focusObjectIds ?? []);
  const cast = players.map((player) => ({
    id: player.id,
    seat: player.seat,
    color: player.color,
    label: player.name ?? `P${player.seat}`,
    team: teamOf?.(player.id) ?? null,
  }));

  // Day 1 arrival splits the cast across boats, and each boat is its own room.
  if (phase.rooms === 'boats' && location.id === 'the-river') {
    // Numbered from the room the scene names when it names one: a shot of the
    // arrival is staged for one boat's passengers, so this builds a single boat
    // and would otherwise call it boat one whichever boat it is. Where it sits
    // is unaffected — a lone boat is centred (4.2) — which is precisely why the
    // label was wrong in silence.
    const boats = boatRooms(cast, { from: boatNumber ?? 1 });
    const occupants = boats.flatMap((room) =>
      room.players.map((player, index) => ({
        ...player,
        kind: 'player',
        room: room.id,
        x: room.seats[index].x,
        y: room.seats[index].y,
        facing: room.seats[index].facing,
      })),
    );
    return {
      location,
      walls: location.walls,
      objects: [...location.objects, ...boats.flatMap((room) => room.objects)].map(withFocus(focus)),
      items: placeItems(items, occupants, focus),
      occupants,
      // Offsetting -x/+y equally moves the label straight left on screen at the
      // boat's own height, which keeps it clear of every other boat.
      rooms: boats.map((room) => ({
        id: room.id,
        name: room.name,
        x: room.objects[0].x - 2.2,
        y: room.objects[0].y + 2.2,
      })),
    };
  }

  const attending = host === null ? phase.host !== false : host;
  const occupants = placeOccupants(location.id, cast, attending ? MOLLY : null);
  return {
    location,
    walls: location.walls,
    objects: location.objects.map(withFocus(focus)),
    items: placeItems(items, occupants, focus),
    // One flag for the whole room, copied onto the players and not onto the
    // host: she is the one walking round while they cannot see (2.36).
    occupants: eyesClosed
      ? occupants.map((one) => (one.kind === 'player' ? { ...one, eyesClosed: true } : one))
      : occupants,
    rooms: [],
  };
}

function withFocus(focus) {
  return (object) => (focus.has(object.id) ? { ...object, focus: true } : object);
}

/**
 * Gives every item the coordinates it is drawn at. An item on the ground keeps
 * the spot it was left in; a carried one rides beside its holder, and a holder
 * who is not on this stage takes their item with them.
 */
function placeItems(items, occupants, focus) {
  const byId = new Map(occupants.map((occupant) => [occupant.id, occupant]));
  return (items ?? [])
    .map((entry) => {
      if (!entry.holderId) return { ...entry, focus: focus.has(entry.id) };
      const holder = byId.get(entry.holderId);
      if (!holder) return null;
      return {
        ...entry,
        x: holder.x + CARRY_OFFSET.x,
        y: holder.y + CARRY_OFFSET.y,
        focus: focus.has(entry.id),
      };
    })
    .filter(Boolean);
}

function objectNode(object) {
  switch (object.shape) {
    case 'box': return iso.box(object.x, object.y, object.w, object.h, object.height);
    case 'disc': return iso.disc(object.x, object.y, object.r, object.height);
    case 'post': return iso.post(object.x, object.y, object.height);
    case 'door': return iso.door(object.x, object.y, object.w, object.h);
    case 'reed': return iso.reed(object.x, object.y);
    case 'fern': return iso.fern(object.x, object.y);
    case 'fire': return iso.fire(object.x, object.y);
    case 'boat': return iso.boat(object.x, object.y, object.w, object.h);
    case 'crate': return iso.crate(object.x, object.y);
    default: return null;
  }
}

/** @returns {SVGElement} */
export function renderScene(scene) {
  const { location, walls, objects, items, occupants, rooms } = scene;
  const { w, h } = location.grid;

  // Painter's algorithm: everything standing on the floor sorts by depth so
  // near things overlap far things.
  const drawables = [];

  for (const structure of walls ?? []) {
    drawables.push({
      depth: iso.wallDepth(structure.points),
      node: tag(iso.wall(structure.points, structure.height), structure),
    });
  }

  for (const object of objects) {
    const node = objectNode(object);
    if (!node) continue;
    // Doors sit flat on the floor and must never occlude a frog.
    //
    // `sortBy: 'far'` keys an object on its **far corner** rather than its
    // middle (4.2). Depth sorts whole objects, so anything with people on more
    // than one side of it, or inside it, cannot be sorted correctly by its
    // centre — and they cannot be moved out of its way, which is the usual
    // remedy. The boat was the first (its hull is filled and the bow pair sit a
    // whole tile behind its centre, so a hull keyed on the centre paints over
    // their feet); the hall's long table is the second, with a row of diners
    // down each side (5.5). `w/2 + h/2` is past the most distant plan corner,
    // which is what makes it true for every occupant rather than for most.
    //
    // `sortPad` is how far *past* that corner it has to go. The boat needs none
    // — its passengers are inside it — but the hall's diners stand a seat offset
    // clear of the table on the far side, which is further back than any corner
    // of the table itself.
    const key = object.sortBy === 'far'
      ? iso.depth(object.x, object.y) - (object.w ?? 0) / 2 - (object.h ?? 0) / 2 - (object.sortPad ?? 0)
      : iso.depth(object.x, object.y);
    drawables.push({
      depth: object.shape === 'door' ? -Infinity : key,
      node: tag(node, object),
    });
  }

  for (const occupant of occupants) {
    const node = iso.frog(occupant.x, occupant.y, {
      color: occupant.color,
      host: occupant.kind === 'host',
      dimmed: occupant.dimmed,
      // The seat is the *only* thing that shapes a frog (2.34). Nothing about
      // a player's role, or anything they have done, is passed here — and
      // `buildScene` never copies those onto an occupant in the first place.
      seat: occupant.seat,
      // …and this one is about the *moment*, not about the frog (2.36).
      eyesClosed: Boolean(occupant.eyesClosed),
    });
    node.dataset.occupant = occupant.id;
    if (Number.isFinite(occupant.seat)) node.dataset.seat = String(occupant.seat);
    drawables.push({ depth: iso.depth(occupant.x, occupant.y, 0.5), node });
  }

  for (const entry of items ?? []) {
    const node = iso.item(entry.x, entry.y, entry.kind, { held: Boolean(entry.holderId), focus: entry.focus });
    if (!node) continue;
    node.dataset.object = entry.id;
    // A carried item belongs in front of its holder, not behind them.
    drawables.push({ depth: iso.depth(entry.x, entry.y, entry.holderId ? 0.7 : 0.2), node });
  }

  drawables.sort((a, b) => a.depth - b.depth);
  // The painter's order, written down on the nodes themselves. An occupant who
  // moves *after* the scene is rendered — Molly on her circuit (2.36) — has to
  // be re-slotted into it, and re-rendering the stage to do that would restart
  // the karaoke, the emotion pop and the chart with it.
  for (const drawable of drawables) drawable.node.dataset.depth = String(drawable.depth);

  // Names and room titles live above every body, so nothing standing in front
  // can hide who someone is.
  const labels = [...occupants]
    .sort((a, b) => iso.depth(a.x, a.y) - iso.depth(b.x, b.y))
    .map((occupant) => {
      const node = iso.frogLabel(occupant.x, occupant.y, {
        color: occupant.color,
        label: occupant.label,
        host: occupant.kind === 'host',
        seat: occupant.seat,
        // The team dot (section 19 point 1). Molly has no team, so `MOLLY` has
        // no field for it and her tag never carries one.
        mark: TEAM_COLORS[occupant.team] ?? null,
      });
      node.dataset.occupant = occupant.id;
      return node;
    });

  // Only the item the beat is about gets a tag; labelling all of them turns the
  // field into a word cloud.
  const itemLabels = (items ?? [])
    .filter((entry) => entry.focus && !entry.holderId)
    .map((entry) => {
      const node = iso.itemLabel(entry.x, entry.y, entry.name);
      // The field names itself one prop at a time (4.6), and `paintField` shows
      // and hides these nodes on an already-rendered stage rather than
      // re-rendering. So a label has to be addressable, exactly as a frog is
      // addressable to `moveOccupant` through `data-occupant` (2.36).
      node.dataset.item = entry.id;
      return node;
    });

  const roomLabels = rooms.map((room) => {
    const { sx, sy } = iso.project(room.x, room.y);
    return iso.s('text', { class: 'iso-room-label', x: sx.toFixed(1), y: sy.toFixed(1), 'text-anchor': 'end' }, room.name);
  });

  // Fit the viewBox to the floor, with only as much headroom as the tallest
  // thing in the room actually needs.
  const pad = 26;
  const tallestObject = objects.reduce(
    (max, object) => Math.max(max, object.height ?? (object.shape === 'post' ? 2.2 : 0)),
    0,
  );
  const tallest = (walls ?? []).reduce((max, structure) => Math.max(max, structure.height ?? 0), tallestObject);
  const minX = iso.project(0, h).sx - pad;
  const maxX = iso.project(w, 0).sx + pad;
  // The top of the frame has to clear both the tallest thing in the room and a
  // speech bubble over whichever frog stands furthest back — measured, not
  // assumed, because a boat can sit closer to the top corner than the floor
  // origin does.
  const highestOccupant = occupants.reduce(
    (min, occupant) => Math.min(min, iso.project(occupant.x, occupant.y).sy),
    Infinity,
  );
  const minY = Math.min(
    iso.project(0, 0).sy - iso.UNIT_Z * tallest,
    highestOccupant - iso.BUBBLE_HEADROOM,
  ) - pad;
  const maxY = iso.project(w, h).sy + pad;

  return iso.s(
    'svg',
    {
      class: 'iso-stage',
      viewBox: `${minX.toFixed(1)} ${minY.toFixed(1)} ${(maxX - minX).toFixed(1)} ${(maxY - minY).toFixed(1)}`,
      preserveAspectRatio: 'xMidYMid meet',
      role: 'img',
      'aria-label': `${location.name}, ${occupants.length} present`,
    },
    iso.floor(w, h, location.ground),
    ...drawables.map((item) => item.node),
    iso.s('g', { class: 'iso-labels' }, ...roomLabels, ...labels, ...itemLabels),
  );
}

/**
 * Moves one already-rendered occupant, name and all (2.36).
 *
 * The stage is a painter's-algorithm stack, so moving a frog is two things:
 * a new transform, and a new place in that stack. Both are done in the DOM
 * rather than by rebuilding the scene — a render per frame would restart every
 * other animation on the stage (2.21) and cost a whole SVG twenty times a
 * second. The node keeps its identity, so the walk survives whatever else
 * re-renders around it.
 *
 * @param {SVGElement} svg  from `renderScene`
 * @param {string} id       an occupant id — `'molly'`, or a player's
 * @param {number} x        tile coordinates to move them to
 * @param {number} y
 */
export function moveOccupant(svg, id, x, y) {
  const node = svg.querySelector(`.iso-frog[data-occupant="${id}"]`);
  if (!node) return;
  const { sx, sy } = iso.project(x, y);
  node.setAttribute('transform', `translate(${sx.toFixed(1)}, ${sy.toFixed(1)})`);
  slotByDepth(svg, node, iso.depth(x, y, 0.5));

  const label = svg.querySelector(`.iso-label[data-occupant="${id}"]`);
  if (label) {
    const spot = iso.frogLabelAt(x, y, {
      host: node.classList.contains('is-host'),
      seat: node.dataset.seat ? Number(node.dataset.seat) : null,
    });
    label.setAttribute('x', spot.x.toFixed(1));
    label.setAttribute('y', spot.y.toFixed(1));
  }
}

/**
 * Puts a node into the painter's stack at `depth`, adding it to the stage if it
 * is not there yet.
 *
 * Split out of `moveOccupant` because the ceremony animations (2.37, 2.39)
 * bring their own nodes — a robe over a Toad, a robed Molly who is not an
 * occupant of a room she does not attend, an envelope on the table. Depth sorts
 * *whole objects*, so a node appended to the end of the SVG is drawn over
 * everything including the name layer, and one appended at the front is drawn
 * behind the floor. Both look like a bug in the drawing rather than in the
 * ordering.
 *
 * The stack is `renderScene`'s `data-depth` stamps, so anything without one —
 * the floor, the label layer, a robe still being positioned — is skipped rather
 * than treated as depth zero.
 */
export function slotByDepth(svg, node, depth) {
  node.dataset.depth = String(depth);
  const ahead = [...svg.children].find(
    (other) => other !== node && other.dataset?.depth !== undefined && Number(other.dataset.depth) > depth,
  );
  svg.insertBefore(node, ahead ?? svg.querySelector('.iso-labels'));
  return node;
}

/**
 * Stamps a rendered node with the id and kind of the structure it came from, so
 * a log entry naming an object can be found on the stage (1.15).
 */
function tag(node, structure) {
  node.dataset.object = structure.id;
  if (structure.kind) node.dataset.kind = structure.kind;
  if (structure.focus) node.classList.add('is-focus');
  return node;
}
