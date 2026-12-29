// G2-S03 · alcance en dos alturas: planta baja + adarves/terrazas/puentes, unidos por escaleras.
// Cuenta cada m² una vez por altura que se puede pisar (sin agua honda, techos ni duplicados).
import { T } from '../../src/world.js';
export function reach(w, { open = true } = {}) {
  const L = w.g2s03, W = w.W;
  const b = w.blocks.find((q) => q.sector === 3), X0 = b.x0, Y0 = b.y0, X1 = b.x0 + b.w, Y1 = b.y0 + b.h;
  const inS = (x, y) => x >= X0 && x < X1 && y >= Y0 && y < Y1;
  const pk = w.pk, f = 0;
  // altura de los rasgos G2 por celda
  const top = new Float32Array(b.w * b.h), stair = new Float32Array(b.w * b.h), bridge = new Uint8Array(b.w * b.h);
  const k = (x, y) => (y - Y0) * b.w + (x - X0);
  if (L) {
    for (const ft of pk.feats) {
      if (!ft.g2 || ft.off) continue;
      for (let y = Math.floor(ft.y0); y < Math.ceil(ft.y1); y++) for (let x = Math.floor(ft.x0); x < Math.ceil(ft.x1); x++) {
        if (!inS(x, y)) continue;
        const cx = x + 0.5, cy = y + 0.5; if (cx < ft.x0 || cx > ft.x1 || cy < ft.y0 || cy > ft.y1) continue;
        if (ft.g2k === 'terraza' || ft.g2k === 'pila' || ft.g2k === 'soportal') top[k(x, y)] = ft.h;
        else if (ft.g2k === 'puente') bridge[k(x, y)] = 1;
        else if (ft.g2k === 'escalera') stair[k(x, y)] = Math.max(stair[k(x, y)], ft.h);
      }
    }
  }
  const ground = (x, y) => {
    if (!inS(x, y)) return false;
    const i = y * W + x, t = w.grid[0][i];
    if (L && L.solidTop(x, y)) return false;
    if (stair[k(x, y)]) return false;
    if (t === T.FLOOR || t === T.HATCH_DOWN || t === T.HATCH_UP) return true;
    if (t === T.DOOR) return true;
    if (open && L && t === T.WALL && (L.gates.some((g) => g.cells.includes(i)) || L.secrets.some((s) => x >= s.x0 && x < s.x1 && y >= s.y0 && y < s.y1))) return true;
    return false;
  };
  const upper = (x, y) => inS(x, y) && (top[k(x, y)] >= 3.9 || bridge[k(x, y)]);
  const st = (x, y) => (inS(x, y) ? stair[k(x, y)] : 0);
  // nodos: 0 suelo · 1 alto · 2 escalera
  const lad = new Map(); for (const q of L?.ladders || []) lad.set(k(Math.floor(q.x), Math.floor(q.y)), [Math.floor(q.ux), Math.floor(q.uy)]);
  const N = b.w * b.h, seen = [new Uint8Array(N), new Uint8Array(N), new Uint8Array(N)];
  const q = [];
  const ws = (L ? L.comps.filter((c) => c.side === 'o' && c.kind !== 'ajeno') : []);
  let sx, sy;
  if (ws.length) { sx = Math.round(ws[0].cx); sy = Math.round(ws[0].cy); } else { for (let y = Y0; y < Y1 && sx == null; y++) if (ground(X0, y) && !w.isBlocked(0, X0 - 1, y)) { sx = X0; sy = y; } }
  if (sx == null || !ground(sx, sy)) { // primera celda de suelo cerca del borde oeste
    outer: for (let x = X0; x < X0 + 12; x++) for (let y = Y0; y < Y1; y++) if (ground(x, y) && !w.isBlocked(0, X0 - 1, y)) { sx = x; sy = y; break outer; }
  }
  const push = (l, x, y) => { const kk = k(x, y); if (seen[l][kk]) return; seen[l][kk] = 1; q.push([l, x, y]); };
  push(0, sx, sy);
  while (q.length) {
    const [l, x, y] = q.pop();
    if (l === 0 && lad.has(k(x, y))) { const [ux, uy] = lad.get(k(x, y)); push(1, ux, uy); }
    if (l === 1) for (const [gk, [ux, uy]] of lad) if (ux === x && uy === y) push(0, X0 + (gk % b.w), Y0 + ((gk / b.w) | 0));
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy; if (!inS(nx, ny)) continue;
      if (l === 0) { if (ground(nx, ny)) push(0, nx, ny); const s = st(nx, ny); if (s && s <= 0.85) push(2, nx, ny); if (bridge[k(x, y)] && false) push(1, nx, ny); }
      else if (l === 1) { if (upper(nx, ny)) push(1, nx, ny); const s = st(nx, ny); if (s >= 3.55) push(2, nx, ny); }
      else { const s0 = st(x, y), s = st(nx, ny); if (s && Math.abs(s - s0) <= 0.85) push(2, nx, ny); if (s0 <= 0.85 && ground(nx, ny)) push(0, nx, ny); if (s0 >= 3.55 && upper(nx, ny)) push(1, nx, ny); }
    }
  }
  let g0 = 0, g1 = 0, gs = 0;
  for (let i = 0; i < N; i++) { g0 += seen[0][i]; g1 += seen[1][i]; gs += seen[2][i]; }
  let all0 = 0, all1 = 0; for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) { if (ground(x, y)) all0++; if (upper(x, y)) all1++; }
  return { seen, ground0: ground, upper0: upper, k, ground: g0, upper: g1, stairs: gs, total: g0 + g1 + gs, groundAll: all0, upperAll: all1, start: [sx, sy] };
}
