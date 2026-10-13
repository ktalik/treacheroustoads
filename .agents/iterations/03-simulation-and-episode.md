# Iteration 3 — The simulation loop and the episode

**Points covered:** 14 (prompts as MD files), 9 (the step loop: move/talk/do_nothing,
rooms, personal logs, personal notes), 13 (players choose name and profession in the
boats), 7 (the Video Editor cuts batches into scenes), 3 (Play on an ungenerated day
asks, then generates and plays in parallel), 11 (log panel, highlighted and autoscrolled),
12 (speech bubbles), 18/19/21 (invisible rooms for Molly's planning, the editor's
decisions, and the raw LLM calls), and the step/batch/continuous controls of 10.

## Built

```
prompts/*.md          five parametrized prompts, referenced by name
src/prompts.js        loader + {{placeholder}} fill
src/sim/logs.js       the day log, personal slices, notes, invisible rooms
src/sim/agents.js     the four call shapes, each recorded in the call log
src/sim/engine.js     runDay(), an async generator over phases and steps
src/sim/session.js    pacing (step / phase / run), cancellation, cost estimate
src/sim/fakeModel.js  a scripted stand-in, so the loop can run for free
src/views/day.js      the player: stage, bubbles, transport, log panel, dialog
```

## Decisions

- **`runDay` is an async generator.** The UI pulls from it, so the same code serves "one
  step", "one phase" and "run to the end", and generation can be stopped between pulls.
  It is also what lets playback start on the first cut scenes while generation continues.
- **Every log entry carries its own `audience`, captured at append time.** A player's
  personal log is the entries they were present for; since people move, presence cannot
  be recomputed afterwards. This is what keeps one boat's conversation out of the other
  boat's context.
- **Invisible rooms are ordinary log entries with no audience.** Molly's planning, the
  editor's decisions and the LLM call log all live in the same list and are filtered at
  the edges, rather than living in three side-channels.
- **Rooms run concurrently, players within a room run in turn** — so each player hears the
  one before, while the two boats genuinely happen at the same time.
- **Speaking order is seeded per room and step**, so re-running a day is reproducible.
- **A scripted `fakeModel` mirrors every schema.** All three test suites run the full loop
  and the full UI without touching OpenRouter, so verification costs nothing. It is
  offered in the UI as "dry run" too.
- **The generate dialog states the call count before you agree.** A day is roughly
  `intros + phases x beats x players + host + editor` calls; the estimate is shown and
  falls to zero for a dry run.

## Left out

- **The Round Table vote is not implemented.** Point 9 lists move/talk/do_nothing and says
  more will come; nominations, the secret vote, the reveal at the exit door and removals
  are a later expansion. Consequently nobody is removed yet and day 2+ has no "who left
  last night" to reveal.
- **Toads are never assigned.** `player.role` is read (`Toad`/`Frog`, and the prompt briefs
  differ) but nothing sets it — that belongs with the Day 1 evening selection.
- Point 10's file persistence and resume: progress is saved to `localStorage` after every
  phase, not to disk.
- Points 5, 15, 16, 17, 22.

## Notes

- The owner put a real OpenRouter key in `.env` during this iteration. No live call has
  been made from here — every suite injects `fakeModel`. Generating a real day is the
  user's call and spends their money.
- A test asserted "the placeholder key reads as absent", which broke the moment a real key
  was added. Rewritten to assert the rule (`isPlaceholder`) rather than the file's current
  contents — machine-dependent state does not belong in an assertion.
