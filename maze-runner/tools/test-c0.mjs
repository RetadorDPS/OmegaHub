/* Intervención C0 — realismo visual, personajes, colisiones y cámara.
   Pruebas en el juego real (navegador, SwiftShader):
   1  Cuerpos sólidos: jugador y criatura no se solapan; dos criaturas se
      separan; nadie acaba dentro de un muro
   2  Los Primeros tienen pelo y barba (fallo antiguo: salían calvos)
   3  Ropa propia: la escuadra y los Primeros con tintes propios; el
      protagonista con su ropa de siempre; la piel con dispersión
   4  Capa de vida: un Primero gira la cabeza hacia ti cuando te acercas
   5  Cámara adaptativa: en un pasillo estrecho se adapta (más campo de
      visión, encuadre alto) y nunca queda dentro de un muro; en campo
      abierto, no
   6  Combate en espacio estrecho: como mucho un atacante a la vez
   7  Suelo por bioma: cada casilla tiene su carácter; corro gastado de la
      fogata sólo en la superficie
   8  Farol: cerca de una pared el haz se atenúa (sin disco blanco)
   9  Botín de un compañero: no da experiencia al jugador
   10 Parkour natural: todos los estilos se construyen sin errores
   Requiere servidor en :8010. Uso: node tools/test-c0.mjs */
import puppeteer from 'puppeteer-core';

let fails = 0;
const t = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (!ok) fails++; };

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|supabase|ERR_FAILED/.test(m.text())) errors.push('CONSOLE: ' + m.text()); });
await page.setViewport({ width: 640, height: 360 });
await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });

await page.evaluate(() => { const g = window.__maze.game; return g.startRun({ name: 'Prueba', seedMode: 'manual', seed: 4242, quality: 1, sound: false, difficulty: 'normal' }); });
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 30000 });
// deja cargar los modelos (personajes) con el juego en marcha
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.health = g.player.maxHealth = 1e6; });
// los personajes con esqueleto sustituyen a los provisionales cuando terminan de cargar
await page.waitForFunction(() => { const R = window.__maze.game.renderer; return R.vendorModels && [...R.vendorModels.values()].every((v) => v.g?.userData?.actor) && R.charGroup?.userData?.actor; }, { timeout: 90000, polling: 500 }).catch(() => {});
await new Promise((r) => setTimeout(r, 1500));
await page.evaluate(() => {
  const g = window.__maze.game; g.pause();
  window.__step = (sec, render = false) => {
    for (let k = 0; k < sec / 0.05; k++) {
      if (g.state === 'dead') break;
      g.state = 'play'; g.player.health = Math.max(g.player.health, g.player.maxHealth * 0.9);
      g.update(0.05);
      if (render) { g.renderer._dt = 0.05; g.renderer.render(g); }
    }
    g.state = 'paused';
  };
  // un sitio despejado y otro estrecho (pasillo de < 2 m) de la superficie
  const w = g.world;
  // anchura libre de lado a lado en la dirección (c, s)
  const span = (x, y, c, s) => { let d1 = 0, d2 = 0; for (let k = 0.3; k <= 4; k += 0.3) { if (w.circleBlocked(0, x + c * k, y + s * k, 0.12)) break; d1 = k; } for (let k = 0.3; k <= 4; k += 0.3) { if (w.circleBlocked(0, x - c * k, y - s * k, 0.12)) break; d2 = k; } return d1 + d2 + 0.3; };
  window.__spots = () => {
    let open = null, narrow = null;
    for (let y = 20; y < w.H - 20 && !(open && narrow); y += 2) for (let x = 20; x < w.W - 20 && !(open && narrow); x += 2) {
      if (w.circleBlocked(0, x, y, 0.4) || w.pk?.groundAt?.(0, x, y) > 0.05) continue;
      let mn = 99; for (let a = 0; a < Math.PI; a += Math.PI / 4) mn = Math.min(mn, span(x, y, Math.cos(a), Math.sin(a)));
      if (!open && mn > 7.5) open = { x, y, wd: mn, dir: 0 };
      if (narrow) continue;
      // un pasillo de verdad: estrecho de lado a lado y libre a lo largo
      // (≥ 3 m por delante y 2 m por detrás, donde va la cámara)
      for (const [c, s, dir] of [[1, 0, 0], [0, 1, Math.PI / 2], [-1, 0, Math.PI], [0, -1, -Math.PI / 2]]) {
        const wd = span(x, y, -s, c), wdB = span(x - c * 1.2, y - s * 1.2, -s, c);
        if (wd > 2.2 || wd < 1.3 || wdB > 2.4) continue;
        if ([-2, -1, 1, 2, 3].every((k) => !w.circleBlocked(0, x + c * k, y + s * k, 0.3))) { narrow = { x, y, wd, dir }; break; }
      }
    }
    return { open, narrow };
  };
});
const spots = await page.evaluate(() => window.__spots());

// ---------------------------------------------------------------- 1
const r1 = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, B = await import('./src/bodies.js');
  for (const o of g.grievers) { o.sleep?.(); o.parked = true; }
  const sp = g.world.spawn;
  p.floor = 0; p.x = sp.x; p.y = sp.y; p.z = 0;
  const cs = g.grievers.filter((o) => !o.dead && !o.bossId && !o.spec && o.variant === 'comun').slice(0, 2);
  if (cs.length < 2) return { skip: true };
  const [a, b] = cs;
  for (const o of cs) { o.floor = 0; o.wake(p.x + 0.1, p.y, 110); o.parked = false; o.active = true; o.state = 0; o.atk = null; o.attackCd = 99; o.speed0 = o.speed; }
  a.x = p.x + 0.1; a.y = p.y; b.x = p.x + 0.15; b.y = p.y + 0.05;
  // sin que se muevan por su cuenta: sólo la resolución de cuerpos
  let wall = 0;
  for (let k = 0; k < 20; k++) { B.resolveBodies(g); for (const o of [a, b]) if (g.world.circleBlocked(0, o.x, o.y, o.rad * 0.5)) wall++; }
  const need = 0.3 + B.creatureBodyR(a);
  for (const o of cs) { o.sleep?.(); o.parked = true; o.atk = null; o.state = 0; }
  return { dPA: Math.hypot(a.x - p.x, a.y - p.y), dPB: Math.hypot(b.x - p.x, b.y - p.y), dAB: Math.hypot(a.x - b.x, a.y - b.y), need, needAB: B.creatureBodyR(a) + B.creatureBodyR(b), wall, pWall: g.world.circleBlocked(0, p.x, p.y, 0.3) };
});
t('Cuerpos sólidos: el jugador y la criatura no se solapan', !r1.skip && r1.dPA > r1.need * 0.85 && r1.dPB > r1.need * 0.85, `jugador–A ${r1.dPA?.toFixed(2)} m, jugador–B ${r1.dPB?.toFixed(2)} m (mínimo ${r1.need?.toFixed(2)})`);
t('Cuerpos sólidos: dos criaturas se separan y nadie acaba dentro de un muro', !r1.skip && r1.dAB > r1.needAB * 0.85 && r1.wall === 0 && !r1.pWall, `A–B ${r1.dAB?.toFixed(2)} m (mínimo ${r1.needAB?.toFixed(2)}), en muro: ${r1.wall}`);

// ---------------------------------------------------------------- 2-4
const r2 = await page.evaluate(async () => {
  const g = window.__maze.game, R = g.renderer, A = await import('./src/actor3d.js');
  const out = { hair: {}, tints: {}, ready: A.actorsReady() };
  for (const [id, vm] of R.vendorModels || []) {
    let hair = 0, tint = 0, skin = 0;
    vm.g.traverse((o) => { if (!o.isMesh || !o.visible) return; if (/^Hair_/.test(o.name)) hair++; if (o.material.userData?.mzTint) tint++; if (o.material.userData?.mzSkin) skin++; });
    out.hair[id] = hair; out.tints[id] = { tint, skin, cols: [] };
    vm.g.traverse((o) => { if (o.isMesh && o.visible && /Peasant_(Body|Legs)$/.test(o.name)) out.tints[id].cols.push(o.material.color.getHexString()); });
  }
  const look = { hairStyle: ['Hair_Long'], hair: 0x2a1a10, skin: 0xc58c64 };
  const m1 = A.buildActor('player', { look }), m0 = A.buildActor('player');
  const count = (a) => { let n = 0, s = 0; a?.traverse((o) => { if (o.isMesh && o.visible && o.material.userData?.mzTint) n++; if (o.isMesh && o.material.userData?.mzSkin) s++; }); return [n, s]; };
  out.mate = count(m1); out.main = count(m0);
  // la piel: el trozo de shader cambiado está ahí
  let skinSrc = '';
  m0?.traverse((o) => { if (!skinSrc && o.isMesh && o.material.userData?.mzSkin) { const sh = { fragmentShader: '#include <lights_physical_pars_fragment>', vertexShader: '', uniforms: {} }; o.material.onBeforeCompile(sh); skinSrc = sh.fragmentShader; } });
  out.sss = /mzSss/.test(skinSrc);
  return out;
});
t('Los Primeros tienen pelo (y barba) de verdad', r2.ready && ['silas', 'mara', 'brann', 'teo'].every((id) => (r2.hair[id] || 0) >= 1) && r2.hair.silas >= 2, JSON.stringify(r2.hair));
t('Ropa propia: escuadra recoloreada, protagonista con la suya y Primeros con colores distintos',
  r2.mate[0] >= 2 && r2.main[0] === 0 && r2.tints.teo?.tint >= 2 && new Set(['silas', 'mara', 'brann'].map((id) => r2.tints[id]?.cols.join())).size === 3,
  `compañero ${r2.mate[0]} prendas · protagonista ${r2.main[0]} · Teo ${r2.tints.teo?.tint} · ${['silas', 'mara', 'brann'].map((id) => r2.tints[id]?.cols.join('/')).join(' | ')}`);
t('Piel con dispersión cálida (sombreado propio)', r2.sss && r2.main[1] >= 1, `mallas de piel: ${r2.main[1]}`);

const r4 = await page.evaluate(() => {
  const g = window.__maze.game, R = g.renderer, p = g.player;
  const v = g.camp.vendors.find((o) => o.pose !== 'sit') || g.camp.vendors[0];
  const vm = R.vendorModels.get(v.id), u = vm?.g?.userData;
  if (!u?.bones) return { skip: true, id: v.id };
  // a su derecha y algo por delante, a 2,5 m
  const a = v.dir - 0.9;
  p.floor = 0; p.x = v.x + Math.cos(a) * 2.5; p.y = v.y + Math.sin(a) * 2.5;
  window.__step(2.0, true);
  // hacia dónde mira la cabeza (cuerpo + giro de la mirada) frente a dónde estás
  const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  const bearing = Math.atan2(p.x - v.x, p.y - v.y);
  const err = Math.abs(wrap(bearing - (vm.g.rotation.y + (u.lookYaw || 0) * u._lookK)));
  return { id: v.id, k: u._lookK, yaw: u.lookYaw, err };
});
t('Capa de vida: un Primero te mira (cabeza y cuerpo hacia ti)', !r4.skip && r4.k > 0.5 && r4.err < 0.35, `${r4.id}: peso ${r4.k?.toFixed(2)}, giro de cabeza ${r4.yaw?.toFixed(2)} rad, desvío ${r4.err?.toFixed(2)} rad`);

// ---------------------------------------------------------------- 5
const r5 = await page.evaluate((sp) => {
  const g = window.__maze.game, R = g.renderer, p = g.player, w = g.world;
  const out = {};
  for (const [k, s] of Object.entries(sp)) {
    if (!s) { out[k] = null; continue; }
    p.floor = 0; p.x = s.x; p.y = s.y; p.z = 0; p.crouch = false;
    const best = s.dir;
    p.dir = best; p.body = best; p.pitch = 0;
    R._ctxC = null;
    window.__step(2.5, true);
    const c = R.camera.position;
    out[k] = { ...R.camStats, base: R._baseFov, inWall: w.circleBlocked(0, c.x, c.z, 0.05), wd: s.wd };
  }
  return out;
}, spots);
const n5 = r5.narrow, o5 = r5.open;
t('Cámara en pasillo estrecho: se adapta (encuadre y campo de visión)', !!n5 && n5.narrow > 0.4 && n5.fov > n5.base + 2 && !n5.inWall,
  n5 ? `anchura ${n5.width?.toFixed(1)} m, estrechez ${n5.narrow?.toFixed(2)}, FOV ${n5.fov?.toFixed(1)}° (base ${n5.base?.toFixed(1)}°), distancia ${n5.d?.toFixed(2)} m, dentro de muro: ${n5.inWall}` : 'sin pasillo');
t('Cámara en campo abierto: sin adaptación de pasillo', !!o5 && o5.narrow < 0.1 && !o5.inWall, o5 ? `anchura ${o5.width?.toFixed(1)} m, estrechez ${o5.narrow?.toFixed(2)}, FOV ${o5.fov?.toFixed(1)}°` : 'sin sitio');

// ---------------------------------------------------------------- 6
const r6 = await page.evaluate(async (s) => {
  const g = window.__maze.game, p = g.player, Ru = await import('./src/rules.js');
  if (!s) return { skip: true };
  p.floor = 0; p.x = s.x; p.y = s.y; p.z = 0;
  const cs = g.grievers.filter((o) => !o.dead && !o.bossId && !o.spec && o.variant === 'comun').slice(0, 3);
  cs.forEach((o, i) => { o.floor = 0; const sp = g.world.nearestFloor(0, s.x + (i - 1) * 1.5, s.y + 2.5, 4) || { x: s.x, y: s.y + 2 }; o.wake(sp.x, sp.y, 110); o.parked = false; o.active = true; o.state = 1; o.target = p; o.attackCd = 0; });
  // cada ataque que empieza: ¿cuánto sitio había y cuántos atacaban ya?
  let maxAtk = 0, starts = 0, bad = 0, wd = Ru.spaceWidth(g);
  const prev = new Map();
  for (let k = 0; k < 160; k++) {
    p.x = s.x; p.y = s.y; p.vx = p.vy = 0;
    window.__step(0.05);
    const act = g.grievers.filter((o) => o.atk && !o.atk.foe && !o.dead && o.floor === p.floor);
    for (const o of act) {
      if (prev.get(o) === o.atk) continue;
      starts++;
      const w0 = g._spaceW?.w ?? 9, others = act.filter((q) => q !== o && prev.get(q) === q.atk).length;
      if (w0 < 2.3 && others >= 1) bad++;
    }
    prev.clear(); for (const o of act) prev.set(o, o.atk);
    maxAtk = Math.max(maxAtk, act.length);
  }
  const anyAtk = starts > 0;
  for (const o of cs) { o.sleep?.(); o.parked = true; o.atk = null; }
  return { maxAtk, wd, anyAtk, starts, bad };
}, spots.narrow);
t('Combate en pasillo estrecho: un solo atacante a la vez (los demás esperan turno)', !r6.skip && r6.anyAtk && r6.bad === 0, `${r6.starts} ataques, ${r6.bad} con otro ya en curso en < 2,3 m · máximo a la vez ${r6.maxAtk} (tras empujones a sitios más anchos) · anchura ${r6.wd?.toFixed(1)} m`);

// ---------------------------------------------------------------- 7-8
const r7 = await page.evaluate(async (sp) => {
  const g = window.__maze.game, R = g.renderer, p = g.player, w = g.world, WS = await import('./src/wallshade.js');
  const tiles = Object.keys(WS.GROUND).map(Number);
  const distinct = new Set(Object.values(WS.GROUND).map((x) => [x.dirt, x.peb, x.leaf, x.crack, x.wet].join())).size;
  p.floor = 0; p.x = g.camp.fire.x + 3; p.y = g.camp.fire.y + 3;
  window.__step(0.2, true);
  const campOn = WS.floorUniforms.uCamp.value.w;
  // farol: junto a una pared y en abierto
  p.flashOn = true; p.battery = 100;
  const flashAt = (x, y, dir) => { p.x = x; p.y = y; p.dir = dir; R._flashNear = null; window.__step(0.4, true); return R.flash.intensity; };
  let wallI = null, openI = null;
  if (sp.narrow) {
    // de cara a la pared más cercana
    let bd = 99, ba = 0;
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) { for (let r = 0.3; r < 4; r += 0.2) { if (w.circleBlocked(0, sp.narrow.x + Math.cos(a) * r, sp.narrow.y + Math.sin(a) * r, 0.08)) { if (r < bd) { bd = r; ba = a; } break; } } }
    wallI = flashAt(sp.narrow.x, sp.narrow.y, ba);
  }
  if (sp.open) openI = flashAt(sp.open.x, sp.open.y, 0);
  return { tiles, distinct, campOn, wallI, openI };
}, spots);
t('Suelo por bioma: las 10 casillas con carácter propio y corro de la fogata en la superficie', r7.tiles.length === 10 && r7.distinct >= 8 && r7.campOn === 1, `casillas ${r7.tiles.length}, distintas ${r7.distinct}, fogata ${r7.campOn}`);
t('Farol: junto a una pared el haz se atenúa (sin disco blanco)', r7.wallI != null && r7.openI > 0 && r7.wallI < r7.openI * 0.6, `pared ${r7.wallI?.toFixed(1)} · abierto ${r7.openI?.toFixed(1)}`);

// ---------------------------------------------------------------- 9
const r9 = await page.evaluate(async () => {
  const g = window.__maze.game, L = await import('./src/loot.js');
  const xp0 = g.progress.xp || 0, got = [];
  for (let k = 0; k < 40; k++) L.rollLoot(g, 'kill', { force: true, tier: 4, to: (inst) => { got.push(inst.def); return true; } });
  return { dxp: (g.progress.xp || 0) - xp0, n: got.length };
});
t('Botín de un compañero: no da experiencia al jugador', r9.n > 0 && r9.dxp === 0, `${r9.n} piezas a la bolsa del compañero, experiencia del jugador +${r9.dxp}`);

// ---------------------------------------------------------------- 10
const r10 = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, pk = g.world.pk, seen = new Set();
  const e0 = (window.__errs || []).length;
  let built = 0;
  for (const f of pk?.feats || []) {
    if (f.f !== 0 || seen.has(f.style)) continue;
    seen.add(f.style);
    p.floor = 0; p.x = (f.x0 + f.x1) / 2; p.y = f.y0 - 3; p.z = 0;
    window.__step(0.1, true);
    built++;
  }
  const meshes = []; g.renderer.scene.traverse((o) => { if (o.isMesh && o.userData.pk) meshes.push(o); });
  const bad = meshes.filter((m) => !m.geometry.attributes.position || m.geometry.attributes.position.count === 0 || [...m.geometry.attributes.position.array.slice(0, 300)].some((v) => !Number.isFinite(v))).length;
  return { styles: [...seen], built, meshes: meshes.length, bad };
});
t('Parkour natural: todos los estilos se construyen (geometría válida)', r10.built >= 8 && r10.meshes > 0 && r10.bad === 0, `${r10.built} estilos (${r10.styles.join(', ')}), ${r10.meshes} mallas, inválidas ${r10.bad}`);

t('Sin errores en la consola', errors.length === 0, errors.slice(0, 5).join(' | '));
await browser.close();
console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK');
process.exit(fails ? 1 : 0);
