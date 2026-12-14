// Capturas de comprobación de la experiencia estilizada.
// node tools/estilo/foto.mjs salida.png "x,z,yaw,pitch,dist,hora" [más vistas…]
import puppeteer from 'puppeteer-core';
const out = process.argv[2] || 'foto.png';
const views = process.argv.slice(3);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ' ' + m.text()); });
await page.setViewport({ width: +(process.env.W || 960), height: +(process.env.H || 540) });
await page.goto(`http://localhost:8010/estilo.html${process.env.Q || '?lab'}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.lab, { timeout: 240000 });
let i = 0;
for (const v of views.length ? views : ['0,0,0.6,0.75,14,0.38']) {
  const [x, z, yaw, pitch, dist, hour] = v.split(',').map(Number);
  const info = await page.evaluate((x, z, yaw, pitch, dist, hour) => { Object.assign(lab.view, { x, z, yaw, pitch, dist }); lab.hour.v = hour; lab.render(); lab.render(); return lab.info(); }, x, z, yaw, pitch, dist, hour);
  const f = views.length > 1 ? out.replace('.png', '-' + i++ + '.png') : out;
  await page.screenshot({ path: f });
  console.log(f, JSON.stringify(info));
}
console.log(errs.slice(0, 10).join('\n'));
await browser.close();
