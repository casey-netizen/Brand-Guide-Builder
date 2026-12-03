// Runs the real file-storage code (worker/handler.js) in Node, with an
// in-memory stand-in for Cloudflare R2. Used by test/cloud.mjs.
import { createServer } from 'node:http';
import { handle } from '../worker/handler.js';

export function startFakeFiles({ port = 4413, supabaseUrl, supabaseKey }) {
  const objects = new Map();
  const FILES = {
    async put(key, body, opts) {
      const data = new Uint8Array(await new Response(body).arrayBuffer());
      objects.set(key, { data, httpMetadata: opts?.httpMetadata ?? {}, customMetadata: opts?.customMetadata ?? {} });
    },
    async get(key) {
      const o = objects.get(key);
      if (!o) return null;
      return { body: new Blob([o.data]).stream(), size: o.data.length, httpEtag: `"${o.data.length}"`, httpMetadata: o.httpMetadata, customMetadata: o.customMetadata };
    },
    async delete(key) {
      objects.delete(key);
    },
    async list({ prefix }) {
      return { objects: [...objects].filter(([k]) => k.startsWith(prefix)).map(([key, o]) => ({ key, size: o.data.length })), truncated: false };
    },
  };
  // Stand-in for the site's own files: every page is the app's index.html.
  const ASSETS = {
    async fetch() {
      return new Response('<!DOCTYPE html><html><head><title>Brand Guide Builder · Brand Storey Studio</title></head><body><div id="root"></div></body></html>', {
        headers: { 'content-type': 'text/html' },
      });
    },
  };
  const env = { FILES, ASSETS, SUPABASE_URL: supabaseUrl, SUPABASE_KEY: supabaseKey };
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const request = new Request(`http://localhost:${port}${req.url}`, {
      method: req.method,
      headers: req.headers,
      body: chunks.length ? Buffer.concat(chunks) : undefined,
    });
    const r = await handle(request, env);
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ server, objects })));
}
