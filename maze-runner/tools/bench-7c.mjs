// M7C · Coste de dibujo de las criaturas: las 18 especies del bestiario, N fotogramas.
// Compara dos versiones servidas (BASE=…). Cifras de ESTE equipo (Chrome sin GPU, SwiftShader):
// sirven para comparar, no para prometer fps en un móvil.   Uso: BASE=http://localhost:8011/ node tools/bench-7c.mjs
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://localhost:8010/', N = +process.env.N || 60;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 960, height: 540, deviceScaleFactor: 1 });
const out = {};
for (const pose of ['walk', 'atk']) {
  await page.goto(`${BASE}tools/bestiario.html?pose=${pose}&x=${Date.now()}`, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', { timeout: 60000 });
  await page.evaluate(() => window.__frames(10));
  const r = await page.evaluate(async (N) => {
    const t0 = performance.now(); await window.__frames(N); const ms = (performance.now() - t0) / N;
    const R = window.__renderer; const i = R?.info;
    return { msPorFotograma: +ms.toFixed(2), llamadas: i?.render.calls, triangulos: i?.render.triangles, geometrias: i?.memory.geometries, texturas: i?.memory.textures, programas: i?.programs?.length };
  }, N);
  out[pose] = r;
}
console.log(JSON.stringify({ BASE, N, ...out }));
await browser.close();
