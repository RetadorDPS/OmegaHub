/* =============================================================
   Maze Runner — Arcos de golpe (Misión 7A)

   ÚNICA fuente de verdad del recorrido del arma en cada golpe. De aquí
   salen DOS cosas a la vez:
     1. la postura del brazo que empuña (src/grips.js la lleva con IK de
        dos huesos: mano en la empuñadura, muñeca orientada al arma);
     2. el impacto (src/combat.js recorre la hoja fotograma a fotograma y
        daña cuando cruza el cuerpo de una criatura; un muro la frena).
   Así lo que se ve y lo que pega son lo mismo: no hay golpes que dañen
   antes de que el arma llegue ni hojas que atraviesen piedra.

   Marco del cuerpo (el de src/data/grips.js): +Z adelante, +Y arriba,
   +X a la IZQUIERDA del personaje. `at` es el punto de agarre respecto al
   hombro de la mano que empuña y `dir` hacia dónde apunta el arma.

   Un golpe: load (dónde queda cargado al final de la preparación), path
   (puntos intermedios del impacto, con s = 0..1 dentro del impacto), end
   (final del impacto, el arma «sigue» tras cortar) y rec (dónde acaba la
   recuperación; sin él, la guardia de la familia).
   ============================================================= */

const d = (x, y, z) => [x, y, z];
const K = (at, dir, pole, s) => ({ at, dir, pole, s });

/* Una mano (espadas, machetes, dagas, hachas y mazas de una mano). */
export const STRIKES_1H = {
  // tajo de derecha a izquierda, algo descendente: carga junto al hombro
  // derecho con la hoja atrás y arriba, cruza por delante a la altura del pecho
  slashR: {
    load: K(d(-0.27, 0.06, -0.04), d(-0.62, 0.55, -0.56), d(-0.8, -0.5, -0.3)),
    path: [K(d(-0.12, -0.08, 0.47), d(-0.5, 0.08, 0.86), d(-0.8, -0.5, -0.1), 0.42), K(d(0.1, -0.17, 0.48), d(0.62, -0.08, 0.78), d(-0.7, -0.6, 0.2), 0.72)],
    end: K(d(0.22, -0.3, 0.24), d(0.9, -0.33, -0.12), d(-0.6, -0.7, 0.3)),
  },
  // revés ascendente: de abajo a la izquierda hacia arriba a la derecha
  rise: {
    load: K(d(0.16, -0.38, 0.2), d(0.7, -0.5, 0.5), d(-0.6, -0.7, 0.2)),
    path: [K(d(0.0, -0.16, 0.45), d(0.05, 0.25, 0.97), d(-0.8, -0.5, 0.0), 0.5)],
    end: K(d(-0.22, 0.1, 0.3), d(-0.68, 0.62, 0.36), d(-0.8, -0.4, -0.3)),
  },
  // tajo vertical: el arma sube por encima del hombro y baja por delante
  chop: {
    load: K(d(-0.09, 0.3, -0.02), d(-0.05, 0.78, -0.62), d(-0.9, -0.2, -0.3)),
    path: [K(d(-0.03, 0.1, 0.44), d(0.03, 0.52, 0.85), d(-0.9, -0.3, 0.1), 0.45), K(d(-0.01, -0.14, 0.5), d(0.02, -0.15, 0.99), d(-0.8, -0.5, 0.2), 0.72)],
    end: K(d(0.0, -0.38, 0.38), d(0.02, -0.76, 0.65), d(-0.7, -0.6, 0.2)),
  },
  // barrido amplio y bajo de derecha a izquierda
  sweep: {
    load: K(d(-0.24, -0.2, 0.04), d(-0.82, 0.12, -0.55), d(-0.8, -0.5, -0.3)),
    path: [K(d(-0.1, -0.27, 0.4), d(-0.62, 0.0, 0.79), d(-0.8, -0.5, 0.0), 0.4), K(d(0.14, -0.28, 0.42), d(0.62, -0.03, 0.78), d(-0.7, -0.6, 0.2), 0.72)],
    end: K(d(0.27, -0.25, 0.16), d(0.86, 0.04, -0.5), d(-0.6, -0.7, 0.3)),
  },
  // estocada: carga junto a la cadera derecha y estira al frente
  thrust: {
    load: K(d(-0.17, -0.32, 0.06), d(-0.05, 0.12, 0.99), d(-0.7, -0.5, -0.4)),
    path: [],
    end: K(d(-0.03, -0.24, 0.52), d(0.06, 0.14, 0.99), d(-0.8, -0.5, 0.1)),
  },
};
STRIKES_1H.thrust2 = STRIKES_1H.thrust;

/* Dos manos (mandobles, hachas de guerra, martillos grandes, bastones): las
   manos van más centradas para que la otra llegue al mango. */
export const STRIKES_2H = {
  slashR: {
    load: K(d(-0.18, 0.02, 0.06), d(-0.6, 0.55, -0.58), d(-0.8, -0.5, -0.3)),
    path: [K(d(-0.04, -0.14, 0.4), d(-0.48, 0.05, 0.88), d(-0.8, -0.5, 0.0), 0.42), K(d(0.16, -0.2, 0.4), d(0.6, -0.1, 0.79), d(-0.7, -0.6, 0.2), 0.72)],
    end: K(d(0.26, -0.3, 0.26), d(0.88, -0.35, -0.2), d(-0.6, -0.7, 0.3)),
  },
  rise: {
    load: K(d(0.24, -0.22, 0.32), d(0.8, -0.2, 0.56), d(-0.6, -0.7, 0.2)),
    path: [K(d(0.06, -0.18, 0.44), d(0.06, 0.2, 0.98), d(-0.8, -0.5, 0.0), 0.5)],
    end: K(d(-0.16, 0.06, 0.36), d(-0.45, 0.72, 0.53), d(-0.8, -0.4, -0.3)),
  },
  chop: {
    load: K(d(0.0, 0.2, 0.18), d(0.05, 0.95, -0.3), d(-0.9, -0.2, -0.3)),
    // al dar, las manos bajan junto al cuerpo y el mango queda casi horizontal
    // (la cabeza cae delante): así la muñeca no se tuerce
    path: [K(d(0.04, 0.06, 0.44), d(0.02, 0.5, 0.86), d(-0.9, -0.3, 0.1), 0.45), K(d(0.04, -0.42, 0.34), d(0.02, -0.15, 0.99), d(-0.8, -0.5, 0.2), 0.72)],
    end: K(d(0.06, -0.38, 0.42), d(0.02, -0.6, 0.8), d(-0.7, -0.6, 0.2)),
  },
  sweep: {
    load: K(d(-0.16, -0.24, 0.12), d(-0.82, 0.1, -0.56), d(-0.8, -0.5, -0.3)),
    path: [K(d(-0.03, -0.3, 0.4), d(-0.6, -0.02, 0.8), d(-0.8, -0.5, 0.0), 0.4), K(d(0.18, -0.3, 0.38), d(0.62, -0.04, 0.78), d(-0.7, -0.6, 0.2), 0.72)],
    end: K(d(0.28, -0.26, 0.28), d(0.9, 0.04, -0.42), d(-0.6, -0.7, 0.3)),
  },
  thrust: {
    load: K(d(-0.08, -0.3, 0.08), d(0.02, 0.15, 0.99), d(-0.7, -0.5, -0.4)),
    path: [],
    end: K(d(0.0, -0.26, 0.5), d(0.05, 0.14, 0.99), d(-0.8, -0.5, 0.1)),
  },
};
STRIKES_2H.thrust2 = STRIKES_2H.thrust;

/* Puños: sólo para el impacto (la mano la mueve el clip del puñetazo). */
export const STRIKES_FIST = {
  jab: { load: K(d(-0.04, -0.24, 0.12), d(0, 0, 1)), path: [], end: K(d(0.04, -0.1, 0.56), d(0, 0, 1)) },
  cross: { load: K(d(-0.08, -0.22, 0.08), d(0, 0, 1)), path: [], end: K(d(0.06, -0.08, 0.58), d(0, 0, 1)) },
  hook: { load: K(d(-0.34, -0.12, 0.12), d(-0.7, 0, 0.7)), path: [K(d(-0.12, -0.08, 0.48), d(0, 0, 1), null, 0.5)], end: K(d(0.16, -0.1, 0.42), d(0.7, 0, 0.7)) },
};

/** Largo del arma por delante de la mano, según la familia (el resto es mango o pomo). */
const TIP_K = { blade1h: 0.82, dagger: 0.8, heavy1h: 0.88, heavy2h: 0.88, polearm: 0.84, staff: 0.62, bow: 0, shield: 0 };
export function tipLength(cfg) {
  if (!cfg) return 0.1;
  const fam = cfg.family || 'blade1h';
  const base = TIP_K[fam] ?? TIP_K[cfg.base] ?? 0.82;
  return Math.max(0.1, (cfg.len || 0.6) * (cfg.tipK ?? base));
}

/* ---------------------------------------------------------------- recorrido */

const cache = new Map();
export let BULGE2 = 0.26;
export let WRIST2 = 1.0;   // a dos manos: cuánto se aparta el arma de la línea del brazo
export const _tune3 = (k) => { WRIST2 = k; cache.clear(); };
export const _tune2 = (k) => { BULGE2 = k; };
export let DAGGER_ARM = 0.42;   // dagas: cuánto se acerca cada punto del arco a la guardia
/** Calibración (tools/armas.html, pruebas): cambia un ajuste y vacía la caché. */
export const _tune = (k) => { DAGGER_ARM = k; cache.clear(); };
/** Arco de golpe de un arma (cfg de gripFor) para una animación. Los golpes
    propios que ya trae la familia (lanza: estocadas y barrido) se respetan. */
export function strikeOf(cfg, anim) {
  const key = (cfg?.id || '') + '|' + anim;
  if (cache.has(key)) return cache.get(key);
  let S = null;
  const own = cfg?.attack?.moves?.[anim];
  if (own) S = { load: own.wind, path: [], end: own.act, rec: own.rec || null };
  else if (!cfg) S = STRIKES_FIST[anim] || STRIKES_FIST.jab;
  else {
    const two = !!cfg.off;
    const T = two ? STRIKES_2H : STRIKES_1H;
    S = T[anim] || (anim === 'chop2h' ? T.chop : null) || T.slashR;
  }
  // las dagas cortan con la muñeca más recta: la hoja sigue más la línea
  // del brazo (del hombro a la mano) que en un tajo de espada
  const db = cfg?.family === 'dagger' && !own && cfg.poses?.ready ? DAGGER_ARM : 0;
  if (db) {
    // golpes cortos: cada punto del arco, un tanto más cerca de la guardia
    const R = cfg.poses.ready, mix = (a, b) => [a[0] + (b[0] - a[0]) * db, a[1] + (b[1] - a[1]) * db, a[2] + (b[2] - a[2]) * db];
    const fix = (k) => k && ({ ...k, at: mix(k.at, R.at), dir: norm(mix(k.dir, R.dir)), pole: k.pole && R.pole ? mix(k.pole, R.pole) : k.pole });
    S = { ...S, load: fix(S.load), path: S.path.map(fix), end: fix(S.end) };
  }
  // a dos manos el agarre es de martillo: el mango va casi perpendicular al
  // antebrazo. Cada punto del arco se corrige para que el arma no siga la
  // línea del brazo (hombro → mano): si no, la muñeca se doblaría imposible
  if (cfg?.off && !own && WRIST2 > 0) {
    const fix = (k) => {
      if (!k) return k;
      const a = norm([...k.at]), dt = k.dir[0] * a[0] + k.dir[1] * a[1] + k.dir[2] * a[2];
      if (dt <= 0.2) return k;
      const q = WRIST2 * (dt - 0.2);
      return { ...k, dir: norm([k.dir[0] - q * a[0], k.dir[1] - q * a[1], k.dir[2] - q * a[2]]) };
    };
    // (el impacto no: ahí manda que la cabeza del arma baje sobre el blanco)
    S = { ...S, load: fix(S.load), end: fix(S.end), rec: S.rec ? fix(S.rec) : S.rec };
  }
  // secuencia del impacto: carga → puntos → final (s crecientes)
  const seq = [{ ...S.load, s: 0 }, ...S.path, { ...S.end, s: 1 }];
  const out = { ...S, seq, two: !!cfg?.off };
  cache.set(key, out);
  return out;
}

const lerp = (a, b, t, o) => { o[0] = a[0] + (b[0] - a[0]) * t; o[1] = a[1] + (b[1] - a[1]) * t; o[2] = a[2] + (b[2] - a[2]) * t; return o; };
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return v; };
export const smooth = (x) => x * x * (3 - 2 * x);
/** El impacto sale rápido y frena al final (el arma «sigue»). Lo usan la postura y el impacto. */
export const actEase = (x) => 1 - (1 - x) * (1 - x) * (1 - x);

/**
 * Postura del arma en un momento del golpe.
 *   ph: 'wind' | 'act' | 'rec'; u: 0..1 dentro de la fase; ready: postura de guardia
 *   low: 0..1, cuánto se baja el golpe (criaturas pequeñas)
 * Escribe out.at, out.dir (normalizado) y out.pole (arrays de 3).
 */
export function strikePose(S, ph, u, ready, out, low = 0) {
  const x = Math.min(1, Math.max(0, u));
  out.at = out.at || [0, 0, 0]; out.dir = out.dir || [0, 0, 0]; out.pole = out.pole || [0, 0, 0];
  const R = ready || S.load;
  if (ph === 'wind') {
    const e = smooth(x);
    lerp(R.at, S.load.at, e, out.at); lerp(R.dir, S.load.dir, e, out.dir);
    // al cargar, la mano pasa por fuera (hacia su lado y algo adelante), no
    // por dentro del pecho: un arco, no una recta
    const b = Math.sin(Math.PI * e);
    if (S.two) out.at[2] += BULGE2 * b;   // a dos manos: el arma pasa por delante
    else { out.at[0] -= 0.13 * b; out.at[2] += 0.05 * b; }
    lerp(R.pole || S.load.pole || [-0.7, -0.5, -0.2], S.load.pole || R.pole || [-0.7, -0.5, -0.2], e, out.pole);
  } else if (ph === 'act') {
    const e = actEase(x), q = S.seq;
    let i = 0; while (i < q.length - 2 && e > q[i + 1].s) i++;
    const a = q[i], b = q[i + 1], t = (e - a.s) / ((b.s - a.s) || 1);
    lerp(a.at, b.at, t, out.at); lerp(a.dir, b.dir, t, out.dir);
    const pa = a.pole || b.pole || R.pole || [-0.7, -0.5, 0], pb = b.pole || pa;
    lerp(pa, pb, t, out.pole);
  } else {
    const e = smooth(x), E = S.rec || R;
    lerp(S.end.at, E.at, e, out.at); lerp(S.end.dir, E.dir, e, out.dir);
    lerp(S.end.pole || E.pole || [-0.7, -0.5, 0], E.pole || S.end.pole || [-0.7, -0.5, 0], e, out.pole);
  }
  if (low > 0) { out.at[1] -= 0.22 * low; out.dir[1] -= 0.45 * low; }
  norm(out.dir);
  return out;
}

/* ---------------------------------------------------------------- en el mundo */

/** Hombro de la mano que empuña, en el marco del cuerpo (respecto a los pies). */
export const SHOULDER = { r: d(-0.17, 1.42, 0.0), l: d(0.17, 1.42, 0.0) };

/** Pasa un vector del marco del cuerpo al mundo (x, y del suelo; h altura). */
export function bodyToWorld(body, v, out) {
  const fx = Math.cos(body), fy = Math.sin(body), lx = Math.sin(body), ly = -Math.cos(body);
  out.x = fx * v[2] + lx * v[0]; out.y = fy * v[2] + ly * v[0]; out.h = v[1];
  return out;
}

const _o = { at: null, dir: null, pole: null }, _s = { x: 0, y: 0, h: 0 }, _a = { x: 0, y: 0, h: 0 }, _d = { x: 0, y: 0, h: 0 };
/**
 * Hoja en el mundo: mano (hx, hy, hh) y dirección unitaria (dx, dy, dh).
 * p: {x, y, z?}, body: giro del cuerpo, hand: 'r' | 'l', scale: altura relativa.
 */
export function bladeAt(p, body, S, ph, u, ready, hand, scale, out, low = 0) {
  strikePose(S, ph, u, ready, _o, low);
  const sh = SHOULDER[hand] || SHOULDER.r;
  bodyToWorld(body, sh, _s); bodyToWorld(body, _o.at, _a); bodyToWorld(body, _o.dir, _d);
  const z = p.z || 0;
  out.hx = p.x + _s.x + _a.x; out.hy = p.y + _s.y + _a.y; out.hh = z + (sh[1] * scale) + _a.h;
  out.dx = _d.x; out.dy = _d.y; out.dh = _d.h;
  return out;
}

/** Alcance hacia delante desde el hombro (marco del cuerpo) de la punta en
    el impacto: lo usa la embestida para acercarse lo justo a la criatura. */
const reachCache = new Map();
export function strikeReach(S, L) {
  const key = S; let m = reachCache.get(key);
  if (!m) { m = new Map(); reachCache.set(key, m); }
  const k = Math.round(L * 100);
  if (m.has(k)) return m.get(k);
  let best = 0; const pts = [...S.path, S.end];
  for (const q of pts) { const l = Math.hypot(...q.dir) || 1; best = Math.max(best, q.at[2] + (q.dir[2] / l) * L); }
  m.set(k, best);
  return best;
}

/** Comprueba la coherencia de los arcos (para las pruebas). */
export function validateStrikes() {
  const errs = [];
  for (const [nm, T] of [['1h', STRIKES_1H], ['2h', STRIKES_2H]]) {
    for (const [anim, S] of Object.entries(T)) {
      const pts = [S.load, ...S.path, S.end];
      for (const k of pts) {
        const r = Math.hypot(...k.at);
        if (r > 0.6) errs.push(`${nm}.${anim}: agarre a ${r.toFixed(2)} m del hombro`);
        if (!(Math.hypot(...k.dir) > 0.5)) errs.push(`${nm}.${anim}: dirección nula`);
      }
      let last = -1; for (const k of S.path) { if (!(k.s > last && k.s < 1)) errs.push(`${nm}.${anim}: s desordenado`); last = k.s; }
    }
  }
  return errs;
}
