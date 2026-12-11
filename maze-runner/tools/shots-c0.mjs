/* Intervención C0 — capturas de auditoría y de verificación (antes/después).
   No es una prueba: sirve para revisar a ojo personajes, agarres, colisiones,
   pasadizos bajos, parkour, suelo, corredores estrechos y combate.

   Cámara libre sin tocar el juego: se envuelve renderer._updateCamera desde
   la página y, si hay una «foto» pedida, se coloca la cámara después.
   Uso: [OUT=carpeta] [ONLY=camp,player,grip,crawl,pk,ground,narrow,fight] node tools/shots-c0.mjs
   (servidor en :8010; BASE=…) */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:8010/';
const OUT = process.env.OUT || '_tmp/c0/antes';
const ONLY = new Set((process.env.ONLY || 'camp,player,grip,crawl,pk,ground,narrow,fight').split(','));
const W = +(process.env.VW || 960), H = +(process.env.VH || 540);
fs.mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.setViewport({ width: W, height: H });
await page.goto(`${BASE}index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Auditoria'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 30000 });
await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, R = g.renderer;
  g.skipIntro(true); p.health = p.maxHealth = 1e6;
  window.__setGfx = async (name) => { const m = await import('./src/profiles.js'); g._gfxSel = name; g._gfxAdapt = false; R.setProfile(m.resolveProfile(name), { auto: false, adaptive: false }); g.quality = R.quality; }; p.maxStamina = p.stamina = 1e6; p.arrows = 50;
  const orig = R._updateCamera.bind(R);
  R._updateCamera = (game) => {
    orig(game);
    const ph = window.__photo;
    if (!ph) return;
    R.charGroup.visible = true;
    // rel: posiciones relativas al jugador en cada fotograma (le sigue al andar)
    const q = game.player, ox = ph.rel ? q.x : 0, oz = ph.rel ? q.y : 0, oy = ph.rel ? (q.z || 0) : 0;
    R.camera.position.set(ph.pos[0] + ox, ph.pos[1] + oy, ph.pos[2] + oz);
    R.camera.lookAt(ph.look[0] + ox, ph.look[1] + oy, ph.look[2] + oz);
    if (ph.fov && R.camera.fov !== ph.fov) { R.camera.fov = ph.fov; R.camera.updateProjectionMatrix(); }
  };
});
await page.evaluate((n) => window.__setGfx(n), process.env.GFX || 'alto');
const waitGame = (sec) => page.evaluate((sec) => new Promise((res) => {
  const g = window.__maze.game, t0 = g.time;
  const tick = () => (g.time - t0 >= sec ? res() : setTimeout(tick, 40)); tick();
}), sec);
const frames = (n = 2) => page.evaluate((n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const photo = (pos, look, fov) => page.evaluate((ph) => { window.__photo = ph; }, pos ? { pos, look, fov } : null);
const keys = (on, ...ks) => page.evaluate((on, ks) => { const k = window.__maze.game.input.keys; for (const c of ks) on ? k.add(c) : k.delete(c); }, on, ks);
const shots = [], notes = {};
const snap = async (name) => { await frames(3); await page.screenshot({ path: `${OUT}/${name}.png` }); shots.push(name); console.log('📸', name); };
const quiet = () => page.evaluate(() => { const g = window.__maze.game; g.wx && (g.wx._creatures = () => {}); for (const o of g.grievers) { o.sleep?.(); o.parked = true; } });
const place = (x, y, dir = 0, extra = {}) => page.evaluate((x, y, dir, extra) => {
  const g = window.__maze.game, p = g.player;
  p.x = x; p.y = y; p.floor = extra.floor ?? 0; p.dir = dir; p.body = dir; p.z = 0; p.vz = 0; p.atk = null; p.draw = 0;
  if (p.mv) p.mv.st = 'ground';
  Object.assign(p, extra.p || {});
}, x, y, dir, extra);
// hora del día (0..1; 0,5 mediodía)
const setHour = (h) => page.evaluate((h) => { const g = window.__maze.game; if (g.dayT !== undefined) g.dayT = h; if (g.clock) g.clock.t = h; }, h);

/* ---------------------------------------------------------- 1. fogata */
if (ONLY.has('camp')) {
  await quiet();
  const info = await page.evaluate(() => {
    const g = window.__maze.game, f = g.camp.fire;
    const v = g.camp.vendors.map((o) => ({ id: o.id, x: o.x, y: o.y, dir: o.dir, pose: o.pose }));
    return { fire: f, v };
  });
  notes.camp = info;
  const { fire } = info;
  await place(fire.x - 9, fire.y - 9, Math.PI / 4);
  await waitGame(1.0);
  await photo([fire.x + 7, 3.2, fire.y + 7], [fire.x, 0.9, fire.y]); await snap('camp_general');
  for (const vv of info.v) {
    // de frente al personaje (su +Z local), a la altura de la cara
    const fx = Math.cos(vv.dir), fz = Math.sin(vv.dir);
    await photo([vv.x + fx * 1.25, 1.6, vv.y + fz * 1.25], [vv.x, 1.45, vv.y], 45); await snap(`camp_${vv.id}_cara`);
    await photo([vv.x + fx * 2.6 + fz * 1.2, 1.4, vv.y + fz * 2.6 - fx * 1.2], [vv.x, 0.95, vv.y], 50); await snap(`camp_${vv.id}_cuerpo`);
  }
  // reunidos al atardecer (sentados alrededor del fuego)
  await page.evaluate(() => { const g = window.__maze.game; for (const v of g.camp.vendors) { if (v.rt) { v.rt.st = 'fire'; } } });
  await photo(null);
}

/* ---------------------------------------------------------- 1b. fila de identidad (escuadra) */
if (ONLY.has('lineup')) {
  await quiet();
  if (process.env.RED) await page.evaluate(() => { window.__RED = 1; });
  const at = await page.evaluate(async () => {
    const g = window.__maze.game, R = g.renderer, f = g.camp.fire;
    const A = await import('./src/actor3d.js');
    const looks = [
      ['player', null], ['player', { hairStyle: ['Hair_Long'], hair: 0x2a1a10, skin: 0xc58c64 }],
      ['player', { hairStyle: ['Hair_Buzzed', 'Hair_Beard'], hair: 0x3a2412, skin: 0x8a5a3c }],
      ['player_f', { hairStyle: ['Hair_Buns'], hair: 0xd8c8a0, skin: 0xe2b896 }],
      ['player', { hairStyle: ['Hair_SimpleParted'], hair: 0x15100c, skin: 0x6e4630 }],
      ['player_f', { hairStyle: ['Hair_Long'], hair: 0x9a3a1a, skin: 0xf0caa8 }],
    ];
    const x0 = f.x - 3, y0 = f.y + 9;
    window.__line = looks.map(([k, look], i) => {
      const a = A.buildActor(k, look ? { look } : {});
      a.position.set(x0 + i * 0.9, 0, y0); a.rotation.y = 0;
      R.scene.add(a); return a;
    });
    const tick = () => { for (const a of window.__line) A.animateActor(a, { speed: 0, x: 0, y: 0, dir: Math.PI / 2, health: 100, maxHealth: 100 }, performance.now() / 1000); requestAnimationFrame(tick); };
    tick();
    // qué tinte lleva cada uno (para el informe)
    const tints = window.__line.map((a) => { const t = []; a.traverse((o) => { if (o.isMesh && o.visible && o.material.userData.mzTint) t.push(o.name + ':' + o.material.userData.mzTint.value.getHexString()); }); return t.join(' '); });
    if (window.__RED) window.__line[1].traverse((o) => { if (o.isMesh && o.material.userData.mzTint) o.material.userData.mzTint.value.setRGB(1, 0, 0); });
    return { x0, y0, tints };
  });
  notes.lineup = at.tints;
  await place(at.x0 + 2.2, at.y0 - 8, Math.PI / 2);
  await waitGame(0.6);
  await photo([at.x0 + 2.25, 1.35, at.y0 + 3.4], [at.x0 + 2.25, 1.0, at.y0], 45); await snap('fila_identidad');
  await photo([at.x0 + 0.45, 1.6, at.y0 + 0.9], [at.x0 + 0.45, 1.55, at.y0], 35); await snap('fila_caras');
  await photo(null);
  await page.evaluate(() => { for (const a of window.__line || []) a.parent?.remove(a); });
}

/* ---------------------------------------------------------- 2. protagonista */
if (ONLY.has('player')) {
  await quiet();
  const sp = await page.evaluate(() => window.__maze.game.world.spawn);
  await place(sp.x, sp.y, 0, { p: { weapon: 'fists' } });
  await waitGame(1.2);
  // +X es «adelante» del jugador con dir=0
  await photo([sp.x + 1.3, 1.65, sp.y], [sp.x, 1.55, sp.y], 40); await snap('player_cara');
  await photo([sp.x + 2.6, 1.3, sp.y + 1.2], [sp.x, 0.95, sp.y], 50); await snap('player_frente');
  await photo([sp.x, 1.2, sp.y + 2.8], [sp.x, 0.95, sp.y], 50); await snap('player_lado');
  await photo([sp.x + 0.75, 1.15, sp.y + 0.45], [sp.x, 1.0, sp.y + 0.25], 40); await snap('player_manos');
  await photo(null);
}

/* ---------------------------------------------------------- 3. agarres */
if (ONLY.has('grip')) {
  await quiet();
  const sp = await page.evaluate(() => window.__maze.game.world.spawn);
  const list = (process.env.GRIP || 'machete_desbroce,espada_bastarda,hacha_barbada,lanza_hoja,arco_vigia,escudo_tablas').split(',');
  for (const wk of list) {
    const ok = await page.evaluate(async (w) => {
      const g = window.__maze.game, p = g.player, I = await import('./src/inventory.js');
      const put = (id) => {
        const inst = I.makeInstance(p, id); if (!inst || I.equipNew(g, inst) === false) return false;
        const sl = I.slotOf(id); if (sl !== 'shield') p.weapon = sl === 'blade' ? 'machete' : sl;
        return true;
      };
      // escudo: con un arma de una mano (machete) en la otra
      if (w.startsWith('escudo')) { put('machete_desbroce'); return put(w); }
      if (p.shieldId) I.unequip(g, 'shield');
      return put(w);
    }, wk);
    notes['grip_' + wk] = { ok, weapon: await page.evaluate(() => { const p = window.__maze.game.player; return [p.weapon, p.bladeId, p.shieldId]; }) };
    await place(sp.x, sp.y, 0);
    await waitGame(1.2);
    await photo([sp.x + 2.2, 1.3, sp.y + 1.4], [sp.x, 1.0, sp.y], 45); await snap(`grip_${wk}_reposo`);
    await photo([sp.x - 0.3, 1.3, sp.y + 2.4], [sp.x, 1.0, sp.y], 45); await snap(`grip_${wk}_lado`);
    await photo(null);
    await page.evaluate(() => { window.__photo = { rel: true, pos: [2.2, 1.3, 1.6], look: [0, 1.0, 0] }; });
    await keys(true, 'KeyW'); await waitGame(0.8);
    await page.evaluate(() => { window.__photo = { rel: true, pos: [2.2, 1.3, 1.6], look: [0, 1.0, 0] }; });
    await snap(`grip_${wk}_andar`);
    await keys(true, 'ShiftLeft'); await waitGame(0.6);
    await snap(`grip_${wk}_correr`);
    await keys(false, 'ShiftLeft', 'KeyW'); await waitGame(0.6);
    if (!/arco|bow/.test(wk)) {
      await page.evaluate(() => window.__maze.game.combat.startMove(0));
      await page.evaluate(() => new Promise((res) => { const p = window.__maze.game.player; const tick = () => (!p.atk || p.atk.t >= p.atk.move.wind + p.atk.move.act * 0.5 ? res() : setTimeout(tick, 20)); tick(); }));
      await page.evaluate(() => { window.__photo = { rel: true, pos: [1.6, 1.4, 2.0], look: [0, 1.1, 0] }; });
      await snap(`grip_${wk}_golpe`);
    }
    // salto
    await page.evaluate(() => { const p = window.__maze.game.player; p.vz = 5.5; p.z = 0.05; if (p.mv) p.mv.st = 'air'; });
    await waitGame(0.25);
    await page.evaluate(() => { window.__photo = { rel: true, pos: [2.2, 1.5, 1.6], look: [0, 1.0, 0] }; });
    await snap(`grip_${wk}_salto`);
    await photo(null); await waitGame(0.8);
  }
}

/* ---------------------------------------------------------- 4. pasadizos bajos */
if (ONLY.has('crawl')) {
  await quiet();
  const cr = await page.evaluate(() => {
    const g = window.__maze.game, pk = g.world.pk;
    const c = (pk?.feats || []).filter((f) => f.k === 'crawl' && f.f === 0);
    return c.slice(0, 3).map((f) => ({ x0: f.x0, y0: f.y0, x1: f.x1, y1: f.y1, h: f.h, style: f.style }));
  });
  notes.crawl = cr;
  let i = 0;
  for (const f of cr.slice(0, 2)) {
    const cx = (f.x0 + f.x1) / 2, cy = (f.y0 + f.y1) / 2;
    const alongX = (f.x1 - f.x0) > (f.y1 - f.y0);
    // de pie, pegado al borde (antes de agacharse)
    const d = (alongX ? (f.x1 - f.x0) : (f.y1 - f.y0)) / 2 + 0.25;
    // el paso cruza en la dirección corta
    const ax = alongX ? 0 : 1, ay = alongX ? 1 : 0;
    const sx = cx - ax * (alongX ? 0 : d) , sy = cy - ay * (alongX ? d : 0);
    const dir = Math.atan2(ay, ax);
    const shortHalf = alongX ? (f.y1 - f.y0) / 2 : (f.x1 - f.x0) / 2;
    const px = cx - ax * (shortHalf + 0.3), py = cy - ay * (shortHalf + 0.3);
    await place(px, py, dir, { p: { crouch: false } });
    await waitGame(0.8);
    await photo([px + ay * 2.6 - ax * 0.4, 1.2, py + ax * 2.6 - ay * 0.4], [px + ax * 0.3, 0.9, py + ay * 0.3], 50); await snap(`crawl${i}_borde_de_pie`);
    await photo(null); await snap(`crawl${i}_borde_camara`);
    // intentar entrar de pie
    await keys(true, 'KeyW'); await waitGame(0.7); await keys(false, 'KeyW'); await waitGame(0.2);
    await page.evaluate(() => { const g = window.__maze.game, p = g.player; window.__crawlP = { x: p.x, y: p.y, crouch: !!p.crouch }; });
    await page.evaluate((ax, ay) => { window.__photo = { rel: true, pos: [ay * 2.6, 1.2, ax * 2.6], look: [0, 0.8, 0] }; }, ax, ay);
    await snap(`crawl${i}_empuja_de_pie`);
    // agachado debajo
    await place(cx, cy, dir, { p: { crouch: true } });
    await waitGame(0.6);
    await photo([cx + ay * 2.6, 1.0, cy + ax * 2.6], [cx, 0.6, cy], 50); await snap(`crawl${i}_dentro_lado`);
    await photo(null); await snap(`crawl${i}_dentro_camara`);
    notes['crawl' + i + '_push'] = await page.evaluate(() => window.__crawlP);
    i++;
  }
}

/* ---------------------------------------------------------- 5. parkour */
if (ONLY.has('pk')) {
  await quiet();
  const feats = await page.evaluate(() => {
    const g = window.__maze.game, pk = g.world.pk, out = {};
    for (const f of pk?.feats || []) { if (f.f !== 0) continue; const k = f.k + ':' + (f.style || ''); if (!out[k]) out[k] = { k: f.k, style: f.style, x0: f.x0, y0: f.y0, x1: f.x1, y1: f.y1, h: f.h, top: f.top, climb: f.climb }; }
    return Object.values(out);
  });
  notes.pk = feats;
  let i = 0;
  for (const f of feats.slice(0, 14)) {
    const cx = (f.x0 + f.x1) / 2, cy = (f.y0 + f.y1) / 2, sz = Math.max(f.x1 - f.x0, f.y1 - f.y0);
    // la dirección más abierta (sin muros entre la cámara y el obstáculo)
    const cam = await page.evaluate((cx, cy, sz, f) => {
      const w = window.__maze.game.world; let best = null;
      for (let k = 0; k < 16; k++) {
        const a = k / 16 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        const r0 = Math.max(f.x1 - f.x0, f.y1 - f.y0) / 2 + 0.6;
        let free = 0;
        for (let r = r0; r <= r0 + 5; r += 0.25) { if (w.circleBlocked(0, cx + c * r, cy + s * r, 0.3)) break; free = r; }
        const sc = free + (k % 2 ? 0 : 0.01);
        if (!best || sc > best.sc) best = { sc, a, free };
      }
      return best;
    }, cx, cy, sz, f);
    const dist = Math.min(cam.free, sz / 2 + 3.2), ca = Math.cos(cam.a), sa = Math.sin(cam.a);
    await place(cx + ca * (dist + 1.2), cy + sa * (dist + 1.2), cam.a + Math.PI);
    await waitGame(0.5);
    await photo([cx + ca * dist + sa * 0.8, 1.6 + (f.h > 2 ? 1.2 : 0), cy + sa * dist - ca * 0.8], [cx, (f.top || f.h || 1) * 0.45, cy], 60); await snap(`pk${String(i).padStart(2, '0')}_${f.k}_${f.style || ''}`);
    i++;
  }
  await photo(null);
}

/* ---------------------------------------------------------- 6. suelo */
if (ONLY.has('ground')) {
  await quiet();
  const sp = await page.evaluate(() => window.__maze.game.world.spawn);
  const fire = await page.evaluate(() => window.__maze.game.camp.fire);
  await place(sp.x, sp.y, 0.3); await waitGame(0.8);
  await photo([fire.x - 3, 1.7, fire.y - 3], [fire.x + 1, 0, fire.y + 1], 60); await snap('suelo_fogata');
  await photo([sp.x - 2, 1.6, sp.y], [sp.x + 4, 0, sp.y + 0.5], 60); await snap('suelo_area');
  await photo([sp.x, 10, sp.y], [sp.x + 8, 0, sp.y + 8], 60); await snap('suelo_area_alto');
  // un punto de cada bioma (de los sectores conocidos)
  const bio = await page.evaluate(() => {
    const g = window.__maze.game, w = g.world, out = {};
    const bm = w.biomeAt ? (x, y) => w.biomeAt(0, x, y) : null;
    if (!bm) return [];
    for (let k = 0; k < 4000; k++) {
      const x = 5 + Math.random() * (w.W - 10), y = 5 + Math.random() * (w.H - 10);
      if (w.circleBlocked(0, x, y, 0.6)) continue;
      const b = bm(x, y); const id = typeof b === 'object' ? (b?.id || b?.key) : b;
      if (id && !out[id]) out[id] = { id, x, y };
    }
    return Object.values(out);
  });
  notes.biomes = bio;
  for (const b of bio.slice(0, 10)) {
    await place(b.x, b.y, 0); await waitGame(0.8);
    await photo([b.x - 2.5, 1.7, b.y - 1], [b.x + 2.5, 0, b.y + 1], 60); await snap(`suelo_bioma_${b.id}`);
    // qué se ve en la parte baja de la imagen (para cazar parches blancos)
    notes['rayos_' + b.id] = await page.evaluate(async () => {
      const THREE = await import('./vendor/three.module.js');
      const R = window.__maze.game.renderer, rc = new THREE.Raycaster(), out = [];
      for (const [x, y] of [[-0.75, -0.75], [-0.4, -0.85], [0, -0.85], [0.5, -0.7]]) {
        rc.setFromCamera(new THREE.Vector2(x, y), R.camera);
        const h = rc.intersectObjects(R.scene.children, true).find((i) => i.object.visible && i.object.material && !i.object.isSprite);
        if (!h) { out.push(null); continue; }
        const o = h.object, m = Array.isArray(o.material) ? o.material[0] : o.material;
        const path = []; for (let q = o; q && path.length < 4; q = q.parent) path.push(q.name || q.type);
        out.push({ at: [x, y], d: +h.distance.toFixed(2), path: path.join('<'), mat: m.type + ':' + (m.name || '') + ':' + (m.color?.getHexString?.() || '') + (m.map ? ':map' : '') + (m.emissive ? ':e' + m.emissive.getHexString() : '') });
      }
      return out;
    });
  }
  await photo(null);
}

/* ---------------------------------------------------------- 7. corredores estrechos */
if (ONLY.has('narrow')) {
  await quiet();
  // busca puntos libres con muros muy cerca a ambos lados
  const spots = await page.evaluate(() => {
    const g = window.__maze.game, w = g.world, out = [];
    const free = (x, y) => !w.circleBlocked(0, x, y, 0.05);
    for (let k = 0; k < 20000 && out.length < 6; k++) {
      const x = 5 + Math.random() * (w.W - 10), y = 5 + Math.random() * (w.H - 10);
      if (w.circleBlocked(0, x, y, 0.45)) continue;
      for (const a of [0, Math.PI / 2]) {
        const nx = Math.cos(a + Math.PI / 2), ny = Math.sin(a + Math.PI / 2);
        let l = 0, r = 0;
        while (l < 4 && free(x + nx * l, y + ny * l)) l += 0.1;
        while (r < 4 && free(x - nx * r, y - ny * r)) r += 0.1;
        let fwd = 0; while (fwd < 6 && !w.circleBlocked(0, x + Math.cos(a) * fwd, y + Math.sin(a) * fwd, 0.4)) fwd += 0.25;
        let back = 0; while (back < 6 && !w.circleBlocked(0, x - Math.cos(a) * back, y - Math.sin(a) * back, 0.4)) back += 0.25;
        if (l + r < 2.0 && fwd > 3 && back > 3 && !out.some((o) => Math.hypot(o.x - x, o.y - y) < 30)) out.push({ x, y, a, width: +(l + r).toFixed(2) });
      }
    }
    return out;
  });
  notes.narrow = spots;
  let i = 0;
  for (const s of spots.slice(0, 4)) {
    await place(s.x, s.y, s.a); await waitGame(1.2);
    await snap(`estrecho${i}_w${s.width}_quieto`);
    notes['estrecho' + i + '_quieto'] = await page.evaluate(() => window.__maze.game.renderer.camStats);
    await keys(true, 'KeyW'); await waitGame(0.8); await snap(`estrecho${i}_andando`); await keys(false, 'KeyW');
    // girarse hacia la pared
    await page.evaluate((a) => { const p = window.__maze.game.player; p.dir = a + Math.PI / 2; p.body = p.dir; }, s.a); await waitGame(0.8);
    await snap(`estrecho${i}_mira_pared`);
    notes['estrecho' + i] = await page.evaluate(() => window.__maze.game.renderer.camStats);
    i++;
  }
}

/* ---------------------------------------------------------- 8. combate estrecho */
if (ONLY.has('fight')) {
  const s = notes.narrow?.[0];
  if (s) {
    await page.evaluate(() => { const g = window.__maze.game; for (const o of g.grievers) { o.parked = false; } });
    await place(s.x, s.y, s.a); await waitGame(0.5);
    const n = await page.evaluate((s) => {
      const g = window.__maze.game, p = g.player;
      // trae dos criaturas despiertas delante, en el corredor
      let n = 0;
      for (const o of g.grievers) {
        if (n >= 2) break; if (o.floor !== undefined && o.floor !== 0) continue;
        o.parked = false; o.wake?.(); o.x = s.x + Math.cos(s.a) * (2.2 + n * 1.0); o.y = s.y + Math.sin(s.a) * (2.2 + n * 1.0); n++;
      }
      return n;
    }, s);
    notes.fight = { brought: n };
    await waitGame(0.6); await snap('combate_estrecho_0');
    await page.evaluate(() => window.__maze.game.combat.startMove(0)); await waitGame(0.3); await snap('combate_estrecho_golpe');
    await waitGame(1.0); await snap('combate_estrecho_1');
    notes.fightDist = await page.evaluate(() => { const g = window.__maze.game, p = g.player; return g.grievers.filter((o) => !o.parked).map((o) => +Math.hypot(o.x - p.x, o.y - p.y).toFixed(2)).sort((a, b) => a - b).slice(0, 4); });
  }
}

fs.writeFileSync(`${OUT}/capturas.json`, JSON.stringify({ shots, notes, errors }, null, 1));
console.log(`${shots.length} capturas en ${OUT}${errors.length ? ' · errores: ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
