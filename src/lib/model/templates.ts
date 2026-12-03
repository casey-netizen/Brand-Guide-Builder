/**
 * Section templates: what a new section of each type starts with.
 * Templates only *reference* brand data (colors, typefaces, assets) — they never copy it.
 */
import { isPreviewable } from '../assets';
import { createId } from '../utils';
import { BRAND_BITE_INTRO, DEFAULT_PACKAGES } from './studio-defaults';
import type {
  AssetCategory,
  BlockDataMap,
  BlockKind,
  BrandAsset,
  ContentBlock,
  GuideSection,
  ID,
  LogoMisuseKind,
  GuideKind,
  PackagesBlockData,
  TableBlockData,
  TypeLevel,
  SectionLayout,
  SectionType,
} from './types';

export interface SectionTypeInfo {
  label: string;
  description: string;
  defaultTitle: string;
  defaultLayout: SectionLayout;
}

export const SECTION_TYPE_INFO: Record<SectionType, SectionTypeInfo> = {
  cover: {
    label: 'Cover',
    description: 'Logo, brand name and an opening line.',
    defaultTitle: 'Brand Guide',
    defaultLayout: 'full',
  },
  story: {
    label: 'Brand Story',
    description: 'Story, mission, vision and values from brand data.',
    defaultTitle: 'Our Story',
    defaultLayout: 'two-column',
  },
  core: {
    label: 'Brand Core',
    description: 'Audience, positioning, keywords, personality, voice and pillars.',
    defaultTitle: 'Brand Core',
    defaultLayout: 'two-column',
  },
  logos: {
    label: 'Logo System',
    description: 'Logo variations, clear space and usage rules.',
    defaultTitle: 'Logo',
    defaultLayout: 'single',
  },
  colors: {
    label: 'Color Palette',
    description: 'Swatches with copyable HEX, RGB, CMYK and Pantone.',
    defaultTitle: 'Color',
    defaultLayout: 'single',
  },
  typography: {
    label: 'Typography',
    description: 'Typefaces, weights, specimens and where to get them.',
    defaultTitle: 'Typography',
    defaultLayout: 'single',
  },
  imagery: {
    label: 'Graphics & Imagery',
    description: 'Patterns, illustration and photography direction.',
    defaultTitle: 'Imagery',
    defaultLayout: 'gallery',
  },
  icons: {
    label: 'Iconography',
    description: 'Icon set with color versions and downloads.',
    defaultTitle: 'Icons',
    defaultLayout: 'single',
  },
  applications: {
    label: 'Brand Applications',
    description: 'Mockups and real-world examples.',
    defaultTitle: 'In Use',
    defaultLayout: 'gallery',
  },
  assets: {
    label: 'Asset Library',
    description: 'Downloadable files, grouped by category.',
    defaultTitle: 'Downloads',
    defaultLayout: 'single',
  },
  chapter: {
    label: 'Your Brand Bite (chapter)',
    description: 'Opens the foundation from the Bite Guide; groups Our Story, Brand Core and Client Journey in the menu.',
    defaultTitle: 'Your Brand Bite',
    defaultLayout: 'full',
  },
  journey: {
    label: 'Client Journey',
    description: 'Each stage of working with the brand: the opportunity and what to focus on.',
    defaultTitle: 'Client Journey',
    defaultLayout: 'single',
  },
  biteCover: {
    label: 'Bite Guide cover',
    description: 'The Bite Guide title page in your studio’s look.',
    defaultTitle: 'Cover',
    defaultLayout: 'full',
  },
  intro: {
    label: 'Brand with bite (studio page)',
    description: 'Your standard intro page, written once in Settings.',
    defaultTitle: 'Brand With Bite',
    defaultLayout: 'full',
  },
  contents: {
    label: 'Contents',
    description: 'A list of the guide’s pages, with an optional photo.',
    defaultTitle: 'Contents',
    defaultLayout: 'text-image',
  },
  current: {
    label: 'Where You Are Now',
    description: 'Their story so far and the goals they’re working toward.',
    defaultTitle: 'Where You Are Now',
    defaultLayout: 'two-column',
  },
  systems: {
    label: 'Systems',
    description: 'The systems that support the client experience.',
    defaultTitle: 'Systems',
    defaultLayout: 'two-column',
  },
  growth: {
    label: 'Visibility & Growth',
    description: 'How to be easy to find, easy to trust and easy to book.',
    defaultTitle: 'Visibility & Growth',
    defaultLayout: 'two-column',
  },
  competitors: {
    label: 'Competitor Landscape',
    description: 'Who else is out there: your take on the left, a collage of their work with notes on the right.',
    defaultTitle: 'Competitor Landscape',
    defaultLayout: 'single',
  },
  direction: {
    label: 'Creative Direction',
    description: 'One proposed direction: reasoning on the left, a moodboard collage and palette on the right. Add one per direction.',
    defaultTitle: 'Creative Direction',
    defaultLayout: 'single',
  },
  compare: {
    label: 'Direction Comparison',
    description: 'Every creative direction side by side, pulled from the direction pages.',
    defaultTitle: 'Compare the Directions',
    defaultLayout: 'single',
  },
  testimonials: {
    label: 'Testimonials',
    description: 'What past clients say, from your studio template, with a photo on the right.',
    defaultTitle: 'Testimonials',
    defaultLayout: 'single',
  },
  packages: {
    label: 'Let’s Make It Happen',
    description: 'Your packages and pricing, from the studio template.',
    defaultTitle: 'Let’s Make It Happen',
    defaultLayout: 'single',
  },
  closing: {
    label: 'Closing (studio page)',
    description: 'Your sign-off and contact details, written once in Settings.',
    defaultTitle: 'Let’s Talk',
    defaultLayout: 'full',
  },
  custom: {
    label: 'Custom Content',
    description: 'A blank section for anything else.',
    defaultTitle: 'New Section',
    defaultLayout: 'single',
  },
};

export const LAYOUT_INFO: Record<SectionLayout, { label: string; hint: string }> = {
  single: { label: 'Single column', hint: 'Comfortable reading width' },
  full: { label: 'Full width', hint: 'Edge to edge' },
  'two-column': { label: 'Two column', hint: 'Blocks flow into two columns' },
  'image-text': { label: 'Image + text', hint: 'First image left, the rest right' },
  'text-image': { label: 'Text + image', hint: 'First image right, the rest left' },
  grid: { label: 'Grid', hint: 'Three-up grid' },
  gallery: { label: 'Gallery', hint: 'Heading, then a wide image grid' },
};

export const BLOCK_INFO: Record<BlockKind, { label: string; description: string }> = {
  heading: { label: 'Heading', description: 'Title, with the section name above it' },
  text: { label: 'Text', description: 'Paragraphs of copy' },
  strategy: { label: 'Brand statement', description: 'Pulls mission, values, etc. from brand data' },
  image: { label: 'Image', description: 'One asset with a caption' },
  logos: { label: 'Logo set', description: 'Logo variations with downloads' },
  palette: { label: 'Color palette', description: 'Brand colors with copy buttons' },
  typography: { label: 'Type specimens', description: 'Brand typefaces' },
  usage: { label: 'Do & don’t', description: 'Correct and incorrect usage' },
  gallery: { label: 'Image gallery', description: 'Several assets in a grid' },
  assetLibrary: { label: 'Downloads', description: 'Folders of files with Download all' },
  icons: { label: 'Icon grid', description: 'Icons with color versions and downloads' },
  logoRules: { label: 'Logo rules', description: 'Clear space, minimum size and misuse examples' },
  colorPairings: { label: 'Color pairings', description: 'Approved text and background combinations' },
  typeScale: { label: 'Type hierarchy', description: 'Headline, subhead and body sizes together' },
  cards: { label: 'Labeled items', description: 'Goals, systems, focus areas or competitors' },
  table: { label: 'Table', description: 'Rows and columns, like a client journey' },
  biteCover: { label: 'Bite Guide cover', description: 'Title page in your studio’s look' },
  studioPage: { label: 'Studio page', description: 'Text written once in Settings' },
  contents: { label: 'Contents', description: 'Lists the guide’s pages' },
  packages: { label: 'Packages & pricing', description: 'Your offers, from the studio template' },
  collage: { label: 'Collage', description: 'Up to 10 images with notes on top, and an optional color strip' },
  compare: { label: 'Direction comparison', description: 'The creative directions side by side' },
};

const DEFAULT_MISUSE: Array<[LogoMisuseKind, string]> = [
  ['stretch', 'Don’t stretch or squash the logo.'],
  ['rotate', 'Don’t rotate the logo.'],
  ['recolor', 'Don’t change the logo’s colors.'],
  ['effects', 'Don’t add shadows, glows or effects.'],
  ['busy', 'Don’t place it on busy backgrounds.'],
  ['lowContrast', 'Don’t use it where it’s hard to see.'],
];

export const DEFAULT_TYPE_LEVELS: Array<Omit<TypeLevel, 'id'>> = [
  { label: 'Headline 1', face: 'heading', weight: 700, size: 64, lineHeight: 68, tracking: -20, uppercase: false, sample: 'Make it unforgettable' },
  { label: 'Headline 2', face: 'heading', weight: 700, size: 44, lineHeight: 50, tracking: -10, uppercase: false, sample: 'A brand people remember' },
  { label: 'Headline 3', face: 'heading', weight: 700, size: 28, lineHeight: 34, tracking: 0, uppercase: false, sample: 'Section headings look like this' },
  { label: 'Subhead', face: 'body', weight: 500, size: 20, lineHeight: 30, tracking: 0, uppercase: false, sample: 'Subheads introduce a section in a sentence or two.' },
  { label: 'Body', face: 'body', weight: 400, size: 16, lineHeight: 26, tracking: 0, uppercase: false, sample: 'Body copy is for paragraphs, descriptions and everything people read at length. Keep lines comfortable and easy to scan.' },
  { label: 'Caption', face: 'body', weight: 400, size: 13, lineHeight: 18, tracking: 10, uppercase: false, sample: 'Captions, footnotes and small print.' },
  { label: 'Label', face: 'body', weight: 700, size: 12, lineHeight: 16, tracking: 120, uppercase: true, sample: 'Eyebrows and labels' },
];

/**
 * Default section headings, written in plain language for people who don't know
 * design terms. The section title (e.g. "Typography") still shows above as the eyebrow.
 */
export const PLAIN_HEADINGS = {
  story: 'Where it all started',
  core: 'Who we’re for, and how we sound',
  logos: 'Your logo and how to use it',
  colors: 'Your brand colors and how to use them',
  typography: 'Your fonts',
  icons: 'All the little bits and pieces',
  imagery: 'Your patterns, photos and graphics',
  applications: 'Your brand out in the world',
  assets: 'Every file, ready to download',
} as const;

const DIRECTION_ROWS = ['Themes', 'Typography', 'Colors', 'Illustrations'];

export function blankTiles(n: number, label: string) {
  return Array.from({ length: n }, (_, i) => ({ id: `til_${i}`, assetId: null, label: n > 1 ? `${label} ${i + 1}` : label, wide: false, tall: false }));
}

export const DEFAULT_JOURNEY: TableBlockData = {
  columns: ['Stage', 'Opportunity', 'Focus on'],
  rows: [
    { id: 'row_0', cells: ['<p>Inquiry &amp; first impression</p>', '<p>First impression needs to instantly communicate professionalism, organization and clear next steps.</p>', '<ul><li>Fast response time</li><li>Clear, confident communication</li></ul>'] },
    { id: 'row_1', cells: ['<p>Planning &amp; preparation</p>', '<p>Make this feel like a signature process, not just emails and worksheets.</p>', '<ul><li>Structured planning flow</li><li>Proactive communication</li></ul>'] },
    { id: 'row_2', cells: ['<p>The main event</p>', '<p>Make this intentional and consistent.</p>', '<ul><li>Owning the flow</li><li>Reading the room</li></ul>'] },
    { id: 'row_3', cells: ['<p>Follow-up</p>', '<p>Turn great experiences into reviews, referrals and repeat business.</p>', '<ul><li>Timely follow-up</li><li>Easy review process</li></ul>'] },
  ],
  note: '',
};

export function defaultBlockData<K extends BlockKind>(kind: K): BlockDataMap[K] {
  const defaults: BlockDataMap = {
    heading: { showEyebrow: true, text: 'New heading', size: 'large' },
    text: { text: 'Write something here.', emphasis: 'body' },
    strategy: { field: 'mission', showLabel: true },
    image: { assetId: null, caption: '', fit: 'contain' },
    logos: { assetIds: [], showDownloads: true },
    palette: { colorIds: null, showPrintSpecs: true, swatchStyle: 'tiles' },
    typography: { typefaceIds: null },
    usage: { dos: ['Use the approved artwork files.'], donts: ['Stretch, recolor or redraw the logo.'] },
    gallery: { assetIds: [], columns: 3 },
    assetLibrary: { title: PLAIN_HEADINGS.assets, intro: '', categories: null },
    icons: { assetIds: null, showDownloads: true },
    logoRules: {
      assetId: null,
      showClearSpace: true,
      clearSpace: 0.25,
      clearSpaceNote: 'Keep this space clear on every side. x = one quarter of the logo’s height.',
      showMinSize: true,
      minPrint: '1 in / 25 mm',
      minDigital: 120,
      showMisuse: true,
      misuse: DEFAULT_MISUSE.map(([kind, caption], i) => ({ id: `mis_${i}`, kind, caption })),
    },
    colorPairings: { mode: 'auto', groupIds: null, pairs: [], showRatings: true },
    typeScale: { levels: DEFAULT_TYPE_LEVELS.map((l, i) => ({ ...l, id: `lvl_${i}` })), showSpecs: true },
    cards: { style: 'rows', intro: '', items: [{ id: 'itm_0', title: 'Label', text: '<p>Describe it here.</p>' }], outro: '' },
    table: {
      columns: ['Stage', 'Opportunity', 'Focus on'],
      rows: [{ id: 'row_0', cells: ['<p>Inquiry &amp; first impression</p>', '<p></p>', '<p></p>'] }],
      note: '',
    },
    biteCover: { kicker: 'Your brand’s new best friend!', preparedFor: '', date: '' },
    studioPage: { page: 'intro' },
    contents: { title: 'Contents' },
    packages: DEFAULT_PACKAGES,
    collage: { tiles: blankTiles(4, 'Image'), notes: [], paletteGroupId: null },
    compare: { intro: '', bestFor: {} },
  };
  return structuredClone(defaults[kind]);
}

export function makeBlock<K extends BlockKind>(
  sectionId: ID,
  kind: K,
  data: Partial<BlockDataMap[K]> = {},
  position = 0,
): ContentBlock {
  return {
    id: createId('blk'),
    sectionId,
    kind,
    data: { ...defaultBlockData(kind), ...data },
    position,
  } as unknown as ContentBlock;
}

interface TemplateContext {
  brandName: string;
  assets: BrandAsset[];
  /** The studio's packages template (Bite Guides copy it, then you edit the deliverables). */
  packages?: PackagesBlockData;
  kind?: GuideKind;
}

/** Today as "M-D-YY", the way the Bite Guide cover dates it. */
export function shortDate(d = new Date()): string {
  return `${d.getMonth() + 1}-${d.getDate()}-${String(d.getFullYear()).slice(-2)}`;
}

const inCats = (assets: BrandAsset[], cats: AssetCategory[]) =>
  assets.filter((a) => cats.includes(a.category)).map((a) => a.id);

/** Build a new section of `type` with sensible starter blocks. */
export function buildSection(
  guideId: ID,
  type: SectionType,
  position: number,
  ctx: TemplateContext,
): { section: GuideSection; blocks: ContentBlock[] } {
  const info = SECTION_TYPE_INFO[type];
  const section: GuideSection = {
    id: createId('sec'),
    guideId,
    type,
    title: info.defaultTitle,
    layout: info.defaultLayout,
    style: { background: { kind: 'none' }, spacing: 'comfortable', align: 'left' },
    hidden: false,
    position,
  };
  const s = section.id;
  const list: Array<[BlockKind, Partial<BlockDataMap[BlockKind]>, boolean]> = [];
  const add = <K extends BlockKind>(kind: K, data: Partial<BlockDataMap[K]> = {}, fullWidth = false) =>
    list.push([kind, data as Partial<BlockDataMap[BlockKind]>, fullWidth]);

  const logoIds = inCats(ctx.assets, ['primary-logos', 'secondary-logos', 'brand-marks']).filter((id) => {
    const a = ctx.assets.find((x) => x.id === id);
    return a ? isPreviewable(a) : false;
  });

  switch (type) {
    case 'cover':
      section.style.align = 'center';
      section.style.spacing = 'spacious';
      add('image', { assetId: logoIds[0] ?? null, fit: 'contain' });
      add('heading', { text: `${ctx.brandName} Brand Guidelines`, size: 'display' });
      add('text', { text: 'Everything you need to represent the brand consistently.', emphasis: 'lead' });
      break;
    case 'story':
      add('heading', { text: 'Where it all started', size: 'large' });
      // The Brand Guide tells its own, client-facing story (the Bite Guide's Brand Story is separate).
      add('text', { text: '', emphasis: 'body' }, true);
      add('strategy', { field: 'mission' });
      add('strategy', { field: 'vision' });
      add('strategy', { field: 'pillars' }, true);
      break;
    case 'core':
      if (ctx.kind === 'bite') {
        // Same Brand Core data as the Brand Guide, laid out three across like the Bite Guide pages.
        section.layout = 'grid';
        add('heading', { text: 'Brand core', size: 'large', showEyebrow: false, beside: true });
        add('text', { text: '<p>None of this should feel unfamiliar. It’s you, written down.</p>' });
        // Who you're for, across the page; then what you stand for and how you sound, three across; pillars to close.
        add('strategy', { field: 'audience', columns: true }, true);
        add('strategy', { field: 'positioning' });
        add('strategy', { field: 'personality' });
        add('strategy', { field: 'keywords' });
        add('strategy', { field: 'voice' });
        add('strategy', { field: 'person', showLabel: true });
        add('strategy', { field: 'signature', showLabel: false });
        add('strategy', { field: 'pillars' });
        break;
      }
      add('heading', { text: PLAIN_HEADINGS.core, size: 'large' });
      add('strategy', { field: 'positioning' }, true);
      add('strategy', { field: 'valueProp' }, true);
      add('strategy', { field: 'audience' }, true);
      add('strategy', { field: 'voice' }, true);
      add('strategy', { field: 'keywords' });
      add('strategy', { field: 'personality' });
      add('strategy', { field: 'person', showLabel: true }, true);
      add('strategy', { field: 'signature', showLabel: false }, true);
      break;
    case 'icons':
      add('heading', { text: PLAIN_HEADINGS.icons, size: 'large' });
      add('text', { text: 'Use one color per icon. Download SVG for design work, PNG for everyday use.' });
      add('icons');
      break;
    case 'logos':
      add('heading', { text: PLAIN_HEADINGS.logos, size: 'large' });
      add('text', { text: 'Always use the supplied artwork files. Never recreate the logo.' });
      add('logos', { assetIds: logoIds.slice(0, 4) });
      add('logoRules', { assetId: logoIds[0] ?? null });
      add('usage');
      break;
    case 'colors':
      add('heading', { text: PLAIN_HEADINGS.colors, size: 'large' });
      add('text', { text: 'Click any value to copy it.' });
      add('palette');
      add('colorPairings');
      break;
    case 'typography':
      add('heading', { text: PLAIN_HEADINGS.typography, size: 'large' });
      add('typeScale');
      add('typography');
      break;
    case 'imagery':
      add('heading', { text: PLAIN_HEADINGS.imagery, size: 'large' });
      add('gallery', {
        assetIds: inCats(ctx.assets, ['patterns-textures', 'illustrations', 'photography']).slice(0, 6),
      });
      break;
    case 'applications':
      add('heading', { text: PLAIN_HEADINGS.applications, size: 'large' });
      add('gallery', {
        assetIds: inCats(ctx.assets, ['social-media', 'packaging', 'print']).slice(0, 6),
        columns: 3,
      });
      break;
    case 'assets':
      add('assetLibrary');
      break;
    case 'chapter':
      section.style.spacing = 'spacious';
      add('heading', { text: 'Your Brand Bite', size: 'display', showEyebrow: false });
      add('text', { text: `<p>${BRAND_BITE_INTRO}</p>`, emphasis: 'lead' });
      break;
    case 'journey':
      add('heading', { text: 'From first hello to five-star review', size: 'large' });
      add('text', { text: '<p>Every touchpoint should feel organized, easy, and fully handled.</p>' });
      add('table', DEFAULT_JOURNEY);
      break;
    case 'biteCover':
      add('biteCover', { preparedFor: ctx.brandName, date: shortDate() });
      break;
    case 'intro':
      add('studioPage', { page: 'intro' });
      break;
    case 'testimonials':
      add('studioPage', { page: 'testimonials' });
      break;
    case 'contents':
      add('contents');
      add('image', { assetId: null, fit: 'cover' });
      break;
    case 'current':
      add('heading', { text: 'Where you are now', size: 'large', showEyebrow: false }, true);
      add('strategy', { field: 'story', showLabel: false });
      add('cards', { style: 'rows', intro: `Here’s what ${ctx.brandName} is working toward right now:`, items: [{ id: 'itm_0', title: 'Goal', text: '<p>What you want to achieve.</p>' }] });
      break;
    case 'systems':
      add('heading', { text: 'Systems that support the experience', size: 'large', showEyebrow: false, beside: true });
      add('text', { text: '<p>A great client experience doesn’t just happen… it’s built through systems that keep everything organized, consistent, and easy to manage.</p>' });
      add('cards', { style: 'rows', items: [{ id: 'itm_0', title: 'Client portal', text: '<p></p>' }] }, true);
      break;
    case 'growth':
      add('heading', { text: 'Visibility & growth', size: 'large', showEyebrow: false, beside: true });
      add('text', { text: '<p>Be easy to find. Be easy to trust. Be easy to book.</p>' });
      add('cards', { style: 'columns', items: [{ id: 'itm_0', title: 'Content & social presence', text: '<p></p>' }] }, true);
      break;
    case 'competitors':
      add('heading', { text: 'Competitor landscape', size: 'large', showEyebrow: false }, true);
      add('text', { text: '<p>You don’t need to obsess over your competition, but you do need to know where you stand.</p>' });
      add('collage', { tiles: blankTiles(6, 'Competitor'), notes: [{ id: 'nte_0', text: 'What works, and what’s missing.', x: 6, y: 6, w: 44 }], paletteGroupId: null });
      break;
    case 'direction':
      add('heading', { text: 'Direction name', size: 'large' }, true);
      add('text', { text: '<p>What this direction is built to say, and why.</p>' });
      add('cards', { style: 'rows', items: DIRECTION_ROWS.map((t, i) => ({ id: `itm_${i}`, title: t, text: '<p></p>' })) });
      add('collage', { tiles: blankTiles(5, 'Mood'), notes: [], paletteGroupId: null });
      break;
    case 'compare':
      add('heading', { text: 'Which direction feels like you?', size: 'large', showEyebrow: false });
      add('compare', { intro: '', bestFor: {} });
      break;
    case 'packages':
      add('heading', { text: 'Let’s make it happen', size: 'large', showEyebrow: false });
      add('packages', ctx.packages ?? DEFAULT_PACKAGES);
      break;
    case 'closing':
      add('studioPage', { page: 'closing' });
      break;
    case 'custom':
      add('heading', { text: 'New section', size: 'large' });
      add('text');
      break;
  }

  const blocks = list.map(([kind, data, fullWidth], i) =>
    fullWidth ? { ...makeBlock(s, kind, data, i), fullWidth: true } : makeBlock(s, kind, data, i),
  );
  return { section, blocks };
}
