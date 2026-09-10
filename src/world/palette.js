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
 * Colour for the player in `seat` (1-based). Wraps if a season somehow has more
 * players than colours, so a large cast still renders.
 */
export function colorForSeat(seat) {
  return PLAYER_COLORS[(seat - 1) % PLAYER_COLORS.length];
}
