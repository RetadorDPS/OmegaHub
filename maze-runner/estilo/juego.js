// Maze Runner · Experiencia estilizada — reglas del juego.
// Movimiento con colisiones por capas (suelo, piezas, cuerpos), parkour, combate con los
// golpes del juego original (MOVES), criaturas con estados y ataques anunciados, minijefes
// y guardián por fases, botín, secretos, progresión, oficios del Área y día y noche.
// Las partidas se guardan aparte (localStorage «mr_estilo_v1»): nunca tocan las del original.
import { index, inWorld, MAT, sectorOf, SECTORS } from './mundo.js';
import { MOVES, DODGE } from '../src/combat.js';
import { WEAPON_DEFS, movesKey } from '../src/data/items.js';
import { ARMOR } from '../src/camp.js';
import { mount, suit, ALBA_SET } from './actores.js';
import { ESTUARIO, ELITE_SHIELD, ELITE_SWORD } from './elite.js';

const { sin, cos, hypot, atan2, PI, min, max, abs, floor: fl } = Math;
export const dist = (a, b) => hypot(a.x - b.x, a.z - b.z);
export const face = (a, b) => atan2(b.x - a.x, b.z - a.z);
export const turn = (a, b, k) => a + atan2(sin(b - a), cos(b - a)) * k;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
export const SAVE_KEY = 'mr_estilo_v1';
const DAY = 720; // segundos reales por día completo

// ─────────────── criaturas ───────────────
// hp, radio, velocidad, daño, alcance, preparación, vista, experiencia, ataque, armadura
export const BESTIARIO = {
  liebre: { name: 'Liebre', hp: 10, r: 0.25, sp: 4.6, pow: 0, reach: 0, wind: 1, sight: 7, xp: 2, calm: true, loot: ['carne'] },
  lobo: { name: 'Lobo del umbral', hp: 64, r: 0.45, sp: 4.7, pow: 11, reach: 1.7, wind: 0.55, sight: 12, xp: 14, kind: 'lunge', loot: ['piel', 'colmillo'] },
  zorro: { name: 'Zorro ceniciento', hp: 36, r: 0.35, sp: 5, pow: 7, reach: 1.4, wind: 0.42, sight: 10, xp: 8, kind: 'bite', loot: ['piel'] },
  jabali: { name: 'Jabalí', hp: 95, r: 0.55, sp: 3.6, pow: 16, reach: 1.9, wind: 0.8, sight: 9, xp: 18, kind: 'charge', loot: ['carne', 'piel'] },
  lince: { name: 'Lince', hp: 58, r: 0.4, sp: 5.2, pow: 12, reach: 1.9, wind: 0.5, sight: 12, xp: 15, kind: 'leap', loot: ['piel'] },
  oso: { name: 'Oso pardo', hp: 190, r: 0.7, sp: 3.4, pow: 24, reach: 2.2, wind: 1, sight: 9, xp: 36, kind: 'slam', loot: ['piel', 'carne', 'garra'] },
  caiman: { name: 'Caimán del aljibe', hp: 125, r: 0.6, sp: 2.6, pow: 20, reach: 2.1, wind: 0.7, sight: 8, xp: 24, kind: 'bite', armor: 0.2, loot: ['escama'] },
  murcielago: { name: 'Murciélago', hp: 18, r: 0.3, sp: 5.6, pow: 5, reach: 1.3, wind: 0.35, sight: 11, xp: 6, kind: 'bite', fly: 1.1, loot: ['membrana'] },
  arana: { name: 'Tejedora', hp: 44, r: 0.5, sp: 3.9, pow: 9, reach: 1.6, wind: 0.5, sight: 9, xp: 12, kind: 'bite', loot: ['seda'] },
  rata: { name: 'Rata de cripta', hp: 14, r: 0.25, sp: 4.2, pow: 4, reach: 1, wind: 0.35, sight: 8, xp: 4, kind: 'bite', loot: [] },
  sapo: { name: 'Sapo cornudo', hp: 26, r: 0.35, sp: 2.4, pow: 7, reach: 5, wind: 0.7, sight: 9, xp: 7, kind: 'spit', ranged: true, loot: ['veneno'] },
  serpiente: { name: 'Serpiente', hp: 32, r: 0.35, sp: 3.4, pow: 10, reach: 1.5, wind: 0.45, sight: 8, xp: 10, kind: 'bite', loot: ['veneno'] },
  escarabajo: { name: 'Escarabajo pétreo', hp: 52, r: 0.45, sp: 2.4, pow: 9, reach: 1.3, wind: 0.55, sight: 7, xp: 10, kind: 'bite', armor: 0.3, loot: ['quitina'] },
  centinela: { name: 'Centinela de piedra', hp: 150, r: 0.6, sp: 2.3, pow: 19, reach: 2.1, wind: 0.9, sight: 10, xp: 28, kind: 'slam', armor: 0.35, loot: ['piedra_viva'] },
  esqueleto: { name: 'Esqueleto', hp: 58, r: 0.38, sp: 3.1, pow: 12, reach: 1.95, wind: 0.62, sight: 11, xp: 14, kind: 'sword', human: true, loot: ['hueso'] },
  griever: { name: 'Laceador', hp: 170, r: 0.8, sp: 3.9, pow: 22, reach: 2.4, wind: 0.8, sight: 12, xp: 40, kind: 'lunge', loot: ['aguijon'] },
  forajido: { name: 'Saqueador', hp: 72, r: 0.4, sp: 3.5, pow: 13, reach: 2, wind: 0.64, sight: 12, xp: 16, kind: 'sword', human: true, loot: ['fichas'] },
  alacran: { name: 'Alacrán de basalto', hp: 115, r: 0.6, sp: 3.1, pow: 17, reach: 2.2, wind: 0.55, sight: 10, xp: 26, kind: 'sting', armor: 0.2, loot: ['quitina'] },
  // Muñecos y dianas del campo de entrenamiento: encajan los golpes y enseñan el daño.
  muneco: { name: 'Muñeco de práctica', hp: 600, r: 0.4, sp: 0, pow: 0, reach: 0, wind: 1, sight: 0, xp: 0, dummy: true, loot: [] },
  diana: { name: 'Diana', hp: 600, r: 0.55, sp: 0, pow: 0, reach: 0, wind: 1, sight: 0, xp: 0, dummy: true, loot: [] },
  // Minijefes y guardián.
  nhal: { name: 'Nhal · La raíz hambrienta', hp: 430, r: 0.95, sp: 1.8, pow: 25, reach: 3.3, wind: 1.1, sight: 12, xp: 120, kind: 'slam', boss: 'mini', reward: 'colmillo_umbral' },
  viuda: { name: 'La viuda del coro', hp: 380, r: 0.55, sp: 1.6, pow: 17, reach: 7, wind: 1.0, sight: 13, xp: 110, kind: 'spit', ranged: true, boss: 'mini', reward: 'daga_ritual', summon: 'murcielago' },
  veyra: { name: 'Veyra · Branquias del aljibe', hp: 410, r: 0.9, sp: 2.2, pow: 22, reach: 3.2, wind: 0.95, sight: 12, xp: 120, kind: 'slam', boss: 'mini', reward: 'aguja_niebla' },
  coloso: { name: 'Coloso de la cantera', hp: 540, r: 1.1, sp: 1.8, pow: 30, reach: 3.4, wind: 1.25, sight: 12, xp: 140, kind: 'slam', armor: 0.3, boss: 'mini', reward: 'quiebramuros' },
  verraco: { name: 'Verraco de los contrafuertes', hp: 390, r: 0.85, sp: 3.4, pow: 24, reach: 2.4, wind: 0.85, sight: 12, xp: 115, kind: 'charge', boss: 'mini', reward: 'hacha_verdugo' },
  capitan: { name: 'Capitán saqueador', hp: 360, r: 0.45, sp: 3.4, pow: 19, reach: 2.4, wind: 0.6, sight: 13, xp: 115, kind: 'sword', human: true, boss: 'mini', reward: 'espada_cruel', combo: 3 },
  ossia: { name: 'Ossia · Manto de los huesos', hp: 400, r: 0.9, sp: 1.9, pow: 22, reach: 3.2, wind: 1.05, sight: 12, xp: 120, kind: 'slam', boss: 'mini', reward: 'baculo_brasas', summon: 'esqueleto' },
  urd: { name: 'Urd · Custodio del bronce', hp: 980, r: 1.2, sp: 2.1, pow: 30, reach: 3.6, wind: 1.15, sight: 16, xp: 400, kind: 'slam', boss: 'guardian', reward: 'aguja_alba', summon: 'esqueleto' },
};
// Recompensas por tipo de cofre especial.
const PIEZA = { alba_guantes: 'guantes_custodio', alba_casco: 'casco_custodio', alba_botas: 'botas_custodio' };
const ARMA = { arco: 'arco_tendon', hacha: 'hacha_doble', baston: 'vara_cristal' };
// Puertas de progreso: preparado para más territorios y guardianes.
export const GATES = { sellos: { need: 3, item: 'sello', label: 'Puerta de los Tres Sellos' } };
// Escalones de la armería de pruebas.
export const ARMERIA = {
  basico: { label: 'Básico', armor: ['cuero', 'explorador', 'cazador'], weapons: ['espada_chapa', 'hachuela', 'daga_hueso', 'lanza_tosca', 'arco_rama', 'baston_aprendiz', 'maza_hueso', 'escudo_tablas'], price: 0 },
  avanzado: { label: 'Avanzado', armor: ['hueso', 'guerrero', 'antiguo', 'brann'], weapons: ['espada_peregrino', 'espada_bastarda', 'montante_hierro', 'hacha_barbada', 'martillo_guerra', 'maza_rebordes', 'estilete', 'lanza_hoja', 'arco_tendon', 'vara_cristal', 'escudo_cometa', 'rodela_cuero'], price: 60 },
  // Arte 10: armería de pruebas gratuita con el arsenal élite (Codex · Élite 03 y lo que añade Claude).
  // Sus ventajas viven sólo en las ranuras de esta experiencia: las partidas del juego original no se tocan.
  elite: { label: 'Élite · pruebas', armor: ['estuario', 'alba'], weapons: ['velaria', 'egida_pleamar', 'promesa_alba', 'aguja_alba'], price: 0 },
  excepcional: { label: 'Excepcional', armor: ['alba', 'custodio', 'cruel'], weapons: ['promesa_alba', 'aguja_alba', 'mandoble_ruinas', 'eco_laberinto', 'hacha_verdugo', 'quiebramuros', 'baculo_brasas', 'aguja_niebla', 'arco_cruel', 'paves_ruinas', 'egida_custodio'], price: -1 },
};
// Escudos: se consulta en el momento (Arte 10 registra escudos nuevos en tiempo de ejecución).
const isShield = (id) => WEAPON_DEFS[id]?.family === 'escudo';
const REGALO_ELITE = () => [...Object.values(ESTUARIO), ELITE_SWORD, ELITE_SHIELD];

function nuevo(name = 'Corredor') {
  return {
    v: 1,
    name,
    x: 0.5,
    z: 3.5,
    angle: PI,
    hour: 0.34,
    day: 1,
    lvl: 1,
    xp: 0,
    hp: 120,
    fichas: 40,
    tonicos: 3,
    flechas: 20,
    mats: {},
    // Equipo inicial (Arte 10): el conjunto élite del Estuario, Velaria y la Égida de Pleamar.
    armor: { ...ESTUARIO },
    wid: ELITE_SWORD,
    shield: ELITE_SHIELD,
    owned: [...REGALO_ELITE(), 'promesa_alba', ...Object.values(ALBA_SET), ...ARMERIA.basico.weapons, ...ARMERIA.basico.armor.flatMap((s) => Object.values(suit(s)))],
    opened: [],
    killed: [],
    doors: [],
    sellos: 0,
    explored: '',
    caja: 0,
    nodes: {},
    mejoras: {},
    played: 0,
    created: Date.now(),
  };
}

export function partidas() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    return Array.isArray(d?.slots) ? d.slots.concat([null, null, null]).slice(0, 3) : [null, null, null];
  } catch {
    return [null, null, null];
  }
}
function escribir(slots) {
  localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, slots }));
}
export function borrarPartida(i) {
  const s = partidas();
  s[i] = null;
  escribir(s);
}

export function juego(W, L, slot, data, hooks = {}) {
  // Punto de partida y de regreso: al sur de la hogata, fuera del círculo de troncos.
  const H = W.things.find((t) => t.k === 'hogata') || { x: 0.5, z: 0.5 };
  const HOME = { x: H.x, z: H.z + 5.4 };
  const S = data ? { ...nuevo(), ...data } : { ...nuevo(hooks.name), x: HOME.x, z: HOME.z };
  const sound = hooks.sound || (() => {});
  const toast = (msg, sec = 2.6) => {
    G.msg = msg;
    G.msgUntil = G.t + sec;
  };
  // ─────────── jugador ───────────
  const p = {
    x: S.x,
    z: S.z,
    y: 0,
    angle: S.angle,
    speedNow: 0,
    vy: 0,
    mv: null,
    crouch: false,
    atk: null,
    dodge: null,
    guard: false,
    draw: 0,
    hitT: 0,
    grace: 0,
    roll: 0,
    cool: 0,
    skillCd: 0,
    combo: 0,
    comboT: 0,
    hp: S.hp,
    st: 100,
    mana: 60,
    lamp: false,
    armor: S.armor,
    wid: S.wid,
    shield: S.shield,
    r: 0.32,
    resting: null,
  };
  for (const id of S.doors) W.opened.add(id);
  const killed = new Set(S.killed),
    opened = new Set(S.opened),
    owned = new Set(S.owned);
  const input = { x: 0, z: 0, attack: false, guard: false, run: false };
  const G = {
    S,
    p,
    input,
    t: 0,
    msg: '',
    msgUntil: 0,
    enemies: [],
    shots: [],
    fx: [],
    numbers: [],
    focus: null,
    boss: null,
    shop: null,
    owned,
    opened,
    killed,
    dirty: false,
  };
  p.y = W.ground(p.x, p.z);
  // Partidas estilizadas anteriores a Arte 10: se les regala el arsenal élite (sin cambiar lo que llevan puesto).
  if (!S.regaloElite) {
    for (const id of REGALO_ELITE()) owned.add(id);
    S.regaloElite = 1;
    if (data) toast('Nuevo en la armería: conjunto del Estuario, Velaria y Égida de Pleamar', 4);
  }

  // ─────────── estadísticas derivadas del equipo y el nivel ───────────
  function stats() {
    const d = WEAPON_DEFS[p.wid] || {};
    const m = mount(p.wid);
    let red = 0,
      kg = 0;
    for (const id of Object.values(p.armor)) {
      const a = ARMOR[id];
      if (a) {
        red += a.red || 0.05;
        kg += (a.red || 0.05) * 18;
      }
    }
    if (p.shield) red += 0.06;
    const up = S.mejoras[p.wid] || 0;
    const lvl = S.lvl;
    return {
      dmg: ((d.stats?.dmg || 24) * 0.42 + 5) * (1 + up * 0.12) * (1 + (lvl - 1) * 0.06),
      speed: d.stats?.speed || 1,
      reach: m.ranged ? 11 : (d.stats?.reach || 2.4) * 0.78 + 0.25,
      red: min(0.62, red * 0.55),
      load: kg > 14 ? 'pesada' : kg > 7 ? 'media' : 'ligera',
      hpMax: 120 + (lvl - 1) * 14,
      stMax: 100 + (lvl - 1) * 5 + (S.altar ? 20 : 0),
      manaMax: 60 + (lvl - 1) * 6,
      ...m,
    };
  }
  let ST = stats();
  G.refresh = () => {
    ST = stats();
    G.stats = ST;
  };
  G.refresh();

  // ─────────── colisiones ───────────
  // Capa 1: celdas (muros y puertas cerradas). Capa 2: piezas con altura (cajas, troncos,
  // muros bajos…): se suben si no pasan de 0,45 m y se cruzan agachado si dejan hueco.
  const cellFree = (x, z) => {
    if (!inWorld(x, z)) return false;
    const c = index(x, z);
    return W.floor[c] === 1 && !W.blocked(c);
  };
  // Rejilla de colisiones por celda para no recorrer todas las piezas.
  const colGrid = new Map();
  for (const c of W.colliders) {
    for (let z = fl(c.z0); z <= fl(c.z1); z++)
      for (let x = fl(c.x0); x <= fl(c.x1); x++) {
        const k = index(x, z);
        if (!colGrid.has(k)) colGrid.set(k, []);
        colGrid.get(k).push(c);
      }
  }
  function nearCols(x, z, r, out = []) {
    out.length = 0;
    for (let zz = fl(z - r); zz <= fl(z + r); zz++)
      for (let xx = fl(x - r); xx <= fl(x + r); xx++) {
        const l = colGrid.get(index(xx, zz));
        if (l) for (const c of l) if (!out.includes(c)) out.push(c);
      }
    return out;
  }
  const _c = [];
  const overlap = (c, x, z, r) => x + r > c.x0 && x - r < c.x1 && z + r > c.z0 && z - r < c.z1;
  // Altura de apoyo bajo un punto: suelo o la cara superior de una pieza baja.
  function support(x, z, y, r = 0.2) {
    let h = W.ground(x, z);
    for (const c of nearCols(x, z, r, _c)) if (overlap(c, x, z, r * 0.6) && c.y1 <= y + 0.46 && c.y1 > h) h = c.y1;
    return h;
  }
  function legal(a, x, z, y = a.y) {
    const r = a.r || 0.3;
    for (const [i, j] of [[-r, -r], [r, -r], [r, r], [-r, r]]) if (!cellFree(x + i, z + j)) return false;
    // un escalón del terreno de más de 0,45 m también frena
    const g = W.ground(x, z);
    if (g > y + 0.46 && !(a.mv && a.mv.st === 'air')) return false;
    const top = y + (a.crouch ? 1.0 : 1.75);
    for (const c of nearCols(x, z, r, _c)) {
      if (!overlap(c, x, z, r)) continue;
      if (c.y1 <= y + 0.46) continue; // se sube
      if (c.y0 >= top - 0.02) continue; // se pasa por debajo
      if (c.id && W.opened.has(c.id)) continue;
      return false;
    }
    // cuerpos: criaturas y jugador. Se permite separarse de un cuerpo con el que ya se toca.
    const body = (o, rr) => {
      const dn = hypot(o.x - x, o.z - z);
      return dn < rr && dn < hypot(o.x - a.x, o.z - a.z);
    };
    if (a !== p && body(p, r + p.r)) return false;
    for (const e of G.enemies) if (e !== a && e.hp > 0 && e.active && !e.hidden && !e.B.fly && body(e, e.r + r * 0.9)) return false;
    return true;
  }
  function move(a, dx, dz, dt) {
    const x0 = a.x,
      z0 = a.z;
    const l = hypot(dx, dz),
      n = Math.ceil(l / 0.2) || 1;
    for (let s = 0; s < n; s++) {
      if (legal(a, a.x + dx / n, a.z)) a.x += dx / n;
      if (legal(a, a.x, a.z + dz / n)) a.z += dz / n;
    }
    a.speedNow = hypot(a.x - x0, a.z - z0) / max(dt, 1e-4);
  }
  // ¿Hay línea libre entre dos puntos? (muros y puertas; las piezas altas tapan la vista)
  function sees(a, b, eye = 1.4) {
    const n = Math.ceil(dist(a, b) / 0.35);
    for (let s = 1; s < n; s++) {
      const x = a.x + ((b.x - a.x) * s) / n,
        z = a.z + ((b.z - a.z) * s) / n;
      if (!cellFree(x, z)) return false;
    }
    return true;
  }
  G.sees = sees;
  G.cellFree = cellFree;
  G.support = support;

  // ─────────── criaturas ───────────
  let seq = 0;
  function spawnEnemy(s, extra = {}) {
    const B = BESTIARIO[s.type] || BESTIARIO.rata;
    const e = {
      id: s.id || 'x' + ++seq,
      type: s.type,
      name: B.name,
      B,
      x: s.x,
      z: s.z,
      y: W.ground(s.x, s.z) + (B.fly || 0),
      angle: Math.random() * 2 * PI,
      hp: B.hp,
      max: B.hp,
      r: B.r,
      state: s.mode === 'sleep' ? 'sleep' : 'idle',
      mode: s.mode,
      home: { x: s.x, z: s.z },
      pts: s.pts,
      pi: 0,
      group: s.group,
      night: !!s.night,
      boss: B.boss,
      weapon: s.weapon,
      speedNow: 0,
      cool: 1 + Math.random(),
      hitT: 0,
      warn: null,
      wander: null,
      active: false,
      phase: 1,
      exposed: 0,
      summoned: 0,
      ...extra,
    };
    G.enemies.push(e);
    return e;
  }
  for (const s of W.spawns) {
    if (killed.has(s.id) && (BESTIARIO[s.type]?.boss || s.boss)) continue;
    spawnEnemy(s);
  }
  for (const q of W.props) if ((q.k === 'muneco' && !q.equip && q.n === 0) || q.k === 'diana') spawnEnemy({ type: q.k, x: q.x, z: q.z, mode: 'guard', id: 'dummy-' + q.x + ',' + q.z }, { angle: q.rot || 0, prop: true });

  // Campo de distancias hacia el jugador (BFS por celdas), para perseguir esquinando.
  const N = W.N,
    O = W.O;
  const flow = new Int16Array(N * N).fill(-1);
  let flowAt = -1,
    flowT = 0;
  function updateFlow() {
    const c0 = index(p.x, p.z);
    if (c0 === flowAt && G.t - flowT < 1.2) return;
    flowAt = c0;
    flowT = G.t;
    flow.fill(-1);
    const q = [c0];
    flow[c0] = 0;
    for (let h = 0; h < q.length; h++) {
      const c = q[h],
        d = flow[c];
      if (d > 34) continue;
      const x = c % N,
        z = (c / N) | 0;
      for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + i,
          zz = z + j;
        if (xx < 0 || zz < 0 || xx >= N || zz >= N) continue;
        const k = zz * N + xx;
        if (flow[k] >= 0 || !W.floor[k] || W.blocked(k)) continue;
        flow[k] = d + 1;
        q.push(k);
      }
    }
  }
  function chaseDir(e) {
    if (sees(e, p)) return [p.x - e.x, p.z - e.z];
    const c = index(e.x, e.z),
      d = flow[c];
    if (d < 0) return null;
    const x = c % N,
      z = (c / N) | 0;
    let best = null,
      bd = d;
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const k = (z + j) * N + x + i;
      if (flow[k] >= 0 && flow[k] < bd) {
        if (i && j && (flow[z * N + x + i] < 0 || flow[(z + j) * N + x] < 0)) continue;
        bd = flow[k];
        best = [x + i - O + 0.5 - e.x, z + j - O + 0.5 - e.z];
      }
    }
    return best;
  }
  const night = () => {
    const h = S.hour % 1;
    return h < 0.24 || h > 0.78;
  };
  G.night = night;

  function wound(e, amount, from = p, kind = 'blade') {
    if (e.hp <= 0) return;
    if (e.B.dummy) {
      const v = Math.round(amount * (0.9 + Math.random() * 0.2));
      e.hitT = 0.3;
      e.last = G.t;
      e.total = (e.total || 0) + v;
      G.numbers.push({ x: e.x, y: e.y + 1.9, z: e.z, v, t: G.t, train: true });
      sound('hit', 'dummy');
      return;
    }
    let dmg = amount * (1 - (e.B.armor || 0)) * (e.exposed > 0 ? 1.6 : 1);
    if (e.state === 'sleep') dmg *= 1.8;
    dmg = Math.round(dmg * (0.9 + Math.random() * 0.2));
    e.hp = max(0, e.hp - dmg);
    e.hitT = 0.25;
    e.cool = max(e.cool, 0.25);
    if (e.state === 'sleep' || e.state === 'idle') e.state = 'chase';
    alertGroup(e);
    if (!e.boss && e.warn && !e.warn.hit && dmg > e.max * 0.18) e.warn = null; // derribo
    G.numbers.push({ x: e.x, y: e.y + 1.6 + (e.B.fly || 0), z: e.z, v: dmg, t: G.t, crit: e.exposed > 0 });
    sound('hit', kind);
    if (e.hp <= 0) die(e);
  }
  function alertGroup(e) {
    if (!e.group) return;
    for (const f of G.enemies) if (f.group === e.group && f.hp > 0 && f.state !== 'chase') f.state = 'chase';
  }
  function die(e) {
    e.death = G.t;
    e.warn = null;
    e.atkMove = null;
    gainXP(e.B.xp);
    sound('death', e.type);
    if (e.summonedBy) return;
    if (e.boss) {
      killed.add(e.id);
      G.boss = null;
      const reward = e.B.reward;
      if (e.boss === 'mini') {
        S.sellos++;
        give('arma', reward);
        toast(`${e.name} ha caído · Sello obtenido (${S.sellos}/3) · ${WEAPON_DEFS[reward]?.name || reward}`, 5);
      } else {
        give('arma', reward);
        toast(`${e.name} ha caído · ${WEAPON_DEFS[reward]?.name} · Abre el cofre del guardián`, 6);
      }
      save();
    } else {
      killed.add(e.id);
      const B = e.B;
      for (const m of B.loot || []) if (Math.random() < 0.55) addMat(m, 1);
      if (Math.random() < 0.25) S.tonicos++;
      S.fichas += 2 + ((Math.random() * (B.xp / 3)) | 0);
    }
  }
  function gainXP(n) {
    S.xp += n;
    const need = () => 60 + (S.lvl - 1) * 55;
    while (S.xp >= need()) {
      S.xp -= need();
      S.lvl++;
      G.refresh();
      p.hp = ST.hpMax;
      toast(`Nivel ${S.lvl} · más vida, aguante y fuerza${S.lvl === 2 ? ' · Golpe del Alba disponible' : S.lvl === 4 ? ' · Égida del Alba disponible' : ''}`, 4);
      sound('level');
    }
  }
  function addMat(id, n) {
    S.mats[id] = (S.mats[id] || 0) + n;
  }
  function give(kind, id) {
    if (!id) return;
    if (kind === 'arma' || kind === 'pieza') owned.add(id);
  }
  G.give = give;

  // ─────────── ataques de las criaturas ───────────
  function enemyAttack(e) {
    const B = e.B,
      d = dist(e, p);
    const rage = e.boss && e.hp < e.max * (e.boss === 'guardian' ? 0.66 : 0.5);
    const fury = e.boss === 'guardian' && e.hp < e.max * 0.33;
    let kind = B.kind,
      size,
      x = p.x,
      z = p.z,
      wind = B.wind * (fury ? 0.62 : rage ? 0.78 : 1);
    // Variedad: los jefes alternan golpe dirigido y terremoto alrededor.
    if (e.boss && (e.n = (e.n || 0) + 1) % (fury ? 2 : 3) === 0) {
      kind = 'quake';
      x = e.x;
      z = e.z;
      size = B.reach + (fury ? 1.6 : 1);
      wind *= 1.25;
    } else if (kind === 'charge') {
      size = 1.1;
      x = e.x + ((p.x - e.x) / d) * min(d + 1.5, 7);
      z = e.z + ((p.z - e.z) / d) * min(d + 1.5, 7);
    } else if (kind === 'spit') size = e.boss ? 1.6 : 1.1;
    else if (kind === 'slam') size = e.boss ? 2.1 : 1.5;
    else if (kind === 'leap') size = 1.2;
    else size = 1.15;
    e.warn = { x, z, size, wind, kind, end: G.t + wind, hit: false, from: { x: e.x, z: e.z } };
    sound('warn', e.type);
    if (B.human) e.atkMove = { move: MOVES[e.type === 'capitan' ? 'hacha_guerra' : 'machete'][(e.n || 0) % 3], t: 0, id: ++seq, weapon: 'machete' };
  }
  function resolveWarn(e) {
    const w = e.warn,
      B = e.B;
    w.hit = true;
    if (w.kind === 'charge') {
      // la embestida lleva a la criatura hasta el final de su línea
      const steps = 14;
      for (let s = 0; s < steps; s++) move(e, (w.x - e.x) / (steps - s), (w.z - e.z) / (steps - s), 1 / 60);
    }
    if (w.kind === 'leap') {
      e.x += (w.x - e.x) * 0.7;
      e.z += (w.z - e.z) * 0.7;
    }
    sound('strike', e.type);
    const evade = (p.dodge && p.dodge.t < DODGE.iframes) || p.grace > 0 || (w.kind === 'quake' && p.y > W.ground(p.x, p.z) + 0.45);
    const inside = w.kind === 'charge' ? segDist(p, w.from, w) < w.size + p.r : hypot(p.x - w.x, p.z - w.z) <= w.size + p.r * 0.5;
    if (!evade && inside && (w.kind === 'quake' || sees(e, p))) {
      let dmg = B.pow * (1 - ST.red) * (e.boss && e.hp < e.max * 0.33 ? 1.2 : 1);
      // guardia con escudo (o con el arma, peor) de frente
      if (p.guard) {
        const f = abs(atan2(sin(face(p, e) - p.angle), cos(face(p, e) - p.angle)));
        if (f < 1.2) {
          dmg *= p.shield ? 0.25 : 0.55;
          p.st = max(0, p.st - (p.shield ? 12 : 20));
          sound('block');
          if (p.st <= 0) p.guard = false;
        }
      }
      hurt(dmg, e);
    }
    // Tras un golpe fuerte fallido, el jefe queda expuesto: la oportunidad de defensa.
    if (e.boss && (w.kind === 'quake' || !inside)) e.exposed = 1.4;
    e.cool = e.boss ? 0.7 : 1.0 + Math.random() * 0.6;
  }
  function segDist(q, a, b) {
    const dx = b.x - a.x,
      dz = b.z - a.z,
      l2 = dx * dx + dz * dz || 1;
    const t = clamp(((q.x - a.x) * dx + (q.z - a.z) * dz) / l2);
    return hypot(q.x - (a.x + dx * t), q.z - (a.z + dz * t));
  }
  function hurt(n, src) {
    n = Math.round(n);
    p.hp -= n;
    p.hitT = 0.35;
    p.grace = 0.5;
    if (!p.guard) p.atk = null;
    p.draw = 0;
    G.numbers.push({ x: p.x, y: p.y + 2, z: p.z, v: n, t: G.t, me: true });
    sound('hurt');
    if (p.hp <= 0) muerte();
  }
  function muerte() {
    // Vuelve a la hogata con lo descubierto; pierde parte de las fichas.
    const lost = fl(S.fichas * 0.25);
    S.fichas -= lost;
    Object.assign(p, { x: HOME.x, z: HOME.z, y: 0, hp: ST.hpMax, st: ST.stMax, mv: null, dodge: null, atk: null, draw: 0, crouch: false, grace: 2.5, angle: PI });
    p.y = W.ground(p.x, p.z);
    for (const e of G.enemies) {
      e.warn = null;
      e.atkMove = null;
      if (e.hp > 0) {
        e.x = e.home.x;
        e.z = e.home.z;
        e.state = e.mode === 'sleep' ? 'sleep' : 'idle';
        if (e.boss) e.hp = e.max;
      }
    }
    G.enemies = G.enemies.filter((e) => !e.summonedBy);
    G.boss = null;
    toast(`Has caído. Despiertas junto a la hogata${lost ? ` · pierdes ${lost} fichas` : ''}`, 5);
    sound('death', 'player');
    G.cam?.snap?.();
    save();
  }

  // ─────────── IA ───────────
  function think(e, dt) {
    const B = e.B,
      d = dist(e, p),
      nightNow = night();
    e.hitT = max(0, e.hitT - dt);
    e.exposed = max(0, e.exposed - dt);
    e.speedNow = 0;
    if (e.hp <= 0) return;
    if (B.dummy) {
      if (e.total && G.t - e.last > 4) e.total = 0;
      return;
    }
    // De día, las criaturas nocturnas duermen en su sitio (no se ven).
    e.hidden = e.night && !nightNow && e.state !== 'chase';
    if (e.hidden) return;
    if (e.atkMove) {
      e.atkMove.t += dt;
      if (e.atkMove.t > 0.8) e.atkMove = null;
    }
    const w = e.warn;
    if (w) {
      e.warnK = clamp(1 - (w.end - G.t) / w.wind);
      e.angle = turn(e.angle, face(e, w.kind === 'quake' ? p : w), 1 - Math.exp(-dt * 8));
      if (G.t >= w.end && !w.hit) resolveWarn(e);
      if (G.t > w.end + 0.4) e.warn = null;
      return;
    }
    e.cool = max(0, e.cool - dt);
    const sight = B.sight * (nightNow && !e.night ? 0.75 : 1) * (p.crouch ? 0.6 : 1) * (p.lamp && nightNow ? 1.25 : 1);
    const canSee = d < sight && sees(e, p);
    if (B.calm) {
      // presas: huyen
      if (d < 5) {
        const a = atan2(e.x - p.x, e.z - p.z);
        e.angle = turn(e.angle, a, 0.2);
        move(e, sin(a) * B.sp * dt, cos(a) * B.sp * dt, dt);
      } else idle(e, dt);
      e.y = W.ground(e.x, e.z);
      return;
    }
    if (e.state === 'sleep') {
      if (d < 2.6 || (d < 5 && !p.crouch && p.speedNow > 3)) {
        e.state = 'chase';
        sound('wake', e.type);
      }
      return;
    }
    if ((e.state === 'idle' || e.state === 'return') && canSee && (d < sight * (e.mode === 'guard' ? 0.7 : 1) || e.boss)) {
      e.state = 'chase';
      alertGroup(e);
      if (e.boss) {
        G.boss = e;
        sound('boss', e.type);
        toast(e.name, 3);
      }
    }
    if (e.state === 'chase' && e.boss && !G.boss && d < 30) G.boss = e;
    if (e.state === 'chase') {
      const leash = dist(e, e.home) > (e.boss ? 14 : 26);
      if ((!canSee && d > sight * 1.6) || leash) {
        e.state = 'return';
        if (e.boss) {
          G.boss = null;
          e.hp = min(e.max, e.hp + e.max * 0.3);
        }
      } else {
        // fases de los jefes: invocan ayuda
        if (e.boss) {
          const ph = e.hp < e.max * 0.33 ? 3 : e.hp < e.max * 0.66 ? 2 : 1;
          if (ph > e.phase) {
            e.phase = ph;
            toast(ph === 2 ? `${e.name} se enfurece` : `${e.name}: última fase`, 2.5);
            if (B.summon) for (let i = 0; i < (e.boss === 'guardian' ? 2 : 2); i++) summon(e, B.summon);
          }
        }
        e.angle = turn(e.angle, face(e, p), 1 - Math.exp(-dt * 10));
        const reach = B.reach + p.r;
        if (d < reach && e.cool === 0 && (B.ranged || sees(e, p))) enemyAttack(e);
        else if (d > reach * (B.ranged ? 0.8 : 0.72)) {
          updateFlow();
          const dir = chaseDir(e);
          if (dir) {
            const l = hypot(dir[0], dir[1]) || 1,
              v = B.sp * (e.boss && e.phase > 1 ? 1.25 : 1) * (e.night && nightNow ? 1.15 : 1);
            const a = atan2(dir[0], dir[1]);
            e.angle = turn(e.angle, a, 1 - Math.exp(-dt * 8));
            move(e, (dir[0] / l) * v * dt, (dir[1] / l) * v * dt, dt);
          }
        } else if (B.ranged && d < reach * 0.5) {
          const a = atan2(e.x - p.x, e.z - p.z);
          move(e, sin(a) * B.sp * 0.6 * dt, cos(a) * B.sp * 0.6 * dt, dt);
        }
      }
    } else if (e.state === 'return') {
      const dx = e.home.x - e.x,
        dz = e.home.z - e.z,
        l = hypot(dx, dz);
      if (l < 0.6) e.state = 'idle';
      else {
        e.angle = turn(e.angle, atan2(dx, dz), 0.2);
        const before = { x: e.x, z: e.z };
        move(e, (dx / l) * B.sp * 0.7 * dt, (dz / l) * B.sp * 0.7 * dt, dt);
        if (dist(before, e) < 1e-3) {
          e.x = e.home.x;
          e.z = e.home.z;
        }
      }
    } else idle(e, dt);
    e.y = W.ground(e.x, e.z) + (B.fly ? B.fly + 0.15 * sin(G.t * 3 + e.x) : 0);
  }
  function idle(e, dt) {
    const B = e.B;
    if (e.mode === 'patrol' && e.pts) {
      const t = e.pts[e.pi % e.pts.length],
        dx = t[0] - e.x,
        dz = t[1] - e.z,
        l = hypot(dx, dz);
      if (l < 0.5) e.pi++;
      else {
        e.angle = turn(e.angle, atan2(dx, dz), 0.15);
        const before = { x: e.x, z: e.z };
        move(e, (dx / l) * B.sp * 0.42 * dt, (dz / l) * B.sp * 0.42 * dt, dt);
        if (dist(before, e) < 1e-4) e.pi++;
      }
    } else if (e.mode === 'wander' || e.mode === 'pack') {
      if (!e.wander || G.t > e.wander.t) {
        const a = Math.random() * 2 * PI,
          r = Math.random() * 4;
        e.wander = { x: e.home.x + sin(a) * r, z: e.home.z + cos(a) * r, t: G.t + 3 + Math.random() * 4 };
      }
      const dx = e.wander.x - e.x,
        dz = e.wander.z - e.z,
        l = hypot(dx, dz);
      if (l > 0.4) {
        e.angle = turn(e.angle, atan2(dx, dz), 0.1);
        move(e, (dx / l) * B.sp * 0.3 * dt, (dz / l) * B.sp * 0.3 * dt, dt);
      }
    }
  }
  function summon(boss, type) {
    for (let k = 0; k < 8; k++) {
      const a = Math.random() * 2 * PI,
        x = boss.x + sin(a) * 2.5,
        z = boss.z + cos(a) * 2.5;
      if (!cellFree(x, z)) continue;
      const e = spawnEnemy({ type, x, z, mode: 'wander' }, { summonedBy: boss.id, state: 'chase' });
      e.active = true;
      G.onSpawn?.(e);
      return;
    }
  }

  // ─────────── combate del jugador ───────────
  function target(limit, arc = 1.1) {
    let q = null,
      best = Infinity;
    for (const e of G.enemies) {
      if (!e.active || e.hp <= 0 || e.hidden) continue;
      const d = dist(e, p) - e.r;
      if (d > limit) continue;
      const da = abs(atan2(sin(face(p, e) - p.angle), cos(face(p, e) - p.angle)));
      const score = d + da * 1.5;
      if (da < arc && score < best && sees(p, e)) {
        best = score;
        q = e;
      }
    }
    return q;
  }
  function attack(heavy = false) {
    if (p.atk || p.dodge || p.mv || p.resting) return;
    if (p.crouch) p.crouch = false;
    if (ST.ranged) return shoot(heavy);
    const list = MOVES[movesKey(p.wid)] || MOVES.machete;
    const i = p.comboT > 0 ? (p.combo + 1) % list.length : 0;
    const move = { ...list[i], wind: list[i].wind / ST.speed, rec: list[i].rec / ST.speed };
    const cost = move.cost || 7;
    if (p.st < cost * 0.5) return;
    p.st -= cost;
    p.combo = i;
    const e = target(ST.reach + 0.8, 1.4);
    if (e) p.angle = face(p, e);
    p.atk = { move, t: 0, id: ++seq, weapon: 'machete', heavy, hit: false };
    sound('swing', p.wid);
  }
  function strike(a) {
    const m = a.move;
    const reach = ST.reach * (a.skill ? 1.35 : 1),
      arc = (m.arc || 1) * (a.skill ? 1.8 : 1);
    let hits = 0;
    for (const e of G.enemies) {
      if (!e.active || e.hp <= 0 || e.hidden) continue;
      const d = dist(e, p) - e.r;
      if (d > reach) continue;
      const da = abs(atan2(sin(face(p, e) - p.angle), cos(face(p, e) - p.angle)));
      if (da > arc) continue;
      if (!sees(p, e)) continue;
      // la hoja no atraviesa piezas altas entre medias (bloques, muros bajos)
      wound(e, ST.dmg * (m.dmg / 30) * (a.skill ? 2 : 1) * (p.atkBoost > 0 ? 1.3 : 1));
      hits++;
      if (!a.skill) break;
    }
    // Golpe contra el muro: chispas y rebote si no hubo nadie.
    if (!hits) {
      const fx = p.x + sin(p.angle) * 1.2,
        fz = p.z + cos(p.angle) * 1.2;
      if (!cellFree(fx, fz)) {
        G.fx.push({ k: 'spark', x: fx - sin(p.angle) * 0.4, y: p.y + 1.1, z: fz - cos(p.angle) * 0.4, t: G.t });
        sound('wall');
      } else sound('whiff');
    }
    G.fx.push({ k: 'arc', x: p.x, y: p.y + 1.05, z: p.z, angle: p.angle, len: min(reach, 2.6), t: G.t, skill: a.skill });
  }
  function shoot(heavy) {
    if (ST.magic) {
      const cost = heavy ? 24 : 10;
      if (p.mana < cost) return toast('Sin maná', 1.2);
      p.mana -= cost;
    } else {
      if (S.flechas <= 0) return toast('Sin flechas · Silas las vende en el almacén', 2);
      S.flechas--;
    }
    const e = target(ST.reach, 0.6);
    if (e) p.angle = face(p, e);
    p.atk = { move: { anim: ST.magic ? 'cast' : 'thrust', wind: ST.magic ? 0.32 : 0.42, act: 0.1, rec: 0.25, cost: 0 }, t: 0, id: ++seq, weapon: p.weapon, shot: true, heavy };
    sound(ST.magic ? 'cast' : 'draw');
  }
  function release(a) {
    const sp = ST.magic ? 14 : 22;
    G.shots.push({ x: p.x + sin(p.angle) * 0.6, z: p.z + cos(p.angle) * 0.6, y: p.y + 1.3, dx: sin(p.angle), dz: cos(p.angle), sp, life: ST.reach / sp + 0.1, magic: ST.magic, dmg: ST.dmg * (ST.magic ? 1.1 : 0.95) * (a.heavy ? 1.8 : 1), mine: true, t: G.t });
  }
  function skill() {
    if (S.lvl < 2) return toast('El Golpe del Alba se aprende en el nivel 2', 2);
    if (p.skillCd > 0 || p.atk || p.dodge || p.mv) return;
    if (p.mana < 22) return toast('Sin maná', 1.2);
    p.mana -= 22;
    p.skillCd = 6;
    const list = MOVES[movesKey(p.wid)] || MOVES.machete;
    const move = { ...list[list.length - 1], anim: 'spin', wind: 0.2, act: 0.2, rec: 0.35 };
    p.atk = { move, t: 0, id: ++seq, weapon: 'machete', skill: true };
    sound('skill');
  }
  function egida() {
    if (S.lvl < 4) return toast('La Égida del Alba se aprende en el nivel 4', 2);
    if (p.egidaCd > 0 || p.mana < 30) return;
    p.mana -= 30;
    p.egidaCd = 25;
    p.grace = 3;
    p.atkBoost = 6;
    toast('Égida del Alba · 3 s invulnerable y golpes más fuertes', 2.5);
    sound('skill');
  }
  function dodge() {
    if (p.dodge || p.mv || p.roll > 0 || p.resting) return;
    const cost = ST.load === 'pesada' ? 26 : ST.load === 'media' ? 21 : 18;
    if (p.st < cost) return;
    p.st -= cost;
    const moving = hypot(input.x, input.z) > 0.1;
    const a = moving ? atan2(input.x, input.z) : p.angle + PI;
    p.roll = DODGE.cd;
    p.crouch = false;
    p.dodge = { dx: sin(a), dy: cos(a), t: 0, dur: ST.load === 'pesada' ? 0.42 : 0.34, kind: moving ? 'roll' : 'back' };
    p.atk = null;
    p.draw = 0;
    sound('roll');
  }

  // ─────────── parkour ───────────
  // Bordes trepables: piezas con «climb», escalones del terreno y salientes de hasta 1,6 m.
  function ledgeAhead() {
    const fx = sin(p.angle),
      fz = cos(p.angle);
    for (const dd of [0.55, 0.8, 1.05]) {
      const x = p.x + fx * dd,
        z = p.z + fz * dd;
      if (!cellFree(x, z)) return null;
      let top = W.ground(x, z),
        col = null;
      for (const c of nearCols(x, z, 0.1, _c))
        if (overlap(c, x, z, 0.05) && c.y1 > top && c.y0 < p.y + 0.5 && !(c.id && W.opened.has(c.id))) {
          top = c.y1;
          col = c;
        }
      const h = top - p.y;
      if (h > 0.46 && h <= 1.65) {
        // las piezas bajas (cajas, bancos) se saltan siempre; las altas sólo si son trepables
        if (col && !col.climb && h > 1.0) return null;
        // ¿cabe de pie arriba?
        const tx = x + fx * 0.25,
          tz = z + fz * 0.25;
        if (!cellFree(tx, tz)) return null;
        return { x: tx, z: tz, h: top, low: h < 1.0 };
      }
      if (h > 1.65) return null;
    }
    return null;
  }
  function underLow() {
    for (const c of nearCols(p.x, p.z, p.r, _c)) if (overlap(c, p.x, p.z, p.r) && c.y0 > p.y + 0.4 && c.y0 < p.y + 1.8 && c.y1 > p.y + 0.46) return true;
    return false;
  }
  function jump() {
    if (p.mv || p.dodge || p.resting) return;
    const L0 = ledgeAhead();
    if (L0) {
      p.mv = { st: L0.low ? 'vault' : 'mantle', t: 0, dur: L0.low ? 0.42 : 0.72, x: L0.x, z: L0.z, h: L0.h, a: p.x, b: p.z, y: p.y };
      p.atk = null;
      p.crouch = false;
      sound('climb');
      return;
    }
    if (p.crouch) {
      if (!underLow()) p.crouch = false;
      return;
    }
    if (p.st < 8) return;
    p.st -= 8;
    p.mv = { st: 'air', t: 0, jumped: true };
    p.vy = 5.4;
    sound('jump');
  }

  // ─────────── interacción ───────────
  const near = (o, r = 2) => hypot(o.x - p.x, o.z - p.z) < r;
  function context() {
    if (p.resting) return { k: 'levantarse', label: 'Levantarse' };
    for (const c of W.chests) {
      if (opened.has(c.id) || !near(c, 1.7) || !sees(p, c)) continue;
      if (c.loot.includes('reward:urd') && !killed.has('urd')) return { k: 'sellado', label: 'Cofre sellado', c };
      return { k: 'cofre', label: c.secret ? 'Abrir cofre oculto' : 'Abrir cofre', c };
    }
    for (const d of W.doors) {
      if (W.opened.has(d.id)) continue;
      const cx = (d.x0 + d.x1) / 2,
        cz = (d.z0 + d.z1) / 2;
      if (hypot(cx - p.x, cz - p.z) > (d.secret ? 1.9 : 3)) continue;
      return { k: 'puerta', label: d.kind === 'sellos' ? (S.sellos >= 3 ? 'Abrir con los tres sellos' : `Puerta sellada (${S.sellos}/3)`) : d.kind === 'tapiz' ? 'Apartar el tapiz' : 'Empujar el muro agrietado', d };
    }
    for (const t of W.things) {
      if (!near(t, t.k === 'tienda' ? 2.2 : t.k === 'hogata' ? 5.0 : 1.9)) continue;
      if (t.k === 'hogata' || t.k === 'refugio') return { k: 'descanso', label: 'Descansar y guardar', t };
      if (t.k === 'tienda') return { k: 'tienda', label: t.label, t };
      if (t.k === 'caja') return { k: 'caja', label: 'Recoger suministros', t };
      if (t.k === 'nodo') return { k: 'nodo', label: (S.nodes[t.x + ',' + t.z] || 0) >= S.day ? 'Agotado hasta mañana' : 'Recoger · ' + t.label, t };
      if (t.k === 'inscripcion') return { k: 'leer', label: 'Leer', t };
      if (t.k === 'fuente' || t.k === 'pozo') return { k: 'beber', label: 'Beber', t };
      if (t.k === 'altar') return { k: 'altar', label: 'Ofrenda', t };
      if (t.k === 'entreno') return { k: 'entreno', label: 'Campo de entrenamiento', t };
    }
    if (ledgeAhead()) return { k: 'trepar', label: 'Trepar' };
    if (underLow() && p.crouch) return { k: 'agachado', label: 'Agachado' };
    return null;
  }
  function interact() {
    const c = context();
    if (!c || p.atk || p.dodge || p.mv) return false;
    switch (c.k) {
      case 'levantarse':
        p.resting = null;
        return true;
      case 'cofre':
        openChest(c.c);
        return true;
      case 'sellado':
        toast('El cofre lleva el sello de Urd. Solo se abre cuando el guardián cae.', 3);
        return true;
      case 'puerta':
        return door(c.d);
      case 'descanso':
        rest(c.t);
        return true;
      case 'tienda':
        G.shop = c.t.sid;
        hooks.openShop?.(c.t.sid, c.t);
        return true;
      case 'caja':
        if (S.caja >= S.day) toast('La caja ya subió hoy. Vuelve mañana.', 2.4);
        else {
          S.caja = S.day;
          S.tonicos += 2;
          S.flechas += 10;
          S.fichas += 25;
          addMat('hierro', 1);
          toast('Caja de suministros · +2 tónicos, +10 flechas, +25 fichas, +1 hierro', 3.5);
          sound('chest');
        }
        return true;
      case 'nodo': {
        const k = c.t.x + ',' + c.t.z;
        if ((S.nodes[k] || 0) >= S.day) return toast('Ya no queda nada hasta mañana', 2), true;
        S.nodes[k] = S.day;
        const res = c.t.res === 'mineral' ? 'hierro' : c.t.res;
        const n = 2 + ((Math.random() * 2) | 0);
        addMat(res, n);
        toast(`+${n} ${res}`, 2);
        sound('gather');
        return true;
      }
      case 'leer':
        toast(`«${c.t.text}»`, 5);
        return true;
      case 'beber':
        p.hp = min(ST.hpMax, p.hp + 25);
        toast('Agua fresca · +25 vida', 1.8);
        return true;
      case 'altar':
        if (S.fichas >= 30 && !S.altar) {
          S.fichas -= 30;
          S.altar = 1;
          S.hpBonus = 20;
          G.refresh();
          toast('Ofrenda aceptada · el altar te bendice (+aguante)', 3);
        } else toast(S.altar ? 'El altar ya aceptó tu ofrenda' : 'La ofrenda cuesta 30 fichas', 2.4);
        return true;
      case 'entreno':
        toast('Golpea los muñecos: verás el daño de cada golpe. El arco se prueba en las dianas.', 3.5);
        return true;
      case 'trepar':
        jump();
        return true;
    }
    return false;
  }
  function door(d) {
    if (d.kind === 'sellos' && S.sellos < 3) {
      toast(`La puerta exige tres sellos. Llevas ${S.sellos}. Los guardan las criaturas mayores de cada sector.`, 4);
      return true;
    }
    W.opened.add(d.id);
    S.doors = [...W.opened];
    toast(d.kind === 'sellos' ? 'Los tres sellos encajan · el bronce se abre' : d.kind === 'tapiz' ? 'Detrás del tapiz hay un osario oculto' : 'El muro cede · una celda olvidada', 3.5);
    sound('door', d.kind);
    hooks.onDoor?.(d);
    save();
    return true;
  }
  function openChest(c) {
    opened.add(c.id);
    const got = [];
    for (const l of c.loot) {
      const [k, v] = l.split(':');
      if (k === 'tier') {
        const n = +v;
        const f = 10 + n * 12 + ((Math.random() * 12) | 0);
        S.fichas += f;
        got.push(`${f} fichas`);
        // un objeto de su escalón, si no se tiene ya
        const pool = Object.values(WEAPON_DEFS).filter((d) => d.tier === n && !owned.has(d.id) && !d.reward && d.family !== 'improvisada');
        if (pool.length && Math.random() < 0.7) {
          const w = pool[(Math.random() * pool.length) | 0];
          owned.add(w.id);
          got.push(w.name);
        } else {
          const ap = Object.entries(ARMOR).filter(([id, a]) => (a.tier || 2) === n && !owned.has(id) && a.design);
          if (ap.length) {
            const [id, a] = ap[(Math.random() * ap.length) | 0];
            owned.add(id);
            got.push(a.name);
          }
        }
      } else if (k === 'tonico') {
        S.tonicos++;
        got.push('tónico');
      } else if (k === 'material') {
        addMat(v, 2);
        got.push(`2 ${v}`);
      } else if (k === 'pieza') {
        const id = PIEZA[v] || v;
        owned.add(id);
        got.push(ARMOR[id]?.name || id);
      } else if (k === 'arma') {
        const id = ARMA[v] || v;
        owned.add(id);
        if (v === 'arco') S.flechas += 15;
        got.push(WEAPON_DEFS[id]?.name || id);
      } else if (k === 'reward') {
        for (const id of ['egida_custodio', 'casco_custodio', 'peto_custodio']) owned.add(id);
        S.fichas += 200;
        got.push('Égida del Custodio, Corona y Peto del Custodio, 200 fichas');
      }
    }
    toast((c.label ? c.label + ' · ' : 'Cofre · ') + got.join(', '), 4.5);
    sound('chest');
    hooks.onChest?.(c);
    save();
  }
  // Asientos alrededor de la hogata: el más cercano a la entrada queda para el viajero.
  const SEATS = W.props.filter((q) => q.k === 'tronco_asiento' && hypot(q.x - H.x, q.z - H.z) < 6);
  SEATS.sort((a, b) => hypot(a.x - HOME.x, a.z - HOME.z) - hypot(b.x - HOME.x, b.z - HOME.z));
  G.seats = SEATS;
  const seatPos = (q) => {
    const a = atan2(q.x - H.x, q.z - H.z);
    return { x: q.x + sin(a) * 0.32, z: q.z + cos(a) * 0.32, angle: a + PI };
  };
  G.seatPos = seatPos;
  function rest(t) {
    if (t.k === 'hogata' && SEATS.length) {
      const sp = seatPos(SEATS[0]);
      p.x = sp.x;
      p.z = sp.z;
      p.y = W.ground(p.x, p.z);
    }
    p.hp = ST.hpMax;
    p.st = ST.stMax;
    p.mana = ST.manaMax;
    p.resting = { t: 0, fire: { x: t.x, y: t.z } };
    p.angle = face(p, t);
    p.atk = null;
    p.crouch = false;
    // Descansar de noche lleva a la mañana siguiente; las criaturas comunes vuelven.
    if (night()) {
      S.hour = 0.3;
      S.day++;
      for (const e of G.enemies) if (!e.boss && e.hp <= 0 && !e.summonedBy) Object.assign(e, { hp: e.max, x: e.home.x, z: e.home.z, state: e.mode === 'sleep' ? 'sleep' : 'idle', death: 0 });
      killed.clear();
      for (const e of G.enemies) if (e.boss && e.hp <= 0) killed.add(e.id);
      toast('Descansas hasta el alba · día ' + S.day + ' · partida guardada', 3.5);
    } else toast('Descansas junto al fuego · partida guardada', 2.5);
    save();
  }
  function drink() {
    if (S.tonicos <= 0 || p.hp >= ST.hpMax) return;
    S.tonicos--;
    p.hp = min(ST.hpMax, p.hp + 55);
    toast('Tónico · +55 vida', 1.4);
    sound('drink');
  }

  // ─────────── equipo ───────────
  function equip(id) {
    if (!owned.has(id)) return false;
    if (ARMOR[id]) {
      p.armor[ARMOR[id].slot] = id;
    } else if (isShield(id)) {
      if (mount(p.wid).weapon === 'bow' || WEAPON_DEFS[p.wid]?.family === 'espada_pesada') return toast('Ese arma necesita las dos manos', 2), false;
      p.shield = p.shield === id ? null : id;
    } else if (WEAPON_DEFS[id]) {
      p.wid = id;
      const fam = WEAPON_DEFS[id].family;
      if (p.shield && (mount(id).weapon === 'bow' || fam === 'espada_pesada' || fam === 'hacha_guerra' || fam === 'baston')) p.shield = null;
    } else return false;
    G.refresh();
    p.hp = min(p.hp, ST.hpMax);
    return true;
  }
  function unequip(slot) {
    if (slot === 'shield') p.shield = null;
    else delete p.armor[slot];
    G.refresh();
  }
  G.equip = equip;
  G.unequip = unequip;

  // ─────────── guardado ───────────
  function save() {
    S.x = p.x;
    S.z = p.z;
    S.angle = p.angle;
    S.hp = Math.round(p.hp);
    S.armor = { ...p.armor };
    S.wid = p.wid;
    S.shield = p.shield;
    S.owned = [...owned];
    S.opened = [...opened];
    S.killed = [...killed];
    S.doors = [...W.opened];
    S.explored = hooks.explored?.() || S.explored;
    S.savedAt = Date.now();
    const slots = partidas();
    slots[slot] = S;
    try {
      escribir(slots);
    } catch (e) {
      console.warn('guardado', e);
    }
    G.dirty = false;
  }
  G.save = save;

  // ─────────── bucle ───────────
  function step(dt) {
    G.t += dt;
    S.played += dt;
    S.hour = (S.hour + dt / DAY) % 1;
    if (S.hour < dt / DAY) S.day++;
    for (const k of ['roll', 'hitT', 'grace', 'cool', 'skillCd', 'comboT', 'egidaCd', 'atkBoost']) if (p[k] > 0) p[k] = max(0, p[k] - dt);
    // La barra de jefe sólo mientras el jefe sigue vivo, persiguiendo y cerca.
    if (G.boss && (G.boss.hp <= 0 || G.boss.state !== 'chase' || dist(G.boss, p) > 30)) G.boss = null;
    if (p.resting) {
      p.resting.t += dt;
      p.speedNow = 0;
      if (hypot(input.x, input.z) > 0.3) p.resting = null;
      enemies(dt);
      return;
    }
    // aguante y maná
    const moving = hypot(input.x, input.z) > 0.05;
    const running = moving && !p.crouch && !p.guard && !p.atk;
    if (!p.atk && !p.dodge && !(p.guard && p.hitT > 0)) p.st = min(ST.stMax, p.st + (p.guard ? 8 : 24) * dt);
    p.mana = min(ST.manaMax, p.mana + 3 * dt);
    p.lamp = night() || ['criptas', 'aljibe', 'oratorio'].includes(sectorOf(p.x, p.z).id);
    // golpe en curso
    const a = p.atk;
    if (a) {
      a.t += dt;
      const m = a.move;
      if (a.shot && !ST.magic) p.draw = clamp(a.t / m.wind);
      if (!a.hit && a.t >= m.wind) {
        a.hit = true;
        if (a.shot) {
          release(a);
          p.draw = 0;
        } else strike(a);
      }
      if (a.t > m.wind + m.act + m.rec) {
        p.atk = null;
        p.comboT = a.shot ? 0 : 0.4;
        if (input.attack && !a.shot) attack();
      }
    }
    if (p.guard && !input.guard) p.guard = false;
    if (input.guard && !p.atk && !p.dodge && !p.mv && p.st > 5) p.guard = true;
    // parkour en curso
    const mv = p.mv;
    if (mv && (mv.st === 'mantle' || mv.st === 'vault')) {
      mv.t += dt;
      const f = clamp(mv.t / mv.dur),
        k = clamp((f - (mv.st === 'vault' ? 0.2 : 0.45)) / (mv.st === 'vault' ? 0.8 : 0.55));
      p.x = mv.a + (mv.x - mv.a) * k;
      p.z = mv.b + (mv.z - mv.b) * k;
      p.y = mv.y + (mv.h - mv.y) * Math.sin((min(1, f * (mv.st === 'vault' ? 2.2 : 1.7)) * PI) / 2);
      p.speedNow = 0;
      if (f >= 1) {
        p.mv = null;
        p.y = mv.h;
      }
      enemies(dt);
      return;
    }
    // desplazamiento
    let x = input.x,
      z = input.z;
    const load = ST.load === 'pesada' ? 0.9 : ST.load === 'media' ? 0.96 : 1;
    let v = (p.crouch ? 1.8 : p.guard ? 1.9 : a ? 1.3 : 4.5) * load;
    if (W.mat[index(p.x, p.z)] === MAT.agua) v *= 0.72;
    if (p.dodge) {
      x = p.dodge.dx;
      z = p.dodge.dy;
      v = (p.dodge.kind === 'back' ? 8.5 : 10) * load;
      if ((p.dodge.t += dt) > p.dodge.dur) p.dodge = null;
    } else if (!a && moving) p.angle = turn(p.angle, atan2(x, z), 1 - Math.exp(-dt * 16));
    else if (a && moving && a.t < a.move.wind) p.angle = turn(p.angle, atan2(x, z), 1 - Math.exp(-dt * 6));
    // pequeño avance del golpe
    if (a && !a.shot && a.t > a.move.wind * 0.6 && a.t < a.move.wind + a.move.act) {
      x = sin(p.angle) * 0.6;
      z = cos(p.angle) * 0.6;
      v = (a.move.lunge || 0.3) * 6;
    }
    move(p, x * dt * v, z * dt * v, dt);
    if (p.speedNow > 0.01) p.moveRel = p.angle - atan2(x, z);
    // gravedad, saltos y apoyo
    const h = support(p.x, p.z, p.y);
    if (p.mv?.st === 'air' || p.y > h + 0.06) {
      if (!p.mv) {
        p.mv = { st: 'air', jumped: false, t: 0 };
        p.vy = 0;
      }
      p.mv.t += dt;
      p.y += p.vy * dt;
      p.vy -= 15 * dt;
      if (p.y <= h && p.vy < 0) {
        const fall = -p.vy;
        p.mv = null;
        p.y = h;
        p.vy = 0;
        if (fall > 11) hurt((fall - 11) * 6);
        sound('land');
      }
    } else p.y = h;
    // agachado: no se levanta bajo un techo bajo
    if (!p.crouch && underLow()) p.crouch = true;
    enemies(dt);
    // proyectiles
    for (const s of G.shots) {
      const step = s.sp * dt;
      s.x += s.dx * step;
      s.z += s.dz * step;
      s.life -= dt;
      if (!cellFree(s.x, s.z)) s.life = 0;
      if (s.mine)
        for (const e of G.enemies) {
          if (!e.active || e.hp <= 0 || e.hidden) continue;
          if (hypot(e.x - s.x, e.z - s.z) < e.r + 0.25) {
            wound(e, s.dmg, p, s.magic ? 'magic' : 'arrow');
            s.life = 0;
            break;
          }
        }
    }
    G.shots = G.shots.filter((s) => s.life > 0);
    G.fx = G.fx.filter((f) => G.t - f.t < 0.6);
    G.numbers = G.numbers.filter((n) => G.t - n.t < 1.1);
    G.focus = target(9, 1.4);
    if (G.t - (G.lastSave || 0) > 60) {
      G.lastSave = G.t;
      save();
    }
  }
  // Simulación: completa cerca, nula lejos (las criaturas lejanas esperan en su sitio).
  function enemies(dt) {
    for (const e of G.enemies) {
      const d = dist(e, p);
      e.active = d < 34 || (e.state === 'chase' && d < 46);
      if (!e.active) {
        e.warn = null;
        continue;
      }
      think(e, dt);
    }
    G.enemies = G.enemies.filter((e) => !(e.summonedBy && e.hp <= 0 && G.t - e.death > 3));
  }

  function action(k) {
    if (k === 'attack') attack();
    else if (k === 'heavy') attack(true);
    else if (k === 'skill') skill();
    else if (k === 'egida') egida();
    else if (k === 'dodge') dodge();
    else if (k === 'jump') jump();
    else if (k === 'crouch') {
      if (p.crouch && underLow()) return;
      p.crouch = !p.crouch;
    } else if (k === 'use') interact();
    else if (k === 'drink') drink();
  }
  Object.assign(G, { step, action, context, interact, wound, hurt, target, legal, move, near, rest, save, night, stats: ST, door, openChest, gainXP, addMat, ledgeAhead });
  return G;
}
