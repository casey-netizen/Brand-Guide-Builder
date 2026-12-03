'use client';
/**
 * Uploading files to the studio's online storage (Cloudflare R2, through the
 * small server code in worker/). Only available when signed in online.
 *
 * Each file gets an address with a long random part, e.g.
 *   /f/s/<studio>/public/<random>/Uptempo Primary Logo.svg
 * Only places that should show or offer a file ever include that address.
 */
import { createId } from '../utils';
import type { StoredFile, StoredFileRef } from '../model/types';
import { getAccessToken, renewAfterRejection } from './auth';
import { cloudEnabled } from './config';
import { getStudioRowId } from '../store/store';

export const UPLOADS_AVAILABLE = cloudEnabled();
/** Shown on upload buttons when the app runs in browser-only mode (tests, demo). */
export const UPLOADS_OFF_REASON = 'Uploading needs the online version of the app (signed in).';
export const MAX_UPLOAD_BYTES = 95 * 1024 * 1024;

export type StorageFile = Extract<StoredFile, { kind: 'storage' }>;

function encodeKey(key: string) {
  return key.split('/').map(encodeURIComponent).join('/');
}

/** Set on a published guide's page, so a font licence it shares can be opened by the client. */
let publishedLink: string | null = null;
export function setPublishedLink(link: string | null) {
  publishedLink = link;
}

/** Address of a stored file. */
export function storedUrl(path: string): string {
  const url = `/f/${encodeKey(path)}`;
  return publishedLink && path.includes('/private/') ? `${url}?g=${encodeURIComponent(publishedLink)}` : url;
}

/** Address of an uploaded font or licence file ('' if it isn't stored online). */
export function storedFileUrl(ref: StoredFileRef): string {
  return ref.stored.kind === 'storage' ? storedUrl(ref.stored.path) : ref.stored.url;
}

function safeName(name: string) {
  const cleaned = name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').trim();
  return (cleaned || 'file').slice(0, 180);
}

function randomPart() {
  const a = new Uint8Array(16);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** A request to the app's server code, signed in. */
export async function call(path: string, init: RequestInit): Promise<Response> {
  const go = async (token: string) => fetch(path, { ...init, headers: { ...(init.headers as Record<string, string>), authorization: `Bearer ${token}` } });
  let token = await getAccessToken();
  if (!token) throw new Error('You’re signed out. Sign in again.');
  let res = await go(token);
  if (res.status === 401) {
    token = await renewAfterRejection();
    if (!token) throw new Error('You’re signed out. Sign in again.');
    res = await go(token);
  }
  return res;
}

export async function errorOf(res: Response, fallback: string) {
  try {
    const j = await res.json();
    return String(j.error ?? fallback);
  } catch {
    return fallback;
  }
}

/** Upload one file. Resolves with where it's stored. */
export async function uploadBlob(blob: Blob, fileName: string, opts: { private?: boolean } = {}): Promise<StorageFile> {
  if (!UPLOADS_AVAILABLE) throw new Error(UPLOADS_OFF_REASON);
  const sid = getStudioRowId();
  if (!sid) throw new Error('Your studio hasn’t finished loading. Try again in a moment.');
  if (blob.size > MAX_UPLOAD_BYTES) throw new Error(`“${fileName}” is over 95 MB. Make it smaller or share it from Google Drive.`);
  const name = safeName(fileName);
  const key = `s/${sid}/${opts.private ? 'private' : 'public'}/${randomPart()}/${name}`;
  let res: Response;
  try {
    res = await call(`/api/files/${encodeKey(key)}`, {
      method: 'PUT',
      body: blob,
      headers: { 'content-type': blob.type || guessType(name), 'x-file-name': encodeURIComponent(name) },
    });
  } catch (e) {
    throw e instanceof Error && /signed out/.test(e.message) ? e : new Error('Couldn’t reach file storage. Check your connection and try again.');
  }
  if (!res.ok) throw new Error(await errorOf(res, `“${fileName}” didn’t upload. Try again.`));
  // Only trust a confirmation from the storage code itself (never a page that happened to load).
  const confirmed = await res.json().catch(() => null);
  if (!confirmed || confirmed.key !== key) throw new Error('File storage isn’t connected yet, so nothing was uploaded.');
  return { kind: 'storage', bucket: 'r2', path: key };
}

/** Remove a stored file (best effort; a leftover file only costs a little space). */
export async function deleteStored(stored: StoredFile | undefined | null): Promise<void> {
  if (!UPLOADS_AVAILABLE || !stored || stored.kind !== 'storage') return;
  try {
    await call(`/api/files/${encodeKey(stored.path)}`, { method: 'DELETE' });
  } catch {
    /* ignore */
  }
}

export async function storageUsage(): Promise<{ bytes: number; files: number }> {
  const res = await call('/api/usage', { method: 'GET' });
  if (!res.ok) throw new Error(await errorOf(res, 'Couldn’t read storage use.'));
  return res.json();
}

export async function uploadRef(file: File, opts: { private?: boolean } = {}): Promise<StoredFileRef> {
  const stored = await uploadBlob(file, file.name, opts);
  return { id: createId('fil'), fileName: file.name, mimeType: file.type || guessType(file.name), bytes: file.size, stored };
}

const TYPES: Record<string, string> = {
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  pdf: 'application/pdf',
  eps: 'application/postscript',
  ai: 'application/postscript',
  otf: 'font/otf',
  ttf: 'font/ttf',
  woff: 'font/woff',
  woff2: 'font/woff2',
  zip: 'application/zip',
};

export function guessType(name: string): string {
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? '';
  return TYPES[ext] ?? 'application/octet-stream';
}

/** Width and height of an image file (null for files that aren't images). */
export async function imageSize(blob: Blob): Promise<{ width: number; height: number } | null> {
  if (!/^image\//.test(blob.type)) return null;
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img.naturalWidth ? { width: img.naturalWidth, height: img.naturalHeight } : null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Photos and moodboard images: resized to at most 2400 px on the long side and
 * saved as WebP, which keeps them sharp on screen and in print at a fraction of
 * the size. Logos and other deliverables are never changed (they don't use this).
 */
export async function optimizePhoto(file: File): Promise<{ blob: Blob; name: string; width: number; height: number }> {
  const original = await imageSize(file);
  if (!original || file.type === 'image/svg+xml' || file.type === 'image/gif') {
    return { blob: file, name: file.name, width: original?.width ?? 0, height: original?.height ?? 0 };
  }
  const MAX = 2400;
  const scale = Math.min(1, MAX / Math.max(original.width, original.height));
  const width = Math.round(original.width * scale);
  const height = Math.round(original.height * scale);
  try {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.86));
    if (!blob || (blob.size >= file.size && scale === 1)) return { blob: file, name: file.name, ...original };
    return { blob, name: file.name.replace(/\.[a-z0-9]+$/i, '') + '.webp', width, height };
  } catch {
    return { blob: file, name: file.name, ...original };
  }
}
