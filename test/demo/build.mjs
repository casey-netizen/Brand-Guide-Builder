// Builds the hosted click-through demo: one page + its own CSS, script and demo files.
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, writeFileSync, cpSync, rmSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(existsSync('/opt/npm-tools/node_modules') ? '/opt/npm-tools/node_modules/' : import.meta.url);
const esbuild = require('esbuild');
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const out = join(root, 'test/.demo');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

await esbuild.build({
  entryPoints: [join(here, 'main.tsx')],
  bundle: true,
  minify: true,
  outfile: join(out, 'app.js'),
  format: 'iife',
  jsx: 'automatic',
  target: 'es2020',
  define: { 'process.env.NODE_ENV': '"production"', 'process.env.NEXT_PUBLIC_GUIDE_HOST': '""' },
  alias: {
    'next/link': join(here, 'demo-shim.tsx'),
    'next/navigation': join(here, 'demo-shim.tsx'),
    '@/lib/platform': join(here, 'demo-platform.ts'),
    '@': join(root, 'src'),
  },
  // The site's own router is swapped for the demo's in-memory one.
  plugins: [{ name: 'demo-router', setup(b) { b.onResolve({ filter: /^\.\/router$/ }, (a) => (a.importer.endsWith(join('src', 'site', 'main.tsx')) ? { path: join(here, 'demo-shim.tsx') } : undefined)); } }],
  nodePaths: existsSync('/opt/npm-tools/node_modules') ? ['/opt/npm-tools/node_modules'] : [],
  logLevel: 'warning',
});

const css = ['studio.css', 'studio-theme.css', 'guide.css', 'editor.css', 'bite.css'].map((f) => readFileSync(join(root, 'src/styles', f), 'utf8')).join('\n');
// The demo's files sit beside its page, so root paths to /studio-fonts and /studio-assets become relative.
writeFileSync(join(out, 'styles.css'), css.replace(/url\((['"]?)\/(studio-fonts|studio-assets)\//g, 'url($1$2/'));
cpSync(join(root, 'public/demo-assets'), join(out, 'demo-assets'), { recursive: true });
cpSync(join(root, 'public/studio-fonts'), join(out, 'studio-fonts'), { recursive: true });
cpSync(join(root, 'public/studio-assets'), join(out, 'studio-assets'), { recursive: true });
writeFileSync(
  join(out, 'index.html'),
  `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Brand Guide Builder</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Raleway:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400&family=Geist+Mono:wght@400;500&display=swap">
<link rel="stylesheet" href="styles.css">
</head>
<body>
<div id="root"></div>
<script src="app.js"></script>
</body>
</html>
`,
);
console.log('demo built');
