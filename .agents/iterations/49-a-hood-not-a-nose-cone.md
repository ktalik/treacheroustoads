# Iteration 49 — A hood, not a nose cone

**Points covered:** `PROJECT.md` section 5 (Improving the experience) point **3**.

> **3.** The "head opening" in the robe graphic makes the entire picture look as a space rocket.
> Make it more robe-shape head opening, and draw eyeballs (with black pupils inside), so that it
> has a nice comic style.

## Built

```
src/world/iso.js      ROBE_TOP 58 → 50; ROBE_COWL_HALF, ROBE_FACE, ROBE_BRIM, ROBE_EYE and
                      EYES_GONE, all new; the hood path redrawn; the opening and its two eyes
                      in an `.iso-robe-opening` group; `pose` fades the eyes and, new, the
                      host's head
assets/styles.css     .iso-robe-eye — a lighter outline than the garment's 1.7
tests/index.html      +9 checks — the cowl's two sides, the opening, the brim, the eyes
                      (fixed, filled, contained), the crossing at the reveal, and a hooded
                      host with no head in it
```

Checks: **1951 → 1960**, all six pages green. (index 832 → 841; nothing else moved.)

## The shape was the whole of it, and the opening was the smaller half

Konrad's word for the picture is a diagnosis of a *silhouette*. Iteration 23's record is a
list of shapes that did not work — a lampshade, a rocket, a hooded lamp — and it treats the
third as an arrival. It was not. What 23 actually had was an **ogive**: 40 units across, 44
up, tapering smoothly from the collar to a rounded tip, with a 19-unit hole two thirds of the
way up it. Every part of that sentence is a cone.

The first thing done was to draw it at stage scale and look, which is the whole method 23
used and the reason its numbers are trustworthy even where its conclusion was not. The
before picture is unambiguous — three rockets on a chamber floor, and the hole reads as a
porthole in a nose. A scratch page pinned to the owner's real stage frame (1030 × 330 at
1536 × 718) served every judgement in this iteration, with a 4× strip beside it used only to
see what had been drawn, never to decide.

**Three numbers turn a cone into a cowl, and two of them pull against each other.**

- **`ROBE_TOP` came down 58 → 50, and `ROBE_COWL_HALF` (19.5) was named.** The cowl is now 39
  across against 36 up — wider than it is tall, where a cone is by definition the opposite —
  and the swell is *above* the collar (16). That second half is the real property: a cone's
  widest point is its base, and cloth thrown over a head bulges past the neck it lands on.
- **…and the cowl still stops well short of the shoulders** (24). This is 23's own step, from
  the other side. Widening the cowl to the shoulders is the second failure mode, the tub, and
  it is the one standing in CLAUDE.md's *Still to build*. There is a check on each side of the
  step now rather than one.
- **The opening spans more than half the cowl's width**, at rx 12.5 against the old 9.5, and
  sits low — near the collar, where a face in a hood actually is.

The crown has a **tip**, off centre, reached along a straight edge from the flank rather than
by a smooth curve. That single `L` is what stops the redrawn shape reading as an egg, and it
was worth a pass on its own: v1 was fully smooth and came back from the screenshot as a
helmet.

## What the checks would and would not have caught

Worth writing down, because it is the same trap 4.13 recorded about `sad` and `angry`.

Every obvious way of saying "not a porthole" **passes the old drawing**. The old opening was
already wider than it was tall (19 × 14). It was already below the half-way line between the
collar and the peak. Its brim was already outside it on every side. Three checks, all true,
all of the shape Konrad complained about.

The two that actually bite are **the cowl's aspect** (40 across against 44 up: fails) and
**the opening's share of the cowl's width** (19 units of hole in 40 units of cowl: fails).
The rest are kept because they pin the intent of the drawing, but they are not what holds
this point.

## The eyes are the garment's, and there is nothing they could be drawn from

This is the half of the point that had to be argued rather than drawn. Eyes are the strongest
identity signal a face has, and that is not incidental to this codebase: `appearanceForSeat`
deals five eye types and three eye sizes *precisely so* a frog's eyes say which seat it is
(2.34). A robe exists so that nothing says which seat it is.

So `ROBE_EYE` is two fixed circles in `iso.js`'s own constants — the same pair on every
wearer, mirrored about the centreline, at one radius, reached through a `robe()` that has no
seat, no appearance and no build to take. There is no argument to smuggle one through, which
is the same structural answer bug 5 gave for `host: true`. 2.37's
byte-identity-across-permuted-seats check is untouched, unedited and still green; a new check
states the eye property directly rather than leaning on it.

They follow the frog's rule for the one deliberate fill in this world: a white ball with a
dark circle in it, in `EYE_WHITE` and `EYE_PUPIL`, both set as **presentation attributes**
because the cowl's fill is inherited and an attribute is what beats it. The only stylesheet
rule they get is a lighter outline — at r = 3.5 the garment's own 1.7 stroke closes an
eyeball up into a bead. The point asks for black pupils; the check asserts the pupil dark and
the ball light by luminance rather than by a literal, which is 2.23's habit.

## The reveal: one number, both sides of it

The frame this point could have produced is **four eyes in one face** — the hood's pair and
the wearer's, both half there. `EYES_GONE` (1/3) is one constant because both halves of the
crossing are solved against it: the garment's eyes reach nothing there, and (below) a host's
head starts from nothing there. The face only clears the collapsing cowl at about
`hood = 0.79`, so the two never share a frame, and `tests/index.html` asserts it from both
sides — including against `robesFrame`'s own `body = hood`, which is what actually brings a
Toad's face in.

Screenshotted at t = 0.63, 0.645, 0.66, 0.70 and 0.755 across the real unhood. At 0.63 the
hood's eyes are still up and the frog is a ghost; by 0.645 the hood's pair has gone and
nothing has arrived; from 0.66 the faces come out from under the cowl. There is no frame with
two pairs in it.

## The plan was wrong about one thing, and it was Molly

The plan says the `host: true` path "still draws her own frog behind the cloth… both cases
must keep working", and treats hooded-Molly as a case to preserve. Drawing it showed that it
has **never** worked: her brow arcs reach about 21 units out where the cowl reaches 19, so a
hooded host has always shown two white eyeballs and two brows either side of the cloth.
Verified rather than assumed — 2.37's own hood path was drawn over the same head in the
scratch page, and it leaks in exactly the same places. Shortening the cowl added a leak at
the top to a leak at the sides, so this iteration made a broken frame slightly more broken,
which is a poor place to leave it.

The fix is 2.37's own lesson taken one level in: `pose` fades `.iso-robe-head` in on the
hood, exactly as `paintRobes` fades a Toad's frog in, and it waits for `EYES_GONE` so the two
faces never overlap. **Nothing to leak beats something covered up** — the sentence 23 wrote
after failing containment twice, applied to the one figure that has a face under the cloth.
It cost one line and one check, and it cannot affect the game as it stands: both of her robes
pose `hood: 1`, where the fade is at its end point.

## What the screenshots said, in order

Every one at 1030 × 330, the owner's real stage frame.

- **Before.** Three nose cones. The complaint needs no interpretation.
- **v1** — shorter, wider, big low opening, eyes, a brim band, a gather line. A helmet: the
  crown was a smooth egg and the gather was invisible.
- **v2** — a tip on a straight fold edge. A cowl. Kept.
- **v3** — the gather removed. At 1.1 width and half opacity it does not exist at stage scale,
  and an invisible stroke is noise in a file where every path is measured.
- **The four frames of 23**, at the shape as it stands: the file-in (three hooded figures
  crossing the stone, faceless but for the eyes), the hold, the unhood, the reveal with names
  and faces arriving together. And the two Mollys — beside the candle at the sealing, and on
  the endless stair — both hood back, both her own face, both indistinguishable from before,
  which is what "keep it small" was asking for.

## Left out

- **The robe's *body* is still a tub.** The point was the head opening, and the cowl is a cowl
  now — but below the collar it is the same trapezoid with a rim curve across the top and two
  sleeve arcs inside it, which at stage scale is what a tub looks like. The levers are a
  mantle falling over the shoulder seam, or a hem that breaks rather than curving in one arc.
  Both change the silhouette rather than the opening, so both are Konrad's decision rather
  than a corner of this iteration. CLAUDE.md's standing entry is rewritten to say so.
- **The gather line.** Drawn, looked at, removed. What carries "cloth" at this size is the
  brim's doubled edge and nothing else.
- **`ROBE_TOP` has 5.4 units of margin left**, against the 13 the cone had: the cowl reaches
  50 where the tallest build reaches 44.6. The check is against `FROG_RISE * frogScale({build:
  MAX_BUILD})`, so a taller build would fail it rather than silently drawing a frog through a
  hood — the right failure, and a narrower margin than before.
- **Molly's hooded frame is right for the first time and nothing draws it.** Both her robes
  pose `hood: 1`. If a scene ever poses her hood up or part-way, that is where to look first.
- **The reveal is still a cross-fade**, unchanged from 2.37 and for 2.37's reason. Nothing
  about the animation, the timing, the ceremony registry or `robes.js` was touched: this was a
  drawing.
- **A robe still has no shadow**, and the hem still ends on the same curve. Both are 23's
  standing entries and neither is about the head opening.
