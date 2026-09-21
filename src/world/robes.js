// The robed arrival, on camera (PROJECT.md 2.37).
//
// The Toads Meeting now opens with one line in the chamber and nothing else
// changed: the door swings in, hooded figures cross the stone and take their
// places at the table, they stand there for a few seconds, and then the hoods
// go back — faces, and names, at the same moment.
//
// It follows the rules 2.36 was built on, and they are the rules to check it
// against:
//
//   - **Derived, never stored.** `robesFor` reads log entries and an entry id
//     and answers with plain data; `robesFrame` is arithmetic on a number
//     between 0 and 1. Nothing here is written into the episode, into a scene
//     or into anybody's log, so a day reloaded from disk — or the phase
//     replayed after a rewind, which is what a ceremony always is — draws
//     exactly the same arrival.
//   - **Keyed to the beat, never to the render.** The stage is rebuilt on every
//     render and the wait ticker renders once a second while generating, so
//     `robesFrame(t)` is a lookup and the clock lives in the view.
//   - **The marker on the log is a flag, never a name.** `detail.robes` is the
//     string `'arrival'`. The line names nobody and gives no count — a door and
//     footsteps is what a chamber sounds like from outside it.
//   - **`paint` moves nodes; it never re-renders.**
//
// One thing here is not in 2.36 and is the whole point of 2.37: **while a
// figure is hooded, its name is not in the DOM at all.** `paint` blanks the
// label and puts it back at the reveal. Hiding it with CSS would leave the name
// in the markup and in the accessibility tree, which is not "we cannot know who
// they are"; it is a name behind a curtain.

import { isInvisible } from '../sim/logs.js';
import { moveOccupant, slotByDepth } from './stage.js';
import { robe, depth } from './iso.js';

/**
 * How long the whole arrival takes at 1× playback, in ms.
 *
 * The point asks for a walk in, "a few seconds of standing in front of the
 * table", and then the reveal — three things, so this is three times the length
 * of an ordinary beat. Like the walk it is longer than the line it plays across
 * would otherwise last, so `day.js` stretches that beat to fit rather than
 * cutting the ceremony off half way across the floor. The playback-speed slider
 * divides it, so somebody who wants it over with already has the control.
 */
export const ROBES_MS = 13000;

/**
 * The stretches, as shares of `t`.
 *
 * `STAND_UNTIL - FILE_IN` is 0.22 of 13s — a shade under three seconds on the
 * spot, which is what "a few seconds of standing" asks for and is also long
 * enough that the reveal reads as a separate event rather than as the end of
 * the walk. The unhood is the longest of them because most of a collapsing cowl
 * is still over the face: see `hoodBack`.
 *
 * **`SHED_FROM` overlaps the unhood on purpose.** With the robe fading only
 * *after* the hood was fully back, the reveal frame was three frogs' eyes and
 * brows over a collar — the grin was still behind the cloth, and "we see their
 * faces" wants the mouth too. Lowering the collar far enough to clear it turns
 * the robe into a skirt; fading the cloth while the hood is still going back
 * costs nothing and gets the whole face.
 */
export const FILE_IN = 0.4;
export const STAND_UNTIL = 0.62;
export const SHED_FROM = 0.78;
export const UNHOOD_UNTIL = 0.85;

const clamp01 = (value) => Math.min(1, Math.max(0, Number(value) || 0));
const ease = (k) => k * k * (3 - 2 * k);

/**
 * How far back the hood is, from how far through the unhood stretch we are.
 *
 * **Ease-out, and cubic rather than quadratic**, and that is a floor rather
 * than a taste. The cowl collapses onto the collar by scaling about it, so at
 * half collapse it is still 26 units tall and still across the eyes of the
 * largest build: the face only clears at about `hood = 0.79`. A linear hood
 * therefore spent three quarters of its window showing nothing, and the reveal
 * read as happening all at once at the very end. Quadratic reaches only 0.75 by
 * the middle of the stretch, which is still short. Cubic reaches 0.875, so the
 * whole second half of the unhood is a hood-down, face-visible, still-robed
 * figure — which is the frame the point is actually asking for.
 * `tests/index.html` checks it against the eye height of the largest build
 * rather than against the number.
 */
export function hoodBack(progress) {
  const p = clamp01(progress);
  return 1 - (1 - p) ** 3;
}

/**
 * Is the arrival still ahead of `index`, in this entry's own phase and room?
 *
 * The fallback half of `robesFor`, and it is bounded three ways on purpose:
 * **forwards only**, **the same phase**, **the same room** — and it stops at
 * the first arrival it finds rather than reading the rest of the day. Without
 * the phase bound a chamber door at seven would hood the afternoon in the
 * castle hall; without the room bound it would hood whatever else that phase
 * touched.
 *
 * An entry with no `phaseId` is not searched forward from at all. The bound is
 * part of the rule rather than an optimisation, so an entry that cannot say
 * which phase it belongs to cannot satisfy it. Every entry the engine has ever
 * written carries one — it is on the phase header in the very first commit —
 * so this costs a real day nothing.
 */
function arrivalAhead(list, index, target) {
  if (!target.phaseId) return false;
  for (let i = index + 1; i < list.length; i += 1) {
    const entry = list[i];
    if (entry.phaseId !== target.phaseId) return false;
    if (entry.roomId !== target.roomId) continue;
    if (entry.detail?.robes === 'arrival') return true;
  }
  return false;
}

/**
 * What the robed arrival is doing at the beat `entryId`, or null.
 *
 * Two beats answer, and the difference between them is the whole of
 * `PROJECT.md` section 3 point 4:
 *
 *   - `'arrival'` — the line that *is* the arrival. Hooded, and **animating**:
 *     the door opens, they cross, they stand, the hoods go back.
 *   - `'before'` — the phase header, one beat earlier. Hooded, and **not**
 *     animating: a still frame at `t = 0`, which is an empty chamber. Without
 *     it the header's shot drew the Toads seated, unhooded and named before the
 *     door had opened, because `stageCast` unions a shot's audiences and the
 *     header's audience is the whole room. The registry's `for` / `animates`
 *     split is exactly this distinction, and `CHOOSING` is the older example:
 *     it answers across its whole eyes-shut window but walks on one line of it.
 *
 * **And a third answers underneath them, which is section 3 point 4 reopened.**
 * `'before'` is written at generation time, so a night generated before it
 * existed has no marker on its header and drew the Toads seated and named
 * exactly as the bug reported — which is what Konrad watched happen on his
 * Season 3. So a beat with no marker of its own is hooded, and not animating,
 * if an entry **later in the list** carries `'arrival'` in the same phase and
 * the same room.
 *
 * The two cases are complementary rather than competing, and the ordering is
 * the whole of it:
 *
 *   - while a day generates, the header reaches the player **before** the
 *     arrival exists, the search finds nothing, and the stored marker answers —
 *     which is exactly what iteration 30 built and refused to trade away;
 *   - on a day loaded from disk, on a rewind, on any replay, the arrival is
 *     already in the list and the search answers for a header that has no
 *     marker to read.
 *
 * Neither can be wrong about the other, because the search only ever fires when
 * the entry it needs is already there. **Looking forward is safe when, and only
 * when, it is a fallback for something already recorded.**
 *
 * A line from an invisible room is never on camera in the first place.
 *
 * @param {Array}  entries the day log so far, in order
 * @param {string} entryId the beat on screen
 * @returns {?{key: string, hooded: boolean, animating: boolean}}
 */
export function robesFor(entries, entryId) {
  const list = entries ?? [];
  const index = list.findIndex((entry) => entry.id === entryId);
  const target = index < 0 ? null : list[index];
  if (!target || isInvisible(target.roomId)) return null;
  const marker = target.detail?.robes;
  if (marker === 'arrival' || marker === 'before') {
    return { key: `robes:${target.id}`, hooded: true, animating: marker === 'arrival' };
  }
  if (!arrivalAhead(list, index, target)) return null;
  // No `animating`: only the arrival line itself ever plays the file-in, which
  // is already how `animates(data)` reads this, so the beat holds frame zero —
  // the empty chamber — exactly as a marked header does.
  return { key: `robes:${target.id}`, hooded: true, animating: false };
}

/**
 * The stage data one frame needs: where the door is, and where each figure is
 * going.
 *
 * Every player occupant is hooded. That is a fact about the *moment*, taken
 * from the scene the player already built — it is never dealt to an occupant,
 * and nothing here reads a seat, a role or an appearance.
 */
export function robesScene(built, _data) {
  const door = built.objects.find((object) => object.kind === 'door');
  const figures = built.occupants
    .filter((occupant) => occupant.kind === 'player')
    .map((occupant) => ({ id: occupant.id, x: occupant.x, y: occupant.y }));
  if (!door || !figures.length) return null;
  return { door: { x: door.x, y: door.y }, figures };
}

/** One `t` is the whole thing; there is nothing to overrun. */
export function robesEnd() {
  return 1;
}

/**
 * When figure `index` of `count` starts and finishes crossing the floor.
 *
 * They file in rather than arriving as a rank, which is the difference between
 * a procession and a scene change. The last one sets off at `FILE_IN - span`,
 * so however many there are they are all seated by `FILE_IN`.
 */
export function fileInWindow(index, count) {
  const span = FILE_IN * 0.55;
  const stagger = count > 1 ? (FILE_IN - span) / (count - 1) : 0;
  const from = stagger * index;
  return { from, to: from + span };
}

/**
 * The whole stage at `t`: where each figure is, how far back its hood has gone,
 * and how solid the robe still is.
 *
 * Pure, and the single place this animation's arithmetic lives —
 * `tests/index.html` checks the file order, the hold and the reveal as numbers,
 * with no browser and no clock involved.
 *
 * The robe fades out on the last stretch rather than staying on, so a paused
 * frame at `t = 1` is the ordinary chamber scene the next beat will draw. A
 * robe that simply vanished at the beat boundary would read as a jump cut in
 * the middle of a shot.
 */
export function robesFrame(t, { door, figures = [] }) {
  const at = clamp01(t);
  const hood = at <= STAND_UNTIL
    ? 0
    : hoodBack((at - STAND_UNTIL) / (UNHOOD_UNTIL - STAND_UNTIL));
  const shed = at <= SHED_FROM ? 0 : clamp01((at - SHED_FROM) / (1 - SHED_FROM));
  return {
    // The name goes back into the DOM as the robe goes: they are the same
    // event, and the point asks for both in the same breath.
    named: shed,
    figures: figures.map((figure, index) => {
      const { from, to } = fileInWindow(index, figures.length);
      const walked = ease(clamp01((at - from) / (to - from)));
      // Nothing is on the floor until it has set off, or the whole party
      // stands stacked in the doorway for the first fifth of the shot.
      const arrived = walked > 0 ? 1 : 0;
      return {
        id: figure.id,
        x: door.x + (figure.x - door.x) * walked,
        y: door.y + (figure.y - door.y) * walked,
        // The cloth starts going before the hood is all the way back, so the
        // whole face is out by the time the cowl has settled on the collar.
        robe: arrived * (1 - shed),
        // **The frog is not drawn at all while it is hooded**, and that — not
        // the robe's fill — is what makes the figure anonymous. See the long
        // note over `robe()`: hiding a frog by containing it is a geometry
        // argument that has to hold at every build in the catalogue, and it
        // twice very nearly did. It comes in as the hood goes back, so the face
        // appears from under the receding cowl rather than snapping on.
        body: arrived * hood,
        hood,
      };
    }),
  };
}

/** A hooded figure's name tag, parked while the hood is up. See `paintRobes`. */
const parked = new WeakMap();

/**
 * Paints one frame onto an already-rendered scene.
 *
 * Deliberately *not* a re-render: it moves the frogs that moved, keeps a robe
 * over each of them and blanks their names, so the karaoke, the emotion badge
 * and the chart beside it all keep whatever state they were in.
 *
 * The frogs are moved **first** and the robes placed after, because
 * `moveOccupant` re-slots a frog into the painter's stack and a robe has to
 * land in front of the frog it is covering.
 */
export function paintRobes(svg, frame) {
  for (const figure of frame.figures) {
    moveOccupant(svg, figure.id, figure.x, figure.y);
    // **A hooded frog is not on the stage at all.** The frame decides this —
    // `figure.body` is zero for as long as the hood is up — and it is the whole
    // anonymity guarantee: nothing to leak rather than something covered up.
    const node = svg.querySelector(`.iso-frog[data-occupant="${figure.id}"]`);
    if (node) node.setAttribute('opacity', figure.body.toFixed(2));
  }

  // No `.iso-robes` layer: a robe belongs at its wearer's own depth, just in
  // front of them, and a layer appended to the end of the SVG would put every
  // robe over every name and over whoever is standing nearer the camera.
  for (const figure of frame.figures) {
    let node = svg.querySelector(`.iso-robe[data-robe="${figure.id}"]`);
    if (!node) {
      // No seat, no colour of their own, no size that tracks the frog beneath:
      // see the note over `robe()`. Every figure in the room is the same figure.
      node = robe(figure.x, figure.y);
      node.dataset.robe = figure.id;
    }
    node.place(figure.x, figure.y);
    node.pose({ hood: figure.hood, opacity: figure.robe });
    slotByDepth(svg, node, depth(figure.x, figure.y, 0.55));
  }

  for (const node of [...svg.querySelectorAll('.iso-robe[data-robe]')]) {
    if (!frame.figures.some((figure) => figure.id === node.dataset.robe)) node.remove();
  }

  // The names. Blanked, not hidden: a hooded figure's name must not be in the
  // markup at all, so the tag is emptied and what was in it parked **off** the
  // document until the reveal puts it back.
  //
  // What is parked is the tag's child *nodes*, not its text (section 19 point
  // 1). A tag can now be three runs — the team dot, the name and the dot's
  // invisible twin — and a string put back with `textContent` would flatten
  // them into one run in the seat colour, dot included. And the dot is blanked
  // with the name for 2.37's own reason: a red mark over one hooded figure is a
  // per-figure fact about somebody the room cannot yet see.
  //
  // It used to be parked in a `data-name` attribute, which *is* the markup —
  // the name was on the node the whole time, one attribute from a
  // `querySelector`. A `WeakMap` keyed on the node is off the document
  // entirely, and goes with the node when a render throws the stage away.
  for (const figure of frame.figures) {
    const label = svg.querySelector(`.iso-label[data-occupant="${figure.id}"]`);
    if (!label) continue;
    if (label.childNodes.length) parked.set(label, [...label.childNodes]);
    if (frame.named > 0) {
      if (!label.childNodes.length) label.append(...(parked.get(label) ?? []));
      label.setAttribute('opacity', frame.named.toFixed(2));
    } else {
      label.replaceChildren();
      label.setAttribute('opacity', '0');
    }
  }
}
