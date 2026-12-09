/* M4.3b: joystick de apuntar del arco. Con el dedo quieto más allá del tope,
   la cámara sigue girando (360°) y acelera un poco; al volver el dedo hacia
   el centro el giro para enseguida, y hacia el otro lado se invierte.
   Uso: node tools/test-bowpad.mjs   (servidor en :8010) */
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.emulate({ viewport: { width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
  userAgent: 'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Mobile Safari/537.36' });
await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Arco'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 20000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.health = 1e6; g.player.weapon = 'bow'; });
await new Promise((r) => setTimeout(r, 800));
let ok = 0, bad = 0;
const check = (cond, msg, d = '') => { console.log(`${cond ? '✅' : '❌'} ${msg} ${d}`); cond ? ok++ : bad++; };
const r = await page.evaluate(() => { const b = document.getElementById('btnAttack').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
// toques reales (CDP), no eventos sintéticos: así funciona setPointerCapture
const ev = (type, x, y) => type === 'pointerdown' ? page.touchscreen.touchStart(x, y)
  : type === 'pointermove' ? page.touchscreen.touchMove(x, y) : page.touchscreen.touchEnd();
const dir = () => page.evaluate(() => window.__maze.game.player.dir);
check(await page.evaluate(() => window.__maze.game.input.aimPad === true || window.__maze.game.player.weapon === 'bow'), 'Arco equipado: ATACAR hace de joystick');
await ev('pointerdown', r.x, r.y);
// arrastra a la izquierda (lejos del borde derecho de la pantalla) más allá del tope
for (let i = 1; i <= 8; i++) { await ev('pointermove', r.x - i * 20, r.y); await new Promise((q) => setTimeout(q, 16)); }
await new Promise((q) => setTimeout(q, 300));
// M4A: velocidad por segundo de JUEGO (con SwiftShader el juego va a 1-3 fps y el
// reloj de pared no sirve: medía 0,97 rad/s sólo porque pasaba poco tiempo de juego)
const gst = () => page.evaluate(() => ({ d: window.__maze.game.player.dir, t: window.__maze.game.time }));
const waitGame = async (s) => { const t0 = (await gst()).t; for (let i = 0; i < 200 && (await gst()).t - t0 < s; i++) await new Promise((q) => setTimeout(q, 100)); };
const s0 = await gst(); await waitGame(1); const s1 = await gst(); await waitGame(1); const s2 = await gst();
const d0 = s0.d, d1 = s1.d;
const w1 = Math.abs(s1.d - s0.d) / Math.max(1e-3, s1.t - s0.t), w2 = Math.abs(s2.d - s1.d) / Math.max(1e-3, s2.t - s1.t);
check(w1 > 1.2, 'Dedo quieto al tope: sigue girando', `${w1.toFixed(2)} rad/s`);
check(w2 >= w1 * 0.98, 'Mantenido a tope el giro no se frena (acelera un poco)', `${w1.toFixed(2)} → ${w2.toFixed(2)} rad/s`);
// el origen flotante ha seguido al dedo: con 30 px de vuelta ya para
await ev('pointermove', r.x - 160 + 85, r.y); await new Promise((q) => setTimeout(q, 250));
const e0 = await dir(); await new Promise((q) => setTimeout(q, 500)); const e1 = await dir();
check(Math.abs(e1 - e0) < 0.05, 'Volviendo el dedo hacia el centro el giro para al momento', `${Math.abs(e1 - e0).toFixed(3)} rad en 0,5 s`);
// hacia el otro lado, sin tener que cruzar toda la pantalla
await ev('pointermove', r.x - 160 + 85 + 90, r.y); await new Promise((q) => setTimeout(q, 250));
const f0 = await dir(); await new Promise((q) => setTimeout(q, 600)); const f1 = await dir();
check(Math.sign(f1 - f0) === -Math.sign(d1 - d0) && Math.abs(f1 - f0) > 0.4, 'Al otro lado el giro se invierte sin llevar el dedo al borde', `${(f1 - f0).toFixed(2)} rad`);
await ev('pointerup', r.x - 160 + 85 + 90, r.y);
// una vuelta completa sin levantar el dedo
await ev('pointerdown', r.x, r.y);
for (let i = 1; i <= 8; i++) { await ev('pointermove', r.x - i * 20, r.y); await new Promise((q) => setTimeout(q, 16)); }
const g0 = await dir(); let t = 0; while (Math.abs((await dir()) - g0) < Math.PI * 2 && t < 80) { await new Promise((q) => setTimeout(q, 100)); t++; }
check(t < 80, 'Vuelta completa de 360° con el dedo quieto', `${(t / 10).toFixed(1)} s`);
await ev('pointerup', r.x - 160, r.y);
check(errors.length === 0, 'Sin errores JS', errors.slice(0, 2).join(' | '));
console.log(`\n${ok} correctas, ${bad} fallidas`);
await browser.close();
process.exit(bad ? 1 : 0);
