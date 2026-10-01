// Runs a day, one action at a time (PROJECT.md 1.7, 1.9 and 2.5).
//
// `runDay` is an async generator so the UI owns the pacing: it can pull one
// step, one phase, or drain to the end, and it can stop between pulls. Every
// pull yields what just happened, which is what lets generation and playback
// run in parallel (1.3).
//
// A phase is a **floor loop** (2.5), not a fixed number of turns. Each round
// asks everyone present the one cheap question — "do you act, and how badly?" —
// and `intent.js` turns the answers into who actually acts. The people chosen
// act one at a time in urgency order, so each hears the one before, and a round
// where nobody wants anything ends the phase rather than padding it out.
//
// It also yields a `checkpoint` at the end of every phase. That is the unit a
// stopped run resumes from (1.10) — see `checkpoint.js`.
//
// `scenes` events arrive at two different rhythms. With a Video Editor there is
// one per phase, because the editor is given the phase as a batch. With no
// editor there is nothing to wait for, so they arrive as the lines are written
// (2.3) and the player is never a whole phase behind the simulation.

import {
  append, place, occupantsOf, setNotes, isInvisible, THOUGHTS_ROOM,
  seedItems, getItem, itemsIn, loose, carriedBy, takeItem, dropItem,
} from './logs.js';
import { getLocation, boatRooms, objectsOf, wallsOf, BOAT_CAPACITY } from '../world/locations.js';
import { equipmentFor } from '../world/items.js';
import { phasesForDay, phaseActions } from '../schedule.js';
import { normalizeEmotion, emotionLine } from '../emotions.js';
import {
  applyToadsChoice, remove, winner, livingPlayers, livingToads, hasEditor,
  shieldHolder, awardShield, seasonFinale, wonAtTheTable, isAlive, TOAD,
} from './rules.js';
import { snapshotDay } from './checkpoint.js';
import {
  runToadSelection, runRoundTable, runToadsArrival, runToadsMeeting, runInterviews, runFinale,
  WELCOME_RULES,
} from './ceremonies.js';
import {
  chooseFloor, seededShuffle, hashSeed, roundOutcome, mollyMayBreakSilence, mayJudgeTask,
  mayCallHalfway,
  ROUND_ASK_AGAIN, ROUND_PLEAD, ROUND_OVER,
} from './intent.js';

/**
 * Actions in one phase (2.5) — pairs of (player, action), counted across every
 * room the phase runs in. Not turns: a round where nobody wants the floor costs
 * nothing from this budget and ends the phase instead.
 */
export const DEFAULT_ACTIONS_PER_PHASE = 10;

/**
 * What the room is told when a round comes back empty (`PROJECT.md` section 9).
 *
 * The silence is **presented to everyone** and then the intent is polled once
 * more, and this line is the whole of the first half: a second poll of the same
 * players with the same personal logs is the same question, so what makes the
 * second answer able to differ is that the silence is now a fact in every one
 * of their logs.
 *
 * It names nobody and gives no count, exactly like `closeFloor`'s own line and
 * the arrival's footsteps, and it is an invitation rather than a stage
 * direction: what the room is told is that it went quiet, not that a poll is
 * being re-run. Nothing in the castle knows there is a poll.
 */
export const SILENCE_NOTE = 'The room goes quiet: nobody speaks, and nobody moves. '
  + 'The silence stretches out, waiting for anyone who wants to break it.';

/**
 * And what **Molly** says when the Round Table has said nothing at all
 * (`PROJECT.md` section 12 point 4).
 *
 * > "If the Round Table starts with a silence (twice) then let Molly say a
 * > fixed line asking everybody if they are sure nobody has anything to say.
 * > To encourage them, say that it's their only opportunity, before the game
 * > moves forward."
 *
 * **Authored**, which by now has four precedents (`TOAD_RULES`,
 * `WELCOME_RULES`, `INTERVIEW_QUESTIONS`, `SILENCE_NOTE`) and the point's own
 * word for it: "a fixed line". It costs no call, and `tests/estimate.html`
 * asserts that rather than assuming it.
 *
 * **Here rather than in `ceremonies.js`**, where Molly's other authored text
 * lives, because this line and `SILENCE_NOTE` are a pair: the same branch of
 * the same loop writes them, for the same reason, and separating them would put
 * two halves of one mechanism in two files. `ceremonies.js` holds the text of
 * *ceremonies*.
 *
 * **One line, not a block.** The point says "a fixed line", and every line said
 * at this table enters every player's personal log and therefore every later
 * prompt — `WELCOME_RULES`' seven are already the largest block of authored
 * text any prompt carries.
 *
 * It says what happens next rather than what does not (5.8): the papers, the
 * vote, the day moving on. Naming the alternative in order to rule it out is
 * what puts the idea of it in the room.
 */
export const SILENCE_PLEA = 'Nobody at all? Then be certain of it. This is your one chance '
  + 'to speak at this table today: say it now, or the papers go round, the vote is counted, '
  + 'and the day moves on.';

/** The one phase where the field is covered in things to handle (1.17). */
export const ITEM_PHASE = 'competition';

/**
 * May Molly stop this phase the moment she judges the task finished?
 * (`PROJECT.md` section 13 point 2)
 *
 * The competition, and only the competition — which is `ITEM_PHASE` under
 * another name, because the field covered in things to handle and the field
 * with a task to finish are the same field. Named as its own function for
 * `mayPleadIn`'s reason and no other: the loop that spends the judging call and
 * `estimateCalls`, which charges for it, are two independent readings in two
 * files, and section 8 point 1 is the record of what that costs when they
 * disagree.
 *
 * `competition-result` is deliberately not this. It is its own phase with its
 * own loop (2.31), there is no task running in it, and the point names the
 * Competition.
 */
export function mayJudgeIn(phase) {
  return phase?.id === ITEM_PHASE;
}

/**
 * May Molly call the halfway mark in this phase? (section 18 point 2)
 *
 * The competition, which is `mayJudgeIn`'s phase under a third name, and named
 * separately for the same reason that one is: the two are asked at the same
 * seam of the same loop and must stay independent of each other. Nothing else
 * in the day has a budget worth half of — the result, the Round Table and the
 * chats all run until the room runs out of things to say.
 */
export function mayHalfwayIn(phase) {
  return phase?.id === ITEM_PHASE;
}

/**
 * What she says when half the budget has gone (section 18 point 2).
 *
 * > "Make Molly inform players during the Competition phase that half of the
 * > time has passed (the action budget for Competition). This should prompt the
 * > players to work better than up to now."
 *
 * **Authored, and `SILENCE_PLEA` is the precedent** — one fixed line of Molly's,
 * appended by the same loop, out of this file rather than `ceremonies.js`
 * because it is written by a branch of the floor loop and not by a ceremony.
 * The argument for authoring it rather than asking her is the one 5.4 and 8.3
 * make and one of its own: there is **no host turn at the halfway mark**, so a
 * generated line would be a new call per competition — 13.2 has just bought one
 * a round, and this is a sentence with a number in it and nothing to decide.
 *
 * Three things it has to carry, and each is a way of being wrong that reads
 * fine:
 *
 * - **The numbers are the real ones.** `phaseActions` is the single source of
 *   the budget (section 8 point 1) and the caller hands both figures in, so she
 *   cannot tell the field a total the loop does not spend. It is the same rule
 *   `actionBudgetNote` keeps at the start of the phase, and the two now have to
 *   agree about one number — which they do by both being given it.
 * - **It is the group's total**, not an allowance each, exactly as at the start.
 * - **It says what to do about it**, because that is what the point asks the
 *   line to be for: "this should prompt the players to work better than up to
 *   now". A bare announcement of a number is a clock chiming.
 *
 * No spaced em dash: a `system` line carrying one reads as a phase header to
 * anything walking the log back (2.40). This is a `host` line and so is not
 * caught by that, but the rule is cheaper to keep than to remember.
 */
export function halfwayNote(spent, total) {
  return `That is half your time gone: ${spent} of the ${total} the field has between `
    + 'you, and the rest goes the same way. Whatever you are still meaning to do out '
    + 'here, do it now rather than talk about doing it.';
}

/**
 * What Molly must tell the field about the clock (`PROJECT.md` section 13
 * point 3).
 *
 * > "Make sure that Molly always informs players that the competition time is
 * > limited — let her say specifically how much number of actions they have."
 *
 * Three things this has to get right, and each of them is a way of being
 * wrong that is easy to reach:
 *
 * - **The number is the real one.** `phaseActions(phase, actionsPerPhase)` is
 *   the single source of the budget (section 8 point 1) and the caller hands
 *   the result in, so her line cannot say a number the loop does not spend.
 *   Nothing here multiplies anything.
 * - **It is the room's total, not an allowance each.** `legBudgets` divides a
 *   phase's budget between its legs and the competition has exactly one, so the
 *   whole number belongs to the whole field — and a host who said "five each"
 *   to ten players would have promised five times what there is.
 * - **It is a maximum, not a promise.** Since point 2 the phase can end sooner,
 *   so a line saying "you have exactly fifty" would be false the first time she
 *   judged a task finished on round nine. She tells them the limit and that she
 *   may call it before they reach it.
 *
 * Handed to her as a **fact she is performing**, which is `hostTaskFor`'s
 * standing rule (3.1, 2.31): the announcement must be the thing the log already
 * says, never a question the model works out for itself.
 */
export function actionBudgetNote(actions) {
  return 'The field is on a clock and they must be told so before they start. There is room '
    + `out there for **${actions}** things to be done or said in all — that is the whole `
    + `group’s total between them, not ${actions} each — and when it runs out you call `
    + 'time on whatever state the task is in. Say the number itself, plainly and once, so '
    + 'nobody can say afterwards that they did not know. Say as well that it may finish '
    + 'sooner: the moment you judge the task done, you stop it there.';
}

/**
 * Where the vote is (point 23, from day 2).
 *
 * Named because section 12 point 4 needs it in **two** places that must not
 * drift — the loop that spends the extra round and the estimate that charges
 * for it — which is section 8 point 1's lesson about `actionScale` exactly.
 * Day 1's table is `toad-selection` and is deliberately not this: it takes no
 * vote and there is nothing for a plea to be the last chance before.
 */
export const VOTE_PHASE = 'round-table';

/**
 * May Molly break an opening silence herself in this phase?
 * (section 12 point 4)
 *
 * The one place the phase is named, so the engine and `estimateCalls` cannot
 * come to disagree about which phase pays for her. The other two clauses of the
 * rule — "started silent" and "has not already asked" — are read off the log
 * and combined by `mollyMayBreakSilence`, which is pure.
 */
export function mayPleadIn(phase) {
  return phase?.id === VOTE_PHASE;
}

/** Molly comes back with the outcome (2.31). */
export const RESULT_PHASE = 'competition-result';

/** The ending screen (2.40): one appended line, and nothing else at all. */
export const ENDING_PHASE = 'ending';

/**
 * The Interviews (section 7 point 1) — day 1 only, and the one phase that is
 * not a floor loop.
 *
 * It carries `floor: false` in `schedule.js`, so the loop below never runs for
 * it: "the all-players Interview phase is not limited in beats", and what
 * bounds it instead is the cast and the three-speech rule. Everything the phase
 * does is in `runInterviews`.
 */
export const INTERVIEW_PHASE = 'interview';
/**
 * The phase that opens the Toads' sealed envelope (`PROJECT.md` 3.1).
 *
 * "The decision is revealed the next day at breakfast" — so it is the day's
 * **first** phase. It used to be the greeting, an hour later, which meant the
 * whole of breakfast ran with the person the Toads had taken still in the
 * room: metaprompted every round, drawn on the stage, and greeted by Molly at
 * a table she was about to be told was one chair short.
 *
 * Read off the schedule rather than hardcoded, because day 1 has no breakfast —
 * and day 1 has no night behind it either, so it opens no envelope at all and is
 * left completely alone. A literal would have been wrong twice over by now:
 * there is no phase whose id is `'breakfast'` any more (3.7 merged it into the
 * greeting, which is titled Breakfast and runs at eight), and the id of the
 * day's first phase is not something this function should have an opinion on.
 */
export function overnightPhaseId(dayNumber) {
  return dayNumber > 1 ? phasesForDay(dayNumber)[0].id : null;
}

/**
 * A phase, split into the pieces its floor loop runs one after another (5.9).
 *
 * Almost every phase is **one** leg holding every room it has: the hall and the
 * quiet corner are the same conversation, and somebody may walk between them
 * mid-round. The arrival is the exception, and it is the whole of this point:
 * the boats are five separate conversations that never hear each other (1.6,
 * and `sealed: true` above), so running them in one loop asked every passenger
 * of every boat to fill one boat's action, and `chooseFloor`'s one-voice-
 * per-room rule then handed a line to each boat in the same round. `uncutCut`
 * groups shots by room, so the episode cut back and forth every round —
 * introduce, introduce, back to the first for small talk — which is exactly
 * what Konrad reported.
 *
 * A loop over rooms, never a special case for two: five boats of five is a
 * legal cast and comes out as five legs.
 */
export function legsOf(phase, rooms) {
  return phase.rooms === 'boats' ? rooms.map((room) => [room]) : [rooms];
}

/**
 * How `actionsPerPhase` is divided between the legs, one share each.
 *
 * The budget is a **total for the phase**, spent across every room in it — that
 * is 2.5's rule, and a small value already starves a multi-room phase. So the
 * legs divide it rather than each taking the whole thing, or an arrival would
 * cost as many actions as the river has boats.
 *
 * **By passenger, not by boat.** An even split is the obvious reading and it is
 * wrong at the common cast size: six players are a boat of five and a boat of
 * one, and half the phase's actions handed to the lone passenger is five beats
 * of somebody talking to themselves on a river. A share of the talk should be a
 * share of the people, so this is proportional, with the remainder going to the
 * largest fractional shares (ties to the earlier boat). The shares always add
 * back up to the total exactly, and one leg gets all of it — which is every
 * phase but the arrival, unchanged.
 *
 * A boat can come out with **nought** at a small budget, and that is the right
 * answer rather than a floor of one: a floor would push the total over the
 * budget the moment there were more boats than actions. Its passengers still
 * introduce themselves and the boat still gets its closing line.
 */
export function legBudgets(total, sizes) {
  const people = sizes.reduce((sum, n) => sum + n, 0);
  if (people <= 0 || total <= 0) return sizes.map(() => 0);
  const exact = sizes.map((n) => (total * n) / people);
  const shares = exact.map((value) => Math.floor(value));
  let left = total - shares.reduce((sum, n) => sum + n, 0);
  const byRemainder = exact
    .map((value, index) => ({ index, frac: value - Math.floor(value) }))
    .sort((a, b) => (b.frac - a.frac) || (a.index - b.index));
  for (const { index } of byRemainder) {
    if (left <= 0) break;
    shares[index] += 1;
    left -= 1;
  }
  return shares;
}

/**
 * How many people each leg holds, for a cast of `aliveCount`.
 *
 * Exported so `estimateCalls` can charge the arrival the way it is actually
 * run — one round per boat rather than one round per phase — without a second
 * copy of `boatRooms`' arithmetic that could drift from it.
 */
export function legSizes(phase, aliveCount) {
  if (phase.rooms !== 'boats' || aliveCount <= 0) return [Math.max(0, aliveCount)];
  const boats = Math.max(1, Math.ceil(aliveCount / BOAT_CAPACITY));
  return Array.from({ length: boats }, (_, index) => Math.min(BOAT_CAPACITY, aliveCount - index * BOAT_CAPACITY));
}

/** The rooms a phase runs in, who starts where, and what stands in them. */
export function roomsForPhase(phase, players) {
  if (phase.rooms === 'boats') {
    const shared = objectsOf('the-river');
    return boatRooms(players).map((boat) => ({
      id: boat.id,
      name: boat.name,
      locationId: 'the-river',
      locationName: getLocation('the-river').name,
      // The river's own reeds plus this boat's hull: what a passenger can see.
      objects: [...shared, ...boat.objects],
      players: boat.players,
      // Nobody swaps boats mid-river (1.9).
      sealed: true,
    }));
  }

  const ids = Array.isArray(phase.rooms) ? phase.rooms : [phase.location];
  const rooms = ids.map((id) => {
    const location = getLocation(id);
    return {
      id,
      name: location.name,
      locationId: id,
      locationName: location.name,
      objects: location.objects,
      players: [],
      sealed: false,
    };
  });
  // Everyone starts in the phase's main room; they may wander from there.
  // The Toads Meeting is the exception: the Frogs have gone to the hotel — and
  // the ending screen is the other one: nobody is on the stair but Molly, and
  // she is not a player. An empty room is what makes the whole phase free —
  // the floor loop finds nobody present and stops before it asks anything.
  if (phase.id === ENDING_PHASE) return rooms;
  rooms[0].players = phase.id === 'toads-meeting'
    ? players.filter((player) => player.role === 'Toad')
    : [...players];
  return rooms;
}

/**
 * The room the season's last ending is played in (section 21 point 1), with
 * everyone still in the game in it.
 *
 * Kept apart from `roomsForPhase` rather than folded into it because the phase
 * is the same one either way — `ending`, at eight — and which room it uses is
 * decided by the night, not by the schedule: the stair on every other day, and
 * `phase.finale` (the Pond) on the night that gives the Toads the castle. The
 * stair seats nobody (`anchors: null`), and this is the one ending that has a
 * cast to show.
 */
export function finaleRooms(phase, players, locationId = phase.finale) {
  const location = getLocation(locationId);
  return [{
    id: location.id,
    name: location.name,
    locationId: location.id,
    locationName: location.name,
    objects: location.objects,
    players: [...players],
    sealed: false,
  }];
}

/**
 * What one player can handle right now — the same answer for the metaprompt and
 * for the turn, so a frog cannot be asked "do you want to pick that up?" and
 * then be offered a different field when they say yes.
 */
function itemContext({ log, phase, roomId, playerId }) {
  const canUseItems = phase.id === ITEM_PHASE && itemsIn(log, roomId).length > 0;
  return {
    canUseItems,
    loose: canUseItems ? loose(log, roomId) : [],
    carrying: canUseItems ? carriedBy(log, playerId) : [],
  };
}

/**
 * @param {object} options
 * @param {object} options.season
 * @param {object} options.day
 * @param {object} options.log       from createLog()
 * @param {object} options.agents    from createAgents()
 * @param {number} [options.actionsPerPhase]
 * @param {number} [options.startPhase]   resume: the first phase to run (1.10)
 * @param {number} [options.startScenes]  resume: scenes already in the episode
 * @param {number} [options.startAction]  resume: actions already taken **in the
 *   leg named by `startLeg`** (5.9; the same number as before for the eight
 *   phases out of nine that have only one leg)
 * @param {number} [options.startLeg]     resume: the leg of that phase (5.9)
 * @param {?AbortSignal} [options.signal]
 * @yields {{type: 'phase'|'entry'|'scenes'|'checkpoint'|'done', ...}}
 */
export async function* runDay({
  season, day, log, agents, actionsPerPhase = DEFAULT_ACTIONS_PER_PHASE, signal = null,
  startPhase = 0, startScenes = 0, startAction = 0, startShots = 0, startLeg = 0,
}) {
  const phases = phasesForDay(day.number);
  const roleOf = (player) => (player.role === TOAD ? TOAD : 'Frog');

  // A resumed run must not re-announce what the last one already produced.
  const emitted = new Set(log.entries.map((entry) => entry.id));
  let sceneCount = startScenes;
  /** Everything appended since we last handed the batch to the editor. */
  let pending = [];
  const editor = hasEditor(season);
  /**
   * Whether this phase's lines go to the editor as a batch. It is `editor` for
   * every phase but one: the season's last ending (section 21) is authored,
   * and an editor keeping "the first two beats" of it would cut the name, the
   * departure or "the end" — so it goes on camera whole, the way an uncut
   * phase does, and costs no cut. Reset at every phase.
   */
  let cutting = editor;
  /** No editor: the phase's cut, built line by line. Reset at every phase. */
  let cut = null;
  /** The phase currently running, for the cut and the events it yields. */
  let currentPhase = null;

  function abortIfNeeded() {
    if (signal?.aborted) throw new DOMException('Generation stopped', 'AbortError');
  }

  /**
   * Yields any entries appended since the last drain, and — when there is no
   * Video Editor — the shots they opened.
   *
   * With an editor the visible ones pile up in `pending` until the phase ends,
   * because that is the batch the editor is given. With no editor there is
   * nothing to wait for: the cut *is* the day, so a line goes on camera the
   * moment it is written (2.3) instead of at the end of the phase.
   */
  function* drainEntries() {
    const fresh = [];
    for (const entry of log.entries) {
      if (emitted.has(entry.id)) continue;
      emitted.add(entry.id);
      if (!isInvisible(entry.roomId)) fresh.push(entry);
      yield { type: 'entry', entry };
    }
    if (!fresh.length) return;
    if (cutting) {
      pending.push(...fresh);
      return;
    }
    // Entries first, then the shot: the player rebuilds the field from the log,
    // so a scene must never arrive before the lines it is made of.
    const opened = cut.add(fresh);
    if (!opened.length) return;
    sceneCount += opened.length;
    yield { type: 'scenes', scenes: opened, phase: currentPhase };
  }

  for (const [index, phase] of phases.entries()) {
    if (index < startPhase) continue;
    /**
     * **The day ends at the table** (`PROJECT.md` section 21 point 3, Konrad's
     * ruling): once this day's vote has given the Toads the castle, the phases
     * flagged `endsAtTheTable` (the evening and the Toads Meeting) are not
     * played. Nothing is left to decide, and they would only spend calls.
     *
     * Asked of the cast as it stands, at every phase, rather than remembered
     * from the Round Table: a run resumed or rewound from the checkpoint the
     * vote left (whose phase is the evening) has restored exactly that cast, so
     * it skips the same phases without being told — the "resume must not replay
     * the skipped phases" property is this line, not a flag on the checkpoint.
     * A skipped phase writes nothing, yields nothing and leaves no checkpoint;
     * the vote's checkpoint is the last one before the ending's.
     */
    if (phase.endsAtTheTable && wonAtTheTable(season, day.number)) continue;
    abortIfNeeded();
    currentPhase = phase;
    /**
     * Picking a phase up in the middle of its floor loop (2.2). Everything the
     * phase opened with — the header, the overnight removal, Molly's plan, the
     * equipment, the introductions, her host turn — has already happened and is
     * still in the log, so it must not happen twice. Only the first phase of a
     * run can be resumed this way; every phase after it starts properly.
     */
    // Since 5.9 a resume can also land at the *start* of a later leg — boat two,
    // with boat one whole on the record — which is just as much "the phase's
    // opening has already happened" as landing mid-round is.
    const resumingMidPhase = index === startPhase && (startAction > 0 || startLeg > 0);
    /**
     * The night that gives the Toads the castle (section 21 point 1): asked at
     * the ending, where the name the meeting just sealed is on `day.overnight`
     * and the day's own removals have all happened. `decisiveNight` runs the
     * morning's own rules on a copy, so The Pond Shield still blocks it — and a
     * blocked night is not decisive, so the stair keeps its cliffhanger.
     */
    //
    // …or the Round Table's vote (section 21 point 3), asked first: a day the
    // table won ran no meeting, so `day.overnight` is still *last* night's name
    // and the envelope question would be about one breakfast already opened.
    // `seasonFinale` is the one function the estimate and the Regenerate dialog
    // ask too.
    const finale = !resumingMidPhase && phase.id === ENDING_PHASE && phase.finale
      ? seasonFinale(season, day.number, day.overnight?.targetId ?? null)
      : null;
    cutting = editor && !finale;
    // A phase boundary is a hard cut: the last shot of the previous one is
    // closed and never extended again, so the checkpoint's scene count holds.
    // The Round Table's finale (section 21 point 3) is captioned with its own
    // name, not the envelope's: same phase id, so the shot still belongs to
    // the ending.
    const cutPhase = finale?.by === 'table' && phase.tableFinale ? { ...phase, title: phase.tableFinale.title } : phase;
    cut = cutting ? null : uncutCut(cutPhase, index === startPhase ? startShots : 0);

    /**
     * Whoever the Toads sealed last night is gone **before the day's first
     * phase is staged** (`PROJECT.md` 3.1) — they were carried off in the
     * night and are not in the room to hear about it.
     *
     * The order is the fix, and it is why this sits above `alive` rather than
     * beside the line it writes. `append` captures an entry's audience from
     * occupancy at append time, which is the right rule and must not change;
     * so a player still in occupancy when the phase header is written is in
     * that header's audience, and `stageCast` in `day.js` unions a shot's
     * audiences — which drew them standing in the hall for the whole scene
     * while every prompt from the announcement onward said they had gone.
     * Removing them here means they are in no occupancy, no audience, no
     * prompt and no shot of the day at all.
     *
     * The announcement itself is written below, after the header, so the log
     * still reads as a room being told something.
     */
    //
    // A name that has already left opens nothing: the night that gave the
    // Toads the castle was opened at the end of its own day (section 21), and a
    // day after it — which the season page does not offer, but a caller can
    // still run — must not take the same player out a second time.
    const overnight = !resumingMidPhase && phase.id === overnightPhaseId(day.number)
      && day.overnight?.targetId
      && !season.players.find((player) => player.id === day.overnight.targetId)?.removed
      ? applyToadsChoice(season, day.overnight.targetId)
      : null;
    // A Shield holder produced it and stays; there is nothing to remove.
    if (overnight?.removedId) remove(season, overnight.removedId, { day: day.number, reason: 'toads' });

    // Recomputed every phase: the Round Table and the night both remove people.
    const alive = livingPlayers(season);
    // The table's finale seats the player the vote sent out as well, in their
    // own place in the seat order: they are still at the table when the vote
    // is revealed, and walk out on the finale's third beat (`runFinale`).
    const rooms = !finale
      ? roomsForPhase(phase, alive)
      : finale.by === 'table'
        ? finaleRooms(
          phase,
          season.players.filter((player) => isAlive(player) || player.id === finale.targetId),
          phase.tableFinale?.room ?? phase.finale,
        )
        : finaleRooms(phase, alive);

    if (!resumingMidPhase) {
      // Put everyone where the phase says they are (1.4). On a mid-phase resume
      // the checkpoint's occupancy is the truth — people have already moved.
      log.occupancy = {};
      for (const room of rooms) for (const player of room.players) place(log, player.id, room.id);
      if (phase.host !== false) place(log, 'molly', rooms[0].id);
    }

    yield { type: 'phase', phase, rooms };

    // The ending screen (2.40): one line, and then the phase is over. No
    // header — a header names the room as a *structure*, and the stair has no
    // walls, no objects and no floor to name — and no floor loop, because
    // `roomsForPhase` put nobody on it. One entry means one shot, which is
    // what the animation hangs on.
    if (phase.id === ENDING_PHASE) {
      // …unless tonight's envelope gives the Toads the castle (section 21):
      // then it is opened here, in front of everyone, and the season ends on
      // it. Still no header — the finale is the same phase, carrying on from
      // the Toads Meeting, and a title card would be a fourth card in a row of
      // words — and still no floor loop and no model call.
      if (finale) {
        yield* runFinale({
          season, day, log, agents, phase, room: rooms[0], targetId: finale.targetId, by: finale.by,
          // The table's finale is straight after the vote, at four, not at
          // eight (`tableFinale.time` in `schedule.js`).
          time: finale.by === 'table' ? (phase.tableFinale?.time ?? phase.time) : phase.time,
          drainEntries,
        });
      } else if (!resumingMidPhase) {
        const ending = endingText({ day, winner: winner(season) });
        append(log, {
          roomId: rooms[0].id,
          kind: 'system',
          phaseId: phase.id,
          time: phase.time,
          // **It names nobody, and above all not the sealed name.** What is in
          // the envelope is what the next morning's breakfast exists to
          // reveal; an ending card that gave it away would throw the whole
          // cliffhanger away. The text is authored (see `endingText`) rather
          // than asked of Molly for exactly that reason: she knows.
          text: ending.text,
          detail: { ending: { day: day.number, winner: winner(season), title: ending.title } },
        });
        yield* drainEntries();
      }
    } else if (!resumingMidPhase) {
      // Molly's one line over the phase's title card (5.1), asked **before** the
      // header is written so the header can carry the answer. That ordering is
      // the whole reason the card can look backwards only: while a day is
      // generating the player is handed each line as it arrives, and a card that
      // had to look ahead for its own words would sometimes simply not appear.
      //
      // It is not a host turn. She is not placed in the room, is in no
      // audience, and this reaches no `HOST_TASKS` entry — the line is spoken to
      // camera, over a card, and the castle never hears it.
      const titleLine = await mollyTitleLine({ agents, phase, day, room: rooms[0], abortIfNeeded });

      // The header names the room as a structure, not just a name (1.15), so the
      // log can be read back against what was actually standing there.
      append(log, {
        roomId: rooms[0].id,
        kind: 'system',
        phaseId: phase.id,
        time: phase.time,
        text: `${phase.time} — ${phase.title}, ${rooms[0].locationName}`,
        objectIds: rooms[0].objects.map((object) => object.id),
        detail: {
          location: rooms[0].locationId,
          walls: wallsOf(rooms[0].locationId).map((structure) => structure.name),
          objects: rooms[0].objects.map((object) => `${object.name} (${object.kind})`),
          // The chamber is empty until the door swings in (`PROJECT.md` section
          // 3 point 4). This header's audience is the whole room and `stageCast`
          // unions a shot's audiences, so without a marker the Toads are drawn
          // seated, unhooded and **named**, one beat before the arrival that is
          // supposed to introduce them — the reveal spoiled by the frame in
          // front of it. It brackets the arrival the way `detail.eyes` brackets
          // the choosing, and it goes on *this* entry because the arrival does
          // not exist yet while a day is generating: this marker is the only
          // thing that can answer on the run the bug was reported on. A night
          // already on disk has no marker, which is how the bug came back, and
          // `robesFor` falls back to a bounded forward look for the arrival —
          // *underneath* this, never instead of it.
          //
          // It names nobody and gives no count, exactly like the arrival's own
          // marker, and `detail` reaches no prompt, no beat and no personal log.
          ...(phase.id === 'toads-meeting' ? { robes: 'before' } : {}),
          // **The line rides `detail`, never `text`** (5.1). `formatForPrompt`
          // reads `entry.text` alone, so a line kept here cannot reach a prompt
          // or a personal log — the same property `detail.floor` (2.33) and
          // `detail.touched` (2.36) rest on, and `tests/sim.html` hunts a canary
          // through two whole days rather than trusting it.
          ...(titleLine ? { title: titleLine } : {}),
        },
      });
      yield* drainEntries();
    }

    // The envelope, opened in front of the room. The state change already
    // happened above; this is the room being told about it.
    // `applyToadsChoice` answers with no `target` when the sealed id names
    // nobody in the cast; there is then nothing to announce.
    //
    // **This is the one line about the night that every player reads, and
    // rewriting it is most of section 17** ("remove the Agatha Christie
    // effect"). A day log is day-scoped, so at breakfast on day 2 a player's
    // whole personal log is the phase header, this line and Molly's greeting —
    // and it used to read "X was taken by the Toads in the night and has left
    // the castle", which is a body found at dawn: a name, an implication and
    // nothing else. It was the shape of the situation doing the work, not a gap
    // in anybody's briefing.
    //
    // So it says the whole of what happened instead, in the order it happened:
    // the envelope was opened, the Toads settled on it at their own meeting at
    // seven, and the player was gone before the table was laid. Nothing here
    // denies anything — that is 5.8's rule, and naming the genre in order to
    // rule it out is how it gets installed — and there is no room left for a
    // discovery, because the decision has been accounted for.
    //
    // It names nobody but the departing player, whose name the room is being
    // told, and it gives no count: "the Toads" is the team, exactly as it was
    // before. And **no spaced em dash** in a `system` line (2.40's note in
    // `ceremonies.js`), which is why this is two sentences rather than one.
    if (overnight?.target) {
      const who = agents.names[overnight.target.id];
      append(log, {
        roomId: rooms[0].id, kind: 'system', phaseId: phase.id, time: phase.time,
        text: `The envelope named ${who}. The Toads settled on it at their meeting at seven `
          + (overnight.shielded
            ? `last night, and ${who} produced The Pond Shield and stays in the castle.`
            : `last night, and ${who} packed and left the castle at first light, before the `
              + 'table was laid.'),
      });
      yield* drainEntries();
    }

    // Molly plans the day's competition where no player can hear (1.18).
    if (!resumingMidPhase && (phase.id === 'molly-greeting' || phase.id === 'molly-introduction')) {
      abortIfNeeded();
      const idea = await agents.competitionIdea({
        phase,
        pastCompetitions: season.pastCompetitions ?? [],
        shieldInPlay: Boolean(shieldHolder(season)),
      });
      day.competition = idea;
      season.pastCompetitions = [...(season.pastCompetitions ?? []), idea.title];
      append(log, {
        roomId: 'mollys-mind',
        kind: 'plan',
        actorName: 'Molly',
        phaseId: phase.id,
        time: phase.time,
        text: `${idea.title} — ${idea.plan}`,
        detail: {
          hint: idea.hint,
          equipment: idea.equipment.map((entry) => `${entry.name} (${entry.kind})`),
          hidingTheShield: idea.hideShield,
        },
      });
      yield* drainEntries();
    }

    // Molly judges the competition before she walks back out to announce it
    // (2.31). Nothing in the code decides who won, so the result is read off
    // the field's own log — and written where no player can see it, exactly
    // like the morning's plan, so her announcement is a decision she already
    // made rather than something invented while she is talking.
    if (!resumingMidPhase && phase.id === RESULT_PHASE) {
      abortIfNeeded();
      const result = await agents.competitionResult({
        phase,
        plan: day.competition ?? null,
        fieldLog: witnessedByMolly(log, ITEM_PHASE),
        candidates: alive,
      });
      day.competitionResult = result;
      append(log, {
        roomId: 'mollys-mind',
        kind: 'plan',
        actorName: 'Molly',
        phaseId: phase.id,
        time: phase.time,
        text: `${result.headline || 'The result'} — ${describeOutcome(result)}.`,
        detail: {
          succeeded: result.succeeded,
          prize: result.prize,
          gold: result.gold,
          reason: result.reason,
          standouts: result.standouts.map((id) => agents.names[id]),
        },
      });
      yield* drainEntries();
    }

    // The equipment goes out on the field, and the Shield goes into one of it.
    if (!resumingMidPhase && phase.id === ITEM_PHASE) {
      yield* layOutEquipment({ season, day, log, agents, phase, room: rooms[0], drainEntries });
    }

    // The Toads come in hooded, and — on the first night — say what they make
    // of being Toads (2.37, 2.38). An **opening**, not a ceremony: point 37
    // says "before the Toads Meeting begins", and the ceremonies run after the
    // floor loop, which would have them file in after an evening of talking.
    if (!resumingMidPhase && phase.id === 'toads-meeting') {
      yield* runToadsArrival({
        season, day, log, agents, phase, room: rooms[0], abortIfNeeded, drainEntries,
      });
    }

    // Molly hosts the phases she attends.
    if (!resumingMidPhase && phase.host !== false && HOST_TASKS[phase.id]) {
      abortIfNeeded();
      const said = await agents.mollyTurn({
        roomId: rooms[0].id,
        roomName: rooms[0].name,
        phase,
        // The run's own budget goes with it, so she can tell the field how long
        // it has (section 13 point 3). `hostTaskFor` scales it through
        // `phaseActions`, which is the one place any scaling happens.
        task: hostTaskFor(phase, day, agents.names, overnight, actionsPerPhase),
      });
      append(log, {
        roomId: rooms[0].id,
        kind: 'host',
        actorId: 'molly',
        actorName: 'Molly',
        phaseId: phase.id,
        time: phase.time,
        emotion: normalizeEmotion(said.emotion),
        text: said.speech,
      });
      yield* drainEntries();
    }

    // …and then, on day 1 only, she states the rules (section 8 point 3).
    //
    // **After her welcome rather than before it.** She has just said hello to a
    // room that walked in off a river, and a host who recites the rulebook
    // before greeting anybody is not a host. Her own task sends her into the
    // season — what is at stake, why they should want to play — and ends on the
    // competition tease (2.24, 5.6); this is the briefing that follows it, in
    // words that are the same every season.
    //
    // **No `day.number` test, because the phase id is one.** `molly-
    // introduction` is in `FIRST_DAY_PHASES` and nowhere else, so "day 1 only"
    // is already what this says. A second condition meaning the same thing is a
    // second place to be wrong when the schedule moves.
    //
    // Appended, not generated: see `WELCOME_RULES`. The lines land in
    // `rooms[0]` with the whole cast in it, so `append` captures the room as
    // their audience and `formatForPrompt` carries them into every prompt built
    // from nine o'clock onwards — which is the whole of the point, and needs no
    // `roleBrief` change, no placeholder and no prompt file.
    if (!resumingMidPhase && phase.id === 'molly-introduction') {
      for (const line of WELCOME_RULES) {
        append(log, {
          roomId: rooms[0].id,
          kind: 'host',
          actorId: 'molly',
          actorName: 'Molly',
          phaseId: phase.id,
          time: phase.time,
          text: line,
          detail: { rules: 'welcome' },
        });
      }
      yield* drainEntries();
    }

    // The phase, one leg at a time (5.9). Every phase but the arrival is a
    // single leg holding all of its rooms, so everything below reads exactly as
    // it always did; the boats are five legs of one room each, played through
    // in order — introductions, then the small talk, then on to the next boat.
    //
    // **A phase with `floor: false` has no legs at all** (section 7 point 1).
    // The Interviews are a scripted conversation repeated down the cast, not a
    // room where anyone might speak, and the point says in so many words that
    // the phase "is not limited in beats" — so `actionsPerPhase` buys nothing
    // here and there is nothing for it to buy. No legs means no rounds, no
    // metaprompts, no closing line and no reflections; the whole of the phase
    // is its host turn and the ceremony in the epilogue below.
    //
    // **Nor does the finale** (section 21). The ending costs nothing on every
    // other night because the stair seats nobody and the loop finds an empty
    // room; the finale's room holds the whole cast, so the same loop would ask
    // every one of them whether they wanted the floor — and, on its first run,
    // that is exactly what it did: two metaprompts after "The end." The finale
    // is four authored lines and nothing else, and saying so here rather than
    // relying on an empty room is what keeps it free.
    const legs = phase.floor === false || finale ? [] : legsOf(phase, rooms);
    // Each leg's share of the phase's actions, by how many people are in it.
    //
    // `phaseActions` rather than `actionsPerPhase` since section 8 point 1: the
    // competition is worth three of anybody else's budget, and the scale is on
    // the phase so `estimateCalls` reads the same number off the same field.
    const budgets = legBudgets(
      phaseActions(phase, actionsPerPhase),
      legs.map((leg) => leg.reduce((sum, one) => sum + one.players.length, 0)),
    );
    for (const [legIndex, legRooms] of legs.entries()) {
      // Resuming into the middle of the phase lands in one particular leg; the
      // legs before it are already on the record, whole.
      if (index === startPhase && legIndex < startLeg) continue;
      const resumingMidLeg = index === startPhase && legIndex === startLeg && startAction > 0;

      // Day 1 in the boats: everyone chooses a name and a profession (1.13).
      // Inside the leg loop since 5.9, so a boat introduces itself and then
      // talks, rather than every boat introducing itself before anybody says a
      // second word.
      //
      // **Guarded on the log, not on the resume flag.** A player who has already
      // said their name in this phase is not asked again, which is what makes a
      // mid-leg resume — or a rewind that lands in the middle of a boat — replay
      // the loop without a second round of introductions. `player.name` would be
      // the obvious test and is the wrong one: regenerating a day from scratch
      // leaves last time's names on the cast, and every frog would then skip.
      if (phase.rooms === 'boats') {
        // An introduction is not a round of the floor, so it gets a step of its
        // own — the same rule, and the same reason, as the ceremonies below.
        // It used to be true by accident, because every introduction in the day
        // happened before the first round was ever asked; playing the boats one
        // at a time puts boat two's introductions *after* boat one's last round,
        // and without this they would share its step and read as five frogs
        // talking over each other in one round.
        log.step += 1;
        const alreadySaid = new Set(log.entries
          .filter((entry) => entry.phaseId === phase.id && entry.actorId && entry.detail?.profession)
          .map((entry) => entry.actorId));
        for (const room of legRooms) {
          for (const player of room.players) {
            if (alreadySaid.has(player.id)) continue;
            abortIfNeeded();
            const taken = season.players.filter((p) => p.name).map((p) => p.name);
            const intro = await agents.introduce({ player, roomId: room.id, phase, takenNames: taken });
            player.name = intro.name;
            player.profession = intro.profession;
            agents.refreshNames();
            append(log, {
              roomId: room.id,
              kind: 'say',
              actorId: player.id,
              actorName: intro.name,
              phaseId: phase.id,
              time: phase.time,
              text: intro.speech,
              detail: { profession: intro.profession },
            });
            yield* drainEntries();
          }
        }
      }

      // The floor loop (2.5). Every round, everyone present is asked whether they
      // want to act and how badly; `chooseFloor` decides who actually does. The
      // leg runs until its share of the budget is spent, or until a round comes
      // back with nobody wanting anything — silence ends it, it does not get
      // padded out with filler. Since section 9 the *first* silence buys one
      // more round rather than ending the leg on the spot; the second one ends
      // it, so the anti-babbling rule is delayed by exactly one round and never
      // removed.
      const budget = budgets[legIndex];
      let actions = resumingMidLeg ? startAction : 0;
      // Whether this leg has already had its one extra round, **read back off
      // the log** rather than started at false — the same rule `urgencyTotals`
      // keeps, and here it is what makes a mid-leg resume remember. The
      // announcement is written into this leg's own rooms, and no room belongs
      // to two legs (the boats are one room each, every other phase is one
      // leg), so its presence there is an exact test.
      const legRoomIds = new Set(legRooms.map((room) => room.id));
      let askedAgain = log.entries.some((entry) => entry.phaseId === phase.id
        && entry.detail?.silence && legRoomIds.has(entry.roomId));
      // …and whether Molly has already asked the room herself (section 12
      // point 4), read back off the log for exactly the same reason and by
      // exactly the same test. This is the bound: it is the only thing that
      // makes her plea fire once rather than on every silence after the first.
      let pleaded = log.entries.some((entry) => entry.phaseId === phase.id
        && entry.detail?.plea && legRoomIds.has(entry.roomId));
      // How many actions were on the record the last time Molly was asked
      // whether the task is finished (section 13 point 2). **Not read back off
      // the log**, unlike the two above, and that is a decision rather than an
      // oversight: those two gate a once-ever *visible* event, where being
      // wrong says the same line to the room twice, so they have to survive a
      // mid-leg resume. This gates a private call that is *meant* to fire every
      // round, and being wrong costs one extra call and one duplicate line in
      // a room no player can read. A field on the log to carry it would be
      // machinery bought for that.
      let judgedAt = -1;
      // …and whether she has already called the halfway mark (section 18 point
      // 2). Read back off the log, like `askedAgain` and `pleaded` and unlike
      // `judgedAt`, and the division is the same one: this is a once-ever
      // **visible** line, so being wrong about it says the same thing to the
      // room twice. The competition is one leg, so its own rooms are an exact
      // test.
      let halfwaySaid = log.entries.some((entry) => entry.phaseId === phase.id
        && entry.detail?.halfway && legRoomIds.has(entry.roomId));
      while (actions < budget) {
        abortIfNeeded();
        log.step += 1;

        const present = legRooms.flatMap((room) => occupantsOf(log, room.id)
          .map((id) => ({ room, player: alive.find((player) => player.id === id) }))
          .filter((seat) => seat.player));
        if (!present.length) break;

        // Has the task been finished? (`PROJECT.md` section 13 point 2)
        //
        // Point 1 takes the competition to five times anybody else's budget,
        // and this is what makes that affordable: a field that is done stops
        // being a field. **There are no victory conditions to test** — nothing
        // in this codebase knows whether the rope went round the post — so the
        // phase ends on a *judgement*, made by the one person entitled to make
        // it, which is 2.31 asked earlier and more often. `mayJudgeTask` is the
        // rule; see it for why each of its three clauses is there.
        //
        // **At the top of the round, before the metaprompts.** The log she is
        // shown holds every action of every round before this one, which is
        // complete, and a `finished` answer then saves the whole round rather
        // than coming one round too late. It is also what keeps her out of the
        // way of the loop: she is asked about the field, never about the
        // conversation she is standing in.
        //
        // **Shown `witnessedByMolly`, never `log.entries`.** That is the entire
        // Pond Shield defence and it needs no list of secrets: the invisible
        // rooms have no audience, and a frog finding the Shield was appended
        // with an audience of one. She cannot stop the phase over something she
        // was never shown.
        if (mayJudgeTask({
          judgePhase: mayJudgeIn(phase), actionsDone: actions, askedAt: judgedAt,
        })) {
          // Marked asked *before* the call, so a failure is not retried against
          // the identical field on the next round — it would fail again for the
          // same reason, once per round, for the rest of the phase.
          judgedAt = actions;
          abortIfNeeded();
          let verdict = null;
          try {
            verdict = await agents.competitionCheck({
              phase,
              plan: day.competition ?? null,
              fieldLog: witnessedByMolly(log, phase.id),
            });
          } catch (err) {
            // A failed judgement is skipped, not fatal — the same rule as a
            // failed reflection or a failed title line. The day has never
            // stopped for something that decorates it, and a phase that cannot
            // be judged simply runs to its budget, which is what it did before
            // this point existed. An `AbortError` is the user pressing Stop.
            if (err?.name === 'AbortError') throw err;
            verdict = null;
          }
          if (verdict) {
            append(log, {
              roomId: 'mollys-mind',
              kind: 'plan',
              actorName: 'Molly',
              phaseId: phase.id,
              time: phase.time,
              text: verdict.finished
                ? `They have done it. ${verdict.because}`
                : `Not yet. ${verdict.because}`,
              detail: { taskDone: verdict.finished, because: verdict.because },
            });
            yield* drainEntries();
            // And out through the same door a spent budget leaves by: the
            // leg's own `closeFloor` below, and then the phase's epilogue,
            // where `returnEquipment` takes the props out of everybody's hands
            // (2.30). Leaving the phase any other way would put a rope back in
            // the afternoon.
            if (verdict.finished) break;
          }
        }

        // Half the field's time has gone, and she says so (section 18 point 2).
        //
        // **After the judgement and before the metaprompts**, which is the one
        // ordering that makes the two independent in the right direction: a
        // field she has just declared finished has already left the loop, so it
        // never hears that half its time is gone — correct, and it means a
        // competition that ends early may never reach this line at all. And
        // being before the round is what gives the line its point: it is in
        // everybody's personal log by the time they are asked whether they want
        // to act, which is the whole of "this should prompt the players to work
        // better than up to now".
        //
        // One visible line into the leg's own room, the same shape and the same
        // price as `SILENCE_NOTE` and `SILENCE_PLEA`: it enters every player's
        // log and therefore every later prompt of the day.
        if (mayCallHalfway({
          halfwayPhase: mayHalfwayIn(phase), actionsDone: actions, budget, said: halfwaySaid,
        })) {
          halfwaySaid = true;
          append(log, {
            roomId: legRooms[0].id,
            kind: 'host',
            actorId: 'molly',
            actorName: 'Molly',
            phaseId: phase.id,
            time: phase.time,
            text: halfwayNote(actions, budget),
            detail: { halfway: true },
          });
          yield* drainEntries();
        }

        // Nobody hears an intent, so the whole round is asked at once — which is
        // where the wall-clock cost of metaprompting everybody goes.
        const intents = await Promise.all(present.map(async ({ room, player }) => ({
          playerId: player.id,
          roomId: room.id,
          ...(await agents.playerIntent({
            player,
            roomId: room.id,
            roomName: room.name,
            locationName: room.locationName,
            phase,
            role: roleOf(player),
            fellowToads: roleOf(player) === TOAD
              ? livingToads(season).filter((other) => other.id !== player.id)
              : [],
            ...itemContext({ log, phase, roomId: room.id, playerId: player.id }),
          })),
        })));

        const floor = chooseFloor(intents, { seed: log.step * 7919, limit: budget - actions });

        // What this round leaves the leg to do (section 9). Decided *before*
        // the round is written down, because the round itself carries the
        // answer: the chart's label hangs on `detail.askAgain`, and a marker
        // added to the entry afterwards would be a second place the two could
        // disagree.
        //
        // Since section 12 point 4 there is one more rung: at the Round Table,
        // a leg that has been silent from its very first round gets Molly
        // herself before it ends. "Starts with a silence" is read off the log
        // rather than counted — **every round of this leg so far came back
        // empty** — because a round that gave the floor to somebody who then
        // walked out of the room takes no action but is not a silence, and the
        // rounds on the record say which.
        const outcome = roundOutcome({
          took: floor.length,
          askedAgain,
          mayPlead: mollyMayBreakSilence({
            pleaPhase: mayPleadIn(phase),
            silentThroughout: floorRounds(log, phase.id, legRoomIds)
              .every((round) => !round.detail.floor.some((row) => row.won)),
            pleaded,
          }),
        });

        // The round on the record, where no player can read it (2.5).
        append(log, {
          roomId: 'the-floor',
          kind: 'plan',
          actorName: 'The floor',
          phaseId: phase.id,
          time: phase.time,
          text: floor.length
            ? `Round ${log.step}: ${floor.map((slot) => `${agents.names[slot.playerId]} `
              + `${slot.urgency}${slot.canTalk ? ' (speaks)' : ''}${slot.interjecting ? ', interrupting' : ''}`).join(', ')}`
            : `Round ${log.step}: nobody wants the floor.`,
          detail: {
            asked: intents.map((one) => `${agents.names[one.playerId]} ${one.urgency} ${one.intent}`
              + (one.because ? ` — ${one.because}` : '')),
            acting: floor.map((slot) => agents.names[slot.playerId]),
            // The same round as numbers, beside the same round as sentences
            // (2.33). The text is what the log panel prints; a chart cannot be
            // drawn from a formatted string, and re-parsing one would be a lie
            // waiting to happen. It stays in `the-floor`, so it inherits that
            // room's empty audience and can never reach a player.
            floor: intents.map((one) => {
              const slot = floor.find((won) => won.playerId === one.playerId) ?? null;
              return {
                playerId: one.playerId,
                roomId: one.roomId,
                urgency: one.urgency,
                intent: one.intent,
                act: one.act,
                because: one.because,
                won: Boolean(slot),
                canTalk: Boolean(slot?.canTalk),
                interjecting: Boolean(slot?.interjecting),
              };
            }),
            // Only on the round that is answered by asking once more (section
            // 9), so the label the chart draws over it — "nobody wanted the
            // floor, and they are being asked again" — is true of exactly the
            // round it is drawn over. The second empty round carries nothing,
            // because after it nobody is asked anything.
            ...(outcome === ROUND_ASK_AGAIN ? { askAgain: true } : {}),
          },
        });
        yield* drainEntries();

        // A second round nobody wanted ends the leg. The line that says so is
        // written by `closeFloor` below rather than here, because the
        // reflections of 2.49 have to be on the record *before* it: that line
        // is the beat the cards hang on, and a card may only ever look
        // backwards.
        if (outcome === ROUND_OVER) break;

        // The first one does not (section 9). The room is told that it went
        // quiet and the loop goes round again — one more round of intents, at
        // the next `log.step`, with the silence now in everybody's log to answer
        // to. It costs nothing from the budget, because no action was taken.
        //
        // **One line per room of the leg that still has somebody in it**, not
        // one line into `rooms[0]` the way `closeFloor` writes its closing line.
        // The two lines have different jobs: that one is a beat for the cards to
        // hang on, this one is the material the second answer can differ about,
        // and a frog who wandered off to the quiet corner and was never told
        // would be asked exactly the same question twice. Outside the arrival a
        // leg has at most two rooms and the second one is usually empty, so this
        // is one line in almost every case.
        if (outcome === ROUND_ASK_AGAIN) {
          askedAgain = true;
          const told = new Set(present.map((seat) => seat.room.id));
          for (const room of legRooms) {
            if (!told.has(room.id)) continue;
            append(log, {
              roomId: room.id,
              kind: 'system',
              phaseId: phase.id,
              time: phase.time,
              text: SILENCE_NOTE,
              detail: { silence: true },
            });
          }
          yield* drainEntries();
          continue;
        }

        // And the rung below that (section 12 point 4): a Round Table that has
        // said nothing at all since it opened gets **Molly**, once, before it
        // ends. She asks whether they are sure and tells them it is their one
        // chance, and then the room is polled one final time.
        //
        // Into `legRooms[0]`, which is the room the engine placed her in and
        // the one `closeFloor` writes its own line into — a host can only say
        // something in one room, which is the difference from `SILENCE_NOTE`
        // above.
        //
        // `pleaded` is set here and read back off the log at the top of the leg,
        // so this is the one and only place it can ever be turned on, and a leg
        // resumed from a checkpoint remembers that she has already asked.
        if (outcome === ROUND_PLEAD) {
          pleaded = true;
          append(log, {
            roomId: legRooms[0].id,
            kind: 'host',
            actorId: 'molly',
            actorName: 'Molly',
            phaseId: phase.id,
            time: phase.time,
            text: SILENCE_PLEA,
            detail: { plea: true },
          });
          yield* drainEntries();
          continue;
        }

        // Highest urgency first, one at a time, so each player hears the one
        // before — and so the episode gets each line the moment it exists (2.3).
        for (const slot of floor) {
          abortIfNeeded();
          const player = alive.find((one) => one.id === slot.playerId);
          const room = rooms.find((one) => one.id === log.occupancy[slot.playerId]);
          // They were given the floor and then walked out of the room on it.
          if (!player || !room) continue;

          const reachable = room.sealed
            ? []
            : rooms.filter((other) => other.id !== room.id).map((other) => ({ id: other.id, name: other.name }));
          const items = itemContext({ log, phase, roomId: room.id, playerId: player.id });

          const action = await agents.playerTurn({
            player,
            roomId: room.id,
            roomName: room.name,
            locationName: room.locationName,
            phase,
            reachableRooms: reachable,
            role: roleOf(player),
            fellowToads: roleOf(player) === TOAD
              ? livingToads(season).filter((other) => other.id !== player.id)
              : [],
            fixtures: room.objects,
            canTalk: slot.canTalk,
            interjecting: slot.interjecting,
            ...items,
          });

          applyAction({
            log, phase, room, rooms, player, action, names: agents.names,
            season, allowItems: items.canUseItems, canTalk: slot.canTalk,
          });
          actions += 1;
          yield* drainEntries();

          // One action, complete and on the record: the finest grain a run can be
          // restarted from (2.2). Marked `action` so "generate one phase" and the
          // view's save-on-checkpoint both keep working off phase boundaries —
          // saving the whole day log after every line would be unusable.
          yield {
            type: 'checkpoint',
            scope: 'action',
            phase,
            checkpoint: snapshotDay({
              season, day, log, phaseIndex: index, phaseId: phase.id, sceneCount,
              // Actions of **this leg** since 5.9, with the leg beside it. For
              // every phase but the arrival there is one leg, so this is the
              // number it has always been and a day on disk resumes unchanged.
              actionsDone: actions, legIndex,
            }),
          };
        }
      }

      // The leg is over, however it ended: the two reflections (2.49) and the one
      // line that says the talk here is finished. Part of the loop rather than of
      // the epilogue below, so the line lands before the ceremonies and the cards
      // it carries play at the end of the *conversation* rather than after a vote.
      // It runs on a mid-phase resume too — the loop it closes has only just
      // finished, whichever run finished it.
      //
      // **Per leg since 5.9**, and that is the fix as much as the loop is: the
      // closing line is written into `rooms[0]`, so one line per *phase* would
      // have ended the arrival by cutting back to boat one after boat two had
      // finished talking — the very jump the point is about. It also makes 2.49's
      // loudest and quietest the loudest and quietest **of that boat**, which is
      // the standing limitation that block was written with.
      yield* closeFloor({ day, log, agents, phase, rooms: legRooms, alive, abortIfNeeded, drainEntries });
    }

    // --- the moments that change who is still in the game ---

    // A ceremony is not a round of the floor: everybody speaks, in a fixed
    // order, because Molly said so. Giving it its own step keeps the log honest
    // about which lines the floor loop is answerable for.
    log.step += 1;

    // The competition is over, so the props come out of everybody's hands and
    // go back down on the field (2.30). Part of the phase's epilogue rather
    // than of the next phase's opening, so the line is drained and cut into
    // this phase's shots like any other.
    if (phase.id === ITEM_PHASE) {
      yield* returnEquipment({ log, phase, room: rooms[0], names: agents.names, drainEntries });
    }

    if (phase.id === INTERVIEW_PHASE) {
      yield* runInterviews({ season, log, agents, phase, rooms, abortIfNeeded, drainEntries });
    } else if (phase.id === 'toad-selection') {
      yield* runToadSelection({
        season, log, agents, phase, room: rooms[0], abortIfNeeded, drainEntries,
        // What she heard in her chamber this afternoon (section 7 point 1):
        // "Molly may use the results of these discussions as a base of her
        // selection later that night at the Round Table."
        //
        // `witnessedByMolly` is the whole of it, and it is the same mechanism
        // the competition result rests on (2.31): entries of that phase whose
        // audience includes her. She was in the chamber for every line of every
        // interview, so all of them are here; she was not in the hall for the
        // ones the waiting players heard, so those are not. No list of secrets
        // to keep in step with anything.
        //
        // It has to be passed rather than read off `hostLog(log)`, which is
        // what her prompts are otherwise given: that is her own planning plus
        // everything **she** said, so it carries her questions and her comments
        // and not one word of what anybody answered.
        interviews: witnessedByMolly(log, INTERVIEW_PHASE),
      });
    } else if (phase.id === VOTE_PHASE) {
      yield* runRoundTable({ season, day, log, agents, phase, rooms, abortIfNeeded, drainEntries });
    } else if (phase.id === 'toads-meeting') {
      yield* runToadsMeeting({ season, day, log, agents, phase, room: rooms[0], abortIfNeeded, drainEntries });
    }

    // Hand the phase to the editor and let the player start showing it (1.7).
    if (editor && pending.length) {
      abortIfNeeded();
      const batch = pending;
      pending = [];
      const decisions = await agents.cut({ batch, phase });
      const scenes = toScenes({
        cut: decisions, batch, phase, knownPlayerIds: new Set(season.players.map((p) => p.id)),
      });
      for (const scene of scenes) {
        append(log, {
          roomId: 'editing-room',
          kind: 'edit',
          actorName: 'Video Editor',
          phaseId: phase.id,
          time: phase.time,
          text: `Kept ${scene.logIds.length} beat(s) as ${scene.camera}: ${scene.caption}`,
          detail: scene,
        });
      }
      yield* drainEntries();
      sceneCount += scenes.length;
      yield { type: 'scenes', scenes, phase };
    } else if (!cutting && cut.shots.length) {
      // Nothing to hand over — the shots went out as they were written. All
      // that is left is to say so on the record, where the editor's decisions
      // would otherwise be.
      append(log, {
        roomId: 'editing-room',
        kind: 'edit',
        actorName: editor ? 'Video Editor' : 'No editor',
        phaseId: phase.id,
        time: phase.time,
        text: editor
          // The finale with an editor on (section 21): kept whole, not cut.
          ? `Kept whole: the season's ending is authored, so all ${cut.beatCount} beat(s) go on `
            + `camera uncut, in ${cut.shots.length} shot(s).`
          : `Uncut: all ${cut.beatCount} beat(s) kept across ${cut.shots.length} shot(s), `
            + 'each one playable as soon as it was written.',
      });
      yield* drainEntries();
    }

    // The phase is complete and everything it decided is on the record: this is
    // the point a stopped run comes back to (1.10). Yielded even for a phase
    // that produced no scenes, so "generate one phase" always lands on one.
    yield {
      type: 'checkpoint',
      scope: 'phase',
      phase,
      // Named by the phase it *resumes at*, which is the next one — or nothing
      // at all when this was the last, where the index points past the end.
      checkpoint: snapshotDay({
        season, day, log, phaseIndex: index + 1, phaseId: phases[index + 1]?.id ?? null, sceneCount,
      }),
    };
  }

  yield { type: 'done', winner: winner(season) };
}

/**
 * Puts the day's equipment on the field, and hides The Pond Shield in one of it
 * if Molly decided to (PROJECT.md "Optional prizes", milestone 1.17).
 *
 * Which prop hides it is decided here rather than by the model: Molly says
 * *whether*, the field says *where*, and the choice has to be reproducible for
 * a re-run of the same day to come out the same.
 */
function* layOutEquipment({ season, day, log, agents, phase, room, drainEntries }) {
  const plan = day.competition;
  const items = equipmentFor({
    plan: plan?.equipment ?? [],
    location: getLocation(room.locationId),
    roomId: room.id,
  });
  if (!items.length) return;

  if (plan?.hideShield && !shieldHolder(season)) {
    const hiding = items[day.number % items.length];
    hiding.conceals = 'pond-shield';
    append(log, {
      roomId: 'mollys-mind', kind: 'plan', actorName: 'Molly', phaseId: phase.id, time: phase.time,
      text: `The Pond Shield is inside ${hiding.name}. Whoever picks it up keeps the secret if they want to.`,
      objectIds: [hiding.id],
      detail: { shieldHiddenIn: hiding.id },
    });
  }

  seedItems(log, items);
  append(log, {
    roomId: room.id, kind: 'system', phaseId: phase.id, time: phase.time,
    text: `Waiting on the field: ${items.map((item) => item.name).join(', ')}.`,
    objectIds: items.map((item) => item.id),
    detail: {
      equipment: items.map((item) => `${item.name} (${item.kind})`),
      // The full records, so the player can put the field back on the stage
      // when replaying a day it did not generate. What hides the Shield is not
      // written here — the log is something the user reads.
      placed: items.map(({ conceals, ...item }) => item),
    },
  });
  yield* drainEntries();
}

/**
 * Everything still in somebody's hands when the competition ends, put back on
 * the field (2.30).
 *
 * Without this a rope picked up at ten o'clock stayed picked up: `itemsIn`
 * resolves a held item through its holder's current room, so the equipment
 * followed whoever was carrying it into the afternoon, the Round Table and the
 * Toads Meeting — into every one of their prompts, and onto the stage in every
 * later scene, because the player keeps any item with a `holderId`.
 *
 * Three things this is careful about:
 *
 * - **One entry, not one per prop.** The returns ride together in
 *   `detail.itemMoves`, which the player's `itemsUpTo` replays exactly like the
 *   singular `detail.itemMove` a single handling beat writes.
 * - **Returned, not deleted.** They lie on the grounds while Molly announces
 *   the result (2.31), and fall out of later scenes on their own because their
 *   `roomId` no longer matches the room being staged.
 * - **The Pond Shield is not part of this and is never named.** It is not an
 *   item on the field at all — it is `conceals` on a prop, already converted
 *   into hidden season state by `revealShield` the moment the prop was picked
 *   up. Handing that prop back reveals nothing and says nothing.
 *
 * Idempotent: with nothing held it writes no entry at all, so a phase replayed
 * from a mid-phase checkpoint does not gather the field up twice.
 */
function* returnEquipment({ log, phase, room, names, drainEntries }) {
  const held = Object.values(log.items ?? {}).filter((item) => item.holderId);
  if (!held.length) return;

  const returned = held.map((item) => {
    const carrier = names[item.holderId] ?? null;
    dropItem(log, item.id, room.id);
    return { item, carrier };
  });

  append(log, {
    roomId: room.id,
    kind: 'system',
    phaseId: phase.id,
    time: phase.time,
    // The names go after a colon, not first and not inside dashes. An item is
    // named "the long rope", so a sentence opening with one reads as a typo —
    // and a system line containing " — " is indistinguishable from a phase
    // header to anything reading the log back.
    text: 'The competition is over. The equipment is gathered up and left on the field: '
      + `${listOf(returned.map(({ item }) => item.name))}.`,
    objectIds: returned.map(({ item }) => item.id),
    detail: {
      // The same shape one handling beat writes, so replay needs no new rule
      // beyond reading a list where it read a single move.
      itemMoves: returned.map(({ item }) => ({ id: item.id, holderId: null, roomId: room.id })),
      returned: returned.map(({ item, carrier }) => (carrier ? `${item.name} (from ${carrier})` : item.name)),
    },
  });
  yield* drainEntries();
}

// --- the end of a floor loop (2.41, 2.49) ------------------------------------

/** Every round of one phase, as recorded in `the-floor` (2.5, 2.33). */
export function floorRounds(log, phaseId, roomIds = null) {
  return log.entries.filter((entry) => entry.roomId === 'the-floor'
    && entry.phaseId === phaseId
    && Array.isArray(entry.detail?.floor) && entry.detail.floor.length
    // A round belongs to the leg its rows were asked in (5.9). Omit `roomIds`
    // and every round of the phase counts, which is what every caller but
    // `closeFloor` wants.
    && (!roomIds || entry.detail.floor.some((row) => roomIds.has(row.roomId))));
}

/**
 * How much each player wanted the floor across a whole phase (2.49).
 *
 * Read back off the rounds rather than accumulated in a variable, so a phase
 * picked up from a mid-phase checkpoint totals everything it already asked
 * instead of only the rounds this run happened to make.
 */
export function urgencyTotals(rounds, roomIds = null) {
  const totals = new Map();
  for (const round of rounds) {
    for (const row of round.detail.floor) {
      // Rows, not rounds: a round of the arrival before 5.9 holds every boat's
      // passengers, so narrowing has to happen here as well or a replayed old
      // day would total a whole river into one boat's reflection.
      if (roomIds && !roomIds.has(row.roomId)) continue;
      totals.set(row.playerId, (totals.get(row.playerId) ?? 0) + (Number(row.urgency) || 0));
    }
  }
  return totals;
}

/**
 * Who gets asked how they feel: the loudest and the quietest of the phase
 * (2.49).
 *
 * Pure, and exported so the tie-break is checked as arithmetic. "Take one player
 * at pseudorandom if there are ex aequo" — the same `seededShuffle`/`hashSeed`
 * the floor's own ties already use, seeded from the phase and the day so a
 * replay asks the same two players.
 *
 * One player with the floor to themselves is both ends of the same distribution,
 * so they are asked once and the band that survives is `highest` — being asked
 * because you talked the most reads better than being asked because you talked
 * the least, when they are the same fact.
 */
export function reflectionBands(totals, seedText) {
  const rows = [...totals.entries()].map(([playerId, total]) => ({ playerId, total }));
  if (!rows.length) return [];

  const pick = (want, suffix) => {
    const tied = rows.filter((row) => row.total === want);
    return tied.length === 1
      ? tied[0]
      : seededShuffle(tied, hashSeed(`${seedText}:${suffix}`))[0];
  };

  const highest = pick(Math.max(...rows.map((row) => row.total)), 'highest');
  const lowest = pick(Math.min(...rows.map((row) => row.total)), 'lowest');
  const bands = [{ band: 'highest', ...highest }];
  if (lowest.playerId !== highest.playerId) bands.push({ band: 'lowest', ...lowest });
  return bands;
}

/**
 * Closes a phase's floor loop: two reflections, and the line that says the talk
 * is over (2.41, 2.49).
 *
 * The **order is load-bearing**. Both reflections are written into
 * `the-thoughts` first, and the visible line last, because that line is the beat
 * the cards hang on and `thoughts.js` may only ever look backwards: while a day
 * is being generated the player is handed each line as it arrives, so a card
 * that needed to look ahead would sometimes simply not appear.
 *
 * The visible line is the price of that rule, and it is worth stating plainly:
 * **one short, nameless line per phase now enters every player's log** and
 * therefore every later prompt. The quiet variant is the sentence this loop has
 * always written; the other variant is new. Both are true — the room did stop
 * talking — and neither names anybody or says anything the room does not
 * already know.
 *
 * A reflection that fails is skipped, not fatal. The day has never stopped for a
 * decoration and must not start now; an abort is a different thing and is
 * rethrown.
 */
/**
 * Molly's one line over the phase's title card (5.1), or null.
 *
 * Not a generator and nothing is appended here: the answer is handed back so the
 * **header** can carry it in `detail.title`. Making the call first and writing
 * the answer onto the header is what keeps the card a backwards-looking lookup,
 * the rule every derived overlay in this codebase keeps.
 *
 * A failed line is skipped, not fatal — exactly as a failed reflection is. The
 * card is a decoration and the day has never stopped for one; without a line it
 * draws the hour, the phase and the room, which is also what every day generated
 * before this iteration draws. An abort is a different thing and is rethrown.
 */
async function mollyTitleLine({ agents, phase, day, room, abortIfNeeded }) {
  abortIfNeeded();
  try {
    return (await agents.phaseTitle({
      phase, dayNumber: day.number, locationName: room.locationName,
    })) || null;
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    return null;
  }
}

async function* closeFloor({ day, log, agents, phase, rooms, alive, abortIfNeeded, drainEntries }) {
  // Only this leg's rooms (5.9). On the arrival, boat one's rounds are already
  // in the log when boat two closes, and totalling them together would ask a
  // passenger of boat one how they feel about a conversation they never heard.
  // For every other phase `rooms` is the whole phase and this narrows nothing.
  const here = new Set(rooms.map((room) => room.id));
  const rounds = floorRounds(log, phase.id, here);
  // A leg whose loop never ran a round — nobody present at all — has nothing
  // to close and gets no line.
  if (!rounds.length) return;

  const seed = `${phase.id}:${day.number}:${rooms[0]?.id ?? ''}`;
  for (const band of reflectionBands(urgencyTotals(rounds, here), seed)) {
    const player = alive.find((one) => one.id === band.playerId);
    if (!player) continue;
    const where = rooms.find((one) => one.id === log.occupancy[player.id]) ?? rooms[0];
    abortIfNeeded();
    let answer = null;
    try {
      answer = await agents.reflection({
        player, phase, band: band.band, role: player.role === TOAD ? TOAD : 'Frog',
        roomName: where.name, locationName: where.locationName,
      });
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      continue;
    }
    append(log, {
      roomId: THOUGHTS_ROOM,
      kind: 'plan',
      actorId: player.id,
      actorName: agents.names[player.id],
      phaseId: phase.id,
      time: phase.time,
      emotion: normalizeEmotion(answer.emotion),
      text: answer.thoughts,
      // `kind` names which sort of private thought this is (2.50). It is not
      // the room that decides whether something becomes a card — the room says
      // only that no player may read it — so the marker says so instead, and
      // `thoughts.js` makes cards from the kinds it knows.
      detail: {
        thought: { playerId: player.id, kind: 'reflection', band: band.band, total: band.total },
      },
    });
    yield* drainEntries();
  }

  const quiet = rounds.at(-1).detail.floor.every((row) => !row.won);
  append(log, {
    roomId: rooms[0].id,
    kind: 'system',
    phaseId: phase.id,
    time: phase.time,
    text: quiet
      ? 'Nobody has anything they want to say, and the moment passes.'
      : 'The talk here runs itself out, and the hour moves on.',
    detail: { floorEnd: true, quiet },
  });
  yield* drainEntries();
}

/** "a, b and c" — the equipment read out the way a caption would say it. */
function listOf(names) {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/**
 * What Molly herself saw of a phase (2.31).
 *
 * Audience is the existing mechanism for this and it is exactly right here: the
 * invisible rooms have no audience at all, and the one thing the field kept
 * from her — a frog finding The Pond Shield — was appended with an audience of
 * one. So she is handed the public record and nothing else, with no filter that
 * has to remember what the secrets are.
 */
function witnessedByMolly(log, phaseId) {
  return log.entries.filter((entry) => entry.phaseId === phaseId && entry.audience.includes('molly'));
}

/** The result in one clause, for the line Molly writes in her own notebook. */
function describeOutcome(result) {
  const outcome = { yes: 'they did it', partly: 'they half did it', no: 'they did not do it' }[result.succeeded]
    ?? 'they half did it';
  return `${outcome}, ${result.prize || 'no prize'}`;
}

/**
 * The ending card's words (2.40) — authored here, never generated.
 *
 * The point says "write some nice ending screen text", and that is the reading
 * taken: a template keyed on the day number and on who has won, with no model
 * call at all. The argument for asking Molly is real — she is a configured
 * model, she is the host, and she is the one on the stair — but it loses on one
 * thing that is not about cost: **Molly knows what is in the envelope.** Her
 * prompt would have to be either starved of the day she has just hosted or
 * trusted not to say the name, and a schema description is a request rather
 * than a guarantee. A fixed string cannot leak.
 *
 * So neither variant names a player, a role, a room or a number of anything.
 * The only thing that varies is the day, and whether the season is over.
 *
 * One typographic rule, and it is not taste: **no spaced em dash.** A `system`
 * line containing " — " is indistinguishable from a phase header to anything
 * reading the log back — the same trap `returnEquipment` avoids — and
 * `tests/sim.html` counts headers exactly that way.
 *
 * @param {{number: number}} day
 * @param {?string} winner  from `winner(season)`, or null while it is still on
 * @returns {{title: string, text: string}}
 */
export function endingText({ day, winner: won = null }) {
  if (won === TOAD) {
    return {
      title: 'End of the season',
      text: 'The Toads outlasted the table, and the Pond is theirs. Molly climbs anyway, '
        + 'the way she always does, and somewhere above her another castle is filling up with '
        + 'another cast who think they will be able to tell.',
    };
  }
  if (won) {
    return {
      title: 'End of the season',
      text: 'Every Toad has been found, and the Frogs keep the Pond. Molly climbs anyway, '
        + 'the way she always does, and somewhere above her another castle is filling up with '
        + 'another cast who think they will be able to tell.',
    };
  }
  return {
    title: `End of day ${day.number}`,
    text: 'Molly climbs, and the sealed envelope goes up with her. What is written inside it '
      + 'will be read out at breakfast, and not one minute before. '
      + `Day ${day.number + 1} begins at eight in the morning; be at the table.`,
  };
}

export const HOST_TASKS = {
  'molly-introduction':
    'Welcome everyone to the castle and set the game up. They have just stepped off the boats. '
    + 'This is the opening of the whole season, so send them into it: tell them what is at stake '
    + 'and make them want to play. '
    // Section 8 point 3. The rules are appended straight after this turn, in
    // fixed words (`WELCOME_RULES`), so a welcome that explains them as well
    // says everything twice — and says it in a version nobody wrote down.
    + 'Do not explain how the game works: the rules are stated to the room the moment you '
    + 'stop talking, in words that are already written for you. '
    + 'Then, at the very end, drop today’s competition tease — the '
    + 'teasing words alone, and nothing more about it.',
  // **One morning task, because there is one morning meeting** (3.7). This used
  // to be the second of two: `HOST_TASKS.breakfast` had her say good morning as
  // people came down to eat, and then an hour later this one had her greet the
  // group all over again. The phases are merged, so the tasks are merged — not
  // concatenated. She comes to a table that is already eating.
  //
  // It stays neutral about the night, exactly as breakfast's did. The envelope
  // is opened in this phase now (3.1), but what was in it is folded in by
  // `hostTaskFor` as a fact she has just performed; a standing "open last
  // night's envelope" is a request to *remember*, and a lie on a day that has
  // no envelope to open.
  'molly-greeting':
    'Come to the breakfast table. They are eating, so let them: say good morning, greet the '
    + 'group and ask how they are feeling. This is small talk, not a briefing. End by '
    + 'dropping today’s competition tease — the teasing words alone, and nothing more '
    + 'about it.',
  // Three things, and the last two are section 13. She has always announced the
  // game and explained it; she now also says what will count as finished — the
  // criterion she wrote down this morning, which point 2 judges them against —
  // and how long they have on the field, which is point 3. Both arrive as facts
  // through `hostTaskFor`; neither is anything the model works out for itself.
  competition: 'Announce the competition and explain the rules you planned this morning. '
    + 'Tell them what will count as having finished it, and how long they have out there. '
    + 'Then send them off.',
  'competition-result':
    'The competition is over and they are all still out on the grounds. Walk back onto the '
    + 'field and tell them how it went: whether they did it, what it turned on, and what they '
    + 'have won. Say it to their faces, warmly or bluntly as it deserves, and then let them '
    + 'react — you are not explaining a scoreboard, you are giving them the result.',
  // The invitation (section 7 point 1). It is the *opening* of the Interviews
  // rather than the last beat of the afternoon, because she deliberately does
  // not attend the afternoon — attending it to say one sentence would put her
  // in every afternoon prompt for a whole phase, which is bug 2.28.
  //
  // She says what the point says and then goes: what it is for, that it is one
  // at a time, and that she will be in her chamber. No questions here — those
  // are asked in the chamber, one player at a time, and saying them out loud to
  // the room would let everybody rehearse.
  interview:
    'The afternoon is over. Come over to where they are all sitting and invite them, as a '
    + 'group, to a series of short personal meetings in your own chamber — one at a time, a '
    + 'chance for you to get to know them a little better. Say only that. Do not say what you '
    + 'will ask, do not say what you are looking for, and do not hint that it has anything to '
    + 'do with tonight. Then tell them you will be through in your chamber, and that is your '
    + 'last word here.',
  'round-table':
    'Open the Round Table. Invite them to start naming who they believe is a Toad, and remind them '
    + 'that anyone may stay silent.',
  'toad-selection':
    'Open the Round Table. Tell them that tonight there is no vote — something else happens instead — '
    + 'and let them talk among themselves before you ask for their eyes to close.',
};

/**
 * The host task, with the morning's plan folded in where it matters: Molly
 * teases the competition at the greeting and explains it on the field, and both
 * lines should be about the game she actually invented.
 *
 * The morning is deliberately starved of detail (2.24). Molly used to be handed
 * a hint and would then talk her way around the whole competition before
 * anybody had finished eating; she now gets the teasing words and an explicit
 * instruction that they are the entire subject. What she plans is on the field
 * at eleven, not at breakfast.
 *
 * @param {?object} [overnight]  what `applyToadsChoice` decided this morning,
 *   when this is the phase that opened the envelope; null otherwise.
 * @param {number} [actionsPerPhase]  the run's configured budget, so the
 *   competition's own limit can be stated to the field (section 13 point 3).
 *   Passed as the configured number rather than the scaled one, because
 *   `phaseActions` is the one place the scale is applied and this is one of the
 *   places that must not grow a second copy of it.
 */
function hostTaskFor(phase, day, names = {}, overnight = null, actionsPerPhase = DEFAULT_ACTIONS_PER_PHASE) {
  const task = HOST_TASKS[phase.id];

  // The night, handed to her as a fact she has just performed rather than as a
  // question (3.1). Her task used to read "reveal who was removed last night if
  // anyone was", which asks the *model* to work out whether somebody had died
  // from a log it may or may not have the right line in — and she answered that
  // nobody had, in a room that had just been told otherwise. Same reasoning as
  // the competition result below: the announcement must be the thing the log
  // already says happened, not a second, freshly improvised one.
  if (overnight?.target) {
    const who = names[overnight.target.id] ?? overnight.target.id;
    return `${task}\n\n`
      + (overnight.shielded
        ? `The envelope named ${who} — and ${who} produced The Pond Shield and stays in the `
          + `castle. You have just said so, in front of everyone.`
        // Section 17: the same three facts the log's own line carries, in the
        // same order, so what she says and what the log says cannot disagree
        // about the night. The hour and the departure are the half a player
        // has never been told — she is the one person who can say them.
        : `The envelope named ${who}. The Toads settled on it at their meeting at seven last `
          + `night, and ${who} packed and left the castle at first light, before the table `
          + `was laid. You have just read the name out, in front of everyone.`)
      + '\n\nSay it plainly and in your own voice — you are not repeating a notice, you are '
      + 'telling a room of people who was at this table yesterday. Do not name anyone else, '
      // Section 17. This read "do not guess who did it", which is whodunnit in
      // the host's own task: the room takes its register from her, and a line
      // telling her not to solve it is a line telling her there is something to
      // solve. What she knows is a name out of an envelope, and saying that is
      // the same instruction with no genre attached to it.
      + 'and say nothing about the night, or about The Pond Shield, beyond what is written '
      + 'above — you opened an envelope and read a name, and that is the whole of what you '
      + 'have to tell them.';
  }
  // The result was decided a moment ago, in her own notebook (2.31). Handing it
  // to her here is what makes the announcement the *same* result the log says
  // she reached, rather than a second, freshly improvised one.
  if (phase.id === RESULT_PHASE) {
    const result = day.competitionResult;
    if (!result) return task;
    const standouts = result.standouts.map((id) => names[id] ?? id);
    return `${task}\n\nWhat you decided, and what you must now say:\n`
      + `- Did they do it: ${result.succeeded}.\n`
      + `- Your headline: "${result.headline}"\n`
      + `- The prize: ${result.prize || 'nothing today'}`
      + `${result.gold > 0 ? ` (${result.gold.toLocaleString('en-GB')} gold pieces)` : ''}.\n`
      + `- Why: ${result.reason}\n`
      + (standouts.length ? `- Worth a word: ${standouts.join(', ')}.\n` : '')
      + '\nSay all of that in your own voice, in a few sentences. Do not change the verdict or '
      + 'the prize, and do not mention The Pond Shield — not whether one was hidden, not whether '
      + 'anyone found one.';
  }
  const plan = day.competition;
  // The field, and it is the one branch that fires whether or not the morning's
  // plan survived. The clock (section 13 point 3) is a fact about the *phase*,
  // read off the schedule and the run's own configuration, so a day whose plan
  // is missing still has its limit stated — the phase is budgeted either way,
  // and a room that was not told is a room judged against a limit it never
  // heard.
  if (phase.id === ITEM_PHASE) {
    return [
      task,
      plan ? `Today’s game is "${plan.title}". ${plan.plan}\n\n`
        + `On the field: ${plan.equipment.map((entry) => entry.name).join(', ')}.` : null,
      // What you wrote down this morning as the finish line (section 13 point
      // 2). She is judged against it round by round, so the room has to be told
      // it — and it is *her own* criterion handed back to her, not a second one
      // invented at the edge of the field.
      plan?.doneWhen ? `What counts as having finished it: ${plan.doneWhen}` : null,
      actionBudgetNote(phaseActions(phase, actionsPerPhase)),
    ].filter(Boolean).join('\n\n');
  }
  if (!plan) return task;
  if (phase.id === 'molly-greeting' || phase.id === 'molly-introduction') {
    return plan.hint
      ? `${task}\n\nToday's tease, in full: "${plan.hint}"\n\n`
        // Two sentences, in this order, and then silence (5.6 on top of 2.24).
        // The plain one is a *fact* — there is a competition today — and it is
        // the one thing about it they are allowed to be sure of; the tease is
        // still the entire subject of everything after it.
        + 'Say two things and nothing else. First, plainly, that there is a competition today: '
        + 'one short sentence, no name for it, no time, no hint of what it involves. Then the '
        + 'teasing words above, as they are. Then stop. Do not explain the tease, expand it, add '
        + 'a second hint, or say anything about what the game involves, where it happens, or '
        + 'what they will have to do. One plain sentence and one mysterious line is the whole of '
        + 'it — the mystery is the point, and you enjoy leaving them with it.'
      : task;
  }
  return task;
}

/**
 * Turns one action into log entries, occupancy changes and item moves.
 *
 * `canTalk: false` is enforced here as well as in the schema (2.5). A JSON
 * schema is a request, not a guarantee — a provider that ignores the narrowed
 * enum would otherwise put two voices in one room, which is the one thing the
 * floor loop exists to prevent.
 */
export function applyAction({
  log, phase, room, rooms, player, action, names, season = null, allowItems = false, canTalk = true,
}) {
  const time = phase.time;
  // An emotion is both an action of its own and something that can ride along
  // with any other one (1.16) — people talk and look angry at the same time.
  // A model naming an emotion we cannot draw simply shows none.
  const emotion = normalizeEmotion(action?.emotion);
  const base = {
    roomId: room.id, phaseId: phase.id, time, actorId: player.id, actorName: names[player.id], emotion,
  };
  const name = names[player.id];
  /** A move that could not happen still costs the beat. */
  const fumble = (text) => append(log, { ...base, kind: 'idle', text });

  if (action?.notes) setNotes(log, player.id, action.notes);

  switch (action?.action) {
    case 'talk': {
      if (!canTalk) return fumble(`${name} opens their mouth and lets it go.`);
      const speech = (action.speech ?? '').trim();
      if (!speech) return append(log, { ...base, kind: 'idle', text: `${name} says nothing.` });
      const toId = action.to && action.to !== player.id && names[action.to] ? action.to : null;
      return append(log, { ...base, kind: 'say', toId, text: speech });
    }
    case 'move': {
      const target = rooms.find((candidate) => candidate.id === action.target_room);
      if (room.sealed || !target || target.id === room.id) {
        return fumble(`${name} stays put.`);
      }
      // The room they leave sees them go; the room they enter sees them arrive.
      append(log, { ...base, kind: 'move', text: `${name} leaves for ${target.name}.` });
      place(log, player.id, target.id);
      // Whatever they are carrying goes with them (1.17).
      for (const carried of carriedBy(log, player.id)) carried.roomId = target.id;
      return append(log, {
        ...base,
        roomId: target.id,
        kind: 'move',
        text: `${name} arrives from ${room.name}.`,
      });
    }
    case 'emote': {
      // `emote` without a usable emotion is just a beat of silence.
      if (!emotion) return append(log, { ...base, kind: 'idle', text: `${name} says nothing.` });
      return append(log, { ...base, kind: 'emote', text: emotionLine(name, emotion) });
    }

    // --- the competition actions (1.17) ---

    case 'pick_up': {
      const item = allowItems ? getItem(log, action.item) : null;
      if (!item || item.holderId || item.roomId !== room.id) {
        return fumble(`${name} reaches for something that is not there.`);
      }
      takeItem(log, item.id, player.id);
      const entry = append(log, {
        ...base, kind: 'act', objectIds: [item.id], text: `${name} picks up ${item.name}.`,
        // Where the thing went, so replay can rebuild the field beat by beat.
        detail: { itemMove: { id: item.id, holderId: player.id, roomId: room.id } },
      });
      revealShield({ log, season, phase, room, player, item, names });
      alsoSay({ log, base, action, canTalk });
      return entry;
    }
    case 'put_down': {
      const held = carriedBy(log, player.id);
      const item = allowItems
        ? (getItem(log, action.item)?.holderId === player.id ? getItem(log, action.item) : held[0])
        : null;
      if (!item) return fumble(`${name} is not carrying anything to put down.`);
      dropItem(log, item.id, room.id);
      const entry = append(log, {
        ...base, kind: 'act', objectIds: [item.id], text: `${name} puts ${item.name} down.`,
        detail: { itemMove: { id: item.id, holderId: null, roomId: room.id } },
      });
      alsoSay({ log, base, action, canTalk });
      return entry;
    }
    case 'use': {
      const item = allowItems ? getItem(log, action.item) : null;
      const fixture = room.objects?.find((object) => object.id === action.item) ?? null;
      const target = item && (item.holderId === player.id || item.roomId === room.id) ? item : fixture;
      if (!target) return fumble(`${name} looks for something to work with, and finds nothing.`);
      // The speech is its own entry, exactly as it is for `pick_up` and
      // `put_down`. Folded into the act's text it was a `kind: 'act'` beat, and
      // the player only bubbles `say` and `host` — so a whole speech went out
      // as a caption, held for the minimum beat because `beatWordDurations`
      // reads it as silent.
      const entry = append(log, {
        ...base,
        kind: 'act',
        objectIds: [target.id],
        text: `${name} works with ${target.name}.`,
      });
      if (item === target) revealShield({ log, season, phase, room, player, item, names });
      alsoSay({ log, base, action, canTalk });
      return entry;
    }

    default:
      return append(log, { ...base, kind: 'idle', text: `${name} keeps quiet.` });
  }
}

/** A line said while doing something, so a handled prop can still carry speech. */
function alsoSay({ log, base, action, canTalk = true }) {
  const speech = (action?.speech ?? '').trim();
  if (speech && canTalk) append(log, { ...base, kind: 'say', text: speech });
}

/**
 * The Pond Shield, found inside a prop. The room is looking elsewhere: the
 * finder alone witnesses it, because the rules let them keep it secret
 * (PROJECT.md, "Optional prizes"). The audience is set explicitly for exactly
 * that reason — occupancy would have told the whole field.
 */
function revealShield({ log, season, phase, room, player, item, names }) {
  if (item.conceals !== 'pond-shield') return;
  item.conceals = null;
  if (season) awardShield(season, player.id);

  append(log, {
    roomId: 'mollys-mind', kind: 'plan', actorName: 'Molly', phaseId: phase.id, time: phase.time,
    text: `${names[player.id]} has found The Pond Shield inside ${item.name}.`,
    objectIds: [item.id],
    detail: { shieldFoundBy: player.id },
  });
  append(log, {
    roomId: room.id, kind: 'act', actorId: player.id, actorName: names[player.id],
    phaseId: phase.id, time: phase.time, objectIds: [item.id],
    // Only the finder.
    audience: [player.id],
    text: `Tucked inside ${item.name} is The Pond Shield. Nobody else sees it. `
      + 'It will absorb one night with the Toads — and nobody has to be told.',
  });
}

/**
 * The episode when there is no Video Editor: every visible beat, in order.
 *
 * Consecutive beats are grouped by room, because a scene names the one room the
 * player stages — a phase that spans the hall and the quiet corner, or several
 * boats, has to become several shots or the camera would show the wrong room.
 *
 * It is a **stream, not a batch** (2.3). `add()` returns only the shots it had
 * to open; a beat that belongs in the shot already open is pushed into it *in
 * place*. The caller was handed that same object, and the player reads
 * `scene.beats` on every frame, so beats appended after the shot went out reach
 * the screen without a second event. That is what lets a line play the moment
 * it exists rather than when the phase ends.
 */
export function uncutCut(phase, startIndex = 0) {
  const shots = [];
  let open = null;
  let beatCount = 0;

  return {
    get shots() { return shots; },
    /** Visible beats cut so far this phase — for the record, not for playback. */
    get beatCount() { return beatCount; },

    /** @returns {Array} the shots this batch had to open, in order. */
    add(entries) {
      const opened = [];
      for (const entry of entries) {
        beatCount += 1;
        if (open && open.roomId === entry.roomId) {
          open.logIds.push(entry.id);
          open.beats.push(toBeat(entry));
          continue;
        }
        open = {
          // Numbered past whatever the phase already kept, so a mid-phase
          // resume (2.2) cannot hand out an id the episode is already using.
          id: `${phase.id}-r${startIndex + shots.length + 1}`,
          phaseId: phase.id,
          roomId: entry.roomId,
          camera: 'wide',
          focusIds: [],
          caption: phase.title,
          uncut: true,
          logIds: [entry.id],
          beats: [toBeat(entry)],
        };
        shots.push(open);
        opened.push(open);
      }
      return opened;
    },
  };
}

/** The same cut, taken in one go — the shape a whole phase would have made. */
export function passthroughScenes({ batch, phase }) {
  const cut = uncutCut(phase);
  cut.add(batch);
  return cut.shots;
}

export function toBeat(entry) {
  return {
    id: entry.id,
    actorId: entry.actorId,
    actorName: entry.actorName,
    toId: entry.toId,
    emotion: entry.emotion ?? null,
    // Which walls, furniture or items the beat is about, so the camera can
    // point at them (1.15, 1.17).
    objectIds: entry.objectIds ?? [],
    kind: entry.kind,
    text: entry.text,
    audience: entry.audience,
  };
}

/**
 * Editor output -> episode scenes, dropping references to entries we never sent.
 *
 * A scene names the one room the player stages, so a cut that reaches across
 * rooms is split into consecutive shots the way `passthroughScenes` does
 * (PROJECT.md 1.6): concurrent boats must be shown *sequentially*, and a single
 * scene holding both would stage one boat while playing the other's dialogue.
 */
export function toScenes({ cut, batch, phase, knownPlayerIds = null }) {
  const byId = new Map(batch.map((entry) => [entry.id, entry]));
  const scenes = [];

  for (const scene of cut) {
    const logIds = (scene.log_ids ?? []).filter((id) => byId.has(id));
    if (!logIds.length) continue;
    // A model can name someone who is not in this cut; drop those.
    const focusIds = (scene.focus ?? []).filter((id) => !knownPlayerIds || knownPlayerIds.has(id));

    let shot = null;
    for (const entry of logIds.map((id) => byId.get(id))) {
      if (shot && shot.roomId === entry.roomId) {
        shot.logIds.push(entry.id);
        shot.beats.push(toBeat(entry));
        continue;
      }
      shot = {
        id: `${phase.id}-s${scenes.length + 1}`,
        phaseId: phase.id,
        roomId: entry.roomId,
        camera: scene.camera ?? 'wide',
        focusIds,
        caption: scene.caption ?? '',
        logIds: [entry.id],
        // Who was in the room comes along: the player needs it to stage the shot.
        beats: [toBeat(entry)],
      };
      scenes.push(shot);
    }
  }

  return scenes;
}
