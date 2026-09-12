// The two charts the player draws over the stage (PROJECT.md 2.33).
//
// Both answer the same question in the same visual language — who wanted this,
// and how much — so they are one module:
//
//   - **The floor.** Every round of a phase, everybody present is asked "do you
//     act, and how badly?" (2.5) and `chooseFloor` hands the floor to one of
//     them. That round is the single most expensive thing in a day and the one
//     moment nothing reaches the screen: a round of six is thirty seconds of
//     blank stage. The chart turns it into the most informative beat of the
//     phase.
//   - **The ballot.** At the Round Table the votes are read out one at a time
//     (PROJECT.md, "Game plan"), so the tally can grow a bar at a time as they
//     are revealed, and the outcome is animated when it lands.
//
// Two rules hold this module together:
//
//   - **It is pure.** `chartFor` reads a list of log entries and an entry id and
//     returns plain data; `chartPanel` turns that data into a node. Neither
//     touches the session, the player or a layout, which is the house pattern —
//     the same reason `fitFontSize`, `speechWords` and `itemSpots` are exported.
//   - **It is derived, never stored.** Nothing here is written into the episode,
//     into a scene, or into any player's log. The floor's record lives in the
//     invisible `the-floor` room, which by construction has an empty audience
//     (`logs.js`), and this module only *reads* it — so no chart can leak into
//     a prompt or a personal log, and a day reloaded from disk redraws both
//     charts from the entries alone.

import { el } from '../dom.js';
import { s } from './iso.js';
import { isInvisible } from '../sim/logs.js';
import { MAX_URGENCY } from '../sim/intent.js';

/**
 * A glyph above each chart's title, so the two are told apart at a glance
 * (5.7).
 *
 * Stroke-first and `currentColor`, like everything else this game draws — but
 * these are **not** world glyphs and must never come out of `iso.js`'s
 * catalogues. That module draws things that stand in a room, in tile
 * coordinates, scaled by a viewBox fitted to the floor; these are two 24-unit
 * icons in an HTML panel that rides *over* the scene. `s()` is borrowed because
 * it is the namespace helper and nothing more.
 *
 * What each one says:
 *
 *   - **floor** — a speech balloon with an exclamation in it. The bars under it
 *     are *urgency*: how badly somebody wants the floor. A raised hand was
 *     drawn first and is mush at 20px; a hand needs fingers, and four strokes
 *     inside 20 pixels is a smudge.
 *   - **ballot** — a marked paper about to go into the box. Not a tick on its
 *     own, which is the same mark the winning row already carries, and not an
 *     urn, which at this size is a jar.
 */
export const CHART_ICON_SIZE = 24;

const CHART_ICONS = {
  floor: [
    // The balloon, and its tail hanging off the bottom-left.
    'M3.6 4.6h16.8a2.2 2.2 0 0 1 2.2 2.2v7.4a2.2 2.2 0 0 1-2.2 2.2H3.6a2.2 2.2 0 0 1-2.2-2.2V6.8a2.2 2.2 0 0 1 2.2-2.2z',
    'M6.6 16.4v4.4l4.6-4.4',
    // The bang: a stroke and, one round cap below it, a dot.
    'M12 7.4v4.2',
    'M12 13.9v0.01',
  ],
  ballot: [
    // The box, open at the top — the slot is where the paper is going.
    'M2.4 14.2v6.2a1.4 1.4 0 0 0 1.4 1.4h16.4a1.4 1.4 0 0 0 1.4-1.4v-6.2',
    'M2.4 14.2h5.6M15.9 14.2h5.7',
    // The paper, and the mark on it.
    'M7.6 12.2V3.4a1.2 1.2 0 0 1 1.2-1.2h6.4a1.2 1.2 0 0 1 1.2 1.2v8.8z',
    'M9.9 7.1l1.9 1.9 3.1-3.6',
  ],
};

/** The icon for a chart kind, or null for a kind with none. */
export function chartIcon(kind) {
  const paths = CHART_ICONS[kind];
  if (!paths) return null;
  return s(
    'svg',
    {
      class: 'stage-chart-icon',
      viewBox: `0 0 ${CHART_ICON_SIZE} ${CHART_ICON_SIZE}`,
      width: CHART_ICON_SIZE, height: CHART_ICON_SIZE,
      fill: 'none', stroke: 'currentColor',
      'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    paths.map((d) => s('path', { d })),
  );
}

/**
 * The shortest bar drawn, as a percentage of the track.
 *
 * Somebody who claimed nothing this round still has to read as *present and
 * quiet* rather than as absent, so a zero never collapses to no bar at all.
 */
export const MIN_BAR_PCT = 2.5;

/** The most rows a chart draws before it starts dropping the quiet ones. */
export const MAX_CHART_ROWS = 9;

/**
 * The label over a round that came back empty and was answered by asking once
 * more (`PROJECT.md` section 9).
 *
 * Both halves of the point's sentence, in that order: nobody wanted the floor,
 * and the players are being asked again. It is deliberately shorter than the
 * note underneath the bars — the panel is 244px wide and 5.7's measurement of
 * what may be added to its head still stands.
 */
export const SILENCE_KICKER = 'Nobody wanted the floor — asking once more';

/**
 * How long one full blink of that label takes (section 12 point 3).
 *
 * "Blink slowly": 2.4s is 1.2s up and 1.2s back, which reads as a calm
 * indicator rather than an alarm. The label is up for exactly one beat — the
 * announcement — and `SILENCE_NOTE` is twenty-five words, so at 1× that is
 * about thirteen seconds and five pulses.
 */
export const KICKER_BLINK_MS = 2400;

/**
 * The `animation-delay` a freshly built label needs so its blink carries on
 * where the last one had got to.
 *
 * This is the trap that has caught six animations on this stage, and the
 * fifteenth thing in this codebase to have to answer it: **the panel is a fresh
 * node on every render**, and the wait ticker renders once a second while a day
 * generates, so a CSS animation started by the node's own arrival would restart
 * every second and sit frozen near the top of a 2.4s cycle for exactly as long
 * as the label is on screen.
 *
 * 4.6a's rule — "no CSS keyframe, compute the value per frame" — is the right
 * answer for a ceremony, which has a ticker, a `t` and a place in the episode's
 * pacing. This label has none of those and must not grow them: it is not tied
 * to the playhead, and a ticker for it would be the ceremony machinery 5.1
 * deliberately is not. So the freshness question is answered the way 2.50 and
 * 4.6a answer it — from the animation's own progress rather than from a key —
 * except that the clock is the **wall clock** rather than a beat's `t`. A
 * negative delay is how CSS says "this animation started that long ago", so
 * every node built at the same moment is at the same phase, and a rebuild is
 * invisible. Nothing to keep in sync, and no view state.
 *
 * The price, stated plainly: the blink runs on its own clock and so ignores the
 * karaoke speed slider, which every *paced* duration in the player obeys. That
 * is the trade for having no ticker, and it is the right way round for an
 * indicator — a blink is chrome that says "look here", not part of how fast the
 * episode is being watched.
 *
 * @param {number} [now] milliseconds since the epoch
 * @returns {number} a delay in ms, `-KICKER_BLINK_MS < d <= 0`
 */
export function blinkDelay(now = Date.now()) {
  const t = Number.isFinite(now) ? now : 0;
  // `%` keeps the sign of its left operand, and a clock before the epoch is a
  // thing a test may hand this.
  return -(((t % KICKER_BLINK_MS) + KICKER_BLINK_MS) % KICKER_BLINK_MS);
}

/**
 * Chart data -> a node for the stage overlay.
 *
 * HTML rather than SVG on purpose: this rides *over* the scene, not inside it.
 * Anything drawn into the isometric SVG is scaled by the viewBox, so a chart in
 * there would grow and shrink with the room and its names would be unreadable
 * in a wide one. Geometry is in px and `%` (the type scale is 156%, so a `rem`
 * width would be half again as wide as it reads); only the type is in `rem`.
 *
 * @param {?object} data      from `chartFor`
 * @param {object}  [options]
 * @param {boolean} [options.animate] false on a render that did not move the
 *   playhead — the stage is rebuilt on every render and the wait ticker renders
 *   once a second while generating, so an unguarded animation loops for ever
 *   (the same bug as the emotion pop, 2.21).
 * @returns {?HTMLElement}
 */
export function chartPanel(data, { animate = true } = {}) {
  if (!data || !data.bars?.length) return null;
  const max = Math.max(1, data.max);

  return el(
    'div',
    {
      class: `stage-chart is-${data.kind}${animate ? '' : ' is-settled'}`,
      // Decoration over a scene the log already spells out in words; a screen
      // reader following the day log would only hear the same thing twice.
      'aria-hidden': 'true',
    },
    // The one thing that is drawn **above** the chart rather than in it
    // (`PROJECT.md` section 9): this round came back empty and the room is
    // being asked once more. Only the floor chart ever has one, and only on the
    // round the engine answered that way — the second empty round of a pair
    // carries no marker, because after it nobody is asked anything.
    //
    // Its *entrance* is the panel's own `chart-in`, which is what keeps it
    // inside `chartedKey`'s once-per-round rule with nothing extra to keep in
    // sync. Its **blink** is the one animation on this stage that deliberately
    // outlives `is-settled` (section 12 point 3): settled means "this is not
    // arriving", and a blink is not an arrival. The delay is what makes a
    // rebuilt node resume rather than restart — see `blinkDelay`.
    data.kicker
      ? el(
        'div',
        { class: 'stage-chart-kicker', style: `animation-delay: ${blinkDelay()}ms` },
        data.kicker,
      )
      : null,
    // The icon sits *above* the title (5.7), and the title keeps its own row:
    // two halves on one line rather than one long one, because "Who acts next ·
    // round 7" wrapped to two lines in a 240px panel, and a heading that
    // changes height as the round number grows is exactly the kind of thing
    // that reads as a bug. The right half is the part that moves.
    el(
      'div',
      { class: 'stage-chart-head' },
      chartIcon(data.kind),
      el(
        'div',
        { class: 'stage-chart-titles' },
        el('span', { class: 'stage-chart-title' }, data.title),
        data.subtitle ? el('span', { class: 'stage-chart-count' }, data.subtitle) : null,
      ),
    ),
    el(
      'div',
      { class: 'stage-chart-rows' },
      data.bars.map((bar, index) => el(
        'div',
        {
          class: 'stage-chart-row'
            + (bar.won ? ' is-won' : '')
            + (bar.quiet ? ' is-quiet' : ''),
          // Rows rise one after another rather than all at once; the CSS reads
          // this as its animation delay.
          style: `--row:${index}`,
        },
        el('span', { class: 'stage-chart-name', style: `color:${bar.color}` }, bar.label),
        el(
          'span',
          { class: 'stage-chart-track' },
          el('span', {
            class: 'stage-chart-fill',
            style: `width:${barPct(bar.value, max).toFixed(1)}%;background:${bar.color}`,
          }),
        ),
        el('span', { class: 'stage-chart-value' }, bar.valueLabel),
      )),
    ),
    data.note ? el('div', { class: 'stage-chart-note' }, data.note) : null,
  );
}

/** A value as a share of the track, never quite zero. */
export function barPct(value, max) {
  const pct = (100 * Math.max(0, Number(value) || 0)) / Math.max(1, max);
  return Math.max(MIN_BAR_PCT, Math.min(100, pct));
}

/**
 * The chart on screen at the beat `entryId`, if any.
 *
 * Both charts are **continuous**: they are a picture of where things stand at
 * this point of the day, not an interstitial that appears and gives way. So
 * this is a lookup of state at a point in the log, not a trigger — the panel
 * stays up beside whatever is playing and changes when the thing it shows
 * changes.
 *
 * The ballot wins where both apply. Once a paper has been read out at the Round
 * Table, the tally is what the room is watching; the round that decided who
 * talked before the vote is over.
 *
 * @param {Array}  entries  the day log so far, in order
 * @param {string} entryId  the beat on screen
 * @param {{nameOf: function, colorOf: function}} ctx
 */
export function chartFor(entries, entryId, ctx) {
  // A line from an invisible room is never on camera, so it never carries a
  // chart either. Both halves check this for themselves — they are exported and
  // tested separately — but it belongs here too, where it reads as the rule.
  const target = (entries ?? []).find((entry) => entry.id === entryId);
  if (!target || isInvisible(target.roomId)) return null;
  return ballotChartData(entries, entryId, ctx) ?? floorChartData(entries, entryId, ctx);
}

/**
 * Chart A — the round of intents behind whatever is on screen (2.5, 2.33).
 *
 * The most recent round recorded in `the-floor`, narrowed to the room the beat
 * happened in and to the beat's own phase. It goes up when a round is decided
 * and stays up until the next one replaces it, so the viewer can read it at
 * leisure while the winner is talking rather than catching it in passing.
 *
 * A round never leaks past its phase: a new phase opens with no chart until its
 * first round is decided, which is also what stops the discussion's last round
 * hanging around behind a ceremony.
 */
export function floorChartData(entries, entryId, { nameOf, colorOf } = {}) {
  let round = null;

  for (const entry of entries ?? []) {
    const rows = entry.roomId === 'the-floor' ? entry.detail?.floor : null;
    if (Array.isArray(rows) && rows.length) round = entry;
    if (entry.id !== entryId) continue;

    if (!round || isInvisible(entry.roomId) || entry.phaseId !== round.phaseId) return null;
    // One room per chart. A phase that runs in five boats asked all five at
    // once, and the camera is only ever in one of them.
    const here = round.detail.floor.filter((row) => row.roomId === entry.roomId);
    return here.length ? floorChart(here, round, { nameOf, colorOf }) : null;
  }
  return null;
}

function floorChart(here, round, { nameOf, colorOf }) {
  const label = (id) => nameOf?.(id) ?? id;
  const bars = [...here]
    .sort((a, b) => (b.urgency - a.urgency) || label(a.playerId).localeCompare(label(b.playerId)))
    .slice(0, MAX_CHART_ROWS)
    .map((row) => ({
      id: row.playerId,
      label: label(row.playerId),
      value: row.urgency,
      // A number for anybody who claimed something, a word for anybody who did
      // not: "0" reads as a failure, "quiet" reads as a choice.
      valueLabel: row.urgency > 0 ? String(row.urgency) : 'quiet',
      color: colorOf?.(row.playerId) ?? '#9fb5ac',
      won: Boolean(row.won),
      quiet: !row.act || row.urgency <= 0,
    }));

  const winners = here.filter((row) => row.won);
  const speaking = winners.filter((row) => row.canTalk);
  const list = (rows) => rows.map((row) => label(row.playerId)).join(' and ');

  let note;
  if (speaking.length > 1) note = `${list(speaking)} want it exactly as much — they talk over each other.`;
  else if (speaking.length === 1) note = `${label(speaking[0].playerId)} takes the floor.`;
  else if (winners.length) note = `${list(winners)} act without speaking.`;
  // The round where nobody wanted anything is charted like any other, and it is
  // the most informative one in the phase: a phase ends when a round comes back
  // empty (2.5), and a row of zeroes is what actually explains that. Said in
  // words as well, so an empty chart never reads as one that failed to load.
  else note = 'Nobody wants the floor, and the moment passes.';

  return {
    kind: 'floor',
    // What the panel animates on. A chart is continuous, so it must not replay
    // its bars on every line — only when the round behind it changes.
    key: `floor:${round.id}:${here[0]?.roomId ?? ''}`,
    hold: false,
    title: 'Who acts next',
    subtitle: round.step ? `round ${round.step}` : '',
    // Section 9. Read off the round's own marker rather than re-derived from
    // the bars: "every row is quiet" is true of *both* empty rounds of a pair
    // and the label is only true of the first, so the engine's flag is the only
    // thing that can tell them apart. A round recorded before section 9 carries
    // no flag and gets no label, which is right — nobody was asked again.
    kicker: round.detail?.askAgain ? SILENCE_KICKER : '',
    note,
    max: MAX_URGENCY,
    bars,
  };
}

/**
 * Chart B — the Round Table tally, growing a vote at a time (2.33).
 *
 * Built only from the **revealed** ballots, which are ordinary `say` entries the
 * room heard (`ceremonies.js` writes them with `detail: {vote, targetId}`). The
 * secret papers are written to `mollys-mind` and stay there.
 *
 * Continuous, like chart A: once the first paper has been read out the tally is
 * up for the rest of the ceremony — through Molly's lines, the count and the
 * exit statement — rather than blinking in and out on the vote beats alone.
 *
 * Bars keep the order a candidate was first named in, rather than re-sorting by
 * count: a bar that jumps rows as the reveal goes on is much harder to read than
 * one that simply grows. Nobody who has not yet been voted for gets a bar, so
 * the chart never shows the viewer a name before the room hears it.
 */
export function ballotChartData(entries, entryId, { nameOf, colorOf } = {}) {
  const list = entries ?? [];
  const index = list.findIndex((entry) => entry.id === entryId);
  if (index < 0) return null;
  const target = list[index];
  if (isInvisible(target.roomId)) return null;

  const inPhase = list.filter((entry) => entry.phaseId === target.phaseId);
  const ballots = inPhase.filter((entry) => entry.detail?.vote === true && entry.detail?.targetId);
  if (!ballots.length) return null;

  // Everything the room has heard so far. Nothing below the playhead is counted,
  // so the chart never shows a name before the voter has said it.
  const upTo = ballots.filter((entry) => list.indexOf(entry) <= index);
  if (!upTo.length) return null;

  const counts = new Map();
  for (const entry of upTo) {
    const id = entry.detail.targetId;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  // The count, once Molly has read it out. Both closing entries carry `tally`;
  // a tie also carries the leaders it could not separate.
  const closing = inPhase
    .filter((entry) => entry.detail?.tally && list.indexOf(entry) <= index)
    .at(-1) ?? null;

  const label = (id) => nameOf?.(id) ?? id;
  const picked = new Set(
    closing
      ? (Array.isArray(closing.detail.tie) && closing.detail.tie.length
        ? closing.detail.tie
        : leadersOf(closing.detail.tally))
      // Until then, the bar that grew most recently.
      : [upTo.at(-1).detail.targetId],
  );

  const bars = [...counts.entries()].map(([id, value]) => ({
    id,
    label: label(id),
    value,
    valueLabel: String(value),
    color: colorOf?.(id) ?? '#9fb5ac',
    won: picked.has(id),
    quiet: false,
  }));

  const note = closing
    ? (picked.size > 1
      ? `A tie between ${[...picked].map(label).join(' and ')}.`
      : `${label([...picked][0])} has the most votes — to the exit door.`)
    : `${label(upTo.at(-1).actorId)} votes ${label(upTo.at(-1).detail.targetId)}.`;

  return {
    kind: 'ballot',
    // Changes as each paper is read and again when the count lands, so the bars
    // animate on those beats and hold still on every other one.
    key: `ballot:${upTo.at(-1).id}:${closing?.id ?? ''}`,
    hold: false,
    title: 'The vote',
    subtitle: `${upTo.length} of ${ballots.length}`,
    note,
    max: ballots.length,
    bars,
  };
}

function leadersOf(tally) {
  const top = Math.max(...Object.values(tally));
  return Object.keys(tally).filter((id) => tally[id] === top);
}
