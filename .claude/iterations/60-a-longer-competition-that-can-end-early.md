# Iteration 60 — A longer competition that can end early

**Points covered:** `PROJECT.md` section 13 (Competition time size), points **1–3** — the whole
section.

> **1.** Let's increase the amount of max beats of the Competition from 3 times the base value
> to 5 times the base value.
>
> **2.** Make sure that the Competition phase ends when players met the victory conditions,
> before the budget of "5 times the base value" is used.
>
> **3.** Make sure that Molly always informs players that the competition time is limited - let
> her say specifically how much number of actions they have.

Read them from `PROJECT.md`, not from here.

**The three are one change, not three.** Point 1 alone makes the competition about a third of a
day's spend; point 2 is what makes that affordable; point 3 is what makes it fair, because a
room that does not know it is on a clock cannot use one. Build **3, then 2, then 1** — put the
number up last, when the early exit that pays for it already works.

---

## A note on this plan

**Everything below that is not a file path or a quoted line of existing code is a hypothesis.**
These plans have been wrong repeatedly and in one repeating way: confident assertions from
reading rather than from running. 55's was wrong about text measurement in a way that changed
its whole design; 57's about which dimension bound the thing it was about; 58's specified a
mechanism that turned out to be dead code. **Contradicting this plan is a success.** Carry a
**"Where the plan was wrong"** section in the record.

---

## Point 2 is the hard one, and the reason is written down in `CLAUDE.md`

Read this before anything else, from "Still to build":

> **A competition is not yet a task with a state machine.** Players pick things up, put them
> down and use them, and it is all logged — but nothing checks whether the rope actually got
> round the post, so the game is still won by talking about it. 2.31 does not change that:
> Molly *judges* the result from what the log says happened, which is a reading of the talk,
> not a measurement of the task.

**So there are no victory conditions to meet.** Nothing in the codebase knows what winning a
competition is. `COMPETITION_SCHEMA` gives Molly a title, a plan, a hint, two to five props and
`hide_shield` — and no success criterion at all — and `competition_result` asks her, *afterwards*,
whether they `succeeded` (`yes`/`partly`/`no`).

Point 2 therefore cannot be implemented as a check. It has to be implemented as a **judgement,
made during the phase**, and 2.31 is the precedent for who makes it: she already decides whether
they did it, from `witnessedByMolly(log, 'competition')`. This asks the same question earlier and
more often.

### The shape to build

Two halves, and the first is nearly free:

- **The morning plan gains a success criterion.** One more field on `COMPETITION_SCHEMA` — what
  counts as done — asked in the call she already makes, so it costs nothing. Without it, "are
  they finished?" is a question about a task whose finish line was never written down, and she
  would answer it differently every round.
- **A judging call per round**, into `mollys-mind`: a small schema (`{done, because}` — keep it
  to what is needed), shown the phase so far through **`witnessedByMolly`**, and when it comes
  back `done` the floor loop stops and the phase moves to its epilogue.

Five things this has to get right:

- **It must not leak the Pond Shield.** `witnessedByMolly` is the whole defence and it needs no
  list of secrets: invisible rooms have no audience, and a Shield find is appended with an
  explicit audience of one. Use that function; do not hand her `log.entries`. `tests/sim.html`'s
  sentinel run is what catches a slip here, and it caught exactly this class of mistake when the
  Interviews were built.
- **The answer goes in an invisible room.** `mollys-mind`, like her plan and her verdict, so no
  player can read that she is thinking about stopping.
- **It cannot fire before anything has happened.** A phase cannot be won in its first round; ask
  from the second, or after the first action, and say which and why.
- **The epilogue must still run.** `returnEquipment()` is in the phase's epilogue and is
  documented as idempotent and deliberately not guarded by `resumingMidPhase`. An early exit must
  leave through the same door as a budget exhaustion, or the props follow their holders around
  for the rest of the day — which is bug 2.30, already fixed once.
- **A failed judging call must not stop the day.** Same rule as a failed reflection or title
  line: skip it, carry on, and let the phase run to its budget. An `AbortError` is the user
  pressing Stop and is rethrown.

### Cost, and it is a range

One call per round of one phase. Derive it, then measure it — and note that **the estimate's two
ends move in opposite directions**: the ceiling gains a call per round, while the *floor* should
arguably fall, because the whole point is that the phase now often stops early. `estimateCalls`
and the engine are deliberately coupled so they cannot drift; whatever you decide `min` means
here, say so in the record, because a bracket whose bottom assumes an early exit that may not
happen is a bracket that under-quotes.

### The testing problem, and it is 56's again

`fakeModel` will never decide a competition is finished unless it is told to, so **the early exit
is unreachable in a dry run** by default. Iteration 56 hit this exactly and the instrument it
built is the precedent: `setFakeSilence(predicate)`, **null by default, changing nothing when
off**. Something of that shape is wanted here — and the rule that path is really checked by is a
**pure predicate**, checked as arithmetic, in the style of `roundOutcome`, `interviewOver` and
`mollyMayComment`.

---

## Point 3 — she says how long they have

`HOST_TASKS.competition` today is one sentence:

```js
competition: 'Announce the competition and explain the rules you planned this morning.',
```

`hostTaskFor(phase, day, names, overnight)` at `engine.js:1498` is where facts are folded into
her task, and it already does this twice — the night's envelope (3.1) and the competition result
(2.31) — under one rule stated in its own comments: **the announcement must be the thing the log
already says happened, never a question the model answers for itself.** The number of actions is
the same kind of fact, so it goes in the same way, which means `hostTaskFor` needs the budget
passed to it. It is called from one place (`engine.js:588`).

Four traps:

- **The number must be the real one.** `phaseActions(phase, actionsPerPhase)` is the single
  source (section 8 point 1), and her line must not be able to disagree with the budget the loop
  actually spends. Do not hardcode a multiplier anywhere.
- **It is a phase total, not a per-player allowance.** `legBudgets` divides a budget between
  legs; the competition has one leg, so the whole number is the room's. Her line should say what
  it is — a shared limit on how many things get done, not "five actions each".
- **After point 2 it is a maximum, not a promise.** The phase can now end sooner, so a line
  saying "you have exactly fifty actions" would be false. She is telling them the time is
  **limited** and what the limit is.
- **It costs no calls** and must not. Say it in `tests/estimate.html`, which already asserts that
  the choosing's authored rules are free — the same assertion, for the same reason: a longer host
  task is words, not a call.

Nothing measures whether she actually said the number, and that is the standing gap this codebase
has for every prose instruction (2.24, 5.1, 5.4). What *can* be checked is that the number is in
the prompt, and that it equals `phaseActions`. Do that.

---

## Point 1 — 3× becomes 5×

`actionScale: 3` on the competition in `src/schedule.js:55`, applied in exactly one place,
`phaseActions` at line 258. The change is one character; the consequences are not.

Iteration 55 measured 3× and the numbers are in `CLAUDE.md`: at six players the competition went
**44 → 124** calls of day 1's 495, and at ten **54 → 154** of 620 — already a quarter of the day
on one phase. A naive 5× is roughly another +80 and +100 on top, which would make one phase about
a third of a day.

- **Measure it, before and after, with and without point 2's early exit.** Day 1 is deterministic;
  day 2 is not (iteration 56 found `ceremonies.js` falls back to `Math.random()` for an illegal
  vote target, and a ten-player day 2 measured 418 then 412 on the same tree). Quote day-1 numbers.
- **Also measure the beats**, not just the calls. 55 recorded the competition's visible beats going
  19 → 46 at six players; five times the base is a longer phase to *watch* as well as to pay for,
  and `CLAUDE.md` already carries a standing note that fifteen seconds is a long hold at five props.
- **`tests/estimate.html`'s correspondence check is an identity**, not a literal: "the competition
  at B actions costs exactly what the afternoon at 3B costs, plus Molly's one host turn". That 3
  is the scale. Update the identity, do not paste in a number from a run — a check edited to match
  the code it tests is not a check.
- **`tests/index.html` asserts exactly one phase in the schedule is scaled.** Keep that.

---

## What must not break

- **The suite stays green**, six pages, **2433 checks or more** — check master when you branch.
- **`intent.js` stays pure**; nothing derived reaches a prompt from `the-floor` or `mollys-mind`.
- **No violent word in any prompt**, no exception list (`tests/sim.html`).
- **No live generation, ever.** `fakeModel` answers every schema.
- **Nothing in `PROJECT.md` gets renumbered.** Mark the three points `[DONE]` in place. Konrad
  adds sections while work runs — 14 and 15 are already there and are not yours.
