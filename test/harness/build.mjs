// Bundles the app for the browser test harness (no Next.js needed) and serves it.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Uses locally installed esbuild/playwright, or the global tools in the dev container.
const require = createRequire(existsSync('/opt/npm-tools/node_modules') ? '/opt/npm-tools/node_modules/' : import.meta.url);
const esbuild = require('esbuild');
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const out = process.env.HARNESS_OUT ?? join(root, 'test/.build');
mkdirSync(out, { recursive: true });

await esbuild.build({
  entryPoints: [join(root, 'src/site/main.tsx')],
  bundle: true,
  outfile: join(out, 'app.js'),
  format: 'esm',
  jsx: 'automatic',
  sourcemap: 'inline',
  define: { 'process.env.NODE_ENV': '"development"', 'process.env.NEXT_PUBLIC_GUIDE_HOST': '""', 'process.env.NEXT_PUBLIC_SUPABASE_URL': JSON.stringify(process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''), 'process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY': JSON.stringify(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '') },
  alias: {
    'next/link': join(root, 'src/site/router.tsx'),
    'next/navigation': join(root, 'src/site/router.tsx'),
    '@': join(root, 'src'),
  },
  nodePaths: existsSync('/opt/npm-tools/node_modules') ? ['/opt/npm-tools/node_modules'] : [],
  logLevel: 'warning',
});

const css = ['studio.css', 'studio-theme.css', 'guide.css', 'editor.css', 'bite.css'].map((f) => `<link rel="stylesheet" href="/__css/${f}">`).join('\n');
writeFileSync(
  join(out, 'index.html'),
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Harness</title>${css}</head><body><div id="root"></div><script type="module" src="/__app.js"></script></body></html>`,
);

if (process.argv.includes('--serve')) {
  const port = Number(process.env.PORT ?? 4317);
  const types = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.zip': 'application/zip', '.html': 'text/html' };
  const filesProxy = process.env.FILES_PROXY; // test/cloud.mjs: forwards file storage requests to a stand-in
  createServer(async (req, res) => {
    if (filesProxy && /^\/(api|f)\//.test(req.url)) {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const r = await fetch(filesProxy + req.url, {
        method: req.method,
        headers: Object.fromEntries(Object.entries(req.headers).filter(([k]) => !['host', 'connection'].includes(k))),
        body: chunks.length ? Buffer.concat(chunks) : undefined,
      });
      res.writeHead(r.status, Object.fromEntries(r.headers));
      res.end(Buffer.from(await r.arrayBuffer()));
      return;
    }
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file;
    if (url === '/__app.js') file = join(out, 'app.js');
    else if (url.startsWith('/__css/')) file = join(root, 'src/styles', url.slice(7));
    else if (existsSync(join(root, 'public', url)) && statSync(join(root, 'public', url)).isFile()) file = join(root, 'public', url);
    else file = join(out, 'index.html');
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  }).listen(port, () => console.log(`harness on http://localhost:${port}`));
} else {
  console.log('built');
}
