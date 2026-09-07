// What a half-generated day has to remember so it can be picked up again
// (PROJECT.md 1.10: "when restarted, and file is loaded from disk, the
// simulation generation continues from where it ended").
//
// The unit of resume is **one phase**. A phase is where the engine hands its
// batch to the editor, where scenes are written out, and where every state
// change the day makes — roles, removals, the sealed envelope — has either
// happened completely or not at all. Resuming mid-phase would mean replaying
// half a Round Table; resuming at a phase boundary is exact.
//
// So the engine takes a snapshot at the end of every phase, and a resume
// restores that snapshot and rewinds the log and the episode to match. Anything
// generated after the last complete phase is discarded and generated again.

/**
 * Everything mutable about a season and a day, as of the end of phase
 * `phaseIndex - 1`.
 *
 * @param {object} options
 * @param {object} options.season
 * @param {object} options.day
 * @param {object} options.log
 * @param {number} options.phaseIndex  the phase a resume should start at
 * @param {number} options.sceneCount  scenes in the episode at this point
 */
export function snapshotDay({ season, day, log, phaseIndex, sceneCount }) {
  return {
    phaseIndex,
    sceneCount,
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

/**
 * Puts a season, a day and a log back to how they stood at a checkpoint, and
 * returns the episode trimmed to match.
 *
 * @returns {{scenes: Array, phaseIndex: number}}
 */
export function restoreDay({ season, day, log, scenes = [], checkpoint }) {
  if (!checkpoint) return { scenes: [...scenes], phaseIndex: 0 };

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
    scenes: scenes.slice(0, checkpoint.sceneCount),
    phaseIndex: checkpoint.phaseIndex,
  };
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
