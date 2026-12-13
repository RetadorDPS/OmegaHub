// M7C: primeros planos del bestiario con el mismo encuadre en dos versiones (antes/después).
// Uso: BASE=http://localhost:8011/ OUT=_tmp/7c/antes node tools/shot-bestiario.mjs
import puppeteer from 'puppeteer-core';
import fs from 'fs';
const BASE = process.env.BASE || 'http://localhost:8010/', OUT = process.env.OUT || '_tmp/7c/despues';
const SETS = { zoom_lobo: 'ids=lobo&zoom=5', zoom_jabali: 'ids=jabali&zoom=5', zoom_caiman: 'ids=caiman&zoom=7', zoom_insectos: 'ids=arana,escarabajo&zoom=7',
  zoom_ariete_rata: 'ids=ariete,rata&zoom=6', zoom_serpiente_murcielago: 'ids=serpiente,murcielago&zoom=6', zoom_centinela: 'ids=centinela&zoom=12', zoom_carronero_liebre: 'ids=carronero,liebre&zoom=6' };
fs.mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage(); await page.setViewport({ width: 1200, height: 600, deviceScaleFactor: 1 });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
for (const [n, q] of Object.entries(SETS)) {
  await page.goto(`${BASE}tools/bestiario.html?${q}&x=${Date.now()}`, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', { timeout: 90000 }); await page.evaluate(() => window.__frames(20));
  await page.screenshot({ path: `${OUT}/${n}.png` }); console.log('📸', n);
}
console.log(errs.length ? 'ERRORES: ' + errs.join(' | ') : 'sin errores');
await browser.close();
