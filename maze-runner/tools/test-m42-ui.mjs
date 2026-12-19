/* M4.2: prueba de interfaz en Chrome real (puppeteer-core + SwiftShader).
   Estados de la interfaz, ranuras de guardado, confirmaciones, migración,
   ventanas con ✕ y editor de controles.
   Uso: servidor en :8010 y  node tools/test-m42-ui.mjs  */
import puppeteer from 'puppeteer-core';

const URL = process.env.URL || 'http://127.0.0.1:8010/index.html';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let pass = 0, fail = 0;
const ok = (c, msg, extra = '') => { if (c) { pass++; console.log('  ✓', msg, extra); } else { fail++; console.log('  ✗', msg, extra); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const page = await browser.newPage();
page.on('pageerror', (e) => { fail++; console.log('  ✗ error de página:', e.message); });
await page.setViewport({ width: 844, height: 390, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await page.goto(URL + '?t=' + Date.now(), { waitUntil: 'load' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 60000 });
await sleep(800);

const st = () => page.evaluate(() => {
  const g = __maze.game, vis = (id) => { const e = document.getElementById(id); if (!e) return false; const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden'; };
  return { ui: document.body.dataset.ui, state: g.state, input: g.input.enabled, touch: vis('touch'), attack: vis('btnAttack'), hud: vis('hud'), intro: !!g.intro };
});
const click = (id) => page.evaluate((i) => document.getElementById(i).click(), id);
// Espera a que ocurra algo, con tope (el juego va a 1–3 fps con SwiftShader y generar el mundo tarda).
const until = (fn, ms = 30000) => page.waitForFunction(fn, { timeout: ms, polling: 100 }).catch(() => {});
const visiblePanel = () => page.evaluate(() => __maze.ui.panels.find((p) => !document.getElementById(p).classList.contains('hidden')) || null);

console.log('1) estados: menú');
let s = await st();
ok(s.ui === 'menu' && !s.touch && !s.attack && !s.hud && !s.input, 'en el menú no hay HUD ni controles de combate y la entrada está apagada', JSON.stringify(s));

console.log('2) nueva partida en la ranura 1');
await click('btnNewGame');
ok(await visiblePanel() === 'panelNew', 'Nueva partida abre su ventana');
await page.evaluate(() => { document.getElementById('inpName').value = 'Prueba1'; });
await click('btnStart');
await until(() => __maze.game.state === 'play' && document.body.dataset.ui === 'cinematic');
s = await st();
ok(s.state === 'play' && s.ui === 'cinematic' && !s.touch, 'durante la subida en la Caja: estado cinemática, sin controles', JSON.stringify(s));
await page.evaluate(() => __maze.game.skipIntro(true));
await until(() => document.body.dataset.ui === 'play', 10000);
s = await st();
ok(s.ui === 'play' && s.touch && s.attack && s.hud && s.input, 'jugando: HUD y controles visibles y activos', JSON.stringify(s));
const p1 = await page.evaluate(() => { const g = __maze.game; g.player.x += 0.5; g.saveNow(); return { x: g.player.x, y: g.player.y, slot1: !!localStorage.getItem('mazerunner.slot.1') }; });
ok(p1.slot1, 'se guarda en la ranura 1');

console.log('3) pausa y ✕');
await page.evaluate(() => __maze.ui.togglePause());
s = await st();
ok(s.ui === 'pause' && !s.touch && !s.input, 'en pausa los controles se ocultan y no aceptan toques', JSON.stringify(s));
const xr = await page.evaluate(() => { const r = document.querySelector('#panelPause .win-x').getBoundingClientRect(); return { x: r.right, y: r.top, w: innerWidth }; });
ok(xr.x <= xr.w && xr.y >= 0, 'la ✕ de la pausa está dentro de la pantalla', JSON.stringify(xr));
await page.evaluate(() => document.querySelector('#panelPause .win-x').click());
s = await st();
ok(s.ui === 'play' && s.state === 'play' && s.input, 'la ✕ de la pausa vuelve a la partida', JSON.stringify(s));

console.log('4) segunda partida en la ranura 2 sin tocar la 1');
await page.evaluate(() => { __maze.game.quit(); __maze.ui.showPanel('panelTitle'); });
ok(await page.evaluate(() => !document.getElementById('contBox').classList.contains('hidden') && /Ranura 1/.test(document.getElementById('contInfo').textContent)), '«Continuar» muestra la ranura 1');
await sleep(400);
ok(await page.evaluate(() => !!__maze.game.attract), 'al salir al menú vuelve la cinemática del título');
const slot1Before = await page.evaluate(() => localStorage.getItem('mazerunner.slot.1'));
await click('btnNewGame');
await page.evaluate(() => { document.querySelector('#newSlots [data-slot="2"]').click(); document.getElementById('inpName').value = 'Prueba2'; });
await click('btnStart');
await until(() => __maze.game.state === 'play' && __maze.game.runName === 'Prueba2');
await page.evaluate(() => { const g = __maze.game; g.skipIntro(true); g.saveNow(); g.quit(); __maze.ui.showPanel('panelTitle'); });
const two = await page.evaluate(() => ({ a: JSON.parse(localStorage.getItem('mazerunner.slot.1')).runName, b: JSON.parse(localStorage.getItem('mazerunner.slot.2')).runName, raw1: localStorage.getItem('mazerunner.slot.1') }));
ok(two.a === 'Prueba1' && two.b === 'Prueba2', 'las ranuras 1 y 2 son independientes', JSON.stringify({ a: two.a, b: two.b }));
ok(two.raw1 === slot1Before, 'la ranura 1 no cambió ni un byte');

console.log('5) sobrescribir pide permiso');
await click('btnNewGame');
await page.evaluate(() => document.querySelector('#newSlots [data-slot="1"]').click());
await click('btnStart');
await sleep(150);
ok(await page.evaluate(() => !document.getElementById('confirm').classList.contains('hidden')), 'aparece la confirmación al elegir una ranura ocupada');
await click('cfNo');
await sleep(150);
ok(await page.evaluate((r) => localStorage.getItem('mazerunner.slot.1') === r && __maze.game.state !== 'play', two.raw1), 'al cancelar no se toca nada');

console.log('6) cargar y borrar');
await page.evaluate(() => { __maze.ui.showPanel('panelTitle'); document.getElementById('btnLoadGame').click(); });
ok(await page.evaluate(() => document.querySelectorAll('#saveSlots .slot-card').length === 3 && document.querySelectorAll('#saveSlots .slot-card.empty').length === 1), 'Cargar partida lista 3 ranuras (2 ocupadas, 1 vacía)');
await page.evaluate(() => document.querySelector('#saveSlots [data-slot="2"] [data-act="del"]').click());
await sleep(150);
await click('cfYes');
await sleep(150);
ok(await page.evaluate(() => !localStorage.getItem('mazerunner.slot.2') && !!localStorage.getItem('mazerunner.slot.1')), 'borrar la 2 (confirmado) deja la 1');
await page.evaluate(() => document.querySelector('#saveSlots [data-slot="1"] [data-act="load"]').click());
await until(() => __maze.game.state === 'play' && __maze.game.runName === 'Prueba1' && document.body.dataset.ui === 'play');
const loaded = await page.evaluate(() => ({ name: __maze.game.runName, x: __maze.game.player.x, y: __maze.game.player.y, ui: document.body.dataset.ui }));
ok(loaded.name === 'Prueba1' && Math.abs(loaded.x - p1.x) < 0.01 && loaded.ui === 'play', 'cargar la ranura 1 restaura nombre y posición', JSON.stringify(loaded));

console.log('7) migración de la partida antigua (versión anterior)');
await page.evaluate(() => {
  const raw = localStorage.getItem('mazerunner.slot.1');
  __maze.game.quit();
  localStorage.clear();
  localStorage.setItem('mazerunner.run.v1', raw);
  window.__raw = raw;
  sessionStorage.setItem('raw', raw);
});
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 60000 });
await sleep(500);
const mg = await page.evaluate(() => { const raw = sessionStorage.getItem('raw'); return { s1: localStorage.getItem('mazerunner.slot.1') === raw, bak: localStorage.getItem('mazerunner.run.v1.backup') === raw, old: localStorage.getItem('mazerunner.run.v1') === raw, meta: JSON.parse(localStorage.getItem('mazerunner.slots.meta')).migrated, cont: document.getElementById('contInfo').textContent }; });
ok(mg.s1 && mg.bak && mg.old && mg.meta.to === 1, 'la partida antigua pasa a la ranura 1, con copia de seguridad y la original intacta', JSON.stringify(mg.meta));
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 60000 });
const mg2 = await page.evaluate(() => ({ meta: JSON.parse(localStorage.getItem('mazerunner.slots.meta')).migrated, n: Object.keys(localStorage).filter((k) => /^mazerunner\.slot\.\d$/.test(k)).length }));
ok(mg2.meta.at === mg.meta.at && mg2.n === 1, 'recargar no migra otra vez (idempotente)');
await click('btnContinue');
// E2: «Continuar» consulta antes el registro del servidor (máx. 4 s; sin red, carga igual)
await page.waitForFunction(() => __maze.game.state === 'play' && __maze.game.player, { timeout: 10000 }).catch(() => {});
await sleep(300);
const mc = await page.evaluate(() => ({ name: __maze.game.runName, x: __maze.game.player.x }));
ok(mc.name === 'Prueba1' && Math.abs(mc.x - p1.x) < 0.01, 'Continuar carga la partida migrada', JSON.stringify(mc));

console.log('8) ventanas: cabecera fija con ✕ dentro de la pantalla');
const wins = await page.evaluate(() => {
  const out = [];
  for (const id of __maze.ui.panels) {
    if (id === 'panelTitle') continue;
    __maze.ui.showPanel(id);
    const p = document.getElementById(id), x = p.querySelector(':scope > .win-head .win-x');
    const r = x?.getBoundingClientRect();
    const hit = r && document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
    out.push({ id, ok: !!r && r.right <= innerWidth && r.top >= 0 && r.width >= 40 && hit === x });
  }
  return out;
});
ok(wins.every((w) => w.ok), `las ${wins.length} ventanas tienen la ✕ visible, tocable y de 40 px o más`, JSON.stringify(wins.filter((w) => !w.ok)));
await page.evaluate(() => { __maze.ui.showPanel('panelSettings'); document.querySelector('#panelSettings .win-body').scrollTop = 9999; });
const sc = await page.evaluate(() => { const b = document.querySelector('#panelSettings .win-body'); const x = document.querySelector('#panelSettings .win-x').getBoundingClientRect(); return { scrolled: b.scrollTop > 0, xTop: x.top }; });
ok(sc.scrolled && sc.xTop >= 0 && sc.xTop < 60, 'en Ajustes el contenido se desplaza y la ✕ sigue arriba', JSON.stringify(sc));
await page.evaluate(() => document.querySelector('#panelSettings .win-x').click());
ok(await visiblePanel() === 'panelTitle', 'la ✕ de Ajustes vuelve al menú');
const thru = await page.evaluate(() => { const g = __maze.game; const before = g.input.lookX; document.getElementById('menus').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 600, clientY: 200 })); return g.input.lookX === before && g.input.stickId === null; });
ok(thru, 'un toque en el menú no llega al juego');

console.log('9) editor de controles');
await page.evaluate(() => { __maze.game.quit(); __maze.ui.showPanel('panelTitle'); localStorage.removeItem('mazerunner.settings.v1'); });
await click('btnControls');
await sleep(200);
s = await st();
ok(s.ui === 'edit' && s.touch && !s.input && await page.evaluate(() => __maze.game.input.editing), 'el editor muestra los controles con la entrada desactivada', JSON.stringify(s));
const a0 = await page.evaluate(() => { const r = document.getElementById('btnAttack').getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; });
await page.mouse.move(a0.x, a0.y); await page.mouse.down(); await page.mouse.move(a0.x - 200, a0.y - 60, { steps: 6 }); await page.mouse.up();
await sleep(100);
const a1 = await page.evaluate(() => { const r = document.getElementById('btnAttack').getBoundingClientRect(); const i = __maze.game.input; return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2, press: i.press.attack, hold: i._holdSrc?.size || 0, prof: __maze.ui.ctl.cfg.profile }; });
ok(Math.abs(a1.x - (a0.x - 200)) < 3 && Math.abs(a1.y - (a0.y - 60)) < 3, 'arrastrar mueve ATACAR', JSON.stringify({ a0, a1 }));
ok(!a1.press && !a1.hold && a1.prof === 'custom', 'arrastrar no ataca y pasa a «personalizado»');
// lo llevamos fuera de la pantalla: debe quedar dentro del margen seguro
const d0 = await page.evaluate(() => { const r = document.getElementById('btnDodge').getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; });
await page.mouse.move(d0.x, d0.y); await page.mouse.down(); await page.mouse.move(d0.x + 900, d0.y + 600, { steps: 6 }); await page.mouse.up();
const d1 = await page.evaluate(() => { const r = document.getElementById('btnDodge').getBoundingClientRect(); return { r: r.right, b: r.bottom, W: innerWidth, H: innerHeight }; });
ok(d1.r <= d1.W - 7 && d1.b <= d1.H - 7, 'un botón arrastrado fuera queda dentro del margen', JSON.stringify(d1));
await page.evaluate(() => { document.getElementById('ceSize').value = '1.4'; document.getElementById('ceSize').dispatchEvent(new Event('input')); document.getElementById('ceOp').value = '0.5'; document.getElementById('ceOp').dispatchEvent(new Event('input')); });
const dz = await page.evaluate(() => { const e = document.getElementById('btnDodge'); return { w: e.offsetWidth, op: getComputedStyle(e).opacity }; });
ok(dz.w > 60 && Math.abs(+dz.op - 0.5) < 0.01, 'tamaño y opacidad por botón', JSON.stringify(dz));
await click('ceSave');
await sleep(100);
ok(await visiblePanel() === 'panelSettings' && (await st()).ui === 'settings' && (await st()).state === 'menu', 'Guardar vuelve a Configuración, desde donde se abrió (M12: los controles están dentro de Configuración)', JSON.stringify({ p: await visiblePanel(), s: await st() }));
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('mazerunner.settings.v1')).ctl);
ok(saved && saved.profile === 'custom' && saved.btn.btnAttack && saved.btn.btnDodge.o === 0.5, 'la disposición queda guardada en relativo', JSON.stringify(saved.btn.btnAttack));
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 60000 });
await page.evaluate(() => { __maze.ui.ctl.open('panelTitle'); });
await sleep(200);
const a2 = await page.evaluate(() => { const r = document.getElementById('btnAttack').getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; });
ok(Math.abs(a2.x - a1.x) < 3 && Math.abs(a2.y - a1.y) < 3, 'tras recargar ATACAR sigue donde se dejó', JSON.stringify(a2));
await page.setViewport({ width: 667, height: 375, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await sleep(600);
const small = await page.evaluate(() => [...document.querySelectorAll('#touch .tbtn, #stickHint')].filter((e) => getComputedStyle(e).display !== 'none').map((e) => { const r = e.getBoundingClientRect(); return { id: e.id, out: r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight, w: r.width }; }));
ok(small.every((b) => !b.out), 'en una pantalla más pequeña ningún control sale de la pantalla', JSON.stringify(small.filter((b) => b.out)));
ok(small.every((b) => b.w >= 34), 'ningún control táctil por debajo de 34 px', JSON.stringify(small.filter((b) => b.w < 34)));
await page.evaluate(() => document.querySelector('#ceHand [data-hand="left"]').click());
ok(await page.evaluate(() => __maze.game.input.stickSide === 'right'), 'zurdo: el joystick pasa a la derecha');
await page.evaluate(() => document.querySelector('#ceProfiles [data-prof="compact"]').click());
const cmp = await page.evaluate(() => ({ w: document.getElementById('btnAction').offsetWidth, lefty: document.getElementById('touch').classList.contains('lefty') }));
await page.evaluate(() => document.querySelector('#ceProfiles [data-prof="standard"]').click());
const std = await page.evaluate(() => document.getElementById('btnAction').offsetWidth);
ok(cmp.w < std && cmp.lefty, 'perfil compacto con botones más pequeños (zurdo)', JSON.stringify({ compact: cmp.w, standard: std }));
await click('ceClose');
const back = await page.evaluate(() => JSON.parse(localStorage.getItem('mazerunner.settings.v1')).ctl.profile);
ok(back === 'custom', 'cerrar con ✕ descarta los cambios no guardados');

await page.screenshot({ path: process.env.SHOT || '/tmp/m42-ui.png' });
console.log(`\n${pass} correctas, ${fail} fallidas`);
await browser.close();
process.exit(fail ? 1 : 0);
