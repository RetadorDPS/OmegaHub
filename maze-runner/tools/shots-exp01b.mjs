/* EXP-01B §15 · Capturas reales de cada sector nuevo y mapa general.
   Uso: [BASE=http://localhost:8010/] node tools/shots-exp01b.mjs   (semilla del día)

   Para los 6 sectores de la R3 y el Bosque Hundido:
     · <sector>-juego.jpg   la vista del juego (cámara del juego, HUD incluido),
                            con el corredor delante de su hito y mirándolo;
     · <sector>-alto.jpg    vista alta en oblicuo con la cámara libre, sin niebla (no es la del juego)
                            para ver la arquitectura del sector;
   y el mapa general cartografiado entero (superficie y bajo tierra):
     · mapa-general-superficie.jpg, mapa-general-bajo-tierra.jpg
   Todo en docs/exp01b/sectores/. Chrome sin GPU (SwiftShader). */
import puppeteer from 'puppeteer-core';
import { writeFileSync, mkdirSync } from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:8010/';
const OUT = new URL('../docs/exp01b/sectores/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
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
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.maxHealth = g.player.health = 1e6; for (const gr of g.grievers) gr.parked = true; g.isNight = false; });
await new Promise((r) => setTimeout(r, 1500));

const SECTORS = ['r03.s01', 'r03.s02', 'r03.s03', 'r03.s04', 'r03.s05', 'r03.s06', 'r04.s01'];
const done = [];
for (const sid of SECTORS) {
  const res = await page.evaluate(async (sid) => {
    const g = window.__maze.game, w = g.world, p = g.player, R = g.renderer, s = w.sectorById.get(sid), f = s.floor;
    // el hito del sector (o su centro) y un sitio libre a 14–26 u, con línea de vista
    const lm = (w.landmarks || []).find((l) => l.sid === sid) || (s.landmarks || [])[0] || { x: s.center.x, y: s.center.y };
    let at = null;
    for (const d of [18, 22, 14, 26, 10]) { for (let k = 0; k < 24 && !at; k++) { const a = k / 24 * Math.PI * 2, x = lm.x + Math.cos(a) * d, y = lm.y + Math.sin(a) * d; if (w.region[f][Math.floor(y) * w.W + Math.floor(x)] !== s.n || w.circleBlocked(f, x, y, 0.7)) continue; let vis = true; for (let t = 0.15; t < 0.85 && vis; t += 0.05) { const qx = Math.floor(x + (lm.x - x) * t), qy = Math.floor(y + (lm.y - y) * t); if (w.grid[f][qy * w.W + qx] === 1) vis = false; } if (vis) at = [x, y]; } if (at) break; }
    if (!at) { const c = w.nearestFloor ? w.nearestFloor(f, s.center.x, s.center.y) : { x: s.center.x, y: s.center.y }; at = [c.x, c.y]; }
    p.floor = f; p.x = at[0]; p.y = at[1]; p.vx = p.vy = 0; p.flashOn = f === 1 ? false : p.flashOn;
    // de espaldas a la cámara, mirando al hito
    p.dir = p.body = Math.atan2(lm.y - p.y, lm.x - p.x);
    for (let i = 0; i < 120; i++) { g.update(1 / 30); R.render?.(g, 1 / 30); if (i % 10 === 0) await new Promise((r) => setTimeout(r, 0)); }
    return { name: s.def.name, lm: lm.kind || 'centro', at: at.map((v) => Math.round(v)), floor: f };
  }, sid);
  await new Promise((r) => setTimeout(r, 400));
  const tag = sid.replace('.', '-');
  writeFileSync(new URL(`${tag}-juego.jpg`, OUT), await page.screenshot({ type: 'jpeg', quality: 82 }));
  // vista alta con la cámara libre
  const url = await page.evaluate((sid) => {
    const g = window.__maze.game, w = g.world, R = g.renderer, s = w.sectorById.get(sid), p = g.player;
    g.pause?.();
    const cam = R.camera, far0 = cam.far; cam.far = Math.max(far0, 900); cam.updateProjectionMatrix();
    // la niebla (exponencial, ~0,02) borra todo a más de 60 u: fuera sólo para esta toma.
    // Se encuadra lo que rodea al jugador (lo que el juego tiene construido), en oblicuo.
    const fog0 = R.scene.fog; R.scene.fog = null;
    const under = s.floor === 1, h = under ? 17 : 46, back = under ? 30 : 42, ahead = under ? 40 : 30;
    cam.position.set(p.x - Math.cos(p.dir) * back, h, p.y - Math.sin(p.dir) * back);
    cam.lookAt(p.x + Math.cos(p.dir) * ahead, 0, p.y + Math.sin(p.dir) * ahead);
    cam.updateMatrixWorld();
    R.renderer.render(R.scene, cam);
    const u = R.renderer.domElement.toDataURL('image/jpeg', 0.82);
    R.scene.fog = fog0;
    cam.far = far0; cam.updateProjectionMatrix(); g.resume?.();
    return u;
  }, sid);
  writeFileSync(new URL(`${tag}-alto.jpg`, OUT), Buffer.from(url.split(',')[1], 'base64'));
  done.push({ sid, ...res });
  console.log(`  ${sid} · ${res.name} · ${res.lm} · piso ${res.floor + 1} · ${res.at}`);
}

// mapa general, todo cartografiado
const maps = await page.evaluate(async () => {
  const g = window.__maze.game, w = g.world, mm = g.minimap, p = g.player;
  mm.reveal_rect(0, { x0: 0, y0: 0, w: w.W, h: w.H }); mm.reveal_rect(1, { x0: 0, y0: 0, w: w.W, h: w.H });
  p.floor = 0; p.x = w.spawn.x; p.y = w.spawn.y;
  g.ui?.renderBigMap?.(); g.setMapLive(true);
  await new Promise((r) => setTimeout(r, 400));
  const mv = g.ui?.mapView || g.mapView || window.__maze.ui?.mapView;
  const shot = () => document.getElementById('mapFullCv')?.toDataURL('image/jpeg', 0.88);
  mv._tool('fit'); await new Promise((r) => setTimeout(r, 150)); const a = shot();
  document.querySelector('[data-mv="floor"]')?.click(); await new Promise((r) => setTimeout(r, 150)); mv._tool('fit'); await new Promise((r) => setTimeout(r, 150)); const b = shot();
  g.setMapLive(false);
  return [a, b];
});
if (maps[0]) writeFileSync(new URL('mapa-general-superficie.jpg', OUT), Buffer.from(maps[0].split(',')[1], 'base64'));
if (maps[1]) writeFileSync(new URL('mapa-general-bajo-tierra.jpg', OUT), Buffer.from(maps[1].split(',')[1], 'base64'));
console.log(`capturas: ${done.length * 2} de sectores + ${maps.filter(Boolean).length} mapas · errores de página: ${errors.length ? errors.slice(0, 3) : 'ninguno'}`);
await browser.close();
