/* ============================================================
   EXTRA — Panel de diagnóstico compacto (opcional).

   Se activa en Pausa → «📊 Diagnóstico», con ?diag=1 en la dirección
   o con F3 en el ordenador; la elección se recuerda en este dispositivo.
   Apagado no cuesta nada (no hay bucle propio). Encendido: un
   requestAnimationFrame que sólo resta tiempos y un repintado del
   texto dos veces por segundo.

   Qué es MEDIDO y qué es ESTIMADO se dice en el propio panel:
   · FPS y tiempo de fotograma: medidos (intervalo real entre fotogramas).
   · Llamadas de dibujo, triángulos, geometrías y texturas: medidos
     (contadores de three.js del último fotograma; el juego dibuja la
     escena en una sola pasada).
   · Memoria JS: medida sólo donde el navegador la expone
     (performance.memory, Chrome/Android); si no, «no medible».
   · Bloques cargados, criaturas y entidades: recuento real del juego.
   · M6B2: compañeros (escuadra y en el Área), luces dinámicas encendidas
     (bengalas, flechas luminosas, antorchas, linterna, farol), cepos,
     eventos recientes del juego y «Marcar»: guarda una foto de las
     métricas y el informe dice qué cambió desde entonces (antes/después).
   Las caídas de FPS se apuntan solas con su contexto (lugar, enemigos,
   dibujo) y «Copiar informe» lo deja en el portapapeles.
   ============================================================ */

const LS = 'mazerunner.diag';
const CSS = `
#diagPanel{position:fixed;right:8px;top:calc(50% - 40px);z-index:60;width:min(250px,46vw);pointer-events:auto;
  font:10.5px/1.3 ui-monospace,Menlo,Consolas,monospace;color:#e6f2e2;background:rgba(6,10,8,.78);
  border:1px solid rgba(140,200,150,.35);border-radius:7px;padding:5px 7px}
#diagPanel.min #diagBody{display:none}
#diagHead{display:flex;justify-content:space-between;align-items:center;gap:6px;font-weight:bold;cursor:pointer}
#diagHead b{color:#9fe0a8}
#diagPanel pre{margin:3px 0 0;white-space:pre-wrap}
#diagPanel .dg-row{display:flex;gap:4px;margin-top:4px}
#diagPanel button{font:inherit;color:#e6f2e2;background:#1d3324;border:1px solid #3e6a4a;border-radius:4px;padding:3px 6px;cursor:pointer}
#diagPanel .bad{color:#ff8a7a}`;

export class Diag {
  constructor(game) {
    this.game = game;
    this.on = false;
    this.frames = [];          // ms de los últimos fotogramas (≈ 2 s)
    this.sum = 0; this.n = 0;  // para la media desde que se abrió
    this.drops = [];           // caídas de FPS con contexto
    this.events = [];          // últimos avisos del juego (contexto del informe)
    this.gameEvents = [];      // M6B2: últimos eventos del bus del juego
    this.mark = null;          // M6B2: foto de métricas para comparar
    this._bus = null; this._busOff = null;
    this._raf = 0; this._last = 0; this._paint = 0; this._dropCd = 0;
  }

  boot() {
    let want = false;
    try { want = new URLSearchParams(location.search).has('diag') || localStorage.getItem(LS) === '1'; } catch { /* ignorar */ }
    window.addEventListener('keydown', (e) => { if (e.code === 'F3') { e.preventDefault(); this.toggle(); } });
    document.getElementById('btnPauseDiag')?.addEventListener('click', () => this.toggle());
    // contexto: los avisos en pantalla recientes
    const g = this.game, toast = g.toast?.bind(g);
    if (toast) g.toast = (m, d) => { if (this.on) { this.events.push(`${this._clock()} ${String(m).slice(0, 90)}`); if (this.events.length > 12) this.events.shift(); } return toast(m, d); };
    if (want) this.toggle(true);
  }

  toggle(on = !this.on) {
    this.on = on;
    try { localStorage.setItem(LS, on ? '1' : '0'); } catch { /* ignorar */ }
    if (on) this._open(); else this._close();
    const b = document.getElementById('btnPauseDiag'); if (b) b.textContent = on ? '📊 Ocultar diagnóstico' : '📊 Diagnóstico (FPS, memoria, dibujo)';
  }

  _open() {
    if (!document.getElementById('diagCss')) { const s = document.createElement('style'); s.id = 'diagCss'; s.textContent = CSS; document.head.appendChild(s); }
    let el = document.getElementById('diagPanel');
    if (!el) {
      el = document.createElement('div'); el.id = 'diagPanel';
      el.innerHTML = `<div id="diagHead"><b>📊 Diagnóstico</b><span id="diagFps">–</span></div><div id="diagBody"><pre id="diagTxt">…</pre>
        <div class="dg-row"><button id="diagCopy" type="button">Copiar informe</button><button id="diagMark" type="button">Marcar</button><button id="diagReset" type="button">Reiniciar</button><button id="diagX" type="button">✕</button></div><div class="dg-row"><button id="diagRec" type="button">● Grabar sesión</button><button id="diagExport" type="button">Exportar JSON</button></div></div>`;
      document.body.appendChild(el);
      for (const ev of ['pointerdown', 'touchstart', 'mousedown']) el.addEventListener(ev, (e) => e.stopPropagation());
      el.querySelector('#diagHead').addEventListener('click', () => el.classList.toggle('min'));
      el.querySelector('#diagCopy').addEventListener('click', () => this.copy());
      el.querySelector('#diagMark').addEventListener('click', () => this.setMark());
      el.querySelector('#diagReset').addEventListener('click', () => { this.sum = 0; this.n = 0; this.drops = []; this.frames = []; });
      el.querySelector('#diagX').addEventListener('click', () => this.toggle(false));
      el.querySelector('#diagRec').addEventListener('click', (e) => { this.recording = !this.recording; if (this.recording) { this.rec = []; this._recT0 = performance.now(); this._recNext = 0; } e.target.textContent = this.recording ? '■ Parar' : '● Grabar sesión'; this.game.toast?.(this.recording ? '📊 Grabando la sesión (una muestra por segundo)' : `📊 Grabación parada: ${this.rec?.length || 0} muestras`, 2); });
      el.querySelector('#diagExport').addEventListener('click', () => this.exportJson());
    }
    el.classList.remove('hidden'); el.style.display = '';
    this._last = performance.now();
    const loop = (t) => { if (!this.on) return; this._frame(t); this._raf = requestAnimationFrame(loop); };
    cancelAnimationFrame(this._raf); this._raf = requestAnimationFrame(loop);
  }

  _close() {
    cancelAnimationFrame(this._raf);
    const el = document.getElementById('diagPanel'); if (el) el.style.display = 'none';
  }

  _clock() { const t = this.game.time || 0; return `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`; }

  /** Escucha el bus de eventos de la partida actual (cambia al empezar otra). */
  _watchBus() {
    const bus = this.game.events;
    if (bus === this._bus) return;
    this._busOff?.(); this._bus = bus; this._busOff = null;
    if (!bus?.on) return;
    const skip = /^(ui\.|tick|frame)/;
    this._busOff = bus.on('*', (data, type) => {
      if (!this.on || skip.test(type)) return;
      const last = this.gameEvents[this.gameEvents.length - 1];
      if (last && last.type === type && last.at === this._clock()) { last.n++; return; }
      this.gameEvents.push({ at: this._clock(), type, n: 1 });
      if (this.gameEvents.length > 16) this.gameEvents.shift();
    });
  }

  /** Luces dinámicas encendidas ahora (contadas en el renderizador). */
  _lights() {
    const R = this.game.renderer, g = this.game, p = g.player;
    const pool = (R?.flarePool || []).filter((l) => l.intensity > 0).length;
    const fl = g.flares || [];
    const by = { bengala: 0, luz: 0, antorcha: 0 };
    for (const f of fl) { const k = f.kind || 'bengala'; by[k] = (by[k] || 0) + 1; }
    const red = (R?.lampLights || []).filter((l) => l.intensity > 0).length;
    return { pool, poolMax: R?.flarePool?.length ?? 0, by, linterna: !!(R?.flash && R.flash.intensity > 0), farol: !!p?.lampOn, rojas: red };
  }

  setMark() {
    const m = this.metrics();
    this.mark = { at: this._clock(), fps: m.fps, ms: m.ms, calls: m.calls, tris: m.tris, geos: m.geos, tex: m.tex, activas: m.activas, luces: m.luces?.pool ?? 0, lugar: m.lugar };
    this.game.toast?.('📊 Métricas marcadas: el informe comparará con este momento', 2);
    return this.mark;
  }

  /** Diferencias entre la marca y ahora (texto). */
  compare() {
    const a = this.mark; if (!a) return null;
    const b = this.metrics(), d = (x, y, k = 0) => (x == null || y == null ? 'n/d' : `${x.toFixed(k)} → ${y.toFixed(k)} (${y - x >= 0 ? '+' : ''}${(y - x).toFixed(k)})`);
    return [
      `Antes/después (marca ${a.at}, ${a.lugar || '—'} → ahora ${this._clock()}, ${b.lugar || '—'}):`,
      `  FPS ${d(a.fps, b.fps, 1)} · fotograma ${d(a.ms, b.ms, 1)} ms`,
      `  dibujo ${d(a.calls, b.calls)} · triángulos ${d(a.tris, b.tris)}`,
      `  geometrías ${d(a.geos, b.geos)} · texturas ${d(a.tex, b.tex)}`,
      `  criaturas activas ${d(a.activas, b.activas)} · luces ${d(a.luces, b.luces?.pool ?? 0)}`,
    ];
  }

  _frame(t) {
    this._watchBus();
    const dt = t - this._last; this._last = t;
    // EXP-01C §18: grabación de la sesión (una muestra por segundo, hasta 2 h)
    if (this.recording && t - this._recT0 >= this._recNext) {
      this._recNext = (Math.floor((t - this._recT0) / 1000) + 1) * 1000;
      const m = this.metrics();
      if (this.rec.length < 7200) this.rec.push({ s: Math.round((t - this._recT0) / 1000), fps: +m.fps.toFixed(1), ms: +m.ms.toFixed(1), peor: Math.round(m.msWorst), dibujo: m.calls, tri: m.tris, geo: m.geos, tex: m.tex, memMB: m.memMB, px: m.px, perfil: m.perfil, sector: m.sector, texMB: m.surf?.estMB ?? null, estado: this.game.state });
    }
    if (dt <= 0 || dt > 2000) return;              // pestaña oculta / pausa del navegador
    const playing = this.game.state === 'play';
    this.frames.push(dt); if (this.frames.length > 150) this.frames.shift();
    if (playing) { this.sum += dt; this.n++; }
    this._dropCd -= dt;
    // caída: un fotograma de más de 70 ms o un segundo por debajo de 24 FPS
    if (playing && this._dropCd <= 0 && (dt > 70 || (this.frames.length > 60 && this._fps(60) < 24))) {
      this._dropCd = 3000;
      this.drops.push({ at: this._clock(), ms: Math.round(dt), fps: Math.round(this._fps(60)), ...this._ctx() });
      if (this.drops.length > 20) this.drops.shift();
    }
    this._paint -= dt;
    if (this._paint <= 0) { this._paint = 500; this._render(); }
  }

  _fps(k = 60) { const a = this.frames.slice(-k); const s = a.reduce((x, y) => x + y, 0); return s ? 1000 * a.length / s : 0; }

  _ctx() {
    const g = this.game, p = g.player, w = g.world;
    if (!p || !w) return { lugar: '—' };
    const fi = g.renderer?.frameInfo;
    const foes = (g.grievers || []).filter((x) => !x.dead && !x.dormant && x.active && x.floor === p.floor && Math.abs(x.x - p.x) + Math.abs(x.y - p.y) < 60).length;
    return { lugar: w.regionLabel(p.floor, p.x, p.y), x: Math.round(p.x), y: Math.round(p.y), piso: p.floor, enemigos: foes, dibujo: fi?.calls ?? 0, tri: fi?.tris ?? 0 };
  }

  metrics() {
    const g = this.game, p = g.player, w = g.world, R = g.renderer, info = R?.renderer?.info;
    const a = this.frames.slice(-60), worst = a.length ? Math.max(...a) : 0, avgMs = a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
    const m = { fps: this._fps(60), fpsAvg: this.n ? 1000 * this.n / this.sum : 0, ms: avgMs, msWorst: worst };
    if (p && w) {
      const n = w.regionAt(p.floor, p.x, p.y);
      m.lugar = w.regionLabel(p.floor, p.x, p.y);
      m.sector = w.sectorByN?.get(n)?.id || (n <= 8 ? `R1·${n}` : '—');
      m.pos = `${p.x.toFixed(1)}, ${p.y.toFixed(1)} · ${p.floor ? 'subsuelo' : 'superficie'}`;
      const gr = g.grievers || [];
      m.criaturas = gr.filter((x) => !x.dead).length;
      m.activas = gr.filter((x) => !x.dead && !x.dormant && x.active && !x.parked).length;
      m.enemigos = this._ctx().enemigos;
      m.objetos = (g.items || []).filter((it) => !it.taken).length;
      m.equipo = g.squad?.active ? g.squad.members.filter((x) => !x.down).length + '/4' : null;
      if (g.crew) {
        const L = g.crew.list || [];
        m.compas = { escuadra: L.filter((c) => c.state === 'squad').length, caidos: L.filter((c) => c.state === 'down').length, area: L.filter((c) => c.state === 'base').length };
      }
      m.cepos = g.snares ? `${g.snares.armedCount?.() ?? 0} armados / ${g.snares.list?.length ?? 0}` : null;
    }
    const S = R?.stream?.stats || {};
    m.bloques = S.loaded ?? null; m.cola = S.queue ?? null;
    if (info) { const fi = R.frameInfo; m.calls = fi ? fi.calls : info.render.calls; m.tris = fi ? fi.tris : info.render.triangles; m.geos = info.memory.geometries; m.tex = info.memory.textures; }
    m.luces = R ? this._lights() : null;
    const pm = performance.memory;
    m.mem = pm ? `${Math.round(pm.usedJSHeapSize / 1048576)} / ${Math.round(pm.jsHeapSizeLimit / 1048576)} MB` : null;
    m.memMB = pm ? Math.round(pm.usedJSHeapSize / 1048576) : null;
    const cv = R?.renderer?.domElement;
    m.px = cv ? `${cv.width}×${cv.height}` : null;
    m.perfil = R?.profileName || null;
    m.surf = R?.surf?.stats?.() || null;
    m.calidad = R ? `${R.profileName || '?'} · escala ${(R.quality ?? 1).toFixed(2)}${R.renderer ? ` · ${Math.round(R.renderer.getPixelRatio() * 100) / 100}× px` : ''}` : '—';
    return m;
  }

  _render() {
    const el = document.getElementById('diagTxt'); if (!el) return;
    const m = this.metrics(), f = (v, d = 0) => (v == null ? 'n/d' : typeof v === 'number' ? v.toFixed(d) : v);
    const head = document.getElementById('diagFps');
    if (head) { head.textContent = `${f(m.fps)} FPS`; head.className = m.fps < 25 ? 'bad' : ''; }
    el.textContent = [
      `FPS ${f(m.fps)} (media ${f(m.fpsAvg)}) · medido`,
      `fotograma ${f(m.ms, 1)} ms (peor ${f(m.msWorst, 0)})`,
      `${m.lugar || '—'}`,
      `sector ${m.sector || '—'} · ${m.pos || '—'}`,
      `criaturas ${f(m.criaturas)} (activas ${f(m.activas)}, cerca ${f(m.enemigos)})`,
      `objetos ${f(m.objetos)}${m.equipo ? ` · equipo ${m.equipo}` : ''}`,
      m.compas ? `compañeros ${m.compas.escuadra} contigo · ${m.compas.area} en el Área${m.compas.caidos ? ` · ${m.compas.caidos} caídos` : ''}` : 'compañeros —',
      m.luces ? `luces ${m.luces.pool}/${m.luces.poolMax} (beng ${m.luces.by.bengala || 0} · luz ${m.luces.by.luz || 0} · antor ${m.luces.by.antorcha || 0})${m.luces.linterna ? ' · linterna' : ''}${m.luces.farol ? ' · farol' : ''}` : 'luces n/d',
      m.cepos ? `cepos ${m.cepos}` : null,
      `bloques cargados ${f(m.bloques)}${m.cola ? ` (cola ${m.cola})` : ''}`,
      `dibujo ${f(m.calls)} llamadas · ${m.tris != null ? (m.tris / 1000).toFixed(0) + ' k' : 'n/d'} tri`,
      `geometrías ${f(m.geos)} · texturas ${f(m.tex)}`,
      `memoria JS ${m.mem || 'no medible en este navegador'}`,
      `calidad ${m.calidad}`,
      `imagen ${m.px || 'n/d'} px${m.surf ? ` · texturas PBR ${Object.entries(m.surf.loaded).map(([k, v]) => `${v}×${k}`).join(' ') || '—'} (~${m.surf.estMB} MB)` : ''}`,
      this.recording ? `● grabando: ${this.rec.length} s` : null,
      this.drops.length ? `caídas: ${this.drops.length} (última ${this.drops[this.drops.length - 1].at}, ${this.drops[this.drops.length - 1].fps} FPS)` : 'caídas: ninguna',
      this.mark ? `marca ${this.mark.at}: FPS ${this.mark.fps.toFixed(0)} → ${f(m.fps)} · dibujo ${f(this.mark.calls)} → ${f(m.calls)}` : null,
    ].filter((x) => x != null).join('\n');
  }

  report() {
    const m = this.metrics(), g = this.game;
    const lines = [
      `Maze Runner · informe de diagnóstico · ${new Date().toISOString()}`,
      `Versión: ${document.getElementById('verLabel')?.textContent || '?'} · ${navigator.userAgent}`,
      `Pantalla: ${innerWidth}×${innerHeight} · dpr ${devicePixelRatio}`,
      `Partida: día ${(g.dayCount || 0) + 1} · ${g.isNight ? 'noche' : 'día'} · ${g._expRun ? 'expedición asistida' : g.difficulty || '—'}`,
      `Lugar: ${m.lugar || '—'} · sector ${m.sector || '—'} · ${m.pos || '—'}`,
      'MEDIDO:',
      `  FPS ${m.fps.toFixed(1)} · media ${m.fpsAvg.toFixed(1)} · fotograma ${m.ms.toFixed(1)} ms · peor ${m.msWorst.toFixed(0)} ms`,
      `  dibujo ${m.calls ?? 'n/d'} llamadas · ${m.tris ?? 'n/d'} triángulos · geometrías ${m.geos ?? 'n/d'} · texturas ${m.tex ?? 'n/d'}`,
      `  memoria JS ${m.mem || 'no medible en este navegador'}`,
      `  criaturas ${m.criaturas ?? 'n/d'} (activas ${m.activas ?? 'n/d'}, cerca ${m.enemigos ?? 'n/d'}) · objetos ${m.objetos ?? 'n/d'} · bloques ${m.bloques ?? 'n/d'}`,
      `  compañeros: ${m.compas ? `${m.compas.escuadra} contigo, ${m.compas.area} en el Área, ${m.compas.caidos} caídos` : 'sin compañía (expedición o cooperativo)'}`,
      `  luces dinámicas: ${m.luces ? `${m.luces.pool} de ${m.luces.poolMax} del grupo de bengalas encendidas (bengalas ${m.luces.by.bengala || 0}, flechas luminosas ${m.luces.by.luz || 0}, antorchas ${m.luces.by.antorcha || 0}) · linterna ${m.luces.linterna ? 'sí' : 'no'} · farol ${m.luces.farol ? 'sí' : 'no'} · lámparas rojas ${m.luces.rojas}` : 'n/d'}`,
      `  cepos: ${m.cepos || '—'}`,
      `Calidad: ${m.calidad} · límite ${g.fpsCap || 60} FPS${g._trialRun ? ' · partida de ensayo' : ''}`,
      'No medido (el navegador no lo da): temperatura, uso de GPU.',
      ...(this.compare() || ['Antes/después: sin marca (pulsa «Marcar» para comparar)']),
      `Caídas de FPS (${this.drops.length}):`,
      ...this.drops.map((d) => `  ${d.at} · ${d.fps} FPS · fotograma ${d.ms} ms · ${d.lugar} (${d.x}, ${d.y}, ${d.piso ? 'subsuelo' : 'superficie'}) · enemigos ${d.enemigos} · dibujo ${d.dibujo} · ${d.tri} tri`),
      'Eventos recientes del juego:',
      ...(this.gameEvents.length ? this.gameEvents.map((e) => `  ${e.at} ${e.type}${e.n > 1 ? ` ×${e.n}` : ''}`) : ['  (ninguno desde que se abrió el panel)']),
      'Avisos recientes:',
      ...this.events.map((e) => '  ' + e),
    ];
    return lines.join('\n');
  }

  /** EXP-01C §18: descarga la sesión grabada (o el estado actual) como JSON. */
  exportJson() {
    const g = this.game, R = g.renderer;
    const data = {
      juego: 'Maze Runner', fecha: new Date().toISOString(), version: document.getElementById('verLabel')?.textContent || null,
      navegador: navigator.userAgent, pantalla: { w: innerWidth, h: innerHeight, dpr: devicePixelRatio },
      gpu: (() => { try { const gl = R.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : null; } catch { return null; } })(),
      perfil: R?.profileName, perfilDatos: R?.profile, adaptacion: R?.adaptive, perdidasContexto: R?.ctxLosses?.length || 0,
      muestras: this.rec || [], caidas: this.drops, informe: this.report(),
      nota: 'Medido en este aparato. No incluye temperatura ni uso de GPU (el navegador no los da).',
    };
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
      a.download = `maze-rendimiento-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      g.toast?.(`💾 Sesión exportada (${data.muestras.length} muestras)`, 2);
    } catch { this.copy(); }
    return data;
  }

  async copy() {
    const txt = this.report();
    let ok = false;
    try { await navigator.clipboard.writeText(txt); ok = true; } catch { /* sin permiso: alternativa */ }
    if (!ok) {
      const ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
    }
    this.game.toast?.(ok ? '📋 Informe de diagnóstico copiado' : '⚠ No se pudo copiar (el navegador no deja)', 2.2);
    return ok;
  }
}
