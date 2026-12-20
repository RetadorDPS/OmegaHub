/* v20: la oclusión por bloques no puede cambiar la imagen. Desde muchas
   posiciones y direcciones al azar (Área, laberinto de día/noche, subsuelo,
   1ª y 3ª persona) dibuja el mismo fotograma con y sin oclusión y compara
   píxel a píxel. También mide cuánto se ahorra (llamadas y triángulos).
   Uso: node tools/test-occlusion.mjs [n=60]   (servidor en :8010) */
import puppeteer from 'puppeteer-core';
const N = +(process.argv[2] || 60);
const DUMP = process.env.DUMP != null ? +process.env.DUMP : -1;   // DUMP=-2: analiza todos los casos que fallen
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.setViewport({ width: 640, height: 360 });
await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Occl'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.health = 1e6; });
await new Promise((r) => setTimeout(r, 1500));
await page.evaluate(async () => {
  const W = await import('/src/world.js');
  const g = window.__maze.game, R = g.renderer, w = g.world, gl = R.renderer.getContext();
  // reloj falso: la cámara se asienta con pasos de 16,7 ms y luego el tiempo se
  // congela para que los fotogramas comparados sean idénticos
  const realNow = performance.now.bind(performance); let fake = realNow();
  window.__realNow = realNow;
  performance.now = () => fake;
  let seed = 12345; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  const grab = () => { const c = R.renderer.domElement, b = new Uint8Array(c.width * c.height * 4); gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
  const cmp = (a, b) => { let d = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) d++; return d / (a.length / 4); };
  window.__case = (k) => {
    const p = g.player;
    const floor = k % 5 === 4 ? 1 : 0;
    let x, y;
    // sitio legal: a más de 0,45 u de cualquier muro (el radio del jugador es 0,34;
    // pegada a un muro, la cámara lo recortaría con su plano cercano y se vería
    // a través, cosa que en el juego no puede pasar)
    // (ni sobre el vacío del Acantilado: el jugador caería)
    // EXP-01: ni dentro de un obstáculo que el juego no deja pisar (troncos,
    // columnas y rocas de bioma, parkour): el caso 6 dejaba al jugador dentro
    // de un tronco y la cámara volumétrica, con razón, no salía de él
    const wallAt = (px, py) => { const c = w.grid[floor][Math.floor(py) * w.W + Math.floor(px)]; return c === W.T.WALL || c === W.T.VOID; };
    const R0 = 0.45;
    for (let t = 0; t < 500; t++) { x = 3 + rnd() * (w.W - 6); y = 3 + rnd() * (w.H - 6); if (!wallAt(x, y) && !wallAt(x - R0, y - R0) && !wallAt(x + R0, y - R0) && !wallAt(x - R0, y + R0) && !wallAt(x + R0, y + R0) && !wallAt(x - R0, y) && !wallAt(x + R0, y) && !wallAt(x, y - R0) && !wallAt(x, y + R0) && !w.circleBlocked(floor, x, y, R0)) break; }
    p.floor = floor; p.x = x; p.y = y; p.dir = rnd() * Math.PI * 2; p.pitch = (rnd() - 0.4) * 0.6;
    // entre caso y caso el bucle del juego sigue: sin caída ni salto pendientes
    p.fall = null; p.fallY = 0; p.z = 0; p.vz = 0; p.health = 1e6;
    g.isNight = k % 3 === 1;
    R.setCameraMode('third'); R.orbit = k % 4 === 1 ? 1 : 0;   // M6A: solo 3.ª persona (detrás o de lado)
    R.occlusion = true;
    for (let i = 0; i < 90; i++) { fake += 16.7; R.render(g); }   // asienta cámara, niebla y bloques
    R.render(g); const a = grab(); const ia = { c: R.renderer.info.render.calls, t: R.renderer.info.render.triangles };
    // coste real del cálculo de visibilidad (reloj de verdad)
    const c = R.camera.position, t0 = realNow();
    for (let i = 0; i < 20; i++) R._vis.compute(floor, c.x, c.y, c.z, R.camera.far);
    const visMs = (realNow() - t0) / 20;
    R._visKey = '';
    R.render(g); const a2 = grab();
    R.occlusion = false;
    R.render(g); const b = grab(); const ib = { c: R.renderer.info.render.calls, t: R.renderer.info.render.triangles };
    const noise = cmp(a, a2);            // dos fotogramas seguidos con oclusión: ruido de base
    const frac = Math.max(0, cmp(a2, b) - noise);
    if (k === window.__dump || (window.__dump === -2 && frac > 0.003)) {   // DUMP=k: guarda con/sin oclusión y la diferencia para revisarlas
      const c = R.renderer.domElement, W2 = c.width, H2 = c.height;
      const toURL = (buf, diff) => { const cv = document.createElement('canvas'); cv.width = W2; cv.height = H2; const cx = cv.getContext('2d'); const im = cx.createImageData(W2, H2);
        for (let yy = 0; yy < H2; yy++) for (let xx = 0; xx < W2; xx++) { const s0 = ((H2 - 1 - yy) * W2 + xx) * 4, d0 = (yy * W2 + xx) * 4;
          if (diff) { const d = Math.abs(a2[s0] - b[s0]) + Math.abs(a2[s0 + 1] - b[s0 + 1]) + Math.abs(a2[s0 + 2] - b[s0 + 2]) > 60; im.data[d0] = d ? 255 : b[s0] * 0.3; im.data[d0 + 1] = b[s0 + 1] * 0.3; im.data[d0 + 2] = b[s0 + 2] * 0.3; }
          else { im.data[d0] = buf[s0]; im.data[d0 + 1] = buf[s0 + 1]; im.data[d0 + 2] = buf[s0 + 2]; } im.data[d0 + 3] = 255; }
        cx.putImageData(im, 0, 0); return cv.toDataURL('image/png'); };
      // ¿qué bloque oculto hace falta? se prueba uno a uno
      R.occlusion = true; R._visKey = ''; R.render(g);
      const base = cmp(grab(), b), hid = R._visMeshes.filter((m) => m.layers.mask === 2), culprits = [];
      for (const m of hid) { m.layers.set(0); R.renderer.render(R.scene, R.camera); const d = cmp(grab(), b); m.layers.set(1); if (d < base - 0.0002) culprits.push({ name: m.name, cx: m.userData.cx, cy: m.userData.cy, gain: +(base - d).toFixed(5), parent: m.parent?.name }); }
      const fl = R.wallFlora; let floraGain = 0;
      if (fl) { const hidF = [...fl.chunks.values()].filter((x) => !x.visible); for (const x of hidF) x.visible = true; R.renderer.render(R.scene, R.camera); floraGain = base - cmp(grab(), b); for (const x of hidF) x.visible = false; }
      const sf = R._setFloraVis; R._setFloraVis = function () { return sf.call(this, null); };
      R._visKey = ''; R.render(g); const floraAll = cmp(grab(), b); R._setFloraVis = sf;
      const pv = R._vis.pointVisible; R._vis.pointVisible = () => true; R._visKey = ''; R.render(g); const creaturesAll = cmp(grab(), b); R._vis.pointVisible = pv;
      window.__culprits = { k, frac, floraAll, creaturesAll, base, hidden: hid.length, culprits, floraGain, p: [p.x, p.y, p.dir, p.pitch] };
      R.occlusion = false; R.render(g);
      (window.__allCulprits ||= []).push(window.__culprits);
      window.__dumped = { on: toURL(a2), off: toURL(b), diff: toURL(null, true), cam: R.camera.position.toArray(), far: R.camera.far };
    }
    return { k, floor, x: +x.toFixed(1), y: +y.toFixed(1), dir: +p.dir.toFixed(2), mode: R.mode, night: g.isNight, noise, frac, ia, ib, visMs };
  };
});
if (DUMP !== -1) await page.evaluate((d) => { window.__dump = d; }, DUMP);
const res = { cases: 0, worst: 0, worstCase: null, bad: 0, callsOn: 0, callsOff: 0, trisOn: 0, trisOff: 0, visMs: 0, noise: 0 };
for (let k = 0; k < N; k++) {
  const r = await page.evaluate((k) => window.__case(k), k);
  res.cases++; res.callsOn += r.ia.c; res.callsOff += r.ib.c; res.trisOn += r.ia.t; res.trisOff += r.ib.t; res.visMs += r.visMs;
  res.noise = Math.max(res.noise, r.noise);
  if (r.frac > res.worst) { res.worst = r.frac; res.worstCase = { k: r.k, floor: r.floor, x: r.x, y: r.y, dir: r.dir, mode: r.mode, night: r.night }; }
  if (r.frac > 0.003) { res.bad++; console.log('caso con diferencia', JSON.stringify({ k: r.k, frac: +(r.frac * 100).toFixed(3), floor: r.floor, x: r.x, y: r.y, mode: r.mode, night: r.night })); }
}
await page.evaluate(() => { window.__maze.game.renderer.occlusion = true; performance.now = window.__realNow; });
if (DUMP === -2) console.log(JSON.stringify(await page.evaluate(() => window.__allCulprits || []), null, 1));
if (DUMP >= 0) {
  const fs = await import('node:fs');
  const d = await page.evaluate(() => window.__dumped);
  if (d) { for (const k of ['on', 'off', 'diff']) fs.writeFileSync(`_tmp/occl-${DUMP}-${k}.png`, Buffer.from(d[k].split(',')[1], 'base64')); console.log(JSON.stringify(await page.evaluate(() => window.__culprits))); console.log('volcado', DUMP, 'cámara', d.cam, 'far', d.far); }
}
const pct = (a, b) => (100 * (1 - a / b)).toFixed(1) + '%';
console.log(`casos ${res.cases} · peor diferencia ${(res.worst * 100).toFixed(3)}% de píxeles`, res.worstCase ? JSON.stringify(res.worstCase) : '');
console.log(`llamadas de dibujo: ${res.callsOff} → ${res.callsOn} (−${pct(res.callsOn, res.callsOff)}) · triángulos: ${res.trisOff} → ${res.trisOn} (−${pct(res.trisOn, res.trisOff)})`);
console.log(`ruido de base entre fotogramas idénticos: ${((res.noise || 0) * 100).toFixed(3)}%`);
console.log(`cálculo de visibilidad: ${(res.visMs / res.cases).toFixed(2)} ms por recálculo (media)`);
const ok = res.bad === 0 && errors.length === 0;
if (errors.length) console.log('errores JS:', errors.slice(0, 3));
console.log(ok ? 'OK: la oclusión no cambia la imagen' : `FALLO: ${res.bad} casos con diferencias > 0,3 %`);
await browser.close();
process.exit(ok ? 0 : 1);
