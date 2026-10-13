# Iteration 45 — A faster, honest suite

**Points covered:** none from `PROJECT.md`. This is tooling — the test harness itself —
asked for directly by Konrad after the suite was measured.

**The suite is 145s → 57s, with every one of its 1673 checks still running.** The plan's
diagnosis of *why* it was slow was wrong in a way worth writing down, so this record starts
there.

## The measurement that turned the iteration round

The plan named three causes — playback at 1× karaoke speed, a nine-second `setFakePace`, and
157 sleeps at 30–50ms — and all three are free. A twelve-line probe page settled it:

```
--headless=new --virtual-time-budget=200000, a page that sleeps for 60s
  PASS sleep(60000) advanced performance.now by 60000
  PASS Date.now advanced by 60000
  PASS a 60M-iteration spin advanced performance.now by 0
  wall=840ms
```

**Virtual time is the page's clock, not the wall's.** Chrome fast-forwards timers whenever
the renderer is idle, so a 60-second sleep costs 840ms of real time — and it does *not*
advance while JavaScript runs, so CPU work costs wall clock and no virtual budget at all.
Halving every duration in `ui.html` would have made the page cost less *budget* and exactly
as much *time*.

So where did 135 seconds go? A second probe answered it: the page was patched to fetch
`/MARK/<n>` from a second `py -m http.server` on a port of its own at every check, and the
access log — which has real timestamps — was diffed against the check labels. Five gaps, one
per generated day, and nothing else above two seconds:

```
33s  #7    day reaches Generated
33s  #41   regenerating from a line finishes the day
31s  #102  no pending row is left behind once the day is done
26s  #432  carrying on kept the scenes it already had
13s  #52   the day finishes generating from there
 2s  everything else, all 498 other checks
```

**A generated day costs the engine nothing and the view everything.** `game.html` runs two
whole days of rules in three seconds. What `ui.html` adds is the day *player*, which
re-renders on every entry and rebuilds the whole log list each time — quadratic in the
entries a day has, and a day at ten actions per phase has several hundred.

## What changed in `ui.html`

**Small days.** Every dialog that generates is handed `4` in its actions-per-phase field
instead of the default `10`, through a `smallDay(dialog)` helper — the dialog's own field,
the same one a user drags. Six sites. The first day went from 33s to 9s.

That is a *smaller* day, not a less-checked one, and the number says so: **503 checks before
and 503 after**, all passing, three runs in a row with identical counts. The floor loop still
runs several rounds a phase, every ceremony still happens, every phase still completes,
`sim.html` and `game.html` already run at 8.

**One line of app code went with it.** The Regenerate dialog has no field of its own and took
`DEFAULT_ACTIONS_PER_PHASE`, so the two regenerating blocks stayed at ten and stayed slow. It
reads `state.lastActionsPerPhase` now — which **Try again** (2.11) already resumed on, and
which is right on its own merits: remaking half a day at ten actions a phase when the first
half was generated at four leaves it denser after the cut than before it.

**Karaoke speed is declared, not inherited.** The plan called this a correctness fix and it
is, though it saves nothing: the page now sets `PLAYBACK_SPEED` once at the top and block 4i
puts it back explicitly. The plan's account of 4i was wrong in the detail — it ends by
dragging the slider to normal, so it left `1` behind rather than `4` — but the shape of the
trap was real: every block after it was running at whatever the last drag happened to leave,
and the file was correct by accident of ordering. Iteration 36 found the same with
`playerLogWidth`.

## What was deliberately left slow

Nothing, in the end — because nothing that looked slow was.

- **`setFakePace(9000)` in block 6d-3 is untouched.** Nine seconds of *nominal* time, which
  is 9s of the budget and under a second of wall clock. The check is that a card plays while
  a call is genuinely outstanding, and shortening it would buy nothing.
- **The 157 sleeps and 23 polling loops are untouched.** Same reason. The intervals are
  latency in virtual time only.
- **The checks that are about duration run at the pace they are about**, as the plan asked:
  2.8's karaoke timing, `wordDurations`, `beatMs`, 2.17's slider and 4.7's card tail are
  arithmetic over exported pure functions and were never the cost.

## Two harness bugs found on the way

Both were found by pointing the new failure paths at pages that fail on purpose, which is
how they should have been found years ago.

- **A failing `ui.html` never said which check failed.** The FAIL listing cut the results out
  with `sed -n 's/.*<pre id="out">\(.*\)<\/pre>.*/\1/p'`, and `sed` works one line at a time.
  Only `index.html` writes its results as a single line of `<div>`s; every other page writes
  text with newlines in it, so the pattern matched nothing and the run printed `FAIL (2)` and
  not one word more. It is two `awk` passes on `RS` now, and both output shapes were checked
  against a page rigged to fail.
- **A module that throws looked like a budget cut-off.** Separated by whether the console
  carries an `Uncaught`: "the script threw — the checks below it never ran" is a different
  instruction from "raise TT_BUDGET".

## `NO TITLE`, which was never about the budget

Iteration 44 reported that `ui.html` will not run at `TT_BUDGET >= 200000`, and iteration 30
that `sim.html` needs 200000. Neither reproduces, and now there are numbers instead of
guesses — every page writes what it spent onto `<html data-vtime>`, and the runner prints it:

```
index vt 5s   sim vt 7s   ui vt 67s   game vt 0s   estimate vt 0s   storage vt 5s
```

`ui.html` has been run at 200000 and at 400000 half a dozen times each, before and after the
change, and passed every time. What it *did* do, once, on the very first baseline run of this
iteration, is dump nothing at all after 42 seconds — and `storage.html` did the same in the
same run and passed immediately afterwards. That is Chrome losing a page under load. It is
indistinguishable from a real cut-off when both report `NO TITLE`, which is exactly how it
has been misread three times (28, 30, 44).

So the pages report progress: `document.title = 'RUNNING ' + n` from the first check onwards,
one line in each page's `check`. The runner now tells four things apart — `FAIL (n)`,
`CUT OFF after n checks`, `DID NOT RUN` (the document parsed, the module never reached a
check) and `DID NOT LOAD` (no DOM at all) — and **retries once on an empty dump only**, never
on a result. The default budget is 200000, up from 90000, because `ui.html` was quietly
sitting at 74% of the old one; a budget bigger than a page needs is free, measured at 90s and
at 200s for the same 57–63s suite.

## One pass, not two

`run-tests.sh` prints the check count per page and a total, because it has the dumped DOM in
its hand already. `count-checks.sh` is a one-line wrapper that execs it — kept by name
because `CLAUDE.md`, `tests/README.md` and a dozen iteration records refer to it.

The count is unchanged, and that was verified rather than assumed: the six pages as they
stand on master were checked out to `tests/zz-master-*.html` and run through the new script.

```
             master   now
index          687    687
sim            208    208
ui             503    503
game           106    106
estimate        26     26
storage        143    143
TOTAL         1673   1673
```

(1673, not the 1692 iteration 42 quotes — that is a worktree that has not landed.)

## `/tmp` collisions

`err="/tmp/tt-$page.err"` had no `$$`, so two agents running `ui` at the same time wrote the
same file and iteration 31 read another worktree's console output under its own title. It is
`/tmp/tt-$$-$page.err` now, still matching `clean-chrome.sh`'s `tt-*` glob. Two concurrent
`ui` runs were watched writing `/tmp/tt-18556-ui.err` and `/tmp/tt-18559-ui.err`, both green,
both cleaned up.

Three more while in there: the `grep 'INFO:CONSOLE'` printed `Binary file matches` instead of
the console lines (Chrome's log has NUL bytes in it — `grep -a` now); the `.err` files were
never swept, since `clean-chrome.sh` only looked at directories; and that sweep is **age-
guarded at ten minutes** where the profiles are not, because a live profile is locked so
deleting it merely fails, while deleting another agent's .err file mid-run would take away
the one thing their failure line has to say.

## No Chromium windows

**The constraint is real and narrower than recorded.** `--virtual-time-budget` breaks
IndexedDB — `open()` fires neither callback, in `--headless=new` and `--headless=old` alike —
and that was already proved. What was *not* true is the wider claim in iteration 40, that
IndexedDB does not work headlessly: with no budget flag, headless Chrome opens a real
IndexedDB and the page's 30MB day round-trips through it in 68ms.

Virtual time was only ever buying a moment to `--dump-dom` at, and `live-store.html` has had
a second channel since 6.3: it ends by asking its own server for `/LIVE-RESULT/…`. So
`run-live-store.sh` serves the project itself on a port of its own, launches Chrome, and
reads the result out of that server's access log. **All 25 checks, six seconds, no window at
all.**

`--headful` is kept for the two lines that *report* what a real browser answers rather than
asserting it — `persist()` and `estimate()` answer for the browser they are asked in. That
window is parked at `--window-position=-32000,-32000`, and Windows honours it rather than
clamping: `GetWindowRect` measured `(-32000,-32000)-(-30800,-31100)`, off every display, with
`IsWindowVisible` true and the title already reading `PASS`. It still takes a taskbar button;
there is no way to open a headful window without one. Both modes answered identically here —
`persisted() false`, `best-effort`, usage 27KB of an 11GB quota.

The script also refuses to guess: it asks its own port for something and checks its own log
recorded it, because a stray server from an earlier run had bound the port and the page was
being served — and reported — into somebody else's log while the script waited two minutes
for a line that was never coming.

## The numbers

Per page, one invocation each, same script, same machine, master's pages against these:

```
            before    after
index          2s       3s
sim            3s       3s
ui           135s      62s
game           2s       3s
estimate       2s       3s
storage        4s       3s

whole suite, one invocation:   145s → 57s   (57s, 57s, 58s over three runs)
live-store, by hand:           a window on screen → 6s, headless, none
```

## Where the plan was wrong

- **The three named causes cost virtual time, not wall clock.** Fixing them would have
  changed nothing. The instruction to "do the speed one first and re-measure" is what caught
  it.
- **Block 4i does not leave `4` behind**; it drags the slider back to normal and leaves `1`.
  The trap was still worth closing, but it had not fired.
- **`ui.html` did not need `TT_BUDGET=200000` to pass** — it spends 67s. The 90s default was
  tight rather than wrong, and the `NO TITLE` the baseline run hit was a lost page, not a
  cut-off.
- **A real browser was not required for `live-store.html`.** The proof that virtual time
  breaks IndexedDB was correct; the conclusion drawn from it was one step too wide.

## Left out

- **The quadratic log list is untouched.** The day player rebuilds every log row on every
  entry while a day generates, which is the whole cost measured here and is a real
  characteristic of the app, not of the test. Fixing it (reusing rows, or virtualising the
  list) would make generation faster for Konrad as well as for the suite — but it is app
  work with its own risks and belongs in its own iteration.
- **`ui.html` still generates four days.** Two of them (`4h`, `13`) generate a whole day or a
  phase to watch the log while it happens, and could in principle share one. Combining them
  would save perhaps fifteen seconds and cost the independence of two blocks.
- **The pages still run one after another.** Running six Chromes at once would save about ten
  seconds of the 57 and is the very contention that loses a page and produces `DID NOT LOAD`.
- **Nothing measures the harness.** These scripts are not covered by the suite they run;
  every claim here was verified by demonstration, including deliberately-failing pages for
  the four failure paths, which were deleted afterwards.
- **`day.checkpoints` and the other known costs of a big day** are unchanged — the day is
  smaller in the test, not in the app.
- **A day on disk does not record what it was generated with.** So a reopened day still
  regenerates at the default; only a view that generated the day itself remembers.
