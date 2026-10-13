# Iteration 37 — Sad is not angry

**Points covered:** `PROJECT.md` section 4 (Small UI tweaks) point **13**.

> **13.** "Sad" emotion looks like angry - fix it!

The numbering shifted under this one while it was being built: a new point 12 ("make the
player name in the message box title even bigger") arrived in the main tree, so what this
worktree's `PROJECT.md` still numbers **12** is **13** in Konrad's copy. Marked `[DONE]` by
its text, which is the only stable handle.

## Built

```
src/world/iso.js       `faceShapes` gains a `brow(d)` helper beside `dot` and
                       `line`, marking the four brow paths of `sad` and `angry`
                       with `.iso-emotion-brow`; `sad`'s two brows reversed —
                       `M -10,-11 l 6,3` → `M -11,-6 l 7,-5` and its mirror
tests/index.html       +1 check: "sadness and anger disagree about the brow",
                       read off the path endpoints
CLAUDE.md              the Emotions section: "no two draw the same face" is not
                       "no two look alike"
```

Checks: **1473 → 1474**, all six pages green (`index` 611, `sim` 208, `ui` 417, `game` 106,
`estimate` 26, `storage` 106). Nothing here touches generation, so no call count moved.

## They really were the same face

The plan's reading was exactly right, and the screenshot settled it before anything changed:

```js
case 'sad':                                            // before
  return [dot(-5, -5), dot(5, -5), line('M -10,-11 l 6,3'), line('M 10,-11 l -6,3'),
    line('M -7,9 q 7,-7 14,0')];
case 'angry':
  return [dot(-5, -4), dot(5, -4), line('M -11,-11 l 7,4'), line('M 11,-11 l -7,4'),
    line('M -8,9 q 8,-8 16,0')];
```

Two pupils, two brows angled **down toward the nose**, a down-turned mouth. Everything else
was a rounding difference: one unit of pupil height, one unit of brow length, one unit of
slope (3-in-6 against 4-in-7), one unit of mouth width. Drawn side by side at 3× the two are
indistinguishable — which is what the badge was telling a viewer every time a model said it
felt sad.

## The fix is the reversal and nothing else

```js
case 'sad':                                            // after
  return [dot(-5, -5), dot(5, -5), brow('M -11,-6 l 7,-5'), brow('M 11,-6 l -7,-5'),
    line('M -7,9 q 7,-7 14,0')];
```

The outer end drops to `-6` and the inner end rises to `-11`: a five-unit lift toward the
nose against anger's four-unit drop, in the same straight-line vocabulary, over the same
pupils, under the same frown. **The mouth was left alone on purpose** — it is turned down in
both faces because sadness and anger both turn it down, and a second difference invented to
help would only make the real signal easier to lose next time. Nothing else in the drawing
moved, and no other face was touched.

`angry` kept its coordinates byte for byte. Its two brow paths did change class, which is
markup and not drawing: screenshots before and after are identical.

## What the test asserts now

`tests/index.html` had, since 1.16:

```js
check('no two emotions draw the same face',
  new Set(faces.map((g) => g.innerHTML)).size === EMOTIONS.length);
```

That is **string** distinctness. A unit of coordinate satisfies it completely, which is how it
stayed green for twelve iterations over two faces that were one picture. The new check reads
the geometry instead, the way the frog's level-brow check reads its own:

- The two brow paths of each face are found by class, not by guessing which of five paths is a
  brow. `brow(d)` exists for that, and it is why the change reaches `angry` at all.
- Each path is parsed to its two endpoints (`M x,y` plus a relative `l` or an absolute `L`),
  the **inner** end is the one nearer the nose, and the signed drop is `inner - outer` with y
  growing downward.
- `angry` must lean `+1` (inner end lower) and `sad` must lean `-1` (inner end higher). A face
  whose two brows disagree with each other, or whose lean is under **3 units**, counts as no
  lean at all and fails — so neither face can drift back toward flat, and the one-unit
  difference that used to separate them would not pass.

**It was watched failing on the old drawing first.** With the class added and the coordinates
still the old ones, `index` reported `FAIL (1) sadness and anger disagree about the brow`; the
reversal turned it green. That is the whole value of the check — it would have caught this in
1.16.

## Looked at, at the size it is drawn

All twelve rendered at `EMOTION_BADGE_R` with one user unit to one CSS pixel — the pessimistic
case, since every room's viewBox scales *up* from there — plus `sad` on a real speech bubble
over a real frog in the Round Table's own fitted frame. The reversal reads at both. At badge
size the new `sad` is raised inner brows over two low pupils and a frown, and it is not
mistakable for anger's V.

## The other ten

Nothing else is as close as those two were, and two pairs are close enough to name. Both are
Konrad's to call; nothing was changed.

- **`happy` and `relieved` are the same pair one step less far gone.** Both are two closed-eye
  arcs over a smile, and the *only* structural difference is the curvature: `q 3,-4 6,0`
  against `q 3,4 6,0` — arcs up against arcs down. It is the same class of collision as
  sad/angry (a mirrored stroke carrying the whole signal), and what saves it is that
  `relieved` has a third mark, the little breath-dash to the right of the face, so there is
  something present in one and absent in the other. At 1× they still read as two versions of
  the same contented face.
- **`smug` and `suspicious` are both flat lines over small pupils.** `smug`'s lines arch a
  little and `suspicious`'s are dead level; the real separator is the mouth — a lopsided smile
  against a straight line — and at badge size that is a few pixels of difference.
- The rest are comfortable: `surprised` is three circles, `thoughtful` carries its two
  trailing bubbles, `confused` its question mark, `nervous` its wavy mouth and droplet,
  `amused` its wink, `smiling` its plain dots and smile.

If the same treatment is ever wanted for `happy`/`relieved`, the technique is now in place: a
class on the strokes that carry the signal, and a check on their direction rather than on the
markup.

## Where the plan was wrong

Only in one place, and mildly. It expected the brow direction to be readable "off the path
endpoints" the way the frog's check does it — and the frog's check works because a frog's brow
is drawn in **absolute** coordinates, so `d.match(num)` and comparing the second number with
the last is enough. An emotion's brow is `M x,y l dx,dy`, relative, where the last number is a
delta and not a y. The test therefore parses the command letter and resolves the endpoint
rather than reusing the frog's one-liner. Everything else the plan said — including that the
mouth cannot carry the difference, and that `CLAUDE.md`'s level-brow rule is about the frog's
face and must not be applied here — held.

## Left out

- **A tear.** The plan offered one as optional. The reversal reads on its own at badge size, so
  a second signal would be decoration, and it is a mark to keep in reserve if the brow ever
  turns out not to be enough.
- **The mouth and the pupils of `sad`.** Untouched, deliberately: see above.
- **`happy`/`relieved` and `smug`/`suspicious`.** Looked at and reported, not fixed — twelve
  faces were in scope to look at and one to change.
- **The other faces' brows are unmarked.** `.iso-emotion-brow` is on the four paths of the two
  faces whose meaning depends on brow direction. `suspicious` and `smug` have brow-ish lines
  too and could carry the class if a check ever wanted them, but marking strokes nothing
  asserts anything about would be a class for its own sake.
- **`EMOTION_BADGE_R` was not touched.** Making the badge bigger would have made the old pair
  more legibly identical, not more distinguishable, and it costs bubble clearance (4.3).
