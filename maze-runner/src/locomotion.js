/* =============================================================
   Maze Runner — Misión 4.1: parámetros de locomoción y resistencia

   Todo lo que decide cómo se mueve y se cansa el corredor está aquí,
   en un solo sitio y sin dependencias (lo usan player.js, input.js,
   el HUD, las pruebas y, en la Misión 4.3, la red):

     · zonas del joystick (0–12 % reposo, 12–58 % caminar,
       58–88 % trotar, 88–100 % correr) con histéresis;
     · velocidades de cada marcha;
     · resistencia: consumo y recuperación POR SEGUNDO de simulación,
       máximo por nivel con rendimientos decrecientes;
     · giro del cuerpo independiente de los FPS;
     · instantánea compacta del estado de locomoción (para sincronizar).

   Las unidades del mundo son metros (1 u ≈ 1 m).
   ============================================================= */

export const LOCO = {
  // fracción del radio del joystick
  zone: { rest: 0.12, walk: 0.58, trot: 0.88 },
  // tolerancia a cada lado de un umbral: para subir de marcha hay que
  // pasar el umbral + HYST y para bajar, quedarse por debajo de umbral − HYST
  hyst: 0.035,
  // al principio de la zona de caminar (12–22 %) la velocidad crece desde
  // walkMin: permite pasos cortos y precisos sin exigir precisión al caminar
  walkRampEnd: 0.22,
  speed: {
    walkMin: 1.1,
    walk: 2.0,      // antes, con el dedo a mitad de la zona de caminar, 0,5 m/s; en su borde, ≈1,76 m/s
    trot: 5.8,      // sin cambios
    sprint: 8.1,    // sin cambios
    crouch: 1.6,    // sin cambios
  },
  // en guardia (apuntando o peleando) el cuerpo mira a la cámara y se
  // desplaza de lado y hacia atrás, más despacio
  stance: { back: 0.62, side: 0.82, hold: 0.9 },
  accel: 10,         // 1/s: velocidad hacia la deseada al acelerar
  decel: 14,         // 1/s: al frenar
  fatigueDecel: 1.8, // 1/s: al agotarse, la carrera se apaga poco a poco
  // giro del cuerpo: aproximación exponencial con un tope de velocidad
  // angular (180° en ≈0,3 s corriendo, ≈0,36 s andando)
  turn: { sharp: 14, maxRate: 12.5, walkRate: 10.5, stanceRate: 20 },
  stamina: {
    base: 100,
    gain: 0.8,        // máximo teórico: +80 % (nunca se alcanza)
    half: 16,         // nivel − 1 al que se llega a la mitad de esa ganancia
    drainTrot: 2.34,  // /s (= 30 % de correr, como antes)
    drainSprint: 7.8, // /s
    regenIdle: 20,    // /s quieto (regla existente)
    regenWalk: 12,    // /s caminando (antes 11 andando y 16 a paso lento)
    recover: 0.25,    // tras agotarse, fracción del máximo para volver a trotar/correr (aflojando; = v15.1)
    rearmFull: 0.40,  // … o esta fracción aunque no se suelte el joystick
    lowSprint: 0.15,  // por debajo de esta fracción, la carrera pierde velocidad
  },
  // límites de los modificadores (clase, equipo, dificultad): ninguna suma
  // de bonificaciones puede anular el gasto ni disparar el máximo
  modCaps: { max: [0.85, 1.25], drain: [0.7, 1.3], regen: [0.6, 1.4] },
};

/** Resistencia máxima por nivel: crece siempre, cada vez menos, sin llegar
    nunca a base × (1 + gain). N1 100 · N5 116 · N10 129 · N20 143 · N30 152. */
export function staminaMax(level, base = LOCO.stamina.base, mods) {
  const k = Math.max(0, (level || 1) - 1);
  const S = LOCO.stamina;
  const m = clampMods(mods).max;
  return base * (1 + S.gain * k / (k + S.half)) * m;
}

/** Recorta los modificadores a sus límites. */
export function clampMods(mods = {}) {
  const C = LOCO.modCaps, cl = (v, [a, b]) => Math.max(a, Math.min(b, typeof v === 'number' && isFinite(v) ? v : 1));
  return { max: cl(mods.max, C.max), drain: cl(mods.drain, C.drain), regen: cl(mods.regen, C.regen) };
}

/** Marcha que pide el joystick (0 reposo, 1 caminar, 2 trotar, 3 correr)
    con histéresis respecto a la marcha anterior. */
export function gaitFromPush(push, prev = 0) {
  const Z = LOCO.zone, h = LOCO.hyst;
  const b = [Z.rest, Z.walk, Z.trot];
  let g = 0;
  for (let i = 0; i < 3; i++) {
    const thr = prev > i ? b[i] - h : b[i] + h;
    if (push >= thr) g = i + 1; else break;
  }
  return g;
}

/** Velocidad de caminar según el empuje (rampa corta al principio). */
export function walkSpeed(push) {
  const Z = LOCO.zone, S = LOCO.speed;
  const k = Math.max(0, Math.min(1, (push - Z.rest) / (LOCO.walkRampEnd - Z.rest)));
  return S.walkMin + (S.walk - S.walkMin) * k * k * (3 - 2 * k);
}

/** Ángulo en (−π, π]. */
export const normAng = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Acerca el ángulo `cur` a `target` sin depender de los FPS: aproximación
    exponencial (k = sharp) con un tope de velocidad angular (rad/s). */
export function turnToward(cur, target, dt, sharp = LOCO.turn.sharp, maxRate = LOCO.turn.maxRate) {
  const d = normAng(target - cur);
  const exp = d * (1 - Math.exp(-sharp * dt));
  const cap = maxRate * dt;
  return cur + Math.max(-cap, Math.min(cap, exp));
}

/** Tabla de equilibrio (la imprime tools/loco-table.mjs y la usa la prueba). */
export function balanceRow(level, mods) {
  const S = LOCO.stamina, M = clampMods(mods);
  const max = staminaMax(level, S.base, mods);
  const sprint = S.drainSprint * M.drain, trot = S.drainTrot * M.drain;
  const idle = S.regenIdle * M.regen, walk = S.regenWalk * M.regen;
  return {
    level, max,
    sprintDrain: sprint, trotDrain: trot, regenIdle: idle, regenWalk: walk,
    sprintTime: max / sprint, trotTime: max / trot,
    recoverIdle: (max * S.recover) / idle, fullIdle: max / idle, fullWalk: max / walk,
  };
}

/** Estado de locomoción compacto (lo que un compañero necesita para
    dibujarte; Misión 4.3). Números redondeados a lo que se ve. */
export function locoSnapshot(p) {
  const r2 = (v) => Math.round(v * 100) / 100;
  return {
    x: r2(p.x), y: r2(p.y), f: p.floor | 0,
    b: r2(p.body ?? p.dir ?? 0),          // orientación del cuerpo
    vx: r2(p.vx || 0), vy: r2(p.vy || 0), // velocidad física
    v: r2(p.speedNow || 0),               // velocidad real (para la zancada)
    g: p.gaitZone | 0,                    // 0 reposo · 1 caminar · 2 trotar · 3 correr
    s: p.locoState || 'idle',
    ph: r2(p.gaitPhi || 0),
    cr: p.crouch ? 1 : 0, st: p.stance ? 1 : 0, ex: p.exhausted ? 1 : 0,
  };
}
