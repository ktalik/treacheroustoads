# Iteration 20 — A frog per seat

**Points covered:** milestone 2 point 34.

> **34.** Update the visual appearance of players, so that it is more interesting: more
> appealing than currently, more cute and realistic frog shapes, various eye types, sizes,
> various leg types and sizes, various bellies: dotted, filled, and others. Fan out
> subagents to do more detailed work, when needed.

## Built

```
src/world/appearance.js   new — the trait catalogues, and appearanceForSeat()
src/world/iso.js          frog() rebuilt; eyeShapes / legShapes / bellyShapes;
                          frogScale(); FROG_REACH / FROG_RISE; frogLabel takes a seat
src/world/stage.js        the seat is passed to frog() and frogLabel()
tests/index.html          'all frogs share one body shape' replaced by nine checks
```

## The problem this point actually poses

The request is for variation between players. The oldest rule in the spec forbids it:

> Every player and the host look the same - are frogs, even though there is one team called
> Toads. **The look has not to reveal the team presence.** (1.4)

Those are not really in conflict, but only one reading of "variation" survives. The old code
took the safe route — every frog byte-identical, told apart by colour alone — and
`tests/index.html` locked it in by comparing the `innerHTML` of every `.iso-frog-body`.

The reconciliation is the one the palette already uses. **A frog's appearance is a pure
function of its seat, and of nothing else.** A seat is fixed when the season is created;
roles are dealt on the evening of day 1, by Molly touching shoulders. So the look is
decided *before the role exists*, and nothing that happens afterwards can move it: not the
role, not the Pond Shield, not a removal, not a vote, not a competition. Variety can then be
as loud as it likes and still leak nothing.

`appearanceForSeat(seat)` is the whole of it, sitting beside `colorForSeat(seat)` and
wrapping past the end of its catalogues the same way.

## The catalogue

Closed, and complete in the sense the emotions and the item kinds already are: an id here
with no drawing in `iso.js` is a test failure, not a blank frog.

| trait | ids |
|---|---|
| eyes | `round` `wide` `oval` `hooded` `beady` |
| brows | `bare` `flat` `arched` `bushy` `ridge` (+ `host-arch`, Molly's alone) |
| legs | `splayed` `tucked` `webbed` `sturdy` |
| belly | `plain` `dotted` `speckled` `banded` `patch` `chevron` |
| eye size | 0.86 / 1 / 1.16 |
| leg size | 0.88 / 1 / 1.22 |
| build | 0.94 / 0.97 / 1 / 1.03 / 1.06 |

Trait *k* is picked by `(seat - 1) * stride mod length`, with strides that keep the traits
from moving in lockstep. Two seats share an appearance only when they are congruent modulo
the lowest common multiple of the lengths — 60 — so the sixteen seats of the palette are
sixteen different frogs, and a seventeenth season member wraps rather than crashing.

The body underneath is new as well: one chubby blob with the head built in, a wide grin with
the corners turned up, nostrils, eye bulges sitting on top of the head, and hind legs whose
haunches show outside the silhouette. Each half is drawn once and mirrored with
`scale(-1, 1)` rather than by negating coordinates by hand — one set of numbers to keep
honest, and a -1 scale leaves stroke widths alone.

## The eyes are the exception to "no fills"

Every frog's eye is a **white ball with a dark circle in it**, on all five eye types. That is
the one fill in the world that earns its keep: on a dark stage an outline-only eye has
nothing to look at you with, and the cast reads as wireframe rather than as creatures. It is
also the change that did the most for "cute" — more than any leg or belly did.

Both colours are constants, not the seat's colour. A tinted eyeball goes muddy against a
light stroke and swallows the pupil. They are set as presentation attributes rather than
rules in `styles.css`, because the stylesheet fills `.iso-frog-body` dark and the shapes
inherit that — an attribute on the shape is what wins, and it keeps this iteration out of a
file another agent is editing. `.iso-frog-pupil` still exists and is still `currentColor`:
it is what the nostrils use.

`patch` — the "filled" belly the point asks for — is the other fill, `currentColor` at half
opacity. It had to be *lighter* than the body it sits on. At a third opacity it read as a
hole punched through the frog, which is what the review agent called it.

## Brows have a rule the other traits do not

Eyebrows were asked for after the rest of the catalogue was in. They obey every rule the
others do — seat-derived, closed, drawn or it fails — and one more:

**Every brow is level end to end.** A brow is the strongest mood signal a face has, and
mood is already taken. An emotion is drawn by `emotionFace()` in a badge *beside* the frog
and changes from beat to beat; a brow is worn for the whole season. Angled down toward the
nose it reads angry in every scene and argues with the badge the moment it says `happy`;
angled up it reads worried the same way. So the catalogue is arches, flats, tufts and
ridges — shapes that read as *character* — and the expressive diagonals are simply not in
it. Checked against `happy`, `angry`, `sad`, `suspicious`, `smug` and `nervous` badges on
screen: the frog stays neutral and the badge does the emoting, which is the division of
labour that was already there.

That rule is testable, so it is tested. Each brow line is written with **absolute** path
commands and tagged `.iso-frog-brow`; the test reads the first and last coordinate off
every one and asserts they sit at the same height. A tuft — the vertical bristle standing
on a `bushy` brow — is tagged `.iso-frog-brow-tuft` so it is not mistaken for a slant.

A brow also sits at the top of the frog, which is where the headroom is. It rides on the
eye (`EYE_Y - r * 1.28`) rather than at a fixed height, so a large-eyed frog does not wear
its brow on its eyelid, and the highest anything reaches is 28.5 units — still inside
`FROG_RISE`, so nothing about the zoom moved.

`beady` eyes used to draw a brow of their own. They do not any more, or those frogs would
wear two.

## Molly's brow is hers

The open question in the brief — does the host get an appearance of her own — is answered
by the brows: she does. `HOST_BROW` (`'host-arch'`) is a single fine, high arch peaking
outward of the eye, and it is **not in `BROW_TYPES`**, so no seat can ever be dealt it. The
test asserts both that it draws and that sixty seats never wear it.

Two details that are not obvious:

- **Thin took an explicit `stroke-width`.** `.iso-frog.is-host` gives her a *heavier* 1.8
  than the players' 1.5, and children merely inherit that — so the brow carries
  `stroke-width: 1.1` as an attribute, which beats an inherited value. On screen hers is
  1.8px against a player's 2.2px, despite being drawn at a larger scale.
- **She is the headroom's worst case.** At 1.62 against the players' 1.45, her brow sits
  higher off the anchor than anyone's, and she speaks in every phase she attends. The
  budget check uses her scale, and she was looked at with a real speech bubble over her
  head before this was called done.

There is no anti-tell concern anywhere in this: she is the host, never a Frog and never a
Toad.

## The three budgets

Size varies by seat, so three numbers that were previously constant now have a range, and
each one has something downstream that would break silently:

- **Width.** A frog is about 2.5 tiles wide once projected, and every row in `locations.js`
  spaces anchors at `gapX >= 2.6` — 67.6 screen px — on that basis. The widest combination
  the catalogue can produce (longest `splayed` legs on the biggest build) reaches under 20
  local units either side, 57px across. The frog it replaced was 61px, so there is *more*
  clearance than before, not less.
- **Height.** `BUBBLE_HEADROOM` is written against a head reaching about 55px above the
  anchor. The tallest thing any frog draws is a `beady` brow on the largest eyes: 29 local
  units, 42px. Nothing had to grow, so no scene zooms out.
- **The label.** `frogLabel()` used to recompute the scale expression by hand. With
  per-seat builds a second copy would drift and names would slide off their owners, so both
  it and `frog()` now call `frogScale()`.

`FROG_REACH` and `FROG_RISE` are exported so the first two are *checked* rather than
asserted in a comment: the test multiplies them by the largest scale and compares against
half the row spacing and against the headroom.

## Molly

She is not a player and has no seat, so she cannot be looked up in the rotation. She gets
one frozen appearance — round eyes at the largest size, sturdy legs, an unmarked belly, the
middle build — and a test proves it is not any seat's frog. She is already distinguished by
`HOST_COLOR`, a heavier stroke and being drawn larger; giving her the plainest combination
keeps the host reading as the reference the players vary from.

## What the new tests guarantee that the old one did not

The old check said *all frogs are identical*. That made the anti-tell rule safe by making it
vacuous. The twelve that replace it say the rule itself:

1. **Role independence, stated directly.** One scene is rendered twice — once with a plain
   cast, once with roles dealt, a Pond Shield handed out and somebody removed — and every
   `.iso-frog` must be **byte-identical** between the two, `outerHTML` and all. This is the
   property that actually matters, and the old check never expressed it: a shape that keyed
   off `role` would have passed the old test the moment two frogs happened to be identical
   within one render.
2. **Determinism across days and rooms** — the same seven players on day 1's boats and day
   5's Round Table produce the same seven bodies.
3. **Variety is real** — sixteen seats, sixteen different bodies. Without this, a no-op
   implementation would pass (1) trivially.
4. **The catalogue is closed** — all 600 combinations draw, four invented ids do not, and
   every id in every list is actually worn by some seat.
5. **No brow leans**, either way, on any player or on Molly — see above.
6. **Molly's brow is unreachable from a seat**, and thinner than a player's.
7. **The budgets above**, and that a name is scaled by the frog it sits under.

The existing checks around them — every occupant drawn, names in a layer above every body —
are untouched.

## Fanning out

One review agent, read-only, given a contact sheet of all seventeen frogs and asked to
judge them as an art director. It earned its keep: the `patch` belly reading as a hole, the
`tucked` legs vanishing at stage scale, and belly patterns whose stroke counts varied so
widely that some frogs looked busier than others — all three were real and all three were
fixed (a lighter fill, a tighter knee rather than a shorter leg, and every marking capped at
about the same number of strokes). Its advice to drop the hooded eye lid was not taken: eye
*types* are what the point asks for, and once the eyeballs went white the lid reads as a
sleepy eye rather than as a stray stroke. All edits were made in this session; the agent
never touched a file.

## Deliberately left out

- **Anything that varies within a season.** No growth, no wear, no per-day state. The whole
  safety argument is that appearance is decided before roles exist; a look that changed
  mid-season would need its own proof that the change cannot correlate with anything, and
  there is no reason to want one.
- **Mouths, colours of skin, hats, accessories.** The point lists eyes, legs, bellies and
  size; brows were added to it afterwards. Everything else stays shared, which is what
  keeps sixteen frogs reading as one species rather than sixteen characters from different
  games.
- **Expressive brows.** Slanted brows are the most characterful shapes available and every
  one of them is a permanent mood. They belong to the emotion badge, which can change its
  mind.
- **Bigger size variation.** ±6% on the build is small enough to notice only side by side,
  which is the point: the widths in `locations.js` are tuned against a single frog size, and
  a genuinely large frog would need the row spacing reopened.
- **Facing.** Occupants already carry a `facing` angle from `placeOccupants` and every frog
  still faces the camera. Turning a frog to face where it stands would be a bigger change to
  the drawing than to the appearance, and it would interact with the speech bubble's anchor.
