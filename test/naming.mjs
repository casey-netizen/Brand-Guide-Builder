// Checks how file names become items and color versions (real Drive naming).
//   node test/naming.mjs
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(existsSync('/opt/npm-tools/node_modules') ? '/opt/npm-tools/node_modules/' : import.meta.url);
const esbuild = require('esbuild');
const out = join(here, '.build', 'naming.mjs');
await esbuild.build({ entryPoints: [join(here, '../src/lib/naming.ts')], outfile: out, format: 'esm', bundle: true, logLevel: 'warning' });
const { splitName, sharedStart, categoryFromPath, paletteColorWords, itemKey } = await import(out);

const batch = [
  ['Uptempo Entertainment Vertical Single Color Black Logo.png', 'Uptempo Entertainment Vertical Logo', 'Single Color Black'],
  ['Uptempo Entertainment Vertical Single Color Light teal Logo.svg', 'Uptempo Entertainment Vertical Logo', 'Single Color Light Teal'],
  ['Uptempo Entertainment Vertical Dark Orange Teal Logo.png', 'Uptempo Entertainment Vertical Logo', 'Dark Orange Teal'],
  ['Uptempo Entertainment Vertical White Orange Teal Logo.svg', 'Uptempo Entertainment Vertical Logo', 'White Orange Teal'],
  ['Uptempo Entertainment Wordmark Dark Teal Logo.svg', 'Uptempo Entertainment Wordmark Logo', 'Dark Teal'],
  ['Uptempo Entertainment Wordmark Dark Logo.svg', 'Uptempo Entertainment Wordmark Logo', 'Dark'],
];
const others = [
  ['Downriver Chip Co. Red and White Sugar Skull Logo.png', 'Downriver Chip Co. Sugar Skull Logo', 'Red and White'],
  ['Downriver Chip Co. Bright Yellow and White Sugar Skull Logo.svg', 'Downriver Chip Co. Sugar Skull Logo', 'Bright Yellow and White'],
  ['Skin Lab Horizontal with services Stacked Black Logo.svg', 'Skin Lab Horizontal with services Stacked Logo', 'Black'],
  ['Logo Full Color.png', 'Logo', 'Full Color'],
  ['Mark Reversed.png', 'Mark', 'Reversed'],
  ['Phase One Logo.png', 'Phase One Logo', 'Full Color'],
  ['Uptempo Entertainment Flower 1.png', 'Uptempo Entertainment Flower', 'Flower 1'],
  ['Uptempo Entertainment Flower 04.svg', 'Uptempo Entertainment Flower', 'Flower 4'],
  ['Pattern #2.png', 'Pattern', 'Pattern 2'],
  ['Logo 2024.png', 'Logo 2024', 'Full Color'],
  ['Uptempo Entertainment Soundwave Quad Teal Orange Asset.png', 'Uptempo Entertainment Soundwave Quad Asset', 'Teal Orange'],
  ['Uptempo Entertainment Dude Orange White Asset.png', 'Uptempo Entertainment Dude Asset', 'Orange White'],
];
const flowers = ['Uptempo Entertainment Flower 1', 'Uptempo Entertainment Flower 2', 'Uptempo Entertainment Flower 3'];
const fp = sharedStart(flowers);
const flowerItems = new Set(flowers.map((n) => splitName(n + '.png', fp).item));
console.log(`  ${flowerItems.size === 1 ? '✓' : '✗'} a batch of numbered flowers becomes one item`);
let failed = flowerItems.size === 1 ? 0 : 1;
const protect = sharedStart(batch.map(([n]) => n.replace(/\.[a-z0-9]+$/i, '')));
for (const [list, p] of [[batch, protect], [others, 0]]) {
  for (const [name, item, variant] of list) {
    const got = splitName(name, p);
    const ok = got.item === item && got.variant === variant;
    if (!ok) failed++;
    console.log(`  ${ok ? '✓' : '✗'} ${name} → ${got.item} · ${got.variant}`);
  }
}
// A whole Brand Assets folder sorts itself by its subfolders.
const paths = [
  ['Brand Assets/Logos/Primary Logos/Uptempo Logo White.png', 'primary-logos'],
  ['Brand Assets/Logos/Primary Logos/Vector Files/Uptempo Logo White.svg', 'primary-logos'],
  ['Brand Assets/Logos/Secondary Logos/Uptempo Horizontal Logo.png', 'secondary-logos'],
  ['Brand Assets/Logos/Brand Marks/Uptempo Mark.png', 'brand-marks'],
  ['Brand Assets/Logos/Uptempo Logo.png', 'primary-logos'],
  ['Brand Assets/Icons/PNG/Music Icon.png', 'icons'],
  ['Brand Assets/Patterns/Rhythm Pattern.png', 'patterns-textures'],
  ['Brand Assets/Photography/Golden Hour.jpg', 'photography'],
  ['Brand Assets/Fonts/Avenir.otf', 'typography'],
  ['Brand Assets/Social Media/Post Template.png', 'social-media'],
  ['Brand Assets/Business Cards/Front.pdf', 'print'],
  ['Brand Assets/Illustrations/Flower 1.png', 'illustrations'],
  ['Brand Assets/Graphic Elements/Diamond Divider.svg', 'graphic-elements'],
  ['Brand Assets/Brand Elements/Diamonds.png', 'graphic-elements'],
  ['Brand Assets/Misc/Hayah Divider.svg', 'graphic-elements'],
  ['Brand Assets/Graphics/Sticker 1.png', 'illustrations'],
  ['Brand Assets/Misc/Something.png', null],
  ['Brand Assets/Misc/Sparkle Icon.png', 'icons'],
  ['Icons/Music Icon.png', 'icons'],
  ['Uptempo Logo.png', 'primary-logos'],
];
for (const [path, want] of paths) {
  const got = categoryFromPath(path);
  const ok = got === want;
  if (!ok) failed++;
  console.log(`  ${ok ? '✓' : '✗'} ${path} → ${got}`);
}
// Hayah Treats: palette names (Pistachio, Cornflower…) are colors, and "HayahPrimary" matches "Hayah Primary".
{
  const colors = ['Cornflower', 'Cream', 'Denim', 'Eggplant', 'Emerald', 'Mustard', 'Orange', 'Pistachio', 'Rose'];
  const words = paletteColorWords(['Eggplant', 'Mustard', 'Cream', 'Pistachio', 'Rose', 'Cornflower', 'Emerald', 'Orange', 'Denim', 'Uptempo Black'], 'Hayah Treats');
  const names = colors.flatMap((c) => [`Hayah Primary Horizontal ${c} Logo.pdf`, `HayahPrimary Horizontal ${c} Logo.png`, `Hayah Primary Horizontal ${c} Logo.svg`]);
  const p = sharedStart(names.map((n) => n.replace(/\.[a-z0-9]+$/i, '')));
  const items = new Set(names.map((n) => itemKey(splitName(n, p, words).item)));
  const variants = new Set(names.map((n) => splitName(n, p, words).variant));
  const ok = items.size === 1 && variants.size === colors.length;
  if (!ok) failed++;
  console.log(`  ${ok ? '✓' : '✗'} 27 Hayah logo files → ${items.size} item, ${variants.size} color versions (${[...variants].join(', ')})`);
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
