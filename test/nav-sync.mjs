// Checks the guide menu highlights the section you clicked or scrolled to (desktop + phone).
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
const require = createRequire(existsSync('/opt/npm-tools/node_modules') ? '/opt/npm-tools/node_modules/' : import.meta.url);
const { chromium } = require('playwright');
const b = await chromium.launch();
let fails = 0;
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto((process.env.BASE ?? 'http://localhost:4317') + '/b/uptempo-entertainment'); await p.waitForTimeout(800);
  const mobile = w < 900;
  const navSel = mobile ? '#guide-mobile-menu .g-nav__link' : '.g-nav .g-nav__link';
  const labels = mobile
    ? await (async () => { await p.getByRole('button', { name: 'Sections' }).click(); const l = await p.locator(navSel).allTextContents(); await p.getByRole('button', { name: 'Sections' }).click(); return l; })()
    : await p.locator(navSel).allTextContents();
  for (const label of labels) {
    if (mobile) await p.getByRole('button', { name: 'Sections' }).click();
    await p.locator(navSel, { hasText: label }).first().click();
    await p.waitForTimeout(1100);
    const cur = await p.locator(`${mobile ? '.g-topbar' : '.g-nav'} [aria-current="true"]`).first().textContent().catch(() => null);
    const curMobile = mobile ? await p.evaluate(() => [...document.querySelectorAll('#guide-mobile-menu .g-nav__link')].find((a) => a.getAttribute('aria-current') === 'true')?.textContent) : cur;
    const got = mobile ? curMobile : cur;
    if (got !== label) { fails++; console.log(`${w}px clicked ${label} → highlighted ${got}`); }
  }
  // Manual scrolling: wheel to the middle of "Color", expect Color.
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.mouse.move(w / 2, h / 2);
  await p.mouse.wheel(0, 10);
  const top = await p.locator('section[aria-label="Color"]').evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
  await p.mouse.wheel(0, top + 300 - 10);
  await p.waitForTimeout(600);
  const got = await p.evaluate(() => [...document.querySelectorAll('.g-nav__link')].find((a) => a.getAttribute('aria-current') === 'true')?.textContent);
  if (got !== 'Color') { fails++; console.log(`${w}px manual scroll → ${got}`); }
  console.log(`${w}px: ${labels.length} links checked`);
  await p.close();
}
await b.close();
console.log(fails ? `${fails} problems` : 'all in sync');
process.exit(fails ? 1 : 0);
