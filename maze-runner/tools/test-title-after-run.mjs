/* f7c4 · Muros y suelo que desaparecían en la cinemática del menú.

   Causa: al volver de una partida al menú, la oclusión conservaba la
   visibilidad calculada en la partida (otro laberinto). Las ruinas que la
   cinemática cargaba después se registraban con esa visibilidad ajena y casi
   todas quedaban en la capa oculta: arcos, cascotes y plantas flotando sin
   muros ni suelo.

   Esta prueba recorre el caso real: título → partida (unos segundos, con la
   oclusión activa) → menú, y en cada plano de la cinemática comprueba que
   TODAS las mallas de muro/suelo (Región 1 y ruinas cargadas) están en la
   capa que se dibuja, que la oclusión está apagada y que la vegetación de
   los muros no está recortada. Repite la comprobación en un título recién
   abierto y tras una segunda partida.

   Uso: servidor en :8010 y  node tools/test-title-after-run.mjs [url] */
import puppeteer from 'puppeteer-core';

const URL = process.argv[2] || 'http://127.0.0.1:8010/index.html';
const SHOTS = process.env.SHOTS || '';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.setViewport({ width: 844, height: 390 });
await page.goto(URL + '?rodaje=1&t=' + Date.now(), { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze?.game?.attract?.cine, { timeout: 120000 });

let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALLO') + ' ' + m); if (!c) fails++; };

async function run() {
  await page.evaluate(() => window.__maze.game.startRun({ name: 'T', sound: false }));
  await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 120000 });
  await page.evaluate(() => window.__maze.game.skipIntro?.(true));
  await new Promise((r) => setTimeout(r, 7000));
  const occ = await page.evaluate(() => { const R = window.__maze.game.renderer; let hid = 0; R.floorGroups[0]?.traverse((o) => { if (o.isMesh && !(o.layers.mask & 1)) hid++; }); return { on: !!R._visOn, hid }; });
  ok(occ.on, `partida: la oclusión trabaja (${occ.hid} bloques ocultos)`);
  await page.evaluate(() => window.__maze.game.quit());
  await page.waitForFunction(() => window.__maze?.game?.attract?.cine, { timeout: 120000 });
}

async function checkShots(label) {
  const shots = await page.evaluate(() => window.__maze.game.attract.cine.shots.map((s) => [s.name, s.t0, s.dur]));
  for (const [name, t0, dur] of shots) {
    await page.evaluate((t) => { window.__maze.game.attract.t = t; }, t0 + dur * 0.5);
    await new Promise((r) => setTimeout(r, 2200));
    const st = await page.evaluate(() => {
      const g = window.__maze.game, R = g.renderer, S = R.stream;
      const count = (root) => { let a = 0, b = 0; root?.traverse((o) => { if (o.isMesh) { if (o.layers.mask & 1) a++; else b++; } }); return [a, b]; };
      const [r1On, r1Off] = count(R.floorGroups[0]);
      const [stOn, stOff] = count(S?.roots[0]);
      let floraOff = 0; for (const [, c] of R.wallFlora?.chunks || []) if (!c.visible) floraOff++;
      return { shot: g.attract.cineShot, r1On, r1Off, stOn, stOff, loaded: S?.loaded.size || 0, visOn: !!R._visOn, floraOff, root: !!S?.roots[0].visible };
    });
    ok(st.r1Off === 0 && st.stOff === 0 && !st.visOn && st.floraOff === 0 && st.root,
      `${label} · ${name}: R1 ${st.r1On} visibles/${st.r1Off} ocultas · ruinas ${st.stOn}/${st.stOff} (${st.loaded} bloques) · oclusión ${st.visOn ? 'ENCENDIDA' : 'apagada'} · flora recortada ${st.floraOff}`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/titulo_${label}_${name}.png` });
  }
}

await checkShots('nuevo');
await run();
await checkShots('tras-partida');
await run();
await checkShots('tras-2-partidas');
ok(errors.length === 0, 'sin errores de JavaScript' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await browser.close();
console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK');
process.exit(fails ? 1 : 0);
