import { equiparConjunto, CONJUNTOS_PRUEBA, darEquipoTripo } from './arsenal11.js';
import { prepararEnsayo, PERSONAJES, precargarTripo, tripoListo } from './tripo01.js';
import { portada } from './portada06.js';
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

import {layout054} from './recintos.js';
import { g2s03For } from './g2/s03/world/version.js';
import { S03Sector } from './g2/s03/world/sector.js';
import { rollLoot, rollLootAt, countKill } from './loot.js';
import { physicalLoot, collector, dropLoot, takeBag } from './lootdrop.js';
import { stageAt } from './data/territory.js';
import { World, T, FL, BIOME } from './world.js';
import { Expansion } from './expansion.js';
import { Fauna } from './fauna.js';
import { Player } from './player.js';
import { saveRun, clearRun, restoreRun, commitDeath, writeTombstone, getActiveSlot, snapshot } from './save.js';
import { Squad, writeExpedition } from './squad.js';
import { resolveBodies } from './bodies.js';
import { Crew } from './crew.js';
// E2: dificultad, muerte, variantes e integridad (docs/fase2/INFORME_E2.md)
import { refreshPlayerStats, onDawnRules, tryLastBreath, attackSlotFree, chaseSlotFree, huntSlotFree, zonePressure, checkZoneWarning, crateRequirement, coinGain, lootRoll, bossReward, grantRelic, crateRelic, D_OF } from './rules.js';
import { applyDeath, recoverPack, respawnAtCamp } from './death.js';
import { sanitizeGear } from './variants.js';
import { firstTrophy } from './expedition.js';
import { makeInstance, give, reconcile, sanitizeInstances, ensureGear, wearArmor, wear, grantTestArsenal, grantFullArmory, stash, defOf, devSnapshot, devRevert } from './inventory.js';
import { toggleLamp, lampTick } from './lightsources.js';   // M6A (complemento): farol
import { armorMods, shieldStats } from './gearcalc.js';
import { newRunId, isUuid, diffLock, registerRun, checkpoint, bury, flushDeaths } from './integrity.js';
export const GAME_VERSION = 'v24.0';
import { diffOf, scaleGriever, applyLevel } from './rpg.js';
import { Griever, Item, Flare, WEAPONS, ITEM_DEFS, inSafeRoom } from './entities.js';
import { Renderer } from './render3d.js';
import { Minimap } from './minimap.js';
import { BOWS, ARROWS, ARROW_ORDER, SWORDS, HELMETS, CHESTS, DEFAULT_BLADE } from './gearstats.js';
import { Input, QUICK_ACTIONS } from './input.js';
import { Sfx } from './audio.js';
import { EventBus } from './events.js';
import { SoundCues } from './soundcues.js';
import { Haptics } from './haptics.js';
import { DoorRun } from './doorrun.js';
import { Sequence } from './sequence.js';
import { Companion, COMPANION } from './companion.js';
import { Coop } from './coop.js';
import { Siege } from './siege.js';
import { Escape } from './escape.js';
import { Legacy } from './legacy.js';
import { Snares } from './snares.js';
import { fieldRepair } from './crafting.js';
import { LIGHT_DEFS } from './data/lights.js';
import { Navigation } from './ai/nav.js';
import { NoiseField } from './ai/perception.js';
import { Combat } from './combat.js';
import { mod, bonus } from './combatkit.js';
import { SkillRuntime, registerAll as registerSkills, implemented } from './skills.js';
import { Spells } from './spells.js';   // M7B: hechizos del mago (registra sus IMPL antes de registerSkills)
import './specskills.js';   // M7B (E2): habilidades exclusivas de especialización
import { ensureCls, startFresh, autoLearn, apply as clsApplyAll, api as clsApi, killXpFactor } from './classes.js';
import { collect, nearby, clearDockHint } from './suministros06.js';
import { Camp, COIN, armorReduction, ARMOR } from './camp.js';
import { Progress } from './progress.js';
import { Explore } from './explore.js';
import { PkGame } from './pkgame.js';
import { canStand, contextHint, isLocked } from './moveset.js';
import { Discovery } from './discovery.js';
import { dailySeed, randomSeed, seedLabel, makeRng } from './rng.js';
import * as Store from './storage.js';
const DEV_COINS = 999999;   // modo desarrollador: «dinero infinito»
import { PROFILES, resolveProfile, buildCustomProfile } from './profiles.js';
import { SURF_LEVELS } from './data/surfaces.js';
import { Director } from './director.js';
import { TouchUI, setIcon, weaponIcon } from './touchui.js';
const SPIT_CTX = { who: 'player', z: 0, crouch: false };   // 6C: choque de proyectiles con la capa de parkour
import { icon } from './icons.js';
import { Refugios } from './refugios.js';
import { Verdugo } from './verdugo.js';

// v12: días largos (10 min) y noches de 3 min. Sin reloj: el cielo avisa.
export const DAY_LEN = 600;
export const NIGHT_LEN = 180;
export const INTRO_LEN = 8.5;

const EARLY_KILL_GEAR = 0.35;   // M6B-2 §4: Griever normal en la etapa temprana (× la probabilidad de 'kill')
const BAG_STACK = 5;
const POCKET_SLOTS = 2;
const BAG_SLOTS = 8;
registerSkills();   // M7B: registra en el kit de combate las habilidades implementadas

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

/** M5B: icono y texto del botón SALTAR según la acción posible. */
// M6B-1: iconos SVG de src/icons.js (antes, emojis)
const JUMP_LABELS = { jump: ['jump', 'SALTAR'], vault: ['vault', 'SUPERAR'], mantle: ['mantle', 'TREPAR'], hang: ['hang', 'AGARRAR'], climb: ['climb', 'ESCALAR'], up: ['mantle', 'SUBIR'], drop: ['drop', 'SOLTAR'] };

export class Game {
  constructor() {
    this.canvas = document.getElementById('view');
    this.renderer = new Renderer(this.canvas);
    if (this.renderer.setProfile) this.renderer.onProfileChange = (name) => this.on.profile?.(name, true, true);
    // EXP-01C §15: aviso al perder/recuperar el contexto gráfico
    this.renderer.onContextEvent = (kind, down) => this.toast?.(kind === 'lost' ? '⚠ El sistema ha reclamado la memoria gráfica: recuperando la imagen…' : `✔ Imagen recuperada${down ? ` · calidad bajada a ${down} para que no vuelva a pasar` : ''}`, 3);
    this.input = new Input(this.canvas, {
      stick: document.getElementById('stick'),
      knob: document.getElementById('stickKnob'),
      btnRun: document.getElementById('btnRun'),
      btnFlash: document.getElementById('btnFlash'),
      btnFlare: document.getElementById('btnFlare'),
      btnAction: document.getElementById('btnAction'),
      slots: [0, 1, 2, 3].map((i) => document.getElementById(`btnQ${i}`)),
      btnAttack: document.getElementById('btnAttack'),
      btnBag: document.getElementById('btnBag'),
      btnDodge: document.getElementById('btnDodge'),
      btnJump: document.getElementById('btnJump'),
      btnCancelAim: document.getElementById('btnCancelAim'),
    });
    this.combat = new Combat(this);
    this.skills = new SkillRuntime(this);
    this.skills.spells = new Spells(this);   // M7B: hechizos (src/spells.js)
    this.cls = clsApi(this);                // M7B: progresión del personaje (src/classes.js)
    this.hitStop = 0;     // micro-pausa al impactar (s reales)
    this.slowMo = 0;      // cámara lenta tras abatir (s reales)
    this.camKick = null;  // retroceso de cámara {x,y,t}
    this.events = new EventBus();
    this.audio = new Sfx();
    this.audio.attach(this);
    this.cues = new SoundCues(this);
    this.noise = new NoiseField(this);
    this.director = new Director(this); // v20: director de experiencia (sólo presentación)
    this.touchUi = new TouchUI(this);   // M6B-1: iconos, menú «más» y controles según el contexto
    this.doorRun = new DoorRun(this); // V19: cuenta atrás de las puertas (sólo aviso)
    this.seq = new Sequence(this);    // V19: la secuencia de sectores (clave del Agujero)
    this.haptics = new Haptics(this);
    this.coop = new Coop(this);       // M4.3: cooperativo privado (inactivo hasta crear/unirse)
    this.on = { toast: null, end: null, region: null, sting: null, bag: null, intro: null, introText: null, hurt: null, dodged: null, talk: null, summary: null };

    this.hudEl = {
      sectorName: document.getElementById('sectorName'),
      doorState: document.getElementById('doorState'),
      barHealth: document.getElementById('barHealth'),
      barHealthLag: document.getElementById('barHealthLag'),
      hpNum: document.getElementById('hpNum'),
      vbHealth: document.getElementById('vbHealth'),
      vbStamina: document.getElementById('vbStamina'),
      vbBattery: document.getElementById('vbBattery'),
      barStamina: document.getElementById('barStamina'),
      barBattery: document.getElementById('barBattery'),
      vbMana: document.getElementById('vbMana'), barMana: document.getElementById('barMana'), mnNum: document.getElementById('mnNum'),
      flareCount: document.getElementById('flareCount'),
      clock: document.getElementById('clock'),
      clockLabel: document.getElementById('clockLabel'),
      codesChip: document.getElementById('codesChip'),
      lvlChip: document.getElementById('lvlChip'), lvlNum: document.getElementById('lvlNum'), lvlFill: document.getElementById('lvlFill'),
      foeBar: document.getElementById('foeBar'), foeName: document.getElementById('foeName'), foeFill: document.getElementById('foeFill'),
      notesChip: document.getElementById('notesChip'),
      cycleChip: document.getElementById('cycleChip'),
      weaponChip: document.getElementById('weaponChip'),
      interactHint: document.getElementById('interactHint'),
      damage: document.getElementById('damage'),
      acid: document.getElementById('acidFx'),
      crosshair: document.getElementById('crosshair'),
      threat: document.getElementById('threat'),
      threatArrow: document.querySelector('#threat .arrow'),
      threatLbl: document.querySelector('#threat .lbl'),
      minimapWrap: document.getElementById('minimapWrap'),
      mapFull: document.getElementById('mapFull'),   // M5B (anexo): mapa completo sin pausa
      compass: document.getElementById('compass'),
      objective: document.getElementById('objective'),
      coinChip: document.getElementById('coinChip'),
      btnAttack: document.getElementById('btnAttack'),
      atkIc: document.getElementById('btnAttackIc'),
      atkLb: document.getElementById('btnAttackLb'),
      weapIc: document.getElementById('btnWeaponIc'),
      btnDodge: document.getElementById('btnDodge'),
      btnJump: document.getElementById('btnJump'),
      jumpIc: document.getElementById('btnJumpIc'),
      jumpLb: document.getElementById('btnJumpLb'),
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
    this._graphics(Store.getSettings()); // v20: perfil gráfico ya en la pantalla de título

    this._lastTs = 0;
    window.addEventListener('resize', () => this._resizeRenderer());
    requestAnimationFrame((t) => this._frame(t));
    // La portada se monta tras el primer pintado.
    this._fadeEl = document.getElementById('titleFade');
    setTimeout(() => this.initAttract(), 60);
  }

  /** Mundo de la pantalla de título: misma semilla siempre, al atardecer,
      con Los Primeros bebiendo junto a la fogata. */
  initAttract() {
    if (this.attract || this.state !== 'menu') return;
    // Mantener el rodaje antiguo sólo para la prueba de trayectorias M4.2.
    if (new URLSearchParams(location.search).get('rodaje') !== '1') {
      // f7c4: detrás del vídeo no hace falta ningún mundo: se libera el de la
      // partida que acaba de terminar (geometría, flora, ruinas, talleres)
      this.renderer.releaseLevel?.();
      this.attract = portada(this.renderer.cineMode);
      return;
    }
    try {
      const world = new World(0x5eed2013);
      const camp = new Camp(world);
      const a = {
        world, camp, t: 0, attract: true,
        player: { x: world.spawn.x, y: world.spawn.y, dir: 0, pitch: 0, floor: FL.SURFACE, flashOn: false, battery: 0, armor: {} },
        cinematic: true, dayFactor: 0.72, sunT: 0.93, darkAdapt: 0, intro: null, grievers: [], items: [], flares: [], combat: null,
        dayCount: 0, isNight: false, cycleT: DAY_LEN - 100, dayLen: DAY_LEN, rain: 0, time: 0, kills: 0, hints: [], reshuffled: false,
        toast() {}, audio: { rumble() {}, clang() {}, code() {}, pickup() {} },
      };
      a.player.codes = 0; a.player.inv = []; a.player.weapons = ['fists'];
      camp.lastSupplyDay = 0;
      for (const v of camp.vendors) { const s = camp.seats[v.def.seat]; v.x = s.x; v.y = s.y; v.pose = 'sit'; }
      camp.chatT = 2.5;
      this.attract = a;
      this._resizeRenderer();
    } catch (e) { console.warn('título en vivo no disponible', e); }
  }

  toast(msg, dur = 2.2) { this.on.toast?.(msg, dur); }

  _resizeRenderer() {
    if (!this.canvas) return;
    this.renderer.resize(this.canvas.clientWidth, this.canvas.clientHeight, this.quality);
  }

  /* ---------------------------------------------------------- partida */

  async startRun(opts = {}) {
    // M14 §8: se entra con Mateo o Iria ya puestos. Si su cuerpo o el actor con esqueleto aún no han llegado
    // (primer arranque con mala red), fundido a negro con aviso hasta que estén (como mucho 9 s); nunca se
    // enseña entretanto otro protagonista.
    if (this._arrancando) return;
    {
      const pj = PERSONAJES.some((x) => x.id === opts.resume?.player?.personaje) ? opts.resume.player.personaje
        : PERSONAJES.some((x) => x.id === opts.personaje) ? opts.personaje : PERSONAJES[0].id;
      const cuerpo = precargarTripo(pj);
      if (this.renderer?.esperarProtagonista && (!tripoListo(pj) || !this.renderer.actorListo())) {
        this._arrancando = true;
        const fe = this._fadeEl;
        if (fe) { fe.style.opacity = '1'; fe.innerHTML = `<div class="prep-pj">Preparando a ${PERSONAJES.find((x) => x.id === pj).name}…</div>`; }
        try { await this.renderer.esperarProtagonista(cuerpo, 9000); } finally { this._arrancando = false; }
        if (fe) setTimeout(() => { if (fe.style.opacity === '0') fe.innerHTML = ''; }, 400);
      }
    }
    this.setMapLive?.(false);
    this.audio.init();
    this.audio.setEnabled(opts.sound !== false);
    const resume = opts.resume || null;   // v15.2: continuar partida guardada
    this._coopRun = !!opts.coop;          // M4.3: partida cooperativa (guardado aparte)
    this._scored = false;                  // M6B-2: marca de la clasificación ya apuntada en esta partida
    this._expRun = !!opts.expedition && !opts.coop;   // EXTRA: expedición asistida (guardado aparte)
    // URG E1: partida de ensayo (armería). Nunca se guarda, no puntúa, no sube al servidor:
    // nada de lo que se prueba en ella pasa a las partidas normales.
    this._trialRun = !!opts.trial && !opts.coop && !opts.expedition && !resume;
    this.runName = ((resume && resume.runName) || opts.name || 'Corredor').slice(0, 16);
    this.quality = this.renderer.quality || opts.quality || 1;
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
    if (resume) seed = resume.seed;
    this.seed = seed >>> 0;
    if (resume) opts.difficulty = resume.difficulty;
    if (this._expRun || this._trialRun) opts.difficulty = 'normal';   // EXTRA: la expedición no usa las dificultades

    // v15.2: dificultad elegida al empezar (o la de la partida guardada)
    this.difficulty = diffOf(opts.difficulty).id;
    this.diffK = diffOf(this.difficulty);
    this.revivesLeft = this.diffK.revives;
    // E2: identidad del corredor (src/integrity.js). Al continuar se
    // sobrescribe con la de la partida guardada.
    this.runId = newRunId(); this.runCreated = Date.now(); this.saveSeq = 0;
    this.lastDeath = null;
    this.reshuffleLog = [];
    // Arte 05: zorro, lince, oso y terrazas en toda partida individual, también en las
    // guardadas antes (migración: se añaden al final, sin desplazar índices). Los recintos
    // de L4 cambian el trazado: sólo partidas nuevas (layout054). Cooperativo y expedición, no.
    const art053 = !this._coopRun && !this._expRun && (!resume || resume.wx?.art053 !== false);
    // G2 · S03: la Ciudadela en toda partida individual normal (src/g2/s03/world/version.js)
    this.world = new World(this.seed, art053, layout054(resume, art053), { g2s03: g2s03For(resume, art053) });
    // Piloto web optativo, únicamente en una nueva partida individual de prueba.
    this.renderer?.art04?.dispose();
    if (this.renderer?.art04) this.renderer.art04 = null;
    if (!resume && !this._coopRun && !this._expRun && opts.seedMode === 'manual' && this.seed === 4242
        && typeof location !== 'undefined' && /^https?:$/.test(location.protocol)
        && new URLSearchParams(location.search).get('arte04') === '1') {
      try {
        const pilot = await import(new URL('art04/piloto.js', location.href).href);
        this.renderer.art04 = pilot.attach(this);
      } catch (e) { console.warn('Piloto de arte no disponible', e); }
    }
    this.nav = new Navigation(this.world);
    this.player = new Player(this.world);
    this.player.runDiff = this.difficulty;
    this.skills.reset();
    refreshPlayerStats(this); // E2: nivel 1 con los modificadores de la dificultad
    const settings = Store.getSettings();
    this.player.applySettings(settings);
    this.input.applySettings(settings);
    this._volumes(settings);
    this.minimap = new Minimap(document.getElementById('minimap'), this.world);

    this.grievers = []; this.items = []; this.flares = []; this.spits = []; this.acidPools = []; this.acidFx = 0;
    this.dayCount = 0; this.isNight = false;
    this.spawnEntities();
    // M3: criaturas y estado de las Ruinas Exteriores (al final de la lista de Grievers)
    this.wx = new Expansion(this);
    this.verdugo = Verdugo.from(this);   // EXP-01B §5C: el Verdugo del Paso (ronda real; modelo de la M13-B)
    this.fauna = new Fauna(this);   // M6B-1: especies, manadas, guaridas, botín por especie
    this.wx.spawnCreatures();
    // M4B: secretos, recursos, peligros y relatos de los biomas (estado dentro de wx)
    this.disc = new Discovery(this);
    this.disc.applyState();
    this.refugios = new Refugios(this);   // EXP-01B §7: examinar y reparar refugios (estado en wx.state.ref)

    this.time = 0; this.cycleT = 0; this.isNight = false; this.dayFactor = 1; this.sunT = 0; this.warnStage = 0; this.dayCount = 0;
    this.darkAdapt = 0; this.adaptMsg = false; this.maxSector = 1; this.threat = null; this.lastRegionLabel = null;
    this.kills = 0;
    this.dayLen = DAY_LEN;
    this.hints = [];
    this.visited = new Set();
    this.camp = new Camp(this.world);
    this.progress = new Progress(this);
    // v17: restos de los Caídos, trampas, escarabajos, tiza y el rastro de Edda
    this.explore = new Explore(this);
    try { this.explore.generate(); } catch (e) { console.warn('explore.generate', e); }
    // M5B: cofres en alto, miradores, hogueras y marcas personales del mapa
    this.pk = new PkGame(this); this.pkTaken = {}; this.markers = [];
    this.g2 = { s03: { found: {}, visits: 0 } }; this.s03 = new S03Sector(this);   // G2 · S03: estado de la Ciudadela
    this._pkSettle();
    this.rain = 0; this.weather = { next: 140 + Math.random() * 200, until: 0, on: false, thunderT: 8 };
    this.reshuffled = null; this.reshuffleNews = null; this.reshuffleNight = -1; this.exitRevealed = false; this.outro = null;
    this.doorRun?.reset();
    this.seq.reset();
    this.companion = new Companion(this); // V19: Ilan, el corredor que puede caer
    this.siege = new Siege(this);          // V19: la noche del asedio del Área
    // EXTRA: el equipo de la expedición. M6B-1: en la partida normal, el MISMO
    // sistema con reglas 'normal' y el plantel de compañeros (no en cooperativo)
    this.crew = this._coopRun || this._expRun ? null : new Crew(this);
    this.squad = this._coopRun ? null : new Squad(this, this._expRun ? 'expedicion' : 'normal');
    this.holeOpen = false;
    if (this.world) this.world.escapeAlarm = false;
    this.escape = new Escape(this);        // V22: la Huida por los túneles de CRUEL
    this.legacy = new Legacy(this);        // M6B-2: la Cámara del Custodio y las etapas
    this.snares = new Snares(this, Flare, LIGHT_DEFS.antorcha?.duration || 240);   // M6B-2: cepos y antorchas que pone el jugador
    if (this.world?.chamber) this.world.chamber.gateShut = true;
    this.attract?.dispose?.();
    this.attract = null;
    if (this._fadeEl) this._fadeEl.style.opacity = '0';
    this.combat.reset();
    this.bloodFx?.clear();
    this._atkMode = null;
    this.hitStop = 0; this.slowMo = 0; this.camKick = null;
    this.input.enabled = true;
    this.input.reset();
    this.state = 'play';
    this.events.emit('game.start', { seed: this.seed });
    this.intro = { t: 0, dur: INTRO_LEN, line: -1, doorSnd: false, rumbleT: 0 };
    this.on.intro?.(true);
    this._saveT = 0;
    if (resume) {
      try {
        restoreRun(this, resume);
        this._pkSettle(true);   // M5B: partidas de antes: nada dentro de una estructura nueva
        this._afterRestore(resume);
        this.seq.afterLoad(!!resume.game?.seqKnown);
        this.hints = [];
        this.intro = null;
        this.on.intro?.(false);
        this.minimap?.reveal(this);
        if (this.squad?.normal) this.squad.load(resume.squadN || null);
        else if (this.squad) { this.squad.load(resume.squad || null); if (!this.squad.active) this.squad.start(); }
        this.toast(`💾 Partida continuada — día ${(this.dayCount || 0) + 1} · nivel ${this.player.level || 1} · ${this.diffK.name}`, 4);
      } catch (e) {
        console.warn('No se pudo restaurar la partida', e);
        this.toast('⚠ La partida guardada no se pudo cargar del todo; empiezas desde el Área', 4);
      }
    }
    // M12: progresión universal (sin clases, src/classes.js). Partida nueva:
    // atributos de base y técnicas de partida. Partida guardada: se migra
    // la de la 7B (atributos para repartir de nuevo; lo demás se conserva).
    if (!resume) startFresh(this);
    // M12: el personaje (Mateo o Iria) va en la partida; las de antes, Mateo
    if (!PERSONAJES.some((x) => x.id === this.player.personaje)) this.player.personaje = PERSONAJES.some((x) => x.id === opts.personaje) ? opts.personaje : PERSONAJES[0].id;
    precargarTripo(this.player.personaje);   // M14 §8
    // M12: equipo inicial TEMPORAL de las partidas nuevas: Fragua en la mano y Marea en la mochila
    if (!resume && !this._coopRun && !this._expRun && !this._trialRun) {
      darEquipoTripo(this);
      setTimeout(() => this.state === 'play' && this.toast('🗡 Llevas Fragua en la mano. 🌊 Marea, armadura completa, está en tu mochila (Mochila → Equipo): póntela y quítatela cuando quieras.', 7), 9000);
    }
    ensureCls(this.player);
    clsApplyAll(this);
    autoLearn(this, true);
    if (resume && this.player.cls.migrated) {
      const ap = this.player.cls.ap;
      delete this.player.cls.migrated;
      setTimeout(() => this.state === 'play' && this.toast(`✦ Novedad: ya no hay clases. Cualquier arma, armadura o técnica es para ti. Tus atributos se han repartido de nuevo: tienes ${ap} punto${ap === 1 ? '' : 's'} para asignar (P). Conservas nivel, experiencia, objetos, habilidades y dominio.`, 8), 2500);
    }
    this.runLock = diffLock(this.runId, this.difficulty, this.runCreated);
    // E2: registro del corredor en el servidor (sin bloquear: funciona sin red)
    if (!this._coopRun && !this._expRun && !this._trialRun) { registerRun(this); flushDeaths(); }
    // M6A §17: expedición nueva → arsenal de prueba en la reserva (mochila → Equipo)
    if (this._expRun && !resume) { const n = grantTestArsenal(this); if (n) this.toast(`🗡 Arsenal de prueba: ${n} piezas en Mochila → Equipo`, 4); }
    if (this._trialRun) {
      const n = grantFullArmory(this);
      equiparConjunto(this, CONJUNTOS_PRUEBA[0].pieces);   // M11: se empieza con el arsenal nuevo puesto
      prepararEnsayo(this);   // Tripo 01: identidad (Explorador, Mateo o Iria) y Marea, de la última partida de ensayo
      this.player.coins = Math.max(this.player.coins || 0, 5000);
      setTimeout(() => this._trialRun && this.state === 'play' && this.toast(`🧪 Partida de ensayo: ${n} piezas en Mochila → Equipo (examinar, comparar, equipar). Nada de aquí se guarda ni pasa a tus partidas.`, 8), 1200);
    }
    // modo desarrollador (Ajustes): se aplica o se deshace al empezar/continuar
    this._devGod = false; this._devMap = false;
    this.setDev(!!Store.getSettings().dev, true);
  }

  /** Modo desarrollador (Ajustes → Modo desarrollador). Encendido, en una partida
      individual: piezas infinitas, tienda de desarrollo gratis (src/devshop.js),
      reserva grande y, a elegir, invulnerable o mapa entero. La partida queda
      marcada (player.devUsed) y nunca puntúa. Apagado: vuelven tus piezas reales y
      el equipo que llevabas; lo cogido en la tienda de desarrollo desaparece. */
  setDev(on, quiet = false) {
    const p = this.player;
    if (!p) { this._devOn = false; return 0; }
    if (on && !this._coopRun) {
      if (!p.dev) p.dev = { coins: p.coins || 0, snap: devSnapshot(p) };
      p.devUsed = 1;
      this._devOn = true;
      p.coins = DEV_COINS;
      if (!quiet) this.toast('🛠 Modo desarrollador: piezas infinitas y tienda de desarrollo (Mochila → 🛠)', 4);
      this.on.dev?.();
      return 0;
    }
    this._devOn = false; this._devGod = false; this._devMap = false;
    this.on.dev?.();
    if (!p.dev) return 0;
    const n = devRevert(this, p.dev.snap);
    p.coins = p.dev.coins || 0;
    delete p.dev;
    this.syncGear(true);
    if (!quiet || n) this.toast(`🛠 Modo desarrollador apagado: vuelves a la normalidad${n ? ` (${n} pieza${n > 1 ? 's' : ''} de prueba retirada${n > 1 ? 's' : ''})` : ''}`, 4);
    return n;
  }

  /** E2: tras cargar una partida: identidad, variantes válidas y estadísticas. */
  _afterRestore(resume) {
    // la identidad la manda el guardado (o la migración que hizo la interfaz)
    const rid = isUuid(resume.runId) ? resume.runId : isUuid(resume.game?.runId) ? resume.game.runId : null;
    this.runId = rid || (isUuid(this.runId) ? this.runId : newRunId());
    this.runCreated = resume.runCreated || resume.game?.runCreated || resume.savedAt || this.runCreated || Date.now();
    this.saveSeq = Math.max(this.saveSeq || 0, resume.saveSeq || 0);
    const p = this.player;
    p.runDiff = this.difficulty;
    if (p.injury && typeof p.injury !== 'object') p.injury = null;
    const removed = sanitizeGear(this);
    if (removed) console.warn(`E2: ${removed} variante(s) de otra dificultad retiradas al cargar`);
    // M6A: ejemplares (las partidas de antes no los traen: se crean de lo que llevas)
    ensureGear(p);
    sanitizeInstances(this);
    this.syncGear(true);
    for (const k of Object.keys(p.mats || {})) if (!(p.mats[k] >= 0)) p.mats[k] = 0;
    if (!(p.coins >= 0)) p.coins = 0;
    refreshPlayerStats(this);
  }

  /** M6A: concilia los ejemplares con lo que llevas y recalcula lo que el
      peso del equipo cambia (velocidad, aguante, esquiva, ruido, aplomo). */
  syncGear(force = false) {
    const p = this.player;
    if (!p) return;
    const ch = reconcile(this);
    if (ch || force || p._gearVer !== p.gear.ver) {
      p._gearVer = p.gear.ver;
      const M = armorMods(p);
      p.gearMods = M;
      p.stamMods = { regen: M.regen, drain: M.drain };
      this.on.gear?.();
    }
  }

  /** M6A (complemento): farol de cintura (luz de área, manos libres). */
  toggleLamp() { return toggleLamp(this); }

  /** E2: atajo para otros módulos (asedio): reliquia según dificultad. */
  grantRelic(kind, n = 1) { return grantRelic(this, kind, n); }

  /** E2: reglas de la dificultad que consultan los Grievers. */
  attackSlotFree(g) { return attackSlotFree(this, g); }
  chaseSlotFree(g) { return chaseSlotFree(this, g); }   // M5B
  huntSlotFree(g) { return huntSlotFree(this, g); }
  zonePressure(g) { return zonePressure(this, g); }

  /** v15.2: abre/cierra el mapa vivo semitransparente (no pausa). */
  /** M5B (anexo): abre o cierra el mapa completo SIN pausar (semitransparente,
      en el lado contrario al joystick: se sigue caminando). */
  setMapLive(on) {
    on = !!on && this.state === 'play' && !this.intro;
    this.mapLive = on;
    const el = this.hudEl.mapFull;
    el?.classList.toggle('on', on);
    el?.classList.toggle('lefty', this.input?.stickSide === 'right');
    el?.setAttribute('aria-hidden', on ? 'false' : 'true');
    this.hudEl.minimapWrap?.classList.toggle('live', on);
    // M6B-1: el mapa va a pantalla completa POR ENCIMA de los controles: sus
    // gestos nunca llegan al personaje ni a la cámara. Al abrir y al cerrar se
    // sueltan los toques en curso (nada se queda pegado: al cerrar, los
    // controles responden en el acto)
    this.input?._releaseAll?.();
    document.body.classList.toggle('map-open', on);
    if (on) { this._mfT = 0; this.mapView?.open(); }
  }

  /** M5B: guardar en breve (marcas del mapa, cofres en alto): agrupa cambios seguidos. */
  saveSoon() {
    clearTimeout(this._saveSoonT);
    this._saveSoonT = setTimeout(() => { try { this.saveNow(); } catch (e) { console.warn('saveSoon', e); } }, 500);
  }

  /** v15.2: guarda la partida (silencioso). */
  saveNow() {
    // M4.3: en cooperativo NUNCA se escribe en las ranuras individuales
    if (this.coop?.active || this._coopRun) return this.coop?.saveLocal?.() || false;
    if (this._expRun) return this.saveExpedition();
    if (this._trialRun) return false;   // URG E1: la partida de ensayo no se guarda nunca
    const ok = saveRun(this, GAME_VERSION);
    if (ok) checkpoint(this); // E2: Pesadilla: punto de control en el servidor
    return ok;
  }

  /** EXTRA: guardado de la expedición (clave propia; nunca las ranuras). */
  saveExpedition(force = false) {
    if (!this.player || !this.world || this.outro) return false;
    if (!force && (this.intro || !(this.state === 'play' || this.state === 'paused'))) return false;
    try {
      const s = snapshot(this, GAME_VERSION);
      s.expedition = 1; s.slot = 0;
      s.squad = this.squad?.save() || null;
      return writeExpedition(s);
    } catch (e) { console.warn('saveExpedition', e); return false; }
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
    if (this.squad && !this.squad.normal && !this.squad.active) { this.squad.start(); return; }
    this.toast(`☀ BIENVENIDO AL ÁREA — explora, equípate en las chozas y vuelve antes de que se cierren las puertas · semilla ${seedLabel(this.seed)}`, 6);
  }

  quit() {
    this.setMapLive(false);
    if (this.coop?.active) { this.saveNow(); this.coop.stopGame(); }
    if ((this.state === 'play' || this.state === 'paused') && this.player?.health > 0) { if (this.saveNow() && !this._expRun) checkpoint(this, true); }
    this.state = 'menu';
    this.intro = null;
    this.on.intro?.(false);
    this.input.enabled = false;
    this.input.reset();
    // M4.2: al volver al menú vuelve la cinemática del título (no la partida congelada)
    setTimeout(() => this.initAttract(), 60);
  }

  /** M4.3: aviso fijo mientras el invitado espera al anfitrión. */
  _coopWait(on) {
    this._coopWaiting = on;
    const el = document.getElementById('coopWait');
    if (el) el.classList.toggle('hidden', !on);
    if (on) this.input.reset?.();
  }

  pause() { if (this.state === 'play') { this.saveNow(); this.state = 'paused'; this.coop?.hostPause(true); } }
  resume() { if (this.state === 'paused') { this.state = 'play'; this.coop?.hostPause(false); } }

  applySettings(settings) {
    this.player?.applySettings(settings);
    this.input.applySettings(settings);
    this.audio.setEnabled(settings.sound !== false);
    this._volumes(settings);
  }

  /** v19: volúmenes por grupo (maestro, música, efectos, ambiente, interfaz). */
  _volumes(s) {
    const n = (v, d) => (typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(1, v)) : d);
    this.audio.setVolumes?.({ master: n(s.volMaster, 0.8), music: n(s.volMusic, 0.6), sfx: n(s.volSfx, 0.9), amb: n(s.volAmb, 0.8), ui: n(s.volUi, 0.7) });
    this.soundCues = !!s.soundCues;
    // v19.1: distancia de cámara (3ª persona) y vibración
    if (this.renderer) this.renderer.camDistMul = typeof s.camDist === 'number' && isFinite(s.camDist) ? Math.max(0.75, Math.min(1.3, s.camDist)) : 1;
    this.lampRange = typeof s.lampRange === 'number' && isFinite(s.lampRange) ? s.lampRange : 1;   // M6A: alcance del farol
    if (this.renderer) {   // M14 §6: campo de visión, hombro e intensidad de seguimiento
      const nn = (v, d, a, b) => (typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : d);
      this.renderer.camFovMul = nn(s.camFov, 1, 0.8, 1.25);
      this.renderer.camShoulder = ['auto', 'right', 'left', 'center'].includes(s.camShoulder) ? s.camShoulder : 'auto';
      this.renderer.camFollow = nn(s.camFollow, 1, 0.4, 1.6);
    }
    if (this.renderer) this.renderer.camHeightMul = typeof s.camHeight === 'number' && isFinite(s.camHeight) ? Math.max(0.8, Math.min(1.25, s.camHeight)) : 1;
    if (this.haptics) this.haptics.enabled = s.haptics !== false;
    this.showFps = s.showFps !== false;
    this.fpsCap = s.fpsCap === 30 ? 30 : 60;   // URG E1: límite elegido en Ajustes (30 o 60)
    document.getElementById('fpsMeter')?.classList.toggle('hidden', !this.showFps);
    this._graphics(s);
  }

  /** v20: viñeta del director (sólo presentación). */
  _applyMood() {
    const el = this._vigEl || (this._vigEl = document.getElementById('moodVig'));
    if (!el) return;
    const on = this.state === 'play' && !this.intro;
    const v = on ? Math.round(this.director.fx.vignette * 100) / 100 : 0;
    if (v !== this._vigV) { this._vigV = v; el.style.opacity = String(v); }
    const c = this.director.fx.vignetteColor;
    if (c !== this._vigC) { this._vigC = c; el.style.setProperty('--vig', c); }
  }

  /** v20: perfil gráfico, adaptación dinámica, efectos ambientales y sacudidas
      de cámara. El renderer 2D de la versión de un archivo no tiene perfiles. */
  _graphics(s) {
    const n = (v, d) => (typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(1, v)) : d);
    this.camShake = n(s.camShake, 1);
    this.fxAmb = n(s.fxAmb, 1);
    // M5B (anexo): minimapa y mapa completo ajustables
    const num = (v, d, a, b) => (typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : d);
    this.mmZoom = num(s.mmZoom, 34, 16, 70);
    const rs = document.documentElement.style;
    rs.setProperty('--mmK', String(num(s.mmSize, 1, 0.6, 1.6)));
    rs.setProperty('--mmA', String(num(s.mmAlpha, 0.8, 0.3, 1)));
    rs.setProperty('--mfA', String(num(s.mapAlpha, 0.72, 0.3, 1)));
    // M4.2: cinemática del menú (completa, reducida o desactivada)
    if (this.renderer) this.renderer.cineMode = ['full', 'reduced', 'off'].includes(s.cine) ? s.cine : 'full';
    this.attract?.setMode?.(this.renderer?.cineMode);
    const R = this.renderer;
    if (!R) return;
    R.camShake = this.camShake; R.fxAmb = this.fxAmb;
    if (!R.setProfile) return;
    // EXP-01C §15: «Personalizado» se construye con sus ajustes (gfxC) antes de aplicarlo
    const ck = s.gfx === 'custom' ? JSON.stringify(s.gfxC || {}) : '';
    if (s.gfx === 'custom') buildCustomProfile(s.gfxC, SURF_LEVELS);
    const sel = PROFILES[s.gfx] ? s.gfx : 'auto';
    const adaptive = s.gfxAdapt !== false;
    if (sel !== this._gfxSel || adaptive !== this._gfxAdapt || ck !== this._gfxCk) {
      this._gfxSel = sel; this._gfxAdapt = adaptive; this._gfxCk = ck;
      if (sel === 'custom') R.profileName = null;   // se rehace aunque el nombre no cambie
      R.setProfile(resolveProfile(sel), { auto: sel === 'auto', adaptive });
      this.quality = R.quality;
      this.on.profile?.(R.profileName, sel === 'auto');
    }
  }

  /* ---------------------------------------------------------- misiones de los Primeros (v14) */

  /** Deja el objeto de una misión en un sector lejano y lo marca en el mapa. */
  spawnQuestItem(type, owner, label) {
    const w = this.world;
    const used = new Set(Object.values(this.camp?.quests || {}).map((q) => q.sector));
    const cands = [];
    for (let s = 1; s <= 8; s++) {
      const b = w.blocks.find((x) => x.sector === s);
      if (!b || used.has(s)) continue;
      cands.push({ s, d: Math.hypot(b.x0 + b.w / 2 - w.spawn.x, b.y0 + b.h / 2 - w.spawn.y) });
    }
    cands.sort((a, b) => b.d - a.d);
    const pick = cands[(Math.random() * Math.min(3, cands.length)) | 0];
    if (!pick) return null;
    const c = w.randCell(pick.s, FL.SURFACE);
    if (!c) return null;
    const it = new Item(c.x, c.y, FL.SURFACE, type);
    it.owner = owner;
    this.items.push(it);
    const ang = Math.random() * Math.PI * 2, off = 3 + Math.random() * 5;
    this.hints.push({ x: it.x + Math.cos(ang) * off, y: it.y + Math.sin(ang) * off, r: 11, item: it, label });
    return pick.s;
  }

  /** El Acorazado: de noche, si Brann te lo ha pedido, uno de los Grievers
      despiertos se convierte en él (más grande, más vida, más daño). */
  updateElite() {
    const q = this.camp?.quests?.brann;
    if (!q || q.state !== 'active' || !this.isNight) return;
    if (this.grievers.some((g) => g.elite && !g.dead)) return;
    if (this.items.some((it) => it.type === 'alphaplate' && !it.taken)) return;
    const p = this.player;
    let best = null, bd = -1;
    for (const g of this.grievers) {
      if (g.sid || g.floor !== FL.SURFACE || g.dead || g.dormant || !g.active || g.variant === 'palido') continue;   // M3: las de la expansión, no
      const d = Math.hypot(g.x - p.x, g.y - p.y) + (g.variant && g.variant !== 'comun' ? -1000 : 0);
      if (d > bd) { bd = d; best = g; }
    }
    if (!best) return;
    best.elite = true;
    scaleGriever(this, best);
    this.audio.thunder?.();
    this.toast('🩸 Un rugido distinto, más grave, cruza el Laberinto. El Acorazado ha salido (calavera roja en el mapa).', 4.5);
  }

  /* ---------------------------------------------------------- final (v14) */

  /** Al cruzar la salida: unos segundos de luz antes del epílogo. */
  updateOutro(dt) {
    const o = this.outro, p = this.player;
    o.t = (performance.now() - o.start) / 1000; // reloj real: igual dura aunque el móvil vaya lento
    const sp = o.t < 4.5 ? 1.9 : 0.6;
    p.x += Math.cos(p.dir) * sp * dt; p.y += Math.sin(p.dir) * sp * dt;
    p.body = p.dir; p._dirSeen = p.dir;
    p.pitch += (0.12 - p.pitch) * Math.min(1, dt * 0.8);
    const lines = o.lines || this._outroLines();
    for (const [t, txt] of lines) if (o.t >= t && o.line < t) { o.line = t; this.on.introText?.(txt); }
    if (this._fadeEl) {
      this._fadeEl.style.background = '#fff6e4';
      this._fadeEl.style.opacity = String(Math.min(0.92, Math.max(0, (o.t - 2.2) / 4)));
    }
    if (o.t > 12.2 && !o.ended) {
      o.ended = true;
      this.on.outro?.(false);
      if (this._fadeEl) { this._fadeEl.style.opacity = '0'; this._fadeEl.style.background = ''; }
      this.on.end?.('win', this._endPayload());
    }
  }

  /** V22: el epílogo cuenta lo que pasó en la Huida (y con Ilan). */
  _outroLines() {
    const esc = this.escape, c = this.companion;
    const first = esc?.done ? 'La puerta de CRUEL cede. Detrás no hay más túneles.' : 'La puerta se abre. Detrás no hay más muros.';
    let third = 'Muy lejos, a tu espalda, el humo de la fogata sigue subiendo.';
    if (c?.dead && c.fl === FL.UNDER) third = `${COMPANION.name} se quedó en los túneles. Llevas su nombre contigo.`;
    else if (c?.dead) third = `Piensas en ${COMPANION.name}. Su nombre sigue tachado en el Muro.`;
    else if (c && c.fl === FL.UNDER && c.state === 'down') third = `${COMPANION.name} se quedó en el suelo del túnel. No pudiste volver a por él.`;
    else if (c && c.fl === FL.UNDER && esc?.done) third = `${COMPANION.name} sale detrás de ti, jadeando. Lo habéis conseguido los dos.`;
    return [
      [0.6, first],
      [3.4, 'Luz. Demasiada luz. Te escuecen los ojos.'],
      [6.2, third],
      [9.0, 'Una voz, desde arriba: «Sujeto A-2. Fascinante. Que pase el siguiente».'],
    ];
  }

  /* ---------------------------------------------------------- mundo vivo */

  spawnEntities() {
    const w = this.world;
    for (let s = 1; s <= 8; s++) {
      const b = w.blocks.find((x) => x.sector === s);
      // v15.1: un Griever más por sector (las noches son para morir)
      const n = b && b.biome !== BIOME.A ? 4 : 3;
      for (let k = 0; k < n; k++) this._spawnGriever(s, FL.SURFACE);
      this._addItem(s, FL.SURFACE, 'battery');
      this._addItem(s, FL.SURFACE, 'battery');
      this._addItem(s, FL.SURFACE, 'flare');
      if (w.rng.chance(0.75)) this._addItem(s, FL.SURFACE, 'medkit');
      if (w.rng.chance(0.7)) this._addItem(s, FL.SURFACE, 'food');   // v19: sectores más grandes
      if (w.rng.chance(0.55)) this._addItem(s, FL.SURFACE, 'arrows');
    }
    this._spawnPalidos();
    for (let k = 0; k < 7; k++) this._spawnGriever(w.rng.int(9), FL.UNDER);
    for (let k = 0; k < 5; k++) this._addItem(w.rng.int(9), FL.UNDER, 'battery');
    for (let k = 0; k < 3; k++) this._addItem(w.rng.int(9), FL.UNDER, 'flare');
    for (let k = 0; k < 2; k++) this._addItem(w.rng.int(9), FL.UNDER, 'medkit');
    // v15: cajas de suministros de CRUEL (equipo de nivel 5) escondidas en el subsuelo
    for (let k = 0; k < 4; k++) this._addItem(1 + w.rng.int(8), FL.UNDER, 'cruelcrate');

    const order = [1, 2, 3, 4, 5, 6, 7, 8];
    w.rng.shuffle(order);
    this._addItem(order[0], FL.SURFACE, 'code');
    this._addItem(order[1], FL.SURFACE, 'code');
    this._addItem(w.rng.int(9), FL.UNDER, 'code');

    for (let k = 2; k < 8; k++) this._addItem(order[k], FL.SURFACE, 'note');
    this._addItem(w.rng.int(9), FL.UNDER, 'note');
    this._addItem(w.rng.int(9), FL.UNDER, 'note');

    this.spawnGladeLoot();
    // v13: piezas tiradas por el Laberinto (moneda de los Primeros)
    for (let s = 1; s <= 8; s++) {
      for (let k = 0; k < 4; k++) {
        const c = w.randCell(s, FL.SURFACE);
        if (!c) continue;
        const it = new Item(c.x, c.y, FL.SURFACE, 'scrap');
        it.value = 3 + ((Math.random() * 6) | 0);
        this.items.push(it);
      }
    }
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

  _spawnGriever(region, floor, variant) {
    const c = this.world.randCell(region, floor);
    if (!c) return;
    const g = new Griever(c.x, c.y, floor, this.grievers.length);
    g.variant = variant || this._pickVariant(region, floor);
    scaleGriever(this, g);
    this.grievers.push(g);
  }

  /** v19: los Pálidos. Uno por sector; los de los sectores impares acechan
      también de día (agazapados en un callejón), los de los pares sólo
      salen de noche y cazan junto al del sector vecino. */
  _spawnPalidos() {
    const lurk = {};
    for (let s = 1; s <= 8; s++) {
      const c = this._lurkCell(s);
      if (!c) continue;
      const g = new Griever(c.x, c.y, FL.SURFACE, this.grievers.length);
      g.variant = 'palido';
      scaleGriever(this, g);
      g.home = { x: c.x, y: c.y };
      g.dayLurker = s % 2 === 1;
      g.dormant = !g.dayLurker && !this.isNight;
      this.grievers.push(g);
      lurk[s] = g;
    }
    for (let s = 1; s <= 8; s += 2) {
      const a = lurk[s], b = lurk[s + 1];
      if (a && b) { a.partnerId = b.id; b.partnerId = a.id; }
    }
  }

  /** Un rincón oscuro del sector: el sitio más cerrado (callejón sin salida). */
  _lurkCell(sector) {
    const w = this.world;
    let best = null, bs = -1;
    for (let k = 0; k < 48; k++) {
      const c = w.randCell(sector, FL.SURFACE);
      if (!c) continue;
      // hueco de sobra para moverse (nunca pegado al muro)
      if (w.circleBlocked(FL.SURFACE, c.x, c.y, 1.3)) continue;
      // fondo de callejón: muros en casi todas direcciones a 3.6 u
      let n = 0;
      for (let a = 0; a < 16; a++) {
        const an = a * Math.PI / 8;
        if (w.circleBlocked(FL.SURFACE, c.x + Math.cos(an) * 3.6, c.y + Math.sin(an) * 3.6, 0.2)) n++;
      }
      if (n > bs) { bs = n; best = c; }
    }
    return best || w.randCell(sector, FL.SURFACE);
  }

  /** Despierta (o resucita) a un Pálido al anochecer: en su escondite o,
      si es de los nocturnos, junto a su pareja. Nunca encima del jugador. */
  _wakePalido(g) {
    const p = this.player;
    if (!g.dead && !g.dormant) { g.state = 0; g.target = null; return; }
    const mate = this.grievers[g.partnerId];
    let x = g.home.x, y = g.home.y;
    if (!g.dayLurker && mate && !mate.dead) {
      for (let k = 0; k < 10; k++) {
        const a = Math.random() * 6.283, nx = mate.x + Math.cos(a) * 3, ny = mate.y + Math.sin(a) * 3;
        if (!this.world.circleBlocked(FL.SURFACE, nx, ny, 0.8)) { x = nx; y = ny; break; }
      }
    }
    if (Math.hypot(x - p.x, y - p.y) < 25) { const c = this._farCell(FL.SURFACE, 45); if (c) { x = c.x; y = c.y; } }
    const home = g.home;
    g.wake(x, y, 110);
    g.home = home;
    scaleGriever(this, g);
  }

  /** El jugador ha hecho retroceder a un Pálido con la linterna. */
  onPalidoRecoil() {
    if (this._palLightTold) return;
    this._palLightTold = true;
    this.progress?.discover('pal_luz', '🔦 El Pálido se ha encogido ante tu linterna. No soporta la luz: apúntale a la cara o lánzale una bengala.', 20);
  }

  /** v16: qué tipo de Griever nace en cada sitio. Cerca del Área casi
      todos son comunes; más lejos y en el subsuelo aparecen Acechadores,
      Brutos y Escupidores. */
  _pickVariant(region, floor) {
    const r = this.world.rng.next ? this.world.rng.next() : Math.random();
    const deep = floor === FL.UNDER ? 1 : Math.min(1, Math.max(0, (region - 1) / 7));
    // URG E2: más variedad desde el sector 1 (antes 2 de cada 3 eran Grievers comunes):
    // sector 1 ≈ 53 % comunes, sector 8 y subsuelo ≈ 30 %. Misma tirada de azar: el
    // mundo y el orden de la lista no cambian; sólo partidas nuevas (cada guardado lleva su variante).
    const pA = 0.2 + 0.06 * deep, pB = 0.12 + 0.1 * deep, pE = 0.15 + 0.07 * deep;
    if (r < pA) return 'acechador';
    if (r < pA + pB) return 'bruto';
    if (r < pA + pB + pE) return 'escupidor';
    return 'comun';
  }

  /** Primera vez que te caza un tipo nuevo: qué es y cómo pelear con él. */
  onVariantSeen(g) {
    if(g.form){
      const advice={
        bruto:'Rodéalo. Golpea el flanco al terminar el ataque.',
        escupidor:'Cuando brille, muévete de lado y evita el ácido.',
        acechador:'Esquiva su salto de lado y contraataca al caer.',
        comun:'Guarda resistencia para esquivar y ataca al recuperarse.'
      };
      this.progress?.discover?.('forma_'+g.form,g.gName+' · '+advice[g.variant]+(g.watch||g.guardian?' Protege un trofeo único.':''),15);
      return;
    }
    const tips = {
      acechador: '🦂 ACECHADOR — pequeño y rapidísimo, salta sobre ti desde lejos. Cuando se agazape, ESQUIVA de lado y golpéalo al caer.',
      bruto: '🛡 BRUTO — coraza de metal por delante: de frente casi no le haces nada. Rodéalo y golpea los costados o la espalda. Cuando se alce, ALÉJATE: su pisotón golpea alrededor.',
      palido: '🩶 PÁLIDO — carne gris, sin ojos: te encuentra por el oído. De día acecha agazapado en los callejones: pasa ANDANDO o agachado. De noche caza en pareja. Odia la luz: la linterna en la cara o una bengala lo hacen recular.',
      escupidor: '🧪 ESCUPIDOR — guarda las distancias y escupe ácido con la cola. Muévete de lado cuando se le ilumine el saco, no pises el charco y acórtale distancia o usa el arco.',
    };
    const t = tips[g.variant];
    if (!t) return;
    if (this.progress) this.progress.discover('gv_' + g.variant, t, 25);
    else this.toast(t, 5);
  }

  /** Bolas de ácido en vuelo y charcos en el suelo. */
  updateSpits(dt) {
    const p = this.player, w = this.world;
    const spits = this.spits || (this.spits = []);
    const pools = this.acidPools || (this.acidPools = []);
    for (const s of spits) {
      s.t += dt;
      s.vh -= 14 * dt;
      const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt;
      s.h += s.vh * dt;
      // 6C: los obstáculos de parkour (cajas, losas, túneles) sólo paran el proyectil si vuela por debajo de su altura
      const pk0 = w.pkCtx; w.pkCtx = SPIT_CTX; SPIT_CTX.z = s.h;
      const wall = w.circleBlocked(s.floor, nx, ny, 0.15);
      w.pkCtx = pk0;
      if (!wall) { s.x = nx; s.y = ny; }
      // impacto directo en el corredor
      if (s.floor === p.floor && p.health > 0 && s.h > (p.z || 0) - 0.3 && s.h < (p.z || 0) + 2.1 && Math.hypot(p.x - s.x, p.y - s.y) < 0.75) {   // G2-S03: a la altura del corredor (en un adarve, lo de abajo pasa por debajo)
        s.dead = true;
        if (this.combat?.invulnerable) this.onDodged?.(null);
        else if (s.web) {
          // M6C (E2): el hilo de la araña pega: frena unos segundos (player.js), casi no hace daño
          this.damagePlayer(s.dmg, s.vx, s.vy, 0.2, { x: s.x - s.vx * 0.1, y: s.y - s.vy * 0.1 });
          if (!(p.webT > 0)) this.toast('🕸 ¡Un hilo te ha pegado! Vas más lento unos segundos', 1.8);
          p.webT = Math.max(p.webT || 0, 3.2);
        } else {
          this.damagePlayer(s.dmg, s.vx, s.vy, 0.6, { x: s.x - s.vx * 0.1, y: s.y - s.vy * 0.1 });
          p.acidT = Math.max(p.acidT || 0, 3);
          this.toast('🧪 ¡Ácido! Te quema unos segundos', 1.6);
        }
      }
      if (!s.dead && (s.h <= 0.05 || wall || s.t > 4)) {
        s.dead = true;
        if (s.web) (this.webs || (this.webs = [])).push({ x: s.x, y: s.y, floor: s.floor, t: 0, life: 14, r: 1.25 });
        else pools.push({ x: s.x, y: s.y, floor: s.floor, t: 0, life: 5.5, r: 1.35 });
        this.audio.splat?.(s.x, s.y);
      }
    }
    this.spits = spits.filter((s) => !s.dead);
    for (const pl of pools) {
      pl.t += dt;
      if (pl.floor === p.floor && pl.t < pl.life - 0.6 && Math.hypot(p.x - pl.x, p.y - pl.y) < pl.r * 0.9) p.acidT = Math.max(p.acidT || 0, 0.8);
    }
    this.acidPools = pools.filter((pl) => pl.t < pl.life);
    // M6C (E2): telas en el suelo (pegan al pisarlas) y veneno de serpiente
    if (this.webs?.length) {
      for (const wb of this.webs) {
        wb.t += dt;
        if (wb.floor === p.floor && (p.z || 0) < 0.4 && Math.hypot(p.x - wb.x, p.y - wb.y) < wb.r * 0.85) p.webT = Math.max(p.webT || 0, 0.6);
      }
      this.webs = this.webs.filter((wb) => wb.t < wb.life);
    }
    if (p.webT > 0) p.webT -= dt;
    if (p.poisonT > 0 && p.health > 0) {
      p.poisonT -= dt;
      p.health = Math.max(0, p.health - 2.2 * dt * (1 - armorReduction(p) * 0.3));
      p.hurtT = 8; p.regenT = 0;
    }
    if (p.acidT > 0 && p.health > 0) {
      p.acidT -= dt;
      p.health = Math.max(0, p.health - 3.2 * dt * (1 - armorReduction(p) * 0.5));
      p.hurtT = 8; p.regenT = 0;
      this.acidFx = Math.min(1, (this.acidFx || 0) + dt * 4);
    } else this.acidFx = Math.max(0, (this.acidFx || 0) - dt * 2);
  }

  _addItem(region, floor, type) {
    const c = this.world.randCell(region, floor);
    if (!c) return;
    const it = new Item(c.x, c.y, floor, type);
    // v15: algunos carcajes traen flechas especiales (más en el subsuelo)
    if (type === 'arrows') {
      const r = this.world.rng.next ? this.world.rng.next() : Math.random();
      const deep = floor === FL.UNDER ? 0.12 : 0;
      it.kind = r < 0.62 - deep ? 'flecha_comun' : r < 0.76 - deep ? 'flecha_hueso' : r < 0.87 - deep / 2 ? 'flecha_aguijon' : r < 0.95 ? 'flecha_incendiaria' : 'flecha_silbadora';
    }
    this.items.push(it);
  }

  /** Cambia el tipo de flecha (sólo entre las que tienes). */
  cycleArrow() {
    const p = this.player;
    const have = ARROW_ORDER.filter((id) => id === 'flecha_comun' ? p.arrows > 0 : (p.ammo[id] || 0) > 0);
    if (!have.length) { this.toast('🏹 No tienes flechas', 1.4); return; }
    const i = have.indexOf(p.arrowType);
    p.arrowType = have[(i + 1) % have.length];
    const d = ARROWS[p.arrowType];
    this.audio.click();
    this.toast(`🏹 ${d.name} — ${d.desc}`, 3.2);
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
      if (g.sid || g.bossId) continue;   // M3: las de la expansión (M6B-2: y el Custodio) las gestiona Expansion (y no gastan el azar de la Región 1)
      if (g.floor === FL.UNDER && !g.dead) continue;
      if (g.variant === 'palido') { if (g.home) this._wakePalido(g); continue; }
      const c = this._farCell(g.floor, 45);
      if (c) { g.wake(c.x, c.y, 110); scaleGriever(this, g); }
    }
  }

  retireGrievers() {
    for (const g of this.grievers) {
      if (g.sid || g.floor !== FL.SURFACE || g.dead) continue;
      // al amanecer el Pálido de día vuelve a su escondite; el nocturno se esfuma
      if (g.variant === 'palido' && g.dayLurker) { if (g.state === 0) g.target = null; continue; }
      g.sleep();
    }
  }

  /** Como en la película: "un Griever de día… eso nunca había pasado". */
  maybeDayRogue() {
    if (this.dayCount < 1 || Math.random() > 0.35) return;
    const g = this.grievers.find((x) => !x.sid && x.floor === FL.SURFACE && x.dormant && x.variant !== 'palido');
    if (!g) return;
    const c = this._farCell(FL.SURFACE, 60);
    if (!c) return;
    g.wake(c.x, c.y, 80);
    scaleGriever(this, g);
    g.maxHp = g.hp = Math.round(g.maxHp * 0.75); // aturdido por la luz del día
    g.dayRogue = true;
    this.on.sting?.('');
    this.toast('⚠ Algo va mal: un Griever se mueve a plena luz del día…', 4);
  }

  interact() {
    const w = this.world, p = this.player;
    if (this.companion?.interact(p)) return;
    if (this.camp && collect(this.camp, this)) return;
    const v = this.camp?.nearest(p);
    if (v) {
      this.audio.click();
      this.on.talk?.(this.camp.talk(this, v));
      return;
    }
    if (this.s03?.interact()) return;      // G2 · S03: grieta, refugio, contrapeso, torno, anillos…
    if (this.legacy?.interact()) return;   // M6B-2: sala antigua, sello, montacargas, escalera de vuelta
    if (this.refugios?.interact()) return;   // EXP-01B §7: examinar o reparar un refugio
    if (this.pk?.interact()) return;    // M5B: cofres en alto, descansar junto al fuego
    if (this.explore?.interact()) return;
    if (this.disc?.interact()) return; // M4B: secretos, recursos, restos, altares…
    if (this.fauna?.interact()) return;   // M6B-1: guaridas y alijos de los callejones
    if (this.wx?.interact()) return;   // M3: cofres, palancas, grietas… de las Ruinas Exteriores
    const cx = Math.floor(p.x), cy = Math.floor(p.y);
    const t = w.typeAt(p.floor, cx, cy);
    if (t === T.HATCH_DOWN && p.floor === FL.SURFACE) {
      p.floor = FL.UNDER; this.audio.descend(); this.audio.underWarn?.();
      if (!this._underTold) {
        this._underTold = true;
        this.toast('⬇ Los túneles de CRUEL. Aquí abajo siempre es de noche: sigue las lámparas rojas. El círculo verde junto a la escotilla es una SALA SEGURA', 6);
      } else this.toast('⬇ Bajas a los túneles CRUEL — vuelve al círculo verde si te persiguen', 3);
    } else if (t === T.HATCH_UP && p.floor === FL.UNDER && this.escape?.active) {
      this.audio.clang?.(); this.toast('🔒 La escotilla está sellada. CRUEL ha cerrado el subsuelo: sólo queda la salida. ¡Sigue las luces blancas!', 3);
    } else if (t === T.HATCH_UP && p.floor === FL.UNDER) {
      p.floor = FL.SURFACE; this.audio.descend(); this.toast('⬆ Subes a la superficie', 2.4);
    } else if (t === T.EXIT || this.nearSeqPanel()) {
      this.seq.openPanel();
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

  /** M5B: piedra-señuelo. Vuela hasta 16 u hacia donde miras (se para en los
      muros) y al caer hace un ruido que las criaturas van a investigar.
      Piedras sueltas hay en todas partes: sólo hay que esperar a recoger otra. */
  throwStone() {
    const p = this.player, w = this.world;
    if (!p || p.health <= 0 || p.resting || isLocked(p)) return;
    if ((this._stoneCd || 0) > this.time) { this.toast('🪨 Buscando otra piedra…', 0.9); return; }
    this._stoneCd = this.time + 3.5;
    const a = p.dir, dx = Math.cos(a), dy = Math.sin(a);
    let x = p.x, y = p.y, d = 0;
    for (; d < 16; d += 0.4) {
      const nx = x + dx * 0.4, ny = y + dy * 0.4;
      if (w.isBlocked(p.floor, Math.floor(nx), Math.floor(ny), true)) break;
      x = nx; y = ny;
    }
    (this.stones || (this.stones = [])).push({ x, y, floor: p.floor, t: 0.18 + d * 0.035, hitWall: d < 16 });
    this.audio.play?.('player.cloth', { x: p.x, y: p.y, z: 1, floor: p.floor, noOcc: true });
    if (!this._stoneTip) { this._stoneTip = true; this.toast('🪨 Al caer, la piedra hace ruido: los Grievers van a mirar allí', 3); }
  }
  _updateStones(dt) {
    const L = this.stones; if (!L?.length) return;
    for (let i = L.length - 1; i >= 0; i--) {
      const s = L[i]; s.t -= dt;
      if (s.t > 0) continue;
      L.splice(i, 1);
      this.noise?.add(s.x, s.y, 26, 'stone', true);
      this.audio.thunk?.(s.x, s.y, 'stone');
      this.combat?.sparkBurst?.(s.x, s.y, 0.2, s.floor, 6, 0xb0a490);
    }
  }

  /* ---------------------------------------------------------- combate */

  /** Un Griever falló su ataque porque esquivaste a tiempo. */
  onKill(gr) {
    // M6B-2: el Custodio no deja el botín de un Griever: deja el Arcón (src/legacy.js)
    if (gr?.bossId) { countKill(this, gr); this.legacy?.onBossKill(gr); return; }
    // G2·S03: el Guardián de la Brecha tiene su propia recompensa (src/g2/s03/world/director.js); no es el Custodio
    if (gr?.g2boss) { countKill(this, gr); this.s03?.director?.onGuardianKill(gr); return; }
    const prize = gr && firstTrophy(gr);
    if (prize && gr.cid && this.wx?.state?.kills?.[gr.cid] == null) {
      const rar = this.difficulty==='facil'||!gr.verdugo && gr.danger<4?'epico':'legendario';
      const inst = makeInstance(this.player,prize,{rar,from:'guardian',mode:this.difficulty});
      if (inst) {
        const name = defOf(prize).name;
        if (physicalLoot(this)) dropLoot(this,gr.x,gr.y,gr.floor,[{k:'inst',inst}],{name:gr.gName,src:'kill'});
        else give(this,inst);
        this.progress?.discover?.('puesto_'+gr.cid,'✦ '+gr.gName+' cayó. Trofeo: '+name+'.',35);
        if (!gr.guardian) this.toast('✦ '+gr.gName+' · '+name+(physicalLoot(this)?' en la bolsa del suelo.':''),5);
      }
    }
    if(gr?.spec) this.encounters?.afterKill?.(gr);
    this.wx?.onKill(gr);   // M3: las criaturas de la expansión vuelven otro día (el guardián, nunca)
    // M6B-1: las especies tienen su propio botín (región, nivel, dificultad)
    if (gr?.spec) {
      countKill(this, gr);
      this.fauna?.onKill(gr);
      if (this.coop?.active) { if (this.coop.host) this.coop.kill(gr, this.coop.me); }
      else this.progress?.gainXp((gr.xpVal || 10) * killXpFactor(this.player, gr), gr.level ? `${gr.V?.name} nv ${gr.level}` : '');
      this.progress?.discover('spkill1', `🗡 Tu primera presa de las Ruinas Exteriores: ${gr.V?.name}. Cada especie deja lo suyo (piel, carne, metal…).`, 15);
      return;
    }
    // v13: deja piezas de caparazón que puedes arrancar (moneda de los Primeros)
    if (gr) {
      const pal = gr.variant === 'palido';
      const it = new Item(gr.x, gr.y, gr.floor, 'scrap');
      it.value = pal ? 5 + ((Math.random() * 5) | 0) : 10 + ((Math.random() * 7) | 0);
      if (gr.elite) it.value += Math.round(30 * bossReward(this));   // E2: botín de jefe por dificultad
      this.items.push(it);
      // v17: materiales para la forja de Brann
      const m = this.player.mats;
      if (m) {
        const got = [];
        if (pal) { const n = 1 + (Math.random() < 0.5 ? 1 : 0); m.cuero += n; got.push(`🩶 ${n} de piel pálida (cuero)`); }
        else if (lootRoll(this, 0.55) || gr.elite) { m.aguijon++; got.push('🦂 aguijón'); }
        if (gr.variant === 'bruto' || gr.elite) { m.hierro += 2; got.push('🔩 2 placas de hierro'); }
        if (gr.variant === 'escupidor' && lootRoll(this, 0.6)) { m.cuero++; got.push('🟫 cuero ácido'); }
        // E2: reliquias de la dificultad (nunca en Fácil; el corazón, sólo en Pesadilla)
        if (gr.elite && crateRelic(this)) got.push('◆ esquirla templada');
        if (gr.elite && grantRelic(this, 'corazon')) got.push('🩸 corazón de Acorazado');
        if ((gr.elite || gr.guards) && Math.random() < (gr.elite ? 1 : stageAt(this, gr.floor, gr.x, gr.y).frag * 2)) { m.vestigio = (m.vestigio || 0) + 1; got.push('✧ vestigio de los exploradores'); }
        if (got.length) this.toast(`Arrancas ${got.join(' · ')}`, 2.2);
      }
      // M6A: Brutos, élites y guardianes pueden dejar equipo (y las armas únicas ligadas a ellos)
      countKill(this, gr);
      if (!prize && (gr.variant === 'bruto' || gr.elite || gr.guards)) {
        // M6B-2: nivel y techo de rareza por la etapa territorial; el equipo queda en el suelo (src/lootdrop.js)
        const phys = physicalLoot(this), drop = [];
        const gt = rollLootAt(this, 'kill', gr.floor, gr.x, gr.y, { bonus: gr.elite ? 2 : gr.guards ? 1 : 0, variant: gr.variant, elite: !!gr.elite, guardian: !!gr.guards, force: !!(gr.elite || gr.guards), ...(gr.elite ? { basic: false, maxRar: 'legendario' } : {}), ...(phys ? { to: collector(drop) } : {}) });
        if (phys && drop.length) dropLoot(this, gr.x, gr.y, gr.floor, drop, { src: 'kill' });
        else if (gt) setTimeout(() => this.toast(`🗡 Botín: ${gt}`, 3.2), 1400);
      }
      // M6B-2 §4: en la etapa temprana, cualquier Griever puede dejar una pieza básica
      // (armas sencillas y armadura ligera: la etapa limita el nivel y la rareza)
      else if (!prize && stageAt(this, gr.floor, gr.x, gr.y).stage === 'temprana') {
        const phys = physicalLoot(this), drop = [];
        const gt = rollLootAt(this, 'kill', gr.floor, gr.x, gr.y, { variant: gr.variant, chanceMul: EARLY_KILL_GEAR, ...(phys ? { to: collector(drop) } : {}) });
        if (phys && drop.length) dropLoot(this, gr.x, gr.y, gr.floor, drop, { src: 'kill' });
        else if (gt) setTimeout(() => this.toast(`🗡 Botín: ${gt}`, 3.2), 1400);
      }
      if (gr.elite) {
        const pl = new Item(gr.x + 0.6, gr.y + 0.4, gr.floor, 'alphaplate');
        pl.owner = 'brann';
        this.items.push(pl);
        this.toast('⚜ ¡El Acorazado ha caído! Arráncale una placa y llévasela a Brann.', 4);
        this.slowMo = Math.max(this.slowMo, 0.9);
      }
    }
    // M4.3: en cooperativo la XP la registra el anfitrión una sola vez y la reparte
    if (this.coop?.active) { if (this.coop.host && gr) this.coop.kill(gr, this.coop.me); }
    else this.progress?.gainXp((gr?.xpVal || 20) * killXpFactor(this.player, gr), gr?.level ? `${gr.gName || gr.V?.name || 'Griever'} nv ${gr.level}` : '');
    if (gr?.variant === 'palido') { this.progress?.discover('pal_kill', '🩶 Has abatido a un Pálido. Su piel gris sirve de cuero en la forja de Brann.', 25); return; }
    this.progress?.discover('kill1', '☠ Tu primer Griever abatido. Ahora el Laberinto sabe que te defiendes.', 30);
    if (this.kills === 5) this.progress?.discover('kill5', '⚔ Cinco Grievers abatidos. En el Área ya hablan de ti.', 50);
  }

  onDodged(src = null) {
    this.combat?.perfectDodge?.(src);   // M7A: esquiva justa → contraataque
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

  /** Agacharse: más lento y casi silencioso; a oscuras y quieto, un Griever
      que no te esté persiguiendo no te ve (esconderse). */
  toggleCrouch() {
    const p = this.player;
    if (p.crouch && !canStand(p, this)) { this.toast('🧎 No cabes de pie: sal de debajo primero', 1.4); return; }   // M5B: techo bajo
    if (isLocked(p)) return;
    p.crouch = !p.crouch;
    p._autoCrouch = false;   // C0: a mano manda el jugador
    if (p.crouch) p.runToggleWas = this.input.runToggle;
    this.input.runToggle = false;
    this.input.els.btnRun?.classList.remove('on');
    this.audio.click();
    if (p.crouch && !this._crouchTip) { this._crouchTip = true; this.toast('🧎 Agachado: casi no haces ruido. Quieto y con la luz apagada, te escondes', 3.2); }
  }

  useItem(type) {
    const p = this.player;
    const i = p.inv.findIndex((s) => s.type === type);
    const label = ITEM_DEFS[type]?.label || type;
    if (i < 0) { this.toast(`No llevas ${label.toLowerCase()}`, 1.6); return false; }
    if (type === 'medkit') {
      if (p.health >= p.maxHealth && !(p.poisonT > 0)) { this.toast('Ya tienes la vida al máximo', 1.6); return false; }
      const cured = p.poisonT > 0; p.poisonT = 0;   // M6C (E2): el botiquín corta el veneno
      p.health = Math.min(p.maxHealth, p.health + 40); this.toast(cured ? '❤ Botiquín: +40 vida y fuera el veneno' : '❤ Botiquín: +40 vida', 1.8);
    } else if (type === 'battery') {
      if (p.battery >= 99) { this.toast('La linterna ya está cargada', 1.6); return false; }
      p.battery = Math.min(100, p.battery + 55); this.toast('🔋 Linterna recargada', 1.8);
    } else if (type === 'food') {
      p.health = Math.min(p.maxHealth, p.health + 15); p.stamina = p.maxStamina; this.toast('🍖 Ración: resistencia al máximo', 1.8);
    } else if (type === 'kit_afilar' || type === 'kit_remiendo') {
      // M6B-2 §28: reparación de campo (sin estación, con un kit fabricado)
      if (!fieldRepair(this, type)) { this.toast(type === 'kit_afilar' ? 'El arma que llevas no necesita afilado' : 'Tu armadura no necesita remiendos', 1.8); return false; }
      this.syncGear?.();
      this.toast(type === 'kit_afilar' ? '🪨 Arma afilada: recupera parte de su durabilidad' : '🧵 Armadura remendada: recupera parte de su durabilidad', 2);
    } else if (type === 'antorcha') {
      // M6B-2 §32: se clava en el suelo delante de ti y arde 4 minutos
      // (src/data/lights.js · antorcha). Las criaturas evitan su fuego.
      if (!this.snares?.plantTorch()) return false;
      this.toast(`🔥 Antorcha clavada: ${Math.round((LIGHT_DEFS.antorcha?.duration || 240) / 60)} min de luz; las criaturas evitan su fuego`, 2.4);
    } else if (type === 'cepo') {
      if (!this.snares?.place()) return false;
      this.toast('🪤 Cepo armado: la primera criatura que lo pise quedará atrapada', 2.2);
    } else return false;
    p.inv[i].n--;
    if (p.inv[i].n <= 0) p.inv.splice(i, 1);
    if (type === 'medkit') this.audio.heal?.(); else if (type === 'cepo') { /* ya sonó */ } else if (type === 'food') this.audio.play?.('player.drink', this.audio._pos?.()); else this.audio.pickup();
    p.useAnim = { type, id: (p.useAnim?.id || 0) + 1 };   // extra M4.2: lo ves en la vista de brazos
    return true;
  }

  equip(weapon) {
    const p = this.player;
    if (!p.weapons.includes(weapon)) return;
    p.weapon = weapon;
    const wp = WEAPONS[weapon];
    this.audio.equip?.(weapon === 'bow' ? 'weapon' : 'blade');
    this.toast(`${wp.icon} ${wp.name} en la mano`, 1.6);
  }

  cycleWeapon() {
    const p = this.player;
    const i = p.weapons.indexOf(p.weapon);
    this.equip(p.weapons[(i + 1) % p.weapons.length]);
  }

  /** v15: abre una caja de CRUEL: una pieza de nivel 5 que aún no llevas. */
  openCruelCrate() {
    const p = this.player;
    const pool = ['espada_cruel', 'arco_cruel', 'casco_cruel', 'peto_cruel', 'guantes_cruel', 'pantalon_cruel', 'botas_cruel'].filter((id) => {
      if (id === 'espada_cruel') return p.bladeId !== id;
      if (id === 'arco_cruel') return p.bowId !== id;
      const a = ARMOR[id]; return a && p.armor[a.slot] !== id && !(ARMOR[p.armor[a.slot]]?.red > a.red);
    });
    this.audio.code();
    if (p.mats) { p.mats.hierro += 2; p.mats.circuito += 1; }
    if (crateRelic(this)) setTimeout(() => this.toast('◆ Dentro hay una esquirla templada. Brann sabrá qué hacer con ella.', 3.2), 2600);
    if (!pool.length) { const c = coinGain(this, 25); p.coins += c; this.toast(`📦 Caja de CRUEL: piezas de repuesto (+${c} ${COIN})`, 2.6); return; }
    const id = pool[Math.floor(Math.random() * pool.length)];
    let name = '';
    if (id === 'espada_cruel') { if (!p.weapons.includes('machete')) p.weapons.push('machete'); p.bladeId = id; p.weapon = 'machete'; name = SWORDS[id].name; }
    else if (id === 'arco_cruel') { if (!p.weapons.includes('bow')) p.weapons.push('bow'); p.bowId = id; p.arrows = Math.max(p.arrows, 8); name = BOWS[id].name; }
    else { p.armor[ARMOR[id].slot] = id; name = ARMOR[id].name; }
    this.toast(`📦 CAJA DE CRUEL · «Variable A-7» — ${name}. Alguien quiere ver qué haces con esto.`, 4.2);
    { const gt = rollLoot(this, 'crate', { tier: 4 }); if (gt) setTimeout(() => this.toast(`🗡 También: ${gt}`, 3), 4400); }
    this.progress?.discover?.('cruelcrate', '📦 Una caja sellada de CRUEL en el subsuelo. Te están observando.', 25);
  }

  /** Devuelve true si el objeto se recogió (si no cabe, se queda en el suelo). */
  pickup(item) {
    const p = this.player;
    switch (item.type) {
      case 'code':
        p.codes++; this.audio.code();
        {
          // V19: cada código revela dos posiciones de la secuencia de sectores
          const got = this.seq.revealNext(2);
          const txt = got.length ? got.map((k) => `${k + 1}.º = Sector ${this.seq.order[k]}`).join(' · ') : 'ya conocías toda la secuencia';
          this.toast(`🔷 Código CRUEL ${p.codes}/3 — secuencia: ${txt}${this.seq.complete() ? '. ¡Ya la tienes entera! Llévala al panel del Acantilado' : ''}`, 4.5);
        }
        this.progress?.gainXp(35, 'código CRUEL');
        this.cls?.onDiscover?.('code' + p.codes);   // M12: el primer y el tercer código dejan un eco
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
        if (!this.wx?.state?.irion?.won) this.progress?.discover?.('rumor_norte','En el forro hay una nota. «Puerta norte del Área. Sector 1. Busca el sello dorado. El arma de Irión sigue allí».',5);
        this.toast('🎒 ¡Mochila! Ahora cargas hasta 8 tipos de objeto — ábrela con 🎒 o I', 4);
        break;
      case 'arrows': {
        const kind = item.kind || 'flecha_comun';
        this.audio.pickup();
        if (kind === 'flecha_comun') {
          const n = 5 + ((Math.random() * 4) | 0);
          p.arrows = Math.min(40, p.arrows + n);
          this.toast(`🏹 +${n} flechas (${p.arrows})${p.weapons.includes('bow') ? '' : ' — te falta un arco'}`, 2.2);
        } else {
          const n = 2 + ((Math.random() * 3) | 0);
          p.ammo[kind] = Math.min(20, (p.ammo[kind] || 0) + n);
          const d = ARROWS[kind];
          this.toast(`🏹 +${n} ${d.name} — toca el nombre del arma (o Y) para elegirla. ${d.desc}`, 5);
        }
        break;
      }
      case 'bow':
      case 'machete':
      case 'spear': {
        if (!p.weapons.includes(item.type)) p.weapons.push(item.type);
        const wp = WEAPONS[item.type];
        // en pleno golpe, tensando o cubriéndose, el arma recogida se guarda:
        // cambiar la empuñada cortaría el golpe a medias
        if ((p.atk || p.draw > 0 || p.guard) && p.weapon !== item.type) {
          this.audio.pickup();
          if (item.type === 'machete' && !p.bladeId) p.bladeId = DEFAULT_BLADE;
          if (item.type === 'bow') { p.arrows = Math.max(p.arrows, 6); if (!p.bowId) p.bowId = 'arco_rama'; }
          this.toast(`${wp.icon} ${wp.name} guardado — toca el nombre del arma (o Y) para cambiar`, 3);
          break;
        }
        p.weapon = item.type; this.audio.pickup();
        if (item.type === 'machete' && !p.bladeId) p.bladeId = DEFAULT_BLADE;
        if (item.type === 'bow') { p.arrows = Math.max(p.arrows, 6); if (!p.bowId) p.bowId = 'arco_rama'; this.toast('🏹 Arco: MANTÉN 🏹 para tensar y ARRASTRA el pulgar para apuntar fino. Suelta = disparar · suelta sobre ✕ = cancelar', 4.5); }
        else this.toast(`${wp.icon} ${wp.name} equipado — toca ⚔ varias veces para encadenar el combo`, 3.5);
        break;
      }
      case 'cruelcrate': {
        // E2: en Difícil y Pesadilla las cajas de CRUEL exigen nivel
        const need = crateRequirement(this);
        if (need && (p.level || 1) < need) {
          if (this.time - (this._crateT ?? -9) > 4) { this._crateT = this.time; this.toast(`📦 Cerradura reforzada: necesitas nivel ${need} para forzarla (tienes ${p.level || 1}).`, 3); }
          return false;
        }
        this.openCruelCrate();
        break;
      }
      case 'crewpack': {
        // M6B-1: lo que llevaba un compañero muerto (equipo y bolsa)
        const left = [], got = [];
        for (const e of item.pack || []) {
          if (e.k === 'inst' && e.inst) { stash(this, e.inst); got.push(defOf(e.inst.def)?.name || e.inst.def); }
          else if (e.k === 'mat') { p.mats[e.id] = (p.mats[e.id] || 0) + (e.n | 0); got.push(`${e.n} ${e.id}`); }
          else if (e.k === 'coins') { p.coins = (p.coins || 0) + (e.n | 0); got.push(`⚙${e.n}`); }
          else if (e.k === 'arrows') { p.arrows = Math.min(60, (p.arrows || 0) + (e.n | 0)); got.push(`➶${e.n}`); }
          else if (e.k === 'item') { let n = e.n | 0; while (n > 0 && this.addToBag(e.id, true)) n--; if (n > 0) left.push({ ...e, n }); if (n < e.n) got.push(`${e.n - n} ${e.id}`); }
        }
        item.pack = left;
        ensureGear(p).ver = (ensureGear(p).ver || 0) + 1;
        this.audio.pickup();
        // M6B-2: sin repetir el aviso cada fotograma cuando no cabe nada
        if (got.length || this.time - (item._fullT ?? -9) > 5) { item._fullT = this.time; this.toast(got.length ? `🎒 Recoges lo que llevaba ${item.owner || 'tu compañero'}: ${got.slice(0, 4).join(', ')}${got.length > 4 ? '…' : ''}` : '🎒 No te cabe nada', 3.5); }
        if (left.length) return false;
        break;
      }
      case 'lootbag':
        // M6B-2: botín físico (src/lootdrop.js); lo que no cabe se queda en la bolsa
        if (!takeBag(this, item)) return false;
        break;
      case 'lostpack': {
        // E2: la mochila que dejaste al morir (Difícil)
        const r = recoverPack(this, item);
        this.audio.pickup();
        this.toast(r.got.length ? `🎒 Recuperas tu mochila: ${r.got.slice(0, 4).join(', ')}${r.got.length > 4 ? '…' : ''}${r.empty ? '' : ' (no te cabe todo)'}` : '🎒 No te cabe nada de tu mochila', 3.5);
        if (!r.empty) return false;
        break;
      }
      case 'compass': case 'moonflower': case 'alphaplate':
        this.audio.code();
        this.camp?.questItemFound(this, item.owner || (item.type === 'compass' ? 'silas' : item.type === 'moonflower' ? 'mara' : 'brann'));
        this.hints = this.hints.filter((h) => h.item !== item);
        break;
      case 'scrap': {
        const n = coinGain(this, item.value || 5);   // E2: monedas por dificultad
        p.coins += n; this.audio.coin?.();
        this.toast(`${COIN} +${n} piezas (${p.coins}) — los Primeros comercian con ellas`, 2.2);
        this.progress?.discover('coin1', `${COIN} Tus primeras piezas. En la fogata, Silas, Mara y Brann te venden armas, curas y armaduras.`, 10);
        break;
      }
      case 'flare':
        if (p.flares >= 8) { this._fullToast(); return false; }
        p.flares++; this.audio.pickup();
        break;
      default:
        if (!this.addToBag(item.type)) { this._fullToast(); return false; }
        if (!this._slotTip && ['medkit', 'battery', 'food'].includes(item.type) && this.input.slots.includes(item.type === 'medkit' ? 'medkit' : item.type)) {
          this._slotTip = true;
          setTimeout(() => this.toast('✚ Úsalo al momento con su botón rápido (sin abrir la mochila). Mantén pulsado un botón pequeño para cambiar lo que hace', 4.2), 1900);
        }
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
    if (this._devGod) return;   // modo desarrollador: invulnerable
    if (p.graceT > 0) return;   // E2: invulnerable tras el Último aliento (Pesadilla)
    // M5B: caída (sin armadura ni suero ni equipo: es el suelo); un golpe te suelta de la pared
    if (src === 'fall') return this._fallDamage(n);
    if (p.mv && (p.mv.st === 'hang' || p.mv.st === 'climb')) { p.mv.st = 'air'; p.vz = 0; p.mv.peak = p.z || 0; this.toast('¡Te han hecho soltarte!', 1.2); }
    if (p.resting) this.pk?.stopRest();
    if (this.squad?.active) { n = this.squad.onPlayerHit(n, src); if (n <= 0) return; }   // EXTRA: el equipo te cubre
    // M7B: criatura debilitada (arquero) y daño recibido de la clase y las habilidades
    if (src && typeof src === 'object' && src.weakT > 0) n *= src.weakK || 0.7;
    // M7A: guardia activa (parada a tiempo, bloqueo con escudo o arma, guardia
    // rota) y, sin guardia, el escudo colgado cubre a medias (src/combat.js defend)
    const def = this.combat?.defend?.(n, force, src);
    if (def) { n = def.n; force = def.force; if (n < 0.5) return; }
    // v13: la armadura absorbe parte del golpe; el suero de Mara, la mitad
    const red = armorReduction(p);
    wearArmor(this, n);
    n *= 1 - red;
    force *= 1 - (p.gearMods?.poise || 0);   // M6A: la armadura pesada da aplomo
    n *= Math.max(0.5, Math.min(1.3, mod(p, 'dmgTaken')));   // M7B: pasivas, especialización, defensa reforzada
    force *= mod(p, 'poise');
    if (p.barrier > 0) {   // M7B: barrera del mago
      const took = Math.min(p.barrier, n);
      p.barrier -= took; n -= took;
      this.skills?.spells?.barrierHit(took, p.barrier <= 0);
      if (n < 0.5) { this.audio.clank?.(); return; }
    }
    if (p.serum > 0 && src) { n *= 0.5; p.serum--; if (!p.serum) this.toast('💉 El suero de Mara se ha agotado', 2); }
    if (red > 0 && n > 4) this.audio.thunk?.();
    if (!tryLastBreath(this, n)) p.health = Math.max(0, p.health - n);
    p.hurtT = 8; p.regenT = 0;
    p.hitT = 0.35;
    // M7A: el pesado de un arma grande no se interrumpe en pleno golpe (aplomo).
    // M7B: el guerrero tiene aplomo en todos sus golpes (rasgo innato, src/data/classes.js)
    const am = p.atk?.move;
    const swing = am && p.atk.t > am.wind * 0.6 && p.atk.t < am.wind + am.act;
    if (!(swing && ((p.atk.heavy && am.armor) || bonus(p, 'aplomo') > 0))) p.atk = null;
    p.draw = 0; if (!def) p.guard = null;   // M7A: un golpe bloqueado no baja la guardia
    this.damageFlash = def && p.guard ? 0.4 : 1;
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

  /** M5B: nada aparece dentro de una estructura de la capa de parkour
      (criaturas, objetos y, al cargar una partida de antes, el corredor). */
  _pkSettle(withPlayer = false) {
    const w = this.world, L = w?.pk; if (!L) return 0;
    let n = 0;
    const fix = (o, r) => {
      if (!o || o.dead || o.taken) return;
      const f = o.floor ?? 0;
      if (!L.solidAt(f, o.x, o.y, r)) return;
      const q = L.freeNear(f, o.x, o.y, r, (x, y) => !w.isBlocked(f, Math.floor(x), Math.floor(y), true));
      if (q) { o.x = q.x; o.y = q.y; n++; }
    };
    for (const g of this.grievers) fix(g, g.rad || 0.9);
    for (const it of this.items) fix(it, 0.35);
    if (withPlayer && this.player && (this.player.z || 0) < 0.2) fix(this.player, this.player.radius || 0.3);
    return n;
  }

  /** M5B: daño por caída (ya calculado por la altura en moveset.js). */
  _fallDamage(n) {
    const p = this.player;
    if (!tryLastBreath(this, n)) p.health = Math.max(0, p.health - n);
    p.hurtT = 6; p.regenT = 0; p.hitT = 0.3; p.atk = null; p.draw = 0;
    this.damageFlash = Math.min(1, 0.4 + n / 40);
    this.audio.hurt();
    this.camKick = { x: 0, y: 0.06, t: 0.35, roll: 0 };
    this.on.hurt?.(n, Math.PI);
    if (p.health > 0 && n >= 12 && !this._fallTip) { this._fallTip = true; this.toast('🦴 Mala caída. Corriendo al caer ruedas y te duele la mitad', 3); }
  }

  _endPayload() {
    const chapters = {};
    for (const v of this.camp?.vendors || []) chapters[v.id] = v.chapter;
    return { time: this.time, sector: this.maxSector, notes: this.player.notes, kills: this.kills, mapped: this.minimap?.percentExplored() ?? 0, days: this.dayCount, rank: this.progress?.rankName || '', codes: this.player.codes, chapters, armor: Object.values(this.player.armor || {}).filter(Boolean).length, quests: Object.entries(this.camp?.quests || {}).filter(([, q]) => q.state === 'done').map(([id]) => id), escape: this.escape?.done ? Math.round(this.escape.time || 0) : null, ilan: this.companion ? (this.companion.dead ? 'dead' : this.companion.fl === FL.UNDER ? (this.companion.state === 'run' ? 'escaped' : 'left') : this.companion.state) : null };
  }

  win() {
    if (this.state !== 'play') return;
    this.state = 'win';
    this.events.emit('game.end', { win: true });
    if (!this._coopRun && !this._expRun && !this._trialRun) clearRun(); // Fase 1 · E1: el cooperativo no toca las ranuras
    this.input.enabled = false;
    this.audio.win();
    // EXTRA: la expedición asistida no entra en la clasificación
    if (this._expRun) this.saveExpedition(true);
    else if (!this._trialRun) this.recordEscapeScore();
    // v14: escena de salida antes del epílogo (V22: según cómo fue la Huida)
    this.outro = { t: 0, start: performance.now(), line: -1, ended: false, lines: this._outroLines() };
    this.on.outro?.(true);
  }

  /** La marca de la clasificación: el tiempo hasta escapar del Laberinto.
      M6B-2: la Huida ya no termina la partida; la marca se apunta al llegar a
      la Cámara (una sola vez por partida). */
  recordEscapeScore() {
    if (this._scored || this._trialRun || this.player?.devUsed) return false;   // ni la partida de ensayo ni la que usó el modo desarrollador puntúan
    this._scored = true;
    const entry = { name: this.runName, time: this.time, sector: this.maxSector, date: new Date().toISOString().slice(0, 10) };
    Store.addScore(entry);
    if (this.cfg && this.cfg.url && this.cfg.key) Store.sbSubmit(this.cfg, entry);
    return true;
  }

  die() {
    this.setMapLive(false);
    if (this.state !== 'play') return;
    this.state = 'dead';
    this.escape?.onDeath();
    this.legacy?.onDeath();
    this.s03?.director?.onDeath?.();   // G2·S03: el Guardián vuelve a su sitio entero
    this.events.emit('game.end', { win: false });
    this.input.enabled = false;
    this.audio.lose();
    // E2: la muerte se aplica ENTERA en este instante (src/death.js) y se
    // guarda con una sola escritura: cerrar el juego en la pantalla de
    // muerte ya no evita las pérdidas. En cooperativo nunca se tocan las
    // ranuras individuales (Fase 1 · E1).
    const payload = this._endPayload();
    const report = this._expRun || this._trialRun ? this._expeditionDefeat() : applyDeath(this);
    if (!this._expRun) this.squad?.onPlayerDeath?.();   // M6B-1: los que te escoltaban vuelven al Área
    this.lastDeath = report;
    let canRevive = !report.permadeath;
    if (report.permadeath) {
      if (this._coopRun) this.coop?.dropLocal?.();      // la partida de la sala termina para este corredor
      else this._buryRun(report);
    } else if (this._coopRun) {
      this.coop?.saveLocal?.(true);
    } else if (this._expRun) {
      this.saveExpedition(true);
    } else if (this._trialRun) {
      /* ensayo: sin pérdidas ni guardado */
    } else if (!commitDeath(this, GAME_VERSION)) {
      // sin espacio para guardar: la partida sigue en memoria; se avisa
      this.toast('⚠ No se pudo guardar tras morir (almacenamiento lleno). No cierres el juego.', 5);
    } else checkpoint(this, true);
    this.on.end?.('dead', { ...payload, canRevive, permadeath: report.permadeath, death: report, difficulty: this.difficulty, revivesLeft: canRevive ? Infinity : 0 });
  }

  /** M6B-1: un compañero muerto deja su equipo y su bolsa en el suelo. */
  dropCrewPack(c, items, x, y, floor) {
    const w = this.world, s = w.nearestFloor(floor, x, y, 4) || { x, y };
    const it = new Item(s.x, s.y, floor, 'crewpack');
    it.pack = items.map((e) => (e.k === 'inst' ? { k: 'inst', inst: { ...e.inst } } : { ...e }));
    it.owner = c.name;
    this.items.push(it);
    return it;
  }

  /** EXTRA: derrota de la expedición (barrido total). Sin penalizaciones de
      dificultad: despiertas en el Área con el equipo. */
  _expeditionDefeat() {
    const p = this.player;
    respawnAtCamp(this, 0.7);
    this.squad?.regroupAt?.(p);
    this.progress?.addDiary?.(`✚ El equipo de la expedición cayó entero el día ${(this.dayCount || 0) + 1}. Os despertáis junto a la fogata.`);
    return { difficulty: 'normal', permadeath: false, lost: [], kept: ['todo tu equipo'], day: (this.dayCount || 0) + 1, level: p.level || 1, expedition: true };
  }

  /** E2: Pesadilla — el corredor muere para siempre. Primero el cementerio
      (local), después la lápida en la ranura, después el servidor. */
  _buryRun(report) {
    const p = this.player;
    const entry = { runId: this.runId, name: this.runName, seed: this.seed, difficulty: this.difficulty, created: this.runCreated, diedAt: Date.now(), day: report.day, level: p.level || 1, seq: this.saveSeq || 0, kills: this.kills || 0 };
    bury(entry);
    writeTombstone(getActiveSlot(), { runId: this.runId, runName: this.runName, difficulty: this.difficulty, diedAt: entry.diedAt, summary: { day: report.day, level: entry.level, kills: entry.kills, sector: this.maxSector } });
    flushDeaths();
    this.progress?.addDiary?.(`☠ ${this.runName} murió en Pesadilla el día ${report.day}.`);
  }

  /** v15.2 → E2: «Volver al Área». La muerte YA se aplicó y guardó en
      die(): aquí sólo se reanuda la partida (si la dificultad lo permite). */
  revive() {
    if (this.state !== 'dead' || !this.lastDeath || this.lastDeath.permadeath) return false;
    const r = this.lastDeath;
    this.state = 'play';
    this.input.enabled = true;
    this.input.reset();
    this.damageFlash = 0;
    const lost = r.lost.length ? ` Perdiste: ${r.lost.slice(0, 3).join(', ')}${r.lost.length > 3 ? '…' : ''}.` : '';
    const pack = r.pack ? ' Tu mochila sigue donde caíste (🎒 en el mapa).' : '';
    if (r.expedition) this.toast(this._trialRun ? '✚ Ensayo: vuelves a la fogata con todo el equipo.' : '✚ Despiertas junto a la fogata con todo el equipo. La expedición sigue.', 5);
    else this.toast(`✚ Despiertas junto a la fogata. Los Medicuras te arrastraron de vuelta.${lost}${pack}`, 6);
    if (r.injury) setTimeout(() => this.toast(`${r.injury}: menos vida máxima, aguante y daño.`, 4), 2500);
    this.lastDeath = null;
    this.saveNow();
    return true;
  }

  /* ---------------------------------------------------------- bucle */

  /** Contador de FPS (Ajustes → Mostrar FPS): fotogramas reales contados
      cada medio segundo con la hora del navegador; no mide nada simulado. */
  _fpsTick(ts) {
    if (this._devOn && this.player && !(this.player.coins >= DEV_COINS / 2)) this.player.coins = DEV_COINS;   // modo desarrollador
    if (!this.showFps) return;
    const el = this._fpsEl || (this._fpsEl = document.getElementById('fpsMeter'));
    if (!el) return;
    if (this._fpsT0 == null) { this._fpsT0 = ts; this._fpsN = 0; }
    this._fpsN++;
    const span = ts - this._fpsT0;
    if (span >= 500) {
      const fps = Math.round((this._fpsN * 1000) / span);
      this.fps = fps;
      el.textContent = `${fps} FPS`;
      el.classList.toggle('mid', fps >= 30 && fps < 50);
      el.classList.toggle('bad', fps < 30);
      this._fpsT0 = ts; this._fpsN = 0;
    }
  }

  _frame(ts) {
    // M4.3: en pantallas de 90/120 Hz el juego no pasa de ~60 fps: la mitad
    // de trabajo, menos calor y menos tirones (también en el audio)
    if (this.fpsCap !== 0 && this._lastTs != null) {
      const step = 1000 / (this.fpsCap || 60);
      this._capAcc = Math.min(step * 2, (this._capAcc || 0) + (ts - (this._capTs ?? ts)));
      this._capTs = ts;
      if (this._capAcc < step - 4) { requestAnimationFrame((t) => this._frame(t)); return; }
      this._capAcc = Math.max(0, this._capAcc - step);
    } else this._capTs = ts;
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
    // URG E2: dentro del Santuario de Irión manda la sala (src/sanctuary/room.js);
    // el mundo queda congelado tal cual hasta que sales
    if (this.sanRoom) {
      try { this.sanRoom.frame(this.state === 'play' ? dt : 0); } catch (e) { console.error('santuario', e); this.sanRoom.leave?.(); }
      this._fpsTick(ts);
      requestAnimationFrame((t) => this._frame(t));
      return;
    }
    const dt0 = dt;
    if (this.state === 'play') this.update(dt0);
    if (this.state === 'win' && this.outro && !this.outro.ended) this.updateOutro(rdt);
    if (this.state === 'menu' && this.attract?.camp) {
      // título: rodaje en vivo del Área (ver Renderer.renderAttract)
      this.attract.camp.update(rdt, this.attract);
      const fade = this.renderer.renderAttract?.(this.attract) ?? 0;
      if (this._fadeEl) this._fadeEl.style.opacity = String(Math.min(1, fade * 1.2));
    } else if (this.state !== 'menu' && this.world) this.renderer.render(this);
    this.sanGate?.();   // URG E2: el sello del Santuario de Irión (src/sanctuary/gate.js)
    if (this.state === 'play' && !this.intro) this.updateHud(dt);
    this._fpsTick(ts);
    // v20: el director decide el ánimo (música, ambiente, viñeta) antes que el audio
    if (this.state !== 'paused') this.director.update(rdt);
    this._applyMood();
    this.audio.update(dt, this);
    this.cues?.update();
    if (this.state === 'play' && !this.intro && this.player?.health > 0) {
      this._saveT = (this._saveT || 0) + dt;
      if (this._saveT > 20) { this._saveT = 0; this.saveNow(); }
    }
    requestAnimationFrame((t) => this._frame(t));
  }

  updateIntro(dt) {
    const it = this.intro, p = this.player, inp = this.input;
    // en la Caja se puede mirar alrededor (como Thomas), no caminar
    p.dir += inp.consumeLookX();
    p.pitch = Math.max(-0.6, Math.min(0.6, p.pitch + inp.consumeLookY()));
    inp.pollKeyboard();
    const skip = inp.consume('skip') || inp.consume('use');
    for (const k of ['flash', 'flare', 'lamp', 'camOrbit', 'dodge', 'attack', 'bag', 'lookBack', 'useMed', 'useBat', 'useFood', 'weaponNext', 'crouch', 'cancelAim', 'arrowNext', 'jump', 'lockOn', 'skill0', 'skill1', 'skill2', 'skill3', 'skills']) inp.consume(k);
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
    // M4.3: sin anfitrión no hay mundo: la partida del invitado espera
    if (this.coop?.waitingHost) { this.coop.tick(dt); this._coopWait(true); return; }
    if (this._coopWaiting) this._coopWait(false);
    this.time += dt;
    this.threat = null;
    const p = this.player, w = this.world, inp = this.input;

    inp.pollKeyboard();
    // M11: examinando el equipo (src/examinar.js) el corredor se queda quieto y no actúa
    if (this.renderer?.inspect) { inp.moveX = inp.moveY = 0; inp.run = false; inp.lookX = inp.lookY = 0; for (const k of Object.keys(inp.press)) inp.press[k] = false; }
    if (inp.consume('flash')) { p.flashOn = !p.flashOn; this.audio.click(); }
    if (inp.consume('flare')) this.throwFlare();
    if (inp.consume('use')) this.interact();
    if (inp.consume('weaponNext')) this.cycleWeapon();
    if (inp.consume('useMed')) this.useItem('medkit');
    if (inp.consume('useBat')) this.useItem('battery');
    if (inp.consume('useFood')) this.useItem('food');
    inp.consume('skip');
    if (inp.consume('bag')) { this.on.bag?.(); return; }
    if (inp.consume('crouch')) this.toggleCrouch();
    if (inp.consume('arrowNext')) this.cycleArrow();
    if (inp.consume('chalk')) this.explore?.chalk();
    if (inp.consume('stone')) this.throwStone();   // M5B
    if (inp.consume('lamp')) this.toggleLamp();   // M6A (complemento): farol de cintura
    // M7B: habilidades (ranuras 1–4) y panel de clase y habilidades
    for (let i = 0; i < 4; i++) if (inp.consume('skill' + i)) this.skills.trigger(i);
    if (inp.consume('skills')) { this.on.skills?.(); return; }
    if (inp.consume('camOrbit')) {
      const v = this.renderer.cycleOrbit?.();
      if (v) this.toast(v, 1.4);
    }

    // arco: ATACAR es joystick de apuntar y la mirada se vuelve fina al tensar
    inp.aimPad = p.weapon === 'bow';
    inp.aiming = p.weapon === 'bow' && p.draw > 0;
    inp.padTurn(this.realDt || dt);
    const _px = p.x, _py = p.y;
    this.syncGear();
    if (p.shieldUpT > 0) p.shieldUpT = Math.max(0, p.shieldUpT - dt);
    lampTick(this, dt);   // M6A (complemento): consumo del farol
    this.s03?.update(dt);
    this.renderer?.g2?.preUpdate(this, dt);   // G2-S03: en la Ciudadela el joystick es relativo a la pantalla
    p.update(dt, inp, this);
    // velocidad suavizada (el Escupidor apunta a donde vas a estar)
    if (dt > 0) { const k = Math.min(1, dt * 6); p.vx = (p.vx || 0) + ((p.x - _px) / dt - (p.vx || 0)) * k; p.vy = (p.vy || 0) + ((p.y - _py) / dt - (p.vy || 0)) * k; }
    this.coop?.tick(dt);   // M4.3: mi corredor (y el mundo, si soy anfitrión) a la sala
    // sala segura del subsuelo: respiras, te curas despacio y nada entra
    const safe = inSafeRoom(w, p.floor, p.x, p.y);
    if (safe) {
      p.health = Math.min(p.maxHealth, p.health + 2.2 * dt);
      if (!this._wasSafe) this.toast('🟢 Sala segura — aquí no entran. Recupera el aliento', 2.4);
    }
    this._wasSafe = safe;
    this.combat.update(dt);
    this.updateCycle(dt);
    this.doorRun?.update(dt);
    this.companion?.update(dt);
    this.squad?.update(dt);
    this.siege?.update(dt);
    this.escape?.update(dt);
    this.legacy?.update(dt);
    this.snares?.update(dt);
    this._eliteT = (this._eliteT || 0) - dt;
    if (this._eliteT <= 0) { this._eliteT = 2; this.updateElite(); }

    const dark = !(p.flashOn || p.lampOn) || p.battery <= 0;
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

    // IA (Misión 2): rutas A* con presupuesto por fotograma y ruidos recientes.
    // LOD: las criaturas lejanas (60-140 u) piensan uno de cada tres
    // fotogramas (escalonadas) con el tiempo acumulado; las cercanas, siempre.
    this.nav?.frame();
    this.noise?.prune();
    this._aiFrame = (this._aiFrame || 0) + 1;
    // M4.3: en el móvil del invitado los Grievers no piensan: los mueve el anfitrión
    if (this.coop?.guest) this.coop.puppetGrievers(dt);
    else for (const g of this.grievers) {
      if (g.verdugo) continue;
      if (g._brain) { g._brain.update(dt, this); continue; }   // M6B-2: el Custodio piensa a su manera (src/boss.js)
      g._lodDt = (g._lodDt || 0) + dt;
      const far = g.active && g.floor === p.floor && g.state !== 1 && Math.abs(g.x - p.x) + Math.abs(g.y - p.y) > 60;
      if (far && (this._aiFrame + g.id) % 3 !== 0 && g._lodDt < 0.12) { g.animT += dt; g._animAhead = (g._animAhead || 0) + dt; continue; }
      const gdt = Math.min(g._lodDt, 0.12);
      g._lodDt = 0;
      if (g._animAhead) { g.animT -= g._animAhead; g._animAhead = 0; }
      // M4.3: el anfitrión piensa por todos: cada Griever va a por el corredor más cercano
      g.update(gdt, (this.coop?.host && this.coop.aiFor(g, gdt)) || this);
    }
    this.updateSpits(dt);
    this.explore?.update(dt);
    this.pk?.update(dt);
    this._updateStones(dt);
    this.wx?.update(dt);
    this.verdugo?.update(dt);
    this.fauna?.update(dt);
    // C0: cuerpos sólidos (jugador, criaturas, compañeros y Primeros no se atraviesan)
    resolveBodies(this);
    this.disc?.update(dt);

    // los Primeros: puestos de día, fogata al atardecer; la Caja sube cada mañana
    this.camp?.update(dt, this);
    this.updateWeather(dt);
    this.progress?.update(dt);

    for (const it of this.items) {
      if (it.taken) continue;
      it.update(dt);
      if (it.floor === p.floor && Math.hypot(it.x - p.x, it.y - p.y) < 1.4) {
        // M4.3: el invitado pide el objeto al anfitrión (nadie lo coge dos veces)
        if (this.coop?.guest && it.cid != null) this.coop.requestPickup(it);
        else { this.pickup(it); if (it.taken) this.coop?.itemTaken(it); }
      }
    }

    for (const fl of this.flares) fl.update(dt, w);
    this.flares = this.flares.filter((fl) => !fl.dead);

    this.panic = !!(this.threat && this.threat.d < 18);
    this.hudEl.minimapWrap?.classList.toggle('panic', this.panic);

    this.mmT -= dt;
    if (this.mapLive && (this._mfT = (this._mfT || 0) - dt) <= 0) { this._mfT = 0.2; this.mapView?.tick(); }   // M5B (anexo)
    if (this.mmT <= 0) {
      this.mmT = 0.12; this.minimap.reveal(this); this.minimap.draw(this, { panic: this.panic, radius: this.mmZoom || 34, labels: true });
    }

    const region = w.regionAt(p.floor, p.x, p.y);
    if (p.floor === FL.SURFACE && region >= 1 && region <= 8) this.maxSector = Math.max(this.maxSector, region);   // M3: el «sector máximo» sigue siendo el de la Región 1
    if (p.graceT > 0) p.graceT -= dt;
    if (label0Changed(this, region, p.floor)) checkZoneWarning(this);   // E2: zonas con nivel recomendado
    let label = w.regionLabel(p.floor, p.x, p.y);
    if (this.siege?.active && label === 'El Área · Zona segura') label = 'El Área · Asedio';
    if (this.escape?.active) label = 'Túneles de CRUEL · Huida';
    if (label !== this.lastRegionLabel) { this.lastRegionLabel = label; this.on.region?.(label); }

    if (p.health < 35 && p.health > 0) {
      this.heartT -= dt;
      if (this.heartT <= 0) { this.audio.heart(); this.heartT = 0.7 + p.health / 60; }
    }

    if (p.health <= 0) {
      // EXTRA: con el equipo en pie no mueres: te rescatan (sólo el barrido total es derrota)
      if (this.squad?.active && !this.squad.wiped()) this.squad.rescueFromDeath();
      else this.die();
    }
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
      this.events.emit(night ? 'time.night' : 'time.dawn', { day: this.dayCount });
      if (night) {
        this.wakeGrieversForNight();
        if (!this.siege?.onNight()) this.toast('☾ ANOCHECE — las puertas grandes se cierran. Los Grievers salen al laberinto: sólo El Área es segura.', 4);
      } else {
        this.siege?.onDawn();
        this.dayCount++;
        this.retireGrievers();
        this.progress?.onDawn();
        onDawnRules(this);   // E2: la herida de Difícil se cura al amanecer
        // V19: Teo apunta en su cuaderno la posición de la secuencia de anoche
        const pos = this.seq.onDawn(this.dayCount - 1);
        const seqTxt = pos != null ? ` Lo apunto: es el ${pos + 1}.º de la secuencia (${this.seq.knownCount()}/6).` : '';
        const moved = this.reshuffled && this.reshuffled.day === this.dayCount - 1;
        this.toast(moved ? `☀ Amanece. Teo grita desde el muro: «¡Esta noche se ha movido el Sector ${this.reshuffled.sector}!${this.reshuffled.unseen ? ' Estabas dentro: no lo has visto cambiar.' : ' Vuestros mapas de allí ya no sirven.'}${seqTxt}»` : '☀ Amanece: las puertas se abren y los Grievers vuelven a sus guaridas', moved ? 6 : 3.5);
        this.maybeDayRogue();
        this.saveNow();
      }
      this.warnStage = 0;
    }
    // sin reloj: el mundo avisa (luz, sonido y frases de ambiente)
    if (!this.isNight) {
      const left = DAY_LEN - this.cycleT;
      if (this.warnStage === 0 && left < 150) { this.warnStage = 1; this.events.emit('time.dusk', { left }); this.toast('🌇 El sol empieza a bajar sobre los muros…', 3.5); }
      else if (this.warnStage === 1 && left < 75) { this.warnStage = 2; this.audio.rumble(); this.toast('🌇 Las sombras se alargan. Si estás lejos, vuelve ya al Área.', 3.8); }
      else if (this.warnStage === 2 && left < 28) { this.warnStage = 3; this.audio.rumble(); this.toast('⚠ Un crujido de piedra recorre el laberinto… ¡las puertas van a cerrarse!', 3.5); }
    } else {
      const left = total - this.cycleT;
      if (this.warnStage === 0 && left < 40) { this.warnStage = 1; this.toast('🌅 El cielo clarea sobre los muros…', 3); }
    }

    // v13: a mitad de la noche el Laberinto se mueve (un sector entero)
    if (!this.coop?.guest && this.isNight && this.dayCount >= 0 && this.reshuffleNight !== this.dayCount && this.cycleT > DAY_LEN + 55) {
      this.reshuffleNight = this.dayCount;
      const s = this.reshuffleSector();
      this.coop?.onReshuffle(s, this.reshuffled?.unseen && this.reshuffled.day === this.dayCount);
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

  /** V19: ¿junto al panel de la secuencia (plataforma del Agujero)? */
  nearSeqPanel() {
    const c = this.world?.cliff, p = this.player;
    return !!c && p.floor === FL.SURFACE && Math.hypot(p.x - c.panel.x, p.y - c.panel.y) < 2.4;
  }

  /** El Laberinto se mueve: un sector entero cambia de forma esta noche.
      Nunca el sector donde estás. Lo que quedó dentro de un muro nuevo se
      recoloca, los rumores de allí dejan de valer y tu mapa de ese sector
      se borra (Teo lo anuncia al amanecer). */
  reshuffleSector(forced = null) {
    const w = this.world, p = this.player;
    // M4.3: los compañeros de la sala cuentan igual que tú
    const bodies = [p, ...(this.coop?.host ? this.coop.mates().map((r) => r.body) : [])];
    const cands = [];
    const exitS = w.exitBlock?.sector;
    for (let s = 1; s <= 8; s++) {
      if (s === exitS) continue;   // V19: el Acantilado nunca se mueve
      const b = w.blocks.find((x) => x.sector === s);
      const inside = bodies.some((q) => {
        if (q.floor !== FL.SURFACE) return false;
        const dx = Math.max(b.x0 - q.x, 0, q.x - (b.x0 + b.w)), dy = Math.max(b.y0 - q.y, 0, q.y - (b.y0 + b.h));
        return Math.hypot(dx, dy) < 14;
      });
      if (inside) continue;
      cands.push(s);
    }
    // V19: el sector de esta noche lo marca la secuencia. Si estás dentro (o
    // pegado a él) se mueve igual para la secuencia, pero sin rehacer su
    // geometría bajo tus pies
    let sector = forced;
    if (!sector) {
      const s = this.seq.scheduled(this.dayCount);
      this.seq.onMove(this.dayCount, s);
      if (!cands.includes(s)) {
        this.reshuffled = { sector: s, day: this.dayCount, unseen: true };
        this.reshuffleNews = `«Anoche se movió el Sector ${s}… y tú estabas dentro. Mira bien por dónde pisas.»`;
        this.audio.grind?.();
        this.camKick = { x: 0.01, y: 0.02, t: 0.6, roll: 0.03 };
        this.on.shake?.();
        this.toast(`🪨 Las paredes del Sector ${s} rugen a tu alrededor… el Laberinto se mueve`, 4.5);
        this.progress?.addDiary(`🪨 La noche del día ${this.dayCount + 1} el Sector ${s} se movió contigo dentro.`);
        return s;
      }
      sector = s;
    }
    if (!sector) return null;
    const rseed = (this.seed ^ ((this.dayCount + 1) * 2654435761)) >>> 0;
    const rect = w.reshuffleSector(sector, rseed);
    if (!rect) return null;
    (this.reshuffleLog = this.reshuffleLog || []).push({ sector, seed: rseed }); // v15.2: para el guardado
    const inRect = (x, y) => x >= rect.x0 && y >= rect.y0 && x < rect.x0 + rect.w && y < rect.y0 + rect.h;
    for (const it of this.items) {
      if (it.taken || it.floor !== FL.SURFACE || !inRect(it.x, it.y)) continue;
      const c = w.isBlocked(FL.SURFACE, Math.floor(it.x), Math.floor(it.y)) ? (w.randCell(sector, FL.SURFACE) || w.nearestFloor(FL.SURFACE, it.x, it.y)) : null;
      if (c) { it.x = c.x; it.y = c.y; }
    }
    for (const g of this.grievers) {
      if (g.floor !== FL.SURFACE || !inRect(g.x, g.y)) continue;
      if (w.isBlocked(FL.SURFACE, Math.floor(g.x), Math.floor(g.y))) { const c = w.nearestFloor(FL.SURFACE, g.x, g.y); g.x = c.x; g.y = c.y; }
    }
    if (this.combat?.arrows) this.combat.arrows = this.combat.arrows.filter((a) => !(a.floor === FL.SURFACE && inRect(a.x, a.y)));
    const lost = this.hints.filter((h) => inRect(h.item.x, h.item.y));
    this.hints = this.hints.filter((h) => !lost.includes(h));
    this.minimap?.forget(FL.SURFACE, rect);
    this.explore?.onReshuffle(sector, rect);
    if (this.progress) this.progress.trail = this.progress.trail.filter((t) => t.f !== FL.SURFACE || !inRect(t.x, t.y));
    this.renderer.rebuildSurface?.(w);
    this.reshuffled = { sector, day: this.dayCount };
    this.reshuffleNews = `«Esta noche se movió el Sector ${sector}. He tachado mi mapa de allí; el tuyo también está mal.»${lost.length ? ' «El rumor que te di de esa zona ya no vale.»' : ''}`;
    // se oye (y se siente) desde cualquier parte
    this.audio.grind?.();
    const near = p.floor === FL.SURFACE ? Math.hypot(p.x - (rect.x0 + rect.w / 2), p.y - (rect.y0 + rect.h / 2)) : 999;
    this.camKick = { x: 0.01, y: 0.02, t: 0.6, roll: near < 120 ? 0.03 : 0.01 };
    this.on.shake?.();
    this.toast(`🪨 Un estruendo de piedra recorre el Laberinto… el Sector ${sector} está cambiando de forma`, 4.5);
    this.progress?.addDiary(`🪨 La noche del día ${this.dayCount + 1} el Sector ${sector} cambió de forma.`);
    return sector;
  }

  /** Teo copia en tu mapa el sector que menos conoces. */
  revealWorstSector() {
    const w = this.world, mm = this.minimap;
    if (!mm) return 0;
    let best = 0, bestK = 2;
    for (let s = 1; s <= 8; s++) {
      const list = w.cellsByRegion[FL.SURFACE][s] || [];
      if (!list.length) continue;
      let seen = 0;
      for (let i = 0; i < list.length; i += 7) if (mm.seen[FL.SURFACE][list[i]]) seen++;
      const k = seen / Math.ceil(list.length / 7);
      if (k < bestK) { bestK = k; best = s; }
    }
    if (!best || bestK > 0.97) return 0;
    const b = w.blocks.find((x) => x.sector === best);
    mm.reveal_rect?.(FL.SURFACE, b);
    return best;
  }

  /** Lluvia: algunos días llueve un rato. Oscurece, apaga el rastro del mapa
      y tapa tus pasos (los Grievers te oyen peor). */
  updateWeather(dt) {
    const W = this.weather;
    if (!W) return;
    W.next -= dt;
    if (!W.on && W.next <= 0 && this.dayCount >= 0) {
      if (Math.random() < (this.dayCount === 0 ? 0.25 : 0.55)) {
        W.on = true; W.until = 70 + Math.random() * 110;
        this.toast('🌧 Empieza a llover sobre el Laberinto. La lluvia tapa tus pasos… y borra tu rastro.', 4);
      }
      W.next = 160 + Math.random() * 260;
    }
    if (W.on) { W.until -= dt; if (W.until <= 0) { W.on = false; this.toast('🌤 Deja de llover', 2); } }
    const target = W.on ? 1 : 0;
    if ((target > 0) !== (this._rainOn || false)) { this._rainOn = target > 0; this.events.emit('world.weather', { rain: target }); }
    this.rain += (target - this.rain) * Math.min(1, dt / 6);
    if (this.rain < 0.002) this.rain = 0;
    this.audio.rainLevel?.(this.player.floor === FL.SURFACE ? this.rain : this.rain * 0.25);
    if (this.rain > 0.4) {
      W.thunderT -= dt;
      if (W.thunderT <= 0) { W.thunderT = 14 + Math.random() * 22; this.audio.thunder?.(); this.flashSky = 1; }
      // la lluvia va borrando el rastro del mapa grande
      const tr = this.progress?.trail;
      if (tr && tr.length > 6 && Math.random() < dt * 0.8 * this.rain) tr.splice(0, 1);
    }
    this.flashSky = Math.max(0, (this.flashSky || 0) - dt * 3);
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

  /** Accesos rápidos: icono, nombre, cantidad que llevas y estado. */
  updateSlots() {
    const p = this.player, els = this.input.els.slots || [];
    els.forEach((el, i) => {
      if (!el) return;
      const id = this.input.slots[i], a = QUICK_ACTIONS[id];
      if (!a) return;
      if (el.dataset.act !== id) {
        el.dataset.act = id;
        el.querySelector('.ic').innerHTML = icon(a.svg || 'info');
        el.querySelector('.lb').textContent = a.lb;
        el.title = `${a.name} — mantén pulsado para cambiarlo`;
      }
      let n = null;
      if (a.item) n = p.inv.reduce((t, s) => t + (s.type === a.item ? s.n : 0), 0);
      else if (id === 'flare') n = p.flares;
      else if (id === 'chalk') n = p.chalk || 0;
      else if (id === 'arrow') n = p.weapon === 'bow' ? (p.arrowType === 'flecha_comun' ? p.arrows : (p.ammo[p.arrowType] || 0)) : null;
      const cnt = el.querySelector('.cnt');
      const txt = n === null ? '' : String(n);
      if (cnt.textContent !== txt) cnt.textContent = txt;
      el.classList.toggle('empty', n === 0);
      el.classList.toggle('on', (id === 'crouch' && p.crouch) || (id === 'lamp' && !!p.lampOn && p.battery > 0));
    });
  }

  updateHud(dt) {
    this.hudT -= dt;
    this.damageFlash = Math.max(0, this.damageFlash - dt * 4);
    if (this.hudEl.damage) this.hudEl.damage.style.opacity = String(this.damageFlash);
    if (this.hudEl.acid) { const ac = this.acidFx || 0; if (Math.abs((this._acidShown || 0) - ac) > 0.02) { this._acidShown = ac; this.hudEl.acid.style.opacity = String(ac * (0.75 + 0.25 * Math.sin(this.time * 9))); } }
    if (this.hitMarker > 0) this.hitMarker -= dt;
    this.hudEl.crosshair?.classList.toggle('hit', this.hitMarker > 0);
    const pl = this.player;
    if (this.bloodFx) { this.bloodFx.setHealth(pl.health); this.bloodFx.update(this.realDt || dt); }
    const atkB = this.hudEl.btnAttack;
    if (atkB) {
      const bow = pl.weapon === 'bow';
      atkB.classList.toggle('drawing', bow && pl.draw > 0);
      atkB.parentElement?.classList.toggle('aiming', bow && pl.draw > 0);
      if (bow) atkB.style.setProperty('--draw', pl.draw.toFixed(3));
      atkB.classList.toggle('bowready', bow && pl.draw >= 1 && (pl.drawFullT || 0) >= 0.25 && (pl.drawFullT || 0) <= 2.6);
      if (this._atkMode !== pl.weapon) {
        this._atkMode = pl.weapon;
        const wp = WEAPONS[pl.weapon] || WEAPONS.fists;
        setIcon(this.hudEl.atkIc, weaponIcon(pl.weapon));
        if (this.hudEl.atkLb) this.hudEl.atkLb.textContent = bow ? 'TENSAR' : 'ATACAR';
        setIcon(this.hudEl.weapIc, weaponIcon(pl.weapon)); void wp;
      }
    }
    this.hudEl.btnDodge?.classList.toggle('cooldown', pl.dodgeCd > 0 || pl.stamina < 12);
    // M5B: el botón SALTAR dice qué hará (saltar, superar, trepar, agarrarse, escalar, subir, soltarse)
    if (this.hudEl.jumpIc && (this._jmpT = (this._jmpT || 0) - 1) <= 0) {
      this._jmpT = 6;
      const k = contextHint(pl, this);
      if (k !== this._jmpK) {
        this._jmpK = k;
        const L = JUMP_LABELS[k] || JUMP_LABELS.jump;
        setIcon(this.hudEl.jumpIc, L[0]); this.hudEl.jumpLb.textContent = L[1];
        this.hudEl.btnJump?.classList.toggle('ctx', k !== 'jump');
      }
    }
    // M6B-1: arco con tensado bloqueado: se suelta si cambias de arma o te pones a trepar
    if (this.input.bowLock && (pl.weapon !== 'bow' || pl.arrows <= 0 || pl.drawCancel || pl.resting || this.state !== 'play')) this.input.setBowLock(false);
    atkB?.classList.toggle('locked', !!this.input.bowLock);
    if (this.input.bowLock && !this._lockTip) { this._lockTip = true; this.toast('Arco tensado: apunta con la cámara (lado derecho) y muévete a la vez · toca ATACAR para disparar · ✕ para destensar', 4); }
    if (this.hudT > 0) return;
    this.hudT = 0.1;
    this.touchUi?.update();
    this.skillHud?.();   // M7B: ranuras de habilidad

    const p = this.player, w = this.world, e = this.hudEl;
    // M7B: maná (solo si la clase lo usa)
    if (e.vbMana) {
      const mm = p.maxMana || 0;
      e.vbMana.classList.toggle('hidden', !(mm > 0));
      if (mm > 0) { e.barMana.style.width = `${Math.max(0, Math.min(100, (p.mana || 0) / mm * 100))}%`; e.mnNum.textContent = Math.round(p.mana || 0); e.vbMana.classList.toggle('low', (p.mana || 0) < 0.2 * mm); }
    }
    const total = DAY_LEN + NIGHT_LEN;
    if (e.sectorName) { let lb = w.regionLabel(p.floor, p.x, p.y); if (this.siege?.active && lb === 'El Área · Zona segura') lb = 'El Área · Asedio'; if (this.escape?.active) lb = 'Túneles de CRUEL · Huida'; e.sectorName.textContent = lb; }
    if (e.doorState) {
      const anyMoving = this.world.doors.some((d) => d.open !== d.target);
      e.doorState.textContent = this.escape?.active ? '🚨 Alarma de CRUEL · escotillas selladas' : this.siege?.active ? '⚠ Puertas del Área bloqueadas abiertas' : anyMoving ? (this.isNight ? 'Puertas cerrándose…' : 'Puertas abriéndose…') : (this.isNight ? 'Puertas cerradas' : 'Puertas abiertas');
    }
    // barras vitales: la vida deja un rastro claro que baja despacio al recibir daño
    const hpPct = Math.max(0, p.health) / Math.max(100, p.maxHealth) * 100;
    this._hpLag = Math.max(hpPct, (this._hpLag ?? hpPct) - 0.1 * 38);
    if (e.barHealth) e.barHealth.style.width = `${hpPct}%`;
    if (e.barHealthLag) e.barHealthLag.style.width = `${this._hpLag}%`;
    if (e.hpNum) e.hpNum.textContent = Math.ceil(Math.max(0, p.health));
    e.vbHealth?.classList.toggle('low', hpPct < 30);
    if (e.barStamina) e.barStamina.style.width = `${Math.max(0, p.stamina) / (p.maxStamina || 100) * 100}%`;
    // M4.2: la barra crece con el máximo (nivel) y muestra el número
    if (e.vbStamina) {
      const mx = p.maxStamina || 100, w = Math.round((0.6 + 0.4 * Math.min(1, Math.max(0, (mx - 100) / 80))) * 100) / 100;
      if (e._stw !== w) { e._stw = w; e.vbStamina.style.setProperty('--stw', w); }
      const n = Math.ceil(Math.max(0, p.stamina));
      if (e._stn !== n) { e._stn = n; (e.stNum || (e.stNum = document.getElementById('stNum'))).textContent = n; }
    }
    // v15.2: nivel + XP, y la vida del último Griever con el que peleaste
    if (e.lvlNum) {
      const L = p.level || 1;
      const ck = `${L}`;
      if (e._lvl !== ck) {
        if (e._lvl && e._lvl.split('|')[0] !== String(L)) { e.lvlChip.classList.remove('up'); void e.lvlChip.offsetWidth; e.lvlChip.classList.add('up'); }
        e._lvl = ck;
        e.lvlNum.textContent = `Nv ${L}`;
      }
      e.lvlFill.style.width = `${Math.round((this.progress?.levelProgress() || 0) * 100)}%`;
    }
    if (e.foeBar) {
      if (this.lastHitT > 0) this.lastHitT -= dt;
      let gr = this.lastHitT > 0 ? this.lastHitGriever : null;
      if (!gr || gr.dead && gr.deadT > 1.2) {
        // si nadie está herido, el que te persigue más cerca
        gr = null; let bd = 14;
        for (const o of this.grievers) if (o.active && !o.bossId && o.floor === p.floor && o.state === 1) { const dd = Math.hypot(o.x - p.x, o.y - p.y); if (dd < bd) { bd = dd; gr = o; } }
      }
      if (gr?.bossId) gr = null;   // M6B-2: el Custodio tiene su propia barra (src/legacy.js)
      e.foeBar.classList.toggle('hidden', !gr);
      if (gr) {
        e.foeBar.classList.toggle('flee', gr.fleeT > 0);
        const nm = `${gr.elite ? 'EL ACORAZADO' : (gr.gName || gr.V?.name || 'Griever')} · nv ${gr.level || 1}${gr.enraged ? ' · furioso' : ''}${gr.fleeT > 0 ? ' · huye' : ''}`;
        if (e._foeNm !== nm) { e._foeNm = nm; e.foeName.textContent = nm; e.foeName.classList.toggle('elite', !!(gr.elite || gr.guardian || gr.watch || gr.verdugo)); }
        e.foeFill.style.width = `${Math.max(0, gr.hp) / (gr.maxHp || 1) * 100}%`;
      }
    }
    e.vbStamina?.classList.toggle('low', p.stamina < 0.2 * (p.maxStamina || 100) || !!p.exhausted);
    // M4.1: agotado = barra y joystick apagados hasta recuperar el 30 %
    e.vbStamina?.classList.toggle('tired', !!p.exhausted);
    this.input.setTired?.(!!p.exhausted);
    if (e.barBattery) e.barBattery.style.width = `${Math.max(0, p.battery)}%`;
    e.vbBattery?.classList.toggle('low', p.battery < 15);
    e.vbBattery?.classList.toggle('on', !!(p.flashOn || p.lampOn) && p.battery > 0);
    this.updateSlots();
    if (e.flareCount) e.flareCount.textContent = `x${p.flares}`;

    this.doorRun?.hud();
    this.escape?.hud();
    this.legacy?.hud();
    if (e.cycleChip) e.cycleChip.textContent = this.phaseLabel();
    if (e.codesChip) e.codesChip.textContent = `Códigos ${p.codes}/3 · Sec. ${this.seq.knownCount()}/6`;
    if (e.coinChip) e.coinChip.textContent = `${COIN} ${p.coins}`;
    if (e.notesChip) {
      e.notesChip.classList.toggle('hidden', !p.notes);
      if (p.notes) e.notesChip.textContent = `📖 ${p.notes}/8`;
    }
    if (e.weaponChip) {
      const wp = WEAPONS[p.weapon] || WEAPONS.fists;
      if (p.weapon === 'bow') {
        const bn = defOf(p.bowId)?.name || BOWS[p.bowId]?.name || wp.name;   // M7B: también los arcos del catálogo M6A
        const at = p.arrowType || 'flecha_comun';
        const left = at === 'flecha_comun' ? `${p.arrows} flechas${p.arrowsWorn ? ` (${p.arrowsWorn} gastadas)` : ''}` : `${p.ammo[at] || 0} ${ARROWS[at].name.toLowerCase()} · ${p.arrows} comunes`;
        e.weaponChip.textContent = `${wp.icon} ${bn} · ${left}`;
      } else if (p.weapon === 'machete') e.weaponChip.textContent = `${wp.icon} ${defOf(p.bladeId)?.name || SWORDS[p.bladeId || DEFAULT_BLADE]?.name || wp.name}`;   // M7B: el nombre del arma del catálogo (antes salía «Machete»)
      else if (p.weapon === 'spear') e.weaponChip.textContent = `${wp.icon} ${defOf(p.spearId)?.name || wp.name}`;
      else e.weaponChip.textContent = `${wp.icon} ${wp.name}`;
    }
    this.minimap?.drawCompass(e.compass, this);

    const cx = Math.floor(p.x), cy = Math.floor(p.y);
    const ct = w.typeAt(p.floor, cx, cy);
    let hint = '';
    const vn = this.camp?.nearest(p);
    const ch = this.companion?.state === 'down' ? this.companion.hint(p) : '';
    const cargo = this.camp && nearby(this.camp, this);
    const clearDock = this.camp && clearDockHint(this.camp, p);
    if (ch) hint = ch;
    else if (clearDock) hint = clearDock;
    else if (cargo) hint = 'Pulsa ⚡ para recoger · ' + cargo;
    else if (vn) hint = `Pulsa ⚡ para hablar con ${vn.def.name} · ${vn.def.title}`;
    else if (this.legacy?.hint()) hint = this.legacy.hint();
    else if (ct === T.HATCH_DOWN) hint = 'Pulsa ⚡ para bajar al subsuelo';
    else if (ct === T.HATCH_UP) hint = 'Pulsa ⚡ para subir a la superficie';
    else if (ct === T.EXIT || this.nearSeqPanel()) hint = `Pulsa ⚡ para usar el panel del Agujero (secuencia ${this.seq.knownCount()}/6)`;
    else hint = this.s03?.hint() || this.companion?.hint(p) || this.refugios?.hint() || this.pk?.hint() || this.explore?.hint(p) || this.disc?.hint() || this.fauna?.hint() || this.wx?.hint() || '';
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

/** E2: avisa de la zona sólo al cambiar de sector o de planta (no cada fotograma). */
function label0Changed(game, region, floor) {
  const k = floor * 100 + region;
  if (game._zoneK === k) return false;
  game._zoneK = k;
  return true;
}
