# Test pages

Six pages, each self-checking. Serve the project and open them, or run them all at once:

```sh
sh ../run-tests.sh        # from tests/, or `sh run-tests.sh` from the project root
sh run-tests.sh sim ui    # just those
```

The `<title>` becomes `PASS` or `FAIL (n)`; the script prints one line per page and lists
the failing checks and any console errors underneath.

| Page | Covers |
|---|---|
| `index.html` | store, season copying, schedule, world geometry, walls and objects, item glyphs and layout, emotion faces, prompts, env |
| `sim.html` | the simulation loop against a scripted stand-in model, including item handling — and the ways a *real* run fails: timeouts, error-carrying 200s, answers that miss their schema |
| `ui.html` | the day player driven end to end — generation, playback, stop and carry on, a malformed log line, the copy screen |
| `game.html` | two full days of game rules — votes, removals, The Pond Shield, win conditions |
| `estimate.html` | the call count the generate dialog promises |
| `storage.html` | files on disk, checkpoints, and a stop / reload / resume run |

None of them ever calls OpenRouter — they inject `fakeModel`, or stub `fetch` for the
failure paths in `sim.html`, so running them costs nothing. `storage.html` never touches the disk either: it drives the same code over
`memoryStore()`, since the folder picker needs a real click.

Chrome caches these across runs in the same `--user-data-dir`; if a check count does not
move, append `?v=$RANDOM` (`run-tests.sh` already does).

Tie-breaks in the ceremonies are genuinely random, so these pages assert rules rather than
particular rolls — a check that only holds for one outcome will go flaky.
