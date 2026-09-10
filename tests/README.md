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

The three pages that touch `store.js` — `index.html`, `ui.html`, `storage.html` — each take
a `memoryStore()` of their own through `useStateStore()` before their first check, so
nothing they write can reach the seasons the browser actually holds and nothing it holds can
reach them.

## The seventh page, which is not in the suite

`live-store.html` is **not run by `run-tests.sh`**. Open it in a real browser
(<http://127.0.0.1:8777/tests/live-store.html>) after touching `src/storage/state.js` or the
persistence half of `src/store.js`.

IndexedDB — and OPFS, and the Cache API, everything behind the quota manager — never answers
a single request in the headless Chrome the suite is dumped from: `indexedDB.open()` fires
neither `onsuccess` nor `onerror`, ever, under every flag combination tried. That is why
`STORE_OPEN_TIMEOUT_MS` exists, and it is why the suite can prove the pipeline but not the
capacity. This page checks the half a headless run cannot: a 30MB day into a real IndexedDB
and back out unchanged, and the one-time import off `localStorage`.

Since 6.5/6.6 it also **reports** what the real browser answers for
`navigator.storage.persist()` and `estimate()`, with the numbers in the check labels. Those
are the one part of this page that is not an assertion: the suite stubs the storage manager
because a real `estimate()` answers with whichever machine is running it, and there is
nothing deterministic to check. `navigator.storage` is, oddly, the one thing behind the quota
manager that *does* answer headlessly — it is stubbed for determinism, not because it hangs.
It says PASS or FAIL in
its `<title>` and on the page, and also asks the dev server for `/LIVE-RESULT/…` so the run
can be read out of the access log when there is no way to see the window.

Chrome caches these across runs in the same `--user-data-dir`; if a check count does not
move, append `?v=$RANDOM` (`run-tests.sh` already does).

Tie-breaks in the ceremonies are genuinely random, so these pages assert rules rather than
particular rolls — a check that only holds for one outcome will go flaky.
