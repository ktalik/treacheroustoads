# Iteration 55 — Three times the field, a framed name, and the rules up front

**Points covered:** `PROJECT.md` section 8 (Another round of small fixes) points **1**, **2**
and **3**.

> **1.** For "Competition", make it 3 times more allowed actions than configured by the
> TreacherousToads user. For example, if number of beats by phase is 10, then Competition
> should have 30 automatically.
>
> **2.** When a player talks to another player, the UI message bubble shows it as text. For
> example talking to Corvin is shown as "-> Corvin:". Make it not only the text, but make it
> framed with the color related to that target player.
>
> **3.** The players are told the rules too late. Molly states them at the choosing, on the
> evening of day 1, and the private role brief only exists once the roles are dealt - so for
> the whole of day 1 (the arrival, the competition, the Round Table with no vote, the
> Interviews) nobody has been told how the game works. Tell them the rules at the start, when
> they arrive at the castle, so they play day 1 knowing what they are playing. What Molly says
> at the choosing is about the Toads having just been chosen and can stay as it is.

Three unrelated points in one iteration because they are each small and they **overlap in two
files** — 1 and 3 both touch `sim/engine.js` and `tests/estimate.html`. Splitting them across
agents would guarantee a merge conflict in exactly the file that is hardest to merge by eye.

**Do them in the order 1, 3, 2**, landing each green before starting the next. 1 and 3 are
arithmetic and text; 2 is geometry and is the one that will want a screenshot and a second
attempt.

---

## A note on this plan

**Everything below that is not a file path or a quoted line of existing code is a hypothesis.**
The plans written for the last twenty iterations have been wrong in one repeating way —
confident arithmetic asserted from reading rather than from running — and each time the
implementing agent caught it. Contradicting this plan is a **success**, not a deviation. Every
number stated here is to be re-measured, and the record is to carry a "where the plan was
wrong" section.

---

## Point 1 — the competition gets three times the budget

### What is there now

`actionsPerPhase` (default `DEFAULT_ACTIONS_PER_PHASE`) is a **total for the phase**, spent
across every room in it, and it reaches the loop through exactly two call sites:

- `src/sim/engine.js` — `runDay` builds `legs = legsOf(phase, rooms)` and then
  `legBudgets(actionsPerPhase, legs.map(...))`.
- `src/sim/session.js` — `estimateCalls` builds `legSizes(phase, present)` and then
  `legBudgets(actionsPerPhase, legs)`.

The comment at the second one states the rule this point has to obey:

> Read off the schedule rather than tested by id, so the engine's `legs` and this cannot come
> apart.

That is `floor: false` (the Interviews), and it is the precedent: **a phase's beat behaviour is
data on the phase in `schedule.js`, and both the engine and the estimate read the same field.**
`CLAUDE.md` says it in so many words — "Add phase behaviour there, not inline in a view."

### The shape to build

Hypothesis, and the recommended one: a field on the competition's entry in `STANDARD_PHASES`
— `actionScale: 3` — and one exported helper that is the only thing either caller uses:

```js
export function actionsForPhase(phase, actionsPerPhase) { … }
```

Two things to get right, both of them the reason for a helper rather than a multiply at each
site:

- **There must be exactly one multiplication in the codebase.** If `runDay` scales and
  `estimateCalls` does not, the dialog under-quotes the competition by two thirds of a floor
  loop and the day costs three times what the user agreed to. That is the same class of bug as
  3.1's `alive` — two parts of the system disagreeing about a number — and it is the thing
  this point is most likely to fail at.
- **Rounding.** `actionsPerPhase` is an integer from a field with `min=1 max=40`, so `× 3` is
  an integer and there is nothing to round. Do not add a cap: 40 × 3 = 120 is a legal, very
  expensive competition, and it is what the user asked for by typing 40.

**`competition-result` does not get it.** The point names "Competition"; the result is its own
phase (2.31) with its own floor loop, and folding it in would triple a phase the point does not
mention.

### What this costs, and what must be re-measured

The competition's floor loop is the phase with the largest cast in the room, so tripling its
budget is the single largest increase to a day's call count anyone has made. Everything below
is a **guess to be replaced with a measurement**:

- A day-1 measured count at six players is **426** (`CLAUDE.md`, "Cost"). The competition's
  share of that is not written down anywhere. Measure the before and after on the same tree
  and put both in the record, with the bracket from `estimateCalls` beside them.
- `tests/estimate.html` carries hard numbers and **will** fail. They are not to be "fixed" by
  pasting in whatever the new run prints: work out what the new number should be from the
  arithmetic, then check the run agrees. A test that is edited to match the code it is testing
  is not a test.
- `fakeModel`'s `INTENT_URGENCIES` cycle is consumed by every intent call, so **inserting
  calls anywhere shifts the cycle** and changes how many rounds *every other phase* takes
  (`CLAUDE.md`, "Cost"). Expect counts to move in phases this point never touched. That is
  not a bug and it is not evidence of one.

### Checks to add

- `actionsForPhase` as arithmetic, pure: the competition triples, every other phase is
  unchanged, and a phase with `floor: false` is unaffected (the Interviews buy nothing with it
  either way).
- The **correspondence**, which is the check that actually holds this point: a phase carrying
  `actionScale` is scaled by both `runDay` and `estimateCalls`. State it as "the estimate's
  budget for the competition equals the engine's", not as two separate literal numbers.
- `tests/game.html` generates two whole days; assert the competition really does run more
  rounds than it used to at the same `actionsPerPhase`, which is the observable the point asks
  for.

---

## Point 3 — the rules are said when they arrive

### Where, exactly

Day 1's schedule (`FIRST_DAY_PHASES` in `src/schedule.js`) is:

```
arrival (08:00, the-river, five boats, host: false)
molly-introduction (09:00, castle-hall)
morning-chats → competition → competition-result → afternoon
interview (14:00) → round-table/the choosing → evening → toads-meeting → ending
```

"When they arrive at the castle" is **`molly-introduction`**, not the arrival: Molly is
deliberately not in a boat (2.6, `host: false`), and there is no room on the river where the
whole cast is together. The introduction is the first moment the cast and the host are in one
room, and it already has a `HOST_TASKS` entry.

### The rules are authored text, not a prompt

This is the point's sharpest constraint and it is **5.4's argument, reused whole**:

> `TOAD_RULES` in `ceremonies.js` is five fixed lines… a generated speech here would be a
> prompt with the answer in it, asking a model not to say a name. A constant has nothing to
> leak.

The same holds here for a different reason: a model asked to "explain the rules" will explain
them differently every season, and half the value of stating them is that they are **the same
rules every time**, so what a player does with them is about the player. Molly's introduction
task already says "tell them what is at stake and make them want to play" — that is atmosphere,
and it has been the only thing standing in for rules all along. Leave that task as it is and
append fixed lines after her turn.

So: a `WELCOME_RULES` (name it as you like) constant beside `TOAD_RULES` in
`src/sim/ceremonies.js`, appended as `host` entries carrying `detail: { rules: 'welcome' }`,
immediately after the introduction's host turn, **day 1 only**.

### What the lines must and must not say

- **They must not name a Toad count, and they must not name a player.** "Two or three of you
  will be chosen" is the choosing's own phrasing and is safe — `toadCountFor` knows which and
  the room is not told. Anything sharper is a leak.
- **They must not say who the Toads are going to be**, obviously, and at 09:00 nobody knows —
  `player.role` is `undefined` for the whole cast until the evening, which is the property that
  makes this phase safe to write anything in at all.
- **They must not contradict `TOAD_RULES`**, and the overlap has to be deliberate rather than
  accidental. The choosing's five lines are about the Toads *having just been chosen*; these
  are about the game that is starting. Say the shape of the day (the schedule is in
  `PROJECT.md` and in `schedule.js`), that some of them will be made Toads this evening, how
  each side wins, and what a removal is.
- **The removal wording is `REMOVAL_NOTE`'s and 5.8's**, and this is not a style preference:
  *say what a removal is, never what it is not.* Both this and Molly's statement at the
  choosing once opened with "Nobody is killed… and nobody is harmed", and both were changed,
  because **naming the danger in order to deny it is what puts the idea of it in the room**.
  `tests/sim.html` asserts that **no violent word appears in any prompt of two whole generated
  days, with no exception list**. New authored lines enter every player's personal log and
  therefore every later prompt, so a single careless word in them **will** fail that check —
  which is the check working, and the reason it was written without an exception list.

### Why this needs no new prompt plumbing

The lines are spoken in `castle-hall` with the whole cast present, so `append` captures the
room as their audience, they land in every player's personal log, and `formatForPrompt` puts
them into every prompt built from that moment on. **No `roleBrief` change, no new placeholder,
no new prompt file.** If a check is wanted that the rules actually reach a player's prompt, it
is a search of a generated day's prompts for a phrase from the constant — the same shape as the
canary blocks already in `tests/sim.html`.

The one thing this does **not** fix, and the record should say so: the **arrival** still runs
before the introduction, so the boats are still small talk between people who have not been
told anything. That is what "when they arrive at the castle" asks for and it is the right
reading, but it is worth writing into `CLAUDE.md`'s "Still to build" as a known edge.

### Cost

**Zero calls.** Authored text costs nothing, and `tests/estimate.html` already asserts exactly
that for the choosing — "`tests/estimate.html` asserts the choosing's own phase still costs
exactly `3 + players`, because 'this could have been a model call' is the obvious way to have
written 5.4 and the assertion is what says it was not." Write the same assertion for the
introduction: its cost must be **unchanged** by this point.

It does add visible beats to a phase, so `tests/game.html`'s beat counts may move.

### Day-1-only, and days already on disk

The lines are written at generation time, so **a day 1 already on disk has no welcome rules in
it**, exactly as it has no rules statement (5.4) and no Interviews (7.1). Nothing in the file
can stand in for them. Record it in "Still to build" beside the others rather than trying to
synthesise it at render time.

---

## Point 2 — the addressee gets a frame in their own colour

### What is there now

Two places compose the prefix, and they are **the same string in two files**:

- `src/world/iso.js:1146` — `speechBubble({text, to, …})`, whose first act is
  `const lines = wrap(to ? \`→ ${to}: ${text}\` : text, maxChars)`.
- `src/world/iso.js:1343` — `speechWords(text, {to, maxChars})`, `wordsOf(wrap(to ? … ))`.

`speechWords` is described in `CLAUDE.md` as "the one place the player and the bubble agree on
how the line splits; re-splitting in the view would drift from the wrap." **Those two must
change together or the karaoke and the drawing disagree about how many words there are**, which
is the failure mode 2.29 records: "When the bubble said yes and the pacing said no, the line
went out fully lit and was gone in `MIN_BEAT_MS`."

The view reaches both through `src/views/day.js`:

- line ~590, `beatWordDurations` → `wordDurations(beat.text, {to: beat.toId ? nameOf(...) : null})`
- line ~1805, the stage → `speechBubble(..., {to: beat.toId ? nameOf(...) : null, ...})`

A third place composes the same prefix independently — the **log row**, `day.js:2531`:
`entry.kind === 'say' && entry.toId ? \`→ ${nameOf(entry.toId)}: ${body}\` : body`.

### The reading of the point, and it is an assumption

"Make it not only the text, but make it framed with the color related to that target player" is
read as: **the `→ Corvin:` run stays where it is and gains a frame — a stroked, rounded box
around it — drawn in the target player's seat colour, with the arrow and name in that colour
too.** The rest of the bubble is untouched.

The rejected reading is that the **whole bubble** takes the target's colour, which would fight
the speaker's own colour (the tab, the emotion badge and the name are all the *speaker's*, and
a seat colour is the one thing on this stage that says who somebody is). Say so in the record;
if Konrad meant the other one it is a small change from here.

### Why it must stay inside the text flow

Two constraints from `CLAUDE.md` decide the layout, and together they rule out the obvious
designs:

- **There is nothing left above the box.** The speaker's tab (2.32/4.4/4.12) is glued to the
  top edge, and `BUBBLE_HEADROOM` "has nothing left to pay with": 4.12's four units "are not
  funded at all", and "a third increase for this box has to come out of the frogs, the two-line
  window or the badge, and that is a decision to put to Konrad with the number rather than to
  take." **So do not add a second tab and do not grow the headroom.**
- **The bottom edge is solved against the emotion badge** (4.3): `padBottom >= EMOTION_BADGE_R
  - 5`, with four units of clearance over a measured descent. Nothing new goes there either.

That leaves the frame drawn **behind the prefix, inside the box that already exists** — which
costs no headroom at all and is the reason to prefer it independently of taste.

### The two hard parts

**(a) Where the prefix actually sits on screen.** The bubble lays its own text out by
*measuring characters*: `CHAR_W` (11.1 units) is an approximation deliberately chosen to be
generous ("a full 34-character line measures ~272 user units against the 411 it reserves"). A
frame positioned from `CHAR_W × prefix.length` will therefore be **wider than the glyphs it is
framing, by a lot** — possibly comically so. This is the single most likely way this point
comes out ugly, and it is a hypothesis to test with a screenshot before building anything on
it.

`getBBox` is **not** available as an escape: `paintField` is documented as running "against a
*detached* `svg`, where `getBBox` is zeroes", and the bubble is built the same way.

Two options, and measuring is the way to choose between them:
- Accept a loose frame and tune a per-character constant for this run alone (the same lever as
  `HEADER_CHAR_W` and `HEADER_BOLD_CHAR_W`, which were each re-measured when their type
  changed — that is the precedent and it is a good one).
- Put the prefix in a `<tspan>` of its own and let the browser place it, drawing the frame from
  the same arithmetic anyway. This does not solve the measurement problem; it only makes the
  text right while the frame is still a guess.

**(b) The prefix can wrap.** `wrap()` breaks at `maxChars` (34), so `→ Bramblethorn:` plus the
first words of a line can put the name on line 1 and the colon on line 2 — and the two-line
window scrolls, so the prefix can be **scrolled out of view entirely** while the frame is still
being drawn. Decide and state the rule. The suggestion, to be checked against the real wrap:
draw one rect per line the prefix spans, and draw nothing for a line not currently in the
window. Do not "fix" it by forcing the prefix onto a line of its own — that changes the wrap
for every addressed line in the game and therefore the beat's duration.

### The karaoke, and the beat's length

If the prefix stops being words in the stream, `wordDurations` returns two fewer words for
every addressed line and `beatMs` therefore **holds the beat for less time**. If it stays in
the stream, the karaoke lights "→" and "Corvin:" one at a time as if Molly were reading them
aloud, which is what it does today.

Recommendation, stated as a preference and not a fact: **leave the prefix in the word stream.**
It is what happens now, it changes no timing, and the frame is then purely a decoration drawn
behind words that are already being placed. A version where the prefix leaves the stream is a
bigger change than the point asks for.

### Where the colour comes from

`palette.js`'s `colorForSeat(seat)`. Two cases that will be missed:

- **The target may be Molly.** `engine.js:1361` allows any id in `names`, and `refreshNames`
  sets `names.molly = 'Molly'`. She has no seat, so she has no seat colour — `HOST_COLOR` is
  already outside the player palette (2.37's argument). Handle it; do not let it resolve to
  `undefined` and draw a black frame.
- **The target may not be on the stage.** The colour must come from the **season's seat**, not
  from `built.occupants`, or a line addressed to somebody the shot does not draw loses its
  frame. `day.js` already has `nameOf` and `modelOf`; a `colorOf` beside them is the shape.

### The log row

`day.js:2531` composes the same prefix as plain text in the log panel. The point says "the UI
message bubble", so the bubble is the deliverable. Colouring the log row's prefix too is
**optional** and worth one sentence in the record either way; if it is done, it must go through
the same `colorOf` rather than a second lookup, and it must render identically in the Players
popup, which shares `renderEntryRow`.

### Checks

- `tests/index.html` for markup and geometry (it carries **no app stylesheet**, so nothing
  there may read computed style): the frame exists for an addressed line, does not for an
  unaddressed one, and the colour attribute is the target's seat colour — including the Molly
  case and the not-on-stage case.
- `tests/ui.html` for anything computed: the frame's rect against the real laid-out glyphs, and
  the **existing** assertion that a two-line bubble with a tab still lands exactly on
  `BUBBLE_HEADROOM` must still pass untouched. If that check moves, the change has cost
  headroom and is wrong.
- A screenshot at 1536×760 of an addressed line, before and after. This is the only evidence
  about whether it looks like a frame or like a box with a word rattling around in it.

---

## What must not break

- **`BUBBLE_HEADROOM` does not move.** It sets every scene's zoom; six of ten day-1/day-2
  scenes are bound by it.
- **The suite stays green at 2157 checks or more**, all six pages. `sh run-tests.sh`.
- **No live generation, ever.** `fakeModel` answers every schema; every test page uses it.
- **No violent word in any prompt**, with no exception list (`tests/sim.html`). Point 3 is the
  one most likely to trip this.
- **`tests/estimate.html`'s numbers change for point 1 and must not change for point 3.**
- **Nothing in `PROJECT.md` gets renumbered.** Mark `[DONE]` in place.
