// Thinking out loud (PROJECT.md 2.41, 2.42, 2.49, and 5.10 which cut it back).
//
// Two points, one object: a card over the stage holding one frog and one line
// of what that frog was thinking, read out word by word like a speech bubble.
// They differ only in *when* the card appears and *where* the words come from:
//
//   - **2.42, narrowed by 5.10** — the first round of a floor loop that gave
//     somebody the floor to *speak*. After that one player's line, one card:
//     why they wanted it.
//   - **2.49** — the end of that floor loop. The players with the highest and
//     the lowest total urgency across it were asked "how do you feel, what do
//     you think?", and those two answers are cards.
//
// **Three cards a loop, and that is the whole of 5.10.** There used to be a
// third source — 2.41's "a round where nobody wanted the floor shows half the
// room" — and Konrad watched a ten-player competition put **six** boxes on the
// screen. Point 5.10 lists what survives and the quiet half-room is not on it,
// so it is gone; and "the player who win that test" is singular, where
// `chooseFloor` makes every non-speaker a winner too, so the opening card is
// now the one who took the floor and used it. Both are reductions of what is
// *shown*: nothing about how a day is generated changed, so a day already on
// disk plays three cards a loop on the next reload without being regenerated.
// That is the opposite of a marker written at generation time.
//
// The first costs nothing: `because` has been recorded for every player of
// every round since 2.5. Only the second spends a call, and the engine makes it.
//
// The module follows `chart.js` and `choosing.js` exactly, for the same reasons:
//
//   - **It is pure.** `thoughtsFor` reads log entries and an entry id and
//     answers with plain data; `thoughtCard` turns one of those into a node.
//     Neither touches a session, a player or a layout.
//   - **It is derived, never stored.** Nothing here is written into the episode,
//     into a scene, into a caption or into anybody's log, so a day reloaded from
//     disk plays exactly the same cards, and a rewind replays them.
//   - **The viewer may see it; a player may not.** Every word on a card comes
//     out of an invisible room — `the-floor` for the first two, `the-thoughts`
//     for the third — whose entries have an empty audience by construction
//     (`logs.js`). `formatForPrompt` reads `entry.text` of entries a player was
//     *present for*, so neither room can reach a prompt or a personal log. This
//     module only reads them. `tests/sim.html` proves it on two generated days.
//
// **It looks backwards only.** A card hangs on a beat that the log already
// records the reason for: the round is written before the line it produced, and
// the reflections are written before the line that closes the floor loop. While
// a day is being generated the player is shown each line as it arrives, so a
// card that had to look *ahead* would silently not appear.

import { el } from '../dom.js';
import { isInvisible, THOUGHTS_ROOM } from '../sim/logs.js';
import { FROG, TOAD } from '../sim/rules.js';
import { frog, FROG_REACH, FROG_RISE, frogScale, speechWords,
  emotionFace, emotionLabelWidth, EMOTION_BADGE_R } from './iso.js';
import { MAX_BUILD } from './appearance.js';
import { TEAM_COLORS, TEAM_INK, withAlpha } from './palette.js';

// A card's title line is the wording the points ask for, verbatim — and since
// section 10 point 2 it is **a list of runs rather than a sentence**:
//
// > "In 'Asked the player with the lowest/highest intent...' make the word
// > 'lowest intent' and 'highest intent' bold and white."
//
// Two words inside a string cannot be emphasised, and the two ways of reaching
// them from one are both wrong in the way 6.2a's `estimateNote` is written down
// to avoid. Building markup into the string puts HTML somewhere a `textContent`
// reads it; matching the band back out of the finished sentence is a regex over
// your own prose, which breaks on the next rewording. So the parts are what the
// title *is*, `titleText` is the one place they are joined, and the view maps
// them.
//
// A run is `{ text, strong? }`. A list generalises where named slots would not —
// a later title wanting two emphasised runs needs no new shape — and the
// renderer is one `map` with no branch about which sort of title it has.

/** The 2.42 title: no emphasised run, because nothing in it is a band. */
export function innerTitle(name, model) {
  return [{ text: `Showing the internal thoughts of ${name}${model ? ` (${model})` : ''}.` }];
}

/** The 2.49 title, with the band itself as the emphasised run. */
export function askedTitle(band) {
  return [
    { text: 'Asked the player with the ' },
    { text: `${band} intent`, strong: true },
    { text: ' what they are thinking.' },
  ];
}

/**
 * A title as runs, whatever it arrives as — the one normaliser, so the joiner
 * below and the renderer cannot come to disagree about what a title is.
 */
export function titleRuns(title) {
  if (Array.isArray(title)) return title;
  return title ? [{ text: String(title) }] : [];
}

/**
 * The same line as one string.
 *
 * For anything that wants the sentence rather than the drawing — a check on the
 * wording, a caption, a log — so that no second copy of the words exists and
 * nothing has to re-parse the rendered node to get them back.
 */
export function titleText(title) {
  return titleRuns(title).map((run) => run.text).join('');
}

/**
 * Which team a player was on **at the point `entryId` in the log** — `TOAD`,
 * `FROG`, or null when the roles had not been dealt yet (5.12).
 *
 * The wrong answer here is the one that looks right: `season.players[n].role` is
 * *current* state, so a card from day 1's morning — rewatched today, long after
 * the choosing — would carry a team the player did not have at the moment the
 * card is about. Roles are dealt on the evening of day 1, and the player has to
 * show what was true at that beat.
 *
 * So the **moment** always comes from the log, and where the log knows the
 * **answer** it supplies that too:
 *
 *   - `mollys-mind` carries `detail.toads` — the whole cast list, written the
 *     instant Molly's pick is settled — and one `detail.touched` per shoulder
 *     after it. Either is read; the first has been written since milestone 1,
 *     so every day 1 on disk has one.
 *   - Those lines sit **inside** 2.36's eyes-shut window, so a role read from
 *     them is withheld until `detail.eyes: 'open'`. That is what the point's
 *     "only when already after the Round Table" asks for: not that today's
 *     Round Table is over, but that the choosing has happened at all. During
 *     the ceremony itself the hands are still coming down and the room does not
 *     know, so no badge.
 *   - A day with **no choosing in it at all** is either a day 1 that has not
 *     reached the evening — and then the answer is null, which is the whole
 *     point — or a day from later in the season, where the choosing is simply
 *     not in this file. Only the caller can tell those apart, so it passes
 *     `roleBefore` and only when the roles predate this day. On day 1 it is
 *     never passed, so the log alone decides and the bug above cannot happen;
 *     from day 2 it is, and it is exact rather than merely current, because
 *     nothing after the choosing ever changes a role (`newToads` deals none
 *     after day 1, and a removal does not change what somebody was).
 *
 * Nothing here writes: it is a lookup over entries the module already reads, in
 * rooms whose audience is empty by construction, and the answer reaches one
 * `aria-hidden` badge on a card. `tests/sim.html` asserts across two generated
 * days that every entry this function can read a role from is invisible.
 *
 * @param {Array} entries the day log so far, in order, invisible rooms included
 * @param {string} entryId the beat the card hangs on
 * @param {string} playerId
 * @param {{roleBefore: ?function}} [options] the role this player already had
 *   when the day began, for a day whose log does not contain the choosing
 * @returns {?string} `TOAD`, `FROG`, or null
 */
export function roleAt(entries, entryId, playerId, { roleBefore = null } = {}) {
  const list = entries ?? [];
  const index = list.findIndex((entry) => entry.id === entryId);
  if (index < 0) return null;

  let toads = null;
  let shut = false;
  for (let at = 0; at <= index; at += 1) {
    const detail = list[at].detail;
    if (!detail) continue;
    // The window is read exactly as `choosingFor` reads it, and a fresh window
    // discards whatever the last one dealt — a ceremony emits no checkpoint, so
    // a replayed Round Table writes its touches again.
    if (detail.eyes === 'closed') { shut = true; toads = null; }
    else if (detail.eyes === 'open') shut = false;
    if (Array.isArray(detail.toads)) toads = new Set(detail.toads);
    else if (detail.touched) (toads ??= new Set()).add(detail.touched);
  }

  if (toads) return shut ? null : (toads.has(playerId) ? TOAD : FROG);
  const before = typeof roleBefore === 'function' ? roleBefore(playerId) : null;
  return before === TOAD || before === FROG ? before : null;
}

/** The word the badge prints: a team, not one player's role. */
export function teamLabel(role) {
  if (role === TOAD) return 'Toads';
  if (role === FROG) return 'Frogs';
  return null;
}

/**
 * The cards to play after the beat `entryId`, in order. `[]` for almost every
 * beat in the day.
 *
 * @param {Array} entries the day log so far, in order, invisible rooms included
 * @param {string} entryId the beat on screen
 * @param {{nameOf: function, modelOf: function, colorOf: function, seatOf: function,
 *   roleBefore: ?function}} ctx
 * @returns {Array<{key, playerId, name, model, seat, color, role, title, text, emotion}>}
 */
export function thoughtsFor(entries, entryId, ctx = {}) {
  const list = entries ?? [];
  const index = list.findIndex((entry) => entry.id === entryId);
  if (index < 0) return [];
  // A line from an invisible room is never on camera, so nothing hangs off it.
  if (isInvisible(list[index].roomId)) return [];
  return [
    ...openingCards(list, index, ctx),
    ...askedCards(list, index, ctx),
  ]
    // The team badge (5.12), stamped in one place rather than in each of the
    // builders: it is a fact about the beat and the player, and neither of
    // them differs about either.
    .map((card) => ({
      ...card,
      role: roleAt(list, entryId, card.playerId, { roleBefore: ctx.roleBefore }),
    }));
}

function cardFor({ key, playerId, title, text, emotion = null }, ctx) {
  const clean = typeof text === 'string' ? text.trim() : '';
  if (!clean) return null;
  return {
    key,
    playerId,
    name: ctx.nameOf?.(playerId) ?? playerId,
    model: ctx.modelOf?.(playerId) ?? null,
    seat: ctx.seatOf?.(playerId) ?? null,
    color: ctx.colorOf?.(playerId) ?? '#9fb5ac',
    title,
    text: clean,
    emotion,
  };
}

/**
 * The bare name inside one karaoke token (section 12 point 1).
 *
 * A thought has no addressee. 8.2's chip framed `→ Corvin:`, which is a
 * *structured field* — `entry.toId` — so the run of text was known before it
 * was drawn. A reflection or a `because` is free prose, so "the player name is
 * outlined" here can only mean **finding cast names inside a sentence**, and
 * that is a mechanism this codebase did not have.
 *
 * The tokens are already there: the card splits its text with `speechWords` for
 * the karaoke, so every candidate is one whitespace-delimited token and there
 * is no second split to drift from the first. What this does is undress one:
 *
 * - **The edges come off.** A name in prose wears quotes, brackets, commas and
 *   full stops — `"Corvin,` is Corvin. Stripped by category rather than from a
 *   list of characters, because the models write curly quotes and ellipses.
 * - **A possessive comes off too**, and it is the one suffix worth handling:
 *   `Corvin's` is overwhelmingly the commonest way one player names another,
 *   and leaving it out would mean the marking appeared and vanished depending
 *   on the grammar of the sentence. Both apostrophes, because the models use
 *   both. Trailing punctuation is taken off *first*, so `Corvin's."` works.
 * - **Nothing else comes off.** A plural, a hyphenation or an inflection is not
 *   a name wearing a suffix, it is a different word.
 */
const TOKEN_LEAD = /^[^\p{L}\p{N}]+/u;
const TOKEN_TAIL = /[^\p{L}\p{N}]+$/u;
export function splitToken(token) {
  const whole = String(token ?? '');
  const lead = TOKEN_LEAD.exec(whole)?.[0] ?? '';
  const rest = whole.slice(lead.length);
  const tail = TOKEN_TAIL.exec(rest)?.[0] ?? '';
  const core = tail ? rest.slice(0, -tail.length) : rest;
  const owned = /^(.+?)(['’]s)$/.exec(core);
  return owned
    ? { before: lead, name: owned[1], after: owned[2] + tail }
    : { before: lead, name: core, after: tail };
}

/** Just the name out of one token — `splitToken`'s middle third. */
export function nameFromToken(token) {
  return splitToken(token).name;
}

/**
 * Which of a card's words are somebody's name, as a Map from word index to the
 * player (section 12 point 1).
 *
 * Takes the **split** rather than the text, so `speechWords` stays the one
 * place the player, the karaoke and this agree about where the words are.
 *
 * Three rules, and each of them is a hazard that would otherwise bite:
 *
 * - **Whole tokens only, never a substring.** Players choose their own names,
 *   so one can be inside another — `Reed` is inside `Reedling` — and a
 *   substring search would outline half a word. Matching the undressed token
 *   makes the longest-match question disappear rather than answering it.
 * - **Case-sensitively, against the name as chosen.** Nothing stops a model
 *   picking a word that is also ordinary English, and "a sage remark" must not
 *   light up because somebody is called Sage. The names this game produces are
 *   capitalised proper nouns and ordinary use is not, so the case is the whole
 *   of the guard. What it cannot catch is a *sentence-initial* common noun that
 *   happens to be somebody's name; see "Left out".
 * - **A multi-token name never matches**, which is exactly the un-named player:
 *   `nameOf` answers `Player 3` until somebody introduces themselves, and that
 *   is two tokens. Right answer, and the alternative — matching across spans —
 *   would put the marking's box across a line break, which is the one thing
 *   this must not do.
 *
 * The card's **own** owner is included deliberately. The marking says "this
 * token is a player", and a rule that held for five names in a sentence and not
 * for the sixth would be a rule the viewer has to learn; it also ties the
 * sentence to the frog already standing beside it in the same colour.
 *
 * Each entry carries the token in **three parts**, because the marking goes
 * round the *name* and not round the punctuation it arrived wearing:
 * `Fennel's` is a chip on `Fennel` with the `'s` outside it, and `"Reed,` is a
 * chip on `Reed`. The karaoke's own span is still one per token — the chip is
 * nested inside it — so `state.word`, `is-now` and `followWord` all keep
 * counting exactly what they counted before.
 *
 * @param {{text: string}[]} words from `speechWords`
 * @param {{id?: string, name: ?string, color: string}[]} cast
 * @returns {Map<number, {before: string, name: string, after: string, color: string}>}
 */
export function mentionsOf(words, cast) {
  const out = new Map();
  const named = (cast ?? []).filter((one) => typeof one?.name === 'string' && one.name.trim()
    // One token, so a `Player 3` placeholder can never match.
    && !/\s/.test(one.name.trim()));
  if (!named.length) return out;
  const byName = new Map(named.map((one) => [one.name.trim(), one]));
  (words ?? []).forEach((word, index) => {
    const parts = splitToken(word.text);
    const who = byName.get(parts.name);
    if (who) out.set(index, { ...parts, color: who.color });
  });
  return out;
}

/**
 * How strong the wash behind a mentioned name is.
 *
 * 8.2 measured `.16` for the same marking in a speech bubble, over the bubble's
 * own dark fill. A card's ground is lighter, so the wash has to be a little
 * stronger to read at all — and the ceiling is set from the other side: at `.3`
 * the seat colours at the pale end of the palette start to fight the white of
 * the lit word (2.17), which is the one signal on this card that must not be
 * weakened.
 */
export const MENTION_WASH = 0.2;

/**
 * Where this beat's **floor loop** began, as an index into the log.
 *
 * The unit both cards are counted in is the loop, not the phase, and since 5.9
 * those are different things: the arrival is five legs of one boat each, run one
 * after another, and `closeFloor` writes a `detail.floorEnd` line at the end of
 * every one of them. So the boundary is already on the log — the previous
 * closing line of this phase — and nothing new has to be recorded for it.
 *
 * Without this, boat two's closing line replayed boat one's reflections as well
 * as its own: **four** cards on one beat, which is what the measurement for 5.10
 * found and what the point's "one after another" cannot mean.
 */
function legStart(list, index, phaseId) {
  for (let at = index - 1; at >= 0; at -= 1) {
    const entry = list[at];
    if (entry.phaseId !== phaseId) continue;
    if (entry.detail?.floorEnd) return at + 1;
  }
  return 0;
}

/** Every round of this beat's own floor loop, oldest first. */
function roundsInLeg(list, index, phaseId) {
  const out = [];
  for (let at = legStart(list, index, phaseId); at < index; at += 1) {
    const entry = list[at];
    if (entry.roomId !== 'the-floor' || entry.phaseId !== phaseId) continue;
    if (Array.isArray(entry.detail?.floor) && entry.detail.floor.length) out.push(entry);
  }
  return out;
}

/**
 * Who the round gave the floor to (2.42, narrowed by 5.10), or null.
 *
 * **`won` is not the answer, and that is why there were four cards.**
 * `chooseFloor` pushes *every* non-speaker into the winners — handling a rope,
 * moving, pulling a face; nobody has to wait their turn for those — so in a
 * ten-player competition round four players "won" it and each got a card on
 * their own next beat, one of them an `idle` frog explaining why they wanted a
 * floor they never used. Point 5.10 says "the player who **win** that test",
 * singular, and "after showing their **speak**": that is `won && canTalk`.
 *
 * There is at most one of those per room unless the urgencies were *exactly*
 * equal, which puts the tied speakers in the room together in an order the
 * round already fixed. The one who took the floor is the one who was not
 * interrupting — a stronger tie-break than urgency, which by definition cannot
 * separate them.
 */
function tookTheFloor(round) {
  const spoke = round.detail.floor.filter((row) => row.won && row.canTalk);
  if (!spoke.length) return null;
  return spoke.reduce((best, row) => {
    if (row.urgency !== best.urgency) return row.urgency > best.urgency ? row : best;
    if (row.interjecting !== best.interjecting) return row.interjecting ? best : row;
    return best;
  });
}

/**
 * 2.42 — the opening of a floor loop, as 5.10 leaves it: **one** card.
 *
 * The first round of the loop that gave anybody the floor to speak decided who
 * spoke first; this beat is that line if it is that one player's, *and* nothing
 * of theirs has been on camera since the round was recorded. The second half is
 * what keeps the card on the opening line rather than on every later line of a
 * frog who happens to have opened the phase too.
 *
 * The winner is picked across the whole round rather than per room, so a leg
 * that holds two rooms — the morning chats span the hall and the quiet corner —
 * still opens on exactly one card, in whichever of them the loudest voice was.
 */
function openingCards(list, index, ctx) {
  const target = list[index];
  if (!target.actorId) return [];

  let first = null;
  let winner = null;
  for (const round of roundsInLeg(list, index, target.phaseId)) {
    winner = tookTheFloor(round);
    if (winner) { first = round; break; }
  }
  if (!winner || winner.playerId !== target.actorId || winner.roomId !== target.roomId) return [];

  // Their first appearance since the round, or nothing.
  for (let at = list.indexOf(first) + 1; at < index; at += 1) {
    const between = list[at];
    if (!isInvisible(between.roomId) && between.actorId === target.actorId) return [];
  }

  const card = cardFor({
    key: `opening:${first.id}:${target.id}`,
    playerId: target.actorId,
    title: innerTitle(ctx.nameOf?.(target.actorId) ?? target.actorId, ctx.modelOf?.(target.actorId)),
    text: winner.because,
  }, ctx);
  return card ? [card] : [];
}

/**
 * The kinds of private thought that become a card.
 *
 * `the-thoughts` says *who may read this* — nobody — and everything written
 * there answers that the same way. What differs is presentation, and that is a
 * marker rather than a room: 2.50's "how do you feel, with Molly passing?" goes
 * into the same room and is explicitly **not** a card, only a face drawn over a
 * frog's head. So this list is positive — the kinds a card is made from — and
 * anything else in the room is left alone. A day written before the marker
 * existed has no `kind` at all and is a reflection, which is all there was.
 */
const CARD_KINDS = new Set(['reflection']);

/**
 * 2.49 — the two players who were asked.
 *
 * The engine writes both answers into `the-thoughts` immediately before the
 * closing line, so this reads backwards and finds them in the order they were
 * asked. Back only as far as this **leg** started, though: a reflection carries
 * no room of its own — the room it would name is `the-thoughts` — so the
 * previous closing line is the only thing that says which loop it belongs to.
 */
function askedCards(list, index, ctx) {
  const target = list[index];
  if (!target.detail?.floorEnd) return [];

  const out = [];
  for (let at = legStart(list, index, target.phaseId); at < index; at += 1) {
    const entry = list[at];
    if (entry.roomId !== THOUGHTS_ROOM || entry.phaseId !== target.phaseId) continue;
    const thought = entry.detail?.thought;
    if (!CARD_KINDS.has(thought?.kind ?? 'reflection')) continue;
    if (!thought?.playerId || !thought.band) continue;
    const card = cardFor({
      key: `asked:${entry.id}`,
      playerId: thought.playerId,
      title: askedTitle(thought.band),
      text: entry.text,
      emotion: entry.emotion ?? null,
    }, ctx);
    if (card) out.push(card);
  }
  return out;
}

// ------------------------------------------------------------------ the card

/**
 * Room for the frog inside the card, in px.
 *
 * `frog()` draws in its own local units about the anchor — `FROG_REACH` either
 * side and `FROG_RISE` above — so the viewBox is those budgets times the scale
 * a seat is actually drawn at, plus a little air. Taking it from the same
 * constants the stage uses means the biggest build in the catalogue cannot grow
 * out of its own frame.
 */
const CARD_FROG_PAD = 6;
const CARD_FROG_SCALE = frogScale({ build: MAX_BUILD });
export const CARD_FROG_W = Math.round(2 * (FROG_REACH * CARD_FROG_SCALE + CARD_FROG_PAD));
export const CARD_FROG_H = Math.round(FROG_RISE * CARD_FROG_SCALE + 2 * CARD_FROG_PAD);

/**
 * Where the thought's scroll box has to sit for the lit word to be inside it
 * (`PROJECT.md` 3.2), in px from the top of the text.
 *
 * This is 2.8's rule for the speech bubble, applied to the second renderer that
 * reads a line out word by word. The bubble is SVG and lays its own text out by
 * measuring characters; the card is HTML with real line boxes, so the same
 * behaviour comes out of `scrollTop` snapped to a multiple of the line height
 * instead. The three parts of the rule are the bubble's, verbatim:
 *
 *   - **The window is fixed and the text scrolls**, so the card never changes
 *     size while it is being read.
 *   - **By whole lines, and only when the lit word has left the window.** A
 *     paragraph creeping up a pixel at a time is much harder to read than one
 *     that jumps a line when it has to.
 *   - **The lit line is held at the *bottom* of the window**, exactly as the
 *     bubble holds its current line, so the line before it stays readable.
 *
 * And two rules of its own:
 *
 *   - **A thought that fits never moves.** Most of them are two lines long, and
 *     a jump on a card that had nothing to hide would be worse than the bug.
 *     `scrollHeight <= clientHeight` is the whole test, and it returns 0.
 *   - **Pure, and a function of the lit word alone.** Not of where the box
 *     happens to be scrolled to: the card is a fresh node on every render — the
 *     stage is rebuilt on every beat and the wait ticker renders once a second
 *     while generating — so a remembered offset is lost every frame anyway.
 *     Derived, it comes back right every time, which is the same reason
 *     `state.word` lives in the view and the bubble redraws itself at whatever
 *     word the highlight had reached.
 */
const SCROLL_EPSILON = 1;
export function lineScroll({
  wordTop = 0, wordHeight = 0, clientHeight = 0, scrollHeight = 0, lineHeight = 0,
} = {}) {
  const view = Math.max(0, Number(clientHeight) || 0);
  const room = Math.max(0, (Number(scrollHeight) || 0) - view);
  const step = Math.max(0, Number(lineHeight) || 0);
  // Nothing to scroll, nothing measured, or no line to snap to: stay at the top
  // rather than guessing.
  if (!view || !room || !step) return 0;
  const bottom = (Number(wordTop) || 0) + Math.max(0, Number(wordHeight) || 0);
  // Still inside the first window. The epsilon is sub-pixel noise, not slack:
  // a word one hundredth of a pixel past the fold is not worth a line jump.
  if (bottom <= view + SCROLL_EPSILON) return 0;
  const want = Math.ceil((bottom - view - SCROLL_EPSILON) / step) * step;
  // The clamp is the one place the answer is not a multiple of the line height,
  // and it has to be: the last line cannot be brought any further up.
  return Math.min(room, want);
}

/** The line height of a laid-out box, in px. */
function lineHeightOf(line) {
  const style = getComputedStyle(line);
  const px = parseFloat(style.lineHeight);
  if (px > 0) return px;
  // `line-height: normal` has no px value of its own. The stylesheet sets 1.5,
  // so this only ever runs if that rule is missing — a page with no app
  // stylesheet, which is `tests/index.html`.
  const size = parseFloat(style.fontSize);
  return size > 0 ? size * 1.5 : 0;
}

/**
 * Put the box where `lineScroll` says, measuring the one word that is lit.
 *
 * **`offsetTop`, never `getBoundingClientRect`**, and that is not a preference.
 * A rect is in *screen* pixels and `scrollTop`, `clientHeight` and
 * `scrollHeight` are in *layout* pixels, so the moment anything above the box
 * carries a transform the two stop meaning the same thing — and `.thought-card`
 * carries one for the first 320ms of every card it draws (`thought-in` scales
 * from .94). Measured with rects the card scrolled a line late for the whole
 * entrance and then corrected itself, which reads as a stutter. `offsetTop` is
 * a layout offset, is not affected by the scroll, and is not affected by an
 * ancestor's transform.
 *
 * It *is* affected by which element the offsets are measured from, which is why
 * `.thought-text` is `position: relative` in the stylesheet: unpositioned, a
 * word's `offsetParent` is `.thought-card` and its `offsetTop` is measured from
 * the wrong box entirely.
 *
 * **Deliberately not a smooth scroll**, for the reason written beside the log
 * panel's: an animated one would still be moving when the next word lands, five
 * times a second.
 */
export function followWord(line) {
  if (!line) return;
  const lit = line.querySelector('.thought-word.is-now');
  const view = line.clientHeight;
  // No word lit (a paused card lights the whole thought), or no layout to
  // measure — every render builds the card *before* it is mounted, and an
  // unmounted box has no height. `node.follow()` is what asks again after the
  // mount; see `followThought()` in `day.js`.
  if (!lit || !view) return;
  line.scrollTop = lineScroll({
    wordTop: lit.offsetTop,
    wordHeight: lit.offsetHeight,
    clientHeight: view,
    scrollHeight: line.scrollHeight,
    lineHeight: lineHeightOf(line),
  });
}

/** The emotion badge under a card, drawn by the stage's own `emotionFace`. */
function faceRow(card) {
  const face = emotionFace(card.emotion, { color: card.color, r: EMOTION_BADGE_R });
  if (!face) return null;
  const r = EMOTION_BADGE_R;
  const width = emotionLabelWidth(card.emotion) + 2 * r + 8;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'thought-face-svg');
  // The face is drawn about its own origin with the name reaching to its left
  // (2.18), so the box is offset rather than centred.
  svg.setAttribute('viewBox', `${-(width - r - 4)} ${-r - 4} ${width} ${2 * r + 8}`);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(2 * r + 8));
  svg.append(face);
  return el('div', { class: 'thought-face' }, svg);
}

/**
 * One card, as a node with an `update(word)` method.
 *
 * **HTML over the stage, not SVG inside it** — the same decision `chart.js`
 * made and for the same reason: anything drawn into the isometric SVG is scaled
 * by the viewBox, so a card of prose would be tiny in a wide room and enormous
 * in a small one. Only the frog is SVG, in a viewBox of its own, which is what
 * keeps it the same size in every room.
 *
 * The karaoke is the bubble's, word for word: `speechWords` is the one place
 * the player and the box agree on how a line splits, and `update` redraws only
 * the words — the same discipline as `speechBubble.update`, because going
 * through `render()` instead would rebuild the whole stage five times a second.
 *
 * @param {object} card from `thoughtsFor`
 * @param {object} [options]
 * @param {?number} [options.word] which word is lit, or null for all of them
 * @param {boolean} [options.animate] false on a render that did not move the
 *   playhead — otherwise the entry animation replays once a second while
 *   generating (2.21, and the chart's `is-settled` after it).
 * @param {{name: ?string, color: string}[]} [options.cast] everybody a mentioned
 *   name could belong to (section 12 point 1). An **option rather than a field
 *   on the card**, because it is not a fact about the card: a card carries the
 *   seat, the seat's colour and — since 5.12, and only with the argument made
 *   in writing — the team, and `tests/index.html` pins that list precisely so a
 *   fourth thing cannot drift onto it. The cast is a rendering input, in the
 *   same register as `animate`. Omit it and the words are drawn exactly as they
 *   always were.
 */
export function thoughtCard(card, { word = null, animate = true, cast = [] } = {}) {
  if (!card) return null;
  const words = speechWords(card.text);

  // Who is named in this thought (section 12 point 1). Computed once, outside
  // `paint`: it is a function of the text and the cast and neither of those
  // changes while the words light up, and `paint` runs five times a second.
  const mentions = mentionsOf(words, cast);

  const line = el('p', { class: 'thought-text' });
  function paint(at) {
    const spoken = at === null ? words.length - 1 : Math.max(0, Math.min(at, words.length - 1));
    while (line.firstChild) line.removeChild(line.firstChild);
    words.forEach((one, at2) => {
      if (at2) line.append(document.createTextNode(' '));
      const mention = mentions.get(at2);
      line.append(el(
        'span',
        {
          class: 'thought-word'
            + (at === null || at2 < spoken ? ' is-said' : '')
            + (at !== null && at2 === spoken ? ' is-now' : ''),
        },
        // The chip is **inside** the karaoke's span, round the name alone
        // (section 12 point 1). Nested rather than beside it so that there is
        // still exactly one `.thought-word` per token — the karaoke counts
        // those, `is-now` colours one of them and `followWord` measures one of
        // them, and a token that became two spans would break all three.
        mention
          ? [
            mention.before,
            el(
              'span',
              {
                class: 'thought-mention',
                // The *mentioned* player's seat colour, not the thinker's —
                // 8.2's rule, and the reason `--seat` on the card could not be
                // reused. Two vars rather than one because HTML has no
                // `fill-opacity` to separate the outline from the wash the way
                // an SVG chip does.
                style: `--mention:${mention.color};--mention-wash:${withAlpha(mention.color, MENTION_WASH)}`,
              },
              mention.name,
            ),
            mention.after,
          ]
          : one.text,
      ));
    });
    // …and then follow the word down the box (3.2). Recomputed after every
    // rebuild rather than nudged, so the whole scroll position is a function of
    // which word is lit and nothing else has to survive the rebuild. A no-op
    // while the card is still off-document, which is where the first call lands.
    followWord(line);
  }
  paint(word);

  const box = el(
    'div',
    { class: 'thought-card', style: `--seat:${card.color}` },
    // One run at a time, the band in its own `<span>` (section 10 point 2).
    // A plain run is a bare text node rather than a wrapper, so the 2.42 card,
    // which has no emphasised run at all, draws exactly the markup it always
    // did.
    el(
      'div',
      { class: 'thought-title' },
      titleRuns(card.title).map((run) => (run.strong
        ? el('span', { class: 'thought-title-strong' }, run.text)
        : run.text)),
    ),
    el(
      'div',
      { class: 'thought-body' },
      el(
        'div',
        { class: 'thought-frog' },
        // Which team they are on, above their head (5.12) — and only once the
        // choosing has actually happened, which is what `roleAt` answers off
        // the log rather than off `season.players`.
        //
        // **A separate object beside the frog, never a change to the frog**,
        // which is 1.4's rule and the reason this is a `<div>` and not an
        // argument to `frog()`: a look is a pure function of the seat, decided
        // when the season was created and therefore before any role existed.
        // The same shape as 2.18's emotion badge, one card down.
        //
        // The words are load-bearing. Red and green alone say nothing to a
        // viewer who cannot tell them apart, so the colour is the second signal
        // and "Frogs"/"Toads" is the first.
        card.role
          ? el(
            'div',
            {
              class: 'thought-team',
              style: `--team:${TEAM_COLORS[card.role] ?? TEAM_COLORS[FROG]};--team-ink:${TEAM_INK}`,
            },
            teamLabel(card.role),
          )
          : null,
        // The frog and its two dots in a box of their own, so the dots are
        // pinned to the *drawing* rather than to the column. Once 4.9 put a
        // name row under the frog the column grew both taller and — a long
        // model id is wider than 148px of frog — wider, and dots positioned
        // against it drifted up and to the right, off the head they belong
        // beside. Seen in a screenshot, which is the only way it shows.
        el(
          'div',
          { class: 'thought-frog-art' },
          (() => {
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('class', 'thought-frog-svg');
            svg.setAttribute(
              'viewBox',
              `${-CARD_FROG_W / 2} ${-(CARD_FROG_H - CARD_FROG_PAD)} ${CARD_FROG_W} ${CARD_FROG_H}`,
            );
            // Their real seat, which is the whole point: this is their own head.
            // A seat is not a role — 1.4's rule is that a *look* must never say
            // which team somebody is on, and a look is a pure function of the
            // seat, decided before the roles exist (2.34).
            svg.append(frog(0, 0, { color: card.color, seat: card.seat }));
            return svg;
          })(),
          // The trail of a thought bubble, so the card reads as somebody
          // thinking rather than as somebody talking. The point is explicit
          // that it is "not a bubble coming from the player".
          el('span', { class: 'thought-dot is-big' }),
          el('span', { class: 'thought-dot is-small' }),
        ),
        // Whose head this is, under the frog (4.9). The title line at the top
        // of the card already says it in a sentence, but the frog is where a
        // viewer's eye is, and a name in the seat's own colour is read at a
        // glance where prose in the muted caption grey is not.
        //
        // The same two parts as the speech bubble's tab (2.32, 4.4), so the two
        // boxes that hold text agree with each other: the name in the seat
        // colour, the *short* model name in bold capitals. `card.model` is
        // already shortened — `modelOf` in `day.js` runs it through
        // `shortModelName` — so this must not shorten it again.
        card.name
          ? el(
            'div',
            { class: 'thought-who' },
            el('span', { class: 'thought-who-name' }, card.name),
            card.model ? el('span', { class: 'thought-who-model' }, card.model) : null,
          )
          : null,
      ),
      line,
    ),
    // The face they would be wearing if anybody were looking (2.49).
    //
    // Only a *reflection* has one: it is a field on the schema the engine asks
    // for, precisely because "ceremonies have no faces" is a standing complaint
    // and a card of somebody alone with their thoughts is the cheapest place to
    // answer it. A `because` from the metaprompt carries no emotion, so those
    // cards have no face and the row is simply absent.
    faceRow(card),
  );

  // One node, not two: the veil over the scene and the card on top of it are
  // the same object as far as the player is concerned, and `update` has to sit
  // on whatever the karaoke ticker can find with a single selector.
  const node = el(
    'div',
    {
      class: `thought-layer${animate ? '' : ' is-settled'}`,
      // Decoration over a log the panel beside it already prints in full; a
      // screen reader following the day would only hear the same line twice.
      'aria-hidden': 'true',
    },
    box,
  );
  node.update = paint;
  // The one thing `paint` cannot do for itself: a card is built off-document on
  // every render and only then mounted, so the very first paint has no layout
  // to measure. The view asks again once the node is in the page (3.2) — the
  // same shape as `restoreDetailScroll`, one level down. Without it, a render
  // that lands mid-thought while playback is paused shows the top of a card
  // whose highlight is six lines further down.
  node.follow = () => followWord(line);
  node.wordCount = words.length;
  return node;
}
