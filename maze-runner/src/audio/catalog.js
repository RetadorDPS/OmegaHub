/* =============================================================
   Catálogo central de sonidos (Misión 1)

   Cada ID lógico apunta a un grupo de archivos de audio/manifest.json
   (todas las variantes «prefijo_N») y fija cómo suena en el mundo:
     cat    categoría → bus de mezcla (ver CATS)
     vol    volumen base (0..1)       pr   ±variación de tono (semitonos)
     vr     ±variación de volumen     max  voces simultáneas de este ID
     pri    prioridad (0..3) para robar voces cuando se llena el cupo
     ref    distancia (u) a la que suena a volumen completo
     far    distancia máxima audible (más lejos no se reproduce)
     cd     separación mínima entre dos disparos (ms)
     load   lote de precarga: core | combat | creatures | world | camp | lazy
   Un ID puede cargarse aunque nadie lo use todavía (no cuesta CPU).
   ============================================================= */

/** Categorías del encargo → grupo de volumen que controla el jugador. */
export const CATS = {
  music: 'music', amb: 'amb', nature: 'amb',
  player: 'sfx', creatures: 'sfx', combat: 'sfx', npc: 'sfx', arch: 'sfx', events: 'sfx', ui: 'ui',
};

const sndDef = (prefix, o) => ({ prefix, cat: 'player', vol: 1, pr: 0.6, vr: 0.12, max: 3, pri: 1, ref: 2, far: 40, cd: 0, load: 'core', ...o });

export const SOUNDS = {
  // ---------------------------------------------------------- jugador
  'step.stone': sndDef('step_stone', { vol: 0.55, max: 4, far: 26, load: 'core' }),
  'step.dirt': sndDef('step_dirt', { vol: 0.55, max: 4, far: 24 }),
  'step.grass': sndDef('step_grass', { vol: 0.5, max: 4, far: 22 }),
  'step.wood': sndDef('step_wood', { vol: 0.55, max: 4, far: 26 }),
  'step.gravel': sndDef('step_gravel', { vol: 0.55, max: 4, far: 26 }),
  'step.metal': sndDef('step_metal', { vol: 0.5, max: 4, far: 30 }),
  'step.water': sndDef('step_water', { vol: 0.6, max: 4, far: 26 }),
  'player.cloth': sndDef('cloth', { vol: 0.35, max: 2, cd: 120 }),
  'player.gear': sndDef('gear', { vol: 0.32, max: 2, cd: 160 }),
  'player.jump': sndDef('jump', { vol: 0.6, max: 1, cd: 200 }),
  'player.land': sndDef('land', { vol: 0.75, max: 2, cd: 120 }),
  'player.landHeavy': sndDef('land_heavy', { vol: 0.9, max: 1 }),
  'player.breath': sndDef('breath', { vol: 0.4, max: 1, cd: 900, pr: 0.4 }),
  'player.breathLoop': sndDef('breath_tired_loop', { vol: 0.45, max: 1, pr: 0 }),
  'player.hurt': sndDef('hurt', { vol: 0.85, max: 1, cd: 260, pri: 3, pr: 0.8 }),
  'player.effort': sndDef('effort', { vol: 0.5, max: 1, cd: 500 }),
  'player.grunt': sndDef('grunt', { vol: 0.5, max: 1, cd: 400 }),
  'player.defeat': sndDef('defeat', { vol: 0.95, max: 1, pri: 3, pr: 0 }),
  'player.dodge': sndDef('dodge', { vol: 0.7, max: 2 }),
  // EXTRA: recoger / recursos / recompensas / subir de nivel: breves y suaves (tools/gen-soft-audio.py)
  'player.pickup': sndDef('pickup_soft', { vol: 0.55, max: 2, cd: 60, pr: 0.3 }),
  'player.resource': sndDef('resource_soft', { vol: 0.5, max: 2, cd: 80, pr: 0.4 }),
  'ui.reward': sndDef('reward_soft', { cat: 'ui', vol: 0.5, max: 1, cd: 250, pr: 0 }),
  'ui.levelup': sndDef('levelup_soft', { cat: 'ui', vol: 0.55, max: 1, cd: 1500, pr: 0 }),
  'player.coins': sndDef('coins', { vol: 0.6, max: 2, cd: 60 }),
  'player.equip': sndDef('equip', { vol: 0.6, max: 1, cd: 80 }),
  'player.equipArmor': sndDef('equip_armor', { vol: 0.7, max: 1 }),
  'player.unsheathe': sndDef('unsheathe', { vol: 0.6, max: 1, cd: 120 }),
  'player.interact': sndDef('interact', { vol: 0.55, max: 2, cd: 60 }),
  'player.page': sndDef('page', { vol: 0.5, max: 2, cd: 60 }),
  'player.drink': sndDef('drink', { vol: 0.6, max: 1 }),
  'player.heal': sndDef('heal', { vol: 0.6, max: 1, cd: 400 }),

  // ---------------------------------------------------------- combate
  'combat.swing': sndDef('swing', { cat: 'combat', vol: 0.7, max: 3, load: 'core', pr: 1 }),
  'combat.swingHeavy': sndDef('swing_heavy', { cat: 'combat', vol: 0.8, max: 2, load: 'core' }),
  'combat.hitFlesh': sndDef('hit_flesh', { cat: 'combat', vol: 0.9, max: 3, pri: 2, load: 'core' }),
  'combat.hitHeavy': sndDef('hit_heavy', { cat: 'combat', vol: 0.95, max: 2, pri: 2, load: 'core' }),
  'combat.hitArmor': sndDef('hit_armor', { cat: 'combat', vol: 0.85, max: 2, pri: 2, load: 'core' }),
  'combat.clash': sndDef('clash', { cat: 'combat', vol: 0.8, max: 2, pri: 2, load: 'core' }),
  'combat.block': sndDef('block', { cat: 'combat', vol: 0.85, max: 2, pri: 2, load: 'core' }),
  'combat.kill': sndDef('kill_crunch', { cat: 'combat', vol: 1, max: 1, pri: 3, load: 'core', pr: 0.4 }),
  'bow.draw': sndDef('bow_draw', { cat: 'combat', vol: 0.55, max: 1, cd: 200, load: 'core' }),
  'bow.release': sndDef('bow_release', { cat: 'combat', vol: 0.8, max: 2, pri: 2, load: 'core' }),
  'arrow.fly': sndDef('arrow_fly', { cat: 'combat', vol: 0.5, max: 3, ref: 1.5, far: 30, load: 'core' }),
  'arrow.wood': sndDef('arrow_wood', { cat: 'combat', vol: 0.8, max: 3, far: 40, load: 'core' }),
  'arrow.stone': sndDef('arrow_stone', { cat: 'combat', vol: 0.75, max: 3, far: 40, load: 'core' }),
  'arrow.flesh': sndDef('arrow_flesh', { cat: 'combat', vol: 0.9, max: 3, pri: 2, far: 40, load: 'core' }),
  'arrow.whistle': sndDef('arrow_whistle', { cat: 'combat', vol: 0.6, max: 2, far: 60, load: 'core' }),
  'arrow.snap': sndDef('arrow_snap', { cat: 'combat', vol: 0.6, max: 2, load: 'core' }),
  'flare.ignite': sndDef('flare_ignite', { cat: 'events', vol: 0.7, max: 2, load: 'core' }),

  // ---------------------------------------------------------- arquitectura y sucesos
  'world.thunder': sndDef('thunder', { cat: 'nature', vol: 0.9, max: 1, pri: 2, pr: 0.8, load: 'world' }),
  'world.quake': sndDef('quake', { cat: 'events', vol: 0.9, max: 1, pri: 3, load: 'world' }),
  'world.caveIn': sndDef('cave_in', { cat: 'arch', vol: 0.8, max: 1, pri: 2, far: 90, ref: 6, load: 'world' }),
  'world.stoneDoor': sndDef('stone_door', { cat: 'arch', vol: 1, max: 3, pri: 3, ref: 8, far: 160, load: 'world' }),
  'world.wallGrind': sndDef('wall_grind', { cat: 'arch', vol: 1, max: 3, pri: 3, ref: 8, far: 160, load: 'world' }),
  'world.wallBoom': sndDef('wall_boom', { cat: 'arch', vol: 1, max: 2, pri: 3, ref: 8, far: 200, load: 'world' }),
  // EXP-01B · el Verdugo: la espada arrastrada se oye antes de verlo (mucho alcance)
  'world.swordDrag': sndDef('sword_drag', { cat: 'creatures', vol: 0.95, pr: 0.8, max: 1, pri: 3, ref: 7, far: 120, load: 'world' }),
  'world.swordLift': sndDef('sword_lift', { cat: 'creatures', vol: 0.9, max: 1, pri: 3, ref: 5, far: 70, load: 'world' }),
  'world.swordSlam': sndDef('sword_slam', { cat: 'creatures', vol: 1, max: 1, pri: 3, ref: 6, far: 140, load: 'world' }),
  'world.chains': sndDef('chains', { cat: 'arch', vol: 0.8, max: 2, ref: 4, far: 70, load: 'world' }),
  'world.mechanism': sndDef('mechanism', { cat: 'arch', vol: 0.75, max: 2, ref: 3, far: 60, load: 'world' }),
  'world.ironDoor': sndDef('iron_door', { cat: 'arch', vol: 0.8, max: 1, ref: 3, far: 50, load: 'world' }),
  'world.doorOpen': sndDef('door_open', { cat: 'arch', vol: 0.7, max: 1, ref: 3, far: 30, load: 'world' }),
  'world.doorClose': sndDef('door_close', { cat: 'arch', vol: 0.7, max: 1, ref: 3, far: 30, load: 'world' }),
  'world.lock': sndDef('lock', { cat: 'arch', vol: 0.6, max: 1, load: 'world' }),
  'world.stonesFall': sndDef('stones_fall', { cat: 'arch', vol: 0.6, max: 1, ref: 3, far: 70, load: 'world' }),
  'world.treeCreak': sndDef('tree_creak', { cat: 'nature', vol: 0.45, max: 1, ref: 4, far: 50, load: 'world' }),
  'world.vines': sndDef('vine_rustle', { cat: 'nature', vol: 0.4, max: 1, ref: 3, far: 30, load: 'world' }),
  'world.drip': sndDef('drip', { cat: 'nature', vol: 0.45, max: 2, ref: 3, far: 40, load: 'world' }),
  'world.distantGrowl': sndDef('distant_growl', { cat: 'events', vol: 0.55, max: 1, ref: 30, far: 400, pr: 1.5, load: 'world' }),
  'world.distantUnknown': sndDef('distant_unknown', { cat: 'events', vol: 0.5, max: 1, ref: 30, far: 400, pr: 1.5, load: 'world' }),
  'world.distantMetal': sndDef('distant_metal', { cat: 'arch', vol: 0.45, max: 1, ref: 30, far: 400, pr: 1.5, load: 'world' }),
  'nature.bird': sndDef('bird', { cat: 'nature', vol: 0.4, max: 2, ref: 6, far: 120, pr: 1.2, load: 'world' }),
  'nature.birdNight': sndDef('bird_night', { cat: 'nature', vol: 0.35, max: 1, ref: 8, far: 120, load: 'world' }),
  'nature.crow': sndDef('crow', { cat: 'nature', vol: 0.4, max: 1, ref: 8, far: 140, load: 'world' }),
  'nature.frog': sndDef('frog', { cat: 'nature', vol: 0.3, max: 1, ref: 4, far: 60, load: 'world' }),
  'nature.insect': sndDef('insect', { cat: 'nature', vol: 0.3, max: 2, ref: 2, far: 25, load: 'world' }),

  // ---------------------------------------------------------- campamento (NPC)
  'npc.anvil': sndDef('anvil', { cat: 'npc', vol: 0.55, max: 1, ref: 4, far: 70, load: 'camp' }),
  'npc.smith': sndDef('smith_hammer', { cat: 'npc', vol: 0.55, max: 1, ref: 4, far: 60, load: 'camp' }),
  'npc.woodcut': sndDef('woodcut', { cat: 'npc', vol: 0.5, max: 1, ref: 4, far: 60, load: 'camp' }),
  'npc.hammer': sndDef('hammer', { cat: 'npc', vol: 0.45, max: 1, ref: 3, far: 45, load: 'camp' }),
  'npc.chop': sndDef('chop', { cat: 'npc', vol: 0.4, max: 1, ref: 3, far: 40, load: 'camp' }),
  'npc.pot': sndDef('pot', { cat: 'npc', vol: 0.4, max: 1, ref: 3, far: 35, load: 'camp' }),
  'npc.page': sndDef('page', { cat: 'npc', vol: 0.35, max: 1, ref: 2, far: 18, load: 'camp' }),

  // ---------------------------------------------------------- interfaz
  'ui.click': sndDef('ui_click', { cat: 'ui', vol: 0.5, max: 2, pr: 0.3, load: 'core' }),
  'ui.open': sndDef('ui_open', { cat: 'ui', vol: 0.5, max: 1, load: 'core' }),
  'ui.close': sndDef('ui_close', { cat: 'ui', vol: 0.5, max: 1, load: 'core' }),
  'ui.page': sndDef('ui_page', { cat: 'ui', vol: 0.5, max: 1, load: 'core' }),
  'ui.coin': sndDef('coin_soft', { cat: 'ui', vol: 0.45, max: 2, load: 'core', pr: 0.3 }),
  'ui.buy': sndDef('ui_buy', { cat: 'ui', vol: 0.6, max: 1, load: 'core' }),
  'ui.equip': sndDef('ui_equip', { cat: 'ui', vol: 0.55, max: 1, load: 'core' }),
  'ui.chalk': sndDef('ui_chalk', { cat: 'player', vol: 0.5, max: 1, load: 'core' }),
};

/* Perfiles sonoros de criaturas: cada especie tiene su propio juego de
   voces (prefijo cr_<especie>_<evento>) y su forma de moverse. */
export const CREATURE_EVENTS = ['idle', 'breath', 'step', 'growl', 'alert', 'roar', 'chase', 'windup', 'attack', 'slam', 'spit', 'splat', 'hurt', 'recoil', 'retreat', 'death'];

export const CREATURE_PROFILE = {
  comun: { stride: 1.7, stepVol: 0.55, idleEvery: [5, 11], chaseEvery: [1.8, 3.2], ref: 5, far: 70, vol: 1, voice: 'growl' },
  acechador: { stride: 0.9, stepVol: 0.35, idleEvery: [3, 7], chaseEvery: [1.2, 2.2], ref: 3, far: 55, vol: 0.85, voice: 'growl' },
  bruto: { stride: 2.6, stepVol: 0.9, idleEvery: [6, 12], chaseEvery: [2.4, 4], ref: 8, far: 110, vol: 1, voice: 'growl' },
  escupidor: { stride: 1.4, stepVol: 0.45, idleEvery: [4, 9], chaseEvery: [1.6, 3], ref: 5, far: 70, vol: 0.95, voice: 'growl' },
  palido: { stride: 1.15, stepVol: 0.4, idleEvery: [3.5, 8], chaseEvery: [1.4, 2.6], ref: 4, far: 60, vol: 0.95, voice: 'growl', breath: true },
  escarabajo: { stride: 0.5, stepVol: 0, idleEvery: [3, 8], ref: 2, far: 22, vol: 0.6 },
  vaca: { stride: 0, stepVol: 0, idleEvery: [14, 30], ref: 6, far: 90, vol: 0.7 },
};

for (const sp of Object.keys(CREATURE_PROFILE)) {
  const P = CREATURE_PROFILE[sp];
  for (const ev of CREATURE_EVENTS) {
    const imp = ev === 'death' || ev === 'roar' || ev === 'alert' || ev === 'recoil';
    SOUNDS[`cr.${sp}.${ev}`] = sndDef(`cr_${sp}_${ev}`, {
      cat: 'creatures', vol: P.vol * (ev === 'step' ? P.stepVol : ev === 'breath' || ev === 'idle' ? 0.7 : 1),
      pr: ev === 'step' ? 1 : 0.9, max: ev === 'step' ? 4 : 2, pri: imp ? 3 : ev === 'step' || ev === 'idle' ? 0 : 2,
      ref: ev === 'step' ? Math.max(1.5, P.ref * 0.5) : P.ref, far: ev === 'step' ? P.far * 0.45 : imp ? P.far * 1.4 : P.far,
      cd: ev === 'step' ? 90 : 250, load: 'creatures',
    });
  }
}

/** Ambientes en bucle (camas sonoras). */
export const BEDS = {
  wind: { file: 'amb/wind_maze', cat: 'amb' },
  gusts: { file: 'amb/wind_gusts', cat: 'amb' },
  drips: { file: 'amb/drips_cave', cat: 'amb' },
  drone: { file: 'amb/dungeon_drone', cat: 'amb' },
  birds: { file: 'amb/birds_day', cat: 'nature' },
  crickets: { file: 'amb/crickets', cat: 'nature' },
  fire: { file: 'amb/fire_camp', cat: 'nature', spatial: true, ref: 3, far: 60 },
  rain: { file: 'amb/rain', cat: 'nature' },
  water: { file: 'amb/water_flow', cat: 'nature' },
  rumble: { file: 'amb/rumble_far', cat: 'amb' },
  beasts: { file: 'amb/beast_far', cat: 'amb' },
  heartSlow: { file: 'amb/heart_slow', cat: 'player' },
  heartFast: { file: 'amb/heart_fast', cat: 'player' },
  breath: { file: 'sfx/breath_tired_loop', cat: 'player' },
};

/** Estados de música → pista (audio/music/*.mp3). */
export const MUSIC = {
  menu: { file: 'menu', vol: 0.8 },
  camp: { file: 'area_ambient', vol: 0.85 },   // EXTRA: pieza ambiental original del Área
  explore_day: { file: 'explore_day', vol: 0.55, rest: true },
  explore_myst: { file: 'explore_myst', vol: 0.55, rest: true },
  discovery: { file: 'explore_day', vol: 0.6 },
  danger: { file: 'tension', vol: 0.65 },
  tension: { file: 'tension', vol: 0.7 },
  night: { file: 'night', vol: 0.65, rest: true },
  tunnels: { file: 'tunnels', vol: 0.6, rest: true },
  chase: { file: 'chase', vol: 0.75 },
  flee: { file: 'chase', vol: 0.65 },
  combat: { file: 'combat', vol: 0.75 },
  return: { file: 'area_ambient', vol: 0.7 },
  silence: { file: null, vol: 0 },
};

export const STINGS = {
  victory: 'sting_victory', defeat: 'sting_defeat', discovery: 'sting_discovery_soft', danger: 'sting_danger', night: 'sting_night',
};
