// The fixed daily schedule from PROJECT.md. Both the simulation and the
// playback timeline hang off this: a day is always these phases, in order.

/** Phases of every day after the first. */
export const STANDARD_PHASES = [
  {
    id: 'breakfast',
    location: 'castle-hall',
    time: '08:00',
    title: 'Breakfast',
    summary: 'Casual group chat and individual conversations.',
  },
  {
    id: 'molly-greeting',
    location: 'castle-hall',
    time: '09:00',
    title: 'Molly greeting',
    summary:
      'Molly reveals who was removed last night, asks after everyone, and teases the day\u2019s competition without naming it.',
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
    time: '10:00',
    title: 'Competition',
    summary:
      'The day\u2019s main event: a collaborative field game testing teamwork, communication and persistence under stress.',
  },
  {
    id: 'afternoon',
    location: 'castle-hall',
    rooms: ['castle-hall', 'castle-nook'],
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
    time: '17:30',
    title: 'Evening',
    summary: 'Snacks, forums, and individual conversations across the Castle.',
  },
  {
    id: 'toads-meeting',
    location: 'secret-chamber',
    host: false,
    time: '19:00',
    title: 'The Toads Meeting',
    summary:
      'The Toads choose a Frog to remove and seal the decision in an envelope, revealed at the next breakfast.',
  },
];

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
  ...STANDARD_PHASES.slice(2, 5),
  {
    id: 'toad-selection',
    location: 'the-pond',
    time: '16:00',
    title: 'Round Table — the choosing',
    summary:
      'No vote on the first day. Everyone closes their eyes; Molly walks the table and touches the two or three '
      + 'who become Toads. Only they will ever know.',
  },
  STANDARD_PHASES[6],
  {
    id: 'toads-meeting',
    location: 'secret-chamber',
    host: false,
    time: '19:00',
    title: 'The Toads Meeting',
    summary:
      'The new Toads meet for the first time and seal their choice in an envelope, revealed at the next breakfast.',
  },
];

export function phasesForDay(dayNumber) {
  return dayNumber === 1 ? FIRST_DAY_PHASES : STANDARD_PHASES;
}
