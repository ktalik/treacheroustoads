# Iteration 6 — Things, places, and files

**Points covered:** the last four of milestone 1 —
5 (copy a season configuration),
10 (the rest of it: logs and the episode to files, resume from disk on restart),
15 (locations as vector structures of walls and objects, referenced in the logs and the
episode),
17 (pick up, put down and use items during competitions).

The Pond Shield is finally awarded, which closes the gap iteration 4 left open.

## Built

```
src/world/items.js       the closed catalogue of portable item kinds, and where they lie
src/world/locations.js   rewritten: walls + objects, each with an id, a kind and a name
src/world/iso.js         wall(), fern(), item(), itemLabel() — twelve new item glyphs
src/world/stage.js       walls and items on stage; the beat's objects highlighted
src/sim/checkpoint.js    snapshot / restore, and the log rebuilt from what was stored
src/storage/files.js     File System Access store, an IndexedDB-kept handle, memoryStore
src/storage/vault.js     the on-disk layout, and reading a whole vault back
tests/storage.html       33 checks: files, checkpoints, and a stop-reload-resume run
run-tests.sh             dumps every page headlessly and prints one line each
```

- **A location is now a structure** (1.15). Walls are polylines with a height; objects are
  furniture, plants, decoration and doors, each with a stable id and a name. Every phase
  header names the room's contents in its payload, players are told what is in the room
  with them, and a beat that handles something carries `objectIds` all the way into the
  episode, where the stage picks it out.
- **Competitions have equipment** (1.17). Molly's morning plan is structured now: a title,
  the plan, the hint she teases at the greeting, two to five props, and whether The Pond
  Shield is hidden in one of them. The props go on the field at 10:00 and players can
  `pick_up`, `put_down` and `use` them — offered only in that phase, and only while there
  is something to act on.
- **The Pond Shield is awarded.** It is hidden inside one of the props; whoever opens that
  one finds it. The find is logged with an explicit audience of exactly one person,
  because the rules let the finder tell nobody. It still absorbs one night and is spent.
- **Everything can live in files** (1.10). Pick a folder once and seasons, day logs and
  episodes are written as real JSON — `index.json`, `seasons/<id>/season.json`, and two
  files per day. The handle is kept in IndexedDB, so a later visit reconnects silently and
  reads the folder back.
- **A stopped run carries on.** The engine takes a checkpoint at every phase boundary. A
  part-generated day says how far it got, on the season page and in the player, and the
  dialog offers to carry on from there or to start over.
- **A configuration can be copied** (1.5). The Copy button opens the configuration screen
  with the line-up already in it — the point of running the same cast again is usually to
  change one seat.

## Decisions

- **The unit of resume is one phase.** That is where the editor is handed its batch, where
  scenes are written, and where every state change has either happened completely or not
  at all. Resuming mid-phase would mean replaying half a Round Table. So the checkpoint
  snapshots roles, removals, the envelope, occupancy, notes, items and both counts, and a
  resume restores it and rewinds the log and the episode to match — exactly, including
  undoing a removal a half-finished phase had already made.
- **`session.phase()` now stops on the checkpoint, not on the scenes.** Stopping on the
  scenes left the checkpoint unyielded inside the generator, so "generate one phase" had
  nothing to resume from; and a phase that cut no scenes never terminated at all.
- **Files are a mirror, not a replacement.** `localStorage` is still always written, so the
  app works the moment it loads and the tests need no picker. The folder is the durable
  record and wins on reconnect. Writes are queued per season and per day rather than
  awaited — a day log carries every prompt of the day, and generation must not stall
  behind the disk.
- **`memoryStore()` is the same interface over a Map**, which is what lets the whole
  save / quit / reload / resume path be tested headlessly.
- **Molly says whether the Shield is hidden; the field says where.** The prop that hides it
  is picked by the engine from the day number, so re-running a day comes out the same, and
  a model cannot be talked into telling anyone.
- **Item kinds are a closed list**, like the emotions. Molly invents the name ("the long
  red rope") and picks the kind from twelve we can draw. A kind with no glyph is a test
  failure, not a blank square.
- **The equipment row is a row of constant *depth*, not constant `y`.** This one is only
  visible in a screenshot: equal `y` is a diagonal once projected, so the first attempt
  marched the props straight through the cast. A row that reads as horizontal has constant
  `x + y` and varies `x - y`, laid past the deepest anchor so nothing is drawn over it.
  The Grounds grew to 15×11 to make room, and its marker posts moved off the near edge.
- **Walls exist only on the two far edges.** The camera looks down the +x+y diagonal; a
  near-side wall would hide the whole cast. `backWalls()` is the only way to make them.
- **The estimate had to learn about the Shield.** It assumed the sealed name always leaves,
  so a shielded player who stayed cost one extra call in every remaining phase and the
  estimate came in under — which is the one thing it promises never to do.

## Left out

- **Milestone 2 in full**, which grew while this iteration ran: per-line transport,
  regenerating from the selected line, playing uncut lines as they arrive, the title-bar
  popups, and the metaprompted "who acts next" loop that replaces beats-per-phase with
  actions-per-phase. That last one reworks the step loop this iteration only added item
  actions to.
- **Competitions are still won by talking about the props**, not by a task with a state
  machine. The actions exist and are logged; nothing yet checks whether the rope actually
  got round the post.
- **Item state during replay is reconstructed from the log**, beat by beat, from the
  `placed` and `itemMove` payloads. That is exact, but it does mean an episode whose log
  was pruned would lose the field.
- **Ceremonies still have no faces** — the vote, the exit statement and the Toads' decision
  each want an emotion field of their own.

## Notes

- `tests/game.html` went flaky the moment the Shield started being awarded: a shielded
  player survives the night and can still be voted out that afternoon, so assertions on
  end-of-day state were wrong in a way that depended on `Math.random`. They now assert
  what the *night* did. Tie-breaks stay random on purpose — the tests assert rules, not
  rolls.
- A live object reference in a test read as a failure: the probe captured
  `probe.items['item-1']` and then picked the same item up again three lines later.
- `String.prototype.matchAll` throws without the `g` flag, which took out the scripted
  model on its first run.
