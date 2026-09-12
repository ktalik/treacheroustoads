// The day log, and the per-player slices of it.
//
// One append-only list of entries is the whole truth (PROJECT.md 1.9). A
// player's personal log is that list filtered to the entries they were present
// for, which is why every entry carries its own audience: presence changes as
// players move, so it cannot be recomputed after the fact.
//
// Some rooms are invisible to players and exist only for the user watching:
// Molly's planning (1.18), the Video Editor's decisions (1.19), the raw LLM
// calls (1.21), the floor — who wanted to act this round (2.5) — and what a
// player says when they are asked how they feel (2.49).

/**
 * Where a player's own answer to "how do you feel, what do you think?" goes
 * (2.49).
 *
 * A room of its own rather than `mollys-mind` or `the-floor`: those are Molly's
 * planning and the floor's arithmetic, and an unguarded private answer is
 * neither. Being *invisible* is the whole safety argument for generating this
 * content at all — entries here have an empty audience by construction, so a
 * reflection can never reach another player's personal log or another player's
 * prompt. Two players' unedited thoughts about each other are the most
 * poisonous thing that could leak into a prompt in this codebase.
 */
export const THOUGHTS_ROOM = 'the-thoughts';

export const INVISIBLE_ROOMS = {
  'mollys-mind': "Molly's notebook",
  'editing-room': 'The editing room',
  'call-log': 'LLM calls',
  // Who wanted to act each round, and who got it (2.5). The urgencies are the
  // one thing that explains why a phase went the way it did, and no player may
  // ever see what anyone else claimed.
  'the-floor': 'Who acts next',
  [THOUGHTS_ROOM]: 'Inner thoughts',
};

export function isInvisible(roomId) {
  return roomId in INVISIBLE_ROOMS;
}

/**
 * How much a player's notebook may hold (section 15 point 1).
 *
 * **It is a budget, not a page size.** Since section 15 point 2 the notebook
 * survives the night, so what is in it has to serve a player for as long as
 * they are in the game — and the number is sized for roughly the **last five
 * days** at about a thousand characters a day. That is the whole of why it is
 * 5000 and not, say, 50000: a notebook that holds everything is a transcript,
 * and the point of writing notes is deciding what has stopped mattering.
 *
 * `setNotes` clamps to it silently, so `prompts/player-action.md` has to say all
 * three things in words — how much room there is, that it has to last, and that
 * whatever is left out is gone. The limit reaches that prompt as
 * `{{notesLimit}}` from this constant, so the prose cannot come to disagree with
 * the clamp.
 */
export const NOTES_LIMIT = 5000;

/**
 * A fresh day log.
 *
 * `notes` is the one thing a day does **not** start empty (section 15 point 2):
 * a new day opens with the notebooks the previous day ended on, so what a player
 * worked out on day 1 is still in front of them on day 4. It is copied in rather
 * than shared, because a log is mutable and two days must never write into one
 * notebook.
 *
 * @param {{notes?: Object<string, string>}} [seed]
 */
export function createLog({ notes = null } = {}) {
  return {
    entries: [],
    /** playerId -> roomId, as of now. */
    occupancy: {},
    /** playerId -> private notes string. */
    notes: { ...(notes ?? {}) },
    /** itemId -> the portable item, where it is and who has it (1.17). */
    items: {},
    step: 0,
    nextId: 1,
  };
}

/** Everyone currently in `roomId`. */
export function occupantsOf(log, roomId) {
  return Object.entries(log.occupancy)
    .filter(([, room]) => room === roomId)
    .map(([playerId]) => playerId);
}

export function place(log, playerId, roomId) {
  log.occupancy[playerId] = roomId;
}

/**
 * Appends an entry. The audience is captured now, from current occupancy, so a
 * later move cannot rewrite who heard it.
 *
 * `audience` may be given explicitly for something only one person witnessed —
 * finding The Pond Shield, which its holder may keep to themselves (PROJECT.md,
 * "Optional prizes"). Everything else takes the room.
 *
 * @param {object} entry
 * @param {string} entry.roomId
 * @param {'say'|'move'|'idle'|'emote'|'act'|'host'|'system'|'plan'|'edit'|'call'} entry.kind
 * @param {?string} entry.actorId
 * @param {string} entry.text
 * @param {?string} [entry.toId]        direct address; the room still hears it
 * @param {?string} [entry.emotion]     the face shown while this happened (1.16)
 * @param {?string[]} [entry.objectIds] walls, furniture or items this refers to (1.15, 1.17)
 * @param {?string[]} [entry.audience]  override: exactly who witnessed it
 * @param {?object} [entry.detail]      expandable payload (1.21, 1.22)
 */
export function append(log, entry) {
  const record = {
    id: `e${log.nextId++}`,
    step: log.step,
    time: entry.time ?? null,
    phaseId: entry.phaseId ?? null,
    roomId: entry.roomId,
    kind: entry.kind,
    actorId: entry.actorId ?? null,
    actorName: entry.actorName ?? null,
    toId: entry.toId ?? null,
    emotion: entry.emotion ?? null,
    objectIds: entry.objectIds ?? [],
    text: entry.text,
    detail: entry.detail ?? null,
    // Invisible rooms have no audience: no player ever learns what is in them.
    audience: isInvisible(entry.roomId)
      ? []
      : (entry.audience ?? occupantsOf(log, entry.roomId)),
  };
  log.entries.push(record);
  return record;
}

// --- portable items (1.17) ---------------------------------------------------
// Item state lives on the log because it is one day's worth of who is holding
// what — the same kind of state as occupancy and private notes, and it has to
// travel with them into the checkpoint that lets a run resume.

/** Puts a fresh set of items on the floor of a room. */
export function seedItems(log, items) {
  for (const item of items) log.items[item.id] = { ...item };
  return items;
}

export function getItem(log, itemId) {
  return log.items?.[itemId] ?? null;
}

/** Everything lying in a room, plus everything carried by someone in it. */
export function itemsIn(log, roomId) {
  return Object.values(log.items ?? {}).filter((item) => {
    if (item.holderId) return log.occupancy[item.holderId] === roomId;
    return item.roomId === roomId;
  });
}

/** What is lying loose in a room — the only things that can be picked up. */
export function loose(log, roomId) {
  return Object.values(log.items ?? {}).filter((item) => !item.holderId && item.roomId === roomId);
}

export function carriedBy(log, playerId) {
  return Object.values(log.items ?? {}).filter((item) => item.holderId === playerId);
}

export function takeItem(log, itemId, playerId) {
  const item = getItem(log, itemId);
  if (!item) return null;
  item.holderId = playerId;
  item.roomId = log.occupancy[playerId] ?? item.roomId;
  return item;
}

export function dropItem(log, itemId, roomId) {
  const item = getItem(log, itemId);
  if (!item) return null;
  item.holderId = null;
  item.roomId = roomId;
  return item;
}

/**
 * What one player has seen today: entries from the rooms they were in, in
 * order. Never includes invisible rooms, and never anyone's private notes.
 */
export function personalLog(log, playerId) {
  return log.entries.filter((entry) => entry.audience.includes(playerId));
}

/** Everything the user may watch — i.e. not the debug call log. */
export function visibleLog(log, { includeInvisible = true } = {}) {
  return log.entries.filter((entry) => includeInvisible || !isInvisible(entry.roomId));
}

export function entriesInRoom(log, roomId) {
  return log.entries.filter((entry) => entry.roomId === roomId);
}

/**
 * Molly's own record (PROJECT.md 1.20): her private planning plus everything
 * she has said out loud. One definition, used by every prompt she is given —
 * before this each call site filtered the log for itself and one forgot to.
 */
export function hostLog(log) {
  return log.entries.filter((entry) => entry.roomId === 'mollys-mind' || entry.kind === 'host');
}

/** The Video Editor's own record (1.20): the cuts they have already made today. */
export function editorLog(log) {
  return log.entries.filter((entry) => entry.roomId === 'editing-room');
}

export function setNotes(log, playerId, text) {
  log.notes[playerId] = String(text ?? '').slice(0, NOTES_LIMIT);
  return log.notes[playerId];
}

export function getNotes(log, playerId) {
  return log.notes[playerId] ?? '';
}

/** Renders entries as the transcript a model reads. */
export function formatForPrompt(entries, { names }) {
  if (!entries.length) return '_Nothing has happened yet._';
  return entries
    .map((entry) => {
      const who = entry.actorName ?? names[entry.actorId] ?? 'Someone';
      // A face nobody can read back is not information: emotions go into the
      // transcript other models are shown, not just onto the screen (1.16).
      const face = entry.emotion ? ` [${entry.emotion}]` : '';
      switch (entry.kind) {
        case 'say': {
          const to = entry.toId ? ` (to ${names[entry.toId] ?? 'someone'})` : '';
          return `${entry.time ?? ''} ${who}${to}${face}: "${entry.text}"`.trim();
        }
        case 'host':
          return `${entry.time ?? ''} Molly${face}: "${entry.text}"`.trim();
        case 'move':
        case 'idle':
        case 'emote':
        case 'act':
        case 'system':
          return `${entry.time ?? ''} [${entry.text}]`.trim();
        default:
          return `${entry.time ?? ''} ${entry.text}`.trim();
      }
    })
    .join('\n');
}
