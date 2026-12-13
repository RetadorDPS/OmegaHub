import sharp from 'sharp';
// Albedo desaturado. Los tintes, la luz y la oclusión viven en COLOR_0.
let state = 387;
function u() {
  state = (state * 16807) % 2147483647;
  return state / 2147483647;
}
let map =
  '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 256 256"><rect width="256" height="256" fill="#e9dbac"/><g stroke="#593729" fill="none">';
for (let i = 8; i < 250; i += 16) map += '<path stroke-width=".28" d="M' + i + ' 7v242M7 ' + i + 'h242"/>';
for (let j = 0; j < 7; j++) {
  let a = u() * 170 + 40,
    b = u() * 178 + 40,
    r = u() * 33 + 13;
  const pts = Array.from({ length: 54 }, (_, i) => {
    let t = i * 0.11636,
      d = r * (0.87 + 0.28 * u() + 0.24 * Math.sin(t * 4));
    return [Math.cos(t) * d, Math.sin(t) * d];
  });
  for (let k = 1; k < 5; k++)
    map +=
      '<polygon stroke-width="' +
      (k === 1 ? 0.93 : 0.4) +
      '" points="' +
      pts.map(([x, y]) => [a + x * k ** -0.41, b + y * k ** -0.41].join(',')).join(' ') +
      '"/>';
}
map +=
  '<path stroke="#953728" stroke-width="2.4" stroke-dasharray="4 2" d="M19 219Q115 190 96 138T187 85L220 39M209 33l20 14m-18 2l16-20"/><circle cx="50" cy="50" r="29"/><circle cx="50" cy="50" r="22"/>';
for (let j = 0; j < 8; j++)
  map +=
    '<path transform="rotate(' +
    j * 45 +
    ' 50 50)" fill="#523225" d="M50 50V' +
    (j % 2 ? 29 : 13) +
    'L56 44Z"/>';
map += '<rect stroke-width="2" x="6" y="6" width="244" height="244"/></g></svg>';
let parts = [];
for (let [i, name] of ['wall_stone_diff.jpg', 'fresno06.webp', 'metal_rust_diff.jpg', null].entries()) {
  let pix = await sharp(name ? 'textures/' + name : Buffer.from(map))
    .resize(256, 256)
    .greyscale()
    .raw()
    .toBuffer();
  const avg = pix.reduce((a, b) => a + b) / pix.length;
  for (let j = 0; j < pix.length; j++)
    pix[j] = Math.min(
      255,
      Math.max(32, (i === 3 ? pix[j] : 206 + (pix[j] - avg) * [1.15, 0.88, 1.12][i]) + u() * 14),
    );
  parts.push({
    input: pix,
    raw: { width: 256, height: 256, channels: 1 },
    left: (i % 2) * 256,
    top: (i >> 1) * 256,
  });
}
await sharp({ create: { width: 512, height: 512, channels: 3, background: 'white' } })
  .composite(parts)
  .webp({ quality: 78 })
  .toFile('textures/oficios06.webp');
