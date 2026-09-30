// The season's last ending (PROJECT.md section 21 point 1): "Show Molly opening
// the envelope and reveal the vote. Show all players with their names and
// Toad/Frog indicators. Animate the disappearing of the removed player, and
// display the ending words saying that Toads have the castle - the end."
//
// It replaces the endless stair on exactly one day of a season — the one whose
// night gives the Toads the castle — and it is the seventh entry on
// `ceremony.js`'s registry. The engine writes four `system` lines
// (`runFinale`, `FINALE_STEPS`), each carrying `detail.finale.step`, and this
// module hangs one part of the animation on each:
//
//   open   Molly, robed with her hood back as she was when she collected the
//          envelope, breaks the seal and draws the sheet out;
//   name   the name, as an HTML card over the frame, while she holds it up;
//   leave  that player gets up, walks round the outside of the ring and off
//          into the dark, and is gone — name tag and team dot with them;
//   end    the castle as it now stands, and the closing card.
//
// Same rules as every other entry on the registry: derived from the log and
// never stored, keyed to the beat and not to the render, a `paint` that moves
// nodes and never re-renders, and `t` measured in **seconds** (`FINALE_MS` is
// one second), so each step's length is the plain number in `FINALE_SECONDS`.
//
// **Who is on the stage is not this module's business.** Everyone still in the
// game is in the room when the envelope is opened, so every beat's audience
// carries them and `stageCast` draws them, named, with the dot `teamsAt` gives
// each one (section 19). That *is* "all players with their names and Toad/Frog
// indicators", and it needed nothing new. The one player this module touches
// is the one leaving: the stage draws them for the whole shot (a shot's cast is
// the union of its beats), and the animation is what takes them away.

import { el } from '../dom.js';
import { isInvisible } from '../sim/logs.js';
import { moveOccupant, slotByDepth } from './stage.js';
import { robe, envelope, sheet, depth } from './iso.js';
import { TEAM_COLORS } from './palette.js';
// The four steps, in the order the engine writes them — one list, owned by the
// ceremony that writes them.
import { FINALE_STEPS } from '../sim/ceremonies.js';

export { FINALE_STEPS };

/**
 * How long each step holds its beat at 1×, in seconds (`t` is seconds).
 *
 * The beat is the animation (`day.js`'s `beatDuration` holds it for
 * `maxEnd * durationMs`), and these are what the steps need rather than taste:
 * the seal and the sheet take four seconds to read; a name wants a moment on
 * its own; the walk to the door is three seconds of a small cast's ring; and the
 * closing card is the last thing in the season, so it stays up long enough to
 * be read twice. The last beat of a day is where playback stops anyway.
 */
export const FINALE_SECONDS = { open: 5, name: 5, leave: 4.5, end: 8 };

/** One second: `t` is measured in seconds, so a step's end is its length. */
export const FINALE_MS = 1000;

// Where in the opening the envelope does what.
const SEAL_BREAK = [1.1, 1.8];
const FLAP_OPEN = [1.6, 2.6];
const SHEET_OUT = [2.6, 3.8];
// Where in the leaving the walk and the fade are.
const WALK = [0.3, 3.3];
const FADE = [2.9, 4.1];

/**
 * The envelope in her hand, and the sheet above it: how high, how big, how far
 * to the side. The stair's numbers (`staircase.js`), a little larger — here the
 * envelope is the thing the shot is about rather than something she carries.
 * `ENVELOPE_SIDE` is `+d` on `x` and `-d` on `y`, a pure screen-horizontal
 * shift, so it cannot sort away from her.
 */
const ENVELOPE_LIFT = 14;
const ENVELOPE_SCALE = 0.8;
const ENVELOPE_SIDE = 0.5;
const SHEET_RISE = 18;

const clamp01 = (value) => Math.min(1, Math.max(0, Number(value) || 0));
const ease = (k) => k * k * (3 - 2 * k);
const between = (at, [from, to]) => clamp01((at - from) / (to - from));

/**
 * What the finale is doing at the beat `entryId`, or null.
 *
 * Reads the log, never the episode: a beat carries no `detail` (CLAUDE.md), so
 * the step and the departing player's id come off the entry itself.
 *
 * @returns {?{key: string, step: string, target: ?string, text: string}}
 */
export function finaleFor(entries, entryId) {
  const list = entries ?? [];
  const entry = list.find((one) => one.id === entryId);
  if (!entry || isInvisible(entry.roomId)) return null;
  const finale = entry.detail?.finale;
  if (!finale || !FINALE_STEPS.includes(finale.step)) return null;
  return {
    key: `finale:${entry.id}`,
    step: finale.step,
    target: finale.target ?? null,
    text: typeof entry.text === 'string' ? entry.text : '',
  };
}

/** How far this step runs, in `t` — which is seconds. */
export function finaleBound(data) {
  return FINALE_SECONDS[data?.step] ?? 1;
}

/**
 * The stage data a frame needs: where Molly stands (the room's own host spot,
 * at the top of its aisle — `pond-at-night` in `locations.js`), the leaver's
 * seat, the way out, and the circle to walk round.
 */
export function finaleScene(built, data) {
  const spot = built?.location?.host;
  if (!spot) return null;
  // Where they leave by: the room's own `exit` (off into the dark, at the
  // finale's table), or a door in a room that has one.
  const door = built.location.exit ?? built.objects.find((object) => object.kind === 'door');
  const seat = built.occupants.find((occupant) => occupant.kind === 'player' && occupant.id === data.target);
  const table = built.objects.find((object) => object.shape === 'disc');
  const centre = built.location.aisle ?? (table ? { x: table.x, y: table.y, r: (table.r ?? 1) + 2 } : null);
  return {
    step: data.step,
    host: { x: spot.x, y: spot.y },
    leaver: seat ? { id: seat.id, x: seat.x, y: seat.y } : null,
    door: door ? { x: door.x, y: door.y } : null,
    circle: centre ? { x: centre.x, y: centre.y, r: centre.r } : null,
  };
}

export function finaleEnd(scene) {
  return FINALE_SECONDS[scene?.step] ?? 1;
}

/**
 * Where the leaver is, `k` of the way from their seat to the door.
 *
 * Out from the table to the room's aisle (`locations.js`), round it to the
 * exit's side, then straight out. A straight line from a far seat crosses the
 * Round Table itself, and a frog walking over the table reads as a rendering
 * fault rather than as someone leaving.
 *
 * **Round it the short way unless Molly is on it.** She stands on the aisle
 * (her spot is its top), so the short way from a seat beside her walks
 * straight through her; then the long way round is the way out. The first
 * screenshot of the walk had the leaver pass through her robe.
 */
export function leavePath(k, { leaver, door, circle, host = null }) {
  const at = clamp01(k);
  if (!leaver) return null;
  if (!door) return { x: leaver.x, y: leaver.y };
  if (!circle) {
    return { x: leaver.x + (door.x - leaver.x) * at, y: leaver.y + (door.y - leaver.y) * at };
  }
  const from = Math.atan2(leaver.y - circle.y, leaver.x - circle.x);
  const to = Math.atan2(door.y - circle.y, door.x - circle.x);
  let sweep = to - from;
  while (sweep > Math.PI) sweep -= 2 * Math.PI;
  while (sweep < -Math.PI) sweep += 2 * Math.PI;
  if (host && crosses(from, sweep, Math.atan2(host.y - circle.y, host.x - circle.x))) {
    sweep -= Math.sign(sweep) * 2 * Math.PI;
  }
  const onCircle = (angle) => ({ x: circle.x + circle.r * Math.cos(angle), y: circle.y + circle.r * Math.sin(angle) });
  const out = onCircle(from);
  const end = onCircle(to);
  // Shares of the walk by distance, so the pace is even along the whole path.
  const legs = [
    Math.hypot(out.x - leaver.x, out.y - leaver.y),
    Math.abs(sweep) * circle.r,
    Math.hypot(door.x - end.x, door.y - end.y),
  ];
  const total = legs[0] + legs[1] + legs[2] || 1;
  let d = at * total;
  if (d <= legs[0]) {
    const u = legs[0] ? d / legs[0] : 1;
    return { x: leaver.x + (out.x - leaver.x) * u, y: leaver.y + (out.y - leaver.y) * u };
  }
  d -= legs[0];
  if (d <= legs[1]) return onCircle(from + sweep * (legs[1] ? d / legs[1] : 1));
  d -= legs[1];
  const u = legs[2] ? d / legs[2] : 1;
  return { x: end.x + (door.x - end.x) * u, y: end.y + (door.y - end.y) * u };
}

/** Whether turning `sweep` from angle `from` passes over angle `at`. */
function crosses(from, sweep, at) {
  let rel = (at - from) * Math.sign(sweep);
  while (rel < 0) rel += 2 * Math.PI;
  while (rel >= 2 * Math.PI) rel -= 2 * Math.PI;
  return rel > 0 && rel < Math.abs(sweep);
}

/**
 * The whole stage at `t` seconds into a step, as plain data.
 *
 * Every step after the opening starts where the one before it finished — the
 * envelope open, the sheet up — so a viewer who steps straight onto the third
 * beat sees the same picture as one who watched the first two. That is the
 * "derived, never stored" rule in the one form a four-beat animation can take.
 */
export function finaleFrame(t, scene) {
  const { step, host } = scene;
  const at = Math.max(0, Number(t) || 0);
  const opening = step === 'open';
  const seal = opening ? 1 - ease(between(at, SEAL_BREAK)) : 0;
  const flap = opening ? ease(between(at, FLAP_OPEN)) : 1;
  const out = opening ? ease(between(at, SHEET_OUT)) : 1;
  // She is already there when the shot opens: the line is her calling them in,
  // and the room is hers. Faded in over the first half second so the frame
  // does not pop.
  const hostOpacity = opening ? clamp01(at / 0.5) : 1;

  let leaver = null;
  if (scene.leaver) {
    if (step === 'leave') {
      const spot = leavePath(ease(between(at, WALK)), scene);
      leaver = { id: scene.leaver.id, ...spot, opacity: 1 - between(at, FADE), gone: false };
    } else if (step === 'end') {
      leaver = { id: scene.leaver.id, ...leavePath(1, scene), opacity: 0, gone: true };
    } else {
      leaver = { id: scene.leaver.id, x: scene.leaver.x, y: scene.leaver.y, opacity: 1, gone: false };
    }
  }

  const envelopeAt = { x: host.x + ENVELOPE_SIDE, y: host.y - ENVELOPE_SIDE };
  return {
    step,
    host: { x: host.x, y: host.y, opacity: hostOpacity },
    envelope: {
      ...envelopeAt, flap, seal, lift: ENVELOPE_LIFT, scale: ENVELOPE_SCALE, opacity: hostOpacity,
    },
    // The name comes out of the envelope and is held up above it.
    sheet: {
      ...envelopeAt,
      lift: ENVELOPE_LIFT + 4 + SHEET_RISE * out,
      written: 1,
      opacity: out > 0 ? Math.min(1, out * 3) * hostOpacity : 0,
    },
    leaver,
  };
}

/**
 * Paints one frame onto the already-rendered room.
 *
 * Molly, the envelope and the sheet are nodes this module owns — the Pond has a
 * host spot but the phase is `host: false`, so there is no host occupant for
 * `moveOccupant` to move, exactly as at the sealing and on the stair. The
 * leaver is moved with `moveOccupant` and faded on both of their nodes, frog
 * and tag, so the dot goes with the name.
 *
 * **Gone is gone from the DOM**, not just transparent: on the closing beat the
 * leaver's frog and tag are removed, because the roster is read off the stage's
 * name tags (section 7 point 3) and a tag at opacity zero still has a name in
 * it. Removing is idempotent, so a re-render lands on the same frame.
 */
export function paintFinale(svg, frame) {
  if (frame.leaver) {
    const frog = svg.querySelector(`.iso-frog[data-occupant="${frame.leaver.id}"]`);
    const tag = svg.querySelector(`.iso-label[data-occupant="${frame.leaver.id}"]`);
    if (frame.leaver.gone) {
      frog?.remove();
      tag?.remove();
    } else {
      moveOccupant(svg, frame.leaver.id, frame.leaver.x, frame.leaver.y);
      frog?.setAttribute('opacity', frame.leaver.opacity.toFixed(2));
      tag?.setAttribute('opacity', frame.leaver.opacity.toFixed(2));
    }
  }

  let host = svg.querySelector('.iso-robe[data-robe="molly"]');
  if (!host) {
    // Her robe, hood back — the figure that collected the envelope from the
    // chamber an hour ago, and the one the stair shows on every other night.
    // `host: true` is the only way to put a head in a robe and takes no seat.
    host = robe(frame.host.x, frame.host.y, { host: true });
    host.dataset.robe = 'molly';
  }
  host.place(frame.host.x, frame.host.y);
  host.pose({ hood: 1, opacity: frame.host.opacity });
  slotByDepth(svg, host, depth(frame.host.x, frame.host.y, 0.55));

  const env = svg.querySelector('.iso-envelope') ?? envelope();
  env.place(frame.envelope.x, frame.envelope.y, 0);
  env.pose(frame.envelope);
  slotByDepth(svg, env, depth(frame.envelope.x, frame.envelope.y, 0.6));

  const paper = svg.querySelector('.iso-sheet') ?? sheet();
  paper.place(frame.sheet.x, frame.sheet.y, 0);
  paper.pose(frame.sheet);
  slotByDepth(svg, paper, depth(frame.sheet.x, frame.sheet.y, 0.62));
}

// ------------------------------------------------------------------ the cards

/**
 * The words, as an HTML layer over the frame — the ending card's reasoning
 * (`staircase.js`): anything inside the isometric `<svg>` is scaled by the
 * viewBox, and these are the words the viewer is meant to read.
 *
 * Three shapes, one per kind of beat:
 *
 * - **open, leave**: a caption along the bottom of the frame, carrying the
 *   line itself. The picture is the point of those two beats, so the words
 *   stay out of its way.
 * - **name**: the reveal. The name in its seat's colour, with the team dot the
 *   stage's own tag carries, over "the envelope names".
 * - **end**: the closing card, in the stair card's own clothes so the two
 *   endings of a season read as one family — "The Toads have the castle.",
 *   and "The end."
 *
 * @param {?object} data  from `finaleFor`
 * @param {object} [options]
 * @param {boolean} [options.animate]  false on a render that did not move the
 *   playhead, so an entrance does not replay once a second (2.21)
 * @param {function} [options.nameOf]   id -> the name the player uses
 * @param {function} [options.colorOf]  id -> the seat's colour
 * @param {function} [options.teamOf]   id -> `Toad`/`Frog` at this beat
 */
export function finaleCard(data, { animate = true, nameOf, colorOf, teamOf } = {}) {
  if (!data) return null;
  const settled = animate ? '' : ' is-settled';

  if (data.step === 'end') {
    return el(
      'div',
      { class: `ending-layer is-finale${settled}`, 'aria-hidden': 'true' },
      el(
        'div',
        { class: 'ending-card' },
        el('p', { class: 'ending-kicker' }, 'Treacherous Toads'),
        el('h2', { class: 'ending-title' }, 'The Toads have the castle.'),
        el('p', { class: 'ending-text finale-the-end' }, 'The end.'),
      ),
    );
  }

  if (data.step === 'name') {
    const name = (data.target && nameOf?.(data.target)) || 'Somebody';
    const mark = TEAM_COLORS[teamOf?.(data.target)] ?? null;
    const color = data.target ? colorOf?.(data.target) : null;
    return el(
      'div',
      { class: `finale-layer is-name${settled}`, 'aria-hidden': 'true' },
      el(
        'div',
        { class: 'finale-card' },
        el('p', { class: 'finale-kicker' }, 'The envelope names'),
        el(
          'h2',
          { class: 'finale-name', style: color ? `color: ${color}` : null },
          mark ? el('span', { class: 'finale-dot', style: `background: ${mark}` }) : null,
          name,
        ),
        el('p', { class: 'finale-note' }, 'The Toads settled on it at their meeting at seven.'),
      ),
    );
  }

  return el(
    'div',
    { class: `finale-layer is-caption is-${data.step}${settled}`, 'aria-hidden': 'true' },
    el(
      'div',
      { class: 'finale-card' },
      el('p', { class: 'finale-kicker' }, data.step === 'open' ? 'Tonight’s envelope' : 'Leaving the castle'),
      el('p', { class: 'finale-caption' }, data.text),
    ),
  );
}
