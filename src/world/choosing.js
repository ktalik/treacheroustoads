// The choosing, on camera (PROJECT.md 2.36).
//
// Day 1 has no vote. Everyone at the Pond shuts their eyes, Molly walks twice
// round the Round Table, and on the second circuit she rests a hand on the head
// of each frog she has decided will be a Toad. `ceremonies.js` already writes
// all of that down; this module is the only thing that turns it into pictures.
//
// Three rules hold it together, and the first two are the same ones `chart.js`
// is built on:
//
//   - **It is pure, and it is derived.** `choosingFor` reads log entries and an
//     entry id and answers with plain data; `walkFrame` is arithmetic on a
//     number between 0 and 1. Nothing here is written into the episode, into a
//     scene or into anybody's log, so a day reloaded from disk — or a phase
//     replayed after a rewind, which is what a ceremony always is, since
//     ceremonies emit no checkpoints — draws exactly the same walk from exactly
//     the same entries.
//   - **It is keyed to the beat, never to the render.** The stage is rebuilt on
//     every render and the wait ticker renders once a second while generating.
//     The walk is therefore a clock the *view* owns, started once when the walk
//     beat comes on screen, and `walkFrame(t)` is a lookup: a render that lands
//     in the middle of the circuit redraws Molly where she had got to, the same
//     way `state.word` redraws a half-lit speech bubble.
//   - **The viewer may see it; a player may not.** Who is touched lives only in
//     `mollys-mind`, whose audience is empty by construction (`logs.js`), so no
//     prompt and no personal log can carry it. This module reads that room and
//     draws it. The single visible line the ceremony adds — "Molly walks slowly
//     around the Round Table" — names nobody, which is what makes it safe to
//     hang the animation on.

import { isInvisible } from '../sim/logs.js';
import { getLocation } from './locations.js';
import { moveOccupant } from './stage.js';
import { touchHand } from './iso.js';
import { HOST_COLOR } from './palette.js';

const TAU = Math.PI * 2;

/** Circuits of the table, as the point asks: round once, and again to touch. */
export const WALK_LAPS = 2;

/**
 * Where the circuit starts and ends, as an angle about the table's centre.
 *
 * `-π/2` is straight up the screen's y axis — the gap `ring({gapTop: true})`
 * leaves in the seating, which is exactly where Molly already stands. So she
 * sets off from her own place and arrives back at it.
 */
export const WALK_START = -Math.PI / 2;

/**
 * How long the whole thing takes at 1× playback, in ms.
 *
 * The point asks for *slow*, and this is the one number that means it: nine
 * seconds a lap. It is deliberately longer than the beat it plays across would
 * otherwise last — a system line with no bubble falls back to `MIN_BEAT_MS`,
 * three seconds — so `day.js` stretches that beat to fit rather than cutting
 * the ceremony off a third of the way round. It is the *only* beat in the day
 * that is held for longer than its own words, and it is held for something the
 * viewer is watching rather than for a gate in front of something they are not.
 *
 * The playback-speed slider divides it, so somebody who wants it over with
 * already has the control for that and no new one had to be invented.
 */
export const WALK_MS = 18000;

/**
 * The arc a single touch is drawn across, in radians of the circuit.
 *
 * Under a second and it flickers; much over 60° and two touched frogs sitting
 * next to each other (the seats are 60° apart in a cast of six) would be under
 * two hands at once, which reads as her having four arms.
 */
export const TOUCH_ARC = 0.9;

/** …the same thing as a share of the whole walk, which is what `t` is in. */
export const TOUCH_SPAN = TOUCH_ARC / (WALK_LAPS * TAU);

const clamp01 = (value) => Math.min(1, Math.max(0, Number(value) || 0));

/**
 * What the choosing is doing at the beat `entryId`, or null when it is not
 * happening.
 *
 * The window is bounded by two flags on visible entries — `detail.eyes` is
 * `'closed'` on the line that shuts them and `'open'` on the line that opens
 * them — so it is read off the log rather than off the phase id or a stretch of
 * prose, and a beat is inside it or it is not.
 *
 * The touches are gathered **backwards**, from the start of the window up to
 * the beat on screen. That is not a detail: while the day is being generated
 * the player is shown each line as it is written, and the hidden record of who
 * was touched is complete before the visible walk line is appended. Looking
 * back can therefore never be early, where looking ahead could.
 *
 * @param {Array}  entries the day log so far, in order, invisible rooms included
 * @param {string} entryId the beat on screen
 * @returns {?{key: string, eyesClosed: boolean, walking: boolean, touched: string[]}}
 */
export function choosingFor(entries, entryId) {
  const list = entries ?? [];
  const index = list.findIndex((entry) => entry.id === entryId);
  if (index < 0) return null;
  const target = list[index];
  // A line from an invisible room is never on camera in the first place.
  if (isInvisible(target.roomId)) return null;

  let opened = false;
  let start = -1;
  const touched = [];
  for (let at = 0; at <= index; at += 1) {
    const detail = list[at].detail;
    if (detail?.eyes === 'closed') { start = at; opened = false; touched.length = 0; }
    // The line that opens them is outside the window: they are open as she says
    // it, which is the point of saying it.
    if (detail?.eyes === 'open') opened = true;
    if (start >= 0 && !opened && detail?.touched) touched.push(detail.touched);
  }
  if (start < 0 || opened) return null;

  return {
    // What the walk is keyed on: the window it belongs to and the beat inside
    // it, so stepping away and back starts the circuit again but a render that
    // did not move the playhead does not.
    key: `choosing:${list[start].id}:${target.id}`,
    eyesClosed: true,
    walking: Boolean(target.detail?.walk),
    touched,
  };
}

/** The circuit a location offers, if it has one. Only the Pond does. */
export function walkCircle(locationId) {
  return getLocation(locationId)?.walk ?? null;
}

/** Where the walker is at `t` (0 at the start of the first lap, 1 at the end). */
export function walkPose(t, circle) {
  const at = clamp01(t);
  const angle = WALK_START + at * WALK_LAPS * TAU;
  return {
    x: circle.x + Math.cos(angle) * circle.r,
    y: circle.y + Math.sin(angle) * circle.r,
    angle,
    lap: Math.min(WALK_LAPS, Math.floor(at * WALK_LAPS) + 1),
  };
}

/** An angle brought into the one turn that starts at `WALK_START`. */
export function seatAngle(x, y, circle) {
  let angle = Math.atan2(y - circle.y, x - circle.x);
  while (angle < WALK_START) angle += TAU;
  while (angle >= WALK_START + TAU) angle -= TAU;
  return angle;
}

/**
 * When on the walk a frog sitting at `angle` is touched.
 *
 * On the **second** lap, as the point asks: the first circuit is Molly looking
 * at them, the second is the one that does something. So the answer is always
 * in the back half — 0.5 for the frog nearest the gap she sets off from, and up
 * towards 1 for the one she reaches last.
 */
export function touchAt(angle) {
  return (angle - WALK_START + TAU) / (WALK_LAPS * TAU);
}

/**
 * The hand's own frame, from its progress through `TOUCH_SPAN`.
 *
 * It comes down, presses, and lifts away — the shape of the emotion pop, spread
 * over the moment rather than fired off at the start of it, because the walk is
 * what says *when*. `press` is a scale about the fingertips, so the squeeze
 * happens at the point of contact and not around the cuff.
 */
export function touchPose(p) {
  const at = clamp01(p);
  const DOWN = 0.3;
  const UP = 0.62;
  const ease = (k) => 1 - (1 - k) * (1 - k);
  if (at < DOWN) {
    const k = ease(at / DOWN);
    return { lift: (1 - k) * 22, opacity: k, press: 0 };
  }
  if (at < UP) {
    const k = (at - DOWN) / (UP - DOWN);
    return { lift: 0, opacity: 1, press: Math.sin(k * Math.PI) * 0.07 };
  }
  const k = ease((at - UP) / (1 - UP));
  return { lift: k * 22, opacity: 1 - k, press: 0 };
}

/**
 * The whole stage at `t`: where the walker is, and which heads have a hand on
 * them.
 *
 * Pure, and the single place the walk's arithmetic lives — `tests/index.html`
 * checks the circuit, the lap the touches fall on and their order as numbers,
 * with no browser and no clock involved.
 *
 * @param {number} t 0..1 through the walk
 * @param {{circle: object, seats: Array<{id, x, y}>, touched: string[]}} scene
 */
export function walkFrame(t, { circle, seats = [], touched = [] }) {
  // The pose is clamped and the touches are not, and that difference is the
  // point (2.36 follow-up). A seat near the end of the second lap is touched
  // at `when` close to 1, and half its arc falls *past* the lap — clamping
  // both stopped the walk with the last hand frozen half-drawn over the last
  // Toad. She now finishes her two laps, stands at the gap, and the hand she
  // was still lowering completes.
  const at = clamp01(t);
  const raw = Math.max(0, Number(t) || 0);
  const chosen = new Set(touched);
  const touches = [];
  for (const seat of seats) {
    if (!chosen.has(seat.id)) continue;
    const when = touchAt(seatAngle(seat.x, seat.y, circle));
    const p = (raw - (when - TOUCH_SPAN / 2)) / TOUCH_SPAN;
    if (p > 0 && p < 1) touches.push({ ...seat, when, p, pose: touchPose(p) });
  }
  return { pose: walkPose(at, circle), touches };
}

/**
 * How far the walk has to run before it is *finished* — which is the two
 * conditions the owner named, and neither of them is "18 seconds are up".
 *
 *   1. **Two full circles are done.** That is `t = 1` by construction, so this
 *      never returns less than 1.
 *   2. **Every chosen Toad has been touched**, the whole arc of it. A touch is
 *      centred on the seat and drawn across `TOUCH_SPAN`, so the one Molly
 *      reaches last ends at `when + TOUCH_SPAN / 2` — past the end of the lap
 *      whenever that seat sits near the gap she started from.
 *
 * Returning the later of the two is what stops the beat cutting her off. It is
 * pure and exported so the pacing is checked as arithmetic in
 * `tests/index.html`, not by watching a stage and counting.
 */
export function walkEnd({ circle, seats = [], touched = [] }) {
  const chosen = new Set(touched);
  let end = 1;
  for (const seat of seats) {
    if (!chosen.has(seat.id)) continue;
    end = Math.max(end, touchAt(seatAngle(seat.x, seat.y, circle)) + TOUCH_SPAN / 2);
  }
  return end;
}

/**
 * Paints one frame onto an already-rendered scene.
 *
 * Deliberately *not* a re-render: it moves the one node that moved and adds or
 * removes the hands, so the karaoke, the emotion badge and the chart beside it
 * all keep whatever state they were in.
 */
export function paintWalk(svg, frame, { handColor = HOST_COLOR } = {}) {
  moveOccupant(svg, 'molly', frame.pose.x, frame.pose.y);

  let layer = svg.querySelector('.iso-touches');
  if (!layer) {
    layer = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    layer.setAttribute('class', 'iso-touches');
    svg.append(layer);
  }

  const live = new Set();
  for (const touch of frame.touches) {
    live.add(touch.id);
    let node = layer.querySelector(`[data-touch="${touch.id}"]`);
    if (!node) {
      // Molly's colour, not the frog's: it is *her* hand, and a seat's colour
      // is the one thing on this stage that says who somebody is. Tinting the
      // hand with it would read as the frog having changed, which is exactly
      // the thing a look is never allowed to say (1.4).
      node = touchHand(touch.x, touch.y, { color: handColor, seat: touch.seat });
      node.dataset.touch = touch.id;
      layer.append(node);
    }
    node.pose?.(touch.pose);
  }
  for (const node of [...layer.children]) {
    if (!live.has(node.dataset.touch)) node.remove();
  }
}
