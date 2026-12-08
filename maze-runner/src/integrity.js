/* =============================================================
   Maze Runner — Fase 2 (E2): integridad de las partidas

   Cada corredor (partida individual) tiene una identidad propia:
     runId       uuid aleatorio, creado al empezar la partida
     runCreated  marca de tiempo de creación
     saveSeq     número de guardado (sube en cada escritura)
     lock        huella de (runId, dificultad, creación): si alguien edita
                 la dificultad en el guardado, no cuadra y no se carga

   Protecciones (todas en el cliente, más un registro en el servidor):
   1. CEMENTERIO LOCAL (mazerunner.graveyard): los corredores muertos en
      Pesadilla. Un guardado con un runId enterrado no se carga nunca,
      aunque sea una copia hecha antes de morir.
   2. LÁPIDA en la ranura (y en su copia .prev): la partida muerta deja de
      ser cargable por el flujo normal.
   3. COPIAS: si dos ranuras tienen el mismo corredor, sólo vale la de
      número de guardado más alto.
   4. SERVIDOR (Supabase, esquema `mr`, funciones mr_run_*): el registro de
      cada corredor con su dificultad (inmutable), su último punto de control
      y si murió (irreversible: un disparador lo impide). Al continuar una
      partida se consulta: si el servidor dice que murió, que la dificultad
      era otra o que hay un punto de control más reciente, no se carga.

   LÍMITE HONESTO: el juego se ejecuta en el dispositivo del jugador y
   funciona sin conexión. Quien controle el navegador puede borrar el
   almacenamiento, bloquear la red y editar datos; si además falsifica el
   runId, el servidor no puede reconocer la copia. Esto cierra los caminos
   del flujo normal (recargar, continuar, copias de ranura, restaurar copias
   antiguas, cerrar en la pantalla de muerte) y deja rastro en el servidor,
   pero NO es una garantía absoluta: eso exigiría que la partida se
   simulara en un servidor. Ver docs/fase2/INFORME_E2.md.
   ============================================================= */

import { checksum } from './save.js';
import { coopKey, rpc } from './coopnet.js';

const LS_GRAVE = 'mazerunner.graveyard';
const NET_MS = 4000;
const CHECKPOINT_EVERY = 60; // s de juego entre puntos de control (Pesadilla)

function lsGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } }

export function newRunId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  const b = new Uint8Array(16); crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export const isUuid = (s) => typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

/** Huella que ata la dificultad al corredor. */
export function diffLock(runId, difficulty, created) {
  return checksum(`mr|${runId}|${difficulty}|${created}|e2`);
}

/* ------------------------------------------------ cementerio local */

export function graveyard() {
  try { const g = JSON.parse(lsGet(LS_GRAVE) || '[]'); return Array.isArray(g) ? g : []; } catch { return []; }
}
export function isBuried(runId) { return !!runId && graveyard().some((e) => e.runId === runId); }

function saveGrave(list) { return lsSet(LS_GRAVE, JSON.stringify(list.slice(-80))); }

/** Entierra al corredor (Pesadilla). Primero el cementerio, luego la ranura:
    si algo falla a medias, el cementerio ya impide cargarlo. */
export function bury(entry) {
  const list = graveyard();
  if (!list.some((e) => e.runId === entry.runId)) list.push({ ...entry, pending: true });
  return saveGrave(list);
}

/* ------------------------------------------------ comprobación local */

/** Comprueba un guardado antes de continuarlo (sin red).
    Devuelve { ok, reason?, msg?, fix? } — fix: datos a añadir (migración). */
export function checkLocal(d, others = []) {
  if (!d) return { ok: false, reason: 'missing', msg: 'No hay partida en esta ranura.' };
  if (d.tombstone) return { ok: false, reason: 'dead', msg: 'Este corredor murió en Pesadilla. Su partida terminó para siempre.' };
  // partidas anteriores a la E2: se les da identidad al cargarlas (migración aditiva)
  if (!isUuid(d.runId)) {
    const created = d.runCreated || d.savedAt || Date.now();
    return { ok: true, migrate: true, fix: { runId: newRunId(), runCreated: created } };
  }
  if (isBuried(d.runId)) return { ok: false, reason: 'dead', msg: 'Este corredor murió en Pesadilla. Su partida terminó para siempre.' };
  if (d.lock && d.lock !== diffLock(d.runId, d.difficulty, d.runCreated)) {
    return { ok: false, reason: 'tampered', msg: 'La dificultad de esta partida no coincide con la que se eligió al crearla. No se puede cargar.' };
  }
  for (const o of others) {
    if (o && o !== d && o.runId === d.runId && (o.saveSeq || 0) > (d.saveSeq || 0)) {
      return { ok: false, reason: 'copy', msg: 'Esta ranura es una copia antigua de otro corredor que sigue en otra ranura. Carga la más reciente.' };
    }
  }
  return { ok: true };
}

/* ------------------------------------------------ servidor */

function withTimeout(p, ms = NET_MS) {
  return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
}

/** Registra un corredor nuevo (no bloquea la partida si no hay red). */
export async function registerRun(game) {
  try {
    const r = await withTimeout(rpc('mr_run_register', { p_key: coopKey(), p_run: game.runId, p_diff: game.difficulty, p_seed: String(game.seed), p_seq: game.saveSeq || 0 }));
    game._srv = { ok: true, status: r?.status, seq: r?.seq };
    return r;
  } catch (e) { game._srv = { ok: false, err: String(e.message || e) }; return null; }
}

/** Antes de continuar: el servidor manda (si responde).
    Devuelve { ok, reason?, msg?, offline? }. */
export async function checkRemote(d) {
  if (!isUuid(d?.runId)) return { ok: true, offline: false };
  let r;
  try {
    r = await withTimeout(rpc('mr_run_register', { p_key: coopKey(), p_run: d.runId, p_diff: d.difficulty, p_seed: String(d.seed), p_seq: d.saveSeq || 0 }));
  } catch (e) {
    const m = String(e.message || e);
    // Pesadilla: un corredor no se puede llevar a otro dispositivo (sería un
    // duplicado). En las demás dificultades se le da una identidad nueva.
    if (m === 'not_owner') {
      if (d.difficulty === 'pesadilla') return { ok: false, reason: 'owner', msg: 'Este corredor de Pesadilla está registrado en otro dispositivo: no se puede cargar aquí.' };
      return { ok: true, rekey: true };
    }
    return { ok: true, offline: true };
  }
  if (r?.status === 'dead') return { ok: false, reason: 'dead', msg: 'El servidor registra que este corredor murió en Pesadilla.', serverDead: true };
  if (r?.difficulty && r.difficulty !== d.difficulty) return { ok: false, reason: 'tampered', msg: `Este corredor se creó en ${r.difficulty}: la partida guardada dice otra dificultad. No se puede cargar.` };
  if (d.difficulty === 'pesadilla' && (r?.seq || 0) > (d.saveSeq || 0)) return { ok: false, reason: 'rollback', msg: 'Esta copia es anterior al último punto de control del corredor. En Pesadilla no se puede volver atrás.' };
  return { ok: true, offline: false };
}

/** Punto de control (Pesadilla): el servidor recuerda el guardado más
    reciente para rechazar copias antiguas. Se llama tras guardar con éxito. */
export function checkpoint(game, force = false) {
  if (game.difficulty !== 'pesadilla' || game._coopRun || !isUuid(game.runId)) return;
  const t = game.time || 0;
  if (!force && t - (game._cpT ?? -1e9) < CHECKPOINT_EVERY) return;
  game._cpT = t;
  withTimeout(rpc('mr_run_checkpoint', { p_key: coopKey(), p_run: game.runId, p_seq: game.saveSeq || 0 }))
    .then((r) => { game._srv = { ok: true, status: r?.status, seq: r?.seq }; })
    .catch(() => { /* sin red: el cementerio local sigue protegiendo */ });
}

/** Comunica la muerte al servidor (y reintenta las pendientes). */
export async function flushDeaths() {
  const list = graveyard();
  let changed = false;
  for (const e of list) {
    if (!e.pending || !isUuid(e.runId)) continue;
    try {
      await withTimeout(rpc('mr_run_death', { p_key: coopKey(), p_run: e.runId, p_seq: e.seq || 0, p_report: { day: e.day, level: e.level, name: e.name } }));
      e.pending = false; changed = true;
    } catch (err) {
      if (String(err.message || err) === 'not_owner') { e.pending = false; changed = true; }
    }
  }
  if (changed) saveGrave(list);
}
