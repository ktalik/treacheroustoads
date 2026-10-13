# Iteration 51 — Which boat is this

**Points covered:** `PROJECT.md` section 5 (Improving the experience) point **13**.

> **13.** Create a nice title-alike screen when transitioning from one boat to another, so that
> the viewer knows what's going on. Btw. a bug shows "BOAT 1" for both boats - when isolating to
> one boat.

## Built

```
src/world/locations.js  boatName() and boatNumberOf(); boatRooms(players, {from})
src/world/stage.js      buildScene resolves a boat room id to the river and numbers the
                        boat from it
src/views/day.js        stageFor stops throwing the room id away; boatCard(beat) and the
                        second layer in renderStage
src/world/title.js      boatCardFor() + boatPanel() — the same lookup-and-layer shape,
                        and the same `.title-*` classes in a variant
assets/styles.css       .title-layer.is-boat / .title-card.is-boat, one keyframe, and the
                        `is-settled` rule moved to the bottom of the section
tests/index.html        +27 checks — the isolated boat, boatNumberOf, the lookup, the card
tests/ui.html           +16 checks — the label on a real stage, the card at a transition,
                        the two cards composing, and the settled contract for real
```

Checks: **1951 → 1994**, all six pages green (index 859, sim 229, ui 582, game 116,
estimate 31, storage 177). Measured on this branch, on port 8801.

## The bug was a room id thrown away one line early

`stageFor` in `day.js` narrows a shot's cast to the players who were in that room — one
boat's five — and then handed `buildScene` a **null** room id:

```js
roomId: scene.roomId.startsWith('boat-') ? null : scene.roomId,
```

It had to, because `buildScene` resolves a room id through `fitLocation`, and `boat-2` is
not a location: the five boats are rooms on one river. So the scene's only record of which
boat the camera was in was discarded, `boatRooms` was handed five players, built **one**
boat, and numbered it from its position in the list it had just made. Every shot of the
arrival was labelled "Boat 1", boat two's included.

The fix carries the identity in rather than re-deriving it. `boatNumberOf(roomId)` reads the
number back — a shape test with a home, because `boat-2-hull` starts with the same prefix
and is an *object*, not a room — `buildScene` resolves a boat id to the river and passes the
number to `boatRooms(cast, {from})`, and `stageFor` now passes `scene.roomId` unconditionally.
`boatName(n)` is the one place a boat is spelled, so the room, the hull, the hull's label and
the card cannot come to call the same boat different things.

**What it was hiding: nothing, and that is worth stating with the reason.** The plan asked
whether the seats were re-derived too — they are, out of the same rebuilt list — so an
isolated boat 2 could have been seating its passengers in boat 1's places. It was not, and
the reason is 4.2's other rule: **a lone boat is centred, not staggered**, because there is
nothing to separate it from. A played arrival shot always draws exactly one hull, so every
boat's shot has identical geometry and the seats were right all along. That is also
precisely why the label was wrong in silence for three iterations — the one thing that
*would* have moved never moves. `boatRooms` therefore keys the stagger on the position in
the list it builds and the **name** on the number it is given, and the record says why in
the code.

The check that would have caught it — "build a scene for `boat-2` and assert its label says
2" — was written first and watched fail, along with the seating one that turned out to be
green.

## The card is the phase card's own layer in a variant

`titleFor`/`titlePanel` (5.1) is the machinery, and `boatCardFor`/`boatPanel` sit beside them
in `title.js`: a pure backwards-only lookup, an HTML layer over `.stage-frame`, keyed on
`freshBeat` with `is-settled`, no ticker. The markup is the **same** `.title-layer` /
`.title-card` / `.title-kicker` / `.title-name` / `.title-where`, with one `is-boat`
modifier, so the two cannot drift into looking like different things — only where it hangs
and how loud it is changes. It says the phase, then **Boat 2** at 1.5rem against the phase
card's 2.1, then "2 of 5".

**What it hangs on is already in the log.** 5.9 made the arrival a leg per boat, so the
boundary is the first time the camera is in that room, and "is this the first entry of its
room in its phase?" is a question about the entries *before* it. No marker was written: it is
backwards-only like every other overlay here, so a card appears while the day is still
generating; derived, so a day already on disk shows it and a rewind replays it; and it
reaches **every arrival ever generated**, which a marker could not (section 3 bug 4 is the
standing lesson).

**`count` comes off the size of the cast, never out of the log.** Counting the boat rooms the
log has met so far would print "1 of 1" over boat one and "2 of 2" over boat two while a day
generates — the forward-looking trap in a new costume. The arrival is day 1, where nobody has
been removed, and `player.removed` is *current* state anyway (`roleAt`'s trap), so
`season.players.length` is both exact and stable. At one boat there is no transition to count
through and the line is absent rather than saying "1 of 1".

## Two cards on one beat, and they compose

Boat one's first beat **is** the arrival's own header, so the phase card and the boat card are
up together — not in succession. Looked at, at 1536×760, and it is not one too many: the phase
card is centred with Molly at the bottom and is plainly the subject; the boat card is a small
plate in the left band and reads as a corner label on it. They say different things and they
are in different parts of the frame. This is the same answer 5.1 reached about the Toads
Meeting's header, from the other side — being a layer rather than a registry entry is what
lets two overlays share a beat.

## Where it hangs, and the measurement that decided it

Not a veil across the frame. The phase card rides a header, which has no words in it; this
one rides the first *line* of the boat's leg — somebody introducing themselves — and
darkening the frame would put a plate over the speech bubble the beat exists for.

So the card takes the **left band**: `renderScene` fits the viewBox to the floor grid, which
projects 2:1 into a frame nearer 3:1, so a strip either side is empty (CLAUDE.md's "the stage
frame wastes about 40% of its width"). The right band belongs to the charts and the
bottom-left corner to the caption, which leaves the top of the left one.

**That the band is clear is measured, and the measurement is exhaustive** — a played boat
shot is always one centred hull with at most five seats, so there are only ten cases. At the
owner's 1536×760 the stage frame is 1030px wide, and the card settles at **1.5%..26.7%**
(15..275px):

| speaker's seat | bubble left | bubble right |
|---|---|---|
| 0 (first to introduce) | 34.5% | 60.3% |
| 1 (leftmost on screen) | **31.6%** | 58.1% |
| 2 | 38.4% | 64.2% |
| 3 | 35.8% | 61.6% |
| 4 (rightmost) | 42.3% | 68.4% |

Long lines and short ones agree to within half a percent, because `wrap()` caps a line at 34
characters and the box's width is capped with it — a longer speech is *taller*, never wider.
So the nearest a bubble ever comes is 31.6%, and the clearance is **51px** in the worst case.
Screenshots at 1536×760 of boat 2 of 2, boat 4 of 5 with the leftmost passenger on a long
line, and boat 1 with both cards up, all show the same thing.

**A `--virtual-time-budget` dump measures a card at its `from` keyframe.** CSS animations do
not advance under virtual time, so the first table came out 16px to the left of where the card
is drawn — `translateX(-16px)`, frozen. Clicking the log row a second time is the fix: it is a
render that does not move the playhead, so the card comes back `is-settled`, the animation is
off, and the rect is where it lands. Worth knowing for the next layout measurement taken this
way.

## The `is-settled` contract is a rule about file order

`.title-layer.is-settled *` and `.title-card.is-boat` have **exactly the same specificity**,
so the one written later wins. Written below it, the boat card wore `is-settled` and kept its
entrance anyway — the seventh animation on this stage to be caught by the same class of
problem, and the first to be caught by CSS rather than by a key. The rule now sits at the
bottom of its section with a comment saying anything else that animates inside a title layer
goes above it.

**The check that had been passing the whole time asserted the class.** It asserts the class
*and* that every node in the layer computes `animationName: none`, which is what "settled"
actually means.

## Where the plan was wrong

- **"The first beat of each boat's leg is the natural anchor… the introductions now run
  inside the leg, so the first entry of a boat's leg is findable by room."** Right, but the
  plan's framing suggests looking for an introduction. The predicate is weaker and better:
  the first entry of that room in that phase, whatever kind it is. That is what makes boat
  one's header carry the card, and what makes a rewind that lands mid-river still answer
  correctly.
- **"Keep it in the same register as 44's phase card — quieter and shorter."** Right, and
  the plan's "not a second full-screen title" turned out to be a *geometric* requirement
  rather than a matter of taste: the beat under this card has a speech bubble on it, which
  is the one thing a header beat never has.
- **The plan's `tests/ui.html` line — "the card on the real stage at a boat transition… and
  not replayed by a render that does not move the playhead".** Both landed, but the
  *placement* checks the plan implied could not: `run-tests.sh` dumps in an 800×600 window
  where the stage frame is 764px wide and a wide bubble hangs clean out of it, so a
  non-overlap assertion there asserts a layout nobody has. `ui.html` asserts the anchoring —
  the boat card left of centre, the phase card straddling it, the corner and the band — and
  the clearance is the screenshot table above. Same division 5.7 made for the ballot.
- **"`tests/game.html` — iteration 48's arrival-shape checks stay green."** They did, and
  nothing was added there: the engine's `boatRooms(players)` call takes the default `from`,
  so the arrival is generated exactly as it was.
- **Master is at 1951** — correct, and it was measured on this branch before anything was
  changed rather than taken on trust.

## Left out

- **A boat with an editor may lose its card.** The card hangs on the first *kept* beat of the
  boat only when that is also the first *logged* one; a season with an editor can drop the
  opening line of boat two's leg, and then the beat on screen is the second entry and the
  lookup — correctly — says the camera has been here already. The standing limitation of
  every derived overlay in this codebase, and it bit while this was being screenshotted: with
  an editor, a whole boat's shot can vanish from the episode.
- **A day generated before 5.9 still interleaves.** The card names the right boat and there is
  still exactly one per boat, but the camera then cuts back and forth without one, because the
  legs are a fact about how a phase is *run* and are not in the log. Regenerating day 1 is the
  only fix, exactly as 5.9's record says. Tested as a case rather than left to chance.
- **In a frame narrower than about 780px the two cards touch.** The phase card's type is in
  `rem` and centred, so its title is 374px wide in any frame; the boat card is a share of the
  band. At the owner's 1030px frame they are 54px apart and at 764px they overlap by 9px. The
  fix would be making the phase card's title responsive, which is 5.1's card and a change to
  every phase in the game.
- **The card cannot be turned off**, like the phase card and the thought cards before it.
  It costs one beat per boat — two beats on a normal day 1 — and the speed slider scales it.
- **It names the boat, not who is in it.** The obvious contents for a card announcing a boat
  are its passengers, and they have no names yet: the card lands on the beat where the first
  of them is introducing themselves, so it would be a list of "Player 6".
- **Nothing marks the transition in the log the players read**, which is deliberate and needs
  no rule of its own: nothing was written at all. The card is a lookup.
- **The left band is clear because a played boat shot is one centred hull.** If anything ever
  drew several boats in a played shot — the pre-generation phase preview does, but nothing
  else — the ten-case table above stops being exhaustive and the card would need measuring
  again.
