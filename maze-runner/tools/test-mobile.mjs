/* Prueba de controles táctiles en horizontal (landscape).
   Uso: node tools/test-mobile.mjs (con el servidor en :8010) */
import puppeteer from 'puppeteer-core';

const URL = 'http://localhost:8010/index.html';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage();
// las fuentes de Google no son accesibles desde el sandbox de pruebas: se cortan (el juego tiene alternativa serif local)
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
await page.setViewport({ width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
// v13: la portada pinta el Área en 3D sin parar y Chrome (GL por software) nunca
// declara la red «en reposo»: se espera a «load» y a la recarga única del service worker.
await page.goto(URL, { waitUntil: 'load' });
await page.waitForNavigation({ waitUntil: 'load', timeout: 4000 }).catch(() => {});
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 20000 });

let fails = 0;
const t = (n, ok, x = '') => { console.log(`${ok ? '✅' : '❌'} ${n} ${x}`); if (!ok) fails++; };

t('Controles táctiles visibles en móvil', await page.evaluate(() => !document.getElementById('touch').classList.contains('hidden')));

await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Movil');
await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 30000 });   // M14.1: la partida espera al protagonista (hasta 9 s); en SwiftShader cargado, más
t('La partida arranca en móvil', true);
await page.evaluate(() => window.__maze.game.skipIntro(true));
await wait(200);

// joystick (zona izquierda)
const before = await page.evaluate(() => ({ x: window.__maze.game.player.x, y: window.__maze.game.player.y }));
await page.touchscreen.touchStart(80, 330);
await wait(120);
await page.touchscreen.touchMove(80, 270);
await wait(900);
await page.touchscreen.touchEnd();
const after = await page.evaluate(() => ({ x: window.__maze.game.player.x, y: window.__maze.game.player.y }));
const dist = Math.hypot(after.x - before.x, after.y - before.y);
t('El joystick mueve al corredor', dist > 0.5, `desplazamiento ${dist.toFixed(2)}`);

// arrastre para mirar
const d0 = await page.evaluate(() => window.__maze.game.player.dir);
await page.touchscreen.touchStart(600, 200);
await wait(80);
await page.touchscreen.touchMove(450, 200);
await wait(250);
await page.touchscreen.touchEnd();
const d1 = await page.evaluate(() => window.__maze.game.player.dir);
t('Arrastrar gira la cámara', Math.abs(d1 - d0) > 0.1, `Δdir ${(d1 - d0).toFixed(3)}`);

// botones
const f0 = await page.evaluate(() => window.__maze.game.player.flashOn);
await page.tap('#btnFlash');
await wait(200);
const f1 = await page.evaluate(() => window.__maze.game.player.flashOn);
t('Botón de linterna', f0 !== f1, `${f0} -> ${f1}`);

const fl0 = await page.evaluate(() => window.__maze.game.player.flares);
// M6B-1: la bengala está en el menú «más» (y en los accesos rápidos)
await page.tap('#btnMore');
await wait(200);
await page.tap('#moreMenu [data-more="flare"]');
await wait(200);
const fl1 = await page.evaluate(() => ({ flares: window.__maze.game.player.flares, activas: window.__maze.game.flares.length }));
t('Bengala desde el menú «más»', fl1.flares === fl0 - 1 && fl1.activas >= 1, JSON.stringify(fl1));

// accesos rápidos: tocar = usar (botiquín sin abrir la mochila); mantener = elegir
await page.evaluate(() => { const g = window.__maze.game; g.input.applySettings({ slots: ['medkit', 'cam', 'battery', 'crouch'] }); g.player.health = 40; window.__mk0 = g.player.inv.filter((s) => s.type === 'medkit').reduce((a, s) => a + (s.n || 1), 0); g.player.inv.push({ type: 'medkit', n: 1 }); });  // M7B: el guerrero ya empieza con un botiquín
await page.tap('#btnQ0');
await wait(250);
const q1 = await page.evaluate(() => ({ hp: window.__maze.game.player.health, left: window.__maze.game.player.inv.filter((s) => s.type === 'medkit').reduce((a, s) => a + (s.n || 1), 0) - window.__mk0 }));
t('Acceso rápido: botiquín se usa sin abrir la mochila', q1.hp >= 80 && q1.left === 0, JSON.stringify(q1));
const qb = await (await page.$('#btnQ3')).boundingBox();
await page.touchscreen.touchStart(qb.x + qb.width / 2, qb.y + qb.height / 2);
// v18: 1,5 s (con GL por software cada fotograma tarda 300–450 ms y 0,75 s
// quedaba justo en el límite del temporizador de 0,52 s)
await wait(1500);
await page.touchscreen.touchEnd();
await wait(300);
const q2 = await page.evaluate(() => ({ open: !document.getElementById('panelSlots').classList.contains('hidden'), sel: document.querySelector('.slot-pick.sel')?.dataset.i, crouch: window.__maze.game.player.crouch }));
await wait(500);
await page.evaluate(() => document.querySelector('.slot-opt[data-id="map"]').click());
await page.evaluate(() => document.getElementById('btnSlotsDone').click());
await wait(200);
const q3 = await page.evaluate(() => ({ slot: window.__maze.game.input.slots[3], state: window.__maze.game.state }));
t('Mantener pulsado abre el selector y cambia el botón', q2.open && q2.sel === '3' && !q2.crouch && q3.slot === 'map' && q3.state === 'play', JSON.stringify({ ...q2, ...q3 }));
await page.evaluate(() => window.__maze.game.input.applySettings({ slots: ['medkit', 'cam', 'battery', 'crouch'] }));

await page.tap('#btnPause');
await wait(250);
t('Botón de pausa', await page.evaluate(() => window.__maze.game.state === 'paused' && !document.getElementById('panelPause').classList.contains('hidden')));
await page.tap('#btnResume');
await wait(150);

// móvil en vertical: el juego se pone de lado solo (aunque el sistema no gire la pantalla)
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await wait(300);
await page.evaluate(() => { window.__maze.game.quit(); window.__maze.ui.showPanel('panelTitle'); });
await wait(150);
// con partida guardada, empezar de cero pide confirmar (pulsar otra vez;
// v15.2). Con la pantalla girada por CSS se pulsa el botón directamente.
await page.evaluate(() => { document.getElementById('btnNewGame').click(); document.getElementById('btnStart').click(); });
await wait(150);
if (await page.evaluate(() => window.__maze.game.state !== 'play')) await page.evaluate(() => document.getElementById('cfYes').click());
await wait(800);
const land = await page.evaluate(() => {
  const cv = document.getElementById('view');
  return { force: document.documentElement.classList.contains('force-land'), w: cv.clientWidth, h: cv.clientHeight,
    rot: getComputedStyle(document.getElementById('rotate')).display, intro: !!window.__maze.game.intro };
});
t('En vertical el juego se gira solo a horizontal', land.force && land.w > land.h && land.rot === 'none' && land.intro, JSON.stringify(land));
await page.evaluate(() => window.__maze.game.skipIntro(true));
await wait(300);
// joystick con la pantalla girada: arriba en el marco del juego = avanzar
const W = 390, L = (lx, ly) => [W - ly, lx];
const b2 = await page.evaluate(() => ({ x: window.__maze.game.player.x, y: window.__maze.game.player.y, d: window.__maze.game.player.dir }));
let [sx, sy] = L(90, 300); await page.touchscreen.touchStart(sx, sy); await wait(100);
[sx, sy] = L(90, 240); await page.touchscreen.touchMove(sx, sy); await wait(900); await page.touchscreen.touchEnd();
const a2 = await page.evaluate(() => ({ x: window.__maze.game.player.x, y: window.__maze.game.player.y }));
const fwd = (a2.x - b2.x) * Math.cos(b2.d) + (a2.y - b2.y) * Math.sin(b2.d);
t('Joystick girado: avanza hacia delante', fwd > 0.5, `avance ${fwd.toFixed(2)}`);

console.log(errors.length ? '\n❌ ERRORES JS: ' + errors.join(' | ') : '\n✅ 0 errores JS');
await browser.close();
process.exit(fails || errors.length ? 1 : 0);
