// The fixed daily schedule from PROJECT.md. Both the simulation and the
// playback timeline hang off this: a day is always these phases, in order.

/** Phases of every day after the first. */
export const STANDARD_PHASES = [
  {
    // **The id says `molly-greeting` and the title says Breakfast, and that is
    // deliberate** (`PROJECT.md` 3.7). There used to be two phases here —
    // breakfast at 08:00 and Molly's greeting at 09:00 — and Molly said good
    // morning in both. Konrad's reading settles it: "the breakfast **is** the
    // same as molly greeting. Just the name is different, because the players
    // also eat the breakfast." So: one phase, at breakfast time, named for the
    // meal.
    //
    // The *greeting* is the phase that survived, and the id is not sentiment.
    // It is what the engine means by this phase: `phase.id === 'molly-greeting'`
    // is where Molly plans the competition out of earshot, where `hostTaskFor`
    // folds the tease into her turn, and where `estimateCalls` charges that
    // plan. Renaming it would have moved three silent behaviours for a label.
    // The title is what a viewer reads and the id is what the code means, and
    // here they are two true things about one meeting.
    id: 'molly-greeting',
    location: 'castle-hall',
    time: '08:00',
    title: 'Breakfast',
    // The day's first phase, so this is where the Toads' sealed envelope is
    // opened (3.1): "the decision is revealed the next day at breakfast".
    summary: 'Molly opens last night’s envelope over breakfast, asks after everyone, and teases '
      + 'the day\u2019s competition without naming it, while the table eats and talks.',
  },
  {
    id: 'morning-chats',
    location: 'castle-hall',
    rooms: ['castle-hall', 'castle-nook'],
    // Molly greets them and then leaves them to it until the competition.
    host: false,
    time: '09:15',
    title: 'Morning chats',
    summary: 'Occasional casual chats driven by random and personal factors.',
  },
  {
    id: 'competition',
    location: 'the-grounds',
    // Five times whatever the user configured — three when section 8 point 1
    // wrote this, and section 13 point 1 is the second half of the same
    // decision: "increase the amount of max beats of the Competition from 3
    // times the base value to 5 times the base value".
    //
    // It is one character here and it is the most expensive character in the
    // file: at ten players and ten actions a phase the competition went from 54
    // calls of day 1's 520 to 154 of 620 at three, and to 253 of 720 at five —
    // a third of the day on one phase. What makes that affordable is section 13
    // point 2, built first: Molly is asked once a round whether the task is
    // finished and the phase stops when it is, so five times the budget is a
    // **ceiling** on a field that runs as long as it needs to rather than a
    // field that always runs five times as long. Her own line to the room says
    // exactly that (point 3, `actionBudgetNote`).
    //
    // It is a field on the phase for the same reason `floor: false` is one: the
    // budget reaches the floor loop through **two** independent call sites —
    // `runDay` in `sim/engine.js` and `estimateCalls` in `sim/session.js` — and
    // a multiplication written at one of them is a silent disagreement about
    // money. Scaled in the engine alone, the dialog under-quotes the
    // competition by two thirds of a floor loop; scaled in the estimate alone,
    // it over-quotes it and the bracket stops meaning anything. `phaseActions`
    // below is the one multiplication there is, and both sites call it.
    actionScale: 5,
    time: '10:00',
    title: 'Competition',
    summary:
      'The day\u2019s main event: a collaborative field game testing teamwork, communication and persistence under stress.',
  },
  {
    // Molly comes back onto the field and says how it went (2.31). She hosts
    // it — she is the whole point of the phase — and the props are still lying
    // where the competition's epilogue left them (2.30), so the result is
    // announced over the equipment rather than in an empty field.
    id: 'competition-result',
    location: 'the-grounds',
    time: '11:30',
    title: 'The result',
    summary:
      'Molly returns to the field with the outcome of the competition, the prize, and who she noticed.',
  },
  {
    id: 'afternoon',
    location: 'castle-hall',
    rooms: ['castle-hall', 'castle-nook'],
    // The afternoon is the morning chats again, with new information (2.28).
    // Molly has nothing to host here — there is no `HOST_TASKS.afternoon` — so
    // without this she was placed in the hall and stood there silently for the
    // whole phase, listed as present in every player's prompt and drawn on the
    // stage. She hosts the competition and then leaves them to talk.
    host: false,
    time: '12:00',
    title: 'Afternoon',
    summary: 'Back at the Castle with fresh information and feelings.',
  },
  {
    id: 'round-table',
    location: 'the-pond',
    time: '16:00',
    title: 'Round Table',
    summary:
      'Open nominations, then a secret written vote revealed in order. The player with the most votes leaves and reveals their role.',
  },
  {
    id: 'evening',
    location: 'chimney-room',
    rooms: ['chimney-room', 'castle-nook'],
    host: false,
    // Not played on the day the Round Table hands the Toads the castle
    // (`PROJECT.md` section 21 point 3): the day ends at the table. See
    // `endsAtTheTable` below — a flag on the phase rather than an id tested in
    // the engine, because the engine, the estimate and the Regenerate dialog
    // all have to skip the same phases.
    endsAtTheTable: true,
    time: '17:30',
    title: 'Evening',
    summary: 'Snacks, forums, and individual conversations across the Castle.',
  },
  {
    id: 'toads-meeting',
    location: 'secret-chamber',
    host: false,
    // Nor this (section 21 point 3): once the vote has given the Toads the
    // castle there is nobody left for them to choose who could change it.
    endsAtTheTable: true,
    time: '19:00',
    title: 'The Toads Meeting',
    summary:
      'The Toads choose a Frog to remove and seal the decision in an envelope, revealed at the next breakfast.',
  },
  {
    // The ending screen (2.40). A phase rather than a line tacked onto the
    // Toads Meeting, for three reasons: phase behaviour belongs here and not
    // inline in a view; the meeting *returns early* when one side has already
    // won, which is exactly the day an ending matters most; and `uncutCut`
    // groups shots by room, so a phase in a room of its own is its own shot —
    // which is what "ending screen section" means in this codebase.
    //
    // `host: false` like every phase with no `HOST_TASKS` entry. Molly is the
    // only figure on it, but she is drawn by the animation itself, the way
    // `paintSealing` brings its own robed Molly into a room she does not
    // attend — not placed as an occupant, where she would be listed as present
    // in prompts that this phase never sends anyway.
    id: 'ending',
    location: 'the-spiral-stair',
    host: false,
    time: '20:00',
    // Not "The Endless Stair": that is the *location's* name, and the caption
    // prints the location and the phase one under the other. The phase is named
    // for what she is carrying up it, which is the thing the next morning opens.
    title: 'The Envelope',
    summary:
      'Molly climbs away with the sealed envelope, and the day closes.',
    // …except on the night that gives the Toads the castle (`PROJECT.md`
    // section 21 point 1), when there is no breakfast for the envelope to wait
    // for: it is opened here, in front of everyone still playing, and that needs
    // a room people can stand in — the stair has `anchors: null`. The Pond at
    // night, because the Round Table is where every name in the game has been
    // read out; its own location, pulled in, so the few players left are big
    // enough to read (see `locations.js`). Data on the phase for `floor:
    // false`'s reason: the engine reads it, and a view never has to know which
    // room the finale is in (it is on the shot, as `roomId`).
    finale: 'pond-at-night',
    // …and on the day the **Round Table's vote** gives the Toads the castle
    // (section 21 point 3), the same finale plays straight after the vote, with
    // the vote where the envelope was. The evening and the Toads Meeting are
    // not played (`endsAtTheTable` above), so this is still the day's last
    // phase, but it is not eight o'clock and there is no envelope: the room is
    // the Pond pulled in the same way under the name it has at four, and the
    // caption carries the vote's own time. `time` is the Round Table's, and
    // `tests/index.html` holds the two together.
    tableFinale: {
      room: 'pond-by-day',
      time: '16:00',
      title: 'The last count',
    },
  },
];

/**
 * The standard phases with these ids, in the order asked for.
 *
 * Day 1 used to reach into `STANDARD_PHASES` by index — `slice(2, 5)` and
 * `[6]` — which is a trap that springs silently. Inserting the result phase at
 * index 4 (2.31) turned that slice into "morning chats, competition, the
 * result" with the afternoon dropped, and `[6]` into a second Round Table
 * instead of the evening: day 1 would have voted twice and never had an
 * evening, with nothing red anywhere. Names cannot drift like that, and an id
 * that stops existing throws here rather than quietly yielding the wrong phase.
 */
function standard(...ids) {
  return ids.map((id) => {
    const phase = STANDARD_PHASES.find((candidate) => candidate.id === id);
    if (!phase) throw new Error(`schedule: there is no standard phase "${id}"`);
    return phase;
  });
}

/** Day 1 differs: arrival by boats, no breakfast, and the first Toads are chosen. */
export const FIRST_DAY_PHASES = [
  {
    id: 'arrival',
    location: 'the-river',
    rooms: 'boats',
    // Molly is at the castle, not in a boat (2.6). Without this she was placed
    // in the first boat: silent, but listed as a passenger in everyone's prompt
    // and standing on the stage, which is not the arrival the spec describes.
    host: false,
    time: '08:00',
    title: 'Arrival by boats',
    summary:
      'Players travel to the Castle in boats of five \u2014 the first chance to size each other up.',
  },
  {
    id: 'molly-introduction',
    location: 'castle-hall',
    time: '09:00',
    title: 'Molly\u2019s introduction',
    summary: 'Molly welcomes everyone and introduces the game. There is no breakfast today.',
  },
  ...standard('morning-chats', 'competition', 'competition-result', 'afternoon'),
  {
    // The Interview (`PROJECT.md` section 7 point 1) — **day 1 only**, between
    // the afternoon and the choosing, and the only phase in the game that is
    // not a floor loop.
    //
    // Two rooms, and the order of them is the phase. `rooms[0]` is where the
    // engine seats everybody and where it places Molly, so the phase *opens* in
    // the castle: she comes over to the players, invites them (her host task),
    // and only then walks through to her chamber. That is what the point asks
    // for in so many words — and the alternative, making the **afternoon**
    // `host: true` so she could invite them there, is bug 2.28 exactly: she
    // would stand in the afternoon for a whole phase, in every prompt sent from
    // it, with nothing to say.
    //
    // `floor: false` is the other half, and it is the first time this file has
    // said it. "The all-players Interview phase is not limited in beats" — the
    // shape of the phase is one scripted conversation per player and the only
    // budget in it is the three-speech rule, so `actionsPerPhase` does not
    // apply and the floor loop does not run. A floor loop here would also be
    // the single most expensive thing in the day, for a room whose whole
    // content is people waiting their turn.
    id: 'interview',
    location: 'castle-hall',
    rooms: ['castle-hall', 'mollys-chamber'],
    floor: false,
    // The preferences panel is up over this phase and the choosing (section 14
    // point 1: "permanently floating until the Round Table ends"). Data on the
    // phase for the reason `floor: false` and `actionScale` are — phase
    // behaviour belongs in this file, not in a view testing two ids — and read
    // only by `src/world/preferences.js`, through the same `phaseOf` lookup
    // 5.1's title card already uses.
    preferences: true,
    time: '14:00',
    title: 'The Interviews',
    summary:
      'Molly invites everyone through to her chamber, one at a time, for a short private chat '
      + 'about how the game is going.',
  },
  {
    id: 'toad-selection',
    location: 'the-pond',
    // …and it is gone by the evening: this is the Round Table it is up "until
    // the end of" (section 14 point 1). Day 1 takes no vote, so `toad-selection`
    // is day 1's Round Table and `round-table` is not on day 1's schedule at all.
    preferences: true,
    time: '16:00',
    title: 'Round Table — the choosing',
    summary:
      'No vote on the first day. Everyone closes their eyes; Molly walks the table and touches the two or three '
      + 'who become Toads. Only they will ever know.',
  },
  ...standard('evening'),
  {
    id: 'toads-meeting',
    location: 'secret-chamber',
    host: false,
    time: '19:00',
    title: 'The Toads Meeting',
    summary:
      'The new Toads meet for the first time and seal their choice in an envelope, revealed at the next breakfast.',
  },
  ...standard('ending'),
];

export function phasesForDay(dayNumber) {
  return dayNumber === 1 ? FIRST_DAY_PHASES : STANDARD_PHASES;
}

/**
 * The phases a day actually plays (section 21 point 3).
 *
 * `phasesForDay` stays the schedule — every day is those phases, in order, and
 * every index and id resolves against it. What changes is that a day whose
 * Round Table gives the Toads the castle **ends at the table**: the phases
 * flagged `endsAtTheTable` are not played, and the ending that follows is the
 * finale. Whether the table did that is game state, which this file cannot see,
 * so the caller says (`wonAtTheTable` in `rules.js` while a day is running,
 * `tableFinaleIn` on a finished day's log).
 *
 * @param {number} dayNumber
 * @param {boolean} endedAtTable
 */
export function playedPhases(dayNumber, endedAtTable = false) {
  const phases = phasesForDay(dayNumber);
  return endedAtTable ? phases.filter((phase) => !phase.endsAtTheTable) : phases;
}

/**
 * How many actions a phase's floor loop gets, for a configured `actionsPerPhase`
 * (section 8 point 1, then section 13 point 1).
 *
 * Almost every phase gets exactly what the user typed — `actionScale` is absent
 * everywhere but the competition, which gets **five** times it (three until
 * section 13 point 1). The scale is data on the phase and this is the only
 * place it is applied, so the engine and the estimate cannot come to disagree
 * about the size of the most expensive floor loop in the day. That the number
 * moved once and nothing but the field on the phase had to change is the whole
 * argument for its being here.
 *
 * **No cap and no rounding.** `actionsPerPhase` is an integer from a field with
 * `min=1 max=40`, so the product is an integer; 40 × 5 = 200 is a legal and
 * ruinous competition, and it is what somebody asked for by typing 40. The
 * generate dialog quotes the cost before a penny is spent, which is where a
 * number that large is supposed to be argued with — and since section 13
 * point 2 the competition can stop before it reaches the end of a budget that
 * size, which is the other half of why 200 is allowed to stand.
 *
 * A phase with `floor: false` — the Interviews — has no loop to buy anything
 * for, and this is not where that is decided: both callers test the flag
 * themselves, before they get here.
 */
export function phaseActions(phase, actionsPerPhase) {
  return actionsPerPhase * (phase?.actionScale ?? 1);
}
