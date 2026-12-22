/* =============================================================
   Misión 5B — Mapa interactivo (bloque III).

   Sobre el mapa de siempre (Minimap.draw con full: true): no es otro mapa,
   es una VISTA con zoom y desplazamiento, y marcadores personales.

   · Dos dedos: zoom alrededor del punto medio del gesto (el punto bajo los
     dedos se queda bajo los dedos). Rueda del ratón: zoom alrededor del
     puntero. Un dedo o arrastrar con el ratón: desplazar.
   · Durante el gesto se mueve la imagen ya dibujada (transformación CSS,
     coste cero); al soltar se vuelve a dibujar nítida a la nueva escala.
   · Límites: de 24 u (detalle de un pasillo) a todo lo cartografiado.
   · «⌖» centra en el corredor; «📍» entra en modo marcar: un toque pone un
     marcador (se elige el tipo) y tocar uno existente lo quita.
   · Anexo (propietario): el mapa completo NO pausa. Va semitransparente en
     el lado contrario al joystick: se sigue caminando con un dedo mientras
     el otro mueve, acerca o marca el mapa (cada toque es un puntero propio).
     Por defecto sigue al corredor (⌖); al arrastrarlo se queda donde lo dejas.
   · Marcadores: game.markers [{ id, f, x, y, k }] — se guardan en la
     partida (campo opcional `markers`) y se dibujan también en el minimapa.
     Pensados para el cooperativo (cada uno lleva su `by`), aunque hoy
     no se comparten.
   ============================================================= */

import { icon } from './icons.js';

export const MARKERS = {
  interes: { ic: '★', name: 'Lugar interesante', color: '#b8860b' },
  recurso: { ic: '◆', name: 'Recurso', color: '#2f6a4a' },
  peligro: { ic: '☠', name: 'Peligro', color: '#a3241a' },
  refugio: { ic: '⌂', name: 'Refugio', color: '#2f5a8a' },
  objetivo: { ic: '⚑', name: 'Objetivo', color: '#7a2f8a' },
  volver: { ic: '↺', name: 'Volver aquí', color: '#5a3a1a' },
  cofre: { ic: '▣', name: 'Cofre o botín', color: '#9a5a12' },
  duda: { ic: '?', name: 'Por explorar', color: '#3a6a8a' },
};
export const MAX_MARKERS = 40;
const MIN_SIZE = 24;

export function sanitizeMarkers(a) {
  if (!Array.isArray(a)) return [];
  const out = [];
  for (const m of a) {
    if (!m || !MARKERS[m.k] || !Number.isFinite(m.x) || !Number.isFinite(m.y)) continue;
    out.push({ id: String(m.id || `m${out.length}`).slice(0, 24), f: m.f === 1 ? 1 : 0, x: +m.x, y: +m.y, k: m.k, by: m.by ? String(m.by).slice(0, 24) : undefined });
    if (out.length >= MAX_MARKERS) break;
  }
  return out;
}

/** Dibuja los marcadores (mapa grande y minimapa). Tamaño estable en pantalla. */
export function drawMarkers(ctx, game, toX, toY, cell, f, full, W, H) {
  const list = game.markers; if (!list?.length) return;
  // tamaño estable en pantalla (los lienzos se dibujan a ~2× su tamaño en CSS)
  const s = full ? Math.max(W * 0.03, Math.min(W * 0.05, cell * 2.4)) : W * 0.07;
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const m of list) {
    if (m.f !== f) continue;
    let x = toX(m.x), y = toY(m.y);
    const out = x < 0 || y < 0 || x > W || y > H;
    if (out && full) continue;
    const e = s * 0.75;
    if (out) { x = Math.max(e, Math.min(W - e, x)); y = Math.max(e, Math.min(H - e, y)); }   // minimapa: en el borde, como brújula
    const D = MARKERS[m.k];
    ctx.globalAlpha = out ? 0.75 : 1;
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = s * 0.35;
    ctx.fillStyle = D.color;
    ctx.beginPath(); ctx.arc(x, y, s * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(2, s * 0.12); ctx.strokeStyle = '#fff4dc'; ctx.stroke();
    ctx.fillStyle = '#fff8ea'; ctx.font = `bold ${s * 0.78}px Georgia, serif`;
    ctx.fillText(D.ic, x, y + s * 0.03);
  }
  ctx.restore();
}

export class MapView {
  /** ui: la UI; canvas: #mapFullCv (mapa completo superpuesto). */
  constructor(ui, canvas) {
    this.ui = ui; this.cv = canvas; this.view = null; this.mode = null; this.pick = null; this.side = null;
    this.ptr = new Map(); this.g0 = null;
    if (!canvas) return;
    // envoltorio que recorta la imagen durante el gesto
    const wrap = document.createElement('div');
    wrap.className = 'map-vp';
    canvas.parentNode.insertBefore(wrap, canvas);
    wrap.appendChild(canvas);
    // M6B-1: herramientas con iconos propios, en una columna lejos del borde físico
    const tools = document.createElement('div');
    tools.className = 'map-tools';
    const T = [['close', 'close', 'Cerrar el mapa'], ['in', 'plus', 'Acercar'], ['out', 'minus', 'Alejar'], ['center', 'center', 'Centrar en mí'],
      ['fit', 'fit', 'Ajustar todo el mapa'], ['floor', 'layers', 'Superficie / subsuelo'], ['regions', 'region', 'Regiones'], ['squads', 'squad', 'Escuadras'], ['mark', 'point', 'Marcar']];
    tools.innerHTML = T.map(([k, ic, t]) => `<button type="button" data-mv="${k}" title="${t}" aria-label="${t}">${icon(ic)}</button>`).join('');
    wrap.appendChild(tools);
    const sideEl = document.createElement('div');
    sideEl.className = 'map-side hidden';
    wrap.appendChild(sideEl);
    const pick = document.createElement('div');
    pick.className = 'map-pick hidden';
    pick.innerHTML = Object.entries(MARKERS).map(([k, d]) => `<button type="button" data-mk="${k}"><b style="color:${d.color}">${d.ic}</b>${d.name}</button>`).join('') + '<button type="button" data-mk="">✕</button>';
    wrap.appendChild(pick);
    const hint = document.createElement('div');
    hint.className = 'map-hint'; hint.textContent = '';
    wrap.appendChild(hint);
    this.wrap = wrap; this.tools = tools; this.pickEl = pick; this.hint = hint; this.sideEl = sideEl;
    tools.addEventListener('click', (e) => { const b = e.target.closest('[data-mv]'); if (b) this._tool(b.dataset.mv); });
    pick.addEventListener('click', (e) => { const b = e.target.closest('[data-mk]'); if (b) this._place(b.dataset.mk); });
    sideEl.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) { const [x, y] = b.dataset.go.split(',').map(Number); this._goTo(x, y); } });
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', (e) => this._down(e));
    canvas.addEventListener('pointermove', (e) => this._move(e));
    canvas.addEventListener('pointerup', (e) => this._up(e));
    canvas.addEventListener('pointercancel', (e) => this._up(e, true));
    canvas.addEventListener('lostpointercapture', (e) => { if (this.ptr.has(e.pointerId)) this._up(e, true); });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); this._wheel(e); }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('resize', () => { if (this.game?.mapLive) { this._resize(); this.render(); } });
  }

  get game() { return this.ui.game; }

  /** El lienzo, a la resolución real del hueco que ocupa (sin recortes ni estirado). */
  _resize() {
    const r = this.wrap?.getBoundingClientRect(); if (!r || r.width < 10 || r.height < 10) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(Math.min(2200, r.width * dpr)), H = Math.round(Math.min(2200, r.height * dpr));
    if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; }
  }

  /** Vista al abrir: centrada en el corredor, con zoom medio (no todo de golpe). */
  open() {
    const g = this.game, p = g?.player; if (!p) return;
    this.ptr.clear(); this.g0 = null; this.cv.style.transform = '';
    this._resize();
    if (!this.view || this.view.f !== p.floor) this.view = { cx: p.x, cy: p.y, size: 110, f: p.floor, vf: p.floor, follow: true };
    // EXP-01B §12: al abrir se ve el piso donde estás (el selector cambia de piso)
    if (this.view.vf !== p.floor) { this.view.vf = p.floor; this.view.follow = true; }
    if (this.view.follow) { this.view.cx = p.x; this.view.cy = p.y; }
    this._setMode(null);
    if (this.side) this._showSide(this.side);
    this.render();
  }

  /** Mientras está abierto (el juego sigue): sigue al corredor y se redibuja. */
  tick() {
    const p = this.game?.player, v = this.view; if (!p || !v) return;
    if (v.f !== p.floor) { this.view = null; this.open(); return; }
    if (this.ptr.size || this.pick) return;            // no redibujar en mitad de un gesto o eligiendo marcador
    if (v.follow && v.vf === p.floor) { v.cx = p.x; v.cy = p.y; }
    if (this.side === 'squads') this._showSide('squads');
    this.render();
  }

  /** Lo cartografiado en este piso (más el corredor), con margen. */
  _bounds() {
    const g = this.game, mm = g.minimap, p = g.player, f = this.view?.vf ?? p.floor, w = g.world;
    const b = mm.bounds?.[f];
    let x0 = b ? b.x0 : p.x - 60, y0 = b ? b.y0 : p.y - 60, x1 = b ? b.x1 : p.x + 60, y1 = b ? b.y1 : p.y + 60;
    if (f === p.floor) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    const m = 16;
    return { x0: Math.max(0, x0 - m), y0: Math.max(0, y0 - m), x1: Math.min(w.W, x1 + m), y1: Math.min(w.H, y1 + m) };
  }
  /** Tamaño (en el lado corto) para ver todo lo cartografiado en este lienzo. */
  _fitSize() {
    const b = this._bounds(), W = this.cv.width, H = this.cv.height, m = Math.min(W, H);
    return Math.max(MIN_SIZE, (b.x1 - b.x0) * m / W, (b.y1 - b.y0) * m / H);
  }
  /** Máximo: algo más que todo lo cartografiado. */
  _maxSize() { return Math.max(160, this._fitSize() * 1.25); }
  _clamp() {
    const v = this.view; const mx = this._maxSize();
    v.size = Math.max(MIN_SIZE, Math.min(mx, v.size));
    // el centro no sale de lo cartografiado: nunca te quedas mirando la nada
    const b = this._bounds();
    v.cx = Math.max(b.x0, Math.min(b.x1, v.cx)); v.cy = Math.max(b.y0, Math.min(b.y1, v.cy));
  }

  render() {
    const g = this.game, mm = g?.minimap, cv = this.cv; if (!mm || !cv || !this.view) return;
    this._clamp();
    const oc = mm.cv, ox = mm.ctx;
    mm.cv = cv; mm.ctx = cv.getContext('2d');
    try { mm.draw(g, { labels: true, full: true, view: this.view, floor: this.view.vf ?? g.player.floor }); } finally { mm.cv = oc; mm.ctx = ox; }
    if (this.side === 'regions') this._drawRegionNames();
    cv.style.transform = '';
    const pct = Math.round(mm.percentExplored() * 100);
    const el = this.ui.el?.('mapPct'); if (el) el.textContent = `${(this.view.vf ?? g.player.floor) ? 'Bajo tierra' : 'Superficie'} · ${pct}% explorado · ${Math.round(this.view.size)} m${this.view.follow ? ' · siguiéndote' : ''}`;
  }

  /* --- regiones y escuadras --- */
  _regions() {
    const now = performance.now();
    if (this._rl && now - this._rl.t < 2000 && this._rl.f === this.game.player.floor) return this._rl.list;
    const list = this._regionsCalc();
    this._rl = { t: now, f: this.game.player.floor, list };
    return list;
  }
  _regionsCalc() {
    const g = this.game, w = g.world, f = g.player.floor, mm = g.minimap;
    if (!this._rc || this._rc.f !== f || this._rc.W !== w.W) {
      const acc = new Map(), R = w.region[f], W = w.W;
      for (let i = 0; i < R.length; i++) {
        const r = R[i]; if (r === 255 && f === 0) continue;
        if (g.world.isBlocked(f, i % W, (i / W) | 0)) continue;
        let a = acc.get(r); if (!a) acc.set(r, (a = { r, sx: 0, sy: 0, n: 0, cells: [] }));
        a.sx += i % W; a.sy += (i / W) | 0; a.n++; if ((a.n & 15) === 0) a.cells.push(i);
      }
      this._rc = { f, W: w.W, list: [...acc.values()].map((a) => ({ r: a.r, x: a.sx / a.n + 0.5, y: a.sy / a.n + 0.5, n: a.n, cells: a.cells })) };
    }
    const seen = mm.seen[f];
    return this._rc.list.map((a) => {
      let k = 0; for (const i of a.cells) if (seen[i]) k++;
      const s = w.nearestFloor(f, a.x, a.y, 40) || a;
      return { r: a.r, x: s.x, y: s.y, pct: a.cells.length ? k / a.cells.length : 0, label: w.regionLabel(f, s.x, s.y) };
    }).filter((a) => a.pct > 0.01).sort((a, b) => a.r - b.r);
  }

  _drawRegionNames() {
    const cv = this.cv, ctx = cv.getContext('2d'), v = this.view, W = cv.width, H = cv.height;
    const cell = Math.min(W, H) / v.size, toX = (x) => W / 2 + (x - v.cx) * cell, toY = (y) => H / 2 + (y - v.cy) * cell;
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `bold ${Math.round(Math.max(12, Math.min(W, H) * 0.028))}px Georgia, serif`;
    for (const a of this._regions()) {
      const x = toX(a.x), y = toY(a.y);
      if (x < 0 || y < 0 || x > W || y > H) continue;
      const t = a.label.split(' · ')[0];
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,246,222,.92)'; ctx.strokeText(t, x, y);
      ctx.fillStyle = '#5a2a10'; ctx.fillText(t, x, y);
    }
    ctx.restore();
  }

  _showSide(kind) {
    const el = this.sideEl, g = this.game; if (!el) return;
    this.side = kind;
    this.tools?.querySelector('[data-mv="regions"]')?.classList.toggle('on', kind === 'regions');
    this.tools?.querySelector('[data-mv="squads"]')?.classList.toggle('on', kind === 'squads');
    el.classList.toggle('hidden', !kind);
    if (!kind) return;
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    let html = '';
    if (kind === 'regions') {
      const rs = this._regions();
      html = `<h4>Regiones conocidas (${rs.length})</h4>` + (rs.map((a) => `<button type="button" data-go="${a.x.toFixed(1)},${a.y.toFixed(1)}"><span>${esc(a.label)}</span><small>${Math.round(a.pct * 100)} %</small></button>`).join('') || '<p>Aún no has cartografiado ninguna región.</p>');
    } else {
      const s = g.squad, ts = s?.normal ? s.liveTeams() : [];
      if (!ts.length) html = `<h4>Escuadras</h4><p>${s?.active ? 'El equipo de la expedición va contigo.' : 'No tienes compañeros. Recluta en el Área o en un refugio.'}</p>`;
      else {
        html = '<h4>Escuadras</h4>' + ts.map((t) => {
          const q = s.teamPos(t), ms = s.teamMembers(t);
          const where = !q ? 'posición desconocida' : q.f !== g.player.floor ? 'en otro nivel' : q.live ? 'en directo' : `última posición: hace ${Math.max(1, Math.round(q.age / 60))} min`;
          const go = q && q.f === g.player.floor ? ` data-go="${q.x.toFixed(1)},${q.y.toFixed(1)}"` : '';
          return `<button type="button"${go}><span><b>${esc(t.name)}</b> · ${esc(s.teamStatus(t).replace(/^.: /, ''))}</span><small>${ms.map((m) => esc(m.name)).join(', ')} · ${where}</small></button>`;
        }).join('');
      }
    }
    if (el._h !== html) { el.innerHTML = html; el._h = html; }
  }

  _goTo(x, y) {
    const v = this.view; if (!v) return;
    v.follow = false; v.cx = x; v.cy = y; v.size = Math.min(v.size, 140);
    this.render();
  }

  /* --- conversión pantalla ↔ mundo --- */
  _scale() { const r = this.cv.getBoundingClientRect(); return { r, k: this.cv.width / r.width }; }
  _toWorld(clientX, clientY) {
    const { r, k } = this._scale(), v = this.view, W = this.cv.width, H = this.cv.height;
    const cell = Math.min(W, H) / v.size;
    const px = (clientX - r.left) * k, py = (clientY - r.top) * k;
    return { x: v.cx + (px - W / 2) / cell, y: v.cy + (py - H / 2) / cell };
  }

  _tool(t) {
    const v = this.view; if (!v) return;
    const p = this.game.player;
    if (t === 'in') { v.size /= 1.6; this.render(); }
    else if (t === 'out') { v.size *= 1.6; this.render(); }
    else if (t === 'center') { v.vf = p.floor; v.cx = p.x; v.cy = p.y; v.follow = true; this._floorBtn(); this.render(); }
    else if (t === 'floor') {
      // EXP-01B §12: ver el otro piso (superficie / bajo tierra) si ya has estado en él
      const other = v.vf === 0 ? 1 : 0, b = this.game.minimap?.bounds?.[other];
      if (!b && other !== p.floor) { this.hint.textContent = other ? 'Aún no has estado bajo tierra' : 'Aún no has estado en la superficie'; return; }
      v.vf = other; v.follow = other === p.floor; this._floorBtn();
      this._tool('fit'); if (other === p.floor) { v.cx = p.x; v.cy = p.y; v.follow = true; this.render(); }
      this.hint.textContent = other === p.floor ? '' : `Viendo ${other ? 'el subsuelo' : 'la superficie'} · «centrar» vuelve a donde estás`;
    }
    else if (t === 'fit' || t === 'all') { v.follow = false; v.size = this._fitSize(); const b = this._bounds(); v.cx = (b.x0 + b.x1) / 2; v.cy = (b.y0 + b.y1) / 2; this.render(); }
    else if (t === 'mark') this._setMode(this.mode === 'mark' ? null : 'mark');
    else if (t === 'regions' || t === 'squads') { this._showSide(this.side === t ? null : t); this.render(); }
    else if (t === 'close') this.game.setMapLive(false);
  }
  _floorBtn() { this.tools?.querySelector('[data-mv="floor"]')?.classList.toggle('on', !!this.view && this.view.vf !== this.game.player.floor); }
  _setMode(m) {
    this.mode = m;
    this.tools?.querySelector('[data-mv="mark"]')?.classList.toggle('on', m === 'mark');
    this.wrap?.classList.toggle('marking', m === 'mark');
    if (this.hint) this.hint.textContent = m === 'mark' ? 'Toca el mapa para poner un marcador · toca uno para quitarlo' : '';
    this.pickEl?.classList.add('hidden');
  }

  /* --- gestos --- */
  _down(e) {
    e.preventDefault();
    this.cv.setPointerCapture?.(e.pointerId);
    // M14: hora del evento (no del manejador): un fotograma largo no convierte un toque en pulsación larga
    this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: e.timeStamp || performance.now() });
    this._startGesture();
  }
  _startGesture() {
    const pts = [...this.ptr.values()];
    if (!pts.length) { this.g0 = null; return; }
    const c = mid(pts), d = pts.length > 1 ? dist(pts[0], pts[1]) : 0;
    this.g0 = { cx: c.x, cy: c.y, d, view: { ...this.view }, n: pts.length, moved: false };
  }
  _move(e) {
    const q = this.ptr.get(e.pointerId); if (!q || !this.g0) return;
    e.preventDefault();
    q.x = e.clientX; q.y = e.clientY;
    const pts = [...this.ptr.values()];
    if (pts.length !== this.g0.n) { this._commit(); this._startGesture(); return; }
    const c = mid(pts), g0 = this.g0;
    let s = 1;
    if (pts.length > 1 && g0.d > 10) s = Math.max(0.25, Math.min(4, dist(pts[0], pts[1]) / g0.d));
    const dx = c.x - g0.cx, dy = c.y - g0.cy;
    if (Math.abs(dx) + Math.abs(dy) > 6 || s !== 1) g0.moved = true;
    // límites de zoom también durante el gesto
    const sz = Math.max(MIN_SIZE, Math.min(this._maxSize(), g0.view.size / s));
    s = g0.view.size / sz;
    g0.s = s; g0.dx = dx; g0.dy = dy; g0.c = c;
    // vista previa: la imagen ya dibujada se mueve con los dedos (alrededor del punto medio inicial)
    const r = this.cv.getBoundingClientRect();
    const ox = g0.cx - r.left, oy = g0.cy - r.top;
    this.cv.style.transformOrigin = `${ox}px ${oy}px`;
    this.cv.style.transform = `translate(${dx}px, ${dy}px) scale(${s})`;
  }
  _commit() {
    const g0 = this.g0; if (!g0 || !g0.moved) return;
    const { r, k } = this._scale(), W = this.cv.width, H = this.cv.height, v0 = g0.view;
    const cell0 = Math.min(W, H) / v0.size;
    const s = g0.s || 1, dx = g0.dx || 0, dy = g0.dy || 0;
    // el punto del mundo que estaba bajo el centro del gesto queda bajo el centro actual
    const px0 = (g0.cx - r.left) * k, py0 = (g0.cy - r.top) * k;
    const wx = v0.cx + (px0 - W / 2) / cell0, wy = v0.cy + (py0 - H / 2) / cell0;
    const size = v0.size / s, cell = Math.min(W, H) / size;
    const px1 = px0 + dx * k, py1 = py0 + dy * k;
    const pan = Math.abs(dx) + Math.abs(dy) > 6;
    this.view = { ...v0, size, cx: wx - (px1 - W / 2) / cell, cy: wy - (py1 - H / 2) / cell, follow: v0.follow && !pan };
    if (this.view.follow) { const p = this.game.player; this.view.cx = p.x; this.view.cy = p.y; }
    this.render();
    g0.moved = false;
  }
  _up(e, cancel) {
    const q = this.ptr.get(e.pointerId);
    this.ptr.delete(e.pointerId);
    if (!q) return;
    const tap = !cancel && this.g0 && !this.g0.moved && this.g0.n === 1 && (e.timeStamp || performance.now()) - q.t0 < 450;
    if (this.g0?.moved) this._commit();
    // M6B-1: elegir un punto para una orden de la escuadra («Investigar un punto»)
    if (tap && this.game?._mapPick) {
      const wpt = this._toWorld(q.x, q.y), fn = this.game._mapPick;
      this.game._mapPick = null; this.hint.textContent = '';
      fn(wpt.x, wpt.y, this.game.player.floor);
    } else if (tap && this.mode === 'mark') this._tapMark(q.x, q.y);
    this._startGesture();
    if (!this.ptr.size) this.cv.style.transform = '';
  }
  _wheel(e) {
    const v = this.view; if (!v) return;
    const before = this._toWorld(e.clientX, e.clientY);
    v.size *= Math.exp(Math.sign(e.deltaY) * 0.18);
    this._clamp();
    if (!v.follow) { const after = this._toWorld(e.clientX, e.clientY); v.cx += before.x - after.x; v.cy += before.y - after.y; }
    clearTimeout(this._wt); this._wt = setTimeout(() => this.render(), 30);
  }

  /* --- marcadores --- */
  _tapMark(x, y) {
    const g = this.game, wpt = this._toWorld(x, y), f = this.view?.vf ?? g.player.floor;   // EXP-01B: se marca en el piso que se ve
    const cell = Math.min(this.cv.width, this.cv.height) / this.view.size;
    const tol = Math.max(1.5, 22 / cell);
    const list = g.markers || (g.markers = []);
    const hit = list.findIndex((m) => m.f === f && Math.hypot(m.x - wpt.x, m.y - wpt.y) < tol);
    if (hit >= 0) { list.splice(hit, 1); g.audio?.click?.(); this.render(); return; }
    // sólo sobre lo que se conoce (no se marca a ciegas lo no descubierto)
    const mm = g.minimap, W = g.world.W, i = Math.floor(wpt.y) * W + Math.floor(wpt.x);
    if (!mm.seen?.[f]?.[i]) { this.hint.textContent = 'Sólo puedes marcar lo que ya has visto'; return; }
    if (list.length >= MAX_MARKERS) { this.hint.textContent = `Máximo ${MAX_MARKERS} marcadores: quita alguno`; return; }
    this.pick = { x: wpt.x, y: wpt.y, f };
    this.pickEl.classList.remove('hidden');
  }
  _place(k) {
    const g = this.game, pk = this.pick;
    this.pickEl.classList.add('hidden');
    this.pick = null;
    if (!k || !pk || !MARKERS[k]) return;
    const list = g.markers || (g.markers = []);
    list.push({ id: `m${Date.now().toString(36)}${list.length}`, f: pk.f, x: Math.round(pk.x * 10) / 10, y: Math.round(pk.y * 10) / 10, k, by: g.coop?.me || undefined });
    g.audio?.click?.();
    g.saveSoon?.();
    this.render();
  }
}

function mid(pts) { let x = 0, y = 0; for (const p of pts) { x += p.x; y += p.y; } return { x: x / pts.length, y: y / pts.length }; }
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
