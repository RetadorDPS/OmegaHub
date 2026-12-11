/* ============================================================
   EXTRA — Expedición asistida: un equipo de cuatro que te guía.
   M6B-1 — El MISMO sistema sirve ahora a la partida normal (reglas
   'normal'): compañeros del plantel (src/crew.js), sin las ventajas
   extraordinarias de la expedición, con equipos autónomos, órdenes,
   simulación por distancia y guardado en la ranura. La parte de equipos
   vive en src/squadteams.js (métodos de esta misma clase).

   Modo de juego aparte (guardado propio, sin clasificación ni registro
   de corredores, dificultad fija «normal»). Cuatro compañeros con IA
   local, sin servicios externos:

   · Capitana (lanza): elige el destino y abre camino. Busca zonas que
     el equipo no ha pisado en la rejilla de navegación REAL del mundo
     (puertas cerradas, portones, derrumbes: lo mismo que usan los
     Grievers), con preferencia por sectores nuevos, cofres y refugios.
   · Guerrero (machete, armadura pesada): primera línea. Se queda a tu
     lado, intercepta lo que viene hacia ti y te cubre de los golpes.
   · Arquera (arco): a distancia, retaguardia; dispara a lo que te ve.
   · Explorador de apoyo: se desvía a cofres, vetas y restos cercanos,
     avisa de peligros y te levanta si caes.

   Siguen el plan de un «cerebro» común (Squad.mode):
     explore · follow · wait · regroup · refuge · rest · hold
   Son deliberadamente muy fuertes. Mientras quede alguno en pie, el
   jugador no muere: le rescatan. Sólo un barrido total (los cuatro
   caídos y tú también) termina en derrota.

   Rendimiento: cada miembro «piensa» cada 0,3 s (escalonado), el cerebro
   cada 0,5 s y la búsqueda de destino (BFS sobre ~10⁴ celdas lógicas)
   sólo cuando hace falta un destino nuevo. El movimiento por fotograma
   es aritmética y una comprobación de colisión.
   ============================================================ */
import { DIL } from './world.js';
import { MOVES } from './combat.js';
import { WEAPON_DEFS, movesKey, oneHanded } from './data/items.js';
import { isLegacy } from './sectors.js';
import { installTeams } from './squadteams.js';
import { SPECIES } from './data/species.js';

export const SQUAD = [
  { id: 'capitana', roleId: 'capitan', name: 'Arden', role: 'Capitana', icon: '🧭', color: '#f3c75e', kind: 'player_f',
    look: { hairStyle: ['Hair_Long'], hair: 0x2a1a10, skin: 0xc58c64 },
    weapon: 'spear', gear: { spear: 'lanza_hoja' }, armor: { head: 'casco_cuero', torso: 'vest', arms: 'bracers', hands: 'guantes_cuero', legs: 'pantalon_cuero', feet: 'botas_cuero' },
    hp: 520, dmg: 90, reach: 3.6, cd: 0.7, run: 6.2 },
  { id: 'guerrero', roleId: 'guerrero', name: 'Borak', role: 'Guerrero', icon: '🛡', color: '#ff8a6e', kind: 'player',
    look: { hairStyle: ['Hair_Buzzed', 'Hair_Beard'], hair: 0x3a2412, skin: 0x8a5a3c },
    weapon: 'machete', gear: { blade: 'espada_peregrino', shield: 'escudo_cometa' }, armor: { head: 'casco_brann', torso: 'alpha', arms: 'bracers', hands: 'guantes_brann', legs: 'pantalon_brann', feet: 'botas_brann' },
    hp: 1100, dmg: 140, reach: 2.9, cd: 0.55, run: 6.4 },
  { id: 'arquera', roleId: 'arquero', name: 'Lys', role: 'Arquera', icon: '🏹', color: '#7fd0ff', kind: 'player_f',
    look: { hairStyle: ['Hair_Buns'], hair: 0xd8c8a0, skin: 0xe2b896 },
    weapon: 'bow', gear: { bow: 'arco_tendon' }, armor: { head: 'casco_cuero', torso: 'peto_saco', hands: 'guantes_cuero', legs: 'pantalon_cuero', feet: 'botas_cuero' },
    hp: 420, dmg: 110, range: 30, cd: 1.0, run: 6.2 },
  { id: 'apoyo', roleId: 'explorador', name: 'Tomi', role: 'Explorador', icon: '🎒', color: '#9be07a', kind: 'player',
    look: { hairStyle: ['Hair_SimpleParted'], hair: 0x15100c, skin: 0x6e4630 },
    weapon: 'machete', gear: { blade: 'cuchillo_monte' }, armor: { head: 'helmet', torso: 'vest', hands: 'guantes_trapo', legs: 'pantalon_saco', feet: 'botas_saco' },
    hp: 480, dmg: 70, reach: 2.8, cd: 0.6, run: 6.6 },
];

/** Equipo de un miembro a partir de ids del catálogo (src/data/items.js).
    Un id desconocido se ignora (el miembro usa el aspecto por defecto). */
export function squadGear(gear = {}) {
  const ok = (id) => (id && WEAPON_DEFS[id] ? id : null);
  const bladeId = ok(gear.blade), shieldId = ok(gear.shield);
  return { bladeId, spearId: ok(gear.spear), bowId: ok(gear.bow), shieldId: shieldId && oneHanded(bladeId) ? shieldId : null };
}

const THINK = 0.3;           // s entre decisiones de cada miembro
const BRAIN = 0.5;           // s entre decisiones del cerebro
export const R = 0.32;       // radio de colisión de los miembros
/* Colisión con la capa de parkour como persona (parkour.js: 'npc'): cruzan
   vallas y piedras, sólo las plataformas los frenan. Antes usaban el contexto
   por defecto (Griever común) y se atascaban contra obstáculos que el jugador
   salta (fallo de M5B que hacía intermitente «Reagrupaos» en test-squad). */
export const PK_CTX = { who: 'npc' };
const LEAD_MAX = 20;         // la capitana no se aleja más de esto del jugador (m)
const LEAD_BACK = 34;        // más lejos: vuelve a por él
const REVIVE_S = 3;          // s para levantar a un compañero caído
const DOWN_S = 25;           // s caído antes de levantarse solo (si nadie le ayuda)
const RESCUE_CD = 8;         // s mínimos entre rescates del jugador

/* ---------------------------------------------- frases cortas */
const LINES = {
  start: ['Arden: «Seguidme. Vamos a ver qué hay más allá.»'],
  newTarget: ['Sígueme, he encontrado otro camino.', 'Por aquí. Esa zona no la hemos pisado.', 'Hay pasillos sin explorar al fondo. Vamos.', 'Cambio de rumbo: por aquí.'],
  newRegion: ['Zona nueva. Atentos.', 'Nunca habíamos llegado tan lejos.'],
  blocked: ['Este camino está cerrado. Busco otro.', 'Cerrado. Daremos la vuelta.'],
  waitPlayer: ['Te espero aquí.', 'No te quedes atrás.', '¿Vienes? Te espero.'],
  backPlayer: ['Vuelvo a por ti.', 'Te hemos perdido de vista. Vamos hacia ti.'],
  enemy: ['¡Enemigos delante!', '¡Contacto!', '¡Griever a la vista!'],
  enemyBack: ['¡Detrás de nosotros!', '¡Por la retaguardia!'],
  cover: ['¡Te cubro!', '¡Detrás de mí!', '¡No pasarán!'],
  clear: ['Despejado.', 'Zona limpia. Seguimos.', 'Ya está. Reagrupaos.'],
  regroup: ['Reagrupándonos.', 'Todos conmigo.'],
  wait: ['Esperamos aquí.', 'Posiciones. Esperamos.'],
  follow: ['Te seguimos. Tú mandas.', 'Ve delante, te cubrimos.'],
  chest: ['¡Un cofre por aquí!', 'He visto un cofre. Ábrelo tú.'],
  mat: ['Material útil aquí.', 'Hay algo que se puede arrancar.'],
  refuge: ['Refugio encontrado.', 'Aquí podremos descansar.'],
  dusk: ['Anochece. Volvemos al Área antes de que cierren las puertas.'],
  duskRefuge: ['Se hace de noche. Buscamos refugio.'],
  hold: ['Pasaremos la noche aquí. Espalda con espalda.'],
  rest: ['Descansemos. Yo hago la primera guardia.', 'Siéntate junto al fuego. Vigilamos.'],
  dawn: ['Amanece. Seguimos explorando.', 'Ya hay luz. En marcha.'],
  rescue: ['¡Arriba! Te tengo.', '¡Levántate, aún no hemos terminado!', '¡Aguanta, te curo!'],
  down: ['¡Me han dado!', '¡Caigo…!'],
  revived: ['Gracias. Sigo en pie.', 'Estoy bien. Vamos.'],
  done: ['No queda nada accesible por explorar desde aquí. Te seguimos.'],
};
export const pick = (a) => a[(Math.random() * a.length) | 0];

/* ---------------------------------------------- miembro */
export class Member {
  constructor(squad, def, i, rec = null) {
    this.squad = squad; this.def = def; this.i = i;
    this.rec = rec;                        // M6B-1: ficha del plantel (partida normal)
    this.roleId = def.roleId || def.id;
    this.id = def.id; this.name = def.name; this.ch = rec ? `${def.id}:${rec.gv || 0}` : def.id;
    // cuerpo con el formato de los compañeros del cooperativo (render3d lo dibuja igual)
    this.body = {
      x: 0, y: 0, floor: 0, dir: 0, body: 0, vx: 0, vy: 0, speedNow: 0, health: def.hp, maxHealth: def.hp,
      weapon: def.weapon, weapons: def.weapon === 'bow' ? ['bow'] : [], armor: { ...def.armor }, upgrades: {}, moving: false,
      running: false, sprinting: false, draw: 0, pitch: 0, atk: null, hitT: 0, pose: 'stand', hasBackpack: def.id === 'apoyo' || def.roleId === 'explorador', arrows: 20,
      // M6A §17: equipo del catálogo central (solo aspecto y familia de golpes;
      // el daño sigue en def.dmg, ajustado en el EXTRA). Aislado: no toca p.gear.
      ...squadGear(def.gear),
    };
    if (def.weapon === 'spear') this.body.weapons = ['spear'];
    this.down = false; this.downT = 0; this.reviveT = 0;
    this.thinkT = i * (THINK / 4); this.atkCd = 0; this.hurtCd = 0; this.sayT = 0; this.say = '';
    this.route = null; this.routeT = 0; this.routeTo = null; this.goal = null; this.speed = 0; this.target = null;
    this.stuckT = 0; this.lastX = 0; this.lastY = 0; this.aimT = 0; this.hitDone = false;
  }

  get x() { return this.body.x; }
  get y() { return this.body.y; }
  get floor() { return this.body.floor; }
  get alive() { return !this.down; }

  place(x, y, floor) { const B = this.body; B.x = x; B.y = y; B.floor = floor; this.route = null; this.lastX = x; this.lastY = y; }

  speak(text, toast = false, s = 2.6) {
    this.say = text; this.sayT = s;
    if (toast) this.squad.game.toast(`${this.def.icon ? this.def.icon + ' ' : ''}${this.name}: «${text}»`, Math.min(3, s));
  }

  /** Movimiento hacia (tx, ty): directo si hay línea de visión, si no, ruta A*. */
  moveTo(tx, ty, speed, dt, stopAt = 0.4) {
    const g = this.squad.game, w = g.world, B = this.body;
    const dToGoal = Math.hypot(tx - B.x, ty - B.y);
    if (dToGoal <= stopAt) { this.halt(dt); return true; }
    let gx = tx, gy = ty;
    this.routeT -= dt;
    // atasco: si en 1.2 s apenas avanza, se deja el atajo recto y se pide ruta
    this.stuckT += dt; this.directOffT = Math.max(0, (this.directOffT || 0) - dt);
    if (this.stuckT >= 1.2) {
      if (Math.hypot(B.x - this.lastX, B.y - this.lastY) < 0.35) {
        this.directOffT = 3;
        // atascado (hueco entre objetos, choza…): camino fino por baldosas
        // hasta el punto más lejano de la ruta a menos de 14 m; si no hay,
        // se salta el punto que no se alcanza o se pide ruta nueva
        const rt = this.route || [];
        let aim = null, rest = [];
        for (let k = rt.length - 1; k >= 0; k--) if (Math.hypot(rt[k].x - B.x, rt[k].y - B.y) < 14) { aim = rt[k]; rest = rt.slice(k + 1); break; }
        if (!aim && dToGoal < 14) aim = { x: tx, y: ty };
        const fine = aim && this._finePath(aim.x, aim.y);
        if (fine) { this.route = fine.concat(rest); this.routeT = 2.5; }
        else if (rt.length > 1) rt.shift();
        else { this.route = null; this.routeT = 0; }
      }
      this.stuckT = 0; this.lastX = B.x; this.lastY = B.y;
    }
    const far = !this.routeTo || Math.hypot(this.routeTo.x - tx, this.routeTo.y - ty) > DIL;
    if (this.routeT <= 0 || far) {
      this.routeT = 0.8 + Math.random() * 0.4;
      // atajo recto sólo si cabe el CUERPO por todo el tramo (la línea de
      // visión no ve árboles, columnas ni obstáculos, ni el radio en esquinas)
      const direct = !this.directOffT && dToGoal < 30 && w.hasLineOfSight(B.floor, B.x, B.y, tx, ty, 40) && this._bodyClear(tx, ty);
      if (direct) this.route = null;
      else {
        const nv = g.nav, o = { maxNodes: 6000, force: far || this.directOffT > 0, raw: true };
        const p = nv?.find(B.floor, B.x, B.y, tx, ty, o);
        if (p) {
          // fuera los puntos intermedios que caen DENTRO de un objeto (en el
          // Área, el centro de una celda puede ser una mesa o una tienda)
          for (let k = p.length - 2; k >= 0; k--) if (w.circleBlocked(B.floor, p[k].x, p[k].y, R)) p.splice(k, 1);
          // si el primer punto no se alcanza en recto (esquina dentro de la
          // celda), antes se pasa por el ancla de la celda en la que está
          if (p.length && !this._bodyClear(p[0].x, p[0].y)) {
            const [lx, ly] = nv.lcell(B.x, B.y), a = nv.point(B.floor, ly * nv.LW + lx);
            if (Math.hypot(a.x - B.x, a.y - B.y) > 0.3 && !w.circleBlocked(B.floor, a.x, a.y, R)) p.unshift(a);
          }
          this.route = p; this.routeTo = { x: tx, y: ty };
        } else if (o.deferred) this.routeT = 0.15;   // sin presupuesto: se reintenta pronto (se conserva la ruta)
        else if (far) { this.route = null; this.routeTo = { x: tx, y: ty }; }
      }
    }
    while (this.route && this.route.length > 1 && Math.hypot(this.route[0].x - B.x, this.route[0].y - B.y) < 1.1) this.route.shift();
    // tirar de la cuerda: salta al siguiente punto si el cuerpo cabe en recto
    if (this.route && this.route.length > 1 && this._bodyClear(this.route[1].x, this.route[1].y)) this.route.shift();
    if (this.route && this.route.length) { gx = this.route[0].x; gy = this.route[0].y; }
    this._step(gx, gy, speed, dt);
    return false;
  }

  /** Camino fino por baldosas (A* en una ventana alrededor del tramo) que
      respeta el radio del cuerpo y todo lo que bloquea (objetos del
      campamento, árboles, obstáculos). Sólo al atascarse: es caro. */
  _finePath(tx, ty) {
    const w = this.squad.game.world, B = this.body, f = B.floor;
    const sx = Math.floor(B.x), sy = Math.floor(B.y), gx = Math.floor(tx), gy = Math.floor(ty);
    const x0 = Math.min(sx, gx) - 8, y0 = Math.min(sy, gy) - 8, W = Math.max(sx, gx) + 9 - x0, H = Math.max(sy, gy) + 9 - y0;
    if (W * H > 2500) return null;
    const free = new Int8Array(W * H).fill(-1);
    const ok = (x, y) => { const i = (y - y0) * W + (x - x0); if (free[i] < 0) free[i] = w.circleBlocked(f, x + 0.5, y + 0.5, R) ? 0 : 1; return free[i] === 1; };
    const came = new Int32Array(W * H).fill(-2), cost = new Float32Array(W * H);
    const start = (sy - y0) * W + (sx - x0);
    came[start] = -1;
    const open = [[0, start]];
    let end = -1;
    while (open.length) {
      let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
      const [, cur] = open[bi]; open[bi] = open[open.length - 1]; open.pop();
      const cx = cur % W + x0, cy = ((cur / W) | 0) + y0;
      if (Math.abs(cx - gx) <= 1 && Math.abs(cy - gy) <= 1 && (cur !== start || (cx === gx && cy === gy))) { end = cur; break; }
      for (const [dx, dy, c] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < x0 || ny < y0 || nx >= x0 + W || ny >= y0 + H || !ok(nx, ny)) continue;
        if (dx && dy && (!ok(cx + dx, cy) || !ok(cx, cy + dy))) continue;   // sin cortar esquinas
        const ni = (ny - y0) * W + (nx - x0), nc = cost[cur] + c;
        if (came[ni] !== -2 && nc >= cost[ni]) continue;
        came[ni] = cur; cost[ni] = nc; open.push([nc + Math.hypot(nx - gx, ny - gy), ni]);
      }
    }
    if (end < 0) return null;
    const pts = w.circleBlocked(f, tx, ty, R) ? [] : [{ x: tx, y: ty }];   // destino dentro de un objeto: hasta la baldosa libre vecina
    for (let i = came[end] === -1 ? -1 : end; i >= 0 && i !== start; i = came[i]) pts.push({ x: i % W + x0 + 0.5, y: ((i / W) | 0) + y0 + 0.5 });
    return pts.reverse();
  }

  /** ¿Cabe el cuerpo (radio R) en todo el tramo recto hasta (tx, ty)? */
  _bodyClear(tx, ty) {
    const w = this.squad.game.world, B = this.body;
    const dx = tx - B.x, dy = ty - B.y, n = Math.ceil(Math.hypot(dx, dy) / 0.35);
    for (let k = 1; k <= n; k++) if (w.circleBlocked(B.floor, B.x + dx * k / n, B.y + dy * k / n, R)) return false;
    return true;
  }

  _step(gx, gy, speed, dt) {
    const w = this.squad.game.world, B = this.body;
    const dx = gx - B.x, dy = gy - B.y, l = Math.hypot(dx, dy);
    if (l < 0.03) { this.halt(dt); return; }
    const step = Math.min(l, speed * dt), ux = dx / l, uy = dy / l;
    const nx = B.x + ux * step, ny = B.y + uy * step, f = B.floor;
    this.detourT = Math.max(0, (this.detourT || 0) - dt);
    // deslizar por un eje sólo si ese eje lleva movimiento de verdad (con la
    // componente a 0 «deslizar» no movía nada y contaba como éxito: el
    // miembro se quedaba empujando contra el objeto para siempre)
    if (!w.circleBlocked(f, nx, ny, R)) { B.x = nx; B.y = ny; }
    else if (Math.abs(ux) > 0.25 && !w.circleBlocked(f, nx, B.y, R)) B.x = nx;
    else if (Math.abs(uy) > 0.25 && !w.circleBlocked(f, B.x, ny, R)) B.y = ny;
    else {
      // rodeo local: objetos que la ruta por celdas no ve (mesas, cajas y
      // tiendas del campamento, árboles…). Se prueban direcciones giradas y se
      // mantiene el lado elegido un momento para no dudar entre los dos.
      if (!this.detourT) this.detourSide = Math.random() < 0.5 ? 1 : -1;
      let moved = false;
      search: for (const ang of [0.5, 1.0, 1.5, 2.0]) for (const sg of [this.detourSide, -this.detourSide]) {
        const c = Math.cos(ang * sg), s = Math.sin(ang * sg), rx = ux * c - uy * s, ry = ux * s + uy * c;
        const qx = B.x + rx * step, qy = B.y + ry * step;
        if (w.circleBlocked(f, qx, qy, R)) continue;
        B.x = qx; B.y = qy; this.detourSide = sg; this.detourT = 0.8; moved = true; break search;
      }
      if (!moved) { this.route = null; this.routeT = 0; }
    }
    const k = Math.min(1, dt * 8);
    B.vx += (ux * speed - B.vx) * k; B.vy += (uy * speed - B.vy) * k;
    B.speedNow = Math.hypot(B.vx, B.vy);
    B.moving = B.speedNow > 0.15; B.running = B.speedNow > 3.2; B.sprinting = B.speedNow > 5;
    this.face(Math.atan2(uy, ux), dt);
  }

  face(a, dt) {
    const B = this.body;
    let d = a - B.dir; d = Math.atan2(Math.sin(d), Math.cos(d));
    B.dir += d * Math.min(1, dt * 10); B.body = B.dir;
  }

  halt(dt) {
    const B = this.body, k = Math.min(1, dt * 10);
    B.vx -= B.vx * k; B.vy -= B.vy * k; B.speedNow = Math.hypot(B.vx, B.vy);
    B.moving = B.speedNow > 0.15; B.running = false; B.sprinting = false;
  }

  /** Golpe cuerpo a cuerpo (con la animación de los golpes del jugador). */
  melee(gr) {
    const B = this.body, list = (B.weapon === 'machete' && B.bladeId && MOVES[movesKey(B.bladeId)]) || MOVES[B.weapon] || MOVES.fists;
    const i = (this._combo = ((this._combo || 0) + 1) % list.length);
    B.atk = { move: list[i], i, t: 0, id: (this._aid = (this._aid || 0) + 1) };
    this.atkCd = this.def.cd + list[i].wind + list[i].act;
    this.target = gr; this.hitDone = false;
  }

  hurt(n, src = null) {
    if (this.down) return;
    const B = this.body;
    if (this.squad.normal) n = this.squad._crewDamage(this, n, src);   // M6B-1: armadura y dificultad
    if (!(n > 0)) return;
    B.health = Math.max(0, B.health - n);
    B.hitT = 0.3;
    if (B.health <= 0) {
      this.down = true; this.downT = this.squad.normal ? this.squad._downTime() : DOWN_S; this.reviveT = 0; B.atk = null; B.draw = 0;
      B.moving = false; B.speedNow = 0; B.vx = 0; B.vy = 0;
      this.speak(pick(LINES.down), true);
    }
  }
}

/* ---------------------------------------------- equipo */
export class Squad {
  /** rules: 'expedicion' (modo de prueba, ventajas extraordinarias) o
      'normal' (partida normal: plantel, dificultad, equipos autónomos). */
  constructor(game, rules = 'expedicion') {
    this.game = game;
    this.rules = rules;
    this.normal = rules === 'normal';
    this.members = this.normal ? [] : SQUAD.map((d, i) => new Member(this, d, i));
    this.active = false;
    this.mode = 'explore';
    this.prevMode = 'explore';
    this.goal = null;            // destino de la capitana {x, y, floor, label, why}
    this.tabu = [];              // destinos recientes / imposibles (no repetir)
    this.regions = new Set();    // regiones pisadas
    this.visited = null;         // celdas lógicas pisadas por el equipo [floor] Uint8Array
    this.known = new Set();      // ids de puntos de interés ya anunciados
    this.brainT = 0; this.searchT = 0; this.waitT = 0; this.lostT = 0; this.rescueT = 0;
    this.engaged = false; this.clearT = 0; this.restBoost = false; this.lineT = 0;
    this.tracers = [];           // flechas de la arquera (las dibuja render3d)
    this.stats = { targets: 0, rescues: 0, kills: 0, regions: 0, blocked: 0, downs: 0 };
    if (this.normal) this._initTeams();   // M6B-1: equipos, registro y memoria propios
  }

  get leader() { return this.members[0]; }
  /** Cuerpos para el render (formato de los compañeros remotos). */
  mates() { return this.active ? this.members : []; }

  /** Empieza la expedición: el equipo aparece junto al jugador. */
  start() {
    const g = this.game, p = g.player;
    this.active = true;
    this._ensureGrid();
    const offs = [[1.6, 1.2], [-1.4, 1.4], [1.2, -1.6], [-1.6, -1.2]];
    this.members.forEach((m, i) => {
      const s = g.world.nearestFloor(p.floor, p.x + offs[i][0], p.y + offs[i][1]) || { x: p.x, y: p.y };
      m.place(s.x, s.y, p.floor);
      m.body.dir = m.body.body = Math.atan2(p.y - s.y, p.x - s.x);
    });
    this.mode = 'explore';
    this.leader.speak(pick(LINES.start).replace(/^.*«|»$/g, ''), false, 3.5);
    g.toast(`🧭 EXPEDICIÓN ASISTIDA — ${SQUAD.map((d) => `${d.icon} ${d.name}`).join(' · ')}. Síguelos: ellos abren camino.`, 5);
  }

  _ensureGrid() {
    const nav = this.game.nav;
    const N = (nav?.LW || 1) * (nav?.LH || 1);
    if (!this.visited || this.visited[0].length !== N) this.visited = [new Uint8Array(N), new Uint8Array(N)];
  }

  /* ---------------- órdenes del jugador ---------------- */
  command(cmd, team = 'all', opts = {}) {
    if (this.normal) return this.orderN(cmd, team, opts);
    const g = this.game, L = this.leader;
    switch (cmd) {
      case 'explore': case 'continue': this.mode = 'explore'; this.goal = null; L.speak('En marcha. Seguidme.', true); break;
      case 'follow': this.mode = 'follow'; L.speak(pick(LINES.follow), true); break;
      case 'wait': this.mode = 'wait'; this.waitAt = this.members.map((m) => ({ x: m.x, y: m.y })); L.speak(pick(LINES.wait), true); break;
      case 'regroup': if (this.mode !== 'regroup') this.prevMode = this.mode === 'wait' ? 'explore' : this.mode; this.mode = 'regroup'; this.regroupT = 0; L.speak(pick(LINES.regroup), true); break;
      case 'refuge': this._seekRefuge(true); break;
      case 'dest': if (this.goal) this._tabu(this.goal); this.goal = null; this.mode = 'explore'; this.searchT = 0; L.speak('Cambiamos de destino.', true); break;
      case 'rest': this._tryRest(); break;
      default: return false;
    }
    g.audio?.click?.();
    return true;
  }

  /** Etiqueta corta del estado para el HUD. */
  status() {
    if (this.normal) return this.statusN();
    const M = { explore: 'Explorando', follow: 'Te siguen', wait: 'Esperando', regroup: 'Reagrupando', refuge: 'Buscando refugio', rest: this.restBoost ? 'Descansando…' : 'En el refugio', hold: 'Aguantando la noche' };
    let s = M[this.mode] || this.mode;
    if (this.engaged) s = '⚔ Combate';
    if (this.mode === 'explore' && this.goal?.label) s += ` → ${this.goal.label}`;
    const down = this.members.filter((m) => m.down).length;
    if (down) s += ` · ${down} caído${down > 1 ? 's' : ''}`;
    return s;
  }

  /* ---------------- protección del jugador ---------------- */
  /** Llamado por damagePlayer: devuelve el daño que llega de verdad. */
  onPlayerHit(n, src) {
    if (!this.active) return n;
    if (this.normal) return this._coverPlayer(n, src);   // M6B-1: sin ventajas: el guerrero intercepta
    const p = this.game.player;
    const war = this.members[1];
    n *= 0.55;   // armadura de expedición y compañeros encima: menos daño
    if (war.alive && war.floor === p.floor && Math.hypot(war.x - p.x, war.y - p.y) < 4.5 && Math.random() < 0.4) {
      if (this.lineT <= 0) { war.speak(pick(LINES.cover), true, 1.8); this.lineT = 6; }
      this.game.audio?.clank?.();
      if (src && src.takeHit && !src.dead) src.takeHit(war.def.dmg * 0.5, war.x, war.y, this.game.world, 0.5, 1);
      return 0;
    }
    // golpe mortal con el equipo en pie: rescate (te levantan)
    if (p.health - n <= 0 && this.members.some((m) => m.alive)) {
      if (this.rescueT <= 0) { this._rescue(); return 0; }
      return Math.max(0, p.health - 1);   // aún no: te quedas a 1 de vida, no mueres
    }
    return n;
  }

  _rescue() {
    const g = this.game, p = g.player;
    const helper = this.members.filter((m) => m.alive).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    p.health = Math.max(p.health, Math.round(p.maxHealth * 0.5));
    p.graceT = Math.max(p.graceT || 0, 3);
    this.rescueT = RESCUE_CD;
    this.stats.rescues++;
    if (helper) helper.speak(pick(LINES.rescue), true, 2.4);
    // el guerrero aparta a lo que tienes encima
    for (const gr of g.grievers) {
      if (gr.dead || gr.dormant || gr.floor !== p.floor) continue;
      if (Math.hypot(gr.x - p.x, gr.y - p.y) < 6) gr.takeHit(60, p.x, p.y, g.world, 1.2, 2.2);
    }
  }

  /** La vida del jugador llegó a 0 por otra vía (caída al vacío, ácido…):
      el compañero más cercano le saca de allí y le levanta. */
  rescueFromDeath() {
    const g = this.game, p = g.player, w = g.world;
    if (p.fall || g.deathCause === 'abismo' || w.isBlocked(p.floor, Math.floor(p.x), Math.floor(p.y))) {
      const m = this.members.filter((o) => o.alive && o.floor === p.floor).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      const s = m ? w.nearestFloor(m.floor, m.x, m.y, 6) : null;
      if (s) { p.x = s.x; p.y = s.y; }
      p.fall = null; p.fallY = 0; p.vx = 0; p.vy = 0;
      g.deathCause = null;
    }
    p.health = 1;
    this._rescue();
  }

  /** Tras la derrota (barrido): todos de pie junto al jugador. */
  regroupAt(p) {
    this.members.forEach((m, i) => {
      m.down = false; m.body.health = m.body.maxHealth; m.body.atk = null; m.aimT = 0;
      const s = this._spotNear(p, i) || p;
      m.place(s.x, s.y, p.floor);
    });
    this.mode = 'explore'; this.goal = null; this.restBoost = false;
  }

  /** ¿Hay barrido total? (todos caídos): sólo entonces puede morir el jugador. */
  wiped() { return this.normal || this.members.every((m) => m.down); }

  /* ---------------- bucle ---------------- */
  update(dt) {
    if (this.normal) { this._updateN(dt); return; }
    if (!this.active) return;
    const g = this.game, p = g.player;
    this.rescueT -= dt; this.lineT -= dt;
    for (let i = this.tracers.length - 1; i >= 0; i--) if ((this.tracers[i].t -= dt) <= 0) this.tracers.splice(i, 1);
    this.brainT -= dt;
    if (this.brainT <= 0) { this.brainT = BRAIN; this._brain(); }
    const w = g.world, prevCtx = w.pkCtx;
    w.pkCtx = PK_CTX;
    try {
      for (const m of this.members) this._updateMember(m, dt, p);
      this._separate(dt);
    } finally { w.pkCtx = prevCtx; }
    if (this.mode === 'rest' && this.restBoost) this._restTick(dt);
  }

  /* ---------------- cerebro ---------------- */
  _brain() {
    const g = this.game, p = g.player, w = g.world, L = this.leader;
    this._ensureGrid();
    // celdas pisadas (equipo y jugador)
    this._markVisited(p.floor, p.x, p.y);
    for (const m of this.members) if (m.alive) this._markVisited(m.floor, m.x, m.y);
    // región nueva
    const r = w.regionAt(p.floor, p.x, p.y);
    const rk = p.floor * 1000 + r;
    if (!this.regions.has(rk)) {
      const first = this.regions.size === 0;
      this.regions.add(rk);
      this.stats.regions = this.regions.size;
      if (!first && r !== 0) { L.speak(`${pick(LINES.newRegion)} ${w.regionLabel(p.floor, p.x, p.y)}.`, true, 3); }
    }
    // enemigos cerca
    const th = this._threats();
    const was = this.engaged;
    this.engaged = th.length > 0;
    if (this.engaged && !was) {
      const t = th[0], behind = Math.cos(Math.atan2(t.y - p.y, t.x - p.x) - p.dir) < -0.4;
      const sp = this.members[t._near >= 0 ? t._near : 1];
      sp?.speak(pick(behind ? LINES.enemyBack : LINES.enemy), true, 2);
    }
    if (!this.engaged && was) { this.clearT = 1.2; }
    else if (this.clearT > 0) { this.clearT -= BRAIN; if (this.clearT <= 0) this.members[1].alive && this.members[1].speak(pick(LINES.clear), false, 2); }
    // noche
    this._nightLogic();
    // M6C (§23): la escuadra se fija en el ecosistema (cazas, cadáveres, rastros frescos, alfas)
    try { this._ecoLogic(); } catch (e) { void e; }
    // regroup terminado
    if (this.mode === 'regroup') {
      this.regroupT = (this.regroupT || 0) + BRAIN;
      const all = this.members.every((m) => m.down || (m.floor === p.floor && Math.hypot(m.x - p.x, m.y - p.y) < 6));
      if (all || this.regroupT > 25) { this.mode = this.prevMode || 'explore'; if (all) L.speak('Todos juntos. Seguimos.', false); }
    }
    // la capitana planifica
    if (this.mode === 'explore') this._plan();
    // puntos de interés cercanos (los anuncia el explorador)
    this._scanPois();
  }

  _threats() {
    const g = this.game, p = g.player, out = [];
    for (const gr of g.grievers) {
      if (gr.dead || gr.dormant || !gr.active) continue;
      if (gr.variant === 'palido' && !g.isNight && !(gr.state > 0)) continue;
      let d = gr.floor === p.floor ? Math.hypot(gr.x - p.x, gr.y - p.y) : 1e9;
      let near = -1;
      for (const m of this.members) {
        if (m.down || m.floor !== gr.floor) continue;
        const dm = Math.hypot(gr.x - m.x, gr.y - m.y);
        if (dm < d) { d = dm; near = m.i; }
      }
      if (d < 20 && (gr.state > 0 || d < 9)) { gr._near = near; gr._sd = d; out.push(gr); }
    }
    out.sort((a, b) => a._sd - b._sd);
    this.threats = out;
    return out;
  }

  _markVisited(floor, x, y) {
    const nav = this.game.nav; if (!nav || !this.visited) return;
    const LW = nav.LW, LH = nav.LH, cx = Math.floor(x / DIL), cy = Math.floor(y / DIL), V = this.visited[floor];
    for (let yy = cy - 1; yy <= cy + 1; yy++) for (let xx = cx - 1; xx <= cx + 1; xx++) if (xx >= 0 && yy >= 0 && xx < LW && yy < LH) V[yy * LW + xx] = 1;
  }

  _tabu(goal) {
    this.tabu.push({ x: goal.x, y: goal.y, floor: goal.floor, t: this.game.time });
    if (this.tabu.length > 24) this.tabu.shift();
  }

  _isTabu(floor, x, y) {
    for (const t of this.tabu) if (t.floor === floor && Math.abs(t.x - x) + Math.abs(t.y - y) < DIL * 3) return true;
    return false;
  }

  /** La capitana elige y vigila el destino. */
  _plan() {
    const g = this.game, L = this.leader;
    if (!L.alive) return;
    this.searchT -= BRAIN;
    if (this.goal) {
      const d = Math.hypot(this.goal.x - L.x, this.goal.y - L.y);
      // llegado: siguiente destino
      if (this.goal.floor !== L.floor || d < 2.5) { this._tabu(this.goal); this.goal = null; this.searchT = 0; }
      else {
        // atascada: el camino ya no existe (puerta, portón, muro movido)
        const moved = Math.hypot(L.x - (this._lx ?? L.x), L.y - (this._ly ?? L.y));
        this._lx = L.x; this._ly = L.y;
        const tryingToMove = !this._leaderWaiting && !this.engaged;
        this._stuck = tryingToMove && moved < 0.25 ? (this._stuck || 0) + BRAIN : 0;
        const noPath = this._noPathT > 2.5;
        if (this._stuck > 5 || noPath) {
          this.stats.blocked++;
          this._tabu(this.goal); this.goal = null; this.searchT = 0; this._stuck = 0; this._noPathT = 0;
          L.speak(pick(LINES.blocked), true);
        }
      }
    }
    if (!this.goal && this.searchT <= 0) {
      this.searchT = 3;
      const goal = this._findFrontier();
      if (goal) {
        this.goal = goal; this.stats.targets++;
        // el bocadillo siempre; el aviso en pantalla sólo si hay algo que contar
        const loud = !!goal.why || this.stats.targets === 2 || this.game.time - (this._lastLoud || -99) > 45;
        if (loud) this._lastLoud = this.game.time;
        L.speak(goal.why || pick(LINES.newTarget), loud && this.stats.targets > 1, 2.8);
      } else if (!this._doneSaid) {
        this._doneSaid = true; this.mode = 'follow';
        L.speak(pick(LINES.done), true, 3.5);
      }
    }
  }

  /**
   * Destino nuevo: BFS desde la capitana sobre la rejilla lógica de rutas
   * (la misma que usan los Grievers). Puntúa celdas no pisadas por el
   * equipo: más cerca mejor, con premio por lo que aún no está en el mapa,
   * por regiones nuevas y por cofres/refugios/puntos de referencia.
   */
  _findFrontier() {
    const g = this.game, nav = g.nav, w = g.world, L = this.leader, mm = g.minimap;
    if (!nav) return null;
    const LW = nav.LW, LH = nav.LH, f = L.floor, E = nav.ext, edge = E ? E.edge[f] : null;
    const sx = Math.floor(L.x / DIL), sy = Math.floor(L.y / DIL);
    if (sx < 0 || sy < 0 || sx >= LW || sy >= LH) return null;
    const N = LW * LH;
    if (!this._dist || this._dist.length !== N) this._dist = new Int32Array(N);
    const dist = this._dist; dist.fill(-1);
    const V = this.visited[f];
    const q = new Int32Array(Math.min(N, 12000));
    let qh = 0, qt = 0;
    const start = sy * LW + sx;
    dist[start] = 0; q[qt++] = start;
    // puntos de interés por celda (premio)
    const poiBonus = new Map();
    const st = g.wx?.state;
    for (const pq of w.pois || []) {
      if (pq.floor !== f) continue;
      let b = 0, why = null;
      if (pq.kind === 'chest' && !(st?.chests?.[pq.id])) { b = 22; why = 'He visto un cofre más adelante. Vamos.'; }
      else if (pq.kind === 'refuge' && !this.known.has(pq.id)) { b = 14; why = 'Por allí hay un refugio. Conviene conocerlo.'; }
      else if (pq.kind === 'landmark' && !this.known.has(pq.id)) { b = 10; why = 'Hay algo grande por allí. Vamos a verlo.'; }
      if (b) poiBonus.set(Math.floor(pq.y / DIL) * LW + Math.floor(pq.x / DIL), { b, why, x: pq.x, y: pq.y });
    }
    const regionKnown = (x, y) => this.regions.has(f * 1000 + w.regionAt(f, x, y));
    let best = null, bestS = Infinity, n = 0;
    while (qh < qt && n < 11000) {
      const cur = q[qh++]; n++;
      const d = dist[cur];
      if (d >= 3 && !V[cur]) {
        const pt = nav.point(f, cur);
        if (!this._isTabu(f, pt.x, pt.y)) {
          let s = d;
          const ix = Math.floor(pt.x), iy = Math.floor(pt.y);
          if (mm && !mm.seen[f][iy * w.W + ix]) s -= 6;
          if (!regionKnown(pt.x, pt.y)) s -= 14;
          if (d < 8) s += 12;         // tramos demasiado cortos no merecen la pena (zigzag)
          const pb = poiBonus.get(cur);
          if (pb) s -= pb.b;
          if (s < bestS) { bestS = s; best = { cur, pt, pb, d }; }
        }
      }
      if (d > 70) continue;   // radio de búsqueda (~420 m de camino)
      const cx = cur % LW, cy = (cur / LW) | 0;
      for (let k = 0; k < 4; k++) {
        const nx = cx + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = cy + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (nx < 0 || ny < 0 || nx >= LW || ny >= LH) continue;
        const ni = ny * LW + nx;
        if (dist[ni] >= 0 || !nav.passable(f, nx, ny)) continue;
        if (edge && !(k === 0 ? edge[cur] & 1 : k === 1 ? edge[ni] & 1 : k === 2 ? edge[cur] & 2 : edge[ni] & 2)) continue;
        dist[ni] = d + 1;
        if (qt < q.length) q[qt++] = ni;
      }
    }
    if (!best) return null;
    const { pt, pb } = best;
    const x = pb ? pb.x : pt.x, y = pb ? pb.y : pt.y;
    const label = w.regionLabel(f, x, y).split(' · ')[0];
    return { x, y, floor: f, label, why: pb?.why || null, cells: best.d };
  }

  _scanPois() {
    const g = this.game, w = g.world, p = g.player, sup = this.members[3];
    if (!sup.alive) return;
    const st = g.wx?.state;
    for (const q of w.pois || []) {
      if (q.floor !== p.floor || this.known.has(q.id)) continue;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d > 16) continue;
      if (!w.hasLineOfSight(q.floor, sup.x, sup.y, q.x, q.y, 18) && !w.hasLineOfSight(q.floor, p.x, p.y, q.x, q.y, 18)) continue;
      if (q.kind === 'chest' && !st?.chests?.[q.id]) { this.known.add(q.id); sup.speak(pick(LINES.chest), true); this.sideTo = { x: q.x, y: q.y, t: 8 }; break; }
      if (q.kind === 'mat' && !g.wx?.isMatTaken?.(q)) { this.known.add(q.id); sup.speak(pick(LINES.mat), false); this.sideTo = { x: q.x, y: q.y, t: 6 }; break; }
      if (q.kind === 'refuge') { this.known.add(q.id); sup.speak(pick(LINES.refuge), true); break; }
      if (q.kind === 'landmark') this.known.add(q.id);
    }
  }

  /* ---------------- noche y refugio ---------------- */
  _inMaze(f, x, y) {
    const r = this.game.world.regionAt(f, x, y);
    return f === 0 && isLegacy(r) && r !== 0;
  }

  _atRefuge() {
    const g = this.game, p = g.player, w = g.world;
    if (p.floor === 0 && w.regionAt(0, p.x, p.y) === 0) return 'area';
    return g.wx?.refugeAt?.(p.floor, p.x, p.y, 1) ? 'refuge' : null;
  }

  /** M6C (§23): comentan lo que pasa alrededor y lo que han leído en el suelo. Sin spam: una frase por cosa. */
  _ecoLogic() {
    const g = this.game, E = g.eco, p = g.player; if (!E || this.engaged) return;
    const seen = this._ecoSeen || (this._ecoSeen = new Set());
    if ((this._ecoT || 0) > g.time) return;
    const alive = this.members.filter((m) => m.alive && m !== this.leader);
    const who = alive[0] || this.leader; if (!who) return;
    const near = (o, r) => o.floor === p.floor && Math.hypot(o.x - p.x, o.y - p.y) < r;
    const name = (sp) => (SPECIES[sp]?.name || 'bicho').toLowerCase();
    let line = null;
    for (const o of g.grievers) {
      if (o.dead || o.parked || o.dormant || !o.spec || !near(o, 26)) continue;
      if (o.alpha && !seen.has('a' + o.cid)) { seen.add('a' + o.cid); line = `Eso es un alfa: ${name(o.spec)} «${o.alpha.name}». Mejor rodearlo… o ir a por él todos a la vez.`; break; }
      if (o.foe?.isEco && o.foe.mode === 'hunt' && !seen.has('h' + o.cid)) { seen.add('h' + o.cid); line = `Mira: el ${name(o.spec)} está cazando. Dejadlo, no va a por nosotros.`; break; }
    }
    if (!line) for (const c of E.carcasses || []) {
      if (!near(c, 16) || seen.has('c' + c.id)) continue;
      seen.add('c' + c.id); line = c.looted ? 'Restos ya despiezados. Aquí no queda nada.' : `Un ${name(c.spec)} muerto. Algo lo ha cazado… y puede volver a por él.`; break;
    }
    if (!line) for (const sg of E.liveSigns?.() || []) {
      if (!sg.spec || sg.k === 'huesos' || !near(sg, 5) || g.time - sg.t > 60) continue;
      const key = 's' + sg.spec + Math.round(sg.x / 20) + Math.round(sg.y / 20);
      if (seen.has(key)) continue;
      seen.add(key); line = sg.k === 'sangre' ? `Sangre fresca: un ${name(sg.spec)} herido anda cerca.` : `Huellas frescas de ${name(sg.spec)}. Atentos.`; break;
    }
    if (line) { who.speak(line, true, 3); this._ecoT = g.time + 25; }
  }

  _nightLogic() {
    const g = this.game, p = g.player, L = this.leader;
    const dusk = !g.isNight && g.warnStage >= 1;
    if ((dusk || g.isNight) && (this.mode === 'explore' || this.mode === 'follow')) {
      if (this._atRefuge()) { this._enterRest(); return; }
      if (!this._duskT || g.time - this._duskT > 40) { this._duskT = g.time; this._seekRefuge(false); }
    }
    if (this.mode === 'refuge' && this._atRefuge() && this.goal && Math.hypot(this.goal.x - p.x, this.goal.y - p.y) < 7) this._enterRest();
    if ((this.mode === 'rest' || this.mode === 'hold' || this.mode === 'refuge') && !g.isNight && g.warnStage === 0 && this._wasNight) {
      this.mode = 'explore'; this.goal = null; this.restBoost = false; this.searchT = 0;
      L.speak(pick(LINES.dawn), true, 3);
    }
    this._wasNight = g.isNight;
  }

  _seekRefuge(asked) {
    const g = this.game, p = g.player, L = this.leader, w = g.world;
    if (this._atRefuge()) { this._enterRest(); return; }
    // en la Región 1 de día: al Área. En la expansión: el refugio conocido más cercano por camino.
    let best = null, bl = Infinity;
    const cands = [];
    if (p.floor === 0 && g.camp?.fire) cands.push({ x: g.camp.fire.x + 2, y: g.camp.fire.y + 2, label: 'El Área', area: true });
    for (const q of w.pois || []) if (q.kind === 'refuge' && q.floor === p.floor) cands.push({ x: q.x, y: q.y, label: 'refugio', id: q.id });
    for (const c of cands) {
      if (Math.hypot(c.x - p.x, c.y - p.y) > 400) continue;
      const L2 = g.nav?.pathLen(p.floor, p.x, p.y, c.x, c.y, 9000) ?? Infinity;
      if (L2 < bl) { bl = L2; best = c; }
    }
    if (best && bl < 520) {
      this.mode = 'refuge';
      this.goal = { x: best.x, y: best.y, floor: p.floor, label: best.label };
      L.speak(best.area && !g.isNight ? pick(LINES.dusk) : asked ? `Vamos al ${best.label} más cercano.` : pick(LINES.duskRefuge), true, 3.2);
    } else {
      this.mode = 'hold';
      this.holdAt = { x: p.x, y: p.y };
      L.speak(pick(LINES.hold), true, 3.2);
    }
  }

  _enterRest() {
    if (this.mode === 'rest') return;
    this.mode = 'rest'; this.goal = null;
    this.restAt = { x: this.game.player.x, y: this.game.player.y };
    this.leader.speak(pick(LINES.rest), true, 3);
  }

  /** Descansar: sólo en un refugio (o el Área), de noche y sin amenazas cerca. */
  _tryRest() {
    const g = this.game;
    if (!this._atRefuge()) { g.toast('🔥 Sólo se descansa en un refugio o en El Área.', 2.4); return; }
    if (this.threats?.length) { g.toast('⚠ No puedes descansar con enemigos cerca.', 2.4); return; }
    if (this.mode !== 'rest') this._enterRest();
    if (!g.isNight && g.warnStage < 1) { g.toast('☀ Aún es de día: el equipo prefiere aprovechar la luz.', 2.6); return; }
    this.restBoost = !this.restBoost;
    g.toast(this.restBoost ? '💤 Descansáis junto al fuego. El equipo hace guardia (la noche pasa más deprisa).' : '⏸ Dejáis de descansar.', 3);
  }

  _restTick(dt) {
    const g = this.game, p = g.player;
    if (this._threats().length || !this._atRefuge() || p.moving || p.atk) {
      this.restBoost = false;
      this.members[1].speak('¡Arriba! Algo se acerca.', true);
      return;
    }
    // la noche pasa 6 veces más rápido (sólo el reloj del día; la IA sigue a su ritmo)
    g.updateCycle(dt * 5);
    p.health = Math.min(p.maxHealth, p.health + 4 * dt);
    p.stamina = Math.min(p.maxStamina, (p.stamina || 0) + 10 * dt);
    if (!g.isNight && g.warnStage === 0) this.restBoost = false;
  }

  /* ---------------- cada miembro ---------------- */
  _updateMember(m, dt, p) {
    const g = this.game, w = g.world, B = m.body;
    m.atkCd -= dt; m.hurtCd -= dt; m.sayT -= dt;
    B.hitT = Math.max(0, (B.hitT || 0) - dt);
    // golpe en curso (animación y daño en el momento del impacto)
    if (B.atk) {
      B.atk.t += dt;
      const mv = B.atk.move;
      if (!m.hitDone && B.atk.t >= mv.wind) {
        m.hitDone = true;
        const t = m.target;
        if (t && !t.dead && t.active && Math.hypot(t.x - B.x, t.y - B.y) < (m.def.reach || 3) + 0.8) this._damage(m, t, m.def.dmg * (mv.stagger > 0.6 ? 1.5 : 1));
      }
      if (B.atk.t > mv.wind + mv.act + mv.rec) B.atk = null;
    }
    if (m.down) { this._downTick(m, dt, p); return; }
    // regeneración fuera de combate
    if (!this.engaged) B.health = Math.min(B.maxHealth, B.health + B.maxHealth * 0.03 * dt);

    // otro piso o muy lejos y fuera de la vista: se reúne con el jugador
    const dP = B.floor === p.floor ? Math.hypot(B.x - p.x, B.y - p.y) : 1e9;
    if ((B.floor !== p.floor && (m._offT = (m._offT || 0) + dt) > 1.5) || (dP > 70 && !g.renderer?._npcSeen?.(B.x, B.y))) {
      const s = this._spotNear(p, m.i);
      if (s) { m.place(s.x, s.y, p.floor); m._offT = 0; }
    } else if (B.floor === p.floor) m._offT = 0;

    m.thinkT -= dt;
    if (m.thinkT <= 0) { m.thinkT = THINK; this._think(m, p); }

    // ejecutar la decisión
    const G = m.goal;
    if (B.atk) { m.halt(dt); if (m.target) m.face(Math.atan2(m.target.y - B.y, m.target.x - B.x), dt); }
    else if (m.def.weapon === 'bow' && m.aimT > 0) this._aim(m, dt);
    else if (G) {
      const arrived = m.moveTo(G.x, G.y, G.speed, dt, G.stop ?? 0.6);
      if (m === this.leader && this.goal && G === m._leadGoal) {
        if (!m.route && !w.hasLineOfSight(B.floor, B.x, B.y, G.x, G.y, 40)) this._noPathT = (this._noPathT || 0) + dt; else this._noPathT = 0;
      }
      if (arrived && G.face != null) m.face(G.face, dt);
    } else m.halt(dt);
    B.pose = this.mode === 'rest' && !this.engaged && !B.moving && m.i !== 1 ? 'sit' : 'stand';
  }

  _spotNear(p, i) {
    const w = this.game.world;
    const a = p.dir + Math.PI + (i - 1.5) * 0.7;
    for (const r of [2.5, 1.8, 1.2]) {
      const s = w.nearestFloor(p.floor, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 6);
      if (s && !w.circleBlocked(p.floor, s.x, s.y, R)) return s;
    }
    return w.nearestFloor(p.floor, p.x, p.y, 6);
  }

  _downTick(m, dt, p) {
    const B = m.body;
    B.health = 0; m.halt(dt);
    m.downT -= dt;
    // un compañero o el jugador al lado lo levantan
    const helper = this.members.find((o) => o !== m && o.alive && o.floor === B.floor && Math.hypot(o.x - B.x, o.y - B.y) < 1.8);
    const byPlayer = p.floor === B.floor && Math.hypot(p.x - B.x, p.y - B.y) < 1.8;
    if (helper || byPlayer) m.reviveT += dt; else m.reviveT = Math.max(0, m.reviveT - dt);
    if (m.reviveT >= REVIVE_S || m.downT <= 0) {
      m.down = false; B.health = B.maxHealth * 0.6; m.reviveT = 0;
      m.speak(pick(LINES.revived), true);
    }
  }

  /** Decisión de cada miembro (cada 0,3 s). */
  _think(m, p) {
    const g = this.game, w = g.world, B = m.body, role = m.def.id;
    const th = this.threats || [];
    const dP = Math.hypot(B.x - p.x, B.y - p.y);
    const pRun = p.running || (p.speedNow || 0) > 3.4;
    const catchUp = (base) => (dP > 12 ? m.def.run : dP > 6 || pRun ? Math.max(base, 4.6) : base);

    // caído cerca: el explorador (o el más cercano) va a levantarlo
    const fallen = this.members.find((o) => o.down && o.floor === B.floor);
    if (fallen && fallen !== m && (role === 'apoyo' || (!this.members[3].alive && role === 'capitana'))) {
      if (!th.some((t) => t._sd < 4)) { m.goal = { x: fallen.x, y: fallen.y, speed: m.def.run, stop: 1.2 }; return; }
    }

    // combate: cada uno a lo suyo
    if (th.length) {
      const tgt = this._pickTarget(m, th, p);
      if (tgt) {
        const d = Math.hypot(tgt.x - B.x, tgt.y - B.y);
        if (role === 'arquera') {
          const los = w.hasLineOfSight(B.floor, B.x, B.y, tgt.x, tgt.y, m.def.range);
          if (los && d < m.def.range && d > 2.5) { m.target = tgt; if (m.aimT <= 0 && m.atkCd <= 0) { m.aimT = 0.55; g.audio?.bowDraw?.(); } m.goal = null; return; }
          // muy cerca: se aparta hacia el jugador; sin línea de tiro: se recoloca
          m.goal = d <= 2.5 ? { x: p.x + (p.x - tgt.x) * 0.4, y: p.y + (p.y - tgt.y) * 0.4, speed: 5, stop: 0.8 } : { x: tgt.x, y: tgt.y, speed: 4.6, stop: Math.min(18, m.def.range - 4) };
          return;
        }
        const reach = m.def.reach || 2.8;
        if (d < reach && m.atkCd <= 0 && !B.atk) { m.melee(tgt); m.goal = null; return; }
        m.goal = { x: tgt.x, y: tgt.y, speed: m.def.run, stop: reach * 0.75 };
        return;
      }
    }
    m.target = null;

    // sin combate: según el modo
    const L = this.leader;
    switch (this.mode) {
      case 'wait': { const s = this.waitAt?.[m.i]; m.goal = s ? { x: s.x, y: s.y, speed: 3, stop: 0.6 } : null; return; }
      case 'regroup': m.goal = { x: p.x, y: p.y, speed: m.def.run, stop: 2.2 + m.i * 0.5 }; return;
      case 'rest': case 'hold': {
        const c = this.mode === 'rest' && this._atRefuge() === 'area' && g.camp?.fire ? g.camp.fire : (this.mode === 'hold' ? this.holdAt : this.restAt) || p;
        const a = (m.i / 4) * Math.PI * 2 + 0.4, r = this.mode === 'hold' ? 2.2 : 2.6;
        const s = w.nearestFloor(p.floor, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, 5) || p;
        if (Math.hypot(p.x - c.x, p.y - c.y) > 14) { m.goal = { x: p.x, y: p.y, speed: catchUp(3.6), stop: 2.5 }; return; }
        m.goal = { x: s.x, y: s.y, speed: 3, stop: 0.5, face: Math.atan2(c.y - s.y, c.x - s.x) + (m.i === 1 ? Math.PI : 0) };
        return;
      }
    }
    if (m === L && (this.mode === 'explore' || this.mode === 'refuge') && this.goal) { this._lead(m, p, dP); return; }
    // seguidores (o modo «te seguimos»)
    if (role === 'guerrero') { m.goal = { x: p.x, y: p.y, speed: catchUp(3.6), stop: 2.2 }; return; }
    if (role === 'arquera') { m.goal = { x: p.x, y: p.y, speed: catchUp(3.4), stop: 4.2 }; return; }
    if (role === 'apoyo') {
      if (this.sideTo && (this.sideTo.t -= THINK) > 0 && Math.hypot(this.sideTo.x - p.x, this.sideTo.y - p.y) < 20) { m.goal = { x: this.sideTo.x, y: this.sideTo.y, speed: 4.6, stop: 1.4 }; return; }
      this.sideTo = null;
      m.goal = { x: p.x, y: p.y, speed: catchUp(3.6), stop: 3.2 };
      return;
    }
    // capitana sin destino: junto al jugador, un poco por delante
    m.goal = { x: p.x + Math.cos(p.dir) * 2, y: p.y + Math.sin(p.dir) * 2, speed: catchUp(3.6), stop: 2.4 };
  }

  /** La capitana abre camino sin dejar atrás al jugador. */
  _lead(m, p, dP) {
    const g = this.game, w = g.world, B = m.body, G = this.goal;
    const see = dP < 40 && w.hasLineOfSight(B.floor, B.x, B.y, p.x, p.y, 40);
    this.lostT = see ? 0 : this.lostT + THINK;
    this._leaderWaiting = false;
    if (dP > LEAD_BACK || this.lostT > 9) {
      if (!this._backSaid) { this._backSaid = true; m.speak(pick(LINES.backPlayer), true); }
      m.goal = { x: p.x, y: p.y, speed: m.def.run, stop: 3 };
      this._leaderWaiting = true;
      return;
    }
    this._backSaid = false;
    if (dP > LEAD_MAX) {
      this.waitT += THINK;
      if (this.waitT > 2.5 && !this._waitSaid) { this._waitSaid = true; m.speak(pick(LINES.waitPlayer), false); }
      m.goal = { x: B.x, y: B.y, speed: 0, stop: 5, face: Math.atan2(p.y - B.y, p.x - B.x) };
      this._leaderWaiting = true;
      return;
    }
    this.waitT = 0; this._waitSaid = false;
    // ritmo según lo cerca que vaya el jugador
    const speed = dP < 6 ? (p.running ? 5.6 : 4.2) : dP < 12 ? 3.4 : 2.2;
    m._leadGoal = m._leadGoal && m._leadGoal.x === G.x && m._leadGoal.y === G.y ? m._leadGoal : { x: G.x, y: G.y, stop: 1.5 };
    m._leadGoal.speed = speed;
    m.goal = m._leadGoal;
  }

  _pickTarget(m, th, p) {
    const role = m.def.id;
    let best = null, bs = Infinity;
    for (const t of th) {
      if (t.floor !== m.floor || t.dead) continue;
      const dm = Math.hypot(t.x - m.x, t.y - m.y), dp = Math.hypot(t.x - p.x, t.y - p.y);
      // el guerrero va a lo que está más cerca del jugador; los demás, a lo suyo
      const s = role === 'guerrero' ? dp * 1.5 + dm * 0.5 : role === 'arquera' ? dp + dm * 0.3 : dm + dp * 0.5;
      if (s < bs) { bs = s; best = t; }
    }
    // no persiguen lejos del jugador
    if (best && Math.hypot(best.x - p.x, best.y - p.y) > 26) return null;
    return best;
  }

  _aim(m, dt) {
    const g = this.game, B = m.body, t = m.target;
    m.halt(dt);
    if (!t || t.dead || !t.active) { m.aimT = 0; B.draw = 0; return; }
    m.face(Math.atan2(t.y - B.y, t.x - B.x), dt);
    m.aimT -= dt;
    B.draw = Math.min(1, B.draw + dt / 0.5);
    if (m.aimT <= 0) {
      B.draw = 0; m.atkCd = m.def.cd;
      g.audio?.bowShot?.(1);
      if (g.world.hasLineOfSight(B.floor, B.x, B.y, t.x, t.y, m.def.range + 2)) {
        this._damage(m, t, m.def.dmg);
        this.tracers.push({ x0: B.x, y0: B.y, x1: t.x, y1: t.y, floor: B.floor, t: 0.22 });
        g.audio?.arrowFlesh?.(t.x, t.y);
      }
    }
  }

  _damage(m, t, dmg) {
    if (this.normal) return this._damageN(m, t, dmg);
    const g = this.game, w = g.world;
    const killed = t.takeHit(dmg, m.x, m.y, w, 0.45, 0.9);
    g.audio?.hit?.(dmg > 100, t.x, t.y);
    g.combat?.splatter?.(t.x, t.y, 1.2, m.x, m.y, killed ? 18 : 6);
    if (killed) {
      g.kills++; this.stats.kills++;
      g.audio?.gdie?.();
      g.onKill?.(t);
    }
    return killed;
  }

  /** Golpes que reciben los miembros y separación entre cuerpos. */
  _separate(dt) {
    const g = this.game, p = g.player, ms = this.members;
    for (let i = 0; i < ms.length; i++) {
      const a = ms[i]; if (a.down) continue;
      const A = a.body;
      // reciben golpes de lo que tienen pegado y ataca
      if (a.hurtCd <= 0) {
        for (const gr of this.threats || []) {
          if (gr.dead || gr.floor !== A.floor) continue;
          if (gr.variant === 'palido' && !g.isNight) continue;
          const d = Math.hypot(gr.x - A.x, gr.y - A.y);
          if (d < 1.6 && gr.atk) { a.hurtCd = 1.1; a.hurt((gr.elite ? 30 : gr.variant === 'bruto' ? 22 : 12) * (g.isNight ? 1.2 : 1)); break; }
        }
      }
      // separación suave (no se apilan ni te tapan)
      const push = (ox, oy, rr) => {
        const dx = A.x - ox, dy = A.y - oy, d = Math.hypot(dx, dy);
        if (d > 0.001 && d < rr) {
          const k = (rr - d) * Math.min(1, dt * 6), nx = A.x + (dx / d) * k, ny = A.y + (dy / d) * k;
          if (!g.world.circleBlocked(A.floor, nx, ny, R)) { A.x = nx; A.y = ny; }
        }
      };
      if (A.floor === p.floor) push(p.x, p.y, 1.0);
      for (let j = 0; j < ms.length; j++) if (j !== i && ms[j].floor === A.floor) push(ms[j].x, ms[j].y, 0.9);
    }
  }

  /* ---------------- guardado (sólo en el guardado de la expedición) ---------------- */
  save() {
    if (this.normal) return this.saveN();
    const rle = (a) => { let out = [], v = 0, n = 0; for (let i = 0; i < a.length; i++) { if (a[i] === v) n++; else { out.push(n); v = a[i]; n = 1; } } out.push(n); return out.join('.'); };
    return {
      v: 1, mode: this.mode === 'regroup' ? this.prevMode || 'explore' : this.mode,
      goal: this.goal ? { x: this.goal.x, y: this.goal.y, floor: this.goal.floor, label: this.goal.label } : null,
      regions: [...this.regions], known: [...this.known].slice(-400), stats: this.stats,
      tabu: this.tabu.map((t) => [t.x, t.y, t.floor]),
      m: this.members.map((m) => ({ x: +m.x.toFixed(2), y: +m.y.toFixed(2), f: m.floor, hp: Math.round(m.body.health), d: m.down ? 1 : 0 })),
      vis: this.visited ? [rle(this.visited[0]), rle(this.visited[1])] : null,
    };
  }

  load(d) {
    if (this.normal) { this.loadN(d); return; }
    if (!d || typeof d !== 'object') return;
    this.active = true;
    this._ensureGrid();
    const unrle = (s, a) => { if (typeof s !== 'string') return; let v = 0, i = 0; for (const t of s.split('.')) { const n = +t || 0; if (v) a.fill(1, i, Math.min(a.length, i + n)); i += n; v ^= 1; } };
    if (Array.isArray(d.vis)) { unrle(d.vis[0], this.visited[0]); unrle(d.vis[1], this.visited[1]); }
    const okMode = ['explore', 'follow', 'wait', 'refuge', 'rest', 'hold'];
    this.mode = okMode.includes(d.mode) ? d.mode : 'explore';
    if (this.mode === 'wait' || this.mode === 'refuge') this.mode = 'explore';
    this.goal = d.goal && Number.isFinite(d.goal.x) ? { ...d.goal } : null;
    this.regions = new Set(Array.isArray(d.regions) ? d.regions : []);
    this.known = new Set(Array.isArray(d.known) ? d.known : []);
    if (d.stats) Object.assign(this.stats, d.stats);
    this.tabu = Array.isArray(d.tabu) ? d.tabu.map(([x, y, floor]) => ({ x, y, floor, t: 0 })) : [];
    const p = this.game.player, w = this.game.world, prevCtx = w.pkCtx;
    w.pkCtx = PK_CTX;   // mismo contexto de colisión que al moverse
    try { (d.m || []).forEach((s, i) => {
      const m = this.members[i]; if (!m || !s) return;
      const ok = Number.isFinite(s.x) && Number.isFinite(s.y) && !w.circleBlocked(s.f | 0, s.x, s.y, R);
      const at = ok ? s : this._spotNear(p, i) || p;
      m.place(at.x, at.y, ok ? s.f | 0 : p.floor);
      m.body.health = Math.max(1, Math.min(m.body.maxHealth, s.hp || m.body.maxHealth));
      m.down = false;
    }); } finally { w.pkCtx = prevCtx; }
  }
}

// M6B-1: equipos, órdenes y reglas de la partida normal (misma clase)
installTeams(Squad);

/* ---------------------------------------------- guardado propio
   Una sola expedición, con su propia clave. Nunca toca las 3 ranuras
   individuales, el cooperativo, el cementerio de Pesadilla ni la
   clasificación: lo que se gana aquí se queda aquí. */
export const LS_EXP = 'mazerunner.expedicion.v1';

export function loadExpedition() {
  try { const s = localStorage.getItem(LS_EXP); const d = s ? JSON.parse(s) : null; return d && d.seed != null && d.player ? d : null; } catch { return null; }
}

export function writeExpedition(data) {
  try { localStorage.setItem(LS_EXP, JSON.stringify(data)); return true; } catch { return false; }
}

export function clearExpedition() { try { localStorage.removeItem(LS_EXP); } catch { /* ignorar */ } }
