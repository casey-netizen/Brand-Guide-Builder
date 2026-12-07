import { DEFAULT_STUDIO_NAME, studioWebsite } from '../site';
import { byPosition } from '../utils';
import { biteTemplates } from '../model/studio-defaults';
import type {
  Brand,
  BrandAsset,
  BrandColor,
  BrandColorGroup,
  BrandTypeface,
  ContentBlock,
  Database,
  Guide,
  GuideKind,
  GuideSection,
  ID,
  Studio,
} from '../model/types';

/** Everything needed to render or edit one brand's guide. */
export interface BrandBundle {
  brand: Brand;
  /** Shown as \"Prepared by …\" in the guide. */
  studioName: string;
  /** Link for the studio credit, if a website is set in Settings. */
  studioWebsite: string | null;
  /** The studio (templates, notes). */
  studio: Studio | undefined;
  guide: Guide;
  colorGroups: BrandColorGroup[];
  /** Brand colors, ordered by collection then position. */
  colors: BrandColor[];
  typefaces: BrandTypeface[];
  assets: BrandAsset[];
  /**
   * Client view only: hidden library images that a collage shows (moodboards,
   * competitor screenshots). Shown on the page, never offered as downloads.
   */
  pageImages?: BrandAsset[];
  sections: GuideSection[];
  blocksBySection: Map<ID, ContentBlock[]>;
}

/** An image a page shows: from the library, or a collage's page-only image. */
export function findPageImage(bundle: BrandBundle, id: ID | null | undefined): BrandAsset | undefined {
  if (!id) return undefined;
  return bundle.assets.find((a) => a.id === id) ?? bundle.pageImages?.find((a) => a.id === id);
}

/** A brand's Brand Guide or Bite Guide. */
export function findGuide(db: Database, brandId: ID, kind: GuideKind = 'brand'): Guide | undefined {
  return db.guides.find((g) => g.brandId === brandId && (g.kind ?? 'brand') === kind);
}

export function getBrandBundle(db: Database, brandId: ID, kind: GuideKind = 'brand'): BrandBundle | null {
  const brand = db.brands.find((b) => b.id === brandId);
  if (!brand) return null;
  const guide = findGuide(db, brandId, kind);
  if (!guide) return null;
  const sections = db.guideSections.filter((s) => s.guideId === guide.id).sort(byPosition);
  const studio = db.studios.find((s) => s.id === brand.studioId) ?? db.studios[0];
  const colorGroups = db.brandColorGroups.filter((g) => g.brandId === brandId).sort(byPosition);
  const groupOrder = (id: ID | null) => {
    const i = colorGroups.findIndex((g) => g.id === id);
    return i < 0 ? 999 : i;
  };
  const sectionIds = new Set(sections.map((s) => s.id));
  const blocksBySection = new Map<ID, ContentBlock[]>(sections.map((s) => [s.id, []]));
  for (const b of db.contentBlocks) {
    if (sectionIds.has(b.sectionId)) blocksBySection.get(b.sectionId)!.push(b);
  }
  blocksBySection.forEach((list) => list.sort(byPosition));
  return {
    brand,
    studioName: studio?.name || DEFAULT_STUDIO_NAME,
    studioWebsite: studioWebsite(studio?.name || DEFAULT_STUDIO_NAME, studio?.website),
    studio,
    guide,
    sections,
    blocksBySection,
    colorGroups,
    colors: db.brandColors
      .filter((c) => c.brandId === brandId)
      .sort((a, b) => groupOrder(a.groupId) - groupOrder(b.groupId) || a.position - b.position),
    typefaces: db.brandTypefaces.filter((t) => t.brandId === brandId).sort(byPosition),
    assets: db.brandAssets.filter((a) => a.brandId === brandId).sort(byPosition),
  };
}

export function findBrandBySlug(db: Database, slug: string): Brand | undefined {
  return db.brands.find((b) => b.slug === slug);
}

/** Asset ids referenced by a block (for "used in" and client filtering). */
export function blockAssetIds(block: ContentBlock): ID[] {
  switch (block.kind) {
    case 'image':
      return block.data.assetId ? [block.data.assetId] : [];
    case 'logos':
    case 'gallery':
      return block.data.assetIds;
    default:
      return [];
  }
}

/** Sections that reference an asset (blocks or backgrounds). */
export function sectionsUsingAsset(bundle: BrandBundle, assetId: ID): GuideSection[] {
  return bundle.sections.filter((s) => {
    if (s.style.background.kind === 'image' && s.style.background.assetId === assetId) return true;
    return (bundle.blocksBySection.get(s.id) ?? []).some((b) => blockAssetIds(b).includes(assetId));
  });
}

export function sectionsUsingColor(bundle: BrandBundle, colorId: ID): GuideSection[] {
  return bundle.sections.filter((s) => {
    if (s.style.background.kind === 'color' && s.style.background.colorId === colorId) return true;
    const color = bundle.colors.find((c) => c.id === colorId);
    return (bundle.blocksBySection.get(s.id) ?? []).some(
      (b) =>
        b.kind === 'palette' &&
        (b.data.colorIds !== null
          ? b.data.colorIds.includes(colorId)
          : !b.data.groupIds || (!!color?.groupId && b.data.groupIds.includes(color.groupId))),
    );
  });
}

/**
 * What a client may see. Unpublished assets are removed entirely — not just
 * hidden — so they never reach the client-facing page.
 */
export function toClientBundle(bundle: BrandBundle): BrandBundle {
  const assets = bundle.assets.filter((a) => a.published);
  const visible = new Set(assets.map((a) => a.id));
  const noTestimonials = biteTemplates(bundle.studio).testimonials.items.every((t) => !t.quote.trim());
  const sections = bundle.sections
    .filter((s) => !s.hidden && !(s.type === 'testimonials' && noTestimonials))
    .map((s) =>
      s.style.background.kind === 'image' && !visible.has(s.style.background.assetId)
        ? { ...s, style: { ...s.style, background: { kind: 'none' as const } } }
        : s,
    );
  const blocksBySection = new Map<ID, ContentBlock[]>();
  for (const s of sections) {
    const blocks = (bundle.blocksBySection.get(s.id) ?? []).map((b): ContentBlock => {
      switch (b.kind) {
        case 'image':
          return b.data.assetId && !visible.has(b.data.assetId) ? { ...b, data: { ...b.data, assetId: null } } : b;
        case 'logos':
          return { ...b, data: { ...b.data, assetIds: b.data.assetIds.filter((id) => visible.has(id)) } };
        case 'gallery':
          return { ...b, data: { ...b.data, assetIds: b.data.assetIds.filter((id) => visible.has(id)) } };
        case 'logoRules':
          return {
            ...b,
            data: {
              ...b.data,
              assetId: b.data.assetId && visible.has(b.data.assetId) ? b.data.assetId : null,
              misuse: b.data.misuse.filter((m) => m.kind !== 'image' || (m.assetId && visible.has(m.assetId))),
            },
          };
        default:
          return b;
      }
    });
    blocksBySection.set(s.id, blocks);
  }
  const collageIds = new Set(
    Array.from(blocksBySection.values())
      .flat()
      .flatMap((b) => (b.kind === 'collage' ? b.data.tiles.map((t) => t.assetId) : b.kind === 'cards' ? b.data.items.map((i) => i.assetId) : []))
      .filter((id): id is ID => !!id),
  );
  const pageImages = bundle.assets.filter((a) => !a.published && collageIds.has(a.id));
  // Studio-only details never reach the client: licence notes, font files the
  // licence doesn't allow sharing, and licence documents that aren't shared.
  const typefaces = bundle.typefaces.map((t) => ({
    ...t,
    licenseNotes: '',
    // Kept for showing the font in the guide (downloads still need filesDownloadable).
    fontFiles: t.filesDownloadable || t.showInGuides !== false ? t.fontFiles : [],
    licenseFile: t.filesDownloadable && t.shareLicense ? t.licenseFile : null,
  }));
  return { ...bundle, assets, pageImages, typefaces, sections, blocksBySection };
}

/* ------------------------------ color choices ----------------------------- */

const hexKey = (hex: string) => hex.trim().toUpperCase();

/** A–Z by name (then HEX), the order every color picker uses. */
export function byColorName(a: BrandColor, b: BrandColor): number {
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true }) || hexKey(a.hex).localeCompare(hexKey(b.hex));
}

/**
 * The brand's colors as choices in a picker: each color once, A–Z.
 * Copies with the same HEX (say, Mustard in the Core Palette and in a flavor
 * collection) count as one color; the main palette's copy is the one kept.
 * Brand Guides leave out "Reference only" palettes; a Bite Guide keeps them.
 */
export function colorChoices(bundle: Pick<BrandBundle, 'colors' | 'colorGroups' | 'guide'>): BrandColor[] {
  const reference = new Set(bundle.colorGroups.filter((g) => g.biteOnly).map((g) => g.id));
  const mainId = bundle.colorGroups.find((g) => g.isMain)?.id;
  const allowed = bundle.colors.filter((c) => bundle.guide.kind === 'bite' || !c.groupId || !reference.has(c.groupId));
  // Main palette first, then the usual collection order, so its copy wins.
  const ordered = [...allowed].sort((a, b) => Number(b.groupId === mainId) - Number(a.groupId === mainId));
  const seen = new Map<string, BrandColor>();
  for (const c of ordered) if (!seen.has(hexKey(c.hex))) seen.set(hexKey(c.hex), c);
  return Array.from(seen.values()).sort(byColorName);
}

/**
 * The picker's entry for a stored color id: the color itself, or its copy with the
 * same HEX. Undefined when the color isn't a choice here (e.g. a reference palette
 * color on a Brand Guide with no match in the brand's own colors).
 */
export function choiceFor(bundle: Pick<BrandBundle, 'colors' | 'colorGroups' | 'guide'>, id: ID | null | undefined, choices = colorChoices(bundle)): BrandColor | undefined {
  if (!id) return undefined;
  const color = bundle.colors.find((c) => c.id === id);
  return color ? choices.find((c) => hexKey(c.hex) === hexKey(color.hex)) : undefined;
}
