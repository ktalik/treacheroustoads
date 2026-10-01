// The dashboard player: an episode of one day, played back scene by scene,
// with the day's full log beside it.
//
// Covers PROJECT.md 1.3 (Play on an ungenerated day asks to generate, then
// generates and plays in parallel), 1.11 (log panel, highlighted and
// autoscrolled), 1.12 (speech bubbles) and the step/batch/continuous controls
// of 1.10.

import { el, mount, append } from '../dom.js';
import { getSeason, getDay, saveDayProgress, savePlayers, saveOutcome, getPref, setPref,
  saveStatus, onSaveError, retrySave, holdReload, onExternalChange, tabReport } from '../store.js';
import { detailBoxes } from '../components/detail.js';
import { openPopup } from '../components/popup.js';
import { phasesForDay } from '../schedule.js';
import { buildScene, renderScene } from '../world/stage.js';
import { findObject, getLocation, BOAT_CAPACITY } from '../world/locations.js';
import { speechBubble, emotionBubble, speechWords, toPrefix } from '../world/iso.js';
import { chartFor, chartPanel } from '../world/chart.js';
import { ceremonyFor, ceremonyMs } from '../world/ceremony.js';
import { thoughtsFor, thoughtCard, roleAt } from '../world/thoughts.js';
import { titleFor, titlePanel, boatCardFor, boatPanel } from '../world/title.js';
import { rosterFrom, rosterPanel } from '../world/roster.js';
import { preferencesFor } from '../world/preferences.js';
import { HOST_COLOR, TEAM_COLORS } from '../world/palette.js';
import { shortModelName } from '../openrouter.js';
import { createSession, estimateCalls } from '../sim/session.js';
import { DEFAULT_ACTIONS_PER_PHASE, ENDING_PHASE } from '../sim/engine.js';
import { isInvisible, INVISIBLE_ROOMS } from '../sim/logs.js';
import { checkpointForEntry, entryNumber, tableLanding } from '../sim/checkpoint.js';
import { hasEditor, seasonFinale, wonAtTheTable } from '../sim/rules.js';
import { tableFinaleIn } from '../sim/ceremonies.js';
import { envStatus, setKeyOverride, getKeyOverride } from '../env.js';

const MIN_BEAT_MS = 3000;
/**
 * How long a phase's title card is held (5.1).
 *
 * A header beat has no words — it is a `system` line with no bubble — so it
 * falls back to `MIN_BEAT_MS`, and three seconds is not long enough to read a
 * phase name, a room and a line of Molly's over it. Scaled by the playback speed
 * like every other duration in the player, and taken as a **maximum** with the
 * ceremony hold rather than replacing it: the Toads Meeting's header carries a
 * card and a still frame at once.
 */
const TITLE_HOLD_MS = 5200;
/**
 * How long one word stays lit in a speech bubble (2.8), and therefore how long
 * a spoken beat lasts.
 *
 * A beat used to be capped at 5.2s however much was said, and the bubble threw
 * away everything past two lines — so a long line was unreadable twice over.
 * The cap is gone: a beat lasts as long as it takes to light every word, which
 * is what makes the whole speech visible.
 *
 * A word is held for **as long as it is long**: a fixed beat to see it at all,
 * plus time per character. A flat rate gave "a" and "cartographer" the same
 * moment on screen, which reads as a stutter on the short ones and a skim on
 * the long ones.
 *
 * Tuned so a five-letter word — about the English average — lands on the 1×
 * pace of ~520ms, ~115 words a minute. The slider scales the whole thing.
 */
const WORD_BASE_MS = 220;
const WORD_CHAR_MS = 60;
/**
 * A word that ends a sentence is timed as if it were two characters longer, so
 * the line breathes at every full stop instead of running on.
 */
const SENTENCE_PAUSE_CHARS = 2;
/** A word of average length, for the settings screen to quote. */
const WORD_MS = WORD_BASE_MS + 5 * WORD_CHAR_MS;
/**
 * What the karaoke speed slider offers (2.17): four times slower through four
 * times faster, and every fraction in between (2.20).
 *
 * The slider is **logarithmic** — its value is the exponent, and the speed is
 * `2 ** t`. A linear 0.25→4 track would put 1× a fifth of the way along, so
 * "normal" would be a cramped corner and three quarters of the travel would be
 * the fast half. On this one 4× slower and 4× faster are the same distance
 * from the middle, and the middle is exactly 1×.
 */
const KARAOKE_MIN_SPEED = 0.25;
const KARAOKE_MAX_SPEED = 4;
/** Fine enough that the thumb feels continuous; 1/100 of an octave. */
const KARAOKE_SLIDER_STEP = 0.01;
const KARAOKE_SPEED_PREF = 'karaokeSpeed';
/**
 * How often a ceremony animation repaints (2.36) — about thirty frames a second.
 *
 * Only the nodes that moved are touched, so this is nothing like a re-render;
 * it is the same order of work as the karaoke's five-a-second
 * `bubble.update()`, and for the same reason: going through `render()` would
 * rebuild the whole stage and restart every other animation on it.
 */
const ANIM_FRAME_MS = 33;

/**
 * How long each word of a line stays lit, in order (2.8).
 *
 * Long words are held longer, and a word that closes a sentence is timed as if
 * it had two more characters — which is what puts a beat of silence at every
 * full stop instead of running the sentences together.
 *
 * Pure and exported: the beat, the speed and whoever is being addressed are the
 * only inputs, and the arithmetic is worth checking without a running player.
 */
export function wordDurations(text, { to = null, speed = 1 } = {}) {
  return speechWords(text, { to }).map((word) => {
    const chars = word.text.length + (word.endsSentence ? SENTENCE_PAUSE_CHARS : 0);
    return Math.round((WORD_BASE_MS + chars * WORD_CHAR_MS) / speed);
  });
}

/**
 * How long a beat is held: exactly as long as its words take to light, plus a
 * moment on the last one — so the line is always read out in full rather than
 * cut off by a fixed cap (2.8). A beat with no bubble has no words, and falls
 * back to the floor.
 */
export function beatMs(durations, speed = 1) {
  const total = durations.reduce((sum, ms) => sum + ms, 0);
  return Math.max(MIN_BEAT_MS, total + Math.round(900 / speed));
}

/**
 * The extra moment a thought card is held after its last word (4.7).
 *
 * A card is an interlude, not a line: the viewer has just been shown the inside
 * of somebody's head, and the beat's own 900ms tail — tuned for a line of
 * speech with the next one already coming — takes it away as soon as the last
 * word lights. This is that pause, and it is **divided by the playback speed**
 * like every other duration in the player rather than being a fixed wait, so
 * the slider still governs the whole of the pacing.
 */
export const CARD_TAIL_MS = 1500;

/**
 * How long a card is held: its words, the beat's own tail, and 4.7's pause.
 *
 * Pure and exported for the same reason `beatMs` is — the pacing is arithmetic
 * and is checked as arithmetic, without a running player.
 */
export function cardMs(durations, speed = 1) {
  return beatMs(durations, speed) + Math.round(CARD_TAIL_MS / speed);
}

/** Slider position (an exponent) to a playback speed, rounded to 2dp. */
export function sliderToSpeed(t) {
  const speed = 2 ** Number(t);
  const clamped = Math.min(KARAOKE_MAX_SPEED, Math.max(KARAOKE_MIN_SPEED, speed));
  return Math.round(clamped * 100) / 100;
}

/** …and back, so the slider opens where the pref left it. */
export function speedToSlider(speed) {
  const clamped = Math.min(KARAOKE_MAX_SPEED, Math.max(KARAOKE_MIN_SPEED, Number(speed) || 1));
  return Math.log2(clamped);
}

/**
 * A speed as a multiple, without trailing zeroes — the slider is continuous
 * now, so "1.4× faster" has to read as well as "2× faster" does.
 */
export function describeSpeed(speed) {
  const fmt = (n) => Number(n.toFixed(2)).toString();
  if (Math.abs(speed - 1) < 0.005) return 'Normal';
  return speed < 1 ? `${fmt(1 / speed)}× slower` : `${fmt(speed)}× faster`;
}
/**
 * Characters of a log line shown before it is clipped and made expandable
 * (1.22). Tuned against the log column, not against the sentence — at 150 a
 * clipped row was still six lines tall and read as no shorter at all — and set
 * to roughly what a speech bubble itself holds (2 lines of ~34), so the log
 * shows about as much as the stage does and the rest is one click away.
 */
const SHORT_TEXT = 70;

/**
 * How small the call info on the control bar may get (2.22). Below this it
 * would be better to say nothing than to say it illegibly.
 */
export const MIN_TRANSPORT_FONT_PX = 10.5;

/**
 * And how little room it may be given before it is dropped altogether (2.22).
 * Dragged to the far end, the buttons fill the bar on their own; a few pixels
 * of a model name is worse than none.
 */
export const MIN_TRANSPORT_TEXT_PX = 44;

/**
 * The font size that makes `needed` px of text fit `available` px (2.22), or
 * null when it already fits and nothing should be written.
 *
 * Pure, and separate from the element, because the interesting cases — a
 * transport squeezed to nothing, text far too long for its floor — are
 * arithmetic, not layout. Text width is very nearly linear in font size; the
 * 0.98 covers the rounding that is not, so one pass is enough and the fit
 * never has to loop on a measure.
 */
export function fitFontSize({ max, available, needed, min = MIN_TRANSPORT_FONT_PX }) {
  if (!available || !needed || needed <= available) return null;
  return Math.max(min, (max * available) / needed * 0.98);
}

/**
 * Everything a bug report about a failed day needs, as plain text (2.27).
 *
 * The error card already showed the message, the parsed OpenRouter fields and
 * the raw body — but retyping all of that into an issue is exactly the point at
 * which the useful half gets dropped. This assembles it, plus the context the
 * error object cannot know: which season and day, which phase, which call, and
 * on what terms the run was started.
 *
 * Pure and exported so the contents can be asserted without a clipboard — the
 * same reason `fitFontSize`, `sliderToSpeed` and `shortTease` are.
 *
 * @param {object}  options
 * @param {Error}   options.error
 * @param {object}  options.season
 * @param {object}  options.day
 * @param {?object} [options.phase]  the phase the failure happened in, if known
 * @param {?object} [options.call]   `{who, model, purpose}` of the failing call
 * @param {number}  [options.actionsPerPhase]
 * @param {boolean} [options.dryRun]
 * @param {number}  [options.entryCount]
 * @param {number}  [options.sceneCount]
 * @param {Date}    [options.at]
 * @param {?string} [options.userAgent]
 * @returns {string}
 */
export function debugReport({
  error, season, day, phase = null, call = null,
  actionsPerPhase = null, dryRun = false, entryCount = 0, sceneCount = 0,
  at = new Date(), userAgent = null,
}) {
  const fields = [
    ['When', at.toISOString()],
    ['Season', `${season?.name ?? '—'} (${season?.id ?? '—'})`],
    ['Day', String(day?.number ?? '—')],
    ['Phase', phase ? `${phase.time} — ${phase.title} (${phase.id})` : 'unknown'],
    ['Failing call', call
      ? `${call.who ?? '?'} → ${call.model ?? '?'}${call.purpose ? ` (${call.purpose})` : ''}`
      : 'not recorded'],
    ['Error type', error?.name ?? typeof error],
    ['HTTP status', error?.status ?? null],
    // 2.11 gives up after three; saying so is half the report.
    ['Attempts', error?.attempts ?? null],
    ['Run', `${dryRun ? 'dry run (scripted model)' : 'live OpenRouter'}`
      + (actionsPerPhase === null ? '' : `, ${actionsPerPhase} actions per phase`)],
    ['Crew', `Molly ${season?.molly?.modelId ?? '—'}, editor `
      + (hasEditor(season) ? season?.editor?.modelId ?? '—' : 'off')],
    ['Cast', (season?.players ?? []).map((player) => player.modelId).join(', ') || '—'],
    ['Progress', `${entryCount} log entries, ${sceneCount} scenes`],
    ['Browser', userAgent],
  ].filter(([, value]) => value !== null && value !== undefined && value !== '');

  const width = fields.reduce((max, [label]) => Math.max(max, label.length), 0);
  const lines = [
    'TreacherousToads — generation failure',
    '',
    ...fields.map(([label, value]) => `${label.padEnd(width)}  ${value}`),
    '',
    'Message',
    indent(error?.message ?? String(error)),
  ];

  // The parsed OpenRouter fields (2.7): `message` is often the useless half and
  // `raw` the half that says what to do, so both go in, named.
  const detail = error?.detail ?? null;
  if (detail) {
    const shown = Object.entries(detail).filter(([, value]) => value !== null && value !== '');
    if (shown.length) {
      lines.push('', 'Detail', ...shown.map(([key, value]) => indent(`${key}: ${value}`)));
    }
  }

  // Which call this actually was, on OpenRouter's side (2.35). The generation
  // id is what you type into openrouter.ai/activity to see the call itself, and
  // `provider` is the only field that says who served it — a routed request can
  // reach any of a dozen providers under the same model id, and which one it
  // reached is most of the answer when the fault is a format that was ignored.
  const info = error?.callInfo ?? null;
  if (info) {
    const shown = Object.entries(info).filter(([, value]) => value !== null && value !== '');
    if (shown.length) {
      lines.push('', 'OpenRouter call', ...shown.map(([key, value]) => indent(`${key}: ${value}`)));
    }
  }

  // Which models are failing structured output, and how often (2.35). One bad
  // answer is a bad moment; the same model twenty times is a seat to change.
  const health = Array.isArray(error?.modelHealth) ? error.modelHealth : null;
  if (health?.length) {
    lines.push('', 'Structured-output failures this session', ...health.map(
      ({ model, failures, hopeless }) => indent(
        `${model}: ${failures}${hopeless ? '  ← not honouring JSON; change this seat' : ''}`,
      ),
    ));
  }

  // Verbatim, never truncated (2.7) — the actionable sentence is at the end.
  // For an InvalidJsonError this is what the model said *instead* of JSON,
  // which the report used to omit entirely: the parser's complaint about
  // "line 1 column 1" was the whole of the evidence (2.35).
  if (typeof error?.body === 'string' && error.body && error.body !== error.message) {
    lines.push('', `Raw response (${error.body.length} chars)`, indent(error.body));
  }

  return lines.join('\n');
}

function indent(text) {
  return String(text).split('\n').map((line) => `  ${line}`).join('\n');
}

// The log column is draggable; these are px because the type scale is 156% and
// a rem-based width would swallow the stage (see CLAUDE.md, "Fitting the window").
const LOG_WIDTH_PREF = 'playerLogWidth';
const DEFAULT_LOG_WIDTH = 380;
const MIN_LOG_WIDTH = 220;
const MAX_LOG_WIDTH = 900;
const MIN_STAGE_WIDTH = 360;

/**
 * Who the stage puts in a shot: the ids of everyone any of its beats was
 * witnessed by, plus whoever spoke.
 *
 * Pure and exported so a test can ask the stage the same question the prompts
 * are asked (iteration 27). An entry's `audience` is captured when it is
 * appended and never recomputed — which is the right rule, because people move
 * — so a shot's cast is a **union** over its beats: anybody who was in the room
 * for one line of it is drawn for the whole of it. That is exactly how a player
 * taken in the night stayed on screen while every prompt from that line onward
 * said they were gone.
 *
 * @param {?object} scene
 * @returns {Set<string>} player ids (and `molly`, when she was there)
 */
export function stageCast(scene) {
  const beats = scene?.beats ?? [];
  const present = new Set(beats.flatMap((beat) => beat.audience ?? []));
  for (const beat of beats) if (beat.actorId) present.add(beat.actorId);
  return present;
}

/**
 * Which beats get a bubble, and therefore get read out word by word (2.29).
 *
 * One predicate, because three places have to agree about it: the stage draws
 * the bubble, `beatWordDurations` paces the karaoke through it, and
 * `beatDuration` holds the beat for exactly as long as that takes. When the
 * bubble said yes and the pacing said no — which is what `act` used to do — the
 * line went out fully lit and was gone in `MIN_BEAT_MS`.
 *
 * `move`, `emote` and `idle` stay captions: they are the camera describing the
 * room, not a line the frog produced.
 */
export function bubbleKind(beat) {
  if (!beat) return null;
  if (beat.kind === 'say' || beat.kind === 'host') return 'speech';
  // A handled prop is narration — the same box, dotted and italic (2.29).
  if (beat.kind === 'act') return 'act';
  return null;
}

/**
 * Is this node somewhere a keystroke means a character rather than a command?
 * (section 12 point 2)
 *
 * The Spacebar shortcut is on `document`, so every field in the app is in its
 * path — and a shortcut that eats the space out of a season name is worse than
 * no shortcut. Asked of the event's own target rather than of
 * `document.activeElement`: a synthetic event is the only way a test can put a
 * key anywhere, and the two agree for every real keystroke.
 *
 * `isContentEditable` covers a `contenteditable` ancestor as well as the node
 * itself, which is the case a tag-name list cannot see. A `<select>` is on the
 * list because Space opens it; a checkbox or a button is deliberately **not** —
 * there the browser's own Space is a click, and `preventDefault` would break it,
 * which is why the handler checks for that separately.
 */
export function isTypingTarget(node) {
  if (!node || node.nodeType !== 1) return false;
  if (node.isContentEditable) return true;
  const tag = node.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

/**
 * Would the browser's own Space on this node do something worth keeping?
 *
 * A focused `<button>` (and anything with `role="button"`) is activated by
 * Space, so swallowing the key there would stop the transport's own buttons
 * working from the keyboard — press Play with the mouse, then Space, and the
 * shortcut would fight the focus ring it just left behind. Space on a button is
 * a click, and a click on the Play button already toggles playback.
 */
export function isActivatableTarget(node) {
  if (!node || node.nodeType !== 1) return false;
  return node.tagName === 'BUTTON' || node.getAttribute?.('role') === 'button';
}

export function dayView({ params, film = false }) {
  const season = getSeason(params.seasonId);
  const day = season ? getDay(season.id, params.dayNumber) : null;

  if (!season || !day) {
    return el(
      'section',
      { class: 'page' },
      el(
        'div',
        { class: 'card empty-state' },
        el('h2', {}, 'No such day'),
        el('a', { class: 'btn btn-ghost', href: '#/' }, 'Back to seasons'),
      ),
    );
  }

  const phases = phasesForDay(day.number);
  const phaseById = new Map(phases.map((phase) => [phase.id, phase]));

  /**
   * Filming (section 20): the same view, driven at a *virtual* time instead of
   * by its own timers, so a day can be rendered to a video faster than it
   * plays. Null for the player — every branch on it below is a no-op then.
   *
   * `now` is the episode time being filmed, in ms, and `arrivals` is when each
   * of the four things that animate in last arrived: the beat (and with it
   * every per-beat entrance and the ceremony clock), the chart's round, the
   * card and the roster's cast. They are exactly the four freshness keys the
   * player already keeps; a film needs *when* as well as *whether*, because it
   * paints an entrance part-way through rather than letting CSS run it.
   */
  const filming = film
    ? { now: 0, arrivals: { beat: 0, chart: 0, card: 0, roster: 0 }, ceremonyUntil: -Infinity }
    : null;

  const state = {
    scenes: [...(day.scenes ?? [])],
    entries: [...(day.log?.entries ?? [])],
    cursor: 0,
    beat: 0,
    playing: false,
    session: null,
    generating: false,
    status: day.status,
    // Where a stopped run got to, so it can be picked up rather than restarted
    // (1.10). Survives a reload because it is stored with the day.
    checkpoint: day.checkpoint ?? null,
    // One snapshot per action, so any line can be regenerated from (2.2).
    checkpoints: [...(day.checkpoints ?? [])],
    error: null,
    /** The failure report, on screen only when the clipboard refused it (2.27). */
    uncopiedReport: null,
    logOpen: true,
    // Hidden rooms are on from the start (2.19). Molly's notebook, the floor's
    // record and the call log are what explain a day, and the person watching
    // this is the person building it; the checkbox is now for turning the
    // debug channel *off*, not on.
    showInvisible: true,
    removals: [],
    winner: season.winner ?? null,
    expanded: new Set(),
    // Which word of the current line is lit (2.8). Survives a re-render, so a
    // generation event does not snap the highlight back to the start.
    word: 0,
    /**
     * Which inner-thought card is up (2.41, 2.42, 2.49), or null for none.
     *
     * A card is an **interlude**: it belongs to the beat on screen and plays
     * after that beat's own line, so the playhead is `(cursor, beat, thought)`
     * rather than `(cursor, beat)`. It lives in view state for the same reason
     * `word` and `animT` do — the stage is rebuilt on every render, and the wait
     * ticker renders once a second while generating, so a render that did not
     * move the playhead has to put the card back exactly where it was.
     *
     * Nothing about it is stored on the day: the cards are derived from the log
     * every time, like the charts and the choosing's walk.
     */
    thought: null,
    /**
     * …and how far through a ceremony animation the stage has got (2.36, and
     * every animation on the registry since), for exactly the same reason: an
     * animation is a clock, the stage is rebuilt on every render, and a render
     * that lands mid-circuit has to put it back where it was rather than at
     * the start.
     */
    animT: 0,
    // The log list is rebuilt every render, so its scroll offset lives here.
    logScroll: 0,
    /**
     * …and so is every scroll box *inside* an expanded payload (2.26): a
     * prompt, a response, a JSON dump. Keyed by panel, entry and property
     * path, because the nodes themselves are new on every frame — and while
     * generating there is a frame every second, which threw a prompt the user
     * was reading straight back to its first line.
     */
    detailScroll: new Map(),
    /**
     * …and so is the phase timeline (4.5), which is the same pattern a third
     * time and the only one of the three that scrolls sideways. Clicking a
     * step renders, so without this every click on the bar sent the bar itself
     * back to the first phase of the day.
     */
    timelineScroll: 0,
    // What the last run was started with, so "Try again" matches it (2.11).
    lastDryRun: false,
    lastActionsPerPhase: DEFAULT_ACTIONS_PER_PHASE,
    logWidth: Number(getPref(LOG_WIDTH_PREF, DEFAULT_LOG_WIDTH)) || DEFAULT_LOG_WIDTH,
    dragging: false,
  };

  let playTimer = null;
  /**
   * Set by the three things that move the playhead on purpose — playback, a
   * jump to a scene, a line step — and consumed by the next render, which is
   * the only time the log panel is allowed to scroll itself (2.13, 2.15).
   */
  let followLog = false;
  /**
   * Which beat the emotion pop last played for (2.21), so a render that did
   * not move the playhead leaves the face where it settled.
   */
  let poppedBeatKey = null;
  /**
   * …and which round or tally the chart last animated for (2.33). A chart is
   * continuous, so this is keyed on what it *shows*, not on the playhead.
   */
  let chartedKey = null;
  /**
   * …and which inner-thought card last animated in (2.41). Keyed on the card,
   * not on the playhead, for the same reason the chart is: a card that animated
   * on every render would replay once a second while generating.
   */
  let thoughtedKey = null;
  /**
   * …and which cast the roster last animated for (section 7 point 3). Keyed on
   * who is in it rather than on the playhead: it is continuous like the chart,
   * so it rises when the camera moves to a different set of players and holds
   * still for every line of a shot.
   */
  let rosteredKey = null;
  // There is no key for the preferences (section 14, moved onto the roster by
  // section 18 point 3): they are a column on the roster's own rows now, so
  // `rosteredKey` is the key they animate against, and a value *arriving* is
  // answered by `row.fresh` — a function of the playhead, which needs no key at
  // all (2.50, 4.6a).
  /** Steps the speech bubble's highlight from word to word (2.8). */
  let wordTimer = null;
  /**
   * The one ceremony ticker (2.36, 2.37, 2.39): which animation is running, the
   * frame handle, when it started, how long it runs for, and the stage data it
   * is running over.
   *
   * There is exactly one of these however many animations the registry holds —
   * at most one owns a beat, so a second ticker would be a second copy of the
   * same six variables and a second way to get the `freshBeat` rule wrong.
   *
   * A wall clock rather than a frame count, so a dropped frame shortens nothing
   * and the animation ends where it is meant to. It is started **once per
   * beat**, from the same `freshBeat` test the emotion pop uses — the wait
   * ticker re-renders once a second while generating, and an animation that
   * restarted on every one of those would be worse than no animation at all.
   */
  let animCeremony = null;
  let animTimer = null;
  let animStartedAt = 0;
  let animDuration = 1;
  /** How far past `t = 1` this one still needs; see each module's `end`. */
  let animEndT = 1;
  /** A moment on the last frame, so an animation does not end the instant it finishes. */
  const ANIM_TAIL_MS = 700;
  let animScene = null;
  /** Ticks once a second while a model call is outstanding. */
  let waitTimer = null;
  /** Puts the "Copied" label on the debug button back (2.27). */
  let copyTimer = null;
  /** Replaced while a divider drag is in flight; see renderDivider. */
  let endDrag = () => {};
  const root = el('section', { class: 'page player-page' });

  // ---------------------------------------------------------------- playback

  function stopPlayback() {
    state.playing = false;
    if (playTimer) clearTimeout(playTimer);
    playTimer = null;
    stopKaraoke();
  }

  function stopKaraoke() {
    clearTimeout(wordTimer);
    wordTimer = null;
  }

  /**
   * Lights the bubble's words one at a time, in place (2.8).
   *
   * It drives the bubble node directly rather than going through `render()`:
   * a re-render per word would rebuild the whole stage five times a second and
   * restart the emotion pop with it. `state.word` is kept so that a render
   * caused by something else — a generation event — redraws the bubble where
   * the highlight had got to instead of snapping back to the first word.
   */
  function startKaraoke() {
    stopKaraoke();
    const beat = currentBeat();
    // A chain of timeouts rather than one interval: every word is held for a
    // different length now, so there is no single tick to run on.
    const durations = beatWordDurations(beat);
    if (!state.playing || durations.length < 2) return;

    const step = () => {
      if (state.word >= durations.length - 1) return stopKaraoke();
      state.word += 1;
      // An inner-thought card is up *instead* of the bubble, never beside it
      // (2.41), so one of these two is on screen and never both. Both own their
      // own repaint for the same reason: going through `render()` would rebuild
      // the whole stage five times a second.
      (root.querySelector('.thought-layer') ?? root.querySelector('.iso-bubble'))
        ?.update?.(state.word);
      wordTimer = setTimeout(step, durations[state.word]);
    };
    // The wait before leaving a word is that word's own duration, so a restart
    // mid-line (the speed slider) picks up correctly from wherever it is.
    wordTimer = setTimeout(step, durations[state.word] ?? durations[0]);
  }

  function currentScene() {
    return state.scenes[state.cursor] ?? null;
  }

  /** The playback speed the user has chosen (2.17). */
  function karaokeSpeed() {
    // A video plays at 1× (section 20): the slider is how this viewer likes to
    // watch, and a file is watched by somebody else.
    if (filming) return 1;
    return Number(getPref(KARAOKE_SPEED_PREF, 1)) || 1;
  }

  /** This beat's per-word timings, at the speed the user picked. */
  function beatWordDurations(beat) {
    // While a card is up it is the thing being read out, and the beat's own
    // line has already been read (2.41). One playhead, so one set of timings.
    const card = currentThought();
    if (card) return wordDurations(card.text, { speed: karaokeSpeed() });
    // A beat with no bubble — a move, a face, a silence — has nothing to read
    // out, so it keeps the floor it always had.
    if (!bubbleKind(beat)) return [];
    return wordDurations(beat.text, {
      to: beat.toId ? nameOf(beat.toId) : null,
      speed: karaokeSpeed(),
    });
  }

  /** The animation that owns this beat, if any (2.36 and the registry since). */
  function activeCeremony(beat) {
    // **The marker comes from the log, not from the beat.** `toBeat()` copies a
    // fixed set of fields and deliberately not `detail` — an episode would
    // otherwise carry every prompt payload in the day — so `beat.detail` is
    // *always* undefined, and the original `beat?.detail?.walk` test never once
    // fired: the walk fell back to `MIN_BEAT_MS` and was cut at three seconds,
    // a sixth of the way round the table.
    //
    // Going through the registry is also the right coupling rather than just a
    // working one: it is the same lookup the stage uses to decide whether to
    // animate, so the hold and the animation cannot disagree again.
    return beat ? ceremonyFor(state.entries, beat.id) : null;
  }

  /**
   * The inner-thought cards attached to a beat (2.41, 2.42, 2.49), in order.
   *
   * Read out of `state.entries` by id, never off the beat: `toBeat()` copies a
   * fixed set of fields and deliberately **not** `detail`, so `beat.detail` is
   * always undefined — the trap that cost the choosing's walk a whole
   * iteration. `itemsUpTo`, `choosingFor` and `chartFor` all do the same.
   */
  function beatThoughts(beat) {
    if (!beat) return [];
    return thoughtsFor(state.entries, beat.id, {
      nameOf, modelOf, colorOf: seatColorOf, seatOf, roleBefore: roleBeforeToday,
    });
  }

  /**
   * Everybody a thought could name, with the colour to mark them in
   * (section 12 point 1).
   *
   * The **season's** cast rather than the shot's, and that is the same
   * distinction `seatColorOf` draws for the addressee chip (8.2): a thought can
   * name somebody who is not in the room, or who left the game yesterday, and
   * the marking is about who the word *is*, not about who is on the stage. It
   * is not `stageCast` and it must not become it.
   *
   * `player.removed` is deliberately not filtered either — a card rewatched
   * from day 2 is about the day the person was still playing, which is
   * `roleAt`'s trap one field over.
   *
   * Molly is on it. She has no seat, so `seatColorOf` answers `HOST_COLOR` for
   * her, exactly as it does on a line addressed to her; and players talk about
   * her constantly.
   */
  function mentionableCast() {
    return [
      ...season.players.map((player) => ({
        id: player.id, name: nameOf(player.id), color: seatColorOf(player.id),
      })),
      { id: 'molly', name: nameOf('molly'), color: seatColorOf('molly') },
    ];
  }

  /**
   * The role a player already had when **this day** began (5.12), or null.
   *
   * `roleAt` takes the *moment* off the log and needs this only for a day whose
   * log does not contain the choosing at all. Day 1 is that day — its choosing
   * is in its own evening — so this deliberately answers null there however far
   * the season has since got, which is the whole reason the badge cannot appear
   * on a day-1 morning card. From day 2 the roles were dealt before the day
   * started and have not moved since (roles are only ever dealt on the evening
   * of day 1), so the season's own record is exact rather than merely current.
   */
  function roleBeforeToday(playerId) {
    if (day.number <= 1) return null;
    return season.players.find((candidate) => candidate.id === playerId)?.role ?? null;
  }

  /**
   * Which team each player is on **at this beat** (section 19 point 1), as a
   * function of a player id: `TOAD`, `FROG` or null.
   *
   * "As soon as the Toads team is formed" is `roleAt`'s own answer, reused
   * whole rather than written again — the moment off the log always, the answer
   * withheld for the length of the choosing's eyes-shut window and given on the
   * line that opens everyone's eyes, and `roleBeforeToday` only from day 2. That
   * is 5.12's rule, and 14.2 already took it for the Toads plate; a third lookup
   * of the same fact would be the first one to disagree with the other two.
   *
   * Memoised per call, because the stage, the bubble and the roster all ask
   * about the same players on the same render, and `roleAt` walks the log up
   * to the beat each time.
   *
   * **Molly is nobody's team, and that does need a clause.** `roleAt` answers
   * "everybody Molly did not touch is a Frog" once the choosing has happened,
   * and it is asked about players — so asked about her it says `FROG`, and her
   * own speech bubble would wear a green dot. Only the cast is asked.
   */
  function teamsAt(beat) {
    const known = new Map();
    return (playerId) => {
      if (!beat || !playerId) return null;
      if (!season.players.some((player) => player.id === playerId)) return null;
      if (!known.has(playerId)) {
        known.set(playerId, roleAt(state.entries, beat.id, playerId, { roleBefore: roleBeforeToday }));
      }
      return known.get(playerId);
    };
  }

  /**
   * The phase title card riding a beat (5.1), or null.
   *
   * Read out of `state.entries` by id like every other overlay, and for the same
   * reason: `toBeat()` copies a fixed set of fields and deliberately **not**
   * `detail`, so Molly's line is only ever reachable from the log. That is the
   * trap that cost the choosing's walk a whole iteration.
   */
  function titleCard(beat) {
    if (!beat) return null;
    return titleFor(state.entries, beat.id, {
      phaseOf: (phaseId) => phaseById.get(phaseId) ?? null,
      locationNameOf: (locationId) => getLocation(locationId)?.name ?? locationId,
    });
  }

  /**
   * The card announcing a boat (5.13), on the first beat of that boat's leg.
   *
   * `boatCount` comes off the **size of the cast**, not out of the log: while a
   * day generates the later boats have not been reached yet, so counting the
   * boat rooms the log has met would print "1 of 1" over boat one and "2 of 2"
   * over boat two. The arrival is day 1, where nobody has been removed yet, and
   * `season.players[n].removed` is *current* state anyway — the trap `roleAt`
   * exists for — so the cast's own length is both exact and stable.
   */
  function boatCard(beat) {
    if (!beat) return null;
    return boatCardFor(state.entries, beat.id, {
      phaseOf: (phaseId) => phaseById.get(phaseId) ?? null,
      boatCount: Math.max(1, Math.ceil(season.players.length / BOAT_CAPACITY)),
    });
  }

  /** The card on screen right now, or null when the beat's own line is. */
  function currentThought() {
    if (state.thought === null) return null;
    return beatThoughts(currentBeat())[state.thought] ?? null;
  }

  /**
   * How long a beat is held.
   *
   * Normally that is exactly as long as its words take to light (2.8). The
   * exceptions are the ceremony animations (2.36, 2.37, 2.39): each hangs on a
   * `system` line with no bubble and no words, which would fall back to
   * `MIN_BEAT_MS` and cut the animation off part-way through. Those beats *are*
   * the animation, so they are stretched to hold it — the only place playback
   * waits for something other than a line being read out.
   */
  function beatDuration(beat) {
    const natural = beatMs(beatWordDurations(beat), karaokeSpeed());
    // A card is held for as long as its own words take, by the same arithmetic
    // — so the playback-speed slider drives it (2.41) — **plus 4.7's pause**,
    // which is the one thing a card is held for that a line is not: it is an
    // interlude and the viewer needs a moment with it after the last word. That
    // pause is scaled by the same speed, so it is still one slider.
    //
    // Checked before the ceremony hold: a card plays *after* its beat's own
    // line, so a card riding a beat that also carries an animation must not
    // inherit that animation's stretch.
    if (currentThought()) return cardMs(beatWordDurations(beat), karaokeSpeed());
    // A title card (5.1) rides a header, which has no words at all — so without
    // this the card would be gone in `MIN_BEAT_MS`, which is the exact shape of
    // the bug that cut the choosing's walk off a sixth of the way round the
    // table. Never a replacement for the ceremony hold below: the Toads
    // Meeting's header carries both, so the two are taken as a maximum.
    const titled = titleCard(beat) ? Math.round(TITLE_HOLD_MS / karaokeSpeed()) : 0;
    const active = activeCeremony(beat);
    if (!active || !active.ceremony.animates(active.data)) return Math.max(natural, titled);
    // The bound is `maxEnd`, taken from the arithmetic rather than from a built
    // scene: this is called to *schedule* the beat and the scene is not built
    // until the render, so reading `end(scene)` here would depend on which ran
    // first. The ticker still stops on the exact `end`, and the few hundred ms
    // between them are a pause on the last frame, which is the right way round
    // to be wrong. `active.data` goes with it because one bound is a function
    // of it (4.6: the field holds a label per prop, and the prop count is on
    // the log rather than in a constant).
    return Math.max(
      natural,
      titled,
      Math.round(ceremonyMs(active.ceremony, active.data, ANIM_TAIL_MS) / karaokeSpeed()),
    );
  }

  /**
   * Starts one animation, and keeps painting it without going through
   * `render()`.
   *
   * The same discipline as the karaoke: a re-render per frame would rebuild the
   * whole stage thirty times a second and restart every other animation on it.
   * `paint` moves only the nodes that moved.
   */
  function startAnim(ceremony, scene) {
    stopAnim();
    animCeremony = ceremony;
    animScene = scene;
    state.animT = 0;
    // `animDuration` stays the time for `t = 1`, so the pace never changes with
    // the cast; `animEndT` is how far past that this particular scene needs.
    // Speeding it up to fit a fixed window would have been the other way to fix
    // that, and it would make the walk hurry for a big cast.
    animEndT = ceremony.end(scene);
    animDuration = Math.max(1, ceremony.durationMs / karaokeSpeed());
    animStartedAt = Date.now();
    animTimer = setTimeout(tickAnim, ANIM_FRAME_MS);
  }

  /**
   * One frame.
   *
   * A `setTimeout` chain rather than `requestAnimationFrame`, and the position
   * read off the clock rather than counted in frames: the first because rAF
   * does not run at a useful rate in the headless browser the tests are driven
   * from — an animation nobody can check is an animation that will quietly
   * break — and the second because a dropped frame must not make it take longer
   * than the beat that is being held open for it.
   */
  function tickAnim() {
    animTimer = null;
    if (!animScene || !animCeremony) return;
    state.animT = Math.min(animEndT, (Date.now() - animStartedAt) / animDuration);
    const svg = root.querySelector('.iso-stage');
    if (svg) animCeremony.paint(svg, animCeremony.frame(state.animT, animScene));
    // Each animation's own `frame` clamps at its end, so the frames past `t = 1`
    // hold the last pose rather than running on.
    if (state.animT >= animEndT) return;
    animTimer = setTimeout(tickAnim, ANIM_FRAME_MS);
  }

  function stopAnim() {
    clearTimeout(animTimer);
    animTimer = null;
    animScene = null;
    animCeremony = null;
  }

  function advance() {
    // Interludes first (2.41): a beat's cards play *after* its own line and
    // before the next beat, which is what "show these one by one, and then
    // continue the episode" asks for. `followLog` is deliberately not set — the
    // log panel follows the playhead, and a card belongs to the row already
    // highlighted, so scrolling for one would move the list under the reader
    // for no reason.
    const cards = beatThoughts(currentBeat());
    const nextCard = state.thought === null ? 0 : state.thought + 1;
    if (nextCard < cards.length) {
      state.thought = nextCard;
      state.word = 0;
      render();
      startKaraoke();
      playTimer = setTimeout(advance, beatDuration(currentBeat()));
      return;
    }
    // Every card of this beat has now played.
    //
    // **`state.thought` is deliberately not cleared here** — that one line was
    // the whole of the card that kept popping up (section 3, bug 6). Clearing
    // it before knowing whether the playhead can actually move meant that both
    // of the "caught up with generation" retries below — which reschedule
    // `advance` every 500ms and move nothing — came back to a null `thought`,
    // stepped straight into card 0 again, and replayed the entire interlude:
    // the entrance animation, the karaoke from word one, all of it, for as long
    // as the next line took to generate. The guard on the *animation*
    // (`thoughtedKey`) was innocent and correct; the playhead was moving.
    //
    // So the reset belongs with the move it describes, and lives beside the
    // `state.word = 0` at the bottom that says the same thing about the line.

    const scene = currentScene();
    if (!scene) {
      // Caught up with generation — wait for more scenes rather than stopping.
      if (state.generating) {
        playTimer = setTimeout(advance, 500);
        return;
      }
      // No beat at all, so there is no card either.
      state.thought = null;
      stopPlayback();
      render();
      return;
    }

    if (state.beat < scene.beats.length - 1) {
      state.beat += 1;
    } else if (state.cursor < state.scenes.length - 1) {
      state.cursor += 1;
      state.beat = 0;
    } else if (state.generating) {
      playTimer = setTimeout(advance, 500);
      return;
    } else {
      // The end of what there is. Playback stops where it stopped — on the last
      // card, if that is where it was — rather than throwing it off the screen
      // and putting the line back under it.
      stopPlayback();
      render();
      return;
    }

    // A new line starts unspoken, with none of the previous beat's cards up,
    // and its karaoke starts with it.
    state.thought = null;
    state.word = 0;
    followLog = true;
    render();
    startKaraoke();
    playTimer = setTimeout(advance, beatDuration(currentBeat()));
  }

  /**
   * How much of the beat on screen is left, from the word the highlight has
   * actually reached.
   *
   * `play()` resumes rather than restarts (section 3, bug 3), so holding the
   * beat for its *whole* length would leave the playhead sitting on a line that
   * finished reading itself out seconds earlier. A beat with nothing to read
   * out — a ceremony, a move, a face — has no words to be part-way through, so
   * it keeps the hold `beatDuration` gives it, animation stretch and all.
   */
  function beatRemainingMs(beat) {
    const durations = beatWordDurations(beat);
    if (!state.word || state.word >= durations.length) return beatDuration(beat);
    // A card resumed part-way still owes its pause at the end (4.7) — the
    // interlude is not over the instant its last word lights.
    const left = durations.slice(state.word);
    return currentThought()
      ? cardMs(left, karaokeSpeed())
      : beatMs(left, karaokeSpeed());
  }

  function play() {
    if (!state.scenes.length) return;
    state.playing = true;
    // **Play does not move the playhead; it starts the clock.** Neither
    // `state.thought` nor `state.word` is touched here (section 3, bug 3).
    //
    // It used to clear the card, on the grounds that "play resumes on the
    // *line*, never in the middle of an interlude" — but that is the rule for
    // putting the playhead somewhere *fresh*, which is `goToScene()`'s job and
    // still what it does. Pressing Play after deliberately pausing on a card is
    // the opposite request: resume from where you stopped. Clearing it dropped
    // the playhead onto the line the card hangs off, so the line already heard
    // was read out again and the whole interlude played again after it.
    //
    // `state.word` goes with it, and for the same reason rather than a
    // different one: a card's scroll (2.41) and a bubble's two-line window
    // (2.8) are both derived from the lit word, so resetting it to zero threw
    // the reader back to the top of whichever of the two was on screen. The
    // documented rule was already "every place that changes the beat resets
    // it"; play changes no beat. Landing somewhere fresh still starts at word
    // one — `goToScene` and `stepLine` both set it, and both say why.
    render();
    startKaraoke();
    playTimer = setTimeout(advance, beatRemainingMs(currentBeat()));
  }

  /**
   * What the Play button does, and the one path the Spacebar takes too
   * (section 12 point 2).
   *
   * Extracted rather than reimplemented: a key that "also plays" is a second
   * definition of playing, and the two would drift the first time the button
   * learned a fourth case. Including the empty-day branch is deliberate — the
   * button is the primary control on this page and on a day with nothing in it
   * it asks to generate, which is not destructive (every path that clears a day
   * still goes through `confirmDiscardDay`, 2.16).
   */
  function togglePlay() {
    if (!state.scenes.length && !state.generating) return openGenerateDialog();
    if (state.playing) { stopPlayback(); render(); } else play();
    return undefined;
  }

  function goToScene(index, beat = 0) {
    stopPlayback();
    followLog = true;
    state.cursor = Math.max(0, Math.min(state.scenes.length - 1, index));
    state.beat = beat;
    // Paused on a line, the whole line is readable — the highlight is for
    // playback, not a way to hide half a sentence from someone who stopped.
    //
    // **This is where the playhead is put somewhere fresh, so this is where it
    // is reset**, and `play()` deliberately no longer does either of these
    // (section 3, bug 3). Clicking a log row means "take me to that line", and
    // a card is not the line; pressing Play means "carry on from here".
    state.word = 0;
    state.thought = null;
    render();
  }

  /** The line on screen right now, or null before anything is generated. */
  function currentBeat() {
    return currentScene()?.beats[state.beat] ?? null;
  }

  /**
   * One line back or forward, across scene boundaries (2.1).
   *
   * The transport used to move a whole scene at a time, which with no editor is
   * a whole room's worth of talk. Stepping a line is what the log panel already
   * does on click; these are the same move without having to find the row.
   */
  function stepLine(delta) {
    stopPlayback();

    // **A card is a position of the playhead** (2.41), so the transport steps
    // onto and off one exactly as playback does — otherwise the step buttons
    // and `advance()` would disagree about what comes next. Paused on a card,
    // the whole thought is readable: `state.word` goes back to 0 and the
    // highlight is for playback (the same rule as `goToScene`).
    const here = beatThoughts(currentBeat());
    const at = state.thought;
    if (delta > 0 && at === null && here.length) return toThought(0);
    if (delta > 0 && at !== null && at < here.length - 1) return toThought(at + 1);
    if (delta < 0 && at !== null) return toThought(at === 0 ? null : at - 1);

    let cursor = state.cursor;
    let beat = state.beat + delta;
    while (beat < 0) {
      if (cursor === 0) { beat = 0; break; }
      cursor -= 1;
      beat += state.scenes[cursor].beats.length;
    }
    while (beat > (state.scenes[cursor]?.beats.length ?? 1) - 1) {
      if (cursor >= state.scenes.length - 1) { beat = state.scenes[cursor].beats.length - 1; break; }
      beat -= state.scenes[cursor].beats.length;
      cursor += 1;
    }
    state.cursor = cursor;
    state.beat = Math.max(0, beat);
    state.word = 0;
    // Stepping *back* lands on that beat's last card rather than on its line,
    // so a step forward and a step back are inverses of each other.
    const landing = beatThoughts(currentBeat());
    state.thought = delta < 0 && landing.length ? landing.length - 1 : null;
    followLog = true;
    render();
  }

  /** Moves the playhead within the beat, onto a card or back off it. */
  function toThought(index) {
    state.thought = index;
    state.word = 0;
    followLog = true;
    render();
  }

  /** True when there is a line — or a card (2.41) — before / after the one on screen. */
  function hasLine(delta) {
    if (!state.scenes.length) return false;
    const cards = beatThoughts(currentBeat()).length;
    if (delta < 0) {
      return state.thought !== null || state.cursor > 0 || state.beat > 0;
    }
    return (state.thought === null ? cards > 0 : state.thought < cards - 1)
      || state.cursor < state.scenes.length - 1
      || state.beat < (currentScene()?.beats.length ?? 1) - 1;
  }

  // -------------------------------------------------------------- generation

  function persist(status) {
    saveDayProgress(season.id, day.number, {
      scenes: state.scenes,
      log: state.session?.log,
      status,
      checkpoint: state.checkpoint,
      checkpoints: state.checkpoints,
      competition: day.competition ?? null,
      competitionResult: day.competitionResult ?? null,
    });
    savePlayers(season.id, season.players);
    // Roles, removals and the sealed envelope are decided mid-run, so they are
    // written back on every save rather than only at the end.
    saveOutcome(season.id, {
      players: season.players,
      overnight: day.overnight ?? null,
      dayNumber: day.number,
      winner: state.winner,
      pastCompetitions: season.pastCompetitions,
    });
  }

  function onEvent(event) {
    if (event.type === 'entry') {
      state.entries.push(event.entry);
    } else if (event.type === 'scenes') {
      const first = state.scenes.length === 0;
      state.scenes.push(...event.scenes);
      // The first scenes are the cue to start rolling (1.3).
      if (first && !state.playing) play();
    } else if (event.type === 'checkpoint') {
      // Every checkpoint joins the list a "regenerate from this line" searches
      // (2.2). Only a phase boundary is written to disk: saving the whole day
      // log after every single line would make generation crawl.
      state.checkpoints.push(event.checkpoint);
      if (event.scope !== 'action') {
        // A phase finished cleanly: the point a stopped run comes back to.
        state.checkpoint = event.checkpoint;
        persist('generating');
      }
    } else if (event.type === 'error') {
      state.error = event.error;
      state.generating = false;
      stopPlayback();
    } else if (event.type === 'removal') {
      state.removals.push(event);
    } else if (event.type === 'done') {
      state.generating = false;
      state.status = 'generated';
      state.winner = event.winner ?? null;
      persist('generated');
    }
    render();
  }

  /**
   * Starts a run. With `resume`, the day's checkpoint is loaded and generation
   * carries on from the phase after the last complete one (1.10); everything
   * generated after that point is discarded and made again. Without it, the day
   * starts over from breakfast.
   */
  async function startGeneration({ dryRun, actionsPerPhase, mode, resume = false, from = null }) {
    state.error = null;
    state.uncopiedReport = null;
    // Remembered so "Try again" after a failure (2.11) runs on the same terms
    // rather than silently reverting to a live run or the default budget.
    state.lastDryRun = Boolean(dryRun);
    state.lastActionsPerPhase = actionsPerPhase ?? DEFAULT_ACTIONS_PER_PHASE;
    state.session = createSession({
      season, day, dryRun, actionsPerPhase, onEvent,
      resume,
      from,
      scenes: state.scenes,
    });
    // Anything the rewind un-generated must stop being offered as a place to
    // rewind to, or a second regenerate would aim at a line that no longer
    // exists (2.2).
    if (from) {
      state.checkpoints = state.checkpoints.filter((one) => one.nextId <= from.nextId);
    }
    state.scenes = [...state.session.scenes];
    state.entries = [...state.session.log.entries];
    if (from) {
      // **After a rewind the playhead lands on the last surviving line** (3.8).
      //
      // It used to land at `state.beat = 0` of whatever shot the clamp below
      // picked, which is wrong twice over. With no editor a shot is a whole
      // room's worth of talk, so the top of it is dozens of lines back from the
      // line the user pointed at; and when the trim left the last shot in the
      // phase *before* — a line inside a ceremony, or above the phase's first
      // action — the player visibly jumped a phase back, which is the report.
      //
      // The last line the episode still holds is exactly where generation
      // carries on, so the new lines arrive directly under the playhead; and in
      // 2.12's exact case it *is* the line that was picked. Found from the
      // trimmed episode rather than computed, because the trim is the truth
      // about what survived.
      const landing = lastLinePosition();
      state.cursor = landing.cursor;
      state.beat = landing.beat;
      // A deliberate move, like `goToScene` and `stepLine`, so the log panel
      // re-centres on it instead of holding the offset it had (2.13/2.15).
      followLog = true;
    } else {
      // The plain path is unchanged: a whole-day run starts at the beginning,
      // and a resume keeps the shot it was on.
      state.cursor = Math.max(0, Math.min(state.cursor, state.scenes.length - 1));
      state.beat = 0;
    }
    state.word = 0;
    state.thought = null;
    state.generating = true;
    render();
    await runMode(mode);
  }

  /**
   * Where the last line of the episode sits, as `{cursor, beat}` (3.8).
   *
   * `trimScenes` drops shots the rewind emptied, so this is normally the last
   * beat of the last shot; the loop is there because an empty shot must not
   * park the playhead on a beat that is not there. An episode with nothing in
   * it answers `{0, 0}`, which is where an empty day already sits.
   */
  function lastLinePosition() {
    for (let cursor = state.scenes.length - 1; cursor >= 0; cursor -= 1) {
      const beats = state.scenes[cursor]?.beats ?? [];
      if (beats.length) return { cursor, beat: beats.length - 1 };
    }
    return { cursor: 0, beat: 0 };
  }

  async function runMode(mode) {
    const session = state.session;
    if (!session) return;
    // Another tab writing must not swap this season and this day out from
    // under the run (section 16 point 2): the engine holds the very objects
    // `getSeason` and `getDay` handed over, writes roles onto `season.players`
    // and the envelope onto `day.overnight`, and the view reads them back. A
    // re-read that replaced them would put the log and the writes on different
    // objects, which is section 3 point 1's bug. The store defers instead, and
    // takes the re-read the moment this is released.
    const releaseReload = holdReload();
    state.generating = true;
    render();
    startWaitTicker();
    // Whatever happens in there, the pill must stop saying "generating…". An
    // early return here once left the view claiming to be busy for good.
    try {
      if (mode === 'step') await session.step();
      else if (mode === 'phase') await session.phase();
      else await session.run();
    } catch (err) {
      state.error = err;
    } finally {
      releaseReload();
      stopWaitTicker();
      state.generating = false;
      if (session.finished) {
        state.status = session.error || state.error ? day.status : 'generated';
        persist(session.error || state.error ? null : 'generated');
      } else {
        persist('generating');
      }
      render();
    }
  }

  /**
   * While a model is being waited on, re-render once a second so the status line
   * can count the seconds. Without it a call that never comes back is
   * indistinguishable from a finished day that forgot to say so.
   */
  function startWaitTicker() {
    stopWaitTicker();
    // Unconditional while generating: the tick is what advances the elapsed
    // seconds on every in-flight call row (2.14), and it also has to fire on
    // the tick *after* the last one returns so those rows disappear.
    waitTimer = setInterval(() => { if (state.generating) render(); }, 1000);
  }

  function stopWaitTicker() {
    clearInterval(waitTimer);
    waitTimer = null;
  }

  /**
   * "generating…" on its own is the same word for a day that is working and a
   * day that is wedged on one model. Naming the model and the wait tells them
   * apart without opening devtools.
   */
  function waitingLabel() {
    const calls = state.session?.inFlight ?? [];
    if (!calls.length) return 'generating…';
    // A metaprompt round asks the whole room at once (2.5), so name the count
    // and time the oldest — that is the one holding the round up.
    const oldest = calls.reduce((a, b) => (a.startedAt <= b.startedAt ? a : b));
    const seconds = Math.round((Date.now() - oldest.startedAt) / 1000);
    const what = calls.length > 1 ? `${calls.length} calls` : oldest.model;
    return seconds < 5 ? `${what}…` : `${what} — ${seconds}s`;
  }

  function stopGeneration() {
    state.session?.stop();
    state.generating = false;
    persist('generating');
    render();
  }

  // ------------------------------------------------------------ a lost save
  //
  // 6.3. A write that fails used to be `console.error('[store] could not save
  // state')` and nothing else, which is invisible to somebody watching an
  // episode generate — and that silence is half of why a day was lost. The
  // store now says so, and this is the screen it has to reach: the day view is
  // where a day is being made and where losing it costs the most.
  //
  // It is not dismissible. A day that is not being saved is not a notice, it is
  // the thing to deal with before generating another three hundred lines.

  const stopWatchingSaves = filming ? () => {} : onSaveError(() => render());
  // Another tab wrote, or turned up (section 16 points 2 and 3). This is the
  // view's own `render`, not the app's, so nothing about the playhead moves:
  // what changes is the line the notice draws and whatever the re-read brought.
  const stopWatchingTabs = filming ? () => {} : onExternalChange(() => render());

  function renderSaveFault() {
    const status = saveStatus();
    if (status.ok) return null;
    return el(
      'div',
      { class: 'card save-fault' },
      el('h2', {}, `Day ${day.number} is not being saved`),
      status.faults.map((fault) => el(
        'p',
        {},
        el('strong', {}, `${fault.where}: `),
        fault.message,
      )),
      el(
        'p',
        { class: 'small' },
        'Everything generated since is still on this screen and nowhere else. '
        + 'Leaving or reloading this page loses it.',
      ),
      el(
        'div',
        { class: 'modal-actions' },
        el(
          'button',
          {
            class: 'btn btn-primary',
            onclick: async (event) => {
              const button = event.target;
              button.disabled = true;
              button.textContent = 'Saving…';
              await retrySave();
              render();
            },
          },
          'Try saving again',
        ),
      ),
    );
  }

  /**
   * What two tabs cannot do safely, said where it matters (section 16 point 3).
   *
   * **Only while a run is in flight**, which is the one combination that is
   * genuinely unsafe: two tabs generating at once, each writing a whole season
   * back from what it remembers. The seasons page carries the same line at all
   * times, in the same register; this page is a fixed 100dvh and every line
   * added here is height taken out of the stage, so it is not up for the whole
   * of a day being watched.
   *
   * It is `.storage-room`'s quiet register and never `.save-fault`'s — nothing
   * has failed, and 6.3's card is not for borrowing.
   */
  function renderTabNotice() {
    if (!state.generating) return null;
    const report = tabReport();
    if (!report) return null;
    return el(
      'p',
      { class: 'storage-room tab-notice small' },
      report.text,
      report.advice ? el('strong', {}, ` ${report.advice}`) : null,
    );
  }

  /**
   * Spacebar plays and pauses (section 12 point 2).
   *
   * On `document`, because focus is wherever the user last clicked — the log
   * list, the divider, nothing at all — and a listener on the stage would only
   * work while the stage had focus. That makes it the same class of thing as
   * the divider's pointermove listeners: it has to be **removed on teardown**,
   * or the next view keeps a Spacebar handler for a player that is gone.
   *
   * Four guards, in the order they matter:
   *
   * - **A field wins.** `isTypingTarget` — a space in a season name, a paste-in
   *   key or the actions-per-phase box is a character, not a command.
   * - **A dialog wins.** Every dialog and popup in the app mounts a
   *   `.modal-backdrop` on `document.body`, so one selector covers the generate,
   *   regenerate and no-restart-point dialogs and both title-bar popups. Play
   *   starting behind a dialog somebody is reading is the bug this prevents, and
   *   it is a real one: the generate dialog's own `<label>`s are perfectly
   *   space-able.
   * - **A focused button keeps its own Space**, which is a click — see
   *   `isActivatableTarget`. This is what stops the shortcut fighting the
   *   transport's own buttons after a mouse press leaves one focused.
   * - **`preventDefault`**, or the browser scrolls as well. The player page sets
   *   `overflow: hidden`, so there is usually nothing to scroll; the guard is
   *   about the key's default action rather than about what it currently moves,
   *   and this view is reachable with the shell scrolled on a short window.
   */
  function onKeyDown(event) {
    if (event.key !== ' ' && event.code !== 'Space') return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (isTypingTarget(event.target)) return;
    if (document.querySelector('.modal-backdrop')) return;
    if (isActivatableTarget(event.target)) return;
    event.preventDefault();
    togglePlay();
  }
  // Not while filming: that view is never on screen, and a Spacebar handler for
  // it would start a player nobody can see.
  if (!filming) document.addEventListener('keydown', onKeyDown);

  // The view must not keep generating or playing once it is gone.
  root.addEventListener('view:teardown', () => {
    stopPlayback();
    stopWaitTicker();
    stopAnim();
    clearTimeout(copyTimer);
    state.session?.stop();
    stopWatchingSaves();
    stopWatchingTabs();
    endDrag();
    document.removeEventListener('keydown', onKeyDown);
  });

  // ------------------------------------------------------------------ dialog

  /** How far a stopped run got, or null if there is nothing to carry on from. */
  function resumePoint() {
    const checkpoint = state.checkpoint;
    if (!checkpoint || state.status === 'generated') return null;
    if (checkpoint.phaseIndex <= 0 || checkpoint.phaseIndex >= phases.length) return null;
    // A run that stopped after a vote that won it carries on at the ending:
    // the phases between are not played (section 21 point 3).
    const won = Boolean(wonAtTheTable({ players: checkpoint.players ?? [] }, day.number));
    const next = phases.slice(checkpoint.phaseIndex).find((phase) => !(won && phase.endsAtTheTable))
      ?? phases[checkpoint.phaseIndex];
    return {
      after: phases[checkpoint.phaseIndex - 1],
      next,
      phaseIndex: checkpoint.phaseIndex,
    };
  }

  /** Lines already on the record, visible ones only. Zero means an empty day. */
  function generatedLines() {
    return state.entries.filter((entry) => !isInvisible(entry.roomId)).length;
  }

  /** Whether this day holds anything a regenerate could destroy (2.16). */
  function dayHasContent() {
    return state.entries.length > 0 || state.scenes.length > 0;
  }

  /**
   * The one gate every path that throws a whole day away has to pass (2.16).
   *
   * A day was lost twice because "regenerate from here" quietly became
   * "regenerate everything" when there was no checkpoint to land on, and
   * because the whole-day dialog decided it was looking at an ungenerated day
   * from `state.checkpoint` alone — which stays null until the *first phase*
   * finishes, however many lines are already written.
   */
  function confirmDiscardDay() {
    if (!dayHasContent()) return true;
    return confirm(
      `Discard the whole of day ${day.number} and start again from the beginning?\n\n`
      + `${generatedLines()} line(s) already generated will be lost. `
      + 'To keep them, cancel and use Regenerate on the line you want to restart from.',
    );
  }

  /**
   * Regenerating from the line on screen (2.2).
   *
   * The finest point the engine can restart from is one completed action, so
   * the rewind lands on the last checkpoint that still keeps this line. For a
   * line inside a ceremony — a vote, an exit statement — that is the action
   * before the ceremony began, and the whole ceremony is replayed, which is the
   * only honest thing to do with a vote that has already been counted.
   */
  function openRegenerateDialog() {
    const beat = currentBeat();
    const nearest = beat ? checkpointForEntry(state.checkpoints, beat.id) : null;
    // On a day whose Round Table gave the Toads the castle, a restart point
    // after the vote is moved back to the vote's own (section 21 point 3): such
    // a day ends at the table, and restarting inside its evening would keep half
    // of an evening the rules no longer play. Said in the dialog below.
    const from = tableLanding(state.checkpoints, nearest, day.number);
    const landedAtTable = Boolean(from) && from !== nearest;

    // An empty day has nothing to lose, so the whole-day dialog is the right
    // one. A day with lines in it must never be sent there behind the user's
    // back — that is exactly how a day got wiped (2.16).
    if (!from) {
      if (!dayHasContent()) return openGenerateDialog();
      return openNoRestartPointDialog();
    }

    const target = entryNumber(beat.id);
    // The selected line is kept; everything after it goes (2.12).
    const losing = state.entries.filter((entry) => (entryNumber(entry.id) ?? 0) >= from.nextId);
    const spoken = losing.filter((entry) => !isInvisible(entry.roomId)).length;
    const phase = phases[from.phaseIndex] ?? phases.at(-1);
    const exact = from.nextId === target + 1;
    // Whether the ending the rewind will write is the season's last (section
    // 21), asked of the checkpoint's own cast and sealed name — the state the
    // run restarts from, not the season as the day left it. Said in words
    // because a day with no editor costs nothing either way, so the call count
    // alone cannot tell the finale from the stair; section 21 point 2's
    // procedure reads this line.
    //
    // Since section 21 point 3 the question is asked of the same function the
    // engine asks (`seasonFinale`), and a restart point after a vote that won it
    // is answered "the table": the day's next phase is the ending, whatever the
    // checkpoint's own phase id says, because the evening and the meeting will
    // be skipped.
    const fromCast = { players: (from.players ?? []).map((player) => ({ ...player })) };
    const tableWon = Boolean(wonAtTheTable(fromCast, day.number));
    const endingNext = phase.id === ENDING_PHASE || tableWon;
    const finaleNext = endingNext && Boolean(phasesForDay(day.number).find((p) => p.id === ENDING_PHASE)?.finale)
      ? seasonFinale(fromCast, day.number, from.overnight?.targetId ?? null)
      : null;
    const endsSeason = Boolean(finaleNext);

    let dryRun = false;
    // The terms the day was generated on, not the default: remaking half a day
    // at ten actions a phase when the first half was generated at four leaves a
    // day denser after the cut than before it. "Try again" (2.11) already
    // resumes on `state.lastActionsPerPhase`; this dialog has no field of its
    // own, so it inherits the same way.
    let actionsPerPhase = state.lastActionsPerPhase ?? DEFAULT_ACTIONS_PER_PHASE;

    const estimate = el('p', { class: 'muted small' });
    function updateEstimate() {
      const { calls, min } = estimateCalls({
        // `at`: the walk starts from the checkpoint's cast, which is the one
        // the run will restore — not the season as the day left it.
        season, day, actionsPerPhase, fromPhase: from.phaseIndex, at: from,
      });
      estimate.textContent = dryRun
        ? `Dry run — ${min} to ${calls} scripted responses, nothing spent.`
        : `Between ${min} and ${calls} model calls to remake the rest of the day.`;
    }
    updateEstimate();

    const dialog = el(
      'div',
      { class: 'modal-backdrop', onclick: (event) => { if (event.target === dialog) close(); } },
      el(
        'div',
        { class: 'modal card', role: 'dialog', 'aria-modal': 'true' },
        el('h2', {}, 'Regenerate from this line?'),
        el('blockquote', { class: 'quoted-line' },
          typeof beat.text === 'string' ? beat.text : '(no text)'),
        el(
          'p',
          {},
          landedAtTable
            ? `Everything after the Round Table’s vote is discarded and made again — `
              + `${spoken} line(s) on camera, this one included.`
            : `This line is kept. Everything after it is discarded and made again — `
              + `${spoken} line(s) on camera, starting `
              + (tableWon ? 'straight after the Round Table’s vote.' : `inside ${phase.time} — ${phase.title}.`),
        ),
        endingNext && el(
          'p',
          { class: 'regen-ending' },
          finaleNext?.by === 'table'
            ? 'The Round Table’s vote gave the Toads the castle, so the day ends at the table: no '
              + 'evening, no Toads Meeting, and the season’s last ending straight after the vote.'
            : endsSeason
              ? 'Tonight’s envelope gives the Toads the castle, so the day will end on the season’s '
                + 'last ending: the envelope opened in front of everyone, and the end.'
              : 'Tonight’s envelope does not end the season, so the day ends on the stair, as before.',
        ),
        // Moved back to the vote (section 21 point 3), further than the user
        // pointed — say so, and why.
        landedAtTable && el(
          'p',
          { class: 'muted small regen-table' },
          'This line comes after the vote, so the restart point is the end of the Round Table: a day '
          + 'the table has won does not play the rest of its afternoon, and keeping part of it would '
          + 'leave an evening the game no longer has.',
        ),
        // The engine restarts on a completed action, so a line in the middle of
        // a ceremony rewinds further than the user pointed. Say so rather than
        // quietly doing something else.
        !exact && !landedAtTable && el(
          'p',
          { class: 'muted small' },
          'The nearest point the simulation can restart from is a little before this line, '
          + 'so the few beats just above it are remade too.',
        ),
        el(
          'label',
          { class: 'checkline' },
          el('input', {
            type: 'checkbox',
            onchange: (event) => { dryRun = event.target.checked; updateEstimate(); },
          }),
          el('span', {}, 'Dry run — use a scripted stand-in model instead of calling OpenRouter'),
        ),
        estimate,
        el(
          'div',
          { class: 'modal-actions' },
          el('button', { class: 'btn btn-ghost', onclick: close }, 'Cancel'),
          el(
            'button',
            {
              class: 'btn btn-ghost btn-danger',
              title: 'Throw the whole day away and start from the beginning instead',
              onclick: () => {
                if (!confirmDiscardDay()) return;
                close();
                openGenerateDialog({ startOver: true });
              },
            },
            'Whole day instead',
          ),
          el(
            'button',
            {
              class: 'btn btn-primary',
              onclick: () => {
                close();
                startGeneration({ dryRun, actionsPerPhase, mode: 'run', from });
              },
            },
            'Regenerate from here',
          ),
        ),
      ),
    );

    function close() { dialog.remove(); }
    document.body.append(dialog);
  }

  /**
   * "Regenerate" on a day that has lines but no snapshot to restart from (2.16).
   *
   * This used to silently open the whole-day dialog, which then announced that
   * the day "has not been generated" — because it read `state.checkpoint`, and
   * that stays null until the first phase completes however many lines exist.
   * One more click and the day was gone. Now it says what is actually true and
   * makes the destructive option look destructive.
   */
  function openNoRestartPointDialog() {
    const resume = resumePoint();
    const dialog = el(
      'div',
      { class: 'modal-backdrop', onclick: (event) => { if (event.target === dialog) close(); } },
      el(
        'div',
        { class: 'modal card', role: 'dialog', 'aria-modal': 'true' },
        el('h2', {}, 'No restart point for this line'),
        el(
          'p',
          {},
          `Day ${day.number} has ${generatedLines()} line(s), but the simulation never got far `
          + 'enough to leave a snapshot at or before this one — the day stopped before its first '
          + 'action completed, or it was generated before snapshots existed.',
        ),
        el(
          'p',
          { class: 'muted small' },
          resume
            ? `You can carry on from after ${resume.after.title}, which keeps everything so far.`
            : 'The only restart point is the beginning of the day, which throws away what is there.',
        ),
        el(
          'div',
          { class: 'modal-actions' },
          el('button', { class: 'btn btn-ghost', onclick: close }, 'Cancel'),
          el(
            'button',
            {
              class: 'btn btn-ghost btn-danger',
              onclick: () => {
                if (!confirmDiscardDay()) return;
                close();
                openGenerateDialog({ startOver: true });
              },
            },
            'Start the day again',
          ),
          resume && el(
            'button',
            {
              class: 'btn btn-primary',
              onclick: () => { close(); openGenerateDialog(); },
            },
            'Carry on instead',
          ),
        ),
      ),
    );
    function close() { dialog.remove(); }
    document.body.append(dialog);
  }

  function openGenerateDialog({ startOver = false } = {}) {
    let actionsPerPhase = DEFAULT_ACTIONS_PER_PHASE;
    let dryRun = false;
    const resume = startOver ? null : resumePoint();

    const estimate = el('p', { class: 'muted small' });
    function updateEstimate() {
      const { calls, min } = estimateCalls({
        season, day, actionsPerPhase, fromPhase: resume?.phaseIndex ?? 0,
      });
      const who = hasEditor(season) ? 'the cast, Molly and the Video Editor' : 'the cast and Molly';
      const rest = resume ? ' for the rest of the day' : '';
      // A range, and it has to look like one: every round asks the whole room
      // whether it wants to act, and how many rounds a phase takes is not
      // knowable in advance (2.5).
      estimate.textContent = dryRun
        ? `Dry run — ${min} to ${calls} scripted responses${rest}, no API calls, nothing spent.`
        : `Between ${min} and ${calls} model calls${rest}, across ${who}. `
          + 'Most of them are the one-line question every frog is asked each round; '
          + 'a quiet phase ends early and costs less.'
          + (hasEditor(season)
            ? ''
            : ' No editor, so the episode keeps every beat and plays each one as it is written.');
    }
    updateEstimate();

    const keyNote = el('p', { class: 'muted small' });
    // Shown only when there is no usable key: some dev servers (PyCharm's, for
    // one) refuse to serve .env, and a pasted key keeps that from being fatal.
    const keyField = el('div', { class: 'key-fallback', hidden: true });

    function refreshKeyNote() {
      envStatus().then((status) => {
        keyNote.textContent = status.message;
        keyNote.className = status.ok ? 'muted small' : 'error';
        keyField.hidden = status.ok;
      });
    }
    refreshKeyNote();

    const keyInput = el('input', {
      type: 'password',
      placeholder: 'sk-or-v1-…',
      autocomplete: 'off',
      value: getKeyOverride() ?? '',
    });
    append(keyField, [
      el('span', { class: 'field-label' }, 'Or paste an OpenRouter key (kept in this browser only)'),
      el(
        'form',
        {
          class: 'key-row',
          // A password field outside a form makes Chrome complain; submitting
          // is not wanted either, so the form exists only to hold the input.
          onsubmit: (event) => { event.preventDefault(); setKeyOverride(keyInput.value); refreshKeyNote(); },
        },
        keyInput,
        el(
          'button',
          {
            class: 'btn btn-ghost',
            type: 'button',
            onclick: () => { setKeyOverride(keyInput.value); refreshKeyNote(); updateEstimate(); },
          },
          'Use key',
        ),
      ),
    ]);

    const dialog = el(
      'div',
      { class: 'modal-backdrop', onclick: (event) => { if (event.target === dialog) close(); } },
      el(
        'div',
        { class: 'modal card', role: 'dialog', 'aria-modal': 'true' },
        // Never claim the day is empty when it is not (2.16). `resume` only
        // knows about completed *phases*; the lines on the record are the truth
        // about whether there is anything here to lose.
        el('h2', {}, resume
          ? `Day ${day.number} stopped part-way`
          : dayHasContent()
            ? `Day ${day.number} already has ${generatedLines()} line(s)`
            : `Day ${day.number} has not been generated`),
        !resume && dayHasContent() && el(
          'p',
          { class: 'error' },
          'Generating from here throws all of them away and starts the day again. '
          + 'To keep them, cancel and press Regenerate on the line you want to restart from.',
        ),
        el(
          'p',
          {},
          resume
            ? `The last complete phase was ${resume.after.title}. Carrying on picks the day up at `
              + `${resume.next.time} — ${resume.next.title}, keeping everything already generated.`
            : 'Generating runs the simulation — every player, Molly and the Video Editor is a separate '
              + 'model call — and the episode starts playing '
              + (hasEditor(season)
                ? 'as soon as the first scenes are cut.'
                : 'on the first line, without waiting for the phase to finish.'),
        ),
        el(
          'label',
          { class: 'field' },
          el('span', { class: 'field-label' }, 'Actions per phase'),
          el('input', {
            type: 'number', min: '1', max: '40', value: String(actionsPerPhase),
            oninput: (event) => {
              actionsPerPhase = Math.max(1, Math.min(40, Number(event.target.value) || 1));
              updateEstimate();
            },
          }),
          el(
            'span',
            { class: 'muted small' },
            'The most (player, action) pairs a phase may spend, counted across every room in '
            + 'it. A phase ends early when nobody wants the floor.',
          ),
        ),
        el(
          'label',
          { class: 'checkline' },
          el('input', {
            type: 'checkbox',
            onchange: (event) => { dryRun = event.target.checked; updateEstimate(); },
          }),
          el('span', {}, 'Dry run — use a scripted stand-in model instead of calling OpenRouter'),
        ),
        estimate,
        keyNote,
        keyField,
        el(
          'div',
          { class: 'modal-actions' },
          el('button', { class: 'btn btn-ghost', onclick: close }, 'Cancel'),
          resume &&
            el(
              'button',
              {
                class: 'btn btn-ghost btn-danger',
                title: 'Throw away what was generated and run the day again from the start',
                onclick: () => {
                  if (!confirmDiscardDay()) return;
                  close();
                  state.checkpoint = null;
                  startGeneration({ dryRun, actionsPerPhase, mode: 'run' });
                },
              },
              'Start over',
            ),
          // Both of these start the day from nothing when there is no resume
          // point, so both go through the gate (2.16). Without it, one click on
          // a dialog that wrongly said "not generated" wiped a day.
          el(
            'button',
            {
              class: 'btn btn-ghost' + (!resume && dayHasContent() ? ' btn-danger' : ''),
              title: 'Generate one phase, then stop',
              onclick: () => {
                if (!resume && !confirmDiscardDay()) return;
                close();
                startGeneration({ dryRun, actionsPerPhase, mode: 'phase', resume: Boolean(resume) });
              },
            },
            'One phase',
          ),
          el(
            'button',
            {
              class: 'btn ' + (!resume && dayHasContent() ? 'btn-ghost btn-danger' : 'btn-primary'),
              onclick: () => {
                if (!resume && !confirmDiscardDay()) return;
                close();
                startGeneration({ dryRun, actionsPerPhase, mode: 'run', resume: Boolean(resume) });
              },
            },
            resume ? 'Carry on' : dayHasContent() ? 'Discard and regenerate' : 'Generate and play',
          ),
        ),
      ),
    );

    function close() {
      dialog.remove();
    }
    document.body.append(dialog);
  }

  // ------------------------------------------------------------------ render

  /**
   * The field as it stood at a given beat (1.17). Replayed from the log rather
   * than read off the final state: an item picked up at ten o'clock must not
   * already be in somebody's hands at breakfast.
   *
   * A beat carries either one `itemMove` — a frog picking a thing up or setting
   * it down — or a whole list of them in `itemMoves`, which is how the end of
   * the competition puts every held prop back on the field in a single entry
   * (2.30). The singular form is still read because days already written to
   * disk use it.
   */
  function itemsUpTo(entryId) {
    const items = new Map();
    for (const entry of state.entries) {
      for (const placed of entry.detail?.placed ?? []) items.set(placed.id, { ...placed });
      const moves = [entry.detail?.itemMove, ...(entry.detail?.itemMoves ?? [])];
      for (const move of moves) {
        if (!move || !items.has(move.id)) continue;
        Object.assign(items.get(move.id), { holderId: move.holderId, roomId: move.roomId });
      }
      if (entry.id === entryId) break;
    }
    return [...items.values()];
  }

  function stageFor(scene, beat, active, teamOf = null) {
    const phase = phaseById.get(scene?.phaseId) ?? phases[0];
    if (!scene) return { built: buildScene({ phase, players: season.players }), phase };

    // Only the frogs who were in that room are on camera.
    const present = stageCast(scene);
    const cast = season.players.filter((player) => present.has(player.id));

    const items = itemsUpTo(beat?.id ?? null)
      .filter((item) => item.holderId || item.roomId === scene.roomId);

    return {
      built: buildScene({
        phase,
        players: cast.length ? cast : season.players,
        // Including a boat's own id (5.13). This used to pass null for one,
        // because `buildScene` could not resolve `boat-2` to a location — so the
        // scene's only record of which boat the camera was in was thrown away
        // one line before the boats were rebuilt, and every shot of the arrival
        // came out labelled "Boat 1".
        roomId: scene.roomId,
        // Molly is drawn where the shot says she was, not where the phase says
        // she is (section 7 point 1). She is in occupancy for every phase she
        // attends, so every one of its entries carries her in its audience and
        // this is the same answer `phase.host` has always given — until the
        // Interviews, where she leaves the hall for her chamber halfway through
        // and the phase alone would leave a copy of her standing at the table.
        host: present.has('molly'),
        items,
        // Whatever this beat is about gets picked out on the stage (1.15).
        focusObjectIds: beat?.objectIds ?? [],
        // Whatever the ceremony animation on this beat needs the scene itself
        // to know — everybody's eyes being shut for the length of the choosing
        // (2.36), for instance. Facts about the *moment*, handed to the scene;
        // never anything dealt to a player (2.34).
        ...(active ? active.ceremony.sceneOptions(active.data) : {}),
        // The team dot beside every name tag (section 19 point 1), at this
        // beat's moment. Handed to the scene as a lookup and carried to the
        // tags alone; the frog is never told (1.4).
        teamOf,
      }),
      phase,
    };
  }

  function renderStage() {
    const scene = currentScene();
    const beat = scene?.beats[state.beat];
    // Whichever ceremony owns this beat, read back off the log — the choosing's
    // eyes-shut window (2.36), the robed arrival (2.37), the sealing (2.39).
    const active = activeCeremony(beat);
    const teamOf = teamsAt(beat);
    const { built, phase } = stageFor(scene, beat, active, teamOf);
    if (!built) return el('div', { class: 'stage-frame' });

    const svg = renderScene(built);

    // The emotion pops once per beat, not once per render (2.21). The stage is
    // rebuilt on every render and the wait ticker renders once a second while
    // generating, so without this the face springs back into place every
    // second for as long as the line is on screen — which read as a loop.
    // The playhead is `(cursor, beat, card)` since 2.41, so the key an
    // animation is "fresh" against has to carry the card too — otherwise
    // stepping onto a card and back would not replay the emotion pop, and,
    // worse, a card arriving would not count as having moved the playhead.
    const beatKey = beat
      ? `${state.cursor}:${state.beat}:${beat.id}:${state.thought ?? ''}`
      : null;
    const freshBeat = beatKey !== poppedBeatKey;
    poppedBeatKey = beatKey;
    // While filming, every entrance is drawn *entering* and the film bakes how
    // far through it the frame is (`src/video/raster.js`), measured from the
    // moment its key last changed. Rendered settled instead, the second frame of
    // a beat would jump straight to the end of an entrance the first one began.
    if (filming && freshBeat) filming.arrivals.beat = filming.now;
    const enterBeat = filming ? true : freshBeat;

    // The chart follows the same rule, but keyed on the *round* rather than on
    // the beat (2.33): it is up for every line a round produced, so animating
    // it once per beat would replay the bars on every one of them. It rises
    // when the round behind it changes, and holds still the rest of the time.
    const chart = beat ? chartFor(state.entries, beat.id, { nameOf, colorOf: seatColorOf }) : null;
    const freshChart = Boolean(chart) && chart.key !== chartedKey;
    chartedKey = chart?.key ?? null;
    if (filming && freshChart) filming.arrivals.chart = filming.now;

    // The ceremony animation, on the one beat that *is* the animation.
    // Started once per beat, off the same `freshBeat` test as the pop — and
    // repainted (never restarted) on every other render, so the wait ticker
    // cannot send it back to frame one once a second.
    //
    // A ceremony can also own a beat it does not animate, and then say where to
    // hold the frame: `stillT` (section 3 point 4). The Toads Meeting's phase
    // header is the one that needed it — frame zero of the arrival is an empty
    // chamber, and without it the header's shot drew the Toads seated and named
    // one beat before the door opened. No ticker, so it is painted once per
    // render like any other still part of the stage.
    const animating = Boolean(active) && active.ceremony.animates(active.data);
    const stillT = !animating && active ? active.ceremony.stillT?.(active.data) ?? null : null;
    const staged = active && (animating || stillT !== null)
      ? active.ceremony.scene(built, active.data)
      : null;
    if (staged && animating) {
      if (filming) {
        // The ticker's own arithmetic at speed 1, read off the film's clock
        // instead of `Date.now()`: `t` is the time since the beat arrived over
        // the animation's `durationMs`, clamped at this scene's own end.
        const end = active.ceremony.end(staged);
        const duration = Math.max(1, active.ceremony.durationMs);
        state.animT = Math.min(end, Math.max(0, filming.now - filming.arrivals.beat) / duration);
        filming.ceremonyUntil = filming.arrivals.beat + end * duration;
      } else if (freshBeat) startAnim(active.ceremony, staged);
      else { animCeremony = active.ceremony; animScene = staged; }
      active.ceremony.paint(svg, active.ceremony.frame(state.animT, staged));
    } else {
      stopAnim();
      if (staged) active.ceremony.paint(svg, active.ceremony.frame(stillT, staged));
    }

    // An inner-thought card, when the playhead is on one (2.41, 2.42, 2.49).
    // While it is up **it is the frame**: no speech bubble and no emotion badge
    // is drawn under it, because the beat's own line has already been read out
    // and a second box behind the card would read as two people talking.
    const card = currentThought();
    const freshCard = Boolean(card) && card.key !== thoughtedKey;
    thoughtedKey = card?.key ?? null;
    if (filming && freshCard) filming.arrivals.card = filming.now;

    // Speech bubble over whoever is speaking (1.12), and the face they are
    // wearing (1.16) — which rides on the bubble when they are also talking.
    const actor = !card && beat && built.occupants.find(
      (occupant) => occupant.id === beat.actorId || (beat.kind === 'host' && occupant.kind === 'host'),
    );
    const variant = actor ? bubbleKind(beat) : null;
    if (variant) {
      svg.append(
        speechBubble(actor.x, actor.y, {
          text: beat.text,
          color: actor.color,
          to: beat.toId ? nameOf(beat.toId) : null,
          // …and the frame round it, in their colour (section 8 point 2). Read
          // off the **season's seat**, never off `built.occupants`: a line can
          // be addressed to somebody the shot does not draw, and a frame that
          // vanished in that case would read as a rendering fault. 2.33's
          // `seatColorOf` is already exactly that lookup, Molly's `HOST_COLOR`
          // included — she has no seat and she can be spoken to.
          toColor: beat.toId ? seatColorOf(beat.toId) : null,
          emotion: beat.emotion,
          // Always the current word, playing or not: pausing mid-sentence must
          // leave the highlight — and the scrolled window — where it was (2.8).
          word: state.word,
          animate: enterBeat,
          variant,
          // Who is speaking, and which model is behind them (2.32). Molly is a
          // configured model as much as anybody, so she gets one too.
          //
          // And which team they are on, as a dot left of the name (section 19
          // point 1) — Molly's `teamOf` is null, so her tab never has one.
          speaker: {
            name: nameOf(actor.id),
            model: modelOf(actor.id),
            mark: TEAM_COLORS[teamOf(actor.id)] ?? null,
          },
        }),
      );
    } else if (actor && beat.emotion) {
      const pop = emotionBubble(actor.x, actor.y, {
        emotion: beat.emotion,
        color: actor.color,
        animate: enterBeat,
      });
      if (pop) svg.append(pop);
    }

    // The two title layers, hoisted out of the tree below because the roster
    // has to know whether either is up.
    const title = titlePanel(titleCard(beat), { animate: enterBeat });
    const boat = boatPanel(boatCard(beat), { animate: enterBeat });

    // Who is on screen, and which model is playing them (section 7 point 3).
    //
    // **Read off the stage, after every ceremony has painted**, which is the
    // whole of its anonymity guarantee: `paintRobes` takes a hooded figure's
    // name out of the DOM entirely (2.37), so there is no label to read and the
    // roster is silent about the arrival without knowing that the arrival
    // exists. Anything derived from `built.occupants` instead would name three
    // Toads a beat before the hoods come off.
    //
    // It gives way to all three overlays that own the frame for a beat, and each
    // has its own reason:
    //
    //  - **a thought card** — the same rule the floor chart already follows: a
    //    card is an interlude and is the whole frame while it is up;
    //  - **a phase title card** (5.1) — for the four seconds a phase opens with,
    //    the words are the picture, and a list showing through the veil argues
    //    with that;
    //  - **a boat card** (5.13) — which is the sharper one. That card was put in
    //    the left band *because the band is empty*, measured bubble by bubble
    //    across all ten cases of a boat shot. A permanent second layer in the
    //    same band would make that measurement false, and the card is up for one
    //    beat per boat where the roster is up all day, so the roster is what
    //    yields.
    //
    // It no longer yields to a fourth thing: iteration 61's preferences strip
    // wanted the same band for two whole phases of day 1, and section 18 point
    // 3 folds its two values into these rows instead.
    //
    // Where everybody stands on being a Toad, and who she chose (section 14) —
    // **a column on the roster's rows since section 18 point 3**, where it used
    // to be a strip of its own across the top of the frame. So the two panels
    // that both wanted the top of the frame are one panel, and the roster no
    // longer yields to anything for a whole phase.
    //
    // The values come off the **log** and the rows off the **stage**, which is
    // the division of labour rather than a disagreement: a hooded Toad has no
    // label to read (2.37) and so cannot be a row, and a player next door
    // waiting their turn has an answer but is not on camera. Composed here,
    // which is where every other overlay is composed.
    const prefs = card
      ? null
      : preferencesFor(state.entries, beat?.id, {
          players: season.players,
          phaseOf: (phaseId) => phaseById.get(phaseId) ?? null,
          // `roleBefore` is deliberately not passed: it exists for a day whose
          // log does not hold the choosing, and these values are only ever read
          // on day 1, whose choosing is in its own evening. The log alone
          // decides, which is what makes 5.12's rule safe here.
        });
    const saidBy = prefs ? new Map(prefs.rows.map((row) => [row.id, row])) : null;

    const roster = card || title || boat
      ? null
      : rosterFrom(svg, {
          players: season.players,
          nameOf,
          modelOf,
          colorOf: seatColorOf,
          preferenceOf: (id) => saidBy?.get(id) ?? null,
          // The same dot the tag under the frog carries (section 19 point 1),
          // from the same lookup — so the corner and the stage cannot disagree
          // about which team somebody is on.
          teamOf,
        });
    const freshRoster = Boolean(roster) && roster.key !== rosteredKey;
    rosteredKey = roster?.key ?? null;
    if (filming && freshRoster) filming.arrivals.roster = filming.now;

    return el(
      'div',
      { class: 'stage-frame' + (state.playing ? ' is-playing' : '') },
      svg,
      // The round that decided who is talking, or the tally as the ballots are
      // read out (2.33). Shown continuously beside the scene, not as an
      // interstitial: it is a picture of where things stand, so it goes up when
      // a round is decided and stays up until the next one replaces it.
      //
      // Derived from the log at the playhead — nothing about it is stored in
      // the episode, so no chart can reach a player's log or a prompt, and a
      // day reloaded from disk draws both charts again.
      // **The chart gives way to a card**, rather than sitting behind it. Left
      // in, it showed through the veil at full strength and the card cut across
      // its rows — which is only visible in a screenshot, and looks like a
      // rendering fault rather than two overlays. The round is still on screen
      // for every line the round produced; a card is an interlude between them.
      card ? null : chartPanel(chart, { animate: filming ? true : freshChart }),
      // The phase's title card (5.1), on the header beat that opens it.
      //
      // **Not a ceremony**, and that is deliberate: the Toads Meeting's header
      // is already owned by the robes' still frame, and the registry allows one
      // owner per beat. So this is a derived lookup and a layer of its own,
      // drawn over whatever the stage is doing underneath — which is why that
      // header shows its empty chamber *and* its card.
      //
      // `freshBeat`, not a key of its own: a card is up for exactly one beat, so
      // "the playhead moved" is the whole of "this card is arriving". No ticker
      // — the entrance is CSS and `is-settled` turns it off on a render that did
      // not move the playhead (2.21, and the four animations caught after it).
      title,
      // Which boat the camera has moved to (5.13), on the first beat of that
      // boat's leg. The same layer in a variant rather than a card of its own —
      // and it deliberately **composes** with the one above: boat one's first
      // beat *is* the arrival's header, so both are up together, in different
      // parts of the frame, saying different things. `freshBeat` for the same
      // reason the phase card uses it: a card is up for exactly one beat.
      boat,
      // Top-left, over the empty left band the boat card measured (5.13), and
      // never at the same time as it. `animate` is the cast's own key;
      // `arriving` is whether this render moved the playhead, which together
      // with a row's `fresh` puts the entrance on the one preference that has
      // just landed and on nothing else (section 18 point 3).
      rosterPanel(roster, { animate: filming ? true : freshRoster, arriving: enterBeat }),
      // The card is the whole frame while it is up (2.41). It carries its own
      // `update(word)`, so the karaoke drives it in place exactly as it drives
      // a bubble.
      // `cast` is what lets it recognise a name in its own prose and mark it in
      // that player's colour (section 12 point 1) — a rendering input, not a
      // fact about the card.
      thoughtCard(card, {
        word: state.word, animate: filming ? true : freshCard, cast: mentionableCast(),
      }),
      // An animation whose point is words rather than movement brings its own
      // HTML layer (2.40): the ending card over the turning stair. Optional on
      // the registry, and the ending is the only entry that has one — asking
      // the registry rather than testing `ceremony.id` is the coupling the
      // registry exists for.
      //
      // The lookups are the ones the rest of the frame is drawn with, handed
      // over rather than re-derived, so the finale's name card (section 21)
      // names and colours the player exactly as their tag and the roster do.
      active
        ? active.ceremony.overlay?.(active.data, {
            animate: enterBeat, nameOf, colorOf: seatColorOf, teamOf,
          }) ?? null
        : null,
      el(
        'div',
        { class: 'stage-caption' },
        el('div', { class: 'stage-where' }, built.location.name),
        // The Round Table's finale (section 21 point 3) is the ending phase in
        // a room of its own, straight after the vote: its hour and its name are
        // the vote's, not the envelope's eight o'clock. Read off the shot's
        // room, so it holds on every beat of the shot.
        el('div', { class: 'stage-time' }, (() => {
          const shown = phase.tableFinale && scene?.roomId === phase.tableFinale.room
            ? phase.tableFinale
            : phase;
          return `${shown.time} · ${shown.title}`;
        })()),
        scene
          ? el(
              'p',
              { class: 'stage-summary' },
              el('span', { class: `camera-tag is-${scene.camera}` }, scene.camera),
              ' ',
              scene.caption,
            )
          : el('p', { class: 'stage-summary' }, phase.summary),
      ),
      !state.scenes.length &&
        el(
          'div',
          { class: 'stage-note' },
          state.generating
            ? (hasEditor(season)
              ? 'Generating — the first scenes will start playing as soon as the editor cuts them.'
              : 'Generating — the first lines will start playing as soon as they are written.')
            : 'This day has not been generated yet.',
        ),
    );
  }

  /**
   * The model behind a seat, shortened for the bubble header (2.32).
   *
   * Presentation only. The model is a fact about the *production*, not about
   * the character — no prompt has ever been told which model sits in which
   * seat, and `tests/sim.html` holds a sentinel model id against every prompt
   * the agents send to keep it that way.
   */
  function modelOf(id) {
    if (id === 'molly') return shortModelName(season.molly?.modelId);
    return shortModelName(season.players.find((candidate) => candidate.id === id)?.modelId);
  }

  function nameOf(id) {
    if (id === 'molly') return 'Molly';
    const player = season.players.find((candidate) => candidate.id === id);
    return player?.name ?? (player ? `Player ${player.seat}` : 'someone');
  }

  /**
   * The call that actually failed, read back off the log (2.27).
   *
   * The error itself does not carry the model, the purpose or whose turn it
   * was — but `agents.call()` writes its own FAILED row into the call log
   * before rethrowing, and that row does. Retry rows are skipped: they are the
   * same call, and the last one is the one that gave up.
   */
  function failedCall() {
    for (let index = state.entries.length - 1; index >= 0; index -= 1) {
      const entry = state.entries[index];
      if (entry.roomId !== 'call-log' || !entry.detail?.error || entry.detail.retrying) continue;
      return {
        who: entry.actorName ?? null,
        model: entry.detail.model ?? null,
        purpose: entry.detail.purpose ?? null,
        phaseId: entry.phaseId ?? null,
      };
    }
    return null;
  }

  /** The context a failure report needs, gathered from the view (2.27). */
  function buildDebugText(error) {
    const call = failedCall();
    // The phase the failing call named, or — for a failure outside a call — as
    // far as the day is known to have got.
    const phase = phaseById.get(call?.phaseId)
      ?? phases[state.checkpoints.at(-1)?.phaseIndex ?? state.checkpoint?.phaseIndex ?? 0]
      ?? null;
    return debugReport({
      error,
      season,
      day,
      phase,
      call,
      actionsPerPhase: state.lastActionsPerPhase,
      dryRun: state.lastDryRun,
      entryCount: state.entries.length,
      sceneCount: state.scenes.length,
      userAgent: typeof navigator === 'undefined' ? null : navigator.userAgent,
    });
  }

  /**
   * Copies the report, and says so (2.27).
   *
   * `navigator.clipboard` is missing on an insecure origin and rejects when the
   * document is not focused, so neither the promise nor the fallback is allowed
   * to throw into the render: the last resort is to put the text on screen and
   * let the user select it.
   */
  async function copyDebugInfo(error, button) {
    let text = '';
    try {
      text = buildDebugText(error);
    } catch (err) {
      text = `Could not assemble the report: ${err.message}\n\n${error?.message ?? String(error)}`;
    }
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch { copied = false; }
    if (!copied) copied = copyBySelection(text);

    if (!copied) {
      state.uncopiedReport = text;
      render();
      return;
    }
    if (!button?.isConnected) return;
    const label = button.textContent;
    button.textContent = '✓ Copied';
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      if (button.isConnected) button.textContent = label;
    }, 1800);
  }

  /**
   * The pre-clipboard-API way, kept as the middle rung: `execCommand` is
   * deprecated but works where `navigator.clipboard` is not granted.
   */
  function copyBySelection(text) {
    try {
      const field = el('textarea', { value: text, style: 'position:fixed;top:-1000px;opacity:0' });
      document.body.append(field);
      field.select();
      const ok = document.execCommand('copy');
      field.remove();
      return ok;
    } catch {
      return false;
    }
  }

  /**
   * A failure, whole (2.7).
   *
   * The message used to be one line of text in a card, which for an OpenRouter
   * refusal is a wall of JSON on a single unwrapped row — the half that says
   * *what to do about it* was off the right-hand edge. Now the sentence leads,
   * the parsed fields sit under it, and the raw payload is one click away.
   */
  function renderError(error) {
    // An OpenRouter refusal parses into `detail`; a model that answered with
    // prose has no refusal to parse, so its call's identity — generation id,
    // provider, the format we asked for — takes the same boxes (2.35).
    const detail = error.detail ?? error.callInfo ?? null;
    const body = typeof error.body === 'string' ? error.body : null;
    const showingBody = state.expanded.has('error-body');

    return el(
      'div',
      { class: 'card error-card' },
      el('div', { class: 'error-head' }, el('strong', {}, 'Generation failed.')),
      el('p', { class: 'error-message' }, error.message ?? String(error)),
      detail && el(
        'div',
        { class: 'error-detail' },
        detailBoxes(
          Object.fromEntries(
            Object.entries(detail).filter(([, value]) => value !== null && value !== ''),
          ),
          // Its own scope, so an error field named `prompt` and a log entry's
          // `prompt` never share a remembered scroll offset (2.26).
          { path: 'error' },
        ),
      ),
      el(
        'div',
        { class: 'error-buttons' },
        body && body !== error.message && el(
          'button',
          {
            class: 'btn btn-ghost btn-sm',
            onclick: () => {
              if (showingBody) state.expanded.delete('error-body');
              else state.expanded.add('error-body');
              render();
            },
          },
          showingBody ? '− Hide the raw response' : `+ Show the raw response (${body.length} chars)`,
        ),
        // Everything a bug report needs, in one click (2.27).
        el(
          'button',
          {
            class: 'btn btn-ghost btn-sm',
            title: 'Copy the message, the provider fields, the raw response and the run’s context',
            onclick: (event) => { copyDebugInfo(error, event.currentTarget); },
          },
          '⧉ Copy debug info',
        ),
      ),
      showingBody && body && el('pre', { class: 'error-body' }, body),
      // The fallback when the clipboard is unavailable or refuses (an insecure
      // origin does): show the same text, selectable, rather than swallowing it.
      state.uncopiedReport && el(
        'div',
        {},
        el('p', { class: 'muted small' }, 'The clipboard refused — select this and copy it by hand.'),
        el('pre', { class: 'error-body' }, state.uncopiedReport),
      ),

      // After three automatic attempts the day stops and asks (2.11). Carrying
      // on picks up from the last snapshot, so nothing already generated is
      // remade — it is the same machinery as "carry on generating".
      !state.generating && el(
        'div',
        { class: 'error-actions' },
        el(
          'button',
          {
            class: 'btn btn-primary btn-sm',
            onclick: () => {
              const last = state.checkpoints.at(-1) ?? null;
              state.error = null;
              startGeneration({
                dryRun: state.lastDryRun,
                actionsPerPhase: state.lastActionsPerPhase,
                mode: 'run',
                from: last,
                resume: !last && Boolean(state.checkpoint),
              });
            },
          },
          error.attempts ? `Try again (gave up after ${error.attempts} attempts)` : 'Try again',
        ),
        el(
          'span',
          { class: 'muted small' },
          'Picks up from the last completed action — nothing already generated is lost.',
        ),
      ),
    );
  }

  // ------------------------------------------------------------- the popups

  /**
   * The buttons beside the title (2.4). A registry, because the spec says more
   * are coming — a new popup is one entry here and one `open` function.
   */
  const POPUPS = [
    { id: 'players', label: 'Players', title: 'Players', open: openPlayersPopup },
    { id: 'settings', label: 'Settings', title: 'Playback settings', open: openSettingsPopup },
  ];

  /**
   * How playback behaves, as opposed to what it plays (2.17). Kept in prefs
   * rather than on the season: it is how this person likes to watch, not part
   * of the game.
   */
  function openSettingsPopup() {
    openPopup({
      title: 'Playback settings',
      renderBody: () => {
        const pane = el('div', { class: 'settings-pane' });
        let speed = Number(getPref(KARAOKE_SPEED_PREF, 1)) || 1;

        const value = el('span', { class: 'settings-value' });
        const example = el('p', { class: 'muted small' });

        function refresh() {
          value.textContent = describeSpeed(speed);
          example.textContent = `About ${Math.round(WORD_MS / speed)}ms for a five-letter word `
            + '— longer words are held longer, and a full stop adds a short pause. '
            + `A twelve-word line takes roughly ${((WORD_MS / speed) * 12 / 1000).toFixed(1)}s.`;
        }
        refresh();

        append(pane, [
          el('h3', { class: 'popup-title' }, 'Karaoke speed'),
          el(
            'p',
            { class: 'muted small' },
            'How fast the highlight moves through a speech bubble, and therefore how long '
            + 'a spoken beat is held.',
          ),
          el(
            'div',
            { class: 'settings-slider' },
            el('span', { class: 'muted small' }, '4× slower'),
            el('input', {
              type: 'range',
              min: String(speedToSlider(KARAOKE_MIN_SPEED)),
              max: String(speedToSlider(KARAOKE_MAX_SPEED)),
              step: String(KARAOKE_SLIDER_STEP),
              value: String(speedToSlider(speed)),
              'aria-label': 'Karaoke speed',
              oninput: (event) => {
                speed = sliderToSpeed(event.target.value);
                setPref(KARAOKE_SPEED_PREF, speed);
                refresh();
                // Take effect on the line already playing, not the next one.
                if (state.playing) startKaraoke();
              },
            }),
            el('span', { class: 'muted small' }, '4× faster'),
          ),
          value,
          example,
        ]);
        return pane;
      },
    });
  }

  /**
   * A player's own view of the day: what they were present for, and what they
   * wrote down. Both come straight from the log — `personalLog` filters on the
   * audience each entry captured when it was appended, which is why presence
   * can be shown for a day generated in another session.
   */
  function openPlayersPopup() {
    // The popup is opened over a page that re-renders every beat, so it reads
    // the log once, here. A snapshot is right: the user is reading, not watching.
    const notes = state.session?.log?.notes ?? day.log?.notes ?? {};

    openPopup({
      title: 'Players',
      items: season.players,
      selectedId: currentBeat()?.actorId ?? null,
      empty: 'This season has no players yet.',
      renderItem: (player) => el(
        'div',
        {},
        el('span', { class: 'popup-swatch', style: `background:${player.color}` }),
        el('span', { class: 'popup-name' }, nameOf(player.id)),
        player.removed ? el('span', { class: 'popup-gone' }, 'left') : null,
      ),
      renderDetail: (player) => renderPlayerDetail(player, notes[player.id] ?? ''),
    });
  }

  function renderPlayerDetail(player, notes) {
    const seen = state.entries.filter((entry) => (entry.audience ?? []).includes(player.id));
    // Role and the Shield are hidden state — the whole game turns on nobody
    // knowing them. They ride the same switch that reveals Molly's notebook in
    // the log, so watching an episode does not spoil it.
    const secrets = state.showInvisible;

    return el(
      'div',
      {},
      el('h3', { class: 'popup-title', style: `color:${player.color}` }, nameOf(player.id)),
      el(
        'div',
        { class: 'popup-facts' },
        fact('Seat', String(player.seat)),
        fact('Model', player.modelId || '—'),
        player.profession ? fact('Was', player.profession) : null,
        fact('Status', player.removed
          ? `Left on day ${player.removed.day} (${player.removed.reason})`
          : 'In the castle'),
        secrets && player.role ? fact('Role', player.role) : null,
        secrets && player.pondShield ? fact('Holding', 'The Pond Shield') : null,
      ),

      el('h4', { class: 'popup-section' }, 'Private notes'),
      el(
        'p',
        { class: notes ? 'popup-notes' : 'popup-notes is-empty' },
        notes || 'Nothing written down yet.',
      ),

      el('h4', { class: 'popup-section' }, `Personal log — ${seen.length} line(s) they were present for`),
      seen.length
        ? el('div', { class: 'popup-log' }, seen.map((entry) => renderEntryRow(entry, { scrollScope: 'popup' })))
        : el('p', { class: 'muted' }, 'They have not been in the room for anything yet.'),
    );
  }

  function fact(label, value) {
    return el('div', { class: 'popup-fact' },
      el('span', { class: 'popup-fact-key' }, label),
      el('span', { class: 'popup-fact-value' }, value));
  }

  function renderTransport() {
    const total = state.scenes.length;
    const generated = state.status === 'generated';

    // Held rather than inlined so it can be measured once the bar is attached
    // (2.22) — this is the only thing on the transport that gives ground.
    const position = el(
      'span',
      { class: 'transport-position' },
      state.generating ? el('span', { class: 'pulse' }, `${waitingLabel()} `) : null,
      total
        ? `scene ${state.cursor + 1} / ${total} · line ${state.beat + 1} / ${currentScene()?.beats.length ?? 1}`
        : 'no scenes',
    );
    // Same trick as the log list's scroll restore: the microtask runs after
    // `render()` has mounted the tree, so the node has a width to measure.
    queueMicrotask(() => { if (position.isConnected) fitTransportText(position); });

    return el(
      'div',
      { class: 'transport' },
      // [prev scene] [prev line] [Play] [next line] [next scene] [Regenerate] (2.1).
      el(
        'button',
        {
          class: 'btn btn-ghost', title: 'Previous scene',
          onclick: () => goToScene(state.cursor - 1), disabled: state.cursor === 0,
        },
        '⏮',
      ),
      el(
        'button',
        {
          class: 'btn btn-ghost btn-line', title: 'Previous line',
          onclick: () => stepLine(-1), disabled: !hasLine(-1),
        },
        '◀',
      ),
      el(
        'button',
        {
          class: 'btn btn-primary btn-play',
          onclick: () => togglePlay(),
        },
        state.playing ? '⏸ Pause' : '▶ Play',
      ),
      el(
        'button',
        {
          class: 'btn btn-ghost btn-line', title: 'Next line',
          onclick: () => stepLine(1), disabled: !hasLine(1),
        },
        '▶',
      ),
      el(
        'button',
        {
          class: 'btn btn-ghost', title: 'Next scene',
          onclick: () => goToScene(state.cursor + 1),
          disabled: state.cursor >= total - 1,
        },
        '⏭',
      ),

      state.session && !state.session.finished &&
        el(
          'div',
          { class: 'gen-controls' },
          el('span', { class: 'muted gen-label' }, 'Generate:'),
          el('button', { class: 'btn btn-ghost btn-xs', disabled: state.generating, onclick: () => runMode('step') }, 'Step'),
          el('button', { class: 'btn btn-ghost btn-xs', disabled: state.generating, onclick: () => runMode('phase') }, 'Phase'),
          el('button', { class: 'btn btn-ghost btn-xs', disabled: state.generating, onclick: () => runMode('run') }, 'To end'),
          state.generating &&
            el('button', { class: 'btn btn-ghost btn-xs btn-danger', onclick: stopGeneration }, 'Stop'),
        ),

      // A day that stopped part-way can be picked up again, in this visit or a
      // later one — the checkpoint is stored with the day (1.10).
      !state.session && !state.generating && resumePoint() &&
        el(
          'button',
          {
            class: 'btn btn-primary btn-sm',
            title: `Carry on from after ${resumePoint().after.title}`,
            onclick: openGenerateDialog,
          },
          '⟳ Carry on generating',
        ),

      // Regenerate means the whole day only while there is no day (2.2). Once
      // something exists, the line on screen is what the user is pointing at.
      !state.generating && (total || generated) &&
        el(
          'button',
          {
            class: 'btn btn-ghost btn-sm btn-regen',
            title: 'Discard everything from the line on screen onward and make it again',
            onclick: openRegenerateDialog,
          },
          'Regenerate',
        ),

      position,
    );
  }

  /**
   * Scale the call info down until it fits the width it was left (2.22).
   *
   * The bar is a fixed height now, so this text cannot wrap and cannot push
   * anything anywhere; when "z-ai/glm-4.6 — 41s · scene 3 / 8 · line 2 / 6" is
   * wider than the room left over, it shrinks instead of being cut off. One
   * reset, two reads and at most one write — it runs on every render, and the
   * wait ticker renders once a second while generating.
   */
  function fitTransportText(node) {
    // Back to the stylesheet's size first: the available width changes with
    // the divider, and a size set for a narrower bar would stick.
    node.hidden = false;
    node.style.fontSize = '';
    // Dragged far enough, the buttons alone fill the bar and there is no room
    // left at all. Say nothing rather than spill a line of text out from under
    // a zero-width box — the bar is `overflow: hidden`, so spilling would show
    // as a ragged half-word behind the last button.
    if (node.clientWidth < MIN_TRANSPORT_TEXT_PX) {
      node.hidden = true;
      return;
    }
    const size = fitFontSize({
      max: parseFloat(getComputedStyle(node).fontSize) || 14,
      available: node.clientWidth,
      needed: node.scrollWidth,
    });
    if (size !== null) node.style.fontSize = `${size.toFixed(2)}px`;
  }

  /**
   * The drag handle between the log and the stage.
   *
   * The move and release listeners go on `document`, not on the handle: the
   * layout is rebuilt on every beat, so the handle this pointerdown started on
   * may be gone before the drag ends. Only the width in `state` survives, and
   * every render re-applies it.
   */
  function renderDivider() {
    return el('div', {
      class: 'layout-divider' + (state.dragging ? ' is-dragging' : ''),
      role: 'separator',
      'aria-orientation': 'vertical',
      'aria-label': 'Resize the day log',
      tabindex: '0',
      title: 'Drag to resize · double-click to reset',
      onpointerdown: (event) => {
        event.preventDefault();
        const startX = event.clientX;
        const startWidth = state.logWidth;
        state.dragging = true;
        document.body.classList.add('is-resizing');

        const onMove = (move) => setLogWidth(startWidth + (move.clientX - startX));
        const onUp = () => {
          endDrag();
          setPref(LOG_WIDTH_PREF, state.logWidth);
          render();
        };
        // Held so teardown can drop them if the view goes away mid-drag.
        endDrag = () => {
          document.removeEventListener('pointermove', onMove);
          document.removeEventListener('pointerup', onUp);
          document.body.classList.remove('is-resizing');
          state.dragging = false;
          endDrag = () => {};
        };
        document.addEventListener('pointermove', onMove);
        document.addEventListener('pointerup', onUp);
      },
      ondblclick: () => {
        setLogWidth(DEFAULT_LOG_WIDTH);
        setPref(LOG_WIDTH_PREF, state.logWidth);
      },
      // Keyboard users get the same control, in 24px steps.
      onkeydown: (event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        setLogWidth(state.logWidth + (event.key === 'ArrowRight' ? 24 : -24));
        setPref(LOG_WIDTH_PREF, state.logWidth);
      },
    });
  }

  /**
   * Sets the column width without a full re-render: during a drag the CSS
   * variable is written straight to the layout, so the stage does not rebuild
   * its SVG on every pointer move.
   */
  function setLogWidth(px) {
    const layout = root.querySelector('.player-layout');
    const available = layout ? layout.getBoundingClientRect().width : window.innerWidth;
    // Always leave the stage a usable width, whatever the window.
    const max = Math.max(MIN_LOG_WIDTH, Math.min(MAX_LOG_WIDTH, available - MIN_STAGE_WIDTH));
    state.logWidth = Math.round(Math.max(MIN_LOG_WIDTH, Math.min(max, px)));
    layout?.style.setProperty('--log-w', `${state.logWidth}px`);
    // The transport is inside the stage column, so a drag is the other way its
    // width changes (2.22). Nothing else re-renders during a drag, on purpose.
    const position = root.querySelector('.transport-position');
    if (position) fitTransportText(position);
  }

  /**
   * One log line: clipped to a line by default, opening for the rest (1.22).
   *
   * View-level rather than a closure inside the log panel, because a player's
   * personal log in the Players popup (2.4) has to render identically — same
   * clipping, same colours, same expandable payload. `activeIds` and
   * `activeBeatId` mark what the stage is showing; the popup passes neither.
   */
  function renderEntryRow(entry, {
    activeIds = null, activeBeatId = null, jump = false, scrollScope = 'log',
  } = {}) {
    const invisible = isInvisible(entry.roomId);
    const open = state.expanded.has(entry.id);
    // Never trust an entry's text to be a string. It is built from a model's
    // answer, and one row with a missing `text` used to throw here on every
    // frame — which froze the whole player mid-day, a long way from the model
    // that actually misbehaved. A bad line shows as a bad line, nothing more.
    const body = typeof entry.text === 'string' ? entry.text : `(no text — ${typeof entry.text})`;
    const full = entry.kind === 'say' && entry.toId
      ? `${toPrefix(nameOf(entry.toId))} ${body}`
      : body;
    const long = full.length > SHORT_TEXT;
    const expandable = Boolean(entry.detail) || long;

    const classes = [
      'log-row',
      `is-${entry.kind}`,
      invisible && 'is-invisible',
      long && !open && 'is-clipped',
      activeIds?.has(entry.id) && 'is-in-scene',
      activeBeatId && entry.id === activeBeatId && 'is-current',
    ].filter(Boolean).join(' ');

    const who = entry.actorName ?? (entry.actorId ? nameOf(entry.actorId) : null);
    // Only handling beats name their object in the row. The phase header
    // references the whole room, which belongs in its expanded payload.
    const named = entry.kind === 'act' ? (entry.objectIds ?? []).map(objectName) : [];

    return el(
      'div',
      {
        class: classes,
        dataset: { entry: entry.id },
        onclick: () => {
          if (expandable) {
            if (open) state.expanded.delete(entry.id);
            else state.expanded.add(entry.id);
          }
          // Jump the player to the scene this line belongs to. Not from the
          // popup: moving the stage under a dialog the user is reading, and
          // closing it for them, is not what clicking a line there means.
          const index = jump
            ? state.scenes.findIndex((candidate) => candidate.logIds.includes(entry.id))
            : -1;
          if (index >= 0) {
            const beat = state.scenes[index].beats.findIndex((b) => b.id === entry.id);
            goToScene(index, Math.max(0, beat));
          } else {
            render();
          }
        },
      },
      el(
        'div',
        { class: 'log-head' },
        el('span', { class: 'log-time' }, entry.time ?? ''),
        invisible ? el('span', { class: 'log-room' }, INVISIBLE_ROOMS[entry.roomId]) : null,
        who ? el('span', { class: 'log-who', style: colorFor(entry.actorId) }, who) : null,
        entry.emotion ? el('span', { class: 'log-emotion' }, entry.emotion) : null,
        named.length ? el('span', { class: 'log-object' }, named.join(' · ')) : null,
        expandable ? el('span', { class: 'log-more' }, open ? '−' : '+') : null,
      ),
      el('div', { class: 'log-text' }, long && !open ? `${full.slice(0, SHORT_TEXT).trimEnd()}…` : full),
      open && entry.detail
        ? el(
            'div',
            { class: 'log-detail' },
            // The scope keeps the log panel and the Players popup apart (2.26):
            // the same entry can be open in both at once, and a shared key would
            // throw one panel's scroll position into the other.
            detailBoxes(entry.detail, { path: `${scrollScope}:${entry.id}` }),
          )
        : null,
    );
  }

  /** One call still waiting on its model, ticking (2.14). */
  function renderPendingCall(call) {
    const seconds = Math.round((Date.now() - call.startedAt) / 1000);
    return el(
      'div',
      { class: 'log-row is-call is-pending', dataset: { call: call.id } },
      el(
        'div',
        { class: 'log-head' },
        el('span', { class: 'log-time' }, `${seconds}s`),
        el('span', { class: 'log-room' }, INVISIBLE_ROOMS['call-log']),
        call.who ? el('span', { class: 'log-who' }, call.who) : null,
        el('span', { class: 'log-more pulse' }, '…'),
      ),
      el('div', { class: 'log-text' },
        `${call.model}${call.purpose ? ` (${call.purpose})` : ''} — waiting`),
    );
  }

  function renderLogPanel() {
    if (!state.logOpen) {
      return el(
        'aside',
        { class: 'log-panel is-collapsed' },
        // A chevron and nothing else (4.1). The collapsed column is 60px and
        // `›  Log` at `btn-sm` measured wider than that, so the word was cut in
        // half by the panel's own edge — the button that reopens the log looked
        // broken. `btn-xs` and a bare glyph fit inside the column with room to
        // spare; the word lives on as the title and the accessible name, which
        // is the only thing it was doing for anybody.
        el('button', {
          class: 'btn btn-ghost btn-xs',
          title: 'Show the day log',
          'aria-label': 'Show the day log',
          onclick: () => { state.logOpen = true; render(); },
        }, '›'),
      );
    }

    const scene = currentScene();
    const activeIds = new Set(scene?.logIds ?? []);
    const activeBeatId = scene?.beats[state.beat]?.id;

    const rows = state.entries
      .filter((entry) => state.showInvisible || !isInvisible(entry.roomId))
      // Collapsing runs of call-log rows was tried and dropped: a call sits
      // immediately before the beat it produced, so 88 of 103 runs in a dry run
      // are a single row and grouping saves almost nothing. The checkbox above
      // is what keeps the debug channel out of the way.
      .map((entry) => renderEntryRow(entry, { activeIds, activeBeatId, jump: true }));

    // Calls that have started but not come back (2.14). They are not log
    // entries — nothing is written until an answer arrives — so they are drawn
    // from `session.inFlight` and vanish when the real row takes their place.
    // Without them a round of six parallel calls is thirty seconds of nothing.
    if (state.showInvisible) rows.push(...(state.session?.inFlight ?? []).map(renderPendingCall));

    const list = el('div', { class: 'log-list' }, rows);
    // The list is rebuilt on every render and starts at the top, so the offset
    // has to be carried across in view state. Recording it on scroll means the
    // user's own scrolling survives the next render too.
    list.addEventListener('scroll', () => { state.logScroll = list.scrollTop; });

    // Follow the playhead (1.11), but *only* when the playhead moved (2.13,
    // 2.15). It used to re-centre on every render, so expanding a row threw
    // the list back to the current scene, and starting generation — which
    // resets the cursor to the first line — threw it to the top of the day.
    queueMicrotask(() => {
      if (!followLog) {
        list.scrollTop = state.logScroll;
        return;
      }
      followLog = false;
      const current = list.querySelector('.log-row.is-current') ?? list.querySelector('.log-row.is-in-scene');
      if (!current) {
        list.scrollTop = state.logScroll;
        return;
      }
      const listBox = list.getBoundingClientRect();
      const rowBox = current.getBoundingClientRect();
      // Deliberately not a smooth scroll: an animated one would replay the
      // whole day on each beat.
      list.scrollTop += rowBox.top - listBox.top - (listBox.height - rowBox.height) / 2;
      state.logScroll = list.scrollTop;
    });

    return el(
      'aside',
      { class: 'log-panel' },
      el(
        'header',
        { class: 'log-head-bar' },
        el('strong', {}, 'Day log'),
        el(
          'label',
          { class: 'checkline small' },
          el('input', {
            type: 'checkbox',
            checked: state.showInvisible,
            onchange: (event) => { state.showInvisible = event.target.checked; render(); },
          }),
          el('span', {}, 'Hidden rooms'),
        ),
        el('button', { class: 'btn btn-ghost btn-sm', onclick: () => { state.logOpen = false; render(); } }, '‹'),
      ),
      state.entries.length ? list : el('p', { class: 'muted small' }, 'Nothing logged yet.'),
    );
  }

  /** An object id back to the name it was given — a fixture, or a day's item. */
  function objectName(id) {
    for (const entry of state.entries) {
      const placed = (entry.detail?.placed ?? []).find((item) => item.id === id);
      if (placed) return placed.name;
    }
    return findObject(id)?.name ?? id;
  }

  /**
   * A seat's own colour, bare (2.33) — `colorFor` below returns a whole style
   * declaration, which is not what a chart bar wants. Same palette either way:
   * a player is the same colour on the stage, in the log and in the chart.
   */
  function seatColorOf(id) {
    if (id === 'molly') return HOST_COLOR;
    return season.players.find((candidate) => candidate.id === id)?.color ?? '#9fb5ac';
  }

  /**
   * A player's seat number, which is the only thing `frog()` is ever told about
   * them (2.34) — and what draws the frog inside an inner-thought card (2.41).
   * A seat is not a role: a look is decided when the season is created, before
   * the roles exist, so drawing somebody's own frog on their own card can say
   * nothing about which team they are on.
   */
  function seatOf(id) {
    return season.players.find((candidate) => candidate.id === id)?.seat ?? null;
  }

  function colorFor(actorId) {
    if (actorId === 'molly') return 'color:#f2f6f4';
    const player = season.players.find((candidate) => candidate.id === actorId);
    return player ? `color:${player.color}` : '';
  }

  /**
   * Puts every inner scroll box back where the user left it (2.26).
   *
   * The same shape as the log list's own restore, one level down. An expanded
   * LLM call holds a `prompt` and a `response` in boxes that scroll inside
   * themselves, and the whole payload is rebuilt from scratch on every render —
   * so while generation ran, the wait ticker's once-a-second frame snapped a
   * prompt somebody was reading back to line one. The offsets live in view
   * state under a key that survives the rebuild; the listener goes on the fresh
   * node each time, which is also why they never accumulate.
   */
  function restoreDetailScroll() {
    for (const box of root.querySelectorAll('[data-scroll-key]')) {
      const key = box.dataset.scrollKey;
      const saved = state.detailScroll.get(key);
      if (saved) box.scrollTop = saved;
      box.addEventListener('scroll', () => { state.detailScroll.set(key, box.scrollTop); });
    }
  }

  /**
   * Puts a long thought back under its own highlight (3.2).
   *
   * The card scrolls itself as the karaoke moves — `thoughtCard`'s `paint` ends
   * by following the lit word — but the card is a *fresh node* on every render,
   * built off-document and only then mounted, so its first paint has no layout
   * to measure and it comes up at the top of the text. That is invisible while
   * playing (the next word puts it right 200ms later) and very visible paused:
   * a wait-ticker frame, an expanded log row, or the pause itself would throw
   * the reader back to line one of a thought lit six lines down.
   *
   * The same shape and the same reason as `restoreDetailScroll` above it, and
   * for the same reason it goes *after* `mount`.
   */
  function followThought() {
    root.querySelector('.thought-layer')?.follow?.();
  }

  function render() {
    mount(
      root,
      el(
        'div',
        {},
        el(
          'div',
          { class: 'page-head' },
          el(
            'div',
            {},
            el('h1', {}, `Day ${day.number}`),
            el(
              'p',
              { class: 'muted' },
              `${season.name} · ${season.players.length} players · `,
              el(
                'span',
                { class: `pill ${state.status === 'generated' ? 'pill-ok' : 'pill-warn'}` },
                state.status === 'generated'
                  ? 'Generated'
                  : state.generating
                    ? 'Generating'
                    : resumePoint()
                      ? `Part-generated — through ${resumePoint().after.title}`
                      // A day can hold lines without having finished a phase,
                      // and calling that "Not generated" is the same lie the
                      // generate dialog used to tell (2.16).
                      : dayHasContent()
                        ? `Part-generated — ${generatedLines()} line(s)`
                        : 'Not generated',
              ),
            ),
          ),
          el(
            'div',
            { class: 'head-actions' },
            // Small buttons beside the title, one per popup (2.4).
            POPUPS.map((popup) => el(
              'button',
              { class: 'btn btn-ghost btn-sm', title: popup.title, onclick: popup.open },
              popup.label,
            )),
            el('a', { class: 'btn btn-ghost', href: `#/seasons/${season.id}` }, 'Back to season'),
          ),
        ),

        // Above the error card: a call that failed costs one line, a save that
        // failed costs the day.
        renderSaveFault(),

        renderTabNotice(),

        state.error && renderError(state.error),

        el(
          'div',
          {
            class: 'player-layout' + (state.logOpen ? '' : ' is-log-collapsed'),
            // The width lives in state and is re-applied on every render, because
            // the whole layout is rebuilt on each beat.
            style: `--log-w:${state.logWidth}px`,
          },
          renderLogPanel(),
          state.logOpen ? renderDivider() : null,
          el('div', { class: 'stage' }, renderStage(), renderTransport(), renderTimeline()),
        ),
      ),
    );
    // After mount, so the boxes have been laid out and have a scrollTop to set.
    restoreDetailScroll();
    restoreTimelineScroll();
    followThought();
    fitRoster();
    frameAddressee();
  }

  /**
   * Draws the frame round the addressee's name (section 8 point 2).
   *
   * The fourth thing at this tail and the same shape as the other three. The
   * frame is measured off the glyphs it goes round — see `frameTo` in `iso.js`
   * for why it cannot be computed from `CHAR_W` — and `renderScene` builds the
   * stage off-document, where every bbox is zeroes. The karaoke's own repaints
   * happen mounted and re-measure themselves, so this is only ever the first
   * frame of a beat.
   */
  function frameAddressee() {
    root.querySelector('.iso-bubble')?.fit?.();
  }

  /**
   * Sizes the roster to the band it has (section 7 point 3).
   *
   * The third thing at this tail and the same shape as the other two: the panel
   * is built off-document, where there is no frame to measure and no caption to
   * keep clear of, so its one layout read has to happen after `mount`. It is
   * `fitTransportText`'s lever a panel over — what gives ground here is the type
   * rather than the layout, because the number of rows is the size of the cast
   * and is not negotiable.
   */
  function fitRoster() {
    root.querySelector('.stage-roster')?.fit?.();
  }

  /**
   * Puts the phase timeline back where the user left it (4.5).
   *
   * The third instance of one pattern: the log list (2.13, 2.15), the boxes
   * inside an expanded payload (2.26), and now the timeline. All three are
   * rebuilt from scratch on every render, so all three start at offset 0 —
   * and this one scrolls *horizontally*, over nine phases in about 800px of
   * bar. Clicking a step calls `goToScene`, which renders, so late in the day
   * with the bar scrolled right every click threw the scrollbar back to
   * "Arrival by boats".
   *
   * **Restoring is the whole of it.** There is deliberately no
   * `scrollIntoView` for the current phase: the point asks for the scrollbar
   * to stop moving, not to move somewhere better, and a bar that re-centres
   * itself on every beat is the bug the log panel had before 2.13.
   */
  function restoreTimelineScroll() {
    const bar = root.querySelector('.timeline');
    if (!bar) return;
    bar.scrollLeft = state.timelineScroll;
    bar.addEventListener('scroll', () => { state.timelineScroll = bar.scrollLeft; });
  }

  function renderTimeline() {
    const scene = currentScene();
    const activePhase = scene?.phaseId ?? null;
    const cutPhases = new Set(state.scenes.map((item) => item.phaseId));
    // A day that ended at the Round Table (section 21 point 3) did not play its
    // evening or its Toads Meeting, and its ending was the vote's finale. Read
    // off the log, the only honest source once a day is written — so the bar
    // does not show two phases that never happened as merely uncut, nor the
    // finale under the envelope's name and hour.
    const atTable = tableFinaleIn(state.entries);

    return el(
      'ol',
      { class: 'timeline' },
      phases.map((phase) => {
        const skipped = atTable && Boolean(phase.endsAtTheTable);
        const shown = atTable && phase.id === ENDING_PHASE && phase.tableFinale
          ? { ...phase, ...phase.tableFinale }
          : phase;
        return el(
          'li',
          {
            class: 'timeline-step'
              + (phase.id === activePhase ? ' is-current' : '')
              + (cutPhases.has(phase.id) ? ' is-cut' : '')
              + (skipped ? ' is-skipped' : ''),
            title: skipped
              ? `${phase.time} — ${phase.title}: not played, the day ended at the Round Table`
              : `${shown.time} — ${shown.title}`,
            onclick: () => {
              const index = state.scenes.findIndex((candidate) => candidate.phaseId === phase.id);
              if (index >= 0) goToScene(index);
            },
          },
          el('span', { class: 'timeline-time' }, shown.time),
          el('span', { class: 'timeline-title' }, shown.title),
        );
      }),
    );
  }

  /**
   * What `src/video/record.js` drives when it films this day (section 20).
   *
   * **No second definition of pacing.** `segments()` walks the playhead in the
   * order `advance()` does — each beat, then that beat's cards — and asks
   * `beatDuration` and `beatWordDurations` how long each position is held and
   * when each word lights, exactly as playback does at speed 1. A video that
   * computed its own timings would drift from the player the first time either
   * learned a new case, which is the Spacebar lesson (section 12 point 2).
   *
   * `frame()` puts the playhead at a position and a time and returns the stage
   * frame `renderStage()` builds for it: the same node the player mounts, with
   * none of the page around it. `settle()` is the tail of `render()` — the
   * three reads that need the frame laid out — for a frame the caller has
   * mounted.
   */
  function filmControls() {
    return {
      segments() {
        const out = [];
        const push = () => {
          const beat = currentBeat();
          out.push({
            cursor: state.cursor,
            beat: state.beat,
            thought: state.thought,
            duration: beatDuration(beat),
            words: beatWordDurations(beat),
            // Where the video's soundtrack puts its speech sound (iteration
            // 70): a beat whose bubble is a *spoken* one, by the stage's own
            // `bubbleKind`. An act bubble is narration and a card is a
            // thought; a title or boat card is never a bubble at all.
            speech: state.thought === null && bubbleKind(beat) === 'speech',
          });
        };
        for (let cursor = 0; cursor < state.scenes.length; cursor += 1) {
          // An empty shot still holds the playhead for a beat's floor, as it
          // would in `advance()`; `trimScenes` means there never is one.
          const count = Math.max(1, state.scenes[cursor].beats.length);
          for (let beat = 0; beat < count; beat += 1) {
            state.cursor = cursor;
            state.beat = beat;
            state.word = 0;
            state.thought = null;
            push();
            const cards = beatThoughts(currentBeat()).length;
            for (let card = 0; card < cards; card += 1) {
              state.thought = card;
              push();
            }
          }
        }
        return out;
      },
      frame({ cursor, beat, thought, word }, now) {
        state.cursor = cursor;
        state.beat = beat;
        state.thought = thought;
        state.word = word;
        filming.now = now;
        filming.ceremonyUntil = -Infinity;
        return renderStage();
      },
      settle(frame) {
        frame.querySelector('.thought-layer')?.follow?.();
        frame.querySelector('.stage-roster')?.fit?.();
        frame.querySelector('.iso-bubble')?.fit?.();
      },
      arrivals: () => ({ ...filming.arrivals }),
      /** When the ceremony on the last frame stops moving, in film time. */
      ceremonyUntil: () => filming.ceremonyUntil,
      title: `${season.name} — Day ${day.number}`,
    };
  }

  if (filming) {
    root.film = filmControls();
    return root;
  }
  render();
  return root;
}
