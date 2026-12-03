// The app's only server code: stores and serves uploaded files in Cloudflare R2,
// and publishes guides (see publish.js).
//
//   PUT    /api/files/<key>   upload (signed in, own studio only)
//   DELETE /api/files/<key>   delete (signed in, own studio only)
//   GET    /api/usage         bytes stored by your studio (signed in)
//   GET    /f/<key>           read a file
//
// Keys look like  s/<studio id>/<public|private>/<random id>/<file name>.
// "public" files (images, logos, fonts the client may download) are readable by
// anyone who has the exact address, which includes a long random part that
// can't be guessed. "private" files (font licences) need your sign-in, or a published
// guide that shares that licence (?g=<brand>/<guide>).
//
// Sign-in is checked by asking Supabase which studio the caller's session
// belongs to; the database's own rules answer that, so this code holds no
// secret keys.

import { handlePublish, publishedFileAllowed, publishedPage } from './publish.js';

const MAX_BYTES = 95 * 1024 * 1024; // Cloudflare's free plan accepts uploads up to 100 MB.
const KEY = /^s\/([0-9a-f-]{36})\/(public|private)\/[A-Za-z0-9_-]{10,}\/[^/]{1,200}$/;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

/** The studio id the request's session belongs to, or null. */
async function studioFor(request, env) {
  const auth = request.headers.get('authorization') ?? '';
  if (!/^Bearer \S+$/.test(auth) || !env.SUPABASE_URL || !env.SUPABASE_KEY) return null;
  let res;
  try {
    res = await fetch(`${env.SUPABASE_URL}/rest/v1/studios?select=id&limit=1`, {
      headers: { apikey: env.SUPABASE_KEY, authorization: auth },
    });
  } catch {
    return null;
  }
  if (!res.ok) return null;
  const rows = await res.json();
  return rows[0]?.id ?? null;
}

function decodeKey(path) {
  try {
    return decodeURIComponent(path);
  } catch {
    return '';
  }
}

async function serve(request, env, key) {
  const m = KEY.exec(key);
  if (!m) return new Response('Not found', { status: 404 });
  const isPrivate = m[2] === 'private';
  if (isPrivate) {
    const link = new URL(request.url).searchParams.get('g');
    const allowed = link ? await publishedFileAllowed(request, env, link, key) : (await studioFor(request, env)) === m[1];
    if (!allowed) return new Response('Not found', { status: 404 });
  }
  const obj = await env.FILES.get(key);
  if (!obj) return new Response('Not found', { status: 404 });
  const name = obj.customMetadata?.name || key.split('/').pop();
  const headers = new Headers({
    'content-type': obj.httpMetadata?.contentType || 'application/octet-stream',
    'content-length': String(obj.size),
    etag: obj.httpEtag,
    'cache-control': isPrivate ? 'private, no-store' : 'public, max-age=31536000, immutable',
    'x-content-type-options': 'nosniff',
    // Files are shown as images or downloaded, never run as pages (protects against scripted SVGs).
    'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
  });
  if (new URL(request.url).searchParams.has('download')) {
    headers.set('content-disposition', `attachment; filename*=UTF-8''${encodeURIComponent(name)}`);
  }
  return new Response(obj.body, { headers });
}

export async function handle(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  try {
    if (path.startsWith('/f/') && (request.method === 'GET' || request.method === 'HEAD')) {
      return await serve(request, env, decodeKey(path.slice(3)));
    }

    if (path.startsWith('/api/g/') || path.startsWith('/api/publish/')) {
      return await handlePublish(request, env, path, studioFor);
    }

    if (path === '/api/usage' && request.method === 'GET') {
      const sid = await studioFor(request, env);
      if (!sid) return json({ error: 'Sign in again to see storage.' }, 401);
      let bytes = 0;
      let files = 0;
      let cursor;
      do {
        const page = await env.FILES.list({ prefix: `s/${sid}/`, cursor, limit: 1000 });
        for (const o of page.objects) {
          bytes += o.size;
          files += 1;
        }
        cursor = page.truncated ? page.cursor : undefined;
      } while (cursor);
      return json({ bytes, files });
    }

    if (path.startsWith('/api/files/')) {
      const key = decodeKey(path.slice('/api/files/'.length));
      const m = KEY.exec(key);
      if (!m) return json({ error: 'That file name isn’t allowed.' }, 400);
      const sid = await studioFor(request, env);
      if (!sid) return json({ error: 'Sign in again to upload.' }, 401);
      if (sid !== m[1]) return json({ error: 'Not your studio.' }, 403);

      if (request.method === 'PUT') {
        const size = Number(request.headers.get('content-length') ?? 'NaN');
        if (!Number.isFinite(size)) return json({ error: 'Upload size missing.' }, 411);
        if (size > MAX_BYTES) return json({ error: 'Files can be up to 95 MB each.' }, 413);
        const name = decodeKey(request.headers.get('x-file-name') ?? '') || key.split('/').pop();
        await env.FILES.put(key, request.body, {
          httpMetadata: { contentType: request.headers.get('content-type') || 'application/octet-stream' },
          customMetadata: { name: name.slice(0, 200) },
        });
        return json({ key, bytes: size });
      }
      if (request.method === 'DELETE') {
        await env.FILES.delete(key);
        return json({ key, deleted: true });
      }
      return json({ error: 'Method not allowed' }, 405);
    }

    if (path.startsWith('/api/')) return json({ error: 'Not found' }, 404);
    // A published guide's page gets its link-preview title and image (see publish.js).
    const guidePage = await publishedPage(request, env);
    if (guidePage) return guidePage;
    return env.ASSETS ? env.ASSETS.fetch(request) : new Response('Not found', { status: 404 });
  } catch {
    return json({ error: 'Something went wrong storing that file. Try again.' }, 500);
  }
}
