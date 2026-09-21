# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project state

**Milestone 1 is complete (23 points), milestone 2 is done up to point 42 plus 49 and
50, and sections 3–7 are finished.** `PROJECT.md` is
the source of truth, **its numbering has shifted before** (points have been inserted
mid-list), **it keeps growing** (points have been added mid-iteration four times now) and it
has since been **restructured into sections** — the bug list and the small UI tweaks are now
`## 3`, `## 4` and `## 5`, and what was point 51 became 50. So re-read it rather than trusting
remembered numbers, and quote a point's text rather than its number.

The game plays end to end, and **every phase of it now opens on a title card** (5.1) — the
hour, the phase name and the room over the dimmed scene, with Molly at the bottom saying one
line to camera. Molly picks Toads on day 1, the Round Table votes from day 2,
the Toads take someone each night, competitions put real equipment on the field — which
names itself one prop at a time as it goes out, a yellow ring pulsing round each in turn
(4.6, 4.6a) — and Molly
comes back at 11:30 with the result and the prize, and a season ends when one side wins.
The three ceremonies that change who is playing are on camera now — the choosing's circuit
(2.36, with a face on every frog as she passes it on the first lap since 2.50), the Toads'
robed arrival (2.37) and the sealing of the envelope (2.39) — and the day closes on an
ending screen: an endless spiral stair turning under a stationary robed Molly, with the
sealed envelope in her hand and a card inviting the next episode (2.40). She wears that robe
with her **hood back and her own head in it** in both of the last two (section 3 bug 5),
which is the one thing a robe in this castle is allowed to show. The hood itself stopped
being a nose cone in 5.3, and there are two eyes looking out of it now — the garment's own,
not anybody's.

**And the game now says its own rules out loud** (5.4): the choosing ends with Molly stating
them to the room, in five authored lines that name nobody and give no count. See "Game rules"
below — it is the second piece of authored text in the codebase and the reasoning behind it is
sharper than the ending card's.

**Day 1 now has an Interview phase** (section 7 point 1), at two in the afternoon, between
the afternoon and the choosing: Molly invites them as a group in the castle, goes through to
a chamber of her own, and sees every player alone for a short chat she may then use when she
picks the Toads that evening. It is the first phase in the game that runs **no floor loop**
and the first that is **not limited in beats**. See "The Interviews" below — it is also the
longest phase in the day by a factor of five.

**Day 1's arrival plays one boat at a time** (5.9): boat one introduces itself, makes its
small talk and closes, and only then does boat two begin. A phase is a sequence of **legs**
now — one leg holding every room, for every phase but that one. **And each boat says which
one it is** (5.13): a small card in the corner of the frame as the camera moves to it, and
the label beside the hull finally says "Boat 2" over boat two rather than "Boat 1" over all
of them.

**A floor loop shows exactly three reasoning cards** (5.10): the one player who took the
floor and spoke in its first round, and the two who were asked how they feel as it ends. It
used to show six. See "A frog thinks out loud, on a card" — where the title line now says
**which** band in bold full-strength text, a fifth larger than it was and still on one line
(section 10 point 2).

**And Molly's comment in an interview is answered** (section 10 point 1). A visit is
question, answer, comment, the answer to that, question, answer, out — her comment is often
a question and nobody used to answer it. `mollyMayComment` is what keeps that bounded; see
"The Interviews".

**And the roster says who wants to be a Toad** (section 14, moved there by section 18 point
3). Every answer in Molly's chamber carries one more structured field — `wants` / `declines`
/ `none` — and it is drawn in red, green or blue on the **top-left roster's own rows**, for
the Interviews and the choosing and nothing else, with a red `TOADS` plate once she has
chosen. Iteration 61 put it in a strip across the top of the frame and that strip is gone;
what it cost to fold it into a row was the *width* of that column, which the type now gives
ground on. And **no value appears before she has asked for it** (section 18 point 4): the
field rides every answer of a visit, which is deliberate, but it is shown only from the
answer to her Toads question onward. See "Who wants to be a Toad, on the roster".

**And every name says which team it is on, from the moment there are teams** (section 19
point 1). A green or red dot left of the name — on the tag under every frog, on a speech
bubble's tab and on the roster's rows — from the line that opens everyone's eyes at the
choosing onwards, read off `roleAt` at the beat on screen so a rewatched morning shows none,
and never on Molly. See "A team dot beside every name".

**And a room that falls silent is told so and asked once more** (section 9). A round nobody
wanted no longer ends a leg on the spot: the first one buys one more round, the second one
ends it, and the chart over the announcement says in gold that nobody wanted the floor and
they are being asked again — in gold on a background that **blinks slowly**, on the wall
clock so a rebuilt panel resumes mid-cycle (section 12 point 3). See "One more chance to break
the silence" — it is the first thing in the file whose cost a dry run cannot show, because a
scripted round never comes back empty. **And at the Round Table there is one rung below
that**: a vote that opens silent gets Molly herself, once, with a fixed line saying it is
their one chance, and then a last poll (section 12 point 4).

**Small things, all four of section 12.** A mentioned name inside a reasoning box is marked in
that player's own colour (see "A frog thinks out loud, on a card") — found in free prose,
because a thought has no addressee for 8.2's chip to frame. **Spacebar plays and pauses**, and
it goes through the Play button's own handler rather than a second definition of playing.

**The top-left corner says who is who** (7.3): one line per player on the stage, their name in
their seat colour and the model behind them beside it — read off the stage's own name tags, so
a hooded Toad is on no roster. It shares that corner with the boat card and is the one that
yields. And the **season can be renamed** (7.2), from a field on the season page, with no
confirmation and no typed phrase: it is the opposite kind of control from 6.4's day removal and
is meant to look like it.

**The rules are said when they arrive, not at the choosing** (section 8 point 3).
`WELCOME_RULES` in `ceremonies.js` is seven authored lines Molly states straight after her
welcome on day 1, so the whole of day 1 is played by people who know how the game works.
5.4's block at the choosing is unchanged and is about the Toads *having just been chosen*.
See "Game rules" below.

**The competition is worth five phases of anybody else, and it can stop before it spends
them** (section 8 point 1, then all of section 13). `actionScale` is a field on the phase in
`schedule.js`, `phaseActions(phase, actionsPerPhase)` is the only multiplication there is,
and the engine and the estimate both read it. Three became five in one character, and what
makes that a *ceiling* rather than a length is that **Molly is asked once a round whether the
task is finished** and the phase ends when she says it is — she has no victory conditions to
check, so it is 2.31's judgement asked early. She tells the field how many actions it has
before they start, and **calls half time** when half of them have gone (section 18 point 2) —
one authored line, once, at the same seam of the loop and deliberately independent of the
exit. See "The competition ends when Molly says it is over", "And half way through, she says
so" and "Cost".

**And a line addressed to somebody frames their name in their own colour** (section 8 point
2): the `→ Corvin:` run gets a chip behind it, measured off the glyphs rather than counted in
characters. See "The addressee's name is framed, and it had to be measured".

**And a new season can be cast in one click** (section 11). Two preset line-ups on the
configuration screen — a cheap one for testing and the one a real season is meant to run on,
each a Molly and ten players. It is the only control in the app allowed to overwrite a model
the user chose, and the reason it may is that the user asked; see "Two presets, and the one
control allowed to overwrite a pick".

**And a player's notebook now survives the night** (section 15). It holds 5000 characters
rather than 1000 — a budget for roughly the last five days rather than a page size — and a new
day opens with the notebooks the day before it ended on, so what somebody worked out on day 1
is still in front of them on day 4. The notes stay **day-scoped**, which is 5.12's `roleAt`
trap avoided rather than a filing choice; see "The notebook is a budget, and it survives the
night". It costs no calls and a great many tokens.

**And two tabs no longer lose a season** (section 16). `index.json` is the only list of
seasons there is, and it was rewritten whole from whichever tab wrote last — so a tab open for
a while wrote its stale list back and the other tab's new season stopped being listed, records
intact and unreachable. It is **merged** now, with the one thing a merge cannot work out for
itself (did this tab delete that season, or has it never heard of it?) handed to it; and the
tabs tell each other over a `BroadcastChannel`, so each re-reads what the other wrote — never
replacing a season object, and never while a run is in flight. What is left unsafe is said on
screen rather than left to be discovered. See "The index is shared state" under
**Persistence**.

**And the night is a fixture rather than a discovery** (section 17). Players were spending day 2's
breakfast interrogating each other like detectives; the audit found the facts nearly all present
and the loudest sentence about the night **not in a prompt file at all** — a personal log is
rendered into every later prompt, and the envelope's own line read "X was taken by the Toads in the
night", which is a body found at dawn. It names the hour and the decision now, the brief names the
**Toads Meeting** and places the departure before the table is laid, and two positive sentences say
what is known about a night and what the day is therefore for. Nothing forbids the genre, which is
5.8's rule one register up. See "The night is a fixture, not a discovery".

**And every episode ends on its titles, which are the notebooks** (section 20). The ending
card no longer stands alone: it is the first thing in a roll, and after eight seconds it and
every player's notebook climb the right half of the frame over the stair, slowly — name in seat
colour, model beside it, what they wrote under it. It is the ending beat's second half rather
than a phase of its own, so it needs no regeneration, no new log line and no call, and every
day already on disk rolls its titles on the next reload. The roll is the **karaoke's** kind of
position, not the ceremony ticker's: it runs only while playing, pauses where you stop it and
holds the last beat of the day open until it has finished. See "The ending titles roll the
notebooks" — ten full notebooks are about 28 minutes at 1×, and that is Konrad's number to cut.

A new day carries `status: 'pending'` and no scenes until it is generated. A day that
stopped part-way carries a `checkpoint` and can be carried on rather than re-run. The
**last** day can also be taken back (6.1) — which undoes everything it did to the season,
not just its two files; see "A day can be taken back" under **Persistence**.

Not a git repo. Do not assume `git` history exists.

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
calls it first thing, and a `SubagentStop`/`SessionEnd` hook in `.claude/settings.json`
runs it whenever an agent or a session ends, which is the only step that survives however
the last run died. It kills only Chrome started with a `--user-data-dir` under `/tmp` named
`tt-*` — a real browsing profile can never match, and that filter is the whole safety
argument — and only after five minutes, so a run genuinely in flight is left alone.
**Nothing else may be called `/tmp/tt-*`.** The sweep matches on that prefix and does not
care what is inside: a scratch copy of two source files parked in `/tmp/tt-save-47/` while a
"before" screenshot was taken was deleted by it, and took an hour of `locations.js` and
`stage.js` with it (5.5). Scratch copies go in the session's scratchpad directory. The sweep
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

**And headless Chrome leaks a 2.5MB file into `/tmp` on most runs**, which is not a `tt-*`
file and so is nothing `clean-chrome.sh` will ever touch. They are component-updater downloads
(`<uuid>.tmp`, starting with the bytes `Cr24`) that Chrome fails to move into the profile — the
`Move failed` lines in the `.err` — and iteration 61 found **1100 of them, 2.8GB**, with the
filesystem at 100% and unrelated commands failing with ENOSPC. Sweeping them is a judgement
call rather than a rule: they are not this project's by name, so the safe form is `find /tmp
-maxdepth 1 -name '*.tmp' -mmin +120 -size +1M -delete` when the disk is genuinely full, and
`clean-chrome.sh` is deliberately **not** given a broader pattern.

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

## Workflow

`PROJECT.md` is the source of truth, written and owned by Konrad. Claude implements the entire project.

Work proceeds **milestone by milestone**. For each unit of work:
1. Read the relevant milestone points in `PROJECT.md`.
2. Plan a detailed iteration covering one or more milestone points — group points by size so an iteration fits comfortably in context.
3. Implement that iteration.

Do not invent milestones or scope. If the spec is ambiguous, state the assumption and proceed; if two readings produce materially different systems, ask.

## Domain model

The game (a Mafia/Traitors variant) is what the code simulates, so the domain vocabulary is load-bearing throughout:

- **Frogs** — faithful players. Win by staying faithful and never appearing deceptive.
- **Toads** — deceptive players. Chosen by the host from the Frogs on the evening of day 1 (2 or 3 of them). Win by surviving while passing as Frogs.
- **Molly, The Keeper of The Pond** — the host. Molly's rulings are final (notably, she corrects a departing player who misstates their role).
- **The Castle** — main location. **The Pond** — site of the Round Table. **The Chimney Room** — evening gathering.
- **The Pond Shield** — optional item won in a competition; blocks one Toads Meeting removal. Its holder may keep it secret, so it is hidden state.

### The day as the core structure

A **season** contains **days**; one **episode** covers one full day. The season carries
everything a day *decided* — roles, removals, The Pond Shield, the chosen names, the
competitions already run, the winner — and the day carries what happened. That split is why
removing a day is the inverse of a day (6.1) and not a file operation. The day schedule in `PROJECT.md` is a fixed sequence of phases (**Breakfast** → Morning chats → Competition → **The result** → Afternoon → Round Table → Evening → Toads Meeting → **The Envelope**) — and day 1 inserts **The Interviews** between the afternoon and the choosing, which is the one phase no other day has. It is the backbone of both the simulation and the playback timeline. It lives in `src/schedule.js` as data — `phasesForDay(n)` is the single source of truth, used by both the player and (eventually) generation. Add phase behaviour there, not inline in a view.

**Breakfast and Molly's greeting are one phase, and its id is `molly-greeting`**
(3.7). `PROJECT.md`'s own schedule section still lists them as two, at 08:00 and
09:00, and Konrad's bug report overrides it: "on later days, the 'breakfast' **is**
the same as 'molly greeting'. Just the name is different, because the players also
eat the breakfast." So there is one morning meeting, at **08:00**, titled
**Breakfast** — and Molly says good morning once. (`PROJECT.md` §3.7 and its
schedule section disagree with each other; the bug is the later word, and
reconciling the two is Konrad's to do.)

The id/title divergence is deliberate and is the one thing to hold on to here.
`phase.id === 'molly-greeting'` is what the *engine* means by this phase — where
Molly plans the competition out of earshot, where `hostTaskFor` folds the tease
into her turn, where `estimateCalls` charges that plan — and all three keep
working untouched. The title is what a viewer reads. Keeping the greeting's id
was also the gentler thing for days already on disk: a checkpoint saying
`breakfast` no longer resolves and falls back to `phaseIndex` **0**, which is the
merged phase, and one saying `molly-greeting` resolves by id to the same place.
Both land somewhere sensible, which is not true the other way round.

**Every phase opens on a title card** (5.1), and it is the phase **header** — the `system`
line that names the room as a structure (1.15) — that carries it. The ending screen is the
one exception, because it writes no header at all. See "A title card is not a ceremony"
under the stage's layers: the card is a derived lookup and an HTML layer, not a sixth entry
on the ceremony registry, so it composes with whatever animation the beat already has.

**Day 1 selects standard phases by id, never by index** (2.31). It used to slice
`STANDARD_PHASES` — `slice(2, 5)` and `[6]` — which is a trap that springs in total
silence: inserting the result phase at index 4 turned that slice into "morning chats,
competition, the result" with the afternoon **dropped**, and `[6]` into a second Round
Table instead of the evening, so day 1 voted twice and had no evening with nothing red
anywhere. `standard(...ids)` throws on an id the list does not have, and
`tests/index.html` spells the whole ordered id list out for both days.

**Molly does not attend every phase.** `host: false` on a phase keeps her off the stage and
out of the room's audience. She attends exactly the phases she has a `HOST_TASKS` entry
for — breakfast (which *is* the greeting, 3.7), the competition, **the result**, the
**Interviews** and the Round Table; the
arrival by boats, the morning chats, the **afternoon**, the evening, the Toads Meeting and
the **ending screen** happen without her.

**And she is drawn where the *shot* says she was, not where the phase says she is** (section
7 point 1). `buildScene({host})` takes `true`/`false`/`null`, and `null` — "ask the phase" —
is what a stage with no shot behind it must do. `stageFor` answers it from the shot's own
audience (`present.has('molly')`), which is where "who was in this room" has lived since the
first commit. For every phase before the Interviews the two answers are identical, because a
phase she attends places her in `rooms[0]` and leaves her there, so every entry of it carries
her. The Interviews are the first phase in which she **moves between rooms**, and from
`phase.host` alone she would stand at the head of the breakfast table for the rest of the
afternoon while the log said she was next door. The ending is the odd one: she is the only figure
on it, but she is drawn by the animation as a `robe()` node rather than seated as an
occupant, the way `paintSealing` already brings its own robed Molly into a room she does not
attend.
Miss the flag and she is silently placed in `rooms[0]`: listed as a passenger in every
prompt and standing on the stage. That put her in boat one (2.6), and then in the afternoon
for a whole phase (2.28) — where, having no host task and not being in `livingPlayers`, she
never spoke and never acted, which is exactly what hid it. **A phase with no `HOST_TASKS`
entry needs `host: false`**; the schedule test asserts the whole guest list, not one flag.
**And the other direction, since 3.7: a `HOST_TASKS` entry needs a phase.** Merging
breakfast into the greeting left `HOST_TASKS.breakfast` pointing at nothing, which is dead
text that reads as live and that the next phase to take that id would silently inherit; it
was deleted, and `tests/index.html` now asserts both directions of the correspondence.

**And a room she is not in says so out loud** (section 18 point 1). A player asked her a
question in the morning chats, where `host: false` means she is not. The peer list was
already right in both directions — `peersIn` reads occupancy, so she is listed as
`Molly (id: molly)` where she is and absent where she is not, checked on a real generated
day — but her absence was **negative information**, one line she was missing from, while
the personal log twenty lines below it carries her name on nine to eleven lines of a
morning-chats prompt (her welcome, the seven rules, the tease, the result) and **nothing
anywhere says she then left**. A model reading that reasonably concludes she is about.

So `peersIn` states it: "Molly is not here and cannot hear you." The second half is the
load-bearing one and it is true by the same mechanism that fires the clause — an entry
takes its `audience` from occupancy, so a question put to her in that room reaches nobody.
It is never in her **own** prompt, because `mollyTurn` asks for the room she is standing in.
Seven words, no new placeholder, no call. `tests/sim.html` asserts it from both sides on a
real day: listed where she is, and the clause where she is not.

**What is deliberately not fixed is that a line can still be addressed to her while she is
absent.** `applyAction` accepts `to: 'molly'` because `names.molly` always resolves;
refusing it would replace a line addressed to an absent host with a line addressed to the
room, which is a worse record of what the model actually did. A dry run cannot produce the
case at all — `fakeModel` never sets `to` — so this is Konrad's live run to judge.

**The result (11:30am)** is its own phase (2.31), on the grounds, between the competition
and the walk back to the castle. Molly judges the competition privately and then announces
it there, over the equipment the competition's epilogue just put back down. It gets an
ordinary floor loop like every other phase — the players reacting to the verdict is the
point of it, and "nobody wants the floor" already ends a quiet phase.

Two phases carry the game's state transitions:
- **Round Table (4:00pm)** — open nomination (players self-select speaking order, silence is allowed, Molly may cut off off-topic discussion or call time at 5:00pm), then a secret written vote revealed in order. Plurality leaves; role revealed at the exit door.
- **Toads Meeting (7:00pm)** — Toads-only; their sealed decision is revealed at the *next* morning's breakfast, not immediately.

**The Envelope (8:00pm)** is the ending screen (2.40), and it is a phase for three reasons
rather than a line tacked onto the Toads Meeting: phase behaviour belongs in `schedule.js`,
the meeting **returns early** when one side has already won (which is exactly the day an
ending matters most), and `uncutCut` groups shots by room, so a phase in a room of its own is
its own shot. It is the cheapest phase in the day: `roomsForPhase` seats nobody on the stair,
so the floor loop finds an empty room and stops before asking anything, there is no host turn
and no ceremony, and even the phase **header** is skipped — a header names the room as a
*structure* and the stair has no walls, no objects and no floor to name. One entry means one
shot, which is what the animation hangs on. `estimateCalls` mirrors that with
`present = 0`; without an editor the whole phase costs nothing at all.

**The night is applied before the day is staged** (3.1). `overnightPhaseId(dayNumber)` in
`engine.js` is the phase that opens the envelope: `phasesForDay(n)[0].id`, and `null` on day
1, which has no breakfast and no night behind it. Read off the schedule, never hardcoded to
`'breakfast'` — 2.31 inserted a phase mid-schedule and broke day 1 in silence, and 3.7 then
deleted the id `'breakfast'` altogether. A literal would have been wrong twice over; this
needed no change at all.

Two orderings inside that phase are the whole of the bug it fixes, and both must hold:

- **`applyToadsChoice` + `remove` run above `const alive = livingPlayers(season)`**, before
  occupancy is set and before the phase header is appended. `append` captures an entry's
  `audience` from occupancy at append time — the right rule, and it must not change — and
  `stageCast` in `day.js` builds a shot's cast from the **union** of its beats' audiences.
  So a player still in occupancy for the header is drawn for the whole scene, however early
  the removal line comes afterwards. Deleting the occupancy just before the announcement (the
  obvious fix) is one line too late and does nothing.
- **The announcement itself stays after the header**, so the log still reads as a room being
  told something. It is written from the same `overnight` outcome, and a shielded target is
  in its audience because they are standing there.

Removing at the greeting instead ran the entire breakfast with the taken player alive:
metaprompted every round, on the stage, and greeted by Molly at a table she was about to
announce was one chair short. `estimateCalls` decrements `alive` at the same phase, or day 2
is charged a breakfast for somebody who is not at it. (Since 3.7 there is only the one
morning phase, so the two can no longer drift apart — but both still read the phase off
`overnightPhaseId`, which is what makes that true rather than lucky.)

**Molly is told what was in the envelope, never asked to remember.** `hostTaskFor` folds the
outcome into her task the same way it folds in the competition result, and for the same
reason: the announcement must be the thing the log already says happened. Her standing task
used to read "reveal who was removed last night *if anyone was*", which is a question, and
she answered it wrong in a room that had just been told otherwise. **The standing task stays
neutral about the night** — a standing "open last night's envelope" is the same question
again, and a lie on a day that has no envelope. That rule outlived the phase it was written
for: 3.7 merged breakfast into the greeting, and the merged `HOST_TASKS['molly-greeting']`
inherited the neutrality rather than the greeting's old "the envelope was opened at
breakfast and the room already knows", which the merge made false.

**Molly's title-card line is the one thing she says that is not a host turn** (5.1). She
speaks over the card of every phase, the ones she does not attend included, and it reaches no
`HOST_TASKS` entry, places her nowhere and puts her in no audience — see "A title card is not
a ceremony". Do not be tempted to route it through `hostTaskFor`: that would put her in the
room, which is the bug `host: false` exists to prevent.

Day 1 is special: arrival by boats of five (chat opportunity), no breakfast, Molly's introduction, and Toads selected that evening.

### Players are configured as models, not characters

A player is **an OpenRouter model in a numbered seat** — that is all season configuration collects. Players **choose their own names during the first day**, so `player.name` is `null` until the game sets it, and every view must fall back to `Player {seat}`. Do not reintroduce a name field in configuration or seed placeholder names. Two seats may share the same model; that is a legitimate matchup, not a validation error.

**The size of the cast is a field, and it refuses to destroy a pick** (6.2). `setPlayerCount`
in `seasonForm.js` grows by appending empty seats and shrinks by dropping empty seats off the
end, **stopping at the last assigned one** and saying where it stopped. That is
`applyDefaults`' rule from the other side — nothing may overwrite a model the user chose —
and the per-row ✕ is still the deliberate way to take an assigned seat out. Three things go
with it:

- **The floor is `MIN_PLAYERS`, and there is only one floor message in the app.** The field
  carries `min` from that constant, exactly as the ✕ button has always refused below it; the
  wording belongs to `validateSeasonConfig` and must not be repeated in a view.
- **`MAX_SEATS` (40) is a ceiling on what the *field* will build**, so a slipped keystroke
  cannot ask for a thousand model pickers. It is not a rule about the game — there is no
  legal maximum — which is why it lives in the view and nothing else reads it.
- **The count commits on `change`, not `input`.** Seats are rebuilt on commit and the page is
  remounted, so a per-keystroke handler typing "12" clamps the "1" to the floor and lands the
  "2" on a five. The remount then hands the caret back with
  `focus({ preventScroll: true })` — a plain `focus()` scrolls the page to the field somebody
  is already looking at, which is how it was caught in a screenshot.

## Architecture

Dependency-free vanilla ES modules — the spec asks for HTML+JS playable locally, and nothing so far has needed more.

Views are **functions returning a DOM node**, not components. `src/app.js` mounts one at a time and fires a `view:teardown` event on the outgoing node; any view holding a timer or interval must listen for it (see `views/day.js`, which would otherwise keep playing after navigation).

| File | Responsibility |
|---|---|
| `src/app.js` | Route table, mount/teardown, breadcrumbs |
| `src/router.js` | Hash routing, `:param` capture |
| `src/store.js` | Season CRUD + validation, `localStorage` persistence, the inverse of a day |
| `src/openrouter.js` | Model catalogue: fetch, 24h cache, offline fallback |
| `src/llm.js` | OpenRouter chat completions — every LLM call goes here |
| `src/env.js` | Reads `.env` at runtime; `openRouterKey()` returns null for a placeholder |
| `src/schedule.js` | The day's phases, each naming a location (see above) |
| `src/emotions.js` | The twelve emotions, and the one place a model's answer is validated |
| `src/sim/intent.js` | Who acts next: urgency, one voice per room, the tie that interrupts |
| `src/storage/files.js` | The folder on disk: FSA store, remembered handle, `memoryStore` |
| `src/storage/state.js` | The store always written: IndexedDB, and the one-time import off `localStorage` |
| `src/storage/vault.js` | The on-disk layout, reading a whole vault back, and the merge two tabs share |
| `src/storage/transfer.js` | A season in a file: the download, and reading one back |
| `src/world/palette.js` | The fixed per-seat player colours, and the same colour at an alpha |
| `src/world/chart.js` | The two vote charts: derived from the log, drawn over the stage |
| `src/world/ceremony.js` | The registry of stage animations: one contract, one ticker |
| `src/world/thoughts.js` | The inner-thought cards: which beat gets one, and the card itself |
| `src/world/title.js` | The phase title card, and the quieter one that says which boat this is |
| `src/world/roster.js` | Who is on screen and which model is playing them — read off the stage's labels |
| `src/world/preferences.js` | Who wants to be a Toad, and who was chosen: the lookup the roster's rows read |
| `src/world/choosing.js` | Day 1's choosing on camera: the shut-eye window, Molly's circuit, the face as she passes, the touch |
| `src/world/robes.js` | The Toads' robed arrival: the file-in, the hold, the unhooding |
| `src/world/sealing.js` | The envelope written, sealed, left, and collected |
| `src/world/staircase.js` | The ending screen: the endless stair, and the card over it |
| `src/world/credits.js` | The ending titles: who played the day, their notebooks, and the roll's clock |
| `src/world/field.js` | The competition's props naming themselves, one label at a time |
| `src/world/locations.js` | Rooms as structures: walls, objects, where occupants stand — and, for the hall alone, a room built to the size of the cast |
| `src/world/items.js` | The twelve portable item kinds, and where equipment is laid out |
| `src/world/iso.js` | Isometric projection and the wireframe primitives |
| `src/world/stage.js` | `buildScene` (data) + `renderScene` (SVG) |
| `src/views/*.js` | One file per route |
| `src/components/modelPicker.js` | Searchable model combobox |
| `src/components/markdown.js` | The Markdown subset the prompts use, rendered to DOM |
| `src/components/detail.js` | A log entry's payload as one box per property |
| `src/components/popup.js` | The title-bar popups: a master-detail modal shell |
| `src/defaults.js` | The model line-up a new season starts with |

### Fitting the window

**The owner's real viewport is about 1536 x 718 CSS px** — a 1920x1080 screen at 1.25 device
pixel ratio, minus Chrome's chrome. Headless screenshots at 1920x1080 are misleading; check
against ~718px of height, or drive the real browser.

The day player is a **fixed-height app, not a scrolling document**: `body` is a flex column,
`body:has(.player-page)` sets `height: 100dvh; overflow: hidden`, and the layout hands the
remaining space to the scene. Three things this depends on:

- `.player-layout` must be `align-items: stretch` on this page — the base rule uses `start`,
  which lets the stage column size to its content and overflow the row.
- Every ancestor of the scene needs `min-height: 0`, or a grid `1fr` row refuses to shrink.
- The caption is absolutely positioned over the scene's empty bottom-left corner, and the
  log list scrolls inside its own panel.

Dialogs cap at `calc(100dvh - 2rem)` with sticky actions, so the buttons stay reachable.

**A dialog's own width has to be chosen for the type scale, not inherited from a smaller
one** (2.25). `.modal` was `max-width: 560px`, picked when the type was 100%; at 156% that
is about 359px of dialog, and "Regenerate from this line?" measured its three buttons at
679px inside a 543px column. Two things made that worse than a bit of spill: a grid item's
automatic minimum size is its *min-content* width, so the `nowrap` action row set the
column and every paragraph was laid out at 679px; and **`overflow-y: auto` computes
`overflow-x` to `auto` too**, so instead of overflowing visibly the dialog grew a
horizontal scrollbar and cut every line of prose in half. It is now
`width: min(720px, calc(100vw - 2rem))`, `.modal > * { min-width: 0 }` so nothing inside can
set the width, and `.modal-actions` wraps again — the *row* gives way, never a label, since
a two-line "Whole day instead" stops reading as one choice. `.quoted-line` and `.modal p`
carry `overflow-wrap: anywhere`, because a quoted line is a model's own words and can be
one long token. `tests/ui.html` opens the real dialog and asserts `scrollWidth <=
clientWidth`.

**The control bar is a fixed 66px and nothing on it wraps** (2.22). It used to
`flex-wrap: wrap`, so the moment the call info grew — "2 calls — 7s" is wider than
"generating…" — it took a second row, shoved the stage down, and sprang back a second
later. Every child is `flex-shrink: 0` except `.transport-position`, which is the one
thing allowed to give ground: it takes the leftover width and then `fitTransportText`
scales its own type to fit, and below `MIN_TRANSPORT_TEXT_PX` of room it hides rather than
showing a few pixels of a model name. `fitFontSize` is pure and exported so the arithmetic
is testable without a layout. **`min-width: 0` is the other half** — a grid item's default
`min-width: auto` is its min-content width, which with nothing shrinkable became the sum
of the buttons and pushed the whole page wider than the window.

**Layout sizes must not be in `rem`.** With the type scale at 156%, `18rem` is 450px — the
log column swallowed the stage. Widths and max-heights are in px or vw; only text is in rem.

**The log column is draggable.** `.layout-divider` sits between the two grid columns and
writes `--log-w` on `.player-layout`; the width lives in view state and is re-applied on
every render, because the whole layout is rebuilt on each beat. The pointermove/pointerup
listeners go on `document`, not the handle — the handle the drag started on is gone by the
next beat. The width persists through `getPref`/`setPref` in `store.js` (key
`treacheroustoads.prefs.v1`), which is kept apart from season data.

**Spacebar plays and pauses** (section 12 point 2), and the listener is on `document` for the
divider's reason — focus is wherever the user last clicked — which makes it the same class of
thing: it is **removed on `view:teardown`** in `views/day.js`, or the next view keeps a
Spacebar handler for a player that is gone.

- **It goes through `togglePlay()`, which *is* the Play button's handler**, extracted rather
  than reimplemented: a key that "also plays" is a second definition of playing, and the two
  would drift the first time the button learned a fourth case. The button's empty-day branch
  comes with it, so Space on a day with nothing in it asks to generate — not destructive,
  because every path that clears a day still passes `confirmDiscardDay` (2.16).
- **Four guards, in the order they matter.** A **field** wins (`isTypingTarget`, read off the
  event's own target, and `isContentEditable` is what covers a `contenteditable` *ancestor*; a
  `<select>` is on the list because Space opens it). A **dialog** wins — every dialog and
  popup in the app mounts a `.modal-backdrop` on `document.body`, so one selector covers all
  of them, and this is a real fault rather than a hypothetical: the generate dialog's own
  labels are perfectly space-able. A focused **button** keeps its own Space, which the browser
  turns into a click, or the shortcut fights the transport after a mouse press leaves one
  focused. And only then `preventDefault`, or the browser scrolls as well.
- **Teardown is not a render**, so the transport's label still reads "Pause" afterwards. The
  honest observable for "the handler is gone" is therefore the **playhead**, not the label —
  and not `defaultPrevented` either, because `tests/ui.html` mounts a dozen day views and
  removes their hosts without ever dispatching `view:teardown`, so `document` really does
  carry every one of their listeners. That is a leak in the test page, not in the app.

### Layout and type scale

The shell spans the **full viewport width** (`.app` has no max-width) — season cards flow
into an auto-fill grid, and the player's log column is `clamp(18rem, 24vw, 30rem)` so it
grows with the window without swallowing the stage.

`html { font-size: 156% }` is the single type-scale knob: everything in the UI is sized in
`rem`, so changing that one value rescales the whole interface. **In-scene SVG text is the
exception** — `.iso-label`, `.iso-room-label`, `.iso-bubble-text` and `.iso-bubble-header`
are in SVG user units and are scaled by hand. If you change `.iso-bubble-text`, update the
geometry constants in `speechBubble()` (`lineHeight`, `padX`, `BUBBLE_PAD_TOP`,
`BUBBLE_PAD_BOTTOM`, `CHAR_W`) in the same edit, or the text will overflow its box; the
header has its own pair (`HEADER_CHAR_W`, `HEADER_BOLD_CHAR_W`) under the same rule, plus
`BUBBLE_TAB_H` and `BUBBLE_TAB_BASELINE` for the tab it sits in. `.iso-bubble-model` is
`text-transform: uppercase`, and capitals are much wider than the face they were first
measured against; the name is **21px** against the model's 14px (4.11, then 4.12), and
`HEADER_CHAR_W` and the tab's two constants were re-measured for that in the same edit — both
times, which is what makes this a rule rather than a habit.

**Weight counts as a change of face here.** 4.8 made every word in both boxes
`font-weight: 700`, and the answer to "does `CHAR_W` have to grow?" was reached by
measuring, not by assuming: the worst realistic 34-character line goes 291.8 → 312.3
user units bold, against 377.4 of inner width, so 11.1 stands and the comment in
`iso.js` records the measurement. `tests/ui.html` puts the *rendered* bold line against the
box, which is the check that actually holds this.

### Speech bubbles read themselves out (2.8)

`wrap()` **never truncates**. It used to cut at two lines and add an ellipsis, so a long
speech was simply lost. Instead the bubble is a **two-line window over the whole line**
(`BUBBLE_MAX_LINES`), and the words light one at a time like karaoke:

- **The window is fixed, the text scrolls.** Height stays `visible * lineHeight`, so
  `BUBBLE_HEADROOM` — and therefore the stage's zoom — never has to grow. The current line
  is held at the *bottom* of the window, so the line before it stays readable.
- **It scrolls by whole lines, and only when the highlight leaves the window.** The spec
  says "not continuously": there is no CSS transition on the words either, because a fade
  smears two words together.

  **This rule now covers two renderers, and it is the rule rather than the code that is
  shared.** The bubble is SVG and lays its own text out by measuring characters (`wrap()`,
  `BUBBLE_MAX_LINES`); the inner-thought card is HTML with real line boxes, so the same
  behaviour comes out of `lineScroll()` and `followWord()` in `thoughts.js` — `scrollTop`
  snapped to a multiple of the line height. Fixed window, whole lines, lit line at the
  bottom, no smooth scroll, and nothing at all if the text already fits. **Anything else
  that ever reads a line out word by word gets the same four rules and a third
  implementation**; see "A frog thinks out loud, on a card" for the traps the HTML one paid
  for (screen pixels versus layout pixels, and a card built off-document having no layout to
  measure).
- **The bubble owns its own repaint.** `speechBubble()` returns a node with an
  `update(word)` method that redraws *only* the text group. Going through `render()`
  instead would rebuild the whole stage five times a second — and restart the emotion pop
  with it, which is why the badge is deliberately outside what `update` touches.
- **Width comes from the longest line of the whole speech**, not the visible ones, so the
  box does not jitter as it scrolls.
- **`state.word` lives in the view**, so a re-render caused by a generation event redraws
  the bubble where the highlight had got to instead of snapping back to word one. Every
  place that changes the beat resets it — and **only** those places (section 3, bug 3).
  `play()` used to reset it too, which restarted a paused line from its first words and
  threw a paused *card* back to the top of a thought lit six lines down, since both windows
  are derived from the lit word. It changes no beat, so it now resets nothing; `goToScene`
  and `stepLine` still do, because landing somewhere fresh starts at word one.
- **A word is held for as long as it is long.** `WORD_BASE_MS + chars * WORD_CHAR_MS`,
  tuned so a five-letter word lands on the ~520ms 1× pace. A flat rate gave "a" and
  "cartographer" the same moment, which stutters on the short ones and skims the long ones.
  A word that ends a sentence is timed as if it had `SENTENCE_PAUSE_CHARS` more, which is
  what makes the line breathe at every full stop.
- **The karaoke is a chain of timeouts, not an interval**, because every word now waits a
  different length. `state.word` indexes the durations, so restarting mid-line — which the
  speed slider does — picks up from wherever the highlight is.
- **A beat lasts exactly as long as its words take**, plus a tail: `beatMs()` sums the
  same per-word durations from `wordDurations()`, with a `MIN_BEAT_MS` floor and **no upper
  cap** — the old 5.2s ceiling was the other half of why long lines were unreadable. Both
  are pure and exported, so the pacing is checkable without a running player.
  `speechWords()` is the one place the player and the bubble agree on how the line splits;
  re-splitting in the view would drift from the wrap.
- **A word not yet reached is `--word-unsaid`, and it is one token for both boxes** (5.11).
  It was `--text-muted` in the bubble and `#a9c2b9` on the card — which had no rule of its
  own and simply inherited `.thought-text` — so the same sentence receded a third further in
  one box than in the other. `#718d83` is 32% darker than the bubble's old value and 52%
  darker than the card's, and 5.3:1 against both fills. It is deliberately **not**
  `--text-muted`: that token is every caption, label, log row and timestamp in the app, and
  darkening it would restyle the game to fix two karaoke boxes. `tests/ui.html` asserts both
  boxes resolve to the token, that the three-way ladder still climbs, and that
  `--text-muted` is untouched.
- **The current word is white, and every word is bold** (2.17, 4.8). It briefly took the
  speaker's colour, which is darker than the text around it — so the "highlight" read as
  the word being dimmed. It was then the *only* bold word, which was the other half of the
  problem: bold is wider, so lighting a word grew it and shoved its neighbours along, five
  times a second. `.iso-bubble-text` carries `font-weight: 700` for the whole box now and
  `is-now` sets colour alone, so the advance is constant and nothing reflows. Same in the
  card (`.thought-text`). `wordMs()` combines `WORD_MS` (520, the 1× pace) with the speed
  the user picked; it is the only place the two meet.

### The bubble says who is talking, on a tab (2.32, 4.4, 4.11)

The speaker's name in their own seat colour, then `shortModelName(player.modelId)` in bold
**capitals** in parentheses. Molly gets one too — she is a configured model like anybody.
`speechBubble({speaker: {name, model}})`; omit it and the box is the size it always was.

- **It is a tab glued to the top of the box, not a row inside it.** 2.32 chose the opposite
  — "above costs the same headroom and reads as a separate object" — and **4.4 reverses that
  on purpose**: Konrad wants the title read as a separate object, divided from what was
  said. The half of 2.32 that was engineering rather than taste is kept, and is a rule: the
  tab carries **the box's own dark fill**, because a transparent label over a lit scene is
  illegible; and it is **glued**, sharing the box's top edge with no gap. The tab's path has
  no bottom segment at all — what closes it, and what fills it, is the line the box already
  draws — so there can never be a second line between the two, or a gap to tune.
- **It is measured into the box width.** On a short line the name plus the model is easily
  the widest thing there, and `width` takes a maximum over `tabW` too. A tab wider than the
  box's top edge would hang off the corner; `tests/index.html` walks four name/model pairs
  and asserts it never does.
- **The headroom went 145 → 150 → 154, and both steps are decisions, not slips.** 4.3 + 4.4:
  the old header cost `15 + 6 = 21` *inside* the box, the tab costs `BUBBLE_TAB_H`
  *outside* it, `BUBBLE_PAD_TOP` came down 9 → 6 (the 9 was tuned to clear a header cap that
  is no longer there), and `BUBBLE_PAD_BOTTOM` went 9 → 15 to get the emotion badge off the
  last line. Then **4.12 took the name to 21px**, which took the tab 23 → 27 and the headroom
  150 → 154. `BUBBLE_HEADROOM` is still written as arithmetic on those constants so
  they cannot drift, and the test asserts a two-line bubble *with a tab* lands exactly on it.
  **2.32's claim that "in most rooms the tallest wall binds `minY`" is optimistic** and has
  now been measured twice: of the ten day-1/day-2 scenes, six are bound by the headroom — they
  rezoomed 1.1–1.5% for 4.4 and another 0.9–1.2% for 4.12, invisible in a screenshot but real.
  Only the castle hall (greeting, chats, afternoon) and the ending card are wall-bound, and
  the hall's slack is down to 8.7 units. See `.claude/iterations/34-the-two-text-boxes.md` and
  `36-five-small-tweaks.md` for the two tables.

  **There is nothing left to pay with.** 4.4's five units were funded out of the header row it
  replaced and the top padding; **4.12's four are not funded at all**, because `BUBBLE_PAD_TOP`
  is already at the six units a line of speech needs and `BUBBLE_PAD_BOTTOM` is *solved*
  against the badge (`padBottom >= EMOTION_BADGE_R - 5`). A third increase for this box has to
  come out of the frogs, the two-line window or the badge, and that is a decision to put to
  Konrad with the number rather than to take.
- **The header text is outside `lineGroup`.** `bubble.update(word)` rebuilds only that
  group, five times a second; a header inside it would flicker on every word.
- **The name is bigger than the model, and now bigger than the speech** (4.11, 4.12): 21px
  against the model's 14 and the line's 18. All three were 14px and the name read as small
  print; only the name has grown, which is what makes it the bigger rather than everything
  being louder, and a *label* is allowed to outrank the prose beside it. `HEADER_CHAR_W` moved
  8.8 → 10.7 → **13.2** in the same edits, each time re-measured rather than scaled: the widest
  name the game has produced measures 12.09 units a character at 21px, and 13.2 keeps the 9%
  of margin the constant has always had. `HEADER_BOLD_CHAR_W` has never moved, because the
  model has never moved.
- The emotion badge still rides the box's *bottom*-left corner, and the act variant (2.29)
  gets a tab too — dotted, like its box.

### The addressee's name is framed, and it had to be measured (section 8 point 2)

A line aimed at somebody reads `→ Corvin: …`, and that run now sits in a chip in **the
target's** seat colour — a stroked rounded rect with the same colour behind it at
`fill-opacity: .16`. `speechBubble({to, toColor})`; omit `toColor` and the run is drawn
exactly as it always was.

- **It is measured off the glyphs, never counted in characters, and that is the whole of the
  design.** The arithmetic version was written first and cannot work. A line is one
  `<text x="0" text-anchor="middle">`, so the browser centres it on its *rendered* width —
  `CHAR_W` is 11.1 and a real bold 18px line measures about 8 units a character, so a frame
  placed from `-line.length * CHAR_W / 2` starts a couple of characters left of the text and
  is a third too wide. And the error is content-dependent: a line of `i`s and a line of `W`s
  centre in different places, so no single per-glyph constant fixes both the origin and the
  width. `frameTo()` takes `getBBox()` on the words it marked and there is no constant at all.
- **So it needs a layout, and `day.js` has the place for one.** `renderScene` builds
  detached, where every bbox is zeroes; the bubble node carries a `fit()` and
  `frameAddressee()` sits at the tail of `render()` beside `followThought()` and
  `fitRoster()` — **the fourth and last thing at that tail, same shape, same reason**
  (there were five until section 18 point 3 took `fitPrefs` away with the strip it sized).
  The karaoke's
  own `bubble.update(word)` runs mounted and re-measures itself, so a scroll needs nothing.
  Detached, the frame is simply absent (which is what `tests/index.html` sees, so markup goes
  there and every measurement goes in `tests/ui.html`).
- **It costs no headroom, and could not have been allowed to.** The rect is drawn behind
  glyphs that are already placed, so the box's path is byte-identical with and without it —
  asserted on both pages. `BUBBLE_HEADROOM` sets every scene's zoom, 4.12 spent the last of
  the slack, and `BUBBLE_PAD_BOTTOM` is solved against the emotion badge (4.3).
- **`BUBBLE_TO_PAD_X` is 2.5 because of the space after the colon.** A space of this face at
  18px advances about 4.7 units and the frame is measured to the run's *ink*, so at 4 either
  side the frame's right edge landed on the first glyph of the next word — measured at
  **-0.0 units of gap**, and the sentence read as starting inside the chip. 2.5 leaves about
  1.7. `tests/ui.html` prints that gap in its own label.
- **The words are marked, not tinted.** Painting them in the target's colour was the obvious
  other half and it fights the karaoke: a word is `--word-unsaid` before it is spoken,
  `--text` after and white while (2.17, 5.11), and a word wearing a seat colour instead is a
  word the reader cannot tell has been said. The **chip** carries the colour; the words stay
  part of the sentence. A hairline outline alone is almost nothing at the size a bubble is
  drawn, which is what the wash is for.
- **`data-to` carries the wrapped line, and there is one rect per line.** The run can in
  principle straddle the wrap (it takes a name of about 32 characters, since `wrap` breaks on
  whole words and the prefix is always at the start of the line), and a run scrolled out of
  the two-line window has no glyphs drawn and so gets no rect at all — which falls out of
  `paint` only drawing the visible lines rather than needing a rule.
- **How many words the run is is counted, never assumed to be two.** `toPrefix(to)` is the
  one place the prefix is spelled — `speechBubble`, `speechWords` and the log row all go
  through it — and `→ Player 2:` is **three** words, which is what the day player passes for
  every seat until somebody introduces themselves.
- **The colour comes from the season's seat, not from the stage.** `seatColorOf` (2.33) is
  already that lookup, `HOST_COLOR` for Molly included: she has no seat and she can be spoken
  to, and a line addressed to somebody the shot does not draw still has a colour.

### The badge stopped biting the last line (4.3)

The badge is centred `6` under the box's bottom edge with `EMOTION_BADGE_R = 19`, so it
reaches **thirteen units back up into the box**. With one `padY` of 9 the last line's
descenders were inside that arc, and the badge is *filled* and drawn after the text, so it
took a bite out of them.

The lever chosen was **more bottom padding**, which is what the point asks for in words, and
the vertical padding is therefore two constants rather than one doubled:
`BUBBLE_PAD_BOTTOM = 15`. Solved rather than nudged — `48 + padBottom + 6 - R >= padTop + 46
+ 3` reduces to `padBottom >= R - 5`, so 15 leaves four units clear of a measured 5.0-unit
descent, independently of the top padding. **It cost five units of headroom** (see the table
above); the two levers not taken were moving the badge down, which spends its clearance
against the frog's own head, and shrinking it, which 2.18 sized deliberately for the stage.

**Model names are secret to the players, and there is a test that proves it.** Nothing has
ever put a model id into a prompt — `agents.call()` takes `who` (a name) separately from
`model` — but "prompt-wise" is a safety property, so `tests/sim.html` runs two whole days on
a season of sentinel model ids, captures every `{messages, schema, who}` the simulation would
send, and asserts the sentinel appears in none of them, in no personal log, in no private
note, and nowhere in the day's entries except the debug `call-log`. It also asserts every one
of the call purposes was exercised, so the block cannot pass vacuously — and since
2.41 the same harness carries a second canary, in every private thought (see "A frog thinks
out loud, on a card").

### Who acts next, and the vote, are drawn as charts (2.33)

`src/world/chart.js` is both charts and it is **pure**: `chartFor(entries, entryId, ctx)`
returns plain data or null, `chartPanel(data, {animate})` returns a node, and neither touches
a session, a player or a layout. Small names in seat colours, bars in the same colour.

- **Chart A, the floor.** The round of intents (2.5) behind whatever is on screen. `engine.js`
  now records the round **twice** in the same `the-floor` entry: the sentence the log panel
  prints, and `detail.floor` — `{playerId, roomId, urgency, intent, act, because, won,
  canTalk, interjecting}` per player. A chart cannot be drawn from a formatted string and
  re-parsing one would be a lie waiting to happen.
- **Chart B, the ballot.** Built from the **revealed** votes only, which `ceremonies.js`
  already writes as `detail: {vote, targetId}` in reveal order, with `detail: {tally}` (and
  `tie`) on the closing entry. It accumulates a bar at a time as the papers are read.

Five rules:

- **Derived, never stored.** No chart data reaches the episode, a scene, a beat or any entry.
  `the-floor` has an empty audience by construction and `formatForPrompt` only reads
  `entry.text`, so the structured round is unreachable from a prompt or a personal log — the
  hard rule of 2.5 is preserved by construction, and asserted. It also means a day reloaded
  from disk redraws both charts, exactly like `itemsUpTo` rebuilds the field.
- **Continuous, not an interstitial.** A lookup of state at a point in the log: the latest
  round in this beat's phase, narrowed to this beat's room, up whoever is talking. A round
  never crosses a phase boundary, and one chart shows one room (five boats are asked at once;
  the camera is in one of them).
- **The empty round is charted like any other.** A round where nobody wants the floor is what
  *ends* a phase, and a row of zeroes is the only thing that explains that. Everyone keeps
  their row, marked `is-quiet`, with the word "quiet" instead of a 0, and a note saying so —
  an empty chart with no sentence reads as one that failed to load. Since section 9 the
  **first** such round also wears `SILENCE_KICKER` above the panel, in gold, read off
  `detail.askAgain` and never re-derived from the bars: both empty rounds of a pair look
  identical in their own data and the label is true of only the first. It is the one thing
  drawn above the icon; `.stage-chart-kicker` is clamped to two lines like the note, because
  the floor chart is bottom-anchored and everything added to its head is height taken out of
  the band the bubbles live in. **And since section 12 point 3 its background blinks** — see
  "The silence label blinks, on the wall clock" below.
- **It animates once per *round*, not once per render or once per beat.** Same trap as the
  emotion pop (2.21), but keyed on `chart.key` in `chartedKey`, because a continuous chart on
  a beat key would replay its bars on every line of the round. `is-settled` turns it off.
- **Bottom-right, absolutely positioned.** Not top-right: a bubble is always drawn *above*
  its frog and the cast stands centre-floor, so the top third belongs to the bubbles and a
  right-hand speaker ran straight into the panel — visible only in a screenshot. The
  bottom-right corner is empty in every room for the same reason the caption owns the
  bottom-left one. Rows use `line-height: 1.3`, not the body's 1.6: nine frogs in one room is
  a legal cast and at the inherited leading the panel climbed back into the bubbles.

  **That rule is the floor chart's, and 5.7 measured where it holds.** The ballot is
  **top**-right now, and the difference between the two charts is the whole argument: the
  floor chart is up all day, in every room, while somebody is talking; the ballot is up in
  *one* room during *one* ceremony, and that room is a ring. So the question has an answer,
  and it was got by walking every beat of a real Round Table at 1536×760 and reading the
  bubble's rect off each: **no bubble's right edge passes 69% of the frame's width — except
  Molly's, at 72%**, because she stands at the ring's `gapTop`, which projects to the top of
  the frame and right of centre. The panel's left edge is at 76%. So the corner is free, and
  **the panel's 244px is a measured ceiling rather than taste**: Molly's box lands within a
  pixel of it, and every pixel of extra width would be a pixel taken out of what she says.
  `tests/ui.html` holds the ballot to the floor chart's width for exactly that reason.

### The tally is bigger, and it grew inwards (5.7)

"Bigger" had to come out of the panel rather than out of the frame, so `.stage-chart.is-ballot`
keeps the width and spends everything else: 13px bars against 8, `.78rem` names against `.7`,
a `.72rem` title in full-strength text, and a 116px name column. Four things worth keeping:

- **It grows downward.** `top: 12px; bottom: auto`, so a tally two papers long starts where a
  tally nine papers long starts — which is the direction an accumulating count should grow in,
  and is also what stops it reading as the floor chart's panel with different words in it.
- **The name column was measured, not guessed.** At 88px "Fennel" came out as "Fen…" and at
  100px "Bramble" as "Bram…", which is worse than the smaller name it replaced; the longest
  name this game has produced wants 103px and the winner's `▸` marker eats the rest. The
  **track** gives up the difference — a tally's bars are read against each other, and the
  count is printed beside every one of them. `tests/ui.html` asserts no name is cut short.
- **The head's icon is funded, not spent.** `.stage-chart-title` went to `line-height: 1.2`
  from the body's 1.6 in the same edit, which pays for all but 4px of the 24 the icon costs;
  and `.stage-chart-note` is clamped to **two lines**, which gives back 27px on the case that
  needed it most (a tie between eight candidates names all eight). Net, a five-bar ballot is
  **245px** tall where it used to be 277 — *shorter*, with bigger bars in it. Same rule as
  `BUBBLE_HEADROOM`: a panel that already reaches the frame's top edge at six rows cannot
  simply be given more.
- **The whole panel has to fit the frame**, and `tests/ui.html` asserts it. At nine players
  and eight candidates it is 330px against a 366px frame; top-anchored, an overflow clips the
  *note* off the bottom, which reads as a rendering fault rather than as a full panel.

**The two icons** are in `chart.js`, not `iso.js`: 24-unit stroke-only inline SVG on
`currentColor`, drawn above each title. `chartIcon(kind)` returns null for a kind with none.
The floor's is a speech balloon with an exclamation in it — the bars under it are *urgency* —
and the ballot's is a marked paper going into a box. A raised hand was drawn for the floor
first and is mush at 20px: a hand needs fingers, and four strokes inside twenty pixels is a
smudge. They are **not** world glyphs and must never be taken from `iso.js`'s catalogues;
only `s()`, the namespace helper, is borrowed.

### A frog thinks out loud, on a card (2.42, 2.49 — three a loop since 5.10)

`src/world/thoughts.js` is the third module in the `chart.js` / `choosing.js` shape — pure,
derived, and reading a room no player can see. `thoughtsFor(entries, entryId, ctx)` returns
an **ordered list** of cards for a beat (`[]` for almost every beat in the day) and
`thoughtCard(card, {word, animate})` returns a node with its own `update(word)`. **Two**
sources feed the same object, and nothing downstream knows which:

- **2.42, as 5.10 leaves it** — the first round of the loop that gave somebody the floor to
  **speak**: one card after that one player's line, holding their `because`. Only their
  *first* appearance since that round, or it would fire on every later line of a frog who
  happened to open the phase.
- **2.49** — the loudest and the quietest of that loop, asked "how do you feel, what do you
  think?" and answered into `the-thoughts`.

**Three cards a floor loop, and 5.10 is the whole of that number.** Konrad watched a
ten-player competition put **six** boxes on screen and the point is a *reduction*: it lists
what survives, and two things are not on the list.

- **2.41's half-the-room is deleted**, and `pickHalf` with it — a quiet round is now worth
  nothing on its own, only the two reflections the engine wrote before the closing line. Do
  not reintroduce it without a point that asks for it.
- **`won` is not who won the floor.** `chooseFloor` pushes *every* non-speaker into the
  winners — three frogs can haul on the same rope, which is the point of that rule — so
  testing `row.won` gave a card to everybody who moved, handled something or pulled a face,
  four of them in Konrad's round and one of them an `idle` frog explaining why it wanted a
  floor it never used. `tookTheFloor` wants `won && canTalk`, highest urgency, and on an
  **exact** tie — the one case that legitimately puts two voices in a room, where urgency
  cannot separate them by definition — the one who was **not** interrupting.
- **The unit is the floor loop, not the phase**, because since 5.9 those differ: the arrival
  runs one leg per boat and `closeFloor` writes a closing line at the end of each.
  `legStart` walks back to the previous `detail.floorEnd` of the same phase and bounds both
  sources; nothing new is recorded for it, because 5.9 already put the boundary on the log.
  Unbounded, boat two replayed boat one's reflections underneath its own — **four** asked
  cards on one beat, since a reflection carries no room of its own.
- **The opening winner is picked across the round, not per room.** A leg can hold two rooms
  (the morning chats span the hall and the quiet corner), and per-room would make "three a
  loop" true of one room while the phase quietly showed four. Across the round, such a leg
  opens on exactly one card, in whichever room the loudest voice was in.
- **`detail.floorEnd` and `detail.quiet` stay on the log.** The closing line is a real beat
  that 2.49's cards hang on and that `chart.js` reads the round behind; what 5.10 changed is
  only what the viewer is shown on it.
- **It needs no regeneration.** A card is a lookup over `detail.floor` (since 2.33),
  `because` (since 2.5) and `the-thoughts` (since 2.49), so a day already on disk plays three
  cards a loop on the next reload — the opposite standing position from a marker written at
  generation time.

**The room is not what decides that something is a card** (2.50). `the-thoughts` says *who may
read this*, and 2.50's "how do you feel, with Molly passing?" answers that the same way while
being explicitly not a card — only a face over a frog's head. So `detail.thought.kind` says
which sort it is and `CARD_KINDS` is the positive list of the kinds `askedCards` builds from:
an unknown kind gets no card rather than needing to be excluded, and an entry with no `kind`
is a reflection, which is all the room used to hold.

**It is HTML over the stage, not SVG inside it** — the same decision `chart.js` made and for
the same reason: the viewBox would make a card of prose tiny in a wide room. Only the frog is
SVG, in a viewBox of its own taken from `FROG_REACH`, `FROG_RISE` and
`frogScale({build: MAX_BUILD})`, so it is the same size in every room. It costs no headroom,
so `BUBBLE_HEADROOM` — the number that sets every scene's zoom — was not touched.

The karaoke is genuinely re-used: `speechWords()` still splits the line, `wordDurations` and
`beatMs` pace and hold it, and no new pacing constant exists. **The card owns its own
repaint**, like the bubble, and the ticker looks for `.thought-layer` first — a card is up
*instead* of the bubble, never beside it.

**The card is as large as the frame allows, and that means wide** (4.7). `.thought-card` is
`min(860px, 92%)`, up from `min(660px, 80%)` — and it was the *percentage* that bound, so
raising the pixel cap alone would have done nothing. It grew sideways because at the owner's
1536 × 718 the stage frame is about 330px and the card is already at its own
`max-height: calc(100% - 32px)`: the **frog column** sets the height (148px of drawing plus
4.9's identity row), not the text, so the text window has room it was not using and the card
has none at all. The type went 1.05 → 1.15rem with it.

**A card is held longer than a line of the same words** (4.7): `cardMs()` is `beatMs()` plus
`CARD_TAIL_MS / speed`. A card is an interlude and the viewer has just been shown the inside
of somebody's head; the beat's own 900ms tail is tuned for a line with the next one already
coming. Divided by the playback speed like every other duration in the player — **never a
fixed wait** — and pure and exported so the pacing is checked as arithmetic. `beatRemainingMs`
uses it too: a card resumed part-way still owes its pause at the end.

**And it scrolls, by 2.8's rule** (section 3, bug 2). `.thought-text` is a 215px window over
the thought — exactly five line boxes, and it wants to stay a whole number of them because
`lineScroll` snaps `scrollTop` to them — and for three iterations nothing scrolled it, so a long
thought was lit word by word past the bottom edge where nobody could see it. `lineScroll()`
is the arithmetic (pure, five numbers in, a `scrollTop` out) and `followWord()` the one
layout read that applies it; `paint` ends by calling it, so the window follows the highlight.
Five things it rests on:

- **Derived from the lit word, never remembered.** The card is a *fresh node* on every
  render, so there was never anywhere to keep an offset. Same argument as `state.word` living
  in the view.
- **`offsetTop`, never `getBoundingClientRect`.** A rect is in *screen* pixels and
  `scrollTop`/`clientHeight`/`scrollHeight` are in *layout* pixels, and `.thought-card`
  animates `thought-in` from `scale(.94)` — so for the first 320ms of every card the mixed
  arithmetic is wrong by exactly that factor and the window scrolled a line late. That is
  also why `.thought-text` is `position: relative`: unpositioned, a word's `offsetParent` is
  `.thought-card` and every offset is taken from the wrong box.
- **`render()` has to ask again after mounting.** Every render builds the card off-document,
  where `clientHeight` is 0 and there is nothing to measure, so `node.follow()` exists and
  `followThought()` sits at the tail of `render()` beside `restoreDetailScroll()` — the same
  shape and the same reason, one level down. Without it a *paused* card that a wait-ticker
  frame rebuilt came up at line one of a thought lit six lines down.
- **A thought that fits never moves.** `scrollHeight <= clientHeight` returns 0. Most
  thoughts are two lines and a jump on one of those is worse than the bug.
- **`paint` emptying the box does *not* reset `scrollTop`**, which is worth knowing because it
  looks as though it must. It empties and refills in one synchronous block with no layout read
  between, and Blink clamps lazily — force a layout mid-rebuild and the offset does collapse.
  The hazard is real; the code never reaches it.

**The highlight is italic, because everything in the box is** (4.10). `.thought-word.is-now`
carried `font-style: normal`, so the lit word stood upright in a paragraph of italics and
read as a different voice rather than as the same sentence being read out. 2.17 survives it
untouched — the word is still white, and still never tinted with the seat colour; only the
slant changed. And since 4.8 the weight is set once on `.thought-text` rather than on the
lit word, so **colour is now the whole of the highlight** in both boxes.

**The card says whose head it is, under the frog** (4.9). The title line at the top already
says it in a sentence, but the frog is where a viewer's eye is: `.thought-who` is the name in
the seat's own colour with `card.model` in bold capitals under it — the same two parts as the
bubble's tab, so the two boxes that hold text agree. `card.model` arrives **already
shortened** (`modelOf` in `day.js` runs it through `shortModelName`), so this must not
shorten it again. One thing it broke: the two thought-trail dots were absolutely positioned
against `.thought-frog`, and a name row makes that column both taller and — a long model id
is wider than 148px of frog — wider, so the dots drifted up and right off the head. They live
in `.thought-frog-art` now, which is the drawing's own box. Seen in a screenshot, which is
the only way it shows.

**The card says which team, and the moment is what makes that hard** (5.12). A chip above the
frog's head: green ground for Frogs, red for Toads, black text, the **words** on it because
red and green alone are no distinction to a viewer who cannot tell them apart. `TEAM_COLORS`
and `TEAM_INK` are in `palette.js` **outside** the player palette — the third pair after
`ROBE_COLOR` and `SPOTLIGHT_COLOR`, for the third time on the same argument: a seat colour is
what says *who* somebody is, so what says *what* they are comes from somewhere else. Chosen
so black is legible on each (5.0:1 and 4.8:1), so neither shouts louder than the other (their
luminances are within 5%, which a pair picked by eye never is, because a saturated red is much
darker than a saturated green), and so neither is anybody's seat.

**`season.players[n].role` is the wrong answer that looks right.** It is *current* state, so a
card from day 1's morning rewatched today would carry a team the player did not have at that
beat. `roleAt(entries, entryId, playerId, {roleBefore})` takes the **moment** off the log
always, and the **answer** off the log where the log has it:

- `mollys-mind` carries `detail.toads` (the whole list, written the instant Molly's pick
  settles) and one `detail.touched` per shoulder. Either is read; the first has been written
  since the initial commit, so every day 1 on disk has one.
- Both sit **inside** 2.36's eyes-shut window, so a role read from them is withheld until
  `detail.eyes: 'open'`. That is what the point's "only when already after the Round Table"
  asks for — once the choosing has happened at all, not once *today's* Round Table is over.
- A day whose log holds no choosing is either a day 1 that has not reached the evening (null,
  which is the whole point) or a later day, where it is simply not in this file. Only the
  caller can tell those apart, so `day.js`'s `roleBeforeToday` supplies it **and only when
  `day.number > 1`**. From day 2 the season's record is exact rather than merely current,
  because nothing after the choosing ever changes a role.

**It must not colour the frog**, which is 1.4: the badge is a separate object beside the head,
like 2.18's emotion, and `tests/index.html` renders the card with each role and with none and
asserts all three `.iso-frog` drawings are byte-identical. **And it must not widen what a
player can read**: `tests/sim.html` generates two days and asserts every entry `roleAt` can
read a role out of is invisible with an empty audience, that no personal log and no kept beat
carries either field, and that day 2 holds no choosing at all — which is why the fallback
exists there and is forbidden on day 1.

The chip is **20px** and deliberately the smallest thing that holds two words: the frog column
already sets the card's height (4.7) and the card is within a few pixels of its own
`max-height` at the owner's viewport. `tests/ui.html` measures it and asserts the card still
fits its frame.

**A title is runs, not a sentence, and the band is one of them** (section 10 point 2).
`innerTitle` and `askedTitle` return a list of `{text, strong?}`; `titleRuns` is the one
normaliser and `titleText` the one joiner. 6.2a's `estimateNote` is the precedent and its
reasoning transfers whole — building markup into the string puts HTML where a `textContent`
reads it, and matching the band back out of the finished sentence is a regex over your own
prose. A **list** rather than named slots, so a later title wanting two emphasised runs
needs no new shape; a plain run is a bare text node, so the 2.42 card draws exactly the
markup it always did. Anything that wants the words goes through `titleText` — four test
pages did, and one of them (`tests/sim.html`, inside 5.10's per-leg tally) threw at check
245 and reported as `CUT OFF` rather than `FAIL`.

**"Bold and white" is `var(--text)`, and "bigger" is `.8rem` with `line-height: 1.2`** —
both settled by precedent and measurement rather than taste.

- **The colour is 5.7's**, which gave the ballot's own title full-strength text for the same
  reason. Not `#fff`: that literal belongs to the karaoke's lit word (2.17), one rung of a
  three-way ladder meaning "this word, now". `--text-muted` is untouched, which is 5.11 —
  the muted remainder is what makes the band stand out, and darkening every caption in the
  app to emphasise two words is the trade that point forbids.
- **The size is bounded by the wrap, not by the height.** The card is `min(860px, 92%)` and
  its padding leaves the title **812px** of measure; the longest line the game produces
  measures 618.1px at the old .66rem, **768.9px at .8rem** with the band bold, and
  **817.0px at .85rem**, which wraps. So .8rem is the ceiling, and the *emphasis* is what
  decides it — at .85rem the plain sentence fits and the bold one does not. Two lines is
  what 4.7's wider card was bought to stop.
- **And the 21% of size is funded out of the leading.** This rule carried no `line-height`
  of its own, so it inherited the body's 1.6 — ten pixels a single uppercase label cannot
  use, exactly what `.stage-chart-title` gave up for 5.7. At 1.2 the line box goes
  25.5px → **24.0px**, so the title is a fifth larger and the card is 1.5px *shorter*.
  **There is nothing left to pay with**: .85rem wraps and the leading is now spent, so a
  further increase has to come out of the text window, the frog column or the card's cap.
- **Measure at 1030 × 330, not on `tests/ui.html`'s own frame.** That page mounts the day
  view outside the fixed-height player shell, so its frame is **670px** and its "the card
  fits its frame" checks have far more room than the owner does. The new block builds a
  probe at the owner's real geometry; everything measured about this card belongs there.
- **The card is over its own cap and was before this** (4.7's note, one step worse for 4.9's
  identity row and 5.12's chip). A long reflection with a face wants **315px** inside a
  `max-height` of 298, so the emotion badge is drawn about 17px below the card's bottom
  border. It was 317px before; this iteration made it 2px better, not worse.

**And it marks a name it mentions, in that player's colour** (section 12 point 1). 8.2's chip
framed `→ Corvin:`, which is a **structured field** — `entry.toId` — so the run of text was
known before it was drawn. A thought has no addressee, so "the player name is outlined" here
can only mean **finding cast names inside free prose**, which is a mechanism this codebase did
not have. `mentionsOf(words, cast)` is it, over the split `speechWords` already made for the
karaoke, so there is no second split to drift from the first.

- **The marking may not change a word's box, and that is the whole of the design.** The card's
  window is 215px of exactly five line boxes and its scroll is `offsetTop` arithmetic (section
  3 bug 2), so anything that moved a word would change which line it lands on and the window
  would follow the wrong one. So the chip is an **`outline`** — drawn outside the box, no part
  in layout, and Chrome follows `border-radius` with it — plus `padding: 0 .18em` **cancelled
  by `margin: 0 -.18em`**, because on an inline box both contribute to the advance width and
  so sum to nothing. A `border` of any width pushes every word after it along.
  **Measured, not argued**: `tests/ui.html` renders the same thought with and without a cast
  in a real 1030 × 330 frame and asserts every `offsetTop` is identical, the line count is
  identical and `followWord` scrolls to the same pixel. One unmarked word drifts sideways by
  1px, which the check allows as a rounding unit.
- **The chip is nested inside the karaoke's span, round the name alone.** `splitToken` returns
  `{before, name, after}`, so `Fennel's` is a chip on `Fennel` with the `'s` outside it and
  `"Reed,` a chip on `Reed` — and there is still exactly **one `.thought-word` per token**,
  which is what `state.word`, `is-now` and `followWord` all count.
- **Three matching rules, each a hazard.** *Whole tokens only*, so `Reed` inside `Reedling`
  cannot match and the longest-match question disappears rather than being answered.
  *Case-sensitively, against the name as chosen*, because players pick their own names and
  "a sage remark" must not light up for somebody called Sage — the names this game produces
  are capitalised proper nouns and ordinary use is not. *A multi-token name never matches*,
  which is exactly `nameOf`'s `Player 3` placeholder; the alternative, matching across spans,
  would put the marking's box across a line break.
- **It sets no `color`.** 2.17's white lit word, 5.11's ladder of said / being said / not yet
  said and 4.10's italic all live on the text; the chip is a channel behind it, exactly as 8.2
  decided for the bubble. A word wearing a seat colour is a word the reader cannot tell has
  been said. It does not dim with the sentence either — it is pointing at a name rather than
  reading one out.
- **The cast is an option on `thoughtCard`, not a field on the card.** A card carries the
  seat, the seat's colour and — with the argument made in writing — the team (5.12), and
  `tests/index.html` pins that key list exactly so a fourth thing cannot drift onto it. The
  cast is a rendering input, in the same register as `animate`; `mentionableCast()` in
  `day.js` builds it from the **season**, not from `stageCast`, because a thought can name
  somebody who is not in the room or who left yesterday. Molly is on it (`seatColorOf` already
  answers `HOST_COLOR` for her) and `player.removed` is deliberately not filtered, which is
  `roleAt`'s trap one field over.
- **`withAlpha` is in `palette.js`**, because every colour in this game comes out of that file
  and that is what makes "a six-digit hex" a fact about the input rather than a hope. An SVG
  chip needed nothing like it — `fill-opacity` is a separate attribute, which is what 8.2
  used; HTML has no such split. Anything it cannot read becomes `transparent`, **never the
  colour itself**: an opaque wash would hide the word the wash exists to point at, and the
  outline still marks the name.

**A reflection wears a face.** `REFLECTION_SCHEMA` asks for an emotion and the card draws it
with the stage's own `emotionFace()`, bottom-right. It is the one private moment in this game
that has one (see "Ceremonies have no faces"); a `because` has no emotion field, so those
cards have no badge.

**The floor chart gives way while a card is up.** Behind the veil it showed through at full
strength and the card cut across its rows — visible only in a screenshot. The round is on
screen for every *line* it produced; a card is an interlude between them.

### A card is a position of the playhead (2.41)

The playhead is `(cursor, beat, card)`. `state.thought` sits beside `state.word` and
`state.walkT` in view state — a card is derived from the log every time and nothing about it
reaches the episode, a scene, a beat or a caption, so it cannot be a beat. Five things this
rests on:

- **`advance()` steps into the beat's next card before moving to the next beat**, which is
  what "show these one by one, and then continue the episode" means.
- **`stepLine(±1)` walks cards too**, and stepping back lands on the previous beat's *last*
  card so the two directions are inverses; `hasLine()` counts them, or the transport greys
  out its own next step.
- **`beatWordDurations` and `beatDuration` ask `currentThought()` first.** Same rule as
  `bubbleKind` (2.29): the bubble, the karaoke and the hold have to agree, or a line goes out
  fully lit and vanishes in `MIN_BEAT_MS`.
- **`poppedBeatKey` carries the card index.** A card arriving *is* the playhead moving.
- **The log panel is not scrolled for a card.** The row it belongs to is already highlighted.
  `goToScene()` resets it to null.
- **`advance()` clears it only where it really moves on**, which is the fix for the card
  that kept popping up (section 3, bug 6). It used to clear it the moment the last card had
  played, before finding out whether there *was* a next beat — so both of the "caught up
  with generation" retries came back to a null `thought` and stepped into card 0 again. It
  is now reset beside `state.word = 0`, on the one path that lands on another beat; the
  two retries and the end-of-episode stop leave the playhead exactly where it was. One
  visible consequence beyond the bug: playback that runs out of episode now stops **on** the
  card it was showing rather than dropping it and putting the line back underneath.
- **`play()` clears neither the card nor the word** (section 3, bug 3). It used to clear both,
  documented as "play resumes on the *line*, never in the middle of an interlude" — but that
  is the rule for putting the playhead somewhere **fresh**, which is `goToScene()`'s job and
  still exactly what it does. Pressing Play after deliberately pausing on a card is the
  opposite request, and clearing the card answered it by dropping the playhead onto the line
  the card hangs off: the line you had already heard was read out again, and the whole
  interlude played again after it. So **the two now differ deliberately** — a log-row click
  means "take me to that line" and a card is not the line; Play means "carry on from here" —
  and `play()` writes no playhead state at all, which is iteration 28's rule from the other
  side: *play does not move the playhead, it starts the clock.* `beatRemainingMs()` is the
  other half: resuming holds the beat for the words that are **left**, or the playhead would
  sit on a line that finished reading itself out seconds earlier. A beat with no words —
  a ceremony, a move, a face — has nothing to be part-way through and keeps `beatDuration`'s
  hold, animation stretch and all.
- **This has nothing to do with when a day was generated**, which the bug report guessed it
  might. Cards are derived from the log at render time and nothing about one is stored in an
  episode, so an old day and a new day behave identically. A day logged before 2.41 has no
  `floorEnd` marker and no `the-thoughts` room, so it has no asked cards — but `detail.floor`
  has been written since 2.33 and `because` since 2.5, which is all 2.42's opening card
  reads, so old days do show cards and were reachable by exactly this bug.
  `tests/index.html` builds such a day and asserts it. **The same property is what makes
  5.10 free**: cutting a source cuts what an old day shows too, with nothing regenerated.

### A title card is not a ceremony (5.1)

`src/world/title.js` is the fourth module in the `chart.js` / `thoughts.js` shape — pure,
derived, and drawn as HTML over `.stage-frame`. `titleFor(entries, entryId, ctx)` answers
with `{key, time, title, location, line}` on a phase **header** and null on every other beat
in the day; `titlePanel(data, {animate})` is the card: the hour, the phase name large, the
room under it, and Molly at the bottom with one line beside her.

- **It is deliberately not a registry entry, and the Toads Meeting is why.** That phase's
  header is already owned by `detail.robes: 'before'` and the hooded still frame (section 3
  bug 4), and the registry allows one animation per beat with first-in-the-list winning. A
  sixth entry claiming every header would have been a coin toss decided by array order. As a
  layer of its own the two **compose**: that header shows its empty chamber *and* its title
  card, which is what you would want anyway. `tests/ui.html` asserts both on the one beat,
  and it is the check that proves the design.
- **A header is recognised by the shape of its payload**, never by its sentence:
  `isPhaseHeader` wants `detail.location` beside `detail.walls` and `detail.objects`, which
  is what "this line names a room as a structure" *is*. The header's text carries a location
  name that may itself hold a comma, and re-parsing a formatted string is the lie `chart.js`
  was written to avoid.
- **No ticker, and no key of its own.** The entrance is CSS, `is-settled` turns it off, and
  the freshness key is `freshBeat` itself — a card is up for exactly one beat, so "the
  playhead moved" is the whole of "this card is arriving". `chartedKey` and `thoughtedKey`
  exist because those two outlive a beat; this one cannot.
- **`TITLE_HOLD_MS` is taken as a maximum with the ceremony hold, never instead of it.** A
  header has no words, so it would fall back to `MIN_BEAT_MS` — three seconds, which runs out
  in the middle of Molly's line. Scaled by the playback speed like every other duration.
- **Molly's line is not a host turn.** It goes through no `HOST_TASKS` entry, places her
  nowhere and puts her in no audience: she is speaking to camera, over a card, into an episode
  nobody in the castle is watching. `agents.phaseTitle()` (purpose `phase title`,
  `prompts/molly-title.md`, `TITLE_SCHEMA`) is told the hour, the phase, the room and the day
  number and **nothing else** — no host log, no plan, no envelope. 2.24's lesson is that given
  material she will use it, so the prompt with the fewest secrets in it is the one that cannot
  leak one; `clampToSentence` (shared with `shortTease`) cuts an over-long answer back to its
  first sentence, because a schema description is a request.
- **The line rides `detail.title` on the header, and the call is made before the header is
  appended.** `formatForPrompt` reads `entry.text` alone, so a line in `detail` reaches no
  prompt and no personal log; making the call first is what keeps the card a
  backwards-looking lookup, which is the rule that lets it appear while a day is still
  generating. `tests/sim.html` stamps a canary into every line and hunts it through two whole
  days: no prompt, no entry's `text`, nothing a personal log can read — and asserts it was
  really produced, on all seventeen headers, so the block cannot pass vacuously.
- **A failed line is skipped, not fatal**, exactly as a failed reflection is. One consequence
  worth knowing: a model that is simply broken now burns three attempts here before the call
  that actually stops the day burns three more.
- **A day already on disk shows the card**, because everything but the line comes off the
  schedule and the log. A header with no `detail.title` draws the full card with the line
  absent — not an empty box, which reads as a fault.

### And a quieter one says which boat this is (5.13)

`boatCardFor` / `boatPanel` sit beside them in `title.js` and are **the same layer in a
variant**, not a second card: the same `.title-layer` / `.title-card` / `.title-kicker` /
`.title-name` / `.title-where` classes with one `is-boat` modifier, the same `is-settled`
contract, the same absence of a ticker. Only where it hangs and how loud it is changes. Five
things:

- **The anchor was already in the log.** 5.9 made the arrival a leg per boat, so the boundary
  is the first time the camera is in that room — "is this the first entry of its room in its
  phase?", a question about the entries *before* it. No marker is written, which is why it
  reaches every arrival ever generated (the thing a generation-time marker cannot do, section
  3 bug 4).
- **How many boats there are comes off the size of the cast**, never counted out of the log:
  while a day generates the later boats have not been reached, so a count from the log would
  print "1 of 1" over boat one. `player.removed` is *current* state (`roleAt`'s trap) and the
  arrival is day 1 anyway, so `season.players.length` is exact and stable.
- **The two cards compose on one beat.** Boat one's first beat *is* the arrival's own header,
  so both are up together — the phase card centred with Molly under it, this one a small plate
  in the left band. That is 5.1's Toads-Meeting argument from the other side: being a layer
  rather than a registry entry is what lets two overlays share a beat.
- **No veil, because the beat under it has a line.** A phase header has no words; this rides
  somebody introducing themselves, so darkening the frame would put a plate over the bubble
  the beat exists for. It takes the **left band** instead — the strip the viewBox leaves empty
  (see "the stage frame wastes about 40% of its width") — and that band is provably clear:
  a played boat shot is one centred hull with at most five seats, so there are ten cases, and
  at the owner's 1030px frame the card settles at 1.5%..26.7% against a nearest bubble edge of
  **31.6%**. `wrap()` caps a line at 34 characters, so a longer speech is taller and never
  wider.
- **The roster yields this band to both cards** (section 7 point 3). 5.13's clearance table
  was measured against an *empty* left band, so a panel that is up all day in the same strip
  would make it false. See "Who is who, in the corner" below.
- **`.title-layer.is-settled *` must stay the last rule in that section of the stylesheet.**
  It and `.title-card.is-boat` have exactly the same specificity, so the one written later
  wins — written below it, the boat card wore `is-settled` and kept its entrance anyway. The
  check asserts the class *and* that every node computes `animationName: none`, which is what
  settled means; the class-only version passed the whole time.

### Who is who, in the corner (section 7 point 3)

`src/world/roster.js` is the sixth module in the `chart.js` / `thoughts.js` / `title.js`
shape — pure lookup, HTML layer over `.stage-frame`, `is-settled` contract, no ticker — and it
differs from all five in the one way that decides it: **the others read the log, this one reads
the stage.** `namedOccupants(svg)` returns the ids of `.iso-label[data-occupant]` nodes with
text in them, `rosterOf(ids, ctx)` is the data and `rosterPanel(data)` the node.

- **Reading the labels is what keeps 2.37 whole, and there is no clause about robes in the
  file.** `paintRobes` takes a hooded figure's name out of the DOM entirely, so a roster built
  from the *labels* cannot name one; a roster built from `built.occupants` would name every
  Toad a beat before the hoods come off. Same lesson as the robe itself — nothing to leak beats
  something covered up — and it means the ending screen (which seats nobody) and the Toads
  Meeting's still frame are handled with no code of their own. `tests/index.html` paints a real
  chamber at `robesFrame(0)` and asserts the roster is null, and asserts beside it that the
  scene's occupants really were three named players, so the check cannot pass vacuously.
- **It is computed after the ceremony has painted**, which is what makes the guarantee
  directional: within a beat an animation only runs forwards, so the roster can never name
  somebody the stage was not naming when it was built. It *can* lag — `paint` moves nodes
  without re-rendering — so the last fifth of the robed arrival has named Toads and no roster.
- **Seat order, never the stage's order.** `renderScene` sorts labels by depth, which changes
  whenever anybody moves; a list that re-sorted itself while being read is worse than no list.
- **It yields the frame to anything that owns a beat**: a thought card (the floor chart's rule),
  a phase title card (5.1 — the words are the picture), and a boat card (5.13 — whose whole
  placement rests on that band being empty). One beat per boat and one per phase header. It
  used to yield to a fourth thing for two whole *phases* — iteration 61's preferences strip —
  and since section 18 point 3 that strip's two values are a column on these rows instead; see
  "Who wants to be a Toad, on the roster".
- **Twenty names do not fit, and the numbers are the design.** At the owner's 1536×718 the
  frame is 1030×235 and the caption starts 117px down, so the band is ~100px. Two columns need
  340px and a bubble in a twenty-player hall reaches back to 32% (330px), so the band is one
  column wide. The type therefore **scales to fit** (2.22's `fitFontSize` lever one panel over):
  `ROSTER_MIN_PX` (8) is set so a cast of **ten** is listed in full, and is within a pixel of
  the 9px the stage draws a frog's own name at. Past the floor the last line becomes "and 10
  more" — a count, never an ellipsis, for the floor chart's reason.
- **The cap is measured, never a constant**, and the constant version was wrong by four tenths
  of a pixel: ten rows came to 104px in a 100px band and the belt clipped the very line that
  said how many were missing. `rosterCapacity(total, band, rowPx)` takes `rowPx` from the
  **laid-out** row rather than from `size * ROSTER_LINE`, with 1.5px of slack.
- **And the type gives ground on the *width* too** (section 18 point 3), because a row can now
  carry a third and fourth thing. `rosterWidthSize` is the arithmetic and `fitRoster` applies
  it in at most three passes, after the band has had its say and never above it. It is
  self-limiting: the panel is shrink-to-fit under its `max-width`, so the box's own width is
  the cap while the rows overflow it and the content's width the moment they do not. A row is
  `nowrap` inside `overflow: hidden`, so **an over-wide row does not wrap, it disappears** —
  which is what it did, by 58px, at a cast of six. The numbers are under "The column is
  width, where the band was height".
- **`fitRoster()` is this module's `followWord`.** The panel is built off-document, so the node
  carries a `fit()` and `day.js` calls it at the tail of `render()` beside `followThought()`.
  Third thing at that tail, same shape, same reason.
- **It animates once per *cast*** — `rosteredKey` beside `chartedKey`, because the roster is
  continuous like the floor chart rather than up for one beat like a title card.
- Nothing here is written anywhere. No entry, no beat, no scene, no prompt; the model behind a
  seat is a fact about the production, which is why 2.32 may put it on a speech bubble too.

### Who wants to be a Toad, on the roster (section 14, moved by section 18 point 3)

`src/world/preferences.js` **used to be an overlay and is now a lookup**, which is the
whole of section 18 point 3 as far as that file is concerned: iteration 61's strip across
the top of the frame is gone — the panel, its type ladder, its `fitPrefs`, its stylesheet
block and its layer in `day.js` — and its two values are a third and fourth thing on a
**roster** row. `preferencesFor(entries, entryId, {players, phaseOf})` is what is left, and
it is untouched in every respect that matters: pure, backwards-looking, and **nothing
written anywhere**. Its rows are `{id, preference, words, fresh, team}` and nothing else —
the name and the colour are the roster's, which already had them.

- **The value is one more field on an existing schema, so the phase costs the same.**
  `toad_preference` is a required enum of `TOAD_PREFERENCES` (`wants` / `declines` /
  `none`) on `INTERVIEW_ANSWER_SCHEMA` — 2.38's lesson, that an enum is cheap.
  `interviewCost` is untouched at 3..5 and the bracket has never moved (20..32 at six
  players, 32..52 at ten). It is asked on **every** answer of a visit rather than only on
  the one that answers her second question: a field on one turn needs a second schema,
  gives nothing for the first half of a visit, gives nothing at all when that one call is
  the one that fails, and gives nothing on the turn where the player is answering her
  comment.
- **…and asking is therefore separate from showing** (section 18 point 4). Konrad watched a
  row fill in the moment somebody answered "how do you like the game so far?", which is a
  preference from before the question. **The gate is on the read**: her first question
  resets the window (it opens a visit, exactly once, always first) and the Toads question
  opens it, both matched **exactly** against `INTERVIEW_QUESTIONS` — `molly()` appends a
  question as its own `text`, so a line either *is* the constant or is not one, which is
  the difference between this and the formatted-sentence parsing `chart.js` was written to
  avoid. `interviewQuestionIndex` and `TOAD_QUESTION_INDEX` in `ceremonies.js` are the pair.
  The **latest** answered value wins, because a player may change their mind while talking.
  **Gating the read rather than the write is what makes a day already on disk right**: a
  marker written at generation time answers nothing for the three day 1s that were generated
  with the field on every answer (section 3 bug 4's lesson), and this shows the correct
  value on the next reload with nothing regenerated.
- **`TOAD_PREFERENCES`, `PREFERENCE_WORDS` and `normalizePreference` live in
  `ceremonies.js`**, beside `INTERVIEW_QUESTIONS`: the question and the vocabulary of its
  answer belong in one place, and `agents.js` already imports that file for
  `MAX_INTERVIEW_SPEECHES`. Ids rather than the words, because the words are Konrad's and
  will be reworded one day; an enum a model reproduces should not move when a label does.
- **"No preference" and "not asked yet" are different states.** There is deliberately no
  null in the enum — a player who does not mind answers `none` — so the absence of a value
  means the absence of an answer. An unusable value normalises to null, and the field is
  **omitted** from `detail` rather than written as null. A day 1 generated before iteration
  61 is that state for the whole cast, for ever. The **strip** drew a muted dash for it; a
  roster row draws nothing, because a dash in a list of ten says "waiting" and a row here is
  one player the camera is looking at, whose row without a preference is the row this panel
  has always drawn.
- **Privacy is the audience mechanism and nothing else.** The chamber holds exactly Molly
  and one player, so the line the value rides is already private, and `formatForPrompt`
  reads `entry.text` alone. `tests/sim.html` says it from both ends: no other prompt in the
  day mentions the field, no other player's log can see the line, and **Molly still chooses
  from the transcript rather than from the field** — if the structured value should reach
  her that is a different and much larger change to how she picks.
- **Section 14 point 2 is `roleAt`, reused whole** (5.12). `season.players[n].role` is the
  wrong answer that looks right; `roleAt` takes the moment off the log and withholds the
  answer until `detail.eyes: 'open'`, which *is* that point's "only after Molly did the full
  2 laps" — the walk beat sits inside that window and the line that opens everyone's eyes is
  the first beat after it. `roleBefore` is deliberately not passed: it exists for a day whose
  log does not hold the choosing, and these values are only ever read on day 1.
- **Which phases carry a preference is data on the phase.** `preferences: true` on
  `interview` and `toad-selection` in `schedule.js`, read through the same `phaseOf` lookup
  5.1's title card takes. Day 1 takes no vote, so `toad-selection` *is* day 1's Round Table
  and the column is gone by the evening, which is what "until the Round Table ends" asks for.
  Outside those two phases a roster row is byte-identical to the row it drew before section
  14 existed, which `tests/index.html` asserts as an `innerHTML` comparison.
- **The rows are the stage's and the values are the log's, and that division is the point.**
  Who is on screen has to be read off the labels or a hooded Toad would be named (see "Who
  is who, in the corner"); what somebody told Molly is a question about the log. `day.js`
  composes the two, which is what it does with every overlay.
- **What the move cost, stated plainly.** The strip read the log, so it could name the whole
  cast while the camera sat in a chamber holding two people; a roster row exists only for
  somebody the stage is naming. So during the Interviews the panel now names the one player
  in the room with her and nobody else — which is the camera's own answer to "who is this"
  and is a different offer rather than a smaller one. At the choosing the whole cast is in
  the ring, so the whole cast is listed with their answers and the plates, and nothing is
  lost. Konrad has seen both running and asked for this one.
- **It animates once per *cast* and a value once per *beat*.** There is no `prefsKey` any
  more: the roster's own `rosteredKey` is what the panel animates on, and whether a value is
  *arriving* is answered from the data — `row.fresh` is "did this beat set it", 2.50's and
  4.6a's shape — combined with `day.js`'s own `freshBeat`, so the one new value does not
  pulse once a second while a day generates. That class must therefore **outlive
  `is-settled`**, because the cast does not change from her question to the answer and the
  panel is settled on the beat the value lands on; the exemption is written *into* the
  settled rule (`*:not(.stage-roster-pref)`) rather than as a louder rule below it, which is
  section 12 point 3's lesson.
- **It needs no regeneration for the column and does for the value.** Everything but the
  answer comes off the log and the schedule, so an old day 1 draws the cast and the Toads
  plates on the next reload.

**`PREFERENCE_COLORS` is the fourth set of colours outside the player palette** (after
`ROBE_COLOR`, `SPOTLIGHT_COLOR` and `TEAM_COLORS`), on the same argument and one sharper
version of it: these sit *directly beside a name drawn in a seat colour*, so a wish tinted
with somebody's seat would read as a second name. They are **text** colours rather than
grounds, which is what sets them: 6.3:1, 6.4:1 and 5.9:1 on the strip's old plate and 5.3,
5.4 and 5.0 against the bare frame, which is the number that matters now that the roster
draws them over the scene itself with only each line's own shadow behind them. Relative
luminances 0.295 / 0.299 / 0.275 — an 8.9% spread — and nothing nearer a seat than coral at
64 in RGB. A saturated red cannot be made as bright as a saturated green, so the **green** is
the one that had to come down, which lands it 23 from `TEAM_COLORS.Frog`; that is harmless and
arguably right, because this column draws no Frogs badge and green therefore means *froggish*
and nothing else. `wants` is 42 from `TEAM_COLORS.Toad` on purpose — red means toadish in both
places, and what tells a wish from a fact on one row is the **form**: coloured words against a
filled plate with black type. `TEAM_COLORS.Toad` could not have been used as text anyway; it
manages 4.1:1.

#### The column is width, where the band was height, and both are measured

Iteration 61's whole design problem was the 19px band above the bubbles at top centre. That
band is gone with the strip, and what is left is the roster's own **28% column** — measured
by 7.3 against a twenty-player hall's bubbles reaching back to 32% — into which a third thing
per row had to fit. Measured at 1536x760 (frame 1030x277, column 288px) before a layout was
chosen:

| | wanted | at | outcome |
|---|---|---|---|
| six players, name + model | ~185px | 14px | fitted, as it always did |
| six players, + preference | **346px** | 14px | **clipped by 58px, in silence** |
| ten players, + preference + 3 plates | 302px | 12.1px | clipped by 14px |

A row is `nowrap` inside an `overflow: hidden` box, so a third thing does not wrap — it
disappears off the right-hand edge with nothing to show it went.

**So the type gives ground on the width as well as on the band**, which is 2.22's
`fitFontSize` lever answering a second question rather than a new mechanism. `rosterWidthSize`
is the pure arithmetic, `fitRoster` applies it in at most `ROSTER_WIDTH_PASSES` (3) passes,
and the loop is **self-limiting**: the panel is shrink-to-fit under its own `max-width`, so
`box.clientWidth` is the cap while the rows overflow it and the content's own width the moment
they do not. A panel that was never too wide is not touched at all. Three passes rather than
one because a row's width is only *nearly* linear in its font size — the middot's margins and
the plate's padding are in px and do not scale.

After, at the same frame:

| | size | widest row | names shown |
|---|---|---|---|
| six players | **10.81px** | 288 of 288 | 6 of 6 |
| ten players, 3 plates, longest model name in the game | **9.22px** | 288 of 288 | 10 of 10 |
| twenty players | 8px (the floor) | 222 of 288 | 14 + "and 6 more" |

Both are above `ROSTER_MIN_PX` and above the 9px the stage draws a frog's own name at, and
**nobody is dropped at either cast size**. At the owner's real **1536x718** (frame 1030x235,
band ~107px) the *band* still binds first and the column is never reached: a ten-player
roster comes out at 8.69px with all ten names and its widest row at 222px, which is what it
was before the preference existed. **So the column costs a ten-player roster no size at all
on the owner's own viewport**; what it costs is at small casts, where there was slack.

And the column is clear of the speech: walked over every seat in the ring, the nearest bubble
edge at the choosing is **30.8% of the frame, 16.6px clear** of the panel's right edge (17.7px
at a cast of six), and in Molly's chamber it is 30.9%.

**The middot is drawn by the rule, not put in the markup** (`.stage-roster-pref::before`),
with a margin rather than literal spaces: white space in `content` is subject to the parent's
white-space processing and this row is `nowrap`, so a literal `' · '` is a width nothing can
predict.

### A team dot beside every name (section 19 point 1)

Green for Frogs, red for Toads, left of the name, in three places: the stage's name tags
(`frogLabel({mark})`), a speech bubble's tab (`speechBubble({speaker: {mark}})`, the act
variant included) and the roster's rows (`rosterOf({teamOf})`). The thought card keeps 5.12's
worded chip; the log panel and the Players popup are not "in-game" and have none.

- **The moment is `roleAt`, reused whole.** `teamsAt(beat)` in `day.js` is a memoised
  `roleAt(state.entries, beat.id, id, {roleBefore: roleBeforeToday})`, built once per render
  and handed to all three. So there is **no dot at all** before the choosing (not a grey one),
  none inside its eyes-shut window, one on every player from the line that opens their eyes,
  and from day 2 `roleBefore` supplies it. `season.players[n].role` is current state and would
  put dots on a rewatched day-1 morning — 5.12's trap, and 14.2 already took `roleAt` for the
  plate; a third lookup of the same fact would be the first to disagree with the other two.
- **Molly needs a clause.** `roleAt` calls everybody not touched a Frog once the choosing has
  happened, and asked about her it says `FROG` — so her own tab would wear a green dot.
  `teamsAt` answers null for anybody not in `season.players`.
- **`buildScene({teamOf})` carries the team to the tag and to nothing else.** `frog()` is still
  told a seat and nothing more (1.4, 2.34); `tests/index.html` renders one table with and
  without teams and asserts every `.iso-frog` byte-identical.
- **Three renderers, three shapes, and each is chosen by what that renderer can know.** A stage
  tag is centred and unmeasured SVG text, so its dot is a **glyph** (`TEAM_DOT`, U+25CF) in a
  `<tspan>` that flows with the name — 8.2's lesson is that a position computed from
  characters misses a centred run differently per name — and `moveOccupant` moves it by moving
  the text. **An invisible twin closes the run** (`visibility="hidden"`, same class, same `dx`)
  so the name stays the middle of it: measured 0.00 units off centre, where a lone dot pushes a
  name about five units off its frog. The bubble tab is start-anchored at a known x, so its dot
  is a **`<circle>`** and needs no font. The roster is HTML, so its dot is a **box in `em`**,
  which `fitRoster`'s width pass accounts for with no constant of its own.
- **It costs the bubble width and never height.** `BUBBLE_TAB_DOT_W` (18 units: a dot 11
  across and a 7-unit gap) is folded into `tabW`; the dot is sized to the 21px name's caps and
  centred on them, 4.9 and 2.0 units clear of the tab's edges. `BUBBLE_HEADROOM` did not move,
  and `tests/index.html` asserts the tab's vertical segments are byte-identical with and
  without a dot.
- **A hooded Toad's dot is blanked with its name** (2.37) — a red mark over one hooded figure
  is a per-figure fact about somebody the room cannot see yet. `paintRobes` parks the tag's
  child **nodes** in a module `WeakMap` and appends them back at the reveal; a string put back
  through `textContent` would have flattened the three runs into one, dot included.
- **`TEAM_COLORS` is reused unchanged**: it was chosen as a *ground*, and a dot is one. A red
  and a green dot are no distinction to a viewer who cannot tell them apart and a dot has no
  room for 5.12's words; the roster's `TOADS` plate is kept on the preference phases partly for
  that reason, so a Toad's row at the choosing carries both.
- **No entrance, so no key.** It is continuous state, not an arrival.

What it cost the roster, measured on `tests/ui.html`'s worst-case ten-player rows:

| frame | without dots | with dots |
|---|---|---|
| 1030 × 277 (1536 × 760), three plates | 9.22px | **8.92px** |
| 1030 × 277, no plates | 10.77px | 10.41px |
| 1030 × 235 (the owner's 1536 × 718), three plates | 8.52px, widest 267px | **8.52px, widest 275px** |

**On the owner's own viewport it costs nothing**: the band binds before the column does, and
the widest row is 275 of 288px. At 1536 × 760 the column binds and it costs 0.30px. Every name
is listed at every size. See `.claude/iterations/66-team-dots.md`.

### The floor loop ends with a line, and that line has a price

`closeFloor()` in `engine.js` closes every floor loop: the two reflections into
`the-thoughts` first, then **one visible `system` line** carrying
`detail: {floorEnd, quiet}`. Half of it already existed — the loop has always written
"Nobody has anything they want to say, and the moment passes." for an empty round — and it
is now written for both ways a loop can end, because 2.49 needs a beat at the end of *every*
phase.

- **The order is load-bearing.** `thoughts.js` looks backwards only: while a day is
  generating the player is handed each line as it arrives, so a card that had to look ahead
  would sometimes simply not appear (the rule 2.36 wrote down). The marker must therefore be
  appended *after* the reflections it shows.
- **The cost, stated plainly: one extra nameless line per phase enters every player's log**
  and therefore every later prompt — nine short lines a day. That is the price of never
  looking forward. It names nobody, it is true, and `tests/sim.html` asserts both.
- **`urgencyTotals` is read back off the `the-floor` entries**, never accumulated in a
  variable, so a phase resumed from a mid-phase checkpoint totals everything it has ever
  asked. `floorRounds`, `urgencyTotals` and `reflectionBands` are exported and checked as
  arithmetic.
- **Reproducibility uses the PRNG that is already here.** `seededShuffle`/`hashSeed` in
  `intent.js`: `reflectionBands`' tie-break seeds from the phase id and day number, stable
  across a reload, a rewind and a reopened day. Do not add a second generator. (`pickHalf`
  was the other caller and is gone with 2.41's quiet cards, 5.10.)
- **A failed reflection is skipped, not fatal** — the day has never stopped for a decoration
  — but an `AbortError` is rethrown, because that is the user pressing Stop.
- **One player alone is asked once**, and the band that survives is `highest`.

**A private thought is a new kind of secret, and there is a test that proves it stays one.**
`the-thoughts` is the fifth invisible room, so its entries have an empty audience by
construction. `tests/sim.html` stamps a canary into the `because` of every metaprompt answer,
the `thoughts` of every reflection and the `feeling` of every answer at the choosing (2.50) as
they come back from the model, then searches two whole generated days: no prompt, no personal
log, no entry a room can see, no kept scene and nobody's notes contain it — and the canary is
asserted to have really been produced, so the block cannot pass vacuously.

### An act gets a bubble too (2.29)

`kind: 'act'` — "Hazel picks up the coil of rope." — used to be a caption only. It is now
the same bubble in a **variant**: `speechBubble({variant: 'act'})` adds `is-act`, which the
stylesheet turns into a dotted box and italic words, and draws a big `<` and `>` either
side in the speaker's colour. It is narration, so it must never be mistaken for a line
somebody said.

- **`bubbleKind(beat)` is the one predicate**, exported from `day.js`, and it returns the
  variant. Three places have to agree — the stage draws the bubble, `beatWordDurations`
  paces the karaoke through it, `beatMs` holds the beat for exactly that long. When the
  bubble said yes and the pacing said no, the line went out fully lit and was gone in
  `MIN_BEAT_MS`. `move`, `emote` and `idle` stay captions.
- **The chevrons are horizontal because `BUBBLE_HEADROOM` is not for a decoration to grow.**
  (4.3 and 4.4 did grow it, by five units, but that was a costed decision about the two
  things a viewer *reads* — see the tab section.) The act
  variant's box top is identical to a spoken one's, and the test asserts it. The width does
  grow by ~40px; measured across a whole dry-run day, act bubbles overflow the viewBox by
  **0px** (the worst overflow in a day is 36px and it comes from an existing *speech*
  bubble, which is left alone — fitting the viewBox to bubble extents would rezoom every
  scene).
- **Italic needed no second constant.** `CHAR_W` (11.1) is deliberately generous: a full
  34-character line measures ~272 user units against the 411 it reserves. Measured, not
  assumed — and this is the check CLAUDE.md's rule above is asking for.
- **`tests/index.html` carries no app stylesheet**, only its own inline one, so
  `getComputedStyle` there sees none of the `.iso-*` rules. Markup and geometry go there;
  anything that reads computed style belongs in `tests/ui.html`.

### Playback settings (2.17)

A second popup on the `POPUPS` registry, and the first one that is not master-detail:
`openPopup({renderBody})` skips the split and gives one pane. Karaoke speed is a
**logarithmic** slider (2.20): its value is the exponent and the speed is `2 ** t`, so 4×
slower and 4× faster sit the same distance from a middle that is exactly 1×. A linear
0.25→4 track would put 1× a fifth of the way along. `sliderToSpeed`, `speedToSlider` and
`describeSpeed` are pure and exported, so the mapping is checked as arithmetic rather than
by dragging a thumb; `describeSpeed` prints `1.41× faster` rather than rounding to whole
multiples, which on a continuous slider would say the speed had not changed. It persists
through `getPref`/`setPref`
(`karaokeSpeed`), alongside the log width, kept out of season data because it is how this
person likes to watch rather than part of the game. Changing it restarts the karaoke
ticker so it takes effect on the line already playing.

### An emotion says its own name (2.18)

`emotionFace()` draws the name to the left of the circle, capitalised, in the same colour
as the face, with a **dark** stroke under the fill (`paint-order: stroke fill` — without
it the stroke swallows a 15px glyph). It was white first (2.18) and that was wrong (2.23):
every seat colour is light against this scene, so a white halo blurred into the letters
instead of separating them. The test asserts darkness by luminance, not one literal hex.
Two things the label forced:

- **`emotionLabelWidth()`** exists so `speechBubble()` can shift its badge right by the
  width of the name. The badge rides the bubble's bottom-left corner, and the label reaches
  further left still — unshifted it hung off the left edge of the scene.
- **The badge sits below the bubble now**, not half inside it. Once it moved in off the
  corner it started clipping the last line of speech — and it still reached thirteen units
  back up into the box, which is what 4.3 finally paid for with `BUBBLE_PAD_BOTTOM`; see
  "The badge stopped biting the last line".

### The isometric world

All simulation graphics are stroke-first SVG built from tile coordinates. `project(x, y, z)` is a 2:1 isometric projection; `depth(x, y)` gives the painter's-algorithm sort key (bigger = nearer the camera).

Five rules learned by looking at the output — break them and the stage stops reading:

- **A frog is about 2.5 tiles wide once projected.** Anchor spacing below that overlaps. Rows use `gapX >= 2.6`; rings need enough radius that the arc step clears it.
- **Depth sorts whole objects.** A frog whose `x + y` is below a big prop's gets painted over by it, so the cast has to stand *in front of* the long table, not level with it.
- **Rings leave a gap at the top** (`{ gapTop: true }`) because that is where Molly stands and where the tall props sit.
- **A screen-horizontal row is a row of constant depth**, not of constant `y`. Equal `y` projects to a diagonal, which is how the competition equipment ended up marching through the cast on its first attempt. `itemSpots()` holds `x + y` fixed and varies `x - y`; `tests/index.html` asserts both the level row and that nothing sorts in front of it.
- **Walls only ever run along `x = 0` and `y = 0`.** The camera looks down the +x+y diagonal, so a near-side wall stands in front of everybody. `backWalls()` in `locations.js` is the only way to make a room's walls.
- **An occupant who moves after the scene is rendered has to be re-slotted into the
  painter's stack** (2.36). Depth sorts whole objects, so a walker left at her chair's depth
  is drawn behind every frog she passes in front of. `renderScene` stamps `data-depth` on
  every drawable and `data-occupant` on every frog and name; `moveOccupant()` in `stage.js`
  is the only way to move one — a new transform, one `insertBefore`, and the name goes with
  it. Do **not** re-render to move somebody: that restarts the karaoke, the emotion pop and
  the chart along with it.
- **`sortBy: 'far'` sorts an object by its far corner, because its people cannot be moved
  out of its way** (4.2, then 5.5). The usual rule — move the cast in front of the prop — is
  unavailable when the cast is *in* the prop or on *both sides* of it, and there are two of
  those now, so it is a flag on the object rather than a test of its shape. `renderScene`
  keys such an object on `depth - w/2 - h/2 - sortPad`.
  - The **boat**: its hull is filled, and at the beam it needs to hold five frogs the bow
    pair sit a whole tile behind its centre, so a hull keyed on that centre is painted over
    their legs. `sortPad` is 0 — its passengers sit *inside* it, so the plan corner is
    already past them.
  - The **hall's long table** (5.5): a row of diners down each side. There is no single key
    that is behind everyone on the far side and in front of everyone on the near side once
    the table is longer than the rows are apart, which at ten seats it always is — so it goes
    behind all of them. `sortPad` is `HALL_SEAT_OFFSET`, because these stand a seat offset
    *clear* of the table, which is further back than any corner of it. That distinction cost
    a failing check rather than a screenshot, which is the good way round.

### The boats hold their frogs, and that is arithmetic (4.2)

`boat()` draws a **hexagonal** plan-form: full beam amidships, tapering only over the last
tenth at each end. It was a kite — bow, one point either side, stern — which has its beam at
one station and is already narrow where the end benches sit, so the bow pair's feet were a
third of a tile outside the boat and their bodies hung 28px past its ends. **Scaling a kite
cannot fix that**: to carry 1.4 tiles of half-beam out to 2.4 it would have to be about
sixteen tiles long, in a river thirteen wide.

- **One number decides the size**, and `locations.js` carries it beside the benches, because
  it is the seating and the hull *together* that hold the cast or do not:
  `(BOAT_W/2 - bow + BOAT_H/2) * TILE_HALF_W` — the hull's screen half-diagonal — must reach
  `(BENCH_ALONG + BENCH_SIDE) * TILE_HALF_W + FROG_REACH * maxScale`, which is 114px. Every
  hull that holds its cast therefore has the *same* screen bounding box (234 × 117); length
  and beam only trade against each other inside it.
- **A bigger hull needs a bigger stagger.** `BOAT_STAGGER` is 3.1, up from 2.2: equal x and y
  shifts move a boat straight down the screen, and a 117px-tall hull does not fit the gaps an
  86px one left. At 3.1 the four boat counts the river can hold clear each other by 11.3px,
  5.8px and 2.4px — and 2.2 overlaps at *every* count, so this moved with the hull and had to.
- **A lone boat is centred, not staggered.** There is nothing to separate it from, and at 3.1
  an off-centre single boat put its bow on the far bank. This is the common case: each boat is
  its own room, so a played arrival shot draws one boat and only the pre-generation phase
  preview ever shows them all.

  **That rule is also what hid 5.13 for three iterations.** A boat's identity is its **room
  id** and nothing else — `boat-2` is a room but not a *location*, since the five of them are
  rooms on one river — and `stageFor` used to throw it away on the way into `buildScene`,
  because `fitLocation('boat-2')` answers with nothing. So `boatRooms` was handed one boat's
  five passengers, built a single boat, and numbered it from its position in the list it had
  just made: **every** shot of the arrival was labelled "Boat 1". The seats come out of the
  same rebuilt list and were right all along, precisely because a lone boat is centred
  whichever boat it is — the one thing that would have shown the mistake never moves.
  `boatRooms(players, {from})` takes the number of the first boat, the stagger stays keyed on
  the position in the list it builds, and `boatNumberOf(roomId)` is the only way to read a
  number back: `boat-2-hull` starts with the same prefix and is an object, not a room.
  `boatName(n)` is the one place a boat is spelled, so the room, the hull, the hull's label
  and 5.13's card cannot come to call the same boat different things.
- `tests/index.html` asserts the drawn outline *is* the hexagon the containment arithmetic
  measures against — without that the test and the drawing could agree about a boat nobody
  draws.

### The hall is a function of the cast (5.5)

"A bigger breakfast table — up to 10 on one side, 20 both sides." Ten in a row need
`9 × 2.6 = 23.4` tiles and the hall was **twelve** wide, so **the room is the binding
constraint and the table cannot be widened on its own**. `castle-hall` is therefore the one
location with a `fit(count)`, and `fitLocation(id, count)` is how the stage and the seating
both get a room — everything comes out of `hallPlan(count)`: the table's length from the
seats, the grid from the table, the walls from the grid, the furniture from the plan, Molly's
place from the far row, and the room's width from the maximum of "the table plus its margins"
and "wide enough to hold Molly". Every other location answers with itself.

**`getLocation` is deliberately untouched.** `objectsOf`, `wallsOf` and `findObject` want a
room's *names and ids* for a prompt and have no cast to hand, and those never move; the static
entry is `hallStructure(HALL_DEFAULT_CAST)`, **built** rather than written out, because a
hand-copied grid literal went stale within the hour. A check asserts the fitted hall names
exactly what the static one does.

Five things to keep:

- **The cast is split evenly between the two sides**, so `HALL_PER_SIDE` (10) is a
  **capacity** — asserted at a cast of twenty — and not a seating rule. The literal reading
  (everyone on one side up to ten) was built first and rejected on the pictures: it makes a
  ten-player hall thirty tiles long for a single row and draws its frogs at 24px where an even
  split draws them at 32.
- **`HALL_SEAT_OFFSET` is solved, not chosen.** The far row is drawn over the table, so its
  feet must land above the tabletop's far edge:
  `offset > TABLE_DEPTH/2 + height * UNIT_Z / TILE_HALF_H` = 1.90 tiles. 2.6 clears it —
  and being exactly `HALL_SEAT_STEP` it also lines the rows up in **columns**, since `sx` is
  `(x - y) * TILE_HALF_W` and a far diner then sits exactly two seats along from a near one.
  That is the difference between two sides of a table and one long zigzag, and it shows in
  nothing but a screenshot.
- **Molly stands at the head of the table, at the far end**, and which end is arithmetic.
  Behind it she is drawn before every diner and lands squarely behind whichever seat shares
  her screen x. The two ends are not symmetric for the same reason the columns line up: the
  far row always reaches furthest right and the near row furthest left, so the left-hand end
  costs 2.8 tiles of clearance and puts her in the corner the speech bubbles live in, while a
  step behind the far row at the right-hand end costs 0.8.
- **The old seating was a row of constant `y`**, which projects to a *diagonal* — the trap
  `itemSpots()` has a comment about, one axis over. At twenty it was five staggered ranks with
  three pixels of centre gap and the back row off the frame.
- **A day already on disk redraws in the new hall**, because a room is not stored — only the
  entries are. The opposite standing position from a marker written at generation time.

**The zoom is `w + h` and nothing else.** A room projects to `(w+h) * 26` by `(w+h) * 13` plus
the headroom, so its frame is at best 2:1 against a stage frame of about 3:1 — the height
always binds. A five-player hall is within 3% of the hall it always had; a twenty-player one
is 34% smaller. See `.claude/iterations/47-a-longer-table-and-a-team-badge.md` for the table.

Names are drawn in a single `.iso-labels` layer above every body — per-frog labels get hidden by whoever stands in front.

**A frog's look is a pure function of its seat, and of nothing else** (2.34).
`src/world/appearance.js` holds closed catalogues — five eye types, five eyebrows, four leg
types, six belly markings, plus eye, leg and overall size multipliers — and
`appearanceForSeat(seat)` picks from them exactly the way `colorForSeat(seat)` picks a
colour. An id with no drawing in `iso.js` is a test failure, like an emotion or an item
kind.

**Every brow is level end to end**, and that is a rule, not a coincidence. A brow is the
strongest mood signal a face has, and mood is already taken: an emotion is drawn by
`emotionFace()` in a badge beside the frog and changes from beat to beat, so a brow angled
down toward the nose reads angry in *every* scene and contradicts the badge the moment it
says `happy`. The catalogue is arches, flats, tufts and ridges; the expressive diagonals
are deliberately absent, and `tests/index.html` reads the endpoints off every brow line and
asserts they sit at the same height.

That is how variety and 1.4 are reconciled, and the reconciliation is the whole safety
property: a seat is fixed when the season is created, and roles are dealt on the evening of
day 1, so a look is decided **before the role exists**. Nothing afterwards may move it —
not the role, not the Pond Shield, not a removal, not anything a player does. `frog()` is
told a seat and never anything else. `tests/index.html` renders one scene twice, plain and
with roles dealt, and asserts every `.iso-frog` is byte-identical; it also asserts
determinism across days, that different seats really are different frogs, and that the
catalogue is closed.

Molly has no seat, so she gets `HOST_APPEARANCE` — fixed, and proven to be no player's
frog. Her body is the calmest combination in the catalogue, so the host reads as the
reference the players vary from. **Two traits are hers alone**, in neither catalogue a seat
can be dealt from, and the tests assert that: `HOST_BROW` (`'host-arch'`), a big high arch
flaring outward, and `HOST_EYES` (`'host-lidded'`), the lid down to the middle of the eye.

**Half-closed is a permanent expression, which is exactly what a player's face is
forbidden** — mood belongs to the emotion badge, which changes from beat to beat. She may
have one because she never plays: she never votes and is never voted for, so it reads as
character rather than as a mood contradicting her own badge.

Three numbers in her face are floors rather than taste, each learned from a screenshot:

- **A brow's inner end must stop short of `EYE_X` (6.4).** The shape is mirrored, so an
  inner end past the centreline meets its own reflection — at `r * 1.35` the pair joined
  into one unbroken bar across both eyes. Size goes *outward*, where nothing collides.
- **Her brow's stroke stays under 1.5.** An explicit width is needed anyway, since
  `.iso-frog.is-host` sets a heavier 1.8 that children inherit; but past a player's 1.5 the
  line stops reading as groomed and starts reading as bushy. The test holds it there, so
  "big" has to come from span and arch — which is also why the arch is bounded: the ends
  sit at `by + 3` and the control at `by - 6`, peaking at `by - 1.5`, inside `FROG_RISE`.
- **The lid covers half, not two thirds.** At `0.3r` below centre too little white was
  left, and at stage scale both eyes read as dark smudges rather than as eyes.

She is drawn at 1.62 against the players' 1.45, so she is the one most likely to reach the
speech bubble's clearance — the headroom check uses her scale.

**Shut eyes are scene state, not a trait** (2.36). At the choosing everybody closes their
eyes at the same moment and opens them at the same moment, so `CLOSED_EYES` lives in
`iso.js`, is in no catalogue, is dealt to no seat, and reaches `frog()` as a flag about the
*scene* — true for every player on the stage or for none of them. Putting it in `EYE_TYPES`
or `appearanceForSeat()` would make it something a *frog* can be, which is the whole thing
the rule above exists to prevent; `tests/index.html` runs the byte-identical roles check
again with the flag on. Molly keeps `HOST_EYES` throughout — she is the one walking round.
Anything else that ever depends on the moment rather than on the seat belongs on the scene
the same way.

Three budgets go with the size variation, all checked rather than assumed:

- **`FROG_REACH`** (20 local units) times the largest build must stay inside half the 2.6-tile
  row spacing. The widest variant is 57px across, against the 61px of the frog it replaced.
- **`FROG_RISE`** (29 local units) must stay inside `BUBBLE_HEADROOM`'s ~55px head clearance.
  The tallest variant is 42px, so no scene had to zoom out. **`TOUCH_RISE`** (2.36) is the
  third: 30 local units, one clear of `FROG_RISE`, and it is *local* on purpose — a reach in
  screen units is a fixed distance from the **floor**, not from the head, so the touching
  hand hovered 13px over a small frog and sat on the brow of a large one.
- **`frogScale()` is the single source of truth for size.** `frogLabel()` calls it rather
  than repeating the expression, or a big seat's name drifts off its owner; so do
  `frogLabelAt()` (which `moveOccupant` uses to walk a name with its owner) and
  `touchReach()`.

The eyes are the one deliberate fill in the world: a white ball with a dark circle in it, on
every type, in fixed colours rather than the seat's. On a dark stage an outline-only eye has
nothing to look at you with. Both colours are presentation attributes, not rules in
`styles.css`, because `.iso-frog-body`'s dark fill is inherited and an attribute is what
beats it — `.iso-frog-pupil` is still `currentColor` and is what the nostrils use. The
`patch` belly is the other fill, and it has to be *lighter* than the body: darker, it reads
as a hole punched through the frog. **A hooded figure's eyes follow the same rule and are
deliberately not a frog's** (5.3): see "A hood, not a nose cone".

**A location is a vector structure** (`locations.js`): `walls` are polylines with a height, `objects` are furniture / plants / decoration / doors, and every one has a stable `id`, a `kind` and a `name`. The ids are load-bearing — a log entry carries `objectIds` naming what it was about, the beat carries them into the episode, and the stage adds `is-focus` to those nodes. `findObject(id)` resolves one from anywhere in the castle.

**Portable items** (`items.js`) are the other half: a closed catalogue of twelve kinds, each with a glyph in `iso.js`. Adding a kind without a glyph is a test failure, exactly like the emotions. An item's state — where it lies, who is carrying it — lives on the log, not on the location, because it is one day's worth of state and has to travel into the checkpoint.

### Emotions

`src/emotions.js` holds the twelve ids; `iso.js` draws a stroke face for each. Adding an id
without adding a face is a test failure, not a blank bubble.

**"No two draw the same face" is not "no two look alike"** (4.13). That check compares
`innerHTML`, so a unit of coordinate satisfies it completely — and it stayed green for twelve
iterations over a `sad` and an `angry` that were one picture: two pupils, two brows angled
down toward the nose, a down-turned mouth, differing by a unit of pupil height, a unit of
slope and a unit of mouth width. Twelve faces built from a small vocabulary of dots, brows,
arcs and mouths **will** collide again, and string distinctness will not notice.

So a pair whose meaning rests on one stroke gets a **semantic** check on that stroke.
`sad`/`angry` is separated by which end of the brow is lower — inner end down is anger, inner
end up is sadness, and the mouth cannot carry it because it is turned down in both — so
`faceShapes` marks those four paths with `.iso-emotion-brow` via its own `brow()` helper, and
`tests/index.html` reads the endpoints and asserts the two faces lean opposite ways by at
least three units. Marking the strokes is what makes the check possible; comparing markup is
what let the bug live. **`CLAUDE.md`'s "every brow is level end to end" rule is about a
frog's** face and must not be applied here — the badge is exactly where mood belongs, so
expressive brows are its whole job.

`happy`/`relieved` is the same shape of latent collision one step less far gone (arcs up
against arcs down, over the same smile, `relieved` saved only by its extra breath-dash), and
`smug`/`suspicious` the next. Both looked at in 4.13 and left alone.

Three more things to keep in mind:

- **An emotion is an action *and* a modifier.** `emote` is a beat where the face is the
  move; `emotion` is also a field on `talk`/`move`/`do_nothing`, and Molly's turn carries
  one too. Both end as `emotion` on the log entry, which `formatForPrompt` renders as
  `Hazel [suspicious]: "…"` — other players read faces, they are not just decoration.
- **The badge rides on the speech bubble, it never stacks above it.** Stacking needs about
  48px more than `BUBBLE_HEADROOM` reserves, and raising that zooms every scene out.
  Standalone the bubble sits at `sy - 78` with r=20, inside the headroom that already exists.
- **A CSS `transform` animation overrides an SVG `transform` attribute on the same
  element.** The pop is therefore two nested groups: outer positions, inner animates. Put
  them on one element and the bubble snaps to the origin.
- **The pop plays once per beat, which is not once per render** (2.21). The stage is
  rebuilt on every render and the wait ticker renders once a second while generating, so
  the face used to spring back into place every second — which read as a loop. The view
  keeps `poppedBeatKey` (`cursor:beat:entryId`) and passes `animate: false` when the render
  did not move the playhead; `popClass()` then adds `is-settled`, which turns the animation
  off but still draws the badge. It is a *same beat* rule, not a once-ever one: stepping
  away and back pops again. Same class of bug as the karaoke's `bubble.update(word)`,
  fixed the other way round.

**Everything that animates does so once per beat, and it all keys off `freshBeat`.** The
emotion pop (2.21), the floor/ballot chart via `chartedKey` (2.33), every ceremony
animation via `poppedBeatKey` (2.36-2.40, and the field's labels since 4.6), the
inner-thought card via `thoughtedKey`
(2.41), and the phase title card — and 5.13's boat card beside it — off `freshBeat`
**directly** (5.1). Anything added next
wants the same treatment: an animation that starts on a *render* replays every second while
generation runs, which reads as a loop.

**And once it is keyed, check what it computes to.** 5.13's card wore `is-settled` and kept
its entrance regardless, because `.title-layer.is-settled *` and `.title-card.is-boat` have
the same specificity and the later rule in the file wins. A check on the class alone cannot
see that; `getComputedStyle(node).animationName === 'none'` can.

**A second key is only needed when the thing can outlive a beat.** The chart is up for every
line a round produced and the thought card is a position of its own, so both need a key
beside `freshBeat`; the title card is up for exactly one beat, so "the playhead moved" is
already the whole answer and a `titledKey` would be a second thing to keep in sync for
nothing. The roster (section 7 point 3) is the chart's case again and takes `rosteredKey`,
keyed on **who is in it** — it is up for every line of a shot, so a key on the beat would
replay its rows on every one of them — and since section 18 point 3 that one key covers the
preference on its rows as well, which is what taking the strip away bought. The one value
that is genuinely arriving is answered from the data instead (`row.fresh`), which is the
ninth thing on this stage to animate once per moment with no key of its own.

**But "it keeps replaying" is not always the animation's fault, and once it was not.**
The card kept popping up while a day generated (section 3, bug 6) with `thoughtedKey`
present, correct, and completely innocent: `advance()` was clearing `state.thought` before
it knew whether it could move on, so each of its two "caught up with generation" retries —
which fire every 500ms and move nothing — walked back into card 0 and replayed the
interlude for real. The playhead was moving; the guard did exactly what it was told.

So before adding a second key on top of a first one, **ask which of the two things
changed**: the animation's freshness key, or the position it is keyed to. They fail
differently and the fix is in a different file. The rule that came out of it is worth
generalising: **state that says "where the playhead is" may only be written where the
playhead actually moves.** `state.word`, `state.thought` and `state.animT` are all that
kind of state, and a reset on a path that turns out to be a no-op is a replay.

`tests/ui.html` can now get into the state this all lives in. A dry run cannot on its own —
every stand-in answer resolves on a microtask, so a whole day generates inside one task and
playback, which runs on timers, never once catches up with it. `setFakePace(ms)` in
`fakeModel.js` puts a call genuinely in flight (zero by default, and zero means no timer at
all, so nothing else in the suite changes); the test walks the generation frontier forward
one `Step` at a time until the last beat of the episode carries a card, leaves one long call
outstanding behind it, and then watches. **The observable is the karaoke, not the entrance**:
a re-entry sends `state.word` back to zero whether or not the entrance animation replays,
so "the lit word never goes backwards while one card is up" catches it deterministically
where "the card popped twice" only catches it when the wait ticker happens to land in the
500ms gap.

**The sixth and the seventh do it without a key, and that is the better shape where it
applies** (2.50, 4.6a). A badge on the choosing's first lap is a node built when its window opens, which is
only "once" within one stage; the freshness question is answered from the *frame* instead —
`animate: face.p < PASS_POP`, so a rebuild past a quarter of the window draws it settled.
Whenever "is this arriving?" is a function of the animation's own progress, prefer that to
another key: there is nothing to keep in sync and it is self-correcting across re-renders.
The field's ring (4.6a) is the same shape taken all the way — its whole existence, not just
its entrance, is `ringPose(p)` of the label's own progress, so the node is created and
removed by the frame and a rebuilt stage comes back with the pulse exactly where it was.

**And the eighth answers it from the wall clock, which is the shape for a thing with no
ticker** (section 12 point 3). The silence label's blink is the first animation here that is
neither an entrance nor part of a ceremony: it is not tied to the playhead, so there is no `t`
to read its progress off and a ticker for it would be the machinery 5.1 deliberately is not.
So it is a CSS keyframe — 4.6a forbids one *for a ceremony*, and the reason is that a keyframe
runs on a clock of its own and restarts on every rebuild — with a **negative
`animation-delay` computed from `Date.now()`**, which is CSS for "this started that long ago".
Every node built at the same moment is at the same phase, so a rebuild is invisible; and it is
the one animation that deliberately outlives `is-settled`, because settled means "not
arriving" and a blink is not an arrival. The price it pays for having no ticker is that it
ignores the karaoke speed slider, which is right for an indicator and wrong for anything paced.

The ceremony animations are the ones that also have a *position*, so they follow the
karaoke's other half as well: `state.animT` lives in view state beside `state.word`, and a
render that lands mid-animation redraws it where it had got to. The ticker is `setTimeout` at
`ANIM_FRAME_MS`, not `requestAnimationFrame` — rAF does not run at a useful rate in the
headless browser the tests are driven from, so the choosing's circuit finished a fifth of a
lap in and every touch fell between two frames. The position is read off `Date.now()` rather
than counted in frames, so a stuttering animation still ends when the beat does.

### One ticker, several animations (2.37)

`src/world/ceremony.js` is the list of stage animations and nothing else. There were three
by the time 2.37 and 2.39 landed, the ending screen (2.40) made four and the competition's
labels (4.6) made five, so `day.js` holds
**one** ticker (`startAnim` / `tickAnim` / `stopAnim`, `animCeremony`, `animScene`,
`state.animT`) and the registry says which animation owns a beat. Three hand-wired copies of
iteration 22's six moving parts was the whole cost of the iteration.

Every entry has the same members and all of them are pure except `paint`: `for(entries,
entryId)`, `animates(data)`, `sceneOptions(data)`, `scene(built, data)`, `end(scene)`,
`maxEnd`, `durationMs`, `frame(t, scene)`, `paint(svg, frame, opts)`, and two optional
members, `stillT(data)` and `overlay(data, opts)`. The arithmetic stays in the module that
owns each animation; this file is an adapter and a list.

- **`animates` is separate from `for`** because `choosingFor` answers across its whole
  eyes-shut window but only *walks* on one line of it. Without it the registry cannot say
  "inside the ceremony, but not the animation".
- **`stillT` is what such a beat does instead** (section 3 bug 4), and it is the second
  optional member. It returns the `t` to paint the frame at and hold, or null for "paint
  nothing" — and null is the right answer for the choosing, where a shut-eye beat is an
  ordinary scene that `sceneOptions` has already told about the eyes. The Toads Meeting's
  phase header is the case that needed a number: frame **zero** of the arrival is an empty
  chamber, which is what the room actually looks like a beat before the door opens. Only
  `ROBES` has one, `tests/index.html` asserts that, and a ceremony must return null for a
  beat it *is* animating or the frame would be painted from two clocks.
- **`sceneOptions` is how scene state reaches `buildScene`** — `eyesClosed` for the
  choosing. The alternative was `day.js` testing the ceremony's `id`, which is the
  hand-wiring the registry exists to remove.
- **`maxEnd` exists because `beatDuration` runs before the render.** The beat is scheduled
  before a scene is built, so `end(scene)` is not available there; `maxEnd` is an upper bound
  that needs no scene, and `tests/index.html` asserts `maxEnd >= end(scene)`.
  **It is a number *or* a function of the `for` data** (4.6). Four of the five bounds are
  fixed by their own arithmetic — a lap and a half, one pass, three revolutions — but the
  field's sequence is one label per prop and the prop count is on the log, so a constant
  would have to be `MAX_COMPETITION_ITEMS` and would hold every competition's beat for
  fifteen seconds however few props went out. The data is available at scheduling time for
  the same reason the beat is: `for` is what produced it. `ceremonyBound(ceremony, data)` is
  the one place the two forms meet, `ceremonyMs` takes `(ceremony, data, tailMs)`, and the
  test asserts exactly one bound on the registry is a function.
- **At most one animation owns a beat**, and the windows do not overlap because the choosing
  closes its own with `detail.eyes === 'open'`. If two ever did claim one, the first in the
  list wins — deterministically, and asserted.
- **`paint` moves nodes; it never re-renders.** A render per frame restarts the karaoke, the
  emotion pop and the chart. `slotByDepth()` in `stage.js` is how an animation's *own* nodes
  (a robe, a robed Molly, an envelope, a whole staircase) get into the painter's stack.
- **`overlay` is the one optional member** (2.40), and only the ending has one: an HTML layer
  over `.stage-frame` for an animation whose point is *words*. It is HTML for the reason
  written at the top of `chart.js` — anything inside the isometric `<svg>` is scaled by the
  viewBox, so prose is tiny in a wide frame and enormous in a narrow one. `day.js` calls it
  with `?.`, which is the coupling the registry exists for: the alternative was testing
  `ceremony.id === 'ending'`.

### The endless stair (2.40)

`src/world/staircase.js` is the ending screen, and it is the first entry on the registry that
does **not** paint over a room. Every animation before it moves nodes around a location with
a floor, walls, furniture and occupants; the stair has none of those and cannot, because it is
endless. So `locations.js` gives `the-spiral-stair` `ground: 'void'` (which `floor()` draws as
nothing at all), no walls, no objects and **`anchors: null`** — a location nobody stands in,
where `placeOccupants` returns an empty cast however many players are handed to it. The 9×9
grid is not a floor, it is the **frame**: `renderScene` fits the viewBox to it.

**The illusion is arithmetic, and it is the whole module.** A spiral of `STAIR_STEPS` treads
to the revolution is periodic — turn the flight by one tread's angle and drop it by one
tread's rise and it is identical to itself. So the animation's period is one **step**, not one
revolution: `stairFrame(t)` and `stairFrame(t + 1/STAIR_STEPS)` are byte-identical, and
`tests/index.html` asserts exactly that. Molly is stationary because the stairs move under
her — she is drawn at one fixed point and never translated at all, which is what the point
asks for and is also the easy half.

Four numbers in it are floors rather than taste, and three came out of screenshots:

- **`STAIR_RISE` matches the climb of one revolution to the height of the flight's own
  ellipse.** A revolution climbs `STAIR_STEPS * STAIR_RISE * UNIT_Z`; a circle of radius
  `STAIR_R1` projects to an ellipse `2 * STAIR_R1 * TILE_HALF_H * √2` tall. At 0.5 the climb
  was the larger, every turn closed into a disc with clear air above it, and the drawing was
  three flying saucers on a pole. Matched (0.38), the turn arrives back at the front exactly
  where the turn below it left off and the flight is one continuous helix. The test checks the
  match, not the number.
- **The geometry uses `stepPhase(t)`, never `t`.** The drawn index range is fixed and the
  treads slide within one step; using `t` directly is the same picture for one step and then a
  flight descending out of the bottom of the frame for ever.
- **`STAIR_REACH` and `STAIR_FADE` hide the seam.** Each period both ends of the range slide
  down one tread and snap back, so somewhere a tread appears and a tread vanishes every step.
  `REACH * STAIR_RISE * UNIT_Z` has to clear the frame plus a tread's own overhang, and
  because the log column is draggable "off screen" is not a fixed distance — hence the fade:
  the last `STAIR_FADE` treads ramp to nothing, keyed on the tread's *position in the flight*
  and never on its index, or it would flicker.
- **`STAIR_SKIRT` is what makes it a staircase.** One tread's worth of skirt under each tread
  hides nothing and the far side of every turn shows through the near side; 2.2 treads is a
  continuous opaque helical band, which is what a spiral stair's outer stringer does. It has
  to stay the *darkest* thing in the drawing — darkening the tread tops to hide the far side
  as well was tried and reverted, because it swallowed the skirts and the flight went flat.

`stairDepth` is the stair's own painter's key, **not `iso.depth`**: that weights elevation at
0.01, which is a tie-break for two things on one tile, and a helix stacks 55 treads over one
footprint. Along the camera ray `x + y` and `z` move together at `UNIT_Z / TILE_HALF_H`, so
that is the weight. Molly sorts in the same stack as the treads rather than on top of it,
which is what puts the rail she is behind in front of her hand.

Her robe is `robe()` from 2.37, hood up, and the envelope is `envelope()` from 2.39 — both
gained one optional argument for this and nothing else: `robe().place(x, y, z)`, because a
figure on the stair is not standing on the floor, and `envelope().pose({scale})`, because at
full size in her hands it is 36 units across against 48 units of shoulder and read as a
shield. The location is `host: false`, so she is a node this module owns and removes, exactly
like the sealing's Molly.

### The ending titles roll the notebooks (section 20)

> At the end of every episode, make an "ending titles" section, but instead of showing titles,
> list all players' personal notes, and scroll them slowly for the viewers' convenience.

`src/world/credits.js` is the lookup and the roll's arithmetic; `endingCard` in `staircase.js`
builds the node; `day.js` owns the one clock. The ending card is now the **first thing in a
roll** — an opening block exactly one frame tall holds it where it has always stood — and the
notebooks follow below it, off the bottom of the frame. After `CREDITS_DELAY_MS` (8s) the whole
roll climbs at `CREDITS_PX_PER_S` (18px/s) up the card's own column, the right half of the
frame where the veil is darkest, until the last notebook's bottom sits at the frame's bottom,
and holds there. The stair keeps its own three turns behind it and comes to rest as before.

**It is the tail of the ending beat, not a phase of its own, and that was the one real
decision.** A phase would be one more line on the log, written at generation time — so not one
day on disk would have titles until regenerated, which is section 3 bug 4's lesson. It would
also have grown `schedule.js`, the estimate, the id lists both days spell out, and the
checkpoints: **a completed day's checkpoint points one past the last phase**, so appending a
phase after `ending` would have turned every finished day's "the day is over" into "resume at
the titles" — invisible today only because `resumePoint()` hides a generated day's resume
point, which is one guard between that and a Carry-on button. As a derived overlay on the ending beat the
titles read `log.notes`, which every day has carried since milestone 1, and cost nothing
anywhere. What it gives up is a step of its own in the phase timeline.

Five things hold it up:

- **The roll is the karaoke's kind of position, not the ceremony ticker's.** Every animation on
  the registry runs on the wall clock whether or not playback is paused, which is right for a
  walk that is over in seconds. The titles are read and can run for minutes, and "for the
  viewers' convenience" means a viewer can stop on the notebook in front of them. So
  `state.roll` sits beside `state.word`: roll-clock milliseconds at 1×, advanced by
  `startRoll`/`tickRoll` only while `state.playing` — real time since the last tick times the
  speed, read every tick, so the slider applies mid-roll — **reset exactly where `word` is**
  (every place the playhead moves), and **untouched by `play()`**, which resumes it (section 3
  bug 3). `stopPlayback` stops it; teardown goes through `stopPlayback`.
- **It moves the node, never renders**, through the roll's own `roll(px)`, the discipline of
  every `paint` and of `bubble.update(word)`. A render for any other reason rebuilds the roll at
  `rollOffset(state.roll)`, so the wait ticker's once-a-second rebuild puts it back where it was.
  The CSS has no keyframe on it: a keyframe would restart on every rebuild and ignore both the
  pause and the slider (4.6a's rule).
- **The last beat of the day is held open for it, and the hold is *measured*.** `maxEnd` exists
  because a beat is scheduled before a scene is built; the roll's length is a fact about the
  notebooks, the font and the frame, and both `advance()` and `play()` render before they
  schedule — so `rollLeftMs()` reads `rollEnd()` off the mounted node (`offsetTop`/
  `offsetHeight`, not a rect, for 2.41's reason: the roll is transformed). `beatDuration` takes
  it into its maximum, and **`advance()` asks again before it does anything else**, because the
  slider can change how long is left mid-roll. Without that the stair's 21.7s hold ran out,
  playback reached the end of the episode, stopped, and froze the titles half way up.
  `ENDING.maxEnd` is untouched — the stair's own bound is still `STAIR_TURNS`.
- **"All players" is everybody who played *this* day, read off the log** — anyone in the
  audience of, or the actor of, a visible line up to the ending. Not the season's cast: a
  notebook is carried into every later day (section 15), so a player taken on day 2 would
  roll a stale notebook on day 4 as if it were tonight's. Not `player.removed` either, which
  is current state — `roleAt`'s trap. The log answers both honestly: the Round Table's loser
  was at breakfast and is listed; a player taken in the night was removed before the day's
  first line (3.1) and is in no audience. Seat order. Molly has no notebook. An empty notebook
  keeps its row and says `EMPTY_NOTEBOOK` in muted italics rather than dropping the name.
  **No role and no removal marker**: both are current state, and a rewatch of day 2 must say
  what day 2 said.
- **The notes are the day's own**: `state.session?.log?.notes ?? day.log?.notes`, exactly the
  Players popup's read. Notebooks are day-scoped, so the titles of day 2 are day 2's whatever
  has been played since.

**The numbers, measured at the owner's 1536 × 718** (frame 1028 × 240): the card at rest is
179px, so it still fits; the column is 460px of `.78rem` (19.5px) type on a 30.2px line, 8 lines
of the frame at a time, about 51 characters a line — so 18px/s is three fifths of a line and
about **30 characters a second**, and a line takes 13 seconds to cross the frame. A plausible
day-1 cast of ten with ~200 characters each rolls 2281px, **about two minutes**. Ten full
notebooks (5000 each) roll **29,979px — about 28 minutes at 1×**, 7 at 4×, which is longer
than the whole of day 1. Nothing caps it: which part of which notebook to leave out is not a
decision the view can make, and the speed is one constant.

**The soft top and bottom edges are on the layer, and only while moving** (`is-rolling`): a mask
on the transformed roll would move with it, and at rest the 179px card in a 240px frame would
lose its first and last lines to a fade.

`tests/index.html` holds the lookup and the clock as arithmetic; `tests/ui.html` plays a real
generated day through its ending at 4× — held through the delay, climbing, frozen by a pause,
rebuilt where it was, resumed rather than restarted, still playing past the stair's own hold,
at rest on its last frame, playback stopped, and back to the card when landed on afresh — and
builds a 1028 × 240 probe for the owner's geometry; `tests/estimate.html` asserts the ending
still spends no call on the real engine.

### A robe is a function of nothing (2.37)

`robe()` in `iso.js` takes no seat, no appearance and no build. Every hooded figure in the
castle is the same shape, the same size and the same colour (`ROBE_COLOR`, outside the
player palette), none of them carries `data-seat`, and Molly wears the same one to collect
the envelope (2.39) — a robe of her own colour would say which figure she is before she is in
the room. `tests/index.html` renders a chamber twice with the cast permuted and roles dealt
and asserts every robe's drawing is byte-identical.

**Anonymity does not come from the robe covering the frog, and that is the lesson of 2.37.**
Covering was the first design and it failed twice. A frog is 57px wide, 42px tall and widest
at the belly, so a shape containing it at every build in the catalogue is about 64 by 64 —
which rendered as a lampshade, then a rocket, then a hooded lamp — and worse, containment is
a geometry argument that has to hold at five builds, five eye sizes and four leg types. It
very nearly did: the frog's own outline came through the seam where the hood met the
shoulders, in the seat's own colour. So **`paintRobes` draws the frog at `opacity: 0` for as
long as it is hooded**, and the robe is shaped for legibility instead. Nothing to leak is a
stronger guarantee than something covered up, and it is one assertion rather than a
containment proof.

Freed from containment, the shape can read: broad shoulders against a much narrower cowl
(the step is the whole difference between a hooded figure and a chess pawn, and it is a
check), a hem below the anchor, sleeves meeting in front, and a wide low void with a heavy
brim across it — unstroked, the void is invisible on this dark stage and the cowl goes back
to being a solid dome.

### A hood, not a nose cone (5.3)

2.37's third shape was still its second one. "The head opening makes the entire picture look
as a space rocket" is a diagnosis of a **silhouette**, not of an opening: an ogive 40 across
and 44 up, tapering smoothly from the collar to a rounded tip, with a 19-unit hole two thirds
of the way up it. Everything else about the robe is unchanged — the reveal, the schedule, the
constants 2.37 measured for the shoulders, the collar and the hem, and the whole `host: true`
path.

**Three numbers turn a cone into a cowl, and two of them pull against each other.**

- **`ROBE_TOP` came down 58 → 50** and **`ROBE_COWL_HALF` (19.5) was named**, so the cowl is
  39 across against 36 up — *wider than it is tall*, where a cone is by definition the
  opposite. The swell is above the collar (16), which is the real anti-cone property: a
  cone's widest point is its base, and cloth thrown over a head bulges past the neck it lands
  on.
- **…and it still stops well short of the shoulders** (24). That is 2.37's own step, and
  widening the cowl to meet the shoulders is the *other* failure — the tub — so there is a
  check on each side of it now rather than one.
- **The opening spans more than half the cowl's width** (`ROBE_FACE`, rx 12.5 against the old
  9.5) and sits low, near the collar, where a face in a hood actually is. This is the check
  that bites: the old opening was *already* wider than it was tall and already below the
  cowl's mid-line, so every obvious way of writing "not a porthole" passes it. 19 units of
  hole in 40 units of cowl is what a porthole is.
- **`ROBE_BRIM` is a band outside the opening, not an arc under it.** At stage scale — where
  a figure is about 85px — the doubled front edge does more to say *draped* than the
  silhouette does.

**The eyes are the garment's, and there is nothing they could be drawn from.** Point 3 asks
for eyeballs with black pupils, and eyes are the strongest identity signal a face has:
`appearanceForSeat` deals five eye types and three eye sizes precisely so a frog's eyes say
which seat it is. So `ROBE_EYE` is two fixed circles in this file's constants — the same pair
on every wearer, mirrored about the centreline, at one radius — reached through a `robe()`
that has no seat, no appearance and no build to take. They follow the frog's rule for the one
deliberate fill in this world: a white ball with a dark circle in it, both set as
**presentation attributes**, because the cowl's own fill is inherited and an attribute is
what beats it. 2.37's byte-identity-across-permuted-seats check is untouched and still green.

**`EYES_GONE` (1/3) is one number because both halves of the crossing are solved against
it.** The frame this could have produced is four eyes in one face — the hood's pair and the
wearer's, both half there. The garment's eyes reach nothing at `hood = 1/3`; a host's head
starts from nothing at `hood = 1/3`; and the face only clears the collapsing cowl at about
`hood = 0.79` (`hoodBack`), so the two never share a frame. `tests/index.html` asserts the
crossing from both sides, and against `robesFrame`'s own `body = hood` for a Toad.

**A hooded host has no head either, and that is not a containment argument.** `pose` fades
`.iso-robe-head` in on the hood, exactly as `paintRobes` fades a Toad's frog in. It had to:
"the cowl covers her" was never true — her brow arcs reach about 21 units out where the cowl
reaches 19, so a hooded Molly showed two white eyeballs and two brows either side of the
cloth **before 5.3 as well as after it**, verified by drawing 2.37's own path over her. She
is never posed hood-up in the game, which is exactly why nothing caught it, and 2.37's lesson
is that nothing to leak beats something covered up.

Two numbers in the reveal are floors rather than taste:

- **`hoodBack` is cubic ease-out.** The cowl collapses by scaling about its collar, so at
  half collapse it is still across the eyes of the largest build and the face only clears at
  about `hood = 0.79`. Linear spent three quarters of its window showing nothing; quadratic
  reaches 0.75 by the middle, still short; cubic reaches 0.875.
- **`SHED_FROM` overlaps the unhood.** With the cloth fading only after the hood was fully
  back, the reveal was three frogs' eyes and brows over a collar — the grin still behind the
  robe, and "we see their faces" wants the mouth. Lowering the collar far enough to clear it
  turns the robe into a skirt.

**Names are blanked, not hidden.** `paintRobes` empties the label and parks what was in it
**off the document** until the reveal. Hiding it with CSS or an attribute leaves the name in
the markup and in the accessibility tree, which is a name behind a curtain rather than "we
cannot know who they are". **For five iterations it was parked in a `data-name` attribute on
the tag itself** — in the markup, one `querySelector` away — and the check only read
`textContent`. Since section 19 point 1 it is the tag's child nodes (the team dot included) in
a module `WeakMap`, and a check asserts no `data-name` on a hooded stage.

**Two opacities per figure, not one.** `robe` fades at the reveal; `body` is the frog, and it
is 0 until the figure sets off and 0 again for as long as it is hooded. One number for both
put three *bare* Toads stacked in the doorway for the first fifth of the shot.

**A robe with a head in it is Molly's, and only ever Molly's** (section 3 bug 5). `robe()`
grew one option, `host: true`, which draws a frog in the opening so that the figure
collecting the envelope — and the one on the ending stair — has a face instead of being a
fourth stranger in a room of three. It is the exact opposite of what 2.37 asks for
everywhere else, so the two are kept from pulling against each other structurally rather
than by care:

- **The option is a flag, not an appearance.** `host: true` takes no seat, no build and no
  colour: the frog it draws is always `HOST_APPEARANCE` in `HOST_COLOR`, hard-wired inside
  `robe()`. There is no argument to smuggle a seat through, so no way of calling it can make
  a Toad identifiable, and 2.37's byte-identity-across-permuted-seats check for hooded
  figures is untouched and still green.
- **The head is drawn *first*, behind the cloth and behind the cowl.** So a hood posed up is
  the faceless cowl it always was — the cowl's fill is opaque — and only `pose({hood: 1})`
  shows her. Composition, not a second code path.
- **Only what rises past the cloth is seen**, which is why there is no clipping and no
  second drawing of a head: `frog()` draws from the feet up, and `ROBE_HEAD_LIFT` /
  `ROBE_HEAD_SCALE` place it. Both are floors from a screenshot. The **lift clears the
  bunched cowl, not the cloth** — the collapsed cowl is opaque and lies across her grin, and
  eyes and brows over a collar is exactly the frame `SHED_FROM` exists to avoid, except that
  her robe never fades so nothing would ever finish the job. The **scale is under 1** because
  at her own 1.62 her widest part sits level with the shoulder seam and her outline crosses
  it, which reads as a barrel with a face on it.
- **She is not an occupant, so `.iso-frog` is no longer the test for "attends this phase".**
  `renderScene` stamps `data-occupant` on what it *seats* and on nothing else, so that
  attribute is the honest predicate; three checks that counted bare `.iso-frog` nodes had to
  be narrowed. Any new check about who is in a room wants `[data-occupant]`.

### LLM access

`src/llm.js` is the only place that calls a model. It reads the key through `src/env.js`, which fetches `.env` from the served root — no build step, so the key is readable by anything that can reach the dev server. `.env` is gitignored; `.env.example` is the template. `openRouterKey()` returns `null` for a missing file or an unfilled placeholder — treat that as "ask the user to fill in `.env`", never as a retryable error.

**Generation calls models for real**, and every call spends the user's money — do not run one to "check it works" without asking. See **Spending money** below: `fakeModel` answers every schema, and the UI exposes it as "dry run".

**A real run fails in ways a dry run never does**, and each one used to look like
the day quietly stopping. The rule now is that a day must always fail *loudly*:

- **Every request carries a deadline** (`CALL_TIMEOUT_MS`, 180s). A non-streaming
  OpenRouter call holds the connection for as long as the provider takes, and a
  queued one simply never answers — without a deadline the whole day waits for
  ever with the UI still saying "generating…". The caller's abort signal and the
  deadline are kept distinct: an abort is the user pressing Stop, a timeout is a
  fault worth reporting.
- **OpenRouter answers 200 with an `error` object** when the upstream provider
  fails mid-request. Reading `choices` off that yields `""`, so `chat()` checks
  for it explicitly.
- **A JSON schema is a request, not a guarantee.** `strict` is honoured by the
  provider, not by OpenRouter, so a model can return well-formed JSON missing
  half the contract. `schemaViolations()` checks the parsed answer against the
  `required` list that is already in the schema — which is why the check lives
  in `llm.js` and covers every call site for free. A field typed
  `['string', 'null']` is allowed to be null; a plain `string` is not.
- **A model that ignores the schema entirely is salvaged, not lost** (2.35).
  "Unexpected character at line 1 column 1" does not mean the model said nothing
  — an empty answer is `EmptyResponseError`, with a different complaint. It means
  the first character is not `{`: a ```` ```json ```` fence, a "Here is the
  JSON:" preamble, or reasoning wrapped round a perfectly good object.
  `extractJson()` tries the whole text, then each fenced block, then each
  balanced `{…}` span in the prose, and prefers a candidate that satisfies the
  schema over one the model merely talked about. Two rules: **salvage, never
  repair** — whatever comes out still has to `JSON.parse` on its own, because a
  half-understood answer reaches the log as a line somebody said — and **a brace
  inside a string is not a brace**, so it is a scanner with string and escape
  state, not a regex. A salvaged answer is a working call and a warning at once:
  the call-log row says so, and the model's escalation floor rises.
- **Never truncate what the model actually said, either** (2.35).
  `InvalidJsonError` carries the raw content in `body`, `EmptyResponseError` too
  — the same rule as 2.7 applied to a parse failure instead of a refusal. The old
  error kept only the parser's complaint, which is why ten identical failures
  taught the owner nothing. Every error thrown after the response arrives also
  carries `callInfo`: the generation id (`payload.id`, what you type into
  openrouter.ai/activity), the **provider that actually served it**
  (`payload.provider` — a routed request can reach any of a dozen under one model
  id), the served model, the response-format mode and rung, the finish reason and
  the token counts. Both reach the FAILED row in the call log as well as the
  error card: the card is one screen, the saved day log is still there tomorrow.
- **Never let an entry with a non-string `text` reach the log.** It renders
  once, then throws in `renderEntryRow` on *every* subsequent frame — and that
  crash is what actually froze the player, a long way from the model that caused
  it. The renderer is now defensive as well, so one bad line costs one bad line.
- **The view must not be able to stop generation.** `createSession` calls
  `onEvent` through a guard: a `render()` that throws used to escape the pump, so
  the caller's `await` rejected and the view never ran the line that clears its
  "generating…" flag. A broken presentation is a bug to fix, not a reason to lose
  the day.
- **A failing call writes its own explanation** — the `FAILED` row in the call
  log — and then throws, which skips the engine's next drain. The session flushes
  whatever the log holds but has not yet shown, or the day stops exactly one line
  short of its own reason.
- **Never truncate a provider's refusal** (2.7). The useful half of an OpenRouter
  error is the *end* of it — `metadata.raw` names the provider and says whether
  to retry or attach your own key — so a `slice(0, 400)` cut off the only
  actionable sentence. `OpenRouterError` now keeps `body` verbatim and
  `readErrorBody()` pulls out `message`, `code`, `provider` and `raw`; the card
  leads with the sentence, lists the fields, and puts the raw payload one click
  away. The card must also wrap and cap its height — on a fixed-height page a
  wall of JSON otherwise pushes the stage off screen.
- **The card copies itself** (2.27). `debugReport()` is pure and exported, and
  assembles everything a bug report needs: the message, the parsed provider
  fields, the raw body *whole*, the attempt count, and the context the error
  cannot carry — season, day, phase, the failing call, the run's terms, how far
  the day got. Since 2.35 it also carries **what the model actually said**, the
  OpenRouter generation id and serving provider, the response-format mode and
  rung reached, the token counts, and which models are failing structured output
  and how often. The failing call comes from the log, not the exception:
  `agents.call()` writes a FAILED row into `call-log` naming the model, the
  purpose and whose turn it was before it rethrows, so `failedCall()` walks the
  entries backwards for the last one with `detail.error` and no `retrying`.
  Copying has three rungs — `navigator.clipboard` (missing on an insecure
  origin, and it rejects when the document is unfocused), a hidden textarea and
  `execCommand`, then the text on screen in a selectable `<pre>` — and none of
  them may throw into the render.
- **`fill()` names the prompt in its error.** A missing placeholder stops the
  whole day, and "placeholder "floorNote" has no value" does not say which of
  nine files asked for it (2.9).

- **A bad answer is retried three times before the day stops** (2.11).
  `isRetryable()` says which failures are worth another go — bad JSON, an empty
  or short-of-contract answer, a timeout, a 429 or a 5xx, a network blip — and
  which are not: no key, the user pressing Stop, or a 4xx that will say the same
  thing three times. `withRetry()` backs off between tries and calls `onRetry`,
  so `agents.call()` can put each failure in the call log; three silent retries
  look exactly like one very slow call. The error that escapes carries
  `attempts`, and the error card offers **Try again**, which resumes from the
  last action checkpoint rather than remaking anything. `createAgents` takes
  `retryDelayMs` purely so the tests need not wait out the backoff.

- **A retry must differ from the try before it** (2.35). The three attempts used
  to send a byte-identical request, so a deterministic formatting failure failed
  three deterministic times — which is how the same model failed ten runs in a
  row. The attempt number now travels from `withRetry` through `agents.call()`
  and `session.callModel()` into `chat({attempt})`, and
  `buildStructuredRequest()` climbs a three-rung ladder: **0** the `json_schema`
  request that has always been sent; **1** the same plus
  `provider: {require_parameters: true}` (a real OpenRouter provider-routing
  field: only providers that support every parameter in the request) plus a
  "reply with a single JSON object and nothing else" instruction appended to the
  prompt; **2** `response_format: {type: 'json_object'}` with the schema's keys
  written into the prompt, and no provider constraint — the widest routing.
  Two things this rests on:
  - **The ladder has a memory.** `structuredModeFor(model)` is the rung a model's
    calls *start* on, raised whenever it ignores the response format. A day is
    300+ calls; paying for the climb on every one of them is the actual cost of
    "ten times in a row". `resetLlmMemory()` clears it, and only the tests need
    that.
  - **`require_parameters` can starve a model of providers**, which comes back as
    a 4xx that would otherwise be final. When we sent the constraint and got a
    4xx, the model goes into `constraintRejected` (it never gets the constraint
    again) and the error is marked `providerConstraint` — the one 4xx
    `isRetryable()` says yes to, because the next attempt does not send it.
- **A model that is simply broken is named, never replaced** (2.35). `llm.js`
  counts structured-output failures per model for the session; past
  `HOPELESS_AFTER` the `InvalidJsonError` message gains a paragraph naming the
  model and telling the user to give that seat a different one, and
  `modelHealth()` rides on the error so the debug block can list every offender.
  The cast is the user's configuration — silently substituting a model would be
  changing the game to hide a fault.

**`session.inFlight` is a list, not a single call** (2.14). It used to hold one —
whichever started last — which was wrong the moment the floor loop began asking
a whole room at once: five parallel calls looked like one. Each entry carries
`{id, model, who, purpose, startedAt}`; the log panel draws them as dashed
`is-pending` rows that tick, and they vanish when the real row is written.
Nothing is logged until an answer arrives, so without those rows a round of six
is thirty seconds of blank screen. The wait ticker re-renders every second while
generating — unconditionally, so the rows also clear on the tick *after* the
last call returns. The transport names the count and times the oldest call,
which is the one holding the round up.

**Persistence** is two stores and they are not alternatives, both reached only through
`store.js`. One is always there and always written, so the app works the moment it loads;
since 6.3 that is **IndexedDB** (`src/storage/state.js`) and *not* a single `localStorage`
key. A **folder on disk** is opt-in (point 10): `connectFolder()` asks for one, and from
then on every season, day log and episode is mirrored as JSON —

```
index.json                          every season, by id
seasons/<id>/season.json            the cast, the crew, the outcome (no day logs)
seasons/<id>/day-1.episode.json     scenes, status, and the checkpoint
seasons/<id>/day-1.log.json         entries, notes, occupancy, items
```

The handle lives in IndexedDB, so `reconnectFolder()` in `app.js` reopens it silently on
the next visit when Chrome still holds the grant; asking for it back needs a click, which
the seasons page offers. Writes are **queued per season and per day, never awaited** — a
day log carries every prompt of the day and generation must not stall behind the disk. On
reconnect the folder wins for seasons it has; a season only this browser knows is kept and
written out. `memoryStore()` in `files.js` is the same interface over a Map, which is what
lets `tests/storage.html` prove the whole save / reload / resume path headlessly —
and, since 6.1, the whole *mirror* too: `useFolderStore(store)` is `connectFolder` without
the gesture the File System Access API insists on, so the tests hand it a `memoryStore()`
and watch real files appear and disappear.

**That layout is now the layout of both stores** (6.3). `idbStore()` in `storage/state.js`
is the same read/write/remove/removeTree/list interface over IndexedDB, with those paths as
keys, so `vault.js` writes into either without knowing which and **a day is one record**
rather than a slice of one enormous one. Six things hold it up:

- **The synchronous API did not move.** `getSeasons()`, `getSeason()` and `getDay()` still
  read an in-memory `state` — making them async would ripple through every view. Reading is
  asynchronous, so `store.js` exports `ready()` and `app.js` awaits it before mounting the
  first view, the way it already calls `reconnectFolder()`.
- **`STORE_OPEN_TIMEOUT_MS` (5s), and `boot()` is called at the *bottom* of its section.**
  A blocked `indexedDB.open()` does not fail, it never returns — so without a deadline
  `ready()` never resolves and the app mounts nothing at all, for ever. And a `boot()` call
  placed above a `const` it reads runs into that binding's temporal dead zone (the body runs
  synchronously to its first `await`), failing the open instantly with a `ReferenceError`
  where the timeout should be. That happened twice while 6.3 was written;
  `tests/index.html` asserts a boot never fails on the module itself.
- **One write queue per store, not one shared.** A folder that has gone away must not
  swallow the writes meant for the browser's own store — which is the exact shape of failure
  6.3 is about. `createMirror(store, where)` owns a queue and an error; `mirrors()` is the
  list.
- **A failed write reaches the screen.** `saveStatus()` and `onSaveError()` are the store's
  side; the day view draws a `.save-fault` card above everything (it is where a day is being
  made, and where losing one costs most) and the seasons page draws one too. `retrySave()`
  writes everything again. `console.error('[store] could not save state')` is invisible to
  somebody watching an episode, and that silence is half of why a day was lost.
- **The `localStorage` copy is imported once and then left alone for ever.**
  `importLegacyState()` runs only when the store has **no index record** — the presence of
  the index, never an empty season list, because a user who deleted their last season has an
  index listing none and re-importing over that would resurrect what they threw away. It
  writes the index on the first boot whatever happens, including when there is nothing to
  import and when what is there is unparseable, so it can only ever run once. Nothing writes
  `treacheroustoads.state.v1` again; it stays as the only backup of anything created before
  6.3. **`treacheroustoads.prefs.v1` stays in `localStorage`** — it is small and is how one
  browser looks, not what happened in the game.
- **`useStateStore(store)` is `useFolderStore`'s twin for the always-on store**, and the
  three test pages that touch `store.js` each take a `memoryStore()` through it before their
  first check. `flushSaves()` waits for the queues, which the app never does.

### The index is shared state, and two tabs write it (section 16)

**`index.json` is the only list of seasons there is.** `readAll` follows it and nothing else,
so a season whose row is missing is invisible however intact its records are. And it used to
be rewritten **whole** from whichever tab wrote last: a tab that had been open a while still
believed in the old list, and the moment it created, renamed, imported, duplicated, started a
day, removed a day or deleted a season it wrote that list back and the other tab's new season
stopped being listed.

**The merge rule is three clauses and the third is the one a naive union gets wrong.**
`mergeIndex(stored, seasons, {deleted})` in `vault.js` is pure and synchronous:

- **a season this tab holds wins**, because it has the record in hand and is writing it in the
  same batch;
- **a row it has never heard of is kept untouched** — another tab put it there;
- **a season it deliberately deleted is dropped.** From inside the merge those last two are
  the same thing ("a row I have no season for"), so `store.js` keeps a `deletedSeasons` set,
  added to by `deleteSeason` and **never cleared** for the life of the tab, and hands it to
  every index write. Keep every stored row and deleting becomes impossible; keep only this
  tab's and the bug is back. **The check is the pair** — a foreign season survives *and* a
  deleted one stays deleted — because either alone passes while the other rots.

The stored order is kept for rows that were already there, so the list does not reshuffle
itself every time a different tab writes it, and **`writeIndex` always writes even when the
merge changed nothing**: the presence of that record is `importLegacyState`'s "this store has
been booted before" flag, so a write skipped as a no-op would leave a fresh store looking
un-migrated for ever.

**`idbStore.update(path, apply)` is the atomicity**, and it is genuine rather than narrowed:
the `get` and the `put` are one `readwrite` transaction, which the browser serialises across
tabs of the same origin. `apply` must be **synchronous** — an `await` inside a transaction
returns to the event loop and a transaction with no pending request commits, so the next
`put` throws `TransactionInactiveError`. That is why `mergeIndex` is pure and why `update`
takes a function rather than a value. `tests/live-store.html` races two index writes and both
survive.

**Only IndexedDB has one, and that is a decision.** `writeIndex` falls back to read-then-write
for a store without `update`, which is what the folder actually is — the File System Access
API has no transaction to offer, and an `update` on the folder store would be that same pair of
calls wearing a name that promises otherwise. `memoryStore` takes the fallback too, so the
suite exercises it.

**Tabs tell each other, over a `BroadcastChannel`** (`treacheroustoads.tabs.v1`). The primary
mirror posts what it *actually wrote* once the batch is on the store — the queue already knows
which seasons and which days moved — and the other tab re-reads those records and no others.
"Re-read everything" was never available: `readAll` reads every day log of every season and a
generating tab writes one every phase boundary. `hello` / `here` / `wrote` / `bye`, a tab id on
every message, and **a tab never acts on its own id** — the spec says a message is not
delivered to the object that posted it and `tests/live-store.html` confirms it (sender heard 0,
the other object in the same page heard 1), but a file that must not resurrect a deleted season
does not rest on a sentence it can check.

**Two rules govern the re-read, and the second was chosen out of three.**

- **It merges in place and never replaces a season or a day object.** A generation run holds
  the very objects `getSeason` and `getDay` handed over — `runDay` writes roles onto
  `season.players` and the envelope onto `day.overnight`, and the day view reads them back — so
  swapping them would leave the log and the writes pointing at different objects, which is
  section 3 point 1's bug. `absorbFields` assigns changed keys and **deletes** ones the store
  no longer has, because `rollbackField` (6.1) deletes rather than nulling and a `winner` left
  behind would put a finished season back in play. `tests/storage.html` asserts the identity
  with `===`.
- **A tab re-reads only when it is quiet**: no generation run in flight and nothing queued.
  `holdReload()` is the first half — the day view takes one around `runMode`, which is the one
  thing in this app that writes into a season object across many awaits — and the write queue
  is the second: a re-read in front of a queued write would overwrite memory and the pump would
  then write *that* back out, losing the local change it was queued for. The deferral ends by
  itself; the hold's release and `drain`'s own completion both take it, so nothing polls.

  The two candidates not taken: **"merge only what this tab does not have"**, which cannot show
  a day another tab *generated* and so does not do what the point asks; and **"tell the user and
  re-read on their say-so"**, which turns a consistency mechanism into a dialog.

**A season or a day the other tab removed is removed here too**, and that is the one
destructive thing a message may do. The records are already gone from the store, so keeping the
season in memory achieves nothing except that this tab's next index write puts its row back —
the tombstones only cover *this* tab's own deletions — and a ghost that resurrects itself is
worse than a list that agrees with the other tab.

**`onExternalChange(listener)` is the notification, and it is deliberately not `subscribe()`.**
That one fires on every `persist()` — hundreds of times over a generated day — and **nothing
has ever listened to it**; a view that re-rendered on it would re-render on every beat. This is
`onSaveError`'s shape instead: the store telling the UI something it could not have worked out,
rarely. `seasons.js` and `season.js` take it and call the app's `rerender`; `day.js` calls its
**own** `render`, so nothing about the playhead moves.

**And the rest is said on screen rather than discovered** (point 3). `describeTabs` is beside
`describeStorage` in `storage/state.js`, pure, and in 6.5's register: two tabs open is normal
and nothing has failed, so **nothing here may raise `setFault`**. It answers `null` when there
is nothing to say, a no-channel line when the browser cannot tell tabs apart at all, and
otherwise what holds plus the one thing that does not — *two tabs must not generate at the same
time*, because a save writes a whole season back from what that tab remembers, so the last one
decides its day list, and a season deleted in one tab comes back if the other is still
generating it. A `.tab-notice` line under the storage bar with a **Catch up** button
(`catchUp()`, the whole-store re-read for a tab that missed a message), and on the day view
**only while a run is in flight** — that page is a fixed 100dvh and every line there is height
taken out of the stage.

**A lost-write race in the mirror's own queue came out of this, and it had been reachable since
6.3.** `pump` decides to stop by evaluating `queued()` synchronously, but `running` is cleared
a microtask later when its promise settles — so a `mark()` landing in that window found
`running` still truthy, joined a pump that had already decided it had nothing left to do, and
its work sat in the queue for ever. `flushSaves` would have noticed and the app never calls it.
The extra await turn the index merge adds was enough to hit it on the very next existing check.
`drain` re-drains, and `tests/storage.html` has a check for the window.

**IndexedDB cannot be exercised under virtual time, so there is a seventh page.** Neither
IndexedDB nor OPFS nor the Cache API answers a single request when
`--virtual-time-budget` is set — `open()` fires neither `onsuccess` nor `onerror`, in
`--headless=new` and `--headless=old` alike — which is why `STORE_OPEN_TIMEOUT_MS` exists at
all, and why the suite, which is dumped that way, drives `store.js` over `memoryStore()`.
A real `BroadcastChannel` is the same shape of problem one API over: it needs a second page,
which a check cannot have — so the suite drives a **stub** through `useTabChannel`, which is
`useStateStore`'s twin and reaches every branch, and that page drives two real ones.

**And that page's own readout had a silent cliff in it.** Its only channel out is a URL in the
dev server's access log, and the payload was sliced at 2000 characters: section 16's checks
pushed the list past it and `run-live-store.sh` reported "26 checks" counted from a truncated
list, with the tail and any failure in it simply gone. The tally now goes **in front** of the
slice, where a cut cannot reach it, and the script reports those numbers rather than counting
what arrived.

**It is virtual time, not headlessness** (2.45). Iteration 40 recorded the broader claim and
41 had to correct half of it; the narrow one is: with no budget flag, headless Chrome opens
a real IndexedDB and a 30MB day round-trips through it in 68ms. What virtual time was buying
was a moment to `--dump-dom` at, and `tests/live-store.html` already had another channel —
it ends by asking its server for `/LIVE-RESULT/…`. So `sh run-live-store.sh` serves the page
itself on a port of its own, reads the result out of that server's access log, and **no
window ever appears**. `--headful` parks a real one at `--window-position=-32000,-32000`
(honoured, measured off every display) for the two lines that *report* what a real browser
answers about persistence rather than asserting it.

It is **not part of routine verification**: run it after touching `storage/state.js` or the
persistence half of `store.js`, and not otherwise. It puts a 30MB day through a real
IndexedDB and back (79ms to write, 149ms through `store.js`) and runs the import.

**How full the store is, and whether the browser may take it** (6.5, 6.6). Two questions
put to `navigator.storage` through `store.js`, and the register they are answered in is the
whole point: **a refused persistence request is information, not a fault.** Chrome usually
grants silently, Firefox prompts, Safari has its own rules — all three answers are normal,
and a store that is 60% full has failed at nothing. Nothing in this section touches
`setFault`, so 6.3's non-dismissible `.save-fault` card can never be raised by it; the
seasons page says it in one `.storage-room` line under the storage bar, and
`tests/storage.html` asserts `saveStatus().ok` through every shape of refusal.

- **Asked once, at boot, never in a loop.** `requestPersistence()` is memoised and
  `askPersistence()` calls `persisted()` first, so an origin that is already persistent
  never asks again — in Firefox a second *call* is a second prompt. Nothing awaits it and it
  gets **no deadline**: a user thinking about a permission is not a timeout. It sits at the
  bottom of its section for the same temporal-dead-zone reason `boot()` does.
- **The estimate is read, never polled.** `persist()` in `store.js` only marks it stale — a
  generating day does that hundreds of times and reads nothing — and `refreshStorage()` is
  called when the seasons page draws. It reports whether the numbers *moved*, which is what
  lets the view re-render on a new reading without the render after it reading again.
- **`quota` is an approximation that moves with free disk**, so `describeStorage()` rounds
  hard, hedges every figure with "about", and there is deliberately **no bar or gauge** —
  a graphic would claim a precision the browser has not given. `STORAGE_WARN_AT` (0.8) is
  the one place the threshold lives, and past it the line says what to *do* (a folder, or
  remove a season) in gold rather than in `--danger`, which is spoken for.
- **Guarded at every edge.** `navigator.storage` can be absent and both calls can reject;
  `askPersistence`/`readEstimate` return an answer in every case and never throw. `toBytes`
  refuses `Number(null) === 0`, so a browser that reported nothing is never read as having
  reported nought bytes.
- **`useStorageManager(store)` is `useStateStore`'s twin**, and the suite stubs through it —
  not because the real API hangs (it is, oddly, the one thing behind the quota manager that
  *does* answer headlessly) but because a real `estimate()` answers with whichever machine
  is running it. `tests/live-store.html` asks the real one and prints what it said.

**A third place a season can be, and the only one Firefox can reach: a file** (6.7).
`showDirectoryPicker` is Chromium-only, so **the folder above has never been available to
Konrad at all** — he uses Firefox, and since 6.3 IndexedDB is the only copy of his seasons
in existence. `src/storage/transfer.js` is a download and an upload, which need no API
Firefox lacks. Export is on the season page and on each season card; import is beside the
storage bar on the seasons page, and deliberately nowhere near 6.4's day-removal
disclosure.

```
{ format: 'treacheroustoads.season', version: 1, exportedAt,
  season: seasonConfigOf(season),
  days: [{ episode: episodeOf(day), log: logOf(day) }, …] }
```

- **The file is the folder's own shapes, bundled.** `seasonConfigOf`, `episodeOf` and
  `logOf` are reused rather than a second serialisation written, so a file and a folder can
  never disagree about what a season is. Holding them to that found a real loss: `episodeOf`
  had never carried `competitionResult`, so 2.31's verdict was being dropped by **both**
  stores. One line, and it now round-trips.
- **An import never overwrites, and that is the whole safety argument.**
  `importSeasonFile(text)` in `store.js` always makes a **new season with a new id**, even
  when the file was written by this browser five minutes ago; a colliding name is suffixed
  `(2)`. So there is no confirmation to get wrong and no way to lose a day to a mis-click —
  and the seasons page says it in one line, because somebody expecting a merge would find
  two copies and delete the wrong one. **Player ids are kept**: every `actorId`, every
  `audience`, every checkpoint's cast is keyed on them, so reissuing them would import a
  season whose days are about nobody.
- **Strict about the season, lenient about the days** — `usableSeasons`' reading.
  `readSeasonFile` refuses a file by `format` and `version` with a message saying what was
  wrong, and refuses a season with no cast; a day it cannot read is dropped and **counted**,
  a day whose log is unreadable arrives without it and is counted separately. All of it is
  reported on screen: days in, days dropped, the new name. A silent success is how 6.3's
  problem started.
- **The one thing here that cannot be checked headlessly is the download itself.**
  Everything else is pure and goes through `memoryStore()`; `downloadSeason` is an object
  URL on a temporary `<a download>` and was verified by hand in a real browser.
  `JSON.stringify` on the biggest season the app can hold — 30.2MB — takes **58ms**, so it
  does not freeze the page and there is no worker.

**IndexedDB cannot be exercised headlessly here, so there is a seventh page.** Neither
IndexedDB nor OPFS nor the Cache API answers a single request in `--headless=new
--dump-dom` Chrome on this machine — `open()` fires neither `onsuccess` nor `onerror` under
every flag combination tried — which is why `STORE_OPEN_TIMEOUT_MS` exists at all.
`tests/live-store.html` is **not** in `run-tests.sh`; open it in a real browser after
touching `storage/state.js`, `storage/transfer.js` or the persistence half of `store.js`. It
puts a 30MB day through a real IndexedDB and back (90ms to write, 175ms through `store.js`),
runs the import, and since 6.7 times the file round trip (30.2MB out in 58ms, parsed back in
23ms, imported in 22ms). It reports through its `<title>`, on the page, and by asking the dev
server for `/LIVE-RESULT/…` so a headful run can be read out of the access log.

**`performance.now()` is the reason those numbers live there rather than in the suite.** It
runs on Chrome's *virtual* clock under `--virtual-time-budget`, so a `JSON.stringify` of
thirty megabytes reports **0ms** in a headless dump however long it really takes. A timing
printed into a check label there is a lie, not a measurement.

**A day can be taken back, and that is the inverse of a day rather than a delete button**
(6.1). `removeLastDay(seasonId, dayNumber)` in `store.js` is the single gate; nothing else
may remove a day.

A day writes onto the **season**, not onto itself: Molly deals the roles at the choosing,
the Round Table and the night take people out, The Pond Shield changes hands, the players
choose their names, the competition Molly must not repeat joins a list, and a side can win.
`saveOutcome` is where all of that lands. So dropping only the day would leave a season
that contradicts itself — a player removed by a vote that no longer happened, a winner for
a season still in play — which is the same class of bug as 3.1, where the stage and the
prompts disagreed about who was playing.

- **The rollback target already existed.** `snapshotDay` captures precisely those fields,
  and `saveDayProgress` keeps the last one as `day.checkpoint`. A day's final checkpoint is
  the state at the end of that day, which is the state at the **start** of the day after
  it. So to remove day N, restore day N-1's checkpoint: exact, no replay, and it works on
  the seasons already on disk without adding a field to anything.
- **Removing day 1 restores a synthetic "configured" target** — every player's `name`,
  `profession`, `role`, `removed` and `pondShield` gone, no `pastCompetitions`, no
  `winner` — because players choose their own names on day 1. `rollbackField` **deletes**
  an empty value rather than writing `null`, so what is left is byte-for-byte what
  `createSeason` makes rather than a row of nulls a fresh season has never had.
- **`season.winner` is recomputed, not restored.** It is a *cache* of `winner(season)`, a
  rule about the living cast, and a checkpoint is written at a phase boundary while the day
  view only learns the winner on `done` — so the day that *ended* a season still carries
  `winner: null` in its own last snapshot. Trusting that would quietly put a finished
  season back in play. Guarded on roles having been dealt, or an empty cast calls it for
  the Frogs.
- **Two refusals, both with a reason**, returned as `{ok: false, reason}` and never a bare
  boolean: any day that is not `season.days.at(-1)`, and a previous day carrying no
  checkpoint (a day generated before checkpoints existed). Do not guess, do not replay, do
  not half-remove.
- **A season always has a day 1**, so removing the only day reopens a pending one — which
  is what `createSeason` means by "configured", and it keeps `addNextDay` working.
- **A day removal is a third kind of queue entry.** `dayRemovals` sits beside `removals` and
  `dirty` in every mirror, and `removeDay(store, seasonId, n)` in `vault.js` takes both of a
  day's records. The season file is rewritten in the same `persist` because its day list is
  shorter, and the index because it counts days. Nothing has to be un-queued: the day is
  already off `season.days`, so a `writeSeason` filtered on its number writes no day file.
- **The affordance is absent on any day that is not the last one**, not present and
  disabled, and it is `btn-danger` — destructive at rest, which is 2.16's lesson.
- The property test is worth more than the feature: `tests/storage.html` plays three days
  with `fakeModel`, copies the season's game state after two, removes the third, and
  asserts the season is **identical** to the copy and both of day 3's records are gone from
  the folder *and* from the browser's own store.

**The gate in front of it is not a `confirm`** (6.4). Iteration 33 put the control on the
`.day-actions` row beside "Start day N" behind one `confirm`, arguing discoverability — and
bought it with the one thing 2.16 says never to trade. Day 1 of "Game of 10 Players" was
cleared with it: the log was gone, the players lost their chosen names, and no folder was
connected, so nothing could bring it back. `removeLastDay` itself was never at fault and did
not change. The gate did, in three ways, all in `views/season.js`:

- **Off the primary row.** `.day-actions` now holds only "Start day N". The button lives
  inside a `<details class="day-takeback">` below it, closed, so reaching it is a decision
  rather than a mis-aim.
- **Agreeing is typed.** `openRemovalDialog` is a `.modal`, not a `confirm` — a `confirm` is
  one Enter key. The destructive button stays `disabled` until `removalPhrase(day)`
  ("remove day 2") is in the field, **Cancel** is the one styled `btn-primary`, there is no
  `<form>` so Enter is nobody's default, and Escape and the backdrop close. The phrase names
  the day, so the words that removed day 2 will not remove day 1. `removalPhrase` and
  `phraseMatches` are pure and exported; the button re-checks rather than trusting its own
  `disabled`.
- **It says what goes.** `removalWarning()` is unchanged and still the single source of the
  wording — the line and scene count, what the season rolls back to, and for day 1 that the
  cast lose the names they chose. Its first paragraph becomes the dialog's heading rather
  than being written twice.

**Renaming the season is the opposite control, and it is on the same page on purpose**
(section 7 point 2). A ghost button beside the `h1` turns the heading into a field; Enter and
blur commit, Escape and Cancel discard. **No confirmation and no typed phrase** — a rename
writes one string and is undone by typing the old one back, and borrowing the machinery above
would teach the wrong thing about which controls on this page are dangerous. Hiding it behind
a hover was written and removed for the mirror of that reason. Four things to keep:

- **`renameCheck(season, typed)` goes through `validateSeasonConfig`.** It spreads the
  season's own configuration in beside the new name and reads **only** `errors.name`, so the
  refusal is the configuration screen's own sentence and a season already in play is not
  re-validated on the way through. Pure and exported.
- **`settled` guards both ways out.** Removing a focused node is not reliably a `blur` and
  Escape re-renders the page, so without it a cancel can be followed by a commit of the text it
  just discarded.
- **Cancel prevents its own `mousedown`**, or the field blurs under it, commits, and the click
  has nothing left to cancel. The check asserts `defaultPrevented`, not the outcome.
- **An empty name does not close the field** — it says why and hands the caret back. Closing
  would look exactly like the rename having worked.

Two CSS facts cost a screenshot each: the base rule is `input[type="text"] { width: 100% }`, an
attribute selector that outranks a bare class however far down the file it is written (hence
`input.season-title-field`); and `.season-title` is a wrapping flex row at rest, which put the
refusal beside the field and took the width the buttons needed, so `.is-editing` makes it a
block.

`openrouter.js` caches the catalogue separately under `treacheroustoads.models.v1`.

**Default models** (`src/defaults.js`) pre-fill the configuration screen once the catalogue
loads. They are resolved by id against the live list — a retired model leaves its slot empty
and is named in the status line, never silently substituted — and only empty slots are
touched, so a user's pick is never overwritten. Avoid `:batch` ids there; they run through
the batch API and are useless for an interactive run.

**The cast list is five long and `defaultCastModel(index)` cycles it** (6.2b), so seat 6 takes
the first model again and a cast of forty opens with forty filled seats. That is only legal
because two seats sharing a model is a legitimate matchup — `validateSeasonConfig` has never
had a duplicate rule. Cycling multiplies the retired-model case rather than changing it: one
retired default empties seats 3, 8 and 13, names itself **once** in `missing`, and substitutes
nothing.

**Growing the cast fills the new seats as they appear**, and the shrink rule had to learn the
difference. `seasonForm.js` reaches `applyDefaults` only through `fillDefaults()`, which
records the seats it filled in a `WeakSet` (`autoFilled`); a seat leaves the set the moment
its picker is touched. Shrinking drops seats that are empty **or** auto-filled and still stops
at the last one the user assigned. Without that, 6.2b would have made typing 12 a one-way
door: every new seat would arrive with a model in it and iteration 39's "never destroy a
pick" would refuse to give it back.

**`estimateNote()` returns the sentence in parts, never pre-baked** (6.2a): `{lead, count,
unit, assumed}`. The count is what the total-players field exists to answer and it took
seconds to find inside its own prose, so the view draws it as its own `<strong
class="cast-estimate-count">` in `--accent` at `1.5em`. Parts rather than a string the view
picks a number out of — a regex over your own sentence breaks on the next pluralisation. The
spaces around it are text nodes in the view, and the line is **inline flow, not flex**: a flex
item's trailing whitespace hangs off its own line box, which reads as "That is about3
episodes." The `assumed` half stays attached and the same size it was — iteration 39 put it
there because the estimate disagrees with 6.2's own arithmetic in two places, and making the
number louder must not make its footnote quieter.

### Two presets, and the one control allowed to overwrite a pick (section 11)

`PRESETS` in `src/defaults.js` is two whole configurations — "Cheap default test" and "Target
config (production)", the point's own names — each a Molly and ten seats, and they sit beside
`DEFAULT_CAST_MODELS` because that is where a model line-up lives. Two controls on the
season **creation** form apply one; `applyPreset(draft, preset, models)` is the pure half and
the view does nothing but call it and draw what came back.

**Applying a preset is the one thing in this app that may overwrite a model the user chose,
and that is not a loosening of 6.2's rule but the other side of it.** `applyDefaults` never
touches a filled slot and `setPlayerCount` will not shrink past an assigned seat, because
those rules stop the **form** destroying a pick behind the user's back — not the user
replacing their own draft. So a preset writes `draft.players` directly, and
`setPlayerCount` is untouched: its refusal is a rule about the *count field*, other callers
depend on it, and relaxing it to let a preset through would change what that field means
everywhere. Four things go with it:

- **The seats a preset leaves behind are the user's**, so `usePreset` clears every one of
  them from `autoFilled`. Left in that set they would be the form's own filling, and the next
  nudge of the count would silently drop the preset's own cast — iteration 39's bug coming
  back through the side door. `tests/ui.html` nudges the count after applying and asserts the
  refusal.
- **A `confirm`, and only when there is a pick to lose.** `presetConfirm(preset, handPicked)`
  returns **null** on a fresh form, where every slot holds a model this form put there and a
  dialog would be about nothing; it asks when the user has assigned seats or Molly herself.
  Not 6.4's typed phrase — that machinery is for destroying generated days and borrowing it
  would teach the wrong thing about which controls here are dangerous (7.2's argument, from
  the other side) — and not 7.2's no-gate either, because re-picking twelve seats by hand is
  not "type the old name back".
- **`fillDefaults` now marks the crew as well as the cast.** 54 only needed the seats;
  `presetConfirm` asks whether **Molly** is the user's too, and a default Molly outside the
  set would read as a pick. `pickerFor` has always cleared her from it, so this is the half
  that was missing.
- **The Video Editor is left exactly as it is.** The point says nothing about it, so a preset
  says nothing about it — `applyDefaults` already treats that slot as the user's to switch on.

**A preset never substitutes, and an unplaceable seat is emptied rather than left holding what
was there.** Same rule as a retired default, and `presetNote()` names every id the catalogue
could not serve — **once**, however many slots wanted it. Both presets resolve whole today, so
that path has no live case in the data and is checked against a catalogue with a model taken
out of it: the cheap preset's Molly, which is also its seat 2, so the check is about reporting
per *model* rather than per seat.

**Two production seats deliberately do not match the name `PROJECT.md` writes down**, and
both are Konrad's own substitutions rather than transcription slips — the comments beside them
in `defaults.js` say so, because an id alone cannot.

- **Seat 5, "Gemini 3.7" → `google/gemini-3.1-pro-preview`.** There is no plain Gemini 3.7:
  every 3.x Gemini the catalogue serves is a Flash or a Lite. The **tier** is what the seat is
  for, so a production line-up gives up the version number to get a Pro.
- **Seat 8, "Ox Alpha" → `qwen/qwen3.7-plus`.** No match of any kind for the name. He asked
  for a Qwen3.7 Pro and there is no Pro tier either (Flash, Plus, Max), and chose **Plus** on
  price: $0.32/$1.28 per million in/out against Max's $1.475/$4.425, and still a clear step up
  from the cheap preset's Qwen3.7 Flash at $0.03/$0.13.

`presetNote()` and `presetConfirm()` are pure and exported from `seasonForm.js`, beside
`estimateNote()` and for its reason: the wording is then checked rather than looked at. The
note is a **sentence** rather than 6.2a's parts, because there is no one number in it a reader
is hunting for and the half that matters is the prose naming what could not be placed. It is
plain text, and gold only when something is missing — "applied" is not a warning, and
`.cast-size-note`'s gold is spoken for by this screen's refusals.

**The OpenRouter catalogue** comes from the public `GET https://openrouter.ai/api/v1/models` (no API key needed — ~430 models). The hardcoded list in `openrouter.js` is an offline fallback only; it goes stale, so never treat it as the catalogue.

### Simulation

`src/sim/` runs a day. `runDay()` in `engine.js` is an **async generator**: the UI pulls
from it, which is what makes "step / phase / run to end" one code path and lets playback
start on the first cut scenes while generation continues.

- **Every log entry stores its own `audience`, captured when appended.** A player's
  personal log is the entries they were present for. People move, so presence cannot be
  recomputed later — never try to derive it from current occupancy.

  **The stage reads those audiences as a union, and that is the trap** (3.1).
  `stageCast(scene)` — exported and pure from `day.js`, and the only thing `stageFor` uses —
  is every id any beat of the shot was witnessed by, plus whoever spoke. So anybody who was
  in the room for one line is drawn for the whole shot. Whenever somebody stops being in a
  room, the fix is to take them out of occupancy **before** anything is appended, not to
  append and then tidy up. `tests/game.html` generates two whole days and asserts that at
  every line of day 2 the stage draws only players the simulation still counts as playing —
  the one exception being a player in that very line's own audience, which is the Round
  Table's loser standing at the exit door.

  **The beat this bites on is almost always the phase header**, and it has now cost two
  bugs (3.1, then section 3 bug 4). A header is appended before anything else in the phase
  and its audience is the whole room, so it single-handedly sets the shot's cast: 3.1's
  taken player was back in the breakfast shot however early the removal line came
  afterwards, and the Toads Meeting's header drew the three Toads seated, unhooded and
  **named** one beat before the arrival that exists to introduce them. Two fixes and they
  are not interchangeable — **change the state before the header when somebody is not there
  at all** (3.1: the night's removal moved above `alive`), and **mark the header when
  somebody is there but must not be seen yet** (bug 4: `detail.robes: 'before'`, and the
  stage draws frame zero of the arrival). Reaching for the second where the first is right
  would leave a removed player in every prompt.

  **A marker written at generation time does not reach a day already on disk**, and bug 4
  came back for exactly that reason: Konrad's Season 3 night was generated before the
  `'before'` marker existed, so its header carried none and drew the Toads seated and named
  all over again. The rule that fixes it, and the one qualification 2.36's "look backwards
  only" has ever taken:

  > **Looking forward is safe when, and only when, it is a fallback for something already
  > recorded.** A marker written at generation time answers the live case; a search of the
  > log answers the replay case. Neither can be wrong about the other, because the search
  > only fires when the entry it needs is already there — while a day generates, the header
  > reaches the player before the arrival exists, the search finds nothing, and the marker
  > is what answers.

  Three conditions come with it, and none is an optimisation. **Bound it** — `arrivalAhead`
  in `robes.js` takes the same `phaseId` and the same `roomId`, forwards only, and stops at
  the arrival; an entry with no `phaseId` cannot satisfy a phase bound and so is not
  searched forward from at all. **Fall back, never replace** — the marker is read first and
  the search is only reached when there is none, or the live case has been traded away for
  the replay one. And **only for something the log already means**: the fallback makes the
  stage agree with the arrival line the log holds. It is not a licence to draw a stage that
  contradicts what the log *says* — 3.1's taken player is in the header's own audience, was
  greeted and spoke, so hiding her would put the stage back into exactly the disagreement
  3.1 was reported as.
- **Invisible rooms** (`mollys-mind`, `editing-room`, `call-log`, `the-floor`,
  `the-thoughts`) are ordinary entries with an empty audience, filtered at the edges. Molly's
  planning, the editor's decisions, every LLM call, every round of the floor and every private
  thought — a reflection (2.49) or a feeling at the choosing (2.50) — live there.
- **A phase is a floor loop, not a fixed number of turns** — see below.
- Prompts are Markdown in `prompts/`, filled with `{{placeholder}}`. `fill()` throws on a
  missing key — a silently empty prompt section is worse than a crash.

**A removal is a departure, and every player is told so in the same words** (5.8).
`REMOVAL_NOTE` in `agents.js` is one paragraph on **both** entries of `ROLE_BRIEFS`: the Toads
meet in secret each evening and settle on one Frog, that player leaves the castle in the
morning, the Round Table does the same by vote in the afternoon, everyone goes home safe and
well, and what they lose is the game. It goes on the *brief* rather than into the four prompts
that use it (the turn, the metaprompt, the vote, the reflection), so the two roles cannot
drift apart and a fifth call site gets it free.

**It says what a removal is, never what it is not**, and that is Konrad's call rather than a
style choice. Both this paragraph and Molly's statement at the choosing (5.4) opened with
"Nobody is killed…and nobody is harmed"; both were changed, because **naming the danger in
order to deny it is what puts the idea of it in the room**. Describing the departure carries
the same instruction without ever raising the alternative.

Nothing in this codebase has ever said "kill" — that was checked before the point was built,
and the grep came back empty — so this is about being **explicit**, not about removing violent
language: the shape of the thing is a night, a secret meeting and a name, and a model given
nothing will reach for the language it has read a thousand times. `tests/sim.html` holds the
line from the other side, and saying it positively is what let that check reach its strongest
form: across every prompt of two whole generated days, **no violent word appears at all** —
with no authored phrases struck out first. It used to need an exception list of the three
sentences that said "nobody is killed", and an exception list is a place a fourth use can
hide.

### The night is a fixture, not a discovery (section 17)

5.8 stopped a model reaching for the language of a killing. **Section 17 stopped it reaching for
the *genre*** — players were spending day 2's breakfast and morning chats interrogating each
other like detectives — and it is the same lesson one register up, with one new thing learned
about where a prompt comes from.

**The audit came first and it moved the whole iteration.** Generating a day 1 and a day 2 with
`fakeModel` and dumping the first `player-intent` prompt of day 2's breakfast showed that the
facts were nearly all present and still not enough, and that **the loudest sentence about the
night was not in any prompt file at all**. A day log is day-scoped, so at breakfast a player's
whole personal log is three lines: the phase header, the envelope being opened, and Molly's
greeting. That middle line read `X was taken by the Toads in the night and has left the castle`
— a body found at dawn, a name and an implication and nothing else. **The log is a prompt**: a
personal log is rendered straight into every later prompt of the day, so a `system` line in
`engine.js` was setting the register for the phase the bug was reported in. `WELCOME_RULES` and
`TOAD_RULES` both describe the night and **neither reaches day 2**.

**A habit is not a fixture, and that is what was missing.** "The Toads meet in secret each
evening" is a habit. What a player needs is something already on the timetable beside the
competition and the Round Table: **a named meeting, at an hour, with the name sealed until
breakfast and the departure done before the table is laid.** "The Toads Meeting" was only ever a
phase *title* at 19:00, and a Frog is never in that phase, so no player prompt in the history of
this codebase had ever contained the phrase. Four texts say the same thing now — the envelope's
own line, `hostTaskFor`'s parallel fact, `REMOVAL_NOTE`, and one line each in `WELCOME_RULES` and
`TOAD_RULES` — and `tests/index.html` holds the hour they promise against `phasesForDay`, so the
prose cannot come to promise a time the schedule does not keep.

**Both new sentences are positive, and finding them was the work.** "Do not act like detectives",
"this is not a murder mystery" and "there is no crime here" all name the frame in order to rule it
out, which is how it gets installed — 5.8's rule exactly. So:

- the positive form of *"there is nothing to investigate"* is a statement of what **is** known:
  **"The only thing the castle ever learns about a night is the name Molly reads out in the
  morning."** That is the complete information set; the absence of evidence follows from it and is
  never asserted.
- the positive form of *"stop interrogating each other"* is a statement of what the day **is
  for**: **"So what the afternoon's vote is decided on is the living: how people talk today, what
  they choose to do, and what they are like to be in a room with."** This is the sentence the
  point does not ask for in words and is the whole of it in practice — a player told only to stop
  has nothing to do instead. It has to be neutral between the roles to live on a shared brief: a
  Frog reads it as where to look, a Toad as what to be.

**The codebase was already doing the forbidden thing in one place.** `hostTaskFor`'s night branch
ended "do not guess who did it" — whodunnit, in the host's own task. The room takes its register
from her, and a line telling her not to solve it is a line telling her there is something to
solve; it is now "you opened an envelope and read a name, and that is the whole of what you have
to tell them".

**And the genre check is nearly as strong as 5.8's, with one judgement in it.**
`detective`, `whodunnit`, `crime`, `interrogat`, `alibi`, `culprit`, `murder mystery` and
`suspect` appear in no prompt of two whole generated days, with nothing struck out — but
**`mystery` alone is deliberately not on the list**: it is an ordinary English word for a teasing
riddle and Molly's competition tease (2.24, 5.6) legitimately ends "the mystery is the point".
That judgement is written into the check rather than left to be rediscovered. The two halves are
**a pair** — the prompts say positively what the night was and what the day is for, *and* nothing
names the genre — because a prompt forbidding "acting like detectives" satisfies the first alone.

**A regex over a hand-wrapped constant silently tests nothing.** `REMOVAL_NOTE` is source with a
two-space indent, so `/seal that name in an envelope/` spans a newline and matches nothing. Both
new blocks normalise whitespace through a `flat` helper first. It cost two failing checks rather
than a green run, which is the right way round.

**It costs no calls and a great many tokens** — measured, and unchanged brackets are asserted
rather than assumed; see "Cost".

**"How do you feel?" asks for one very short sentence, and asking is the whole mechanism**
(5.2, revised). Both calls — 2.49's reflection at the end of a phase and 2.50's feeling as
Molly passes — say so in bold in the prompt, give a number to aim under, say that nothing
trims the answer, and say it again in the schema description. Nothing enforces it in code.

**There was a clamp and it was removed, because of how `clampToSentence` ends.** Its last
rung is `text.split(' ').slice(0, maxWords)` with an ellipsis appended, reached whenever the
answer's *first sentence* is itself over budget — so a player who replied in one long flowing
sentence, which is most of them, got chopped mid-phrase on the card. The intended behaviour
(fall back to a whole first sentence) only ever fired for an answer that opened with a short
one. A long thought reads as a player with a lot on their mind and the card scrolls; a clamped
one reads as the game being broken.

So the rule here is narrow: **do not add a word budget to a private thought.** If the answers
come back too long, lengthen the argument in the prompt rather than cutting the result. The
two clamps that remain are Molly's — `shortTease` (2.24) and `MAX_TITLE_WORDS` (5.1) — and
they survive on a distinction worth keeping: those lines are *spoken aloud* to the room, where
a host who will not stop talking is a real problem, and they are hers rather than a player's.
`clampToSentence` itself is unchanged and still has the same last rung, so anything new
pointed at it inherits the same failure. The `emotion` beside a feeling was never touched by
any of this.

### The notebook is a budget, and it survives the night (section 15)

`NOTES_LIMIT` is **5000** characters, and the number is a *budget rather than a page size*:
since the notebook now crosses a day boundary it has to hold what a player still needs from
roughly their **last five days**, at about a thousand characters a day. `prompts/player-action.md`
says all three of those things in words — how much room there is, that it has to last, and
that whatever is left out is gone — and it says the number as `{{notesLimit}}` from the
constant, so the prose and the clamp cannot come to disagree. `tests/index.html` asserts the
placeholder is there and that no literal `5000` is written into the file beside it.

**Only `player-action` may write one.** `applyAction` is the single call site
(`if (action?.notes) setNotes(...)`), so a reflection, a vote, an intent or an interview
answer reads the notebook and cannot touch it. Eight prompts read it; one writes it, and that
is where the argument lives.

**A fresh day opens with the notebooks the day before it ended on** (point 2).
`carriedNotes(season, dayNumber)` in `checkpoint.js` is the lookup — the previous day's own
`log.notes`, off `season.days`, which `readAll` has already loaded — and `createSession` hands
it to `createLog({notes})`. Five things hold it up:

- **The notes stay day-scoped, and rejecting the season was the whole decision.** Putting them
  on the season beside the roles and the Shield, carried by `saveOutcome`, is the obvious
  alternative and it is 5.12's `roleAt` trap exactly: season state is *current* state, so
  rewatching day 2 would show today's notebook beside day 2's lines — and the Players popup
  really does display notes, so it is not hypothetical. Per day, every day holds the notes as
  they were **that** day and a rewatch is honest. `removeLastDay` (6.1) therefore needs no new
  rollback, because day N-1's log still holds day N-1's notes, and `saveOutcome`'s contract
  does not change.
- **Read off the previous log, never copied onto the day record.** `addNextDay` carrying
  `overnight` is the precedent for the other design — a `day.carriedNotes` field — and it was
  rejected for two reasons: a second place the same string lives, in the one iteration where
  that string got five times bigger; and a frozen copy that disagrees with day N-1's log the
  moment day N-1 is regenerated. There is nothing new for `episodeOf`, `logOf`,
  `transfer.js`, `snapshotDay` or either store to learn.
- **Only a fresh day.** A resume or a rewind is the *same* day and goes through
  `logFromStored`, which already holds the notes it had reached by lunchtime; seeding on top of
  that would throw the morning away. `tests/storage.html` asserts both directions through
  `createSession` itself.
- **A day regenerated from scratch opens with the same notebooks it opened with the first
  time**, because the lookup is the previous day's log rather than whatever the run being
  replaced had got to.
- **Nothing is filtered.** A removed player's notebook comes across and is never read again —
  a removed player is never prompted — and `player.removed` is exactly the current state this
  lookup exists not to read. It is copied in rather than shared, so two days can never write
  into one notebook object; `tests/index.html` and `tests/game.html` both assert that.

**Overflow is silent, and that is a decision rather than an oversight.** `setNotes` has always
sliced to the limit and still does, so a model that writes 6000 characters loses the end
without being told. It is said four times before that can happen — the prompt gives the number,
says the notebook is replaced whole, and says the end is cut off; the schema description says
it again — and 5.2's rule is the other half: *do not clamp a private thought, lengthen the
argument in the prompt*. This clamp predates that rule and is different in kind (it is
**stored** state with a hard budget, not an answer being trimmed on its way to a card), which
is why it stays. What is not done is making the loss visible; see "Still to build".

**Nothing about this is a call, so nothing shows it** (see "Cost"). It is **tokens**, and the
arithmetic is worth writing down because `estimateCalls` counts calls and will never move:
notes ride **eight** prompts, one of which (`player-intent`) goes to every living player every
round and is ~70% of a day's calls. At ~4 characters to a token a full notebook is ~1250
tokens against the old ~250, so a maximal notebook adds **~1000 tokens to each call that reads
one** — and that is nearly every call there is. Measured at 10 players, budget 10, no editor,
day 1: **580 of 621 calls carry a notebook** (intent 406, turn 110, interview answer 28,
reflection 20, passing 10, toad reaction 3, toads decision 3), and with every notebook at the
limit the day's prompts weigh **7.74 MB of characters against 5.42 MB at the old limit** —
about **+580k tokens of input on one day**, which is also 580 calls × 1000 from the other
direction. Nothing in the app will ever say this; the generate dialog quotes calls.

**The storage cost is real and was measured before anything was decided about it.** Same
run, the whole day as it is written to disk: **5.76 MB** with the stand-in's own near-empty
notes, **7.55 MB** with every notebook carried and held at the old 1000, **14.79 MB** at 5000.
Of that last figure **5.70 MB is `day.checkpoints`** — one snapshot per action, 110 of them,
each carrying every notebook — against 212 KB on the unpadded run. Carrying the notes is what
makes the *first* snapshot of a day as heavy as the last: `oneActionCp` went 1.3 KB → 51.4 KB.
**Thinning was considered and not done**; see "Still to build" for the number and the reason.

### Who acts next (2.5)

`src/sim/intent.js` is the conversational algorithm, and it is pure — no log, no model, no
engine, so the whole thing is testable from a list of numbers. Every round of a phase:

1. **Everyone present is metaprompted** — "do you act, and how badly?" — answered as
   `{act, urgency 0-100, intent: speak|act|none, because}`. Nobody hears an intent, so the
   whole round goes out in one `Promise.all`. This is ~70% of a day's calls.
2. **`chooseFloor()` decides who acts.** Non-speakers all act — three frogs can haul on the
   same rope. Speakers contend: **one voice per room**, the highest urgency. An *exact*
   tie means they all speak, in a random order, interrupting each other.
3. **The chosen act one at a time, highest urgency first**, so each hears the one before
   and the episode gets each line the moment it exists (2.3).

Four things this rests on:

- **`actionsPerPhase` is a total, not a per-player rate** (default 10, was 2 beats each).
  It is spent across every room in the phase, so two boats share one budget. A small value
  starves a multi-room phase — the tests use 8, not 1. `tests/ui.html` generates at **4**,
  set through the dialog's own field (2.45): it is what a generated day costs *the view*
  that made that page slow, and a smaller day still runs every check.
- **…and it is not the same number in every phase since section 8 point 1.** The competition
  gets **five times** it (three until section 13 point 1), and the scale is `actionScale: 5`
  on that phase in `schedule.js`
  with `phaseActions(phase, actionsPerPhase)` the one place it is applied. It is data on the
  phase for the same reason `floor: false` is (7.1): the budget reaches the loop through
  **two** independent call sites — `runDay` in `engine.js` and `estimateCalls` in
  `session.js` — and a `* 3` written at one of them is a silent disagreement about money.
  Scaled in the engine alone the generate dialog quotes a third of what the competition
  costs; scaled in the estimate alone the bracket stops bracketing anything. Nothing is
  rounded and nothing is capped: the field allows 40 and 40 × 5 = 200 is what somebody
  typing 40 asked for — and since section 13 point 2 the phase can stop before it spends a
  budget that size, which is the other half of why 200 is allowed to stand.
  `competition-result` is deliberately **not** scaled — the point names
  "Competition", and the result is its own phase with its own loop (2.31).
- **Two rounds where nobody wants the floor end the phase — three at the Round Table.** That
  is the anti-babbling mechanism, not an edge case: a quiet phase is meant to be quiet and to
  cost one round — since section 9, two, and since section 12 point 4 a *vote* that opens
  silent gets Molly and one more poll. Since 5.9 it ends the **leg** — see below; for eight
  phases out of nine those are the same sentence. See "One more chance to break the silence".
- **`canTalk: false` is enforced twice.** `actionSchema({canTalk})` drops `talk` from the
  enum, and `applyAction` refuses it anyway — a JSON schema is a request, not a guarantee,
  and a provider ignoring the enum would put two voices in one room.
- **A ceremony is not a round**, so the engine bumps `log.step` before dispatching one.
  Everybody speaks at the Round Table because Molly said so, and the floor is not
  answerable for those lines.

### One more chance to break the silence (section 9)

"Silence is kind of popular, even if there are 10 players." A round nobody wanted no longer
ends a leg on the spot: the **first** one buys the room one more round, and the second one
ends it. The anti-babbling rule is delayed by exactly one round, never removed.

`roundOutcome({took, askedAgain})` in `intent.js` is the whole rule and returns `ROUND_ACT`,
`ROUND_ASK_AGAIN` or `ROUND_OVER`. It is pure, like everything else in that file, and it has
to be: the path is unreachable in a dry run, so this is where the rule is really checked.

- **The announcement is the mechanism, not decoration.** A second poll of the same players
  with the same personal logs is the same question, and a model that answered "nothing to
  say" answers it again. What makes the second answer *able* to differ is that the silence is
  now a fact in their logs. So `SILENCE_NOTE` is a visible `system` line, appended before the
  re-poll, naming nobody and giving no count — the same rule as `closeFloor`'s own line and
  the arrival's footsteps. It is an invitation, not a stage direction: nothing in the castle
  knows there is a poll.
- **One line per room of the leg that still has somebody in it**, not one into `rooms[0]` the
  way `closeFloor` writes its closing line. The two lines have different jobs, and a frog who
  wandered to the quiet corner and was never told would be asked exactly the same question
  twice. In practice this is one line — the second room of a two-room leg starts empty — and
  an all-silent six-player day 1 writes exactly ten, one per leg.
- **`askedAgain` does not reset when somebody speaks**, and that is the reading of "one last
  time for them to respond to the silence": under a resetting counter it would be one last
  time *this* time and again later. It is also what keeps the cost a number rather than a
  multiplier — see "Cost". Reversing it is one line here and a doubled ceiling in `floorCost`.
- **It is read back off the log**, not started at `false`: the announcement this leg wrote, in
  this leg's own rooms. No room belongs to two legs (the boats are one room each; every other
  phase is one leg), so that is an exact test — and it is what makes a mid-leg resume remember
  that it has already had its chance. Same rule as `urgencyTotals`.
- **The re-poll is a new round number, and nothing had to be written for that.** `continue`
  re-enters the `while`, which bumps `log.step` at the top like any other round — so the tie
  seed differs, the chart's key differs and its subtitle is true.
- **It consumes no action**, because no action was taken; the budget is untouched.
- **`closeFloor`'s `quiet` still reads `rounds.at(-1)`.** That is now the *second* empty
  round, which still means the leg ended in silence.
- **The label is a marker, never re-derived.** `detail.askAgain: true` on the `the-floor`
  entry of the round that was answered by asking again, written from the same `outcome` the
  loop branches on and before the round is appended. Both empty rounds of a pair have every
  row quiet and nobody marked, so they are indistinguishable from their own data and the
  label is true of only the first. `chart.js` draws `SILENCE_KICKER` above the panel on it —
  and the chart being continuous is what puts that panel on screen for exactly one beat, the
  announcement, so it needs no freshness key of its own.

**And below that rung, at the Round Table only, there is Molly** (section 12 point 4). A leg
that has been silent from its very first round gets her, once, before it ends: a silent Round
Table is **poll, notice, poll, Molly, poll — and then over**, whatever comes back.
`roundOutcome` gains `ROUND_PLEAD` and the ordering is the whole of it — `askedAgain` first,
because the room is told before the host is troubled, and `mayPlead` last, because she is the
final thing tried.

- **The bound is `pleaded`, and nothing else.** `detail.plea` on her line, read back off the
  log in this leg's own rooms exactly as `askedAgain` is, never kept in a local — so a leg
  resumed from a mid-leg checkpoint remembers she has already asked, and there is exactly one
  place in the file that can turn it on. It is deliberately **not** `silentThroughout` doing
  that job: after the plea the room may still be silent, and it is being asked whether it is
  *sure* rather than asked again for ever.
- **`mayPleadIn(phase)` in `engine.js` is the one place `round-table` is named**, because the
  loop that spends the extra round and `estimateCalls`, which charges for it, both read it —
  section 8 point 1's `actionScale` lesson, where a number written at one of two call sites is
  a silent disagreement about money. `floorCost` therefore takes `quiet` (1 everywhere, 2 at
  the table) rather than knowing it. Day 1's table is `toad-selection` and is deliberately not
  it: it takes no vote, so there is nothing for a plea to be the last chance before.
- **"Starts with a silence" is read off the log**, as "every round of this leg so far came
  back empty" — which is stronger than counting actions, the obvious version: a round that
  gave the floor to somebody who then walked out of the room takes no action but is not a
  silence, and `detail.floor`'s `won` rows say which.
- **`mollyMayBreakSilence` is a pure predicate composed with `roundOutcome`**, not a flag
  inside it — `interviewOver` / `mollyMayComment`'s shape (section 10 point 1). It takes
  `pleaPhase` as a fact rather than a phase id, which keeps `intent.js` free of the schedule:
  no log, no model, no engine is that file's whole character.
- **`SILENCE_PLEA` is authored**, one line, and lives in `engine.js` **beside
  `SILENCE_NOTE`** rather than in `ceremonies.js` where Molly's other authored text is: the
  two are a pair written by the same branch of the same loop for the same reason, and
  `ceremonies.js` holds the text of *ceremonies*. It says what happens next rather than what
  does not (5.8) — the papers, the vote, the day moving on. `tests/sim.html` drives a silent
  day 2 and asserts **no prompt of it carries a violent word with the plea in every one of
  them**; the page's own sentinel run plays a day that never falls silent, so it could not
  have said that.
- **It goes into `legRooms[0]`**, which is where the engine placed her and where `closeFloor`
  writes its own line. That is the difference from `SILENCE_NOTE`, which goes into *every*
  room of the leg that has somebody in it: a host can only say something in one room.

### The silence label blinks, on the wall clock (section 12 point 3)

The gold label's **background** pulses from nothing to `rgba(226,184,87,.2)` and back over
`KICKER_BLINK_MS` (2400). Four things, and the first is the trap this stage has now hit seven
times:

- **A negative `animation-delay` from the wall clock, so a rebuilt node resumes rather than
  restarts.** The panel is a fresh node on every render and the wait ticker renders once a
  second while a day generates, so an animation started by the node's own arrival would
  restart every second and sit frozen near the top of a 2.4s cycle for the whole thirteen
  seconds the label is up. 4.6a's rule — no keyframe, compute the value per frame — needs a
  **ticker**, and this label has none and must not grow one: it is not tied to the playhead,
  and a ticker for it would be the ceremony machinery 5.1 deliberately is not. So the
  freshness question is answered from the animation's own progress the way 2.50 and 4.6a
  answer it, except that the clock is the wall clock: `blinkDelay(now)` is `-(now % 2400)`,
  which is CSS for "this started that long ago", so every node built at the same moment is at
  the same phase. Nothing to keep in sync and no view state. **The price**: the blink ignores
  the karaoke speed slider, which every *paced* duration in the player obeys. That is the
  right way round for an indicator — a blink is chrome saying "look here", not part of how
  fast the episode is watched.
- **It is the one animation on this panel that deliberately outlives `is-settled`**, and that
  reverses a check iteration 56 wrote. Settled means "this is not arriving", which is true of
  an entrance and false of an indicator. The exception is written into the settled rule as
  `*:not(.stage-chart-kicker)` rather than as a louder rule further down the file: **a rule
  that wins only by being written later is the accident that let 5.13's boat card keep an
  entrance it was told to drop.** Every check here reads `getComputedStyle`, never the class.
- **The text stays legible at both ends**, measured against the panel's own ground composited
  over the lightest corner of the frame's gradient: 10.2:1 at the trough and 6.8:1 at the
  peak. The keyframe touches **only** the background — not the colour and not the opacity of
  the line, because a text that fades is a text you cannot read for half of every cycle and
  5.11's three-way ladder of text strengths is not something a blink may borrow a rung from.
- **The padding is funded, not spent.** 5.7's height budget for this panel still stands, so
  the 4px of vertical padding came out of the label's own `margin-bottom` (6 → 2) and the
  panel is exactly as tall as it was; `margin: 0 -5px` beside `padding: 0 5px` keeps the
  **content box** the width it was, or the sentence would break over three lines and the clamp
  would cut it. The duration is written twice — the constant and the keyframe — and a check
  asserts the two agree.

### A phase is legs, and the arrival is the one with more than one (5.9)

`legsOf(phase, rooms)` in `engine.js` splits a phase into the pieces its floor loop runs one
after another. Almost every phase is **one** leg holding every room it has — the hall and the
quiet corner are the same conversation, and somebody may walk between them mid-round — so
everything above reads exactly as it always did. The **arrival** is five legs of one room
each, played through in order: boat one introduces itself, talks, closes, and only then does
boat two begin.

The bug it fixes is `chooseFloor`'s one-voice-per-room rule meeting a phase-wide loop: every
round handed a line to *each* boat, and `uncutCut` groups shots by room, so the episode cut
back and forth every round — introduce, introduce, back to the first for small talk. Five
things hold the new shape up:

- **It is a loop over rooms, never a special case for two.** Five boats of five is a legal
  cast; `tests/game.html` plays a river of twenty-five and asserts all five boats, in order,
  none revisited.
- **The budget divides, and it divides by passenger.** `legBudgets(total, sizes)` is
  proportional with largest-remainder, not an even split — six players are a boat of five and
  a boat of one, and half the phase's actions handed to the lone passenger is five beats of
  somebody talking to themselves on a river. The shares always add back up to the total
  exactly, and a boat can come out with **nought** at a small budget: a floor of one would
  push the total over the moment there were more boats than actions. Its passengers still
  introduce themselves and it still gets a closing line.
- **The introductions moved into the leg, and are guarded on the log.** A player who has
  already said their name in this phase (`detail.profession`) is not asked again, which is
  what makes a rewind that lands mid-river replay the talk without a second round of
  introductions. `player.name` is the obvious test and is the wrong one — regenerating a day
  from scratch leaves last time's names on the cast and every frog would skip.
- **An introduction gets a step of its own** (`log.step += 1`), the same rule and the same
  reason as a ceremony. It used to be true by accident, because every introduction in the day
  happened before the first round was ever asked; playing the boats one at a time puts boat
  two's introductions *after* boat one's last round, and without the bump they share its step
  and read as five frogs talking over each other in one round. `tests/game.html` has asserted
  that since 2.5 and is what caught it.
- **`closeFloor` runs per leg, and that is as much the fix as the loop is.** Its line is
  written into `rooms[0]`, so one line per *phase* would have ended the arrival by cutting
  back to boat one after boat two had finished talking — the very jump the point is about.
  It also makes 2.49's loudest and quietest the loudest and quietest **of that boat**, which
  closes a standing limitation: `floorRounds(log, phaseId, roomIds)` and
  `urgencyTotals(rounds, roomIds)` narrow by round *and* by row, because an arrival generated
  before 5.9 has one round holding every boat's passengers.

**A checkpoint names its leg** (`legIndex`, beside `actionsDone`), and `actionsDone` now
counts actions of that **leg**. For every phase but the arrival there is one leg, so it is
the number it has always been and a day on disk resumes unchanged. `restoreDay` falls back to
leg 0 when the field is absent — see "Resuming a stopped run". `tests/storage.html` rewinds
into boat one and into boat two, because they fail differently.

The floor's own record (`the-floor`) carries what everyone claimed and who got it. It is
the only thing that explains why a phase went the way it did, and no player may ever read
it. `fakeModel` cycles through `INTENT_URGENCIES` chosen so a round reliably contains a
clear winner, an exact tie, and somebody with nothing to say.

**The round is now visible to the viewer** (2.33) — but only to the viewer. It is recorded
twice in the same entry: the sentence, and `detail.floor` as structured rows, which
`src/world/chart.js` draws on the stage. Nothing about that chart is stored anywhere a player
can reach; see "Who acts next, and the vote, are drawn as charts" above. Anything added to
`detail` here inherits `the-floor`'s empty audience, so it stays secret — but only as long as
nothing starts feeding `entry.detail` into a prompt.

**Cost.** Metaprompting everybody every round is expensive: 6 players at 10 actions/phase
measured **611 calls for day 1** (507 before section 13; 506 before section 10 point 1; 426 before the competition was tripled; 399 before the Interviews; 400 before 5.9; 391 before 5.1's title card; 390 before 2.40's ending
screen; 384 before 2.50's round
of feelings at the choosing; 355
before 2.38's first-night reactions and 2.49's two reflections a phase; 313 before the result
phase was added in 2.31; ~96 under the old step loop), and `estimateCalls` brackets it at
**368..1045** (316..856 before section 13; 278..666 before section 8 point 1 and section 9; 257..633 before the
Interviews; 256..650 before 5.9; 247..641 before 5.1).

**Section 13 is the largest increase in the file, and the competition is now over a third of
day 1.** Three points, and they were built and measured 3, 2, 1 — point 3 (her line about the
clock) moved nothing at all, being words; point 2 added the judging call; point 1 took the
scale to five. Day 1 at 10 actions a phase, no editor:

| | before | after 13.2 | after 13.1 |
|---|---|---|---|
| 6 players — day 1 | 496 | 510 | **600** |
| 6 players — bracket | 305..845 | 309..874 | **357..1034** |
| 6 players — the competition's own share | 124 | 138 | **228** of 600 |
| 10 players — day 1 | 621 | 632 | **740** |
| 10 players — bracket | 316..1287 | 318..1316 | **360..1556** |
| 10 players — the competition's own share | 154 | 165 | **273** of 740 |

With an editor, +11 on every total and +11 on both ends of every bracket.

- **Point 2 costs `rounds - 1` and nothing else**: 14 judgements over 15 rounds at six
  players and 3× (11 over 12 at ten), 24 over 25 and 19 over 20 at 5×. Every other phase of
  day 1 moved by **nothing**, and unlike 8.1's version of that sentence it is structural
  rather than lucky — `fakeModel` counts per schema, so a `competition_check` does not touch
  the `player_intent` cycle that decides how many rounds every other phase takes.
- **Point 1 alone would have been 576 and 721.** That is derived rather than measured, and it
  is exact for the reason above: the judging call shifts nothing, so 5× without point 2 is
  the 5× figure less its judgements. So the early exit costs about 4% of the phase to buy the
  right to end it, and every round it saves is `present + 1` calls.
- **The floor moved by less than the ceiling, and deliberately.** `min` assumes every round
  fills the budget, which is the path on which she is asked fewest times; and **neither end
  moves for the early exit itself**, because `min` is a lower bound on the walk rather than a
  prediction. A bracket whose bottom assumed an exit that may not happen would under-quote,
  which is the one direction an estimate must never be wrong in. A competition that really
  does finish early comes in under the floor, exactly as a phase that falls silent already
  does.
- **It is a third of the day to watch as well as to pay for.** The competition's visible
  beats went 46 → 73 at six players and 41 → 64 at ten, against 250 and 273 for the whole of
  day 1. Its floor rounds went 15 → 25 and 12 → 20.

**Those two points landed in the same session and were measured on different trees, so the
bracket above is neither one's number** — it was re-measured on the merged tree and is the
only figure here that describes what the code actually does. Day 1 at 10 actions a phase:
**506 / 316..856** at six players with an editor, 495 / 305..845 without, **631 / 327..1298**
at ten with one, 620 / 316..1287 without. Any figure quoted in either iteration's own record
is that iteration alone.

**Section 13 then moved all four again**, and the current figures are 611 / 600 at six
players with and without an editor and 751 / 740 at ten, bracketing at 368..1045, 357..1034,
371..1567 and 360..1556. See the table above for how the three points divide that up.
**Section 14 moved nothing at all**, and that is structural rather than lucky: its one new
field rides `INTERVIEW_ANSWER_SCHEMA`, so no call was added and `fakeModel`'s counters — which
are per schema name — are unshifted. `interviewCost` is still 3..5, the Interviews still
bracket at **20..32** at six players and **32..52** at ten, and a real dry-run day still spends
27 and 43 of those. Point 2 is a lookup and costs nothing by construction, which
`tests/estimate.html` holds by asserting the bracket is still derived from `interviewCost`.

**Section 18 moved nothing at all either, and this time it was measured on both trees rather
than argued.** Day 1 at 10 actions a phase came out at **611 / 600 calls at six players and
751 / 740 at ten** with and without an editor, bracketing 368..1045, 357..1034, 371..1567 and
360..1556 — byte-identical to the figures above. Point 2's halfway announcement is authored
(`halfwayNote`), point 1 is seven words on an existing prompt line, point 3 is a panel moving
and point 4 is a lookup reading the log differently. What point 2 *does* add is **one more
visible line in the competition**, which enters every player's log and so every later prompt
of the day — `SILENCE_NOTE`'s price, one more time, and here it is the mechanism rather than
an overhead.

**Section 10 point 1 moved every one of those by exactly one, and the bracket by nothing** —
507 / 496 at six, 632 / 621 at ten, all four brackets unchanged. `interviewCost` is still
3..5 (the reply is paid for out of the three-speech cap), so the estimate could not move;
the measured +1 is `fakeModel`'s cycle landing differently, with three of six visits now
ending on the other stop clause. **A measured count is only ever true for one tree**, and
this is the cheapest possible illustration of it.

**Scaling the competition is the largest single increase anyone has made, and the only thing
on this list that scales with the budget** (section 8 point 1, then 13.1). At 10 actions a
phase, no editor, day 1 went **415 -> 495** at six players and **520 -> 620** at ten when it
was tripled. The competition's own share went **44 -> 124** at six and **54 -> 154** at ten:
five floor rounds became fifteen, four became twelve, and the visible beats in it went
19 -> 46 and 18 -> 41. Section 13 point 1 then took it to five, for the table above.
Day 2 is the same phase and the same increase again.

**Section 9's second poll is the first cost in the file a dry run cannot show**, and the
reason is written down two sections below: `INTENT_URGENCIES` has one zero in eight, so a
scripted round never comes back empty and the new path is never entered. It changed no
measured count at all. What it moved is the **ceiling**, by exactly one round of metaprompts
per leg: +50 at six players and +83 at ten. The floor did not move, because `min` assumes
every round fills the budget, which is the path on which a leg never falls silent.

**That ceiling move is also the real cost.** Driven quiet with `setFakeSilence(() => true)`,
a six-player day 1 runs ten legs and spends 5 + 1 + 6x7 + 2 = **50** extra calls, which is
the same 50. And one more nameless visible line per silent leg enters every player's log and
so every later prompt, up to ten a day at six players, on top of the ten `closeFloor` already
pays.

**Every other phase of day 1 moved by nothing, and that is measured rather than guaranteed.**
`fakeModel`'s `player_intent` counter is one cycle for the whole day, so sixty extra intent
calls *do* shift it; the later phases came out identical at six players and at ten, which is
luck rather than structure.

**Section 12 point 4 is the same kind of cost, on one phase of one day, and day 1 does not
move at all**: 507 / 496 calls at six players with and without an editor and 632 / 621 at ten,
with all four brackets byte-identical (316..856, 305..845, 327..1298, 316..1287). That is
structural rather than lucky — day 1's table is `toad-selection` and has no `round-table`
phase for `mayPleadIn` to answer about. A **silent day 2** spends one more round of
metaprompts at the table and nothing else: the table runs 3 rounds instead of 2, which is
**18 intent calls instead of 12** at six players and **30 instead of 20** at ten, and the
ceiling moved by exactly the same 6 and 10 (249..732 → 249..738 and 251..1124 → 251..1134 on a
roles-pinned silent fixture). The floor did not move, and the plea itself is free.
**Day 2's *totals* are not comparable run to run** (see below), which is why the quotable
figures here are that fixture and the table's own intent count.

**Day 2's counts are not reproducible and never were.** `ceremonies.js` falls back to
`Math.random()` when a model's answer names nobody legal, so who the Round Table removes
varies run to run and every later count with it — a ten-player day 2 measured 418 and 412 on
two consecutive runs of the same tree. Day 1 is deterministic. Treat any day-2 figure here as
an example rather than a fact.

**The Interviews are the most expensive single point in the file, and the first phase whose
own cost is a range** (section 7 point 1). Per living player: `2 × answers - 1` — the two
questions are authored and so free, the player answers two or three times, and Molly gets one
chance to respond before each answer after the first — so a visit is **3 calls at best and 5
at worst**, and the phase is `2 + 3n .. 2 + 5n` (the 2 is its title line and her invitation).
Measured on day 1 with no editor: **389 → 415 at six players** (247..623 → 267..655) and
**478 → 520 at ten** (244..932 → 276..984); with an editor, +27 and +43. Every other phase of
day 1 moved by **nothing**, which is not luck — the phase adds no `player_intent` calls, and
`fakeModel`'s counters are per schema, so the urgency cycle that decides how many rounds every
other phase takes is unshifted. `interviewCost()` derives both ends from the script in
`ceremonies.js`, so `estimateCalls` cannot drift from the loop it is counting.

**And it is a tenth of the calls for a third of the beats.** At six players it is 42 of day
1's 188 beats and 373s of its 16.1 minutes; at ten, 68 of 219 beats and 616s of 20.6 minutes —
**half the day**, against 110s for the next longest phase. Everything in that shape is the
point's own (two questions, three speeches, every player), so it is Konrad's to change; the
levers are dropping Molly's comment, dropping the second question, or the speed slider.

**5.9 barely moved the count, and the plan expected it to halve — the arithmetic is worth
knowing.** Playing the boats one at a time asks five people per round instead of ten, so the
saving looks obvious; but the budget is split too, so each leg needs as many *rounds* to
spend its half as the phase used to need to spend the whole. `rounds × people` comes out
invariant, and what is left is rounding and the two extra reflections each additional leg
costs. Measured, at 10 actions a phase: the arrival went **44 → 43** calls at six players and
**54 → 51** at ten, and day 1 as a whole 400 → 399 and 491 → 488. The *ceiling* is where it
shows, because the worst case really is halved: a ten-player day 1 brackets at 254..**942**
against 252..990, and a six-player one at 257..**633** against 256..650. Splitting a phase
into legs is an editorial change, not an economy.

**Day 2 is now much cheaper than day 1**, and that is
3.7: merging breakfast into
the greeting takes a whole floor loop off every day after the first, measured at **359 →
316** with an editor and **349 → 307** without, with the bracket going 225..543 → **201..479**
(and to 209..487 with 5.1's eight title lines).
Day 1 has never had a breakfast and did not move a single call. **A new phase does not have
to cost a floor loop**, and 2.40's does not: the ending
screen seats nobody, so its whole cost is the one editor cut — a season with no editor (the
default) pays nothing for it, and measures 390 on day 1 against an estimate of **246..640**
(381 and 237..631 before 5.1) — the ending is also the one phase 5.1 charges nothing, because
it writes no header. The jump when
a phase *does* run a loop is larger than the calls its own points add, and the reason is
worth knowing: `fakeModel`'s urgency cycle is
consumed by every intent call, so inserting calls anywhere **shifts the cycle** and changes
how many rounds each phase takes. A measured count is only ever true for one tree.
`estimateCalls` returns a **range** - `min` assumes every round fills the
budget, `calls` assumes one action per round - and the generate dialog shows both before
anything is spent. A phase that runs a loop costs a whole one, which is where nearly all of
the 42 the result phase added went; 2.49's cost is exactly two calls per phase that runs one,
+18 at both ends of
the bracket. **5.1's is one call per phase that opens with a *header***, which is a different
denominator again and the cheapest kind: +9 on day 1 and +8 on every day after, at both ends,
whether or not the phase runs a loop. 2.38 and 2.50 are the only per-*day* costs, and both
fall on day 1 alone: one
first-night reaction per Toad, and one "how do you feel?" per living player at the choosing.
**Section 5's points 2, 4, 6 and 8 moved the count by nothing at all** — they are words, not
calls: authored text, a longer host task and a longer role brief. `tests/estimate.html`
asserts the choosing's own phase still costs exactly `3 + players`, because "this could have
been a model call" is the obvious way to have written 5.4 and the assertion is what says it
was not.

**Section 17 is the same shape of cost as section 15, one tenth the size, and the brackets were
*measured* unmoved rather than assumed.** It is words, so no call was added: day 1 at 10 actions a
phase with no editor is **600 calls at six players and 740 at ten**, and all four brackets come out
byte-identical to the figures above (357..1034, 368..1045, 360..1556, 371..1567). What moved is
what a prompt **carries**: `REMOVAL_NOTE` went 340 → 726 characters (**+97 tokens** on every
`intent`, `turn`, `vote` and `reflection` call) and the envelope's own visible line 65 → 165
(**+25 tokens** on every day-2 prompt whose personal log covers breakfast). Measured over whole
generated days: at ten players, **636 of day 1's 740 calls carry the brief** and **603 of day 2's
640 carry it with 593 carrying the night's line**, so **+245k characters (~61k tokens) on day 1 and
+292k (~73k) on day 2** — about +3.8% and +6.9% of those days' prompt weight (6.447 MB and
4.523 MB). Section 15's notebook was ~+580k tokens on one day; this is roughly a tenth of it.

**Section 15 moved the count by nothing and the *bill* by a great deal**, which is the one
shape of cost this section cannot show: a bigger notebook that now crosses a night is more
**input tokens** on 580 of a day's 621 calls, up to ~1000 each. `estimateCalls` counts calls
and is right to; see "The notebook is a budget, and it survives the night" for the arithmetic
and the measured prompt weight. Anything that grows what a prompt *carries* rather than how
many prompts there are belongs there rather than here.

### The title-bar popups

`src/components/popup.js` is a master-detail modal — a list on the left, the selected
thing on the right — and it knows nothing about players. The spec says more popups are
coming (2.4), so `day.js` holds a `POPUPS` registry and a new one is an entry plus an
`open` function.

- **The selection lives inside the popup, not in view state.** The player behind it
  re-renders on every beat; a selection kept in `state` would be reset on every frame.
- **The popup reads the log once, when it opens.** The user is reading, not watching.
- **`renderEntryRow` is view-level, not a closure in the log panel**, because a personal
  log has to render identically — same clipping, colours and expandable payload. It takes
  `{activeIds, activeBeatId, jump}`; the popup passes none of them, because moving the
  stage under a dialog someone is reading is not what clicking a line there means.
- **Secret state rides `state.showInvisible`.** Role and the Pond Shield appear under the
  same switch as the log panel's hidden rooms, which is the same gate as Molly's notebook.
  That switch is **on by default** now (2.19), so the popup shows roles by default too —
  the right coupling, not an oversight: with hidden rooms on, `mollys-mind` is on screen
  and that is where Molly writes down whose shoulders she touched. The two move together.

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
- **A resumed session must not re-announce the day it was handed.** `session.seen` is
  seeded from `log.entries`, the same way the engine seeds `emitted`. `flushUnseen()` — the
  safety net that gets a failed call's own explanation onto the screen — forwards every
  entry the view has not been handed, so with an empty `seen` a resume counted the *whole
  day so far* as unflushed: the first failure, or the user pressing Stop, appended a second
  copy of everything from the arrival by boats onwards underneath the phase just generated.
  It only ever showed in `state.entries` (the saved log stays clean), but that is what the
  log panel, the personal logs and the item reconstruction all read.

### Never lose a day by accident (2.16)

A day was wiped twice. Three things chained: `openRegenerateDialog` fell back to
`openGenerateDialog()` when no checkpoint covered the selected line, silently swapping
"regenerate from here" for "regenerate everything"; that dialog decided the day was empty
from `state.checkpoint` alone, which stays null until the **first phase completes** however
many lines exist; and its primary button then discarded without asking.

The rules now:

- **`dayHasContent()` is the truth about whether there is anything to lose** — entries and
  scenes, never the checkpoint. The status pill and the dialog headings both use it, so
  neither can call a day with lines in it "Not generated".
- **`confirmDiscardDay()` is the single gate** every path that clears a day passes: Start
  over, Whole day instead, and both buttons of the generate dialog when there is no resume
  point. It names the line count in the prompt.
- **No path silently redirects to a destructive one.** A line with no restart point opens
  `openNoRestartPointDialog()`, which says exactly that and offers carrying on where it can.
- **Destructive buttons look destructive at rest**, not only on hover — the button that
  wiped the day looked like every other one.

`tests/ui.html` builds the exact reported state (lines, no checkpoint), stubs `confirm` to
refuse, walks every route out of the day view that could clear it, and asserts the day is
untouched. Keep that test honest if you touch these dialogs.

### The log follows the playhead, and nothing else (2.13, 2.15, 2.26, 4.5)

The log list is rebuilt on every render and starts at the top, so its offset lives in
`state.logScroll` and is restored by default. It only *re-centres* when `followLog` is set,
which the three deliberate moves do — playback's `advance()`, `goToScene()`, `stepLine()`.
Before that it re-centred on every render, so expanding a call-log row threw the list back
to the current scene, and starting generation — which resets the cursor to the first line —
threw it to the top of the day.

**The same applies one level down, to the scroll boxes inside an expanded payload** (2.26).
A prompt or a response gets its own `max-height` and `overflow-y: auto`, and the whole
payload is a new node on every frame — so while generating, the wait ticker's once-a-second
render snapped a prompt somebody was reading back to line one. `state.detailScroll` holds
the offsets and `restoreDetailScroll()` re-applies them at the end of every `render()`.
Three things it rests on:

- **A box that is thrown away needs a name.** `detailBoxes(detail, {path})` threads a key
  through its recursion — the caller's scope plus the property names — giving
  `log:e42.prompt`. Only boxes that can actually scroll are keyed.
- **The scope is the caller's.** `renderEntryRow` takes `scrollScope`: `log` from the panel,
  `popup` from the Players popup, `error` from the error card. The same entry can be open in
  the panel and in a popup over it, and a shared key would throw one panel's scroll into the
  other.
- **No scope means no key at all.** A bare `prompt` would be the same key for every entry in
  the panel; remembering the wrong offset is worse than remembering none.

**And a third time, sideways: the phase timeline** (4.5). `state.timelineScroll` and
`restoreTimelineScroll()`, which sits beside `restoreDetailScroll()` at the tail of
`render()`. Nine phases in about 800px of bar, rebuilt on every render like everything else,
and clicking a step calls `goToScene`, which renders — so every click threw the bar back to
"Arrival by boats". **Anything else that scrolls and is rebuilt gets the same treatment**:
remember the offset on scroll, re-apply it after mount.

**None of the three ever moves the scrollbar *somewhere better*.** There is deliberately no
`scrollIntoView` for the current phase: the point asks for the bar to stop moving, and a bar
that re-centres itself on every beat is precisely the bug 2.13 cured the log panel of. The log
list is the one exception and it is a narrow one — `followLog`, set by the three moves that
are the playhead moving on purpose.

So the engine yields `{type: 'checkpoint'}` at every phase boundary, snapshotting roles,
removals, the Shield, the envelope, past competitions, occupancy, notes, items, and both
the entry and scene counts. `createSession({resume: true})` restores it and rewinds the log
and the episode to match — including **undoing** anything a half-finished phase already
did. Anything after the last complete phase is generated again.

Two things this depends on:

- **`session.phase()` stops on the checkpoint, not on the scenes.** Stopping on the scenes
  leaves the checkpoint unyielded inside the generator, so "one phase" has nothing to
  resume from — and a phase that cuts no scenes never terminates.
- **`log.nextId` is restored, never recomputed.** A resumed run keeps counting entry ids
  where the last one stopped, or two entries answer to the same id.

### Competition items

The three item actions (`pick_up`, `put_down`, `use`) are offered **only in the competition
phase, and only while there is something in the room to act on** — `actionSchema({items})`
builds a different enum, so nothing can pocket the Round Table. An unusable action is a
wasted beat, never an error.

Molly's morning plan is structured (`competition_plan`): a title, the plan, **the finish
line** (`done_when`, section 13 point 2), the hint she teases at the greeting, two to five
props, and `hide_shield`.

### The competition ends when Molly says it is over (section 13 point 2)

**There are no victory conditions, and that is the whole of the problem this point sets.**
The point asks the phase to end "when players met the victory conditions"; nothing in this
codebase knows whether the rope went round the post — see "a competition is not yet a task
with a state machine" under **Still to build**, which is still true — and 2.31 does not
change that, it only asks Molly to *read* the talk afterwards. So the phase cannot end on a
check. It ends on a **judgement**, made during the phase by the one person entitled to make
it, which is 2.31 asked earlier and more often.

Two halves, and the first is free:

- **The morning plan gains a finish line.** `done_when` is one more field on
  `COMPETITION_SCHEMA`, asked in the call she already makes, so it costs nothing. Without it
  "have they finished?" is a question about a task whose end was never written down and she
  would answer it differently every round. `hostTaskFor` says it to the field, because a room
  judged against a criterion must have been told it.
- **One `competition_check` a round**, into `mollys-mind`: `{finished, because}`, the
  smallest schema in `agents.js` and deliberately **not** `competition_result` — that one
  asks for a prize, a headline and standouts, which are decisions she makes once, after the
  phase, and asking for them mid-field would either be thrown away or pre-empt 2.31's verdict
  from round three.

Seven things hold it up:

- **Asked at the *top* of the round, before the metaprompts.** The log she is shown holds
  every action of every round before this one, which is complete; and a `finished` answer
  then saves the whole round rather than arriving one round late. It is also what keeps her
  out of the loop's way — she is asked about the field, never about the conversation she is
  standing in.
- **Shown `witnessedByMolly(log, 'competition')`, never `log.entries`.** That is the entire
  Pond Shield defence and it needs no list of secrets: the invisible rooms have no audience
  and a frog finding the Shield was appended with an audience of one, so she cannot stop the
  phase over something she was never shown. The prompt says it in words as well, because a
  prompt is a request. `tests/sim.html` asserts the field section of the real prompt carries
  no Shield and no round of the floor.
- **`mayJudgeTask({judgePhase, actionsDone, askedAt})` in `intent.js` is the rule**, pure and
  checked as arithmetic in `mollyMayBreakSilence`'s shape (and behind it `interviewOver` /
  `mollyMayComment`). Three clauses: the phase, which is passed in as a fact because that
  file has no schedule in it (`mayJudgeIn` in `engine.js` is the one place it is named, for
  `mayPleadIn`'s reason); **an action on the record**, because a phase cannot be won in its
  first round and counting *actions* rather than rounds is the stronger reading — a round
  that came back silent has also done nothing; and **`askedAt`**, so she is never asked twice
  about a field that has not moved.
- **That third clause is what makes the cost a number.** An ask is exactly one distinct
  positive value of `actionsDone` seen at a round's top, those live in `1..budget`, and
  `budget` itself is never seen there because the `while` has already ended — so the bound is
  **`budget - 1`** and the floor is `ceil(budget / mostPerRound) - 1`. That is `judgeCost` in
  `session.js`, exported for `interviewCost`'s reason so the estimate's own identity check
  does not restate the arithmetic it is testing. Section 9's two silent rounds are free.
- **It leaves by the same door a spent budget leaves by** — `break`, then the leg's
  `closeFloor`, then the phase's epilogue. `returnEquipment` is unguarded and idempotent
  (2.30) and a phase that broke out past it would put a rope in the afternoon, the Round
  Table and the Toads Meeting, which is a bug this codebase has already had once.
  `tests/game.html` plays a whole day with the exit driven and asserts both the phase
  sequence, id by id, and the empty hands.
- **A failed judgement is skipped, not fatal**, exactly as a failed reflection or title line
  is: the phase runs to its budget, which is what it did before the point existed. An
  `AbortError` is rethrown. It is also marked asked *before* the call, so a deterministic
  failure is not retried against an identical field once a round for the rest of the phase.
- **`judgedAt` is deliberately *not* read back off the log**, unlike `askedAgain` and
  `pleaded`. Those gate a once-ever **visible** event, where being wrong says the same line
  to the room twice; this gates a private call that is *meant* to fire every round, and being
  wrong costs one extra call and one duplicate line in a room no player can read. A field on
  the log to carry it would be machinery bought for that.

**And she tells the field how long it has** (section 13 point 3). `actionBudgetNote(actions)`
in `engine.js` is the sentence, folded into her competition task the way the night's envelope
(3.1) and the result (2.31) already are — a fact she is performing, never a question. Three
things it has to carry, each a way of being wrong that reads fine: that there is a clock at
all; that the budget is the **room's total** and not an allowance each (`legBudgets` gives
the competition's one leg the whole of it, and "five each" to ten players promises five times
what there is); and that it is a **maximum**, because since point 2 she may call it sooner.
The number comes from `phaseActions` and nowhere else, so her line cannot promise a budget
the loop does not spend; `tests/sim.html` holds the number in the real prompt against that
function and asserts no other host prompt in the day carries one. It costs no calls, and
`tests/estimate.html` asserts that on the real engine rather than assuming it — the same
assertion 5.4's rules and 8.3's welcome get, and for the same reason.

### And half way through, she says so (section 18 point 2)

One authored line into the competition's own room, once, on the round that opens with half
the action budget spent: `halfwayNote(spent, total)` in `engine.js`, beside `SILENCE_NOTE`
and `SILENCE_PLEA`, which are its precedent in every respect — Molly's own words, authored,
appended by a branch of the floor loop, and out of this file rather than `ceremonies.js`
because it is not a ceremony. `mayCallHalfway` in `intent.js` is the pure rule, in
`mayJudgeTask`'s and `mollyMayBreakSilence`'s shape.

- **Authored rather than generated, and not only for the money.** There is no host turn at
  the halfway mark, so unlike 13.3's sentence — a fact folded into a turn she was taking
  anyway — a generated line here would be a **new call per competition**, on top of the one
  a round 13.2 has just bought. And it is a sentence with a number in it and nothing to
  decide. `tests/estimate.html` asserts the competition's spend is unmoved at a budget where
  the line really fires; 13.3's own no-cost block runs at a budget of **nought** and so could
  never have seen this one.
- **Half of the action budget, not of a clock and not of the rounds.** That is the point's own
  parenthesis, and `ceil(budget / 2)` because an odd budget has no halfway action and the
  later round is the one with half of it really behind them. The numbers are handed in from
  `phaseActions`, so her two announcements about the same field cannot come to disagree.
- **It is asked at the same seam as the early exit and the two are independent** (13.2).
  Neither can suppress the other, and the loop asks her to **judge first**: a field she has
  just declared finished leaves the loop and never hears about its clock, which is correct and
  means a competition that ends early may never reach the mark. `tests/game.html` drives the
  exit at the first opportunity and asserts no halfway line at all.
- **Before the round's metaprompts**, which is what gives the line its point: it is in
  everybody's personal log by the time they are asked whether they want to act, and "this
  should prompt the players to work better than up to now" is the whole of what the point
  wants from it.
- **The guard is read back off the log** (`detail.halfway`), like `detail.askAgain` and
  `detail.plea` and unlike `judgedAt` — a once-ever *visible* line, so being wrong about it
  says the same thing to the room twice, and a mid-phase resume must remember.
- **The price is `SILENCE_NOTE`'s, one more time**: one visible line enters every player's log
  and therefore every later prompt of the day. It is also the mechanism, so that is a cost
  worth paying rather than one to reduce.

**The field names itself one prop at a time** (4.6). `layOutEquipment` writes one visible
line — "Waiting on the field: …" — with every prop's id in `objectIds` and every prop's
record in `detail.placed`, and the stage focuses all of them, so `renderScene` used to draw
a label per prop and hold the lot up for the beat. At five props at the owner's viewport
they overlap into one unreadable string, which only ever showed in a screenshot.
`src/world/field.js` is the fifth entry on the ceremony registry: `LABEL_MS` (3000) is
`durationMs` and `end(scene)` is the **item count**, so `t` runs `0..n` at one unit per
label, `startAnim`'s `durationMs / karaokeSpeed()` puts Konrad's three seconds on the
playback slider, and `beatDuration` stretches the beat to hold exactly the labels it has.
Four things to keep:

- **`paint` shows and hides nodes that are already drawn.** `renderScene` stamps
  `data-item` on each label for that — the same reason it stamps `data-occupant` on a frog
  — and `paintField` sets `display` on all but one. Never a re-render, which would restart
  the karaoke, the emotion pop and the chart. There is no frame with all of them up:
  `renderStage` paints the ceremony into the detached `svg` before wrapping it in
  `.stage-frame`.
- **It needs no regeneration.** `detail.placed` has been written since milestone 1 and
  nothing new goes on the log, so every competition already on disk animates on the next
  reload — the opposite standing position from section 3 bug 4.
- **`maxEnd` is the reason the contract widened** (see the registry section above).
- **The Shield stays out of it.** `conceals` is stripped from `detail.placed` deliberately,
  and `fieldFor` copies only `id` and `name`, so a prop that hides the Shield is labelled
  exactly like one that does not. Asserted.

**And a yellow ring pulses round the prop as its label arrives** (4.6a) — a name appearing
quietly at the bottom of a wide field is easy to miss, which is what the point says. Four
things, and the first decides the other three:

- **The pulse is a pure function of the label's own progress.** `ringPose(p)` sits beside
  `fieldFrame` and takes how far through *this* label's window the sequence has got;
  `paintField` turns its `{scale, opacity}` into an `r` and an `opacity` on one circle.
  There is no CSS keyframe and there must never be one: it would run on a clock of its own,
  ignore the karaoke speed slider and start again every time the stage is rebuilt, which is
  the trap that has caught six animations here. It is 2.50's shape rather than 2.36's —
  the frame answers "is this arriving?" on its own, so it needs no freshness key and there
  is nothing to keep in sync. `tests/ui.html` samples the radius off the real ticker and
  counts the peaks.
- **The wave is `(1 - cos)/2` over `RING_PULSES` periods**, so it leaves and returns to the
  trough exactly twice — the point asks for two, and a sine would give one and a half. It
  lives in the first `RING_WINDOW` (0.66) of the label's three seconds and fades over the
  last `RING_FADE` of that, so it is gone with a third of the label still up rather than
  blinking off at full brightness.
- **Stroke, and yellow, and one radius.** A filled disc would hide the prop the ring exists
  to point at. `SPOTLIGHT_COLOR` is in `palette.js` **outside** the player palette, for
  2.36's reason: a seat colour is the one thing on this stage that says who somebody is, and
  a prop has no identity to state. `RING_R`/`RING_CY` (26 at `y = -11`) are one circle for
  all twelve kinds rather than a radius per glyph — `paintField` runs against a *detached*
  `svg`, where `getBBox` is zeroes, and a table per kind is a second catalogue beside
  `itemShapes` that can drift. The centre balances the banner's flag against the rope's
  curl and every item's shadow; `tests/ui.html` measures all twelve in a real layout and
  asserts the ring at its **smallest** still contains the largest (21.8 against 24.7).
- **It sorts with the prop, through `slotByDepth`.** The prop's own depth, so a frog in
  front of the field covers it like anything else — and, being below `.iso-labels`, always
  behind the name it is drawing attention to. The label's dark `paint-order: stroke` halo is
  what keeps it readable where the ring's lower arc runs behind it.

**The morning is starved of detail on purpose** (2.24). Breakfast is small talk; the hint
is one mysterious note struck at the end of it — a one-line riddle, two mysterious words,
or one fun word — and `hostTaskFor` hands Molly the tease together with an explicit
instruction that it is the *entire* subject. She used to be given a hint and would then
talk her way through the whole competition before anybody had finished eating. The
competition phase still gets the title, the plan and the equipment; the morning gets none
of them. And because a schema description is a request rather than a guarantee,
`shortTease()` clamps an over-long hint to its **first sentence** rather than chopping it
mid-phrase, so what survives still reads as something a host would say. Day 1's
introduction additionally opens the season — what is at stake, and why they should want to
play.

**She now says there is a competition today before she is mysterious about it** (5.6), and
that is additive to 2.24 rather than a softening of it. The task is "say two things and
nothing else": one plain sentence that there is a competition today — *no name for it, no
time, no hint of what it involves* — and then the teasing words, as they are, and then stop.
The plain sentence is the one fact about the day they are allowed to be sure of; everything
after it is still the tease and nothing else, still clamped, and the morning is still handed
neither the title, the plan nor the equipment. `tests/sim.html` asserts the order in the real
prompt and, separately, that every one of 2.24's constraints is still in it — the pair is the
check, because either alone can pass while the other rots.

Since 3.7 that morning is **one** meeting rather than two, and the task was merged rather
than concatenated: she comes to a table that is already eating, says good morning, asks how
they are, opens the envelope (folded in as a fact, above) and ends on the tease. The old
pair had her greet the room at breakfast and greet it again an hour later, which is the bug
Konrad reported.

She says *whether* the Shield
is hidden; the engine picks *which* prop from the day number, so a re-run comes out the
same and no model can be talked into telling anyone. Finding it appends an entry with an
**explicit `audience` of one** — the rules let the finder tell nobody, and audience is
otherwise taken from the room.

**Everything still held goes back on the field when the competition ends** (2.30).
`returnEquipment()` in the phase's **epilogue** — the region after `log.step += 1`, beside
the ceremonies, so the line drains and cuts into that phase's own shots — drops every held
prop back into the competition room in **one** entry carrying `detail.itemMoves`, a list of
the same shape a single handling beat writes as `detail.itemMove`. `itemsUpTo()` in
`day.js` reads both; the singular is still there because days on disk use it. Without this
a rope followed its holder for the rest of the day: `itemsIn` resolves a held item through
`log.occupancy[holderId]`, so the equipment turned up in the afternoon, the Round Table and
the Toads Meeting — in every prompt and on every stage. **Returned, not deleted**: the
props lie on the grounds while Molly gives the result, and fall out of later scenes on
their own because `roomId` stops matching. It is **idempotent** and takes no
`resumingMidPhase` guard — a mid-phase resume has not run the epilogue yet, so skipping it
would reinstate the bug; with nothing held it writes nothing. The Shield is untouched by
all of this and is never named: it is `conceals` on a prop, already turned into hidden
season state by `revealShield()` when the prop was picked up.

### Game rules

`src/sim/rules.js` holds the decisions (toad count, tallying, the Pond Shield, win
conditions) and `src/sim/ceremonies.js` the three moments that change who is playing — plus
the one that changes nothing and is the longest phase in the day:

- **The Interviews** (section 7 point 1) — day 1 only, at 14:00, between the afternoon and
  the choosing. `runInterviews` walks the cast: she goes through to `mollys-chamber`, and one
  at a time a player is called through, interviewed and sent back. It is a **ceremony rather
  than a floor loop** because it is a script — the floor loop is for a room where anybody
  might speak, and this is two people taking turns in a fixed order.

  **The phase carries `floor: false`**, which nothing else in `schedule.js` does. "The
  all-players Interview phase is not limited in beats", so `actionsPerPhase` buys nothing:
  `legs` comes out empty, and there are no rounds, no metaprompts, no closing line and no
  reflections. `estimateCalls` reads the same flag rather than testing the id.

  Five things hold it up:

  - **The two questions are authored** (`INTERVIEW_QUESTIONS`), and the point is what decides
    it: it quotes both and marks exactly one thing as generated — "Molly may comment if she
    wants (prompt)". So her comment is the only free-form line she says in that room. Same
    reasoning as `TOAD_RULES` and `endingText()`, plus one of its own: a question that came
    back different every time would not be *the same question asked of everybody*, which is
    what makes the answers worth comparing at the choosing.
  - **`interviewOver({spoken, answered, more})` is the stop rule, and it is one predicate
    with both of the point's clauses.** Three speeches **and** two answers, or nobody has
    anything else to say — and while Molly still has a question she has not put, *she* has
    something else to say, which is the only reading under which both questions are always
    asked. Pure and exported; both clauses are checked, and so is each half of the
    conjunction failing on its own.
  - **Her comment is answered, and `mollyMayComment` is what bounds that** (section 10 point
    1). A visit is question, answer, comment, **the answer to that**, question, answer, out.
    The comment used to be the last thing in the loop's iteration, so the loop went straight
    back to the top and her next scripted question came out on top of it — and when the
    comment was itself a question, which is most of the time, nobody ever answered it.
    `replyTo` is the fix: a turn is either one of her scripted questions or the player
    answering her last comment, never both, and the player's prompt has a **third** case for
    it that quotes the comment the way a scripted question is quoted.

    The bound is the whole risk, and it is why this is a predicate rather than a flag.
    `interviewOver` returns **false** for as long as a question is unasked — which is what
    makes "both questions are always asked" true rather than likely — so **the three-speech
    cap cannot fire in that window**. A comment that earned a reply which earned a comment
    would chat for ever between question one and question two, bounded by nothing.
    `mollyMayComment({spoken, answered, answeredQuestion})` has two clauses: a **reply never
    earns a comment** (one reply, then back to the script, which is literally what the point
    asks for), and **the reply and the questions still to come both have to fit the cap** —
    `spoken + 1 + (questions - answered) <= maxSpeeches`. A reply *is* a speech and spends
    the cap, so `maxSpeeches` must be at least `questions + 1`; derived here rather than
    asserted elsewhere, so tightening either constant suppresses the comment instead of
    quietly pushing a visit past its own limit. Inert at the real constants — `1+1+1` and
    `2+1+0` both land exactly on 3 — which is why the longest visit is still three speeches.

    **`interviewCost` still says 3..5, and its derivation had to change anyway.** The reply
    is paid for out of the cap rather than added to it, but the old sentence ("one comment
    before each answer after the first") is now false, because a reply is an answer with no
    comment before it. It is two bounds now: `questions + (questions - 1)` and
    `max(questions, maxSpeeches) + questions`. **A number not moving while its reasoning
    does is worth writing down** — the two forms disagree the moment `questions` and
    `maxSpeeches` stop being adjacent.

    Measured on a dry run, day 1 at ten actions a phase, no editor: **495 → 496** at six
    players and **620 → 621** at ten, with the estimate's bracket unmoved. That +1 is
    `fakeModel`'s cycle landing differently — three of six visits now end on the other stop
    clause — not the shape costing more.
  - **Privacy is the audience mechanism and nothing else.** A chamber holding exactly Molly
    and one player writes entries only those two can read. But the *camera* needs the visible
    hall line per visit as much as the room does: a shot is grouped by room and `stageCast`
    unions a shot's audiences, so without it every interview of the day is one shot and the
    whole cast is drawn round a table built for two.
  - **The player's prompt carries no role, and that is 2.50's property.** The Interviews run
    at two and the roles are dealt that evening, so `player.role` is `undefined` for the whole
    cast while every one of those prompts is built. It is also what makes the second question
    a real question.
  - **And the answer to that question is also a structured field** (section 14 point 1).
    `toad_preference` rides every answer of the visit, lands in `detail` on the player's own
    line, and is drawn on the roster's own row — see "Who wants to be a Toad, on the
    roster". It is shown only once she has actually asked for it (section 18 point 4), it
    costs no call, it reaches no prompt, and Molly still picks from the transcript.
  - **The transcripts reach the choosing by parameter, not by `hostLog`.** `hostLog` is her
    planning plus every line whose `kind` is `host` — her questions and her comments, and not
    one word of any answer. The engine passes `witnessedByMolly(log, INTERVIEW_PHASE)`, the
    same mechanism the competition result rests on (2.31).

  **The conversation slice must be narrowed to the room.** A bare `log.entries.slice(from)`
  includes `call-log` rows, and a call-log row's *text* names the model that served it — so
  the first version of this put a model id straight into the next prompt of the same
  conversation. `tests/sim.html`'s sentinel run caught it before a new check had been written.

- **The welcome rules** (section 8 point 3) — day 1, `molly-introduction` at nine, straight
  after Molly's own welcome. `WELCOME_RULES` in `ceremonies.js` is seven authored `host`
  lines carrying `detail: { rules: 'welcome' }`, appended by `runDay` in the same opening
  region as her competition plan and under the same `!resumingMidPhase` guard.

  **"At the castle" is the introduction, not the arrival.** Molly is not in a boat (2.6,
  `host: false`) and there is no room on the river holding the cast and the host at once, so
  nine o'clock is the first moment they are all in one place. The boats are still small talk
  between people who have not been told anything, and that is what the point asks for.

  **Authored, and 5.4's argument is reused whole**: a rule that came back different every
  season would not be one, and half the value of stating the rules is that every player of
  every season is told exactly the same thing. It has one of its own too — at nine on day 1
  `player.role` is `undefined` for the whole cast, so unlike the choosing there is nothing to
  leak, which is why this text may be as long as it is. **It costs no calls**, and
  `tests/estimate.html` asserts the introduction still costs exactly three (its title line,
  her competition plan, her host turn) on the real engine and in the estimate.

  Four things about it are rules rather than wording:

  - **It names nobody and gives no count.** "Two or three of you" is `TOAD_RULES`' own
    phrasing and the same secrecy property.
  - **It says what a removal is, never what it is not** (5.8). Every one of these lines
    enters every player's personal log and therefore every prompt of the day —
    `tests/sim.html` asserts **no violent word in any prompt of two whole days, with no
    exception list**, so one careless word here fails that check. `tests/index.html` says it
    again on the constant, so the failure lands on the line that caused it.
  - **It must not contradict `TOAD_RULES`**, which is why the two live in one file, and a
    check walks both for the same two win conditions and the same two removals.
  - **It goes *after* her welcome, and her task was changed to make room for it.**
    `HOST_TASKS['molly-introduction']` now says "do not explain how the game works: the rules
    are stated to the room the moment you stop talking" — without that she explains them
    herself, in her own version, and the room hears everything twice. Her turn still ends on
    2.24's tease.

  **`detail.rules` is no longer a single-valued field**, and one check had to learn it:
  `tests/sim.html` took the choosing's ceremony window as "up to the last entry carrying
  `detail.rules`", which was right only while the choosing's block was the only one. It is
  `=== 'toads'` now.

The three that change who is playing:

- **Day 1 has no vote** (point 23). Molly touches 2 or 3 shoulders at the Round Table; the
  roles land in `mollys-mind`, which no player can read.

  **The choosing is animated (2.36), and the animation is the sharpest secrecy problem in
  the codebase.** The ceremony writes four markers and nothing else changed: `detail.eyes`
  is `'closed'` / `'open'` on the two host lines that bracket it, each per-shoulder entry in
  `mollys-mind` carries `detail: { touched: <playerId> }`, and **one** visible `system` line
  carries `detail: { walk: … }` — a chair going back and feet on stone, naming nobody, which
  is the beat the walk plays across. `src/world/choosing.js` reads all of that back
  (`choosingFor`) and draws it; nothing about the walk is ever written into the episode, a
  scene, a caption or a player's log, so a reload and a rewind both reproduce it exactly.
  The rule to hold: **the stage may show who was touched, the log the players read may
  not** — never add a room-visible entry, beat or caption that names a Toad here.
  `tests/sim.html` asserts it across a whole generated day 1, comparing what a line *says*
  (text, detail, actor, addressee) rather than its `audience`, which of course lists
  everyone in the room.

  **The first lap is a face on every frog** (2.50). Before Molly's pick is asked for, every
  player is asked "how do you feel, with her passing behind your chair?" and the emotion they
  answer with is drawn over their head at the moment she goes by — on the **first** circuit,
  where nothing used to happen. Three rules, and the first is the point:

  - **The round is dispatched before `agents.chooseToads()` resolves**, from
    `askHowTheyFeel()` in `ceremonies.js`, so `player.role` is `undefined` for the whole cast
    while those prompts are built: there is nothing to leak and nothing to infer. It is a
    **new** call (`PASSING_SCHEMA`, `agents.passingFeeling`, purpose `passing`,
    `prompts/player-passing.md`) and deliberately not `agents.reflection`, which fills
    `roleBrief` from `ROLE_BRIEFS`. `tests/sim.html` asserts the ordering off the call log,
    and asserts the reflection prompts of the same day *do* carry a role brief, so the claim
    is about the difference between the calls.
  - **`passAt(angle) = touchAt(angle) - 1 / WALK_LAPS`**, written as that and not derived
    again, which makes "the first loop, not the second" true by construction. It bounds only
    the *centre* of the badge window: whether the window's edges fit inside the lap depends on
    the cast size (seats are `TAU/n` apart), so `FIRST_LAP` is a **gate** — no face is drawn
    once she has started the second lap, whatever the seat's own arithmetic says. `PASS_ARC`
    (1.2 rad, ~1.7s) is therefore free to be wider than a seat step, which is what lets a
    badge be read; two neighbours are briefly lit together and never three, because that would
    need twice the step even at a cast of nine.
  - **The badge's pop is answered from the frame, not from a key.** A badge node is built once
    when its window opens, which is only "once" within one stage — a render rebuilds the whole
    stage and the wait ticker renders once a second. So `paintWalk` passes
    `animate: face.p < PASS_POP`: past a quarter of its window a badge is not arriving, so a
    rebuild draws it settled. Fifth thing on this stage to animate once per moment, and the
    first with no view state at all.

  The answers go into `the-thoughts` — the same invisible room as a reflection, because the
  room says *who may read this* and the answer is the same. What differs is presentation, and
  **that is a marker**: `detail.thought.kind` is `'passing'` or `'reflection'`, and
  `thoughts.js` holds `CARD_KINDS` — the kinds a card is made **from** — so this one draws a
  face and no card, which is what "do not show popup" asks for. Add a private thought of a new
  kind and it gets no card until it is on that list; an entry with no `kind` at all is a
  reflection, which is what days saved before 2.50 hold.

  The visible walk line is a beat like any other, so **an editor may cut it** — with no
  editor (the default) `uncutCut` keeps it and the ceremony always plays, faces included.

  **Then she states the rules, and that text is authored** (5.4). `TOAD_RULES` in
  `ceremonies.js` is five fixed lines appended as `host` entries — she has chosen two or three
  of them, the Toads win by passing for Frogs, the Frogs win by voting the Toads out, a removal
  is a departure and not a killing, and the first vote is tomorrow. `endingText()` is the
  precedent and the second half of its reasoning is what decides this one: **Molly has just
  this second decided who the Toads are**, so a generated speech here would be a prompt with
  the answer in it, asking a model not to say a name. A constant has nothing to leak.

  Three things about it are rules rather than wording, and the tests state all three:

  - **It names nobody**, gives **no count** — "two or three of you" is the point's own phrasing
    and is a secrecy property; `toadCountFor` knows which, and the room is not told — and it
    costs **no call**, which `tests/estimate.html` asserts rather than assumes.
  - **It goes after the line that opens everyone's eyes.** Inside that window it would be a
    beat the *circuit* plays across, since `choosingFor` reads exactly `detail.eyes: 'closed'`
    to `'open'` and `beatDuration` holds that beat open for two laps. `tests/sim.html` pins the
    first rules line to `openAt + 1`.
  - **It is covered by the choosing's own leak checks, not by checks of its own.**
    `tests/sim.html`'s ceremony window was widened to the last entry carrying `detail.rules`,
    so "nothing the room can see, in the whole ceremony, names a Toad" covers it unchanged. A
    check written specially for these lines could have been written more leniently than the one
    beside it — which is the whole argument for widening the window instead.

  It is **day 1 only** and it is written at generation time, so a day 1 already on disk has no
  statement in it and nothing in the file could stand in for one.
- **From day 2** the Round Table takes secret ballots (written to `mollys-mind`), reads
  them out in order as room speech, and removes the plurality. The departing player may
  lie about their role at the exit door; Molly's correction is final.
- **The Toads Meeting** is Toads-only and seals a name that Molly opens at the next
  greeting. It is **two** generators, not one, and the split is the point of 2.37:
  `runToadsArrival` is the phase's *opening* and `runToadsMeeting` its epilogue.

  **A ceremony runs after the floor loop, which is wrong for an arrival.** That ordering is
  right for the vote, the exit door and the sealed envelope — all of which conclude
  something — and completely wrong for point 37's "before the Toads Meeting begins": the
  hooded figures would file in *after* an evening of talking to each other. So the arrival
  line and the first-night reactions are dispatched from `runDay`'s opening region, under the
  same `!resumingMidPhase` guard as Molly's competition plan and the equipment.
  `tests/sim.html` asserts the arrival lands before a word is said in the chamber, which is
  what proves it is in the opening rather than the epilogue.

  The two markers are flags, and each rides on as little as possible. `detail.robes` is the
  string `'arrival'` on **one** visible `system` line that names nobody and gives no count —
  a door and footsteps is what the room sounds like from outside it, and how many Toads there
  are is the game. `detail.sealing` is added beside the `sealed` target id that was already on
  the closing entry rather than on a new one; the chamber is Toads-only, so the name in it is
  no new leak. A day saved before 2.39 has `sealed` and no `sealing`, so it does not animate.

  **A first night is not like the others** (2.38). `newToads(season, day)` in `rules.js` is
  the rule — a function rather than a `day.number === 1` test at the call site, because the
  day log is day-scoped and "has this Toad sat in this room before?" cannot be read off it.
  Roles are only ever dealt on the evening of day 1, so it returns every living Toad on day 1
  and none afterwards; recruiting a Toad mid-season is the one change that would need a
  marker on the player, and this is the one place it would go. The reaction is asked
  **before** any decision call, because the decision prompt asks for strategy and a first
  unguarded reaction is what comes before one, and it **carries an emotion** — the first
  ceremony line in the game that does. A failed call skips that Toad and the night carries on.
  `estimateCalls` counts it: the Toads Meeting costs `toads + (day 1 ? toads : 0)`.

  The sealing's props — a sheet, an envelope, a red candle — are drawn by `sealing.js` from
  primitives in `iso.js` and are deliberately **not** in `ITEM_KINDS`: that catalogue is what
  a model may name for a competition, and an envelope has no business on the field. Molly is
  not an occupant of this room (`host: false`), so `paint` brings her own `robe()` node and
  takes it away again.

  Three placements in the sealing came out of screenshots, and all three are the isometric
  rules biting: the candle had to move round to the **near** side of the table, because back
  and to the left it was nearer the camera than the frog behind the table and a lit candle
  grew out of that frog's chest; the props are separated along **`x - y`**, the
  screen-horizontal axis, because the table is 70px across on screen and the envelope alone
  is 36 of them; and Molly stops **beside** the table rather than at it (inside its 1.35
  radius she was drawn standing on it) or in front of it (her opaque robe put the candle out
  for the last quarter of the shot).

**How long a season will be is walked, never solved** (6.2). `estimateEpisodes(playerCount)`
in `rules.js` deals `toadCountFor(n)` Toads, removes `REMOVALS_PER_DAY` Frogs a day from day
2, and stops the moment **`winner()`** says somebody has won — it calls the win condition
rather than restating it, so `toads.length >= frogs.length` lives in one place and the
estimate cannot drift from the game. It asks after *every* removal, not once a day, so the
last day of a season takes one Frog rather than two. It returns the cast as it left it, and
the check that matters feeds that straight back to `winner()` and asserts `TOAD`.

**It disagrees with `PROJECT.md` §6.2 in two places, and the UI says so rather than hiding
it.** The point says "2 Toads are selected day 1, and every day one Frog is removed": the
code has dealt **three** above eight players since 1.23, and a day from day 2 removes
**two** — the name in last night's envelope, opened in the day's first phase (3.1), and the
Round Table's vote. Ten players is **3** episodes here and 5, 6 or 7 on various readings of
the point, so `estimateNote()` prints the Toad count, the two removals a day and "the Toads
winning as soon as they are no longer outnumbered" underneath the number, every figure read
back out of the walk. Konrad has both numbers now and either is a one-line change.

**The estimate is not monotonic in cast size**, and that is asserted rather than smoothed
over: an eighth player *shortens* the season, because it buys a third Toad and a third Toad
needs one fewer Frog removed. Seven players run three episodes and eight run two.
`tests/index.html` holds the whole 5..20 table hand-walked, never taken from the function's
own output.

**A competition result is judged, not computed** (2.31). Nothing decides who won — see
"Still to build" — so `agents.competitionResult()` asks Molly, in the same shape as her
morning plan: a `competition_result` schema (`succeeded` yes/partly/no, a headline, `gold`,
the `prize`, a reason, `standouts`), written into `mollys-mind` as a `kind: 'plan'` entry,
and then folded into her host turn by `hostTaskFor` so the announcement is the verdict the
log already holds rather than a second improvised one. `gold` is a separate integer from
`prize` so the usual thousands-of-gold case is data while the spec's bonus and item prizes
still fit the string. Every id comes back through the living cast, as everywhere else.

**What she is shown is `witnessedByMolly(log, 'competition')`** — entries of that phase
whose `audience` includes her. That is the whole Shield defence and it needs no list of
secrets: invisible rooms have no audience, and the find was appended with an explicit
audience of one, so neither reaches her. The prompt and the host task also say it in words,
because a schema description is a request, not a guarantee. The result is persisted on the
day next to `day.competition` (`saveDayProgress` takes `competitionResult`), not in the
checkpoint — replaying the phase re-judges it, exactly as replaying the greeting re-invents
the competition.

### The Video Editor is optional

**A new season starts with no editor** — the checkbox on the configuration screen is off
by default, so the episode keeps every beat unless the user opts in. Switching it on
applies the default model at that moment, since `applyDefaults` skipped the slot while it
was off.

`hasEditor(season)` in `rules.js` is the single check — a season with `editor.enabled ===
false`, or no model, has none. A season created before the flag existed has no `enabled`
field and counts as **on**, so old seasons keep working.

With no editor, `uncutCut()` in `engine.js` becomes the cut: every visible beat reaches
the episode, in order, grouped into shots by room. The grouping matters — a scene names
the one room the player stages, so a phase spanning the hall and the quiet corner, or
several boats, has to become several shots or the camera shows the wrong place. Invisible
rooms stay out either way, and no editor model is called, which saves one call per phase.

**It is a stream, not a batch** (2.3). The editor path has to wait for the phase, because
the phase *is* the batch it is given; the uncut path has nothing to wait for, so
`drainEntries` cuts as it drains and the player is never more than one drain behind the
log. Three things this rests on:

- **`cut.add()` returns only the shots it had to open.** A beat belonging to the shot
  already open is pushed into it *in place*, and the view holds that same object — the
  player re-reads `scene.beats` on every frame, so a beat appended after the shot went out
  reaches the screen with no second event.
- **`sceneCount` moves as shots open, not at the phase end**, or a resumed day would
  replay a phase already on camera. The cut is reset at every phase boundary so a
  completed phase's last shot is never extended afterwards and the count stays true.
- **Entries are yielded before the shot they belong to.** The player rebuilds the field
  from the log (`itemsUpTo`), so a scene arriving ahead of its lines would stage an empty
  field. `session.step()` therefore stops on `scenes` as well as `entry`.

`passthroughScenes()` is the same cut taken in one go, kept because it is the shape a
whole phase should produce — `tests/game.html` asserts the streamed shots match it exactly.

Two rules that bite if forgotten:

- **`alive` must be recomputed every phase.** Both the vote and the night remove people
  mid-day; a day-level snapshot puts them back in the room.
- **Validate every model answer against the living cast.** A vote for a hallucinated or
  dead id falls back to a random legal choice — a bad answer must never stall the day or
  remove someone who is not in the game.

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

### Still to build

Milestone 1 is finished, and so are milestone 2 points **1–42**, **49** and **50**, plus
all of `## 3` (Current bugs), points **1–8**, **all of `## 4`** (Small UI tweaks),
**all of `## 5`** (Improving the experience),
`## 6` (Improve the management) points **1–7**, **all of `## 7`** (Interview), **all of
`## 8`** (Another round of small fixes), **all of `## 9`** (Attempt to resolve silence),
**all of `## 10`** (Another fixes), **all of `## 11`** (Preset configurations), **all of
`## 12`** (Small fixes), **all of `## 13`** (Competition time size), **all of `## 14`**
(Track the interviews and results), **all of `## 15`** (Personal notes that last), **all of
`## 16`** (Two tabs must not lose a season), **all of `## 17`** (Remove Agatha Christie
effect), **all of `## 18`** (Bug fixes), **all of `## 19`** (Small improvements) and **all of
`## 20`** (Ending titles).
**`PROJECT.md` keeps growing** — points have been added mid-iteration four times now, 30+ arrived while
iteration 17 was running, and section 4 gained a **new point 12** after iteration 34 landed,
which pushed "sad looks like angry" to 13 — so re-read it before assuming there is nothing
left, and quote a point's text rather than its number. A point
covered by a documented iteration is marked `[ITERATION n]` immediately and that marker is
**replaced** by `[DONE]` when the work lands.

**This paragraph has split into two half-merged copies of itself four times**, once on
each of the last four merges that touched it, and twice it was declared fixed while
still doubled. A merge joins the two lists cleanly, so no conflict marker ever appears —
check it by eye after every merge rather than trusting a grep.

- **Ten full notebooks are a 28-minute roll at 1×** (section 20), longer than the whole of
  day 1, and by day 4 or 5 a real cast may be near it — section 15 made the notebook a
  five-day budget. The point asks for all of them and slowly, so nothing caps it; the levers are
  `CREDITS_PX_PER_S`, the slider (4× is 7 minutes), or a decision about which notebooks or how
  much of each to show, which is Konrad's.
- **The titles have no step of their own in the timeline** (section 20). They are the tail of
  the ending beat, so the transport cannot jump to them and "Next line" from the ending does
  nothing. The price of needing no regeneration; see the section for why a phase was rejected.
- **Paused, the titles cannot be scrolled by hand** (section 20). The layer is
  `pointer-events: none` like every overlay, so a viewer who wants to read at their own pace
  pauses and waits, or opens the Players popup, which shows the same notes.
- **The stair behind the titles still ignores the pause** (section 20). The roll stops and the
  stair turns on until its three turns are up, because every registry animation runs on the
  wall clock. Pausing ceremonies in general would be a change to all five.
- **An editor can cut the ending line, and the titles go with it** (section 20) — the worst
  case of the standing ceremony limitation, one step worse than 2.40's own.
- **Nothing measures whether the titles are read** (section 20). 30 characters a second is a
  number chosen for notes and checked on a screenshot; whether a viewer keeps up is a live
  question.
- **The team dot is red and green and nothing else** (section 19 point 1). 5.12's chip carries
  the words because those two colours are no distinction to a colour-blind viewer, and a dot
  beside a name has no room for any. The roster's `TOADS` plate is the only worded version, on
  two phases of day 1. A shape difference (a ring for Frogs, a disc for Toads) is the cheap
  lever if it matters; it was not asked for.
- **The dot tells the viewer what the room does not know** (section 19 point 1), which is the
  point's own ask and 5.12's position: the Round Table's loser has a dot at the exit door before
  they state their role. It reaches no entry, beat, scene or prompt.
- **The stage's dot is a font glyph** (section 19 point 1). U+25CF comes from whichever face the
  machine falls back to; the bubble's and the roster's are drawn and are not. A `<circle>` on
  the stage would need the tag's rendered width, which is a layout read `frameTo()`'s way.
- **No dot on the phase preview, the thought card's frog, the log panel or the Players popup**
  (section 19 point 1). The preview has no beat to ask `roleAt` at; the card has 5.12's chip;
  the other two are not "in-game". The dot cannot be turned off, like every other overlay.
- **Nothing measures whether the Agatha Christie effect is gone** (section 17), and here that gap
  decides whether the iteration worked at all. Every word is asserted to be in the real prompts of
  a real generated day 2 — which is the day the point is about — but whether a real cast stops
  interrogating each other at breakfast is prose, and a live run is the only thing that can say.
  Same standing gap as 2.24, 5.1, 5.2, 5.4, section 9 and section 12 point 4.
- **Nothing was added to the urgency ladder** (section 17), which is where the decision to
  interrogate is actually priced. `player-intent.md` puts "someone has accused you" at 90-100, so a
  table where everybody accuses everybody keeps every urgency at 95 all morning. The brief now says
  what the day is for; it does not say that a fourth round of the same question is low urgency.
  That is the obvious next lever and it costs tokens on ~70% of the day's calls, which is why
  nothing was put there this time (the brief already reaches that prompt).
- **A day already on disk keeps its old night** (section 17). The announcement is written at
  generation time, so a day 2 generated before this still reads "X was taken by the Toads in the
  night"; the brief is read at call time, so a *regenerated* day gets the new text and a played one
  keeps its own log. Regenerating the day is the only fix, exactly as after 3.1, 3.7, 5.9, 7.1,
  section 9 and section 12 point 4.
- **`mystery` is not on the forbidden list** (section 17), so a future prompt could reach for it
  without the genre check noticing. It is an ordinary English word for a teasing riddle and Molly's
  competition tease legitimately ends "the mystery is the point"; the judgement is recorded in the
  check's own comment, and the alternative was the exception list 5.8 bought its way out of.
- **The welcome and the choosing are still day 1 only** (section 17). The fixture is named in three
  authored texts, but only the brief and the envelope's line reach day 2 — which is where the
  effect was reported, and is why the brief carries the whole thing rather than leaning on the
  welcome.
- **`REMOVAL_NOTE` is now nine lines on the most expensive prompt there is** (section 17), on top
  of section 15's five-day notebook. If the input bill ever needs cutting, the two sentences added
  here are the cheapest thing to move onto `player-action.md` alone — at the cost of the
  metaprompt, which is where the decision to speak is made, not seeing them.
- **A season deleted in one tab comes back if the other is still generating it** (section 16).
  The tombstones only cover the tab that pressed Delete; a generating tab defers its re-read,
  keeps the season in memory, and its next `writeSeason` recreates the records and its next
  index write the row. This is the one thing the `.tab-notice` line exists to warn about, and
  closing it means tombstones in the **store** rather than in a tab — a `deleted/<id>` record
  every tab reads and honours, plus a rule for when one may be cleared, which is a second kind
  of shared state and a decision to put to Konrad.
- **Two tabs generating at once still lose a day list** (section 16). Only the **index** is
  merged; `writeSeason` still writes a season's whole day list from memory, so the last save
  decides it. The re-read makes that rare rather than impossible, and in precisely the wrong
  direction: a tab that is generating is the tab that will not re-read. Merging the season
  record the way the index is merged would mean deciding, per field, which tab is right about
  a cast and a day list — a much larger change than point 1.
- **A re-read is deferred for as long as a run is in flight** (section 16), which for a
  whole-day run is twenty minutes. The tab is exactly as stale as it was before this
  iteration, and the line says so ("This one is busy, so it will re-read as soon as it is
  not"). That is the price of never replacing a season object under a run, and it is the right
  way round.
- **Nothing re-reads the folder** (section 16). Point 1 covers both stores — the folder's index
  is merged too — but only the browser's own store is announced and re-read, so two tabs
  mirroring to one folder pick each other's seasons up on a reconnect and not before. The
  folder also has no transaction, so its index write is read-then-write with a real window in
  it.
- **`others` counts tabs that have spoken, not tabs that exist** (section 16). `hello`/`here`
  makes them find each other in practice and a `pagehide` `bye` takes a closed one off the
  list, but a tab killed without a `pagehide` — or one in a browser with no
  `BroadcastChannel` — is counted wrongly until this tab reloads. `describeTabs` says the
  no-channel case for *this* browser and cannot know about another one.
- **A remote removal is taken without a gate** (section 16), where removing a day locally
  needs 6.4's typed phrase. The argument is that the user already typed it, in their other
  tab, in this browser — and that keeping the season would resurrect it. It is still the one
  destructive thing a message can do.
- **An index row for a season whose records have gone is kept for ever** (section 16).
  `mergeIndex` runs inside a transaction and so cannot read records to check; `readAll` skips
  such a row, so it is invisible rather than harmful, but nothing sweeps it. Same family as
  "a store that has been reloaded from the folder leaves orphan records behind".
- **`catchUp()` re-reads every day log of every season** (section 16) — tens of megabytes on
  one click. Acceptable as an explicit act, and it is exactly why the *message* path is narrow
  instead.
- **The tab notice cannot be turned off**, like the title card, the boat card, the roster, the
  silence label and the thought cards before it.
- **On the seasons page the notice is below the fold** (section 16). It sits under the storage
  bar and the `.storage-room` line, which is where its register lives — measured in a
  screenshot at the owner's 1536 × 718 with one season, it starts at about 689px and its
  **Catch up** button is off screen until you scroll. Same shape as "the preset card pushes
  the Cast card below the fold" (section 11), and the half that matters while it matters is on
  the day view instead.
- **A notebook cut at the limit says nothing to anybody** (section 15 point 1). `setNotes`
  slices silently, as it always has; the model is told the number in the prompt, told the
  notebook is replaced whole, told the end is cut off, and told again in the schema
  description — and if it writes 6000 characters anyway the last thousand are simply gone.
  The lever not taken is a line in an invisible room (which the log panel does show under the
  hidden-rooms switch), and that is a new kind of entry for a thing no player did.
- **Nothing measures whether a model actually writes compactly** (section 15 point 1). The
  prompt argues the budget at length and drops nothing; whether the answers come back under
  the limit, and whether they carry what a player will want in four days, is prose that only
  a live run can say. Same standing gap as 2.24, 5.1, 5.2 and section 9.
- **A day already *generated* keeps its empty notebooks** (section 15 point 2), because the
  carry-over is applied when a day's log is created and that day's log exists. A day 2 made
  before this opened blank, and resuming or rewinding it deliberately keeps what its own log
  holds; regenerating it is the only fix, exactly as after 3.1, 3.7, 5.9, 7.1 and section 9. A
  day still *pending* on disk carries normally, because the previous day's log is right there.
  The **limit**, by contrast, needs no regeneration at all: it only bounds what is written
  next.
- **A removed player's notebook is carried for ever and never read again** (section 15 point
  2). Nothing filters it, deliberately — a removed player is never prompted, and
  `player.removed` is the *current* state `carriedNotes` exists not to read (`roleAt`'s trap).
  It costs at most one notebook per departed player per day, and it means the Players popup
  shows a dead player's last notes rather than a blank.
- **The notebook is the only thing that crosses a night** (section 15 point 2), and that is
  the point. A player's personal log is still day-scoped, so anything they did not write down
  is gone to them even though the whole transcript is still on disk — which is what makes the
  budget a real decision rather than a formality, and also means a model that never writes
  notes plays every day from scratch.
- **Only `player-action` explains the notebook**; the other seven prompts that read one say
  nothing about where it came from or that it has to last. Right (only that call can write
  one), but a reader of `player-intent` is looking at five days of notes with no idea they are
  not today's.
- **A day 1 already on disk has no preferences** (section 14 point 1), and nothing in the file
  could stand in for them: the answer is written at generation time, so an old day 1 draws the
  roster without the column. Regenerating the day is the only fix, exactly as after 5.4, 7.1,
  section 9 and section 12 point 4. The **Toads plate** needs no regeneration at all, because
  it comes off `mollys-mind`, which every day 1 has carried since the first commit — and
  neither does the **gate** (section 18 point 4), which is why a day generated with iteration
  61 shows the right value rather than none.
- **A preference is what a player *said*, and nothing measures whether it was true**
  (section 14 point 1). The prompt says it is not a promise and that nothing in the castle is
  decided by it; whether a model that answered `wants` then plays to be picked is prose. And
  nothing measures whether Molly *picked* differently for having heard it — she is shown the
  transcript, not the field, which is 7.1's own standing gap.
- **During the Interviews the roster names one player, where the strip named the cast**
  (section 18 point 3). That is the trade the point asks for and the row it draws is the
  player the camera is looking at — but the phase is half of day 1 and the overview of who
  wants what, which is what iteration 61 built, is only on screen at the choosing now.
  Bringing it back means a panel whose rows do not come off the labels, and that is the one
  thing a roster must not have (a hooded Toad would be named).
- **The preference cannot be turned off**, like the title card, the boat card, the roster it
  now rides, the silence label and the thought cards before it.
- **The roster's column is full at ten players** (section 18 point 3, then section 19 point 1).
  At 1536 × 760 the widest row fills all 288px of the 28% column at 10.81px (six players) and
  now **8.92px** (ten, with plates, the longest model name in the game and section 19's dot,
  which took 0.30px) — **0.92px above the 8px floor**, so the next thing anybody puts on a row
  reaches it. At the owner's 1536 × 718 the band still binds first and there are 13px of column
  left, which is why the dot cost that viewport nothing.
- **A row with no preference draws nothing where the strip drew a dash** (section 18 point 3).
  "Not asked yet" and "no preference" are still different states in the data and the second one
  says so in words, but the first is now silence rather than a mark — right for a list of one or
  two rows, and it does mean the choosing's roster has ten rows of which some are bare with
  nothing saying why.
- **A Frog's row says so in colour and not in words** (section 14 point 2, section 19 point 1).
  The dot now marks every row from the choosing on, green or red, so "a row with no plate is a
  Frog" is stated rather than inferred — but only by colour, which a colour-blind viewer cannot
  use. The `TOADS` plate is the worded half and exists only for Toads, on two phases.
- **An editor can cut the beats the column hangs on** (section 14). It is derived per beat, so
  a cut beat simply means the column is drawn on whatever beat the episode kept — the same
  standing limitation as every derived overlay, and much milder than a ceremony's, because
  every beat of those two phases carries it.
- **The gate is matched against her question's exact words** (section 18 point 4). `molly()`
  appends `INTERVIEW_QUESTIONS[n]` as its own `text`, so the match is exact rather than a
  parse — but **rewording either question orphans every day already on disk**, which would then
  show no preferences at all. Same standing condition as everything else read back off a log,
  and cheaper than a marker that reaches no old day.
- **A value given before she asks is kept on the log and never shown** (section 18 point 4).
  The field rides every answer, which is what makes it robust to a failed call, so the first
  answer of a visit carries a preference that is now read past. It is in the log panel under
  the hidden-rooms switch if anybody wants to know what somebody said before being asked.
- **Nothing measures whether half time makes the field work harder** (section 18 point 2).
  That her line lands once, where the arithmetic says, and reaches every later prompt of the
  day is asserted; whether a room that has been told gets on with it is prose, and only a live
  run can say. Same standing gap as 2.24, 5.4, section 9 and 13.2.
- **A competition that ends early never hears about its own clock** (section 18 point 2), and
  that is correct rather than a gap — she judges before she calls the time, so a field she has
  just declared finished has already left the loop. It does mean the line is not guaranteed to
  be said in any given competition.
- **An editor can cut the halfway line** (section 18 point 2). It is one visible beat like
  `SILENCE_NOTE` and `SILENCE_PLEA`; with no editor — the default — `uncutCut` keeps it. Cut, the
  field is still *asked* on the round it lands on, because the line goes into the log rather
  than into the episode — so unlike a ceremony's line, cutting it costs the viewer the moment
  and costs the players nothing.
- **A line can still be addressed to Molly while she is absent** (section 18 point 1).
  `applyAction` accepts `to: 'molly'` because `names.molly` always resolves, and that is left
  alone deliberately: refusing it would replace a line addressed to an absent host with a line
  addressed to the room, which is a worse record of what the model actually did. A dry run
  cannot produce the case — `fakeModel` never sets `to` — so whether the stated absence is
  enough is Konrad's live run to judge.
- **Her absence is stated and her *presence next door* is not** (section 18 point 1). During
  the Interviews a player waiting in the hall is told she is not there and cannot hear them,
  which is true, and nothing says she is in the next room seeing people one at a time — which
  the room watched happen and which the "called through to the chamber" lines say anyway.
- **A spoken line still frames only its addressee, not names it mentions** (section 12 point
  1) — **a question for Konrad.** The point's premise is half true today: 8.2's chip frames the
  person being *addressed*, and reading it the other way would mark mentioned names inside
  every speech bubble in the game. The card was chosen because it is HTML with real line
  boxes; a bubble lays its own text out by measuring characters in SVG, so `frameTo()` needs a
  mounted layout and a chip per mentioned word would be one rect per word per visible line.
  `mentionsOf` is pure and exported and would be re-used whole.
- **A sentence-initial common noun that is also somebody's name is still marked** (section 12
  point 1). The case guard cannot tell "Sage said nothing" from "Sage remarks are cheap" at
  the start of a sentence. Sentence position *is* on the token, so it could be used — but a
  name genuinely can open a sentence, which is the commonest way one is used, so the fix would
  cost more than the bug.
- **A multi-token name is never marked** (section 12 point 1), which today means only
  `Player 3` — right, because matching across spans would put the marking's box across a line
  break. A chosen name of two words would be missed too; nothing has produced one.
- **The card's title line is not marked** (section 12 point 1). "Showing the internal thoughts
  of Bramble" already says whose head it is, in the seat colour, under the frog (4.9).
- **The chip cannot be turned off**, like the title card, the boat card, the roster, the
  silence label and the thought cards before it.
- **The blink runs on the wall clock and so ignores the speed slider** (section 12 point 3),
  which is the trade for having no ticker — see "The silence label blinks". And
  `prefers-reduced-motion` is not honoured, here or anywhere else in this codebase: the
  karaoke, every ceremony and every entrance ignore it too. It would be one media query per
  animation and a decision about what a paused stage looks like.
- **Spacebar is the only key** (section 12 point 2). No `k`, no arrow keys — the point asks
  for one. `stepLine` and `goToScene` are the obvious next two and would want the same four
  guards. And Space on a focused button deliberately does nothing new (the browser clicks it),
  which does mean the shortcut appears not to work immediately after a mouse press on the
  transport.
- **A day already on disk has no plea** (section 12 point 4). Its legs ended on their second
  silence, and nothing in the log could stand in for a round that was never asked.
  Regenerating the day is the only fix, exactly as after 3.1, 3.7, 5.9, 7.1 and section 9.
- **An editor can cut the plea** (section 12 point 4), which leaves the viewer watching three
  identical empty charts with nothing between two of them. With no editor — the default —
  `uncutCut` keeps it. Same standing limitation as every ceremony line.
- **Only the Round Table gets a plea** (section 12 point 4). The competition is the longest
  loop in the day and falls silent the same way with Molly in the room — but the point names
  the Round Table, and "this is your one chance" is only true where a vote follows.
- **A leg is pleaded with once, ever, not once per opening silence** (section 12 point 4). A
  table that opens silent, is pleaded with, talks, and falls quiet again at round seven ends
  there. Same reading as section 9's `askedAgain` and for the same two reasons: "their only
  opportunity" is false of something that can happen twice, and it keeps the cost a number
  rather than a multiplier.
- **Nothing measures whether the plea works** (section 12 point 4). That her line reaches
  every waiting player's personal log and therefore every later prompt is asserted; whether a
  model that said "nothing to say" twice says something on the third ask is prose, and only a
  live run can say. Same standing gap as 2.24, 5.4 and section 9.
- **`tests/ui.html` mounts a dozen day views and never tears them down.** Found while writing
  section 12 point 2's teardown check: every one of them holds a live `keydown` listener on
  `document`, and before that iteration they held live timers. Nothing about the app is wrong —
  `app.js` always dispatches `view:teardown` before swapping — but it is why that check watches
  the playhead rather than `defaultPrevented`. Fixing it is a dozen `dispatchEvent` calls and a
  pass over what each block still reads afterwards.
- **A preset is a snapshot of the catalogue, taken once** (section 11). Every one of the
  twenty-one ids was resolved against the live list on the day it was written; a model
  retired tomorrow empties its seat, names itself in the note and is never substituted —
  which is right, but nothing re-resolves it and nobody is told until they open the form.
  `tests/index.html` asserts all of them are still served, so the suite is the thing that
  reports it, exactly as it already does for `DEFAULT_CAST_MODELS`.
- **Two production seats do not match the names `PROJECT.md` gives them** (section 11), and
  the file is deliberately not edited to agree: it is Konrad's. Seat 5's "Gemini 3.7" is
  `google/gemini-3.1-pro-preview` and seat 8's "Ox Alpha" is `qwen/qwen3.7-plus`; the reason
  for each is in `defaults.js` beside the id and in the section above. Same family as
  `PROJECT.md`'s own schedule still listing breakfast and the greeting as two phases (3.7) —
  the code follows the later word and reconciling the document is his.
- **A preset can only be applied while a season is being made** (section 11), which is what
  "during creating a new season" asks for. There is nothing on the season page that re-casts
  an existing season from a preset, and there could not be without deciding what it means for
  days already generated — the cast is keyed on `player.id` and every entry in every log is
  about those ids.
- **There is no "save this draft as a preset"** (section 11). Two authored line-ups is what
  the point asks for; a user-defined one is a third store to write, name and validate, and
  nobody has asked.
- **The preset card pushes the Cast card below the fold** (section 11). At the owner's
  1536 × 718 the form now shows the name, the presets and the top of Crew, so the pill and the
  episode estimate a preset moves are off screen until you scroll — the note in the preset's
  own card is the feedback you see without moving. The form has always been a scrolling
  document and any cast above about five scrolled anyway; the card was cut from three lines a
  button to two for this reason and there is nothing else cheap left to cut.
- **The confirmation says how many seats the user picked, not which** (section 11). It counts
  them off `autoFilled`, and naming them would mean listing up to forty seats in a `confirm`.
  Applying is also not undoable — the same standing position as 6.1's removal, one register
  down: the question is the whole of the safety, and keeping the previous draft somewhere as
  an undo buffer would be a second copy of the thing the user is still editing.
- **The thought card overflows its own `max-height` at the owner's viewport, and did before
  section 10 point 2 as well.** A long reflection with a face wants **315px** against a cap
  of 298 (317 before), so the emotion badge is drawn about 17px below the card's bottom
  border. It is legible and reads almost as a deliberate hanging badge, which is presumably
  why nobody has reported it. The levers are the 215px text window (four line boxes instead
  of five gives back 43px), the face row, or 4.9's identity row. `CLAUDE.md` said "within a
  few pixels of its own max-height" for three iterations; the slack is negative.
- **In a frame narrower than about 883px the card's title takes two lines** (section 10
  point 2). The card is `min(860px, 92%)`, so below that the measure drops under the 813px
  the bold line needs. The owner's frame is 1030px and a narrower one is a dragged log
  column. Same shape as 5.13's "narrower than about 780px the two cards touch"; making the
  title responsive would be a change to every card in the game.
- **Nothing measures whether the reply is a reply** (section 10 point 1). The prompt quotes
  her comment and asks for an answer to it; whether the model answers the question or
  changes the subject is prose. Same standing gap as 2.24, 5.1 and the rest of 7.1.
- **A day 1 already on disk has her comments unanswered** (section 10 point 1), because
  that is what its log says happened. Regenerating the day is the only fix, exactly as after
  3.1, 3.7, 5.9 and 7.1. **The card's title needs no regeneration at all**, by contrast — it
  is derived at render time, so every day on disk shows the new one on the next reload.
- **A visit is up to two lines longer and still cannot be resumed part-way** (7.1, section
  10 point 1). Ceremonies emit no action checkpoints, so the whole phase is replayed; the
  replay is marginally more expensive and no less correct.
- **The competition is the most expensive phase in the game by a long way** (section 8
  point 1, then 13.1), and at ten players it is **273 of day 1's 740 calls** — well over a
  third of the day, on one phase, where it was a quarter at three times the budget. That is
  what the point asks for and it is a *multiplier*, so the lever is the number in the field:
  a user who wants the old competition types 2 or 6 rather than 10. Nothing warns that the
  competition is charged five times; the generate dialog quotes the day as one bracket.
  Section 13 point 2's early exit is the only thing that can bring it in under that, and it
  is a model's judgement rather than a setting.
- **Five times the budget is five times the beats as well as the calls** (section 8 point 1,
  then 13.1). A six-player competition went from 19 visible beats to 46 and now to **73**, of
  a day-1 total of 250 — so the field is nearly three tenths of the episode, at the karaoke's
  pace. Whether a competition that long is *better* is a viewing question nobody has
  answered — the point is about how much happens on the field, and the speed slider scales
  the watching half of it.
- **Nothing measures whether Molly kept the rules out of her welcome** (section 8 point 3).
  Her task says not to explain the game and the seven lines say it for her, but whether the
  generated welcome still walks through the rules in its own words is prose — the same
  standing gap as 2.24, 5.1 and 7.1. And, 5.4's again: nothing measures whether a player
  played day 1 differently for having been told.
- **A day 1 already on disk has no welcome rules** (section 8 point 3), and nothing in the
  file could stand in for them — the same standing position as 5.4's statement and 7.1's
  Interviews. Regenerating the day is the only fix.
- **An editor can cut the welcome rules, and a half-cut set is worse than none** (section 8
  point 3). Seven visible beats like any others; with no editor — the default — `uncutCut`
  keeps them all. Same limitation as 5.4's five.
- **The welcome rules do not mention The Pond Shield** (section 8 point 3). It is a real rule
  and it was left out deliberately: Molly announces it at the competition when it is in play,
  the finder is told what it does when they find it, and putting it in the opening briefing
  would have every player hunting for something that may not be there. Konrad's call if it
  should be in.
- **Seven more lines enter every prompt of day 1** (section 8 point 3), about 190 words of
  them, on top of `closeFloor`'s nameless line per phase. Day logs are day-scoped, so this is
  day 1 only — which is exactly where the point wants it — but it is the largest single block
  of authored text any prompt in the game carries.
- **The addressee's frame never appears on a detached stage** (section 8 point 2). It is
  measured, so it needs a layout: the phase preview, `tests/index.html` and anything else
  that renders a scene without mounting it draws the run unframed. Right for all of those,
  and it does mean the frame is the one thing on this stage that cannot be checked from
  markup alone.
- **The run can in principle straddle the wrap, and nothing has ever drawn it** (section 8
  point 2). `wrap` breaks on whole words and the prefix is always at the start of a line, so
  it takes a chosen name of about 32 characters to split `→ Name:` across two lines. The code
  draws one rect per line for it; no test can produce the case with a realistic name.
- **The log row's `→ Corvin:` is not coloured** (section 8 point 2). The point names the
  message bubble and that is what changed; the log row now goes through the same `toPrefix`
  so the two cannot come to disagree about the wording, but the prefix there is still plain
  text. Colouring it is one line and one argument.
- **The Interviews are the longest phase in the day by a factor of five** (section 7 point 1),
  and at ten players they are **half of day 1** — 616s of 20.6 minutes, against 110s for the
  next longest. Two questions, up to three speeches and every player is the point's own shape,
  so this is Konrad's call rather than something to fix; the levers are dropping Molly's
  comment, dropping the second question, or the speed slider (4× puts it at 2m34s).
- **The camera cuts hall → chamber → hall → chamber, twice per player** (section 7 point 1).
  Structurally necessary — a shot is grouped by room and the chamber seats two — and not
  5.9's bug, which was two *ongoing* conversations interleaved; but it is twenty shots at ten
  players where every other phase is one to seven.
- **One visible line per player enters every waiting player's log** (section 7 point 1):
  "Bramble is called through to the chamber." The same kind of price `closeFloor`'s nameless
  line pays and rather more of it, and unlike that one it names somebody — though only that
  they were called, which the room watched happen.
- **Her interview questions and comments land in `hostLog`** (section 7 point 1), so the
  choosing's own host turn is handed twenty-odd extra lines on day 1. Harmless — the
  transcripts reach `chooseToads` by a different route — but her day-1 prompts are bigger.
- **A visit cannot be resumed part-way** (section 7 point 1). Ceremonies emit no action
  checkpoints, so the finest grain is the boundary before the phase and the whole of it is
  replayed: the same contract as a Round Table, and the only honest thing to do with half an
  interview.
- **An editor can cut the hall line a visit's shot boundary depends on** (section 7 point 1),
  in which case two visits merge into one shot and the whole cast is drawn round a two-seat
  table. Same standing limitation as every ceremony line, one step worse for the reason
  section 3 bug 4's is.
- **Nothing measures whether Molly kept her comment out of the way** (section 7 point 1). The
  prompt forbids a decision, an opinion and a speech, and `clampToSentence` holds the length;
  whether what survives is a nod or a verdict is prose. Same standing gap as 2.24 and 5.1. And
  nothing measures whether she *picked* differently for having read the transcripts, which is
  5.4's "nothing measures whether the rules were understood" again.
- **A day 1 already on disk has no Interviews** (section 7 point 1), and nothing in the file
  could stand in for them. Regenerating the day is the only fix, exactly as after 3.1, 3.7
  and 5.9.
- **`mollys-chamber` has not been asked to hold anything but two** (section 7 point 1). Its
  `anchors` degrade into a row rather than throwing, but nobody has looked at it and nothing
  in the game calls it with more than one player.
- **The stage frame wastes about 40% of its width, in every room** (5.5). It is roughly 3:1
  (1030 × 330 at the owner's viewport) and `renderScene` fits the viewBox to the **floor
  grid**, which projects to 2:1 — so the height always binds and every scene is letterboxed
  left and right. Fitting the frame to the scene's *contents* instead, and letting the floor's
  two empty corners run off the edges, measures about **+26%** of scale in a twenty-player
  hall and something in every other room. It is the single biggest lever left on how large
  anything on this stage is drawn, and it rezooms every scene in the game, so it wants an
  iteration and a decision rather than a corner of one.
- **Twenty players are small, and that is the frame rather than the hall** (5.5). 23px of frog
  against 40px for a cast of six. Everything is legible and nothing overlaps or is clipped —
  which the old hall could not say — but it is a wide shot of a long table and reads like one.
- **Nothing caps a side of the breakfast table at ten** (5.5). `MAX_SEATS` allows forty and
  `hallPlan(40)` obligingly builds a twenty-a-side table in a fifty-four-tile hall. It
  degrades smoothly rather than breaking, but nobody has looked at it; a third row is the
  answer if it ever matters.
- **The far row is drawn over the table rather than cut off by it** (5.5). Their feet clear
  the tabletop's far edge, so it reads as standing behind it, which is what a room with no
  chairs can say. Sitting *at* a table wants chairs, and chairs want a primitive and a
  painter's-order argument of their own.
- **The other rooms have not been asked to hold twenty** (5.5). The Round Table's ring, the
  Chimney Room's ring and the boats were sized for a cast of six or so, and 4.2 already
  records that four boats clear each other by 2.4px. The point was about the breakfast table.
- **Molly has no name tag on stage.** `MOLLY` in `stage.js` carries `name`, not `label`, so
  `frogLabel` draws an empty string for her. Pre-dates 5.5 and nobody had noticed, because she
  used to stand alone at the back; at the head of a table of twenty it is more obvious.
- **The team badge cannot be turned off** (5.12), and does not ride `state.showInvisible` the
  way the Players popup's role does. It shows the viewer something the players do not know,
  which is what the whole card already does — but a preference for it is the owner's decision
  rather than an implementation one.
- **Nothing measures whether the rules were understood** (5.4). They are said, they are in
  every personal log from that evening, and the removal half is repeated privately in every
  brief — but whether a model plays differently for having been told is prose. Same standing
  gap as "nothing measures whether Molly kept the morning short" (2.24).
- **An editor can cut the rules statement, and a half-cut one is worse than none** (5.4). Five
  visible beats like any others; with no editor — the default — `uncutCut` keeps them all, and
  with one a model may drop some, which says the rules *wrong* rather than not at all. Same
  standing limitation as every ceremony line, one step worse for the reason section 3 bug 4's
  is.
- **A day 1 already on disk has no rules statement** (5.4), and unlike section 3 bug 4 there is
  no earlier line meaning the same thing to fall back to. Regenerating the day is the only fix.
- **The statement is day 1 only** (5.4), which is what "after Molly selects the first Toads"
  asks for. The point also says "repeated every episode", which is read as *the same words
  every season* — which is what a static text is. Read the other way it would be a phase that
  recites the rules every morning, which nobody asked for.
- **Nothing makes a model say something short** (5.2, revised). The clamp that used to try
  was removed for cutting mid-phrase more often than it fell back to a sentence, so a
  reflection is now exactly as long as the model made it and the card scrolls. Unmeasured:
  whether the strengthened prompt actually shortens the answers, which only a live run can
  say. `because` — the metaprompt's private reason, the third thing that reaches an
  inner-thought card — was never clamped and still is not.
- **A title card cannot be turned off** (5.1). Nine of them a day at 5.2 seconds is about
  forty-five seconds of episode, on top of the three reasoning cards each floor loop plays
  (5.10). There is no preference for it, for
  the same reason there is none for the thought cards: that is the owner's decision, and the
  speed slider already scales all of it.
- **A day 2 generated before 3.7 gets no card on its breakfast** (5.1). Its header names the
  phase id `breakfast`, which the schedule no longer has, and a card names a phase — guessing
  a title from the phases either side would put the wrong words on screen in 52px type.
  Nothing in the file could say otherwise, exactly as with a checkpoint written before
  `phaseId` existed. Every other day already on disk *does* show the card, because everything
  but Molly's line comes off the schedule and the log.
- **Molly wears the same face on every title card** (5.1). `TITLE_SCHEMA` asks for a line and
  no emotion, so the card draws her `HOST_APPEARANCE` — which reads as character rather than
  as a mood, since she is the one figure allowed a permanent expression. An emotion field
  would be one enum, as 2.38 showed, and it would need somewhere on the card to draw it.
- **She is drawn standing, not walking on** (5.1). What is animated is the veil, the title
  rising and Molly fading up under it — a CSS entrance, which is what having no ticker buys. A
  figure that walks into frame would need a position, a ticker and view state, which is the
  ceremony machinery this deliberately is not.
- **Nothing measures whether the title line was catchy** (5.1). `clampToSentence` holds its
  *length*; whether the sentence is nonchalant, or about the right thing, is prose — the same
  standing gap as "nothing measures whether Molly kept the morning short" (2.24).
- **`tests/ui.html` will not run under a large `--virtual-time-budget`.** At 200000 and above
  it dumps nothing at all and reports `NO TITLE`; at the default 90000 it passes. So the suite
  needs two invocations — `sh run-tests.sh` at the default, and `TT_BUDGET=200000 sh
  run-tests.sh sim` — until `run-tests.sh` learns a per-page budget.
- **The season-length estimate takes a player count, not a season** (6.2). It answers "how
  long will a season of ten be?", so nothing compares a running season's days against it and
  a live cast — dealt roles, real removals — cannot be handed to it. That would be a second
  function seeding the walk from `livingToads`/`livingFrogs` rather than from `toadCountFor`.
- **The estimate models only the shortest season** (6.2). "The Toads win" is what the point
  asks for, so the walk never lets the Frogs vote out a Toad; the longest season is the
  mirror of it and is a second number nobody asked for. **The Pond Shield is not in it
  either** — it blocks one Toads Meeting removal, so a season where it is found and used runs
  a day longer, and whether Molly hides one at all is a decision a model makes on a morning
  that does not exist yet.
- **Shrinking the cast is a refusal, not an offer** (6.2). Going from twelve assigned seats to
  six means pressing ✕ six times. The alternative — drop from the end and name what was
  dropped — was rejected because a model in a seat is the user's own configuration; if it
  becomes annoying, the honest version is a confirmation naming the seats, never a silent
  truncation. And `MAX_SEATS` is enforced by the field alone: `createSeason` will still make
  a season of any size from a draft built some other way, and nothing has measured what a
  cast of forty does to the isometric rooms or the Round Table's ring.
- **Only the last day can be taken back, one at a time** (6.1). Removing day 5 then day 4
  then day 3 works and is the way to walk a season backwards; there is no "remove days 3-5"
  and no removal of a day in the middle, because the rollback target is the *previous* day's
  checkpoint and a gap in the day list has no meaning. That is what the point asks for.
- **A day generated before checkpoints existed cannot be removed from above** (6.1). If
  day N-1 carries no `checkpoint`, `removeLastDay` refuses and says so; regenerating that
  day gives it one. Nothing in the file could say otherwise, exactly as with a checkpoint
  written before `phaseId` existed.
- **A removal is not undoable** (6.1). The confirmation is the whole of the safety, the way
  2.16's `confirmDiscardDay` is; keeping the day's two files somewhere as an undo buffer
  would be a second, silent copy of the largest thing the app writes.
- **`disconnectFolder` can race a drain in flight** (pre-dates 6.1, and its day-removal
  queue inherits it). It nulls `folder` and clears the queues while `drain` may be inside
  an `await`, so the next write in that batch logs "could not write to the folder". Caught,
  not fatal, and it costs at most the writes the user just asked to stop.
- **The ending card is authored, not asked of Molly** (2.40). Two templates keyed on the day
  number and on `winner(season)`, and no model call. Asking her was rejected for one reason
  that is not cost: **she knows what is in the envelope**, so her prompt would have to be
  either starved of the day she just hosted or trusted not to say the name, and a schema
  description is a request rather than a guarantee. **5.1 is the other half of that sentence
  and it went the other way**: she *does* say the line over every phase's title card, because
  none of those lines has a secret in it — and the way it stays that way is the same lever,
  applied at the prompt rather than at the call: she is told the hour, the phase and the room
  and nothing else at all.
- **The stair overlaps the caption.** The caption owns the bottom-left corner of every frame
  and the flight runs from the top of the frame to the bottom through it, so the two cross.
  Both are legible (the caption carries a text shadow) and the card has the right half to
  itself, but moving the axis further right to clear the caption would push the card off the
  frame.
- **The ending is a still frame after three turns.** `stairEnd()` is `STAIR_TURNS`, and the
  ticker stops there — on the frame it started from, since `t = 3` lands on `stepPhase` zero.
  Keeping a timer alive for ever on a screen nobody is watching is worse than a still frame,
  and the beat can always be stepped onto again.
- **The stair does not know which day it is.** `detail.ending` carries the day number and the
  winner and the card prints them, but the drawing is the same every night: no lamp lit per
  removal, nothing that counts the season down. Anything of that kind would be state on the
  ending rather than a template.
- **Fifteen seconds is a long hold at five props** (4.6), and it does read as one: nothing
  else on the stage moves while the field names itself, so the only thing changing is one
  short name sliding along the row. It is the point's own number and it stands; three or
  four props is the common case, and the speed slider covers the rest (4× puts the whole
  five-prop sequence at 3.75s). If it ever wants shortening the lever is `LABEL_MS`.
- **A prop with nothing drawn for it still stretches the beat** (4.6). `maxEnd` is
  `detail.placed.length`, but `fieldScene` walks only the labels the stage actually drew —
  a focused item nobody is carrying — so a rewind onto the lay-out line with props already
  in hands holds longer than it names anything. A bound that depended on the built scene is
  the thing `maxEnd` exists to avoid, and `robesScene`/`sealingScene` have the same shape.
- **Nothing labels a prop when it is picked up** (4.6). The point is about the field at the
  beginning of the competition; a `pick_up` beat focuses its own item and draws that one
  label exactly as it always did — and since 4.6a it gets no ring either, for the same
  reason: the ring belongs to the naming sequence, not to a label.
- **The label runs across the bottom of its own ring** (4.6a). The circle is centred on the
  prop and the name sits 16 units under the prop's feet, so the ring's lower arc passes
  behind the text. It stays readable because the label already carries a dark
  `paint-order: stroke` halo; the levers not taken were moving the label down while a ring is
  up (a layout that changes under the viewer) and shrinking the ring past what contains the
  banner.
- **One radius for twelve glyphs, so a small prop gets a roomy ring** (4.6a). The key and the
  torch reach 20 and 18 units against the banner's 21.6, so their rings have a few units more
  air in them. A radius per kind is the fix and it is a second catalogue beside `itemShapes`;
  measuring the drawing instead needs a layout, which `paintField` does not have.
- **Nothing rings a prop the stage did not draw** (4.6a). The ring follows the label, and
  `fieldScene` walks only the labels `renderScene` actually drew — so on a rewind onto the
  lay-out line with a prop already in somebody's hands, that prop is neither named nor
  circled. Same shape as the bound above it.
  label exactly as it always did.
- **An editor can cut the header a title card hangs on** (5.1), and that beat is worse than
  the rest: the header is what the *robes* hang on too, so cutting it in the Toads Meeting
  loses the card and the hooded still together. Same standing limitation, one step worse for
  the same reason section 3 bug 4's is.
- **An editor can cut any ceremony animation's line** (2.36, 2.37, 2.39, 2.40, 4.6). With no
  editor — the default for a new season — `uncutCut` keeps every visible beat and all four
  always play; a season with one hands the phase to a model that may drop the walk, the
  arrival, the sealing or the ending line like any other, and each moment then reads as it did
  before. The ending is the worst case, because its phase writes *only* that line: cut, the
  whole screen is missing rather than a moment of it. Protecting
  particular lines from the cut would be a new rule about what an editor is for.
- **An animation's position is view state, not day state** (2.36–2.40, 4.6). Reloading
  mid-beat starts it again from frame one. Putting `state.animT` on the day would be storing
  presentation in the episode.
- **The robed reveal is a cross-fade, not a hood coming off a visible frog** (2.37). The frog
  is at opacity 0 while hooded, so the face arrives *with* the hood going back rather than
  being uncovered by it. That is the price of the anonymity guarantee living on opacity
  rather than on geometry, and it is the right price — a literal uncovering needs a robe that
  contains a frog at every build, which is the thing that failed twice.
- **A hooded figure has no shadow of its own** (2.37). The frog's shadow ellipse is inside
  the node whose opacity goes to 0, so a robe floats very slightly. It does not read at the
  scale a figure is drawn.
- **A day already on disk keeps its hood** (section 3 bug 4, reopened and closed). It did
  spoil its own reveal for five iterations — the marker is written at generation time, so a
  night generated before it had none — and `robesFor` now falls back to a bounded forward
  look for the arrival, which every day has carried since 2.37. See the rule under
  **Simulation**. What is left is the case with nothing recorded to look for at all: a night
  generated before **2.37**, which has no arrival line either, still plays as it did.
- **Only the Toads Meeting's header is marked.** It is a `phase.id === 'toads-meeting'`
  conditional on the one header the engine writes, so any future phase that opens on
  something the room must not see yet needs its own clause. A general "hide the cast until
  the phase's first line" would be a rule about what a header is, which it is not: a header
  documents the room as a structure (1.15) and that is all.
- **With an editor, the header can outlive the arrival it brackets** (section 3 bug 4). A
  season with one hands the phase to a model that may drop the arrival line and keep the
  header, and the shot is then an empty chamber followed by three seated Toads appearing
  from nowhere. Without an editor — the default — `uncutCut` keeps both. Same standing
  limitation as every other ceremony line, one step worse because two beats now depend on
  each other.
- **The head in her hood carries no name** (section 3 bug 5). She is not an occupant in
  either scene, so there is no `.iso-label` for her and nothing draws one; she is recognised
  by her face, which is what `HOST_BROW` and `HOST_EYES` are for. A name tag would be a node
  the two paint functions own and remove, for a figure the caption already names.
- **The robe's *body* is still a tub** (5.3). The point was the head opening, and the cowl is
  a cowl now — but below the collar it is the same trapezoid with a rim curve across the top
  and two sleeve arcs inside it, and at stage scale that is what a tub looks like. The levers
  are a mantle falling over the shoulder seam, or a hem that breaks rather than curving in one
  arc; both change the silhouette rather than the opening, which is a decision to put to
  Konrad.
- **The gather line did not survive** (5.3). One stroke creasing the crown was drawn and
  removed: at 1.1 width and half opacity it is invisible at stage scale, and a stroke nobody
  can see is noise in a file where every path is measured. What carries "cloth" at this size
  is the brim's doubled edge.
- **`ROBE_TOP` has 5.4 units of margin left** (5.3). The cowl reaches 50 where the tallest
  frog reaches 44.6, and the check is `-ROBE_TOP > FROG_RISE * frogScale({build: MAX_BUILD})`
  — so a taller build in the catalogue, or a bigger `FROG_RISE`, would fail it rather than
  silently drawing a frog through the hood. That is the right failure and it is also a
  narrower margin than the 13 the cone had.
- **Molly's hooded frame is right for the first time, and nothing draws it** (5.3). Both her
  robes pose `hood: 1`, so the head fade only ever runs at its end point. If a future scene
  ever poses her hood up or part-way, that is where to look first.
- **The sealing does not name who writes** (2.39). The point does not say, and choosing a
  scribe by anything about a player would be reading a seat, so the sheet simply appears on
  the table with the writing going onto it.
- **A scripted day never goes quiet on its own.** `INTENT_URGENCIES` is a cycle with one zero
  in eight, so a whole round of stand-in answers cannot come back empty, and adding a second
  zero to the cycle would move every call count in the suite. Since section 9 there is an
  instrument instead — `setFakeSilence(predicate)`, null by default — and four pages use it:
  `sim.html` and `game.html` drive whole silent days, `estimate.html` checks a silent day
  against the ceiling. What is still hand-built rather than generated is the *presentation*:
  the quiet chart and the label live on fixtures in `tests/index.html` and `tests/ui.html`,
  because those are claims about what the stage draws.
- **A day already on disk has no second poll** (section 9). Its legs ended on their first
  silence, and nothing in the log could stand in for a round that was never asked.
  Regenerating the day is the only fix, exactly as after 3.1, 3.7, 5.9 and 7.1.
- **An editor can cut the announcement** (section 9), which leaves the viewer watching two
  identical empty charts with nothing between them and no label on either — the marker on the
  first round survives, but the beat its chart was up for is gone. With no editor, the
  default, `uncutCut` keeps it. Same standing limitation as every ceremony line.
- **Nothing measures whether being told actually changes an answer** (section 9). That the
  silence reaches every waiting player's personal log is asserted; whether a model that said
  "nothing to say" says something else when asked again is prose, and only a live run can say.
  Same standing gap as 2.24 and 5.4.
- **A leg is asked again once, ever, not once per silence** (section 9). A phase that falls
  quiet at round two, is answered, and falls quiet again at round seven ends there. That is
  the reading of "one last time"; the alternative is one line in `engine.js` and a **doubled**
  ceiling in `floorCost`, because a silence somebody breaks is the designed happy path rather
  than a rare one.
- **The announcement is the same sentence every time** (section 9). `SILENCE_NOTE` is a
  constant, like `TOAD_RULES` and `endingText()` — a model call on a beat that exists to save
  the phase would be a third thing to pay for, and there is nothing for it to be about. A room
  that goes quiet three times in a day hears the same words three times.
- **A round that gives the floor to somebody who then walks out counts as "somebody acted"**
  (section 9). `roundOutcome` reads `floor.length`, not the actions that completed, and the
  engine `continue`s past a player who left the room — so such a round resets nothing and ends
  nothing, and the leg goes round again on the budget it has not spent. Pre-existing shape,
  unchanged.
- **The label cannot be turned off**, like the title card, the boat card, the roster and the
  thought cards before it.
- **A scripted round is not a real one, and card counts differ because of it** (5.10). The
  same cycle gave a ten-player round *two* floor winners where Konrad's real cast gave it
  four — so the bug he reported as six boxes measured as four on a dry run. The mechanism was
  identical; only the number was not. Do not read a card count, or anything else that depends
  on how many players want to act at once, off a dry run without saying it is one.
- **Nine phases of cards is a lot of screen time** (2.41, cut back by 5.10). Every floor loop
  plays three cards — the one who took the floor, and the two who were asked — each read out
  word by word, and the arrival plays three per boat. There is no "skip thoughts" preference
  — that is the owner's decision, not an implementation one — and the karaoke speed slider
  already scales all of it.
- **The opening card is the *first* round's, not the loudest round's** (5.10). "When the
  first intent test is done" is what the point says, so a phase whose opening round was tepid
  and whose fourth was furious shows the tepid one.
- **A winner who walks out of the room before their turn shows no card** (5.10). The engine
  skips that slot, so the line the card would hang on never exists and no later line
  substitutes for it. Falling through to the second-loudest speaker would put a card about a
  line the viewer never heard.
- **2.49's totals are per *leg*, not per room** (5.9 closed most of this, 5.10 the rest of
  what could be closed). One closing line is written per leg, in that leg's first room, so in
  the boats — the one phase with more than one leg — each boat closes on its own two
  thoughts, and since 5.10 its closing line *shows* only its own two rather than every boat's.
  What is left is a phase whose single leg really does hold two rooms: the morning chats span
  the hall and the quiet corner, and a frog who wandered to the corner can still appear on a
  card shown over the hall. The opening card is picked across the round for that reason —
  narrowing it per room would let such a phase show four cards.
- **A card can cover the caption.** It is centred in the frame and a four-line reflection
  reaches over the bottom-left corner. Nothing is lost — the caption says where and when,
  and neither changes while a card is up — but they overlap.
- **An editor can cut the line either card hangs on** (2.42, 2.49), exactly as it can cut the
  choosing's walk line. With no editor — the default — `uncutCut` keeps every visible beat.
- **A passing feeling's words never reach the screen** (2.50). Only the emotion is drawn, as
  the point asks, so the sentence a model wrote sits in the log panel under the hidden-rooms
  switch. Asking for it is what makes the answer a feeling rather than a pick from a list of
  twelve; showing it would be a card, which is the one thing the point rules out.
- **The badge is the standalone emotion bubble, so it inherits both of its habits** (2.50).
  The emotion's *name* reaches ~90 user units to its left (2.18) and can cross a neighbouring
  frog's name tag, and the badge sits 78px above its owner's anchor — which in a seated ring
  is roughly where the frog behind-left stands. The seat colour disambiguates and it has read
  this way for every `emote` beat since 1.16, but at the choosing it happens six times in one
  lap.
- **The round of feelings is one `Promise.all`**, so nothing is on screen while six calls are
  outstanding — the same gap as a floor round, and the first badge cannot appear until the
  whole round is back.
- **`PASS_ARC` is one number for every cast size** (2.50). Nine frogs get the same 1.7s window
  as five, packed into the same lap; and the two seats beside the gap she sets off from have
  their windows clipped by `FIRST_LAP` (about 6% at a cast of six). Sizing the arc per cast
  would make `passAt` depend on the room's population.
- **A day saved before 2.50 replays with an empty first lap.** `choosingFor` finds no
  `passing` entries and `walkFrame` draws no faces, so the walk is exactly what 2.36 built.
  Nothing in the file could say otherwise; it is tested as a case rather than left to chance.
- **`PROJECT.md`'s own schedule section still lists breakfast and the greeting as two
  phases** (3.7). Its "Game plan" numbers them 1 and 2, at 08:00 and 09:00; section 3 point 7
  says they are the same meeting, and the code follows the bug report because it is the later
  word. Reconciling the two is Konrad's, not something to do quietly on his behalf.
- **A day already on disk keeps the day it was generated with** (3.7). A day 2 made before
  this has both meetings in it and two good mornings, because that is what its log says
  happened; a mid-phase checkpoint saying `breakfast` no longer resolves by id and comes
  back by index instead — which happens to land on the merged phase, but by arithmetic
  rather than by name. Regenerating the day is the only real fix, exactly as after 3.1.
- **The stage still over-draws anybody who leaves a *room* mid-shot** (3.1). A shot's cast
  is a union of audiences, so a frog who walks from the hall to the nook halfway through the
  morning chats is drawn in the hall for the whole shot as well as in the nook. The
  consistency test is about removals, not moves, and deliberately excludes it: narrowing the
  cast per beat rather than per shot changes what a scene is.
- **A day already on disk keeps the old order** (3.1). A day 2 generated before this reveals
  the night at the greeting and has the taken player in its breakfast shots, because that is
  what its log says happened. Regenerating the day is the only fix, exactly as with a
  checkpoint written before `phaseId` existed.
- **Two frogs facing each other on a bench still overlap** (4.2). They sit 46.5px apart on
  screen against a 61px frog, which is below CLAUDE.md's own 2.6-tile rule. 4.2 made the boat
  hold them; sitting them further apart widens everything that has to contain them, and the
  point was about the boat.
- **Four boats now clear each other by 2.4px, where they used to have 17** (4.2). The river's
  screen area holds about four hulls of this size and no more, so a cast of 21 would overlap
  — in the phase *preview* only, since a played arrival shot draws one boat.
- **`TOUCH_RISE` tracks the build, not the brow.** A `bare`-browed frog is touched with
  about five pixels to spare where a `ridge`-browed one of the same size is touched exactly.
  Closing that means a height per brow id, for five pixels.
- **A twenty-player roster is not a roster** (section 7 point 3). The band between the top of
  the frame and the caption is about 100px at the owner's viewport, so ten names and a count is
  the most that fits; the ten it keeps are the first ten seats, and there is no reading of
  "seat order" that makes the eleventh player less worth naming. The real fix is more frame —
  the standing "the stage frame wastes about 40% of its width" (5.5).
- **The roster lags the robed arrival's last fifth** (section 7 point 3). `paint` moves nodes
  without re-rendering, so once the hoods are back the names are on the stage and the roster is
  not, until the next beat. It errs the safe way; closing it would mean re-reading the labels
  from inside `paint`.
- **The roster is not on the pre-generation phase preview**, because that stage has no shot and
  no labels. Right (nobody has a name yet), but the one screen where you might check the
  line-up does not show it; the Cast panel on the season page is where that lives.
- **A player who has not chosen a name yet is listed by seat** (section 7 point 3). During the
  arrival the roster reads "Player 3 is GPT-5" until they introduce themselves — `nameOf`'s
  answer everywhere else in the player, and 5.13's "a list of Player 6" objection one beat
  later.
- **Molly is on no roster.** The point asks for players and she has no seat colour to be
  "properly colored" in; `HOST_COLOR` is already outside the player palette, so adding her is
  one line and one argument.
- **The roster cannot be turned off**, like the title card, the boat card and the thought cards
  before it.
- **The floor chart shares the frame with the speech bubble.** That is what 2.33 asks for
  ("for now"), and at the owner's viewport the two are cleanly separated — bubbles upper
  middle, chart lower right. At `MAX_CHART_ROWS` (nine) the panel is about 300px tall and
  starts to reach back into the bubble band; a cast that big would want two columns or a
  shorter row.
- **The ballot's width cannot grow, and that is Molly** (5.7). She stands at the ring's
  `gapTop`, which projects to the top of the frame and right of centre, so her box lands
  within a pixel of the panel's left edge — measured across a whole Round Table. Anything
  wider needs her out of that corner, which means moving where the host stands in a ring, or
  the panel somewhere the reveal is not looking.
- **The floor chart's note is clamped to two lines too** (5.7). It was clamped for the
  ballot's sake — a tie between eight candidates names all eight — and the rule is on
  `.stage-chart-note`, so a floor round where four frogs tie loses the tail of its sentence.
  The bars still say it; a rule per chart would be two places to keep in step for one
  sentence.
- **`MAX_CHART_ROWS` does not apply to the ballot.** The floor chart slices at nine; the
  tally maps every candidate, because dropping one would be dropping a vote the room heard.
  A cast big enough to spread its votes over more than nine names would overflow the frame.
- **The arrival is not cheaper, only better ordered** (5.9). Splitting a phase into legs
  splits its rounds too, so the metaprompt count is invariant — see "Cost". A genuinely
  cheaper arrival would mean asking fewer people, not asking them in a different order.
- **A day already on disk keeps the old interleaving** (5.9). An arrival generated before
  this cuts between the boats every round, because that is what its log says happened; the
  legs are a fact about how a phase is *run*, and nothing in the file could stand in for one.
  Regenerating day 1 is the only fix, exactly as after 3.1 and 3.7.
- **A boat can be given nought actions** (5.9). At a budget smaller than the number of boats
  the last ones get no floor loop at all: their passengers introduce themselves, the boat
  closes, and the shot moves on. That is the right answer against a floor of one — which
  would spend more than the budget — but it does mean a very small `actionsPerPhase` now
  silences a whole boat rather than thinning every boat equally.
- **A boat's card can be cut by an editor** (5.13). It hangs on the first *kept* beat of the
  boat only when that is also the first *logged* one; a season with an editor can drop the
  opening line of boat two's leg, and the lookup then correctly says the camera has been here
  already. Same standing limitation as every derived overlay — and with an editor a whole
  boat's shot can disappear from the episode, card and all.
- **A day generated before 5.9 gets one card per boat and no more** (5.13). Its boats
  interleave, so the camera cuts back and forth without a card; the legs are a fact about how
  a phase is *run* and nothing in the log can stand in for one. Regenerating day 1 is the only
  fix.
- **In a frame narrower than about 780px the two cards touch** (5.13). The phase card's type
  is in `rem` and centred, so its title is 374px wide in any frame, while the boat card takes
  a share of the left band: 54px apart at the owner's 1030px frame, 9px of overlap at 764px.
  Making the phase card's title responsive is a change to every phase in the game.
- **The boat card names the boat, not who is in it** (5.13). It lands on the beat where the
  first passenger is introducing themselves, so nobody in the boat has a name yet.
- **The Toads Meeting is not charted.** Their picks are logged as plain speech with no
  `detail.vote`, so there is nothing to accumulate — and it is a sealed decision the room
  never hears, which is a different thing from a vote read out loud.
- **A line mid-action still rewinds to the boundary before it.** 2.12 keeps the selected
  line when a snapshot sits exactly after it; otherwise the nearest restart point is
  earlier and the few beats above are remade too. The dialog says so, but a finer grain
  would need a checkpoint per *entry* rather than per action. 3.8 does **not** change this
  — it moves the playhead onto whatever the rewind kept, which in that case is a line or two
  above the one picked. The two look the same from the sofa and are different things.
- **A paused long speech shows only its first two lines.** The karaoke makes the whole line
  readable *while playing*; stopped on a line longer than the window, the rest is in the
  log panel rather than on the stage. Growing the bubble when paused would change the
  stage's zoom mid-scene, so it was left alone. Same for the act variant (2.29), and the
  same for a long thought on a card since it gained a window of its own (section 3, bug 2)
  — paused, it shows the five lines the highlight is in rather than the whole thought.
- **Play at the very end of a day waits before it stops.** Playback that runs out of episode
  stops where it stopped (2.41's rule, and section 3 bug 6's fix); press Play again and,
  since `play()` now resumes rather than restarts (section 3, bug 3), there is nothing left
  to read out, so the transport holds `MIN_BEAT_MS` and then stops again. It used to re-read
  the last line instead. Making it rewind to the start of the last beat would be `play()`
  moving the playhead, which is the thing that caused the bug.
- **A wide speech bubble can hang about 36px past the viewBox.** The frame is fitted from
  occupant positions and `BUBBLE_HEADROOM`, not from the bubble node, so a wide line over a
  frog near an edge is clipped. Measured across a whole day; pre-existing, and the act
  variant does not add to it. Fitting the viewBox to bubble extents would rezoom every
  scene that has ever had a wide line in it.
- **An import is one season, and it always makes a new one** (6.7). There is no "update the
  season this file came from", because knowing which season that is means trusting the id in
  the file, and acting on that trust means overwriting days — the one thing this feature must
  never be able to do. Merging two copies afterwards is `removeLastDay` and a re-import, by
  hand. There is also no whole-archive export: a single file of every season is tens of
  megabytes and is not something anybody wants back.
- **A season file carries the day logs whole, prompts included** (6.7). It is exactly what
  the folder writes, so a ten-player season is tens of megabytes and there is no pruning
  option. `JSON.stringify` on the largest one measured 58ms, so it does not freeze the page
  — but a *worker* is the lever if a season ever gets big enough that it does.
- **Nothing verifies a file against the season it came from** (6.7). An import that lands a
  season whose `player.id`s collide with another season's is harmless (ids are scoped by
  `getSeason`), but a hand-edited file whose log names players its cast does not have will
  import happily and render as `Player {seat}` gaps. The guard is the format stamp and the
  cast check, which is the same depth `usableSeasons` goes to.
- **The download itself has no automated check** (6.7). `downloadSeason` is an object URL on
  a temporary `<a download>` and headless Chrome will not save a file; the Blob's *contents*
  are asserted through the pure functions and the round trip through `memoryStore()`, and
  the click was verified by hand in a real browser.
- **A store that has been reloaded from the folder leaves orphan records behind.**
  `reloadFolder()` discards seasons the folder does not have, and the index it rewrites stops
  listing them — which is the only thing `readAll` follows, so they are invisible — but their
  records stay in IndexedDB taking up room. Sweeping keys the index does not name would be
  the fix, and it has to be a sweep rather than a removal at drop time, because "the folder
  does not have it" is not the same as "delete it".
- **Chrome refused persistent storage, and the app cannot argue** (6.5). `persist()` returns
  false in a fresh profile: Chrome grants it on *site engagement* — bookmarked, high
  engagement, installed, or notifications allowed — and a dev-server origin visited a handful
  of times has none. So the honest state on this machine is "best-effort, and the line says
  so"; a folder on disk is the copy the browser cannot touch, which is what the wording
  points at. Asking again would be the loop 6.5 forbids, so nothing retries.
- **The estimate does not know a folder is connected** (6.6). It reports the browser's own
  store, which is right — that is the store with a quota — but a user mirroring everything to
  disk reads the same warning as one who is not, and their exposure is quite different. The
  advice names the folder as the fix, which is the most that can be said without
  `describeStorage` taking a second argument about a thing it has no business knowing.
- **Only the seasons page says how full the store is** (6.6). The day view has no line, so
  a run that fills the last of the quota over three hours of generating says nothing until
  the write actually fails and 6.3's card appears — which is the "after, not before" this
  point exists to fix, still true for the one screen where it costs most. Putting the line
  on the day view would be a fourth thing on a control bar that is a fixed 66px and does not
  wrap; putting it in the fault card would make a warning look like a failure.
- **`day.checkpoints` grows with the day, and section 15 made the notebooks the biggest
  thing in it.** One snapshot per action, each carrying the cast, occupancy, **notes** and
  items. This bullet said "a few KB each, a couple of hundred KB over a day" for a dozen
  iterations; measured at 10 players and 10 actions a phase it is 212 KB with the stand-in's
  near-empty notes, **1.30 MB** with every notebook carried and held at the old 1000-character
  limit, and **5.70 MB** at 5000 — 39% of a 14.79 MB day, and `oneActionCp` went 1.3 KB →
  51.4 KB because a carried notebook makes the day's *first* snapshot as heavy as its last.
  **Thinning was considered in section 15 and deliberately not done.** The lever CLAUDE.md
  has always named — keep every action in the last phase, every fifth before that — would
  leave about 30 of the 110 snapshots and take roughly 4.1 MB off that worst case, and it
  buys that by spending 2.2's finest restart grain, which is a feature Konrad asked for, on
  storage IndexedDB has (the 5 MB `localStorage` budget that lost a day is gone since 6.3,
  and 6.5/6.6 now report how full the store is). The worst case is also a worst case: every
  player rewriting a maximal notebook on every one of 110 turns. At a plausible 1500
  characters the day is 8.36 MB with 1.85 MB of snapshots, against 7.55/1.30 at the old limit.
  Written only at phase boundaries either way, so the write *frequency* is unchanged.
- **Streaming is per line now, except through a metaprompt round.** The floor loop acts one
  frog at a time and drains after each, so the log and the episode both move per line. The
  gap that remains is the round itself: everyone is asked at once, and nothing reaches the
  screen while that batch is outstanding. The transport line names the model it is waiting
  on, so a round of six is still one long wait. **2.33 softens it rather than fixing it**:
  the wait is unchanged — it is one `Promise.all` — but what lands afterwards is now the
  whole round on a chart, who wanted the floor and by how much, instead of one line with no
  context. Actually closing the gap would mean streaming the metaprompts as they return,
  which would have to be an incomplete chart that fills in.
- **A competition is still not a task with a state machine, and section 13 point 2 leans on
  that rather than fixing it.** Players pick things up, put them down and use them, and it is
  all logged — but nothing checks whether the rope actually got round the post, so the game
  is still won by talking about it. 2.31 did not change that: Molly *judges* the result from
  what the log says happened, which is a reading of the talk. **What has changed is the
  consequence.** The point asks the phase to end "when players met the victory conditions",
  and there are none, so the phase now ends on that same reading of the talk taken once a
  round — which means **a room that convincingly says it has finished has finished**, and the
  thing standing between a group and an early exit is a prompt that tells her talking about a
  thing is not doing it. A real state machine would make the question a measurement instead;
  it would also be the largest single change anybody has made to this simulation, and
  `done_when` — a criterion a model wrote about a field that does not exist yet — is the
  nearest thing to a specification the game has.
- **`done_when` is a sentence, not a condition** (section 13 point 2). The prompt asks for
  something she "could walk out and check", and nothing checks that it is: a model that
  answers "when they have worked well together" gets a finish line that can never be
  measured, only felt. The lever is the prompt, and a model that fails it fails softly — the
  phase then runs to its budget, which is what it did before.
- **Nothing measures whether she stops it at the right moment** (section 13 point 2). That
  she is asked, that she is asked about the field and not about the Shield, and that the
  phase really stops on her word are all asserted; whether a real model says `true` too early
  (a group that declared victory), too late (never at all, and every competition runs to five
  times the budget), or at the moment the task was actually done is prose. Same standing gap
  as 2.24, 5.1, 5.4 and section 9 — and here it is the gap that decides whether point 1 was
  affordable.
- **A judged verdict lands in `hostLog`**, so her own later prompts carry every "not yet" she
  wrote — about two dozen short lines on a five-times competition. `mollys-mind` is her
  notebook and that is where a note about the field belongs, so this is the right room; but
  it does mean her competition-result and Round Table prompts are bigger, the same standing
  cost as "her interview questions and comments land in `hostLog`" (7.1). No player can read
  any of it.
- **The room is not told that the phase ended early** (section 13 point 2). `closeFloor`
  writes its ordinary closing line and Molly announces the result at 11:30 as usual, so from
  the sofa a field that finished in nine rounds and one that ran out of clock look the same.
  She told them the limit and that she might call it sooner (point 3), which is the most that
  is said; a visible "that is it, well done" line would be more text in every later prompt
  and the result phase is already the beat that exists to say it.
- **A resumed competition is judged again from scratch** (section 13 point 2). `judgedAt` is
  not read back off the log (see the section above for why), so a mid-phase resume asks her
  once about a field she may already have judged — one call, and one duplicate line in an
  invisible room. And a phase that *ended* early leaves an action checkpoint short of its
  budget, so resuming from it re-asks and may run the field on: the same contract as
  "replaying the phase re-judges the result" (2.31).
- **The early exit cannot be reached in a dry run** (section 13 point 2), so every measured
  number in this file is a competition that spent its whole budget. What an early exit is
  actually worth — how often a real cast finishes, and how many rounds early — is the one
  figure here that only a live run can produce. `setFakeTaskDone` walks the path; it cannot
  tell you how often a model would take it.
- **An editor can cut nothing about it, which is the one place a ceremony line's standing
  limitation does not apply** (section 13 point 2): the judgement is in an invisible room and
  the exit is a `break`, so a cut changes what the viewer sees of the competition and never
  how long it was.
- **Item state during replay is reconstructed from the log**, beat by beat, from the
  `placed`, `itemMove` and `itemMoves` payloads on entries. Exact, but an episode whose log
  was pruned would lose the field.
- **Two more pairs of faces are near-collisions** (4.13). `happy` and `relieved` are two
  closed-eye arcs over a smile whose only structural difference is the curvature — arcs up
  against arcs down — with `relieved`'s breath-dash the one mark present in one and absent in
  the other; `smug` and `suspicious` are both flat lines over small pupils, separated by a
  lopsided smile against a straight mouth. Looked at, reported, and left alone: one face was in
  scope to change. Either would be fixed the same way `sad` was — mark the strokes that carry
  the signal and check their direction, never the markup.
- **Most ceremonies still have no faces.** The vote, the exit statement and the Toads'
  decision are among the most charged moments of the day and none of them carries an emotion
  — each needs its own schema field (see
  `.claude/iterations/05-faces-and-shorter-logs.md`). 2.38's first-night reaction is the
  first one that does have a face, and it cost one enum, so the rest are cheap too.
- **Nothing measures whether Molly kept the morning short.** `shortTease()` clamps the
  *hint*; the greeting itself is prose and could still ramble. A word cap on her turn was
  rejected — cutting a host mid-sentence is worse than a long greeting.
- **The call info disappears below about 440px of stage.** The divider allows that width;
  the owner's 1536px window never reaches it.
- **The escalation ladder has never met a real provider** (2.35). Every rung is exercised
  against a stubbed `fetch` — the request bodies are asserted to differ, the salvage is
  asserted on four shapes of wrapped answer — but whether
  `provider: {require_parameters: true}` finds a provider for the models in the owner's
  cast, and whether a real `json_object` answer honours the prompt-level key list, only a
  live call can say. The escape hatch for being starved of providers exists precisely
  because that is the untested half. Nor do we yet know *what* the failing model actually
  said: the evidence was being discarded, and this is also the instrument that will tell
  us. If it turns out to be a refusal rather than a fence, the fix is a prompt.

### A beat carries no `detail` — read the log

`toBeat()` in `engine.js` copies a fixed set of fields onto an episode beat and deliberately
**not** `detail`: an episode would otherwise carry every prompt and response in the day.
So anything in the player that decides *how a beat behaves* has to look the entry up in
`state.entries`, the way `itemsUpTo()` and every ceremony's `for()` — `choosingFor`,
`robesFor`, `sealingFor`, `endingFor` — already do. That is why the registry's contract takes
`(entries, entryId)` and not a beat.

This is written down because it cost the choosing's walk. `beatDuration` tested
`beat?.detail?.walk` to decide whether to hold the beat open for Molly's two circuits —
undefined on every beat that has ever existed, so the hold never once fired, the walk fell
back to `MIN_BEAT_MS` and was cut at three seconds, a sixth of the way round the table.
The comment above it claimed to be preventing exactly that. It goes through
`choosingFor(state.entries, beat.id)` now, which is also the predicate the *stage* uses, so
the hold and the animation cannot disagree again. `tests/index.html` asserts `toBeat` drops
`detail`, which is the trap rather than the symptom.

The walk is then held to **`walkEnd`**: the later of two full laps and the last hand coming
off the last Toad. Both conditions matter — a chosen seat close to the gap she sets off
from is touched at `when` approaching 1, and half that arc falls past the lap, so a cast of
eight overruns by 82ms and a cast of six by nothing at all. `walkPose` clamps at one
lap-pair, so those frames hold her still at the gap rather than walking a third circuit.

Keep event generation and scene presentation separate: an episode is "day events" *plus*
"how they are presented on camera."
