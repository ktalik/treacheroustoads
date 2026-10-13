# Iteration 26 — A face as she passes

**Points covered:** milestone 2 point 50.

> **50.** During the Round Table, first day (the choosing), before animating Molly walking
> around the table, ask every model "how do you feel?" but in addition to that question,
> mention that Molly is passing nearby. Do not show popup, only show emotion above the
> player, at the same time when Molly passes that player. Do it only for the first loop, not
> for the second.

## Built

```
prompts/player-passing.md new — eyes shut, feet on stone, she is passing behind you now
src/sim/agents.js         PASSING_SCHEMA {feeling, emotion} + agents.passingFeeling(),
                          purpose 'passing'; no `role` parameter, deliberately
src/sim/ceremonies.js     askHowTheyFeel() — the round, in its own generator, dispatched
                          between the eyes closing and agents.chooseToads()
src/sim/engine.js         a reflection now says it is one: detail.thought.kind
src/world/thoughts.js     CARD_KINDS — the kinds a card is made from, so the room can
                          hold a private thought that is not a card
src/world/choosing.js     passAt = touchAt − one lap; PASS_ARC / PASS_SPAN / PASS_POP /
                          FIRST_LAP; choosingFor().feelings; walkFrame().faces;
                          paintWalk's .iso-feelings layer
src/world/ceremony.js     the choosing's scene carries the feelings
src/sim/session.js        estimateCalls: the choosing costs 1 + one call per player
src/sim/fakeModel.js      an answer for player_passing, always with a face on
assets/styles.css         .iso-feelings
count-checks.sh           TT_PORT, the way run-tests.sh got it in 24
tests/index.html          +11 checks — the geometry of the first lap, the layer, the pop
tests/ui.html             +5 checks — the lap played through the real day view
tests/sim.html            +8 checks — the ordering, and the third canary
tests/estimate.html       +2 checks — what the choosing costs now
```

Checks: **1209 → 1235**, all six pages green. One day of six players at ten actions a phase
went from **384 calls to 390**, and the estimate from 240..634 to **246..640** — one call per
player, on day 1 only, at both ends of the bracket and nowhere else.

## The ordering is the feature

The first lap was a lap of nothing happening, and the answer to that is a round of calls.
Which calls, and *when*, is the whole of it: the players are asked how they feel at the exact
moment Molly is deciding who the Toads will be, and a prompt sent then must not know the
answer.

The way to guarantee that is ordering, not care. `askHowTheyFeel` is dispatched from
`runToadSelection` between the line that shuts everybody's eyes and `agents.chooseToads()`,
so at the instant every one of those prompts is built `player.role` is `undefined` for the
entire cast. There is nothing to leak and nothing a model could infer from what it was told.
It also matches the fiction exactly — a Toad learns what they are from the hand on their
shoulder, and no hand has come down yet.

Two things make that a statement rather than a comment. It is **its own generator**, taking
`{season, log, agents, phase, room}` and no roles, no chosen list and no candidates, because
there is nothing of the kind to take at that point in the function. And it is a **new call**,
not `agents.reflection` with a different prompt: a reflection is handed a `role` and fills
`roleBrief` from `ROLE_BRIEFS`, which is precisely the thing this call must not carry.

`tests/sim.html` asserts it on a whole generated day 1, off the call log rather than off
intent: every `passing` row comes before the single `choose toads` row, no `passing` prompt
contains a role brief — and the `reflection` prompts of the same day are asserted still to
contain one, so the first half of that claim is about the difference between the two calls
rather than about a regex that would pass on an empty file.

## The first lap is the second lap, one lap earlier

`choosing.js` already had the arithmetic, so the new geometry is one line:

```js
export const passAt = (angle) => touchAt(angle) - 1 / WALK_LAPS;
```

Written as that expression rather than derived again from `WALK_START`, which makes "only for
the first loop" true by construction: every pass is exactly one lap before its own touch, and
`tests/index.html` checks that as arithmetic across four cast sizes.

**The plan expected the arc to keep it there, and it cannot.** Its test was to be "every
`passAt` is below 0.5 while every `touchAt` is above it", which is true of the *centres* and
false of the window edges. A badge is centred on the moment she passes and drawn across
`PASS_SPAN`, and whether that window fits inside the lap depends on the cast: the seats are
`TAU/n` apart, so a window wider than one seat step overruns at the two seats either side of
the gap she sets off from. At a cast of six, `PASS_ARC = 1.2` puts the first frog's badge up
0.6% of a walk before the walk starts and the last frog's 0.6% after the lap ends — which is
a badge on screen as the first hand comes down.

Shrinking the arc to fit is the wrong lever, because "fit" means fitting the largest cast
anybody might configure: a cast of nine needs it under 0.698 radians, which is 1s of reading
for a name plus a face, against the 1.7s that 1.2 gives. So the arc stays generous and
`FIRST_LAP` is a **gate**: no face is drawn once `t` has reached the second lap, whatever this
seat's own window says. The two seats beside the gap lose about 6% of their window and read as
her having gone past, which is what she has done. It is one comparison, it is true for every
cast size, and the test says so with everybody touched in the same frame — so a face surviving
the boundary would be a face beside a hand.

`PASS_ARC` being wider than a seat step is deliberate for the other reason as well: a
neighbour's badge is briefly up with it, which reads as her having just gone by. Three at once
would need the arc past *twice* the step — 1.396 radians even at a cast of nine — so two is
the most that can ever be on screen, and that is checked rather than assumed.

## A badge that a render must not pop twice

The plan said the CSS pop is fine here because each badge is built once, when its window
opens. That is true within one stage and it is not true of the player: a render rebuilds the
whole stage, and the wait ticker renders once a second while generating. A badge already up
would be recreated and spring again — the trap of 2.21, arriving from a new direction.

It did not need a `freshBeat` flag threaded through `paint`, because "is this badge arriving?"
is answerable from the frame itself. Past `PASS_POP` — a quarter of its own window, about
430ms against the 320ms the animation takes — it is not, so a rebuild draws it settled. No
view state, nothing to keep in sync, and self-correcting across re-renders. That is the fifth
thing on this stage to animate once rather than once per render, and the first to do it
without a key.

## `the-thoughts` says who may read it; a marker says how it looks

The answers go into `the-thoughts` (2.49), which is the right room and needed no argument:
it means *no player may read this*, and that is the same answer for both kinds. A sixth
invisible room was rejected on exactly that ground.

But `thoughtsFor` turned everything in that room into a card, and the point says "do not show
popup". So the room stopped being the thing that decides presentation and a marker took over:
`detail.thought.kind` is `'passing'` or `'reflection'`, and `thoughts.js` holds `CARD_KINDS`
— the kinds a card is made **from**, positively, so an unknown kind is left alone rather than
needing to be added to a blocklist. A day written before the marker existed carries no `kind`
at all and is a reflection, which is all there was.

The marker earned itself immediately: three checks in `tests/sim.html` that read "every entry
in `the-thoughts`" started failing, because a passing feeling has no `band`, no `total`, and
sits *after* the line that closes its phase's floor loop rather than before it. Narrowing them
to reflections is the sharpest possible demonstration of why the kind is there.

## What the screenshot decided, and what it forgave

Six badges round one table is a new density, and the first lap was shot at a cast of six and
again at nine, at 1536×760.

Two badges up together never collide with each other — the seats they belong to are a step
apart on the ring, which is 2.6 tiles, and the badges sit directly above their owners. At a
cast of nine the pair stack vertically with 40px of clear air between them. Nothing had to
move.

Two things the screenshot showed and that were left as they are, because both are the existing
convention for a standalone emotion bubble rather than anything this iteration introduced: an
emotion's **name** reaches ~90 user units to the left of its face (2.18) and can cross a
neighbouring frog's name tag; and a badge sits 78px above its owner's anchor, which in an
isometric ring is roughly where the frog behind-left is standing. The seat colour is what
disambiguates, the badge is directly above its own frog, and every `emote` beat at the Round
Table has looked like this since 1.16.

## Left out

- **The words are never on screen.** Only the emotion is drawn — the point is explicit — so
  the `feeling` a model wrote lives in the log panel, under the hidden-rooms switch that is on
  by default. That is deliberate rather than a shortfall: asking for the sentence is what makes
  the emotion a feeling instead of a pick from a menu of twelve, and 2.49 already owns the
  business of putting a private thought on screen in full.
- **Molly is asked nothing.** She is the one walking, and the point says "every model" of the
  players sitting there. She would also have nowhere to wear it: she is moving, and her badge
  would travel with her.
- **A day saved before this iteration replays with an empty first lap.** `choosingFor` finds no
  `passing` entries, `walkFrame` produces no faces, and the walk is exactly what it was in
  2.36. There is nothing in the file that could say otherwise, and it is tested as a case
  rather than left to chance.
- **An editor can cut the line the whole thing hangs on.** The same standing note as the walk
  itself (2.36) and the thought cards (2.41): with no editor — the default — `uncutCut` keeps
  every visible beat, but a season with one may drop the `system` walk line, and the first lap
  goes with the rest of the ceremony.
- **The round is one `Promise.all`, so nothing is on screen while it runs.** Six calls before
  the choosing, exactly like a round of the floor, and the same unfixed gap: the transport
  names how many are outstanding and the log panel draws the pending rows, but the first badge
  cannot appear until the whole round is back. Streaming them would mean a first lap that
  fills in as it goes.
- **`PASS_ARC` is one number for every cast.** A cast of nine gets the same 1.7s window as a
  cast of five, so nine frogs' badges are packed into the same lap with more overlap at the
  edges. Sizing it per cast would make `passAt` depend on the room's population, which is
  exactly the kind of thing the two-line geometry above exists to avoid.
- **The two seats beside the gap get a clipped window.** About 6% at a cast of six, more at a
  larger one. Centring the badge somewhere other than the moment she passes would fix it and
  would also stop it being the moment she passes.
