/* Misión 7C, parte 1 — capturas comparables (antes/después) del juego real.
   No es una prueba: fija semilla, hora, perfil gráfico y cámara para que la
   misma escena salga igual con el código anterior y con el nuevo.

   Escenas (ONLY=lista): fogata, clases, armas, armaduras, custodio, pasillo, vitrina
   Uso: [OUT=_tmp/7c/antes] [ONLY=…] [BASE=http://localhost:8010/] node tools/shots-7c.mjs
   Salida: PNG en OUT + capturas.json (errores de página incluidos). */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const BASE = process.env.BASE || 'http://localhost:8010/';
const OUT = process.env.OUT || '_tmp/7c/antes';
const ONLY = new Set((process.env.ONLY || 'fogata,clases,armas,armaduras,custodio,pasillo,vitrina').split(','));
const GFX = process.env.GFX || 'alto';
fs.mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1200000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [], shots = [];

/** Abre una partida nueva con la clase pedida y deja el juego en pausa, paso a paso. */
async function open(cls, W = 720, H = 540) {
  const page = await browser.newPage();
  await page.setBypassServiceWorker(true);
  await page.setRequestInterception(true);
  page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase/.test(r.url()) ? r.abort() : r.continue()));
  page.on('pageerror', (e) => errors.push(`${cls}: ${e.message}`));
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  await page.goto(`${BASE}index.html?x=${Date.now()}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 120000 });
  await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
  await page.evaluate((cls) => window.__maze.game.startRun({ name: 'Vitrina', seedMode: 'manual', seed: 4242, quality: 1, sound: false, difficulty: 'normal', cls }), cls);
  await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 60000 });
  await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.health = g.player.maxHealth = 1e6; });
  await page.waitForFunction(() => window.__maze.game.renderer.charGroup?.userData?.actor, { timeout: 90000, polling: 500 }).catch(() => {});
  await page.evaluate(async (gfx) => {
    const g = window.__maze.game, p = g.player, R = g.renderer;
    const m = await import('./src/profiles.js'); g._gfxSel = gfx; g._gfxAdapt = false; R.setProfile(m.resolveProfile(gfx), { auto: false, adaptive: false }); g.quality = R.quality;
    g.pause();
    g.wx && (g.wx._creatures = () => {}); for (const o of g.grievers) { o.sleep?.(); o.parked = true; }
    p.maxStamina = p.stamina = 1e6; p.arrows = 50; p.mana = p.maxMana = Math.max(p.maxMana || 0, 1e4);
    g.isNight = false; g.cycleT = 250; g.graceTime = 1e9;
    window.__inv = await import('./src/inventory.js');
    const w = g.world;
    let spot = null;
    for (let y = 20; y < w.H - 20 && !spot; y += 2) for (let x = 20; x < w.W - 20 && !spot; x += 2) {
      let ok = true; for (let a = 0; a < 6.28 && ok; a += 0.5) for (let k = 0; k <= 6; k += 1) if (w.circleBlocked(0, x + Math.cos(a) * k, y + Math.sin(a) * k, 0.4)) { ok = false; break; }
      if (ok && !(w.pk?.groundAt?.(0, x, y) > 0.05)) spot = { x, y };
    }
    window.__spot = spot || w.spawn;
    // cámara de foto: rel = relativa al cuerpo del jugador (f adelante, r derecha, h altura); abs = mundo
    const orig = R._updateCamera.bind(R);
    R._updateCamera = (game) => {
      orig(game);
      const ph = window.__photo; if (!ph) return;
      let P, L;
      if (ph.abs) { P = ph.pos; L = ph.look; } else {
        const q = game.player, c = Math.cos(q.body ?? q.dir), s = Math.sin(q.body ?? q.dir);
        const at = (f, r, h) => [q.x + c * f - s * r, h + (q.z || 0), q.y + s * f + c * r];
        P = at(...ph.pos); L = at(...ph.look);
      }
      R.camera.position.set(...P); R.camera.lookAt(...L);
      const fov = ph.fov || 40; if (R.camera.fov !== fov) { R.camera.fov = fov; R.camera.updateProjectionMatrix(); }
      R.charGroup.visible = true;
    };
    const cv = R.renderer?.domElement || document.querySelector('canvas');
    for (const el of document.body.querySelectorAll('*')) if (el !== cv && !el.contains(cv) && el.nodeName !== 'SCRIPT') el.style.visibility = 'hidden';
    if (cv) cv.style.visibility = 'visible';
    window.__step = (sec) => { for (let k = 0; k < Math.round(sec / 0.033); k++) { g.state = 'play'; g.update(0.033); R._dt = 0.033; R.render(g); } g.state = 'paused'; };
    window.__place = (dir = 0) => { const s = window.__spot; p.x = s.x; p.y = s.y; p.floor = 0; p.z = 0; p.vz = 0; p.dir = dir; p.body = dir; p.atk = null; p.draw = 0; p.stanceT = 0; if (p.mv) p.mv.st = 'ground'; };
  }, GFX);
  const api = {
    page,
    step: (s) => page.evaluate((s) => window.__step(s), s),
    photo: (ph) => page.evaluate((ph) => { window.__photo = ph; }, ph),
    snap: async (name, ph) => {
      if (ph) await api.photo(ph);
      await page.evaluate(() => { const g = window.__maze.game; g.renderer._dt = 0.0001; g.renderer.render(g); });
      await page.screenshot({ path: `${OUT}/${name}.png` }); shots.push(name); console.log('📸', name);
    },
    equip: (ids) => page.evaluate((ids) => {
      const g = window.__maze.game, p = g.player, I = window.__inv;
      for (const id of ids) {
        const [wid, rar] = id.split('@');
        I.equipNew(g, I.makeInstance(p, wid, { rar: rar || 'comun', from: 'vitrina' }));
        const sl = I.slotOf ? I.slotOf(wid) : null;
        if (sl === 'spear') p.weapon = 'spear'; else if (sl === 'bow') p.weapon = 'bow'; else if (sl === 'blade') p.weapon = 'machete';
      }
      return p.weapon;
    }, ids),
  };
  return api;
}

/* vistas relativas al cuerpo: [pos], [mirar] con (adelante, derecha, altura) */
const V = {
  cuerpo: { pos: [2.6, 1.3, 1.35], look: [0, 0.1, 0.95] },
  espalda: { pos: [-2.5, -1.2, 1.4], look: [0, 0, 0.95] },
  cara: { pos: [1.0, 0.25, 1.62], look: [0, 0, 1.55], fov: 35 },
  manos: { pos: [0.95, 0.75, 1.2], look: [0, 0.2, 1.0], fov: 38 },
  accion: { pos: [2.7, 1.7, 1.45], look: [0, 0, 1.0] },
  accionIzq: { pos: [2.7, -1.7, 1.45], look: [0, 0, 1.0] },
};

/* ---------------------------------------------------------- fogata */
if (ONLY.has('fogata')) {
  const A = await open('guerrero', 960, 540);
  const info = await A.page.evaluate(() => {
    const g = window.__maze.game, f = g.camp.fire;
    return { fire: { x: f.x, y: f.y }, v: g.camp.vendors.map((o) => ({ id: o.id, x: o.x, y: o.y, dir: o.dir })) };
  });
  await A.page.evaluate((f) => { const p = window.__maze.game.player; p.x = f.x - 9; p.y = f.y - 9; }, info.fire);
  await A.step(1.5);
  const F = info.fire;
  await A.snap('fogata_general', { abs: true, pos: [F.x + 7, 3.2, F.y + 7], look: [F.x, 0.9, F.y], fov: 45 });
  for (const v of info.v) {
    const fx = Math.cos(v.dir), fz = Math.sin(v.dir);
    await A.snap(`fogata_${v.id}_cara`, { abs: true, pos: [v.x + fx * 1.2, 1.55, v.y + fz * 1.2], look: [v.x, 1.4, v.y], fov: 40 });
    await A.snap(`fogata_${v.id}_cuerpo`, { abs: true, pos: [v.x + fx * 2.6 + fz * 1.2, 1.4, v.y + fz * 2.6 - fx * 1.2], look: [v.x, 0.9, v.y], fov: 48 });
  }
  // reunidos alrededor del fuego (sentados): la rutina 'fire'
  const sat = await A.page.evaluate(() => { const g = window.__maze.game; let n = 0; for (const v of g.camp.vendors) if (v.rt) { v.rt.st = 'fire'; n++; } return n; });
  if (sat) { await A.step(6); await A.snap('fogata_sentados', { abs: true, pos: [F.x + 4.5, 2.2, F.y + 4.5], look: [F.x, 0.6, F.y], fov: 50 }); }
  await A.page.close();
}

/* ---------------------------------------------------------- retratos: los Primeros, la compañera y el corredor en fila */
if (ONLY.has('retratos')) {
  const A = await open('guerrero', 960, 540);
  const at = await A.page.evaluate(async () => {
    const g = window.__maze.game, R = g.renderer, AC = await import('./src/actor3d.js');
    const C = await import('./src/camp.js');
    const s = window.__spot, list = [];
    const defs = (C.VENDORS || []).map((v) => [v.id, { look: v.look }]);
    defs.push(['player', {}], ['player_f', {}]);
    let comp = null; try { comp = (await import('./src/companion.js')).COMPANION; } catch { /* */ }
    if (comp) defs.push([comp.id, { runner: true }]);
    defs.forEach(([id, o], i) => {
      const a = AC.buildActor(id, o); if (!a) return;
      a.position.set(s.x + (i - (defs.length - 1) / 2) * 0.95, 0, s.y + 4); a.rotation.y = Math.PI;   // de cara a −Z (hacia la cámara)
      R.scene.add(a); list.push({ id, a });
    });
    window.__line = list;
    const t0 = g.time;
    window.__anim = (t) => { for (const { a } of list) AC.animateActor(a, { speed: 0, x: 0, y: 0, dir: -Math.PI / 2, health: 100, maxHealth: 100 }, t); };
    const st = window.__step; window.__step = (sec) => { st(sec); window.__anim(g.time - t0 + 5); };
    // el jugador, fuera de cuadro
    g.player.x = s.x; g.player.y = s.y - 6;
    return { x: s.x, y: s.y + 4, ids: list.map((l) => l.id), n: list.length };
  });
  await A.step(1.0);
  await A.snap('retratos_fila', { abs: true, pos: [at.x, 1.35, at.y - 4.6], look: [at.x, 1.0, at.y], fov: 50 });
  for (let i = 0; i < at.n; i++) {
    const x = at.x + (i - (at.n - 1) / 2) * 0.95;
    await A.snap(`retrato_${at.ids[i]}_cara`, { abs: true, pos: [x, 1.62, at.y - 0.95], look: [x, 1.55, at.y], fov: 32 });
    await A.snap(`retrato_${at.ids[i]}_cuerpo`, { abs: true, pos: [x + 0.4, 1.2, at.y - 2.4], look: [x, 0.95, at.y], fov: 42 });
  }
  await A.page.close();
}

/* ---------------------------------------------------------- clases y armas */
const CLS = { guerrero: null, arquero: null, mago: null };
if (ONLY.has('clases') || ONLY.has('armas') || ONLY.has('armaduras')) {
  for (const cls of Object.keys(CLS)) {
    if (!ONLY.has('clases') && cls !== 'guerrero') continue;
    const A = await open(cls);
    await A.page.evaluate(() => window.__place(0));
    await A.step(1.2);
    if (ONLY.has('clases')) {
      await A.snap(`clase_${cls}_cuerpo`, V.cuerpo);
      await A.snap(`clase_${cls}_espalda`, V.espalda);
      await A.snap(`clase_${cls}_cara`, V.cara);
      if (cls === 'guerrero') {
        await A.page.evaluate(() => { const g = window.__maze.game, p = g.player; p.atk = null; g.input.attackHeld = true; g.combat.startHeavy(); for (let k = 0; k < 80; k++) { g.state = 'play'; g.update(0.01); } g.state = 'paused'; });
        await A.snap('clase_guerrero_pesado', V.accion);
        await A.page.evaluate(() => { window.__maze.game.input.attackHeld = false; });
        await A.step(1.4);
        await A.page.evaluate(() => { window.__maze.game.player.stanceT = 9; }); await A.step(0.6);
        await A.snap('clase_guerrero_guardia', V.accion);
        await A.page.evaluate(() => { window.__maze.game.player.stanceT = 0; });
      }
      if (cls === 'arquero') {
        await A.page.evaluate(() => { const p = window.__maze.game.player; p.weapon = 'bow'; });
        await A.step(0.8);
        await A.page.evaluate(() => window.__maze.game.input._hold('cap', true)); await A.step(1.2);
        await A.snap('clase_arquero_apuntando', V.accion);
        await A.snap('clase_arquero_apuntando_izq', V.accionIzq);
        await A.page.evaluate(() => window.__maze.game.input._hold('cap', false)); await A.step(1.0);
      }
      if (cls === 'mago') {
        // proyectil mágico (ranura 0) a media animación de lanzamiento
        await A.page.evaluate(() => { const g = window.__maze.game, p = g.player; g.state = 'play'; p.cds = {}; p.gcdT = 0; g.skills.trigger(0); for (let k = 0; k < 8; k++) g.update(0.02); g.state = 'paused'; });
        await A.snap('clase_mago_lanzando', V.accion);
        await A.step(1.5);
      }
    }
    if (cls === 'guerrero' && ONLY.has('armas')) {
      const LIST = (process.env.ARMAS || 'cuchillo_monte,machete_desbroce,espada_peregrino,espada_bastarda,hachuela,hacha_barbada,maza_rebordes,martillo_guerra,lanza_hoja,baston_aprendiz,baculo_brasas,filo_custodio,colmillo_umbral,machete_desbroce+escudo_tablas,arco_vigia').split(',');
      for (const wk of LIST) {
        const ids = wk.split('+');
        await A.page.evaluate(() => { const g = window.__maze.game, p = g.player; if (p.shieldId) window.__inv.unequip(g, 'shield'); });
        await A.equip(ids.reverse());
        await A.page.evaluate(() => window.__place(0));
        await A.step(1.0);
        await A.snap(`arma_${wk.replace('+', '_')}_reposo`, V.accion);
        await A.snap(`arma_${wk.replace('+', '_')}_cerca`, V.manos);
      }
    }
    if (cls === 'guerrero' && ONLY.has('armaduras')) {
      const sets = await A.page.evaluate(async () => (await import('./src/data/armorsets.js')).ARMOR_SETS.map((s) => ({ id: s.id, pieces: Object.values(s.pieces) })));
      for (const S of sets.filter((s) => ['saco', 'cuero', 'hueso', 'guerrero', 'antiguo', 'custodio'].includes(s.id))) {
        await A.equip(S.pieces);
        await A.page.evaluate(() => { const p = window.__maze.game.player; p.weapon = 'fists'; window.__place(0); });
        await A.step(0.8);
        await A.snap(`armadura_${S.id}_frente`, { pos: [2.4, 0.9, 1.3], look: [0, 0, 1.0], fov: 42 });
        await A.snap(`armadura_${S.id}_espalda`, { pos: [-2.4, -0.9, 1.3], look: [0, 0, 1.0], fov: 42 });
      }
    }
    await A.page.close();
  }
}

/* ---------------------------------------------------------- Custodio */
if (ONLY.has('custodio')) {
  const A = await open('guerrero', 960, 540);
  await A.page.evaluate(() => { const g = window.__maze.game; g.legacy.enter(true); const b = g.legacy.boss(), p = g.player; p.x = b.x - 7; p.y = b.y + 1.5; p.dir = p.body = 0; });
  await A.step(2.5);
  const b = await A.page.evaluate(() => { const b = window.__maze.game.legacy.boss(); return { x: b.x, y: b.y }; });
  await A.snap('custodio_frente', { abs: true, pos: [b.x - 8, 3.2, b.y + 3.5], look: [b.x, 1.8, b.y], fov: 50 });
  await A.snap('custodio_cerca', { abs: true, pos: [b.x - 6.5, 4.2, b.y + 2.4], look: [b.x, 3.2, b.y], fov: 50 });
  await A.page.evaluate(() => { const g = window.__maze.game, b = g.legacy.boss(); b._brain.reset(); b._brain.wake(0); });
  await A.step(2.0);
  await A.snap('custodio_combate', { pos: [-3.2, -2.0, 2.6], look: [3, 0, 1.4], fov: 55 });
  await A.page.close();
}

/* ---------------------------------------------------------- combate en pasillo */
if (ONLY.has('pasillo')) {
  const A = await open('guerrero', 960, 540);
  const ok = await A.page.evaluate(async () => {
    const g = window.__maze.game, w = g.world, p = g.player, R = await import('./src/rules.js');
    for (let r = 6; r < 160; r += 1) for (let k = 0; k < 32; k++) {
      const a0 = (k / 32) * Math.PI * 2, x = w.spawn.x + Math.cos(a0) * r, y = w.spawn.y + Math.sin(a0) * r;
      if (w.circleBlocked(0, x, y, 0.5)) continue;
      p.x = x; p.y = y; p.floor = 0; g._spaceW = null; g.time += 1;
      if (R.spaceWidth(g) >= 2.2) continue;
      for (let j = 0; j < 16; j++) {
        const b0 = (j / 16) * Math.PI * 2, at = [2.2, 3.6].map((d) => [Math.cos(b0) * d, Math.sin(b0) * d]);
        if (at.some(([ox, oy]) => w.circleBlocked(0, x + ox, y + oy, 0.6) || !w.hasLineOfSight(0, x, y, x + ox, y + oy, 9))) continue;
        p.dir = p.body = b0;
        const pool = g.grievers.filter((o) => o.floor === 0 && !o.bossId);
        ['comun', 'acechador'].forEach((v, i) => { const o = pool[i]; o.variant = v; o.V = window.__maze.E?.VARIANTS?.[v] || o.V; o.spec = null; o.parked = false; o.wake(x + at[i][0], y + at[i][1], 100); o.attackCd = 99; });
        return true;
      }
    }
    return false;
  });
  if (ok) {
    await A.step(0.6);
    await A.page.evaluate(() => { const g = window.__maze.game; g.player.atk = null; g.combat.startMove(0); for (let k = 0; k < 30; k++) { g.state = 'play'; g.update(0.01); } g.state = 'paused'; });
    await A.snap('pasillo_combate', { pos: [-2.6, -0.6, 2.1], look: [3, 0, 1.0], fov: 55 });
    await A.photo(null); await A.snap('pasillo_camara_juego');
  }
  await A.page.close();
}

/* ---------------------------------------------------------- criaturas (bestiario) */
if (ONLY.has('vitrina')) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(`bestiario: ${e.message}`));
  await page.setViewport({ width: 1400, height: 820, deviceScaleFactor: 1 });
  const sets = process.env.SETS ? Object.fromEntries(process.env.SETS.split(';').map((x, i) => ['dev' + i, x])) : { todas: '', depredadores: 'lobo,jabali,caiman,carronero', bichos: 'arana,ciempies,escarabajo,zancudo', nocturnos: 'murcielago,reptador,serpiente,rata', guardianes: 'centinela,guardia,ariete,hongo' };
  for (const [name, ids] of Object.entries(sets)) {
    await page.goto(`${BASE}tools/bestiario.html?pose=${process.env.POSE || 'walk'}${ids ? '&ids=' + ids + '&close=1' : ''}`, { waitUntil: 'load' });
    await page.waitForFunction('window.__ready === true', { timeout: 30000 });
    await page.evaluate(() => window.__frames(40));
    await page.screenshot({ path: `${OUT}/criaturas_${name}.png` }); shots.push(`criaturas_${name}`); console.log('📸 criaturas', name);
  }
  await page.close();
}

fs.writeFileSync(`${OUT}/capturas.json`, JSON.stringify({ shots, errors }, null, 1));
console.log(`${shots.length} capturas en ${OUT}${errors.length ? ' · errores: ' + errors.slice(0, 4).join(' | ') : ' · sin errores'}`);
await browser.close();
