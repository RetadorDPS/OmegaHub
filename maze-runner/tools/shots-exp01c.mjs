/* EXP-01C §3/§19 · Capturas comparables «antes/después» y medidas de rendimiento.
   Uso: [BASE=http://localhost:8010/] [OUT=antes] [PROFILE=alto] [ONLY=galerias,colosos] node tools/shots-exp01c.mjs

   Todo es determinista para poder comparar: misma semilla (SEED, 20261221 por defecto),
   misma escena (posición y dirección calculadas desde los datos del mundo, no al azar),
   misma hora (cycleT fijo), mismo perfil gráfico, misma resolución (1280×640) y la cámara
   del juego (tercera persona, HUD oculto para ver el escenario).
   Salida: docs/exp01c/<OUT>/<escena>.jpg y docs/exp01c/<OUT>/medidas.json
   (llamadas de dibujo, triángulos, geometrías, texturas, programas, memoria JS y
   milisegundos por fotograma medidos en esa vista). Chrome sin GPU (SwiftShader):
   los milisegundos sólo valen para comparar entre sí, no son los de un teléfono. */
import puppeteer from 'puppeteer-core';
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:8010/';
const OUTN = process.env.OUT || 'antes';
const SEED = +(process.env.SEED || 20261221);
const PROFILE = process.env.PROFILE || 'alto';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const OUT = new URL(`../docs/exp01c/${OUTN}/`, import.meta.url);
mkdirSync(OUT, { recursive: true });
const DAY = 600;   // DAY_LEN de game.js
const HOURS = { manana: 120, mediodia: 300, tarde: 520, noche: DAY + 20 };

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.setViewport({ width: 1280, height: 640 });
await page.goto(`${BASE}index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 60000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click());
await page.waitForSelector('#inpName', { timeout: 15000 }).catch(() => {});
await page.type('#inpName', 'Capturas').catch(() => {});
await page.evaluate(() => document.getElementById('btnStart')?.click());
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 60000 });
await page.evaluate(async (seed) => { const g = window.__maze.game; await g.startRun({ name: 'Capturas', seedMode: 'manual', seed, difficulty: 'normal', sound: false, personaje: 'mateo' }); }, SEED);
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 60000 });
const prof = await page.evaluate((pr) => {
  const g = window.__maze.game, R = g.renderer;
  g.skipIntro(true); g.player.maxHealth = g.player.health = 1e6;
  R.setProfile(pr, { auto: false, adaptive: false });
  R.dynScale = 1; R._applyPixelRatio?.();
  // sólo el lienzo del juego: se oculta todo lo demás (HUD, botones, avisos)
  const cv = R.renderer.domElement;
  const hideAround = (el) => { const par = el.parentElement; if (!par) return; for (const sib of par.children) if (sib !== el && sib.tagName !== 'SCRIPT') sib.style.visibility = 'hidden'; if (par !== document.body) hideAround(par); };
  hideAround(cv);
  const st = document.createElement('style'); st.textContent = '#toasts,.toast{display:none!important}'; document.head.appendChild(st);
  // ayudas para las escenas
  const w = g.world;
  window.__c = {
    // dirección más despejada desde (x,y): marcha por 48 rumbos hasta el primer muro
    open(f, x, y, maxD = 70) {
      let best = 0, bd = -1;
      for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2; let d = 0.5; for (; d < maxD; d += 0.5) if (w.isBlocked(f, Math.floor(x + Math.cos(a) * d), Math.floor(y + Math.sin(a) * d))) break; if (d > bd) { bd = d; best = a; } }
      return { dir: best, dist: bd };
    },
    // celda libre del sector con la vista más larga (rejilla cada 3 u, orden fijo)
    spot(sid, prefer = 'open') { const s = w.sectorById.get(sid); return this.spotRect(s.floor || 0, s.rect, s.n, prefer); },
    spotRect(f, rect, n, prefer = 'open') {
      let best = null;
      const { x0, y0, w: sw, h: sh } = rect;
      for (let y = y0 + 2; y < y0 + sh - 2; y += 3) for (let x = x0 + 2; x < x0 + sw - 2; x += 3) {
        const cx = Math.floor(x) + 0.5, cy = Math.floor(y) + 0.5;
        if ((n != null && w.region[f][Math.floor(cy) * w.W + Math.floor(cx)] !== n) || w.circleBlocked(f, cx, cy, 0.8)) continue;
        const o = this.open(f, cx, cy, 60); const sc = prefer === 'open' ? o.dist : -Math.abs(o.dist - 24);
        if (!best || sc > best.sc) best = { f, x: cx, y: cy, dir: o.dir, sc };
      }
      return best;
    },
    // mirando a un punto desde 14–26 u con línea de vista (como shots-exp01b)
    toward(sid, tx, ty) {
      const s = w.sectorById.get(sid), f = s.floor || 0;
      for (const d of [18, 22, 14, 26, 10]) for (let k = 0; k < 24; k++) {
        const a = k / 24 * Math.PI * 2, x = tx + Math.cos(a) * d, y = ty + Math.sin(a) * d;
        if (x < 1 || y < 1 || x > w.W - 2 || y > w.H - 2) continue;
        if (w.region[f][Math.floor(y) * w.W + Math.floor(x)] !== s.n || w.circleBlocked(f, x, y, 0.7)) continue;
        let vis = true; for (let t = 0.15; t < 0.85 && vis; t += 0.05) if (w.grid[f][Math.floor(y + (ty - y) * t) * w.W + Math.floor(x + (tx - x) * t)] === 1) vis = false;
        if (vis) return { f, x, y, dir: Math.atan2(ty - y, tx - x) };
      }
      return null;
    },
  };
  return R.profileName;
}, PROFILE);

// Escenas: cada una devuelve {f,x,y,dir} a partir de los datos del mundo
const SCENES = [
  ['area-manana', 'manana', `(() => { const w = g.world; const o = __c.open(0, w.spawn.x, w.spawn.y); return { f: 0, x: w.spawn.x, y: w.spawn.y, dir: o.dir }; })()`],
  ['area-mediodia', 'mediodia', `(() => { const w = g.world; const o = __c.open(0, w.spawn.x, w.spawn.y); return { f: 0, x: w.spawn.x, y: w.spawn.y, dir: o.dir }; })()`],
  ['area-tarde', 'tarde', `(() => { const w = g.world; const o = __c.open(0, w.spawn.x, w.spawn.y); return { f: 0, x: w.spawn.x, y: w.spawn.y, dir: o.dir }; })()`],
  ['area-noche', 'noche', `(() => { const w = g.world; const o = __c.open(0, w.spawn.x, w.spawn.y); return { f: 0, x: w.spawn.x, y: w.spawn.y, dir: o.dir }; })()`],
  ['corredor-r1', 'mediodia', `(() => { const b = g.world.blocks.find((b) => !b.isGlade && b.r === 0 && b.c === 1) || g.world.blocks.find((b) => !b.isGlade); return __c.spotRect(0, b, null, 'mid'); })()`],
  ['galerias', 'mediodia', `(() => { const w = g.world, s = w.sectorById.get('r03.s01'), lm = (w.landmarks||[]).find((l) => l.sid === s.id); return (lm && __c.toward(s.id, lm.x, lm.y)) || __c.spot(s.id); })()`],
  ['galerias-colosos', 'mediodia', `(() => { const w = g.world, a = w.sectorById.get('r03.s01'), b = w.sectorById.get('r03.s02'); return __c.toward('r03.s01', (a.center.x + b.center.x) / 2, (a.center.y + b.center.y) / 2) || __c.spot('r03.s01', 'mid'); })()`],
  ['colosos', 'mediodia', `(() => { const w = g.world, s = w.sectorById.get('r03.s02'), lm = (w.landmarks||[]).find((l) => l.sid === s.id); return (lm && __c.toward(s.id, lm.x, lm.y)) || __c.spot(s.id); })()`],
  ['verdugo', 'mediodia', `(() => { const w = g.world, s = w.sectorById.get('r03.s03'), lm = (w.landmarks||[]).find((l) => l.sid === s.id); return (lm && __c.toward(s.id, lm.x, lm.y)) || __c.spot(s.id); })()`],
  ['murallas', 'mediodia', `__c.spot('r03.s04')`],
  ['distrito', 'mediodia', `(() => { const w = g.world, s = w.sectorById.get('r03.s05'), lm = (w.landmarks||[]).find((l) => l.sid === s.id); return (lm && __c.toward(s.id, lm.x, lm.y)) || __c.spot(s.id); })()`],
  ['umbral', 'mediodia', `(() => { const w = g.world, s = w.sectorById.get('r03.s06'), lm = (w.landmarks||[]).find((l) => l.sid === s.id); return (lm && __c.toward(s.id, lm.x, lm.y)) || __c.spot(s.id); })()`],
  ['bosque-hundido', 'mediodia', `(() => { const w = g.world, s = w.sectorById.get('r04.s01'), lm = (w.landmarks||[]).find((l) => l.sid === s.id); return (lm && __c.toward(s.id, lm.x, lm.y)) || __c.spot(s.id); })()`],
  ['sala-oculta', 'mediodia', `(() => { const w = g.world, L = w.hollows?.list || [], h = L.find((h) => (h.floor||0) === 0 && h.cls === 'sala' && /^r03/.test(h.sid||'')) || L.find((h) => (h.floor||0) === 0 && h.cls === 'sala') || L[0]; const x = h.inner[0] + 0.5, y = h.inner[1] + 0.5; const o = __c.open(h.floor||0, x, y, 30); return { f: h.floor||0, x, y, dir: o.dir }; })()`],
  ['refugio', 'mediodia', `(() => { const w = g.world, q = (w.refugios?.list||[]).find((q) => (q.floor||0) === 0 && q.rtype === 'campamento') || (w.refugios?.list||[]).find((q) => (q.floor||0) === 0); return __c.toward(q.sid, q.x, q.y) || { f: q.floor, x: q.x + 4, y: q.y, dir: Math.PI }; })()`],
  ['escalera-casa', 'mediodia', `(() => { const st = (g.world.vertical?.stairs||[]).find((s) => s.kind === 'casa'); const [[x0, y0], [x1, y1]] = st.path; const a = Math.atan2(y1 - y0, x1 - x0); return { f: st.f, x: x0 - Math.cos(a) * 2.5, y: y0 - Math.sin(a) * 2.5, dir: a }; })()`],
  ['balcon', 'mediodia', `(() => { const st = (g.world.vertical?.stairs||[]).find((s) => s.kind === 'escalinata'); const [[x0, y0], [x1, y1]] = st.path; const a = Math.atan2(y1 - y0, x1 - x0); return { f: st.f, x: x0 - Math.cos(a) * 5, y: y0 - Math.sin(a) * 5, dir: a }; })()`],
  ['galerias-noche', 'noche', `(() => { const w = g.world, s = w.sectorById.get('r03.s01'), lm = (w.landmarks||[]).find((l) => l.sid === s.id); return (lm && __c.toward(s.id, lm.x, lm.y)) || __c.spot(s.id); })()`],
  // EXP-01C §12: con lluvia fuerte y el suelo empapado (techos, balcones y arcos no dejan pasar la lluvia)
  ['lluvia-casa', 'mediodia', `(() => { const st = (g.world.vertical?.stairs||[]).find((s) => s.kind === 'casa'); const [[x0, y0], [x1, y1]] = st.path; const a = Math.atan2(y1 - y0, x1 - x0); return { f: st.f, x: x0 - Math.cos(a) * 2.5, y: y0 - Math.sin(a) * 2.5, dir: a }; })()`, { rain: 1 }],
  ['lluvia-balcon', 'mediodia', `(() => { const st = (g.world.vertical?.stairs||[]).find((s) => s.kind === 'escalinata'); const [[x0, y0], [x1, y1]] = st.path; const a = Math.atan2(y1 - y0, x1 - x0); return { f: st.f, x: x0 - Math.cos(a) * 5, y: y0 - Math.sin(a) * 5, dir: a }; })()`, { rain: 1 }],
  ['lluvia-distrito', 'tarde', `(() => { const w = g.world, s = w.sectorById.get('r03.s05'), lm = (w.landmarks||[]).find((l) => l.sid === s.id); return (lm && __c.toward(s.id, lm.x, lm.y)) || __c.spot(s.id); })()`, { rain: 1 }],
];

const MED = new URL('medidas.json', OUT);
// se conservan las escenas ya medidas en esta carpeta (ONLY= rehace sólo unas)
const prev = existsSync(MED) ? JSON.parse(readFileSync(MED, 'utf8')) : null;
const rows = prev && prev.seed === SEED && prev.profile === PROFILE ? prev.rows.filter((r) => !SCENES.some(([n]) => n === r.name) || (ONLY && !ONLY.includes(r.name))) : [];
const save = () => writeFileSync(MED, JSON.stringify({ seed: SEED, profile: PROFILE, viewport: [1280, 640], swiftshader: true, date: new Date().toISOString(), rows: [...rows].sort((a, b) => SCENES.findIndex(([n]) => n === a.name) - SCENES.findIndex(([n]) => n === b.name)), errors: errors.slice(0, 10) }, null, 1));
for (const [name, hour, expr, opt = {}] of SCENES) {
  if (ONLY && !ONLY.includes(name)) continue;
  const res = await page.evaluate(async (expr, cyc, opt) => {
    const g = window.__maze.game, p = g.player, R = g.renderer;
    let sp; try { sp = (0, eval)(`(function(g, __c){ return ${expr}; })`)(g, window.__c); } catch (e) { return { err: e.message }; }
    if (!sp) return { err: 'sin sitio' };
    for (const gr of g.grievers || []) gr.parked = true;
    g.cycleT = cyc; g.updateCycle(0);
    p.floor = sp.f; p.x = sp.x; p.y = sp.y; p.vx = p.vy = 0; p.z = 0;
    p.dir = p.body = sp.dir; if ('camYaw' in p) p.camYaw = sp.dir;
    p.flashOn = cyc >= 600 || sp.f === 1;
    // asentar: construir lo que rodea, cámara quieta y hora fija
    const away = () => { const c = g.companion; if (c) { c.x = p.x - Math.cos(sp.dir) * 60; c.y = p.y - Math.sin(sp.dir) * 60; c.fl = p.floor; c.vx = c.vy = 0; } g.rain = opt.rain || 0; if (opt.rain) R._wet = 0.95; };
    for (let i = 0; i < 90; i++) { g.cycleT = cyc; g.update(1 / 30); away(); p.dir = p.body = sp.dir; R.render?.(g, 1 / 30); if (i % 10 === 0) await new Promise((r) => setTimeout(r, 0)); }
    // la oclusión anticipa según la velocidad de la cámara en tiempo real: tras el salto
    // hay que dejarla quieta unos instantes de reloj (si no, las llamadas varían ×2 entre ejecuciones)
    for (let i = 0; i < 10; i++) { g.cycleT = cyc; g.update(1 / 30); away(); p.dir = p.body = sp.dir; R.render?.(g, 1 / 30); await new Promise((r) => setTimeout(r, 80)); }
    // medir: 30 fotogramas
    const gl = R.renderer.getContext(); const px = new Uint8Array(4);
    const t0 = performance.now(); let calls = 0, tris = 0;
    for (let i = 0; i < 30; i++) { g.cycleT = cyc; g.update(1 / 30); away(); p.dir = p.body = sp.dir; R.render(g, 1 / 30); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); calls += R.frameInfo?.calls || 0; tris += R.frameInfo?.tris || 0; }
    const ms = (performance.now() - t0) / 30;
    const info = R.renderer.info, mem = performance.memory;
    return { at: [sp.x, sp.y, sp.dir].map((v) => +v.toFixed(2)), f: sp.f, ms: +ms.toFixed(1), calls: Math.round(calls / 30), tris: Math.round(tris / 30),
      geos: info.memory.geometries, tex: info.memory.textures, progs: info.programs?.length || 0, heapMB: mem ? Math.round(mem.usedJSHeapSize / 1048576) : null,
      px: R.renderer.getPixelRatio(), cycleT: g.cycleT, night: g.isNight };
  }, expr, HOURS[hour], opt);
  if (res.err) { console.log(`  ✗ ${name}: ${res.err}`); rows.push({ name, err: res.err }); continue; }
  await new Promise((r) => setTimeout(r, 200));
  writeFileSync(new URL(`${name}.jpg`, OUT), await page.screenshot({ type: 'jpeg', quality: 85 }));
  rows.push({ name, hour, ...res }); save();
  // AB=1: coste de cada capa de material en la misma vista (misma página, ya asentada)
  if (process.env.AB) {
    const ab = await page.evaluate(async () => {
      const g = window.__maze.game, R = g.renderer, gl = R.renderer.getContext(), px = new Uint8Array(4);
      const S = (await import('./src/data/surfaces.js')).SURF_LEVELS, A0 = { ...S.alto };
      const meas = async () => { for (let i = 0; i < 8; i++) { R.render(g, 1 / 30); await new Promise((r) => setTimeout(r, 0)); }
        const t0 = performance.now(); for (let i = 0; i < 20; i++) { R.render(g, 1 / 30); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return +((performance.now() - t0) / 20).toFixed(0); };
      const out = {};
      const set = async (k, lv, on = true) => { Object.assign(S.alto, A0, lv); R.surfacesOn = on; R._buildSurfaces(); await new Promise((r) => setTimeout(r, 1500)); out[k] = await meas(); };
      await set('alto', {});
      globalThis.__mzNTMode = 'grad'; await set('ntGrad', {});
      globalThis.__mzNTMode = undefined;
      await set('sinAntirrep', { noTile: false });
      await set('sinARM', { noTile: false, arm: false });
      await set('lambert', { std: false, noTile: false, arm: false });
      await set('sinSuperficies', {}, false);
      R.surfacesOn = true; Object.assign(S.alto, A0); R._buildSurfaces();
      return out;
    });
    console.log('    AB', JSON.stringify(ab));
  }
  // CALLS=1: desglose de las llamadas de dibujo de un fotograma (pasada, grupo de la escena y material)
  if (process.env.CALLS) {
    const br = await page.evaluate(() => {
      const g = window.__maze.game, R = g.renderer, r = R.renderer, top = (o) => { let q = o; while (q.parent && q.parent !== R.scene) q = q.parent; return q.name || q.type; };
      const cnt = new Map(), orig = r.renderBufferDirect.bind(r);
      r.renderBufferDirect = (cam, scene, geo, mat, obj, grp) => { const rt = r.getRenderTarget(); const k = `${rt ? (rt.isWebGLCubeRenderTarget ? 'cubo' : rt.depthTexture || rt.texture?.name || 'rt' + rt.width) : 'main'} · ${top(obj)} · ${mat.name || mat.type}`; const e = cnt.get(k) || [0, 0]; const n = grp ? grp.count : geo.index ? geo.index.count : geo.attributes.position.count; e[0]++; e[1] += Math.round(n / 3 * (obj.isInstancedMesh ? obj.count : 1)); cnt.set(k, e); return orig(cam, scene, geo, mat, obj, grp); };
      R.render(g, 1 / 30);
      r.renderBufferDirect = orig;
      return [...cnt].sort((a, b) => b[1][1] - a[1][1]).slice(0, 40);
    });
    for (const [k, [n, t]] of br) console.log('    ' + String(n).padStart(4) + ' ' + String(t).padStart(8) + ' tri  ' + k);
  }
  // PROBE="x,y;x,y": qué objeto dibuja esos píxeles (para localizar defectos en las capturas)
  if (process.env.PROBE) for (const pt of process.env.PROBE.split(';')) {
    const [px, py] = pt.split(',').map(Number);
    const hits = await page.evaluate(async (px, py) => {
      const THREE = await import('./vendor/three.module.js');
      const R = window.__maze.game.renderer, cv = R.renderer.domElement;
      const rc = new THREE.Raycaster();
      rc.setFromCamera(new THREE.Vector2(px / cv.clientWidth * 2 - 1, -(py / cv.clientHeight * 2 - 1)), R.camera);
      const path = (o) => { const n = []; for (let q = o; q && n.length < 6; q = q.parent) n.push((q.name || q.type) + (q.userData && Object.keys(q.userData).length ? '{' + Object.keys(q.userData).join(',') + '}' : '')); return n.join(' < '); };
      return rc.intersectObjects(R.scene.children, true).filter((h) => h.object.visible && !h.object.isPoints && !h.object.isSprite && !h.object.isLine).slice(0, 4).map((h) => {
        const m = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material;
        return { d: +h.distance.toFixed(2), path: path(h.object), mat: m?.name || m?.type, map: m?.map?.image?.src?.slice(-40) || (m?.map ? 'canvas' : null), color: m?.color?.getHexString?.(), inst: h.instanceId, alphaTest: m?.alphaTest, tris: h.object.geometry?.index ? h.object.geometry.index.count / 3 : h.object.geometry?.attributes.position.count / 3 };
      });
    }, px, py).catch((e) => String(e));
    console.log('    sondeo', pt, JSON.stringify(hits));
  }
  console.log(`  ${name.padEnd(17)} ${String(res.ms).padStart(6)} ms · ${String(res.calls).padStart(4)} llamadas · ${String(res.tris).padStart(8)} tri · geo ${res.geos} · tex ${res.tex} · prog ${res.progs} · ${res.heapMB} MB`);
}
save();
console.log(`perfil ${prof} · semilla ${SEED} · ${rows.filter((r) => !r.err).length} escenas · errores de página: ${errors.length ? errors.slice(0, 3) : 'ninguno'}`);
await browser.close();
