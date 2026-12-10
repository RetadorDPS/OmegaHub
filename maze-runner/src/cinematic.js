/* =============================================================
   Maze Runner — Misión 4.2: cinemática del menú principal

   Planos rodados en vivo sobre el mundo real del título, cada uno con
   su trayectoria (curvas, grúas, órbitas) y su atmósfera. ANTES de
   usarlos se valida la trayectoria INTERPOLADA completa, no sólo los
   puntos de control:
     · cada muestra (cada 0,1 s) contra la rejilla real: ningún muro ni
       puerta a menos de MARGIN en horizontal por debajo de su altura
       real + 1 u, ni el suelo;
     · cada tramo entre muestras con un rayo contra la geometría real
       de colisión de la cámara (muros, puertas, Acantilado, chozas…),
       que pasa el renderizador como `segHit`.
   Si un plano choca, se recorta antes del choque (si queda bastante) o
   se descarta; entre planos siempre hay fundido a negro.
   ============================================================= */

import { T, DIL } from './world.js';

export const CINE = {
  margin: 1.1,        // distancia mínima a muros/puertas (u)
  step: 0.1,          // segundos entre muestras de la validación
  fade: 0.9,          // fundido a negro al entrar/salir de cada plano
  minDur: 5,          // un plano recortado por debajo de esto se descarta
};

const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);

/** ¿Está la cámara en (x, y, z) a salvo de muros, puertas y suelo? */
export function safePoint(w, x, y, z, margin = CINE.margin) {
  if (!(y >= 0.6)) return false;
  const g = w.grid[0], H = w.wallH[0], W = w.W;
  const x0 = Math.floor(x - margin), x1 = Math.floor(x + margin);
  const z0 = Math.floor(z - margin), z1 = Math.floor(z + margin);
  for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
    if (cx < 0 || cz < 0 || cx >= W || cz >= w.H) return false;   // fuera del mundo
    const i = cz * W + cx, t = g[i];
    if (t !== T.WALL && t !== T.DOOR) continue;
    const top = (H[i] || 54) / 16 + 1;
    if (y > top) continue;                                          // por encima del muro
    if (t === T.DOOR) { if (w.doorBlocksCircle?.(0, cx, cz, x, z, margin)) return false; continue; }   // abierta: se pasa
    const nx = Math.max(cx, Math.min(x, cx + 1)), nz = Math.max(cz, Math.min(z, cz + 1));
    if ((x - nx) ** 2 + (z - nz) ** 2 < margin * margin) return false;
  }
  return true;
}

/** Altura del muro más alto en un radio (para volar por encima). */
function maxWallTop(w) {
  let m = 0;
  for (const v of w.wallH[0]) if (v > m) m = v;
  return m / 16;
}

/** Construye y valida los planos. `segHit(ax,ay,az,bx,by,bz)` → true si el
    tramo atraviesa geometría. `mode`: 'full' | 'reduced'. */
export function buildShots(w, segHit, mode = 'full', rand = Math.random) {
  const fire = w.decor.campfire;
  const top = maxWallTop(w);
  // M3: el rodaje gira sobre la Región 1 (el mundo creció hacia fuera)
  const R1 = w.r1 || w;
  const cx = R1.W / 2, cz = R1.H / 2;
  const shots = [];

  // 1) aérea: muy por encima del muro más alto, arco lento sobre el Laberinto
  {
    const a0 = rand() * Math.PI * 2, R = Math.min(R1.W, R1.H) * 0.34, y0 = top + 52;
    shots.push({ name: 'aerea', dur: 12, atm: { dayFactor: 1, sunT: 0.45, rain: 0 },
      at: (k) => { const a = a0 + k * 0.32; return { p: [cx + Math.cos(a) * R, y0 - k * 6, cz + Math.sin(a) * R], l: [cx, 0, cz] }; } });
  }
  // 2) descenso: de lo alto sobre el borde del Área hasta la Fogata
  {
    const a = rand() * Math.PI * 2;
    const sx = fire.x + Math.cos(a) * 62, sz = fire.y + Math.sin(a) * 62, ex = fire.x + Math.cos(a) * 13, ez = fire.y + Math.sin(a) * 13;
    shots.push({ name: 'descenso', dur: 13, atm: { dayFactor: 0.85, sunT: 0.82, rain: 0 },
      at: (k) => { const e = ease(k); return { p: [lerp(sx, ex, e), lerp(top + 34, 4.2, e), lerp(sz, ez, e)], l: [fire.x, lerp(0, 1.2, e), fire.y] }; } });
  }
  // 3) los Primeros junto al fuego: órbita lenta y baja
  {
    const a0 = rand() * Math.PI * 2;
    shots.push({ name: 'fogata', dur: 12, atm: { dayFactor: 0.72, sunT: 0.93, rain: 0 },
      at: (k, t) => { const ang = a0 + k * 1.15, R = 6.4 - k * 1.6; return { p: [fire.x + Math.cos(ang) * R, 1.75 - k * 0.25 + Math.sin(t * 0.6) * 0.04, fire.y + Math.sin(ang) * R], l: [fire.x, 0.95, fire.y] }; } });
  }
  if (mode === 'reduced') return validate(w, shots, segHit);

  // 4) grúa hacia las puertas colosales del Área (la más cercana a la fogata)
  const gd = w.doors.slice(0, 4).map((d) => ({ x: d.x + DIL / 2, y: d.y + DIL / 2, d }));
  gd.sort((p, q) => Math.hypot(p.x - fire.x, p.y - fire.y) - Math.hypot(q.x - fire.x, q.y - fire.y));
  const door = gd[0];
  if (door) {
    const dx = door.x - fire.x, dz = door.y - fire.y, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
    const dh = (w.wallH[0][w.idx(door.d.x, door.d.y)] || 54) / 16;
    shots.push({ name: 'puertas', dur: 11, atm: { dayFactor: 0.78, sunT: 0.9, rain: 0 },
      at: (k) => { const e = ease(k); const back = lerp(34, 15, e); return { p: [door.x - ux * back, lerp(2.2, Math.min(dh * 0.8, 15), e), door.y - uz * back], l: [door.x, lerp(dh * 0.35, dh * 0.6, e), door.y] }; } });

    // 5) pasillo: por el EJE de los pasillos (centros de las celdas del
    //    laberinto lógico, a 3 u de cada muro), esquinas redondeadas; la
    //    trayectoria resultante se valida entera
    const D = DIL, LG = w.lgrid?.[0], lw = w.lw, lh = w.lh;
    const gl = (w.blocks || []).find((b) => b.isGlade);
    const inGlade = (x, z) => gl && x > gl.x0 && x < gl.x0 + gl.w && z > gl.y0 && z < gl.y0 + gl.h;
    const passable = (t) => t === T.FLOOR || t === T.DOOR;
    if (LG) {
      const sx = Math.floor(door.x / D), sz = Math.floor(door.y / D);
      const prev = new Int32Array(lw * lh).fill(-2), depth = new Int32Array(lw * lh);
      const q = [sz * lw + sx]; prev[q[0]] = -1;
      let far = -1;
      for (let qi = 0; qi < q.length; qi++) {
        const i = q[qi], x = i % lw, z = (i / lw) | 0;
        if (depth[i] >= 14) { far = i; break; }
        for (const [ddx, ddz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + ddx, nz = z + ddz;
          if (nx < 0 || nz < 0 || nx >= lw || nz >= lh) continue;
          const j = nz * lw + nx;
          if (prev[j] !== -2 || !passable(LG[j]) || inGlade(nx * D + D / 2, nz * D + D / 2)) continue;
          prev[j] = i; depth[j] = depth[i] + 1; q.push(j);
        }
        far = i;
      }
      const chain = [];
      for (let i = far; i >= 0; i = prev[i]) chain.push([(i % lw) * D + D / 2, ((i / lw) | 0) * D + D / 2]);
      chain.reverse();
      if (chain.length >= 6) {
        // dentro del Área, antes de la puerta
        const pts = [[door.x - ux * 14, door.y - uz * 14], [door.x - ux * 6, door.y - uz * 6], ...chain];
        // densifica (cada 1 u) y redondea esquinas con media móvil de ±2 u
        const dense = [];
        for (let i = 1; i < pts.length; i++) {
          const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0)));
          for (let j = 0; j < n; j++) dense.push([lerp(x0, x1, j / n), lerp(z0, z1, j / n)]);
        }
        dense.push(pts[pts.length - 1]);
        const sm = dense.map((p, i) => {
          let sx2 = 0, sz2 = 0, n = 0;
          for (let j = -2; j <= 2; j++) { const r = dense[Math.max(0, Math.min(dense.length - 1, i + j))]; sx2 += r[0]; sz2 += r[1]; n++; }
          return [sx2 / n, sz2 / n];
        });
        const cum = [0];
        for (let i = 1; i < sm.length; i++) cum.push(cum[i - 1] + Math.hypot(sm[i][0] - sm[i - 1][0], sm[i][1] - sm[i - 1][1]));
        const total = cum[cum.length - 1];
        const atS = (s) => {
          s = Math.max(0, Math.min(total, s));
          let i = 1; while (i < cum.length - 1 && cum[i] < s) i++;
          const k = (s - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
          return [lerp(sm[i - 1][0], sm[i][0], k), lerp(sm[i - 1][1], sm[i][1], k)];
        };
        const len = Math.min(total - 6, 80);
        if (len > 25) {
          shots.push({ name: 'pasillo', dur: Math.max(10, len / 4.2), atm: { dayFactor: 0.9, sunT: 0.7, rain: 0 },
            at: (k, t) => { const s2 = k * len; const p = atS(s2), q2 = atS(s2 + 5); return { p: [p[0], 2.35 + Math.sin(t * 2.2) * 0.03, p[1]], l: [q2[0], 2.1, q2[1]] }; } });
        }
      }
    }
  }
  // EXTRA 7) las Ruinas Exteriores: vuelo bajo sobre un sector de la
  //    expansión cercano a la Región 1 (bioma distinto), con su luz
  const xs = (w.sectors || []).filter((s) => s.floor === 0 && s.rect && s.def);
  if (xs.length) {
    const rx = R1.W / 2, rz = R1.H / 2, cOf = (s) => [s.rect.x0 + s.rect.w / 2, s.rect.y0 + s.rect.h / 2];
    xs.sort((p, q) => Math.hypot(cOf(p)[0] - rx, cOf(p)[1] - rz) - Math.hypot(cOf(q)[0] - rx, cOf(q)[1] - rz));
    const s = xs[Math.floor(rand() * Math.min(3, xs.length))];
    const x0 = s.rect.x0, z0 = s.rect.y0, sw = s.rect.w, sh = s.rect.h;
    const scx = x0 + sw / 2, scz = z0 + sh / 2;
    let hMax = 0;
    for (let z = Math.max(0, z0); z < Math.min(w.H, z0 + sh); z += 2) for (let x = Math.max(0, x0); x < Math.min(w.W, x0 + sw); x += 2) { const v = w.wallH[0][z * w.W + x]; if (w.grid[0][z * w.W + x] === T.WALL && v > hMax) hMax = v; }
    const y = Math.min(top + 8, hMax / 16 + 12), R = Math.min(sw, sh) * 0.32, a0 = rand() * Math.PI * 2;
    shots.push({ name: 'ruinas', dur: 13, atm: { dayFactor: 0.95, sunT: 0.55, rain: 0 }, sector: s.id,
      at: (k) => { const a = a0 + k * 0.6; return { p: [scx + Math.cos(a) * R, y - k * 3, scz + Math.sin(a) * R], l: [scx, 1, scz] }; } });
  }
  // 6) vista elevada de otro sector, con otra atmósfera (llovizna)
  const blocks = (w.blocks || []).filter((b) => !b.isGlade && !b.cliff);
  if (blocks.length) {
    const b = blocks[Math.floor(rand() * blocks.length)];
    const bx = b.x0 + b.w / 2, bz = b.y0 + b.h / 2, R = Math.min(b.w, b.h) * 0.45, a0 = rand() * Math.PI * 2;
    shots.push({ name: 'sector', dur: 12, atm: { dayFactor: 0.8, sunT: 0.72, rain: 0.15 },
      at: (k) => { const a = a0 + k * 0.5; return { p: [bx + Math.cos(a) * R, top + 14, bz + Math.sin(a) * R], l: [bx, 2, bz] }; } });
  }
  return validate(w, shots, segHit);
}

/** M6B-1: safePoint sólo ve la rejilla; las chozas, el Acantilado o el parkour
    son mallas de colisión. Seis rayos cortos alrededor de la cámara (más largos
    que el plano cercano de 0,35 u, para cubrir lo que se mueve entre muestras). */
const PROBE = 0.6, DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
function nearHit(segHit, x, y, z) {
  for (const d of DIRS) if (segHit(x, y, z, x + d[0] * PROBE, y + d[1] * PROBE, z + d[2] * PROBE)) return true;
  return false;
}

/** Recorre cada plano en pasos de CINE.step y recorta/descarta lo inseguro. */
function validate(w, shots, segHit) {
  const ok = [], report = [];
  for (const s of shots) {
    const n = Math.max(2, Math.ceil(s.dur / CINE.step));
    let prev = null, cut = null, samples = 0;
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * s.dur, c = s.at(i / n, t);
      samples++;
      const [x, y, z] = c.p;
      if (!safePoint(w, x, y, z) || (prev && segHit && segHit(prev[0], prev[1], prev[2], x, y, z)) || (segHit && nearHit(segHit, x, y, z))) { cut = t; break; }
      prev = c.p;
    }
    const r = { name: s.name, dur: +s.dur.toFixed(2), samples, cutAt: cut == null ? null : +cut.toFixed(2) };
    if (cut == null) ok.push(s);
    else if (cut - 0.3 >= CINE.minDur) {
      // recorte: el plano termina (con su fundido) antes del choque
      const full = s.dur, keep = cut - 0.3, at = s.at;
      ok.push({ ...s, dur: keep, at: (k, t) => at((k * keep) / full, t) });
      r.kept = +keep.toFixed(2);
    } else r.dropped = true;
    report.push(r);
  }
  let t0 = 0;
  for (const s of ok) { s.t0 = t0; t0 += s.dur; }
  return { shots: ok, total: t0, report };
}

/** Cámara del instante `t` (s) del bucle; devuelve también el fundido. */
export function shotAt(cine, t) {
  if (!cine.shots.length) return null;
  const tt = ((t % cine.total) + cine.total) % cine.total;
  let s = cine.shots[0];
  for (const x of cine.shots) if (tt >= x.t0) s = x;
  const lt = tt - s.t0, k = Math.max(0, Math.min(1, lt / s.dur));
  const c = s.at(k, lt);
  const fade = Math.max(0, 1 - Math.min(lt, s.dur - lt) / CINE.fade);
  return { shot: s, k, p: c.p, l: c.l, fade, atm: s.atm };
}
