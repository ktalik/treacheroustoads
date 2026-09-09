# Iteration 28 — A thought that pops once

**Points covered:** `PROJECT.md` section 3 (Current bugs) point 6.

> **6.** When currently generating and playing in parallel, and a "reasoning" popup is played
> in the video player, the exact same popup keeps animating poping up when generation of the
> next item is is still in progress - make it not popup repeatedly, which is distracting.

## Built

```
src/views/day.js          advance() — `state.thought` is no longer cleared before the
                          playhead is known to move. Four lines, one of them deleted.
src/sim/fakeModel.js      setFakePace(ms) — a stand-in answer that takes time, so a dry
                          run can be in the state this bug lives in. Zero by default;
                          resetFakeModel() puts it back.
tests/ui.html             +4 checks — block 6d-3, the reproduction, kept as the regression
run-tests.sh              TT_BUDGET, defaulting to 90s of virtual time instead of 40
count-checks.sh           the same override, for the same reason
```

Checks: **1235 → 1239**, all six pages green.

## It was mechanism C, and the guard was innocent

The plan listed three candidates. It was the third: **`advance()`'s generation retry
re-enters the card**, and the plan was right that this is a playhead bug rather than an
animation bug. `thoughtedKey` / `freshCard` / `is-settled` were doing exactly what they were
written to do, on every render, throughout. The card was genuinely being entered again.

The whole of it is one line, and it had been sitting between the interlude block and the
question of where to go next since 2.41:

```js
const nextCard = state.thought === null ? 0 : state.thought + 1;
if (nextCard < cards.length) { …play the card…; return; }
state.thought = null;                 // ← here
const scene = currentScene();
…
} else if (state.generating) {
  playTimer = setTimeout(advance, 500);   // move nothing, come back in half a second
  return;
}
```

Reading it in order: the last card of the beat has played, so clear the card; then find the
next beat; then discover there isn't one yet and come back in 500ms. But `state.thought` has
already been cleared, so the retry recomputes `nextCard = 0`, walks straight back into card
zero, calls `render()` and `startKaraoke()`, and does it again 500ms after the last card
finishes, for as long as the next line takes to generate. On a beat with two cards the
entrance animation replays for real, because card 1's key is not card 0's. On a beat with
one card it replays whenever the wait ticker's once-a-second `render()` happens to land in
that 500ms window — the window in which `state.thought` is null and the speech bubble is
briefly back. Either way the karaoke starts over from word one, every cycle.

So the rule the fix rests on is not about animation at all: **state that says where the
playhead is may only be written where the playhead actually moves.** `state.thought` now sits
beside the `state.word = 0` at the bottom of `advance()`, on the single path that lands on
another beat. Both retries and the end-of-episode stop leave the playhead alone.

## The reproduction was most of the work

The brief said to reproduce it before changing anything, and that turned out to be the hard
half — because **a dry run has never once been in the state this bug lives in**. `fakeModel`
is `async` and awaits nothing, so every answer resolves on a microtask: a whole day generates
inside a single macrotask, and playback, which runs on `setTimeout`, does not get a turn until
generation has finished. Instrumenting `advance()` and dumping the console proved it flatly —
across a whole dry-run day of `tests/ui.html`, the "caught up with generation" branch fired
**zero** times. Generating and playing in parallel is something only a real run does.

`setFakePace(ms)` closes that gap: a stand-in answer that takes time. It is zero by default,
and zero means the `await` is not even reached, so no other test moved by a millisecond or a
call. It is the same shape as `createAgents({retryDelayMs})` — a knob whose only purpose is
that a test should not have to wait on the real thing — and it is the smallest thing that
makes "the day is generating while you watch it" reachable without a network.

With that, block 6d-3 drives the real day view through the real UI:

1. Generate **one phase**, at pace 0, so there is a session and something to play.
2. Walk the generation frontier forward one `Step` at a time, at 400ms a call, until the last
   beat of the episode is one that carries a card. (Which beat that is cannot be assumed: the
   frontier lands where the engine's buffered events run out, and after a phase boundary that
   is one scene past the closing line. The loop asks rather than guessing, and is bounded.)
3. Leave **one 9-second call outstanding** behind it, so generation is genuinely in flight,
   the wait ticker is running, and nothing can land while we watch.
4. Press Play and sample the card layer every 50ms.

**The observable is the karaoke, not the entrance.** A re-entry always sends `state.word` back
to zero; whether the *pop* replays depends on a one-card beat's luck with the wait ticker. So
the check that fails deterministically is "the lit word never goes backwards while one card is
up", with "no card is played a second time" beside it for the multi-card case. On the broken
code the sampled run reads `at=0,1,2` — and then `at=0,1,2` again 3.5 seconds later, on a card
that never left the screen.

Both guard checks are there so the block cannot pass vacuously: it asserts that a card really
was on screen with a call really outstanding.

## Two things that fell out of it

- **Playback that runs out of episode now stops on the card it was showing.** The same line
  used to drop it and put the beat's own speech bubble back underneath at the end of a day.
  Nobody reported that one; it is the same defect seen from the non-generating side, and
  leaving the reset in the terminal branch to preserve it would have been preserving a bug.
- **The virtual-time budget went 40s → 90s** (`TT_BUDGET` overrides it, in both scripts).
  `ui.html` now plays a beat and a card in real playback time. It is *virtual* time, so an
  idle page still finishes instantly; the thing to know is that a page cut off by the budget
  reports `NO TITLE` rather than a failure, which is how this was diagnosed twice.

## Not the same bug as 3.3

Section 3 point 3 — "when I pause on the internal thoughts popup and hit Play, it plays from
the previous line instead" — is the same subsystem and is **not** this. That one is `play()`'s
own `state.thought = null`, which is deliberate and documented ("play resumes on the *line*,
never in the middle of an interlude"). It is a decision to revisit, not a line that lost track
of itself, and it was left alone.

## Left out

- **No second guard, and no key was touched.** `thoughtedKey`, `chartedKey` and
  `poppedBeatKey` are all unchanged. The plan offered "a small set of keys already animated"
  as a possible shape; nothing needed it, because the freshness question was never the one
  being answered wrongly. The other four animations were not refactored speculatively.
- **The other two candidate mechanisms are still theoretically live.** A card list that
  reorders under a streaming log (B) would still confuse a playhead that indexes rather than
  identifies. It does not happen today — `thoughtsFor` only ever looks *backwards* from the
  beat, so entries arriving after it cannot move a card's position — but that is a property
  of `thoughts.js`, not something `day.js` enforces. Making `state.thought` hold `card.key`
  would close it, and would cost a lookup on every step.
- **The reproduction depends on the engine's event shape.** The hunt loop needs a frontier
  whose last beat carries a card, and it finds one by stepping; if the engine ever started
  emitting several beats per `Step` it would take more rounds, and past six the guard check
  fails loudly rather than the test passing quietly.
- **`setFakePace` is not exposed in the UI.** A "slow dry run" toggle on the generate dialog
  would make the parallel case reachable by hand, which is how this bug was found in the first
  place. That is a product decision, not this iteration's.
- **The 500ms retry is still a busy-wait.** `advance` reschedules itself twice a second while
  playback waits for generation, re-entering nothing now but still running. An event from the
  session would be cheaper; nothing is measurably wrong with the timer.
