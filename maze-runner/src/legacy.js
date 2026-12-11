/* =============================================================
   M6B-2 §12–19 — «El legado de los exploradores».

   La Huida ya no termina la partida. La salida de CRUEL da a una escalera
   tallada por quienes exploraron el Laberinto antes que los Clarianos:

     1. mecanismo   la puerta de emergencia de CRUEL tiene grabada su marca;
                    al cruzarla se baja por la escalera antigua;
     2. sala antigua  restos de un explorador, su diario y un mural con la
                    secuencia: leerlo enseña cómo se abre el sello;
     3. el sello    se abre con la secuencia de los seis sectores (la que ya
                    conoces); la reja del pasillo sube;
     4. la cámara   al entrar despierta el Custodio (src/boss.js) y la reja
                    cae a tu espalda;
     5. recompensa  al caer deja el Arcón de los exploradores: equipo del
                    Custodio (que no cae en ningún otro sitio), fragmentos y
                    materiales. Una sola vez por partida;
     6. siguiente etapa  el montacargas te sube al Área. `legacy.stage`
                    pasa a 1: el Laberinto entero sube un escalón
                    (src/data/territory.js) y el diario lo cuenta.

   Reglas que no cambian:
   · la muerte en la cámara es la de tu dificultad (game.die → death.js);
     si se puede volver, el Custodio vuelve a dormir entero, la reja sube
     y el panel del Agujero ofrece la escalera de los exploradores;
   · la recompensa se apunta por id de guardián (`rewarded`): cargar,
     morir o volver a entrar nunca la duplica;
   · cooperativo y expedición asistida conservan el final de siempre (win):
     sus partidas no usan las ranuras ni este estado;
   · todo lo guardado aquí es opcional: una partida de antes empieza en la
     etapa 0 y, si estaba en plena Huida, al terminarla llega a la cámara.
   ============================================================= */
import { FL } from './world.js';
import { inChamber } from './legacyworld.js';
import { spawnBoss, bindBoss, BOSS } from './boss.js';
import { makeInstance } from './inventory.js';
import { dropLoot, physicalLoot } from './lootdrop.js';
import { maxRarFor } from './loot.js';
import { RARITY_ORDER } from './data/items.js';
import { makeRng } from './rng.js';
import { bossReward } from './rules.js';

/* ---------------------------------------------------------- la historia */
export const LORE = {
  title: 'El legado de los exploradores',
  door: 'En el marco de la puerta de emergencia alguien rascó una marca antigua: un círculo partido por seis rayas. Detrás no hay salida: hay una escalera tallada en la roca, mucho más vieja que CRUEL.',
  remains: 'Un explorador sentado contra la pared, con la mochila aún puesta. Su diario dice: «Llegamos antes que los Clarianos. Nadie nos envió. Encontramos la Cámara y lo que la guarda. Sellamos la puerta con la secuencia de los seis sectores para que sólo quien recorra el Laberinto entero pueda abrirla».',
  mural: [
    'El mural muestra seis franjas, una por sector, y un círculo en el centro.',
    'Debajo, figuras pequeñas rodean a un coloso de piedra que lleva una maza. Una de ellas le clava algo en la espalda, donde brilla un punto ámbar.',
    'La última escena: la maza clavada en el suelo y las figuras corriendo hacia él.',
  ],
  seal: 'Pasas la mano por las seis ranuras en el orden de la secuencia. Algo cede dentro de la roca: la reja del pasillo sube con un chirrido.',
  wake: 'Las columnas tiemblan. En el centro, lo que parecía una estatua arrodillada se levanta: el Custodio de la Cámara.',
  win: 'El Custodio se desmorona. En su pecho había un arcón sellado con la marca de los exploradores: lo que dejaron para quien llegara hasta aquí.',
  next: 'El montacargas de los exploradores sube hacia la luz. Arriba, el Laberinto ya no es el mismo: lo que guardaba la Cámara ha despertado algo en todo el Laberinto.',
};

const NEAR = { mural: 2.4, seal: 2.2, lift: 2.6, remains: 2.2 };

export class Legacy {
  constructor(game) {
    this.game = game;
    this.reset();
  }

  reset() {
    this.stage = 0;              // etapas superadas (0: aún no se ha vencido a ningún guardián)
    this.won = {};               // id de guardián → día en que cayó
    this.rewarded = {};          // id de guardián → true (la recompensa no se repite)
    this.reached = false;        // alguna vez llegaste a la sala antigua
    this.read = {};              // mural, restos…
    this.sealOpen = false;
    this.fight = false;          // combate en curso (no se guarda: al cargar, el Custodio vuelve a dormir)
    this.lifted = false;         // ya subiste por el montacargas tras vencer
  }

  get ch() { return this.game.world?.chamber || null; }
  /** ¿Esta partida usa la Cámara? (no en cooperativo ni en la expedición asistida). */
  available() { const g = this.game; return !!this.ch && !g._coopRun && !g._expRun && !g.coop?.active; }
  inside(p = this.game.player) { return !!p && inChamber(this.ch, p.floor, p.x, p.y); }
  boss() { return this.game.grievers.find((g) => g.bossId === BOSS.id) || null; }

  /* ---------------------------------------------------------- llegar */
  /** Al final de la Huida (again: vuelves por la escalera tras morir). */
  enter(again = false) {
    const g = this.game, p = g.player, ch = this.ch;
    if (!ch) return false;
    const prev = { x: p.x, y: p.y, floor: p.floor };
    p.floor = ch.floor; p.x = ch.entry.x; p.y = ch.entry.y; p.dir = 0; p.pitch = 0;
    p.vx = p.vy = 0; p.fall = null; p.fallY = 0; p.atk = null; p.dodge = null; p.z = 0;
    if (p.mv) { p.mv.st = 'ground'; }
    g.squad?.onPlayerFloor?.(prev);   // los que te escoltan bajan contigo
    if (!this.boss()) spawnBoss(g, ch);
    const b = this.boss();
    if (b && !b._brain) bindBoss(g, b, ch);
    ch.gateShut = !this.sealOpen;
    const first = !this.reached;
    this.reached = true;
    g.audio?.descend?.();
    g.camKick = { x: 0, y: 0.04, t: 0.5, roll: 0.01 };
    if (first) {
      g.recordEscapeScore?.();   // la marca de siempre: el tiempo hasta escapar
      g.toast?.(`🗝 ${LORE.door}`, 7);
      g.progress?.addDiary?.('🗝 La salida de CRUEL no era la salida: detrás había una escalera de los exploradores.');
      g.progress?.discover?.('legado1', `📜 ${LORE.title}: hubo exploradores antes que vosotros.`, 40);
    } else if (this.stage > 0) g.toast?.('🗝 Vuelves a la Cámara del Custodio. Está en silencio.', 3);
    else g.toast?.('🗝 Bajas otra vez por la escalera de los exploradores. El Custodio vuelve a estar arrodillado.', 4);
    g.events?.emit('legacy.enter', { again, stage: this.stage });
    g.saveNow?.();
    return true;
  }

  /** Tras morir: el panel del Agujero ofrece la escalera (si ya llegaste y no has vencido). */
  canReturn() {
    const g = this.game;
    return this.available() && this.reached && !this.won[BOSS.id] && g.player.floor === FL.SURFACE && !g.escape?.active && (g.nearSeqPanel?.() || false);
  }

  /* ---------------------------------------------------------- interacción */
  _near(pt, r) { const p = this.game.player; return !!pt && this.inside(p) && Math.hypot(p.x - pt.x, p.y - pt.y) < r; }
  _remainsAt() { const ch = this.ch; return ch && { x: ch.ante.x0 + 1.6, y: ch.ante.y1 - 2.2 }; }

  hint() {
    const ch = this.ch, g = this.game;
    if (!ch) return '';
    if (this.canReturn()) return 'Pulsa ⚡ para bajar por la escalera de los exploradores (Cámara del Custodio)';
    if (!this.inside()) return '';
    if (this._near(this._remainsAt(), NEAR.remains) && !this.read.remains) return 'Pulsa ⚡ para mirar los restos del explorador';
    if (this._near(ch.mural, NEAR.mural)) return this.read.mural ? 'Pulsa ⚡ para volver a mirar el mural' : 'Pulsa ⚡ para mirar el mural de los exploradores';
    if (this._near(ch.seal, NEAR.seal) && !this.sealOpen) return this.read.mural ? `Pulsa ⚡ para abrir el sello con la secuencia (${g.seq?.knownCount?.() ?? 6}/6)` : 'Un sello con seis ranuras. Quizá el mural explique cómo se abre';
    if (this._near(ch.lift, NEAR.lift)) return this.won[BOSS.id] ? 'Pulsa ⚡ para subir en el montacargas de los exploradores' : 'Un montacargas antiguo, bloqueado desde dentro de la cámara';
    return '';
  }

  interact() {
    const ch = this.ch, g = this.game;
    if (!ch) return false;
    if (this.canReturn()) { this.enter(true); return true; }
    if (!this.inside()) return false;
    if (this._near(this._remainsAt(), NEAR.remains) && !this.read.remains) {
      this.read.remains = true;
      this._show('Restos de un explorador', '📜', [LORE.remains]);
      g.progress?.addDiary?.('📜 Encontraste los restos de un explorador y su diario: «Llegamos antes que los Clarianos».');
      g.events?.emit('legacy.lore', { id: 'remains' });
      return true;
    }
    if (this._near(ch.mural, NEAR.mural)) {
      const first = !this.read.mural;
      this.read.mural = true;
      this._show('El mural de los exploradores', '🖼', LORE.mural);
      if (first) {
        g.progress?.addDiary?.('🖼 El mural: un coloso con una maza y un punto ámbar en la espalda. La maza clavada en el suelo es el momento de atacar.');
        g.events?.emit('legacy.lore', { id: 'mural' });
      }
      return true;
    }
    if (this._near(ch.seal, NEAR.seal) && !this.sealOpen) {
      if (!this.read.mural) { g.toast?.('🔒 Seis ranuras en la roca. No sabes en qué orden: mira antes el mural de la sala.', 3); return true; }
      this.openSeal();
      return true;
    }
    if (this._near(ch.lift, NEAR.lift)) {
      if (!this.won[BOSS.id]) { g.toast?.('🔒 El montacargas está bloqueado. Algo en la cámara lo mantiene cerrado.', 2.6); return true; }
      this.ascend();
      return true;
    }
    return false;
  }

  /** Texto largo: en el panel de diálogo si hay interfaz; si no, un aviso. */
  _show(name, face, lines) {
    const g = this.game;
    if (g.on?.talk) g.on.talk({ id: 'legado', name, title: LORE.title, face, color: '#c9a24a', lines, shop: [] });
    else g.toast?.(`${face} ${lines.join(' ')}`, 9);
  }

  openSeal() {
    const g = this.game, ch = this.ch;
    this.sealOpen = true; ch.gateShut = false;
    g.audio?.clank?.(); g.audio?.rumble?.();
    g.camKick = { x: 0.01, y: 0.03, t: 0.5, roll: 0.01 };
    g.toast?.(`🗝 ${LORE.seal}`, 5);
    g.progress?.addDiary?.('🗝 Abriste el sello de los exploradores con la secuencia de los seis sectores.');
    g.events?.emit('legacy.seal', {});
  }

  /* ---------------------------------------------------------- combate */
  update(dt) {
    const g = this.game, ch = this.ch, p = g.player;
    if (!ch || g.state !== 'play') return;
    const b = this.boss();
    if (!b) return;
    if (!b._brain) bindBoss(g, b, ch);
    // al cruzar la reja, despierta (y la reja cae a tu espalda)
    if (!this.fight && !b.dead && !this.won[BOSS.id] && this.inside(p) && p.x > ch.arena.x && b._brain.st === 'sleep') {
      this.fight = true;
      ch.gateShut = true;
      const mates = (g.squad?.mates?.() || []).filter((m) => !m.down && m.floor === ch.floor && inChamber(ch, m.floor, m.x, m.y));
      // los que se quedaron al otro lado de la reja pasan antes de que caiga
      for (const m of mates) if (m.x < ch.gate.x1 + 0.6) m.place(ch.gate.x1 + 1.5, ch.center.y + (Math.random() - 0.5) * 2.4, ch.floor);
      b._brain.wake(mates.length);
      g.toast?.(`⚔ ${LORE.wake}`, 5);
      g.progress?.addDiary?.(`⚔ El Custodio de la Cámara despertó${mates.length ? ` (con ${mates.length} de tu escuadra)` : ''}.`);
      g.on?.sting?.('');
    }
    if (this.fight && b.dead) this._victory(b);
  }

  /** Lo llama game.onKill (no deja el botín de un Griever corriente). */
  onBossKill(gr) {
    const g = this.game, ch = this.ch;
    g.progress?.gainXp?.(gr.xpVal || 300, BOSS.name);
    // §22: los compañeros que pelearon dentro de la cámara se llevan su parte
    const mates = (g.squad?.mates?.() || []).filter((m) => m.rec && ch && inChamber(ch, m.floor, m.x, m.y));
    for (const m of mates) g.crew?.gainXp?.(m.rec, (gr.xpVal || 300) * 0.5);
    if (mates.length) g.toast?.(`⭐ ${mates.map((m) => m.rec.name).join(', ')} ganan experiencia por el Custodio`, 2.6);
    this._victory(gr);
  }

  _victory(gr) {
    const g = this.game, ch = this.ch;
    if (this.won[BOSS.id]) return;
    this.fight = false;
    this.won[BOSS.id] = (g.dayCount || 0) + 1;
    ch.gateShut = false;
    g.slowMo = Math.max(g.slowMo || 0, 1.2);
    g.camKick = { x: 0.02, y: 0.09, t: 1, roll: 0.03 };
    g.audio?.thunder?.(); g.audio?.win?.();
    g.toast?.(`🏆 ${LORE.win}`, 6);
    g.progress?.addDiary?.(`🏆 Venciste al Custodio de la Cámara el día ${this.won[BOSS.id]}.`);
    this.grantReward(gr.x, gr.y);
    g.events?.emit('boss.victory', { id: BOSS.id, day: this.won[BOSS.id] });
    g.saveNow?.();
  }

  /** La recompensa garantizada (una vez por guardián y partida). Devuelve lo que dio. */
  grantReward(x, y) {
    const g = this.game, p = g.player, ch = this.ch;
    if (this.rewarded[BOSS.id]) return null;
    this.rewarded[BOSS.id] = true;
    const rng = makeRng(((g.seed || 1) ^ 0xC0570D) >>> 0);
    const cap = maxRarFor(g);
    const rar = (r) => (RARITY_ORDER.indexOf(r) > RARITY_ORDER.indexOf(cap) ? cap : r);
    const pieces = ['guantes_custodio', 'pantalon_custodio', 'botas_custodio'];
    const extra = pieces[Math.floor(rng.next() * pieces.length)];
    const ids = [['filo_custodio', 'legendario'], ['egida_custodio', 'epico'], ['casco_custodio', 'epico'], ['peto_custodio', 'epico'], [extra, 'epico']];
    const entries = [];
    for (const [id, r] of ids) {
      const inst = makeInstance(p, id, { from: 'guardian', mode: g.difficulty, rng, rar: rar(r) });
      if (inst) entries.push({ k: 'inst', inst });
    }
    const k = bossReward(g);
    entries.push({ k: 'mat', id: 'fragmento', n: 3 }, { k: 'mat', id: 'hierro', n: 4 }, { k: 'mat', id: 'circuito', n: 2 }, { k: 'coins', n: Math.round(120 * k) });
    const at = { x: x ?? ch.center.x, y: y ?? ch.center.y };
    if (physicalLoot(g)) {
      const bag = dropLoot(g, at.x, at.y, ch.floor, entries, { src: 'guardian' });
      if (bag) bag.keep = true;   // nunca caduca
    }
    g.events?.emit('boss.reward', { id: BOSS.id, items: entries.filter((e) => e.k === 'inst').map((e) => e.inst.def) });
    return entries;
  }

  /** Subir al Área por el montacargas: siguiente etapa. */
  ascend() {
    const g = this.game, p = g.player;
    const prev = { x: p.x, y: p.y, floor: p.floor };
    const fire = g.camp?.fire || g.world.spawn;
    const s = g.world.nearestFloor(FL.SURFACE, fire.x + 2, fire.y + 2) || g.world.spawn;
    p.floor = FL.SURFACE; p.x = s.x; p.y = s.y; p.z = 0; p.vx = p.vy = 0;
    g.squad?.onPlayerFloor?.(prev);
    g.audio?.descend?.();
    if (!this.lifted) {
      this.lifted = true;
      this.stage = Math.max(this.stage, 1);
      g.toast?.(`⬆ ${LORE.next}`, 7);
      g.progress?.addDiary?.('⬆ Subiste por el montacargas de los exploradores. Empieza una nueva etapa: el botín y las criaturas del Laberinto suben un escalón.');
      g.events?.emit('legacy.stage', { stage: this.stage });
    } else g.toast?.('⬆ Subes al Área por el montacargas.', 2.4);
    g.saveNow?.();
  }

  /** La muerte del jugador (ya aplicada por su dificultad): la cámara se recompone. */
  onDeath() {
    const b = this.boss(), ch = this.ch;
    if (!ch) return;
    if (this.fight && b && !b.dead) b._brain?.reset();
    this.fight = false;
    ch.gateShut = !this.sealOpen;
  }

  /* ---------------------------------------------------------- interfaz */
  hud() {
    if (typeof document === 'undefined') return;
    const b = this.boss();
    const show = !!(b && this.fight && !b.dead && b._brain && b._brain.st !== 'sleep' && this.inside());
    let el = this._el;
    if (!el && show) {
      el = this._el = document.createElement('div');
      el.id = 'bossBar';
      el.style.cssText = 'position:absolute;left:50%;top:calc(env(safe-area-inset-top,0px) + 92px);transform:translateX(-50%);width:min(62vw,520px);z-index:30;pointer-events:none;font:600 13px/1.2 system-ui,sans-serif;color:#f3e6c8;text-align:center;text-shadow:0 1px 2px #000';
      el.innerHTML = '<div class="bb-name"></div><div style="height:9px;margin-top:3px;border:1px solid #c9a24a;background:#1b1410;border-radius:5px;overflow:hidden"><div class="bb-fill" style="height:100%;width:100%;background:linear-gradient(90deg,#8b2a14,#e0812c);transition:width .15s"></div></div>';
      (document.getElementById('hud') || document.body).appendChild(el);
    }
    if (!el) return;
    el.style.display = show ? '' : 'none';
    if (!show) return;
    const v = b._brain.view();
    const name = `${BOSS.name}${v.phase === 2 ? ' · furioso' : ''}${v.exposed ? ' · ✦ expuesto' : ''}`;
    const nEl = el.querySelector('.bb-name');
    if (nEl.textContent !== name) nEl.textContent = name;
    el.querySelector('.bb-fill').style.width = `${Math.max(0, (100 * v.hp) / v.maxHp).toFixed(1)}%`;
  }

  /* ---------------------------------------------------------- guardado (opcional) */
  save() {
    return { v: 1, stage: this.stage, won: { ...this.won }, rewarded: { ...this.rewarded }, reached: this.reached, read: { ...this.read }, sealOpen: this.sealOpen, lifted: this.lifted };
  }

  load(d) {
    this.reset();
    const g = this.game, ch = this.ch;
    if (d && typeof d === 'object') {
      this.stage = Math.max(0, Math.min(9, d.stage | 0));
      this.won = d.won && typeof d.won === 'object' ? { ...d.won } : {};
      this.rewarded = d.rewarded && typeof d.rewarded === 'object' ? { ...d.rewarded } : {};
      this.reached = !!d.reached; this.read = d.read && typeof d.read === 'object' ? { ...d.read } : {};
      this.sealOpen = !!d.sealOpen; this.lifted = !!d.lifted;
    }
    if (!ch) return;
    ch.gateShut = !this.sealOpen;
    // el Custodio guardado en game.grievers recupera su cerebro; si estaba
    // despierto (se guardó en pleno combate), vuelve a dormir entero
    const b = this.boss();
    if (b) {
      bindBoss(g, b, ch);
      if (this.won[BOSS.id]) { b.dead = true; b.dormant = false; b.deadT = 99; b.hp = 0; b._brain.st = 'dead'; }
      else b._brain.reset(true);
    }
    // si te guardaste dentro de la cámara durante el combate, apareces en la sala antigua
    const p = g.player;
    if (b && !this.won[BOSS.id] && this.inside(p) && p.x > ch.arena.x - 2) { p.x = ch.entry.x; p.y = ch.entry.y; }
  }
}
