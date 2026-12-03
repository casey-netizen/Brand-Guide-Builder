// Publishing: frozen copies of a guide, served from Cloudflare at the client's own link:
//   /<brand-name>          the Brand Guide, e.g. /uptempo-entertainment
//   /<brand-name>/bite     the Bite Guide
// Guides are public at that link unless a password is set for one (checked here, on the server).
//
// Studio (signed in, own studio only):
//   GET  /api/publish/<slug>/<kind>            link status and version history
//   POST /api/publish/<slug>/<kind>            publish a new version (body: the guide copy as JSON)
//   GET  /api/publish/<slug>/<kind>/v/<n>      one saved version (to look at an older one)
//   POST /api/publish/<slug>/<kind>/live       { version }   make a saved version the one clients see
//   POST /api/publish/<slug>/<kind>/password   { password }  set or change the password; null removes it
//   POST /api/publish/<slug>/<kind>/active     { active }    turn the link off or back on
//
// Clients (no sign-in):
//   GET  /api/g/<slug>/<kind>                  the live version, or 401 "password" if it has one
//   POST /api/g/<slug>/<kind>/unlock           { password }  remembers this device for 30 days
//
// Stored in R2 under p/<slug>/<kind>/: meta.json (owner, versions, password hash), v/<n>.json
// (one per publish, stored exactly as sent) and views.json. Supabase isn't involved in opening a
// guide, so links keep working even if the database is paused.

const SLUG = /^[a-z0-9][a-z0-9-]{0,80}$/;
const KINDS = new Set(['brand', 'bite']);
const MAX_SNAPSHOT = 20 * 1024 * 1024;
const COOKIE_DAYS = 30;
const HASH_ROUNDS = 10000;

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra },
  });
}

function randomToken(bytes = 18) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');

async function hashPassword(password, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: HASH_ROUNDS },
    key,
    256,
  );
  return hex(bits);
}

function sameString(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function readJson(env, key) {
  const obj = await env.FILES.get(key);
  if (!obj) return null;
  try {
    return JSON.parse(await new Response(obj.body).text());
  } catch {
    return null;
  }
}

async function writeJson(env, key, value) {
  await env.FILES.put(key, JSON.stringify(value), { httpMetadata: { contentType: 'application/json' } });
}

const base = (slug, kind) => `p/${slug}/${kind}`;

function cookieName(slug, kind) {
  return `g_${slug}_${kind}`;
}

function unlocked(request, slug, kind, meta) {
  if (!meta.passwordHash) return true;
  const name = cookieName(slug, kind);
  const found = (request.headers.get('cookie') ?? '')
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${name}=`));
  return !!found && sameString(found.slice(name.length + 1), meta.session);
}

async function status(env, slug, kind, meta) {
  const views = meta ? ((await readJson(env, `${base(slug, kind)}/views.json`)) ?? {}) : {};
  return {
    published: !!meta?.live,
    active: meta ? meta.active !== false : false,
    hasPassword: !!meta?.passwordHash,
    live: meta?.live ?? null,
    versions: meta?.versions ?? [],
    views: views.count ?? 0,
    lastViewed: views.last ?? null,
  };
}

/** Can a client of a published guide read this private file (a shared font licence)? */
export async function publishedFileAllowed(request, env, link, key) {
  const [slug, kind] = String(link ?? '').split('/');
  if (!SLUG.test(slug ?? '') || !KINDS.has(kind)) return false;
  const meta = await readJson(env, `${base(slug, kind)}/meta.json`);
  if (!meta || meta.active === false || !unlocked(request, slug, kind, meta)) return false;
  return (meta.sharedKeys ?? []).includes(key);
}

async function countView(env, slug, kind) {
  // One small counter per guide. Two views at the same instant may count once; that's fine.
  const key = `${base(slug, kind)}/views.json`;
  const current = (await readJson(env, key)) ?? {};
  await writeJson(env, key, { count: (current.count ?? 0) + 1, last: new Date().toISOString() });
}

export async function handlePublish(request, env, path, studioFor) {
  // ---- Clients ----
  let m = path.match(/^\/api\/g\/([^/]+)\/([^/]+)(\/unlock)?$/);
  if (m) {
    const [, slug, kind, unlock] = m;
    if (!SLUG.test(slug) || !KINDS.has(kind)) return json({ error: 'not-found' }, 404);
    const meta = await readJson(env, `${base(slug, kind)}/meta.json`);
    if (!meta || meta.active === false || !meta.live) return json({ error: 'not-found' }, 404);
    if (unlock) {
      if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
      const body = await request.json().catch(() => ({}));
      const ok = !!meta.passwordHash && typeof body.password === 'string' && sameString(await hashPassword(body.password, meta.salt), meta.passwordHash);
      if (!ok) return json({ error: 'That password isn’t right.' }, 401);
      const cookie = `${cookieName(slug, kind)}=${meta.session}; Path=/; Max-Age=${COOKIE_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`;
      return json({ ok: true }, 200, { 'set-cookie': cookie });
    }
    if (request.method !== 'GET') return json({ error: 'Method not allowed' }, 405);
    if (!unlocked(request, slug, kind, meta)) return json({ error: 'password', title: meta.title ?? '' }, 401);
    const obj = await env.FILES.get(`${base(slug, kind)}/v/${meta.live}.json`);
    if (!obj) return json({ error: 'not-found' }, 404);
    if (!new URL(request.url).searchParams.has('preview')) {
      try {
        await countView(env, slug, kind);
      } catch {
        /* a missed count never blocks the guide */
      }
    }
    const published = meta.versions.find((v) => v.n === meta.live)?.publishedAt ?? '';
    return new Response(obj.body, {
      headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store', 'x-published-at': published },
    });
  }

  // ---- Studio ----
  m = path.match(/^\/api\/publish\/([^/]+)\/([^/]+)(?:\/(v\/\d+|live|password|active))?$/);
  if (!m || !SLUG.test(m[1]) || !KINDS.has(m[2])) return json({ error: 'Not found' }, 404);
  const [, slug, kind, action = ''] = m;
  const sid = await studioFor(request, env);
  if (!sid) return json({ error: 'Sign in again to publish.' }, 401);
  const metaKey = `${base(slug, kind)}/meta.json`;
  let meta = await readJson(env, metaKey);
  if (meta && meta.studioId !== sid) return json({ error: 'That link name belongs to another studio.' }, 403);

  if (!action && request.method === 'GET') return json(await status(env, slug, kind, meta));
  if (action.startsWith('v/')) {
    if (!meta) return json({ error: 'That version wasn’t found.' }, 404);
    const obj = await env.FILES.get(`${base(slug, kind)}/${action}.json`);
    if (!obj) return json({ error: 'That version wasn’t found.' }, 404);
    return new Response(obj.body, { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  }
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  meta ??= { studioId: sid, versions: [], live: null, active: true, createdAt: new Date().toISOString() };

  if (action === 'password') {
    const body = await request.json().catch(() => ({}));
    if (body.password === null) {
      delete meta.passwordHash;
      delete meta.salt;
    } else {
      if (typeof body.password !== 'string' || body.password.length < 4 || body.password.length > 200) {
        return json({ error: 'Use a password of at least 4 characters.' }, 400);
      }
      meta.salt = randomToken(12);
      meta.passwordHash = await hashPassword(body.password, meta.salt);
    }
    // A new or removed password signs out every device that unlocked the old one.
    meta.session = randomToken(24);
    await writeJson(env, metaKey, meta);
    return json(await status(env, slug, kind, meta));
  }

  if (!action) {
    // Publish. The guide copy is stored exactly as sent (no reprocessing here).
    const size = Number(request.headers.get('content-length') ?? 'NaN');
    if (!Number.isFinite(size) || size < 2) return json({ error: 'Nothing to publish.' }, 400);
    if (size > MAX_SNAPSHOT) return json({ error: 'This guide is too large to publish.' }, 413);
    let shared = [];
    try {
      shared = JSON.parse(decodeURIComponent(request.headers.get('x-shared-files') ?? '[]'));
    } catch {
      shared = [];
    }
    const n = (meta.versions.at(-1)?.n ?? 0) + 1;
    await env.FILES.put(`${base(slug, kind)}/v/${n}.json`, request.body, { httpMetadata: { contentType: 'application/json' } });
    meta.versions.push({ n, publishedAt: new Date().toISOString() });
    meta.live = n;
    meta.title = decodeURIComponent(request.headers.get('x-guide-title') ?? '').slice(0, 200);
    // Only this studio's own private files can be shared through its guide.
    meta.sharedKeys = Array.isArray(shared) ? shared.filter((k) => typeof k === 'string' && k.startsWith(`s/${sid}/private/`)) : [];
    meta.sharedByVersion = { ...(meta.sharedByVersion ?? {}), [n]: meta.sharedKeys };
  } else if (action === 'live') {
    const body = await request.json().catch(() => ({}));
    const n = Number(body.version);
    if (!meta.versions.some((v) => v.n === n)) return json({ error: 'That version wasn’t found.' }, 404);
    meta.live = n;
    meta.sharedKeys = meta.sharedByVersion?.[n] ?? [];
  } else if (action === 'active') {
    const body = await request.json().catch(() => ({}));
    meta.active = !!body.active;
  }
  await writeJson(env, metaKey, meta);
  return json(await status(env, slug, kind, meta));
}
