# The isometric world

> Moved verbatim from `CLAUDE.md`, now `AGENTS.md` (source line ranges: 1763-1975). Section numbers such as "2.33" or "section 9" cite `PROJECT.md`; "above"/"below" may point into another file in this folder — see the index in `AGENTS.md`.

### The isometric world

All simulation graphics are stroke-first SVG built from tile coordinates. `project(x, y, z)` is a 2:1 isometric projection; `depth(x, y)` gives the painter's-algorithm sort key (bigger = nearer the camera).

Five rules learned by looking at the output — break them and the stage stops reading:

- **A frog is about 2.5 tiles wide once projected.** Anchor spacing below that overlaps. Rows use `gapX >= 2.6`; rings need enough radius that the arc step clears it.
- **Depth sorts whole objects.** A frog whose `x + y` is below a big prop's gets painted over by it, so the cast has to stand *in front of* the long table, not level with it.
- **Rings leave a gap at the top** (`{ gapTop: true }`) because that is where Molly stands and where the tall props sit.
- **A screen-horizontal row is a row of constant depth**, not of constant `y`. Equal `y` projects to a diagonal, which is how the competition equipment ended up marching through the cast on its first attempt. `itemSpots()` holds `x + y` fixed and varies `x - y`; `tests/index.html` asserts both the level row and that nothing sorts in front of it.
- **Walls only ever run along `x = 0` and `y = 0`.** The camera looks down the +x+y diagonal, so a near-side wall stands in front of everybody. `backWalls()` in `locations.js` is the only way to make a room's walls.
- **An occupant who moves after the scene is rendered has to be re-slotted into the
  painter's stack** (2.36). Depth sorts whole objects, so a walker left at her chair's depth
  is drawn behind every frog she passes in front of. `renderScene` stamps `data-depth` on
  every drawable and `data-occupant` on every frog and name; `moveOccupant()` in `stage.js`
  is the only way to move one — a new transform, one `insertBefore`, and the name goes with
  it. Do **not** re-render to move somebody: that restarts the karaoke, the emotion pop and
  the chart along with it.
- **`sortBy: 'far'` sorts an object by its far corner, because its people cannot be moved
  out of its way** (4.2, then 5.5). The usual rule — move the cast in front of the prop — is
  unavailable when the cast is *in* the prop or on *both sides* of it, and there are two of
  those now, so it is a flag on the object rather than a test of its shape. `renderScene`
  keys such an object on `depth - w/2 - h/2 - sortPad`.
  - The **boat**: its hull is filled, and at the beam it needs to hold five frogs the bow
    pair sit a whole tile behind its centre, so a hull keyed on that centre is painted over
    their legs. `sortPad` is 0 — its passengers sit *inside* it, so the plan corner is
    already past them.
  - The **hall's long table** (5.5): a row of diners down each side. There is no single key
    that is behind everyone on the far side and in front of everyone on the near side once
    the table is longer than the rows are apart, which at ten seats it always is — so it goes
    behind all of them. `sortPad` is `HALL_SEAT_OFFSET`, because these stand a seat offset
    *clear* of the table, which is further back than any corner of it. That distinction cost
    a failing check rather than a screenshot, which is the good way round.

### The boats hold their frogs, and that is arithmetic (4.2)

`boat()` draws a **hexagonal** plan-form: full beam amidships, tapering only over the last
tenth at each end. It was a kite — bow, one point either side, stern — which has its beam at
one station and is already narrow where the end benches sit, so the bow pair's feet were a
third of a tile outside the boat and their bodies hung 28px past its ends. **Scaling a kite
cannot fix that**: to carry 1.4 tiles of half-beam out to 2.4 it would have to be about
sixteen tiles long, in a river thirteen wide.

- **One number decides the size**, and `locations.js` carries it beside the benches, because
  it is the seating and the hull *together* that hold the cast or do not:
  `(BOAT_W/2 - bow + BOAT_H/2) * TILE_HALF_W` — the hull's screen half-diagonal — must reach
  `(BENCH_ALONG + BENCH_SIDE) * TILE_HALF_W + FROG_REACH * maxScale`, which is 114px. Every
  hull that holds its cast therefore has the *same* screen bounding box (234 × 117); length
  and beam only trade against each other inside it.
- **A bigger hull needs a bigger stagger.** `BOAT_STAGGER` is 3.1, up from 2.2: equal x and y
  shifts move a boat straight down the screen, and a 117px-tall hull does not fit the gaps an
  86px one left. At 3.1 the four boat counts the river can hold clear each other by 11.3px,
  5.8px and 2.4px — and 2.2 overlaps at *every* count, so this moved with the hull and had to.
- **A lone boat is centred, not staggered.** There is nothing to separate it from, and at 3.1
  an off-centre single boat put its bow on the far bank. This is the common case: each boat is
  its own room, so a played arrival shot draws one boat and only the pre-generation phase
  preview ever shows them all.

  **That rule is also what hid 5.13 for three iterations.** A boat's identity is its **room
  id** and nothing else — `boat-2` is a room but not a *location*, since the five of them are
  rooms on one river — and `stageFor` used to throw it away on the way into `buildScene`,
  because `fitLocation('boat-2')` answers with nothing. So `boatRooms` was handed one boat's
  five passengers, built a single boat, and numbered it from its position in the list it had
  just made: **every** shot of the arrival was labelled "Boat 1". The seats come out of the
  same rebuilt list and were right all along, precisely because a lone boat is centred
  whichever boat it is — the one thing that would have shown the mistake never moves.
  `boatRooms(players, {from})` takes the number of the first boat, the stagger stays keyed on
  the position in the list it builds, and `boatNumberOf(roomId)` is the only way to read a
  number back: `boat-2-hull` starts with the same prefix and is an object, not a room.
  `boatName(n)` is the one place a boat is spelled, so the room, the hull, the hull's label
  and 5.13's card cannot come to call the same boat different things.
- `tests/index.html` asserts the drawn outline *is* the hexagon the containment arithmetic
  measures against — without that the test and the drawing could agree about a boat nobody
  draws.

### The hall is a function of the cast (5.5)

"A bigger breakfast table — up to 10 on one side, 20 both sides." Ten in a row need
`9 × 2.6 = 23.4` tiles and the hall was **twelve** wide, so **the room is the binding
constraint and the table cannot be widened on its own**. `castle-hall` is therefore the one
location with a `fit(count)`, and `fitLocation(id, count)` is how the stage and the seating
both get a room — everything comes out of `hallPlan(count)`: the table's length from the
seats, the grid from the table, the walls from the grid, the furniture from the plan, Molly's
place from the far row, and the room's width from the maximum of "the table plus its margins"
and "wide enough to hold Molly". Every other location answers with itself.

**`getLocation` is deliberately untouched.** `objectsOf`, `wallsOf` and `findObject` want a
room's *names and ids* for a prompt and have no cast to hand, and those never move; the static
entry is `hallStructure(HALL_DEFAULT_CAST)`, **built** rather than written out, because a
hand-copied grid literal went stale within the hour. A check asserts the fitted hall names
exactly what the static one does.

Five things to keep:

- **The cast is split evenly between the two sides**, so `HALL_PER_SIDE` (10) is a
  **capacity** — asserted at a cast of twenty — and not a seating rule. The literal reading
  (everyone on one side up to ten) was built first and rejected on the pictures: it makes a
  ten-player hall thirty tiles long for a single row and draws its frogs at 24px where an even
  split draws them at 32.
- **`HALL_SEAT_OFFSET` is solved, not chosen.** The far row is drawn over the table, so its
  feet must land above the tabletop's far edge:
  `offset > TABLE_DEPTH/2 + height * UNIT_Z / TILE_HALF_H` = 1.90 tiles. 2.6 clears it —
  and being exactly `HALL_SEAT_STEP` it also lines the rows up in **columns**, since `sx` is
  `(x - y) * TILE_HALF_W` and a far diner then sits exactly two seats along from a near one.
  That is the difference between two sides of a table and one long zigzag, and it shows in
  nothing but a screenshot.
- **Molly stands at the head of the table, at the far end**, and which end is arithmetic.
  Behind it she is drawn before every diner and lands squarely behind whichever seat shares
  her screen x. The two ends are not symmetric for the same reason the columns line up: the
  far row always reaches furthest right and the near row furthest left, so the left-hand end
  costs 2.8 tiles of clearance and puts her in the corner the speech bubbles live in, while a
  step behind the far row at the right-hand end costs 0.8.
- **The old seating was a row of constant `y`**, which projects to a *diagonal* — the trap
  `itemSpots()` has a comment about, one axis over. At twenty it was five staggered ranks with
  three pixels of centre gap and the back row off the frame.
- **A day already on disk redraws in the new hall**, because a room is not stored — only the
  entries are. The opposite standing position from a marker written at generation time.

**The zoom is `w + h` and nothing else.** A room projects to `(w+h) * 26` by `(w+h) * 13` plus
the headroom, so its frame is at best 2:1 against a stage frame of about 3:1 — the height
always binds. A five-player hall is within 3% of the hall it always had; a twenty-player one
is 34% smaller. See `.agents/iterations/47-a-longer-table-and-a-team-badge.md` for the table.

Names are drawn in a single `.iso-labels` layer above every body — per-frog labels get hidden by whoever stands in front.

**A frog's look is a pure function of its seat, and of nothing else** (2.34).
`src/world/appearance.js` holds closed catalogues — five eye types, five eyebrows, four leg
types, six belly markings, plus eye, leg and overall size multipliers — and
`appearanceForSeat(seat)` picks from them exactly the way `colorForSeat(seat)` picks a
colour. An id with no drawing in `iso.js` is a test failure, like an emotion or an item
kind.

**Every brow is level end to end**, and that is a rule, not a coincidence. A brow is the
strongest mood signal a face has, and mood is already taken: an emotion is drawn by
`emotionFace()` in a badge beside the frog and changes from beat to beat, so a brow angled
down toward the nose reads angry in *every* scene and contradicts the badge the moment it
says `happy`. The catalogue is arches, flats, tufts and ridges; the expressive diagonals
are deliberately absent, and `tests/index.html` reads the endpoints off every brow line and
asserts they sit at the same height.

That is how variety and 1.4 are reconciled, and the reconciliation is the whole safety
property: a seat is fixed when the season is created, and roles are dealt on the evening of
day 1, so a look is decided **before the role exists**. Nothing afterwards may move it —
not the role, not the Pond Shield, not a removal, not anything a player does. `frog()` is
told a seat and never anything else. `tests/index.html` renders one scene twice, plain and
with roles dealt, and asserts every `.iso-frog` is byte-identical; it also asserts
determinism across days, that different seats really are different frogs, and that the
catalogue is closed.

Molly has no seat, so she gets `HOST_APPEARANCE` — fixed, and proven to be no player's
frog. Her body is the calmest combination in the catalogue, so the host reads as the
reference the players vary from. **Two traits are hers alone**, in neither catalogue a seat
can be dealt from, and the tests assert that: `HOST_BROW` (`'host-arch'`), a big high arch
flaring outward, and `HOST_EYES` (`'host-lidded'`), the lid down to the middle of the eye.

**Half-closed is a permanent expression, which is exactly what a player's face is
forbidden** — mood belongs to the emotion badge, which changes from beat to beat. She may
have one because she never plays: she never votes and is never voted for, so it reads as
character rather than as a mood contradicting her own badge.

Three numbers in her face are floors rather than taste, each learned from a screenshot:

- **A brow's inner end must stop short of `EYE_X` (6.4).** The shape is mirrored, so an
  inner end past the centreline meets its own reflection — at `r * 1.35` the pair joined
  into one unbroken bar across both eyes. Size goes *outward*, where nothing collides.
- **Her brow's stroke stays under 1.5.** An explicit width is needed anyway, since
  `.iso-frog.is-host` sets a heavier 1.8 that children inherit; but past a player's 1.5 the
  line stops reading as groomed and starts reading as bushy. The test holds it there, so
  "big" has to come from span and arch — which is also why the arch is bounded: the ends
  sit at `by + 3` and the control at `by - 6`, peaking at `by - 1.5`, inside `FROG_RISE`.
- **The lid covers half, not two thirds.** At `0.3r` below centre too little white was
  left, and at stage scale both eyes read as dark smudges rather than as eyes.

She is drawn at 1.62 against the players' 1.45, so she is the one most likely to reach the
speech bubble's clearance — the headroom check uses her scale.

**Shut eyes are scene state, not a trait** (2.36). At the choosing everybody closes their
eyes at the same moment and opens them at the same moment, so `CLOSED_EYES` lives in
`iso.js`, is in no catalogue, is dealt to no seat, and reaches `frog()` as a flag about the
*scene* — true for every player on the stage or for none of them. Putting it in `EYE_TYPES`
or `appearanceForSeat()` would make it something a *frog* can be, which is the whole thing
the rule above exists to prevent; `tests/index.html` runs the byte-identical roles check
again with the flag on. Molly keeps `HOST_EYES` throughout — she is the one walking round.
Anything else that ever depends on the moment rather than on the seat belongs on the scene
the same way.

Three budgets go with the size variation, all checked rather than assumed:

- **`FROG_REACH`** (20 local units) times the largest build must stay inside half the 2.6-tile
  row spacing. The widest variant is 57px across, against the 61px of the frog it replaced.
- **`FROG_RISE`** (29 local units) must stay inside `BUBBLE_HEADROOM`'s ~55px head clearance.
  The tallest variant is 42px, so no scene had to zoom out. **`TOUCH_RISE`** (2.36) is the
  third: 30 local units, one clear of `FROG_RISE`, and it is *local* on purpose — a reach in
  screen units is a fixed distance from the **floor**, not from the head, so the touching
  hand hovered 13px over a small frog and sat on the brow of a large one.
- **`frogScale()` is the single source of truth for size.** `frogLabel()` calls it rather
  than repeating the expression, or a big seat's name drifts off its owner; so do
  `frogLabelAt()` (which `moveOccupant` uses to walk a name with its owner) and
  `touchReach()`.

The eyes are the one deliberate fill in the world: a white ball with a dark circle in it, on
every type, in fixed colours rather than the seat's. On a dark stage an outline-only eye has
nothing to look at you with. Both colours are presentation attributes, not rules in
`styles.css`, because `.iso-frog-body`'s dark fill is inherited and an attribute is what
beats it — `.iso-frog-pupil` is still `currentColor` and is what the nostrils use. The
`patch` belly is the other fill, and it has to be *lighter* than the body: darker, it reads
as a hole punched through the frog. **A hooded figure's eyes follow the same rule and are
deliberately not a frog's** (5.3): see "A hood, not a nose cone".

**A location is a vector structure** (`locations.js`): `walls` are polylines with a height, `objects` are furniture / plants / decoration / doors, and every one has a stable `id`, a `kind` and a `name`. The ids are load-bearing — a log entry carries `objectIds` naming what it was about, the beat carries them into the episode, and the stage adds `is-focus` to those nodes. `findObject(id)` resolves one from anywhere in the castle.

**Portable items** (`items.js`) are the other half: a closed catalogue of twelve kinds, each with a glyph in `iso.js`. Adding a kind without a glyph is a test failure, exactly like the emotions. An item's state — where it lies, who is carrying it — lives on the log, not on the location, because it is one day's worth of state and has to travel into the checkpoint.

### A room placed by the frame, not the floor: `pond-at-night` (section 21)

The finale's room is the second location, after the stair, whose grid is a **frame** rather
than a floor: `ground: 'void'`, 9 × 9 (the stair's own, so the two endings are drawn at one
scale), and everything in it — the Round Table, a ring of up to seven, Molly's `host` spot at
the top of an `aisle` circle, the `exit` the leaver walks off into — placed by where it lands
on screen rather than by the diamond. Two numbers came out of screenshots at 1536 × 718:

- **The ring sits left of centre** (`x − y ≈ −5.5`), so the ring, Molly and her envelope all
  project left of the viewBox's middle and the finale's cards take the right half, as the
  stair's card does. Centred, the name card sat on Molly and the envelope.
- **…and low enough that `BUBBLE_HEADROOM` does not bind** (`x + y ≈ 13`). `renderScene` adds
  bubble headroom above the highest occupant; with the ring high in the frame that shrank the
  whole scene by a fifth, and it has no bubbles to make room for. Lower than that and the walk
  out past the bottom of the aisle clipped the leaver's tag at the frame's edge.

`aisle` is deliberately not `walk`: `walkCircle` reads `walk`, and only the Pond has the
choosing's circuit (a check in `tests/index.html` says so). The aisle clears the seats by 1.1
tiles — a frog's width — so the leaver passes behind the others rather than through them.

**`pond-by-day` is the same room under another name** (section 21 point 3, iteration 73): the
Round Table's finale is at four in the afternoon, straight after the vote, and a caption reading
"The Pond, at night" over 16:00 would be wrong. It is built *from* `pond-at-night` after the
`LOCATIONS` literal (spread, with its own name and the table's id re-prefixed `day-`, since
object ids are looked up castle-wide), so the two finales cannot drift apart in the frame; a
check holds the seating, host spot, aisle and exit identical. Its first name, "The Pond, after
the vote", was two words too long: at 1536 × 718 the caption ran into the left-hand frog of the
ring. "The Pond, by day" is the night room's length.
