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

Three unrelated points in one iteration because they are each small and they overlap in two
files. Built in the order **1, 3, 2** — 1 and 3 are arithmetic and text, 2 is geometry and was
the one that wanted a second attempt.

## Built

```
src/schedule.js         actionScale: 3 on the competition; phaseActions(phase, actions) —
                        the one multiplication in the codebase
src/sim/engine.js       both call sites of the budget go through it; WELCOME_RULES appended
                        after the introduction's host turn; her task told not to explain
                        the rules itself
src/sim/session.js      estimateCalls reads the same field off the same phase
src/sim/ceremonies.js   WELCOME_RULES — seven authored lines, beside TOAD_RULES
src/world/iso.js        toPrefix(); speechBubble({toColor}); data-to on the run's words;
                        frameTo() and bubble.fit(); BUBBLE_TO_PAD_X/Y, BUBBLE_TO_R
src/views/day.js        toColor off seatColorOf; frameAddressee() at the tail of render();
                        the log row's prefix routed through toPrefix
assets/styles.css       .iso-bubble-to-frame
tests/index.html        +21 — phaseActions as arithmetic, WELCOME_RULES as data, the run's
                        markup and the box that did not grow
tests/sim.html          +7  — the rules on a real day 1, and the ceremony window narrowed
tests/game.html         +1  — the budget read off the schedule, and the competition's rounds
tests/estimate.html     +7  — the correspondence, and the introduction's unchanged cost
tests/ui.html           +8  — the frame, measured against the glyphs it goes round
```

Checks: **2157 → 2201**, all six green. `index` 941 → 962, `sim` 243 → 250, `ui` 621 → 629,
`game` 124 → 125, `estimate` 38 → 45, `storage` 190 unchanged.

---

## Point 1 — the competition gets three times the budget

`actionScale: 3` is a field on the competition's entry in `STANDARD_PHASES`, and
`phaseActions(phase, actionsPerPhase)` in `schedule.js` is the only place it is applied.
Both callers use it:

```js
// engine.js, runDay
const budgets = legBudgets(phaseActions(phase, actionsPerPhase), legs.map(…));
// session.js, estimateCalls
const budgets = legBudgets(phaseActions(phase, actionsPerPhase), legs);
```

**A field on the phase rather than a `* 3` at each site, for `floor: false`'s reason** (7.1).
The budget reaches the loop through two independent call sites in two files, and them
disagreeing is silent and expensive: scaled in the engine alone the generate dialog quotes a
third of what the competition costs, scaled in the estimate alone the bracket stops bracketing
anything. It is the same class of bug as 3.1's `alive` — two parts of the system disagreeing
about a number — and it is what this point was most likely to fail at.

No cap and no rounding. `actionsPerPhase` is an integer from a field with `min=1 max=40`, so
`× 3` is an integer; 120 is a legal and very expensive competition and it is what somebody
typing 40 asked for. `competition-result` is **not** scaled: the point names "Competition", and
the result is its own phase with its own loop (2.31).

### What it costs, measured

At 10 actions a phase, day 1, on this tree:

| | before | after | competition's own share |
|---|---|---|---|
| 6 players, no editor | 415 | **495** | 44 → **124** |
| 6 players, editor | 426 | **506** | 45 → **125** |
| 10 players, no editor | 520 | **620** | 54 → **154** |
| 10 players, editor | 531 | **631** | 55 → **155** |

Brackets: 267..655 → **305..795** (6p, no editor); 278..666 → **316..806** (6p, editor);
276..984 → **316..1204** (10p, no editor). The competition's floor rounds went **5 → 15** at
six players and **4 → 12** at ten, and its visible beats **19 → 46** and **18 → 41**.

Day 2 is the same phase and the same +80/+100.

Two things about those numbers worth keeping:

- **Every other phase of day 1 moved by nothing, and that is measured rather than
  structural.** `fakeModel`'s `player_intent` counter is one cycle for the whole day, so sixty
  extra intent calls do shift it; the later phases came out byte-identical at six players and
  at ten anyway. Luck, not a guarantee — CLAUDE.md's warning stands.
- **Day-2 totals are not reproducible at all**, which cost a false reading before it was
  understood: day 2's cast is set by a day 1 whose ceremonies use `Math.random`, so two runs of
  the same tree give different day-2 counts. Only day-1 counts are stable, and only day-1
  counts are quoted above.

### The checks

`tests/estimate.html` carries the correspondence, and it is stated as an **identity** rather
than as two literals:

> the competition at B actions costs exactly what the **afternoon** at 3B costs, plus Molly's
> one host turn — at both ends of the range.

The afternoon is the competition with the scale taken off it: same cast, same single leg, one
title line and two reflections each, and she hosts the one and not the other. A scale of 2, of
4, or one applied to the wrong quantity all fail it; a number pasted in from a run cannot make
it pass. Beside it, the phase's real spend on a generated day is asserted inside its own
estimated bracket.

`tests/index.html` holds `phaseActions` as arithmetic — the point's own example (10 → 30),
40 → 120, 0 → 0, and **exactly one phase in the whole schedule is scaled**, which is the check
that catches a scale leaking onto a phase nobody asked about.

`tests/game.html`'s "a phase never spends more actions than it was given" used to be a bare
`n <= 8`. It reads `phaseActions` off the schedule now — a literal is what has to move the
moment any phase is worth more than another — and a new check says the competition really does
run at least twice the rounds of any other phase in the day, which is the observable the point
asks for.

---

## Point 3 — the rules are said when they arrive

`WELCOME_RULES` in `ceremonies.js`: seven authored `host` lines carrying
`detail: { rules: 'welcome' }`, appended by `runDay` straight after the introduction's host
turn, under the same `!resumingMidPhase` guard as her competition plan.

**"At the castle" is `molly-introduction`, not the arrival.** Molly is not in a boat (2.6,
`host: false`) and there is no room on the river holding the cast and the host at once. Nine
o'clock is the first moment they are all in one place, and it is already the phase whose job
is "welcomes everyone and introduces the game".

**Authored, and 5.4's argument reused whole**, plus one of its own: at nine on day 1
`player.role` is `undefined` for the whole cast, so unlike the choosing there is nothing here
to leak — which is why this text is allowed to be as long as it is. A rule that came back
different every season would not be a rule, and half the value of stating them is that every
player of every season hears exactly the same thing.

**It costs no calls**, and `tests/estimate.html` asserts that rather than assuming it — on the
real engine with the floor loop off (the introduction still costs three: its title line, her
competition plan, her host turn) and in the estimate's own arithmetic. The measured day-1
totals after point 3 are identical to the totals after point 1 alone.

### Four properties, and the checks that hold them

- **Names nobody, gives no count.** "Two or three of you" is `TOAD_RULES`' own phrasing.
- **Says what a removal is, never what it is not** (5.8). Every line enters every player's log
  and therefore every prompt of the day, and `tests/sim.html` asserts *no violent word in any
  prompt of two whole days, with no exception list*. `tests/index.html` says it again on the
  constant itself, so a careless word fails on the line that caused it rather than three
  hundred calls away.
- **Does not contradict `TOAD_RULES`**, which is why the two live in one file. A check walks
  both for the same two win conditions and the same two removals.
- **Goes after her welcome**, and `HOST_TASKS['molly-introduction']` gained one sentence to
  make that work: *"Do not explain how the game works: the rules are stated to the room the
  moment you stop talking, in words that are already written for you."* Without it she
  explains them herself, in her own version, and the room hears everything twice. Her turn
  still ends on 2.24's tease. `tests/sim.html` asserts the block lands on the entry
  immediately after her turn, and that nothing but the boats happens before it.

### One existing check had to be narrowed

`tests/sim.html` took the choosing's ceremony window as "up to the last entry carrying
`detail.rules`". That was right only while the choosing's block was the only one; it is
`=== 'toads'` now. It happened to still pass — the welcome comes earlier in the day, so the
reduce walked past it — but it was right by accident, which is the kind of thing that is wrong
the next time the schedule moves.

---

## Point 2 — the addressee's name is framed in their colour

Konrad confirmed the reading mid-iteration: the frame goes round the `→ Corvin:` run itself,
not round the whole bubble. Built as a stroked rounded rect in the **target's** seat colour
with the same colour behind it at `fill-opacity: .16`, drawn behind the words.

### The measurement is the whole design

The plan's hypothesis was that a frame sized from `CHAR_W` would come out visibly too wide.
It is worse than that: **the arithmetic version cannot be made to work at all**, and the
reason is the origin rather than the width.

A line is one `<text x="0" text-anchor="middle">`, so the browser centres it on its *rendered*
width. `CHAR_W` is 11.1 and a real bold 18px line of this face measures about 8 units a
character, so a frame placed from `-line.length * CHAR_W / 2` starts a couple of characters
left of the text **and** is a third too wide. Introducing a second, honest per-glyph constant
does not fix it either: the font is proportional, so a 34-character line of `i`s and one of
`W`s centre in different places, and the error in the origin is content-dependent and of the
order of two characters — against a run that is only nine or ten characters long.

So `frameTo()` calls `getBBox()` on the words it marked, and there is no constant at all. The
price is that it needs a layout, and `renderScene` builds detached where every bbox is zeroes.
That is `followWord`'s and `fitRoster`'s situation exactly: the bubble node carries a `fit()`
and `frameAddressee()` sits at the tail of `render()` beside the other two — **the fourth
thing at that tail, same shape, same reason.** The karaoke's own `bubble.update(word)` runs
mounted and re-measures itself, so a scroll needs nothing.

### It costs no headroom

The rect goes behind glyphs that are already placed, so the box's path is byte-identical with
and without a `toColor` — asserted on both pages. `BUBBLE_HEADROOM` sets every scene's zoom,
4.12 spent the last of its slack, and `BUBBLE_PAD_BOTTOM` is solved against the emotion badge
(4.3). Nothing in this point went near any of it.

### The two numbers that were not taste

- **`BUBBLE_TO_PAD_X = 2.5`, and 4 was measured wrong.** A space of this face at 18px advances
  about 4.7 units and the frame is measured to the run's *ink*, so at 4 either side the
  frame's right edge landed exactly on the first glyph of the next word: `tests/ui.html`
  printed **-0.0 units of gap**, and in the screenshot the sentence read as starting inside
  the chip. 2.5 leaves about 1.7, which is the most there is to have while the run stays part
  of the line it is in. The check prints the gap in its own label so the next person to reach
  for a rounder number sees what it costs.
- **`fill-opacity: .16`.** A hairline outline in a seat colour is almost nothing at the size a
  bubble is drawn; the wash is what actually says whose name this is, and .16 stays well under
  the text's own contrast.

### The words are marked, not tinted

The plan suggested drawing the arrow and the name in the target's colour as well. That was
rejected on a rule already in the file: a word's fill **is** the karaoke — `--word-unsaid`
before it is spoken, `--text` after, white while (2.17, 5.11) — and a word wearing a seat
colour instead is a word the reader cannot tell has been said. The chip carries the colour and
the words stay part of the sentence. A presentation-attribute `fill` on the tspan would not
have worked anyway: `.iso-bubble-word` is a CSS rule and beats it.

### Three details the implementation turned up

- **`toPrefix(to)` is now the one place the prefix is spelled.** It was written out twice
  (`speechBubble` and `speechWords`, which must agree about how the line splits or 2.29's
  failure comes back), and point 2 added a third caller that needs to know how many *words* it
  is. The log row in `day.js` goes through it too — no visual change, one fewer place to
  drift.
- **The run is not two words.** `tests/ui.html` failed on `marked.length === 2` and reported
  three: those seats have not introduced themselves, so the prefix is `→ Player 2:`. Counting
  the run off `toPrefix(to)` rather than assuming an arrow and one name is what makes that
  work, and it covers a chosen name with a space in it for free.
- **A run scrolled out of the two-line window gets no frame**, and that needed no rule:
  `paint` only draws the visible lines, so there are no marked words to measure. Driven
  through the real `bubble.update()` in the check rather than asserted from the outside.

### The screenshot verdict

Taken at 1536×760 against a real six-player hall, at 1× and at 3.2×. The chip hugs the run
exactly, the colour reads at real size (Corvin's orange against Hazel's green box, Willowmere's
purple against Bramble's blue), and the word after the colon is clearly outside it. At 4 units
of padding the right edge touched the next word and looked it; at 2.5 it does not. Good as it
stands.

---

## Where the plan was wrong

- **"A frame positioned from `CHAR_W × prefix.length` will be wider than the glyphs it is
  framing."** True, and an understatement — the width is the smaller half of the problem. The
  *origin* is unknowable from character counts, because the line is centred on its rendered
  width, and the error there is content-dependent. The plan offered "accept a loose frame and
  tune a per-character constant for this run alone" as one of two options; there is no constant
  that works. Measuring is not one option of two, it is the only one.
- **"`getBBox` is not available as an escape."** Half right. It is unavailable *at build time*,
  which the plan correctly identified — but the player already has a place where a layout read
  happens after mount, and has had since 2.41 (`followThought`), 4.9 and 7.3 (`fitRoster`).
  The plan did not connect those two facts, and connecting them is what made the point simple.
- **"Leave the prefix in the word stream" and "the karaoke splits it into two words."** The
  first was right and taken. The second is wrong in the common case: with no chosen name the
  prefix is `→ Player 2:`, three words, which is what every seat is called until somebody
  introduces themselves. A hard-coded 2 would have framed `→ Player` and left the `2:` outside
  the chip.
- **"`tests/estimate.html` carries hard numbers and will fail."** It did not. None of its
  checks name a call count; they are all brackets and differences. What failed was a check
  *this iteration wrote*, and for a reason the plan could not have guessed: `runDay` removes a
  player at the Round Table, so an estimate taken after the run reads a cast one short and the
  identity missed by a whole floor loop.
- **"Per-boat, per-phase… expect counts to move in phases this point never touched."** They
  did not move at all on day 1, at six players or at ten. The warning is still the right
  standing advice — the cycle genuinely does shift — but this particular change did not show it.
- **The plan did not mention the log row's `→ Corvin:` beyond calling it optional.** It was
  left plain, but routed through `toPrefix` so the bubble and the log row cannot come to spell
  the same thing differently.
- **The plan proposed `actionsForPhase` as the helper name and put it nowhere in particular.**
  It is `phaseActions` and it lives in `schedule.js`, beside the data it reads — which is what
  "add phase behaviour there, not inline in a view" means, and what makes `floor: false` the
  precedent rather than merely the analogy.
- **One thing the plan got exactly right and is worth saying so:** the instruction to check
  the port. Four suite runs in this iteration were green against **8777**, the owner's
  checkout, because `run-tests.sh` defaults to it and `TT_PORT` was left off. Two real
  failures were hiding behind those greens. The tell was that the check count did not move
  after adding checks — which is also CLAUDE.md's symptom for a stale Chrome cache, and was
  misread as that first.

## Left out

- **The competition is now the most expensive phase in the game.** At ten players it is 154 of
  day 1's 620 calls. That is what the point asks for and it is a multiplier, so the lever is
  the number in the field; nothing warns that this one phase is charged three times.
- **Three times the budget is three times the beats**, not only three times the calls: a
  six-player competition went from 19 visible beats to 46, several minutes of one field.
  Whether that is better viewing is a question nobody has answered.
- **A day 1 already on disk has no welcome rules**, and nothing in the file could stand in for
  them — the same standing position as 5.4's statement and 7.1's Interviews. Regenerating is
  the only fix.
- **An editor can cut them**, and a half-cut set says the rules *wrong* rather than not at all.
  Same limitation as 5.4's five lines.
- **They do not mention The Pond Shield.** Deliberate: Molly announces it at the competition
  when it is in play and the finder is told what it does, and putting it in the opening
  briefing would have every player hunting for something that may not exist. Konrad's call.
- **Seven more lines — about 190 words — enter every prompt of day 1.** Day logs are
  day-scoped so it is day 1 only, which is where the point wants it, but it is the largest
  block of authored text any prompt in this game carries.
- **Nothing measures whether Molly kept the rules out of her own welcome.** The task forbids
  it and the seven lines say it for her; whether the generated welcome still walks through the
  game in its own words is prose. Same standing gap as 2.24, 5.1 and 7.1.
- **The frame never appears on a detached stage** — the phase preview, `tests/index.html`,
  anything that renders a scene without mounting it. Right in all of those, and it does mean
  the frame is the one thing on this stage that cannot be checked from markup alone.
- **The run straddling the wrap is drawn but untested.** `wrap` breaks on whole words and the
  prefix is always at the start of a line, so it takes a chosen name of about 32 characters to
  split `→ Name:` over two lines. One rect per line is written for it; no realistic name
  reaches it.
- **The log row's prefix is still plain text.**
