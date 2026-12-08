// Prueba del panel de desarrollo (?dev=1): aparece solo con el parámetro,
// teletransporta a cada sector, abre/cierra compuertas y valida el catálogo.
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://localhost:8010';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], protocolTimeout: 600000 });
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALLA ') + m); if (!c) fails++; };
const errs = [];
const page = await browser.newPage();
page.on('pageerror', (e) => errs.push(e.message));
await page.setViewport({ width: 640, height: 360 });
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
// sin ?dev=1: ni panel ni módulo
const loaded = [];
page.on('request', (r) => { loaded.push(r.url()); return /fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue(); });
await page.goto(BASE + '/index.html?x=' + Date.now(), { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await new Promise((r) => setTimeout(r, 1000));
ok(!(await page.$('#devPanel')) && !loaded.some((u) => u.includes('devtools.js')), 'sin ?dev=1 no se carga el panel ni el módulo');
await page.goto(BASE + '/index.html?dev=1&x=' + Date.now(), { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Dev'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play' && window.__maze.dev, { timeout: 30000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.health = 1e6; });
ok(!!(await page.$('#devPanel')), 'con ?dev=1 aparece el panel');
const r = await page.evaluate(async () => {
  const g = window.__maze.game, d = window.__maze.dev, w = g.world;
  const frames = (n) => new Promise((res) => { let k = 0; const f = () => (++k >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); });
  const out = { tp: [], val: d.validate() };
  for (const s of w.sectors) {
    const t = d.goSector(s.id);
    await frames(3);
    const n = w.regionAt(g.player.floor, g.player.x, g.player.y);
    out.tp.push({ id: s.id, ok: !!t && n === s.n });
  }
  d.goHome(); await frames(3);
  out.home = w.regionAt(0, g.player.x, g.player.y) === 0;
  const nOpen = d.setAllGates(true); await frames(2);
  out.opened = nOpen; out.allTarget = w.gates.filter((x) => x.kind !== 'open' && x.kind !== 'oneway').every((x) => x.target === 1);
  d.setAllGates(false); await frames(2);
  out.closed = w.gates.filter((x) => x.kind !== 'open' && x.kind !== 'oneway').every((x) => x.target === 0);
  out.gl = w.gates.map((x) => x.kind + ':' + x.target); out.info = d.info();
  out.text = document.getElementById('devInfo').textContent;
  return out;
});
ok(r.val.length === 0, 'validar catálogo: sin errores');
const bad = r.tp.filter((t) => !t.ok);
ok(bad.length === 0, `teletransporte a ${r.tp.length} sectores${bad.length ? ' — fallan ' + bad.map((b) => b.id).join(',') : ''}`);
ok(r.home, 'vuelta a El Área');
ok(r.opened > 0 && r.allTarget, `abrir ${r.opened} compuertas`);
ok(r.closed, 'cerrar compuertas');
ok(/bloques: \d+/.test(r.text) && /criaturas:/.test(r.text), 'el panel muestra bloques y criaturas');
console.log(r.info);
ok(errs.length === 0, 'sin errores de página' + (errs.length ? ': ' + errs.join(' | ') : ''));
await browser.close();
console.log(fails ? `${fails} FALLOS` : 'OK — herramientas de desarrollo');
process.exit(fails ? 1 : 0);
