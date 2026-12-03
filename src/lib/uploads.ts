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
import { categoryFromPath, itemKey, sharedStart, splitName } from './naming';
export { splitName } from './naming';

const VECTOR = /\.(svg|eps|ai|pdf)$/i;

export { CATEGORY_FOLDERS } from './naming';
import { CATEGORY_FOLDERS } from './naming';

/** Planned upload: which files become which item, before anything is sent. */
export interface PlannedItem {
  key: string;
  name: string;
  files: { file: File; variant: string; relPath: string }[];
  /** Where its folder (or name) says it belongs; null when nothing says. */
  category: AssetCategory | null;
}

/** Group a batch of files (optionally picked as a folder) into items with versions. */
export function planUpload(files: File[], colorWords?: ReadonlySet<string>): PlannedItem[] {
  const named = files.filter((f) => !/^\./.test(f.name) && !/\.(ds_store|ini|db)$/i.test(f.name));
  const protect = sharedStart(named.map((f) => f.name.replace(/\.[a-z0-9]+$/i, '').replace(/_/g, ' ')));
  const groups = new Map<string, PlannedItem>();
  for (const file of named) {
    const { item, variant } = splitName(file.name, protect, colorWords);
    const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const category = categoryFromPath(relPath);
    // Same name in different categories (e.g. "Logo" under Primary and Secondary) stays two items.
    const key = `${category ?? ''}|${itemKey(item)}`;
    const g = groups.get(key) ?? { key, name: item, files: [], category };
    // Of the spellings seen ("HayahPrimary" vs "Hayah Primary"), keep the one with spaces.
    if (item.split(' ').length > g.name.split(' ').length) g.name = item;
    g.files.push({ file, variant, relPath });
    groups.set(key, g);
  }
  return Array.from(groups.values());
}

/** Upload a reviewed plan. Returns new library items (pass to addAssets). */
export async function uploadPlan(
  plan: PlannedItem[],
  /** One category for everything, or each item's own. */
  category: AssetCategory | ((item: PlannedItem) => AssetCategory),
  onProgress?: (p: UploadProgress) => void,
): Promise<{ name: string; category: AssetCategory; folder: string; published: boolean; files: AssetFile[] }[]> {
  const total = plan.reduce((n, g) => n + g.files.length, 0);
  let done = 0;
  onProgress?.({ done, total });
  const out = [];
  for (const g of plan) {
    const itemCategory = typeof category === 'function' ? category(g) : category;
    const folder = CATEGORY_FOLDERS[itemCategory];
    const files: AssetFile[] = [];
    for (const f of g.files) {
      files.push(await toAssetFile(f.file, folder, f.variant));
      onProgress?.({ done: ++done, total });
    }
    out.push({ name: g.name, category: itemCategory, folder, published: true, files });
  }
  return out;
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

/** Upload more versions or formats of an existing item. */
export async function uploadVersions(
  files: File[],
  folder: string,
  onProgress?: (p: UploadProgress) => void,
  colorWords?: ReadonlySet<string>,
): Promise<AssetFile[]> {
  const out: AssetFile[] = [];
  onProgress?.({ done: 0, total: files.length });
  for (const file of files) {
    out.push(await toAssetFile(file, folder, splitName(file.name, 0, colorWords).variant));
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
