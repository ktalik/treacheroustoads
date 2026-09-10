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

export async function writeIndex(store, seasons) {
  await store.write(INDEX_FILE, {
    version: VERSION,
    updatedAt: new Date().toISOString(),
    seasons: seasons.map((season) => ({
      id: season.id,
      name: season.name,
      createdAt: season.createdAt,
      days: season.days.length,
    })),
  });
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

/**
 * Reads every season back. The index is the list of what to look for; a season
 * whose files have gone missing is skipped rather than fatal, because the
 * folder is the user's and they may have deleted one by hand.
 */
export async function readAll(store) {
  const index = await store.read(INDEX_FILE);
  const ids = index?.seasons?.map((entry) => entry.id) ?? [];
  const seasons = [];

  for (const id of ids) {
    const config = await store.read(seasonPath(id));
    if (!config) continue;
    const dayNumbers = Array.isArray(config.days) ? config.days : [];
    const days = [];
    for (const number of dayNumbers) {
      const episode = await store.read(episodePath(id, number));
      if (!episode) continue;
      const log = await store.read(logPath(id, number));
      days.push({ ...episode, log });
    }
    seasons.push({ ...config, days: days.length ? days : [] });
  }
  return seasons;
}
