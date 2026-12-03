/**
 * Sample data for the Phase 1 prototype.
 *
 * Uptempo Entertainment is a real BSS client, but everything here is DEMO
 * CONTENT: placeholder colors, fonts, logos and copy. It is not Uptempo's
 * approved identity and is labelled as demo throughout the interface.
 */
import { DEMO_ITEMS } from './demo-manifest';
import { DEFAULT_PACKAGES } from './studio-defaults';
import { DEFAULT_TYPE_LEVELS, PLAIN_HEADINGS, makeBlock } from './templates';
import type {
  AssetCategory,
  BrandAsset,
  BrandColor,
  BrandTypeface,
  ContentBlock,
  Database,
  GuideSection,
} from './types';

const T = '2026-11-23T12:00:00.000Z';
export const STUDIO_ID = 'std_brandstorey';
const BRAND = 'brd_uptempo_demo';
const GUIDE = 'gde_uptempo_demo';
const GUIDE_BITE = 'gde_uptempo_bite';
const BASE = '/demo-assets/uptempo/';

// Colors and fonts from Uptempo's Brand Guide Sheet (supplied by Casey).
const C = {
  indigo: 'col_up_indigo',
  teal: 'col_up_teal',
  apricot: 'col_up_apricot',
  aqua: 'col_up_aqua',
  royal: 'col_up_royal',
  grey: 'col_up_grey',
  black: 'col_up_black',
};
const G = { core: 'cgp_up_core', supporting: 'cgp_up_supporting' };
const F = { heading: 'typ_up_heading', sub: 'typ_up_sub', body: 'typ_up_body' };
/** Asset ids, keyed by the demo manifest's item keys. */
const A = Object.fromEntries(DEMO_ITEMS.map((i) => [i.key, `ast_up_${i.key}`])) as Record<string, string>;

function demoAssets(): BrandAsset[] {
  return DEMO_ITEMS.map((item, position) => ({
    id: A[item.key],
    brandId: BRAND,
    name: item.name,
    description: item.description,
    category: item.category as AssetCategory,
    folder: item.folder,
    usage: '',
    published: true,
    files: item.files.map((f, i) => ({
      id: `fil_up_${item.key}_${i}`,
      variant: f.variant,
      fileName: f.fileName,
      mimeType: f.mimeType,
      bytes: f.bytes,
      width: f.width,
      height: f.height,
      path: f.path,
      background: f.background,
      source: { kind: 'bundled' as const },
      stored: { kind: 'bundled' as const, url: BASE + f.url },
    })),
    position,
    createdAt: T,
    updatedAt: T,
  }));
}

export function createSeedDatabase(): Database {
  const color = (id: string, groupId: string, name: string, hex: string, cmyk: string, role: BrandColor['role'], position: number): BrandColor => ({
    id, brandId: BRAND, groupId, name, hex, cmyk, pantoneCoated: '', pantoneUncoated: '', role, usage: '', position,
  });
  const colors: BrandColor[] = [
    color(C.indigo, G.core, 'Dark Indigo', '#161C4A', '70, 62, 0, 71', 'primary', 0),
    color(C.teal, G.core, 'Teal', '#008BA8', '100, 17, 0, 34', 'primary', 1),
    color(C.apricot, G.core, 'Apricot', '#F5CDA7', '0, 16, 32, 4', 'accent', 2),
    color(C.aqua, G.supporting, 'Aqua', '#89CEBB', '33, 0, 9, 19', 'secondary', 0),
    color(C.royal, G.supporting, 'Royal Blue', '#2A2874', '64, 66, 0, 55', 'secondary', 1),
    color(C.grey, G.supporting, 'Neutral Grey', '#AFBDC0', '9, 2, 0, 25', 'neutral', 2),
    color(C.black, G.supporting, 'Uptempo Black', '#0E1120', '56, 47, 0, 87', 'neutral', 3),
  ];

  // Not Google fonts: they show in the guide on computers that have them installed (all Macs do).
  const typefaces: BrandTypeface[] = [
    {
      id: F.heading, brandId: BRAND, family: 'Arial Rounded MT Bold', role: 'heading', weights: [700],
      fallback: 'sans-serif', source: 'system', acquisitionUrl: '', filesDownloadable: false, licenseNotes: '',
      sampleText: 'Keep the night moving.',
      usage: 'Primary. This is your default typeface and should be used within headers and titles.', position: 0,
    },
    {
      id: F.sub, brandId: BRAND, family: 'Avenir', role: 'accent', weights: [900],
      fallback: 'sans-serif', source: 'system', acquisitionUrl: '', filesDownloadable: false, licenseNotes: '',
      sampleText: 'Weddings, galas and late nights',
      usage: 'Secondary. Complements your primary font and is used for subheadings.', position: 1,
    },
    {
      id: F.body, brandId: BRAND, family: 'Avenir', role: 'body', weights: [500],
      fallback: 'sans-serif', source: 'system', acquisitionUrl: '', filesDownloadable: false, licenseNotes: '',
      sampleText: 'From first dance to last call, we keep the night moving and the room together.',
      usage: 'Supporting. Complements both and is used for body copy.', position: 2,
    },
  ];

  const assets = demoAssets();

  const sections: GuideSection[] = [];
  const blocks: ContentBlock[] = [];
  let guideId: string = GUIDE;
  const section = (
    id: string,
    type: GuideSection['type'],
    title: string,
    layout: GuideSection['layout'],
    style: Partial<GuideSection['style']>,
    build: (sid: string) => ContentBlock[],
  ) => {
    sections.push({
      id, guideId, type, title, layout, hidden: false, position: sections.filter((x) => x.guideId === guideId).length,
      style: { background: { kind: 'none' }, spacing: 'comfortable', align: 'left', ...style },
    });
    build(id).forEach((b, i) => blocks.push({ ...b, position: i }));
  };

  section('sec_up_cover', 'cover', 'Brand Guide', 'full',
    { background: { kind: 'color', colorId: C.indigo }, spacing: 'spacious', align: 'center' },
    (s) => [
      makeBlock(s, 'image', { assetId: A.logoPrimary, variant: 'Reversed', fit: 'contain' }),
      makeBlock(s, 'heading', { text: 'Keep the night moving.', size: 'display' }),
      makeBlock(s, 'text', {
        text: 'This guide shows how the Uptempo brand looks, sounds and behaves — so every flyer, post and dance-floor sign feels like the same great night.',
        emphasis: 'lead',
      }),
    ]);

  section('sec_up_story', 'story', 'Our Story', 'two-column', {}, (s) => [
    makeBlock(s, 'heading', { text: 'Every great night has a rhythm', size: 'large' }),
    {
      ...makeBlock(s, 'text', {
        text:
          '<p>Uptempo Entertainment is more than a DJ service. It’s an experience designed around one of the most important days in a couple’s life.</p>' +
          '<p>Built from a genuine passion for music and entertainment, Uptempo turns what could feel stressful or uncertain into a smooth, fully handled night, so couples can relax and actually enjoy it.</p>',
        emphasis: 'body',
      }),
      fullWidth: true,
    },
    makeBlock(s, 'strategy', { field: 'mission' }),
    makeBlock(s, 'strategy', { field: 'vision' }),
    { ...makeBlock(s, 'strategy', { field: 'pillars' }), fullWidth: true },
  ]);

  section('sec_up_core', 'core', 'Brand Core', 'two-column', {}, (s) => [
    makeBlock(s, 'heading', { text: 'Who we’re for, and how we sound', size: 'large' }),
    { ...makeBlock(s, 'strategy', { field: 'positioning' }), fullWidth: true },
    { ...makeBlock(s, 'strategy', { field: 'valueProp' }), fullWidth: true },
    { ...makeBlock(s, 'strategy', { field: 'audience', columns: true }), fullWidth: true },
    { ...makeBlock(s, 'strategy', { field: 'voice' }), fullWidth: true },
    makeBlock(s, 'strategy', { field: 'keywords' }),
    makeBlock(s, 'strategy', { field: 'personality' }),
    { ...makeBlock(s, 'strategy', { field: 'person', showLabel: true }), fullWidth: true },
    { ...makeBlock(s, 'strategy', { field: 'signature', showLabel: false }), fullWidth: true },
  ]);

  section('sec_up_logos', 'logos', 'Logo', 'single', {}, (s) => [
    makeBlock(s, 'heading', { text: PLAIN_HEADINGS.logos, size: 'large' }),
    makeBlock(s, 'text', {
      text: 'The logo pairs the rhythm mark with a confident wordmark. Each version comes in every color variation, as SVG for design work and PNG for everyday use.',
    }),
    makeBlock(s, 'logos', { assetIds: [A.logoPrimary, A.logoHorizontal, A.mark], showDownloads: true }),
    makeBlock(s, 'logoRules', {
      assetId: A.logoHorizontal,
      clearSpace: 0.3,
      clearSpaceNote: 'Keep this space clear on every side. x = the height of the tallest rhythm bar.',
      minPrint: '1 in / 25 mm',
      minDigital: 120,
    }),
    makeBlock(s, 'usage', {
      dos: ['Use the Reversed or White versions on Dark Indigo or photography.', 'Scale proportionally.', 'Use the supplied files, never a screenshot.'],
      donts: ['Redraw or retype the wordmark.', 'Animate the rhythm bars without approval.'],
    }),
  ]);

  section('sec_up_colors', 'colors', 'Color', 'single', {}, (s) => [
    makeBlock(s, 'heading', { text: PLAIN_HEADINGS.colors, size: 'large' }),
    makeBlock(s, 'text', { text: 'Your palette is made of primary, secondary and accent colors. CMYK is for printed materials; RGB and HEX are for screens and the web. Click any value to copy it.' }),
    makeBlock(s, 'palette', { colorIds: null, showPrintSpecs: true, swatchStyle: 'tiles' }),
    makeBlock(s, 'colorPairings', { mode: 'auto', groupIds: null }),
  ]);

  section('sec_up_type', 'typography', 'Typography', 'single', {}, (s) => [
    makeBlock(s, 'heading', { text: PLAIN_HEADINGS.typography, size: 'large' }),
    makeBlock(s, 'typeScale', {
      levels: DEFAULT_TYPE_LEVELS.map((l, i) => ({
        ...l,
        id: `lvl_up_${i}`,
        // Subheads use the secondary typeface (Avenir Black).
        ...(l.label === 'Subhead' ? { face: F.sub, weight: 900 } : {}),
        sample: ['Keep the night moving', 'Every great night has a rhythm', 'Weddings, galas and late nights', 'We read the room and keep it moving.', l.sample, 'Photo: spring gala, demo caption', 'Book your date'][i] ?? l.sample,
      })),
    }),
    makeBlock(s, 'typography', { typefaceIds: null }),
  ]);

  section('sec_up_icons', 'icons', 'Icons', 'single', {}, (s) => [
    makeBlock(s, 'heading', { text: PLAIN_HEADINGS.icons, size: 'large' }),
    makeBlock(s, 'text', { text: 'Simple, rounded line icons. Use one color per icon and keep them at least 24px tall.' }),
    makeBlock(s, 'icons', { assetIds: null, showDownloads: true }),
  ]);

  section('sec_up_imagery', 'imagery', 'Imagery', 'image-text',
    { background: { kind: 'color', colorId: C.apricot } },
    (s) => [
      makeBlock(s, 'image', { assetId: A.pattern, variant: 'Dark Indigo', caption: 'Rhythm pattern', fit: 'cover' }),
      makeBlock(s, 'heading', { text: PLAIN_HEADINGS.imagery, size: 'large' }),
      makeBlock(s, 'text', {
        text: 'The rhythm pattern extends the logo into backgrounds and event graphics. Photography should feel candid, warm and full of movement — real guests, real moments.',
      }),
      makeBlock(s, 'gallery', { assetIds: [A.mood1, A.mood2], columns: 2 }),
    ]);

  section('sec_up_apps', 'applications', 'In Use', 'gallery', {}, (s) => [
    makeBlock(s, 'heading', { text: PLAIN_HEADINGS.applications, size: 'large' }),
    makeBlock(s, 'gallery', { assetIds: [A.social, A.cards, A.signage], columns: 3 }),
  ]);

  section('sec_up_assets', 'assets', 'Downloads', 'single', {}, (s) => [
    makeBlock(s, 'assetLibrary', {
      title: PLAIN_HEADINGS.assets,
      intro: 'Every approved file, organized the way you’ll find it in your download. Demo placeholders for now.',
      categories: null,
    }),
  ]);

  /* ----------------------------- Bite Guide ----------------------------- */
  // From Uptempo's Bite Guide. Moodboard images are demo placeholders until uploads arrive.
  guideId = GUIDE_BITE;
  const DIR = { electric: 'cgp_up_dir_electric', techno: 'cgp_up_dir_techno' };
  const proposal = (groupId: string, list: Array<[string, string]>) =>
    list.forEach(([name, hex], i) => colors.push(color(`col_up_${groupId.slice(11)}_${i}`, groupId, name, hex, '', 'secondary', i)));
  proposal(DIR.electric, [['Deep Navy', '#00154C'], ['Electric Indigo', '#0D007F'], ['Teal', '#038AA7'], ['Mint', '#79E6C6'], ['Apricot', '#F4CCA6'], ['Cool Grey', '#AFBCC0']]);
  proposal(DIR.techno, [['Black', '#000000'], ['Hot Pink', '#EA59B6'], ['Sky Blue', '#2DA3F0'], ['Turquoise', '#3CDFD1'], ['Light Grey', '#E4E4E4']]);
  const rows = (items: Array<[string, string]>) => items.map(([title, text], i) => ({ id: `itm_${i}`, title, text }));

  section('sec_bite_cover', 'biteCover', 'Cover', 'full', { spacing: 'spacious' }, (s) => [
    makeBlock(s, 'biteCover', { kicker: 'Your brand’s new best friend!', preparedFor: 'Matt Swiftney - Uptempo Entertainment', date: '4-23-26' }),
  ]);
  section('sec_bite_intro', 'intro', 'Brand With Bite', 'full', {}, (s) => [makeBlock(s, 'studioPage', { page: 'intro' })]);
  section('sec_bite_contents', 'contents', 'Contents', 'text-image', {}, (s) => [
    makeBlock(s, 'contents', { title: 'Contents' }),
    // A stand-in until the client's own photo can be uploaded (Phase 2).
    makeBlock(s, 'image', { assetId: A.mood1, caption: '', fit: 'cover' }),
  ]);
  section('sec_bite_current', 'current', 'Where You Are Now', 'two-column', {}, (s) => [
    makeBlock(s, 'heading', { text: 'Where you are now', size: 'large', showEyebrow: false }),
    makeBlock(s, 'strategy', { field: 'story', showLabel: false }),
    makeBlock(s, 'cards', {
      style: 'rows',
      intro: 'Here’s what Uptempo is working toward right now:',
      items: rows([
        ['Update branding', '<p>Build a brand presence that feels like YOU and actually reflects how good you are, so people trust you instantly and feel confident booking.</p>'],
        ['Client experience', '<p>Create a branded experience that feels easy, smooth, and fully handled… so your clients don’t have to stress about a thing.</p>'],
        ['Prep for growth', '<p>Grow Uptempo into a go-to name that brings in better clients, higher rates, and eventually supports a full team.</p>'],
      ]),
      outro: '<p>These goals guide every decision we make around strategy, visuals, and messaging. We’re not just building a brand. We’re building momentum.</p>',
    }),
  ]);
  section('sec_bite_core', 'core', 'Brand Core', 'grid', {}, (s) => [
    makeBlock(s, 'heading', { text: 'Brand core', size: 'large', showEyebrow: false, beside: true }),
    makeBlock(s, 'text', {
      text: '<p>None of this should be terribly unfamiliar… I want to lean into YOU and your personality for your branding. People like YOU. That’s why you get referrals and all the moms love you. YOU are the face of your brand. Also, the more natural your branding sounds and feels, the easier it will be for you to emulate.</p>',
    }),
    // Who you're for, across the page; then what you stand for and how you sound, three across; pillars to close.
    { ...makeBlock(s, 'strategy', { field: 'audience', columns: true }), fullWidth: true },
    makeBlock(s, 'strategy', { field: 'positioning' }),
    makeBlock(s, 'strategy', { field: 'personality' }),
    makeBlock(s, 'strategy', { field: 'keywords' }),
    makeBlock(s, 'strategy', { field: 'voice' }),
    makeBlock(s, 'strategy', { field: 'person', showLabel: true }),
    makeBlock(s, 'strategy', { field: 'signature', showLabel: false }),
    makeBlock(s, 'strategy', { field: 'pillars' }),
  ]);
  section('sec_bite_journey', 'journey', 'Client Journey', 'single', {}, (s) => [
    makeBlock(s, 'heading', { text: 'Client journey', size: 'large', showEyebrow: false }),
    makeBlock(s, 'text', {
      text: '<h3>Keep it Uptempo</h3><p>Your biggest differentiator isn’t just what you offer… it’s how you guide clients through the entire experience. <strong>You already do a great job at this.</strong> Your systems just need a little polishing and branding.</p><p>From first inquiry to last song, every touchpoint should feel organized, easy, and fully handled.</p><p>This is what builds trust and allows you to charge more.</p>',
    }),
    makeBlock(s, 'table', {
      columns: ['Stage', 'Opportunity', 'Focus on'],
      rows: [
        { id: 'row_0', cells: ['<p>Inquiry &amp; first impression</p>', '<p>First impression needs to instantly communicate: professionalism, organization, clear next steps.</p>', '<ul><li>Fast response time</li><li>Clear, confident communication</li><li>Making it obvious how to move forward</li></ul>'] },
        { id: 'row_1', cells: ['<p>Planning &amp; preparation</p>', '<p>Make this feel like a fully branded signature process, not just emails and worksheets.</p>', '<ul><li>Structured planning flow</li><li>Clear checkpoints (timeline, music, details)</li><li>Proactive communication</li></ul>'] },
        { id: 'row_2', cells: ['<p>Event execution</p>', '<p>Make this intentional and consistent.</p>', '<ul><li>Owning the flow of the event</li><li>Confident communication with vendors</li><li>Reading the room and adjusting naturally</li></ul>'] },
        { id: 'row_3', cells: ['<p>Post-event follow-up</p>', '<p>Turn great experiences into reviews, referrals and repeat opportunities.</p>', '<ul><li>Timely follow-up message</li><li>Easy review process</li><li>Staying top of mind</li></ul>'] },
      ],
      note: '<p>This buyer journey is your roadmap to smart messaging. Use each stage to refine how you talk about what you do, structure your website or plan socials, and follow up with clients after their event.</p>',
    }),
  ]);
  section('sec_bite_systems', 'systems', 'Systems', 'two-column', {}, (s) => [
    makeBlock(s, 'heading', { text: 'Systems that support the experience', size: 'large', showEyebrow: false, beside: true }),
    makeBlock(s, 'text', {
      text: '<p>A great client experience doesn’t just happen… it’s built through systems that keep everything organized, consistent, and easy to manage. When these are dialed in, your business feels smooth, professional, and fully put together.</p>',
    }),
    {
      ...makeBlock(s, 'cards', {
        style: 'rows',
        items: rows([
          ['Client portal', '<p>Your client portal shouldn’t feel like an afterthought… It should be fully branded and part of a seamless experience. Everything from your inquiry form to your worksheets needs to be clean, easy to navigate, and clearly laid out so clients always know what’s next. When this is set up well, it reinforces that you’ve got everything handled and makes the entire planning process feel way easier for you and the client.</p>'],
          ['Payments & invoicing', '<p>Getting paid should be simple and seamless. A clean invoicing system with clear timelines and automated reminders keeps things organized and eliminates the need to chase down payments. It also makes your business feel way more legit, which builds trust right away.</p>'],
          ['Review management', '<p>Your reviews shouldn’t be something you hope for the best about… they should be built into your process. Every client should be prompted at the right time with a quick, easy way to leave feedback. This keeps your reviews fresh and consistently working for you. Systems like Repuso make it easy to collect feedback while keeping negative reviews private and feature it on your website.</p>'],
          ['Google Workspace', '<p>You need to get off the notes app and into a real system. Google Workspace gives you a custom email, a proper calendar, and one place to manage everything. A branded email and clean signature make you look legit, while a structured calendar keeps your bookings, meetings, and event days organized… so nothing slips through the cracks.</p>'],
        ]),
      }),
      fullWidth: true,
    },
  ]);
  section('sec_bite_growth', 'growth', 'Visibility & Growth', 'two-column', {}, (s) => [
    makeBlock(s, 'heading', { text: 'Visibility & growth', size: 'large', showEyebrow: false, beside: true }),
    makeBlock(s, 'text', {
      text: '<p>Growth doesn’t come from one big change… it comes from consistently showing up, making it easy for people to find you, and making it easy for them to trust you. When you combine that with the experience you already deliver, you create a brand that doesn’t just get bookings… it keeps growing. <strong>Basically… be easy to find. Be easy to trust. Be easy to book.</strong></p>',
    }),
    {
      ...makeBlock(s, 'cards', {
        style: 'columns',
        items: rows([
          ['Content & social presence', '<p>You already have access to the best kind of content… you’re in the middle of real events every weekend. The opportunity is to be more intentional about capturing and sharing it.</p><p><strong>Focus on:</strong></p><ul><li><strong>Crowd energy clips</strong> (proof)</li><li><strong>DJ moments</strong> (skill)</li><li><strong>Quick tips</strong> (authority)</li><li><strong>Personality</strong> (you being you behind the scenes and at events)</li></ul><p>Basically, just show up consistently and let your work speak for itself.</p>'],
          ['Make it easy to refer you', '<p>A lot of your business comes from word of mouth… so make it as easy as possible for people to send others your way.</p><p><strong>Have your contact info and branding everywhere:</strong></p><ul><li>Business cards on hand at every event</li><li>A simple QR code that links directly to your inquiry form</li><li>A quick, easy way for guests or vendors to grab your info</li></ul><p>If people have to think too hard about how to refer you, they won’t do it.</p>'],
          ['Vendor relationships', '<p>You don’t need to manage a full team… but you should be building strong relationships with other vendors.</p><p><strong>The goal is to become:</strong> the DJ other vendors want to recommend.</p><p>Long-term, this can turn into a simple vendor directory on your website. Something you share with clients as a value add, while also strengthening your network and referrals.</p>'],
        ]),
      }),
      fullWidth: true,
    },
  ]);
  section('sec_bite_competitors', 'competitors', 'Competitor Landscape', 'single', {}, (s) => [
    makeBlock(s, 'heading', { text: 'Competitor landscape', size: 'large', showEyebrow: false }),
    makeBlock(s, 'text', {
      text: '<p>You don’t need to obsess over your competition, but you do need to know where you stand. Studying what others are doing gives us two things:</p><ul><li>Proof of what works</li><li>A spotlight on what’s missing (aka your opportunity to shine)</li></ul><p>By seeing where other brands are showing up, and where they’re falling flat, we can carve out a space for Uptempo that’s bolder, smarter, and more human.</p><h3>Trends</h3><ul><li>Records EVERYWHERE. Stay away from this if you want to stand out.</li><li>A lot of black, and not always a lot of color variation or thought-out branding.</li><li>Many feel boring, cookie cutter or DIY.</li></ul><h3>Notes</h3><p>Uptempo can stand out by showing up as a personal brand that pops. You don’t need to shout louder. You just need to show up clearer, more consistently, and with a brand story people actually want to follow. And people already like you… so you’re already halfway there.</p>',
    }),
    makeBlock(s, 'collage', {
      // Competitor screenshots get added once uploads arrive; the tiles are labeled until then.
      tiles: [
        'Mike Staff Productions',
        'Michaels Entertainment',
        'T&M Ent',
        'Alpha Z Productions',
        'Party Down DJs',
        'Bash Entertainment',
        'DJ Crashers',
        'Bee Entertainment',
        'DJZU',
        'Elite Wedding Co.',
      ].map((label, i) => ({ id: `til_${i}`, assetId: null, label, wide: false, tall: false })),
      notes: [
        { id: 'nte_0', text: 'Michaels: nice symbology and movement. Not too cliché like the typical record.', x: 38, y: 13, w: 46 },
        { id: 'nte_1', text: 'Many logos look amateur / DIY, not polished.', x: 30, y: 40, w: 40 },
        { id: 'nte_2', text: 'Bash: nice branding, but logo formatting could be stronger. Yellow is eye-catching but overwhelming.', x: 50, y: 58, w: 46 },
      ],
      paletteGroupId: null,
    }),
  ]);
  const direction = (
    id: string,
    name: string,
    group: string,
    intro: string,
    reasons: string[],
    images: string[],
    notes: Array<[string, number, number]>,
  ) =>
    section(id, 'direction', 'Creative Direction', 'single', {}, (s) => [
      makeBlock(s, 'heading', { text: name, size: 'large' }),
      makeBlock(s, 'text', { text: intro }),
      makeBlock(s, 'cards', { style: 'rows', items: rows(['Themes', 'Typography', 'Colors', 'Illustrations'].map((t, i) => [t, `<p>${reasons[i]}</p>`] as [string, string])) }),
      makeBlock(s, 'collage', {
        tiles: images.map((assetId, i) => ({ id: `til_${i}`, assetId, label: '', wide: false, tall: i === 0 })),
        notes: notes.map(([text, x, y], i) => ({ id: `nte_${i}`, text, x, y, w: 46 })),
        paletteGroupId: group,
      }),
    ]);
  direction(
    'sec_bite_dir_1',
    'Electric Slide',
    DIR.electric,
    '<p>This visual direction is built to reflect Uptempo’s safe, comforting, yet fun vibe that is attractive to couples looking for a stress-free night, while helping it stand out in a category where competitors all look the same and aren’t quite on your level.</p><p>We’re leaning into soothing cool tones, and patterns that feel classy and elevated, to create a brand experience that feels calm, confident, and in control, but still a fun time.</p>',
    [
      'Sound waves, knobs, simple florals or geometric patterns all come together in a way that feels authentically you. Feels safe and reliable, but still fun.',
      'On theme, modern, looks fun. Recognizable as a sound bite, but not as on the nose as a record.',
      'Cool tones feel comforting. Navy blue feels trustworthy and steady, while electric colors and sharp contrasts bring energy and excitement.',
      'Keeping assets and patterns rounded makes the brand feel safe and soothing.',
    ],
    [A.pattern, A.mood1, A.mood2, A.signage, A.cards],
    [['Rounded patterns keep it feeling safe and soothing.', 8, 54]],
  );
  direction(
    'sec_bite_dir_2',
    'Techno Party',
    DIR.techno,
    '<p>This visual direction is built to reflect Uptempo’s fun party vibes your clients are looking for, while helping it stand out in a category where many competitors play it safe and generic.</p><p>We’re leaning into fun and funky colors that are bright and exciting yet flow nicely together, to create a brand experience that feels friendly, approachable, and easygoing.</p>',
    [
      'Fun and funky colors and patterns come together to form a party vibes brand that sparks excitement.',
      'Typography is strong and bold. Paired with rounded shapes, it makes the type feel friendlier and less imposing.',
      'The cool electric tones feel like classic DJ vibes. High contrast means your message will show up wherever it is.',
      'Focus more on the artistic, creative side with cymatics art, and unexpected shapes and typography.',
    ],
    [A.social, A.signage, A.cards, A.mood2, A.pattern],
    [['High contrast means your message shows up wherever it is.', 44, 8]],
  );
  section('sec_bite_compare', 'compare', 'Compare the Directions', 'single', {}, (s) => [
    makeBlock(s, 'heading', { text: 'Which direction feels like you?', size: 'large', showEyebrow: false }),
    makeBlock(s, 'compare', {
      intro: 'Both directions are built from the same strategy. They just bring it to life differently.',
      bestFor: {
        sec_bite_dir_1: 'you want couples to feel calm, confident and in control from the first look.',
        sec_bite_dir_2: 'you want to lead with fun, friendly, easygoing party energy.',
      },
    }),
  ]);
  section('sec_bite_packages', 'packages', 'Let’s Make It Happen', 'single', {}, (s) => [
    makeBlock(s, 'heading', { text: 'Let’s make it happen', size: 'large', showEyebrow: false }),
    makeBlock(s, 'packages', structuredClone(DEFAULT_PACKAGES)),
  ]);
  section('sec_bite_testimonials', 'testimonials', 'Testimonials', 'single', {}, (s) => [makeBlock(s, 'studioPage', { page: 'testimonials' })]);
  section('sec_bite_closing', 'closing', 'Let’s Talk', 'full', {}, (s) => [makeBlock(s, 'studioPage', { page: 'closing' })]);

  return {
    schemaVersion: 1,
    studios: [{ id: STUDIO_ID, name: 'Brand Storey Studio', slug: 'brand-storey-studio', createdAt: T }],
    brands: [
      {
        id: BRAND,
        studioId: STUDIO_ID,
        name: 'Uptempo Entertainment',
        slug: 'uptempo-entertainment',
        description: 'Wedding and event entertainment. Pilot brand for the guide builder.',
        industry: 'Wedding & Event Entertainment',
        thumbnailAssetId: A.mark,
        status: 'draft',
        isDemo: true,
        // Strategy from Uptempo's Bite Guide (Brand Storey Studio, 4-23-26).
        strategy: {
          story:
            '<p>Uptempo Entertainment is more than just a DJ service… it’s an experience designed around one of the most important days in a couple’s life.</p>' +
            '<p>Built from a genuine passion for music and entertainment, the brand transforms what could feel stressful or uncertain into a smooth, fully handled experience, so couples can relax and actually enjoy their night. Everything about Uptempo is designed to keep events running seamlessly, feeling effortless, and remembered for the right reasons.</p>' +
            '<p>You’ve already built a strong foundation. Now it’s time to align your visuals, messaging, and strategy with the level of experience you deliver, so you can confidently step into DJing and content creation full-time.</p>',
          audience:
            '<h3>Primary audience</h3><p><strong>Weddings / couples who:</strong></p><ul><li>Want a fun, smooth, well-run wedding</li><li>Trust their vendors and don’t want to micromanage</li><li>Care about guest experience and overall vibe</li></ul><p><strong>They’re looking for:</strong></p><ul><li>A DJ who can take the lead</li><li>Someone reliable, organized, and easy to work with</li><li>A night that flows naturally without stress or awkward moments</li></ul>' +
            '<h3>Secondary audience</h3><p>A market you’ll attract anyway. You don’t need to market directly to them: bars or parties, corporate events, fitness classes, school events or graduation parties.</p>',
          positioning:
            '<p>Uptempo Entertainment is a detail-oriented wedding DJ <em>experience</em> for couples who want a stress-free day and a DJ they can trust to run the flow and bring the right energy at the right time.</p>' +
            '<p>You’re the DJ who runs the event so well, your clients don’t have to think about it. You’re not just the “party bro DJ”. You’re the trusted professional who delivers a great time. YOU set the tone for the whole event.</p>',
          keywords: 'Detail-oriented\nReliable\nEffortless\nEnergetic\nMaster mixer\nFun\nFloral shirt guy\nConfident\n“I’ve got it handled” energy\nIntuitive\nSafe\nComfortable',
          personality: 'Organized & detail-oriented\nCalm, confident, and in control\nFriendly, approachable, and easygoing\nIntuitive: reading the room and the mood',
          person:
            '<p>You’re the one making sure everything runs smoothly… while still getting people up and enjoying themselves.</p><p>If your brand were a person, they would be the cool, confident, chill guy at the wedding making sure everyone is having a good time. The perfect host.</p>',
          voice:
            '<p><strong>How you communicate:</strong></p><ul><li>Straightforward and clear</li><li>Reassuring and knowledgeable</li><li>Friendly without trying too hard</li><li>Light humor or sarcasm in the right moments</li></ul>' +
            '<p>You’re not selling hype… that’s not who you are. You’re focused on building trust. When people trust you, you inspire more confidence and people will pay more for your services.</p>',
          signature: 'You don’t have to worry about how the night is going to go. I’ve got it handled.',
        },
        pillars: [
          { id: 'plr_up_1', title: 'Stress-free experience', description: 'Your clients don’t have to manage the music, timeline, or flow.' },
          { id: 'plr_up_2', title: 'Easy to work with', description: 'Clear communication. No friction. No guesswork.' },
          { id: 'plr_up_3', title: 'Confident execution', description: 'You read the room, adapt, and keep things moving.' },
          { id: 'plr_up_4', title: 'Detail-driven', description: 'The small things are handled, so the big moments feel right and special.' },
        ],
        createdAt: T,
        updatedAt: T,
      },
    ],
    brandColorGroups: [
      { id: G.core, brandId: BRAND, name: 'Core Palette', description: '', position: 0, isMain: true },
      { id: G.supporting, brandId: BRAND, name: 'Supporting Colors', description: '', position: 1 },
      { id: DIR.electric, brandId: BRAND, name: 'Electric Slide palette', description: 'Proposed in the Bite Guide.', position: 2, biteOnly: true },
      { id: DIR.techno, brandId: BRAND, name: 'Techno Party palette', description: 'Proposed in the Bite Guide.', position: 3, biteOnly: true },
    ],
    brandColors: colors,
    brandTypefaces: typefaces,
    brandAssets: assets,
    guides: [
      {
        id: GUIDE,
        brandId: BRAND,
        title: 'Uptempo Brand Guidelines',
        theme: {
          headingTypefaceId: F.heading,
          bodyTypefaceId: F.body,
          backgroundColorId: null,
          accentColorId: C.teal,
          corners: 'soft',
          nav: 'sidebar',
          headingScale: 'balanced',
        },
        createdAt: T,
        updatedAt: T,
      },
      {
        id: GUIDE_BITE,
        brandId: BRAND,
        kind: 'bite',
        title: 'Uptempo Bite Guide',
        theme: {
          headingTypefaceId: F.heading,
          bodyTypefaceId: F.body,
          backgroundColorId: null,
          accentColorId: C.teal,
          corners: 'soft',
          nav: 'sidebar',
          headingScale: 'balanced',
          showNotes: false,
        },
        createdAt: T,
        updatedAt: T,
      },
    ],
    guideSections: sections,
    contentBlocks: blocks,
    guidePublications: [],
    shareLinks: [],
  };
}
