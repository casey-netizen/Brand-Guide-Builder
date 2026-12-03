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
