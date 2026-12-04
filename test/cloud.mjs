// Online-mode checks: sign in by email link, first save, edits saving online,
// reload, conflict protection and sign out. Runs against a fake Supabase.
//   node test/cloud.mjs
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startFakeSupabase } from './fake-supabase.mjs';
import { startFakeFiles } from './fake-files.mjs';

const require = createRequire(existsSync('/opt/npm-tools/node_modules') ? '/opt/npm-tools/node_modules/' : import.meta.url);
const { chromium } = require('playwright');
const here = dirname(fileURLToPath(import.meta.url));

const fake = await startFakeSupabase({ port: 4409 });
const files = await startFakeFiles({ port: 4414, supabaseUrl: fake.url, supabaseKey: fake.key });
const PORT = 4329;
const BASE = `http://localhost:${PORT}`;
const harness = spawn('node', [join(here, 'harness/build.mjs'), '--serve'], {
  env: { ...process.env, PORT: String(PORT), HARNESS_OUT: join(here, '.build-cloud'), FILES_PROXY: 'http://localhost:4414', NEXT_PUBLIC_SUPABASE_URL: fake.url, NEXT_PUBLIC_SUPABASE_ANON_KEY: fake.key },
  stdio: ['ignore', 'pipe', 'inherit'],
});
await new Promise((r) => harness.stdout.on('data', (d) => String(d).includes('harness on') && r()));

let passed = 0;
const results = [];
async function step(name, fn) {
  try {
    await fn();
    passed++;
    results.push(`  ✓ ${name}`);
    console.log(`  ✓ ${name}`);
  } catch (e) {
    results.push(`  ✗ ${name}\n      ${String(e.message ?? e).split('\n')[0]}`);
    console.log(results.at(-1));
  }
}
const expect = (c, m) => {
  if (!c) throw new Error(m);
};
const server = async () => (await fetch(`${fake.url}/__state`)).json();
const until = async (fn, msg, ms = 6000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn()) return;
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(msg);
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
await ctx.route('https://fonts.gstatic.com/**', (r) => r.fulfill({ status: 404, body: '' }));
const page = await ctx.newPage();
page.setDefaultTimeout(8000);
page.on('console', (m) => m.type() === 'error' && console.log('    [console]', m.text()));
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

await step('1. Signed out: the studio shows the sign-in screen, not data', async () => {
  await page.goto(`${BASE}/studio`);
  await page.getByRole('heading', { name: 'Sign in' }).waitFor();
  expect((await page.locator('[data-testid="brand-tile"]').count()) === 0, 'brand tiles visible while signed out');
  expect((await page.getByTestId('signin-send').isDisabled()), 'send enabled with no email');
});

await step('2. An email without a login is refused with a plain message', async () => {
  await page.getByTestId('signin-email').fill('someone@else.com');
  await page.getByTestId('signin-send').click();
  await page.getByText('doesn’t have a login').waitFor();
});

await step('3. Your email gets a link; the screen says to check email', async () => {
  await page.getByTestId('signin-email').fill('casey@example.com');
  await page.getByTestId('signin-send').click();
  await page.getByTestId('link-sent').waitFor();
  expect((await server()).lastLink?.includes(`${BASE}/studio#access_token=`), 'link should return to /studio');
});

await step('4. Opening the link signs in, tidies the address bar and creates the studio online', async () => {
  await page.goto((await server()).lastLink);
  await page.locator('[data-testid="brand-tile"]').first().waitFor();
  expect(!page.url().includes('access_token'), 'tokens left in the address bar');
  await until(async () => (await server()).brands.length === 1, 'brand not saved online');
  const s = await server();
  expect(s.studios.length === 1 && s.studios[0].data.studio.name, 'studio row missing');
  expect(s.brands[0].id === 'brd_uptempo_demo' && s.brands[0].data.guides.length >= 1, 'brand row incomplete');
});

await step('5. Edits save online; the save label says Saved', async () => {
  await page.goto(`${BASE}/studio/brands/brd_uptempo_demo`);
  await page.getByLabel('Brand name').fill('Uptempo Online');
  await until(async () => (await server()).brands[0].name === 'Uptempo Online', 'rename not saved online');
  const b = (await server()).brands[0];
  expect(b.version >= 2 && b.data.brand.name === 'Uptempo Online', `version ${b.version}`);
  await page.getByText('Saved', { exact: true }).first().waitFor();
});

await step('6. Reloading stays signed in and loads from the database', async () => {
  await page.evaluate(() => localStorage.removeItem('bss.brandGuideBuilder.db.v1'));
  await page.goto(`${BASE}/studio`);
  await page.getByText('Uptempo Online').first().waitFor();
});

await step('7. Studio settings save online too', async () => {
  await page.goto(`${BASE}/studio/settings`);
  await page.getByTestId('studio-name').fill('Storey Test');
  await until(async () => (await server()).studios[0].data.studio.name === 'Storey Test', 'studio name not saved');
  await page.getByTestId('studio-name').fill('Brand Storey Studio');
  await until(async () => (await server()).studios[0].data.studio.name === 'Brand Storey Studio', 'studio name not restored');
});

await step('8. An expired session renews itself quietly', async () => {
  await fetch(`${fake.url}/__expire`);
  await page.goto(`${BASE}/studio/brands/brd_uptempo_demo`);
  await page.getByLabel('Brand name').fill('Uptempo Renewed');
  await until(async () => (await server()).brands[0].name === 'Uptempo Renewed', 'save after expiry failed');
});

await step('9. A change made elsewhere is never overwritten: a clear warning instead', async () => {
  await fetch(`${fake.url}/__bump?id=brd_uptempo_demo`);
  await page.getByLabel('Brand name').fill('Uptempo Stale');
  await page.getByText('was changed in another window').first().waitFor();
  expect((await server()).brands[0].name === 'Uptempo Renewed', 'stale save overwrote the database');
});

await step('10. A second window sees edits from the first (Preview stays live)', async () => {
  await page.goto(`${BASE}/studio/brands/brd_uptempo_demo`); // reload picks up the latest version
  await page.getByLabel('Brand name').waitFor();
  const other = await ctx.newPage();
  await other.goto(`${BASE}/studio`);
  await other.getByText('Uptempo Renewed').first().waitFor();
  await page.getByLabel('Brand name').fill('Uptempo Live');
  await other.getByText('Uptempo Live').first().waitFor();
  await until(async () => (await server()).brands[0].name === 'Uptempo Live', 'not saved');
  await other.close();
});

await step('11. Deleting a brand removes its row online', async () => {
  await page.goto(`${BASE}/studio`);
  await page.getByRole('button', { name: /New brand/ }).first().click();
  await page.getByLabel('Brand name').fill('Northbound Coffee');
  await page.getByRole('button', { name: /Create brand/ }).click();
  await until(async () => (await server()).brands.length === 2, 'new brand not saved');
  await page.getByRole('button', { name: 'Delete brand' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete brand' }).click();
  await until(async () => (await server()).brands.length === 1, 'brand row not deleted');
});

const DEMO = join(here, '..', 'public/demo-assets/uptempo');
const B = 'brd_uptempo_demo';

await step('U1. Library upload: a batch named like your Drive files becomes items with color versions, reviewed first', async () => {
  await page.goto(`${BASE}/studio/brands/${B}/assets`);
  const svg = readFileSync(join(DEMO, 'brand-mark-full-color.svg'));
  const png = readFileSync(join(DEMO, 'brand-mark-white.png'));
  await page.getByTestId('upload-files-input').setInputFiles([
    { name: 'Northstar Studio Wordmark Dark Teal Logo.svg', mimeType: 'image/svg+xml', buffer: svg },
    { name: 'Northstar Studio Wordmark Dark Teal Logo.png', mimeType: 'image/png', buffer: png },
    { name: 'Northstar Studio Wordmark White Logo.png', mimeType: 'image/png', buffer: png },
    { name: 'Northstar Studio Vertical Orange Logo.svg', mimeType: 'image/svg+xml', buffer: svg },
  ]);
  const dialog = page.getByRole('dialog');
  await dialog.getByText('Review your upload').waitFor();
  expect((await dialog.getByTestId('review-item').count()) === 2, `items: ${await dialog.getByTestId('review-item').count()}`);
  expect((await dialog.getByTestId('upload-category').inputValue()) === 'primary-logos', 'category guess');
  expect(files.objects.size === 0, 'uploaded before confirming');
  await dialog.getByTestId('review-item').first().getByLabel('Item name').fill('Northstar Wordmark');
  await dialog.getByTestId('upload-confirm').click();
  await page.getByText('Added 2 items (4 files).').waitFor();
  expect(files.objects.size === 4, `stored ${files.objects.size}`);
  const panel = page.getByLabel('Asset details');
  expect((await panel.getByLabel('Name', { exact: true }).inputValue()) === 'Northstar Wordmark', 'item name');
  await panel.locator('.variant-list').getByRole('button', { name: 'Dark Teal' }).waitFor();
  await panel.locator('.variant-list').getByRole('button', { name: 'White' }).waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll('.asset-detail img')].some((i) => i.complete && i.naturalWidth > 0 && i.src.includes('/f/s/')));
  await until(async () => (await server()).brands[0].data.brandAssets.some((a) => a.name === 'Northstar Wordmark' && a.files.length === 3 && a.files.some((f) => f.path === 'Logos/Primary Logos/Vector Files/Northstar Studio Wordmark Dark Teal Logo.svg')), 'item not saved online');
  // "Cancel" uploads nothing.
  await page.getByTestId('upload-files-input').setInputFiles([{ name: 'Spare.png', mimeType: 'image/png', buffer: png }]);
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  expect(files.objects.size === 4, 'cancel uploaded');
});

await step('U1b. Review: tick items to combine them into one', async () => {
  const png = readFileSync(join(DEMO, 'brand-mark-white.png'));
  await page.getByTestId('upload-files-input').setInputFiles([
    { name: 'Sun Illustration.png', mimeType: 'image/png', buffer: png },
    { name: 'Moon Illustration.png', mimeType: 'image/png', buffer: png },
  ]);
  const dialog = page.getByRole('dialog');
  expect((await dialog.getByTestId('review-item').count()) === 2, 'two items before combining');
  await dialog.getByLabel('Combine Sun Illustration').check();
  await dialog.getByLabel('Combine Moon Illustration').check();
  await dialog.getByTestId('combine-items').click();
  expect((await dialog.getByTestId('review-item').count()) === 1, 'combined');
  await dialog.getByTestId('review-item').getByLabel('Item name').fill('Sky Illustrations');
  await dialog.getByTestId('upload-confirm').click();
  await page.getByText('Added 1 item (2 files).').waitFor();
  await until(async () => (await server()).brands[0].data.brandAssets.some((a) => a.name === 'Sky Illustrations' && a.files.map((f) => f.variant).sort().join('|') === 'Full Color|Moon Illustration'), 'combined item not saved');
  await page.locator('[data-testid="asset-card"]', { hasText: 'Northstar Wordmark' }).click();
});

await step('U1c. Changing an item’s category moves it to that category’s folder (and its download paths)', async () => {
  const panel = page.getByLabel('Asset details');
  await page.locator('[data-testid="asset-card"]', { hasText: 'Sky Illustrations' }).click();
  await panel.getByLabel('Category', { exact: true }).selectOption('illustrations');
  await until(async () => {
    const a = (await server()).brands[0].data.brandAssets.find((x) => x.name === 'Sky Illustrations');
    return a && a.folder === 'Illustrations' && a.files.every((f) => f.path.startsWith('Illustrations/'));
  }, 'not moved');
  await page.locator('[data-testid="folder-nav-item"]', { hasText: 'Illustrations' }).first().waitFor();
  await page.locator('[data-testid="asset-card"]', { hasText: 'Northstar Wordmark' }).click();
});

await step('U2. Stored files are served safely, and uploads need a sign-in', async () => {
  const key = [...files.objects.keys()].find((k) => k.endsWith('.svg'));
  const r = await fetch(`${BASE}/f/${key.split('/').map(encodeURIComponent).join('/')}`);
  expect(r.ok && /sandbox/.test(r.headers.get('content-security-policy') ?? ''), 'served without protection');
  const bad = await fetch(`${BASE}/api/files/${key.split('/').map(encodeURIComponent).join('/')}`, { method: 'PUT', body: 'x' });
  expect(bad.status === 401, `unsigned upload got ${bad.status}`);
  const guess = await fetch(`${BASE}/f/s/22222222-2222-4222-8222-222222222222/public/abcdefghijkl/nope.png`);
  expect(guess.status === 404, 'missing file');
});

await step('U3. Upload a version adds to the selected item', async () => {
  const panel = page.getByLabel('Asset details');
  await page.getByTestId('upload-version-input').setInputFiles([{ name: 'Northstar Studio Wordmark Black Logo.png', mimeType: 'image/png', buffer: readFileSync(join(DEMO, 'brand-mark-dark-indigo.png')) }]);
  await page.getByText('Added 1 file to Northstar Wordmark.').waitFor();
  await panel.locator('.variant-list').getByRole('button', { name: 'Black' }).waitFor();
  expect(files.objects.size === 7, `stored ${files.objects.size}`);
  await until(async () => (await server()).brands[0].data.brandAssets.some((a) => a.name === 'Northstar Wordmark' && a.files.length === 4), 'version not saved online');
  // Choose which version is the main preview.
  await panel.locator('.variant-list').getByRole('button', { name: 'Black' }).click();
  await panel.getByTestId('set-cover').click();
  await until(async () => (await server()).brands[0].data.brandAssets.find((x) => x.name === 'Northstar Wordmark')?.coverVariant === 'Black', 'main preview not saved');
  await panel.getByText('Black is the main preview').waitFor();
});

await step('U4. Collage upload fills empty tiles; images stay off the client’s downloads but show on the page', async () => {
  await page.goto(`${BASE}/studio/brands/${B}/bite`);
  await page.locator('[data-testid="section-item"]', { hasText: 'Creative Direction' }).first().click();
  await page.locator('[data-testid="block-card"]', { hasText: 'Collage' }).locator('.block-card__toggle').click();
  const before = await page.locator('.collage-tiles__btn').count();
  await page.getByTestId('collage-upload-input').setInputFiles([
    { name: 'Moodboard One.png', mimeType: 'image/png', buffer: readFileSync(join(DEMO, 'brand-mark-full-color.png')) },
    { name: 'Moodboard Two.png', mimeType: 'image/png', buffer: readFileSync(join(DEMO, 'brand-mark-white.png')) },
  ]);
  await until(async () => (await page.locator('.collage-tiles__btn').count()) >= Math.min(before + 2, 10) || before === 10, 'tiles not added', 10000);
  await until(async () => {
    const b = (await server()).brands[0].data;
    const hidden = b.brandAssets.filter((a) => a.folder === 'Collage Images');
    return hidden.length === 2 && hidden.every((a) => !a.published) && b.contentBlocks.some((x) => x.kind === 'collage' && x.data.tiles.some((t) => t.assetId === hidden[0].id));
  }, 'collage images not saved');
  const kinds = [...files.objects.values()].slice(-2).map((o) => o.httpMetadata.contentType);
  expect(kinds.every((k) => k === 'image/webp'), `collage images not optimized: ${kinds}`);
  const client = await ctx.newPage();
  await client.goto(`${BASE}/b/uptempo-entertainment/bite`);
  await client.locator('section[data-type="direction"] .g-collage__tile img[src*="/f/s/"]').first().waitFor({ state: 'attached', timeout: 10000 });
  await client.close();
});

await step('U5. Font files and licence: client downloads only what the licence allows', async () => {
  await page.goto(`${BASE}/studio/brands/${B}/brand`);
  const card = page.locator('[data-testid="type-card"]').first();
  await card.getByTestId('upload-font-files-input').setInputFiles([{ name: 'Northstar-Bold.otf', mimeType: 'font/otf', buffer: Buffer.from('OTTO fake font') }]);
  await page.getByText('Added 1 font file.').waitFor();
  await card.getByTestId('upload-license-input').setInputFiles([{ name: 'EULA.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 fake') }]);
  await page.getByText('Licence uploaded.').waitFor();
  await until(async () => (await server()).brands[0].data.brandTypefaces[0].licenseFile, 'licence not saved');
  const client = await ctx.newPage();
  client.setDefaultTimeout(8000);
  await client.goto(`${BASE}/b/uptempo-entertainment`);
  await client.locator('.g-fonts').first().waitFor();
  expect((await client.getByTestId('fonts-download-all').count()) === 0, 'download offered before the licence allows it');
  // The uploaded file shows the guide in that font, even before downloads are allowed.
  const family = (await server()).brands[0].data.brandTypefaces[0].family;
  const faces = await client.evaluate(() => [...document.querySelectorAll('style[data-brand-fonts]')].map((s) => s.textContent).join(''));
  expect(faces.includes(`font-family:"${family}"`) && faces.includes('font-weight:700') && faces.includes('format("opentype")'), `font not loaded: ${faces}`);
  await card.getByRole('switch', { name: /allows clients to download/ }).click();
  await until(async () => (await server()).brands[0].data.brandTypefaces[0].filesDownloadable === true, 'switch not saved');
  await client.reload();
  await client.getByTestId('fonts-download-all').first().waitFor();
  const label = await client.getByTestId('fonts-download-all').first().textContent();
  expect(/1 file/.test(label), `licence included without sharing: ${label}`);
  await card.getByRole('switch', { name: /Include the licence/ }).click();
  await until(async () => (await server()).brands[0].data.brandTypefaces[0].shareLicense === true, 'share not saved');
  await client.reload();
  await client.getByTestId('fonts-download-all').first().filter({ hasText: '2 files' }).waitFor();
  const [download] = await Promise.all([client.waitForEvent('download'), client.getByTestId('fonts-download-all').first().click()]);
  expect(/Fonts\.zip$/.test(download.suggestedFilename()), download.suggestedFilename());
  await client.close();
});

await step('U6. Storage meter shows what’s stored', async () => {
  await page.goto(`${BASE}/studio/settings`);
  await page.getByTestId('storage-meter').getByText(/of 10 GB free · 11 files/).waitFor();
});

await step('U7. Tick several items and delete them together; their files leave storage', async () => {
  await page.goto(`${BASE}/studio/brands/${B}/assets`);
  await page.getByLabel('Select Northstar Wordmark').waitFor();
  const before = await page.getByTestId('asset-card').count();
  await page.getByLabel('Select Northstar Wordmark').check();
  await page.getByLabel('Select Sky Illustrations').check();
  await page.getByText('2 selected').waitFor();
  await page.getByTestId('bulk-delete').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete 2' }).click();
  await until(async () => (await page.getByTestId('asset-card').count()) === before - 2, 'cards not removed');
  await until(async () => files.objects.size === 5, `files left: ${[...files.objects.keys()].map((k) => k.split('/').pop()).join(', ')}`);
  await until(async () => !(await server()).brands[0].data.brandAssets.some((a) => a.name === 'Sky Illustrations' || a.name === 'Northstar Wordmark'), 'not deleted online');
});

await step('U1d. A whole Brand Assets folder sorts itself into categories by its subfolders', async () => {
  const { mkdirSync, writeFileSync: write, rmSync } = await import('node:fs');
  const root = '/tmp/bgb-brand-assets/Brand Assets';
  rmSync('/tmp/bgb-brand-assets', { recursive: true, force: true });
  const png = readFileSync(join(DEMO, 'brand-mark-dark-indigo.png'));
  const files = {
    'Logos/Secondary Logos/Orbit Horizontal Logo.png': png,
    'Logos/Secondary Logos/Vector Files/Orbit Horizontal Logo.svg': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"/>',
    'Icons/Orbit Star Icon.png': png,
    'Patterns/Orbit Wave Pattern.png': png,
  };
  for (const [rel, body] of Object.entries(files)) {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    write(join(root, rel), body);
  }
  await page.getByTestId('upload-folder-input').setInputFiles(root);
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Sort automatically' }).waitFor();
  await page.screenshot({ path: '/tmp/review.png' });
  const cats = await dialog.getByTestId('review-item-category').evaluateAll((els) => els.map((e) => e.value).sort().join('|'));
  expect(cats === 'icons|patterns-textures|secondary-logos', `categories: ${cats}`);
  await page.getByTestId('upload-confirm').click();
  await page.getByText('Added 3 items (4 files).').waitFor();
  await until(async () => {
    const assets = (await server()).brands[0].data.brandAssets;
    const find = (n) => assets.find((a) => a.name === n);
    return (
      find('Orbit Horizontal Logo')?.category === 'secondary-logos' &&
      find('Orbit Horizontal Logo').files.some((f) => f.path === 'Logos/Secondary Logos/Vector Files/Orbit Horizontal Logo.svg') &&
      find('Orbit Star Icon')?.category === 'icons' &&
      find('Orbit Wave Pattern')?.category === 'patterns-textures'
    );
  }, 'sorted items not saved');
  rmSync('/tmp/bgb-brand-assets', { recursive: true, force: true });
});

await step('P1. Publish a guide: the client opens it at the brand’s own link without signing in', async () => {
  await page.goto(`${BASE}/studio/brands/${B}/share`);
  const card = page.getByTestId('share-brand');
  await card.getByText('Not published').waitFor();
  expect((await page.getByTestId('share-url-brand').textContent()).endsWith('/uptempo-entertainment'), 'link should be /uptempo-entertainment');
  await page.getByTestId('publish-brand').click();
  await card.getByTestId('share-live').filter({ hasText: 'version 1' }).waitFor();
  const visitor = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const client = await visitor.newPage();
  await client.goto(`${BASE}/uptempo-entertainment`);
  await client.locator('.guide').waitFor();
  expect((await client.getByRole('heading', { name: 'Sign in' }).count()) === 0, 'asked to sign in');
  // Clients can download it as a PDF from the menu.
  const pdf = client.getByTestId('guide-download-pdf').first();
  expect((await pdf.getAttribute('href')) === '/uptempo-entertainment?print=1', `pdf link: ${await pdf.getAttribute('href')}`);
  await client.screenshot({ path: '/tmp/published.png' });
  await client.goto(`${BASE}/uptempo-entertainment/bite`);
  await client.getByTestId('guide-unavailable').waitFor();
  await visitor.close();
  // Link previews (iMessage, Slack, email) read the page's title and image before any app code runs.
  const html = await (await fetch('http://localhost:4414/uptempo-entertainment')).text();
  expect(/<meta property="og:title" content="Brand Guide for Uptempo[^"]* by Brand Storey Studio">/.test(html), `og title: ${html.slice(0, 400)}`);
  const image = /og:image" content="([^"]+)"/.exec(html)?.[1] ?? '';
  expect(image.includes('/api/g/uptempo-entertainment/brand/preview.png'), `og image: ${image}`);
  const png = await fetch(`http://localhost:4414${new URL(image).pathname}`);
  expect(png.status === 200 && png.headers.get('content-type') === 'image/png', `preview image: ${png.status}`);
  (await import('node:fs')).writeFileSync('/tmp/og-brand.png', Buffer.from(await png.arrayBuffer()));
  const unpublished = await (await fetch('http://localhost:4414/uptempo-entertainment/bite')).text();
  expect(!unpublished.includes('og:title'), 'unpublished guide has a preview');
  expect(!(await (await fetch('http://localhost:4414/studio')).text()).includes('og:title'), 'studio page has a preview');
});

await step('P2. Later edits stay private until you publish again; older versions can go live again', async () => {
  await page.goto(`${BASE}/studio/brands/${B}`);
  const name = page.getByLabel('Brand name');
  await name.fill('Uptempo Published Two');
  await until(async () => (await server()).brands[0].name === 'Uptempo Published Two', 'rename not saved');
  const peek = async () => (await (await fetch(`${BASE}/api/g/uptempo-entertainment/brand?preview=1`)).json()).brand.name;
  expect((await peek()) !== 'Uptempo Published Two', 'unpublished edit is visible to clients');
  await page.goto(`${BASE}/studio/brands/${B}/share`);
  const card = page.getByTestId('share-brand');
  await page.getByTestId('publish-brand').click();
  await card.getByTestId('share-live').filter({ hasText: 'version 2' }).waitFor();
  expect((await peek()) === 'Uptempo Published Two', 'publish didn’t update the client copy');
  await card.getByText('Version history (2)').click();
  await card.getByRole('button', { name: 'Make live' }).click();
  await card.getByTestId('share-live').filter({ hasText: 'version 1' }).waitFor();
  expect((await peek()) !== 'Uptempo Published Two', 'version 1 not live');
  await card.getByRole('button', { name: 'View' }).first().click();
  await page.getByText('version 2 · what clients saw').waitFor();
  await page.getByRole('button', { name: 'Back to Publishing' }).click();
  await page.goto(`${BASE}/studio/brands/${B}`);
  await page.getByLabel('Brand name').fill('Uptempo Entertainment');
  await until(async () => (await server()).brands[0].name === 'Uptempo Entertainment', 'rename back not saved');
});

await step('P3. A password, when set, is asked once per device; wrong ones are refused', async () => {
  await page.goto(`${BASE}/studio/brands/${B}/share`);
  const card = page.getByTestId('share-brand');
  await card.getByRole('switch', { name: 'Password protect' }).click();
  await page.getByTestId('password-brand').fill('tempo123');
  await card.getByRole('button', { name: 'Save password' }).click();
  await card.getByText('Change password').waitFor();
  const stored = JSON.stringify([...files.objects.entries()].filter(([k]) => k.includes('meta.json')).map(([, o]) => new TextDecoder().decode(o.data)));
  expect(!stored.includes('tempo123'), 'password stored as plain text');
  const visitor = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const client = await visitor.newPage();
  await client.goto(`${BASE}/uptempo-entertainment`);
  await client.getByText('Brand Guide By').waitFor();
  expect((await client.getByTestId('forgot-password').getAttribute('href')).startsWith('mailto:'), 'forgot link');
  await client.screenshot({ path: '/tmp/password.png' });
  await client.getByTestId('guide-password').fill('wrong');
  await client.getByTestId('guide-unlock').click();
  await client.getByText('That password isn’t right.').waitFor();
  expect((await client.locator('.guide').count()) === 0, 'guide shown with a wrong password');
  await client.getByTestId('guide-password').fill('tempo123');
  await client.getByTestId('guide-unlock').click();
  await client.locator('.guide').waitFor();
  await client.reload();
  await client.locator('.guide').waitFor();
  expect((await client.getByTestId('guide-password').count()) === 0, 'asked again after unlocking');
  // The guide copy itself is refused without the password.
  expect((await fetch(`${BASE}/api/g/uptempo-entertainment/brand`)).status === 401, 'copy readable without the password');
  // Removing the password makes it public again.
  await card.getByRole('switch', { name: 'Password protect' }).click();
  await until(async () => (await fetch(`${BASE}/api/g/uptempo-entertainment/brand?preview=1`)).status === 200, 'still locked after removing the password');
  await visitor.close();
});

await step('P4. Turning the link off hides the guide; turning it back on restores it', async () => {
  const card = page.getByTestId('share-brand');
  await card.getByRole('button', { name: 'Turn off link' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Turn off link' }).click();
  await card.getByText('Link turned off').waitFor();
  expect((await fetch(`${BASE}/api/g/uptempo-entertainment/brand`)).status === 404, 'guide still served');
  await card.getByRole('button', { name: 'Turn link back on' }).click();
  await card.getByTestId('share-live').waitFor();
  const res = await fetch(`${BASE}/api/g/uptempo-entertainment/brand`);
  expect(res.status === 200, `not back: ${res.status}`);
  const status = await (await fetch(`${BASE}/api/publish/uptempo-entertainment/brand`)).json();
  expect(status.error, 'studio status readable without signing in');
});

await step('12. Sign out returns to the sign-in screen and forgets the session', async () => {
  await page.goto(`${BASE}/studio`);
  await page.getByTestId('sign-out').click();
  await page.getByRole('heading', { name: 'Sign in' }).waitFor();
  expect((await page.evaluate(() => localStorage.getItem('bss.brandGuideBuilder.session.v1'))) === null, 'session kept');
  await page.goto(`${BASE}/b/uptempo`);
  await page.getByRole('heading', { name: 'Sign in' }).waitFor();
});

await step('13. A used or expired link explains itself', async () => {
  await page.goto(`${BASE}/studio#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired`);
  await page.getByText('expired or was already used').waitFor();
  expect(!page.url().includes('error'), 'error left in address bar');
});

await step('14. No page errors', async () => {
  expect(errors.length === 0, errors.join(' | '));
});

console.log(`\n${passed}/${results.length} passed`);
await browser.close();
harness.kill();
fake.server.close();
process.exit(passed === results.length ? 0 : 1);
