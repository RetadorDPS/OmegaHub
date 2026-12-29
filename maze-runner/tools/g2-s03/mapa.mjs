// G2-S03 · mapa cenital del Sector 3 (rejilla física + capas G2) a PNG. Uso: node tools/g2-s03/mapa.mjs <semilla> <nombre> [escala]
import fs from 'node:fs';
import { World, T } from '../../src/world.js';
import { png } from './png.mjs';
import { reach } from './alcance.mjs';
const seed = +(process.argv[2] || 1234), name = process.argv[3] || 'mapa', S = +(process.argv[4] || 4);

const w = process.env.LEGACY ? new World(seed) : new World(seed, true, 0, { g2s03: 1 });
const b = w.blocks.find((q) => q.sector === 3), M = 8;
const X0 = b.x0 - M, Y0 = b.y0 - M, X1 = b.x0 + b.w + M, Y1 = b.y0 + b.h + M, Wd = (X1 - X0) * S, Hd = (Y1 - Y0) * S;
const rgb = Buffer.alloc(Wd * Hd * 3);
const L = w.g2s03 || null;
const zoneCol = { avenida: [214, 190, 140], jardin: [150, 200, 150], galerias: [200, 170, 150], refugio: [230, 160, 90], cruce: [150, 160, 200], plaza: [210, 140, 140], brecha: [190, 190, 120], paso: [190, 185, 175] };
for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) {
  const i = y * w.W + x, t = w.grid[0][i], r3 = w.region[0][i] === 3;
  let c = t === T.WALL ? (r3 ? [70, 66, 60] : [40, 40, 44]) : t === T.DOOR ? [200, 60, 200] : t === T.PROP ? [90, 130, 90] : r3 ? [205, 200, 188] : [150, 150, 150];
  if (L) {
    const z = L.zoneAt?.(x, y); if (z && t !== T.WALL && zoneCol[z]) c = zoneCol[z];
    if (L.water?.[ (y - L.y0) * L.w + (x - L.x0)] && x >= L.x0 && y >= L.y0 && x < L.x0 + L.w && y < L.y0 + L.h) c = L.water[(y - L.y0) * L.w + (x - L.x0)] === 2 ? [60, 110, 170] : [110, 160, 200];
  }
  if (w.r1Gate?.cells.has(i)) c = [255, 120, 0];
  for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) { const o = (((y - Y0) * S + yy) * Wd + (x - X0) * S + xx) * 3; rgb[o] = c[0]; rgb[o + 1] = c[1]; rgb[o + 2] = c[2]; }
}
// rasgos de parkour (decks, escaleras) en el sector: contorno
const box = (x0, y0, x1, y1, c, fill = false) => { for (let y = Math.round((y0 - Y0) * S); y < Math.round((y1 - Y0) * S); y++) for (let x = Math.round((x0 - X0) * S); x < Math.round((x1 - X0) * S); x++) { if (x < 0 || y < 0 || x >= Wd || y >= Hd) continue; const edge = !fill && (y === Math.round((y0 - Y0) * S) || y === Math.round((y1 - Y0) * S) - 1 || x === Math.round((x0 - X0) * S) || x === Math.round((x1 - X0) * S) - 1); if (!fill && !edge) { const o = (y * Wd + x) * 3; rgb[o] = (rgb[o] * 0.6 + c[0] * 0.4) | 0; rgb[o + 1] = (rgb[o + 1] * 0.6 + c[1] * 0.4) | 0; rgb[o + 2] = (rgb[o + 2] * 0.6 + c[2] * 0.4) | 0; continue; } const o = (y * Wd + x) * 3; rgb[o] = c[0]; rgb[o + 1] = c[1]; rgb[o + 2] = c[2]; } };
for (const f of w.pk?.feats || []) { if (f.f || f.off) continue; if (f.x1 < X0 || f.x0 > X1 || f.y1 < Y0 || f.y0 > Y1) continue; box(f.x0, f.y0, f.x1, f.y1, f.k === 'plat' ? (f.under ? [40, 90, 220] : [30, 30, 150]) : f.k === 'low' ? [230, 200, 40] : [200, 40, 40]); }
for (const a of L?.anchors || []) box(a.x - 0.8, a.y - 0.8, a.x + 0.8, a.y + 0.8, [255, 0, 0], true);
if (process.env.REACH) { // celdas que se pueden pisar y no se alcanzan desde la puerta oeste: rojo (suelo) / naranja (alto)
  const R = reach(w);
  for (let y = b.y0; y < b.y0 + b.h; y++) for (let x = b.x0; x < b.x0 + b.w; x++) {
    const kk = R.k(x, y); let c = null;
    if (R.ground0(x, y) && !R.seen[0][kk]) c = [255, 0, 0]; else if (R.upper0(x, y) && !R.seen[1][kk]) c = [255, 140, 0]; else if (R.seen[1][kk]) c = [120, 60, 200];
    if (c) box(x, y, x + 1, y + 1, c, true);
  }
}
const out = new URL(`../../docs/G2-S03/evidencia/${name}-${seed}.png`, import.meta.url);
fs.writeFileSync(out, png(Wd, Hd, rgb)); console.log('mapa', out.pathname, Wd + 'x' + Hd);
