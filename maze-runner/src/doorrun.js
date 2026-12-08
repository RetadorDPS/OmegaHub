/* =========================================================
   Maze Runner — V19: la carrera contra las puertas.

   No cambia ningún tiempo: las puertas se cierran cuando siempre (al
   terminar el día, en ~6 s). Sólo hace visible lo que ya pasaba:
     - en el último minuto del día, si estás fuera del Área, una cuenta
       atrás y una flecha que señala el camino (por el laberinto, no en
       línea recta) a la puerta del Área más cercana, con su distancia;
     - mientras las hojas se cierran, «¡SE CIERRAN!»;
     - si cruzas al Área por una puerta que ya se está cerrando,
       «¡POR LOS PELOS!» (logro y diario).
   ========================================================= */
import { FL, DIL } from './world.js';

export const RUN_WARN_S = 60;      // segundos finales con cuenta atrás

export class DoorRun {
  constructor(game) {
    this.game = game;
    this.el = typeof document !== 'undefined' ? document.getElementById('doorRun') : null;
    this.arrow = this.el?.querySelector('.dr-arrow');
    this.txt = this.el?.querySelector('.dr-txt');
    this.reset();
  }

  reset() {
    this.active = false;     // cuenta atrás visible
    this.left = 0;           // s que faltan (negativo: cerrándose)
    this.target = null;      // puerta del Área elegida
    this.path = null; this.pathT = 0; this.pathLen = 0;
    this.lastRegion = null;
    this.closeSounds = 0;
    this.close = 0;          // nº de «¡por los pelos!» en la partida
  }

  /** Puertas que unen el Área con un sector. */
  gladeDoors() {
    const w = this.game.world;
    return w.doors.filter((d) => d.glade);
  }

  update(dt) {
    const g = this.game, p = g.player, w = g.world;
    if (!p || !w) return;
    const region = p.floor === FL.SURFACE ? w.regionAt(FL.SURFACE, p.x, p.y) : -1;
    const DAY = g.dayLen, outside = region > 0 || p.floor === FL.UNDER;
    const left = g.isNight ? -(g.cycleT - DAY) : DAY - g.cycleT;
    const closing = g.isNight && w.doors.some((d) => d.glade && d.target === 0 && d.open > 0.02);
    // sin asedio: la noche del asedio las puertas no se cierran (siege.js)
    const doorsWillClose = !g.siege?.doorsStayOpen && !g.escape?.active;
    this.left = left;
    this.active = doorsWillClose && outside && ((!g.isNight && left <= RUN_WARN_S) || closing);

    // ¡por los pelos!: entras al Área mientras su puerta se está cerrando
    if (this.lastRegion != null && this.lastRegion > 0 && region === 0 && closing) {
      const near = w.doors.find((d) => d.glade && Math.hypot(d.x + DIL / 2 - p.x, d.y + DIL / 2 - p.y) < DIL * 1.6);
      if (near && near.open < 0.95) {
        this.close++;
        g.toast?.('😮 ¡POR LOS PELOS! La puerta se cierra a tu espalda', 3.2);
        g.progress?.discover?.('porlospelos', '😮 Cruzaste la puerta del Área mientras se cerraba. Como en la primera noche de la película… pero tú sí llegaste.', 30);
        g.events?.emit('player.closeCall', { door: near.id });
        g.camKick = { x: 0, y: 0.015, t: 0.35, roll: 0.012 };
      }
    }
    this.lastRegion = region;

    // ruido de piedra a 15 y 5 s: el laberinto avisa también al oído
    if (this.active && !g.isNight) {
      if (left < 15 && this.closeSounds === 0) { this.closeSounds = 1; g.audio?.rumble?.(); }
      else if (left < 5 && this.closeSounds === 1) { this.closeSounds = 2; g.audio?.rumble?.(); }
    } else if (!this.active) this.closeSounds = 0;

    // ruta a la puerta del Área más cercana (por el laberinto)
    if (this.active && p.floor === FL.SURFACE) {
      this.pathT -= dt;
      if (this.pathT <= 0) {
        this.pathT = 1.2;
        let best = null, bestL = Infinity;
        for (const d of this.gladeDoors()) {
          const cx = d.x + DIL / 2, cy = d.y + DIL / 2;
          if (Math.abs(cx - p.x) + Math.abs(cy - p.y) > 900) continue;
          const pts = g.nav?.find(FL.SURFACE, p.x, p.y, cx, cy, { force: true, maxNodes: 3000 });
          if (!pts) continue;
          let L = 0, px = p.x, py = p.y;
          for (const q of pts) { L += Math.hypot(q.x - px, q.y - py); px = q.x; py = q.y; }
          if (L < bestL) { bestL = L; best = { d, pts }; }
        }
        this.target = best?.d || null; this.path = best?.pts || null; this.pathLen = best ? bestL : 0;
      }
    } else { this.path = null; this.target = null; }
  }

  /** Siguiente punto de la ruta (descarta los que ya se han alcanzado). */
  nextPoint() {
    const p = this.game.player, pts = this.path;
    if (!pts || !pts.length) return null;
    while (pts.length > 1 && Math.hypot(pts[0].x - p.x, pts[0].y - p.y) < DIL * 0.6) pts.shift();
    return pts[0];
  }

  hud() {
    const el = this.el;
    if (!el) return;
    el.classList.toggle('hidden', !this.active);
    if (!this.active) return;
    const p = this.game.player;
    const s = Math.max(0, Math.ceil(this.left));
    let txt;
    if (this.left > 0) txt = `🚪 Las puertas se cierran en ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    else txt = '🚪 ¡SE CIERRAN!';
    const q = p.floor === FL.SURFACE ? this.nextPoint() : null;
    if (q && this.pathLen) txt += ` · puerta del Área a ${Math.round(this.pathLen)} m`;
    else if (p.floor === FL.UNDER) txt += ' · sube a la superficie';
    if (this.txt && this.txt.textContent !== txt) this.txt.textContent = txt;
    el.classList.toggle('urgent', this.left < 15);
    if (this.arrow) {
      this.arrow.classList.toggle('hidden', !q);
      if (q) this.arrow.style.transform = `rotate(${Math.atan2(q.y - p.y, q.x - p.x) - p.dir}rad)`;
    }
  }
}
