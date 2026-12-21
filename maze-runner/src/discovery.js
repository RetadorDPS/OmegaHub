/* =============================================================
   Misión 4B — Exploración en la partida (ADR-015).

   Usa la capa determinista `world.ex` (src/exploreworld.js) y guarda su
   estado DENTRO del de la expansión (`game.wx.state.ex`), así viaja con la
   misma ranura y nunca toca las del cooperativo:

     found: { id: día }    puntos de interés vistos (para el mapa)
     done:  { id: 1 }      usados para siempre (restos, cofres, secretos…)
     taken: { id: día }    recursos recogidos (vuelven en regenDays)
     sym:   { secreto: [] } piedras de símbolo pulsadas en orden
     haz:   { id: día }    peligros conocidos o ya disparados (losas rotas)
     hint:  { id: 1 }      secretos señalados por un altar
     v: versión de la generación (EXGEN_VERSION)

   · Las recompensas salen de un azar determinista (semilla, id, dificultad):
     recargar una partida o descargar el sector no cambia ni duplica nada.
   · Los peligros avisan, se aprenden y dependen de la dificultad; en Fácil y
     Normal nunca dan el golpe de gracia; en Difícil y Pesadilla no matan de
     un golpe a quien tenga más del 40 % de vida.
   · Sin three.js (la parte visual es src/discovery3d.js).
   ============================================================= */
import { SELLO } from './data/refugios.js';
import { VESTIDO_KINDS, vestidoUsable, vestidoHint, vestidoInteract } from './vestido.js';
const SELLO_GLYPH = SELLO.glyph;
import { rollLoot, rollLootAt } from './loot.js';
import { FL, DIL } from './world.js';
import { makeRng, hashString } from './rng.js';
import { coinGain } from './rules.js';
import { MATS } from './explore.js';
import { ARMOR } from './camp.js';
import { EXGEN_VERSION } from './exploreworld.js';
import { POI_TYPES, RESOURCES, HAZARDS, SECRET_KINDS, BIOME_EXPLORE, CREATURE_RULES, DIFF_EXPLORE, LORE, NIGHTMARE_RELIC, RARITY } from './data/exploration.js';
import { BIOME_CATALOG } from './data/biomes.js';

const USE_R = 2.3;
const SEE_R = 11;

// los recursos se registran en el catálogo de materiales que ya existe
for (const [id, r] of Object.entries(RESOURCES)) if (!MATS[id]) MATS[id] = { name: r.name, icon: r.icon, desc: `${RARITY[r.rarity].name}. ${r.origin}.`, res: true };
if (!MATS[NIGHTMARE_RELIC.id]) MATS[NIGHTMARE_RELIC.id] = { name: NIGHTMARE_RELIC.name, icon: NIGHTMARE_RELIC.icon, desc: NIGHTMARE_RELIC.desc, relic: true };

export const freshEx = () => ({ v: EXGEN_VERSION, found: {}, done: {}, taken: {}, sym: {}, haz: {}, hint: {} });

export class Discovery {
  constructor(game) {
    this.game = game;
    this.t = 0;
    this._hz = new Map();       // estado de los peligros en curso (no se guarda)
    this._slow = 1;
    this.stats = { interactions: 0 };
  }

  get layer() { return this.game.world?.ex || null; }
  get enabled() { return !!this.layer && !!this.game.wx; }
  get diff() { return DIFF_EXPLORE[this.game.difficulty] || DIFF_EXPLORE.normal; }
  /** Estado guardado (dentro de game.wx.state). */
  get st() {
    const wx = this.game.wx;
    if (!wx) return freshEx();
    let s = wx.state.ex;
    if (!s || typeof s !== 'object') s = wx.state.ex = freshEx();
    for (const k of ['found', 'done', 'taken', 'sym', 'haz', 'hint']) if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = {};
    return s;
  }
  get day() { return this.game.dayCount || 0; }

  /* ---------------------------------------------------------- estado */

  /** Tras cargar (o empezar): portones secretos tal como quedaron. */
  applyState() {
    const L = this.layer; if (!L) return;
    const st = this.st, w = this.game.world;
    for (const sec of L.secrets) {
      const g = w.gates[sec.gate];
      if (!g) continue;
      const open = !!st.done[sec.id];
      g.hidden = !open; g.target = g.open = open ? 1 : 0;
    }
    // una partida antigua con el jugador DENTRO de una sala secreta: se abre
    const p = this.game.player;
    const sec = this.secretAt(p.floor, p.x, p.y);
    if (sec && !st.done[sec.id]) this._openSecret(sec, true);
  }

  /** Sala secreta (o su boca) que contiene (x, y), o null. */
  secretAt(f, x, y) {
    const L = this.layer; if (!L) return null;
    const lx = Math.floor(x / DIL), ly = Math.floor(y / DIL);
    for (const s of L.secrets) {
      if (s.floor !== f) continue;
      if (s.door[0] === lx && s.door[1] === ly) return s;
      for (const c of s.cells) if (c[0] === lx && c[1] === ly) return s;
    }
    return null;
  }

  isTaken(p) {
    const d = this.st.taken[p.id];
    return d != null && this.day - d < (p.regenDays || POI_TYPES[p.kind]?.regenDays || 3);
  }

  isOpenSecret(id) { return !!this.st.done[id]; }

  /* ---------------------------------------------------------- interacción */

  _near(r = USE_R) {
    const L = this.layer, p = this.game.player;
    let best = null, bd = r;
    for (const q of L.pois) {
      if (q.floor !== p.floor) continue;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d >= bd) continue;
      if (!this._usable(q)) continue;
      // lo que está dentro de una sala secreta cerrada no se alcanza
      if (q.kind === 'vault' || q.kind === 'cache' || (q.kind === 'documento' && q.secret)) { if (!this.isOpenSecret(q.secret)) continue; }
      bd = d; best = q;
    }
    return best;
  }

  _usable(q) {
    const st = this.st;
    switch (q.kind) {
      case 'resource': case 'rare': return !this.isTaken(q);
      case 'explorer': case 'camp': case 'vault': case 'cache': return !st.done[q.id];
      case 'secret': case 'mystery': case 'blocked': case 'mechanism': case 'symbol': return !st.done[q.secret];
      case 'caido': case 'mochila': case 'mapa': case 'mensaje': case 'tapiada': case 'decor': return vestidoUsable(this, q);   // EXP-01B §5
      default: return true;   // lectura (inscripciones, esqueletos, altar)
    }
  }

  hint() {
    if (!this.enabled) return '';
    const q = this._near(USE_R + 0.5);
    if (!q) return '';
    const st = this.st;
    switch (q.kind) {
      case 'resource': case 'rare': return `Pulsa ⚡ para recoger ${RESOURCES[q.res]?.name.toLowerCase() || 'el recurso'}`;
      case 'explorer': return 'Pulsa ⚡ para registrar los restos del explorador';
      case 'camp': return 'Pulsa ⚡ para registrar el campamento';
      case 'skeleton': return 'Pulsa ⚡ para examinar el esqueleto';
      case 'inscription': return 'Pulsa ⚡ para leer la inscripción';
      case 'altar': return st.done[q.id] ? 'Pulsa ⚡ para mirar el altar' : 'Pulsa ⚡ para dejar una ofrenda (10 ⚙)';
      case 'secret': return q.how === 'piedra' ? 'Pulsa ⚡ para examinar el muro' : SECRET_KINDS[q.how]?.hint || 'Pulsa ⚡ para examinar';
      case 'mechanism': return SECRET_KINDS.piedra.hint;
      case 'symbol': return `Pulsa ⚡ para pulsar la piedra ${LORE.symbols[q.sym]}`;
      case 'mystery': return SECRET_KINDS.combinacion.hint;
      case 'blocked': return SECRET_KINDS.escombro.hint;
      case 'vault': return 'Pulsa ⚡ para abrir el cofre de la cámara';
      case 'cache': return 'Pulsa ⚡ para abrir el alijo';
      case 'documento': return 'Pulsa ⚡ para leer el documento';
      case 'sello': return 'Pulsa ⚡ para examinar el signo del muro';
      case 'cartel': return `Pulsa ⚡ para leer el cartel («${q.label}»)`;
      case 'rastro': return 'Pulsa ⚡ para examinar el rastro';
      default: return VESTIDO_KINDS.includes(q.kind) ? vestidoHint(q) : '';
    }
  }

  interact() {
    if (!this.enabled) return false;
    const q = this._near(USE_R + 0.5);
    if (!q) return false;
    const game = this.game, p = game.player, st = this.st;
    this.stats.interactions++;
    st.found[q.id] = st.found[q.id] ?? this.day;
    switch (q.kind) {
      case 'resource': case 'rare': return this._gather(q);
      case 'explorer': {
        st.done[q.id] = 1;
        game.toast?.(`📜 ${q.text}`, 7);
        game.progress?.addDiary?.(`📜 ${q.text}`);
        this._knowAbout(q);
        this._loot(q, 1, 'Restos del explorador');
        game.progress?.discover('ex_explorer', '📜 Restos de la Expedición de Ivo. No fuiste el primero en cruzar la Brecha.', 25, false);
        return true;
      }
      case 'camp': {
        st.done[q.id] = 1;
        game.toast?.(`⛺ ${q.text}`, 6);
        game.progress?.addDiary?.(`⛺ ${q.text}`);
        this._loot(q, 2, 'Campamento');
        return true;
      }
      case 'skeleton': {
        if (!st.done[q.id]) { st.done[q.id] = 1; game.progress?.gainXp?.(6, 'restos'); this._knowAbout(q); }
        game.toast?.(`💀 ${q.text}`, 5.5);
        return true;
      }
      case 'inscription': {
        if (!st.done[q.id]) { st.done[q.id] = 1; game.progress?.gainXp?.(8, 'inscripción'); game.progress?.addDiary?.(`ᚱ ${q.text}`); }
        game.toast?.(`ᚱ ${q.text}`, 7);
        game.progress?.discover('ex_insc', 'ᚱ Las inscripciones de los Primeros. Alguien levantó estos muros antes que CRUEL.', 20, false);
        return true;
      }
      case 'altar': return this._altar(q);
      // EXP-01B §8: la Vigilia. Sólo se lee: cada pieza deja una pregunta
      case 'documento': case 'sello': case 'cartel': case 'rastro': {
        const ico = { documento: '✉', sello: SELLO_GLYPH, cartel: '⇨', rastro: '👣' }[q.kind];
        if (!st.done[q.id]) {
          st.done[q.id] = 1;
          game.progress?.gainXp?.(q.kind === 'documento' ? 10 : 4, q.kind);
          if (q.kind === 'documento' || q.kind === 'sello') game.progress?.addDiary?.(`${ico} ${q.text}`);
        }
        game.toast?.(`${ico} ${q.text}`, q.kind === 'documento' ? 8 : 6);
        if (q.kind === 'sello') game.progress?.discover?.('vigilia_sello', `${SELLO_GLYPH} El Sello: alguien lo pintó en cada paso hacia abajo.`, 15, false);
        if (q.kind === 'documento') game.progress?.discover?.('vigilia_doc', '✉ Papeles de la Vigilia. Bajaron, volvieron y no quisieron que nadie más bajara.', 20, false);
        return true;
      }
      case 'secret': {
        const sec = this._sec(q.secret);
        if (!sec) return false;
        if (q.how === 'piedra') { game.toast?.('🧱 El muro suena hueco… pero no cede. Algo lo mantiene cerrado desde otro sitio.', 3.6); this._mark(q); return true; }
        this._openSecret(sec);
        return true;
      }
      case 'mechanism': {
        const sec = this._sec(q.secret);
        if (!sec || st.done[sec.id]) return false;
        game.audio?.clank?.();
        game.toast?.(`⚙ ${SECRET_KINDS.piedra.text}`, 3.4);
        this._openSecret(sec, false, true);
        return true;
      }
      case 'symbol': return this._symbol(q);
      case 'mystery': {
        const sec = this._sec(q.secret);
        const n = (st.sym[q.secret] || []).length;
        game.toast?.(`◈ Una puerta de piedra sin tirador, con tres huecos en forma de signo${n ? ` (${n} encendido${n > 1 ? 's' : ''})` : ''}. Cerca hay piedras con símbolos… y alguien dejó escrito el orden.`, 4.5);
        this._mark(q); void sec;
        return true;
      }
      case 'blocked': {
        const sec = this._sec(q.secret);
        if (!sec) return false;
        const need = q.req?.level || 2;
        if ((p.level || 1) < need) { game.toast?.(`▦ Escombros pesados tapan un pasadizo; se nota la corriente de aire. Hace falta más fuerza para moverlos (nivel ${need}; tienes ${p.level || 1}).`, 4); this._mark(q); return true; }
        game.audio?.rumble?.();
        game.toast?.(`▦ ${SECRET_KINDS.escombro.text}`, 3.4);
        this._openSecret(sec, false, true);
        return true;
      }
      case 'vault': case 'cache': return this._openTreasure(q);
      // EXP-01B §5: caídos, mochilas, mapas, mensajes, puertas tapiadas y restos de pelea
      case 'caido': case 'mochila': case 'mapa': case 'mensaje': case 'tapiada': case 'decor': return vestidoInteract(this, q, coinGain);
      default: return false;
    }
  }

  _sec(id) { return this.layer?.secrets.find((s) => s.id === id) || null; }
  _mark(q) { const st = this.st; st.found[q.id] = st.found[q.id] ?? this.day; }

  /** Lo que una nota o un esqueleto cuenta de un peligro cercano: queda en el mapa. */
  _knowAbout(q) {
    if (!q.about) return;
    const h = this.layer.hazards.find((x) => x.id === q.about);
    if (h) { this.st.haz[h.id] = this.st.haz[h.id] ?? -1; this.game.toast?.(`⚠ ${HAZARDS[h.kind].tip}`, 3.6); }
  }

  _openSecret(sec, silent = false, fromMech = false) {
    const game = this.game, st = this.st, w = game.world;
    const g = w.gates[sec.gate];
    if (!g) return;
    st.done[sec.id] = 1;
    g.hidden = false;
    // el portón se abre como los de la M3 (y se cuenta al grupo en cooperativo)
    if (game.wx) game.wx.setGate(g, 1); else g.target = 1;
    for (const q of this.layer.pois) if (q.secret === sec.id && ['secret', 'mystery', 'blocked', 'mechanism', 'symbol'].includes(q.kind)) this._mark(q);
    if (silent) return;
    game.audio?.door?.(false);
    game.audio?.rumble?.();
    if (!fromMech) game.toast?.(`🕳 ${SECRET_KINDS[sec.kind]?.text || 'El muro cede.'}`, 3.6);
    game.progress?.discover('ex_secret_' + sec.id, '🕳 Has encontrado una sala secreta.', 35);
    game.progress?.discover('ex_secret1', '🕳 Tu primera sala secreta de las Ruinas Exteriores. Hay más: busca piedras distintas, grietas que silban y corrientes de aire.', 15, false);
  }

  /** Otro corredor del grupo abrió una sala secreta (cooperativo). */
  remoteSecret(g) {
    const sec = this.layer?.secrets.find((x) => this.game.world.gates[x.gate] === g);
    if (!sec) return;
    this.st.done[sec.id] = 1; g.hidden = false;
    for (const q of this.layer.pois) if (q.secret === sec.id && ['secret', 'mystery', 'blocked', 'mechanism', 'symbol'].includes(q.kind)) this._mark(q);
  }

  _symbol(q) {
    const game = this.game, st = this.st, sec = this._sec(q.secret);
    if (!sec?.order || st.done[sec.id]) return false;
    const seq = st.sym[sec.id] = (st.sym[sec.id] || []).slice();
    if (seq.includes(q.sym)) { game.toast?.(`${LORE.symbols[q.sym]} Esta piedra ya está hundida.`, 1.8); return true; }
    seq.push(q.sym);
    const ok = seq.every((s, i) => sec.order[i] === s);
    if (!ok) {
      st.sym[sec.id] = [];
      game.audio?.clank?.();
      game.toast?.(`${LORE.symbols[q.sym]} Las piedras vuelven a su sitio con un golpe seco. No era ese orden.`, 2.8);
      return true;
    }
    game.audio?.click?.();
    if (seq.length === sec.order.length) {
      game.toast?.(`◈ ${SECRET_KINDS.combinacion.text}`, 3.6);
      this._openSecret(sec, false, true);
    } else game.toast?.(`${LORE.symbols[q.sym]} La piedra se hunde y se queda abajo (${seq.length}/3).`, 2.2);
    return true;
  }

  _altar(q) {
    const game = this.game, p = game.player, st = this.st;
    if (st.done[q.id]) { game.toast?.(`⛩ ${q.text}`, 4); return true; }
    if ((p.coins || 0) < 10) { game.toast?.(`⛩ ${q.text} (Hace falta una ofrenda de 10 ⚙.)`, 4.5); return true; }
    p.coins -= 10;
    st.done[q.id] = 1;
    // la ofrenda señala en el mapa una sala secreta aún cerrada (de este sector o del más cercano)
    const L = this.layer;
    const shut = L.secrets.filter((s) => !st.done[s.id] && !st.hint[s.id]);
    shut.sort((a, b) => (a.sid === q.sid ? 0 : 1) - (b.sid === q.sid ? 0 : 1) || Math.hypot(a.outer[0] - q.x, a.outer[1] - q.y) - Math.hypot(b.outer[0] - q.x, b.outer[1] - q.y));
    const s = shut[0];
    if (s) { st.hint[s.id] = 1; game.toast?.('⛩ Dejas las piezas en el cuenco. Al apagarse el eco, sabes dónde mirar: un muro de este lugar esconde algo (marcado en el mapa).', 5); }
    else game.toast?.('⛩ Dejas las piezas en el cuenco. No pasa nada… o ya lo has encontrado todo.', 4);
    game.audio?.coin?.();
    return true;
  }

  _rng(q, salt = '') {
    const g = this.game;
    return makeRng((hashString(`${g.world.seed}:${g.difficulty}:${q.id}:${salt}`) ^ 0x2545f491) >>> 0);
  }

  _gather(q) {
    const game = this.game, p = game.player, st = this.st, R = RESOURCES[q.res];
    if (!R || this.isTaken(q)) return false;
    // un recurso raro con su guardián despierto cerca no se recoge sin pelear
    const guard = game.grievers.find((g) => g.guards === q.id && g.active && !g.dead && Math.hypot(g.x - q.x, g.y - q.y) < 9);
    if (guard && q.kind === 'rare') { game.toast?.('⚠ Algo vigila este lugar. Ahora no.', 2.4); return true; }
    st.taken[q.id] = this.day;
    const rng = this._rng(q, 'g' + this.day);
    let n = Math.max(1, Math.round((q.amount || 1) * this.diff.loot + (rng.next() < 0.3 ? 1 : 0) * (R.rarity === 'comun' ? 1 : 0)));
    p.mats[q.res] = (p.mats[q.res] || 0) + n;
    game.audio?.resource?.();
    game.toast?.(`${R.icon} +${n} ${R.name}${q.kind === 'rare' ? ' · RARO' : ''} (vuelve a crecer en unos días)`, 2.4);
    game.progress?.gainXp?.(q.kind === 'rare' ? 18 : 3, 'recolección');
    if (q.kind === 'rare') game.progress?.discover('ex_rare_' + q.res, `✧ ${R.name}: ${R.origin}.`, 25);
    else game.progress?.discover('ex_res1', `${R.icon} Recursos del exterior: se guardan con tus materiales. Brann los compra y algunos se usan desde la mochila.`, 10, false);
    return true;
  }

  /** Botín determinista de restos y campamentos. */
  _loot(q, tier, label) {
    const game = this.game, p = game.player, rng = this._rng(q, 'loot');
    const E = BIOME_EXPLORE[q.biome] || BIOME_EXPLORE.ruinas, got = [];
    const add = (k, n) => { if (n > 0) { p.mats[k] = (p.mats[k] || 0) + n; got.push(`${MATS[k]?.icon || RESOURCES[k]?.icon || ''}${n}`); } };
    const pick = () => E.resources[rng.int(E.resources.length)][0];
    add(pick(), tier + rng.int(2));
    const coins = coinGain(game, 4 * tier + rng.int(6));
    p.coins = (p.coins || 0) + coins; got.push(`⚙${coins}`);
    if (rng.next() < 0.45 && game.addToBag('medkit')) got.push('✚');
    if (rng.next() < 0.5 && game.addToBag('food')) got.push('●');
    game.audio?.resource?.();
    game.toast?.(`🎒 ${label}: ${got.join(' · ')}`, 3);
    game.progress?.gainXp?.(8 + tier * 4, label);
  }

  /** Cámara del tesoro o alijo: recompensas por dificultad, deterministas y una sola vez. */
  _openTreasure(q) {
    const game = this.game, p = game.player, st = this.st, D = this.diff;
    if (st.done[q.id] || !this.isOpenSecret(q.secret)) return false;
    // el guardián de la cámara tiene que estar abatido o lejos
    const guard = game.grievers.find((g) => g.guards === q.id && g.active && !g.dead && Math.hypot(g.x - q.x, g.y - q.y) < 10);
    if (guard) { game.toast?.('⚠ El guardián de la cámara sigue aquí.', 2.4); return true; }
    st.done[q.id] = 1;
    const rng = this._rng(q, 'treasure'), E = BIOME_EXPLORE[q.biome] || BIOME_EXPLORE.ruinas, got = [];
    const add = (k, n) => { n = Math.max(0, Math.round(n)); if (n > 0) { p.mats[k] = (p.mats[k] || 0) + n; got.push(`${MATS[k]?.icon || RESOURCES[k]?.icon || ''}${n}`); } };
    const vault = q.kind === 'vault', tier = q.tier || 1;
    for (let k = 0; k < (vault ? 3 : 2); k++) add(E.resources[rng.int(E.resources.length)][0], (1 + tier + rng.int(2)) * D.loot);
    if (E.rare && rng.next() < (vault ? D.rareChance : D.rareChance * 0.4)) add(E.rare, 1);
    if (vault) { add('hierro', tier); if (tier >= 2) add('circuito', 1); if (tier >= 3) add('aguijon', 1); }
    const coins = coinGain(game, (vault ? 18 : 8) * tier + rng.int(10));
    p.coins = (p.coins || 0) + coins; got.push(`⚙${coins}`);
    if (game.addToBag('medkit')) got.push('✚');
    if (vault && p.weapons?.includes('bow')) { const n = 5 + rng.int(5); p.arrows = Math.min(60, (p.arrows || 0) + n); got.push(`➶${n}`); }
    // M6A: equipo con rareza (src/loot.js): la cámara siempre da una pieza
    // (o el arma única de su bioma); el alijo, a veces
    let gear = null;
    const gt = rollLootAt(game, vault ? 'vault' : 'cache', q.floor, q.x, q.y, { bonus: vault ? 1 : 0, biome: q.biome, force: vault, rng });   // M6B-2: etapa territorial
    if (gt) { gear = { name: gt }; got.push(`🗡 ${gt}`); }
    // Pesadilla: la reliquia exclusiva (sólo existe en Pesadilla: ver variants.sanitizeGear)
    if (vault && D.relic && rng.next() < 0.6) add(D.relic, 1);
    game.audio?.pickup?.(); game.audio?.coin?.();
    game.toast?.(`${vault ? '✦ CÁMARA DEL TESORO' : '▪ Alijo'}: ${got.join(' · ')}`, 4.5);
    game.progress?.gainXp?.(vault ? 40 + tier * 10 : 15, vault ? 'cámara del tesoro' : 'alijo');
    if (vault) game.progress?.discover('ex_vault1', '✦ Una cámara del tesoro. Lo que guardaban los Primeros sigue aquí… casi todo.', 30);
    if (gear) game.progress?.addDiary?.(`✦ En una cámara del tesoro: ${gear.name}.`);
    return true;
  }

  /* ---------------------------------------------------------- bucle */

  update(dt) {
    if (!this.enabled) return;
    const game = this.game, p = game.player, L = this.layer, st = this.st;
    if (game.state !== 'play') return;
    this._hazards(dt);
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.4;
    // vistos (para el mapa): sólo lo que no es secreto
    for (const q of L.pois) {
      if (q.floor !== p.floor || st.found[q.id] != null) continue;
      if (POI_TYPES[q.kind]?.mapWhen !== 'seen') continue;
      if ((q.kind === 'vault' || q.kind === 'cache') && !this.isOpenSecret(q.secret)) continue;
      if (Math.hypot(q.x - p.x, q.y - p.y) < SEE_R && game.world.hasLineOfSight(p.floor, p.x, p.y, q.x, q.y, SEE_R)) st.found[q.id] = this.day;
    }
    this._creatures();
    this._cues();
  }

  /** Pistas de oído: la grieta silba, el agua burbujea, las hojas se mueven con la corriente. */
  _cues() {
    const game = this.game, a = game.audio, p = game.player, st = this.st;
    if (!a?.noise || !a.tone) return;
    this._cueT = (this._cueT || 0) - 0.4;
    if (this._cueT > 0) return;
    let best = null, bd = 7.5;
    for (const q of this.layer.pois) {
      if (q.kind !== 'secret' && q.kind !== 'blocked' || q.floor !== p.floor || st.done[q.secret]) continue;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < bd) { bd = d; best = q; }
    }
    if (!best) return;
    const v = Math.max(0, 1 - bd / 7.5);
    this._cueT = 2.6 + (hashString(best.id + this.t.toFixed(1)) % 100) / 60;
    switch (best.how) {
      case 'grieta': a.noise(1.4, 1900, 0.03 * v, 7, 2300); break;                      // silbido de aire
      case 'agua': for (let k = 0; k < 3; k++) a.tone(260 + k * 90, 0.07, 'sine', 0.035 * v, 520 + k * 60, k * 0.18); break;   // burbujas
      case 'vegetacion': a.noise(0.7, 3200, 0.02 * v, 1, 2400); break;                  // hojas con corriente
      case 'escombro': a.noise(1.6, 520, 0.03 * v, 2, 700); break;                      // corriente tras los cascotes
      default: break;
    }
  }

  /** Factor de velocidad del jugador por los peligros (lo usa player.js). */
  slowAt() { return this._slow; }

  _hazards(dt) {
    const game = this.game, p = game.player, L = this.layer, D = this.diff, st = this.st;
    let slow = 1;
    this.gasVis = 0;
    const moving = p.moving, running = p.running || p.sprinting;
    for (const h of L.hazards) {
      if (h.floor !== p.floor) continue;
      const d = Math.hypot(h.x - p.x, h.y - p.y);
      const S = this._hz.get(h.id) || { t: 0, cd: 0, warn: -1 };
      if (S.cd > 0) S.cd -= dt;
      const H = HAZARDS[h.kind], E = H.effect;
      const inside = d < h.r && p.health > 0;
      if (inside && st.haz[h.id] == null && H.visible) { st.haz[h.id] = this.day; game.toast?.(`⚠ ${H.name}: ${H.tip}`, 3.4); }
      switch (h.kind) {
        case 'fango':
          if (inside) { slow = Math.min(slow, E.slow); p.stamina = Math.max(0, p.stamina - E.stamina * dt); }
          break;
        case 'gas':
          if (inside) { this.gasVis = Math.max(this.gasVis, E.vis * (1 - d / h.r)); S.t += dt; if (S.t >= 0.5) { S.t = 0; this._hurt(E.dps * 0.5 * (running ? 0.6 : 1), h, false); } }
          break;
        case 'zarzas':
          if (inside) { slow = Math.min(slow, E.slow); if (moving) { S.t += dt; if (S.t >= 0.5) { S.t = 0; this._hurt(E.dpsMove * 0.5 * (p.crouch ? 0.35 : 1), h, false, true); } } }
          break;
        case 'derrumbe': {
          // aviso: cae polvo; luego, piedras donde estaba el aviso
          if (S.warn < 0 && S.cd <= 0 && inside) { S.warn = 0; this._emit('hazard.warn', h); game.audio?.rumble?.(); }
          if (S.warn >= 0) {
            S.warn += dt;
            if (S.warn >= E.warn * D.warn) {
              S.warn = -1; S.cd = E.rearm;
              this._emit('hazard.fire', h);
              game.audio?.thunk?.(h.x, h.y, 'stone');
              if (d < h.r * 0.85) { this._hurt(E.hit, h, true); game.toast?.('🪨 ¡Piedras del techo!', 1.8); }
              if (st.haz[h.id] == null || st.haz[h.id] < 0) st.haz[h.id] = this.day;
            }
          }
          break;
        }
        case 'losas':
          if (inside && running && !st.done[h.id] && d < h.r * 0.8) {
            st.done[h.id] = 1; st.haz[h.id] = this.day;
            this._emit('hazard.fire', h);
            game.audio?.pitFall?.();
            this._hurt(E.hit, h, true);
            p.stuckT = Math.max(p.stuckT || 0, E.stun);
            game.toast?.('🕳 ¡Las losas ceden bajo tus pies! Corriendo no se ven.', 2.4);
          }
          break;
        case 'resbalon':
          if (inside && p.sprinting && S.cd <= 0) {
            S.t += dt;
            if (S.t > E.slipRun) { S.t = 0; S.cd = 4; p.stuckT = Math.max(p.stuckT || 0, 0.6); p.stamina = Math.max(0, p.stamina - 12); this._emit('hazard.fire', h); game.toast?.('💦 Resbalas en la roca mojada.', 1.6); if (st.haz[h.id] == null) st.haz[h.id] = this.day; }
          } else if (!inside) S.t = 0;
          break;
        case 'saeteras':
          if (S.warn < 0 && S.cd <= 0 && d < h.r && !p.crouch && p.health > 0) { S.warn = 0; game.audio?.trapClick?.(); this._emit('hazard.warn', h); }
          if (S.warn >= 0) {
            S.warn += dt;
            if (S.warn >= E.warn * D.warn) {
              S.warn = -1; S.cd = E.rearm;
              game.audio?.darts?.();
              this._emit('hazard.fire', h);
              if (d < h.r * 1.6) { this._hurt(E.hit, h, true); game.toast?.('🎯 ¡Dardos de las saeteras!', 1.8); }
              st.haz[h.id] = this.day;
            }
          }
          break;
        default: break;
      }
      this._hz.set(h.id, S);
    }
    this._slow += (slow - this._slow) * Math.min(1, dt * 6);
  }

  /** Daño de un peligro: nunca injusto (ver cabecera). */
  _hurt(n, h, knock, quiet = false) {
    const game = this.game, p = game.player, D = this.diff;
    if (p.health <= 0 || game.combat?.invulnerable) return;
    n *= D.hazardDmg;
    const before = p.health;
    const floor = !D.lethal || before > p.maxHealth * 0.4 ? 1 : 0;
    n = Math.min(n, Math.max(0, before - floor));
    if (n <= 0) return;
    if (quiet) { p.health = Math.max(floor, p.health - n); p.hurtT = 8; p.regenT = 0; return; }
    const kx = knock ? p.x - h.x : 0, ky = knock ? p.y - h.y : 0;
    game.damagePlayer(n, kx, ky, knock ? 0.6 : 0, null);
    if (p.health < floor) p.health = floor;
  }

  _emit(type, h) { try { this.game.events?.emit?.(type, { id: h.id, kind: h.kind, x: h.x, y: h.y }); } catch (e) { /* */ } this.fx = this.fx || []; this.fx.push({ type, id: h.id, t: performance.now() }); if (this.fx.length > 16) this.fx.shift(); }

  /* ---------------------------------------------------------- criaturas por bioma */

  _creatures() {
    const game = this.game, p = game.player;
    const night = game.isNight;
    for (const g of game.grievers) {
      if (!g.sid || g.dead) continue;
      const s = game.world.sectorById?.get(g.sid);
      const bio = s?.def?.biome;
      const R = CREATURE_RULES[BIOME_EXPLORE[bio]?.creatures];
      if (!R) continue;
      // guardianes: correa corta alrededor de lo que guardan; en Fácil duermen
      if (g.guards && !g._exInit) {
        g._exInit = true;
        g.home = { x: g.gx ?? g.home.x, y: g.gy ?? g.home.y };
        g.leash = 14;
      }
      if (R.leash && !g.guards && !g._exLeash) { g._exLeash = true; g.leash = R.leash; }
      // emboscada (bosque) y sumergidas (pantano): quietas y medio escondidas hasta que te acercas
      const amb = (R.ambush && R.ambush.includes(g.variant)) || (R.submerged && R.submerged.includes(g.variant) && game.world.bio?.terrainAt?.(g.floor, g.x, g.y) === 1);
      if (amb && g.active && g.floor === p.floor) {
        const d = Math.hypot(g.x - p.x, g.y - p.y);
        const r = (R.ambushR || 8) * (night ? 1.3 : 1);
        g.ambush = g.state === 0 && d > r;
        g.ambushR = r;
        g.submerged = !!(R.submerged && g.ambush);
      } else if (g.ambush || g.submerged) { g.ambush = false; g.submerged = false; }
    }
    // multiplicador de actividad de día y de noche (catálogo de biomas)
    const sid = game.world.sectorByN?.get?.(game.world.regionAt(p.floor, p.x, p.y))?.def?.biome;
    const dn = BIOME_CATALOG[sid]?.dayNight?.creatures;
    this.actMul = dn ? (night ? dn.night : dn.day) : 1;
  }

  /** ¿Duerme este guardián por la dificultad? (lo pregunta la expansión al despertar). */
  guardSleeps(g) { return !!g.guards && this.diff.guard === 0; }

  /* ---------------------------------------------------------- mochila: usar y refinar */

  useResource(id) {
    const game = this.game, p = game.player, R = RESOURCES[id];
    if (!R || !(p.mats?.[id] > 0)) return false;
    if (R.use) {
      const u = R.use;
      if (u.heal && p.health >= p.maxHealth && !u.stamina && !u.battery) { game.toast?.('Ya tienes la vida al máximo', 1.6); return false; }
      if (u.battery && !u.heal && (p.battery ?? 100) >= 99) { game.toast?.('La linterna ya está cargada', 1.6); return false; }
      p.mats[id]--;
      if (u.heal) p.health = Math.min(p.maxHealth, p.health + u.heal);
      if (u.stamina) p.stamina = p.maxStamina;
      if (u.battery) p.battery = Math.min(100, (p.battery ?? 0) + u.battery);
      game.audio?.pickup?.();
      game.toast?.(`${R.icon} ${R.useText}`, 2.2);
      return true;
    }
    if (R.forge) {
      const [to, n] = Object.entries(R.forge)[0];
      if (p.mats[id] < 2) { game.toast?.(`Hacen falta 2 de ${R.name.toLowerCase()} para sacar ${n} ${MATS[to].name.toLowerCase()}`, 2.2); return false; }
      p.mats[id] -= 2; p.mats[to] = (p.mats[to] || 0) + n;
      game.audio?.clank?.();
      game.toast?.(`⚒ 2 ${R.icon} → ${n} ${MATS[to].icon} ${MATS[to].name}`, 2);
      return true;
    }
    return false;
  }

  /** Brann compra los recursos (comercio): devuelve las piezas ganadas. */
  sellAll() {
    const game = this.game, p = game.player;
    let coins = 0, n = 0;
    for (const [id, R] of Object.entries(RESOURCES)) {
      const k = p.mats?.[id] || 0;
      if (k > 0) { coins += k * R.value; n += k; p.mats[id] = 0; }
    }
    if (coins) p.coins = (p.coins || 0) + coins;
    return { coins, n };
  }

  resourceValue() {
    const p = this.game.player;
    let v = 0; for (const [id, R] of Object.entries(RESOURCES)) v += (p.mats?.[id] || 0) * R.value;
    return v;
  }

  /* ---------------------------------------------------------- mapa */

  /** Capa del mapa: sólo lo visto o descubierto; nunca delata un secreto cerrado. */
  drawMap(ctx, game, toX, toY, cell, seen, f, full) {
    if (!this.enabled) return;
    const L = this.layer, st = this.st;
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const glyph = (x, y, t, col, k = 1) => {
      ctx.font = `700 ${Math.max(8, cell * 2 * k)}px Georgia, serif`;
      ctx.fillStyle = 'rgba(255,245,220,0.7)'; ctx.fillText(t, toX(x) + 0.6, toY(y) + 0.6);
      ctx.fillStyle = col; ctx.fillText(t, toX(x), toY(y));
    };
    for (const q of L.pois) {
      if (q.floor !== f) continue;
      const T = POI_TYPES[q.kind];
      if (!T?.map) continue;
      const known = st.found[q.id] != null;
      if (!known) continue;
      if (T.mapWhen === 'found' && !(st.done[q.id] || st.done[q.secret] || q.kind === 'inscription' || q.kind === 'altar')) continue;
      if ((q.kind === 'vault' || q.kind === 'cache') && !this.isOpenSecret(q.secret)) continue;
      if (q.kind === 'rare' && this.isTaken(q)) continue;
      if (!full && !['vault', 'secret', 'mystery', 'rare'].includes(q.kind)) continue;   // el minimapa, sin saturar
      const used = (q.kind === 'vault' || q.kind === 'cache' || q.kind === 'explorer' || q.kind === 'camp') && st.done[q.id];
      glyph(q.x, q.y, T.map, used ? '#7a6a50' : q.kind === 'vault' ? '#a0700a' : q.kind === 'rare' ? '#2a6a9a' : '#4a3a2a', q.kind === 'vault' ? 1.2 : 1);
    }
    // pasadizos descubiertos y secretos señalados por un altar
    for (const s of L.secrets) {
      if (s.floor !== f) continue;
      if (st.done[s.id]) {
        glyph(s.door[0] * DIL + 3, s.door[1] * DIL + 3, '⇢', '#3a5a2a');
        // EXP-01 §6: un refugio descubierto lleva su propia marca (solo tras abrirlo)
        if (s.hollow === 'refugio') glyph(s.inner[0], s.inner[1], '⌂', '#2a5a7a', 1.3);   // distinto del ⛺ de los campamentos
      }
      else if (st.hint[s.id] && full) glyph(s.outer[0], s.outer[1], '?', '#8a2a8a', 1.2);
    }
    // peligros conocidos (sólo en el mapa grande)
    if (full) for (const h of L.hazards) {
      if (h.floor !== f || st.haz[h.id] == null) continue;
      glyph(h.x, h.y, '⚠', '#9a4a1a', 0.8);
    }
    ctx.restore();
  }

  /** Cuántos descubrimientos lleva (para el resumen y las pruebas). */
  counts() {
    const L = this.layer, st = this.st;
    if (!L) return null;
    return {
      secrets: L.secrets.length, secretsOpen: L.secrets.filter((s) => st.done[s.id]).length,
      vaults: L.pois.filter((q) => q.kind === 'vault').length, vaultsOpen: L.pois.filter((q) => q.kind === 'vault' && st.done[q.id]).length,
      found: Object.keys(st.found).length, resources: L.pois.filter((q) => q.kind === 'resource' || q.kind === 'rare').length,
      hazards: L.hazards.length, hazardsKnown: Object.keys(st.haz).length,
    };
  }
}

void FL;
