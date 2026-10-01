// What a half-generated day has to remember so it can be picked up again
// (PROJECT.md 1.10), and so a finished day can be remade from any line (2.2).
//
// There are **two** units of resume, and they are not alternatives:
//
//   - **A phase boundary.** Everything a phase decides — roles, removals, the
//     sealed envelope, the editor's cut — has either happened completely or not
//     at all. This is what "carry on generating" comes back to, and the only
//     place it is safe to land when a ceremony is involved.
//   - **One action of the floor loop** (2.2). Regenerating "from this line"
//     would be a lie if it silently restarted the whole phase, so the loop also
//     snapshots after every action it completes. Ceremonies emit none, so a line
//     inside a Round Table falls back to the last action before it and the whole
//     ceremony is replayed — which is the only correct thing to do with a vote.
//
// A resume restores the snapshot and rewinds the log and the episode to match.
// Anything generated after that point is discarded and generated again.

import { phasesForDay } from '../schedule.js';
import { wonAtTheTable } from './rules.js';

/**
 * Everything mutable about a season and a day, as of one moment in it.
 *
 * @param {object} options
 * @param {object} options.season
 * @param {object} options.day
 * @param {object} options.log
 * @param {number} options.phaseIndex     the phase a resume should start at
 * @param {?string} [options.phaseId]     that phase by name (2.31) — preferred
 *   on restore, because an index is only meaningful against the schedule that
 *   was current when it was written. Null at the end of the day, where the
 *   index deliberately points past the last phase.
 * @param {number} options.sceneCount     scenes in the episode at this point
 * @param {number} [options.actionsDone]  actions of that phase's current **leg**
 *   already taken (5.9); above zero means resume *inside* the floor loop,
 *   skipping the phase's opening (its header, Molly's plan, the equipment)
 * @param {number} [options.legIndex]     which leg that is. Every phase but the
 *   arrival has exactly one, so this is 0 and `actionsDone` means what it has
 *   always meant — a day already on disk resumes unchanged. A day that stopped
 *   *inside* an arrival before 5.9 has no `legIndex` and its `actionsDone` was
 *   counted across both boats, so it comes back at boat one with a number that
 *   belongs to the pair; nothing in the file could say otherwise, and the
 *   introductions are guarded on the log rather than on this so at worst it
 *   replays some small talk.
 */
export function snapshotDay({
  season, day, log, phaseIndex, phaseId = null, sceneCount, actionsDone = 0, legIndex = 0,
}) {
  return {
    phaseIndex,
    phaseId,
    sceneCount,
    actionsDone,
    legIndex,
    // Entry ids are handed out by `append`, one per entry, so the count and the
    // next id move together and both are needed to rewind cleanly.
    entryCount: log.entries.length,
    nextId: log.nextId,
    step: log.step,
    occupancy: { ...log.occupancy },
    notes: { ...log.notes },
    items: cloneItems(log.items),
    players: season.players.map((player) => ({
      id: player.id,
      name: player.name ?? null,
      profession: player.profession ?? null,
      role: player.role ?? null,
      removed: player.removed ?? null,
      pondShield: player.pondShield ?? false,
    })),
    overnight: day.overnight ?? null,
    pastCompetitions: [...(season.pastCompetitions ?? [])],
    winner: season.winner ?? null,
    savedAt: new Date().toISOString(),
  };
}

function cloneItems(items) {
  const out = {};
  for (const [id, item] of Object.entries(items ?? {})) out[id] = { ...item };
  return out;
}

/** The numeric part of an entry id (`e17` -> 17), or null if it is not one. */
export function entryNumber(entryId) {
  const match = /^e(\d+)$/.exec(String(entryId ?? ''));
  return match ? Number(match[1]) : null;
}

/**
 * The latest checkpoint a run can restart from while **keeping** `entryId`
 * itself (2.2, 2.12).
 *
 * A checkpoint's `nextId` is the id the *next* entry will be given, and
 * restoring it keeps every entry numbered below that. So a checkpoint qualifies
 * when `nextId <= target + 1`: the selected line stays on the record and
 * generation carries on from the one after it, which is what "regenerate from
 * here" means to someone who picked a line they were happy with.
 *
 * The last qualifying one is the closest. Null means the line is older than any
 * snapshot — there is nothing to restart from but the beginning.
 */
export function checkpointForEntry(checkpoints, entryId) {
  const target = entryNumber(entryId);
  if (target === null) return null;
  let best = null;
  for (const checkpoint of checkpoints ?? []) {
    if ((checkpoint?.nextId ?? Infinity) > target + 1) continue;
    if (!best || checkpoint.nextId >= best.nextId) best = checkpoint;
  }
  return best;
}

/**
 * Where a rewind to `from` really lands, on a day whose Round Table gave the
 * Toads the castle (`PROJECT.md` section 21 point 3).
 *
 * Such a day ends at the table: the evening and the Toads Meeting are not
 * played. A day generated before that rule — or any line picked after the
 * vote — can have a restart point *inside* those phases, and restarting there
 * would keep half an evening that, by the rules the engine now plays, never
 * happened: the engine skips the rest of it, and the finale would follow a
 * conversation cut off mid-sentence. So a restart point whose own cast says the
 * table already won is moved back to the **first** checkpoint that says so,
 * which is the one the vote left at the end of its phase (named for the
 * evening), and everything after the vote is remade — which costs nothing,
 * because nothing after the vote asks a model anything.
 *
 * Any other restart point is returned as it is.
 *
 * @param {Array} checkpoints  the day's, in any order
 * @param {?object} from       the restart point `checkpointForEntry` chose
 * @param {number} dayNumber
 * @returns {?object}
 */
export function tableLanding(checkpoints, from, dayNumber) {
  if (!from || !wonAtTheTable({ players: from.players ?? [] }, dayNumber)) return from;
  let first = from;
  for (const checkpoint of checkpoints ?? []) {
    if ((checkpoint?.nextId ?? Infinity) >= first.nextId) continue;
    if (wonAtTheTable({ players: checkpoint.players ?? [] }, dayNumber)) first = checkpoint;
  }
  return first;
}

/**
 * Puts a season, a day and a log back to how they stood at a checkpoint, and
 * returns the episode trimmed to match.
 *
 * @returns {{scenes: Array, phaseIndex: number, actionsDone: number, legIndex: number}}
 */
export function restoreDay({ season, day, log, scenes = [], checkpoint }) {
  if (!checkpoint) return { scenes: [...scenes], phaseIndex: 0, actionsDone: 0, legIndex: 0 };

  for (const saved of checkpoint.players) {
    const player = season.players.find((candidate) => candidate.id === saved.id);
    if (!player) continue;
    player.name = saved.name;
    player.profession = saved.profession;
    player.role = saved.role;
    player.removed = saved.removed;
    player.pondShield = saved.pondShield;
  }
  season.pastCompetitions = [...(checkpoint.pastCompetitions ?? [])];
  season.winner = checkpoint.winner ?? null;
  day.overnight = checkpoint.overnight ?? null;

  log.entries.length = Math.min(log.entries.length, checkpoint.entryCount);
  log.nextId = checkpoint.nextId;
  log.step = checkpoint.step;
  log.occupancy = { ...checkpoint.occupancy };
  log.notes = { ...checkpoint.notes };
  log.items = cloneItems(checkpoint.items);

  return {
    scenes: trimScenes(scenes.slice(0, checkpoint.sceneCount), checkpoint.nextId),
    phaseIndex: phaseIndexOf(checkpoint, day),
    actionsDone: checkpoint.actionsDone ?? 0,
    legIndex: checkpoint.legIndex ?? 0,
  };
}

/**
 * Which phase a checkpoint means (2.31).
 *
 * A stored index is only meaningful against the schedule that was current when
 * it was written, and the schedule grows: inserting the result phase shifted
 * every index after the competition, so a day saved before it would resume one
 * phase to the left and replay work it had already done. The id is checked
 * first for exactly that reason.
 *
 * The fallback is not a nicety — checkpoints written before this field existed
 * have no id at all, and those genuinely can only resume by index. A day of the
 * owner's saved seasons that stopped after the competition will come back at
 * the wrong phase; there is nothing in the file that could say otherwise.
 * `phaseId` is null on purpose at the end of a day, where the index points one
 * past the last phase and there is no phase to name.
 */
function phaseIndexOf(checkpoint, day) {
  if (checkpoint.phaseId) {
    const index = phasesForDay(day?.number ?? 1).findIndex((phase) => phase.id === checkpoint.phaseId);
    if (index >= 0) return index;
  }
  return checkpoint.phaseIndex;
}

/**
 * Drops beats the rewind has just un-generated.
 *
 * With no Video Editor a shot is a stream that keeps growing (2.3), so a
 * mid-phase checkpoint can land *inside* one: the shot was opened before the
 * cut and is counted by `sceneCount`, but half its beats belong to the future
 * we are throwing away. Slicing the scene list alone would leave them on
 * camera, playing lines the log no longer holds.
 */
function trimScenes(scenes, nextId) {
  const out = [];
  for (const scene of scenes) {
    const keep = (scene.beats ?? []).filter((beat) => {
      const number = entryNumber(beat.id);
      return number === null || number < nextId;
    });
    if (!keep.length) continue;
    out.push(keep.length === scene.beats.length
      ? scene
      : { ...scene, beats: keep, logIds: keep.map((beat) => beat.id) });
  }
  return out;
}

/**
 * The notebooks a **fresh** day opens with: the ones the day before it ended on
 * (section 15 point 2).
 *
 * Before this a new day called `createLog()` and every player woke up with an
 * empty notebook, so nothing worked out on day 1 was available on day 2 — a
 * player had the transcript of the day they were in and nothing else.
 *
 * **The notes stay day-scoped, and that is the whole of the design.** The
 * obvious alternative is to put them on the *season*, beside the roles and The
 * Pond Shield, and have `saveOutcome` carry them. That is the trap 5.12 wrote
 * down for `roleAt`: season state is *current* state, so rewatching day 2 would
 * show today's notebook next to day 2's lines — and the Players popup really
 * does display notes, so it is not hypothetical. Kept per day, every day holds
 * the notes as they were **that** day and a rewatch is honest. Two more things
 * fall out of it: `removeLastDay` (6.1) needs no new rollback, because day N-1's
 * log still holds day N-1's notes; and `saveOutcome`'s contract does not change,
 * so nothing that reads it has to learn about notes.
 *
 * It is read off the previous day's **log** rather than copied onto the day
 * record when the day is made (the way `addNextDay` carries `overnight`).
 * A copy is a second place the same string lives, and this is the one iteration
 * where that matters: a notebook is five times bigger than it was, and the
 * previous day's log is the source of truth for what was in it.
 *
 * Nothing is filtered. A removed player's notebook comes across and is never
 * read again, because a removed player is never prompted — and `player.removed`
 * is exactly the *current* state this function exists not to read.
 *
 * @param {object} season   the season, with its days and their logs
 * @param {number} dayNumber  the day about to be generated
 * @returns {?Object<string, string>} null when there is no previous day to ask
 */
export function carriedNotes(season, dayNumber) {
  const number = Number(dayNumber);
  if (!Number.isFinite(number) || number <= 1) return null;
  const before = season?.days?.find((day) => day.number === number - 1);
  const notes = before?.log?.notes;
  return notes ? { ...notes } : null;
}

/** Rebuilds a log object from what was persisted for a day. */
export function logFromStored(stored) {
  return {
    entries: [...(stored?.entries ?? [])],
    occupancy: { ...(stored?.occupancy ?? {}) },
    notes: { ...(stored?.notes ?? {}) },
    items: cloneItems(stored?.items),
    step: stored?.step ?? 0,
    // Ids must not be reissued: a resumed run keeps counting where the last one
    // stopped, or two entries would answer to the same id.
    nextId: stored?.nextId ?? (stored?.entries?.length ?? 0) + 1,
  };
}
