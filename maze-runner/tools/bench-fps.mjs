// Medición de fps a lo largo del tiempo (6 tramos de 1,5 s tras empezar) y
// estadísticas de dibujo. Uso: node tools/bench-fps.mjs [puerto=8010] [arms|third]
// (servidor estático en el puerto; GL por software si no hay GPU)
import puppeteer from 'puppeteer-core';
const port = process.argv[2] || '8010', mode = process.argv[3] || 'arms';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
await page.setViewport({ width: 900, height: 420 });
await page.goto(`http://localhost:${port}/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 20000 });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Fps'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 30000 });   // M14.1: la partida espera al protagonista (hasta 9 s)
await page.evaluate(() => window.__maze.game.skipIntro(true));
if (mode === 'third') await page.evaluate(() => { window.__maze.game.renderer.mode = 'third'; });
const out = [];
for (let k = 0; k < 6; k++) {
  const f = await page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); let worst = 0, last = t0;
    const tick = () => { const now = performance.now(); worst = Math.max(worst, now - last); last = now; n++; if (now - t0 < 1500) requestAnimationFrame(tick); else res([+(n / ((now - t0) / 1000)).toFixed(1), Math.round(worst)]); };
    requestAnimationFrame(tick); }));
  out.push(f);
  await new Promise((r) => setTimeout(r, 1500));
}
const info = await page.evaluate(() => { const r = window.__maze.game.renderer.renderer.info; return { calls: r.render.calls, tris: r.render.triangles, geos: r.memory.geometries, tex: r.memory.textures, actor: !!window.__maze.game.renderer.charGroup.userData.actor }; });
console.log(port, mode, JSON.stringify(out), JSON.stringify(info));
await browser.close();
