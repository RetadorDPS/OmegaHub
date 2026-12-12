/* Medición por escenas del juego real (Misión 3): llamadas de dibujo,
   triángulos, coste de CPU de render y de lógica, y fps en este equipo.
   Uso: [NOADAPT=1] [BD=1] node tools/bench-scenes.mjs [perfil=auto] [etiqueta]
   Servidor estático en :8010. GL por software (SwiftShader) si no hay GPU:
   los fps NO representan un móvil; sirven para comparar antes/después. */
import puppeteer from 'puppeteer-core';
import fs from 'fs';
const profile = process.argv[2] || '';
const label = process.argv[3] || profile || 'base';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.setViewport({ width: 900, height: 420 });
const t0 = Date.now();
// BASE=http://localhost:8020/old/ mide otra versión servida aparte (antes/después con la misma semilla del día)
await page.goto(`${process.env.BASE || 'http://localhost:8010/'}index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
const tLoad = Date.now() - t0;
if (profile) await page.evaluate((p) => { const s = document.getElementById('selQuality'); if (s && [...s.options].some((o) => o.value === p)) { s.value = p; s.dispatchEvent(new Event('change')); } }, profile);
// NOADAPT=1: sin adaptación dinámica (mide el coste real de cada perfil, sombras incluidas)
if (process.env.NOADAPT) await page.evaluate(() => { const c = document.getElementById('chkGfxAdapt'); if (c) { c.checked = false; c.dispatchEvent(new Event('input')); } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Bench'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
const tPlay = Date.now() - t0;
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.renderer.setCameraMode('third'); });
await new Promise((r) => setTimeout(r, 1500));

// instrumenta: coste de CPU de renderer.render y de game.update
await page.evaluate(() => {
  const g = window.__maze.game, R = g.renderer;
  window.__perf = { r: 0, rn: 0, u: 0, un: 0 };
  const rr = R.render.bind(R);
  R.render = (gm) => { const a = performance.now(); rr(gm); window.__perf.r += performance.now() - a; window.__perf.rn++; };
  const uu = g.update.bind(g);
  g.update = (dt) => { const a = performance.now(); uu(dt); window.__perf.u += performance.now() - a; window.__perf.un++; };
});

const scenes = {
  campamento: () => { const g = window.__maze.game, p = g.player, c = g.camp; g.isNight = false; g.cycleT = 200; p.floor = 0; p.x = c.fire.x + 9; p.y = c.fire.y + 4; p.dir = Math.atan2(c.fire.y - p.y, c.fire.x - p.x); p.pitch = 0; },
  pasillo_dia: () => { const g = window.__maze.game, p = g.player, w = g.world; g.isNight = false; g.cycleT = 250; p.floor = 0; const s = window.__spot(); p.x = s.x; p.y = s.y; p.dir = s.dir; p.pitch = 0; },
  pasillo_noche: () => { const g = window.__maze.game, p = g.player; g.isNight = true; g.cycleT = 630; p.floor = 0; const s = window.__spot(); p.x = s.x; p.y = s.y; p.dir = s.dir; p.pitch = 0; g.wakeGrieversForNight(); for (const o of g.grievers) o.attackCd = 99; p.health = 1e6; },
  tuneles: () => { const g = window.__maze.game, p = g.player, w = g.world; g.isNight = false; const h = w.hatches[0]; p.floor = 1; const f = w.nearestFloor(1, h.x + 3, h.y + 3); p.x = f.x; p.y = f.y; p.dir = 0; p.health = 1e6; },
};
await page.evaluate(async () => {
  const W = await import(new URL('src/world.js', location.href).href);
  const g = window.__maze.game, w = g.world;
  // pasillo largo y recto del laberinto (no del Área), mirando a lo largo
  window.__spot = () => {
    for (let ly = 4; ly < w.lh - 4; ly++) for (let lx = 4; lx < w.lw - 10; lx++) {
      let ok = true;
      for (let k = 0; k < 7 && ok; k++) { const t = w.lgrid[0][ly * w.lw + lx + k]; ok = t !== W.T.WALL && t !== W.T.DOOR && w.regionAt(0, (lx + k) * W.DIL + 3, ly * W.DIL + 3) !== 0; }
      if (ok && (lx * 7 + ly * 13) % 5 === 0) return { x: lx * W.DIL + 3, y: ly * W.DIL + 3, dir: 0 };
    }
  };
});
// M3: escenas dentro de Las Ruinas Exteriores (solo si la versión las tiene),
// de día en La Gran Plaza y de noche en El Osario (criaturas despiertas)
if (await page.evaluate(() => !!window.__maze.game.world.sectorById?.get('r02.s05'))) {
  // (M4A) noche real: cycleT ≥ DAY_LEN (600); antes se usaba 0, que es el amanecer
  const at = (id, night) => `() => { const g = window.__maze.game, p = g.player, w = g.world, s = w.sectorById.get('${id}'); let b = null; const r = s.rect, f = s.floor || 0;
    for (let y = r.y0; y < r.y0 + r.h; y += 2) for (let x = r.x0; x < r.x0 + r.w; x += 2) { if (w.grid[f][y * w.W + x] !== 0 || w.regionAt(f, x, y) !== s.n || w.circleBlocked(f, x + 0.5, y + 0.5, 0.5)) continue; const d = Math.hypot(x - s.center.x, y - s.center.y); if (!b || d < b.d) b = { x: x + 0.5, y: y + 0.5, d }; }
    g.isNight = ${night}; g.cycleT = ${night ? 630 : 250}; p.floor = f; p.x = b.x; p.y = b.y; p.dir = 0; p.pitch = 0; p.health = 1e6; for (const o of g.grievers) o.attackCd = 99; }`;
  scenes.ruinas_dia = at('r02.s05', false);
  scenes.ruinas_noche = at('r02.s10', true);
  // M4A: una escena por bioma (los mismos sectores existen en la versión anterior)
  scenes.bosque_dia = at('r02.s02', false);
  scenes.bosque_noche = at('r02.s02', true);
  scenes.pantano_dia = at('r02.s08', false);
  scenes.fortaleza_dia = at('r02.s04', false);
  scenes.cavernas = at('r02.s12', false);
  // M7C: fauna cerca: 8 especies distintas despiertas delante del jugador, en La Gran Plaza de día (mide el coste de los modelos de criatura)
  scenes.fauna_cerca = `() => { (${at('r02.s05', false)})(); const g = window.__maze.game, p = g.player, w = g.world, X = g.wx; const seen = new Set(), list = [];
    for (const c of g.grievers) { if (!c.spec || seen.has(c.spec) || c.spec === 'centinela') continue; seen.add(c.spec); list.push(c); if (list.length >= 8) break; }
    let k = 0; for (const c of list) { if (c.parked || c.dormant) X._unpark?.(c); for (let t = 0; t < 40; t++) { const a = -0.9 + (k + t * 0.37) * 0.24, d = 5 + (k % 3) * 2 + t * 0.1, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d; if (!w.circleBlocked(p.floor, x, y, 0.7)) { c.floor = p.floor; c.x = x; c.y = y; c.home = { x, y }; break; } } c.attackCd = 99; c.dead = false; k++; }
    window.__faunaN = list.filter((c) => !c.dormant && !c.parked).length; }`;
}
const res = { label, tLoad, tPlay, scenes: {} };
for (const [name, fn] of Object.entries(scenes)) {
  await page.evaluate(`(${typeof fn === 'string' ? fn : fn.toString()})()`);
  await new Promise((r) => setTimeout(r, 2500));
  await page.evaluate(() => { Object.assign(window.__perf, { r: 0, rn: 0, u: 0, un: 0 }); });
  const f = await page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); let worst = 0, last = t0;
    const tick = () => { const now = performance.now(); worst = Math.max(worst, now - last); last = now; n++; if (now - t0 < 3000) requestAnimationFrame(tick); else res({ fps: +(n / ((now - t0) / 1000)).toFixed(1), worstMs: Math.round(worst) }); };
    requestAnimationFrame(tick); }));
  const info = await page.evaluate(() => { const g = window.__maze.game, R = g.renderer, r = R.renderer.info, P = window.__perf;
    let shadow = 0; R.scene.traverse((o) => { if (o.isLight && o.castShadow) shadow++; });
    return { calls: r.render.calls, tris: r.render.triangles, geos: r.memory.geometries, tex: r.memory.textures,
      renderMs: +(P.r / Math.max(1, P.rn)).toFixed(2), updateMs: +(P.u / Math.max(1, P.un)).toFixed(2),
      pixelRatio: +R.renderer.getPixelRatio().toFixed(2), shadowLights: shadow,
      heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
      far: Math.round(R.camera.far), profile: R.profileName || null, dynScale: R.dynScale, fauna: window.__faunaN };
  });
  res.scenes[name] = { ...f, ...info };
  console.log(name.padEnd(14), JSON.stringify(res.scenes[name]));
  if (process.env.BD) {
    // desglose: triángulos por grupo de lo que pasa el frustum y la capa de la cámara
    const bd = await page.evaluate(() => {
      // lista real de dibujo del último fotograma (tras frustum y capas)
      const R = window.__maze.game.renderer, r = R.renderer;
      r.render(R.scene, R.camera);
      const L = r.renderLists.get(R.scene, 0), by = {};
      for (const it of [...L.opaque, ...L.transmissive, ...L.transparent]) {
        const o = it.object, g = it.geometry;
        let n = g.index ? g.index.count : g.attributes.position.count;
        if (it.group) n = Math.min(n, it.group.count);
        n = (n / 3) * (o.isInstancedMesh ? o.count : 1);
        let a = o, path = []; while (a && path.length < 2) { if (a.name) path.unshift(a.name); a = a.parent; }
        const k = (path.join('/') || '-') + ' ' + o.type + ' ' + it.material.type + (o.isInstancedMesh ? ' x' + o.count : '');
        by[k] = by[k] || [0, 0]; by[k][0]++; by[k][1] += Math.round(n);
      }
      return Object.entries(by).sort((a, b) => b[1][1] - a[1][1]).slice(0, 8);
    });
    for (const [k, v] of bd) console.log('   ', String(v[1]).padStart(7), 'tri', String(v[0]).padStart(4), 'mallas ', k);
  }
}
fs.mkdirSync('_tmp/bench', { recursive: true });
fs.writeFileSync(`_tmp/bench/${label}.json`, JSON.stringify(res, null, 1));
console.log('carga', tLoad, 'ms · partida', tPlay, 'ms');
await browser.close();
