// Season configuration: name the season and cast the players, where a player is
// just an OpenRouter model. Minimum five (PROJECT.md, milestone 1.2). Players
// pick their own names during the first day, so none are entered here.

import { el, mount } from '../dom.js';
import { modelPicker } from '../components/modelPicker.js';
import { loadModels } from '../openrouter.js';
import { createSeason, validateSeasonConfig, MIN_PLAYERS, getSeason, configDraftFrom } from '../store.js';
import { colorForSeat } from '../world/palette.js';
import { applyDefaults } from '../defaults.js';
import { estimateEpisodes } from '../sim/rules.js';
import { navigate } from '../router.js';

/**
 * A ceiling on what the total-players field will build, so a slipped keystroke
 * cannot ask for a thousand model pickers. It is not a rule about the game —
 * `validateSeasonConfig` owns the floor and there is no legal maximum — which
 * is why it lives here and nothing else reads it.
 */
export const MAX_SEATS = 40;

/**
 * The estimate, and what it assumed (6.2). Pure and exported so the wording is
 * checked, the way `removalWarning()` is.
 *
 * It returns the sentence **in parts** rather than pre-baked (6.2a): the count
 * is the one thing the field exists to tell you and it took Konrad seconds to
 * find inside the prose, so the view draws it as its own element in the
 * theme's green and a size up. Parts, not a string the view picks a number out
 * of with a regex — a regex over your own sentence is a bug waiting for a
 * pluralisation.
 *
 * The assumptions are on screen because they are not the ones `PROJECT.md`
 * §6.2 writes down: it says two Toads and one Frog a day, and the game as built
 * deals three Toads above eight players and takes two Frogs a day from day 2.
 * A planning number nobody can check is worse than no number — and making the
 * number louder must not make its footnote quieter.
 */
export function estimateNote(playerCount) {
  const { episodes, toadCount, removalsPerDay } = estimateEpisodes(playerCount);
  return {
    lead: 'That is about',
    count: String(episodes),
    unit: `episode${episodes === 1 ? '' : 's'}.`,
    assumed:
      `${toadCount} Toads dealt on day 1 for a cast of ${playerCount}, `
      + `${removalsPerDay} Frogs leaving every day from day 2 — the name in last night’s `
      + 'envelope, then the Round Table’s vote — and the Toads winning as soon as they are '
      + 'no longer outnumbered.',
  };
}

/**
 * Configure a season, either from scratch or from an existing one (1.5).
 *
 * Copying opens this same screen with the line-up filled in rather than making
 * the season straight away: the whole point of running the same cast again is
 * usually to change one seat.
 */
export function seasonFormView({ params = {} } = {}) {
  const source = params.seasonId ? getSeason(params.seasonId) : null;
  const draft = configDraftFrom(source) ?? {
    name: `Season ${new Date().getFullYear()}`,
    players: Array.from({ length: MIN_PLAYERS }, () => ({ modelId: '', modelName: '' })),
    // Molly always hosts. The Video Editor is opt-in: without one the episode
    // keeps every beat, which is the cheaper and more literal default.
    molly: { modelId: '', modelName: '' },
    editor: { enabled: false, modelId: '', modelName: '' },
  };

  let models = [];
  let modelsNote = 'Loading the OpenRouter model catalogue\u2026';
  let errors = {};
  // Why the seat count is not the number that was just typed, when it is not.
  let castNote = '';
  // The whole page is remounted on every render, so a field being driven from
  // the keyboard has to be handed its focus back.
  let focusCount = false;
  // The seats *this form* filled from the default line-up (6.2b), by identity.
  // They are not the user's picks, so the shrink rule below may drop them; a
  // seat leaves the set the moment its picker is touched.
  const autoFilled = new WeakSet();

  /**
   * Fills every empty slot from the default line-up, and remembers which seats
   * it filled. The only route to `applyDefaults` in this view, so a seat can
   * never be auto-filled without being marked.
   */
  function fillDefaults() {
    if (!models.length) return { applied: 0, missing: [] };
    const wereEmpty = draft.players.filter((player) => !player.modelId);
    const result = applyDefaults(draft, models);
    wereEmpty.forEach((player) => {
      if (player.modelId) autoFilled.add(player);
    });
    return result;
  }

  const root = el('section', { class: 'page' });

  /**
   * Sets the size of the cast (6.2).
   *
   * Growing appends seats and fills them from the default line-up straight
   * away (6.2b) \u2014 the point asks for them to be "automatically populated",
   * which means as they appear, not on some later pass.
   *
   * Shrinking **refuses to destroy a model the user has already chosen**: it
   * drops seats off the end and stops at the last one the user assigned,
   * saying so. That is `applyDefaults`' rule from the other side \u2014 nothing
   * here may overwrite a pick \u2014 and the per-row \u2715 button is still the
   * explicit way to take an assigned seat out. A seat this form filled itself
   * is not a pick, so it may be dropped again; otherwise 6.2b would make
   * typing 12 a one-way door.
   *
   * The floor is `MIN_PLAYERS`, exactly as the \u2715 button already refuses
   * below it. The view says nothing about it: the one floor message in the app
   * is `validateSeasonConfig`'s.
   */
  function setPlayerCount(wanted) {
    const target = Math.max(MIN_PLAYERS, Math.min(MAX_SEATS, Math.round(wanted) || 0));

    if (target > draft.players.length) {
      while (draft.players.length < target) draft.players.push({ modelId: '', modelName: '' });
      fillDefaults();
      castNote = '';
    } else if (target < draft.players.length) {
      const droppable = (player) => !player.modelId || autoFilled.has(player);
      let kept = draft.players.length;
      while (kept > target && droppable(draft.players[kept - 1])) kept -= 1;
      draft.players.length = kept;
      castNote = kept > target
        ? `Stopped at ${kept}: player ${kept} has a model assigned. `
          + 'Take assigned players out with \u2715 to go lower.'
        : '';
    }
  }

  function submit() {
    errors = validateSeasonConfig(draft);
    if (Object.keys(errors).length) {
      render();
      return;
    }
    const season = createSeason(draft);
    navigate(`/seasons/${season.id}`);
  }

  /** A picker bound to `target.modelId` / `target.modelName`. */
  function pickerFor(target) {
    if (!models.length) {
      return el('div', { class: 'model-picker is-loading' }, el('span', { class: 'muted' }, modelsNote));
    }
    return modelPicker({
      models,
      value: target.modelId,
      onChange: (model) => {
        target.modelId = model?.id ?? '';
        target.modelName = model?.name ?? '';
        // Whatever is in this seat now, the user put it there.
        autoFilled.delete(target);
      },
    });
  }

  function crewRow(label, hint, target, { optional = false } = {}) {
    const off = optional && target.enabled === false;
    return el(
      'div',
      { class: 'crew-row' + (off ? ' is-off' : '') },
      el(
        'div',
        { class: 'crew-label' },
        el('strong', {}, label),
        el('span', { class: 'muted small' }, hint),
        optional
          ? el(
              'label',
              { class: 'checkline small' },
              el('input', {
                type: 'checkbox',
                checked: target.enabled !== false,
                onchange: (event) => {
                  target.enabled = event.target.checked;
                  // Defaults ran while this was off, so fill it in now rather
                  // than handing the user an empty search box.
                  if (target.enabled) fillDefaults();
                  render();
                },
              }),
              el('span', {}, 'Use one'),
            )
          : null,
      ),
      off
        ? el(
            'div',
            { class: 'crew-off-note muted small' },
            'Off — the episode keeps every beat of the day, uncut.',
          )
        : pickerFor(target),
    );
  }

  function playerRow(player, index) {
    return el(
      'div',
      { class: 'player-row' },
      el(
        'span',
        { class: 'player-seat' },
        el('span', { class: 'seat-swatch', style: `background:${colorForSeat(index + 1)}` }),
        `Player ${index + 1}`,
      ),
      pickerFor(player),
      el(
        'button',
        {
          class: 'btn btn-ghost btn-danger',
          type: 'button',
          title: 'Remove this player',
          disabled: draft.players.length <= MIN_PLAYERS,
          onclick: () => {
            draft.players.splice(index, 1);
            castNote = '';
            render();
          },
        },
        '\u2715',
      ),
    );
  }

  /**
   * The total-players field, and the season-length estimate it drives (6.2).
   *
   * The count is committed on `change` — blur, Enter or a spinner click — not
   * on every keystroke: seats are rebuilt on commit, and typing "12" one
   * character at a time would clamp "1" to the floor and leave the "2" landing
   * on a five.
   */
  function castSizeRow() {
    const { lead, count, unit, assumed } = estimateNote(draft.players.length);
    return el(
      'div',
      { class: 'cast-size' },
      el(
        'label',
        { class: 'field cast-size-field' },
        el('span', { class: 'field-label' }, 'Players'),
        el('input', {
          type: 'number',
          class: 'cast-size-input',
          min: String(MIN_PLAYERS),
          max: String(MAX_SEATS),
          step: '1',
          value: String(draft.players.length),
          onchange: (event) => {
            setPlayerCount(Number(event.target.value));
            focusCount = true;
            render();
          },
        }),
      ),
      el(
        'div',
        { class: 'cast-estimate' },
        // The spaces are text nodes here rather than padding inside the parts,
        // so `textContent` reads as the sentence it looks like.
        el(
          'p',
          { class: 'cast-estimate-line' },
          el('span', {}, `${lead} `),
          el('strong', { class: 'cast-estimate-count' }, count),
          el('span', {}, ` ${unit}`),
        ),
        el('span', { class: 'muted small' }, `Assuming ${assumed}`),
        castNote ? el('span', { class: 'cast-size-note small' }, castNote) : null,
      ),
    );
  }

  function render() {
    const assigned = draft.players.filter((player) => player.modelId).length;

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
            el('h1', {}, source ? `Copy of ${source.name}` : 'Configure a season'),
            el(
              'p',
              { class: 'muted' },
              source
                ? `The same line-up as ${source.name}, ready to change. Nothing that happened in that `
                  + 'season comes across — names, roles and days all start again.'
                : `At least ${MIN_PLAYERS} players, each playing as a model served by OpenRouter.`,
            ),
          ),
          el('a', { class: 'btn btn-ghost', href: '#/' }, 'Cancel'),
        ),

        el(
          'div',
          { class: 'card' },
          el(
            'label',
            { class: 'field' },
            el('span', { class: 'field-label' }, 'Season name'),
            el('input', {
              type: 'text',
              value: draft.name,
              placeholder: 'Season 1',
              oninput: (event) => {
                draft.name = event.target.value;
              },
            }),
          ),
          errors.name && el('p', { class: 'error' }, errors.name),
        ),

        el(
          'div',
          { class: 'card' },
          el('header', { class: 'card-head' }, el('h2', {}, 'Crew')),
          el(
            'div',
            { class: 'crew-list' },
            crewRow('Molly', 'The Keeper of the Pond — hosts the day and runs the Round Table.', draft.molly),
            crewRow(
              'Video Editor',
              'Reads the simulation logs and cuts them into the episode.',
              draft.editor,
              { optional: true },
            ),
          ),
          errors.molly && el('p', { class: 'error' }, errors.molly),
          errors.editor && el('p', { class: 'error' }, errors.editor),
        ),

        el(
          'div',
          { class: 'card' },
          el(
            'header',
            { class: 'card-head' },
            el('h2', {}, 'Cast'),
            el(
              'span',
              {
                class:
                  assigned === draft.players.length && draft.players.length >= MIN_PLAYERS
                    ? 'pill pill-ok'
                    : 'pill pill-warn',
              },
              `${assigned} / ${draft.players.length} assigned`,
            ),
          ),
          el(
            'p',
            { class: 'muted small' },
            'Players choose their own names on the first day — here you only pick who is playing.',
          ),
          castSizeRow(),
          el('div', { class: 'player-list' }, draft.players.map(playerRow)),
          errors.players && el('p', { class: 'error' }, errors.players),
          el(
            'button',
            {
              class: 'btn btn-ghost',
              type: 'button',
              // Same path as the count field, so a seat added here is filled
              // and droppable on exactly the same terms (6.2b).
              onclick: () => {
                setPlayerCount(draft.players.length + 1);
                render();
              },
            },
            '+ Add player',
          ),
        ),

        el(
          'div',
          { class: 'form-actions' },
          el('span', { class: 'muted' }, modelsNote),
          el('button', { class: 'btn btn-primary', type: 'button', onclick: submit }, source ? 'Create the copy' : 'Create season'),
        ),
      ),
    );

    // The node the change came from was thrown away by that mount, so a user
    // driving the count from the keyboard gets the caret back.
    if (focusCount) {
      focusCount = false;
      const input = root.querySelector('.cast-size-input');
      if (input) {
        // `preventScroll`, because the field is already in front of whoever
        // just typed in it and `focus()` otherwise scrolls the page to it.
        input.focus({ preventScroll: true });
        input.select?.();
      }
    }
  }

  render();

  loadModels().then((result) => {
    models = result.models;

    // Pre-select the usual line-up once the catalogue is here. Only empty slots
    // are touched, so nothing the user picked gets overwritten.
    const { missing } = fillDefaults();

    const source =
      result.source === 'network'
        ? `${models.length} models live from OpenRouter.`
        : result.source === 'cache'
          ? `${models.length} models from cache.`
          : `OpenRouter unreachable \u2014 showing ${models.length} well-known models only.`;
    modelsNote = missing.length
      ? `${source} ${missing.length} default${missing.length > 1 ? 's are' : ' is'} no longer served: `
        + `${missing.join(', ')} \u2014 pick replacement${missing.length > 1 ? 's' : ''}.`
      : source;
    render();
  });

  return root;
}
