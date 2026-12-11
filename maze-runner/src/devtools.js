/* =============================================================
   Herramientas de desarrollo — solo con ?dev=1 en la dirección.
   No se cargan en una partida normal (main.js las importa bajo
   demanda) y no guardan nada propio. OJO: actúan sobre la partida
   real (teletransporte, compuertas), así que el siguiente
   autoguardado guarda ese estado: úsalas en una ranura de pruebas.

   Panel:
     · sector, región, piso y posición actuales
     · carga dinámica: bloques cargados / cola / tiempo de construcción
     · criaturas de la expansión activas / aparcadas
     · teletransporte a cualquier sector (al suelo libre más cercano
       a su centro) o a El Área
     · abrir / cerrar todas las compuertas de la expansión
     · validar el catálogo de sectores
   API de consola: window.__maze.dev
   ============================================================= */

import { validateCatalog } from './sectors.js';
import { catalogText } from './catalog.js';

const css = `
#devPanel{position:fixed;left:8px;top:8px;z-index:99999;max-width:min(360px,92vw);
  font:11px/1.35 ui-monospace,Menlo,Consolas,monospace;color:#d8f5d0;background:rgba(8,14,10,.82);
  border:1px solid #3c6b45;border-radius:6px;padding:6px 8px;pointer-events:auto}
#devPanel.min #devBody{display:none}
#devPanel button,#devPanel select{font:inherit;color:#d8f5d0;background:#1c3122;border:1px solid #3c6b45;
  border-radius:4px;padding:2px 6px;margin:2px 2px 0 0}
#devPanel pre{margin:4px 0;white-space:pre-wrap}
#devHead{display:flex;justify-content:space-between;gap:8px;cursor:pointer;font-weight:bold}`;

export function installDevTools(game) {
  if (document.getElementById('devPanel')) return null;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'devPanel';
  el.innerHTML = `<div id="devHead"><span>DEV · M3</span><span id="devMin">–</span></div>
  <div id="devBody"><pre id="devInfo">…</pre>
  <div><select id="devSec"></select><button id="devGo">Ir</button><button id="devHome">Área</button></div>
  <div><button id="devOpen">Abrir compuertas</button><button id="devClose">Cerrar</button>
  <button id="devVal">Validar catálogo</button><button id="devCat">Catálogo de contenido</button></div><pre id="devOut"></pre></div>`;
  document.body.appendChild(el);
  const $ = (id) => el.querySelector('#' + id);
  $('devHead').addEventListener('click', () => el.classList.toggle('min'));
  // que los toques en el panel no muevan al jugador
  for (const ev of ['pointerdown', 'touchstart', 'mousedown']) el.addEventListener(ev, (e) => e.stopPropagation());

  const dev = {
    /** Celda de suelo libre más cercana al centro del sector. */
    sectorSpot(id) {
      const w = game.world, s = w.sectorById?.get(id);
      if (!s) return null;
      let best = null;
      const r = s.rect;
      for (let y = r.y0; y < r.y0 + r.h; y++) for (let x = r.x0; x < r.x0 + r.w; x++) {
        if (w.grid[s.floor][y * w.W + x] !== 0 || w.circleBlocked(s.floor, x + 0.5, y + 0.5, 0.4)) continue;
        const d = Math.hypot(x - s.center.x, y - s.center.y);
        if (!best || d < best.d) best = { x: x + 0.5, y: y + 0.5, d, floor: s.floor };
      }
      return best;
    },
    teleport(x, y, floor = 0) {
      const p = game.player;
      p.floor = floor; p.x = x; p.y = y;
      p.vx = 0; p.vy = 0;
      return { x, y, floor };
    },
    goSector(id) { const s = dev.sectorSpot(id); return s ? dev.teleport(s.x, s.y, s.floor) : null; },
    goHome() { const sp = game.world.spawn; return dev.teleport(sp.x, sp.y, 0); },
    setAllGates(open) {
      const wx = game.wx, gs = game.world.gates || [];
      let n = 0;
      for (const g of gs) { if (g.kind === 'open' || g.kind === 'oneway') continue; wx?.setGate(g, open ? 1 : 0); n++; } // las de un solo sentido se gobiernan solas
      return n;
    },
    validate() { return validateCatalog(); },
    info() {
      const w = game.world, p = game.player;
      const S = game.renderer?.stream?.stats || {};
      const xs = (game.grievers || []).filter((g) => g.sid);
      const n = w.regionAt(p.floor, p.x, p.y);
      const sec = w.sectorByN?.get(n);
      return {
        lugar: w.regionLabel(p.floor, p.x, p.y), sector: sec?.id || (n <= 8 ? `R1·${n}` : '—'),
        piso: p.floor, x: +p.x.toFixed(1), y: +p.y.toFixed(1), mundo: `${w.W}×${w.H}`,
        bloques: S.loaded ?? 0, cola: S.queue ?? 0, buildMs: +(S.lastMs ?? 0).toFixed(2), buildMax: +(S.buildMax ?? 0).toFixed(1),
        radio: `${S.nearR ?? '-'}/${S.loadR ?? '-'}`,
        criaturas: `${xs.filter((g) => !g.parked && !g.dead).length} activas / ${xs.filter((g) => g.parked).length} aparcadas / ${xs.filter((g) => g.dead).length} caídas`,
        fps: game.fps ?? '(activa el contador de FPS)',
      };
    },
  };

  const sel = $('devSec');
  const fill = () => {
    sel.innerHTML = '';
    for (const s of game.world?.sectors || []) {
      const o = document.createElement('option'); o.value = s.id; o.textContent = `${s.id} · ${s.def?.name || ''}${s.floor ? ' (bajo)' : ''}`;
      sel.appendChild(o);
    }
  };
  fill();
  const out = (v) => { $('devOut').textContent = typeof v === 'string' ? v : JSON.stringify(v, null, 1); };
  $('devGo').addEventListener('click', () => out(dev.goSector(sel.value) || 'sin suelo libre'));
  $('devHome').addEventListener('click', () => out(dev.goHome()));
  $('devOpen').addEventListener('click', () => out(`${dev.setAllGates(true)} compuertas abiertas`));
  $('devClose').addEventListener('click', () => out(`${dev.setAllGates(false)} compuertas cerradas`));
  $('devCat').addEventListener('click', () => out(catalogText()));   // M6B-2 §21: sólo lee tablas
  $('devVal').addEventListener('click', () => { const r = dev.validate(); out(r.length ? r : `catálogo válido (${game.world.sectors?.length ?? 0} sectores generados)`); });

  let lastWorld = game.world;
  const tick = () => {
    if (game.world !== lastWorld) { lastWorld = game.world; fill(); }
    try { $('devInfo').textContent = Object.entries(dev.info()).map(([k, v]) => `${k}: ${v}`).join('\n'); } catch { /* aún sin partida */ }
  };
  setInterval(tick, 250);
  return dev;
}
