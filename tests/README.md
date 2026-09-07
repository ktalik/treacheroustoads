# Test pages

Five pages, each self-checking. Serve the project and open them, or dump them
headlessly and grep for `FAIL`. The `<title>` becomes `PASS` or `FAIL (n)`.

| Page | Covers |
|---|---|
| `index.html` | store, schedule, world geometry, emotion faces, prompts, env |
| `sim.html` | the simulation loop against a scripted stand-in model |
| `ui.html` | the day player driven end to end, generation included |
| `game.html` | two full days of game rules — votes, removals, win conditions |
| `estimate.html` | the call count the generate dialog promises |

None of them ever calls OpenRouter — they inject `fakeModel`, so running them
costs nothing.

Chrome caches these across runs in the same `--user-data-dir`; if a check count
does not move, append `?v=$RANDOM`.
