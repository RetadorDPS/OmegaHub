/* M6B-2 — Vitrina de los conjuntos de armadura (src/data/armorsets.js).
   Viste al corredor con cada conjunto completo (las 5 piezas visibles) en el
   juego real y lo fotografía de frente; junta las 11 fotos en una lámina.
   Salida: docs/fase6/m6b2_conjuntos.png (+ las sueltas en _tmp/armaduras/).
   Uso: servidor en :8010 · node tools/shots-armaduras.mjs */
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import { execFileSync } from 'child_process';

const OUT = '_tmp/armaduras';
fs.mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.setViewport({ width: 420, height: 560, deviceScaleFactor: 1 });
await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Vitrina'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.graceTime = -1; g.cycleT = 30; g.isNight = false; document.body.classList.add('shot'); const st = document.createElement('style'); st.textContent = 'body.shot #hud, body.shot .hud, body.shot #touch, body.shot #toasts, body.shot #minimap { display:none !important }'; document.head.appendChild(st); });
const sets = await page.evaluate(async () => (await import('/src/data/armorsets.js')).ARMOR_SETS.map((s) => ({ id: s.id, name: s.name, pieces: s.pieces })));
const files = [];
for (const S of sets) {
  await page.evaluate(async (S) => {
    const INV = await import('/src/inventory.js');
    const g = window.__maze.game, p = g.player;
    for (const id of Object.values(S.pieces)) INV.equipNew(g, INV.makeInstance(p, id, { rar: 'comun', from: 'vitrina' }));
    p.weapon = 'fists';
    // fuera de la Caja, en la hierba del Área
    if (!g._vitrinaPos) { for (let k = 6; k < 20; k++) { if (!g.world.circleBlocked(p.floor, p.x, p.y - k, 1.2)) { g._vitrinaPos = [p.x, p.y - k - 2]; break; } } }
    if (g._vitrinaPos) { p.x = g._vitrinaPos[0]; p.y = g._vitrinaPos[1]; }
    p.dir = Math.PI / 2; p.vx = 0; p.vy = 0;
    for (let i = 0; i < 20; i++) g.update(1 / 30);
  }, S);
  await new Promise((r) => setTimeout(r, 300));
  await page.evaluate(() => {
    const g = window.__maze.game, R = g.renderer, p = g.player;
    R.render(g);
    // cámara propia, sin padre (la del juego cuelga de un brazo de cámara)
    const cam = R._vitrinaCam || (R._vitrinaCam = R.camera.clone()), d = 3.0;
    const a = p.dir + 0.35;
    cam.position.set(p.x + Math.cos(a) * d, 1.4, p.y + Math.sin(a) * d);
    cam.lookAt(p.x, 1.02, p.y);
    cam.fov = 38; cam.aspect = innerWidth / innerHeight; cam.near = 0.05; cam.updateProjectionMatrix();
    // el bucle del juego vuelve a pintar cada fotograma: que pinte con esta cámara
    if (!R.renderer._vit) { const o = R.renderer.render.bind(R.renderer); R.renderer.render = (sc, c) => o(sc, window.__vitCam || c); R.renderer._vit = true; }
    window.__vitCam = cam;
    R.renderer.render(R.scene, cam);
  });
  const f = `${OUT}/${S.id}.png`;
  await page.screenshot({ path: f });
  files.push([f, S.name]);
}
await browser.close();
// lámina 4×3 con el nombre de cada conjunto
execFileSync('python3', ['-c', `
import sys
from PIL import Image, ImageDraw
files = ${JSON.stringify(files)}
W, H = 420, 560; cols = 4; rows = (len(files) + cols - 1) // cols
sheet = Image.new('RGB', (W * cols, H * rows), (20, 20, 20))
d = ImageDraw.Draw(sheet)
for i, (f, n) in enumerate(files):
    im = Image.open(f).convert('RGB'); x, y = (i % cols) * W, (i // cols) * H
    sheet.paste(im, (x, y)); d.rectangle([x, y, x + W, y + 26], fill=(0, 0, 0)); d.text((x + 8, y + 7), n, fill=(255, 230, 180))
sheet = sheet.resize((W * cols // 2, H * rows // 2))
sheet.save('docs/fase6/m6b2_conjuntos.png')
`]);
console.log(`${files.length} conjuntos fotografiados → docs/fase6/m6b2_conjuntos.png${errors.length ? ' · errores: ' + errors.slice(0, 3).join(' | ') : ''}`);
