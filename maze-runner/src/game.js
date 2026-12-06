/* =============================================================
   Maze Runner Mobile — bucle de juego, ciclo día/noche y reglas

   v10, siguiendo la lógica de la película:
   - Empiezas subiendo a oscuras en la Caja (el ascensor) hasta que
     se abren las compuertas y apareces en el centro de El Área.
   - De día no hay Grievers: el laberinto es para explorar y
     cartografiar. Sólo muy de vez en cuando uno sale a plena luz.
   - Al anochecer las puertas grandes se cierran (lentas, se puede
     colar uno en el último segundo) y los Grievers salen a cazar;
     El Área queda a salvo tras las puertas. Al amanecer se retiran.
   - Armas (machete, lanza) para defenderte: los Grievers tienen
     vida, se aturden y mueren. Y una mochila para guardar objetos y
     usarlos cuando haga falta.
   ============================================================= */

import { World, T, FL, BIOME } from './world.js';
import { Player } from './player.js';
import { Griever, Item, Flare, WEAPONS, ITEM_DEFS } from './entities.js';
import { Renderer } from './render3d.js';
import { Minimap } from './minimap.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { Combat } from './combat.js';
import { Npc, NPC_NAME } from './npc.js';
import { Progress } from './progress.js';
import { dailySeed, randomSeed, seedLabel } from './rng.js';
import * as Store from './storage.js';

// v12: días largos (10 min) y noches de 3 min. Sin reloj: el cielo avisa.
export const DAY_LEN = 600;
export const NIGHT_LEN = 180;
export const INTRO_LEN = 8.5;

const BAG_STACK = 5;
const POCKET_SLOTS = 2;
const BAG_SLOTS = 8;

const LORE = [
  'Página 1: Desperté sin nombre, solo el eco metálico de la Caja cerrándose sobre mí.',
  'Página 2: Dicen que el Área lleva siglos aquí. Yo llevo tres días y ya no estoy seguro de nada.',
  'Página 3: Los muros se mueven de noche. Lo he visto. Nadie me cree, pero lo he visto.',
  'Página 4: CRUEL no es un nombre, es una promesa. Alguien la escribió con sangre en la piedra.',
  'Página 5: Un Corredor no vuelve dos veces del mismo pasillo. O aprende el patrón, o se queda en él.',
  'Página 6: Soñé con un lugar sin muros. Desperté llorando sin saber por qué.',
  'Página 7: Las puertas se abren cada mañana. Cada mañana, un poco menos de nosotros vuelve a cruzarlas.',
  'Página 8: Si encuentras esto, Corredor: la salida existe. Yo no la encontré. Tú puedes.',
];

const FLASHBACKS = [
  'una voz dice tu nombre… pero no la recuerdas',
  'un pasillo blanco, una puerta, un grito que no es tuyo',
  'el zumbido de una máquina, antes de todo esto',
  'alguien te sostiene la mano. no sabes quién',
  '«CRUEL es bueno». ¿por qué no te lo crees?',
  'el Área ardiendo, en otra vida que no fue la tuya',
];

// textos de la subida en la Caja (segundo de aparición, texto)
const INTRO_LINES = [
  [0.3, 'Oscuridad. Un chirrido de metal. Algo te eleva.'],
  [2.6, 'No recuerdas nada… salvo tu nombre.'],
  [4.3, 'Una luz roja parpadea. La jaula sigue subiendo.'],
  [5.9, '¡CLANG! Se detiene.'],
  [6.8, 'Luz.'],
];

const CAM_NAMES = {
  arms: '🎥 Primera persona (brazos)',
  third: '🎥 Tercera persona',
  first: '🎥 Primera persona (sin cuerpo)',
};

export class Game {
  constructor() {
    this.canvas = document.getElementById('view');
    this.renderer = new Renderer(this.canvas);
    this.input = new Input(this.canvas, {
      stick: document.getElementById('stick'),
      knob: document.getElementById('stickKnob'),
      btnRun: document.getElementById('btnRun'),
      btnFlash: document.getElementById('btnFlash'),
      btnFlare: document.getElementById('btnFlare'),
      btnAction: document.getElementById('btnAction'),
      btnLookBack: document.getElementById('btnLookBack'),
      btnCam: document.getElementById('btnCam'),
      btnAttack: document.getElementById('btnAttack'),
      btnBag: document.getElementById('btnBag'),
      btnDodge: document.getElementById('btnDodge'),
      btnOrbit: document.getElementById('btnOrbit'),
    });
    this.combat = new Combat(this);
    this.hitStop = 0;     // micro-pausa al impactar (s reales)
    this.slowMo = 0;      // cámara lenta tras abatir (s reales)
    this.camKick = null;  // retroceso de cámara {x,y,t}
    this.audio = new Sfx();
    this.on = { toast: null, end: null, region: null, sting: null, bag: null, intro: null, introText: null, hurt: null, dodged: null, talk: null, summary: null };

    this.hudEl = {
      sectorName: document.getElementById('sectorName'),
      doorState: document.getElementById('doorState'),
      barHealth: document.getElementById('barHealth'),
      barStamina: document.getElementById('barStamina'),
      barBattery: document.getElementById('barBattery'),
      flareCount: document.getElementById('flareCount'),
      clock: document.getElementById('clock'),
      clockLabel: document.getElementById('clockLabel'),
      codesChip: document.getElementById('codesChip'),
      notesChip: document.getElementById('notesChip'),
      cycleChip: document.getElementById('cycleChip'),
      weaponChip: document.getElementById('weaponChip'),
      interactHint: document.getElementById('interactHint'),
      damage: document.getElementById('damage'),
      crosshair: document.getElementById('crosshair'),
      threat: document.getElementById('threat'),
      threatArrow: document.querySelector('#threat .arrow'),
      threatLbl: document.querySelector('#threat .lbl'),
      minimapWrap: document.getElementById('minimapWrap'),
      compass: document.getElementById('compass'),
      objective: document.getElementById('objective'),
      btnAttack: document.getElementById('btnAttack'),
      atkIc: document.getElementById('btnAttackIc'),
      atkLb: document.getElementById('btnAttackLb'),
      weapIc: document.getElementById('btnWeaponIc'),
      btnDodge: document.getElementById('btnDodge'),
    };

    this.state = 'menu';
    this.world = null;
    this.player = null;
    this.grievers = [];
    this.items = [];
    this.flares = [];
    this.minimap = null;
    this.intro = null;

    this.time = 0;
    this.cycleT = 0;
    this.isNight = false;
    this.dayFactor = 1;
    this.sunT = 0;
    this.dayCount = 0;
    this.warnStage = 0;
    this.graceTime = 6;
    this.darkAdapt = 0;
    this.adaptMsg = false;
    this.maxSector = 1;
    this.kills = 0;
    this.seed = 0;
    this.runName = 'Corredor';
    this.threat = null;
    this.lastRegionLabel = null;
    this.flowT = 0;
    this.hudT = 0;
    this.mmT = 0;
    this.heartT = 0;
    this.damageFlash = 0;
    this.hitMarker = 0;
    this.quality = 1;

    this._lastTs = 0;
    window.addEventListener('resize', () => this._resizeRenderer());
    requestAnimationFrame((t) => this._frame(t));
  }

  toast(msg, dur = 2.2) { this.on.toast?.(msg, dur); }

  _resizeRenderer() {
    if (!this.canvas) return;
    this.renderer.resize(this.canvas.clientWidth, this.canvas.clientHeight, this.quality);
  }

  /* ---------------------------------------------------------- partida */

  async startRun(opts = {}) {
    this.audio.init();
    this.audio.setEnabled(opts.sound !== false);
    this.runName = (opts.name || 'Corredor').slice(0, 16);
    this.quality = opts.quality || 1;
    this._resizeRenderer();

    const cfg = opts.cfg || Store.getConfig();
    this.cfg = cfg;
    let seed;
    if (opts.seedMode === 'manual') {
      seed = (parseInt(opts.seed, 10) >>> 0) || randomSeed();
    } else if (opts.seedMode === 'daily') {
      seed = dailySeed();
      if (cfg && cfg.url && cfg.key) {
        const online = await Store.sbDailySeedRpc(cfg);
        if (online != null) seed = online >>> 0;
        else Store.sbEnsureDaily(cfg, seed);
      }
    } else {
      seed = randomSeed();
    }
    this.seed = seed >>> 0;

    this.world = new World(this.seed);
    this.player = new Player(this.world);
    const settings = Store.getSettings();
    this.player.applySettings(settings);
    this.input.applySettings(settings);
    this.minimap = new Minimap(document.getElementById('minimap'), this.world);

    this.grievers = []; this.items = []; this.flares = [];
    this.spawnEntities();

    this.time = 0; this.cycleT = 0; this.isNight = false; this.dayFactor = 1; this.sunT = 0; this.warnStage = 0; this.dayCount = 0;
    this.darkAdapt = 0; this.adaptMsg = false; this.maxSector = 1; this.threat = null; this.lastRegionLabel = null;
    this.kills = 0;
    this.dayLen = DAY_LEN;
    this.hints = [];
    this.visited = new Set();
    this.npc = new Npc(this.world);
    this.progress = new Progress(this);
    this.combat.reset();
    this.bloodFx?.clear();
    this._atkMode = null;
    this.hitStop = 0; this.slowMo = 0; this.camKick = null;
    this.input.enabled = true;
    this.input.reset();
    this.state = 'play';
    this.intro = { t: 0, dur: INTRO_LEN, line: -1, doorSnd: false, rumbleT: 0 };
    this.on.intro?.(true);
  }

  /** Salta la subida en la Caja: completa (tests) o hasta el momento en
      que se abren las compuertas (botón "Saltar"). */
  skipIntro(full = false) {
    if (!this.intro) return;
    if (full) { this.endIntro(); return; }
    this.intro.t = Math.max(this.intro.t, this.intro.dur - 2.2);
  }

  endIntro() {
    if (!this.intro) return;
    this.intro = null;
    this.on.intro?.(false);
    this.minimap?.reveal(this);
    this.toast(`☀ BIENVENIDO AL ÁREA — explora, equípate en las chozas y vuelve antes de que se cierren las puertas · semilla ${seedLabel(this.seed)}`, 6);
  }

  quit() {
    this.state = 'menu';
    this.intro = null;
    this.on.intro?.(false);
    this.input.enabled = false;
    this.input.reset();
  }

  pause() { if (this.state === 'play') this.state = 'paused'; }
  resume() { if (this.state === 'paused') this.state = 'play'; }

  applySettings(settings) {
    this.player?.applySettings(settings);
    this.input.applySettings(settings);
    this.audio.setEnabled(settings.sound !== false);
  }

  /* ---------------------------------------------------------- mundo vivo */

  spawnEntities() {
    const w = this.world;
    for (let s = 1; s <= 8; s++) {
      const b = w.blocks.find((x) => x.sector === s);
      const n = b && b.biome !== BIOME.A ? 3 : 2;
      for (let k = 0; k < n; k++) this._spawnGriever(s, FL.SURFACE);
      this._addItem(s, FL.SURFACE, 'battery');
      this._addItem(s, FL.SURFACE, 'battery');
      this._addItem(s, FL.SURFACE, 'flare');
      if (w.rng.chance(0.75)) this._addItem(s, FL.SURFACE, 'medkit');
      if (w.rng.chance(0.5)) this._addItem(s, FL.SURFACE, 'food');
      if (w.rng.chance(0.55)) this._addItem(s, FL.SURFACE, 'arrows');
    }
    for (let k = 0; k < 7; k++) this._spawnGriever(w.rng.int(9), FL.UNDER);
    for (let k = 0; k < 5; k++) this._addItem(w.rng.int(9), FL.UNDER, 'battery');
    for (let k = 0; k < 3; k++) this._addItem(w.rng.int(9), FL.UNDER, 'flare');
    for (let k = 0; k < 2; k++) this._addItem(w.rng.int(9), FL.UNDER, 'medkit');

    const order = [1, 2, 3, 4, 5, 6, 7, 8];
    w.rng.shuffle(order);
    this._addItem(order[0], FL.SURFACE, 'code');
    this._addItem(order[1], FL.SURFACE, 'code');
    this._addItem(w.rng.int(9), FL.UNDER, 'code');

    for (let k = 2; k < 8; k++) this._addItem(order[k], FL.SURFACE, 'note');
    this._addItem(w.rng.int(9), FL.UNDER, 'note');
    this._addItem(w.rng.int(9), FL.UNDER, 'note');

    this.spawnGladeLoot();
  }

  /** Equipo inicial repartido por las chozas del Área: la mochila en la
      casa grande, el machete y la lanza en chozas distintas. */
  spawnGladeLoot() {
    const w = this.world;
    const huts = w.decor?.huts || [];
    if (!huts.length) return;
    const main = huts.find((h) => h.kind === 'main') || huts[0];
    const others = huts.filter((h) => h !== main);
    const at = (i) => others[i] || main;
    const put = (hut, type) => {
      if (!hut.interior.length) return;
      const c = hut.interior[w.rng.int(hut.interior.length)];
      this.items.push(new Item(c.x, c.y, FL.SURFACE, type));
    };
    put(main, 'backpack'); put(main, 'food'); put(main, 'medkit');
    put(at(0), 'machete'); put(at(0), 'battery');
    put(at(1), 'spear'); put(at(1), 'flare');
    put(at(2), 'bow'); put(at(2), 'arrows'); put(at(2), 'medkit');
    put(at(3), 'battery'); put(at(3), 'food'); put(at(3), 'arrows');
  }

  _spawnGriever(region, floor) {
    const c = this.world.randCell(region, floor);
    if (!c) return;
    this.grievers.push(new Griever(c.x, c.y, floor, this.grievers.length));
  }

  _addItem(region, floor, type) {
    const c = this.world.randCell(region, floor);
    if (!c) return;
    this.items.push(new Item(c.x, c.y, floor, type));
  }

  /** Celda libre de un sector lejos del jugador (para que los Grievers
      "salgan" del laberinto, no aparezcan en tu cara). */
  _farCell(floor, minD) {
    const p = this.player, w = this.world;
    let last = null;
    for (let k = 0; k < 40; k++) {
      const region = floor === FL.SURFACE ? 1 + w.rng.int(8) : w.rng.int(9);
      const c = w.randCell(region, floor);
      if (!c) continue;
      last = c;
      if (p.floor !== floor || Math.hypot(c.x - p.x, c.y - p.y) >= minD) return c;
    }
    return last;
  }

  wakeGrieversForNight() {
    for (const g of this.grievers) {
      if (g.floor === FL.UNDER && !g.dead) continue;
      const c = this._farCell(g.floor, 45);
      if (c) g.wake(c.x, c.y, 110);
    }
  }

  retireGrievers() {
    for (const g of this.grievers) if (g.floor === FL.SURFACE && !g.dead) g.sleep();
  }

  /** Como en la película: "un Griever de día… eso nunca había pasado". */
  maybeDayRogue() {
    if (this.dayCount < 1 || Math.random() > 0.35) return;
    const g = this.grievers.find((x) => x.floor === FL.SURFACE && x.dormant);
    if (!g) return;
    const c = this._farCell(FL.SURFACE, 60);
    if (!c) return;
    g.wake(c.x, c.y, 80);
    g.dayRogue = true;
    this.on.sting?.('');
    this.toast('⚠ Algo va mal: un Griever se mueve a plena luz del día…', 4);
  }

  interact() {
    const w = this.world, p = this.player;
    const npc = this.npc;
    if (npc && npc.canTalk && p.floor === FL.SURFACE && Math.hypot(npc.x - p.x, npc.y - p.y) < 3) {
      this.audio.click();
      this.on.talk?.(npc.talk(this));
      return;
    }
    const cx = Math.floor(p.x), cy = Math.floor(p.y);
    const t = w.typeAt(p.floor, cx, cy);
    if (t === T.HATCH_DOWN && p.floor === FL.SURFACE) {
      p.floor = FL.UNDER; this.audio.descend(); this.toast('⬇ Bajas a los túneles CRUEL', 2.4);
    } else if (t === T.HATCH_UP && p.floor === FL.UNDER) {
      p.floor = FL.SURFACE; this.audio.descend(); this.toast('⬆ Subes a la superficie', 2.4);
    } else if (t === T.EXIT) {
      if (p.codes >= 3) this.win();
      else this.toast(`La salida está sellada. Códigos CRUEL: ${p.codes}/3`, 2.6);
    }
  }

  throwFlare() {
    const p = this.player;
    if (p.flares <= 0) return;
    p.flares--;
    const dirX = Math.cos(p.dir), dirY = Math.sin(p.dir);
    this.flares.push(new Flare(p.x + dirX * 0.4, p.y + dirY * 0.4, p.floor, dirX * 7, dirY * 7));
    this.audio.flare();
  }

  /* ---------------------------------------------------------- combate */

  /** Un Griever falló su ataque porque esquivaste a tiempo. */
  onKill() {
    this.progress?.gainXp(12, '');
    this.progress?.discover('kill1', '☠ Tu primer Griever abatido. Ahora el Laberinto sabe que te defiendes.', 30);
    if (this.kills === 5) this.progress?.discover('kill5', '⚔ Cinco Grievers abatidos. En el Área ya hablan de ti.', 50);
  }

  onDodged() {
    this.on.dodged?.();
    this.slowMo = Math.max(this.slowMo, 0.18);
  }

  /* ---------------------------------------------------------- mochila */

  bagCapacity() { return this.player.hasBackpack ? BAG_SLOTS : POCKET_SLOTS; }

  addToBag(type) {
    const inv = this.player.inv;
    const slot = inv.find((s) => s.type === type && s.n < BAG_STACK);
    if (slot) { slot.n++; return true; }
    if (inv.length >= this.bagCapacity()) return false;
    inv.push({ type, n: 1 });
    return true;
  }

  _fullToast() {
    if (this.time - (this._fullT ?? -9) < 3) return;
    this._fullT = this.time;
    this.toast(this.player.hasBackpack ? '🎒 Mochila llena' : '🎒 Bolsillos llenos — busca la mochila en la casa grande del Área', 3);
  }

  useItem(type) {
    const p = this.player;
    const i = p.inv.findIndex((s) => s.type === type);
    const label = ITEM_DEFS[type]?.label || type;
    if (i < 0) { this.toast(`No llevas ${label.toLowerCase()}`, 1.6); return false; }
    if (type === 'medkit') {
      if (p.health >= 100) { this.toast('Ya tienes la vida al máximo', 1.6); return false; }
      p.health = Math.min(100, p.health + 40); this.toast('❤ Botiquín: +40 vida', 1.8);
    } else if (type === 'battery') {
      if (p.battery >= 99) { this.toast('La linterna ya está cargada', 1.6); return false; }
      p.battery = Math.min(100, p.battery + 55); this.toast('🔋 Linterna recargada', 1.8);
    } else if (type === 'food') {
      p.health = Math.min(100, p.health + 15); p.stamina = 100; this.toast('🍖 Ración: resistencia al máximo', 1.8);
    } else return false;
    p.inv[i].n--;
    if (p.inv[i].n <= 0) p.inv.splice(i, 1);
    this.audio.pickup();
    return true;
  }

  equip(weapon) {
    const p = this.player;
    if (!p.weapons.includes(weapon)) return;
    p.weapon = weapon;
    const wp = WEAPONS[weapon];
    this.toast(`${wp.icon} ${wp.name} en la mano`, 1.6);
  }

  cycleWeapon() {
    const p = this.player;
    const i = p.weapons.indexOf(p.weapon);
    this.equip(p.weapons[(i + 1) % p.weapons.length]);
  }

  /** Devuelve true si el objeto se recogió (si no cabe, se queda en el suelo). */
  pickup(item) {
    const p = this.player;
    switch (item.type) {
      case 'code':
        p.codes++; this.audio.code(); this.toast(`🔷 Código CRUEL ${p.codes}/3${p.codes >= 3 ? ' — ¡la salida se ha abierto! Búscala en el mapa' : ''}`, 3.5);
        this.progress?.gainXp(35, 'código CRUEL');
        this.progress?.addDiary(`🔷 Encontraste el código CRUEL ${p.codes}/3.`);
        break;
      case 'note': {
        const line = LORE[Math.min(p.notes, LORE.length - 1)];
        p.notes++;
        p.loreLog = p.loreLog || [];
        p.loreLog.push(line);
        this.audio.code();
        this.toast(`📖 ${line}`, 5.5);
        this.progress?.gainXp(15, '');
        break;
      }
      case 'backpack':
        p.hasBackpack = true; this.audio.pickup();
        this.toast('🎒 ¡Mochila! Ahora cargas hasta 8 tipos de objeto — ábrela con 🎒 o I', 4);
        break;
      case 'arrows': {
        const n = 5 + ((Math.random() * 4) | 0);
        p.arrows = Math.min(40, p.arrows + n); this.audio.pickup();
        this.toast(`🏹 +${n} flechas (${p.arrows})${p.weapons.includes('bow') ? '' : ' — te falta un arco'}`, 2.2);
        break;
      }
      case 'bow':
      case 'machete':
      case 'spear': {
        if (!p.weapons.includes(item.type)) p.weapons.push(item.type);
        p.weapon = item.type; this.audio.pickup();
        const wp = WEAPONS[item.type];
        if (item.type === 'bow') { p.arrows = Math.max(p.arrows, 6); this.toast('🏹 Arco equipado — MANTÉN ⚔ para tensar, suelta para disparar. Más tensión = más daño', 4.5); }
        else this.toast(`${wp.icon} ${wp.name} equipado — toca ⚔ varias veces para encadenar el combo`, 3.5);
        break;
      }
      case 'flare':
        if (p.flares >= 8) { this._fullToast(); return false; }
        p.flares++; this.audio.pickup();
        break;
      default:
        if (!this.addToBag(item.type)) { this._fullToast(); return false; }
        this.audio.pickup();
        this.toast(`+1 ${ITEM_DEFS[item.type]?.label || item.type} → ${p.hasBackpack ? 'mochila' : 'bolsillo'}`, 1.6);
    }
    item.taken = true;
    return true;
  }

  /** Daño al jugador. (kx,ky) = dirección del golpe (del atacante hacia
      ti); force = cuánto te empuja. Sangre en pantalla por el lado del golpe. */
  damagePlayer(n, kx = 0, ky = 0, force = 1, src = null) {
    const p = this.player;
    if (p.health <= 0) return;
    p.health = Math.max(0, p.health - n);
    p.hurtT = 8; p.regenT = 0;
    p.hitT = 0.35;
    p.atk = null; p.draw = 0;
    this.damageFlash = 1;
    this.audio.hurt(); this.audio.flesh?.();
    const w = this.world;
    const kl = Math.hypot(kx, ky);
    if (kl > 0) {
      // empuje en varios pasos (no atraviesa muros), alejándote del atacante
      const total = 1.2 * force, steps = 8;
      for (let i = 0; i < steps; i++) {
        const nx = p.x + (kx / kl) * total / steps, ny = p.y + (ky / kl) * total / steps;
        if (!w.circleBlocked(p.floor, nx, p.y, p.radius)) p.x = nx;
        if (!w.circleBlocked(p.floor, p.x, ny, p.radius)) p.y = ny;
      }
    }
    // ángulo del golpe relativo a la mirada (0 = de frente, +π/2 = derecha)
    const rel = kl > 0 ? Math.atan2(-ky, -kx) - p.dir : 0;
    p.hitDir = rel;
    this.camKick = { x: Math.sin(rel) * 0.05 * force, y: 0.03 * force, t: 0.3, roll: -Math.sin(rel) * 0.07 * force };
    this.hitStop = Math.max(this.hitStop, 0.06);
    if (src) this.combat.splatter(p.x, p.y, 1.3, src.x, src.y, 8);
    this.on.hurt?.(n, rel);
    if (Math.random() < 0.35) {
      const line = FLASHBACKS[(Math.random() * FLASHBACKS.length) | 0];
      this.toast(`⚡ ${line}…`, 2.6);
    }
  }

  _endPayload() {
    return { time: this.time, sector: this.maxSector, notes: this.player.notes, kills: this.kills, mapped: this.minimap?.percentExplored() ?? 0, days: this.dayCount, rank: this.progress?.rankName || '' };
  }

  win() {
    if (this.state !== 'play') return;
    this.state = 'win';
    this.input.enabled = false;
    this.audio.win();
    const entry = { name: this.runName, time: this.time, sector: this.maxSector, date: new Date().toISOString().slice(0, 10) };
    Store.addScore(entry);
    if (this.cfg && this.cfg.url && this.cfg.key) Store.sbSubmit(this.cfg, entry);
    this.on.end?.('win', this._endPayload());
  }

  die() {
    if (this.state !== 'play') return;
    this.state = 'dead';
    this.input.enabled = false;
    this.audio.lose();
    this.on.end?.('dead', this._endPayload());
  }

  /* ---------------------------------------------------------- bucle */

  _frame(ts) {
    const rdt = Math.min(0.05, Math.max(0, (ts - (this._lastTs || ts)) / 1000));
    this._lastTs = ts;
    // hitstop: el mundo se congela unas centésimas al impactar (peso del
    // golpe); cámara lenta breve al abatir a un Griever o esquivar.
    let dt = rdt;
    if (this.state === 'play') {
      if (this.hitStop > 0) { this.hitStop -= rdt; dt = rdt * 0.06; }
      else if (this.slowMo > 0) { this.slowMo -= rdt; dt = rdt * 0.35; }
      if (this.camKick) { this.camKick.t -= rdt; if (this.camKick.t <= 0) this.camKick = null; }
    }
    this.realDt = rdt;
    const dt0 = dt;
    if (this.state === 'play') this.update(dt0);
    if (this.world) this.renderer.render(this);
    if (this.state === 'play' && !this.intro) this.updateHud(dt);
    requestAnimationFrame((t) => this._frame(t));
  }

  updateIntro(dt) {
    const it = this.intro, p = this.player, inp = this.input;
    // en la Caja se puede mirar alrededor (como Thomas), no caminar
    p.dir += inp.consumeLookX();
    p.pitch = Math.max(-0.6, Math.min(0.6, p.pitch + inp.consumeLookY()));
    inp.pollKeyboard();
    const skip = inp.consume('skip') || inp.consume('use');
    for (const k of ['flash', 'flare', 'camToggle', 'camOrbit', 'dodge', 'attack', 'bag', 'lookBack', 'useMed', 'useBat', 'useFood', 'weaponNext']) inp.consume(k);
    if (skip) this.skipIntro(false);

    it.t += dt;
    it.rumbleT -= dt;
    if (it.rumbleT <= 0 && it.t < it.dur * 0.66) { it.rumbleT = 1.5; this.audio.rumble(); }
    if (!it.clangSnd && it.t >= it.dur * 0.68) { it.clangSnd = true; this.audio.clang(); this.on.shake?.(); }
    if (!it.doorSnd && it.t >= it.dur * 0.72) { it.doorSnd = true; this.audio.door(false); }
    let li = -1;
    for (let i = 0; i < INTRO_LINES.length; i++) if (it.t >= INTRO_LINES[i][0]) li = i;
    if (li !== it.line) { it.line = li; this.on.introText?.(li >= 0 ? INTRO_LINES[li][1] : ''); }
    if (it.t >= it.dur) this.endIntro();
  }

  update(dt) {
    if (this.intro) { this.updateIntro(dt); return; }
    this.time += dt;
    this.threat = null;
    const p = this.player, w = this.world, inp = this.input;

    inp.pollKeyboard();
    if (inp.consume('flash')) { p.flashOn = !p.flashOn; this.audio.click(); }
    if (inp.consume('flare')) this.throwFlare();
    if (inp.consume('use')) this.interact();
    if (inp.consume('weaponNext')) this.cycleWeapon();
    if (inp.consume('useMed')) this.useItem('medkit');
    if (inp.consume('useBat')) this.useItem('battery');
    if (inp.consume('useFood')) this.useItem('food');
    inp.consume('skip');
    if (inp.consume('bag')) { this.on.bag?.(); return; }
    if (inp.consume('camToggle')) {
      const mode = this.renderer.toggleCameraMode?.();
      if (mode) this.toast(CAM_NAMES[mode] || '🎥 Cámara', 1.6);
    }
    if (inp.consume('camOrbit')) {
      const v = this.renderer.cycleOrbit?.();
      if (v) this.toast(v, 1.4);
    }

    p.update(dt, inp, this);
    this.combat.update(dt);
    this.updateCycle(dt);

    const dark = !p.flashOn || p.battery <= 0;
    this.darkAdapt = Math.max(0, Math.min(1, this.darkAdapt + (dark ? dt / 3.5 : -dt / 1.2)));
    if (this.darkAdapt >= 0.97 && !this.adaptMsg) { this.adaptMsg = true; this.toast('👁 Tus ojos se adaptan a la oscuridad', 2.6); }
    if (!dark) this.adaptMsg = false;

    // campo de flujo (BFS) hacia el jugador: sólo si hay algún Griever
    // despierto cerca en su piso — de día casi nunca hace falta.
    this.flowT -= dt;
    if (this.flowT <= 0) {
      this.flowT = 0.35;
      const need = this.grievers.some((g) => g.active && g.floor === p.floor && Math.abs(g.x - p.x) + Math.abs(g.y - p.y) < 200);
      if (need) w.computeFlow(p.floor, p.x, p.y, 130);
    }

    for (const g of this.grievers) g.update(dt, this);

    // Teo llega en la Caja: el primer día a los 20 s, luego cada amanecer
    const npc = this.npc;
    if (npc && !npc.present && npc.day !== this.dayCount && !this.isNight) {
      if ((this.dayCount === 0 && this.time > 20) || (this.dayCount > 0 && this.cycleT > 6)) npc.arrive(this);
    }
    npc?.update(dt, this);
    this.progress?.update(dt);

    for (const it of this.items) {
      if (it.taken) continue;
      it.update(dt);
      if (it.floor === p.floor && Math.hypot(it.x - p.x, it.y - p.y) < 1.4) this.pickup(it);
    }

    for (const fl of this.flares) fl.update(dt, w);
    this.flares = this.flares.filter((fl) => !fl.dead);

    this.panic = !!(this.threat && this.threat.d < 18);
    this.hudEl.minimapWrap?.classList.toggle('panic', this.panic);

    this.mmT -= dt;
    if (this.mmT <= 0) { this.mmT = 0.12; this.minimap.reveal(this); this.minimap.draw(this, { panic: this.panic }); }

    const region = w.regionAt(p.floor, p.x, p.y);
    if (p.floor === FL.SURFACE && region >= 1) this.maxSector = Math.max(this.maxSector, region);
    const label = w.regionLabel(p.floor, p.x, p.y);
    if (label !== this.lastRegionLabel) { this.lastRegionLabel = label; this.on.region?.(label); }

    if (p.health < 35 && p.health > 0) {
      this.heartT -= dt;
      if (this.heartT <= 0) { this.audio.heart(); this.heartT = 0.7 + p.health / 60; }
    }

    if (p.health <= 0) this.die();
  }

  updateCycle(dt) {
    const total = DAY_LEN + NIGHT_LEN;
    this.cycleT += dt;
    if (this.cycleT >= total) this.cycleT -= total;
    const night = this.cycleT >= DAY_LEN;
    if (night !== this.isNight) {
      this.isNight = night;
      for (const d of this.world.doors) d.target = night ? 0 : 1;
      this.audio.door(night);
      if (night) {
        this.wakeGrieversForNight();
        this.toast('☾ ANOCHECE — las puertas grandes se cierran. Los Grievers salen al laberinto: sólo El Área es segura.', 4);
      } else {
        this.dayCount++;
        this.retireGrievers();
        this.progress?.onDawn();
        this.toast('☀ Amanece: las puertas se abren y los Grievers vuelven a sus guaridas', 3.5);
        this.maybeDayRogue();
      }
      this.warnStage = 0;
    }
    // sin reloj: el mundo avisa (luz, sonido y frases de ambiente)
    if (!this.isNight) {
      const left = DAY_LEN - this.cycleT;
      if (this.warnStage === 0 && left < 150) { this.warnStage = 1; this.toast('🌇 El sol empieza a bajar sobre los muros…', 3.5); }
      else if (this.warnStage === 1 && left < 75) { this.warnStage = 2; this.audio.rumble(); this.toast('🌇 Las sombras se alargan. Si estás lejos, vuelve ya al Área.', 3.8); }
      else if (this.warnStage === 2 && left < 28) { this.warnStage = 3; this.audio.rumble(); this.toast('⚠ Un crujido de piedra recorre el laberinto… ¡las puertas van a cerrarse!', 3.5); }
    } else {
      const left = total - this.cycleT;
      if (this.warnStage === 0 && left < 40) { this.warnStage = 1; this.toast('🌅 El cielo clarea sobre los muros…', 3); }
    }

    // recorrido del sol a lo largo del día (0 = amanecer, 1 = anochecer)
    this.sunT = this.isNight ? 1 : this.cycleT / DAY_LEN;

    // atardecer largo (90 s) y amanecer de 35 s: la luz es el reloj
    const dusk = 90, dawn = 35;
    const sm = (x) => x * x * (3 - 2 * x);
    if (this.cycleT < DAY_LEN - dusk) this.dayFactor = 1;
    else if (this.cycleT < DAY_LEN) this.dayFactor = 1 - sm((this.cycleT - (DAY_LEN - dusk)) / dusk) * 0.82;
    else if (this.cycleT < total - dawn) this.dayFactor = 0.18;
    else this.dayFactor = 0.18 + sm((this.cycleT - (total - dawn)) / dawn) * 0.82;

    // las puertas se cierran despacio (como en la película, unos 6 s): se
    // puede cruzar mientras quede hueco; abren algo más rápido al amanecer
    for (const d of this.world.doors) {
      if (d.open === d.target) continue;
      if (d.open < d.target) d.open = Math.min(d.target, d.open + 0.25 * dt);
      else d.open = Math.max(d.target, d.open - 0.16 * dt);
    }
  }

  /** Fase del día en palabras (no hay reloj en el Área). */
  phaseLabel() {
    if (this.isNight) return (DAY_LEN + NIGHT_LEN - this.cycleT) < 40 ? '🌅 Amanece' : '☾ Noche';
    const k = this.cycleT / DAY_LEN;
    if (k < 0.08) return '🌅 Amanecer';
    if (k < 0.4) return '☀ Mañana';
    if (k < 0.62) return '☀ Mediodía';
    if (k < 0.85) return '☀ Tarde';
    return '🌇 Atardecer';
  }

  updateHud(dt) {
    this.hudT -= dt;
    this.damageFlash = Math.max(0, this.damageFlash - dt * 4);
    if (this.hudEl.damage) this.hudEl.damage.style.opacity = String(this.damageFlash);
    if (this.hitMarker > 0) this.hitMarker -= dt;
    this.hudEl.crosshair?.classList.toggle('hit', this.hitMarker > 0);
    const pl = this.player;
    if (this.bloodFx) { this.bloodFx.setHealth(pl.health); this.bloodFx.update(this.realDt || dt); }
    const atkB = this.hudEl.btnAttack;
    if (atkB) {
      const bow = pl.weapon === 'bow';
      atkB.classList.toggle('drawing', bow && pl.draw > 0);
      if (bow) atkB.style.setProperty('--draw', pl.draw.toFixed(3));
      if (this._atkMode !== pl.weapon) {
        this._atkMode = pl.weapon;
        const wp = WEAPONS[pl.weapon] || WEAPONS.fists;
        if (this.hudEl.atkIc) this.hudEl.atkIc.textContent = bow ? '🏹' : (pl.weapon === 'fists' ? '👊' : '⚔');
        if (this.hudEl.atkLb) this.hudEl.atkLb.textContent = bow ? 'TENSAR' : 'ATACAR';
        if (this.hudEl.weapIc) this.hudEl.weapIc.textContent = wp.icon;
      }
    }
    this.hudEl.btnDodge?.classList.toggle('cooldown', pl.dodgeCd > 0 || pl.stamina < 12);
    if (this.hudT > 0) return;
    this.hudT = 0.1;

    const p = this.player, w = this.world, e = this.hudEl;
    const total = DAY_LEN + NIGHT_LEN;
    if (e.sectorName) e.sectorName.textContent = w.regionLabel(p.floor, p.x, p.y);
    if (e.doorState) {
      const anyMoving = this.world.doors.some((d) => d.open !== d.target);
      e.doorState.textContent = anyMoving ? (this.isNight ? 'Puertas cerrándose…' : 'Puertas abriéndose…') : (this.isNight ? 'Puertas cerradas' : 'Puertas abiertas');
    }
    if (e.barHealth) e.barHealth.style.width = `${Math.max(0, p.health)}%`;
    if (e.barStamina) e.barStamina.style.width = `${Math.max(0, p.stamina)}%`;
    if (e.barBattery) e.barBattery.style.width = `${Math.max(0, p.battery)}%`;
    if (e.flareCount) e.flareCount.textContent = `x${p.flares}`;

    if (e.cycleChip) e.cycleChip.textContent = this.phaseLabel();
    if (e.codesChip) e.codesChip.textContent = `Códigos ${p.codes}/3`;
    if (e.notesChip) {
      e.notesChip.classList.toggle('hidden', !p.notes);
      if (p.notes) e.notesChip.textContent = `📖 ${p.notes}/8`;
    }
    if (e.weaponChip) {
      const wp = WEAPONS[p.weapon] || WEAPONS.fists;
      e.weaponChip.textContent = p.weapon === 'bow' ? `${wp.icon} ${wp.name} · ${p.arrows} flechas` : `${wp.icon} ${wp.name}`;
    }
    this.minimap?.drawCompass(e.compass, this);

    const cx = Math.floor(p.x), cy = Math.floor(p.y);
    const ct = w.typeAt(p.floor, cx, cy);
    let hint = '';
    const npcNear = this.npc?.canTalk && p.floor === FL.SURFACE && Math.hypot(this.npc.x - p.x, this.npc.y - p.y) < 3;
    if (npcNear) hint = `Pulsa ⚡ para hablar con ${NPC_NAME}`;
    else if (ct === T.HATCH_DOWN) hint = 'Pulsa ⚡ para bajar al subsuelo';
    else if (ct === T.HATCH_UP) hint = 'Pulsa ⚡ para subir a la superficie';
    else if (ct === T.EXIT) hint = p.codes >= 3 ? 'Pulsa ⚡ para escapar' : `Salida sellada (códigos ${p.codes}/3)`;
    if (e.interactHint) { e.interactHint.textContent = hint; e.interactHint.classList.toggle('hidden', !hint); }

    if (e.threat) {
      if (this.threat) {
        const dx = this.threat.x - p.x, dy = this.threat.y - p.y;
        const rel = Math.atan2(dy, dx) - p.dir;
        if (e.threatArrow) e.threatArrow.style.transform = `rotate(${rel}rad)`;
        if (e.threatLbl) e.threatLbl.textContent = this.threat.d < 8 ? '¡ENCIMA!' : 'TE PERSIGUE';
        e.threat.classList.remove('hidden');
        e.threat.classList.toggle('near', this.threat.d < 8);
      } else {
        e.threat.classList.add('hidden');
      }
    }
  }
}
