// A season in a file (PROJECT.md 6.7).
//
// The folder-on-disk store (1.10) needs `showDirectoryPicker`, which is the
// File System Access API and is Chromium-only. **Konrad uses Firefox**, so that
// feature has never been available to him at all: since 6.3 his seasons live in
// IndexedDB and that is the only copy in existence. A download and an upload
// need no API Firefox lacks.
//
// **The file is the folder's own shapes, bundled.** `seasonConfigOf`,
// `episodeOf` and `logOf` from `vault.js` are what a folder writes, and they
// are what a file carries — inventing a second serialisation here would let a
// file and a folder disagree about what a season is, and the disagreement would
// only ever show up on the day somebody needed the backup.
//
// ```
// { format: 'treacheroustoads.season', version: 1, exportedAt,
//   season: seasonConfigOf(season),
//   days: [{ episode: episodeOf(day), log: logOf(day) }, …] }
// ```
//
// Everything here except `downloadSeason` is pure: the shape of the file, the
// reading of one, and the name-collision suffix are all arithmetic on plain
// objects, which is what lets the round trip be checked without a download
// dialog. **A download cannot be driven headlessly**, so `downloadSeason` is
// the one thing verified by hand.

import { seasonConfigOf, episodeOf, logOf } from './vault.js';

/**
 * The stamp the importer checks first. A JSON file that parses is not a season,
 * and a future format change needs somewhere to say so — which is what the
 * version is for, rather than being decoration on a file nobody else reads.
 */
export const SEASON_FILE_FORMAT = 'treacheroustoads.season';
export const SEASON_FILE_VERSION = 1;

/** The whole season as one object: the config, then every day's two records. */
export function seasonFile(season, { exportedAt = new Date().toISOString() } = {}) {
  return {
    format: SEASON_FILE_FORMAT,
    version: SEASON_FILE_VERSION,
    exportedAt,
    season: seasonConfigOf(season),
    days: (season.days ?? []).map((day) => ({ episode: episodeOf(day), log: logOf(day) })),
  };
}

/**
 * The text a download carries.
 *
 * Deliberately **not** pretty-printed. A day of a ten-player season measured
 * 2.88MB and a big one reaches 30MB; two spaces of indent per line of a
 * structure this deep is a large amount of extra string to build on the main
 * thread, for a file nobody reads by eye. See the iteration record for how long
 * `JSON.stringify` actually took.
 */
export function seasonFileText(season, options) {
  return JSON.stringify(seasonFile(season, options));
}

/** `game-of-10-players-2026-09-10.season.json` — the season, and the day. */
export function seasonFileName(season, date = new Date()) {
  const slug = String(season?.name ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const stamp = new Date(date).toISOString().slice(0, 10);
  return `${slug || 'season'}-${stamp}.season.json`;
}

/**
 * A name nothing else in the list is using.
 *
 * An import never overwrites, so two copies of the same season can sit side by
 * side and the only thing that tells them apart is the name. `(2)`, `(3)`, and
 * so on — the base name is left exactly as it was when it is free.
 */
export function uniqueName(name, taken = []) {
  const used = new Set(taken);
  const base = String(name ?? '').trim() || 'Imported season';
  if (!used.has(base)) return base;
  for (let n = 2; n <= used.size + 2; n += 1) {
    const candidate = `${base} (${n})`;
    if (!used.has(candidate)) return candidate;
  }
  return `${base} (${used.size + 3})`;
}

function refuse(reason) {
  return { ok: false, reason };
}

/** A log record that could be used as one, or null — `readAll`'s own reading. */
function usableLog(log) {
  if (!log || typeof log !== 'object' || Array.isArray(log)) return null;
  if (!Array.isArray(log.entries)) return null;
  return {
    entries: log.entries,
    notes: log.notes ?? {},
    occupancy: log.occupancy ?? {},
    items: log.items ?? {},
    step: log.step ?? 0,
    nextId: log.nextId ?? log.entries.length + 1,
  };
}

/**
 * Reads a season file, or says what is wrong with it.
 *
 * **Strict about the season, lenient about the days**, which is the reading
 * `usableSeasons` already takes of the old `localStorage` blob: a season with no
 * cast is not a season and there is nothing sensible to make of it, but one
 * broken day must not cost the other eight. A dropped day is counted and
 * reported rather than silently skipped — a silent success is how 6.3's whole
 * problem started.
 *
 * A day whose *log* is unusable still comes in, with `log: null`. That is
 * exactly what `readAll` does with a day whose log file has gone missing from
 * the folder, and it is counted separately so the difference can be said out
 * loud.
 *
 * @returns {{ok: true, season, days: Array, dropped: number, withoutLog: number,
 *   exportedAt: ?string} | {ok: false, reason: string}}
 */
export function readSeasonFile(text) {
  let parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    return refuse(`That file is not JSON at all — ${err?.message || String(err)}`);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return refuse('That file parsed, but it is not an object, so it is not a season.');
  }
  if (parsed.format !== SEASON_FILE_FORMAT) {
    return refuse(parsed.format
      ? `That file says its format is ${JSON.stringify(parsed.format)}, not `
        + `"${SEASON_FILE_FORMAT}". It was written by something else.`
      : 'That file carries no "format" stamp, so it was not written by Treacherous Toads.');
  }
  if (parsed.version !== SEASON_FILE_VERSION) {
    return refuse(`That file is season-file version ${JSON.stringify(parsed.version)}; `
      + `this app reads version ${SEASON_FILE_VERSION}.`);
  }

  const config = parsed.season;
  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    return refuse('That file is stamped as a season file but carries no season in it.');
  }
  if (!Array.isArray(config.players) || config.players.length === 0) {
    return refuse('That season has no cast in it, so there would be nobody to play it.');
  }
  if (config.players.some((player) => !player || typeof player !== 'object' || !player.id)) {
    return refuse('That season’s cast is not a list of players, so the day logs could not be '
      + 'matched to anybody.');
  }

  const listed = Array.isArray(parsed.days) ? parsed.days : [];
  const days = [];
  let dropped = 0;
  let withoutLog = 0;
  for (const record of listed) {
    const episode = record && typeof record === 'object' ? record.episode : null;
    if (!episode || typeof episode !== 'object' || Array.isArray(episode)
        || !Number.isFinite(Number(episode.number))) {
      dropped += 1;
      continue;
    }
    const log = usableLog(record.log);
    // A day that was never generated has no log at all, and never had one; only
    // a day that carried something unreadable is worth mentioning.
    if (!log && record.log !== null && record.log !== undefined) withoutLog += 1;
    days.push({ ...episode, number: Number(episode.number), log });
  }
  days.sort((a, b) => a.number - b.number);

  return { ok: true, season: config, days, dropped, withoutLog, exportedAt: parsed.exportedAt ?? null };
}

/**
 * Hands the browser a file to save. Must run from a click.
 *
 * An object URL on a temporary `<a download>` — no permission, no API Firefox
 * lacks, and the only half of this feature that cannot be driven headlessly.
 * The URL is revoked once the click has been taken; revoking it synchronously
 * races the download in some browsers.
 */
export function downloadSeason(season, { doc = globalThis.document, now = new Date() } = {}) {
  const name = seasonFileName(season, now);
  const blob = new Blob([seasonFileText(season, { exportedAt: new Date(now).toISOString() })], {
    type: 'application/json',
  });
  downloadBlob(blob, name, { doc });
  return { name, bytes: blob.size };
}

/**
 * The download itself, for any file the app hands over — a season (6.7) or a
 * day's video (section 20). One path, so the two cannot come to save files
 * differently.
 */
export function downloadBlob(blob, name, { doc = globalThis.document } = {}) {
  const url = URL.createObjectURL(blob);
  const link = doc.createElement('a');
  link.href = url;
  link.download = name;
  link.style.display = 'none';
  doc.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
