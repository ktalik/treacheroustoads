// Season persistence.
//
// There are two backing stores and they are not alternatives. `localStorage` is
// always there and always written, so the app works the moment it loads. A
// folder on disk (PROJECT.md 1.10) is opt-in: once the user picks one, every
// season, every day log and every episode is mirrored into real files, and a
// later visit reads them back and carries on from where generation stopped.
//
// Every mutation goes through this file, which is what keeps that arrangement
// to one place.

import { colorForSeat } from './world/palette.js';
import { filesSupported, pickFolder, restoreFolder, forgetFolder } from './storage/files.js';
import { readAll, writeSeason, writeIndex, removeSeason } from './storage/vault.js';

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

function persistLocal() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('[store] could not save state', err);
  }
}

function notify() {
  for (const listener of listeners) listener(state);
}

/**
 * Saves. `seasonId` and `dayNumber` narrow what gets written to the folder —
 * a day log carries every prompt of the day, so rewriting all of them on every
 * beat would be the slowest thing the app does.
 */
function persist({ seasonId = null, dayNumber = null, removedId = null, index = false } = {}) {
  persistLocal();
  mirror({ seasonId, dayNumber, removedId, index });
  notify();
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// --- the folder on disk (1.10) ----------------------------------------------

let folder = null;
let folderError = null;
/** seasonId -> Set of day numbers to write, or null meaning "the whole season". */
const dirty = new Map();
const removals = new Set();
let indexDirty = false;
let draining = false;

function markDirty(seasonId, dayNumber) {
  if (dayNumber === null || dayNumber === undefined) {
    dirty.set(seasonId, null);
    return;
  }
  const days = dirty.get(seasonId);
  if (days === null && dirty.has(seasonId)) return; // already writing everything
  dirty.set(seasonId, (days ?? new Set()).add(Number(dayNumber)));
}

function mirror({ seasonId, dayNumber, removedId, index }) {
  if (!folder) return;
  if (removedId) {
    removals.add(removedId);
    dirty.delete(removedId);
    indexDirty = true;
  }
  if (seasonId) markDirty(seasonId, dayNumber);
  if (index || removedId) indexDirty = true;
  drain();
}

/**
 * Writes what is queued, one thing at a time. Writes are never awaited by the
 * caller: generation must not stall behind the disk, and the queue collapses
 * repeated writes of the same day into one.
 */
async function drain() {
  if (draining || !folder) return;
  draining = true;
  try {
    while (removals.size || dirty.size || indexDirty) {
      for (const id of [...removals]) {
        removals.delete(id);
        await removeSeason(folder, id);
      }
      for (const [id, days] of [...dirty]) {
        dirty.delete(id);
        const season = getSeason(id);
        if (!season) continue;
        if (days === null) await writeSeason(folder, season);
        else for (const number of days) await writeSeason(folder, season, { dayNumber: number });
      }
      if (indexDirty) {
        indexDirty = false;
        await writeIndex(folder, state.seasons);
      }
    }
    folderError = null;
  } catch (err) {
    folderError = err.message;
    console.error('[store] could not write to the folder', err);
  } finally {
    draining = false;
  }
}

export function folderStatus() {
  return {
    supported: filesSupported(),
    connected: Boolean(folder),
    name: folder?.name ?? null,
    error: folderError,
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
  folder = store;
  const fromDisk = await readAll(store);
  state = { version: 1, seasons: mergeSeasons(fromDisk, state.seasons) };
  persistLocal();
  for (const season of state.seasons) markDirty(season.id, null);
  indexDirty = true;
  drain();
  notify();
  return { connected: true, name: store.name, loaded: fromDisk.length };
}

/** Asks for a folder and adopts what is in it. Must run from a click. */
export async function connectFolder() {
  const store = await pickFolder();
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
  if (!folder) return null;
  const fromDisk = await readAll(folder);
  state = { version: 1, seasons: mergeSeasons(fromDisk, []) };
  persistLocal();
  notify();
  return { loaded: fromDisk.length };
}

export async function disconnectFolder() {
  folder = null;
  dirty.clear();
  removals.clear();
  await forgetFolder();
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
