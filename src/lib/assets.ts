import type { AssetFile, BrandAsset, PreviewBackground } from './model/types';
import { publicUrl } from '@/lib/platform';
import { storedUrl } from '@/lib/cloud/files';

/**
 * URL for showing/downloading a file.
 * Demo files are bundled in /public; uploads live in online storage (see lib/cloud/files.ts).
 */
export function fileUrl(file: AssetFile): string {
  switch (file.stored.kind) {
    case 'bundled':
      return publicUrl(file.stored.url);
    case 'storage':
      return storedUrl(file.stored.path);
  }
}

const PREVIEW_ORDER = ['image/svg+xml', 'image/png', 'image/webp', 'image/jpeg', 'image/gif'];

export function isPreviewableFile(file: AssetFile): boolean {
  return PREVIEW_ORDER.includes(file.mimeType);
}

/** Color versions in the order they were added. */
/** An item's color versions, A-Z (the order every list and picker shows them in). */
export function variantsOf(asset: BrandAsset): string[] {
  return uploadOrderVariants(asset).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true }));
}

/** Color versions in the order they were uploaded. */
export function uploadOrderVariants(asset: BrandAsset): string[] {
  return Array.from(new Set(asset.files.map((f) => f.variant)));
}

/** The version shown when none is picked: the main preview chosen in Assets, else the first uploaded. */
export function defaultVariant(asset: BrandAsset): string {
  const all = uploadOrderVariants(asset);
  return asset.coverVariant && all.includes(asset.coverVariant) ? asset.coverVariant : (all[0] ?? '');
}

/** Best file to show for a variant (SVG first, then PNG, then others). */
export function previewFile(asset: BrandAsset, variant?: string): AssetFile | undefined {
  const pick = variant ?? asset.coverVariant;
  const pool = pick ? asset.files.filter((f) => f.variant === pick) : asset.files;
  const list = pool.length ? pool : asset.files;
  for (const type of PREVIEW_ORDER) {
    const hit = list.find((f) => f.mimeType === type);
    if (hit) return hit;
  }
  return undefined;
}

export function isPreviewable(asset: BrandAsset): boolean {
  return !!previewFile(asset);
}

/** URL of the asset's default preview image ('' if it has none). */
export function assetUrl(asset: BrandAsset, variant?: string): string {
  const f = previewFile(asset, variant);
  return f ? fileUrl(f) : '';
}

export function previewBackground(asset: BrandAsset, variant?: string): PreviewBackground {
  return previewFile(asset, variant)?.background ?? 'light';
}

export function formatOf(file: AssetFile): string {
  const m = /\.([a-z0-9]+)$/i.exec(file.fileName);
  const ext = m ? m[1].toUpperCase() : 'FILE';
  return ext === 'JPEG' ? 'JPG' : ext;
}

/** "SVG, PNG" — formats available for an asset. */
export function formatsOf(asset: BrandAsset): string[] {
  return Array.from(new Set(asset.files.map(formatOf)));
}

export function totalBytes(assets: BrandAsset[]): number {
  return assets.reduce((n, a) => n + a.files.reduce((m, f) => m + f.bytes, 0), 0);
}

export function fileCount(assets: BrandAsset[]): number {
  return assets.reduce((n, a) => n + a.files.length, 0);
}

/** Files of one variant, SVG before PNG. */
export function filesForVariant(asset: BrandAsset, variant: string): AssetFile[] {
  const order = (f: AssetFile) => {
    const i = ['SVG', 'PNG', 'PDF', 'JPG'].indexOf(formatOf(f));
    return i < 0 ? 99 : i;
  };
  return asset.files.filter((f) => f.variant === variant).sort((a, b) => order(a) - order(b));
}

/* ------------------------------ folder tree ------------------------------ */

export interface FolderNode {
  name: string;
  path: string;
  assets: BrandAsset[];
  children: FolderNode[];
}

/** Group assets into a nested folder tree using `asset.folder` ("Logos/Primary Logos"). */
/** Folders from the items' own folders, plus any empty ones made by hand (studio only). */
export function buildFolderTree(assets: BrandAsset[], emptyFolders: string[] = []): FolderNode {
  const root: FolderNode = { name: '', path: '', assets: [], children: [] };
  const nodeFor = (folder: string) => {
    const parts = folder.split('/').map((p) => p.trim()).filter(Boolean);
    let node = root;
    let path = '';
    for (const part of parts) {
      path = path ? `${path}/${part}` : part;
      let child = node.children.find((c) => c.name === part);
      if (!child) {
        child = { name: part, path, assets: [], children: [] };
        node.children.push(child);
      }
      node = child;
    }
    return node;
  };
  for (const a of assets) nodeFor(a.folder || 'Other').assets.push(a);
  for (const f of emptyFolders) nodeFor(f);
  return root;
}

/** tidy "Logos / Brand Marks /Tagline" into "Logos/Brand Marks/Tagline". */
export function cleanFolder(path: string): string {
  return path.split('/').map((p) => p.replace(/[\\:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean).join('/');
}

export function assetsInTree(node: FolderNode): BrandAsset[] {
  return [...node.assets, ...node.children.flatMap(assetsInTree)];
}
