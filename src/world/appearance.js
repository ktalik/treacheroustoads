// What one frog looks like (PROJECT.md milestone 2.34).
//
// The oldest rule in the project (1.4) is that the look must never reveal the
// team: every player is a frog, and nothing about a frog may hint that they are
// a Toad. Variety and that rule are reconciled the same way colour already is
// (`palette.js`): **appearance is a pure function of the seat and of nothing
// else**.
//
// A seat is fixed when the season is created — before roles exist at all, since
// Molly touches shoulders on the evening of day 1 — so a look cannot correlate
// with a role, a removal, the Pond Shield, or anything a player ever does. The
// same seat draws the same frog on day 1 and on day 9, before and after the
// roles are dealt. `tests/index.html` asserts exactly that: two renders of one
// scene, one with roles assigned and one without, byte-identical bodies.
//
// Every catalogue below is **closed**: `iso.js` has a drawing for each id, and
// an id added here without a shape there is a test failure — the same rule the
// emotions and the item kinds already follow.

/** Eye shapes. Each id is drawn by `eyeShapes()` in `iso.js`. */
export const EYE_TYPES = ['round', 'wide', 'oval', 'hooded', 'beady'];

/**
 * Eyebrows. Each id is drawn by `browShapes()` in `iso.js`.
 *
 * Every one of them is level end to end and symmetric about its eye. A brow is
 * the strongest mood signal a face has, and mood belongs to the emotion badge,
 * which changes from beat to beat — a frog wearing permanently angry brows
 * would contradict its own badge every time it felt anything else. See the note
 * over `browShapes()`.
 */
export const BROW_TYPES = ['bare', 'flat', 'arched', 'bushy', 'ridge'];

/**
 * Molly's brow, which is **not** in `BROW_TYPES` and can never be dealt to a
 * seat: a single fine, high arch, thinner than any player's and peaking outward
 * of the eye. It is drawn by `browShapes()` like every other brow id, so the
 * catalogue discipline holds — an id with no shape is still a test failure —
 * but it is reachable only through `HOST_APPEARANCE`.
 *
 * There is no anti-tell concern here: she is the host, never a Frog and never a
 * Toad, and she is already told apart by `HOST_COLOR` and by being drawn
 * larger. She is, though, drawn at 1.62 against the players' 1.45, so her brow
 * sits higher off the anchor than anyone's — which is why the headroom budget
 * in `iso.js` is checked against *her* scale, not theirs.
 */
export const HOST_BROW = 'host-arch';

/**
 * Molly's eyes, which are **not** in `EYE_TYPES` and can never be dealt to a
 * seat: the lid down to the middle of the eye, so she watches the room from
 * under it.
 *
 * Half-closed is the one expression allowed to be permanent, and only for her.
 * The rule that keeps a *player's* face neutral — mood belongs to the emotion
 * badge, which changes from beat to beat — is there so a frog never contradicts
 * what it is feeling. Molly is not a player: she never plays, never votes and
 * is never voted for, and the badge is used on her far less. A steady, composed
 * look is her character rather than her mood, and it is the same look on the
 * morning of day 1 as at the last Round Table.
 */
export const HOST_EYES = 'host-lidded';

/** Hind- and fore-leg arrangements. Each id is drawn by `legShapes()`. */
export const LEG_TYPES = ['splayed', 'tucked', 'webbed', 'sturdy'];

/** Belly markings, including the plain one. Each id is drawn by `bellyShapes()`. */
export const BELLY_TYPES = ['plain', 'dotted', 'speckled', 'banded', 'patch', 'chevron'];

/**
 * Multipliers, not ids: nothing has to be drawn for a size, so these are the
 * one part of an appearance that is a number rather than a catalogue entry.
 *
 * The bounds are deliberately tight. A frog is about 2.5 tiles wide once
 * projected and every row in `locations.js` spaces anchors at `gapX >= 2.6`
 * (67.6 screen px) on that basis, so the *widest* frog this file can produce —
 * the longest legs on the biggest build — still has to clear its neighbour.
 * The widest combination the catalogue can produce — the longest `splayed`
 * legs at `LEG_SIZES` 1.22 on a `BUILDS` 1.06 body — reaches just under 20
 * local units either side, which is 57px across at the stage's 1.45 scale.
 * The frog this replaced was 61px, so the spacing rule is untouched and there
 * is slightly more clearance than before.
 *
 * The tallest is inside the other budget the same way: the highest thing any
 * frog draws is a `beady` brow on the largest eyes, 29 local units above the
 * anchor, or 42px — well under the ~55px `BUBBLE_HEADROOM` in `iso.js` is
 * written against, so no scene has to zoom out to fit a speech bubble.
 */
export const EYE_SIZES = [0.86, 1, 1.16];
export const LEG_SIZES = [0.88, 1, 1.22];
export const BUILDS = [0.94, 0.97, 1, 1.03, 1.06];

/** The largest overall build, for the width and headroom budgets above. */
export const MAX_BUILD = Math.max(...BUILDS);

/**
 * Molly is not a player and has no seat, so she cannot be looked up in the
 * rotation — she gets one fixed appearance of her own.
 *
 * The body is the calmest combination in the catalogue — sturdy legs, an
 * unmarked belly, the middle build — so that the host reads as the reference
 * everyone else varies from. **Two** things are hers alone: `HOST_BROW` and
 * `HOST_EYES`, a big arched brow over a half-closed lid. Neither is in a
 * catalogue a seat can be dealt from, so no player can drift into her face; and
 * they are what make her a face at all rather than the plainest frog in the
 * room. She is already told apart by `HOST_COLOR`, a heavier stroke and being
 * drawn larger.
 */
export const HOST_APPEARANCE = Object.freeze({
  eyes: HOST_EYES,
  eyeSize: EYE_SIZES[2],
  brow: HOST_BROW,
  legs: 'sturdy',
  legSize: LEG_SIZES[1],
  belly: 'plain',
  build: 1,
});

/**
 * Picks from a closed list by seat. `stride` is coprime with every list length
 * used here, which is what keeps the traits from moving in lockstep — two
 * seats share an appearance only when they are congruent modulo the lowest
 * common multiple of the catalogue lengths (60), so the sixteen seats of the
 * palette are all different frogs.
 */
function pick(list, seat, stride = 1) {
  return list[((seat - 1) * stride) % list.length];
}

/**
 * The frog for `seat` (1-based). Wraps past the catalogues, exactly as
 * `colorForSeat` wraps past the palette, so a large cast still renders.
 *
 * A seat that is not a number — nothing in the app passes one, but a stage can
 * be built from partial data — falls back to seat 1 rather than drawing a frog
 * with no eyes.
 */
export function appearanceForSeat(seat) {
  const n = Number.isFinite(seat) && seat >= 1 ? Math.floor(seat) : 1;
  return {
    eyes: pick(EYE_TYPES, n),
    eyeSize: pick(EYE_SIZES, n),
    // Stride 3 over a list of five, so brows run through a different
    // permutation from the eyes (stride 1) and the build (stride 2) — three
    // traits of the same length would otherwise move together and a frog's
    // brow would be predictable from its eyes.
    brow: pick(BROW_TYPES, n, 3),
    legs: pick(LEG_TYPES, n),
    legSize: pick(LEG_SIZES, n, 2),
    belly: pick(BELLY_TYPES, n),
    build: pick(BUILDS, n, 2),
  };
}
