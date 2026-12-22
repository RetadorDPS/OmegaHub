/* EXP-01C §19 · Vídeos reales del juego (no montajes): la partida corre a paso fijo y se
   graba fotograma a fotograma, así el vídeo sale fluido aunque SwiftShader dibuje despacio.
   Uso: [BASE=http://localhost:8010/] [OUT=despues] [PROFILE=alto] [FPS=24] node tools/video-exp01c.mjs
   Salida: docs/exp01c/<OUT>/video-<toma>.mp4 (H.264, 1280×640). Necesita ffmpeg.
   Tomas (misma semilla y hora que tools/shots-exp01c.mjs):
     - galerias-colosos: el corredor camina desde las Galerías hacia los Colosos (sector de referencia, §16);
     - colosos: giro lento de la cámara alrededor del corredor frente al coloso;
     - umbral: caminata por el claro del Umbral de las Raíces;
     - lluvia: la lluvia en el Distrito, con el suelo mojado y los techos que la paran. */
import puppeteer from 'puppeteer-core';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const BASE = process.env.BASE || 'http://localhost:8010/';
const OUTN = process.env.OUT || 'despues';
const SEED = +(process.env.SEED || 20261221);
const PROFILE = process.env.PROFILE || 'alto';
const FPS = +(process.env.FPS || 24);
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const OUT = new URL(`../docs/exp01c/${OUTN}/`, import.meta.url);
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
await page.type('#inpName', 'Video').catch(() => {});
await page.evaluate(() => document.getElementById('btnStart')?.click());
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 60000 });
await page.evaluate(async (seed) => { await window.__maze.game.startRun({ name: 'Video', seedMode: 'manual', seed, difficulty: 'normal', sound: false, personaje: 'mateo' }); }, SEED);
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 60000 });
await page.evaluate((pr) => {
  const g = window.__maze.game, R = g.renderer;
  g.skipIntro(true); g.player.maxHealth = g.player.health = 1e6;
  R.setProfile(pr, { auto: false, adaptive: false });
  R.dynScale = 1; R._applyPixelRatio?.();
  const cv = R.renderer.domElement;
  const hideAround = (el) => { const par = el.parentElement; if (!par) return; for (const sib of par.children) if (sib !== el && sib.tagName !== 'SCRIPT') sib.style.visibility = 'hidden'; if (par !== document.body) hideAround(par); };
  hideAround(cv);
  const st = document.createElement('style'); st.textContent = '#toasts,.toast{display:none!important}'; document.head.appendChild(st);
  const w = g.world;
  // punto con línea de vista hacia (tx,ty) a d u (como shots-exp01c)
  window.__v = {
    toward(sid, tx, ty, ds = [22, 18, 26, 14]) {
      const s = w.sectorById.get(sid), f = s.floor || 0;
      for (const d of ds) for (let k = 0; k < 24; k++) {
        const a = k / 24 * Math.PI * 2, x = tx + Math.cos(a) * d, y = ty + Math.sin(a) * d;
        if (x < 1 || y < 1 || x > w.W - 2 || y > w.H - 2) continue;
        if (w.region[f][Math.floor(y) * w.W + Math.floor(x)] !== s.n || w.circleBlocked(f, x, y, 0.7)) continue;
        let vis = true; for (let t = 0.15; t < 0.85 && vis; t += 0.05) if (w.grid[f][Math.floor(y + (ty - y) * t) * w.W + Math.floor(x + (tx - x) * t)] === 1) vis = false;
        if (vis) return { f, x, y, dir: Math.atan2(ty - y, tx - x), tx, ty };
      }
      return null;
    },
  };
}, PROFILE);

const DAY = 600;
const TAKES = [
  // [nombre, hora (cycleT), segundos, expresión del sitio, modo]
  ['galerias-colosos', 300, 7, `(() => { const a = w.sectorById.get('r03.s01'), b = w.sectorById.get('r03.s02'); return __v.toward('r03.s01', (a.center.x + b.center.x) / 2, (a.center.y + b.center.y) / 2); })()`, 'walk'],
  ['colosos', 300, 7, `(() => { const s = w.sectorById.get('r03.s02'), lm = (w.landmarks || []).find((l) => l.sid === s.id) || s.center; return __v.toward(s.id, lm.x, lm.y, [18, 22, 14]); })()`, 'orbit'],
  ['umbral', 300, 6, `(() => { const s = w.sectorById.get('r03.s06'), lm = (w.landmarks || []).find((l) => l.sid === s.id) || s.center; return __v.toward(s.id, lm.x, lm.y); })()`, 'walk'],
  ['lluvia', 520, 6, `(() => { const s = w.sectorById.get('r03.s05'), lm = (w.landmarks || []).find((l) => l.sid === s.id) || s.center; return __v.toward(s.id, lm.x, lm.y); })()`, 'walk', { rain: 1 }],
];

for (const [name, cyc, secs, expr, mode, opt = {}] of TAKES) {
  if (ONLY && !ONLY.includes(name)) continue;
  const sp = await page.evaluate((expr, cyc, opt) => {
    const g = window.__maze.game, p = g.player, R = g.renderer, w = g.world;
    const sp = (0, eval)(`(function(g, w, __v){ return ${expr}; })`)(g, w, window.__v);
    if (!sp) return null;
    for (const gr of g.grievers || []) gr.parked = true;
    g.cycleT = cyc; g.updateCycle(0);
    p.floor = sp.f; p.x = sp.x; p.y = sp.y; p.vx = p.vy = 0; p.z = 0;
    p.dir = p.body = sp.dir; if ('camYaw' in p) p.camYaw = sp.dir;
    p.flashOn = sp.f === 1;
    window.__take = { sp, opt, t: 0 };
    return sp;
  }, expr, cyc, opt);
  if (!sp) { console.log(`  ✗ ${name}: sin sitio`); continue; }
  // asentar (construir alrededor, oclusión quieta)
  await page.evaluate(async (cyc) => {
    const g = window.__maze.game, R = g.renderer, p = g.player, { sp, opt } = window.__take;
    const away = () => { const c = g.companion; if (c) { c.x = p.x - Math.cos(sp.dir) * 60; c.y = p.y - Math.sin(sp.dir) * 60; c.fl = p.floor; c.vx = c.vy = 0; } g.rain = opt.rain || 0; if (opt.rain) R._wet = 0.95; };
    for (let i = 0; i < 90; i++) { g.cycleT = cyc; g.update(1 / 30); away(); p.dir = p.body = sp.dir; R.render(g, 1 / 30); if (i % 10 === 0) await new Promise((r) => setTimeout(r, 0)); }
    for (let i = 0; i < 10; i++) { g.cycleT = cyc; g.update(1 / 30); away(); R.render(g, 1 / 30); await new Promise((r) => setTimeout(r, 80)); }
  }, cyc);
  const dir = join(tmpdir(), `exp01c-video-${name}-${process.pid}`);
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const N = Math.round(secs * FPS);
  for (let i = 0; i < N; i++) {
    await page.evaluate((i, N, mode, cyc, FPS) => {
      const g = window.__maze.game, R = g.renderer, p = g.player, w = g.world, { sp, opt } = window.__take, dt = 1 / FPS, k = i / N;
      g.cycleT = cyc + i * dt * 0.5;
      const c = g.companion; if (c) { c.x = p.x - Math.cos(sp.dir) * 60; c.y = p.y - Math.sin(sp.dir) * 60; c.fl = p.floor; c.vx = c.vy = 0; }
      g.rain = opt.rain || 0; if (opt.rain) R._wet = 0.95;
      if (mode === 'walk') {
        // andar hacia el objetivo con el joystick (el juego mueve y anima el cuerpo); se para
        // a 4 u del objetivo
        const inp = g.input, left = Math.hypot(sp.tx - p.x, sp.ty - p.y);
        const ahead = w.circleBlocked(p.floor, p.x + Math.cos(p.dir) * 1.2, p.y + Math.sin(p.dir) * 1.2, 0.5);
        inp.moveX = 0; inp.moveY = left > 4 && k > 0.06 && !ahead ? -1 : 0; inp.trot = true; inp.run = false;
        if ('camYaw' in p) p.camYaw = sp.dir;
      } else {
        // giro de cámara: barrido de −35° a +35° alrededor de la dirección al coloso
        const yaw = sp.dir + Math.sin((k - 0.5) * Math.PI) * 0.62;
        p.vx = p.vy = 0; p.dir = p.body = yaw; if ('camYaw' in p) p.camYaw = yaw;
      }
      g.update(dt); R.render(g, dt);
    }, i, N, mode, cyc, FPS);
    writeFileSync(join(dir, `f${String(i).padStart(4, '0')}.jpg`), await page.screenshot({ type: 'jpeg', quality: 90 }));
  }
  const out = new URL(`video-${name}.mp4`, OUT).pathname;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, 'f%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '26', '-preset', 'slow', '-movflags', '+faststart', out]);
  rmSync(dir, { recursive: true, force: true });
  await page.evaluate(() => { const inp = window.__maze.game.input; inp.moveX = inp.moveY = 0; inp.trot = false; });
  console.log(`  ${name.padEnd(18)} ${N} fotogramas → ${out.split('/docs/')[1]}`);
}
console.log(`perfil ${PROFILE} · semilla ${SEED} · ${FPS} fps · errores de página: ${errors.length ? errors.slice(0, 3).join(' | ') : 'ninguno'}`);
await browser.close();
