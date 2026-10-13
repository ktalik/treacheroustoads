# Cost

> Moved verbatim from `CLAUDE.md`, now `AGENTS.md` (source line ranges: 3438-3639). Section numbers such as "2.33" or "section 9" cite `PROJECT.md`; "above"/"below" may point into another file in this folder — see the index in `AGENTS.md`.

**Current figures (as of section 19), day 1 at 10 actions a phase:** **600** calls
(357..1034) at six players without an editor and **611** (368..1045) with one; **740**
(360..1556) at ten without and **751** (371..1567) with. Everything below is how those numbers
got there, oldest intermediate figures included — a measured count is only ever true for the
tree it was measured on, so quote these, not the history.

**Cost.** Metaprompting everybody every round is expensive: 6 players at 10 actions/phase
measured **611 calls for day 1** (507 before section 13; 506 before section 10 point 1; 426 before the competition was tripled; 399 before the Interviews; 400 before 5.9; 391 before 5.1's title card; 390 before 2.40's ending
screen; 384 before 2.50's round
of feelings at the choosing; 355
before 2.38's first-night reactions and 2.49's two reflections a phase; 313 before the result
phase was added in 2.31; ~96 under the old step loop), and `estimateCalls` brackets it at
**368..1045** (316..856 before section 13; 278..666 before section 8 point 1 and section 9; 257..633 before the
Interviews; 256..650 before 5.9; 247..641 before 5.1).

**Section 13 is the largest increase in the file, and the competition is now over a third of
day 1.** Three points, and they were built and measured 3, 2, 1 — point 3 (her line about the
clock) moved nothing at all, being words; point 2 added the judging call; point 1 took the
scale to five. Day 1 at 10 actions a phase, no editor:

| | before | after 13.2 | after 13.1 |
|---|---|---|---|
| 6 players — day 1 | 496 | 510 | **600** |
| 6 players — bracket | 305..845 | 309..874 | **357..1034** |
| 6 players — the competition's own share | 124 | 138 | **228** of 600 |
| 10 players — day 1 | 621 | 632 | **740** |
| 10 players — bracket | 316..1287 | 318..1316 | **360..1556** |
| 10 players — the competition's own share | 154 | 165 | **273** of 740 |

With an editor, +11 on every total and +11 on both ends of every bracket.

- **Point 2 costs `rounds - 1` and nothing else**: 14 judgements over 15 rounds at six
  players and 3× (11 over 12 at ten), 24 over 25 and 19 over 20 at 5×. Every other phase of
  day 1 moved by **nothing**, and unlike 8.1's version of that sentence it is structural
  rather than lucky — `fakeModel` counts per schema, so a `competition_check` does not touch
  the `player_intent` cycle that decides how many rounds every other phase takes.
- **Point 1 alone would have been 576 and 721.** That is derived rather than measured, and it
  is exact for the reason above: the judging call shifts nothing, so 5× without point 2 is
  the 5× figure less its judgements. So the early exit costs about 4% of the phase to buy the
  right to end it, and every round it saves is `present + 1` calls.
- **The floor moved by less than the ceiling, and deliberately.** `min` assumes every round
  fills the budget, which is the path on which she is asked fewest times; and **neither end
  moves for the early exit itself**, because `min` is a lower bound on the walk rather than a
  prediction. A bracket whose bottom assumed an exit that may not happen would under-quote,
  which is the one direction an estimate must never be wrong in. A competition that really
  does finish early comes in under the floor, exactly as a phase that falls silent already
  does.
- **It is a third of the day to watch as well as to pay for.** The competition's visible
  beats went 46 → 73 at six players and 41 → 64 at ten, against 250 and 273 for the whole of
  day 1. Its floor rounds went 15 → 25 and 12 → 20.

**Section 8 point 1 and section 9 landed in the same session and were measured on different
trees, so neither iteration's own record holds the merged figure** — it was re-measured on the
merged tree (before section 13). Day 1 at 10 actions a phase:
**506 / 316..856** at six players with an editor, 495 / 305..845 without, **631 / 327..1298**
at ten with one, 620 / 316..1287 without. Any figure quoted in either iteration's own record
is that iteration alone.

**Section 13 then moved all four again**, and the current figures are 611 / 600 at six
players with and without an editor and 751 / 740 at ten, bracketing at 368..1045, 357..1034,
371..1567 and 360..1556. See the table above for how the three points divide that up.
**Section 14 moved nothing at all**, and that is structural rather than lucky: its one new
field rides `INTERVIEW_ANSWER_SCHEMA`, so no call was added and `fakeModel`'s counters — which
are per schema name — are unshifted. `interviewCost` is still 3..5, the Interviews still
bracket at **20..32** at six players and **32..52** at ten, and a real dry-run day still spends
27 and 43 of those. Point 2 is a lookup and costs nothing by construction, which
`tests/estimate.html` holds by asserting the bracket is still derived from `interviewCost`.

**Section 18 moved nothing at all either, and this time it was measured on both trees rather
than argued.** Day 1 at 10 actions a phase came out at **611 / 600 calls at six players and
751 / 740 at ten** with and without an editor, bracketing 368..1045, 357..1034, 371..1567 and
360..1556 — byte-identical to the figures above. Point 2's halfway announcement is authored
(`halfwayNote`), point 1 is seven words on an existing prompt line, point 3 is a panel moving
and point 4 is a lookup reading the log differently. What point 2 *does* add is **one more
visible line in the competition**, which enters every player's log and so every later prompt
of the day — `SILENCE_NOTE`'s price, one more time, and here it is the mechanism rather than
an overhead.

**Section 10 point 1 moved every one of those by exactly one, and the bracket by nothing** —
507 / 496 at six, 632 / 621 at ten, all four brackets unchanged. `interviewCost` is still
3..5 (the reply is paid for out of the three-speech cap), so the estimate could not move;
the measured +1 is `fakeModel`'s cycle landing differently, with three of six visits now
ending on the other stop clause. **A measured count is only ever true for one tree**, and
this is the cheapest possible illustration of it.

**Scaling the competition is the largest single increase anyone has made, and the only thing
on this list that scales with the budget** (section 8 point 1, then 13.1). At 10 actions a
phase, no editor, day 1 went **415 -> 495** at six players and **520 -> 620** at ten when it
was tripled. The competition's own share went **44 -> 124** at six and **54 -> 154** at ten:
five floor rounds became fifteen, four became twelve, and the visible beats in it went
19 -> 46 and 18 -> 41. Section 13 point 1 then took it to five, for the table above.
Day 2 is the same phase and the same increase again.

**Section 9's second poll is the first cost in the file a dry run cannot show**, and the
reason is written down two sections below: `INTENT_URGENCIES` has one zero in eight, so a
scripted round never comes back empty and the new path is never entered. It changed no
measured count at all. What it moved is the **ceiling**, by exactly one round of metaprompts
per leg: +50 at six players and +83 at ten. The floor did not move, because `min` assumes
every round fills the budget, which is the path on which a leg never falls silent.

**That ceiling move is also the real cost.** Driven quiet with `setFakeSilence(() => true)`,
a six-player day 1 runs ten legs and spends 5 + 1 + 6x7 + 2 = **50** extra calls, which is
the same 50. And one more nameless visible line per silent leg enters every player's log and
so every later prompt, up to ten a day at six players, on top of the ten `closeFloor` already
pays.

**Every other phase of day 1 moved by nothing, and that is measured rather than guaranteed.**
`fakeModel`'s `player_intent` counter is one cycle for the whole day, so sixty extra intent
calls *do* shift it; the later phases came out identical at six players and at ten, which is
luck rather than structure.

**Section 12 point 4 is the same kind of cost, on one phase of one day, and day 1 does not
move at all**: 507 / 496 calls at six players with and without an editor and 632 / 621 at ten,
with all four brackets byte-identical (316..856, 305..845, 327..1298, 316..1287). That is
structural rather than lucky — day 1's table is `toad-selection` and has no `round-table`
phase for `mayPleadIn` to answer about. A **silent day 2** spends one more round of
metaprompts at the table and nothing else: the table runs 3 rounds instead of 2, which is
**18 intent calls instead of 12** at six players and **30 instead of 20** at ten, and the
ceiling moved by exactly the same 6 and 10 (249..732 → 249..738 and 251..1124 → 251..1134 on a
roles-pinned silent fixture). The floor did not move, and the plea itself is free.
**Day 2's *totals* are not comparable run to run** (see below), which is why the quotable
figures here are that fixture and the table's own intent count.

**Day 2's counts are not reproducible and never were.** `ceremonies.js` falls back to
`Math.random()` when a model's answer names nobody legal, so who the Round Table removes
varies run to run and every later count with it — a ten-player day 2 measured 418 and 412 on
two consecutive runs of the same tree. Day 1 is deterministic. Treat any day-2 figure here as
an example rather than a fact.

**The Interviews are the most expensive single point in the file, and the first phase whose
own cost is a range** (section 7 point 1). Per living player: `2 × answers - 1` — the two
questions are authored and so free, the player answers two or three times, and Molly gets one
chance to respond before each answer after the first — so a visit is **3 calls at best and 5
at worst**, and the phase is `2 + 3n .. 2 + 5n` (the 2 is its title line and her invitation).
Measured on day 1 with no editor: **389 → 415 at six players** (247..623 → 267..655) and
**478 → 520 at ten** (244..932 → 276..984); with an editor, +27 and +43. Every other phase of
day 1 moved by **nothing**, which is not luck — the phase adds no `player_intent` calls, and
`fakeModel`'s counters are per schema, so the urgency cycle that decides how many rounds every
other phase takes is unshifted. `interviewCost()` derives both ends from the script in
`ceremonies.js`, so `estimateCalls` cannot drift from the loop it is counting.

**And it is a tenth of the calls for a third of the beats.** At six players it is 42 of day
1's 188 beats and 373s of its 16.1 minutes; at ten, 68 of 219 beats and 616s of 20.6 minutes —
**half the day**, against 110s for the next longest phase. Everything in that shape is the
point's own (two questions, three speeches, every player), so it is Konrad's to change; the
levers are dropping Molly's comment, dropping the second question, or the speed slider.

**5.9 barely moved the count, and the plan expected it to halve — the arithmetic is worth
knowing.** Playing the boats one at a time asks five people per round instead of ten, so the
saving looks obvious; but the budget is split too, so each leg needs as many *rounds* to
spend its half as the phase used to need to spend the whole. `rounds × people` comes out
invariant, and what is left is rounding and the two extra reflections each additional leg
costs. Measured, at 10 actions a phase: the arrival went **44 → 43** calls at six players and
**54 → 51** at ten, and day 1 as a whole 400 → 399 and 491 → 488. The *ceiling* is where it
shows, because the worst case really is halved: a ten-player day 1 brackets at 254..**942**
against 252..990, and a six-player one at 257..**633** against 256..650. Splitting a phase
into legs is an editorial change, not an economy.

**Day 2 is now much cheaper than day 1**, and that is
3.7: merging breakfast into
the greeting takes a whole floor loop off every day after the first, measured at **359 →
316** with an editor and **349 → 307** without, with the bracket going 225..543 → **201..479**
(and to 209..487 with 5.1's eight title lines).
Day 1 has never had a breakfast and did not move a single call. **A new phase does not have
to cost a floor loop**, and 2.40's does not: the ending
screen seats nobody, so its whole cost is the one editor cut — a season with no editor (the
default) pays nothing for it, and measures 390 on day 1 against an estimate of **246..640**
(381 and 237..631 before 5.1) — the ending is also the one phase 5.1 charges nothing, because
it writes no header. The jump when
a phase *does* run a loop is larger than the calls its own points add, and the reason is
worth knowing: `fakeModel`'s urgency cycle is
consumed by every intent call, so inserting calls anywhere **shifts the cycle** and changes
how many rounds each phase takes. A measured count is only ever true for one tree.
`estimateCalls` returns a **range** - `min` assumes every round fills the
budget, `calls` assumes one action per round - and the generate dialog shows both before
anything is spent. A phase that runs a loop costs a whole one, which is where nearly all of
the 42 the result phase added went; 2.49's cost is exactly two calls per phase that runs one,
+18 at both ends of
the bracket. **5.1's is one call per phase that opens with a *header***, which is a different
denominator again and the cheapest kind: +9 on day 1 and +8 on every day after, at both ends,
whether or not the phase runs a loop. 2.38 and 2.50 are the only per-*day* costs, and both
fall on day 1 alone: one
first-night reaction per Toad, and one "how do you feel?" per living player at the choosing.
**Section 5's points 2, 4, 6 and 8 moved the count by nothing at all** — they are words, not
calls: authored text, a longer host task and a longer role brief. `tests/estimate.html`
asserts the choosing's own phase still costs exactly `3 + players`, because "this could have
been a model call" is the obvious way to have written 5.4 and the assertion is what says it
was not.

**Section 17 is the same shape of cost as section 15, one tenth the size, and the brackets were
*measured* unmoved rather than assumed.** It is words, so no call was added: day 1 at 10 actions a
phase with no editor is **600 calls at six players and 740 at ten**, and all four brackets come out
byte-identical to the figures above (357..1034, 368..1045, 360..1556, 371..1567). What moved is
what a prompt **carries**: `REMOVAL_NOTE` went 340 → 726 characters (**+97 tokens** on every
`intent`, `turn`, `vote` and `reflection` call) and the envelope's own visible line 65 → 165
(**+25 tokens** on every day-2 prompt whose personal log covers breakfast). Measured over whole
generated days: at ten players, **636 of day 1's 740 calls carry the brief** and **603 of day 2's
640 carry it with 593 carrying the night's line**, so **+245k characters (~61k tokens) on day 1 and
+292k (~73k) on day 2** — about +3.8% and +6.9% of those days' prompt weight (6.447 MB and
4.523 MB). Section 15's notebook was ~+580k tokens on one day; this is roughly a tenth of it.

**Section 15 moved the count by nothing and the *bill* by a great deal**, which is the one
shape of cost this section cannot show: a bigger notebook that now crosses a night is more
**input tokens** on 580 of a day's 621 calls, up to ~1000 each. `estimateCalls` counts calls
and is right to; see "The notebook is a budget, and it survives the night" for the arithmetic
and the measured prompt weight. Anything that grows what a prompt *carries* rather than how
many prompts there are belongs there rather than here.

**The season's last ending costs nothing, editor or not** (section 21, iteration 72). The
finale is four authored lines: no header (so no title line), no floor loop (skipped explicitly —
its room holds the cast, and its first run spent two metaprompts after "The end."), no host
turn, and the editor is not asked (its four beats go on camera whole). So the ending phase is
0 calls on a decisive night where the stair is 0 without an editor and 1 with one.
`estimateCalls` knows only when its walk *starts* at the ending (`finaleAhead`): that is the
Regenerate dialog on the ending's line — the one action section 21 point 2 needs — and it
quotes "Between 0 and 0". A whole-day walk still charges the ending's cut, which over-quotes by
at most one call on the day that ends a season, the safe direction. `tests/estimate.html`
asserts 0 quoted, 0 made and 0 stand-in answers from the ending, with and without an editor,
and the stair's one cut when the Shield blocks the night.

**A day the Round Table may end is a wider range, not a guess** (section 21 point 3, iteration
73). Once the vote gives the Toads the castle the evening and the Toads Meeting are not played
and the ending is the finale, so:

- **walked across a vote that may end the day** — the walk assumes a Frog leaves, and when that
  Frog's departure would leave the Toads outnumbering the Frogs (`mayEndAtTable`) the two
  `endsAtTheTable` phases are charged to the **ceiling only**, and the ending's editor cut too.
  The floor is what the day costs if it ends at the table; the ceiling is what it costs if a Toad
  goes instead and the night is played. Measured from the vote at five players and four actions:
  quoted 17..78, a table win made 21 and a Toad sent out made 49 (18..82, 22 and 53 with an
  editor) — both inside, and nothing after the vote;
- **walked from after a vote that won it** (`endedAtTable`) — both phases are skipped outright
  and the ending costs nothing, so the Regenerate dialog quotes 0..0, editor or not.

`estimateCalls` takes **`at`**, the checkpoint a rewind restores, and reads the cast and the
sealed name off it rather than off the season as the day left it — after an envelope-finale day
the season has lost the night's name too and would call the table the winner, quoting 0 for an
evening and a meeting that will be played (`tests/estimate.html` holds 0..0 from the season
against 24..46 from the checkpoint). The Regenerate dialog passes it; the generate and resume
dialogs do not need it (a stopped run's season *is* its checkpoint's).
