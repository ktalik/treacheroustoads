// A small Markdown renderer, because the interesting values in the log *are*
// Markdown: every prompt in `prompts/` is a Markdown document, and a model's
// answer usually is too. Dumping them as JSON made them unreadable.
//
// This covers the subset those documents use — headings, bold, italic, inline
// and fenced code, bullet and numbered lists, blockquotes, rules — and nothing
// else. It is not a CommonMark implementation and does not try to be.
//
// Everything is escaped before any tag is inserted, so model output cannot
// smuggle HTML into the page.

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(text) {
  return String(text ?? '').replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

/**
 * Inline formatting for one already-escaped line.
 *
 * Code spans are pulled out first and put back last, so `**` inside backticks
 * stays literal — which matters here, where prompts talk about their own syntax.
 */
function inline(escaped) {
  // Placeholders are `<n>`. The text is already escaped, so it cannot contain a
  // raw `<`, and none of the tags inserted below is a bare number — which makes
  // this collision-proof without reaching for an invisible sentinel character.
  // (A NUL would work too, but a literal NUL byte makes git treat this source
  // file as binary and stop diffing it.)
  const code = [];
  let out = escaped.replace(/`([^`]+)`/g, (_, body) => {
    code.push(body);
    return `<${code.length - 1}>`;
  });

  out = out
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*\w])\*([^*\n]+)\*(?![*\w])/g, '$1<em>$2</em>')
    .replace(/(^|[^_\w])_([^_\n]+)_(?![_\w])/g, '$1<em>$2</em>')
    // Only http(s) links get an href; anything else keeps just its label.
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
      (_, label, href) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`)
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');

  return out.replace(/<(\d+)>/g, (_, index) => `<code>${code[Number(index)]}</code>`);
}

/** Markdown text -> a `div.md` node. */
export function renderMarkdown(text) {
  const root = document.createElement('div');
  root.className = 'md';
  const lines = String(text ?? '').replace(/\r\n/g, '\n').split('\n');

  let paragraph = [];
  let list = null;

  function flushParagraph() {
    if (!paragraph.length) return;
    const p = document.createElement('p');
    // A single newline is a soft break, as in Markdown proper: the prompts are
    // hard-wrapped at ~90 characters and honouring those breaks left the text
    // ragged in a narrow column. Two trailing spaces still force a break.
    const joined = paragraph
      .map((line, index) => (index < paragraph.length - 1 && /  $/.test(line) ? `${line.trimEnd()}\n` : line.trimEnd()))
      .join(' ')
      .replace(/\n /g, '\n');
    p.innerHTML = inline(escapeHtml(joined)).replace(/\n/g, '<br>');
    root.append(p);
    paragraph = [];
  }

  function flushList() {
    if (list) root.append(list.node);
    list = null;
  }

  function flushAll() {
    flushParagraph();
    flushList();
  }

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];

    // Fenced code runs to its closing fence, or to the end of the text.
    const fence = /^\s*```(\w*)\s*$/.exec(line);
    if (fence) {
      flushAll();
      const body = [];
      i += 1;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
        body.push(lines[i]);
        i += 1;
      }
      const pre = document.createElement('pre');
      pre.className = 'md-code';
      const code = document.createElement('code');
      if (fence[1]) code.dataset.lang = fence[1];
      code.textContent = body.join('\n');
      pre.append(code);
      root.append(pre);
      continue;
    }

    if (!line.trim()) {
      flushAll();
      continue;
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      flushAll();
      // Headings inside a log box are chrome, not document structure: they all
      // render at one weight so a prompt's `#` cannot dwarf the panel.
      const node = document.createElement('div');
      node.className = `md-h md-h${heading[1].length}`;
      node.innerHTML = inline(escapeHtml(heading[2]));
      root.append(node);
      continue;
    }

    if (/^\s*([-*_])\s*\1\s*\1[-*_\s]*$/.test(line)) {
      flushAll();
      root.append(document.createElement('hr'));
      continue;
    }

    const quote = /^\s*>\s?(.*)$/.exec(line);
    if (quote) {
      flushAll();
      const node = document.createElement('blockquote');
      node.innerHTML = inline(escapeHtml(quote[1]));
      root.append(node);
      continue;
    }

    const bullet = /^\s*[-*+]\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (bullet || numbered) {
      flushParagraph();
      const wanted = bullet ? 'ul' : 'ol';
      if (!list || list.type !== wanted) {
        flushList();
        list = { type: wanted, node: document.createElement(wanted) };
      }
      const item = document.createElement('li');
      item.innerHTML = inline(escapeHtml((bullet ?? numbered)[1]));
      list.node.append(item);
      continue;
    }

    flushList();
    paragraph.push(line);
  }

  flushAll();
  return root;
}
