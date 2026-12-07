'use client';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { BrandColor } from '@/lib/model/types';
import { isRichText, plainToHtml, safeHref, sanitizeRichText } from '@/lib/richtext';
import { cx } from '@/lib/utils';
import { Icon } from './Icon';

type Format = 'bold' | 'italic' | 'h3' | 'ul' | 'ol' | 'link';

/**
 * A small formatting editor: Subheading, Bold, Italic, bullets, numbers, links.
 * Everything typed or pasted is cleaned to that set before it's saved.
 */
export function RichTextEditor({
  id,
  value,
  onChange,
  placeholder,
  minRows = 4,
  testId,
  colors = [],
  choices,
}: {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minRows?: number;
  testId?: string;
  /** All brand colors, so text already colored shows correctly. */
  colors?: BrandColor[];
  /** The colors offered in the picker (each once, A-Z). Defaults to `colors`. */
  choices?: BrandColor[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const lastEmitted = useRef<string | null>(null);
  const savedRange = useRef<Range | null>(null);
  const [active, setActive] = useState<Record<Format, boolean>>({ bold: false, italic: false, h3: false, ul: false, ol: false, link: false });
  const [linkOpen, setLinkOpen] = useState(false);
  const [colorOpen, setColorOpen] = useState(false);
  const [currentColor, setCurrentColor] = useState<string | null>(null);
  const [linkUrl, setLinkUrl] = useState('');
  const [empty, setEmpty] = useState(!value.trim());

  // Load the value into the editable area, unless it's the value we just typed.
  useEffect(() => {
    const el = ref.current;
    if (!el || value === lastEmitted.current) return;
    el.innerHTML = sanitizeRichText(isRichText(value) ? value : plainToHtml(value));
    paintColors();
    setEmpty(!el.textContent?.trim());
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Show colored text in its brand color while editing (the saved HTML keeps only the color id). */
  const paintColors = () => {
    ref.current?.querySelectorAll<HTMLElement>('span[data-color]').forEach((span) => {
      span.style.color = colors.find((c) => c.id === span.dataset.color)?.hex ?? '';
    });
  };
  const colorKey = colors.map((c) => c.id + c.hex).join();
  useEffect(paintColors, [colorKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const emit = () => {
    const el = ref.current;
    if (!el) return;
    const html = sanitizeRichText(el.innerHTML);
    lastEmitted.current = html;
    setEmpty(!el.textContent?.trim());
    onChange(html);
  };

  const refreshActive = () => {
    const sel = window.getSelection();
    if (!sel || !ref.current || !sel.anchorNode || !ref.current.contains(sel.anchorNode)) return;
    const node: Node | null = sel.anchorNode;
    const inside = (tag: string) => {
      let n: Node | null = node;
      while (n && n !== ref.current) {
        if (n.nodeType === 1 && (n as Element).tagName.toLowerCase() === tag) return true;
        n = n.parentNode;
      }
      return false;
    };
    let n: Node | null = node;
    let colorId: string | null = null;
    while (n && n !== ref.current) {
      if (n.nodeType === 1 && (n as HTMLElement).dataset?.color) {
        colorId = (n as HTMLElement).dataset.color ?? null;
        break;
      }
      n = n.parentNode;
    }
    setCurrentColor(colorId);
    setActive({
      bold: document.queryCommandState('bold'),
      italic: document.queryCommandState('italic'),
      h3: inside('h3'),
      ul: inside('ul'),
      ol: inside('ol'),
      link: inside('a'),
    });
  };

  useEffect(() => {
    document.addEventListener('selectionchange', refreshActive);
    return () => document.removeEventListener('selectionchange', refreshActive);
  });

  /** Tag of the block the caret is in (p, h3, li…). */
  const blockTag = (): string | null => {
    const sel = window.getSelection();
    let n: Node | null = sel?.anchorNode ?? null;
    while (n && n !== ref.current) {
      if (n.nodeType === 1 && /^(P|H3|LI|DIV)$/.test((n as Element).tagName)) return (n as Element).tagName.toLowerCase();
      n = n.parentNode;
    }
    return null;
  };

  const run = (cmd: string, arg?: string) => {
    ref.current?.focus();
    document.execCommand(cmd, false, arg);
    emit();
    refreshActive();
  };

  const apply = (f: Format) => {
    switch (f) {
      case 'bold':
        return run('bold');
      case 'italic':
        return run('italic');
      case 'h3':
        return run('formatBlock', active.h3 ? '<p>' : '<h3>');
      case 'ul':
        return run('insertUnorderedList');
      case 'ol':
        return run('insertOrderedList');
      case 'link': {
        if (active.link) return run('unlink');
        const sel = window.getSelection();
        savedRange.current = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
        setLinkUrl('');
        setLinkOpen(true);
      }
    }
  };

  const MARKER = '#010203';
  /** Color the selected text with a brand color (or back to the default). */
  const applyColor = (color: BrandColor | null) => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    if (!color) {
      // Remove brand color from any colored text the selection touches.
      el.querySelectorAll<HTMLElement>('span[data-color]').forEach((span) => {
        if (range.intersectsNode(span)) span.replaceWith(...Array.from(span.childNodes));
      });
    } else {
      document.execCommand('styleWithCSS', false, 'false');
      document.execCommand('foreColor', false, MARKER);
      // The browser marks the colored text; swap its marks for our own color reference.
      el.querySelectorAll<HTMLElement>('font[color], span[style*="color"]').forEach((node) => {
        const marked =
          node.tagName === 'FONT'
            ? (node.getAttribute('color') ?? '').toLowerCase() === MARKER
            : /rgb\(1,\s*2,\s*3\)/.test(node.getAttribute('style') ?? '');
        if (!marked) return;
        node.querySelectorAll('span[data-color]').forEach((inner) => inner.replaceWith(...Array.from(inner.childNodes)));
        const span = document.createElement('span');
        span.dataset.color = color.id;
        span.style.color = color.hex;
        span.append(...Array.from(node.childNodes));
        node.replaceWith(span);
      });
    }
    el.normalize();
    setColorOpen(false);
    emit();
    refreshActive();
  };

  const insertLink = () => {
    const href = safeHref(linkUrl);
    setLinkOpen(false);
    if (!href || !savedRange.current) return;
    ref.current?.focus();
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(savedRange.current);
    if (savedRange.current.collapsed) document.execCommand('insertText', false, linkUrl.trim());
    // Select the just-inserted text if needed, then link it.
    if (savedRange.current.collapsed && sel?.rangeCount) {
      const r = sel.getRangeAt(0);
      r.setStart(r.endContainer, Math.max(0, r.endOffset - linkUrl.trim().length));
      sel.removeAllRanges();
      sel.addRange(r);
    }
    document.execCommand('createLink', false, href);
    emit();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // Enter at the end of a subheading continues with a normal paragraph.
    if (e.key === 'Enter' && !e.shiftKey && blockTag() === 'h3') {
      e.preventDefault();
      document.execCommand('insertParagraph');
      document.execCommand('formatBlock', false, '<p>');
      emit();
      refreshActive();
      return;
    }
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      apply('link');
    }
  };

  const tools: Array<{ f: Format; label: string; icon: ReactNode }> = [
    { f: 'h3', label: 'Subheading', icon: <span className="rte__glyph">H</span> },
    { f: 'bold', label: 'Bold (⌘B)', icon: <span className="rte__glyph rte__glyph--b">B</span> },
    { f: 'italic', label: 'Italic (⌘I)', icon: <span className="rte__glyph rte__glyph--i">I</span> },
    { f: 'ul', label: 'Bulleted list', icon: <Icon name="listBullet" /> },
    { f: 'ol', label: 'Numbered list', icon: <Icon name="listNumber" /> },
    { f: 'link', label: 'Link (⌘K)', icon: <Icon name="link" /> },
  ];

  return (
    <div className="rte">
      <div className="rte__toolbar" role="toolbar" aria-label="Formatting">
        {tools.map((t) => (
          <button
            key={t.f}
            type="button"
            className="rte__btn"
            aria-pressed={active[t.f]}
            aria-label={t.f === 'link' && active.link ? 'Remove link' : t.label}
            title={t.f === 'link' && active.link ? 'Remove link' : t.label}
            onMouseDown={(e) => e.preventDefault()} // keep the text selection
            onClick={() => apply(t.f)}
          >
            {t.icon}
          </button>
        ))}
        {(choices ?? colors).length ? (
          <div className="rte__color-wrap">
            <button
              type="button"
              className="rte__btn"
              aria-label="Text color"
              title="Text color"
              aria-expanded={colorOpen}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setColorOpen((o) => !o)}
            >
              <span className="rte__glyph">A</span>
              <span className="rte__color-bar" style={{ background: colors.find((c) => c.id === currentColor)?.hex ?? 'currentColor' }} />
            </button>
            {colorOpen ? (
              <div className="rte__colors" role="menu" aria-label="Brand colors">
                <button
                  type="button"
                  role="menuitem"
                  className="rte__swatch rte__swatch--none"
                  title="Default text color"
                  aria-label="Default text color"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyColor(null)}
                />
                {(choices ?? colors).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    role="menuitem"
                    className="rte__swatch"
                    style={{ background: c.hex }}
                    title={c.name}
                    aria-label={c.name}
                    aria-pressed={currentColor === c.id || colors.find((x) => x.id === currentColor)?.hex.toUpperCase() === c.hex.toUpperCase()}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyColor(c)}
                  />
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
        {linkOpen ? (
          <form
            className="rte__link"
            onSubmit={(e) => {
              e.preventDefault();
              insertLink();
            }}
          >
            <input
              autoFocus
              className="input"
              placeholder="https://"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setLinkOpen(false)}
              aria-label="Link address"
            />
            <button className="btn btn--sm" type="submit">
              Add
            </button>
          </form>
        ) : null}
      </div>
      <div
        id={id}
        ref={ref}
        className={cx('rte__area', empty && 'rte__area--empty')}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        data-placeholder={placeholder}
        data-testid={testId}
        style={{ minHeight: `${minRows * 1.5 + 1.2}em` }}
        onFocus={() => document.execCommand('defaultParagraphSeparator', false, 'p')}
        onInput={emit}
        onKeyDown={onKeyDown}
        onPaste={(e) => {
          e.preventDefault();
          const html = e.clipboardData.getData('text/html');
          const text = e.clipboardData.getData('text/plain');
          if (html) document.execCommand('insertHTML', false, sanitizeRichText(html));
          else document.execCommand('insertText', false, text);
          emit();
        }}
      />
    </div>
  );
}
