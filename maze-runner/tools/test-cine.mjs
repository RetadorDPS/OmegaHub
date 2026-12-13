/* M4.2: prueba independiente de la cinemática del menú.
   No usa safePoint (la validación interna de cinematic.js): recorre el bucle
   COMPLETO interpolado a 60 muestras/s, en 6 rodajes distintos (los planos
   tienen ángulos aleatorios) y en los modos completo y reducido, y comprueba:
     1) rejilla: ninguna celda de muro/puerta cerrada a menos de 0,35 u (el
        plano cercano de la cámara) por debajo de su altura real;
     2) rayos entre muestras consecutivas contra la geometría de colisión real
        del renderizador (muros, puertas, Acantilado, chozas…);
     3) seis rayos de 0,35 u alrededor de la cámara cada 0,1 s;
     4) en cada cambio de plano la pantalla está en negro (fundido ≥ 0,95);
     5) la cámara que dibuja el renderizador coincide con la trayectoria.
   Uso: servidor en :8010 y  node tools/test-cine.mjs */
import puppeteer from 'puppeteer-core';

const URL = process.env.URL || 'http://127.0.0.1:8010/index.html';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('error de página:', e.message));
await page.setViewport({ width: 844, height: 390 });
await page.goto(URL + '?rodaje=1&t=' + Date.now(), { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze?.game?.attract?.cine, { timeout: 90000 });

const res = await page.evaluate(async () => {
  const C = await import('/src/cinematic.js');
  const W = await import('/src/world.js');
  const g = window.__maze.game, R = g.renderer, a = g.attract, w = a.world;
  const seg = (ax, ay, az, bx, by, bz) => R._segBlocked(0, ax, ay, az, bx, by, bz);
  const NEAR = 0.35;
  const out = { runs: [], fails: [] };
  const gridHit = (x, y, z) => {
    const grid = w.grid[0], H = w.wallH[0];
    for (let cz = Math.floor(z - NEAR); cz <= Math.floor(z + NEAR); cz++) for (let cx = Math.floor(x - NEAR); cx <= Math.floor(x + NEAR); cx++) {
      if (cx < 0 || cz < 0 || cx >= w.W || cz >= w.H) return 'fuera del mundo';
      const i = cz * w.W + cx, t = grid[i];
      if (t !== W.T.WALL && t !== W.T.DOOR) continue;
      if (y > (H[i] || 54) / 16) continue;
      if (t === W.T.DOOR && !w.doorBlocksCircle(0, cx, cz, x, z, NEAR)) continue;
      const nx = Math.max(cx, Math.min(x, cx + 1)), nz = Math.max(cz, Math.min(z, cz + 1));
      if ((x - nx) ** 2 + (z - nz) ** 2 < NEAR * NEAR) return `celda ${cx},${cz}`;
    }
    if (y < 0.3) return 'bajo el suelo';
    return null;
  };
  const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (const mode of ['full', 'reduced']) {
    for (let run = 0; run < 3; run++) {
      const cine = C.buildShots(w, seg, mode);
      let samples = 0, rays = 0, minY = 1e9, prev = null, prevShot = null, cutsOk = 0, cuts = 0;
      for (let t = 0; t < cine.total; t += 1 / 60) {
        const s = C.shotAt(cine, t);
        if (!s) continue;
        samples++;
        const [x, y, z] = s.p;
        minY = Math.min(minY, y);
        const gh = gridHit(x, y, z);
        if (gh) out.fails.push({ mode, run, t: +t.toFixed(2), shot: s.shot.name, why: 'rejilla: ' + gh });
        if (prev && prevShot === s.shot.name && seg(prev[0], prev[1], prev[2], x, y, z)) out.fails.push({ mode, run, t: +t.toFixed(2), shot: s.shot.name, why: 'rayo entre muestras' });
        if (prevShot && prevShot !== s.shot.name) { cuts++; if (s.fade >= 0.95) cutsOk++; else out.fails.push({ mode, run, t: +t.toFixed(2), shot: s.shot.name, why: 'corte sin fundido ' + s.fade.toFixed(2) }); }
        if (samples % 6 === 0) for (const d of dirs) { rays++; if (seg(x, y, z, x + d[0] * NEAR, y + d[1] * NEAR, z + d[2] * NEAR)) { out.fails.push({ mode, run, t: +t.toFixed(2), shot: s.shot.name, why: 'algo a menos de 0,35 u' }); break; } }
        prev = s.p; prevShot = s.shot.name;
      }
      out.runs.push({ mode, run, shots: cine.shots.map((s) => `${s.name} ${s.dur.toFixed(1)}s`).join(', '), total: +cine.total.toFixed(1), samples, rays, cuts, cutsOk, minY: +minY.toFixed(2), report: cine.report.filter((r) => r.cutAt != null || r.dropped).map((r) => `${r.name}: ${r.dropped ? 'descartado' : 'recortado a ' + r.cutAt}`) });
    }
  }
  // 5) lo que dibuja el renderizador es la trayectoria validada
  R.cineMode = 'full';
  let maxErr = 0;
  for (let i = 0; i < 12; i++) {
    const t = Math.random() * (a.cine.total - 1);
    a.t = t;
    R._dt = 0.016;
    R.renderAttract(a);
    const s = C.shotAt(a.cine, a.t), p = R.camera.position;
    maxErr = Math.max(maxErr, Math.hypot(p.x - s.p[0], p.y - s.p[1], p.z - s.p[2]));
  }
  out.renderErr = maxErr;
  out.fails = out.fails.slice(0, 30);
  return out;
});
let fail = 0;
for (const r of res.runs) console.log(`  ${r.mode.padEnd(7)} rodaje ${r.run + 1}: ${r.samples} muestras, ${r.rays} rayos, ${r.cutsOk}/${r.cuts} cortes en negro, altura mínima ${r.minY} u · ${r.total} s · ${r.shots}${r.report.length ? ' · ' + r.report.join('; ') : ''}`);
console.log(`  cámara del renderizador vs trayectoria: error máximo ${res.renderErr.toExponential(2)} u`);
if (res.fails.length) { fail = res.fails.length; console.log('  FALLOS:'); for (const f of res.fails) console.log('   ', JSON.stringify(f)); }
if (res.renderErr > 1e-3) fail++;
console.log(fail ? `\n✗ ${fail} fallos` : '\n✓ Ninguna muestra atraviesa geometría ni se acerca a menos de 0,35 u; todos los cortes en negro');
await browser.close();
process.exit(fail ? 1 : 0);
