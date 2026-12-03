import { publicUrl } from '@/lib/platform';
/**
 * Where client guides live. Kept in one place so a domain change is a settings
 * change, not a code hunt. In Phase 2 this comes from the hosting environment
 * (NEXT_PUBLIC_GUIDE_HOST), so switching domains needs no code change at all.
 */
// Written out in full so Next.js can fill it in at build time.
export const GUIDE_HOST = process.env.NEXT_PUBLIC_GUIDE_HOST || 'brands.brandstoreystudio.com';

/** First parts of an address that belong to the app, so a brand can't use them as its link name. */
export const RESERVED_LINK_NAMES = new Set(['studio', 'b', 'api', 'f', 'assets', 'demo-assets', 'studio-assets', 'studio-fonts', 'favicon-ico', 'robots-txt']);

/** Used only until a studio name is saved in Settings. */
export const DEFAULT_STUDIO_NAME = 'Brand Storey Studio';

/**
 * Turn what someone typed ("brandstoreystudio.com", "https://…") into a safe link,
 * or null if it isn't a usable web address.
 */
export function websiteUrl(input: string | undefined | null): string | null {
  const raw = (input ?? '').trim();
  if (!raw) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (!url.hostname.includes('.')) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** "https://www.example.com/" → "example.com" for display. */
export function displayHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/**
 * The studio's own logo files (in /public/studio-assets/logos). They're shown
 * only while the studio name in Settings still matches `name`, so a rename never
 * leaves the old logo on new guides; the name is set in type until new logo
 * files replace these.
 */
export const STUDIO_LOGO = {
  name: 'Brand Storey Studio',
  /** Used for "Prepared by …" and logo links until a website is saved in Settings. */
  website: 'https://brandstoreystudio.com/',
  /** Where a client asks for a guide's password ("Forgot the password?"). */
  email: 'info@brandstoreystudio.com',
  onDark: { horizontal: '/studio-assets/logos/horizontal-white-coral.webp', vertical: '/studio-assets/logos/vertical-white-coral.webp' },
  onLight: { horizontal: '/studio-assets/logos/horizontal-midnight-coral.webp', vertical: '/studio-assets/logos/vertical-midnight-coral.webp' },
} as const;

/** The studio's website: the one saved in Settings, or Brand Storey Studio's own while the name matches. */
export function studioWebsite(studioName: string, saved: string | undefined | null): string | null {
  return websiteUrl(saved) ?? (studioName.trim().toLowerCase() === STUDIO_LOGO.name.toLowerCase() ? STUDIO_LOGO.website : null);
}

export function studioLogo(studioName: string, on: 'onDark' | 'onLight', shape: 'horizontal' | 'vertical'): string | null {
  return studioName.trim().toLowerCase() === STUDIO_LOGO.name.toLowerCase() ? publicUrl(STUDIO_LOGO[on][shape]) : null;
}
