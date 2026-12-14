import { stock, label, suit, sets, slots, classes, equipClass, weapon } from './actors.js';
import { clamp, X, Z, N, index } from './plan.js';
const $ = (id) => document.getElementById(id);
const text = (el, v) => {
  if (el.textContent !== v) el.textContent = v;
};
let ctx;
export function tone(hz, len) {
  if (!ctx) return;
  const now = ctx.currentTime;
  for (let i = 1; i <= 2; i++) {
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = i === 1 ? 'triangle' : 'sine';
    o.frequency.setValueAtTime(hz * (i === 1 ? 1 : 1.506), now);
    o.frequency.exponentialRampToValueAtTime(hz * (hz < 256 ? 0.55 : 1.09) * i, now + len);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.108 / i, now + 0.017);
    g.gain.exponentialRampToValueAtTime(0.0001, now + len);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(now + len);
  }
}
export function ui(g, env, profile, stats) {
  const { p, input } = g,
    kit = $('kit'),
    pad = $('pad'),
    thumb = pad.querySelector('div'),
    map = $('map').getContext('2d');
  function fields() {
    text($('report'), stats.report());
    text(
      $('info'),
      p.role +
        '   ·   ' +
        (p.damage + p.bonus) +
        ' de daño   ·   ' +
        p.potions +
        ' tónicos   ·   ' +
        (p.magic ? 'Nova astral' : p.ranged ? 'Lluvia de flechas' : 'Tajo circular') +
        ' (R) · equipo temporal',
    );
    const box = $('fields');
    box.replaceChildren();
    function field(title, options, value, apply) {
      const el = document.createElement('label'),
        list = document.createElement('select');
      el.textContent = title;
      for (const [id, name] of options) list.add(new Option(name, id, false, id === value));
      el.append(list);
      box.append(el);
      list.onchange = () => {
        apply(list.value);
        fields();
      };
    }
    const opts = (ids) => [...new Set(ids)].map((id) => [id, label(id)]);
    const ids = Object.values(stock).slice(0, 6).flat();
    if (p.won) ids.push('aguja_alba');
    field('Arma', opts(ids), p.id, (id) => weapon(p, id));
    field('Escudo', opts(['', ...stock.Escudos]), p.shieldId, (id) => (p.shieldId = id));
    field(
      'Conjunto',
      [['', 'Por piezas'], ['viajero', 'Viajero'], ...Object.entries(sets).map(([k, v]) => [v, k])],
      '',
      (id) => (p.armor = id === 'viajero' ? {} : suit(id)),
    );
    for (const [k, s] of Object.entries(slots)) {
      const a = Object.values(sets).map((id) => suit(id)[k]);
      field(
        s,
        opts(['', ...a, ...(k === 'head' ? stock.Tocados : [])]),
        p.armor[k],
        (id) => (p.armor[k] = id),
      );
    }
  }
  for (const role of Object.keys(classes)) {
    const btn = document.createElement('button');
    text(btn, role);
    btn.onclick = () => {
      equipClass(p, role);
      fields();
    };
    $('roles').append(btn);
  }
  const held = new Set(),
    drag = new Map();
  let stick = null,
    x = 0,
    z = 0,
    pinch;
  function travel() {
    const X = x + held.has('KeyD') - held.has('KeyA'),
      Z = z + held.has('KeyS') - held.has('KeyW'),
      k = Math.max(1, Math.hypot(X, Z));
    const c = Math.cos(input.yaw),
      s = Math.sin(input.yaw);
    input.x = (X * c + Z * s) / k;
    input.z = (Z * c - X * s) / k;
  }
  function reset() {
    stick = null;
    x = z = 0;
    drag.clear();
    held.clear();
    input.attack = false;
    thumb.style.transform = '';
    travel();
  }
  function toggle() {
    reset();
    if (kit.open) kit.close();
    else {
      fields();
      kit.showModal();
    }
  }
  $('close').onclick = $('resume').onclick = $('bag').onclick = toggle;
  $('restart').onclick = () => {
    stats.reset();
    text($('report'), stats.report());
  };
  $('rate').onclick = () => {
    text($('rate'), profile(true));
    text($('report'), stats.report());
  };
  text($('rate'), profile(false));
  const codes = { KeyF: 'attack', KeyR: 'skill', KeyH: 'drink', KeyQ: 'dodge', Space: 'use', KeyE: 'use' };
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyI' && !e.repeat) return toggle();
    if (kit.open || e.repeat) return;
    if (e.code === 'Escape') return toggle();
    if (codes[e.code]) {
      e.preventDefault();
      g.action(codes[e.code]);
      if (e.code === 'KeyF') input.attack = true;
    }
    held.add(e.code);
    travel();
  });
  addEventListener('keyup', (e) => {
    held.delete(e.code);
    if (e.code === 'KeyF') input.attack = false;
    travel();
  });
  addEventListener('blur', reset);
  addEventListener(
    'pointerdown',
    () => {
      try {
        ctx ??= new AudioContext();
        if (ctx.state === 'suspended') ctx.resume();
      } catch {}
    },
    true,
  );
  for (const id of ['drink', 'use', 'attack', 'skill', 'dodge']) {
    $(id).onpointerdown = (e) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      g.action(id);
      if (id === 'attack') input.attack = true;
    };
    if (id === 'attack') $(id).onlostpointercapture = () => (input.attack = false);
  }
  pad.onpointerdown = (e) => {
    pad.setPointerCapture(e.pointerId);
    stick = e.pointerId;
    pad.onpointermove(e);
  };
  pad.onpointermove = (e) => {
    if (e.pointerId !== stick) return;
    const b = pad.getBoundingClientRect(),
      r = b.width * 0.34;
    let a = e.clientX - b.x - b.width / 2,
      h = e.clientY - b.y - b.height / 2,
      k = Math.max(r, Math.hypot(a, h));
    x = a / k;
    z = h / k;
    thumb.style.transform = 'translate(' + x * r + 'px,' + z * r + 'px)';
    travel();
  };
  pad.onlostpointercapture = () => {
    stick = null;
    x = z = 0;
    thumb.style.transform = '';
    travel();
  };
  const world = $('world');
  input.zoom = 1;
  world.onwheel = (e) => {
    input.zoom = clamp(input.zoom + e.deltaY * 0.0007, 0.675, 1.21);
  };
  world.onpointerdown = (e) => {
    world.setPointerCapture(e.pointerId);
    drag.set(e.pointerId, e);
    pinch = 0;
  };
  world.onpointermove = (e) => {
    const last = drag.get(e.pointerId);
    if (!last) return;
    drag.set(e.pointerId, e);
    if (drag.size === 1) {
      input.yaw -= ((e.clientX - last.clientX) * 4.81) / innerWidth;
      travel();
    } else {
      const [a, b] = drag.values(),
        d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (pinch && d > 0) input.zoom = clamp((input.zoom * pinch) / d, 0.675, 1.21);
      pinch = d;
    }
  };
  world.onlostpointercapture = (e) => drag.delete(e.pointerId);
  let lastMap = -1;
  function update() {
    text($('goal'), g.goal());
    text($('keys'), (p.key ? 1 : 0) + ' / 1');
    for (const [id, h] of [
      ['life', p.health],
      ['energy', p.stamina],
      ['mana', p.mana],
    ])
      $(id).style.transform = 'scaleX(' + h * 0.01 + ')';
    $('mana').hidden = !p.magic;
    $('skill').style.opacity = p.skill ? 0.3 : 1;
    const a = g.context();
    text($('use'), a);
    $('use').classList.toggle('ready', a !== 'Saltar');
    text($('drink').lastElementChild, String(p.potions));
    $('hud').style.boxShadow = p.hitT > 0 ? 'inset 0 0 64px #932612a8' : 'none';
    const f = g.focus,
      el = $('target');
    el.hidden = !f;
    if (f) {
      text(el.firstElementChild, f.name + (f.type === 'urd' && f.hp < f.max * 0.5 ? ' · II' : ''));
      el.lastElementChild.style.transform = 'scaleX(' + f.hp / f.max + ')';
    }
    text($('message'), g.msg);
    if (g.t - lastMap < 0.083) return;
    lastMap = g.t;
    map.clearRect(0, 0, 336, 336);
    map.save();
    map.translate(168, 168);
    map.scale(9, 9);
    map.fillStyle = '#504331';
    for (let i = 0; i < env.explored.length; i++)
      if (env.explored[i]) map.fillRect((i % N) - X - p.x, Math.floor(i / N) - Z - p.z, 1.06, 1.06);
    for (const [x, z] of [
      [3, 5],
      [0, -22],
      [-15, -32],
    ])
      if (env.explored[index(x, z)]) {
        map.fillStyle = '#dfb261';
        map.fillRect(x - p.x - 0.66, z - p.z - 0.66, 1.32, 1.32);
      }
    map.rotate(Math.PI - p.angle);
    map.beginPath();
    map.moveTo(0, -1.47);
    map.lineTo(0.98, 1.23);
    map.lineTo(0, 0.82);
    map.lineTo(-0.98, 1.23);
    map.fillStyle = '#7eccff';
    map.fill();
    map.restore();
  }
  return { toggle, update, kit };
}
