// Online-mode checks: sign in by email link, first save, edits saving online,
// reload, conflict protection and sign out. Runs against a fake Supabase.
//   node test/cloud.mjs
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startFakeSupabase } from './fake-supabase.mjs';

const require = createRequire(existsSync('/opt/npm-tools/node_modules') ? '/opt/npm-tools/node_modules/' : import.meta.url);
const { chromium } = require('playwright');
const here = dirname(fileURLToPath(import.meta.url));

const fake = await startFakeSupabase({ port: 4409 });
const PORT = 4329;
const BASE = `http://localhost:${PORT}`;
const harness = spawn('node', [join(here, 'harness/build.mjs'), '--serve'], {
  env: { ...process.env, PORT: String(PORT), HARNESS_OUT: join(here, '.build-cloud'), NEXT_PUBLIC_SUPABASE_URL: fake.url, NEXT_PUBLIC_SUPABASE_ANON_KEY: fake.key },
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
