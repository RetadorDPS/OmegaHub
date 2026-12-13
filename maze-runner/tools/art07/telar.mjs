// Patrón continuo de sarga con cenefa de rombos y aves bordadas. UV de hombro a hombro.
import sharp from 'sharp';
const width = 512,
  height = 256,
  rgb = Buffer.alloc(width * height * 3);
let seed = 876;
for (let y = 0; y < height; y++)
  for (let x = 0; x < width; x++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const f =
      Math.sin(((x + y) * Math.PI) / 2) * 14 +
      Math.cos(y * Math.PI) * 9 +
      Math.sin((x * Math.PI) / 32) * 8 +
      (seed / 2 ** 32 - 0.5) * 53;
    const h = Math.abs((x % 64) - 32),
      l = 207 - y;
    const knot = Math.abs(h - Math.abs(l) * 1.6);
    const stitch = Math.abs(l) < 18 && (knot < 2.2 || Math.abs(knot - 10) < 1.5 || h + Math.abs(l) < 7);
    const edge =
      (Math.abs(l) >= 18 && Math.abs(l) <= 23) || y === 145 || y === 143 || (y === 132 && x % 9 < 6);
    const v = stitch || edge ? [229, 182, 89] : [48, 85, 78];
    for (let c = 0; c < 3; c++)
      rgb[3 * (x + y * width) + c] = Math.min(255, Math.max(3, Math.round(v[c] + f)));
  }
await sharp(rgb, { raw: { width, height, channels: 3 } })
  .webp({ quality: 71 })
  .toFile('textures/sarga07.webp');
