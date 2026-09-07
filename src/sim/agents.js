// The four kinds of LLM call the simulation makes: a player taking a turn, a
// player introducing themselves, Molly hosting, and the Video Editor cutting.
//
// Every call is recorded in the invisible `call-log` room with a one-line
// summary and the full input/output in `detail` (PROJECT.md 1.21).

import { renderPrompt } from '../prompts.js';
import { append, editorLog, formatForPrompt, getNotes, hostLog, NOTES_LIMIT, occupantsOf } from './logs.js';
import { EMOTIONS } from '../emotions.js';

const EMOTION_FIELD = {
  type: ['string', 'null'],
  enum: [...EMOTIONS, null],
  description: 'The face you show, or null for nothing readable.',
};

const ACTION_SCHEMA = {
  name: 'player_action',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['action', 'speech', 'to', 'target_room', 'emotion', 'notes'],
    properties: {
      action: { type: 'string', enum: ['talk', 'move', 'emote', 'do_nothing'] },
      speech: { type: ['string', 'null'], description: 'What you say aloud, if talking.' },
      to: { type: ['string', 'null'], description: 'Player id you address directly, or null for the room.' },
      target_room: { type: ['string', 'null'], description: 'Room id to move to, if moving.' },
      emotion: EMOTION_FIELD,
      notes: { type: ['string', 'null'], description: 'Your replacement private notes, or null to keep them.' },
    },
  },
};

const HOST_TURN_SCHEMA = {
  name: 'host_turn',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['speech', 'emotion'],
    properties: {
      speech: { type: 'string', description: 'What Molly says aloud.' },
      emotion: EMOTION_FIELD,
    },
  },
};

const INTRODUCTION_SCHEMA = {
  name: 'player_introduction',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['name', 'profession', 'speech'],
    properties: {
      name: { type: 'string', description: 'The name you choose for yourself.' },
      profession: { type: 'string', description: 'What you did before you came here.' },
      speech: { type: 'string', description: 'How you introduce yourself, aloud.' },
    },
  },
};

const EPISODE_SCHEMA = {
  name: 'episode_cut',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['scenes'],
    properties: {
      scenes: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['log_ids', 'camera', 'focus', 'caption'],
          properties: {
            log_ids: { type: 'array', items: { type: 'string' } },
            camera: { type: 'string', enum: ['wide', 'two-shot', 'close'] },
            focus: { type: 'array', items: { type: 'string' }, description: 'Player ids the camera is on.' },
            caption: { type: 'string' },
          },
        },
      },
    },
  },
};

const VOTE_SCHEMA = {
  name: 'round_table_vote',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['target', 'reason'],
    properties: {
      target: { type: 'string', description: 'Player id you are voting for.' },
      reason: { type: 'string', description: 'The line you say when your vote is read out.' },
    },
  },
};

const CHOOSE_TOADS_SCHEMA = {
  name: 'toad_selection',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['toads', 'reason'],
    properties: {
      toads: { type: 'array', items: { type: 'string' }, description: 'Player ids to make Toads.' },
      reason: { type: 'string' },
    },
  },
};

const EXIT_SCHEMA = {
  name: 'exit_statement',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['claim', 'speech'],
    properties: {
      claim: { type: 'string', enum: ['Frog', 'Toad'] },
      speech: { type: 'string' },
    },
  },
};

const TOADS_DECISION_SCHEMA = {
  name: 'toads_decision',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['target', 'reason'],
    properties: {
      target: { type: 'string', description: 'Player id of the Frog to remove.' },
      reason: { type: 'string' },
    },
  },
};

const ROLE_BRIEFS = {
  Frog:
    '  You are faithful. You win by staying faithful and by never giving anyone reason to\n'
    + '  think otherwise. You do not know who the Toads are.',
  Toad:
    '  You are deceptive. You win by surviving while the others believe you are a Frog.\n'
    + '  You know who the other Toads are, and you must never let that show.',
};

/**
 * @param {object} options
 * @param {object} options.season
 * @param {object} options.log
 * @param {function} options.callModel  ({model, messages, schema}) => {text, data}
 */
export function createAgents({ season, log, callModel }) {
  const names = {};
  for (const player of season.players) names[player.id] = player.name ?? `Player ${player.seat}`;

  function refreshNames() {
    for (const player of season.players) names[player.id] = player.name ?? `Player ${player.seat}`;
    names.molly = 'Molly';
  }
  refreshNames();

  /** One model call, recorded in the debug room whether it succeeds or not. */
  async function call({ who, model, prompt, schema, phase, purpose }) {
    const messages = [{ role: 'user', content: prompt }];
    const startedAt = Date.now();
    try {
      const result = await callModel({ model, messages, schema });
      append(log, {
        roomId: 'call-log',
        kind: 'call',
        actorId: null,
        actorName: who,
        phaseId: phase?.id ?? null,
        time: phase?.time ?? null,
        text: `${who} → ${model} (${purpose}, ${Date.now() - startedAt}ms)`,
        detail: { model, purpose, prompt, response: result.text, data: result.data, usage: result.usage ?? null },
      });
      return result;
    } catch (err) {
      append(log, {
        roomId: 'call-log',
        kind: 'call',
        actorName: who,
        phaseId: phase?.id ?? null,
        time: phase?.time ?? null,
        text: `${who} → ${model} FAILED: ${err.message}`,
        detail: { model, purpose, prompt, error: err.message },
      });
      throw err;
    }
  }

  function peersIn(roomId, exceptId) {
    const ids = occupantsOf(log, roomId).filter((id) => id !== exceptId);
    if (!ids.length) return 'nobody else';
    return ids.map((id) => `${names[id]} (id: ${id})`).join(', ');
  }

  return {
    names,
    refreshNames,

    /** Day 1, in the boats: the player picks their own name and profession (1.13). */
    async introduce({ player, roomId, phase, takenNames }) {
      const prompt = await renderPrompt('player-introduction', {
        roomPeers: peersIn(roomId, player.id),
        takenNames: takenNames.length
          ? `Names already taken in this game, do not reuse them: ${takenNames.join(', ')}.`
          : '',
      });
      const { data } = await call({
        who: `Player ${player.seat}`,
        model: player.modelId,
        prompt,
        schema: INTRODUCTION_SCHEMA,
        phase,
        purpose: 'introduction',
      });
      return data;
    },

    async playerTurn({ player, roomId, roomName, locationName, phase, reachableRooms, role, fellowToads = [] }) {
      const entries = log.entries.filter((entry) => entry.audience.includes(player.id));
      const prompt = await renderPrompt('player-action', {
        playerName: names[player.id],
        professionClause: player.profession ? `, ${player.profession}` : '',
        role,
        roleBrief: (ROLE_BRIEFS[role] ?? '')
          + (role === 'Toad' && fellowToads.length
            ? `\n  The other Toads are: ${fellowToads.map((p) => names[p.id]).join(', ')}.`
            : ''),
        time: phase.time,
        phaseTitle: phase.title,
        roomName,
        locationName,
        roomPeers: peersIn(roomId, player.id),
        movementNote: reachableRooms.length
          ? ''
          : '- You cannot leave this room right now.',
        personalLog: formatForPrompt(entries, { names }),
        notes: getNotes(log, player.id) || '_You have not written anything down yet._',
        reachableRooms: reachableRooms.length
          ? reachableRooms.map((room) => `${room.name} (id: ${room.id})`).join(', ')
          : 'none — you cannot move',
        notesLimit: NOTES_LIMIT,
      });

      const { data } = await call({
        who: names[player.id],
        model: player.modelId,
        prompt,
        schema: ACTION_SCHEMA,
        phase,
        purpose: 'turn',
      });
      return data;
    },

    /** Molly walks the table and touches the Toads (1.23). */
    async chooseToads({ phase, candidates, toadCount }) {
      const prompt = await renderPrompt('molly-choose-toads', {
        toadCount,
        roster: candidates.map((p) => `- ${names[p.id]} (id: ${p.id})${p.profession ? `, ${p.profession}` : ''}`).join('\n'),
        hostLog: formatForPrompt(hostLog(log), { names }),
      });
      const { data } = await call({
        who: 'Molly', model: season.molly.modelId, prompt,
        schema: CHOOSE_TOADS_SCHEMA, phase, purpose: 'choose toads',
      });
      return data;
    },

    /** One secret vote at the Round Table. */
    async vote({ player, phase, candidates, role, tableLog }) {
      const prompt = await renderPrompt('round-table-vote', {
        playerName: names[player.id],
        professionClause: player.profession ? `, ${player.profession}` : '',
        role,
        roleBrief: ROLE_BRIEFS[role] ?? '',
        candidates: candidates.map((p) => `- ${names[p.id]} (id: ${p.id})`).join('\n'),
        tableLog: formatForPrompt(tableLog, { names }),
        notes: getNotes(log, player.id) || '_Nothing written down._',
      });
      const { data } = await call({
        who: names[player.id], model: player.modelId, prompt,
        schema: VOTE_SCHEMA, phase, purpose: 'vote',
      });
      return data;
    },

    /** The departing player's last word — they may lie about their role. */
    async exitStatement({ player, phase, role }) {
      const prompt = await renderPrompt('exit-statement', { playerName: names[player.id], role });
      const { data } = await call({
        who: names[player.id], model: player.modelId, prompt,
        schema: EXIT_SCHEMA, phase, purpose: 'exit statement',
      });
      return data;
    },

    /** One Toad's pick at the nightly meeting. */
    async toadsDecision({ player, phase, fellowToads, candidates, chamberLog }) {
      const prompt = await renderPrompt('toads-decision', {
        playerName: names[player.id],
        fellowToads: fellowToads.length
          ? fellowToads.map((p) => `- ${names[p.id]} (id: ${p.id})`).join('\n')
          : '_You are the only Toad left._',
        candidates: candidates.map((p) => `- ${names[p.id]} (id: ${p.id})`).join('\n'),
        chamberLog: formatForPrompt(chamberLog, { names }),
        notes: getNotes(log, player.id) || '_Nothing written down._',
      });
      const { data } = await call({
        who: names[player.id], model: player.modelId, prompt,
        schema: TOADS_DECISION_SCHEMA, phase, purpose: 'toads decision',
      });
      return data;
    },

    async mollyTurn({ roomId, roomName, phase, task }) {
      const prompt = await renderPrompt('molly-turn', {
        time: phase.time,
        phaseTitle: phase.title,
        roomName,
        roomPeers: peersIn(roomId, 'molly'),
        hostLog: formatForPrompt(hostLog(log), { names }),
        task,
      });
      const { data, text } = await call({
        who: 'Molly',
        model: season.molly.modelId,
        prompt,
        schema: HOST_TURN_SCHEMA,
        phase,
        purpose: 'host',
      });
      return {
        speech: (data?.speech ?? text ?? '').trim(),
        emotion: data?.emotion ?? null,
      };
    },

    /** Molly's private planning, in a room no player can see (1.18). */
    async competitionIdea({ phase, pastCompetitions }) {
      const prompt = await renderPrompt('molly-competition-idea', {
        pastCompetitions: pastCompetitions.length
          ? pastCompetitions.map((c) => `- ${c}`).join('\n')
          : '_Nothing yet — this is the first._',
        hostLog: formatForPrompt(hostLog(log), { names }),
      });
      const { text } = await call({
        who: 'Molly',
        model: season.molly.modelId,
        prompt,
        phase,
        purpose: 'competition plan',
      });
      return text.trim();
    },

    /** The Video Editor picks what the audience sees (1.7). */
    async cut({ batch, phase }) {
      const editorEntries = editorLog(log);
      const prompt = await renderPrompt('video-editor', {
        editorLog: editorEntries.length
          ? editorEntries.map((entry) => `- ${entry.text}`).join('\n')
          : '_You have not cut anything yet today._',
        logBatch: batch
          .map((entry) => {
            const who = entry.actorName ?? names[entry.actorId] ?? 'system';
            const to = entry.toId ? ` (to ${names[entry.toId]})` : '';
            const face = entry.emotion ? ` [${entry.emotion}]` : '';
            return `${entry.id} [${entry.roomId}] ${who}${to}${face}: ${entry.text}`;
          })
          .join('\n'),
      });
      const { data } = await call({
        who: 'Video Editor',
        model: season.editor.modelId,
        prompt,
        schema: EPISODE_SCHEMA,
        phase,
        purpose: 'cut',
      });
      return data?.scenes ?? [];
    },
  };
}
