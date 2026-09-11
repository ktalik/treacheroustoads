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

import { el } from '../dom.js';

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
 * @param {string[]} ids
 * @param {object} ctx
 * @param {Array}  ctx.players  the season's cast, in seat order
 * @param {function} ctx.nameOf  id -> the name the rest of the player uses
 * @param {function} ctx.modelOf id -> `shortModelName` of the seat's model
 * @param {function} ctx.colorOf id -> the seat's colour
 * @returns {?{key: string, rows: Array}}
 */
export function rosterOf(ids, { players = [], nameOf, modelOf, colorOf } = {}) {
  const named = new Set(ids ?? []);
  const all = players
    .filter((player) => named.has(player.id))
    .map((player) => ({
      id: player.id,
      name: nameOf?.(player.id) ?? `Player ${player.seat}`,
      model: modelOf?.(player.id) ?? null,
      color: colorOf?.(player.id) ?? null,
    }));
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
 * @param {?object} data from `rosterOf`
 * @param {object} [options]
 * @param {boolean} [options.animate] false on a render that did not change the
 *   cast. The stage is rebuilt on every render and the wait ticker renders once
 *   a second while a day generates, so an unguarded CSS entrance replays every
 *   second and reads as a loop — six animations here have been caught by it.
 *
 * The node carries a `fit()`, the way `thoughtCard` carries a `follow()` and for
 * exactly the same reason: the panel is built off-document, where there is no
 * frame to measure and no caption to keep clear of, so the one layout read this
 * module does has to happen after the view has mounted. `day.js` calls it at the
 * tail of `render()`, beside `followThought()`.
 */
export function rosterPanel(data, { animate = true } = {}) {
  if (!data) return null;
  const rows = el(
    'div',
    { class: 'stage-roster-rows' },
    data.rows.map((row, index) => el(
      'div',
      // Rows arrive one after another rather than all at once, exactly as the
      // chart's bars do; the stylesheet reads this as the animation delay.
      { class: 'stage-roster-row', style: `--row:${index}` },
      el('span', { class: 'stage-roster-name', style: row.color ? `color:${row.color}` : null }, row.name),
      row.model ? el('span', { class: 'stage-roster-is' }, ' is ') : null,
      row.model ? el('span', { class: 'stage-roster-model' }, row.model) : null,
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
 * Sizes the rows to the band and decides how many of them there is room for.
 *
 * The one layout read in this module, and it is idempotent — which matters,
 * because it runs at the tail of every render and the wait ticker renders once a
 * second while a day generates.
 *
 * Two passes, and they are not interchangeable. The **size** is chosen first
 * from the number of names there are, so a small cast is drawn large; the
 * **capacity** is then measured from the row the browser actually laid out,
 * because `size * ROSTER_LINE` is only what the row asked for and a tenth of a
 * pixel the wrong way costs a whole line. When the size is at its floor — the
 * only case where names have to be dropped — the first pass has no say anyway,
 * so the two cannot disagree.
 */
export function fitRoster(panel) {
  const band = rosterBand(panel);
  if (!band) return;
  const box = panel.querySelector('.stage-roster-rows');
  const names = box ? [...box.querySelectorAll('.stage-roster-row:not(.is-over)')] : [];
  const over = box?.querySelector('.stage-roster-row.is-over') ?? null;
  if (!names.length) return;

  panel.style.setProperty('--roster-size', `${rosterFontSize(names.length, band).toFixed(2)}px`);
  const rowPx = names[0].getBoundingClientRect().height || 1;
  const { shown } = rosterCapacity(names.length, band, rowPx);

  names.forEach((row, index) => { row.hidden = index >= shown; });
  if (over) {
    const missing = names.length - shown;
    over.hidden = missing <= 0;
    over.textContent = missing > 0 ? `and ${missing} more` : '';
  }
}
