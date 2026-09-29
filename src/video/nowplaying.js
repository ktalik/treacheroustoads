// The name of the track that is playing, in the corner of the day video
// (iteration 71). Konrad: "When playing a track, show its name in top right
// corner, without file extension … The title fades in and out slowly, staying
// on screen for 10 seconds."
//
// Video only — the player in the browser has no music, so it has no title.
//
// Three decisions a reader would otherwise have to rediscover:
//
// - **Drawn onto the canvas, after the stage, not built into the stage's DOM.**
//   The title is a function of the film's own time `t` and of nothing on the
//   stage, so nothing about it belongs in `dayView`: the player cannot grow a
//   title by accident, and no CSS animation (with its own clock) is involved.
//   It also makes the fade cheap. A fade wants a frame every 1/30s, and the
//   stage behind it is usually still, so `record.js` draws the stage picture it
//   already has and only the title again — no render and no rasterising, which
//   are most of a frame's cost.
// - **The times come from the mix** (`trackLog` in `audio.js`), which writes each
//   track down the moment it starts playing it. So the name on screen and the
//   music under it cannot disagree about when a track changed.
// - **It yields the top-right corner to the ballot.** The Round Table's tally
//   lives there (5.7) and grows a bar at a time, so the title cannot sit under
//   it without stepping down the frame as the papers are read. While a ballot
//   is up the title sits bottom-right instead, where the floor chart would be —
//   and `chartFor` shows one chart or the other, never both.

/** How long the name takes to appear, how long it is fully visible, how long it takes to go. */
export const TITLE_FADE_IN_MS = 2000;
export const TITLE_HOLD_MS = 10000;
export const TITLE_FADE_OUT_MS = 2000;

/**
 * The look, in the frame's layout pixels (the 1280 × 720 the stage is laid out
 * at; `record.js` scales the drawing to 1080p or 4K). A quiet caption, like a
 * broadcast's "now playing": the app's own text colour on the chart panels'
 * plate, a small note in the accent colour.
 */
export const TITLE_FONT_PX = 13;
export const TITLE_MIN_FONT_PX = 9;
export const TITLE_MARGIN_PX = 12;
export const TITLE_PAD_X = 10;
export const TITLE_PAD_Y = 6;
export const TITLE_ICON_PX = 11;
export const TITLE_ICON_GAP = 7;
/** The widest the plate may be, as a share of the frame's width; a longer name is set smaller. */
export const TITLE_MAX_SHARE = 0.4;
const PLATE_FILL = 'rgba(6, 16, 14, 0.8)';
const PLATE_LINE = 'rgba(122, 168, 150, 0.3)';
const TEXT_COLOR = '#e7f2ec'; // --text
const ICON_COLOR = '#4fd1a5'; // --accent

/** Slow at both ends, so the fade reads as slow rather than as a switch being dimmed. */
function ease(x) {
  if (!(x > 0)) return 0;
  if (x >= 1) return 1;
  return x * x * (3 - 2 * x);
}

/**
 * The four moments of one title's life: it starts appearing, is fully there,
 * starts going, and has gone. A track shorter than the whole life cuts it at
 * its own end; one shorter than both fades never reaches full strength.
 */
export function titleSpan(entry) {
  const start = entry.start;
  const gone = Math.min(start + TITLE_FADE_IN_MS + TITLE_HOLD_MS + TITLE_FADE_OUT_MS, entry.end);
  const full = start + TITLE_FADE_IN_MS;
  const going = gone - TITLE_FADE_OUT_MS;
  return { start, full, going, gone };
}

/** How visible a track's name is at film time `t`, 0..1. Pure. */
export function titleOpacity(t, entry) {
  if (!entry) return 0;
  const { start, gone } = titleSpan(entry);
  if (!(t >= start && t < gone)) return 0;
  return ease(Math.min((t - start) / TITLE_FADE_IN_MS, (gone - t) / TITLE_FADE_OUT_MS, 1));
}

/** The name on screen at `t`: `{title, opacity}`, or null when there is none. Pure. */
export function nowPlayingAt(entries, t) {
  for (const entry of entries ?? []) {
    if (entry.start > t) break;
    const opacity = titleOpacity(t, entry);
    if (opacity > 0) return { title: entry.title, opacity, entry };
  }
  return null;
}

/**
 * Whether the title is changing at `t` — so the frame after this one must be
 * drawn — and, when it is not, the next moment it will start to (or the end of
 * the fade in, which is a moment it stops). Pure.
 *
 * @returns {{moving: boolean, next: number}} `next` is Infinity when no title
 *   is still to come.
 */
export function titleMotion(entries, t) {
  let moving = false;
  let next = Infinity;
  for (const entry of entries ?? []) {
    const { start, full, going, gone } = titleSpan(entry);
    if (t >= start && t < gone && !(t >= full && t < going)) moving = true;
    for (const moment of [start, full, going, gone]) {
      if (moment > t && moment < next) next = moment;
    }
  }
  return { moving, next };
}

/**
 * Where the title goes: top-right, unless the Round Table's tally is up in that
 * corner, when it goes bottom-right (see the top of this file).
 */
export function titleCorner(frame) {
  return frame?.querySelector?.('.stage-chart.is-ballot') ? 'bottom' : 'top';
}

/**
 * Draws the name onto a canvas already holding the frame's picture.
 *
 * @param {CanvasRenderingContext2D} context
 * @param {object} options
 * @param {string} options.title
 * @param {number} options.opacity  0..1
 * @param {number} options.scale  canvas pixels per layout pixel (1.5 at 1080p, 3 at 4K)
 * @param {number} options.width  the frame's width in layout pixels
 * @param {number} options.height  the frame's height in layout pixels
 * @param {string} options.fontFamily  the stage's own
 * @param {'top'|'bottom'} [options.corner]
 * @returns {{x: number, y: number, w: number, h: number, size: number}} the plate, in layout pixels
 */
export function drawNowPlaying(context, {
  title, opacity, scale, width, height, fontFamily, corner = 'top',
}) {
  context.save();
  context.setTransform(scale, 0, 0, scale, 0, 0);
  const room = width * TITLE_MAX_SHARE - 2 * TITLE_PAD_X - TITLE_ICON_PX - TITLE_ICON_GAP;
  let size = TITLE_FONT_PX;
  const fontAt = (px) => `600 ${px}px ${fontFamily}`;
  context.font = fontAt(size);
  let textWidth = context.measureText(title).width;
  if (textWidth > room) {
    size = Math.max(TITLE_MIN_FONT_PX, (size * room) / textWidth);
    context.font = fontAt(size);
    textWidth = context.measureText(title).width;
  }
  let text = title;
  // Past the smallest size, the end goes: a name that runs out of the frame is worse.
  while (textWidth > room && text.length > 1) {
    text = text.slice(0, -1);
    textWidth = context.measureText(`${text.trimEnd()}…`).width;
  }
  if (text !== title) text = `${text.trimEnd()}…`;

  const h = Math.round(size * 1.3) + 2 * TITLE_PAD_Y;
  const w = Math.ceil(textWidth) + 2 * TITLE_PAD_X + TITLE_ICON_PX + TITLE_ICON_GAP;
  const x = width - TITLE_MARGIN_PX - w;
  const y = corner === 'bottom' ? height - TITLE_MARGIN_PX - h : TITLE_MARGIN_PX;

  context.globalAlpha = Math.max(0, Math.min(1, opacity));
  context.beginPath();
  context.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 6);
  context.fillStyle = PLATE_FILL;
  context.fill();
  context.lineWidth = 1;
  context.strokeStyle = PLATE_LINE;
  context.stroke();

  // A quaver: a head and a stem with a flag, drawn rather than set as a glyph so
  // it does not depend on which font has one.
  const ix = x + TITLE_PAD_X;
  const cy = y + h / 2;
  const unit = TITLE_ICON_PX;
  context.fillStyle = ICON_COLOR;
  context.strokeStyle = ICON_COLOR;
  context.lineWidth = 1.4;
  context.beginPath();
  context.ellipse(ix + unit * 0.3, cy + unit * 0.3, unit * 0.27, unit * 0.2, -0.4, 0, Math.PI * 2);
  context.fill();
  context.beginPath();
  context.moveTo(ix + unit * 0.55, cy + unit * 0.28);
  context.lineTo(ix + unit * 0.55, cy - unit * 0.5);
  context.quadraticCurveTo(ix + unit * 0.62, cy - unit * 0.12, ix + unit * 1.0, cy - unit * 0.05);
  context.stroke();

  context.fillStyle = TEXT_COLOR;
  context.textBaseline = 'middle';
  context.fillText(text, ix + TITLE_ICON_PX + TITLE_ICON_GAP, cy + 0.5);
  context.restore();
  return { x, y, w, h, size };
}
