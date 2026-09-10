# Test pages

Six pages, each self-checking. Serve the project and open them, or run them all at once:

```sh
sh ../run-tests.sh        # from tests/, or `sh run-tests.sh` from the project root
sh run-tests.sh sim ui    # just those
```

The `<title>` becomes `PASS` or `FAIL (n)`; the script prints one line per page and lists
the failing checks and any console errors underneath. It also prints **how many checks each
page ran** and **how much virtual time it spent** — `count-checks.sh` used to render all six
pages a second time to count what `run-tests.sh` had just rendered, so every verification
paid twice. It is now a one-line wrapper round `run-tests.sh`, kept because so much of the
project names it.

```
index      PASS        687 checks   vt 5s/200s
sim        PASS        208 checks   vt 7s/200s
ui         PASS        503 checks   vt 67s/200s
game       PASS        106 checks   vt 0s/200s
estimate   PASS         26 checks   vt 0s/200s
storage    PASS        143 checks   vt 5s/200s
TOTAL                 1673 checks
```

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

## Virtual time, and what it does and does not cost

Every page is dumped under `--virtual-time-budget`, which fast-forwards timers whenever the
page is idle. Two consequences, both of which have been got wrong before:

- **A wait is free.** A page that sleeps for 60s dumps in under a second. The 157 `sleep()`
  calls in `ui.html`, its polling loops, its playback and the nine-second `setFakePace` in
  block 6d-3 cost *nominal* time, not wall clock. Making any of them shorter would speed up
  nothing.
- **Work is not.** Virtual time does not advance while JavaScript runs, so what a page
  actually costs on the clock is the work it does. In `ui.html` that is almost entirely the
  **day view re-rendering once per entry** while a day generates: the engine runs a whole
  day in about a second (`game.html` runs two in three), and the view rebuilds the log list
  whole on every entry, which is quadratic in the day's length. That is why the pages
  generate **small days** — four actions per phase rather than ten — and why that is a
  smaller day rather than a less-checked one.

`TT_BUDGET` is the budget in milliseconds, default 200000. `ui.html` spends 67s of it and
nothing else spends 10, and a budget bigger than a page needs is free: once the page is idle
the clock jumps to the end of the budget and Chrome dumps. The `vt` column is what each page
actually spent, so a page creeping up on its budget says so while it is still passing.

## When a page reports no result

Each page reports progress in its own `<title>` — `RUNNING n` from its first check onwards —
so a run that stops half way says how far it got. The four ways a page can fail to report:

| Line | What happened |
|---|---|
| `FAIL (n)` | it ran and n checks failed; they are listed underneath |
| `CUT OFF after n checks` | it ran n checks and stopped: either the script threw (the console lines say so) or it ran out of virtual time |
| `DID NOT RUN` | the document parsed, the module never reached its first check — almost always a parse error or a 404ed import |
| `DID NOT LOAD` | Chrome dumped no DOM at all |

`DID NOT LOAD` is Chrome losing a page under load rather than anything about the page: the
script retries once on its own and says so if the retry worked. Before the pages reported
progress, all four of these dumped `NO TITLE`, which cost three separate diagnoses
(iterations 28, 30, 44) — twice as "the budget is too small" when it was not.

## The seventh page, which is not in the suite

`live-store.html` is **not run by `run-tests.sh`** and is not part of routine verification.
Run it when you have touched `src/storage/state.js` or the persistence half of
`src/store.js` — not "just to check", and never as part of a normal test run.

```sh
sh run-live-store.sh            # no window at all
sh run-live-store.sh --headful  # a real window, parked off-screen
```

It needs a browser of its own because **`--virtual-time-budget` breaks IndexedDB**:
`indexedDB.open()` then fires neither `onsuccess` nor `onerror`, ever, in `--headless=new`
and in `--headless=old` alike. That is why `STORE_OPEN_TIMEOUT_MS` exists, and it is why the
suite drives `store.js` over `memoryStore()` — which proves the pipeline and says nothing
about capacity.

**It is virtual time, not headlessness**, and the difference matters because iteration 40
recorded the broader claim and iteration 41 had to correct half of it. With no budget flag,
headless Chrome opens a real IndexedDB and a 30MB day round-trips through it in 68ms. What
virtual time was buying was a moment to `--dump-dom` at; `run-live-store.sh` buys that
another way, by serving the page itself on a port of its own and reading the
`/LIVE-RESULT/…` request the page ends with out of that server's access log. So the default
is headless and nothing appears on screen at all.

`--headful` is for the two lines this page *reports* rather than asserts: `persist()` and
`estimate()` answer for the browser they are asked in, and a headless profile is not the
browser anybody uses. That window is parked at `--window-position=-32000,-32000`, which
Windows honours — measured with `GetWindowRect` at `(-32000,-32000)-(-30800,-31100)`, off
every display. It still gets a taskbar button; there is no way to open a headful window
without one. Both modes answered identically here (`persisted() false`, `best-effort`,
an 11GB quota).

IndexedDB — and OPFS, and the Cache API, everything behind the quota manager — never answers
a single request in the headless Chrome the suite is dumped from: `indexedDB.open()` fires
neither `onsuccess` nor `onerror`, ever, under every flag combination tried. That is why
`STORE_OPEN_TIMEOUT_MS` exists, and it is why the suite can prove the pipeline but not the
capacity. This page checks the half a headless run cannot: a 30MB day into a real IndexedDB
and back out unchanged, and the one-time import off `localStorage`.

Since 6.7 it also **times the season-file round trip**, and for a related reason:
`performance.now()` runs on Chrome's *virtual* clock under `--virtual-time-budget`, so a
`JSON.stringify` of thirty megabytes reports 0ms in a headless dump however long it really
takes. A timing quoted from the suite would be a lie; this page measures it against a real
clock. It says PASS or FAIL in
its `<title>` and on the page, and also asks the dev server for `/LIVE-RESULT/…` so the run
can be read out of the access log when there is no way to see the window.

Chrome caches these across runs in the same `--user-data-dir`; if a check count does not
move, append `?v=$RANDOM` (`run-tests.sh` already does).

Tie-breaks in the ceremonies are genuinely random, so these pages assert rules rather than
particular rolls — a check that only holds for one outcome will go flaky.
