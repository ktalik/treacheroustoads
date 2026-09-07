// A tiny filesystem, so seasons, logs and episodes can live in real files
// (PROJECT.md 1.10) instead of only in `localStorage`.
//
// There is no build step and no backend, so the only way to write a file the
// user can open, back up and hand to somebody else is the File System Access
// API. It needs a real gesture to pick a folder once; after that the handle is
// kept in IndexedDB and the app reconnects on its own whenever Chrome still
// remembers the grant.
//
// Everything here is behind one small interface — read / write / remove / list
// over slash-separated paths — so `memoryStore()` can stand in for a folder in
// the tests, which have no picker and must never touch the user's disk.

const DB_NAME = 'treacheroustoads';
const DB_STORE = 'handles';
const HANDLE_KEY = 'folder';

export function filesSupported() {
  return typeof globalThis.showDirectoryPicker === 'function';
}

// --- the handle, remembered between visits -----------------------------------

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(DB_STORE)) request.result.createObjectStore(DB_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transact(db, mode, run) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, mode);
    const request = run(tx.objectStore(DB_STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function rememberHandle(handle) {
  try {
    const db = await openDb();
    await transact(db, 'readwrite', (store) => store.put(handle, HANDLE_KEY));
    db.close();
  } catch (err) {
    console.warn('[files] could not remember the folder', err);
  }
}

async function savedHandle() {
  try {
    const db = await openDb();
    const handle = await transact(db, 'readonly', (store) => store.get(HANDLE_KEY));
    db.close();
    return handle ?? null;
  } catch {
    return null;
  }
}

export async function forgetFolder() {
  try {
    const db = await openDb();
    await transact(db, 'readwrite', (store) => store.delete(HANDLE_KEY));
    db.close();
  } catch { /* nothing to forget */ }
}

/** Asks the user for a folder. Must be called from a click. */
export async function pickFolder() {
  const handle = await globalThis.showDirectoryPicker({ id: 'treacheroustoads', mode: 'readwrite' });
  await rememberHandle(handle);
  return directoryStore(handle);
}

/**
 * The folder from last time, if Chrome still holds the grant.
 *
 * `interactive` asks for it back, which needs a gesture; without it this
 * returns null rather than prompting, so an ordinary page load stays silent.
 */
export async function restoreFolder({ interactive = false } = {}) {
  if (!filesSupported()) return null;
  const handle = await savedHandle();
  if (!handle) return null;
  const options = { mode: 'readwrite' };
  let state = await handle.queryPermission?.(options);
  if (state !== 'granted' && interactive) state = await handle.requestPermission?.(options);
  if (state !== 'granted') return null;
  return directoryStore(handle);
}

// --- the store ---------------------------------------------------------------

/**
 * @param {FileSystemDirectoryHandle} root
 * @returns {{name, read, write, remove, removeTree, list}}
 */
export function directoryStore(root) {
  async function dirFor(parts, { create = false } = {}) {
    let handle = root;
    for (const part of parts) {
      handle = await handle.getDirectoryHandle(part, { create });
    }
    return handle;
  }

  return {
    name: root.name,
    kind: 'folder',

    async read(path) {
      const parts = path.split('/');
      const fileName = parts.pop();
      try {
        const dir = await dirFor(parts);
        const file = await (await dir.getFileHandle(fileName)).getFile();
        return JSON.parse(await file.text());
      } catch {
        // A missing file is a legitimate answer: the season simply has no day 3.
        return null;
      }
    },

    async write(path, data) {
      const parts = path.split('/');
      const fileName = parts.pop();
      const dir = await dirFor(parts, { create: true });
      const handle = await dir.getFileHandle(fileName, { create: true });
      const writable = await handle.createWritable();
      await writable.write(JSON.stringify(data, null, 2));
      await writable.close();
      return path;
    },

    async remove(path) {
      const parts = path.split('/');
      const fileName = parts.pop();
      try {
        const dir = await dirFor(parts);
        await dir.removeEntry(fileName);
        return true;
      } catch {
        return false;
      }
    },

    async removeTree(path) {
      const parts = path.split('/');
      const name = parts.pop();
      try {
        const dir = await dirFor(parts);
        await dir.removeEntry(name, { recursive: true });
        return true;
      } catch {
        return false;
      }
    },

    /** File names directly inside `path`, without their directories. */
    async list(path) {
      try {
        const dir = await dirFor(path ? path.split('/') : []);
        const names = [];
        for await (const [name, handle] of dir.entries()) {
          if (handle.kind === 'file') names.push(name);
        }
        return names;
      } catch {
        return [];
      }
    },
  };
}

/**
 * The same interface over a Map. The tests use it to prove the whole
 * save-quit-reload-resume path without a picker and without writing to disk.
 */
export function memoryStore(name = 'memory') {
  const files = new Map();
  return {
    name,
    kind: 'memory',
    files,
    async read(path) {
      const raw = files.get(path);
      return raw === undefined ? null : JSON.parse(raw);
    },
    async write(path, data) {
      files.set(path, JSON.stringify(data, null, 2));
      return path;
    },
    async remove(path) {
      return files.delete(path);
    },
    async removeTree(path) {
      let removed = false;
      for (const key of [...files.keys()]) {
        if (key === path || key.startsWith(`${path}/`)) {
          files.delete(key);
          removed = true;
        }
      }
      return removed;
    },
    async list(path) {
      const prefix = path ? `${path}/` : '';
      return [...files.keys()]
        .filter((key) => key.startsWith(prefix) && !key.slice(prefix.length).includes('/'))
        .map((key) => key.slice(prefix.length));
    },
  };
}
