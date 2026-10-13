# Iteration 60 — A longer competition that can end early

**Points covered:** `PROJECT.md` section 13 (Competition time size), points **1–3** — the
whole section. `[DONE]`.

> **1.** Let's increase the amount of max beats of the Competition from 3 times the base value
> to 5 times the base value.
>
> **2.** Make sure that the Competition phase ends when players met the victory conditions,
> before the budget of "5 times the base value" is used.
>
> **3.** Make sure that Molly always informs players that the competition time is limited - let
> her say specifically how much number of actions they have.

Built **3, then 2, then 1**, and committed in that order: point 1 is one character and had to
land after the early exit that pays for it.

---

## What landed

The competition gets five times the configured budget instead of three, it stops the round
Molly judges the task finished, and she tells the field how many actions it has before they
start. Her morning plan now writes the finish line she will judge them against.

| File | What changed |
|---|---|
| `src/schedule.js` | `actionScale: 3` → `5`; `phaseActions`' comment re-reasoned. |
| `src/sim/intent.js` | `mayJudgeTask({judgePhase, actionsDone, askedAt})` — pure, beside `mollyMayBreakSilence`. |
| `src/sim/engine.js` | `mayJudgeIn(phase)`, `actionBudgetNote(actions)`; the judging call at the top of each round; `HOST_TASKS.competition` rewritten; `hostTaskFor` takes `actionsPerPhase` and its competition branch moved above the "no plan" guard. |
| `src/sim/agents.js` | `done_when` on `COMPETITION_SCHEMA`; `COMPETITION_CHECK_SCHEMA`; `agents.competitionCheck`; the purpose map. |
| `src/sim/session.js` | `judgeCost(present, budget)`, exported; charged per leg for the judged phase. |
| `src/sim/fakeModel.js` | `setFakeTaskDone(predicate)`, null by default; `competition_check` branch; `done_when` on the plan fixture. |
| `prompts/molly-competition-idea.md` | asks for `done_when`. |
| `prompts/molly-competition-check.md` | new. |
| `tests/{index,sim,game,estimate}.html` | 45 new checks. |

**Suite: 2433 → 2478, all six pages green.** index 1074→1091, sim 269→291, game 138→141,
estimate 52→55, ui 710 and storage 190 unchanged.

---

## Point 2 is the one with a design in it, and here is how it was settled

The plan is right about the problem and `CLAUDE.md` says it outright: **there are no victory
conditions.** `COMPETITION_SCHEMA` had no success criterion at all and `competition_result`
asks, *afterwards*, whether they `succeeded`. So the point cannot be a check.

The plan proposed a criterion on the morning plan (free, same call) plus a per-round judging
call fed through `witnessedByMolly`. **That is what was built**, with four decisions the plan
left open and one alternative rejected on a real argument rather than on cost.

### Where in the round, and it is the cheap end

She is asked at the **top** of the round, after the empty-room check and before the
metaprompts. Two reasons, and the first is the one that matters: the log she is shown holds
every action of every round before this one, so it is complete; and a `finished` answer then
saves the whole round of metaprompts rather than arriving one round too late. Asking *after*
the actions would cost `present + 1` more calls on the round that ends the phase.

### "It cannot fire before anything has happened" — counted in actions, not rounds

The plan said "ask from the second round, or after the first action, and say which and why".
It is **after the first action**, and the difference is not cosmetic: since section 9 a first
round can come back silent, and a phase whose first round was silence has done nothing for
her to judge. `actionsDone > 0` is the clause.

### And a third clause the plan did not have, which is what makes the cost a number

`askedAt` — how many actions were on the record the last time she was asked. **She is never
asked twice about a field that has not moved.** Without it, section 9's two silent rounds per
leg each buy a judgement about a log she has already judged: the same answer bought again.

With it, an ask is exactly one distinct positive value of `actionsDone` seen at a round's top.
Those values live in `1..budget`, and `budget` itself is never seen at a round top because the
`while` has already ended. So the bound is **exactly `budget - 1`**, and the floor — every
round filling the whole budget — is `ceil(budget / mostPerRound) - 1`. That is `judgeCost` in
`session.js`, and it is exact rather than approximate, which is why the estimate's bracket
could be moved with confidence.

### What was rejected, and it was not rejected on cost

**Letting the players say they are finished.** A `finished` field on the metaprompt schema
would have cost **nothing at all** — the metaprompt round already happens — and it was the
strongest alternative by a long way. It was rejected because it hands the victory judgement to
the contestants, who have every reason to claim success; 2.31's whole argument is that Molly
judges, and "Molly's rulings are final" is in the domain model. A phase that ended because
three frogs said it had would be a phase a model could talk its way out of. Worth recording
because it is cheap, and because if the judging call ever has to go, this is where it goes.

Two smaller ones: **reusing `COMPETITION_RESULT_SCHEMA`** (same cost, and it asks for a prize
and standouts mid-field — either thrown away or pre-empting 2.31's verdict from round three),
and **asking every other round** (cheaper by half, arbitrary, and a finished competition then
runs one more round than it needed to).

### The four things the plan listed as hazards, and what each turned out to be

- **The Pond Shield.** `witnessedByMolly(log, 'competition')`, never `log.entries`. Molly is
  placed in `rooms[0]` for that phase, so she is in the audience of every visible line; the
  invisible rooms have no audience and the Shield find was appended with an audience of one.
  `tests/sim.html` asserts the field section of the real prompt carries no Shield and no round
  of the floor, and the prompt says it in words too because a prompt is a request.
- **The epilogue.** `break`, so it leaves through the leg's own `closeFloor` and then the
  phase's epilogue, exactly as a spent budget does. `tests/game.html` plays a whole day with
  the exit driven and asserts the phase sequence id by id against the schedule, and that
  nothing is left in anybody's hands.
- **A failed judgement.** Skipped, `AbortError` rethrown. One thing the plan did not
  anticipate: `judgedAt` is set **before** the call, so a deterministic failure is not retried
  against an identical field once a round for the rest of the phase.
- **The dry run.** `setFakeTaskDone(predicate)`, null by default, in `setFakeSilence`'s shape.

---

## Point 3 — she says the number, and the number is the real one

`actionBudgetNote(actions)` in `engine.js`, folded into her competition task by `hostTaskFor`.
The plan's four traps were all real and all taken: the number comes from `phaseActions` and
nowhere else; it is stated as the room's shared total and not an allowance each; it is a
maximum, because point 2 lets her call it sooner; and it costs no calls, which
`tests/estimate.html` asserts on the real engine the way it already does for 5.4's rules and
8.3's welcome.

One thing the plan did not mention: `hostTaskFor`'s competition branch sat **below** the
`if (!plan) return task;` guard, so a day whose morning plan was missing would have had no
clock stated. The clock is a fact about the phase rather than about the plan, so the branch
moved above the guard and now assembles its parts — task, plan, finish line, clock — with
`.filter(Boolean)`.

---

## Point 1 — one character, and nothing else had to be edited to agree

`actionScale: 5`. `tests/estimate.html`'s correspondence identity — "the competition at B
costs an afternoon at `scale × B` plus her host turn plus `judgeCost`" — **survived this
commit unedited**, because it reads the scale off `phaseActions`. That is exactly what it was
written for in 55 and it is the best evidence in this iteration that the field on the phase
was the right shape. Two literals in `tests/index.html` did move: they are the point's own
example (ten a phase is fifty) and the ceiling (forty is two hundred).

---

## Numbers, all measured on day 1, 10 actions a phase, no editor

Day 1 is deterministic; day 2 is not (`ceremonies.js` falls back to `Math.random()` for an
illegal vote target), so every figure here is day 1.

| | before | after 13.2 | after 13.1 |
|---|---|---|---|
| 6 players — day 1 calls | 496 | 510 | **600** |
| 6 players — bracket | 305..845 | 309..874 | **357..1034** |
| 6 players — the competition's share | 124 | 138 | **228** of 600 |
| 6 players — its visible beats | 46 | 46 | **73** of 250 |
| 6 players — its floor rounds | 15 | 15 | **25** |
| 10 players — day 1 calls | 621 | 632 | **740** |
| 10 players — bracket | 316..1287 | 318..1316 | **360..1556** |
| 10 players — the competition's share | 154 | 165 | **273** of 740 |
| 10 players — its visible beats | 41 | 41 | **64** of 273 |
| 10 players — its floor rounds | 12 | 12 | **20** |

With an editor: +11 on every total and on both ends of every bracket (507 → 611 at six, 632 →
751 at ten).

- **Point 3 moved nothing.** Words, not calls.
- **Point 2 costs `rounds - 1`**: 14 judgements over 15 rounds at six players and 3×, 11 over
  12 at ten; 24 over 25 and 19 over 20 at 5×.
- **Every other phase moved by nothing, and this time it is structural rather than lucky.**
  `fakeModel` counts per schema, so a `competition_check` does not consume the
  `player_intent` cycle that decides how many rounds every other phase takes. 8.1 had to
  record the same observation as luck; here the day-1 delta is *exactly* the judging count, at
  both cast sizes.
- **Point 1 alone would have been 576 and 721** — derived rather than measured, and exact for
  the reason above. So the early exit costs about 4% of the phase to buy the right to end it,
  and every round it saves is worth `present + 1` calls.
- **The bracket's floor was deliberately not lowered for the early exit.** `min` is a lower
  bound on the walk, not a prediction. A bracket whose bottom assumed an exit that may not
  happen would under-quote, which is the one direction an estimate must never be wrong in — a
  phase that really does finish early comes in under the floor, exactly as a phase that falls
  silent already does. The plan asked for this to be decided and said so; that is the answer.

---

## Where the plan was wrong

- **"The ceiling gains a call per round, while the *floor* should arguably fall."** Half
  right and half a trap. The ceiling gains `budget - 1` per leg, which is a call per
  action-bearing round; the floor gains `ceil(budget / mostPerRound) - 1`, which is small but
  **not zero** — it moved 305 → 309 at six players. And it should not fall: see above.
- **"Ask from the second round, or after the first action, and say which and why."** Neither
  on its own is the rule. The rule has **three** clauses and the third — never twice about the
  same field — is the one the plan did not have and the one that makes the cost a number
  rather than a number plus section 9's silences.
- **"A judging call per round… when it comes back `done` the floor loop stops."** Right, but
  the plan said nothing about *where* in the round, and the answer is load-bearing: at the top
  it saves the round it ends, and the log it is shown is complete.
- **"`min` assumes every round fills the budget" is not the whole reason the floor barely
  moves.** It is `mostPerRound = min(present, budget)`: at six players and a budget of fifty
  the cheapest walk is nine rounds, so eight judgements against a ceiling of forty-nine.
- **The plan said nothing about `hostTaskFor`'s guard order**, which is a real bug it would
  have shipped: the competition branch was unreachable without a morning plan, so the clock
  would have gone unstated on exactly the day the plan failed.
- **The plan expected `tests/estimate.html`'s identity to need updating for point 1.** It
  needed updating for point **2** (a third term) and not at all for point 1, because the scale
  is read off `phaseActions`. The check is better than the plan gave it credit for.
- **Two test fixtures had to learn `done_when`, and one of them failed in a way that looked
  like something else.** `tests/sim.html`'s in-flight block hand-writes answers per schema
  name; its `competition_plan` fixture was suddenly short of the contract, which cost three
  attempts and a backoff and closed the 1.5s window the block watches — reported as "a whole
  round is outstanding at once, not one call (**0**)", i.e. as if nothing was ever in flight.
  The comment above that fixture already warns about exactly this for `phase_title`. Adding a
  required field to a schema means grepping the fixtures.
- **A check moved *after* `runDay` broke in the way its own comment predicted.** The
  correspondence block's comment says the afternoon's figures must be taken **before** the day
  is run, because the Round Table removes somebody and every figure is a function of how many
  are alive. The new `scaled`/`judge` lines were written below the run first, and missed by a
  whole floor loop. Two minutes, and the comment had already said why.

---

## Left out

- **A competition is still not a task with a state machine, and this point leans on that.**
  The consequence changed rather than the fact: the phase now ends on a reading of the talk
  taken once a round, which means **a room that convincingly says it has finished has
  finished**. The thing standing between a group and an early exit is a paragraph in
  `molly-competition-check.md` telling her that talking about a thing is not doing it.
- **`done_when` is a sentence, not a condition.** The prompt asks for something she could walk
  out and check; nothing verifies that it is. A model that answers "when they have worked well
  together" gets a finish line that can only be felt. It fails softly — the phase then runs to
  its budget, which is what it did before.
- **Nothing measures whether she stops it at the right moment.** That she is asked, that she is
  asked about the field and not the Shield, and that the phase stops on her word are all
  asserted; whether a real model says `true` too early, too late, or at the right beat is
  prose. Same standing gap as 2.24, 5.1, 5.4 and section 9 — and here it is the gap that
  decides whether point 1 was affordable.
- **The early exit is unreachable in a dry run**, so every number above is a competition that
  spent its whole budget. What the exit is *worth* — how often a real cast finishes and how
  many rounds early — is the one figure only a live run can produce.
- **A judged verdict lands in `hostLog`**, so her later prompts carry every "not yet" she
  wrote: about two dozen short lines on a five-times competition. `mollys-mind` is her
  notebook and that is the right room, but her competition-result and Round Table prompts are
  bigger. Same standing cost as 7.1's interview questions. No player can read any of it.
- **The room is not told the phase ended early.** `closeFloor` writes its ordinary closing line
  and the result comes at 11:30 as usual, so a field that finished in nine rounds and one that
  ran out of clock look the same from the sofa. She told them the limit and that she might call
  it sooner, which is the most that is said.
- **A resumed competition is judged again from scratch.** `judgedAt` is not read off the log —
  deliberately, because unlike `askedAgain` and `pleaded` it gates a *private* call that is
  meant to fire every round, so being wrong costs one call rather than a repeated line in the
  room. And a phase that ended early leaves an action checkpoint short of its budget, so
  resuming from it re-asks and may run the field on: the same contract as "replaying the phase
  re-judges the result" (2.31).
- **An editor can cut nothing about this**, which is the one place a ceremony line's standing
  limitation does not apply: the judgement is invisible and the exit is a `break`, so a cut
  changes what the viewer sees and never how long the phase was.
- **The competition is now over a third of day 1's calls and nearly three tenths of its
  beats**, and nothing warns about it: the generate dialog quotes the day as one bracket. The
  lever is the number in the field — a user who wants the old competition types 2 or 6 rather
  than 10 — and, on a real run, the exit.
- **`competition-result` is still not scaled and still not judged mid-phase.** The point names
  the Competition; the result is its own phase with its own loop and no task running in it.
- **Day 2 was not quoted.** It is the same phase and the same increase, but its totals are not
  reproducible run to run (iteration 56's finding), so there is nothing honest to write down.
