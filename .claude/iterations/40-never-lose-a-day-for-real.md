# Iteration 40 — Never lose a day, for real

**Points covered:** `PROJECT.md` section 6 (Improve the management) points **3** and **4**.

> **3.** Do not store seasons and day logs in localStorage - a single 5MB key is not enough.
> One day of a 10 player season is already about 3MB on its own, and a failed write is only a
> console line, so a day can be lost without anything saying so. Move persistence to a store
> with no such limit, and bring the existing seasons across.
>
> **4.** Removing a day must be hard to do by accident. It sits next to "Start day N" behind one
> confirm, and I cleared day 1 of "Game of 10 Players" with it - the log was gone and the
> players lost their chosen names. Move it away from the primary action and make confirming it a
> deliberate act.

**Both points come from a day that was actually lost**, and neither is polish. No folder was
connected, so day 1 lived only in `localStorage`; the rollback overwrote it and a reload did not
bring it back.

## Built

```
src/storage/state.js   NEW. idbStore(name) — the folder's own read/write/remove/removeTree/
                       list interface over IndexedDB; importLegacyState(store, {readLegacy});
                       usableSeasons(raw), keysUnder, namesIn; LEGACY_KEY
src/store.js           createMirror(store, where) — one write queue per store, replacing the
                       single folder queue and persistLocal(); ready(), useStateStore(store),
                       flushSaves(), saveStatus(), onSaveError(), retrySave(),
                       migrationStatus(), STORE_OPEN_TIMEOUT_MS, storeGeneration
src/app.js             `await ready()` before the first mount
src/views/day.js       renderSaveFault() — the banner over the player, and its onSaveError
                       subscription, torn down with the view
src/views/seasons.js   saveFault(rerender) — the same news on the seasons page
src/views/season.js    openRemovalDialog(); removalPhrase(day), phraseMatches(day, typed);
                       the `<details class="day-takeback">` the button moved into
assets/styles.css      .day-takeback, .confirm-phrase(-line), .save-fault; .day-actions
                       loses its `> .btn-danger` rule
tests/live-store.html  NEW, and not in run-tests.sh — real IndexedDB, by hand
tests/index.html       +33 checks — the import in five shapes, the phrase, the boot
tests/ui.html          +23 checks — the gate, and the banner
tests/storage.html     +19 checks — a 30MB day, a store that refuses, a store that hangs
tests/README.md        the seventh page, and why it cannot be in the suite
```

Checks: **1532 → 1590**, all six pages green, plus **18** live checks that `run-tests.sh`
cannot run.

## Point 3 — the store is a store now, not a key

The old shape was one `localStorage` key holding every season and every day of each:

```js
localStorage.setItem(STORAGE_KEY, JSON.stringify(state));   // the WHOLE archive
catch (err) { console.error('[store] could not save state', err); }
```

Both halves of that line were the bug. The budget is about 5MB for the *whole* key and a
10-player day measured 2.88MB on its own; and when the budget was reached the throw was caught,
logged, and nothing on screen said anything.

**The new store is IndexedDB behind the interface `vault.js` already writes to.** That is the
whole design and it is why the diff is smaller than the point sounds: `directoryStore()` and
`memoryStore()` are read / write / remove / removeTree / list over slash-separated paths, so
`idbStore()` is a third one, with those paths as keys, and `writeSeason`, `readAll`,
`removeSeason` and `removeDay` needed no change at all. The layout on disk is now the layout in
the browser:

```
index.json                        every season, by id
seasons/<id>/season.json          the cast, the crew, the outcome
seasons/<id>/day-1.episode.json   scenes, status, the checkpoint
seasons/<id>/day-1.log.json       entries, notes, occupancy, items
```

**A day is one record.** That is not tidiness, it is the write cost: `saveDayProgress` runs at
every phase boundary, and rewriting the whole archive each time is what a single key forced.
Records hold the objects themselves rather than JSON text — IndexedDB structured-clones on
`put`, which is the same snapshot `JSON.stringify` gave without building a 30MB string on the
main thread first.

### The synchronous API did not move

`getSeasons()`, `getSeason()` and `getDay()` still read an in-memory `state`. Reading is what
became asynchronous, so `store.js` exports `ready()` and `app.js` awaits it once, before the
first mount, the way it already calls `reconnectFolder()`.

### One queue per store, not one shared

The old `drain()` was the folder's, guarded by `if (!folder) return`. Sharing it between two
stores would let a folder that has gone away swallow the writes meant for the browser's own —
which is the exact shape of failure this point is about. So `createMirror(store, where)` owns a
`dirty` map, a `removals` set, a `dayRemovals` list, an `indexDirty` flag and an `error`;
`mirrors()` is the list of them, `persist()` marks all of them, and each drains alone.
`tests/storage.html` breaks the folder and asserts the browser's own store still has the season.

### A failed write reaches the screen

`saveStatus()` returns `{ok, faults}` where a fault is `{where, message}` — "this browser" or
"the folder Seasons/" — and `onSaveError(listener)` fires when a store starts or stops failing,
never on an ordinary save. The day view subscribes and draws a `.save-fault` card **above** the
error card: a call that failed costs one line, a save that failed costs the day. It is not
dismissible, it says what is at stake ("Everything generated since is still on this screen and
nowhere else"), and its one button is `retrySave()`, which queues everything again. The seasons
page draws the same news beside the storage bar.

`notifyFaults()` calls its listeners through a `try`, the same rule as `createSession` guarding
`onEvent`: a view that throws while drawing the bad news must not become the next fault or take
the write queue down with it.

### Bringing the seasons across, once

`importLegacyState(store, {readLegacy})` runs on the first boot and never again. The stamp is
**the presence of the index record, not an empty season list** — a user who deleted their last
season has an index listing none, and re-importing over that would resurrect exactly what they
threw away. So the index is written on the first boot whatever happened, including when there
was nothing to import and when what was there could not be parsed: one stamp, one import, for
ever.

`localStorage` is **read once and then left alone**. Nothing writes `treacheroustoads.state.v1`
again, and nothing deletes it: it is the only backup of anything created before this iteration.
`treacheroustoads.prefs.v1` stays where it was, unchanged — it is small, and it is how one
browser looks rather than what happened in the game.

Tested in five shapes, four of them named in the brief: an empty store, a store that has been
written before, a malformed value, a `readLegacy` that throws, and a value that parses but is
not a season list. Plus `usableSeasons`, which skips a season with no id or no day list rather
than letting one broken record take the migration down — the same reading `readAll` takes of a
season whose files have gone missing. Every one of those checks also asserts the `localStorage`
value is byte-identical afterwards to what it was when the page loaded.

## Where the plan was wrong

### 1. IndexedDB does not work in the headless Chrome the suite runs in

This is the big one, and it changed the shape of the iteration.

`indexedDB.open()` in `--headless=new --dump-dom` Chrome on this machine fires **neither
`onsuccess` nor `onerror`, ever**. Nor does `navigator.storage.getDirectory()` (OPFS), nor
`caches.open()` — everything behind the quota manager hangs, while `localStorage` works fine.
Tried and ruled out: old headless, no `--disable-gpu`, `--no-sandbox`,
`--disable-features=StorageServiceOutOfProcess`, no `--virtual-time-budget` at all, and a warm
profile reused across runs. Every combination hangs.

Two consequences.

**The app needs a deadline, and it is a real fix rather than a test workaround.**
`STORE_OPEN_TIMEOUT_MS` (5s) is the same rule as `CALL_TIMEOUT_MS` in `llm.js`, for the same
reason: an `open()` blocked by another tab holding an upgrade does not fail, it never returns —
and `ready()` is awaited before the first view, so without a deadline the app mounts *nothing at
all*, for ever. With it, a store that cannot be reached is a fault on screen with a Try again
button. That is strictly better than what a working headless IndexedDB would have let us ship.

**The suite can prove the pipeline but not the capacity.** The three pages that touch `store.js`
take a `memoryStore()` through the new `useStateStore()` seam, which is also what stops one test
page's seasons reaching another's — or the browser's real ones. So the 10MB round-trip in
`tests/storage.html` proves that nothing in the path truncates or chokes on a day that size and
that a day is one record; it proves nothing about IndexedDB's own limits. The check beside it
does that job honestly instead: it asserts `localStorage.setItem` **throws** on the same payload,
which is the whole reason for the iteration, stated as a fact rather than a claim.

`tests/live-store.html` is what closes the gap: 18 checks against a real IndexedDB, opened by
hand in a real browser, reporting through its `<title>`, on the page, and via a request to
`/LIVE-RESULT/…` that the dev server writes to its access log — the only channel out of a
headful window with no extension attached. It is documented in `tests/README.md` and in
CLAUDE.md as the page to open after touching `storage/state.js`.

### 2. Two temporal dead zones, found by two different things

`boot()` is called at module load and its body runs synchronously as far as its first `await`.
A `const` declared below that call is in its temporal dead zone when the body reads it — so
`STORE_OPEN_TIMEOUT_MS`, and later `storeGeneration`, each threw a `ReferenceError` out of the
open. The store then reported itself broken **instantly**, with the wrong reason, looking exactly
like a store that is not there.

The first one was invisible to the whole suite — every store page swaps in a `memoryStore()`
immediately after boot, which cleared the fault before any check could see it — and was caught
only by dumping the real `index.html` headlessly and reading the console. The second was caught
by the check written for the first:

```js
check('booting never fails on the module rather than on the store',
  afterBoot.faults.every((f) => !/ReferenceError|is not a function|undefined/.test(f.message)));
```

That is the right shape for this, because it is true in both environments: headless will fail the
open on the deadline and a real browser will not fail it at all, but neither may fail *in the
module*. `boot()` also catches now, so a future one is a FAIL rather than a dead page.
`boot()`'s call moved to the bottom of its section, with a comment saying why.

### 3. `useStateStore` must not wait for the boot

The first version had it `await booted` to avoid a slow boot landing on top of the store a test
page had just adopted. That cost every store page five seconds of the deadline it was about to
make irrelevant, and pushed `tests/ui.html` past its budget. `storeGeneration` is the fix — every
`openPrimary` takes a number and checks it after each `await`, so a superseded open touches
nothing — and it turns out to be a correctness property worth having anyway: reconnecting a
folder, or a store swapped for any reason, cannot be overwritten by an open still in flight.

### 4. The plan's "at minimum a dialog whose default action is cancel"

Taken as the floor rather than the answer. See below.

## Point 4 — the gate, not the operation

`removeLastDay` did not change. Iteration 33's property test proves the rollback is exact, and it
is still green. What changed is what stands in front of it, and it had to satisfy all three of
2.16's lessons at once.

**Not on the primary row.** `.day-actions` now holds only "Start day N" (or the winner banner, or
the note). The button moved into a `<details class="day-takeback">` below it, closed, summarised
"Take a day back…", with a paragraph inside saying what a removal undoes and that there is no
copy anywhere else. `tests/ui.html` asserts there is no `.day-actions .btn-danger` and that
nothing on that row says "Remove".

**Agreeing is typed.** A `confirm` is one Enter key, and one Enter key is what happened. The
button opens a `.modal` instead, and the destructive button in it stays `disabled` until
`removalPhrase(day)` — `remove day 2` — is in the field. Five things make that a gate rather than
a speed bump:

- **The phrase names the day.** The words that remove day 2 will not remove day 1, so a stale
  dialog, or muscle memory from the last removal, does not work. Checked.
- **Cancel is the button styled `btn-primary`.** The destructive one is secondary and red at
  rest, which is 2.16's other lesson.
- **There is no `<form>`**, so no button is the browser's default and Enter does nothing.
  Escape and the backdrop close.
- **The button re-checks the phrase in its own handler** rather than trusting its `disabled`
  attribute — the same reasoning as `applyAction` refusing a `talk` the schema already excluded.
  `tests/ui.html` clicks it while disabled, with the wrong text typed, and asserts nothing moved.
- **`removalPhrase` and `phraseMatches` are pure and exported**, so the matching is arithmetic in
  `tests/index.html` rather than something only a dialog can answer. Case and stray spaces are
  forgiven; the words are not.

**It says what goes.** `removalWarning()` is unchanged — it was already right, and it is still
the single source of the wording. Its first paragraph becomes the dialog's `<h2>` rather than
being written a second time and drifting: "Remove day 2 from Game of 10 Players?", then "640 log
line(s) and 1 scene(s) are deleted for good.", then what the season rolls back to, or for day 1
that the cast lose the names they chose.

Iteration 33's own `tests/ui.html` checks are all still there, driven through the new gate: the
control is absent on a non-last day, exactly one day is removable, it looks destructive at rest,
and a refused confirmation — now Cancel rather than `confirm` returning false — leaves the day,
its log and its removals exactly where they were.

## The largest day round-tripped

**30.2MB**, six thousand five hundred entries each carrying a prompt and a response, which is
the shape of a real day log where the weight is on the call-log entries.

| | |
|---|---|
| through `idbStore` directly, real IndexedDB | written in **113ms**, read back identical |
| through `store.js` — `saveDayProgress` + `flushSaves` | **171ms**, clean, and `readAll` gives the whole day back |
| the same payload into `localStorage` | throws |

That is ten times the entire old budget, in a fifth of a second, for one day of one season.

## Left out

- **When the `localStorage` copy should be deleted.** Not yet, and not by the app. It is the only
  backup of anything created before this iteration; it costs about 5MB of a browser profile; and
  it is the thing that would be reached for if the import ever turns out to have lost something.
  The honest trigger is Konrad's, not the code's: once he has opened the app, seen his seasons,
  and connected a folder — so there are two live copies — the key is dead weight and can go from
  DevTools in one line. A version of the app that deleted it automatically would be deciding on
  his behalf that the migration worked, which is exactly the confidence this iteration has not
  earned. If it is ever automated, the trigger should be a *successful folder connect*, not a
  successful boot.
- **No fallback when IndexedDB cannot be opened.** The app runs, the seasons stay in memory for
  the session, and the banner says nothing is being saved. Falling back to `localStorage` was
  considered and rejected: it would reintroduce the silent 5MB ceiling under a different name,
  which is the bug. Loud is the specification.
- **`reloadFolder()` leaves orphan records.** Seasons it drops stop being listed in the index —
  which is the only thing `readAll` follows, so they are invisible — but their records stay in
  IndexedDB. A sweep of keys the index does not name is the fix; deleting at drop time is not,
  because "the folder does not have it" is not the same as "delete it".
- **Nothing warns before the store is full.** IndexedDB's quota is a share of free disk rather
  than 5MB, so it is a long way off, but when it arrives the only signal is the fault banner
  after the fact. `navigator.storage.estimate()` would say so in advance, and
  `navigator.storage.persist()` would ask the browser not to evict the seasons under pressure.
  Neither is here.
- **`retrySave()` rewrites everything for the failing store**, rather than only what it missed.
  A failed pump drops the entries it had already taken off the queue, so there is no accurate
  "what was missed" to re-queue; writing it all again is correct and is a button a person
  presses, not a loop.
- **The disclosure does not remember being open.** A re-render — toggling Reveal roles, or a
  removal completing — closes it again. Closed-by-default after a removal is right; closed after
  a roles toggle is a small annoyance, and a module-level `Set` like `rolesShown` would fix it.
- **The removal is still not offered from inside the day view**, and still cannot be undone.
  Both are iteration 33's decisions and both still hold.
- **`day.checkpoints` still grows with the day.** 6.3 removes the reason it was urgent — there is
  no 5MB cliff to fall off any more — but a day file is still bigger than it needs to be.
- **The migration has never met a real user's `localStorage`.** It has met five synthetic shapes
  and a real IndexedDB, which is as far as it can be taken without Konrad's own data. The first
  boot after this lands is the real test, and the reason the old key is still there.
