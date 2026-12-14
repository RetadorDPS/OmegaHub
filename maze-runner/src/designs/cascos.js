// cascos.js — Maze Runner: El Laberinto · 5 piezas de equipo 3D (three.js r169)
// Archivo autocontenido: no importa nada; THREE llega como parámetro. Todo es determinista.

// ── Cuerpo de referencia (maniquí) ─────────────────────────────────────────────
// Todas las medidas en metros y en coordenadas LOCALES de cada anclaje.
// Ejes: +Y arriba, +Z delante, +X izquierda del personaje.
const BODY = {
  pelvisY: 0.95,        // altura (mundo) del anclaje de cadera y del de torso (cintura)
  headY: 1.51,          // altura (mundo) del anclaje de cabeza (cráneo r 0,12 centrado 0,12 encima)
  // Torso: [y, medio ancho rx, medio fondo rz] desde la cintura (y=0) hasta la base del cuello.
  torso: [
    [-0.07, 0.150, 0.106], [0.00, 0.150, 0.104], [0.08, 0.146, 0.100], [0.18, 0.160, 0.108],
    [0.28, 0.180, 0.117], [0.36, 0.190, 0.120], [0.42, 0.186, 0.114], [0.47, 0.168, 0.098],
    [0.51, 0.115, 0.075], [0.535, 0.058, 0.052],
  ],
  neck: { r: 0.052, y0: -0.07, y1: 0.06 },             // local de cabeza
  skull: { y: 0.12, r: 0.12 },
  nose: { y: 0.09, z: 0.11 },
  eyes: { x: 0.042, y: 0.13, z: 0.104 },
  mouth: { y: 0.05, z: 0.102 },
  pelvis: { y: -0.05, rx: 0.165, ry: 0.12, rz: 0.112 }, // elipsoide, local de cadera
  hip: { x: 0.10, y: -0.05 },                           // articulaciones de cadera (local de cadera)
  shoulder: { x: 0.22, y: 0.44, abduct: 15 },           // local de torso; brazos 15° abiertos en el visor
  deltoid: 0.056,
  upperArm: [[0, 0.050], [0.10, 0.046], [0.29, 0.038]],
  forearm: [[0, 0.040], [0.08, 0.041], [0.27, 0.029]],
  thigh: [[0, 0.066], [0.08, 0.079], [0.15, 0.077], [0.30, 0.066], [0.42, 0.056]],
  shin: [[0, 0.056], [0.06, 0.060], [0.14, 0.065], [0.26, 0.056], [0.36, 0.047], [0.42, 0.044]],
  // Pie (local de tobillo): [z, medio ancho, y arriba, y abajo]
  foot: [
    [-0.055, 0.028, 0.000, -0.036], [-0.035, 0.036, 0.024, -0.046], [0.020, 0.040, 0.022, -0.048],
    [0.080, 0.044, 0.004, -0.048], [0.140, 0.047, -0.012, -0.048], [0.185, 0.043, -0.022, -0.046],
    [0.203, 0.030, -0.028, -0.040],
  ],
  // Mano (local de muñeca, cuelga −Y). x se multiplica por side; palma hacia −X·side, pulgar hacia +Z.
  palm: { hx: 0.016, hz: 0.043, y0: -0.010, y1: -0.098 },
  fingers: [[0.029, 0.074, 0.0095], [0.010, 0.080, 0.0098], [-0.009, 0.074, 0.0092], [-0.027, 0.060, 0.0082]],
  thumb: { a: [-0.006, -0.026, 0.040], b: [-0.013, -0.086, 0.059], r: 0.011 },
};
function bodyLerp(tab, x) { // interpolación lineal en tablas [x, v1, v2…]
  if (x <= tab[0][0]) return tab[0].slice(1);
  for (let i = 1; i < tab.length; i++) {
    if (x <= tab[i][0]) { const a = tab[i - 1], b = tab[i], t = (x - a[0]) / (b[0] - a[0]); return a.slice(1).map((v, k) => v + (b[k + 1] - v) * t); }
  }
  return tab[tab.length - 1].slice(1);
}
const torsoAt = (y) => bodyLerp(BODY.torso, y);                // → [rx, rz]
const thighR = (t) => bodyLerp(BODY.thigh, t)[0];              // t = distancia bajo la cadera
const shinR = (t) => bodyLerp(BODY.shin, t)[0];                // t = distancia bajo la rodilla
const upperArmR = (t) => bodyLerp(BODY.upperArm, t)[0];
const forearmR = (t) => bodyLerp(BODY.forearm, t)[0];
const footAt = (z) => bodyLerp(BODY.foot, z);                  // → [medio ancho, arriba, abajo]
// Punto desplazado `off` metros fuera de una elipse (rx, rz) en el ángulo a (0 = +Z delante, π/2 = +X).
function ellOff(rx, rz, a, off) {
  const s = Math.sin(a), c = Math.cos(a); const px = rx * s, pz = rz * c;
  let nx = s / rx, nz = c / rz; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
  return [px + nx * off, pz + nz * off];
}

// ── Núcleo común: texturas, materiales y geometría (idéntico en los 8 archivos) ──
const TAU = Math.PI * 2;
const TILE = 0.25; // 1 repetición de textura cada 25 cm
const _CACHE = new WeakMap();
function _cache(THREE) { let c = _CACHE.get(THREE); if (!c) { c = { tex: {}, mat: {} }; _CACHE.set(THREE, c); } return c; }
function _hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function _rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const _clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ── Pintura en canvas ──
function _hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
function _rgba(c, a = 1, k = 1) { const [r, g, b] = _hex(c); return `rgba(${_clamp(Math.round(r * k), 0, 255)},${_clamp(Math.round(g * k), 0, 255)},${_clamp(Math.round(b * k), 0, 255)},${a})`; }
function _wrapDraw(w, h, x, y, m, fn) { // dibuja repetido en los bordes para que la textura sea continua
  const xs = [x], ys = [y]; if (x < m) xs.push(x + w); if (x > w - m) xs.push(x - w); if (y < m) ys.push(y + h); if (y > h - m) ys.push(y - h);
  for (const a of xs) for (const b of ys) fn(a, b);
}
function _grain(ctx, w, h, R, n, size, col, aMax) { for (let i = 0; i < n; i++) { ctx.fillStyle = _rgba(col, R() * aMax); const s = size * (0.5 + R()); ctx.fillRect(R() * w, R() * h, s, s); } }
function _blotch(ctx, w, h, R, n, rMin, rMax, col, aMax) {
  for (let i = 0; i < n; i++) { const x = R() * w, y = R() * h, r = rMin + R() * (rMax - rMin), a = aMax * (0.4 + 0.6 * R());
    _wrapDraw(w, h, x, y, r, (px, py) => { const g = ctx.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, _rgba(col, a)); g.addColorStop(1, _rgba(col, 0)); ctx.fillStyle = g; ctx.fillRect(px - r, py - r, r * 2, r * 2); }); }
}
function _scratch(ctx, w, h, R, n, len, col, aMax, width = 1) {
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) { const x = R() * w, y = R() * h, a = R() * TAU, l = len * (0.3 + R()); ctx.strokeStyle = _rgba(col, aMax * (0.3 + 0.7 * R())); ctx.lineWidth = width * (0.5 + R());
    _wrapDraw(w, h, x, y, l, (px, py) => { ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + Math.cos(a) * l * 0.5 + (R() - 0.5) * 6, py + Math.sin(a) * l * 0.5, px + Math.cos(a) * l, py + Math.sin(a) * l); ctx.stroke(); }); }
}
function _streaks(ctx, w, h, R, n, col, aMax, vertical = true, wobble = 3) {
  for (let i = 0; i < n; i++) { const p = R() * (vertical ? w : h); ctx.strokeStyle = _rgba(col, aMax * R()); ctx.lineWidth = 0.6 + R() * 2.2; ctx.beginPath();
    const ph = R() * TAU, fr = 1 + Math.floor(R() * 3);
    for (let s = 0; s <= 24; s++) { const t = s / 24 * (vertical ? h : w); const o = Math.sin(t / (vertical ? h : w) * TAU * fr + ph) * wobble;
      if (vertical) { if (s) ctx.lineTo(p + o, t); else ctx.moveTo(p + o, t); } else { if (s) ctx.lineTo(t, p + o); else ctx.moveTo(t, p + o); } }
    ctx.stroke(); }
}
function _stitchBorder(ctx, w, h, inset, col) {
  ctx.strokeStyle = _rgba('#1a120c', 0.55); ctx.lineWidth = 3; ctx.setLineDash([]); ctx.strokeRect(inset - 2, inset - 2, w - 2 * inset + 4, h - 2 * inset + 4);
  ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.setLineDash([7, 5]); ctx.strokeRect(inset, inset, w - 2 * inset, h - 2 * inset); ctx.setLineDash([]);
}
const PAINT = {
  tin(ctx, w, h, R) { ctx.fillStyle = '#8a8c85'; ctx.fillRect(0, 0, w, h); _streaks(ctx, w, h, R, 70, '#c9cbc4', 0.25, false, 1); _grain(ctx, w, h, R, 900, 2, '#3c3a36', 0.25);
    _blotch(ctx, w, h, R, 26, 6, 34, '#7a4524', 0.55); _blotch(ctx, w, h, R, 14, 3, 10, '#4a2a16', 0.6); _blotch(ctx, w, h, R, 10, 10, 30, '#2e2c28', 0.25); _scratch(ctx, w, h, R, 60, 28, '#dfe1da', 0.5); },
  rust(ctx, w, h, R) { ctx.fillStyle = '#5f3c27'; ctx.fillRect(0, 0, w, h); _blotch(ctx, w, h, R, 40, 6, 30, '#8a5430', 0.5); _blotch(ctx, w, h, R, 30, 4, 16, '#33231a', 0.55); _grain(ctx, w, h, R, 1400, 2, '#1e140d', 0.35); _scratch(ctx, w, h, R, 20, 20, '#a07050', 0.4); },
  rope(ctx, w, h, R) { ctx.fillStyle = '#937a52'; ctx.fillRect(0, 0, w, h); const n = 8, d = h / n;
    for (let i = -2; i < n + 2; i++) { for (let x = -w; x < w * 2; x += 2) { const y = i * d + x * 0.5; ctx.fillStyle = _rgba(((x / 2) % 3) ? '#a58c62' : '#7d6644', 0.5); ctx.fillRect(x % w, ((y % h) + h) % h, 2, d * 0.45); } }
    for (let i = 0; i < n; i++) for (let x = 0; x < w; x += 4) { ctx.fillStyle = _rgba('#3e3020', 0.5); ctx.fillRect(x, ((i * d + x * 0.5 + d * 0.5) % h + h) % h, 4, 2); }
    _grain(ctx, w, h, R, 600, 1.5, '#e8d8b0', 0.25); },
  burlap(ctx, w, h, R) { ctx.fillStyle = '#9c7f55'; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) { ctx.fillStyle = _rgba(y % 8 ? '#b0946a' : '#86693f', 0.6); ctx.fillRect(0, y, w, 2); }
    for (let x = 0; x < w; x += 4) { ctx.fillStyle = _rgba(x % 8 ? '#6b5332' : '#b89c70', 0.35); ctx.fillRect(x, 0, 2, h); }
    _grain(ctx, w, h, R, 500, 2, '#3a2a18', 0.3); _blotch(ctx, w, h, R, 10, 10, 40, '#4a3a26', 0.3); _blotch(ctx, w, h, R, 6, 8, 26, '#c8b088', 0.2); },
  wood(ctx, w, h, R) { ctx.fillStyle = '#86603a'; ctx.fillRect(0, 0, w, h); _streaks(ctx, w, h, R, 60, '#5a3a20', 0.6, true, 4); _streaks(ctx, w, h, R, 30, '#b08454', 0.35, true, 3);
    for (let i = 0; i < 2; i++) { const x = R() * w, y = R() * h; _wrapDraw(w, h, x, y, 14, (px, py) => { ctx.strokeStyle = _rgba('#3a2412', 0.6); ctx.lineWidth = 1.5; for (let r = 3; r < 12; r += 3) { ctx.beginPath(); ctx.ellipse(px, py, r * 0.6, r * 1.6, 0, 0, TAU); ctx.stroke(); } }); }
    _scratch(ctx, w, h, R, 25, 18, '#d8b88a', 0.3); },
  bark(ctx, w, h, R) { ctx.fillStyle = '#5a4330'; ctx.fillRect(0, 0, w, h); _streaks(ctx, w, h, R, 70, '#2e2016', 0.7, true, 2); _streaks(ctx, w, h, R, 40, '#8a7056', 0.45, true, 2);
    _blotch(ctx, w, h, R, 16, 4, 14, '#c2a27a', 0.45); _grain(ctx, w, h, R, 800, 2, '#1c140c', 0.35); },
  leather(ctx, w, h, R) { ctx.fillStyle = '#7a4a2a'; ctx.fillRect(0, 0, w, h); _blotch(ctx, w, h, R, 50, 8, 36, '#5a3218', 0.4); _blotch(ctx, w, h, R, 30, 6, 24, '#9a6a40', 0.3);
    _grain(ctx, w, h, R, 2600, 1.5, '#2a160a', 0.3); _scratch(ctx, w, h, R, 40, 16, '#c09068', 0.4); },
  leatherDark(ctx, w, h, R) { ctx.fillStyle = '#48301e'; ctx.fillRect(0, 0, w, h); _blotch(ctx, w, h, R, 40, 8, 30, '#2a1a10', 0.45); _blotch(ctx, w, h, R, 20, 6, 20, '#6a4a30', 0.3);
    _grain(ctx, w, h, R, 2200, 1.5, '#100a06', 0.35); _scratch(ctx, w, h, R, 30, 14, '#8a6a4c', 0.4); },
  seam(ctx, w, h, R) { PAINT.leather(ctx, w, h, R); _stitchBorder(ctx, w, h, w * 0.06, '#d9c79c'); },
  seamDark(ctx, w, h, R) { PAINT.leatherDark(ctx, w, h, R); _stitchBorder(ctx, w, h, w * 0.06, '#bba57a'); },
  chitin(ctx, w, h, R) { ctx.fillStyle = '#141317'; ctx.fillRect(0, 0, w, h);
    const iri = ['#1d4a46', '#3a2452', '#3d4a1e', '#24354f', '#4a2a2a'];
    for (let i = 0; i < 46; i++) { const c = iri[i % iri.length]; ctx.strokeStyle = _rgba(c, 0.14 + R() * 0.24); ctx.lineWidth = 4 + R() * 16; const y = R() * h, a = (R() - 0.5) * 0.6;
      _wrapDraw(w, h, w / 2, y, 30, (px, py) => { ctx.beginPath(); ctx.moveTo(px - w, py - a * w); ctx.bezierCurveTo(px - w * 0.3, py + 20 * (R() - 0.5), px + w * 0.3, py - 20 * (R() - 0.5), px + w, py + a * w); ctx.stroke(); }); }
    _streaks(ctx, w, h, R, 24, '#000000', 0.6, false, 6); _streaks(ctx, w, h, R, 18, '#8fa6a0', 0.18, false, 5); _scratch(ctx, w, h, R, 50, 22, '#b8c0c4', 0.35); _grain(ctx, w, h, R, 900, 1.5, '#000000', 0.4); },
  spike(ctx, w, h, R) { const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2a2622'); g.addColorStop(1, '#4a443a'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    _streaks(ctx, w, h, R, 50, '#0e0c0a', 0.7, true, 1); _streaks(ctx, w, h, R, 24, '#a09478', 0.25, true, 1); _grain(ctx, w, h, R, 600, 1.5, '#000000', 0.4); },
  tendon(ctx, w, h, R) { ctx.fillStyle = '#8c7058'; ctx.fillRect(0, 0, w, h); _streaks(ctx, w, h, R, 80, '#5a4030', 0.5, false, 2); _streaks(ctx, w, h, R, 50, '#c8ac90', 0.4, false, 2); _blotch(ctx, w, h, R, 10, 6, 20, '#4a2a20', 0.3); },
  steel(ctx, w, h, R) { ctx.fillStyle = '#979ca0'; ctx.fillRect(0, 0, w, h); _streaks(ctx, w, h, R, 60, '#c4c8cc', 0.3, false, 1);
    for (let i = 0; i < 110; i++) { const x = R() * w, y = R() * h, r = 6 + R() * 12; _wrapDraw(w, h, x, y, r, (px, py) => { const g = ctx.createRadialGradient(px - r * 0.3, py - r * 0.3, 0, px, py, r); g.addColorStop(0, 'rgba(214,218,222,0.16)'); g.addColorStop(0.75, 'rgba(120,124,128,0.04)'); g.addColorStop(1, 'rgba(50,52,54,0.14)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill(); }); }
    _blotch(ctx, w, h, R, 12, 10, 40, '#3a3634', 0.3); _blotch(ctx, w, h, R, 6, 4, 14, '#6a4024', 0.35); _scratch(ctx, w, h, R, 50, 26, '#eef0f2', 0.45); },
  engraved(ctx, w, h, R) { PAINT.steel(ctx, w, h, R); ctx.strokeStyle = 'rgba(30,30,32,0.75)'; ctx.lineWidth = 2.2; const y0 = h * 0.3, y1 = h * 0.7;
    ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(w, y0); ctx.moveTo(0, y1); ctx.lineTo(w, y1); ctx.stroke(); ctx.lineWidth = 1.6;
    for (let k = 0; k < 4; k++) { const cx = (k + 0.5) * w / 4, cy = h / 2, r = (y1 - y0) * 0.32; ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.2, Math.PI * 1.75); ctx.stroke(); ctx.beginPath(); ctx.arc(cx + r * 0.9, cy + r * 0.1, r * 0.45, Math.PI, TAU * 0.95); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - w / 8, cy + r * 0.8); ctx.quadraticCurveTo(cx - w / 16, cy - r, cx, cy - r); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(230,232,236,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, y0 + 2); ctx.lineTo(w, y0 + 2); ctx.moveTo(0, y1 + 2); ctx.lineTo(w, y1 + 2); ctx.stroke(); },
  iron(ctx, w, h, R) { ctx.fillStyle = '#56534e'; ctx.fillRect(0, 0, w, h); _blotch(ctx, w, h, R, 30, 6, 26, '#2a2826', 0.45); _blotch(ctx, w, h, R, 14, 4, 14, '#6a4026', 0.35); _grain(ctx, w, h, R, 1600, 2, '#111111', 0.35); _scratch(ctx, w, h, R, 30, 20, '#a6a39c', 0.4); },
  cloth(ctx, w, h, R) { ctx.fillStyle = '#6c604f'; ctx.fillRect(0, 0, w, h); _grain(ctx, w, h, R, 1800, 1.5, '#2a241c', 0.3);
    ctx.strokeStyle = 'rgba(40,32,22,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); for (let k = -h; k < w + h; k += 32) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + h, h); ctx.stroke(); ctx.beginPath(); ctx.moveTo(k + h, 0); ctx.lineTo(k, h); ctx.stroke(); } ctx.setLineDash([]);
    _blotch(ctx, w, h, R, 8, 10, 30, '#3a3024', 0.3); },
  cruel(ctx, w, h, R) { ctx.fillStyle = '#e4e6e7'; ctx.fillRect(0, 0, w, h); _grain(ctx, w, h, R, 900, 1.5, '#9aa0a6', 0.12);
    ctx.strokeStyle = 'rgba(120,128,136,0.55)'; ctx.lineWidth = 1.6; ctx.strokeRect(w * 0.06, h * 0.06, w * 0.88, h * 0.88); ctx.beginPath(); ctx.moveTo(w * 0.06, h * 0.62); ctx.lineTo(w * 0.94, h * 0.62); ctx.stroke();
    for (const [x, y] of [[0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]]) { ctx.fillStyle = 'rgba(110,116,122,0.7)'; ctx.beginPath(); ctx.arc(x * w, y * h, 3, 0, TAU); ctx.fill(); }
    ctx.fillStyle = 'rgba(90,98,106,0.55)'; ctx.font = `bold ${Math.round(h * 0.06)}px sans-serif`; ctx.fillText('CRUEL · B-7', w * 0.12, h * 0.74);
    _blotch(ctx, w, h, R, 8, 10, 40, '#8a8e90', 0.12); _scratch(ctx, w, h, R, 24, 18, '#7a8088', 0.3); },
  cruelGrey(ctx, w, h, R) { ctx.fillStyle = '#a3a9ae'; ctx.fillRect(0, 0, w, h); _grain(ctx, w, h, R, 900, 1.5, '#5c6268', 0.2); _blotch(ctx, w, h, R, 6, 10, 30, '#6c7278', 0.15); _scratch(ctx, w, h, R, 16, 16, '#d8dcdf', 0.3); },
  rubber(ctx, w, h, R) { ctx.fillStyle = '#383c41'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = 'rgba(14,16,18,0.6)'; for (let y = 0; y < h; y += 8) for (let x = (y / 8) % 2 * 4; x < w; x += 8) ctx.fillRect(x, y, 4, 4); _grain(ctx, w, h, R, 600, 1.5, '#7a8088', 0.2); },
  bone(ctx, w, h, R) { ctx.fillStyle = '#d6c9aa'; ctx.fillRect(0, 0, w, h); _streaks(ctx, w, h, R, 30, '#a89a7a', 0.4, true, 2); _grain(ctx, w, h, R, 700, 1.5, '#6a5a40', 0.3); _scratch(ctx, w, h, R, 12, 20, '#5a4a32', 0.5); },
  tar(ctx, w, h, R) { ctx.fillStyle = '#1d1611'; ctx.fillRect(0, 0, w, h); _blotch(ctx, w, h, R, 40, 3, 12, '#4a3a2a', 0.5); _blotch(ctx, w, h, R, 20, 2, 6, '#8a7050', 0.35); _grain(ctx, w, h, R, 400, 2, '#000000', 0.5); },
  feather(ctx, w, h, R) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1; for (let y = -w; y < h + w; y += 5) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y + w * 0.45); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, w * 0.06, h); for (let i = 0; i < 6; i++) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(R() * w, R() * h, 3, 12); } },
};
function _canvas(w, h) {
  if (typeof document !== 'undefined' && document.createElement) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  return null;
}
function texOf(THREE, kit, key, size = 256, rep = [1, 1]) {
  const C = _cache(THREE); const ck = key + '|' + size + '|' + rep.join('x'); if (ck in C.tex) return C.tex[ck];
  const paint = PAINT[key]; let t = null;
  try {
    const fn = (ctx, w, h) => paint(ctx, w, h, _rng(_hash(key)));
    if (kit && typeof kit.canvasTex === 'function') t = kit.canvasTex(size, size, fn, rep) || null;
    else { const cv = _canvas(size, size); const ctx = cv && cv.getContext('2d');
      if (ctx) { fn(ctx, size, size); t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 4; t.needsUpdate = true; } }
  } catch (e) { t = null; }
  C.tex[ck] = t; return t;
}
// Biblioteca de materiales: c color base · r rugosidad · m metalicidad · p textura · e emisivo
const MATS = {
  tin: { c: '#86877f', r: 0.62, m: 0.45, p: 'tin' }, rust: { c: '#5e3c28', r: 0.9, m: 0.3, p: 'rust' },
  rope: { c: '#937a52', r: 1, m: 0, p: 'rope' }, burlap: { c: '#9c7f55', r: 1, m: 0, p: 'burlap' },
  wood: { c: '#86603a', r: 0.82, m: 0, p: 'wood' }, bark: { c: '#5a4330', r: 0.95, m: 0, p: 'bark' },
  leather: { c: '#7a4a2a', r: 0.82, m: 0, p: 'leather' }, leatherDark: { c: '#48301e', r: 0.8, m: 0, p: 'leatherDark' },
  seam: { c: '#7a4a2a', r: 0.82, m: 0, p: 'seam' }, seamDark: { c: '#48301e', r: 0.8, m: 0, p: 'seamDark' },
  chitin: { c: '#18171b', r: 0.32, m: 0.35, p: 'chitin', s: 512 }, spike: { c: '#302b25', r: 0.45, m: 0.15, p: 'spike' },
  tendon: { c: '#8c7058', r: 0.7, m: 0, p: 'tendon' },
  steel: { c: '#979ca0', r: 0.38, m: 0.6, p: 'steel', s: 512 }, engraved: { c: '#979ca0', r: 0.38, m: 0.6, p: 'engraved', s: 512 },
  iron: { c: '#56534e', r: 0.6, m: 0.5, p: 'iron' }, rivet: { c: '#7a7870', r: 0.45, m: 0.6 }, brass: { c: '#8a6a3a', r: 0.45, m: 0.55 },
  cloth: { c: '#6c604f', r: 1, m: 0, p: 'cloth' },
  cruel: { c: '#e4e6e7', r: 0.42, m: 0.05, p: 'cruel' }, cruelGrey: { c: '#a3a9ae', r: 0.5, m: 0.15, p: 'cruelGrey' },
  rubber: { c: '#383c41', r: 0.9, m: 0, p: 'rubber' }, cruelBlue: { c: '#7fc0e6', r: 0.35, m: 0, e: '#2a6f9c', ei: 0.55 },
  visor: { c: '#151d23', r: 0.12, m: 0.4 }, bone: { c: '#d6c9aa', r: 0.6, m: 0, p: 'bone' }, tar: { c: '#1d1611', r: 0.35, m: 0, p: 'tar' },
  venom: { c: '#8c9c3a', r: 0.25, m: 0, e: '#1c2604', ei: 1 }, ember: { c: '#4a2410', r: 0.9, m: 0, e: '#3a1404', ei: 1 },
  featherGrey: { c: '#8a8276', r: 0.9, m: 0, p: 'feather', t: '#8a8276' }, featherRed: { c: '#7c3826', r: 0.9, m: 0, p: 'feather', t: '#7c3826' },
  featherBlack: { c: '#232022', r: 0.8, m: 0, p: 'feather', t: '#2a2628' }, featherOrange: { c: '#a85a2a', r: 0.9, m: 0, p: 'feather', t: '#a85a2a' },
  featherWhite: { c: '#dcdcd8', r: 0.8, m: 0, p: 'feather', t: '#dcdcd8' },
  // M6B-2: materiales de los conjuntos nuevos (texturas de siempre con otro tinte: sin texturas nuevas)
  canvasGreen: { c: '#5d6b45', r: 1, m: 0, p: 'cloth', t: '#a3b07e' }, leatherTan: { c: '#a07a4e', r: 0.8, m: 0, p: 'leather', t: '#e0bf94' },
  seamTan: { c: '#a07a4e', r: 0.8, m: 0, p: 'seam', t: '#e0bf94' }, fur: { c: '#6e5a44', r: 1, m: 0, p: 'burlap', t: '#7d6a56' },
  huntDark: { c: '#3a2c22', r: 0.85, m: 0, p: 'leatherDark', t: '#9a8a7a' }, boneDark: { c: '#b8a888', r: 0.65, m: 0, p: 'bone', t: '#c4b494' },
  clothRed: { c: '#7a2420', r: 1, m: 0, p: 'cloth', t: '#d0544c' }, steelBright: { c: '#c4c9cd', r: 0.28, m: 0.8, p: 'steel', s: 512, t: '#eef2f6' },
  bronzeA: { c: '#a7773a', r: 0.42, m: 0.7, p: 'steel', s: 512, t: '#e0a464' }, bronzeEng: { c: '#a7773a', r: 0.42, m: 0.7, p: 'engraved', s: 512, t: '#e0a464' },
  verdigris: { c: '#5e8f7c', r: 0.7, m: 0.3, p: 'iron', t: '#b0e4d0' }, blackSteel: { c: '#34373d', r: 0.32, m: 0.8, p: 'steel', s: 512, t: '#5c626c' },
  blackEng: { c: '#34373d', r: 0.32, m: 0.8, p: 'engraved', s: 512, t: '#5c626c' }, gold: { c: '#d9a640', r: 0.3, m: 0.85 },
  emberRune: { c: '#ff7a2a', r: 0.5, m: 0, e: '#ff5a10', ei: 1.1 },
};
function matOf(THREE, kit, key) {
  const C = _cache(THREE); if (C.mat[key]) return C.mat[key];
  const d = MATS[key]; if (!d) throw new Error('material desconocido: ' + key);
  const p = { color: d.c, roughness: d.r, metalness: d.m, side: THREE.DoubleSide };
  if (d.p) { const t = texOf(THREE, kit, d.p, d.s || 256); if (t) { p.map = t; p.color = d.t || '#ffffff'; } }
  if (d.e) { p.emissive = d.e; p.emissiveIntensity = d.ei; }
  const m = new THREE.MeshStandardMaterial(p); m.name = key; m.userData.base = d.c; C.mat[key] = m;
  if (d.m >= 0.4) globalThis.__mrMetal?.(m);   // M7C: los metales reflejan el entorno (src/matlib.js)
  return m;
}

// ── Geometría ──
const v3 = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]), norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] };
function geoOf(THREE, pos, uv, idx, flat) {
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  if (flat) { const n = g.toNonIndexed(); g.dispose(); g = n; }
  g.computeVertexNormals(); return g;
}
// Superficie entre anillos (todos con el mismo nº de puntos). o.closed: anillo cerrado; o.capA/o.capB: tapas; o.flat: caras planas.
function loftGeo(THREE, rings, o = {}) {
  const n = rings[0].length, L = rings.length, cl = o.closed !== false, m = cl ? n + 1 : n; const pos = [], uv = [], idx = [];
  const cen = rings.map((r) => v3.mul(r.reduce((s, p) => v3.add(s, p), [0, 0, 0]), 1 / r.length));
  const per = rings[0].reduce((s, p, j) => s + (j || cl ? v3.len(v3.sub(p, rings[0][(j + n - 1) % n])) : 0), 0);
  const uS = o.u !== undefined ? o.u : Math.max(1, Math.round(per / TILE)); let acc = 0;
  for (let i = 0; i < L; i++) { if (i) acc += v3.len(v3.sub(cen[i], cen[i - 1])); for (let j = 0; j < m; j++) { const p = rings[i][j % n]; pos.push(p[0], p[1], p[2]); uv.push(j / (m - 1) * uS, o.v !== undefined ? i / (L - 1) * o.v : acc / TILE); } }
  for (let i = 0; i < L - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; idx.push(a, c, b, b, c, d); }
  const cap = (ri, flip) => { const c0 = pos.length / 3; const p = cen[ri]; pos.push(p[0], p[1], p[2]); uv.push(0.5, 0.5);
    for (let j = 0; j < n; j++) { const q = rings[ri][j]; pos.push(q[0], q[1], q[2]); uv.push(0.5 + 0.5 * Math.cos(j / n * TAU), 0.5 + 0.5 * Math.sin(j / n * TAU)); }
    for (let j = 0; j < n; j++) { const a = c0 + 1 + j, b = c0 + 1 + (j + 1) % n; if (flip) idx.push(c0, b, a); else idx.push(c0, a, b); } };
  if (o.capA) cap(0, false); if (o.capB) cap(L - 1, true);
  return geoOf(THREE, pos, uv, idx, o.flat);
}
// Placa con grosor: f(u,v) da la cara INTERIOR; la exterior se separa `thick` hacia fuera (lejos de ref).
function patchGeo(THREE, nu, nv, f, o = {}) {
  const th = o.thick !== undefined ? o.thick : 0.004, ref = o.ref || (() => [0, 0, 0]); const P = [], N = [];
  for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) P.push(f(u / nu, v / nv));
  const at = (u, v) => P[v * (nu + 1) + u];
  const W = !!o.wrapU; // o.wrapU: la superficie da la vuelta completa (u=0 y u=1 coinciden)
  for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) {
    const un = W ? (u + 1 > nu ? 1 : u + 1) : Math.min(u + 1, nu), up = W ? (u - 1 < 0 ? nu - 1 : u - 1) : Math.max(u - 1, 0);
    const du = v3.sub(at(un, v), at(up, v)), dv = v3.sub(at(u, Math.min(v + 1, nv)), at(u, Math.max(v - 1, 0)));
    const p = at(u, v); let n = v3.cross(du, dv); if (v3.len(n) < 1e-9) n = v3.sub(p, ref(p)); n = v3.norm(n); if (v3.dot(n, v3.sub(p, ref(p))) < 0) n = v3.mul(n, -1); N.push(n); }
  const O = P.map((p, i) => v3.add(p, v3.mul(N[i], th)));
  let su = 1, sv = 1; if (o.uv !== 'unit') { let lu = 0, lv = 0; for (let u = 1; u <= nu; u++) lu += v3.len(v3.sub(at(u, nv >> 1), at(u - 1, nv >> 1))); for (let v = 1; v <= nv; v++) lv += v3.len(v3.sub(at(nu >> 1, v), at(nu >> 1, v - 1))); su = lu / TILE; sv = lv / TILE; }
  const pos = [], uv = [], idx = [];
  for (let i = 0; i < O.length; i++) { pos.push(...O[i]); uv.push((i % (nu + 1)) / nu * su, Math.floor(i / (nu + 1)) / nv * sv); }
  for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const a = v * (nu + 1) + u, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  if (th > 0 && o.rim !== false) { const loops = [];
    if (W) { for (const v of [0, nv]) { const row = []; for (let u = 0; u < nu; u++) row.push(v * (nu + 1) + u); if (v3.len(v3.sub(P[row[0]], P[row[nu >> 1]])) > 1e-6) loops.push(row); } }
    else { const loop = []; for (let u = 0; u <= nu; u++) loop.push(u); for (let v = 1; v <= nv; v++) loop.push(v * (nu + 1) + nu); for (let u = nu - 1; u >= 0; u--) loop.push(nv * (nu + 1) + u); for (let v = nv - 1; v >= 1; v--) loop.push(v * (nu + 1)); loops.push(loop); }
    for (const loop of loops) { const b0 = pos.length / 3; loop.forEach((k, i) => { pos.push(...O[k], ...P[k]); uv.push(i / loop.length * 4, 0, i / loop.length * 4, 0.05); });
      for (let i = 0; i < loop.length; i++) { const a = b0 + i * 2, b = b0 + ((i + 1) % loop.length) * 2; idx.push(a, a + 1, b, b, a + 1, b + 1); } } }
  return geoOf(THREE, pos, uv, idx, o.flat);
}
function _frames(pts, loop, up) {
  const n = pts.length, T = [], Nn = [];
  for (let i = 0; i < n; i++) { const a = pts[loop ? (i - 1 + n) % n : Math.max(i - 1, 0)], b = pts[loop ? (i + 1) % n : Math.min(i + 1, n - 1)]; T.push(v3.norm(v3.sub(b, a))); }
  for (let i = 0; i < n; i++) { let nn;
    if (up) { nn = v3.cross(v3.norm(v3.cross(T[i], up)), T[i]); }
    else if (i === 0) { const t = T[0]; const h = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; nn = v3.norm(v3.cross(v3.cross(t, h), t)); }
    else { const p = Nn[i - 1]; nn = v3.norm(v3.sub(p, v3.mul(T[i], v3.dot(p, T[i])))); }
    Nn.push(v3.norm(nn)); }
  return { T, N: Nn, B: T.map((t, i) => v3.cross(t, Nn[i])) };
}
// Tubo a lo largo de una polilínea (cuerdas, tendones, astas). r: número o función de t∈[0,1].
function tubeGeo(THREE, pts, r, seg = 6, o = {}) {
  const loop = !!o.loop, F = _frames(pts, loop, o.up); const rings = pts.map((p, i) => { const rr = typeof r === 'function' ? r(i / (pts.length - 1)) : r; const ring = [];
    for (let k = 0; k < seg; k++) { const a = k / seg * TAU + (o.twist || 0); ring.push(v3.add(p, v3.add(v3.mul(F.N[i], Math.cos(a) * rr * (o.sx || 1)), v3.mul(F.B[i], Math.sin(a) * rr)))); } return ring; });
  if (loop) rings.push(rings[0]);
  return loftGeo(THREE, rings, { capA: !loop && o.caps, capB: !loop && o.caps, flat: o.flat, u: o.u !== undefined ? o.u : 1 });
}
// Correa plana apoyada sobre una superficie: out(p) da la normal exterior en cada punto.
function strapGeo(THREE, pts, w, t, out, o = {}) {
  const loop = !!o.loop, n = pts.length; const rings = pts.map((p, i) => { const a = pts[loop ? (i - 1 + n) % n : Math.max(i - 1, 0)], b = pts[loop ? (i + 1) % n : Math.min(i + 1, n - 1)];
    const T = v3.norm(v3.sub(b, a)), O = v3.norm(typeof out === 'function' ? out(p) : out); const W = v3.norm(v3.cross(T, O)); const hw = (typeof w === 'function' ? w(i / (n - 1)) : w) / 2;
    return [v3.sub(p, v3.mul(W, hw)), v3.add(p, v3.mul(W, hw)), v3.add(v3.add(p, v3.mul(W, hw)), v3.mul(O, t)), v3.add(v3.sub(p, v3.mul(W, hw)), v3.mul(O, t))]; });
  if (loop) rings.push(rings[0]);
  return loftGeo(THREE, rings, { capA: !loop, capB: !loop, flat: true, u: 1 });
}
function latheGeo(THREE, prof, seg = 10, a0 = 0, al = TAU) { return new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(p[0], p[1])), seg, a0, al); }
// Superficie plana de doble cara a partir de un contorno 2D convexo-ish (plumas, chapas recortadas). Plano XY.
function shapeGeo(THREE, outline, th = 0) {
  const pos = [], uv = [], idx = []; const n = outline.length; let cx = 0, cy = 0; outline.forEach((p) => { cx += p[0] / n; cy += p[1] / n; });
  let mnx = Infinity, mxx = -Infinity, mny = Infinity, mxy = -Infinity; outline.forEach((p) => { mnx = Math.min(mnx, p[0]); mxx = Math.max(mxx, p[0]); mny = Math.min(mny, p[1]); mxy = Math.max(mxy, p[1]); });
  const U = (p) => [(p[0] - mnx) / ((mxx - mnx) || 1), (p[1] - mny) / ((mxy - mny) || 1)];
  const face = (z) => { const c0 = pos.length / 3; pos.push(cx, cy, z); uv.push(...U([cx, cy])); outline.forEach((p) => { pos.push(p[0], p[1], z); uv.push(...U(p)); });
    for (let j = 0; j < n; j++) idx.push(c0, c0 + 1 + j, c0 + 1 + (j + 1) % n); return c0; };
  const f0 = face(th / 2); if (th > 0) { const f1 = face(-th / 2); for (let j = 0; j < n; j++) { const a = f0 + 1 + j, b = f0 + 1 + (j + 1) % n, c = f1 + 1 + j, d = f1 + 1 + (j + 1) % n; idx.push(a, c, b, b, c, d); } }
  return geoOf(THREE, pos, uv, idx, th > 0);
}

// ── Constructor de piezas: agrupa geometrías por (parte, material) en un mesh por grupo ──
function _rotM(r) { const [x, y, z] = r; const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z);
  return [c * e, -c * f, d, a * f + b * e * d, a * e - b * f * d, -b * c, b * f - a * e * d, b * e + a * f * d, a * c]; } // filas, orden XYZ
const _mv = (M, p) => [M[0] * p[0] + M[1] * p[1] + M[2] * p[2], M[3] * p[0] + M[4] * p[1] + M[5] * p[2], M[6] * p[0] + M[7] * p[1] + M[8] * p[2]];
function piece(THREE, kit, id) {
  const parts = new Map(); const order = [];
  const api = {
    THREE, kit, id,
    mat: (k) => matOf(THREE, kit, k),
    add(part, mk, geo, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
      const key = part + '|' + mk; let b = parts.get(key); if (!b) { b = { part, mk, pos: [], nor: [], uv: [], idx: [] }; parts.set(key, b); order.push(key); }
      const R = _rotM(r), ss = typeof s === 'number' ? [s, s, s] : s; const P = geo.attributes.position, Nn = geo.attributes.normal, UV = geo.attributes.uv; const base = b.pos.length / 3;
      for (let i = 0; i < P.count; i++) { const q = _mv(R, [P.getX(i) * ss[0], P.getY(i) * ss[1], P.getZ(i) * ss[2]]); b.pos.push(q[0] + p[0], q[1] + p[1], q[2] + p[2]);
        const nn = Nn ? v3.norm(_mv(R, [Nn.getX(i) / ss[0], Nn.getY(i) / ss[1], Nn.getZ(i) / ss[2]])) : [0, 1, 0]; b.nor.push(nn[0], nn[1], nn[2]); b.uv.push(UV ? UV.getX(i) : 0, UV ? UV.getY(i) : 0); }
      if (geo.index) { const ix = geo.index.array; for (let i = 0; i < ix.length; i++) b.idx.push(ix[i] + base); } else for (let i = 0; i < P.count; i++) b.idx.push(base + i);
      geo.dispose(); return api;
    },
    box: (w, h, d, a = 1, b = 1, c = 1) => new THREE.BoxGeometry(w, h, d, a, b, c),
    cyl: (rt, rb, h, seg = 8, hs = 1, open = false, t0 = 0, tl = TAU) => new THREE.CylinderGeometry(rt, rb, h, seg, hs, open, t0, tl),
    cone: (r, h, seg = 8) => new THREE.ConeGeometry(r, h, seg, 1),
    sph: (r, ws = 8, hs = 6, p0 = 0, pl = TAU, t0 = 0, tl = Math.PI) => new THREE.SphereGeometry(r, ws, hs, p0, pl, t0, tl),
    tor: (R, r, rs = 5, ts = 12, arc = TAU) => new THREE.TorusGeometry(R, r, rs, ts, arc),
    lathe: (prof, seg = 10, a0, al) => latheGeo(THREE, prof, seg, a0, al),
    loft: (rings, o) => loftGeo(THREE, rings, o), patch: (nu, nv, f, o) => patchGeo(THREE, nu, nv, f, o),
    tube: (pts, r, seg, o) => tubeGeo(THREE, pts, r, seg, o), strap: (pts, w, t, out, o) => strapGeo(THREE, pts, w, t, out, o),
    shape: (outline, th) => shapeGeo(THREE, outline, th),
    done(o = {}) {
      const g = new THREE.Group(); g.name = id; const mir = o.mirror ? -1 : 1;
      if (kit?.batch07) {
        const part = kit.batch07(id, order.map(k => parts.get(k)), MATS, mir);
        if (part) return part;
      }
      for (const key of order) { const b = parts.get(key); if (mir < 0) { for (let i = 0; i < b.pos.length; i += 3) { b.pos[i] = -b.pos[i]; b.nor[i] = -b.nor[i]; } for (let i = 0; i < b.idx.length; i += 3) { const t = b.idx[i + 1]; b.idx[i + 1] = b.idx[i + 2]; b.idx[i + 2] = t; } }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2)); geo.setIndex(b.idx);
        const mesh = new THREE.Mesh(geo, matOf(THREE, kit, b.mk)); mesh.name = id + ':' + b.part + (order.filter((k) => parts.get(k).part === b.part).length > 1 ? '_' + b.mk : ''); g.add(mesh); }
      Object.assign(g.userData, o.userData || {}, { pieceId: id }); return g;
    },
  };
  return api;
}
// Utilidades para iconos SVG
const SV = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${body}</svg>`;
const INK = '#1b1510';

// ── Piezas ──
// Cascos: origen en el anclaje de cabeza. Cráneo: esfera r 0,12 centrada en (0, 0,12, 0).
const HC = [0, BODY.skull.y, 0];
const D2R = Math.PI / 180;
const hdir = (a, e) => [Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)]; // a: 0 = cara (+Z), π/2 = izquierda (+X)
const hpt = (a, e, R) => v3.add(HC, v3.mul(hdir(a, e), R));
const href = () => HC;
const hout = (p) => v3.norm(v3.sub(p, HC));
// Borde inferior: elevación (rad) según el azimut, mezclando frente / lado / nuca
const eMin = (a, f, s, b) => { const c = Math.cos(a); return (s + (f - s) * Math.max(0, c) ** 1.4 + (b - s) * Math.max(0, -c) ** 1.4) * D2R; };
const crestPts = (p0, p1, n, R) => { const pts = []; for (let i = 0; i <= n; i++) { const ps = (p0 + (p1 - p0) * i / n) * D2R; pts.push(v3.add(HC, [0, Math.cos(ps) * R, -Math.sin(ps) * R])); } return pts; };
const rimLoop = (f, s, b, de, R, n = 24) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return hpt(a, eMin(a, f, s, b) + de * D2R, R); });

const BASE = [
  {
    id: 'casco_olla', name: 'Olla abollada', tier: 1,
    desc: 'Una olla de la cocina, ladeada hacia atrás y atada bajo la barbilla con cuerda: suena a campana con cada golpe.',
    lore: 'Sartén todavía la reclama cada vez que alguien la lleva puesta a la hora de la cena.',
    stats: { armor: 0.04, weight: 1.5 },
    recipe: { chatarra: 2, tela: 1 },
    icon: SV(`<path d="M8 38 Q6 14 30 9 Q54 6 58 26 L58 30 Q34 30 8 42 Z" fill="#86877f" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M14 30 Q16 16 30 13" stroke="#c9cbc4" stroke-width="2" fill="none"/><circle cx="40" cy="18" r="3" fill="#7a4524"/><circle cx="22" cy="26" r="2" fill="#7a4524"/>
<path d="M7 40 Q34 28 59 30" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M7 40 Q34 28 59 30" stroke="#9a9b93" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M50 22 q9 -2 9 6" stroke="${INK}" stroke-width="4.5" fill="none"/><path d="M50 22 q9 -2 9 6" stroke="#86877f" stroke-width="2" fill="none"/>
<path d="M56 32 Q52 50 36 58 Q24 60 18 46" stroke="${INK}" stroke-width="4.6" fill="none" stroke-linecap="round"/><path d="M56 32 Q52 50 36 58 Q24 60 18 46" stroke="#b39a6c" stroke-width="2.6" fill="none" stroke-dasharray="3 1.5" stroke-linecap="round"/>`),
    build(THREE, kit) {
      const P = piece(THREE, kit, 'casco_olla'); const th = -0.45, ct = Math.cos(th), st = Math.sin(th);
      const tilt = (q) => v3.add(HC, [q[0], q[1] * ct - q[2] * st, q[1] * st + q[2] * ct]);
      const prof = [[0.134, -0.025], [0.134, 0.06], [0.131, 0.095], [0.118, 0.118], [0.07, 0.128], [0.0001, 0.13]];
      const pr = (v) => { const x = v * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(x)), t = x - i; return [prof[i][0] + (prof[i + 1][0] - prof[i][0]) * t, prof[i][1] + (prof[i + 1][1] - prof[i][1]) * t]; };
      const dents = [[0.6, 0.35, 0.004], [2.4, 0.55, 0.0035], [4.1, 0.25, 0.004], [5.3, 0.75, 0.003], [1.5, 0.85, 0.003]];
      const dent = (a, v) => dents.reduce((s, [da, dv, k]) => s + k * Math.exp(-(((Math.atan2(Math.sin(a - da), Math.cos(a - da))) / 0.35) ** 2 + ((v - dv) / 0.12) ** 2)), 0);
      const q = (a, v, extra = 0) => { const [r, y] = pr(v); const p = [r * Math.sin(a), y, r * Math.cos(a)]; const l = v3.len(p); return v3.mul(p, (l - dent(a, v) + extra) / l); };
      P.add('olla', 'tin', P.patch(16, 6, (u, v) => tilt(q(u * TAU, v)), { thick: 0.0025, ref: href, wrapU: true }));
      P.add('borde', 'tin', P.tube(Array.from({ length: 16 }, (_, i) => tilt(q(i / 16 * TAU, 0, 0.002))), 0.0032, 4, { loop: true }));
      P.add('forro', 'burlap', P.patch(16, 1, (u, v) => { const a = u * TAU; const p = [0.129 * Math.sin(a), -0.034 + v * 0.02, 0.129 * Math.cos(a)]; return tilt(p); }, { thick: 0, wrapU: true, ref: href }));
      // asas laterales y cuerda bajo la barbilla
      const hand = []; for (const s of [1, -1]) { const pts = [[0.135, 0.05, 0.032], [0.157, 0.05, 0.02], [0.163, 0.05, 0], [0.157, 0.05, -0.02], [0.135, 0.05, -0.032]].map((p) => tilt([p[0] * s, p[1], p[2]])); hand.push(pts[2]); P.add('asas', 'tin', P.tube(pts, 0.0038, 5)); }
      const rope = [hand[0], v3.add(HC, [0.138, -0.03, 0.03]), v3.add(HC, [0.104, -0.078, 0.07]), v3.add(HC, [0.05, -0.098, 0.09]), v3.add(HC, [0, -0.103, 0.096])];
      const full = rope.concat(rope.slice(0, -1).reverse().map((p) => [-p[0], p[1], p[2]]));
      P.add('cuerda', 'rope', P.tube(full, 0.0042, 5));
      P.add('cuerda', 'rope', P.sph(0.008, 6, 4), [0, HC[1] - 0.104, 0.098]);
      return P.done();
    },
  },
  {
    id: 'casco_cuero', name: 'Capucha de cuero cosido', tier: 2,
    desc: 'Seis gajos de cuero curtido cosidos a mano, con orejeras y una banda remachada en la frente: cómoda y discreta.',
    lore: 'El cuero sale de los cerdos del Área; los Corredores la llevan porque no hace ruido al rozar la hiedra.',
    stats: { armor: 0.06, weight: 1 },
    recipe: { cuero: 3, tela: 1, chatarra: 1 },
    icon: SV(`<path d="M10 40 Q8 8 32 7 Q56 8 54 40 Z" fill="#7a4a2a" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M32 7 V36 M20 10 Q15 22 16 38 M44 10 Q49 22 48 38" stroke="#d9c79c" stroke-width="1.3" stroke-dasharray="2 1.6" fill="none"/>
<path d="M9 34 Q32 28 55 34 L55 41 Q32 35 9 41 Z" fill="#48301e" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><circle cx="16" cy="37" r="1.6" fill="#e0b860"/><circle cx="48" cy="37" r="1.6" fill="#e0b860"/><circle cx="32" cy="33.5" r="1.6" fill="#e0b860"/>
<path d="M9 40 L8 54 Q12 58 17 55 L16 41 Z M55 40 L56 54 Q52 58 47 55 L48 41 Z" fill="#48301e" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M12 56 v6 M52 56 v6" stroke="#48301e" stroke-width="2.4"/><circle cx="32" cy="7" r="3" fill="#48301e" stroke="${INK}" stroke-width="1.6"/>`),
    build(THREE, kit) {
      const P = piece(THREE, kit, 'casco_cuero'); const F = 22, S = -14, B = -30;
      for (let k = 0; k < 6; k++) { const a0 = (k * 60 - 30) * D2R;
        P.add('gajos', 'seam', P.patch(4, 6, (u, v) => { const a = a0 + u * 60 * D2R, e0 = eMin(a, F, S, B); return hpt(a, e0 + (86 * D2R - e0) * v, 0.127 + 0.003 * Math.sin(Math.PI * u) * (1 - v)); }, { thick: 0.003, ref: href, uv: 'unit' })); }
      P.add('boton', 'leatherDark', P.sph(0.014, 8, 4, 0, TAU, 0, Math.PI / 2), [0, HC[1] + 0.127, 0], [0, 0, 0], [1, 0.5, 1]);
      P.add('banda', 'leatherDark', P.strap(rimLoop(F, S, B, 2.5, 0.1305), 0.022, 0.003, hout, { loop: true }));
      for (const ad of [40, -40, 105, -105, 165, -165]) { const a = ad * D2R; P.add('remaches', 'brass', P.sph(0.0036, 6, 4), hpt(a, eMin(a, F, S, B) + 2.5 * D2R, 0.1335)); }
      for (const s of [1, -1]) { // orejeras con cordón
        P.add('orejeras', 'seamDark', P.patch(4, 4, (u, v) => { const a = s * (68 + 44 * u) * D2R, e1 = eMin(a, F, S, B) + 6 * D2R, e0 = -46 * D2R; return hpt(a, e0 + (e1 - e0) * v, 0.1315 + 0.004 * (1 - v)); }, { thick: 0.003, ref: href, uv: 'unit' }));
        const b = hpt(s * 90 * D2R, -46 * D2R, 0.137); P.add('cordones', 'leatherDark', P.strap([b, v3.add(b, [-s * 0.002, -0.02, 0.01]), v3.add(b, [-s * 0.004, -0.034, 0.02])], 0.005, 0.002, [s, 0, 0])); }
      return P.done();
    },
  },
  {
    id: 'casco_griever', name: 'Yelmo de caparazón', tier: 3,
    desc: 'Placas de caparazón de Griever superpuestas como escamas, con una cresta de púas y carrilleras atadas con tendón.',
    lore: 'Brillan con reflejos verdes y morados bajo la luz; de noche, dicen, los Grievers no distinguen al que lo lleva.',
    stats: { armor: 0.08, weight: 2.5 },
    recipe: { placa: 3, aguijon: 1, cuero: 1 },
    icon: SV(`<path d="M10 42 Q8 12 32 10 Q56 12 54 42 Z" fill="#1d1b22" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M10 34 Q32 24 54 34 M12 24 Q32 14 52 24 M18 16 Q32 10 46 16" stroke="#4a6e6a" stroke-width="2" fill="none"/><path d="M12 30 Q22 25 30 25" stroke="#5a4378" stroke-width="1.5" fill="none"/>
<path d="M26 10 L28 1 L31 9 M33 9 L36 0 L38 10 M40 12 L44 4 L44 14" fill="#302b25" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 38 L6 54 L16 58 L17 42 Z M55 38 L58 54 L48 58 L47 42 Z" fill="#1d1b22" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M11 42 l5 2 M53 42 l-5 2" stroke="#b09476" stroke-width="2.4"/>`),
    build(THREE, kit) {
      const P = piece(THREE, kit, 'casco_griever'); const F = 20, S = -20, B = -36;
      const tiers = [[0, 0.32], [0.26, 0.56], [0.5, 0.8], [0.74, 1]];
      tiers.forEach(([f0, f1], k) => { const lift = 0.0065 * (3 - k);
        P.add('placas', 'chitin', P.patch(18, 2, (u, v) => { const a = u * TAU, e0 = eMin(a, F, S, B), e = e0 + (90 * D2R - e0) * (f0 + (f1 - f0) * v); return hpt(a, e, 0.127 + lift + 0.005 * (1 - v)); }, { thick: 0.004, ref: href, wrapU: true })); });
      P.add('forro', 'leatherDark', P.strap(rimLoop(F, S, B, -1.5, 0.1285, 20), 0.012, 0.003, hout, { loop: true }));
      const cp = crestPts(-58, 82, 6, 0.152);
      cp.forEach((p, i) => { const ps = (-58 + 140 * i / 6) * D2R, h = 0.038 - 0.0025 * i; P.add('cresta', 'spike', P.cone(0.009, h, 6), v3.add(p, v3.mul(hout(p), h / 2 - 0.012)), [-ps, 0, 0]); });
      for (const s of [1, -1]) {
        P.add('carrilleras', 'chitin', P.patch(3, 3, (u, v) => { const a = s * (54 + 50 * u) * D2R, e = (-44 + (eMin(a, F, S, B) / D2R + 10 + 44) * v) * D2R; return hpt(a, e, 0.1335 + 0.006 * (1 - v)); }, { thick: 0.004, ref: href }));
        const t0 = hpt(s * 62 * D2R, eMin(s * 62 * D2R, F, S, B) + 6 * D2R, 0.152), t1 = hpt(s * 76 * D2R, -12 * D2R, 0.142);
        P.add('tendones', 'tendon', P.tube([t0, v3.add(v3.lerp(t0, t1, 0.5), v3.mul(hout(v3.lerp(t0, t1, 0.5)), 0.004)), t1], 0.0028, 4)); }
      return P.done();
    },
  },
  {
    id: 'casco_brann', name: 'Yelmo de Brann', tier: 4,
    desc: 'Acero batido con nasal, carrilleras remachadas y una cresta de caparazón: protege la cara sin tapar la vista.',
    lore: 'Brann graba en la banda de cada yelmo el nombre de quien lo va a llevar, y no lo entrega si no se lo dicen.',
    stats: { armor: 0.1, weight: 3.5 },
    recipe: { chatarra: 4, placa: 1, cuero: 1 },
    icon: SV(`<path d="M10 40 Q8 9 32 8 Q56 9 54 40 Z" fill="#979ca0" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M15 30 Q16 16 28 12" stroke="#dfe3e6" stroke-width="2" fill="none"/><path d="M29 8 Q32 4 35 8 L35 33 L29 33 Z" fill="#1d1b22" stroke="${INK}" stroke-width="1.8"/>
<path d="M9 32 Q32 25 55 32 L55 39 Q32 32 9 39 Z" fill="#7d8287" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M14 35 q3 -2 6 0 q3 2 6 0 M38 33 q3 -2 6 0 q3 2 6 0" stroke="#2a2a2c" stroke-width="1.2" fill="none"/>
<path d="M29 34 L35 34 L34 50 L30 50 Z" fill="#979ca0" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M9 38 L9 52 Q12 58 20 57 L19 41 Z M55 38 L55 52 Q52 58 44 57 L45 41 Z" fill="#979ca0" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><circle cx="13" cy="44" r="1.6" fill="#4a4a4a"/><circle cx="51" cy="44" r="1.6" fill="#4a4a4a"/>`),
    build(THREE, kit) {
      const P = piece(THREE, kit, 'casco_brann'); const F = 24, S = -8, B = -30;
      P.add('cupula', 'steel', P.patch(20, 7, (u, v) => { const a = u * TAU, e0 = eMin(a, F, S, B); return hpt(a, e0 + (90 * D2R - e0) * v, 0.127); }, { thick: 0.0035, ref: href, wrapU: true }));
      P.add('banda_grabada', 'engraved', P.strap(rimLoop(F, S, B, 3, 0.1305), 0.026, 0.003, hout, { loop: true }));
      P.add('cresta', 'chitin', P.strap(crestPts(-58, 96, 12, 0.1305), (t) => 0.024 - 0.01 * Math.abs(t - 0.4), 0.006, hout));
      // La marca de Brann se abre en dos nervios sobre la frente. Las sienes conservan la abertura.
      for (const sign of [-1, 1]) {
        const seam = [[4,28],[19,41],[32,57],[49,67],[77,74],[100,72],[138,62]];
        P.add('diadema', 'brass', P.strap(seam.map(([a,e])=>hpt(sign*a*D2R,e*D2R,.132)),t=>.003+.011*Math.sin(Math.PI*t),.0025,hout));
        for (const j of [0,1,2]) {
          const line = [[42,-5],[57,-11],[85,-8],[99,-3]].map(([a,e])=>hpt(sign*a*D2R,(e-j*11)*D2R,.139+.0016*j));
          P.add('laminas', 'engraved', P.strap(line,.016,.003,hout));
          P.add('clavos', 'brass', P.sph(.0037,7,5), line[1]);
        }
      }
      const nz = (y) => Math.max(Math.sqrt(Math.max(0, 0.1315 ** 2 - (y - HC[1]) ** 2)), 0.129);
      const nasal = [0.182, 0.165, 0.145, 0.125, 0.105, 0.085, 0.07].map((y) => [0, y, nz(y)]);
      P.add('nasal', 'steel', P.strap(nasal, (t) => 0.021 - 0.007 * t, 0.004, (p) => (p[1] > 0.15 ? hout(p) : [0, 0, 1])));
      for (const s of [1, -1]) {
        P.add('carrilleras', 'steel', P.patch(4, 4, (u, v) => { const a = s * (38 + 64 * u) * D2R, e = (-44 + 48 * v) * D2R; return hpt(a, e, 0.1325 + 0.008 * (1 - v) ** 1.5); }, { thick: 0.0035, ref: href }));
        for (const ad of [48, 90]) { const a = s * ad * D2R, p = hpt(a, 0, 0.137); P.add('remaches', 'rivet', P.sph(0.0042, 6, 4), p); } }
      for (const ad of [55, 125, 180, 235, 305]) { const a = ad * D2R; P.add('remaches', 'rivet', P.sph(0.004, 6, 4), hpt(a, eMin(a, F, S, B) + 3 * D2R, 0.1345)); }
      for (let k = 0; k < 2; k++) P.add('cubrenuca', 'steel', P.patch(6, 1, (u, v) => { const a = (135 + 90 * u) * D2R, e = (-34 - 9 * k - 11 * (1 - v)) * D2R; return hpt(a, e, 0.131 + 0.005 * k + 0.009 * (1 - v)); }, { thick: 0.003, ref: href }));
      return P.done();
    },
  },
  {
    id: 'casco_cruel', name: 'Visor Centinela', tier: 5,
    desc: 'Casco cerrado de laboratorio, blanco y liso, con visor oscuro y franja azul: aísla del ruido y del miedo.',
    lore: 'Era de un guardia de los laboratorios de CRUEL; la pantalla interior aún parpadea con un mapa del Laberinto que nadie sabe leer.',
    stats: { armor: 0.12, weight: 2.5 },
    recipe: { engranaje: 2, aceite: 1, placa: 1, chatarra: 2 },
    icon: SV(`<path d="M10 44 Q6 8 32 7 Q58 8 54 44 Q50 56 32 57 Q14 56 10 44 Z" fill="#eef0f1" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M32 7 V20" stroke="#5fb6ea" stroke-width="2"/><path d="M12 26 Q32 20 52 26 L51 36 Q32 31 13 36 Z" fill="#151d23" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M18 28 Q28 24 38 25" stroke="#4a6a80" stroke-width="1.5" fill="none"/>
<path d="M17 40 Q32 36 47 40 L44 54 Q32 57 20 54 Z" fill="#a3a9ae" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M26 45 h12 M27 49 h10" stroke="#3a3f45" stroke-width="1.8"/><rect x="4" y="30" width="7" height="12" rx="2" fill="#a3a9ae" stroke="${INK}" stroke-width="1.8"/><rect x="53" y="30" width="7" height="12" rx="2" fill="#a3a9ae" stroke="${INK}" stroke-width="1.8"/><path d="M6 36 h3 M55 36 h3" stroke="#5fb6ea" stroke-width="2"/>`),
    build(THREE, kit) {
      const P = piece(THREE, kit, 'casco_cruel');
      P.add('sello','rubber',P.cyl(.104,.069,.151,16),[0,-.029,-.014]);
      for (let j=0;j<3;j++) {
        const path=Array.from({length:11},(_,n)=>hpt((-65+n*13)*D2R,(-38-8*j)*D2R,.145+.003*j));
        P.add('gorguera','cruelGrey',P.strap(path,.025,.004,hout));
      }
      P.add('carcasa', 'cruel', P.patch(20, 8, (u, v) => { const a = u * TAU, e = (-44 + 134 * v) * D2R; return hpt(a, e, 0.131); }, { thick: 0.004, ref: href, wrapU: true }));
      P.add('visor', 'visor', P.patch(10, 1, (u, v) => { const a = (-76 + 152 * u) * D2R, e = (-4 + 20 * v) * D2R; return hpt(a, e, 0.1365); }, { thick: 0.003, ref: href }));
      for (const ed of [-5.5, 17.5]) P.add('marco_visor', 'cruelGrey', P.strap(Array.from({ length: 11 }, (_, i) => hpt((-80 + 160 * i / 10) * D2R, ed * D2R, 0.135)), 0.006, 0.004, hout));
      P.add('mentonera', 'cruelGrey', P.patch(8, 3, (u, v) => { const a = (-62 + 124 * u) * D2R, e = (-42 + 34 * v) * D2R; return hpt(a, e, 0.1365 + 0.004 * Math.cos((u - 0.5) * Math.PI)); }, { thick: 0.004, ref: href }));
      for (const [k, ed] of [[0, -18], [1, -25], [2, -32]]) P.add('rejilla', 'rubber', P.strap(Array.from({ length: 4 }, (_, i) => hpt((-14 + 28 * i / 3) * D2R, ed * D2R, 0.1415)), 0.0035, 0.0015, hout));
      for (const s of [1, -1]) { P.add('modulos', 'cruelGrey', P.cyl(0.03, 0.032, 0.02, 12), [s * 0.137, HC[1] - 0.01, -0.004], [0, 0, -s * Math.PI / 2]);
        P.add('modulos', 'cruelBlue', P.cyl(0.02, 0.02, 0.022, 12, 1, true), [s * 0.137, HC[1] - 0.01, -0.004], [0, 0, -s * Math.PI / 2]); }
      P.add('franja_azul', 'cruelBlue', P.strap(crestPts(-38, 84, 9, 0.135), 0.007, 0.0016, hout));
      P.add('sello_cuello', 'rubber', P.strap(Array.from({ length: 16 }, (_, i) => hpt(i / 16 * TAU, -43 * D2R, 0.132)), 0.016, 0.004, hout, { loop: true }));
      return P.done();
    },
  },
];

// ── M6B-2: conjuntos nuevos (src/data/armorsets.js) ────────────────────────────
// Cada pieza nueva parte de un modelo de siempre con TODOS sus materiales
// cambiados (texturas compartidas, otro tinte) y, en yelmos y corazas, detalles
// propios que cambian la silueta (cuernos, penacho, cresta, corona, manto…).
const SET_REMAP = {
  explorador: { leather: 'leatherTan', leatherDark: 'seamTan', seam: 'seamTan', seamDark: 'canvasGreen', burlap: 'canvasGreen', cloth: 'canvasGreen', rope: 'leatherTan', tin: 'iron', brass: 'iron', rust: 'leatherTan' },
  cazador: { leather: 'huntDark', leatherDark: 'huntDark', seam: 'huntDark', seamDark: 'fur', burlap: 'fur', cloth: 'fur', rope: 'huntDark', tin: 'boneDark', brass: 'boneDark', rust: 'huntDark' },
  hueso: { chitin: 'bone', spike: 'boneDark', tendon: 'leatherDark' },
  guerrero: { steel: 'steelBright', engraved: 'steelBright', chitin: 'clothRed', cloth: 'clothRed', brass: 'iron', iron: 'steelBright' },
  antiguo: { chitin: 'bronzeA', steel: 'bronzeA', engraved: 'bronzeEng', spike: 'verdigris', tendon: 'verdigris', rivet: 'bronzeA', brass: 'gold', iron: 'bronzeA', leatherDark: 'verdigris' },
  custodio: { cruel: 'blackSteel', cruelGrey: 'blackEng', cruelBlue: 'emberRune', rubber: 'clothRed', visor: 'emberRune', steel: 'blackSteel', brass: 'gold' }
};
const SET_BASE = { explorador: 'casco_cuero', cazador: 'casco_cuero', hueso: 'casco_griever', guerrero: 'casco_brann', antiguo: 'casco_brann', custodio: 'casco_cruel' };

// detalles propios de cada yelmo (anclaje de cabeza: cráneo r 0,12 centrado en y 0,12; +Z delante)
const SET_EXTRA = {
  explorador(THREE, kit, g) {   // gafas de explorador sobre la frente
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.134, 0.007, 5, 24), matOf(THREE, kit, 'leatherTan')); band.rotation.x = Math.PI / 2; band.position.y = 0.19; g.add(band);
    for (const s of [1, -1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 5, 12), matOf(THREE, kit, 'iron')); rim.position.set(s * 0.038, 0.2, 0.124); rim.rotation.y = s * 0.28; g.add(rim);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.022, 12), matOf(THREE, kit, 'visor')); lens.position.set(s * 0.038, 0.2, 0.126); lens.rotation.y = s * 0.28; g.add(lens);
    }
  },
  cazador(THREE, kit, g) {      // dos plumas y un colmillo colgando
    for (const [x, rz, rx, m] of [[0.1, -0.55, -0.5, 'featherRed'], [0.112, -0.8, -0.3, 'featherBlack']]) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.17, 4), matOf(THREE, kit, m)); f.scale.set(1, 1, 0.3); f.position.set(x, 0.23, -0.06); f.rotation.set(rx, 0, rz); g.add(f); }
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.04, 5), matOf(THREE, kit, 'boneDark')); fang.position.set(0.12, 0.08, 0.03); fang.rotation.x = Math.PI; g.add(fang);
  },
  hueso(THREE, kit, g) {        // cuernos curvados
    for (const s of [1, -1]) {
      const a = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.1, 7), matOf(THREE, kit, 'boneDark')); a.position.set(s * 0.1, 0.25, 0.0); a.rotation.z = -s * 0.9; g.add(a);
      const b = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.09, 7), matOf(THREE, kit, 'boneDark')); b.position.set(s * 0.16, 0.31, -0.01); b.rotation.z = -s * 0.25; g.add(b);
    }
  },
  guerrero(THREE, kit, g) {     // penacho rojo
    for (let i = 0; i < 7; i++) { const t = i / 6; const f = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.13, 4), matOf(THREE, kit, 'clothRed')); f.position.set(0, 0.27 + 0.02 * Math.sin(t * Math.PI), 0.07 - t * 0.17); f.rotation.x = -1.1 - t * 0.5; g.add(f); }
  },
  antiguo(THREE, kit, g) {      // cresta de bronce con crin negra
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.05, 0.25), matOf(THREE, kit, 'bronzeA')); c.position.set(0, 0.275, -0.01); g.add(c);
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.045, 0.27), matOf(THREE, kit, 'featherBlack')); h.position.set(0, 0.315, -0.02); g.add(h);
  },
  custodio(THREE, kit, g) {     // corona de puntas de oro
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.131, 0.008, 5, 24), matOf(THREE, kit, 'gold')); band.rotation.x = Math.PI / 2; band.position.y = 0.215; g.add(band);
    for (let i = 0; i < 7; i++) { const a = (-90 + i * 30) * Math.PI / 180; const sp = new THREE.Mesh(new THREE.ConeGeometry(0.014, i === 3 ? 0.1 : 0.065, 5), matOf(THREE, kit, 'gold')); sp.position.set(Math.sin(a) * 0.128, 0.25 + (i === 3 ? 0.017 : 0), Math.cos(a) * 0.128); g.add(sp); }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.014, 0), matOf(THREE, kit, 'emberRune')); gem.position.set(0, 0.225, 0.138); g.add(gem);
  },
};

function _reskin(THREE, kit, g, remap) {
  if (!g) return g;
  g.traverse((o) => { if (o.isMesh && o.material && remap[o.material.name]) o.material = matOf(THREE, kit, remap[o.material.name]); });
  return g;
}
function _setVariant(set) {
  const B = BASE.find((d) => d.id === SET_BASE[set]);
  if (!B) return null;
  const remap = SET_REMAP[set], X = (typeof SET_EXTRA !== 'undefined' && SET_EXTRA[set]) || null;
  const v = { id: `casco_${set}`, name: `casco_${set}`, tier: B.tier, desc: B.desc, lore: B.lore, stats: B.stats, icon: B.icon, base: B.id };
  for (const fn of ['build', 'buildPauldron', 'buildBelt', 'buildThigh', 'buildShin']) {
    if (typeof B[fn] !== 'function') continue;
    v[fn] = (THREE, kit, ...a) => { const g = _reskin(THREE, kit, B[fn](THREE, kit, ...a), remap); if (fn === 'build' && X && g) X(THREE, kit, g, ...a); return g; };
  }
  return v;
}
export default [...BASE, ...Object.keys(SET_BASE).map(_setVariant).filter(Boolean)];
