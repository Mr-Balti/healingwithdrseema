// Compress oversized public images at build time (logo was 1.5 MB, hero 1.8 MB).
import sharp from 'sharp';
import { stat } from 'node:fs/promises';

const JOBS = [
  ['public/images/logo.webp', 256],
  ['public/images/dr-seema-hero.webp', 900],
  ['public/images/dr-seema.jpg', 600],
];

for (const [file, maxWidth] of JOBS) {
  try {
    const before = (await stat(file)).size;
    const image = sharp(file);
    const meta = await image.metadata();
    if (!meta.width || meta.width <= maxWidth) continue;
    const buf = await image
      .resize({ width: maxWidth })
      .toFormat(meta.format === 'jpeg' ? 'jpeg' : 'webp', { quality: 78 })
      .toBuffer();
    const { writeFile } = await import('node:fs/promises');
    await writeFile(file, buf);
    console.log(`optimized ${file}: ${Math.round(before / 1024)}KB -> ${Math.round(buf.length / 1024)}KB`);
  } catch (err) {
    console.warn(`skip ${file}: ${err.message}`);
  }
}
