'use client';
/**
 * Turning dropped files into library items.
 *
 * Files are grouped by name, so "Uptempo Primary Logo.svg",
 * "Uptempo Primary Logo.png" and "Uptempo Primary Logo White.png" become one
 * item ("Uptempo Primary Logo") with two color versions (Full Color, White) and
 * their formats. Vector files (SVG, EPS, AI, PDF) go in a "Vector Files"
 * subfolder of the download, the way the studio's Drive folders are laid out.
 * Everything can be renamed afterwards.
 */
import { imageSize, optimizePhoto, uploadBlob, guessType, storedUrl } from './cloud/files';
import type { AssetCategory, AssetFile, PreviewBackground } from './model/types';
import { createId } from './utils';

const VARIANT_WORDS: [RegExp, string][] = [
  [/\bfull[ -]?colou?r\b/i, 'Full Color'],
  [/\b(one|1|single)[ -]?colou?r\b/i, 'One Color'],
  [/\b(reversed?|knock[ -]?out)\b/i, 'Reversed'],
  [/\bwhite\b/i, 'White'],
  [/\bblack\b/i, 'Black'],
  [/\b(mono(chrome)?)\b/i, 'Monochrome'],
  [/\bgr[ae]yscale\b/i, 'Grayscale'],
  [/\bdark\b/i, 'Dark'],
  [/\blight\b/i, 'Light'],
];

const VECTOR = /\.(svg|eps|ai|pdf)$/i;

export const CATEGORY_FOLDERS: Record<AssetCategory, string> = {
  'primary-logos': 'Logos/Primary Logos',
  'secondary-logos': 'Logos/Secondary Logos',
  'brand-marks': 'Logos/Brand Marks',
  icons: 'Icons',
  typography: 'Typography',
  illustrations: 'Illustrations',
  'patterns-textures': 'Patterns',
  photography: 'Imagery',
  'social-media': 'Social Media',
  packaging: 'Packaging',
  print: 'Print',
  other: 'Other',
};

export function splitName(fileName: string): { item: string; variant: string } {
  let base = fileName.replace(/\.[a-z0-9]+$/i, '').replace(/[_]+/g, ' ');
  let variant = 'Full Color';
  for (const [re, label] of VARIANT_WORDS) {
    if (re.test(base)) {
      variant = label;
      base = base.replace(re, ' ');
      break;
    }
  }
  const item = base.replace(/\s+-\s*$/, '').replace(/\s{2,}/g, ' ').replace(/^[\s-]+|[\s-]+$/g, '').trim();
  return { item: item || fileName, variant };
}

function backgroundFor(variant: string): PreviewBackground {
  return /white|reversed/i.test(variant) ? 'dark' : 'light';
}

async function toAssetFile(file: File, folder: string, variant: string): Promise<AssetFile> {
  const stored = await uploadBlob(file, file.name);
  const size = await imageSize(file);
  return {
    id: createId('fil'),
    variant,
    fileName: file.name,
    mimeType: file.type || guessType(file.name),
    bytes: file.size,
    width: size?.width ?? null,
    height: size?.height ?? null,
    path: `${folder}/${VECTOR.test(file.name) ? 'Vector Files/' : ''}${file.name}`,
    background: backgroundFor(variant),
    source: { kind: 'upload' },
    stored,
  };
}

export interface UploadProgress {
  done: number;
  total: number;
}

/** Upload files and group them into new library items (not yet saved: pass to addAssets). */
export async function uploadAsItems(
  files: File[],
  category: AssetCategory,
  onProgress?: (p: UploadProgress) => void,
): Promise<{ name: string; category: AssetCategory; folder: string; published: boolean; files: AssetFile[] }[]> {
  const folder = CATEGORY_FOLDERS[category];
  const groups = new Map<string, AssetFile[]>();
  let done = 0;
  onProgress?.({ done, total: files.length });
  for (const file of files) {
    const { item, variant } = splitName(file.name);
    const af = await toAssetFile(file, folder, variant);
    groups.set(item, [...(groups.get(item) ?? []), af]);
    onProgress?.({ done: ++done, total: files.length });
  }
  return Array.from(groups, ([name, list]) => ({ name, category, folder, published: true, files: list }));
}

/** Upload more versions or formats of an existing item. */
export async function uploadVersions(files: File[], folder: string, onProgress?: (p: UploadProgress) => void): Promise<AssetFile[]> {
  const out: AssetFile[] = [];
  onProgress?.({ done: 0, total: files.length });
  for (const file of files) {
    out.push(await toAssetFile(file, folder, splitName(file.name).variant));
    onProgress?.({ done: out.length, total: files.length });
  }
  return out;
}

/**
 * Moodboard and competitor images for collages: optimized for screen and print,
 * kept out of the client's downloads (hidden library items).
 */
export async function uploadCollageImages(
  files: File[],
  folder: string,
  onProgress?: (p: UploadProgress) => void,
): Promise<{ name: string; category: AssetCategory; folder: string; published: boolean; files: AssetFile[] }[]> {
  const out = [];
  onProgress?.({ done: 0, total: files.length });
  for (const file of files) {
    const photo = await optimizePhoto(file);
    const stored = await uploadBlob(photo.blob, photo.name);
    const name = file.name.replace(/\.[a-z0-9]+$/i, '');
    out.push({
      name,
      category: 'photography' as AssetCategory,
      folder,
      published: false,
      files: [
        {
          id: createId('fil'),
          variant: 'Full Color',
          fileName: photo.name,
          mimeType: photo.blob.type || guessType(photo.name),
          bytes: photo.blob.size,
          width: photo.width || null,
          height: photo.height || null,
          path: `${folder}/${photo.name}`,
          background: 'light' as PreviewBackground,
          source: { kind: 'upload' as const },
          stored,
        },
      ],
    });
    onProgress?.({ done: out.length, total: files.length });
  }
  return out;
}

/** A single photo (e.g. a testimonial), optimized. Returns its address. */
export async function uploadPhoto(file: File): Promise<string> {
  const photo = await optimizePhoto(file);
  const stored = await uploadBlob(photo.blob, photo.name);
  return storedUrl(stored.path);
}
