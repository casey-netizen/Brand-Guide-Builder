/**
 * The brand card's look (Dashboard tiles) and the Brand Guide's link preview, from one recipe:
 * the main Brand Guide color, the primary logo's main preview centered, and the palette as a
 * strip along the bottom. Black with no logo until the brand has Brand Guide colors.
 */
import { assetUrl, isPreviewable, uploadOrderVariants } from './assets';
import type { BrandAsset } from './model/types';
import type { BrandBundle } from './store/selectors';
import { isDark } from './utils';

export interface BrandCardArt {
  branded: boolean;
  background: string;
  logo: BrandAsset | undefined;
  logoUrl: string | null;
  strip: string[];
}

/** The logo version that reads on a background (white versions on dark, full color on light). */
export function pickVariant(variants: string[], onDark: boolean): string | undefined {
  const light = variants.find((v) => /white|reversed|knockout|light/i.test(v));
  const color = variants.find((v) => /full.?colou?r|colou?r/i.test(v));
  return onDark ? (light ?? color ?? variants[0]) : (color ?? variants.find((v) => v !== light) ?? variants[0]);
}

export function brandCardArt(bundle: Pick<BrandBundle, 'brand' | 'colors' | 'colorGroups' | 'assets'>): BrandCardArt {
  const { brand, colors, colorGroups, assets } = bundle;
  const guideGroups = colorGroups.filter((g) => !g.biteOnly);
  const guideColors = colors.filter((c) => guideGroups.some((g) => g.id === c.groupId));
  const branded = guideColors.length > 0;
  const mainGroup = guideGroups.find((g) => g.isMain) ?? guideGroups.find((g) => guideColors.some((c) => c.groupId === g.id));
  const main = guideColors.find((c) => c.groupId === mainGroup?.id) ?? guideColors[0];
  const background = branded ? main.hex : '#111111';
  const logo =
    assets.find((a) => a.category === 'primary-logos' && isPreviewable(a)) ??
    assets.find((a) => a.id === brand.thumbnailAssetId && isPreviewable(a));
  // The logo's main preview (chosen in Assets); otherwise the version that reads on the background.
  const variants = logo ? uploadOrderVariants(logo) : [];
  const variant = logo ? (logo.coverVariant && variants.includes(logo.coverVariant) ? logo.coverVariant : pickVariant(variants, isDark(background))) : undefined;
  return {
    branded,
    background,
    logo,
    logoUrl: branded && logo ? assetUrl(logo, variant) : null,
    strip: branded && guideColors.length > 1 ? guideColors.map((c) => c.hex) : [],
  };
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** The Brand Guide's link preview (1200 × 630, the size link previews use), drawn like the brand card. */
export async function drawBrandPreview(bundle: Pick<BrandBundle, 'brand' | 'colors' | 'colorGroups' | 'assets'>): Promise<Blob | null> {
  const art = brandCardArt(bundle);
  const W = 1200;
  const H = 630;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = art.background;
  ctx.fillRect(0, 0, W, H);
  const img = art.logoUrl ? await loadImage(art.logoUrl) : null;
  if (img && img.naturalWidth && img.naturalHeight) {
    // Like the card, a little larger: link previews are shown small.
    const scale = Math.min((W * 0.42) / img.naturalWidth, (H * 0.62) / img.naturalHeight);
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  } else {
    ctx.fillStyle = isDark(art.background) ? '#FFFFFF' : '#111111';
    ctx.font = '600 120px Raleway, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(bundle.brand.name.slice(0, 1).toUpperCase(), W / 2, H / 2);
  }
  if (art.strip.length) {
    const sh = 18;
    const sw = W / art.strip.length;
    art.strip.forEach((hex, i) => {
      ctx.fillStyle = hex;
      ctx.fillRect(Math.floor(i * sw), H - sh, Math.ceil(sw), sh);
    });
  }
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
}
