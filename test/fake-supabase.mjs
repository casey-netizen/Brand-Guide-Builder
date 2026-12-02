// A tiny stand-in for Supabase (sign-in links, the studios/brands tables and
// their rules) so the online mode can be tested without a real project.
// Only the requests the app makes are implemented.
import { createServer } from 'node:http';

export function startFakeSupabase({ port = 4400, allowedEmail = 'casey@example.com' } = {}) {
  const KEY = 'sb_publishable_test';
  const USER = { id: '11111111-1111-4111-8111-111111111111', email: allowedEmail };
  let tokenSeq = 0;
  const tokens = new Map(); // access token -> expiry
  const refresh = new Set();
  const state = { studios: [], brands: [], lastLink: null, otpCalls: 0 };

  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  function issue(lifetime = 3600) {
    const exp = Math.floor(Date.now() / 1000) + lifetime;
    const access = `${b64({ alg: 'HS256' })}.${b64({ sub: USER.id, email: USER.email, exp, n: ++tokenSeq })}.sig`;
    const r = `refresh-${tokenSeq}`;
    tokens.set(access, exp);
    refresh.add(r);
    return { access_token: access, refresh_token: r, expires_in: lifetime, expires_at: exp, token_type: 'bearer' };
  }
  const authed = (req) => {
    const t = (req.headers.authorization ?? '').replace(/^Bearer /, '');
    const exp = tokens.get(t);
    return exp && exp > Date.now() / 1000;
  };
  const filters = (u) => {
    const f = {};
    for (const [k, v] of u.searchParams) if (/^(eq)\./.test(v)) f[k] = decodeURIComponent(v.slice(3));
    return f;
  };
  const match = (row, f) => Object.entries(f).every(([k, v]) => String(row[k]) === v);

  const server = createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x');
    const cors = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': 'apikey, authorization, content-type, prefer',
      'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    };
    const send = (status, body) => {
      res.writeHead(status, { 'content-type': 'application/json', ...cors });
      res.end(body === undefined ? '' : JSON.stringify(body));
    };
    if (req.method === 'OPTIONS') return send(204);
    let raw = '';
    for await (const c of req) raw += c;
    const body = raw ? JSON.parse(raw) : undefined;

    // Test controls
    if (u.pathname === '/__state') return send(200, state);
    if (u.pathname === '/__expire') {
      tokens.clear();
      return send(200, {});
    }
    if (u.pathname === '/__bump') {
      const b = state.brands.find((x) => x.id === u.searchParams.get('id'));
      if (b) b.version += 1;
      return send(b ? 200 : 404, b ?? {});
    }

    if (req.headers.apikey !== KEY) return send(401, { message: 'No API key found in request' });

    // ------------------------------------------------------------- auth
    if (u.pathname === '/auth/v1/otp') {
      state.otpCalls++;
      if (body.email !== allowedEmail) return send(422, { code: 422, msg: 'Signups not allowed for otp' });
      const t = issue();
      state.lastLink = `${u.searchParams.get('redirect_to')}#access_token=${t.access_token}&expires_at=${t.expires_at}&expires_in=3600&refresh_token=${t.refresh_token}&token_type=bearer&type=magiclink`;
      return send(200, {});
    }
    if (u.pathname === '/auth/v1/token') {
      if (!refresh.has(body.refresh_token)) return send(400, { error: 'invalid_grant' });
      refresh.delete(body.refresh_token);
      return send(200, { ...issue(), user: USER });
    }
    if (u.pathname === '/auth/v1/logout') return send(204);

    // ------------------------------------------------------------- rest
    if (!u.pathname.startsWith('/rest/v1/')) return send(404, { message: 'not found' });
    if (!authed(req)) return send(401, { message: 'JWT expired' });
    const table = u.pathname.slice(9);
    const f = filters(u);
    const mine = state.studios.find((s) => s.owner_id === USER.id);
    const returning = (req.headers.prefer ?? '').includes('return=representation');

    if (table === 'studios') {
      if (req.method === 'GET') return send(200, mine ? [mine] : []);
      if (req.method === 'POST') {
        if (body.owner_id !== USER.id) return send(403, { message: 'row-level security' });
        if (mine) return send(409, { code: '23505', message: 'duplicate key value violates unique constraint "studios_owner_id_key"' });
        const row = { id: '22222222-2222-4222-8222-222222222222', owner_id: USER.id, name: body.name, data: body.data };
        state.studios.push(row);
        return send(201, returning ? [row] : undefined);
      }
      if (req.method === 'PATCH') {
        const rows = state.studios.filter((s) => s.owner_id === USER.id && match(s, f));
        rows.forEach((r) => Object.assign(r, body));
        return send(returning ? 200 : 204, returning ? rows : undefined);
      }
    }
    if (table === 'brands') {
      const own = (b) => mine && b.studio_id === mine.id;
      if (req.method === 'GET') return send(200, state.brands.filter((b) => own(b) && match(b, f)));
      if (req.method === 'POST') {
        if (!mine || body.studio_id !== mine.id) return send(403, { message: 'row-level security' });
        if (state.brands.some((b) => b.id === body.id || (b.studio_id === body.studio_id && b.slug === body.slug))) {
          return send(409, { code: '23505', message: 'duplicate key value violates unique constraint "brands_studio_id_slug_key"' });
        }
        const row = { ...body };
        state.brands.push(row);
        return send(201, returning ? [{ version: row.version }] : undefined);
      }
      if (req.method === 'PATCH') {
        const rows = state.brands.filter((b) => own(b) && match(b, f));
        if (body.slug && rows.length && state.brands.some((b) => b.id !== rows[0].id && b.studio_id === rows[0].studio_id && b.slug === body.slug)) {
          return send(409, { code: '23505', message: 'duplicate key value violates unique constraint "brands_studio_id_slug_key"' });
        }
        rows.forEach((r) => Object.assign(r, body));
        return send(returning ? 200 : 204, returning ? rows.map((r) => ({ version: r.version })) : undefined);
      }
      if (req.method === 'DELETE') {
        state.brands = state.brands.filter((b) => !(own(b) && match(b, f)));
        return send(204);
      }
    }
    return send(400, { message: `unsupported ${req.method} ${table}` });
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ server, state, url: `http://localhost:${port}`, key: KEY })));
}
