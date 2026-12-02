/**
 * Studio-wide defaults: Bite Guide page templates, packages and the "Why this matters" notes.
 * Casey edits these once in Settings; every guide uses them. The text below is the starting point,
 * taken from Brand Storey Studio's Bite Guide.
 */
import type { BiteTemplates, NoteTopic, PackagesBlockData, SectionType, Studio, TestimonialsTemplate } from './types';

export const DEFAULT_PACKAGES: PackagesBlockData = {
  aside:
    '<p>Want to put this guide to work? Here’s what I recommend based on your goals, audience, and competitive landscape.</p><p><strong>Annual fees paid separately:</strong></p><ul><li>Website: up to $350</li><li>Review Management: $60–$132</li><li>Google Workspace: $84–$168</li><li>Payment processing fees: vary by platform</li></ul>',
  note: 'Prices are valid for 90 days and are subject to change thereafter.',
  packages: [
    {
      id: 'pkg_foundation',
      name: 'Foundation',
      price: '$3,500',
      subtitle: '1 Day Intensive',
      summary: 'Get the look, feel, and online presence to match the level of experience you already deliver.',
      includes:
        '<p><strong>Includes:</strong></p><ul><li><strong>Full Brand Identity</strong> (logo variations, colors, typography, visual direction so you always know how to use your new branding)</li><li><strong>Website Redesign</strong> (strategy, layout, mobile optimization so that you can convert more leads, and SEO so you can be found in search)</li></ul>',
    },
    {
      id: 'pkg_full',
      name: 'Full Brand System',
      price: '$6,500',
      subtitle: '2 Day Intensive',
      summary: 'Turn your brand into a fully operating system that builds trust, saves time, and supports consistent growth.',
      includes:
        '<p><strong>Includes everything in the previous package, plus:</strong></p><ul><li><strong>Client Portal Branding</strong> with drip email campaign design so your client experience is polished</li><li><strong>Vendor Directory Setup</strong> on portal so that you can maximize your network</li><li><strong>Google Workspace Setup</strong> (email + calendar system) so you look like the legit professional you are</li><li><strong>Payment &amp; Invoicing Setup</strong> so you don’t have to chase down your money</li><li><strong>Review Management System</strong> so you can stay relevant and convert more leads</li><li><strong>Client Presentation</strong> so you can convert more leads</li><li><strong>Print Materials</strong>: business cards, referral cards, QR code signage, branded photo booth signage, vendor leave-behind card</li><li><strong>Controller &amp; van wrap</strong> so all your equipment looks the part</li><li><strong>Trade show booth design</strong>: backdrop, tablecloth, and feather flag design</li></ul>',
    },
  ],
  highlightId: 'pkg_full',
  highlightLabel: 'Most popular',
};

/** No testimonials until real ones are added in Settings; the page stays out of client guides until then. */
export const DEFAULT_TESTIMONIALS: TestimonialsTemplate = {
  title: 'Kind words from clients',
  intro: '',
  image: '',
  items: [
    {
      id: 'tst_downriver',
      quote:
        'I don’t even know where to begin with how impressed I am with Casey and her work. She completely brought our vision to life with our rebrand. From logos and slogans to our website, packaging, and box designs… everything looks stunning and professional thanks to her talent.\n\n' +
        'Whether you’re just launching your business or have been around for 20 years like us, Casey can help you. She’s incredibly detail-oriented, easy to communicate with, and always brings fresh ideas to the table. Her creative input elevated every aspect of our brand.\n\n' +
        'Thanks to her designs (and our amazing products, of course), we’ve opened the doors to over 75 new accounts. You could have the world’s greatest product, but if your packaging doesn’t stand out, no one will notice. Casey made sure we got noticed and we’re so grateful for that!!\n\n' +
        'I’d choose Casey every single time. If you’re even thinking about getting help with your brand, this is your sign. Work with her. You won’t regret it.',
      name: 'Karina H.',
      business: 'Downriver Chip Co.',
      image: '/studio-assets/case-downriver.webp',
      imageSide: 'left',
      highlights: ['249 stores in 3 states', '75+ new accounts', 'A year of shelf space at Westborn Market', 'Built in a 1-day intensive'],
      link: 'https://www.brandstoreystudio.com/portfolio/downriver-chip-co',
    },
  ],
};

export const DEFAULT_BITE_TEMPLATES: BiteTemplates = {
  intro: {
    title: 'What it means to build a brand with bite',
    body:
      '<p>A brand with bite isn’t just about looking cool or being edgy… though that can be part of it.</p><p><strong>It’s about owning your space.</strong></p><p>It’s about knowing exactly what you bring to the table and showing up with the confidence to back it up. No blending in. No second guessing. No watering things down to fit in with everyone else in your industry.</p><p>A strong brand gives you something to stand on. It creates consistency, builds trust, and makes it clear why someone should choose you over anyone else.</p><p>When your brand is dialed in, you don’t have to convince people. You just have to show up.</p>' +
      '<h3>Why this matters</h3><p>Your brand isn’t just how things look… it’s how your business is experienced.</p><p><strong>It’s the difference between:</strong></p><ul><li>being another option</li><li>and being the obvious choice</li></ul><p><strong>A clear, intentional brand helps you:</strong></p><ul><li>attract the right clients</li><li>build trust faster</li><li>charge with confidence</li><li>and grow without constantly chasing your next opportunity</li></ul>' +
      '<h3>What this guide is designed to do</h3><p>This guide is here to connect the dots between where your brand is now and where it has the potential to go.</p><p><strong>Inside, you’ll find clear direction on how to:</strong></p><ul><li>strengthen your brand presence</li><li>refine your client experience</li><li>and build a system that supports long-term growth</li></ul><p>This isn’t about adding more… it’s about making what you already have work better.</p>',
  },
  closing: {
    title: 'Let’s do this thing!',
    body: '<p>I look forward to discussing this guide with you soon!</p>',
    signature: 'Casey Carter',
    contact: 'brandstoreystudio.com\ninfo@brandstoreystudio.com\n313.306.6007',
  },
  packages: DEFAULT_PACKAGES,
};

export function biteTemplates(studio: Studio | undefined): BiteTemplates & { testimonials: TestimonialsTemplate } {
  const t = studio?.biteTemplates;
  return {
    intro: t?.intro ?? DEFAULT_BITE_TEMPLATES.intro,
    closing: t?.closing ?? DEFAULT_BITE_TEMPLATES.closing,
    testimonials: t?.testimonials ?? DEFAULT_TESTIMONIALS,
    packages: t?.packages ?? DEFAULT_BITE_TEMPLATES.packages,
  };
}

/* ------------------------------ Why notes ------------------------------ */

export const NOTE_LABELS: Record<NoteTopic, string> = {
  colorCodes: 'What the color codes mean',
  pairings: 'Why contrast matters',
  fonts: 'Why fonts matter',
  typeScale: 'How to use the text styles',
  logoFiles: 'Which logo file to use',
  logoRules: 'Why logo rules matter',
  voice: 'Why your voice matters',
  pillars: 'How to use your brand pillars',
  journey: 'How to use the client journey',
};

export const DEFAULT_NOTES: Record<NoteTopic, string> = {
  colorCodes:
    'HEX and RGB are for screens: websites, social posts and emails. CMYK is for anything printed. Pantone (PMS) matches a printer’s ink exactly: coated (C) for glossy paper, uncoated (U) for matte. Use the code that matches where your design will live, and your colors will look the same everywhere.',
  pairings:
    'Text needs enough contrast with its background to be read comfortably, on a phone in the sun or by someone with low vision. These pairings meet accessibility (ADA) guidelines, so you never have to guess which colors work together.',
  fonts:
    'Using the same fonts everywhere is one of the quickest ways to look consistent and professional. Free Google fonts can be used anywhere. Commercial fonts are licensed, so anyone designing for your brand may need their own licence.',
  typeScale:
    'A consistent set of text sizes makes everything you create feel organized and easy to read. Use these as your starting sizes, and keep the relationship between headlines, subheads and body copy the same.',
  logoFiles:
    'SVG files are for designers and printers: they scale to any size without getting blurry. PNG files are for everyday use: websites, social media and documents. Pick the color version that stands out best against its background.',
  logoRules:
    'Clear space keeps your logo from feeling crowded, and minimum sizes keep it readable. Following these rules is what makes your logo look intentional everywhere it appears.',
  voice:
    'Sounding the same in emails, captions and on your website builds trust the same way a consistent look does. When in doubt, read your words out loud and ask: does this sound like us?',
  pillars:
    'Your pillars are the few things you want people to remember about you. Come back to them whenever you write a bio, a post, a proposal or a pitch.',
  journey:
    'Every stage is a chance to show what working with you feels like. Use it to decide what to say, when to say it, and how to follow up.',
};

export function noteText(studio: Studio | undefined, topic: NoteTopic): string {
  const own = studio?.notes?.[topic];
  return own && own.trim() ? own : DEFAULT_NOTES[topic];
}

/* ---------------------------- Section groups ---------------------------- */

export const BITE_SECTION_TYPES: SectionType[] = [
  'biteCover',
  'intro',
  'contents',
  'current',
  'core',
  'journey',
  'systems',
  'growth',
  'competitors',
  'direction',
  'compare',
  'packages',
  'testimonials',
  'closing',
  'custom',
];

export const BRAND_SECTION_TYPES: SectionType[] = [
  'cover',
  'chapter',
  'story',
  'core',
  'logos',
  'colors',
  'typography',
  'icons',
  'imagery',
  'applications',
  'journey',
  'assets',
  'custom',
];

/** Sections a "Your Brand Bite" chapter groups in the Brand Guide menu: the foundation from the Bite Guide. */
export const BRAND_BITE_TYPES = new Set<SectionType>(['story', 'core', 'journey']);

export const BRAND_BITE_INTRO =
  'The foundation we built together in your Bite Guide: where you’re headed, who you’re for, how you sound and what you stand for. Everything else in this guide grows from here.';

/** Bite Guide pages with the studio's dark, textured background. */
export const BITE_DARK_TYPES = new Set<SectionType>(['biteCover', 'intro', 'closing']);

/** Brand Storey Studio's look for Bite Guides. Grunge and Expert are the studio's own fonts (in /public/studio-fonts); Raleway is its body font. */
export const BITE_THEME = {
  /** Text and rules on the white pages: black and white, so clients can picture their own branding (and it saves ink). */
  ink: '#111111',
  // The Brand Storey Studio design system's colors, used on the cover, Brand With Bite and closing pages.
  night: '#12102C',
  electric: '#16039D',
  cyan: '#50D8D7',
  pink: '#F6828C',
  paper: '#FFFFFF',
  headingFont: '"Raleway", "Helvetica Neue", Arial, sans-serif',
  bodyFont: '"Raleway", "Helvetica Neue", Arial, sans-serif',
  brushFont: '"BSS Grunge", "Raleway", sans-serif',
  scriptFont: '"BSS Expert 2", "BSS Expert", "Brush Script MT", cursive',
  googleFonts: 'https://fonts.googleapis.com/css2?family=Raleway:ital,wght@0,400;0,600;0,700;0,800;1,400&display=swap',
} as const;
