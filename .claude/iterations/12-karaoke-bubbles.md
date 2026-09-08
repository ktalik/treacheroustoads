# Iteration 12 — Karaoke bubbles

**Points covered:** milestone 2 point 8 — "Not all text is visible in message bubbles of
the players and host. Highlight every word one by one, like in karaoke animations, and
scroll the lines when highlight jumps to them. (not continuously)"

Worth noting the point was **rewritten** between iterations 10 and 11. It used to read as a
plain "make the whole text visible"; the karaoke and the stepwise scroll are the spec's own
answer to how. Re-reading `PROJECT.md` rather than the remembered version is what caught it.

## Why text was disappearing

Two separate ceilings, both hit by the same long line:

1. `wrap()` cut at `BUBBLE_MAX_LINES = 2` and put an ellipsis on the end. Everything past
   about 68 characters was thrown away before it ever reached the SVG.
2. `beatDuration` capped at `BEAT_MS = 5200` however much was said, so even an untruncated
   line would not have had time to be read.

## Built

```
src/world/iso.js     wrap() stops truncating; the bubble is a scrolling window of words
assets/styles.css    .iso-bubble-word in three states
src/views/day.js     state.word, the karaoke ticker, beatDuration from the word count
```

- **The bubble is a two-line window over the whole speech.** Height still comes from
  `BUBBLE_MAX_LINES`, so `BUBBLE_HEADROOM` — and the stage's zoom with it — is unchanged.
- **Each word is a `<tspan>`** in one of three states: unspoken (muted), current (bold, in
  the speaker's own colour), spoken (plain). The spaces between them are real text nodes,
  because `text-anchor: middle` centres the line and would otherwise collapse them.
- **The window holds the current line at its bottom**, so the line before stays readable,
  and it moves by exactly one line when the highlight steps past it — never smoothly.
- **`speechWordCount()`** is the single place the player and the bubble agree on how many
  steps a line has.

## Decisions

- **The bubble repaints itself; the view does not re-render.** `speechBubble()` returns a
  node carrying `update(word)`, which redraws only the text group. A `render()` per word
  would rebuild the whole stage five times a second *and* restart the emotion pop with it —
  the badge is deliberately outside what `update` touches, and a test pins that down.
- **`state.word` lives in the view, not in the bubble.** During generation the player
  re-renders on every log entry, so the bubble is rebuilt mid-line; passing the current
  word in means it comes back where the highlight had got to instead of snapping to the
  start. Every place that changes the beat resets it.
- **The beat cap is gone.** `beatDuration` is now `words * WORD_MS + 900` with the
  `MIN_BEAT_MS` floor and no ceiling: a line lasts as long as it takes to read out, which
  is the other half of "always include entire text". At 260ms a word (~230wpm) a typical
  two-sentence line runs 4–6s, much as before; a long one now takes the time it needs.
- **A wordless beat keeps the floor it had.** A move, a face or a silence has no bubble to
  read, so it stays at `MIN_BEAT_MS` rather than getting quicker — a pacing change nobody
  asked for.
- **Width is measured across the whole speech**, not the visible lines, so the box does not
  jitter as it scrolls.
- **Pausing holds the highlight.** `word` is passed whether playing or not, so stopping
  mid-sentence leaves the window and the highlight where they were rather than jumping back
  to the top.

## Left as is

A **paused** line longer than the window still shows only two lines of itself. The karaoke
makes the whole line readable while playing, and the log panel has the full text; growing
the bubble on pause would change the stage's zoom mid-scene. Noted in CLAUDE.md.

## Tests

`sh run-tests.sh` — all six pages pass.

- **index** — 18 checks driving `speechBubble` at chosen word indices: nothing is truncated
  and every word of a long line is reachable; the window never exceeds `BUBBLE_MAX_LINES`
  and a long speech is no taller than a two-line one; exactly one word is current at every
  index, words before it are marked said and words after are not; the highlighted word is
  always inside the window; the top line advances by exactly one line and only when it has
  to; `update()` repaints without replacing the box, and leaves the emotion badge alone.
- **ui** — during real playback the bubble is built of separate words, exactly one is lit,
  the highlight is observed *moving* along the line, and no more than two lines are ever on
  screen at once.

Checked by eye too: rendering one long line at words 0, 5, 12, 20 and last showed the
window scrolling at the right moments with the box a constant size.
