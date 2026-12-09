/* M5A · Capturas del personaje con cada arma, desde varios ángulos y en varias
   posturas, con el banco de armas (tools/armas.html). Marca las intersecciones
   que detecta con volúmenes simplificados.
   Uso: servidor en :8010 y  [OUT=carpeta] [W=machete,bow] [ST=walk,…] [CAMS=front,…] [PH=0.25,…] [ATK=0,1,2] node tools/shots-armas.mjs
   Escribe además OUT/informe.json con las intersecciones y medidas por captura. */
import puppeteer from 'puppeteer-core';
import fs from 'fs';

const OUT = process.env.OUT || 'docs/fase5/m5a/despues';
const BASE = process.env.BASE || 'http://127.0.0.1:8010';
fs.mkdirSync(OUT, { recursive: true });
const list = (v, d) => (v ? v.split(',') : d);
const WEAPONS = list(process.env.W, ['machete', 'espada_brann', 'espada_cruel', 'spear', 'bow']);
const STATES = list(process.env.ST, ['idle', 'walk', 'jog', 'sprint', 'atk', 'draw']);
const CAMS = list(process.env.CAMS, ['front', 'back', 'left', 'right', 'q34', 'game']);
const PHASES = list(process.env.PH, ['0.25']).map(Number);
const ATKS = list(process.env.ATK, ['0']).map(Number);
const W = +(process.env.WIDTH || 640), H = +(process.env.HEIGHT || 640);

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${BASE}/tools/armas.html?w=machete`, { waitUntil: 'load' });
await page.waitForFunction(() => window.bench && window.bench.ready, { timeout: 120000 });
await page.evaluate(() => document.getElementById('ui').classList.add('min'));
const report = [];
for (const wk of WEAPONS) {
  // cualquier otro id (espada_*, daga_corredor, hacha_area, martillo_forja, hacha_doble) es una hoja del machete
  const base = ['fists', 'machete', 'spear', 'bow'].includes(wk);
  const w = base ? wk : 'machete', blade = base ? '' : wk;
  await page.evaluate((w, blade) => window.bench.set({ w, blade, bow: '' }), w, blade);
  for (const st of STATES) {
    if (st === 'draw' && w !== 'bow') continue;
    if (st === 'atk' && w === 'bow') continue;
    for (const atk of st === 'atk' ? ATKS : [0]) for (const ph of PHASES) for (const cam of CAMS) {
      const r = await page.evaluate((o) => window.bench.pose(o), { st, ph, cam, atk });
      const name = `${wk}_${st}${st === 'atk' ? atk : ''}_${String(ph).replace('.', '')}_${cam}`;
      await page.screenshot({ path: `${OUT}/${name}.png` });
      report.push({ name, hits: r.hits, medidas: r.medidas, muneca: r.muneca });
      if (r.hits.length) console.log('⚠', name, JSON.stringify(r.hits));
    }
  }
}
fs.writeFileSync(`${OUT}/informe.json`, JSON.stringify(report, null, 1));
const bad = report.filter((r) => r.hits.length).length;
console.log(`\n${report.length} capturas en ${OUT} · con intersección: ${bad}${errors.length ? ' · errores JS: ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
