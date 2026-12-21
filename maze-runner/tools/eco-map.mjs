/* EXP-01B §10 · Mapa de la preparación del ecosistema de un sector, en PNG.
   Sin dependencias (zlib de Node). Lo usa tools/test-ecoprep.mjs.

   Leyenda (también en docs/exp01b/README.md):
     muro negro · suelo gris · territorio = tinte por dueño
     ronda = línea del color del dueño · enlaces de rondas = gris claro
     ruta de minotauro = amarillo grueso (rojo donde no cabe, naranja agachado)
     huida = blanco punteado
     ■ azul agua (claro: por vestir) · ■ marrón descanso · ✕ rojo guarida
     ▲ naranja emboscada · ◆ magenta enfrentamiento · ○ violeta aparición nocturna
     ■ verde comida · ■ cian refugio de animales · ○ rojo zona de caza
     ● amarillo centro del minotauro */
import { deflateSync } from 'node:zlib';

const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function png(wd, ht, rgb) {
  const raw = Buffer.alloc((wd * 3 + 1) * ht);
  for (let y = 0; y < ht; y++) { raw[y * (wd * 3 + 1)] = 0; rgb.copy(raw, y * (wd * 3 + 1) + 1, y * wd * 3, (y + 1) * wd * 3); }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, c]); };
  const hdr = Buffer.alloc(13); hdr.writeUInt32BE(wd, 0); hdr.writeUInt32BE(ht, 4); hdr[8] = 8; hdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const PAL = [[230, 90, 70], [80, 170, 230], [240, 190, 60], [150, 210, 90], [200, 110, 220], [90, 220, 200], [250, 140, 40], [170, 150, 255], [255, 120, 170], [120, 200, 140], [210, 210, 110], [140, 180, 255]];

export function drawSector(w, E, sid, T, scale = 3) {
  const S = E.sectors[sid], s = w.sectorById.get(sid), r = s.rect, f = S.floor;
  const W = r.w * scale, H = r.h * scale, img = Buffer.alloc(W * H * 3);
  const set = (x, y, c, a = 1) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 3; for (let k = 0; k < 3; k++) img[i + k] = Math.round(img[i + k] * (1 - a) + c[k] * a); };
  const X = (wx) => Math.round((wx - r.x0) * scale), Y = (wy) => Math.round((wy - r.y0) * scale);
  // suelo, muros y territorios
  const ownerIdx = new Map(S.territories.map((t, i) => [t.owner, i]));
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
    const gx = r.x0 + x, gy = r.y0 + y, i = gy * w.W + gx;
    const reg = w.region[f][i];
    let c = w.isBlocked(f, gx, gy) ? [18, 18, 20] : [118, 118, 112];
    if (reg !== s.n && !w.isBlocked(f, gx, gy)) c = [60, 60, 58];
    if (!w.isBlocked(f, gx, gy) && w.bio?.terrain?.[f]?.[i] === 1) c = [70, 110, 150];
    const lx = Math.floor(gx / 6) - S.box.x0, ly = Math.floor(gy / 6) - S.box.y0;
    const t = lx >= 0 && ly >= 0 && lx < S.box.w && ly < S.box.h ? S.terrMap[ly * S.box.w + lx] : -1;
    for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
      set(x * scale + dx, y * scale + dy, c);
      if (t >= 0 && !w.isBlocked(f, gx, gy)) set(x * scale + dx, y * scale + dy, PAL[t % PAL.length], 0.28);
    }
  }
  const line = (x0, y0, x1, y1, c, th = 1, dash = 0) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let k = 0; k <= n; k++) { if (dash && Math.floor(k / dash) % 2) continue; const x = Math.round(x0 + (x1 - x0) * k / n), y = Math.round(y0 + (y1 - y0) * k / n); for (let a = -th; a <= th; a++) for (let b = -th; b <= th; b++) set(x + a, y + b, c); }
  };
  const cellPath = (cells, c, th, dash, off = 0) => { for (let i = 1; i < cells.length; i++) line(X(cells[i - 1][0] * 6 + 3) + off, Y(cells[i - 1][1] * 6 + 3) + off, X(cells[i][0] * 6 + 3) + off, Y(cells[i][1] * 6 + 3) + off, c, th, dash); };
  const box = (x, y, rad, c) => { for (let a = -rad; a <= rad; a++) for (let b = -rad; b <= rad; b++) set(X(x) + a, Y(y) + b, c); };
  const ring = (x, y, rad, c, th = 1) => { for (let k = 0; k < 64; k++) { const a = k / 64 * Math.PI * 2; for (let t = 0; t < th; t++) set(Math.round(X(x) + Math.cos(a) * (rad - t)), Math.round(Y(y) + Math.sin(a) * (rad - t)), c); } };
  const cross = (x, y, rad, c) => { for (let k = -rad; k <= rad; k++) for (let t = -1; t <= 1; t++) { set(X(x) + k, Y(y) + k + t, c); set(X(x) + k, Y(y) - k + t, c); } };
  const tri = (x, y, rad, c) => { for (let b = 0; b <= rad * 2; b++) for (let a = -Math.floor(b / 2); a <= Math.floor(b / 2); a++) set(X(x) + a, Y(y) - rad + b, c); };
  const diamond = (x, y, rad, c) => { for (let b = -rad; b <= rad; b++) for (let a = -(rad - Math.abs(b)); a <= rad - Math.abs(b); a++) set(X(x) + a, Y(y) + b, c); };

  for (const l of S.patrolLinks) cellPath(l.cells, [200, 200, 200], 0, 3);
  for (const e of S.escapes) cellPath(e.cells, [255, 255, 255], 0, 2, 2);
  S.patrols.forEach((p) => { const c = PAL[(ownerIdx.get(p.owner) ?? 11) % PAL.length]; if (p.cells.length) cellPath(p.cells, c, 2, 0); else for (let i = 0; i < p.pts.length; i++) { const a = p.pts[i], b = p.pts[(i + 1) % p.pts.length]; line(X(a[0]), Y(a[1]), X(b[0]), Y(b[1]), [255, 60, 60], 1); } });
  for (const q of E.minotaur.routes) for (const part of q.cells) if (part.f === f && (q.a === sid || q.b === sid)) cellPath(part.cells, [250, 230, 60], 0, 0, -2);
  for (const q of E.minotaur.routes) for (const p of q.pinch) if (p.f === f && p.sid === sid) box(p.x, p.y, 3, p.why === 'agachado' ? [255, 150, 30] : [230, 30, 30]);
  for (const h of S.hunting) ring(h.x, h.y, Math.round(h.r * scale * 0.5), [220, 50, 50], 2);
  for (const q of S.night) ring(q.x, q.y, Math.round(q.r * scale * 0.5), [160, 90, 230], 2);
  for (const q of S.water) box(q.x, q.y, 5, q.real ? [40, 110, 255] : [140, 190, 255]);
  for (const q of S.feeding) if (q.kind !== 'agua') box(q.x, q.y, 4, [60, 200, 60]);
  for (const q of S.rest) box(q.x, q.y, 4, [150, 95, 45]);
  for (const q of S.animalRefuges) box(q.x, q.y, 4, [40, 230, 230]);
  for (const q of S.lairs) cross(q.x, q.y, 6, [230, 30, 30]);
  for (const q of S.ambush) tri(q.x, q.y, 6, [255, 150, 30]);
  for (const q of S.clashes) diamond(q.x, q.y, 7, [240, 40, 220]);
  const hub = E.minotaur.hubs[sid]; if (hub) { box(hub.x, hub.y, 6, [250, 230, 60]); ring(hub.x, hub.y, 9, [20, 20, 20], 2); }
  return png(W, H, img);
}
