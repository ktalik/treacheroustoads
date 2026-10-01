// Owns one day's generation: pacing, cancellation, and saving.
//
// The view drives it — `step()`, `phase()`, `run()` and `stop()` — which is how
// generation and playback stay independent (PROJECT.md 1.3, and the step /
// batch / continuous controls of 1.10).

import { createLog } from './logs.js';
import { createAgents } from './agents.js';
import { restoreDay, logFromStored, carriedNotes } from './checkpoint.js';
import {
  runDay, DEFAULT_ACTIONS_PER_PHASE, HOST_TASKS, RESULT_PHASE, ENDING_PHASE, INTERVIEW_PHASE,
  overnightPhaseId, legSizes, legBudgets, mayPleadIn, mayJudgeIn,
} from './engine.js';
import { interviewCost } from './ceremonies.js';
import { fakeModel } from './fakeModel.js';
import { chat } from '../llm.js';
import { phasesForDay, phaseActions } from '../schedule.js';
import {
  toadCountFor, livingPlayers, livingToads, hasEditor, seasonFinale, wonAtTheTable,
} from './rules.js';

/**
 * What a day will actually cost in model calls, so the user can decide before
 * agreeing. This walks the same phase sequence `runDay` does and counts the
 * same calls — if you add a call to the engine, add it here too.
 *
 * Since 2.5 this is a **range**, and a wide one. A phase is a loop of "ask
 * everybody whether they want to act, then let the winners act", and how many
 * rounds that takes depends entirely on how many people act each round:
 *
 *   - cheapest: every round fills the phase's whole budget at once, so the
 *     phase costs `ceil(budget / present)` rounds of metaprompting.
 *   - dearest: one action per round, so the phase costs `budget` rounds.
 *
 * A phase can also come in under the cheapest figure, because a round where
 * nobody wants the floor ends it early. `calls` is the upper bound, so the
 * estimate never comes in under; `min` is the lower one, so a user is not told
 * to expect six hundred calls for a day that will probably take two hundred.
 *
 * Day 1 is exact in its cast. From day 2 the count depends on who the Round
 * Table votes out: removing a Toad shrinks that night's meeting. The walk
 * assumes a Frog leaves, which is the larger number.
 *
 * @returns {{calls: number, min: number, exact: false, castKnown: boolean}}
 */
export function estimateCalls({
  season, day, actionsPerPhase = DEFAULT_ACTIONS_PER_PHASE, fromPhase = 0, at = null,
}) {
  const phases = phasesForDay(day.number).slice(fromPhase);
  /**
   * The cast the walk starts from. A rewind restarts from a **checkpoint's**
   * cast, not from the season as the day left it, and since section 21 point 3
   * that difference decides what the rest of the day *is*: the season after a
   * day whose night was its finale has lost that name too, and asking it
   * whether the table won would answer yes for a day that went on to its
   * envelope. So the Regenerate dialog passes the checkpoint it will restore
   * (`at`), and the walk reads the cast and the sealed name off that.
   */
  const cast = at?.players ? { players: at.players } : season;
  const sealedId = at ? (at.overnight?.targetId ?? null) : (day.overnight?.targetId ?? null);
  let alive = livingPlayers(cast).length;
  let toads = livingToads(cast).length;
  let calls = 0;
  let min = 0;
  let exact = true;
  const editor = hasEditor(season);
  /**
   * Whether the day has already ended at the table (section 21 point 3): the
   * walk starts after a vote that gave the Toads the castle, so the evening
   * and the Toads Meeting will not be played (`endsAtTheTable`), and the
   * ending is the finale. The engine's own predicate on the same cast.
   */
  const endedAtTable = Boolean(wonAtTheTable(cast, day.number));
  /**
   * Whether the walk reaches an ending that will be the season's last
   * (section 21) — known for certain only when the table already won, or when
   * the walk starts *at* the ending, because only then is the sealed name the
   * one tonight's meeting chose rather than last night's, and the day's own
   * removals already made. That is exactly the Regenerate dialog on the
   * ending's line, which is where it matters: the finale goes on camera whole
   * and asks the editor for nothing. Anywhere earlier the ending is charged its
   * cut, which is the ceiling it should be.
   */
  const finaleAhead = endedAtTable || (phases[0]?.id === ENDING_PHASE
    && Boolean(seasonFinale(cast, day.number, sealedId)));
  /**
   * Whether the walk has passed a Round Table that *may* end the day: it
   * assumes a Frog leaves (the dearer case for the meeting), and when that
   * Frog's departure would leave the Toads outnumbering the Frogs, the day
   * may end at the table. Then the phases it would skip are charged to the
   * ceiling only, and the floor is what the day costs if it does end there.
   * Whether it will is the votes', so this is a range and never a guess.
   */
  let mayEndAtTable = false;
  /**
   * Both ends of one **leg's** floor loop, for `present` people and `budget`
   * actions.
   *
   * `quiet` is how many rounds a leg may run *beyond* its budget because they
   * came back empty: **one** everywhere (section 9's "asked once more"), and
   * **two** at the Round Table, where a leg that opened silent also gets
   * Molly's plea and one final poll after it (section 12 point 4). Read off
   * `mayPleadIn` rather than tested here, so the phase that spends the round
   * and the phase that is charged for it are the same phase by construction —
   * section 8 point 1's `actionScale` lesson, which is the whole reason this
   * function takes the number rather than knowing it.
   */
  const floorCost = (present, budget, quiet = 1) => {
    if (present <= 0 || budget <= 0) return { min: 0, max: 0 };
    // Each round costs one metaprompt per person; each action costs one turn.
    const mostPerRound = Math.min(present, budget);
    return {
      min: Math.ceil(budget / mostPerRound) * present + budget,
      // `budget + quiet` rounds, not `budget` (section 9). Every round of the
      // loop either hands out at least one action — and there are at most
      // `budget` of those — or comes back empty; and at most `quiet` empty
      // rounds in a leg are answered by carrying on instead of ending it. So
      // each extra round is worth one metaprompt each and no extra turn, and
      // the ceiling moves by `quiet * present` per leg and by nothing else. The
      // floor does not move at all: it assumes every round fills the budget,
      // which is the path on which the leg never falls silent and pays nothing
      // for any of this.
      max: (budget + quiet) * present + budget,
    };
  };

  /** A cost that does not depend on how the floor loop plays out. */
  const both = (n) => { calls += n; min += n; };

  for (const phase of phases) {
    // Not played at all once the table has ended the day (section 21 point 3),
    // and the engine's `continue` is on the same flag.
    if (phase.endsAtTheTable && endedAtTable) continue;
    // Played only if the table does not end the day: the ceiling pays for it,
    // the floor does not (see `mayEndAtTable`).
    const minBefore = min;
    const ceilingOnly = Boolean(phase.endsAtTheTable) && mayEndAtTable;

    // The sealed name leaves before the day starts — unless they are carrying
    // The Pond Shield, in which case they stay and cost a call in every phase
    // that follows. Missing that made the estimate come in under.
    //
    // It happens in the day's first phase (3.1), which since 3.7 is the one
    // morning meeting there is: breakfast and the greeting were the same good
    // morning said twice, so they are one phase now and this is charged once.
    if (phase.id === overnightPhaseId(day.number) && sealedId) {
      const target = cast.players.find((player) => player.id === sealedId);
      // Already gone when the night was the season's last and was opened at the
      // end of its own day (section 21): `alive` has counted them out already.
      if (target && !target.removed && !target.pondShield) alive -= 1;
    }

    // Her one line over the phase's title card (5.1) — one call per phase that
    // opens with a header, which is every phase but the ending screen. That one
    // writes no header at all (a header names a room as a structure and the
    // stair has none), so it has no card and costs nothing here either.
    if (phase.id !== ENDING_PHASE) both(1);

    // Molly plans the competition where nobody can hear.
    if (phase.id === 'molly-greeting' || phase.id === 'molly-introduction') both(1);

    // And judges it where nobody can hear, before announcing it (2.31). Her
    // host turn in that phase is counted below with every other host turn; this
    // is the structured call that decides what she will say.
    if (phase.id === RESULT_PHASE) both(1);

    // Day 1 in the boats: a name and a profession each.
    if (phase.rooms === 'boats') both(alive);

    // Molly only speaks in the phases she has something to do.
    if (phase.host !== false && HOST_TASKS[phase.id]) both(1);

    // The floor loop — the Toads Meeting is Toads only, and the ending screen
    // (2.40) has nobody on the stair at all: `roomsForPhase` seats no one, so
    // the loop finds an empty room and stops before it asks anything. Counting
    // a phase's worth of metaprompts for it would have overstated a day by
    // about a fifth.
    // A phase with `floor: false` runs no loop at all (section 7 point 1): the
    // Interviews are a script rather than a room where anybody might speak, so
    // `actionsPerPhase` buys nothing there. Read off the schedule rather than
    // tested by id, so the engine's `legs` and this cannot come apart.
    const present = (phase.floor === false || phase.id === ENDING_PHASE)
      ? 0
      : (phase.id === 'toads-meeting' ? toads : alive);
    // One loop **per leg** since 5.9, and the arrival is where that shows: the
    // boats are played one after another, so a round asks one boat rather than
    // the whole river, and the budget is split between them. `legSizes` and
    // `legBudgets` are the engine's own, so the two cannot drift.
    // And the phase's own budget, which is the user's number everywhere but the
    // competition — three times it there (section 8 point 1). `phaseActions` is
    // the engine's own, read off the same field on the same phase, so the two
    // cannot come apart: a scale applied here and not there would quote a day
    // that costs three times the competition it was quoted for.
    const legs = legSizes(phase, present);
    const budgets = legBudgets(phaseActions(phase, actionsPerPhase), legs);
    for (const [legIndex, legPresent] of legs.entries()) {
      const floor = floorCost(legPresent, budgets[legIndex], mayPleadIn(phase) ? 2 : 1);
      calls += floor.max;
      min += floor.min;

      // And, in the competition alone, Molly's "have they finished?" once a
      // round (section 13 point 2). `mayJudgeIn` is the engine's own, so the
      // phase that spends the call and the phase that is charged for it are the
      // same phase by construction — the same coupling `mayPleadIn` above and
      // `phaseActions` below it already have, and section 8 point 1 is the
      // record of what it costs when two readings of one number drift.
      if (mayJudgeIn(phase)) {
        const judge = judgeCost(legPresent, budgets[legIndex]);
        calls += judge.max;
        min += judge.min;
      }

      // And each leg's two reflections (2.49): the player who wanted the floor
      // most and the one who wanted it least, asked how they feel. One call, not
      // two, when there is only one person in the leg to ask — they are both
      // ends of the same distribution. A leg that never runs a round asks
      // nobody. Per leg rather than per phase since 5.9, which is what makes
      // each boat close on its own two thoughts instead of the river's.
      if (floor.max > 0) both(Math.min(2, legPresent));
    }

    // The ceremonies.
    //
    // The Interviews (section 7 point 1) are the most expensive point in the
    // file and the only phase whose cost is a *range of its own*: every living
    // player is seen, and the two questions are authored and so free, but
    // whether they get a third thing to say and therefore a second word back
    // from Molly is a model's decision. `interviewCost` derives both ends from
    // the script in `ceremonies.js`, which is the loop this is counting.
    if (phase.id === INTERVIEW_PHASE) {
      const visit = interviewCost();
      calls += alive * visit.max;
      min += alive * visit.min;
    }
    if (phase.id === 'toad-selection') {
      // Molly's pick, plus one "how do you feel, with her passing?" per player
      // (2.50) — asked of everyone in the dark, before the pick, so it costs a
      // whole cast on day 1 and nothing on any other day.
      both(1 + alive);
      toads = toadCountFor(alive);
    }
    if (phase.id === 'round-table') {
      both(alive + 1); // one ballot each, then the statement at the door
      alive -= 1;
      // Whether that was a Toad is not knowable until the votes are read.
      exact = false;
      // A Frog's departure that leaves the Toads outnumbering the Frogs — and
      // was not already a win before it — ends the day here (section 21
      // point 3). `toads` is zero until roles are dealt, which never holds.
      if (toads > alive - toads && toads <= alive + 1 - toads) mayEndAtTable = true;
    }
    // One pick each — plus, on day 1 only, one first-night reaction each (2.38).
    // `newToads` is the rule; this is the same rule counted, and if roles ever
    // start being dealt after day 1 both have to move together.
    if (phase.id === 'toads-meeting') both(toads + (day.number === 1 ? toads : 0));

    // One editor cut per phase — none at all when the editor is off, and none
    // for the season's last ending, which goes on camera whole (section 21).
    // When the table may yet end the day, the ending may be that finale, so
    // its cut is the ceiling's and not the floor's.
    if (editor && !(phase.id === ENDING_PHASE && finaleAhead)) {
      calls += 1;
      if (!(phase.id === ENDING_PHASE && mayEndAtTable)) min += 1;
    }

    if (ceilingOnly) min = minBefore;
  }

  // The floor loop makes every day a range, whatever the cast does.
  return { calls, min, exact: false, castKnown: exact };
}

/**
 * What Molly's "have they finished?" costs one leg (`PROJECT.md` section 13
 * point 2), for `present` people and `budget` actions.
 *
 * Exported for `interviewCost`'s reason: the number is derived from the loop it
 * counts rather than pasted in from a run, and a check can then hold the real
 * spend against it without restating the arithmetic. It is a **bound on both
 * sides**, and it is exact rather than approximate:
 *
 * She is asked at the top of a round, and `mayJudgeTask` only lets that happen
 * when the number of completed actions is positive *and* has moved since she
 * was last asked. So an ask is exactly one distinct positive value of
 * `actionsDone` seen at a round's top. Those values live in `1..budget`, and
 * `budget` itself is never seen at a round's top because the loop's `while`
 * has already ended — hence at most `budget - 1`. And on the cheapest path
 * every round fills the whole budget at once, so there are
 * `ceil(budget / mostPerRound)` rounds and she is asked on all but the first.
 *
 * **Neither end moves for the early exit itself**, and that is deliberate.
 * `min` is a lower bound on the walk, not a prediction: a phase that stops
 * early comes in under it, exactly as a phase that falls silent already does
 * (see this function's own header). Lowering the floor for an exit that may
 * never happen would quote a day cheaper than it is, which is the one direction
 * an estimate must never be wrong in.
 */
export function judgeCost(present, budget) {
  if (present <= 0 || budget <= 0) return { min: 0, max: 0 };
  const mostPerRound = Math.min(present, budget);
  return {
    min: Math.max(0, Math.ceil(budget / mostPerRound) - 1),
    max: Math.max(0, budget - 1),
  };
}

/**
 * Starts (or resumes) one day's generation.
 *
 * With `resume`, the day's stored log and checkpoint are loaded and the run
 * carries on from the phase after the last complete one (1.10). Without it, the
 * day starts from scratch. `scenes` is the episode as it stands; the session
 * returns the trimmed version a resume should keep.
 */
export function createSession({
  season, day, dryRun = false, actionsPerPhase = DEFAULT_ACTIONS_PER_PHASE, onEvent,
  resume = false, scenes = [], from = null,
}) {
  // `from` is a specific checkpoint to rewind to — how "regenerate from this
  // line" (2.2) is expressed. Without it, a resume picks up where the last run
  // stopped, which is the day's own checkpoint (1.10).
  const checkpoint = from ?? (resume ? day.checkpoint : null);
  const rewinding = Boolean(from) || resume;
  // A fresh day opens with the notebooks the day before it ended on (section 15
  // point 2), read off that day's own log. **Only a fresh day**: a resume or a
  // rewind is the *same* day, and `logFromStored` already has the notes it had
  // reached — seeding on top of that would throw away everything written since
  // the morning. And a day regenerated from scratch starts from the previous
  // day's log again, so it opens with the notebooks it opened with the first
  // time rather than with whatever the run it is replacing had got to.
  const log = rewinding
    ? logFromStored(day.log)
    : createLog({ notes: carriedNotes(season, day.number) });
  const restored = rewinding
    ? restoreDay({ season, day, log, scenes, checkpoint })
    : { scenes: [], phaseIndex: 0, actionsDone: 0, legIndex: 0 };

  const controller = new AbortController();

  /**
   * Every call we are waiting on, newest last (2.14).
   *
   * A call is only written to the log once it comes back, so while one is in
   * flight the day looks identical to a day that has stopped. This used to hold
   * a single call, which was wrong the moment the floor loop started asking a
   * whole room at once (2.5): six parallel calls overwrote each other and the
   * transport named whichever happened to be last. It is a list now, so the log
   * can show all of them ticking.
   */
  const inFlight = new Map();
  let nextCallId = 1;

  async function callModel({
    model, messages, schema, who = null, purpose = null, attempt = 1,
  }) {
    const id = `c${nextCallId++}`;
    inFlight.set(id, { id, model, who, purpose, startedAt: Date.now() });
    try {
      return await (dryRun
        ? fakeModel({ model, messages, schema })
        : chat({ model, messages, schema, attempt, signal: controller.signal }));
    } finally {
      inFlight.delete(id);
    }
  }

  const agents = createAgents({ season, log, callModel });
  const iterator = runDay({
    season, day, log, agents, actionsPerPhase, signal: controller.signal,
    startPhase: restored.phaseIndex,
    startScenes: restored.scenes.length,
    startAction: restored.actionsDone,
    // Which leg of that phase (5.9) — 0 for every phase but the arrival.
    startLeg: restored.legIndex,
    // Shots the resumed phase already kept, so the cut numbers past them.
    startShots: restored.scenes.filter(
      (scene) => scene.phaseId === phasesForDay(day.number)[restored.phaseIndex]?.id,
    ).length,
  });

  let finished = false;
  let failure = null;
  let running = null;
  /**
   * Entry ids already handed to the view, so a failure can flush the rest.
   *
   * **Seeded with whatever the rewind restored.** A resumed run starts with the
   * whole day so far already in `log.entries` and already on the view's record,
   * and none of it has passed through `emit`. Starting this set empty made
   * `flushUnseen` treat the entire day as unflushed, so the first failure — or
   * the user pressing Stop — appended a second copy of everything from the
   * arrival by boats onwards, after the phase that had just been generated.
   * This is the same guard the engine keeps as `emitted`.
   */
  const seen = new Set(log.entries.map((entry) => entry.id));

  /**
   * Hands one event to the view without letting the view take generation down
   * with it.
   *
   * The listener is a `render()`, and a render that throws used to escape the
   * pump entirely: the caller's `await` rejected, so the view never ran the
   * line that clears its "generating…" flag, and the screen froze mid-day with
   * no error anywhere. A broken presentation is a bug to fix, not a reason to
   * lose the day — so it is reported and the run carries on.
   */
  function emit(event) {
    if (event.type === 'entry') seen.add(event.entry.id);
    try {
      onEvent?.(event);
    } catch (err) {
      console.error('[session] the view threw while handling', event.type, err);
      return err;
    }
    return null;
  }

  /**
   * Forwards anything the day wrote but never got to yield.
   *
   * A call that fails writes its own explanation first — the FAILED row in the
   * call log, naming the model and the error — and then throws, which skips the
   * engine's next drain. Without this the day stops exactly one line short of
   * its own reason, and the last thing on screen is the previous call.
   */
  function flushUnseen() {
    for (const entry of log.entries) {
      if (!seen.has(entry.id)) emit({ type: 'entry', entry });
    }
  }

  async function pump(until) {
    if (finished || running) return;
    running = (async () => {
      try {
        for (;;) {
          const { value, done } = await iterator.next();
          if (done) { finished = true; break; }
          emit(value);
          if (value.type === 'done') { finished = true; break; }
          if (until(value)) break;
        }
      } catch (err) {
        flushUnseen();
        if (err.name !== 'AbortError') {
          failure = err;
          emit({ type: 'error', error: err });
        }
        finished = true;
      } finally {
        running = null;
      }
    })();
    await running;
  }

  return {
    log,
    /** The episode this session starts from — trimmed to the checkpoint on a resume. */
    scenes: restored.scenes,
    /** Which phase the run begins at. 0 unless this is a resume. */
    startPhase: restored.phaseIndex,

    get finished() { return finished; },
    get error() { return failure; },
    get busy() { return running !== null; },
    /** Every outstanding call, oldest first (2.14). Empty when nothing is waiting. */
    get inFlight() { return [...inFlight.values()]; },

    /**
     * Advance one beat: the next log entry, or the cut that puts the entries
     * just drained on camera. Without the second half, stepping through a day
     * with no editor would write lines the player could not yet show (2.3).
     */
    step: () => pump((event) => event.type === 'entry' || event.type === 'scenes'),
    /**
     * Advance until the current phase is complete. That is the phase-scope
     * checkpoint, not the scenes: a phase that produced nothing worth cutting
     * still ends, and stopping before the checkpoint would leave nothing to
     * resume from. The floor loop's per-action checkpoints (2.2) are a finer
     * grain for regenerating, never a place "one phase" should stop.
     */
    phase: () => pump((event) => event.type === 'checkpoint' && event.scope !== 'action'),
    /** Run to the end of the day. */
    run: () => pump(() => false),

    stop() {
      controller.abort();
      finished = true;
    },
  };
}
