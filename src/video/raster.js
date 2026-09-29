// A stage frame, as pixels (section 20).
//
// The frame is ordinary DOM — an SVG stage with HTML overlays over it — and the
// browser will only draw DOM into a canvas one way: serialised into an SVG
// `<foreignObject>`, loaded as an image, and drawn. Three things make that
// picture the same one the player shows:
//
// - **The stylesheet goes with it.** An SVG image is a document of its own and
//   sees none of the page's CSS, so the app's rules are read out of
//   `document.styleSheets` (never fetched — making a video must not touch the
//   network) and embedded. Its root is the `<svg>`, not `<html>`, so `rem` and
//   `:root`'s custom properties are pointed at it explicitly.
// - **Animations are baked.** An image runs its CSS animations on a clock of
//   its own that starts when it loads, so every entrance would be drawn at its
//   first keyframe — a title card at opacity 0. Each running animation is
//   paused at the point the *film's* clock says it has reached, with the CSS
//   idiom the silence label's blink already uses: a negative
//   `animation-delay` (section 12 point 3).
// - **Scroll is baked.** A scroll offset is not markup, so the thought card's
//   window (section 3 bug 2) would come back at line one. It is turned into a
//   negative margin on a wrapper, which is.
//
// **A `data:` URL, never a `blob:` one.** Measured on this machine: Chrome 154
// taints the canvas for an SVG-with-foreignObject image loaded from a `blob:`
// URL (`getImageData` and `new VideoFrame` both throw `SecurityError`) and not
// for the same bytes as a `data:` URL.

const SVG_NS = 'http://www.w3.org/2000/svg';
const XHTML_NS = 'http://www.w3.org/1999/xhtml';

/** The one wall-clock animation on the stage (section 12 point 3): its period. */
const BLINK_SELECTOR = '.stage-chart-kicker';

let cssCache = null;

/**
 * The app's stylesheet as text, read from the page's own parsed copy.
 *
 * Found by its path rather than by position, so a test page that links it as
 * `../assets/styles.css` finds it as well as the app does.
 */
export function appStylesheet(doc = document) {
  if (cssCache) return cssCache;
  const sheet = [...doc.styleSheets].find((candidate) => /\/assets\/styles\.css(\?|$)/.test(candidate.href ?? ''));
  if (!sheet) throw new Error('The stylesheet is not loaded, so a frame cannot be drawn.');
  cssCache = [...sheet.cssRules].map((rule) => rule.cssText).join('\n');
  return cssCache;
}

/**
 * Which moment an animated node's entrance is measured from.
 *
 * The same four freshness keys the player keeps (see `filming` in
 * `views/day.js`): a chart animates when its round changes, a card when it
 * arrives, the roster when its cast changes — and everything else, the
 * ceremony overlay and title cards and the emotion pop and a preference just
 * given, with the beat.
 */
export function arrivalFor(node, arrivals) {
  if (node.closest('.stage-chart')) return arrivals.chart;
  if (node.closest('.thought-layer')) return arrivals.card;
  if (node.closest('.stage-roster')) {
    // A value that has just landed pulses with the beat that set it (section
    // 18 point 3), not with the cast.
    return node.closest('.stage-roster-row.is-new') ? arrivals.beat : arrivals.roster;
  }
  return arrivals.beat;
}

function msOf(value) {
  const text = String(value).trim();
  if (text.endsWith('ms')) return parseFloat(text);
  if (text.endsWith('s')) return parseFloat(text) * 1000;
  return parseFloat(text) || 0;
}

/**
 * Pauses every CSS animation in a mounted frame where the film's clock says it
 * has got to, and reports how long anything in it will still be moving.
 *
 * @param {Element} frame  mounted, so its styles are computed
 * @param {{now: number, arrivals: object}} clock
 * @returns {{motionUntil: number, forever: boolean}} `motionUntil` is the film
 *   time the last finite animation ends at; `forever` is true when something
 *   never stops (the silence label's blink).
 */
export function bakeAnimations(frame, { now, arrivals }) {
  let motionUntil = -Infinity;
  let forever = false;
  // Only the nodes something is animating — asked of the animation engine
  // rather than of every node's computed style, which on a stage of several
  // hundred nodes was most of the cost of a frame.
  const nodes = typeof frame.getAnimations === 'function'
    ? [...new Set(frame.getAnimations({ subtree: true }).map((animation) => animation.effect?.target)
      .filter(Boolean))]
    : [frame, ...frame.querySelectorAll('*')];
  for (const node of nodes) {
    const style = getComputedStyle(node);
    if (!style.animationName || style.animationName === 'none') continue;
    const names = style.animationName.split(',').map((name) => name.trim());
    const delays = style.animationDelay.split(',').map(msOf);
    const durations = style.animationDuration.split(',').map(msOf);
    const counts = style.animationIterationCount.split(',').map((count) => count.trim());
    const pick = (list, index) => list[index % list.length];
    const blink = node.matches(BLINK_SELECTOR);
    const arrived = blink ? 0 : arrivalFor(node, arrivals);
    const elapsed = Math.max(0, now - arrived);
    const baked = names.map((name, index) => {
      if (name === 'none') return 0;
      const count = pick(counts, index);
      if (count === 'infinite') {
        forever = true;
        // A wall-clock animation measured from time zero is `blinkDelay(now)`
        // with the film's clock in place of `Date.now()`.
        if (blink) return -(now % Math.max(1, pick(durations, index)));
      } else {
        motionUntil = Math.max(
          motionUntil,
          arrived + pick(delays, index) + pick(durations, index) * (parseFloat(count) || 1),
        );
      }
      return pick(delays, index) - elapsed;
    });
    node.style.animationDelay = baked.map((ms) => `${ms}ms`).join(', ');
    node.style.animationPlayState = names.map(() => 'paused').join(', ');
  }
  return { motionUntil, forever };
}

/**
 * Turns every scrolled box in a frame into markup that draws the same way.
 *
 * Only the thought card's text window scrolls on the stage today, but this is
 * asked of every node rather than of that one class: a new scroll box in an
 * overlay would otherwise come out at offset zero in the video and nowhere
 * else, which is the kind of difference nobody looks for.
 */
export function bakeScroll(frame, doc = document) {
  for (const node of [...frame.querySelectorAll('*')]) {
    const top = node.scrollTop;
    const left = node.scrollLeft;
    if (!top && !left) continue;
    const wrapper = doc.createElement('div');
    wrapper.style.marginTop = `${-top}px`;
    wrapper.style.marginLeft = `${-left}px`;
    wrapper.append(...node.childNodes);
    node.append(wrapper);
  }
}

/**
 * The text of an SVG image that draws `frame` at `width` × `height` CSS pixels,
 * scaled by `scale` into the image's own pixels.
 *
 * `host` is the element the frame is mounted in: its computed font and colour
 * are what the frame inherited from `<body>` in the page, and the image has no
 * `<body>`. `rootFontSize` is `<html>`'s, for `rem`.
 */
export function frameSvg(frame, { width, height, scale = 1, css, host, rootFontSize }) {
  const inherited = getComputedStyle(host);
  const wrapperStyle = [
    `width:${width}px`, `height:${height}px`, 'margin:0', 'overflow:hidden',
    `font-family:${inherited.fontFamily}`, `font-size:${inherited.fontSize}`,
    `line-height:${inherited.lineHeight}`, `color:${inherited.color}`,
  ].join(';')
    // A font list quotes its family names ("Segoe UI"), and this goes in an
    // attribute that is itself double-quoted.
    .replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
  const markup = new XMLSerializer().serializeToString(frame);
  // `]]>` cannot appear in the stylesheet, but a CDATA section that it closed
  // early would turn the rest of the CSS into markup; split it if it ever does.
  const styleText = `${css}\n:root { font-size: ${rootFontSize}; }`.replaceAll(']]>', ']]]]><![CDATA[>');
  return `<svg xmlns="${SVG_NS}" width="${width * scale}" height="${height * scale}" `
    + `viewBox="0 0 ${width} ${height}">`
    + `<foreignObject x="0" y="0" width="${width}" height="${height}">`
    + `<div xmlns="${XHTML_NS}" class="${host.className}" style="${wrapperStyle}">`
    + `<style><![CDATA[${styleText}]]></style>`
    + markup
    + '</div></foreignObject></svg>';
}

/**
 * Draws the SVG text onto a 2D canvas context, covering it.
 *
 * `decode()` rather than `onload`: it resolves once the image can be drawn
 * without a further wait, which is what the next line needs.
 */
export async function drawSvg(svgText, context) {
  const image = await loadSvg(svgText);
  context.drawImage(image, 0, 0, context.canvas.width, context.canvas.height);
}

/**
 * The SVG text as a decoded image, ready to draw — and to draw again: a frame
 * whose stage has not changed since the last one reuses it (iteration 71's
 * fading title is drawn over the same stage picture thirty times a second).
 */
export async function loadSvg(svgText) {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
  try {
    await image.decode();
  } catch {
    // The usual cause is markup that is not well-formed XML, and the parser
    // says where; that sentence is the whole of the diagnosis.
    const parsed = new DOMParser().parseFromString(svgText, 'image/svg+xml');
    const fault = parsed.querySelector('parsererror')?.textContent?.trim().slice(0, 300);
    throw new Error('A frame of the video could not be drawn: the browser refused the picture of the stage'
      + (fault ? ` (${fault})` : '') + '.');
  }
  return image;
}
