// Owns one day's generation: pacing, cancellation, and saving.
//
// The view drives it — `step()`, `phase()`, `run()` and `stop()` — which is how
// generation and playback stay independent (PROJECT.md 1.3, and the step /
// batch / continuous controls of 1.10).

import { createLog } from './logs.js';
import { createAgents } from './agents.js';
import { runDay, DEFAULT_STEPS_PER_PHASE, HOST_TASKS } from './engine.js';
import { fakeModel } from './fakeModel.js';
import { chat } from '../llm.js';
import { phasesForDay } from '../schedule.js';
import { toadCountFor, livingPlayers, livingToads, hasEditor } from './rules.js';

/**
 * What a day will actually cost in model calls, so the user can decide before
 * agreeing. This walks the same phase sequence `runDay` does and counts the
 * same calls — if you add a call to the engine, add it here too.
 *
 * Day 1 is exact. From day 2 the count depends on who the Round Table votes
 * out: removing a Toad shrinks that night's meeting. The walk assumes a Frog
 * leaves, which is the larger number, so the estimate never comes in under.
 *
 * @returns {{calls: number, exact: boolean}}
 */
export function estimateCalls({ season, day, stepsPerPhase = DEFAULT_STEPS_PER_PHASE }) {
  const phases = phasesForDay(day.number);
  let alive = livingPlayers(season).length;
  let toads = livingToads(season).length;
  let calls = 0;
  let exact = true;
  const editor = hasEditor(season);

  for (const phase of phases) {
    // The sealed name leaves before the day starts.
    if (phase.id === 'molly-greeting' && day.overnight?.targetId) alive -= 1;

    // Molly plans the competition where nobody can hear.
    if (phase.id === 'molly-greeting' || phase.id === 'molly-introduction') calls += 1;

    // Day 1 in the boats: a name and a profession each.
    if (phase.rooms === 'boats') calls += alive;

    // Molly only speaks in the phases she has something to do.
    if (phase.host !== false && HOST_TASKS[phase.id]) calls += 1;

    // The step loop — the Toads Meeting is Toads only.
    calls += (phase.id === 'toads-meeting' ? toads : alive) * stepsPerPhase;

    // The ceremonies.
    if (phase.id === 'toad-selection') {
      calls += 1;
      toads = toadCountFor(alive);
    }
    if (phase.id === 'round-table') {
      calls += alive + 1; // one ballot each, then the statement at the door
      alive -= 1;
      // Whether that was a Toad is not knowable until the votes are read.
      exact = false;
    }
    if (phase.id === 'toads-meeting') calls += toads;

    // One editor cut per phase — none at all when the editor is off.
    if (editor) calls += 1;
  }

  return { calls, exact };
}

export function createSession({ season, day, dryRun = false, stepsPerPhase = DEFAULT_STEPS_PER_PHASE, onEvent }) {
  const log = createLog();
  const controller = new AbortController();

  /**
   * The call we are waiting on, or null.
   *
   * A call is only written to the log once it comes back, so while one is in
   * flight the day looks identical to a day that has stopped. Holding the model
   * and the start time here lets the view say which model it is waiting on and
   * for how long — the difference between "slow" and "wedged" is visible.
   */
  let inFlight = null;

  async function callModel({ model, messages, schema }) {
    inFlight = { model, startedAt: Date.now() };
    try {
      return await (dryRun
        ? fakeModel({ model, messages, schema })
        : chat({ model, messages, schema, signal: controller.signal }));
    } finally {
      inFlight = null;
    }
  }

  const agents = createAgents({ season, log, callModel });
  const iterator = runDay({ season, day, log, agents, stepsPerPhase, signal: controller.signal });

  let finished = false;
  let failure = null;
  let running = null;
  /** Entry ids already handed to the view, so a failure can flush the rest. */
  const seen = new Set();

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
    get finished() { return finished; },
    get error() { return failure; },
    get busy() { return running !== null; },
    /** `{model, startedAt}` while a model is being waited on, else null. */
    get inFlight() { return inFlight; },

    /** Advance to the next batch of entries. */
    step: () => pump((event) => event.type === 'entry'),
    /** Advance until the current phase has been cut into scenes. */
    phase: () => pump((event) => event.type === 'scenes'),
    /** Run to the end of the day. */
    run: () => pump(() => false),

    stop() {
      controller.abort();
      finished = true;
    },
  };
}
