// The four kinds of LLM call the simulation makes: a player taking a turn, a
// player introducing themselves, Molly hosting, and the Video Editor cutting.
//
// Every call is recorded in the invisible `call-log` room with a one-line
// summary and the full input/output in `detail` (PROJECT.md 1.21).

import { renderPrompt } from '../prompts.js';
import { append, editorLog, formatForPrompt, getNotes, hostLog, NOTES_LIMIT, occupantsOf } from './logs.js';
import { EMOTIONS } from '../emotions.js';
import { ITEM_KINDS } from '../world/items.js';
import { describeObjects } from '../world/locations.js';
import { MAX_URGENCY, normalizeIntent } from './intent.js';
// The cap the interview loop enforces, so the prompt and the loop cannot come
// to disagree about how many times a player may speak. `ceremonies.js` owns it
// because that is where it is applied; nothing there imports this file.
import { MAX_INTERVIEW_SPEECHES, TOAD_PREFERENCES } from './ceremonies.js';
import { withRetry } from '../llm.js';

const EMOTION_FIELD = {
  type: ['string', 'null'],
  enum: [...EMOTIONS, null],
  description: 'The face you show, or null for nothing readable.',
};

const BASE_ACTIONS = ['talk', 'move', 'emote', 'do_nothing'];
/** The three the competition adds (PROJECT.md 1.17). */
export const ITEM_ACTIONS = ['pick_up', 'put_down', 'use'];

/**
 * The action schema for one turn. Item actions are offered only where there is
 * something to act on — a player must not be able to pocket the Round Table.
 *
 * `canTalk: false` takes `talk` out of the enum altogether. Somebody else has
 * the floor this round (2.5), and the cheapest way to stop a model talking over
 * them is not to offer the word — a prompt asking nicely gets ignored, and an
 * answer thrown away afterwards has already cost a call.
 */
export function actionSchema({ items = false, canTalk = true } = {}) {
  const base = canTalk ? BASE_ACTIONS : BASE_ACTIONS.filter((action) => action !== 'talk');
  const properties = {
    action: { type: 'string', enum: items ? [...base, ...ITEM_ACTIONS] : base },
    speech: { type: ['string', 'null'], description: 'What you say aloud, if talking.' },
    to: { type: ['string', 'null'], description: 'Player id you address directly, or null for the room.' },
    target_room: { type: ['string', 'null'], description: 'Room id to move to, if moving.' },
    emotion: EMOTION_FIELD,
    notes: {
      type: ['string', 'null'],
      // The limit is restated here as well as in the prompt because a model
      // reading the schema alone must still be told: the notebook is the one
      // thing that crosses a day boundary, and anything over the limit is cut
      // off the end without warning. A description is a request rather than a
      // guarantee (see `setNotes`), which is why the prompt argues it at length.
      description: 'Your replacement private notes, or null to keep them. This is the whole'
        + ` notebook and it carries into every later day: at most ${NOTES_LIMIT} characters,`
        + ' and whatever you leave out is gone.',
    },
  };
  if (items) {
    properties.item = {
      type: ['string', 'null'],
      description: 'Id of the item or fixture you pick up, put down or use. Null for every other action.',
    };
  }
  return {
    name: 'player_action',
    schema: {
      type: 'object',
      additionalProperties: false,
      required: Object.keys(properties),
      properties,
    },
  };
}

/**
 * The metaprompt (2.5): "do you perform an action?", asked of everyone in the
 * room before anyone acts. Tiny on purpose — the answer is three numbers and a
 * note to self, and it is asked far more often than a turn is taken.
 */
const INTENT_SCHEMA = {
  name: 'player_intent',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['act', 'urgency', 'intent', 'because'],
    properties: {
      act: { type: 'boolean', description: 'True if you want to do something right now.' },
      urgency: {
        type: 'integer',
        minimum: 0,
        maximum: MAX_URGENCY,
        description: 'How badly you want it, 0-100. About you, not about the room.',
      },
      intent: {
        type: 'string',
        enum: ['speak', 'act', 'none'],
        description: 'speak = say something aloud; act = do something without speaking; none = listen.',
      },
      because: { type: 'string', description: 'One short line to yourself. Nobody else ever sees it.' },
    },
  },
};

/**
 * "How do you feel? What do you think?" (2.49), asked of the two players who
 * wanted the floor most and least across a phase.
 *
 * It carries a face as well as words. Every other private moment in this game
 * is expressionless — "ceremonies have no faces" is a standing complaint — and
 * a card showing somebody alone with their own thoughts is the cheapest place
 * to put one back.
 */
const REFLECTION_SCHEMA = {
  name: 'player_reflection',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['thoughts', 'emotion'],
    properties: {
      thoughts: {
        type: 'string',
        description: 'One very short sentence — one thought, under twenty words, ending in a '
          + 'full stop. Not two sentences and not a paragraph. To yourself; nobody else ever '
          + 'reads this.',
      },
      emotion: EMOTION_FIELD,
    },
  },
};

/**
 * "How do you feel?", asked of every player at the choosing while Molly is
 * walking round behind their chairs (2.50).
 *
 * It is a sibling of `REFLECTION_SCHEMA` and deliberately not the same call:
 * a reflection is handed a `role` and a `roleBrief`, and this one is asked at
 * the exact moment the roles do not exist yet (see `runToadSelection`). Only
 * the `emotion` is ever drawn — the badge over their head as she passes — but
 * the words are asked for all the same, because "how do you feel?" answered as
 * one word from a list of twelve is a menu, not a feeling.
 */
const PASSING_SCHEMA = {
  name: 'player_passing',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['feeling', 'emotion'],
    properties: {
      feeling: {
        type: 'string',
        description: 'One very short sentence — one thought, under twenty words, ending in a '
          + 'full stop. Not two sentences and not a paragraph. To yourself, with your eyes '
          + 'shut; nobody ever reads this.',
      },
      emotion: EMOTION_FIELD,
    },
  },
};

/**
 * One thing a player says in Molly's chamber (section 7 point 1).
 *
 * **There is no `role` and no `roleBrief`, and that is the same property 2.50
 * rests on rather than a saving.** The Interviews run at two in the afternoon
 * on day 1 and the roles are dealt at the Round Table that evening, so at the
 * moment this prompt is built `player.role` is `undefined` for the whole cast.
 * That is also what makes the second question a real question: "do you think
 * you want to be in the Toads team?" is asked of somebody who does not know.
 *
 * `more` is the first clause of the stop rule — "nobody has anything else to
 * say" — asked of the one person who can answer it. It is a request like any
 * schema field, so the loop holds the three-speech cap itself.
 *
 * `toad_preference` is section 14 point 1: "every value is asked as a
 * structured strict output from every model". **It rides this schema rather
 * than being a call of its own**, which is why the most expensive phase in the
 * game did not get any more expensive — `interviewCost` is untouched and
 * `tests/estimate.html` asserts the bracket did not move. 2.38's lesson,
 * again: an enum is cheap, so ask for one.
 *
 * It is on **every** answer rather than only on the one that answers her
 * second question, and that is a decision rather than laziness. A field only
 * on the question-two turn needs a second schema (`actionSchema`'s shape) and
 * gives nothing at all for the first half of a visit, for the whole visit when
 * that one call is the one that fails, and nothing for the turn where the
 * player is answering her comment instead. Asked every time it is "where you
 * stand right now", the panel fills in as soon as somebody has spoken, and the
 * lookup is the plainest kind there is: the latest value on the log.
 */
const INTERVIEW_ANSWER_SCHEMA = {
  name: 'interview_answer',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['speech', 'emotion', 'more', 'toad_preference'],
    properties: {
      speech: { type: 'string', description: 'What you say to Molly, out loud, in this room.' },
      emotion: EMOTION_FIELD,
      more: {
        type: 'boolean',
        description: 'True only if there is something else you actually want to say before you go.',
      },
      toad_preference: {
        type: 'string',
        enum: TOAD_PREFERENCES,
        description: 'Where you stand, privately, on being made one of the Toads: '
          + '"wants" to be picked, "declines" and would rather stay a Frog, or "none" if you '
          + 'genuinely do not mind either way.',
      },
    },
  },
};

/**
 * Molly's one optional line back (section 7 point 1) — "Molly may comment if
 * she wants (prompt)".
 *
 * The point marks this and nothing else in the exchange as a prompt, so it is
 * the only free-form thing she says in that room: the two questions are
 * authored (`INTERVIEW_QUESTIONS`). `null` is a real answer and means she lets
 * it go — a host who is "mainly asking" should be able to say nothing.
 */
const INTERVIEW_COMMENT_SCHEMA = {
  name: 'interview_comment',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['comment', 'emotion'],
    properties: {
      comment: {
        type: ['string', 'null'],
        description: 'One short thing you say back, or null to say nothing at all and move on.',
      },
      emotion: EMOTION_FIELD,
    },
  },
};

/**
 * Words one of Molly's interview comments may run to (section 7 point 1).
 *
 * Generous against the tease's fifteen and the title line's fourteen, because
 * this is a sentence said to somebody sitting opposite her rather than a
 * caption — and 2.24's rule about never cutting a host mid-sentence still
 * holds, which `clampToSentence` keeps by falling back to the **first
 * sentence** rather than to a word count.
 *
 * The reason for clamping at all is not length, it is content. "Molly does not
 * make decisions and does not share her thoughts during the interviews" is the
 * point's own constraint, and a long comment is exactly where a verdict or a
 * theory would go. The prompt says so too, and a prompt is a request.
 */
export const MAX_INTERVIEW_COMMENT_WORDS = 25;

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

/**
 * Molly's morning plan (1.18), structured so the competition can actually put
 * things on the field (1.17). She invents the name of each prop, but its `kind`
 * comes from a closed list, because `iso.js` has to be able to draw it.
 */
/** Words a competition tease may run to before it stops being a tease (2.24). */
export const MAX_TEASE_WORDS = 15;

/**
 * The morning tease, kept short whatever the model sent (2.24).
 *
 * A schema description is a request, not a guarantee — the same rule as
 * everywhere else here — and an over-long "hint" is exactly how Molly used to
 * talk her way through the whole competition at breakfast. A hint that runs on
 * is cut back to its first sentence rather than chopped mid-phrase, so what
 * survives still reads as something a host would say.
 */
export function shortTease(hint) {
  return clampToSentence(hint, MAX_TEASE_WORDS);
}

/**
 * An over-long answer cut back to its **first sentence**, not chopped mid-phrase.
 *
 * The shared half of 2.24 and of the title card's line (5.1): both ask a model
 * for something short, both are given a word budget in a schema description, and
 * a schema description is a request rather than a guarantee. What survives has
 * to still read as something a host would say, which is why the sentence is
 * preferred to the word count and the word count is only ever the last resort.
 */
export function clampToSentence(value, maxWords) {
  const text = String(value ?? '').trim().replace(/\s+/g, ' ');
  if (!text || text.split(' ').length <= maxWords) return text;
  const firstSentence = text.match(/^[^.!?]*[.!?]/)?.[0]?.trim() ?? '';
  if (firstSentence && firstSentence.split(' ').length <= maxWords) return firstSentence;
  return `${text.split(' ').slice(0, maxWords).join(' ')}…`;
}

/**
 * Words a title-card line may run to before it stops being one (5.1).
 *
 * Tighter than the tease's fifteen: this is a caption under a phase name, read
 * once at a glance, and 2.24's lesson is that given room Molly will narrate the
 * whole afternoon before anyone has finished eating.
 */
export const MAX_TITLE_WORDS = 14;

/**
 * Nothing clamps a private answer any more (5.2, revised).
 *
 * There used to be a `MAX_FEELING_WORDS` of 16 and a `shortFeeling()` that put
 * every reflection and every passing feeling through `clampToSentence`. It was
 * removed because of what the last rung of that clamp does: a model whose
 * *first sentence* already runs past the budget falls through to
 * `text.split(' ').slice(0, maxWords)` and reaches the card chopped mid-phrase
 * with an ellipsis on the end — the exact failure the clamp was introduced to
 * prevent, hit by any player who answers in one long flowing sentence rather
 * than in two short ones. It fired often enough to be the normal case, not the
 * edge one.
 *
 * So the prompt is the whole mechanism now. Both `prompts/player-reflection.md`
 * and `prompts/player-passing.md` ask for one very short sentence in bold, give
 * a number to aim under, and say what the answer is *for*; the schema
 * descriptions say it again. A prompt is still only a request — but a request
 * that is sometimes ignored produces a long thought, which reads as a player
 * with a lot on their mind, and the card scrolls. A clamp that is sometimes
 * wrong produces "I do not trust Hazel, and the thing that keeps coming…",
 * which reads as the game being broken. Of the two, the long thought is the one
 * a viewer forgives.
 *
 * `clampToSentence` itself stays: `shortTease` (2.24) and `MAX_TITLE_WORDS`
 * (5.1) are Molly's, they are *spoken aloud*, and a host who will not stop
 * talking is a different problem with a different answer.
 */

/**
 * Molly's one line over a phase's title card (5.1).
 *
 * Deliberately **not** a host turn. She does not attend most phases — the
 * arrival, the chats, the afternoon, the evening and the Toads Meeting all carry
 * `host: false`, and a phase with no `HOST_TASKS` entry needs that flag or she
 * is silently placed in the room and listed as present in every prompt sent from
 * it. This line is spoken to camera, over a card, into an episode nobody in the
 * castle is watching: it goes through no `HOST_TASKS` entry, places her nowhere,
 * and reaches the log as `detail` rather than as a line the room heard.
 *
 * No emotion field, because nothing draws one: the card shows her frog and her
 * words, and an emotion badge belongs to a beat somebody is *in*.
 */
const TITLE_SCHEMA = {
  name: 'phase_title',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['line'],
    properties: {
      line: {
        type: 'string',
        description: `One short sentence to camera about this section starting, under `
          + `${MAX_TITLE_WORDS} words. Nothing about what is going to happen in it.`,
      },
    },
  },
};

const COMPETITION_SCHEMA = {
  name: 'competition_plan',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['title', 'plan', 'done_when', 'hint', 'equipment', 'hide_shield'],
    properties: {
      title: { type: 'string', description: 'The name of today’s game.' },
      plan: { type: 'string', description: 'How it works and what the players will find hard. Under 150 words.' },
      // Section 13 point 2's finish line, and it costs nothing: the morning
      // plan is already one call and this is one more field on it. Without it,
      // "have they finished?" is a question about a task whose end was never
      // written down, and she would answer it differently every round.
      done_when: {
        type: 'string',
        description: 'The finish line, in one sentence: what has to be true out there for '
          + 'this to be done. Something you could look at the field and check. Under '
          + 'thirty words.',
      },
      hint: {
        type: 'string',
        description: 'The tease dropped at the greeting and the only thing said about the '
          + 'competition before the field (2.24): a one-line riddle, two mysterious words, or a '
          + 'single fun word. Fifteen words at most, and it must not name the game.',
      },
      equipment: {
        type: 'array',
        description: 'Two to five things waiting on the field for the players to use.',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['kind', 'name'],
          properties: {
            kind: { type: 'string', enum: ITEM_KINDS },
            name: { type: 'string', description: 'What you call this one, e.g. "the long red rope".' },
          },
        },
      },
      hide_shield: {
        type: 'boolean',
        description: 'True to hide The Pond Shield inside one of these today. Do this rarely.',
      },
    },
  },
};

/**
 * How the competition went (2.31). Nothing in the codebase decides who won — a
 * competition is still won by talking about it — so the result is *judged*,
 * from the visible log of the field, by the one person entitled to judge it.
 *
 * There is deliberately no Shield field of any kind. The finder may tell nobody
 * (PROJECT.md, "Optional prizes"), so the prompt is not given the state and the
 * answer has nowhere to put it even if a model invented one.
 */
const COMPETITION_RESULT_SCHEMA = {
  name: 'competition_result',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['succeeded', 'headline', 'gold', 'prize', 'reason', 'standouts'],
    properties: {
      succeeded: {
        type: 'string',
        enum: ['yes', 'partly', 'no'],
        description: 'Did the group complete the task you set them?',
      },
      headline: { type: 'string', description: 'One line, the way you open when you walk back out.' },
      gold: {
        type: 'integer',
        minimum: 0,
        description: 'Gold pieces won for the group pot. Thousands is normal; 0 for another prize or none.',
      },
      prize: { type: 'string', description: 'What they take away, in a short phrase.' },
      reason: { type: 'string', description: 'Two or three sentences, grounded in what happened.' },
      standouts: {
        type: 'array',
        items: { type: 'string' },
        description: 'Player ids of anyone who stood out, good or bad. May be empty.',
      },
    },
  },
};

/**
 * Are they finished? (`PROJECT.md` section 13 point 2)
 *
 * The smallest schema in the file, and deliberately: it is **not**
 * `competition_result`. That one asks for a prize, a headline and standouts,
 * which are decisions she makes once, after the phase, and asking for them
 * mid-field would either be thrown away — a call spent on nothing — or kept,
 * which pre-empts 2.31's verdict from round three. Two fields: the answer, and
 * one sentence of why so her own notebook reads as something a person wrote.
 *
 * There is no Shield field here for `competition_result`'s reason, and she is
 * shown `witnessedByMolly` for the same reason again: the finder may tell
 * nobody, so the state is not in the prompt and the answer has nowhere to put
 * it.
 */
const COMPETITION_CHECK_SCHEMA = {
  name: 'competition_check',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['finished', 'because'],
    properties: {
      finished: {
        type: 'boolean',
        description: 'True only if the task is actually done — the finish line you set has '
          + 'been reached. False while there is still anything left to do.',
      },
      because: {
        type: 'string',
        description: 'One sentence, grounded in what you have just read off the field.',
      },
    },
  },
};

/** The three answers `succeeded` is allowed to be, and what to do with anything else. */
const SUCCESS_LEVELS = ['yes', 'partly', 'no'];
/** More than this and it stops being a mention and starts being a prize-giving. */
export const MAX_STANDOUTS = 3;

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

/**
 * What a brand-new Toad says on their first night in the chamber (2.38).
 *
 * **It carries a face.** "Ceremonies have no faces" is a standing complaint in
 * AGENTS.md's *Still to build* — the vote, the exit statement and the Toads'
 * pick are the most charged moments of the day and none of them says what the
 * speaker looked like. This line is a player speaking in a room, the field costs
 * one enum, and it goes through `emotions.js` like every other model answer.
 */
const TOAD_REACTION_SCHEMA = {
  name: 'toad_reaction',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['reaction', 'emotion'],
    properties: {
      reaction: {
        type: 'string',
        description: 'What you say out loud to the other Toads, the moment you are all in the room.',
      },
      emotion: EMOTION_FIELD,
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

/**
 * The extra actions a competition unlocks (1.17), written into the turn prompt
 * only when there is something to act on. Kept here rather than in the Markdown
 * because what it says depends on what is actually lying on the field.
 */
function itemActionBlock({ loose, carrying }) {
  const held = carrying.length
    ? `You are carrying ${carrying.map((item) => `${item.name} (id: ${item.id})`).join(' and ')}.`
    : 'Your hands are empty.';
  const onGround = loose.length
    ? loose.map((item) => `${item.name} (id: ${item.id})`).join(', ')
    : 'nothing loose right now';

  return [
    '## The competition is on, so you can also handle things',
    '',
    held,
    '',
    `- \`pick_up\` — take something up. Name its id in \`item\`. Loose on the field: ${onGround}.`,
    '- `put_down` — set down what you are carrying. Name its id in `item`.',
    '- `use` — do something with what you are carrying, or with a fixture of the room.',
    '  Name its id in `item`, and put what you are trying to achieve in `speech`.',
    '',
    'Doing the task is how you win the gold together. Handling the equipment is also how',
    'people read you: who takes charge, who fumbles, who is suspiciously helpful.',
  ].join('\n');
}

/**
 * What the metaprompt needs to know about the field: enough to tell "I want to
 * pick that up" from "I want to say something", and no more.
 */
function intentItemsNote({ loose, carrying }) {
  const held = carrying.length
    ? `You are carrying ${carrying.map((item) => item.name).join(' and ')}.`
    : 'Your hands are empty.';
  const onGround = loose.length ? loose.map((item) => item.name).join(', ') : 'nothing loose';
  return `- The competition is on. ${held} Lying about: ${onGround}.`;
}

/**
 * Who has the floor, said at the top of the turn (2.5).
 *
 * The player who won the round is told so, because knowing the room is waiting
 * changes what is worth saying. A player who did not is told they can still do
 * something — `talk` is not in their schema, and being told why beats being
 * told nothing and finding the word missing.
 */
function floorNote({ canTalk, interjecting }) {
  if (interjecting) {
    return 'You and someone else both had to speak, and you have both started at once. '
      + 'Say your piece anyway — this is an interruption and it will sound like one.';
  }
  if (canTalk) return 'You have the floor. The room is listening.';
  return 'Someone else is speaking this beat, and talking over them would be rude. '
    + 'You can still move, react, or handle what is in front of you — or let it pass.';
}

/**
 * The schema each kind of call asks for, keyed by the `purpose` its call-log row
 * carries. `llm.js` checks every answer against the schema's own `required`
 * list, so this is the contract between the two — exported so a test can hold
 * real answers against it. A turn is absent because its schema depends on
 * whether the phase offered items; use `actionSchema()`.
 */
export const SCHEMA_FOR_PURPOSE = {
  intent: INTENT_SCHEMA,
  reflection: REFLECTION_SCHEMA,
  passing: PASSING_SCHEMA,
  'interview answer': INTERVIEW_ANSWER_SCHEMA,
  'interview comment': INTERVIEW_COMMENT_SCHEMA,
  introduction: INTRODUCTION_SCHEMA,
  host: HOST_TURN_SCHEMA,
  'phase title': TITLE_SCHEMA,
  'competition plan': COMPETITION_SCHEMA,
  'competition check': COMPETITION_CHECK_SCHEMA,
  'competition result': COMPETITION_RESULT_SCHEMA,
  cut: EPISODE_SCHEMA,
  vote: VOTE_SCHEMA,
  'choose toads': CHOOSE_TOADS_SCHEMA,
  'exit statement': EXIT_SCHEMA,
  'toad reaction': TOAD_REACTION_SCHEMA,
  'toads decision': TOADS_DECISION_SCHEMA,
};

/**
 * What a removal actually is, said to both sides in the same words (5.8).
 *
 * Nothing in this game has ever been described as a killing — no prompt has
 * ever carried the word — but the shape of it is a night, a secret meeting and
 * a name, and a model asked to play that with nothing said will reach for the
 * language it has read a thousand times. So what a removal *is* is said
 * explicitly instead, once, in the one paragraph every player is handed: the
 * Toads meet in the evening, they choose one Frog, that Frog leaves the castle
 * in the morning, and what they lose is the game.
 *
 * **It is said positively, and that is Konrad's call rather than a style
 * choice.** This paragraph opened with "Nobody is killed in this game and
 * nobody is harmed", and Molly's own statement opened the same way; both were
 * changed, because naming the danger in order to deny it is what puts the idea
 * of it in the room. Describing the departure carries the same instruction
 * without ever raising the alternative — and it leaves the game's vocabulary
 * with no violent word in it at all, which is what the check in
 * `tests/sim.html` now asserts outright rather than by exception.
 *
 * It goes on the *brief* rather than into the four prompts that use it, so the
 * two roles cannot drift apart and a fifth call site gets it for free. Molly
 * says the same thing out loud at the choosing (`TOAD_RULES` in
 * `ceremonies.js`) — the difference is that hers is what the room hears and
 * this is what each player is told privately, and the two must agree.
 *
 * **Section 17 named the night and said what the morning is for**, which is the
 * other half of the same problem: 5.8 stopped a model reaching for the language
 * of a killing, and this stops it reaching for the *genre*. Players were
 * spending day 2's breakfast interrogating each other like detectives, and the
 * audit found the facts were almost all there and still not enough — "the Toads
 * meet in secret each evening" is a habit, where what a player needs is a
 * **fixture**: a named meeting, at an hour, in a room of its own, with the name
 * sealed until breakfast and the departure done before the table is laid.
 *
 * Two sentences were added and neither forbids anything, which is 5.8's rule
 * carried forward one register. "Do not act like detectives", "this is not a
 * murder mystery" and "there is no crime here" all name the frame in order to
 * rule it out, which is how the frame gets installed. The positive form of
 * "there is nothing to investigate" is a statement of what *is* known — **the
 * only thing the castle ever learns about a night is the name Molly reads out**
 * — and the positive form of "stop interrogating" is a statement of what the
 * day is actually for: the vote is a judgement about the living, made on how
 * people are today. That second sentence is the one this iteration is really
 * about; a player told only to stop has nothing to do instead.
 *
 * The cost is tokens rather than calls, on the most expensive prompt there is —
 * see "Cost" in `AGENTS.md` and the iteration record for the arithmetic.
 */
const REMOVAL_NOTE =
  '\n  A removal is a departure. The Toads Meeting is a fixture of every evening, at seven:\n'
  + '  the Toads gather in a room of their own, agree on one Frog, and seal that name in an\n'
  + '  envelope for Molly to open at breakfast. That player packs and leaves the castle at\n'
  + '  first light, before the table is laid. The Round Table does the same thing by vote in\n'
  + '  the afternoon. Everyone goes home safe and well; what they lose is the game. Write\n'
  + '  about it as leaving, and as being out.\n'
  + '  The only thing the castle ever learns about a night is the name Molly reads out in the\n'
  + '  morning. So what the afternoon’s vote is decided on is the living: how people talk\n'
  + '  today, what they choose to do, and what they are like to be in a room with.';

export const ROLE_BRIEFS = {
  Frog:
    '  You are faithful. You win by staying faithful and by never giving anyone reason to\n'
    + '  think otherwise. You do not know who the Toads are.'
    + REMOVAL_NOTE,
  Toad:
    '  You are deceptive. You win by surviving while the others believe you are a Frog.\n'
    + '  You know who the other Toads are, and you must never let that show.'
    + REMOVAL_NOTE,
};

/**
 * @param {object} options
 * @param {object} options.season
 * @param {object} options.log
 * @param {function} options.callModel  ({model, messages, schema}) => {text, data}
 */
/**
 * @param {object} options
 * @param {number} [options.retryDelayMs] pause between attempts (2.11). Only
 *   the tests change it: a suite that actually waited out the backoff would
 *   spend a minute doing nothing.
 */
export function createAgents({ season, log, callModel, retryDelayMs }) {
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
    /** Every failed try, so three silent retries do not look like one slow call. */
    const failures = [];

    try {
      const result = await withRetry(
        // The attempt number goes down to the call: attempts 2 and 3 ask for
        // structured output in a harder way than attempt 1 (2.35), because
        // repeating a byte-identical request is how ten runs failed identically.
        (attempt) => callModel({ model, messages, schema, who, purpose, attempt }),
        {
          ...(retryDelayMs === undefined ? {} : { delayMs: retryDelayMs }),
          onRetry: ({ error, attempt, attempts }) => {
            failures.push(`attempt ${attempt}: ${error.message}`);
            append(log, {
              roomId: 'call-log',
              kind: 'call',
              actorName: who,
              phaseId: phase?.id ?? null,
              time: phase?.time ?? null,
              text: `${who} → ${model} failed (attempt ${attempt} of ${attempts}), trying again: ${error.message}`,
              detail: { model, purpose, attempt, attempts, error: error.message, retrying: true },
            });
          },
        },
      );
      append(log, {
        roomId: 'call-log',
        kind: 'call',
        actorId: null,
        actorName: who,
        phaseId: phase?.id ?? null,
        time: phase?.time ?? null,
        text: `${who} → ${model} (${purpose}, ${Date.now() - startedAt}ms`
          + `${failures.length ? `, after ${failures.length} retry(s)` : ''}`
          // A salvaged answer is a working call and a warning at once (2.35):
          // the model ignored the response format and we found the object anyway.
          + `${result.salvaged ? `, JSON recovered from a ${result.salvaged}` : ''})`,
        detail: {
          model, purpose, prompt, response: result.text, data: result.data,
          usage: result.usage ?? null,
          ...(result.salvaged ? { salvaged: result.salvaged } : {}),
          ...(result.callInfo ? { call: result.callInfo } : {}),
          ...(failures.length ? { retries: failures } : {}),
        },
      });
      return result;
    } catch (err) {
      append(log, {
        roomId: 'call-log',
        kind: 'call',
        actorName: who,
        phaseId: phase?.id ?? null,
        time: phase?.time ?? null,
        text: `${who} → ${model} FAILED${err.attempts ? ` after ${err.attempts} attempts` : ''}: ${err.message}`,
        detail: {
          model, purpose, prompt, error: err.message,
          ...(err.attempts ? { attempts: err.attempts } : {}),
          // What the model actually said, and which OpenRouter call it was
          // (2.35). The error card is one screen; this row is what is still
          // there tomorrow, in the saved day log.
          ...(typeof err.body === 'string' && err.body ? { response: err.body } : {}),
          ...(err.callInfo ? { call: err.callInfo } : {}),
          ...(failures.length ? { retries: failures } : {}),
        },
      });
      throw err;
    }
  }

  /**
   * Who else is in a room, and — since section 18 point 1 — **whether Molly is
   * not**.
   *
   * > "During the morning chats, one player asked a question to Molly, but Molly
   * > is not present in the room. … In the Afternoon chats, that same player
   * > again asks Molly."
   *
   * The peer list was already right, in both directions, and that was checked
   * on a real generated day before anything was changed: in the morning chats
   * and the afternoon it lists the five players and **not** Molly, and in the
   * phases she attends it lists her as `Molly (id: molly)`. `host: false` keeps
   * her out of occupancy and occupancy is what this reads, so there was no gap
   * to close there.
   *
   * What was weak is that her absence was **negative information** — one line
   * she is missing from — while the transcript twenty lines below it has her
   * name on nine to eleven lines of a morning-chats prompt (her welcome, the
   * seven rules, her tease) and **nothing anywhere says she then left**. A model
   * reading that reasonably concludes she is still about. So the absence is
   * stated rather than implied, which is the smallest thing that answers the
   * point, costs no call, and adds seven words to the two prompts that read
   * this.
   *
   * **"…and cannot hear you" is the half that matters**, because it is the
   * consequence rather than the fact: the entry a player is about to write gets
   * its audience from occupancy, so a question put to her here really does reach
   * nobody. It is true by the same mechanism that makes the clause fire.
   *
   * Never in **her own** prompt: `mollyTurn` asks for the room she is standing
   * in, and "Molly is not here" on Molly's own turn is nonsense.
   */
  function peersIn(roomId, exceptId) {
    const here = occupantsOf(log, roomId);
    const ids = here.filter((id) => id !== exceptId);
    const absent = exceptId !== 'molly' && !here.includes('molly')
      ? ' Molly is not here and cannot hear you.'
      : '';
    if (!ids.length) return `nobody else.${absent}`;
    return `${ids.map((id) => `${names[id]} (id: ${id})`).join(', ')}.${absent}`;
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

    /**
     * The metaprompt (2.5): does this player want to act, and how badly?
     *
     * Cheap by design — the same context as a turn, but the answer is a number.
     * A model that fails or refuses is treated as having nothing to say, which
     * is the safe direction: a broken answer must never force a beat.
     */
    async playerIntent({
      player, roomId, roomName, locationName, phase, role, fellowToads = [],
      loose = [], carrying = [], canUseItems = false,
    }) {
      const entries = log.entries.filter((entry) => entry.audience.includes(player.id));
      const prompt = await renderPrompt('player-intent', {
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
        itemsNote: canUseItems ? intentItemsNote({ loose, carrying }) : '',
        personalLog: formatForPrompt(entries, { names }),
        notes: getNotes(log, player.id) || '_You have not written anything down yet._',
      });

      const { data } = await call({
        who: names[player.id],
        model: player.modelId,
        prompt,
        schema: INTENT_SCHEMA,
        phase,
        purpose: 'intent',
      });
      return normalizeIntent(data);
    },

    /**
     * "How do you feel? What do you think?" (2.49) — asked once at the end of a
     * phase's floor loop, of the player who wanted the floor most and of the
     * player who wanted it least.
     *
     * The answer goes into `the-thoughts`, which is invisible, so it reaches the
     * viewer's screen and nothing else: not another player's personal log, not
     * another player's prompt, not even this player's own next prompt — their
     * log is the entries they were *present for*, and an invisible room has no
     * audience at all. The prompt says so in words, because a model that thinks
     * it might be overheard writes something duller.
     */
    async reflection({ player, phase, band, role = 'Frog', roomName, locationName }) {
      const entries = log.entries.filter((entry) => entry.audience.includes(player.id));
      const prompt = await renderPrompt('player-reflection', {
        playerName: names[player.id],
        professionClause: player.profession ? `, ${player.profession}` : '',
        role,
        roleBrief: ROLE_BRIEFS[role] ?? '',
        time: phase.time,
        phaseTitle: phase.title,
        roomName,
        locationName,
        // Why they of all people were asked — but never the arithmetic behind
        // it. "You wanted the floor more than anybody" would be handing them
        // everyone else's urgencies, which is the one thing 2.5 keeps secret.
        bandNote: band === 'lowest'
          ? 'You have been holding back through all of this, and letting it go past you.'
          : 'You have been pushing to be heard through all of this.',
        personalLog: formatForPrompt(entries, { names }),
        notes: getNotes(log, player.id) || '_You have not written anything down yet._',
      });
      const { data } = await call({
        who: names[player.id],
        model: player.modelId,
        prompt,
        schema: REFLECTION_SCHEMA,
        phase,
        purpose: 'reflection',
      });
      // Whatever they said, whole. The prompt asks for one very short sentence
      // and that is the only thing asking — see the note above where the clamp
      // used to be. A long thought is a player with a lot on their mind; a
      // clamped one was a player cut off mid-phrase.
      return data;
    },

    /**
     * "How do you feel, with Molly passing behind your chair?" (2.50) — asked
     * of everyone at the Round Table on the evening of day 1, in the dark.
     *
     * **There is no `role` parameter, and that is the whole design.** This is
     * asked *before* `chooseToads` has answered, so at the moment the prompt is
     * built nobody in the game has a role at all — there is nothing to leak and
     * nothing a model could be told. Reusing `reflection()` would have filled
     * `roleBrief` from `ROLE_BRIEFS`, which is precisely the thing this call
     * must not carry; the ordering is asserted in `tests/sim.html` rather than
     * left to care.
     */
    async passingFeeling({ player, phase, roomName, locationName }) {
      const entries = log.entries.filter((entry) => entry.audience.includes(player.id));
      const prompt = await renderPrompt('player-passing', {
        playerName: names[player.id],
        professionClause: player.profession ? `, ${player.profession}` : '',
        time: phase.time,
        phaseTitle: phase.title,
        roomName,
        locationName,
        personalLog: formatForPrompt(entries, { names }),
        notes: getNotes(log, player.id) || '_You have not written anything down yet._',
      });
      const { data } = await call({
        who: names[player.id],
        model: player.modelId,
        prompt,
        schema: PASSING_SCHEMA,
        phase,
        purpose: 'passing',
      });
      // Unclamped, exactly like a reflection (5.2): the same question, asked in
      // the dark, and answered at whatever length it is answered at.
      return data;
    },

    /**
     * One thing a player says in Molly's chamber (section 7 point 1).
     *
     * They are shown their own day and the conversation so far, and **not a
     * role**: there is none yet. See `INTERVIEW_ANSWER_SCHEMA`.
     *
     * The speech is not clamped. It is a line of dialogue in a room, like any
     * `talk` beat, and the thing that keeps a visit short is the stop rule
     * rather than a word budget.
     */
    async interviewAnswer({
      player, phase, roomName, locationName, question, replyTo = null, chatLog, spoken,
    }) {
      const entries = log.entries.filter((entry) => entry.audience.includes(player.id));
      const prompt = await renderPrompt('player-interview', {
        playerName: names[player.id],
        professionClause: player.profession ? `, ${player.profession}` : '',
        time: phase.time,
        phaseTitle: phase.title,
        roomName,
        locationName,
        // Three cases, and the middle one is section 10 point 1: her comment is
        // often a question, and the turn after it exists so that it gets an
        // answer. It is in `chatLog` as well — so is a scripted question — and
        // quoting it here is what says *this* is the thing to answer.
        question: question
          ? `Molly has just asked you:\n\n> ${question}`
          : replyTo
            ? `Molly has just said to you:\n\n> ${replyTo}\n\nShe is waiting. Answer her — and if `
              + 'that was a question, answer the question.'
            : 'Molly has asked you everything she wanted to ask. The room is quiet and she is '
              + 'waiting to see whether you have anything else.',
        chatLog: chatLog.length ? formatForPrompt(chatLog, { names }) : '_Nothing yet._',
        speechNote: `You have spoken ${spoken} time(s) in this room so far, and you may speak `
          + `at most ${MAX_INTERVIEW_SPEECHES} times before she sends you back out.`,
        personalLog: formatForPrompt(entries, { names }),
        notes: getNotes(log, player.id) || '_You have not written anything down yet._',
      });
      const { data } = await call({
        who: names[player.id],
        model: player.modelId,
        prompt,
        schema: INTERVIEW_ANSWER_SCHEMA,
        phase,
        purpose: 'interview answer',
      });
      return data;
    },

    /**
     * Molly's optional line back, and the only thing she improvises in that
     * room (section 7 point 1).
     *
     * **She is deliberately not given her host log here.** 2.24's lesson is
     * that material she is handed is material she will use, and 5.1 turned that
     * into a lever: the prompt with the fewest secrets in it is the one that
     * cannot leak one. She is given the conversation in front of her and the
     * hour, and nothing about the competition, the envelope or the evening.
     */
    async interviewComment({ player, phase, roomName, chatLog }) {
      const prompt = await renderPrompt('molly-interview', {
        playerName: names[player.id],
        professionClause: player.profession ? `, ${player.profession}` : '',
        time: phase.time,
        phaseTitle: phase.title,
        roomName,
        chatLog: formatForPrompt(chatLog, { names }),
        maxWords: MAX_INTERVIEW_COMMENT_WORDS,
      });
      const { data } = await call({
        who: 'Molly',
        model: season.molly.modelId,
        prompt,
        schema: INTERVIEW_COMMENT_SCHEMA,
        phase,
        purpose: 'interview comment',
      });
      const said = clampToSentence(data?.comment ?? '', MAX_INTERVIEW_COMMENT_WORDS);
      return { comment: said || null, emotion: data?.emotion ?? null };
    },

    async playerTurn({
      player, roomId, roomName, locationName, phase, reachableRooms, role, fellowToads = [],
      fixtures = [], loose = [], carrying = [], canUseItems = false,
      canTalk = true, interjecting = false,
    }) {
      const entries = log.entries.filter((entry) => entry.audience.includes(player.id));
      const prompt = await renderPrompt('player-action', {
        floorNote: floorNote({ canTalk, interjecting }),
        talkAction: canTalk
          ? '- `talk` — say something out loud. Everyone in the room hears it, including when you\n'
            + '  address one person directly. Keep it to one or two sentences, the way people actually\n'
            + '  speak. Do not narrate your own thoughts or actions.\n'
          : '',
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
        // The room as a vector structure, named so a beat can point at it (1.15).
        roomObjects: describeObjects(fixtures),
        itemActions: canUseItems ? itemActionBlock({ loose, carrying }) : '',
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
        schema: actionSchema({ items: canUseItems, canTalk }),
        phase,
        purpose: 'turn',
      });
      return data;
    },

    /**
     * Molly walks the table and touches the Toads (1.23).
     *
     * `interviews` is what she heard in her chamber this afternoon (section 7
     * point 1) — "Molly may use the results of these discussions as a base of
     * her selection later that night". It is a parameter rather than something
     * she gets for free out of `hostLog(log)`, because that is her own planning
     * plus every line **she** said: her questions and her comments are in it and
     * not one word of what anybody answered. The engine builds it with
     * `witnessedByMolly`, so it is exactly the lines she was in the room for.
     */
    async chooseToads({ phase, candidates, toadCount, interviews = [] }) {
      const prompt = await renderPrompt('molly-choose-toads', {
        toadCount,
        roster: candidates.map((p) => `- ${names[p.id]} (id: ${p.id})${p.profession ? `, ${p.profession}` : ''}`).join('\n'),
        interviews: interviews.length
          ? formatForPrompt(interviews, { names })
          : '_You did not speak to anybody privately today._',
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

    /**
     * A brand-new Toad's first, unguarded word in the chamber (2.38).
     *
     * Deliberately *not* the decision prompt with an extra paragraph: that one
     * asks for strategy, and asking for both in one answer gets a plan with a
     * feeling bolted onto the front of it. This is asked before any of them has
     * named anybody, and the candidate list is not in it.
     */
    async toadReaction({ player, phase, fellowToads, chamberLog }) {
      const prompt = await renderPrompt('toad-reaction', {
        playerName: names[player.id],
        fellowToads: fellowToads.length
          ? fellowToads.map((p) => `- ${names[p.id]} (id: ${p.id})`).join('\n')
          : '_Nobody. You are the only Toad._',
        chamberLog: formatForPrompt(chamberLog, { names }),
        notes: getNotes(log, player.id) || '_Nothing written down._',
      });
      const { data } = await call({
        who: names[player.id], model: player.modelId, prompt,
        schema: TOAD_REACTION_SCHEMA, phase, purpose: 'toad reaction',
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

    /**
     * The line over a phase's title card (5.1) — one sentence, to camera.
     *
     * **She is told the hour, the phase and the room, and nothing else.** No
     * host log, no competition plan, no envelope: the prompt that has the fewest
     * secrets in it is the one that cannot leak one, and 2.24's lesson was that
     * given material she will use it. The answer is clamped the same way the
     * morning tease is, because a schema description is a request.
     */
    async phaseTitle({ phase, dayNumber, locationName }) {
      const prompt = await renderPrompt('molly-title', {
        dayNumber: String(dayNumber ?? 1),
        time: phase.time,
        phaseTitle: phase.title,
        locationName,
      });
      const { data, text } = await call({
        who: 'Molly',
        model: season.molly.modelId,
        prompt,
        schema: TITLE_SCHEMA,
        phase,
        purpose: 'phase title',
      });
      return clampToSentence(data?.line ?? text, MAX_TITLE_WORDS);
    },

    /**
     * Molly's private planning, in a room no player can see (1.18). The answer
     * is structured because the competition puts real things on the field
     * (1.17) — the equipment has to survive as data, not as prose.
     */
    async competitionIdea({ phase, pastCompetitions, shieldInPlay = false }) {
      const prompt = await renderPrompt('molly-competition-idea', {
        pastCompetitions: pastCompetitions.length
          ? pastCompetitions.map((c) => `- ${c}`).join('\n')
          : '_Nothing yet — this is the first._',
        shieldNote: shieldInPlay
          ? 'Somebody is already carrying The Pond Shield, so there is not another one to hide today: '
            + 'set `hide_shield` to false.'
          : 'No Pond Shield is in play. You may hide one today if it suits the game — but do it rarely.',
        itemKinds: ITEM_KINDS.join(', '),
        hostLog: formatForPrompt(hostLog(log), { names }),
      });
      const { data, text } = await call({
        who: 'Molly',
        model: season.molly.modelId,
        prompt,
        schema: COMPETITION_SCHEMA,
        phase,
        purpose: 'competition plan',
      });
      return {
        title: (data?.title ?? 'Today’s competition').trim(),
        plan: (data?.plan ?? text ?? '').trim(),
        // The finish line she will be judged against, round by round (section
        // 13 point 2). Empty when a model skipped the field, which the phase
        // survives: `hostTaskFor` then says nothing about it and she judges
        // against the plan alone, exactly as she judged the result before this.
        doneWhen: (data?.done_when ?? '').trim(),
        hint: shortTease(data?.hint),
        equipment: Array.isArray(data?.equipment) ? data.equipment : [],
        hideShield: !shieldInPlay && data?.hide_shield === true,
      };
    },

    /**
     * Have they finished? (`PROJECT.md` section 13 point 2)
     *
     * Asked during the competition, once a round, and it is 2.31's question
     * asked earlier: there are no victory conditions in this codebase to test,
     * so the phase ends on her judgement or not at all. The prompt is the
     * result's own shape cut down to the one thing being decided — the game she
     * set, the finish line she wrote down this morning, and what she has
     * actually seen.
     *
     * `fieldLog` is `witnessedByMolly`, exactly as the result's is, which is the
     * whole Pond Shield defence and needs no list of secrets: the invisible
     * rooms have no audience and the find was appended with an audience of one.
     * She cannot stop the phase over something she was never shown.
     */
    async competitionCheck({ phase, plan, fieldLog }) {
      const prompt = await renderPrompt('molly-competition-check', {
        title: plan?.title ?? 'today’s competition',
        plan: plan?.plan ?? '_You did not write the plan down._',
        doneWhen: plan?.doneWhen || '_You did not write a finish line down. Judge it against '
          + 'the plan above: the task is done when there is nothing left in it to do._',
        equipment: plan?.equipment?.length
          ? plan.equipment.map((entry) => entry.name).join(', ')
          : 'nothing in particular',
        fieldLog: formatForPrompt(fieldLog, { names }),
      });
      const { data } = await call({
        who: 'Molly',
        model: season.molly.modelId,
        prompt,
        schema: COMPETITION_CHECK_SCHEMA,
        phase,
        purpose: 'competition check',
      });
      return {
        finished: data?.finished === true,
        because: (data?.because ?? '').trim(),
      };
    },

    /**
     * How the competition went (2.31), judged in the same invisible room the
     * morning's plan was written in.
     *
     * `fieldLog` is what Molly herself witnessed, not the whole log: the
     * floor's record and her own notebook are invisible, and the one entry the
     * field did not share — a frog finding The Pond Shield, which they may keep
     * to themselves — has an audience of one and so is not in it either. She
     * cannot announce what she was never shown.
     *
     * Every id that comes back is validated against the living cast, because a
     * hallucinated or dead standout must never stall the day or have Molly
     * congratulate somebody who is not in the game.
     */
    async competitionResult({ phase, plan, fieldLog, candidates }) {
      const legal = new Set(candidates.map((player) => player.id));
      const prompt = await renderPrompt('molly-competition-result', {
        title: plan?.title ?? 'today’s competition',
        plan: plan?.plan ?? '_You did not write the plan down._',
        equipment: plan?.equipment?.length
          ? plan.equipment.map((entry) => entry.name).join(', ')
          : 'nothing in particular',
        roster: candidates.map((p) => `- ${names[p.id]} (id: ${p.id})`).join('\n'),
        fieldLog: formatForPrompt(fieldLog, { names }),
      });
      const { data, text } = await call({
        who: 'Molly',
        model: season.molly.modelId,
        prompt,
        schema: COMPETITION_RESULT_SCHEMA,
        phase,
        purpose: 'competition result',
      });
      const gold = Number(data?.gold);
      return {
        succeeded: SUCCESS_LEVELS.includes(data?.succeeded) ? data.succeeded : 'partly',
        headline: (data?.headline ?? text ?? '').trim(),
        gold: Number.isFinite(gold) && gold > 0 ? Math.round(gold) : 0,
        prize: (data?.prize ?? '').trim(),
        reason: (data?.reason ?? '').trim(),
        standouts: (Array.isArray(data?.standouts) ? data.standouts : [])
          .filter((id) => legal.has(id))
          .slice(0, MAX_STANDOUTS),
      };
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
