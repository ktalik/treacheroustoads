// A title card for every phase (`PROJECT.md` section 5 point 1).
//
// > Make an animated title screen for each of the sections: Arrival by boats,
// > Molly's intro, Morning chats, etc. For each screen, show Molly at the bottom
// > of the screen, and prompt her to say something catchy and nonchalant about
// > the phase starting.
//
// **It is not an entry on the ceremony registry, and that is the design.** Every
// phase but the ending already opens with a header entry — the line that names
// the room as a structure (1.15) — so there is a beat to hang a card on; but the
// Toads Meeting's header is *already owned*, by `detail.robes: 'before'` and the
// hooded still frame it puts up (section 3 bug 4), and the registry's contract
// is that at most one animation owns a beat. A sixth registry entry claiming
// every header would fight that one, and first-wins is not a design.
//
// So this follows `chart.js` and `thoughts.js` instead: a derived lookup plus an
// HTML layer over the stage frame, drawn independently of whatever animation is
// running underneath. The Toads Meeting's header therefore shows its empty
// chamber **and** its title card, which is what you would want anyway.
//
// Four rules, the same four those two modules keep:
//
//   - **It is pure.** `titleFor` reads log entries and an entry id and answers
//     with plain data; `titlePanel` turns that into a node. Neither touches a
//     session, a player or a layout.
//   - **It is derived, never stored.** Nothing here reaches the episode, a
//     scene, a beat or a caption, so a day reloaded from disk draws the same
//     card and a rewind replays it.
//   - **It looks backwards only.** The card reads the header it is drawn on and
//     nothing after it, so a header handed to the player while the day is still
//     generating carries everything the card needs. That is why the engine makes
//     Molly's call *before* it appends the header rather than after.
//   - **It is HTML over the frame, not SVG inside it.** Anything drawn into the
//     isometric `<svg>` is scaled by the viewBox, so prose is tiny in a wide room
//     and enormous in a narrow one. Geometry in px, only the type in `rem`.
//
// **Molly's line rides `detail.title`, never `text`.** `formatForPrompt` reads
// `entry.text` alone, so a line kept in `detail` cannot reach a prompt or a
// personal log — the same property `detail.floor` (2.33) and `detail.touched`
// (2.36) rest on. `tests/sim.html` hunts a canary through two whole days rather
// than trusting that.

import { el } from '../dom.js';
import { isInvisible } from '../sim/logs.js';
import { frog, FROG_REACH, FROG_RISE, frogScale } from './iso.js';
import { boatName, boatNumberOf } from './locations.js';
import { HOST_COLOR } from './palette.js';

/**
 * Whether an entry is a phase's opening header.
 *
 * The header is the only entry in the day that carries `detail.location` beside
 * `detail.walls` and `detail.objects` — that triple *is* "this line names a room
 * as a structure", which is what a header is. Read as a shape rather than
 * matched against the header's own sentence: re-parsing a formatted string is a
 * lie waiting to happen (the rule `chart.js` was written under), and the text
 * carries a location name that may itself hold a comma.
 */
export function isPhaseHeader(entry) {
  const detail = entry?.detail;
  return entry?.kind === 'system'
    && typeof detail?.location === 'string'
    && Array.isArray(detail?.walls)
    && Array.isArray(detail?.objects);
}

/**
 * The title card on screen at the beat `entryId`, or null — which is the answer
 * for every beat in the day but nine.
 *
 * @param {Array} entries the day log so far, in order
 * @param {string} entryId the beat on screen
 * @param {{phaseOf: function, locationNameOf: function}} ctx
 *   `phaseOf(phaseId)` resolves the schedule's `{time, title}`;
 *   `locationNameOf(locationId)` the room's own name.
 * @returns {?{key, time, title, location, line}}
 */
export function titleFor(entries, entryId, ctx = {}) {
  const list = entries ?? [];
  const entry = list.find((one) => one.id === entryId);
  if (!entry || isInvisible(entry.roomId)) return null;
  if (!isPhaseHeader(entry)) return null;

  // **A card names a phase, so a phase the schedule cannot name gets none.**
  // The one day this touches is one generated before 3.7 merged breakfast into
  // the greeting: its `breakfast` header has a phase id the schedule no longer
  // has. Guessing a title from the neighbouring phases would put the wrong
  // words on screen in large type, which is worse than an unadorned beat.
  const phase = ctx.phaseOf?.(entry.phaseId) ?? null;
  if (!phase?.title) return null;

  // **Missing is the normal case, not an error.** Every day generated before
  // this iteration has a header and no `detail.title`, and the card is drawn for
  // those exactly as it is for a new one — the time, the phase and the room all
  // come from the schedule and the log. Only Molly's line is absent.
  const said = typeof entry.detail.title === 'string' ? entry.detail.title.trim() : '';

  return {
    // One card per header, so the beat key and the card key say the same thing.
    // It is here for the same reason `chart.key` is: whatever animates has to be
    // able to tell "a new card" from "the same card, rendered again".
    key: `title:${entry.id}`,
    time: entry.time ?? phase.time ?? '',
    title: phase.title,
    location: ctx.locationNameOf?.(entry.detail.location) ?? entry.detail.location,
    line: said || null,
  };
}

/**
 * The card that says which boat the camera has moved to (5.13), or null — which
 * is the answer for every beat in the day but one per boat.
 *
 * **The anchor is the first line of the boat's leg, and it is already in the
 * log.** 5.9 made the arrival a leg per boat — boat one introduces itself, talks
 * and closes, and only then does boat two begin — so the boundary is the first
 * time the camera is in that room, and "is this entry the first of its room in
 * its phase?" is a question about the entries *before* it. Backwards only, like
 * every other overlay here, so a card appears while the day is still
 * generating; derived, so a day already on disk shows it and a rewind replays
 * it; and no marker had to be written, so it reaches every arrival ever
 * generated.
 *
 * A day generated before 5.9 has its boats interleaved — the card still names
 * the right boat, and there is still exactly one per boat, but the camera then
 * cuts back and forth without one. That is what 5.9's record already says
 * cannot be recovered from the log.
 *
 * @param {Array} entries the day log so far, in order
 * @param {string} entryId the beat on screen
 * @param {{phaseOf: function, boatCount: ?number}} ctx
 *   `boatCount` is how many boats the arrival has — taken from the size of the
 *   cast, never counted out of the log, which while a day generates has not met
 *   the later boats yet.
 * @returns {?{key, kicker, name, number, count}}
 */
export function boatCardFor(entries, entryId, ctx = {}) {
  const list = entries ?? [];
  const index = list.findIndex((one) => one.id === entryId);
  if (index < 0) return null;

  const entry = list[index];
  // A boat's identity is its room id and nothing else, and `boatNumberOf`
  // refuses everything that is not one — including `boat-2-hull`, which is an
  // object rather than a room.
  const number = boatNumberOf(entry.roomId);
  if (!number || isInvisible(entry.roomId)) return null;

  const already = list
    .slice(0, index)
    .some((one) => one.roomId === entry.roomId && one.phaseId === entry.phaseId);
  if (already) return null;

  return {
    key: `boat:${entry.id}`,
    kicker: ctx.phaseOf?.(entry.phaseId)?.title ?? '',
    // One place spells a boat's name (`locations.js`), so the card and the label
    // beside the hull cannot come to call the same boat different things.
    name: boatName(number),
    number,
    count: ctx.boatCount ?? null,
  };
}

/**
 * The boat card, as a node.
 *
 * **It is `titlePanel`'s layer in a variant, not a second card.** Same
 * `.title-layer` / `.title-card` classes, same `is-settled` contract, same
 * absence of a ticker — only a modifier, so the two cannot drift into looking
 * like different things. What the modifier changes is where it hangs and how
 * loud it is: the phase card takes the whole frame with a veil over it, and this
 * one is smaller, quieter and in the **left band** — the strip the isometric
 * viewBox leaves empty in every boat shot, because a played arrival draws one
 * centred hull however many boats the day has.
 *
 * That is what lets it compose with the phase card rather than fight it: boat
 * one's first beat is the arrival's own header, so both are up at once, and they
 * are in different parts of the frame saying different things.
 */
export function boatPanel(data, { animate = true } = {}) {
  if (!data) return null;
  return el(
    'div',
    {
      class: `title-layer is-boat${animate ? '' : ' is-settled'}`,
      // Same reason as the phase card's: the log panel prints every line of the
      // day and the caption already names the room.
      'aria-hidden': 'true',
    },
    el(
      'div',
      { class: 'title-card is-boat' },
      data.kicker ? el('div', { class: 'title-kicker' }, data.kicker) : null,
      el('h2', { class: 'title-name' }, data.name),
      // Absent at one boat, where there is no transition to count through and
      // "1 of 1" is a line that says nothing.
      data.count > 1 ? el('div', { class: 'title-where' }, `${data.number} of ${data.count}`) : null,
    ),
  );
}

/**
 * Room for Molly's frog on the card, in px.
 *
 * Taken from the same budgets the stage uses (`FROG_REACH` either side of the
 * anchor, `FROG_RISE` above it) times the scale she is actually drawn at, so she
 * cannot grow out of her own frame — the arithmetic `thoughts.js` already does
 * for a player's frog, with `host: true` because she is drawn at 1.62 against
 * their 1.45.
 */
const HOST_PAD = 6;
const HOST_SCALE = frogScale({ host: true });
export const TITLE_HOST_W = Math.round(2 * (FROG_REACH * HOST_SCALE + HOST_PAD));
export const TITLE_HOST_H = Math.round(FROG_RISE * HOST_SCALE + 2 * HOST_PAD);

/**
 * One title card, as a node.
 *
 * @param {?object} data from `titleFor`
 * @param {object} [options]
 * @param {boolean} [options.animate] false on a render that did not move the
 *   playhead. The stage is rebuilt on every render and the wait ticker renders
 *   once a second while a day generates, so an unguarded CSS entrance replays
 *   every second and reads as a loop — five animations in this codebase have
 *   been caught by it (2.21, 2.33, 2.36, 2.41 and the field's labels, 4.6).
 *   `is-settled` turns the animation off and still draws the finished card.
 *
 *   **There is no ticker here and there must not be one.** A card that fades in
 *   and holds is a CSS entrance, and the only state it needs is "is this
 *   arriving?" — which `freshBeat` already answers.
 * @returns {?HTMLElement}
 */
export function titlePanel(data, { animate = true } = {}) {
  if (!data) return null;

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'title-host-svg');
  svg.setAttribute(
    'viewBox',
    `${-TITLE_HOST_W / 2} ${-(TITLE_HOST_H - HOST_PAD)} ${TITLE_HOST_W} ${TITLE_HOST_H}`,
  );
  // `host: true` takes no seat and no build: the frog it draws is
  // `HOST_APPEARANCE` in `HOST_COLOR`, which is what makes her the one figure
  // this card can ever show (2.34, and the guarantee `robe({host})` rests on).
  svg.append(frog(0, 0, { host: true, color: HOST_COLOR }));

  return el(
    'div',
    {
      class: `title-layer${animate ? '' : ' is-settled'}`,
      // Decoration over a log the panel beside it prints in full, and over a
      // caption that already names the room and the hour; a screen reader
      // following the day would hear all of it twice.
      'aria-hidden': 'true',
    },
    el(
      'div',
      { class: 'title-card' },
      el('div', { class: 'title-kicker' }, data.time),
      el('h2', { class: 'title-name' }, data.title),
      el('div', { class: 'title-where' }, data.location),
    ),
    el(
      'div',
      { class: 'title-host' },
      el('div', { class: 'title-host-art' }, svg),
      // Absent, not empty: a day generated before this has no line, and an empty
      // speech box beside her reads as a fault rather than as a card that simply
      // says less.
      data.line ? el('p', { class: 'title-line' }, data.line) : null,
    ),
  );
}
