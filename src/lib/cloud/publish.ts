'use client';
/**
 * Publishing guides (Phase 4). A published guide is a frozen copy of what the
 * client sees, kept with your files on Cloudflare and opened at the client's
 * own link: /<brand-name> for the Brand Guide, /<brand-name>/bite for the Bite
 * Guide. Your later edits stay private until you publish again.
 *
 * Server side: worker/publish.js.
 */
import type { BrandBundle } from '../store/selectors';
import { toClientBundle } from '../store/selectors';
import type { GuideKind, ID } from '../model/types';
import { call, errorOf } from './files';
import { cloudEnabled } from './config';
import { drawBrandPreview } from '../brand-card';
import { GUIDE_HOST } from '../site';

export const PUBLISHING_AVAILABLE = cloudEnabled();
export const PUBLISHING_OFF_REASON = 'Publishing needs the online version of the app (signed in).';


export interface PublishVersion {
  n: number;
  publishedAt: string;
}
export interface PublishStatus {
  published: boolean;
  active: boolean;
  hasPassword: boolean;
  live: number | null;
  versions: PublishVersion[];
  views: number;
  lastViewed: string | null;
}

/** The client's address for a guide, on this site. */
export function guidePath(slug: string, kind: GuideKind): string {
  return kind === 'bite' ? `/${slug}/bite` : `/${slug}`;
}
/** The link to send clients: always on the guides address (GUIDE_HOST), except when testing on this computer. */
export function guideUrl(slug: string, kind: GuideKind): string {
  const local = typeof location === 'undefined' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  return `${local ? (typeof location === 'undefined' ? '' : location.origin) : `https://${GUIDE_HOST}`}${guidePath(slug, kind)}`;
}

const api = (slug: string, kind: GuideKind, rest = '') => `/api/publish/${encodeURIComponent(slug)}/${kind}${rest}`;

async function ok<T>(res: Response, fallback: string): Promise<T> {
  if (!res.ok) throw new Error(await errorOf(res, fallback));
  const body = await res.json().catch(() => null);
  if (!body) throw new Error('Publishing isn’t connected yet.');
  return body as T;
}

export async function publishStatus(slug: string, kind: GuideKind): Promise<PublishStatus> {
  return ok(await call(api(slug, kind), { method: 'GET' }), 'Couldn’t check this guide’s link.');
}

/* ---------- The frozen copy ---------- */

/** A guide as stored when published: the client view, with "Last updated" set to the publish date. */
export interface Snapshot extends Omit<BrandBundle, 'blocksBySection'> {
  blocksBySection: Array<[ID, BrandBundle['blocksBySection'] extends Map<ID, infer V> ? V : never]>;
}

export function makeSnapshot(full: BrandBundle, at = new Date().toISOString()): Snapshot {
  const client = toClientBundle(full);
  return {
    ...client,
    brand: { ...client.brand, updatedAt: at },
    guide: { ...client.guide, updatedAt: at },
    blocksBySection: Array.from(client.blocksBySection.entries()),
  };
}

export function fromSnapshot(s: Snapshot): BrandBundle {
  return { ...s, blocksBySection: new Map(s.blocksBySection) };
}

/** Licence files the published guide shares (they're private, so the server needs to know). */
function sharedFiles(s: Snapshot): string[] {
  return s.typefaces.flatMap((t) => (t.licenseFile?.stored.kind === 'storage' ? [t.licenseFile.stored.path] : []));
}

export async function publishGuide(full: BrandBundle, kind: GuideKind): Promise<PublishStatus> {
  const snapshot = makeSnapshot(full);
  const body = JSON.stringify(snapshot);
  const res = await call(api(full.brand.slug, kind), {
    method: 'POST',
    body,
    headers: {
      'content-type': 'application/json',
      'x-guide-title': encodeURIComponent(`${full.brand.name} ${kind === 'bite' ? 'Bite Guide' : 'Brand Guide'}`),
      'x-shared-files': encodeURIComponent(JSON.stringify(sharedFiles(snapshot))),
      // For the link preview: "Brand Guide for <client> by <studio>".
      'x-client-name': encodeURIComponent(full.brand.name),
      'x-studio-name': encodeURIComponent(full.studioName),
    },
  });
  let status = await ok<PublishStatus>(res, 'Publishing didn’t work. Try again.');
  // The Brand Guide's link preview is drawn like the brand card (the Bite Guide's is the studio's own image).
  if (kind === 'brand') {
    try {
      const png = await drawBrandPreview(full);
      if (png) {
        const up = await call(api(full.brand.slug, kind, '/preview'), { method: 'POST', body: png, headers: { 'content-type': 'image/png' } });
        if (up.ok) status = await up.json();
      }
    } catch {
      /* the guide is published either way; only the preview image is missing */
    }
  }
  return status;
}

async function post(slug: string, kind: GuideKind, action: string, body: unknown, fallback: string): Promise<PublishStatus> {
  return ok(
    await call(api(slug, kind, `/${action}`), { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }),
    fallback,
  );
}

export const makeLive = (slug: string, kind: GuideKind, version: number) => post(slug, kind, 'live', { version }, 'Couldn’t switch versions.');
export const setGuidePassword = (slug: string, kind: GuideKind, password: string | null) =>
  post(slug, kind, 'password', { password }, 'Couldn’t save the password.');
export const setLinkActive = (slug: string, kind: GuideKind, active: boolean) => post(slug, kind, 'active', { active }, 'Couldn’t change the link.');

/** One saved version, to look at in the studio. */
export async function loadVersion(slug: string, kind: GuideKind, n: number): Promise<BrandBundle> {
  return fromSnapshot(await ok<Snapshot>(await call(api(slug, kind, `/v/${n}`), { method: 'GET' }), 'Couldn’t open that version.'));
}

/* ---------- The client's side (no sign-in) ---------- */

export type PublishedResult =
  | { status: 'ok'; bundle: BrandBundle; publishedAt: string }
  | { status: 'password'; title: string }
  | { status: 'not-found' }
  | { status: 'error' };

export async function loadPublished(slug: string, kind: GuideKind, preview = false): Promise<PublishedResult> {
  let res: Response;
  try {
    res = await fetch(`/api/g/${encodeURIComponent(slug)}/${kind}${preview ? '?preview=1' : ''}`, { credentials: 'same-origin' });
  } catch {
    return { status: 'error' };
  }
  if (res.status === 404) return { status: 'not-found' };
  if (res.status === 401) {
    const body = await res.json().catch(() => ({}));
    return { status: 'password', title: String(body?.title ?? '') };
  }
  if (!res.ok) return { status: 'error' };
  const snapshot = (await res.json().catch(() => null)) as Snapshot | null;
  if (!snapshot?.brand) return { status: 'error' };
  return { status: 'ok', bundle: fromSnapshot(snapshot), publishedAt: res.headers.get('x-published-at') ?? '' };
}

export async function unlockPublished(slug: string, kind: GuideKind, password: string): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const res = await fetch(`/api/g/${encodeURIComponent(slug)}/${kind}/unlock`, {
      method: 'POST',
      credentials: 'same-origin',
      body: JSON.stringify({ password }),
      headers: { 'content-type': 'application/json' },
    });
    if (res.ok) return { ok: true };
    return { ok: false, message: await errorOf(res, 'That password isn’t right.') };
  } catch {
    return { ok: false, message: 'Couldn’t reach the guide. Check your connection and try again.' };
  }
}
