# Iteration 59 — Four small fixes

**Points covered:** `PROJECT.md` section 12 (Small fixes), points **1–4** — the whole
section. All four `[DONE]`.

> **1.** When someone mentions other player in their talk, the player name is outlined with a
> colored square nicely. Do it the same for thoughts - when thoughts are shared in the
> "reasoning" box.
>
> **2.** Add support for pressing "Spacebar" key to play and pause the video player.
>
> **3.** When nobody wants to act, and the query repeats, the ui indicator shows that
> operation in a colored font. Make that font background blink slowly for indication.
>
> **4.** If the Round Table starts with a silence (twice) then let Molly say a fixed line
> asking everybody if they are sure nobody has anything to say. To encourage them, say that
> it's their only opportunity, before the game moves forward.

Built and committed in the order **2, 3, 1, 4**, one commit each.

---

## What landed

| File | What changed |
|---|---|
| `src/views/day.js` | `togglePlay()` extracted from the Play button; `isTypingTarget` / `isActivatableTarget` exported; a `keydown` listener on `document`, removed on `view:teardown`. `mentionableCast()` for point 1. |
| `src/world/chart.js` | `KICKER_BLINK_MS` (2400) and `blinkDelay(now)`; the label carries an inline negative `animation-delay`. |
| `src/world/thoughts.js` | `splitToken` / `nameFromToken` / `mentionsOf` / `MENTION_WASH`; `thoughtCard` takes a `cast` **option** and nests a `.thought-mention` chip inside the karaoke's span. |
| `src/world/palette.js` | `withAlpha(hex, alpha)` — an HTML chip has no `fill-opacity` to split the wash from the outline. |
| `assets/styles.css` | `.stage-chart-kicker` gains padding, a radius and a `kicker-blink` keyframe; `.stage-chart.is-settled *` becomes `*:not(.stage-chart-kicker)`; `.thought-mention`. |
| `src/sim/intent.js` | `ROUND_PLEAD`, a fourth rung in `roundOutcome`, and `mollyMayBreakSilence`. |
| `src/sim/engine.js` | `SILENCE_PLEA`, `VOTE_PHASE`, `mayPleadIn`; `pleaded` read off the log at the top of each leg; the `ROUND_PLEAD` branch. |
| `src/sim/session.js` | `floorCost` takes `quiet`, and the Round Table is charged two. |
| `tests/{index,ui,sim,game,estimate}.html` | 126 new checks. |

**Suite: 2307 → 2433, all six pages green.** index 1013→1074, ui 663→710, sim 260→269,
game 133→138, estimate 48→52, storage 190 unchanged.

---

## Point 2 — Spacebar plays and pauses

The button's own handler was **extracted**, not copied: `togglePlay()` is the whole body of
`onclick`, and the key calls it. A key that "also plays" is a second definition of playing,
and the two would drift the first time the button learned a fourth case.

**The empty-day branch came with it**, deliberately. On a day with nothing in it the Play
button asks to generate, and Space now does the same. That is not destructive — every path
that clears a day still passes `confirmDiscardDay` (2.16) — and the alternative was a guard
that made the key mean something slightly different from the button, which is the thing the
extraction exists to prevent.

Four guards, in the order they matter:

- **A field wins.** `isTypingTarget(event.target)`, not `document.activeElement`: a
  synthetic event is the only way a test can put a key anywhere, and the two agree for every
  real keystroke. `isContentEditable` is what covers a `contenteditable` **ancestor**, which
  a tag-name list cannot see; `<select>` is on the list because Space opens it.
- **A dialog wins.** Every dialog and popup in the app mounts a `.modal-backdrop` on
  `document.body`, so one selector covers the generate, regenerate, no-restart-point and
  removal dialogs and both title-bar popups. This is a real hazard rather than a
  hypothetical: the generate dialog's own `<label>`s are perfectly space-able.
- **A focused button keeps its own Space**, which the browser turns into a click. Without
  this the shortcut fights the transport after a mouse press leaves a button focused — and a
  click on Play already toggles playback, so nothing is lost.
- **`preventDefault` last**, or the browser scrolls as well.

The listener is on `document` because focus is wherever the user last clicked, which makes it
the same class of thing as the divider's pointermove listeners: **removed on
`view:teardown`**, or the next view keeps a Spacebar handler for a player that is gone.

## Point 3 — the silence label blinks

A gold wash under `.stage-chart-kicker`, from nothing to `rgba(226,184,87,.2)` and back over
2.4 seconds, `ease-in-out`, for ever.

**The trap, and the way out.** The panel is a fresh node on every render and the wait ticker
renders once a second while a day generates, so an animation started by the node's own
arrival would restart every second and sit frozen near the top of a 2.4s cycle for the whole
thirteen seconds the label is up (`SILENCE_NOTE` is twenty-five words). 4.6a's rule — no
keyframe, compute the value per frame — needs a ticker, and this label has none and must not
grow one: it is not tied to the playhead, and a ticker for it would be the ceremony machinery
5.1 deliberately is not.

So the freshness question is answered the way 2.50 and 4.6a answer it — from the animation's
own progress rather than from a key — except that the clock is the **wall clock**.
`blinkDelay(now)` is `-(now % 2400)`, a negative `animation-delay`, which is CSS for "this
animation started that long ago": every node built at the same moment is at the same phase,
and a rebuild is invisible. Nothing to keep in sync and no view state.

**It is also the one animation on this panel that deliberately outlives `is-settled`**, and
that reverses a check iteration 56 wrote. Settled means "this is not arriving", which is true
of an entrance and false of an indicator. The exception is written into the settled rule as a
`:not(.stage-chart-kicker)` rather than as a louder rule further down the file: a rule that
wins only by being written later is the exact accident that let 5.13's boat card keep an
entrance it was told to drop. Every new check reads `getComputedStyle`, never the class.

**Numbers.** Contrast measured against the panel's own ground composited over the lightest
corner of the frame's gradient: **10.2:1 at the trough and 6.8:1 at the peak**, both well
past 4.5. A wash of .28 would still pass at 5.5:1; .2 was chosen because past that the pale
end of the seat palette starts to fight the white lit word. The padding the wash needs (4px)
came out of the label's own `margin-bottom` (6 → 2), so 5.7's height budget is untouched, and
`margin: 0 -5px` keeps the **content box** the width it was — narrowing the measure by 10px
would break the sentence over three lines and the clamp would cut it.

The duration is written twice (`KICKER_BLINK_MS` and `2400ms` in the keyframe) and a check
asserts the stylesheet and the constant agree, which is what stops them drifting.

## Point 1 — a mentioned name is marked in that player's colour

### The ambiguity, resolved as the plan asked

8.2's chip framed `→ Corvin:`, which is a **structured field** (`entry.toId`), so the run of
text was known before it was drawn. A thought has no addressee, so "the player name is
outlined" here can only mean **finding cast names inside free prose** — a mechanism this
codebase did not have. `mentionsOf(words, cast)` is it, over the split `speechWords` already
made for the karaoke, so there is no second split to drift from the first.

**Only the thought card.** Reading (b) — outlining mentioned names inside spoken lines too —
is left out and is a question for Konrad; see "Left out".

### How the matching settled

`splitToken(token)` undresses one karaoke token into `{before, name, after}`:

- **The edges come off**, by Unicode category rather than from a list of characters, because
  the models write curly quotes and ellipses. `"Corvin,` is Corvin.
- **A possessive comes off**, both apostrophes, and *after* the trailing punctuation, so
  `Corvin’s."` works. It is the one suffix worth handling: it is overwhelmingly the commonest
  way one player names another, and leaving it out would make the marking appear and vanish
  with the grammar of the sentence.
- **Nothing else comes off.** `Corvins`, `Reedling` and `Corvin-Reed` are different words.

Then three rules, each a hazard that would otherwise bite:

- **Whole tokens only, never a substring.** `Reed` is inside `Reedling`, and matching the
  undressed token makes the longest-match question *disappear* rather than answering it.
- **Case-sensitively, against the name as chosen.** Nothing stops a model picking a word that
  is also ordinary English, and "a sage remark" must not light up because somebody is called
  Sage. Checked from both sides: lowercase `sage` is left alone, capitalised `Sage` is found.
- **A multi-token name never matches**, which is exactly the un-named player: `nameOf`
  answers `Player 3` until somebody introduces themselves. Right answer, and the alternative
  — matching across spans — would put the marking's box across a line break, which is the one
  thing it must not do.

The card's **own** owner is included, deliberately: the marking says "this token is a
player", and a rule that held for five names in a sentence and not the sixth is a rule the
viewer has to learn. It also ties the sentence to the frog already standing beside it in the
same colour. Molly is on the list too — players talk about her constantly, and `seatColorOf`
already answers `HOST_COLOR` for her.

### The layout claim, measured

The marking may not move a word: the card's window is 215px of exactly five line boxes and
its scroll is `offsetTop` arithmetic (section 3 bug 2). So the chip is

- an **`outline`**, drawn outside the box and taking no part in layout (a border of any width
  pushes every word after it along), with `border-radius` — which Chrome follows;
- `padding: 0 .18em` **cancelled by `margin: 0 -.18em`**: on an inline box both contribute to
  the advance width, so they sum to exactly nothing;
- **nested inside the karaoke's own span**, round the name alone, so `Fennel's` is a chip on
  `Fennel` and there is still exactly one `.thought-word` per token for `state.word`,
  `is-now` and `followWord` to count;
- setting **no colour**: 2.17's white lit word, 5.11's three-way ladder and 4.10's italic all
  live on the text, and a word wearing a seat colour is a word the reader cannot tell has been
  said. The chip is a channel behind it, exactly as 8.2 decided for the bubble.

Measured rather than argued. The same thought rendered with and without a cast, in a real
1030 × 330 frame: **50 words, 6 line boxes either way, every `offsetTop` identical**,
`followWord` scrolling to the same pixel, and one unmarked word drifting sideways by **1px**
(a rounding unit, which the check allows). A marked word's own `offsetLeft` is 5px earlier —
that is the negative margin, and it is where its padding begins.

`withAlpha` lives in `palette.js` because every colour in this game comes out of that file,
which is what makes "a six-digit hex" a fact about the input rather than a hope. Anything it
cannot read becomes `transparent`, never the colour itself: an opaque wash would hide the word
the wash exists to point at, and the outline still marks the name.

**The cast is an option on `thoughtCard`, not a field on the card.** That was a change of
plan mid-build — see below.

## Point 4 — Molly breaks a Round Table that opened in silence

A silent Round Table is now **poll, notice, poll, Molly, poll — and then over**, whatever
comes back.

`roundOutcome` gains a fourth rung, `ROUND_PLEAD`, and the ordering is the whole of it:
`askedAgain` is checked first because the room is told before the host is troubled, and
`mayPlead` last because she is the final thing tried before the leg ends.

**Yes, one more poll, and exactly one.** The plan called this its least confident claim. The
reading taken is the point's own two halves: she *asks* them something, which implies an
answer, and she says it is their chance "before the game moves forward", which implies the
moving-forward has not happened yet. A plea with no poll after it would be a host asking a
question into a room that has already been dismissed.

**The bound is `pleaded`, and nothing else.** Read back off the log — `detail.plea` on her
line, in this leg's own rooms — the way section 9 reads `askedAgain`, never kept in a local,
so a leg resumed from a mid-leg checkpoint remembers she has already asked and there is
exactly one place in the file that can turn it on. It is deliberately **not**
`silentThroughout` doing that job: after the plea the room may still be silent, and it is
being asked whether it is *sure* rather than asked again for ever.

The other two clauses:

- **`mayPleadIn(phase)`** in `engine.js` is the one place `round-table` is named, so the loop
  that spends the round and the estimate that charges for it are the same phase by
  construction — section 8 point 1's `actionScale` lesson, where a `* 3` at one of two call
  sites is a silent disagreement about money. Day 1's table is `toad-selection` and is
  deliberately not it: it takes no vote, so there is nothing for a plea to be the last chance
  before.
- **`silentThroughout`** is "every round of this leg so far came back empty", read off the
  log. That is stronger than counting actions, which was the obvious version: a round that
  gave the floor to somebody who then walked out of the room takes no action but is *not* a
  silence, and `detail.floor`'s `won` rows say which.

`mollyMayBreakSilence` is a pure predicate in `intent.js`, composed with `roundOutcome`
rather than folded into it — `interviewOver` / `mollyMayComment`'s shape (section 10 point 1).
It takes `pleaPhase` as a fact rather than a phase id, which keeps `intent.js` free of the
schedule; that is its stated character ("no log, no model, no engine").

**`SILENCE_PLEA` is authored**, one line, and lives in `engine.js` beside `SILENCE_NOTE`
rather than in `ceremonies.js` where Molly's other authored text is: the two are a pair
written by the same branch of the same loop for the same reason, and `ceremonies.js` holds the
text of *ceremonies*. It says what happens next rather than what does not (5.8) — the papers,
the vote, the day moving on — because naming the alternative in order to rule it out is what
puts the idea of it in the room.

### The cost, measured

**Day 1 does not move at all**: 507 / 496 calls at six players with and without an editor,
632 / 621 at ten, and all four estimate brackets byte-identical (316..856, 305..845,
327..1298, 316..1287). That is not luck — day 1 has no `round-table` phase.

A **silent day 2** spends one more round of metaprompts at the table, and nothing else:

| six players | ten players |
|---|---|
| table rounds 2 → **3** | 2 → **3** |
| table intent calls 12 → **18** | 20 → **30** |
| ceiling 249..**732** → 249..**738** | 251..**1124** → 251..**1134** |

The ceiling moved by exactly the 6 and the 10 the engine spends, which is the same self-check
56 used. **The floor did not move**, because `min` assumes every round fills the budget —
the path on which a leg never falls silent. The plea itself is free.

A scripted day never falls silent (`INTENT_URGENCIES` has one zero in eight), so a dry run's
measured count is unchanged everywhere; the path is reached with `setFakeSilence`.

---

## Where the plan was wrong

- **"A card carries the cast."** The plan's design put the cast on the card via
  `thoughtsFor`'s ctx. `tests/index.html` refused it — it pins the card's key list exactly
  (`key,playerId,name,model,seat,color,title,text,emotion,role`) with a comment saying
  `role` is the one thing allowed on there that is not a fact about the seat and "a second
  would want the same argument made again". The argument could not be made: the cast is not a
  fact about the card. It is an **option on `thoughtCard`**, in the same register as
  `animate`, and the data contract did not change at all. The failing check was right and the
  plan was wrong.
- **"An outline in a seat colour over the lit word must not fight that."** True, but the
  plan's framing suggested the hazard was the *lit* word. It is not: `is-now` is colour alone
  and the chip sets no colour, so the two compose with nothing to tune. The real hazard was
  the **box**, which the plan mentioned second and which turned out to be the whole design.
- **"Match whole words only, case-sensitively… say what it does with a possessive."** The
  plan assumed the chip would go round the whole token. It does not, and it should not: the
  point says "the player name is outlined", so `Fennel's` gets a chip on `Fennel` with the
  `'s` outside it. That needed `splitToken` returning three parts and the chip **nested**
  inside the karaoke's span, which the plan did not anticipate at all.
- **"`.stage-chart-kicker` … if padding is wanted, measure the panel again."** Measured, and
  the answer was that it had to be *funded* rather than measured-and-accepted: the 4px came
  out of the label's own bottom margin, so the panel is exactly as tall as it was. And the
  plan missed the second half — the negative **horizontal** margin, without which the measure
  narrows by 10px and the clamp cuts the third line.
- **The plan did not mention `is-settled` at all for point 3**, and it is the thing that
  would have broken the feature silently. `.stage-chart.is-settled *` sets `animation: none`,
  and settled is the *common* case while a day generates — so the blink would have run once
  and frozen. Iteration 56 wrote a check asserting exactly that ("a settled chart's label is
  settled with it"); it is reversed here on purpose.
- **"Whether a dialog must win is a hypothesis, not a known fault."** It is a real fault. The
  generate dialog's labels and its checkbox are focusable and space-able, and with no guard
  playback starts behind a dialog somebody is reading.
- **The plan's point-2 teardown check could not be written as planned.** `tests/ui.html`
  mounts a dozen day views and removes their hosts **without ever dispatching
  `view:teardown`**, so `document` really does carry every one of their Spacebar listeners and
  `defaultPrevented` is contaminated. The observable had to be *this view's playhead* instead.
  That is a genuine (pre-existing) leak in the test page, not in the app.
- **Teardown is not a render**, so the transport's label still says "Pause" after it. The
  first version of the check asserted the label and failed; the playhead is the honest
  observable.
- **"Does a third poll follow? … my reading is yes."** Confirmed and taken, with the
  reasoning written above rather than left as a preference.
- **"`estimateCalls` … quote day 2's before and after."** Day 2's *totals* are not comparable
  run to run (`ceremonies.js` falls back to `Math.random()`, which 56 found), so the quotable
  figure is the **silent-day-2 fixture** with roles pinned, plus the table's own intent count.
  Both are in the table above.
- **Isolating a phase's cost by `fromPhase` subtraction does not work for a phase that
  removes somebody.** `estimateCalls` restarts with the whole cast, so the Round Table's tail
  is priced for five players inside its own estimate and for six inside the evening's. The
  first version of that check read 11 against an expected 12 — a failing check rather than a
  screenshot, which is the good way round. The tail is taken from a cast of five now.
- **Enumerating day 2's phases to predict the estimate's width was wrong by three**, which is
  exactly the kind of arithmetic a total hides. The check compares two phases of the same
  shape instead.
- **A bare `/Round Table/` on a stand-in model's prompt fires 78 times a day**, not once per
  Round Table round: the personal log in every prompt quotes earlier phases. The "table talked
  first" fixture had spent all its loud rounds before the table ever sat down, and reported a
  false failure. It matches the prompt's own header line (`Time: **16:00** — Round Table`) now.

## Left out

- **Spoken lines do not mark mentioned names** (point 1, reading (b)) — **a question for
  Konrad.** The point's premise is only half true today: a bubble frames the person being
  *addressed* (8.2), not names *mentioned* in the sentence. Doing it would change every speech
  bubble in the game, and the bubble lays its text out by measuring characters in SVG, which
  is what made 8.2 hard — `frameTo()` needs a `getBBox` and a mounted layout, and a chip per
  mentioned word would be one rect per word per visible line. The card was chosen because it
  is HTML with real line boxes. If he wants it, the mechanism (`mentionsOf`) is already pure
  and exported and would be re-used whole.
- **A sentence-initial common noun that is also a name is still marked** (point 1). The case
  guard cannot see the difference between "Sage said nothing" and "Sage remarks are cheap" at
  the start of a sentence. Sentence position is on the token (`endsSentence` on the one
  before), so it could be used — but a name genuinely *can* open a sentence, which is the
  commonest way one is used, so the fix would cost more than the bug.
- **The title line's name is not marked** (point 1). "Showing the internal thoughts of
  Bramble" already says whose head it is, in the seat colour, under the frog (4.9); the point
  is about the thoughts. Asserted rather than left to chance.
- **A multi-token name is never marked** (point 1), which today means only `Player 3`. A
  chosen name of two words would also be missed; nothing in the game has produced one.
- **The chip cannot be turned off**, like the title card, the boat card, the roster and the
  thought cards before it.
- **The blink ignores the karaoke speed slider** (point 3). Every *paced* duration in the
  player obeys it; this runs on the wall clock, which is the trade for having no ticker and is
  the right way round for an indicator — a blink is chrome that says "look here", not part of
  how fast the episode is being watched.
- **`prefers-reduced-motion` is not honoured** (point 3), and nothing else in this codebase
  honours it either — the karaoke, the ceremonies, the entrances. It would be one media query
  per animation and a decision about what a paused stage looks like.
- **Nothing measures whether a viewer notices the blink** (point 3). Both ends were
  screenshotted and the contrast measured; whether 2.4 seconds reads as "slow" is taste, and
  `KICKER_BLINK_MS` is the lever.
- **Spacebar is the only key** (point 2). No `k`, no arrow keys, no `j`/`l` — the point asks
  for one key. `stepLine` and `goToScene` are the obvious next two and would want the same
  four guards.
- **Space on a focused button does nothing new** (point 2), which is right (the browser
  clicks it) but does mean the shortcut appears not to work immediately after a mouse press on
  the transport. Tab-focus moves to the same place, so it is consistent rather than surprising.
- **A day already on disk has no plea** (point 4). Its legs ended on their second silence, and
  nothing in the log could stand in for a round that was never asked. Regenerating the day is
  the only fix, exactly as after 3.1, 3.7, 5.9, 7.1 and section 9.
- **An editor can cut the plea** (point 4), which leaves the viewer watching three identical
  empty charts with nothing between two of them. With no editor — the default — `uncutCut`
  keeps it. Same standing limitation as every ceremony line.
- **Only the Round Table gets a plea** (point 4). The competition, which is the longest loop
  in the day, falls silent the same way and Molly is in the room for it — but the point names
  the Round Table, and "this is your one chance" is only true where a vote follows.
- **A leg is pleaded with once, ever, not once per opening silence** (point 4). A table that
  opens silent, is pleaded with, talks, and falls silent again at round seven ends there. Same
  reading as section 9's `askedAgain` and for the same two reasons: "their only opportunity" is
  false of something that can happen twice, and it keeps the cost a number rather than a
  multiplier.
- **Nothing measures whether the plea works** (point 4). That her line reaches every waiting
  player's personal log and therefore every later prompt is asserted; whether a model that
  said "nothing to say" twice says something on the third ask is prose, and only a live run
  can say. Same standing gap as 2.24, 5.4 and section 9.
- **The plea is the same sentence every time**, like `SILENCE_NOTE`, `TOAD_RULES` and
  `endingText()`. A table that opens silent three seasons running hears the same words three
  times.
- **`tests/ui.html` still mounts a dozen day views without tearing them down.** Found while
  writing point 2's teardown check (see above). Every one of them holds a live `keydown`
  listener on `document`, and before this iteration they held live timers. Fixing it is a
  dozen `dispatchEvent(new CustomEvent('view:teardown'))` calls and a pass over what each
  block still reads afterwards; nothing about the app is wrong.
