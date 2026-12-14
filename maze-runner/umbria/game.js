import { floor, ground, props, chests, inside, line, clamp, stepable } from './plan.js';
import { weapon } from './actors.js';
import { MOVES, DODGE } from '../src/combat.js';
import { movesKey } from '../src/data/items.js';

const { sin, cos, hypot, PI } = Math;
export const dist = (a, b) => hypot(a.x - b.x, a.z - b.z);
const face = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
export const turn = (a, b, k) => a + Math.atan2(sin(b - a), cos(b - a)) * k;
const unit = (x, z) => ({
  x,
  z,
  y: ground(x, z),
  angle: 0,
  speedNow: 0,
  armor: {},
  health: 100,
  stamina: 100,
  hitT: 0,
});
// Los ataques se anuncian sobre el suelo. El centro queda fijado al empezar el gesto.
const den = [
  ['lobo', 'Lobo del umbral', 1, -16, 75, 0.48, 2.77, 14, 2, 0.61, 219],
  ['forajido', 'Saqueador', -15, -16, 107, 0.43, 1.96, 15, 2.13, 0.66, 141],
  ['jabali', 'Verraco', 15, -15, 111, 0.61, 1.74, 21, 2.38, 0.83, 96],
  ['alacrán', 'Alacrán de basalto', 9.4, 2, 70, 0.49, 2.09, 12, 1.86, 0.48, 622],
  ['viuda', 'Viuda del coro', -15, -28.3, 124, 0.55, 1.31, 17, 7, 1.05, 387],
  ['nhal', 'Nhal · La raíz hambrienta', 15, -30, 243, 0.95, 1.72, 24, 3.4, 1.13, 75],
  ['urd', 'Urd · Custodio del bronce', 0, -44, 461, 1.19, 1.62, 28, 3.92, 1.21, 48],
];
function start() {
  const p = {
    ...unit(0, 0),
    angle: PI,
    role: 'Viajero',
    mana: 100,
    potions: 2,
    opened: new Set(),
    shieldId: null,
    gate: false,
    secret: false,
    key: false,
    won: false,
    done: false,
    roll: 0,
    skill: 0,
    bonus: 0,
    grace: 0,
  };
  weapon(p, 'daga_hueso');
  return p;
}
export function game(tone, open) {
  const p = start();
  const enemies = den.map(([type, name, x, z, hp, r, speed, power, reach, wind, note]) => {
    const e = {
      ...unit(x, z),
      type,
      name,
      r,
      speed,
      power,
      reach,
      wind,
      note,
      hp,
      max: hp,
      cool: 0.6,
      n: 0,
      home: { x, z },
    };
    if (type === 'forajido') {
      weapon(e, 'hacha_barbada');
      e.armor = { head: 'casco_hueso', torso: 'peto_cazador' };
    }
    return e;
  });
  let msg = '',
    until = 0,
    t = 0,
    seq = 0,
    focus = null,
    fx = null;
  const input = { x: 0, z: 0, attack: false, yaw: 0.08 };
  const note = (s, seconds = 2.4) => {
    msg = s;
    until = t + seconds;
  };
  const sees = (a, b, solid = false) => line(a.x, a.z, b.x, b.z, p.gate, p.secret, solid, a.y, b.y);
  const pass = (o) =>
    (o[0] === 'sello' && p.gate && t > p.unlock) || (o[0] === 'tapiz' && p.secret && t > p.slide);
  function support(x, z) {
    const o = props.find((o) => stepable(o[0]) && inside(o, x, z, 0.285));
    return ground(x, z) + (o ? o[5] : 0);
  }
  function legal(a, x, z) {
    const r = a.r || 0.284;
    for (const i of [-r, r]) for (const j of [-r, r]) if (!floor(x + i, z + j)) return false;
    for (const o of props) {
      if (!inside(o, x, z, r) || pass(o)) continue;
      if (
        a === p &&
        ((o[0] === 'bajo' && p.crouch) || (stepable(o[0]) && a.y >= ground(x, z) + o[5] - 0.055))
      )
        continue;
      return false;
    }
    for (const e of enemies) if (a !== e && e.hp > 0 && hypot(e.x - x, e.z - z) < e.r + r) return false;
    return a === p || hypot(p.x - x, p.z - z) >= r + 0.39;
  }
  function move(a, dx, dz, dt) {
    const { x, z } = a;
    if (legal(a, x + dx, z)) a.x += dx;
    if (legal(a, a.x, z + dz)) a.z += dz;
    a.speedNow = dist({ x, z }, a) / dt;
  }
  const close = (x, z, r = 2) => hypot(x - p.x, z - p.z) < r;
  function context() {
    if (close(3.65, 5.34, 2.65)) return 'Armería';
    for (const [x, z, id] of chests) if (close(x, z) && !p.opened.has(x) && sees(p, { x, z })) return id;
    if (!p.gate && close(0, -22.85, 2.55)) return p.key ? 'Usar llave' : 'Examinar sello';
    if (!p.secret && close(-23.55, -17, 1.91)) return 'Apartar tapiz';
    if (p.crouch) return 'Levantarse';
    if (close(-21.1, -17, 2.55)) return 'Agacharse';
    if (
      props.some(
        (o) => ['trepa', 'terraza', 'tocón'].includes(o[0]) && inside(o, p.x, p.z, 1.08) && o[5] > p.y + 0.15,
      )
    )
      return 'Trepar';
    return 'Saltar';
  }
  function interact() {
    if (p.mv || p.dodge || p.atk) return;
    const c = context();
    if (c === 'Armería') {
      p.health = p.mana = 100;
      p.potions = Math.max(2, p.potions);
      open();
      return;
    }
    if (c === 'Usar llave') {
      p.gate = true;
      p.unlock = t + 0.77;
      tone(53, 1.8);
      note('El bronce se alza · salta el anillo de Urd');
      return;
    }
    if (c === 'Examinar sello') {
      note('Busca la llave en la cripta del oeste');
      return;
    }
    if (c === 'Apartar tapiz') {
      p.secret = true;
      p.slide = t + 0.86;
      tone(86, 0.65);
      return;
    }
    if (c === 'Agacharse' || c === 'Levantarse') {
      if (p.crouch && props.some((o) => o[0] === 'bajo' && inside(o, p.x, p.z, 0.31))) return;
      p.crouch = !p.crouch;
      return;
    }
    if (c === 'Trepar') {
      const o = props.find(
        (o) => ['trepa', 'terraza', 'tocón'].includes(o[0]) && inside(o, p.x, p.z, 1.08) && o[5] > p.y + 0.15,
      );
      const z = o[2] + Math.sign(p.z - o[2]) * (o[4] / 2 - 0.38),
        x = clamp(p.x, o[1] - o[3] / 2 + 0.34, o[1] + o[3] / 2 - 0.34);
      if (enemies.some((e) => e.hp > 0 && hypot(e.x - x, e.z - z) < e.r + 0.35)) return;
      p.angle = face(p, { x, z });
      p.mv = { st: 'mantle', t: 0, dur: 0.71, x, z, h: o[5], a: p.x, b: p.z, y: p.y };
      return;
    }
    if (c === 'Saltar') {
      p.mv = { st: 'air', t: 0, jumped: true };
      p.vz = 5.1;
      return;
    }
    const [x] = chests.find((a) => a[2] === c);
    p.opened.add(x);
    if (c === 'Llave de bronce') p.key = true;
    else if (c === 'Resina áurea') p.bonus += 10;
    else if (c === 'Vial de luna') {
      p.bonus += 6;
      p.potions += 2;
    } else p.potions += 2;
    note(
      c +
        (p.key && c === 'Llave de bronce'
          ? ' · vuelve al cruce'
          : c === 'Resina áurea'
            ? ' · +10 daño'
            : c === 'Vial de luna'
              ? ' · +6 daño y 2 tónicos'
              : ' · +2 tónicos'),
    );
    tone(722, 0.62);
  }
  function target(limit) {
    let q = null,
      best = Infinity;
    for (const e of enemies) {
      const d = dist(e, p) - e.r;
      if (e.v && e.hp > 0 && d <= limit && d < best && sees(p, e, true)) {
        best = d;
        q = e;
      }
    }
    return q;
  }
  function wound(e, amount) {
    e.hp = Math.max(0, e.hp - amount);
    e.hitT = 0.24;
    if (!e.hp) {
      e.death = t;
      e.warn = null;
      tone(e.note, 0.6);
      if (e.type === 'urd') {
        p.won = true;
        p.shieldId = null;
        weapon(p, 'aguja_alba');
        note('Urd ha caído  ·  Aguja del Alba equipada', 4);
        tone(528, 1.4);
      } else if (e.type === 'nhal') {
        p.bonus += 9;
        note('Raíz de Nhal  ·  +9 daño permanente en esta incursión');
      } else {
        p.potions++;
        note(e.name + '  ·  +1 tónico', 1.45);
      }
    }
  }
  function attack(skill = false) {
    if (p.atk || p.dodge || p.cool > 0 || p.mv || p.crouch || (skill && p.skill > 0)) return;
    const m = (MOVES[movesKey(p.id)] || MOVES.machete)[0];
    const move = p.ranged ? { ...m, wind: p.magic ? 0.32 : 0.44, act: 0.12, rec: 0.23 } : m;
    const cost = skill ? 23 : Math.min(11, move.cost || 7);
    if (p.magic ? p.mana < cost : p.stamina < cost) return;
    if (p.magic) p.mana -= cost;
    else p.stamina -= cost;
    if (skill) p.skill = 4;
    const e = target(p.reach + 0.56);
    if (e) p.angle = face(p, e);
    p.atk = { move, t: 0, id: ++seq, skill, weapon: p.weapon };
  }
  function strike(a) {
    const reach = p.reach + (a.skill && !p.ranged ? 0.72 : 0),
      e = target(reach);
    if (e) p.angle = face(p, e);
    fx = {
      t,
      x: p.x,
      z: p.z,
      y: p.y + 1.05,
      angle: p.angle,
      len: e ? dist(p, e) : Math.min(2, reach),
      magic: p.magic,
      shot: p.ranged,
      skill: a.skill,
    };
    tone(p.magic ? 654 : p.ranged ? 396 : e ? 162 : 91, 0.17);
    if (!e) return;
    const dmg = (p.damage + p.bonus) * (a.skill ? 1.82 : 1);
    if (a.skill && p.magic) e.cool = Math.max(e.cool, 1.42);
    if (a.skill)
      for (const f of enemies) {
        if (
          f !== e &&
          f.hp &&
          f.v &&
          dist(e, f) < (p.magic ? 3.5 : 3) &&
          (p.ranged || dist(p, f) < reach + f.r) &&
          sees(e, f, true) &&
          sees(p, f, true)
        )
          wound(f, dmg * 0.72);
      }
    wound(e, dmg);
  }
  function action(k) {
    if (k === 'use') interact();
    if (k === 'attack') attack();
    if (k === 'skill') attack(true);
    if (k === 'drink' && p.potions && p.health < 100) {
      p.potions--;
      p.health = Math.min(100, p.health + 48);
      tone(512, 0.36);
    }
    if (k === 'dodge' && !p.dodge && !p.mv && !p.crouch && !p.roll && p.stamina >= DODGE.cost) {
      const a = p.speedNow ? Math.atan2(input.x, input.z) : p.angle + PI;
      p.stamina -= DODGE.cost;
      p.roll = DODGE.cd;
      p.dodge = { dx: sin(a), dy: cos(a), t: 0, dur: DODGE.dur };
      p.atk = null;
      p.draw = 0;
    }
  }
  function travel(dt) {
    for (const k of ['roll', 'skill', 'hitT', 'grace', 'cool']) p[k] = Math.max(0, p[k] - dt);
    if (!p.atk && !p.dodge) p.stamina = Math.min(100, p.stamina + 22 * dt);
    p.mana = Math.min(100, p.mana + 12 * dt);
    if (input.attack) attack();
    const a = p.atk;
    if (a) {
      a.t += dt;
      const m = a.move;
      if (p.bowId) p.draw = a.t < m.wind ? a.t / m.wind : 0;
      if (!a.sent && a.t >= m.wind) {
        a.sent = true;
        strike(a);
      }
      if (a.t > m.wind + m.act + m.rec) p.atk = null;
    }
    const m = p.mv;
    if (m) m.t += dt;
    if (m?.st === 'mantle') {
      const f = clamp(m.t / m.dur),
        k = clamp((f - 0.52) / 0.48);
      p.x = m.a + (m.x - m.a) * k;
      p.z = m.b + (m.z - m.b) * k;
      p.y = m.y + (m.h - m.y) * Math.sin((Math.min(1, f * 1.89) * PI) / 2);
      p.speedNow = 0;
      if (f === 1) p.mv = null;
      return;
    }
    let x = input.x,
      z = input.z,
      v = p.crouch ? 1.73 : a ? 1.46 : 4.24;
    if (p.dodge) {
      x = p.dodge.dx;
      z = p.dodge.dy;
      v = DODGE.speed * 0.67;
      if ((p.dodge.t += dt) > DODGE.dur) p.dodge = null;
    } else if (!a && hypot(x, z) > 0.05) p.angle = turn(p.angle, Math.atan2(x, z), 1 - Math.exp(-dt * 19));
    move(p, x * dt * v, z * dt * v, dt);
    if (p.speedNow > 0.01) p.moveRel = p.angle - Math.atan2(x, z);
    const h = support(p.x, p.z);
    if (m || p.y > h + 0.085) {
      if (!m) {
        p.mv = { st: 'air', jumped: false, t: 0 };
        p.vz = 0;
      }
      p.y += p.vz * dt;
      p.vz -= 15 * dt;
      if (p.y <= h && p.vz < 0) {
        p.mv = null;
        p.y = h;
        p.vz = 0;
        tone(111, 0.09);
      }
    } else p.y = h;
  }
  function fight(e, dt) {
    const d = dist(e, p),
      boss = e.type === 'urd',
      mini = e.type === 'nhal',
      caster = e.type === 'viuda';
    e.speedNow = 0;
    if (!e.hp || d > 15) {
      e.warn = null;
      return;
    }
    e.cool = Math.max(0, e.cool - dt);
    e.hitT = Math.max(0, e.hitT - dt);
    const w = e.warn;
    if (w && !sees(e, p, true)) {
      e.warn = null;
      e.cool = 0.55;
      return;
    }
    if (e.atk && (e.atk.t += dt) > 0.58) e.atk = null;
    if (w) {
      if (t < w.end) return;
      if (!w.hit) {
        w.hit = true;
        tone(e.note * 0.62, 0.34);
        if (e.type === 'forajido') e.atk = { move: MOVES.machete[0], t: 0, id: ++seq };
        const evade =
          (p.dodge && p.dodge.t < DODGE.iframes) || p.grace > 0 || (w.quake && p.y > ground(p.x, p.z) + 0.49);
        if (!evade && dist(p, w) <= w.size && sees(e, p, true)) {
          const reduction =
            Object.values(p.armor).filter(Boolean).length * 0.046 + (p.shieldId && !p.ranged ? 0.17 : 0);
          p.health -= Math.round(e.power * (1 - reduction));
          p.hitT = 0.35;
          p.grace = 0.48;
          if (p.health <= 0) {
            Object.assign(p, {
              x: 0,
              z: 6,
              y: 0,
              health: 100,
              potions: Math.max(p.potions, 2),
              angle: PI,
              mv: null,
              dodge: null,
              atk: null,
              draw: 0,
              crouch: false,
              grace: 2,
            });
            for (const f of enemies) {
              f.warn = null;
              Object.assign(f, f.home);
              f.y = ground(f.x, f.z);
            }
            note('De vuelta en el refugio · conservas tus hallazgos');
            input.yaw = 0;
          }
        }
      }
      if (t > w.end + 0.37) {
        e.warn = null;
        e.cool = boss ? 0.57 : 0.83;
      }
      return;
    }
    if (!e.v || d > (boss ? 13 : mini ? 9 : 8) || !sees(e, p, true)) return;
    e.angle = turn(e.angle, face(e, p), 1 - Math.exp(-dt * 12));
    const rage = boss && e.hp < e.max * 0.5;
    if (d < e.reach && e.cool === 0) {
      const quake = (boss || mini) && e.n++ % 2 === 0;
      const size = quake
        ? e.reach + 0.32
        : boss
          ? 2.08
          : mini
            ? 1.81
            : caster
              ? 1.48
              : e.type === 'alacrán'
                ? 0.91
                : 1.28;
      const wind = e.wind * (rage ? 0.69 : 1);
      e.warn = { x: quake ? e.x : p.x, z: quake ? e.z : p.z, size, wind, quake, end: t + wind };
      tone(e.note, 0.47);
    } else if (d > e.reach * 0.71) {
      const charge = (e.type === 'jabali' && d < 5) || (e.type === 'lobo' && d < 3.6);
      const v = e.speed * (charge ? 1.74 : rage ? 1.32 : 1);
      move(e, ((p.x - e.x) / d) * v * dt, ((p.z - e.z) / d) * v * dt, dt);
      e.y = ground(e.x, e.z);
    }
  }
  function step(dt) {
    t += dt;
    travel(dt);
    for (const e of enemies) fight(e, dt);
    focus = target(10);
    if (p.won && !p.done && close(0, 7, 4)) {
      p.done = true;
      note('Umbría  ·  Expedición completada', 5);
      tone(660, 2);
    }
  }
  const goal = () =>
    p.done
      ? 'Expedición completada'
      : p.won
        ? 'Regresa al refugio del sur.'
        : p.gate
          ? 'Derrota a Urd en la basílica.'
          : p.key
            ? 'Abre el sello al norte del cruce.'
            : p.z < -9
              ? 'Busca la llave en la cripta del oeste.'
              : 'Encuentra la llave y regresa al refugio.';
  return {
    p,
    enemies,
    input,
    step,
    action,
    context,
    goal,
    note,
    sees,
    get msg() {
      return t < until ? msg : '';
    },
    get t() {
      return t;
    },
    get focus() {
      return focus;
    },
    get fx() {
      return fx;
    },
  };
}
