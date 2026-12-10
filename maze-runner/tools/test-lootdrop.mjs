/* M6B-2 — Botín físico en el juego real (navegador).
   1. Un Bruto abatido junto al corredor deja una bolsa en el suelo (no salta a la mochila).
   2. La bolsa se dibuja en 3D (saco + aro; lo valioso, columna de luz y la pieza misma).
   3. Pasar por encima la recoge: la pieza entra una vez en el inventario.
   4. Guardar y cargar: una bolsa sin recoger sigue ahí con lo que llevaba.
   Captura: docs/fase6/m6b2_botin.png
   Uso: node tools/test-lootdrop.mjs (servidor en :8010) */
import puppeteer from 'puppeteer-core';

let fail = 0;
const ok = (c, m, extra = '') => { console.log(`${c ? '✅' : '❌'} ${m}${extra ? ' — ' + extra : ''}`); if (!c) fail++; };
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) errors.push('console: ' + m.text()); });
await page.setViewport({ width: 960, height: 540, deviceScaleFactor: 1 });
await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Botin'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.health = 100; g.player.maxHealth = 100; g.graceTime = -1; });
await new Promise((r) => setTimeout(r, 800));

const R = await page.evaluate(async () => {
  const LD = await import('/src/lootdrop.js');
  const INV = await import('/src/inventory.js');
  const g = window.__maze.game, p = g.player, w = g.world;
  const out = {};
  // un sitio libre a 3 u del corredor
  let spot = null;
  for (let k = 0; k < 32 && !spot; k++) { const a = k / 32 * Math.PI * 2, x = p.x + Math.cos(a) * 3, y = p.y + Math.sin(a) * 3; if (!w.circleBlocked(p.floor, x, y, 0.5)) spot = { x, y }; }
  // 1) Bruto abatido
  const gr = g.grievers.find((x) => !x.spec && !x.dead);
  gr.variant = 'bruto'; gr.guards = 'test'; gr.x = spot.x; gr.y = spot.y; gr.floor = p.floor;
  const bag0 = INV.ensureGear(p).bag.length, items0 = g.items.filter((i) => !i.taken).length;
  g.onKill(gr);
  const bags = g.items.filter((i) => !i.taken && i.type === 'lootbag');
  out.killBag = bags.length === 1 && Math.hypot(bags[0].x - spot.x, bags[0].y - spot.y) < 3.5;
  out.notInBag = INV.ensureGear(p).bag.length === bag0;
  out.killEntries = bags[0]?.pack.length || 0;
  // una bolsa valiosa con una sola pieza, a la vista
  const inst = INV.makeInstance(p, 'espada_peregrino', { rar: 'epico', from: 'test' });
  const vb = LD.dropLoot(g, spot.x + (spot.x - p.x) * 0.0, spot.y, p.floor, [{ k: 'inst', inst }]);
  // con dos bolsas en el mismo sitio se funden: forzamos otra posición para la valiosa
  out.merged = vb === bags[0];
  // 2) dibujo
  p.dir = Math.atan2(spot.y - p.y, spot.x - p.x);
  for (let i = 0; i < 6; i++) g.update(1 / 30);
  g.renderer.render?.(g);
  const LB = g.renderer.lootBags;
  out.drawn = LB ? LB.map.size : -1;
  const e = LB && [...LB.map.values()][0];
  out.hasBeam = !!e?.beam;
  out.hasShow = !!e && e.g.children.length >= 4;
  out.rar = vb.rar; out.show = vb.show;
  return out;
});
ok(R.killBag && R.notInBag, 'Un Bruto abatido deja una bolsa junto al cuerpo y no salta a la mochila', `${R.killEntries} pieza(s)`);
ok(R.drawn >= 1, `La bolsa se dibuja en 3D (${R.drawn})`);
ok(R.hasBeam, `Lo valioso (${R.rar}) lleva columna de luz`);
await new Promise((r) => setTimeout(r, 600));
await page.screenshot({ path: 'docs/fase6/m6b2_botin.png' });

// 3) recoger pasando por encima, 4) guardar y cargar
const R2 = await page.evaluate(async () => {
  const INV = await import('/src/inventory.js');
  const SV = await import('/src/save.js');
  const LD = await import('/src/lootdrop.js');
  const g = window.__maze.game, p = g.player, w = g.world;
  const out = {};
  const bag = g.items.find((i) => !i.taken && i.type === 'lootbag');
  const n = bag.pack.length;
  const count = () => INV.ensureGear(p).bag.length + Object.values(INV.ensureGear(p).on).filter(Boolean).length;
  const c0 = count();
  p.x = bag.x; p.y = bag.y;
  for (let i = 0; i < 3; i++) g.update(1 / 30);
  out.taken = bag.taken; out.gained = count() - c0; out.n = n;
  for (let i = 0; i < 3; i++) g.update(1 / 30);
  out.noDup = count() - c0 === n;
  // una bolsa nueva lejos, guardar y cargar
  let spot = null;
  for (let k = 0; k < 32 && !spot; k++) { const a = k / 32 * Math.PI * 2, x = p.x + Math.cos(a) * 6, y = p.y + Math.sin(a) * 6; if (!w.circleBlocked(p.floor, x, y, 0.5)) spot = { x, y }; }
  const inst = INV.makeInstance(p, 'maza_rebordes', { rar: 'raro', from: 'test' });
  LD.dropLoot(g, spot.x, spot.y, p.floor, [{ k: 'inst', inst }, { k: 'mat', id: 'hierro', n: 2 }]);
  const d = JSON.parse(JSON.stringify(SV.snapshot(g, 'test')));
  const saved = (d.items || []).find((i) => i.type === 'lootbag');
  out.saved = !!saved && saved.pack?.length === 2 && saved.pack[0].inst?.def === 'maza_rebordes';
  g.items = g.items.filter((i) => i.type !== 'lootbag');
  SV.restoreRun(g, d);
  const back = g.items.find((i) => !i.taken && i.type === 'lootbag');
  out.loaded = !!back && back.pack.length === 2 && back.rar === 'raro';
  return out;
});
ok(R2.taken && R2.gained === R2.n, `Pasar por encima recoge la bolsa: +${R2.gained} de ${R2.n}`);
ok(R2.noDup, 'Quedarse encima no duplica nada');
ok(R2.saved, 'La bolsa sin recoger se guarda con su contenido');
ok(R2.loaded, 'Al cargar la partida la bolsa sigue ahí, con su rareza');
ok(!errors.length, 'Sin errores de JavaScript', errors.slice(0, 3).join(' | '));
await browser.close();
console.log(fail ? `\n❌ ${fail} fallos` : '\n✅ Botín físico: todo correcto');
process.exit(fail ? 1 : 0);
