// Capturas del bestiario (tools/bestiario.html): node tools/shot-bestiario.mjs [salida]
import puppeteer from 'puppeteer-core';
const out = process.argv[2] || '_tmp/bestiario';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const pg = await b.newPage();
await pg.setViewport({ width: 1400, height: 820, deviceScaleFactor: 1 });
const errs = [];
pg.on('pageerror', (e) => errs.push(String(e)));
pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
for (const pose of (process.argv[3] || 'walk,sleep,feed,warn,atk,stone').split(',')) {
  for (const night of [0, ...(pose === 'walk' ? [1] : [])]) {
    await pg.goto(`http://127.0.0.1:8010/tools/bestiario.html?pose=${pose}&night=${night}`, { waitUntil: 'load' });
    await pg.waitForFunction('window.__ready === true', { timeout: 20000 });
    await pg.evaluate(() => window.__frames(pose === 'atk' ? 25 : 40).valueOf?.() ?? true, ).catch(() => {});
    await pg.evaluate(() => window.__frames(30));
    await pg.screenshot({ path: `${out}_${pose}${night ? '_noche' : ''}.png` });
  }
}
console.log(errs.length ? 'ERRORES:\n' + errs.join('\n') : 'sin errores');
await b.close();
