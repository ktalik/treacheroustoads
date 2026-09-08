# Iteration 10 — Lines, and rewinding to one

**Points covered:** milestone 2 points 1 (per-line transport buttons) and 2 (Regenerate
means "from the selected line" once a day exists).

Taken together because point 2's button sits in the row point 1 builds, and because both
turn on the same question the player could not previously answer: *which line is the user
pointing at?*

## Built

```
src/sim/checkpoint.js   actionsDone; checkpointForEntry(); trimScenes() for a straddled shot
src/sim/engine.js       startAction/startShots; resumingMidPhase skips a phase's opening
                        a per-action checkpoint, tagged scope: 'action'
src/sim/session.js      createSession({from}); phase() ignores action checkpoints
src/store.js            day.checkpoints persists
src/storage/vault.js    checkpoints in the episode file
src/views/day.js        stepLine/hasLine/currentBeat; the new transport; the regen dialog
assets/styles.css       .quoted-line, .btn-line
```

## Point 1 — the transport

`[⏮ prev scene] [◀ prev line] [▶ Play] [▶ next line] [⏭ next scene] [Regenerate]`, in the
order the spec asks for. `stepLine(delta)` walks across scene boundaries rather than
stopping at them, clamps at both ends of the day, and the position readout now names both
(`scene 3 / 12 · line 2 / 7`).

This mattered more after 2.3 than before it: with no editor a scene is a whole room's
worth of talk, so "next scene" could skip a dozen lines.

## Point 2 — regenerating from a line

The hard part is that the engine could only restart at a **phase boundary**. Restarting
the whole phase would have discarded lines *before* the one the user picked, which is the
opposite of "removing data that is already in the future".

So the floor loop now snapshots after **every action**, and `checkpointForEntry()` picks
the last snapshot at or before the chosen line. The session takes that checkpoint as
`from`, rewinds, and runs on.

## Decisions

- **Checkpoints carry a `scope`.** An action checkpoint must not stop "generate one phase"
  and must not trigger a save — writing the whole day log after every line would make
  generation crawl. So `session.phase()` filters on `scope !== 'action'`, and the view
  collects action checkpoints in memory and writes them out with the next phase boundary.
  The write *frequency* is unchanged; only the day file is bigger.
- **A mid-phase resume skips the phase's opening.** `resumingMidPhase` guards six blocks —
  the header, the overnight removal, Molly's competition plan, the equipment layout, the
  boat introductions and her host turn — all of which are already in the log. It also
  leaves occupancy as the checkpoint restored it, instead of putting everyone back where
  the phase started; people have already moved.
- **Ceremonies emit no checkpoints**, so a line inside a Round Table rewinds to the last
  action before it and the whole vote replays. That is the only correct thing to do with a
  tally that has been counted — and the dialog says so rather than quietly doing it.
- **A rewind can land inside a shot.** Since 2.3 an uncut shot is a stream that keeps
  growing, so slicing the scene list to `sceneCount` was not enough: the last surviving
  shot could still hold beats from the future. `restoreDay` now trims each scene's beats
  to entries below the checkpoint's `nextId` and drops any left empty, and
  `uncutCut(phase, startIndex)` numbers new shots past the ones the phase already kept, so
  no two shots answer to the same id.
- **The dialog is honest about landing early.** When the nearest checkpoint is not exactly
  the chosen line, it says the few beats just above are remade too. Silently regenerating
  more than the user pointed at is the failure mode worth spending a sentence on.
- **"Whole day instead" is still one click away**, and Regenerate still opens the old
  whole-day dialog when there is no line to point at — a day that was never generated, or
  a line older than every snapshot.

## Tests

`sh run-tests.sh` — all six pages pass.

- **storage** — a full day, then a rewind to a line at 60% of it: the checkpoint found is
  at or before the line *and* is the closest one; everything before is kept byte-for-byte;
  the episode is trimmed so no beat outlives the log; a halved shot keeps `logIds` in step
  with `beats`; the run finishes; no entry id is reissued; and the three things a replayed
  opening would duplicate — the phase header, the introductions, the equipment — each
  appear exactly once.
- **ui** — the button row in the specified order with Regenerate after it; the position
  naming scene and line; stepping one line forward and back landing on the same log row;
  clamping at the first line with the button disabled; a step crossing into the next
  scene; then the whole regenerate flow driven for real, ending with a generated day whose
  scene ids are unique and every beat still backed by a log entry.

## Note

An earlier attempt to apply the six `resumingMidPhase` guards with `perl -0pi` corrupted
`engine.js`, prepending two lines and displacing the module header. Repaired by hand. The
existing CLAUDE.md warning is about heredocs eating backslashes; the lesson here is
narrower and worth remembering — multi-line `perl -0` substitutions against this codebase
are not worth the keystrokes over the Edit tool.
