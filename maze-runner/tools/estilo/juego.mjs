// Prueba rápida del modo juego: node tools/estilo/juego.mjs salida.png [script.js]
// Abre estilo.html?slot=2&nuevo=1 (ranura de pruebas), espera a que cargue, ejecuta el guion
// (que recibe `lab` en la página) y hace una captura desde la cámara del jugador.
import puppeteer from 'puppeteer-core';
import fs from 'fs';
const out = process.argv[2] || 'juego.png';
const script = process.argv[3] ? fs.readFileSync(process.argv[3], 'utf8') : 'return lab.info()';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' || m.text().startsWith('LOG')) errs.push(m.type() + ' ' + m.text()); });
await page.setViewport({ width: +(process.env.W || 960), height: +(process.env.H || 540), isMobile: !!process.env.MOBILE, hasTouch: !!process.env.MOBILE });
await page.exposeFunction('shot', async (name) => { const f = out.replace('.png', '-' + name + '.png'); await page.screenshot({ path: f }); return f; });
// PRE: código que se ejecuta antes de cargar la página (p. ej. preparar una partida en localStorage).
if (process.env.PRE) await page.evaluateOnNewDocument(process.env.PRE);
const t0 = Date.now();
await page.goto(`http://localhost:8010/estilo.html${process.env.Q || '?slot=2&nuevo=1'}`, { waitUntil: 'load' });
try { await page.waitForFunction(() => window.lab && lab.G, { timeout: 300000 }); } catch (e) { console.log('NO CARGA', errs.join('\n')); await page.screenshot({ path: out }); process.exit(1); }
console.log('carga', ((Date.now() - t0) / 1000).toFixed(1), 's');
const res = await page.evaluate(new Function('return (async () => {' + script + '})()'));
console.log(JSON.stringify(res, null, 1));
await page.screenshot({ path: out });
console.log(errs.slice(0, 25).join('\n'));
await browser.close();
