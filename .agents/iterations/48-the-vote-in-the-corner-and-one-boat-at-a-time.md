# Iteration 48 — The vote in the corner, and one boat at a time

**Points covered:** `PROJECT.md` section 5 (Improving the experience) points **7** and **9**.

> **7.** During the Round Table voting, show the chart (The Vote) bigger, and in top right, so
> that it is distinct from the intent test chart. Add an intent icon above the intent chart
> title, and a voting icon above the voting chart title.
>
> **9.** Currently, the boats talk alternate order. The first boat introduces themselves, then
> the second boat introduces themselves, then we bo back to the first boat and have a small
> talk. Join it instead. Let the first boat introduce, and make the small talk, and then proceed
> to the second boat. This will be more manageable to watch, and less confusing to the viewer.

## Built

```
src/world/chart.js      chartIcon() + CHART_ICONS — two 24-unit stroke glyphs, and a head
                        that is a column with the title row inside it
assets/styles.css       .stage-chart.is-ballot: top-right, bigger bars, bigger names;
                        .stage-chart-head as a grid; .stage-chart-icon; a two-line note
                        clamp and a 1.2 heading leading, which is what pays for the icon
src/sim/engine.js       legsOf / legBudgets / legSizes; the floor loop wrapped in a leg
                        loop; the introductions moved inside it and guarded on the log;
                        an introduction gets its own step; closeFloor per leg, narrowed
                        by room; floorRounds/urgencyTotals take a room filter
src/sim/checkpoint.js   legIndex on a snapshot, legIndex ?? 0 on a restore
src/sim/session.js      startLeg through to runDay; estimateCalls charges one loop per leg
tests/index.html        +17 — the icons, and legsOf/legBudgets/legSizes as arithmetic
tests/ui.html           +11 — the two corners, the icon above the title, the ballot's
                        bars and names against the floor chart's, no name cut short,
                        the panel inside the frame
tests/game.html         +10 — the arrival's shape on a real day, and a river of five boats
tests/storage.html      +18 — rewinding into boat one and into boat two
```

Checks: **1831 → 1895**, all six pages green (index 793, sim 225, ui 553, game 116,
estimate 31, storage 177).

Two unrelated points. Point 7 is CSS and two glyphs and was landed green before point 9 was
started; point 9 is the shape of a phase in the engine. They share no file.

## Point 7 — what the screenshots said

`.stage-chart` has been bottom-right since 2.33, and the stylesheet said why:

> A speech bubble is always drawn above its frog and the cast stands in the middle of the
> floor, so the top third of the frame belongs to the bubbles — a chart up there is run into
> by anybody speaking from the right of the room.

That was established by screenshot and is written into `CLAUDE.md` as one of the things only a
screenshot can see. Konrad's guess was that the ballot is different, and **he is right, for a
reason worth writing down**: the two charts appear in different circumstances. The floor chart
is up all day, in every room, while somebody is talking. The ballot is up in *one* room during
*one* ceremony, and that room is a ring.

So the question has an answer, and a scratch page got it: generate two days with `fakeModel`,
mount the real day view on day 2, and walk every beat of the Round Table clicking its log row,
reading `.iso-bubble`'s rect off each. Twelve beats, at 1536×760:

| speaker | bubble left | bubble right | bubble top |
|---|---|---|---|
| Molly (the count) | 451 | **709** | 29 |
| Molly (the tie) | 454 | 706 | 43 |
| Hazel | 409 | 647 | 28 |
| Bramble | 468 | 692 | 54 |
| Cinder | 431 | 690 | 105 |
| Fennel | **305** | 570 | 88 |
| … | | | |

In a frame 1030 wide. **No bubble's right edge passes 69% of the frame — except Molly's, at
72%.** She stands at the ring's `gapTop`, which projects to the top of the frame and right of
centre, so she is the one speaker whose box reaches the top-right band at all; she is also the
speaker who is *always* there, since she calls the count and corrects the exit statement.

The chart's left edge is at 76%. So the corner is free — and the width is spoken for.
Screenshots of the two extremes (Molly's tie, and Fennel on the left of the ring) show it: the
bubble's right border and the panel's left border form one continuous edge, and they never
cross.

**So the stylesheet's comment now says where the rule holds** rather than stating it as
universal, and `CLAUDE.md` does too. 2.33 is right about the floor chart and Konrad is right
about the ballot, which is the nice answer the plan hoped for.

### "Bigger" had to come out of the panel

The one dimension that must not grow is the width, because that is Molly's pixel. So
`.stage-chart.is-ballot` keeps 244px and spends everything else: `top: 12px; bottom: auto`
(it grows downward, which is the direction an accumulating tally should grow in), 13px bars
against 8, `.78rem` names against `.7`, a `.72rem` title in full-strength text, a 116px name
column and a brighter border.

Three things the screenshots forced, in order:

- **The names were cut short.** At 88px "Fennel" rendered as "Fen…", and at 100px "Bramble" as
  "Bram…" — a *bigger* chart that says less, which is worse than the small one. Measured
  rather than guessed: `scrollWidth` says the longest name this game produces wants 103px, and
  the winner's `▸` marker eats the rest. 116px, and the **track** gives up the difference. A
  tally's bars are read against each other and the count is printed beside each one.
- **At nine players the panel fell out of the bottom of the frame.** Top-anchored, an overflow
  clips the *note*, which reads as a rendering fault. It was already marginal before this — a
  five-bar ballot measured 277px in a 366px frame — and the bigger rows would have taken an
  eight-bar one to 423.
- So **the icon is funded, not spent**, and so is the growth. `.stage-chart-title` went to
  `line-height: 1.2` from the body's inherited 1.6 (a one-line uppercase heading does not want
  ten pixels of leading it cannot use), and `.stage-chart-note` is clamped to two lines. Net:
  a five-bar ballot is now **245px** where it was 277, and an eight-bar one 330 against a
  366px frame. Bigger bars in a shorter box.

`tests/ui.html` asserts all of it in a real layout: both corners, no name cut short, the panel
inside the frame, the ballot no wider than the floor chart.

### The icons

Two 24-unit stroke-only inline SVGs in `chart.js` — `currentColor`, `fill: none`, no reaching
into `iso.js`'s world glyphs, which are tile-coordinate things that stand in a room. Only
`s()`, the namespace helper, is borrowed.

- **The floor: a speech balloon with an exclamation in it.** The bars under it are *urgency*
  — how badly somebody wants to say something — so the bang is the chart. A raised hand was
  drawn first, because that is the archetype for "I would like the floor", and it is mush at
  20px: a hand needs fingers, and four strokes inside twenty pixels is a smudge.
- **The ballot: a marked paper going into a box.** Not a tick on its own, which is the mark the
  winning row already carries; not an urn, which at this size is a jar.

Rendered at 20, 26, 48 and 96px on a scratch page and looked at. Both read at 20; the paper
sits two units clear of the box's slot, which is 1.7px at that size and is the difference
between "going in" and "sitting on".

## Point 9 — the arrival's new shape

The arrival ran every boat in one floor loop. `chooseFloor` allows **one voice per room**, so
every round handed a line to boat one *and* boat two, and `uncutCut` groups shots by room — so
the episode cut back and forth every round. Introduce, introduce, back to the first for small
talk, which is exactly what Konrad described.

A phase is now a sequence of **legs**. `legsOf(phase, rooms)` returns `[rooms]` for every phase
— one leg holding the hall and the quiet corner together, because those are one conversation
and somebody may walk between them mid-round — and `rooms.map(r => [r])` for the boats. The
floor loop, the introductions and `closeFloor` all moved inside a `for (const [legIndex,
legRooms] of legs.entries())`. It is a loop over rooms, never a special case for two:
`tests/game.html` plays a river of twenty-five and asserts five boats, in order, none revisited.

Five things it rests on, and four of them were found by running it:

- **The budget divides, and it divides by passenger.** An even split is the obvious reading and
  it is wrong at the common cast size: six players are a boat of five and a boat of one, and
  half the phase's actions handed to the lone passenger is five beats of a frog talking to
  himself on a river. `legBudgets(total, sizes)` is proportional with largest-remainder, sums
  to the total exactly, and returns `[total]` for one leg — so every other phase is untouched.
  A boat can come out with **nought** at a small budget, which is right: a floor of one would
  push the total over the moment there were more boats than actions.
- **The introductions moved into the leg**, which is the point's own wording — introduce, then
  talk — and are guarded on the **log** rather than on the resume flag. A player who has
  already said their name in this phase is not asked again. `player.name` is the obvious test
  and is the wrong one: regenerating a day from scratch leaves last time's names on the cast
  and every frog would skip.
- **An introduction needed a step of its own.** `tests/game.html`'s oldest floor rule — "never
  two voices in one room in one round, unless they tied" — went red immediately. It keys a line
  to a round by `phaseId|step`, and boat two's introductions now land *after* boat one's last
  round, sharing its step: five frogs reading as one round of interruptions. `log.step += 1`
  before a leg's introductions, the same rule and the same reason as a ceremony. It used to be
  true by accident, because every introduction in the day happened before the first round was
  ever asked.
- **`closeFloor` runs per leg, and that is as much the fix as the loop is.** Its line goes into
  `rooms[0]`, so one line per *phase* would have ended the arrival by cutting back to boat one
  after boat two had finished talking — the very jump the point is about. It also closes a
  standing limitation: 2.49's loudest and quietest are now the loudest and quietest **of that
  boat**. `floorRounds(log, phaseId, roomIds)` and `urgencyTotals(rounds, roomIds)` narrow by
  round *and* by row, because an arrival generated before this has one round holding every
  boat's passengers.
- **A checkpoint names its leg.** `legIndex` beside `actionsDone`, which now counts the actions
  of that leg. Eight phases out of nine have one leg, so both are the numbers they have always
  been and a day on disk resumes unchanged; `restoreDay` reads `legIndex ?? 0`.

### Resume

The arrival is the one phase with several rooms, so it is where a mid-phase resume was least
well covered — `tests/storage.html`'s rewind aims at 60% through the day, well past it. It now
rewinds **twice**, once into each boat, because they fail differently: land in boat one and
boat two must still be played whole; land in boat two and boat one must not be replayed at all.
Each asserts the day finishes, nobody introduces themselves twice, every passenger still
introduced themselves, the boats are still played one at a time, each boat still closes exactly
once, and everything above the line comes back byte for byte.

### What it costs

Measured from real dry runs, before and after, against a pristine `git archive HEAD` served on
a second port. 10 actions a phase:

| | before | after |
|---|---|---|
| arrival, 6 players | 44 | **43** |
| arrival, 10 players | 54 | **51** |
| day 1, 6p, with editor | 400 | **399** |
| day 1, 10p, with editor | 491 | **488** |
| bracket, day 1, 6p | 256..650 | **257..633** |
| bracket, day 1, 10p | 252..990 | **254..942** |

`estimateCalls` charges one floor loop per leg now, using the engine's own `legSizes` and
`legBudgets` so the two cannot drift.

## Where the plan was wrong

- **"For the same number of actions that is roughly half the metaprompt calls."** It is not,
  and the arithmetic says why: a round costs one metaprompt per person asked, so the phase
  costs `rounds × people`. Halving the people per round halves the *budget* per leg too, so
  each leg needs as many rounds to spend its share as the whole phase used to need to spend
  the whole — and `rounds × people` comes out invariant. What is left is rounding, plus the two
  extra reflections each additional leg costs. The measured saving is **one call** at six
  players and **three** at ten. The *ceiling* is the number that really moves, because the
  worst case genuinely is halved: 990 → 942 at ten players. **Splitting a phase into legs is
  an editorial change, not an economy** — which does not make it less worth doing, but the
  record should not claim otherwise.
- **"Split it per boat."** Per boat is not the right split; per *passenger* is. See above.
- **The plan asked for the arrival's shape in `tests/sim.html` and `tests/game.html`.** It went
  entirely into `game.html`, which is the page that generates whole days and already had the
  arrival's shots in it. `sim.html` is about prompts and what leaks out of them; a check about
  cut order would have had nothing to lean on there.
- **The plan expected a collision to be possible at the top right and offered "a narrower
  panel, a lower top offset, or leaving it where it is".** There is no collision, but there is
  a *touch*: the width is pinned to within a pixel by Molly's bubble, so the third option
  applied to one dimension only. The panel is top-right and bigger; it is simply not wider.

## Left out

- **The ballot's width cannot grow.** Molly at the ring's gap is the ceiling, measured. Making
  the panel wider needs her out of that corner, which means moving where the host stands in a
  ring — or the panel somewhere the reveal is not looking.
- **The note clamp is on `.stage-chart-note`, so the floor chart got it too.** A round where
  four frogs tie names all four and now loses the tail of its sentence. The bars still say it,
  and a rule per chart would be two places to keep in step for one sentence.
- **`MAX_CHART_ROWS` still does not apply to the ballot.** The floor chart slices at nine; the
  tally maps every candidate, because dropping one would be dropping a vote the room heard. A
  cast big enough to spread its votes over more than nine names would overflow the frame.
- **A day already on disk keeps the old interleaving.** The legs are a fact about how a phase
  is *run*, not something recorded in the log, so an arrival generated before this cuts between
  the boats every round — because that is what its log says happened. Regenerating day 1 is the
  only fix, exactly as after 3.1 and 3.7.
- **A day that stopped *inside* an arrival before this cannot be resumed faithfully.** Its
  checkpoint has no `legIndex` and its `actionsDone` was counted across both boats, so it comes
  back at boat one with a number that belongs to the pair. Nothing in the file could say
  otherwise. The introductions being guarded on the log rather than on the resume flag is what
  bounds the damage to some small talk played twice.
- **A very small `actionsPerPhase` now silences a whole boat** rather than thinning every boat
  equally, because a leg's share can be nought. The alternative is a floor of one per boat,
  which spends more than the budget the moment there are more boats than actions.
- **Nothing gives a boat its own title card.** `PROJECT.md` 5.13 asks for one and is a point of
  its own; the cut is one clean shot per boat now, and what marks the transition is the room
  changing under the caption, like every other room change.
- **"BOAT 1" still labels every boat** when a shot is staged in isolation (`PROJECT.md` 5.13's
  second sentence). It is `boatRooms` being handed only that shot's passengers and numbering
  from one. Untouched here: it is that point's, and it is a naming bug rather than an ordering
  one.
- **A phase whose single leg holds two rooms still shares its reflections.** The morning chats
  span the hall and the quiet corner, so a frog who wandered to the corner can appear on a card
  shown over the hall. Narrowing that means legs per room in a phase where people move between
  rooms, which is the thing `legsOf` deliberately does not do.
