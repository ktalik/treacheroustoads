# Persistence

> Moved verbatim from `CLAUDE.md`, now `AGENTS.md` (source line ranges: 2483-2860). Section numbers such as "2.33" or "section 9" cite `PROJECT.md`; "above"/"below" may point into another file in this folder — see the index in `AGENTS.md`.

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

**The seventh page covers the file round trip too** (6.7). Run `tests/live-store.html` —
`sh run-live-store.sh`, see "It is virtual time, not headlessness" above — after touching
`storage/transfer.js` as well as `storage/state.js` or the persistence half of `store.js`. Since
6.7 it times the file round trip: 30.2MB out in 58ms, parsed back in 23ms, imported in 22ms.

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
- **A day a night won is inverted the same way** (section 21). The finale makes its removal
  and the winner at the end of the day that sealed the name instead of at a breakfast after it,
  so both land on day N rather than N+1 — and day N-1's checkpoint predates both, so nothing
  needed to change. `tests/storage.html` plays seven-player seasons until one's day 2 really
  ends on the finale, and asserts that removing it gives back the season day 1 left: the
  leaver in the game again, no winner. Six players, the smallest cast whose day 2 reaches a
  decisive night without a Shield (two and two after the vote, two and one at night).
- **…and so is a day the Round Table won** (section 21 point 3, iteration 73). It skips its
  evening and meeting, so its `overnight` is still the name day 2's breakfast opened (no meeting
  replaced it) and its last checkpoint is the ending's, past the end of the day; neither needed a
  change to `removeLastDay`. `tests/storage.html` rolls five-player seasons until one's day 2
  ended at the table and asserts the same property: the vote's loser back in the game, no
  winner, and day 2 open again.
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


