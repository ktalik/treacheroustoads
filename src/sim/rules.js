// The rules that decide who leaves — kept out of the engine so they can be
// reasoned about, and tested, on their own.

/**
 * Molly picks 2 or 3 Toads on the first day (PROJECT.md game rules, 1.23).
 * A small cast gets two; a larger one gets three, so the Toads are never so
 * thin on the ground that a single vote ends the game.
 */
export function toadCountFor(playerCount) {
  return playerCount >= 8 ? 3 : 2;
}

export const FROG = 'Frog';
export const TOAD = 'Toad';

/**
 * Whether this season cuts its episode with a Video Editor. Seasons created
 * before the editor was optional have no `enabled` flag, so a missing one
 * counts as on.
 */
export function hasEditor(season) {
  return season.editor?.enabled !== false && Boolean(season.editor?.modelId);
}

export function isAlive(player) {
  return !player.removed;
}

export function livingPlayers(season) {
  return season.players.filter(isAlive);
}

export function livingToads(season) {
  return livingPlayers(season).filter((player) => player.role === TOAD);
}

export function livingFrogs(season) {
  return livingPlayers(season).filter((player) => player.role !== TOAD);
}

/**
 * The Toads for whom tonight is the **first** night (2.38).
 *
 * Roles are only ever dealt once, on the evening of day 1 (1.23), so today that
 * is "every living Toad, on day 1, and nobody after that". It is a function
 * rather than a `day.number === 1` test at the call site because the day log is
 * day-scoped: "has this Toad sat in the chamber before?" cannot be read off it,
 * and answering it from `season` would need something written on the player.
 * If a Toad is ever recruited mid-season — the "(or all Toads)" the point leaves
 * room for — this is the one place that has to change, and a marker on the
 * player is what it would read.
 */
export function newToads(season, day) {
  return day?.number === 1 ? livingToads(season) : [];
}

/**
 * Counts a set of votes.
 *
 * @param {Array<{voterId: string, targetId: string}>} votes
 * @returns {{tally: Object, leaders: string[], decided: ?string}}
 *   `decided` is set only when one player is clearly ahead; a tie leaves it
 *   null and hands the call to Molly.
 */
export function tallyVotes(votes) {
  const tally = {};
  for (const vote of votes) {
    if (!vote?.targetId) continue;
    tally[vote.targetId] = (tally[vote.targetId] ?? 0) + 1;
  }

  const counts = Object.values(tally);
  if (!counts.length) return { tally, leaders: [], decided: null };

  const top = Math.max(...counts);
  const leaders = Object.keys(tally).filter((id) => tally[id] === top);
  return { tally, leaders, decided: leaders.length === 1 ? leaders[0] : null };
}

/**
 * The Pond Shield saves its holder from the Toads' choice, once, and is spent
 * doing so. It does not protect against a Round Table vote.
 */
export function applyToadsChoice(season, targetId) {
  const target = season.players.find((player) => player.id === targetId);
  if (!target) return { removedId: null, shielded: false };
  if (target.pondShield) {
    target.pondShield = false;
    return { removedId: null, shielded: true, target };
  }
  return { removedId: targetId, shielded: false, target };
}

/**
 * Whoever is currently carrying The Pond Shield, or null. Only one exists at a
 * time: Molly does not hide a second one while the first is still in play.
 */
export function shieldHolder(season) {
  return livingPlayers(season).find((player) => player.pondShield) ?? null;
}

/** Hands the Shield to a player who found it. Nobody else is told. */
export function awardShield(season, playerId) {
  const player = season.players.find((candidate) => candidate.id === playerId);
  if (!player) return null;
  player.pondShield = true;
  return player;
}

export function remove(season, playerId, { day, reason }) {
  const player = season.players.find((candidate) => candidate.id === playerId);
  if (!player) return null;
  player.removed = { day, reason };
  return player;
}

/**
 * Who, if anyone, has won. The Frogs win by removing every Toad; the Toads win
 * once they are not outnumbered, because from there the vote cannot go against
 * them. `null` means the game continues.
 */
export function winner(season) {
  const toads = livingToads(season);
  const frogs = livingFrogs(season);
  if (!toads.length) return FROG;
  if (toads.length >= frogs.length) return TOAD;
  return null;
}
