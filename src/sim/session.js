// Owns one day's generation: pacing, cancellation, and saving.
//
// The view drives it — `step()`, `phase()`, `run()` and `stop()` — which is how
// generation and playback stay independent (PROJECT.md 1.3, and the step /
// batch / continuous controls of 1.10).

import { createLog } from './logs.js';
import { createAgents } from './agents.js';
import { restoreDay, logFromStored } from './checkpoint.js';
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
export function estimateCalls({ season, day, stepsPerPhase = DEFAULT_STEPS_PER_PHASE, fromPhase = 0 }) {
  const phases = phasesForDay(day.number).slice(fromPhase);
  let alive = livingPlayers(season).length;
  let toads = livingToads(season).length;
  let calls = 0;
  let exact = true;
  const editor = hasEditor(season);

  for (const phase of phases) {
    // The sealed name leaves before the day starts — unless they are carrying
    // The Pond Shield, in which case they stay and cost a call in every phase
    // that follows. Missing that made the estimate come in under.
    if (phase.id === 'molly-greeting' && day.overnight?.targetId) {
      const target = season.players.find((player) => player.id === day.overnight.targetId);
      if (!target?.pondShield) alive -= 1;
    }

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

/**
 * Starts (or resumes) one day's generation.
 *
 * With `resume`, the day's stored log and checkpoint are loaded and the run
 * carries on from the phase after the last complete one (1.10). Without it, the
 * day starts from scratch. `scenes` is the episode as it stands; the session
 * returns the trimmed version a resume should keep.
 */
export function createSession({
  season, day, dryRun = false, stepsPerPhase = DEFAULT_STEPS_PER_PHASE, onEvent,
  resume = false, scenes = [],
}) {
  const log = resume ? logFromStored(day.log) : createLog();
  const restored = resume
    ? restoreDay({ season, day, log, scenes, checkpoint: day.checkpoint })
    : { scenes: [], phaseIndex: 0 };

  const controller = new AbortController();
  const callModel = dryRun
    ? fakeModel
    : ({ model, messages, schema }) => chat({ model, messages, schema, signal: controller.signal });

  const agents = createAgents({ season, log, callModel });
  const iterator = runDay({
    season, day, log, agents, stepsPerPhase, signal: controller.signal,
    startPhase: restored.phaseIndex,
    startScenes: restored.scenes.length,
  });

  let finished = false;
  let failure = null;
  let running = null;

  async function pump(until) {
    if (finished || running) return;
    running = (async () => {
      try {
        for (;;) {
          const { value, done } = await iterator.next();
          if (done) { finished = true; break; }
          onEvent?.(value);
          if (value.type === 'done') { finished = true; break; }
          if (until(value)) break;
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          failure = err;
          onEvent?.({ type: 'error', error: err });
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

    /** Advance to the next batch of entries. */
    step: () => pump((event) => event.type === 'entry'),
    /**
     * Advance until the current phase is complete. That is the checkpoint, not
     * the scenes: a phase that produced nothing worth cutting still ends, and
     * stopping before the checkpoint would leave nothing to resume from.
     */
    phase: () => pump((event) => event.type === 'checkpoint'),
    /** Run to the end of the day. */
    run: () => pump(() => false),

    stop() {
      controller.abort();
      finished = true;
    },
  };
}
