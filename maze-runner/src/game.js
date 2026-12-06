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
import { dailySeed, randomSeed, seedLabel } from './rng.js';
import * as Store from './storage.js';

export const DAY_LEN = 240;
export const NIGHT_LEN = 120;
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
    });
    this.audio = new Sfx();
    this.on = { toast: null, end: null, region: null, sting: null, bag: null, intro: null, introText: null };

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
    put(at(2), 'food'); put(at(2), 'medkit');
    put(at(3), 'battery'); put(at(3), 'food');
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

  attack() {
    const p = this.player, w = this.world;
    if (p.attackCd > 0) return;
    const wp = WEAPONS[p.weapon] || WEAPONS.fists;
    p.attackCd = wp.cd;
    p.attackT = 0;
    const fx = Math.cos(p.dir), fy = Math.sin(p.dir);
    let best = null, bestD = Infinity;
    for (const g of this.grievers) {
      if (!g.active || g.floor !== p.floor) continue;
      const dx = g.x - p.x, dy = g.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > wp.reach + 0.7) continue;
      const cos = (dx * fx + dy * fy) / (d || 1);
      const ang = Math.acos(Math.max(-1, Math.min(1, cos)));
      if (d > 0.9 && ang > wp.arc) continue;
      if (!w.hasLineOfSight(p.floor, p.x, p.y, g.x, g.y, wp.reach + 1.5)) continue;
      if (d < bestD) { bestD = d; best = g; }
    }
    if (!best) { this.audio.swing(); return; }
    const dmg = wp.dmg * (p.running ? 1.15 : 1);
    const killed = best.takeHit(dmg, p.x, p.y, w);
    this.audio.hit();
    this.hitMarker = 0.2;
    if (killed) {
      this.kills++;
      this.audio.gdie();
      this.toast(`☠ Griever abatido (${this.kills})`, 2.2);
    }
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
      case 'code': p.codes++; this.audio.code(); this.toast(`🔷 Código CRUEL ${p.codes}/3`, 3); break;
      case 'note': {
        const line = LORE[Math.min(p.notes, LORE.length - 1)];
        p.notes++;
        p.loreLog = p.loreLog || [];
        p.loreLog.push(line);
        this.audio.code();
        this.toast(`📖 ${line}`, 5.5);
        break;
      }
      case 'backpack':
        p.hasBackpack = true; this.audio.pickup();
        this.toast('🎒 ¡Mochila! Ahora cargas hasta 8 tipos de objeto — ábrela con 🎒 o I', 4);
        break;
      case 'machete':
      case 'spear': {
        if (!p.weapons.includes(item.type)) p.weapons.push(item.type);
        p.weapon = item.type; this.audio.pickup();
        const wp = WEAPONS[item.type];
        this.toast(`${wp.icon} ${wp.name} equipado — ataca con ⚔ / clic / R`, 3.5);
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

  damagePlayer(n, kx = 0, ky = 0) {
    const p = this.player;
    if (p.health <= 0) return;
    p.health = Math.max(0, p.health - n);
    p.hurtT = 8; p.regenT = 0;
    this.damageFlash = 1;
    this.audio.hurt();
    const w = this.world;
    const nx = p.x - kx * 0.3, ny = p.y - ky * 0.3;
    if (!w.circleBlocked(p.floor, nx, p.y, p.radius)) p.x = nx;
    if (!w.circleBlocked(p.floor, p.x, ny, p.radius)) p.y = ny;
    const line = FLASHBACKS[(Math.random() * FLASHBACKS.length) | 0];
    this.on.sting?.(line);
    this.toast(`⚡ ${line}…`, 2.6);
  }

  _endPayload() {
    return { time: this.time, sector: this.maxSector, notes: this.player.notes, kills: this.kills, mapped: this.minimap?.percentExplored() ?? 0 };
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
    const dt = Math.min(0.05, Math.max(0, (ts - (this._lastTs || ts)) / 1000));
    this._lastTs = ts;
    if (this.state === 'play') this.update(dt);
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
    for (const k of ['flash', 'flare', 'camToggle', 'attack', 'bag', 'lookBack', 'useMed', 'useBat', 'useFood', 'weaponNext']) inp.consume(k);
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
    if (inp.consume('attack')) this.attack();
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

    p.update(dt, inp, this);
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
        this.toast('☀ Amanece: las puertas se abren y los Grievers vuelven a sus guaridas', 3.5);
        this.maybeDayRogue();
      }
      this.warnStage = 0;
    }
    if (!this.isNight) {
      const left = DAY_LEN - this.cycleT;
      if (this.warnStage === 0 && left < 60) { this.warnStage = 1; this.toast('⚠ Queda un minuto: vuelve al Área antes de que anochezca', 3); }
      else if (this.warnStage === 1 && left < 20) { this.warnStage = 2; this.toast('⚠ ¡Las puertas se cierran en 20 s!', 2.8); }
    }

    // recorrido del sol a lo largo del día (0 = amanecer, 1 = anochecer)
    this.sunT = this.isNight ? 1 : this.cycleT / DAY_LEN;

    const fade = 15;
    if (this.cycleT < DAY_LEN - fade) this.dayFactor = 1;
    else if (this.cycleT < DAY_LEN) this.dayFactor = 1 - ((this.cycleT - (DAY_LEN - fade)) / fade) * 0.82;
    else if (this.cycleT < total - fade) this.dayFactor = 0.18;
    else this.dayFactor = 0.18 + ((this.cycleT - (total - fade)) / fade) * 0.82;

    // las puertas se cierran despacio (como en la película, unos 6 s): se
    // puede cruzar mientras quede hueco; abren algo más rápido al amanecer
    for (const d of this.world.doors) {
      if (d.open === d.target) continue;
      if (d.open < d.target) d.open = Math.min(d.target, d.open + 0.25 * dt);
      else d.open = Math.max(d.target, d.open - 0.16 * dt);
    }
  }

  updateHud(dt) {
    this.hudT -= dt;
    this.damageFlash = Math.max(0, this.damageFlash - dt * 4);
    if (this.hudEl.damage) this.hudEl.damage.style.opacity = String(this.damageFlash);
    if (this.hitMarker > 0) this.hitMarker -= dt;
    this.hudEl.crosshair?.classList.toggle('hit', this.hitMarker > 0);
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

    const secsLeft = Math.max(0, Math.ceil(this.isNight ? total - this.cycleT : DAY_LEN - this.cycleT));
    if (e.clock) {
      e.clock.textContent = `${String((secsLeft / 60) | 0).padStart(2, '0')}:${String(secsLeft % 60).padStart(2, '0')}`;
      e.clock.classList.toggle('urgent', !this.isNight && secsLeft < 20);
    }
    if (e.clockLabel) e.clockLabel.textContent = this.isNight ? 'Amanece en' : 'Anochece en';
    if (e.codesChip) e.codesChip.textContent = `Códigos ${p.codes}/3`;
    if (e.notesChip) {
      e.notesChip.classList.toggle('hidden', !p.notes);
      if (p.notes) e.notesChip.textContent = `📖 ${p.notes}/8`;
    }
    if (e.weaponChip) {
      const wp = WEAPONS[p.weapon] || WEAPONS.fists;
      e.weaponChip.textContent = `${wp.icon} ${wp.name}`;
    }
    if (e.cycleChip) e.cycleChip.textContent = this.isNight ? '☾ Noche' : '☀ Día';
    this.minimap?.drawCompass(e.compass, this);

    const cx = Math.floor(p.x), cy = Math.floor(p.y);
    const ct = w.typeAt(p.floor, cx, cy);
    let hint = '';
    if (ct === T.HATCH_DOWN) hint = 'Pulsa ⚡ para bajar al subsuelo';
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
