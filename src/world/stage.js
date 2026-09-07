// Turns a phase plus a cast into the isometric scene the player draws.
//
// `buildScene` is pure data — coordinates and properties, which is what the
// simulation will read too. `renderScene` is the only part that touches SVG.

import { getLocation, placeOccupants, boatRooms } from './locations.js';
import { HOST_COLOR } from './palette.js';
import * as iso from './iso.js';

const MOLLY = { id: 'molly', name: 'Molly', color: HOST_COLOR };

/**
 * @param {object} phase   an entry from schedule.js
 * @param {Array}  players season players, each carrying `seat`, `color`, `name`
 * @returns {{location: object, props: Array, occupants: Array, rooms: Array}}
 */
export function buildScene({ phase, players, roomId = null }) {
  // A scene from the episode names the room it happened in; the phase overview
  // just uses the phase's own location.
  const location = getLocation(roomId && roomId !== phase.location ? roomId : phase.location);
  if (!location) return null;

  const cast = players.map((player) => ({
    id: player.id,
    seat: player.seat,
    color: player.color,
    label: player.name ?? `P${player.seat}`,
  }));

  // Day 1 arrival splits the cast across boats, and each boat is its own room.
  if (phase.rooms === 'boats' && location.id === 'the-river') {
    const boats = boatRooms(cast);
    return {
      location,
      props: boats.flatMap((room) => room.props),
      occupants: boats.flatMap((room) =>
        room.players.map((player, index) => ({
          ...player,
          kind: 'player',
          room: room.id,
          x: room.seats[index].x,
          y: room.seats[index].y,
          facing: room.seats[index].facing,
        })),
      ),
      // Offsetting -x/+y equally moves the label straight left on screen at the
      // boat's own height, which keeps it clear of every other boat.
      rooms: boats.map((room) => ({
        id: room.id,
        name: room.name,
        x: room.props[0].x - 2.2,
        y: room.props[0].y + 2.2,
      })),
    };
  }

  const host = phase.host === false ? null : MOLLY;
  return {
    location,
    props: location.props,
    occupants: placeOccupants(location.id, cast, host),
    rooms: [],
  };
}

function propNode(prop) {
  switch (prop.type) {
    case 'box': return iso.box(prop.x, prop.y, prop.w, prop.h, prop.height);
    case 'disc': return iso.disc(prop.x, prop.y, prop.r, prop.height);
    case 'post': return iso.post(prop.x, prop.y, prop.height);
    case 'door': return iso.door(prop.x, prop.y, prop.w, prop.h);
    case 'reed': return iso.reed(prop.x, prop.y);
    case 'fire': return iso.fire(prop.x, prop.y);
    case 'boat': return iso.boat(prop.x, prop.y, prop.w, prop.h);
    case 'crate': return iso.crate(prop.x, prop.y);
    default: return null;
  }
}

/** @returns {SVGElement} */
export function renderScene(scene) {
  const { location, props, occupants, rooms } = scene;
  const { w, h } = location.grid;

  // Painter's algorithm: everything standing on the floor sorts by depth so
  // near things overlap far things.
  const drawables = [];
  for (const prop of props) {
    const node = propNode(prop);
    // Doors sit flat on the floor and must never occlude a frog.
    if (node) drawables.push({ depth: prop.type === 'door' ? -Infinity : iso.depth(prop.x, prop.y), node });
  }
  for (const occupant of occupants) {
    drawables.push({
      depth: iso.depth(occupant.x, occupant.y, 0.5),
      node: iso.frog(occupant.x, occupant.y, {
        color: occupant.color,
        host: occupant.kind === 'host',
        dimmed: occupant.dimmed,
      }),
    });
  }
  drawables.sort((a, b) => a.depth - b.depth);

  // Names and room titles live above every body, so nothing standing in front
  // can hide who someone is.
  const labels = [...occupants]
    .sort((a, b) => iso.depth(a.x, a.y) - iso.depth(b.x, b.y))
    .map((occupant) =>
      iso.frogLabel(occupant.x, occupant.y, {
        color: occupant.color,
        label: occupant.label,
        host: occupant.kind === 'host',
      }),
    );

  const roomLabels = rooms.map((room) => {
    const { sx, sy } = iso.project(room.x, room.y);
    return iso.s('text', { class: 'iso-room-label', x: sx.toFixed(1), y: sy.toFixed(1), 'text-anchor': 'end' }, room.name);
  });

  // Fit the viewBox to the floor, with only as much headroom as the tallest
  // thing in the room actually needs.
  const pad = 26;
  const tallest = props.reduce((max, prop) => Math.max(max, prop.height ?? (prop.type === 'post' ? 2.2 : 0)), 0);
  const minX = iso.project(0, h).sx - pad;
  const maxX = iso.project(w, 0).sx + pad;
  // The top of the frame has to clear both the tallest prop and a speech bubble
  // over whichever frog stands furthest back — measured, not assumed, because a
  // boat can sit closer to the top corner than the floor origin does.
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
    iso.s('g', { class: 'iso-labels' }, ...roomLabels, ...labels),
  );
}
