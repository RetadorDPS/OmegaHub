/* =============================================================
   Maze Runner — Guardar y continuar la partida (v15.2)

   Se guarda sola (cada 20 s, al pausar, al salir de la app y al
   amanecer) en localStorage. El formato es tolerante a versiones:
   sólo se copian campos «planos» y al cargar se aplican sobre una
   partida recién creada con la misma semilla, así que lo que una
   versión nueva añada toma su valor por defecto y lo que ya no
   exista se ignora. Si el mapa cambió entre versiones, todo lo que
   quede dentro de un muro se recoloca en el suelo más cercano.
   ============================================================= */

import { g2Save, migrateS03 } from './g2/s03/world/version.js';
import { Griever, Item } from './entities.js';
import { applyLevel, levelFromXp } from './rpg.js';
import { sanitizeMarkers } from './mapview.js';

/* M4.2: tres ranuras independientes. Cada ranura es una clave propia y
   guarda una copia «.prev» antes de cada escritura: si una escritura se
   interrumpe (memoria llena, app cerrada a medias), al cargar se usa la
   copia anterior. La partida única de versiones anteriores
   (mazerunner.run.v1) se copia una sola vez a la ranura 1 con una copia de
   seguridad aparte; la clave antigua no se borra ni se vuelve a escribir.
   Los datos del cooperativo (M4.3) van con otro prefijo y nunca tocan estas
   claves. */
const LS_RUN = 'mazerunner.run.v1';            // formato anterior (sólo lectura)
const LS_RUN_BAK = 'mazerunner.run.v1.backup'; // copia intacta de la partida antigua
const LS_SLOT = (n) => `mazerunner.slot.${n}`;
const LS_META = 'mazerunner.slots.meta';       // { active, migrated: {...} }
export const SLOT_COUNT = 3;
export const SAVE_FORMAT = 2;

function lsGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } }
function lsDel(k) { try { localStorage.removeItem(k); } catch { /* ignorar */ } }

function validSlot(n) { n = +n; return Number.isInteger(n) && n >= 1 && n <= SLOT_COUNT ? n : 0; }
function parseRun(raw) {
  try { const d = JSON.parse(raw || 'null'); return d && d.seed != null && d.player && !d.tombstone ? d : null; } catch { return null; }
}
/** E2: lápida de un corredor muerto en Pesadilla (no es una partida cargable). */
function parseTomb(raw) {
  try { const d = JSON.parse(raw || 'null'); return d && d.tombstone ? d : null; } catch { return null; }
}
function getMeta() { try { return JSON.parse(lsGet(LS_META) || '{}') || {}; } catch { return {}; } }
function setMeta(m) { return lsSet(LS_META, JSON.stringify(m)); }

/** Huella corta (FNV-1a) para comprobar que una copia es idéntica. */
export function checksum(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

/** Migra la partida única antigua a la ranura 1 (o a la primera libre).
    Idempotente: queda anotada en la meta y nunca sobrescribe una ranura
    ocupada. Devuelve el informe de la migración (o null si no hay nada). */
export function migrateLegacy() {
  const meta = getMeta();
  if (meta.migrated) return meta.migrated;
  const raw = lsGet(LS_RUN);
  const d = parseRun(raw);
  if (!d) { meta.migrated = { at: Date.now(), from: null, to: null, note: 'sin partida antigua' }; setMeta(meta); return meta.migrated; }
  // 1) copia de seguridad intacta (sólo si no existe ya)
  if (lsGet(LS_RUN_BAK) == null) lsSet(LS_RUN_BAK, raw);
  // 2) primera ranura libre, empezando por la 1
  let to = 0;
  for (let n = 1; n <= SLOT_COUNT; n++) if (!parseRun(lsGet(LS_SLOT(n)))) { to = n; break; }
  if (!to) { meta.migrated = { at: Date.now(), from: LS_RUN, to: null, note: 'ranuras llenas: la antigua sigue en la copia de seguridad', sum: checksum(raw) }; setMeta(meta); return meta.migrated; }
  const ok = lsSet(LS_SLOT(to), raw);
  const back = lsGet(LS_SLOT(to));
  if (!ok || back !== raw) return { at: Date.now(), from: LS_RUN, to, error: 'no se pudo escribir (se reintentará)' };
  meta.migrated = { at: Date.now(), from: LS_RUN, to, sum: checksum(raw), bytes: raw.length };
  if (!validSlot(meta.active)) meta.active = to;
  setMeta(meta);
  return meta.migrated;
}

export function getActiveSlot() { return validSlot(getMeta().active) || 1; }
export function setActiveSlot(n) {
  n = validSlot(n); if (!n) return false;
  const m = getMeta(); m.active = n; return setMeta(m);
}

/** Lee una ranura; si la principal está dañada usa la copia anterior. */
export function loadSlot(n) {
  n = validSlot(n); if (!n) return null;
  migrateLegacy();
  return parseRun(lsGet(LS_SLOT(n))) || parseRun(lsGet(LS_SLOT(n) + '.prev'));
}

/** Escribe una ranura de forma recuperable: primero la copia anterior. */
function writeSlot(n, json) {
  n = validSlot(n); if (!n) return false;
  const cur = lsGet(LS_SLOT(n));
  if (cur && parseRun(cur)) lsSet(LS_SLOT(n) + '.prev', cur);
  if (lsSet(LS_SLOT(n), json)) return true;
  // sin espacio: se libera la copia anterior y se reintenta una vez
  lsDel(LS_SLOT(n) + '.prev');
  if (lsSet(LS_SLOT(n), json)) return true;
  if (cur) lsSet(LS_SLOT(n) + '.prev', cur);
  return false;
}

/** E2: lápida en la ranura Y en su copia anterior (si sólo se pusiera en la
    principal, loadSlot cargaría la copia .prev, que sigue viva). */
export function writeTombstone(n, tomb) {
  n = validSlot(n); if (!n) return false;
  const json = JSON.stringify({ ...tomb, tombstone: true });
  const a = lsSet(LS_SLOT(n), json), b = lsSet(LS_SLOT(n) + '.prev', json);
  return a && b;
}
export function readTomb(n) { n = validSlot(n); return n ? parseTomb(lsGet(LS_SLOT(n))) : null; }

/** E2: todas las partidas cargables (para detectar copias del mismo corredor). */
export function allRuns() {
  const out = [];
  for (let n = 1; n <= SLOT_COUNT; n++) { const d = loadSlot(n); if (d) out.push(d); }
  return out;
}

export function deleteSlot(n) {
  n = validSlot(n); if (!n) return false;
  lsDel(LS_SLOT(n)); lsDel(LS_SLOT(n) + '.prev');
  return true;
}

/** Resumen de las tres ranuras para la interfaz. */
export function listSlots() {
  migrateLegacy();
  const out = [];
  for (let n = 1; n <= SLOT_COUNT; n++) {
    const d = loadSlot(n);
    const tomb = d ? null : readTomb(n);
    out.push({ slot: n, empty: !d, tomb, data: d, summary: d ? { ...(d.summary || {}), runName: d.runName, difficulty: d.difficulty, savedAt: d.savedAt, seed: d.seed, time: d.game?.time || 0 } : null });
  }
  return out;
}

/** La ranura guardada más recientemente (para «Continuar»). */
export function mostRecentSlot() {
  let best = 0, t = -1;
  for (const s of listSlots()) if (!s.empty && (s.summary.savedAt || 0) > t) { t = s.summary.savedAt || 0; best = s.slot; }
  return best;
}

function saveSet(v) { return writeSlot(getActiveSlot(), v); }

/* ---------------------------------------------------- copia de campos planos */

function plainVal(v, depth = 0) {
  if (v == null || typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') {
    return typeof v === 'number' && !Number.isFinite(v) ? 0 : v;
  }
  if (depth > 4) return undefined;
  if (v instanceof Set) return { __set: [...v].filter((x) => typeof x !== 'object') };
  if (Array.isArray(v)) {
    const out = [];
    for (const x of v) { const c = plainVal(x, depth + 1); if (c !== undefined) out.push(c); }
    return out;
  }
  if (Object.getPrototypeOf(v) === Object.prototype) {
    const o = {};
    for (const k of Object.keys(v)) { const c = plainVal(v[k], depth + 1); if (c !== undefined) o[k] = c; }
    return o;
  }
  return undefined; // instancias de clases (mallas, mundo…) no se guardan
}

function plain(obj, skip = []) {
  const o = {};
  for (const k of Object.keys(obj)) {
    if (skip.includes(k) || k.startsWith('_')) continue;
    const c = plainVal(obj[k]);
    if (c !== undefined) o[k] = c;
  }
  return o;
}

function revive(v) {
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    if (v.__set) return new Set(v.__set);
    const o = {};
    for (const k of Object.keys(v)) o[k] = revive(v[k]);
    return o;
  }
  if (Array.isArray(v)) return v.map(revive);
  return v;
}

function applyPlain(target, data, skip = []) {
  if (!data) return;
  for (const k of Object.keys(data)) {
    if (skip.includes(k)) continue;
    const cur = target[k];
    if (typeof cur === 'function') continue;
    // no pisar objetos complejos (instancias) con datos planos
    if (cur && typeof cur === 'object' && !(cur instanceof Set) && !Array.isArray(cur) && Object.getPrototypeOf(cur) !== Object.prototype) continue;
    target[k] = revive(data[k]);
  }
}

/* ---------------------------------------------------- mapa visto (RLE) */

function packSeen(arr) {
  const out = [];
  let v = arr[0], n = 0;
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] === v) { n++; continue; }
    out.push(v + ':' + n.toString(36)); v = arr[i]; n = 1;
  }
  out.push(v + ':' + n.toString(36));
  return out.join(',');
}
function unpackSeen(str, arr) {
  if (!str) return;
  let i = 0;
  for (const run of str.split(',')) {
    const [v, n36] = run.split(':');
    const n = parseInt(n36, 36) || 0, val = +v || 0;
    for (let k = 0; k < n && i < arr.length; k++) arr[i++] = val;
  }
}

/* ---------------------------------------------------- guardar */

const PLAYER_SKIP = ['world', 'mv', '_pkCtx', 'resting', 'vz', 'standT', 'atk', 'dodge', 'draw', 'drawFullT', 'moving', 'running', 'sprinting', 'gait', 'hitT', 'hurtT',
  'attackT', 'attackCd', 'turnTarget', 'speedNow', 'hidden', 'shotT', 'exhausted', 'fall', 'fallY',
  // M4.1: estado de locomoción del instante (se recalcula al cargar)
  'body', 'inRef', '_dirSeen', '_refAng', 'moveAng', 'moveRel', 'stance', 'stanceT', 'blockT', 'blocked', '_fatCap',
  'gaitReq', 'gaitZone', 'locoState', 'lookT', 'lookD', 'techo', '_towardCamT', '_towardCam', 'atkDir', 'camAssist',
  // E2: derivados de la dificultad (se recalculan al cargar) e invulnerabilidad momentánea
  'dMods', 'graceT', 'runDiff',
  // M6A: derivados del equipo (se recalculan al cargar)
  'gearMods', '_gearVer', 'shieldUpT', 'blocking',
  // M7A: estado del instante del combate (guardia, amenaza, fijado, ventanas)
  // y el kit de la 7B (modificadores, recargas y efectos: aún no se guardan)
  'guard', 'threat', 'lockOn', 'counterT', 'dodgeAtkT', 'guardBreakT', 'stamPause', 'atkHold', 'comboNext', 'comboWin',
  'mods', 'cds', 'fx',
  // M7B: derivados de la clase (se recalculan al cargar: src/classes.js apply) y estado del instante
  'cdMax', 'maxMana', 'clsHp', 'clsStam', 'carryBonus', 'manaPause', 'skillIfr', 'barrier', 'barrierMax'];
const GAME_FIELDS = ['time', 'cycleT', 'isNight', 'dayFactor', 'sunT', 'warnStage', 'dayCount', 'darkAdapt', 'adaptMsg',
  'maxSector', 'kills', 'dayLen', 'rain', 'weather', 'reshuffled', 'reshuffleNews', 'reshuffleNight', 'exitRevealed',
  'revivesLeft', 'difficulty', 'reshuffleLog', 'graceTime', 'runName', 'seqKnown', 'seqMoves', 'seqTries', 'holeOpen',
  'runId', 'runCreated', 'saveSeq'];

export function snapshot(game, version) {
  const g = {};
  for (const k of GAME_FIELDS) if (game[k] !== undefined) { const c = plainVal(game[k]); if (c !== undefined) g[k] = c; }
  g.visited = plainVal(game.visited);
  const items = game.items.filter((it) => !it.taken).map((it) => plain(it, ['bob']));
  const grievers = game.grievers.map((gr) => plain(gr, ['atk', 'target', 'pf', 'sweep']));
  const camp = game.camp ? {
    ...plain(game.camp, ['world', 'fire', 'box', 'rng', 'seats', 'stalls', 'vendors', 'chat']),
    vendors: game.camp.vendors.map((v) => ({ id: v.id, chapter: v.chapter, lastTalkDay: v.lastTalkDay, visits: v.visits, stock: plainVal(v.stock), armor: plainVal(v.armor) })),
  } : null;
  const mm = game.minimap;
  return {
    format: SAVE_FORMAT, version: version || '', savedAt: Date.now(),
    seed: game.seed, difficulty: game.difficulty, runName: game.runName,
    // E2: identidad del corredor y bloqueo de la dificultad (src/integrity.js)
    runId: game.runId, runCreated: game.runCreated, saveSeq: game.saveSeq || 0, lock: game.runLock,
    summary: { day: (game.dayCount || 0) + 1, level: game.player.level || 1, sector: game.maxSector, kills: game.kills, night: !!game.isNight, xp: game.progress?.xp || 0, floor: game.player.floor || 0, codes: game.player.codes || 0 },
    game: g,
    player: plain(game.player, PLAYER_SKIP),
    items, grievers, camp,
    progress: game.progress ? plain(game.progress, ['game']) : null,
    explore: game.explore ? plainVal(game.explore.save()) : null,
    // M5B: cofres en alto saqueados, miradores vistos y marcas personales del mapa (opcionales)
    pk: game.pk ? plainVal(game.pk.save()) : null,
    markers: Array.isArray(game.markers) ? plainVal(game.markers) : null,
    companion: game.companion ? game.companion.save() : null,
    siege: game.siege ? game.siege.save() : null,
    escape: game.escape ? game.escape.save() : null,
    // M6B-2: el legado (etapas, guardianes vencidos, recompensas ya dadas); opcional
    legacy: game.legacy ? game.legacy.save() : null,
    // M6B-2: cepos armados (opcional)
    snares: game.snares ? game.snares.save() : null,
    doors: game.world?.doors ? game.world.doors.map((d) => [+(d.open || 0).toFixed(3), d.target]) : null,
    slot: getActiveSlot(),
    seen: mm ? [packSeen(mm.seen[0]), packSeen(mm.seen[1])] : null,
    // M3: ancho del mapa con el que se empaquetó lo visto (el mundo creció) y
    // estado de las Ruinas Exteriores, aparte de todo lo de la Región 1
    seenW: game.world?.W, wx: game.wx ? game.wx.save() : null,
    // M6B-1: plantel de compañeros y estado de las escuadras (opcionales)
    crew: game.crew ? game.crew.save() : null,
    squadN: game.squad?.normal ? game.squad.save() : null,
    bounds: mm ? plainVal(mm.bounds) : null,
    // G2 · S03: versión del trazado de la Ciudadela (opcional; las partidas de antes no lo traen)
    g2: g2Save(game),
  };
}

export function saveRun(game, version) {
  if (!game || !game.player || !game.world) return false;
  if (game.state !== 'play' && game.state !== 'paused' && game.state !== 'frozen') return false;
  if (game.intro || game.outro) return false;
  return writeRun(game, version);
}

/** Escritura única de la partida (E2: también la usa la muerte, cuyo estado
    es 'dead'). El número de guardado sólo avanza si la escritura sale bien. */
function writeRun(game, version) {
  const prev = game.saveSeq || 0;
  game.saveSeq = prev + 1;
  let ok = false;
  try { ok = saveSet(JSON.stringify(snapshot(game, version))); } catch { ok = false; }
  if (!ok) game.saveSeq = prev;
  return ok;
}

/** E2: guarda la partida justo después de aplicar la muerte (un solo paso:
    pérdidas aplicadas + corredor en la fogata). */
export function commitDeath(game, version) {
  if (!game || !game.player || !game.world) return false;
  return writeRun(game, version);
}

/** Partida de la ranura activa. */
export function loadRunData() { return loadSlot(getActiveSlot()); }

/** Al morir con resurrecciones: si cierras el juego en la pantalla de
    muerte, al continuar despiertas en el Área con una resurrección menos. */
export function markDeathInSave() {
  const d = loadRunData();
  if (!d) return;
  d.game = d.game || {};
  d.game.revivesLeft = Math.max(0, (d.game.revivesLeft || 0) - 1);
  d.reviveOnLoad = true;
  try { saveSet(JSON.stringify(d)); } catch { /* ignorar */ }
}

/** Borra la ranura activa (fin de partida). Nunca toca la clave antigua ni otras ranuras. */
export function clearRun() { deleteSlot(getActiveSlot()); }

/* ---------------------------------------------------- cargar */

/** Aplica una partida guardada sobre una recién creada con la misma semilla. */
export function restoreRun(game, d) {
  const w = game.world;
  // 1) el Laberinto cambió de noche: se repiten los mismos cambios
  for (const r of d.game?.reshuffleLog || []) {
    try { w.reshuffleSector(r.sector, r.seed); } catch { /* versión distinta: se ignora */ }
  }
  // 2) estado de la partida
  applyPlain(game, d.game || {});
  if (d.game?.visited) game.visited = revive(d.game.visited);
  if (!(game.visited instanceof Set)) game.visited = new Set();
  // 3) corredor
  const p = game.player;
  applyPlain(p, d.player || {}, PLAYER_SKIP);
  p.atk = null; p.draw = 0; p.dodge = null; p.hitT = 0; p.guard = null; p.lockOn = null; p.threat = null;
  if (!(p.health > 0)) p.health = 1;
  // M6B2: antes, una bengala de un alijo acababa en la mochila como objeto
  // inservible («?»). Al cargar se pasa al contador de bengalas (máx. 8).
  if (Array.isArray(p.inv) && p.inv.some((s) => s?.type === 'flare')) {
    for (const s of p.inv) if (s?.type === 'flare') p.flares = Math.min(8, (p.flares | 0) + (s.n | 0));
    p.inv = p.inv.filter((s) => s?.type !== 'flare');
  }
  // 4) objetos del suelo y Grievers
  if (Array.isArray(d.items)) {
    game.items = d.items.map((o) => { const it = new Item(o.x, o.y, o.floor, o.type); applyPlain(it, o); it.taken = false; return it; });
  }
  if (Array.isArray(d.grievers) && d.grievers.length) {
    game.grievers = d.grievers.map((o, i) => { const g = new Griever(o.x, o.y, o.floor, i); applyPlain(g, o); g.atk = null; g.target = null; return g; });
  }
  // v19: partidas guardadas antes de que existieran los Pálidos
  if (game.world && !game.grievers.some((g) => g.variant === 'palido')) game._spawnPalidos?.();
  // M3: Ruinas Exteriores. Una partida de antes no las tiene: empieza con
  // todo sin descubrir y sus criaturas se añaden al final (los índices de
  // siempre no cambian). Una de después recupera portones, cofres, vetas…
  if (game.wx) { game.wx.load(d.wx); game.wx.spawnCreatures(); }
  // 5) el Área, los Primeros y el progreso
  if (d.camp && game.camp) {
    const { vendors, ...rest } = d.camp;
    applyPlain(game.camp, rest);
    for (const v of vendors || []) {
      const cv = game.camp.vendor(v.id);
      if (!cv) continue;
      cv.chapter = v.chapter || 0; cv.lastTalkDay = v.lastTalkDay ?? -1; cv.visits = v.visits || 0;
      if (v.stock) Object.assign(cv.stock, v.stock);
      if (v.armor) cv.armor = v.armor;
    }
  }
  if (d.progress && game.progress) applyPlain(game.progress, d.progress);
  // v17: restos, trampas, escarabajos y tiza (partidas antiguas: se generan sobre el mapa ya cambiado)
  if (game.explore) {
    if (d.explore) game.explore.load(d.explore);
    else if (d.game?.reshuffleLog?.length) game.explore.generate();
  }
  // M5B: campos opcionales (las partidas de antes no los traen)
  if (game.pk) game.pk.load(d.pk || null);
  game.markers = sanitizeMarkers(d.markers);
  if (d.companion && game.companion) game.companion.load(d.companion);
  if (d.siege && game.siege) game.siege.load(d.siege);
  if (game.escape) game.escape.load(d.escape);
  if (game.legacy) game.legacy.load(d.legacy || null);
  if (game.snares) game.snares.load(d.snares || null);
  if (!p.mats || typeof p.mats !== 'object') p.mats = { hierro: 0, cuero: 0, aguijon: 0, circuito: 0 };
  p.stuckT = 0;
  if (game.progress && !(game.progress.flags instanceof Set)) game.progress.flags = new Set(game.progress.flags || []);
  // M4.2: puertas tal como estaban (abriéndose, cerradas…)
  if (Array.isArray(d.doors) && w.doors && d.doors.length === w.doors.length) {
    w.doors.forEach((dr, i) => { const v = d.doors[i]; if (Array.isArray(v)) { dr.open = Math.max(0, Math.min(1, +v[0] || 0)); dr.target = v[1] ? 1 : 0; } });
  }
  // 6) mapa cartografiado
  if (d.seen && game.minimap) {
    // M3: lo visto se empaquetó con el ancho de entonces (las partidas de
    // antes, con el de la Región 1): se recoloca fila a fila
    const oldW = d.seenW || w.r1?.W || w.W;
    for (let f = 0; f < 2; f++) {
      const dst = game.minimap.seen[f];
      if (oldW === w.W) { unpackSeen(d.seen[f], dst); continue; }
      const oldH = Math.min(w.H, oldW === w.r1?.W ? w.r1.H : Math.floor(dst.length / oldW));
      const tmp = new Uint8Array(oldW * oldH);
      unpackSeen(d.seen[f], tmp);
      const cw = Math.min(oldW, w.W);
      for (let y = 0; y < oldH; y++) dst.set(tmp.subarray(y * oldW, y * oldW + cw), y * w.W);
    }
    if (d.bounds) game.minimap.bounds = d.bounds;
    game.minimap._pctT = 0; // el % explorado se cachea 1 s: invalidar tras restaurar
  }
  // 7) nivel (recalculado de la experiencia: si cambian las tablas, cuadra)
  const L = levelFromXp(game.progress?.xp || 0);
  const hp = p.health, st = p.stamina;
  applyLevel(p, L);
  p.health = Math.min(p.maxHealth, hp); p.stamina = Math.min(p.maxStamina, st);
  // 8) nada dentro de un muro (por si el mapa cambió entre versiones)
  const unstick = (o, r) => {
    if (!w.circleBlocked(o.floor, o.x, o.y, r)) return;
    const c = w.nearestFloor(o.floor, o.x, o.y);
    if (c) { o.x = c.x; o.y = c.y; }
  };
  if (d.reviveOnLoad && game.camp) {
    const c = game.camp.fire, f = w.nearestFloor(0, c.x + 1.5, c.y + 1.5);
    p.floor = 0; p.x = f.x; p.y = f.y;
    p.health = Math.round(p.maxHealth * 0.55);
    game.progress?.addDiary?.('✚ Los Medicuras te sacaron del Laberinto medio muerto.');
  }
  // G2 · S03: una partida de antes, primero con una copia intacta; luego lo de dentro del bloque, al suelo seguro de su zona
  if (w.g2s03) {
    if ((d.g2?.s03 || 0) !== w.g2s03.version) {
      const n = getActiveSlot(), key = LS_SLOT(n) + '.g2s03-v' + (d.g2?.s03 || 0);
      if (!lsGet(key)) { try { lsSet(key, JSON.stringify(d)); } catch { /* sin espacio: se sigue sin copia */ } }
    }
    game.s03?.load(d); game.s03?.sync();   // lo que el jugador abrió o descubrió en la Ciudadela, antes de recolocar
    game.g2Migration = migrateS03(game, d);
  }
  // el jugador sobre un adarve no está «dentro de un muro»: se mide a su altura
  { const pc = w.pkCtx; w.pkCtx = { who: 'player', z: p.z || 0, crouch: false }; unstick(p, p.radius || 0.3); w.pkCtx = pc; }
  for (const it of game.items) unstick(it, 0.2);
  for (const g of game.grievers) unstick(g, 0.7);
  // M6B-1: compañeros (después del equipo del jugador: comparten contador de ejemplares)
  if (game.crew) { try { game.crew.load(d.crew || null); } catch (e) { console.warn('crew.load', e); } }
}
