/* =============================================================
   Indicadores visuales de sonidos importantes (accesibilidad, v19)

   Opción «Indicadores visuales de sonidos importantes» de Ajustes →
   Sonido. Muestra alrededor de la mira una marca orientada hacia la
   fuente de los sonidos que afectan al juego (criaturas que alertan,
   rugen, preparan un ataque o se acercan; muros que se mueven; truenos)
   para que se pueda jugar sin sonido. Lee los eventos del bus
   (creature.vocal, world.doors, world.thunder); no cambia ninguna regla.

   Orientación: ángulo relativo = atan2(dy, dx) − yaw del jugador
   (positivo = a la derecha, igual que el panorama del motor de audio).
   ============================================================= */

const CUE_LEVEL = { alert: 3, roar: 3, chase: 2, growl: 1, windup: 3, attack: 3, spit: 3, slam: 3, step: 0, breath: 0, idle: 0, retreat: 1, death: 1, hurt: 1, recoil: 1 };
const CUE_NAMES = { comun: 'Griever', acechador: 'Acechador', bruto: 'Bruto', escupidor: 'Escupidor', palido: 'Pálido', escarabajo: 'Escarabajo', vaca: '' };

export class SoundCues {
  constructor(game) {
    this.game = game;
    this.cues = [];
    this.root = null;
    const ev = game.events;
    ev.on('creature.vocal', (d) => this.add(d));
    ev.on('world.doors', (d) => this.banner(d.closing ? '⟳ Los muros se cierran' : '⟳ Los muros se mueven'));
    ev.on('world.thunder', () => this.banner('⚡ Trueno'));
  }

  _el() {
    if (this.root) return this.root;
    const r = document.createElement('div');
    r.id = 'soundCues';
    r.setAttribute('aria-live', 'polite');
    document.getElementById('hud')?.appendChild(r);
    return (this.root = r);
  }

  add({ x, y, ev, sp, floor }) {
    const g = this.game, p = g.player;
    if (!g.soundCues || !p || g.state !== 'play') return;
    const lvl = CUE_LEVEL[ev] ?? 1;
    if (lvl <= 0 && !(ev === 'step' && sp !== 'vaca' && Math.hypot(x - p.x, y - p.y) < 14)) return;
    if (sp === 'vaca' || sp === 'escarabajo' && lvl < 3) return;
    const d = Math.hypot(x - p.x, y - p.y);
    if (d > 60 || (floor != null && floor !== p.floor && d > 20)) return;
    const now = performance.now() / 1000;
    // una marca por criatura: se refresca en lugar de apilarse
    const key = `${sp}:${Math.round(x / 4)}:${Math.round(y / 4)}`;
    let c = this.cues.find((q) => q.key === key);
    if (!c) { c = { key, el: null }; this.cues.push(c); }
    Object.assign(c, { x, y, lvl: Math.max(lvl, 1), t: now, life: lvl >= 3 ? 2.2 : 1.4, label: CUE_NAMES[sp] || '', d });
    while (this.cues.length > 6) { const o = this.cues.shift(); o.el?.remove(); }
  }

  banner(text) {
    if (!this.game.soundCues || this.game.state !== 'play') return;
    const r = this._el();
    const b = document.createElement('div');
    b.className = 'sc-banner';
    b.textContent = text;
    r.appendChild(b);
    setTimeout(() => b.remove(), 2600);
  }

  update() {
    const g = this.game, p = g.player;
    if (!this.cues.length) return;
    const now = performance.now() / 1000;
    const r = this._el();
    const M = Math.min(innerWidth, innerHeight), RX = M * 0.42, RY = M * 0.3; // elipse: no tapa al personaje
    for (let i = this.cues.length - 1; i >= 0; i--) {
      const c = this.cues[i];
      const age = now - c.t;
      if (!g.soundCues || age > c.life || !p) { c.el?.remove(); this.cues.splice(i, 1); continue; }
      if (!c.el) { c.el = document.createElement('div'); c.el.className = 'sc-cue'; c.el.innerHTML = '<i></i><span></span>'; r.appendChild(c.el); }
      const rel = Math.atan2(c.y - p.y, c.x - p.x) - (p.dir || 0);
      const sx = Math.sin(rel) * RX, sy = -Math.cos(rel) * RY;
      const near = Math.max(0.35, 1 - c.d / 60);
      c.el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) rotate(${rel.toFixed(3)}rad)`;
      c.el.style.opacity = (Math.min(1, (c.life - age) * 2) * near).toFixed(2);
      c.el.className = 'sc-cue' + (c.lvl >= 3 ? ' hot' : '');
      const s = c.el.lastChild;
      if (s.textContent !== c.label) s.textContent = c.label;
      s.style.transform = `rotate(${(-rel).toFixed(3)}rad)`;
    }
  }
}
