# Resuming a stopped run

> Moved verbatim from `CLAUDE.md`, now `AGENTS.md` (source line ranges: 3660-3746). Section numbers such as "2.33" or "section 9" cite `PROJECT.md`; "above"/"below" may point into another file in this folder — see the index in `AGENTS.md`.

### Resuming a stopped run

There are **two units of resume** (`src/sim/checkpoint.js`), and they are not alternatives.

**A phase** is where the editor gets its batch, where scenes are written, and where every
state change — roles, removals, the sealed envelope — has either happened completely or
not at all. That is what "carry on generating" comes back to.

**One action of the floor loop** is the finer grain, added for 2.2: "regenerate from this
line" would be a lie if it silently restarted the whole phase. The loop snapshots after
every action it completes, and `checkpointForEntry()` finds the last one at or before a
given entry id. Four things this rests on:

- **Checkpoints carry a `scope`.** `session.phase()` and the view's save-on-checkpoint both
  key off `scope !== 'action'` — writing the whole day log after every line would make
  generation crawl. Action checkpoints are collected in memory and written out with the
  next phase boundary, in `day.checkpoints`.
- **Ceremonies emit none.** A line inside a Round Table falls back to the last action
  before the ceremony, so the whole vote is replayed — the only correct thing to do with a
  tally that has already been counted. The dialog says so when the rewind lands earlier
  than the line the user picked.
- **A mid-phase resume must not replay the phase's opening.** `resumingMidPhase` in
  `runDay` skips the header, the overnight removal, Molly's plan and her judging of the
  competition, the equipment, the introductions and her host turn — all of which are
  already in the log — and leaves occupancy as the checkpoint restored it rather than
  putting everyone back at the door. It is an **opening**-only guard: the phase's epilogue
  (the ceremonies, and the equipment going back on the field) has *not* happened yet at a
  mid-phase checkpoint and must still run. Idempotence, not a flag, is what keeps a replay
  honest there.
- **A checkpoint names its leg as well** (5.9). `legIndex` sits beside `actionsDone`, which
  since 5.9 counts the actions of that **leg** rather than of the whole phase. Eight phases
  out of nine have exactly one leg, so both are the numbers they have always been and a day
  on disk resumes unchanged; `restoreDay` reads `legIndex ?? 0`. The case nothing in the file
  can answer is a day that stopped *inside* an arrival before 5.9: its `actionsDone` was
  counted across both boats and it comes back at boat one with a number that belongs to the
  pair. The introductions are guarded on the log rather than on the resume flag, so the worst
  that costs is some small talk played twice.
- **A checkpoint names its phase, and the name wins** (2.31). `snapshotDay` stores
  `phaseId` beside `phaseIndex`, and `restoreDay` resolves the id first, falling back to
  the index when it is absent or names a phase the schedule no longer has. An index is only
  meaningful against the schedule it was written against, and the schedule grows — 2.31
  inserted a phase in the middle of it. `phaseId` is null at the end of a day, where the
  index deliberately points one past the last phase. **This does not repair days saved
  before the field existed**: those have no id and still resume by index, so a Season 3 day
  that stopped after the competition comes back one phase to the left. Nothing in the file
  could say otherwise.
- **A rewind can land inside a shot.** With no editor a shot is a stream that keeps growing
  (2.3), so `restoreDay` trims each surviving scene's beats to entries below the
  checkpoint's `nextId`, and `uncutCut(phase, startIndex)` numbers new shots past the ones
  the phase already kept.
- **The selected line is kept, not remade** (2.12). `checkpointForEntry` takes the latest
  checkpoint with `nextId <= target + 1`, so generation carries on from the line *after*
  the one the user pointed at. When no snapshot sits exactly there — the line is mid-action
  — it lands on the boundary before and the dialog says so.
- **Regenerating uses the terms the day was generated on**, not the default (2.45). The
  Regenerate dialog has no actions-per-phase field of its own, and it took
  `DEFAULT_ACTIONS_PER_PHASE`: remaking half a day at ten actions a phase when the first
  half was generated at four leaves it denser after the cut than before it. It reads
  `state.lastActionsPerPhase` now, which is what **Try again** (2.11) already resumed on.
  A fresh mount has not generated anything, so a day reopened from disk still falls back to
  the default — nothing on the day records what it was made with.
- **After a rewind the playhead lands on the last surviving line** (3.8), which is
  `lastLinePosition()` in `day.js` and is the one thing `startGeneration` does differently
  when it is handed a `from`. It used to end *every* run — a rewind included — with
  `state.beat = 0` and the cursor clamped to `scenes.length - 1`, so the playhead went to
  the **top** of whatever shot the trim left; with no editor that is a whole room's worth of
  talk, and where the trim left the last shot in the phase before it read as the player
  jumping back a phase, which is exactly how it was reported. The rule is one sentence: the
  last line the episode still holds is where generation carries on, so the new lines arrive
  directly under the playhead. `followLog` is set, because this is a deliberate move like
  `goToScene` and `stepLine`. **The plain-generate and resume paths are untouched** and
  still start where they started.

  **This is not the same thing as the rewind landing earlier than the picked line**, and the
  two are easy to conflate. That is the bullet above — 2.12's limitation, announced by the
  dialog — and it is unchanged: a snapshot only lands between rounds, so a line mid-round
  still rewinds to the boundary before it. What 3.8 fixes is where the playhead goes
  *afterwards*, which was wrong in the exact case too.
- **Regenerating from a day's ending line re-runs the ending and nothing else** (section 21
  point 2, iteration 72). The ending writes its line straight after the Toads Meeting's phase
  checkpoint, whose `nextId` *is* that line's id, and nothing snapshots between the line and the
  end of the day; so `checkpointForEntry` lands on the meeting's boundary (the dialog's "a
  little before this line" — nothing above the line is remade), `restoreDay` puts the season
  back as the meeting left it, sealed name included, and `runDay` starts at the ending phase.
  That phase asks no model anything (no header, no floor loop, no host turn; the finale skips
  the editor as well), so the dialog quotes "Between 0 and 0 model calls". **That number
  cannot tell the finale from the stair on a day with no editor** — both cost nothing — so the
  dialog also says in words which the rewind will write ("Tonight's envelope gives the Toads
  the castle…" / "…does not end the season…"), asked with `decisiveNight` of the restart
  checkpoint's own cast and sealed name, never of the season as the day left it. This is how a day
  generated before the finale existed gets it: the code decides the ending, the log keeps
  everything else. Proven on a day made by the previous commit's own code (the iteration
  record) and kept in `tests/ui.html`.
- **On a day the Round Table won, a restart point after the vote moves back to the vote**
  (section 21 point 3, iteration 73). Such a day ends at the table, so a restart point inside
  its evening or its meeting — any line picked after the vote on a day generated before the
  rule, or a run stopped mid-evening — would keep part of an evening the rules no longer play,
  with the finale after a conversation cut off mid-sentence. `tableLanding(checkpoints, from,
  dayNumber)` in `checkpoint.js` therefore replaces a restart point whose own cast says the table
  already won (`wonAtTheTable` of `from.players`) with the **first** checkpoint that says so —
  the vote's phase checkpoint, named for `evening` — and the Regenerate dialog says so in words
  ("Everything after the Round Table's vote is discarded…", "…the restart point is the end of
  the Round Table…") and asks the estimate about that checkpoint (`at: from`). Everything after
  the vote asks no model anything, so it quotes "Between 0 and 0" with or without an editor.
  The engine needs nothing for it: resumed at the vote's checkpoint, its cast already says the
  table won, so `runDay` skips the same phases (`tests/sim.html` resumes there and gets the
  same finale, id for id). A plain "carry on" from a run stopped *inside* such an evening is
  not snapped (it resumes mid-phase, the engine skips the rest, and the kept half stays); only
  a day made by old code can be in that state, and Regenerate is the way out of it.
- **A resumed session must not re-announce the day it was handed.** `session.seen` is
  seeded from `log.entries`, the same way the engine seeds `emitted`. `flushUnseen()` — the
  safety net that gets a failed call's own explanation onto the screen — forwards every
  entry the view has not been handed, so with an empty `seen` a resume counted the *whole
  day so far* as unflushed: the first failure, or the user pressing Stop, appended a second
  copy of everything from the arrival by boats onwards underneath the phase just generated.
  It only ever showed in `state.entries` (the saved log stays clean), but that is what the
  log panel, the personal logs and the item reconstruction all read.


