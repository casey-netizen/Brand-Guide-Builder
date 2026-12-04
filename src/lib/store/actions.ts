'use client';
/**
 * Every change to data goes through these functions. Keeping writes in one
 * place means Phase 2 can swap them for database calls without touching the UI.
 */
import { RESERVED_LINK_NAMES } from '../site';
import { CATEGORY_FOLDERS } from '../naming';
import { buildSection, makeBlock } from '../model/templates';
import { BITE_SECTION_TYPES, biteTemplates } from '../model/studio-defaults';
import { findGuide } from './selectors';
import { createSeedDatabase, STUDIO_ID } from '../model/seed';
import type {
  AssetFile,
  BlockDataMap,
  BiteTemplates,
  BlockKind,
  Brand,
  BrandAsset,
  BrandColor,
  BrandTypeface,
  ContentBlock,
  Database,
  GuideSection,
  GuideTheme,
  ID,
  NoteTopic,
  SectionType,
  StrategyTextField,
} from '../model/types';
import { byPosition, createId, moveItem, normalizeHex, nowISO } from '../utils';
import { getDatabase, mutate, replaceDatabase } from './store';
import { validateDatabase } from './validate';

/* ------------------------------ helpers ------------------------------ */

const DEFAULT_THEME: GuideTheme = {
  headingTypefaceId: null,
  bodyTypefaceId: null,
  backgroundColorId: null,
  accentColorId: null,
  corners: 'soft',
  nav: 'sidebar',
  headingScale: 'balanced',
};

function reindex<T extends { position: number }>(items: T[]) {
  items.forEach((item, i) => (item.position = i));
}

function touchBrand(db: Database, brandId: ID) {
  const now = nowISO();
  const brand = db.brands.find((b) => b.id === brandId);
  if (brand) brand.updatedAt = now;
  for (const guide of db.guides) if (guide.brandId === brandId) guide.updatedAt = now;
}

function brandIdForGuide(db: Database, guideId: ID): ID | undefined {
  return db.guides.find((g) => g.id === guideId)?.brandId;
}

function brandIdForSection(db: Database, sectionId: ID): ID | undefined {
  const s = db.guideSections.find((x) => x.id === sectionId);
  return s ? brandIdForGuide(db, s.guideId) : undefined;
}

function sectionsOf(db: Database, guideId: ID) {
  return db.guideSections.filter((s) => s.guideId === guideId).sort(byPosition);
}

function blocksOf(db: Database, sectionId: ID) {
  return db.contentBlocks.filter((b) => b.sectionId === sectionId).sort(byPosition);
}

/* ------------------------------- brands ------------------------------ */

export interface NewBrandInput {
  name: string;
  slug: string;
  industry: string;
  description: string;
}

export function slugTaken(db: Database, slug: string, exceptBrandId?: ID): boolean {
  // The app's own addresses (e.g. /studio) can't be a client's link name.
  if (RESERVED_LINK_NAMES.has(slug)) return true;
  return db.brands.some((b) => b.slug === slug && b.id !== exceptBrandId);
}

export function createBrand(input: NewBrandInput): ID {
  const brandId = createId('brd');
  mutate((db) => {
    if (slugTaken(db, input.slug)) throw new Error('That URL slug is already in use.');
    const now = nowISO();
    db.brands.push({
      id: brandId,
      studioId: db.studios[0]?.id ?? STUDIO_ID,
      name: input.name.trim(),
      slug: input.slug,
      description: input.description.trim(),
      industry: input.industry.trim(),
      thumbnailAssetId: null,
      status: 'draft',
      isDemo: false,
      strategy: {},
      pillars: [],
      createdAt: now,
      updatedAt: now,
    });
    db.brandColorGroups.push({ id: createId('cgp'), brandId, name: 'Core Palette', description: '', position: 0, isMain: true });
    const guideId = createId('gde');
    db.guides.push({
      id: guideId,
      brandId,
      title: `${input.name.trim()} Brand Guidelines`,
      theme: {
        ...DEFAULT_THEME,
      },
      createdAt: now,
      updatedAt: now,
    });
    (['cover', 'story', 'core', 'colors', 'typography'] as SectionType[]).forEach((type, i) => {
      const { section, blocks } = buildSection(guideId, type, i, { brandName: input.name.trim(), assets: [] });
      db.guideSections.push(section);
      db.contentBlocks.push(...blocks);
    });
  });
  return brandId;
}

/** Each creative direction proposes its own palette: a Bite-only color collection. */
function giveDirectionAPalette(db: Database, brandId: ID, blocks: ContentBlock[]) {
  const count = db.brandColorGroups.filter((g) => g.brandId === brandId && g.biteOnly).length;
  const groupId = createId('cgp');
  db.brandColorGroups.push({
    id: groupId,
    brandId,
    name: `Direction ${count + 1} palette`,
    description: 'Proposed in the Bite Guide.',
    biteOnly: true,
    position: db.brandColorGroups.filter((g) => g.brandId === brandId).length,
  });
  for (const b of blocks) if (b.kind === 'palette') b.data.groupIds = [groupId];
}

/** Start a Bite Guide for a brand: every Bite page, in order, sharing the brand's data. */
export function createBiteGuide(brandId: ID): ID {
  let guideId = '';
  mutate((db) => {
    if (findGuide(db, brandId, 'bite')) return;
    const brand = db.brands.find((b) => b.id === brandId);
    if (!brand) return;
    const brandGuide = findGuide(db, brandId, 'brand');
    const now = nowISO();
    guideId = createId('gde');
    db.guides.push({
      id: guideId,
      brandId,
      kind: 'bite',
      title: `${brand.name} Bite Guide`,
      theme: { ...(brandGuide?.theme ?? DEFAULT_THEME), nav: 'sidebar', showNotes: false },
      createdAt: now,
      updatedAt: now,
    });
    const assets = db.brandAssets.filter((a) => a.brandId === brandId && a.published).sort(byPosition);
    BITE_SECTION_TYPES.filter((t) => t !== 'custom').forEach((type, i) => {
      const { section, blocks } = buildSection(guideId, type, i, {
        brandName: brand.name,
        assets,
        kind: 'bite',
        packages: biteTemplates(db.studios[0]).packages,
      });
      db.guideSections.push(section);
      db.contentBlocks.push(...blocks);
      if (type === 'direction') giveDirectionAPalette(db, brandId, blocks);
    });
    touchBrand(db, brandId);
  });
  return guideId;
}

/* ------------------------------ studio ------------------------------ */

export function updateBiteTemplates(patch: Partial<BiteTemplates>) {
  mutate((db) => {
    const studio = db.studios[0];
    if (!studio) return;
    studio.biteTemplates = { ...biteTemplates(studio), ...patch };
  });
}

export function updateNote(topic: NoteTopic, text: string) {
  mutate((db) => {
    const studio = db.studios[0];
    if (!studio) return;
    studio.notes = { ...studio.notes, [topic]: text };
  });
}

export function updateBrand(brandId: ID, patch: Partial<Omit<Brand, 'id' | 'studioId' | 'createdAt'>>) {
  mutate((db) => {
    const brand = db.brands.find((b) => b.id === brandId);
    if (!brand) return;
    if (patch.slug !== undefined && slugTaken(db, patch.slug, brandId)) {
      throw new Error('That URL slug is already in use.');
    }
    Object.assign(brand, patch);
    touchBrand(db, brandId);
  });
}

/** A new, empty subfolder in the brand's asset library (studio only until something is in it). */
export function addAssetFolder(brandId: ID, path: string) {
  const clean = path.split('/').map((p) => p.trim()).filter(Boolean).join('/');
  if (!clean) return;
  mutate((db) => {
    const brand = db.brands.find((b) => b.id === brandId);
    if (!brand) return;
    const list = brand.assetFolders ?? [];
    if (!list.includes(clean)) brand.assetFolders = [...list, clean].sort((a, b) => a.localeCompare(b));
    touchBrand(db, brandId);
  });
}

/** Forget a hand-made subfolder (only offered while nothing is in it). */
export function removeAssetFolder(brandId: ID, path: string) {
  mutate((db) => {
    const brand = db.brands.find((b) => b.id === brandId);
    if (!brand?.assetFolders) return;
    brand.assetFolders = brand.assetFolders.filter((f) => f !== path && !f.startsWith(`${path}/`));
    touchBrand(db, brandId);
  });
}

export function updateStrategy(brandId: ID, field: StrategyTextField, value: string) {
  mutate((db) => {
    const brand = db.brands.find((b) => b.id === brandId);
    if (!brand) return;
    brand.strategy = { ...brand.strategy, [field]: value };
    touchBrand(db, brandId);
  });
}

/* ------------------------------- pillars ----------------------------- */

export function addPillar(brandId: ID): ID {
  const id = createId('plr');
  mutate((db) => {
    const brand = db.brands.find((b) => b.id === brandId);
    if (!brand) return;
    brand.pillars = [...(brand.pillars ?? []), { id, title: '', description: '' }];
    touchBrand(db, brandId);
  });
  return id;
}

export function updatePillar(brandId: ID, pillarId: ID, patch: { title?: string; description?: string }) {
  mutate((db) => {
    const p = db.brands.find((b) => b.id === brandId)?.pillars.find((x) => x.id === pillarId);
    if (!p) return;
    Object.assign(p, patch);
    touchBrand(db, brandId);
  });
}

export function removePillar(brandId: ID, pillarId: ID) {
  mutate((db) => {
    const brand = db.brands.find((b) => b.id === brandId);
    if (!brand) return;
    brand.pillars = brand.pillars.filter((p) => p.id !== pillarId);
    touchBrand(db, brandId);
  });
}

export function movePillar(brandId: ID, pillarId: ID, toIndex: number) {
  mutate((db) => {
    const brand = db.brands.find((b) => b.id === brandId);
    if (!brand) return;
    const from = brand.pillars.findIndex((p) => p.id === pillarId);
    if (from < 0) return;
    brand.pillars = moveItem(brand.pillars, from, toIndex);
    touchBrand(db, brandId);
  });
}

export function deleteBrand(brandId: ID) {
  mutate((db) => {
    const guideIds = new Set(db.guides.filter((g) => g.brandId === brandId).map((g) => g.id));
    const sectionIds = new Set(db.guideSections.filter((s) => guideIds.has(s.guideId)).map((s) => s.id));
    db.contentBlocks = db.contentBlocks.filter((b) => !sectionIds.has(b.sectionId));
    db.guideSections = db.guideSections.filter((s) => !guideIds.has(s.guideId));
    db.guidePublications = db.guidePublications.filter((p) => !guideIds.has(p.guideId));
    db.shareLinks = db.shareLinks.filter((l) => !guideIds.has(l.guideId));
    db.guides = db.guides.filter((g) => g.brandId !== brandId);
    db.brandColors = db.brandColors.filter((c) => c.brandId !== brandId);
    db.brandColorGroups = db.brandColorGroups.filter((g) => g.brandId !== brandId);
    db.brandTypefaces = db.brandTypefaces.filter((t) => t.brandId !== brandId);
    db.brandAssets = db.brandAssets.filter((a) => a.brandId !== brandId);
    db.brands = db.brands.filter((b) => b.id !== brandId);
  });
}

/* ------------------------------- colors ------------------------------ */

export function addColor(brandId: ID, groupId?: ID): ID {
  const id = createId('col');
  mutate((db) => {
    const count = db.brandColors.filter((c) => c.brandId === brandId).length;
    let gid = groupId ?? db.brandColorGroups.filter((g) => g.brandId === brandId).sort(byPosition)[0]?.id ?? null;
    if (!gid) {
      gid = createId('cgp');
      db.brandColorGroups.push({ id: gid, brandId, name: 'Core Palette', description: '', position: 0, isMain: true });
    }
    const inGroup = db.brandColors.filter((c) => c.groupId === gid).length;
    db.brandColors.push({
      id,
      brandId,
      groupId: gid,
      name: 'New color',
      hex: '#8A8F98',
      cmyk: '',
      pantoneCoated: '',
      pantoneUncoated: '',
      role: count === 0 ? 'primary' : 'secondary',
      usage: '',
      position: inGroup,
    });
    touchBrand(db, brandId);
  });
  return id;
}

/** A copy of a color, placed right after it in the same collection. Returns the copy's id. */
export function duplicateColor(colorId: ID): ID | null {
  const id = createId('col');
  let made = false;
  mutate((db) => {
    const color = db.brandColors.find((c) => c.id === colorId);
    if (!color) return;
    const siblings = db.brandColors.filter((c) => c.groupId === color.groupId).sort(byPosition);
    const at = siblings.indexOf(color) + 1;
    // A brand has one primary color, so the copy starts as secondary.
    const copy: BrandColor = { ...color, id, name: `${color.name} copy`, role: color.role === 'primary' ? 'secondary' : color.role };
    siblings.splice(at, 0, copy);
    db.brandColors.push(copy);
    reindex(siblings);
    touchBrand(db, color.brandId);
    made = true;
  });
  return made ? id : null;
}

export function updateColor(colorId: ID, patch: Partial<Omit<BrandColor, 'id' | 'brandId'>>) {
  mutate((db) => {
    const color = db.brandColors.find((c) => c.id === colorId);
    if (!color) return;
    if (patch.hex !== undefined) {
      const hex = normalizeHex(patch.hex);
      if (!hex) return; // invalid HEX is never stored
      patch = { ...patch, hex };
    }
    Object.assign(color, patch);
    touchBrand(db, color.brandId);
  });
}

export function deleteColor(colorId: ID) {
  mutate((db) => {
    const color = db.brandColors.find((c) => c.id === colorId);
    if (!color) return;
    db.brandColors = db.brandColors.filter((c) => c.id !== colorId);
    reindex(db.brandColors.filter((c) => c.groupId === color.groupId).sort(byPosition));
    // Clear every reference so nothing points at a missing color.
    const clearText = (t: { headingColorId?: string | null; eyebrowColorId?: string | null; textColorId?: string | null }) => {
      if (t.headingColorId === colorId) t.headingColorId = null;
      if (t.eyebrowColorId === colorId) t.eyebrowColorId = null;
      if (t.textColorId === colorId) t.textColorId = null;
    };
    for (const g of db.guides) {
      if (g.theme.backgroundColorId === colorId) g.theme.backgroundColorId = null;
      if (g.theme.accentColorId === colorId) g.theme.accentColorId = null;
      clearText(g.theme);
    }
    for (const s of db.guideSections) {
      if (s.style.background.kind === 'color' && s.style.background.colorId === colorId) {
        s.style.background = { kind: 'none' };
      }
      clearText(s.style);
    }
    for (const b of db.contentBlocks) {
      if (b.kind === 'palette' && b.data.colorIds) b.data.colorIds = b.data.colorIds.filter((id) => id !== colorId);
    }
    touchBrand(db, color.brandId);
  });
}

export function moveColor(colorId: ID, toIndex: number) {
  mutate((db) => {
    const color = db.brandColors.find((c) => c.id === colorId);
    if (!color) return;
    const list = db.brandColors.filter((c) => c.brandId === color.brandId && c.groupId === color.groupId).sort(byPosition);
    reindex(moveItem(list, list.indexOf(color), toIndex));
    touchBrand(db, color.brandId);
  });
}

/** Swap two colors' places (drag one card onto another). Across collections, they trade collections too. */
export function swapColors(aId: ID, bId: ID) {
  if (aId === bId) return;
  mutate((db) => {
    const a = db.brandColors.find((c) => c.id === aId);
    const b = db.brandColors.find((c) => c.id === bId);
    if (!a || !b || a.brandId !== b.brandId) return;
    [a.position, b.position] = [b.position, a.position];
    [a.groupId, b.groupId] = [b.groupId, a.groupId];
    touchBrand(db, a.brandId);
  });
}

/** Move a color into another collection (to the end). */
export function setColorGroup(colorId: ID, groupId: ID) {
  mutate((db) => {
    const color = db.brandColors.find((c) => c.id === colorId);
    if (!color || color.groupId === groupId) return;
    const from = color.groupId;
    color.groupId = groupId;
    color.position = db.brandColors.filter((c) => c.groupId === groupId && c.id !== colorId).length;
    reindex(db.brandColors.filter((c) => c.groupId === from).sort(byPosition));
    touchBrand(db, color.brandId);
  });
}

/** Put a color into a collection at a given spot (end when `index` is omitted); the rest shift along. */
export function placeColor(colorId: ID, groupId: ID, index?: number) {
  mutate((db) => {
    const color = db.brandColors.find((c) => c.id === colorId);
    const group = db.brandColorGroups.find((g) => g.id === groupId);
    if (!color || !group || group.brandId !== color.brandId) return;
    const from = color.groupId;
    const target = db.brandColors.filter((c) => c.groupId === groupId && c.id !== colorId).sort(byPosition);
    const at = index === undefined ? target.length : Math.max(0, Math.min(index, target.length));
    target.splice(at, 0, color);
    color.groupId = groupId;
    reindex(target);
    if (from !== groupId) reindex(db.brandColors.filter((c) => c.groupId === from).sort(byPosition));
    touchBrand(db, color.brandId);
  });
}

/* --------------------------- color collections ------------------------ */

export function addColorGroup(brandId: ID): ID {
  const id = createId('cgp');
  mutate((db) => {
    const count = db.brandColorGroups.filter((g) => g.brandId === brandId).length;
    db.brandColorGroups.push({ id, brandId, name: count ? 'New collection' : 'Core Palette', description: '', position: count, isMain: count === 0 });
    touchBrand(db, brandId);
  });
  return id;
}

export function updateColorGroup(groupId: ID, patch: { name?: string; description?: string; biteOnly?: boolean }) {
  mutate((db) => {
    const g = db.brandColorGroups.find((x) => x.id === groupId);
    if (!g) return;
    Object.assign(g, patch);
    touchBrand(db, g.brandId);
  });
}

/** Make this the brand's main palette (only one at a time), or unset it. */
export function setMainColorGroup(groupId: ID, isMain: boolean) {
  mutate((db) => {
    const g = db.brandColorGroups.find((x) => x.id === groupId);
    if (!g) return;
    for (const other of db.brandColorGroups) if (other.brandId === g.brandId) other.isMain = false;
    g.isMain = isMain;
    touchBrand(db, g.brandId);
  });
}

/** Marks a guide complete (with today's date) or back in progress, from the Overview. */
export function setGuideComplete(guideId: ID, complete: boolean) {
  mutate((db) => {
    const g = db.guides.find((x) => x.id === guideId);
    if (!g) return;
    g.completedAt = complete ? nowISO() : null;
  });
}

/** Studio name and website, shown as "Prepared by …" (linked) on every guide. */
export function updateStudio(patch: { name?: string; website?: string }) {
  mutate((db) => {
    const studio = db.studios[0];
    if (studio) Object.assign(studio, patch);
  });
}

export function moveColorGroup(groupId: ID, toIndex: number) {
  mutate((db) => {
    const g = db.brandColorGroups.find((x) => x.id === groupId);
    if (!g) return;
    const list = db.brandColorGroups.filter((x) => x.brandId === g.brandId).sort(byPosition);
    reindex(moveItem(list, list.indexOf(g), toIndex));
    touchBrand(db, g.brandId);
  });
}

/** Delete a collection. Its colors move to the first remaining collection, or are deleted with it. */
export function deleteColorGroup(groupId: ID, alsoDeleteColors: boolean) {
  const g = getDatabase().brandColorGroups.find((x) => x.id === groupId);
  if (!g) return;
  const colorIds = getDatabase().brandColors.filter((c) => c.groupId === groupId).map((c) => c.id);
  if (alsoDeleteColors) colorIds.forEach((id) => deleteColor(id));
  mutate((db) => {
    const others = db.brandColorGroups.filter((x) => x.brandId === g.brandId && x.id !== groupId).sort(byPosition);
    const target = others[0];
    if (!alsoDeleteColors && target) {
      for (const c of db.brandColors.filter((c) => c.groupId === groupId)) {
        c.groupId = target.id;
        c.position = db.brandColors.filter((x) => x.groupId === target.id).length;
      }
    }
    if (!alsoDeleteColors && !target) return; // never orphan colors
    db.brandColorGroups = db.brandColorGroups.filter((x) => x.id !== groupId);
    reindex(others);
    for (const b of db.contentBlocks) {
      if (b.kind === 'palette' && b.data.groupIds) b.data.groupIds = b.data.groupIds.filter((id) => id !== groupId);
    }
    touchBrand(db, g.brandId);
  });
}

/* ------------------------------ typefaces ---------------------------- */

export function addTypeface(brandId: ID): ID {
  const id = createId('typ');
  mutate((db) => {
    const count = db.brandTypefaces.filter((t) => t.brandId === brandId).length;
    db.brandTypefaces.push({
      id,
      brandId,
      family: 'Inter',
      role: count === 0 ? 'heading' : 'body',
      weights: [400, 700],
      fallback: 'sans-serif',
      source: 'google',
      acquisitionUrl: 'https://fonts.google.com/specimen/Inter',
      filesDownloadable: false,
      licenseNotes: '',
      sampleText: 'The quick brown fox jumps over the lazy dog.',
      usage: '',
      position: count,
    });
    touchBrand(db, brandId);
  });
  return id;
}

export function updateTypeface(typefaceId: ID, patch: Partial<Omit<BrandTypeface, 'id' | 'brandId'>>) {
  mutate((db) => {
    const t = db.brandTypefaces.find((x) => x.id === typefaceId);
    if (!t) return;
    Object.assign(t, patch);
    touchBrand(db, t.brandId);
  });
}

/** Same family again (e.g. a second role or different styles). */
export function duplicateTypeface(typefaceId: ID): ID {
  const id = createId('typ');
  mutate((db) => {
    const t = db.brandTypefaces.find((x) => x.id === typefaceId);
    if (!t) return;
    const list = db.brandTypefaces.filter((x) => x.brandId === t.brandId).sort(byPosition);
    const copy = { ...structuredClone(t), id, role: t.role === 'heading' ? ('body' as const) : ('accent' as const) };
    db.brandTypefaces.push(copy);
    reindex(moveItem([...list, copy], list.length, list.indexOf(t) + 1));
    touchBrand(db, t.brandId);
  });
  return id;
}

export function deleteTypeface(typefaceId: ID) {
  mutate((db) => {
    const t = db.brandTypefaces.find((x) => x.id === typefaceId);
    if (!t) return;
    db.brandTypefaces = db.brandTypefaces.filter((x) => x.id !== typefaceId);
    reindex(db.brandTypefaces.filter((x) => x.brandId === t.brandId).sort(byPosition));
    for (const g of db.guides) {
      if (g.theme.headingTypefaceId === typefaceId) g.theme.headingTypefaceId = null;
      if (g.theme.bodyTypefaceId === typefaceId) g.theme.bodyTypefaceId = null;
    }
    for (const b of db.contentBlocks) {
      if (b.kind === 'typography' && b.data.typefaceIds) {
        b.data.typefaceIds = b.data.typefaceIds.filter((id) => id !== typefaceId);
      }
    }
    touchBrand(db, t.brandId);
  });
}

/* -------------------------------- assets ----------------------------- */

export function updateAsset(assetId: ID, patch: Partial<Pick<BrandAsset, 'name' | 'description' | 'category' | 'usage' | 'published' | 'folder' | 'coverVariant'>>) {
  mutate((db) => {
    const a = db.brandAssets.find((x) => x.id === assetId);
    if (!a) return;
    let nextFolder = patch.folder;
    // A new category moves the item into that category's folder (keeping any subfolder under the old one).
    if (patch.category && patch.category !== a.category && nextFolder === undefined) {
      const from = CATEGORY_FOLDERS[a.category];
      const to = CATEGORY_FOLDERS[patch.category];
      nextFolder = a.folder.startsWith(`${from}/`) ? to + a.folder.slice(from.length) : to;
    }
    const prevFolder = a.folder;
    Object.assign(a, patch, { updatedAt: nowISO() });
    if (nextFolder !== undefined) {
      a.folder = nextFolder;
      // Keep download paths in step, so the client's ZIP matches the library folders.
      const from = prevFolder.replace(/\/+$/, '');
      const to = nextFolder.trim().replace(/\/+$/, '');
      if (from && to && from !== to) {
        for (const f of a.files) if (f.path.startsWith(`${from}/`)) f.path = to + f.path.slice(from.length);
      }
    }
    touchBrand(db, a.brandId);
  });
}

/** Rename a color version, or change the backdrop it previews on, across all its formats. */
export function updateAssetVariant(
  assetId: ID,
  variant: string,
  patch: { variant?: string; background?: AssetFile['background'] },
) {
  mutate((db) => {
    const a = db.brandAssets.find((x) => x.id === assetId);
    if (!a) return;
    const nextName = patch.variant?.trim();
    if (nextName && a.coverVariant === variant) a.coverVariant = nextName;
    for (const f of a.files) {
      if (f.variant !== variant) continue;
      if (nextName) f.variant = nextName;
      if (patch.background) f.background = patch.background;
    }
    if (nextName) {
      for (const b of db.contentBlocks) {
        if (b.kind === 'image' && b.data.assetId === assetId && b.data.variant === variant) b.data.variant = nextName;
      }
    }
    a.updatedAt = nowISO();
    touchBrand(db, a.brandId);
  });
}

/** New library items from uploads. Returns their ids in the same order. */
export function addAssets(
  brandId: ID,
  items: { name: string; category: BrandAsset['category']; folder: string; published: boolean; files: AssetFile[] }[],
): ID[] {
  const ids = items.map(() => createId('ast'));
  mutate((db) => {
    let position = db.brandAssets.filter((a) => a.brandId === brandId).length;
    const now = nowISO();
    items.forEach((it, i) => {
      db.brandAssets.push({
        id: ids[i],
        brandId,
        name: it.name,
        description: '',
        category: it.category,
        folder: it.folder,
        usage: '',
        published: it.published,
        files: it.files,
        position: position++,
        createdAt: now,
        updatedAt: now,
      });
    });
    touchBrand(db, brandId);
  });
  return ids;
}

/** Add uploaded files (new color versions or formats) to an existing item. */
export function addAssetFiles(assetId: ID, files: AssetFile[]) {
  mutate((db) => {
    const a = db.brandAssets.find((x) => x.id === assetId);
    if (!a) return;
    a.files.push(...files);
    a.updatedAt = nowISO();
    touchBrand(db, a.brandId);
  });
}

export function removeAssetFile(assetId: ID, fileId: ID) {
  mutate((db) => {
    const a = db.brandAssets.find((x) => x.id === assetId);
    if (!a) return;
    a.files = a.files.filter((f) => f.id !== fileId);
    a.updatedAt = nowISO();
    touchBrand(db, a.brandId);
  });
}

/** Remove items from the library, and from any guide block or collage that shows them. */
export function deleteAsset(assetId: ID) {
  deleteAssets([assetId]);
}

export function deleteAssets(assetIds: ID[]) {
  const ids = new Set(assetIds);
  mutate((db) => {
    const brands = new Set(db.brandAssets.filter((x) => ids.has(x.id)).map((x) => x.brandId));
    if (!brands.size) return;
    db.brandAssets = db.brandAssets.filter((x) => !ids.has(x.id));
    for (const brandId of brands) {
      reindex(db.brandAssets.filter((x) => x.brandId === brandId).sort(byPosition));
      touchBrand(db, brandId);
    }
    for (const b of db.contentBlocks) {
      if (b.kind === 'image' && b.data.assetId && ids.has(b.data.assetId)) b.data.assetId = null;
      if (b.kind === 'collage') for (const t of b.data.tiles) if (t.assetId && ids.has(t.assetId)) t.assetId = null;
      if ((b.kind === 'logos' || b.kind === 'gallery' || b.kind === 'icons') && Array.isArray(b.data.assetIds)) {
        b.data.assetIds = b.data.assetIds.filter((id) => !ids.has(id));
      }
    }
  });
}


/**
 * Move items into a folder (an existing one or a new subfolder, which exists as soon as
 * something is in it). Moving under another category's folder, e.g. into
 * "Logos/Brand Marks/Tagline Marks", changes the item's category to match.
 * File paths follow, so the client's ZIP matches the library.
 */
export function moveAssets(assetIds: ID[], folder: string) {
  const to = folder.split('/').map((p) => p.trim()).filter(Boolean).join('/');
  if (!to) return;
  const byFolder = (Object.entries(CATEGORY_FOLDERS) as [BrandAsset['category'], string][])
    .filter(([, f]) => to === f || to.startsWith(`${f}/`))
    .sort((a, b) => b[1].length - a[1].length)[0]?.[0];
  mutate((db) => {
    const brands = new Set<ID>();
    for (const a of db.brandAssets) {
      if (!assetIds.includes(a.id) || a.folder === to) continue;
      const from = a.folder.trim().replace(/\/+$/, '');
      for (const f of a.files) {
        if (from && f.path.startsWith(`${from}/`)) f.path = to + f.path.slice(from.length);
        else if (!from) f.path = `${to}/${f.path}`;
      }
      a.folder = to;
      if (byFolder) a.category = byFolder;
      a.updatedAt = nowISO();
      brands.add(a.brandId);
    }
    for (const b of brands) touchBrand(db, b);
  });
}

/**
 * Combine library items into one: every version of the others moves into `targetId`,
 * which keeps its name, folder and settings. Guide pages that showed the others now
 * show the combined item (same color version), so nothing on a page goes blank.
 * A version name the target already has gets a number ("Rose 2") so both stay.
 */
export function mergeAssets(targetId: ID, sourceIds: ID[]) {
  mutate((db) => {
    const target = db.brandAssets.find((x) => x.id === targetId);
    if (!target) return;
    const sources = db.brandAssets.filter((x) => sourceIds.includes(x.id) && x.id !== targetId && x.brandId === target.brandId);
    if (!sources.length) return;
    const taken = new Set(target.files.map((f) => f.variant));
    const renames = new Map<ID, Map<string, string>>();
    const to = target.folder.trim().replace(/\/+$/, '');
    for (const src of sources) {
      const map = new Map<string, string>();
      for (const v of Array.from(new Set(src.files.map((f) => f.variant)))) {
        let name = v;
        for (let n = 2; taken.has(name); n++) name = `${v} ${n}`;
        taken.add(name);
        map.set(v, name);
      }
      renames.set(src.id, map);
      const from = src.folder.trim().replace(/\/+$/, '');
      for (const f of src.files) {
        f.variant = map.get(f.variant) ?? f.variant;
        // Keep the client's ZIP in step: the files now live in the combined item's folder.
        if (from && to && from !== to && f.path.startsWith(`${from}/`)) f.path = to + f.path.slice(from.length);
        target.files.push(f);
      }
    }
    const gone = new Set(sources.map((x) => x.id));
    const point = (node: unknown): void => {
      if (Array.isArray(node)) return node.forEach(point);
      if (!node || typeof node !== 'object') return;
      const o = node as Record<string, unknown>;
      if (typeof o.assetId === 'string' && gone.has(o.assetId)) {
        const map = renames.get(o.assetId);
        o.assetId = targetId;
        if (typeof o.variant === 'string' && map?.has(o.variant)) o.variant = map.get(o.variant);
      }
      if (Array.isArray(o.assetIds)) {
        o.assetIds = Array.from(new Set((o.assetIds as ID[]).map((id) => (gone.has(id) ? targetId : id))));
      }
      Object.values(o).forEach(point);
    };
    for (const b of db.contentBlocks) point(b.data);
    for (const s of db.guideSections) point(s.style);
    for (const b of db.brands) if (b.thumbnailAssetId && gone.has(b.thumbnailAssetId)) b.thumbnailAssetId = targetId;
    db.brandAssets = db.brandAssets.filter((x) => !gone.has(x.id));
    reindex(db.brandAssets.filter((x) => x.brandId === target.brandId).sort(byPosition));
    target.updatedAt = nowISO();
    touchBrand(db, target.brandId);
  });
}

/* -------------------------------- guide ------------------------------ */

export function updateTheme(guideId: ID, patch: Partial<GuideTheme>) {
  mutate((db) => {
    const g = db.guides.find((x) => x.id === guideId);
    if (!g) return;
    g.theme = { ...g.theme, ...patch };
    touchBrand(db, g.brandId);
  });
}

export function addSection(guideId: ID, type: SectionType, atIndex?: number): ID {
  let newId = '';
  mutate((db) => {
    const guide = db.guides.find((g) => g.id === guideId);
    if (!guide) return;
    const brand = db.brands.find((b) => b.id === guide.brandId)!;
    const assets = db.brandAssets.filter((a) => a.brandId === guide.brandId && a.published).sort(byPosition);
    const list = sectionsOf(db, guideId);
    const { section, blocks } = buildSection(guideId, type, list.length, {
      brandName: brand.name,
      assets,
      kind: guide.kind ?? 'brand',
      packages: biteTemplates(db.studios[0]).packages,
    });
    newId = section.id;
    db.guideSections.push(section);
    db.contentBlocks.push(...blocks);
    if (type === 'direction') giveDirectionAPalette(db, guide.brandId, blocks);
    reindex(moveItem([...list, section], list.length, atIndex ?? list.length));
    touchBrand(db, guide.brandId);
  });
  return newId;
}

export function duplicateSection(sectionId: ID): ID {
  let newId = '';
  mutate((db) => {
    const src = db.guideSections.find((s) => s.id === sectionId);
    if (!src) return;
    const copy: GuideSection = { ...structuredClone(src), id: createId('sec'), title: `${src.title} (copy)` };
    newId = copy.id;
    db.guideSections.push(copy);
    for (const b of blocksOf(db, sectionId)) {
      db.contentBlocks.push({ ...structuredClone(b), id: createId('blk'), sectionId: copy.id });
    }
    const list = sectionsOf(db, src.guideId).filter((s) => s.id !== copy.id);
    reindex(moveItem([...list, copy], list.length, list.indexOf(src) + 1));
    touchBrand(db, brandIdForGuide(db, src.guideId)!);
  });
  return newId;
}

export function removeSection(sectionId: ID) {
  mutate((db) => {
    const s = db.guideSections.find((x) => x.id === sectionId);
    if (!s) return;
    db.guideSections = db.guideSections.filter((x) => x.id !== sectionId);
    db.contentBlocks = db.contentBlocks.filter((b) => b.sectionId !== sectionId);
    reindex(sectionsOf(db, s.guideId));
    touchBrand(db, brandIdForGuide(db, s.guideId)!);
  });
}

export function moveSection(sectionId: ID, toIndex: number) {
  mutate((db) => {
    const s = db.guideSections.find((x) => x.id === sectionId);
    if (!s) return;
    const list = sectionsOf(db, s.guideId);
    reindex(moveItem(list, list.indexOf(s), toIndex));
    touchBrand(db, brandIdForGuide(db, s.guideId)!);
  });
}

export function updateSection(sectionId: ID, patch: Partial<Omit<GuideSection, 'id' | 'guideId' | 'position'>>) {
  mutate((db) => {
    const s = db.guideSections.find((x) => x.id === sectionId);
    if (!s) return;
    Object.assign(s, patch);
    touchBrand(db, brandIdForGuide(db, s.guideId)!);
  });
}

/* -------------------------------- blocks ----------------------------- */

export function addBlock<K extends BlockKind>(sectionId: ID, kind: K, data: Partial<BlockDataMap[K]> = {}): ID {
  let id = '';
  mutate((db) => {
    const count = blocksOf(db, sectionId).length;
    const block = makeBlock(sectionId, kind, data, count);
    id = block.id;
    db.contentBlocks.push(block);
    touchBrand(db, brandIdForSection(db, sectionId)!);
  });
  return id;
}

export function updateBlock<K extends BlockKind>(blockId: ID, kind: K, patch: Partial<BlockDataMap[K]>) {
  mutate((db) => {
    const b = db.contentBlocks.find((x) => x.id === blockId);
    if (!b || b.kind !== kind) return;
    (b as Extract<ContentBlock, { kind: K }>).data = { ...(b.data as BlockDataMap[K]), ...patch } as never;
    touchBrand(db, brandIdForSection(db, b.sectionId)!);
  });
}

export function setBlockFullWidth(blockId: ID, fullWidth: boolean) {
  mutate((db) => {
    const b = db.contentBlocks.find((x) => x.id === blockId);
    if (!b) return;
    b.fullWidth = fullWidth;
    touchBrand(db, brandIdForSection(db, b.sectionId)!);
  });
}

export function removeBlock(blockId: ID) {
  mutate((db) => {
    const b = db.contentBlocks.find((x) => x.id === blockId);
    if (!b) return;
    db.contentBlocks = db.contentBlocks.filter((x) => x.id !== blockId);
    reindex(blocksOf(db, b.sectionId));
    touchBrand(db, brandIdForSection(db, b.sectionId)!);
  });
}

export function moveBlock(blockId: ID, toIndex: number) {
  mutate((db) => {
    const b = db.contentBlocks.find((x) => x.id === blockId);
    if (!b) return;
    const list = blocksOf(db, b.sectionId);
    reindex(moveItem(list, list.indexOf(b), toIndex));
    touchBrand(db, brandIdForSection(db, b.sectionId)!);
  });
}

/* ------------------------------- backups ----------------------------- */

export function resetToSampleData() {
  replaceDatabase(createSeedDatabase());
}

export function backupFileContents(db: Database): string {
  return JSON.stringify({ ...db, exportedAt: nowISO() }, null, 2);
}

export function restoreFromBackup(json: string): { ok: true } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return { ok: false, error: 'That file isn’t valid JSON.' };
  }
  const result = validateDatabase(parsed);
  if (!result.ok) return { ok: false, error: `That doesn’t look like a Brand Guide Builder backup (${result.error}).` };
  const { exportedAt: _ignored, ...rest } = result.db as Database & { exportedAt?: string };
  replaceDatabase(rest as Database);
  return { ok: true };
}
