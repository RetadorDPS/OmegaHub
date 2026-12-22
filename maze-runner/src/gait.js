/* =============================================================
   Zancada compartida entre la lógica del jugador y su animación.

   La lógica (player.js) integra la fase de la marcha `gaitPhi` (0..1 por
   ciclo completo = dos pasos) con la velocidad real; el esqueleto
   (actor3d.js) usa esa misma fase para colocar los ciclos Walk/Jog/
   Sprint/Crouch, y el audio dispara cada pisada cuando la fase cruza el
   contacto de un pie. Así pies, sonido y desplazamiento van a la vez y no
   hay patinaje (la animación avanza exactamente lo que avanza el cuerpo).
   ============================================================= */

/** Metros por ciclo completo de cada clip a su velocidad natural.
    M14 §3: trote y carrera medidos en la partida con el esqueleto real (tools/_probe-loco: deslizamiento con signo del
    punto de apoyo, talón o punta, a varias zancadas; cero en 5,75 y 6,2). Antes 3,7 y 4,7: la animación iba deprisa y
    el pie apoyado resbalaba hacia atrás a 2,2–2,6 m/s al trotar y correr. Andar (1,4) y agachado (1,5) ya cuadraban. */
export const STRIDE = { Walk_Loop: 1.4, Jog_Fwd_Loop: 5.75, Sprint_Loop: 6.2, Crouch_Fwd_Loop: 1.5 };

/** Fase (0..1) del ciclo en la que apoya cada pie. Medido en el navegador
    con el esqueleto real (tools/test-audio.mjs, altura de foot_l/foot_r por
    fase al andar): el pie izquierdo llega al punto más bajo en ≈0,07 y el
    derecho en ≈0,57; el golpe de talón suena un pelo antes. */
export const CONTACTS = [0.05, 0.55];

export const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Zancada efectiva (m/ciclo) a velocidad v con la misma mezcla que el esqueleto. */
export function strideAt(v, crouch) {
  if (crouch) return STRIDE.Crouch_Fwd_Loop;
  const wJ = sstep(2.3, 3.2, v), wS = sstep(4.7, 6.3, v);
  return STRIDE.Walk_Loop * (1 - wJ) + STRIDE.Jog_Fwd_Loop * wJ * (1 - wS) + STRIDE.Sprint_Loop * wJ * wS;
}
