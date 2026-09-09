# Iteration 25 — The endless staircase

**Points covered:** milestone 2 point 40.

> **40.** After that, make an ending screen section, with an endless staircase that Molly is
> walking with the sealed envelope, wearing a robe. Write some nice ending screen text,
> inviting for the next episode. The staircase is spiral, and is rotating, while the Molly is
> stationary.

## Built

```
src/schedule.js           the `ending` phase, last on both days: 20:00, The Envelope,
                          `the-spiral-stair`, host: false
src/world/locations.js    the-spiral-stair — the one entry that is not a room: void
                          ground, no walls, no objects, `anchors: null`, and a `stair`
                          axis; placeOccupants returns an empty cast for it
src/world/staircase.js    new — endingFor() reads the marker, stairFrame/stepPhase/
                          stairDepth are the arithmetic, paintEnding() puts one frame on
                          an empty stage, endingCard() is the HTML layer over it
src/world/ceremony.js     ENDING, a fourth registry entry, and `overlay` — the first
                          optional member on the contract
src/world/iso.js          floor() draws nothing for `ground: 'void'`;
                          robe().place(x, y, z); envelope().pose({scale})
src/sim/engine.js         ENDING_PHASE; roomsForPhase seats nobody on the stair; the
                          phase writes one line and skips its own header; endingText()
                          beside HOST_TASKS
src/sim/session.js        estimateCalls: `present = 0` for the ending phase
src/views/day.js          the registry's `overlay` on the stage frame
assets/styles.css         .iso-stair and its parts; .ending-layer and the card
tests/index.html          +47 checks — the periodicity, the fixed Molly, the two texts,
                          the phase list for both days, the void ground, the fade
tests/ui.html             +14 checks — the ending played through the real day view, plus
                          three fixes to checks 2.40 knocked over (below)
tests/sim.html            +8 checks — the envelope stays shut, on two generated days
tests/estimate.html       +4 checks — the ending costs nothing, and `fromPhase` by id
```

Checks: **1235 → 1290**, all six pages green. (Per page: index 505→552, sim 191→207,
ui 324→338, game 95, estimate 21→25, storage 73.) One day of six players at ten actions a
phase went from **390 calls to 391** with an editor, and the estimate from 246..640 to
**247..641** — the one editor cut for the new phase and nothing else. With no editor, which
is the default for a new season, the phase costs **nothing**: 381 calls, 237..631.

## The schedule change landed on its own first

A new phase has never been free — 2.31 inserted one mid-list and dropped the whole afternoon
by slicing `STANDARD_PHASES` by index — so the phase, the location, the entry and the call
estimate went in and went green before a single line of the stair was drawn. That order paid
for itself immediately: four checks in three other pages were keyed to nine phases or to the
*last* phase, and finding them with nothing else in flight made each one obviously a stale
assumption rather than possibly a new bug.

The one that mattered most was in `tests/estimate.html`: 2.38's "the first night costs one
extra call per Toad" measured the Toads Meeting as `phasesForDay(n).length - 1`, which
silently became the ending screen. It counts by id now.

The other three were in `tests/ui.html` and none of them was about the ending at all:

- **The bubble test was riding a race.** By section 6 the day has been generated twice and
  playback has been running the whole time, so where the playhead sits depends on how long
  generation took. It had been landing somewhere with speech; one more phase pushed it onto
  the sealing, whose beat is held open for twenty-two seconds of animation, and ten seconds
  of looking for a speech bubble found nothing. It now rewinds to the first cut phase — the
  boats, where everybody introduces themselves — and then presses Play. The block after it
  also pauses playback, which it used to get by accident: playback reached the end of the day
  before section 6 started and stopped itself there.
- **A missing bubble took the whole page down.** `bubble.querySelectorAll` on null threw, so
  the page reported no title at all and every check after it was lost. A missing bubble is a
  failing check; it must not be a dead page.
- **"the call info goes back to its full size" was a one-character coincidence.** It asserted
  `style.fontSize === ''` at full width — true only if the untouched text happens to fit, and
  `scene 1 / 10` is one character wider than `scene 9 / 9`. What the fit actually promises is
  that it gives back the room it took, so that is what the check says now.

## The illusion is arithmetic

A spiral of `STAIR_STEPS` treads to the revolution is periodic: turn the flight by one
tread's angle, drop it by one tread's rise, and you are looking at exactly what you were
looking at before. So the animation's period is one **step**, not one revolution, and
`stairFrame(t)` and `stairFrame(t + 1/STAIR_STEPS)` are *byte-identical* — not similar. The
test says so as a string comparison over the projected corners, and a screenshot at two such
times came back with the same MD5, which is a nicer proof than the test.

Two consequences are the whole design:

- **The geometry uses `stepPhase(t)`, never `t`.** The drawn index range is fixed and the
  treads slide within one step. Using `t` directly is the same picture for the first step and
  then a flight descending 120px a revolution out of the bottom of the frame for ever — which
  is what the first version did.
- **Molly is stationary because the stairs move under her**, drawn at one fixed point and
  never translated at all. Her height is the *middle* of the range the tread under her sweeps
  through as it passes, so the half-tread of slack is shared either side rather than showing
  up as a step she is standing through.

The seam is the one place the periodicity shows: each period both ends of the range slide
down a tread and snap back, so somewhere a tread appears and a tread vanishes. `STAIR_REACH`
puts both ends off screen — and because the log column is draggable, "off screen" is not a
fixed distance, so the last `STAIR_FADE` treads at each end ramp to nothing as well. The ramp
is keyed on the tread's *position in the flight* and never on its index, or it would be a
flicker rather than a fade.

## Three numbers came out of screenshots, and one of them was the drawing

The plan said to expect two or three redesigns and to judge each from the picture. It took
four passes, and only the third changed anything structural.

- **`STAIR_RISE` has to match the climb of one revolution to the height of the flight's own
  ellipse.** This is the one that turned a bad drawing into a good one. A revolution climbs
  `STEPS * RISE * UNIT_Z`; a circle of radius `STAIR_R1` projects to an ellipse
  `2 * R1 * TILE_HALF_H * √2` tall. At 0.5 the climb was the larger by a quarter, so every
  turn closed into a disc with clear air above it and the picture was **three flying saucers
  on a pole**. At 0.38 the two match, the turn arrives back at the front exactly where the
  turn below it left off, and the flight is one continuous helix top to bottom. The test
  checks the *match*, not the number, because either radius or rise may move again.
- **`STAIR_SKIRT`.** One tread's worth of skirt under each tread hides nothing: the far side
  of every turn showed straight through the near side. At 2.2 treads it is a continuous
  opaque helical band, which is what a spiral stair's outer stringer does. Darkening the
  tread *tops* to hide the far side as well was tried and reverted — at two thirds opaque
  they swallowed the skirts, and the skirts are the darkest thing in the drawing and the
  reason it has depth.
- **The radial riser was drawn and then deleted.** A second filled face across each tread's
  radial edge is the step you would actually climb, and at 55 treads it filled the middle of
  the picture with crossing lines and cost the flight its shape.
- **The composition is the stair on the left third and the card on the right half.** Centred,
  the card was laid straight over Molly and neither could be read. The axis is off-centre in
  `locations.js` — one coordinate up and the other down, which is a pure screen-horizontal
  shift because `sx ∝ x − y`, and leaves `x + y` and therefore the vertical centring alone.
- **The envelope is two thirds the size, at hand height, off to one side.** Centred at full
  size it is 36 units across against 48 units of shoulder and read as a shield strapped to
  her front, covering the sleeves — which are the strongest cue that the robe contains a
  person.

## The card is HTML, and the registry grew a member for it

The plan was right about the card following 2.41's rather than the speech bubble's: an HTML
layer over `.stage-frame`, geometry in px, only the type in `rem`, because anything drawn
inside the isometric `<svg>` is scaled by the viewBox and this text is the one thing on screen
the viewer is meant to read. No karaoke — a title card is read at a glance; the karaoke exists
so a long line of *speech* is never lost, which is a different problem.

What the plan did not say is how it reaches the stage. `day.js` could have tested
`active.ceremony.id === 'ending'`, which is exactly the hand-wiring `ceremony.js` was built to
remove, so the registry gained one **optional** member: `overlay(data, opts)`, called with
`?.`. Only the ending has one, and there is a check that says so.

One CSS trap on the way: `.ending-layer` was a grid with `justify-content: end`, and a single
auto-sized track fills its container, so there was nothing to distribute and the card came out
flush left over the stair. It is absolutely placed now.

## The words are authored, and that is a secrecy decision

`endingText()` sits in `engine.js` beside `HOST_TASKS` — two templates keyed on the day number
and on `winner(season)`, and no model call at all. The argument for asking Molly is real: she
is a configured model, she is the host, she is the one on the stair. It loses on one thing that
is not cost. **Molly knows what is in the envelope.** Her prompt would have to be either
starved of the day she has just hosted or trusted not to say the name, and a schema
description is a request rather than a guarantee. A fixed string cannot leak.

`tests/sim.html` proves the property rather than arguing it, on both generated days: the
ending is one line, in a room of its own, with no actor; it does not contain the sealed
player's id or their chosen name; it names no player at all; its audience is empty and it
reaches nobody's personal log.

One typographic rule fell out of the first draft, and it is worth writing down: **no spaced em
dash in a `system` line.** `tests/sim.html` counts phase headers by looking for `" — "`, so
"she always does — and somewhere above her" made the ending card a tenth phase header. There
is a check for that now too.

## The phase is the cheapest one in the day

`roomsForPhase` seats nobody on the stair, and everything else follows for free: the floor
loop finds an empty room and stops before asking anything, there is no host turn and no
ceremony, and `estimateCalls` mirrors it with `present = 0`. The phase **header** is skipped as
well — a header names the room as a *structure*, and the stair has no walls, no objects and no
floor to name; skipping it also means the phase writes exactly one entry, and one entry is one
shot, which is what the animation hangs on. With two entries the first would have been a blank
void with no stair on it, because `paint` only runs on the beat the animation owns.

## Left out

- **The stair overlaps the caption.** The caption owns the bottom-left corner of every frame
  and the flight runs from the top of the frame to the bottom through it. Both stay legible —
  the caption carries a text shadow — and the card has the right half to itself, but moving
  the axis right to clear the caption would push the card off the frame.
- **It comes to rest after three turns.** `stairEnd()` is `STAIR_TURNS` and the ticker stops
  there, on the frame it set off from (`t = 3` lands on `stepPhase` zero). Keeping a timer
  alive indefinitely on a screen nobody is watching is worse than a still frame, and the beat
  can be stepped onto again.
- **The drawing is the same every night.** `detail.ending` carries the day and the winner and
  the card prints them, but nothing about the stair itself counts the season down — no lamp
  per removal, no shortening flight. That would be state on the ending rather than a template.
- **An editor can cut the one line the whole screen hangs on.** The same standing limitation
  as the walk, the arrival and the sealing, and this is its worst case: the ending phase writes
  *only* that line, so a cut takes the whole screen rather than a moment of it. With no editor
  — the default for a new season — `uncutCut` keeps every visible beat.
- **`state.animT` is view state.** Reloading on the ending beat starts the flight again from
  frame one, which for this animation costs nothing anybody could notice: the picture repeats
  every 583ms.
- **The newel is two unfilled lines.** A filled column would have to be split front from back
  to sort against 55 treads that pass on both sides of it, and in a stroke-first world two
  faint verticals read as a shaft. One of them is usually behind a tread's skirt, so the
  drawing often shows only one.
- **`STAIR_REACH` is 34, which is 69 treads and about 200 attribute writes a frame.** It is
  sized for the worst frame shape the draggable divider allows rather than for the owner's
  window, where about 25 would do. It measures fine at 30fps; if it ever matters, the reach
  could be computed from the built scene's viewBox instead of being a constant.
- **Point 43 will want an animated *title* screen per phase, with Molly saying something
  catchy.** That is a different shape from this one — nine of them, generated rather than
  authored — and the reason the ending card can be a fixed string is that it is the one screen
  with a secret behind it.
