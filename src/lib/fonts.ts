'use client';
import { useEffect, useState } from 'react';
import type { BrandTypeface, StoredFileRef } from './model/types';
import { storedFileUrl } from './cloud/files';

/**
 * Fonts in the guide. Google Fonts load automatically by family name. Each
 * style (weight × italic) is requested on its own, so a style a family doesn't
 * have can't break the others, and we can tell which styles exist.
 * Uploaded font files (commercial fonts) are loaded with @font-face, unless
 * "Show in guides" is turned off for that font.
 */

export const ALL_WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900] as const;

export const WEIGHT_NAMES: Record<number, string> = {
  100: 'Thin',
  200: 'Extra Light',
  300: 'Light',
  400: 'Regular',
  500: 'Medium',
  600: 'Semibold',
  700: 'Bold',
  800: 'Extra Bold',
  900: 'Black',
};

export function styleName(weight: number, italic: boolean): string {
  const base = WEIGHT_NAMES[weight] ?? String(weight);
  if (!italic) return base;
  return weight === 400 ? 'Italic' : `${base} Italic`;
}

function familyParam(family: string) {
  return encodeURIComponent(family.trim()).replace(/%20/g, '+');
}

export function googleStyleHref(family: string, weight: number, italic: boolean): string {
  return `https://fonts.googleapis.com/css2?family=${familyParam(family)}:ital,wght@${italic ? 1 : 0},${weight}&display=swap`;
}

/* ------------------------------ link loading ------------------------------ */

type LoadState = 'loading' | 'ok' | 'missing';
const linkState = new Map<string, LoadState>();
const waiters = new Map<string, Array<(s: LoadState) => void>>();

/** Add a stylesheet once; resolves when it loads or fails. */
function loadStylesheet(href: string): Promise<LoadState> {
  const known = linkState.get(href);
  if (known && known !== 'loading') return Promise.resolve(known);
  return new Promise((resolve) => {
    const list = waiters.get(href) ?? [];
    list.push(resolve);
    waiters.set(href, list);
    if (known === 'loading') return;
    linkState.set(href, 'loading');
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.dataset.brandFont = '1';
    const done = (s: LoadState) => {
      linkState.set(href, s);
      if (s === 'missing') link.remove();
      (waiters.get(href) ?? []).forEach((w) => w(s));
      waiters.delete(href);
    };
    link.onload = () => done('ok');
    link.onerror = () => done('missing');
    document.head.appendChild(link);
  });
}

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Load every chosen style of every Google typeface. */
export function useGoogleFonts(typefaces: BrandTypeface[]) {
  const wanted = typefaces
    .filter((t) => t.source === 'google' && t.family.trim())
    .flatMap((t) => {
      const weights = t.weights.length ? t.weights : [400];
      // Italics load quietly alongside each weight; a family without them just skips them.
      return weights.flatMap((w) => [googleStyleHref(t.family, w, false), googleStyleHref(t.family, w, true)]);
    });
  const key = useDebounced(Array.from(new Set(wanted)).sort().join('\n'), 500);
  useEffect(() => {
    if (!key) return;
    key.split('\n').forEach((href) => void loadStylesheet(href));
  }, [key]);
}

export type StyleAvailability = { status: 'idle' | 'checking' | 'done' | 'unreachable'; family: string; weights: number[] };

/**
 * Which weights a Google Fonts family offers. Each style is requested once;
 * Google answers with an error for styles that don't exist.
 */
export function useGoogleStyleAvailability(family: string, enabled: boolean): StyleAvailability {
  const name = useDebounced(family.trim(), 700);
  const [state, setState] = useState<StyleAvailability>({ status: 'idle', family: '', weights: [] });
  useEffect(() => {
    if (!enabled || !name) {
      setState({ status: 'idle', family: name, weights: [] });
      return;
    }
    let cancelled = false;
    setState({ status: 'checking', family: name, weights: [] });
    const checks = ALL_WEIGHTS.map((w) => loadStylesheet(googleStyleHref(name, w, false)).then((r) => ({ w, ok: r === 'ok' })));
    // A family every Google Fonts user can load: if this fails, Google is unreachable, not the family missing.
    const control = loadStylesheet(googleStyleHref('Roboto', 400, false));
    Promise.all([control, Promise.all(checks)]).then(([controlState, results]) => {
      if (cancelled) return;
      if (controlState !== 'ok') setState({ status: 'unreachable', family: name, weights: [] });
      else setState({ status: 'done', family: name, weights: results.filter((r) => r.ok).map((r) => r.w) });
    });
    return () => {
      cancelled = true;
    };
  }, [name, enabled]);
  return state;
}

export function fontStack(t: BrandTypeface | undefined, fallback = 'system-ui, sans-serif'): string {
  if (!t || !t.family.trim()) return fallback;
  const generic = t.fallback === 'display' ? 'sans-serif' : t.fallback;
  return `"${t.family.trim().replace(/"/g, '')}", ${generic}`;
}

export function googleSpecimenUrl(family: string): string {
  return `https://fonts.google.com/specimen/${familyParam(family)}`;
}

/* ------------------------------ uploaded fonts ------------------------------ */

const FONT_FORMATS: Record<string, string> = { woff2: 'woff2', woff: 'woff', otf: 'opentype', ttf: 'truetype' };
const FORMAT_ORDER = ['woff2', 'woff', 'otf', 'ttf'];

/** A file's weight and style, read from its name ("Sirie-SemiBoldItalic.otf" → 600 italic). */
export function fontFileStyle(fileName: string): { weight: number | null; italic: boolean } {
  const n = fileName.replace(/\.[a-z0-9]+$/i, '').toLowerCase().replace(/[\s_-]+/g, '');
  const italic = /(italic|oblique)/.test(n);
  const table: [RegExp, number][] = [
    [/(thin|hairline)/, 100],
    [/(extra|ultra)light/, 200],
    [/light/, 300],
    [/(semi|demi)bold/, 600],
    [/(extra|ultra)bold|heavy/, 800],
    [/black/, 900],
    [/bold/, 700],
    [/medium/, 500],
    [/(regular|normal|book|roman)/, 400],
  ];
  const hit = table.find(([re]) => re.test(n));
  return { weight: hit ? hit[1] : null, italic };
}

/** @font-face rules for a typeface's uploaded files (only web-usable formats). */
export function uploadedFontFaces(t: BrandTypeface): string {
  if (t.showInGuides === false || !t.family.trim()) return '';
  const files = (t.fontFiles ?? []).filter((f) => FONT_FORMATS[ext(f.fileName)] && storedFileUrl(f));
  if (!files.length) return '';
  // Group by style, so each style lists its formats best-first.
  const groups = new Map<string, { weight: number | null; italic: boolean; files: StoredFileRef[] }>();
  for (const f of files) {
    const s = fontFileStyle(f.fileName);
    const key = `${s.weight}|${s.italic}`;
    const g = groups.get(key) ?? { ...s, files: [] };
    g.files.push(f);
    groups.set(key, g);
  }
  const single = groups.size === 1;
  const family = t.family.trim().replace(/["\\]/g, '');
  return Array.from(groups.values())
    .map((g) => {
      const src = g.files
        .sort((a, b) => FORMAT_ORDER.indexOf(ext(a.fileName)) - FORMAT_ORDER.indexOf(ext(b.fileName)))
        .map((f) => `url("${storedFileUrl(f).replace(/"/g, '%22')}") format("${FONT_FORMATS[ext(f.fileName)]}")`)
        .join(', ');
      // One file with no weight in its name covers every weight.
      const weight = g.weight ?? (single ? '100 900' : 400);
      return `@font-face{font-family:"${family}";src:${src};font-weight:${weight};font-style:${g.italic ? 'italic' : 'normal'};font-display:swap;}`;
    })
    .join('\n');
}

function ext(fileName: string) {
  return (/\.([a-z0-9]+)$/i.exec(fileName)?.[1] ?? '').toLowerCase();
}

/** Load uploaded font files (commercial fonts) so the guide shows them. */
export function useUploadedFonts(typefaces: BrandTypeface[]) {
  const css = typefaces
    .filter((t) => t.source !== 'google')
    .map(uploadedFontFaces)
    .filter(Boolean)
    .join('\n');
  useEffect(() => {
    if (!css) return;
    const el = document.createElement('style');
    el.dataset.brandFonts = '1';
    el.textContent = css;
    document.head.appendChild(el);
    return () => el.remove();
  }, [css]);
}
