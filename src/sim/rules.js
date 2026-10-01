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
 * once they **outnumber** the Frogs — strictly more of them, Konrad's ruling on
 * iteration 72. A tie is not a win: two and two, or one and one, and the game
 * goes on. (It was "not outnumbered", `>=`, until then.) `null` means the game
 * continues.
 *
 * What a tie reaches, since it no longer ends anything: at the **night**, the
 * Toads seal one of the Frogs and the next count is a win — so a night entered
 * level is the season's last (`decisiveNight`, the finale). At a **Round Table
 * of two** — one Toad, one Frog — each can only vote for the other, the vote
 * is one each, and Molly settles the tie out loud (`runRoundTable`, no model
 * call): whichever of them goes, the next count ends the season, for the Toads
 * if she sends the Frog and for the Frogs if she sends the Toad.
 *
 * This is the one place the rule lives; the finale, the season-length estimate
 * and the configuration screen's sentence all ask it rather than restating it.
 */
export function winner(season) {
  const toads = livingToads(season);
  const frogs = livingFrogs(season);
  if (!toads.length) return FROG;
  if (toads.length > frogs.length) return TOAD;
  return null;
}

/**
 * Whether the name the Toads have just sealed gives them the castle (`PROJECT.md`
 * section 21 point 1) — and so whether the envelope is opened tonight, at the
 * end of this day, instead of at a breakfast that would only exist to open it.
 *
 * **The real rules, on a copy.** `applyToadsChoice` is what the next morning
 * would do, so The Pond Shield blocks a removal here exactly as it would there:
 * a shielded target is not removed, and then the night is not decisive and the
 * stair keeps its cliffhanger. It runs on a copy of the cast because this is a
 * question, not the event — the real call spends the Shield, and spending it
 * here would leave the holder unprotected at the breakfast that really opens
 * the envelope. `winner()` then answers on the copy, so "decisive" is the win
 * condition itself rather than a count restated beside it.
 *
 * **A season the Toads have already won still counts** (Konrad, after
 * iteration 72). The rule is simply: a sealed name, not shielded, after which
 * the Toads have the castle. A Frog win never reaches here with a name, because
 * the meeting seals nothing once the Toads are gone. The day that ruling was
 * made for — a Round Table that left two Toads against one Frog, then a meeting
 * that sealed the last Frog — no longer reaches the meeting: since section 21
 * point 3 it ends at the table (`wonAtTheTable`, asked first by
 * `seasonFinale`). What is left on this path is a season already over before
 * its night, which only a caller can run.
 *
 * @param {object} season
 * @param {?string} targetId  the sealed name, `day.overnight.targetId`
 * @returns {?{targetId: string}} null when the night leaves the game open
 */
export function decisiveNight(season, targetId) {
  if (!targetId || winner(season) === FROG) return null;
  const sealed = season.players.find((player) => player.id === targetId);
  // A name that is not in the living cast opens nothing.
  if (!sealed || sealed.removed) return null;
  const copy = { ...season, players: season.players.map((player) => ({ ...player })) };
  const outcome = applyToadsChoice(copy, targetId);
  if (!outcome.removedId) return null;
  remove(copy, outcome.removedId, { day: 0, reason: 'toads' });
  return winner(copy) === TOAD ? { targetId } : null;
}

/**
 * Whether **this day's Round Table** has just given the Toads the castle
 * (`PROJECT.md` section 21 point 3) — and so whether the day ends at the table:
 * no evening, no Toads Meeting, and the finale straight after the vote.
 *
 * Three things, all read off the cast as it stands: the Toads have won; the
 * table sent somebody out **today**; and it was that departure that did it —
 * with them back in the cast the game would still be open. The last is what
 * "as a result of The Round Table" means, and it keeps a season that was
 * already over (a day after a finale, which the season page never offers but
 * a caller can run) on its old path.
 *
 * **It answers about the state it is handed, at the moment it is asked**, and
 * that is a contract rather than a detail. While a day runs, the engine asks
 * it after the vote and before the night, which is the only moment it is
 * meaningful. After the day it would also see the night's removals and could
 * call an envelope finale a table win, so a finished day is read off its log
 * (`tableFinaleIn`), and a rewind asks it of the checkpoint's own cast — never
 * of the season as the day left it.
 *
 * @param {{players: Array}} season  the cast, as of the moment asked about
 * @param {number} dayNumber
 * @returns {?{targetId: string}}  the player the table sent out, or null
 */
export function wonAtTheTable(season, dayNumber) {
  if (winner(season) !== TOAD) return null;
  const loser = (season.players ?? []).find(
    (player) => player.removed?.reason === 'round-table' && player.removed?.day === dayNumber,
  );
  if (!loser) return null;
  const without = { players: season.players.map((player) => (player.id === loser.id ? { ...player, removed: null } : player)) };
  return winner(without) === TOAD ? null : { targetId: loser.id };
}

/**
 * Which of the season's last endings, if either, this day's ending phase plays
 * — the one question the engine, the estimate and the Regenerate dialog all
 * ask, so they cannot come to disagree about it.
 *
 * The table first: a day whose vote won it has not run a Toads Meeting, so
 * `overnight` still holds *last* night's name, and asking `decisiveNight` of it
 * would be asking about an envelope that was opened at breakfast.
 *
 * @param {{players: Array}} season  the cast at the ending (or the checkpoint)
 * @param {number} dayNumber
 * @param {?string} sealedId  tonight's sealed name, `day.overnight.targetId`
 * @returns {?{targetId: string, by: 'table'|'envelope'}}
 */
export function seasonFinale(season, dayNumber, sealedId) {
  const table = wonAtTheTable(season, dayNumber);
  if (table) return { ...table, by: 'table' };
  const night = decisiveNight(season, sealedId);
  return night ? { ...night, by: 'envelope' } : null;
}

/**
 * Two Frogs leave on every day after the first, and the day's schedule is why:
 * the name the Toads sealed last night is opened in the day's **first** phase
 * (3.1), and the Round Table votes somebody out that afternoon. Day 1 is the
 * exception — it has no vote at all (1.23) and no night behind it.
 *
 * Since section 21 the one night that is *not* opened the next morning is the
 * one that gives the Toads the castle: that envelope is opened at the end of
 * its own day (`decisiveNight`), so the season's last day can take a third.
 */
export const REMOVALS_PER_DAY = 2;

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
 * **A night that wins it ends its own day** (section 21), and the walk asks
 * `decisiveNight` — the game's own rule — at every night rather than booking
 * each night to the next morning. With `winner()`'s strict rule (the Toads
 * must *outnumber* the Frogs) that changes no episode count: the table is the
 * one it was before section 21, because a cast that needs an odd number of
 * Frogs removed now wins on a night, and ends the day it would otherwise have
 * ended at the next morning's vote. What changed is *which* removal ends it,
 * and so what the last day's `removalsByDay` holds.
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

  let episodes = 0;
  const removalsByDay = [];
  /** A night's name that did not win it: opened the next morning (3.1). */
  let sealed = null;

  for (;;) {
    episodes += 1;
    let removed = 0;
    // The morning: last night's envelope, then the afternoon's vote. Day 1 has
    // neither — no night behind it and no vote (1.23).
    if (sealed) {
      remove(season, sealed, { day: episodes, reason: 'toads-meeting' });
      removed += 1;
      sealed = null;
    }
    if (episodes > 1 && !winner(season)) {
      const frog = livingFrogs(season)[0];
      if (frog) {
        remove(season, frog.id, { day: episodes, reason: 'round-table' });
        removed += 1;
      }
    }
    // The night. A name that wins it is opened tonight and the season ends on
    // this day; any other waits for breakfast.
    if (!winner(season)) {
      const frog = livingFrogs(season)[0];
      if (frog && decisiveNight(season, frog.id)) {
        remove(season, frog.id, { day: episodes, reason: 'toads-meeting' });
        removed += 1;
      } else if (frog) {
        sealed = frog.id;
      }
    }
    removalsByDay.push(removed);
    if (winner(season)) break;
    // Cannot happen while the game is open, and is the loop's only floor.
    if (!sealed && !removed && episodes > 1) break;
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
