/**
 * Brand Guide Builder — core data model.
 *
 * These types mirror the tables we'll create in Postgres (Supabase) in Phase 2.
 * Every record has a stable string id and lives in its own collection, so the
 * Phase 1 local-storage repository and the future database share one shape.
 *
 * Rule of thumb: brand *facts* (colors, typefaces, strategy, assets) live on the
 * brand. Guide sections and blocks only *reference* those facts by id, so a
 * change to a HEX value shows up everywhere it is used.
 */

export type ID = string;
export type ISODate = string;

/* ------------------------------------------------------------------ */
/* Studio                                                              */
/* ------------------------------------------------------------------ */

export interface Studio {
  id: ID;
  name: string;
  slug: string;
  /** The studio's own website; "Prepared by …" in guides links here. */
  website?: string;
  /** Written once, used in every Bite Guide. */
  biteTemplates?: BiteTemplates;
  /** "Why this matters" notes, by topic. Missing topics use the built-in text. */
  notes?: Partial<Record<NoteTopic, string>>;
  createdAt: ISODate;
}

export interface StudioPageTemplate {
  title: string;
  /** Rich text. Subheadings become columns. */
  body: string;
}
export interface Testimonial {
  id: ID;
  /** Paragraphs separated by a blank line. */
  quote: string;
  name: string;
  /** e.g. "Owner, Downriver Chip Co." */
  business: string;
  /** Photo for this testimonial's half of the page (a studio file path for now; an upload in Phase 2). */
  image?: string;
  imageSide?: 'left' | 'right';
  /** Short results shown as bubbles, e.g. "249 stores in 3 states". */
  highlights?: string[];
  /** Case study link. */
  link?: string;
}
export interface TestimonialsTemplate {
  title: string;
  intro: string;
  items: Testimonial[];
  /** Photo for the right half of the page (a studio file path for now; an upload in Phase 2). */
  image: string;
}
export interface BiteTemplates {
  intro: StudioPageTemplate;
  closing: StudioPageTemplate & { signature: string; contact: string };
  packages: PackagesBlockData;
  /** Client testimonials, shown on every Bite Guide after the packages. */
  testimonials?: TestimonialsTemplate;
}

export const NOTE_TOPICS = ['colorCodes', 'pairings', 'fonts', 'typeScale', 'logoFiles', 'logoRules', 'voice', 'pillars', 'journey'] as const;
export type NoteTopic = (typeof NOTE_TOPICS)[number];

export type StudioRole = 'owner' | 'editor';

/** Not used in Phase 1 (no auth yet). Defined so the schema is ready. */
export interface StudioUser {
  id: ID;
  studioId: ID;
  email: string;
  role: StudioRole;
  createdAt: ISODate;
}

/* ------------------------------------------------------------------ */
/* Brand                                                               */
/* ------------------------------------------------------------------ */

export type GuideStatus = 'draft' | 'published';

/** Text fields stored on the brand. Pillars are structured and live in `Brand.pillars`. */
export const STRATEGY_TEXT_FIELDS = [
  // Brand story
  'story',
  'mission',
  'vision',
  'messaging',
  // Brand core
  'audience',
  'positioning',
  'valueProp',
  'keywords',
  'personality',
  'person',
  'voice',
  'signature',
] as const;
export type StrategyTextField = (typeof STRATEGY_TEXT_FIELDS)[number];

/** Everything a "Brand statement" block can show. */
export const STRATEGY_FIELDS = [...STRATEGY_TEXT_FIELDS, 'pillars'] as const;
export type StrategyField = (typeof STRATEGY_FIELDS)[number];

export const STRATEGY_LABELS: Record<StrategyField, string> = {
  story: 'Brand story',
  mission: 'Mission',
  vision: 'Vision',
  messaging: 'Key messaging',
  audience: 'Audience & ideal customer',
  positioning: 'Positioning',
  valueProp: 'Value proposition',
  keywords: 'Keywords & vibes',
  personality: 'Brand personality',
  voice: 'Voice & tone',
  person: 'If your brand were a person',
  signature: 'Signature line',
  pillars: 'Brand pillars',
};

/** How the Brand Data screen groups strategy. */
export const STRATEGY_GROUPS: Array<{ id: string; label: string; hint: string; fields: StrategyField[] }> = [
  {
    id: 'story',
    label: 'Brand Story',
    hint: 'Where the brand comes from and what it’s for. Mission and vision are optional: leave them blank and they won’t appear.',
    fields: ['story', 'mission', 'vision', 'messaging'],
  },
  {
    id: 'core',
    label: 'Brand Core',
    hint: 'Who the brand is for, how it’s positioned, and how it sounds.',
    fields: ['positioning', 'valueProp', 'audience', 'voice', 'signature', 'keywords', 'personality', 'person', 'pillars'],
  },
];

/** Fields whose text is a list (one item per line). */
export const LIST_STRATEGY_FIELDS: StrategyField[] = ['personality', 'keywords'];

export const STRATEGY_HINTS: Partial<Record<StrategyField, string>> = {
  story: 'Used in the Bite Guide. The Brand Guide’s Our Story is written separately, in the Brand Guide editor.',
  audience: 'Who the brand serves. Tip: add subheadings like Demographics, Mindset and Needs, then show them as columns in the guide.',
  positioning: 'Where the brand stands: what it offers, for whom, and how it’s different. Internal and strategic.',
  valueProp: 'The promise to the client, in one or two short lines they’d want to hear. Shown under Positioning in the Brand Guide.',
  keywords: 'Words that capture the feel. One per line.',
  personality: 'If the brand were a person. One trait per line.',
  voice: 'How the brand sounds, and how the tone shifts by situation.',
  messaging: 'Tagline and key messages.',
  person: 'Optional. A short paragraph: if your brand were a person, who would they be?',
  signature: 'Optional. One line that sums up how the brand sounds, shown as a featured quote. e.g. “You don’t have to worry about how the night is going to go. I’ve got it handled.”',
};

export interface BrandPillar {
  id: ID;
  title: string;
  description: string;
}

export interface Brand {
  id: ID;
  studioId: ID;
  name: string;
  slug: string;
  description: string;
  industry: string;
  /** Asset used as the brand's thumbnail in the studio. */
  thumbnailAssetId: ID | null;
  status: GuideStatus;
  /** Demo brands show a visible "demo content" label everywhere. */
  isDemo: boolean;
  strategy: Partial<Record<StrategyTextField, string>>;
  /** Brand pillars, in order. */
  pillars: BrandPillar[];
  /**
   * Asset library subfolders made by hand, e.g. "Logos/Brand Marks/Tagline Marks".
   * Kept so a new subfolder shows before anything is in it. Studio only: clients
   * see a folder once something visible is in it.
   */
  assetFolders?: string[];
  createdAt: ISODate;
  updatedAt: ISODate;
}

export type ColorRole = 'primary' | 'secondary' | 'accent' | 'neutral';

/** A named family of colors, e.g. "Core Palette" or "Mango Flavor". */
export interface BrandColorGroup {
  id: ID;
  brandId: ID;
  name: string;
  description: string;
  /** The brand's main palette: shown larger than other collections. One per brand. */
  isMain?: boolean;
  /** A proposed palette for a Bite Guide creative direction: left out of the Brand Guide unless picked. */
  biteOnly?: boolean;
  position: number;
}

export interface BrandColor {
  id: ID;
  brandId: ID;
  /** Collection this color belongs to. */
  groupId: ID | null;
  name: string;
  /** Canonical value, always "#RRGGBB" upper-case. RGB is derived from it. */
  hex: string;
  /** Optional print specs entered by the designer (never auto-converted). */
  cmyk: string;
  pantoneCoated: string;
  pantoneUncoated: string;
  role: ColorRole;
  usage: string;
  position: number;
}

export type TypefaceRole = 'heading' | 'body' | 'accent';
export type TypefaceSource = 'google' | 'adobe' | 'commercial' | 'system';

export interface BrandTypeface {
  id: ID;
  brandId: ID;
  /** CSS family name, e.g. "DM Serif Display". */
  family: string;
  role: TypefaceRole;
  /** Styles included, as weights, e.g. [400, 600, 700]. Italics load automatically. */
  weights: number[];
  /** Family whose styles were last imported from Google Fonts (so we import once per family). */
  stylesImportedFor?: string;
  fallback: 'serif' | 'sans-serif' | 'monospace' | 'display';
  source: TypefaceSource;
  /** Where people get the font (Google Fonts page, foundry, Adobe Fonts). */
  acquisitionUrl: string;
  /** Only true when the licence allows sharing the font files. */
  filesDownloadable: boolean;
  /** Studio-only: licence type, where it was bought, order number, seats. Never shown to clients. */
  licenseNotes: string;
  /** Uploaded font files (OTF, TTF, WOFF…). Clients can download them only when `filesDownloadable` is on. */
  fontFiles?: StoredFileRef[];
  /** Uploaded licence document. Studio only unless `shareLicense` is on. */
  licenseFile?: StoredFileRef | null;
  /** Let clients download the licence document too. */
  shareLicense?: boolean;
  /** Show the guide in this font using the uploaded files (needs a web licence). On unless turned off. */
  showInGuides?: boolean;
  sampleText: string;
  usage: string;
  position: number;
}

/* ------------------------------------------------------------------ */
/* Assets                                                              */
/* ------------------------------------------------------------------ */

export const ASSET_CATEGORIES = [
  'primary-logos',
  'secondary-logos',
  'brand-marks',
  'icons',
  'typography',
  'illustrations',
  'graphic-elements',
  'patterns-textures',
  'photography',
  'social-media',
  'packaging',
  'print',
  'other',
] as const;
export type AssetCategory = (typeof ASSET_CATEGORIES)[number];

export const ASSET_CATEGORY_LABELS: Record<AssetCategory, string> = {
  'primary-logos': 'Primary Logos',
  'secondary-logos': 'Secondary Logos',
  'brand-marks': 'Brand Marks',
  icons: 'Icons',
  typography: 'Typography',
  illustrations: 'Illustrations',
  'graphic-elements': 'Graphic Elements',
  'patterns-textures': 'Patterns & Textures',
  photography: 'Photography',
  'social-media': 'Social Media Assets',
  packaging: 'Packaging Assets',
  print: 'Print Assets',
  other: 'Other',
};

/**
 * Where the original file came from. Kept separate from where the published
 * copy is stored, so Google Drive stays the source of truth (Phase 3).
 */
export type AssetSource =
  | { kind: 'bundled' }
  | { kind: 'upload' }
  | { kind: 'google-drive'; fileId: string; folderId: string | null; lastImportedAt: ISODate };

/** Where the app-managed copy of the file lives. */
export type StoredFile =
  | { kind: 'bundled'; url: string }
  /** Uploaded file in the studio's online storage (Cloudflare R2). `path` is its storage key. */
  | { kind: 'storage'; bucket: string; path: string };

/** An uploaded font or licence file. */
export interface StoredFileRef {
  id: ID;
  fileName: string;
  mimeType: string;
  bytes: number;
  stored: StoredFile;
}

export type PreviewBackground = 'light' | 'dark' | 'checker';

/**
 * One actual file — a single color version in a single format, e.g.
 * "Primary Logo · Reversed · SVG".
 */
export interface AssetFile {
  id: ID;
  /** Color version / variation label, e.g. "Full Color", "Reversed", "White". */
  variant: string;
  fileName: string;
  mimeType: string;
  bytes: number;
  width: number | null;
  height: number | null;
  /**
   * Where the file sits in the client's download, e.g.
   * "Logos/Primary Logos/Vector Files/Uptempo Primary Logo White.svg".
   * Mirrors the studio's Google Drive delivery structure.
   */
  path: string;
  /** Backdrop that makes this version visible (white logos need dark). */
  background: PreviewBackground;
  source: AssetSource;
  stored: StoredFile;
}

/**
 * A design element: one logo, icon, pattern or image, with all of its color
 * versions and file formats. The guide shows it once, with options.
 */
export interface BrandAsset {
  id: ID;
  brandId: ID;
  name: string;
  description: string;
  category: AssetCategory;
  /** Folder in the asset library and the ZIP, e.g. "Logos/Primary Logos". */
  folder: string;
  usage: string;
  /** Unpublished assets never reach the client guide. */
  published: boolean;
  files: AssetFile[];
  /** The color version shown as this item's main preview (defaults to the first). */
  coverVariant?: string;
  position: number;
  createdAt: ISODate;
  updatedAt: ISODate;
}

/* ------------------------------------------------------------------ */
/* Guides                                                              */
/* ------------------------------------------------------------------ */

export type CornerStyle = 'sharp' | 'soft' | 'round';
export type NavStyle = 'sidebar' | 'top';

/** Text color fields are the guide-wide defaults; sections can override them. */
export interface GuideTheme extends TextColors {
  headingTypefaceId: ID | null;
  bodyTypefaceId: ID | null;
  /** Page background; null = white. */
  backgroundColorId: ID | null;
  /** Links, active nav, buttons. */
  accentColorId: ID | null;
  corners: CornerStyle;
  nav: NavStyle;
  /** Scales heading sizes. */
  headingScale: 'restrained' | 'balanced' | 'expressive';
  /** Show the studio's "Why this matters" notes (tap to open; collected on a final page in the PDF). */
  showNotes?: boolean;
  /** PDF page orientation. Missing = landscape. */
  printOrientation?: 'landscape' | 'portrait';
}

/** A brand has a Brand Guide and, optionally, a Bite Guide (strategy + creative direction, in the studio's look). */
export type GuideKind = 'brand' | 'bite';

/** One editable guide per brand (the draft). Published versions are snapshots. */
export interface Guide {
  id: ID;
  brandId: ID;
  /** Missing = 'brand' (guides made before Bite Guides existed). */
  kind?: GuideKind;
  title: string;
  theme: GuideTheme;
  /** When you marked the guide complete on the Overview; missing or null while it's in progress. */
  completedAt?: ISODate | null;
  createdAt: ISODate;
  updatedAt: ISODate;
}

export const SECTION_TYPES = [
  'cover',
  'story',
  'core',
  'logos',
  'colors',
  'typography',
  'icons',
  'imagery',
  'applications',
  'assets',
  'journey',
  'chapter',
  // Bite Guide pages
  'biteCover',
  'intro',
  'contents',
  'current',
  'systems',
  'growth',
  'competitors',
  'direction',
  'compare',
  'packages',
  'testimonials',
  'closing',
  'custom',
] as const;
export type SectionType = (typeof SECTION_TYPES)[number];

export const SECTION_LAYOUTS = [
  'single',
  'full',
  'two-column',
  'image-text',
  'text-image',
  'grid',
  'gallery',
] as const;
export type SectionLayout = (typeof SECTION_LAYOUTS)[number];

export type SectionBackground =
  | { kind: 'none' }
  | { kind: 'color'; colorId: ID }
  | { kind: 'image'; assetId: ID; overlay: number };

/** Text colors. null/undefined = Auto: black or white, whichever reads best. */
export interface TextColors {
  headingColorId?: ID | null;
  eyebrowColorId?: ID | null;
  textColorId?: ID | null;
}

export interface SectionStyle extends TextColors {
  background: SectionBackground;
  spacing: 'compact' | 'comfortable' | 'spacious';
  align: 'left' | 'center';
}

export interface GuideSection {
  id: ID;
  guideId: ID;
  type: SectionType;
  /** Label in the guide's navigation. */
  title: string;
  layout: SectionLayout;
  style: SectionStyle;
  hidden: boolean;
  position: number;
  /** PDF: share the previous section's page, below it (true) or beside it ('beside'), instead of starting a new one. */
  printWithPrevious?: boolean | 'beside';
}

/* ------------------------------------------------------------------ */
/* Content blocks                                                      */
/* ------------------------------------------------------------------ */

export interface HeadingBlockData {
  /** Show the section's title as a small eyebrow above (first heading only). */
  showEyebrow: boolean;
  text: string;
  size: 'display' | 'large' | 'medium';
  /** In two-column layouts: put the next block beside this heading instead of below it. */
  beside?: boolean;
}
export interface TextBlockData {
  /** Rich text (clean HTML) or older plain text. */
  text: string;
  emphasis: 'body' | 'lead';
  /** Show each subheading and its content as a column. */
  columns?: boolean;
}
export interface StrategyBlockData {
  field: StrategyField;
  showLabel: boolean;
  /** Your own heading in place of the field's name, e.g. for "If your brand were a person". */
  label?: string;
  /** List fields: small chips or large stacked words. */
  listStyle?: 'chips' | 'words';
  /** Rich text fields: show each subheading and its content as a column. */
  columns?: boolean;
}
export interface ImageBlockData {
  assetId: ID | null;
  /** Which color version to show; defaults to the asset's first. */
  variant?: string;
  caption: string;
  fit: 'contain' | 'cover';
}
export interface LogosBlockData {
  assetIds: ID[];
  showDownloads: boolean;
}
export interface PaletteBlockData {
  /** Hand-picked colors. null = show by collection instead. */
  colorIds: ID[] | null;
  /** Collections to show (when colorIds is null). null/undefined = every collection. */
  groupIds?: ID[] | null;
  showPrintSpecs: boolean;
  swatchStyle: 'tiles' | 'bars';
}
export interface TypographyBlockData {
  /** null = every typeface. */
  typefaceIds: ID[] | null;
}
export interface UsageBlockData {
  dos: string[];
  donts: string[];
}
export interface GalleryBlockData {
  assetIds: ID[];
  columns: 2 | 3 | 4;
}
export interface AssetLibraryBlockData {
  /** Show the section's title as a small eyebrow above the library title. */
  showEyebrow?: boolean;
  /** Shown beside the Download all button. */
  title: string;
  intro: string;
  /** null = every category. */
  categories: AssetCategory[] | null;
}
export interface IconsBlockData {
  /** null = every published asset in the Icons category. */
  assetIds: ID[] | null;
  showDownloads: boolean;
}

/** Ways the logo must not be used. Each is drawn from the real logo, except 'image' (your own example). */
export const LOGO_MISUSE_KINDS = ['stretch', 'rotate', 'recolor', 'effects', 'outline', 'busy', 'lowContrast', 'crowd', 'image'] as const;
export type LogoMisuseKind = (typeof LOGO_MISUSE_KINDS)[number];
export const LOGO_MISUSE_LABELS: Record<LogoMisuseKind, string> = {
  stretch: 'Stretch or squash',
  rotate: 'Rotate',
  recolor: 'Change the colors',
  effects: 'Add shadows or effects',
  outline: 'Add an outline',
  busy: 'Busy background',
  lowContrast: 'Low contrast',
  crowd: 'Crowd the clear space',
  image: 'Your own example image',
};
export interface LogoMisuse {
  id: ID;
  kind: LogoMisuseKind;
  caption: string;
  /** For 'image': the example image from the asset library. */
  assetId?: ID | null;
}
export interface LogoRulesBlockData {
  /** The logo the diagrams are drawn from. */
  assetId: ID | null;
  variant?: string;
  showClearSpace: boolean;
  /** Clear space on every side, as a fraction of the logo's height. */
  clearSpace: number;
  /** Explains what "x" is, e.g. "x = the height of the tallest bar". */
  clearSpaceNote: string;
  showMinSize: boolean;
  /** e.g. "1 in / 25 mm" */
  minPrint: string;
  /** Minimum on-screen width in pixels; 0 = not set. */
  minDigital: number;
  showMisuse: boolean;
  misuse: LogoMisuse[];
}

export interface ColorPairing {
  id: ID;
  backgroundId: ID;
  textId: ID;
}
export interface ColorPairingsBlockData {
  /** auto = every accessible combination of the chosen colors; pick = only the pairs listed. */
  mode: 'auto' | 'pick';
  /** auto: collections to combine. null = the main palette (or every color if none is marked). */
  groupIds: ID[] | null;
  pairs: ColorPairing[];
  /** Show contrast ratios and what they mean. */
  showRatings: boolean;
}

export interface TypeLevel {
  id: ID;
  /** e.g. "Headline 1", "Body" */
  label: string;
  /** 'heading' / 'body' follow the guide's fonts; otherwise a typeface id. */
  face: 'heading' | 'body' | ID;
  weight: number;
  /** Desktop size in px. */
  size: number;
  /** Leading in px. */
  lineHeight: number;
  /** Tracking in 1/1000 em, as in design apps. */
  tracking: number;
  uppercase: boolean;
  sample: string;
}
export interface TypeScaleBlockData {
  levels: TypeLevel[];
  showSpecs: boolean;
}

/* ---- Shared by both guides ---- */
export interface CardItem {
  id: ID;
  title: string;
  /** Rich text. */
  text: string;
  /** Optional image (e.g. a competitor's logo). */
  assetId?: ID | null;
}
export interface CardsBlockData {
  /** rows: label pill beside text · columns: label pill above text · grid: tiles with an optional image */
  style: 'rows' | 'columns' | 'grid';
  /** Optional lead-in above the items, e.g. "Here's what Uptempo is working toward right now:" */
  intro: string;
  items: CardItem[];
  /** Optional closing line below the items (rich text). */
  outro: string;
}
export interface TableRow {
  id: ID;
  /** Rich text, one per column. */
  cells: string[];
}
export interface TableBlockData {
  columns: string[];
  rows: TableRow[];
  /** Optional note below the table (rich text). */
  note: string;
}

/* ---- Bite Guide ---- */
export interface BiteCoverBlockData {
  /** Script line, e.g. "Your brand’s new best friend!" */
  kicker: string;
  /** e.g. "Matt Swiftney - Uptempo Entertainment" */
  preparedFor: string;
  /** Free text, e.g. "4-23-26" */
  date: string;
}
/** A page whose content is written once in Settings and shared by every Bite Guide. */
export interface StudioPageBlockData {
  page: 'intro' | 'closing' | 'testimonials';
}
export interface ContentsBlockData {
  title: string;
}
export interface PackageItem {
  id: ID;
  name: string;
  price: string;
  /** e.g. "1 Day Intensive" */
  subtitle: string;
  summary: string;
  /** Rich text list of deliverables. */
  includes: string;
}
export interface PackagesBlockData {
  /** Rich text beside the packages: intro, annual fees, etc. */
  aside: string;
  /** e.g. "Prices are valid for 90 days…" */
  note: string;
  packages: PackageItem[];
  /** The package marked "Most popular" (or none). */
  highlightId: ID | null;
  highlightLabel: string;
}

/** One image slot in a collage. */
export interface CollageTile {
  id: ID;
  assetId: ID | null;
  /** Names the tile (alt text, and the placeholder label while there's no image). */
  label: string;
  /** Spans two columns / two rows. */
  wide: boolean;
  tall: boolean;
}

/** A white note box placed anywhere over a collage. Position and width are % of the collage, so it lands in the same spot on screen and in the PDF. */
export interface CollageNote {
  id: ID;
  text: string;
  x: number;
  y: number;
  w: number;
}

export const COLLAGE_MAX_TILES = 10;

export interface CollageBlockData {
  tiles: CollageTile[];
  notes: CollageNote[];
  /** A color collection shown as a strip down the right edge; null for none. */
  paletteGroupId: ID | null;
}

/** Side-by-side comparison of the guide's creative directions. Names, images and colors come from the direction pages. */
export interface CompareBlockData {
  intro: string;
  /** Short "best if…" line per direction, keyed by the direction section's id. */
  bestFor: Record<ID, string>;
}

export interface BlockDataMap {
  heading: HeadingBlockData;
  text: TextBlockData;
  strategy: StrategyBlockData;
  image: ImageBlockData;
  logos: LogosBlockData;
  palette: PaletteBlockData;
  typography: TypographyBlockData;
  usage: UsageBlockData;
  gallery: GalleryBlockData;
  assetLibrary: AssetLibraryBlockData;
  icons: IconsBlockData;
  logoRules: LogoRulesBlockData;
  colorPairings: ColorPairingsBlockData;
  typeScale: TypeScaleBlockData;
  cards: CardsBlockData;
  table: TableBlockData;
  biteCover: BiteCoverBlockData;
  studioPage: StudioPageBlockData;
  contents: ContentsBlockData;
  packages: PackagesBlockData;
  collage: CollageBlockData;
  compare: CompareBlockData;
}
export type BlockKind = keyof BlockDataMap;

export type ContentBlock = {
  [K in BlockKind]: {
    id: ID;
    sectionId: ID;
    kind: K;
    data: BlockDataMap[K];
    position: number;
    /** In multi-column layouts, take the full row. */
    fullWidth?: boolean;
  };
}[BlockKind];

export type BlockOf<K extends BlockKind> = Extract<ContentBlock, { kind: K }>;

/* ------------------------------------------------------------------ */
/* Publishing (Phase 4 — defined now, unused in Phase 1)               */
/* ------------------------------------------------------------------ */

export interface GuidePublication {
  id: ID;
  guideId: ID;
  version: number;
  /** Frozen copy of guide + sections + blocks + referenced brand data. */
  snapshot: unknown;
  publishedAt: ISODate;
  publishedBy: ID;
}

export interface ShareLink {
  id: ID;
  guideId: ID;
  /** Long random token; never derived from the brand slug. */
  token: string;
  /** Hash only — passwords are checked on the server. */
  passwordHash: string | null;
  revokedAt: ISODate | null;
  createdAt: ISODate;
}

/* ------------------------------------------------------------------ */
/* Whole database                                                      */
/* ------------------------------------------------------------------ */

export interface Database {
  schemaVersion: 1;
  /** One-time data upgrades already applied (see migrate.ts). */
  applied?: string[];
  studios: Studio[];
  brands: Brand[];
  brandColorGroups: BrandColorGroup[];
  brandColors: BrandColor[];
  brandTypefaces: BrandTypeface[];
  brandAssets: BrandAsset[];
  guides: Guide[];
  guideSections: GuideSection[];
  contentBlocks: ContentBlock[];
  guidePublications: GuidePublication[];
  shareLinks: ShareLink[];
}
