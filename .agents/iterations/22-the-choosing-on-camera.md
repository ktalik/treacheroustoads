# Iteration 22 — The choosing, on camera

**Points covered:** milestone 2 point 36.

> **36.** In the round table phase, day one (the choosing), when players close their eyes,
> make a visual appearance to the players that the eyes are in fact closed. Then, implement
> a slow animation of Molly slowly walking around the table (twice), and on the second turn,
> Molly is touching the players that she planned to make to join the Toads team. The touch
> should be an animation, similar to the emotion indicators, with a nice animated symbol of
> a hand touching a tip of a head of a frog.

## Built

```
src/world/choosing.js     new — the whole animation: choosingFor() reads the log,
                          walkPose / touchAt / touchPose / walkFrame are its arithmetic,
                          paintWalk() puts one frame on an already-rendered stage
src/world/iso.js          CLOSED_EYES + its shape; frog({eyesClosed}); touchHand();
                          TOUCH_RISE / touchReach(); frogLabelAt() split out of frogLabel
src/world/stage.js        buildScene({eyesClosed}); data-depth / data-occupant / data-seat
                          on the rendered nodes; moveOccupant()
src/world/locations.js    the Pond gains `walk: {x: 6, y: 5.4, r: 4.4}`
src/sim/ceremonies.js     four markers on the record: detail.eyes closed / open,
                          detail.touched per shoulder, and one visible walk line
src/views/day.js          the walk ticker, keyed to the beat; the beat is stretched to
                          hold it; WALK_FRAME_MS
assets/styles.css         .iso-frog-shut, .iso-touch and its parts
tests/index.html          +26 checks — the shut-eye substitution, the circuit, the
                          headroom budget, paintWalk's DOM work, choosingFor's window
tests/ui.html             +12 checks — the ceremony played through the real day view
tests/sim.html            +7 checks — the leak test, on a whole generated day 1
```

Checks: **1034 → 1079**, all six pages green.

## The shape of the problem

`runToadSelection()` already did everything the point describes, in words. Molly says
"close your eyes", picks two or three players, writes *A hand on X's shoulder* into
`mollys-mind`, and says "open your eyes". Two of those lines are visible; the rest are in
the room with the empty audience.

So there were two visible beats to animate across, and the second of them is the line that
*ends* the moment. That is not enough camera time for two slow laps of a table, and there
is nothing to hang the touches on.

## Three decisions that shaped everything else

### 1. The ceremony emits one more visible line, and it names nobody

```js
append(log, {
  roomId: room.id, kind: 'system', phaseId: phase.id, time: phase.time,
  text: 'A chair goes back. Molly walks slowly around the Round Table, once, and then again.',
  detail: { walk: 'round-table' },
});
```

It is the only line the choosing adds to what a player can read, and it is deliberately
nameless: a chair going back and feet on stone is exactly what a room with its eyes shut
would know. It buys a beat with **no speech bubble** — a `system` line has no actor, so
`bubbleKind` says no — which is what makes the walk the whole content of that beat instead
of something happening behind a bubble.

It is appended **after** `agents.chooseToads()` has answered and the per-touch entries are
written. That ordering is the reason `choosingFor` can look *backwards* for the touches and
never forwards: while a day is being generated the player is shown each line as it arrives,
and looking ahead would sometimes be looking at a future that has not happened yet.

### 2. The animation is keyed to the beat, and its position lives in view state

This is the trap the brief warned about and it is the same one 2.21 fell into: the stage is
rebuilt on every render, and the wait ticker renders once a second while generating. The
pattern already in `day.js` is followed exactly —

- `freshBeat` (from `poppedBeatKey`) decides whether this render **starts** the walk or
  merely **repaints** it;
- `state.walkT` holds how far round she is, next to `state.word`, so a render that lands
  mid-circuit puts her back where she was rather than at the gap;
- the ticker calls `paintWalk(svg, …)`, which moves one node and adds or removes hands. It
  never calls `render()` — a re-render per frame would restart the karaoke, the emotion pop
  and the chart along with it.

`tests/ui.html` proves it rather than asserting the intent: it starts the circuit, waits
700ms, clicks the line already on screen (which expands its payload and rebuilds the whole
stage), and checks she is still 20+px out from her chair and has not gone back.

It is a *same beat* rule, not a once-ever one. Stepping off the line and back plays the
circuit again — deliberate, and tested.

**Why `setTimeout` and not `requestAnimationFrame`.** rAF was the first implementation and
it worked in a real browser and was useless in the headless one the tests are driven from:
frames arrived far more slowly than the virtual clock advanced, so the whole circuit
completed in a fifth of a lap and every touch window fell between two frames. A walk that
cannot be checked is a walk that will quietly break. `setTimeout` at 33ms, with the position
read off `Date.now()`, runs identically in both — and reading the clock rather than counting
frames is what keeps a stuttering circuit from outlasting the beat being held open for it.

### 3. It survives a replay because nothing about it is stored

`choosingFor(entries, entryId)` is a lookup over log entries, like `chartFor`. Nothing is
written into the episode, into a scene, into a caption or into anybody's log. So:

- a day reloaded from disk animates identically;
- a rewind into the choosing — which always replays the *whole* ceremony, because ceremonies
  emit no checkpoints — writes the same four markers again and animates the same way;
- the walk needs no session, no memory and no first-time-only state.

The window is bounded by the log's own flags, not by the phase id: `detail.eyes === 'closed'`
opens it and `detail.eyes === 'open'` closes it, and the closing line is *outside* it,
because the eyes open as she says it.

## The secrecy rule

The touch is the whole game. The rule is that **the stage may show it and the log the
players read may not**, and it is kept by not moving the information at all:

- who is touched is `detail: { touched: <playerId> }` on the per-shoulder entries, which are
  in `mollys-mind` — an invisible room, whose audience is empty by construction, so
  `formatForPrompt` and `personalLog` cannot reach it;
- `choosing.touched` never leaves the view. It is passed to `walkFrame`, which turns it into
  coordinates, and the coordinates into a `<g>`;
- no room-visible entry, no beat, no scene caption and no `detail` outside that room carries
  a Toad id.

`tests/sim.html` asserts it on a whole generated day 1, using the sentinel harness's run:
every touch is in an invisible room with an empty audience; the one visible line the walk
hangs on names nobody; nothing visible in the entire ceremony contains a Toad's id **or**
their chosen name; no player's personal log does either; and nor does any scene the editor
kept. The comparison is against what a line *says* — text, detail, actor, addressee — and
deliberately not against `audience`, which of course lists the Toads, because the players
can see each other.

## Shut eyes are scene state, not a trait

The anti-tell property of iteration 20 is that a frog's drawing is a pure function of its
seat and of nothing else. Shut eyes would break that if they went anywhere near
`appearance.js` — so they did not. `CLOSED_EYES` lives in `iso.js`, is not in `EYE_TYPES`,
is not `HOST_EYES`, is dealt to no seat by `appearanceForSeat`, and reaches `frog()` as a
flag about the **scene**: it is true for every player on the stage or for none of them.
`tests/index.html` renders the choosing twice, with roles dealt and without, and asserts
every `.iso-frog` is byte-identical with the eyes shut just as it does with them open.

Molly keeps `HOST_EYES` throughout — `frog()` ignores the flag for the host — because she is
the one walking round.

The shape itself: the eye bulge keeps its outline so the head does not change silhouette,
but the white ball and the pupil are gone. That absence is most of what actually reads at
the ~55px a frog is drawn at — the eyeball is the only fill on a frog's face — and a lid
bowed down into the bulge, with a lash at each end, is what makes it "shut" rather than
"unfinished".

## The circuit

The Pond's location now owns its own geometry: `walk: { x: 6, y: 5.4, r: 4.4 }`. The radius
is not a taste — 4.4 is the number for which the top of the circle, where `gapTop: true`
leaves the ring open, *is* `host: { x: 6, y: 1 }`. The walk therefore begins and ends exactly
where Molly already stands, so nothing has to slide into place before it or be put back
after it. It also clears the seats at 3.2 by 1.2 tiles, so she passes behind the chairs.

Two laps over `t` in 0..1, and a frog sitting at angle θ is touched when she passes it on the
**second**: `touchAt(θ) = (θ − start + 2π) / 4π`, which is always in the back half. The
touches are therefore ordered, spaced and derived — there is no list of "when" anywhere, only
where each frog is sitting.

**Painter's order had to move with her.** The stage sorts whole objects by `x + y`, so a
walker fixed at her chair's depth would be drawn behind the frogs she passes in front of.
`renderScene` now stamps `data-depth` on every drawable and `data-occupant` on every frog and
name, and `moveOccupant()` re-slots her node — one `insertBefore` a frame, against a
re-render of the whole stage.

## The hand

`touchHand()` in `iso.js`, stroke-first like everything else. Three nested groups, for the
reason written down twice already in CLAUDE.md: the outer one positions, the middle one is the
frame the walk writes, and the tilt lives one level further in where nothing overwrites it.

Two things it did not survive first contact with:

- **A square-on hand is not a hand.** Four even fingers under a dome, with a cuff above,
  rendered as a rake standing in a bucket. It took a 13° tilt, a thumb out to one side, a
  knuckle line across the back and unevenly long fingers before a screenshot read as a hand.
- **A fixed reach is a distance from the floor, not from the head.** `TOUCH_REACH = 46`
  screen units cleared the tallest frog the catalogue can build and left a visible 13px gap
  over a small one. It is now `TOUCH_RISE = 30` in the frog's **own local units**, one unit
  clear of `FROG_RISE`, scaled by that seat's build — so the hand lands on the crown at every
  size. `tests/index.html` checks it against every seat, and checks
  `TOUCH_RISE × the largest scale + TOUCH_HAND_H` against `BUBBLE_HEADROOM`, which is the
  budget that decides every scene's zoom in the whole castle.

The hand is drawn in **Molly's** colour, not the touched frog's. A seat's colour is the one
thing on this stage that says who somebody is; tinting the hand with it would read as that
frog having changed, which is the one thing a look may never say (1.4).

There is no CSS animation on it. The descent, the press and the lift come from `touchPose(p)`,
a pure function of how far through the touch window the walk has got — because the timing has
to be the *walk's* timing, and a second clock would drift away from it.

## Pacing: the beat is stretched, deliberately

`WALK_MS` is 18000 — nine seconds a lap — divided by the playback speed the user has already
chosen, so somebody who wants it over with turns the existing slider and no new control was
invented. The walk beat is a `system` line with no words, so it would otherwise fall back to
`MIN_BEAT_MS` and cut her off a sixth of the way round; `beatDuration()` holds it for
`max(natural, (WALK_MS + 700) / speed)` instead.

This is the only beat in the day held for longer than its own words, and the choice was made
knowing iteration 19's history — the owner asked for a timed hold on the floor chart and then
retracted it, preferring something continuous. The difference is that a chart is an overlay on
a line somebody is saying, and this beat *is* the animation: there is nothing behind it being
gated. The circuit also runs whether or not playback is running, so stepping onto the line
plays it rather than freezing her mid-stride.

## Left out

- **An editor can cut the walk line.** With no editor — the default for a new season —
  `uncutCut` keeps every visible beat and the ceremony always plays. A season *with* an editor
  hands the phase to a model that decides which beats to keep, and it may drop the walk line
  like any other; the choosing then reads as it did before this iteration. Protecting
  particular lines from the cut would be a new rule about what an editor is for.
- **A per-brow height table.** `TOUCH_RISE` tracks the build but not the brow, so a
  `bare`-browed frog is touched with about five pixels to spare where a `ridge`-browed one of
  the same size is touched exactly. Closing that would mean a height per brow id.
- **The walk does not slow down for a touch.** It is linear the whole way round; the hand's
  own animation is what marks the moment. Easing into each shoulder would make `touchAt`
  non-linear and the ordering test much harder to state.
- **Molly still has no name tag.** `buildScene` gives the host occupant no `label`, so
  `frogLabel` draws an empty one — true before this iteration and unchanged by it, but very
  visible now that she moves.
- **Nothing animates the walk in an exported still.** A paused frame shows her wherever the
  clock left her, which is correct, but a day resumed on the walk beat from a *reload* starts
  the circuit again from zero rather than from where it was — `state.walkT` is view state, not
  day state, and putting it on the day would be storing presentation in the episode.
