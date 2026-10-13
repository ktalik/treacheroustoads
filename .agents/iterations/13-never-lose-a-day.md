# Iteration 13 — Never lose a day by accident

**Points covered:** milestone 2 points 16 (a day was regenerated whole by accident),
12 (keep the selected line), 13 and 15 (the log jumps when it should not).

All four live in the regenerate flow and the log panel — one seam. 16 is data loss the
owner hit twice and asked for strong tests against, so it set the shape of the iteration.

## Built

```
src/sim/checkpoint.js   checkpointForEntry keeps the selected line (2.12)
src/views/day.js        dayHasContent / generatedLines / confirmDiscardDay
                        openNoRestartPointDialog; honest headings; followLog
assets/styles.css       .btn-danger is red at rest
```

## Point 16 — the chain that lost a day

Reproduced from the report without needing the owner's Season 3 data. Three bugs
compound, and each one is individually defensible:

1. `openRegenerateDialog` did `if (!from) return openGenerateDialog()`. With no checkpoint
   at or before the selected line, "regenerate from here" **silently became** "regenerate
   everything" — same click, no warning.
2. `openGenerateDialog` decided what to say from `state.checkpoint`, which stays `null`
   until the *first phase completes*. A day with lines but no finished phase therefore
   announced "Day 1 has not been generated" — exactly what the owner saw with two lines on
   the record.
3. Its primary button then discarded the day with no confirmation at all.

The fixes, in the order they matter:

- **`dayHasContent()`** answers "is there anything to lose?" from entries and scenes, never
  from the checkpoint. The status pill uses it too, so a day with lines can no longer show
  "Not generated" — it reads "Part-generated — 2 line(s)".
- **`confirmDiscardDay()`** is a single gate that every clearing path goes through, naming
  the line count and pointing at Regenerate as the way to keep them. Start over, "Whole day
  instead", and *both* buttons of the generate dialog when there is no resume point.
- **`openNoRestartPointDialog()`** replaces the silent redirect. It says there is no
  snapshot at or before this line, why, and offers carrying on when a resume point exists.
- **The primary button renames itself** to "Discard and regenerate" and turns red when the
  day has content, instead of reading "Generate and play".
- **`.btn-danger` is red at rest**, not only on hover. The button that wiped the day looked
  like every other button on the dialog.

## Point 12 — the selected line survives

`checkpointForEntry` took the latest checkpoint with `nextId <= target`, which restores the
log to *before* that line — so the line the user picked was itself remade. It now takes
`nextId <= target + 1`, keeping the selected line and starting again with the next.

Honest limit: the engine can only restart on a completed action. When the selected line
sits mid-action there is no snapshot exactly after it, so the rewind lands on the boundary
before and a few beats above are remade. The dialog already said so; the tests now target a
line that *is* on a boundary, which is the case the point is about.

## Points 13 and 15 — one bug, two symptoms

`renderLogPanel` re-centred on `.is-current` in a `queueMicrotask` on **every** render.
That was load-bearing, not decoration: the list is rebuilt each render and starts at the
top, so without it the panel always jumped to the top anyway.

Now the offset lives in `state.logScroll` — recorded on scroll, restored on every render —
and re-centring happens only when `followLog` is set. Three things set it: playback's
`advance()`, `goToScene()` and `stepLine()`. So:

- expanding an LLM CALLS row re-renders and the list stays put (2.15),
- starting generation, which resets the cursor to the first line, no longer drags the log
  to the top of the day (2.13),
- clicking a line, stepping a line, and playback still bring the log to the playhead.

## Tests

`sh run-tests.sh` — all six pass.

- **ui, block 4f — the strong test asked for.** Builds the exact reported state (two lines,
  no checkpoint at all), stubs `window.confirm` to refuse, and walks every route out of the
  day view that can clear a day: Regenerate → "Start the day again", the whole-day dialog's
  "Discard and regenerate", and its "One phase". After each it asserts the log still holds
  two entries and one scene. It also asserts the dialogs never claim the day is
  ungenerated, that the destructive buttons carry `btn-danger`, and that accepting the
  first warning only *opens* the next dialog rather than destroying anything.
- **ui, block 4g** — the log list is parked mid-scroll; expanding a hidden-room row leaves
  it within 4px of where it was, and clicking a line still brings the log to it. The block
  injects a height for the list, because four day views stacked in one test page are not
  bounded the way the real fixed-height player is.
- **storage** — `checkpointForEntry` never returns a checkpoint that would drop the line;
  a line sitting exactly on a boundary resolves to that boundary; the end-to-end rewind now
  targets a boundary line and asserts the line is still there afterwards. Plus null cases.

## Notes

Two test traps worth remembering. `document.body.textContent` includes the inline
`<script>` source, so asserting a phrase is *absent* from the page matches the test's own
code — scope such checks to the dialogs. And `.player-page .log-list` sets `height: 100%`,
so a test stylesheet needs matching specificity to bound it.
