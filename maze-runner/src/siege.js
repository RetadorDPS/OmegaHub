/* ============================================================
   V19 — El asedio del Área (una noche por partida).

   Como en la película: una noche las puertas del Área no se cierran y
   los Grievers entran. Aquí:
   - Se activa al anochecer, una sola vez: la primera noche con 2 códigos
     CRUEL o más (a partir de la 2.ª noche), o en todo caso la 4.ª noche.
   - Las cuatro puertas del Área se quedan abiertas hasta el amanecer.
   - Tres oleadas (2, 2 y 3, a los 15, 60 y 105 s de noche) de Grievers que YA
     estaban despiertos en la superficie: aparecen fuera de las puertas
     (lejos de tu vista) y van hacia la fogata. No se crean criaturas
     nuevas ni se cambian sus estadísticas.
   - Los Primeros se defienden con lo que tienen: golpean a lo que se les
     acerca y pueden quedar heridos (no mueren: la economía no cambia).
     Ilan sí puede caer.
   - Si sigues vivo al amanecer: experiencia, entrada en el diario y
     descubrimiento. Las puertas vuelven a su ciclo normal.
   ============================================================ */
import { FL, DIL } from './world.js';

const SIEGE_WAVES = [{ t: 15, n: 2 }, { t: 60, n: 2 }, { t: 105, n: 3 }];
const VENDOR_DMG = 6, VENDOR_CD = 1.6;

export class Siege {
  constructor(game) {
    this.game = game;
    this.reset();
  }

  reset() {
    this.active = false; this.done = false; this.t = 0; this.wave = 0; this.night = -1;
    this.list = []; this.retargetT = 0; this.kills = 0;
  }

  get doorsStayOpen() { return this.active; }

  save() { return { done: this.done, active: this.active, t: this.t, wave: this.wave, night: this.night }; }
  load(d) {
    if (!d) return;
    this.done = !!d.done; this.night = d.night ?? -1;
    // una partida guardada en pleno asedio: se reanuda (sin las oleadas ya lanzadas)
    if (d.active && this.game.isNight) { this.active = true; this.t = d.t || 0; this.wave = d.wave || 0; this.kills0 = this.game.kills || 0; }
  }

  shouldStart() {
    const g = this.game;
    if (this.done || this.active || this.game.escape?.active || this.game.holeOpen) return false;
    return ((g.player?.codes || 0) >= 2 && g.dayCount >= 1) || g.dayCount >= 3;
  }

  /** Al anochecer. */
  onNight() {
    if (!this.shouldStart()) return false;
    const g = this.game;
    this.active = true; this.t = 0; this.wave = 0; this.night = g.dayCount; this.list = []; this.kills0 = g.kills || 0;
    for (const d of g.world.doors) if (d.glade) d.target = 1;
    g.audio?.clang?.();
    g.camKick = { x: 0.01, y: 0.03, t: 0.6, roll: 0.02 };
    g.on.shake?.();
    g.toast('☾ Las puertas del Área… NO se cierran. Algo ha bloqueado el mecanismo. Teo: «¡Todos a la fogata! ¡Esta noche entran!»', 6);
    g.progress?.addDiary(`🔥 La noche del día ${g.dayCount + 1} las puertas del Área no se cerraron. Empezó el asedio.`);
    g.events?.emit('siege.start', {});
    for (const v of g.camp?.vendors || []) { v.say = ['¡Coged lo que corte!', '¡Al fuego, juntos!', '¡No os separéis!', '¡Teo, las antorchas!'][v.i % 4]; v.sayT = 4; }
    return true;
  }

  /** Al amanecer. */
  onDawn() {
    if (!this.active) return;
    const g = this.game;
    this.active = false; this.done = true;
    this.kills = Math.max(0, (g.kills || 0) - (this.kills0 ?? g.kills ?? 0));
    for (const v of g.camp?.vendors || []) { v.wounded = false; }
    const alive = g.state === 'play';
    if (alive) {
      g.progress?.gainXp(120, 'sobrevivir al asedio');
      // E2: el asedio cuenta como jefe: reliquia de la dificultad
      if (g.grantRelic?.('corazon')) g.toast?.('🩸 Entre las brasas, un corazón de Acorazado. Sólo vale en Pesadilla.', 3.5);
      g.progress?.discover?.('asedio', '🔥 Sobreviviste a la noche en que el Área dejó de ser segura.', 60);
      const ilan = g.companion;
      const extra = ilan?.dead ? ' Ilan no lo vio amanecer.' : '';
      g.progress?.addDiary(`☀ Amaneció. El Área resistió el asedio (${this.kills} Grievers abatidos junto a la fogata).${extra}`);
      g.toast(`☀ Amanece. Habéis resistido el asedio. Las puertas vuelven a funcionar.${extra}`, 5);
    }
    g.events?.emit('siege.end', { kills: this.kills });
  }

  update(dt) {
    if (!this.active) return;
    const g = this.game, w = g.world;
    this.t += dt;
    // las puertas siguen abiertas aunque el ciclo intente cerrarlas
    for (const d of w.doors) if (d.glade) d.target = 1;

    while (this.wave < SIEGE_WAVES.length && this.t >= SIEGE_WAVES[this.wave].t) this._spawnWave(SIEGE_WAVES[this.wave++].n);

    // los atacantes van hacia la fogata hasta que ven a alguien
    this.retargetT -= dt;
    const fire = g.camp?.fire || w.spawn;
    if (this.retargetT <= 0) {
      this.retargetT = 3;
      this.list = this.list.filter((gr) => !gr.dead && !gr.dormant);
      for (const gr of this.list) {
        if (gr.state === 1) continue;                         // ya caza
        gr.state = 2; gr.lastX = fire.x + (Math.random() - 0.5) * 6; gr.lastY = fire.y + (Math.random() - 0.5) * 6; gr.alertTimer = 0;
      }
    }

    // los Primeros se defienden
    for (const v of g.camp?.vendors || []) {
      v.siegeCd = (v.siegeCd || 0) - dt;
      for (const gr of this.list) {
        if (gr.dead || gr.floor !== FL.SURFACE) continue;
        const d = Math.hypot(gr.x - v.x, gr.y - v.y);
        if (d > 2.4) continue;
        if (v.siegeCd <= 0) {
          v.siegeCd = VENDOR_CD;
          const killed = gr.takeHit(VENDOR_DMG, v.x, v.y, w, 0.3, 0.8);
          g.audio?.hit?.(false, gr.x, gr.y);
          if (killed) {
            g.kills++; g.audio?.gdie?.();
            g.toast(`☠ ${v.def?.name || 'Un Primero'} abate a un Griever junto a la fogata`, 2.4);
          }
        }
        if (d < 1.7 && !v.wounded) {
          v.wounded = true; v.hitT = 0.35; v.say = '¡Me ha dado! ¡Estoy bien, seguid!'; v.sayT = 3;
          g.toast(`🩸 ${v.def?.name || 'Un Primero'} está herido`, 2.2);
        }
        break;
      }
    }
  }

  /** Coloca `n` Grievers ya despiertos fuera de las puertas del Área. */
  _spawnWave(n) {
    const g = this.game, w = g.world, p = g.player;
    const gb = w.blocks.find((b) => b.isGlade);
    const gcx = gb.x0 + gb.w / 2, gcy = gb.y0 + gb.h / 2;
    const doors = w.doors.filter((d) => d.glade);
    const pool = g.grievers.filter((gr) => !gr.dead && !gr.dormant && gr.floor === FL.SURFACE && gr.variant !== 'palido' && gr.state !== 1 && !this.list.includes(gr));
    // los más cercanos al Área primero
    pool.sort((a, b) => Math.hypot(a.x - gcx, a.y - gcy) - Math.hypot(b.x - gcx, b.y - gcy));
    let put = 0;
    for (const gr of pool) {
      if (put >= n) break;
      const d = doors[(this.wave * 3 + put) % doors.length];
      const dx = d.x + DIL / 2 - gcx, dy = d.y + DIL / 2 - gcy, l = Math.hypot(dx, dy) || 1;
      const ox = d.x + DIL / 2 + (dx / l) * 14, oy = d.y + DIL / 2 + (dy / l) * 14;
      const c = w.nearestFloor(FL.SURFACE, ox, oy);
      if (!c || Math.hypot(c.x - p.x, c.y - p.y) < 18) continue;
      gr.x = c.x; gr.y = c.y; gr.target = null; gr.atk = null;
      gr.state = 2; gr.lastX = gcx; gr.lastY = gcy; gr.alertTimer = 0;
      this.list.push(gr);
      put++;
    }
    if (put) {
      g.audio?.creature?.(this.list[this.list.length - 1], 'call', 0.8);
      g.toast(this.wave === 1 ? `📣 Chillidos en las puertas: ${put} Grievers entran en el Área` : `📣 ¡Otra oleada! ${put} más cruzan las puertas`, 3.5);
      g.events?.emit('siege.wave', { wave: this.wave, n: put });
    }
    return put;
  }
}
