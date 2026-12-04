import type { AssetCategory } from './model/types';

/** Default download folder for each category. */
export const CATEGORY_FOLDERS: Record<AssetCategory, string> = {
  'primary-logos': 'Logos/Primary Logos',
  'secondary-logos': 'Logos/Secondary Logos',
  'brand-marks': 'Logos/Brand Marks',
  icons: 'Icons',
  typography: 'Typography',
  illustrations: 'Illustrations',
  'graphic-elements': 'Graphic Elements',
  'patterns-textures': 'Patterns',
  photography: 'Imagery',
  'social-media': 'Social Media',
  packaging: 'Packaging',
  print: 'Print',
  other: 'Other',
};

/** Reading logo file names into items and color versions (pure, no browser needed). */
/* --------------------------------------------- reading names into versions */

// Words that describe a color version. A run of these in a file name is the
// version ("Dark Teal", "Red and White", "Full Color"); the rest is the item.
const COLOR_WORDS = new Set(
  (
    'red orange yellow green blue purple violet lavender lilac pink magenta fuchsia coral peach salmon teal turquoise aqua cyan mint ' +
    'navy indigo cobalt sky royal maroon burgundy wine plum berry rose blush gold golden silver bronze copper brass white black gray grey ' +
    'charcoal slate cream ivory beige tan brown chocolate mocha olive sage forest lime emerald jade ruby crimson scarlet mustard ochre ' +
    'sand stone taupe khaki rust terracotta neon pastel metallic transparent clear ' +
    'eggplant aubergine denim cornflower pistachio periwinkle cerulean sapphire mauve chartreuse seafoam midnight onyx ebony merlot espresso'
  ).split(' '),
);
// Words that belong with a color ("Single Color Black", "Reversed White", "Dark Teal").
const MODIFIERS = new Set([
  'dark', 'light', 'bright', 'deep', 'pale', 'soft', 'muted', 'neon', 'off', 'warm', 'cool', 'hot',
  'single', 'one', '1', 'two', '2', 'three', '3', 'full', 'color', 'colour', 'colors', 'colours', 'tone', 'spot',
  'reversed', 'reverse', 'knockout', 'inverse', 'inverted', 'solid', 'outline', 'mono', 'monochrome',
]);
const PHRASES: [RegExp, string][] = [
  [/\bfull[ -]?colou?r\b/i, 'Full Color'],
  [/\b(one|1|single)[ -]?colou?r\b/i, 'One Color'],
  [/\b(two|2)[ -]?colou?r\b/i, 'Two Color'],
  [/\b(reversed?|knock[ -]?out|inverse)\b/i, 'Reversed'],
  [/\b(mono(chrome)?)\b/i, 'Monochrome'],
  [/\bgr[ae]yscale\b/i, 'Grayscale'],
];

const titleCase = (w: string) => (w === 'and' || w === '&' ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());

/** Words shared at the start of every name in a batch (usually the brand name); never read as colors. */
export function sharedStart(names: string[]): number {
  if (names.length < 2) return 0;
  const lists = names.map((n) => n.split(/\s+/));
  let i = 0;
  while (lists.every((l) => l[i] !== undefined && l[i].toLowerCase() === lists[0][i].toLowerCase()) && i < lists[0].length - 1) i++;
  return i;
}

/**
 * Split a file name into the item it belongs to and its version.
 * "Uptempo Entertainment Wordmark Dark Teal Logo.svg" → item "Uptempo Entertainment Wordmark Logo", version "Dark Teal".
 * "Downriver Chip Co. Red and White Sugar Skull Logo.png" → "Downriver Chip Co. Sugar Skull Logo", "Red and White".
 */
export function splitName(fileName: string, protectedWords = 0, extraColors?: ReadonlySet<string>): { item: string; variant: string } {
  const base = fileName.replace(/\.[a-z0-9]+$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  const words = base.split(' ');
  const isColor = (w: string) => {
    const k = w.toLowerCase().replace(/[^a-z]/g, '');
    return COLOR_WORDS.has(k) || !!extraColors?.has(k);
  };
  const isMod = (w: string) => MODIFIERS.has(w.toLowerCase());
  // Find the longest run of color words (with modifiers and "and"/"&" between colors).
  let best: [number, number] | null = null;
  for (let i = protectedWords; i < words.length; i++) {
    if (!isColor(words[i]) && !isMod(words[i])) continue;
    let j = i;
    let hasColor = false;
    while (j < words.length) {
      const w = words[j];
      if (isColor(w)) hasColor = true;
      else if (isMod(w)) {
        /* part of the run */
      } else if ((w.toLowerCase() === 'and' || w === '&') && j + 1 < words.length && (isColor(words[j + 1]) || isMod(words[j + 1]))) {
        /* joins two colors */
      } else break;
      j++;
    }
    if (hasColor || (j - i === 1 && /^(dark|light)$/i.test(words[i]))) {
      if (!best || j - i > best[1] - best[0]) best = [i, j];
    }
    i = j;
  }
  if (!best) {
    // No color named, but numbered ("Flower 1", "Flower 2"): one item, each number a version.
    const numbered = /^(.*\S)\s+(?:#|no\.?\s*|v)?0*(\d{1,2})$/i.exec(base);
    if (numbered) {
      const prefix = tidy(numbered[1]);
      const last = prefix.split(' ').pop() ?? '';
      return { item: prefix, variant: `${titleCase(last)} ${Number(numbered[2])}` };
    }
    // No color named: a version phrase on its own ("Logo Full Color", "Mark Reversed").
    for (const [re, label] of PHRASES) {
      if (re.test(base)) return { item: tidy(base.replace(re, ' ')), variant: label };
    }
    return { item: base, variant: 'Full Color' };
  }
  const variant = words.slice(best[0], best[1]).map(titleCase).join(' ');
  const item = tidy([...words.slice(0, best[0]), ...words.slice(best[1])].join(' '));
  return { item: item || base, variant };
}

/**
 * The brand's own palette names as color words ("Pistachio", "Cornflower"), so files named
 * after them group as versions. One-word names only, and never a word from the brand's name.
 */
export function paletteColorWords(colorNames: string[], brandName = ''): Set<string> {
  const brandWords = new Set(brandName.toLowerCase().split(/\s+/).map((w) => w.replace(/[^a-z]/g, '')));
  const out = new Set<string>();
  for (const n of colorNames) {
    const k = n.trim().toLowerCase().replace(/[^a-z]/g, '');
    if (k && !/\s/.test(n.trim()) && !brandWords.has(k)) out.add(k);
  }
  return out;
}

/** Matching item names ignores spaces and case, so "HayahPrimary Logo" and "Hayah Primary Logo" are one item. */
export const itemKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

function tidy(s: string) {
  return s.replace(/\s{2,}/g, ' ').replace(/^[\s-]+|[\s-]+$/g, '').trim();
}


/* ------------------------------------------ sorting a whole Brand Assets folder */

// Folder and file words for each category, checked in this order (the more specific first).
const CATEGORY_WORDS: [AssetCategory, RegExp][] = [
  ['secondary-logos', /\b(secondary|alternate|alternative|alt)\b/],
  ['brand-marks', /\b(brand ?marks?|sub ?marks?|logo ?marks?|monograms?|badges?|favicons?|emblems?|seals?)\b/],
  ['primary-logos', /\b(primary|main ?logos?|logos?|wordmarks?|lockups?)\b/],
  ['icons', /\b(icons?|iconography)\b/],
  ['typography', /\b(fonts?|typography|typefaces?)\b/],
  // Before illustrations, so a "Graphic Elements" folder isn't read as graphics.
  ['graphic-elements', /\b(graphic ?elements?|brand ?elements?|elements?|dividers?|ornaments?|flourishes?)\b/],
  ['illustrations', /\b(illustrations?|graphics|artwork|drawings?|stickers?)\b/],
  ['patterns-textures', /\b(patterns?|textures?|backgrounds?)\b/],
  ['photography', /\b(photos?|photography|imagery|images|pictures|headshots?)\b/],
  ['social-media', /\b(social|social media|instagram|facebook|linkedin|tiktok|pinterest|stories|posts?|highlights?)\b/],
  ['packaging', /\b(packaging|labels?|boxes|bags|wrappers?)\b/],
  ['print', /\b(print|business ?cards?|stationery|letterheads?|flyers?|brochures?|signage|signs?|banners?|posters?|menus?)\b/],
];
// Folders that say how a file is stored, not what it is (skipped when sorting).
const STORAGE_FOLDER = /^(vector files?|vectors?|svgs?|pngs?|jpe?gs?|eps|pdfs?|ai|web|print ready|rgb|cmyk|high ?res|low ?res|transparent|exports?|final|files?)$/i;

const matchCategory = (text: string): AssetCategory | null => {
  const t = text.toLowerCase().replace(/[_-]+/g, ' ');
  return CATEGORY_WORDS.find(([, re]) => re.test(t))?.[0] ?? null;
};

/**
 * Which category a file belongs in, from the folders it was uploaded in
 * (closest folder first, e.g. "Brand Assets/Logos/Secondary Logos/…") and then
 * its own name. Null when nothing says.
 */
export function categoryFromPath(relPath: string): AssetCategory | null {
  const parts = relPath.split('/').filter(Boolean);
  const fileName = parts.pop() ?? '';
  // The picked folder itself ("Brand Assets") doesn't say anything when there are folders under it.
  const folders = parts.length > 1 ? parts.slice(1) : parts;
  for (const folder of [...folders].reverse()) {
    if (STORAGE_FOLDER.test(folder.trim())) continue;
    const hit = matchCategory(folder);
    if (hit) return hit;
  }
  return matchCategory(fileName.replace(/\.[a-z0-9]+$/i, ''));
}
