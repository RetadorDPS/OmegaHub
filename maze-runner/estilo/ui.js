// Maze Runner · Experiencia estilizada — interfaz.
// HUD (vida, aguante, maná, experiencia, minimapa, hora y sector), mando táctil y teclado,
// botones contextuales, números de daño, barra del jefe, inventario y equipo, talleres del
// Área (herrería, botica, cartografía, almacén y armería de pruebas), mapa completo y pausa.
// También la pantalla de partidas de esta experiencia (ranuras propias, «mr_estilo_v1»).
import { WEAPON_DEFS } from '../src/data/items.js';
import { ARMOR } from '../src/camp.js';
import { ARMOR_SETS } from '../src/data/armorsets.js';
import { SECTORS, sectorOf, MAT, index } from './mundo.js';
import { ARMERIA, partidas, borrarPartida } from './juego.js';
import { suit, SET_NAME, mount } from './actores.js';
import { PRESETS } from './camara.js';
import { horaTexto } from './cielo.js';

const { hypot, min, max, PI, sin, cos, round, floor } = Math;
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Iconos en trazo (SVG propio, sin fuentes externas).
const I = {
  atk: '<path d="M5 19 L17 7 M14 4 L20 4 L20 10 M7 15 L9 17 M4 20 L6 18"/>',
  heavy: '<path d="M6 18 L15 9 M12 6 L18 12 M14 4 L20 10 M5 19 L3 21"/>',
  dodge: '<path d="M4 16 C8 6 16 6 20 12 M16 8 L20 12 L15 14"/>',
  jump: '<path d="M12 20 L12 6 M7 11 L12 6 L17 11 M6 21 L18 21"/>',
  crouch: '<path d="M12 4 L12 14 M7 9 L12 14 L17 9 M5 19 L19 19"/>',
  guard: '<path d="M12 3 L19 6 L19 12 C19 16 16 19 12 21 C8 19 5 16 5 12 L5 6 Z"/>',
  skill: '<path d="M12 3 L14 10 L21 12 L14 14 L12 21 L10 14 L3 12 L10 10 Z"/>',
  egida: '<circle cx="12" cy="12" r="8"/><path d="M12 6 L12 18 M6 12 L18 12"/>',
  use: '<path d="M8 11 L8 5 C8 3.5 10 3.5 10 5 L10 11 M10 10 L10 4 C10 2.5 12 2.5 12 4 L12 10 M12 10 L12 5 C12 3.5 14 3.5 14 5 L14 11 M14 9 C14 7.5 16 7.5 16 9 L16 14 C16 18 14 21 11 21 C8 21 6 19 5 16 L4 12"/>',
  drink: '<path d="M10 3 L14 3 M10.5 3 L10.5 8 L6 15 C5 18 7 21 12 21 C17 21 19 18 18 15 L13.5 8 L13.5 3 M7 15 L17 15"/>',
  menu: '<path d="M4 6 L20 6 M4 12 L20 12 M4 18 L20 18"/>',
  bag: '<path d="M6 8 L18 8 L19 21 L5 21 Z M9 8 C9 3 15 3 15 8"/>',
  map: '<path d="M3 6 L9 4 L15 6 L21 4 L21 18 L15 20 L9 18 L3 20 Z M9 4 L9 18 M15 6 L15 20"/>',
  cam: '<path d="M4 8 L15 8 L15 17 L4 17 Z M15 11 L20 8 L20 17 L15 14"/>',
  x: '<path d="M6 6 L18 18 M18 6 L6 18"/>',
};
const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;

// Procedencia de lo excepcional: dónde se gana.
const ORIGEN = {
  aguja_alba: 'Urd, Custodio del bronce',
  colmillo_umbral: 'Nhal, en los Jardines',
  daga_ritual: 'La viuda del coro, en las Criptas',
  aguja_niebla: 'Veyra, en el Aljibe',
  quiebramuros: 'El coloso de la Cantera',
  hacha_verdugo: 'El verraco del Bosque',
  espada_cruel: 'El capitán de los Barracones',
  baculo_brasas: 'Ossia, en el Oratorio',
  egida_custodio: 'El relicario de Urd',
  custodio: 'El relicario de Urd y los cofres de las criptas',
  cruel: 'Cofres de alto escalón',
  mandoble_ruinas: 'Cofres de alto escalón',
  eco_laberinto: 'Cofres de alto escalón',
  arco_cruel: 'Cofres de alto escalón',
  paves_ruinas: 'Cofres de alto escalón',
};
const MATS = { hierro: 'Hierro', hierbas: 'Hierbas', cristal: 'Cristal', madera: 'Madera', bronce: 'Bronce', piel: 'Piel', colmillo: 'Colmillo', carne: 'Carne', garra: 'Garra', escama: 'Escama', membrana: 'Membrana', seda: 'Seda', veneno: 'Veneno', quitina: 'Quitina', piedra_viva: 'Piedra viva', hueso: 'Hueso', aguijon: 'Aguijón' };
const PRECIO_MAT = { hierro: 6, hierbas: 3, cristal: 9, madera: 2, bronce: 8, piel: 5, colmillo: 6, carne: 2, garra: 8, escama: 7, membrana: 3, seda: 5, veneno: 5, quitina: 6, piedra_viva: 10, hueso: 3, aguijon: 9 };
const SLOTS = [
  ['head', 'Cabeza'],
  ['torso', 'Torso'],
  ['hands', 'Manos'],
  ['legs', 'Piernas'],
  ['feet', 'Pies'],
];
const wname = (id) => WEAPON_DEFS[id]?.name || id;
const aname = (id) => ARMOR[id]?.name || id;
const TIER = ['', 'Común', 'Buena', 'Rara', 'Épica', 'Excepcional'];
const FAM = { espada_corta: 'Espada corta', machete: 'Machete', espada_larga: 'Espada larga', daga: 'Daga', hacha_ligera: 'Hacha', martillo: 'Martillo', hacha_guerra: 'Hacha de guerra', arco: 'Arco', arco_pesado: 'Arco pesado', cuchillo: 'Cuchillo', espada_pesada: 'Mandoble', maza: 'Maza', baston: 'Bastón', improvisada: 'Improvisada', lanza: 'Lanza', escudo: 'Escudo' };

// ─────────────── pantalla de partidas (sin 3D) ───────────────
export function pantallaPartidas(onPick) {
  const el = document.createElement('div');
  el.id = 'partidas';
  const draw = () => {
    const s = partidas();
    el.innerHTML = `<div class="marco"><h1>Maze Runner</h1><p class="sub">Experiencia estilizada</p>
      <p class="nota">Partidas propias de esta experiencia: no tocan las de la experiencia original.</p>
      <div class="ranuras">${s
        .map((d, i) =>
          d
            ? `<div class="ranura"><b>${esc(d.name || 'Corredor')}</b><span>Nivel ${d.lvl} · día ${d.day} · ${d.sellos || 0}/3 sellos · ${Math.round((d.played || 0) / 60)} min</span>
               <div class="fila"><button data-go="${i}">Continuar</button><button class="flojo" data-del="${i}">Borrar</button></div></div>`
            : `<div class="ranura vacia"><b>Ranura ${i + 1}</b><span>Vacía</span><div class="fila"><button data-new="${i}">Nueva partida</button></div></div>`,
        )
        .join('')}</div>
      <a class="volver" href="index.html">← Volver al menú principal</a></div>`;
  };
  el.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.del !== undefined) {
      if (confirm('¿Borrar esta partida de la experiencia estilizada?')) {
        borrarPartida(+b.dataset.del);
        draw();
      }
      return;
    }
    const i = +(b.dataset.go ?? b.dataset.new);
    el.remove();
    onPick(i, b.dataset.go !== undefined ? partidas()[i] : null);
  });
  draw();
  document.body.appendChild(el);
  return el;
}

// ─────────────── HUD y controles ───────────────
export function interfaz(G, deps) {
  const { W, L, C, snd } = deps;
  const S = G.S,
    p = G.p;
  const root = $('#hud');
  root.hidden = false;
  root.innerHTML = `
  <div class="tl"><div class="quien"><b id="hNm"></b><span id="hLv"></span></div>
    <div class="barra vida"><i></i><em></em></div><div class="barra aguante"><i></i></div><div class="barra mana"><i></i></div><div class="barra xp"><i></i></div>
    <div class="arma" id="hWp"></div><div class="bolsa" id="hBag"></div></div>
  <div class="tr"><canvas id="mini" width="300" height="300"></canvas><div class="reloj"><span id="hHora"></span><span id="hSec"></span></div></div>
  <div class="arriba"><button data-ui="menu" title="Pausa (Esc)">${svg('menu')}</button><button data-ui="inv" title="Equipo (I)">${svg('bag')}</button><button data-ui="map" title="Mapa (M)">${svg('map')}</button><button data-ui="cam" title="Vista (V)">${svg('cam')}<small id="hCam"></small></button></div>
  <div id="jefe" hidden><b></b><div class="barra"><i></i><s style="left:33%"></s><s style="left:66%"></s></div></div>
  <div id="aviso"></div>
  <div id="stick"><i></i></div>
  <div class="acciones">
    <button class="a atk" data-a="attack">${svg('atk')}</button>
    <button class="a dodge" data-a="dodge">${svg('dodge')}</button>
    <button class="a jump" data-a="jump">${svg('jump')}</button>
    <button class="a crouch" data-a="crouch">${svg('crouch')}</button>
    <button class="a guard" data-hold="guard">${svg('guard')}</button>
    <button class="a heavy" data-a="heavy">${svg('heavy')}</button>
    <button class="a skill" data-a="skill">${svg('skill')}<i class="cd"></i></button>
    <button class="a egida" data-a="egida">${svg('egida')}<i class="cd"></i></button>
    <button class="a drink" data-a="drink">${svg('drink')}<small id="hTon"></small></button>
    <button class="a use" data-a="use" hidden>${svg('use')}<span id="hUse"></span></button>
  </div>
  <div id="nums"></div>
  <div id="panel" hidden></div>
  <div id="dano"></div>`;
  const q = (s) => $(s, root);
  const hp = q('.vida i'),
    hpT = q('.vida em'),
    st = q('.aguante i'),
    mn = q('.mana i'),
    xp = q('.xp i');
  const bossEl = q('#jefe'),
    bossBar = q('#jefe .barra i'),
    toast = q('#aviso'),
    useB = q('.use'),
    useT = q('#hUse'),
    panel = q('#panel'),
    hurtEl = q('#dano');
  const stick = { x: 0, y: 0, id: null, ox: 0, oy: 0 },
    keys = new Set();
  const U = { open: null, paused: false };

  // ── mando táctil ──
  const stickEl = q('#stick'),
    knob = q('#stick i');
  const canvas = deps.canvas;
  const looks = new Map();
  let pinch = 0;
  function onDown(ev) {
    if (U.open) return;
    for (const t of ev.changedTouches || [ev]) {
      const id = t.identifier ?? 'm';
      if (t.clientX < innerWidth * 0.42 && t.clientY > innerHeight * 0.35 && stick.id === null) {
        stick.id = id;
        stick.ox = t.clientX;
        stick.oy = t.clientY;
        stickEl.style.left = t.clientX - 60 + 'px';
        stickEl.style.top = t.clientY - 60 + 'px';
        stickEl.classList.add('on');
      } else looks.set(id, { x: t.clientX, y: t.clientY });
    }
    if (looks.size === 2) {
      const [a, b] = [...looks.values()];
      pinch = hypot(a.x - b.x, a.y - b.y);
    }
    ev.preventDefault?.();
  }
  function onMove(ev) {
    for (const t of ev.changedTouches || [ev]) {
      const id = t.identifier ?? 'm';
      if (id === stick.id) {
        let dx = (t.clientX - stick.ox) / 50,
          dy = (t.clientY - stick.oy) / 50;
        const l = hypot(dx, dy);
        if (l > 1) (dx /= l), (dy /= l);
        stick.x = dx;
        stick.y = dy;
        knob.style.transform = `translate(${dx * 38}px,${dy * 38}px)`;
      } else if (looks.has(id)) {
        const o = looks.get(id);
        if (looks.size === 2) {
          o.x = t.clientX;
          o.y = t.clientY;
          const [a, b] = [...looks.values()];
          const d = hypot(a.x - b.x, a.y - b.y);
          if (pinch) C.zoom(pinch / d);
          pinch = d;
        } else if (ev.buttons !== 0 || ev.changedTouches) {
          C.drag(t.clientX - o.x, t.clientY - o.y);
          o.x = t.clientX;
          o.y = t.clientY;
        }
      }
    }
    ev.preventDefault?.();
  }
  function onUp(ev) {
    for (const t of ev.changedTouches || [ev]) {
      const id = t.identifier ?? 'm';
      if (id === stick.id) {
        stick.id = null;
        stick.x = stick.y = 0;
        knob.style.transform = '';
        stickEl.classList.remove('on');
      }
      looks.delete(id);
    }
    if (looks.size < 2) pinch = 0;
  }
  canvas.addEventListener('touchstart', onDown, { passive: false });
  canvas.addEventListener('touchmove', onMove, { passive: false });
  canvas.addEventListener('touchend', onUp);
  canvas.addEventListener('touchcancel', onUp);
  canvas.addEventListener('mousedown', (e) => {
    if (U.open) return;
    looks.set('m', { x: e.clientX, y: e.clientY });
  });
  addEventListener('mousemove', (e) => {
    const o = looks.get('m');
    if (!o) return;
    C.drag(e.clientX - o.x, e.clientY - o.y);
    o.x = e.clientX;
    o.y = e.clientY;
  });
  addEventListener('mouseup', () => looks.delete('m'));
  canvas.addEventListener('wheel', (e) => C.zoom(e.deltaY > 0 ? 1.08 : 0.92), { passive: true });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // ── botones ──
  const hold = { attack: false, guard: false };
  for (const b of root.querySelectorAll('.acciones button')) {
    const a = b.dataset.a,
      h = b.dataset.hold;
    const down = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      snd.init();
      b.classList.add('pulsado');
      if (h) hold[h] = true;
      if (a === 'attack') hold.attack = true;
      if (a) G.action(a);
    };
    const up = (ev) => {
      b.classList.remove('pulsado');
      if (h) hold[h] = false;
      if (a === 'attack') hold.attack = false;
    };
    b.addEventListener('touchstart', down, { passive: false });
    b.addEventListener('touchend', up);
    b.addEventListener('touchcancel', up);
    b.addEventListener('mousedown', down);
    b.addEventListener('mouseup', up);
    b.addEventListener('mouseleave', up);
  }
  for (const b of root.querySelectorAll('.arriba button'))
    b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      snd.init();
      snd.play('ui');
      const k = b.dataset.ui;
      if (k === 'cam') camCycle();
      else toggle(k === 'menu' ? 'pausa' : k === 'inv' ? 'equipo' : 'mapa');
    });
  function camCycle() {
    const k = C.cycle();
    S.cam = k;
    G.toast?.(`Vista ${PRESETS[k].label.toLowerCase()}`);
    G.msg = `Vista ${PRESETS[k].label.toLowerCase()} · arrastra para girar, pellizca o usa la rueda para acercar`;
    G.msgUntil = G.t + 2.2;
  }

  // ── teclado ──
  const KEYMAP = { KeyJ: 'attack', KeyK: 'heavy', Space: 'jump', KeyC: 'crouch', ShiftLeft: 'dodge', ShiftRight: 'dodge', KeyE: 'use', KeyQ: 'skill', KeyG: 'egida', KeyR: 'drink' };
  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    snd.init();
    if (e.code === 'Escape') {
      if (U.open) close();
      else toggle('pausa');
      return;
    }
    if (e.code === 'KeyI') return toggle('equipo');
    if (e.code === 'KeyM') return toggle('mapa');
    if (e.code === 'KeyV') return camCycle();
    if (e.code === 'KeyT') return C.recenter(p);
    if (U.open) return;
    keys.add(e.code);
    if (KEYMAP[e.code]) {
      G.action(KEYMAP[e.code]);
      if (e.code === 'KeyJ') hold.attack = true;
      e.preventDefault();
    }
    if (e.code === 'KeyF') hold.guard = true;
  });
  addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'KeyJ') hold.attack = false;
    if (e.code === 'KeyF') hold.guard = false;
  });
  addEventListener('blur', () => {
    keys.clear();
    hold.attack = hold.guard = false;
  });
  canvas.addEventListener('dblclick', () => G.action('attack'));

  // ── minimapa ──
  const N = W.N,
    O = W.O;
  const mapC = document.createElement('canvas');
  mapC.width = mapC.height = N;
  const mctx = mapC.getContext('2d');
  const img = mctx.createImageData(N, N);
  const COL = {
    [MAT.losa]: [150, 140, 122],
    [MAT.tierra]: [122, 96, 66],
    [MAT.hierba]: [92, 112, 58],
    [MAT.tablas]: [140, 100, 62],
    [MAT.agua]: [70, 110, 120],
    [MAT.grava]: [128, 120, 104],
    [MAT.noble]: [176, 160, 120],
  };
  S.mapas ??= {};
  function paint(x0, z0, x1, z1) {
    const d = img.data;
    for (let z = max(0, z0); z <= min(N - 1, z1); z++)
      for (let x = max(0, x0); x <= min(N - 1, x1); x++) {
        const c = z * N + x,
          o = c * 4;
        const known = L.explored[c],
          charted = S.mapas[W.sec[c]];
        if (W.floor[c] && (known || charted)) {
          const col = COL[W.mat[c]] || COL[0];
          const k = known ? 1 : 0.5;
          d[o] = col[0] * k;
          d[o + 1] = col[1] * k;
          d[o + 2] = col[2] * k;
          d[o + 3] = 255;
        } else if (!W.floor[c] && near(x, z, known)) {
          d[o] = 34;
          d[o + 1] = 30;
          d[o + 2] = 26;
          d[o + 3] = 255;
        } else d[o + 3] = 0;
      }
    mctx.putImageData(img, 0, 0);
  }
  // Los muros que bordean lo conocido se dibujan como contorno.
  function near(x, z) {
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const xx = x + i,
          zz = z + j;
        if (xx < 0 || zz < 0 || xx >= N || zz >= N) continue;
        const c = zz * N + xx;
        if (W.floor[c] && (L.explored[c] || S.mapas[W.sec[c]])) return true;
      }
    return false;
  }
  U.mapDirty = (x, z, r = 26) => paint(floor(x + O - r), floor(z + O - r), floor(x + O + r), floor(z + O + r));
  U.mapAll = () => paint(0, 0, N - 1, N - 1);
  U.mapAll();
  const mini = q('#mini'),
    m2 = mini.getContext('2d');
  const thing = W.things;
  function marks(ctx, s, full) {
    // Talleres, hogata, refugios, cofres abiertos o vistos, puertas y jefes caídos.
    const dot = (x, z, col, r = 3, shape = 'o') => {
      const c = index(x, z);
      if (!full && !L.explored[c]) return;
      if (full && !L.explored[c] && !S.mapas[W.sec[c]]) return;
      ctx.fillStyle = col;
      ctx.beginPath();
      if (shape === 'o') ctx.arc(x * s, z * s, r, 0, 2 * PI);
      else ctx.rect(x * s - r, z * s - r, r * 2, r * 2);
      ctx.fill();
    };
    for (const t of thing) {
      if (t.k === 'hogata' || t.k === 'refugio') dot(t.x, t.z, '#ffb347', 4);
      else if (t.k === 'tienda') dot(t.x, t.z, '#e8d6a8', 3, 's');
      else if (t.k === 'altar' || t.k === 'fuente') dot(t.x, t.z, '#8fd0ff', 2.5);
    }
    for (const c of W.chests) if (L.explored[index(c.x, c.z)]) dot(c.x, c.z, G.opened.has(c.id) ? '#6b5d48' : '#ffd86b', 2.6, 's');
    for (const d of W.doors) if (!W.opened.has(d.id) && !d.secret) dot((d.x0 + d.x1) / 2, (d.z0 + d.z1) / 2, '#c08a4a', 3, 's');
    for (const e of G.enemies) if (e.boss && e.hp > 0 && e.state === 'chase') dot(e.x, e.z, '#ff5a4a', 4);
  }
  function drawMini() {
    const R = 150,
      s = 4.2;
    m2.clearRect(0, 0, 300, 300);
    m2.save();
    m2.beginPath();
    m2.arc(R, R, R - 4, 0, 2 * PI);
    m2.clip();
    m2.fillStyle = 'rgba(14,11,8,.72)';
    m2.fillRect(0, 0, 300, 300);
    m2.translate(R, R);
    m2.rotate(C.yaw);
    m2.translate(-p.x * s, -p.z * s);
    m2.imageSmoothingEnabled = false;
    m2.drawImage(mapC, -O * s, -O * s, N * s, N * s);
    marks(m2, s, false);
    for (const e of G.enemies) {
      if (!e.active || e.hp <= 0 || e.hidden || e.B.dummy || e.B.calm) continue;
      if (hypot(e.x - p.x, e.z - p.z) > 22 || !G.sees(p, e)) continue;
      m2.fillStyle = e.state === 'chase' ? '#ff6a50' : '#d8a070';
      m2.beginPath();
      m2.arc(e.x * s, e.z * s, e.boss ? 5 : 3, 0, 2 * PI);
      m2.fill();
    }
    m2.translate(p.x * s, p.z * s);
    m2.rotate(PI - p.angle);
    m2.fillStyle = '#fff2cf';
    m2.strokeStyle = '#2a1c0c';
    m2.lineWidth = 2;
    m2.beginPath();
    m2.moveTo(0, -11);
    m2.lineTo(7, 8);
    m2.lineTo(0, 4);
    m2.lineTo(-7, 8);
    m2.closePath();
    m2.stroke();
    m2.fill();
    m2.restore();
    m2.strokeStyle = 'rgba(232,201,138,.65)';
    m2.lineWidth = 3;
    m2.beginPath();
    m2.arc(R, R, R - 4, 0, 2 * PI);
    m2.stroke();
    // Norte
    const nx = R + sin(C.yaw + PI) * -(R - 16),
      nz = R + cos(C.yaw + PI) * -(R - 16);
    m2.fillStyle = '#e8c98a';
    m2.font = 'bold 22px Georgia';
    m2.textAlign = 'center';
    m2.textBaseline = 'middle';
    m2.fillText('N', R - sin(C.yaw) * (R - 18), R - cos(C.yaw) * (R - 18));
    void nx, nz;
  }
  mini.addEventListener('click', () => toggle('mapa'));

  // ── números de daño ──
  const numsEl = q('#nums');
  const pool = [];
  for (let i = 0; i < 28; i++) {
    const s = document.createElement('span');
    s.style.display = 'none';
    numsEl.appendChild(s);
    pool.push(s);
  }

  // ── paneles ──
  function toggle(k) {
    if (U.open === k) return close();
    open(k);
  }
  function close() {
    U.open = null;
    panel.hidden = true;
    panel.innerHTML = '';
    G.shop = null;
    U.paused = false;
  }
  U.close = close;
  function open(k, arg) {
    U.open = k;
    U.paused = k !== 'tienda' || true;
    panel.hidden = false;
    hold.attack = hold.guard = false;
    stick.x = stick.y = 0;
    render(k, arg);
  }
  U.openShop = (sid, t) => open('tienda', { sid, t, tab: 'basico' });
  let state = {};
  function render(k, arg = state.arg) {
    state = { k, arg };
    let h = '';
    if (k === 'pausa') h = pausa();
    else if (k === 'equipo') h = equipo(arg);
    else if (k === 'mapa') h = '<canvas id="mapa"></canvas>';
    else if (k === 'tienda') h = tienda(arg);
    panel.innerHTML = `<div class="hoja ${k}"><button class="cerrar" data-x>${svg('x')}</button>${h}</div>`;
    if (k === 'mapa') drawMap();
  }
  panel.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-x],[data-do]');
    if (!b) return;
    snd.play('ui');
    if (b.dataset.x !== undefined) return close();
    const [act, v, w] = b.dataset.do.split('|');
    doAct(act, v, w);
  });
  function doAct(act, v, w) {
    const st = state.arg || {};
    switch (act) {
      case 'cont':
        return close();
      case 'save':
        G.save();
        G.msg = 'Partida guardada';
        G.msgUntil = G.t + 2;
        return close();
      case 'cam':
        C.setPreset(v);
        S.cam = v;
        return render('pausa');
      case 'snd':
        snd.on = !snd.on;
        S.mute = !snd.on;
        return render('pausa');
      case 'q':
        deps.setQuality?.(v);
        S.quality = v;
        return render('pausa');
      case 'quit':
        G.save();
        location.href = 'index.html';
        return;
      case 'tab':
        return render(state.k, { ...st, tab: v });
      case 'eq':
        if (G.equip(v)) snd.play('pickup');
        return render(state.k, st);
      case 'uneq':
        G.unequip(v);
        return render(state.k, st);
      case 'set': {
        const pcs = suit(v);
        for (const id of Object.values(pcs)) G.equip(id);
        snd.play('pickup');
        return render(state.k, st);
      }
      case 'buy': {
        const price = +w;
        if (S.fichas < price) return msg('No te llegan las fichas');
        S.fichas -= price;
        for (const id of v.split(',')) G.owned.add(id);
        snd.play('buy');
        G.save();
        return render(state.k, st);
      }
      case 'up': {
        const n = S.mejoras[v] || 0,
          cf = 40 * (n + 1),
          ch = n + 1;
        if (n >= 3) return;
        if (S.fichas < cf || (S.mats.hierro || 0) < ch) return msg(`Hacen falta ${cf} fichas y ${ch} de hierro`);
        S.fichas -= cf;
        S.mats.hierro -= ch;
        S.mejoras[v] = n + 1;
        G.refresh();
        snd.play('buy');
        G.save();
        return render(state.k, st);
      }
      case 'tonico': {
        if (v === 'craft') {
          if ((S.mats.hierbas || 0) < 2 || S.fichas < 5) return msg('Mara necesita 2 hierbas y 5 fichas');
          S.mats.hierbas -= 2;
          S.fichas -= 5;
        } else {
          if (S.fichas < 30) return msg('Un tónico cuesta 30 fichas');
          S.fichas -= 30;
        }
        S.tonicos++;
        snd.play('drink');
        return render(state.k, st);
      }
      case 'flechas':
        if (S.fichas < 12) return msg('Diez flechas cuestan 12 fichas');
        S.fichas -= 12;
        S.flechas += 10;
        snd.play('buy');
        return render(state.k, st);
      case 'hierro':
        if (S.fichas < 15) return msg('El hierro cuesta 15 fichas');
        S.fichas -= 15;
        S.mats.hierro = (S.mats.hierro || 0) + 1;
        snd.play('buy');
        return render(state.k, st);
      case 'vender': {
        const n = S.mats[v] || 0;
        if (!n) return;
        S.mats[v] = 0;
        S.fichas += n * (PRECIO_MAT[v] || 2);
        snd.play('buy');
        return render(state.k, st);
      }
      case 'carta': {
        if (S.fichas < 45) return msg('Cada carta cuesta 45 fichas');
        S.fichas -= 45;
        S.mapas[v] = 1;
        U.mapAll();
        snd.play('buy');
        G.save();
        return render(state.k, st);
      }
    }
  }
  function msg(t) {
    G.msg = t;
    G.msgUntil = G.t + 2.4;
    const m = $('.hoja .msg', panel);
    if (m) m.textContent = t;
  }
  function pausa() {
    const pre = Object.entries(PRESETS)
      .map(([k, v]) => `<button data-do="cam|${k}" class="${C.preset === k ? 'si' : ''}">${v.label}</button>`)
      .join('');
    return `<h2>Pausa</h2>
      <div class="col"><button data-do="cont">Continuar</button><button data-do="save">Guardar ahora</button></div>
      <h3>Cámara</h3><div class="fila">${pre}</div>
      <p class="ayuda">Arrastra con un dedo (o el ratón) para girar · pellizca o rueda para acercar · T recoloca detrás</p>
      <h3>Opciones</h3><div class="fila"><button data-do="snd">Sonido: ${snd.on ? 'sí' : 'no'}</button>
      <button data-do="q|alta" class="${(S.quality || 'alta') === 'alta' ? 'si' : ''}">Calidad alta</button><button data-do="q|baja" class="${S.quality === 'baja' ? 'si' : ''}">Calidad ligera</button></div>
      <h3>Controles</h3><p class="ayuda">WASD mover · J atacar (K fuerte) · F guardia · Mayús esquivar · Espacio saltar/trepar · C agacharse · E usar · Q Golpe del Alba · G Égida · R tónico · I equipo · M mapa · V vista</p>
      <div class="col"><button class="flojo" data-do="quit">Guardar y volver al menú principal</button></div>`;
  }
  function weaponLine(id, eqd, extra = '') {
    const d = WEAPON_DEFS[id];
    if (!d) return '';
    const m = mount(id);
    const up = S.mejoras[id] ? ` +${S.mejoras[id]}` : '';
    return `<div class="it t${d.tier || 1} ${eqd ? 'eq' : ''}"><div><b>${esc(d.name)}${up}</b><span>${FAM[d.family] || d.family} · ${TIER[d.tier || 1]}${m.ranged ? (m.magic ? ' · a distancia, gasta maná' : ' · a distancia, gasta flechas') : ''}</span>
      <span class="st">daño ${Math.round(d.stats?.dmg || 24)} · rapidez ${(d.stats?.speed || 1).toFixed(2)}${d.stats?.reach ? ' · alcance ' + d.stats.reach.toFixed(1) : ''}</span></div>${extra}</div>`;
  }
  function armorLine(id, eqd, extra = '') {
    const a = ARMOR[id];
    if (!a) return '';
    return `<div class="it t${a.tier || 1} ${eqd ? 'eq' : ''}"><div><b>${esc(a.name)}</b><span>${SLOTS.find((s) => s[0] === a.slot)?.[1] || a.slot} · ${TIER[a.tier || 1]} · defensa ${Math.round((a.red || 0.05) * 100)}</span></div>${extra}</div>`;
  }
  function equipo(arg = {}) {
    const tab = arg.tab || 'equipo';
    const ST = G.stats;
    const tabs = [
      ['equipo', 'Equipo'],
      ['armas', 'Armas'],
      ['armaduras', 'Armaduras'],
      ['bolsa', 'Bolsa'],
    ]
      .map(([k, l]) => `<button data-do="tab|${k}" class="${tab === k ? 'si' : ''}">${l}</button>`)
      .join('');
    let body = '';
    if (tab === 'equipo') {
      body = `<div class="resumen"><span>Daño <b>${Math.round(ST.dmg)}</b></span><span>Defensa <b>${Math.round(ST.red * 100)} %</b></span><span>Carga <b>${ST.load}</b></span><span>Vida <b>${ST.hpMax}</b></span></div>
        ${weaponLine(p.wid, true)}
        ${p.shield ? weaponLine(p.shield, true, `<button data-do="uneq|shield">Quitar</button>`) : '<div class="it vacio">Sin escudo</div>'}
        ${SLOTS.map(([k, l]) => (p.armor[k] ? armorLine(p.armor[k], true, `<button data-do="uneq|${k}">Quitar</button>`) : `<div class="it vacio">${l}: nada</div>`)).join('')}`;
    } else if (tab === 'armas') {
      body = [...G.owned]
        .filter((id) => WEAPON_DEFS[id])
        .sort((a, b) => (WEAPON_DEFS[b].tier || 0) - (WEAPON_DEFS[a].tier || 0))
        .map((id) => weaponLine(id, id === p.wid || id === p.shield, id === p.wid ? '<i>En mano</i>' : id === p.shield ? '<button data-do="uneq|shield">Quitar</button>' : `<button data-do="eq|${id}">Equipar</button>`))
        .join('');
    } else if (tab === 'armaduras') {
      body = SLOTS.map(
        ([k, l]) =>
          `<h3>${l}</h3>` +
          [...G.owned]
            .filter((id) => ARMOR[id]?.slot === k)
            .map((id) => armorLine(id, p.armor[k] === id, p.armor[k] === id ? `<button data-do="uneq|${k}">Quitar</button>` : `<button data-do="eq|${id}">Poner</button>`))
            .join(''),
      ).join('');
    } else {
      const mats = Object.entries(S.mats).filter(([, n]) => n > 0);
      body = `<div class="resumen"><span>Fichas <b>${S.fichas}</b></span><span>Tónicos <b>${S.tonicos}</b></span><span>Flechas <b>${S.flechas}</b></span><span>Sellos <b>${S.sellos}/3</b></span></div>
        <h3>Materiales</h3>${mats.length ? mats.map(([k, n]) => `<div class="it"><div><b>${MATS[k] || k}</b><span>${n}</span></div></div>`).join('') : '<p class="ayuda">Recoge hierbas, cristal, mineral y madera en los sectores, y los restos de las criaturas.</p>'}
        <h3>Progreso</h3><p class="ayuda">Nivel ${S.lvl} · ${S.xp} de experiencia · día ${S.day} · ${G.killed.size} criaturas abatidas · ${G.opened.size} de ${W.chests.length} cofres</p>`;
    }
    return `<h2>${esc(S.name)} · nivel ${S.lvl}</h2><div class="fila tabs">${tabs}</div><div class="lista">${body}</div>`;
  }
  const NPC = {
    herreria: ['Brann', '«Trae hierro y fichas y esa hoja cortará como el primer día. O mejor.»'],
    botica: ['Mara', '«Dos manojos de hierbas y te preparo un tónico. Si no tienes, te lo vendo.»'],
    cartografia: ['Teo', '«Cada sector tiene su carta. Lo que no has pisado, lo dibujo yo.»'],
    almacen: ['Silas', '«Flechas, hierro y trueque. Lo que encuentres ahí fuera, aquí vale algo.»'],
    armeria: ['Armería de pruebas', 'Prueba cualquier pieza: cada conjunto puede mezclarse con los demás. Lo básico es gratis; lo avanzado se compra; lo excepcional se gana.'],
  };
  function tienda(arg) {
    const sid = arg.sid;
    const [who, line] = NPC[sid] || ['', ''];
    let body = '';
    if (sid === 'herreria') {
      const ws = [...G.owned].filter((id) => WEAPON_DEFS[id] && WEAPON_DEFS[id].family !== 'escudo');
      ws.sort((a, b) => (b === p.wid) - (a === p.wid));
      body = `<p class="ayuda">Cada mejora suma un 12 % de daño. Hasta tres por arma. Tienes ${S.fichas} fichas y ${S.mats.hierro || 0} de hierro.</p>` + ws.map((id) => {
        const n = S.mejoras[id] || 0;
        return weaponLine(id, id === p.wid, n >= 3 ? '<i>Al máximo</i>' : `<button data-do="up|${id}">Mejorar · ${40 * (n + 1)} f + ${n + 1} hierro</button>`);
      }).join('');
    } else if (sid === 'botica') {
      body = `<p class="ayuda">Tónicos: ${S.tonicos} · Hierbas: ${S.mats.hierbas || 0} · Fichas: ${S.fichas}</p>
        <div class="it"><div><b>Preparar tónico</b><span>2 hierbas + 5 fichas · cura 55</span></div><button data-do="tonico|craft">Preparar</button></div>
        <div class="it"><div><b>Comprar tónico</b><span>30 fichas</span></div><button data-do="tonico|buy">Comprar</button></div>`;
    } else if (sid === 'cartografia') {
      body = `<p class="ayuda">Una carta dibuja el sector entero en tu mapa (lo no visitado, en tono apagado).</p>` + SECTORS.filter((s) => s.n > 0)
        .map((s) => `<div class="it ${S.mapas[s.n] ? 'eq' : ''}"><div><b>${s.name}</b><span>Sector ${s.n}</span></div>${S.mapas[s.n] ? '<i>Cartografiado</i>' : `<button data-do="carta|${s.n}">45 fichas</button>`}</div>`)
        .join('');
    } else if (sid === 'almacen') {
      const mats = Object.entries(S.mats).filter(([k, n]) => n > 0 && k !== 'hierbas');
      body = `<p class="ayuda">Fichas: ${S.fichas} · Flechas: ${S.flechas}</p>
        <div class="it"><div><b>Diez flechas</b><span>12 fichas</span></div><button data-do="flechas">Comprar</button></div>
        <div class="it"><div><b>Hierro</b><span>15 fichas · para la herrería</span></div><button data-do="hierro">Comprar</button></div>
        <h3>Vender</h3>${mats.length ? mats.map(([k, n]) => `<div class="it"><div><b>${MATS[k] || k} × ${n}</b><span>${PRECIO_MAT[k] || 2} fichas cada uno</span></div><button data-do="vender|${k}">Vender</button></div>`).join('') : '<p class="ayuda">Nada que vender todavía.</p>'}`;
    } else if (sid === 'armeria') {
      const tab = arg.tab || 'basico',
        T = ARMERIA[tab];
      const tabs = Object.entries(ARMERIA)
        .map(([k, v]) => `<button data-do="tab|${k}" class="${tab === k ? 'si' : ''}">${v.label}</button>`)
        .join('');
      const sets = T.armor
        .map((sid2) => {
          const pcs = suit(sid2),
            ids = Object.values(pcs).filter((id) => ARMOR[id]);
          const have = ids.filter((id) => G.owned.has(id));
          const wearing = ids.length && ids.every((id) => Object.values(p.armor).includes(id));
          let act;
          if (have.length === ids.length) act = wearing ? '<i>Puesto</i>' : `<button data-do="set|${sid2}">Ponerse el conjunto</button>`;
          else if (T.price > 0) act = `<button data-do="buy|${ids.filter((id) => !G.owned.has(id)).join(',')}|${T.price * (ids.length - have.length)}">Comprar · ${T.price * (ids.length - have.length)} f</button>`;
          else if (T.price === 0) act = `<button data-do="buy|${ids.join(',')}|0">Tomar</button>`;
          else act = `<i>Se gana: ${esc(ORIGEN[sid2] || 'explorando')}</i>`;
          const pieces = ids
            .map((id) => {
              const on = Object.values(p.armor).includes(id);
              return G.owned.has(id) ? `<button data-do="${on ? 'uneq|' + ARMOR[id].slot : 'eq|' + id}" class="pz ${on ? 'si' : ''}">${esc(aname(id))}</button>` : `<span class="pz no">${esc(aname(id))}</span>`;
            })
            .join('');
          return `<div class="conj"><div class="cab"><b>${esc(SET_NAME(sid2))}</b>${act}</div><div class="pzs">${pieces}</div></div>`;
        })
        .join('');
      const ws = T.weapons
        .filter((id) => WEAPON_DEFS[id])
        .map((id) => {
          const own = G.owned.has(id),
            on = id === p.wid || id === p.shield;
          let act;
          if (own) act = on ? '<i>Equipado</i>' : `<button data-do="eq|${id}">Probar</button>`;
          else if (T.price > 0) act = `<button data-do="buy|${id}|${T.price}">Comprar · ${T.price} f</button>`;
          else if (T.price === 0) act = `<button data-do="buy|${id}|0">Tomar</button>`;
          else act = `<i>Se gana: ${esc(ORIGEN[id] || 'cofres de alto escalón')}</i>`;
          return weaponLine(id, on, act);
        })
        .join('');
      body = `<div class="fila tabs">${tabs}</div><p class="ayuda">Fichas: ${S.fichas}. Las piezas se combinan libremente: cambia sólo el casco o sólo las botas.</p><h3>Conjuntos</h3>${sets}<h3>Armas y escudos</h3>${ws}`;
    }
    return `<h2>${esc(arg.t?.label || who)}</h2><p class="voz"><b>${esc(who)}</b> ${esc(line)}</p><p class="msg"></p><div class="lista">${body}</div>`;
  }
  function drawMap() {
    const cv = $('#mapa', panel);
    const w = min(innerWidth * 0.92, innerHeight * 0.84) | 0;
    cv.width = cv.height = w * 2;
    cv.style.width = cv.style.height = w + 'px';
    const c = cv.getContext('2d'),
      s = (w * 2) / N;
    c.fillStyle = '#120e0a';
    c.fillRect(0, 0, w * 2, w * 2);
    c.imageSmoothingEnabled = false;
    c.drawImage(mapC, 0, 0, N * s, N * s);
    c.save();
    c.translate(O * s, O * s);
    marks(c, s, true);
    c.fillStyle = '#fff2cf';
    c.beginPath();
    c.arc(p.x * s, p.z * s, 6, 0, 2 * PI);
    c.fill();
    c.strokeStyle = '#fff2cf';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(p.x * s, p.z * s);
    c.lineTo((p.x + sin(p.angle) * 4) * s, (p.z + cos(p.angle) * 4) * s);
    c.stroke();
    c.font = `${Math.round(w / 30)}px Georgia`;
    c.textAlign = 'center';
    for (const sc of SECTORS) {
      const x = sc.bx * W.B,
        z = sc.bz * W.B;
      const known = S.mapas[sc.n] || L.explored[index(x, z)] || [...Array(9)].some((_, i) => L.explored[index(x - 12 + (i % 3) * 12, z - 12 + floor(i / 3) * 12)]);
      if (!known && sc.n) continue;
      c.fillStyle = 'rgba(0,0,0,.55)';
      c.fillText(sc.name, x * s + 2, z * s + 2);
      c.fillStyle = '#e8c98a';
      c.fillText(sc.name, x * s, z * s);
    }
    c.restore();
  }

  // ── actualización por fotograma ──
  let tMini = 0,
    tCtx = 0,
    lastHp = p.hp;
  U.update = (dt, project) => {
    // Movimiento: teclado o mando, relativo a la cámara.
    let jx = stick.x,
      jy = stick.y;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) jx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) jx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) jy -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) jy += 1;
    const l = hypot(jx, jy);
    if (l > 1) (jx /= l), (jy /= l);
    const [wx, wz] = U.open ? [0, 0] : C.toWorld(jx, jy);
    G.input.x = wx;
    G.input.z = wz;
    G.input.attack = hold.attack;
    G.input.guard = hold.guard;
    const ST = G.stats;
    hp.style.width = (100 * max(0, p.hp)) / ST.hpMax + '%';
    hpT.textContent = `${max(0, round(p.hp))} / ${ST.hpMax}`;
    st.style.width = (100 * p.st) / ST.stMax + '%';
    mn.style.width = (100 * p.mana) / ST.manaMax + '%';
    xp.style.width = (100 * S.xp) / (60 + (S.lvl - 1) * 55) + '%';
    if (p.hp < lastHp - 0.5) {
      hurtEl.classList.remove('on');
      void hurtEl.offsetWidth;
      hurtEl.classList.add('on');
    }
    lastHp = p.hp;
    root.classList.toggle('critico', p.hp < ST.hpMax * 0.25);
    q('#hNm').textContent = S.name;
    q('#hLv').textContent = `Nivel ${S.lvl}`;
    q('#hWp').textContent = wname(p.wid) + (S.mejoras[p.wid] ? ` +${S.mejoras[p.wid]}` : '') + (p.shield ? ' · ' + wname(p.shield) : '');
    q('#hBag').textContent = `${S.fichas} fichas · ${ST.ranged && !ST.magic ? S.flechas + ' flechas · ' : ''}${S.sellos}/3 sellos`;
    q('#hTon').textContent = S.tonicos;
    q('#hHora').textContent = horaTexto(S.hour) + (G.night() ? ' · noche' : '');
    q('#hSec').textContent = sectorOf(p.x, p.z).name;
    q('#hCam').textContent = PRESETS[C.preset].label[0];
    q('.skill').classList.toggle('off', S.lvl < 2 || p.skillCd > 0 || p.mana < 22);
    q('.egida').classList.toggle('off', S.lvl < 4 || p.egidaCd > 0 || p.mana < 30);
    q('.skill').hidden = S.lvl < 2;
    q('.egida').hidden = S.lvl < 4;
    q('.skill .cd').style.height = (p.skillCd / 6) * 100 + '%';
    q('.egida .cd').style.height = ((p.egidaCd || 0) / 25) * 100 + '%';
    q('.guard').classList.toggle('si', p.guard);
    q('.crouch').classList.toggle('si', p.crouch);
    // Botón contextual.
    if ((tCtx -= dt) <= 0) {
      tCtx = 0.12;
      const c = G.context();
      useB.hidden = !c;
      if (c) useT.textContent = c.label;
    }
    // Aviso.
    const on = G.t < G.msgUntil;
    if (on && toast.textContent !== G.msg) toast.textContent = G.msg;
    toast.classList.toggle('on', on);
    // Jefe.
    const b = G.boss;
    bossEl.hidden = !b || b.hp <= 0;
    if (b && b.hp > 0) {
      q('#jefe b').textContent = b.name + (b.exposed > 0 ? ' · ¡expuesto!' : '');
      bossBar.style.width = (100 * b.hp) / b.max + '%';
    }
    // Minimapa a 12 Hz.
    if ((tMini -= dt) <= 0) {
      tMini = 0.083;
      drawMini();
    }
    // Números.
    let i = 0;
    for (const n of G.numbers) {
      if (i >= pool.length) break;
      const sc = project(n.x, n.y + (G.t - n.t) * 0.9, n.z);
      if (!sc) continue;
      const el = pool[i++];
      el.style.display = '';
      el.textContent = n.v;
      el.className = n.me ? 'yo' : n.crit ? 'crit' : n.train ? 'pr' : '';
      el.style.transform = `translate(${sc[0]}px,${sc[1]}px) translate(-50%,-50%)`;
      el.style.opacity = 1 - (G.t - n.t) / 1.1;
    }
    for (; i < pool.length; i++) pool[i].style.display = 'none';
  };
  U.isOpen = () => !!U.open;
  return U;
}
