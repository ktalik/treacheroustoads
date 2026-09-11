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
export const ROUND_OVER = 'over';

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
 * @param {{took: number, askedAgain: boolean}} round
 * @returns {'act'|'ask-again'|'over'}
 */
export function roundOutcome({ took = 0, askedAgain = false } = {}) {
  if (took > 0) return ROUND_ACT;
  return askedAgain ? ROUND_OVER : ROUND_ASK_AGAIN;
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
