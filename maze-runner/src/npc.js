/* =============================================================
   Maze Runner Mobile — Teo, el Guardián de la Caja (v12)

   Cada mañana la Caja vuelve a subir y trae a Teo, un veterano que
   lleva provisiones entre el exterior y El Área. Camina hasta la
   fogata y espera allí todo el día. Hablar con él (⚡ USAR cerca):
   · Rumor del día: marca en el mapa una zona donde algo valioso
     espera (un código, una página del diario). Motivo para salir.
   · Encargo del día: explorar un sector, abatir un Griever, cartografiar
     o traerle baterías. Al cumplirlo da recompensa y un recuerdo.
   · Al atardecer recoge sus cosas, avisa y vuelve a bajar en la Caja:
     su marcha es el reloj emocional del día ("vuelve antes de que
     cierren").
   ============================================================= */

import { FL } from './world.js';
import { makeRng } from './rng.js';

export const NPC_NAME = 'Teo';

const GREET = [
  '¿Tú eres el nuevo? Respira. Todos salimos de la Caja igual de perdidos.',
  'Otra mañana. Otra subida. Me alegra verte entero, corredor.',
  'Sobreviviste a la noche. Eso ya te hace diferente a la mitad de los que conocí.',
  'Las puertas se abrieron otra vez. El Laberinto ha cambiado mientras dormías.',
  'Dicen que los muros se mueven. Yo digo que somos nosotros los que no paramos.',
];

const MEMORIES = [
  'Teo baja la voz: «Antes del Área había una ciudad. Recuerdo el ruido… y una mujer de bata blanca diciendo que era por nuestro bien».',
  'Teo mira las paredes: «Las marcas de los sectores no son al azar. Alguien numeró el Laberinto antes de que llegáramos».',
  'Teo aprieta los dientes: «Un Griever no duerme. Se retira. Escuchan, aprenden. Mañana te buscará donde te encontró hoy».',
  'Teo sonríe por primera vez: «El primer corredor que llegó a la salida dejó algo grabado en la piedra: CRUEL miente».',
  'Teo saca una foto rota: «No sé quién es. La traje en el bolsillo el día que subí. Guárdala si quieres… a mí ya me pesa».',
  'Teo señala al cielo: «Esa luna no se mueve, ¿te has dado cuenta? Nada aquí es del todo real».',
];

const TASKS = ['scout', 'hunt', 'map', 'supply'];

export class Npc {
  constructor(world) {
    this.world = world;
    const d = world.decor || {};
    const b = d.box || { x0: world.spawn.x - 2, y0: world.spawn.y - 2, size: 4 };
    this.box = { x: b.x0 + b.size / 2, y: b.y0 + b.size / 2 };
    const cf = d.campfire || { x: this.box.x + 8, y: this.box.y };
    this.spot = { x: cf.x + 2.2, y: cf.y + 0.6 };
    this.rng = makeRng((world.seed ^ 0x7e0) >>> 0);
    this.state = 'away';  // away | rising | walk | idle | leave | sinking
    this.x = this.box.x; this.y = this.box.y; this.floor = FL.SURFACE;
    this.dir = 0; this.rise = -2.4; this.t = 0;
    this.moving = false; this.running = false; this.bob = 0;
    this.day = -1; this.talkedToday = false;
    this.task = null; this.memIdx = 0; this.visits = 0;
    // campos que la animación del personaje espera
    this.weapon = 'fists'; this.atk = null; this.draw = 0; this.dodge = null; this.hitT = 0; this.hasBackpack = true;
  }

  get present() { return this.state !== 'away'; }
  get canTalk() { return this.state === 'idle' || this.state === 'walk'; }

  arrive(game) {
    this.state = 'rising'; this.t = 0; this.rise = -2.4;
    this.x = this.box.x; this.y = this.box.y;
    this.day = game.dayCount; this.talkedToday = false;
    if (!this.task || this.task.done) this.task = this._newTask(game);
    game.audio.rumble(); setTimeout(() => game.audio.clang(), 900);
    const inGlade = game.world.regionAt(FL.SURFACE, game.player.x, game.player.y) === 0 && game.player.floor === FL.SURFACE;
    game.toast(inGlade ? `🔔 La alarma de la Caja… sube alguien. Es ${NPC_NAME}, el Guardián.` : `🔔 A lo lejos suena la alarma de la Caja: ${NPC_NAME} ha llegado al Área con noticias.`, 4.2);
  }

  _newTask(game) {
    const p = game.player, w = game.world;
    let kind = TASKS[this.rng.int(TASKS.length)];
    if (game.dayCount === 0) kind = 'scout';
    if (kind === 'hunt' && game.dayCount < 1) kind = 'map';
    const t = { kind, done: false, claimed: false, base: 0 };
    if (kind === 'scout') {
      // un sector que aún no ha pisado
      const opts = [];
      for (let s = 1; s <= 8; s++) if (!(game.visited?.has(s))) opts.push(s);
      t.sector = opts.length ? opts[this.rng.int(opts.length)] : 1 + this.rng.int(8);
      t.text = `Explora el Sector ${t.sector} y vuelve a contármelo.`;
    } else if (kind === 'hunt') {
      t.base = game.kills; t.text = 'Abate a un Griever. Necesito saber que se les puede plantar cara.';
    } else if (kind === 'map') {
      const cur = Math.round((game.minimap?.percentExplored() ?? 0) * 100);
      t.target = Math.min(95, cur + 8 + this.rng.int(6));
      t.text = `Cartografía el Laberinto hasta el ${t.target}%. Un buen mapa salva vidas.`;
    } else {
      t.text = 'Tráeme 2 baterías. Las linternas del Área se están apagando.';
    }
    t.reward = ['arrows', 'medkit', 'flare', 'food'][this.rng.int(4)];
    void p; void w;
    return t;
  }

  /** ¿Se ha cumplido el encargo? (sin contar entregar baterías) */
  taskMet(game) {
    const t = this.task;
    if (!t || t.done) return false;
    if (t.kind === 'scout') return !!game.visited?.has(t.sector);
    if (t.kind === 'hunt') return game.kills > t.base;
    if (t.kind === 'map') return Math.round((game.minimap?.percentExplored() ?? 0) * 100) >= t.target;
    if (t.kind === 'supply') return (game.player.inv.find((s) => s.type === 'battery')?.n || 0) >= 2;
    return false;
  }

  /** Conversación: devuelve {name, lines[], actions[]} para la interfaz. */
  talk(game) {
    const lines = [];
    const first = !this.talkedToday;
    this.talkedToday = true;
    this.visits++;
    if (first) lines.push(GREET[Math.min(game.dayCount, GREET.length - 1)]);
    const t = this.task;
    if (t && !t.done && this.taskMet(game)) {
      t.done = true;
      if (t.kind === 'supply') {
        const s = game.player.inv.find((x) => x.type === 'battery');
        s.n -= 2; if (s.n <= 0) game.player.inv.splice(game.player.inv.indexOf(s), 1);
      }
      const rw = this._giveReward(game, t.reward);
      lines.push(`«Bien hecho.» ${rw}`);
      const mem = MEMORIES[this.memIdx++ % MEMORIES.length];
      lines.push(mem);
      game.progress?.addDiary('🗣 ' + mem);
      game.progress?.gainXp(40, 'Encargo de Teo cumplido');
      game.audio.code();
    } else if (t && !t.done) {
      lines.push(`Encargo: ${t.text}`);
    } else {
      lines.push('Hoy ya has hecho bastante. Vuelve mañana: siempre hay algo que hacer.');
    }
    // rumor del día: una zona con algo valioso, marcada en el mapa
    if (first) {
      const hint = this._rumor(game);
      if (hint) lines.push(hint);
      if (game.dayCount === 0) lines.push('Un consejo: las chozas guardan equipo. Hay un arco en una de ellas; mantén ⚔ para tensarlo.');
    }
    if (game.isNight || game.cycleT > (game.dayLen || 600) - 120) lines.push('Se hace tarde. Me vuelvo en la Caja. No te quedes fuera cuando cierren.');
    return { name: `${NPC_NAME} · Guardián de la Caja`, lines };
  }

  _giveReward(game, kind) {
    const p = game.player;
    if (kind === 'arrows') { p.arrows = Math.min(40, p.arrows + 8); if (!p.weapons.includes('bow')) { p.weapons.push('bow'); return 'Toma mi arco viejo y 8 flechas.'; } return 'Toma, 8 flechas.'; }
    if (kind === 'flare') { p.flares = Math.min(8, p.flares + 2); return 'Toma 2 bengalas. La luz los confunde.'; }
    if (game.addToBag(kind)) return kind === 'medkit' ? 'Llévate este botiquín.' : 'Llévate esta ración.';
    p.health = Math.min(100, p.health + 30);
    return 'Tienes la mochila llena: te curo yo mismo las heridas.';
  }

  _rumor(game) {
    const p = game.player;
    const want = game.items.filter((it) => !it.taken && (it.type === 'code' || it.type === 'note') && it.floor === FL.SURFACE);
    if (!want.length) return 'No sé de nada más ahí fuera. Lo que queda, lo encontrarás tú.';
    // el más cercano que aún no esté marcado
    want.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
    const it = want.find((x) => !game.hints.some((h) => h.item === x)) || want[0];
    const r = 14;
    const ang = this.rng.range(0, Math.PI * 2), off = this.rng.range(2, 9);
    const hx = it.x + Math.cos(ang) * off, hy = it.y + Math.sin(ang) * off;
    const label = it.type === 'code' ? 'Código CRUEL' : 'Página del diario';
    game.hints.push({ x: hx, y: hy, r, item: it, label });
    const sector = game.world.regionAt(FL.SURFACE, it.x, it.y);
    return `Rumor: un corredor vio ${it.type === 'code' ? 'un brillo azul, como de código CRUEL,' : 'papeles clavados en la piedra'} en el Sector ${sector}. Te lo marco en el mapa (círculo dorado).`;
  }

  update(dt, game) {
    this.t += dt;
    const p = game.player;
    const dusk = !game.isNight && game.cycleT > (game.dayLen || 600) - 95;
    if ((game.isNight || dusk) && (this.state === 'idle' || this.state === 'walk')) {
      this.state = 'leave';
      if (Math.hypot(p.x - this.x, p.y - this.y) < 40) game.toast(`🗣 ${NPC_NAME}: «¡Me vuelvo a la Caja! Entra en el Área antes de que cierren las puertas».`, 4);
    }
    this.moving = false;
    if (this.state === 'rising') {
      this.rise = Math.min(0, -2.4 + this.t * 0.9);
      if (this.rise >= 0) { this.state = 'walk'; }
    } else if (this.state === 'walk' || this.state === 'leave') {
      const tx = this.state === 'walk' ? this.spot.x : this.box.x, ty = this.state === 'walk' ? this.spot.y : this.box.y;
      const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
      if (d < 0.25) {
        if (this.state === 'walk') this.state = 'idle';
        else { this.state = 'sinking'; this.t = 0; game.audio.rumble(); }
      } else {
        const sp = 1.7;
        const step = Math.min(d, sp * dt);
        let nx = this.x + (dx / d) * step, ny = this.y + (dy / d) * step;
        const w = game.world;
        if (w.circleBlocked(FL.SURFACE, nx, ny, 0.3)) { // rodea obstáculos
          const sx = -dy / d, sy = dx / d;
          nx = this.x + sx * step; ny = this.y + sy * step;
          if (w.circleBlocked(FL.SURFACE, nx, ny, 0.3)) { nx = this.x - sx * step; ny = this.y - sy * step; }
          if (w.circleBlocked(FL.SURFACE, nx, ny, 0.3)) { nx = this.x + (dx / d) * step; ny = this.y + (dy / d) * step; } // atraviesa (nunca se atasca)
        }
        this.dir = Math.atan2(ny - this.y, nx - this.x);
        this.x = nx; this.y = ny;
        this.moving = true; this.bob += dt * 7;
      }
    } else if (this.state === 'idle') {
      // mira al jugador si está cerca; si no, a la fogata
      const d = Math.hypot(p.x - this.x, p.y - this.y);
      const tx = d < 12 ? p.x : this.spot.x - 2.2, ty = d < 12 ? p.y : this.spot.y - 0.6;
      const want = Math.atan2(ty - this.y, tx - this.x);
      let dd = want - this.dir; dd = Math.atan2(Math.sin(dd), Math.cos(dd));
      this.dir += dd * Math.min(1, dt * 3);
    } else if (this.state === 'sinking') {
      this.rise = -this.t * 0.9;
      if (this.rise < -2.4) this.state = 'away';
    }
  }
}
