# Iteration 42 — A season in a file

**Points covered:** `PROJECT.md` section 6 (Improve the management) point **7**.

> **7.** Export a season to a file, and load one back. The folder feature needs the File System
> Access API, which Firefox does not have, so a Firefox user has no second copy of anything.

`filesSupported()` is `typeof globalThis.showDirectoryPicker === 'function'` — the File System
Access API, which is Chromium-only. **Konrad uses Firefox**, so the folder-on-disk store from
milestone 1.10 has never been available to him at all: since iteration 40 his seasons live in
IndexedDB and **that is the only copy in existence**. A download and an upload need no API
Firefox lacks. This is the second copy he can actually have.

## Built

```
src/storage/transfer.js  NEW, and pure except for one function. seasonFile(season, {exportedAt}),
                         seasonFileText, seasonFileName, readSeasonFile(text), uniqueName(name,
                         taken), downloadSeason(season); SEASON_FILE_FORMAT, SEASON_FILE_VERSION
src/store.js             importSeasonFile(text) — the half that could lose data, and does not
src/storage/vault.js     episodeOf carries `competitionResult` (see "Where the plan was wrong")
src/views/seasons.js     importBar(rerender), importResult(rerender), importSummary(result)
                         — exported and pure; an Export button on every season card
src/views/season.js      "Export to a file", up with Copy configuration
assets/styles.css        .transfer-bar, .import-field, .import-result; .season-card-head wraps
tests/index.html         +31 checks — the file's shape, eight refusals, the suffix, the store
tests/ui.html            +21 checks — both controls, a real <input type=file>, the result on screen
tests/storage.html       +16 checks — the round trip, two generated days out and back
tests/live-store.html    +5 checks, by hand — the file round trip timed against a real clock
```

Checks: **1624 → 1692**, all six pages green, plus **23** live checks (was 18) that
`run-tests.sh` cannot run.

## The file

```
{ format: 'treacheroustoads.season', version: 1, exportedAt,
  season: seasonConfigOf(season),
  days: [{ episode: episodeOf(day), log: logOf(day) }, …] }
```

**The folder's own shapes, bundled.** `vault.js` already exports all three, and reusing them
rather than writing a second serialisation is the whole reason a file and a folder cannot
disagree about what a season is. `seasonConfigOf` is the season with its days reduced to a list
of numbers; `episodeOf` is the scenes, the status and the checkpoints; `logOf` is the entries,
notes, occupancy and items. The layout on disk and the object in the file are the same thing
written twice, which is what makes the round-trip comparison below possible at all.

The name is `game-of-10-players-2026-09-10.season.json` — the season, slugged, and the day.

**Not pretty-printed.** Two spaces of indent per line of a structure this deep is a large
amount of extra string to build on the main thread for a file nobody reads by eye.

## What import refuses, and what it tolerates

`readSeasonFile(text)` returns `{ok: true, season, days, dropped, withoutLog, exportedAt}` or
`{ok: false, reason}`. **Strict about the season, lenient about the days** — which is the
reading `usableSeasons` already takes of the old `localStorage` blob.

Refused, each with a message that says what was wrong:

| | |
|---|---|
| not JSON at all | "That file is not JSON at all — …" |
| JSON, but an array or a scalar | "not an object, so it is not a season" |
| no `format` key | "carries no "format" stamp, so it was not written by Treacherous Toads" |
| a different `format` | names the format it found |
| a future `version` | "is season-file version 99; this app reads version 1" |
| stamped, but no `season` | "carries no season in it" |
| a season with no cast | "there would be nobody to play it" |
| a cast that is not players | "the day logs could not be matched to anybody" |

Tolerated: a day whose `episode` is missing, is not an object, or has no numeric `number` is
**dropped and counted**; a day whose `log` is unreadable **still arrives, with `log: null`** and
is counted separately, which is exactly what `readAll` does with a day whose log file has gone
missing from the folder. Days are sorted by number on the way in, so a hand-shuffled file still
plays in order. A file whose days were *all* unreadable still imports, as a season with a fresh
pending day 1 — `createSeason`'s own invariant, and `removeLastDay`'s.

All of it is reported on screen: days in, days dropped, days without a log, and the new name.
A silent success is how iteration 40's whole problem started.

## An import never overwrites, and that is the whole safety argument

`importSeasonFile` always creates a **new season with a new id**, even when the file was
written by this browser five minutes ago; a colliding name is suffixed `(2)`, `(3)`. So there
is no confirmation to get wrong and no way to lose a day to a mis-click — and therefore no
confirmation at all. The seasons page says it in one line above the button, because somebody
expecting a merge would find two copies and delete the wrong one.

Two things fell out of that rule:

- **Player ids are kept exactly as they were.** Every log entry's `actorId` and `audience`,
  every checkpoint's cast and every note is keyed on them, so reissuing them would import a
  season whose days are about nobody. Ids only have to be unique within a season, which
  `getSeason` scopes.
- **The season is spread first and three fields overridden**, rather than the three being
  destructured out. Overriding a key keeps its position, so the season that arrives has the
  same *shape* as the one that left — which is what lets the round trip be checked by
  comparing the two files byte for byte. Destructuring moved `id` and `name` to the end and
  the comparison failed on key order alone, before anything about the data was wrong.

## The round trip

The check that matters, in `tests/storage.html`: a seven-player season plays **two whole days**
with `fakeModel` through the real store, is written to a file, read back through the importer,
and

```js
const shape = (season) => { const f = seasonFile(season, {exportedAt: 'X'});
                            f.season.id = '#'; f.season.name = '#'; return JSON.stringify(f); };
check('A SEASON SURVIVES A FILE ROUND TRIP EXCEPT ITS ID AND ITS NAME',
  shape(getSeason(arrived.season.id)) === shape(original));
```

Green. Said one property at a time beside it, because a single string comparison that has gone
wrong says nothing about which half of the day it lost: every line of every day, every scene
with its beats, the cast with its names and roles and removals, the crew, `pastCompetitions`,
the winner, every checkpoint (so an imported season can be *carried on*), the sealed envelope
and Molly's verdict. Then: the season it came from is untouched, the imported one reached both
stores like any other, a file with one corrupt day imports the rest and reports the drop, and a
file that is not ours creates nothing at all.

`tests/ui.html` drives the real `<input type="file">` with a `DataTransfer` and a `File`, so
the check is the wiring a user touches rather than the function behind it.

## How long `JSON.stringify` takes — and where that number had to be measured

**30.2MB out in 58ms**, parsed back in **23ms**, imported into a real IndexedDB in **22ms**.
That is the biggest season the app can hold — 6500 entries each carrying a prompt and a
response, the shape of a real day log — and it does not freeze the page. No worker, and none
needed; if a season ever does get big enough, a worker is the lever.

The number is measured in `tests/live-store.html`, not in the suite, and that is a finding
rather than a filing decision. **`performance.now()` runs on Chrome's *virtual* clock under
`--virtual-time-budget`**, so the first version of this check printed

```
PASS a 30.2MB season stringifies to one file in 0ms
```

which is not a slow measurement or a fast one, it is no measurement at all. A timing in a check
label there would have gone into this record as a fact. `tests/live-store.html` already exists
because headless Chrome cannot answer questions about storage; it turns out it cannot answer
questions about *time* either, and the timing went there beside the IndexedDB numbers.

## Where the plan was wrong

### 1. `episodeOf` was silently dropping Molly's competition verdict

The plan said to reuse `vault.js`'s shapes "so a file and a folder can never disagree about
what a season is". Holding to that found a loss that had nothing to do with this iteration:
`episodeOf` writes `number`, `status`, `generatedAt`, `overnight`, `competition`, `checkpoint`,
`checkpoints` and `scenes` — and **not `competitionResult`**, which `saveDayProgress` has
stored on the day since 2.31 and which `runDay` reads back at the result phase.

So a day resumed from a folder after the competition but before the result announced a verdict
the log did not hold. One line fixes it in both stores at once, and it is the round-trip test
that would not have passed without it. The two functions had no test of their own before this
— they were used only inside `vault.js` — which is how it lived for eleven iterations.

### 2. A third button on the season card broke the card, and only a screenshot said so

The plan said export belongs on each season card "if that is cheap". It is cheap, but not free:
`.season-card-head` is a flex row with the title on one side and the actions on the other, the
grid gives a card 430px, and at this type scale Copy + Export + Delete left the title about a
hundred pixels — "Game of 10 Players" came out **three lines tall**. Invisible to every check
on the page and obvious in one screenshot, which is CLAUDE.md's own standing warning.

The head wraps now, with `flex: 1 1 12rem` on the title: the *row* gives way and the actions
drop underneath, never the name. Same lever, and the same reasoning, as `.modal-actions` in
2.25.

### 3. "Assert the Blob's contents" needed a real download anyway

The plan's instruction was right — the Blob's contents are asserted through the pure functions
and the round trip through `memoryStore()` — but it is worth saying what was actually verified
by hand, because the sentence "verified by hand" is otherwise unfalsifiable. A throwaway page
was served from this worktree, opened in a **real headful Chrome** in a `tt-*` profile, and
`downloadSeason` was called on a 2000-entry season. `~/Downloads` then held

```
game-of-10-players-2026-09-10.season.json   894721 bytes
{"format":"treacheroustoads.season","version":1,"exportedAt":"…","season":{"id":"season_dl",…
```

— the right name, the right stamp, and a file that ends `"nextId":2001}}]}`. The page and the
file were deleted afterwards.

### 4. The plan asked for the import "next to the storage bar"; it is a row of its own

Putting a file input inside `.storage-bar` puts "Save to a folder…" and "Import a season…" on
one line, where the first is a Chromium-only feature that is simply absent for the user this
iteration exists for. It is a second bar underneath, carrying its own sentence — which it needs
anyway, because "an import is always a new season" has to sit beside the button.

## Left out

- **There is no "update the season this file came from".** Knowing which season that is means
  trusting the id in the file, and acting on that trust means overwriting days — the one thing
  this feature must never be able to do. Reconciling two copies is `removeLastDay` and a
  re-import, by hand.
- **There is no whole-archive export.** It is per-season, as the plan asked: a single file of
  every season is tens of megabytes and is not something anybody wants back.
- **A season file carries the day logs whole, prompts included.** It is exactly what the folder
  writes, so there is no "export without the call log" and no pruning option. That is the right
  default for a backup and the wrong one for sending somebody an episode to look at.
- **Nothing verifies a file against the season it came from.** The guard is the format stamp
  and the cast check, which is the depth `usableSeasons` goes to. A hand-edited file whose log
  names players its cast does not have imports happily and renders `Player {seat}` gaps.
- **Import is one file at a time**, from a button, with no drag-and-drop and no multi-select.
- **The import result is dismissed by hand, and lives in module state.** It survives navigating
  away and back, the same way `rolesShown` does in `season.js`. A timeout was rejected: this is
  the only thing on screen that says what an import did, and it should not be able to expire
  while somebody is reading it.
- **A file has no compression.** `CompressionStream('gzip')` exists in every browser this app
  runs in and would take 30MB to a few, but a gzipped file is not something Konrad can open in
  an editor to see what is in it, and 58ms is not a problem to solve.
- **`day.checkpoints` still grows with the day**, and now travels in the file too. Thinning old
  ones is still the obvious lever and still nobody's urgent problem.
