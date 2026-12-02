import type { CSSProperties } from 'react';
import { fontStack } from '@/lib/fonts';
import { BITE_DARK_TYPES, BITE_THEME } from '@/lib/model/studio-defaults';
import type { GuideSection } from '@/lib/model/types';
import type { BrandBundle } from '@/lib/store/selectors';
import { contrastRatio, inkFor, isDark, mixHex } from '@/lib/utils';

const RADIUS = { sharp: '0px', soft: '12px', round: '24px' } as const;
const SCALE = { restrained: 0.84, balanced: 1, expressive: 1.2 } as const;

type Vars = CSSProperties & Record<`--${string}`, string | number>;

/** CSS variables for the whole guide, derived from brand data. */
export function guideVars(bundle: BrandBundle): Vars {
  const { guide, colors, typefaces } = bundle;
  const t = guide.theme;
  const color = (id: string | null) => colors.find((c) => c.id === id)?.hex;
  const bg = color(t.backgroundColorId) ?? '#FFFFFF';
  const ink = inkFor(bg);
  const accent = color(t.accentColorId) ?? ink;
  const heading = typefaces.find((f) => f.id === t.headingTypefaceId);
  const body = typefaces.find((f) => f.id === t.bodyTypefaceId);
  const darkest = colors.filter((c) => isDark(c.hex)).sort((a, b) => contrastRatio(b.hex, '#FFF') - contrastRatio(a.hex, '#FFF'))[0];
  if (guide.kind === 'bite') {
    // Bite Guides wear the studio's look, not the client's.
    return {
      '--g-bg': BITE_THEME.paper,
      '--g-ink': BITE_THEME.ink,
      '--g-muted': mixHex(BITE_THEME.ink, BITE_THEME.paper, 0.38),
      '--g-line': mixHex(BITE_THEME.ink, BITE_THEME.paper, 0.86),
      '--g-hover': mixHex(BITE_THEME.ink, BITE_THEME.paper, 0.94),
      '--g-accent': BITE_THEME.ink,
      '--g-accent-ink': '#FFFFFF',
      '--g-dark-stage': BITE_THEME.night,
      '--g-heading-font': BITE_THEME.headingFont,
      '--g-heading-weight': '800',
      '--g-body-font': BITE_THEME.bodyFont,
      '--g-radius': '18px',
      '--g-scale': 1,
    };
  }
  return {
    '--g-bg': bg,
    '--g-ink': ink,
    '--g-muted': mixHex(ink, bg, 0.38),
    '--g-line': mixHex(ink, bg, 0.86),
    '--g-hover': mixHex(ink, bg, 0.94),
    '--g-accent': accent,
    '--g-accent-ink': inkFor(accent),
    '--g-dark-stage': darkest?.hex ?? '#17161B',
    '--g-heading-font': fontStack(heading, 'Georgia, serif'),
    '--g-heading-weight': heading ? String(Math.max(...heading.weights)) : '700',
    '--g-body-font': fontStack(body, 'system-ui, -apple-system, "Segoe UI", sans-serif'),
    '--g-radius': RADIUS[t.corners],
    '--g-scale': SCALE[t.headingScale],
  };
}

/** Background a section actually sits on (its own color, an image, or the page). */
export function sectionBackground(section: GuideSection, bundle: BrandBundle): string {
  const hex = (id: string | null | undefined) => (id ? bundle.colors.find((c) => c.id === id)?.hex : undefined);
  const bg = section.style.background;
  if (bundle.guide.kind === 'bite' && bg.kind === 'none') return BITE_DARK_TYPES.has(section.type) ? BITE_THEME.night : BITE_THEME.paper;
  if (bg.kind === 'color') return hex(bg.colorId) ?? hex(bundle.guide.theme.backgroundColorId) ?? '#FFFFFF';
  if (bg.kind === 'image') return '#111111';
  return hex(bundle.guide.theme.backgroundColorId) ?? '#FFFFFF';
}

export type TextRole = 'heading' | 'eyebrow' | 'text';
const MIN_CONTRAST: Record<TextRole, number> = { heading: 3, eyebrow: 3, text: 4.5 };
const FIELD = { heading: 'headingColorId', eyebrow: 'eyebrowColorId', text: 'textColorId' } as const;

/**
 * The color a section uses for headings, eyebrows or body text:
 * 1. the section's own choice, if set;
 * 2. otherwise the guide-wide default, if it's readable on this background;
 * 3. otherwise Auto: black on light backgrounds, white on dark ones.
 */
export function resolveTextColor(section: GuideSection, bundle: BrandBundle, role: TextRole): { hex: string; source: 'section' | 'theme' | 'auto' } {
  const bg = sectionBackground(section, bundle);
  const hex = (id: string | null | undefined) => (id ? bundle.colors.find((c) => c.id === id)?.hex : undefined);
  const own = hex(section.style[FIELD[role]]);
  if (own) return { hex: own, source: 'section' };
  const bite = bundle.guide.kind === 'bite';
  // Bite Guides use the studio's colors, so the client's guide-wide text colors don't apply.
  const theme = bite ? undefined : hex(bundle.guide.theme[FIELD[role]]);
  if (theme && contrastRatio(theme, bg) >= MIN_CONTRAST[role]) return { hex: theme, source: 'theme' };
  if (bite && !isDark(bg)) return { hex: BITE_THEME.ink, source: 'auto' };
  return { hex: inkFor(bg), source: 'auto' };
}

export function contrastWarning(color: string, background: string, role: TextRole): string | null {
  const r = contrastRatio(color, background);
  return r < MIN_CONTRAST[role] ? `Hard to read on this background (${r.toFixed(1)}:1)` : null;
}

/** Colors for one section: background, text, headings, eyebrows. */
export function sectionVars(section: GuideSection, bundle: BrandBundle): Vars {
  const bgDef = section.style.background;
  const accentId = bundle.guide.theme.accentColorId;
  // Bite Guides never take the client's accent: their white pages stay black and white.
  const accent = bundle.guide.kind === 'bite' ? undefined : bundle.colors.find((c) => c.id === accentId)?.hex;
  const bg = sectionBackground(section, bundle);
  const text = resolveTextColor(section, bundle, 'text').hex;
  const vars: Vars = {
    '--s-ink': text,
    '--s-heading': resolveTextColor(section, bundle, 'heading').hex,
    '--s-eyebrow': resolveTextColor(section, bundle, 'eyebrow').hex,
    '--s-muted': mixHex(text, bg, 0.28),
    '--s-line': mixHex(inkFor(bg), bg, 0.84),
    '--s-hover': mixHex(inkFor(bg), bg, 0.93),
    '--g-accent-on-section': accent && contrastRatio(accent, bg) >= 3 ? accent : text,
  };
  if (bgDef.kind === 'color' || (bundle.guide.kind === 'bite' && BITE_DARK_TYPES.has(section.type) && bgDef.kind === 'none')) vars['--s-bg'] = bg;
  if (bgDef.kind === 'image') {
    vars['--s-bg'] = '#111111';
    vars['--s-muted'] = 'rgba(255,255,255,0.75)';
    vars['--s-line'] = 'rgba(255,255,255,0.25)';
    vars['--s-hover'] = 'rgba(255,255,255,0.1)';
    vars['--overlay'] = bgDef.overlay;
  }
  return vars;
}
