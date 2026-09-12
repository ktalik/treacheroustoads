# Iteration 63 — Two tabs must not lose a season

**Points covered:** `PROJECT.md` section 16 — the whole section.

> I want to generate one season in one tab while watching another season in a second tab, on the
> same server. […] index.json is rewritten whole from whichever tab writes it, and a tab loads
> the season list once at boot and never looks again. […]
>
> **1.** A tab must not be able to drop a season it does not know about. Before writing the
> index, read what is in the database and merge, rather than replacing it with what this tab
> happens to remember.
>
> **2.** Tell the tabs about each other. When one tab writes, the others should find out and
> re-read, so a day generated in one tab shows up in the other without a manual reload, and so
> two tabs stop drifting apart in the first place.
>
> **3.** Whatever is left that two tabs still cannot do safely, say so in the UI rather than
> leaving it to be discovered.

Read the section from `PROJECT.md` — its opening paragraph states the mechanism and is part of
the point.

**This is persistence, which is where the one genuinely lost day in this project came from.**
Read `CLAUDE.md`'s whole Persistence section before touching anything, and take the order below:
**point 1 first, alone, committed** — it is the one that closes the hole and it is worth having
even if the rest proves awkward.

---

## A note on this plan

**Everything below that is not a file path or a quoted line of existing code is a hypothesis.**
These plans have been wrong repeatedly and in one repeating way: confident assertions from
reading rather than from running. **Contradicting this plan is a success.** Carry a **"Where the
plan was wrong"** section in the record.

---

## What is there now

- **`writeIndex(store, seasons)`** in `src/storage/vault.js:90` writes `index.json` whole: a
  `{id, name, createdAt, days}` row per season, from the array it is handed.
- **`persist()`'s `pump()`** in `src/store.js:133` calls it as
  `await writeIndex(store, state.seasons)` — *this tab's* in-memory list.
- **`state` is loaded once**, by `boot()` → `readAll(store)`, and never re-read. There is **no
  `BroadcastChannel` and no `storage` listener anywhere in `src/`** — checked.
- **`readAll`** (`vault.js:124`) follows the index and nothing else: `const ids =
  index?.seasons?.map(e => e.id)`. A season whose row is missing is invisible, records intact.
- **Seven exported functions set `index: true`**: `createSeason`, `importSeasonFile`,
  `duplicateSeason`, `addNextDay`, `removeLastDay`, `updateSeason` (which is how a rename lands)
  and `deleteSeason`.
- **There are two mirrors**, `primaryMirror` (IndexedDB) and `folderMirror`, each with its own
  queue — and `writeIndex` is called for each. Two tabs mirroring to one folder have the same
  problem there, so a fix that only covers IndexedDB is half a fix.

---

## Point 1 — merge, and the trap is deletion

A naive union of "what is stored" with "what this tab remembers" **makes deleting a season
impossible**: the row this tab dropped on purpose comes straight back from the store. So the
merge has to distinguish two things that look identical from the writer's side:

- **a season this tab has never heard of** — keep it, untouched;
- **a season this tab deliberately removed** — drop it.

The information already exists: `persist()`'s closure has `removals`, a Set of ids from
`deleteSeason`. Whatever shape you choose, the removal has to reach the merge, and the check
worth writing is the pair — *a foreign season survives* **and** *a deleted season stays deleted*.
Either alone can pass while the other rots.

Two more cases to decide rather than discover:

- **A row this tab knows, with different contents.** `addNextDay` bumps `days`; a rename changes
  `name`. This tab's own row should win for a season it holds — it has the season record in hand
  — but say so, and say what happens to a row that is newer in the store because the *other* tab
  just added a day to a season *this* tab also has. That is the real conflict and a merge on id
  alone quietly picks a winner.
- **An index that is absent or unreadable.** `importLegacyState` leans on *the presence of the
  index* as its "have I ever booted?" flag — read that paragraph in `CLAUDE.md` before changing
  anything about how the index is written, because writing it at a different moment could
  re-run, or never run, a one-time migration.

### Atomicity, which read-then-write does not give you

Two tabs can interleave between the read and the write. The window is small but the fix is
available: `state.js` already has `transact(db, mode, fn)`, so a get-then-put **inside one
`readwrite` transaction** is genuinely atomic for IndexedDB.

That means a new primitive on the store interface — `read/write/remove/removeTree/list` is
implemented **three times** (`idbStore`, the folder store, `memoryStore`), and `CLAUDE.md` is
clear that the shared interface is what lets `vault.js` write into either without knowing which.
So either all three learn it, or the index write goes through a path that degrades: transactional
where the store offers it, read-then-write where it does not. Decide, and say which; do not add a
method to one implementation and leave `vault.js` guessing.

---

## Point 2 — telling the tabs, and the hazard is a tab mid-generation

`BroadcastChannel` is available in both Chrome and Firefox and needs no permission. The shape is
a message after a successful `pump()`, and a listener that re-reads.

**The hazard the plan is most confident about: a re-read must not replace `state` under a tab
that is generating.** A session holds a day and `saveDayProgress` writes into the season object
`getSeason` returns; swapping the whole of `state` mid-day means the writes and the log can end
up pointing at different objects. Three candidate rules, and this wants thought rather than a
coin toss:

- **An idle tab re-reads; a generating tab defers** until the day finishes.
- **Every tab merges only what it does not have**, never replacing a season it holds.
- **The tab is told, and tells the user**, re-reading only on their say-so.

`subscribe()` already exists in `store.js` for notifying views, so whatever lands should go
through it rather than growing a second notification path.

Two smaller things: a message must carry enough to be useful but nothing large (an id and what
changed, never a day log); and a tab must ignore its own messages, which `BroadcastChannel` does
not do for you if the same page both posts and listens — actually it does not deliver to the
posting context, but **verify that rather than trusting this sentence.**

---

## Point 3 — say what is still unsafe

Whatever the remainder is, it goes on screen. `saveStatus()`/`onSaveError()` and the seasons
page's `.storage-room` line are the existing shapes for "the store has something to tell you";
6.5's register is the one to copy — *a refused persistence request is information, not a fault* —
so this is a line, not the non-dismissible `.save-fault` card. Do not raise `setFault` for it.

---

## How to test two tabs in one page

**`store.js` is a module singleton**, so a second "tab" cannot be instantiated. The way round it
is better than a mock: `useStateStore(store)` injects the store, so a test can **write a foreign
index and season directly into the injected `memoryStore()` behind the app's back** — that *is*
the other tab — then make the app perform an index write and assert the foreign season is still
listed and still readable. The same trick covers the deletion case from the other side.

`tests/storage.html` is where this belongs; it already drives the whole save/reload/resume path
over `memoryStore()` and has `useFolderStore`/`useStateStore` for exactly this kind of
substitution.

**A real `BroadcastChannel` and a real IndexedDB transaction cannot be exercised in the suite.**
`--virtual-time-budget` breaks IndexedDB outright — `open()` fires neither callback — which is
why `tests/live-store.html` exists and why `STORE_OPEN_TIMEOUT_MS` exists at all. Anything that
depends on a real transaction or a real channel goes there, and `sh run-live-store.sh` runs it
headlessly with no window. Note that page is **not** part of routine verification and is exactly
the page to run after touching `storage/state.js` or the persistence half of `store.js` — which
this iteration does.

---

## What must not break

- **The suite stays green**, six pages, **2571 checks or more** — check master when you branch.
- **`sh run-live-store.sh` passes**, and its numbers get quoted in the record.
- **A single tab behaves exactly as it does today.** Every existing storage check should pass
  untouched; if one has to change, that is a signal worth explaining rather than an edit.
- **`importLegacyState` still runs exactly once, ever**, and still keys off the presence of the
  index rather than an empty season list.
- **No live generation, ever.**
- **Nothing in `PROJECT.md` gets renumbered.** Mark the section `[DONE]` in place.
