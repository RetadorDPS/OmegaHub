import * as T from '../vendor/three.module.js';
import { build } from './obra.js';
import { human, enemyView, equipClass, weapon } from './actors.js';
import { game, dist, turn } from './game.js';
import { ground, clamp } from './plan.js';
import { medidor } from './medidor.js';
import { ui, tone } from './ui.js';

const { sin, cos, PI } = Math;
const intro = document.querySelector('#intro'),
  hud = document.querySelector('#hud');
const qa = new URLSearchParams(location.search).has('qa08');
async function start() {
  const r = new T.WebGLRenderer({ canvas: document.querySelector('#world'), antialias: true, alpha: false });
  const s = new T.Scene(),
    c = new T.PerspectiveCamera(43, innerWidth / innerHeight, 0.065, 60);
  const stats = medidor(r.domElement);
  let profileIndex = 1,
    hz = 30,
    range = 18;
  function resize() {
    stats.reset();
    c.aspect = innerWidth / innerHeight;
    c.fov = c.aspect < 0.86 ? 52 : 43;
    c.updateProjectionMatrix();
    r.setPixelRatio(Math.min(devicePixelRatio, [1.15, 1.65, 2.1][profileIndex]));
    r.setSize(innerWidth, innerHeight);
  }
  function profile(next) {
    if (next) profileIndex = (profileIndex + 1) % 3;
    hz = profileIndex === 2 ? 60 : 30;
    range = [16, 19, 22][profileIndex];
    resize();
    return ['Ahorro · 30', 'Equilibrado · 30', 'Alto · 60'][profileIndex];
  }
  addEventListener('resize', resize);
  const [b, v] = await Promise.all([build(s), human()]);
  const g = game(tone, () => panel.toggle()),
    { p, enemies, input } = g;
  const panel = ui(g, b.env, profile, stats);
  const light = new T.PointLight(0xffaf68, 7, 6),
    sun = new T.DirectionalLight(0xffce96, 1.2);
  sun.position.set(-2, 4, -3);
  s.add(v.obj, light, sun, new T.HemisphereLight(0xcfdbee, 0x855b41, 0.85));
  const reticle = new T.RingGeometry(0.939, 1, 55),
    disc = new T.CircleGeometry(1, 48);
  function overlay(geo, color, opacity) {
    const m = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({ transparent: true, opacity, color, depthWrite: false, side: T.DoubleSide }),
    );
    m.rotation.x = -PI / 2;
    m.visible = false;
    s.add(m);
    return m;
  }
  for (const e of enemies) {
    e.ring = overlay(reticle, 0xff842f, 0.92);
    e.disc = overlay(disc, 0xb63411, 0.29);
    if (e.type === 'nhal' || e.type === 'urd') {
      e.call = new Audio('art05/sonidos/' + e.type + '.ogg');
      e.call.preload = 'none';
      e.call.volume = 0.48;
    }
    e.shade = overlay(disc, 0x0b0604, 0.59);
  }
  const fx = new T.Mesh(
    new T.RingGeometry(0.89, 1, 32, 1, -1.15, 2.3),
    new T.MeshBasicMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false }),
  );
  const ray = new T.Mesh(new T.CylinderGeometry(0.036, 0.012, 1, 6), fx.material);
  s.add(fx, ray);
  // Solo se solicita el GLB al aproximarse a su sala. Las siete vistas tienen un único dueño hasta salir.
  function load(e) {
    if (!e.pending)
      e.pending = enemyView(e.type, b.env.mat)
        .then((view) => {
          e.v = view;
          view.obj.visible = false;
          s.add(view.obj);
        })
        .catch((err) => {
          console.error(err);
          intro.hidden = false;
          intro.lastElementChild.textContent = 'Error de carga · Toca para reintentar';
          intro.onclick = () => location.reload();
          throw err;
        });
    return e.pending;
  }
  function actor(e, t, dt) {
    const d = dist(e, p),
      dead = e.hp <= 0 ? clamp((t - e.death) / 0.74) : 0;
    if (d < 15.5 && (e.type !== 'urd' || p.gate)) load(e);
    e.ring.visible = e.disc.visible = e.shade.visible = false;
    if (!e.v) return;
    const { obj, pose, update, tick, flash } = e.v;
    obj.visible = d < Math.min(range - 1, 14) && dead < 1 && g.sees(p, e);
    if (!obj.visible) return;
    const w = e.warn,
      k = w ? clamp(1 - (w.end - t) / w.wind) : 0;
    if (!update) {
      e.shade.visible = true;
      e.shade.position.set(e.x, e.y + 0.02, e.z);
      e.shade.scale.set(e.r * 1.14, e.r, 1);
    }
    if (w) {
      if (e.call && !w.called) {
        w.called = true;
        e.call.play().catch(() => {});
      }
      e.ring.visible = e.disc.visible = true;
      e.ring.position.set(w.x, ground(w.x, w.z) + 0.037, w.z);
      e.disc.position.copy(e.ring.position);
      e.ring.scale.setScalar(w.size);
      e.disc.scale.setScalar(w.size * k);
      e.disc.material.opacity = w.hit ? 0.54 : 0.09 + 0.27 * k;
    }
    if (pose) pose(e, t, c);
    else {
      obj.position.set(e.x, e.y, e.z);
      obj.rotation.y = e.angle;
      if (update) {
        flash.setRGB(e.hitT * 0.79, e.hitT * 0.26, 0);
        update(e, t, e.speedNow * dt, w && !w.hit ? k : 0, w?.hit ? 1 : 0, dead, flash, d, dt);
        obj.position.y += e.y;
      } else {
        tick(
          t,
          w ? 3 : e.speedNow ? 2 : 0,
          w ? { phase: w.hit ? 'strike' : 'wind', progress: w.hit ? (t - w.end) / 0.37 : k } : null,
        );
        obj.rotation.x = e.hitT * 0.5;
      }
    }
    if (dead) {
      obj.position.y -= dead ** 2 * 1.4;
      if (!update) obj.rotation.x = -dead * 1.45;
    }
  }
  let yaw = input.yaw,
    x = p.x,
    z = p.z,
    y = 0,
    zoom = 1,
    remaining = qa ? 0 : 1.75;
  function draw(dt = 1 / 60, snap = false) {
    const k = snap || Math.hypot(p.x - x, p.z - z) > 4 ? 1 : 1 - Math.exp(-dt * 15);
    yaw = turn(yaw, input.yaw, k);
    x += (p.x - x) * k;
    z += (p.z - z) * k;
    y += (ground(p.x, p.z) + 0.46 * (p.y - ground(p.x, p.z)) - y) * k;
    zoom += (input.zoom - zoom) * k;
    const u = (remaining / 1.75) ** 2;
    const dist = (10.6 + u * 5.7) * zoom,
      a = 0.61 + 0.42 * u;
    const dx = sin(yaw),
      dz = cos(yaw),
      ahead = 2.58 * zoom;
    c.position.set(x + dx * dist * cos(a), y + dist * sin(a), z + dz * dist * cos(a));
    c.lookAt(x - dx * ahead, y + 0.18, z - dz * ahead);
    b.update(p, g.t, yaw, range, dt);
    light.position.copy(b.env.u.torch.value);
    light.intensity = 8 * b.env.u.flick.value;
    v.pose(p, g.t, c);
    for (const e of enemies) actor(e, g.t, dt);
    fx.visible = ray.visible = false;
    const f = g.fx;
    if (f && g.t - f.t < 0.22) {
      const l = (g.t - f.t) / 0.22;
      fx.material.color.setHex(f.magic ? 0x68efff : f.skill ? 0xffbe5a : 0xffe6b2);
      fx.material.opacity = 0.84 * (1 - l);
      if (f.shot) {
        ray.visible = true;
        ray.position.set(f.x + sin(f.angle) * l * f.len, f.y, f.z + cos(f.angle) * l * f.len);
        ray.rotation.set(PI / 2, f.angle, 0, 'YXZ');
        ray.scale.set(1, f.len * 0.25, 1);
      } else {
        fx.visible = true;
        fx.position.set(f.x, f.y - l * 0.31, f.z);
        fx.rotation.set(-PI / 2, f.angle - PI / 2, 0.67 - l, 'YXZ');
        fx.scale.setScalar(Math.min(f.len, 2.3) * (0.72 + 0.28 * l));
      }
    }
    panel.update();
    r.render(s, c);
  }
  function advance(seconds) {
    for (let n = Math.ceil(seconds * 60), i = 0; i < n; i++) g.step(seconds / n);
    draw(seconds);
  }
  function ready() {
    remaining = 0;
    intro.hidden = true;
    hud.hidden = false;
  }
  intro.lastElementChild.textContent = 'Toca para omitir';
  intro.onclick = ready;
  draw(0.01, true);
  performance.mark('umbria-lista');
  if (qa) {
    ready();
    window.lab = {
      p,
      r,
      s,
      c,
      g,
      b,
      v,
      load,
      draw,
      advance,
      weapon,
      equipClass,
      async at(x, z, yaw = 0, scale = 1) {
        Object.assign(p, { x, z, y: ground(x, z), angle: yaw + PI });
        Object.assign(input, { yaw, zoom: scale });
        await Promise.all(enemies.filter((e) => dist(p, e) < 15).map(load));
        draw(0.016, true);
      },
    };
    return;
  }
  let last = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    if (document.hidden || panel.kit.open) {
      last = now;
      return;
    }
    if (now - last < 1000 / hz - 0.9) return;
    if (!remaining) stats.frame(now - last);
    const dt = Math.min(0.12, (now - last) * 0.001);
    last = now;
    if (remaining > 0) {
      remaining = Math.max(0, remaining - dt);
      if (!remaining) ready();
      draw(dt);
    } else advance(dt);
  }
  requestAnimationFrame(loop);
}
start().catch((e) => {
  console.error(e);
  intro.lastElementChild.innerHTML = '<a href="index.html">No se pudo abrir Umbría · Volver al menú</a>';
});
