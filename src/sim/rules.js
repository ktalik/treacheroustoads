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

/**
 * Two Frogs leave on every day after the first, and the day's schedule is why:
 * the name the Toads sealed last night is opened in the day's **first** phase
 * (3.1), and the Round Table votes somebody out that afternoon. Day 1 is the
 * exception — it has no vote at all (1.23) and no night behind it.
 */
export const REMOVALS_PER_DAY = 2;

/** In the order the day takes them, which is what the walk below reports. */
const DAY_REMOVALS = ['toads-meeting', 'round-table'];

/**
 * How many episodes a season of this size is likely to run (6.2), assuming the
 * Toads win and never lose one of their own.
 *
 * **Stepped day by day against the rules in this file, never a closed form.**
 * It deals `toadCountFor(n)` Toads, removes `REMOVALS_PER_DAY` Frogs a day from
 * day 2, and stops the moment `winner()` says somebody has won — so the two can
 * only agree. A formula would be shorter and would drift the first time the win
 * condition or the Toad count moved.
 *
 * This is deliberately **not** the arithmetic `PROJECT.md` §6.2 spells out
 * ("2 Toads are selected day 1, and every day one Frog is removed"). Both of
 * those were true of an earlier build: the code has dealt three Toads above
 * eight players since 1.23 landed, and the day has removed two since the
 * envelope moved into breakfast. Ten players is 3 episodes here and 5 on the
 * point's numbers, so the caller is expected to show its assumptions — see
 * `estimateNote()` in `views/seasonForm.js`.
 *
 * @returns {{episodes: number, toadCount: number, frogCount: number,
 *   removalsPerDay: number, removalsByDay: number[], frogsLeft: number,
 *   outcome: ?string, season: {players: Array}}}
 *   `season` is the cast as the walk leaves it, shaped so `winner()` can be
 *   asked whether the estimate really did end the game.
 */
export function estimateEpisodes(playerCount) {
  const count = Math.max(0, Math.floor(playerCount) || 0);
  // A cast smaller than the Toad count cannot be dealt from; nothing legal
  // reaches this, but the walk must not deal more Toads than there are seats.
  const toadCount = Math.min(count, toadCountFor(count));
  const season = {
    players: Array.from({ length: count }, (_, index) => ({
      id: `seat-${index + 1}`,
      seat: index + 1,
      role: index < toadCount ? TOAD : FROG,
      removed: null,
    })),
  };

  let episodes = 1;
  const removalsByDay = [];

  // Day 1 deals the roles and removes nobody.
  while (!winner(season)) {
    episodes += 1;
    let removed = 0;
    for (const reason of DAY_REMOVALS) {
      if (winner(season)) break;
      const frog = livingFrogs(season)[0];
      if (!frog) break;
      remove(season, frog.id, { day: episodes, reason });
      removed += 1;
    }
    removalsByDay.push(removed);
    // Cannot happen while Frogs outnumber Toads, and is the loop's only floor.
    if (!removed) break;
  }

  return {
    episodes,
    toadCount,
    frogCount: count - toadCount,
    removalsPerDay: REMOVALS_PER_DAY,
    removalsByDay,
    frogsLeft: livingFrogs(season).length,
    outcome: winner(season),
    season,
  };
}
