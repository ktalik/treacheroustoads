// Runs a day, one simulation step at a time (PROJECT.md 1.7 and 1.9).
//
// `runDay` is an async generator so the UI owns the pacing: it can pull one
// step, one phase, or drain to the end, and it can stop between pulls. Every
// pull yields what just happened, which is what lets generation and playback
// run in parallel (1.3).
//
// It also yields a `checkpoint` at the end of every phase. That is the unit a
// stopped run resumes from (1.10) — see `checkpoint.js`.

import {
  append, place, occupantsOf, setNotes, isInvisible,
  seedItems, getItem, itemsIn, loose, carriedBy, takeItem, dropItem,
} from './logs.js';
import { getLocation, boatRooms, objectsOf, wallsOf } from '../world/locations.js';
import { equipmentFor } from '../world/items.js';
import { phasesForDay } from '../schedule.js';
import { normalizeEmotion, emotionLine } from '../emotions.js';
import {
  applyToadsChoice, remove, winner, livingPlayers, livingToads, hasEditor,
  shieldHolder, awardShield, TOAD,
} from './rules.js';
import { snapshotDay } from './checkpoint.js';
import { runToadSelection, runRoundTable, runToadsMeeting } from './ceremonies.js';

export const DEFAULT_STEPS_PER_PHASE = 2;

/** The one phase where the field is covered in things to handle (1.17). */
export const ITEM_PHASE = 'competition';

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
 * @param {number} [options.startPhase]   resume: the first phase to run (1.10)
 * @param {number} [options.startScenes]  resume: scenes already in the episode
 * @param {?AbortSignal} [options.signal]
 * @yields {{type: 'phase'|'entry'|'scenes'|'checkpoint'|'done', ...}}
 */
export async function* runDay({
  season, day, log, agents, stepsPerPhase = DEFAULT_STEPS_PER_PHASE, signal = null,
  startPhase = 0, startScenes = 0,
}) {
  const phases = phasesForDay(day.number);
  const roleOf = (player) => (player.role === TOAD ? TOAD : 'Frog');

  // A resumed run must not re-announce what the last one already produced.
  const emitted = new Set(log.entries.map((entry) => entry.id));
  let sceneCount = startScenes;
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

  for (const [index, phase] of phases.entries()) {
    if (index < startPhase) continue;
    abortIfNeeded();
    // Recomputed every phase: the Round Table and the night both remove people.
    const alive = livingPlayers(season);
    const rooms = roomsForPhase(phase, alive);

    // Put everyone where the phase says they are (1.4).
    log.occupancy = {};
    for (const room of rooms) for (const player of room.players) place(log, player.id, room.id);
    if (phase.host !== false) place(log, 'molly', rooms[0].id);

    yield { type: 'phase', phase, rooms };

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
      },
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

    // The equipment goes out on the field, and the Shield goes into one of it.
    if (phase.id === ITEM_PHASE) {
      yield* layOutEquipment({ season, day, log, agents, phase, room: rooms[0], drainEntries });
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
        task: hostTaskFor(phase, day),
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
            const canUseItems = phase.id === ITEM_PHASE && itemsIn(log, room.id).length > 0;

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
              loose: canUseItems ? loose(log, room.id) : [],
              carrying: canUseItems ? carriedBy(log, player.id) : [],
              canUseItems,
            });

            applyAction({
              log, phase, room, rooms, player, action, names: agents.names,
              season, allowItems: canUseItems,
            });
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
      sceneCount += scenes.length;
      yield { type: 'scenes', scenes, phase };
    }

    // The phase is complete and everything it decided is on the record: this is
    // the point a stopped run comes back to (1.10). Yielded even for a phase
    // that produced no scenes, so "generate one phase" always lands on one.
    yield {
      type: 'checkpoint',
      phase,
      checkpoint: snapshotDay({ season, day, log, phaseIndex: index + 1, sceneCount }),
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

/**
 * The host task, with the morning's plan folded in where it matters: Molly
 * teases the competition at the greeting and explains it on the field, and both
 * lines should be about the game she actually invented.
 */
function hostTaskFor(phase, day) {
  const task = HOST_TASKS[phase.id];
  const plan = day.competition;
  if (!plan) return task;
  if (phase.id === 'molly-greeting' || phase.id === 'molly-introduction') {
    return plan.hint ? `${task}\n\nThe hint you settled on: "${plan.hint}"` : task;
  }
  if (phase.id === 'competition') {
    return `${task}\n\nToday's game is "${plan.title}". ${plan.plan}\n\n`
      + `On the field: ${plan.equipment.map((entry) => entry.name).join(', ')}.`;
  }
  return task;
}

/** Turns one action into log entries, occupancy changes and item moves. */
export function applyAction({ log, phase, room, rooms, player, action, names, season = null, allowItems = false }) {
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
      alsoSay({ log, base, action });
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
      alsoSay({ log, base, action });
      return entry;
    }
    case 'use': {
      const item = allowItems ? getItem(log, action.item) : null;
      const fixture = room.objects?.find((object) => object.id === action.item) ?? null;
      const target = item && (item.holderId === player.id || item.roomId === room.id) ? item : fixture;
      if (!target) return fumble(`${name} looks for something to work with, and finds nothing.`);
      const purpose = (action.speech ?? '').trim();
      const entry = append(log, {
        ...base,
        kind: 'act',
        objectIds: [target.id],
        text: purpose ? `${name} works with ${target.name}: ${purpose}` : `${name} works with ${target.name}.`,
      });
      if (item === target) revealShield({ log, season, phase, room, player, item, names });
      return entry;
    }

    default:
      return append(log, { ...base, kind: 'idle', text: `${name} keeps quiet.` });
  }
}

/** A line said while doing something, so a handled prop can still carry speech. */
function alsoSay({ log, base, action }) {
  const speech = (action?.speech ?? '').trim();
  if (speech) append(log, { ...base, kind: 'say', text: speech });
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
