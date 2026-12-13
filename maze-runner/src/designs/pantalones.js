// pantalones.js — Maze Runner: El Laberinto · 5 piezas de equipo 3D (three.js r169)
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
// Pantalones: buildBelt (origen en la cadera), buildThigh (articulación de cadera), buildShin (rodilla).
// Las piezas de pierna se modelan para la izquierda (+X hacia fuera) y se reflejan con side = −1.
const DG = Math.PI / 180;
const thR = (t) => thighR(_clamp(t, 0, 0.42)), snR = (t) => shinR(_clamp(t, 0, 0.42));
const lpt = (rf, a, y, g) => { const r = rf(-y) + g; return [Math.sin(a) * r, y, Math.cos(a) * r]; }; // a: 0 delante, 90° fuera
const lref = (p) => [0, p[1], 0];
const lout = (p) => v3.norm([p[0], 0, p[2]]);
const PV = BODY.pelvis;
// Borde superior del muslo (local de cadera): por debajo de la pelvis por dentro, más alto por fuera
const thighTop = (a, g) => { const r = thR(0.02) + g, x = Math.sin(a) * r + BODY.hip.x, z = Math.cos(a) * r; const m = 0.016, k = (x / (PV.rx + m)) ** 2 + (z / (PV.rz + m)) ** 2; return Math.min(0.02, k < 1 ? -(PV.ry + m) * Math.sqrt(1 - k) - 0.01 : 0.02); };
const legGap = (p) => { let d = Infinity; for (const s of [1, -1]) { const dx = p[0] - s * BODY.hip.x, t = -(p[1] - BODY.hip.y); d = Math.min(d, t < 0 ? Math.hypot(dx, p[2], t) - thR(0) : Math.hypot(dx, p[2]) - thR(t)); } return d; };
const pelvisGap = (p) => { const q = [p[0] / PV.rx, (p[1] - PV.y) / PV.ry, p[2] / PV.rz]; const k = Math.hypot(...q); const gr = Math.hypot(p[0] / PV.rx ** 2, (p[1] - PV.y) / PV.ry ** 2, p[2] / PV.rz ** 2) / (k || 1); return (k - 1) / (gr || 1); };
// Culera «envuelta»: parte de la elipse de la pelvis y se aleja hasta quedar a g de la pelvis y de los muslos
function seatPt(a, y, g) {
  const t = (y - PV.y) / PV.ry, s = Math.sqrt(Math.max(0, 1 - t * t)); let rx = Math.max(0.03, PV.rx * s), rz = Math.max(0.03, PV.rz * s);
  if (y > -0.02) { const [tx, tz] = torsoAt(Math.max(0, y)); rx = Math.max(rx, tx); rz = Math.max(rz, tz); }
  let p; for (let e = 0; e < 0.3; e += 0.0015) { const [x, z] = ellOff(rx, rz, a, g + e); p = [x, y, z]; if (legGap(p) >= g && pelvisGap(p) >= g) break; } return p;
}
function seat(P, part, mat, g = 0.011, top = 0.03, o = {}) { // culera: de la cintura hasta cubrir la parte alta de los muslos
  P.add(part, mat, P.patch(o.nu || 16, o.nv || 4, (u, v) => { const a = u * TAU, yl = -0.1 - 0.11 * Math.abs(Math.cos(a)) ** 1.5; return seatPt(a, top + (yl - top) * v, g + 0.004 * v); }, { thick: 0, wrapU: true, ref: (p) => [0, p[1], 0] }));
}
const seatXZ = (a, y, g) => { const p = seatPt(a, y, g); return [p[0], p[2]]; };
const waist = (a, y, g) => { const [x, z] = seatXZ(a, y, g); return [x, y, z]; };
function belt(P, mat, y, w, g, n = 16) { P.add('cinturon', mat, P.strap(Array.from({ length: n }, (_, i) => waist(i / n * TAU, y, g)), w, 0.005, (p) => v3.norm([p[0] / 0.0225, 0, p[2] / 0.0105]), { loop: true })); }
function legTube(P, part, mat, rf, y0f, y1, g, o = {}) { // tubo de tela alrededor de la pierna
  P.add(part, mat, P.patch(o.nu || 10, o.nv || 4, (u, v) => { const a = u * TAU, y0 = typeof y0f === 'function' ? y0f(a) : y0f; return lpt(rf, a, y0 + (y1 - y0) * v, g + (o.puff ? o.puff(a, v) : 0)); }, { thick: o.thick || 0, wrapU: true, ref: lref }));
}
function legPlate(P, part, mat, rf, a0, a1, y0, y1, g, o = {}) {
  P.add(part, mat, P.patch(o.nu || 4, o.nv || 3, (u, v) => { const a = (a0 + (a1 - a0) * u) * DG, yy0 = typeof y0 === 'function' ? y0(a) : y0, y = yy0 + (y1 - yy0) * v; return lpt(rf, a, y, g + (o.bump ? o.bump(a, y, u, v) : 0)); }, { thick: o.thick !== undefined ? o.thick : 0.004, ref: lref, uv: o.uv }));
}
const legStrap = (rf, y, g, a0 = 0, a1 = 360, n = 10) => Array.from({ length: n }, (_, i) => lpt(rf, (a0 + (a1 - a0) * i / (a1 - a0 === 360 ? n : n - 1)) * DG, y, g));

const BASE = [
  {
    id: 'pantalon_saco', name: 'Calzas de saco', tier: 1,
    desc: 'Pantalón de tela de saco cosido a puntadas gruesas, atado con cuerda en la cintura, las rodillas y los tobillos.',
    lore: 'Pican durante la primera semana; luego uno ya no se acuerda de cómo era llevar otra cosa.',
    stats: { armor: 0.04, weight: 1 },
    recipe: { tela: 3, chatarra: 1 },
    icon: SV(`<path d="M16 6 H48 L52 60 H36 L32 26 L28 60 H12 Z" fill="#9c7f55" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M15 9 Q32 12 49 9" stroke="#b39a6c" stroke-width="3.4" fill="none"/><path d="M31 11 l-3 8 M33 11 l4 7" stroke="#b39a6c" stroke-width="2"/>
<path d="M14 36 H30 M34 36 H50" stroke="#b39a6c" stroke-width="2.6"/><path d="M13 56 H29 M35 56 H51" stroke="#b39a6c" stroke-width="2.6"/><rect x="38" y="16" width="8" height="8" fill="#7a4a2a" stroke="${INK}" stroke-width="1.4"/><path d="M20 14 v18 M44 30 v18" stroke="#86693f" stroke-width="1" stroke-dasharray="2 2"/>`),
    buildBelt(THREE, kit) {
      const P = piece(THREE, kit, 'pantalon_saco_cintura');
      seat(P, 'culera', 'burlap', 0.011, 0.03);
      P.add('cuerda', 'rope', P.tube(Array.from({ length: 16 }, (_, i) => waist(i / 16 * TAU, 0.012, 0.016)), 0.006, 5, { loop: true, up: [0, 1, 0] }));
      const k = waist(0.25, 0.012, 0.022); P.add('cuerda', 'rope', P.sph(0.01, 6, 4), k);
      P.add('cuerda', 'rope', P.tube([k, v3.add(k, [0.003, -0.04, 0.008]), v3.add(k, [0.008, -0.08, 0.008])], 0.005, 4));
      P.add('cuerda', 'rope', P.tube([k, v3.add(k, [-0.006, -0.03, 0.01]), v3.add(k, [-0.012, -0.065, 0.014])], 0.005, 4));
      return P.done();
    },
    buildThigh(THREE, kit, side) {
      const P = piece(THREE, kit, 'pantalon_saco_muslo');
      legTube(P, 'pernera', 'burlap', thR, (a) => thighTop(a, 0.007), -0.425, 0.007, { puff: (a, v) => 0.004 * Math.sin(v * Math.PI) * (1 + Math.cos(a)) });
      legPlate(P, 'remiendo', 'leather', thR, 50, 85, -0.14, -0.24, 0.0125, { nu: 2, nv: 2, thick: 0.0015 });
      return P.done({ mirror: side < 0 });
    },
    buildShin(THREE, kit, side) {
      const P = piece(THREE, kit, 'pantalon_saco_espinilla');
      legTube(P, 'pernera', 'burlap', snR, 0.012, -0.385, 0.0095, { puff: (a, v) => 0.003 * Math.sin(v * Math.PI) });
      for (const [y, g] of [[-0.035, 0.0155], [-0.36, 0.0155]]) P.add('ataduras', 'rope', P.tube(legStrap(snR, y, g, 0, 360, 12), 0.004, 4, { loop: true, up: [0, 1, 0] }));
      return P.done({ mirror: side < 0 });
    },
  },
  {
    id: 'pantalon_cuero', name: 'Calzas de cuero', tier: 2,
    desc: 'Pantalón de cuero curtido con rodilleras cosidas, cinturón de hebilla y una bolsa al costado.',
    lore: 'La bolsa siempre lleva lo mismo: una tiza para marcar muros, un trozo de pan y un cordel.',
    stats: { armor: 0.06, weight: 2 },
    recipe: { cuero: 4, tela: 1, chatarra: 1 },
    icon: SV(`<path d="M16 8 H48 L52 60 H36 L32 26 L28 60 H12 Z" fill="#7a4a2a" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M15 8 H49 V14 H15 Z" fill="#48301e" stroke="${INK}" stroke-width="2"/><rect x="28" y="7" width="8" height="8" rx="1" fill="none" stroke="#e0b860" stroke-width="2"/>
<path d="M14 34 Q21 30 28 34 L28 44 Q21 46 14 44 Z M36 34 Q43 30 50 34 L50 44 Q43 46 36 44 Z" fill="#48301e" stroke="${INK}" stroke-width="1.6"/><path d="M16 36 v6 M26 36 v6 M38 36 v6 M48 36 v6" stroke="#bba57a" stroke-width="1" stroke-dasharray="1.5 1.5"/><rect x="44" y="15" width="10" height="11" rx="2" fill="#48301e" stroke="${INK}" stroke-width="1.8"/><path d="M44 19 H54" stroke="${INK}" stroke-width="1.4"/>`),
    buildBelt(THREE, kit) {
      const P = piece(THREE, kit, 'pantalon_cuero_cintura');
      seat(P, 'culera', 'leather', 0.011, 0.028);
      belt(P, 'leatherDark', 0.012, 0.03, 0.016);
      const b = waist(0, 0.012, 0.0215); P.add('hebilla', 'brass', P.box(0.03, 0.026, 0.004), b); P.add('hebilla', 'leatherDark', P.box(0.016, 0.03, 0.003), v3.add(b, [0, 0, 0.003]));
      const pc = waist(62 * DG, -0.04, 0.028); const rot = [0, 62 * DG, 0];
      P.add('bolsa', 'seamDark', P.box(0.06, 0.07, 0.026), pc, rot); P.add('bolsa', 'leatherDark', P.box(0.062, 0.03, 0.028), v3.add(pc, [0, 0.022, 0]), rot);
      P.add('bolsa', 'brass', P.sph(0.0045, 5, 3), v3.add(pc, v3.mul(v3.norm([pc[0], 0, pc[2]]), 0.015)));
      return P.done();
    },
    buildThigh(THREE, kit, side) {
      const P = piece(THREE, kit, 'pantalon_cuero_muslo');
      legTube(P, 'pernera', 'leather', thR, (a) => thighTop(a, 0.0065), -0.425, 0.0065, { nu: 12 });
      P.add('costura', 'leatherDark', P.strap([0, -0.1, -0.2, -0.3, -0.41].map((y) => lpt(thR, 90 * DG, y, 0.0075)), 0.006, 0.0015, lout));
      return P.done({ mirror: side < 0 });
    },
    buildShin(THREE, kit, side) {
      const P = piece(THREE, kit, 'pantalon_cuero_espinilla');
      legTube(P, 'pernera', 'leather', snR, 0.012, -0.385, 0.0085, { nu: 12 });
      legPlate(P, 'rodillera', 'seamDark', snR, -62, 62, 0.055, -0.075, 0.013, { nu: 5, nv: 3, uv: 'unit', bump: (a, y) => 0.008 * Math.cos(a) * Math.cos(y / 0.13 * Math.PI / 2) });
      P.add('correa', 'leatherDark', P.strap(legStrap(snR, -0.09, 0.012, -70, 290, 10), 0.012, 0.0025, lout));
      return P.done({ mirror: side < 0 });
    },
  },
  {
    id: 'pantalon_caparazon', name: 'Quijotes de caparazón', tier: 3,
    desc: 'Calzas de cuero negro con placas de caparazón en muslos y espinillas y una rodillera con púa.',
    lore: 'El caparazón de las patas del Griever es más fino y flexible: perfecto para doblar la rodilla sin crujir.',
    stats: { armor: 0.08, weight: 3 },
    recipe: { placa: 3, cuero: 2, aguijon: 1 },
    icon: SV(`<path d="M16 8 H48 L52 60 H36 L32 26 L28 60 H12 Z" fill="#48301e" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M15 8 H49 V13 H15 Z" fill="#2a1a10" stroke="${INK}" stroke-width="1.6"/><path d="M14 14 H29 L28 32 L15 32 Z M35 14 H50 L49 32 L36 32 Z M14 42 H28 L28 58 H13 Z M36 42 H50 L51 58 H36 Z" fill="#1d1b22" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
<path d="M16 18 Q22 20 26 18 M38 18 Q44 20 48 18" stroke="#4a6e6a" stroke-width="1.5" fill="none"/><circle cx="21" cy="37" r="4.5" fill="#1d1b22" stroke="${INK}" stroke-width="1.6"/><circle cx="43" cy="37" r="4.5" fill="#1d1b22" stroke="${INK}" stroke-width="1.6"/><path d="M21 33 L21 27 M43 33 L43 27" stroke="#302b25" stroke-width="2.4"/><path d="M14 24 H29 M35 24 H50" stroke="#b09476" stroke-width="2"/>`),
    buildBelt(THREE, kit) {
      const P = piece(THREE, kit, 'pantalon_caparazon_cintura');
      seat(P, 'culera', 'leatherDark', 0.011, 0.028);
      belt(P, 'leatherDark', 0.012, 0.03, 0.016);
      for (const s of [1, -1]) P.add('escarcelas', 'chitin', P.patch(4, 2, (u, v) => { const a = s * (14 + 46 * u) * DG, y = 0.0 - 0.115 * v; const [x, z] = seatXZ(a, Math.max(y, -0.03), 0.03 + 0.035 * v); return [x, y, z]; }, { thick: 0.004, ref: (p) => [0, p[1], 0] }));
      P.add('cinturon', 'chitin', P.box(0.03, 0.03, 0.006), waist(0, 0.012, 0.022));
      return P.done();
    },
    buildThigh(THREE, kit, side) {
      const P = piece(THREE, kit, 'pantalon_caparazon_muslo');
      legTube(P, 'pernera', 'leatherDark', thR, (a) => thighTop(a, 0.0065), -0.425, 0.0065);
      legPlate(P, 'placa', 'chitin', thR, -35, 105, (a) => Math.min(-0.05, thighTop(a, 0.02) - 0.01), -0.32, 0.012, { nu: 5, nv: 3, bump: (a, y, u, v) => 0.006 * v * v });
      for (const y of [-0.155, -0.29]) P.add('tendones', 'tendon', P.tube(legStrap(thR, y, 0.0215 + (y < -0.2 ? 0.003 : 0.001), 0, 360, 10), 0.003, 3, { loop: true, up: [0, 1, 0] }));
      return P.done({ mirror: side < 0 });
    },
    buildShin(THREE, kit, side) {
      const P = piece(THREE, kit, 'pantalon_caparazon_espinilla');
      legTube(P, 'pernera', 'leatherDark', snR, 0.012, -0.385, 0.0085);
      legPlate(P, 'rodillera', 'chitin', snR, -70, 70, 0.06, -0.07, 0.014, { nu: 5, nv: 3, bump: (a, y) => 0.01 * Math.cos(a) * Math.cos(y / 0.14 * Math.PI / 2) });
      P.add('pua', 'spike', P.cone(0.008, 0.04, 6), [0, 0.0, snR(0) + 0.04], [Math.PI / 2 - 0.35, 0, 0]);
      legPlate(P, 'greba', 'chitin', snR, -58, 58, -0.09, -0.34, 0.0125, { nu: 4, nv: 3, bump: (a, y, u, v) => 0.004 * Math.cos(a) });
      P.add('tendones', 'tendon', P.tube(legStrap(snR, -0.2, 0.0215, 0, 360, 10), 0.003, 3, { loop: true, up: [0, 1, 0] }));
      return P.done({ mirror: side < 0 });
    },
  },
  {
    id: 'pantalon_brann', name: 'Escarcelas de Brann', tier: 4,
    desc: 'Calzas acolchadas con escarcelas, quijotes y rodilleras de acero forjado, y una greba grabada con lámina de caparazón.',
    lore: 'Brann las ajusta a cada pierna a martillazos, con el corredor de pie sobre el yunque.',
    stats: { armor: 0.1, weight: 4.5 },
    recipe: { chatarra: 5, placa: 1, tela: 2, cuero: 1 },
    icon: SV(`<path d="M16 8 H48 L52 60 H36 L32 26 L28 60 H12 Z" fill="#6c604f" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M15 8 H49 V13 H15 Z" fill="#48301e" stroke="${INK}" stroke-width="1.6"/><path d="M13 13 H31 L29 28 L14 30 Z M33 13 H51 L50 30 L35 28 Z" fill="#979ca0" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
<path d="M14 32 H29 L28 42 H15 Z M35 32 H50 L49 42 H36 Z" fill="#979ca0" stroke="${INK}" stroke-width="1.6"/><ellipse cx="21.5" cy="45" rx="6" ry="4" fill="#bfc4c8" stroke="${INK}" stroke-width="1.6"/><ellipse cx="42.5" cy="45" rx="6" ry="4" fill="#bfc4c8" stroke="${INK}" stroke-width="1.6"/>
<path d="M15 49 H28 L28 60 H14 Z M36 49 H49 L50 60 H36 Z" fill="#979ca0" stroke="${INK}" stroke-width="1.6"/><path d="M21 50 V59 M43 50 V59" stroke="#1d1b22" stroke-width="2.2"/><path d="M16 20 q3 -2 6 0 q3 2 6 0 M36 20 q3 -2 6 0 q3 2 6 0" stroke="#2a2a2c" stroke-width="1" fill="none"/>`),
    buildBelt(THREE, kit) {
      const P = piece(THREE, kit, 'pantalon_brann_cintura');
      seat(P, 'culera', 'cloth', 0.011, 0.028, { nu: 14 });
      belt(P, 'leatherDark', 0.012, 0.03, 0.016, 14);
      P.add('hebilla', 'steel', P.box(0.03, 0.028, 0.005), waist(0, 0.012, 0.0225));
      for (const s of [1, -1]) for (const k of [0, 1]) P.add('escarcelas', 'steel', P.patch(3, 1, (u, v) => { const a = s * (12 + 52 * u) * DG, y = -0.005 - 0.06 * k - 0.075 * v; const [x, z] = seatXZ(a, Math.max(y, -0.03), 0.03 + 0.007 * k + 0.03 * (0.06 * k + 0.075 * v) / 0.135); return [x, y, z]; }, { thick: 0.0035, ref: (p) => [0, p[1], 0] }));
      for (const s of [1, -1]) P.add('remaches', 'rivet', P.sph(0.004, 5, 3), waist(s * 38 * DG, -0.012, 0.038));
      return P.done();
    },
    buildThigh(THREE, kit, side) {
      const P = piece(THREE, kit, 'pantalon_brann_muslo');
      legTube(P, 'acolchado', 'cloth', thR, (a) => thighTop(a, 0.0065), -0.425, 0.0065);
      legPlate(P, 'quijote', 'steel', thR, -40, 100, (a) => Math.min(-0.06, thighTop(a, 0.02) - 0.01), -0.34, 0.0125, { nu: 5, nv: 3, bump: (a, y) => 0.006 * Math.exp(-(((a - 0.5) / 0.6) ** 2)) });
      for (const y of [-0.155, -0.29]) P.add('correas', 'leatherDark', P.strap(legStrap(thR, y, 0.0125, 100, 320, 6), 0.016, 0.0025, lout));
      P.add('hebillas', 'brass', P.box(0.004, 0.018, 0.014), lpt(thR, 112 * DG, -0.155, 0.016), [0, 112 * DG, 0]);
      return P.done({ mirror: side < 0 });
    },
    buildShin(THREE, kit, side) {
      const P = piece(THREE, kit, 'pantalon_brann_espinilla');
      legTube(P, 'acolchado', 'cloth', snR, 0.012, -0.385, 0.0085);
      legPlate(P, 'rodillera', 'steel', snR, -72, 72, 0.065, -0.075, 0.0145, { nu: 4, nv: 3, bump: (a, y) => 0.011 * Math.cos(a) * Math.cos(y / 0.15 * Math.PI / 2) });
      legPlate(P, 'aleta', 'steel', snR, 70, 120, 0.035, -0.04, 0.016, { nu: 2, nv: 2, bump: (a, y, u, v) => 0.004 * Math.sin(v * Math.PI) });
      legPlate(P, 'greba', 'steel', snR, -62, 62, -0.09, -0.345, 0.0125, { nu: 4, nv: 3, bump: (a) => 0.004 * Math.cos(a) });
      P.add('banda_grabada', 'engraved', P.strap(legStrap(snR, -0.1, 0.0175, -60, 60, 5), 0.02, 0.0025, lout));
      P.add('lamina_caparazon', 'chitin', P.strap([-0.13, -0.2, -0.27, -0.33].map((y) => lpt(snR, 0, y, 0.0175 + 0.004)), 0.014, 0.003, lout));
      P.add('correa', 'leatherDark', P.strap(legStrap(snR, -0.25, 0.0125, 62, 298, 4), 0.014, 0.0025, lout));
      return P.done({ mirror: side < 0 });
    },
  },
  {
    id: 'pantalon_cruel', name: 'Pantalón Asterión', tier: 5,
    desc: 'Pantalón técnico gris con paneles blancos en muslos y espinillas y rodilleras con línea azul: no roza, no suena, no pesa.',
    lore: 'Prenda de campo del proyecto Asterión de CRUEL; la etiqueta interior dice «Sujeto: —» y alguien ha escrito «Libre» encima.',
    stats: { armor: 0.12, weight: 2 },
    recipe: { engranaje: 2, aceite: 1, tela: 3, placa: 1 },
    icon: SV(`<path d="M16 8 H48 L52 60 H36 L32 26 L28 60 H12 Z" fill="#a3a9ae" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M15 8 H49 V13 H15 Z" fill="#3a3f45" stroke="${INK}" stroke-width="1.6"/><rect x="38" y="13" width="10" height="8" rx="1.5" fill="#eef0f1" stroke="${INK}" stroke-width="1.4"/><rect x="40" y="16" width="6" height="2" fill="#5fb6ea"/>
<path d="M15 18 H28 L27 32 H16 Z M36 22 H49 L48 32 H37 Z M15 46 H28 L28 58 H14 Z M36 46 H49 L50 58 H36 Z" fill="#eef0f1" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="21.5" cy="39" rx="5.5" ry="4" fill="#eef0f1" stroke="${INK}" stroke-width="1.6"/><ellipse cx="42.5" cy="39" rx="5.5" ry="4" fill="#eef0f1" stroke="${INK}" stroke-width="1.6"/><path d="M18 39 H25 M39 39 H46" stroke="#5fb6ea" stroke-width="1.8"/>`),
    buildBelt(THREE, kit) {
      const P = piece(THREE, kit, 'pantalon_cruel_cintura');
      seat(P, 'culera', 'cruelGrey', 0.011, 0.028);
      belt(P, 'rubber', 0.012, 0.032, 0.016);
      const m = waist(48 * DG, 0.0, 0.03); P.add('modulo', 'cruel', P.box(0.05, 0.04, 0.02), m, [0, 48 * DG, 0]);
      P.add('modulo', 'cruelBlue', P.box(0.03, 0.006, 0.003), v3.add(m, v3.mul(v3.norm([m[0], 0, m[2]]), 0.0105)), [0, 48 * DG, 0]);
      P.add('cierre', 'cruelGrey', P.box(0.034, 0.026, 0.006), waist(0, 0.012, 0.022));
      return P.done();
    },
    buildThigh(THREE, kit, side) {
      const P = piece(THREE, kit, 'pantalon_cruel_muslo');
      legTube(P, 'tejido', 'cruelGrey', thR, (a) => thighTop(a, 0.0065), -0.425, 0.0065, { nu: 12 });
      legPlate(P, 'panel', 'cruel', thR, -30, 80, (a) => Math.min(-0.08, thighTop(a, 0.02) - 0.01), -0.32, 0.0115, { nu: 4, nv: 3, thick: 0.005 });
      P.add('linea_azul', 'cruelBlue', P.strap([-0.1, -0.2, -0.3].map((y) => lpt(thR, 78 * DG, y, 0.0175)), 0.004, 0.0012, lout));
      return P.done({ mirror: side < 0 });
    },
    buildShin(THREE, kit, side) {
      const P = piece(THREE, kit, 'pantalon_cruel_espinilla');
      legTube(P, 'tejido', 'cruelGrey', snR, 0.012, -0.385, 0.0085, { nu: 12 });
      legPlate(P, 'rodillera', 'cruel', snR, -66, 66, 0.055, -0.07, 0.0135, { nu: 5, nv: 3, thick: 0.005, bump: (a, y) => 0.009 * Math.cos(a) * Math.cos(y / 0.13 * Math.PI / 2) });
      P.add('linea_azul', 'cruelBlue', P.strap(legStrap(snR, -0.005, 0.0275, -50, 50, 5).map((p) => v3.add(p, [0, 0, 0.004])), 0.004, 0.0012, lout));
      legPlate(P, 'panel', 'cruel', snR, -50, 50, -0.1, -0.33, 0.0115, { nu: 3, nv: 3, thick: 0.005 });
      return P.done({ mirror: side < 0 });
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
const SET_BASE = { explorador: 'pantalon_cuero', cazador: 'pantalon_saco', hueso: 'pantalon_caparazon', guerrero: 'pantalon_brann', antiguo: 'pantalon_caparazon', custodio: 'pantalon_cruel' };

function _reskin(THREE, kit, g, remap) {
  if (!g) return g;
  g.traverse((o) => { if (o.isMesh && o.material && remap[o.material.name]) o.material = matOf(THREE, kit, remap[o.material.name]); });
  return g;
}
function _setVariant(set) {
  const B = BASE.find((d) => d.id === SET_BASE[set]);
  if (!B) return null;
  const remap = SET_REMAP[set], X = (typeof SET_EXTRA !== 'undefined' && SET_EXTRA[set]) || null;
  const v = { id: `pantalon_${set}`, name: `pantalon_${set}`, tier: B.tier, desc: B.desc, lore: B.lore, stats: B.stats, icon: B.icon, base: B.id };
  for (const fn of ['build', 'buildPauldron', 'buildBelt', 'buildThigh', 'buildShin']) {
    if (typeof B[fn] !== 'function') continue;
    v[fn] = (THREE, kit, ...a) => { const g = _reskin(THREE, kit, B[fn](THREE, kit, ...a), remap); if (fn === 'build' && X && g) X(THREE, kit, g, ...a); return g; };
  }
  return v;
}
export default [...BASE, ...Object.keys(SET_BASE).map(_setVariant).filter(Boolean)];
