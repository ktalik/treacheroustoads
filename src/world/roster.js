// Who is on screen, and which model is playing them (`PROJECT.md` section 7
// point 3).
//
// > In the top-left corner of the video area, show this information when
// > players are visible on scene: "{player name} is {short model name}",
// > properly colored, so that the viewers know what's going on.
//
// It is the sixth overlay in the `chart.js` / `thoughts.js` / `title.js` shape —
// a lookup and an HTML layer over `.stage-frame` — and it differs from all five
// of them in one way that decides the whole module: **the others read the log,
// and this one reads the stage.**
//
// That is not a shortcut. "When players are visible on scene" is a question
// about the picture, and the picture is the only place the answer is complete:
//
//   - the ending screen seats nobody (`anchors: null`), so there is no label to
//     read and the roster is absent without knowing anything about endings;
//   - the Toads Meeting's header holds frame zero of the arrival — an empty
//     chamber — although `stageCast` puts three Toads in the shot;
//   - and the robed arrival (2.37) draws hooded figures whose **names are not in
//     the DOM at all**: `paintRobes` empties the label's `textContent` and parks
//     the real one on the node until the reveal, precisely so that a hooded
//     figure cannot be identified from the markup.
//
// A roster built from the scene's *occupants* would happily name three
// anonymous figures and undo 2.37 completely. Built from the scene's **labels**
// it cannot: there is nothing to read. Same lesson as the robe itself — nothing
// to leak beats something covered up — and it means every future ceremony that
// hides somebody is handled here for free, with no clause of its own.
//
// Two rules it shares with the other five:
//
//   - **Derived, never stored.** Nothing here is written into the episode, a
//     scene, a beat or any entry, and no player is ever told which model sits in
//     which seat: `tests/sim.html` runs two whole days on sentinel model ids and
//     asserts none of them reaches a prompt. A model is a fact about the
//     production, which is exactly why it may be shown to the viewer (2.32 put
//     it on the speech bubble's tab for the same reason).
//   - **It animates once per *cast*, not once per render or once per beat.** The
//     roster is continuous like the floor chart, so it is keyed on who is in it
//     — see `data.key` — and `is-settled` turns the entrance off on every other
//     render.
//
// ## …and, on two phases of day 1, where they stand on being a Toad
//
// Section 18 point 3: *"The tracking of the players preference — apply the
// tracking information on the existing top-left UI instead — remove the
// top-aligned position UI."* So iteration 61's strip across the top of the
// frame is gone and its two values — the preference and the Toads plate — are a
// third and fourth thing on a row here.
//
// **The rows are still the stage's**, which is the one thing that could not
// give way: a roster built from `built.occupants` would name three hooded Toads
// (see above), and the preference is a *column* rather than a new source of
// rows. What that costs is the strip's one real advantage — it read the log, so
// it could name the whole cast while the camera sat in a chamber holding two
// people. Here, during the Interviews, the roster names the player in the room
// with her and nobody else, which is the camera's own answer to "who is this"
// and is a different offer from the strip's. The payoff moment is unchanged:
// at the choosing the whole cast is in the ring, so the whole cast is listed,
// with their answers and the plates.
//
// The **values** still come off the log — `preferencesFor` in `preferences.js`
// is untouched as a lookup — and reach this module as one function of a player
// id. Who is on screen and what they said are two different questions with two
// different sources, and composing them is `day.js`'s job, exactly as it
// composes every other overlay.

import { el } from '../dom.js';
import { TEAM_COLORS, TEAM_INK, PREFERENCE_COLORS } from './palette.js';
import { TOAD } from '../sim/rules.js';

/**
 * How large a row is drawn, and how small it is allowed to get.
 *
 * **Twenty names do not fit, and the arithmetic is the whole of this section.**
 * Since 5.5 the hall seats twenty. At the owner's 1536x718 the stage frame is
 * 1030x235 and the caption — which owns the bottom-left corner and must not be
 * covered, because it is the only thing that names the room — begins 117px down,
 * so the band this panel has is about **107px**. A row at `ROSTER_MAX_PX` is
 * 17px, so the band holds **six** of them; twenty would want 342px, three times
 * what there is.
 *
 * Widening instead was measured out rather than argued out. Two columns of the
 * shortest readable row is about 340px, and a bubble in a twenty-player hall
 * reaches back to **32%** of the frame — 330px — so the second column would be
 * drawn over what somebody is saying. The left band is one column wide; that is
 * what 5.13 measured it as, and it has not grown.
 *
 * So the type **scales to fit**, which is 2.22's lever (`fitFontSize`) applied
 * one panel over: a cast of five is drawn large and a cast of ten is drawn
 * small, and nobody is dropped until the floor is reached.
 *
 * **`ROSTER_MIN_PX` is set by a cast of ten**, which is the largest the owner
 * has run: at 8px a row is 9.8px, and ten of them are 98px against the 100px
 * band, so a ten-player hall is listed in full. It is within a pixel of what the
 * stage itself asks a viewer to read — a frog's own `.iso-label` measures 9px at
 * a cast of ten and **6px** at a cast of twenty — which is the argument for it
 * being a floor rather than a slippery slope. Below it there is nothing left to
 * give, and names start being dropped for a count.
 */
export const ROSTER_MAX_PX = 14;
export const ROSTER_MIN_PX = 8;
export const ROSTER_LINE = 1.22;

/** How much clear air is left between the last row and the caption. */
const ROSTER_GAP = 4;

/**
 * How much of a pixel a row may exceed the band by before it is dropped.
 *
 * A list sized to fit the band exactly rounds against itself: the size is a
 * fraction of a pixel and the line box is not, so `lines * rowPx` lands a
 * fraction over `band` and the last row is clipped away in silence.
 */
const ROSTER_SLACK = 1.5;

/**
 * The font size that fits `rows` rows into `available` px, clamped to the band
 * between the floor and the full size.
 *
 * Pure, and separate from the element, because this is arithmetic rather than
 * layout — the same reason `fitFontSize` is pure (2.22).
 */
export function rosterFontSize(rows, available, {
  max = ROSTER_MAX_PX, min = ROSTER_MIN_PX, line = ROSTER_LINE,
} = {}) {
  if (!rows || !available) return max;
  return Math.min(max, Math.max(min, available / (rows * line)));
}

/**
 * How many rows of `rowPx` the band holds, and how many of them may be names.
 *
 * **The cap is measured, never a constant**, and that is the second thing this
 * panel learned the hard way. A constant has to be chosen against one window,
 * and the first one chosen — ten, from the band at the owner's viewport divided
 * by a row at the floor — was one too many by four tenths of a pixel, so the
 * list silently lost the line that said how many were missing. The band is a
 * layout fact; asking it is cheaper than being right about it.
 *
 * When the whole cast fits, every row is a name. When it does not, the last line
 * is spent on the count, because a list that is quietly short reads as a list
 * that is wrong — the same reasoning as the floor chart's "quiet" instead of a
 * 0.
 */
export function rosterCapacity(total, band, rowPx, { slack = ROSTER_SLACK } = {}) {
  const lines = Math.max(1, Math.floor((band + slack) / Math.max(1, rowPx)));
  return { lines, shown: total <= lines ? total : Math.max(0, lines - 1) };
}

/**
 * The ids of every occupant the stage is currently **naming**.
 *
 * The one read of the DOM in this module, and it is deliberately the weakest
 * possible test: a label node with text in it. Anything that takes a name off
 * the stage — the robes blanking it, an animation that has not put it back yet,
 * an occupant the scene never labelled — takes the roster row with it, with no
 * agreement to keep in step.
 *
 * `renderScene` stamps `data-occupant` on the label as well as on the frog, for
 * `moveOccupant`; this is the second caller of it.
 *
 * @param {?SVGElement} svg from `renderScene`, after any ceremony has painted
 * @returns {string[]} occupant ids, in the stage's own order
 */
export function namedOccupants(svg) {
  if (!svg?.querySelectorAll) return [];
  return [...svg.querySelectorAll('.iso-label[data-occupant]')]
    .filter((node) => String(node.textContent ?? '').trim() !== '')
    .map((node) => node.dataset.occupant)
    .filter(Boolean);
}

/**
 * The roster for a set of named ids, or null when there is nobody to list.
 *
 * Pure: ids in, plain data out, so the whole of it is checkable without a stage.
 *
 * **Seat order, never the stage's order.** `renderScene` sorts its labels by
 * depth so a nearer name is drawn over a further one, which means the order
 * changes the moment anybody moves — Molly's circuit at the choosing moves
 * somebody on every frame. A list that re-sorted itself while the viewer was
 * reading it would be worse than no list.
 *
 * **Players only.** The point asks for "{player name}", and Molly is the host
 * rather than a player: she is in every prompt as Molly, she is named by the
 * caption and by her own speech-bubble tab, and she has no seat colour of her
 * own to be "properly colored" in. Filtering on the cast rather than on her
 * missing name tag also keeps this independent of the standing bug that she has
 * no name tag at all.
 *
 * **The preference is a column, not a row source** (section 18 point 3).
 * `preferenceOf` answers for a player who is on the stage *and* has told Molly
 * something, and null for everybody else and on every beat outside the two
 * phases that carry one — so outside the Interviews and the choosing a row is
 * exactly the two parts it has always been. It carries the row's own `fresh`
 * (2.50's and 4.6a's shape: whether *this beat* is the one that set the value),
 * which is the one thing on this panel that animates off the data rather than
 * off the panel's key.
 *
 * @param {string[]} ids
 * @param {object} ctx
 * @param {Array}  ctx.players  the season's cast, in seat order
 * @param {function} ctx.nameOf  id -> the name the rest of the player uses
 * @param {function} ctx.modelOf id -> `shortModelName` of the seat's model
 * @param {function} ctx.colorOf id -> the seat's colour
 * @param {function} [ctx.preferenceOf] id -> `{words, preference, team, fresh}`
 *   from `preferencesFor`, or null
 * @param {function} [ctx.teamOf] id -> `TOAD`, `FROG` or null at this beat
 *   (section 19 point 1), the same lookup the stage's own name tags are drawn
 *   from — see `rosterPanel` for the dot it becomes
 * @returns {?{key: string, rows: Array}}
 */
export function rosterOf(ids, {
  players = [], nameOf, modelOf, colorOf, preferenceOf, teamOf,
} = {}) {
  const named = new Set(ids ?? []);
  const all = players
    .filter((player) => named.has(player.id))
    .map((player) => {
      const said = preferenceOf?.(player.id) ?? null;
      return {
        id: player.id,
        name: nameOf?.(player.id) ?? `Player ${player.seat}`,
        model: modelOf?.(player.id) ?? null,
        color: colorOf?.(player.id) ?? null,
        // Null on every beat of every phase that does not carry a preference,
        // which is all but two of day 1's and all of every other day's.
        preference: said?.preference ?? null,
        words: said?.words ?? null,
        team: said?.team ?? null,
        fresh: said?.fresh === true,
        // Which side they are on (section 19 point 1), for the dot. Not
        // `team`: that is 14.2's plate, which only the two preference phases
        // carry and only for a Toad, where this is every row from the choosing
        // onwards.
        side: teamOf?.(player.id) ?? null,
      };
    });
  if (!all.length) return null;
  return {
    // What the panel animates on. The roster is continuous — it is up for every
    // line of a shot — so it must rise when the cast on screen changes and hold
    // still on every beat in between. Same rule as the floor chart's `key`, and
    // the same trap it exists to avoid.
    key: `roster:${all.map((row) => row.id).join(',')}`,
    // Everyone, in seat order. How many of them the frame has room for is a
    // layout question and is answered by `fitRoster`, not here.
    rows: all,
  };
}

/** Both halves at once: what the stage is naming, as a roster. */
export function rosterFrom(svg, ctx) {
  return rosterOf(namedOccupants(svg), ctx);
}

/**
 * The roster, as a node.
 *
 * One line per player: the name in the seat's own colour, then "is", then the
 * short model name — left-aligned, which is what the point asks for and is also
 * what makes a column of them scan as a list rather than as a paragraph.
 *
 * A row that has lost its model says the name alone rather than "Hazel is
 * null" — a validated season cannot have an empty slot, but an imported or
 * hand-edited one can (6.7).
 *
 * On the two phases that carry one, a third part: what the player last told
 * Molly about joining the Toads, in red, green or blue — and once she has
 * chosen, a red plate reading "Toads" (section 18 point 3, carrying section
 * 14's two points over). A player on the stage who has not been asked yet gets
 * **nothing** rather than a dash: the strip drew one because it listed the
 * whole cast and most of them were waiting their turn next door, and a gap in a
 * list of ten reads as broken; a row here is somebody the camera is looking at,
 * and a bare "Hazel is GLM-5.3" is the row this panel has always drawn.
 *
 * @param {?object} data from `rosterOf`
 * @param {object} [options]
 * @param {boolean} [options.animate] false on a render that did not change the
 *   cast. The stage is rebuilt on every render and the wait ticker renders once
 *   a second while a day generates, so an unguarded CSS entrance replays every
 *   second and reads as a loop — six animations here have been caught by it.
 * @param {boolean} [options.arriving] whether this render moved the playhead.
 *   A row's own `fresh` says *which* value has just landed; this says whether
 *   the viewer is seeing that beat for the first time. Both, or the one new
 *   value would pulse once a second for as long as the beat is on screen.
 *
 * The node carries a `fit()`, the way `thoughtCard` carries a `follow()` and for
 * exactly the same reason: the panel is built off-document, where there is no
 * frame to measure and no caption to keep clear of, so the one layout read this
 * module does has to happen after the view has mounted. `day.js` calls it at the
 * tail of `render()`, beside `followThought()`.
 */
export function rosterPanel(data, { animate = true, arriving = true } = {}) {
  if (!data) return null;
  const rows = el(
    'div',
    { class: 'stage-roster-rows' },
    data.rows.map((row, index) => el(
      'div',
      // Rows arrive one after another rather than all at once, exactly as the
      // chart's bars do; the stylesheet reads this as the animation delay.
      {
        class: `stage-roster-row${arriving && row.fresh ? ' is-new' : ''}`,
        style: `--row:${index}`,
      },
      // The team dot, left of the name (section 19 point 1): the same colour
      // the name tag under the frog carries, from the same lookup. An element
      // with a ground rather than a glyph, because this is HTML and a box is
      // exactly as wide as it says it is.
      row.side && TEAM_COLORS[row.side]
        ? el('span', {
            class: 'stage-roster-dot',
            style: `--team:${TEAM_COLORS[row.side]}`,
          })
        : null,
      el('span', { class: 'stage-roster-name', style: row.color ? `color:${row.color}` : null }, row.name),
      row.model ? el('span', { class: 'stage-roster-is' }, ' is ') : null,
      row.model ? el('span', { class: 'stage-roster-model' }, row.model) : null,
      // The answer, in its own colour — which comes from `PREFERENCE_COLORS`
      // rather than from the seat, because it sits directly beside a name drawn
      // in a seat colour and a wish tinted with somebody's seat would read as a
      // second name (section 14's argument, unchanged by the move).
      row.words
        ? el('span', {
            class: 'stage-roster-pref',
            style: `color:${PREFERENCE_COLORS[row.preference] ?? 'inherit'}`,
          }, row.words)
        : null,
      // …and the fact, once she has chosen: a plate rather than coloured words,
      // so a wish and a fact never look like the same kind of thing even on the
      // row of a Toad who asked to be one. 5.12's own tokens, which is what
      // "similar look to the thoughts box" asked for.
      row.team
        ? el('span', {
            class: 'stage-roster-team',
            style: `--team:${TEAM_COLORS[TOAD]};--team-ink:${TEAM_INK}`,
          }, row.team)
        : null,
    )),
    // The line that says how many did not fit. Built always and **hidden until
    // `fitRoster` has something to put in it**, because how many fit is a
    // question about the frame and the panel is built off-document. A count
    // rather than an ellipsis: "and 11 more" says the list is short, where a
    // list that simply stops says the wrong thing confidently.
    el('div', {
      class: 'stage-roster-row is-over',
      style: `--row:${data.rows.length}`,
      hidden: true,
    }),
  );

  const node = el(
    'div',
    {
      class: `stage-roster${animate ? '' : ' is-settled'}`,
      // Decoration over a log the panel beside it prints in full. Every name
      // here is already in the caption, the bubble tab and the log; a screen
      // reader following the day would hear the whole cast on every line.
      'aria-hidden': 'true',
    },
    rows,
  );
  node.fit = () => fitRoster(node);
  return node;
}

/**
 * The band this panel has, in px: the top of the frame down to the top of the
 * caption.
 *
 * The caption is the bound rather than the frame's own bottom, because it is
 * the only thing on the stage that names the room and it owns the bottom-left
 * corner. A card may cover it for a beat (2.41 says so explicitly); a panel that
 * is up all day may not.
 *
 * @returns {number} 0 when there is nothing laid out to measure
 */
export function rosterBand(panel) {
  const frame = panel?.closest?.('.stage-frame');
  if (!frame) return 0;
  const top = panel.getBoundingClientRect().top;
  const caption = frame.querySelector('.stage-caption');
  const floor = caption
    ? caption.getBoundingClientRect().top
    : frame.getBoundingClientRect().bottom;
  return Math.max(0, floor - top - ROSTER_GAP);
}

/**
 * How many times the width pass may re-measure.
 *
 * A row's width is *nearly* linear in its font size and not exactly: the
 * middot's margins and the Toads plate's padding are in px and do not scale, so
 * one proportional step can land a pixel or two over. Three passes is more than
 * enough to converge — the second one is already within a pixel — and a bound
 * rather than a `while` is what keeps a layout read out of an unbounded loop.
 */
const ROSTER_WIDTH_PASSES = 3;

/**
 * The size a row of `widest` px may be drawn at to fit `clip` px of column,
 * given that it is `size` px now.
 *
 * Pure, for `rosterFontSize`'s reason: it is arithmetic rather than layout.
 * Never larger than the size handed in — the height pass has already had its
 * say and this one may only take away — and never below the floor, because
 * below that there is nothing left to give and a clipped row is better than an
 * illegible one.
 */
export function rosterWidthSize(size, widest, clip, { min = ROSTER_MIN_PX } = {}) {
  if (!(widest > clip) || !clip || !widest) return size;
  return Math.max(min, Math.min(size, size * (clip / widest)));
}

/**
 * Sizes the rows to the band and to the column, and decides how many of them
 * there is room for.
 *
 * The one layout read in this module, and it is idempotent — which matters,
 * because it runs at the tail of every render and the wait ticker renders once a
 * second while a day generates.
 *
 * Three passes, and they are not interchangeable.
 *
 * The **size** is chosen first from the number of names there are, so a small
 * cast is drawn large. Then, since section 18 point 3, it is taken down again
 * if the widest row does not fit the column — **the type gives ground on both
 * axes now**, which is the same lever (2.22's `fitFontSize`) answering a second
 * question. It had to: the preference is a third thing on a row, and it is at a
 * *small* cast that the width binds, because that is where the type is largest.
 * Measured at 1536x760 (frame 1030x277, column 288px): a cast of six wants
 * 346px at 14px and comes out at about 11.6px; a cast of ten wants 302px at the
 * 12.1px its band allows and comes out at about 11.6px too. Neither is near the
 * floor, and neither loses a name.
 *
 * The **capacity** is measured last, from the row the browser actually laid out,
 * because `size * ROSTER_LINE` is only what the row asked for and a tenth of a
 * pixel the wrong way costs a whole line — and because the width pass may have
 * changed the size it is a function of.
 */
export function fitRoster(panel) {
  const band = rosterBand(panel);
  if (!band) return;
  const box = panel.querySelector('.stage-roster-rows');
  const names = box ? [...box.querySelectorAll('.stage-roster-row:not(.is-over)')] : [];
  const over = box?.querySelector('.stage-roster-row.is-over') ?? null;
  if (!names.length) return;

  // Everything back to full visibility first, or a second render measures the
  // rows the first one hid and the list ratchets shut.
  names.forEach((row) => { row.hidden = false; });

  let size = rosterFontSize(names.length, band);
  panel.style.setProperty('--roster-size', `${size.toFixed(2)}px`);
  for (let pass = 0; pass < ROSTER_WIDTH_PASSES; pass += 1) {
    // **The column is the box's own width**, re-read each pass, and that is what
    // makes this self-limiting rather than a target to aim at: the panel is
    // shrink-to-fit under a `max-width`, so `clientWidth` is the cap while the
    // rows overflow it and the content's own width the moment they do not. So
    // the loop takes the type down until the widest row fits and then stops,
    // and a panel that was never too wide is never touched.
    const clip = box.clientWidth;
    const widest = Math.max(...names.map((row) => row.scrollWidth));
    const next = rosterWidthSize(size, widest, clip);
    if (next >= size) break;
    size = next;
    panel.style.setProperty('--roster-size', `${size.toFixed(2)}px`);
  }

  const rowPx = names[0].getBoundingClientRect().height || 1;
  const { shown } = rosterCapacity(names.length, band, rowPx);

  names.forEach((row, index) => { row.hidden = index >= shown; });
  if (over) {
    const missing = names.length - shown;
    over.hidden = missing <= 0;
    over.textContent = missing > 0 ? `and ${missing} more` : '';
  }
}
