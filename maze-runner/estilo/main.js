// Maze Runner · Experiencia estilizada — arranque y bucle principal.
// Pantalla de partidas propia → carga escalonada (mundo, luz, cielo, obra, personajes) →
// bucle: reglas (juego.js), cámara, luz de día y noche, tramos por cercanía, vistas de las
// criaturas cercanas, avisos de ataque, proyectiles, efectos y HUD.
// Sólo se cargan los recursos de esta experiencia: nada del renderizador del juego original.
import * as T from '../vendor/three.module.js';
import { world, index, inWorld, sectorOf } from './mundo.js';
import { material } from './luz.js';
import { obra, PALETA } from './obra.js';
import { cielo, esNoche } from './cielo.js';
import { camara } from './camara.js';
import { juego, partidas } from './juego.js';
import { preparar, humano, criatura, oficio, maniqui, cargarElite } from './actores.js';
import { interfaz, pantallaPartidas } from './ui.js';
import { sonido } from './sonido.js';
import { MOVES } from '../src/combat.js';

const { sin, cos, hypot, min, max, PI, floor, random, abs, atan2 } = Math;
const carga = document.querySelector('#carga'),
  bar = document.querySelector('#carga i'),
  note = document.querySelector('#carga small');
const paso = (f, s) => {
  bar.style.width = Math.round(f * 100) + '%';
  note.textContent = s;
  return new Promise((r) => setTimeout(r, 0));
};
const params = new URLSearchParams(location.search);

// Horizontal: pantalla completa y orientación bloqueada donde el navegador lo permite.
async function horizontal() {
  try {
    if (matchMedia('(pointer:coarse)').matches && !document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
  } catch {}
  try {
    await screen.orientation?.lock?.('landscape');
  } catch {}
}

// Explorado ↔ texto (bits en base64) para el guardado.
function packBits(a) {
  const b = new Uint8Array(Math.ceil(a.length / 8));
  for (let i = 0; i < a.length; i++) if (a[i]) b[i >> 3] |= 1 << (i & 7);
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s);
}
function unpackBits(str, n) {
  const out = new Uint8Array(n);
  if (!str) return out;
  try {
    const s = atob(str);
    for (let i = 0; i < n; i++) if ((s.charCodeAt(i >> 3) >> (i & 7)) & 1) out[i] = 1;
  } catch {}
  return out;
}

function inicio() {
  carga.hidden = true;
  // Pruebas: ?slot=n&nuevo=1 arranca sin pantalla de partidas.
  if (params.has('slot')) {
    const i = +params.get('slot');
    return start(i, params.has('nuevo') ? null : partidas()[i]);
  }
  pantallaPartidas((i, data) => {
    horizontal();
    start(i, data);
  });
}

async function start(slot, data) {
  carga.hidden = false;
  const snd = sonido();
  const quality = data?.quality === 'baja' ? 'baja' : 'alta';
  const canvas = document.querySelector('#world');
  const r = new T.WebGLRenderer({ canvas, antialias: quality === 'alta', powerPreference: 'high-performance' });
  const ratio = (q) => min(devicePixelRatio, q === 'baja' ? 1 : 1.6);
  r.setPixelRatio(ratio(quality));
  r.setSize(innerWidth, innerHeight);
  r.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 150);
  addEventListener('resize', () => {
    r.setSize(innerWidth, innerHeight);
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
  });

  await paso(0.04, 'Trazando el territorio…');
  const W = world();
  await paso(0.1, 'Preparando a los corredores…');
  await preparar(quality);
  await paso(0.18, 'Cargando materiales…');
  const L = await material(W, quality === 'baja' ? 0.6 : 1);
  // Reglas y partida (las puertas abiertas cuentan para la luz y la vista).
  const hooks = {
    sound: (k, a) => snd.play(k, a),
    explored: () => packBits(L.explored),
    openShop: (sid, t) => U?.openShop(sid, t),
    onDoor: (d) => openDoor(d),
    onChest: (c) => openLid(c),
  };
  const G = juego(W, L, slot, data, hooks);
  const S = G.S,
    p = G.p;
  snd.on = !S.mute;
  await paso(0.26, 'Horneando la luz del cielo…');
  L.restoreExplored(unpackBits(S.explored, W.N * W.N));
  L.bakeSky();
  await paso(0.38, 'Encendiendo antorchas…');
  L.bakeTorches();
  L.bakeGround();
  const sky = cielo(scene, L);
  const sun0 = sky.set(S.hour, cam);
  L.shadows(L.u.sunDir.value, true);
  L.luz.needsUpdate = true;
  await paso(0.5, 'Levantando el Área…');
  const B = obra(scene, W, L);
  const near0 = quality === 'baja' ? 38 : 46;
  B.prime(p.x, p.z, 34);
  await paso(0.72, 'Vistiendo al corredor…');

  // ── protagonista ──
  const hero = await humano('player');
  await cargarElite(G.p.armor);
  scene.add(hero.obj);
  hero.obj.traverse((o) => {
    if (o.isMesh) o.frustumCulled = false;
  });
  // Luz del farol y del fuego cercano para los personajes (la escena horneada ya la tiene).
  const lampL = new T.PointLight(0xffc27a, 0, 9, 1.6);
  scene.add(lampL);
  const fireL = new T.PointLight(0xff9a4a, 0, 12, 1.6);
  scene.add(fireL);
  // Sombras de contacto: un disco oscuro bajo cada personaje.
  const blobTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d'),
      gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,.6)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  })();
  const blobMat = new T.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const blobGeo = new T.PlaneGeometry(1, 1).rotateX(-PI / 2);
  const blob = (s) => {
    const m = new T.Mesh(blobGeo, blobMat);
    m.scale.setScalar(s);
    m.renderOrder = 1;
    scene.add(m);
    return m;
  };
  const heroBlob = blob(1.1);

  // ── oficios del Área ──
  await paso(0.8, 'Despertando a Brann, Mara, Teo y Silas…');
  const hogata = W.things.find((t) => t.k === 'hogata');
  const npcs = [];
  const tiendas = W.things.filter((t) => t.k === 'tienda' && t.npc);
  const roles = { herreria: 'brann', botica: 'mara', cartografia: 'teo', almacen: 'silas' };
  let ni = 0;
  for (const t of tiendas) {
    const role = roles[t.sid] || t.npc;
    try {
      const n = await oficio(role);
      n.t = t;
      n.role = role;
      n.p.x = t.x;
      n.p.z = t.z;
      n.p.y = W.ground(t.x, t.z);
      n.p.angle = atan2(hogata.x - t.x, hogata.z - t.z);
      n.seat = ((ni++ + 0.5) / 5) * PI * 2 + 0.3;
      n.blob = blob(1);
      scene.add(n.obj);
      npcs.push(n);
    } catch (e) {
      console.warn('oficio', role, e);
    }
  }
  // Maniquíes de la armería con conjuntos completos.
  const maniquis = [];
  for (const q of W.props.filter((q) => q.k === 'muneco' && q.equip)) {
    try {
      const m = await maniqui(q.equip);
      m.p.x = q.x;
      m.p.z = q.z;
      m.p.y = q.y + 0.12;
      m.p.angle = q.rot || -PI / 2;
      m.pose(m.p, 0, null);
      scene.add(m.obj);
      maniquis.push(m);
    } catch (e) {
      console.warn('maniquí', q.equip, e);
    }
  }

  // ── puertas, sellos y tapas de cofre (piezas móviles con el material del mundo) ──
  await paso(0.88, 'Cerrando cofres y puertas…');
  const doorView = new Map();
  for (const d of W.doors) {
    const b = new B.Batch();
    const w = d.x1 - d.x0,
      dd = d.z1 - d.z0,
      cx = (d.x0 + d.x1) / 2,
      cz = (d.z0 + d.z1) / 2,
      gy = W.ground(cx, cz);
    const alongX = w >= dd;
    const len = alongX ? w : dd;
    const seals = [];
    if (d.kind === 'sellos') {
      const bronce = [0.5, 0.36, 0.17],
        oscuro = [0.26, 0.19, 0.1];
      b.box(0, 0, 0, alongX ? len : 0.4, 4.4, alongX ? 0.4 : len, bronce, 3);
      for (let i = -1; i <= 1; i += 2) b.box(alongX ? (i * len) / 4 : 0, 0.3, alongX ? 0 : (i * len) / 4, alongX ? len / 2 - 0.2 : 0.46, 3.6, alongX ? 0.46 : len / 2 - 0.2, oscuro, 3);
      b.box(0, 0, 0, alongX ? 0.08 : 0.5, 4.4, alongX ? 0.5 : 0.08, [0.12, 0.08, 0.05], 3);
    } else if (d.kind === 'tapiz') {
      b.box(0, 0.05, 0, alongX ? len : 0.06, 2.9, alongX ? 0.06 : len, [0.42, 0.1, 0.08], 3);
      for (let i = 0; i < 5; i++) b.box(0, 0.4 + i * 0.5, 0, alongX ? len * 0.96 : 0.08, 0.06, alongX ? 0.08 : len * 0.96, [0.62, 0.45, 0.16], 3);
    } else {
      b.box(0, 0, 0, alongX ? len : 0.9, 3.4, alongX ? 0.9 : len, PALETA.piedra || [0.5, 0.47, 0.42], 1);
      for (let i = 0; i < 4; i++) b.box((random() - 0.5) * len * 0.6, 0.4 + i * 0.7, 0, 0.05, 0.5, 0.95, [0.06, 0.05, 0.04], 3, random() * 2);
    }
    const m = b.mesh(L.mat);
    m.matrixAutoUpdate = true;
    m.position.set(cx, gy, cz);
    scene.add(m);
    if (d.kind === 'sellos') {
      for (let i = 0; i < 3; i++) {
        const s = new T.Mesh(new T.CircleGeometry(0.28, 20), new T.MeshBasicMaterial({ color: 0x3a2a14 }));
        const off = (i - 1) * 1.1;
        s.position.set(cx + (alongX ? off : 0.24), gy + 2.6, cz + (alongX ? 0.24 : off));
        s.rotation.y = alongX ? 0 : PI / 2;
        const s2 = s.clone();
        s2.material = s.material;
        s2.position.set(cx + (alongX ? off : -0.24), gy + 2.6, cz + (alongX ? -0.24 : off));
        s2.rotation.y = alongX ? PI : -PI / 2;
        scene.add(s, s2);
        seals.push(s);
      }
    }
    doorView.set(d.id, { m, seals, d, gy, t: W.opened.has(d.id) ? 99 : -1 });
    if (W.opened.has(d.id)) m.visible = false;
  }
  function openDoor(d) {
    const v = doorView.get(d.id);
    if (v) v.t = 0;
    L.rasterOccluders?.();
    L.bakeSky?.();
    L.luz.needsUpdate = true;
  }
  const lids = new Map();
  for (const c of W.chests) {
    const b = new B.Batch();
    const wd = 1.1,
      dp = 0.75,
      th = 0.3;
    const wood = c.tier >= 3 ? [0.3, 0.17, 0.09] : [0.42, 0.27, 0.15];
    b.box(0, 0, dp / 2, wd, th, dp, wood, 2);
    const trim = c.tier >= 4 ? [0.85, 0.62, 0.22] : [0.22, 0.21, 0.2];
    for (const s of [-0.38, 0.38]) b.box(s * wd, -0.01, dp / 2, 0.08, th + 0.03, dp + 0.04, trim, 3);
    b.box(0, 0.06, dp + 0.01, 0.16, 0.16, 0.05, trim, 3);
    const lid = b.mesh(L.mat);
    lid.matrixAutoUpdate = true;
    const piv = new T.Group();
    const gy = W.ground(c.x, c.z);
    piv.position.set(c.x - sin(c.rot || 0) * (dp / 2), gy + 0.76 * 0.62, c.z - cos(c.rot || 0) * (dp / 2));
    piv.rotation.y = c.rot || 0;
    const hinge = new T.Group();
    hinge.add(lid);
    piv.add(hinge);
    scene.add(piv);
    const open = G.opened.has(c.id);
    hinge.rotation.x = open ? -1.9 : 0;
    lids.set(c.id, { piv, hinge, t: open ? 99 : -1, c });
  }
  function openLid(c) {
    const l = lids.get(c.id);
    if (l) l.t = 0;
    burst(c.x, W.ground(c.x, c.z) + 0.9, c.z, 0xffd86b, 18);
  }

  // ── avisos, proyectiles y efectos ──
  const warnMat = new T.MeshBasicMaterial({ color: 0xff5a2a, transparent: true, opacity: 0.35, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  const warnFill = new T.MeshBasicMaterial({ color: 0xff3a1a, transparent: true, opacity: 0.25, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  const ringG = new T.RingGeometry(0.9, 1, 48).rotateX(-PI / 2),
    discG = new T.CircleGeometry(1, 40).rotateX(-PI / 2),
    laneG = new T.PlaneGeometry(1, 1).rotateX(-PI / 2).translate(0, 0, 0.5);
  const warns = [];
  for (let i = 0; i < 14; i++) {
    const g = new T.Group(),
      ring = new T.Mesh(ringG, warnMat),
      fill = new T.Mesh(discG, warnFill),
      lane = new T.Mesh(laneG, warnFill);
    g.add(ring, fill, lane);
    g.visible = false;
    g.renderOrder = 3;
    scene.add(g);
    warns.push({ g, ring, fill, lane });
  }
  const arrowMat = new T.MeshStandardMaterial({ color: 0x8a6a44, roughness: 0.7 }),
    magicMat = new T.MeshBasicMaterial({ color: 0xffa04a, transparent: true, blending: T.AdditiveBlending, depthWrite: false });
  const shotPool = [];
  for (let i = 0; i < 20; i++) {
    const a = new T.Mesh(new T.CylinderGeometry(0.015, 0.015, 0.8, 5).rotateX(PI / 2), arrowMat),
      m = new T.Mesh(new T.SphereGeometry(0.16, 10, 8), magicMat);
    a.visible = m.visible = false;
    scene.add(a, m);
    shotPool.push({ a, m });
  }
  const arcMat = new T.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
  const arcSkill = arcMat.clone();
  arcSkill.color.set(0x8fd8ff);
  const arcPool = [];
  for (let i = 0; i < 6; i++) {
    const m = new T.Mesh(new T.RingGeometry(0.4, 1, 24, 1, -0.9, 1.8).rotateX(-PI / 2), arcMat);
    m.visible = false;
    scene.add(m);
    arcPool.push(m);
  }
  // Chispas y destellos: puntos aditivos.
  const PN = 160,
    pPos = new Float32Array(PN * 3),
    pCol = new Float32Array(PN * 3),
    pVel = new Float32Array(PN * 3),
    pLife = new Float32Array(PN);
  const pg = new T.BufferGeometry();
  pg.setAttribute('position', new T.BufferAttribute(pPos, 3));
  pg.setAttribute('color', new T.BufferAttribute(pCol, 3));
  const pts = new T.Points(pg, new T.PointsMaterial({ size: 0.12, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
  pts.frustumCulled = false;
  scene.add(pts);
  let pi = 0;
  const col = new T.Color();
  function burst(x, y, z, c, n = 10, sp = 3) {
    col.set(c);
    for (let k = 0; k < n; k++) {
      const i = pi++ % PN;
      pPos.set([x, y, z], i * 3);
      pVel.set([(random() - 0.5) * sp, random() * sp, (random() - 0.5) * sp], i * 3);
      pCol.set([col.r, col.g, col.b], i * 3);
      pLife[i] = 0.5 + random() * 0.4;
    }
  }
  const seenFx = new WeakSet();

  // ── vistas de criaturas por cercanía ──
  const views = new Map();
  let loading = 0;
  const vd = L.vista.image.data,
    NL = W.N * 2;
  const visible = (x, z) => {
    const i = floor((x + W.O) * 2),
      j = floor((z + W.O) * 2);
    return i >= 0 && j >= 0 && i < NL && j < NL && vd[j * NL + i] > 200;
  };
  async function loadView(e) {
    loading++;
    const v = { loading: true };
    views.set(e.id, v);
    try {
      const view = await criatura(e, L.mat);
      Object.assign(v, view, { loading: false });
      v.blob = blob(e.r * 2.6);
      scene.add(view.obj);
    } catch (err) {
      console.warn('criatura', e.type, err);
      v.failed = true;
    }
    loading--;
  }
  G.onSpawn = (e) => loadView(e);
  G.cam = null;

  // ── cámara ──
  const C = camara(cam, W, { preset: S.cam || 'media', yaw: p.angle + PI });
  G.cam = C;
  const U = interfaz(G, {
    W,
    L,
    C,
    snd,
    canvas,
    setQuality: (q) => r.setPixelRatio(ratio(q)),
  });
  C.snap();
  C.update(0.016, p, {});
  await paso(1, 'Listo');
  carga.hidden = true;
  if (!data) {
    G.msg = 'Bienvenido al Área. Brann, Mara, Teo y Silas trabajan en sus talleres. Las puertas llevan a los ocho sectores.';
    G.msgUntil = 7;
  }

  // ── bucle ──
  const v3 = new T.Vector3();
  const project = (x, y, z) => {
    v3.set(x, y, z).project(cam);
    if (v3.z > 1) return null;
    return [((v3.x + 1) / 2) * innerWidth, ((1 - v3.y) / 2) * innerHeight];
  };
  let last = performance.now(),
    fpsN = 0,
    fpsT = 0,
    fps = 0,
    worst = 0,
    viewT = 0,
    nearFire = null,
    fireT = 0,
    prevX = p.x,
    prevZ = p.z;
  const roofV = L.u.roofBox.value;
  function frame(now) {
    const raw = (now - last) / 1000;
    last = now;
    const dt = min(0.05, raw);
    fpsN++;
    fpsT += raw;
    worst = max(worst, raw);
    if (fpsT > 1) {
      fps = fpsN / fpsT;
      fpsN = fpsT = 0;
      lab.worst = worst;
      worst = 0;
    }
    U.update(dt, project);
    if (!U.isOpen()) G.step(dt);
    const t = G.t;
    // Cámara y uniformes de la luz.
    C.update(dt, p, { focus: G.focus && G.focus.state === 'chase' ? G.focus : null, boss: G.boss });
    L.u.camPos.value.copy(cam.position);
    L.u.hero.value.set(p.x, p.y, p.z);
    L.u.cutOn.value = C.cut;
    L.u.time.value = t;
    L.u.flick.value = 0.92 + 0.05 * sin(t * 11.3) + 0.03 * sin(t * 23.7);
    const roof = B.roofAt(p.x, p.z);
    if (roof) roofV.set(roof.x0, roof.z0, roof.x1, roof.z1);
    else roofV.set(1, 1, 0, 0);
    const sn = sky.set(S.hour, cam, v3.set(p.x, p.y, p.z));
    if (sn) L.shadows(sn, false);
    L.stepShadows(40);
    // Farol de noche y en las zonas oscuras.
    const night = G.night();
    L.u.lamp.value += ((p.lamp ? 1.5 : 0) - L.u.lamp.value) * min(1, dt * 3);
    L.u.lampPos.value.set(p.x + sin(p.angle + 1.2) * 0.3, p.y + 1.05, p.z + cos(p.angle + 1.2) * 0.3);
    lampL.position.copy(L.u.lampPos.value);
    lampL.intensity = L.u.lamp.value * 16;
    // Fuego más cercano (para la luz dinámica de personajes y el crepitar).
    if ((fireT -= dt) <= 0) {
      fireT = 0.4;
      nearFire = null;
      let bd = 14;
      for (const l of W.lights) {
        if (l.kind === 'cristal') continue;
        const d = hypot(l.x - p.x, l.z - p.z);
        if (d < bd) {
          bd = d;
          nearFire = l;
        }
      }
      snd.ambient(nearFire && (nearFire.kind === 'hogata' || nearFire.kind === 'brasero') ? bd : 99, night, C.open);
    }
    if (nearFire) {
      L.u.torch.value.set(nearFire.x, nearFire.y ?? W.ground(nearFire.x, nearFire.z) + 1, nearFire.z);
      fireL.position.set(nearFire.x, (nearFire.y ?? W.ground(nearFire.x, nearFire.z)) + 1.2, nearFire.z);
      fireL.intensity = (nearFire.kind === 'hogata' ? 30 : 12) * L.u.flick.value * (night ? 1.5 : 0.6);
    } else {
      L.u.torch.value.set(0, -50, 0);
      fireL.intensity = 0;
    }
    if (L.reveal(p, 24)) U.mapDirty(p.x, p.z);
    // Tramos: se adelantan en la dirección de la marcha.
    // Un salto brusco (muerte, carga, prueba) levanta al momento los tramos de alrededor.
    if (hypot(p.x - prevX, p.z - prevZ) > 5) B.prime(p.x, p.z, 14);
    const vx = (p.x - prevX) / max(dt, 1e-3),
      vz = (p.z - prevZ) / max(dt, 1e-3);
    prevX = p.x;
    prevZ = p.z;
    B.update(p.x, p.z, vx, vz, near0, near0 + 32, 4);
    // Protagonista.
    p.combat = !!(G.focus && G.focus.state === 'chase');
    hero.pose(p, t, cam);
    heroBlob.position.set(p.x, G.support(p.x, p.z, p.y) + 0.03, p.z);
    // Oficios: de día en su taller; de noche alrededor de la hogata.
    for (const n of npcs) {
      const q = n.p;
      const seat = G.seats[1 + npcs.indexOf(n)];
      if (night && seat) {
        const sp = G.seatPos(seat);
        q.x = sp.x;
        q.z = sp.z;
        q.angle = sp.angle;
        q.resting = { t: 2, fire: { x: hogata.x, y: hogata.z } };
        q.atk = null;
      } else {
        q.x = n.t.x;
        q.z = n.t.z;
        q.resting = null;
        // Brann martillea; los demás atienden y miran a quien se acerca.
        const dp = hypot(p.x - q.x, p.z - q.z);
        if (dp < 5) q.angle += (atan2(sin(atan2(p.x - q.x, p.z - q.z) - q.angle), cos(atan2(p.x - q.x, p.z - q.z) - q.angle))) * min(1, dt * 3);
        if (n.role === 'brann' && dp > 3) {
          if (!q.atk || q.atk.t > 1.3) q.atk = { move: MOVES.martillo?.[0] || MOVES.machete[0], t: 0, id: random(), weapon: 'machete' };
          q.atk.t += dt;
        } else q.atk = null;
      }
      q.y = W.ground(q.x, q.z);
      const far = hypot(q.x - p.x, q.z - p.z) > 40;
      n.obj.visible = !far;
      if (!far) n.pose(q, t, null);
      n.blob.position.set(q.x, q.y + 0.03, q.z);
      n.blob.visible = !far;
    }
    // Criaturas.
    viewT -= dt;
    for (const e of G.enemies) {
      if (e.B.dummy) continue;
      const d = hypot(e.x - p.x, e.z - p.z);
      let v = views.get(e.id);
      const want = d < 40 && !e.hidden && (e.hp > 0 || t - e.death < 6);
      if (!v && want && viewT <= 0 && loading < 2) {
        loadView(e);
        continue;
      }
      if (!v || v.loading || v.failed) continue;
      const show = want && (visible(e.x, e.z) || d < 3.5 || e.state === 'chase');
      v.obj.visible = show;
      v.blob.visible = show && !e.B.fly;
      if (!show) continue;
      v.update(e, t, dt, { night, d });
      if (e.hp <= 0 && !e.B.human && !['lobo', 'jabali', 'caiman', 'oso', 'lince', 'zorro', 'liebre', 'rata', 'arana', 'murcielago', 'sapo', 'serpiente', 'escarabajo', 'centinela', 'verraco', 'coloso'].includes(e.type)) v.obj.position.y -= max(0, t - e.death - 0.6) * 0.8;
      v.blob.position.set(e.x, W.ground(e.x, e.z) + 0.03, e.z);
    }
    if (viewT <= 0) viewT = 0.25;
    // Avisos de ataque.
    let wi = 0;
    for (const e of G.enemies) {
      const w = e.warn;
      if (!w || w.hit || !e.active || wi >= warns.length) continue;
      const k = min(1, max(0, 1 - (w.end - t) / w.wind));
      const o = warns[wi++];
      o.g.visible = true;
      const gy = W.ground(w.x, w.z) + 0.05;
      if (w.kind === 'charge') {
        o.g.position.set(w.from.x, W.ground(w.from.x, w.from.z) + 0.05, w.from.z);
        o.g.rotation.y = atan2(w.x - w.from.x, w.z - w.from.z);
        const len = hypot(w.x - w.from.x, w.z - w.from.z);
        o.lane.visible = true;
        o.lane.scale.set(w.size * 2, 1, len * k);
        o.ring.visible = o.fill.visible = false;
      } else {
        o.g.position.set(w.x, gy, w.z);
        o.g.rotation.y = 0;
        o.lane.visible = false;
        o.ring.visible = o.fill.visible = true;
        o.ring.scale.setScalar(w.size);
        o.fill.scale.setScalar(w.size * k);
      }
    }
    for (; wi < warns.length; wi++) warns[wi].g.visible = false;
    // Proyectiles.
    let si = 0;
    for (const s of G.shots) {
      if (si >= shotPool.length) break;
      const o = shotPool[si++];
      const m = s.magic ? o.m : o.a;
      (s.magic ? o.a : o.m).visible = false;
      m.visible = true;
      m.position.set(s.x, s.y, s.z);
      m.rotation.y = atan2(s.dx, s.dz);
      if (s.magic && random() < 0.5) burst(s.x, s.y, s.z, 0xffa04a, 1, 0.6);
    }
    for (; si < shotPool.length; si++) shotPool[si].a.visible = shotPool[si].m.visible = false;
    // Tajos y chispas.
    let ai = 0;
    for (const f of G.fx) {
      if (!seenFx.has(f)) {
        seenFx.add(f);
        if (f.k === 'spark') burst(f.x, f.y, f.z, 0xffd27a, 14, 4);
      }
      if (f.k !== 'arc' || ai >= arcPool.length) continue;
      const m = arcPool[ai++],
        k = (t - f.t) / 0.25;
      m.visible = k < 1;
      m.material = f.skill ? arcSkill : arcMat;
      m.position.set(f.x, f.y, f.z);
      m.rotation.y = f.angle - PI / 2;
      m.scale.setScalar(f.len * (0.7 + 0.3 * k) * (f.skill ? 1.4 : 1));
      m.material.opacity = 0.55 * (1 - k);
    }
    for (; ai < arcPool.length; ai++) arcPool[ai].visible = false;
    for (let i = 0; i < PN; i++) {
      if (pLife[i] <= 0) {
        pPos[i * 3 + 1] = -99;
        continue;
      }
      pLife[i] -= dt;
      pVel[i * 3 + 1] -= 9 * dt;
      pPos[i * 3] += pVel[i * 3] * dt;
      pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt;
      pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
    }
    pg.attributes.position.needsUpdate = true;
    pg.attributes.color.needsUpdate = true;
    // Puertas y cofres que se abren.
    for (const v of doorView.values()) {
      v.seals.forEach((s, i) => s.material.color.set(S.sellos > i ? 0xffc85a : 0x3a2a14));
      if (v.t < 0 || v.t > 3) continue;
      v.t += dt;
      const k = min(1, v.t / 2.2);
      if (v.d.kind === 'tapiz') v.m.scale.y = 1 - k * 0.92;
      else v.m.position.y = v.gy - k * (v.d.kind === 'sellos' ? 4.6 : 3.6);
      v.seals.forEach((s) => (s.visible = k < 0.4));
      if (k >= 1) v.m.visible = false;
    }
    for (const l of lids.values()) {
      if (l.t < 0 || l.t > 1) continue;
      l.t += dt;
      l.hinge.rotation.x = -1.9 * min(1, l.t / 0.6);
    }
    r.render(scene, cam);
    lab.fps = fps;
    requestAnimationFrame(frame);
  }
  const lab = (window.lab = {
    G,
    W,
    L,
    B,
    C,
    U,
    cam,
    r,
    scene,
    hero,
    views,
    npcs,
    maniquis,
    T,
    fps: 0,
    worst: 0,
    info: () => ({ fps: Math.round(fps), calls: r.info.render.calls, tris: r.info.render.triangles, chunks: B.stats, views: views.size, sector: sectorOf(p.x, p.z).name }),
  });
  addEventListener('beforeunload', () => G.save());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) G.save();
    last = performance.now();
  });
  requestAnimationFrame(frame);
  void esNoche, inWorld, index, abs, sun0;
}

inicio();
