/* =============================================================
   Maze Runner Mobile — Minimapa con niebla de guerra

   v3: el minimapa de la esquina (HUD) ya NO intenta encajar el
   laberinto entero (hasta 141×141 unidades) en un lienzo de 200px —
   eso dejaba el marcador del jugador en ~2px y era ilegible. Ahora
   el modo "local" (por defecto) dibuja una ventana centrada en el
   jugador, con el mismo tamaño de celda grande tanto si el mundo es
   enorme como si es pequeño. El "Mapa del Corredor" a pantalla
   completa sigue mostrando el mundo entero (opts.full) para
   cartografiar, pero ahora dibuja SIEMPRE el esqueleto de sectores
   (contorno + número), incluso sin explorar — así no es un vacío
   negro sin sentido antes de haber recorrido nada.

   También añade un modo "pánico": cuando el jugador está en peligro
   cercano, el HUD puede pedir que se resalte una flecha hacia El
   Área (refugio) — una dirección en línea recta, no una ruta exacta
   por el laberinto (eso exigiría un segundo campo de flujo completo
   cada frame, que competiría por los mismos buffers que usa la IA de
   los Grievers).
   ============================================================= */

import { T, DIL, FL } from './world.js';
import { drawMarkers } from './mapview.js';


export class Minimap {
  constructor(canvas, world) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.world = world;
    const N = world.W * world.H;
    this.seen = [new Uint8Array(N), new Uint8Array(N)];
    this.bounds = [null, null];   // caja de lo cartografiado (para encuadrar el mapa grande)
    this._floorTotal = null;
  }

  /** v15: sólo se cartografía lo que ves de verdad: rayos de visión que se
      paran en los muros (más largos hacia donde miras; cortos a oscuras sin
      linterna) y el pasillo que pisas (valor 2 = recorrido). */
  reveal(game) {
    const w = this.world, p = game.player, f = p.floor;
    const seen = this.seen[f];
    const px = p.x, py = p.y, W = w.W, H = w.H;
    const r = 2.6;
    for (let y = Math.max(0, Math.floor(py - r)); y <= Math.min(H - 1, Math.ceil(py + r)); y++) {
      for (let x = Math.max(0, Math.floor(px - r)); x <= Math.min(W - 1, Math.ceil(px + r)); x++) {
        const dx = x + 0.5 - px, dy = y + 0.5 - py;
        if (dx * dx + dy * dy <= r * r && !w.isBlocked(f, x, y)) seen[y * W + x] = 2;
      }
    }
    const b = this.bounds[f] || (this.bounds[f] = { x0: px, y0: py, x1: px, y1: py });
    b.x0 = Math.min(b.x0, px - 17); b.y0 = Math.min(b.y0, py - 17); b.x1 = Math.max(b.x1, px + 17); b.y1 = Math.max(b.y1, py + 17);
    const dark = game.isNight || f === FL.UNDER;
    const lit = p.flashOn && (p.battery ?? 1) > 0;
    const far = dark ? (lit ? 15 : 6) : 17;
    const near = dark ? 4.5 : 8;
    // M5B (anexo): lo que el jugador VE de verdad se pinta en el mapa. Un cono
    // frontal de largo alcance llega al final de un pasillo sin salida sin
    // tener que recorrerlo. Lo limitan la niebla (una celda = 1 unidad del
    // mundo), la noche sin linterna, los muros y las puertas secretas.
    const den = game.renderer?._fogDen;
    const fogCap = den > 0 ? 1.3 / den : 60;
    const longR = Math.min(fogCap, f === FL.UNDER ? (lit ? 20 : 6) : game.isNight ? (lit ? 24 : 7) : 60);
    const RAYS = 96, CONE = 90, CA = 0.75;
    const hid = game.wx?.hiddenDoorAt ? (ff, kk) => game.wx.hiddenDoorAt(ff, kk) : null;
    for (let i = 0; i < RAYS + CONE; i++) {
      let a, range;
      if (i < RAYS) {
        a = (i / RAYS) * Math.PI * 2;
        let rel = a - p.dir; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
        range = Math.abs(rel) < 1.1 ? far : Math.abs(rel) < 1.6 ? (far + near) / 2 : near;
      } else {
        if (longR <= far) break;
        a = p.dir - CA + ((i - RAYS + 0.5) / CONE) * CA * 2;
        range = longR;
      }
      const rx = Math.cos(a) * 0.5, ry = Math.sin(a) * 0.5;
      let x = px, y = py;
      for (let s = 0, n = range * 2; s < n; s++) {
        x += rx; y += ry;
        const cx = Math.floor(x), cy = Math.floor(y);
        if (cx < 0 || cy < 0 || cx >= W || cy >= H) break;
        const k = cy * W + cx;
        if (!seen[k]) seen[k] = 1;
        if (w.isBlocked(f, cx, cy, true)) break;   // sobre el vacío se ve lejos
        if (hid && w.grid[f][k] === T.DOOR && hid(f, k)) break; // M4B: un muro secreto no deja ver la sala
      }
    }
  }

  /** v13: un sector cambió de forma: se olvida lo cartografiado allí. */
  forget(floor, r) {
    this._pctT = 0;   // f7c4: el porcentaje se recalcula a la próxima
    const W = this.world.W, seen = this.seen[floor];
    for (let y = r.y0; y < r.y0 + r.h; y++) seen.fill(0, y * W + r.x0, y * W + r.x0 + r.w);
    this._floorTotal = null;
  }

  /** Teo te copia un sector entero en el mapa. */
  reveal_rect(floor, r) {
    this._pctT = 0;   // f7c4: el porcentaje se recalcula a la próxima
    const W = this.world.W, seen = this.seen[floor];
    const b = this.bounds[floor] || (this.bounds[floor] = { x0: r.x0, y0: r.y0, x1: r.x0 + r.w, y1: r.y0 + r.h });
    b.x0 = Math.min(b.x0, r.x0); b.y0 = Math.min(b.y0, r.y0); b.x1 = Math.max(b.x1, r.x0 + r.w); b.y1 = Math.max(b.y1, r.y0 + r.h);
    for (let y = r.y0; y < r.y0 + r.h; y++) seen.fill(1, y * W + r.x0, y * W + r.x0 + r.w);
  }

  /** Fracción (0..1) del laberinto ya cartografiado, en ambos pisos. */
  percentExplored() {
    // f7c4: recorre ~2×500 000 casillas; lo piden el HUD de progreso y las
    // misiones cada fotograma. Cambia despacio: se recalcula como mucho 1 vez/s
    const now = performance.now();
    if (this._pctW === this.world && now - (this._pctT || 0) < 1000) return this._pct;
    this._pctT = now; this._pctW = this.world;
    return (this._pct = this._percentExplored());
  }

  _percentExplored() {
    const w = this.world;
    // M3: «el Laberinto» es la Región 1 (las Ruinas Exteriores llevan su propia cuenta)
    const R = w.r1 || { x1: w.W, y1: w.H };
    if (this._floorTotal == null) {
      let total = 0;
      for (let f = 0; f < 2; f++) { const g = w.grid[f]; for (let y = 0; y < R.y1; y++) for (let i = y * w.W, e = i + R.x1; i < e; i++) if (g[i] === T.FLOOR) total++; }
      this._floorTotal = total || 1;
    }
    let seenCount = 0;
    for (let f = 0; f < 2; f++) {
      const g = w.grid[f], s = this.seen[f];
      for (let y = 0; y < R.y1; y++) for (let i = y * w.W, e = i + R.x1; i < e; i++) if (g[i] === T.FLOOR && s[i]) seenCount++;
    }
    return Math.min(1, seenCount / this._floorTotal);
  }

  /** Punto de refugio más cercano conocido: El Área, o una escotilla si está más cerca. */
  _refugePoint(game) {
    const w = this.world, p = game.player;
    let best = w.spawn, bestD = Infinity;
    if (p.floor === FL.SURFACE) {
      const dx = w.spawn.x - p.x, dy = w.spawn.y - p.y;
      bestD = dx * dx + dy * dy;
    }
    for (const h of w.hatches || []) {
      const dx = h.x - p.x, dy = h.y - p.y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = h; }
    }
    return best;
  }

  /** Pergamino cacheado por tamaño: papel, manchas y bordes quemados. */
  _parchment(W, H) {
    this._parchs = this._parchs || {};
    const pk = W + 'x' + H;
    if (this._parchs[pk]) return this._parchs[pk];
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#e2cf9f'); g.addColorStop(0.5, '#d7c08c'); g.addColorStop(1, '#c9ac74');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    let seed = 1234567;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // fibras y motas
    for (let i = 0; i < W * H / 40; i++) {
      x.fillStyle = `rgba(${rnd() < 0.5 ? '90,60,25' : '255,245,215'},${0.04 + rnd() * 0.08})`;
      x.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1);
    }
    // manchas de agua/café
    for (let i = 0; i < 7; i++) {
      const sx = rnd() * W, sy = rnd() * H, sr = (0.08 + rnd() * 0.2) * Math.min(W, H);
      const rg = x.createRadialGradient(sx, sy, sr * 0.2, sx, sy, sr);
      rg.addColorStop(0, 'rgba(120,80,30,0)'); rg.addColorStop(0.85, 'rgba(120,80,30,0.09)'); rg.addColorStop(1, 'rgba(120,80,30,0)');
      x.fillStyle = rg; x.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
    }
    // bordes tostados
    const v = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, 'rgba(70,40,10,0)'); v.addColorStop(0.75, 'rgba(70,40,10,0.28)'); v.addColorStop(1, 'rgba(40,20,5,0.75)');
    x.fillStyle = v; x.fillRect(0, 0, W, H);
    this._parchs[pk] = c;
    return c;
  }

  _layer(key, W, H) {
    this._layers = this._layers || {};
    const lk = key + W + 'x' + H;
    let c = this._layers[lk];
    if (!c) { c = document.createElement('canvas'); c.width = W; c.height = H; this._layers[lk] = c; }
    const x = c.getContext('2d'); x.clearRect(0, 0, W, H);
    return [c, x];
  }

  _hatch(ctx) {
    if (this._hatchPat) return this._hatchPat;
    const c = document.createElement('canvas'); c.width = c.height = 6;
    const x = c.getContext('2d');
    x.strokeStyle = 'rgba(60,36,14,0.9)'; x.lineWidth = 0.9;
    x.beginPath(); x.moveTo(-1, 7); x.lineTo(7, -1); x.moveTo(-1, 1); x.lineTo(1, -1); x.moveTo(5, 7); x.lineTo(7, 5); x.stroke();
    this._hatchPat = ctx.createPattern(c, 'repeat');
    return this._hatchPat;
  }

  /** Mapa de Teo: pergamino entintado a mano. Sólo lo que has visto. */
  /** v15.2: dibuja en otro lienzo (mapa vivo semitransparente). */
  drawTo(cv, game, opts) {
    const oc = this.cv, ox = this.ctx;
    this.cv = cv; this.ctx = cv.getContext('2d');
    try { this.draw(game, opts); } finally { this.cv = oc; this.ctx = ox; }
  }

  /** Modo desarrollador: una capa «todo visto» que no toca lo cartografiado de verdad. */
  _allSeen(f) {
    const N = this.seen[f].length;
    if (!this._all || this._all.length !== N) this._all = new Uint8Array(N).fill(1);
    return this._all;
  }

  draw(game, opts = {}) {
    // G2 · S03: lo que aún es secreto (el refugio antes de la grieta) no se dibuja, pero lo cartografiado no se borra
    const hide = game.s03?.hiddenCells?.(), sv = this.seen[0];
    if (!hide?.length) return this._draw(game, opts);
    const keep = new Uint8Array(hide.length);
    for (let j = 0; j < hide.length; j++) { keep[j] = sv[hide[j]]; sv[hide[j]] = 0; }
    try { return this._draw(game, opts); } finally { for (let j = hide.length - 1; j >= 0; j--) sv[hide[j]] = keep[j]; }
  }

  _draw(game, opts = {}) {
    const full = !!opts.full;
    const labels = !!opts.labels;
    // EXP-01B §12: el mapa grande puede ver otro piso (opts.floor); el corredor sólo se dibuja en el suyo
    const w = this.world, p = game.player, f = opts.floor ?? p.floor, here = f === p.floor;
    const cv = this.cv, ctx = this.ctx;
    const W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(this._parchment(W, H), 0, 0);
    if (f === FL.UNDER) { ctx.fillStyle = 'rgba(30,20,40,0.28)'; ctx.fillRect(0, 0, W, H); }

    let cell, wx0, wy0;
    if (full) {
      // encuadre: lo cartografiado (+ el Área) con margen; nunca menos de 90 u
      // modo desarrollador «mapa entero»: todo el mundo a la vista (no se guarda)
      const b = game._devMap ? { x0: 0, y0: 0, x1: w.W, y1: w.H } : this.bounds[f];
      const gl = w.blocks.find((k) => k.isGlade);
      let x0 = b ? b.x0 : p.x - 45, y0 = b ? b.y0 : p.y - 45, x1 = b ? b.x1 : p.x + 45, y1 = b ? b.y1 : p.y + 45;
      if (gl && f === FL.SURFACE) { x0 = Math.min(x0, gl.x0); y0 = Math.min(y0, gl.y0); x1 = Math.max(x1, gl.x0 + gl.w); y1 = Math.max(y1, gl.y0 + gl.h); }
      x0 -= 12; y0 -= 12; x1 += 12; y1 += 12;
      let size = Math.min(Math.max(w.W, w.H), Math.max(90, x1 - x0, y1 - y0));
      let cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      // M5B: vista con zoom y desplazamiento (src/mapview.js)
      if (opts.view) { size = opts.view.size; cx = opts.view.cx; cy = opts.view.cy; }
      cell = Math.min(W, H) / size;
      wx0 = cx - size / 2 - (W / cell - size) / 2;
      wy0 = cy - size / 2 - (H / cell - size) / 2;
    } else {
      const R = opts.radius || 26;
      cell = Math.min(W, H) / (R * 2);
      wx0 = p.x - R;
      wy0 = p.y - R;
    }
    const toX = (wxx) => (wxx - wx0) * cell;
    const toY = (wyy) => (wyy - wy0) * cell;

    const seen = game._devMap ? this._allSeen(f) : this.seen[f];
    const grid = w.grid[f];
    const WW = w.W;
    const cx0 = Math.max(0, Math.floor(wx0)), cx1 = Math.min(w.W - 1, Math.ceil(wx0 + W / cell));
    const cy0 = Math.max(0, Math.floor(wy0)), cy1 = Math.min(w.H - 1, Math.ceil(wy0 + H / cell));
    // V19: el vacío del Acantilado no es suelo; su borde se entinta como un muro
    // M3: un pasaje secreto sin descubrir se dibuja como muro (el mapa no lo delata)
    const xp = game.wx;
    const blk = (t) => t === T.WALL || t === T.PROP || t === T.VOID;
    const blockedAt = (i) => blk(grid[i]) || (grid[i] === T.DOOR && !!xp?.hiddenDoorAt(f, i));
    const voids = [];
    const isFloor = (x, y) => x >= 0 && y >= 0 && x < WW && y < w.H && !blockedAt(y * WW + x);

    // capa 1: aguada clara de lo visto (en una capa opaca y luego con alfa:
    // sin costuras de cuadrícula) y capa 2: muros vistos con rayado a plumilla
    const [fl, fx] = this._layer('floor', W, H);
    const [wl, wxc] = this._layer('wall', W, H);
    fx.fillStyle = '#fff4d6';
    wxc.fillStyle = '#000';
    const c1 = cell + 0.6;
    for (let y = cy0; y <= cy1; y++) {
      for (let x = cx0; x <= cx1; x++) {
        const i = y * WW + x;
        if (!seen[i]) continue;
        const t = grid[i];
        if (t === T.VOID) { voids.push(x, y); continue; }
        if (blockedAt(i)) {
          // sólo la piel del muro que linda con suelo visto
          if ((isFloor(x + 1, y) && seen[i + 1]) || (isFloor(x - 1, y) && seen[i - 1]) || (isFloor(x, y + 1) && seen[i + WW]) || (isFloor(x, y - 1) && seen[i - WW])) {
            wxc.fillRect(toX(x), toY(y), c1, c1);
          }
        } else fx.fillRect(toX(x), toY(y), c1, c1);
      }
    }
    ctx.save();
    ctx.globalAlpha = 0.42; ctx.drawImage(fl, 0, 0);
    ctx.globalAlpha = 1;
    wxc.globalCompositeOperation = 'source-in';
    wxc.fillStyle = this._hatch(wxc); wxc.fillRect(0, 0, W, H);
    wxc.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.55; ctx.drawImage(wl, 0, 0);
    // el abismo: aguada azul oscura
    if (voids.length) {
      ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(28,38,62,0.5)';
      for (let k = 0; k < voids.length; k += 2) ctx.fillRect(toX(voids[k]), toY(voids[k + 1]), c1, c1);
    }
    ctx.restore();

    // capa 3: trazo de tinta de los muros, con temblor de pulso (estable en el
    // mundo: cada esquina tiembla siempre igual)
    const jit = (x, y, k) => {
      let h = (x * 374761393 + y * 668265263 + k * 1442695041) | 0;
      h = (h ^ (h >>> 13)) * 1274126177 | 0;
      return (((h ^ (h >>> 16)) & 1023) / 1023 - 0.5) * 0.38;
    };
    const P = (x, y) => [toX(x + jit(x, y, 1)), toY(y + jit(x, y, 2))];
    ctx.beginPath();
    for (let y = cy0; y <= cy1; y++) {
      for (let x = cx0; x <= cx1; x++) {
        const i = y * WW + x;
        if (!seen[i] || blockedAt(i)) continue;
        // arista entre este suelo visto y un muro vecino
        if (x + 1 < WW && blockedAt(i + 1)) { const a = P(x + 1, y), b = P(x + 1, y + 1); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
        if (x > 0 && blockedAt(i - 1)) { const a = P(x, y), b = P(x, y + 1); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
        if (y + 1 < w.H && blockedAt(i + WW)) { const a = P(x, y + 1), b = P(x + 1, y + 1); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
        if (y > 0 && blockedAt(i - WW)) { const a = P(x, y), b = P(x + 1, y); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
      }
    }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(48,28,10,0.88)';
    ctx.lineWidth = Math.max(1.1, cell * 0.32);
    ctx.stroke();

    // puertas, escotillas y salida a tinta
    for (let y = cy0; y <= cy1; y++) {
      for (let x = cx0; x <= cx1; x++) {
        const i = y * WW + x;
        if (!seen[i]) continue;
        const t = grid[i];
        if (t === T.DOOR) {
          if (xp?.hiddenDoorAt(f, i)) continue;
          const d = w.doorAt ? w.doorAt(w.doorIdx[f][i]) : w.doors[w.doorIdx[f][i]];
          ctx.fillStyle = d && d.open > 0.5 ? 'rgba(160,110,30,0.55)' : 'rgba(140,25,15,0.8)';
          ctx.fillRect(toX(x), toY(y), cell + 0.5, cell + 0.5);
        }
      }
    }
    for (const h of w.hatches || []) {
      const i = Math.floor(h.y) * WW + Math.floor(h.x);
      if (!seen[i] && !(full && labels && game.player.floor === FL.UNDER)) continue;
      ctx.strokeStyle = 'rgba(25,70,80,0.95)'; ctx.lineWidth = Math.max(1.4, cell * 0.25);
      ctx.beginPath(); ctx.arc(toX(h.x + DIL / 2), toY(h.y + DIL / 2), Math.max(4, cell * 1.6), 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(toX(h.x + DIL / 2) - cell, toY(h.y + DIL / 2)); ctx.lineTo(toX(h.x + DIL / 2) + cell, toY(h.y + DIL / 2)); ctx.stroke();
    }

    // contorno de sectores con trazo discontinuo de Teo (siempre: es lo que él
    // ya sabía) y su número a mano
    ctx.lineWidth = Math.max(1, cell * 0.12);
    ctx.setLineDash([Math.max(3, cell * 1.4), Math.max(3, cell * 1.1)]);
    for (const b of w.blocks) {
      const bx0 = toX(b.x0), by0 = toY(b.y0), bw = b.w * cell, bh = b.h * cell;
      if (bx0 + bw < 0 || by0 + bh < 0 || bx0 > W || by0 > H) continue;
      ctx.strokeStyle = 'rgba(110,60,20,0.38)';
      ctx.strokeRect(bx0, by0, bw, bh);
      if (!labels && !full) continue;
      ctx.fillStyle = 'rgba(90,40,12,0.75)';
      ctx.font = `italic 700 ${Math.max(18, cell * 3)}px 'Cinzel', Georgia, serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(b.isGlade ? 'El Área' : `Sector ${b.sector}`, bx0 + bw / 2, by0 + bh / 2);
    }
    ctx.setLineDash([]);
    ctx.textBaseline = 'alphabetic';

    // rastro recorrido: línea de puntos a lápiz
    const tr = game.progress?.trail;
    if (tr && tr.length > 1) {
      ctx.strokeStyle = 'rgba(70,45,20,0.5)'; ctx.lineWidth = Math.max(1, cell * 0.2);
      ctx.setLineDash([Math.max(1.5, cell * 0.4), Math.max(2.5, cell * 0.8)]);
      ctx.beginPath();
      let started = false;
      for (const q of tr) {
        if (q.f !== f) { started = false; continue; }
        if (!started) { ctx.moveTo(toX(q.x), toY(q.y)); started = true; } else ctx.lineTo(toX(q.x), toY(q.y));
      }
      if (here) ctx.lineTo(toX(p.x), toY(p.y));
      ctx.stroke(); ctx.setLineDash([]);
    }

    // objetos conocidos: glifos a tinta de color
    const GLYPH = { code: ['◆', '#0f6a73'], note: ['✎', '#4a3418'], medkit: ['✚', '#9a1c14'], battery: ['▮', '#2b6b33'], food: ['●', '#8a6414'],
      backpack: ['▣', '#6b4a22'], machete: ['†', '#2a2a2a'], spear: ['↑', '#2a2a2a'], bow: [')', '#2a2a2a'], arrows: ['↟', '#7a5a20'], lostpack: ['▣', '#b0201a'], crewpack: ['▣', '#c0601a'] };
    const LOOTCOL = { poco_comun: '#2f8a3a', raro: '#1f5fae', epico: '#6a2fae', legendario: '#b36a00', mitico: '#b01a3a' };
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const it of game.items) {
      if (it.taken || it.floor !== f) continue;
      const i = Math.floor(it.y) * WW + Math.floor(it.x);
      if (!seen[i]) continue;
      // M6B-2: las bolsas de botín, con el color de su rareza (lo común, discreto)
      const [gl, col] = it.type === 'lootbag' ? (LOOTCOL[it.rar] ? ['✦', LOOTCOL[it.rar]] : ['▾', '#6b4a22']) : GLYPH[it.type] || ['✦', '#8a4a10'];
      ctx.font = `700 ${Math.max(9, cell * 2.2)}px Georgia, serif`;
      ctx.fillStyle = 'rgba(255,245,220,0.7)'; ctx.fillText(gl, toX(it.x) + 0.6, toY(it.y) + 0.6);
      ctx.fillStyle = col; ctx.fillText(gl, toX(it.x), toY(it.y));
    }
    // flechas clavadas (brillan en el mundo; aquí, una marca ámbar)
    for (const a of game.combat?.arrows || []) {
      if (!a.stuck || a.floor !== f) continue;
      ctx.fillStyle = '#b06a10'; ctx.font = `700 ${Math.max(8, cell * 1.8)}px Georgia, serif`;
      ctx.fillText('↟', toX(a.x), toY(a.y));
    }

    // v17: tiza, restos de los Caídos, trampas vistas, Muro de los Nombres, escarabajos (receptor)
    try { game.explore?.drawMap(ctx, game, toX, toY, cell, seen, f, full, WW); } catch { /* nada */ }
    // M3: Ruinas Exteriores (lo descubierto; nunca lo que no has visto)
    try { xp?.drawMap(ctx, game, toX, toY, cell, seen, f, full, WW); } catch (e) { console.warn('wx.drawMap', e); }
    try { game.disc?.drawMap(ctx, game, toX, toY, cell, seen, f, full, WW); } catch (e) { console.warn('disc.drawMap', e); } // M4B

    // Grievers cercanos: borrones de tinta roja
    for (const g of game.grievers) {
      if (g.floor !== f || !g.active || g.dead) continue;
      const d = Math.hypot(g.x - p.x, g.y - p.y);
      if (d > 40) continue;
      const al = Math.max(0.3, 1 - d / 40), rr = Math.max(3, cell * 0.9);
      ctx.fillStyle = `rgba(150,20,10,${al})`;
      const gx = toX(g.x), gy = toY(g.y);
      ctx.beginPath(); ctx.arc(gx, gy, rr, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(gx + rr * 0.7, gy - rr * 0.4, rr * 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(gx - rr * 0.5, gy + rr * 0.6, rr * 0.35, 0, Math.PI * 2); ctx.fill();
    }

    if (f === 0) {
      const pulse = 0.55 + 0.45 * Math.sin((game.time || 0) * 3);
      // rumores de Teo: círculo rojo a pluma
      for (const h of game.hints || []) {
        ctx.strokeStyle = `rgba(140,30,15,${0.5 + 0.5 * pulse})`; ctx.lineWidth = Math.max(1.5, cell * 0.22);
        ctx.setLineDash([5, 3]);
        ctx.beginPath(); ctx.arc(toX(h.x), toY(h.y), Math.max(6, h.r * cell), 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        if (full || labels) {
          ctx.fillStyle = '#7a1a0e'; ctx.font = `italic 700 ${Math.max(10, cell * 1.6)}px Georgia, serif`; ctx.textAlign = 'center';
          ctx.fillText('? ' + h.label, toX(h.x), toY(h.y) - Math.max(8, h.r * cell) - 3);
        }
      }
      for (const g of game.grievers || []) {
        if (!g.elite || g.dead || g.floor !== 0 || g.dormant) continue;
        const pulse2 = 0.6 + 0.4 * Math.sin((game.time || 0) * 5);
        ctx.fillStyle = `rgba(140,15,5,${pulse2})`; ctx.font = `bold ${Math.max(11, cell * 2.4)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('☠', toX(g.x), toY(g.y));
        ctx.textBaseline = 'alphabetic';
        if (full) { ctx.font = `italic bold ${Math.max(9, cell * 1.3)}px Georgia, serif`; ctx.fillText('El Acorazado', toX(g.x), toY(g.y) - Math.max(10, cell * 2)); }
      }
      for (const v of game.camp?.vendors || []) {
        ctx.fillStyle = v.def.color;
        ctx.beginPath(); ctx.arc(toX(v.x), toY(v.y), Math.max(2.5, cell * 0.7), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#2a1808'; ctx.lineWidth = 1; ctx.stroke();
        if (full) { ctx.fillStyle = '#3a2210'; ctx.font = `italic bold ${Math.max(9, cell * 1.2)}px Georgia, serif`; ctx.textAlign = 'center'; ctx.fillText(v.def.name, toX(v.x), toY(v.y) - Math.max(5, cell)); }
      }
    }

    // salida (si se conoce o ya hay 3 códigos): estrella verde a tinta
    if (w.exit && f === 0 && (game.player.codes >= 3 || game.seq?.complete() || game.exitRevealed || seen[Math.floor(w.exit.y) * WW + Math.floor(w.exit.x)])) {
      ctx.fillStyle = '#1f6a34'; ctx.font = `bold ${Math.max(12, cell * 3)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('✶', toX(w.exit.x + DIL / 2), toY(w.exit.y + DIL / 2));
      ctx.textBaseline = 'alphabetic';
      if (full) { ctx.font = `italic bold ${Math.max(10, cell * 1.5)}px Georgia, serif`; ctx.fillText('Salida', toX(w.exit.x + DIL / 2), toY(w.exit.y + DIL / 2) - Math.max(12, cell * 2.6)); }
    }

    // V22: la Huida — ruta y salida de CRUEL en el subsuelo
    const esc = game.escape;
    if (esc?.active && f === 1 && esc.path) {
      ctx.strokeStyle = 'rgba(235,245,255,0.75)'; ctx.lineWidth = Math.max(1.5, cell * 0.35); ctx.setLineDash([3, 3]);
      ctx.beginPath(); esc.path.forEach((q, k) => (k ? ctx.lineTo(toX(q.x), toY(q.y)) : ctx.moveTo(toX(q.x), toY(q.y)))); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#f2fbff'; ctx.strokeStyle = '#122'; ctx.lineWidth = 1;
      ctx.font = `bold ${Math.max(12, cell * 3)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeText('✶', toX(esc.goal.x), toY(esc.goal.y)); ctx.fillText('✶', toX(esc.goal.x), toY(esc.goal.y));
      ctx.textBaseline = 'alphabetic';
      if (full) { ctx.fillStyle = '#e8f4ff'; ctx.font = `italic bold ${Math.max(10, cell * 1.5)}px Georgia, serif`; ctx.fillText('Salida de CRUEL', toX(esc.goal.x), toY(esc.goal.y) - Math.max(12, cell * 2.6)); }
    }

    if (opts.panic) {
      const ref = this._refugePoint(game);
      const ang = Math.atan2(ref.y - p.y, ref.x - p.x);
      const pulse = 0.6 + 0.4 * Math.sin((game.time || 0) * 7);
      const ringR = Math.min(W, H) * 0.42;
      const ax = W / 2 + Math.cos(ang) * ringR, ay = H / 2 + Math.sin(ang) * ringR;
      ctx.save();
      ctx.translate(ax, ay); ctx.rotate(ang);
      ctx.fillStyle = `rgba(150,20,10,${pulse})`;
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-7, 7); ctx.lineTo(-7, -7); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = `rgba(130,20,10,${pulse})`;
      ctx.font = `bold ${Math.max(9, cell * 1.6)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.fillText('REFUGIO', W / 2, Math.max(12, H * 0.08));
    }

    // rosa de los vientos (mapa grande)
    if (full) {
      const rx = W - 46, ry = 46, rr = 30;
      ctx.save(); ctx.translate(rx, ry);
      ctx.strokeStyle = 'rgba(60,35,12,0.7)'; ctx.fillStyle = 'rgba(60,35,12,0.75)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, rr * 0.7, 0, Math.PI * 2); ctx.stroke();
      for (let k = 0; k < 4; k++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath(); ctx.moveTo(0, -rr); ctx.lineTo(4, 0); ctx.lineTo(-4, 0); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = '#5a2a0e'; ctx.font = `bold 11px Georgia, serif`; ctx.textAlign = 'center';
      ctx.fillText('N', rx, ry - rr - 4);
    }

    // M5B: fogatas de corredores ya vistas y marcas personales
    for (const q of w.pk?.refuges || []) {
      if (q.f !== f || !seen[Math.floor(q.y) * WW + Math.floor(q.x)]) continue;
      const qx = toX(q.x), qy = toY(q.y); if (qx < -10 || qy < -10 || qx > W + 10 || qy > H + 10) continue;
      ctx.save(); ctx.font = `${full ? 15 : 10}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🔥', qx, qy); ctx.restore();
    }
    // EXP-01B §12: hitos monumentales ya vistos (colosos, arcos, torres, la Raíz Madre…)
    if (full) {
      const LM = { coloso: ['♙', 'Coloso'], arco: ['∩', 'Arco'], torre: ['♜', 'Torre'], raizmadre: ['❦', 'La Raíz Madre'], arbol: ['♣', 'El Árbol Bajo la Piedra'], campamento: ['⛺', 'Campamento'] };
      ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const l of w.landmarks || []) {
        const D = LM[l.kind]; if (!D || (l.floor || 0) !== f) continue;
        let known = false;
        for (let dy = -3; dy <= 3 && !known; dy += 3) for (let dx = -3; dx <= 3 && !known; dx += 3) { const i = Math.floor(l.y + dy) * WW + Math.floor(l.x + dx); known = !!seen[i]; }
        if (!known) continue;
        const lx = toX(l.x), ly = toY(l.y); if (lx < -20 || ly < -20 || lx > W + 20 || ly > H + 20) continue;
        const fs = Math.max(13, Math.min(26, cell * 3));
        ctx.font = `${fs}px Georgia, serif`; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,246,222,0.9)';
        ctx.strokeText(D[0], lx, ly); ctx.fillStyle = '#3a2410'; ctx.fillText(D[0], lx, ly);
        if (labels && cell > 1.1) { ctx.font = `italic ${Math.max(10, fs * 0.55)}px Georgia, serif`; ctx.strokeText(D[1], lx, ly + fs * 0.85); ctx.fillStyle = '#5a3a1a'; ctx.fillText(D[1], lx, ly + fs * 0.85); }
      }
      ctx.restore();
    }
    drawMarkers(ctx, game, toX, toY, cell, f, full, W, H);
    this.frame = { wx0, wy0, cell, f };

    // URG E2: el sello del Santuario de Irión (src/sanctuary/gate.js)
    if (game.sanPoint && f === 0) {
      ctx.save();
      ctx.fillStyle = '#ffcf70'; ctx.strokeStyle = '#2a1a08'; ctx.lineWidth = 3; ctx.font = `bold ${Math.max(16, Math.round(cell * 2.2))}px serif`; ctx.textAlign = 'center';
      ctx.strokeText('✧', toX(game.sanPoint.x), toY(game.sanPoint.y) + 6);
      ctx.fillText('✧', toX(game.sanPoint.x), toY(game.sanPoint.y) + 6);
      ctx.restore();
    }
    // jugador: flecha de tinta roja con halo de papel (tamaño mínimo fijo)
    const pxx = toX(p.x), pyy = toY(p.y);
    const R = Math.max(cell * 1.7, Math.min(W, H) * 0.045, 7);
    // M4.3b: quien va contigo (Ilan y los compañeros del cooperativo): flecha
    // más pequeña y apagada, del color de cada uno, con su inicial en el mapa grande
    const others = [];
    const c = game.companion;
    if (c && !c.dead && c.floor === f && c.state !== 'gone') others.push({ x: c.x, y: c.y, a: c.dir || 0, col: c.state === 'down' ? '#a8322a' : '#4f6b3a', tag: 'I' });
    for (const r of game.coop?.active ? game.coop.mates() : []) {
      const B = r.body;
      if (B.floor === f) others.push({ x: B.x, y: B.y, a: B.body ?? B.dir ?? 0, col: game.coop.charColor?.(r.ch) || '#2f5f8a', tag: (r.name || '?')[0].toUpperCase(), dead: B.health <= 0 });
    }
    // EXTRA: el equipo de la expedición (y el destino de la capitana)
    // M6B-1: en la partida normal, cada escuadra: en directo si hay contacto;
    // si no, su última posición conocida (con lo que hace de ella)
    const sq = game.squad, teamMarks = [];
    if (sq?.normal) {
      for (const t of sq.liveTeams()) {
        if (t.live) {
          for (const r of sq.teamMembers(t)) { const B = r.body; if (B.floor === f) others.push({ x: B.x, y: B.y, a: B.body ?? B.dir ?? 0, col: r.def.color, tag: r.name[0], dead: r.down }); }
          if (t.goal && t.goal.floor === f && full) teamMarks.push({ x: t.goal.x, y: t.goal.y, goal: true });
        } else {
          const q = sq.teamPos(t);
          if (q && q.f === f) teamMarks.push({ x: q.x, y: q.y, tag: t.name.slice(-1), age: q.age, help: t.help });
        }
      }
    } else for (const r of sq?.mates() || []) {
      const B = r.body;
      if (B.floor === f) others.push({ x: B.x, y: B.y, a: B.body ?? B.dir ?? 0, col: r.def.color, tag: r.name[0], dead: r.down });
    }
    for (const tm of teamMarks) {
      let gx = toX(tm.x), gy = toY(tm.y);
      if (tm.goal) {
        if (gx > 0 && gy > 0 && gx < W && gy < H) { ctx.save(); ctx.strokeStyle = '#f3c75e'; ctx.lineWidth = 2; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(gx, gy, Math.max(5, cell * 2), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
        continue;
      }
      const rr = Math.max(7, Math.min(W, H) * (full ? 0.022 : 0.05)), mg = rr + 2;
      const out = gx < mg || gy < mg || gx > W - mg || gy > H - mg;
      if (out && full) continue;
      gx = Math.max(mg, Math.min(W - mg, gx)); gy = Math.max(mg, Math.min(H - mg, gy));
      ctx.save();
      ctx.globalAlpha = Math.max(0.45, 1 - (tm.age || 0) / 600);
      ctx.fillStyle = tm.help ? '#a3241a' : 'rgba(40,30,12,0.85)';
      ctx.beginPath(); ctx.arc(gx, gy, rr, 0, Math.PI * 2); ctx.fill();
      ctx.setLineDash([3, 2]); ctx.lineWidth = 2; ctx.strokeStyle = '#f3c75e'; ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#f3c75e'; ctx.font = `bold ${rr * 1.15}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(tm.tag, gx, gy + 1);
      if (full) {
        const mins = Math.floor((tm.age || 0) / 60);
        const txt = tm.help ? '¡ayuda!' : mins < 1 ? 'hace un momento' : `hace ${mins} min`;
        ctx.font = `${Math.max(10, rr * 0.9)}px Georgia, serif`; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,246,222,0.9)';
        ctx.strokeText(txt, gx, gy + rr * 1.9); ctx.fillStyle = '#5a3a1a'; ctx.fillText(txt, gx, gy + rr * 1.9);
      }
      ctx.restore();
    }
    const sg = !sq?.normal && sq?.active && sq.goal;
    if (sg && sg.floor === f) {
      const gx = toX(sg.x), gy = toY(sg.y);
      if (gx > 0 && gy > 0 && gx < W && gy < H) { ctx.save(); ctx.strokeStyle = '#f3c75e'; ctx.lineWidth = 2; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(gx, gy, Math.max(5, cell * 2), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
    }
    for (const o of others) {
      let ox = toX(o.x), oy = toY(o.y);
      // fuera del recuadro: se queda en el borde apuntando hacia él
      const m = R * 0.9;
      const out = ox < m || oy < m || ox > W - m || oy > H - m;
      ox = Math.max(m, Math.min(W - m, ox)); oy = Math.max(m, Math.min(H - m, oy));
      const r0 = R * 0.72;
      ctx.save();
      ctx.globalAlpha = out ? 0.55 : 0.85;
      ctx.translate(ox, oy);
      ctx.save();
      ctx.rotate((out ? Math.atan2(o.y - p.y, o.x - p.x) : o.a) + Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -r0); ctx.lineTo(r0 * 0.6, r0 * 0.6); ctx.lineTo(0, r0 * 0.25); ctx.lineTo(-r0 * 0.6, r0 * 0.6);
      ctx.closePath();
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,246,222,0.85)'; ctx.stroke();
      ctx.fillStyle = o.dead ? '#6a5a50' : o.col; ctx.fill();
      ctx.restore();
      if (full || labels) {
        ctx.font = `bold ${Math.max(9, r0 * 0.95)}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,246,222,0.9)'; ctx.strokeText(o.tag, 0, -r0 - 6);
        ctx.fillStyle = o.col; ctx.fillText(o.tag, 0, -r0 - 6);
        ctx.textBaseline = 'alphabetic';
      }
      ctx.restore();
    }
    if (!here) return;
    ctx.save();
    ctx.translate(pxx, pyy);
    ctx.rotate(p.dir + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -R); ctx.lineTo(R * 0.62, R * 0.62); ctx.lineTo(0, R * 0.24); ctx.lineTo(-R * 0.62, R * 0.62);
    ctx.closePath();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,246,222,0.9)'; ctx.stroke();
    ctx.fillStyle = '#8b1a0c'; ctx.fill();
    ctx.restore();
  }

  /** Franja de rumbo arriba del HUD: cardinales + marcas de salida/amenaza. */
  drawCompass(cv, game) {
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    const p = game.player, world = this.world;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    // se dibuja en 320×22 lógicos y se escala (nítida en pantallas densas)
    const S = W / 320; ctx.scale(S, S);
    const w = 320, h = H / S;
    ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
    // línea base finísima en vez de fondo: no tapa la vista
    const base = h * 0.62;
    const gl = ctx.createLinearGradient(0, 0, w, 0);
    gl.addColorStop(0, 'rgba(0,0,0,0)'); gl.addColorStop(0.5, 'rgba(0,0,0,0.32)'); gl.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gl; ctx.fillRect(0, base - 6, w, 12);
    ctx.strokeStyle = 'rgba(240,226,200,0.35)'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(0, base); ctx.lineTo(w, base); ctx.stroke();

    const heading = (((-p.dir) * 180 / Math.PI) + 90 + 360) % 360; // 0=N 90=E 180=S 270=O
    const range = 75;
    const pxPerDeg = (w / 2) / range;
    const NAMES = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SO', 270: 'O', 315: 'NO' };
    ctx.shadowColor = 'rgba(0,0,0,0.95)'; ctx.shadowBlur = 2.5; ctx.shadowOffsetY = 0.5;
    const off = heading - Math.floor(heading / 5) * 5;
    for (let d = -range - off; d <= range; d += 5) {
      let deg = Math.round(heading + d);
      deg = ((deg % 360) + 360) % 360;
      const x = w / 2 + d * pxPerDeg;
      const cardinal = deg % 45 === 0, major = deg % 15 === 0;
      if (cardinal) {
        ctx.fillStyle = deg === 0 ? '#ffcf70' : 'rgba(240,230,210,0.95)';
        ctx.font = `${deg % 90 === 0 ? 700 : 600} ${deg % 90 === 0 ? 11 : 9.5}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(NAMES[deg] || '', x, h * 0.3);
        ctx.strokeStyle = deg === 0 ? 'rgba(255,207,112,0.9)' : 'rgba(240,230,210,0.8)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x, base - 3); ctx.lineTo(x, base + 4); ctx.stroke();
      } else {
        ctx.strokeStyle = major ? 'rgba(240,230,210,0.55)' : 'rgba(240,230,210,0.25)'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(x, base - (major ? 2.5 : 1.5)); ctx.lineTo(x, base + (major ? 2.5 : 1.5)); ctx.stroke();
      }
    }
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;

    const bearingOf = (tx, ty) => {
      const ang = Math.atan2(ty - p.y, tx - p.x);
      return (((-ang) * 180 / Math.PI) + 90 + 360) % 360;
    };
    const delta = (a, b) => (((a - b + 540) % 360) - 180);
    const mark = (x, color, glyph) => {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(x, base, 4.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#111'; ctx.font = '700 6.5px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(glyph, x, base + 0.5);
    };

    if (world.exit) {
      const ex = world.exit.x + DIL / 2, ey = world.exit.y + DIL / 2;
      const known = p.codes >= 3 || game.seq?.complete() || game.exitRevealed || this.seen[p.floor][Math.floor(ey) * world.W + Math.floor(ex)];
      if (known) {
        const b = delta(bearingOf(ex, ey), heading);
        if (Math.abs(b) <= range) mark(w / 2 + b * pxPerDeg, '#5cff9d', '✦');
      }
    }
    // V22: la salida de CRUEL durante la Huida
    if (game.escape?.active && game.escape.goal) {
      const b = delta(bearingOf(game.escape.goal.x, game.escape.goal.y), heading);
      if (Math.abs(b) <= range) mark(w / 2 + b * pxPerDeg, '#eaf6ff', '✶');
    }
    // brújula de Kell (misión de Silas): siempre señala el Área
    if (p.upgrades?.compass && world.spawn) {
      const b = delta(bearingOf(world.spawn.x, world.spawn.y), heading);
      if (Math.abs(b) <= range) mark(w / 2 + b * pxPerDeg, '#ffb347', '🔥');
    }
    if (game.threat) {
      const b = delta(bearingOf(game.threat.x, game.threat.y), heading);
      if (Math.abs(b) <= range) mark(w / 2 + b * pxPerDeg, '#ff5a48', '!');
    }

    // aguja central
    ctx.fillStyle = '#ffe9a8'; ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 2;
    ctx.beginPath(); ctx.moveTo(w / 2, h - 1); ctx.lineTo(w / 2 - 3.5, h - 6); ctx.lineTo(w / 2 + 3.5, h - 6); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
