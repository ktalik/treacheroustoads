// The ending titles (`PROJECT.md` section 20).
//
// > At the end of every episode, make an "ending titles" section, but instead
// > of showing titles, list all players' personal notes, and scroll them slowly
// > for the viewers' convenience.
//
// **It is the ending screen's second half, not a phase of its own**, and that
// was the one design decision in the point. A phase would be one more line on
// the log, which is written at generation time — so not one day already on disk
// would have ending titles until it was regenerated (section 3 bug 4's lesson,
// paid for five times since). As the tail of 2.40's ending beat the whole thing
// is derived: the day's final notebooks are `log.notes`, which every day has
// carried since milestone 1, so every ending ever generated rolls its titles on
// the next reload. It also leaves `schedule.js`, the checkpoints and the
// estimate exactly as they were — a completed day's checkpoint points one past
// the last phase, and a phase appended after `ending` would have re-pointed
// every finished day's "the day is over" at "resume at the titles".
//
// So the ending card is the **first thing in the roll**: it holds where it has
// always stood for `CREDITS_DELAY_MS`, and then it and every notebook under it
// scroll up the right half of the frame together, the way a film's title card
// gives way to its credits. The stair keeps turning behind them for its own
// three turns and then comes to rest, exactly as it did.
//
// **The roll is a position of the playhead, and it is the karaoke's kind rather
// than the ceremony ticker's.** Every animation on the registry runs on the wall
// clock whether or not playback is paused — a walk or a sealing is over in a
// few seconds and pausing on one has never been asked for. This one is reading,
// can run for many minutes, and the point says it is there "for the viewers'
// convenience": a viewer has to be able to stop it on the notebook they are
// reading. So `state.roll` lives in view state beside `state.word`, advances
// only while playing, is paced by the speed slider, is reset exactly where the
// word is reset (where the playhead moves), and `play()` resumes it rather than
// restarting it (section 3 bug 3's rule). The wall-clock-per-frame arithmetic
// that keeps a stuttering animation honest is kept: the roll advances by the
// real time since its last tick, never by a frame count.
//
// Three rules it shares with every other overlay:
//
//   - **Derived, never stored.** Nothing here reaches an entry, a beat, a scene
//     or a prompt. Notes were always private *to the players*; the viewer
//     already reads them in the Players popup, and no player's prompt is
//     touched by any of this.
//   - **HTML, not SVG**, for the reason at the top of `chart.js`.
//   - **Pure where it can be.** `creditsFor`, `rollOffset`, `rollMsAt` and
//     `rollRemainingMs` are arithmetic and are checked as arithmetic; the one
//     measurement — how tall the roll is — is taken off the laid-out node,
//     because a notebook's height is a fact about the font and the frame.

import { el } from '../dom.js';
import { isInvisible } from '../sim/logs.js';

/**
 * How long the ending card holds alone before the titles start to move, at 1×.
 *
 * The card is two sentences and a title, read at a glance (2.40) — long enough
 * for that, and short of the stair's own 21 seconds, so the flight is still
 * turning while the first notebooks come up.
 */
export const CREDITS_DELAY_MS = 8000;

/**
 * How fast the titles climb, in CSS pixels a second at 1×.
 *
 * A reading speed rather than a film's: film credits are names, read at a
 * glance, and these are prose. Measured at the owner's 1536 × 718, the roll's
 * type (`.78rem`, 1.55 leading, in a 460px column) is a 30.2px line holding
 * about 51 characters, so 18px/s is three fifths of a line a second — about 30
 * characters, or six words, a second. That is brisk for a novel and about
 * right for notes, and every line takes some thirteen seconds to cross the
 * owner's 240px frame, which is the "slowly" the point asks for. The speed
 * slider scales it like every other paced duration, and the pause stops it.
 *
 * **It is also the whole of the length**, and the length has no ceiling: ten
 * full notebooks (section 15's 5000 characters each) are a 30,000px roll and
 * about 28 minutes at 1×. That is the point's own arithmetic, not a bug, and
 * nothing here caps it — which part of which notebook to leave out is not a
 * decision this file can make on anybody's behalf.
 */
export const CREDITS_PX_PER_S = 18;

/**
 * A moment on the last frame before playback stops, so the roll does not end
 * the instant the last line settles. Scaled by the speed like the rest.
 */
export const CREDITS_TAIL_MS = 1500;

/** What an empty notebook says, rather than leaving a name with nothing under it. */
export const EMPTY_NOTEBOOK = 'Nothing written down.';

/**
 * Who appears in the ending titles, in seat order, and what they had written.
 *
 * **"All players" is everybody who played this day**, read off the log: anyone
 * in the audience of, or the actor of, any line up to the ending. Not the
 * season's cast, and deliberately not `player.removed`:
 *
 *   - a notebook is carried into every later day, including a removed player's
 *     (section 15 point 2), so the cast would roll the notebook of somebody who
 *     left three days ago as if it were tonight's;
 *   - `player.removed` is *current* state — 5.12's `roleAt` trap — so a filter
 *     on it would change what day 2's titles say once day 4 has been played.
 *
 * The log answers both honestly: the Round Table's loser was at breakfast and
 * is listed; a player taken in the night is taken before the day's first line
 * is written (3.1) and so appears nowhere in it. Molly has no notebook and is
 * never listed. Invisible rooms are skipped, because their audience is empty by
 * construction and their `actorId` is whoever was *asked*, not who was there.
 *
 * @param {object[]} entries the day's log
 * @param {?string} entryId the ending's own line; nothing after it is read
 * @param {{players: object[], notes?: Object<string, string>, nameOf: Function,
 *          modelOf?: Function, colorOf: Function}} ctx
 * @returns {?{rows: {id: string, name: string, model: string, color: string,
 *          text: string}[]}} null when nobody played
 */
export function creditsFor(entries, entryId, { players, notes = {}, nameOf, modelOf = () => '', colorOf }) {
  const list = entries ?? [];
  const stop = list.findIndex((entry) => entry.id === entryId);
  const upTo = stop === -1 ? list : list.slice(0, stop + 1);

  const present = new Set();
  for (const entry of upTo) {
    if (isInvisible(entry.roomId)) continue;
    for (const id of entry.audience ?? []) present.add(id);
    if (entry.actorId) present.add(entry.actorId);
  }

  const rows = (players ?? [])
    .filter((player) => present.has(player.id))
    .sort((a, b) => (a.seat ?? 0) - (b.seat ?? 0))
    .map((player) => ({
      id: player.id,
      name: nameOf(player.id),
      model: modelOf(player.id) ?? '',
      color: colorOf(player.id),
      text: typeof notes?.[player.id] === 'string' ? notes[player.id].trim() : '',
    }));
  return rows.length ? { rows } : null;
}

/**
 * How far the titles have climbed, in CSS px, after `rollMs` of roll-clock time.
 *
 * The roll clock is milliseconds at 1× — the view advances it by real time
 * times the playback speed — so the delay and the climb both scale with the
 * slider and this stays one function of one number.
 */
export function rollOffset(rollMs) {
  const moving = Math.max(0, (Number(rollMs) || 0) - CREDITS_DELAY_MS);
  return (moving * CREDITS_PX_PER_S) / 1000;
}

/** The inverse: the roll-clock time at which the titles have climbed `px`. */
export function rollMsAt(px) {
  return CREDITS_DELAY_MS + (Math.max(0, Number(px) || 0) * 1000) / CREDITS_PX_PER_S;
}

/**
 * How much real time the roll still needs, from `rollMs` to `endPx`, at `speed`
 * — plus the tail. Zero once it has arrived.
 *
 * This is what holds the ending beat open: playback must not reach the end of
 * the episode, and stop, with a notebook half way up the frame.
 */
export function rollRemainingMs(rollMs, endPx, speed = 1) {
  const end = rollMsAt(endPx);
  const left = end - (Number(rollMs) || 0);
  if (left <= 0) return 0;
  return Math.round((left + CREDITS_TAIL_MS) / (Number(speed) || 1));
}

/**
 * The notebooks, as a node for the ending card to carry below itself.
 *
 * One block per player: the name in their seat colour and the model in bold
 * capitals beside it — the same two parts as the speech bubble's tab (2.32),
 * because a model is a fact about the production — and then what they wrote,
 * with its own line breaks kept. No role and no "removed" marker, for
 * `creditsFor`'s reason: both are current state, and these titles are a
 * rewatchable record of one evening.
 */
export function creditsList(credits) {
  if (!credits?.rows?.length) return null;
  return el(
    'div',
    { class: 'ending-credits' },
    el('p', { class: 'ending-kicker' }, 'Ending titles'),
    el('h3', { class: 'ending-credits-title' }, 'What they wrote down'),
    ...credits.rows.map((row) => el(
      'section',
      { class: 'ending-notebook', 'data-player': row.id },
      el(
        'p',
        { class: 'ending-notebook-who' },
        el('span', { class: 'ending-notebook-name', style: `color:${row.color}` }, row.name),
        row.model ? el('span', { class: 'ending-notebook-model' }, row.model) : null,
      ),
      el(
        'p',
        { class: `ending-notebook-text${row.text ? '' : ' is-empty'}` },
        row.text || EMPTY_NOTEBOOK,
      ),
    )),
  );
}

/**
 * How far the roll can climb before it stops, measured off the laid-out node:
 * until the bottom of the last notebook sits at the bottom of the frame, so the
 * frame it comes to rest on is a readable one rather than an empty stair.
 *
 * `offsetTop`/`offsetHeight` rather than a bounding rect, for 2.41's reason:
 * the roll is moved with a `transform`, and a rect is taken *after* transforms
 * while offsets are not. Null when there is no layout to measure (a node built
 * off-document), which the view reads as "nothing to hold for".
 */
export function measureRollEnd(roll) {
  const last = roll?.lastElementChild;
  const view = roll?.clientHeight ?? 0;
  if (!last || !view) return null;
  const bottom = last.offsetTop + last.offsetHeight;
  return Math.max(0, Math.ceil(bottom - view));
}
