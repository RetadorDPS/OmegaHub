/* Fase 1 · E1 (corrección): morir o ganar en el COOPERATIVO no puede borrar
   ni modificar la ranura individual activa (antes clearRun() /
   markDeathInSave() actuaban sobre ella).
   Uso: node tools/test-coop-slots.mjs   (servidor en :8010) */
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.setViewport({ width: 900, height: 420 });
await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('mazerunner.')) localStorage.removeItem(k); });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Solo'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 30000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.saveNow(); });
let ok = 0, bad = 0;
const check = (c, m, d = '') => { console.log(`${c ? '✅' : '❌'} ${m} ${d}`); c ? ok++ : bad++; };
const slot = () => page.evaluate(async () => { const S = await import('/src/save.js'); const n = S.getActiveSlot(); return { n, raw: localStorage.getItem('mazerunner.slot.' + n) }; });
const s0 = await slot();
check(!!s0.raw, 'Hay una partida individual guardada en la ranura activa', `ranura ${s0.n}`);
// misma sesión, ahora como partida cooperativa (lo que hace startRun({coop}))
const r1 = await page.evaluate(() => { const g = window.__maze.game; g._coopRun = true; g.revivesLeft = 1; g.player.health = 0; g.die(); return g.state; });
const s1 = await slot();
check(r1 === 'dead' && s1.raw === s0.raw, 'Morir en cooperativo (con resurrección) no modifica la ranura individual');
await page.evaluate(() => { const g = window.__maze.game; g.revive(); });
await page.evaluate(() => { const g = window.__maze.game; g.revivesLeft = 0; g.die(); });
const s2 = await slot();
check(s2.raw === s0.raw, 'Morir en cooperativo sin resurrecciones no borra la ranura individual');
await page.evaluate(() => { const g = window.__maze.game; g.state = 'play'; g.win(); });
const s3 = await slot();
check(s3.raw === s0.raw, 'Ganar en cooperativo no borra la ranura individual');
// y en una partida individual se mantiene el comportamiento de siempre
await page.evaluate(() => { const g = window.__maze.game; g._coopRun = false; g.state = 'play'; g.revivesLeft = 0; g.die(); });
const s4 = await slot();
check(!s4.raw, 'En una partida individual, morir sin resurrecciones sigue cerrando la ranura (como antes)');
check(errors.length === 0, 'Sin errores JS', errors.slice(0, 2).join(' | '));
console.log(`\n${ok} correctas, ${bad} fallidas`);
await browser.close();
process.exit(bad ? 1 : 0);
