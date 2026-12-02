'use client';
import { useEffect, useState } from 'react';
import type { BrandTypeface } from './model/types';

/**
 * Fonts in the guide. Google Fonts load automatically by family name. Each
 * style (weight × italic) is requested on its own, so a style a family doesn't
 * have can't break the others, and we can tell which styles exist.
 * Commercial fonts need a web licence and self-hosted files (Phase 2 uploads).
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
