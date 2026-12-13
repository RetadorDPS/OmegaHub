/* f7c4 · Vegetación y arcos flotando en las Ruinas Exteriores.

   La flora de los muros y el vestido del bioma (árboles, columnas, arcos…)
   se construyen a un bloque por fotograma; los muros y el suelo de las Ruinas
   llegan con la carga dinámica, con presupuesto. Antes, tras un salto (corte
   de plano, teletransporte, escotilla) la vegetación aparecía antes que los
   muros y flotaba en el aire.

   La prueba salta tres veces a zonas lejanas de las Ruinas y, durante 6,5 s
   tras cada salto (con la carga de bloques retrasada 2,5 s, como en un móvil cargado), cada 80 ms cuenta los bloques de flora/vestido VISIBLES
   cuyo suelo y muros aún no están construidos (tiene que ser 0). Al final
   comprueba que la vegetación sí aparece cuando llegan los muros.

   Uso: servidor en :8010 y  node tools/test-stream-gate.mjs [url] */
import puppeteer from 'puppeteer-core';

const URL = process.argv[2] || 'http://127.0.0.1:8010/index.html';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.setViewport({ width: 844, height: 390 });
await page.goto(URL + '?rodaje=1&t=' + Date.now(), { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze?.game?.renderer, { timeout: 120000 });
await page.evaluate(() => window.__maze.game.startRun({ name: 'T', sound: false }));
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 120000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro?.(true); g._devGod = true; });
await new Promise((r) => setTimeout(r, 4000));

let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALLO') + ' ' + m); if (!c) fails++; };

const targets = await page.evaluate(async () => {
  const { T } = await import('/src/world.js');
  const w = window.__maze.game.world, g = w.grid[0], R1 = w.r1;
  const out = [];
  for (const [fx, fy] of [[0.85, 0.2], [0.3, 0.88], [0.8, 0.8]]) {
    let best = null, bd = 1e9;
    const tx = fx * w.W, ty = fy * w.H;
    for (let y = 2; y < w.H - 2; y += 1) for (let x = 2; x < w.W - 2; x += 1) {
      if (x < R1.x1 && y < R1.y1) continue;
      if (g[y * w.W + x] !== T.FLOOR) continue;
      const d = Math.hypot(x - tx, y - ty);
      if (d < bd) { bd = d; best = [x + 0.5, y + 0.5]; }
    }
    if (best) out.push(best);
  }
  return out;
});
ok(targets.length === 3, `destinos en las Ruinas: ${JSON.stringify(targets)}`);

for (const [x, y] of targets) {
  // la carga de bloques se retrasa 2,5 s (como en un móvil cargado): la
  // vegetación y el vestido del bioma NO pueden adelantarse a los muros
  await page.evaluate((x, y) => {
    const g = window.__maze.game, p = g.player, S = g.renderer.stream;
    S._buildReal = S._buildReal || S._build;
    S._build = () => {};
    setTimeout(() => { S._build = S._buildReal; }, 2500);
    p.x = x; p.y = y; p.floor = 0;
  }, x, y);
  let worst = 0, samples = 0, flora = 0, gated = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < 6500) {
    const st = await page.evaluate(async () => {
      const { BIO_CHUNK } = await import('/src/biomeworld.js');
      const R = window.__maze.game.renderer, S0 = R.stream, fl = R.wallFlora, bd = R.bioDress;
      // misma regla que SectorStream.rectReady (también para medir la versión anterior)
      const keys = new Set(S0.cells.map((c) => c.key));
      const S = { rectReady: (f, x0, y0, x1, y1) => { for (let cy = Math.floor(y0 / 48); cy <= Math.floor((y1 - 0.001) / 48); cy++) for (let cx = Math.floor(x0 / 48); cx <= Math.floor((x1 - 0.001) / 48); cx++) { const k = `${f}:${cx}:${cy}`; if (keys.has(k) && !S0.loaded.has(k)) return false; } return true; }, stats: S0.stats, queue: S0.queue };
      let bad = 0, vis = 0;
      if (fl) for (const [key, gg] of fl.chunks) { if (!gg.visible) continue; vis++; const ix = key % fl.nx, iy = Math.floor(key / fl.nx), C = fl.chunkSize; if (!S.rectReady(0, ix * C, iy * C, (ix + 1) * C, (iy + 1) * C)) bad++; }
      if (bd) for (const [, ch] of bd.chunks) { if (ch.f !== 0 || !ch.g.visible) continue; vis++; const C = BIO_CHUNK; if (!S.rectReady(0, ch.ix * C, ch.iy * C, (ch.ix + 1) * C, (ch.iy + 1) * C)) bad++; }
      return { bad, vis, gated: S.stats.gated || 0, queue: S.queue.length };
    });
    worst = Math.max(worst, st.bad); samples++; flora = st.vis; gated = Math.max(gated, st.gated);
    await new Promise((r) => setTimeout(r, 80));
  }
  ok(worst === 0, `salto a (${x | 0}, ${y | 0}): ${samples} muestras · bloques visibles sin muros/suelo: máx ${worst} · retenidos a la espera: máx ${gated}`);
  ok(flora > 0, `  … y la vegetación aparece al llegar los muros (${flora} bloques visibles)`);
}
ok(errors.length === 0, 'sin errores de JavaScript' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await browser.close();
console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK');
process.exit(fails ? 1 : 0);
