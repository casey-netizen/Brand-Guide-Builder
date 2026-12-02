import { richTextToPlain } from './richtext';
import type { AssetCategory, BrandAsset } from './model/types';
import type { BrandBundle } from './store/selectors';

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
  /** Short status, e.g. "3 files" or "Not added yet". */
  detail: string;
  /** Up to four files to show as thumbnails once added. */
  assets: BrandAsset[];
  /** Where to add or edit it, relative to the brand's workspace. */
  href: string;
}

export interface ChecklistGroup {
  label: string;
  items: ChecklistItem[];
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The standard list of what every brand needs, in working order (strategy first), noting what's been added. */
export function brandChecklist(bundle: Pick<BrandBundle, 'brand' | 'assets' | 'colors' | 'colorGroups' | 'typefaces'>): ChecklistGroup[] {
  const { brand, assets, colors, colorGroups, typefaces } = bundle;
  const inCategory = (...cats: AssetCategory[]) => assets.filter((a) => cats.includes(a.category));
  const LOGO_CATS: AssetCategory[] = ['primary-logos', 'secondary-logos', 'brand-marks'];
  const isLogoIcon = (a: BrandAsset) => LOGO_CATS.includes(a.category) && /\b(icon|favicon|app icon)\b/i.test(a.name);

  const fromAssets = (id: string, label: string, list: BrandAsset[], href = 'assets'): ChecklistItem => ({
    id,
    label,
    done: list.length > 0,
    detail: list.length ? plural(list.length, 'file') : 'Not added yet',
    assets: list.slice(0, 4),
    href,
  });

  const guideColors = colors.filter((c) => !colorGroups.find((g) => g.id === c.groupId)?.biteOnly);
  const text = (html: string | undefined) => richTextToPlain(html ?? '').trim();
  const s = brand.strategy;
  const coreParts = [text(s.positioning), text(s.audience), text(s.voice), brand.pillars.some((p) => p.title.trim()) ? 'pillars' : ''].filter(Boolean).length;

  return [
    {
      label: 'Strategy',
      items: [
        {
          id: 'story',
          label: 'Brand Story',
          done: text(s.story).length > 0,
          detail: text(s.story) ? 'Written' : 'Not written yet',
          assets: [],
          href: 'brand#story',
        },
        {
          id: 'core',
          label: 'Brand Core',
          done: coreParts === 4,
          detail: coreParts === 4 ? 'Audience, positioning, voice and pillars' : `${coreParts} of 4 parts written`,
          assets: [],
          href: 'brand#core',
        },
      ],
    },
    {
      label: 'Logos',
      items: [
        fromAssets('primary-logo', 'Primary logo', inCategory('primary-logos').filter((a) => !isLogoIcon(a))),
        fromAssets('secondary-logo', 'Secondary logo', inCategory('secondary-logos').filter((a) => !isLogoIcon(a))),
        fromAssets('submark', 'Submark', inCategory('brand-marks').filter((a) => !isLogoIcon(a))),
        fromAssets('logo-icon', 'Logo icon', assets.filter(isLogoIcon)),
      ],
    },
    {
      label: 'Visual identity',
      items: [
        {
          id: 'colors',
          label: 'Colors',
          done: guideColors.length > 0,
          detail: guideColors.length ? plural(guideColors.length, 'color') : 'Not added yet',
          assets: [],
          href: 'brand#colors',
        },
        {
          id: 'fonts',
          label: 'Fonts',
          done: typefaces.length > 0,
          detail: typefaces.length ? [...new Set(typefaces.map((t) => t.family))].join(', ') : 'Not added yet',
          assets: [],
          href: 'brand#typography',
        },
        fromAssets('icons', 'Icons', inCategory('icons').filter((a) => !isLogoIcon(a))),
        fromAssets('patterns', 'Patterns & textures', inCategory('patterns-textures')),
        fromAssets('photography', 'Photography', inCategory('photography')),
        fromAssets('mockups', 'Mockups', inCategory('social-media', 'print', 'packaging')),
      ],
    },
  ];
}
