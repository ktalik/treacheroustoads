# Iteration 9 — No blink

**Points covered:** milestone 2 point 10 — "Remove the transition blink/fade completely".

## The cause

`.stage-frame` carried `animation: stage-in .35s ease-out`, starting at `opacity: 0` and
6px low. That reads as a scene transition only if the stage is built once per scene. It
is not: `render()` rebuilds the entire player layout on **every beat**, so the animation
replayed on every line — the stage blinked from nothing and slid up, three or four times
a scene, all day.

Nothing was wrong with the animation. It was attached to a node with the wrong lifetime.

## Built

```
assets/styles.css   dropped @keyframes stage-in and the animation on .stage-frame
                    dropped @keyframes stage-progress; the playing bar is now static
tests/ui.html       block 4b: the stage must not animate itself in
```

- **`stage-progress` went too**, and this is slightly beyond the literal ask. It was a
  2px accent bar sweeping 0→100% over 3.2s under a playing stage — on a node rebuilt
  every 3-5 seconds, it never finished and restarted constantly, which is the same bug
  wearing a different hat. It is now the static line the sweep used to end on: same
  appearance at rest, no motion. Say so if the sweep was wanted.
- **`.iso-emotion-pop` stays.** That one is the beat, not the transition — the spec asks
  for it (1.16) and it is supposed to fire once per emotion.
- **`.pulse` on "generating…" stays.** It is a status indicator outside the stage.

## Tests

Three checks in `tests/ui.html`, against the real stylesheet in a real render:

- the stage has no entry animation (`animationName === 'none'`)
- the stage is fully opaque from the first frame
- nothing under `.stage` animates but the emotion pop — the count is in the label, so a
  reader can see whether it passed with something or with nothing

The third is the guard that matters: it catches any future animation attached to a
per-beat node, not just this one.

## Note

Point 9 ("Prompt placeholder \"floorNote\" has no value" at Arrival by boats) does not
reproduce against the current tree — there is one `player-action` call site and it passes
`floorNote`, and `tests/game.html` runs the boats phase through it. It looks like a stale
`agents.js` served from browser cache alongside the new `player-action.md`, from running
the app mid-edit during iteration 8. Worth a hard reload before treating it as open.
