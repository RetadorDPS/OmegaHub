/* EXP-01C · prueba del motor gráfico ambiental (navegador, SwiftShader).
   Uso: [BASE=http://localhost:8010/] node tools/test-exp01c.mjs
   Comprueba:
     1. superficies PBR: material físico en Alto/Ultra, Lambert en Rendimiento/Equilibrado,
        piedra propia por sector de la R3 (sólo dibujo: la rejilla y los biomas no cambian)
     2. las fotos se cargan al dibujarse (1K en Alto) y el cambio de perfil en caliente
        cambia el material de las mallas ya construidas sin errores
     3. perfil «Personalizado» desde los ajustes (texturas 512, materiales sencillos, sin sombras)
     4. pérdida y recuperación del contexto WebGL (WEBGL_lose_context) sin errores
     5. el panel de rendimiento graba y exporta la sesión
     6. el cielo tiene nubes, luna y estrellas (uniformes) y la noche se dibuja sin errores */
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://localhost:8010/';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
const errors = [], warns = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' && !/favicon|net::ERR|Failed to load resource/.test(t)) errors.push(t); if (/superficie PBR no disponible|THREE\.WebGLProgram|Shader Error/.test(t)) warns.push(t); });
await page.setViewport({ width: 960, height: 480 });
await page.goto(`${BASE}index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 60000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click());
await page.waitForSelector('#inpName', { timeout: 15000 }).catch(() => {});
await page.type('#inpName', 'Prueba').catch(() => {});
await page.evaluate(() => document.getElementById('btnStart')?.click());
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 60000 });
await page.evaluate(async () => { const g = window.__maze.game; await g.startRun({ name: 'Prueba', seedMode: 'manual', seed: 20261221, difficulty: 'normal', sound: false }); });
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 60000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.maxHealth = g.player.health = 1e6; for (const gr of g.grievers) gr.parked = true; });

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else fail++; console.log(`${c ? '✓' : '✗'} ${name}${extra ? ' · ' + extra : ''}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const frames = (n) => page.evaluate(async (n) => { const g = window.__maze.game, R = g.renderer; for (let i = 0; i < n; i++) { g.update(1 / 30); R.render(g); if (i % 8 === 0) await new Promise((r) => setTimeout(r, 0)); } }, n);
const goSector = (sid) => page.evaluate((sid) => {
  const g = window.__maze.game, w = g.world, p = g.player, s = w.sectorById.get(sid), f = s.floor || 0;
  const c = w.nearestFloor ? w.nearestFloor(f, s.center.x, s.center.y) : s.center;
  p.floor = f; p.x = c.x; p.y = c.y; p.vx = p.vy = 0;
}, sid);
const setGfx = (st) => page.evaluate((st) => { const g = window.__maze.game; g.applySettings({ ...st }); return { name: g.renderer.profileName, surf: g.renderer.surf.levelName }; }, st);

// 1 · Alto: material físico, piedra propia de las Galerías
await setGfx({ gfx: 'alto', gfxAdapt: false });
await goSector('r03.s01');
await frames(40); await wait(2500); await frames(20);
const a = await page.evaluate(() => {
  const g = window.__maze.game, R = g.renderer, w = g.world, f = 0;
  const s = w.sectorById.get('r03.s01');
  const meshes = []; R.scene.traverse((o) => { if (o.isMesh && o.material?.userData?.surf) meshes.push(o); });
  const gal = R.wallMat[32];
  const cell = (() => { for (let i = 0; i < w.W * w.H; i++) if (w.region[f][i] === s.n && w.grid[f][i] === 0) return i; return -1; })();
  return {
    std: gal?.isMeshStandardMaterial, surfName: gal?.userData?.surf, surfMeshes: meshes.length,
    galUsed: meshes.some((m) => m.material === gal), biomeKept: w.biome[f][cell] !== 32, surfGrid: w._surf?.[0]?.[cell],
    galRes: R.surf.sets.find((st) => st.mat === gal)?.res, hasNormal: !!gal?.normalMap, hasRough: !!gal?.roughnessMap, stats: R.surf.stats(),
  };
});
ok(a.std && a.surfName === 'caliza', 'Alto: las Galerías usan caliza con material físico', `${a.surfName}`);
ok(a.galUsed && a.surfMeshes > 20, 'las mallas construidas usan las superficies nuevas', `${a.surfMeshes} mallas`);
ok(a.biomeKept && a.surfGrid === 32, 'el bioma del mundo no cambia; sólo la rejilla de dibujo', `bioma≠32, dibujo=${a.surfGrid}`);
ok(a.galRes === '1k' && a.hasNormal && a.hasRough, 'fotos 1K cargadas al dibujarse (difuso, relieve, rugosidad/oclusión)', JSON.stringify(a.stats));

// 2 · cambio en caliente a Rendimiento: Lambert, mismas mallas
await setGfx({ gfx: 'bajo', gfxAdapt: false });
await frames(20); await wait(1500); await frames(10);
const b = await page.evaluate(() => {
  const g = window.__maze.game, R = g.renderer;
  let std = 0, lam = 0; R.scene.traverse((o) => { const m = o.material; if (o.isMesh && m?.userData?.surf) { if (m.isMeshStandardMaterial) std++; else if (m.isMeshLambertMaterial) lam++; } });
  return { std, lam, res: R.surf.sets.find((st) => st.mat === R.wallMat[32])?.res, prof: R.profileName };
});
ok(b.prof === 'bajo' && b.std === 0 && b.lam > 20, 'Rendimiento: todas las superficies pasan a Lambert en caliente', `${b.lam} Lambert, ${b.std} físicos`);
ok(b.res === '512', 'Rendimiento: fotos de 512', b.res);

// 3 · Personalizado
const c = await setGfx({ gfx: 'custom', gfxAdapt: false, gfxC: { base: 'ultra', tex: '512', pbr: false, noTile: false, shadows: 0, res: 0.7, far: 0.9, veg: 0.6, part: 0.5 } });
await frames(20); await wait(1000); await frames(10);
const c2 = await page.evaluate(() => { const R = window.__maze.game.renderer; return { prof: R.profileName, q: R.quality, sh: R.profile.shadows, far: R.farMul, std: R.wallMat[32].isMeshStandardMaterial, res: R.surf.level.res, base: R.profile.baseName }; });
ok(c.name === 'custom' && c2.q === 0.7 && c2.sh === 0 && !c2.std && c2.res === '512' && c2.base === 'ultra', 'Personalizado: resolución 70 %, sin sombras, texturas 512, materiales sencillos', JSON.stringify(c2));

// vuelta a Ultra y ver el Distrito y el Bosque Hundido
await setGfx({ gfx: 'ultra', gfxAdapt: false });
await goSector('r03.s05'); await frames(30); await wait(2500); await frames(10);
const d = await page.evaluate(() => { const R = window.__maze.game.renderer; const st = R.surf.sets.find((x) => x.mat === R.wallMat[36]); return { std: R.wallMat[36].isMeshStandardMaterial, m: R.wallMat[36].userData.surf, res: st?.res, f: R.floorMat[36].userData.surf }; });
ok(d.std && d.m === 'mamposteria' && d.f === 'adoquin', 'Ultra: el Distrito con mampostería y adoquín', JSON.stringify(d));
await goSector('r04.s01'); await frames(30); await wait(2500); await frames(10);
const e = await page.evaluate(() => { const R = window.__maze.game.renderer; return { w: R.wallMat[38].userData.surf, c: R.ceilMat[38].userData.surf, under: window.__maze.game.player.floor }; });
ok(e.w === 'roca_musgo' && e.c === 'roca' && e.under === 1, 'Bosque Hundido: roca con musgo y techo de roca', JSON.stringify(e));

// 4 · pérdida de contexto
const lost = await page.evaluate(async () => {
  const g = window.__maze.game, R = g.renderer, gl = R.renderer.getContext(), ext = gl.getExtension('WEBGL_lose_context');
  if (!ext) return { skip: true };
  ext.loseContext();
  await new Promise((r) => setTimeout(r, 400));
  const wasLost = R.contextLost;
  ext.restoreContext();
  await new Promise((r) => setTimeout(r, 800));
  for (let i = 0; i < 20; i++) { g.update(1 / 30); R.render(g); }
  return { wasLost, now: R.contextLost, n: R.ctxLosses.length, glLost: gl.isContextLost() };
});
ok(lost.skip || (lost.wasLost && !lost.now && !lost.glLost && lost.n === 1), 'pérdida y recuperación del contexto WebGL', JSON.stringify(lost));

// 5 · panel: grabar y exportar
const rec = await page.evaluate(async () => {
  const g = window.__maze.game, ui = window.__maze.ui || g.ui; const dg = ui?.diag || window.__maze.diag;
  if (!dg) return { skip: 'sin panel' };
  dg.toggle(true);
  document.getElementById('diagRec')?.click();
  const t0 = performance.now();
  // una muestra por segundo de reloj: con SwiftShader un fotograma puede pasar del segundo, así que se espera a 2 muestras
  while ((dg.rec?.length || 0) < 2 && performance.now() - t0 < 25000) await new Promise((r) => requestAnimationFrame(r));
  document.getElementById('diagRec')?.click();
  const orig = URL.createObjectURL; let blob = null; URL.createObjectURL = (b) => { blob = b; return orig.call(URL, b); };
  const data = dg.exportJson(); URL.createObjectURL = orig;
  dg.toggle(false);
  return { n: data.muestras.length, keys: Object.keys(data.muestras[0] || {}), blob: blob?.size || 0, perfil: data.perfil };
});
ok(rec.skip || (rec.n >= 2 && rec.blob > 500 && rec.keys.includes('fps') && rec.keys.includes('texMB')), 'panel de rendimiento: graba y exporta JSON', JSON.stringify(rec));

// 6 · cielo de noche
const sky = await page.evaluate(async () => {
  const g = window.__maze.game, R = g.renderer, w = g.world, p = g.player;
  p.floor = 0; p.x = w.spawn.x; p.y = w.spawn.y;
  g.cycleT = 620; g.updateCycle(0);
  for (let i = 0; i < 30; i++) { g.cycleT = 620; g.update(1 / 30); R.render(g); }
  const u = R.sky.material.uniforms;
  return { moon: u.moonAmt.value, cloud: u.uCloud.value.toArray(), noise: !!u.uNoise.value, night: g.isNight };
});
ok(sky.night && sky.moon > 0.5 && sky.noise, 'noche: luna, estrellas y nubes en el cielo', JSON.stringify(sky));

// 7 · la lluvia no atraviesa techos (planta alta de una casa del Distrito)
const rain = await page.evaluate(async () => {
  const g = window.__maze.game, R = g.renderer, w = g.world, p = g.player;
  const st = (w.vertical?.stairs || []).find((s) => s.kind === 'casa');
  if (!st) return { skip: 'sin casa con planta alta' };
  const [[x0, y0]] = st.path; p.floor = st.f; p.x = x0; p.y = y0; p.vx = p.vy = 0;
  g.cycleT = 300; g.updateCycle(0);
  for (let i = 0; i < 40; i++) { g.update(1 / 30); g.rain = 1; R.render(g); if (i % 8 === 0) await new Promise((r) => setTimeout(r, 0)); }
  const rc = R._rc, u = R.rain.material.uniforms;
  if (!rc) return { err: 'sin pasada' };
  const N = rc.n, px = new Uint8Array(N * N * 4);
  R.renderer.readRenderTargetPixels(rc.rt, 0, 0, N, N, px);
  let cov = 0, covWalk = 0, open = 0, maxH = -99;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const k = (r * N + c) * 4; if (px[k + 3] < 128) continue;
    const h = (px[k] * 256 + px[k + 1]) / 65535 * 112 - 16;
    const wx = rc.x + ((c + 0.5) / N - 0.5) * 64, wz = rc.z - ((r + 0.5) / N - 0.5) * 64;
    const gx = Math.floor(wx), gy = Math.floor(wz);
    if (gx < 0 || gy < 0 || gx >= w.W || gy >= w.H) continue;
    const walk = !w.isBlocked(0, gx, gy);
    if (h > 2.2) { cov++; if (walk) covWalk++; } else if (walk) open++;
    maxH = Math.max(maxH, h);
  }
  // suelo empapado: el material compila con la capa mojada y se dibuja sin errores
  R._wet = 0.95;
  for (let i = 0; i < 6; i++) { g.rain = 1; R.render(g); }
  const wm = R.floorMat[36] || R.floorMat[3];
  return { on: u.occOn.value, passes: R.rainCoverPasses, N, cov, covWalk, open, maxH: +maxH.toFixed(1), rainVis: R.rain.visible,
    wet: +R._wet.toFixed(2), wetKey: wm?.customProgramCacheKey?.() };
});
if (process.env.SHOT) await page.screenshot({ path: 'docs/exp01c/prueba/lluvia.jpg', quality: 80 });
ok(rain.skip || (rain.on === 1 && rain.rainVis && rain.covWalk > 20 && rain.open > 1000), 'lluvia: el mapa de techos cubre suelo transitable bajo la planta alta y deja abierto el resto', JSON.stringify(rain));
ok(rain.skip || (rain.wet > 0.9 && /-wet$/.test(rain.wetKey || '')), 'lluvia: el suelo y los muros se mojan (capa en el sombreador)', JSON.stringify({ wet: rain.wet, key: rain.wetKey }));

ok(errors.length === 0, 'sin errores de página', errors.slice(0, 3).join(' | '));
ok(warns.length === 0, 'sin errores de sombreador ni fotos ausentes', warns.slice(0, 3).join(' | '));
console.log(`\n${pass}/${pass + fail} comprobaciones`);
await browser.close();
process.exit(fail ? 1 : 0);
