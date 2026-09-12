// Who wants to be a Toad, and who was chosen (`PROJECT.md` section 14, moved
// onto the roster by section 18 point 3).
//
// > **14.1** … Every name is updated with players' interview answer — whether
// > they are interested in joining the Toads team: "wants to join", "doesn't
// > want to join", "no preference", colored: red, green, blue.
// >
// > **14.2** When Molly selects the Toads at the Round Table, the "preferences"
// > UI is updated with assigned label: "Toads" (with red background).
// >
// > **18.3** The tracking of the players preference — apply the tracking
// > information on the existing top-left UI instead — remove the top-aligned
// > position UI.
// >
// > **18.4** The tracking of the preference also doesn't work correctly. No
// > value should appear before Molly asks the "do you want to join Toads?"
// > question. Apply the value only after that.
//
// **This file used to be an overlay and is now a lookup**, which is the whole
// of 18.3 as far as it is concerned: iteration 61's strip across the top of the
// frame, its type ladder and its `fitPrefs` are gone, and `roster.js` draws
// these two values as a third and fourth thing on a row it was already drawing.
// What is left here is the half that was always the interesting one — deriving
// the answer from the log — and it is untouched in every respect that matters:
// pure, backwards-looking, and **nothing written anywhere**. No entry, no beat,
// no scene, no caption and no prompt carries any of this; a value it reads sits
// in a room that holds two people, and the roles it reads sit in `mollys-mind`,
// which has an empty audience by construction.
//
// It reads the **log**, where `roster.js` reads the stage, and that difference
// is now a division of labour rather than a disagreement: who is on screen is a
// question about the picture (and has to be, or a hooded Toad would be named —
// see the top of `roster.js`), and what somebody told Molly is a question about
// the log. `day.js` composes the two, which is what it does with every overlay.
//
// **What moving it cost, stated plainly.** The strip named the whole cast,
// because it read the log; a roster row exists only for somebody the stage is
// naming. So during the Interviews — where the camera is in a chamber holding
// Molly and one player — the panel now names that one player and their answer,
// rather than all ten with most of them showing a dash. At the choosing, where
// the whole cast is in the ring, the whole cast is listed exactly as before,
// with the plates. Konrad has seen both and asked for this one.

import { TOAD } from '../sim/rules.js';
import {
  PREFERENCE_WORDS, TOAD_QUESTION_INDEX, interviewQuestionIndex,
} from '../sim/ceremonies.js';
import { roleAt, teamLabel } from './thoughts.js';

/**
 * What every player last told her, for a beat — or null on every beat outside
 * the two phases that carry a preference.
 *
 * **Which phases is read off the schedule, never off a pair of ids.** A phase
 * carrying `preferences: true` has them — the Interviews and the choosing — the
 * same way `floor: false` and `actionScale` are data on the phase. `phaseOf` is
 * the lookup 5.1's title card already passes in, so there is one answer to
 * "which phase is this beat in" in the view rather than two.
 *
 * **The preference is the latest one on the log**, per player, at or before this
 * beat — and, since section 18 point 4, the latest one she has actually asked
 * for. A visit is up to three answers and every one of them carries the field
 * (see `INTERVIEW_ANSWER_SCHEMA`), so a player may revise it as the chat goes on
 * and what is shown is where they last said they stood; the **latest**
 * wins, because a player is allowed to change their mind while talking and the
 * most recent thing they said is where they stand. Read back off the
 * log rather than accumulated anywhere, which is `urgencyTotals`' rule: a rewind,
 * a reload and a mid-phase resume all read back the same answer.
 *
 * **The team comes from `roleAt`, which already solves the hard half** (5.12).
 * `season.players[n].role` is the wrong answer that looks right — it is *current*
 * state, so rewatching the Interviews after the choosing would label the Toads an
 * hour before Molly picked them. `roleAt` takes the moment off the log and
 * withholds the answer until `detail.eyes: 'open'`, which is precisely 14.2's
 * "only after Molly did the full 2 laps": the walk is the beat *inside* that
 * window, and the line that opens everyone's eyes is the first beat after it.
 *
 * `roleBefore` is deliberately **not** taken. It exists for a day whose log does
 * not contain the choosing, and these values are only ever read on day 1, whose
 * choosing is in its own evening — so the log alone decides, which is the
 * property that makes 5.12 safe on a day-1 morning.
 *
 * @param {Array} entries the day log so far, in order, invisible rooms included
 * @param {string} entryId the beat on screen
 * @param {object} ctx
 * @param {Array} ctx.players the season's cast, in seat order
 * @param {function} ctx.phaseOf phaseId -> the phase, or null
 * @returns {?{rows: Array}} one row per player in the cast, or null
 */
export function preferencesFor(entries, entryId, { players = [], phaseOf } = {}) {
  const list = entries ?? [];
  const index = list.findIndex((entry) => entry.id === entryId);
  if (index < 0) return null;
  if (!phaseOf?.(list[index].phaseId)?.preferences) return null;
  if (!players.length) return null;

  // The latest value per player, and which entry said it — the second is what
  // lets the cell answer "am I arriving?" from the data rather than from a
  // freshness key of its own (2.50, 4.6a).
  //
  // **A value counts only once she has put the Toads question** (section 18
  // point 4). The field rides every answer of a visit, which is deliberate and
  // unchanged — see `interviewQuestionIndex` — so the first answer of a visit
  // carries a preference the player has not been asked for. Konrad watched a
  // row fill in as soon as somebody answered "how do you like the game so
  // far?", which is a value from before the question.
  //
  // Asking and showing are therefore separated, and this is the showing half:
  // her first question resets (it opens a visit, exactly once, always first)
  // and the Toads question opens the window. Both are exact matches against the
  // authored script, so a day generated with the field already on it shows the
  // right value with nothing regenerated.
  const said = new Map();
  let asked = false;
  for (let at = 0; at <= index; at += 1) {
    const entry = list[at];
    if (entry.kind === 'host') {
      const question = interviewQuestionIndex(entry.text);
      if (question === 0) asked = false;
      if (question === TOAD_QUESTION_INDEX) asked = true;
    }
    const preference = entry.detail?.preference;
    if (asked && preference && entry.actorId) said.set(entry.actorId, { preference, id: entry.id });
  }

  // One row per player in the season, whether they have answered or not —
  // **the whole cast, not the players on screen**. Which of them a panel has
  // room for, and which of them are on the stage at all, are the caller's
  // questions; this one only knows what was said.
  const rows = players.map((player) => {
    const latest = said.get(player.id) ?? null;
    const role = roleAt(list, entryId, player.id);
    return {
      id: player.id,
      preference: latest?.preference ?? null,
      // The words the point wrote down, spelled in exactly one place.
      words: latest ? PREFERENCE_WORDS[latest.preference] ?? null : null,
      // True on the one beat that set this value, and false on every render of
      // every other beat — so it is a pure function of the playhead and there is
      // nothing to keep in sync. The panel it reaches animates once per *cast*,
      // so this is what puts the entrance on the one value that has landed.
      fresh: latest?.id === entryId,
      // Only the Toads are labelled. The point names one label, and after the
      // choosing a row with no plate is a Frog.
      team: role === TOAD ? teamLabel(role) : null,
    };
  });

  return { rows };
}
