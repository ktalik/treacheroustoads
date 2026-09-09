// The sealing of the envelope, on camera (PROJECT.md 2.39).
//
// The last beat of the day already exists: "The name … goes into the envelope,
// sealed for Molly." This module is what that line looks like. The point gives
// the shots in order and they are the order of `sealingFrame`:
//
//   the name is written on a sheet → the sheet goes into the envelope → the
//   envelope is sealed with a red candle → the Toads leave through the door →
//   the envelope stays on the table → Molly comes in, in a robe, and takes it.
//
// Same four rules as the walk (2.36) and the arrival (2.37): derived and never
// stored, keyed to the beat and not to the render, a flag on the log rather
// than a name, and a `paint` that moves nodes instead of re-rendering.
//
// Two things are particular to this one:
//
//   - **Props, not items.** The sheet, the envelope and the candle are drawn by
//     primitives in `iso.js` and belong to this module. They are deliberately
//     *not* in `ITEM_KINDS`: that catalogue is what a model may name for a
//     competition, and an envelope has no business on the field.
//   - **Molly is not in this room.** `toads-meeting` is `host: false`, so there
//     is no host occupant and `moveOccupant('molly', …)` has nothing to move.
//     `paint` therefore brings her own node — the same `robe()` primitive the
//     Toads wear, because the point says she arrives wearing one — and takes it
//     away again. Painter's order applies to her exactly as to everyone else.

import { isInvisible } from '../sim/logs.js';
import { moveOccupant, slotByDepth } from './stage.js';
import { robe, sheet, envelope, candle, depth } from './iso.js';

/**
 * How long the whole sealing takes at 1× playback, in ms.
 *
 * The longest of the three animations, because it is six things rather than
 * one: writing, folding, sealing, leaving, waiting, and a second figure
 * crossing the room. `day.js` stretches the beat to hold it, and the
 * playback-speed slider divides it.
 */
export const SEALING_MS = 22000;

/**
 * The stretches, as shares of `t`. Named rather than inlined because
 * `tests/index.html` checks each of them as a number.
 */
export const WRITE_UNTIL = 0.18;
export const FOLD_UNTIL = 0.3;
export const SEAL_UNTIL = 0.48;
export const LEAVE_UNTIL = 0.7;
export const ALONE_UNTIL = 0.76;
export const ARRIVE_UNTIL = 0.9;

/** How high above the table top the props are drawn, in tile-height units. */
const TABLE_Z = 0.72;

const clamp01 = (value) => Math.min(1, Math.max(0, Number(value) || 0));
const ease = (k) => k * k * (3 - 2 * k);
const between = (at, from, to) => clamp01((at - from) / (to - from));

/**
 * What the sealing is doing at the beat `entryId`, or null.
 *
 * One beat wide, like the arrival. The marker rides on the entry the ceremony
 * already wrote rather than on a new one: `detail: {sealed, sealing: true}`.
 * `sealed` was always there — it is a chamber-only entry, so the name in it is
 * no new leak — and `sealing` is the flag that says this beat is on camera.
 *
 * @returns {?{key: string, sealed: ?string}}
 */
export function sealingFor(entries, entryId) {
  const list = entries ?? [];
  const target = list.find((entry) => entry.id === entryId);
  if (!target || isInvisible(target.roomId)) return null;
  if (!target.detail?.sealing) return null;
  return { key: `sealing:${target.id}`, sealed: target.detail.sealed ?? null };
}

/**
 * The stage data one frame needs: the table the envelope is sealed on, the door
 * everybody uses, and where the Toads are sitting.
 *
 * The scribe is simply the first figure in the room — the point does not say
 * who writes, and picking by anything about a player would be reading a seat.
 */
export function sealingScene(built, _data) {
  const door = built.objects.find((object) => object.kind === 'door');
  const table = built.objects.find((object) => object.kind === 'furniture')
    ?? built.objects.find((object) => object.shape === 'disc');
  const figures = built.occupants
    .filter((occupant) => occupant.kind === 'player')
    .map((occupant) => ({ id: occupant.id, x: occupant.x, y: occupant.y }));
  if (!door || !table || !figures.length) return null;
  return {
    door: { x: door.x, y: door.y },
    table: { x: table.x, y: table.y },
    figures,
  };
}

export function sealingEnd() {
  return 1;
}

/**
 * The whole stage at `t`.
 *
 * Pure, and the single place this animation's arithmetic lives, so
 * `tests/index.html` can check the order of the six shots as numbers rather
 * than by watching a stage and counting.
 */
export function sealingFrame(t, { door, table, figures = [] }) {
  const at = clamp01(t);
  // Where the props sit on the table top. Both offsets were chosen from a
  // screenshot and both are about separation rather than taste:
  //
  //  - The candle went **round to the near side**. Back and to the left it was
  //    nearer the camera than the frog sitting behind the table, so the
  //    painter's order — correctly — drew it in front, and a lit candle grew
  //    out of that frog's chest.
  //  - They are separated along `x - y`, which is the *screen*-horizontal axis
  //    (a constant-`y` row projects to a diagonal). The table is only about
  //    70px across on screen and the envelope alone is 36 of them, so equal
  //    offsets in `x` and `y` would have stacked the two props on top of each
  //    other while looking well spread out in tile space.
  const paper = { x: table.x + 0.75, y: table.y + 0.15 };
  const wick = { x: table.x - 0.2, y: table.y + 0.9 };

  // 1. The name is written.
  const written = between(at, 0, WRITE_UNTIL);
  // 2. The sheet lifts and goes in; the flap comes down behind it.
  const folding = between(at, WRITE_UNTIL, FOLD_UNTIL);
  // 3. The candle tips over and the wax grows into a seal.
  const sealing = between(at, FOLD_UNTIL, SEAL_UNTIL);
  // 4. The Toads cross to the door and are gone.
  const leaving = between(at, SEAL_UNTIL, LEAVE_UNTIL);
  // 5. …an empty chamber with an envelope on the table. Nothing to compute.
  // 6. Molly comes in, and 7. takes it away.
  const arriving = between(at, ALONE_UNTIL, ARRIVE_UNTIL);
  const taking = between(at, ARRIVE_UNTIL, 1);

  const walked = ease(leaving);
  const hasHost = at > ALONE_UNTIL;
  // She comes in at the door and stops **beside** the table, not at it and not
  // in front of it. Two screenshots to get here:
  //
  //  - a stop 1.15 tiles out was inside the table's own 1.35 radius, and she
  //    was drawn standing on it;
  //  - a stop straight in front of it put her opaque robe between the camera
  //    and the candle, which simply went out for the last quarter of the shot.
  //
  // Off to one side, she clears both: the candle is nearer the camera and stays
  // lit in front of her, and the envelope comes up to her hand rather than her
  // having to stand on the table to reach it.
  const hostAt = (k) => ({
    x: door.x + (table.x - 1.4 - door.x) * k,
    y: door.y + (table.y + 1.4 - door.y) * k,
  });
  // In, then straight back out with it. Ending on an empty chamber is the right
  // last frame of a day: the room the Frogs never see, with nothing left in it.
  const hostPos = taking > 0
    ? hostAt(1 - ease(taking))
    : hostAt(ease(arriving));
  const hostOpacity = Math.min(1, arriving * 4) * (1 - clamp01((taking - 0.82) / 0.18));

  return {
    sheet: {
      x: paper.x,
      y: paper.y,
      written,
      // It lifts as it goes into the envelope, then it is inside and gone.
      lift: ease(folding) * 12,
      opacity: folding >= 1 ? 0 : 1,
    },
    envelope: {
      // Open while the sheet is going in, shut the moment it is.
      flap: at < WRITE_UNTIL ? 1 : 1 - ease(folding),
      seal: ease(sealing),
      // It rides with Molly once she has hold of it.
      carried: taking > 0,
      x: taking > 0 ? hostPos.x : paper.x,
      y: taking > 0 ? hostPos.y : paper.y,
      lift: taking > 0 ? 26 : 0,
      // Once it is in her hand it goes out of the door with her, so it fades
      // when she does. An envelope left hanging in the doorway would be the
      // one prop in the room the day did not account for.
      opacity: taking > 0 ? hostOpacity : 1,
    },
    candle: {
      x: wick.x,
      y: wick.y,
      // Lit from the start — it is what the chamber is lit by — and tipped over
      // the envelope only while the wax is running. Clockwise, because the
      // envelope is to the *right* of it on screen; the sign follows the layout
      // above and would have to flip with it.
      tilt: sealing > 0 && sealing < 1 ? 38 * Math.sin(sealing * Math.PI) : 0,
      flame: 1,
      opacity: 1,
    },
    figures: figures.map((figure) => ({
      id: figure.id,
      x: figure.x + (door.x - figure.x) * walked,
      y: figure.y + (door.y - figure.y) * walked,
      // They go out through the door rather than dissolving where they stand.
      opacity: 1 - clamp01((leaving - 0.75) / 0.25),
    })),
    // She fades in at the door, crosses, takes it, and goes back out through
    // it. The last frame of the day is an empty chamber, which is the right one
    // to leave up: the room nobody else ever sees, with nothing left in it.
    host: hasHost ? { x: hostPos.x, y: hostPos.y, opacity: hostOpacity } : null,
  };
}

/**
 * Paints one frame onto an already-rendered scene.
 *
 * The props and Molly are nodes this module owns: created on the first frame
 * they are needed, re-slotted into the painter's stack every frame, and removed
 * when the frame says they are gone.
 */
export function paintSealing(svg, frame) {
  for (const figure of frame.figures) {
    moveOccupant(svg, figure.id, figure.x, figure.y);
    const node = svg.querySelector(`.iso-frog[data-occupant="${figure.id}"]`);
    if (node) node.setAttribute('opacity', figure.opacity.toFixed(2));
    const label = svg.querySelector(`.iso-label[data-occupant="${figure.id}"]`);
    if (label) label.setAttribute('opacity', figure.opacity.toFixed(2));
  }

  if (frame.sheet.opacity > 0) {
    const node = svg.querySelector('.iso-sheet') ?? sheet();
    node.place(frame.sheet.x, frame.sheet.y, TABLE_Z);
    node.pose(frame.sheet);
    slotByDepth(svg, node, depth(frame.sheet.x, frame.sheet.y, 0.85));
  } else {
    svg.querySelector('.iso-sheet')?.remove();
  }

  {
    const node = svg.querySelector('.iso-envelope') ?? envelope();
    // Once she has it, it is carried at her own depth rather than the table's,
    // or it would be drawn behind her as she crosses back in front of it.
    node.place(frame.envelope.x, frame.envelope.y, frame.envelope.carried ? 0 : TABLE_Z);
    node.pose(frame.envelope);
    slotByDepth(svg, node, depth(frame.envelope.x, frame.envelope.y, frame.envelope.carried ? 0.6 : 0.9));
  }

  {
    const node = svg.querySelector('.iso-candle') ?? candle();
    node.place(frame.candle.x, frame.candle.y, TABLE_Z);
    node.pose(frame.candle);
    slotByDepth(svg, node, depth(frame.candle.x, frame.candle.y, 0.8));
  }

  if (frame.host) {
    let node = svg.querySelector('.iso-robe[data-robe="molly"]');
    if (!node) {
      // The same robe every Toad wore — the point has her arrive in one, and a
      // robe of her own colour would say which figure she is before she is in
      // the room. **With her head in it** (`PROJECT.md` section 3 point 5): she
      // is the host, not a fourth anonymous figure, and a faceless cowl taking
      // the envelope read as one more stranger. `host: true` is the only way to
      // put a head in a robe and it can never be given a seat.
      node = robe(frame.host.x, frame.host.y, { host: true });
      node.dataset.robe = 'molly';
    }
    node.place(frame.host.x, frame.host.y);
    // Hood back, which is what makes the head visible: the cowl is drawn over
    // her face and only a collapsed one clears it.
    node.pose({ hood: 1, opacity: frame.host.opacity });
    slotByDepth(svg, node, depth(frame.host.x, frame.host.y, 0.55));
  } else {
    svg.querySelector('.iso-robe[data-robe="molly"]')?.remove();
  }
}
