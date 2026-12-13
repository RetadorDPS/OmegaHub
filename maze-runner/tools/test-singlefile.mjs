/* Verifica MazeRunner.html abriéndolo con file:// (sin servidor, sin red).
   Uso: node tools/test-singlefile.mjs  */
import puppeteer from 'puppeteer-core';
import path from 'path';
import { fileURLToPath } from 'url';

// Alternativa para entornos donde la política del navegador deshabilita file://.
const origin = process.env.SINGLE_HTTP ? 'http://127.0.0.1:8010/' : 'file:';
const file = process.env.SINGLE_HTTP ? origin + 'MazeRunner.html' : 'file://' + path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'MazeRunner.html');

const browser = await puppeteer.launch({
  protocolTimeout: Number(process.env.SINGLE_TIMEOUT || 180000),
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'],
});
const page = await browser.newPage();
const maxWait = Number(process.env.SINGLE_TIMEOUT || 180000);
page.setDefaultTimeout(maxWait);
// las fuentes de Google no son accesibles desde el sandbox de pruebas: se cortan (el juego tiene alternativa serif local)
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
await page.setViewport({ width: 900, height: 420 });
const errors = [];
page.on('console', m=>{ if (m.type()==='warning' && /retrato|modelo/.test(m.text())) console.warn(m.text().slice(0,200)); });
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::/.test(m.text())) errors.push('CONSOLE: ' + m.text()); });

// cualquier archivo local que el juego pida y no esté embebido es un fallo
const localMiss = [];
page.on('requestfailed', (r) => { if (r.url().startsWith(origin)) localMiss.push(r.url().replace(/^.*maze-runner\//, '')); });
page.on('request', (r) => { if (r.url().startsWith(origin) && !/MazeRunner\.html/.test(r.url())) localMiss.push('(sin embeber) ' + r.url().replace(/^.*maze-runner\//, '')); });
await page.goto(file, { waitUntil: 'load', timeout: maxWait });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: maxWait }).catch(() => {});

let fails = 0;
const t = (n, ok, x = '') => { console.log(`${ok ? '✅' : '❌'} ${n} ${x}`); if (!ok) fails++; };

t(process.env.SINGLE_HTTP ? 'Arranca con HTTP local' : 'Arranca sin servidor (file://)', await page.evaluate(() => !!window.__maze && !!window.__maze.game));

await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.evaluate(() => { document.getElementById('inpName').value = 'ArchivoUnico'; });
await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: maxWait }).catch(() => {});
await page.evaluate(() => window.__maze.game.skipIntro?.(true));
await page.waitForFunction(()=>!!window.__maze.game.renderer?.vendorModels?.get('mara')?.g.userData.face05, {timeout: maxWait}).catch(()=>{});   // modelos, texturas y audio desde las URLs blob

const st = await page.evaluate(() => {
  const g = window.__maze.game, R = g.renderer;
  let meshes = 0; const mara=!!R.vendorModels.get('mara')?.g.userData.face05; R?.scene?.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) meshes++; });
  return { mara, state: g.state, seed: g.seed, grievers: g.grievers.length, items: g.items.length, meshes,
    embedded: window.__mrSingleFile?.files || 0, audioKeys: Object.keys(g.audio?.e?.manifest || g.audio?.e?.buffers || {}).length };
});
// la imagen: se lee una captura (el lienzo es WebGL)
const shot = await page.screenshot({ encoding: 'binary' });
const sharp = (await import('sharp')).default;
const { data, info } = await sharp(shot).raw().toBuffer({ resolveWithObject: true });
let sum = 0, sum2 = 0; const n = info.width * info.height;
for (let i = 0; i < data.length; i += info.channels) { const v = data[i] * 0.3 + data[i + 1] * 0.6 + data[i + 2] * 0.1; sum += v; sum2 += v * v; }
const mean = sum / n, sd = Math.sqrt(Math.max(0, sum2 / n - mean * mean));
await sharp(shot).toFile(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '_tmp', 'singlefile.png')).catch(() => {});
t('La doctora usa el GLB de 05',st.mara);
t('Recursos embebidos', st.embedded > 100, `${st.embedded} archivos`);
t('La partida corre y dibuja la escena 3D', st.state === 'play' && st.meshes > 50 && mean > 5 && sd > 8, JSON.stringify({ ...st, mean: +mean.toFixed(1), sd: +sd.toFixed(1) }));
t('Ningún archivo local pedido fuera del paquete', localMiss.length === 0, localMiss.slice(0, 5).join(', '));

console.log(errors.length ? '\n❌ ERRORES: ' + errors.join(' | ') : '\n✅ 0 errores JS');
await browser.close();
process.exit(fails || errors.length ? 1 : 0);
