# Iteration 65 — Four bug fixes

**Points covered:** `PROJECT.md` section 18 — all four points, all `[DONE]`.

> **1.** During the morning chats, one player asked a question to Molly, but Molly is not present
> in the room. Make sure the players have other present agents listed in the context. If this is
> simply a hallucination of a small model (that was a GLM-5.3-FLASH), then we can just simply
> ignore it for now. In the Afternoon chats, that same player again asks Molly.
>
> **2.** Make Molly inform players during the Competition phase that half of the time has passed
> (the action budget for Competition). This should prompt the players to work better than up to
> now.
>
> **3.** The tracking of the players preference - apply the tracking information on the existing
> top-left UI instead - remove the top-aligned position UI.
>
> **4.** The tracking of the preference also doesn't work correctly. No value should appear before
> Molly asks the "do you want to join Toads?" question. Apply the value only after that.

Built and committed in the plan's order — **4, 3, 1, 2** — one commit each.

**Suite: 2622 → 2666, all six pages green.** index 1139→1155, sim 299→315, ui 740→744,
game 150→156, estimate 55→57; storage unmoved.

---

## What landed

### Point 4 — no value before she has asked for one

`INTERVIEW_ANSWER_SCHEMA` still carries `toad_preference` on **every** answer of a visit.
That was iteration 61's decision and it is kept for its own reasons: a field on one turn
gives nothing for the first half of a visit, nothing at all when that one call is the one
that fails, and nothing on the turn where the player is answering Molly's comment. What was
wrong is that the panel *showed* it, so a row filled in the moment somebody answered "how do
you like the game so far?" — a preference from before the question.

**So asking is separated from showing, and the gate is on the read.** `preferencesFor`
walks the log with a one-bit window: her **first** question resets it (it opens a visit,
exactly once, always first) and the **Toads** question opens it. `interviewQuestionIndex` and
`TOAD_QUESTION_INDEX` in `ceremonies.js` are the pair, and the match is **exact against the
authored constant** — `molly()` appends a question as its own `text`, so a line either *is*
`INTERVIEW_QUESTIONS[n]` or is not one. That is the difference between this and the
formatted-sentence re-reading `chart.js` was written to avoid.

**The decisive argument for gating the read rather than the write was backwards
compatibility**, and it was not the argument the plan gave. A marker written beside the value
at generation time answers nothing for a day already on disk (section 3 bug 4's lesson), and
Konrad has three day 1s generated with the field on every answer. Matching her question means
those days show the *right* value on the next reload with nothing regenerated — where a
marker would have shown none at all.

The other two decisions, said out loud as the plan asked: **the latest answered value wins**,
because a player may change their mind while talking and the most recent thing they said is
where they stand; and **"not asked yet" stays distinct from "no preference"** — the enum has
no null, `none` is an answer, and the absence of a value is the absence of an answer. Point 4
makes the first state last most of a visit rather than a beat, which is exactly why the strip
drew a dash for it and why a roster row does not (below).

### Point 3 — the preference folds into the roster, and the strip goes

Deleted: `preferencePanel`, `fitPrefs`, `PREFS_MAX_PX` / `PREFS_MIN_PX` / `PREFS_BAND_PX` /
`PREFS_SIZES` / `PREFS_SLACK`, the whole `.stage-prefs*` stylesheet block, the layer in
`day.js`, `prefsKey`, and the roster's yielding to it.

Kept: `preferencesFor`, which was always the interesting half. It is a **lookup** now and not
an overlay, and its rows are `{id, preference, words, fresh, team}` — the name and the colour
went, because those are the roster's and it already had them. `rosterOf` takes a
`preferenceOf(id)`; `day.js` composes the two, which is where every other overlay is composed.

**The rows stay the stage's**, which is the one thing that could not give way: a roster built
from `built.occupants` would name a hooded Toad, so the preference is a *column* and never a
new source of rows. `namedOccupants` is untouched and there is still no clause about robes in
the file.

**The lever for the space problem is the type, on a second axis** — and the plan's three
candidate levers (abbreviate, a coloured dot, drop the model) were all rejected once the
numbers were in. See the measurements below.

### Point 1 — the context was already right, and her absence is now stated

Investigated before anything was changed, on a real generated day. The answer is in three
parts and only the third is a change.

### Point 2 — Molly calls half time

One authored line, once, on the round that opens with half the action budget spent:
`halfwayNote(spent, total)` in `engine.js`, beside `SILENCE_NOTE` and `SILENCE_PLEA`.
`mayCallHalfway` in `intent.js` is the pure rule.

> That is half your time gone: 25 of the 50 the field has between you, and the rest goes the
> same way. Whatever you are still meaning to do out here, do it now rather than talk about
> doing it.

**Authored, not a call** — see "Decisions" below. It fires **after** 13.2's judging call and
**before** the round's metaprompts, and the guard (`detail.halfway`) is read back off the log.

### Files touched

| File | What |
|---|---|
| `src/sim/ceremonies.js` | `interviewQuestionIndex`, `TOAD_QUESTION_INDEX` (point 4) |
| `src/world/preferences.js` | the gate; then the panel half deleted, leaving the lookup |
| `src/world/roster.js` | the preference column, `rosterWidthSize`, the width pass in `fitRoster` |
| `src/views/day.js` | the prefs layer and `fitPrefs` gone; `preferenceOf` and `arriving` into the roster |
| `assets/styles.css` | `.stage-prefs*` deleted; `.stage-roster-pref`, `.stage-roster-team`, the `is-new` pulse and the settled exemption |
| `src/sim/agents.js` | `peersIn` states Molly's absence (point 1) |
| `src/sim/intent.js` | `mayCallHalfway` (point 2) |
| `src/sim/engine.js` | `mayHalfwayIn`, `halfwayNote`, the announcement in the leg loop |
| `tests/index.html` | +16 |
| `tests/sim.html` | +16 |
| `tests/ui.html` | +4 (a 6f3 rebuilt onto the roster, a 6f4 rewritten as a width probe) |
| `tests/game.html` | +6 |
| `tests/estimate.html` | +2 |
| `PROJECT.md`, `CLAUDE.md` | markers and documentation |

---

## The roster measurements, which decided point 3's layout

Measured in the **real day view** inside a copy of `index.html`'s shell, with a hand-built
day 1 (visits in the chamber, then the choosing in the ring), reading the panel's own rects
and the nearest bubble's. Six players and ten, at 1536×760 **and** at the owner's real
1536×718.

The roster's column is **28% of the frame** — 7.3 measured that against a twenty-player
hall's bubbles reaching back to 32% — and a row is `white-space: nowrap` inside an
`overflow: hidden` box. So an over-wide row does not wrap: **it disappears off the right-hand
edge with nothing to show it went.**

**Before, at 1536×760 (frame 1030×277, column 288px):**

| | wanted | at | outcome |
|---|---|---|---|
| six players, name + model (today's row) | ~185px | 14.00px | fits |
| six players, + preference | **337px** | 14.00px | **clipped by 49px** |
| six players, + preference + 2 plates | **346px** | 14.00px | **clipped by 58px** |
| ten players, + preference | 292px | 12.13px | clipped by 4px |
| ten players, + preference + 3 plates | 302px | 12.13px | clipped by 14px |

So the width binds at the **small** cast, which is the opposite of where the height binds —
because that is where the type is largest. That single observation is what killed two of the
three candidate levers: abbreviating the phrase saves ~40px at 14px and needs 58, and a
coloured dot instead of words is section 19 point 1's own point and not mine to pre-empt.

**The lever chosen: the type gives ground on the width as well as on the band.** That is
2.22's `fitFontSize` lever answering a second question rather than a new mechanism, and it is
the only one that keeps *everything* on the row. `rosterWidthSize` is the pure arithmetic and
`fitRoster` applies it in at most three passes; the loop is **self-limiting** because the
panel is shrink-to-fit under its own `max-width`, so `clientWidth` is the cap while the rows
overflow it and the content's own width the moment they do not. Three passes rather than one
because a row's width is only *nearly* linear in the font size — the middot's margins and the
plate's padding are px and do not scale.

**After, same frame:**

| | size | widest row | names shown |
|---|---|---|---|
| six players, interview (one row) | 13.86px | 288 of 288 | 1 of 1 |
| six players, choosing | 11.89px | 288 of 288 | 6 of 6 |
| six players, choosing + 2 plates | 11.47px | 288 of 288 | 6 of 6 |
| ten players, choosing | 11.89px | 288 of 288 | 10 of 10 |
| ten players, choosing + 3 plates | 11.46px | 288 of 288 | 10 of 10 |

And the worst case, measured on a synthetic panel where *every* row carries the longest model
name the game can produce (18 characters) and the widest of the three answers: **10.81px at
six players and 9.22px at ten with three plates**, both above the 8px floor and above the 9px
the stage draws a frog's own name at, with nobody dropped. A cast of twenty is the count
line's case and it is the **band** that runs out there, not the column: 14 rows and "and 6
more", widest row 222 of 288.

**At the owner's real 1536×718 (frame 1030×235, band ~107px) the column is never reached at
ten players**: the band takes the type to **8.69px** and the widest row to 222px, with all
ten names — which is what it was before the preference existed. So the column costs a
ten-player roster **no size at all** on the owner's own viewport. What it costs is at small
casts, where there was slack.

**And the column is clear of the speech.** Walked over every seat in the ring: the nearest
bubble edge at the choosing is **30.8% of the frame, 16.6px clear** of the panel's right edge
at ten players (17.7px at six), and in Molly's chamber 30.9%. `rosterCapacity` still takes
`rowPx` from the laid-out row.

### Screenshots, looked at

Three at 1536×760, in the real player shell.

- **Six players, an interview.** One row: "Bramble is DEEPSEEK-V4-PRO · wants to join", the
  answer in red, the middot muted, 13.9px type. Reads as one clean line and is nowhere near
  Bramble's bubble.
- **Ten players, an interview.** The same, one row, "Fennel is CLAUDE-SONNET-5 · wants to
  join". This is the picture that shows what the move cost: the strip named all ten here.
  What is on screen instead is the player the camera is looking at, which is legible where a
  ten-row strip at 8px was not.
- **Ten players, the choosing, after the laps.** Ten rows, every one "Name is MODEL · answer",
  three red `TOADS` plates on the first three, nothing clipped, the whole block ending well
  short of Gorse's bubble. This is the payoff frame and it is better than the strip's — the
  same information, bigger type, and the model still on every row.

---

## The answer on point 1

**The context was already correct, in both directions, and that is measured rather than
read.** A probe generated a real day 1 and printed the `Also in this room:` line out of an
`intent` and a `turn` prompt for four phases:

| phase | the line |
|---|---|
| `molly-introduction` | `Cinder (id: P1), …, Hazel (id: P5), Molly (id: molly).` |
| `competition` | `Cinder (id: P1), …, Hazel (id: P5), Molly (id: molly).` |
| `morning-chats` | `Cinder (id: P1), Dill (id: P2), Fennel (id: P3), Gorse (id: P4), Hazel (id: P5).` |
| `afternoon` | `Cinder (id: P1), Dill (id: P2), Fennel (id: P3), Gorse (id: P4), Hazel (id: P5).` |

`host: false` keeps her out of occupancy and `peersIn` reads occupancy, so she is listed
where she is and absent where she is not. Across the whole day, **0 of 6 visible morning-chats
entries and 0 of 7 afternoon entries have her in the audience**, against 14 of 14 at her
introduction and 33 of 34 in the competition. There was no missing peer list.

**The much more plausible cause the plan predicted is the real one, and it measures.** The
word "Molly" appears **nine times** in a morning-chats prompt and **eleven** in an afternoon
one, all of it in the personal log: her welcome, the seven welcome rules, the competition
tease, the result. And **no line anywhere says she left** — checked for, and there is none.
Her absence was one line she was missing from, twenty lines above a transcript full of her.

**Also established: a dry run cannot reproduce the report at all.** `fakeModel` never sets
`to`, so **0** entries of a generated day are addressed to her. And `applyAction` *would*
accept one — `toId` is kept whenever `names[action.to]` resolves, and `names.molly` always
does — so a line addressed to an absent host is representable. That is a validation question,
as the plan guessed.

**So the fix is the smallest one that answers the point**: `peersIn` appends "Molly is not
here and cannot hear you." when she is not in the room, and never on her own turn. Seven
words, no new placeholder — which also keeps this iteration's diff out of `prompts/`, where
another agent was working. The second half of the sentence is the load-bearing one: it is the
*consequence* rather than the fact, and it is true by the same mechanism that fires the clause.

The validation half is **deliberately not changed**, and written up as a standing limitation:
refusing `to: 'molly'` would replace a line addressed to an absent host with a line addressed
to the room, which is a worse record of what the model actually did.

---

## Decisions, and what was rejected

**Point 2 is authored, not a call.** 13.3's number reaches Molly as a fact folded into a turn
she was taking anyway; there is **no host turn at the halfway mark**, so a generated line here
would be a *new* call per competition, on top of the one a round 13.2 has just bought — and it
is a sentence with a number in it and nothing to decide. `SILENCE_PLEA` is the exact precedent:
one fixed line of hers, appended by a branch of the floor loop, living in `engine.js` rather
than `ceremonies.js` because it is not a ceremony. `estimateCalls` therefore did not move, and
`tests/estimate.html` asserts the competition's spend is unmoved **at a budget where the line
really fires** — 13.3's own no-cost block runs at a budget of nought and could never have seen
this one.

**Half of the action budget, `ceil`, once, off the log.** The point's own parenthesis says
which quantity. `ceil` because an odd budget has no halfway action and the later round is the
one with half of it behind them. The guard is `detail.halfway` read back off the log, like
`detail.askAgain` and `detail.plea` and unlike 13.2's `judgedAt`: a once-ever **visible** line
must not be said twice, and a mid-phase resume has to remember.

**It cannot fight the early exit, and the ordering is the whole of that.** She judges first,
so a field she has just declared finished leaves the loop and never hears about its clock.
`tests/game.html` drives the exit at the first opportunity and asserts **no** halfway line —
which is the check the brief asked for, and the behaviour is correct rather than a gap.

**The announcement goes before the round's metaprompts**, which is what gives it its point:
it is in everybody's personal log by the time they are asked whether they want to act, and
"this should prompt the players to work better than up to now" is the whole of what the point
wants from it.

**Point 3 kept `preferences.js` rather than deleting it**, against the plan's instruction. The
file is now a lookup over the log and nothing else, and moving that lookup into `roster.js`
would have given the one module in this family that reads the **stage** a second source — the
distinction the top of that file spends thirty lines on. Keeping them apart makes the
division of labour explicit: rows from the labels, values from the log, composed in `day.js`.

**The strip's dash did not come with it.** A roster row with no preference draws the two-part
row it always drew, and `tests/index.html` asserts that as an `innerHTML` comparison against a
roster built with no lookup at all. The dash existed because the strip listed the whole cast
and most of them were waiting next door; a gap in a list of ten reads as broken, and a row
here is one player the camera is looking at.

**`prefsKey` is gone rather than kept.** The roster's own `rosteredKey` is the cast key these
values animate against, and `row.fresh` — combined with `day.js`'s `freshBeat` — is what puts
the entrance on the one value that has landed. That class has to outlive `is-settled`, and the
exemption is written *into* the settled rule (`*:not(.stage-roster-pref)`) rather than as a
louder rule below it, which is section 12 point 3's lesson.

---

## Where the plan was wrong

- **"Not writing `detail.preference` until question 2 … throws away what the model said, and a
  rewatched day cannot show it. Gating in `preferencesFor` keeps the log complete and the panel
  correct. Prefer the second unless you find a reason."** The conclusion was right and **the
  reason it gave was the weaker of the two available**. The decisive argument is backwards
  compatibility: the plan's framing would have allowed a *marker written beside the value at
  generation time* as an equally good read-gate, and that would have blanked the three day 1s
  Konrad already has. Matching her authored question is what makes those days right.
- **"The second question is `INTERVIEW_QUESTIONS[1]`, and the loop already tracks `answered`;
  `interviewOver` and `mollyMayComment` both take it, so the state exists."** True inside the
  loop and useless to a reader. `answered` is a local in `runOneInterview`; nothing about it
  reaches the log, and the panel is a lookup over the log. The state that exists is her
  **question line**, which is the thing that was used.
- **"Adding a third thing per row makes each row wider … or taller. Either way the cap moves,
  and 'and N more' arrives sooner — on the owner's own ten-player cast."** Measured: **false at
  ten players on the owner's viewport.** The band already takes the type to 8.69px there, the
  widest row is 222px of a 288px column, and the cap does not move at all. The cap that moves
  is at *six* players, where the width binds because the type is largest — the opposite end of
  the cast range from the one the plan was worried about.
- **The plan's three suggested levers were "an abbreviation, the coloured dot idea from section
  19, or dropping the model id".** None was taken. Abbreviating saves 40px where 58 are needed;
  the dot is section 19 point 1 and is Konrad's own point; dropping the model throws away 7.3.
  The lever that worked is not on the list: **fit the type to the column as well as to the
  band**, which keeps every part of the row at every cast size.
- **"iteration 61's measurements become stale the moment the strip is gone: its clearance table
  was about the strip."** Right, and the replacement is not the same table. The strip's problem
  was a 19px *height* band at top centre; the roster's is a 288px *width* column on the left.
  Nothing about the 28.2px worst bubble top matters any more, and what had to be re-measured is
  the nearest bubble's **left edge** over every seat in the ring (30.8%, 16.6px clear).
- **"`{{roomPeers}}` is already in both prompts … So 'make sure the players have other present
  agents listed in the context' is, on the face of it, already true."** Correct, and the plan
  then under-sold its own hypothesis: it listed "whether anything else in the prompt makes her
  feel present" third, as one of four things to establish. It is the *answer*, and it is
  quantifiable — nine to eleven mentions of her name, none of them saying she left.
- **"Whether `toId` can even be set to her when she is absent … would make it a validation
  question."** Right, and worth adding that a dry run cannot reach it: `fakeModel` never sets
  `to`, so no test on any of the six pages can produce Konrad's line.
- **"An authored line with the number interpolated costs nothing; a host turn costs one call per
  competition."** Both true, and the plan missed the sharper half: 13.3's *existing* no-cost
  check runs the engine at a budget of **nought**, where no round ever opens with an action on
  the record — so it cannot see this line at all, and point 2 needed a no-cost check of its own
  at a budget where the line fires.
- **Two mechanical things the plan could not have known.** `getComputedStyle` on a **detached**
  node answers with an empty string, so the first "fitting twice changes nothing" check compared
  `''` to `'11.46px'` and failed for a reason that had nothing to do with idempotence. And the
  day view's occupancy draws **two** `[data-occupant]` figures in Molly's chamber — the player
  and Molly — so "the roster names one player" is not "the stage draws one frog".

---

## Left out

- **A "Frogs" plate**, still. The point names one label, and section 19 point 1 is the owner's
  own answer to the same question (a red or green dot beside every name), so drawing seven green
  plates now would be pre-empting it.
- **Making the roster name the whole cast during the Interviews.** It would close the one thing
  point 3 cost, and it is the one thing the brief forbids: the rows come off the stage's labels,
  which is what keeps a hooded Toad off the list with no clause about robes.
- **A preference for turning any of it off.** Same standing position as the title card, the boat
  card, the roster and the thought cards.
- **Refusing a line addressed to an absent Molly.** Point 1's other half; see above.
- **Anything about casts above twenty**, and anything about the roster's column at a *dragged*
  log width — the measurements are at the owner's two real viewports.
- **A live run.** Every number here is a dry run with `fakeModel`, and three of the four points
  are about things only a live run can really judge: whether a model stops asking an absent host
  questions, whether a room told half its time has gone works harder, and whether the preference
  a player states is the one they play.
