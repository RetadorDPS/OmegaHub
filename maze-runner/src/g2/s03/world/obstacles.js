/* =============================================================
   G2 · Sector 3 · lo que la vista pone y tiene que chocar (Claude 1).

   La vista de Claude 2 compone la Ciudadela a partir de la capa lógica con
   `adaptaS03` (src/g2/s03/view/adapta.js): lógica pura y determinista. Aquí se
   calcula UNA vez al generar el mundo, de modo que:
     · la vista recibe exactamente ese trazado (no lo recalcula),
     · sus `estorbos` (estatuas, torno, islas de jardín, mobiliario, troncos…)
       chocan para el corredor, las criaturas y los proyectiles,
     · las celdas tapadas no se usan para aparecer, para soltar objetos ni para
       navegar.
   Si el adaptador fallara, el mundo sigue sin estorbos y la vista usa
   el trazado de respaldo de pieces.js.
   ============================================================= */
import { adaptaS03 } from '../view/adapta.js';

const CELL = 4;

export function attachViewLayout(w, L) {
  let V = null;
  try { V = adaptaS03(L.layout, L, w); } catch (e) { console.error('G2 S03: adaptaS03', e); return null; }
  const list = (V.estorbos || []).filter((e) => e && e.w > 0 && e.d > 0 && (e.h ?? 1) > (e.h0 || 0) + 0.25);
  const hash = new Map();
  for (const e of list) {
    e.c = Math.cos(e.yaw || 0); e.s = Math.sin(e.yaw || 0);
    const R = Math.hypot(e.w, e.d) / 2; e.R = R; e.h0 = e.h0 || 0;
    for (let gy = Math.floor((e.y - R) / CELL); gy <= Math.floor((e.y + R) / CELL); gy++)
      for (let gx = Math.floor((e.x - R) / CELL); gx <= Math.floor((e.x + R) / CELL); gx++) {
        const k = gy * 100000 + gx; let a = hash.get(k); if (!a) hash.set(k, a = []); a.push(e);
      }
  }
  /** círculo (x, y, r) contra las cajas giradas a la altura z (pies) */
  const hit = (x, y, r, z = 0) => {
    const a = hash.get(Math.floor(y / CELL) * 100000 + Math.floor(x / CELL)); if (!a) return null;
    for (const e of a) {
      if (z < e.h0 - 0.35 || z >= e.h - 0.3) continue;
      const dx = x - e.x, dy = y - e.y; if (dx * dx + dy * dy > (e.R + r) ** 2) continue;
      const u = dx * e.c + dy * e.s, v = -dx * e.s + dy * e.c;
      const qu = Math.max(-e.w / 2, Math.min(e.w / 2, u)), qv = Math.max(-e.d / 2, Math.min(e.d / 2, v));
      if ((u - qu) ** 2 + (v - qv) ** 2 < r * r) return e;
    }
    return null;
  };
  // celdas cuyo centro queda dentro de un estorbo de planta baja
  const W = w.W, covered = new Set();
  for (const e of list) {
    if (e.h0 > 0.5) continue;
    for (let y = Math.floor(e.y - e.R); y <= e.y + e.R; y++) for (let x = Math.floor(e.x - e.R); x <= e.x + e.R; x++) {
      const dx = x + 0.5 - e.x, dy = y + 0.5 - e.y, u = dx * e.c + dy * e.s, v = -dx * e.s + dy * e.c;
      if (Math.abs(u) < e.w / 2 && Math.abs(v) < e.d / 2) covered.add(y * W + x);
    }
  }
  L.view = V; L.obstacles = list; L.obsHit = hit; L.obsCell = (i) => covered.has(i);
  return V;
}
