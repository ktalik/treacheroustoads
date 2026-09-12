// Who wants to be a Toad, and who was chosen (`PROJECT.md` section 14).
//
// > **1.** When Molly conducts the first day interviews, show an UI at the top
// > center of the screen — permanently floating until the Round Table ends. The
// > UI shows player names, similar to the top left UI section. Every name is
// > updated with players' interview answer — whether they are interested in
// > joining the Toads team: "wants to join", "doesn't want to join", "no
// > preference", colored: red, green, blue.
// >
// > **2.** When Molly selects the Toads at the Round Table, the "preferences" UI
// > is updated with assigned label: "Toads" (with red background) — similar look
// > to what we use during the thoughts box "reasoning" popup. But only update
// > the "preferences" UI after Molly did the full 2 laps.
//
// The **seventh** overlay in the `chart.js` / `thoughts.js` / `title.js` /
// `roster.js` shape, and it keeps the whole family contract: pure, derived from
// the log, an HTML layer over `.stage-frame`, an `is-settled` entrance, no
// ticker, and **nothing written anywhere**. No entry, no beat, no scene, no
// caption and no prompt carries any of this; a value it reads sits in a room
// that holds two people, and the roles it reads sit in `mollys-mind`, which has
// an empty audience by construction.
//
// It reads the **log**, not the stage — which is the one axis on which
// `roster.js` is the odd one out. That matters here: during the Interviews the
// camera is in a chamber holding Molly and one player, and the panel has to name
// the whole cast, most of whom are sitting next door waiting their turn.
//
// ## Top centre is the hardest real estate on the stage, so this is a strip
//
// A bubble is drawn above its frog and the cast stands centre-floor, which is
// why 2.33 put the floor chart bottom-right and why 5.7 had to walk a whole
// Round Table before the ballot could go top-right. The point asks for top
// centre, permanently, so the question was measured rather than argued — every
// beat of a generated day 1 at 1536x760, six players and ten, reading each
// bubble's rect off the frame:
//
//   - horizontally the centre is **gone**: bubbles in Molly's chamber span
//     30.0%..69.9% of the frame and at the choosing 32.8%..69.2%. There is no
//     centred column of any width that misses them.
//   - vertically there is a band, and it is exactly the frame's own top padding:
//     the highest bubble top in the two phases is **28.2px** at the choosing and
//     31.6px in the chamber, against a frame 277px tall. (The viewBox is fitted
//     with `BUBBLE_HEADROOM` included, so a bubble really does reach the top of
//     the *scene*; the 28px is the padding between that and the frame's edge.)
//
// So the panel is a **strip inside that 28px**: the width of the frame rather
// than a column, and its type scaled to fit (2.22's `fitFontSize` lever, two
// panels over). That is what makes "permanently floating" and "clear of the
// speech" both true.
//
// **And the budget is a height, not a row count**, which is the one thing the
// first version of this got wrong. One row of 12px type and two rows of 8px
// type are the same 19px tall, so the strip may wrap — and at ten players it
// does, which is the difference between naming the whole cast and naming eight
// of them with "and 2 more" on the end. A strip pinned to one row shrank to the
// floor and then dropped two names that had room to be drawn.
//
// The one thing it does cost is the **roster**: both want the top of the frame,
// and `day.js` hands it to this one for these two phases. That is the standing
// rule rather than a new decision — the roster is the panel that yields (5.13's
// boat card, 5.1's title card, 2.41's thought card) — and here it yields to
// something that names the same players with more on them.

import { el } from '../dom.js';
import { TOAD } from '../sim/rules.js';
import {
  PREFERENCE_WORDS, TOAD_QUESTION_INDEX, interviewQuestionIndex,
} from '../sim/ceremonies.js';
import { PREFERENCE_COLORS, TEAM_COLORS, TEAM_INK } from './palette.js';
import { roleAt, teamLabel } from './thoughts.js';

/**
 * How large a cell is drawn, and how small it is allowed to get.
 *
 * `PREFS_MAX_PX` is two pixels under the roster's 14, and it is the band above
 * the bubbles that sets it rather than taste: at 12px a one-row strip is 19px
 * tall with its plate and clears the highest bubble of these two phases by
 * 8.8px, where 14px would leave 5.4 and 16px would leave the band altogether.
 *
 * `PREFS_MIN_PX` is the roster's own floor and for the roster's own reason: it
 * is within a pixel of the 9px the stage draws a frog's own name at, so it is
 * the smallest thing this game already asks a viewer to read. Below it, cells
 * are dropped for a count.
 */
export const PREFS_MAX_PX = 12;
export const PREFS_MIN_PX = 8;

/**
 * The content height the panel has, in px, and the one number the whole layout
 * is solved against.
 *
 * The band above the bubbles is what there is (see the note at the top of this
 * file): the highest bubble top over the two phases is **28.2px** at the
 * choosing and 31.6px in Molly's chamber. The panel's own chrome is 5px of it —
 * `top: 0` inside the frame's padding box is 1px, and a border and a pixel of
 * padding either side make four more — so a band of 19 puts the panel's bottom
 * edge at 24 and leaves **4.2px** clear of the worst bubble in the game's two
 * most crowded-at-the-top phases.
 *
 * It is a **height** budget rather than a row count, and that is what makes the
 * ladder below work: one row of 12px type and two rows of 8px type are the same
 * 19px, so the same number covers a cast of six drawn large on one line and a
 * cast of ten drawn small on two.
 */
export const PREFS_BAND_PX = 19;

/**
 * The sizes tried, largest first.
 *
 * Wrapped content is non-increasing in font size — a smaller size can only make
 * a row shorter and can only merge rows, never split them — so the first of
 * these whose rows fit the band is the largest that does, and the search needs
 * no bisection.
 *
 * Half a pixel is the step because the cast sizes this game plays at land on
 * different rungs: six players fit one row at the top of the ladder, ten need
 * two rows at the bottom of it, and seven to nine sit between.
 */
export const PREFS_SIZES = (() => {
  const sizes = [];
  for (let px = PREFS_MAX_PX; px >= PREFS_MIN_PX; px -= 0.5) sizes.push(px);
  return sizes;
})();

/**
 * How much of a pixel the rows may exceed the band by before something gives.
 *
 * The same rounding trap `ROSTER_SLACK` exists for: the size is a fraction of a
 * pixel and a laid-out line box is not, so a panel fitted exactly lands a hair
 * over and loses its last name in silence. Half a pixel rather than the
 * roster's one and a half, because the band it is spent out of is 19px and the
 * thing on the other side of it is somebody's speech.
 */
export const PREFS_SLACK = 0.5;

/**
 * The panel for a beat, or null on every beat outside the two phases it is up
 * for.
 *
 * **Which phases is read off the schedule, never off a pair of ids.** A phase
 * carrying `preferences: true` shows it — the Interviews and the choosing — the
 * same way `floor: false` and `actionScale` are data on the phase. `phaseOf` is
 * the lookup 5.1's title card already passes in, so there is one answer to
 * "which phase is this beat in" in the view rather than two.
 *
 * **The preference is the latest one on the log**, per player, at or before this
 * beat — and, since section 18 point 4, the latest one she has actually asked
 * for. A visit is up to three answers and every one of them carries the field
 * (see `INTERVIEW_ANSWER_SCHEMA`), so a player may revise it as the chat goes on
 * and what the panel shows is where they last said they stood; the **latest**
 * wins, because a player is allowed to change their mind while talking and the
 * most recent thing they said is where they stand. Read back off the
 * log rather than accumulated anywhere, which is `urgencyTotals`' rule: a rewind,
 * a reload and a mid-phase resume all redraw the same panel.
 *
 * **The team comes from `roleAt`, which already solves the hard half** (5.12).
 * `season.players[n].role` is the wrong answer that looks right — it is *current*
 * state, so rewatching the Interviews after the choosing would label the Toads an
 * hour before Molly picked them. `roleAt` takes the moment off the log and
 * withholds the answer until `detail.eyes: 'open'`, which is precisely point 2's
 * "only after Molly did the full 2 laps": the walk is the beat *inside* that
 * window, and the line that opens everyone's eyes is the first beat after it.
 *
 * `roleBefore` is deliberately **not** taken. It exists for a day whose log does
 * not contain the choosing, and this panel is only ever up on day 1, whose
 * choosing is in its own evening — so the log alone decides, which is the
 * property that makes 5.12 safe on a day-1 morning.
 *
 * @param {Array} entries the day log so far, in order, invisible rooms included
 * @param {string} entryId the beat on screen
 * @param {object} ctx
 * @param {Array} ctx.players the season's cast, in seat order
 * @param {function} ctx.phaseOf phaseId -> the phase, or null
 * @param {function} ctx.nameOf id -> the name the rest of the player uses
 * @param {function} ctx.colorOf id -> the seat's colour
 * @returns {?{key: string, rows: Array}}
 */
export function preferencesFor(entries, entryId, { players = [], phaseOf, nameOf, colorOf } = {}) {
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

  const rows = players.map((player) => {
    const latest = said.get(player.id) ?? null;
    const role = roleAt(list, entryId, player.id);
    return {
      id: player.id,
      name: nameOf?.(player.id) ?? `Player ${player.seat}`,
      color: colorOf?.(player.id) ?? null,
      preference: latest?.preference ?? null,
      // The words the point wrote down, spelled in exactly one place.
      words: latest ? PREFERENCE_WORDS[latest.preference] ?? null : null,
      // True on the one beat that set this value, and false on every render of
      // every other beat — so it is a pure function of the playhead and there is
      // nothing to keep in sync.
      fresh: latest?.id === entryId,
      // Only the Toads are labelled. The point names one label and this panel
      // has one row of frame to live in; a "Frogs" plate on the other seven
      // rows would double the width of the widest thing on it. After the
      // choosing a row with no plate is a Frog.
      team: role === TOAD ? teamLabel(role) : null,
    };
  });

  return {
    // What the panel animates on: the cast it is listing. The panel is
    // continuous like the floor chart rather than up for one beat like a title
    // card, so it needs a key beside `freshBeat` — and it is the **cast** rather
    // than the values, because the values land thirty-odd times over the
    // Interviews and a plate that faded itself in on each of them would be a
    // flicker at the top of the frame for half the day. A value arriving is
    // announced by its own cell instead; see `fresh`.
    key: `prefs:${rows.map((row) => row.id).join(',')}`,
    rows,
  };
}

/**
 * The panel, as a node.
 *
 * One cell per player: the name in the seat's own colour, then what they told
 * Molly, in red, green or blue — and, once she has chosen, a red plate reading
 * "Toads".
 *
 * **The value is coloured words and the label is a coloured plate**, which is
 * the point's own division: it asks for the three answers "colored: red, green,
 * blue" and for the label to have a "red background". So a wish and a fact never
 * look like the same kind of thing, even on the row of a Toad who asked to be
 * one. The plate is `TEAM_COLORS.Toad` on `TEAM_INK` — 5.12's own tokens, which
 * is what "similar look to the thoughts box" asks for.
 *
 * A player with no value yet gets a muted dash rather than an empty space: "not
 * asked yet" and "no preference" are different answers, and the Interviews are
 * sequential, so for most of that phase most of the cast has nothing. A dash
 * says the panel is waiting; a gap says it is broken.
 *
 * @param {?object} data from `preferencesFor`
 * @param {object} [options]
 * @param {boolean} [options.animate] false on a render that did not change the
 *   cast — the stage is rebuilt on every render and the wait ticker renders once
 *   a second while a day generates, so an unguarded entrance replays every
 *   second and reads as a loop. Seven animations on this stage have been caught
 *   by it.
 * @param {boolean} [options.arriving] whether this render moved the playhead.
 *   A cell's own `fresh` says *which* value is new; this says whether the
 *   viewer is seeing that beat for the first time. Both, or the one new cell
 *   would pulse once a second for as long as the beat is on screen.
 *
 * The node carries a `fit()`, exactly as `rosterPanel` and `thoughtCard` do and
 * for the same reason: it is built off-document, where there is no frame to
 * measure and no width to scale the type against.
 */
export function preferencePanel(data, { animate = true, arriving = true } = {}) {
  if (!data) return null;

  const cells = data.rows.map((row, index) => el(
    'div',
    {
      class: `stage-prefs-cell${arriving && row.fresh ? ' is-new' : ''}`,
      style: `--cell:${index}`,
    },
    el(
      'span',
      { class: 'stage-prefs-name', style: row.color ? `color:${row.color}` : null },
      row.name,
    ),
    row.words
      ? el(
          'span',
          {
            class: 'stage-prefs-value',
            style: `color:${PREFERENCE_COLORS[row.preference] ?? 'inherit'}`,
          },
          row.words,
        )
      : el('span', { class: 'stage-prefs-waiting' }, '—'),
    row.team
      ? el(
          'span',
          { class: 'stage-prefs-team', style: `--team:${TEAM_COLORS[TOAD]};--team-ink:${TEAM_INK}` },
          row.team,
        )
      : null,
  ));

  const box = el(
    'div',
    { class: 'stage-prefs-cells' },
    cells,
    // Built always and hidden until `fitPrefs` has a number to put in it, the
    // same way the roster's overflow line is: how many fit is a question about
    // the frame, and this node has not met one yet.
    el('div', { class: 'stage-prefs-cell is-over', hidden: true }),
  );

  const node = el(
    'div',
    {
      class: `stage-prefs${animate ? '' : ' is-settled'}`,
      // Decoration over a log the panel beside it prints in full, and over a
      // room the caption already names. A screen reader following the day would
      // otherwise hear the whole cast on every line.
      'aria-hidden': 'true',
    },
    box,
  );
  node.fit = () => fitPrefs(node);
  return node;
}

/**
 * Sizes the strip to the band and decides how many of the cast there is room
 * for.
 *
 * The one layout read in this module, and it is idempotent — it runs at the tail
 * of every render, and the wait ticker renders once a second while a day
 * generates.
 *
 * Three steps, and the order is the whole of it.
 *
 *  1. **Everything back to full size and full visibility**, or the second render
 *     measures whatever the first one hid and the panel ratchets shut.
 *  2. **The largest size on the ladder whose rows fit the band.** Measured
 *     rather than computed, and the roster's own lesson is why: a size derived
 *     from the ratio of what the cells want to what there is was written first
 *     and is wrong by the **gaps**, which are in px and do not scale with the
 *     type — at ten players it over-shrank to the floor and then dropped two
 *     names that would have fitted.
 *  3. **Only then are names dropped**, and only when even the floor will not
 *     hold the cast: one at a time off the end, with the count cell up so that
 *     its own width is part of what has to fit. A count, never an ellipsis —
 *     the floor chart's rule and the roster's: a list that quietly stops reads
 *     as a list that is wrong.
 */
export function fitPrefs(panel, { band = PREFS_BAND_PX } = {}) {
  const box = panel?.querySelector?.('.stage-prefs-cells');
  if (!box) return;
  const cells = [...box.querySelectorAll('.stage-prefs-cell:not(.is-over)')];
  const over = box.querySelector('.stage-prefs-cell.is-over');
  if (!cells.length) return;

  cells.forEach((cell) => { cell.hidden = false; });
  if (over) { over.hidden = true; over.textContent = ''; }
  if (!box.clientWidth) return;

  // **The rect, never `scrollHeight`**, which is an integer: two rows of 8.5px
  // type measure 20.4 and report 20, so a band this tight leaks a pixel and the
  // strip lands on a bubble. The box's height *is* its content height — nothing
  // constrains it — so the fractional rect is both exact and the right number.
  const fits = () => box.getBoundingClientRect().height <= band + PREFS_SLACK;
  let size = PREFS_MIN_PX;
  for (const candidate of PREFS_SIZES) {
    panel.style.setProperty('--prefs-size', `${candidate}px`);
    if (fits()) { size = candidate; break; }
  }
  panel.style.setProperty('--prefs-size', `${size}px`);

  if (fits() || !over) return;
  over.hidden = false;
  let shown = cells.length;
  while (shown > 1) {
    shown -= 1;
    cells[shown].hidden = true;
    over.textContent = overLabel(cells.length - shown);
    if (fits()) break;
  }
}

/** The count, never an ellipsis — the floor chart's reason. */
function overLabel(missing) {
  return `and ${missing} more`;
}
