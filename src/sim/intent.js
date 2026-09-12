// Who acts next (PROJECT.md 2.5).
//
// Every round, each player in the phase is asked a single cheap question — "do
// you want to act, and how badly?" — and this file turns the answers into the
// order in which people actually act. It is deliberately pure: no log, no
// model, no engine. The whole conversational algorithm is testable from a list
// of numbers.
//
// The rules, in the spec's own terms:
//
//   - Ordered by urgency, highest first. That is the personal importance of the
//     action to the player, not a judgement anyone else makes.
//   - Several people may act at once — that is how a competition works, with
//     three frogs hauling on the same rope.
//   - **But only one voice per room.** If four of them want to speak, the one
//     who wants it most gets the floor and the others have to hold it. That is
//     what "who was faster to speak" comes down to.
//   - Unless they want it *exactly* as much. Equal urgency means equally
//     important, so they all speak, one after another in a random order: they
//     talk over each other, which is what a real room does.

/** The most a player may claim. */
export const MAX_URGENCY = 100;

/** What a round of intents leaves the leg to do next (`PROJECT.md` section 9). */
export const ROUND_ACT = 'act';
export const ROUND_ASK_AGAIN = 'ask-again';
/** …and since section 12 point 4, Molly asking the room herself. */
export const ROUND_PLEAD = 'plead';
export const ROUND_OVER = 'over';

/**
 * May Molly break this silence herself, out loud? (section 12 point 4)
 *
 * > "If the Round Table starts with a silence (twice) then let Molly say a
 * > fixed line asking everybody if they are sure nobody has anything to say."
 *
 * Three clauses, and each of them is one of the sentence's own words:
 *
 * - **`pleaPhase`** — "the Round Table". Passed in as a fact rather than tested
 *   here, because this file has no log, no model, no engine and no schedule in
 *   it, and that is its whole character. `engine.js` owns the phase ids and is
 *   the one place the phase is named (`mayPleadIn`), so `estimateCalls` charges
 *   the same phase the loop spends it on — section 8 point 1's lesson about
 *   `actionScale`, which the budget reaches through two independent call sites.
 * - **`silentThroughout`** — "**starts** with a silence". A table that talked
 *   for four rounds and then ran out has had its discussion; this is for a table
 *   that has said nothing at all. Read off the log as "every round of this leg
 *   so far came back empty", which is stronger than counting actions: a round
 *   that gave the floor to somebody who then left the room takes no action but
 *   is not a silence, and the log says which.
 * - **`pleaded`** — the bound, and the only one there is. Read back off the log
 *   the way section 9 reads `askedAgain`, never kept in a local: a leg resumed
 *   from a mid-leg checkpoint has to remember that she has already asked. **It
 *   is what makes firing twice impossible**, and it is deliberately not
 *   `silentThroughout` doing that job — after the plea the room may still be
 *   silent, and it is being asked whether it is *sure*, not asked again for
 *   ever.
 *
 * The precedent for the shape is `interviewOver` / `mollyMayComment` (section 10
 * point 1): the "is it over" rule and the "may she say something" rule are two
 * pure predicates composed, rather than one with a flag in it.
 */
export function mollyMayBreakSilence({
  pleaPhase = false, silentThroughout = false, pleaded = false,
} = {}) {
  return Boolean(pleaPhase) && Boolean(silentThroughout) && !pleaded;
}

/**
 * Is Molly asked, this round, whether the task has been finished?
 * (`PROJECT.md` section 13 point 2)
 *
 * > "Make sure that the Competition phase ends when players met the victory
 * > conditions, before the budget of 5 times the base value is used."
 *
 * **There are no victory conditions to test**, and that is the whole problem
 * the point sets: nothing in this codebase knows whether the rope went round
 * the post — a competition is still won by talking about it, and 2.31 does not
 * change that, it only asks Molly to *read* the talk afterwards. So the phase
 * cannot end on a check. It ends on a **judgement**, made during the phase by
 * the one person entitled to make it, which is exactly 2.31 asked earlier and
 * more often.
 *
 * This is the half of that which is arithmetic, and it has three clauses:
 *
 * - **`judgePhase`** — the competition, and nothing else. Passed in as a fact
 *   rather than tested here, because this file has no log, no model, no engine
 *   and no schedule in it. `engine.js` owns the phase ids (`mayJudgeIn`) and is
 *   the one place the phase is named, so `estimateCalls` charges the same phase
 *   the loop spends it in — section 8 point 1's `actionScale` lesson, where a
 *   number written at one of two call sites is a silent disagreement about
 *   money.
 * - **`actionsDone > 0`** — a phase cannot be won in its first round. Nothing
 *   has happened when the loop opens, so there is nothing for her to judge and
 *   the answer could only be "no"; asking is a call spent on a foregone
 *   conclusion. **Counted in actions rather than in rounds**, which is the
 *   stronger reading of the same sentence: a first round that came back silent
 *   (section 9) has also done nothing.
 * - **`askedAt`** — how many actions were on the record the last time she was
 *   asked. She is not asked twice about the same field: a round that took no
 *   action leaves the log exactly as she has already judged it, so the second
 *   answer is the first one bought again. This is what makes section 9's two
 *   silent rounds free, and it is the clause that makes the cost a number.
 *
 * The precedent for the shape is `mollyMayBreakSilence` and, behind it,
 * `interviewOver` / `mollyMayComment` (section 10 point 1): the "may she say
 * something" rule is a pure predicate composed with the loop, never a flag
 * inside it. Pure and exported, because the path it guards is unreachable in a
 * dry run unless `setFakeTaskDone` is turned on — so this is where the rule is
 * really checked.
 */
export function mayJudgeTask({ judgePhase = false, actionsDone = 0, askedAt = -1 } = {}) {
  return Boolean(judgePhase) && actionsDone > 0 && actionsDone !== askedAt;
}

/**
 * Is this the round where Molly says half the time has gone?
 * (`PROJECT.md` section 18 point 2)
 *
 * > "Make Molly inform players during the Competition phase that half of the
 * > time has passed (the action budget for Competition)."
 *
 * Half of **what** is the one thing to get right, and the point answers it in
 * its own parenthesis: the action budget, which since section 13 point 1 is
 * five times the configured number and comes out of `phaseActions`. Not a
 * clock, and not the number of rounds — a round that fell silent (section 9)
 * spent no time by this measure, which is the same reading `mayJudgeTask`
 * takes of "a phase cannot be won in its first round".
 *
 * Four clauses, and two of them are about firing **once**:
 *
 * - **`halfwayPhase`** — the competition and nothing else, passed in as a fact
 *   for `mayJudgeTask`'s reason: this file has no schedule in it.
 * - **`actionsDone >= ceil(budget / 2)`** — half *gone*, so at a budget of
 *   fifty it is the round that opens on the twenty-fifth action. `ceil` rather
 *   than `floor` because an odd budget has no halfway action and the later
 *   round is the one where half of it is really behind them.
 * - **`!said`** — it is a visible line, so saying it twice is a host repeating
 *   herself to a room that heard her. The caller reads this back **off the
 *   log**, not out of a local, which is `detail.askAgain`'s and `detail.plea`'s
 *   rule and for their reason: a mid-phase resume must not say it again.
 * - **`budget > 1`** — solved rather than guarded, strictly: at a budget of one
 *   the loop never opens a round with an action on the record. It is written
 *   down because the arithmetic is what makes it true and a reader should not
 *   have to rediscover that.
 *
 * Pure and exported, and **deliberately independent of the early exit**
 * (section 13 point 2), which is asked at the same seam. Neither can suppress
 * the other and the loop asks them in the order that matters: she judges first,
 * so a field that is finished ends there and never hears that half its time has
 * gone — which is correct, and is why a competition can run to its end without
 * this line ever being said.
 */
export function mayCallHalfway({
  halfwayPhase = false, actionsDone = 0, budget = 0, said = false,
} = {}) {
  if (!halfwayPhase || said || budget <= 1) return false;
  return actionsDone >= Math.ceil(budget / 2);
}

/**
 * What happens after a round: somebody acts, the room is asked once more, or
 * the leg is over (`PROJECT.md` section 9).
 *
 * A round nobody wanted used to end the leg on the spot — the anti-babbling
 * rule, and it is still what ends every leg. What changed is that the first
 * silence buys the room **one** more round: it is told that nobody spoke and
 * nobody moved, and asked again. That is the whole mechanism, and it only works
 * because the telling is a visible line: a second poll of the same players with
 * the same personal logs would be the same question, and a model that answered
 * "nothing to say" would answer it again. The new fact in their log is what the
 * second answer can be different *about*.
 *
 * **`askedAgain` does not reset when somebody speaks**, and that is the reading
 * of "one last time for them to respond to the silence": under a counter that
 * reset, it would be one last time *this* time and again later, which is not
 * what the sentence says. It also keeps the cost a number rather than a
 * multiplier — at most one extra round of metaprompts per leg, which
 * `estimateCalls` charges exactly. The engine reads the flag back off the log
 * (the announcement it wrote), so a leg picked up from a mid-leg checkpoint
 * remembers that it has already had its chance.
 *
 * Pure and exported, because the path itself is unreachable in a scripted day:
 * `INTENT_URGENCIES` has one zero in eight, so a whole round of stand-in
 * answers never comes back empty. This is where the rule is really checked.
 *
 * **And since section 12 point 4 there is one more rung below that**: at the
 * Round Table, a leg that has been silent from its first round gets Molly
 * herself, once, before it ends. So a silent Round Table is now poll, notice,
 * poll, plea, poll — and then over, whatever comes back. The ordering of the
 * two is the whole of it: `askedAgain` is checked first because the room is
 * told before the host is troubled, and `mayPlead` last because it is the
 * final thing tried before the leg is over.
 *
 * @param {{took: number, askedAgain: boolean, mayPlead: boolean}} round
 * @returns {'act'|'ask-again'|'plead'|'over'}
 */
export function roundOutcome({ took = 0, askedAgain = false, mayPlead = false } = {}) {
  if (took > 0) return ROUND_ACT;
  if (!askedAgain) return ROUND_ASK_AGAIN;
  return mayPlead ? ROUND_PLEAD : ROUND_OVER;
}

/** A deterministic shuffle, so a re-run of the same day comes out the same. */
export function seededShuffle(items, seed) {
  const out = [...items];
  let state = (seed >>> 0) || 1;
  for (let i = out.length - 1; i > 0; i -= 1) {
    state = (state * 1103515245 + 12345) & 0x7fffffff;
    const j = state % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Stable numeric seed per string, so a room's coin-flips are reproducible. */
export function hashSeed(text) {
  let hash = 0;
  for (const char of String(text)) hash = (hash * 31 + char.charCodeAt(0)) & 0x7fffffff;
  return hash;
}

/**
 * One model's answer, cleaned up.
 *
 * `act` is the gate and `intent` says which kind of thing they want to do, so
 * `intent: 'none'` overrides an `act: true` — a model that says "yes, and I
 * have nothing to do" has answered the real question in the second half.
 *
 * @returns {{act: boolean, urgency: number, intent: 'speak'|'act'|'none', because: string}}
 */
export function normalizeIntent(answer) {
  const raw = Number(answer?.urgency);
  const urgency = Number.isFinite(raw) ? Math.max(0, Math.min(MAX_URGENCY, Math.round(raw))) : 0;
  const intent = answer?.intent === 'speak' || answer?.intent === 'act' ? answer.intent : 'none';
  const act = answer?.act === true && urgency > 0 && intent !== 'none';
  return {
    act,
    urgency: act ? urgency : 0,
    intent: act ? intent : 'none',
    because: typeof answer?.because === 'string' ? answer.because : '',
  };
}

/**
 * One round of intents -> the players who act, in the order they act.
 *
 * @param {Array} intents  [{playerId, roomId, act, urgency, intent}]
 * @param {object} [options]
 * @param {number} [options.seed]   round seed, for the tie shuffles
 * @param {number} [options.limit]  how many actions the phase has left
 * @returns {Array} [{playerId, roomId, urgency, intent, canTalk, interjecting}]
 */
export function chooseFloor(intents, { seed = 0, limit = Infinity } = {}) {
  const willing = intents.filter((entry) => entry.act && entry.urgency > 0);

  const rooms = new Map();
  for (const entry of willing) {
    if (!rooms.has(entry.roomId)) rooms.set(entry.roomId, []);
    rooms.get(entry.roomId).push(entry);
  }

  const chosen = [];
  for (const [roomId, group] of rooms) {
    // Handling things, moving, pulling a face: nobody has to wait their turn.
    for (const entry of group.filter((one) => one.intent !== 'speak')) {
      chosen.push({ ...entry, canTalk: false, interjecting: false });
    }

    const speakers = group.filter((one) => one.intent === 'speak');
    if (!speakers.length) continue;

    // The floor goes to whoever wants it most — and to everyone who wants it
    // exactly as much, because there is nothing to separate them.
    const top = Math.max(...speakers.map((one) => one.urgency));
    const tied = speakers.filter((one) => one.urgency === top);
    const order = tied.length > 1 ? seededShuffle(tied, seed + hashSeed(roomId)) : tied;
    order.forEach((entry, index) => {
      chosen.push({ ...entry, canTalk: true, interjecting: index > 0 });
    });
  }

  // Highest importance first. The sort is stable, so a tied group keeps the
  // random order it was just given rather than being reshuffled by the sort.
  chosen.sort((a, b) => b.urgency - a.urgency);
  return Number.isFinite(limit) ? chosen.slice(0, Math.max(0, limit)) : chosen;
}
