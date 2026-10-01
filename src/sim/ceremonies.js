// The three moments that change who is still in the game: Molly choosing the
// Toads, the Round Table vote, and the Toads' nightly pick.
//
// Each is an async generator with the same shape as the main loop, so the
// engine can hand control over and keep streaming entries to the player.

import { append, place, THOUGHTS_ROOM } from './logs.js';
import { normalizeEmotion } from '../emotions.js';
import {
  toadCountFor, tallyVotes, remove, livingPlayers, livingToads, livingFrogs, newToads, applyToadsChoice,
  TOAD, FROG,
} from './rules.js';

function pickRandom(items) {
  return items[Math.floor(Math.random() * items.length)];
}

/**
 * The rules, said once a season in Molly's own voice, immediately after the
 * choosing (`PROJECT.md` 5.4).
 *
 * **Authored, not asked for**, and for the same two reasons `endingText()`
 * (2.40) is: the point asks in so many words for "a static text that could be
 * repeated every episode, like hard rules", and a rule that came back slightly
 * different every season would not be one. The second reason is sharper. Molly
 * has just this second decided who the Toads are and she is the only person in
 * the castle who knows; a generated speech *here* is the worst place in the
 * whole game to be trusting a model not to say a name, because a schema
 * description is a request and this prompt would have the answer in it.
 *
 * Three things it must never do, and being a fixed string is what guarantees
 * all three:
 *
 * - **It names nobody.** No player, no id, no chosen name.
 * - **It gives no count.** "Two or three of you" is the point's own phrasing and
 *   it is a secrecy property, not a stylistic one: how many Toads there are is a
 *   fact about a nine-player cast versus a six-player one, and the room is not
 *   told which. `toadCountFor` knows; this text does not ask it.
 * - **It says what a removal is** (5.8, from the other side). The players' own
 *   briefs say it in `ROLE_BRIEFS`; this is the room being told the same thing
 *   out loud, once, by the host, on the night it starts mattering.
 *
 * One line per beat, because each is a bubble the karaoke reads out and a
 * paragraph of five rules is one very long line rather than a statement. That
 * also puts a ceiling on the whole thing: a beat lasts as long as its words
 * take and has no upper cap (2.8), so this is about a hundred words on purpose
 * — the point asks for "a short explanation", and the first draft ran to a
 * minute and a half of one frog talking.
 */
export const TOAD_RULES = [
  'Two or three of you are Toads now. I will not say which, and I will not say how many — '
  + 'that part is the game.',
  // Iteration 72, Konrad's ruling: the Toads must *outnumber* the Frogs, so a
  // tie is not the end. Said the same way in `WELCOME_RULES`.
  'Toads: you win by not being found. Pass for a Frog until there are more of you left '
  + 'than there are of them.',
  'Frogs: you win by voting the Toads out at this table, one name at a time, until none '
  + 'are left.',
  // Section 17: "their meeting at night" is now "the Toads Meeting, at seven",
  // so all three authored texts and the log's own announcement call the same
  // fixture the same thing. She has just this second chosen them, and it is
  // two hours away.
  'A name is read out and that player leaves the castle — this table in the afternoon, '
  + 'the Toads Meeting at seven in the evening.',
  'The first vote is tomorrow. Sleep well.',
];

/**
 * The rules, said to the room the moment they are all in it (section 8 pt 3).
 *
 * > "The players are told the rules too late… for the whole of day 1 (the
 * > arrival, the competition, the Round Table with no vote, the Interviews)
 * > nobody has been told how the game works. Tell them the rules at the start,
 * > when they arrive at the castle, so they play day 1 knowing what they are
 * > playing."
 *
 * **Where "at the castle" is.** Not the arrival: Molly is not in a boat (2.6,
 * `host: false`) and there is no room on the river where the whole cast is
 * together. `molly-introduction` at nine is the first moment the players and
 * the host are in one place, and it is the phase whose whole job is already
 * "welcomes everyone and introduces the game".
 *
 * **Authored, and 5.4's argument is reused whole**, plus one of its own.
 * `TOAD_RULES` is fixed text because a rule that came back different every
 * season would not be one; the same holds here, and half the value of stating
 * the rules is that every player of every season is told exactly the same
 * thing, so what they do with it is about them. Molly's own task still opens
 * the season in her own words — what is at stake, why they should want to play
 * — and that has been standing in for the rules all along, which is the bug.
 *
 * Four things it must not do, all of them guaranteed by being a string:
 *
 * - **It names nobody**, and at nine in the morning on day 1 there is nobody to
 *   name: roles are dealt that evening, so `player.role` is `undefined` for the
 *   whole cast while this is said. That is 2.50's property, a phase earlier.
 * - **It gives no count.** "Two or three of you" is `TOAD_RULES`' own phrasing
 *   and the same secrecy property: `toadCountFor` knows which, the room is not
 *   told, and a nine-player cast is told what a six-player one is told.
 * - **It says what a removal is, never what it is not** (5.8). Every one of
 *   these lines enters every player's personal log and therefore every later
 *   prompt of the day, and `tests/sim.html` asserts that **no violent word
 *   appears in any prompt of two whole generated days, with no exception list**
 *   — so one careless word here fails that check, which is the check working.
 * - **It does not contradict `TOAD_RULES`**, which is why the two live in one
 *   file. The overlap is deliberate and the difference is the moment: this is
 *   the game that is starting, that is the Toads having just been chosen.
 *
 * One line per beat, like `TOAD_RULES`, because each is a bubble the karaoke
 * reads out. Seven of them against the choosing's five: this has the shape of
 * the day to describe as well as the two win conditions.
 */
export const WELCOME_RULES = [
  'Now, the rules, so that nobody has to guess at them. Today every one of you is a Frog. '
  + 'This evening I will choose two or three of you to be Toads, and only they will ever '
  + 'know which.',
  'Toads win by passing for Frogs, and they go on until there are more of them left than '
  + 'there are Frogs. Frogs win by voting the Toads out, one name at a time, until there '
  + 'are none left.',
  'Every day has the same shape. A competition in the morning, which you play together and '
  + 'win together, and whatever it is worth goes into the prize.',
  'Then the Round Table in the afternoon. You talk for as long as you like, and then each '
  + 'of you writes one name down in private.',
  'The name with the most votes is read out, and that player tells the room what they were '
  + 'on their way to the door. I have the last word on that.',
  // Section 17. This said "every night the Toads meet on their own", which is a
  // habit; the point asks for a **scheduled** meeting with a name, and for the
  // departure to be placed before breakfast. Both are stated here as part of
  // the day's shape, beside the competition and the Round Table, which is where
  // a fixture belongs. No digit: `tests/index.html` holds every one of these
  // lines to none, so the hour is spelled out.
  'And every evening, at seven, there is the Toads Meeting. They go off on their own and '
  + 'settle on one Frog, that name goes into an envelope, and I open it at breakfast — by '
  + 'which time that player has packed and gone, before any of you are down.',
  'Either way it is a departure. You pack, you say goodbye, and you go home safe and well; '
  + 'what you lose is the game. Today is the one exception — no vote today, and the first '
  + 'one is tomorrow.',
];

// --- the Interviews (section 7 point 1) --------------------------------------
//
// Day 1, after the afternoon: Molly invites every player through to her chamber
// one at a time for a short chat, and may use what she hears when she chooses
// the Toads that evening.
//
// It is a ceremony rather than a floor loop because it is a **script**: the
// floor loop is for a room where anybody might speak, and this is two people
// taking turns in a fixed order. That also makes it the first phase in the game
// with no beat budget at all — see `floor: false` in `schedule.js`.

/**
 * The two questions, authored (and in that order).
 *
 * The point quotes both of them, and marks exactly one thing in the exchange as
 * a prompt: *"Molly may comment if she wants (prompt)"*. The questions are
 * therefore fixed text, the same way `TOAD_RULES` and `endingText()` are — and
 * for one of the same reasons: a question that came back slightly different for
 * every player would not be the same question asked of everybody, which is what
 * makes the answers worth comparing when she picks.
 *
 * It also makes the phase affordable. Asking a model for each question would
 * double the cost of the most expensive point in the file for two sentences
 * that are already written down in it.
 *
 * No spaced em dash: a `system` line carrying one reads as a phase header to
 * anything walking the log back (2.40). These are `host` lines and so are not
 * caught by that, but the rule is cheaper to keep than to remember.
 */
export const INTERVIEW_QUESTIONS = [
  'Sit down, make yourself comfortable. How do you like the game so far?',
  'Now the other thing I wanted to ask you. Do you think you want to be in the Toads team?',
];

/** "Only every player can speak up to three times." */
export const MAX_INTERVIEW_SPEECHES = 3;

/**
 * The three answers to that second question, as structured output (section 14
 * point 1).
 *
 * > "Every name is updated with players' interview answer — whether they are
 * > interested in joining the Toads team: 'wants to join', 'doesn't want to
 * > join', 'no preference'."
 *
 * A closed catalogue and a normaliser, which is `emotions.js`' shape exactly
 * and is here rather than there because these three words are the answer to
 * the authored question two lines above: the question and the vocabulary of
 * its answer belong in one place, and `agents.js` already imports this file
 * for `MAX_INTERVIEW_SPEECHES`.
 *
 * **Ids, not the words.** The words are what the panel prints and they are
 * Konrad's — "doesn't want to join" carries an apostrophe and a contraction
 * and will be reworded one day; an enum a model is asked to reproduce should
 * not move when the label does. `PREFERENCE_WORDS` is the one place they are
 * spelled, the way `boatName` is for a boat.
 *
 * **There is no null in it**, unlike `EMOTION_FIELD`, and that is the point's
 * own doing: "no preference" *is* one of the three answers, so a player who
 * does not mind has something to say rather than nothing. What is missing is a
 * different state — see `normalizePreference`.
 */
export const TOAD_PREFERENCES = ['wants', 'declines', 'none'];

/** How each of the three reads on screen. */
export const PREFERENCE_WORDS = {
  wants: 'wants to join',
  declines: "doesn't want to join",
  none: 'no preference',
};

/**
 * A model's answer, or **null**, which means "nothing usable" and is drawn as
 * *not answered yet* rather than as "no preference" (section 14 point 1).
 *
 * The two are genuinely different states and conflating them would be on
 * screen for the whole phase: the Interviews are sequential, so for most of it
 * most of the cast has not been in the room yet. A day 1 generated before this
 * iteration is the same state for everybody, for ever.
 *
 * A schema is a request rather than a guarantee — the same rule `normalizeEmotion`
 * and `normalizeIntent` exist for — so a value outside the enum lands here and
 * becomes null. That reads as "we were not told", which is true.
 */
export function normalizePreference(value) {
  if (typeof value !== 'string') return null;
  const id = value.trim().toLowerCase();
  return TOAD_PREFERENCES.includes(id) ? id : null;
}

/**
 * Which of her scripted questions a log line is, or **-1** for every other line
 * in the day (section 18 point 4).
 *
 * The field rides *every* answer of a visit, which is iteration 61's decision
 * and is kept: a field on one turn gives nothing for the first half of a visit,
 * nothing at all when that one call is the one that fails, and nothing on the
 * turn where the player is answering her comment. But a value collected from
 * the answer to "how do you like the game so far?" is a preference nobody has
 * been asked for yet, and that is what was on screen — so **asking and showing
 * are separated**, and this is what the showing half is gated on.
 *
 * It is an **exact match against the authored constant**, not a parse: `molly()`
 * appends the question as its own `text`, so the line either *is*
 * `INTERVIEW_QUESTIONS[n]` or is not one. That is the difference between this
 * and the thing `chart.js` was written to avoid — re-reading a *formatted*
 * sentence, where the format is the lie waiting to happen. Guarded on
 * `kind: 'host'` besides, because only she asks them.
 *
 * The reason it is a read of the log rather than a marker written beside the
 * value is backwards compatibility, and it is the whole argument: a marker
 * written at generation time answers nothing for a day already on disk (section
 * 3 bug 4's lesson), and three of Konrad's days were generated with the field
 * on every answer. Matching the question means those days show the right value
 * on the next reload with nothing regenerated.
 */
export function interviewQuestionIndex(text) {
  if (typeof text !== 'string') return -1;
  return INTERVIEW_QUESTIONS.indexOf(text);
}

/**
 * The question whose answer the preference is (section 18 point 4) — the last
 * one on the script, which is "Do you think you want to be in the Toads team?".
 *
 * Derived rather than written as 1, so inserting a third question in front of
 * it moves this with it. `INTERVIEW_QUESTIONS[0]` is the other half of the pair:
 * it is asked exactly once per visit and always first, so it is the **visit
 * boundary** a reader walking the log resets on.
 */
export const TOAD_QUESTION_INDEX = INTERVIEW_QUESTIONS.length - 1;

/**
 * Whether a visit is over — **one predicate with both of the point's clauses**,
 * and pure, so both can be checked as arithmetic.
 *
 * > "One player visit ends when nobody has anything else to say, or when player
 * > already spoke 3 times and answered 2 questions."
 *
 * The second clause is explicitly a conjunction and is written as one: three
 * speeches is not enough on its own, and neither is two answers.
 *
 * The first clause reads as a conjunction too, from the other side. "Nobody"
 * includes Molly, and while she still has a question she has not put, she has
 * something else to say — so a player with nothing to add after the first
 * question does not end the visit, they get asked the second one. That is the
 * only reading under which both questions are always asked, which the point
 * states as a flat fact ("Molly asks every player 2 questions").
 *
 * @param {object} state
 * @param {number} state.spoken    times the player has spoken in this room
 * @param {number} state.answered  questions of hers they have answered
 * @param {boolean} state.more     whether they have something else to say
 */
export function interviewOver({ spoken, answered, more, questions = INTERVIEW_QUESTIONS.length,
  maxSpeeches = MAX_INTERVIEW_SPEECHES }) {
  if (answered < questions) return false;
  if (spoken >= maxSpeeches) return true;
  return !more;
}

/**
 * Whether Molly gets her chance to say something back now, rather than going
 * straight on to her next question (section 10 point 1).
 *
 * > "The point 3. is problematic when Molly asks a question and player is not
 * > allowed to answer. Let them answer and then continue the Molly's second
 * > question."
 *
 * So a comment is answered, and this is the rule that keeps that bounded. Two
 * clauses, and the first one is the whole safety argument:
 *
 * - **A reply never earns a comment.** `interviewOver` returns false for as
 *   long as a question of hers is unasked — which is what makes "both questions
 *   are always asked" true rather than likely — so the three-speech cap cannot
 *   fire in that window. If every comment earned a reply *and* every reply
 *   earned a comment, a visit could chat for ever between question one and
 *   question two, bounded by nothing at all. One reply per comment, and then
 *   back to the script.
 * - **There has to be room for the reply and for the questions still to come.**
 *   A reply is a speech and it spends the cap, so `maxSpeeches` must be at
 *   least `questions + 1` for the shape to fit at all. Derived here rather than
 *   asserted somewhere, so tightening either constant suppresses the comment
 *   instead of quietly pushing a visit past its own cap. At the real numbers
 *   (three speeches, two questions) it is inert: 1 + 1 + 1 and 2 + 1 + 0 both
 *   land exactly on 3.
 *
 * @param {object} state
 * @param {number} state.spoken    times the player has spoken, counting the
 *   speech just made
 * @param {number} state.answered  questions of hers they have answered
 * @param {boolean} state.answeredQuestion  whether that speech was an answer to
 *   one of her questions, rather than a reply to her last comment
 */
export function mollyMayComment({ spoken, answered, answeredQuestion,
  questions = INTERVIEW_QUESTIONS.length, maxSpeeches = MAX_INTERVIEW_SPEECHES }) {
  if (!answeredQuestion) return false;
  return spoken + 1 + Math.max(0, questions - answered) <= maxSpeeches;
}

/**
 * What one visit costs in model calls, both ends of it (section 7 point 1,
 * re-derived for section 10 point 1).
 *
 * Derived from the script rather than written down as a pair of numbers, so
 * `estimateCalls` cannot drift from the loop below.
 *
 * - **The cheapest visit** answers each question once and no more: she gets her
 *   chance to comment after every answer but the last, which is the one that
 *   ends it. `questions + (questions - 1)`.
 * - **The dearest** spends the whole speech cap and takes every chance she has
 *   to comment — and there are exactly `questions` of those, because a comment
 *   is only ever offered after an answer to a question (`mollyMayComment`).
 *   `max(questions, maxSpeeches) + questions`.
 *
 * At the real constants that is **3..5**, which is what it was before section
 * 10 point 1: the reply the player now gets is paid for out of the three-speech
 * cap rather than added to it. The *derivation* had to change even though the
 * numbers did not — the old one was `2 * answers - 1`, "one comment before each
 * answer after the first", and a reply is now an answer with no comment before
 * it.
 *
 * The questions themselves are free, being authored.
 */
export function interviewCost({ questions = INTERVIEW_QUESTIONS.length,
  maxSpeeches = MAX_INTERVIEW_SPEECHES } = {}) {
  return {
    min: 2 * questions - 1,
    max: Math.max(questions, maxSpeeches) + questions,
  };
}

/**
 * The phase: the walk through to the chamber, then every living player in turn.
 *
 * **Privacy is the audience mechanism and nothing else.** `append` captures an
 * entry's audience from occupancy at the moment it is written, so a chamber
 * holding exactly Molly and one player writes entries only those two can ever
 * read — no explicit audience, no filter, nothing to forget. Move the player
 * in, interview them, move them out.
 *
 * The room *does* see who is called and in what order: one visible line per
 * player in the hall, which is the honest thing (they are sitting there
 * watching people go in) and is also what breaks the chamber's beats into one
 * shot per visit. Without it every interview of the day would be one shot in
 * one room, and `stageCast` unions a shot's audiences — so the whole cast would
 * be drawn round a table built for two.
 */
export async function* runInterviews({ season, log, agents, phase, rooms, abortIfNeeded, drainEntries }) {
  const hall = rooms[0];
  const chamber = rooms[1] ?? rooms[0];
  const players = livingPlayers(season);
  if (!players.length) return;

  // She has just invited them (her host turn); this is her leaving. Appended
  // before she moves, so the room she is walking out of is the room that hears
  // it.
  append(log, {
    roomId: hall.id, kind: 'system', phaseId: phase.id, time: phase.time,
    text: 'Molly goes through to her chamber and leaves the door on the latch.',
  });
  place(log, 'molly', chamber.id);
  yield* drainEntries();

  for (const player of players) {
    abortIfNeeded();
    append(log, {
      roomId: hall.id, kind: 'system', phaseId: phase.id, time: phase.time,
      text: `${agents.names[player.id]} is called through to the chamber.`,
    });
    place(log, player.id, chamber.id);
    yield* drainEntries();

    yield* runOneInterview({ log, agents, phase, room: chamber, player, abortIfNeeded, drainEntries });

    // Back to the others, and nothing is said about it — the next line the hall
    // hears is the next name being called.
    place(log, player.id, hall.id);
  }
}

/**
 * One visit: question, answer, maybe a word from her, **the answer to that**,
 * question, answer, and out (section 10 point 1).
 *
 * The comment used to be the last thing in the iteration, so the loop went
 * straight back to the top and her next scripted question came out on top of
 * it — and when the comment was itself a question, as it often is, nobody ever
 * answered it. `replying` is the whole of the fix: the turn after a comment is
 * the player answering *her*, with no question of her own attached to it.
 * `mollyMayComment` is what stops that becoming a conversation with no end.
 *
 * A failed answer ends that visit rather than the day — the same rule as a
 * failed reflection or a failed title line. An abort is the user pressing Stop
 * and is rethrown.
 */
async function* runOneInterview({ log, agents, phase, room, player, abortIfNeeded, drainEntries }) {
  const from = log.entries.length;
  /**
   * What has been said in here so far, this visit.
   *
   * **Narrowed to the room, not just to the slice**, and that is not tidiness:
   * every call the simulation makes writes a row into `call-log`, and a
   * call-log row's *text* names the model that served it. A bare
   * `log.entries.slice(from)` therefore carried a model id straight into the
   * next prompt of the same conversation — the one thing 2.32 says can never
   * happen, caught by `tests/sim.html`'s sentinel run the first time this
   * generated anything at all.
   */
  const chat = () => log.entries.slice(from).filter((entry) => entry.roomId === room.id);

  const molly = (text, emotion = null) => append(log, {
    roomId: room.id, kind: 'host', actorId: 'molly', actorName: 'Molly',
    phaseId: phase.id, time: phase.time, emotion, text,
  });

  let spoken = 0;
  let answered = 0;
  /** Her last comment, when this turn is the player answering it. */
  let replyTo = null;

  for (;;) {
    // A turn is either one of her scripted questions or the player's answer to
    // the comment she has just made — never both, which is what gives the
    // comment a turn of its own to be answered in.
    const question = !replyTo && answered < INTERVIEW_QUESTIONS.length
      ? INTERVIEW_QUESTIONS[answered]
      : null;
    if (question) {
      molly(question);
      yield* drainEntries();
    }

    abortIfNeeded();
    let answer = null;
    try {
      answer = await agents.interviewAnswer({
        player, phase, roomName: room.name, locationName: room.locationName,
        question, replyTo, chatLog: chat(), spoken,
      });
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      return;
    }
    const speech = (answer?.speech ?? '').trim();
    if (!speech) return;

    // Where they said they stand on being a Toad (section 14 point 1), in
    // `detail` and never in the text. `formatForPrompt` reads `entry.text`
    // alone, so a value here reaches no prompt and no personal log — and the
    // room it is written in holds exactly Molly and this player, so even the
    // *line* it rides is private. Molly is shown the transcript of this room
    // when she picks (`witnessedByMolly`), which is the text and nothing else:
    // she chooses from what she was told out loud, not from a field.
    //
    // Omitted rather than written as null when there is nothing usable, so
    // "not answered" stays the absence of a value rather than a value.
    const preference = normalizePreference(answer.toad_preference);
    append(log, {
      roomId: room.id, kind: 'say', actorId: player.id, actorName: agents.names[player.id],
      phaseId: phase.id, time: phase.time,
      emotion: normalizeEmotion(answer.emotion),
      text: speech,
      ...(preference ? { detail: { preference } } : {}),
    });
    spoken += 1;
    if (question) answered += 1;
    const answeredQuestion = Boolean(question);
    replyTo = null;
    yield* drainEntries();

    if (interviewOver({ spoken, answered, more: answer.more === true })) return;
    // A reply is answered and then she carries on with her script — so the next
    // turn is her next question, not another word from her.
    if (!mollyMayComment({ spoken, answered, answeredQuestion })) continue;

    // "Molly may comment if she wants (prompt)" — a model decision, not an
    // authored line, and the only free-form thing she says in this room.
    abortIfNeeded();
    let comment = null;
    try {
      comment = await agents.interviewComment({ player, phase, roomName: room.name, chatLog: chat() });
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      return;
    }
    if (comment?.comment) {
      molly(comment.comment, normalizeEmotion(comment.emotion));
      // Nothing is said back to silence, so a `null` comment leaves the loop
      // exactly where it was: on to her next question.
      replyTo = comment.comment;
      yield* drainEntries();
    }
  }
}

/**
 * Day 1 only: eyes closed, Molly walks the table and touches two or three
 * shoulders (PROJECT.md 1.23). No vote, and nobody leaves.
 */
export async function* runToadSelection({
  season, log, agents, phase, room, abortIfNeeded, drainEntries, interviews = [],
}) {
  abortIfNeeded();
  const candidates = livingPlayers(season);
  const toadCount = toadCountFor(candidates.length);

  append(log, {
    roomId: room.id, kind: 'host', actorId: 'molly', actorName: 'Molly',
    phaseId: phase.id, time: phase.time,
    text: 'Everyone close your eyes, please. No peeking — not tonight of all nights.',
    // The two markers the player draws the choosing from (2.36). They are
    // *flags*, never names: that the eyes are shut is public and the room can
    // see it; who gets touched inside that window is not, and stays in
    // `mollys-mind` where it always was.
    detail: { eyes: 'closed' },
  });
  yield* drainEntries();

  // "How do you feel, with Molly passing nearby?" (2.50), asked of everybody in
  // the dark before she has decided anything.
  //
  // **The position of this block in this function is the safety property.** It
  // sits between the eyes closing and `chooseToads` below, so at the instant
  // every one of these prompts is built `player.role` is `undefined` for the
  // whole cast: there is no role to leak into a prompt and none for a model to
  // reason about. It also matches the fiction — a Toad learns what they are
  // from the hand on their shoulder, and no hand has come down yet. Moving it
  // after the pick would compile, run, and quietly break the game.
  //
  // Nobody hears anybody's answer, so the round goes out in one `Promise.all`
  // like a round of the floor; a failed answer costs that frog their badge and
  // nothing else. Written into `the-thoughts`, which is invisible: only the
  // *emotion* is ever drawn (`src/world/choosing.js`), over their own head at
  // the moment she passes them on the first lap.
  yield* askHowTheyFeel({ season, log, agents, phase, room, abortIfNeeded, drainEntries });

  let chosen = [];
  try {
    const pick = await agents.chooseToads({ phase, candidates, toadCount, interviews });
    chosen = (pick?.toads ?? []).filter((id) => candidates.some((p) => p.id === id)).slice(0, toadCount);
    append(log, {
      roomId: 'mollys-mind', kind: 'plan', actorName: 'Molly', phaseId: phase.id, time: phase.time,
      text: `Touching ${chosen.map((id) => agents.names[id]).join(' and ')}. ${pick?.reason ?? ''}`.trim(),
    });
  } catch (err) {
    append(log, {
      roomId: 'mollys-mind', kind: 'plan', actorName: 'Molly', phaseId: phase.id, time: phase.time,
      text: `Could not choose deliberately (${err.message}); falling back to chance.`,
    });
  }

  // A short or malformed pick must never leave the game without Toads.
  const pool = candidates.filter((player) => !chosen.includes(player.id));
  while (chosen.length < toadCount && pool.length) {
    chosen.push(pool.splice(pool.indexOf(pickRandom(pool)), 1)[0].id);
  }

  for (const player of season.players) {
    player.role = chosen.includes(player.id) ? TOAD : FROG;
  }

  append(log, {
    roomId: 'mollys-mind', kind: 'plan', actorName: 'Molly', phaseId: phase.id, time: phase.time,
    text: `The Toads are ${chosen.map((id) => agents.names[id]).join(', ')}.`,
    detail: { toads: chosen },
  });
  for (const id of chosen) {
    append(log, {
      roomId: 'mollys-mind', kind: 'plan', actorName: 'Molly', phaseId: phase.id, time: phase.time,
      text: `A hand on ${agents.names[id]}'s shoulder.`,
      // Which frog the hand comes down on (2.36). Structured so the *stage* can
      // animate it, and written here — in the room with the empty audience — so
      // it can never be read by a player, put in a prompt, or reach a personal
      // log. The order is the order she walks past them; the animation places
      // each touch from where its frog is sitting, not from this list.
      detail: { touched: id },
    });
  }
  // The circuit itself, said out loud in the room (2.36).
  //
  // It is deliberately the **only** visible line the choosing adds, it names
  // nobody, and it comes *after* the touches are decided — so by the time the
  // player has this beat on screen, the hidden record it animates from is
  // already complete. Everyone's eyes are shut; a chair going back and feet on
  // stone is exactly what they would know about it.
  append(log, {
    roomId: room.id, kind: 'system', phaseId: phase.id, time: phase.time,
    text: 'A chair goes back. Molly walks slowly around the Round Table, once, and then again.',
    detail: { walk: 'round-table' },
  });
  append(log, {
    roomId: room.id, kind: 'host', actorId: 'molly', actorName: 'Molly',
    phaseId: phase.id, time: phase.time,
    text: 'Open your eyes. Some of you are not what you were a minute ago.',
    detail: { eyes: 'open' },
  });
  // The rules, said out loud to a room that can see her again (5.4).
  //
  // **After the eyes open, and that is not a detail.** `choosingFor` reads the
  // window between `eyes: 'closed'` and `eyes: 'open'` to decide which beat the
  // circuit plays across; a line inside it would be a beat Molly walks through
  // rather than a beat she speaks.
  for (const line of TOAD_RULES) {
    append(log, {
      roomId: room.id, kind: 'host', actorId: 'molly', actorName: 'Molly',
      phaseId: phase.id, time: phase.time,
      text: line,
      detail: { rules: 'toads' },
    });
  }
  yield* drainEntries();
  yield { type: 'roles', toads: chosen };
}

/**
 * The round of "how do you feel?" that the choosing's first lap is made of
 * (2.50).
 *
 * Its own generator so that the ordering rule above is a *statement* rather
 * than a comment buried in a long function: everything it does happens before
 * `agents.chooseToads` is called, and it takes no roles, no chosen list and no
 * candidates because there is nothing of the kind to take yet.
 *
 * One entry per answer, in cast order rather than in the order the models
 * happened to reply, so a re-run of the same day writes the same log. Each
 * carries `detail.thought.kind = 'passing'`, which is what tells `thoughts.js`
 * these are **not** cards — the point says "do not show popup" — and
 * `choosing.js` which face to draw over which frog.
 *
 * A failed answer is skipped, like a failed reflection: the day has never
 * stopped for a decoration. An abort is the user pressing Stop and is rethrown.
 */
async function* askHowTheyFeel({ season, log, agents, phase, room, abortIfNeeded, drainEntries }) {
  const asked = livingPlayers(season);
  if (!asked.length) return;
  abortIfNeeded();

  const answers = await Promise.all(asked.map(async (player) => {
    try {
      return await agents.passingFeeling({
        player, phase, roomName: room.name, locationName: room.locationName,
      });
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      return null;
    }
  }));

  for (const [at, player] of asked.entries()) {
    const answer = answers[at];
    if (!answer?.feeling) continue;
    // Validated here, once, like every other model answer: a face nobody draws
    // is a face the stage would look for and not find.
    const emotion = normalizeEmotion(answer.emotion);
    append(log, {
      roomId: THOUGHTS_ROOM,
      kind: 'plan',
      actorId: player.id,
      actorName: agents.names[player.id],
      phaseId: phase.id,
      time: phase.time,
      emotion,
      text: answer.feeling,
      detail: { thought: { playerId: player.id, kind: 'passing', emotion } },
    });
  }
  yield* drainEntries();
}

/**
 * From day 2: a secret vote, revealed in order, and the loser reveals their
 * role at the exit door — with Molly correcting them if they lie.
 */
export async function* runRoundTable({ season, day, log, agents, phase, rooms, abortIfNeeded, drainEntries }) {
  const room = rooms[0];
  const voters = livingPlayers(season);
  if (voters.length < 2) return;

  const tableLog = log.entries.filter((entry) => entry.phaseId === phase.id && entry.roomId === room.id);

  append(log, {
    roomId: room.id, kind: 'host', actorId: 'molly', actorName: 'Molly',
    phaseId: phase.id, time: phase.time,
    text: 'Thank you all. Take your papers and write down a name. Nobody looks at anyone else’s.',
  });
  yield* drainEntries();

  // Secret ballot: the papers go where no player can read them.
  const votes = [];
  for (const player of voters) {
    abortIfNeeded();
    const candidates = voters.filter((other) => other.id !== player.id);
    let ballot = null;
    try {
      ballot = await agents.vote({ player, phase, candidates, role: player.role ?? FROG, tableLog });
    } catch { /* a spoiled paper still counts as a vote */ }

    const targetId = candidates.some((candidate) => candidate.id === ballot?.target)
      ? ballot.target
      : pickRandom(candidates).id;
    votes.push({ voterId: player.id, targetId, reason: ballot?.reason ?? '' });

    append(log, {
      roomId: 'mollys-mind', kind: 'plan', actorName: 'Molly', phaseId: phase.id, time: phase.time,
      text: `${agents.names[player.id]} wrote ${agents.names[targetId]}.`,
    });
  }
  yield* drainEntries();

  // Revealed in order — this part the room hears.
  for (const vote of votes) {
    append(log, {
      roomId: room.id, kind: 'say', actorId: vote.voterId, actorName: agents.names[vote.voterId],
      toId: vote.targetId, phaseId: phase.id, time: phase.time,
      text: vote.reason ? `${agents.names[vote.targetId]}. ${vote.reason}` : `${agents.names[vote.targetId]}.`,
      detail: { vote: true, targetId: vote.targetId },
    });
    yield* drainEntries();
  }

  const { tally, leaders, decided } = tallyVotes(votes);
  let loserId = decided;
  if (!loserId) {
    // The spec does not cover a tie, so Molly settles it, out loud.
    loserId = pickRandom(leaders);
    append(log, {
      roomId: room.id, kind: 'host', actorId: 'molly', actorName: 'Molly',
      phaseId: phase.id, time: phase.time,
      text: `A tie between ${leaders.map((id) => agents.names[id]).join(' and ')}. `
        + `The Pond does not care for ties, so I will settle it: ${agents.names[loserId]}, to the door.`,
      detail: { tie: leaders, tally },
    });
  } else {
    append(log, {
      roomId: room.id, kind: 'host', actorId: 'molly', actorName: 'Molly',
      phaseId: phase.id, time: phase.time,
      text: `${agents.names[loserId]}, with ${tally[loserId]} votes. Please stand at the exit door.`,
      detail: { tally },
    });
  }
  yield* drainEntries();

  const loser = season.players.find((player) => player.id === loserId);
  const trueRole = loser.role ?? FROG;
  let statement = { claim: trueRole, speech: 'Nothing to say.' };
  try {
    statement = await agents.exitStatement({ player: loser, phase, role: trueRole });
  } catch { /* a silent exit is still an exit */ }

  append(log, {
    roomId: room.id, kind: 'say', actorId: loser.id, actorName: agents.names[loser.id],
    phaseId: phase.id, time: phase.time,
    text: `${statement.speech} I was a ${statement.claim}.`,
  });
  append(log, {
    roomId: room.id, kind: 'host', actorId: 'molly', actorName: 'Molly',
    phaseId: phase.id, time: phase.time,
    // Molly's word is final, and she corrects a departing liar (game rules).
    text: statement.claim === trueRole
      ? `That is true. ${agents.names[loser.id]} was a ${trueRole}.`
      : `That is not true. ${agents.names[loser.id]} was a ${trueRole}.`,
    detail: { claimed: statement.claim, actual: trueRole },
  });

  remove(season, loser.id, { day: day.number, reason: 'round-table' });
  delete log.occupancy[loser.id];
  for (const other of rooms) other.players = other.players.filter((player) => player.id !== loser.id);

  yield* drainEntries();
  yield { type: 'removal', playerId: loser.id, reason: 'round-table', role: trueRole };
}

/**
 * How the Toads Meeting **opens**, before a word of the discussion (2.37, 2.38).
 *
 * This is the phase's *opening*, not its epilogue, and that is the whole reason
 * it is a separate generator from `runToadsMeeting`. A ceremony runs after the
 * floor loop — which is right for the vote, the exit door and the sealed
 * envelope, all of which conclude something — and completely wrong here: point
 * 37 says "before the Toads Meeting begins", and a robed arrival appended in
 * the epilogue would have the figures file in *after* they had spent a whole
 * floor loop talking to each other.
 *
 * It therefore runs from `runDay`'s opening region, under the same
 * `resumingMidPhase` guard as Molly's plan and the competition equipment: a
 * mid-phase resume already has these lines on the record.
 */
export async function* runToadsArrival({ season, day, log, agents, phase, room, abortIfNeeded, drainEntries }) {
  const toads = livingToads(season);
  if (!toads.length) return;

  // The robed arrival. One line, and it is the whole content of the beat the
  // animation plays across: a `system` entry has no actor, so `bubbleKind`
  // gives it no speech bubble.
  //
  // It names nobody and it gives no count — a door and footsteps is exactly
  // what this room sounds like from outside it — and `detail.robes` is a flag,
  // never a list. `src/world/robes.js` reads it back and draws the rest; nothing
  // about the figures, the hoods or the reveal is written down anywhere.
  append(log, {
    roomId: room.id, kind: 'system', phaseId: phase.id, time: phase.time,
    text: 'The chamber door swings in. Hooded figures cross the stone, take their places at '
      + 'the table, and stand there a moment before the hoods go back.',
    detail: { robes: 'arrival' },
  });
  yield* drainEntries();

  // The first night in this room is not like the others (2.38). Asked before
  // anybody names anybody — the decision prompt asks for strategy, and a first
  // reaction is the thing that comes before one.
  const chamberLog = log.entries.filter((entry) => entry.roomId === room.id);
  for (const toad of newToads(season, day)) {
    abortIfNeeded();
    let reaction = null;
    try {
      reaction = await agents.toadReaction({
        player: toad,
        phase,
        fellowToads: toads.filter((other) => other.id !== toad.id),
        chamberLog,
      });
    } catch { /* a Toad with nothing to say still gets to vote */ }
    if (!reaction?.reaction) continue;

    append(log, {
      roomId: room.id, kind: 'say', actorId: toad.id, actorName: agents.names[toad.id],
      phaseId: phase.id, time: phase.time,
      text: reaction.reaction,
      emotion: normalizeEmotion(reaction.emotion),
    });
    yield* drainEntries();
  }
}

/** The Toads seal one Frog's name; Molly opens it at breakfast. */
export async function* runToadsMeeting({ season, day, log, agents, phase, room, abortIfNeeded, drainEntries }) {
  const toads = livingToads(season);
  const frogs = livingFrogs(season);
  if (!toads.length || !frogs.length) return;

  const chamberLog = log.entries.filter((entry) => entry.roomId === room.id);
  const picks = [];

  for (const toad of toads) {
    abortIfNeeded();
    let decision = null;
    try {
      decision = await agents.toadsDecision({
        player: toad,
        phase,
        fellowToads: toads.filter((other) => other.id !== toad.id),
        candidates: frogs,
        chamberLog,
      });
    } catch { /* fall through to a random pick */ }

    const targetId = frogs.some((frog) => frog.id === decision?.target)
      ? decision.target
      : pickRandom(frogs).id;
    picks.push({ voterId: toad.id, targetId });

    append(log, {
      roomId: room.id, kind: 'say', actorId: toad.id, actorName: agents.names[toad.id],
      phaseId: phase.id, time: phase.time,
      text: `${agents.names[targetId]}. ${decision?.reason ?? ''}`.trim(),
    });
    yield* drainEntries();
  }

  const { decided, leaders } = tallyVotes(picks);
  const targetId = decided ?? pickRandom(leaders);
  day.overnight = { targetId, decidedBy: picks.map((pick) => pick.voterId) };

  // The sealing (2.39). The marker rides on the entry this ceremony already
  // wrote rather than on a new one: `sealed` was always here — the chamber is
  // Toads-only, so the name in it is no new leak — and `sealing` is the flag
  // that says the beat is on camera. The text is longer than it was because it
  // now has to describe what the viewer is watching happen.
  append(log, {
    roomId: room.id, kind: 'system', phaseId: phase.id, time: phase.time,
    text: `The name ${agents.names[targetId]} is written on a sheet and folded into the `
      + 'envelope. Red wax, the candle, the seal. The Toads leave by the door and the '
      + 'envelope stays on the table, until Molly comes in for it.',
    detail: { sealed: targetId, sealing: true },
  });
  yield* drainEntries();
  yield { type: 'sealed', targetId };
}

/**
 * The steps of the season's last ending, in order (`PROJECT.md` section 21
 * point 1): Molly opens the envelope, the name is read, that player leaves, and
 * the Toads have the castle. One `system` line each, so the log reads as the
 * room being told, and one beat each, so the stage can hang one part of the
 * animation on each (`src/world/finale.js`).
 */
export const FINALE_STEPS = ['open', 'name', 'leave', 'end'];

/**
 * The same ending when the **Round Table's vote** gave the Toads the castle
 * (section 21 point 3, "similar to the point 1"): the vote is revealed where
 * the envelope was opened, and the other three steps are point 1's. The first
 * step has a name of its own rather than reusing `open` because the stage
 * draws something else on it (papers, not an envelope), and a step id that
 * meant two things would have to be told apart by a second field everywhere it
 * is read.
 */
export const TABLE_FINALE_STEPS = ['vote', 'name', 'leave', 'end'];

/** The steps of one finale, by what revealed the name. */
export function finaleSteps(by = 'envelope') {
  return by === 'table' ? TABLE_FINALE_STEPS : FINALE_STEPS;
}

/**
 * The Round Table's papers, as the room heard them read: who wrote whom, in
 * the order they were read, and whether Molly had to settle a tie.
 *
 * Read off the day's own log — the `detail.vote` lines `runRoundTable` wrote
 * and Molly's closing line — and never stored a second time: the finale's
 * words are built from it here, and the stage's card from the same lines by
 * `finale.js`, so the two cannot disagree about the count.
 *
 * @param {Array} entries  the day log, up to the finale
 * @returns {{ballots: Array<{voterId: string, targetId: string}>, tie: boolean}}
 */
export function tableVote(entries) {
  const list = entries ?? [];
  const ballots = list
    .filter((entry) => entry.phaseId === 'round-table' && entry.detail?.vote === true && entry.detail?.targetId)
    .map((entry) => ({ voterId: entry.actorId, targetId: entry.detail.targetId }));
  const tie = list.some((entry) => entry.phaseId === 'round-table' && Array.isArray(entry.detail?.tie)
    && entry.detail.tie.length > 1);
  return { ballots, tie };
}

/** "3 for Cinder, 1 for Dill": the papers counted, most first. */
function countWords(ballots, names) {
  const counts = new Map();
  for (const { targetId } of ballots) counts.set(targetId, (counts.get(targetId) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, count]) => `${count} for ${names[id] ?? id}`)
    .join(', ');
}

/**
 * The words of the finale — authored, never generated, for `endingText()`'s
 * reason: Molly knows what is in the envelope, and a fixed string cannot say
 * anything it was not written to say. Here the name *is* said, on purpose, and
 * it comes from the log's own sealed id rather than from a model.
 *
 * Three rules, and they are the ones every authored line in this file keeps:
 *
 * - **It says what a removal is** (5.8): the player packs and leaves the castle.
 *   Nothing is denied and no genre is named. These lines are written after the
 *   season's last prompt and reach none, but that is luck of timing and the
 *   wording should not depend on it.
 * - **No spaced em dash in a `system` line**, which would read as a phase
 *   header to anything counting them (`endingText`'s note).
 * - **It names nobody but the departing player**, with one exception: the
 *   Round Table's own count (section 21 point 3) names whoever got a paper.
 *   Every one of those papers was read out loud at the table a few beats
 *   earlier, so it is no secret and no reveal. The Toads are still "the
 *   Toads": their dots are on the stage, which is where the reveal is.
 *
 * @param {string} step  one of `finaleSteps(by)`
 * @param {string} who   the departing player's name
 * @param {object} [table]  the Round Table's finale only (section 21 point 3)
 * @param {string} [table.by]  `'table'`, or `'envelope'` (the default)
 * @param {Array} [table.ballots]  from `tableVote`
 * @param {boolean} [table.tie]
 * @param {Object<string,string>} [table.names]  id -> name, for the count
 * @param {?string} [table.target]  the departing player's id
 * @returns {string}
 */
export function finaleText(step, who, {
  by = 'envelope', ballots = [], tie = false, names = {}, target = null,
} = {}) {
  if (by === 'table') {
    switch (step) {
      case 'vote':
        return 'Molly keeps everyone at the Round Table and turns the papers face up once more: '
          + `${countWords(ballots, names) || 'no papers'}.`;
      case 'name': {
        if (tie) return `The Round Table sent ${who} out. The papers were tied, and Molly settled it.`;
        const got = ballots.filter((ballot) => ballot.targetId === target).length;
        return `The Round Table sent ${who} out, with ${got} of the ${ballots.length} papers.`;
      }
      case 'leave':
        // Not "tonight": it is four in the afternoon.
        return `${who} gets up from the table, packs, and leaves the castle.`;
      case 'end':
        return finaleText('end', who);
      default:
        throw new Error(`finaleText: there is no Round Table finale step "${step}"`);
    }
  }
  switch (step) {
    case 'open':
      return 'Molly calls everyone still in the castle to the Round Table, and opens the envelope '
        + 'from tonight’s meeting there and then, instead of at breakfast.';
    case 'name':
      return `The envelope names ${who}. The Toads settled on it at their meeting at seven.`;
    case 'leave':
      return `${who} gets up from the table, packs, and leaves the castle tonight.`;
    case 'end':
      return `With ${who} gone, the Toads outnumber the Frogs. `
        + 'The Toads have the castle. The end.';
    default:
      throw new Error(`finaleText: there is no finale step "${step}"`);
  }
}

/**
 * Whether a finished day ended at the Round Table (section 21 point 3), read
 * off its log, which is the only honest place to ask once the day is over
 * (`wonAtTheTable`'s contract). The timeline and the season page ask it, so a
 * day that played seven phases does not show nine as if all had happened.
 */
export function tableFinaleIn(entries) {
  return (entries ?? []).some((entry) => entry.detail?.finale?.by === 'table');
}

/**
 * The season's last ending, played at the end of its own day (`PROJECT.md`
 * section 21): the night's envelope (point 1) or the Round Table's vote
 * (point 3), whichever gave the Toads the castle.
 *
 * **The envelope** (`by: 'envelope'`): the engine calls this only when
 * `decisiveNight` has said the sealed name ends the season, so there is no
 * breakfast for the envelope to wait for: the removal the morning would have
 * made is made here, with the same functions and the same `reason`.
 *
 * **The table** (`by: 'table'`): the removal has already happened. The vote
 * made it, at the exit door, with the exit statement and Molly's word on the
 * role, and the day has skipped its evening and its meeting to get here. So
 * nothing is removed and no `removal` is yielded a second time; the finale is
 * the departure *shown*. The leaver is brought into the room with everyone
 * else (the engine hands `finaleRooms` them), which is where the point puts
 * them: still at the table when the vote is revealed, then walking out.
 *
 * Either way the season is won when the day's `done` is yielded.
 *
 * **Who is in the room, line by line, is the audience mechanism and nothing
 * else.** Everyone still playing is placed in the room before the first line,
 * the departing player included — they are sitting there while the name is
 * read — and they are taken out of occupancy after the line that says they
 * leave, so the closing line is not addressed to somebody who has gone. The
 * stage's cast is the union of a shot's audiences, so they are *drawn* for the
 * whole shot; `finale.js` is what takes them away, as an animation, which is
 * what the point asks for.
 *
 * No model is asked anything (the estimate and `tests/estimate.html` both say
 * so), and every `detail.finale` marker names the departing player by id —
 * `detail` reaches no prompt, and this is after the last prompt of the season.
 */
export function* runFinale({
  season, day, log, agents, phase, room, targetId, by = 'envelope', time = phase.time, drainEntries,
}) {
  let outcome = null;
  if (by !== 'table') {
    // The state change first, exactly as the morning's envelope makes it (3.1).
    // `decisiveNight` has already ruled out the Shield, so this removes.
    outcome = applyToadsChoice(season, targetId);
    if (!outcome.removedId) return;
    remove(season, outcome.removedId, { day: day.number, reason: 'toads' });
  }
  const who = agents.names[targetId];
  const table = by === 'table'
    ? { by, ...tableVote(log.entries), names: agents.names, target: targetId }
    : {};

  for (const step of finaleSteps(by)) {
    append(log, {
      roomId: room.id, kind: 'system', phaseId: phase.id, time,
      text: finaleText(step, who, table),
      detail: {
        finale: {
          step,
          target: targetId,
          day: day.number,
          // Absent on the envelope's lines, which is how they were written
          // before section 21 point 3, so a day on disk reads the same.
          ...(by === 'table' ? { by } : {}),
          ...(step === 'end' ? { winner: TOAD } : {}),
        },
      },
    });
    // Gone from the room once they have left it — the closing line is the
    // castle as it now stands.
    if (step === 'leave') delete log.occupancy[targetId];
    yield* drainEntries();
  }
  if (outcome) {
    yield {
      type: 'removal', playerId: targetId, reason: 'toads', role: outcome.target.role === TOAD ? TOAD : FROG,
    };
  }
}
