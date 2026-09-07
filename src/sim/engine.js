// Runs a day, one simulation step at a time (PROJECT.md 1.7 and 1.9).
//
// `runDay` is an async generator so the UI owns the pacing: it can pull one
// step, one phase, or drain to the end, and it can stop between pulls. Every
// pull yields what just happened, which is what lets generation and playback
// run in parallel (1.3).

import { append, place, occupantsOf, setNotes, isInvisible } from './logs.js';
import { getLocation, boatRooms } from '../world/locations.js';
import { phasesForDay } from '../schedule.js';
import { normalizeEmotion, emotionLine } from '../emotions.js';
import { applyToadsChoice, remove, winner, livingPlayers, livingToads, hasEditor, TOAD } from './rules.js';
import { runToadSelection, runRoundTable, runToadsMeeting } from './ceremonies.js';

export const DEFAULT_STEPS_PER_PHASE = 2;

/** The rooms a phase runs in, and who starts where. */
export function roomsForPhase(phase, players) {
  if (phase.rooms === 'boats') {
    return boatRooms(players).map((boat) => ({
      id: boat.id,
      name: boat.name,
      locationId: 'the-river',
      locationName: getLocation('the-river').name,
      players: boat.players,
      // Nobody swaps boats mid-river (1.9).
      sealed: true,
    }));
  }

  const ids = Array.isArray(phase.rooms) ? phase.rooms : [phase.location];
  const rooms = ids.map((id) => {
    const location = getLocation(id);
    return { id, name: location.name, locationId: id, locationName: location.name, players: [], sealed: false };
  });
  // Everyone starts in the phase's main room; they may wander from there.
  // The Toads Meeting is the exception: the Frogs have gone to the hotel.
  rooms[0].players = phase.id === 'toads-meeting'
    ? players.filter((player) => player.role === 'Toad')
    : [...players];
  return rooms;
}

function shuffle(items, seed) {
  // Deterministic order per step so a re-run of the same day is reproducible.
  const out = [...items];
  let state = seed;
  for (let i = out.length - 1; i > 0; i -= 1) {
    state = (state * 1103515245 + 12345) & 0x7fffffff;
    const j = state % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * @param {object} options
 * @param {object} options.season
 * @param {object} options.day
 * @param {object} options.log       from createLog()
 * @param {object} options.agents    from createAgents()
 * @param {number} [options.stepsPerPhase]
 * @param {?AbortSignal} [options.signal]
 * @yields {{type: 'phase'|'entry'|'scenes'|'done', ...}}
 */
export async function* runDay({ season, day, log, agents, stepsPerPhase = DEFAULT_STEPS_PER_PHASE, signal = null }) {
  const phases = phasesForDay(day.number);
  const roleOf = (player) => (player.role === TOAD ? TOAD : 'Frog');

  const emitted = new Set();
  /** Everything appended since we last handed the batch to the editor. */
  let pending = [];

  function abortIfNeeded() {
    if (signal?.aborted) throw new DOMException('Generation stopped', 'AbortError');
  }

  /** Yields any entries appended since the last drain. */
  function* drainEntries() {
    for (const entry of log.entries) {
      if (emitted.has(entry.id)) continue;
      emitted.add(entry.id);
      if (!isInvisible(entry.roomId)) pending.push(entry);
      yield { type: 'entry', entry };
    }
  }

  for (const phase of phases) {
    abortIfNeeded();
    // Recomputed every phase: the Round Table and the night both remove people.
    const alive = livingPlayers(season);
    const rooms = roomsForPhase(phase, alive);

    // Put everyone where the phase says they are (1.4).
    log.occupancy = {};
    for (const room of rooms) for (const player of room.players) place(log, player.id, room.id);
    if (phase.host !== false) place(log, 'molly', rooms[0].id);

    yield { type: 'phase', phase, rooms };

    append(log, {
      roomId: rooms[0].id,
      kind: 'system',
      phaseId: phase.id,
      time: phase.time,
      text: `${phase.time} — ${phase.title}, ${rooms[0].locationName}`,
    });
    yield* drainEntries();

    // Whoever the Toads sealed last night leaves before the day starts.
    if (phase.id === 'molly-greeting' && day.overnight?.targetId) {
      const outcome = applyToadsChoice(season, day.overnight.targetId);
      if (outcome.shielded) {
        append(log, {
          roomId: rooms[0].id, kind: 'system', phaseId: phase.id, time: phase.time,
          text: `${agents.names[outcome.target.id]} produced The Pond Shield and stays in the castle.`,
        });
      } else if (outcome.removedId) {
        const gone = remove(season, outcome.removedId, { day: day.number, reason: 'toads' });
        append(log, {
          roomId: rooms[0].id, kind: 'system', phaseId: phase.id, time: phase.time,
          text: `${agents.names[gone.id]} was taken by the Toads in the night and has left the castle.`,
        });
        delete log.occupancy[gone.id];
        for (const room of rooms) room.players = room.players.filter((p) => p.id !== gone.id);
      }
      yield* drainEntries();
    }

    // Molly plans the day's competition where no player can hear (1.18).
    if (phase.id === 'molly-greeting' || phase.id === 'molly-introduction') {
      abortIfNeeded();
      const idea = await agents.competitionIdea({ phase, pastCompetitions: season.pastCompetitions ?? [] });
      append(log, {
        roomId: 'mollys-mind',
        kind: 'plan',
        actorName: 'Molly',
        phaseId: phase.id,
        time: phase.time,
        text: idea,
      });
      yield* drainEntries();
    }

    // Day 1 in the boats: everyone chooses a name and a profession (1.13).
    if (phase.rooms === 'boats') {
      for (const room of rooms) {
        for (const player of room.players) {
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

    // Molly hosts the phases she attends.
    if (phase.host !== false && HOST_TASKS[phase.id]) {
      abortIfNeeded();
      const said = await agents.mollyTurn({
        roomId: rooms[0].id,
        roomName: rooms[0].name,
        phase,
        task: HOST_TASKS[phase.id],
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

    // The step loop. Rooms run concurrently; within a room players speak in
    // turn so each hears the one before (1.6).
    for (let step = 0; step < stepsPerPhase; step += 1) {
      abortIfNeeded();
      log.step += 1;

      await Promise.all(
        rooms.map(async (room) => {
          const present = occupantsOf(log, room.id)
            .map((id) => alive.find((player) => player.id === id))
            .filter(Boolean);

          for (const player of shuffle(present, log.step * 31 + roomSeed(room.id))) {
            abortIfNeeded();
            if (log.occupancy[player.id] !== room.id) continue; // moved away mid-step

            const reachable = room.sealed
              ? []
              : rooms.filter((other) => other.id !== room.id).map((other) => ({ id: other.id, name: other.name }));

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
            });

            applyAction({ log, phase, room, rooms, player, action, names: agents.names });
          }
        }),
      );

      yield* drainEntries();
    }

    // --- the moments that change who is still in the game ---

    if (phase.id === 'toad-selection') {
      yield* runToadSelection({ season, log, agents, phase, room: rooms[0], abortIfNeeded, drainEntries });
    } else if (phase.id === 'round-table') {
      yield* runRoundTable({ season, day, log, agents, phase, rooms, abortIfNeeded, drainEntries });
    } else if (phase.id === 'toads-meeting') {
      yield* runToadsMeeting({ season, day, log, agents, phase, room: rooms[0], abortIfNeeded, drainEntries });
    }

    // Hand the phase to the editor and let the player start showing it (1.7).
    if (pending.length) {
      abortIfNeeded();
      const batch = pending;
      pending = [];
      let scenes;
      if (hasEditor(season)) {
        const cut = await agents.cut({ batch, phase });
        scenes = toScenes({ cut, batch, phase, knownPlayerIds: new Set(season.players.map((p) => p.id)) });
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
      } else {
        // No editor: the episode is the day, uncut.
        scenes = passthroughScenes({ batch, phase });
        append(log, {
          roomId: 'editing-room',
          kind: 'edit',
          actorName: 'No editor',
          phaseId: phase.id,
          time: phase.time,
          text: `Uncut: all ${batch.length} beat(s) kept across ${scenes.length} shot(s).`,
        });
      }
      yield* drainEntries();
      yield { type: 'scenes', scenes, phase };
    }
  }

  yield { type: 'done', winner: winner(season) };
}

/** Stable numeric seed per room, so speaking order is reproducible. */
function roomSeed(roomId) {
  let hash = 0;
  for (const char of roomId) hash = (hash * 31 + char.charCodeAt(0)) & 0x7fffffff;
  return hash;
}

export const HOST_TASKS = {
  'molly-introduction':
    'Welcome everyone to the castle and set the game up. They have just stepped off the boats.',
  'molly-greeting':
    'Greet the group, reveal who was removed last night if anyone was, ask how they are feeling, '
    + 'and hint at today’s competition without naming it.',
  breakfast: 'Say good morning as people come down to eat.',
  competition: 'Announce the competition and explain the rules you planned this morning.',
  'round-table':
    'Open the Round Table. Invite them to start naming who they believe is a Toad, and remind them '
    + 'that anyone may stay silent.',
  'toad-selection':
    'Open the Round Table. Tell them that tonight there is no vote — something else happens instead — '
    + 'and let them talk among themselves before you ask for their eyes to close.',
};

/** Turns one action into log entries and occupancy changes. */
export function applyAction({ log, phase, room, rooms, player, action, names }) {
  const time = phase.time;
  // An emotion is both an action of its own and something that can ride along
  // with any other one (1.16) — people talk and look angry at the same time.
  // A model naming an emotion we cannot draw simply shows none.
  const emotion = normalizeEmotion(action?.emotion);
  const base = {
    roomId: room.id, phaseId: phase.id, time, actorId: player.id, actorName: names[player.id], emotion,
  };

  if (action?.notes) setNotes(log, player.id, action.notes);

  switch (action?.action) {
    case 'talk': {
      const speech = (action.speech ?? '').trim();
      if (!speech) return append(log, { ...base, kind: 'idle', text: `${names[player.id]} says nothing.` });
      const toId = action.to && action.to !== player.id && names[action.to] ? action.to : null;
      return append(log, { ...base, kind: 'say', toId, text: speech });
    }
    case 'move': {
      const target = rooms.find((candidate) => candidate.id === action.target_room);
      if (room.sealed || !target || target.id === room.id) {
        return append(log, { ...base, kind: 'idle', text: `${names[player.id]} stays put.` });
      }
      // The room they leave sees them go; the room they enter sees them arrive.
      append(log, { ...base, kind: 'move', text: `${names[player.id]} leaves for ${target.name}.` });
      place(log, player.id, target.id);
      return append(log, {
        ...base,
        roomId: target.id,
        kind: 'move',
        text: `${names[player.id]} arrives from ${room.name}.`,
      });
    }
    case 'emote': {
      // `emote` without a usable emotion is just a beat of silence.
      if (!emotion) return append(log, { ...base, kind: 'idle', text: `${names[player.id]} says nothing.` });
      return append(log, { ...base, kind: 'emote', text: emotionLine(names[player.id], emotion) });
    }
    default:
      return append(log, { ...base, kind: 'idle', text: `${names[player.id]} keeps quiet.` });
  }
}

/**
 * The episode when there is no Video Editor: every visible beat, in order.
 *
 * Consecutive beats are grouped by room, because a scene names the one room the
 * player stages — a phase that spans the hall and the quiet corner, or several
 * boats, has to become several shots or the camera would show the wrong room.
 */
export function passthroughScenes({ batch, phase }) {
  const scenes = [];
  for (const entry of batch) {
    const current = scenes.at(-1);
    if (current && current.roomId === entry.roomId) {
      current.logIds.push(entry.id);
      current.beats.push(toBeat(entry));
      continue;
    }
    scenes.push({
      id: `${phase.id}-r${scenes.length + 1}`,
      phaseId: phase.id,
      roomId: entry.roomId,
      camera: 'wide',
      focusIds: [],
      caption: phase.title,
      uncut: true,
      logIds: [entry.id],
      beats: [toBeat(entry)],
    });
  }
  return scenes;
}

function toBeat(entry) {
  return {
    id: entry.id,
    actorId: entry.actorId,
    actorName: entry.actorName,
    toId: entry.toId,
    emotion: entry.emotion ?? null,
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
