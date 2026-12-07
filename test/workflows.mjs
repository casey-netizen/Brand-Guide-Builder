// End-to-end checks for the Phase 1 acceptance criteria, run against the harness.
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
// Uses locally installed esbuild/playwright, or the global tools in the dev container.
const require = createRequire(existsSync('/opt/npm-tools/node_modules') ? '/opt/npm-tools/node_modules/' : import.meta.url);
const { chromium } = require('playwright');

const BASE = process.env.BASE ?? 'http://localhost:4317';
const B = 'brd_uptempo_demo';
let passed = 0;
const results = [];
async function step(name, fn) {
  try {
    await fn();
    passed++;
    results.push(`  ✓ ${name}`);
  } catch (e) {
    results.push(`  ✗ ${name}\n      ${String(e.message ?? e).split('\n')[0]}`);
  }
}
function expect(cond, msg) {
  if (!cond) throw new Error(msg);
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] });
// Simulated Google Fonts: every family exists in all weights except "Inter" has no Thin (100),
// and "Nonexistent Font" doesn't exist at all.
await ctx.route('https://fonts.googleapis.com/**', (route) => {
  const url = decodeURIComponent(route.request().url());
  const missing = url.includes('family=Nonexistent+Font') || (url.includes('family=Inter:') && url.includes('wght@0,100'));
  return missing ? route.fulfill({ status: 400, body: '' }) : route.fulfill({ status: 200, contentType: 'text/css', body: '/* ok */' });
});
await ctx.route('https://fonts.gstatic.com/**', (route) => route.fulfill({ status: 404, body: '' }));
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
const items = () => page.locator('[data-testid="section-item"]');
const titles = () => page.locator('[data-testid="section-item"] .sec-item__title').allTextContents();
const settle = () => page.waitForTimeout(500);

await step('1. Dashboard opens and lists the Uptempo demo brand', async () => {
  await page.goto(`${BASE}/studio`);
  await page.getByText('Uptempo Entertainment').first().waitFor();
  expect((await page.locator('[data-testid="brand-tile"]').count()) === 1, 'expected one brand tile');
});

await step('2. Opening the brand shows its workspace overview', async () => {
  await page.locator('[data-testid="brand-tile"]').first().click();
  await page.waitForURL(`**/studio/brands/${B}`);
  await page.getByRole('heading', { name: 'Brand settings' }).waitFor();
});

await step('3. Editor lists the 10 seeded sections', async () => {
  await page.getByRole('link', { name: 'Brand Guide', exact: true }).click();
  await page.waitForURL('**/editor');
  await items().first().waitFor();
  expect((await items().count()) === 10, `found ${await items().count()}`);
});

await step('4. Add a section from the section library', async () => {
  await page.getByRole('button', { name: 'Add section' }).click();
  await page.getByRole('menuitem', { name: /Custom Content/ }).click();
  expect((await items().count()) === 11, 'section count did not increase');
  const t = await titles();
  expect(t[10] === 'New Section', `last title was ${t[10]}`);
});

await step('5. Rename the section; list and canvas update', async () => {
  await page.getByTestId('section-title-input').fill('Testimonials');
  expect((await titles())[10] === 'Testimonials', 'list not updated');
  await page.locator('.canvas-section__tag', { hasText: 'Testimonials' }).waitFor({ state: 'attached' });
});

await step('6. Edit block text; canvas shows it', async () => {
  await page.getByTestId('heading-input').first().fill('What couples say');
  await page.locator('[data-testid="canvas"] .g-heading', { hasText: 'What couples say' }).waitFor();
});

await step('7. Change layout to Two column', async () => {
  await page.getByRole('button', { name: 'Two column' }).click();
  const layout = await page.locator('.canvas-section[data-selected="true"] .g-section').getAttribute('data-layout');
  expect(layout === 'two-column', `layout is ${layout}`);
});

await step('8. Drag-and-drop the new section to the top', async () => {
  await items().nth(10).locator('.sec-item__grip').dragTo(items().nth(0), { targetPosition: { x: 40, y: 4 } });
  const t = await titles();
  expect(t[0] === 'Testimonials', `order is now ${t.slice(0, 3).join(', ')}`);
});

await step('9. Move buttons reorder sections (keyboard-accessible path)', async () => {
  await items().nth(0).hover();
  await page.getByRole('button', { name: 'More actions for Testimonials' }).click();
  await page.getByRole('menuitem', { name: 'Move down' }).click();
  const t = await titles();
  expect(t[1] === 'Testimonials' && t[0] === 'Brand Guide', `order is ${t.slice(0, 3).join(', ')}`);
});

await step('10. Duplicate and delete a section', async () => {
  await items().nth(1).hover();
  await page.getByRole('button', { name: 'More actions for Testimonials' }).click();
  await page.getByRole('menuitem', { name: 'Duplicate' }).click();
  expect((await titles())[2] === 'Testimonials (copy)', 'duplicate missing');
  await items().nth(2).hover();
  await page.getByRole('button', { name: 'More actions for Testimonials (copy)' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Delete section' }).click();
  expect((await items().count()) === 11, 'delete failed');
});

await step('10b. Clicking a row selects it (and never triggers row actions)', async () => {
  await items().nth(5).click();
  expect((await items().nth(5).getAttribute('data-selected')) === 'true', 'row not selected');
  expect((await titles())[5] === 'Color', 'row order changed by a click');
});

await step('11. Hide a section from the client guide', async () => {
  await items().nth(9).hover();
  await page.getByRole('button', { name: 'Hide In Use' }).click();
  expect((await titles()).length === 11, 'hidden section should stay in the editor list');
});

await step('12. Theme: sharp corners + top navigation', async () => {
  await page.getByRole('button', { name: /Guide theme/ }).click();
  await page.getByRole('button', { name: 'Sharp' }).click();
  await page.getByRole('button', { name: 'Top bar' }).click();
  const r = await page.locator('[data-testid="canvas"] .guide').evaluate((el) => getComputedStyle(el).getPropertyValue('--g-radius'));
  expect(r.trim() === '0px', `radius ${r}`);
});

await step('13. Brand data: changing a HEX updates the palette everywhere', async () => {
  await page.getByRole('link', { name: 'Brand Data' }).click();
  // Colors show as cards; dragging one onto another swaps them.
  const cards = page.locator('#colors [data-testid="color-group"]').first().getByTestId('color-card');
  const names = async () => cards.locator('.color-card__name').allTextContents();
  const before = await names();
  await cards.nth(0).dragTo(cards.nth(1));
  await settle();
  const after = await names();
  expect(after[0] === before[1] && after[1] === before[0], `swap: ${before.slice(0, 2)} → ${after.slice(0, 2)}`);
  await cards.nth(0).dragTo(cards.nth(1));
  await settle();
  expect((await names())[0] === before[0], 'swap back');
  // Duplicate: the copy sits right after the original and opens for editing; then remove it.
  await cards.nth(0).click();
  await page.getByTestId('color-duplicate').click();
  await settle();
  const dup = await names();
  expect(dup.length === before.length + 1 && dup[1] === `${before[0]} copy`, `duplicate: ${dup.slice(0, 3)}`);
  const row = page.locator('#colors [data-testid="color-row"]').first();
  expect((await row.getByLabel('Name').inputValue()) === `${before[0]} copy`, 'copy not opened');
  expect((await row.getByLabel('HEX').inputValue()).toUpperCase() === (await cards.nth(0).locator('.color-card__hex').textContent()).toUpperCase(), 'copy HEX differs');
  await row.getByRole('button', { name: `Delete ${before[0]} copy` }).click();
  await page.getByRole('button', { name: 'Delete color' }).click();
  await settle();
  expect((await names()).join() === before.join(), 'copy not removed');
  await cards.first().click();
  const hex = page.locator('#colors [data-testid="color-row"]').first().getByLabel('HEX');
  await hex.fill('#222244');
  await hex.blur();
  await settle();
  await page.getByRole('link', { name: 'Brand Guide', exact: true }).click();
  await page.locator('[data-testid="canvas"] .g-spec__value', { hasText: '#222244' }).first().waitFor();
  const coverBg = await page.locator('[data-testid="canvas"] .g-section').first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(coverBg === 'rgb(34, 34, 68)', `cover background is ${coverBg}`);
});

await step('13b. Drag a color into an empty collection, then back into a spot in another (no swap)', async () => {
  await page.getByRole('link', { name: 'Brand Data' }).click();
  const groups = page.locator('#colors [data-testid="color-group"]');
  const startGroups = await groups.count();
  await page.getByRole('button', { name: 'Add collection' }).click();
  await settle();
  const fresh = groups.nth(startGroups);
  const first = groups.first().getByTestId('color-card');
  const names = async (g) => g.getByTestId('color-card').locator('.color-card__name').allTextContents();
  const before = await names(groups.first());
  // Real drag events (the collections are a screen apart, which trips up dragTo's mouse drag).
  const drag = async (from, to) => {
    const dt = await page.evaluateHandle(() => new DataTransfer());
    await from.dispatchEvent('dragstart', { dataTransfer: dt });
    await to.dispatchEvent('dragover', { dataTransfer: dt });
    await to.dispatchEvent('drop', { dataTransfer: dt });
    await from.dispatchEvent('dragend', { dataTransfer: dt }).catch(() => {});
  };
  // Into the empty collection: drop anywhere in it.
  await drag(first.nth(0).locator('..'), fresh.locator('.color-cards'));
  await settle();
  expect((await names(fresh)).join() === before[0], `empty collection got ${await names(fresh)}`);
  expect((await names(groups.first())).join() === before.slice(1).join(), 'original lost the wrong color');
  // Back onto the first card of the original: it slides in at the front, nothing swaps out.
  await drag(fresh.getByTestId('color-card').first().locator('..'), groups.first().getByTestId('color-card').first().locator('..'));
  await settle();
  expect((await names(groups.first())).join() === before.join(), `order now ${await names(groups.first())}`);
  expect((await names(fresh)).length === 0, 'new collection should be empty again');
  await fresh.getByRole('button', { name: /^Delete / }).click();
  await page.getByRole('button', { name: /Delete/ }).last().click();
  await settle();
  expect((await groups.count()) === startGroups, 'extra collection left behind');
});

await step('14. Hide an asset from clients in the library', async () => {
  await page.getByRole('link', { name: 'Assets' }).click();
  await page.locator('[data-testid="asset-card"]', { hasText: 'Heart Icon' }).click();
  await page.getByRole('switch', { name: /Visible in client guide/ }).click();
  await page.getByRole('switch', { name: /Hidden from client guide/ }).waitFor();
});

await step('15. Changes save and survive a refresh', async () => {
  await page.getByTestId('save-indicator').getByText('Saved in this browser').waitFor({ timeout: 3000 });
  await page.goto(`${BASE}/studio/brands/${B}/editor`);
  await items().first().waitFor();
  const t = await titles();
  expect(t.length === 11 && t[1] === 'Testimonials', `after reload: ${t.join(', ')}`);
  expect((await page.locator('[data-testid="canvas"] .g-heading', { hasText: 'What couples say' }).count()) === 1, 'heading text lost');
});

await step('15b. Brand Core: edit a pillar and a keyword in Brand Data', async () => {
  await page.getByRole('link', { name: 'Brand Data' }).click();
  await page.getByLabel('Pillar 1 name').fill('Read every room');
  await page.getByTestId('strategy-keywords').fill('Celebratory\nPolished\nNeon nights');
  await page.getByRole('button', { name: 'Add pillar' }).click();
  await page.getByLabel('Pillar 5 name').fill('Always on time');
  await settle();
});

await step('15c. Rich text: subheading, bold and bullets in Audience', async () => {
  const ed = page.getByTestId('strategy-audience');
  const tool = (name) => page.locator('.rte', { has: ed }).getByRole('button', { name });
  await ed.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Delete');
  // Start from a subheading (the cleared text may already be one).
  if ((await ed.evaluate(() => document.queryCommandValue('formatBlock'))) !== 'h3') await tool('Subheading').click();
  await page.keyboard.type('Demographics');
  await page.keyboard.press('Enter'); // back to a normal paragraph
  await tool('Bulleted list').click();
  await page.keyboard.type('Couples 26–40');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Weddings of 150');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter'); // leave the list
  await tool('Subheading').click();
  await page.keyboard.type('Needs');
  await page.keyboard.press('Enter');
  await tool(/^Bold/).click();
  await page.keyboard.type('Zero surprises');
  await settle();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bss.brandGuideBuilder.db.v1')).brands[0].strategy.audience);
  expect(saved === '<h3>Demographics</h3><ul><li>Couples 26–40</li><li>Weddings of 150</li></ul><h3>Needs</h3><p><strong>Zero surprises</strong></p>', `saved: ${saved}`);
});

await step('15d. Pasting cleans out unsafe or stray formatting', async () => {
  const ed = page.getByTestId('strategy-positioning');
  await ed.click();
  await page.keyboard.press('ControlOrMeta+a');
  await ed.evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData('text/html', '<p style="color:red;font-family:Comic Sans">Hello <span style="font-weight:700">world</span><img src=x onerror="window.__xss=1"><script>window.__xss=2</script></p>');
    dt.setData('text/plain', 'Hello world');
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await settle();
  const html = await page.evaluate(() => JSON.parse(localStorage.getItem('bss.brandGuideBuilder.db.v1')).brands[0].strategy.positioning);
  expect(!/style=|onerror|script|img|Comic/i.test(html), `unsafe markup kept: ${html}`);
  expect(/Hello <strong>world<\/strong>/.test(html), `formatting lost: ${html}`);
  expect((await page.evaluate(() => (window).__xss)) === undefined, 'pasted script ran');
});

await step('15e. Fonts: a Google family’s styles import automatically; deselecting works', async () => {
  await page.getByRole('button', { name: 'Add typeface' }).click();
  const card = page.locator('[data-testid="type-card"]').last();
  await card.getByText(/Imported 8 styles from Google Fonts/).waitFor({ timeout: 8000 });
  const chips = card.locator('.style-chip');
  expect((await chips.count()) === 8, `chips: ${await chips.count()}`);
  expect((await card.locator('.style-chip[aria-pressed="true"]').count()) === 8, 'not all imported styles selected');
  expect((await card.getByRole('switch', { name: /italic/i }).count()) === 0, 'italics toggle should be gone');
  await card.getByRole('button', { name: /^Semibold/ }).click();
  await settle();
  expect((await card.locator('.style-chip[aria-pressed="true"]').count()) === 7, 'deselect failed');
  await card.getByLabel('Family').fill('Nonexistent Font');
  await card.getByText(/wasn’t found on Google Fonts/).waitFor({ timeout: 8000 });
  expect((await chips.count()) === 9, 'unknown family should list every style to pick manually');
  page.once('dialog', () => {});
  await card.getByRole('button', { name: /Delete Nonexistent Font/ }).click();
  await page.getByRole('button', { name: 'Delete typeface' }).click();
});

await step('15g. Color collections: add one, add a color, guide shows it with a heading', async () => {
  await page.getByRole('button', { name: 'Add collection' }).click();
  const group = page.locator('[data-testid="color-group"]').last();
  await group.getByLabel('Collection name').fill('Mango Flavor');
  await group.getByRole('button', { name: 'Add color to Mango Flavor' }).click();
  await group.locator('[data-testid="color-row"]').first().getByLabel('Name').fill('Mango');
  const hex = group.locator('[data-testid="color-row"]').first().getByLabel('HEX');
  await hex.fill('#FFB020');
  await hex.blur();
  await settle();
});

await step('15h. Rich text: color selected words with a brand color', async () => {
  const ed = page.getByTestId('strategy-audience');
  await ed.locator('b, strong', { hasText: 'Zero surprises' }).first().selectText();
  await page.locator('.rte', { has: ed }).getByRole('button', { name: 'Text color' }).click();
  await page.locator('.rte', { has: ed }).getByRole('menuitem', { name: 'Teal' }).first().click();
  await settle();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bss.brandGuideBuilder.db.v1')).brands[0].strategy.audience);
  expect(/<span data-color="col_up_teal"><strong>Zero surprises<\/strong><\/span>|<strong><span data-color="col_up_teal">Zero surprises<\/span><\/strong>/.test(saved), `saved: ${saved}`);
});

await step('15f. Editor canvas lays out at real desktop and phone widths', async () => {
  await page.getByRole('link', { name: 'Brand Guide', exact: true }).click();
  const w = () => page.locator('[data-testid="canvas"] .guide').evaluate((el) => Math.round(el.getBoundingClientRect().width / Number(el.closest('[data-scale]').dataset.scale)));
  expect(Math.abs((await w()) - 1280) <= 3, `desktop canvas ${await w()}`);
  await page.locator('[aria-label="Canvas width"] button').nth(2).click();
  expect(Math.abs((await w()) - 390) <= 3, `phone canvas ${await w()}`);
  await page.locator('[aria-label="Canvas width"] button').nth(0).click();
});

await step('15i. Eyebrow is the section title and follows renames', async () => {
  const eyebrow = page.locator('[data-testid="canvas"] .canvas-section', { hasText: 'What couples say' }).locator('.g-eyebrow');
  expect((await eyebrow.textContent()) === 'Testimonials', `eyebrow: ${await eyebrow.textContent()}`);
});

await step('15j. Section text colors: Auto on dark is white; a chosen heading color applies', async () => {
  const coverHeading = page.locator('[data-testid="canvas"] .canvas-section').first().locator('.g-heading');
  expect((await coverHeading.evaluate((el) => getComputedStyle(el).color)) === 'rgb(255, 255, 255)', 'cover heading not white on dark');
  await items().nth(3).click(); // Our Story
  await page.getByRole('button', { name: 'Headings: Apricot' }).first().click();
  const storyHeading = page.locator('[data-testid="canvas"] .canvas-section[data-selected="true"] .g-heading');
  expect((await storyHeading.evaluate((el) => getComputedStyle(el).color)) === 'rgb(245, 205, 167)', 'heading color not applied');
  await page.getByText(/Hard to read on this background/).waitFor();
  const body = page.locator('[data-testid="canvas"] .canvas-section[data-selected="true"] .g-statement__text').first();
  expect((await body.evaluate((el) => getComputedStyle(el).color)) === 'rgb(20, 20, 20)', 'body text should stay Auto (near-black)');
});

const client = await ctx.newPage();
client.on('pageerror', (e) => errors.push(String(e)));

await step('16. Client guide reflects the draft (order, hidden section, theme)', async () => {
  await client.goto(`${BASE}/b/uptempo-entertainment`);
  await client.locator('.g-topbar').waitFor();
  const nav = await client.locator('.g-topbar__links .g-nav__link').allTextContents();
  expect(nav[1] === 'Testimonials', `nav: ${nav.join(', ')}`);
  expect(!nav.includes('In Use'), 'hidden section leaked to client');
  expect((await client.locator('.canvas-section, .pane-head, .insp').count()) === 0, 'editor UI leaked into client page');
});

await step('16b. Client guide shows its own story with pillars, then Brand Core (keywords, personality)', async () => {
  const story = client.locator('section[aria-label="Our Story"]');
  await story.waitFor();
  expect(/more than a DJ service/.test(await story.textContent()), 'Brand Guide story text missing');
  const core = client.locator('section[aria-label="Brand Core"]');
  expect((await core.locator('.g-pillar__title').count()) === 0, 'pillars still in Brand Core');
  const pillars = await story.locator('.g-pillar__title').allTextContents();
  expect(pillars.join('|') === 'Read every room|Easy to work with|Confident execution|Detail-driven|Always on time', `pillars: ${pillars.join('|')}`);
  const keywords = await core.locator('.g-statement__list li').allTextContents();
  expect(keywords.includes('Neon nights'), `keywords: ${keywords.join(', ')}`);
  const chips = await core.locator('.g-statement__list li').allTextContents();
  expect(chips.includes('Calm, confident, and in control'), `personality bubbles missing: ${chips.join(', ')}`);
  const order = await core.locator('.g-statement__label').allTextContents();
  expect(order.slice(0, 3).join('|') === 'Positioning|Audience & ideal customer|Voice & tone', `core order: ${order.join('|')}`);
  expect((await core.getByText('Audience & ideal customer').count()) === 1, 'audience missing');
  const cols = await core.locator('.g-rich-col h3').allTextContents();
  expect(cols.join('|').startsWith('Demographics|Needs'), `audience columns: ${cols.join('|')}`);
});

await step('16c. Client guide: collections with headings, colored text, eyebrows', async () => {
  const groups = await client.locator('[data-testid="palette-group"] h3').allTextContents();
  expect(groups.join('|') === 'Core Palette|Supporting Colors|Mango Flavor', `collections: ${groups.join('|')}`);
  const sizes = await client.locator('[data-testid="palette-group"]').evaluateAll((els) =>
    els.map((el) => `${el.hasAttribute('data-main') ? 'main' : '-'}:${el.querySelector('.g-palette')?.getAttribute('data-size')}`),
  );
  expect(sizes.join('|') === 'main:large|-:compact|-:compact', `palette sizes: ${sizes.join('|')}`);
  const [big, small] = await client.locator('[data-testid="palette-group"] .g-swatch__chip').evaluateAll((els) => [
    els[0].getBoundingClientRect().height,
    els[els.length - 1].getBoundingClientRect().height,
  ]);
  expect(big > small * 1.4, `main swatches not larger: ${big} vs ${small}`);
  const secCols = await client.locator('.g-palette-secondary').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
  expect(secCols === 2, `secondary palettes not in two columns on desktop: ${secCols}`);
  const colored = client.locator('section[aria-label="Brand Core"] .g-rich span', { hasText: 'Zero surprises' });
  expect((await colored.evaluate((el) => getComputedStyle(el).color)) === 'rgb(0, 139, 168)', 'colored text not shown');
  const eyebrow = await client.locator('section[aria-label="Brand Core"] .g-eyebrow').textContent();
  expect(eyebrow === 'Brand Core', `eyebrow: ${eyebrow}`);
});

await step('16d. Welcome section shows the last saved date', async () => {
  const line = client.locator('[data-testid="last-updated"]');
  expect((await line.count()) === 1, 'last-updated line missing');
  const text = await line.textContent();
  const today = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  expect(text === `Last updated on ${today}`, `last updated: ${text}`);
  const inCover = await line.evaluate((el) => el.closest('section')?.getAttribute('aria-label'));
  expect(inCover === 'Brand Guide', `shown in: ${inCover}`);
});

await step('16e. Logo rules, color pairings and type hierarchy render from brand data', async () => {
  const rules = client.locator('[data-testid="logo-rules"]');
  expect((await rules.count()) === 1, 'logo rules missing');
  expect((await rules.locator('.g-clear__x').count()) === 4, 'clear space should mark x on four sides');
  const misuse = await rules.locator('.g-misuse__item').count();
  expect(misuse === 6, `misuse examples: ${misuse}`);
  const loaded = await rules.locator('img').evaluateAll((imgs) => imgs.every((i) => i.complete && i.naturalWidth > 0));
  expect(loaded, 'a logo image in the rules failed to load');
  const pairs = client.locator('section[aria-label="Color"] [data-testid="color-pair"]');
  expect((await pairs.count()) >= 2, 'no color pairings');
  const ratings = await pairs.locator('.g-pair__rating strong').allTextContents();
  expect(ratings.every((r) => ['Use anytime', 'Headlines & large text only'].includes(r)), `ratings: ${ratings.join(', ')}`);
  // "Use anytime" pairings come first, and nothing below 3:1 is shown.
  const firstLarge = ratings.indexOf('Headlines & large text only');
  expect(firstLarge === -1 || ratings.slice(firstLarge).every((r) => r !== 'Use anytime'), `order: ${ratings.join(', ')}`);
  const ratios = await pairs.locator('.g-pair__rating').evaluateAll((els) => els.map((e) => parseFloat(e.textContent.split('·')[1])));
  expect(ratios.every((r) => r >= 3), `low-contrast pairing shown: ${ratios.join(', ')}`);
  const order = await client.locator('main section.g-section').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  expect(order.indexOf('Icons') >= 0 && order.indexOf('Icons') < order.indexOf('Imagery'), `Icons should come before Imagery: ${order.join('|')}`);
  const colorHeading = await client.locator('section[aria-label="Color"] .g-heading').first().textContent();
  expect(colorHeading === 'Your brand colors and how to use them', `color heading: ${colorHeading}`);
  const typeOrder = await client
    .locator('section[aria-label="Typography"]')
    .evaluate((s) => [...s.querySelectorAll('[data-testid="type-scale"], .g-types')].map((e) => (e.matches('.g-types') ? 'fonts' : 'scale')).join('>'));
  expect(typeOrder === 'scale>fonts', `type hierarchy should sit above the fonts: ${typeOrder}`);
  expect((await client.locator('.g-scale__row').count()) === 7, 'type levels');
});

await step('16g. Guide fonts: headings, subheadings (the Subhead text style) and body follow the brand', async () => {
  await client.goto(`${BASE}/b/uptempo-entertainment`);
  const v = await client.locator('.guide').first().evaluate((el) => {
    const cs = getComputedStyle(el);
    return ['--g-heading-font', '--g-sub-font', '--g-sub-weight', '--g-body-font'].map((k) => cs.getPropertyValue(k).trim());
  });
  expect(v[0].startsWith('"Arial Rounded MT Bold"'), `heading ${v[0]}`);
  expect(v[1].startsWith('"Avenir"') && v[2] === '900', `sub ${v[1]} ${v[2]}`);
  expect(v[3].startsWith('"Avenir"'), `body ${v[3]}`);
  const h3 = client.locator('.g-palette-group__head h3, .g-rule__head h3').first();
  const font = await h3.evaluate((el) => getComputedStyle(el).fontFamily + '|' + getComputedStyle(el).fontWeight);
  expect(font.startsWith('Avenir') && font.endsWith('|900'), `subheading drawn in ${font}`);
  const words = client.locator('.g-statement__list li, .g-statement__words li').first();
  const wf = await words.evaluate((el) => getComputedStyle(el).fontFamily + '|' + getComputedStyle(el).fontWeight);
  expect(wf.startsWith('Avenir') && wf.endsWith('|900'), `keywords/personality drawn in ${wf}`);
});

await step('16f. Editor: switch pairings to Pick and remove one; the guide follows', async () => {
  const before = await client.locator('section[aria-label="Color"] [data-testid="color-pair"]').count();
  await page.goto(`${BASE}/studio/brands/${B}/editor`);
  await items().filter({ hasText: 'Color' }).first().click();
  const card = page.locator('[data-testid="block-card"]', { hasText: 'Color pairings' });
  await card.locator('.block-card__toggle').click();
  await card.getByRole('radio', { name: 'Pick pairs' }).or(card.getByRole('button', { name: 'Pick pairs' })).click();
  const list = card.getByTestId('pair-list').locator('.list-card');
  expect((await list.count()) === before, `pick should start from the automatic pairs: ${await list.count()} vs ${before}`);
  await card.getByRole('button', { name: 'Remove pairing 1' }).click();
  await settle();
  await client.reload();
  const after = await client.locator('section[aria-label="Color"] [data-testid="color-pair"]').count();
  expect(after === before - 1, `pairs after removing one: ${after} (was ${before})`);
  // A hand-picked pair without enough contrast is hidden from the guide, with a warning in the editor.
  await card.getByRole('button', { name: 'Add pairing' }).click();
  const last = card.getByTestId('pair-list').locator('.list-card').last();
  await last.getByLabel('Text color').selectOption({ label: 'Aqua' });
  await last.getByLabel('Background color').selectOption({ label: 'Neutral Grey' });
  await last.getByText(/Too little contrast/).waitFor();
  await settle();
  await client.reload();
  expect((await client.locator('section[aria-label="Color"] [data-testid="color-pair"]').count()) === after, 'low-contrast pick should be hidden');
});

await step('16h. Color pickers: the brand colors, once each, A-Z (no reference palettes)', async () => {
  // Mango comes from the Mango Flavor collection an earlier step adds.
  const brandColors = ['Apricot', 'Aqua', 'Dark Indigo', 'Mango', 'Neutral Grey', 'Royal Blue', 'Teal', 'Uptempo Black'];
  const card = page.locator('[data-testid="block-card"]', { hasText: 'Color pairings' });
  const options = async () => card.getByTestId('pair-list').locator('.list-card').last().getByLabel('Text color').locator('option').allTextContents();
  let names = await options();
  expect(names.join() === brandColors.join(), `pairing options: ${names.join(', ')}`);
  // A copy of a color (same HEX) doesn't add a second choice.
  await page.getByRole('link', { name: 'Brand Data' }).click();
  const cards = page.locator('#colors [data-testid="color-group"]').first().getByTestId('color-card');
  await cards.filter({ hasText: 'Teal' }).first().click();
  await page.getByTestId('color-duplicate').click();
  await settle();
  await page.goto(`${BASE}/studio/brands/${B}/editor`);
  await items().filter({ hasText: 'Color' }).first().click();
  await card.locator('.block-card__toggle').click();
  names = await options();
  expect(names.join() === brandColors.join(), `after duplicating Teal: ${names.join(', ')}`);
  // Section background swatches: same list.
  await page.getByRole('radio', { name: 'Color', exact: true }).or(page.getByRole('button', { name: 'Color', exact: true })).first().click();
  const swatches = await page.locator('[aria-label="Background color"] .swatch-pick__btn').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  expect(swatches.join() === brandColors.join(), `background swatches: ${swatches.join(', ')}`);
  // Tidy up: page background back to Page, remove the copy.
  await page.getByRole('radio', { name: 'Page', exact: true }).or(page.getByRole('button', { name: 'Page', exact: true })).first().click();
  await page.getByRole('link', { name: 'Brand Data' }).click();
  await cards.filter({ hasText: 'Teal copy' }).click();
  await page.getByRole('button', { name: 'Delete Teal copy' }).click();
  await page.getByRole('button', { name: 'Delete color' }).click();
  await settle();
});

await step('17. Unpublished asset is absent from the client page', async () => {
  const files = await client.locator('[data-testid="library-file"] .g-file__name').allTextContents();
  expect(files.length > 0, 'no files listed');
  expect(!files.includes('Heart Icon'), 'hidden asset visible to client');
  const html = await client.content();
  expect(!html.includes('heart-icon'), 'hidden asset URL present in page');
});

await step('18. Copy a HEX value to the clipboard', async () => {
  await client.locator('.g-spec', { hasText: '#222244' }).first().click();
  await client.locator('.toast', { hasText: 'Copied' }).waitFor();
  const clip = await client.evaluate(() => navigator.clipboard.readText());
  expect(clip === '#222244', `clipboard has ${clip}`);
});

await step('19. Logo card: switch color version and download its PNG', async () => {
  const card = client.locator('[data-testid="logo-card"]', { hasText: 'Primary Logo' });
  await card.getByTestId('variant-select').selectOption('Reversed');
  const src = await card.locator('img').getAttribute('src');
  expect(src.includes('primary-logo-reversed'), `preview is ${src}`);
  const [dl] = await Promise.all([client.waitForEvent('download'), card.locator('a[download$=".png"]').click()]);
  expect(dl.suggestedFilename() === 'Uptempo Entertainment Primary Logo Reversed.png', dl.suggestedFilename());
  expect(statSync(await dl.path()).size > 1000, 'download is empty');
});

await step('19b. Download all builds a ZIP that mirrors the Drive folders', async () => {
  const [dl] = await Promise.all([client.waitForEvent('download'), client.getByTestId('download-all').click()]);
  expect(dl.suggestedFilename() === 'Uptempo Entertainment Brand Assets.zip', dl.suggestedFilename());
  const names = execFileSync('python3', ['-c', 'import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print("\\n".join(z.namelist()))', await dl.path()])
    .toString().trim().split('\n');
  const root = 'Uptempo Entertainment Brand Assets/';
  expect(names.every((n) => n.startsWith(root)), 'files outside the root folder');
  expect(names.includes(`${root}Logos/Primary Logos/Vector Files/Uptempo Entertainment Primary Logo Reversed.svg`), 'SVG not in Vector Files');
  expect(names.includes(`${root}Logos/Primary Logos/Uptempo Entertainment Primary Logo Reversed.png`), 'PNG not beside folder');
  expect(!names.some((n) => n.includes('Heart Icon')), 'hidden asset included in ZIP');
  expect(names.length === 65, `expected 65 files (71 minus 6 hidden), got ${names.length}`);
});

await step('19c. Library shows nested folders', async () => {
  const folders = await client.locator('[data-testid="library-folder"] .g-folder__name').allTextContents();
  expect(['Logos', 'Primary Logos', 'Horizontal Logos', 'Brand Marks', 'Icons', 'Patterns'].every((f) => folders.includes(f)), folders.join(', '));
});

await step('20. Section navigation scrolls to the section', async () => {
  await client.locator('.g-topbar__links .g-nav__link', { hasText: 'Color' }).click();
  await client.waitForTimeout(1200);
  const top = await client.locator('section[aria-label="Color"]').evaluate((el) => el.getBoundingClientRect().top);
  expect(Math.abs(top) < 120, `Color section top is ${top}`);
  expect(client.url().includes('#section-'), 'hash not updated');
});

await step('21. Images load on scroll (lazy loading works)', async () => {
  await client.locator('.g-topbar__links .g-nav__link', { hasText: 'Imagery' }).click();
  await client.waitForTimeout(1200);
  const ok = await client.locator('section[aria-label="Imagery"] img').evaluateAll((imgs) => imgs.every((i) => i.complete && i.naturalWidth > 0));
  expect(ok, 'images not loaded');
});

await step('22. Phone width: menu button opens section list', async () => {
  await client.setViewportSize({ width: 390, height: 844 });
  await client.getByRole('button', { name: 'Sections' }).click();
  await client.locator('#guide-mobile-menu .g-nav__link', { hasText: 'Typography' }).click();
  await client.waitForTimeout(1200);
  const top = await client.locator('section[aria-label="Typography"]').evaluate((el) => el.getBoundingClientRect().top);
  expect(Math.abs(top) < 140, `Typography top is ${top}`);
  const overflow = await client.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow <= 0, `page scrolls sideways by ${overflow}px`);
});

await step('23. Create a new brand', async () => {
  await page.goto(`${BASE}/studio`);
  await page.getByRole('button', { name: 'New brand' }).click();
  await page.getByRole('button', { name: 'Create brand' }).click();
  await page.getByText('Give the brand a name.').waitFor();
  await page.getByLabel('Brand name').fill('Uptempo Entertainment');
  await page.getByText('Another brand already uses this slug.').waitFor();
  await page.getByLabel('Brand name').fill('Northbound Coffee');
  await page.getByRole('button', { name: 'Create brand' }).click();
  await page.waitForURL(/\/studio\/brands\/brd_/);
  await page.locator('.ws-head__name', { hasText: 'Northbound Coffee' }).waitFor();
  await page.goto(`${BASE}/studio`);
  expect((await page.locator('[data-testid="brand-tile"]').count()) === 2, 'new brand not listed');
});

await step('24. New brand guide renders with empty states (no crash)', async () => {
  await client.setViewportSize({ width: 1280, height: 800 });
  await client.goto(`${BASE}/b/northbound-coffee`);
  await client.locator('.g-heading', { hasText: 'Northbound Coffee Brand Guidelines' }).waitFor();
});

await step('25. Unknown guide shows a friendly not-found', async () => {
  await client.goto(`${BASE}/b/does-not-exist`);
  await client.getByText('Guide not found').waitFor();
});

await step('25c. Uptempo Bite Guide: every page from the PDF renders, Brand Core shared', async () => {
  await client.setViewportSize({ width: 1280, height: 800 });
  await client.goto(`${BASE}/b/uptempo-entertainment/bite`);
  await client.getByTestId('bite-cover').waitFor();
  const types = await client.locator('main section.g-section').evaluateAll((els) => els.map((e) => e.getAttribute('data-type')));
  const expected = ['biteCover', 'intro', 'contents', 'current', 'core', 'journey', 'systems', 'growth', 'competitors', 'direction', 'direction', 'compare', 'packages', 'closing'];
  expect(expected.every((t) => types.includes(t)), `bite pages: ${types.join(', ')}`);
  // Brand Core comes from the same brand data as the Brand Guide (pillar edited in 15b).
  const pillars = await client.locator('section[data-type="core"] .g-pillar__title').allTextContents();
  expect(pillars.includes('Read every room'), `shared pillars: ${pillars.join('|')}`);
  expect((await client.getByTestId('package').count()) === 2, 'packages');
  expect((await client.locator('.g-contents li').count()) >= 9, 'contents list');
  // Direction palettes stay out of the Brand Guide.
  await client.goto(`${BASE}/b/uptempo-entertainment`);
  const groups = await client.locator('[data-testid="palette-group"] h3').allTextContents();
  expect(!groups.some((g) => /Electric Slide|Techno Party/.test(g)), `bite-only palettes leaked: ${groups.join('|')}`);
  // "Why this matters" notes open in place, and are gathered for print.
  const note = client.getByTestId('why-note').first();
  await note.locator('summary').click();
  expect(await note.evaluate((el) => el.open), 'note did not open');
  expect((await client.locator('.g-whys dt').count()) >= 5, 'Whys page missing topics');
});

await step('25d2. PDF: Brand Guide prints without downloads; both guides landscape by default', async () => {
  await client.goto(`${BASE}/b/uptempo-entertainment`);
  await client.locator('section[aria-label="Brand Guide"]').waitFor();
  const brandCss = await client.locator('style[media="print"]').last().textContent();
  expect(brandCss.includes('size: 11in 8.5in'), 'brand guide not landscape by default');
  await client.emulateMedia({ media: 'print' });
  const shown = await client.evaluate(() => ({
    downloads: [...document.querySelectorAll('.g-section[data-type="assets"]')].some((el) => getComputedStyle(el).display !== 'none'),
    buttons: [...document.querySelectorAll('.guide a, .guide button')].filter((el) => el.querySelector(':scope > svg[data-icon="download"]') && getComputedStyle(el).display !== 'none').length,
  }));
  await client.emulateMedia({ media: 'screen' });
  expect(!shown.downloads && shown.buttons === 0, `downloads in print: ${JSON.stringify(shown)}`);
  await client.goto(`${BASE}/b/uptempo-entertainment/bite`);
  await client.locator('.g-section').first().waitFor();
  const biteCss = await client.locator('style[media="print"]').last().textContent();
  expect(biteCss.includes('size: 11in 8.5in'), 'bite guide not landscape');
});

await step('25e. Collages: direction and competitor pages, notes you drag, the comparison page and PDF footers', async () => {
  await client.goto(`${BASE}/b/uptempo-entertainment/bite`);
  await client.getByTestId('bite-cover').waitFor();
  // Text left, collage right, with the palette strip down the edge on direction pages only.
  expect((await client.locator('section[data-type="direction"] .g-collage__palette').count()) === 2, 'direction palette strips');
  expect((await client.locator('section[data-type="competitors"] .g-collage__palette').count()) === 0, 'competitors have no strip');
  expect((await client.locator('section[data-type="competitors"] .g-collage__tile').count()) === 10, 'ten competitor tiles');
  const names = await client.locator('.g-compare__name').allTextContents();
  expect(names.join('|') === 'Electric Slide|Techno Party', `compare: ${names.join('|')}`);
  const contents = await client.locator('.g-contents li').allTextContents();
  expect(contents.some((c) => c.includes('Creative Direction: Techno Party')), `contents: ${contents.join('|')}`);
  // Every section gets its own PDF page with the brand · section footer.
  const css = await client.locator('style[media="print"]').last().textContent();
  expect(css.includes('Uptempo Entertainment  ·  Systems') && css.includes('counter(page)'), 'print footers');

  // In the editor: drag a note in the collage preview, and it lands in the guide.
  await page.goto(`${BASE}/studio/brands/${B}/bite`);
  await page.locator('[data-testid="section-item"]', { hasText: 'Creative Direction' }).first().click();
  await page.locator('[data-testid="block-card"]', { hasText: 'Collage' }).locator('.block-card__toggle').click();
  const note = page.getByTestId('collage-note').first();
  const box = await note.boundingBox();
  await page.mouse.move(box.x + 10, box.y + 8);
  await page.mouse.down();
  await page.mouse.move(box.x + 40, box.y - 60, { steps: 5 });
  await page.mouse.up();
  await settle();
  const saved = await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('bss.brandGuideBuilder.db.v1'));
    const sec = db.guideSections.find((x) => x.id === 'sec_bite_dir_1');
    return db.contentBlocks.find((b) => b.sectionId === sec.id && b.kind === 'collage').data.notes[0];
  });
  expect(saved.y < 54 && saved.x > 8, `note saved at ${saved.x},${saved.y}`);
  // Up to ten images.
  const add = page.getByRole('button', { name: /Add an image|Up to 10 images/ });
  for (let i = 0; i < 6; i++) if (await add.isEnabled()) await add.click();
  expect((await page.locator('.collage-tiles__btn').count()) === 10, 'ten tiles');
  expect(await add.isDisabled(), 'add stays disabled at ten');
});

await step('25h. Copy for Moxie: a package copies as a statement of work', async () => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  await page.goto(`${BASE}/studio/brands/${B}/bite`);
  await page.locator('[data-testid="section-item"]', { hasText: 'Let' }).first().click();
  await page.locator('[data-testid="block-card"]', { hasText: 'Packages' }).locator('.block-card__toggle').click();
  const box = page.getByTestId('moxie-copy');
  await box.getByRole('button', { name: /Foundation/ }).click();
  await box.getByRole('button', { name: /Copied/ }).waitFor();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text.startsWith('Foundation — $3,500') && text.includes('• Full Brand Identity'), `copied: ${text.slice(0, 120)}`);
});

await step('25i. Testimonials: Downriver case study after the packages; photo side is switchable', async () => {
  await client.goto(`${BASE}/b/uptempo-entertainment/bite`);
  await client.getByTestId('studio-page-testimonials').waitFor();
  const order = await client.locator('section.g-section').evaluateAll((els) => els.map((e) => e.getAttribute('data-type')));
  expect(order.indexOf('testimonials') === order.indexOf('packages') + 1, `order: ${order.join(',')}`);
  const t = client.getByTestId('studio-page-testimonials');
  expect((await t.locator('.b-testimonial').getAttribute('data-side')) === 'left', 'photo left');
  expect((await t.getByText('249 stores in 3 states').count()) === 1, 'stat bubble');
  expect((await t.getByRole('link', { name: /case study/ }).getAttribute('href')).includes('downriver-chip-co'), 'case study link');
  expect((await client.getByText('Casey Carter').count()) === 1, 'signature');
  await page.goto(`${BASE}/studio/settings`);
  await page.getByTestId('testimonial-list').getByRole('button', { name: 'Photo right' }).click();
  await settle();
  await client.goto(`${BASE}/b/uptempo-entertainment/bite`);
  await client.getByTestId('studio-page-testimonials').waitFor();
  expect((await client.locator('.b-testimonial').getAttribute('data-side')) === 'right', 'photo right after switching');
  await page.getByTestId('testimonial-list').getByRole('button', { name: 'Photo left' }).click();
  await settle();
});

await step('25f. Brand Data is split into Brand Bite and Brand Guide', async () => {
  await page.goto(`${BASE}/studio/brands/${B}/brand`);
  const parts = await page.locator('.data-part h2').allTextContents();
  expect(parts.join('|') === 'Brand Bite|Brand Guide', `parts: ${parts.join('|')}`);
  const directionGroups = await page.locator('#direction-palettes [data-testid="color-group"]').count();
  expect(directionGroups === 2, `direction palettes: ${directionGroups}`);
  const guideGroupNames = await page.locator('#colors .color-group__name').evaluateAll((els) => els.map((e) => e.value));
  expect(!guideGroupNames.some((n) => /Electric|Techno/.test(n)), `guide colors: ${guideGroupNames.join('|')}`);
});

await step('25g. Overview: stages you mark complete, and a checklist that ticks itself', async () => {
  await page.goto(`${BASE}/studio/brands/${B}`);
  const bite = page.getByTestId('stage-bite');
  await bite.getByText('In progress').waitFor();
  await bite.getByRole('button', { name: 'Mark complete' }).click();
  await bite.getByText(/Complete ·/).waitFor();
  await settle();
  await page.reload();
  await page.getByTestId('stage-bite').getByText(/Complete ·/).waitFor();
  await page.getByTestId('stage-bite').getByRole('button', { name: 'Mark in progress' }).click();
  await page.getByTestId('stage-bite').getByText('In progress').waitFor();
  // What's been added, with thumbnails, and what might be missing.
  expect((await page.getByTestId('check-primary-logo').locator('.checklist__thumbs > *').count()) === 1, 'logo thumbnail');
  expect((await page.getByTestId('missing-logo-icon').count()) === 0, 'no "Logo icon" item (not an asset category)');
  const groups = await page.getByTestId('checklist').locator('.checklist__group .checklist__group-label').allTextContents();
  expect(groups[0] === 'Strategy', `strategy first: ${groups.join('|')}`);
  // Dashboard: Uptempo has Brand Guide colors, so its tile is colored with its logo.
  await page.goto(`${BASE}/studio`);
  const tile = page.locator('[data-testid="brand-tile"]', { hasText: 'Uptempo' });
  expect((await tile.getAttribute('data-branded')) !== null, 'uptempo tile branded');
  expect((await tile.locator('.brand-tile__art img').count()) === 1, 'uptempo tile logo');
  // A brand with nothing yet: black tile, Bite Guide not started, everything listed as missing.
  const nb = page.locator('[data-testid="brand-tile"]', { hasText: 'Northbound Coffee' });
  expect((await nb.getAttribute('data-branded')) === null, 'new brand tile stays black');
  const bg = await nb.locator('.brand-tile__art').evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(bg === 'rgb(17, 17, 17)', `new brand tile color: ${bg}`);
  await nb.click();
  await page.getByTestId('stage-bite').getByText('Not started').waitFor();
  expect((await page.getByTestId('missing-primary-logo').count()) === 1, 'new brand missing logo');
});

await step('25d. Start a Bite Guide for a new brand; studio templates flow in', async () => {
  await page.goto(`${BASE}/studio/settings`);
  const intro = page.getByTestId('bite-templates').getByLabel('Title').first();
  await intro.fill('Why bite matters');
  await settle();
  const id = await page.evaluate(() => JSON.parse(localStorage.getItem('bss.brandGuideBuilder.db.v1')).brands.find((b) => b.slug === 'northbound-coffee').id);
  await page.goto(`${BASE}/studio/brands/${id}/bite`);
  await page.getByTestId('start-bite').click();
  await page.locator('[data-testid="section-item"]').first().waitFor();
  expect((await page.locator('[data-testid="section-item"]').count()) === 14, `new bite pages: ${await page.locator('[data-testid="section-item"]').count()}`);
  await settle();
  await client.goto(`${BASE}/b/northbound-coffee/bite`);
  await client.getByTestId('studio-page-intro').getByText('Why bite matters').waitFor();
  expect((await client.getByTestId('package').count()) === 2, 'packages copied from the studio template');
  // The Add section menu offers Bite pages, not Brand Guide ones.
  await page.getByRole('button', { name: 'Add section' }).first().click();
  const menu = await page.getByRole('menuitem').allTextContents();
  expect(menu.some((t) => t.includes('Creative Direction')) && !menu.some((t) => t.includes('Logo System')), `menu: ${menu.join(' / ')}`);
  await page.keyboard.press('Escape');
});

await step('25b. Renaming the studio in Settings updates every guide', async () => {
  await page.goto(`${BASE}/studio/settings`);
  await page.getByTestId('studio-name').fill('Storey & Co.');
  await page.getByTestId('studio-website').fill('brandstoreystudio.com');
  await settle();
  await client.goto(`${BASE}/b/uptempo-entertainment`);
  await client.getByText('Brand guide by Storey & Co.').first().waitFor({ state: 'attached', timeout: 3000 });
  expect((await client.getByText('Brand Storey Studio').count()) === 0, 'old studio name still shown');
  const href = await client.locator('.g-credit').first().getAttribute('href');
  expect(href === 'https://brandstoreystudio.com/', `credit link: ${href}`);
  await page.getByTestId('studio-name').fill('Brand Storey Studio');
  await settle();
});

await step('25j. Combine library items: tick two and Combine, or drag one onto another', async () => {
  await page.goto(`${BASE}/studio/brands/${B}/assets`);
  const cards = page.locator('[data-testid="asset-card"]');
  await cards.first().waitFor();
  const before = await cards.count();
  const card = (name) => cards.filter({ hasText: name });
  const versionsOf = async (name) => Number(((await card(name).locator('.asset-card__meta').textContent()) || '').match(/(\d+) versions/)?.[1] || 1);
  const calendar = await versionsOf('Calendar Icon');
  const heart = await versionsOf('Heart Icon');
  await page.getByRole('checkbox', { name: /Select .*Calendar Icon/ }).check({ force: true });
  await page.getByRole('checkbox', { name: /Select .*Heart Icon/ }).check({ force: true });
  await page.getByTestId('bulk-combine').click();
  await page.getByRole('radio', { name: /Calendar Icon/ }).check();
  await page.getByTestId('combine-confirm').click();
  await settle();
  expect((await cards.count()) === before - 1, `cards ${before} → ${await cards.count()}`);
  expect((await card('Heart Icon').count()) === 0, 'Heart Icon still listed');
  const after = await versionsOf('Calendar Icon');
  expect(after === calendar + heart, `expected ${calendar + heart} versions, got ${after}`);
  // Clashing version names are numbered, not lost.
  await card('Calendar Icon').click();
  await page.locator('.asset-detail').getByText(/Teal 2/).first().waitFor({ timeout: 3000 });

  // Drag: Location Icon onto Calendar Icon opens the dialog with Calendar kept.
  await card('Location Icon').locator('..').dragTo(card('Calendar Icon').locator('..'));
  await page.getByTestId('combine-confirm').filter({ hasText: 'Calendar Icon' }).click();
  await settle();
  expect((await cards.count()) === before - 2, 'drag did not combine');
  expect((await card('Location Icon').count()) === 0, 'Location Icon still listed');
});

await step('25k. Subfolders: Move to folder makes one (category follows); drag a card onto a folder', async () => {
  const cards = page.locator('[data-testid="asset-card"]');
  const card = (name) => cards.filter({ hasText: name });
  const navItem = (name) => page.locator('[data-testid="folder-nav-item"]').filter({ hasText: name });
  await card('Music Icon').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.getByRole('checkbox', { name: /Select .*Music Icon/ }).check({ force: true });
  await page.getByTestId('bulk-move').click();
  await page.getByTestId('move-folder').selectOption('Logos/Brand Marks');
  await page.getByTestId('move-subfolder').fill('Tagline Marks');
  await page.getByTestId('move-confirm').click();
  await settle();
  await navItem('Tagline Marks').waitFor();
  expect((await cards.count()) === 1 && (await card('Music Icon').count()) === 1, 'Tagline Marks folder should show just Music Icon');
  await card('Music Icon').click();
  const cat = await page.locator('.asset-detail select').first().inputValue();
  expect(cat === 'brand-marks', `category is ${cat}`);
  // Drag it back onto Icons in the sidebar; the empty subfolder disappears.
  await card('Music Icon').locator('..').dragTo(navItem(/^\s*Icons/).first());
  await settle();
  expect((await navItem('Tagline Marks').count()) === 0, 'empty subfolder still listed');
  await page.locator('.folder-nav__item', { hasText: 'All assets' }).click();
  await card('Music Icon').click();
  const cat2 = await page.locator('.asset-detail select').first().inputValue();
  expect(cat2 === 'icons', `category after drag is ${cat2}`);
});

await step('25l. Your own subcategories: New subfolder (even empty), type one on an item, remove an empty one', async () => {
  const cards = page.locator('[data-testid="asset-card"]');
  const card = (name) => cards.filter({ hasText: name });
  const navItem = (name) => page.locator('[data-testid="folder-nav-item"]').filter({ hasText: name });
  await page.locator('.folder-nav__item', { hasText: 'All assets' }).click();
  // A subfolder inside a category with nothing in it yet.
  await page.getByTestId('new-subfolder').click();
  await page.getByTestId('new-subfolder-parent').selectOption('Graphic Elements');
  await page.getByTestId('new-subfolder-name').fill('Dividers');
  await page.getByTestId('new-subfolder-create').click();
  await settle();
  await navItem('Dividers').waitFor();
  await page.getByText('Nothing in this folder yet.').waitFor();
  // It survives a refresh.
  await page.reload();
  await navItem('Dividers').waitFor();
  // Type a subcategory on an item.
  await page.locator('.folder-nav__item', { hasText: 'All assets' }).click();
  await card('Music Icon').click();
  const sub = page.getByTestId('asset-subcategory');
  await sub.fill('Line Icons');
  await sub.press('Enter');
  await settle();
  await navItem('Line Icons').waitFor();
  await navItem('Line Icons').click();
  expect((await cards.count()) === 1 && (await card('Music Icon').count()) === 1, 'Line Icons should hold Music Icon');
  const cat = await page.locator('.asset-detail select').first().inputValue();
  expect(cat === 'icons', `category changed to ${cat}`);
  // Clearing it moves the item back to the category's own folder.
  await card('Music Icon').click();
  await sub.fill('');
  await sub.press('Enter');
  await settle();
  expect((await navItem('Line Icons').count()) === 0, 'Line Icons still listed after clearing');
  // An empty folder you made can be removed.
  const row = page.locator('.folder-nav__row', { has: navItem('Dividers') });
  await row.hover();
  await row.getByRole('button', { name: 'Remove empty folder Dividers' }).click();
  await settle();
  expect((await navItem('Dividers').count()) === 0, 'Dividers still listed');
  // Clients never see empty folders.
  await client.goto(`${BASE}/b/uptempo-entertainment`);
  await client.locator('[data-testid="library-folder"]').first().waitFor({ state: 'attached' });
  const folders = await client.locator('[data-testid="library-folder"] .g-folder__name').allTextContents();
  expect(!folders.includes('Dividers') && !folders.includes('Graphic Elements'), folders.join(', '));
});

await step('26. Reset sample data restores the original demo', async () => {
  await page.goto(`${BASE}/studio/settings`);
  await page.getByRole('button', { name: 'Reset' }).click();
  await page.getByRole('button', { name: 'Reset everything' }).click();
  await page.goto(`${BASE}/studio`);
  expect((await page.locator('[data-testid="brand-tile"]').count()) === 1, 'reset did not restore');
});

console.log(results.join('\n'));
console.log(`\n${passed}/${results.length} passed`);
if (errors.length) console.log('Page errors:\n  ' + errors.join('\n  '));
await browser.close();
process.exit(passed === results.length && !errors.length ? 0 : 1);
