// (Dev tool; needs sharp.) Generates DEMO placeholder assets for Uptempo in Brand Storey Studio's delivery structure:
//   <Folder>/<Name> <Variant>.png  and  <Folder>/Vector Files/<Name> <Variant>.svg
// Writes files flat (slugged) into public/, plus a TypeScript manifest used by the seed data.
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync, rmSync, statSync } from 'node:fs';
const require = createRequire('/opt/npm-tools/node_modules/');
const sharp = require('sharp');

const root = process.argv[2]; // project root
const out = `${root}/public/demo-assets/uptempo`;
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// Uptempo's real palette (from the Brand Guide Sheet). The artwork itself is still a placeholder.
const MID = '#161C4A', CORAL = '#008BA8', CHAMP = '#F5CDA7', VIOLET = '#2A2874', AQUA = '#89CEBB', PAPER = '#FFFFFF', WHITE = '#FFFFFF';
const MULTI = [CORAL, AQUA, CHAMP, MID, CORAL];
const MULTI_REV = [CORAL, AQUA, CHAMP, WHITE, AQUA];
const FONT = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const bars = (x, y, s, color) => {
  const w = 9 * s, gap = 6 * s, hs = [18, 30, 44, 58, 72].map((h) => h * s);
  return hs.map((h, i) => `<rect x="${x + i * (w + gap)}" y="${y + 72 * s - h}" width="${w}" height="${h}" rx="${w / 2}" fill="${Array.isArray(color) ? color[i % color.length] : color}"/>`).join('');
};
const svg = (w, h, title, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><title>${title} — DEMO PLACEHOLDER</title>${body}</svg>`;

// Logo colorways: [ink, tile, bars, background-for-preview]
const LOGO_VARIANTS = {
  'Full Color': [MID, 'none', MULTI, 'light'],
  Reversed: [WHITE, 'none', MULTI_REV, 'dark'],
  Teal: [CORAL, 'none', CORAL, 'light'],
  'Dark Indigo': [MID, 'none', MID, 'light'],
  White: [WHITE, 'none', WHITE, 'dark'],
};
const stacked = ([ink, tile, b]) => svg(520, 360, 'Uptempo primary logo',
  `<rect x="200" y="20" width="120" height="120" rx="28" fill="${tile}"/>${bars(233, 52, 0.78, b)}
<text x="260" y="238" text-anchor="middle" font-family="${FONT}" font-weight="800" font-size="76" letter-spacing="6" fill="${ink}">UPTEMPO</text>
<text x="260" y="290" text-anchor="middle" font-family="${FONT}" font-weight="500" font-size="24" letter-spacing="14" fill="${ink}">ENTERTAINMENT</text>`);
const horizontal = ([ink, tile, b]) => svg(760, 180, 'Uptempo horizontal logo',
  `<rect x="20" y="30" width="120" height="120" rx="28" fill="${tile}"/>${bars(53, 62, 0.78, b)}
<text x="172" y="106" font-family="${FONT}" font-weight="800" font-size="72" letter-spacing="5" fill="${ink}">UPTEMPO</text>
<text x="175" y="144" font-family="${FONT}" font-weight="500" font-size="21" letter-spacing="12.5" fill="${ink}">ENTERTAINMENT</text>`);
const MARK_VARIANTS = { 'Full Color': ['none', MULTI, 'light'], 'Dark Indigo': ['none', MID, 'light'], White: ['none', WHITE, 'dark'] };
const mark = ([tile, b]) => svg(160, 160, 'Uptempo brand mark', `<rect width="160" height="160" rx="36" fill="${tile}"/>${bars(45.5, 44, 1, b)}`);

const ICON_PATHS = {
  Music: 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm12-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  Calendar: 'M3 6h18v15H3zM3 10h18M8 3v4M16 3v4',
  Microphone: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3M8 21h8',
  Heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  Sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z',
  Location: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
};
const ICON_VARIANTS = { 'Dark Indigo': [MID, 'light'], Teal: [CORAL, 'light'], White: [WHITE, 'dark'] };
const icon = (d, color) => svg(48, 48, 'Uptempo icon', `<g transform="scale(2)" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></g>`);

const pattern = (bg, a, b, c) => svg(480, 480, 'Uptempo rhythm pattern', `<rect width="480" height="480" fill="${bg}"/>${Array.from({ length: 8 }, (_, row) =>
  Array.from({ length: 16 }, (_, col) => {
    const h = 10 + Math.round(22 * Math.abs(Math.sin((col + row * 3) * 0.7)));
    const color = (col + row) % 7 === 0 ? a : (col + row) % 5 === 0 ? b : c;
    return `<rect x="${10 + col * 29}" y="${30 + row * 58 - h / 2}" width="9" height="${h}" rx="4.5" fill="${color}"/>`;
  }).join('')).join('')}`);
const PATTERN_VARIANTS = { 'Dark Indigo': [MID, CHAMP, AQUA, CORAL, 'light'], Apricot: [CHAMP, CORAL, MID, '#E8B98C', 'light'] };

// ---- scenes for imagery / mockups (raster only) ----
const scene = (title, body) => svg(1600, 1100, title, body);
const social = scene('Social post mockup', `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E9E3DA"/><stop offset="1" stop-color="#D8D0C4"/></linearGradient><radialGradient id="glow" cx=".7" cy=".25" r=".8"><stop offset="0" stop-color="${VIOLET}"/><stop offset="1" stop-color="${MID}"/></radialGradient></defs><rect width="1600" height="1100" fill="url(#g)"/><rect x="520" y="110" width="560" height="880" rx="56" fill="#111"/><rect x="540" y="130" width="520" height="840" rx="40" fill="${PAPER}"/><rect x="540" y="230" width="520" height="520" fill="url(#glow)"/>${bars(700, 400, 2.2, CORAL)}<text x="800" y="700" text-anchor="middle" font-family="${FONT}" font-weight="800" font-size="40" letter-spacing="4" fill="#fff">SATURDAY · 9PM</text><rect x="570" y="790" width="300" height="18" rx="9" fill="${MID}"/><rect x="570" y="826" width="420" height="14" rx="7" fill="#CFC8BD"/>`);
const cards = scene('Business card mockup', `<rect width="1600" height="1100" fill="#CFC6B8"/><g transform="rotate(-8 800 550)"><rect x="300" y="300" width="700" height="400" rx="14" fill="${MID}"/><g transform="translate(560 410) scale(1.25)">${bars(0, 0, 1, CORAL)}</g><text x="650" y="620" text-anchor="middle" font-family="${FONT}" font-weight="800" font-size="40" letter-spacing="5" fill="${PAPER}">UPTEMPO</text></g><g transform="rotate(6 900 600)"><rect x="720" y="430" width="700" height="400" rx="14" fill="${PAPER}"/><rect x="780" y="500" width="260" height="22" rx="11" fill="${MID}"/><rect x="780" y="540" width="180" height="14" rx="7" fill="${CORAL}"/><rect x="780" y="700" width="300" height="12" rx="6" fill="#BDB4A6"/></g>`);
const signage = scene('Event signage mockup', `<defs><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2B2747"/><stop offset="1" stop-color="#0B0A18"/></linearGradient></defs><rect width="1600" height="1100" fill="url(#f)"/><rect x="560" y="160" width="480" height="760" rx="10" fill="${CHAMP}"/><g transform="translate(700 260) scale(1.6)"><rect width="125" height="125" rx="30" fill="${MID}"/>${bars(22, 26, 0.8, CORAL)}</g><text x="800" y="560" text-anchor="middle" font-family="${FONT}" font-weight="800" font-size="46" letter-spacing="5" fill="${MID}">WELCOME TO</text><text x="800" y="630" text-anchor="middle" font-family="${FONT}" font-weight="800" font-size="60" fill="${CORAL}">the reception</text>`);
const mood = (seed, a, b) => scene('Imagery direction', `<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><filter id="bl"><feGaussianBlur stdDeviation="40"/></filter></defs><rect width="1600" height="1100" fill="url(#bg)"/><g filter="url(#bl)">${Array.from({ length: 9 }, (_, i) => `<circle cx="${120 + ((i * 377 + seed * 131) % 1400)}" cy="${120 + ((i * 251 + seed * 97) % 880)}" r="${60 + ((i * 53 + seed * 17) % 140)}" fill="${[CORAL, AQUA, CHAMP, VIOLET][(i + seed) % 4]}" opacity=".75"/>`).join('')}</g>`);

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const items = [];

async function writeFile(name, buf) {
  writeFileSync(`${out}/${name}`, buf);
  return statSync(`${out}/${name}`).size;
}
async function addVector(item, variant, svgText, bg, pngWidth, folder) {
  const base = `Uptempo Entertainment ${item.name} ${variant}`;
  const s = `${slug(item.name)}-${slug(variant)}`;
  const svgBytes = await writeFile(`${s}.svg`, svgText);
  const meta = await sharp(Buffer.from(svgText)).metadata();
  const png = await sharp(Buffer.from(svgText), { density: 300 }).resize({ width: pngWidth }).png().toBuffer();
  const pngMeta = await sharp(png).metadata();
  const pngBytes = await writeFile(`${s}.png`, png);
  item.files.push(
    { variant, fileName: `${base}.svg`, url: `${s}.svg`, mimeType: 'image/svg+xml', bytes: svgBytes, width: meta.width, height: meta.height, path: `${folder}/Vector Files/${base}.svg`, background: bg },
    { variant, fileName: `${base}.png`, url: `${s}.png`, mimeType: 'image/png', bytes: pngBytes, width: pngMeta.width, height: pngMeta.height, path: `${folder}/${base}.png`, background: bg },
  );
}
async function addRaster(item, variant, svgText, folder, fileTitle) {
  const s = slug(fileTitle);
  const buf = await sharp(Buffer.from(svgText), { density: 144 }).resize({ width: 1600 }).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
  const bytes = await writeFile(`${s}.jpg`, buf);
  const m = await sharp(buf).metadata();
  item.files.push({ variant, fileName: `${fileTitle}.jpg`, url: `${s}.jpg`, mimeType: 'image/jpeg', bytes, width: m.width, height: m.height, path: `${folder}/${fileTitle}.jpg`, background: 'light' });
}

const it = (key, name, category, folder, description) => {
  const item = { key, name, category, folder, description, files: [] };
  items.push(item);
  return item;
};

{
  const a = it('logoPrimary', 'Primary Logo', 'primary-logos', 'Logos/Primary Logos', 'Stacked logo. The first choice wherever there is room.');
  for (const [v, c] of Object.entries(LOGO_VARIANTS)) await addVector(a, v, stacked(c), c[3], 2400, a.folder);
  const b = it('logoHorizontal', 'Horizontal Logo', 'secondary-logos', 'Logos/Horizontal Logos', 'For wide, short spaces like website headers and email signatures.');
  for (const [v, c] of Object.entries(LOGO_VARIANTS)) await addVector(b, v, horizontal(c), c[3], 3000, b.folder);
  const m = it('mark', 'Brand Mark', 'brand-marks', 'Logos/Brand Marks', 'The rhythm mark. Use for avatars, favicons and small spaces.');
  for (const [v, c] of Object.entries(MARK_VARIANTS)) await addVector(m, v, mark(c), c[2], 1000, m.folder);
  for (const [name, d] of Object.entries(ICON_PATHS)) {
    const ic = it(`icon${name}`, `${name} Icon`, 'icons', 'Icons', '');
    for (const [v, [color, bg]] of Object.entries(ICON_VARIANTS)) await addVector(ic, v, icon(d, color), bg, 512, ic.folder);
  }
  const p = it('pattern', 'Rhythm Pattern', 'patterns-textures', 'Patterns', 'Repeatable background built from the logo’s bars.');
  for (const [v, [bg, a1, b1, c1, prev]] of Object.entries(PATTERN_VARIANTS)) await addVector(p, v, pattern(bg, a1, b1, c1), prev, 1600, p.folder);
  const m1 = it('mood1', 'Mood — After Dark', 'photography', 'Imagery', 'Placeholder for evening reception photography.');
  await addRaster(m1, 'Original', mood(1, MID, VIOLET), 'Imagery', 'Uptempo Entertainment Mood After Dark');
  const m2 = it('mood2', 'Mood — Golden Hour', 'photography', 'Imagery', 'Placeholder for warm daytime ceremony photography.');
  await addRaster(m2, 'Original', mood(2, '#FBE7D3', CHAMP), 'Imagery', 'Uptempo Entertainment Mood Golden Hour');
  const s1 = it('social', 'Social Post', 'social-media', 'Mockups', '');
  await addRaster(s1, 'Original', social, 'Mockups', 'Uptempo Entertainment Social Post Mockup');
  const s2 = it('cards', 'Business Cards', 'print', 'Mockups', '');
  await addRaster(s2, 'Original', cards, 'Mockups', 'Uptempo Entertainment Business Cards Mockup');
  const s3 = it('signage', 'Reception Signage', 'print', 'Mockups', '');
  await addRaster(s3, 'Original', signage, 'Mockups', 'Uptempo Entertainment Reception Signage Mockup');
}

const ts = `// GENERATED by test/demo/gen-demo-assets.mjs — demo placeholder files for the Uptempo pilot brand.
// Paths mirror Brand Storey Studio's delivery structure (PNG beside, SVG in "Vector Files").
export interface DemoFile { variant: string; fileName: string; url: string; mimeType: string; bytes: number; width: number; height: number; path: string; background: 'light' | 'dark' | 'checker' }
export interface DemoItem { key: string; name: string; category: string; folder: string; description: string; files: DemoFile[] }
export const DEMO_ITEMS: DemoItem[] = ${JSON.stringify(items, null, 2)};
`;
writeFileSync(`${root}/src/lib/model/demo-manifest.ts`, ts);
console.log(items.length, 'items,', items.reduce((n, i) => n + i.files.length, 0), 'files');
