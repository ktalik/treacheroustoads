# The competition

> Moved verbatim from `CLAUDE.md`, now `AGENTS.md` (source line ranges: 3825-4057). Section numbers such as "2.33" or "section 9" cite `PROJECT.md`; "above"/"below" may point into another file in this folder — see the index in `AGENTS.md`.

### Competition items

The three item actions (`pick_up`, `put_down`, `use`) are offered **only in the competition
phase, and only while there is something in the room to act on** — `actionSchema({items})`
builds a different enum, so nothing can pocket the Round Table. An unusable action is a
wasted beat, never an error.

Molly's morning plan is structured (`competition_plan`): a title, the plan, **the finish
line** (`done_when`, section 13 point 2), the hint she teases at the greeting, two to five
props, and `hide_shield`.

### The competition ends when Molly says it is over (section 13 point 2)

**There are no victory conditions, and that is the whole of the problem this point sets.**
The point asks the phase to end "when players met the victory conditions"; nothing in this
codebase knows whether the rope went round the post — see "a competition is not yet a task
with a state machine" under **Still to build**, which is still true — and 2.31 does not
change that, it only asks Molly to *read* the talk afterwards. So the phase cannot end on a
check. It ends on a **judgement**, made during the phase by the one person entitled to make
it, which is 2.31 asked earlier and more often.

Two halves, and the first is free:

- **The morning plan gains a finish line.** `done_when` is one more field on
  `COMPETITION_SCHEMA`, asked in the call she already makes, so it costs nothing. Without it
  "have they finished?" is a question about a task whose end was never written down and she
  would answer it differently every round. `hostTaskFor` says it to the field, because a room
  judged against a criterion must have been told it.
- **One `competition_check` a round**, into `mollys-mind`: `{finished, because}`, the
  smallest schema in `agents.js` and deliberately **not** `competition_result` — that one
  asks for a prize, a headline and standouts, which are decisions she makes once, after the
  phase, and asking for them mid-field would either be thrown away or pre-empt 2.31's verdict
  from round three.

Seven things hold it up:

- **Asked at the *top* of the round, before the metaprompts.** The log she is shown holds
  every action of every round before this one, which is complete; and a `finished` answer
  then saves the whole round rather than arriving one round late. It is also what keeps her
  out of the loop's way — she is asked about the field, never about the conversation she is
  standing in.
- **Shown `witnessedByMolly(log, 'competition')`, never `log.entries`.** That is the entire
  Pond Shield defence and it needs no list of secrets: the invisible rooms have no audience
  and a frog finding the Shield was appended with an audience of one, so she cannot stop the
  phase over something she was never shown. The prompt says it in words as well, because a
  prompt is a request. `tests/sim.html` asserts the field section of the real prompt carries
  no Shield and no round of the floor.
- **`mayJudgeTask({judgePhase, actionsDone, askedAt})` in `intent.js` is the rule**, pure and
  checked as arithmetic in `mollyMayBreakSilence`'s shape (and behind it `interviewOver` /
  `mollyMayComment`). Three clauses: the phase, which is passed in as a fact because that
  file has no schedule in it (`mayJudgeIn` in `engine.js` is the one place it is named, for
  `mayPleadIn`'s reason); **an action on the record**, because a phase cannot be won in its
  first round and counting *actions* rather than rounds is the stronger reading — a round
  that came back silent has also done nothing; and **`askedAt`**, so she is never asked twice
  about a field that has not moved.
- **That third clause is what makes the cost a number.** An ask is exactly one distinct
  positive value of `actionsDone` seen at a round's top, those live in `1..budget`, and
  `budget` itself is never seen there because the `while` has already ended — so the bound is
  **`budget - 1`** and the floor is `ceil(budget / mostPerRound) - 1`. That is `judgeCost` in
  `session.js`, exported for `interviewCost`'s reason so the estimate's own identity check
  does not restate the arithmetic it is testing. Section 9's two silent rounds are free.
- **It leaves by the same door a spent budget leaves by** — `break`, then the leg's
  `closeFloor`, then the phase's epilogue. `returnEquipment` is unguarded and idempotent
  (2.30) and a phase that broke out past it would put a rope in the afternoon, the Round
  Table and the Toads Meeting, which is a bug this codebase has already had once.
  `tests/game.html` plays a whole day with the exit driven and asserts both the phase
  sequence, id by id, and the empty hands.
- **A failed judgement is skipped, not fatal**, exactly as a failed reflection or title line
  is: the phase runs to its budget, which is what it did before the point existed. An
  `AbortError` is rethrown. It is also marked asked *before* the call, so a deterministic
  failure is not retried against an identical field once a round for the rest of the phase.
- **`judgedAt` is deliberately *not* read back off the log**, unlike `askedAgain` and
  `pleaded`. Those gate a once-ever **visible** event, where being wrong says the same line
  to the room twice; this gates a private call that is *meant* to fire every round, and being
  wrong costs one extra call and one duplicate line in a room no player can read. A field on
  the log to carry it would be machinery bought for that.

**And she tells the field how long it has** (section 13 point 3). `actionBudgetNote(actions)`
in `engine.js` is the sentence, folded into her competition task the way the night's envelope
(3.1) and the result (2.31) already are — a fact she is performing, never a question. Three
things it has to carry, each a way of being wrong that reads fine: that there is a clock at
all; that the budget is the **room's total** and not an allowance each (`legBudgets` gives
the competition's one leg the whole of it, and "five each" to ten players promises five times
what there is); and that it is a **maximum**, because since point 2 she may call it sooner.
The number comes from `phaseActions` and nowhere else, so her line cannot promise a budget
the loop does not spend; `tests/sim.html` holds the number in the real prompt against that
function and asserts no other host prompt in the day carries one. It costs no calls, and
`tests/estimate.html` asserts that on the real engine rather than assuming it — the same
assertion 5.4's rules and 8.3's welcome get, and for the same reason.

### And half way through, she says so (section 18 point 2)

One authored line into the competition's own room, once, on the round that opens with half
the action budget spent: `halfwayNote(spent, total)` in `engine.js`, beside `SILENCE_NOTE`
and `SILENCE_PLEA`, which are its precedent in every respect — Molly's own words, authored,
appended by a branch of the floor loop, and out of this file rather than `ceremonies.js`
because it is not a ceremony. `mayCallHalfway` in `intent.js` is the pure rule, in
`mayJudgeTask`'s and `mollyMayBreakSilence`'s shape.

- **Authored rather than generated, and not only for the money.** There is no host turn at
  the halfway mark, so unlike 13.3's sentence — a fact folded into a turn she was taking
  anyway — a generated line here would be a **new call per competition**, on top of the one
  a round 13.2 has just bought. And it is a sentence with a number in it and nothing to
  decide. `tests/estimate.html` asserts the competition's spend is unmoved at a budget where
  the line really fires; 13.3's own no-cost block runs at a budget of **nought** and so could
  never have seen this one.
- **Half of the action budget, not of a clock and not of the rounds.** That is the point's own
  parenthesis, and `ceil(budget / 2)` because an odd budget has no halfway action and the
  later round is the one with half of it really behind them. The numbers are handed in from
  `phaseActions`, so her two announcements about the same field cannot come to disagree.
- **It is asked at the same seam as the early exit and the two are independent** (13.2).
  Neither can suppress the other, and the loop asks her to **judge first**: a field she has
  just declared finished leaves the loop and never hears about its clock, which is correct and
  means a competition that ends early may never reach the mark. `tests/game.html` drives the
  exit at the first opportunity and asserts no halfway line at all.
- **Before the round's metaprompts**, which is what gives the line its point: it is in
  everybody's personal log by the time they are asked whether they want to act, and "this
  should prompt the players to work better than up to now" is the whole of what the point
  wants from it.
- **The guard is read back off the log** (`detail.halfway`), like `detail.askAgain` and
  `detail.plea` and unlike `judgedAt` — a once-ever *visible* line, so being wrong about it
  says the same thing to the room twice, and a mid-phase resume must remember.
- **The price is `SILENCE_NOTE`'s, one more time**: one visible line enters every player's log
  and therefore every later prompt of the day. It is also the mechanism, so that is a cost
  worth paying rather than one to reduce.

**The field names itself one prop at a time** (4.6). `layOutEquipment` writes one visible
line — "Waiting on the field: …" — with every prop's id in `objectIds` and every prop's
record in `detail.placed`, and the stage focuses all of them, so `renderScene` used to draw
a label per prop and hold the lot up for the beat. At five props at the owner's viewport
they overlap into one unreadable string, which only ever showed in a screenshot.
`src/world/field.js` is the fifth entry on the ceremony registry: `LABEL_MS` (3000) is
`durationMs` and `end(scene)` is the **item count**, so `t` runs `0..n` at one unit per
label, `startAnim`'s `durationMs / karaokeSpeed()` puts Konrad's three seconds on the
playback slider, and `beatDuration` stretches the beat to hold exactly the labels it has.
Four things to keep:

- **`paint` shows and hides nodes that are already drawn.** `renderScene` stamps
  `data-item` on each label for that — the same reason it stamps `data-occupant` on a frog
  — and `paintField` sets `display` on all but one. Never a re-render, which would restart
  the karaoke, the emotion pop and the chart. There is no frame with all of them up:
  `renderStage` paints the ceremony into the detached `svg` before wrapping it in
  `.stage-frame`.
- **It needs no regeneration.** `detail.placed` has been written since milestone 1 and
  nothing new goes on the log, so every competition already on disk animates on the next
  reload — the opposite standing position from section 3 bug 4.
- **`maxEnd` is the reason the contract widened** (see the registry section above).
- **The Shield stays out of it.** `conceals` is stripped from `detail.placed` deliberately,
  and `fieldFor` copies only `id` and `name`, so a prop that hides the Shield is labelled
  exactly like one that does not. Asserted.

**And a yellow ring pulses round the prop as its label arrives** (4.6a) — a name appearing
quietly at the bottom of a wide field is easy to miss, which is what the point says. Four
things, and the first decides the other three:

- **The pulse is a pure function of the label's own progress.** `ringPose(p)` sits beside
  `fieldFrame` and takes how far through *this* label's window the sequence has got;
  `paintField` turns its `{scale, opacity}` into an `r` and an `opacity` on one circle.
  There is no CSS keyframe and there must never be one: it would run on a clock of its own,
  ignore the karaoke speed slider and start again every time the stage is rebuilt, which is
  the trap that has caught six animations here. It is 2.50's shape rather than 2.36's —
  the frame answers "is this arriving?" on its own, so it needs no freshness key and there
  is nothing to keep in sync. `tests/ui.html` samples the radius off the real ticker and
  counts the peaks.
- **The wave is `(1 - cos)/2` over `RING_PULSES` periods**, so it leaves and returns to the
  trough exactly twice — the point asks for two, and a sine would give one and a half. It
  lives in the first `RING_WINDOW` (0.66) of the label's three seconds and fades over the
  last `RING_FADE` of that, so it is gone with a third of the label still up rather than
  blinking off at full brightness.
- **Stroke, and yellow, and one radius.** A filled disc would hide the prop the ring exists
  to point at. `SPOTLIGHT_COLOR` is in `palette.js` **outside** the player palette, for
  2.36's reason: a seat colour is the one thing on this stage that says who somebody is, and
  a prop has no identity to state. `RING_R`/`RING_CY` (26 at `y = -11`) are one circle for
  all twelve kinds rather than a radius per glyph — `paintField` runs against a *detached*
  `svg`, where `getBBox` is zeroes, and a table per kind is a second catalogue beside
  `itemShapes` that can drift. The centre balances the banner's flag against the rope's
  curl and every item's shadow; `tests/ui.html` measures all twelve in a real layout and
  asserts the ring at its **smallest** still contains the largest (21.8 against 24.7).
- **It sorts with the prop, through `slotByDepth`.** The prop's own depth, so a frog in
  front of the field covers it like anything else — and, being below `.iso-labels`, always
  behind the name it is drawing attention to. The label's dark `paint-order: stroke` halo is
  what keeps it readable where the ring's lower arc runs behind it.

**The morning is starved of detail on purpose** (2.24). Breakfast is small talk; the hint
is one mysterious note struck at the end of it — a one-line riddle, two mysterious words,
or one fun word — and `hostTaskFor` hands Molly the tease together with an explicit
instruction that it is the *entire* subject. She used to be given a hint and would then
talk her way through the whole competition before anybody had finished eating. The
competition phase still gets the title, the plan and the equipment; the morning gets none
of them. And because a schema description is a request rather than a guarantee,
`shortTease()` clamps an over-long hint to its **first sentence** rather than chopping it
mid-phrase, so what survives still reads as something a host would say. Day 1's
introduction additionally opens the season — what is at stake, and why they should want to
play.

**She now says there is a competition today before she is mysterious about it** (5.6), and
that is additive to 2.24 rather than a softening of it. The task is "say two things and
nothing else": one plain sentence that there is a competition today — *no name for it, no
time, no hint of what it involves* — and then the teasing words, as they are, and then stop.
The plain sentence is the one fact about the day they are allowed to be sure of; everything
after it is still the tease and nothing else, still clamped, and the morning is still handed
neither the title, the plan nor the equipment. `tests/sim.html` asserts the order in the real
prompt and, separately, that every one of 2.24's constraints is still in it — the pair is the
check, because either alone can pass while the other rots.

Since 3.7 that morning is **one** meeting rather than two, and the task was merged rather
than concatenated: she comes to a table that is already eating, says good morning, asks how
they are, opens the envelope (folded in as a fact, above) and ends on the tease. The old
pair had her greet the room at breakfast and greet it again an hour later, which is the bug
Konrad reported.

She says *whether* the Shield
is hidden; the engine picks *which* prop from the day number, so a re-run comes out the
same and no model can be talked into telling anyone. Finding it appends an entry with an
**explicit `audience` of one** — the rules let the finder tell nobody, and audience is
otherwise taken from the room.

**Everything still held goes back on the field when the competition ends** (2.30).
`returnEquipment()` in the phase's **epilogue** — the region after `log.step += 1`, beside
the ceremonies, so the line drains and cuts into that phase's own shots — drops every held
prop back into the competition room in **one** entry carrying `detail.itemMoves`, a list of
the same shape a single handling beat writes as `detail.itemMove`. `itemsUpTo()` in
`day.js` reads both; the singular is still there because days on disk use it. Without this
a rope followed its holder for the rest of the day: `itemsIn` resolves a held item through
`log.occupancy[holderId]`, so the equipment turned up in the afternoon, the Round Table and
the Toads Meeting — in every prompt and on every stage. **Returned, not deleted**: the
props lie on the grounds while Molly gives the result, and fall out of later scenes on
their own because `roomId` stops matching. It is **idempotent** and takes no
`resumingMidPhase` guard — a mid-phase resume has not run the epilogue yet, so skipping it
would reinstate the bug; with nothing held it writes nothing. The Shield is untouched by
all of this and is never named: it is `conceals` on a prop, already turned into hidden
season state by `revealShield()` when the prop was picked up.


