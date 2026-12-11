/* =============================================================
   Maze Runner — Cuerpos sólidos (intervención C0, §3 y §7)

   Antes, cada cosa se movía sola contra los muros y nadie chocaba con
   nadie: el jugador atravesaba a los Grievers, dos criaturas podían
   ocupar el mismo sitio y los compañeros solo se apartaban entre ellos.

   Aquí se resuelve, una vez por fotograma y DESPUÉS de que todos se
   hayan movido, el solapamiento entre cuerpos (técnica habitual de
   «separación posicional» de los juegos de acción: sin física de
   impulsos, que en un móvil y en pasillos de 3 m tiembla y empuja a
   través de los muros):

     · cada cuerpo es un círculo en el plano con una altura (z y alto),
       un radio de MOVIMIENTO y una masa;
     · si dos se solapan, se separan a lo largo de la línea que los une,
       repartiendo el empuje según la masa (un Bruto casi no se mueve; un
       Acechador, sí);
     · el empuje nunca mete a nadie en un muro: si uno no puede moverse,
       el otro se lleva todo lo que pueda (si ninguno puede, se quedan
       como están: nada salta ni se teletransporta);
     · dos cuerpos en el mismo punto se separan hacia una dirección fija
       por pareja (nada de vibraciones ni de azar);
     · el empuje por fotograma tiene tope (los cuerpos se abren paso en
       unos fotogramas, sin saltos).

   El radio de MOVIMIENTO no es el de COMBATE: los golpes siguen usando su
   alcance y su área (combat.js, entities.js ATTACKS); este radio solo
   dice cuánto sitio ocupa el cuerpo. Es algo menor que el radio con el
   que cada uno choca con los muros, porque ese ya lleva margen.

   Coste: una rejilla espacial de 4 m reconstruida cada fotograma y unas
   pocas decenas de parejas. Sin reservas de memoria por fotograma.
   ============================================================= */

/** Masa relativa del jugador y de un humano (compañero, Primero). */
const HUMAN = { r: 0.3, m: 1, h: 1.8 };
const CELL = 4;
const MAX_PUSH = 0.45;        // m por fotograma como mucho (sin saltos)
const ITER = 2;

const _list = [];
const _grid = new Map();
const _pool = [];
let _used = 0;

function body() {
  if (_used >= _pool.length) _pool.push({ o: null, kind: '', x: 0, y: 0, z: 0, h: 0, r: 0, wr: 0, im: 0, f: 0, id: 0 });
  return _pool[_used++];
}

/** Masa de una criatura según su tamaño (escala al cubo, como el volumen). */
export function creatureMass(o) {
  const s = o.V?.scale ?? o.scale ?? 1;
  return 2.2 * s * s * s;
}

/** Radio de movimiento de una criatura (el de muros lleva margen). */
export const creatureBodyR = (o) => (o.rad || 0.7) * 0.72;

function addBody(kind, o, x, y, f, z, h, r, wr, mass, id) {
  const b = body();
  b.o = o; b.kind = kind; b.x = x; b.y = y; b.f = f; b.z = z || 0; b.h = h; b.r = r; b.wr = wr;
  b.im = mass > 0 ? 1 / mass : 0; b.id = id;
  _list.push(b);
}

/** Reúne los cuerpos que importan (cerca del jugador; lo lejano no se ve). */
function collect(game) {
  _list.length = 0; _used = 0;
  const p = game.player;
  if (!p) return;
  const near = (x, y) => Math.abs(x - p.x) + Math.abs(y - p.y) < 70;
  // el jugador: en una acción con las dos manos (saltar un obstáculo,
  // trepar, colgarse) o cayendo al vacío no se le empuja (su trayectoria
  // está guiada), pero sigue ocupando sitio
  // M7A: en plena esquiva sigue ocupando sitio (nada lo atraviesa) pero no
  // se le empuja: su trayectoria la lleva la esquiva, que resbala por el
  // lado de los cuerpos (combat.js shove) en vez de cruzarlos
  if (!p.fall && p.health > 0 && !p.dead) {
    const locked = !!(p.dodge || (p.mv && p.mv.st !== 'ground' && p.mv.st !== 'air'));
    addBody('player', p, p.x, p.y, p.floor, p.z || 0, p.crouch ? 1.15 : HUMAN.h, HUMAN.r, p.radius || 0.34, locked ? 0 : HUMAN.m, 1);
  }
  for (const o of game.grievers || []) {
    if (!o.active || o.dead || o.hp <= 0 || o.parked) continue;
    if (o.floor !== p.floor || !near(o.x, o.y)) continue;
    const s = o.V?.scale ?? 1;
    // en pleno salto (Acechador) va por encima: no empuja ni se le empuja
    const airborne = o.atk && o.atk.kind === 'leap' && o.atk.ph === 'act';
    if (airborne) continue;
    // en el invitado del cooperativo las criaturas las mueve el anfitrión:
    // aquí son inamovibles (solo se aparta el corredor local)
    const fixed = o._brain || game.coop?.guest;
    addBody('creature', o, o.x, o.y, o.floor, 0, 1.4 * s, creatureBodyR(o), o.rad || 0.7, fixed ? 0 : creatureMass(o), 100 + (o.id | 0));
  }
  const sq = game.squad;
  if (sq?.members) {
    for (const m of sq.members) {
      if (!m || m.down || m.dead || m.sim === 'far' || m.gone) continue;
      const A = m.body; if (!A || A.floor !== p.floor || !near(A.x, A.y)) continue;
      addBody('member', A, A.x, A.y, A.floor, A.z || 0, HUMAN.h, HUMAN.r, 0.32, HUMAN.m * 1.1, 1000 + (m.i | 0));
    }
  }
  const c = game.companion;
  if (c && (c.state === 'follow' || c.state === 'wait' || c.state === 'run') && (c.fl ?? 0) === p.floor && near(c.x, c.y)) {
    addBody('companion', c, c.x, c.y, c.fl ?? 0, 0, HUMAN.h, HUMAN.r, 0.32, HUMAN.m * 1.1, 2000);
  }
  // los Primeros: de pie se les puede rozar; sentados o trabajando en su
  // puesto no se mueven (masa infinita) pero tampoco se les atraviesa
  if (game.camp?.vendors && p.floor === 0) {
    for (const v of game.camp.vendors) {
      if (!near(v.x, v.y)) continue;
      addBody('vendor', v, v.x, v.y, 0, 0, v.pose === 'sit' ? 1.2 : HUMAN.h, v.pose === 'sit' ? 0.36 : 0.28, 0.3, 0, 3000 + v.i);
    }
  }
}

function key(cx, cy) { return cx * 73856093 ^ cy * 19349663; }

function buildGrid() {
  for (const arr of _grid.values()) arr.length = 0;
  for (let i = 0; i < _list.length; i++) {
    const b = _list[i];
    const k = key(Math.floor(b.x / CELL), Math.floor(b.y / CELL));
    let a = _grid.get(k);
    if (!a) { a = []; _grid.set(k, a); }
    a.push(i);
  }
}

/** Intenta mover un cuerpo (dx, dy) sin meterlo en un muro; devuelve la
    fracción que se ha podido aplicar (0, ½ o 1). */
function tryMove(w, b, dx, dy) {
  if (b.im === 0) return 0;
  for (const k of [1, 0.5]) {
    const nx = b.x + dx * k, ny = b.y + dy * k;
    if (!w.circleBlocked(b.f, nx, ny, b.wr * 0.92)) { b.x = nx; b.y = ny; return k; }
  }
  return 0;
}

function resolvePair(w, a, b) {
  if (a.f !== b.f) return false;
  // alturas: si uno está claramente por encima del otro (encima de una
  // plataforma, saltando), no se tocan
  if (a.z > b.z + b.h * 0.8 || b.z > a.z + a.h * 0.8) return false;
  if (a.im === 0 && b.im === 0) return false;
  let dx = b.x - a.x, dy = b.y - a.y;
  const R = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= R * R) return false;
  let d = Math.sqrt(d2);
  if (d < 1e-4) {
    // mismo punto: dirección fija para esta pareja (sin azar ni temblor)
    const ang = ((a.id * 2654435761 + b.id * 40503) >>> 0) / 4294967296 * Math.PI * 2;
    dx = Math.cos(ang); dy = Math.sin(ang); d = 0;
  } else { dx /= d; dy /= d; }
  const pen = Math.min(MAX_PUSH, R - d);
  const sum = a.im + b.im;
  const ka = a.im / sum, kb = b.im / sum;
  // primero cada uno su parte; lo que uno no pueda, lo intenta el otro
  const ma = tryMove(w, a, -dx * pen * ka, -dy * pen * ka);
  const restA = pen * ka * (1 - ma);
  const mb = tryMove(w, b, dx * (pen * kb + restA), dy * (pen * kb + restA));
  const restB = (pen * kb + restA) * (1 - mb);
  if (restB > 1e-3 && ma > 0) tryMove(w, a, -dx * restB, -dy * restB);
  return true;
}

/** Separa todos los cuerpos que se solapan y escribe las posiciones. */
export function resolveBodies(game) {
  const w = game.world;
  if (!w) return 0;
  collect(game);
  if (_list.length < 2) return 0;
  let contacts = 0;
  for (let it = 0; it < ITER; it++) {
    buildGrid();
    let any = false;
    for (let i = 0; i < _list.length; i++) {
      const a = _list[i];
      const cx = Math.floor(a.x / CELL), cy = Math.floor(a.y / CELL);
      for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gy = cy - 1; gy <= cy + 1; gy++) {
        const arr = _grid.get(key(gx, gy)); if (!arr) continue;
        for (const j of arr) {
          if (j <= i) continue;
          if (resolvePair(w, a, _list[j])) { any = true; contacts++; }
        }
      }
    }
    if (!any) break;
  }
  // escribe de vuelta
  for (const b of _list) {
    if (b.im === 0) continue;
    const o = b.o;
    if (o.x !== b.x || o.y !== b.y) { o.x = b.x; o.y = b.y; }
  }
  game.bodyContacts = contacts;
  return contacts;
}

/** Pruebas y diagnóstico: los cuerpos de este fotograma. */
export function bodiesSnapshot(game) {
  collect(game);
  return _list.map((b) => ({ kind: b.kind, x: b.x, y: b.y, r: b.r, im: b.im }));
}
