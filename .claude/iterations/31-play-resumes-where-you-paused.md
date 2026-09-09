# Iteration 31 — Play resumes where you paused

**Points covered:** `PROJECT.md` section 3 (Current bugs) point 3.

> **3.** When I pause on the "internal thoughts" popup and hit "Play", it plays from the
> previous line instead - fix it. Note that it is for the episodes generated before the
> "reasoning" popup existed. Maybe it works only for newly generated episodes? Then it is
> fine, and doesn't require fixing.

## Built

```
src/views/day.js          play() — two resets deleted, and a comment saying why it now
                          differs from goToScene(); beatRemainingMs(), so a resumed beat
                          is held for the words that are left rather than for all of them
tests/ui.html             +13 checks — block 6d-5, the reproduction, kept as the regression
tests/index.html          +1 check — a day logged before cards existed still shows one,
                          which is the answer to the report's own guess
```

Checks: **1331 → 1345**, all six pages green. No call count moved: nothing here touches
generation, and the whole block is a hand-built day.

## It was the two lines the plan named, and nothing else

For once the plan's diagnosis survived contact. `play()` reset both halves of the playhead
before starting the clock:

```js
state.word = 0;
// Play resumes on the *line*, never in the middle of an interlude…
state.thought = null;
```

`stopPlayback()` deliberately touches neither — that is what makes a card something you can
stop and read. Press Play and the card was thrown away, so the playhead fell back onto the
beat the card hangs off: **the line already heard was read out again, and then the whole
interlude played again after it.** Exactly what Konrad describes, and the reproduction failed
on the first run in exactly the shape predicted — three card checks and, once `state.word`
was in scope too, two line checks:

```
FAIL Play resumes on the card rather than falling back to the line under it
FAIL …its karaoke carries on from the word it stopped on, not from the first
FAIL …so the thought is still scrolled to where the reader had got to
FAIL Play continues a paused line instead of reading it again from the top
FAIL …and picks up at the words the highlight had reached
```

Everything around them — the guards, and all four neighbouring behaviours — passed on the
broken code and still passes, which is the point of having them.

The comment was not *wrong*; it was answering a different question. "Never in the middle of
an interlude" is the rule for putting the playhead somewhere **fresh**, and that is
`goToScene()`, which still does exactly this. Pressing Play after deliberately pausing on a
card is the opposite request. So the two now differ, deliberately: **a log-row click means
"take me to that line" and a card is not the line; Play means "carry on from here."**

Which leaves `play()` writing no playhead state at all — iteration 28's rule seen from the
other side. 28 arrived at *state that says where the playhead is may only be written where
the playhead actually moves*; this is the same sentence read backwards: **play does not move
the playhead, it starts the clock.**

## `state.word` too, and the case for changing both

The plan called this a judgement call and asked for one of two things: leave lines alone and
say so, or argue for changing both. **Both changed**, and the argument is that the difference
would have had nothing behind it.

- The mechanism is identical. A card's scroll box follows the lit word (iteration 29) and a
  speech bubble is a two-line **window** over the whole line that follows it the same way
  (2.8). `state.word = 0` therefore throws the reader back to the top of whichever of the two
  is on screen. It is one defect with two renderings, not a card problem.
- The rule was already written down and already said so. CLAUDE.md's 2.8 section: "*Every
  place that changes the beat resets it.*" `play()` changes no beat. Keeping the word only
  when a card happened to be up would have meant a conditional in `play()` with no principle
  under it, and the only available excuse — "cards scroll, lines don't" — is false.
- The alternative reading of Play is "read that to me again", and there is a button for that:
  clicking the row, or stepping off the line and back onto it. Both still start at word one.

The half of this that is genuinely new work is `beatRemainingMs()`. Keeping the word without
it would have been half a fix: `advance` was scheduled for the **whole** beat, so resuming
four fifths of the way through a long thought would have left the playhead sitting on a
finished card for another eight seconds. It sums the same `wordDurations` from the word the
highlight actually reached, through the same `beatMs` (so the `MIN_BEAT_MS` floor still
applies). A beat with nothing to read out — a ceremony, a move, a face — has no words to be
part-way through, so `state.word` is 0 and it falls straight through to `beatDuration` with
its animation stretch intact. That is the one thing that could have quietly broken here: a
paused choosing resumed at three seconds instead of two laps.

## Episode age: the guess is wrong, and it is not close

**This has nothing to do with when the day was generated, and the bug was reachable on
exactly the episodes Konrad was watching.** Not a footnote, and not an assertion either —
`tests/index.html` now builds a pre-popup day and checks it.

A card is not a thing an episode contains. `thoughtsFor()` derives cards from the log at
render time, like `chartFor` and `choosingFor`, and `toBeat()` copies no `detail` onto a beat
at all — so a day reloaded from disk yesterday and a day generated this morning go through
the same code with the same inputs. The only question an old day can raise is whether its
**log** carries the fields the cards are derived from, and it does for one of the three
sources:

| card | needs | in a pre-2.41 day? |
|---|---|---|
| 2.42 — the opening of a phase | `detail.floor[].because` on a `the-floor` entry | **yes** — `detail.floor` since 2.33, `because` since 2.5 |
| 2.41 — the quiet round | `detail.floorEnd` + `detail.quiet` | no |
| 2.49 — the two who were asked | entries in `the-thoughts` | no |

So an old day shows fewer *kinds* of card and shows the opening one everywhere it always
would have. Both readings of the bug report's "maybe it only works for newly generated
episodes" are therefore false: old episodes are not immune, and new ones are not spared. The
one true statement in the neighbourhood is that an old day has fewer cards to pause on.

## The reproduction is a hand-built day, and it is deterministic

Iteration 28 needed `setFakePace` because its bug only exists while a call is genuinely in
flight. This one needs nothing of the sort — it is pure playhead — so block 6d-5 follows
6d-4 instead: three entries written by hand (a `the-floor` round whose winner's `because` is
an eleven-line thought, that winner's line, and one more line after it) and a single scene
over the two visible ones. No stand-in model gets to decide whether the check runs.

The thought is long enough that its window has to scroll and the second line is long enough
that the bubble's does, so both halves of the reset are *visible* rather than merely true.
The block plays into the card, waits for `scrollTop > 0`, pauses, and presses Play; then it
lets the resumed card run out and asserts playback carries on to the next line, which is what
would catch a resume that froze instead. Four neighbours sit beside it so a future fix cannot
trade one for the other: stepping forward onto a card, a log-row click still clearing it,
stepping back off it, and stepping forward again — a *same card* rule, not a once-ever one.

Two things worth knowing for the next person in this file:

- **The bubble is a window, so only the visible words are in the DOM.** An index into
  `.iso-bubble-word` is an index into the two lines on screen, not into the line — so the
  line half watches the *window text* rather than a word number. The card is HTML and holds
  every word, so there the lit index and the `scrollTop` are read directly.
- **`run-tests.sh` writes `/tmp/tt-$page.err`, with no `$$` in it.** With iteration 30's
  worktree running its own suite concurrently, the console lines printed under a failure came
  from the *other* run, on another port. The `<title>` is per-process and was mine; the
  stderr tail was not. It cost ten minutes of thinking a green checkout was serving the wrong
  code.

## What stops it coming back

- **`tests/ui.html` (+13)** — the reproduction above, in the real day view. Two guards keep
  it honest: the card really was up and really had been read past its own window before the
  pause, and playback really was running when it was paused.
- **`tests/index.html` (+1)** — the episode-age answer as data rather than as prose: a log
  with no `floorEnd` and no `the-thoughts` entry still yields exactly one opening card.
- The five checks that failed split cleanly across the two halves of the fix — the card
  checks fail if `state.thought` comes back, the word and scroll checks fail if `state.word`
  does — so neither half can be reverted quietly.

## Left out

- **Nothing was done to `thoughtedKey`, `chartedKey` or `poppedBeatKey`.** 28 established the
  freshness machinery is innocent in this subsystem and it stayed that way: the fix is one
  function, and `poppedBeatKey` already carries the card index, so a resume that moves nothing
  correctly re-animates nothing.
- **Play at the very end of a day now waits before stopping.** Playback that runs out of
  episode stops where it stopped; press Play there and, with nothing left to read out, the
  transport holds `MIN_BEAT_MS` and stops again where it used to re-read the last line. It is
  in CLAUDE.md's "Still to build". Rewinding to the start of the beat would be `play()`
  moving the playhead, which is the whole thing that caused this bug.
- **`beatRemainingMs` still applies the floor to the remainder.** Resuming on the last word
  of a line waits three seconds rather than a moment. Threading the elapsed part of the tail
  through as well would be a second clock to keep honest, for under a second.
- **A resumed *ceremony* is not resumed.** A paused choosing keeps `state.animT` in view
  state and the ticker restarts from the clock, not from where the walk had got to; the beat
  is held for the whole animation again because it has no words. Nobody has reported it, and
  it is a different piece of machinery (`startAnim`, not the karaoke).
- **A paused card past the fold still shows only its window.** Same standing note as 29's and
  as the paused speech bubble's; the log panel beside it prints the thought in full.
- **The `/tmp/tt-$page.err` collision was left alone.** Adding `$$` to the name is a
  one-character fix in `run-tests.sh`, but iteration 30 is landing in that area of the tree
  and a diff to a shared script for a diagnostic file is not worth a merge conflict.
