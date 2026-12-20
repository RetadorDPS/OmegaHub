// EXP-01B §12 · Mapa: selector de piso, hitos monumentales vistos y marcadores en el piso que se ve.
//   node tools/test-mapa-pisos.mjs   (BASE=http://127.0.0.1:8060/)
import puppeteer from 'puppeteer-core';
import { writeFileSync, mkdirSync } from 'node:fs';
const BASE = process.env.BASE || 'http://127.0.0.1:8060/';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
await page.setViewport({ width: 1100, height: 620 });
await page.goto(`${BASE}index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Mapa'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 30000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); });
await new Promise((r) => setTimeout(r, 800));
let ok = 0, bad = 0;
const check = (c, m, x = '') => { (c ? ok++ : bad++); console.log(`  ${c ? '✓' : '✗'} ${m} ${x}`); };
const r = await page.evaluate(async () => {
  const g = window.__maze.game, w = g.world, mm = g.minimap, p = g.player, out = {};
  // se «cartografía» el Paso del Verdugo (superficie) y el Bosque Hundido (bajo tierra)
  const s3 = w.sectors.find((q) => q.id === 'r03.s02'), s4 = w.sectors.find((q) => q.id === 'r04.s01');
  mm.reveal_rect(0, s3.rect); mm.reveal_rect(1, s4.rect);
  const lm = w.landmarks.find((l) => l.sid === 'r03.s02' && l.kind === 'coloso');
  out.lm = !!lm;
  // el corredor en la superficie, en el sector de los colosos
  p.floor = 0; p.x = s3.rect.x0 + s3.rect.w / 2; p.y = s3.rect.y0 + s3.rect.h / 2;
  g.ui?.renderBigMap?.(); g.setMapLive(true);
  await new Promise((r) => setTimeout(r, 300));
  const mv = g.ui?.mapView || g.mapView || window.__maze.ui?.mapView;
  out.hasMv = !!mv;
  const btn = document.querySelector('[data-mv="floor"]');
  out.btn = !!btn;
  out.vf0 = mv?.view?.vf;
  const shot = () => document.getElementById('mapFullCv')?.toDataURL('image/jpeg', 0.85);
  mv._tool('fit'); out.img0 = shot();
  btn?.click(); await new Promise((r) => setTimeout(r, 100));
  out.vf1 = mv?.view?.vf; out.btnOn = btn?.classList.contains('on'); out.hint = mv?.hint?.textContent;
  out.pct = document.getElementById('mapPct')?.textContent;
  out.img1 = shot();
  // marcar en el piso que se ve
  const n0 = (g.markers || []).length;
  mv.pick = { x: s4.rect.x0 + 10, y: s4.rect.y0 + 10, f: mv.view.vf }; mv._place(Object.keys(window.__maze.MARKERS || { }).at(0) || mv.pickEl.querySelector('[data-mk]')?.dataset.mk);
  out.markF = (g.markers || [])[n0]?.f;
  mv._tool('center'); out.vf2 = mv.view.vf;
  g.setMapLive(false);
  return out;
});
const { img0, img1, ...rest } = r;
console.log(JSON.stringify(rest));
mkdirSync('docs/exp01b', { recursive: true });
if (img0) writeFileSync('docs/exp01b/mapa-superficie.jpg', Buffer.from(img0.split(',')[1], 'base64'));
if (img1) writeFileSync('docs/exp01b/mapa-bajo-tierra.jpg', Buffer.from(img1.split(',')[1], 'base64'));
check(r.btn, 'botón «Cambiar de piso» en el mapa');
check(r.vf0 === 0, 'se abre en el piso del corredor');
check(r.vf1 === 1 && r.btnOn, 'el botón muestra bajo tierra', r.hint);
check(/Bajo tierra/.test(r.pct || ''), 'la cabecera dice el piso', r.pct);
check(r.markF === 1, 'el marcador se pone en el piso que se ve');
check(r.vf2 === 0, '«centrar» vuelve a tu piso');
check(r.lm, 'hay un coloso en el sector cartografiado');
check(errors.length === 0, 'sin errores de JavaScript', JSON.stringify(errors.slice(0, 4)));
console.log(`\nmapa-pisos: ${ok} bien, ${bad} mal`);
await browser.close();
process.exit(bad ? 1 : 0);
