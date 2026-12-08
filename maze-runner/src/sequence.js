/* ============================================================
   V19 — La secuencia de sectores como clave (como en la película:
   los sectores se mueven cada noche en un orden fijo, y ese orden es
   la clave que abre el Agujero de los Griever).

   - Cada partida tiene su orden: 6 de los 7 sectores que no son el de
     la salida, sacados de la semilla (siempre el mismo para la misma
     partida). El sector del Acantilado nunca se mueve.
   - La noche k se mueve el sector `order[k % 6]` (game.reshuffleSector).
   - Se aprende una posición al amanecer siguiente (Teo lo grita desde
     el muro) y cada código CRUEL revela las dos primeras que te falten.
   - En el panel del Agujero se introducen los 6 sectores en orden: si
     es correcto, el Agujero se abre y empieza la Huida (escape.js);
     si no, salta la alarma.

   Estado guardado en la partida (save.js, GAME_FIELDS): seqKnown,
   seqMoves, seqTries.
   ============================================================ */
import { makeRng } from './rng.js';

export const SEQ_LEN = 6;

export class Sequence {
  constructor(game) {
    this.game = game;
    this.entry = [];
    this.order = [];
  }

  /** Nueva partida (o partida cargada: después se aplica el guardado). */
  reset() {
    const g = this.game, w = g.world;
    const ex = w?.exitBlock?.sector || 0;
    const pool = [];
    for (let s = 1; s <= 8; s++) if (s !== ex) pool.push(s);
    const rng = makeRng(((g.seed || 1) ^ 0x5E9A11) >>> 0);
    rng.shuffle(pool);
    this.order = pool.slice(0, SEQ_LEN);
    g.seqKnown = new Array(SEQ_LEN).fill(false);
    g.seqMoves = [];
    g.seqTries = 0;
    this.entry = [];
  }

  /** Partidas guardadas antes de la v21: lo aprendido sale de los códigos
      ya recogidos y de las noches que ya se movió el Laberinto. */
  afterLoad(hadSeq) {
    const g = this.game;
    if (!hadSeq || !Array.isArray(g.seqKnown) || g.seqKnown.length !== SEQ_LEN) {
      g.seqKnown = new Array(SEQ_LEN).fill(false);
      g.seqMoves = [];
      for (let k = 0; k < Math.min(SEQ_LEN, g.dayCount || 0); k++) g.seqKnown[k] = true;
      for (let c = 0; c < (g.player?.codes || 0); c++) this.revealNext(2, true);
    }
    if (!Array.isArray(g.seqMoves)) g.seqMoves = [];
    g.seqTries = g.seqTries || 0;
  }

  /** Sector que se mueve la noche del día `day` (0 = primera noche). */
  scheduled(day) { return this.order[((day % SEQ_LEN) + SEQ_LEN) % SEQ_LEN]; }

  known() { return this.game.seqKnown || []; }
  knownCount() { return this.known().filter(Boolean).length; }
  complete() { return this.knownCount() >= SEQ_LEN; }

  /** El Laberinto se movió esta noche (se vea o no el cambio). */
  onMove(day, sector) {
    const g = this.game;
    (g.seqMoves = g.seqMoves || []).push({ day, sector, pos: day % SEQ_LEN });
  }

  /** Al amanecer: Teo apunta en su cuaderno la posición de anoche. */
  onDawn(night) {
    const g = this.game;
    const mv = (g.seqMoves || []).find((m) => m.day === night);
    if (!mv) return null;
    const k = mv.pos;
    if (g.seqKnown[k]) return null;
    g.seqKnown[k] = true;
    g.progress?.addDiary(`📓 Secuencia: el ${k + 1}.º movimiento es el Sector ${mv.sector}.`);
    return k;
  }

  /** Revela las `n` primeras posiciones que aún no conoces (códigos CRUEL). */
  revealNext(n = 2, silent = false) {
    const g = this.game, got = [];
    for (let k = 0; k < SEQ_LEN && got.length < n; k++) {
      if (g.seqKnown[k]) continue;
      g.seqKnown[k] = true;
      got.push(k);
    }
    if (!silent && got.length) g.progress?.addDiary(`📓 El código CRUEL revela: ${got.map((k) => `${k + 1}.º = Sector ${this.order[k]}`).join(', ')}.`);
    return got;
  }

  /** Texto corto de lo que sabes: «3 · 7 · ? · 1 · ? · ?». */
  pretty() {
    const kn = this.known();
    return this.order.map((s, k) => (kn[k] ? String(s) : '?')).join(' · ');
  }

  /* ---------------------------------------------- panel del Agujero */

  openPanel() {
    const g = this.game, ui = g.ui;
    // V22: si el Agujero ya se abrió (moriste en la huida y te revivieron),
    // el panel no pide la clave otra vez: saltas
    if (g.holeOpen && g.escape && !g.escape.active && !g.escape.done) { g.escape.begin(); return; }
    this.entry = [];
    this.render();
    if (ui?.pauseInto) ui.pauseInto('panelSeq');
    g.audio?.beep?.();
  }

  press(s) {
    if (this.entry.length >= SEQ_LEN) return;
    this.entry.push(s);
    this.game.audio?.click?.();
    this.render();
    if (this.entry.length === SEQ_LEN) setTimeout(() => this.submit(), 380);
  }

  back() { this.entry.pop(); this.render(); }

  submit() {
    const g = this.game;
    if (this.entry.length !== SEQ_LEN) return;
    const ok = this.entry.every((s, k) => s === this.order[k]);
    g.seqTries = (g.seqTries || 0) + 1;
    const el = document.getElementById('seqDisplay');
    if (ok) {
      el?.classList.add('ok');
      g.progress?.addDiary('🕳 Introdujiste la secuencia correcta. El Agujero de los Griever se abrió.');
      g.events?.emit('seq.open', {});
      g.holeOpen = true;
      // V22: no es el final todavía: empieza la Huida por los túneles de CRUEL
      setTimeout(() => {
        g.ui?.showPanel?.(null); g.resume?.();
        if (!g.escape?.begin()) g.win();
      }, 900);
      return;
    }
    // secuencia equivocada: la alarma del Agujero atrae a lo que haya cerca
    el?.classList.add('bad');
    g.audio?.clang?.();
    const c = g.world.cliff;
    if (c) g.noise?.add(c.panel.x, c.panel.y, 70, 'alarm', true);
    g.events?.emit('seq.fail', { tries: g.seqTries });
    setTimeout(() => {
      el?.classList.remove('bad');
      this.entry = [];
      this.render(this.knownCount() < SEQ_LEN ? 'Secuencia incorrecta. La alarma resuena por el Acantilado… Aún te faltan posiciones: mira tu Bitácora.' : 'Secuencia incorrecta. La alarma resuena por el Acantilado…');
    }, 700);
  }

  render(msg = '') {
    const disp = document.getElementById('seqDisplay'), keys = document.getElementById('seqKeys'), info = document.getElementById('seqInfo');
    if (!disp) return;
    disp.classList.remove('ok');
    disp.innerHTML = Array.from({ length: SEQ_LEN }, (_, k) => `<span class="${k < this.entry.length ? 'set' : ''}">${k < this.entry.length ? this.entry[k] : '_'}</span>`).join('');
    if (keys && !keys.childElementCount) {
      for (let s = 1; s <= 8; s++) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'seq-key'; b.textContent = s; b.dataset.s = s;
        b.addEventListener('click', () => this.press(s));
        keys.appendChild(b);
      }
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'seq-key del'; del.textContent = '⌫';
      del.addEventListener('click', () => this.back());
      keys.appendChild(del);
    }
    const ex = this.game.world?.exitBlock?.sector;
    if (keys) for (const b of keys.querySelectorAll('[data-s]')) b.disabled = +b.dataset.s === ex;
    if (info) info.textContent = msg || `Lo que sabes: ${this.pretty()}`;
  }

  /** Pestaña «Secuencia» de la Bitácora: el cuaderno de Teo. */
  renderNotebook(el) {
    if (!el) return;
    const g = this.game, kn = this.known();
    const rows = this.order.map((s, k) => {
      const mv = (g.seqMoves || []).find((m) => m.pos === k);
      const how = kn[k] ? (mv && mv.day < (g.dayCount || 0) ? `visto la noche ${mv.day + 1}` : 'código CRUEL') : (mv ? 'se movió, Teo lo anota al amanecer' : 'aún no se ha movido');
      return `<div class="seq-row ${kn[k] ? 'on' : ''}"><b>${k + 1}.º</b><span class="seq-sec">${kn[k] ? `Sector ${s}` : '¿ ?'}</span><small>${how}</small></div>`;
    }).join('');
    el.innerHTML = `<p class="tiny-note">Cada noche se mueve un sector, siempre en el mismo orden. Ese orden es la clave del panel del Agujero, al final del Acantilado (Sector ${g.world?.exitBlock?.sector || '?'}).</p>${rows}<p class="tiny-note">Cada código CRUEL revela dos posiciones. Teo anota la de cada noche al amanecer.</p>`;
  }
}
