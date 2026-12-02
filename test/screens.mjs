// Visual smoke pass: loads each screen, records console errors, saves screenshots.
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { mkdirSync } from 'node:fs';
// Uses locally installed esbuild/playwright, or the global tools in the dev container.
const require = createRequire(existsSync('/opt/npm-tools/node_modules') ? '/opt/npm-tools/node_modules/' : import.meta.url);
const { chromium } = require('playwright');

const BASE = process.env.BASE ?? 'http://localhost:4317';
const OUT = new URL('./screenshots/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const B = 'brd_uptempo_demo';
const pages = (process.argv[2] ?? 'dashboard,overview,brand,assets,editor,preview,client,client-mobile,settings').split(',');
const routes = {
  dashboard: ['/studio', 1440, 900],
  overview: [`/studio/brands/${B}`, 1440, 900],
  brand: [`/studio/brands/${B}/brand`, 1440, 900],
  assets: [`/studio/brands/${B}/assets`, 1440, 900],
  editor: [`/studio/brands/${B}/editor`, 1440, 900],
  preview: [`/studio/brands/${B}/preview`, 1440, 900],
  client: ['/b/uptempo-entertainment', 1440, 900],
  'client-mobile': ['/b/uptempo-entertainment', 390, 844],
  settings: ['/studio/settings', 1440, 900],
};

const browser = await chromium.launch();
let failures = 0;
for (const name of pages) {
  const [path, w, h] = routes[name];
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text()) && !/ERR_|Failed to load resource/.test(m.text()) && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BASE + path);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}${name}.png`, fullPage: process.argv.includes('--full') });
  console.log(`${name}: ${errors.length ? 'ERRORS\n  ' + errors.join('\n  ') : 'ok'}`);
  failures += errors.length;
  await page.close();
}
await browser.close();
process.exit(failures ? 1 : 0);
