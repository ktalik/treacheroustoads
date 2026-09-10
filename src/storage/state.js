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
 * @returns {{name, kind, read, write, remove, removeTree, list, close}}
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
