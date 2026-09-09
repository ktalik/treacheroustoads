// The registry of stage animations, and nothing else (2.37–2.40).
//
// Iteration 22 wired one of these into `day.js` by hand — a `startWalk`, a
// `tickWalk`, a `stopWalk`, a `walkScene`, a `state.walkT` and a `beatDuration`
// that named `choosingFor` directly. That is fine for one. Three of them (the
// choosing's circuit, the robed arrival, the sealing of the envelope) would be
// three copies of the same six moving parts, and a fourth is already specified.
//
// So the view owns **one** ticker and this file owns the list. Every entry has
// the same seven members and every one of them is pure except `paint`:
//
//   id            what it is called, for keys and for tests.
//   for(entries, entryId)
//                 what is happening at this beat, or null. Reads the log, the
//                 way `chartFor` does — never the episode, because `toBeat()`
//                 drops `detail` and a beat therefore cannot carry a marker.
//   animates(data)
//                 whether *this* beat runs the ticker. The choosing answers
//                 `for` across its whole eyes-shut window but only walks on one
//                 line of it.
//   sceneOptions(data)
//                 extra options for `buildScene` — scene state, never anything
//                 dealt to an occupant (2.34, 2.36).
//   scene(built, data)
//                 the stage data one frame needs, or null for nothing to do.
//   end(scene)    how far in `t` it has to run before it is finished (≥ 1).
//   maxEnd        an upper bound on that which does **not** need the scene:
//                 `beatDuration` schedules the beat before the render builds
//                 one, so reading `end` there would depend on which ran first.
//   durationMs    how long `t = 1` takes at 1× playback.
//   frame(t, scene)
//                 plain data for one frame.
//   paint(svg, frame, opts)
//                 the only impure member. It moves nodes on an already-rendered
//                 stage; it must never re-render, because a render restarts the
//                 karaoke, the emotion pop and the chart along with it.
//   stillT(data)  **optional.** For a beat inside the ceremony that `animates`
//                 says no to: the `t` its frame should be *painted* at, held
//                 still, or null for "paint nothing". Without it such a beat
//                 gets `sceneOptions` and no paint at all, which is right for
//                 the choosing (a shut-eye beat is an ordinary scene with shut
//                 eyes) and wrong for the robes, where the phase header has to
//                 show a chamber nobody has walked into yet (section 3 point 4).
//                 The view calls it with `?.`, like `overlay`.
//   overlay(data, opts)
//                 **optional.** An HTML layer over the frame, for an animation
//                 whose point is words rather than movement — the ending card
//                 (2.40). It is HTML for the reason written at the top of
//                 `chart.js`: anything inside the isometric `<svg>` is scaled by
//                 the viewBox, so prose is tiny in a wide frame. Only one entry
//                 has one; the view calls it with `?.`.
//
// The arithmetic stays in the module that owns each animation. This file is an
// adapter and a list.

import {
  choosingFor, walkCircle, walkFrame, walkEnd, paintWalk, WALK_MS, TOUCH_SPAN,
} from './choosing.js';
import { robesFor, robesScene, robesFrame, robesEnd, paintRobes, ROBES_MS } from './robes.js';
import {
  sealingFor, sealingScene, sealingFrame, sealingEnd, paintSealing, SEALING_MS,
} from './sealing.js';
import {
  endingFor, stairScene, stairFrame, stairEnd, paintEnding, endingCard,
  STAIR_MS, STAIR_TURNS,
} from './staircase.js';

/** Day 1's choosing: eyes shut, two laps of the table, a hand on each Toad (2.36). */
export const CHOOSING = {
  id: 'choosing',
  for: choosingFor,
  animates: (data) => Boolean(data.walking),
  sceneOptions: (data) => ({ eyesClosed: Boolean(data.eyesClosed) }),
  scene(built, data) {
    const circle = walkCircle(built.location.id);
    if (!circle) return null;
    return {
      circle,
      seats: built.occupants.filter((occupant) => occupant.kind === 'player'),
      touched: data.touched,
      // What each of them answered to "how do you feel?" (2.50) — the emotion
      // only, keyed by player id. The words never leave `the-thoughts`.
      feelings: data.feelings ?? {},
    };
  },
  end: walkEnd,
  // `touchAt` cannot return more than 1, so no touch can end later than half a
  // span past the second lap. The ticker still stops on the exact `walkEnd`;
  // the few hundred ms between them are a pause on her at the gap, which is the
  // right way round to be wrong.
  maxEnd: 1 + TOUCH_SPAN / 2,
  durationMs: WALK_MS,
  frame: walkFrame,
  paint: paintWalk,
};

/** The Toads file into the chamber hooded, and unhood at the table (2.37). */
export const ROBES = {
  id: 'robes',
  for: robesFor,
  animates: (data) => Boolean(data.animating),
  // The phase header, one beat before the door opens: frame zero, held. Nobody
  // has crossed the floor yet, so it is an empty chamber — which is the point,
  // since the alternative was the Toads sitting there named (section 3 point 4).
  stillT: (data) => (data.animating ? null : 0),
  sceneOptions: () => ({}),
  scene: robesScene,
  end: robesEnd,
  maxEnd: 1,
  durationMs: ROBES_MS,
  frame: robesFrame,
  paint: paintRobes,
};

/** The name is written, sealed, left on the table, and collected (2.39). */
export const SEALING = {
  id: 'sealing',
  for: sealingFor,
  animates: () => true,
  sceneOptions: () => ({}),
  scene: sealingScene,
  end: sealingEnd,
  maxEnd: 1,
  durationMs: SEALING_MS,
  frame: sealingFrame,
  paint: paintSealing,
};

/** The endless stair, turning under a stationary robed Molly (2.40). */
export const ENDING = {
  id: 'ending',
  for: endingFor,
  animates: () => true,
  sceneOptions: () => ({}),
  scene: stairScene,
  end: stairEnd,
  maxEnd: STAIR_TURNS,
  durationMs: STAIR_MS,
  frame: stairFrame,
  paint: paintEnding,
  overlay: endingCard,
};

/**
 * Every animation the stage knows, in the order they are asked.
 *
 * At most one owns a beat. Their windows do not overlap today — the choosing is
 * day 1's Round Table, the next two are the Toads Meeting and the ending is a
 * phase of its own — and `tests/index.html` asserts that across a whole
 * generated day rather than trusting it. If two ever did claim the same beat,
 * the first in this list wins, deterministically.
 */
export const CEREMONIES = [CHOOSING, ROBES, SEALING, ENDING];

/**
 * Which animation, if any, owns the beat `entryId` — and what it is doing.
 *
 * @returns {?{ceremony: object, data: object}}
 */
export function ceremonyFor(entries, entryId) {
  for (const ceremony of CEREMONIES) {
    const data = ceremony.for(entries, entryId);
    if (data) return { ceremony, data };
  }
  return null;
}

/**
 * How long a beat has to be held open for the animation on it, at 1×.
 *
 * Pure, and it deliberately does **not** take a built scene: the beat is
 * scheduled before the render that builds one. `maxEnd` is the bound that makes
 * that possible.
 */
export function ceremonyMs(ceremony, tailMs) {
  return Math.round(ceremony.durationMs * ceremony.maxEnd + tailMs);
}
