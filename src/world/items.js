// The things a competition puts on the field, and that players can pick up,
// put down and use (PROJECT.md milestone 1.17).
//
// An item is a *portable* object: unlike the furniture in `locations.js` it has
// no fixed home, it belongs to whichever room it was last left in, and it can be
// carried. The catalogue below is closed on purpose — Molly invents the name
// ("the long red rope") but chooses the `kind` from this list, because `iso.js`
// has to be able to draw it. A kind with no glyph is a test failure, the same
// rule the emotions follow.

export const ITEM_KINDS = [
  'rope',
  'lantern',
  'banner',
  'barrel',
  'plank',
  'bucket',
  'bell',
  'sack',
  'key',
  'chest',
  'ball',
  'torch',
];

const KNOWN = new Set(ITEM_KINDS);

/** The kind if we can draw it, otherwise null. Model answers go through here. */
export function normalizeKind(value) {
  if (typeof value !== 'string') return null;
  const kind = value.trim().toLowerCase();
  return KNOWN.has(kind) ? kind : null;
}

/**
 * The Pond Shield is not one of the competition props: it is the prize hidden
 * inside one of them (PROJECT.md, "Optional prizes"). It never sits on the
 * field on its own, so it needs no coordinates and no glyph of its own.
 */
export const POND_SHIELD_NAME = 'The Pond Shield';

/** How many items a competition may put on the field at once. */
export const MAX_COMPETITION_ITEMS = 5;

/**
 * Where the day's equipment sits before anybody touches it: a row along the
 * near edge of the field, in front of the whole cast.
 *
 * The geometry is the whole point here. A row of equal `y` is a *diagonal* once
 * projected, so laying items out that way marched them straight through the
 * frogs — which is exactly what the first attempt did. A row that reads as
 * horizontal on screen is a row of constant depth (`x + y`), varying only in
 * `x - y`. Putting that row past the deepest anchor also settles the painter's
 * algorithm: nothing can be drawn in front of it, and its labels fall into the
 * empty margin below the floor instead of across somebody's face.
 */
export function itemSpots(location, count) {
  const { w, h } = location.grid;
  // Deep enough to clear the cast, shallow enough that the row is still wide.
  const depth = w + h - 5;
  // On a constant-depth line, x = (depth + d) / 2 and y = (depth - d) / 2, so
  // staying on the floor bounds d at both ends.
  const min = Math.max(depth - 2 * h, -w) + 0.7;
  const max = Math.min(2 * w - depth, w) - 0.7;
  const span = Math.max(0, max - min);
  const gap = count > 1 ? Math.min(2.4, span / (count - 1)) : 0;
  const centre = (min + max) / 2;

  return Array.from({ length: count }, (_, i) => {
    const d = centre + (i - (count - 1) / 2) * gap;
    return { x: (depth + d) / 2, y: (depth - d) / 2 };
  });
}

/**
 * Turns Molly's plan into placed items. `plan` entries are `{kind, name}` as the
 * model returned them; anything with an unknown kind is dropped rather than
 * drawn as a blank.
 *
 * @returns {Array<{id, kind, name, roomId, x, y, holderId, conceals}>}
 */
export function equipmentFor({ plan, location, roomId }) {
  const usable = (plan ?? [])
    .map((entry) => ({ kind: normalizeKind(entry?.kind), name: String(entry?.name ?? '').trim() }))
    .filter((entry) => entry.kind)
    .slice(0, MAX_COMPETITION_ITEMS);

  const spots = itemSpots(location, usable.length);
  return usable.map((entry, index) => ({
    id: `item-${index + 1}`,
    kind: entry.kind,
    name: entry.name || entry.kind,
    roomId,
    x: spots[index].x,
    y: spots[index].y,
    holderId: null,
    // Set later if Molly decided to hide the Shield in this one.
    conceals: null,
  }));
}
