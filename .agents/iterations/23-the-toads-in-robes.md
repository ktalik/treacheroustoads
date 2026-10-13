# Iteration 23 — The Toads in robes

**Points covered:** milestone 2 points 37, 38, 39.

> **37.** Before the Toads Meeting begins, make another animation of the Toads members
> walking into the secret chamber in robes, wearing robes in such a way we cannot know who
> they are. Hide names. After a few seconds of standing in front of the table, they put
> down the robes heads, and we see their faces, and the names of the players appear.
>
> **38.** When it's the first day of that Toad joining the Toads team (or all Toads), then
> ask for every Toad reaction with additional prompt.
>
> **39.** After the Toads Meeting, make another animation of the Toads writing their
> selected kill on a sheet of paper, and putting into an envelope, then sealing the envelope
> with a red candle, then leaving the room and envelope left on the table. Then, Molly
> walking in, wearing a robe, and taking the envelope.

## Built

```
src/world/ceremony.js     new — the registry: one contract, three animations, and the
                          lookup that says which one owns a beat
src/world/robes.js        new — the robed arrival: robesFor() reads the log, robesFrame /
                          fileInWindow / hoodBack are its arithmetic, paintRobes() puts one
                          frame on an already-rendered stage
src/world/sealing.js      new — the sealing: the six shots in the order the point gives
                          them, and a robed Molly who is not an occupant of the room
src/world/iso.js          robe() and its four constants; sheet(), envelope(), candle();
                          WAX_RED; ROBE_HOOD_COLLAPSE
src/world/palette.js      ROBE_COLOR — one colour for every hooded figure, Molly included
src/world/stage.js        slotByDepth() split out of moveOccupant, so an animation can
                          bring its own nodes and still sort into the painter's stack
src/views/day.js          one ticker instead of three: state.animT, activeCeremony(),
                          beatDuration off the registry; ANIM_FRAME_MS, ANIM_TAIL_MS
src/sim/ceremonies.js     runToadsArrival() — the arrival line and the first-night
                          reactions; detail.sealing on the entry that was already there
src/sim/engine.js         the arrival runs in the phase *opening*, not the epilogue
src/sim/rules.js          newToads(season, day)
src/sim/agents.js         TOAD_REACTION_SCHEMA, agents.toadReaction(), the purpose map
src/sim/session.js        estimateCalls: the first night costs a reaction per Toad
src/sim/fakeModel.js      an answer for toad_reaction
prompts/toad-reaction.md  new
assets/styles.css         .iso-robe and its parts; the sealing props
count-checks.sh           new — prints each page's check count (run-tests.sh gives PASS/FAIL)
tests/index.html          +34 checks — the robe, the two frames' arithmetic, the registry,
                          newToads
tests/sim.html            +8 checks — the night's boundary, on a whole generated day 1
tests/ui.html             +14 checks — both ceremonies played through the real day view
tests/estimate.html       +1 check — the first night's extra calls
```

Checks: **1071 → 1128**, all six pages green. (Counted as PASS/FAIL lines per page:
index 422→456, sim 172→180, ui 289→303, game 95, estimate 20→21, storage 73.)

## The registry came first, and it was the right half to be afraid of

Iteration 22 wired one animation into `day.js` by hand — a `startWalk`, a `tickWalk`, a
`stopWalk`, a `walkScene`, a `state.walkT`, and a `beatDuration` that named `choosingFor`
directly. This iteration adds two more of exactly that shape and a third is already
specified, so three copies of those six moving parts was the whole cost of the iteration.

`src/world/ceremony.js` is the list, and every entry has the same members. Two of them are
not in the plan's sketch and both were forced by the code as it stands:

- **`animates(data)`**, because `choosingFor` answers across its whole eyes-shut window but
  only *walks* on one line of it. Without it the registry could not express "this beat is
  inside the ceremony but is not the animation".
- **`sceneOptions(data)`**, because `buildScene` needs `eyesClosed` for the choosing. The
  alternative was `day.js` testing `active.ceremony.id === 'choosing'`, which is exactly the
  hand-wiring the registry exists to remove.

`maxEnd` is the other one worth naming. `beatDuration` schedules a beat *before* the render
that builds a scene, so it cannot call `end(scene)`; the choosing already solved this with a
literal `1 + TOUCH_SPAN / 2`, and `maxEnd` is that literal given a name and a test
(`maxEnd >= end(scene)`).

The refactor landed on its own, with all six pages green and **every walk check in
`tests/ui.html` unmodified**, before either new animation existed. That was the proof it was
behaviour-preserving, and it is the reason the two failures that followed were both in new
code rather than in the walk.

## The robe: three redesigns, and the third changed the guarantee

This is the part the plan got wrong, and it got it wrong in an interesting way.

The plan said: `robe()` takes no seat, and the scene is built unhooded with the robe as an
overlay that covers the frog. Prove it with a byte-identity test across permuted seats. The
first half of that is right and unchanged. The second half — **hiding a frog by covering
it** — failed twice.

A frog is 57px wide, 42px tall and widest at the belly. A shape that contains it at every
build in the catalogue is a shape about 64 wide by 64 tall, and a garment with those
proportions rendered as a lampshade, then (after a shoulder step was added) as a rocket,
then as a hooded lamp. Each attempt was checked with a screenshot of the real player at
1536×718, and each time the shape was the least of it:

- The first version left three *bare* Toads stacked in the doorway for the first fifth of
  the shot: the robes were at opacity 0 before their wearers set off, but the frogs were at
  1. Two opacities, not one.
- The second version let the frog's own outline come through the seam where the hood met the
  shoulders — in the seat's own colour, which is precisely the tell the robe exists to hide.
  A containment test written by *measuring* found it (sample the outline of every shape a
  frog is made of, at every build, and ask the robe's paths whether the point is inside
  them). A test written from `FROG_SILHOUETTE`'s control points would have found it once and
  then drifted from `frog()` for ever after.

So the guarantee moved: **`paintRobes` draws the frog at opacity 0 for as long as it is
hooded**, and the robe is shaped for legibility instead. Nothing to leak is stronger than
something covered up, and it is a one-line assertion rather than a containment proof that
has to hold at five builds, five eye sizes and four leg types. The containment test was
deleted and replaced by "a hooded frog is not on the stage at all".

Freeing the geometry is what finally allowed a figure that reads: broad shoulders at 24,
a much narrower cowl at 16, a hem at 28 reaching below the anchor, sleeves meeting in front,
a wide low void with a heavy brim across it. The step from shoulder to collar is the whole
difference between a hooded figure and a chess pawn, and it is now a check
(`ROBE_SHOULDER_HALF - ROBE_COLLAR_HALF >= ROBE_SHOULDER_HALF / 3`) rather than a memory.

Two numbers in it are floors rather than taste, both learned from a screenshot:

- **`hoodBack` is cubic ease-out, not linear.** The cowl collapses by scaling about its
  collar, so at half collapse it is still across the eyes of the largest build: the face
  only clears at about `hood = 0.79`. A linear hood spent three quarters of its window
  showing nothing and the reveal read as happening all at once at the end. Quadratic reaches
  0.75 by the middle, which is still short; cubic reaches 0.875.
- **`SHED_FROM` overlaps the unhood.** With the cloth fading only *after* the hood was fully
  back, the reveal frame was three frogs' eyes and brows over a collar — the grin was still
  behind the robe, and "we see their faces" wants the mouth too. Lowering the collar far
  enough to clear it turns the robe into a skirt. Fading the cloth while the hood is still
  going back costs nothing and gets the whole face.

**Names are blanked, not hidden.** `paintRobes` empties the label's `textContent` and parks
the real name on the node until the reveal. Hiding it with CSS or an attribute would leave
the name in the markup and in the accessibility tree, which is a name behind a curtain
rather than "we cannot know who they are".

Molly wears the same robe, in the same `ROBE_COLOR`, which is the reuse that made one
primitive worth building. A robe of her own colour would say which figure she is before she
is in the room.

## The arrival is a phase *opening*, not a ceremony

The plan put the arrival line at the top of `runToadsMeeting`. That is wrong, and the leak
test found it: `runToadsMeeting` is dispatched from the phase's **epilogue**, after the floor
loop, which is right for the vote, the exit door and the sealed envelope — all of which
conclude something — and completely wrong for point 37's "before the Toads Meeting begins".
The figures would have filed in *after* an evening of talking to each other.

So there is a second generator, `runToadsArrival`, called from `runDay`'s opening region
under the same `!resumingMidPhase` guard as Molly's competition plan and the equipment. The
first-night reactions went with it, for the same reason and one more: the decision prompt
asks for strategy, and a first unguarded reaction is the thing that comes *before* one.

## The sealing

Six shots in the point's order, and the marker rides on the entry the ceremony already
wrote — `detail: { sealed, sealing: true }` — rather than on a new one. `sealed` was always
there and the chamber is Toads-only, so the name in it is no new leak; `sealing` is the flag
that says the beat is on camera. A day saved before this iteration has `sealed` and no
`sealing`, so it does not animate, and there is a check for that.

Three things came out of screenshots:

- **The candle went round to the near side of the table.** Back and to the left it was nearer
  the camera than the frog sitting behind the table, so the painter's order — correctly —
  drew it in front, and a lit candle grew out of that frog's chest.
- **The props are separated along `x - y`, not `x` and `y` equally.** That is the
  screen-horizontal axis (2.36's rule about rows), and the table is only about 70px across
  on screen while the envelope alone is 36 of them: equal offsets in tile space stacked the
  two props on top of each other while looking well spread out.
- **Molly stops beside the table, not at it and not in front of it.** A stop 1.15 tiles out
  was inside the table's own 1.35 radius and she was drawn standing on it; a stop straight in
  front put her opaque robe between the camera and the candle, which simply went out for the
  last quarter of the shot.

She is a `robe()` node this module owns, appended and removed, because `toads-meeting` is
`host: false` and there is no host occupant for `moveOccupant` to move. `slotByDepth` — split
out of `moveOccupant` — is what puts her, the robes and the props into the painter's stack.

The props are drawn by `sealing.js` from primitives in `iso.js` and are deliberately **not**
in `ITEM_KINDS`: that catalogue is what a model may name for a competition, and an envelope
has no business on the field. There is a check for that too.

## The first night (2.38)

`newToads(season, day)` in `rules.js` is the rule, and it is a function rather than a
`day.number === 1` test at the call site because the day log is day-scoped: "has this Toad
sat in the chamber before?" cannot be read off it. Today roles are only ever dealt on the
evening of day 1, so it returns every living Toad on day 1 and none afterwards. If a Toad is
ever recruited mid-season — the "(or all Toads)" the point leaves room for — this is the one
place that changes, and a marker on the player is what it would read.

**The reaction carries an emotion.** "Ceremonies have no faces" is a standing complaint in
CLAUDE.md's *Still to build*; this line is a player speaking in a room and the field costs
one enum, so it goes through `emotions.js` like every other model answer. It is the first
ceremony line in the game that has a face.

A failed call skips that Toad's reaction and the night carries on to the decision, exactly as
`toadsDecision` already falls through to a random pick.

`estimateCalls` moved with it: the Toads Meeting costs `toads + (day 1 ? toads : 0)`.
`tests/estimate.html` counts that phase alone with the floor loop switched off, so the
difference between the two days is nothing but the reactions.

## What the leak test now covers

`tests/sim.html` runs two whole days on the sentinel season and then asserts the boundary of
the chamber rather than its contents — a name *inside* a Toads-only room is not a leak:

- the night opens with exactly one robed arrival; it is a `system` line with no actor, it
  names no Toad, and it gives no count (how many of them there are is the game);
- it comes before a word is said in the chamber, which is what proves it is in the opening
  and not the epilogue;
- every new Toad reacted, on day 1, and every reaction landed before any decision call;
- nothing from the chamber reaches a Frog's personal log, and the whole night's audience is
  Toads and nobody else;
- day 2 asks for no reactions and still asks for decisions;
- and `'toad reaction'` is in the list of purposes the sentinel run must exercise, so the
  model-name block cannot pass vacuously.

## Left out

- **The ending screen, and the numbering collision on point 40.** Point 39's line in
  `PROJECT.md` runs on into a second sentence numbered **40**: "After that, make an ending
  screen section, with an endless staircase that Molly is walking with the sealed envelope,
  wearing a robe… The staircase is spiral, and is rotating, while the Molly is stationary."
  The *next* line of the file is **also** numbered 40 ("Introduce display of 'reasoning'").
  The staircase is out of scope here deliberately — it is a whole new screen rather than an
  animation over a beat — and it is the obvious first candidate for a later iteration. Anyone
  reading the file should know that point 40 is two things, not one.
- **An editor can cut any of these lines.** With no editor — the default for a new season —
  `uncutCut` keeps every visible beat and all three animations always play. A season *with*
  one hands the phase to a model that may drop the arrival or the sealing line like any
  other, and the meeting then reads as it did before. Same standing limitation as the walk;
  protecting particular lines from the cut would be a new rule about what an editor is for.
- **`state.animT` is view state, not day state.** Reloading mid-animation starts it again
  from frame one. Putting it on the day would be storing presentation in the episode — the
  same call 2.36 made for `state.walkT`, and now shared by all three.
- **The reveal is a cross-fade, not a hood coming off a visible frog.** The frog is at
  opacity 0 while hooded, so the face arrives with the hood going back rather than being
  uncovered by it. That is the price of the anonymity guarantee moving off geometry, and it
  is the right price; a literal uncovering needs a robe that contains a frog, which is the
  thing that failed twice.
- **The Toads are not individuated while hooded.** They file in staggered and stand at their
  own anchors, so the *positions* differ — which is unavoidable, since they sit where they
  sit — but every figure is byte-identical. Nothing says which robe is which, deliberately.
- **The sealing does not name who writes.** The point does not say, and picking a scribe by
  anything about a player would be reading a seat. The sheet simply appears on the table with
  the writing going onto it.
- **A hooded figure has no shadow of its own.** The frog's shadow ellipse goes to opacity 0
  with the frog, so a robe floats very slightly. At the scale a figure is drawn it does not
  read, and giving the robe one would be a fourth pass over this shape.
