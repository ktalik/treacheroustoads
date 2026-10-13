# Iteration 41 — How much room is left

**Points covered:** `PROJECT.md` section 6 (Improve the management) points **5** and **6**.

> **5.** IndexedDB storage is "best-effort" by default, so the browser may evict it under disk
> pressure. Ask for persistent storage, so the seasons are not something the browser can decide
> to throw away.
>
> **6.** Nothing says how full the store is. Show the space used against what the browser
> allows, and warn before it runs out - the same silence that lost a day, only further away.

Both are the two items iteration 40 left in its own `## Left out`, and both are small. This
finishes the storage work rather than extending it.

## Built

```
src/storage/state.js   STORAGE_WARN_AT; formatBytes(bytes), describeStorage(usage, quota,
                       {warnAt}), describePersistence({state}) — all pure; askPersistence(
                       manager) and readEstimate(manager) — guarded, never throwing
src/store.js           useStorageManager(manager), requestPersistence(), persistenceStatus(),
                       refreshStorage(), storageReport(); persist() marks the estimate stale
src/views/seasons.js   storageRoom(rerender) — one line under the storage bar
assets/styles.css      .storage-room, .storage-room.is-warn
tests/index.html       +18 checks — the wording and the arithmetic
tests/storage.html     +20 checks — store.js over a stubbed StorageManager, six shapes
tests/ui.html          +11 checks — the seasons page, and that a full store is not a fault
tests/live-store.html  +7 live checks — what the real browser actually answers
tests/README.md        why the storage manager is stubbed, which is not why IndexedDB is
```

Checks: **1624 → 1673**, all six pages green, plus **18 → 25** live checks `run-tests.sh`
cannot run.

## Point 5 — ask once, and take no for an answer

`requestPersistence()` is called at the bottom of its section in `store.js`, once, at boot,
and is memoised. `askPersistence()` calls `persisted()` before `persist()`, so an origin that
is already persistent never asks again — which matters because in Firefox a second *call* is
a second prompt, and this point must not become a permission the user is nagged for on every
page load.

**Nothing awaits it and it gets no deadline.** `refreshStorage()` does (it reuses
`STORE_OPEN_TIMEOUT_MS`, because a page waiting to draw a number wants an answer either way),
but a persistence request that has become a Firefox prompt is a person deciding, and timing
that out and recording `error` would be wrong about them. It is fire-and-forget; the seasons
page waits on the same memoised promise rather than making a second request.

**A refusal is information.** That is the whole register of the point, and it is enforced
structurally rather than by care: nothing in the new section touches `setFault`, so 6.3's
`.save-fault` card — non-dismissible, because a failed save costs a day — cannot be raised
from here. `tests/storage.html` asserts `saveStatus().ok === true` after a refusal, after a
`persist()` that throws, after an `estimate()` that throws, and with the store past the
warning threshold. `tests/ui.html` asserts there is no `.save-fault` node on the page in the
same four states.

The answers a browser can give are a closed list — `persistent`, `best-effort`, `unsupported`,
`error`, and `unknown` before it has said — and `describePersistence` has a sentence for each
except the last, which deliberately returns **null**: a page must not report an answer it does
not have.

## Point 6 — say how full it is, without pretending to be precise

`describeStorage(usage, quota)` is pure and exported, so the sentence a user reads is checked
as a string. Three decisions in it:

**Round hard, and hedge every figure.** `formatBytes` is decimal (MB is 1e6, which is what a
browser's own quota reporting means) with four buckets: under 1 MB, whole MB, one decimal of
GB, whole GB past ten. `quota` is the browser's current opinion and moves with free disk, so
each figure goes out as "about 42 MB of about 12 GB". A share under half a percent prints
"under 1%" rather than rounding to a fake 0%.

**No gauge.** Deliberately not a bar or a `<meter>`: drawing a precise-looking thing on an
imprecise number claims an accuracy the browser has not given. `tests/ui.html` asserts the
line contains no `progress`, `meter` or `svg`.

**`STORAGE_WARN_AT = 0.8`, in one constant.** The reasoning, rather than the number: the unit
that matters here is a *day*, and iteration 40 measured the biggest realistic one at 30MB. The
quota on this machine is about 10.7 GB, so the last fifth of it is still ~70 days — comfortably
more than one bad surprise, which is what a warning is for. Below that there is nothing to say
yet; much above it the remaining margin stops being several days of a *bigger* season on a
*fuller* disk, and the number is approximate in both directions. The threshold is read by the
tests rather than restated (`describeStorage(quota * (WARN - 0.01))` is under, `quota * WARN`
is over), and it takes a `warnAt` override so the boundary is checked as arithmetic.

The warning says what to do — a folder on disk, or remove a season you have finished with —
in **gold**, not `--danger`. Red is spoken for by the card that means a day is not being
saved, and the two must not read as the same event.

**It is never polled.** `persist()` in `store.js` sets a staleness flag and nothing more; a
generating day sets it hundreds of times and reads nothing. `refreshStorage()` is called when
the seasons page draws, returns `{changed}`, and the view re-renders only when the numbers
actually moved — so the render that follows finds a fresh cache and reads nothing.
`tests/ui.html` counts renders, waits, and asserts the count has settled.

## What the real browser answered

`tests/live-store.html`, opened headful (Chrome 1000×800, a fresh temp profile, origin
`http://127.0.0.1:8791`):

| | |
|---|---|
| `navigator.storage.persisted()` before | **false** |
| `navigator.storage.persist()` | **false** — `best-effort` |
| `persisted()` after | **false** |
| `navigator.storage.estimate()` | usage **27,998 bytes**, quota **10,737,446,238** (~10.7 GB) |
| the sentence that came out | *"Less than 1 MB of about 11 GB used in this browser — under 1%."* |

Chrome grants persistence on **site engagement** — bookmarked, high engagement, installed, or
notifications allowed — and a dev-server origin in a profile that has seen it twice has none of
those. So the honest state on this machine is best-effort, and the line says so. That is the
answer the point has to be able to live with, and nothing retries: asking again is the loop
6.5 forbids. In Konrad's daily profile, where `127.0.0.1:8777` has real engagement, it may
well come back granted — both paths are the same three lines and both are checked.

## Where the plan was wrong

### 1. `navigator.storage` is *not* the same trap as IndexedDB

The brief assumed it would be: iteration 40 found that everything behind the quota manager —
IndexedDB, OPFS, the Cache API — hangs for ever in `--headless=new --dump-dom` Chrome here.
`navigator.storage` does not. A headless dump of `index.html` came back with a real quota
(~11 GB), a real usage, and a definite `false` from `persist()`, on the first try.

The stub stays, but the *reason* changed, and the reason is the load-bearing part: a real
`estimate()` answers with whichever machine is running the suite, so there is nothing
deterministic to assert. `useStorageManager()` is therefore a determinism seam rather than a
workaround, and `tests/README.md` says so — otherwise the next person reads "stubbed" and
concludes the API is broken headlessly, which it is not.

It also means the headless dump was a usable instrument: the first end-to-end read of the real
line came out of `--dump-dom`, not out of a browser window.

### 2. The real browser caught a wording bug the pure tests could not

The first live run printed:

> About less than 1 MB of about 11 GB used in this browser — under 1%.

Every unit test passed. "About 42 MB" is right and "less than 1 MB" is right; the smallest
bucket is *already* a hedge, and hedging it twice is nonsense. `approxBytes()` now wraps
"about" round everything except that bucket, and the sentence is sentence-cased afterwards
rather than starting with a hardcoded "About". `tests/index.html` asserts the exact string for
the real numbers the browser gave, which is the case that produced it.

This is the argument for the live page in miniature: the suite checked the wording of the
cases somebody thought to write down, and the machine supplied the one nobody did.

### 3. `Number(null)` is 0, and a missing figure is not nought bytes

`formatBytes(null)` returned "less than 1 MB" on the first pass, and `describeStorage(null,
1e10)` would have reported an empty store rather than an unknown one — for a browser that
answered `estimate()` with no `usage` field at all. `toBytes()` accepts only a real `number`
now. Caught by the check written for it, which is the only reason it is in this list rather
than in the code.

### 4. "Show the space used against what the browser allows" is not a gauge

The plan already said not to draw one; worth recording that the temptation was real, because
"space used against what the browser allows" is a sentence describing a progress bar. What
makes it wrong is that the denominator is an opinion that moves with free disk. A number that
says "about" can be wrong by a lot and still be honest; a bar that is 94% full cannot.

## Left out

- **Chrome will not grant persistence to this origin, and the app must not argue** (6.5).
  `persist()` is false in a fresh profile because there is no site engagement, and asking a
  second time is exactly what the point rules out. The line reports it and points at the
  folder, which is the copy the browser cannot evict. If it matters, the lever is not code:
  bookmark `127.0.0.1:8777`.
- **The estimate does not know a folder is connected** (6.6). It reports the browser's own
  store, which is the store with a quota — but somebody mirroring everything to disk reads the
  same warning as somebody who is not, and their exposure is quite different. Narrowing it
  would mean `describeStorage` taking an argument about the folder, which is a thing it has no
  business knowing; the advice names the folder as the fix instead.
- **Only the seasons page says how full the store is.** The day view has no line, so a run
  that eats the last of the quota over three hours says nothing until the write fails and
  6.3's card appears — "after, not before", still true on the one screen where it costs most.
  The control bar is a fixed 66px and nothing on it wraps (2.22), and putting the warning in
  the fault card would make a warning look like a failure. A quiet line above the log panel is
  the shape if it is ever wanted.
- **`usage` counts the whole origin, not the seasons.** IndexedDB, `localStorage` — including
  the ~5MB legacy key iteration 40 deliberately kept — and anything else the origin holds are
  all in the figure. That is the right number for "will the next write fail", and the wrong one
  for "how much are my seasons". Splitting them would mean walking the store and adding record
  sizes up, which is a read of everything to answer a question about approximately nothing.
- **Nothing acts on the warning.** No sweep, no eviction, no "delete the oldest season" button.
  The point asks to *say*, and the two things it suggests — connect a folder, remove a season —
  are both already one click away with their own gates (6.4's typed phrase among them).
- **The `localStorage` fossil is still there**, exactly as iteration 40 left it, and it is now
  counted in the usage figure. Deleting it is still Konrad's call, and the trigger is still a
  successful folder connect rather than a successful boot.
- **`estimate()` is not read after a failed write.** The one moment the number is most
  interesting is the moment the store refuses a write, and 6.3's fault card says what went
  wrong without saying how full anything is. Reading the estimate from the fault path would
  make the card say "the disk is full" *and* "94% used", which is better — but it also means
  the quiet register and the loud one sharing a code path, and this iteration deliberately
  kept them apart.
- **The wording has never met a browser other than Chrome.** Firefox prompts for `persist()`
  and Safari decides on its own rules; both are handled as the same three states and neither
  has been seen. The `unsupported` branch has never run outside a stub either.
