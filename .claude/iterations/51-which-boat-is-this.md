# Iteration 51 — Which boat is this

**Points covered:** `PROJECT.md` section 5 (Improving the experience) point **13**.

> **13.** Create a nice title-alike screen when transitioning from one boat to another, so that
> the viewer knows what's going on. Btw. a bug shows "BOAT 1" for both boats - when isolating to
> one boat.

**This is a plan, not yet a record.** Rewrite it into a record when the work lands.

Two things: **fix the bug first**, then build the card. The card's whole job is to say which boat
this is, and it would be built on top of a lie otherwise.

## The bug, and its cause

`buildScene` rebuilds the boats from the cast it is handed:

```js
if (phase.rooms === 'boats' && location.id === 'the-river') {
  const boats = boatRooms(cast);
  …
```

and `stageFor` in `day.js` narrows that cast to the players in the shot — one boat's five. So
`boatRooms` is handed five players, builds **one** boat, and numbers it from its position in the
list it just made: `boat-1`, "Boat 1". Whichever boat it actually was.

The scene knows the truth — `scene.roomId` is `boat-2` — and throws it away one line earlier:

```js
roomId: scene.roomId.startsWith('boat-') ? null : scene.roomId,
```

So the fix is to carry the identity through rather than re-derive it. Take the boat's number
(and therefore its name) from the room id the scene names, not from an index in a rebuilt list.
Iteration 36 also made a lone boat **centred** rather than staggered, which is why an isolated
boat looks right in position and wrong in name — the placement was fixed and the label was not.

Check what else is re-derived on that path while you are there: if the seat coordinates come
from the same rebuilt list, an isolated boat 2 may be seating its passengers in boat 1's places.
That is invisible when the boat is centred, and would not be if anything else moved.

## The card

Iteration 44 built exactly this shape for phases: `src/world/title.js` — a pure `titleFor`
lookup plus an HTML layer over `.stage-frame`, keyed once per beat with `is-settled`, composing
with whatever the stage is doing underneath rather than competing with it. **Reuse that
machinery.** A second, parallel card implementation is how two things that should look identical
start to drift.

What it hangs on: iteration 48 made the arrival run **one boat at a time** — a *leg* per boat —
so there is now a clean boundary to mark, which there was not before. The first beat of each
boat's leg is the natural anchor. Prefer something already in the log over adding a marker: the
introductions now run inside the leg, so the first entry of a boat's leg is findable by room. If
a marker really is needed, one flag on an entry the phase already writes is the pattern (2.36,
2.37), not a new visible line.

Keep it in the same register as 44's phase card — this is a smaller thing than a phase opening,
so it should probably be quieter and shorter, not a second full-screen title. Say what you chose
and why.

**Day 1 only.** No other phase has boats, and a day generated before iteration 48 has the old
interleaved beats — the card will still name the right boat, but the boats alternate, which is
what 48's record already says nothing can fix from the log.

## Tests

- **`tests/index.html`** — an isolated boat 2 is named "Boat 2" and seats its own passengers;
  the card's lookup answers on the first beat of a leg and nowhere else; a one-boat cast still
  works.
- **`tests/ui.html`** — the card on the real stage at a boat transition, gone on the next beat,
  and not replayed by a render that does not move the playhead (the trap that has caught six
  animations).
- **`tests/game.html`** — iteration 48's arrival-shape checks stay green.

The check that would have caught the bug: **build a scene for `boat-2` and assert its label says
2.** Write it first and watch it fail.

`sh run-tests.sh` green on all six. Master is at **1951**.

## What to watch for

- **Screenshot the transition** at 1536×760 with two boats and with five. A card that reads well
  over a boat of five may be absurd over a river of twenty-five.
- Iteration 44's phase card also fires at the arrival's own phase header. Two cards in quick
  succession at the start of day 1 may be one too many — look at it, and if it is, say so rather
  than quietly suppressing one.
- Never run a live generation. Heredocs collapse `\\` — use Write/Edit. Sweep Chrome with
  `sh clean-chrome.sh`; do not keep backups under `/tmp/tt-*`, which the sweeper deletes.
