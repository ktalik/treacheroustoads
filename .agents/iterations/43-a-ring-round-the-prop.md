# Iteration 43 — A ring round the prop

**Points covered:** `PROJECT.md` section 4 (Small UI tweaks) point **6a**.

> **6a.** That is cool, but the viewer may not notice the first label of an item. Circle the item
> in yellow, and make that circle scaling up and down 2 times, and then disappear - for each item
> at the same time when a label appears.

## Built

```
src/world/palette.js   SPOTLIGHT_COLOR — yellow, outside the player palette
src/world/field.js     ringPose(p) and its five constants; fieldScene carries
                       each label's tile coordinates; fieldFrame returns the
                       ring's screen geometry; paintField applies it
assets/styles.css      .iso-item-ring — stroke width and a soft glow, and
                       nothing about the pulse
tests/index.html       +12 checks — the wave, the fade, the frame, the markup
tests/ui.html          +9 checks  — the ring on the real stage, the pulse
                       sampled off the real ticker, and all twelve glyphs
                       measured against the trough of the pulse
```

Checks: **1624 → 1645**, all six pages green (`index` 669 → 681, `sim` 208, `ui` 492 → 501,
`game` 106, `estimate` 26, `storage` 123). Both numbers measured on this worktree, served on
a port of its own (8803) — 41 was landing in the main checkout on 8777 and 42 in a worktree
beside this one. No call count moved: nothing here touches generation, and there is nothing
new on the log.

## The arithmetic

38 made `t` run `0..n` at one unit per label. So the ring's whole input is `t - floor(t)` —
how far through *this* label's three seconds the sequence has got — and `ringPose(p)` is:

```
u     = p / RING_WINDOW              gone once u >= 1
wave  = (1 - cos(2π · RING_PULSES · u)) / 2      0 → 1 → 0 → 1 → 0
scale = RING_MIN_SCALE + (RING_MAX_SCALE - RING_MIN_SCALE) · wave
r     = RING_R · scale
```

`(1 - cos)/2` rather than a sine, and that is the whole of "up and down **2** times": it
leaves the trough and comes back to it exactly twice, with maxima at a quarter and three
quarters of its window and nothing left over at either end. A sine starts and ends
half-grown, which is one and a half pulses however it is described. `tests/index.html` counts
the turning points rather than trusting the shape.

**`RING_WINDOW` is 0.66, not 1.** "…and then disappear" needs somewhere to disappear *into*,
so both pulses are over with a third of the label's window left and the name is alone on the
field before the next prop takes over. It is a fraction of the label rather than a duration
of its own, so `startAnim`'s `durationMs / karaokeSpeed()` carries it: at 4× the pair of
pulses is 495ms, at ¼× it is eight seconds, and no second constant knows about the slider.

**It fades over the last `RING_FADE` (0.22) of its own window rather than being cut off.**
The wave has already brought it back to its smallest by then, so the ring dies at its
dimmest and its smallest instead of a bright circle blinking out. Opacity is the only thing
the fade touches — the scale stays the wave's, so the two pulses are still two whole pulses
and the test can check them separately.

**There is no CSS keyframe, and that is the point of the iteration rather than a detail of
it.** 2.36 wrote the rule down for the touching hand: the timing has to be the animation's
own timing, and a second clock drifts away from it. A keyframe would also ignore the speed
slider and replay every time the stage is rebuilt, which is the trap that has caught six
animations here. What it would cost most is the check: `tests/ui.html` samples `r` off the
real ticker at 45ms and counts two peaks, which is only possible because the radius is
arithmetic somebody wrote down.

It is **2.50's shape and not 2.36's**: no freshness key, no view state. The ring's whole
existence is a function of the frame, so `paintField` creates the node when there is a pose
and removes it when there is not, and a stage rebuilt by the wait ticker comes back with the
pulse exactly where it had got to. The seventh animation on this stage and the second with
nothing at all to keep in sync.

## How the ring was sized

One radius for all twelve kinds, and **the plan's "if that is cheap" is not a cost question
at all**: `paintField` paints a *detached* `svg` — `renderStage` builds it, paints the
ceremony in and only then wraps it in `.stage-frame`, which 38 recorded as load-bearing — so
`getBBox` there is zeroes. A radius per kind is available, but it is a second catalogue
beside `itemShapes` with nothing tying the two together, which is exactly the drift
`hasItemGlyph` exists to prevent for glyphs and emotions.

So: one circle, sized by measurement rather than by argument. `tests/ui.html` is the only
page that can weigh it, because it has a layout; it renders all twelve kinds and takes the
furthest **corner** of each bounding box from the ring's centre:

```
rope 21.8   plank 21.6   banner 21.3   key 20.2   chest 19.0   the other seven 18.4
```

The seven that tie are the ones whose glyph is narrower than their own shadow ellipse
(`rx: 10`), so the corner they are measured by is the shadow's. **The centre is the height
that balances the two extremes**: the banner's flag reaches `y = -27` and every item's shadow
`y = +4.5`, so moving the centre up makes the rope and the plank worse and moving it down
makes the banner worse. They cross at about `y = -11`, which is `RING_CY`, and the worst
reach there is 21.6 against 22.6 at the `-12` this started at.

`RING_R` is **26**, so the *trough* of the pulse is 24.7 and clears the largest glyph by
three units, and the peak is 33.8. The trough is the number that has to clear it: a ring that
shrinks inside the thing it is circling reads as the prop bursting out of it. Sizing off the
peak instead is the mistake this nearly shipped with — the first pair (24 at `y = -12`) left
**0.2 units** of margin at the trough, which passed its check by accident.

Two things bound the top end and neither binds yet: `itemSpots` puts adjacent props 62.4px
apart on screen, so a peak of 33.8 leaves about six units of clear air before the neighbour's
own glyph; and the props sit at least 0.7 tiles inside the floor, which with the viewBox's
26px of padding is 44 units of margin against the peak's 33.8, so the ring is not clipped the
way a wide speech bubble is.

## What the screenshots showed

At 1536×760, on the real grounds with a cast of six and five props, at the peak and at the
trough, on the largest glyph and on one of the smallest:

- **It reads.** Bright yellow on a stage that is otherwise green and gold, and at the trough
  round the key — the smallest thing on the field — it is still obviously a circle round one
  prop rather than a smudge. This was the risk the brief named and it is not one.
- **The pulse is visible without being loud.** 24.7 → 33.8 is 37%, which at stage scale is
  about ten screen pixels of swing.
- **The label runs across the bottom of its own ring**, which the arithmetic predicted and
  which only a screenshot could settle. The name sits 16 units below the prop's feet and the
  ring's lower arc passes through it at about ±20 units either side of centre. It is legible,
  because the ring is slotted into the painter's stack *below* `.iso-labels` and the label
  already carries a dark 3px `paint-order: stroke` halo — so the text is over the arc with its
  own separation. Left as it is; see **Left out**.
- **A middle prop's ring does not touch its neighbours** at full peak, which is the check the
  62.4px spacing above was doing on paper.

## Where the plan was wrong

Three places, and one of them mattered:

- **"Size it from the item's own glyph rather than a fixed radius if that is cheap."** It is
  not expensive, it is *unavailable* — see above. The plan's fallback ("one radius that
  clears the largest glyph is fine") is what was built, but for a better reason than the one
  offered.
- **"The ring is one more thing `paintField` draws … whose shape comes from the same `t`."**
  True, and it needed one more thing than that: 38's scene labels carry `id` and `name` and
  nothing else, so there was nowhere to draw a ring *at*. `fieldScene` now copies each drawn
  prop's tile coordinates onto its label and `fieldFrame` projects them, which keeps the
  screen geometry on the pure side of the line with the rest of the frame.
- **"Two full pulses across the label's window, then gone before the next label arrives."**
  Both halves of that cannot be true of the same window, so the pulses take the first two
  thirds of it and the last third is the gap. Read the other way round — two pulses across
  the whole three seconds and then a hard cut — the ring would vanish at the exact moment the
  next label appeared, which is the one frame the point is trying to make noticeable.

Everything else held. In particular the guess that this belongs beside `fieldFrame` rather
than anywhere near the ceremony registry's contract was right: `ceremony.js` is untouched,
`FIELD` gained no member, and nothing outside `field.js` and one CSS rule knows there is a
ring.

## What stops it coming back

- **`tests/index.html`** holds the arithmetic: the ring is up on the label's first frame and
  gone before the next, it swells and falls back exactly twice, it starts and ends at the
  trough, the scale never leaves its band and is never negative, the opacity is flat and then
  monotonically down to nothing, the ring is centred on the same prop the label names at
  seven values of `t`, there is none on the tail of a label or past the end of the sequence,
  painting draws exactly one stroked yellow circle, it sorts at the prop's own depth and
  below the name layer, painting the same frame twice is the same markup, and the colour is
  in no seat.
- **`tests/ui.html`** does the same thing where it can move: the ring on the real stage as the
  label arrives, `fill: none` and a real stroke width from the stylesheet, centred on the
  prop's own transform, **the radius sampled off the real ticker for two peaks and a band**,
  gone while its own label is still up, and the trap — a re-render that does not move the
  playhead leaves the pulse where it was rather than at the trough. Then all twelve glyphs
  measured against `RING_R * RING_MIN_SCALE`.
- 38's own checks are untouched and green, which is what the brief asked for. The only one
  that came close was "painting the same frame twice is the same picture", and the ring stays
  inside it because `paintRing` re-uses the node it finds and only re-slots it when the depth
  has actually changed.

## Left out

- **The label runs across the bottom of the ring.** Described above, and the two levers were
  both worse: moving the label down while a ring is up changes the layout under the viewer
  for a second at a time, and shrinking the ring below what contains the banner puts a prop
  outside the circle drawn round it. The halo carries it.
- **One radius for twelve glyphs**, so the key and the torch get a ring with a few units more
  air in it than the banner does. A radius per kind is the fix and it is a catalogue that can
  drift; "a rope and a chest are not the same size" is true and it is about four units.
- **Nothing rings a prop that was not drawn.** The ring follows the label, so a rewind onto
  the lay-out line with a prop already in somebody's hands neither names nor circles it —
  which is 38's own standing note about `fieldScene` inherited whole.
- **A `pick_up` beat still gets a bare label.** The point is about the field naming itself at
  the beginning of the competition; nothing else that draws an item label was touched.
- **The ring is not in the accessibility tree in any useful way.** It is a decoration with no
  title and no `aria`, unlike the label it accompanies, which is text. Adding one would be a
  second thing announcing the prop the label already names.
- **Its position is view state, like every animation here.** Reloading mid-pulse starts the
  sequence at label one and therefore the ring with it. Same standing note as 2.36–2.40 and
  4.6.
- **An editor can cut the line the whole sequence hangs on**, ring included. With no editor —
  the default — `uncutCut` keeps every visible beat.
