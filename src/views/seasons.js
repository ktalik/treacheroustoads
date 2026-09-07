// Main menu: every season, with its days nested underneath.

import { el } from '../dom.js';
import { getSeasons, deleteSeason } from '../store.js';
import { navigate } from '../router.js';

function dayChip(season, day) {
  return el(
    'a',
    {
      class: `day-chip is-${day.status}`,
      href: `#/seasons/${season.id}/days/${day.number}`,
      title: day.status === 'generated' ? 'Generated' : 'Not generated yet',
    },
    `Day ${day.number}`,
  );
}

function seasonCard(season, onChange) {
  const models = new Set(season.players.map((player) => player.modelId));
  return el(
    'article',
    { class: 'card season-card' },
    el(
      'header',
      { class: 'season-card-head' },
      el(
        'div',
        {},
        el('h2', {}, el('a', { href: `#/seasons/${season.id}` }, season.name)),
        el(
          'p',
          { class: 'muted' },
          `${season.players.length} players \u00b7 ${models.size} distinct models \u00b7 ${season.days.length} day${season.days.length === 1 ? '' : 's'}`,
        ),
      ),
      el(
        'button',
        {
          class: 'btn btn-ghost btn-danger',
          onclick: () => {
            if (confirm(`Delete "${season.name}"? This cannot be undone.`)) {
              deleteSeason(season.id);
              onChange();
            }
          },
        },
        'Delete',
      ),
    ),
    el('div', { class: 'day-strip' }, season.days.map((day) => dayChip(season, day))),
  );
}

export function seasonsView({ rerender }) {
  const seasons = getSeasons();

  const header = el(
    'div',
    { class: 'page-head' },
    el(
      'div',
      {},
      el('h1', {}, 'Seasons'),
      el('p', { class: 'muted' }, 'Every season is a run of the game. Open a day to watch it.'),
    ),
    el('a', { class: 'btn btn-primary', href: '#/seasons/new' }, 'New season'),
  );

  if (!seasons.length) {
    return el(
      'section',
      { class: 'page' },
      header,
      el(
        'div',
        { class: 'card empty-state' },
        el('div', { class: 'empty-mark' }, '\u25c9'),
        el('h2', {}, 'The pond is empty'),
        el(
          'p',
          { class: 'muted' },
          'No seasons yet. Create one, cast the players, and give each of them a model to play with.',
        ),
        el(
          'button',
          { class: 'btn btn-primary', onclick: () => navigate('/seasons/new') },
          'Create the first season',
        ),
      ),
    );
  }

  return el(
    'section',
    { class: 'page' },
    header,
    el('div', { class: 'season-grid' }, seasons.map((season) => seasonCard(season, rerender))),
  );
}
