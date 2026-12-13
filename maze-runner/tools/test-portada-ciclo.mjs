/* f7c4 · Portada en vídeo (src/portada06.js, Arte 06) dentro del ciclo real
   menú → partida → menú → partida.

   Comprueba:
   - en el menú no se dibuja ningún mundo WebGL (0 llamadas a render) y el
     vídeo avanza (o, si el navegador no lo reproduce, queda el cartel);
   - al volver de una partida, su mundo se libera (releaseLevel): sin grupos
     de suelo, sin bloques de ruinas, sin flora ni vestido;
   - la partida siguiente vuelve a construir muros y suelo visibles;
   - «Desactivada» quita el vídeo y deja el cartel; «Completa» lo devuelve.

   Uso: servidor en :8010 y  node tools/test-portada-ciclo.mjs [url] */
import puppeteer from 'puppeteer-core';

const URL = process.argv[2] || 'http://127.0.0.1:8010/index.html';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.setViewport({ width: 844, height: 390 });
await page.goto(URL + '?t=' + Date.now(), { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze?.game?.attract, { timeout: 120000 });
await page.evaluate(() => {
  const R = window.__maze.game.renderer, r = R.renderer, orig = r.render.bind(r);
  window.__draws = 0; r.render = (...a) => { window.__draws++; return orig(...a); };
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALLO') + ' ' + m); if (!c) fails++; };

async function menu(label) {
  await page.evaluate(() => { window.__draws = 0; });
  const v0 = await page.evaluate(() => document.querySelector('#portada06 video')?.currentTime ?? -1);
  await sleep(2500);
  const st = await page.evaluate(() => {
    const g = window.__maze.game, R = g.renderer, S = R.stream;
    const v = document.querySelector('#portada06 video');
    return { draws: window.__draws, layer: !!document.getElementById('portada06'), poster: !!document.querySelector('#portada06 img'),
      t: v?.currentTime ?? -1, err: v?.error?.code ?? null, live: !!g.attract?.camp, built: !!R._builtWorld,
      groups: R.floorGroups.filter(Boolean).length, loaded: S?.loaded?.size || 0, flora: !!R.wallFlora, dress: !!R.bioDress };
  });
  ok(st.layer && st.poster && !st.live, `${label}: portada en vídeo con cartel (sin rodaje en vivo)`);
  ok(st.draws === 0, `${label}: 0 fotogramas WebGL en 2,5 s de menú (${st.draws})`);
  ok(st.t > v0 && st.t > 0, `${label}: el vídeo avanza (${v0.toFixed(2)} → ${st.t.toFixed(2)} s${st.err ? ', error ' + st.err : ''})`);
  ok(!st.built && st.groups === 0 && st.loaded === 0 && !st.flora && !st.dress,
    `${label}: sin mundo en memoria (grupos ${st.groups}, bloques ${st.loaded}, flora ${st.flora}, vestido ${st.dress})`);
}

async function run(label) {
  await page.evaluate(() => window.__maze.game.startRun({ name: 'T', sound: false }));
  await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 120000 });
  await page.evaluate(() => window.__maze.game.skipIntro?.(true));
  await sleep(6000);
  const st = await page.evaluate(() => {
    const R = window.__maze.game.renderer; let on = 0;
    R.floorGroups[0]?.traverse((o) => { if (o.isMesh && (o.layers.mask & 1)) on++; });
    return { on, video: !!document.querySelector('#portada06 video'), layer: !!document.getElementById('portada06'), draws: window.__draws };
  });
  ok(st.on > 50 && !st.layer && st.draws > 5, `${label}: partida con muros y suelo (${st.on} mallas visibles, ${st.draws} fotogramas) y sin portada`);
  await page.evaluate(() => window.__maze.game.quit());
  await page.waitForFunction(() => window.__maze?.game?.attract, { timeout: 60000 });
}

await menu('nuevo');
await run('partida 1');
await menu('tras partida 1');
await run('partida 2');
await menu('tras partida 2');

await page.evaluate(() => window.__maze.game.applySettings({ sound: false, cine: 'off' }));
await sleep(500);
const off = await page.evaluate(() => ({ video: !!document.querySelector('#portada06 video'), poster: !!document.querySelector('#portada06 img') }));
ok(!off.video && off.poster, `Desactivada: sin vídeo, con cartel (${JSON.stringify(off)})`);
await page.evaluate(() => window.__maze.game.applySettings({ sound: false, cine: 'full' }));
await sleep(1500);
const on = await page.evaluate(() => document.querySelector('#portada06 video')?.currentTime ?? -1);
ok(on > 0, `Completa: el vídeo vuelve (${on.toFixed(2)} s)`);

ok(errors.length === 0, 'sin errores de JavaScript' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await browser.close();
console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK');
process.exit(fails ? 1 : 0);
