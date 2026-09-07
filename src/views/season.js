// A single season: its cast, and the days that make it up.

import { el } from '../dom.js';
import { getSeason, addNextDay } from '../store.js';
import { navigate } from '../router.js';
import { livingPlayers, livingToads, hasEditor } from '../sim/rules.js';
import { phasesForDay } from '../schedule.js';

// Roles are the whole secret of the show, so they stay hidden until asked for.
// Kept outside the view: a re-render rebuilds the node, and a local flag would
// silently reset the toggle every time.
const rolesShown = new Set();

export function seasonView({ params, rerender }) {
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

  return el(
    'section',
    { class: 'page' },
    el(
      'div',
      { class: 'page-head' },
      el(
        'div',
        {},
        el('h1', {}, season.name),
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
        el('div', { class: 'day-list' }, season.days.map(dayRow)),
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
