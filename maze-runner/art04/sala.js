import {specimen,revised} from '../art05/fauna.js';
import * as T from '../vendor/three.module.js';
import { sections, registry, people, helms, suits, slots, arsenal } from './registro.js';
import { lighting } from './light.js';
import { dispose, PI, V, sin, cos } from './taller.js';
import { forge, previous, stretch } from './forja.js';
import { actor, outfit, normalize } from './vestir.js';
const $ = (id) => document.getElementById(id),
  canvas = document.querySelector('canvas'),
  params = new URLSearchParams(location.search);
const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const camera = new T.PerspectiveCamera(36, 1, 0.012, 156);
let active,
  room,
  cleanup,
  object,
  subject,
  walk,
  fit,
  mark = 0,
  pose = 0,
  old = false,
  wear = false,
  q = innerWidth < 850 ? 0 : 1,
  light = 0,
  t = 0,
  yaw = 0.44,
  pitch = 0.12,
  zoom = 1,
  pan = 0,
  last = 0,
  ready = false;
let adjusted = false;
let selection = outfit(16),
  person = people[0],
  weapon = arsenal[18];
const values = () => sections[$('cat').value];
const list = (el, data) => el.replaceChildren(...data.map((x) => new Option(x.name || x, x.id || x)));
list($('cat'), Object.keys(sections));
for (const [i, id] of [...slots, 'persona', 'mano'].entries()) {
  const label = document.createElement('label');
  label.textContent = ['Cabeza', 'Peto y capa', 'Brazos', 'Manos', 'Piernas', 'Botas', 'Persona', 'Empuñar'][i];
  const s = document.createElement('select');
  s.id = id;
  list(
    s,
    id === 'persona'
      ? people
      : id === 'mano'
        ? arsenal
        : i
          ? suits
          : [...helms, { name: 'Descubierta', id: 'libre' }],
  );
  label.append(s);
  $('mix').append(label);
  s.onchange = () => {
    if (!ready) return;
    if (id === 'persona') person = people[s.selectedIndex];
    else if (id === 'mano') weapon = arsenal[s.selectedIndex];
    else {
      selection[id] = s.selectedIndex;
      const before = { ...selection };
      normalize(selection, id);
      if (before.arms !== selection.arms || before.head !== selection.head) adjusted = true;
    }
    old = false;
    wear = true;
    rebuild(false);
  };
}
function select(d) {
  active = d;
  const url = new URL(location.href);
  url.searchParams.set('id', d.id);
  history.replaceState(null, '', url);
  $('cat').value = d.section;
  list($('item'), values());
  $('item').value = d.id;
  pose = 0;
  old = false;
  wear = false;
  selection = outfit(16);
  person = people[0];
  if (arsenal.includes(d)) weapon = d;
  else weapon = arsenal[18];
  if (d.category === 'traje') selection = outfit(d.i);
  if (d.category === 'casco') {
    selection = outfit(13);
    selection.head = d.i;
  }
  if (d.category === 'persona') {
    selection = outfit(d.i + 3);
    selection.head = helms.length;
    person = d;
  }
  return rebuild();
}
function ui(d, world, dressed, hand, animal) {
  $('quality').selectedIndex = q;
  $('light').selectedIndex = light;
  $('pose').selectedIndex = pose;
  $('gateBox').hidden = d.category !== 'camara';
  $('rarBox').hidden = d.category !== 'hallazgo';
  $('mix').hidden = !dressed || old;
  $('equip').hidden = !hand;
  $('equip').textContent = wear ? 'Aislar' : 'Equipar';
  $('old').hidden = !revised(d) && !((hand && d.base) || (dressed && !hand));
  $('old').textContent = revised(d) ? (old ? 'Ver arte 05' : 'Ver arte 04') : old ? 'Volver al taller' : 'Ver base';
  $('moves').hidden = world || (!dressed && !animal && d.slot !== 'bow');
  for (const [i, x] of Array.from($('pose').options).entries())
    x.disabled = (animal && i > 3) || (!dressed && !animal && ![0, 3].includes(i));
  $('stick').hidden = $('actions').hidden = !world;
  $('help').textContent = world
    ? 'Palanca o WASD para avanzar. Arrastra para girar. Mayús corre, C agacha, espacio salta o trepa, F ataca. La puerta se prueba con el selector.'
    : 'Arrastra para girar, pellizca o usa la rueda para acercarte. Doble toque para recentrar.';
  $('info').textContent = [d.id, d.status || d.family || d.affinity || d.category, d.base]
    .filter(Boolean)
    .join(' · ');
  $('mark').textContent = old
    ? (revised(d)?'ARTE 04':'MAZE RUNNER · BASE')
    : d.section.toUpperCase() + '   /   ' + String(values().indexOf(d) + 1).padStart(2, '0');
  $('name').textContent = d.name;
  for (const s of slots) $(s).selectedIndex = selection[s];
  $('persona').selectedIndex = person.i;
  $('mano').value = weapon.id;
  $('warning').textContent =
    dressed && !old
      ? person.name +
        ' · ' +
        weapon.name +
        (adjusted ? ' · Se ha ajustado el casco o las hombreras para evitar solapamientos.' : '')
      : '';
  adjusted = false;
}
function size() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, [1, 1.35, 2][q]));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.onresize = size;
function place(obj) {
  const box = new T.Box3().setFromObject(obj, true);
  const ext = box.getSize(new V());
  return { at: box.getCenter(new V()), h: ext.y, w: Math.max(ext.x, ext.z), floor: box.min.y };
}
async function rebuild(reset = true) {
  const token = ++mark,
    d = active;
  ready = false;
  $('err').textContent = '';
  $('status').textContent = 'Preparando…';
  const world = ['bioma', 'refugio', 'camara'].includes(d.category),
    hand = ['Armas', 'Escudos'].includes(d.section),
    dressed = (hand && wear) || ['traje', 'casco', 'persona'].includes(d.category),
    animal = ['nativa', 'salvaje', 'alfa', 'guardian'].includes(d.category);
  ui(d, world, dressed, hand, animal);
  if (reset) {
    zoom = 1;
    pitch = 0.12;
    yaw = world ? 0 : hand && !wear ? 0.29 : 0.46;
    pan = 0;
  }
  t = 0;
  const start = performance.now();
  let next;
  try {
    if (world) next = await (await import('./mundos.js')).land(d, q,params.has('calibrar04'));
    else if (dressed) next = await actor(q, selection, person, weapon, old);
    else if (hand) {
      const obj = old ? previous(d) : forge(d, q);
      if (old && d.slot !== 'shield' && d.slot !== 'bow') obj.rotation.x = PI / 2;
      next = {
        obj,
        tick: (t, p) => {
          if (d.slot === 'bow') stretch(obj, p === 3 ? 0.5 - 0.5 * cos(3 * t) : 0);
        },
      };
    } else if (animal) next = !old ? await specimen(d,q) : (await import('./fauna.js')).creature(d, q);
    else next = { obj: (await import('./botin.js')).loot(d.i, q, $('rar').selectedIndex) };
    if (token !== mark) {
      next.dispose?.();
      dispose(next.obj);
      return;
    }
    cleanup?.();
    subject?.dispose?.();
    if (room) dispose(room);
    room = new T.Scene();
    subject = next;
    object = next.obj;
    room.add(object);
    walk = world ? next : null;
    size();
    for (let n = 0; n < 10 && !world; n++) next.tick?.(n * 0.04, pose);
    if (!world) {
      fit = place(object);
      if (dressed) fit = { at: new V(0, 1, 0), h: 2.16, w: 1.44, floor: 0 };
      if (d.category === 'casco' || d.category === 'persona') {
        fit = { at: next.head.getWorldPosition(new V()).add(new V(0, 0.026, 0)), h: 0.57, w: 0.47, floor: 0 };
      }
      if (!Number.isFinite(fit.h) || fit.h <= 0) throw Error('Modelo sin volumen ' + d.id);
      const base = new T.Mesh(
        new T.CylinderGeometry(8, 8, 0.08, 64),
        new T.MeshStandardMaterial({ color: 0x233440, roughness: 0.65 }),
      );
      base.receiveShadow = true;
      base.position.y = fit.floor - (hand && !wear ? fit.h * 0.23 : 0.041);
      room.add(base);
    }
    cleanup = lighting(room, renderer, q, light === 1 || (!light && !world), !world);
    if (world) {
      next.illuminate(room, light);
      next.gate($('gate').selectedIndex);
    }
    if (light === 3) {
      room.environmentIntensity = 0.22;
      room.traverse((o) => {
        if (o.isLight) {
          o.intensity *= 0.43;
          o.color.lerp(new T.Color(0x74aaff), 0.68);
        }
      });
      room.background.setHex(0x0b1629);
      if (room.fog) room.fog.color.copy(room.background);
    }
    if (light === 4) room.fog = new T.FogExp2(0x9cafaa, world ? 0.064 : 0.038);
    if (!world) room.background.setHex(light === 3 ? 0x0e1821 : 0x25333b);
    $('status').textContent = world
      ? next.hint
      : hand && !wear
        ? d.category.toUpperCase()
        : dressed && wear
          ? 'Probador · ' + weapon.name
          : '';
    ready = true;
    draw(0.016);
    $('meter').dataset.ms = Math.round(performance.now() - start);
  } catch (e) {
    $('err').textContent = e.message;
    $('status').textContent = e.message;
    console.error(e);
    throw e;
  }
}
const keys = new Set(),
  input = { x: 0, z: 0, run: false, duck: false, jump: false, hit: false };
function draw(dt) {
  if (!ready) return;
  t += dt;
  if (walk) {
    walk.drive(
      dt,
      t,
      camera,
      {
        x: input.x + keys.has('KeyD') - keys.has('KeyA'),
        z: input.z + keys.has('KeyS') - keys.has('KeyW'),
        run: input.run || keys.has('ShiftLeft'),
        duck: input.duck || keys.has('KeyC'),
        jump: input.jump,
        hit: input.hit,
      },
      yaw,
      pitch,
      zoom,
    );
    input.jump = input.hit = false;
  } else {
    subject.tick?.(t, pose);
    const jump = pose === 5 ? t % 1.85 : 0;
    object.position.y = Math.max(0, jump * (3.74 - jump * 4.68));
    const center = fit.at.clone();
    center.y += pan * fit.h;
    camera.fov = 35;
    const dist = Math.max(fit.h, fit.w / camera.aspect) * 1.95 * zoom;
    camera.position
      .copy(center)
      .addScaledVector(new V(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)), dist);
    camera.lookAt(center);
  }
  camera.updateProjectionMatrix();
  renderer.render(room, camera);
}
// El mismo control de calidad persiste en los enlaces compartidos.
function rememberQuality() {
  const url = new URL(location.href);
  url.searchParams.set('q', q);
  history.replaceState(null, '', url);
}
let frameCount = 0;
const frames = [];
function frame(ms) {
  const dt = (ms - last) / 1000;
  last = ms;
  if (ready && !window.freeze04) {
    draw(Math.min(0.08, dt));
    frames.push(dt);
    if (frames.length > 90) frames.shift();
    if (++frameCount % 10 === 0) {
      const info = renderer.info.render;
      $('meter').textContent =
        Math.round(1 / [...frames].sort((a, b) => a - b)[frames.length >> 1]) +
        ' FPS · ' +
        info.triangles.toLocaleString('es') +
        ' tri · ' +
        info.calls +
        ' envíos · ' +
        $('meter').dataset.ms +
        ' ms de montaje';
    }
  } else if (!ready) frames.length = 0;
  requestAnimationFrame(frame);
}
const point = new Map(),
  gap = () => {
    const [a, b] = point.values();
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
function dolly(k) {
  zoom = T.MathUtils.clamp(k * zoom, walk ? 0.56 : 0.19, walk ? 1.5 : 2.5);
}
canvas.onpointerdown = (e) => {
  document.body.classList.remove('open');
  canvas.setPointerCapture(e.pointerId);
  point.set(e.pointerId, e);
};
canvas.onpointermove = (e) => {
  const a = point.get(e.pointerId);
  if (!a) return;
  const g = gap();
  point.set(e.pointerId, e);
  if (g) dolly(g / Math.max(1, gap()));
  else if (e.shiftKey) pan += (e.y - a.y) * 0.002;
  else {
    yaw -= (e.x - a.x) * 0.008;
    pitch = T.MathUtils.clamp(pitch + (e.y - a.y) * 0.005, -0.55, 1.34);
  }
};
canvas.onlostpointercapture = (e) => point.delete(e.pointerId);
canvas.onwheel = (e) => dolly(Math.exp(e.deltaY * 0.001));
canvas.ondblclick = () => {
  yaw = walk ? 0 : 0.39;
  pitch = 0.12;
  zoom = 1;
  pan = 0;
};
$('menu').onclick = () => document.body.classList.toggle('open');
$('cat').onchange = () => select(values()[0]);
$('item').onchange = () => select(registry.get($('item').value));
for (const [name, n] of [
  ['prev', -1],
  ['next', 1],
])
  $(name).onclick = () => select(values()[($('item').selectedIndex + n + values().length) % values().length]);
$('quality').onchange = (e) => {
  q = e.target.selectedIndex;
  rememberQuality();
  rebuild(false);
};
$('light').onchange = (e) => {
  light = e.target.selectedIndex;
  rebuild(false);
};
$('pose').onchange = (e) => {
  pose = e.target.selectedIndex;
  t = 0;
};
$('equip').onclick = () => {
  wear = !wear;
  rebuild();
};
$('old').onclick = () => {
  old = !old;
  rebuild(false);
};
$('rar').onchange = () => rebuild();
$('gate').onchange = (e) => walk?.gate(e.target.selectedIndex);
const stick = $('stick');
stick.onpointerdown = (e) => {
  stick.setPointerCapture(e.pointerId);
  move(e);
};
function move(e) {
  const b = stick.getBoundingClientRect(),
    x = e.clientX - b.x - b.width / 2,
    z = e.clientY - b.y - b.height / 2,
    k = Math.max(34, Math.hypot(x, z));
  input.x = x / k;
  input.z = z / k;
  stick.firstChild.style.transform = 'translate(' + 34 * input.x + 'px,' + 34 * input.z + 'px)';
}
stick.onpointermove = (e) => {
  if (stick.hasPointerCapture(e.pointerId)) move(e);
};
stick.onlostpointercapture = () => {
  input.x = input.z = 0;
  stick.firstChild.style.transform = '';
};
for (const id of ['duck', 'run']) $(id).onclick = () => $(id).classList.toggle('on', (input[id] = !input[id]));
for (const id of ['jump', 'hit']) $(id).onpointerdown = () => (input[id] = true);
window.onkeydown = (e) => {
  keys.add(e.code);
  if (!e.repeat && walk) {
    if (e.code === 'Space') {
      e.preventDefault();
      input.jump = true;
    }
    if (e.code === 'KeyF') input.hit = true;
  }
};
window.onkeyup = (e) => keys.delete(e.code);
window.onblur = () => {
  keys.clear();
  point.clear();
  input.x = input.z = 0;
  input.jump = input.hit = false;
};
window.art04 = {
  get ready() {
    return ready;
  },
  get subject() {
    return subject;
  },
  get scene() {
    return room;
  },
  get current() {
    return active;
  },
  renderer,
  draw,
  select,
  registry,
  input,
  camera,
  async show(id, opts = {}) {
    q = opts.q ?? q;
    light = opts.light ?? 0;
    await select(registry.get(id));
    if (opts.mix) {
      Object.assign(selection, opts.mix);
      normalize(selection, 'head');
    }
    if (opts.weapon) weapon = registry.get(opts.weapon);
    if (opts.old || opts.wear || opts.mix || opts.weapon) {
      old = !!opts.old;
      wear = !!opts.wear;
      await rebuild();
    }
    pose = opts.pose ?? 0;
    yaw = opts.yaw ?? yaw;
    pitch = opts.pitch ?? pitch;
    zoom = opts.zoom ?? 1;
    pan = opts.pan ?? 0;
  },
};
if (params.has('q')) q = Math.max(0, Math.min(2, Math.floor(+params.get('q') || 0)));
select(registry.get(params.get('id')) || suits[16]);
requestAnimationFrame(frame);
