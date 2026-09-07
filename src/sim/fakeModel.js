// A scripted stand-in for a real model, used by the tests and by the "dry run"
// generation mode. It answers the same schemas the real agents ask for, so the
// whole loop can be exercised without spending anything.
//
// It is not a simulation of play — the dialogue is filler. Its job is to prove
// the plumbing: rooms, turn order, personal logs, notes, moves and the cut.

import { EMOTIONS } from '../emotions.js';

const NAMES = ['Bramble', 'Cinder', 'Dill', 'Fennel', 'Gorse', 'Hazel', 'Juniper', 'Larkspur',
  'Marrow', 'Nettle', 'Onyx', 'Pike', 'Quill', 'Rush', 'Sorrel', 'Thistle'];
const PROFESSIONS = ['cartographer', 'lock keeper', 'baker', 'surveyor', 'ferryman', 'apiarist',
  'bell founder', 'archivist'];

let counter = 0;

export function resetFakeModel() {
  counter = 0;
}

/** Drop-in replacement for llm.chat with the same `{model, messages, schema}` shape. */
export async function fakeModel({ model, messages, schema }) {
  const prompt = messages.map((message) => message.content).join('\n');
  const n = counter++;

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

  if (schema?.name === 'player_action') {
    // Cycle through the four actions so every branch gets exercised.
    const mode = n % 5;
    if (mode === 4) return { text: '', data: action('emote', { emotion: EMOTIONS[n % EMOTIONS.length] }), model };
    if (mode === 3) return { text: '', data: action('do_nothing'), model };
    if (mode === 2 && /id: ([a-z-]+\d?)\)/.test(prompt) && !/you cannot move/.test(prompt)) {
      const target = prompt.match(/Only these are reachable: [^(]*\(id: ([^)]+)\)/);
      if (target) return { text: '', data: action('move', { target_room: target[1] }), model };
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

  if (schema?.name === 'host_turn') {
    return {
      text: '',
      data: { speech: `Stand-in host line ${n}.`, emotion: n % 3 === 0 ? 'smiling' : null },
      model,
    };
  }

  if (schema?.name === 'toad_selection') {
    const ids = [...prompt.matchAll(/\(id: (p?\w+)\)/g)].map((m) => m[1]);
    const want = Number((prompt.match(/exactly \*\*(\d+)\*\*/) ?? [])[1] ?? 2);
    return { text: '', data: { toads: ids.slice(0, want), reason: 'A stand-in pick.' }, model };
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
  return { action: kind, speech: null, to: null, target_room: null, emotion: null, notes: null, ...extra };
}
