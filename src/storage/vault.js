// How a season is laid out on disk (PROJECT.md 1.10).
//
//   index.json                              every season, by id
//   seasons/<id>/season.json                the cast, the crew, the outcome
//   seasons/<id>/day-1.episode.json         the scenes, and where generation got to
//   seasons/<id>/day-1.log.json             the raw day log behind them
//
// The spec asks for the logs in a file and the episode structure in a file, so
// they are two files and not one: the episode is small and gets read on every
// visit, while a day's log carries every prompt and response and is only needed
// when that day is opened or resumed.
//
// Nothing here knows about the app's state — it moves season objects to and
// from a store, so `store.js` can mirror without caring which store it is.

export const INDEX_FILE = 'index.json';
export const VERSION = 1;

export function seasonDir(seasonId) {
  return `seasons/${seasonId}`;
}

export function episodePath(seasonId, dayNumber) {
  return `${seasonDir(seasonId)}/day-${dayNumber}.episode.json`;
}

export function logPath(seasonId, dayNumber) {
  return `${seasonDir(seasonId)}/day-${dayNumber}.log.json`;
}

export function seasonPath(seasonId) {
  return `${seasonDir(seasonId)}/season.json`;
}

/** The season without its days — everything that describes the run itself. */
export function seasonConfigOf(season) {
  const { days, ...rest } = season;
  return { ...rest, days: days.map((day) => day.number) };
}

export function episodeOf(day) {
  return {
    number: day.number,
    status: day.status,
    generatedAt: day.generatedAt ?? null,
    overnight: day.overnight ?? null,
    competition: day.competition ?? null,
    // How that competition went, as Molly judged it (2.31). It is read back by
    // `runDay` at the result phase, so a day resumed — or exported (6.7) —
    // without it announces a verdict the log does not hold. It was missing from
    // here until 6.7 needed a file and a folder to agree about what a day is.
    competitionResult: day.competitionResult ?? null,
    checkpoint: day.checkpoint ?? null,
    // One per action of the floor loop, so a stored day can be regenerated from
    // any line rather than only from a phase boundary (2.2).
    checkpoints: day.checkpoints ?? [],
    scenes: day.scenes ?? [],
  };
}

export function logOf(day) {
  const log = day.log ?? null;
  if (!log) return null;
  return {
    entries: log.entries ?? [],
    notes: log.notes ?? {},
    occupancy: log.occupancy ?? {},
    items: log.items ?? {},
    step: log.step ?? 0,
    nextId: log.nextId ?? (log.entries?.length ?? 0) + 1,
  };
}

/** Writes one day: the episode structure and the log behind it. */
export async function writeDay(store, seasonId, day) {
  await store.write(episodePath(seasonId, day.number), episodeOf(day));
  const log = logOf(day);
  if (log) await store.write(logPath(seasonId, day.number), log);
}

/** Writes a season and, unless one day is named, every day it has. */
export async function writeSeason(store, season, { dayNumber = null } = {}) {
  await store.write(seasonPath(season.id), seasonConfigOf(season));
  const days = dayNumber === null
    ? season.days
    : season.days.filter((day) => day.number === Number(dayNumber));
  for (const day of days) await writeDay(store, season.id, day);
}

/** One season's row in the index. Everything here is also in its own record. */
export function indexRow(season) {
  return {
    id: season.id,
    name: season.name,
    createdAt: season.createdAt,
    days: season.days.length,
  };
}

/**
 * The index as it should now stand: what is stored, updated by what this tab
 * holds (section 16 point 1).
 *
 * **The index is shared state.** It is the only list there is — `readAll`
 * follows it and nothing else — and it used to be rewritten whole from
 * whichever tab wrote last. So a tab that had been open a while still believed
 * in the old list, and the moment it created, renamed, imported or deleted
 * anything it wrote that list back and the other tab's new season stopped
 * being listed. The records stayed in the database; nothing read them.
 *
 * The rule, in three clauses, and the third is the one a naive union gets
 * wrong:
 *
 * - **A season this tab holds wins**, because this tab has the season record
 *   in hand and is writing it in the same batch.
 * - **A row this tab has never heard of is kept untouched.** That is the whole
 *   of the fix: another tab put it there.
 * - **A season this tab deliberately deleted is dropped.** Those two look
 *   identical from the writer's side — both are "a row I do not have a season
 *   for" — so the caller has to say which, and `store.js` keeps the set. Keep
 *   every row the store has and deleting becomes impossible; keep only this
 *   tab's and the bug is back.
 *
 * Pure, and synchronous on purpose: it runs inside an IndexedDB transaction,
 * where an `await` between the read and the write would commit the transaction
 * out from under it.
 *
 * The stored order is kept for rows that were already there, so the list does
 * not reshuffle itself every time a different tab writes it; this tab's new
 * seasons go on the end.
 */
export function mergeIndex(stored, seasons, { deleted = [] } = {}) {
  const gone = new Set(deleted);
  const mine = new Map(seasons.map((season) => [season.id, indexRow(season)]));
  const rows = [];
  const seen = new Set();

  for (const row of stored?.seasons ?? []) {
    const id = row?.id;
    // A row with no id names nothing `readAll` could follow, and a duplicate
    // would be written twice for ever. Neither is reachable from this file;
    // the index is shared, so neither is this file's to assume away.
    if (typeof id !== 'string' || !id || seen.has(id)) continue;
    seen.add(id);
    if (mine.has(id)) rows.push(mine.get(id));
    else if (!gone.has(id)) rows.push(row);
  }
  for (const [id, row] of mine) if (!seen.has(id)) rows.push(row);

  return { version: VERSION, updatedAt: new Date().toISOString(), seasons: rows };
}

/**
 * Writes the index, merged rather than replaced.
 *
 * **It always writes, even when nothing changed**: the presence of this record
 * is what `importLegacyState` reads as "this store has been booted before"
 * (6.3), so a write skipped because the merge was a no-op would leave a fresh
 * store looking un-migrated for ever.
 *
 * `store.update` is taken where the store offers it, which for IndexedDB means
 * the read and the write happen in one `readwrite` transaction — genuinely
 * atomic, and across tabs, because the browser serialises transactions on an
 * object store. Where it does not, this is read-then-write with a real window
 * between the two. That degrade is deliberate and is not a gap to be filled:
 * the File System Access API has no transaction to offer, and an `update` on
 * the folder store would be this same pair of calls wearing a name that
 * promises otherwise.
 */
export async function writeIndex(store, seasons, { deleted = [] } = {}) {
  if (typeof store.update === 'function') {
    await store.update(INDEX_FILE, (stored) => mergeIndex(stored, seasons, { deleted }));
    return;
  }
  const stored = await store.read(INDEX_FILE);
  await store.write(INDEX_FILE, mergeIndex(stored, seasons, { deleted }));
}

export async function removeSeason(store, seasonId) {
  await store.removeTree(seasonDir(seasonId));
}

/**
 * Removes one day: both of its files (6.1).
 *
 * A file that is not there is not an error, the same reading `readAll` takes
 * of a missing one — the folder is the user's and they may have deleted it by
 * hand — and a day that was never generated has no log file to begin with.
 */
export async function removeDay(store, seasonId, dayNumber) {
  await store.remove(episodePath(seasonId, dayNumber));
  await store.remove(logPath(seasonId, dayNumber));
}

/** The ids the index lists, which is the only list of seasons there is. */
export async function readIndexIds(store) {
  const index = await store.read(INDEX_FILE);
  return (index?.seasons ?? [])
    .map((entry) => entry?.id)
    .filter((id) => typeof id === 'string' && id);
}

/** A season without its days: the cast, the crew, the outcome, the day list. */
export function readSeasonConfig(store, seasonId) {
  return store.read(seasonPath(seasonId));
}

/**
 * One day, both records. Named separately from `readSeason` because a day's
 * log is the largest thing this app writes, and re-reading a season after
 * another tab wrote one of its days (section 16 point 2) must be able to read
 * that one day rather than every megabyte the season has.
 */
export async function readDay(store, seasonId, number) {
  const episode = await store.read(episodePath(seasonId, number));
  if (!episode) return null;
  const log = await store.read(logPath(seasonId, number));
  return { ...episode, log };
}

/** One season, whole. A day whose records have gone missing is skipped. */
export async function readSeason(store, seasonId) {
  const config = await readSeasonConfig(store, seasonId);
  if (!config) return null;
  const numbers = Array.isArray(config.days) ? config.days : [];
  const days = [];
  for (const number of numbers) {
    const day = await readDay(store, seasonId, number);
    if (day) days.push(day);
  }
  return { ...config, days };
}

/**
 * Reads every season back. The index is the list of what to look for; a season
 * whose files have gone missing is skipped rather than fatal, because the
 * folder is the user's and they may have deleted one by hand.
 */
export async function readAll(store) {
  const seasons = [];
  for (const id of await readIndexIds(store)) {
    const season = await readSeason(store, id);
    if (season) seasons.push(season);
  }
  return seasons;
}
