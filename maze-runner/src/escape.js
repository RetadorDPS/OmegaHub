/* =========================================================
   Maze Runner — V22: la Huida (final jugable).

   Al teclear la secuencia correcta el Agujero de los Griever se abre y
   el corredor cae a los túneles de CRUEL, justo debajo. Desde ahí:
     - una ruta (la más corta por el subsuelo) a una salida lejana,
       marcada con luces de emergencia blancas (escape3d.js);
     - por el Agujero caen Grievers despiertos detrás de ti, en oleadas
       (ESC_WAVES); te huelen: siempre saben dónde estás;
     - CRUEL sella las escotillas y apaga las salas seguras (alarma);
     - Ilan, si te seguía, salta contigo (companion.js);
     - al llegar a la salida: escena final y epílogo (game.win()).
   Si mueres y te reviven, el Agujero sigue abierto: el panel te deja
   volver a saltar.

   No cambia estadísticas: los Grievers son los normales del subsuelo
   (nivel y dificultad de rpg.js). Lo que se puede ajustar es el ritmo
   (ESC_WAVES) y la longitud de la ruta (ESC_MIN/ESC_MAX).
   ========================================================= */
import { FL, DIL, T } from './world.js';
import { Griever } from './entities.js';
import { scaleGriever } from './rpg.js';
import { makeRng } from './rng.js';

export const ESC_MIN = 190, ESC_MAX = 260;   // longitud de la ruta (u)
// t = segundos desde la caída; n = Grievers que caen por el Agujero
export const ESC_WAVES = [{ t: 6, n: 3 }, { t: 24, n: 2 }, { t: 46, n: 2 }];
const ESC_GOAL_R = 2.6;                      // radio de la salida

export class Escape {
  constructor(game) {
    this.game = game;
    this.el = typeof document !== 'undefined' ? document.getElementById('escRun') : null;
    this.arrow = this.el?.querySelector('.dr-arrow');
    this.txt = this.el?.querySelector('.dr-txt');
    this.reset();
  }

  reset() {
    this.active = false; this.done = false;
    this.t = 0; this.wave = 0; this.tries = 0;
    this.start = null; this.goal = null; this.path = null; this.len = 0;
    this.left = 0; this.retT = 0; this.kills0 = 0;
    this.version = (this.version || 0) + 1;   // el render rehace las luces
  }

  /** ¿El Agujero ya se abrió en esta partida (secuencia correcta)? */
  get opened() { return !!this.game.holeOpen; }

  /* ------------------------------------------------ ruta */

  /** Punto de caída bajo el Agujero, salida y ruta (deterministas). */
  plan() {
    const g = this.game, w = g.world;
    const hole = w.cliff?.hole || { x: w.exit.x + DIL / 2, y: w.exit.y + DIL / 2 };
    const LW = w.lw, LH = w.lh, lg = w.lgrid[FL.UNDER];
    const open = (lx, ly) => lx > 0 && ly > 0 && lx < LW - 1 && ly < LH - 1 && lg[ly * LW + lx] !== T.WALL;
    // celda lógica abierta más cercana al Agujero
    let s = null;
    const hx = Math.floor(hole.x / DIL), hy = Math.floor(hole.y / DIL);
    for (let r = 0; r < 12 && !s; r++) {
      for (let dy = -r; dy <= r && !s; dy++) for (let dx = -r; dx <= r && !s; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) === r && open(hx + dx, hy + dy)) s = [hx + dx, hy + dy];
      }
    }
    if (!s) return false;
    // BFS por el subsuelo
    const dist = new Int32Array(LW * LH).fill(-1), par = new Int32Array(LW * LH).fill(-1);
    const q = [s[1] * LW + s[0]]; dist[q[0]] = 0;
    for (let h = 0; h < q.length; h++) {
      const i = q[h], x = i % LW, y = (i / LW) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, j = ny * LW + nx;
        if (!open(nx, ny) || dist[j] >= 0) continue;
        dist[j] = dist[i] + 1; par[j] = i; q.push(j);
      }
    }
    // salida: una celda a ESC_MIN–ESC_MAX de recorrido; mejor un fondo de
    // saco (una puerta al final de un pasillo), lejos del Agujero en línea recta
    const lo = Math.ceil(ESC_MIN / DIL), hi = Math.floor(ESC_MAX / DIL);
    const rng = makeRng(((g.seed || 1) ^ 0xE5CA9E) >>> 0);
    let best = -1, bestS = -1;
    for (const i of q) {
      const d = dist[i];
      if (d < lo || d > hi) continue;
      const x = i % LW, y = (i / LW) | 0;
      if (lg[i] === T.HATCH_UP) continue;
      let n = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (open(x + dx, y + dy)) n++;
      const sc = (n === 1 ? 40 : 0) + Math.hypot(x - s[0], y - s[1]) + rng.next() * 6;
      if (sc > bestS) { bestS = sc; best = i; }
    }
    if (best < 0) {   // subsuelo pequeño: lo más lejos que haya
      best = q[q.length - 1];
    }
    const cells = [];
    for (let i = best; i >= 0; i = par[i]) cells.push(i);
    cells.reverse();
    const C = (l) => l * DIL + DIL / 2;
    this.path = cells.map((i) => ({ x: C(i % LW), y: C((i / LW) | 0) }));
    this.start = { ...this.path[0] };
    this.goal = { ...this.path[this.path.length - 1] };
    this.len = 0;
    for (let k = 1; k < this.path.length; k++) this.len += Math.hypot(this.path[k].x - this.path[k - 1].x, this.path[k].y - this.path[k - 1].y);
    // la dirección hacia la que mira la puerta (al pasillo de llegada)
    const pre = this.path[this.path.length - 2] || this.start;
    this.goal.face = Math.atan2(pre.y - this.goal.y, pre.x - this.goal.x);
    return true;
  }

  /** Distancia que queda por la ruta (desde el punto de ruta más cercano). */
  remaining() {
    const p = this.game.player, P = this.path;
    if (!P) return 0;
    let k = 0, bd = Infinity;
    for (let i = 0; i < P.length; i++) { const d = Math.hypot(P[i].x - p.x, P[i].y - p.y); if (d < bd) { bd = d; k = i; } }
    let L = bd;
    for (let i = k + 1; i < P.length; i++) L += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y);
    this._k = k;
    return L;
  }

  /* ------------------------------------------------ comienzo */

  /** El Agujero se abre (o vuelves a saltar tras revivir). */
  begin() {
    const g = this.game, p = g.player, w = g.world;
    if (this.active || this.done || !w) return false;
    if (!this.plan()) return false;
    g.holeOpen = true;
    this.active = true; this.t = 0; this.wave = 0; this.tries++; this.retT = 0;
    this.kills0 = g.kills || 0;
    this.version++;
    w.escapeAlarm = true;                       // salas seguras apagadas
    // caída por el Agujero
    p.floor = FL.UNDER; p.x = this.start.x; p.y = this.start.y;
    const nx = this.path[1] || this.goal;
    p.dir = Math.atan2(nx.y - p.y, nx.x - p.x); p.pitch = 0;
    p.vx = p.vy = 0; p.fall = null; p.fallY = 0; p.atk = null; p.dodge = null; p.crouch = false;
    p.stamina = p.maxStamina;
    g.camKick = { x: 0, y: 0.05, t: 0.6, roll: 0.02 };
    g.audio?.descend?.(); g.audio?.rumble?.();
    g.doorRun && (g.doorRun.active = false);
    // lo que dormía junto a la ruta sigue dormido: la amenaza viene de atrás
    for (const gr of g.grievers) {
      if (gr.floor !== FL.UNDER || gr.dead || gr.escapee) continue;
      const near = this.path.some((q) => Math.hypot(q.x - gr.x, q.y - gr.y) < 22);
      if (near) gr.sleep();
    }
    // la ruta de emergencia está despejada: sin trampas de los Caídos encima
    const ex = g.explore;
    if (ex?.traps) {
      const n0 = ex.traps.length;
      ex.traps = ex.traps.filter((tr) => tr.floor !== FL.UNDER || !this.path.some((q) => Math.hypot(q.x - tr.x, q.y - tr.y) < 3.2));
      if (ex.traps.length !== n0) ex.version = (ex.version || 0) + 1;
    }
    g.companion?.joinEscape?.(this.start);
    g.toast?.(this.tries > 1
      ? '🕳 Vuelves a saltar al Agujero. Las luces blancas siguen encendidas. ¡CORRE!'
      : '🕳 El Agujero se abre bajo tus pies… Caes a los túneles de CRUEL. Suena una alarma. Sigue las luces blancas: ¡CORRE!', 5);
    g.progress?.addDiary(this.tries > 1 ? '🕳 Volviste a saltar al Agujero.' : '🕳 Saltaste al Agujero de los Griever. Debajo, los túneles de CRUEL y una alarma.');
    g.events?.emit('escape.start', { len: Math.round(this.len), tries: this.tries });
    g.on?.sting?.('');
    return true;
  }

  /** Un Griever cae por el Agujero, detrás de ti. */
  _drop() {
    const g = this.game, w = g.world;
    const s = w.nearestFloor(FL.UNDER, this.start.x + (Math.random() - 0.5) * 2, this.start.y + (Math.random() - 0.5) * 2);
    const gr = new Griever(s.x, s.y, FL.UNDER, g.grievers.length);
    gr.variant = g._pickVariant ? g._pickVariant(w.exitBlock?.sector || 1, FL.UNDER) : 'comun';
    if (gr.variant === 'palido') gr.variant = 'comun';
    gr.wake(s.x, s.y, 110);
    scaleGriever(g, gr);
    gr.escapee = true;
    this._hunt(gr);
    g.grievers.push(gr);
    return gr;
  }

  /** Te huelen: saben dónde estás. */
  _hunt(gr) {
    const p = this.game.player;
    gr.lastX = p.x; gr.lastY = p.y; gr.lastSeenT = this.game.time;
    if (gr.state !== 1) { gr.state = 1; gr.alertTimer = 8; gr.aware = 1; }
  }

  /* ------------------------------------------------ bucle */

  update(dt) {
    const g = this.game, p = g.player;
    if (!this.active || g.state !== 'play') return;
    this.t += dt;
    // oleadas por el Agujero
    while (this.wave < ESC_WAVES.length && this.t >= ESC_WAVES[this.wave].t) {
      const wv = ESC_WAVES[this.wave++];
      for (let k = 0; k < wv.n; k++) this._drop();
      g.audio?.thunder?.();
      g.toast?.(this.wave === 1 ? `☠ Algo cae por el Agujero detrás de ti… ${wv.n} Grievers. ¡No pares!` : `☠ Caen ${wv.n} Grievers más por el Agujero`, 3);
      g.events?.emit('escape.wave', { wave: this.wave, n: wv.n });
    }
    // te huelen
    this.retT -= dt;
    if (this.retT <= 0) {
      this.retT = 1.5;
      for (const gr of g.grievers) if (gr.escapee && !gr.dead && !gr.dormant && gr.floor === FL.UNDER) this._hunt(gr);
    }
    // por si algo te devuelve a la superficie (no debería)
    if (p.floor !== FL.UNDER) return;
    this.left = this.remaining();
    if (Math.hypot(p.x - this.goal.x, p.y - this.goal.y) < ESC_GOAL_R) this.finish();
  }

  /** Has llegado a la salida de CRUEL. */
  finish() {
    const g = this.game;
    if (!this.active) return;
    this.active = false; this.done = true;
    g.world.escapeAlarm = false;
    this.time = this.t;
    this.kills = (g.kills || 0) - this.kills0;
    g.progress?.addDiary(`🚪 Llegaste a la salida de CRUEL en ${Math.round(this.t)} s.`);
    const c = g.companion;
    if (c && c.fl === FL.UNDER && c.state === 'down') g.progress?.addDiary(`✝ ${c.name || 'Ilan'} se quedó caído en los túneles de CRUEL.`);
    g.events?.emit('escape.done', { t: this.t, kills: this.kills });
    // M6B-2: la Huida ya no termina la partida: lleva a la Cámara del Custodio
    // (en cooperativo y en la expedición asistida, el final de siempre)
    if (g.legacy?.available()) g.legacy.enter();
    else g.win();
  }

  /** Muerte durante la huida: el Agujero queda abierto (revive y vuelve). */
  onDeath() {
    const g = this.game;
    if (!this.active) return;
    this.active = false;
    g.world.escapeAlarm = false;
    for (const gr of g.grievers) if (gr.escapee) gr.sleep();
    this.version++;
  }

  /** Grievers que te persiguen (vivos y cerca de la ruta). */
  chasers() {
    let n = 0;
    for (const gr of this.game.grievers) if (gr.escapee && !gr.dead && !gr.dormant) n++;
    return n;
  }

  /* ------------------------------------------------ HUD */

  hud() {
    const el = this.el;
    if (!el) return;
    el.classList.toggle('hidden', !this.active);
    if (!this.active) return;
    const p = this.game.player, P = this.path;
    const m = Math.max(0, Math.round(this.left));
    const n = this.chasers();
    const txt = `🏃 HUIDA · salida de CRUEL a ${m} m${n ? ` · ☠ ${n} detrás` : ''}`;
    if (this.txt && this.txt.textContent !== txt) this.txt.textContent = txt;
    el.classList.toggle('urgent', n > 0);
    if (this.arrow && P) {
      // apunta a un punto de la ruta un poco por delante
      const k = Math.min(P.length - 1, (this._k ?? 0) + 2);
      const q = P[k];
      this.arrow.style.transform = `rotate(${Math.atan2(q.y - p.y, q.x - p.x) - p.dir}rad)`;
    }
  }

  /* ------------------------------------------------ guardado */

  save() { return { active: this.active, done: this.done, t: this.t, wave: this.wave, tries: this.tries, kills0: this.kills0 }; }

  load(d) {
    this.reset();
    if (!d) return;
    this.done = !!d.done; this.tries = d.tries || 0;
    if (d.active && this.plan()) {
      this.active = true; this.t = d.t || 0; this.wave = d.wave || 0; this.kills0 = d.kills0 || 0;
      this.game.world.escapeAlarm = true;
      this.version++;
    }
  }
}
