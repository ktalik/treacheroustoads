# Iteration 50 — Three cards a phase

**Points covered:** `PROJECT.md` section 5 (Improving the experience) point **10**.

> **10.** Limit all "reasoning" popups only to the following:
>  - a. When the first intent test is done in a phase - prompt the player who win that test, and
>    show their "reasoning" ("because"), after showing their speak.
>  - b. When the phase ends, prompt the player with the lowest sum of intent over the phase, and
>    the player with the highest sum of intent over the phase, and show their "reasoning" one
>    after another

## Built

```
src/world/thoughts.js   quietCards and pickHalf deleted; openingCards narrowed to the one
                        player who took the floor and spoke (tookTheFloor); legStart /
                        roundsInLeg — both card sources bounded to their own floor loop;
                        askedCards bounded the same way
tests/index.html        the 2.41 block replaced by five checks of the narrowing, and one
                        for a phase that closes its loop twice
tests/sim.html          +5 checks — three whole generated days counted a floor loop at a
                        time, which is the check that reproduced the report
tests/ui.html           +1 check — the whole phase walked through the real player and
                        counted; the quiet-ending block cut from four cards to two
```

Checks: **1951 → 1955**, all six pages green. `index` 832 → 830 (nine checks went with the
quiet cards and seven came back), `sim` 229 → 234, `ui` 566 → 567.

**The call count did not move, and it could not have.** `tests/estimate.html` is 31 checks
and green on the same measured numbers as before — day 1 at 5p/10a is 369 calls against
238..568, day 2 is 329, and a 9-player day 1 at 12 actions is 567 against 334..1025. Cards
are derived from the log at render time; `thoughts.js` has never had a path into generation,
so deleting a source spends nothing and saves nothing.

**And it takes effect on days already on disk, without regenerating.** This is the opposite
of the 3.4 problem and of section 3 bug 4: nothing here is a marker written at generation
time. A card is a lookup over `detail.floor` (written since 2.33), `because` (since 2.5) and
`the-thoughts` (since 2.49) — so Konrad's ten-player season plays three cards a loop on the
next reload of the days he already has.

## The report, measured

Konrad watched a ten-player competition and called it "so many reasoning boxes". Before
anything was changed, a generated ten-player day 1 at ten actions a phase put **four** cards
on every floor loop of the day, and the arrival's second boat put **four on a single beat**.
The plan predicted six and four opening cards; both halves of that were wrong in an
interesting way, and the third finding was not in the plan at all.

- **Six is what a real cast does, four is what the stand-ins do.** `fakeModel` cycles
  `INTENT_URGENCIES`, and in a ten-player round that cycle produced *two* winners where real
  models produced four. So the scripted day showed 2 opening + 2 asked = 4, and Konrad's
  showed 4 + 2 = 6. The mechanism is the same either way and the fix is the same; only the
  number the check reports is different. Worth knowing before reading a card count off a dry
  run again.
- **The extra opening cards come from `chooseFloor`, not from 2.42.** Speakers contend for
  one voice per room, but *every non-speaker is a winner too* — three frogs can haul on the
  same rope, which is the whole point of that rule. `openingCards` tested `row.won`, so
  everybody who moved, handled something or pulled a face got a card on their next beat, one
  of them an `idle` frog explaining why it wanted a floor it never used. Point 10a says "the
  player who **win** that test", singular, and "after showing their **speak**": that is
  `won && canTalk`.
- **The arrival was showing four asked cards on one beat, and nothing in the plan expected
  it.** `askedCards` scanned every `the-thoughts` entry of the *phase*, and since 5.9 a phase
  can close its floor loop more than once — the arrival runs one leg per boat. A reflection
  carries no room of its own (the room it names is `the-thoughts`), so boat two replayed boat
  one's two reflections underneath its own. That is a 5.9 leftover rather than anything 5.10
  asks for, but it is squarely inside "show their reasoning one after another", and no
  reading of the point survives four of them.

## The unit is the floor loop, not the phase

The plan's check was "no **phase** yields more than three cards", and that is not a sentence
that can be true after 5.9: the arrival is five legs of one boat each, `closeFloor` writes a
closing line at the end of every one, and 2.49 — which 10b is, already built — asks its two
players per leg. Eight phases out of nine run exactly one loop, and for those the two
readings are the same sentence.

So both sources are now bounded by `legStart`, which walks back to the previous
`detail.floorEnd` of the same phase. Nothing new is recorded for it: the boundary was already
on the log, because 5.9 put it there. That single helper fixes the arrival's four asked cards
and gives boat two an opening card of its own, which it never had.

**`tookTheFloor` picks one row out of a round.** Highest urgency among the rows with
`won && canTalk`; and on an exact tie — the one case that legitimately puts two voices in a
room — urgency cannot separate them by definition, so the card follows the floor and goes to
the one who was **not** interrupting. That is a fact `chooseFloor` already recorded and the
round already wrote down.

**The winner is picked across the round rather than per room**, which is the one place this
differs from the floor chart. A leg can hold two rooms — the morning chats span the hall and
the quiet corner — and per-room would make "three a loop" true only of one room at a time
while the phase quietly showed four. Picked across the round, a two-room leg opens on exactly
one card, in whichever room the loudest voice was in, and the other room opens on nothing.

## The quiet cards, and `pickHalf`

2.41's half-the-room is **deleted**. Point 10 lists what survives and it is not on the list;
the point is a reduction, and reading it as "these two, and also the old one" would leave a
quiet phase at five cards with a six-frog cast.

`pickHalf` and the seeded shuffle it wrapped existed for nothing else, so both are gone
rather than left as a tested function nothing calls — along with their two checks and the
`seededShuffle`/`hashSeed` import in `thoughts.js`. `intent.js` still exports both; they are
the floor's own tie-break and `engine.js` uses them for `reflectionBands`.

**`detail.floorEnd` and `detail.quiet` are untouched**, and deliberately. The closing line is
a real beat that 2.49's cards hang on, `chart.js` reads the round behind it, and
`tests/sim.html` still asserts that every closing line says which way its loop ended. What
changed is only what the *viewer* is shown on it.

**`CARD_KINDS` survives**, which was the other thing worth not breaking. 2.50's passing
feelings live in the same invisible room as a reflection and are deliberately not cards; the
room says who may read a thought, and the marker says how it is presented. Removing a source
must not remove that distinction, and the check for it is still there.

## Tests

The check written first is `tests/sim.html`'s: three whole generated days — a seven-player
day 1 with two boats, and the sentinel run's day 1 and day 2 — counted one floor loop at a
time, opening cards and asked cards separately. On the code as it was it failed all five
ways at once: *27 loops, worst 4*, only five of them at three, more than one opening card,
more than two asked cards, and the arrival's boats sharing their reflections. It passes at
27 loops, worst 3.

Two things keep it from passing vacuously: a `thoughtsFor` that answered `[]` to everything
would satisfy "no more than three", so the count of loops that play *exactly* three is
asserted too, as is the count that play exactly one opening card.

`tests/index.html` holds the same claims against hand-built logs, where the shapes
`fakeModel` never produces can be written down: a round with four winners and one voice, a
round whose only winners were handling things, a round that opens nothing because the first
one to speak spoke later, an exact tie, a quiet round, and a leg across two rooms. The
`claim` helper grew an `extra` argument so a non-speaking winner and an interrupter can be
written as `chooseFloor` really records them. `tests/ui.html` walks the whole fixture phase
through the real player a step at a time and counts three.

## Left out

- **A phase can still show more than three cards, and the arrival is the phase.** Two boats
  is six, five boats is fifteen — three per boat, each in its own shot, which is what 5.9's
  one-boat-at-a-time cut makes of them. Counting per phase instead would mean four of the
  five boats saying nothing at all about what anybody was thinking, and would have to unbuild
  2.49-per-leg to do it.
- **The opening card is still the *first* round's, not the loudest round's.** 10a says "when
  the first intent test is done", so a phase whose opening round was tepid and whose fourth
  was furious shows the tepid one. Picking the round instead of taking the first would be a
  different point.
- **A round where the floor went to somebody who then walked out of the room shows no card.**
  The engine skips such a slot (`if (!player || !room) continue`), so the winner never
  appears and the opening card waits for a first appearance that never comes. Rare, harmless,
  and the alternative — falling through to the second-loudest speaker — would be a card about
  a line the viewer did not hear.
- **Nothing measures whether three is the right number.** It is the point's number and the
  cards are still read out word by word, so a nine-phase day still spends real time on them;
  the speed slider is the only lever and there is still no "skip thoughts" preference, which
  is the owner's decision rather than an implementation one.
- **A day already on disk keeps whatever `because` it recorded**, including from rounds whose
  winner never spoke — those lines are simply not drawn now. Nothing was removed from any
  log, so the reduction is reversible by changing `thoughts.js` back and reloading.
- **An editor can still cut the line either card hangs on**, exactly as before. With no
  editor — the default — `uncutCut` keeps every visible beat and both always play.
