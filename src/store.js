// Season persistence.
//
// There are two backing stores and they are not alternatives. One is always
// there and always written, so the app works the moment it loads; since 6.3
// that is IndexedDB (`storage/state.js`) and not a single `localStorage` key,
// which one 10-player day was already most of the way to filling. A folder on
// disk (PROJECT.md 1.10) is opt-in: once the user picks one, every season,
// every day log and every episode is mirrored into real files, and a later
// visit reads them back and carries on from where generation stopped.
//
// Both are reached through the one small read/write/remove interface, so
// `vault.js` writes into either without knowing which, and both queue their
// writes the same way: never awaited by the caller, collapsed per season and
// per day, and **a failure is surfaced rather than logged** (6.3). A save that
// failed quietly is how day 1 of "Game of 10 Players" was lost.
//
// Every mutation goes through this file, which is what keeps that arrangement
// to one place.

import { colorForSeat } from './world/palette.js';
import { winner as winnerOf } from './sim/rules.js';
import { filesSupported, pickFolder, restoreFolder, forgetFolder } from './storage/files.js';
import { readAll, writeSeason, writeIndex, removeSeason, removeDay } from './storage/vault.js';
import { idbStore, importLegacyState, askPersistence, readEstimate,
  describeStorage, describePersistence } from './storage/state.js';
import { readSeasonFile, uniqueName } from './storage/transfer.js';

const EMPTY_STATE = { version: 1, seasons: [] };

const listeners = new Set();
const faultListeners = new Set();

let state = structuredClone(EMPTY_STATE);

function notify() {
  for (const listener of listeners) listener(state);
}

/**
 * Saves. `seasonId` and `dayNumber` narrow what gets written — a day log
 * carries every prompt of the day, so rewriting all of them on every beat
 * would be the slowest thing the app does.
 */
function persist({
  seasonId = null, dayNumber = null, removedId = null, removedDay = null, index = false,
} = {}) {
  for (const mirror of mirrors()) mirror.mark({ seasonId, dayNumber, removedId, removedDay, index });
  // Something has been written, so the last storage estimate is out of date
  // (6.6). This is a flag, never a read: a generating day marks it hundreds of
  // times and `estimate()` is only ever called when a page asks to draw it.
  // (`markStorageStale` is a hoisted declaration whose body reads a `let`
  // further down the file — safe because `persist()` cannot run during module
  // evaluation, which is the same temporal-dead-zone rule `boot()` obeys.)
  markStorageStale();
  notify();
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Seasons **this tab** has deliberately deleted (section 16 point 1).
 *
 * The index is shared: since a write merges rather than replaces, a row this
 * tab does not have a season for is kept, because another tab probably put it
 * there. That is right for a season this tab has never heard of and exactly
 * wrong for one it just threw away — and from inside the merge those two are
 * the same thing. So the intent is recorded here, where the deletion happens,
 * and handed to every index write afterwards.
 *
 * It is **never cleared**. The queue's own `removals` set is drained by the
 * pump, and an index written later — a rename, a new season, a day started —
 * would then merge the deleted row straight back out of the store if another
 * tab had meanwhile written it back from *its* stale list. Ids are minted
 * fresh and never reused (`newId`), so nothing can collide with a name on this
 * list, and it is bounded by how many seasons one sitting deletes.
 */
const deletedSeasons = new Set();

// --- one write queue per store ----------------------------------------------

/** The always-on store (6.3), and the opt-in folder (1.10). */
let primaryMirror = null;
let folderMirror = null;
/** Set when the always-on store could not even be opened — nothing is saved. */
let bootFault = null;
/** What the move off `localStorage` did, so the seasons page can say so. */
let migration = null;

function mirrors() {
  return [primaryMirror, folderMirror].filter(Boolean);
}

/**
 * One store's write queue.
 *
 * Each store gets its own. A shared one would let a folder that has gone away
 * swallow the writes meant for the browser's own store, which is exactly the
 * shape of failure 6.3 is about — and `where` is what the UI says when this
 * store is the one that failed.
 */
function createMirror(store, where) {
  /** seasonId -> Set of day numbers to write, or null meaning "the whole season". */
  const dirty = new Map();
  const removals = new Set();
  /** Single days whose two records are to go, as `{seasonId, dayNumber}` (6.1). */
  const dayRemovals = [];
  let indexDirty = false;
  let running = null;

  function queued() {
    return Boolean(removals.size || dayRemovals.length || dirty.size || indexDirty);
  }

  function markDay(seasonId, dayNumber) {
    if (dayNumber === null || dayNumber === undefined) {
      dirty.set(seasonId, null);
      return;
    }
    const days = dirty.get(seasonId);
    if (days === null && dirty.has(seasonId)) return; // already writing everything
    dirty.set(seasonId, (days ?? new Set()).add(Number(dayNumber)));
  }

  /**
   * Writes what is queued, one thing at a time. Never awaited by the caller:
   * generation must not stall behind the disk, and the queue collapses
   * repeated writes of the same day into one.
   */
  async function pump() {
    try {
      while (queued()) {
        for (const id of [...removals]) {
          removals.delete(id);
          await removeSeason(store, id);
        }
        while (dayRemovals.length) {
          const gone = dayRemovals.shift();
          await removeDay(store, gone.seasonId, gone.dayNumber);
        }
        for (const [id, days] of [...dirty]) {
          dirty.delete(id);
          const season = getSeason(id);
          if (!season) continue;
          if (days === null) await writeSeason(store, season);
          else for (const number of days) await writeSeason(store, season, { dayNumber: number });
        }
        if (indexDirty) {
          indexDirty = false;
          // Merged with what is in the store rather than replacing it, so a
          // season another tab created is not dropped from the only list there
          // is (section 16 point 1). `deletedSeasons` is the half a merge
          // cannot work out for itself — see its own comment.
          await writeIndex(store, state.seasons, { deleted: [...deletedSeasons] });
        }
      }
      setFault(mirror, null);
    } catch (err) {
      setFault(mirror, err?.message || String(err));
      console.error(`[store] could not save to ${where}`, err);
    }
  }

  const mirror = {
    store,
    where,
    error: null,

    mark({ seasonId, dayNumber, removedId, removedDay, index }) {
      if (removedId) {
        removals.add(removedId);
        dirty.delete(removedId);
        indexDirty = true;
      }
      // Nothing has to be un-queued for a removed day: it is already off
      // `season.days`, so `writeSeason` filtering on its number finds nothing
      // and writes only the season record, which is what has to change anyway.
      if (removedDay) {
        dayRemovals.push(removedDay);
        indexDirty = true;
      }
      if (seasonId) markDay(seasonId, dayNumber);
      if (index || removedId) indexDirty = true;
      mirror.drain();
    },

    /** Every season and every day — a store that has just been adopted. */
    markAll() {
      for (const season of state.seasons) markDay(season.id, null);
      indexDirty = true;
      mirror.drain();
    },

    /**
     * Starts the pump, or joins the one that is running.
     *
     * **The re-drain at the end is not belt and braces; without it a write can
     * be dropped outright.** `pump` decides to stop by evaluating `queued()`
     * synchronously, but `running` is only cleared a microtask later, when its
     * promise settles. A `mark()` landing in that window finds `running` still
     * truthy, joins a pump that has already decided it has nothing left to do,
     * and its work sits in the queue for ever — `flushSaves` would notice, and
     * the app never calls it.
     *
     * Found by section 16: merging the index (16.1) reads before it writes, and
     * that one extra turn was enough to hit the window on the very next check.
     * It has been reachable since 6.3 and is exactly the shape of failure that
     * file is about — a write that is never made and never complained about.
     */
    drain() {
      if (!running) {
        running = pump().finally(() => {
          running = null;
          if (queued()) mirror.drain();
        });
      }
      return running;
    },

    /** Waits for what is queued. The app never does this; the tests do. */
    async flush() {
      while (running || queued()) await mirror.drain();
    },
  };

  return mirror;
}

// --- a failed write reaches the screen (6.3) --------------------------------
//
// `console.error('[store] could not save state')` is invisible to somebody
// watching an episode generate, and that silence is half of why a day was lost.
// So a fault is state the UI can read and be told about: the day view draws a
// banner over the player, and the seasons page says it in the storage bar.

function setFault(mirror, message) {
  if (mirror.error === message) return;
  mirror.error = message;
  notifyFaults();
}

function notifyFaults() {
  const status = saveStatus();
  for (const listener of faultListeners) {
    // A view that throws while drawing the bad news must not become the next
    // fault, or take the write queue down with it. Same rule as `createSession`
    // calling `onEvent` through a guard: a broken presentation is a bug to fix,
    // not a reason to lose what is being saved.
    try {
      listener(status);
    } catch (err) {
      console.error('[store] a save-fault listener threw', err);
    }
  }
}

/**
 * Whether everything written so far actually reached a store, and what went
 * wrong if it did not.
 *
 * @returns {{ok: boolean, faults: Array<{where: string, message: string}>}}
 */
export function saveStatus() {
  const faults = bootFault ? [{ where: 'this browser', message: bootFault }] : [];
  for (const mirror of mirrors()) {
    if (mirror.error) faults.push({ where: mirror.where, message: mirror.error });
  }
  return { ok: faults.length === 0, faults };
}

/** Called whenever a store starts or stops failing, never on an ordinary save. */
export function onSaveError(listener) {
  faultListeners.add(listener);
  return () => faultListeners.delete(listener);
}

/** Waits for every queued write, and says how they went. */
export async function flushSaves() {
  for (const mirror of mirrors()) await mirror.flush();
  return saveStatus();
}

/**
 * Writes everything again, for whichever store is behind. This is the button
 * on the banner: a full-disk or a revoked-permission fault is usually
 * something the user can go and fix, and then the day is worth saving again.
 */
export async function retrySave() {
  if (!primaryMirror) await openPrimary(idbStore(), { migrate: false });
  for (const mirror of mirrors()) if (mirror.error) mirror.markAll();
  return flushSaves();
}

// --- opening the always-on store --------------------------------------------

/**
 * How long the app waits for its own store before giving up and saying so.
 *
 * The same rule as `CALL_TIMEOUT_MS` in `llm.js`, and for the same reason: an
 * IndexedDB `open` that is blocked — by another tab holding an upgrade open, by
 * a browser that has quietly turned storage off, by the headless Chrome these
 * tests are driven from, where it never answers at all — does not fail, it
 * simply never returns. Without a deadline `ready()` never resolves and the app
 * never mounts a single view. A store that cannot be reached is a fault to
 * report, not a reason to show nothing for ever.
 *
 * It is read by `boot()`, which is why **`boot()` is called at the very bottom
 * of this section and not at the top of it.** A `boot()` call placed above a
 * `const` or `let` it reads runs into that binding's temporal dead zone — the
 * body runs synchronously as far as its first `await` — and the open then fails
 * instantly with a `ReferenceError` where the timeout should be, which looks
 * exactly like a store that is not there. It happened twice while this was
 * being written, once for this constant and once for `storeGeneration`;
 * `tests/index.html` asserts a boot never fails on the module itself.
 */
export const STORE_OPEN_TIMEOUT_MS = 5000;

/**
 * Resolves once the seasons have been read back.
 *
 * Every getter below is synchronous and reads an in-memory `state` — making
 * them async would ripple through every view — so `app.js` awaits this before
 * it mounts the first one, the way it already calls `reconnectFolder()`.
 */
export function ready() {
  return booted;
}

/** What the one-time import off `localStorage` found, or null before boot. */
export function migrationStatus() {
  return migration;
}

function withDeadline(promise, ms, message) {
  let timer = null;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), ms); }),
  ]);
}

/** Never rejects: a store that cannot be opened is a fault, not a dead app. */
async function boot() {
  try {
    await openPrimary(idbStore());
  } catch (err) {
    bootFault = err?.message || String(err);
    console.error('[store] could not open the season store', err);
    notifyFaults();
  }
}

/**
 * Which store the app is on. Bumped by every `openPrimary`, and checked after
 * every `await` inside one: a slow open must never land on top of a newer store
 * that has been adopted while it was waiting. That is not a hypothetical — the
 * boot's own open takes `STORE_OPEN_TIMEOUT_MS` to give up where IndexedDB
 * never answers, and a test page swaps in a store of its own long before then.
 */
let storeGeneration = 0;

async function openPrimary(store, { migrate = true } = {}) {
  const mine = ++storeGeneration;
  const superseded = () => mine !== storeGeneration;
  try {
    const imported = migrate
      ? await withDeadline(
          importLegacyState(store), STORE_OPEN_TIMEOUT_MS,
          `the season store (${store.name}) did not open within ${STORE_OPEN_TIMEOUT_MS}ms`,
        )
      : null;
    const stored = await withDeadline(
      readAll(store), STORE_OPEN_TIMEOUT_MS,
      `the season store (${store.name}) did not answer within ${STORE_OPEN_TIMEOUT_MS}ms`,
    );
    if (superseded()) return;
    if (migrate) migration = imported;
    // A season created before the store was ready is kept and written out, the
    // same reading `adopt` takes of a season only this browser knows about.
    const known = new Set(stored.map((season) => season.id));
    const unsaved = state.seasons.filter((season) => !known.has(season.id));
    state = { version: 1, seasons: mergeSeasons(stored, state.seasons) };
    primaryMirror = createMirror(store, 'this browser');
    // Deliberately not `markAll()`: rewriting every day of every season on
    // every page load would be the most expensive thing the app does, and
    // nothing has changed.
    for (const season of unsaved) primaryMirror.mark({ seasonId: season.id, index: true });
    bootFault = null;
  } catch (err) {
    if (superseded()) return;
    primaryMirror = null;
    bootFault = err?.message || String(err);
    console.error('[store] could not open the season store', err);
  }
  notifyFaults();
  notify();
}

/**
 * Adopts a store as the browser's own.
 *
 * `useFolderStore` is this seam for the folder; this is the same idea for the
 * always-on store, and the tests are what need it: a page hands it a
 * `memoryStore()` — or an IndexedDB of its own — so its checks can neither see
 * nor write into the seasons the user's real browser holds. It takes the
 * store's contents as the truth and discards what is in memory, which is what
 * lets a test page start from nothing. The `localStorage` import is skipped for
 * the same reason.
 *
 * It deliberately does **not** wait for the boot: where IndexedDB never answers
 * that is five seconds a page would spend on a store it is about to replace.
 * `storeGeneration` is what makes that safe — the boot's open, whenever it
 * finishes, finds itself superseded and touches nothing.
 */
export async function useStateStore(store) {
  state = structuredClone(EMPTY_STATE);
  // The store is the truth and what is in memory is discarded — and a record
  // of what this tab deleted is memory (section 16 point 1).
  deletedSeasons.clear();
  await openPrimary(store, { migrate: false });
  return { seasons: state.seasons.length };
}

// The boot goes last in this section, after every binding it reads. See
// `STORE_OPEN_TIMEOUT_MS` above for what a call placed earlier costs.
const booted = boot();

// --- how much room is left (6.5, 6.6) ---------------------------------------
//
// Two questions about the browser's own store, asked through the one file that
// reaches both stores. Neither is a fault: `persist()` being refused, and a
// store being 60% full, are *information*. 6.3's `.save-fault` card is for a
// write that has actually failed and must not be raised from here — nothing in
// this section touches `setFault`, and `tests/storage.html` asserts it.
//
// The same temporal-dead-zone rule as `boot()` applies: the two calls that
// start this off are at the bottom of the section, below every `let` they read.

/**
 * The `StorageManager` these questions are put to.
 *
 * `useStorageManager` is this section's `useStateStore`: the tests hand it a
 * stub, because a real `estimate()` answers with whichever machine is running
 * it and there is nothing deterministic in that to check.
 * `tests/live-store.html` is where the real one is exercised — under
 * `--virtual-time-budget`, which is how the suite is dumped, everything behind
 * the quota manager hangs, IndexedDB included (6.3). It is virtual time that
 * does that, not headlessness.
 */
let storageManager = globalThis.navigator?.storage ?? null;

let persistence = { state: 'unknown', asked: false, error: null };
/** The one in-flight (or settled) request, so the ask happens exactly once. */
let persistenceAsk = null;
/**
 * Bumped by every ask, checked after it: a request still outstanding when a
 * test swaps the manager — or one a Firefox user has left sitting in a prompt
 * — must not land on top of a newer answer. Same guard as `storeGeneration`.
 */
let persistenceGeneration = 0;

/** The last `{ok, usage, quota, error}`, or null before anything was read. */
let storageEstimate = null;
let estimateStale = true;
let estimating = null;

function markStorageStale() {
  estimateStale = true;
}

export function useStorageManager(manager) {
  storageManager = manager ?? null;
  persistenceGeneration += 1;
  persistence = { state: 'unknown', asked: false, error: null };
  persistenceAsk = null;
  storageEstimate = null;
  estimateStale = true;
  estimating = null;
  return storageManager;
}

/**
 * Asks the browser to keep the seasons — **once**, at boot, and never again.
 *
 * Memoised on purpose: `askPersistence` already skips the request for an
 * origin that is persistent, but a second *call* would still be a second
 * prompt in Firefox for anyone who said no. Nothing awaits this, so a prompt
 * left open costs the app nothing and gets no deadline: a user thinking about
 * a permission is not a timeout.
 */
export function requestPersistence() {
  if (persistenceAsk) return persistenceAsk;
  const mine = ++persistenceGeneration;
  persistenceAsk = askPersistence(storageManager).then((answer) => {
    if (mine !== persistenceGeneration) return persistence;
    persistence = answer;
    notify();
    return answer;
  });
  return persistenceAsk;
}

/** What the browser said, synchronously. `state` is `'unknown'` until it has. */
export function persistenceStatus() {
  return persistence;
}

/**
 * Reads the estimate if anything has been written since the last one, and says
 * whether the numbers actually moved — which is what lets a view re-render on
 * a new reading without re-reading on the render that follows.
 *
 * **Never polled.** It is called when the seasons page draws, and a write only
 * marks it stale; the number moves in megabytes over hours, and an estimate
 * ticking under a running episode would be noise.
 */
export async function refreshStorage() {
  if (storageEstimate && !estimateStale) return { changed: false, estimate: storageEstimate };
  if (estimating) return estimating;
  estimateStale = false;
  const before = storageEstimate;
  estimating = withDeadline(
    readEstimate(storageManager), STORE_OPEN_TIMEOUT_MS,
    `this browser did not report its storage use within ${STORE_OPEN_TIMEOUT_MS}ms`,
  )
    // A question about the store must never break the store, so even the
    // deadline lands as an answer rather than as a rejection at the caller.
    .catch((err) => ({ ok: false, usage: null, quota: null, error: err?.message || String(err) }))
    .then((answer) => {
      storageEstimate = answer;
      estimating = null;
      return {
        changed: !before || before.usage !== answer.usage || before.quota !== answer.quota,
        estimate: answer,
      };
    });
  return estimating;
}

/**
 * Everything a page needs to say how the seasons are being kept, as sentences
 * rather than numbers. `read` is false until an estimate has come back, so a
 * page can say nothing rather than guess.
 */
export function storageReport() {
  return {
    read: storageEstimate !== null,
    usage: storageEstimate?.usage ?? null,
    quota: storageEstimate?.quota ?? null,
    error: storageEstimate?.error ?? null,
    space: storageEstimate ? describeStorage(storageEstimate.usage, storageEstimate.quota) : null,
    persistence: describePersistence(persistence),
    persistenceState: persistence.state,
  };
}

// Asked once, here, for the same reason `boot()` sits where it does.
requestPersistence();

export function folderStatus() {
  return {
    supported: filesSupported(),
    connected: Boolean(folderMirror),
    name: folderMirror?.store.name ?? null,
    error: folderMirror?.error ?? null,
  };
}

/**
 * Seasons on disk win over seasons in this browser with the same id — the
 * folder is the durable record and may have been written by another window.
 * A season this browser has that the folder does not is kept and written out.
 */
function mergeSeasons(fromDisk, inMemory) {
  const onDisk = new Set(fromDisk.map((season) => season.id));
  return [...fromDisk, ...inMemory.filter((season) => !onDisk.has(season.id))];
}

async function adopt(store) {
  folderMirror = createMirror(store, `the folder ${store.name}/`);
  const fromDisk = await readAll(store);
  state = { version: 1, seasons: mergeSeasons(fromDisk, state.seasons) };
  // Both stores: the merge may have handed this browser seasons it has never
  // seen, and handed the folder ones only this browser knows.
  for (const mirror of mirrors()) mirror.markAll();
  notify();
  return { connected: true, name: store.name, loaded: fromDisk.length };
}

/** Asks for a folder and adopts what is in it. Must run from a click. */
export async function connectFolder() {
  const store = await pickFolder();
  return adopt(store);
}

/**
 * Adopts a store that did not come from the picker.
 *
 * `connectFolder` is this plus the gesture the File System Access API insists
 * on, and that gesture is exactly why the mirror could only ever be reasoned
 * about rather than checked: `tests/storage.html` hands this a `memoryStore()`
 * and then watches real files appear and disappear as the store is used.
 */
export function useFolderStore(store) {
  return adopt(store);
}

/**
 * Reconnects to last visit's folder without prompting, which is what makes
 * "restart and carry on" work. Returns null when Chrome no longer holds the
 * grant — the UI then offers a button, because asking again needs a gesture.
 */
export async function reconnectFolder({ interactive = false } = {}) {
  const store = await restoreFolder({ interactive });
  if (!store) return null;
  return adopt(store);
}

/** Re-reads the folder, discarding whatever this browser holds for those seasons. */
export async function reloadFolder() {
  if (!folderMirror) return null;
  const fromDisk = await readAll(folderMirror.store);
  state = { version: 1, seasons: mergeSeasons(fromDisk, []) };
  // The browser's own store is brought into line with the folder. Records for
  // a season the folder does not have are left where they are and simply stop
  // being listed in the index, which is the only thing `readAll` follows.
  primaryMirror?.markAll();
  notify();
  return { loaded: fromDisk.length };
}

export async function disconnectFolder() {
  // The queue goes with the mirror, so there is nothing left to clear.
  folderMirror = null;
  await forgetFolder();
  notifyFaults();
  notify();
}

// --- UI preferences ---------------------------------------------------------
// Kept apart from season data: these are how one browser looks, not what
// happened in the game, and they must never travel with an exported season.
// They still live here because `store.js` owns every localStorage key.

const PREFS_KEY = 'treacheroustoads.prefs.v1';

function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

let prefs = loadPrefs();

export function getPref(key, fallback = null) {
  return prefs[key] ?? fallback;
}

export function setPref(key, value) {
  prefs = { ...prefs, [key]: value };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch (err) {
    console.warn('[store] could not save preference', key, err);
  }
  return value;
}

export function getSeasons() {
  return state.seasons;
}

export function getSeason(id) {
  return state.seasons.find((season) => season.id === id) ?? null;
}

export function getDay(seasonId, dayNumber) {
  const season = getSeason(seasonId);
  if (!season) return null;
  return season.days.find((day) => day.number === Number(dayNumber)) ?? null;
}

function newId(prefix) {
  const random =
    globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
  return `${prefix}_${random}`;
}

/**
 * A player is configured as a model and nothing else. Players choose their own
 * names during the first day, so `name` stays null until the game fills it in.
 * Colour is assigned here and never changes (PROJECT.md 1.4).
 *
 * `molly` hosts and `editor` is the Video Editor that cuts the episode
 * (PROJECT.md 1.6); both are models chosen alongside the cast.
 *
 * @param {{name: string, players: Array, molly: object, editor: object}} config
 */
export function createSeason({ name, players, molly, editor }) {
  const season = {
    id: newId('season'),
    name: name.trim(),
    createdAt: new Date().toISOString(),
    status: 'configured',
    molly: { modelId: molly.modelId, modelName: molly.modelName || molly.modelId },
    // The Video Editor is optional; without one the episode keeps every beat.
    editor: editor?.enabled === false
      ? { enabled: false }
      : { enabled: true, modelId: editor.modelId, modelName: editor.modelName || editor.modelId },
    players: players.map((player, index) => ({
      id: newId('player'),
      seat: index + 1,
      name: null,
      color: colorForSeat(index + 1),
      modelId: player.modelId,
      modelName: player.modelName || player.modelId,
    })),
    // A season always opens on Day 1, ungenerated. Later days are appended as
    // the season plays out (milestone 1.3 and beyond).
    days: [makeDay(1)],
  };
  state.seasons.push(season);
  persist({ seasonId: season.id, index: true });
  return season;
}

/**
 * The configuration of an existing season, ready to be edited and created again
 * (PROJECT.md 1.5). Only the line-up is copied — never the cast's chosen names,
 * their roles, or a single day of what happened, because those are the run and
 * not the configuration.
 */
export function configDraftFrom(season) {
  if (!season) return null;
  return {
    name: `${season.name} (copy)`,
    molly: { modelId: season.molly?.modelId ?? '', modelName: season.molly?.modelName ?? '' },
    editor: season.editor?.enabled === false
      ? { enabled: false, modelId: '', modelName: '' }
      : { enabled: true, modelId: season.editor?.modelId ?? '', modelName: season.editor?.modelName ?? '' },
    players: season.players.map((player) => ({
      modelId: player.modelId,
      modelName: player.modelName ?? player.modelId,
    })),
  };
}

// --- a season in a file (6.7) -----------------------------------------------
//
// The export half is pure and lives in `storage/transfer.js`. This is the half
// that can lose data, and the rule that stops it is one sentence:
//
// **An import never overwrites anything.** It always creates a new season, with
// a new id, even when the file was written by this browser five minutes ago;
// where the name collides the new one is suffixed. That is the whole safety
// argument for the feature — there is no confirmation to get wrong and no way
// to lose a day to a mis-click, so there is no confirmation at all. The seasons
// page says it in one line, because somebody who expects a merge would
// otherwise find two copies and delete the wrong one.
//
// Player ids are kept exactly as they were, and that is not laziness: every log
// entry's `actorId` and `audience`, every checkpoint's cast and every note is
// keyed on them, so reissuing them would import a season whose days are about
// nobody. Ids only have to be unique within a season, which `getSeason` scopes.

/**
 * Imports a season from the text of an exported file.
 *
 * Refuses a file that is not ours by its `format` and `version` stamp, and says
 * what was wrong; tolerates a day it cannot read, drops it, and counts it. The
 * result is meant to be shown: how many days came in, how many were dropped,
 * and what the season ended up being called.
 *
 * @returns {{ok: true, season, days: number, dropped: number, withoutLog: number,
 *   renamed: boolean, reopened: boolean} | {ok: false, reason: string}}
 */
export function importSeasonFile(text) {
  const read = readSeasonFile(text);
  if (!read.ok) return read;

  const name = uniqueName(read.season.name, state.seasons.map((season) => season.name));
  // A season always has a day 1 (`createSeason`), so a file whose days were all
  // unreadable becomes a configured season rather than one with nothing in it.
  const reopened = read.days.length === 0;
  // Three fields are replaced and everything else is carried through untouched:
  // the id has to be new, the name may have had to be suffixed, and the day
  // list is rebuilt from the days that actually survived rather than from the
  // numbers the file's config claimed. **Spread first and override** rather
  // than destructuring the three out — overriding a key keeps its position, so
  // the season that arrives has the same shape as the one that left and the two
  // can be compared as files.
  const season = {
    ...read.season,
    id: newId('season'),
    name,
    days: reopened ? [makeDay(1)] : read.days,
  };

  state.seasons.push(season);
  persist({ seasonId: season.id, index: true });
  return {
    ok: true,
    season,
    days: read.days.length,
    dropped: read.dropped,
    withoutLog: read.withoutLog,
    renamed: name !== String(read.season.name ?? '').trim(),
    reopened,
  };
}

/** Copies a season's configuration into a brand-new, unplayed season (1.5). */
export function duplicateSeason(id) {
  const draft = configDraftFrom(getSeason(id));
  return draft ? createSeason(draft) : null;
}

export function makeDay(number) {
  return { number, status: 'pending', generatedAt: null, scenes: [], log: null, checkpoint: null };
}

/**
 * Saves what a generation run produced: the episode scenes the player replays,
 * the raw day log behind them, and the checkpoint a stopped run resumes from
 * (1.10). Called at every phase boundary, so a stopped run keeps what it got.
 */
export function saveDayProgress(seasonId, dayNumber, {
  scenes, log, status, checkpoint, checkpoints, competition, competitionResult,
}) {
  const day = getDay(seasonId, dayNumber);
  if (!day) return null;
  if (scenes) day.scenes = scenes;
  if (log) {
    day.log = {
      entries: log.entries,
      notes: log.notes,
      occupancy: log.occupancy,
      items: log.items ?? {},
      step: log.step,
      // Kept so a resumed run keeps counting ids where the last one stopped.
      nextId: log.nextId,
    };
  }
  if (checkpoint !== undefined) day.checkpoint = checkpoint;
  // Every action's snapshot, so a finished day can be remade from any line (2.2).
  if (checkpoints !== undefined) day.checkpoints = checkpoints;
  if (competition !== undefined) day.competition = competition;
  // How that competition went, as Molly judged it (2.31) — kept beside the plan
  // so a replayed day announces the same result rather than judging it twice.
  if (competitionResult !== undefined) day.competitionResult = competitionResult;
  if (status) day.status = status;
  if (status === 'generated') day.generatedAt = new Date().toISOString();
  persist({ seasonId, dayNumber });
  return day;
}

/** Players choose their names during day 1, so the cast has to be written back. */
export function savePlayers(seasonId, players) {
  const season = getSeason(seasonId);
  if (!season) return null;
  for (const update of players) {
    const player = season.players.find((candidate) => candidate.id === update.id);
    if (!player) continue;
    player.name = update.name ?? player.name;
    player.profession = update.profession ?? player.profession;
    if (update.role) player.role = update.role;
  }
  persist({ seasonId });
  return season;
}

/**
 * Adds the next day once the previous one is generated. Roles, removals and the
 * sealed overnight choice all live on the season/day, so the new day picks up
 * where the last one left off.
 */
export function addNextDay(seasonId) {
  const season = getSeason(seasonId);
  if (!season) return null;
  const last = season.days.at(-1);
  if (!last || last.status !== 'generated') return null;
  const next = makeDay(last.number + 1);
  // The envelope Molly opens at breakfast.
  next.overnight = last.overnight ?? null;
  season.days.push(next);
  persist({ seasonId, dayNumber: next.number, index: true });
  return next;
}

// --- taking a day back (6.1) ------------------------------------------------
//
// Removing a day is **not** removing a file. A day writes onto the *season*:
// Molly deals the roles at the choosing, the Round Table and the night take
// people out, The Pond Shield changes hands, the players choose their names,
// the competition Molly must not repeat is added to a list, and a side can win.
// `saveOutcome` below is where all of that lands, and its own comment says why
// it is season state rather than day state.
//
// So dropping only the day would leave a season that contradicts itself — a
// player removed by a vote that no longer happened, a role dealt by a choosing
// that is gone, a winner for a season still in play. That is the same class of
// bug as section 3 point 1, where the stage and the prompts disagreed about who
// was still playing, and it cost an iteration to find. The inverse of a day,
// not a delete button.
//
// The rollback target already exists: `snapshotDay` captures precisely those
// fields, and `saveDayProgress` keeps the last one as `day.checkpoint`. A
// completed day's final checkpoint is the state at the end of that day, which
// is the state at the start of the day after it. So **to remove day N, restore
// day N-1's checkpoint** — exact, cheap, no replay, and it works on the seasons
// already on disk.

/**
 * Writes a rolled-back value, or removes the property when there is nothing to
 * write. Deleting rather than storing `null` is what lets undoing day 1 leave
 * players that look exactly like `createSeason` made them, instead of ones
 * carrying a row of nulls a freshly configured season has never had.
 */
function rollbackField(object, key, value) {
  if (value === null || value === undefined || value === false) delete object[key];
  else object[key] = value;
}

/**
 * Puts the season-level state a checkpoint captured back on the season.
 *
 * Deliberately *not* the previous day's own fields: `day.overnight` belongs to
 * the day that sealed it and nothing after day N-1 ever rewrites it, so it is
 * already correct.
 */
function applyRollback(season, target) {
  for (const saved of target.players ?? []) {
    const player = season.players.find((candidate) => candidate.id === saved.id);
    if (!player) continue;
    rollbackField(player, 'name', saved.name ?? null);
    rollbackField(player, 'profession', saved.profession ?? null);
    rollbackField(player, 'role', saved.role ?? null);
    rollbackField(player, 'removed', saved.removed ?? null);
    rollbackField(player, 'pondShield', saved.pondShield ?? null);
  }
  rollbackField(season, 'pastCompetitions',
    target.pastCompetitions?.length ? [...target.pastCompetitions] : null);
  // `season.winner` is a **cache** of a rule about the living cast, so it is
  // recomputed from the cast this rollback has just restored rather than taken
  // from the checkpoint's copy of it. A checkpoint is written at a phase
  // boundary and the day view only learns the winner on `done`, so a day that
  // *ended* the season still carries `winner: null` in its own last snapshot;
  // trusting that would quietly put a finished season back in play.
  // `winner()` reads roles, and before day 1 has dealt any it would call an
  // empty cast for the Frogs — hence the guard rather than a bare call.
  const dealt = season.players.some((player) => player.role);
  rollbackField(season, 'winner', target.winner ?? (dealt ? winnerOf(season) : null));
}

/**
 * The rollback target for day 1: freshly configured. Players choose their own
 * names and professions on day 1, so those go back to nothing too — every view
 * already falls back to `Player {seat}`, which is a rule rather than a habit.
 */
function configuredState(season) {
  return { players: season.players.map((player) => ({ id: player.id })), pastCompetitions: [], winner: null };
}

/**
 * Removes a season's **last** day and undoes everything it did (6.1).
 *
 * `dayNumber` is checked rather than assumed: this is the single gate, and a
 * caller naming any day but the last one is refused. So is a day whose
 * predecessor carries no checkpoint — a day generated before checkpoints
 * existed — because there is then no state to come back to, and guessing,
 * replaying or half-removing are all worse than saying so. Refusing is this
 * codebase's habit for exactly this situation.
 *
 * A season always has a day 1 (`createSeason`), so removing the only day
 * reopens a pending one rather than leaving a season with nothing in it.
 *
 * @returns {{ok: true, removed: number, restoredTo: ?number, reopened: boolean}
 *   | {ok: false, reason: string}} — never a bare boolean, which could not
 *   explain a refusal to the person who asked for it.
 */
export function removeLastDay(seasonId, dayNumber = null) {
  const season = getSeason(seasonId);
  if (!season) return { ok: false, reason: 'There is no such season.' };
  const last = season.days.at(-1);
  if (!last) return { ok: false, reason: 'This season has no days to remove.' };
  if (dayNumber !== null && Number(dayNumber) !== last.number) {
    return {
      ok: false,
      reason: `Only the last day of a season can be removed, and that is day ${last.number}.`,
    };
  }

  const previous = season.days.at(-2) ?? null;
  if (previous && !previous.checkpoint) {
    return {
      ok: false,
      reason: `Day ${previous.number} carries no checkpoint, so there is no state to put the season `
        + `back to. Generate day ${previous.number} again before removing day ${last.number}.`,
    };
  }

  applyRollback(season, previous ? previous.checkpoint : configuredState(season));
  season.days.pop();
  const reopened = season.days.length === 0;
  if (reopened) season.days.push(makeDay(1));

  persist({
    seasonId,
    // The number no longer names a day, so the season file is rewritten (its
    // day list is shorter) and no day file is written with it — except when a
    // fresh day 1 has just been reopened, which is exactly what should be.
    dayNumber: last.number,
    removedDay: { seasonId, dayNumber: last.number },
    index: true,
  });
  return { ok: true, removed: last.number, restoredTo: previous?.number ?? null, reopened };
}

/** Everything the ceremonies decided, written back to the stored season. */
export function saveOutcome(seasonId, { players, overnight, dayNumber, winner, pastCompetitions }) {
  const season = getSeason(seasonId);
  if (!season) return null;
  for (const update of players ?? []) {
    const player = season.players.find((candidate) => candidate.id === update.id);
    if (!player) continue;
    if (update.role) player.role = update.role;
    if (update.removed !== undefined) player.removed = update.removed;
    if (update.pondShield !== undefined) player.pondShield = update.pondShield;
  }
  const day = dayNumber ? getDay(seasonId, dayNumber) : null;
  if (day && overnight !== undefined) day.overnight = overnight;
  if (winner) season.winner = winner;
  // Molly must not invent the same competition twice, so what she has already
  // run is season state, not day state.
  if (pastCompetitions) season.pastCompetitions = [...pastCompetitions];
  persist({ seasonId, dayNumber });
  return season;
}

export function updateSeason(id, patch) {
  const season = getSeason(id);
  if (!season) return null;
  Object.assign(season, patch);
  persist({ seasonId: id, index: true });
  return season;
}

export function deleteSeason(id) {
  const index = state.seasons.findIndex((season) => season.id === id);
  if (index === -1) return false;
  state.seasons.splice(index, 1);
  // Remembered for the life of the tab: the index is merged rather than
  // replaced now, and without this a deleted season's row would be kept as
  // though another tab had created it (section 16 point 1).
  deletedSeasons.add(id);
  persist({ removedId: id, index: true });
  return true;
}

export const MIN_PLAYERS = 5;

/**
 * Validates a season configuration. Returns a map of field -> message; an
 * empty object means the configuration is valid.
 */
export function validateSeasonConfig({ name, players, molly, editor }) {
  const errors = {};
  if (!name || !name.trim()) errors.name = 'Give the season a name.';
  if (!molly?.modelId) errors.molly = 'Molly needs a model to host with.';
  if (editor?.enabled !== false && !editor?.modelId) errors.editor = 'The Video Editor needs a model, or turn it off.';

  if (players.length < MIN_PLAYERS) {
    errors.players = `A season needs at least ${MIN_PLAYERS} players (${players.length} so far).`;
  } else if (players.some((player) => !player.modelId)) {
    const missing = players.filter((player) => !player.modelId).length;
    errors.players = `Every player needs a model — ${missing} still unassigned.`;
  }

  // Two players may share a model: the same model playing against itself is a
  // legitimate matchup, and they are separate players in the game.

  return errors;
}
