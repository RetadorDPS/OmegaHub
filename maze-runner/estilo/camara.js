// Maze Runner · Experiencia estilizada — cámara inteligente en tercera persona.
// Órbita libre (giro, inclinación y distancia), seguimiento suave, brazo con resorte que
// no atraviesa muros, adaptación a pasillos estrechos y al combate, y transparencia
// localizada sólo cuando un muro tapa al viajero y la cámara no puede acercarse más.
// No hay vista en primera persona: la distancia mínima deja siempre el cuerpo a la vista.
import { index, inWorld } from './mundo.js';

const { sin, cos, atan2, hypot, max, min, PI, exp, abs } = Math;
const clamp = (v, a, b) => max(a, min(b, v));
const wrap = (a) => atan2(sin(a), cos(a));

export const PRESETS = {
  elevada: { pitch: 0.92, dist: 13.5, label: 'Elevada' },
  media: { pitch: 0.6, dist: 9, label: 'Media' },
  cercana: { pitch: 0.34, dist: 5.6, label: 'Cercana' },
};

export function camara(cam, W, opts = {}) {
  const pref = { ...PRESETS[opts.preset || 'media'], yaw: opts.yaw ?? PI };
  const C = {
    preset: opts.preset || 'media',
    yaw: pref.yaw,
    pitch: pref.pitch,
    dist: pref.dist,
    want: { pitch: pref.pitch, dist: pref.dist },
    cur: { x: 0, y: 0, z: 0, d: pref.dist },
    look: { x: 0, y: 0, z: 0 },
    cut: 0,
    manualT: 99,
    open: 1,
    lift: 0,
    auto: opts.auto ?? true,
  };
  // ¿El punto está dentro de roca o bajo el suelo?
  function solid(x, z, y) {
    if (!inWorld(x, z)) return true;
    const c = index(x, z);
    return y < W.top[c] + (W.floor[c] ? 0.25 : 0.1) || (W.floor[c] && W.blocked(c) && y < W.top[c] + 4);
  }
  // Distancia libre a lo largo del brazo de la cámara.
  function arm(tx, ty, tz, dx, dy, dz, want) {
    const stp = 0.18;
    for (let s = stp; s <= want; s += stp) {
      const x = tx + dx * s,
        y = ty + dy * s,
        z = tz + dz * s;
      // un pequeño margen lateral evita asomarse a ras de pared
      if (solid(x, z, y) || solid(x + 0.14, z, y) || solid(x - 0.14, z, y) || solid(x, z + 0.14, y) || solid(x, z - 0.14, y)) return max(0, s - stp);
    }
    return want;
  }
  // ¿Hay roca entre dos puntos? (sin margen; sirve para saber si un muro tapa de verdad al viajero)
  function hidden(ax, ay, az, bx, by, bz) {
    const L = hypot(bx - ax, by - ay, bz - az),
      n = Math.ceil(L / 0.15);
    for (let i = 1; i < n - 1; i++) {
      const t = i / n;
      if (solid(ax + (bx - ax) * t, az + (bz - az) * t, ay + (by - ay) * t)) return true;
    }
    return false;
  }
  // Holgura alrededor del viajero: qué fracción de celdas cercanas es transitable.
  function openness(x, z) {
    let n = 0,
      f = 0;
    for (let j = -3; j <= 3; j++)
      for (let i = -3; i <= 3; i++) {
        if (i * i + j * j > 10) continue;
        n++;
        if (inWorld(x + i, z + j) && W.floor[index(x + i, z + j)]) f++;
      }
    return f / n;
  }
  C.setPreset = (k) => {
    if (!PRESETS[k]) return;
    C.preset = k;
    C.want.pitch = PRESETS[k].pitch;
    C.want.dist = PRESETS[k].dist;
  };
  C.cycle = () => {
    const ks = Object.keys(PRESETS);
    C.setPreset(ks[(ks.indexOf(C.preset) + 1) % ks.length]);
    return C.preset;
  };
  C.drag = (dx, dy) => {
    C.yaw = wrap(C.yaw - dx * 0.0062);
    C.want.pitch = clamp(C.want.pitch + dy * 0.0042, 0.12, 1.28);
    C.manualT = 0;
  };
  C.zoom = (k) => {
    C.want.dist = clamp(C.want.dist * k, 3.6, 18);
  };
  // Vuelve a la vista preferida, detrás del viajero.
  C.recenter = (p) => {
    C.yaw = wrap((p?.angle ?? 0) + PI);
    C.setPreset(C.preset);
    C.manualT = 0;
  };
  C.snap = () => {
    C.snapNext = true;
  };
  // Dirección del mando relativa a la cámara.
  C.toWorld = (jx, jy) => {
    const fx = -sin(C.yaw),
      fz = -cos(C.yaw),
      rx = cos(C.yaw),
      rz = -sin(C.yaw);
    return [rx * jx + fx * -jy, rz * jx + fz * -jy];
  };

  C.update = (dt, p, ctx = {}) => {
    C.manualT += dt;
    // Seguimiento: el punto de mira va un poco adelantado en la dirección de la marcha.
    const lead = min(1.2, (p.speedNow || 0) * 0.18);
    let tx = p.x + sin(p.angle) * lead,
      tz = p.z + cos(p.angle) * lead,
      ty = p.y + (p.crouch ? 1.0 : 1.35);
    // Combate: encuadra también al rival (más al jefe).
    const foe = ctx.boss || ctx.focus;
    let extra = 0;
    if (foe && foe.hp > 0) {
      const d = hypot(foe.x - p.x, foe.z - p.z);
      if (d < 16) {
        const k = ctx.boss ? 0.3 : 0.15;
        tx += (foe.x - p.x) * k;
        tz += (foe.z - p.z) * k;
        extra = ctx.boss ? 3 + (foe.r || 1) : 0.8;
      }
    }
    // Pasillos estrechos: más alta y algo más cerca; plazas abiertas: la distancia elegida.
    const o = openness(p.x, p.z);
    C.open += (o - C.open) * (1 - exp(-dt * 2));
    const narrow = clamp((0.62 - C.open) / 0.35, 0, 1);
    const pitchT = clamp(C.want.pitch + narrow * 0.22, 0.12, 1.32);
    const distT = clamp(C.want.dist * (1 - narrow * 0.22) + extra, 3.6, 22);
    // Seguimiento automático suave detrás de la marcha, si no se ha tocado la cámara.
    if (C.auto && C.manualT > 2.2 && (p.speedNow || 0) > 2.5 && !foe) {
      const behind = wrap(p.angle + PI - C.yaw);
      if (abs(behind) < 2.3) C.yaw = wrap(C.yaw + behind * (1 - exp(-dt * 0.55)));
    }
    // Si un muro tapa el brazo, primero se busca una inclinación más alta que vea por encima.
    let lift = 0;
    {
      const dd = C.dist * 0.8;
      for (let a = 0; a <= 0.9; a += 0.1) {
        const pt = min(1.48, pitchT + a);
        if (arm(C.look.x, C.look.y, C.look.z, sin(C.yaw) * cos(pt), sin(pt), cos(C.yaw) * cos(pt), dd) >= dd) {
          lift = pt - pitchT;
          break;
        }
        lift = pt - pitchT;
      }
    }
    C.lift += (lift - C.lift) * (1 - exp(-dt * (lift > C.lift ? 6 : 1.5)));
    const k = C.snapNext ? 1 : 1 - exp(-dt * 7);
    C.pitch += (pitchT + C.lift - C.pitch) * k;
    C.dist += (distT - C.dist) * (1 - exp(-dt * 3.2));
    C.look.x += (tx - C.look.x) * (C.snapNext ? 1 : 1 - exp(-dt * 9));
    C.look.y += (ty - C.look.y) * (C.snapNext ? 1 : 1 - exp(-dt * 6));
    C.look.z += (tz - C.look.z) * (C.snapNext ? 1 : 1 - exp(-dt * 9));
    const dx = sin(C.yaw) * cos(C.pitch),
      dy = sin(C.pitch),
      dz = cos(C.yaw) * cos(C.pitch);
    // Brazo con resorte: se acorta deprisa al chocar y se alarga despacio.
    const free = arm(C.look.x, C.look.y, C.look.z, dx, dy, dz, C.dist);
    // La cámara nunca entra en un sólido: si no cabe, se acerca (mínimo 1 m) y lo que quede
    // entre ella y el viajero se vuelve translúcido sólo alrededor de él.
    const d = max(1, free);
    C.cur.d = d < C.cur.d || C.snapNext ? d : C.cur.d + (d - C.cur.d) * (1 - exp(-dt * 2.5));
    C.cur.x = C.look.x + dx * C.cur.d;
    C.cur.y = C.look.y + dy * C.cur.d;
    C.cur.z = C.look.z + dz * C.cur.d;
    // Nunca bajo el suelo.
    if (inWorld(C.cur.x, C.cur.z)) C.cur.y = max(C.cur.y, W.ground(C.cur.x, C.cur.z) + 0.4);
    // Transparencia sólo si un muro tapa de verdad el cuerpo del viajero desde donde está la
    // cámara: en un pasillo visto desde arriba no se agujerea nada (debajo de la roca no hay suelo).
    const cutW = hidden(C.cur.x, C.cur.y, C.cur.z, p.x, p.y + 0.95, p.z) ? 1 : 0;
    C.cut += (cutW - C.cut) * (1 - exp(-dt * 6));
    cam.position.set(C.cur.x, C.cur.y, C.cur.z);
    cam.lookAt(C.look.x, C.look.y, C.look.z);
    C.snapNext = false;
    return C;
  };
  return C;
}
