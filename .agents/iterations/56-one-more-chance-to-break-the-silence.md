# Iteration 56 — One more chance to break the silence

**Points covered:** `PROJECT.md` section 9 (Attempt to resolve silence), point **1** — the whole
section. `[DONE]`.

> **Silence is kind of popular, even if there are 10 players**
>
> **1.** When nobody really wants to talk or act (in "who acts next"), present the status (of
> nobody wanting to act or speak) to everyone and poll the intent again. One last time for them
> to respond to the silence. Visually, show a small label above the "who acts next" chart, so
> that the viewer knows that nobody wanted to act, and the players are asked again.

---

## What landed

A round nobody wanted no longer ends a leg on its own. The first one buys the room **one**
more round: it is told, in a visible nameless line, that nobody spoke and nobody moved, and
the loop goes round again at the next `log.step`. A second empty round ends the leg exactly
as the first one always did. The chart over the announcement carries a small gold label
saying what happened.

### Files touched

| File | What changed |
|---|---|
| `src/sim/intent.js` | `roundOutcome({took, askedAgain})` → `'act'` / `'ask-again'` / `'over'`, plus the three constants. Pure, like everything else in that file. |
| `src/sim/engine.js` | `SILENCE_NOTE`; `askedAgain` read back off the log at the top of each leg; the `if (!floor.length) break` replaced by the three-way outcome; `detail.askAgain` on the round that triggers the re-poll. |
| `src/sim/session.js` | `floorCost`'s ceiling is `(budget + 1) * present + budget`, up one round. The floor is untouched. |
| `src/world/chart.js` | `SILENCE_KICKER`; `kicker` on the floor chart's data, read off `round.detail.askAgain`; `.stage-chart-kicker` as the panel's first child. |
| `assets/styles.css` | `.stage-chart-kicker` — gold, `.62rem`, clamped to two lines, above the head. |
| `src/sim/fakeModel.js` | `setFakeSilence(predicate)`, null by default. |
| `tests/{index,sim,ui,game,estimate}.html` | 39 new checks. |

### The three decisions the plan left open

**1. `askedAgain` does not reset when somebody speaks.** The plan called the resetting version
"the natural reading". It is not the reading the sentence supports: "one last time for them to
respond to the silence" is false of a counter that can fire again later — it would be one last
time *this* time. Two further reasons decided it:

- The anti-babbling rule is what this point bends, and a rule that can fire repeatedly bends it
  further than asked.
- It turns the cost from a multiplier into a number. With a reset, a leg can legitimately go
  quiet → be answered → go quiet → be answered, once per action, so the strict ceiling on
  metaprompt rounds doubles from `budget` to `2 × budget`. And that is not a pathological
  case: a round is empty because the conversation ran out, and the *next* round producing a
  line is exactly what the feature is for. So the honest ceiling really would have doubled —
  a six-player day 1 would have been quoted at 278..1150 or so, which makes the number useless
  to the person deciding whether to spend it. Without the reset the ceiling moves by exactly
  one round per leg.

**2. The announcement goes into every room of the leg that has somebody in it**, not into
`rooms[0]` the way `closeFloor` writes its closing line. The two lines have different jobs:
`closeFloor`'s is a beat for 2.49's cards to hang on, and this one is the *material the second
answer can differ about*. A second poll of the same players with the same personal logs is the
same question; a frog who had wandered to the quiet corner and was never told would answer it
identically. Outside the arrival a leg has at most two rooms and the second one is usually
empty, so in practice this is one line — measured: an all-silent six-player day 1 writes
exactly ten, one per leg.

**3. The re-poll is a new round number**, not the same one shown twice. It falls out of the
shape rather than being decided: `continue` takes the `while` loop round again, which bumps
`log.step` at the top exactly as every other round does. So the seed differs (ties shuffle
independently), the chart's key differs, and its subtitle reads "round N+1", which is true.

### How the label knows

`detail.askAgain: true` on the `the-floor` entry of the round that was answered by asking
again, and on no other. It has to be a marker rather than a property of the bars: **both**
empty rounds of a pair have every row quiet and nobody marked, so they are indistinguishable
from their own data, and the label is true of only the first. It is written before the round is
appended, from the same `outcome` the loop branches on, so the two cannot disagree.

The chart is continuous, so the empty round's panel is on screen for exactly the beats that
round produced — which is the announcement, and nothing else. The label is up for one beat by
construction and needs no freshness key of its own.

## Numbers, all measured

Dry run, 10 actions per phase, day 1 (which is deterministic; day 2 is not — see "Left out").

| | before | after |
|---|---|---|
| day 1, 6 players, editor — actual calls | 426 | **426** |
| day 1, 6 players, editor — estimate | 278..666 | **278..716** |
| day 1, 6 players, no editor — actual | 415 | **415** |
| day 1, 6 players, no editor — estimate | 267..655 | **267..705** |
| day 1, 10 players, editor — actual | 531 | **531** |
| day 1, 10 players, editor — estimate | 287..995 | **287..1078** |
| day 1, 10 players, no editor — estimate | 276..984 | **276..1067** |
| day 2, 6 players, no editor — estimate | 200..478 | **200..514** |

**A dry run costs nothing extra, and that is not luck**: `INTENT_URGENCIES` has one zero in
eight, so a scripted round never comes back empty and the new path is never entered. Every
day-1 count above is byte-identical.

**The real cost is one extra round of metaprompts per leg that falls silent — which is exactly
what the ceiling moved by.** Driven with `setFakeSilence(() => true)`, a six-player day 1 runs
ten legs and asks 5 + 1 + 6×7 + 2 = **50** extra calls; the ceiling moved 666 → 716, which is
the same 50. At ten players it is **+83**. The floor did not move at all: `min` assumes every
round fills the budget, which is the path on which a leg never falls silent.

**And one more nameless visible line per silent leg** enters every player's log and therefore
every later prompt — up to ten a day at six players, on top of the ten `closeFloor` already
pays. It names nobody, gives no count, and is asserted to.

## The testing problem, and what it cost

The path is unreachable in a dry run, so:

- **The rule is a pure function** (`roundOutcome`) checked from a list of numbers in
  `tests/index.html`, including each half of the "does not reset" decision.
- **`setFakeSilence(predicate)`** in `fakeModel.js` is the instrument, in `setFakePace`'s
  shape: **null by default, and null means the branch is never reached**, so nothing else in
  the suite changed pace or count. A predicate over the `player_intent` counter rather than a
  count, because the two things worth driving are "silent from here on" and "silent for one
  round and then not", and one number cannot say both.
- `tests/sim.html` drives both end to end: an all-silent day (every leg is two rounds, one
  announcement, the quiet closing line, the line visible and in every waiting player's personal
  log) and a silent→answered→silent day (asked again once, not twice). It also asserts the
  control: with the knob off a scripted day writes no silence line and marks no round.
- `tests/estimate.html` drives a real silent day and a real broken-silence day through
  `estimateCalls` and asserts both stay under the ceiling, and pins the gap at a budget of one
  to exactly one round per leg.
- `tests/ui.html` measures the label in a real layout: above the icon and the title, gold
  rather than `--danger`, smaller than the note, clamped to two lines, settled when the panel
  is settled, and a nine-row chart wearing one still inside the frame.

**Suite: 2157 → 2196 checks, all six pages green.** index 941→955, sim 243→253, ui 621→628,
game 124→129, estimate 38→41, storage 190 unchanged.

## The screenshot

At 1536×760, six players, a fully quiet round. The label reads "Nobody wanted the floor —
asking once more" over two lines in gold, directly above the speech-balloon icon and
"WHO ACTS NEXT · ROUND 4". The whole panel — label, head, six quiet rows and the note — starts
about 180px below the top of the frame, so there is plenty of room at this cast size; the
nine-row worst case is asserted rather than eyeballed. The bubble band is untouched because
nobody is speaking on the beat the label appears on, which is true by construction: the only
beat the empty round's chart is up for is the announcement, and the announcement is a `system`
line with no bubble.

## Where the plan was wrong

- **"`tests/ui.html` asserts the whole panel fits its frame at nine players and eight
  candidates — the label eats into that margin."** It does not. That check is on the
  **ballot**, which is a different chart with a different anchor and no `askAgain` to read, so
  it can never grow a label. What needed a new check was the *floor* chart at nine rows, which
  had never been measured against the frame at all. Added.
- **"Whether the counter resets is a judgement call — the natural reading is that it does."**
  Reversed, and the reason is arithmetic rather than taste: the resetting version doubles the
  strict ceiling on metaprompt rounds, because a silence followed by somebody speaking is the
  designed happy path rather than a pathological one. See the decision above.
- **"One line per room of the leg… weigh it against the cost."** Taken, and the cost turned
  out to be nought in practice: the second room of a two-room leg starts empty (`roomsForPhase`
  puts everyone in `rooms[0]`), so an all-silent day writes exactly one line per leg. The rule
  still matters for the day somebody has wandered off.
- **"`closeFloor`'s `quiet` reads `rounds.at(-1)` — verify it."** Verified, unchanged, and
  right: the last round is now the *second* empty one, which still means the leg ended in
  silence. Asserted directly.
- **"Decide whether the re-poll is a new round number or the same one shown twice."** Not a
  decision in the end — `continue` re-enters the `while`, which bumps `log.step` at the top like
  any other round. Nothing had to be written.
- **The plan's `estimateCalls` note ("think about which end of the bracket this falls on")**
  was right to ask but the answer is sharper than it guessed: `min` does not move *at all*, and
  the ceiling moves by exactly `present` per leg, because the loop's round count is bounded by
  `budget + 1` rather than `2 × budget` once the counter does not reset.
- **A mid-leg resume was going to be a limitation.** It is not: `askedAgain` is read back off
  the log (the announcement it wrote, in this leg's own rooms) rather than started at false, the
  same rule `urgencyTotals` keeps. No room belongs to two legs, so the test is exact.
- **Day 2's call counts are not reproducible**, which nothing in the file said. `ceremonies.js`
  falls back to `Math.random()` when a model's answer names nobody legal, so who the Round Table
  removes varies run to run and every later count with it — a ten-player day 2 measured 418 and
  412 on two consecutive runs of the *same* tree. Day 1 is deterministic. Any day-2 number in
  `CLAUDE.md` is an example, not a fact.

## Left out

- **A day already on disk has no second poll.** This is generation-time behaviour: a day whose
  legs ended on their first silence ended there, and nothing in the log could stand in for a
  round that was never asked. Regenerating the day is the only fix, exactly as after 3.1, 3.7,
  5.9 and 7.1. The *label* needs no regeneration beyond that, because it hangs on a marker the
  same run writes.
- **An editor can cut the announcement**, which leaves the viewer watching two identical empty
  charts with nothing between them and no label on either — the first round's marker survives,
  but the beat its chart was up for is gone. With no editor, which is the default, `uncutCut`
  keeps it. Same standing limitation as every ceremony line.
- **Nothing measures whether being told actually changes an answer.** The whole mechanism rests
  on the silence becoming a fact in every personal log, and that it reaches them is asserted —
  but whether a model that said "nothing to say" says something else when asked again is prose,
  and only a live run can say. It is the same standing gap as 2.24 and 5.4.
- **A leg is asked again once, ever, and not once per silence.** A phase that falls quiet at
  round two, is answered, and falls quiet again at round seven ends at round seven with no
  second chance. That is the reading of "one last time" taken above; the alternative is a
  one-line change in `engine.js` (clear `askedAgain` when `outcome === ROUND_ACT`) and a
  doubled ceiling in `floorCost`.
- **The announcement is the same sentence every time.** `SILENCE_NOTE` is a constant, like
  `TOAD_RULES` and `endingText()` — a model call here would be a third thing to pay for on a
  beat that exists to save the phase, and there is nothing for it to be about. A room that goes
  quiet three times in a day hears the same words three times.
- **The label is one line for every cast size and every room.** It says nothing about how many
  people were asked or how long the phase has been running, because the bars already do.
- **The label cannot be turned off**, like the title card, the boat card, the roster and the
  thought cards before it.
- **A round that hands the floor to somebody who then walks out still counts as "somebody
  acted"** — `roundOutcome` reads `floor.length`, not the actions that actually completed. That
  is pre-existing (the engine `continue`s past a player who left the room) and it means such a
  round resets nothing but also ends nothing; the leg goes round again on the budget it has not
  spent. Unchanged by this iteration.
- **`SILENCE_KICKER`'s em dash breaks the label over two lines at the panel's 244px.** That is
  fine and was looked at, but it is 244px of measured ceiling (5.7) and a longer sentence would
  take a third line, which the clamp would then cut. Anything added to that label has to be
  funded out of the rows.
