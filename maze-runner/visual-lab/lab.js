import * as T from '../vendor/three.module.js';
import { human, cast, suits, motions } from './people.js';
import { arms, forge, group, wheel, brass, metal, pi, mesh } from './forge.js';
import { creatures, bosses, animal, boss } from './wild.js';
import { biomes, land } from './land.js';
const $ = (q) => document.querySelector(q),
  el = (k) => $('#' + k),
  canvas = $('canvas'),
  params = new URLSearchParams(location.search);
const play = params.has('play');
const option = (key, n, fallback) =>
  params.has(key) && /^\d+$/.test(params.get(key)) && Number(params.get(key)) < n
    ? Number(params.get(key))
    : fallback;
const hero = option('hero', cast.length, 3);
const categories = [
  'Personajes',
  'Armaduras',
  'Armas',
  'Criaturas',
  'Jefes',
  'Entornos',
  'Iluminación',
  'Animaciones',
];
const skies = ['Día', 'Atardecer', 'Noche', 'Antorchas', 'Subterráneo', 'Niebla'];
const lists = [cast, suits, arms, creatures, bosses, biomes, skies, motions];
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(36, 2, 0.018, 125);
const sky = new T.HemisphereLight(),
  key = new T.DirectionalLight(),
  rim = new T.DirectionalLight(),
  spark = new T.PointLight(0xff9a42, 0, 9);
scene.add(sky, key, key.target, rim, spark);
key.castShadow = true;
key.shadow.bias = -0.0003;
key.shadow.normalBias = 0.012;
function gradient(colors, radial = false) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const x = c.getContext('2d'),
    g = radial ? x.createRadialGradient(256, 126, 0, 256, 126, 238) : x.createLinearGradient(0, 0, 0, 256);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 256);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
const env = gradient(['#aabfd1', '#ecf7ff', '#fef1d4', '#626168', '#24212a', '#101721']);
env.mapping = T.EquirectangularReflectionMapping;
scene.environment = env;
const bg = gradient(['#465b68', '#1c323e', '#08111a'], true),
  shadow = gradient(['#000e', '#0007', '#0000'], true);
const baseState = {
  cat: 0,
  index: 0,
  style: 2,
  light: 0,
  quality: 1,
  action: 0,
  old: false,
  wear: false,
  only: false,
  view: 0,
};
let s,
  focus,
  root,
  subject,
  stage,
  t = 0,
  yaw = 0,
  pitch = 0,
  dist = 4,
  paused = false,
  stamp = 0,
  frameTime = 0,
  ready = false;
const look = new T.Vector3(),
  worldPos = new T.Vector3();
function fill(id, items, index) {
  el(id).replaceChildren(...items.map((a) => new Option(a)));
  el(id).selectedIndex = index;
}
fill('cat', categories, 0);
fill('light', skies, 0);
fill('motion', motions, 0);
function button(node, title, fn) {
  const b = document.createElement('button');
  b.innerHTML = title;
  b.onclick = fn;
  node.append(b);
  return b;
}
categories.forEach((c, i) => button($('aside'), '<b>0' + (i + 1) + '</b>' + c, () => select(i)));
function select(cat, index = 0) {
  return build({
    ...baseState,
    style: s.style,
    quality: s.quality,
    cat,
    index,
    action: cat === 7 ? index : 0,
    light: cat === 6 ? index : cat === 5 ? [1, 5, 0, 5, 4, 1, 3][index] : 0,
  });
}
function controls() {
  let { cat, index } = s;
  if (!play) {
    const next = new URLSearchParams({
      play: 1,
      hero: cat === 0 ? index : 3,
      style: s.style,
      quality: s.quality,
      light: s.light,
    });
    el('link').href = '?' + next.toString();
  }
  fill('name', lists[cat], index);
  for (const id of ['cat', 'style', 'light', 'quality']) el(id).selectedIndex = s[id];
  for (const [i, opt] of Array.from(el('motion').options).entries()) {
    opt.disabled =
      cat === 3
        ? !(s.index === 0 ? [0, 1, 2, 8] : [0, 1, 2, 4, 8]).includes(i)
        : cat === 4
          ? !(index === 0 ? [0, 1, 2, 6, 8, 9] : index === 1 ? [0, 1, 2, 8] : [0, 8]).includes(i)
          : i === 7 && cat !== 0 && cat !== 7 && !(cat === 2 && index === 6);
    opt.textContent = cat === 3 && i === 4 ? 'Descansar' : motions[i];
  }
  el('motion').selectedIndex = s.action;
  el('motion').hidden = (cat === 2 && !s.wear) || cat === 5 || (cat === 4 && s.old);
  el('count').textContent =
    categories[cat].toUpperCase() + '   /   ' + String(index + 1).padStart(2, '0') + ' — ' + lists[cat].length;
  $('aside')
    .querySelectorAll('button')
    .forEach((b, i) => b.classList.toggle('active', i === cat));
  el('base').hidden = cat > 5 || (cat === 5 && index !== 0);
  el('base').textContent = s.old ? 'Ver propuesta' : 'Ver original';
  el('base').classList.toggle('active', s.old);
  el('wear').hidden = cat !== 2;
  el('wear').textContent = s.wear ? 'Inspeccionar' : 'Empuñar';
  el('solo').hidden = cat !== 1 || s.old;
  el('solo').textContent = s.only ? 'Vestir' : 'Aislar piezas';
  el('views').replaceChildren();
  const labels = [5, 6].includes(cat)
    ? ['Eje', 'Derecha', 'Izquierda', 'Detalle', 'Elevada']
    : ['Frente', 'Perfil', 'Espalda', 'Detalle', 'Tres cuartos'];
  if ([0, 1, 7].includes(cat) || (cat === 2 && s.wear)) labels[3] = 'Rostro';
  labels.forEach((v, i) => button(el('views'), v, () => pose(i)).classList.toggle('active', s.view === i));
}
function light() {
  const palettes = [
    [0x93bad2, 0xffefd7, 0xb7dcff, 2, 3.2, 0x765034, 0],
    [0xb78671, 0xffad6a, 0xffceb1, 1.35, 3.7, 0x5e3433, 2],
    [0x132442, 0x9cbaff, 0x73caff, 0.72, 1.55, 0x23233e, 2],
    [0x23202a, 0xff9140, 0x7dbffa, 0.92, 1.35, 0x553540, 14],
    [0x142932, 0x82e0cd, 0x53b9d1, 0.84, 1.68, 0x30252d, 6],
    [0xacc2bf, 0xfff0d7, 0xdefaff, 1.94, 1.77, 0x586354, 0],
  ];
  let [c, k, r, a, b, h, e] = palettes[s.light];
  const outdoor = !!stage;
  if (s.style === 1) {
    a *= 0.58;
    r = 0xf05229;
    if (outdoor) c = 0x392c39;
  }
  sky.color.set(k).lerp(new T.Color(0xccddff), 0.67);
  sky.groundColor.set(h);
  sky.intensity = a;
  key.color.set(k);
  key.intensity = b;
  rim.color.set(r);
  rim.intensity = s.style === 1 ? 4 : 2.5;
  key.position.set(-5, s.light === 1 ? 4 : 7, 5);
  rim.position.set(3, 3, -5);
  spark.position.set(-1.1, 1.65, 1.4);
  spark.intensity = e;
  const span = outdoor ? 15 : s.cat === 4 ? 8 : 3;
  Object.assign(key.shadow.camera, { top: span, bottom: -span, left: -span, right: span, near: 0.1, far: 65 });
  key.shadow.camera.updateProjectionMatrix();
  key.position.multiplyScalar(outdoor ? 2.8 : 1);
  scene.background = outdoor ? new T.Color(c) : bg;
  scene.fog = outdoor ? new T.FogExp2(c, s.light === 5 ? 0.061 : 0.027) : null;
  scene.environmentIntensity = (s.light === 0 ? 0.85 : 0.42) * (s.style === 1 ? 0.6 : 1);
  renderer.toneMappingExposure = s.style === 0 ? 1 : 1.08;
}
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, [0.85, 1.25, 2][s.quality]));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
window.onresize = () => {
  resize();
  if (ready && !play) pose(s.view);
};
function pose(view) {
  s.view = view;
  controls();
  const { cat } = s,
    portrait = camera.aspect < 0.82,
    front = cat === 5 || cat === 6;
  yaw = [0, pi / 2, pi, 0.29, 0.63][view];
  pitch = front ? 0.12 : 0.04;
  if (front) {
    yaw = [0, 0.44, -0.58, 0.2, -0.26][view];
    pitch = [0.11, 0.03, 0.19, 0.09, 0.3][view];
  }
  focus = subject?.head && view === 3 && !front && !s.only;
  if (front) {
    look.set(0, 2.1, -3.3);
    dist = view === 3 ? 5 : 12;
    if (cat === 6) {
      look.set(0, 1.2, 1.5);
      dist = view === 3 ? 2.45 : 4.8;
    }
  } else {
    const { center, size } = subject;
    look.copy(center);
    dist = Math.max(size.y, size.x / camera.aspect, size.z / camera.aspect) * 2.12;
    if (cat === 7 && s.action === 8) dist *= 1.13;
    if (s.style === 1 && [0, 1, 7].includes(cat) && !focus) {
      dist *= 1.08;
      look.y += 0.068;
    }
    if ([0, 1, 7].includes(cat) && [3, 5].includes(s.action)) {
      look.y += 0.46;
      dist *= 1.38;
    }
    if (cat === 2 && s.wear && [4, 8].includes(s.index)) dist *= 1.11;
    if (view === 3) {
      dist *= 0.61;
      look.y += size.y * 0.13;
    }
    if (focus) {
      dist = s.style === 1 ? 1.34 : 0.86;
      pitch = 0.025;
    }
    if (portrait) dist *= focus ? 1.27 : 1.15;
  }
}
function pedestal(radius) {
  const d = mesh(
    root,
    new T.CylinderGeometry(radius, radius * 1.04, 0.12, 96),
    metal(0x253137, 0.72, 0.28),
    0,
    -0.061,
    0,
  );
  d.receiveShadow = true;
  for (let r of [0.88, 0.98]) wheel(root, brass, 0, 0.001, 0, radius * r, 0.005 * radius).rotation.x = pi / 2;
  const o = mesh(
    root,
    new T.PlaneGeometry(radius * 1.54, radius * 0.92),
    new T.MeshBasicMaterial({ map: shadow, transparent: true, depthWrite: false }),
    0,
    0.003,
    0,
  );
  o.rotation.x = -pi / 2;
}
function dispose(obj, ...survivors) {
  const mats = new Set(),
    geos = new Set();
  obj.traverse((o) => {
    if (o.geometry) geos.add(o.geometry);
    if (o.material) for (let m of [].concat(o.material)) mats.add(m);
    if (o.isInstancedMesh) o.dispose();
    if (o.skeleton) o.skeleton.dispose();
  });
  const kept = new Set();
  for (const branch of survivors)
    branch?.traverse((o) => {
      geos.delete(o.geometry);
      if (o.material)
        for (const m of [].concat(o.material)) {
          mats.delete(m);
          for (const v of Object.values(m)) if (v?.isTexture) kept.add(v);
        }
    });
  for (const m of mats) {
    for (const v of Object.values(m)) if (v?.isTexture && !kept.has(v)) v.dispose();
    m.dispose();
  }
  geos.forEach((g) => g.dispose());
  obj.removeFromParent();
}
async function build(state) {
  const id = ++stamp,
    started = performance.now();
  ready = false;
  s = { ...baseState, ...state };
  const { cat, index: i, old, style, quality: q } = s;
  resize();
  controls();
  el('note').textContent = 'Preparando ' + lists[cat][i] + '…';
  let item, world;
  if (cat === 5 || cat === 6 || play) world = await land(play ? 2 : cat === 6 ? 1 : i, s);
  if (cat === 0 || cat === 7 || cat === 6 || play)
    item = await human(play ? hero : cat === 0 ? i : 0, { ...s, arm: cat === 7 && i === 7 ? 6 : undefined });
  if (cat === 1) item = await human([3, 1, 0, 2, 5][i], { ...s, suit: i, arm: -1 });
  if (cat === 2) {
    if (s.wear) item = await human(i === 6 ? 1 : 0, { ...s, arm: i });
    else {
      const obj = forge(i, old);
      if (i !== 6 && i !== 7) obj.rotation.set(pi / 2, 0, -0.65, 'ZXY');
      if (i === 6) {
        obj.rotation.set(0, 1.35, -0.65, 'ZXY');
      }
      const box = new T.Box3().setFromObject(obj);
      obj.position.sub(box.getCenter(new T.Vector3()));
      item = {
        obj,
        size: i === 0 ? new T.Vector3(0.84, 1.05, 0.2) : box.getSize(new T.Vector3()),
        center: new T.Vector3(),
      };
    }
  }
  if (cat === 3) item = await animal(i, s);
  if (cat === 4) item = await boss(i, s);
  if (id !== stamp) {
    if (item) dispose(item.obj, root);
    if (world) dispose(world.obj, root);
    return;
  }
  if (root) dispose(root, item?.obj, world?.obj);
  root = group(scene);
  subject = item;
  stage = world;
  if (world) {
    root.add(world.obj);
    goals = 0;
  }
  if (item) {
    root.add(item.obj);
    if (world) item.obj.position.z = play ? 6 : 1.5;
    if (!item.size) {
      const staff = (cat === 0 && i === 2) || (cat === 2 && [1, 8, 9].includes(i));
      item.size = new T.Vector3(1.16, staff ? 2.67 : 1.88, 0.9);
      item.center = new T.Vector3(0, staff ? 1.18 : 0.94, 0);
    }
    if (!world && (cat !== 2 || s.wear)) pedestal(item.radius || 1.23);
  }
  root.traverse((o) => {
    if (o.isMesh && !o.material.transparent) {
      o.castShadow = !(o.isInstancedMesh && o.count > 14 && o.geometry.attributes.position.count > 90);
      o.receiveShadow = true;
    }
  });
  renderer.shadowMap.enabled = q > 0;
  key.shadow.mapSize.setScalar(q === 2 ? 2048 : 1024);
  if (key.shadow.map) {
    key.shadow.map.dispose();
    key.shadow.map = null;
  }
  light();
  pose(s.view);
  t = 0;
  for (let j = 0; j < 7; j++) item?.tick?.(j * 0.05, s.action, 0.05);
  t = 0.35;
  ready = true;
  el('note').textContent = '';
  if (play) {
    yaw = 0;
    pitch = 0.16;
    dist = 3.95;
    jump = -2;
  }
  if (!window.hold) draw(0);
  window.loadMs = performance.now() - started;
}
function change(values) {
  return build({ ...s, ...values });
}
el('cat').onchange = (e) => select(e.target.selectedIndex);
el('name').onchange = (e) => select(s.cat, e.target.selectedIndex);
for (let id of ['quality', 'style']) el(id).onchange = (e) => change({ [id]: e.target.selectedIndex });
el('light').onchange = (e) => {
  s.light = e.target.selectedIndex;
  if (s.cat === 6) s.index = s.light;
  controls();
  light();
};
el('motion').onchange = (e) => {
  const action = e.target.selectedIndex;
  if (s.cat === 7) select(7, action);
  else if (action === 7 && s.cat === 0 && s.index !== 1) select(7, 7);
  else {
    s.action = action;
    pose(s.view);
  }
};
for (let id of ['prev', 'next'])
  el(id).onclick = () =>
    select(s.cat, (s.index + (id === 'prev' ? -1 : 1) + lists[s.cat].length) % lists[s.cat].length);
el('base').onclick = () => change({ old: !s.old, only: false });
el('wear').onclick = () => change({ wear: !s.wear });
el('solo').onclick = () => change({ only: !s.only });
el('pause').onclick = () => {
  paused = !paused;
  el('pause').textContent = paused ? '▶ Reproducir' : 'Ⅱ Pausar';
};
el('exit').onclick = () => document.body.classList.remove('clean');
el('about').onclick = () => el('credits').showModal();
el('clean').onclick = () => document.body.classList.add('clean');
const pts = new Map();
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  pts.set(e.pointerId, e);
};
function gap() {
  const [a, b] = pts.values();
  return b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0;
}
canvas.onpointermove = (e) => {
  const prev = pts.get(e.pointerId);
  if (!prev) return;
  const d = gap();
  pts.set(e.pointerId, e);
  if (d) dist = T.MathUtils.clamp((dist * d) / Math.max(1, gap()), 0.28, 24);
  else {
    yaw -= (e.clientX - prev.clientX) * 0.009;
    pitch = T.MathUtils.clamp(pitch + (e.clientY - prev.clientY) * 0.007, -0.32, 1.31);
  }
};
canvas.onpointerup = canvas.onpointercancel = (e) => pts.delete(e.pointerId);
canvas.ondblclick = () => document.body.classList.remove('clean');
canvas.onwheel = (e) => (dist = T.MathUtils.clamp(dist * Math.exp(e.deltaY * 0.001), 0.28, 24));
const keys = new Set(),
  stick = { x: 0, z: 0 };
let jump = -2,
  fast = false,
  goals = 0;
if (play) {
  document.body.className = 'play';
  el('link').href = '?';
  el('link').textContent = 'Volver';
  const j = el('joystick');
  j.hidden = el('walk').hidden = false;
  j.onpointerdown = (e) => {
    j.setPointerCapture(e.pointerId);
    move(e);
  };
  function move(e) {
    const rect = j.getBoundingClientRect();
    const x = e.clientX - rect.x - 54,
      z = e.clientY - rect.y - 54,
      d = Math.max(42, Math.hypot(x, z));
    stick.x = x / d;
    stick.z = z / d;
    j.firstChild.style.transform = 'translate(' + stick.x * 40 + 'px,' + stick.z * 40 + 'px)';
  }
  j.onpointermove = (e) => {
    if (j.hasPointerCapture(e.pointerId)) move(e);
  };
  j.onlostpointercapture = () => {
    stick.x = stick.z = 0;
    j.firstChild.style.transform = '';
  };
  el('sprint').onclick = () => {
    fast = !fast;
    el('sprint').classList.toggle('active', fast);
  };
  el('jump').onclick = () => {
    if (t - jump > 1) jump = t;
  };
  window.onkeydown = (e) => {
    keys.add(e.code);
    if (e.code === 'Space') el('jump').click();
  };
  window.onkeyup = (e) => keys.delete(e.code);
  window.onblur = () => keys.clear();
}
function journey(dt) {
  const p = subject.obj.position;
  const x = stick.x + keys.has('KeyD') - keys.has('KeyA'),
    z = stick.z + keys.has('KeyS') - keys.has('KeyW'),
    speed = fast || keys.has('ShiftLeft') ? 5 : 1.9;
  const h = Math.hypot(x, z),
    k = (dt * speed) / Math.max(h, 1);
  if (h > 0.05) {
    const u = x * Math.cos(yaw) + z * Math.sin(yaw),
      v = z * Math.cos(yaw) - x * Math.sin(yaw);
    p.x = T.MathUtils.clamp(p.x + u * k, -2.36, 2.36);
    p.z = T.MathUtils.clamp(p.z + v * k, -16, 8);
    subject.obj.rotation.y = Math.atan2(u, v);
  } else subject.obj.rotation.y = yaw + pi;
  s.action = t - jump < 1 ? 3 : h > 0.05 ? (speed > 3 ? 2 : 1) : 0;
  for (const o of stage.goals)
    if (o.visible && Math.hypot(p.x - o.position.x, p.z - o.position.z) < 1.12) {
      o.visible = false;
      goals++;
    }
  el('note').textContent =
    goals === 3 ? 'El umbral ha despertado' : 'Recoge los tres sellos   ·   ' + goals + ' / 3';
  look.set(p.x, 1.32, p.z);
  dist = T.MathUtils.clamp(dist, 1.6, 5);
}
function step(dt) {
  if (!ready) return;
  if (play) journey(dt);
  t += dt;
  subject?.tick?.(play && s.action === 3 ? t - jump : t, s.action, dt);
  stage?.tick?.(t);
  if (focus) {
    subject.obj.updateMatrixWorld(true);
    subject.head.getWorldPosition(look);
    look.y += 0.04;
  }
  worldPos.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  camera.position.copy(look).addScaledVector(worldPos, dist);
  if (play) {
    camera.position.x = T.MathUtils.clamp(camera.position.x, -2.83, 2.83);
    camera.position.y = Math.max(0.6, camera.position.y);
  }
  camera.lookAt(look);
}
function draw(dt) {
  if (!ready) return;
  step(dt);
  renderer.render(scene, camera);
}
let last = 0,
  start = 0,
  n = 0;
function frame(ms) {
  const dt = Math.min(0.08, (ms - last) / 1000);
  last = ms;
  if (ready && !window.hold) {
    draw(paused ? 0 : dt);
    n++;
    if (ms - start > 850) {
      frameTime = (ms - start) / n;
      const r = renderer.info.render;
      el('status').textContent =
        Math.round(1000 / frameTime) +
        ' FPS   ·   ' +
        r.calls +
        ' envíos\n' +
        r.triangles.toLocaleString('es') +
        ' triángulos';
      start = ms;
      n = 0;
    }
  }
  requestAnimationFrame(frame);
}
window.lab = {
  build,
  draw,
  step,
  pose,
  renderer,
  scene,
  get s() {
    return s;
  },
  get subject() {
    return subject;
  },
  get time() {
    return t;
  },
  set time(v) {
    t = v;
  },
  get goals() {
    return goals;
  },
};
build({
  cat: play ? 5 : 0,
  index: play ? 2 : 0,
  view: play ? 0 : 4,
  style: option('style', 3, 2),
  light: option('light', 6, 0),
  quality: option('quality', 3, innerWidth < 700 ? 0 : 1),
})
  .then(() => {
    window.initialized = true;
    requestAnimationFrame(frame);
  })
  .catch((e) => {
    el('note').textContent = e.message;
    console.error(e);
  });
