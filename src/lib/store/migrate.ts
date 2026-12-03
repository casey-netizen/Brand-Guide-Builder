import { cloudEnabled } from '../cloud/config';
import { DEFAULT_TESTIMONIALS } from '../model/studio-defaults';
/**
 * Brings data saved by earlier prototype versions up to the current model.
 * Runs on everything loaded from storage or a backup file.
 */
import { createSeedDatabase } from '../model/seed';
import { PLAIN_HEADINGS, SECTION_TYPE_INFO, buildSection, makeBlock } from '../model/templates';
import type { AssetCategory, BrandAsset, CollageBlockData, ContentBlock, Database } from '../model/types';
import { layoutCollage } from '../collage';
import { richTextToPlain } from '../richtext';
import { ASSET_CATEGORY_LABELS } from '../model/types';

type Loose = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Old single-file asset → asset with one file. */
function upgradeAsset(a: Loose): BrandAsset {
  if (Array.isArray(a.files)) return a as BrandAsset;
  const url = a.file?.url ?? '';
  return {
    id: a.id,
    brandId: a.brandId,
    name: a.name ?? 'Untitled',
    description: a.description ?? '',
    category: (a.category ?? 'other') as AssetCategory,
    folder: ASSET_CATEGORY_LABELS[a.category as AssetCategory] ?? 'Other',
    usage: a.usage ?? '',
    published: a.published !== false,
    files: [
      {
        id: `${a.id}_f0`,
        variant: 'Original',
        fileName: a.fileName ?? 'file',
        mimeType: a.mimeType ?? 'application/octet-stream',
        bytes: a.bytes ?? 0,
        width: a.width ?? null,
        height: a.height ?? null,
        path: `${ASSET_CATEGORY_LABELS[a.category as AssetCategory] ?? 'Other'}/${a.fileName ?? 'file'}`,
        background: a.previewBackground ?? 'light',
        source: a.source ?? { kind: 'bundled' },
        stored: a.file ?? { kind: 'bundled', url },
      },
    ],
    position: a.position ?? 0,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
  };
}

/** The demo brand's sample files were reorganized; swap in the new demo wholesale. */
function replaceDemoBrand(db: Database): void {
  const seed = createSeedDatabase();
  const demoId = seed.brands[0].id;
  const old = db.brands.find((b) => b.id === demoId);
  if (!old) return;
  const usesOldFiles = db.brandAssets.some(
    (a) => a.brandId === demoId && a.files.some((f) => f.stored.kind === 'bundled' && f.stored.url.includes('/uptempo-demo-')),
  );
  // The demo now uses Uptempo's real colors and fonts (and recolored placeholder files).
  const usesOldPalette = db.brandColors.some((c) => c.brandId === demoId && c.id === 'col_up_coral');
  // The demo now includes Uptempo's Bite Guide and real strategy text.
  const missingBite = !db.guides.some((g) => g.brandId === demoId && g.kind === 'bite');
  if (!usesOldFiles && !usesOldPalette && !missingBite) return;
  const guideIds = new Set(db.guides.filter((g) => g.brandId === demoId).map((g) => g.id));
  const sectionIds = new Set(db.guideSections.filter((s) => guideIds.has(s.guideId)).map((s) => s.id));
  db.contentBlocks = db.contentBlocks.filter((b) => !sectionIds.has(b.sectionId)).concat(seed.contentBlocks);
  db.guideSections = db.guideSections.filter((s) => !guideIds.has(s.guideId)).concat(seed.guideSections);
  db.guides = db.guides.filter((g) => g.brandId !== demoId).concat(seed.guides);
  db.brandAssets = db.brandAssets.filter((a) => a.brandId !== demoId).concat(seed.brandAssets);
  db.brandColors = db.brandColors.filter((c) => c.brandId !== demoId).concat(seed.brandColors);
  db.brandColorGroups = (db.brandColorGroups ?? []).filter((g) => g.brandId !== demoId).concat(seed.brandColorGroups);
  db.brandTypefaces = db.brandTypefaces.filter((t) => t.brandId !== demoId).concat(seed.brandTypefaces);
  db.brands = db.brands.map((b) => (b.id === demoId ? seed.brands[0] : b));
}

export function migrateDatabase(input: Database): Database {
  const db = input as Database & Loose;
  for (const b of db.brands as Loose[]) {
    if (!Array.isArray(b.pillars)) b.pillars = [];
    if (b.strategy && 'values' in b.strategy) delete b.strategy.values;
  }
  for (const t of db.brandTypefaces as Loose[]) {
    delete t.italics;
    t.licenseNotes ??= '';
  }
  // Colors without a collection go into a "Core Palette" collection for their brand.
  for (const brand of db.brands) {
    const loose = db.brandColors.filter((c) => c.brandId === brand.id && !(c as Loose).groupId);
    if (!loose.length) continue;
    let group = db.brandColorGroups.filter((g) => g.brandId === brand.id).sort((a, b) => a.position - b.position)[0];
    if (!group) {
      group = { id: `cgp_${brand.id}_core`, brandId: brand.id, name: 'Core Palette', description: '', position: 0 };
      db.brandColorGroups.push(group);
    }
    for (const c of loose) c.groupId = group.id;
  }
  // Each brand's first collection becomes its main palette if none is marked.
  for (const brand of db.brands) {
    const groups = db.brandColorGroups.filter((g) => g.brandId === brand.id).sort((a, b) => a.position - b.position);
    if (groups.length && !groups.some((g) => g.isMain)) groups[0].isMain = true;
  }
  for (const c of db.brandColors as Loose[]) {
    if (c.pantoneCoated === undefined) c.pantoneCoated = c.pantone ?? '';
    if (c.pantoneUncoated === undefined) c.pantoneUncoated = '';
    delete c.pantone;
  }
  db.brandAssets = (db.brandAssets as Loose[]).map(upgradeAsset);
  // Values was folded into Brand Pillars.
  db.contentBlocks = db.contentBlocks.filter((b) => !(b.kind === 'strategy' && (b.data.field as string) === 'values'));
  for (const b of db.contentBlocks as Loose[]) {
    if (b.kind === 'heading' && b.data.showEyebrow === undefined) {
      b.data.showEyebrow = true; // eyebrows now always use the section title
      delete b.data.eyebrow;
    }
    if (b.kind === 'assetLibrary') {
      b.data.title ??= 'Asset Library';
      b.data.intro ??= '';
    }
  }
  replaceDemoBrand(db);
  addGuideRuleBlocks(db);
  plainHeadingsAndIconsFirst(db);
  headingsDifferFromEyebrow(db);
  addPersonAndSignature(db);
  collagesAndComparison(db);
  once(db, 'brand-guide-dec-1', () => {
    // The "Your Brand Bite" chapter page comes out of Brand Guides; its sections stay as they are.
    const chapters = new Set(db.guideSections.filter((x) => x.type === 'chapter' && x.title === 'Your Brand Bite').map((x) => x.id));
    db.guideSections = db.guideSections.filter((x) => !chapters.has(x.id));
    db.contentBlocks = db.contentBlocks.filter((b) => !chapters.has(b.sectionId));
    for (const g of db.guides) {
      db.guideSections
        .filter((x) => x.guideId === g.id)
        .sort((a, b) => a.position - b.position)
        .forEach((x, i) => (x.position = i));
      if ((g.kind ?? 'brand') !== 'brand') continue;
      // Brand Core: "If your brand were a person" gets a heading, and the signature quote follows it.
      for (const sec of db.guideSections.filter((x) => x.guideId === g.id && x.type === 'core')) {
        const blocks = db.contentBlocks.filter((b) => b.sectionId === sec.id).sort((a, b) => a.position - b.position);
        const person = blocks.find((b) => b.kind === 'strategy' && b.data.field === 'person');
        const quote = blocks.find((b) => b.kind === 'strategy' && b.data.field === 'signature');
        if (person?.kind === 'strategy') person.data.showLabel = true;
        if (person && quote) {
          blocks.splice(blocks.indexOf(quote), 1);
          blocks.splice(blocks.indexOf(person) + 1, 0, quote);
          blocks.forEach((b, i) => (b.position = i));
        }
      }
    }
    // The sample primary logo's caption.
    for (const a of db.brandAssets) if (a.description === 'Stacked logo. The first choice wherever there is room.') a.description = '';
  });
  once(db, 'bite-core-journey-dec-2', () => {
    // Bite Guide Brand Core: audience across the page, then three across, pillars last. Client Journey: one column.
    const ORDER = ['audience', 'positioning', 'personality', 'keywords', 'voice', 'person', 'signature', 'pillars'];
    for (const g of db.guides) {
      if (g.kind !== 'bite') continue;
      for (const sec of db.guideSections.filter((x) => x.guideId === g.id)) {
        if (sec.type === 'journey') sec.layout = 'single';
        if (sec.type !== 'core') continue;
        const blocks = db.contentBlocks.filter((b) => b.sectionId === sec.id).sort((a, b) => a.position - b.position);
        const rank = (b: (typeof blocks)[number]) => {
          if (b.kind !== 'strategy') return blocks.indexOf(b) < 2 ? -2 + blocks.indexOf(b) : 100 + blocks.indexOf(b);
          const i = ORDER.indexOf(b.data.field);
          return i < 0 ? 50 : i;
        };
        blocks.sort((a, b) => rank(a) - rank(b)).forEach((b, i) => {
          b.position = i;
          if (b.kind !== 'strategy') return;
          if (b.data.field === 'audience') {
            b.data.columns = true;
            b.fullWidth = true;
          }
          if (b.data.field === 'person') b.data.showLabel = true;
        });
      }
    }
  });
  once(db, 'bite-core-original-dec-2', () => {
    // Back to the original Bite Guide: the "person" paragraphs sit under Personality without a label.
    for (const g of db.guides) {
      if (g.kind !== 'bite') continue;
      for (const sec of db.guideSections.filter((x) => x.guideId === g.id && x.type === 'core')) {
        for (const b of db.contentBlocks.filter((x) => x.sectionId === sec.id)) {
          if (b.kind !== 'strategy') continue;
          if (b.data.field === 'person') b.data.showLabel = false;
          if (b.data.field === 'audience') b.data.columns = false;
        }
      }
    }
  });
  once(db, 'bite-core-revert-dec-2', () => {
    // Back to the Dec 2 layout Casey preferred: audience across the page in columns, "person" with its heading.
    for (const g of db.guides) {
      if (g.kind !== 'bite') continue;
      for (const sec of db.guideSections.filter((x) => x.guideId === g.id && x.type === 'core')) {
        for (const b of db.contentBlocks.filter((x) => x.sectionId === sec.id)) {
          if (b.kind !== 'strategy') continue;
          if (b.data.field === 'person') b.data.showLabel = true;
          if (b.data.field === 'audience') {
            b.data.columns = true;
            b.fullWidth = true;
          }
        }
      }
    }
  });
  once(db, 'bite-contents-photo', () => {
    // The sample Bite Guide's Contents page gets a stand-in photo for its right half.
    const seed = createSeedDatabase();
    const seedImg = seed.contentBlocks.find((b) => b.sectionId === 'sec_bite_contents' && b.kind === 'image');
    const img = db.contentBlocks.find((b) => b.sectionId === 'sec_bite_contents' && b.kind === 'image');
    if (img?.kind === 'image' && seedImg?.kind === 'image' && !img.data.assetId) img.data.assetId = seedImg.data.assetId;
  });
  once(db, 'bite-testimonials-and-carter', () => {
    // Every Bite Guide gets a Testimonials page after Let's Make It Happen (it stays out of client guides until testimonials are added).
    for (const g of db.guides) {
      if (g.kind !== 'bite') continue;
      const sections = db.guideSections.filter((x) => x.guideId === g.id).sort((a, b) => a.position - b.position);
      if (sections.some((x) => x.type === 'testimonials')) continue;
      const pk = sections.findIndex((x) => x.type === 'packages');
      const at = pk >= 0 ? pk + 1 : sections.length;
      const brand = db.brands.find((b) => b.id === g.brandId);
      const { section, blocks } = buildSection(g.id, 'testimonials', at, { brandName: brand?.name ?? '', assets: [], kind: 'bite' });
      if (g.id === 'gde_uptempo_bite') section.id = 'sec_bite_testimonials';
      blocks.forEach((b) => (b.sectionId = section.id));
      sections.splice(at, 0, section);
      db.guideSections.push(section);
      db.contentBlocks.push(...blocks);
      sections.forEach((x, i) => (x.position = i));
    }
    // The closing signature: Casey Carter.
    for (const st of db.studios) {
      const c = st.biteTemplates?.closing;
      if (c && c.signature.trim() === 'Casey Storey') c.signature = 'Casey Carter';
    }
  });
  once(db, 'testimonial-downriver', () => {
    // Casey's first testimonial (Downriver Chip Co.), unless testimonials were already written.
    for (const st of db.studios) {
      const t = st.biteTemplates?.testimonials;
      if (t && t.items.some((x) => x.quote.trim())) continue;
      if (st.biteTemplates) st.biteTemplates.testimonials = structuredClone(DEFAULT_TESTIMONIALS);
    }
  });
  once(db, 'bite-side-menu', () => {
    // Both guides use the same side menu.
    for (const g of db.guides) if (g.kind === 'bite') g.theme = { ...g.theme, nav: 'sidebar' };
  });
  once(db, 'brand-guide-own-story', () => {
    // The Brand Guide's story becomes its own text (starting from the shared Brand Story, so nothing is lost),
    // and Brand Pillars move from Brand Core to the end of Our Story.
    for (const g of db.guides) {
      if (g.kind === 'bite') continue;
      const brand = db.brands.find((b) => b.id === g.brandId);
      const sections = db.guideSections.filter((s) => s.guideId === g.id);
      const story = sections.find((s) => s.type === 'story');
      for (const b of db.contentBlocks) {
        if (b.kind === 'strategy' && b.data.field === 'story' && sections.some((s) => s.id === b.sectionId)) {
          const converted = b as unknown as { kind: string; data: unknown };
          converted.kind = 'text';
          converted.data = { text: brand?.strategy.story ?? '', emphasis: 'body' };
        }
      }
      if (!story) continue;
      const core = sections.filter((s) => s.type === 'core').map((s) => s.id);
      const pillars = db.contentBlocks.filter((b) => b.kind === 'strategy' && b.data.field === 'pillars' && core.includes(b.sectionId));
      if (!pillars.length || db.contentBlocks.some((b) => b.sectionId === story.id && b.kind === 'strategy' && b.data.field === 'pillars')) continue;
      const last = Math.max(-1, ...db.contentBlocks.filter((b) => b.sectionId === story.id).map((b) => b.position));
      pillars.forEach((b, i) => {
        b.sectionId = story.id;
        b.position = last + 1 + i;
        b.fullWidth = true;
      });
      for (const id of core) {
        db.contentBlocks
          .filter((b) => b.sectionId === id)
          .sort((a, b) => a.position - b.position)
          .forEach((b, i) => (b.position = i));
      }
    }
  });
  once(db, 'value-proposition', () => {
    // Brand Guide Brand Core: a Value proposition statement right under Positioning.
    for (const g of db.guides) {
      if (g.kind === 'bite') continue;
      for (const sec of db.guideSections.filter((s) => s.guideId === g.id && s.type === 'core')) {
        const blocks = db.contentBlocks.filter((b) => b.sectionId === sec.id).sort((a, b) => a.position - b.position);
        if (blocks.some((b) => b.kind === 'strategy' && b.data.field === 'valueProp')) continue;
        const at = blocks.findIndex((b) => b.kind === 'strategy' && b.data.field === 'positioning');
        if (at < 0) continue;
        const block = { ...makeBlock(sec.id, 'strategy', { field: 'valueProp', showLabel: true }), fullWidth: true } as ContentBlock;
        blocks.splice(at + 1, 0, block);
        db.contentBlocks.push(block);
        blocks.forEach((b, i) => (b.position = i));
      }
    }
  });
  once(db, 'uptempo-real-content', () => {
    // Uptempo Entertainment's details are the real, approved ones now (Dec 3), not demo placeholders.
    if (!cloudEnabled()) return;
    for (const b of db.brands) if (b.slug === 'uptempo-entertainment') b.isDemo = false;
  });
  once(db, 'icons-beside-imagery', () => {
    // Brand Guide PDF: Imagery shares the Icons page, side by side (when it follows Icons).
    for (const g of db.guides.filter((x) => x.kind !== 'bite')) {
      const secs = db.guideSections.filter((s) => s.guideId === g.id && !s.hidden).sort((a, b) => a.position - b.position);
      secs.forEach((s, i) => {
        if (s.type === 'imagery' && secs[i - 1]?.type === 'icons' && !s.printWithPrevious) s.printWithPrevious = 'beside';
      });
    }
  });
  once(db, 'cover-brand-guide-label', () => {
    // The Brand Guide's opening page is labeled "Brand Guide" rather than "Welcome".
    const brandGuides = new Set(db.guides.filter((g) => g.kind !== 'bite').map((g) => g.id));
    for (const s of db.guideSections) if (s.type === 'cover' && brandGuides.has(s.guideId) && s.title === 'Welcome') s.title = 'Brand Guide';
  });
  return db;
}

function once(db: Database, key: string, run: () => void): void {
  db.applied ??= [];
  if (db.applied.includes(key)) return;
  db.applied.push(key);
  run();
}

/**
 * Once: Creative Direction and Competitor Landscape pages become text + collage pages,
 * and Bite Guides with directions get a comparison page after them.
 * The demo's Bite Guide is swapped for the new sample; other guides are converted in place.
 */
function collagesAndComparison(db: Database): void {
  const KEY = 'collages-and-comparison';
  db.applied ??= [];
  if (db.applied.includes(KEY)) return;
  db.applied.push(KEY);
  const seed = createSeedDatabase();
  const demoId = seed.brands[0].id;

  for (const guide of db.guides) {
    if (guide.kind !== 'bite') continue;
    if (guide.brandId === demoId) {
      const seedGuide = seed.guides.find((g) => g.brandId === demoId && g.kind === 'bite');
      if (!seedGuide || seedGuide.id !== guide.id) continue;
      const old = new Set(db.guideSections.filter((x) => x.guideId === guide.id).map((x) => x.id));
      const fresh = seed.guideSections.filter((x) => x.guideId === guide.id);
      const freshIds = new Set(fresh.map((x) => x.id));
      db.contentBlocks = db.contentBlocks.filter((b) => !old.has(b.sectionId)).concat(seed.contentBlocks.filter((b) => freshIds.has(b.sectionId)));
      db.guideSections = db.guideSections.filter((x) => !old.has(x.id)).concat(fresh);
      continue;
    }
    const sections = db.guideSections.filter((x) => x.guideId === guide.id).sort((a, b) => a.position - b.position);
    for (const section of sections) {
      if (section.type !== 'direction' && section.type !== 'competitors') continue;
      const blocks = db.contentBlocks.filter((b) => b.sectionId === section.id).sort((a, b) => a.position - b.position);
      if (blocks.some((b) => b.kind === 'collage')) continue;
      let collage: CollageBlockData | null = null;
      let at = blocks.length;
      const drop = new Set<ContentBlock>();
      if (section.type === 'direction') {
        const gallery = blocks.find((b) => b.kind === 'gallery');
        const palette = blocks.find((b) => b.kind === 'palette');
        collage = {
          tiles: (gallery?.kind === 'gallery' ? gallery.data.assetIds : []).slice(0, 10).map((assetId, i) => ({ id: `til_${i}`, assetId, label: '', wide: false, tall: false })),
          notes: [],
          paletteGroupId: palette?.kind === 'palette' ? (palette.data.groupIds?.[0] ?? null) : null,
        };
        if (!collage.tiles.length) collage.tiles = [0, 1, 2, 3].map((i) => ({ id: `til_${i}`, assetId: null, label: `Mood ${i + 1}`, wide: false, tall: false }));
        for (const b of [gallery, palette]) if (b) drop.add(b);
        if (gallery) at = blocks.indexOf(gallery);
      } else {
        const cards = blocks.find((b) => b.kind === 'cards' && b.data.style === 'grid');
        if (cards?.kind !== 'cards') continue;
        const tiles = cards.data.items.slice(0, 10).map((item, i) => ({ id: `til_${i}`, assetId: item.assetId ?? null, label: item.title, wide: false, tall: false }));
        const layout = layoutCollage(tiles);
        const notes = cards.data.items.slice(0, 10).flatMap((item, i) => {
          const text = richTextToPlain(item.text).trim();
          const spot = layout.placed[i];
          if (!text || !spot) return [];
          return [{
            id: `nte_${i}`,
            text: item.title ? `${item.title}: ${text}` : text,
            x: Math.min(54, (spot.col / layout.cols) * 100 + 4),
            y: Math.min(85, (spot.row / layout.rows) * 100 + 6),
            w: 44,
          }];
        });
        collage = { tiles, notes, paletteGroupId: null };
        drop.add(cards);
        at = blocks.indexOf(cards);
      }
      const block = makeBlock(section.id, 'collage', collage, at);
      const kept = blocks.filter((b) => !drop.has(b));
      kept.splice(at - [...drop].filter((b) => blocks.indexOf(b) < at).length, 0, block);
      kept.forEach((b, i) => (b.position = i));
      db.contentBlocks = db.contentBlocks.filter((b) => !drop.has(b)).concat(block);
      section.layout = 'single';
    }
    const directions = sections.filter((x) => x.type === 'direction');
    if (directions.length && !sections.some((x) => x.type === 'compare')) {
      const after = sections.indexOf(directions[directions.length - 1]) + 1;
      const brand = db.brands.find((b) => b.id === guide.brandId);
      const { section, blocks } = buildSection(guide.id, 'compare', after, { brandName: brand?.name ?? '', assets: [], kind: 'bite' });
      sections.splice(after, 0, section);
      db.guideSections.push(section);
      db.contentBlocks.push(...blocks);
      sections.forEach((x, i) => (x.position = i));
    }
  }
}

/** Once: Brand Core gains "If your brand were a person" and a signature line (empty until filled in). */
function addPersonAndSignature(db: Database): void {
  const KEY = 'core-person-signature';
  db.applied ??= [];
  if (db.applied.includes(KEY)) return;
  db.applied.push(KEY);
  for (const section of db.guideSections.filter((x) => x.type === 'core')) {
    const blocks = db.contentBlocks.filter((b) => b.sectionId === section.id).sort((a, b) => a.position - b.position);
    const has = (field: string) => blocks.some((b) => b.kind === 'strategy' && b.data.field === field);
    const after = (field: string, newField: 'person' | 'signature') => {
      if (has(newField)) return;
      const i = blocks.findIndex((b) => b.kind === 'strategy' && b.data.field === field);
      if (i < 0) return;
      const block = makeBlock(section.id, 'strategy', { field: newField, showLabel: false });
      if (section.layout === 'two-column' || section.layout === 'grid') block.fullWidth = true;
      blocks.splice(i + 1, 0, block);
      db.contentBlocks.push(block);
    };
    after('voice', 'signature');
    after('personality', 'person');
    blocks.forEach((b, i) => (b.position = i));
  }
}

/**
 * Once: a section's main heading shouldn't just repeat its eyebrow (the section name).
 * Where it does ("Color" under COLOR), use the plain-language heading instead.
 */
function headingsDifferFromEyebrow(db: Database): void {
  const KEY = 'headings-differ-from-eyebrow';
  db.applied ??= [];
  if (db.applied.includes(KEY)) return;
  db.applied.push(KEY);
  const norm = (t: string) => t.trim().toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ');
  for (const section of db.guideSections) {
    const plain = PLAIN_HEADINGS[section.type as keyof typeof PLAIN_HEADINGS];
    if (!plain) continue;
    const info = SECTION_TYPE_INFO[section.type];
    const repeats = new Set([section.title, info.defaultTitle, info.label].map(norm));
    const lead = db.contentBlocks
      .filter((b) => b.sectionId === section.id && (b.kind === 'heading' || b.kind === 'assetLibrary'))
      .sort((a, b) => a.position - b.position)[0];
    if (!lead) continue;
    if (lead.kind === 'heading' && repeats.has(norm(lead.data.text))) lead.data.text = plain;
    if (lead.kind === 'assetLibrary' && repeats.has(norm(lead.data.title))) lead.data.title = plain;
  }
}

/**
 * Once: swap the old design-speak default headings for plain-language ones
 * (only where the heading was never edited), and move Icons above Imagery.
 */
function plainHeadingsAndIconsFirst(db: Database): void {
  const KEY = 'plain-headings-icons-first';
  db.applied ??= [];
  if (db.applied.includes(KEY)) return;
  db.applied.push(KEY);
  const OLD: Partial<Record<string, string>> = {
    logos: 'Logo System',
    colors: 'Color Palette',
    typography: 'Type System',
    icons: 'Iconography',
    imagery: 'Graphics & Imagery',
    applications: 'Brand Applications',
  };
  const sectionType = new Map(db.guideSections.map((s) => [s.id, s.type]));
  for (const b of db.contentBlocks) {
    const type = sectionType.get(b.sectionId);
    if (!type) continue;
    if (b.kind === 'heading' && OLD[type] && b.data.text === OLD[type]) b.data.text = PLAIN_HEADINGS[type as keyof typeof PLAIN_HEADINGS];
    if (b.kind === 'assetLibrary' && b.data.title === 'Asset Library') b.data.title = PLAIN_HEADINGS.assets;
  }
  for (const guide of db.guides) {
    const sections = db.guideSections.filter((s) => s.guideId === guide.id).sort((a, b) => a.position - b.position);
    const icons = sections.findIndex((s) => s.type === 'icons');
    const imagery = sections.findIndex((s) => s.type === 'imagery');
    if (icons < 0 || imagery < 0 || icons < imagery) continue;
    const [moved] = sections.splice(icons, 1);
    sections.splice(imagery, 0, moved);
    sections.forEach((s, i) => (s.position = i));
  }
}

/**
 * Once: add logo rules, color pairings and a type hierarchy to existing guides,
 * in the same places new guides get them. Recorded in db.applied so deleting
 * a block later never brings it back.
 */
function addGuideRuleBlocks(db: Database): void {
  const KEY = 'guide-rule-blocks';
  db.applied ??= [];
  if (db.applied.includes(KEY)) return;
  db.applied.push(KEY);
  for (const section of db.guideSections) {
    const blocks = db.contentBlocks.filter((b) => b.sectionId === section.id).sort((a, b) => a.position - b.position);
    const insert = (kind: 'logoRules' | 'colorPairings' | 'typeScale', at: number, data: Loose = {}) => {
      if (blocks.some((b) => b.kind === kind)) return;
      const block = makeBlock(section.id, kind, data);
      blocks.splice(at, 0, block);
      db.contentBlocks.push(block);
      blocks.forEach((b, i) => (b.position = i));
    };
    const lastOf = (kind: string) => blocks.map((b) => b.kind as string).lastIndexOf(kind);
    if (section.type === 'logos') {
      const logos = blocks[lastOf('logos')];
      const assetId = logos?.kind === 'logos' ? (logos.data.assetIds[0] ?? null) : null;
      insert('logoRules', lastOf('logos') >= 0 ? lastOf('logos') + 1 : blocks.length, { assetId });
    }
    if (section.type === 'colors') insert('colorPairings', lastOf('palette') >= 0 ? lastOf('palette') + 1 : blocks.length);
    if (section.type === 'typography') {
      const first = blocks.findIndex((b) => b.kind === 'typography');
      insert('typeScale', first >= 0 ? first : blocks.length);
    }
  }
}
