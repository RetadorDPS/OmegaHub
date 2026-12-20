/* =============================================================
   Maze Runner Mobile — Progreso y emoción del corredor (v12)

   El "por qué sigo jugando". Ver DISENO_EMOCIONAL.md. Aquí vive:
   · Objetivo actual, siempre visible y en una frase (nunca perdido).
   · Descubrimientos: primera vez en cada sector, primer Griever
     abatido, primera noche superada… cada uno con su momento (sonido,
     mensaje, entrada en el diario y experiencia).
   · Rango de corredor que sube con lo que haces (no con el tiempo).
   · Resumen al amanecer: "Día N superado" con lo logrado, para
     cerrar el ciclo y provocar el "un día más".
   · Rastro: las últimas posiciones, para el mapa grande.
   ============================================================= */

import { FL } from './world.js';
import { levelFromXp, applyLevel, levelStats, xpForLevel, diffOf } from './rpg.js';

export const RANKS = [
  [0, 'Novato'], [60, 'Corredor'], [160, 'Corredor veterano'], [320, 'Guardián del mapa'], [520, 'Leyenda del Laberinto'],
];

export class Progress {
  constructor(game) {
    this.game = game;
    this.xp = 0; this.rank = 0;
    this.diary = [];
    this.flags = new Set();
    this.trail = [];
    this.trailT = 0;
    this.objective = '';
    this.dayStart = { kills: 0, mapped: 0, codes: 0, notes: 0 };
  }

  get rankName() { return RANKS[this.rank][1]; }

  /** Progreso dentro del nivel actual (0..1) para la barrita de XP. */
  levelProgress() {
    const L = this.game.player?.level || 1;
    const a = xpForLevel(L), b = xpForLevel(L + 1);
    return b > a ? Math.max(0, Math.min(1, (this.xp - a) / (b - a))) : 1;
  }

  addDiary(line) {
    this.diary.push(line);
    const p = this.game.player;
    p.loreLog = p.loreLog || [];
    p.loreLog.push(line);
  }

  gainXp(n, why) {
    n = Math.round(n * diffOf(this.game.difficulty).xp);
    this.xp += n;
    // v15.2: niveles del corredor (vida, resistencia, daño, regeneración)
    const p = this.game.player;
    const L = levelFromXp(this.xp);
    if (p && L > (p.level || 1)) {
      const a = levelStats(p.level || 1), b = levelStats(L);
      applyLevel(p, L);
      p.health = Math.min(p.maxHealth, p.health + (b.maxHealth - a.maxHealth) + p.maxHealth * 0.25);
      // M4.1: la resistencia no se rellena al subir de nivel
      (this.game.audio.levelUp || this.game.audio.win)?.call(this.game.audio);
      this.game.levelUpFx = 1.6;
      // M7B: puntos de habilidad y de atributo (sólo por niveles nuevos: src/classes.js onLevel)
      const pts = this.game.cls?.onLevel(L) || 0;
      this.game.toast(`⬆ NIVEL ${L} — vida ${p.maxHealth} · resistencia ${Math.round(p.maxStamina)} · daño +${Math.round((b.dmg - 1) * 100)} %${pts ? ` · +${pts} punto${pts > 1 ? 's' : ''} de habilidad y de atributo (P)` : ''}`, 4.5);
      this.addDiary(`⬆ Llegaste al nivel ${L}.`);
    }
    let r = this.rank;
    while (r + 1 < RANKS.length && this.xp >= RANKS[r + 1][0]) r++;
    if (r !== this.rank) {
      this.rank = r;
      (this.game.audio.reward || this.game.audio.win)?.call(this.game.audio);
      this.game.toast(`⭐ NUEVO RANGO: ${RANKS[r][1].toUpperCase()}${why ? ' — ' + why : ''}`, 4.5);
      this.addDiary(`⭐ Ascendiste a ${RANKS[r][1]}.`);
    }
  }

  /** Un momento que sólo ocurre una vez. */
  discover(key, msg, xp = 15, diary = true) {
    if (this.flags.has(key)) return false;
    this.flags.add(key);
    this.game.audio.code();
    this.game.events?.emit('world.discovery', { id: key });
    this.game.toast(msg, 3.6);
    if (diary) this.addDiary(msg);
    this.gainXp(xp, '');
    this.game.cls?.onDiscover?.(key);   // M12: algunos descubrimientos dejan un eco (misterios)
    return true;
  }

  onDawn() {
    const g = this.game;
    const mapped = Math.round((g.minimap?.percentExplored() ?? 0) * 100);
    const s = this.dayStart;
    const parts = [];
    if (g.kills > s.kills) parts.push(`☠ ${g.kills - s.kills} Griever${g.kills - s.kills > 1 ? 's' : ''}`);
    if (mapped > s.mapped) parts.push(`🗺 +${mapped - s.mapped}% de mapa`);
    if (g.player.codes > s.codes) parts.push(`🔷 ${g.player.codes - s.codes} código${g.player.codes - s.codes > 1 ? 's' : ''}`);
    if (g.player.notes > s.notes) parts.push(`📖 ${g.player.notes - s.notes} página${g.player.notes - s.notes > 1 ? 's' : ''}`);
    const head = `🌅 DÍA ${g.dayCount} SUPERADO`;
    g.on.summary?.(head, parts.length ? parts.join(' · ') : 'Sobreviviste. Mañana, más lejos.', this.rankName);
    this.addDiary(`${head}${parts.length ? ': ' + parts.join(', ') : ''}.`);
    this.gainXp(30, 'sobreviviste a la noche');
    if (g.dayCount === 1) this.discover('night1', '🌅 Has sobrevivido a tu primera noche en el Laberinto. Pocos lo consiguen.', 25);
    this.dayStart = { kills: g.kills, mapped, codes: g.player.codes, notes: g.player.notes };
  }

  /** Frase del objetivo actual (prioridades: peligro > encargo > meta). */
  _objective() {
    const g = this.game, p = g.player, w = g.world;
    const inGlade = p.floor === FL.SURFACE && w.regionAt(FL.SURFACE, p.x, p.y) === 0;
    const late = !g.isNight && g.cycleT > (g.dayLen || 600) - 95;
    if (g.escape?.active) return ['HUIDA', g.companion?.state === 'down' && g.companion.fl === FL.UNDER ? `${g.companion.name || 'Ilan'} ha caído: levántalo o sigue corriendo` : 'Sigue las luces blancas hasta la salida de CRUEL. No te pares'];
    if (g.siege?.active) return ['ASEDIO', inGlade ? 'Las puertas no se cierran: defiende la fogata con los Primeros hasta el amanecer' : 'El Área está bajo asedio: vuelve con los tuyos'];
    if (g.isNight && !inGlade) return ['SOBREVIVE', 'Es de noche: escóndete, esquiva y aguanta hasta el amanecer'];
    if (late && !inGlade) return ['VUELVE', 'Las puertas se cerrarán pronto: regresa al Área'];
    if (g.isNight) return ['NOCHE', 'El Área es segura. Siéntate con los Primeros junto al fuego y escucha'];
    // V19: la clave es la secuencia de sectores (códigos + noches)
    if (g.seq?.complete()) return ['ESCAPA', `Conoces la secuencia (${g.seq.pretty()}): llévala al panel del Agujero, al final del Acantilado`];
    if (!p.weapons.some((x) => x !== 'fists')) return ['EQUÍPATE', 'Registra las chozas del Área: hay armas y una mochila'];
    const camp = g.camp, teo = camp?.teo;
    if (teo && teo.lastTalkDay !== g.dayCount) return ['TEO', 'Teo, el cartógrafo, te espera en su puesto junto a la fogata'];
    if (camp?.task && !camp.task.done && camp.taskMet(g)) return ['ENCARGO', 'Encargo cumplido: vuelve a hablar con Teo'];
    if (p.coins >= 18 && !p.armor.torso && !p.armor.arms && !p.armor.head) return ['ARMADURA', `Tienes ${p.coins} ⚙: Brann, el herrero de la fogata, forja armaduras`];
    if (camp?.task && !camp.task.done) return ['ENCARGO', camp.task.text];
    if (g.hints.length) return ['RUMOR', `Investiga el círculo dorado del mapa (${g.hints[g.hints.length - 1].label})`];
    return ['EXPLORA', `Descubre la secuencia de sectores (${g.seq?.knownCount() ?? 0}/6): códigos CRUEL y lo que se mueve cada noche`];
  }

  update(dt) {
    const g = this.game, p = g.player, w = g.world;
    // rastro para el mapa grande
    this.trailT -= dt;
    if (this.trailT <= 0) {
      this.trailT = 1.5;
      const last = this.trail[this.trail.length - 1];
      if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 2 || last.f !== p.floor) {
        this.trail.push({ x: p.x, y: p.y, f: p.floor });
        if (this.trail.length > 600) this.trail.shift();
      }
    }
    // descubrimientos por lugar
    if (p.floor === FL.SURFACE) {
      const r = w.regionAt(FL.SURFACE, p.x, p.y);
      if (r >= 1 && r <= 8 && !g.visited.has(r)) {   // M3: las Ruinas Exteriores se descubren aparte (expansion.js)
        g.visited.add(r);
        const lbl = w.regionLabel(p.floor, p.x, p.y);
        this.discover('sec' + r, `🧭 NUEVO SECTOR: ${lbl}${g.visited.size === 1 ? ' — tu primer paso en el Laberinto' : ` (${g.visited.size}/8)`}`, 20);
        if (g.visited.size === 8) this.discover('allsec', '🏆 Has pisado los 8 sectores del Laberinto. Eres un verdadero corredor.', 60);
      }
    } else this.discover('under', '⬇ Los túneles CRUEL… nadie del Área había bajado aquí.', 30);
    // rumores alcanzados
    for (const h of g.hints) {
      if (!h.reached && p.floor === FL.SURFACE && Math.hypot(h.x - p.x, h.y - p.y) < h.r) {
        h.reached = true;
        g.toast(`✨ Estás en la zona del rumor: busca ${h.label === 'Código CRUEL' ? 'un brillo azul' : 'papeles'} cerca`, 3);
      }
    }
    g.hints = g.hints.filter((h) => !h.item.taken);
    // hitos de mapa
    const pct = (g.minimap?.percentExplored() ?? 0) * 100;
    for (const m of [10, 25, 50, 75]) if (pct >= m) this.discover('map' + m, `🗺 Has cartografiado el ${m}% del Laberinto`, 10 + m / 5);
    const [tag, text] = this._objective();
    const html = `<span class="tag">${tag}</span>${text}`;
    if (html !== this.objective) { this.objective = html; if (g.hudEl.objective) g.hudEl.objective.innerHTML = html; }
  }
}
