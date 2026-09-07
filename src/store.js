// Season persistence. localStorage is the only backing store for now; every
// mutation goes through here so a future backend swap is a single-file change.
// Milestone 1.9 moves this to files on disk.

import { colorForSeat } from './world/palette.js';

const STORAGE_KEY = 'treacheroustoads.state.v1';

const EMPTY_STATE = { version: 1, seasons: [] };

const listeners = new Set();

let state = load();

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(EMPTY_STATE);
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.seasons)) return structuredClone(EMPTY_STATE);
    return parsed;
  } catch (err) {
    console.warn('[store] could not read saved state, starting empty', err);
    return structuredClone(EMPTY_STATE);
  }
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('[store] could not save state', err);
  }
  for (const listener of listeners) listener(state);
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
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
 * (PROJECT.md 1.5); both are models chosen alongside the cast.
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
  persist();
  return season;
}

export function makeDay(number) {
  return { number, status: 'pending', generatedAt: null, scenes: [], log: null };
}

/**
 * Saves what a generation run produced: the episode scenes the player replays,
 * and the raw day log behind them. Called repeatedly while generating, so a
 * stopped run keeps whatever it got. Milestone 1.10 moves this to files.
 */
export function saveDayProgress(seasonId, dayNumber, { scenes, log, status }) {
  const day = getDay(seasonId, dayNumber);
  if (!day) return null;
  if (scenes) day.scenes = scenes;
  if (log) {
    day.log = { entries: log.entries, notes: log.notes, occupancy: log.occupancy, step: log.step };
  }
  if (status) day.status = status;
  if (status === 'generated') day.generatedAt = new Date().toISOString();
  persist();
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
  persist();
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
  persist();
  return next;
}

/** Everything the ceremonies decided, written back to the stored season. */
export function saveOutcome(seasonId, { players, overnight, dayNumber, winner }) {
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
  persist();
  return season;
}

export function updateSeason(id, patch) {
  const season = getSeason(id);
  if (!season) return null;
  Object.assign(season, patch);
  persist();
  return season;
}

export function deleteSeason(id) {
  const index = state.seasons.findIndex((season) => season.id === id);
  if (index === -1) return false;
  state.seasons.splice(index, 1);
  persist();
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
    errors.players = `Every player needs a model \u2014 ${missing} still unassigned.`;
  }

  // Two players may share a model: the same model playing against itself is a
  // legitimate matchup, and they are separate players in the game.

  return errors;
}
