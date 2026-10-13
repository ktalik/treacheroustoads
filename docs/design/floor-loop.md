# The floor loop

> Moved verbatim from `CLAUDE.md`, now `AGENTS.md` (source line ranges: 3209-3437 1667-1702). Section numbers such as "2.33" or "section 9" cite `PROJECT.md`; "above"/"below" may point into another file in this folder — see the index in `AGENTS.md`.

### Who acts next (2.5)

`src/sim/intent.js` is the conversational algorithm, and it is pure — no log, no model, no
engine, so the whole thing is testable from a list of numbers. Every round of a phase:

1. **Everyone present is metaprompted** — "do you act, and how badly?" — answered as
   `{act, urgency 0-100, intent: speak|act|none, because}`. Nobody hears an intent, so the
   whole round goes out in one `Promise.all`. This is ~70% of a day's calls.
2. **`chooseFloor()` decides who acts.** Non-speakers all act — three frogs can haul on the
   same rope. Speakers contend: **one voice per room**, the highest urgency. An *exact*
   tie means they all speak, in a random order, interrupting each other.
3. **The chosen act one at a time, highest urgency first**, so each hears the one before
   and the episode gets each line the moment it exists (2.3).

Four things this rests on:

- **`actionsPerPhase` is a total, not a per-player rate** (default 10, was 2 beats each).
  It is spent across every room in the phase, so two boats share one budget. A small value
  starves a multi-room phase — the tests use 8, not 1. `tests/ui.html` generates at **4**,
  set through the dialog's own field (2.45): it is what a generated day costs *the view*
  that made that page slow, and a smaller day still runs every check.
- **…and it is not the same number in every phase since section 8 point 1.** The competition
  gets **five times** it (three until section 13 point 1), and the scale is `actionScale: 5`
  on that phase in `schedule.js`
  with `phaseActions(phase, actionsPerPhase)` the one place it is applied. It is data on the
  phase for the same reason `floor: false` is (7.1): the budget reaches the loop through
  **two** independent call sites — `runDay` in `engine.js` and `estimateCalls` in
  `session.js` — and a `* 3` written at one of them is a silent disagreement about money.
  Scaled in the engine alone the generate dialog quotes a third of what the competition
  costs; scaled in the estimate alone the bracket stops bracketing anything. Nothing is
  rounded and nothing is capped: the field allows 40 and 40 × 5 = 200 is what somebody
  typing 40 asked for — and since section 13 point 2 the phase can stop before it spends a
  budget that size, which is the other half of why 200 is allowed to stand.
  `competition-result` is deliberately **not** scaled — the point names
  "Competition", and the result is its own phase with its own loop (2.31).
- **Two rounds where nobody wants the floor end the phase — three at the Round Table.** That
  is the anti-babbling mechanism, not an edge case: a quiet phase is meant to be quiet and to
  cost one round — since section 9, two, and since section 12 point 4 a *vote* that opens
  silent gets Molly and one more poll. Since 5.9 it ends the **leg** — see below; for eight
  phases out of nine those are the same sentence. See "One more chance to break the silence".
- **`canTalk: false` is enforced twice.** `actionSchema({canTalk})` drops `talk` from the
  enum, and `applyAction` refuses it anyway — a JSON schema is a request, not a guarantee,
  and a provider ignoring the enum would put two voices in one room.
- **A ceremony is not a round**, so the engine bumps `log.step` before dispatching one.
  Everybody speaks at the Round Table because Molly said so, and the floor is not
  answerable for those lines.

### One more chance to break the silence (section 9)

"Silence is kind of popular, even if there are 10 players." A round nobody wanted no longer
ends a leg on the spot: the **first** one buys the room one more round, and the second one
ends it. The anti-babbling rule is delayed by exactly one round, never removed.

`roundOutcome({took, askedAgain})` in `intent.js` is the whole rule and returns `ROUND_ACT`,
`ROUND_ASK_AGAIN` or `ROUND_OVER`. It is pure, like everything else in that file, and it has
to be: the path is unreachable in a dry run, so this is where the rule is really checked.

- **The announcement is the mechanism, not decoration.** A second poll of the same players
  with the same personal logs is the same question, and a model that answered "nothing to
  say" answers it again. What makes the second answer *able* to differ is that the silence is
  now a fact in their logs. So `SILENCE_NOTE` is a visible `system` line, appended before the
  re-poll, naming nobody and giving no count — the same rule as `closeFloor`'s own line and
  the arrival's footsteps. It is an invitation, not a stage direction: nothing in the castle
  knows there is a poll.
- **One line per room of the leg that still has somebody in it**, not one into `rooms[0]` the
  way `closeFloor` writes its closing line. The two lines have different jobs, and a frog who
  wandered to the quiet corner and was never told would be asked exactly the same question
  twice. In practice this is one line — the second room of a two-room leg starts empty — and
  an all-silent six-player day 1 writes exactly ten, one per leg.
- **`askedAgain` does not reset when somebody speaks**, and that is the reading of "one last
  time for them to respond to the silence": under a resetting counter it would be one last
  time *this* time and again later. It is also what keeps the cost a number rather than a
  multiplier — see "Cost". Reversing it is one line here and a doubled ceiling in `floorCost`.
- **It is read back off the log**, not started at `false`: the announcement this leg wrote, in
  this leg's own rooms. No room belongs to two legs (the boats are one room each; every other
  phase is one leg), so that is an exact test — and it is what makes a mid-leg resume remember
  that it has already had its chance. Same rule as `urgencyTotals`.
- **The re-poll is a new round number, and nothing had to be written for that.** `continue`
  re-enters the `while`, which bumps `log.step` at the top like any other round — so the tie
  seed differs, the chart's key differs and its subtitle is true.
- **It consumes no action**, because no action was taken; the budget is untouched.
- **`closeFloor`'s `quiet` still reads `rounds.at(-1)`.** That is now the *second* empty
  round, which still means the leg ended in silence.
- **The label is a marker, never re-derived.** `detail.askAgain: true` on the `the-floor`
  entry of the round that was answered by asking again, written from the same `outcome` the
  loop branches on and before the round is appended. Both empty rounds of a pair have every
  row quiet and nobody marked, so they are indistinguishable from their own data and the
  label is true of only the first. `chart.js` draws `SILENCE_KICKER` above the panel on it —
  and the chart being continuous is what puts that panel on screen for exactly one beat, the
  announcement, so it needs no freshness key of its own.

**And below that rung, at the Round Table only, there is Molly** (section 12 point 4). A leg
that has been silent from its very first round gets her, once, before it ends: a silent Round
Table is **poll, notice, poll, Molly, poll — and then over**, whatever comes back.
`roundOutcome` gains `ROUND_PLEAD` and the ordering is the whole of it — `askedAgain` first,
because the room is told before the host is troubled, and `mayPlead` last, because she is the
final thing tried.

- **The bound is `pleaded`, and nothing else.** `detail.plea` on her line, read back off the
  log in this leg's own rooms exactly as `askedAgain` is, never kept in a local — so a leg
  resumed from a mid-leg checkpoint remembers she has already asked, and there is exactly one
  place in the file that can turn it on. It is deliberately **not** `silentThroughout` doing
  that job: after the plea the room may still be silent, and it is being asked whether it is
  *sure* rather than asked again for ever.
- **`mayPleadIn(phase)` in `engine.js` is the one place `round-table` is named**, because the
  loop that spends the extra round and `estimateCalls`, which charges for it, both read it —
  section 8 point 1's `actionScale` lesson, where a number written at one of two call sites is
  a silent disagreement about money. `floorCost` therefore takes `quiet` (1 everywhere, 2 at
  the table) rather than knowing it. Day 1's table is `toad-selection` and is deliberately not
  it: it takes no vote, so there is nothing for a plea to be the last chance before.
- **"Starts with a silence" is read off the log**, as "every round of this leg so far came
  back empty" — which is stronger than counting actions, the obvious version: a round that
  gave the floor to somebody who then walked out of the room takes no action but is not a
  silence, and `detail.floor`'s `won` rows say which.
- **`mollyMayBreakSilence` is a pure predicate composed with `roundOutcome`**, not a flag
  inside it — `interviewOver` / `mollyMayComment`'s shape (section 10 point 1). It takes
  `pleaPhase` as a fact rather than a phase id, which keeps `intent.js` free of the schedule:
  no log, no model, no engine is that file's whole character.
- **`SILENCE_PLEA` is authored**, one line, and lives in `engine.js` **beside
  `SILENCE_NOTE`** rather than in `ceremonies.js` where Molly's other authored text is: the
  two are a pair written by the same branch of the same loop for the same reason, and
  `ceremonies.js` holds the text of *ceremonies*. It says what happens next rather than what
  does not (5.8) — the papers, the vote, the day moving on. `tests/sim.html` drives a silent
  day 2 and asserts **no prompt of it carries a violent word with the plea in every one of
  them**; the page's own sentinel run plays a day that never falls silent, so it could not
  have said that.
- **It goes into `legRooms[0]`**, which is where the engine placed her and where `closeFloor`
  writes its own line. That is the difference from `SILENCE_NOTE`, which goes into *every*
  room of the leg that has somebody in it: a host can only say something in one room.

### The silence label blinks, on the wall clock (section 12 point 3)

The gold label's **background** pulses from nothing to `rgba(226,184,87,.2)` and back over
`KICKER_BLINK_MS` (2400). Four things, and the first is the trap this stage has now hit seven
times:

- **A negative `animation-delay` from the wall clock, so a rebuilt node resumes rather than
  restarts.** The panel is a fresh node on every render and the wait ticker renders once a
  second while a day generates, so an animation started by the node's own arrival would
  restart every second and sit frozen near the top of a 2.4s cycle for the whole thirteen
  seconds the label is up. 4.6a's rule — no keyframe, compute the value per frame — needs a
  **ticker**, and this label has none and must not grow one: it is not tied to the playhead,
  and a ticker for it would be the ceremony machinery 5.1 deliberately is not. So the
  freshness question is answered from the animation's own progress the way 2.50 and 4.6a
  answer it, except that the clock is the wall clock: `blinkDelay(now)` is `-(now % 2400)`,
  which is CSS for "this started that long ago", so every node built at the same moment is at
  the same phase. Nothing to keep in sync and no view state. **The price**: the blink ignores
  the karaoke speed slider, which every *paced* duration in the player obeys. That is the
  right way round for an indicator — a blink is chrome saying "look here", not part of how
  fast the episode is watched.
- **It is the one animation on this panel that deliberately outlives `is-settled`**, and that
  reverses a check iteration 56 wrote. Settled means "this is not arriving", which is true of
  an entrance and false of an indicator. The exception is written into the settled rule as
  `*:not(.stage-chart-kicker)` rather than as a louder rule further down the file: **a rule
  that wins only by being written later is the accident that let 5.13's boat card keep an
  entrance it was told to drop.** Every check here reads `getComputedStyle`, never the class.
- **The text stays legible at both ends**, measured against the panel's own ground composited
  over the lightest corner of the frame's gradient: 10.2:1 at the trough and 6.8:1 at the
  peak. The keyframe touches **only** the background — not the colour and not the opacity of
  the line, because a text that fades is a text you cannot read for half of every cycle and
  5.11's three-way ladder of text strengths is not something a blink may borrow a rung from.
- **The padding is funded, not spent.** 5.7's height budget for this panel still stands, so
  the 4px of vertical padding came out of the label's own `margin-bottom` (6 → 2) and the
  panel is exactly as tall as it was; `margin: 0 -5px` beside `padding: 0 5px` keeps the
  **content box** the width it was, or the sentence would break over three lines and the clamp
  would cut it. The duration is written twice — the constant and the keyframe — and a check
  asserts the two agree.

### A phase is legs, and the arrival is the one with more than one (5.9)

`legsOf(phase, rooms)` in `engine.js` splits a phase into the pieces its floor loop runs one
after another. Almost every phase is **one** leg holding every room it has — the hall and the
quiet corner are the same conversation, and somebody may walk between them mid-round — so
everything above reads exactly as it always did. The **arrival** is five legs of one room
each, played through in order: boat one introduces itself, talks, closes, and only then does
boat two begin.

The bug it fixes is `chooseFloor`'s one-voice-per-room rule meeting a phase-wide loop: every
round handed a line to *each* boat, and `uncutCut` groups shots by room, so the episode cut
back and forth every round — introduce, introduce, back to the first for small talk. Five
things hold the new shape up:

- **It is a loop over rooms, never a special case for two.** Five boats of five is a legal
  cast; `tests/game.html` plays a river of twenty-five and asserts all five boats, in order,
  none revisited.
- **The budget divides, and it divides by passenger.** `legBudgets(total, sizes)` is
  proportional with largest-remainder, not an even split — six players are a boat of five and
  a boat of one, and half the phase's actions handed to the lone passenger is five beats of
  somebody talking to themselves on a river. The shares always add back up to the total
  exactly, and a boat can come out with **nought** at a small budget: a floor of one would
  push the total over the moment there were more boats than actions. Its passengers still
  introduce themselves and it still gets a closing line.
- **The introductions moved into the leg, and are guarded on the log.** A player who has
  already said their name in this phase (`detail.profession`) is not asked again, which is
  what makes a rewind that lands mid-river replay the talk without a second round of
  introductions. `player.name` is the obvious test and is the wrong one — regenerating a day
  from scratch leaves last time's names on the cast and every frog would skip.
- **An introduction gets a step of its own** (`log.step += 1`), the same rule and the same
  reason as a ceremony. It used to be true by accident, because every introduction in the day
  happened before the first round was ever asked; playing the boats one at a time puts boat
  two's introductions *after* boat one's last round, and without the bump they share its step
  and read as five frogs talking over each other in one round. `tests/game.html` has asserted
  that since 2.5 and is what caught it.
- **`closeFloor` runs per leg, and that is as much the fix as the loop is.** Its line is
  written into `rooms[0]`, so one line per *phase* would have ended the arrival by cutting
  back to boat one after boat two had finished talking — the very jump the point is about.
  It also makes 2.49's loudest and quietest the loudest and quietest **of that boat**, which
  closes a standing limitation: `floorRounds(log, phaseId, roomIds)` and
  `urgencyTotals(rounds, roomIds)` narrow by round *and* by row, because an arrival generated
  before 5.9 has one round holding every boat's passengers.

**A checkpoint names its leg** (`legIndex`, beside `actionsDone`), and `actionsDone` now
counts actions of that **leg**. For every phase but the arrival there is one leg, so it is
the number it has always been and a day on disk resumes unchanged. `restoreDay` falls back to
leg 0 when the field is absent — see "Resuming a stopped run". `tests/storage.html` rewinds
into boat one and into boat two, because they fail differently.

The floor's own record (`the-floor`) carries what everyone claimed and who got it. It is
the only thing that explains why a phase went the way it did, and no player may ever read
it. `fakeModel` cycles through `INTENT_URGENCIES` chosen so a round reliably contains a
clear winner, an exact tie, and somebody with nothing to say.

**The round is now visible to the viewer** (2.33) — but only to the viewer. It is recorded
twice in the same entry: the sentence, and `detail.floor` as structured rows, which
`src/world/chart.js` draws on the stage. Nothing about that chart is stored anywhere a player
can reach; see "Who acts next, and the vote, are drawn as charts" above. Anything added to
`detail` here inherits `the-floor`'s empty audience, so it stays secret — but only as long as
nothing starts feeding `entry.detail` into a prompt.


### The floor loop ends with a line, and that line has a price

`closeFloor()` in `engine.js` closes every floor loop: the two reflections into
`the-thoughts` first, then **one visible `system` line** carrying
`detail: {floorEnd, quiet}`. Half of it already existed — the loop has always written
"Nobody has anything they want to say, and the moment passes." for an empty round — and it
is now written for both ways a loop can end, because 2.49 needs a beat at the end of *every*
phase.

- **The order is load-bearing.** `thoughts.js` looks backwards only: while a day is
  generating the player is handed each line as it arrives, so a card that had to look ahead
  would sometimes simply not appear (the rule 2.36 wrote down). The marker must therefore be
  appended *after* the reflections it shows.
- **The cost, stated plainly: one extra nameless line per phase enters every player's log**
  and therefore every later prompt — nine short lines a day. That is the price of never
  looking forward. It names nobody, it is true, and `tests/sim.html` asserts both.
- **`urgencyTotals` is read back off the `the-floor` entries**, never accumulated in a
  variable, so a phase resumed from a mid-phase checkpoint totals everything it has ever
  asked. `floorRounds`, `urgencyTotals` and `reflectionBands` are exported and checked as
  arithmetic.
- **Reproducibility uses the PRNG that is already here.** `seededShuffle`/`hashSeed` in
  `intent.js`: `reflectionBands`' tie-break seeds from the phase id and day number, stable
  across a reload, a rewind and a reopened day. Do not add a second generator. (`pickHalf`
  was the other caller and is gone with 2.41's quiet cards, 5.10.)
- **A failed reflection is skipped, not fatal** — the day has never stopped for a decoration
  — but an `AbortError` is rethrown, because that is the user pressing Stop.
- **One player alone is asked once**, and the band that survives is `highest`.

**A private thought is a new kind of secret, and there is a test that proves it stays one.**
`the-thoughts` is the fifth invisible room, so its entries have an empty audience by
construction. `tests/sim.html` stamps a canary into the `because` of every metaprompt answer,
the `thoughts` of every reflection and the `feeling` of every answer at the choosing (2.50) as
they come back from the model, then searches two whole generated days: no prompt, no personal
log, no entry a room can see, no kept scene and nobody's notes contain it — and the canary is
asserted to have really been produced, so the block cannot pass vacuously.


