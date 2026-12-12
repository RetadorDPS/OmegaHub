/* =============================================================
   Maze Runner — Kit de combate ampliable (Misión 7A, base para la 7B)

   La 7B traerá clases, habilidades y evolución del personaje. Para que
   entren sin reescribir el combate, éste ya consulta aquí tres cosas:

   1. MODIFICADORES (p.mods): fuentes con nombre que multiplican valores
      del combate. Una clase, una habilidad pasiva o un efecto temporal
      añaden una fuente; quitarla deshace el efecto. Sin fuentes, todo
      vale 1 (el combate es exactamente el de la 7A).
        addMod(p, 'clase:guerrero', { dmg: 1.1, guardCost: 0.85 })
        mod(p, 'dmg') → producto de todas las fuentes activas
   2. RECARGAS (p.cds): tiempo que falta para volver a usar algo.
   3. EFECTOS (p.fx): estados con duración (sangrado, ánimo, aturdido…)
      que pueden traer sus propios modificadores mientras duran.
   4. HABILIDADES: registro vacío en la 7A. La 7B registra cada habilidad
      con registerSkill({ id, cd, cost, use(game) }) y el HUD ya reserva
      su hueco (#skillSlots) sin añadir botones en la 7A.

   Nada de esto se guarda todavía: es estado de la partida en curso. La
   7B decidirá qué se guarda (clase, nivel de habilidades) en campos
   nuevos y opcionales, como manda la norma de las partidas guardadas.
   ============================================================= */

/** Claves que el combate consulta (documentación viva; mod() acepta cualquiera). */
export const MOD_KEYS = {
  dmg: 'daño de los golpes cuerpo a cuerpo',
  heavyDmg: 'daño extra del golpe pesado',
  stagger: 'aturdimiento que causan tus golpes',
  atkCost: 'aguante que cuesta golpear',
  atkSpeed: 'velocidad de los golpes',
  guardBlock: 'parte del daño que para la guardia',
  guardCost: 'aguante que cuesta bloquear',
  parryWin: 'ventana de la parada',
  dodgeCost: 'aguante que cuesta esquivar',
  dodgeIframes: 'invulnerabilidad de la esquiva',
  counterDmg: 'daño del contraataque',
  drawSpeed: 'velocidad al tensar el arco',
  bowDmg: 'daño de las flechas',
};

/* ---------------------------------------------------------------- modificadores */

export function addMod(p, src, k, dur = 0) {
  if (!p.mods) p.mods = [];
  removeMod(p, src);
  p.mods.push({ src, k: { ...k }, t: dur > 0 ? dur : Infinity });
  p._modCache = null;
}
export function removeMod(p, src) {
  if (!p.mods?.length) return;
  const n = p.mods.length;
  p.mods = p.mods.filter((m) => m.src !== src);
  if (p.mods.length !== n) p._modCache = null;
}
/** Producto de una clave entre todas las fuentes activas (1 si no hay ninguna). */
export function mod(p, key) {
  const M = p?.mods;
  if (!M || !M.length) return 1;
  const c = p._modCache || (p._modCache = {});
  if (c[key] !== undefined) return c[key];
  let v = 1;
  for (const m of M) if (m.k[key] != null) v *= m.k[key];
  return (c[key] = v);
}

/* ---------------------------------------------------------------- recargas */

export const cdLeft = (p, id) => Math.max(0, p?.cds?.[id] || 0);
export const cdReady = (p, id) => cdLeft(p, id) <= 0;
export function cdStart(p, id, sec) { if (!p.cds) p.cds = {}; p.cds[id] = sec; }

/* ---------------------------------------------------------------- efectos */

export function addEffect(p, id, dur, data = {}) {
  if (!p.fx) p.fx = [];
  const cur = p.fx.find((e) => e.id === id);
  if (cur) { cur.t = Math.max(cur.t, dur); Object.assign(cur.data, data); }
  else p.fx.push({ id, t: dur, dur, data: { ...data } });
  if (data.mods) addMod(p, 'fx:' + id, data.mods, dur);
}
export const hasEffect = (p, id) => !!p?.fx?.some((e) => e.id === id && e.t > 0);

/* ---------------------------------------------------------------- habilidades
   Mandos (7B): sin botones nuevos fijos. Los botones de las habilidades
   equipadas van en el hueco reservado #skillSlots (index.html/styles.css):
   vacío no se ve. Cada botón llama a useSkill(game, id). */

export const SKILLS = {};
export function registerSkill(def) {
  if (!def?.id || typeof def.use !== 'function') throw new Error('habilidad sin id o sin use()');
  SKILLS[def.id] = { cd: 0, cost: 0, ...def };
}
/** Usa una habilidad registrada: comprueba recarga y aguante. Devuelve true si salió. */
export function useSkill(game, id) {
  const p = game.player, S = SKILLS[id];
  if (!S || !cdReady(p, id) || p.stamina < (S.cost || 0)) return false;
  if (S.use(game) === false) return false;
  p.stamina -= S.cost || 0;
  if (S.cd) cdStart(p, id, S.cd);
  game.events?.emit?.('skill.used', { id });
  return true;
}

/* ---------------------------------------------------------------- tiempo */

/** Avanza recargas, efectos y modificadores temporales (lo llama el combate). */
export function tickKit(p, dt) {
  if (p.cds) for (const k in p.cds) if (p.cds[k] > 0) p.cds[k] = Math.max(0, p.cds[k] - dt);
  if (p.fx?.length) {
    for (const e of p.fx) e.t -= dt;
    if (p.fx.some((e) => e.t <= 0)) p.fx = p.fx.filter((e) => e.t > 0);
  }
  if (p.mods?.length) {
    let gone = false;
    for (const m of p.mods) if (m.t !== Infinity) { m.t -= dt; if (m.t <= 0) gone = true; }
    if (gone) { p.mods = p.mods.filter((m) => m.t > 0); p._modCache = null; }
  }
}
