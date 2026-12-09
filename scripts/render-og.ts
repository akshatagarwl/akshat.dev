// Renders the social preview card and raster favicons from local assets: bun scripts/render-og.ts
import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const dataUrl = async (path: string, type: string) => `data:${type};base64,${(await readFile(path)).toString('base64')}`;
const allo = await dataUrl('src/fonts/allo/AlloVariable.woff2', 'font/woff2');
const alloItalic = await dataUrl('src/fonts/allo/Allo-Oblique.woff2', 'font/woff2');
const garden = await dataUrl('public/garden-fallback.png', 'image/png');
const margin = await dataUrl('public/garden-margin.png', 'image/png');

// The home page's own type, colours and Seedbed flowers, at Open Graph's 1200x630.
const card = `<!doctype html><html><head><style>
@font-face { font-family: Allo; src: url(${allo}) format('woff2'); font-weight: 400 900; }
@font-face { font-family: Allo; src: url(${alloItalic}) format('woff2'); font-style: italic; }
html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #f6f4eb; color: #30352e;
  font-family: Allo; font-variation-settings: 'ROND' 45; font-feature-settings: 'calt' 1; }
.margin { position: absolute; top: -40px; width: 150px; height: 740px; object-fit: cover; opacity: .45;
  mask-image: linear-gradient(to right, transparent, #000 24%, #000 76%, transparent); }
.left { left: 24px; } .right { right: 24px; }
main { position: absolute; left: 230px; right: 230px; top: 74px; }
.brand { font-size: 22px; letter-spacing: -.008em; }
h1 { margin: 40px 0 18px; font-size: 86px; line-height: 1.02; font-weight: 580; letter-spacing: -.025em;
  font-variation-settings: 'opsz' 32, 'ROND' 70; }
p { margin: 0; font-size: 27px; font-style: italic; color: #64675a; line-height: 1.4; }
.garden { position: absolute; left: 230px; right: 230px; bottom: 0; height: 200px; width: 740px; object-fit: cover;
  mask-image: linear-gradient(to bottom, transparent, #000 30px), linear-gradient(to right, transparent, #000 70px, #000 670px, transparent);
  mask-composite: intersect; }
</style></head><body>
<img class="margin left" src="${margin}"><img class="margin right" src="${margin}">
<main><div class="brand">akshat.dev</div><h1>hey, I'm akshat agarwal</h1>
<p>I use this website as a dumping ground for some of my side projects.</p></main>
<img class="garden" src="${garden}">
</body></html>`;

const browser = await chromium.launch(process.env['PLAYWRIGHT_CHROME_PATH'] ? { executablePath: process.env['PLAYWRIGHT_CHROME_PATH'] } : {});
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(card, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await writeFile('public/og.png', await sharp(await page.screenshot({ type: 'png' })).png({ compressionLevel: 9, palette: false }).toBuffer());
} finally {
  await browser.close();
}

// Raster favicons from the same SVG mark. Apple touch icons are full-bleed: iOS rounds the corners itself.
const svg = await readFile('public/favicon.svg');
const square = Buffer.from(svg.toString().replace(/ rx="\d+"/, ''));
await sharp(square, { density: 1200 }).resize(180, 180).flatten({ background: '#f6f4eb' }).png().toFile('public/apple-touch-icon.png');
const sizes = [16, 32, 48];
const pngs = await Promise.all(sizes.map(size => sharp(svg, { density: 600 }).resize(size, size).png().toBuffer()));
await sharp(svg, { density: 1200 }).resize(512, 512).png().toFile('public/icon-512.png');

// favicon.ico: an ICONDIR header plus PNG-encoded entries, which every current browser reads.
const header = Buffer.alloc(6 + 16 * pngs.length);
header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(pngs.length, 4);
let offset = header.length;
pngs.forEach((png, index) => {
  const entry = 6 + 16 * index, size = sizes[index] ?? 0;
  header.writeUInt8(size, entry); header.writeUInt8(size, entry + 1);
  header.writeUInt16LE(1, entry + 4); header.writeUInt16LE(32, entry + 6);
  header.writeUInt32LE(png.length, entry + 8); header.writeUInt32LE(offset, entry + 12);
  offset += png.length;
});
await writeFile('public/favicon.ico', Buffer.concat([header, ...pngs]));
console.log('Rendered public/og.png, favicon.ico, apple-touch-icon.png and icon-512.png.');
