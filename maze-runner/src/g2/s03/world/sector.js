/* =============================================================
   G2 · Sector 3 · «Ciudadela de los Olvidados» — estado y mecanismos (Claude 1).

   Lo que el jugador cambia en la Ciudadela y se guarda en la partida
   (`game.g2.s03`, en save.js con g2Save/g2Load):

     found.anillos   leyó los tres anillos de la avenida (guían al refugio)
     found.nota      leyó la nota del operador del torno
     found.grieta    abrió la grieta del refugio (antes, el refugio no existe
                     para el mapa, los marcadores, la cámara ni la vista)
     found.trasera   abrió desde dentro la salida trasera del refugio (atajo)
     found.mapa      copió el mapa parcial de la mesa del refugio
     found.alijo     vació el alijo del refugio (una sola vez por partida)
     found.contrapeso soltó el contrapeso de las galerías: el rastrillo del
                     torno queda arriba (atajo cruce ↔ avenida)
     found.boss      venció al Guardián de la Brecha: la Reja del Retorno
                     (plaza → avenida) queda abierta y el torno, reparado con
                     su cadena, sube solo el rastrillo en las visitas siguientes
     found.porton    examinó el portón sellado de la plaza (el de la Brecha, con
                     su palanca, sigue igual venzas o evites al Guardián)

   Todo se aplica de nuevo al construir el mundo (cargar, reordenar de noche),
   y nada de esto toca la Región 1 ni las ranuras del cooperativo.
   ============================================================= */
import { FL } from '../../../world.js';
import { S03Director } from './director.js';

const USE_R = 2.1;

export class S03Sector {
  constructor(game) {
    this.game = game;
    this._w = null;
    this.events = [];          // eventos para la vista (gate, discover)
    this.director = new S03Director(game, this);   // A4: vida, élites y Guardián
  }

  get L() { return this.game.world?.g2s03 || null; }
  get st() {
    const g = this.game; if (!g.g2) g.g2 = {};
    if (!g.g2.s03) g.g2.s03 = { found: {}, visits: 0 };
    if (!g.g2.s03.found) g.g2.s03.found = {};
    return g.g2.s03;
  }
  get found() { return this.st.found; }

  /** del archivo de la partida (campo opcional; las partidas de antes no lo tienen) */
  load(d) {
    const s = d?.g2?.state?.s03;
    const g = this.game; if (!g.g2) g.g2 = {};
    g.g2.s03 = { found: { ...(s?.found || {}) }, visits: s?.visits | 0 };
    this.director.load(s?.life);
    this._w = null;
  }
  save() { return { s03: { found: { ...this.found }, visits: this.st.visits | 0, life: this.director.save() } }; }

  /** vuelve a poner rejas y grietas como las dejó el jugador (en cada mundo nuevo) */
  sync() {
    const L = this.L; if (!L) return;
    if (this._w === this.game.world) return;
    this._w = this.game.world;
    L.found = this.found;
    const f = this.found;
    if (f.grieta) L.setGate('grieta', 1);
    if (f.trasera) L.setGate('trasera', 1);
    if (f.contrapeso || f.boss) L.setGate('rastrillo', 1);
    if (f.boss) L.setGate('plaza.este', 1);
  }

  _emit(e) { if (e.type === 'gate') e = { actorId: e.id, ...e, open: e.open !== 0 && e.open !== false }; this.events.push(e); if (this.events.length > 20) this.events.shift(); this.game.renderer?.g2?.emit?.(e); }

  _anchor(id) { return this.L?.anchors.find((a) => a.id === id) || null; }
  _secret(id) { return this.L?.secrets.find((q) => q.id === id) || null; }
  _gate(id) { return this.L?.gates.find((q) => q.id === id) || null; }

  /** celda de un secreto más cercana al jugador (y a qué distancia) */
  _nearCells(q, p) {
    const W = this.game.world.W; let best = null, bd = 1e9;
    for (const i of q.cells) { const x = (i % W) + 0.5, y = ((i / W) | 0) + 0.5, d = Math.hypot(x - p.x, y - p.y); if (d < bd) { bd = d; best = { x, y }; } }
    return best ? { ...best, d: bd } : null;
  }

  inRefuge(p = this.game.player) { const L = this.L; return !!L && (p.floor || 0) === 0 && L.zoneAt(p.x, p.y) === 'refugio'; }

  /** lo que hay a mano: { kind, id, a } */
  _near() {
    const g = this.game, p = g.player, L = this.L;
    if (!L || (p.floor || 0) !== FL.SURFACE || !L.inBlock(Math.floor(p.x), Math.floor(p.y))) return null;
    if ((p.z || 0) > 1.2) return null;
    const f = this.found, inside = this.inRefuge(p);
    const sg = this._secret('grieta');
    if (sg && !f.grieta && !inside) { const c = this._nearCells(sg, p); if (c && c.d < USE_R + 0.4) return { kind: 'grieta', c }; }
    const st = this._secret('trasera');
    if (st && !f.trasera && f.grieta) { const c = this._nearCells(st, p); if (c && c.d < USE_R + 0.4 && (inside || L.zoneAt(c.x, c.y) === 'refugio')) return { kind: 'trasera', c }; }
    let best = null, bd = USE_R;
    for (const a of L.anchors) {
      const d = Math.hypot(a.x - p.x, a.y - p.y); if (d >= bd + (a.kind === 'winch' || a.kind === 'mechanism' || a.kind === 'sealedgate' ? 1.4 : 0)) continue;
      if (a.zone === 'refugio' && !f.grieta) continue;
      if (!['rings', 'note', 'winch', 'mechanism', 'fire', 'bed', 'maptable', 'cache', 'sealedgate'].includes(a.kind)) continue;
      bd = d; best = { kind: a.kind, a };
    }
    return best;
  }

  hint() {
    const q = this._near(); if (!q) return '';
    const f = this.found, g = this.game;
    switch (q.kind) {
      case 'grieta': return f.anillos ? 'Pulsa ⚡ para empujar la piedra agrietada de los tres anillos' : 'Pulsa ⚡ para examinar la grieta del muro';
      case 'trasera': return 'Pulsa ⚡ para abrir la salida trasera del refugio';
      case 'rings': return f.anillos ? '' : 'Pulsa ⚡ para examinar los tres anillos grabados';
      case 'note': return f.nota ? '' : 'Pulsa ⚡ para leer la nota del operador';
      case 'winch': return f.boss ? 'Pulsa ⚡ para accionar el torno reparado' : 'Pulsa ⚡ para examinar el torno';
      case 'mechanism': return f.contrapeso ? '' : 'Pulsa ⚡ para soltar el contrapeso';
      case 'fire': return g.player.resting ? '' : 'Pulsa ⚡ para sentarte junto al fuego del refugio';
      case 'bed': return g.player.resting ? '' : g.isNight ? 'Pulsa ⚡ para dormir hasta el amanecer' : 'Pulsa ⚡ para tumbarte en el catre';
      case 'maptable': return f.mapa ? '' : 'Pulsa ⚡ para copiar el mapa de la mesa';
      case 'cache': return f.alijo ? '' : 'Pulsa ⚡ para abrir el alijo';
      case 'sealedgate': return 'Pulsa ⚡ para examinar el portón sellado';
      default: return '';
    }
  }

  interact() {
    const q = this._near(); if (!q) return false;
    const g = this.game, p = g.player, f = this.found, L = this.L;
    const say = (m, t = 3.4) => g.toast?.(m, t);
    switch (q.kind) {
      case 'grieta': {
        f.grieta = 1; L.setGate('grieta', 1); g.audio?.rumble?.();
        this._emit({ type: 'discover', id: 'grieta', x: q.c.x, y: q.c.y, h: 0 });
        say('🕳 La piedra marcada con los tres anillos cede. Detrás, un puesto de mantenimiento que nadie había visto.', 4);
        g.progress?.discover?.('g2s03_refugio', '🕳 Has encontrado el Refugio oculto de la Ciudadela.', 40);
        return true;
      }
      case 'trasera': {
        f.trasera = 1; L.setGate('trasera', 1); g.audio?.door?.(false);
        this._emit({ type: 'gate', id: 'trasera', x: q.c.x, y: q.c.y, h: 0, open: 1 });
        say('↯ Corres el cerrojo de la salida trasera: ahora el refugio tiene otra puerta a la ronda.', 3.4);
        g.progress?.discover?.('g2s03_trasera', '↯ Atajo: la salida trasera del refugio.', 20);
        return true;
      }
      case 'rings': {
        if (f.anillos) return false; f.anillos = 1;
        say('◎ Tres anillos grabados en la piedra, uno dentro de otro. Hay más, más pequeños, en dirección a los jardines…', 4);
        g.progress?.addDiary?.('◎ Tres anillos grabados en la avenida de la Ciudadela. Alguien marcó un camino.');
        g.progress?.gainXp?.(10, 'Los tres anillos');
        return true;
      }
      case 'note': {
        if (f.nota) return false; f.nota = 1;
        say('📜 «La cadena del torno se partió la noche que bajó el Guardián. El contrapeso está en las galerías, junto al patio. Si lo sueltas, el rastrillo sube.» — el operador', 5.5);
        g.progress?.addDiary?.('📜 Nota del operador: el contrapeso de las galerías levanta el rastrillo del torno.');
        return true;
      }
      case 'winch': {
        if (f.boss) {
          const ch = L.setGate('rastrillo', 1); g.audio?.clank?.();
          if (ch) this._emit({ type: 'gate', id: 'rastrillo', x: q.a.x, y: q.a.y, h: 0, open: 1 });
          say('⛓ El torno, con la cadena del Guardián, gira sin esfuerzo: el rastrillo sube y se queda arriba.', 3.4);
        } else say(f.contrapeso ? '⛓ La cadena sigue rota, pero el rastrillo ya está arriba: el contrapeso hace su trabajo.' : '⛓ El torno del rastrillo tiene la cadena partida. Sin ella no sube nada… salvo que algo tire desde el otro lado.', 4);
        return true;
      }
      case 'mechanism': {
        if (f.contrapeso) return false; f.contrapeso = 1;
        const ch = L.setGate('rastrillo', 1); g.audio?.rumble?.();
        const r = this._gate('rastrillo');
        if (ch) this._emit({ type: 'gate', id: 'rastrillo', x: r ? (r.x0 + r.x1) / 2 : q.a.x, y: r ? (r.y0 + r.y1) / 2 : q.a.y, h: 0, open: 1 });
        say('⚙ Sueltas el contrapeso: a lo lejos, el rastrillo del torno sube con un estruendo. Ya hay paso entre el cruce y la avenida.', 4.2);
        g.progress?.discover?.('g2s03_rastrillo', '↯ Atajo: el rastrillo del torno queda abierto.', 30);
        return true;
      }
      case 'fire': case 'bed': {
        if (p.resting) return false;
        const pk = g.pk; if (!pk) return false;
        const th = pk.threat?.(); if (th) { say('⚠ No puedes descansar: algo te acecha cerca.', 2.4); return true; }
        p.resting = { t: 0, fire: { x: q.a.x, y: q.a.y, kind: 'refugio', nofire: q.kind === 'bed' }, x: p.x, y: p.y, sleep: q.kind === 'bed' && g.isNight };
        p.crouch = false; p.draw = 0; p.atk = null; p.body = p.dir = Math.atan2(q.a.y - p.y, q.a.x - p.x);
        if (q.kind === 'fire') { p.health = Math.min(p.maxHealth, p.health + p.maxHealth * 0.35); }
        g.audio?.click?.(); g.events?.emit?.('player.rest', { on: true });
        say(p.resting.sleep ? '🛏 Te tumbas en el catre. Duermes hasta el amanecer (muévete para levantarte).' : q.kind === 'fire' ? '🔥 El fuego del refugio te cura las heridas. Descansas (muévete para levantarte).' : '🛏 Te tumbas un rato en el catre (muévete para levantarte).', 3.4);
        return true;
      }
      case 'maptable': {
        if (f.mapa) return false; f.mapa = 1;
        this.revealPartial(); g.audio?.click?.();
        say('🗺 Copias el mapa de la mesa: la avenida, los jardines, las galerías y el cruce. La plaza está tachada.', 4);
        g.progress?.addDiary?.('🗺 Mapa parcial de la Ciudadela copiado en el refugio.');
        return true;
      }
      case 'cache': {
        if (f.alijo) return false; f.alijo = 1;
        g.wx?._loot?.(2, 'cofre');
        let extra = [];
        if (g.addToBag?.('medkit')) extra.push('✚'); if (g.addToBag?.('food')) extra.push('●');
        if (p.weapons?.includes?.('bow')) { p.arrows = Math.min(60, (p.arrows || 0) + 8); extra.push('➶8'); }
        if (extra.length) say('🎒 Alijo del refugio: ' + extra.join(' · '), 3);
        return true;
      }
      case 'sealedgate': {
        f.porton = 1;
        say('🚪 Un portón sellado por dentro, con las armas del Guardián. El Portón de la Brecha no está aquí: se abre con la palanca del salón del este, venzas o no al Guardián.', 4.6);
        return true;
      }
    }
    return false;
  }

  /** el refugio duerme hasta el amanecer: el reloj corre (no se congela) */
  updateRest(dt) {
    const g = this.game, R = g.player.resting;
    if (!R?.sleep) return;
    if (!g.isNight) { g.pk?.stopRest?.('☀ Amanece. Sales del catre descansado.'); return; }
    if (R.t > 1.0) g.updateCycle?.(dt * 36);
    g.player.health = Math.min(g.player.maxHealth, g.player.health + g.player.maxHealth * 0.02 * dt);
  }

  /** mapa parcial: las cuatro zonas abiertas, sin la plaza ni el refugio */
  revealPartial() {
    const g = this.game, L = this.L, mm = g.minimap; if (!L || !mm?.seen) return;
    const W = g.world.W, seen = mm.seen[0];
    for (let y = L.y0; y < L.y0 + L.h; y++) for (let x = L.x0; x < L.x0 + L.w; x++) {
      const z = L.zoneAt(x, y); if (z === 'avenida' || z === 'jardin' || z === 'galerias' || z === 'cruce' || z === 'paso') { const i = y * W + x; if (!seen[i]) seen[i] = 1; }
    }
    mm._pctT = 0;
    const b = mm.bounds[0] || (mm.bounds[0] = { x0: L.x0, y0: L.y0, x1: L.x0 + L.w, y1: L.y0 + L.h });
    b.x0 = Math.min(b.x0, L.x0); b.y0 = Math.min(b.y0, L.y0); b.x1 = Math.max(b.x1, L.x0 + L.w); b.y1 = Math.max(b.y1, L.y0 + L.h);
  }

  /** antes de descubrirlo, el refugio no existe para el mapa (aunque Teo te copie el sector): celdas que el
      minimapa y el mapa grande no dibujan. Lo cartografiado no se borra (las partidas de antes lo conservan). */
  hiddenCells() {
    const L = this.L; if (!L || this.found.grieta) return null;
    if (this._hid && this._hidW === this.game.world) return this._hid;
    const W = this.game.world.W, out = [];
    for (let y = L.y0; y < L.y0 + L.h; y++) for (let x = L.x0; x < L.x0 + L.w; x++) if (L.zoneAt(x, y) === 'refugio') out.push(y * W + x);
    for (const q of L.secrets) if (q.id !== 'trasera' || !this.found.trasera) for (const i of q.cells) out.push(i);
    this._hidW = this.game.world; return (this._hid = Int32Array.from(new Set(out)));
  }

  /** victoria sobre el Guardián (A4 la llama): atajo plaza → avenida y torno reparado */
  onBossDefeated() {
    const f = this.found, L = this.L; if (f.boss || !L) return;
    f.boss = 1; L.setGate('plaza.este', 1); L.setGate('rastrillo', 1);
    const r = this._gate('plaza.este');
    if (r) this._emit({ type: 'gate', id: 'plaza.este', x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2, h: 0, open: 1 });
    this.game.toast?.('⛓ La Reja del Retorno se levanta: la plaza vuelve a la avenida. La cadena del Guardián servirá para el torno.', 4.6);
    this.game.progress?.discover?.('g2s03_retorno', '↯ Atajo: la Reja del Retorno (plaza → avenida).', 40);
  }

  update(dt) {
    const L = this.L; if (!L) return;
    this.sync();
    this.updateRest(dt);
    // contar visitas: entrar en el bloque desde fuera
    const p = this.game.player, inB = (p.floor || 0) === 0 && L.inBlock(Math.floor(p.x), Math.floor(p.y));
    if (inB && !this._in) this.st.visits = (this.st.visits | 0) + 1;
    this._in = inB;
    this.director.update(dt);
  }
}
