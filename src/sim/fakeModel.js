// A scripted stand-in for a real model, used by the tests and by the "dry run"
// generation mode. It answers the same schemas the real agents ask for, so the
// whole loop can be exercised without spending anything.
//
// It is not a simulation of play — the dialogue is filler. Its job is to prove
// the plumbing: rooms, turn order, personal logs, notes, moves and the cut.

import { EMOTIONS } from '../emotions.js';
import { TOAD_PREFERENCES } from './ceremonies.js';

const NAMES = ['Bramble', 'Cinder', 'Dill', 'Fennel', 'Gorse', 'Hazel', 'Juniper', 'Larkspur',
  'Marrow', 'Nettle', 'Onyx', 'Pike', 'Quill', 'Rush', 'Sorrel', 'Thistle'];
const PROFESSIONS = ['cartographer', 'lock keeper', 'baker', 'surveyor', 'ferryman', 'apiarist',
  'bell founder', 'archivist'];

/**
 * The urgencies a stand-in cycles through, chosen so a round of five or six
 * frogs reliably contains a clear winner, an exact tie (the interjection rule)
 * and somebody with nothing to say.
 */
const INTENT_URGENCIES = [80, 45, 80, 0, 60, 25, 90, 45];

/**
 * One sequence per kind of call, not one for the whole day.
 *
 * Every branch below cycles through its options on `n`, and a single global
 * counter made that cycle depend on how many *unrelated* calls the day happened
 * to make. Since the floor loop (2.5) put a metaprompt in front of every turn,
 * that count moved — and a check as reasonable as "Molly wears a face" started
 * failing because her `n` no longer landed on a multiple of three. Per-schema
 * counters make each branch's variety its own business.
 */
const counters = new Map();

/**
 * How long a stand-in answer takes to come back, in ms. Zero everywhere but the
 * one test that needs it — and zero means *no timer at all*, so nothing else in
 * the suite changes pace or count.
 *
 * A dry run is otherwise instantaneous in the only sense that matters: every
 * answer resolves on a microtask, so a whole day generates inside a single task
 * and playback, which runs on timers, never once catches up with it. Generating
 * and playing *in parallel* is therefore a state no dry run has ever been in —
 * and it is where the player's sharpest bugs live (the card that kept popping
 * up, section 3.6). One knob, of exactly the same kind and for exactly the same
 * reason as `createAgents({retryDelayMs})`: a test should not have to wait on
 * the real thing to be in the real thing's state.
 */
let paceMs = 0;

export function setFakePace(ms) {
  paceMs = Math.max(0, Number(ms) || 0);
}

/**
 * Which metaprompts come back with nothing to say (`PROJECT.md` section 9).
 *
 * `INTENT_URGENCIES` has one zero in eight, chosen so a round reliably contains
 * a clear winner, an exact tie and somebody quiet — which also means a whole
 * round of stand-in answers **can never come back empty**, so the one path
 * section 9 is entirely about is unreachable in a dry run. Widening the cycle
 * would move every call count in the suite, so instead this is a knob of
 * exactly the shape `setFakePace` is: a predicate over the `player_intent`
 * counter, **null by default**, and null means the branch below is never
 * reached at all. Nothing in the suite changes pace or count while it is off.
 *
 * A predicate rather than a count, because the two things worth driving are
 * "silent from here on" (does a second empty round end the leg?) and "silent for
 * one round and then not" (does the leg get exactly one extra round, ever?), and
 * one number cannot say both.
 */
let silentIntent = null;

export function setFakeSilence(predicate) {
  silentIntent = typeof predicate === 'function' ? predicate : null;
}

/**
 * When Molly decides the field has finished the task (`PROJECT.md` section 13
 * point 2).
 *
 * The third knob, and it has the same contract as the two above: **null by
 * default, and null means the branch is never reached**, so `finished` is
 * always false and no dry run ever leaves the competition early. That is not a
 * limitation of the stand-in but the thing it has to be — a scripted model has
 * no idea whether a rope went round a post, and one that guessed would make the
 * length of every competition in the suite depend on its guess.
 *
 * So the early exit is **unreachable in a dry run** unless a test asks for it,
 * exactly as section 9's silence is. A predicate over the `competition_check`
 * counter rather than a count, for `setFakeSilence`'s reason: the two things
 * worth driving are "done at the first opportunity" (does the phase really stop
 * on her word?) and "done at the fifth" (does it stop where she said and not
 * before?), and one number cannot say both.
 */
let taskDone = null;

export function setFakeTaskDone(predicate) {
  taskDone = typeof predicate === 'function' ? predicate : null;
}

/**
 * Every stand-in answer given since the last `resetFakeModel()`, whatever it
 * was for. Read-only and counted for nothing but checks: the one question it
 * answers is "did that make a call at all?", which a per-schema counter cannot
 * — the season's last ending (section 21) is asserted to make **none**, and a
 * check that could only look at the schemas it thought of would miss the one it
 * did not.
 */
let answered = 0;

export function fakeCallCount() {
  return answered;
}

export function resetFakeModel() {
  answered = 0;
  counters.clear();
  setFakePace(0);
  setFakeSilence(null);
  setFakeTaskDone(null);
}

/** Drop-in replacement for llm.chat with the same `{model, messages, schema}` shape. */
export async function fakeModel({ model, messages, schema }) {
  answered += 1;
  if (paceMs) await new Promise((resolve) => setTimeout(resolve, paceMs));
  const prompt = messages.map((message) => message.content).join('\n');
  const key = schema?.name ?? 'text';
  const n = counters.get(key) ?? 0;
  counters.set(key, n + 1);

  if (schema?.name === 'player_introduction') {
    const taken = [...prompt.matchAll(/do not reuse them: ([^.]*)\./g)].flatMap((m) =>
      m[1].split(',').map((s) => s.trim()),
    );
    const name = NAMES.find((candidate) => !taken.includes(candidate)) ?? `Frog${n}`;
    const profession = PROFESSIONS[n % PROFESSIONS.length];
    return {
      text: '',
      data: { name, profession, speech: `I'm ${name}. I was a ${profession}, for my sins.` },
      model,
    };
  }

  if (schema?.name === 'player_intent') {
    // The floor loop (2.5) needs all of its branches exercised by a dry run:
    // people who want the floor, people who want it exactly as much as someone
    // else (the interjection rule), people doing something without speaking,
    // and people with nothing to say at all.
    // Driven quiet on purpose (section 9), and only ever by a test that asked
    // for it: `silentIntent` is null everywhere else, so this is not reached.
    const urgency = silentIntent?.(n) ? 0 : INTENT_URGENCIES[n % INTENT_URGENCIES.length];
    if (urgency === 0) {
      return { text: '', data: { act: false, urgency: 0, intent: 'none', because: 'Listening.' }, model };
    }
    // Every fourth willing frog acts rather than talks, so parallel non-speech
    // actions and the "someone else has the floor" schema both get used.
    const intent = n % 4 === 3 ? 'act' : 'speak';
    return { text: '', data: { act: true, urgency, intent, because: `Stand-in intent ${n}.` }, model };
  }

  if (schema?.name === 'player_reflection') {
    // Long enough to scroll the card's text (2.49) and to be worth pacing the
    // karaoke through, and every third one wears a face.
    return {
      text: '',
      data: {
        thoughts: `Stand-in reflection ${n}. Somebody in this room is not telling the truth, `
          + 'and I have spent the last hour deciding whether it matters yet.',
        emotion: n % 3 === 0 ? EMOTIONS[n % EMOTIONS.length] : null,
      },
      model,
    };
  }

  if (schema?.name === 'player_passing') {
    // Every one of these wears a face (2.50): the badge over a frog's head as
    // Molly goes by is the *only* part of the answer that is ever drawn, so a
    // stand-in that sometimes answered `null` would leave the first lap half
    // empty and the check for it passing by luck.
    return {
      text: '',
      data: {
        feeling: `Stand-in passing thought ${n}. Footsteps behind me, and I cannot see a thing.`,
        emotion: EMOTIONS[n % EMOTIONS.length],
      },
      model,
    };
  }

  if (schema?.name === 'interview_answer') {
    // `more` is what decides which of the two stop clauses ends a visit, so the
    // cycle has to make **both** of them happen in a dry run. A visit costs two
    // or three of these calls, so a period of two lands on the same answer
    // every time and a period of three lands on the other one every time; at
    // five the visits come out 3, 2, 3, 2 down the cast, which walks the
    // "player has spoken three times" clause and the "nobody has anything else
    // to say" clause alternately.
    return {
      text: '',
      data: {
        speech: `Stand-in interview answer ${n}. It is going about as well as I expected, `
          + 'which is to say I have no idea what is going on and neither has anybody else.',
        emotion: n % 2 ? EMOTIONS[n % EMOTIONS.length] : null,
        more: (n % 5) < 2,
        // All three of section 14's answers, so a dry run puts every one of the
        // panel's colours on screen. A period of three against visits of two or
        // three calls also means consecutive players rarely agree.
        toad_preference: TOAD_PREFERENCES[n % TOAD_PREFERENCES.length],
      },
      model,
    };
  }

  if (schema?.name === 'interview_comment') {
    // Every third one says nothing at all, because `null` is a real answer here
    // and the branch that drops the line has to be walked too.
    return {
      text: '',
      data: {
        comment: n % 3 === 0 ? null : `Stand-in interview comment ${n}.`,
        emotion: n % 4 === 0 ? 'thoughtful' : null,
      },
      model,
    };
  }

  if (schema?.name === 'player_action') {
    // When the competition is on, spend the first beats handling the equipment
    // so pick_up / use / put_down all get exercised by a dry run.
    const items = schema.schema.properties.action.enum.includes('pick_up');
    if (items) {
      const held = prompt.match(/You are carrying ([^(]+)\(id: ([^)]+)\)/);
      const onGround = [...prompt.matchAll(/Loose on the field: (.*)$/gm)]
        .flatMap((m) => [...m[1].matchAll(/\(id: (item-\d+)\)/g)].map((i) => i[1]));
      if (!held && onGround.length) {
        return { text: '', data: action('pick_up', { item: onGround[n % onGround.length], speech: 'Got it.' }), model };
      }
      if (held && n % 3 === 0) {
        return { text: '', data: action('put_down', { item: held[2] }), model };
      }
      if (held) {
        return { text: '', data: action('use', { item: held[2], speech: 'Running it round the far post.' }), model };
      }
    }

    // Cycle through the four actions so every branch gets exercised.
    const mode = n % 5;
    if (mode === 4) return { text: '', data: action('emote', { emotion: EMOTIONS[n % EMOTIONS.length] }), model };
    if (mode === 3) return { text: '', data: action('do_nothing'), model };
    if (mode === 2 && /id: ([a-z-]+\d?)\)/.test(prompt) && !/you cannot move/.test(prompt)) {
      const target = prompt.match(/Only these are reachable: [^(]*\(id: ([^)]+)\)/);
      if (target) return { text: '', data: action('move', { target_room: target[1] }), model };
    }
    // Someone else has the floor this round, so `talk` is not on offer (2.5).
    // A stand-in that answered with it anyway would quietly break the one-voice
    // rule the whole loop exists to enforce.
    if (!schema.schema.properties.action.enum.includes('talk')) {
      return {
        text: '',
        data: action(n % 2 ? 'emote' : 'do_nothing', { emotion: EMOTIONS[n % EMOTIONS.length] }),
        model,
      };
    }
    return {
      text: '',
      data: action('talk', {
        // Every seventh line is a long one, so the log's clipping and the
        // bubble's wrapping are both exercised by a dry run.
        speech: n % 7 === 0
          ? `Line ${n} from a stand-in model, and this one keeps going well past the point `
            + 'where a log panel would rather show an ellipsis, which is precisely why it is here.'
          : `Line ${n} from a stand-in model.`,
        notes: `Seen ${n} beats.`,
        // Half the talk beats carry a face, so both bubble layouts get drawn.
        emotion: n % 2 ? EMOTIONS[n % EMOTIONS.length] : null,
      }),
      model,
    };
  }

  if (schema?.name === 'competition_plan') {
    // Always hands out equipment, and hides the Shield whenever one is free, so
    // a dry run walks the whole item path including the prize.
    return {
      text: '',
      data: {
        title: `The Stand-in Trial ${n}`,
        plan: 'Everyone hauls the same load to the far post and back without letting it touch the grass.',
        hint: 'Bring your arms and your patience.',
        equipment: [
          { kind: 'rope', name: 'the long rope' },
          { kind: 'barrel', name: 'the water barrel' },
          { kind: 'lantern', name: 'the signal lantern' },
        ],
        done_when: 'The load is at the far post and nobody has let it touch the grass.',
        hide_shield: !/already carrying The Pond Shield/.test(prompt),
      },
      model,
    };
  }

  if (schema?.name === 'competition_check') {
    // Never finished unless a test asked for it (section 13 point 2), so the
    // competition runs its whole budget in every dry run and the call count of
    // the phase is a number rather than a guess. See `setFakeTaskDone`.
    const finished = taskDone?.(n) === true;
    return {
      text: '',
      data: {
        finished,
        because: finished
          ? `Stand-in verdict ${n}: the load is at the far post and it never touched the grass.`
          : `Stand-in verdict ${n}: the load is still halfway and nobody has hold of the far end.`,
      },
      model,
    };
  }

  if (schema?.name === 'competition_result') {
    // Cycles the three verdicts so a dry run walks all of them, and names one
    // real id plus one that does not exist — the validation against the living
    // cast has to be exercised, not just the happy path.
    const ids = [...prompt.matchAll(/^- .*\(id: ([^)]+)\)/gm)].map((m) => m[1]);
    const succeeded = ['yes', 'partly', 'no'][n % 3];
    return {
      text: '',
      data: {
        succeeded,
        headline: `A stand-in verdict ${n}: ${succeeded}.`,
        gold: succeeded === 'no' ? 0 : 3000 + n * 500,
        prize: succeeded === 'no' ? 'nothing at all' : 'gold for the pot',
        reason: 'They hauled it most of the way and then talked about it instead.',
        standouts: [...ids.slice(0, 1), 'nobody-by-that-name'],
      },
      model,
    };
  }

  if (schema?.name === 'host_turn') {
    return {
      text: '',
      data: { speech: `Stand-in host line ${n}.`, emotion: n % 3 === 0 ? 'smiling' : null },
      model,
    };
  }

  if (schema?.name === 'phase_title') {
    // Every third one runs long, so the clamp back to a first sentence (5.1) is
    // exercised by a dry run rather than only by a unit check.
    return {
      text: '',
      data: {
        line: n % 3 === 0
          ? `Stand-in title line ${n}. And then it goes on, and on, well past the point where `
            + 'a title card would rather have stopped, which is precisely why it is here.'
          : `Stand-in title line ${n}.`,
      },
      model,
    };
  }

  if (schema?.name === 'toad_selection') {
    const ids = [...prompt.matchAll(/\(id: (p?\w+)\)/g)].map((m) => m[1]);
    const want = Number((prompt.match(/exactly \*\*(\d+)\*\*/) ?? [])[1] ?? 2);
    return { text: '', data: { toads: ids.slice(0, want), reason: 'A stand-in pick.' }, model };
  }

  if (schema?.name === 'toad_reaction') {
    // Half of them wear a face, so both the caption and the badge paths get
    // walked by a dry run.
    return {
      text: '',
      data: {
        reaction: `Stand-in first night ${n}. So that is what the hand on my shoulder was.`,
        emotion: n % 2 ? EMOTIONS[n % EMOTIONS.length] : null,
      },
      model,
    };
  }

  if (schema?.name === 'round_table_vote' || schema?.name === 'toads_decision') {
    const ids = [...prompt.matchAll(/^- .*\(id: ([^)]+)\)/gm)].map((m) => m[1]);
    const target = ids.length ? ids[n % ids.length] : null;
    return { text: '', data: { target, reason: 'A stand-in reason.' }, model };
  }

  if (schema?.name === 'exit_statement') {
    // Alternate honest and dishonest exits so both branches get exercised.
    const truth = /\*\*(Frog|Toad)\*\*/.exec(prompt)?.[1] ?? 'Frog';
    const claim = n % 2 === 0 ? truth : (truth === 'Frog' ? 'Toad' : 'Frog');
    return { text: '', data: { claim, speech: 'Well. That is that.' }, model };
  }

  if (schema?.name === 'episode_cut') {
    // Keep the first two beats of the batch, so scenes are non-empty but selective.
    const ids = [...prompt.matchAll(/^(e\d+) \[/gm)].map((m) => m[1]).slice(0, 2);
    return {
      text: '',
      data: ids.length
        ? { scenes: [{ log_ids: ids, camera: 'wide', focus: [], caption: 'A stand-in cut.' }] }
        : { scenes: [] },
      model,
    };
  }

  // Molly and the competition plan are plain text.
  return { text: `Stand-in host line ${n}.`, data: null, model };
}

function action(kind, extra = {}) {
  return { action: kind, speech: null, to: null, target_room: null, item: null, emotion: null, notes: null, ...extra };
}
