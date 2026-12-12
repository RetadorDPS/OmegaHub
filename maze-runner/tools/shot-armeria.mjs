// M7C · Fotos de la armería (tools/armeria.html). Uso: [BASE=…] [OUT=…] [SETS="a,b;c,d"] node tools/shot-armeria.mjs
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:8010/', OUT = process.env.OUT || '_tmp/7c/despues';
fs.mkdirSync(OUT, { recursive: true });
const SETS = process.env.SETS ? process.env.SETS.split(';') : [
  'cuchillo_monte,machete_desbroce,espada_peregrino,espada_bastarda,filo_custodio,colmillo_umbral',
  'hachuela,hacha_barbada,maza_rebordes,martillo_guerra,lanza_hoja,baston_aprendiz,baculo_brasas',
  'escudo_tablas,arco_vigia'];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage(); const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.setViewport({ width: 1400, height: 700, deviceScaleFactor: 1 });
for (const [i, ids] of SETS.entries()) {
  await page.goto(`${BASE}tools/armeria.html?ids=${ids}&x=${Date.now()}`, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', { timeout: 30000 });
  await new Promise((r) => setTimeout(r, 400));
  await page.screenshot({ path: `${OUT}/armeria_${i}.png` }); console.log('📸 armeria', i);
}
console.log(errs.length ? 'errores: ' + errs.join(' | ') : 'sin errores');
await browser.close();
