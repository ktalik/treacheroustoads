# Iteration 36 — Five small tweaks

**Points covered:** `PROJECT.md` section 4 (Small UI tweaks) points **1, 2, 5, 7, 12**.

> **1.** When clicked "<" to collapse the sidebar "Day log", the "> Log" button appears, and it
> partially visible. Make it a ">" button instead (without text) and make it smaller.
>
> **2.** Make the boat bigger on the Arrival By Boats, it does not fit the frogs visually.
>
> **5.** Do not autoscroll the scrollbar of the horizontal timeline, on each click of a timeline
> element.
>
> **7.** Add more pause after the "reasoning" popup. Also make the reasoning popup larger.
>
> **12.** Make the player name in the message box title even bigger.

## Built

```
src/views/day.js       the collapsed log's button; `state.timelineScroll` and
                       `restoreTimelineScroll()`; `CARD_TAIL_MS` and `cardMs()`,
                       used by `beatDuration` and `beatRemainingMs`
src/world/iso.js       `boat()` is a hexagonal plan-form with a taller lip and
                       six ribs; BUBBLE_TAB_H 23 → 27, BUBBLE_TAB_BASELINE
                       17 → 20, HEADER_CHAR_W 10.7 → 13.2, so BUBBLE_HEADROOM
                       150 → 154
src/world/locations.js BOAT_W/BOAT_H (6.8 × 3.4), BENCH_ALONG/BENCH_SIDE,
                       BOAT_STAGGER 2.2 → 3.1, and a lone boat centred
src/world/stage.js     a boat sorts by its far end, so it is painted behind its
                       own passengers
assets/styles.css      `.thought-card` 80% → 92% and 660 → 860px;
                       `.thought-text` 1.05 → 1.15rem and 190 → 215px;
                       `.iso-bubble-header` 17 → 21px
tests/index.html       +9 — the hull as plan geometry, containment, boat-to-boat
                       overlap, the painter's order, the staggering
tests/ui.html          +25 — the collapsed button measured in a real 60px
                       column, the timeline's scroll, the card's size, 4.7's
                       pause as arithmetic, 4.12's name size and its tab
```

Checks: **1473 → 1507** (`index` 610 → 619, `ui` 417 → 442; `sim` 208, `game` 106,
`estimate` 26, `storage` 106 all unmoved), all six pages green. No call count moved:
nothing here touches generation.

## The five, one at a time

### 1 — the collapsed log button

`›  Log` at `btn-sm` in a 60px column, and the numbers are the whole story. Probed in a real
collapsed panel at its real width:

```
                    intrinsic width   height    column's content box
before  btn-sm ›  Log      65.6px     78.8px           33.0px
after   btn-xs ›           30.3px     39.8px           33.0px
```

So it was not "partially visible" by a few pixels: the button was **twice** the width of the
box it lived in, the word wrapped onto a second line, and the panel's own `overflow: hidden`
cut it. A bare chevron at `btn-xs` fits with 2.7px to spare. The word survives as `title` and
`aria-label`, which is the only thing it was doing for anybody once it was unreadable.

**The check had to build its own column.** `tests/ui.html` runs in an 800px window, below the
900px breakpoint where `.player-layout.is-log-collapsed`'s 60px column stops applying — so the
panel on screen there is full width and measuring it proves nothing (the first version of the
check passed vacuously, 737.1 ≤ 737.1). It probes a real `.log-panel.is-collapsed` pinned to
60px instead, with `justify-self: start` so it measures the button and not the column.

### 2 — the boat, and the arithmetic that says how big it has to be

The plan said "widen the hull (and its depth, if the two rows need it)". **That is not enough
and could not have been**, which is the substantial thing this point turned out to be.

The old hull was a **kite**: bow, one point either side, stern. So it had its full beam at
exactly one station and tapered to nothing at both ends — and `benches()` puts the end pairs
2.4 tiles from the middle, where a kite of any size is already narrow. At `x = -2.4` the old
hull was ±0.24 tiles wide against seats at ±0.8. Measured in screen pixels, on a five-seat
boat:

```
                            old kite 6.6 × 2.1     new hexagon 6.8 × 3.4
frog past the hull's ends          +28.1px               -0.5px  (contained)
seat anchor vs the hull edge       -15.1px               +13.4px (inside)
```

A frog's feet were a third of a tile outside the boat and its body hung 28px past the ends.
**It cannot be fixed by scaling**: to carry 1.4 tiles of half-beam out to 2.4 a kite would
have to be about sixteen tiles long, in a river thirteen wide. So the plan-form is a hexagon
now — full beam amidships, tapering only over the last tenth at each end, which is what a
boat's waterline plan looks like anyway.

**The size is solved, not chosen.** Containment fixes one number:

```
frogs' screen half-width  = (BENCH_ALONG + BENCH_SIDE) * TILE_HALF_W + FROG_REACH * maxScale
                          = (2.4 + 0.8) * 26 + 30.74  =  114.0px
hull's screen half-width  = (BOAT_W/2 - bow + BOAT_H/2) * TILE_HALF_W
                          = (3.4 - 0.68 + 1.7) * 26   =  114.4px
```

That expression, `BOAT_W/2 - bow + BOAT_H/2`, is the hull's screen half-diagonal, and it is
the *only* thing containment constrains — every hull that holds its cast has the same screen
bounding box (234 × 117 against the old 172 × 86). Length and beam are free to trade against
each other inside it, and that freedom is what the search used.

**Two things the plan asked to be checked, and one it did not.**

- **The boats collide, and the stagger had to pay for it.** A hull 117px tall on screen does
  not fit the gaps a hull 86px tall left. `BOAT_STAGGER` went **2.2 → 3.1**; at 2.2 the new
  hulls overlap at every boat count. At 3.1 they clear each other by **11.3px (2 boats),
  5.8px (3) and 2.4px (4)**, with every hull still on the water. Of the 269 length / beam /
  taper / stagger combinations searched that hold their cast at all, that is the *only* one
  that clears all four counts — the four-boat case is what binds, and it binds hard.
- **A lone boat is centred instead of staggered**, which is new. The stagger exists to
  separate boats and there is nothing to separate; at 3.1 an off-centre single boat put its
  bow exactly on the far bank. This is also the common case: **each boat is its own room**, so
  a played arrival shot draws one boat, and only the pre-generation phase preview ever shows
  all of them.
- **The bench spacing was not changed.** The plan flagged 2.4 as below CLAUDE.md's 2.6 rule,
  and it is: the two frogs facing each other across the benches sit 46.5px apart on screen
  against a 61px frog, so they overlap and still do. Widening the benches widens everything
  that has to contain them, and this point is about the boat. Said here rather than fixed.
- **The thing nobody asked about: the hull is filled, and depth sorts whole objects.** At the
  beam it needs, the boat's polygon covers the bow pair's feet — they sit a whole tile behind
  its centre. Nothing can be moved out of the way (they are sitting in it), so the container
  sorts behind everything it contains: `stage.js` keys a boat on `depth - w/2 - h/2`, past its
  most distant plan corner. Without it the new hull paints over two frogs' legs, which the
  old one was too small to reach.

**One frame did rezoom, and it is the preview.** With all boats on stage the bigger stagger
moves boat 1 further up-left, so the river's viewBox went **434.7 → 446.4** (+2.7%). The
*played* shot went the other way: one boat, centred, gives 415.2 → 386.6, so the boat is drawn
**7% larger** on top of being 30% bigger in tiles.

### 5 — the timeline keeps its scroll

Exactly the pattern the plan described, and the third instance of it: `state.timelineScroll`
beside `state.logScroll` (2.13, 2.15) and `state.detailScroll` (2.26), with
`restoreTimelineScroll()` at the tail of `render()` beside `restoreDetailScroll()`. Nine
phases in about 800px of bar, rebuilt every render, and `goToScene` renders — so every click
threw the bar back to "Arrival by boats".

**No `scrollIntoView`, deliberately**, as the plan required: the point asks for the scrollbar
to stop moving, not to move somewhere better, and a bar that re-centres itself on every beat
is the bug 2.13 cured the log panel of. There is a check for that too — a line step must not
move the bar either.

One wrinkle in the test rather than the code: a programmatic `scrollLeft` fires its own
`scroll` event only at the next rendering opportunity, which the headless runner does not
reliably reach between two awaits, so the check dispatches the event the way a user's scroll
would.

### 7 — a larger card, and a pause after it

**The pause** is `CARD_TAIL_MS = 1500`, and `cardMs(durations, speed)` is `beatMs` plus
`CARD_TAIL_MS / speed` — pure and exported, so the pacing is checked as arithmetic without a
running player, exactly like `beatMs`. `beatDuration` uses it whenever a card is up, and so
does `beatRemainingMs`, because a card resumed part-way still owes its pause at the end. It is
divided by the playback speed like every other duration in the player; the checks assert that
rather than the number.

**Larger turned out to mean wider, and the plan did not know that.** It expected `.thought-card`
to grow in both directions. At the owner's 1536 × 718 the stage frame is about 330px and the
card was already within a few pixels of its own `max-height: calc(100% - 32px)` — and not
because of the text: the **frog column** sets the height (148px of drawing plus the identity
row 4.9 put under it, ~243px), so the text window has 243px of room it was not using and the
card has none at all. Height was the one dimension with nothing in it.

Width had plenty, and it was the *percentage* that bound, not the pixel cap: `min(660px, 80%)`
measured 620px of a 775px stage, so raising 660 alone would have done nothing.

```
                     before              after
card width      min(660px, 80%)     min(860px, 92%)     620px → 808px at 1536×718
thought type        1.05rem             1.15rem
thought window       190px               215px          4.4 line boxes → exactly 5
```

The window is a whole number of line boxes on purpose: `lineScroll` snaps `scrollTop` to them,
and half a line at the bottom of the window reads as a bug. And the wider box is what stops the
title wrapping to two lines, which is what used to push the card into its own cap.

**Iteration 29's checks needed nothing**, as the plan hoped and as 29 designed for: every one
of them reads `clientHeight`, `scrollHeight` and `lineHeight` off the box rather than assuming
any of them, so a 215px window at 43px a line is the same arithmetic as a 190px one at 38.4px.
They are green untouched. Checked with a long thought and a short one, both on the real
stylesheet.

### 12 — the name again, and the price

`.iso-bubble-header` is **21px**, up from 17px (4.11) and 14px before that. It is now larger
than the 18px of the speech itself, which is a deliberate line to cross: the name is a label,
not prose, so it may outrank the line without competing with it.

**`HEADER_CHAR_W` moved in the same edit, measured rather than scaled.** Across every name the
game has produced plus three long invented ones, at 700 weight:

```
units a character, 700 weight     17px    21px
Willowmere (the widest measured)  9.79   12.09
Bramble                           9.74   12.03
Molly                             9.27   11.45
Dill (the narrowest)              6.93    8.56
HEADER_CHAR_W                     10.7    13.2   — 13.2 / 12.09 = 1.09, which is
                                                   the margin 10.7 had over 9.79
```

`HEADER_BOLD_CHAR_W` is untouched because the model is untouched at 14px, which is what keeps
the name the bigger of the two rather than both being louder.

**The tab, and the headroom:**

```
before:  58 + BUBBLE_TAB_H(23) + 2*24 + PAD_TOP(6) + PAD_BOTTOM(15)  = 150
after:   58 + BUBBLE_TAB_H(27) + 2*24 + PAD_TOP(6) + PAD_BOTTOM(15)  = 154
```

The tab is 27 because the face's cap height is 0.72em and its descenders reach 0.235em below
the baseline: at 21px that is 15.1 and 4.9, so a baseline at 20 leaves 4.9 units of air over
the caps and 2.1 under the descenders — the proportions 4.4 measured at 17px, held.

**And this four is not paid for, which 4.3 + 4.4's five was.** There was nothing left to fund
it with: `BUBBLE_PAD_TOP` is already down to the six units a line of speech needs under the
box's top edge, and `BUBBLE_PAD_BOTTOM` is *solved* against the emotion badge
(`padBottom >= EMOTION_BADGE_R - 5 = 14`), so a unit off either puts ink back under the badge —
which is the bug 4.3 existed to fix.

### What rezoomed, and by how much

`minY` is `min(wallTerm, highestOccupant - BUBBLE_HEADROOM) - pad`, so only rooms where the
second term binds move at all. Six-player cast, every phase of days 1 and 2, viewBox height in
user units. The "before" column is with 4.2's boat already in, so this table is 4.12's cost
alone:

| scene | binds | before | after | Δ | % |
|---|---|---|---|---|---|
| castle hall — introduction/greeting, chats, afternoon | wall (by 8.7) | 385.0 | 385.0 | 0 | — |
| the ending card — the endless stair | no occupants | 286.0 | 286.0 | 0 | — |
| the river — arrival by boats | bubble | 446.4 | 450.4 | +4 | 0.90% |
| the grounds — competition, the result | bubble | 438.6 | 442.6 | +4 | 0.91% |
| the Pond — the choosing / Round Table | bubble | 397.0 | 401.0 | +4 | 1.01% |
| the Chimney Room — evening | bubble | 365.3 | 369.3 | +4 | 1.09% |
| the secret chamber — Toads Meeting | bubble | 346.0 | 350.0 | +4 | 1.16% |

**Six of the ten scenes in a day, by 0.90–1.16%.** Five distinct rooms; the castle hall carries
three phases of the day and did not move, and its slack against the headroom fell 12.7 → 8.7,
so it is now within nine units of becoming bubble-bound as well. Before/after screenshots at
1536 × 760 of the Pond, the castle hall and a boat are indistinguishable as scenes — the Pond's
floor edge moves about two pixels — and plainly different as *names*: "Molly" and "Bramble" are
a quarter larger in the tab.

**Is a quarter of a name worth one per cent of zoom?** The name is what a viewer looks for on a
stage of six frogs and the zoom is invisible without a diff of two numbers, so it is landed —
but this is the second iteration in a row to spend `BUBBLE_HEADROOM` on the same two lines of
type, it has now gone 145 → 150 → 154, and there is nothing left to pay with. A third increase
would have to come out of the frogs, the two-line window, or the badge. That is Konrad's call
and this is the number to make it on.

## Where the plan was wrong

- **"Widen the hull (and its depth, if the two rows need it)" understates 4.2 by a lot.** The
  hull's *shape* was the fault, not its size, and the fix cost a plan-form, a painter's-order
  rule and a bigger stagger. See above; it is the one point in this iteration that was not
  small.
- **The plan quoted `boat(x, y, w = 4.6, h = 1.9)`.** Those are the defaults; `boatRooms()`
  passed `6.6 × 2.1` and always has, so the boat on screen was half a tile longer than the
  plan thought. The default is now `boatRooms`'s own size, so the two cannot disagree again.
- **"A taller box should need no arithmetic changes — verify that."** Verified, and it is true
  — but the plan expected the box to get taller, and it could not: the frog column already
  sets the card's height and the card is already at its cap at the owner's viewport. What
  4.7 bought is width.
- **The plan expected 4.12 to be simply "more of 4.11".** It is arithmetically, but 4.11's
  five units were *funded* (a 21-unit header row became a 23-unit tab, and the top padding came
  down) and 4.12's four are not. That is worth saying out loud rather than presenting the two
  as the same kind of change.
- **`tests/index.html`'s "the tab starts at the box's own left edge" was comparing against half
  the box's width**, and both paths round to one decimal — so an odd width put the drawn edge
  half a rounding unit away from half the width. 4.12's wider `HEADER_CHAR_W` produced the
  first such width and the check failed with nothing wrong. It compares against the box's own
  drawn left edge now, which is what its name says.
- **A latent flake in the divider drag, fixed in passing.** "Dragging right widens the log"
  depends on `playerLogWidth` from localStorage: the width is capped at `layout - 360`, so a
  run that dragged to the cap and saved it made the *next* run's drag a no-op. Invisible under
  `run-tests.sh`, which uses a fresh profile per page, and reproducible in one minute against a
  reused one. The check resets the width with the divider's own double-click first.

## What stops it coming back

- **`tests/index.html` (+9)**, plan geometry and painter's order only: the hull is a six-point
  plan and not a four-point kite; the outline it draws is *exactly* the hexagon the containment
  arithmetic measures against (without this the two could agree about a boat nobody draws);
  every seat in every boat is inside its own hull and no frog's body reaches past either end,
  at casts 5 through 20; no two hulls overlap at any of those; a lone boat is centred and two
  are staggered evenly either side; every hull stays on the water; and every frog in a boat is
  painted in front of it.
- **`tests/ui.html` (+25)**, everything that needs a real stylesheet or a real layout: the
  collapsed button is a bare chevron with an accessible name, at the smaller size, and fits a
  real 60px column — with the button it replaced measured in the same probe, so the record's
  numbers are the test's numbers; the timeline is a scrolling bar, its offset survives the
  render a click causes, and a line step does not move it either; the card is wider than the
  80% it was, its window is a whole number of line boxes and at least five of them, and it
  still fits its frame; `cardMs` is longer than `beatMs` by exactly `CARD_TAIL_MS` and that
  difference scales with the playback speed; and the name is ≥ 20px, larger than the speech,
  with the longest realistic name and model still inside their tab.
- Iteration 29's eleven card-scroll checks are green **untouched**, which was the requirement.

## Left out

Section 4's two remaining points:

- **6** — animating the competition's item labels, three seconds each, before the next line.
  A playback-timing change, and closer to an iteration of its own than to a tweak; 4.7 has
  since added the vocabulary it would want (`cardMs`, a tail divided by the speed).
- **13** — the "sad" face reading as angry. Untouched here, and note the numbering: a new point
  12 was inserted after iteration 34 landed, so 34's record calls this one **12**.

And three standing notes this iteration touched without closing:

- **The two frogs facing each other on a bench still overlap** — 46.5px apart on screen against
  a 61px frog. 4.2 made the boat hold them; it did not sit them further apart, because that
  widens everything that has to contain them.
- **Four boats in a thirteen-by-nine river is now a 2.4px gap**, where it used to be 17px. The
  river's screen area holds about four hulls of this size and no more, so a cast of 21 (five
  boats) would overlap in the preview. Only the preview: a played shot draws one boat.
- **`BUBBLE_HEADROOM` has no slack left.** 145 → 150 → 154 over two iterations, both times for
  the type in the bubble, and the two paddings either side of the speech are now at their
  floors. The next request for a bigger anything in that box comes out of the scene.
