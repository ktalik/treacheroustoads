# Iteration 56 — One more chance to break the silence

**Points covered:** `PROJECT.md` section 9 (Attempt to resolve silence), point **1** — the whole
section.

> **Silence is kind of popular, even if there are 10 players**
>
> **1.** When nobody really wants to talk or act (in "who acts next"), present the status (of
> nobody wanting to act or speak) to everyone and poll the intent again. One last time for them
> to respond to the silence. Visually, show a small label above the "who acts next" chart, so
> that the viewer knows that nobody wanted to act, and the players are asked again.

This is one point, but it reaches the **conversational algorithm** — the thing every phase in
the game is made of — so it gets an iteration of its own rather than a corner of one.

---

## A note on this plan

**Everything below that is not a file path or a quoted line of existing code is a hypothesis.**
The plans written for this project have been wrong repeatedly and in one repeating way:
confident arithmetic asserted from reading rather than from running. Contradicting this plan is
a **success**. Re-measure every number. The record must carry a **"Where the plan was wrong"**
section.

## Iteration 55 is in flight

Another agent is working on `PROJECT.md` section 8 in a worktree of its own, and it touches
**`src/sim/engine.js`** and **`src/sim/session.js`**, which you will also touch. Branch from
`master` as it stands and do not try to coordinate. The regions differ — 55 changes the phase's
*budget* line and appends authored text to the day-1 introduction, while you change the round
loop inside the leg — so the merge should be mechanical, but it will be read by eye rather than
trusted. Keep your diff tight and do not reformat anything you did not have to change.

---

## What happens today

`src/sim/engine.js`, inside the leg's round loop:

```js
const floor = chooseFloor(intents, { seed: log.step * 7919, limit: budget - actions });
append(log, { roomId: 'the-floor', kind: 'plan', … detail: { asked, acting, floor } });
yield* drainEntries();

// A round nobody wanted ends the phase. […]
if (!floor.length) break;
```

That `break` is **the anti-babbling mechanism** and `CLAUDE.md` is emphatic that it is not an
edge case: "A round where nobody wants the floor ends the phase. That is the anti-babbling
mechanism, not an edge case: a quiet phase is meant to be quiet and to cost one round." This
point does not remove that. It buys **one** more round before it fires, and only when the room
has been told that it fell silent.

`closeFloor` then writes the phase's closing line, with `quiet` derived from the last round:

```js
const quiet = rounds.at(-1).detail.floor.every((row) => !row.won);
```

---

## The shape to build

Three parts, and the first is the one the point actually turns on.

### 1. The silence is announced, and that is the whole mechanism

The point says "**present the status** (of nobody wanting to act or speak) to everyone **and**
poll the intent again". The announcement is not decoration: a second poll of the same players
with the same personal logs is the same question, and a model that answered "nothing to say"
will answer it again. What makes the second answer different is that **the silence is now a
fact in their personal log** — `append` captures the room as the audience, and
`formatForPrompt` puts every visible line into every later prompt.

So: a **visible `system` line**, appended before the re-poll, saying that the room went quiet
and that they are being asked once more. It names nobody and gives no count, like `closeFloor`'s
own line. Carry a marker on it — `detail: { silence: 'asked-again' }` or similar — so the
player can find it and so the chart can be told which round is the second one.

**Which room does it go in?** This is a real decision and it is the plan's least confident part.

- `closeFloor` writes its one closing line into `rooms[0]` only.
- But silence is a fact about the **leg**, and a leg can hold two rooms — the morning chats span
  the hall and the quiet corner. One line in `rooms[0]` means the players in the corner are
  re-polled with **nothing new in their logs at all**, which makes the second poll of exactly
  those players pointless.

**Recommendation, to be checked rather than taken:** one line per room of the leg, so everybody
is actually told. Outside the boats a leg has at most two rooms, and in the boats a leg *is* one
room, so this is a bounded number of extra lines. Weigh it against the cost below and say in the
record which you chose and why.

### 2. One re-poll, and exactly one

"One last time" is the constraint. The loop must not be able to ask twice, and it must not be
able to ask again on the next quiet round after a player spoke — a phase that alternates
silence and speech would otherwise pay for this over and over.

Read it as: **each time a round comes back empty, the room is told once and asked once more; if
the second round is also empty, the leg ends.** Whether the counter resets after a round that
*did* produce action is a judgement call — the natural reading is that it does, because that is
a fresh silence — but it is a judgement call and the record should name it. Whichever way, write
it as one named predicate rather than as a boolean threaded through the loop, so the rule is a
statement that can be checked as arithmetic. `intent.js` is the right home if it is pure:
`CLAUDE.md` says that file is "the conversational algorithm, and it is pure — no log, no model,
no engine, so the whole thing is testable from a list of numbers", and that property is worth
keeping.

Three things the re-poll must not disturb:

- **It consumes no action.** `actions` counts completed actions and the budget is actions, not
  rounds. A silent round produced none.
- **`log.step`.** The seed is `log.step * 7919`; two rounds with the same step would share a
  seed. More importantly, the chart's key is `floor:${round.id}:${roomId}` and its subtitle is
  `round ${round.step}` — decide whether the re-poll is a new round number or the same one
  shown twice, and make the chart say something true either way.
- **`closeFloor`'s `quiet`.** It reads `rounds.at(-1)`, which after this change is the *second*
  empty round. That still means "the phase ended in silence" and should still be true — verify
  it, do not assume it.

### 3. The label above the chart

`src/world/chart.js` is **pure** and derived — `chartFor(entries, entryId, ctx)` returns plain
data or null and `chartPanel(data, {animate})` returns a node — and it must stay that way.

The panel today is: an icon, `.stage-chart-titles` (a `.stage-chart-title` and a
`.stage-chart-count` subtitle), the bars, and a `.stage-chart-note` underneath. The point asks
for a **small label above** the chart, saying that nobody wanted to act and the players are
being asked again.

- It is a new field on the data object (a `flag`, a `kicker` — name it) that `floorChart` sets
  from the round's own marker, not a second lookup and not a test of the note's wording.
- `.stage-chart-note` is **clamped to two lines** (5.7) and the floor chart shares that rule;
  the new label is a different element and should not inherit anything that fights it.
- **Nothing above the panel may push it off the frame.** `tests/ui.html` asserts the whole panel
  fits its frame at nine players and eight candidates — 330px against a 366px frame in 5.7's
  measurement. The label eats into that margin. Measure it and keep the check green; if it no
  longer fits, the label gives way, not the bars.
- The panel animates once per **round** via `chartedKey`, not per render — "a continuous chart
  on a beat key would replay its bars on every line of the round". A label appearing must not
  break that, and must not get an animation of its own that restarts on the wait ticker's
  once-a-second render. `CLAUDE.md`'s list of "everything that animates does so once per beat"
  is the section to re-read before adding any motion here at all; the safest label is one with
  no animation.
- The chart is drawn **per room** (`here = round.detail.floor.filter(row => row.roomId === entry.roomId)`).
  If the announcement is per-room, the label is straightforward; if it is not, make sure a room
  that was never told does not claim it was.

---

## The cost, and it is the reason this point is not free

Every quiet round becomes **two** quiet rounds, and a quiet round costs one metaprompt per
living player in the leg. A phase *ends* on a quiet round, so in the common case this is one
extra round per phase per leg — roughly one extra `alive`-sized batch nine times a day.

- **Measure it.** Day 1 at six players currently measures **426** calls (`CLAUDE.md`, "Cost");
  report the new number and the new `estimateCalls` bracket beside it.
- **`estimateCalls` must move with the engine.** `floorCost(present, budget)` in
  `src/sim/session.js` is where a round's price is worked out. Think about which end of the
  bracket this falls on: `min` assumes every round fills the budget (so the loop may never go
  quiet at all and pays nothing extra), `max` assumes one action per round. Do not guess —
  derive it, then check the measurement agrees.
- **It also costs a visible line in every player's log**, on top of the one `closeFloor`
  already pays: `CLAUDE.md` states that price explicitly ("one extra nameless line per phase
  enters every player's log and therefore every later prompt, nine short lines a day"). Say the
  new number in the record.

---

## The testing problem, and it is the sharpest thing in this iteration

**A scripted day never goes quiet.** From `CLAUDE.md`:

> `INTENT_URGENCIES` is a cycle with one zero in eight, so a whole round of stand-in answers
> cannot come back empty… the quiet branch of the closing line is exercised against hand-built
> logs in `tests/index.html` and through the real day view in `tests/ui.html` rather than end to
> end. **Adding a second zero to the cycle would move every call count in the suite.**

So the path this entire point is about is, today, **unreachable in a dry run**. Two consequences:

1. **The decision must be pure and testable on its own** — a function in `intent.js` taking a
   round's worth of intents and whatever state says "have we already asked again", asserted from
   a list of numbers. That is where the real coverage lives.
2. **The engine's use of it needs a way to be driven quiet.** The honest instrument is a knob on
   `fakeModel`, in the shape of the one that already exists: `setFakePace(ms)` is documented as
   "the one thing a dry run cannot do without… zero by default and zero means no timer at all,
   so nothing else changes pace or count", with `resetFakeModel()` putting it back. A
   `setFakeSilence(...)` in that shape — **off by default, changing nothing when off** — would
   let one test generate a phase that really does fall silent and assert the announcement, the
   second round and the label end to end. Do not change `INTENT_URGENCIES`.

Check both directions, and the second is the one that will be forgotten: that a round which is
**not** silent still ends the leg exactly as it always did, and that a leg whose budget runs out
mid-round is unaffected.

---

## What must not break

- **The anti-babbling rule still holds**: two empty rounds end the leg. A phase must not be able
  to run on for ever being asked whether it has anything to say.
- **`intent.js` stays pure.** No log, no model, no engine.
- **`chart.js` stays pure and derived.** Nothing about this reaches the episode, a scene, a beat
  or a caption; `the-floor` has an empty audience by construction and that is the hard rule of
  2.5. The announcement is a *different* entry, visible and in a real room, and that is the
  point — but nothing structured may leak out of `the-floor`.
- **The suite stays green**, six pages, **2157 checks or more** (the number may have moved if
  iteration 55 lands first — check what master says when you branch).
- **No live generation, ever.** `fakeModel` answers every schema.
- **Nothing in `PROJECT.md` gets renumbered.**

## Known consequences to write into "Still to build"

- **A day already on disk has no second poll.** This is generation-time behaviour, so an
  existing day's silences stay single. Same standing note as 3.1, 3.7, 5.9 and 7.1.
- **An editor can cut the announcement line**, which would leave the viewer watching two
  identical empty charts with no explanation between them. Same standing limitation as every
  ceremony line; with no editor — the default — `uncutCut` keeps it.
- Whatever the re-poll turns out to cost per day, stated as a number.
