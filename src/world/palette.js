// Every player is a frog that looks exactly like every other frog — colour is
// the only thing that tells them apart, so it is assigned once at season
// creation and never changes (PROJECT.md, milestone 1.4).
//
// Hues are spread far enough apart to stay distinguishable as wireframe strokes
// on the dark stage, and none of them is reserved for a team: the look must not
// leak who is a Toad.

export const PLAYER_COLORS = [
  '#4fd1a5', // spring green
  '#e2b857', // gold
  '#7cb8ff', // sky
  '#f08c74', // coral
  '#c08cf5', // violet
  '#5fd8d0', // turquoise
  '#f5a3c7', // rose
  '#9fd35c', // lime
  '#ffb45e', // amber
  '#8f9ff5', // periwinkle
  '#68c9e8', // cyan
  '#d9a06b', // clay
  '#b8e04a', // chartreuse
  '#ef7fa8', // pink
  '#79dcae', // mint
  '#cfa0e0', // orchid
];

/** Molly is not a player; she gets a colour outside the player palette. */
export const HOST_COLOR = '#f2f6f4';

/**
 * The one colour every hooded figure is drawn in (2.37).
 *
 * A robe exists so that nobody can be told apart while they are wearing one, so
 * it must be **outside** the player palette and the same for everybody —
 * including Molly, who wears one to collect the envelope (2.39). Tinting a robe
 * with its wearer's seat colour would undo the whole thing; giving Molly her own
 * would say which figure is her before she has shown her face.
 *
 * A cold slate, so it reads as cloth against the greens and golds of the cast
 * and does not get mistaken for one of them.
 */
export const ROBE_COLOR = '#98a3b0';

/**
 * The colour of a ring drawn round something to point at it (4.6a).
 *
 * A spotlight, not an identity. The same argument as `ROBE_COLOR` taken the
 * other way round: a seat's colour is the one thing on this stage that says who
 * somebody is, so anything that means "look here" has to come from **outside**
 * the player palette — and a prop has no identity to state in the first place.
 * 2.36 made the touching hand `HOST_COLOR` rather than the touched frog's for
 * exactly this reason.
 *
 * A pure, bright yellow: the point asks for yellow, and it has to be nobody's
 * seat. The two nearest are `#e2b857` (gold) and `#ffb45e` (amber), both of
 * which are muted or orange next to this.
 */
export const SPOTLIGHT_COLOR = '#ffe14a';

/**
 * The two team badges on a reasoning card (5.12).
 *
 * Third pair of colours to live outside the player palette, and for the third
 * time it is the same argument `ROBE_COLOR` and `SPOTLIGHT_COLOR` make: a seat's
 * colour is the one thing on this stage that says *who* somebody is, so anything
 * that says *what* they are has to come from somewhere else entirely. A badge
 * tinted with a seat colour would be a second, contradictory identity on the one
 * card; a seat colour reused as a team colour would make two unrelated players
 * look like teammates.
 *
 * And the sharper reason, which is 1.4 itself: a look is a pure function of the
 * seat, decided before the roles exist. The badge is therefore a **separate
 * object beside the head**, exactly like 2.18's emotion, and the frog on the card
 * is drawn from `seat` and nothing else — `tests/index.html` renders one with a
 * role and one without and asserts the two frogs are byte-identical.
 *
 * The point names the colours: green for Frogs, red for Toads, black text on
 * both. Chosen so that
 *
 *   - **black is legible on each** — 5.0:1 and 4.8:1 against `TEAM_INK`, which
 *     is the AA bar for text this size rather than the 3:1 a large label would
 *     get away with;
 *   - **neither shouts louder than the other**: their relative luminances are
 *     0.225 and 0.215, within 5% of each other. A saturated red is naturally
 *     much darker than a saturated green, so a "matching" pair picked by eye
 *     gives the Frogs a badge half again as bright as the Toads';
 *   - **neither is anybody's seat.** The nearest player colour is 104 and 73
 *     away in RGB — coral `#f08c74` is what the red has to keep clear of, and
 *     it is a pale orange-pink against a firm red.
 *
 * Red and green alone are not a distinction for a viewer who cannot tell them
 * apart, which is why the badge carries the **words** "Frogs" and "Toads" and
 * must never be reduced to a swatch.
 */
export const TEAM_COLORS = { Frog: '#2f9457', Toad: '#d6564a' };

/** The black the point asks for, one notch off pure so it belongs to this palette. */
export const TEAM_INK = '#08110e';

/**
 * The three answers on the preferences panel (section 14 point 1).
 *
 * > "'wants to join', 'doesn't want to join', 'no preference', colored: red,
 * > green, blue."
 *
 * Fourth set to live outside the player palette, on the argument `ROBE_COLOR`,
 * `SPOTLIGHT_COLOR` and `TEAM_COLORS` all make: a seat colour is the one thing
 * that says *who* somebody is, and these sit **directly beside a name drawn in
 * one**. A wish tinted with somebody's seat colour would read as a second name.
 *
 * They are **text colours, not grounds**, which is the point's own division: it
 * says the three values are "colored" and says the Toads label has a "red
 * background". So these have to pass as text, and that is what sets them:
 *
 *   - **legible on the panel's own dark plate** — 6.3:1, 6.4:1 and 5.9:1, and
 *     still 5.3:1, 5.4:1 and 5.0:1 against the bare frame if the plate is ever
 *     taken away;
 *   - **none shouts louder than the others**: relative luminances 0.295, 0.299
 *     and 0.275, a spread of 8.9%. A saturated red cannot be made as bright as
 *     a saturated green, so the green is the one that had to come down — which
 *     is why it lands near `TEAM_COLORS.Frog`, 23 away in RGB. That is harmless
 *     here and arguably right: this panel draws no Frogs badge (the point asks
 *     only for "Toads"), so green means *froggish* and nothing else.
 *   - **and none is anybody's seat.** The nearest are coral `#f08c74` at 64,
 *     spring green `#4fd1a5` at 86 and cyan `#68c9e8` at 68 — coral is the
 *     tight one, and it is a pale peach against a hot red.
 *
 * `wants` is 42 from `TEAM_COLORS.Toad`, and that is on purpose rather than a
 * near miss: red means toadish in both places, and what tells a wish from a
 * fact on the same row is the **form** — a coloured word against a filled plate
 * with black type. A red bright enough to read as text on this ground cannot be
 * the team red anyway; `TEAM_COLORS.Toad` as text manages only 4.1:1.
 *
 * Red and green alone are no distinction to a viewer who cannot tell them
 * apart, which is 5.12's rule and holds here too: the words are always drawn.
 */
export const PREFERENCE_COLORS = {
  wants: '#ff5c4d',
  declines: '#35a95e',
  none: '#4092e8',
};

/**
 * Colour for the player in `seat` (1-based). Wraps if a season somehow has more
 * players than colours, so a large cast still renders.
 */
export function colorForSeat(seat) {
  return PLAYER_COLORS[(seat - 1) % PLAYER_COLORS.length];
}

/**
 * The same colour at `alpha`, for a wash behind something drawn in it.
 *
 * Written for section 12 point 1 — a mentioned name inside a reasoning box gets
 * the outline and wash 8.2's addressee chip gets — and put here because every
 * colour in this game comes out of this file, which is what makes "a six-digit
 * hex" a fact about the input rather than a hope. An SVG chip does not need
 * this: `fill-opacity` is a separate attribute there, which is exactly what
 * 8.2 used. HTML has no such split, so the alpha has to be in the colour.
 *
 * **Anything it cannot read becomes `transparent`, never the colour itself.**
 * An opaque wash behind a word would hide the word, which is worse than no
 * wash at all — and the outline is drawn from the bare colour, so a colour this
 * cannot parse still marks the name.
 *
 * @param {string} color a 3- or 6-digit hex, with or without the `#`
 * @param {number} alpha 0..1
 * @returns {string} an `rgba(…)`, or `transparent`
 */
export function withAlpha(color, alpha) {
  const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(color ?? '').trim())?.[1];
  if (!hex) return 'transparent';
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
  const [r, g, b] = [0, 2, 4].map((at) => parseInt(full.slice(at, at + 2), 16));
  const a = Math.max(0, Math.min(1, Number(alpha)));
  return `rgba(${r}, ${g}, ${b}, ${Number.isFinite(a) ? a : 0})`;
}
