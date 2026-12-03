// Builds the live site as plain static files in dist/ (what Cloudflare serves).
//
//   npm run build
//
// The Supabase address and public key are read from the build's environment
// (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY). Without them the
// site still builds, but runs in browser-only (prototype) mode.
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const devTools = '/opt/npm-tools/node_modules';
const require = createRequire(existsSync(join(root, 'node_modules/esbuild')) || !existsSync(devTools) ? import.meta.url : `${devTools}/`);
const esbuild = require('esbuild');
const out = join(root, 'dist');

const env = (k) => JSON.stringify(process.env[k] ?? '');
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
if (key.startsWith('sb_secret_') || /service_role/.test(key)) {
  console.error('NEXT_PUBLIC_SUPABASE_ANON_KEY looks like a secret key. Use the publishable (anon) key instead.');
  process.exit(1);
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// Everything in /public (studio fonts, logos, demo files) is served as-is.
cpSync(join(root, 'public'), out, { recursive: true });

const result = await esbuild.build({
  entryPoints: [join(root, 'src/site/main.tsx')],
  bundle: true,
  minify: true,
  sourcemap: false,
  format: 'esm',
  jsx: 'automatic',
  target: 'es2020',
  outdir: join(out, 'assets'),
  entryNames: 'app-[hash]',
  metafile: true,
  define: {
    'process.env.NODE_ENV': '"production"',
    'process.env.NEXT_PUBLIC_GUIDE_HOST': env('NEXT_PUBLIC_GUIDE_HOST'),
    'process.env.NEXT_PUBLIC_SUPABASE_URL': env('NEXT_PUBLIC_SUPABASE_URL'),
    'process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY': env('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
  },
  alias: {
    'next/link': join(root, 'src/site/router.tsx'),
    'next/navigation': join(root, 'src/site/router.tsx'),
    '@': join(root, 'src'),
  },
  nodePaths: existsSync(devTools) ? [devTools] : [],
  logLevel: 'warning',
});
const js = Object.keys(result.metafile.outputs).find((f) => f.endsWith('.js'));
const jsName = js.split('/').pop();

const css = ['studio.css', 'studio-theme.css', 'guide.css', 'editor.css', 'bite.css'].map((f) => readFileSync(join(root, 'src/styles', f), 'utf8')).join('\n');
const cssName = `styles-${createHash('sha256').update(css).digest('hex').slice(0, 10)}.css`;
writeFileSync(join(out, 'assets', cssName), css);

writeFileSync(
  join(out, 'index.html'),
  `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Brand Guide Builder · Brand Storey Studio</title>
<link rel="icon" type="image/png" href="/studio-assets/favicon-64.png">
<link rel="apple-touch-icon" href="/studio-assets/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Raleway:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400&family=Geist+Mono:wght@400;500&display=swap">
<link rel="stylesheet" href="/assets/${cssName}">
</head>
<body>
<div id="root"></div>
<script type="module" src="/assets/${jsName}"></script>
</body>
</html>
`,
);

// Response headers for Cloudflare: keep the app out of search engines and other
// sites' frames; built files have unique names, so they can be cached for a year.
writeFileSync(
  join(out, '_headers'),
  `/*
  X-Robots-Tag: noindex, nofollow
  X-Frame-Options: SAMEORIGIN
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin

/assets/*
  Cache-Control: public, max-age=31536000, immutable
`,
);

// Settings for the file-storage code in worker/ (public values, same as above).
writeFileSync(
  join(root, 'worker/config.generated.js'),
  `// Written by scripts/build-site.mjs from the build variables. Don't edit.\nexport default ${JSON.stringify({ SUPABASE_URL: url.replace(/\/+$/, ''), SUPABASE_KEY: key })};\n`,
);

console.log(`Built dist/ (${url && key ? `online mode: ${url}` : 'browser-only mode: no Supabase settings found'})`);
