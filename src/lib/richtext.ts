/**
 * Rich text, kept deliberately small: paragraphs, subheadings, bold, italic,
 * bulleted and numbered lists, and links. Stored as clean HTML built only from
 * those tags, so pasted Word/Google Docs styling never leaks into a guide and
 * nothing unsafe can be saved or shown.
 *
 * Older plain-text values (no tags) still work: each line becomes a paragraph.
 */

export type RichNode =
  | { type: 'text'; text: string }
  | { type: 'br' }
  | { type: 'p' | 'h3' | 'ul' | 'ol' | 'li' | 'strong' | 'em'; children: RichNode[] }
  | { type: 'a'; href: string; children: RichNode[] }
  /** Text in a brand color, referenced by color id so HEX changes flow through. */
  | { type: 'color'; colorId: string; children: RichNode[] };

const BLOCKS = new Set(['p', 'h3', 'ul', 'ol', 'li']);

export function isRichText(value: string): boolean {
  return /^\s*</.test(value);
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Plain text → HTML paragraphs. */
export function plainToHtml(text: string): string {
  return text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => `<p>${escapeHtml(l)}</p>`)
    .join('');
}

export function safeHref(href: string | null): string | null {
  if (!href) return null;
  const h = href.trim();
  if (/^https?:\/\//i.test(h) || /^mailto:/i.test(h) || /^tel:/i.test(h)) return h;
  if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(h)) return `https://${h}`;
  return null;
}

/** Walk any DOM node and keep only what rich text allows. */
function clean(node: Node): RichNode[] {
  if (node.nodeType === 3) {
    const text = (node.textContent ?? '').replace(/\s+/g, ' ');
    return text ? [{ type: 'text', text }] : [];
  }
  if (node.nodeType !== 1) return [];
  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  const kids = () => Array.from(el.childNodes).flatMap(clean);
  const style = el.getAttribute('style') ?? '';
  switch (tag) {
    case 'br':
      return [{ type: 'br' }];
    case 'p':
    case 'div':
      return [{ type: 'p', children: kids() }];
    case 'h1':
    case 'h2':
    case 'h3':
    case 'h4':
    case 'h5':
    case 'h6':
      return [{ type: 'h3', children: kids() }];
    case 'ul':
    case 'ol':
      return [{ type: tag, children: kids().filter((k) => k.type === 'li') }];
    case 'li':
      return [{ type: 'li', children: kids() }];
    case 'strong':
    case 'b':
      return [{ type: 'strong', children: kids() }];
    case 'em':
    case 'i':
      return [{ type: 'em', children: kids() }];
    case 'a': {
      const href = safeHref(el.getAttribute('href'));
      return href ? [{ type: 'a', href, children: kids() }] : kids();
    }
    case 'span': {
      const colorId = el.getAttribute('data-color');
      if (colorId && /^[A-Za-z0-9_-]{1,64}$/.test(colorId)) return [{ type: 'color', colorId, children: kids() }];
      // Google Docs marks bold/italic with inline styles on spans.
      let out = kids();
      if (/font-weight:\s*(bold|[6-9]00)/.test(style)) out = [{ type: 'strong', children: out }];
      if (/font-style:\s*italic/.test(style)) out = [{ type: 'em', children: out }];
      return out;
    }
    case 'script':
    case 'style':
    case 'head':
    case 'title':
    case 'meta':
    case 'img':
    case 'svg':
    case 'iframe':
    case 'object':
      return [];
    default:
      return kids();
  }
}

/** Put loose inline content inside paragraphs and drop empty blocks. */
function normalize(nodes: RichNode[]): RichNode[] {
  const out: RichNode[] = [];
  let loose: RichNode[] = [];
  const flush = () => {
    if (loose.some((n) => n.type !== 'br' && !(n.type === 'text' && !n.text.trim()))) out.push({ type: 'p', children: loose });
    loose = [];
  };
  for (const n of nodes) {
    if (n.type !== 'text' && n.type !== 'br' && BLOCKS.has(n.type)) {
      flush();
      if (n.type === 'p' || n.type === 'h3') {
        // A paragraph containing blocks (pasted markup) is flattened.
        const inner = n.children;
        if (inner.some((c) => c.type !== 'text' && c.type !== 'br' && BLOCKS.has(c.type))) out.push(...normalize(inner));
        else if (inner.some((c) => !(c.type === 'text' && !c.text.trim()) && c.type !== 'br')) out.push(n);
      } else if (n.type === 'ul' || n.type === 'ol') {
        if (n.children.length) out.push(n);
      } else out.push(n);
    } else loose.push(n);
  }
  flush();
  return out;
}

export function parseRichText(value: string): RichNode[] {
  if (!value?.trim()) return [];
  const html = isRichText(value) ? value : plainToHtml(value);
  if (typeof DOMParser === 'undefined') return [];
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  return normalize(Array.from(doc.body.childNodes).flatMap(clean));
}

function serialize(nodes: RichNode[]): string {
  return nodes
    .map((n) => {
      switch (n.type) {
        case 'text':
          return escapeHtml(n.text);
        case 'br':
          return '<br>';
        case 'a':
          return `<a href="${escapeHtml(n.href)}">${serialize(n.children)}</a>`;
        case 'color':
          return `<span data-color="${escapeHtml(n.colorId)}">${serialize(n.children)}</span>`;
        default:
          return `<${n.type}>${serialize(n.children)}</${n.type}>`;
      }
    })
    .join('');
}

/** Clean HTML for storage. */
export function sanitizeRichText(value: string): string {
  return serialize(parseRichText(value));
}

/** Text only, for summaries and search. */
export function richTextToPlain(value: string): string {
  if (!isRichText(value)) return value;
  const walk = (nodes: RichNode[]): string =>
    nodes
      .map((n) => (n.type === 'text' ? n.text : n.type === 'br' ? ' ' : `${walk(n.children)} `))
      .join('');
  return walk(parseRichText(value)).replace(/\s+/g, ' ').trim();
}

/** Split content into groups at each subheading (for column layouts). */
export function groupBySubheading(nodes: RichNode[]): { intro: RichNode[]; groups: { heading: RichNode; body: RichNode[] }[] } {
  const intro: RichNode[] = [];
  const groups: { heading: RichNode; body: RichNode[] }[] = [];
  for (const n of nodes) {
    if (n.type === 'h3') groups.push({ heading: n, body: [] });
    else if (groups.length) groups[groups.length - 1].body.push(n);
    else intro.push(n);
  }
  return { intro, groups };
}
