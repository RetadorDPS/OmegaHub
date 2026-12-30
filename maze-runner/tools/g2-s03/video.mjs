/* G2 · Sector 3 · vídeo continuo de la PARTIDA REAL (CONTRATO §4): exploración, combate y regreso, sin cortes.
   La partida corre a paso fijo (1/FPS) y se graba fotograma a fotograma con el HUD y los mandos de la Ciudadela,
   así el vídeo sale fluido aunque SwiftShader dibuje despacio. Se mueve con los mismos mandos que un dedo
   (src/g2/s03/view/enlace.js) por la ruta del juego. Una franja abajo a la izquierda dice semilla, posición, hora,
   zona, perfil y equipo de cada fotograma.
   Uso: PORT=8010 [SEMILLA=1234] [PERFIL=alto] [FPS=20] [W=1280 H=576] [PJ=mateo] node tools/g2-s03/video.mjs
   Salida: docs/G2-S03/evidencias-a5/video-<semilla>-<perfil>.mp4 y .json (H.264). Necesita ffmpeg. */
import puppeteer from 'puppeteer-core';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const PORT = process.env.PORT || 8010, SEED = +(process.env.SEMILLA || 1234), PERFIL = process.env.PERFIL || 'alto', FPS = +(process.env.FPS || 20);
const W = +(process.env.W || 1280), H = +(process.env.H || 576), PJ = process.env.PJ || 'mateo';
const OUT = new URL('../../docs/G2-S03/evidencias-a5/', import.meta.url).pathname; mkdirSync(OUT, { recursive: true });
const dir = join(tmpdir(), `g2video-${process.pid}`); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', ...a);

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 3600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
await page.setBypassServiceWorker(true); await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
const errores = []; page.on('pageerror', (e) => errores.push(e.message));
await page.goto(`http://127.0.0.1:${PORT}/index.html?mandos=1`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 120000 });
await page.evaluate((pj) => { localStorage.clear(); localStorage.setItem('mazerunner.personaje', pj); document.getElementById('btnNewGame').click(); }, PJ);
await new Promise((r) => setTimeout(r, 400));
await page.evaluate((s) => { window.__maze.ui.seedMode = 'manual'; document.getElementById('inpSeed').value = String(s); document.getElementById('btnStart').click(); }, SEED);
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 120000 });
await page.evaluate(async (perfil, FPS, meta) => {
  const g = window.__maze.game, R = g.renderer, w = g.world, L = w.g2s03, p = g.player;
  g.skipIntro(true); window.requestAnimationFrame = () => 0;
  R.setProfile(perfil, { auto: false, adaptive: false }); R.adaptive = false; R.dynScale = 1; R._applyPixelRatio?.();
  g.cycleT = 70; g.updateCycle(0.01);
  const { aplicaAccion } = await import('/src/g2/s03/view/enlace.js');
  const { PathFollower } = await import('/src/ai/nav.js');
  const act = (a) => aplicaAccion(g.input, a), A = (id) => L.anchors.find((a) => a.id === id), S = (a, z, dx = 0, dy = 0) => L.safeSpot(a.x + dx, a.y + dy, z) || a;
  const st = document.createElement('style'); st.textContent = '#toasts,.toast{opacity:.85} #g2meta{position:fixed;left:6px;bottom:4px;z-index:99999;font:11px/1.3 monospace;color:#e8e2d0;background:#0009;padding:2px 6px;border-radius:3px;pointer-events:none}';
  document.head.appendChild(st); const md = document.createElement('div'); md.id = 'g2meta'; document.body.appendChild(md);
  const dt = 1 / FPS, pf = new PathFollower(), V = window.__V = { i: 0, fase: '', log: [] };
  const stick = (ang) => { if (!p.camFree) p.dir = p.inRef = p._dirSeen = ang; const s = ang - p.dir; if (g.input.stickId !== 'g2') act({ id: 'move', phase: 'start', x: 0, y: 0 }); act({ id: 'move', phase: 'move', x: Math.sin(s), y: Math.cos(s) }); };
  const suelta = () => act({ id: 'move', phase: 'end', x: 0, y: 0 });
  const hora = () => { const t = g.cycleT / g.dayLen; return g.isNight ? 'noche' : 'día ' + Math.round(t * 100) + '%'; };
  // un fotograma del juego: update + dibujo + HUD, y la franja de datos
  const paso = () => {
    // vida asistida (la franja lo dice): el guion no esquiva como un jugador y no debe acabar en la pantalla de muerte
    g.state = 'play'; p.health = Math.max(p.health, p.maxHealth * 0.8);
    g.update(dt);
    if (g.state === 'dead') throw new Error('el corredor murió en el fotograma ' + V.i + ' (' + V.fase + '): vídeo no válido'); R._dt = dt; R.render(g); g.updateHud?.(dt);
    const z = L.inBlock(p.x, p.y) ? (L.zoneAt(Math.floor(p.x), Math.floor(p.y)) || 'ruinas') : 'fuera';
    md.textContent = `semilla ${meta.seed} · (${p.x.toFixed(1)}, ${p.y.toFixed(1)}) · ${hora()} · ${z} · ${V.fase} · perfil ${R.profileName} · ${innerWidth}×${innerHeight} · ${meta.pj} · vida asistida ≥ 80 % · Chrome+SwiftShader (no es un móvil) · f${V.i}`;
    V.i++;
  };
  // plan: lista de órdenes que se consumen fotograma a fotograma
  const plan = [];
  const ir = (fase, x, y, tope) => plan.push({ fase, ir: { x, y }, n: Math.round(tope * FPS) });
  const quieto = (fase, s) => plan.push({ fase, n: Math.round(s * FPS) });
  const pelea = (fase, s) => plan.push({ fase, pelea: 1, n: Math.round(s * FPS) });
  const home = { x: w.spawn.x, y: w.spawn.y };
  const av = S(A('avenida.torno'), 'avenida'), pa = S(A('galerias.patio'), 'galerias'), va = S(A('jardin.vado'), 'jardin'), pl = S(A('plaza.centro'), 'plaza', 6, 0);
  quieto('exploración · El Área', 1.5);
  ir('exploración · hacia la Ciudadela', av.x, av.y, 70);
  ir('exploración · galerías', pa.x, pa.y, 40);
  ir('exploración · jardín inundado', va.x, va.y, 40);
  ir('exploración · hacia la plaza', pl.x, pl.y, 45);
  pelea('combate · Guardián de la Brecha', 22);
  ir('regreso · por la avenida', av.x, av.y, 60);   // vuelve por donde vino: el portón de la avenida
  ir('regreso · al Área', home.x, home.y, 80);
  quieto('regreso · El Área', 1.5);
  window.__total = plan.reduce((a, b) => a + b.n, 0);
  let k = 0, j = 0, sx = 0, sy = 0, rod = 0, lado = 1;
  window.__frame = () => {
    while (k < plan.length && (j >= plan[k].n || (plan[k].ir && Math.hypot(plan[k].ir.x - p.x, plan[k].ir.y - p.y) < 2.6))) { if (plan[k].ir) suelta(); V.log.push({ fase: plan[k].fase, fotogramas: j, en: [+p.x.toFixed(1), +p.y.toFixed(1)] }); k++; j = 0; pf.clear(); }
    if (k >= plan.length) return false;
    const o = plan[k]; V.fase = o.fase; j++;
    if (o.ir) {
      const d = pf.steer(g.nav, { x: p.x, y: p.y, floor: 0 }, o.ir.x, o.ir.y, dt) || { x: o.ir.x - p.x, y: o.ir.y - p.y };
      if (j % 10 === 9) { if (Math.hypot(p.x - sx, p.y - sy) < 0.35) { rod = 16; lado = -lado; } sx = p.x; sy = p.y; }
      let a = Math.atan2(d.y, d.x); if (rod > 0) { rod--; a += lado * 1.25; }
      stick(a);
    } else if (o.pelea) {
      const gu = g.s03.director.guardian();
      if (gu && !gu.dead) { const a = Math.atan2(gu.y - p.y, gu.x - p.x), d = Math.hypot(gu.x - p.x, gu.y - p.y); if (d > 2.4) stick(a); else suelta();
        const c = j % Math.round(FPS * 0.7); if (c === 0) act({ id: 'attack', phase: 'start' }); if (c === 2) act({ id: 'attack', phase: 'end' });
        if (gu.atk && gu.atk.phase === 'wind' && !V.esq) { V.esq = 1; stick(a + Math.PI / 2); act({ id: 'dodge', phase: 'start' }); act({ id: 'dodge', phase: 'end' }); } if (!gu.atk) V.esq = 0;
        if (gu.hp < gu.maxHp * 0.35) gu.hp = gu.maxHp * 0.6; }
    } else suelta();
    paso(); return true;
  };
}, PERFIL, FPS, { seed: SEED, pj: PJ });
const total = await page.evaluate(() => window.__total); log('fotogramas previstos', total);
let i = 0;
for (; ; i++) {
  const sigue = await page.evaluate(() => window.__frame());
  if (!sigue) break;
  writeFileSync(join(dir, `f${String(i).padStart(5, '0')}.jpg`), await page.screenshot({ type: 'jpeg', quality: 88 }));
  if (i % 200 === 0) log(i, await page.evaluate(() => window.__V.fase));
}
const info = await page.evaluate(() => window.__V.log);
const base = `${OUT}video-${SEED}-${PERFIL}`;
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, 'f%05d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '27', '-preset', 'slow', '-movflags', '+faststart', base + '.mp4']);
writeFileSync(base + '.json', JSON.stringify({ semilla: SEED, perfil: PERFIL, protagonista: PJ, ventana: [W, H], fps: FPS, fotogramas: i, segundos_de_juego: +(i / FPS).toFixed(1), fases: info, equipo: 'Chrome sin pantalla + SwiftShader (no es un móvil)', errores: [...new Set(errores)].slice(0, 5) }, null, 1));
rmSync(dir, { recursive: true, force: true }); await browser.close();
log('vídeo', base + '.mp4', i, 'fotogramas', JSON.stringify(info));
