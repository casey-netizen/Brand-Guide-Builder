import type { PackageItem } from './model/types';
import { sanitizeRichText } from './richtext';

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * A package as a statement of work, ready to paste into a Moxie agreement:
 * formatted (bold name, bullet list) where the editor accepts it, plain text otherwise.
 */
export function packageForMoxie(p: PackageItem): { html: string; text: string } {
  const title = [p.name, p.price].filter((x) => x.trim()).join(' — ');
  const includes = sanitizeRichText(p.includes);
  const html = [
    `<p><strong>${esc(title)}</strong></p>`,
    p.subtitle.trim() ? `<p>${esc(p.subtitle)}</p>` : '',
    p.summary.trim() ? `<p>${esc(p.summary)}</p>` : '',
    includes ? `<p><strong>What’s included</strong></p>${includes}` : '',
  ].join('');
  return { html, text: [title, p.subtitle, p.summary, includes ? 'What’s included' : '', htmlToText(includes)].filter((x) => x.trim()).join('\n\n') };
}

/** Rich text to plain lines, with list items as bullets. */
function htmlToText(html: string): string {
  return html
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<\/(p|h[1-6]|ul|ol)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Copies formatted text where the browser allows it, plain text otherwise. */
export async function copyRich(html: string, text: string): Promise<void> {
  const w = globalThis as unknown as { ClipboardItem?: new (items: Record<string, Blob>) => unknown };
  if (w.ClipboardItem && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([
        new w.ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) }),
      ] as never);
      return;
    } catch {
      /* fall back to plain text */
    }
  }
  await navigator.clipboard.writeText(text);
}
