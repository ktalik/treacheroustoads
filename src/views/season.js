// A single season: its cast, and the days that make it up.

import { el } from '../dom.js';
import { getSeason, addNextDay, removeLastDay, updateSeason, validateSeasonConfig, getPref, setPref,
  onExternalChange } from '../store.js';
import { downloadSeason } from '../storage/transfer.js';
import { navigate } from '../router.js';
import { livingPlayers, livingToads, hasEditor } from '../sim/rules.js';
import { phasesForDay, playedPhases } from '../schedule.js';
import { tableFinaleIn } from '../sim/ceremonies.js';
import { canFilm, RESOLUTIONS, DEFAULT_RESOLUTION, resolutionOf } from '../video/record.js';
import { startVideo, cancelVideo, saveVideoAgain, videoJob, videoJobFor, onVideoChange } from '../video/jobs.js';

// Roles are the whole secret of the show, so they stay hidden until asked for.
// Kept outside the view: a re-render rebuilds the node, and a local flag would
// silently reset the toggle every time.
const rolesShown = new Set();

/**
 * Which season's title is currently being edited (section 7 point 2).
 *
 * Outside the view for the same reason `rolesShown` is: this page re-renders
 * itself on every change, and a flag kept inside the closure would close the
 * field the moment anything asked for a redraw.
 */
const renaming = new Set();

/**
 * The name a rename would commit, or the reason it cannot.
 *
 * **It goes through `validateSeasonConfig`, and that is the point of it.** The
 * rule about an empty season name already exists and already has a message the
 * configuration screen shows; writing a second one here would be two places to
 * keep in step for one sentence, and they would drift the first time the
 * wording changed. The season's own configuration is spread in beside the new
 * name so the call is the same shape the form makes, and only `errors.name` is
 * read — a season already in play is not being re-validated, it is being
 * renamed.
 *
 * Pure and exported so the rule is checkable without a field to type into.
 */
export function renameCheck(season, typed) {
  const name = String(typed ?? '').trim();
  const errors = validateSeasonConfig({ ...season, name });
  if (errors.name) return { ok: false, reason: errors.name };
  return { ok: true, name, changed: name !== season.name };
}

/**
 * Whether a day holds anything a removal would destroy (2.16's rule, applied
 * one level up): entries and scenes, never the checkpoint — which stays null
 * until the first phase completes however many lines are already written.
 */
function dayHasContent(day) {
  return (day?.log?.entries?.length ?? 0) > 0 || (day?.scenes?.length ?? 0) > 0;
}

/**
 * What removing this day costs, in the words of the confirmation.
 *
 * It has to say what happens to the **season**, not only to the day: removing
 * a day undoes the roles it dealt, the people it took out, The Pond Shield and
 * the competitions Molly has run. "Delete day 3" alone would not tell anybody
 * that.
 */
/**
 * What has to be typed to remove a day (6.4).
 *
 * A browser `confirm` is one Enter key, and one Enter key on the button beside
 * "Start day N" is how day 1 of "Game of 10 Players" went. Typing the day's own
 * name cannot be done by reflex, and it cannot be done to the wrong day either:
 * the phrase names the number, so a stale dialog will not accept it.
 */
export function removalPhrase(day) {
  return `remove day ${day.number}`;
}

/** Whether what was typed is that phrase. Case and stray spaces are forgiven. */
export function phraseMatches(day, typed) {
  return String(typed ?? '').trim().toLowerCase().replace(/\s+/g, ' ') === removalPhrase(day);
}

export function removalWarning(season, day) {
  const previous = season.days[season.days.length - 2] ?? null;
  const held = [];
  const lines = day?.log?.entries?.length ?? 0;
  const scenes = day?.scenes?.length ?? 0;
  if (lines) held.push(`${lines} log line(s)`);
  if (scenes) held.push(`${scenes} scene(s)`);
  return `Remove day ${day.number} from ${season.name}?\n\n`
    + (held.length ? `${held.join(' and ')} are deleted for good.\n\n` : 'It has not been generated.\n\n')
    + (previous
      ? `The season goes back to the end of day ${previous.number}: roles, removals, `
        + 'The Pond Shield, the competitions Molly has run and any winner are all put back '
        + 'to how they stood then.'
      : 'The season goes back to freshly configured: no roles, no removals, no competitions, '
        + 'and the cast lose the names they chose on day 1. Day 1 reopens, ready to generate again.');
}

/**
 * The gate in front of `removeLastDay` (6.4).
 *
 * Iteration 33 put the control on the `.day-actions` row beside "Start day N"
 * behind a single `confirm`, and argued the placement on discoverability. It
 * bought discoverability with the one thing 2.16 says never to trade: a
 * destructive action one reflex away from the primary one. A day was cleared
 * with it and could not be got back.
 *
 * So three things, and none of them is decoration:
 *
 * - **it is not on the primary row** — the button lives inside a closed
 *   disclosure below the day list, so reaching it is a decision;
 * - **agreeing is typed, not pressed.** `confirm` accepts one Enter; this needs
 *   the day's own phrase in a field, and the destructive button stays disabled
 *   until it is there. Escape and the backdrop close, Enter does nothing (there
 *   is no form, so no button is a default), and Cancel is the one that looks
 *   like the primary action;
 * - **it says what goes.** `removalWarning()` is the wording, unchanged and
 *   still the single source of it — the line and scene count, what the season
 *   rolls back to, and for day 1 that the cast lose the names they chose.
 */
function openRemovalDialog(season, day, done) {
  // The first paragraph of the warning is the question, so it is the heading
  // rather than being written twice and drifting apart.
  const [question, ...paragraphs] = removalWarning(season, day).split('\n\n');

  const confirmButton = el(
    'button',
    {
      class: 'btn btn-ghost btn-danger',
      disabled: true,
      onclick: () => {
        // Checked again here, not only on the field's `input`: the button is
        // the gate, and a disabled attribute is a request.
        if (!phraseMatches(day, field.value)) return;
        close();
        const result = removeLastDay(season.id, day.number);
        // A refusal has a reason, and it is the user's to read. Nothing is
        // half-removed, so there is nothing to tidy up afterwards.
        if (!result.ok) alert(result.reason);
        done?.();
      },
    },
    `Remove day ${day.number}`,
  );

  const field = el('input', {
    type: 'text',
    class: 'confirm-phrase',
    autocomplete: 'off',
    'aria-label': `Type ${removalPhrase(day)} to confirm`,
    oninput: () => { confirmButton.disabled = !phraseMatches(day, field.value); },
  });

  const dialog = el(
    'div',
    {
      class: 'modal-backdrop',
      onclick: (event) => { if (event.target === dialog) close(); },
      onkeydown: (event) => { if (event.key === 'Escape') close(); },
    },
    el(
      'div',
      { class: 'modal card', role: 'dialog', 'aria-modal': 'true' },
      el('h2', {}, question),
      paragraphs.map((text) => el('p', {}, text)),
      el(
        'label',
        { class: 'confirm-phrase-line' },
        el('span', {}, 'Type ', el('code', {}, removalPhrase(day)), ' to confirm.'),
        field,
      ),
      el(
        'div',
        { class: 'modal-actions' },
        // Cancel is the primary-looking button here. The destructive one is
        // secondary and stays disabled until the phrase is typed.
        el('button', { class: 'btn btn-primary', onclick: () => close() }, 'Cancel'),
        confirmButton,
      ),
    ),
  );

  function close() { dialog.remove(); }
  document.body.append(dialog);
  field.focus();
  return dialog;
}

/** `m:ss` for a duration in milliseconds. */
export function clockText(ms) {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * The size a video is made at (iteration 69), remembered per viewer like the
 * karaoke speed — how somebody likes their files, not part of the season.
 */
export const VIDEO_RESOLUTION_PREF = 'videoResolution';

export function videoResolution() {
  return resolutionOf(getPref(VIDEO_RESOLUTION_PREF, DEFAULT_RESOLUTION)).id;
}

/** What choosing 4K costs, in measured numbers (see `docs/design/video.md`). */
export const VIDEO_SIZE_NOTE = '1080p is the default. 4K is sharper, but takes about 1.6× as long to make and the file is about 3× as large (measured: a 24-minute day, 10 minutes and 290 MB at 4K against 6 minutes and 89 MB at 1080p).';
/** The same cost in one line, shown under a day while 4K is chosen. */
export const VIDEO_4K_HINT = '4K takes about 1.6× as long to make, and the file is about 3× larger.';

/**
 * What the video control on a day says, as plain data (section 20): the button
 * and whether it may be pressed, and the line beside it. Pure and exported so
 * every state is checked as a sentence rather than by making a video.
 *
 * Nothing here is `btn-danger` and nothing raises a fault: making a video
 * destroys nothing, and a browser that cannot encode one has failed at nothing
 * either — the register of 6.5, where a refusal is information.
 */
export function videoControlState({ day, job, busyElsewhere, now = Date.now(), resolution = DEFAULT_RESOLUTION }) {
  if (job?.state === 'running') {
    const size = job.resolution && job.resolution !== DEFAULT_RESOLUTION ? ` at ${resolutionOf(job.resolution).label}` : '';
    return {
      button: null,
      choice: null,
      cancel: true,
      line: `Filming${size}… ${Math.floor(job.done * 100)}% · ${clockText(now - job.startedAt)}`,
      tone: 'running',
      progress: job.done,
    };
  }
  const filmable = canFilm(day);
  const preset = resolutionOf(resolution);
  const button = {
    label: 'Make video',
    disabled: !filmable || busyElsewhere,
    title: !filmable
      ? 'This day has no episode yet'
      : busyElsewhere
        ? 'Another day is being filmed'
        : `Render this day to a ${preset.label} MP4 file that plays at normal speed`,
  };
  // The size is chosen before pressing, and the cost of 4K is said beside the
  // choice rather than found out afterwards (iteration 69).
  const choice = {
    value: preset.id,
    disabled: button.disabled,
    options: Object.values(RESOLUTIONS).map(({ id, label }) => ({ id, label })),
    title: VIDEO_SIZE_NOTE,
    // Only on a row that can be filmed: a greyed-out day has nothing to cost.
    hint: preset.id === DEFAULT_RESOLUTION || button.disabled ? null : VIDEO_4K_HINT,
  };
  if (job?.state === 'done') {
    const { stats } = job;
    return {
      button, choice,
      again: true,
      // What the soundtrack could not do (iteration 70) — no music, a track
      // skipped — is said after the file, in the same line: the video is made.
      line: `Saved “${job.name}” — ${clockText(stats.mediaMs)} of video, `
        + `${(stats.bytes / 1e6).toFixed(1)} MB, made in ${clockText(stats.wallMs)}.`
        + (stats.soundNote ? ` ${stats.soundNote}` : ''),
      tone: 'done',
    };
  }
  if (job?.state === 'failed') return { button, choice, line: job.message, tone: 'failed' };
  if (job?.state === 'cancelled') return { button, choice, line: 'Cancelled — nothing was saved.', tone: 'quiet' };
  return { button, choice, line: null, tone: 'quiet' };
}

/**
 * The control itself. Rebuilt whole whenever the job moves, by the listener
 * `seasonView` holds — never by re-rendering the page, which would rebuild the
 * whole day list once a frame.
 */
function videoControl(season, day) {
  const job = videoJobFor(season.id, day.number);
  const running = videoJob()?.state === 'running';
  const view = videoControlState({ day, job, busyElsewhere: running && !job, resolution: videoResolution() });
  return el(
    'div',
    { class: `day-video is-${view.tone}`, dataset: { videoDay: `${season.id}:${day.number}` } },
    el(
      'div',
      { class: 'day-video-actions' },
      view.choice && el(
        'select',
        {
          class: 'day-video-size',
          'aria-label': 'Video size',
          title: view.choice.title,
          disabled: view.choice.disabled,
          onchange: (event) => {
            setPref(VIDEO_RESOLUTION_PREF, event.target.value);
            // One preference for every day: the other rows follow at once.
            for (const other of document.querySelectorAll('select.day-video-size')) other.value = event.target.value;
            const hint = event.target.value === DEFAULT_RESOLUTION ? '' : VIDEO_4K_HINT;
            for (const span of document.querySelectorAll('.day-video-hint')) {
              span.textContent = hint;
              span.hidden = !hint;
            }
            for (const button of document.querySelectorAll('.day-video-go')) {
              button.title = button.title.replace(/a (1080p|4K) MP4/, `a ${resolutionOf(event.target.value).label} MP4`);
            }
          },
        },
        ...view.choice.options.map(({ id, label }) => el('option', { value: id, selected: id === view.choice.value }, label)),
      ),
      view.button && el(
        'button',
        {
          class: 'btn btn-ghost btn-sm day-video-go',
          disabled: view.button.disabled,
          title: view.button.title,
          onclick: () => startVideo(season.id, day.number, { resolution: videoResolution() }),
        },
        view.button.label,
      ),
      view.cancel && el('button', { class: 'btn btn-ghost btn-sm', onclick: cancelVideo }, 'Cancel'),
      view.progress !== undefined && el(
        'span',
        { class: 'day-video-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100',
          'aria-valuenow': String(Math.floor(view.progress * 100)) },
        el('span', { class: 'day-video-fill', style: `width:${(view.progress * 100).toFixed(1)}%` }),
      ),
    ),
    // Under the day and its button together, never squeezed in beside them:
    // a line in the button's column took the width the day's own row needed.
    (view.line || view.again) && el(
      'p',
      { class: 'day-video-line small' },
      view.line ?? '',
      view.again && el(
        'button',
        { class: 'btn btn-ghost btn-xs', title: 'Save the same file again', onclick: () => saveVideoAgain() },
        'Save again',
      ),
    ),
    // What 4K costs, under the row like the line above and for its reason:
    // beside the choice it took the width the day's own row needed (seen in a
    // screenshot). Drawn empty at 1080p so a change of choice can fill it in on
    // every row without the page being redrawn.
    view.choice && !view.choice.disabled && el(
      'p',
      { class: 'day-video-line day-video-hint small', hidden: !view.choice.hint },
      view.choice.hint ?? '',
    ),
  );
}

export function seasonView({ params, rerender }) {
  const node = seasonPage({ params, rerender });
  // The video control follows the job in place (section 20). Every day's
  // control is redrawn, not only the one being filmed, because the others say
  // whether they may start.
  const stopWatchingVideo = onVideoChange(() => {
    const season = getSeason(params.seasonId);
    if (!season) return;
    for (const old of node.querySelectorAll('.day-video')) {
      const number = Number(old.dataset.videoDay.split(':').at(-1));
      const day = season.days.find((candidate) => candidate.number === number);
      if (day) old.replaceWith(videoControl(season, day));
    }
  });
  node.addEventListener('view:teardown', stopWatchingVideo);
  // A day generated in another tab shows up here without a reload (section 16
  // point 2) — this page is the day list, so it is exactly what the point is
  // about. Removed on teardown, like every other listener in a view.
  const stopWatchingTabs = onExternalChange(() => rerender());
  node.addEventListener('view:teardown', stopWatchingTabs);
  return node;
}

function seasonPage({ params, rerender }) {
  const showRoles = rolesShown.has(params.seasonId);
  const season = getSeason(params.seasonId);
  if (!season) {
    return el(
      'section',
      { class: 'page' },
      el('div', { class: 'card empty-state' }, el('h2', {}, 'No such season'), el('a', { class: 'btn btn-ghost', href: '#/' }, 'Back to seasons')),
    );
  }

  const dayRow = (day) => {
    const phases = phasesForDay(day.number);
    // How many it played: a day that ended at the Round Table (section 21
    // point 3) did not play its evening or its Toads Meeting.
    const played = playedPhases(day.number, tableFinaleIn(day.log?.entries)).length;
    // A day that stopped part-way says where it got to, because it can be
    // carried on rather than run again (1.10).
    const through = day.status !== 'generated' && day.checkpoint?.phaseIndex
      ? phases[day.checkpoint.phaseIndex - 1]
      : null;
    return el(
      'a',
      { class: `day-row is-${day.status}`, href: `#/seasons/${season.id}/days/${day.number}` },
      el('span', { class: 'day-row-number' }, `Day ${day.number}`),
      el(
        'span',
        { class: 'day-row-meta' },
        through
          ? `${day.checkpoint.phaseIndex} of ${phases.length} phases \u2014 through ${through.title}`
          : played < phases.length
            ? `${played} phases — ended at the Round Table`
            : `${phases.length} phases`,
      ),
      el(
        'span',
        { class: `pill ${day.status === 'generated' ? 'pill-ok' : 'pill-warn'}` },
        day.status === 'generated' ? 'Generated' : through ? 'Part-generated' : 'Not generated',
      ),
      el('span', { class: 'day-row-go' }, '\u25b6'),
    );
  };

  // The row is a link, and a button inside a link is a click that navigates;
  // so the video control sits beside it rather than in it (section 20).
  const dayItem = (day) => el(
    'div',
    { class: 'day-item' },
    dayRow(day),
    videoControl(season, day),
  );

  /**
   * The season's title, and the field it becomes (section 7 point 2).
   *
   * **Renaming is not destructive and must not feel like it.** There is no
   * confirmation and no typed phrase — that machinery belongs to removing a day
   * (6.4), and spending it here would teach the wrong thing about which
   * controls on this page are dangerous. A rename writes one string; the ✕
   * beside it is Escape.
   *
   * Enter and blur commit, Escape cancels. Three things make that work:
   *
   *  - **`settled` guards both ways out.** Removing a focused node is not
   *    reliably a `blur`, and an Escape that re-renders removes the field — so
   *    without the flag, cancelling could still be followed by a commit of the
   *    text it had just thrown away.
   *  - **Cancel prevents its own `mousedown`.** Otherwise pressing it blurs the
   *    field first, which commits, and the button then has nothing to cancel.
   *  - **An empty name does not close the field.** It says why and hands the
   *    caret back, because closing would look like the rename had worked.
   */
  function titleBlock() {
    if (!renaming.has(season.id)) {
      return el(
        'div',
        { class: 'season-title' },
        el('h1', {}, season.name),
        el(
          'button',
          {
            class: 'btn btn-ghost btn-sm season-rename',
            title: 'Rename this season',
            onclick: () => { renaming.add(season.id); rerender?.(); },
          },
          'Rename',
        ),
      );
    }

    let settled = false;
    const message = el('p', { class: 'error season-rename-error', hidden: true });

    const commit = () => {
      if (settled) return;
      const result = renameCheck(season, field.value);
      if (!result.ok) {
        message.textContent = result.reason;
        message.hidden = false;
        field.focus();
        field.select();
        return;
      }
      settled = true;
      renaming.delete(season.id);
      if (result.changed) updateSeason(season.id, { name: result.name });
      rerender?.();
    };

    const cancel = () => {
      if (settled) return;
      settled = true;
      renaming.delete(season.id);
      rerender?.();
    };

    const field = el('input', {
      type: 'text',
      class: 'season-title-field',
      value: season.name,
      'aria-label': 'Season name',
      autocomplete: 'off',
      onkeydown: (event) => {
        if (event.key === 'Enter') { event.preventDefault(); commit(); }
        else if (event.key === 'Escape') { event.preventDefault(); cancel(); }
      },
      onblur: () => commit(),
    });

    const block = el(
      'div',
      { class: 'season-title is-editing' },
      el(
        'div',
        { class: 'season-title-row' },
        field,
        // `mousedown` is where the field would lose focus, so both buttons take
        // it away from the browser: the click then lands on a field that is
        // still focused and still holds what was typed.
        el('button', {
          class: 'btn btn-primary btn-sm',
          onmousedown: (event) => event.preventDefault(),
          onclick: () => commit(),
        }, 'Save'),
        el('button', {
          class: 'btn btn-ghost btn-sm',
          onmousedown: (event) => event.preventDefault(),
          onclick: () => cancel(),
        }, 'Cancel'),
      ),
      message,
    );
    // The field is mounted by the router, so focusing it here would be focusing
    // a node with no document. A microtask is enough — `el` has already built
    // the tree by the time the view is appended.
    queueMicrotask(() => { if (field.isConnected) { field.focus(); field.select(); } });
    return block;
  }

  const lastDay = season.days.at(-1) ?? null;
  const removable = Boolean(lastDay) && (season.days.length > 1 || dayHasContent(lastDay));
  // Off the primary row and inside a closed disclosure (6.4). Only ever the
  // last day, and **absent** on every other one rather than present and
  // disabled: an affordance that is there but will not work is an invitation to
  // argue with it. A fresh season's empty day 1 is not worth removing either —
  // there is nothing to take back and a pending day 1 is what it would leave.
  const takeback = removable
    ? el(
        'details',
        { class: 'day-takeback' },
        el('summary', {}, 'Take a day back…'),
        el(
          'p',
          { class: 'muted small' },
          `Removing day ${lastDay.number} undoes what it did to the season — the roles it dealt, `
          + 'the people it took out, The Pond Shield and the competitions Molly has run. '
          + 'It cannot be undone, and there is no copy of the day anywhere else.',
        ),
        el(
          'button',
          {
            // Destructive at rest, not only on hover (2.16): the button that
            // wiped a day twice looked like every other button on the page.
            class: 'btn btn-ghost btn-danger btn-sm',
            title: `Undo day ${lastDay.number} and put the season back to how it stood before it`,
            onclick: () => openRemovalDialog(season, lastDay, () => rerender?.()),
          },
          `Remove day ${lastDay.number}…`,
        ),
      )
    : null;

  return el(
    'section',
    { class: 'page' },
    el(
      'div',
      { class: 'page-head' },
      el(
        'div',
        {},
        titleBlock(),
        el(
          'p',
          { class: 'muted' },
          `Created ${new Date(season.createdAt).toLocaleDateString()} \u00b7 ${season.players.length} players`,
        ),
      ),
      el(
        'div',
        { class: 'season-card-actions' },
        el(
          'a',
          { class: 'btn btn-ghost', href: `#/seasons/${season.id}/copy`, title: 'Start a new season with this line-up' },
          'Copy configuration',
        ),
        // 6.7. Up here with the other whole-season actions, and a long way from
        // the day-removal disclosure at the bottom of the day list — 6.4 put
        // that behind a typed phrase, and nothing new should crowd it.
        el(
          'button',
          {
            class: 'btn btn-ghost',
            title: 'Save this whole season — cast, days, logs — to a file',
            onclick: () => downloadSeason(season),
          },
          'Export to a file',
        ),
        el('a', { class: 'btn btn-ghost', href: '#/' }, 'All seasons'),
      ),
    ),

    el(
      'div',
      { class: 'columns' },
      el(
        'div',
        { class: 'card' },
        el('header', { class: 'card-head' }, el('h2', {}, 'Days')),
        el('div', { class: 'day-list' }, season.days.map(dayItem)),
        el(
          'div',
          { class: 'day-actions' },
          season.winner
            ? el(
                'p',
                { class: `banner is-${season.winner.toLowerCase()}` },
                season.winner === 'Toad'
                  ? 'The Toads have the castle. The Frogs can no longer outvote them.'
                  : 'Every Toad is gone. The Frogs hold the pond.',
              )
            : season.days.at(-1)?.status === 'generated'
              ? el(
                  'button',
                  {
                    class: 'btn btn-primary',
                    onclick: () => {
                      const next = addNextDay(season.id);
                      if (next) navigate(`/seasons/${season.id}/days/${next.number}`);
                    },
                  },
                  `Start day ${(season.days.at(-1)?.number ?? 0) + 1}`,
                )
              : el('p', { class: 'muted small' }, 'Generate the current day before the next one opens.'),
        ),
        // Deliberately its own row, below the primary one (6.4).
        takeback,
      ),
      el(
        'div',
        { class: 'card' },
        el('header', { class: 'card-head' }, el('h2', {}, 'Crew')),
        el(
          'ul',
          { class: 'cast-list' },
          el(
            'li',
            { class: 'cast-item' },
            el('span', { class: 'cast-name' }, 'Molly'),
            el('span', { class: 'cast-model' }, season.molly?.modelName ?? '—'),
          ),
          el(
            'li',
            { class: 'cast-item' },
            el('span', { class: 'cast-name' }, 'Video Editor'),
            hasEditor(season)
              ? el('span', { class: 'cast-model' }, season.editor.modelName)
              : el('span', { class: 'cast-model' }, 'off — episodes keep every beat'),
          ),
        ),
        el(
          'header',
          { class: 'card-head cast-head' },
          el('h2', {}, 'Cast'),
          season.players.some((player) => player.role)
            ? el(
                'label',
                { class: 'checkline small' },
                el('input', {
                  type: 'checkbox',
                  checked: showRoles,
                  onchange: (event) => {
                    if (event.target.checked) rolesShown.add(season.id);
                    else rolesShown.delete(season.id);
                    rerender?.();
                  },
                }),
                el('span', {}, 'Reveal roles'),
              )
            : null,
        ),
        season.players.some((player) => player.role)
          ? el(
              'p',
              { class: 'muted small' },
              `${livingPlayers(season).length} still in the castle`
              + (showRoles ? ` \u2014 ${livingToads(season).length} of them Toads` : ''),
            )
          : null,
        el(
          'ul',
          { class: 'cast-list' },
          season.players.map((player, index) =>
            el(
              'li',
              { class: 'cast-item' + (player.removed ? ' is-removed' : '') },
              el(
                'span',
                { class: 'cast-name-cell' },
                el('span', { class: 'seat-swatch', style: `background:${player.color ?? 'transparent'}` }),
                player.name
                  ? el('span', { class: 'cast-name' }, player.name)
                  : el('span', { class: 'cast-name is-unnamed' }, `Player ${player.seat ?? index + 1}`),
                showRoles && player.role
                  ? el('span', { class: `role-tag is-${player.role.toLowerCase()}` }, player.role)
                  : null,
                // The Shield is hidden state — its holder may tell nobody — so
                // it shows only when the user asks to see behind the curtain.
                showRoles && player.pondShield
                  ? el('span', { class: 'role-tag is-shield', title: 'Carrying The Pond Shield' }, '◈ Shield')
                  : null,
                player.removed
                  ? el(
                      'span',
                      { class: 'muted small' },
                      player.removed.reason === 'toads'
                        ? `taken night ${player.removed.day}`
                        : `voted out day ${player.removed.day}`,
                    )
                  : null,
              ),
              el('span', { class: 'cast-model' }, player.modelName || player.modelId),
            ),
          ),
        ),
        el(
          'p',
          { class: 'muted small' },
          'Players choose their own names on the first day. Roles are assigned in-game too: everyone starts as a Frog, and Molly touches the first Toads at the Round Table on Day 1.',
        ),
      ),
    ),
  );
}
