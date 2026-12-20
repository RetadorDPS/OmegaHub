/* =============================================================
   M6B-2 — La Cámara del Custodio, excavada en la roca del subsuelo.

   Es el sitio del primer gran guardián. Se talla DESPUÉS de todo lo
   demás (Región 1, expansión, exploración, biomas, parkour y población):
   sólo convierte en suelo celdas que eran roca maciza (muro por todas
   partes, con margen), fuera de la Región 1. Nada de lo que ya existía
   se mueve y no consume ningún azar: la Región 1 sigue idéntica y las
   partidas guardadas conservan sus índices.

   Es un bolsillo cerrado: no hay pasillo que llegue desde el resto del
   subsuelo (las criaturas no pueden entrar). Se llega por la escalera de
   los exploradores, al final de la Huida, y se sale por el montacargas.

   Plano (unidades físicas, origen en la esquina del bolsillo):
     · sala antigua (12×12) al oeste, con el mural y el mecanismo;
     · un pasillo de 4 u con la reja (cerrada durante el combate);
     · la cámara: un círculo de radio 21 con 8 columnas (cobertura para
       las embestidas) y una bóveda de 13 u: la cámara en tercera persona
       tiene sitio de sobra;
     · el montacargas al este (se activa al vencer).
   ============================================================= */

export const CHAMBER = { W: 70, H: 58, MARGIN: 6, R: 21, HALL_CEIL: 208, ANTE_CEIL: 96 };

/** Busca un bolsillo de roca maciza en el subsuelo (fuera de la Región 1). */
function findPocket(w, T, FL) {
  const W = w.W, H = w.H, g = w.grid[FL.UNDER], R1 = w.r1 || { x1: 0, y1: 0 };
  // EXP-01B: se busca sólo en la extensión de siempre (R1 + R2) y con sus
  // bordes, para que la cámara no cambie de sitio al crecer el mundo (R3)
  const SW = Math.min(W, w.r2b?.W || W), SH = Math.min(H, w.r2b?.H || H);
  const S = new Int32Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) {
    let row = 0;
    for (let x = 0; x < W; x++) {
      row += g[y * W + x] !== T.WALL ? 1 : 0;
      S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + row;
    }
  }
  const sum = (x0, y0, x1, y1) => S[y1 * (W + 1) + x1] - S[y0 * (W + 1) + x1] - S[y1 * (W + 1) + x0] + S[y0 * (W + 1) + x0];
  const M = CHAMBER.MARGIN, cw = CHAMBER.W, ch = CHAMBER.H;
  let best = null, bestS = -Infinity;
  for (let y = M; y + ch + M <= SH; y += 3) {
    for (let x = M; x + cw + M <= SW; x += 3) {
      if (x < R1.x1 + M && y < R1.y1 + M) continue;            // nunca en la Región 1
      if (sum(x - M, y - M, x + cw + M, y + ch + M) !== 0) continue;
      // preferimos lo más hondo: lejos del borde del mundo y de la R1 (determinista)
      const sc = Math.min(x, y, SW - x - cw, SH - y - ch) * 2 + (x + y) * 0.01;
      if (sc > bestS) { bestS = sc; best = { x, y }; }
    }
  }
  return best;
}

/** Talla la cámara. Devuelve el descriptor (o null si no hay sitio). */
export function carveGuardianChamber(w, K) {
  const { T, FL } = K;
  const pk = findPocket(w, T, FL);
  if (!pk) return null;
  const f = FL.UNDER, W = w.W;
  const ox = pk.x, oy = pk.y;
  const C = { x: ox + 44, y: oy + 29 }, R = CHAMBER.R;
  const grid = w.grid[f], ceilH = w.ceilH[f], wallH = w.wallH[f], region = w.region[f], sky = w.sky[f];
  const open = (x, y, ceil) => { const i = y * W + x; grid[i] = T.FLOOR; ceilH[i] = ceil; sky[i] = 0; region[i] = 255; };
  // muros de la cámara tan altos como su bóveda
  for (let y = oy - 2; y < oy + CHAMBER.H + 2; y++) for (let x = ox - 2; x < ox + CHAMBER.W + 2; x++) wallH[y * W + x] = CHAMBER.HALL_CEIL;
  // la cámara circular
  for (let y = C.y - R - 1; y <= C.y + R + 1; y++) {
    for (let x = C.x - R - 1; x <= C.x + R + 1; x++) {
      if (Math.hypot(x + 0.5 - C.x, y + 0.5 - C.y) <= R) open(x, y, CHAMBER.HALL_CEIL);
    }
  }
  // 8 columnas (2×2) en un anillo; ninguna en el eje de la reja
  const pillars = [];
  for (let k = 0; k < 8; k++) {
    const a = (k + 0.5) * Math.PI / 4, px = C.x + Math.cos(a) * 13.5, py = C.y + Math.sin(a) * 13.5;
    const cx = Math.round(px), cy = Math.round(py);
    for (let y = cy - 1; y <= cy; y++) for (let x = cx - 1; x <= cx; x++) grid[y * W + x] = T.WALL;
    pillars.push({ x: cx, y: cy });
  }
  // pasillo con la reja y sala antigua
  const ante = { x0: ox + 3, y0: C.y - 6, x1: ox + 15, y1: C.y + 6 };
  for (let y = C.y - 2; y < C.y + 2; y++) for (let x = ante.x1; x < C.x - R + 2; x++) if (grid[y * W + x] === T.WALL) open(x, y, CHAMBER.ANTE_CEIL);
  for (let y = ante.y0; y < ante.y1; y++) for (let x = ante.x0; x < ante.x1; x++) open(x, y, CHAMBER.ANTE_CEIL);
  const gate = { x0: ox + 20, x1: ox + 21.2, y0: C.y - 2, y1: C.y + 2, x: ox + 20.6, y: C.y };
  const ch = {
    floor: f, x0: ox, y0: oy, x1: ox + CHAMBER.W, y1: oy + CHAMBER.H,
    center: C, R, pillars, ante, gate,
    entry: { x: ante.x0 + 2.5, y: C.y, dir: 0 },
    mural: { x: ante.x0 + 6, y: ante.y0 + 0.9 },          // pared norte de la sala antigua
    seal: { x: ante.x1 - 1.2, y: C.y },                    // el mecanismo, junto al pasillo
    arena: { x: C.x - R + 4, y: C.y },                     // al cruzar aquí despierta
    lift: { x: C.x + R - 3.5, y: C.y },
    braziers: [0, 1, 2, 3].map((k) => { const a = k * Math.PI / 2 + Math.PI / 4; return { x: C.x + Math.cos(a) * (R - 2.2), y: C.y + Math.sin(a) * (R - 2.2) }; }),
    gateShut: false,
  };
  ch.braziers.push({ x: ante.x0 + 1.2, y: ante.y0 + 1.2 }, { x: ante.x0 + 1.2, y: ante.y1 - 1.2 });
  return ch;
}

/** ¿Está dentro del recinto (sala, pasillo o cámara)? */
export function inChamber(ch, floor, x, y) {
  return !!ch && floor === ch.floor && x >= ch.x0 && y >= ch.y0 && x < ch.x1 && y < ch.y1;
}

/** La reja: un muro mientras está cerrada. */
export function gateBlocks(ch, floor, x, y, r) {
  if (!ch || !ch.gateShut || floor !== ch.floor) return false;
  const G = ch.gate;
  return x + r > G.x0 && x - r < G.x1 && y + r > G.y0 && y - r < G.y1;
}
