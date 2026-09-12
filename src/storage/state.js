// The store the app always writes to (PROJECT.md 6.3).
//
// It used to be one `localStorage` key — `treacheroustoads.state.v1` — holding
// every season and every day of each as a single JSON string. A 10-player day
// is about 3MB of that string on its own, the browser's budget for the whole
// key is about 5MB, and a `setItem` past the budget throws. The throw was
// caught and logged, so the day was gone on the next reload with nothing on
// screen having said so. That is how day 1 of "Game of 10 Players" was lost.
//
// IndexedDB has no such cap, and it is already a dependency: `files.js` keeps
// the folder handle there. What is new here is that the seasons live in it too,
// **behind the same interface a folder and `memoryStore()` already present** —
// read / write / remove / removeTree / list over slash-separated paths — so
// `vault.js` writes into it unchanged and a day is one record rather than a
// slice of one enormous one. Per-day records are the point: a beat's save
// rewrites one day, not the whole archive.
//
// Records hold the objects themselves rather than JSON text. IndexedDB
// structured-clones on `put`, which is a snapshot exactly as `JSON.stringify`
// was, without building a multi-megabyte string on the main thread first.

import { INDEX_FILE, writeSeason, writeIndex } from './vault.js';

export const DB_NAME = 'treacheroustoads.state';
const DB_STORE = 'files';
const DB_VERSION = 1;

/** Where the seasons lived before 6.3. Read once, then left alone for good. */
export const LEGACY_KEY = 'treacheroustoads.state.v1';

export function idbSupported() {
  return typeof globalThis.indexedDB === 'object' && globalThis.indexedDB !== null;
}

// --- how much room is left, and whether the browser may take it (6.5, 6.6) ---
//
// IndexedDB is "best-effort" by default: the browser is allowed to evict the
// whole origin under disk pressure. `navigator.storage.persist()` asks for an
// exemption, and `navigator.storage.estimate()` says how much of the allowance
// is gone. Both live behind the quota manager, so both are guarded the same
// way — absent in older browsers and in some contexts, and able to reject.
//
// **A refused request is information, not a fault.** Chrome usually grants
// silently, Firefox prompts and Safari decides on its own rules; all three
// answers are normal and none of them means anything is broken. 6.3's
// `.save-fault` card is for a write that actually failed, and is deliberately
// not dismissible because losing it costs a day. Nothing here may borrow it: a
// store that is 60% full has failed at nothing.

/**
 * Where "there is plenty of room" turns into "do something about it".
 *
 * The quota is a browser's current opinion and moves with free disk, so this
 * is not a cliff edge and there is no sense in setting it close to one. Four
 * fifths is where the remaining fifth of an *approximate* number stops being
 * comfortably more than the ~30MB a single big day can take, which is the unit
 * that matters here.
 */
export const STORAGE_WARN_AT = 0.8;

/**
 * Bytes, rounded hard. Decimal units, because that is what a browser's own
 * quota reporting means by MB — and there is no point being precise about a
 * number the browser has already coarsened.
 */
/**
 * A byte count, or NaN for anything that is not one. `Number(null)` is 0 and
 * `Number('')` is 0, and a browser that did not report a figure must not be
 * read as having reported nought bytes.
 */
function toBytes(value) {
  return typeof value === 'number' ? value : NaN;
}

export function formatBytes(bytes) {
  const size = toBytes(bytes);
  if (!Number.isFinite(size) || size < 0) return null;
  if (size < 1e6) return 'less than 1 MB';
  if (size < 1e9) return `${Math.round(size / 1e6)} MB`;
  if (size < 1e10) return `${(size / 1e9).toFixed(1)} GB`;
  return `${Math.round(size / 1e9)} GB`;
}

/**
 * A hedged figure. Every number here is an approximation the browser has
 * already coarsened, so each one is wrapped in "about" — except the smallest
 * bucket, which is its own hedge: "about less than 1 MB" is how a real browser
 * first read this sentence back, and it is nonsense.
 */
function approxBytes(bytes) {
  const said = formatBytes(bytes);
  return said === 'less than 1 MB' ? said : `about ${said}`;
}

/** A share of the quota, rounded to whole percent and never to a fake zero. */
function formatShare(fraction) {
  if (fraction < 0.005) return 'under 1%';
  return `${Math.round(fraction * 100)}%`;
}

function sentenceCase(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * How full the browser's store is, as a sentence.
 *
 * Pure, so the wording is checked as a string rather than by looking at a page
 * — the same reason `estimateNote()` and `removalWarning()` are. Note that
 * every number in it is hedged with "about": `quota` is an approximation that
 * moves with free disk, and drawing a precise-looking gauge on it would claim
 * an accuracy the browser has not given.
 *
 * @returns {{known: boolean, fraction: ?number, warn: boolean, text: string,
 *   advice: ?string}}
 */
export function describeStorage(usage, quota, { warnAt = STORAGE_WARN_AT } = {}) {
  const used = toBytes(usage);
  const room = toBytes(quota);
  if (!Number.isFinite(used) || !Number.isFinite(room) || used < 0 || room <= 0) {
    return {
      known: false,
      fraction: null,
      warn: false,
      text: 'This browser does not say how much room the seasons have.',
      advice: null,
    };
  }
  const fraction = used / room;
  const warn = fraction >= warnAt;
  return {
    known: true,
    fraction,
    warn,
    text: `${sentenceCase(approxBytes(used))} of ${approxBytes(room)} used in this browser`
      + ` — ${formatShare(fraction)}.`,
    advice: warn
      ? 'Save the seasons to a folder on disk, or remove one you have finished with,'
        + ' before the browser runs out of room.'
      : null,
  };
}

/**
 * What the browser said when asked to keep the seasons, as a sentence — or
 * null while nothing has been asked yet, because a page must not report an
 * answer it does not have.
 */
export function describePersistence({ state } = {}) {
  switch (state) {
    case 'persistent':
      return { persistent: true, text: 'The browser has agreed to keep them: they will not be cleared to make room.' };
    case 'best-effort':
      return { persistent: false, text: 'The browser has not made them persistent, so it may clear them to make room. A folder on disk is the copy it cannot touch.' };
    case 'unsupported':
      return { persistent: false, text: 'This browser does not offer persistent storage, so it may clear them to make room.' };
    case 'error':
      return { persistent: false, text: 'The browser would not say whether it will keep them.' };
    default:
      return null;
  }
}

/**
 * What two tabs can and cannot do, as a sentence (section 16 point 3).
 *
 * Pure and beside `describeStorage`/`describePersistence` for their reason:
 * the wording is then checked as a string rather than by looking at a page.
 * And in their **register** too — this is information, not a fault. Nothing
 * here may raise 6.3's `.save-fault` card: two tabs being open is normal, and
 * the list is now merged rather than replaced (16.1), so nothing has gone
 * wrong. What is left to say is what is still not safe.
 *
 * Three answers, and `null` is one of them:
 *
 * - **No channel.** The browser cannot tell tabs about each other, so a second
 *   tab is invisible and stays stale until it is reloaded. Said always, because
 *   without a channel this tab cannot know whether there is another one.
 * - **No other tab has spoken.** Nothing to say: `null`, like
 *   `describePersistence` before an answer has come back. A permanent warning
 *   about a situation that is not happening is how a notice stops being read.
 * - **Another tab is there.** What holds, and then the one thing that does not.
 *
 * @returns {?{known: boolean, others: number, text: string, advice: ?string}}
 */
export function describeTabs({ channel = false, others = 0, deferred = false } = {}) {
  if (!channel) {
    return {
      known: false,
      others: 0,
      text: 'This browser cannot tell tabs about each other, so a second tab open on these'
        + ' seasons will not see what this one writes until it is reloaded.',
      advice: null,
    };
  }
  if (!others) return null;
  return {
    known: true,
    others,
    text: (others === 1 ? 'Another tab has' : `${others} other tabs have`)
      + ' this app open. Neither can drop a season the other made, and each re-reads when'
      + ' the other writes.'
      + (deferred ? ' This one is busy, so it will re-read as soon as it is not.' : ''),
    advice: 'Two tabs must not generate at the same time: a save writes a whole season back'
      + ' from what that tab remembers, so the last one decides its day list — and a season'
      + ' deleted in one tab comes back if the other is still generating it.',
  };
}

/**
 * Asks, once, that this origin's storage be exempt from automatic eviction.
 *
 * `persisted()` comes first, so an origin that is already persistent never
 * asks again — Firefox turns the request into a prompt, and prompting somebody
 * on every page load for something they have already granted is the loop this
 * is written to avoid.
 *
 * Never throws: a manager that is absent, or a `persist()` that rejects, is an
 * answer about the browser rather than a failure of the app.
 *
 * @returns {Promise<{state: 'persistent'|'best-effort'|'unsupported'|'error',
 *   asked: boolean, error: ?string}>}
 */
export async function askPersistence(manager) {
  if (!manager || typeof manager.persist !== 'function') {
    return { state: 'unsupported', asked: false, error: null };
  }
  try {
    if (typeof manager.persisted === 'function' && await manager.persisted()) {
      return { state: 'persistent', asked: false, error: null };
    }
    const granted = await manager.persist();
    return { state: granted ? 'persistent' : 'best-effort', asked: true, error: null };
  } catch (err) {
    return { state: 'error', asked: true, error: err?.message || String(err) };
  }
}

/**
 * `navigator.storage.estimate()`, guarded. Both fields are approximations the
 * browser deliberately coarsens, and either may be missing.
 *
 * @returns {Promise<{ok: boolean, usage: ?number, quota: ?number, error: ?string}>}
 */
export async function readEstimate(manager) {
  if (!manager || typeof manager.estimate !== 'function') {
    return { ok: false, usage: null, quota: null, error: 'this browser does not report storage use' };
  }
  try {
    const answer = (await manager.estimate()) ?? {};
    return { ok: true, usage: answer.usage ?? null, quota: answer.quota ?? null, error: null };
  } catch (err) {
    return { ok: false, usage: null, quota: null, error: err?.message || String(err) };
  }
}

function openDb(name) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, DB_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(DB_STORE)) request.result.createObjectStore(DB_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('another tab is holding the season store open'));
  });
}

function transact(db, mode, run) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, mode);
    const request = run(tx.objectStore(DB_STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    tx.onabort = () => reject(tx.error ?? new Error('the season store rejected the write'));
  });
}

/**
 * Read, change, write — in **one** `readwrite` transaction (section 16 point 1).
 *
 * The index is shared state between tabs, and a read-then-write through two
 * separate transactions has a window in it: both tabs read the same list and
 * the second write loses the first. IndexedDB serialises transactions on an
 * object store — across tabs of the same origin, not merely within one page —
 * so a `get` followed by a `put` inside one transaction closes that window
 * properly rather than narrowing it.
 *
 * `apply` must therefore be **synchronous**. An `await` between the `get` and
 * the `put` returns to the event loop, and a transaction with no pending
 * request commits — the `put` then throws `TransactionInactiveError`. That is
 * why `mergeIndex` is pure and synchronous, and why this takes a function
 * rather than a value.
 */
function transactUpdate(db, path, apply) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    const store = tx.objectStore(DB_STORE);
    const get = store.get(path);
    get.onerror = () => reject(get.error);
    get.onsuccess = () => {
      let next = null;
      try {
        next = apply(get.result === undefined ? null : get.result);
      } catch (err) {
        // The caller's own fault, not the store's — but a half-applied
        // transaction must not commit, so it goes back with nothing written.
        try { tx.abort(); } catch { /* already gone */ }
        reject(err);
        return;
      }
      const put = store.put(next, path);
      put.onsuccess = () => resolve(next);
      put.onerror = () => reject(put.error);
    };
    tx.onabort = () => reject(tx.error ?? new Error('the season store rejected the write'));
  });
}

/** Every key at or under `path`, which is what removing a season means here. */
export function keysUnder(path, keys) {
  return keys.map(String).filter((key) => key === path || key.startsWith(`${path}/`));
}

/** Record names directly inside `path`, without their directories. */
export function namesIn(path, keys) {
  const prefix = path ? `${path}/` : '';
  return keys
    .map(String)
    .filter((key) => key.startsWith(prefix) && !key.slice(prefix.length).includes('/'))
    .map((key) => key.slice(prefix.length));
}

/**
 * The store the app always writes to: IndexedDB behind the folder's interface.
 *
 * One connection is kept open and shared — a season's save is several records
 * and reopening the database for each of them is the slowest way to do it. A
 * connection that dies is dropped rather than remembered, so the next call
 * reopens instead of failing for ever.
 *
 * `name` exists so the tests can drive a real IndexedDB of their own without
 * writing into the one the user's seasons live in.
 *
 * @returns {{name, kind, read, write, update, remove, removeTree, list, close}}
 */
export function idbStore(name = DB_NAME) {
  let connection = null;

  async function db() {
    if (!idbSupported()) throw new Error('this browser has no IndexedDB, so seasons cannot be saved');
    if (!connection) {
      connection = openDb(name).catch((err) => { connection = null; throw err; });
    }
    return connection;
  }

  /** Every key, which is a handful per season — cheap, and obviously correct. */
  async function keys() {
    return transact(await db(), 'readonly', (store) => store.getAllKeys());
  }

  return {
    name,
    kind: 'indexeddb',

    async read(path) {
      const value = await transact(await db(), 'readonly', (store) => store.get(path));
      // A missing record is a legitimate answer, exactly as a missing file is:
      // the season simply has no day 3.
      return value === undefined ? null : value;
    },

    async write(path, data) {
      await transact(await db(), 'readwrite', (store) => store.put(data, path));
      return path;
    },

    /**
     * The one thing this store can do that a folder cannot: change a record
     * without another tab getting in between (section 16 point 1). `apply` is
     * handed the current value, or null, and must return the new one
     * **synchronously** — see `transactUpdate`.
     */
    async update(path, apply) {
      return transactUpdate(await db(), path, apply);
    },

    async remove(path) {
      await transact(await db(), 'readwrite', (store) => store.delete(path));
      return true;
    },

    async removeTree(path) {
      const doomed = keysUnder(path, await keys());
      if (!doomed.length) return false;
      const handle = await db();
      for (const key of doomed) await transact(handle, 'readwrite', (store) => store.delete(key));
      return true;
    },

    async list(path) {
      return namesIn(path, await keys());
    },

    /** Only the tests need this, and only so they can delete their database. */
    async close() {
      if (!connection) return;
      const handle = await connection.catch(() => null);
      connection = null;
      handle?.close();
    },
  };
}

// --- bringing the old seasons across ----------------------------------------

/** The raw `localStorage` value, or null. Reading it may itself throw. */
export function readLegacyState() {
  return globalThis.localStorage?.getItem(LEGACY_KEY) ?? null;
}

/**
 * The seasons in a legacy blob that can actually be written out.
 *
 * A season with no id, or no day list, would throw inside `writeSeason` and
 * take the whole migration down with it. Skipping it is the reading `readAll`
 * already takes of a season whose files have gone missing: what can be brought
 * across is brought across, and one broken record does not cost the rest.
 */
export function usableSeasons(raw) {
  let parsed = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || !Array.isArray(parsed.seasons)) return null;
  return parsed.seasons
    .filter((season) => season && typeof season.id === 'string' && Array.isArray(season.days))
    .map((season) => ({
      ...season,
      days: season.days.filter((day) => day && Number.isFinite(Number(day.number))),
    }));
}

/**
 * Imports the old `localStorage` seasons into a store that has never been
 * written, and **leaves `localStorage` exactly as it was**.
 *
 * The `localStorage` copy is deliberately not deleted and never written again:
 * it is the only backup of anything created before 6.3, it costs nothing to
 * keep, and deleting the previous home of a user's data during the very
 * migration that moves it is not a confidence this iteration has earned.
 *
 * **"Never been written" is the presence of the index record, not an empty
 * season list.** A user who deleted their last season has an index that lists
 * none, and re-importing over that would resurrect what they threw away. So
 * the index is written on the first boot whatever happens, including when there
 * is nothing to import and when what is there is unreadable — one stamp, one
 * import, for ever.
 *
 * @returns {{imported: number, reason: string, seasons: Array}}
 */
export async function importLegacyState(store, { readLegacy = readLegacyState } = {}) {
  if (await store.read(INDEX_FILE)) {
    return { imported: 0, reason: 'the store has been written before', seasons: [] };
  }

  let raw = null;
  let unreadable = false;
  try {
    raw = readLegacy();
  } catch {
    // A browser that refuses localStorage outright. Nothing to bring across,
    // and nothing to complain about either.
    unreadable = true;
  }

  const seasons = raw ? usableSeasons(raw) : null;
  if (!seasons?.length) {
    await writeIndex(store, []);
    return {
      imported: 0,
      seasons: [],
      reason: unreadable
        ? 'localStorage could not be read'
        : !raw
          ? 'there was nothing saved in this browser'
          : seasons
            ? 'the saved seasons were empty'
            : 'the saved value could not be parsed',
    };
  }

  for (const season of seasons) await writeSeason(store, season);
  await writeIndex(store, seasons);
  return {
    imported: seasons.length,
    seasons,
    reason: `brought ${seasons.length} season(s) across from ${LEGACY_KEY}`,
  };
}
