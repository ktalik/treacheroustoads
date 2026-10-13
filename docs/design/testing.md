# Testing, tooling and spending money

> Moved verbatim from `CLAUDE.md`, now `AGENTS.md` (source line ranges: 161-362 4405-4438). Section numbers such as "2.33" or "section 9" cite `PROJECT.md`; "above"/"below" may point into another file in this folder — see the index in `AGENTS.md`.

## Commands

No build step, no package manager, no dependencies. ES modules need a real origin, so `file://` will not work — serve the directory:

```sh
py -m http.server 8777 --bind 127.0.0.1     # `python` is the Windows Store stub here; use `py`
```

**That server serves the working tree, not a build** — there is nothing in between, so a
file saved here is the file the next refresh loads. Konrad plays the game on 8777 while work
is going on, which has two consequences worth holding on to: a half-finished edit reaches his
browser (a `store.js` mid-migration once showed him an empty seasons list and he reasonably
thought a day was gone), and a suite run against the wrong port silently tests somebody
else's checkout. Do anything structural — persistence, boot, `store.js` — in a `git worktree`
on a port of its own (`TT_PORT`). **`run-tests.sh` now proves that for you and refuses to run
when the port is serving somebody else's tree**, so checking it is the guard's job rather than
a habit to remember — see below.

There is a PyCharm run configuration for exactly this — **Serve TreacherousToads (8777)**
in `.idea/runConfigurations/` — so the server can be started from the toolbar. It runs
`http.server` as a module against the project's interpreter, with the project root as the
working directory.

**Do not serve this from PyCharm's built-in server.** It refuses to serve dotfiles, so
`.env` returns 404 and generation fails with "No OpenRouter API key" even when the key is
there. `py -m http.server` serves it. The generate dialog now names the URL it tried and
the status it got, and offers a paste-in key as a fallback.

- App: <http://127.0.0.1:8777/index.html>
- Tests: six pages, all self-checking — `tests/index.html` (store, schedule, world, items,
  prompts, env), `tests/sim.html` (the simulation loop), `tests/ui.html` (the day player end
  to end), `tests/game.html` (two full days of game rules), `tests/estimate.html` (the call
  count), `tests/storage.html` (files on disk, checkpoints, stop-and-resume).
  See `tests/README.md`. **They never call OpenRouter** — they inject `fakeModel`, so running
  them is free. Green means pass; the `<title>` becomes `PASS` or `FAIL (n)`.
- A seventh page, `tests/live-store.html`, is **not** in `run-tests.sh` and is **not part of
  routine verification** — run it after touching `storage/state.js` or the persistence half
  of `store.js`, never "just to check". `sh run-live-store.sh` runs it with **no window on
  screen**; `--headful` gives it a real window parked off-screen. It is the only place the
  season store's real capacity is checked, because `--virtual-time-budget` breaks IndexedDB
  (6.3) — see below.
- An eighth, `tests/live-video.html` (`sh run-live-video.sh [--headful] ['players=10&actions=10']`),
  is the same kind of page for section 20: WebCodecs' `VideoEncoder.flush()` never settles under
  `--virtual-time-budget` either, so the MP4 is made there, headless or in an off-screen window,
  and read out of its server's log. It takes minutes. See `video.md`.

There is no Node in this environment. `sh run-tests.sh` dumps every page headlessly and
prints one line each — PASS/FAIL, **how many checks it ran** and how much virtual time it
spent — listing the failing checks and any console errors underneath:

```sh
sh run-tests.sh          # all six, about a minute
sh run-tests.sh sim ui   # just those
TT_PORT=8791 sh run-tests.sh   # against a second checkout served on another port
```

`sh count-checks.sh` still works and takes the same arguments: it is now a one-line wrapper
round `run-tests.sh`, which counts the checks itself because it has the dumped DOM in its
hand already. It used to render all six pages a second time to count what `run-tests.sh` had
just rendered, so every verification paid twice (2.45).

**Each page reports progress in its own `<title>`** — `RUNNING n` from its first check
onwards — so the four ways a run can stop are told apart: `FAIL (n)` (ran, n checks failed,
listed underneath), `CUT OFF after n checks` (threw, or ran out of virtual time — the
console says which), `DID NOT RUN` (the module never reached its first check) and `DID NOT
LOAD` (Chrome dumped nothing, which it does under load; the script retries once by itself).
All four used to report `NO TITLE`, which cost three separate diagnoses — twice as "the
budget is too small" when it was not.

`TT_BUDGET` is Chrome's `--virtual-time-budget`, **200s by default** (2.45; it was 90s, and
`ui.html` was spending 67s of that with nothing saying so). It is *virtual* time — timers
are fast-forwarded while the page is idle, so **a wait costs nothing**: a page that sleeps
for 60s dumps in under a second, and once a page is idle the clock jumps to the end of the
budget, which is why a budget bigger than a page needs is free. What *does* cost wall clock
is work. The `vt` column in the output is what each page actually spent.

`TT_PORT` exists for one reason: `py -m http.server` serves **one** directory, so a worktree
can only be tested on a port of its own while the main checkout is the thing on 8777.
Running the suite against the wrong checkout is a silent way to test somebody else's code.

**So the script proves the port is serving its own checkout before it runs anything**, and
exits if it is not. It writes a nonce file into its own root, fetches it back over HTTP,
compares, and deletes it — and a nonce is the only honest probe: comparing `HEAD`, or fetching
some file both trees happen to share, passes precisely when the two checkouts agree about the
thing being compared and differ about the source under test, which is the case that bites. It
is deliberately **not** a dotfile, because PyCharm's built-in server refuses those (that is why
`.env` 404s under it) and a false alarm here would be worse than the bug. A port answering
nothing and a port answering from the wrong directory are told apart and say different things;
any HTTP status counts as a server, 404 included, because a wrong tree replying "not found" is
still a wrong tree.

It exists because iteration 55 ran the suite against **8777 — the main checkout — four times
from a worktree and got four greens with two real failures hiding behind them. The tell was a
check count that did not move after checks were added, which is also this file's symptom for a
stale Chrome cache, so it was diagnosed as that first. Both of those cost real time and neither
had to.

To look at anything else without a browser window, render it headlessly and read the DOM:

```sh
CHROME="/c/Program Files (x86)/Google/Chrome/Application/chrome.exe"
"$CHROME" --headless=new --disable-gpu --user-data-dir=/tmp/tt-profile \
  --enable-logging=stderr --log-level=0 --virtual-time-budget=15000 \
  --dump-dom "http://127.0.0.1:8777/index.html"
```

`--screenshot=<path> --window-size=1536,760` is the way to *look* at the stage; several
layout rules below were only visible in a screenshot.

**A `--dump-dom` measurement of an animated node reads its `from` keyframe** (5.13). CSS
animations do not advance under `--virtual-time-budget`, so a card that slides in measures
where it starts rather than where it lands — 16px out, silently. Put the thing in its settled
state first (for a one-beat card, click its log row twice: the second click is a render that
does not move the playhead, so `is-settled` turns the animation off) and then read the rect.

**Reuse one `--user-data-dir` and delete it.** A profile is 50–150MB; a long session filled
the disk with about 130 of them and writes started failing with ENOSPC. If a run needs a
cold profile (see the caching note below), delete it afterwards rather than leaving it
behind. `run-tests.sh` deletes its own — it was the main offender, six per run.

**But a `rm -rf` at the end is not the guarantee, and twice now it has not been.** It only
runs when the process reaches it, and a Ctrl-C or a killed agent skips it — which is the
common case, not the rare one. Worse, the profile is *locked* while Chrome still has it
open, so the `rm -rf` fails silently and reports nothing. A batch of killed runs once left
**108 orphaned `chrome.exe`** alive, each holding its profile directory open and eating
enough RAM that unrelated commands began failing with "insufficient system resources";
free space was down to 224MB. Killing the processes released the locks and 7.8GB.

So: **`sh clean-chrome.sh` sweeps on the way in, not on the way out** — `run-tests.sh`
calls it first thing, and an end-of-session hook (Claude Code's: `SubagentStop`/`SessionEnd` in
`.claude/settings.json`; any other agent wires the same, see `.agents/README.md`)
runs it whenever an agent or a session ends, which is the only step that survives however
the last run died. It kills only Chrome started with a `--user-data-dir` under `/tmp` named
`tt-*` — a real browsing profile can never match, and that filter is the whole safety
argument — and only after five minutes, so a run genuinely in flight is left alone.
**Except a filmed day** (iteration 69): a `tt-livevid-` profile gets two hours, because
`run-live-video.sh` keeps one Chrome for a whole day's filming (ten minutes headless at 1080p,
twenty-five at 4K) and the hook fired mid-run and killed one at 98%.
**Nothing else may be called `/tmp/tt-*`.** The sweep matches on that prefix and does not
care what is inside: a scratch copy of two source files parked in `/tmp/tt-save-47/` while a
"before" screenshot was taken was deleted by it, and took an hour of `locations.js` and
`stage.js` with it (5.5). Scratch copies go in the agent's session scratchpad directory. The sweep
now **names** any `tt-*` file that is neither a profile nor an `.err`, and deliberately does
not delete it — the rule is broken often (server logs, DOM dumps and a set of notes were all
sitting under the prefix when the reporting was added), every one of them is something the
sweep could have destroyed, and a broader `rm` here is the one change this file must never
take.

**And there are two `/tmp`s, which hid six orphaned profiles and 177MB.** Git Bash mounts
`/tmp` at `C:\Users\<user>\AppData\Local\Temp`, but a `--user-data-dir=/tmp/tt-…` handed to
Chrome **from PowerShell** is resolved by Windows against the current drive root and lands in
`C:\tmp\tt-…`, which is a real and entirely different directory. The *kill* has always caught
those, because it matches the process's command line rather than the filesystem; it was the
*deleting* half that was half-blind, so a profile made that way was killed and then left on
disk for ever. `clean-chrome.sh` sweeps both roots now (`ROOTS="/tmp /c/tmp"`). Either shell
can start a run here, so this is not a rule about which one to use — the sweep simply has to
know both answers.

**It also sweeps Chrome's own leftovers now, which are not `tt-*` at all.** Every headless run
leaves the component updater fetching extensions it cannot install, and it drops them *outside*
any `--user-data-dir`: a `scoped_dir<pid>_<n>/` holding a `CRX_INSTALL` directory and a 2.5MB
payload, plus the same payload loose as `<uuid>.tmp`. Nothing matched them, so they accumulated
to **1035 directories and 3.5GB**, with the disk at 98% and unrelated commands failing with
ENOSPC — the second time Chrome debris has filled this disk.

**Widening the filter is the one thing the paragraph above says not to do, so the safety
argument is rebuilt rather than inherited**, and it rests on three things instead of one: the
names are Chrome's own generated shapes matched strictly (`scoped_dir<digits>_<digits>`, and a
full 8-4-4-4-12 hex UUID — neither of which a profile, a project or a hand-made scratch
directory can be called by accident); a directory is removed **only if its top level holds
nothing but `CRX_INSTALL` and `.tmp` files**, and is otherwise left alone and reported; and it
is age-guarded like everything else. A real browsing profile is still impossible to match,
which is the property the original argument was really protecting.

Two bugs in writing that, and **both reported success while doing nothing**, which is the
failure mode to expect here. `CRX_INSTALL` is a **directory**, not a marker file, so an
unbounded `find` for "anything that is not CRX_INSTALL or a .tmp" finds the extension's own
files and concludes the directory holds something else — the `-maxdepth 1` is load-bearing. And
**`-regex` needs an explicit `-regextype`**: in this `find`'s default dialect the bracketed
repetitions matched nothing, so it ran clean and reported nought files with twelve sitting in
the directory. Prove any matcher here against a real leftover rather than reading it. A file
that will not delete is **reported as still in use** for the same reason.

**Those loose `<uuid>.tmp` files are the same leak seen from the other side.** They are
component-updater downloads (starting with the bytes `Cr24`) that Chrome fails to move into the
profile — the `Move failed` lines in the `.err` — and iteration 61 found **1100 of them,
2.8GB**, with the filesystem at 100%. That was before the sweep above existed; `clean-chrome.sh`
now removes them, but **only** at the top level of each root and only by the strict full-UUID
name. Do not widen that to `*.tmp`: a bare extension is exactly the kind of pattern the safety
argument above rules out.

`--all` drops the age test. It sweeps the `tt-*.err` files each run captures its console
output into as well, but at ten minutes rather than five: an unfinished profile is *locked*
so deleting it simply fails, where deleting another agent's .err file mid-run would take
away the only thing their failure line has to say. One thing it cost to learn: **glob with
`/tmp`, never `$TEMP`**,
which Git Bash sets to a backslashed Windows path the shell will not expand, so the loop
matched nothing and cheerfully reported success.

Uncaught JS errors show up on stderr as `INFO:CONSOLE` lines — grep for those; a silently empty `#app` almost always means a module failed to parse.

**Chrome caches the test page across runs in the same `--user-data-dir`.** If the check count does not move after you add a check, you are reading a stale render: use a fresh profile directory or append `?v=$RANDOM`.

To run a single check, comment out the others in `tests/index.html`; the checks are plain sequential statements, not a framework.

### Writing files from Bash

Heredocs in this environment collapse `\\` to `\`, which silently corrupts regex literals and escaped strings in JS. Use the Write/Edit tools for any file containing a double backslash. Single `\uXXXX` escapes survive intact.


### Spending money

`src/llm.js` is the only path to a live model, and the owner's real key is in `.env`
(or pasted into the browser, which wins over `.env` when set).
**Never run a non-dry-run generation to check something works.** `src/sim/fakeModel.js`
answers every schema; the UI exposes it as "dry run", and every test page uses it.
The generate dialog shows the estimated call count before the user agrees.

**Three knobs on `fakeModel` exist so a dry run can reach a state it otherwise cannot**, and
all three follow the same contract: **off by default, and off means the branch is never
reached**, so nothing else in the suite changes pace or count. `resetFakeModel()` puts all
three back.

`setFakeSilence(predicate)` is the second (section 9) — a predicate over the `player_intent`
counter, so a whole round can be driven empty. A predicate rather than a count, because the
two things worth driving are "silent from here on" and "silent for one round and then not",
and one number cannot say both. Do **not** reach for `INTENT_URGENCIES` instead: a second zero
in that cycle would move every call count in the suite.

`setFakeTaskDone(predicate)` is the third (section 13 point 2), over the `competition_check`
counter. Off, `finished` is always false and **no dry run ever leaves the competition early**
— which is what the stand-in has to do rather than a limitation of it: a scripted model has
no idea whether a rope went round a post, and one that guessed would make the length of every
competition in the suite depend on its guess. A predicate again, because the two things worth
driving are "done at the first opportunity" (does the phase really stop on her word?) and
"done at the fifth" (does it stop *where* she said and not before?).

`setFakePace(ms)` is the one thing a dry run cannot do without: every stand-in answer
otherwise resolves on a microtask, so a whole day generates inside a single task and
**playback never once catches up with generation** — the state the player's sharpest bugs
live in. It is zero by default and zero means no timer at all, so nothing else changes
pace or count; `resetFakeModel()` puts it back. Same kind of knob, and there for the same
reason, as `createAgents({retryDelayMs})`.

**`fakeCallCount()` is not a knob, it is a meter** (iteration 72): every stand-in answer since
the last `resetFakeModel()`, whatever schema it was for. It exists for one kind of claim —
"that made no call at all" — which a per-schema counter cannot make, because a check can only
look at the schemas it thought of. The season's last ending and regenerating from a day's
ending line are both asserted at zero with it (`tests/sim.html`, `estimate.html`, `ui.html`).

**A test season whose nights must not end it needs the right cast** (section 21). A night ends
the season only when entered level (the Toads must outnumber the Frogs), so five players reach
the finale on day 2 whenever the stand-in's Shield saves a name at breakfast and the vote takes
a Frog — at random. The sentinel run in `tests/sim.html` went from five to **seven** for that
(seven cannot be level before day 3; six rows a boat of one). `game.html`'s consistency block
and `storage.html`'s three-day fixture are back at their original five and seven.
Where a test wants a finale on a *real* generated day it rolls seasons until one has it
(`storage.html`, `ui.html`) rather than editing one into shape, and says how many it rolled.
**A day the Round Table wins** (section 21 point 3) is rolled the same way at five players
(breakfast takes a Frog, the vote a Frog: about one season in two). Where a test needs a
particular vote it steers it instead: a `callModel` wrapper that answers the
`round_table_vote` schema with a chosen id and hands everything else to `fakeModel`
(`tests/sim.html`, `estimate.html`); a tie is settled by Molly's `pickRandom(leaders)`, so a
test that needs her to send the first leader stubs `Math.random` to 0 for that run and puts it
back. "Generated before the rule" is reproduced, as in iteration 72, by taking the phase fields
off for the generation (`endsAtTheTable`, `finale`) and putting them back before the regenerate.

**Screenshots of an animation under virtual time freeze the clock, not the CSS.** The ticker
reads `Date.now()`, so overriding it after `t` holds the stage at `t`; but pausing CSS
animations at the same moment caught every card at its first keyframe — under
`--virtual-time-budget` the compositor's animation clock did not advance at all until a frame
was drawn (measured: `currentTime` 0 for 2.5s of virtual time, then finished). Leave CSS running
and accept settled cards in the picture; the film (`live-video.html`, `&moments=1`) is where an
entrance part-way through is looked at.
