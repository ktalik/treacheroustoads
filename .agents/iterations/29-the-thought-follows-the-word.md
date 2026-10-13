# Iteration 29 — The thought follows the word

**Points covered:** `PROJECT.md` section 3 (Current bugs) point 2.

> **2.** The "karaoked" text in the internal thoughts popup is not scrolling.

## Built

```
src/world/thoughts.js     lineScroll() — the arithmetic, pure and exported;
                          followWord() — the one layout read that applies it;
                          paint() ends by following the lit word, and the card
                          gained node.follow() for the post-mount case
src/views/day.js          followThought() — one line at the tail of render(),
                          beside restoreDetailScroll() and for the same reason
assets/styles.css         .thought-text is position: relative, and says why
tests/index.html          +11 checks — lineScroll as arithmetic, no layout
tests/ui.html             +13 checks — the real card in the real player, read
                          out word by word, plus the short-card case
```

Checks: **1307 → 1331**, all six pages green. No call count moved: nothing here touches
generation.

## It was one half, not two — and the plan's second hypothesis is false

The brief was to confirm before fixing that `paint()` empties the scroll container on every
word and so resets `scrollTop` to 0. **It does not.** A probe against the real card in the
real stylesheet, mounted and hand-scrolled to 120px:

```
after a hand scroll:        scrollTop=120
after node.update(3):       scrollTop=120        ← survived the whole rebuild
frame 1..4, one real layout+paint between each:  120, 120, 120, 120
```

The reason is that `paint` empties and refills in **one synchronous block with no layout
read in between**, and Blink clamps `scrollTop` lazily, at layout. By the time layout runs
the content is all back, the old offset is still valid, and nothing is clamped. Forcing a
layout in the middle of the rebuild shows the hazard is real in principle and simply never
reached:

```
again, hand scroll:         scrollTop=120
after removing one child:   scrollTop=81         ← forced layout, clamped
after emptying it entirely: scrollTop=0
```

So the bug had exactly one cause: **`.thought-text` has been a 190px scroll box since 2.41
and nothing ever scrolled it.** A thought longer than about five lines was lit word by word
past the bottom edge, where nobody could see it.

The plan's *design* survives the hypothesis being wrong, for a different reason it also
gave: the card is a **fresh node on every render**, and a fresh node's `scrollTop` is 0.
The stage is rebuilt on every beat and the wait ticker renders once a second while
generating, so there was never anywhere to remember an offset. Derived from the lit word, it
comes back right every frame — the same argument as `state.word` living in the view and the
bubble redrawing itself wherever the highlight had got to.

## 2.8's rule, in the second renderer that has one

`lineScroll({wordTop, wordHeight, clientHeight, scrollHeight, lineHeight})` is pure, takes
five numbers and returns a `scrollTop`. The three parts of the rule are the speech bubble's
verbatim — the window is fixed and the text scrolls; it scrolls **by whole lines**, and only
once the lit word has left the window; **no smooth scroll**, because an animated one would
still be moving when the next word lands, five times a second. Two rules are its own:

- **A thought that fits never moves.** `scrollHeight <= clientHeight` is the whole test and
  it returns 0. Most thoughts are two lines long and a jump on one of those would have been
  worse than the bug.
- **The lit line is held at the bottom of the window**, as the bubble holds its current
  line, so the line before it stays readable. In practice it lands a little short of flush:
  190px over a 39.3px line is 4.83 lines, and you cannot have both whole-line offsets and a
  flush bottom when the window is not a whole number of lines. What you get is the lit line
  fourth of five with a sliver of the next one under it, which reads better than flush would
  — see the screenshot below.

Measured over the eleven-line thought the test uses, the sequence is one line-step at a
time, monotonic, never backwards:

```
0 ×26, 39 ×10, 79 ×8, 118 ×7, 157 ×8, 197 ×6, 236 ×8, 242 ×3
```

`242` is `scrollHeight - clientHeight` — the clamp, and the one answer that is deliberately
not a multiple of the line height, because the end of the text cannot be brought any
further up.

## The rects were a trap, and only the screenshot arithmetic caught it

The first implementation measured the lit word with `getBoundingClientRect`, which is what
the log panel's own re-centring does. Every word came back one line late, and the probe's
diagnostics said why:

```
boxTop=239.51 boxBottom=418.11   → height 178.6
clientHeight=190                 → 178.6 / 190 = 0.94
```

**A rect is in screen pixels; `scrollTop`, `clientHeight` and `scrollHeight` are in layout
pixels.** `.thought-card` animates `thought-in` from `scale(.94)`, so for the first 320ms of
every card the two units differ by exactly that factor and the mixed arithmetic is wrong.
Rects also disagree by the same factor with the *scroll* you add back to them, so it does
not cancel.

`offsetTop` is a layout offset, is unaffected by the scroll, and is unaffected by an
ancestor's transform — so that is what `followWord` reads. Its one cost is that offsets are
measured from the `offsetParent`, and an unpositioned `<p>` is not one: a word's
`offsetParent` was `.thought-card`, and every offset was taken from the wrong box.
`.thought-text` is `position: relative` now, and the stylesheet says that it is load-bearing
rather than decoration.

## `paint` cannot do it alone, and `render` is where the other half goes

`paint` ends by calling `followWord`, so the karaoke drags the window along with it. But the
**first** paint of every card happens at construction, off-document, where there is no
layout to measure and `clientHeight` is 0 — and every render builds a new card that way
before mounting it. While playing that self-heals within one word; **paused it does not**,
and a wait-ticker frame, an expanded log row or the pause itself would have thrown the
reader back to line one of a thought lit six lines down.

So the card exposes `node.follow()` and `render()` calls `followThought()` at its tail,
immediately after `restoreDetailScroll()` — the same shape, the same position and the same
reason as 2.26's fix one level down. That is what the "a render that did not move the
playhead leaves the thought where it was" check is for.

## What stops it coming back

- **`tests/index.html` (+11)** holds the arithmetic: a thought that fits never moves; nothing
  moves while the word is in the window; the word after the fold scrolls exactly one line and
  then a line at a time; every answer is a whole number of lines up to the clamp; the same
  word always gives the same answer, so stepping backwards comes back up on its own; an
  unmeasured box stays at the top rather than being guessed at; and the answer is never
  negative and never past the scrollable room. Pure numbers, which is why it belongs on the
  page that carries no app stylesheet.
- **`tests/ui.html` (+13)** is the check that would have caught the bug: the real card in the
  real player, an eleven-line thought in a five-line window, read out word by word, with the
  lit word's box asserted to be inside the text box's visible band **at every one of its 76
  words**. Beside it: the window really did have to move, it moves by whole lines, it never
  moves backwards, one karaoke step never moves it more than one line, real playback scrolls
  it with nobody driving it, a render that does not move the playhead leaves it alone, and a
  thought that fits is never scrolled at all. Two guards keep it from passing vacuously —
  the box really is `overflow-y: auto`, and the thought really is longer than it.
- **Commenting the two calls out fails exactly four of them**, and they are the four about
  scrolling. Checked, not assumed.

## 4.8 is visible and does not make it jittery

Section 4 item 8 — the bold highlight being wider than the unbolded word, so lighting a word
reflows the paragraph — is out of scope and does show here. It does **not** make the
scrolling jittery, and this was measured rather than eyeballed: across all 76 words the
window never once moved backwards, and never moved by more than one line in a step, both of
which are now checks. The reflow moves words *within* a line and occasionally moves a break;
it never moved a break far enough to put the lit word on a different line than the scroll had
just been computed for. 3.2 can be judged fixed without touching 4.8.

What the reflow does do is nudge the *unlit* words a pixel or two sideways as the highlight
passes, which is the complaint 4.8 already describes and is unchanged by this work.

## The screenshot

At 1536×760, mid-thought, in the real player: the scrollbar thumb about a third down, the
top line reading "something to hide would do. I should", the lit word **has** white and bold
on the fourth of five visible lines, one line of context under it. The card's own height and
the frog beside it never move — the window is fixed, which is the whole point of doing it
this way rather than growing the card.

## Left out

- **4.7 and 4.8 both untouched.** A larger card needs less scrolling and a constant-width
  font would stop the reflow, and both are Konrad's design calls rather than this bug's.
  Nothing here would need undoing for either: `lineScroll` reads the box's own measurements,
  so a bigger card or a different font changes the numbers and not the code.
- **A hand scroll is still overridden by the next word.** The karaoke owns the position now,
  so dragging the card's scrollbar while it is playing lasts until the next word lands. That
  is arguably correct — the box is following the reader's eye, not the reader's mouse — but
  it is a decision, not an accident, and a "the viewer has taken over" flag would be the way
  to change it.
- **A paused card past the fold shows where the highlight is, not the whole thought.** That
  is the point of a window, and it is the same standing note as the paused speech bubble's.
  The log panel beside it still prints the thought in full.
- **`lineHeightOf` reads computed style on every word.** One `getComputedStyle` five times a
  second, next to a layout read that was already being forced. Caching it per card was
  written and then removed: it made `followWord` stateful for no measurable gain.
- **`overflow-y: auto` computes `overflow-x` to `auto` too**, which is the trap 2.25 wrote
  down for the dialog. `.thought-text` has always had it and a single unbreakable token in a
  thought could still grow a horizontal scrollbar, eating a line of the window. Not seen, not
  fixed; `overflow-wrap: anywhere` is the one-line answer if it ever shows.
- **Nothing was done about `paint` rebuilding every span.** It is not the bug — proven above —
  and only toggling classes instead would not avoid the bold reflow, which is the actual cost
  of repainting. It stays the simple thing.
