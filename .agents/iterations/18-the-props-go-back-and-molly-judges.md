# Iteration 18 — The props go back, and Molly judges

**Points covered:** milestone 2 points 30 and 31.

> **30.** The players keep their items from the competition, and that is an errors - items
> need to be returned after competition ends.
>
> **31.** When competition ends, there needs to be another fixed phase, where Molly comes
> and shares the result of the competition.

One bug and one phase, and they belong together: the props have to be back on the field
before Molly walks out to announce the result, or she gives out the prize to a group still
holding the rope.

## Built

```
src/schedule.js                     the competition-result phase; day 1 selects by id
src/sim/engine.js                   RESULT_PHASE; returnEquipment(); witnessedByMolly();
                                    the result block; HOST_TASKS['competition-result'];
                                    hostTaskFor takes names; snapshotDay gets phaseId
src/sim/agents.js                   competition_result schema; agents.competitionResult()
src/sim/checkpoint.js               phaseId on the snapshot; phaseIndexOf() on restore
src/sim/session.js                  estimateCalls counts the judging call
src/sim/fakeModel.js                a stand-in verdict
src/store.js                        saveDayProgress takes competitionResult
src/views/day.js                    itemsUpTo reads detail.itemMoves; persist writes the result
prompts/molly-competition-result.md the new prompt
tests/index.html                    the whole schedule in order, twice
tests/sim.html                      the gather-up, and everything about the judging
tests/game.html                     both days: props returned, result given once
tests/storage.html                  stopping on the competition boundary; resume by phaseId
tests/ui.html                       the field replayed through a detail.itemMoves entry
```

## Point 30 — the props go back on the field

The bug was exactly as reported and slightly worse than it looked. `itemsIn(log, roomId)`
resolves a held item **through its holder's current room**, so a rope picked up at ten
o'clock did not merely stay picked up — it *followed its holder* into the afternoon, the
Round Table and the Toads Meeting. It was therefore in the item line of every one of that
player's prompts for the rest of the day, and drawn on the stage in every later scene,
because the player keeps any item where `item.holderId || item.roomId === scene.roomId`.

`returnEquipment()` runs in the competition phase's **epilogue** — the region after
`log.step += 1` where the ceremonies live — rather than at the top of the next phase. That
placement is what makes the line drain and cut into the competition's own shots like any
other beat, instead of arriving orphaned in a phase it does not describe.

Three decisions that are not visible in the diff:

**One entry, not one per prop.** `itemsUpTo()` understood a single `detail.itemMove`.
It now also reads `detail.itemMoves`, a list of the same shape, and the gather-up writes
one system entry carrying all of them. The singular form is still read, and always will
be: days already on disk use it. Both shapes are asserted.

**Returned, not deleted.** Each prop is dropped back into the competition room. They stay
lying on the grounds while Molly gives the result (31) — which is the right picture, she is
standing over the equipment — and then fall out of later scenes on their own, because their
`roomId` stops matching the room being staged. Nothing had to be taught to hide them.

**No `resumingMidPhase` guard, deliberately.** The brief asked for one "the way the phase
opening does", and that would have been a bug. A mid-phase resume lands *inside* the floor
loop; the epilogue has not run yet, so skipping it would leave the props held exactly as
before. What the epilogue actually needs is **idempotency**, which it has: with nothing
held it writes no entry at all. `tests/storage.html` proves it by stopping on that exact
boundary and carrying on — one gather-up entry in the whole day, nothing held at the end.

**The Pond Shield is untouched and unmentioned.** It was never an item on the field: it is
`conceals` on a prop, already converted into hidden season state by `revealShield()` at the
moment that prop was picked up. Handing the prop back therefore reveals nothing, and the
gather-up entry names neither the Shield nor its finder. Asserted directly.

## Point 31 — a phase where Molly gives the result

A new fixed phase, `competition-result`, on the grounds at 11:30, between the competition
(10:00) and the afternoon (12:00). Molly hosts it — she is the whole point of it — and it
gets an ordinary floor loop, so the players react to the verdict. That reaction is the
drama the phase exists for, and the floor already self-limits: a round where nobody wants
to speak ends the phase.

### The magic-index trap, defused

`FIRST_DAY_PHASES` was built out of `STANDARD_PHASES.slice(2, 5)` and `STANDARD_PHASES[6]`.
Inserting a phase at index 4 would have silently made day 1 run *morning chats, competition,
the result* with **no afternoon**, and then a **second Round Table** instead of the evening
— a broken day, no error anywhere. Day 1 now selects phases by id through a local
`standard(...ids)` helper that **throws** on an id the standard list does not have. Two
tests spell the entire ordered id list out, for day 1 and day 2, so the next insertion
cannot repeat this quietly.

### The result is judged, not computed

Nothing in the codebase decides who won a competition — CLAUDE.md says so outright, and
that has not changed. So the result is *judged*, and the house pattern for that was already
in the morning: `competitionIdea()` writes a structured plan into the invisible
`mollys-mind` room and `hostTaskFor` folds it into her host turn. `competitionResult()` is
the same shape, one phase later:

- a `competition_result` schema — `succeeded` (yes/partly/no), a `headline`, `gold`, the
  `prize`, a `reason`, and `standouts`;
- a new `prompts/molly-competition-result.md`, given the plan, the equipment, the roster
  and the visible log of the competition;
- the answer written into `mollys-mind` as a `kind: 'plan'` entry, then handed to her host
  turn by `hostTaskFor`, with an explicit instruction not to change the verdict.

So the log says what she decided *before* she says it, and the announcement can be checked
against it — which is what `tests/sim.html` and `tests/game.html` do.

**`gold` is a separate integer from `prize`** so the usual case (thousands of gold pieces)
is data rather than prose, while the spec's other options — a bonus challenge, an item
prize — still fit in the string. A failed run is `gold: 0`.

**Every id is validated against the living cast.** `standouts` is filtered to real, living
players and capped at three; `succeeded` falls back to `partly` if it is not one of the
three words; `gold` is clamped to a non-negative integer. The stand-in model deliberately
returns one real id and one that does not exist, so the filter is exercised on every dry
run rather than only in a unit check.

### What she is shown, and how the Shield stays hidden

The interesting part turned out to be *not needing a filter*. The brief said "do not pass
shield state into this prompt", and the mechanism for that was already in the log:
**audience**. Invisible rooms have an empty audience, so `mollys-mind`, `the-floor` and the
call log are excluded for free; and the one thing the field kept from her — a frog finding
The Pond Shield, appended with an explicit `audience: [finder]` — is excluded for the same
reason. `witnessedByMolly(log, 'competition')` is one line, has no list of secrets to keep
up to date, and is right by construction. The prompt also says so in words, and the host
task repeats it, because a schema description is a request rather than a guarantee.

### Saved days, and `phaseId`

Inserting a phase shifts every index after it, and checkpoints store `phaseIndex`.
`snapshotDay()` now also stores `phaseId`, and `restoreDay()` prefers it, falling back to
the index when it is absent or names a phase the schedule no longer has. A phase-boundary
checkpoint at the end of a day carries `phaseId: null` on purpose — its index points one
past the last phase, and there is no phase to name.

**This does not repair existing saves, and cannot.** A checkpoint written before this
iteration has no `phaseId`, so it resumes by index; a day of Season 3 that stopped after
the competition will come back one phase to the left of where it stopped and replay the
competition. The field protects the *next* schedule change, not this one. There is nothing
in those files that could say otherwise.

## Cost

Measured with the stand-in model, 6 players, 10 actions per phase, no editor:

| | before | after |
|---|---|---|
| dry-run day 1, actual calls | ~313 | **355** |
| `estimateCalls` day 1 | 187 … 533 | **211 … 605** |

The new phase costs one structured judging call, one host turn, and one ordinary floor
loop — which is where nearly all of the increase is, as it is everywhere else. About +13%
on a real day. `estimateCalls` counts the judging call explicitly, beside the morning's
plan; the host turn and the floor loop were already counted generically.

## Left out

- **The result is not in the checkpoint.** It lives on the day, beside `day.competition`,
  and is persisted the same way. Replaying the result phase re-judges it, exactly as
  replaying the greeting re-invents the competition. Consistent, and cheap enough.
- **A competition is still not a task with a state machine.** Molly judges what the log
  says happened; nothing checks whether the rope actually went round the post. Point 30
  makes the props behave, it does not make them mean anything.
- **Nothing caps the result phase.** It gets the standard `actionsPerPhase` budget like
  every other phase. A per-phase cap was rejected: the floor loop's own "nobody wants the
  floor" rule is the anti-babbling mechanism, and a special case here would be the first
  one in the schedule.
- **Old checkpoints still resume by index**, as above.
