# Iteration 7 — The uncut episode streams

**Points covered:** milestone 2 point 3 — with the Video Editor disabled, the player plays
the next lines of the day log as soon as they exist, instead of waiting for the phase.

A single-point iteration because the change is narrow but sits on the seam every other
milestone 2 point touches: how the engine hands beats to the player. Getting the cadence
right first means 2.1 (per-line transport) and 2.5 (actions per phase) have something to
step through.

## The problem

`runDay` piled every visible beat into `pending` and only turned it into scenes at the end
of the phase. That is exactly right when there is a Video Editor — the phase *is* the batch
the editor is given, and the cut cannot exist before the batch does. With no editor there
was nothing to wait for and the code waited anyway: the log panel filled up line by line
while the stage sat on the previous phase, and a day generated one step at a time showed
nothing at all until a whole phase had gone by.

## Built

```
src/sim/engine.js       uncutCut(): the cut as a stream; drainEntries cuts as it drains
src/sim/session.js      step() stops on `scenes` too, so a step is always playable
src/views/day.js        the three lines of copy that promised the editor
tests/game.html         a live lag watcher, and the editor run as the contrast
tests/ui.html           block 13: an editor-off day in the real player
```

- **`uncutCut(phase)` replaces `passthroughScenes` as the working cut.** `add(entries)`
  returns only the shots it had to *open*; a beat that belongs to the shot already open is
  pushed into it in place. `passthroughScenes` still exists, defined in terms of it, because
  it is the shape a whole phase should produce — the tests assert the streamed shots match
  it exactly, phase by phase, so the episode a stored day replays is unchanged.
- **`drainEntries` does the cutting.** With an editor it accumulates into `pending` as
  before; without one it feeds the phase's cut and yields a `scenes` event for whatever
  opened. The phase-end block is now editor-only, apart from the "Uncut" line it writes in
  the editing room for the record.
- **`session.step()` stops on `scenes` as well as `entry`.** Otherwise stepping wrote a
  line the player was not yet allowed to show — the same bug one drain smaller.

## Decisions

- **The shot handed over is the shot that keeps growing.** No `scenes` event is emitted
  when a beat merely extends the open shot, because the view already holds that object and
  re-reads `scene.beats` on every frame. The alternative — a new shot per drain — would
  have worked too, but it would have fragmented the episode into one-beat scenes and made
  `⏮ / ⏭` useless before 2.1 even gets to add per-line buttons.
- **Entries are still yielded before the shot they belong to.** The player rebuilds the
  field from the log (`itemsUpTo`), so a scene arriving ahead of its lines would stage an
  empty field. That ordering is why `step()` needed widening rather than the event order
  being flipped.
- **`sceneCount` moves as shots open.** It used to be incremented once per phase, just
  before the checkpoint. Left alone, a resume would have rewound the episode to before
  shots that were already on camera. The cut is reset at every phase boundary for the same
  reason: a completed phase's last shot must never be extended afterwards.
- **The lag is measured, not asserted by eye.** `tests/game.html` runs a watcher that
  compares visible lines written against beats on camera *while the day runs* — a trace
  read afterwards shows no lag at all, because the shots have since grown. The same day
  with an editor is the contrast: it catches up 0 times against 29, and its worst lag is
  larger. Without the contrast the check would pass on the old code too.

## What this does not do

A drain, not a line, is still the unit. The step loop runs its rooms concurrently and
drains once every room has finished the step, so six model calls can pass before anything
appears — the worst observed lag is 10 lines against a 13-line phase. The episode is now
level with the log; making the log itself move per line is 2.5, which replaces the step
loop with one action at a time.

## Tests

`sh run-tests.sh` — all six pages pass. New checks:

- shots arrive during a phase, not only at its end
- the episode catches up 29 times, not once per phase (8)
- the episode never waits for a whole phase (worst lag 10, biggest phase 13)
- a shot handed over early keeps growing afterwards
- streamed shots match the shape of a whole-phase cut
- every checkpoint counts the shots opened before it
- with an editor the episode catches up once per phase at best (0 vs 29)
- with an editor a whole phase waits
- (ui) the dialog promises the first line rather than the first cut, one phase with no
  editor still produces shots, and the checkpoint agrees with them
