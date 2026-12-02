// Pixel diff of two screenshots for visual parity: bun scripts/image-diff.ts before.png after.png [diff.png]
import sharp from 'sharp';

const [beforePath, afterPath, diffPath] = process.argv.slice(2);
if (!beforePath || !afterPath) throw new Error('usage: image-diff.ts before.png after.png [diff.png]');
const [before, after] = await Promise.all([beforePath, afterPath].map(path => sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true })));
if (!before || !after) throw new Error('unreadable image');
const width = Math.min(before.info.width, after.info.width), height = Math.min(before.info.height, after.info.height);
const diff = Buffer.alloc(width * height * 4);
let changed = 0;
for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
  const a = (y * before.info.width + x) * 4, b = (y * after.info.width + x) * 4, d = (y * width + x) * 4;
  const delta = Math.max(...[0, 1, 2].map(c => Math.abs((before.data[a + c] ?? 0) - (after.data[b + c] ?? 0))));
  if (delta > 24) { changed++; diff.set([255, 0, 0, 255], d); } else diff.set([before.data[a] ?? 0, before.data[a + 1] ?? 0, before.data[a + 2] ?? 0, 60], d);
}
if (diffPath) await sharp(diff, { raw: { width, height, channels: 4 } }).png().toFile(diffPath);
console.log(`${afterPath}: ${(changed / (width * height) * 100).toFixed(3)}% pixels differ; sizes ${before.info.width}x${before.info.height} vs ${after.info.width}x${after.info.height}`);
