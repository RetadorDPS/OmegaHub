/* =============================================================
   Ambiente sonoro por zonas (Misión 1)

   Zonas acústicas: Área (campamento, abierta), corredor de piedra de cada
   sector, túneles del subsuelo, sala segura. Cada zona tiene:
   - camas en bucle con volúmenes que cambian con la hora (día, atardecer,
     noche), la lluvia y la profundidad;
   - sonidos puntuales colocados alrededor del jugador (detrás de muros →
     apagados por la oclusión), con un presupuesto para que no suenen todos
     a la vez y con más amenaza de noche;
   - reverberación/eco propios (engine.setZone).
   El campamento suma el fuego (posicional), los oficios de los Primeros
   (yunque, talla, mortero, mapas) sincronizados con su animación y el
   ganado.
   ============================================================= */

import { FL, BIOME } from '../world.js';
import { BIOME_CATALOG, TILES, TILE } from '../data/biomes.js';
/** EXP-01B: casillas bajo tierra con cama de sonido propia (caverna y Bosque Hundido; no los túneles de CRUEL). */
const underOwn = (t) => t === TILE.CAVERNA || !!TILES[t]?.under;
import { inSafeRoom } from '../entities.js';

const ambRnd = (a, b) => a + Math.random() * (b - a);
const ambPick = (a) => a[(Math.random() * a.length) | 0];

// sonidos puntuales por zona: [id, peso, {día, noche}, distancia]
const AMB_SPOTS = {
  glade: [['nature.bird', 5, [1, 0.1], [12, 40]], ['nature.crow', 1.5, [1, 0.2], [20, 60]], ['nature.birdNight', 2, [0, 1], [15, 40]],
    ['nature.frog', 1.5, [0.2, 1], [10, 30]], ['world.treeCreak', 1, [1, 1], [15, 40]], ['world.distantGrowl', 1.4, [0, 1], [70, 160]]],
  maze: [['world.stonesFall', 2, [1, 1], [12, 40]], ['world.vines', 2, [1, 0.6], [6, 20]], ['world.distantMetal', 1.2, [0.6, 1], [40, 120]],
    ['world.distantGrowl', 2.2, [0.25, 1.6], [40, 130]], ['world.distantUnknown', 0.9, [0.3, 1.2], [60, 160]], ['nature.crow', 1, [1, 0], [20, 60]],
    ['nature.insect', 2, [0.8, 1.2], [3, 10]], ['world.mechanism', 1, [0.6, 1], [20, 60]], ['world.chains', 0.6, [0.5, 1], [30, 80]],
    ['world.drip', 1, [1, 1], [6, 20]]],
  tunnel: [['world.drip', 6, [1, 1], [4, 18]], ['world.stonesFall', 1.5, [1, 1], [10, 30]], ['world.mechanism', 1.5, [1, 1], [15, 40]],
    ['world.distantGrowl', 1.2, [1, 1], [30, 90]], ['world.chains', 1, [1, 1], [15, 50]], ['nature.insect', 1.5, [1, 1], [3, 8]]],
  safe: [['world.drip', 3, [1, 1], [4, 12]]],
};

const THREAT_SPOTS = new Set(['world.distantGrowl', 'world.distantUnknown']);
// cama del laberinto para biomas sin tabla propia: viento suave, sin zumbido
const DEFAULT_BED = { wind: 0.12, gusts: 0.04 };

export class Ambience {
  constructor(engine) {
    this.e = engine;
    this.beds = {};
    this.zone = null;
    this.spotT = 3;
    this.zoneT = 0;
    this.fire = null;
    this.npcT = new Map();
    this.cowT = 8;
    this.loopsT = 0;
  }

  _bed(name) {
    if (!this.beds[name]) this.beds[name] = this.e.loop(name, { gain: 0 });
    return this.beds[name];
  }

  /** Clasifica dónde está el jugador. */
  classify(game) {
    const p = game.player, w = game.world;
    if (!p || !w) return 'glade';
    if (p.floor === FL.UNDER) return inSafeRoom(w, p.floor, p.x, p.y) ? 'safe' : 'tunnel';
    return w.regionAt(p.floor, p.x, p.y) === 0 ? 'glade' : 'maze';
  }

  /** Mezcla de camas por zona/hora/tiempo. g = ganancia objetivo 0..1. */
  _mix(zone, game) {
    const night = game.isNight, dayK = Math.max(0, Math.min(1, ((game.dayFactor ?? 1) - 0.18) / 0.82)); // 1 día … 0 noche
    const dusk = !night && dayK < 0.95;
    const rain = game.rain || 0, under = zone === 'tunnel' || zone === 'safe';
    const biome = game.world?.biomeAt?.(game.player.floor, game.player.x, game.player.y);
    const m = { wind: 0, gusts: 0, drips: 0, drone: 0, birds: 0, crickets: 0, rain: 0, water: 0, rumble: 0, beasts: 0 };
    if (zone === 'glade') {
      m.birds = 0.55 * dayK * (1 - rain * 0.7);
      m.crickets = 0.5 * (1 - dayK);
      m.wind = 0.18 + rain * 0.15;
      m.beasts = night ? 0.22 : 0;
      m.rumble = dusk ? 0.25 * (1 - dayK) : 0;
    } else if (zone === 'maze' || ((zone === 'tunnel' || zone === 'safe') && underOwn(biome))) {
      // M4A: camas del catálogo de biomas (src/data/biomes.js), mezcladas con
      // las de los biomas vecinos y entre día y noche. Antes el laberinto era
      // siempre viento 0,42 + ráfagas 0,15 + zumbido 0,1: una cama grave,
      // constante y demasiado alta (el «sonido diurno desagradable»).
      this._catalogMix(m, game, biome, dayK, under);
      // EXP-01B: la sala segura de una bajada al Bosque Hundido suena a bosque, más en calma
      if (zone === 'safe') { m.beasts *= 0.3; m.rumble *= 0.5; }
      m.birds *= 1 - rain;
      m.wind += rain * 0.08;
      if (!under) {
        m.beasts = Math.max(m.beasts, dusk ? 0.12 : 0);
        m.rumble = Math.max(m.rumble, dusk ? 0.18 : 0);
      }
    } else if (zone === 'tunnel') {
      m.drips = 0.55; m.drone = 0.5; m.water = 0.22; m.wind = 0.08; m.rumble = 0.12;
    } else if (zone === 'safe') {
      m.drips = 0.3; m.drone = 0.25; m.water = 0.1;
    }
    m.rain = under ? rain * 0.12 : rain * 0.85;
    return m;
  }

  /** Suma en m las camas de los biomas que rodean al jugador; deja rate/muffle en this._mod. */
  _catalogMix(m, game, tile, dayK, under) {
    const p = game.player, w = game.world;
    let inf = w.bio?.influence(p.floor, p.x, p.y) || [];
    if (!inf.length) { const B = BIOME_CATALOG[TILES[tile]?.biome]; inf = B ? [{ id: B.id, w: 1 }] : []; }
    let tw = 0;
    const rate = {}, muffle = {};
    for (const { id, w: wt } of inf) {
      const A = BIOME_CATALOG[id]?.audio;
      if (!A) continue;
      const D = A.day || DEFAULT_BED, N = A.night || A.day || DEFAULT_BED;
      for (const k of Object.keys(m)) {
        const v = (D[k] || 0) * dayK + (N[k] || 0) * (1 - dayK);
        if (v) m[k] += v * wt;
      }
      for (const [k, r] of Object.entries(A.rate || {})) rate[k] = (rate[k] ?? 0) + (r - 1) * wt;
      for (const [k, f] of Object.entries(A.muffle || {})) muffle[k] = Math.min(muffle[k] ?? 20000, f + (20000 - f) * (1 - wt));
      tw += wt;
    }
    if (tw > 0) for (const k of Object.keys(m)) m[k] /= tw;
    else Object.assign(m, DEFAULT_BED);
    for (const k of Object.keys(rate)) rate[k] = 1 + rate[k] / Math.max(1, tw);
    this._mod = { rate, muffle };
    this._spotsBiome = inf.length ? inf[0].id : null;
  }

  update(dt, game) {
    const e = this.e;
    if (!e.ready || !game.player) return;
    const p = game.player;
    const zone = this.classify(game);
    if (zone !== this.zone) {
      this.zone = zone;
      e.setZone(zone === 'glade' ? 'open' : zone === 'maze' ? 'corridor' : zone === 'tunnel' ? 'tunnel' : 'safe');
      game.events?.emit('zone.enter', { zone, region: game.world.regionAt(p.floor, p.x, p.y), biome: game.world.biomeAt(p.floor, p.x, p.y) });
    }
    this.zoneT -= dt;
    if (this.zoneT <= 0) {
      this.zoneT = 0.5;
      const m = this._mix(zone, game);
      // v20: el director aparta las camas en los picos (se oye lo importante)
      const duck = 1 - (game.director?.amb.duck || 0);
      const mod = zone === 'maze' || ((zone === 'tunnel' || zone === 'safe') && this._mod && underOwn(game.world.biomeAt(p.floor, p.x, p.y))) ? this._mod : null;
      for (const [k, g] of Object.entries(m)) {
        if (!(g > 0.005 || this.beds[k])) continue;
        const b = this._bed(k);
        if (!b) continue;
        b.setGain(g * (k === 'rain' ? 1 : duck), 3);
        // M4A: tono y filtro de cada bioma (grillos más graves en el pantano, zumbido apagado en las cavernas)
        const r = mod?.rate[k] ?? 1, f = mod?.muffle[k] ?? 20000;
        if (Math.abs((b._r ?? 1) - r) > 0.01) { b.setRate(r); b._r = r; }
        if (Math.abs((b._f ?? 20000) - f) > 50) { b.setMuffle(f); b._f = f; }
      }
    }
    // fuego del campamento: posicional, sólo cerca
    const camp = game.camp;
    if (camp?.fire && p.floor === FL.SURFACE) {
      const d = Math.hypot(p.x - camp.fire.x, p.y - camp.fire.y);
      if (d < 70) {
        if (!this.fire) this.fire = e.loop('fire', { gain: 0.7, x: camp.fire.x, y: camp.fire.y });
      } else if (this.fire) { this.fire.stop(2); this.fire = null; }
    } else if (this.fire) { this.fire.stop(1); this.fire = null; }
    this.loopsT -= dt;
    if (this.loopsT <= 0) { this.loopsT = 0.25; e.updateLoops(); }
    // sonidos puntuales con presupuesto (uno cada pocos segundos)
    this.spotT -= dt;
    if (this.spotT <= 0) {
      const night = game.isNight;
      this.spotT = zone === 'glade' ? ambRnd(3, 8) : zone === 'tunnel' ? ambRnd(2.5, 6) : ambRnd(3.5, 9) * (night ? 0.75 : 1);
      // M4A: en el laberinto y las cavernas, los sonidos puntuales de su bioma
      const B = (zone === 'maze' || zone === 'tunnel' || zone === 'safe') && this._spotsBiome ? BIOME_CATALOG[this._spotsBiome] : null;
      const inCave = (zone === 'tunnel' || zone === 'safe') && underOwn(game.world.biomeAt(p.floor, p.x, p.y));
      const list = (B?.audio?.spots && (zone === 'maze' || inCave) ? B.audio.spots : null) || AMB_SPOTS[zone] || [];
      let tot = 0;
      // v20: los sonidos lejanos inquietantes (rugidos, lo desconocido) los
      // dosifica el director: callados en persecución/alivio/Área de día
      const thr = game.director?.amb.threatSpots ?? 1;
      const w = list.map(([id, wt, dn]) => { const v = wt * (night ? dn[1] : dn[0]) * (THREAT_SPOTS.has(id) ? thr : 1); tot += v; return v; });
      let r = Math.random() * tot;
      for (let i = 0; i < list.length; i++) {
        r -= w[i];
        if (r > 0) continue;
        const [id, , , [d0, d1]] = list[i];
        const a = Math.random() * Math.PI * 2, d = ambRnd(d0, d1);
        e.play(id, { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, z: ambRnd(0.5, 6), floor: p.floor });
        game.events?.emit('amb.spot', { id, zone });
        break;
      }
    }
    if (camp && p.floor === FL.SURFACE && zone === 'glade') this._camp(dt, game);
  }

  /** Oficios de los Primeros: suenan al ritmo de su animación de trabajo. */
  _camp(dt, game) {
    const p = game.player, e = this.e;
    for (const v of game.camp.vendors || []) {
      const d = Math.hypot(v.x - p.x, v.y - p.y);
      if (d > 45) continue;
      let t = this.npcT.get(v) ?? ambRnd(0.5, 2);
      t -= dt;
      if (t <= 0) {
        const prop = v.def?.prop;
        if (v.pose === 'work') {
          const id = prop === 'hammer' ? ambPick(['npc.anvil', 'npc.smith', 'npc.smith']) : prop === 'whittle' ? ambPick(['npc.chop', 'npc.woodcut']) : prop === 'mortar' ? 'npc.pot' : 'npc.page';
          e.play(id, { x: v.x, y: v.y, z: 1, floor: v.floor });
          // golpe de herramienta ≈ ciclo de la animación de trabajo
          t = prop === 'hammer' ? 1.1 : prop === 'whittle' ? ambRnd(1.4, 2.6) : prop === 'mortar' ? ambRnd(1.6, 3) : ambRnd(4, 8);
        } else if (v.moving) {
          e.play('step.grass', { x: v.x, y: v.y, z: 0.1, floor: v.floor, vol: 0.5 });
          t = v.running ? 0.32 : 0.52;
        } else t = ambRnd(1, 3);
      }
      this.npcT.set(v, t);
    }
    // ganado del Área
    this.cowT -= dt;
    const herd = game.renderer?.herd;
    if (this.cowT <= 0 && herd?.animals?.length) {
      this.cowT = ambRnd(14, 34);
      const a = ambPick(herd.animals);
      e.play('cr.vaca.idle', { x: a.x, y: a.y, z: 1.2 });
    }
  }

  stopAll() {
    for (const b of Object.values(this.beds)) b?.stop(1);
    this.beds = {};
    this.fire?.stop(1); this.fire = null;
  }
}

