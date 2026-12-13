import * as T from '../vendor/three.module.js';
import { warrior, native, sword } from './actors.js';
import { basin, lighting, haze } from './basin.js';
import { Duel } from './duel.js';
import { monitor } from './metrics.js';
import { MOVES } from '../src/combat.js';
const $ = (s) => document.querySelector(s),
  el = (s) => $('#' + s),
  canvas = $('canvas'),
  params = new URLSearchParams(location.search);
const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const metrics = monitor(renderer),
  camera = new T.PerspectiveCamera(51, 1, 0.016, 115),
  look = new T.Vector3(),
  v = new T.Vector3();
const { sin, cos, PI } = Math,
  clamp = T.MathUtils.clamp;
let q = params.has('q') ? Math.floor(clamp(+params.get('q') || 0, 0, 2)) : innerWidth < 960 ? 0 : 1,
  view = Math.floor(clamp(+params.get('view') || 0, 0, 10)),
  day = params.has('day'),
  old = view > 0 && params.has('old'),
  helmet = !params.has('sinCasco'),
  running = false;
let scene,
  disposeLight,
  stage,
  hero,
  models = [],
  fx,
  subject,
  t = 0,
  yaw = 0,
  pitch = 0.108,
  zoom = 1,
  mode = 0;
const views = [
  'Recorrido',
  'Rostro',
  'Guerrero',
  'Cabello',
  'Armadura',
  'Espada',
  'Criatura',
  'Jefe',
  'Vegetación',
  'Arquitectura',
  'Juego',
];
const captions = [
  '',
  'Ilan del Junco',
  'El custodio',
  'Peinado y barba',
  'Arnés del estuario',
  'Velaria',
  'Sierpe de ribera',
  'Oruvia, madre de la esclusa',
  'La ribera',
  'Acueducto',
  'La esclusa de nácar',
];
el('view').replaceChildren(...views.slice(1).map((a) => new Option(a)));
let ctx;
function sound(type) {
  if (!ctx) return;
  const hz = { hit: 268, swing: 177, rise: 73, warn: 143, wave: 86 }[type],
    a = ctx.createOscillator(),
    gain = ctx.createGain(),
    now = ctx.currentTime,
    d = type === 'rise' ? 1.9 : 0.33;
  a.type = type === 'hit' ? 'triangle' : 'sine';
  a.frequency.setValueAtTime(hz, now);
  a.frequency.exponentialRampToValueAtTime(type === 'warn' ? 283 : 39, now + d);
  gain.gain.setValueAtTime(0.122, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + d);
  a.connect(gain);
  gain.connect(ctx.destination);
  a.start();
  a.stop(now + d);
}
const duel = new Duel(sound);
function shadow(r) {
  const m = new T.Mesh(
    new T.PlaneGeometry(2.51 * r, 1.44 * r),
    new T.MeshBasicMaterial({ map: haze(), color: 0x100b09, transparent: true, opacity: 0.83, depthWrite: false }),
  );
  m.rotation.x = -PI / 2;
  scene.add(m);
  return m;
}
function effects() {
  const group = new T.Group();
  for (let i = 0; i < 2; i++) {
    const m = new T.MeshBasicMaterial({
      color: 0xff8126,
      transparent: true,
      depthWrite: false,
      opacity: i ? 0.98 : 0.15,
      side: T.DoubleSide,
    });
    const ring = new T.Mesh(i ? new T.RingGeometry(0.955, 1, 80) : new T.CircleGeometry(1, 80), m);
    ring.rotation.x = -PI / 2;
    group.add(ring);
  }
  const fragments = new T.Group();
  for (let j = 0; j < 20; j++) {
    const a = new T.Mesh(
      new T.OctahedronGeometry(0.034),
      new T.MeshBasicMaterial({ color: j % 2 ? 0xffde81 : 0xb1ffff }),
    );
    fragments.add(a);
  }
  scene.add(group, fragments);
  return { group, fragments, shades: [shadow(0.86), shadow(1.37), shadow(3.2)] };
}
function free(s) {
  const items = new Set();
  s.traverse((o) => {
    if (o.isInstancedMesh) items.add(o);
    if (o.skeleton) items.add(o.skeleton);
    if (o.geometry) items.add(o.geometry);
    if (o.material)
      for (let m of [].concat(o.material)) {
        for (const v of Object.values(m)) if (v?.isTexture) items.add(v);
        items.add(m);
      }
  });
  for (let a of items) a.dispose();
  s.clear();
}
function resize() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, [1, 1.35, 2][q]));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
window.onresize = resize;
async function study(id, before) {
  const s = { style: 2, quality: q };
  if (id === 5) {
    const obj = before ? (await import('../visual-lab/forge.js')).forge(0) : await sword(q);
    if (before) obj.rotation.set(PI / 2, 0, -0.87, 'ZXY');
    else obj.rotation.z = -0.87;
    obj.position.sub(new T.Box3().setFromObject(obj).getCenter(new T.Vector3()));
    return { obj };
  }
  if (id === 6 || id === 7) {
    if (before) {
      const { animal, boss } = await import('../visual-lab/wild.js');
      return id === 6 ? animal(0, s) : boss(0, s);
    }
    return native(q, id === 7);
  }
  return before ? (await import('../visual-lab/people.js')).human(0, s) : warrior(q, helmet);
}
function illuminate() {
  disposeLight?.();
  disposeLight = lighting(scene, renderer, q, day, view > 0 && view < 8);
  el('sun').textContent = day ? 'Atardecer' : 'Luz diurna';
}
async function build(id = view, before = old, quality = q, light = day) {
  if (running === false && scene) return;
  const start = performance.now();
  running = false;
  q = quality;
  old = before;
  view = id;
  day = light;
  zoom = 1;
  pitch = 0.1;
  yaw = 0;
  mode = 0;
  el('loading').hidden = false;
  if (scene) {
    disposeLight?.();
    disposeLight = null;
    free(scene);
  }
  scene = new T.Scene();
  resize();
  el('quality').selectedIndex = q;
  document.body.classList.toggle('exam', !!view);
  el('exam').hidden = !view;
  el('view').selectedIndex = view - 1;
  el('pose').selectedIndex = 0;
  el('pose').hidden = [5, 8, 9, 10].includes(id);
  for (let [i, o] of Array.from(el('pose').options).entries())
    o.disabled = (id === 6 && i > 3) || (id === 7 && ![0, 3].includes(i));
  const equipped = helmet && !old;
  el('helm').hidden = old || ![1, 2, 3, 4, 10].includes(id);
  el('helm').textContent = helmet ? 'Quitar casco' : 'Poner casco';
  el('view').options[0].text = equipped ? 'Yelmo' : views[1];
  el('view').options[2].text = equipped ? 'Perfil' : views[3];
  const title = equipped && [1, 3].includes(view) ? 'Yelmo de Pleamar' : captions[view];
  el('caption').textContent = old ? 'Visual Lab 02 · ' + views[view] : title;
  el('old').textContent = old ? 'Ver Élite 03' : 'Ver Lab 02';
  el('inspect').textContent = view ? 'Volver' : 'Examinar';
  t = 0;
  stage = null;
  subject = null;
  hero = null;
  models = [];
  fx = null;
  if (id === 0 || id >= 8) {
    stage = before
      ? await (await import('../visual-lab/land.js')).land(2, { quality: q, style: 2 })
      : await basin(q);
    scene.add(stage.obj);
    if (!id || id === 10) {
      hero = await study(2, before);
      scene.add(hero.obj);
      if (!id) {
        models = await Promise.all([native(q), native(q, true)]);
        for (const a of models) scene.add(a.obj);
        fx = effects();
      } else {
        hero.obj.position.z = 8;
        hero.obj.rotation.y = PI;
      }
    }
  } else {
    subject = await study(id, before);
    scene.add(subject.obj);
    if (id === 7 && !before) {
      const witness = await warrior(0, helmet);
      witness.obj.position.set(-3.32, 0, 1.32);
      witness.obj.rotation.y = 2.2;
      scene.add(witness.obj);
      for (let i = 0; i < 9; i++) witness.tick(i * 0.05, {});
    }
    if ([2, 6, 7].includes(id)) {
      const r = id === 7 ? 5.4 : id === 6 ? 2.16 : 1.55;
      const plinth = new T.Mesh(
        new T.CylinderGeometry(r, r + 0.06, 0.14, 80),
        new T.MeshStandardMaterial({ color: 0x303b3c, metalness: 0.28, roughness: 0.43 }),
      );
      plinth.position.y = -0.074;
      plinth.receiveShadow = true;
      scene.add(plinth);
      shadow(r * 0.69).position.y = 0.001;
    }
    subject.obj.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
  }
  illuminate();
  for (let n = 0; n < 10; n++) {
    t = n * 0.04;
    sample(0.04);
  }
  running = true;
  if (!window.hold) draw(0);
  el('loading').hidden = true;
  metrics.reset();
  window.loadMs = performance.now() - start;
}
function load(...opts) {
  return build(...opts).catch((e) => {
    el('message').textContent = 'Error de carga · ' + e.message;
    console.error(e);
    throw e;
  });
}
function sample(dt) {
  let u = t % 2.1;
  const a = {
    speed: mode === 1 ? 1.56 : mode === 2 ? 4.7 : 0,
    guard: mode === 4,
    duck: mode === 6,
    atk: mode === 3 && u < 0.72 ? { id: 1, t: u * 0.64, move: MOVES.espada[0] } : null,
    jump: mode === 5 && u < 0.8 ? u : null,
    dodge: mode === 7 && u < 0.56 ? { t: u, dur: 0.56, dx: 0, dy: 1 } : null,
    hurt: mode === 8 ? Math.max(0, 0.35 - u * 0.53) : 0,
  };
  if (subject) {
    if (old) subject.tick?.(t, [0, 1, 2, 8, 9, 3, 4, 10, 11][mode], dt);
    else if (view === 6 || view === 7)
      subject.tick(
        t,
        a.speed,
        dt,
        mode === 3 && u < 0.72 ? u / 0.72 : 0,
        mode === 3 && u >= 0.72 ? Math.max(0, 1 - (u - 0.72) * 3) : 0,
      );
    else {
      subject.tick?.(t, a);
      subject.obj.position.y = a.jump != null ? u * (3.74 - u * 4.68) : 0;
    }
  }
  if (hero) old ? hero.tick(t, 0) : hero.tick(t, view ? {} : duel.p);
}
const keys = new Set(),
  stick = { x: 0, z: 0 },
  toggles = { run: false, duck: false, guard: false };
function input() {
  const x = stick.x + keys.has('KeyD') - keys.has('KeyA'),
    z = stick.z + keys.has('KeyS') - keys.has('KeyW');
  return {
    x: x * cos(yaw) + z * sin(yaw),
    z: z * cos(yaw) - x * sin(yaw),
    run: toggles.run || keys.has('ShiftLeft'),
    guard: toggles.guard || keys.has('KeyQ'),
    duck: toggles.duck || keys.has('KeyC'),
  };
}
function play(dt) {
  let p = duel.p,
    m = duel.target;
  let left = dt;
  const control = input();
  while (left > 0) {
    const step = Math.min(left, 1 / 60);
    duel.update(step, control);
    left -= step;
  }
  m = duel.target;
  hero.obj.position.set(p.x, p.z, p.y);
  hero.obj.rotation.y = PI / 2 - p.body;
  fx.shades[0].position.set(p.x, 0.014, p.y);
  models.forEach(({ obj, tick }, i) => {
    let e = duel.enemies[i],
      rise = i && duel.index === 0 ? 1 : i ? duel.intro / 2.36 : 0;
    obj.visible = rise < 1 && e.death < 1;
    obj.position.set(e.x, -(rise ** 2) * 6 - e.death ** 2 * 0.72, e.y);
    obj.rotation.y = e.facing;
    fx.shades[i + 1].visible = obj.visible;
    fx.shades[i + 1].position.set(e.x, 0.016, e.y);
    if (obj.visible) tick(t, e.speed, dt, e.wind, e.hit, e.death, e.hurt * 4);
  });
  const ring = fx.group,
    mark = m.mark;
  ring.visible = !!mark;
  if (mark) {
    ring.position.set(mark.x, 0.034, mark.y);
    ring.scale.setScalar(mark.radius);
    ring.children[0].material.opacity = 0.13 + 0.33 * m.wind;
    ring.children[1].material.color.set(mark.low ? 0x92fffe : 0xff772c);
  }
  const sparks = fx.fragments,
    hit = duel.sparks;
  sparks.visible = !!hit;
  if (hit) {
    sparks.position.set(hit.x, hit.z, hit.y);
    sparks.children.forEach((v, i) => {
      const a = 0.3 - hit.t;
      v.position.set(cos(i * 2.39) * 2 * a, a * (3 + sin(i * 3) * 2 - 9 * a), sin(i * 2.39) * a * 2);
      v.scale.setScalar(hit.t * 4);
    });
  }
  el('life').value = p.health;
  el('energy').value = p.stamina;
  el('enemy').value = m.health / m.max;
  el('target').textContent = m.boss ? 'Oruvia · Madre de la esclusa' : 'Sierpe de ribera';
  el('tip').textContent =
    duel.final ||
    (duel.intro
      ? 'La concha despierta'
      : mark?.low
        ? 'Salta la onda azul'
        : mark
          ? 'Sal del círculo o cúbrete'
          : duel.t < 3.4
            ? 'Avanza por la calzada'
            : '');
}
function shot() {
  const portrait = camera.aspect < 0.82;
  let d = 4.31,
    az = yaw,
    elev = pitch;
  camera.fov = view && view < 8 ? 36 : portrait ? 61 : 52;
  if (!view || view === 10) {
    const pos = hero.obj.position;
    look.set(pos.x, 1.37, pos.z);
    if (!view && duel.index === 1 && !duel.final) {
      let dist = Math.hypot(pos.x, pos.z + 10.65);
      d += Math.min(1.31, Math.max(0, 8 - dist) * 0.35);
      look.y += Math.min(0.63, Math.max(0, (10 - dist) * 0.12));
      if (duel.intro > 0) {
        const f = sin((PI * duel.intro) / 2.36);
        look.y += f * 1.35;
        d -= f * 0.68;
      }
    }
  } else if (view >= 8) {
    look.set(view === 8 ? 3.9 : 0, view === 8 ? 0.77 : 4.84, view === 8 ? 4.37 : -4.8);
    d = view === 8 ? 3.43 : 14.88;
    az += view === 8 ? -0.37 : 0.067;
    elev = view === 8 ? 0.19 + pitch : pitch - 0.243;
  } else {
    const face = view === 1 || view === 3;
    if (face) {
      subject.obj.updateMatrixWorld(true);
      subject.head.getWorldPosition(look);
      look.y += helmet && !old ? 0.059 : view === 3 ? 0.081 : 0.051;
      d = helmet && !old ? 0.704 : view === 3 ? 0.58 : 0.647;
      az += view === 3 ? 1.09 : 0.39;
      elev += view === 3 ? 0.17 : -0.134;
    } else {
      const [y, dist, angle] = {
        2: [1, 3.54, 0.34],
        4: helmet && !old ? [1.337, 1.55, -0.44] : [1.311, 1.36, -0.44],
        5: [0, 2.65, 0],
        6: [0.74, 4.76, 0.94],
        7: [3.32, 12.54, 0.26],
      }[view];
      look.set(0, y, 0);
      d = dist;
      az += angle;
      if (mode === 5 && view === 2) {
        look.y += 0.36;
        d += 1.2;
      }
    }
    if (portrait) d *= Math.max(1.19, (view === 2 ? 0.62 : 1.08) / camera.aspect);
  }
  d *= zoom;
  v.set(sin(az) * cos(elev), sin(elev), cos(az) * cos(elev));
  camera.position.copy(look).addScaledVector(v, d);
  if (!view) {
    camera.position.x = clamp(camera.position.x, -3.91, 3.91);
    camera.position.y = Math.max(0.56, camera.position.y);
  }
  camera.lookAt(look);
  camera.updateProjectionMatrix();
}
function step(dt) {
  if (!running) return;
  t += dt;
  if (!view) play(dt);
  sample(dt);
  stage?.tick(t);
  shot();
}
function draw(dt) {
  if (running) {
    step(dt);
    renderer.render(scene, camera);
  }
}
function change(...args) {
  if (running) return load(...args);
}
el('view').onchange = (e) => change(e.target.selectedIndex + 1, old);
el('pose').onchange = (e) => {
  mode = e.target.selectedIndex;
};
el('quality').onchange = (e) => change(view, old, e.target.selectedIndex);
el('inspect').onclick = () => change(view ? 0 : 1, false);
el('old').onclick = () => change(view, !old);
el('helm').onclick = async () => {
  if (!running || old) return;
  const previous = { yaw, pitch, zoom, mode };
  helmet = !helmet;
  await change(view, false);
  ({ yaw, pitch, zoom, mode } = previous);
  el('pose').selectedIndex = mode;
};
el('sun').onclick = () => {
  if (running) {
    day = !day;
    illuminate();
    metrics.reset();
  }
};
el('reset').onclick = () => {
  duel.reset();
  yaw = 0;
  pitch = 0.1;
  zoom = 1;
  metrics.reset();
  if (view) change(0, false);
};
function panel() {
  el('meter').querySelector('pre').textContent = Object.entries(metrics.report())
    .map(([k, v]) => k.replaceAll('_', ' ') + '  ' + (v ?? 'n/d'))
    .join('\n');
}
el('stats').onclick = () => {
  el('meter').hidden = !el('meter').hidden;
  panel();
};
el('close').onclick = () => (el('meter').hidden = true);
el('clear').onclick = () => {
  metrics.reset();
  panel();
};
el('copy').onclick = async () => {
  const node = el('meter').querySelector('pre');
  try {
    await navigator.clipboard.writeText(node.textContent);
    el('copy').textContent = 'Copiado';
  } catch {
    const r = document.createRange();
    r.selectNodeContents(node);
    getSelection().removeAllRanges();
    getSelection().addRange(r);
    el('copy').textContent = 'Seleccionado';
  }
};
for (let id of ['run', 'duck']) el(id).onclick = () => el(id).classList.toggle('on', (toggles[id] = !toggles[id]));
for (let [id, action] of Object.entries({ attack: 'strike', jump: 'jump', dodge: 'dodge' }))
  el(id).onpointerdown = () => duel[action]();
el('guard').onpointerdown = (e) => {
  e.currentTarget.setPointerCapture(e.pointerId);
  toggles.guard = true;
};
el('guard').onlostpointercapture = () => (toggles.guard = false);
let joy = el('pad');
function move(e) {
  const b = joy.getBoundingClientRect(),
    x = e.clientX - b.x - b.width / 2,
    z = e.clientY - b.y - b.height / 2,
    d = Math.max(b.width * 0.39, Math.hypot(x, z));
  stick.x = x / d;
  stick.z = z / d;
  joy.firstChild.style.transform = 'translate(' + stick.x * 36 + 'px,' + stick.z * 36 + 'px)';
}
joy.onpointerdown = (e) => {
  joy.setPointerCapture(e.pointerId);
  move(e);
};
joy.onpointermove = (e) => {
  if (joy.hasPointerCapture(e.pointerId)) move(e);
};
joy.onlostpointercapture = () => {
  stick.x = stick.z = 0;
  joy.firstChild.style.transform = '';
};
window.addEventListener('pointerdown', () => {
  if (!ctx && window.AudioContext) ctx = new AudioContext();
  ctx?.resume();
});
window.onkeydown = (e) => {
  keys.add(e.code);
  if (view || e.repeat) return;
  if (e.code === 'Space') {
    e.preventDefault();
    duel.jump();
  }
  if (e.code === 'KeyF') duel.strike();
  if (e.code === 'KeyE') duel.dodge();
};
window.onkeyup = (e) => keys.delete(e.code);
window.onblur = () => keys.clear();
const pts = new Map();
function gap() {
  const [a, b] = pts.values();
  return b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0;
}
function dolly(k) {
  zoom = clamp(zoom * k, view ? 0.24 : 0.56, view ? 2.6 : 1.55);
}
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  pts.set(e.pointerId, e);
};
canvas.onpointermove = (e) => {
  const last = pts.get(e.pointerId);
  if (!last) return;
  const d = gap();
  pts.set(e.pointerId, e);
  if (d) dolly(d / Math.max(1, gap()));
  else {
    yaw -= (e.clientX - last.clientX) * 0.008;
    pitch = clamp(pitch + (e.clientY - last.clientY) * 0.005, -0.32, 1.2);
  }
};
canvas.onlostpointercapture = (e) => pts.delete(e.pointerId);
canvas.onwheel = (e) => dolly(Math.exp(e.deltaY * 0.001));
let last = 0,
  update = 0;
function frame(ms) {
  const dt = Math.max(0, Math.min(0.09, (ms - last) / 1000));
  last = ms;
  if (!window.hold && running) {
    draw(dt);
    metrics.frame(ms);
    if (ms - update > 550 && !el('meter').hidden) {
      panel();
      update = ms;
    }
  }
  requestAnimationFrame(frame);
}
window.lab03 = {
  load,
  step,
  draw,
  duel,
  renderer,
  metrics,
  get ready() {
    return running;
  },
  get scene() {
    return scene;
  },
  get hero() {
    return hero;
  },
  get t() {
    return t;
  },
  pose(i) {
    mode = i;
  },
};
load().then(() => requestAnimationFrame(frame));
