/* Modo desarrollador (Ajustes) y mochila/tiendas en cuadritos con miniatura 3D.
   Partida NORMAL: encender → piezas infinitas, distintivo DEV, tienda de desarrollo
   con todo el catálogo (equipar ya / a la reserva), invulnerable, mapa entero,
   ir al Santuario; la partida no puntúa. Apagar → vuelven las piezas reales y el
   equipo de antes; lo de la tienda de desarrollo desaparece. Continuar una partida
   guardada con el modo encendido, teniéndolo ya apagado, también la normaliza.
   Cooperativo: no se enciende. Mochila y tiendas: cuadritos con miniatura real.
   Uso: node tools/test-dev.mjs [http://127.0.0.1:8010] [carpeta-capturas]   */
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
const BASE = process.argv[2] || 'http://127.0.0.1:8010';
const SHOTS = process.argv[3] || null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.setViewport({ width: 960, height: 540 });
await page.goto(`${BASE}/index.html?x=${Date.now()}`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 180000 });
let fails = 0;
const ok = (c, m, x = '') => { console.log(`${c ? 'OK  ' : 'FAIL'} ${m} ${x}`); if (!c) fails++; };
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
const waitThumbs = (sel, min) => page.waitForFunction((sel, min) => [...document.querySelectorAll(sel)].filter((i) => i.src?.startsWith('data:image')).length >= min, { timeout: 120000 }, sel, min).then(() => true).catch(() => false);

// ------------------------------------------------------------- partida normal
const A = await page.evaluate(async () => {
  localStorage.clear();
  const g = window.__maze.game, ui = window.__maze.ui;
  await g.startRun({ name: 'Dev', seedMode: 'manual', seed: 4242, difficulty: 'normal', sound: false, cls: 'guerrero' });
  g.skipIntro(true);
  ui._inRun = true;
  ui.showPanel(null);
  for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r));
  const p = g.player;
  p.coins = 37;
  return { coins: p.coins, blade: p.bladeId, bladeOn: p.gear.on.blade?.def, torso: p.armor.torso || null, bag: p.gear.bag.length, dev: !!g._devOn, badge: !document.getElementById('devBadge').classList.contains('hidden') };
});
ok(!A.dev && !A.badge, 'partida normal: modo desarrollador apagado por defecto, sin distintivo');

// encender desde Ajustes
const B = await page.evaluate(async () => {
  const g = window.__maze.game, ui = window.__maze.ui;
  const chk = document.getElementById('chkDev');
  chk.checked = true; chk.dispatchEvent(new Event('change'));
  for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r));
  const p = g.player;
  p.coins -= 500000;   // gastar mucho: se rellena solo
  for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r));
  return { dev: g._devOn, coins: p.coins, used: p.devUsed, saved: p.dev?.coins, setting: JSON.parse(localStorage.getItem('mazeRunner.settings') || localStorage.getItem('mr_settings') || '{}').dev, badge: !document.getElementById('devBadge').classList.contains('hidden') };
});
ok(B.dev && B.coins >= 999999 && B.badge, 'encendido: piezas infinitas (se rellenan solas) y distintivo «🛠 DEV»', `${B.coins}`);
ok(B.used === 1 && B.saved === 37, 'la partida queda marcada y se guardan tus piezas reales (37)');

// mochila en cuadritos
const C = await page.evaluate(async () => {
  const g = window.__maze.game, ui = window.__maze.ui;
  ui.openBag();
  for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r));
  return { tiles: document.querySelectorAll('#bagGear .tile').length, empty: document.querySelectorAll('#bagGear .tile.empty').length, devBtn: !document.getElementById('btnDevShop').classList.contains('hidden'), oldCards: document.querySelectorAll('#bagGear .gear-it').length, h: document.getElementById('panelBag').scrollHeight };
});
ok(C.tiles >= 10 && C.oldCards === 0, 'mochila: un cuadrito por hueco (10) en lugar de las fichas grandes', `${C.tiles} cuadros, ${C.empty} vacíos`);
ok(C.devBtn, 'mochila: botón «🛠 Tienda de desarrollo»');
ok(await waitThumbs('#bagGear img.th', 1), 'mochila: miniatura 3D real de lo que llevas');

// tienda de desarrollo
const D = await page.evaluate(async () => {
  const ui = window.__maze.ui;
  document.getElementById('btnDevShop').click();
  for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r));
  const tabs = [...document.querySelectorAll('#devTabs [data-devtab]')].map((b) => b.textContent);
  return { open: !document.getElementById('panelDev').classList.contains('hidden'), tabs, tiles: document.querySelectorAll('#devGrid .tile').length };
});
ok(D.open && D.tabs.length === 6 && D.tiles > 20, 'tienda de desarrollo: 6 pestañas con todo el catálogo', D.tabs.join(' | '));
ok(await waitThumbs('#devGrid img.th', D.tiles - 2), 'tienda de desarrollo: miniatura 3D en cada cuadro');
const blank = await page.evaluate(async () => {
  // una miniatura no puede estar vacía: píxeles opacos de verdad
  const im = document.querySelector('#devGrid [data-dev="mandoble_ruinas"] img.th') || document.querySelector('#devGrid img.th');
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  await new Promise((r) => { if (im.complete) r(); else im.onload = r; });
  x.drawImage(im, 0, 0, 128, 128);
  const d = x.getImageData(0, 0, 128, 128).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++;
  return n / (128 * 128);
});
ok(blank > 0.03 && blank < 0.85, 'las miniaturas tienen el modelo (ni vacías ni un bloque)', `${(blank * 100).toFixed(1)} % de píxeles`);
await shot('dev_02_tienda_armas');

const E = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player;
  const click = (sel) => document.querySelector(sel)?.click();
  click('#devGrid [data-dev="mandoble_ruinas"]');
  await new Promise((r) => requestAnimationFrame(r));
  const cmp = !document.getElementById('devCmp').classList.contains('hidden') && /Mandoble/.test(document.getElementById('devCmp').textContent);
  click('#devCmp [data-devact="eq"]');
  await new Promise((r) => requestAnimationFrame(r));
  const eq = { blade: p.bladeId, from: p.gear.on.blade?.from };
  click('#devTabs [data-devtab="armor"]');
  await new Promise((r) => requestAnimationFrame(r));
  const armorTiles = document.querySelectorAll('#devGrid .tile').length;
  click('#devGrid [data-dev="peto_guerrero"]');
  await new Promise((r) => requestAnimationFrame(r));
  click('#devCmp [data-devact="bag"]');
  await new Promise((r) => requestAnimationFrame(r));
  click('#devTabs [data-devtab="shield"]');
  await new Promise((r) => requestAnimationFrame(r));
  const sh = document.querySelector('#devGrid [data-dev]')?.dataset.dev;
  click(`#devGrid [data-dev="${sh}"]`); await new Promise((r) => requestAnimationFrame(r));
  click('#devCmp [data-devact="eq"]'); await new Promise((r) => requestAnimationFrame(r));
  click('#devTabs [data-devtab="armor"]'); await new Promise((r) => requestAnimationFrame(r));
  return { cmp, eq, armorTiles, petoInBag: p.gear.bag.some((x) => x.def === 'peto_guerrero' && x.from === 'dev'), shield: p.shieldId, sh };
});
ok(E.cmp && E.eq.blade === 'mandoble_ruinas' && E.eq.from === 'dev', 'tocar un cuadro → ficha; «Equipar ya» lo pone en la mano', JSON.stringify(E.eq));
ok(E.armorTiles >= 50 && E.petoInBag, '«A la reserva» guarda una armadura del catálogo', `${E.armorTiles} armaduras`);
ok(E.shield === E.sh, 'escudo equipado desde la tienda de desarrollo', E.sh);
await waitThumbs('#devGrid img.th', 55);
await shot('dev_03_tienda_armaduras');

// equipar desde la mochila (cuadro → comparación → Equipar)
const F = await page.evaluate(async () => {
  const g = window.__maze.game, ui = window.__maze.ui, p = g.player;
  document.getElementById('btnDevBag').click();
  await new Promise((r) => requestAnimationFrame(r));
  const uid = p.gear.bag.find((x) => x.def === 'peto_guerrero').uid;
  document.querySelector(`#bagGear [data-gear="${uid}"]`).click();
  await new Promise((r) => requestAnimationFrame(r));
  const cmp = !document.getElementById('bagCmp').classList.contains('hidden');
  const sel = !!document.querySelector(`#bagGear [data-gear="${uid}"].sel`);
  document.querySelector('#bagCmp [data-cmp="eq"]').click();
  await new Promise((r) => requestAnimationFrame(r));
  return { cmp, sel, torso: p.armor.torso, on: p.gear.on.torso?.def };
});
ok(F.cmp && F.sel && F.torso === 'peto_guerrero' && F.on === 'peto_guerrero', 'mochila: cuadro elegido resaltado, comparación y «Equipar»');
await waitThumbs('#bagGear img.th', 4);
await shot('dev_01_mochila');

// tienda de un vendedor en cuadritos
const G = await page.evaluate(async () => {
  const g = window.__maze.game, ui = window.__maze.ui;
  const v = g.camp.vendor('brann');
  ui.openTalk(g.camp.talk(g, v));
  for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r));
  const tiles = [...document.querySelectorAll('#shopList .tile')];
  const t = tiles.find((b) => !b.classList.contains('off')) || tiles[0];
  t?.click();
  await new Promise((r) => requestAnimationFrame(r));
  const det = document.getElementById('shopDetail').textContent;
  const c0 = g.player.coins;
  document.querySelector('#shopDetail [data-buy]')?.click();
  await new Promise((r) => requestAnimationFrame(r));
  return { n: tiles.length, rows: document.querySelectorAll('#shopList .shop-item').length, det: det.slice(0, 60), bought: g.player.coins !== c0 || /«/.test(document.getElementById('shopReply').textContent), coinsTxt: document.getElementById('shopCoins').textContent };
});
ok(G.n > 3 && G.rows === 0 && G.det.length > 3, 'tienda de Brann en cuadritos: tocar → ficha con «Comprar»', `${G.n} cuadros · ${G.det}`);
ok(G.bought && /∞/.test(G.coinsTxt), 'comprar con el modo desarrollador: el monedero marca ∞', G.coinsTxt);
await waitThumbs('#shopList img.th', 1);
await shot('dev_04_tienda_brann');

// poderes: invulnerable, mapa entero, curar, Santuario
const H = await page.evaluate(async () => {
  const g = window.__maze.game, ui = window.__maze.ui, p = g.player;
  ui.openDevShop();
  const god = document.getElementById('chkDevGod'); god.checked = true; god.dispatchEvent(new Event('change'));
  const map = document.getElementById('chkDevMap'); map.checked = true; map.dispatchEvent(new Event('change'));
  const hp0 = p.health;
  g.damagePlayer(60, 1, 0, 1, null);
  const hp1 = p.health;
  god.checked = false; god.dispatchEvent(new Event('change'));
  g.damagePlayer(20, 1, 0, 1, null);
  const hp2 = p.health;
  document.getElementById('btnDevHeal').click();
  const healed = p.health === p.maxHealth;
  let mapErr = null; try { g.minimap.draw(g, { full: true }); } catch (e) { mapErr = e.message; }
  document.getElementById('btnDevSan').click();
  for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r));
  const pt = g.sanSealPoint();
  return { hp0, hp1, hp2, healed, devMap: g._devMap, mapErr, dSan: pt ? Math.hypot(p.x - pt.x, p.y - pt.y) : -1, state: g.state, scored: g.recordEscapeScore() };
});
ok(H.hp1 === H.hp0 && H.hp2 < H.hp0 && H.healed, 'invulnerable (y deja de serlo al desmarcarlo); «Curar»', `${H.hp0}→${H.hp1}→${H.hp2}`);
ok(H.devMap && !H.mapErr, 'mapa entero dibujado sin errores');
ok(H.dSan >= 0 && H.dSan < 5 && H.state === 'play', '«Ir al Santuario» te deja ante el sello', `${H.dSan.toFixed?.(1)} m`);
ok(H.scored === false, 'una partida con el modo desarrollador no entra en la clasificación');
await page.evaluate(async () => { const g = window.__maze.game; g.setMapLive(true); for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r)); });
await shot('dev_05_mapa_entero');
await page.evaluate(() => window.__maze.game.setMapLive(false));

// guardar con el modo encendido
const I = await page.evaluate(async () => {
  const g = window.__maze.game;
  const ok = g.saveNow();
  const { loadRunData } = await import('./src/save.js');
  const d = loadRunData();
  return { ok, dev: !!d?.player?.dev, used: d?.player?.devUsed, devItems: (d?.player?.gear?.bag || []).filter((x) => x.from === 'dev').length + Object.values(d?.player?.gear?.on || {}).filter((x) => x.from === 'dev').length };
});
ok(I.ok && I.dev && I.used === 1 && I.devItems >= 3, 'el guardado recuerda que el modo estaba encendido (para poder deshacerlo)', `${I.devItems} piezas de prueba`);

// apagar → normalidad
const J = await page.evaluate(async (A) => {
  const g = window.__maze.game, p = g.player;
  const chk = document.getElementById('chkDev');
  chk.checked = false; chk.dispatchEvent(new Event('change'));
  for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r));
  const devLeft = p.gear.bag.filter((x) => x.from === 'dev').length + Object.values(p.gear.on).filter((x) => x.from === 'dev').length;
  return { dev: g._devOn, coins: p.coins, blade: p.bladeId, bladeOn: p.gear.on.blade?.def, torso: p.armor.torso || null, shield: p.shieldId || null, devLeft, god: g._devGod, map: g._devMap, badge: !document.getElementById('devBadge').classList.contains('hidden'), cap: (await import('./src/inventory.js')).bagCap(g), used: p.devUsed };
}, A);
ok(!J.dev && J.coins === 37 && !J.badge, 'apagado: vuelven tus 37 piezas, sin distintivo', `${J.coins}`);
ok(J.blade === A.blade && J.bladeOn === A.bladeOn && J.torso === A.torso && !J.shield && J.devLeft === 0, 'apagado: vuelve el equipo de antes y desaparece lo de la tienda de desarrollo', JSON.stringify({ blade: J.blade, torso: J.torso }));
ok(!J.god && !J.map && J.cap === 12 && J.used === 1, 'apagado: sin invulnerable ni mapa entero, reserva normal (12); la marca «no puntúa» se queda');

// continuar una partida guardada con el modo encendido, teniéndolo apagado
const K = await page.evaluate(async (A) => {
  const g = window.__maze.game, ui = window.__maze.ui;
  const chk = document.getElementById('chkDev');
  chk.checked = true; chk.dispatchEvent(new Event('change'));
  const { devGrant } = await import('./src/inventory.js');
  devGrant(g, 'quiebramuros', true); g.syncGear(true);
  g.saveNow();
  // se apaga en Ajustes desde la portada (sin partida en marcha)
  ui._inRun = false;
  chk.checked = false; chk.dispatchEvent(new Event('change'));
  const { loadRunData } = await import('./src/save.js');
  const d = loadRunData();
  await g.startRun({ name: 'Dev', seedMode: 'manual', seed: 4242, difficulty: 'normal', sound: false, resume: d });
  g.skipIntro?.(true);
  for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r));
  const p = g.player;
  return { dev: g._devOn, coins: p.coins, blade: p.bladeId, devLeft: p.gear.bag.filter((x) => x.from === 'dev').length + Object.values(p.gear.on).filter((x) => x.from === 'dev').length, hasDev: !!p.dev };
}, A);
ok(!K.dev && K.coins === 37 && K.blade === A.blade && K.devLeft === 0 && !K.hasDev, 'continuar con el modo ya apagado: la partida vuelve a la normalidad', JSON.stringify(K));

// cooperativo: no se enciende
const L = await page.evaluate(async () => {
  const g = window.__maze.game;
  const was = g._coopRun; g._coopRun = true;
  g.setDev(true, true);
  const r = { dev: g._devOn, hasDev: !!g.player.dev };
  g._coopRun = was;
  return r;
});
ok(!L.dev && !L.hasDev, 'cooperativo: el modo desarrollador no se activa');

ok(errors.length === 0, 'sin errores de JavaScript', errors.slice(0, 3).join(' | '));
await browser.close();
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ todo bien');
process.exit(fails ? 1 : 0);
