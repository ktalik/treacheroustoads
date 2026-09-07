// Season configuration: name the season and cast the players, where a player is
// just an OpenRouter model. Minimum five (PROJECT.md, milestone 1.2). Players
// pick their own names during the first day, so none are entered here.

import { el, mount } from '../dom.js';
import { modelPicker } from '../components/modelPicker.js';
import { loadModels } from '../openrouter.js';
import { createSeason, validateSeasonConfig, MIN_PLAYERS, getSeason, configDraftFrom } from '../store.js';
import { colorForSeat } from '../world/palette.js';
import { applyDefaults } from '../defaults.js';
import { navigate } from '../router.js';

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

  const root = el('section', { class: 'page' });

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
                  if (target.enabled && models.length) applyDefaults(draft, models);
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
            render();
          },
        },
        '\u2715',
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
          el('div', { class: 'player-list' }, draft.players.map(playerRow)),
          errors.players && el('p', { class: 'error' }, errors.players),
          el(
            'button',
            {
              class: 'btn btn-ghost',
              type: 'button',
              onclick: () => {
                draft.players.push({ modelId: '', modelName: '' });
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
  }

  render();

  loadModels().then((result) => {
    models = result.models;

    // Pre-select the usual line-up once the catalogue is here. Only empty slots
    // are touched, so nothing the user picked gets overwritten.
    const { missing } = applyDefaults(draft, models);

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
