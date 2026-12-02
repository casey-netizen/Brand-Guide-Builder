'use client';
/**
 * Moves the app's data to and from the online database.
 *
 * The app keeps working with one in-memory `Database` (the same shape as in
 * Phase 1). Online it's stored as:
 *   • one `studios` row: studio name, templates, notes, and the list of
 *     one-time upgrades already applied;
 *   • one `brands` row per brand: that brand's colors, fonts, asset records,
 *     guides, sections and blocks.
 *
 * Saving sends only the rows that changed. Each brand row has a version
 * number; a save based on an older version is refused, so two windows can't
 * silently overwrite each other's work.
 */
import type { Brand, Database, Studio } from '../model/types';
import { getAccessToken, getAuthState, renewAfterRejection } from './auth';
import { cloud } from './config';

export interface BrandDoc {
  order: number;
  brand: Brand;
  brandColorGroups: Database['brandColorGroups'];
  brandColors: Database['brandColors'];
  brandTypefaces: Database['brandTypefaces'];
  brandAssets: Database['brandAssets'];
  guides: Database['guides'];
  guideSections: Database['guideSections'];
  contentBlocks: Database['contentBlocks'];
  guidePublications: Database['guidePublications'];
  shareLinks: Database['shareLinks'];
}

export interface StudioDoc {
  studio: Studio;
  applied: string[];
}

export interface BrandRow {
  id: string;
  slug: string;
  name: string;
  data: BrandDoc;
  version: number;
}

/** What the server is known to hold, so saves can send only what changed. */
export interface Synced {
  studioRowId: string;
  studioJson: string;
  brands: Record<string, { json: string; version: number }>;
}

export class CloudError extends Error {
  constructor(
    message: string,
    readonly kind: 'offline' | 'signedOut' | 'conflict' | 'duplicate' | 'server',
  ) {
    super(message);
  }
}

/* ------------------------------------------------------------ split & join */

export function splitDatabase(db: Database): { studio: StudioDoc; brands: Omit<BrandRow, 'version'>[] } {
  const studio: StudioDoc = { studio: db.studios[0], applied: db.applied ?? [] };
  const brands = db.brands.map((brand, order) => {
    const guides = db.guides.filter((g) => g.brandId === brand.id);
    const guideIds = new Set(guides.map((g) => g.id));
    const guideSections = db.guideSections.filter((s) => guideIds.has(s.guideId));
    const sectionIds = new Set(guideSections.map((s) => s.id));
    const data: BrandDoc = {
      order,
      brand,
      brandColorGroups: db.brandColorGroups.filter((x) => x.brandId === brand.id),
      brandColors: db.brandColors.filter((x) => x.brandId === brand.id),
      brandTypefaces: db.brandTypefaces.filter((x) => x.brandId === brand.id),
      brandAssets: db.brandAssets.filter((x) => x.brandId === brand.id),
      guides,
      guideSections,
      contentBlocks: db.contentBlocks.filter((b) => sectionIds.has(b.sectionId)),
      guidePublications: db.guidePublications.filter((p) => guideIds.has(p.guideId)),
      shareLinks: db.shareLinks.filter((l) => guideIds.has(l.guideId)),
    };
    return { id: brand.id, slug: brand.slug, name: brand.name, data };
  });
  return { studio, brands };
}

export function joinDatabase(studio: StudioDoc, rows: Pick<BrandRow, 'data'>[]): Database {
  const docs = rows.map((r) => r.data).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const all = <K extends Exclude<keyof BrandDoc, 'order' | 'brand'>>(k: K): BrandDoc[K] => docs.flatMap((d) => (d[k] ?? []) as any[]) as BrandDoc[K];
  return {
    schemaVersion: 1,
    applied: studio.applied ?? [],
    studios: [studio.studio],
    brands: docs.map((d) => d.brand),
    brandColorGroups: all('brandColorGroups'),
    brandColors: all('brandColors'),
    brandTypefaces: all('brandTypefaces'),
    brandAssets: all('brandAssets'),
    guides: all('guides'),
    guideSections: all('guideSections'),
    contentBlocks: all('contentBlocks'),
    guidePublications: all('guidePublications'),
    shareLinks: all('shareLinks'),
  };
}

/* ------------------------------------------------------------- requests */

async function rest<T>(path: string, init: { method?: string; body?: unknown; prefer?: string } = {}): Promise<T> {
  const send = async (token: string) => {
    try {
      return await fetch(`${cloud.url}/rest/v1/${path}`, {
        method: init.method ?? 'GET',
        headers: {
          apikey: cloud.key,
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
          ...(init.prefer ? { prefer: init.prefer } : {}),
        },
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
      });
    } catch {
      throw new CloudError('Couldn’t reach the online database. Your changes are kept in this window and will be saved when the connection is back.', 'offline');
    }
  };
  let token = await getAccessToken();
  if (!token) throw new CloudError('You’re signed out. Sign in again to keep saving.', 'signedOut');
  let res = await send(token);
  if (res.status === 401) {
    token = await renewAfterRejection();
    if (!token) throw new CloudError('You’re signed out. Sign in again to keep saving.', 'signedOut');
    res = await send(token);
  }
  if (!res.ok) {
    let detail = '';
    let code = '';
    try {
      const j = await res.json();
      detail = String(j.message ?? j.details ?? '');
      code = String(j.code ?? '');
    } catch {
      /* no body */
    }
    if (res.status === 409 || code === '23505') {
      throw new CloudError(
        /slug/.test(detail) ? 'Another brand already uses that web address. Change the brand’s address in its settings.' : 'This change clashes with something already saved.',
        'duplicate',
      );
    }
    if (res.status === 401 || res.status === 403) throw new CloudError('You’re signed out. Sign in again to keep saving.', 'signedOut');
    throw new CloudError(`The online database refused the save${detail ? ` (${detail})` : ''}. Try again in a moment.`, 'server');
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/* ------------------------------------------------------------ load & save */

export interface Loaded {
  studio: StudioDoc;
  rows: BrandRow[];
  synced: Synced;
}

/** Everything for the signed-in studio, or null if it has never been saved online. */
export async function loadFromCloud(): Promise<Loaded | null> {
  const studios = await rest<{ id: string; data: StudioDoc }[]>('studios?select=id,data&limit=1');
  if (!studios.length || !studios[0].data?.studio) return null;
  const row = studios[0];
  const rows = await rest<BrandRow[]>(`brands?select=id,slug,name,data,version&studio_id=eq.${row.id}`);
  return {
    studio: row.data,
    rows,
    synced: {
      studioRowId: row.id,
      studioJson: JSON.stringify(row.data),
      brands: Object.fromEntries(rows.map((r) => [r.id, { json: JSON.stringify(r.data), version: r.version }])),
    },
  };
}

/** First sign-in: create the studio row and save every brand. */
export async function createInCloud(db: Database): Promise<Synced> {
  const auth = getAuthState();
  if (auth.status !== 'signedIn') throw new CloudError('You’re signed out. Sign in again to keep saving.', 'signedOut');
  const { studio } = splitDatabase(db);
  // A studio row may exist without data if an earlier first save was interrupted.
  const existing = await rest<{ id: string }[]>('studios?select=id&limit=1');
  let studioRowId: string;
  if (existing.length) {
    studioRowId = existing[0].id;
    await rest(`studios?id=eq.${studioRowId}`, { method: 'PATCH', body: { name: studio.studio.name, data: studio } });
  } else {
    const created = await rest<{ id: string }[]>('studios', {
      method: 'POST',
      prefer: 'return=representation',
      body: { owner_id: auth.session.userId, name: studio.studio.name, data: studio },
    });
    studioRowId = created[0].id;
  }
  return saveToCloud(db, { studioRowId, studioJson: JSON.stringify(studio), brands: {} });
}

/**
 * Save what changed since `synced`. Returns the new synced state. Brands are
 * saved one at a time; if one fails, the ones before it are still recorded.
 */
export async function saveToCloud(db: Database, synced: Synced, onProgress?: (s: Synced) => void): Promise<Synced> {
  const next: Synced = { ...synced, brands: { ...synced.brands } };
  const { studio, brands } = splitDatabase(db);

  const studioJson = JSON.stringify(studio);
  if (studioJson !== next.studioJson) {
    await rest(`studios?id=eq.${next.studioRowId}`, { method: 'PATCH', body: { name: studio.studio.name, data: studio } });
    next.studioJson = studioJson;
    onProgress?.(next);
  }

  // Deletions first, so a brand re-created with the same web address doesn't clash.
  const present = new Set(brands.map((b) => b.id));
  for (const id of Object.keys(next.brands)) {
    if (present.has(id)) continue;
    await rest(`brands?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
    delete next.brands[id];
    onProgress?.(next);
  }

  for (const b of brands) {
    const json = JSON.stringify(b.data);
    const known = next.brands[b.id];
    if (known && known.json === json) continue;
    if (known) {
      const updated = await rest<{ version: number }[]>(`brands?id=eq.${encodeURIComponent(b.id)}&version=eq.${known.version}&select=version`, {
        method: 'PATCH',
        prefer: 'return=representation',
        body: { slug: b.slug, name: b.name, data: b.data, version: known.version + 1 },
      });
      if (!updated.length) {
        throw new CloudError(
          `“${b.name}” was changed in another window or on another device. Reload this page to get the latest version; your most recent change here wasn’t saved.`,
          'conflict',
        );
      }
      next.brands[b.id] = { json, version: updated[0].version };
    } else {
      const created = await rest<{ version: number }[]>('brands?select=version', {
        method: 'POST',
        prefer: 'return=representation',
        body: { id: b.id, studio_id: next.studioRowId, slug: b.slug, name: b.name, data: b.data, version: 1 },
      });
      next.brands[b.id] = { json, version: created[0]?.version ?? 1 };
    }
    onProgress?.(next);
  }
  return next;
}
