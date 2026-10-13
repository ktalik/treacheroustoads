# Iteration 63 — Two tabs must not lose a season

**Points covered:** `PROJECT.md` section 16, all three points. Marked `[DONE]`.

> index.json is rewritten whole from whichever tab writes it, and a tab loads the season list
> once at boot and never looks again. […] The records stay in the database; nothing reads
> them, because the index is the only list there is.

---

## What landed

Four commits, in this order.

1. **`Section 16 point 1: the index is merged, not replaced`** — the hole, closed. It also
   carries a lost-write fix in the write queue that the merge exposed.
2. **`run-live-store.sh: report the tally, not what fitted in the log`** — a reporting cliff
   found while running the page this iteration is required to run.
3. **`Section 16 points 2 and 3: the tabs tell each other, and say what is left`**.
4. This record, `CLAUDE.md`, and `PROJECT.md`'s marker.

### Files touched

| File | What changed |
|---|---|
| `src/storage/vault.js` | `indexRow`, `mergeIndex`, `writeIndex(store, seasons, {deleted})`; `readIndexIds` / `readSeasonConfig` / `readDay` / `readSeason` split out of `readAll` |
| `src/storage/state.js` | `transactUpdate` + `idbStore.update`; `describeTabs` |
| `src/store.js` | `deletedSeasons`; the queue's `wrote` summary, `busy()` and the `drain` re-drain; the whole tab-channel section (`useTabChannel`, `tabStatus`, `tabReport`, `onExternalChange`, `holdReload`, `catchUp`, `applyRemote`, `absorbSeason`) |
| `src/views/day.js` | `holdReload()` around `runMode`; `onExternalChange` → its own `render`; `renderTabNotice` |
| `src/views/season.js`, `src/views/seasons.js` | `onExternalChange` → the app's `rerender`, removed on teardown; `tabNotice` + Catch up on the seasons page |
| `assets/styles.css` | `.tab-notice` |
| `tests/storage.html` | +44 checks (195 → 239) |
| `tests/ui.html` | +7 checks (733 → 740) |
| `tests/live-store.html` | +18 checks (22 → 40), and the tally in front of the slice |
| `run-live-store.sh` | reports the page's own numbers rather than counting what arrived |

### Numbers

| | before | after |
|---|---|---|
| suite | 2571 | **2622** (index 1139, sim 299, ui 740, game 150, estimate 55, storage 239) |
| `run-live-store.sh` | 22 | **40**, all passing |

Live-store timings on this machine, for the record: a 30.2MB day written to real IndexedDB in
**65ms** and read back; saving that day through `store.js` **119ms**; a 30.2MB season exported
in **50ms**, parsed back in **24ms**, imported in **27ms**. Real `persisted()` still `false`
on this profile and `askPersistence` still answers `best-effort`, exactly as 6.5 recorded.
Real `estimate()`: 56,975 of 10,737,475,215 bytes.

---

## The merge rule, and how deletion survives it

`mergeIndex(stored, seasons, {deleted})` in `vault.js` — pure, synchronous, and three clauses:

- **a season this tab holds wins**, because it has the record in hand and is writing it in the
  same batch;
- **a row it has never heard of is kept untouched**;
- **a season it deliberately deleted is dropped.**

The third clause is the whole difficulty. From inside the merge, "the foreign season" and "the
season I just threw away" are the same thing: a row with no season behind it. So the intent is
recorded where the deletion happens — `deletedSeasons`, a module-level `Set` in `store.js`,
added to by `deleteSeason`, handed to every index write, and **never cleared** for the life of
the tab. Not cleared because the queue's own `removals` set is drained by the pump: a later
index write (a rename, a new season, a day started) would otherwise merge the deleted row
straight back out of the store if another tab had meanwhile written it back from *its* stale
list. Ids are minted fresh and never reused, so nothing can collide with a name on that list.

**The check is the pair**, and it is written as one block in `tests/storage.html`: a season
written into the injected store behind the app's back survives this tab's index write *and* is
still readable afterwards; then the tab adopts the store, deletes that season, the "other tab"
writes the old list back, and the next index write from here drops it again. A naive union
passes the first half and fails the second; keeping only this tab's list passes the second and
is the original bug.

Two more orderings, decided rather than discovered:

- **Stored order is kept** for rows that were already there, and this tab's new seasons go on
  the end — so the list does not reshuffle itself every time a different tab writes it.
- **`writeIndex` always writes**, even when the merge changed nothing. The presence of that
  record is `importLegacyState`'s "this store has been booted before" flag (6.3), so a write
  skipped as a no-op would leave a fresh store looking un-migrated for ever. The migration
  itself is untouched and still runs exactly once: it returns early when an index exists, so
  the merge it reaches is always against `null`.

### Atomicity

`idbStore.update(path, apply)`: `get` then `put` in **one** `readwrite` transaction, which the
browser serialises across tabs of the same origin, so the window is closed rather than
narrowed. `apply` must be synchronous — an `await` inside a transaction returns to the event
loop and a transaction with no pending request commits, after which the `put` throws
`TransactionInactiveError`. That is why `mergeIndex` is pure and why `update` takes a function.
A throw from `apply` aborts the transaction and writes nothing; asserted.

**Only IndexedDB has one.** `writeIndex` branches: `store.update` where the store offers it,
read-then-write where it does not. That is not "leaving `vault.js` guessing" — both branches
are defined and both are exercised (the suite's `memoryStore` takes the fallback, the live page
takes the transaction). The degrade is the honest one: the File System Access API has no
transaction, and an `update` on the folder store would be that same pair of calls wearing a
name that promises otherwise. `tests/live-store.html` races two `writeIndex` calls with
`Promise.all` and both survive — the check that would fail under read-then-write.

---

## Which re-read rule was chosen, and why

**An idle tab re-reads; a tab that is not quiet defers. And a re-read merges in place, never
replacing a season or a day object.**

The second half is the safety property and it is not negotiable: a generation run holds the
very objects `getSeason` and `getDay` handed over. `runDay` writes roles onto `season.players`
and the envelope onto `day.overnight`; the day view reads them back and `savePlayers` /
`saveOutcome` copy them across by id. Replace the objects and the log and the writes end up on
different ones, which is section 3 point 1's bug — the stage and the prompts disagreeing about
who is playing — and that cost an iteration to find. `tests/storage.html` asserts the identity
with `===` on both the season and a day it already held.

The first half was picked from the plan's three:

- **"An idle tab re-reads; a generating tab defers"** — chosen. `holdReload()` is the seam and
  the day view takes one around `runMode`, which is the single place a run is in flight.
- **"Merge only what this tab does not have"** — rejected. It cannot show a day another tab
  *generated*, only one it *created*, and "a day generated in one tab shows up in the other" is
  the point's own sentence.
- **"Tell the user, re-read on their say-so"** — rejected as the default: it turns a
  consistency mechanism into a dialog. It survives as the **Catch up** button, which is the
  right shape for the case the channel cannot cover.

**"Quiet" turned out to need a second clause the plan did not have: nothing queued.** A re-read
in front of a queued write would overwrite memory with the store, and the pump would then write
*that* back out — losing the local change it was queued for. So `quietForReload()` is
`reloadHolds === 0 && !mirrors().some((m) => m.busy())`. The deferral ends by itself and nothing
polls: the hold's release and `drain`'s own completion both call `reloadWhenQuiet()`.

### What a message carries, and why it is narrow

The primary mirror posts what it **actually wrote**, once the batch is on the store:
`{seasons: {id: null | [dayNumbers]}, index, removed, removedDays}`. The queue already knows
that, so nothing had to be invented for it.

It is narrow because the alternative is unaffordable, and that is arithmetic rather than taste:
`readAll` reads every day log of every season, a day log is tens of megabytes, and a generating
tab writes one at every phase boundary. A "something changed, re-read everything" message would
have cost a 30MB `JSON.parse` (or structured clone) ten-plus times per generated day in the
watching tab. `absorbSeason` reads the season config (small) plus only the days named, plus any
day this tab has never seen — because a day that is not here cannot be merged in place.

`absorbFields` assigns changed keys and **deletes** keys the store no longer has, because
`rollbackField` (6.1) deletes rather than nulling; without that, a `winner` left standing would
put a finished season back in play in the watching tab. Asserted both ways.

**A season or a day the other tab removed is removed here too.** That is the one destructive
thing a message may do, and the argument is that the records are already gone from the store, so
keeping the season in memory achieves nothing except that this tab's next index write puts its
row back (the tombstones cover only *this* tab's deletions) and its next `writeSeason` recreates
the records. A ghost that resurrects itself is worse than a list that agrees with the other tab.
It is the user's own act, in their own browser, and it is deferred like everything else here.

### Notification

`onExternalChange(listener)`, fired only after a re-read or when another tab is first heard
from. `seasons.js` and `season.js` call the app's `rerender` (which is what every button on
those pages already does); `day.js` calls its **own** `render`, so no playhead moves. All three
drop the listener on `view:teardown`.

---

## Where the plan was wrong

1. **"`subscribe()` already exists in `store.js` for notifying views, so whatever lands should
   go through it rather than growing a second notification path."** It exists and **nothing in
   the codebase has ever called it** — `grep -rn subscribe src/ tests/` returns its own
   definition and nothing else. Worse, it fires on every `persist()`, which is hundreds of
   times over a generated day: a view that re-rendered on it would re-render on every beat.
   Routing this through it would have been the loudest possible wrong answer. `onSaveError`'s
   shape was the real precedent, and `onExternalChange` copies it.

2. **The plan's atomicity worry was right and its scope was too small.** It asked only about
   the read-then-write window in `writeIndex`. Adding one await turn there exposed a
   **pre-existing lost-write race in the mirror's own `drain`**, reachable since 6.3 and
   hitting an existing check on the very next line of `tests/storage.html`: `pump` decides to
   stop by evaluating `queued()` synchronously, but `running` is cleared a microtask later when
   the promise settles, so a `mark()` landing in that window joined a pump that had already
   finished and its work sat in the queue for ever. `flushSaves` would have noticed; the app
   never calls it. Diagnosed by printing the store's keys after the failing check rather than
   by reading the code, which had looked correct twice.

3. **"A `BroadcastChannel` cannot be exercised in the suite, because `--virtual-time-budget`
   breaks IndexedDB."** The conclusion is right and the reason given is not — that reason is
   about IndexedDB. A `BroadcastChannel` cannot be exercised in the suite because **it needs a
   second page**, which a check cannot have; the channel itself works perfectly well under
   virtual time. The fix is the same one `useStateStore` is: `useTabChannel` injects a stub,
   which reaches every branch, and `tests/live-store.html` drives two real ones.

4. **"`BroadcastChannel` does not deliver to the posting context — actually it does not deliver
   to the posting context, but verify that rather than trusting this sentence."** Verified, and
   the sentence is right: two objects in one page, sender heard 0, the other heard 1. The code
   does not depend on it anyway — it compares tab ids — which is the right call for a file that
   must not resurrect a deleted season.

5. **The plan said the index's row *contents* were "the real conflict".** They are almost
   entirely cosmetic: `readAll` reads **ids and nothing else** out of the index, and `name`,
   `createdAt` and `days` are all carried by the season's own record. The real conflict is one
   level down, in `writeSeason`, which puts a season's whole day list back from memory — and
   that is what point 2 mitigates and does not fix. Recorded as a standing limitation rather
   than papered over.

6. **The plan expected point 1 to be the awkward half.** It was the small half: the merge is
   thirty lines and a pure function. Point 2's hazard — never replacing a live object — took
   most of the iteration's thinking, and "nothing queued" was not in the plan at all.

7. **Unplanned, and it would have hidden a failure.** `run-live-store.sh` reads the page's
   result out of an access-log URL sliced at 2000 characters. The new checks pushed the payload
   past it and the script reported "26 checks" from a truncated list — the tail, and any
   failure in it, silently gone. The tally now goes in front of the slice.

---

## Looked at in a screenshot

The seasons page's notice, at the owner's 1536 × 718 with one season: the plain half in
`--text`, the warning half in `--gold` (6.6's, not `--danger`, which is spoken for), the
**Catch up** button inline on the last line. It reads, and it wraps to three lines — which is
what the sentence costs. It also starts at about **689px**, so the button is below the fold
until you scroll: it sits under the storage bar and the `.storage-room` line because that is
where its register lives, and the half that matters while it matters is on the day view
instead. Recorded in `CLAUDE.md` rather than fixed, beside section 11's own version of the
same thing.

## Left out

- **Merging the season record the way the index is merged.** The point names the index; doing
  the same for `season.json` means deciding, per field, which tab is right about a cast and a
  day list. It is the honest fix for "two tabs generating at once", and it is a larger change
  than all three of these points together.
- **Tombstones in the store.** `deletedSeasons` is per tab, so a season deleted in one tab can
  be resurrected by another that is mid-run. A `deleted/<id>` record every tab reads and honours
  would close it, and brings its own question: when may one be cleared? A decision for Konrad.
- **Re-reading the folder.** Point 1 covers both stores, so a folder's index is merged too, but
  only the browser's own store is announced and re-read.
- **Anything on the day view but a line while generating.** That page is a fixed 100dvh and
  every line is height off the stage; the seasons page carries the notice at all times.
- **A `visibilitychange` refresh** (re-read when a tab is brought to the front). Tempting and
  cheap, and it would cover a missed message — but it is a second trigger with the same hazard
  and nothing asked for it. **Catch up** is the explicit version.
- **Sweeping index rows that name nothing.** `mergeIndex` runs inside a transaction and cannot
  read records to check. Same family as the existing "a store reloaded from the folder leaves
  orphan records behind".
