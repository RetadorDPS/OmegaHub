/* =============================================================
   Misión 6C (E3, §31) — Prueba larga del ecosistema: un día y una noche
   completos en las 4 dificultades, con game.update(1/20) en bucle y SIN
   dibujar (como test-experiencia). El corredor recorre varios sectores de
   la expansión (se le coloca en un sitio libre de cada uno) sin pelear.

   Comprueba, por dificultad:
     · sin excepciones en update ni errores de página;
     · pasa la noche y cambia el día (la simulación lejana corre);
     · el ecosistema actúa (cazas, director) y no se desborda (cadáveres,
       rastros);
     · ninguna especie desaparece de un sector donde estaba (sin
       exterminio: §8, §25);
     · coste medio de un update completo (SwiftShader, sin dibujar).

   Uso: node tools/test-ecolargo.mjs [puerto]   (servidor en :8010)
   Distingue: prueba automática en el navegador de escritorio, no un móvil.
   ============================================================= */
import puppeteer from 'puppeteer-core';

const PORT = +(process.argv[2] || 8010);
const SECS = +(process.env.SECS || 820);        // día (10 min) + noche (3 min) + margen
const DIFFS = (process.env.DIFFS || 'facil,normal,dificil,pesadilla').split(',');
let fails = 0, passes = 0;
const ok = (c, m, d = '') => { console.log(`${c ? '✅' : '❌'} ${m}${d ? ' — ' + d : ''}`); c ? passes++ : fails++; };

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) errors.push('console: ' + m.text()); });
await page.setViewport({ width: 800, height: 450 });
await page.goto(`http://localhost:${PORT}/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('mazerunner.')) localStorage.removeItem(k); });

const all = {};
for (const diff of DIFFS) {
  const e0 = errors.length;
  const R = await page.evaluate(async (diff, SECS) => {
    const { game: g } = window.__maze;
    const S = await import('/src/save.js');
    S.setActiveSlot(1); S.clearRun();
    if (g.state !== 'menu') g.state = 'menu';
    await g.startRun({ name: 'Largo', seedMode: 'manual', seed: 6060, difficulty: diff, sound: false });
    g.skipIntro?.(true);
    const w = g.world, p = g.player, X = g.wx;
    g.graceTime = -1;
    // sectores de la expansión en la planta 0, de biomas distintos, con especies
    const secs = [], seenB = new Set();
    for (const s of w.sectors) {
      if (s.floor !== 0) continue;
      const n = w.pop.allSpawns().filter((q) => q.sid === s.id).length;
      const b = s.def?.biome || '';
      if (n < 4 || seenB.has(b)) continue;
      seenB.add(b); secs.push(s);
      if (secs.length >= 6) break;
    }
    const freeIn = (s) => {
      for (let k = 0; k < 400; k++) {
        const x = s.rect.x0 + 2 + Math.random() * (s.rect.w - 4), y = s.rect.y0 + 2 + Math.random() * (s.rect.h - 4);
        if (!w.circleBlocked(0, x, y, 0.8) && !X.refugeAt?.(0, x, y, 2)) return { x, y };
      }
      return null;
    };
    const pairs = () => {
      const m = {};
      for (const c of g.grievers) if (c.spec && c.sid != null && !c.dead && !c.guardian) { const k = `${c.sid}|${c.spec}`; m[k] = (m[k] || 0) + 1; }
      return m;
    };
    const before = pairs();
    const out = { diff: g.difficulty, secs: secs.length, err: [], nights: 0, days0: g.dayCount || 0, maxCarc: 0, maxSigns: 0, ms: 0 };
    const DT = 1 / 20, steps = Math.round(SECS / DT), hop = Math.round(steps / Math.max(1, secs.length));
    let wasNight = !!g.isNight, si = 0, tUpd = 0, nUpd = 0;
    for (let i = 0; i < steps; i++) {
      if (i % hop === 0 && secs[si]) { const q = freeIn(secs[si++]); if (q) { p.floor = 0; p.x = q.x; p.y = q.y; p.vx = p.vy = 0; } }
      // pasea un poco (sin pelear): un paso lento en la dirección en que mira, y gira al chocar
      const nx = p.x + Math.cos(p.dir || 0) * 1.4 * DT, ny = p.y + Math.sin(p.dir || 0) * 1.4 * DT;
      if (!w.circleBlocked(p.floor, nx, ny, 0.35)) { p.x = nx; p.y = ny; } else p.dir = (p.dir || 0) + 1.7;
      p.health = p.maxHealth; p.stamina = p.maxStamina ?? p.stamina;
      const t0 = performance.now();
      try { g.update(DT); } catch (e) { out.err.push(e.message); if (out.err.length > 5) break; }
      tUpd += performance.now() - t0; nUpd++;
      if (g.state !== 'play') { g.state = 'play'; if (g.input) g.input.enabled = true; p.health = p.maxHealth; out.revived = (out.revived || 0) + 1; }
      if (!!g.isNight && !wasNight) out.nights++;
      wasNight = !!g.isNight;
      if (i % 40 === 0) { out.maxCarc = Math.max(out.maxCarc, g.eco?.carcasses.length || 0); out.maxSigns = Math.max(out.maxSigns, g.eco?.signs.length || 0); }
    }
    out.ms = +(tUpd / Math.max(1, nUpd)).toFixed(2);
    out.days = (g.dayCount || 0) - out.days0;
    const after = pairs();
    out.lost = Object.keys(before).filter((k) => !after[k]);
    out.eco = { hunts: g.eco?.metrics.hunts || 0, kills: Object.values(g.eco?.metrics.kills || {}).reduce((a, b) => a + b, 0), offscreen: g.eco?.metrics.offscreen || 0, scav: g.eco?.metrics.scav || 0, conflicts: g.eco?.metrics.conflicts || 0 };
    out.dir = { total: g.encounters?.metrics.total || 0, skipped: g.encounters?.metrics.skipped || 0, events: g.encounters?.metrics.events || {} };
    out.pairs = Object.keys(before).length;
    return out;
  }, diff, SECS);
  R.pageErr = errors.slice(e0, e0 + 3);
  all[diff] = R;
  console.log(`· ${diff}: ${JSON.stringify(R)}`);
  ok(!R.err.length && !R.pageErr.length, `[${diff}] ${SECS} s de juego sin excepciones ni errores de página`, [...R.err, ...R.pageErr].join(' | '));
  ok(R.nights >= 1 && R.days >= 1, `[${diff}] pasa la noche y cambia el día (${R.nights} noche, ${R.days} día)`);
  ok(R.eco.hunts + R.eco.offscreen >= 1 && R.dir.total + R.eco.hunts >= 1, `[${diff}] el ecosistema actúa: ${R.eco.hunts} cazas cerca, ${R.eco.offscreen} lejos, ${R.dir.total} encuentros del director`);
  ok(R.maxCarc <= 30 && R.maxSigns <= 200, `[${diff}] sin desbordes: máximo ${R.maxCarc} cadáveres y ${R.maxSigns} rastros a la vez`);
  ok(!R.lost.length, `[${diff}] ninguna especie desaparece de un sector (${R.pairs} parejas sector-especie)`, R.lost.slice(0, 6).join(', '));
  ok(R.ms < 25, `[${diff}] update medio ${R.ms} ms (SwiftShader, sin dibujar)`);
}
await browser.close();
console.log(`\n${passes}/${passes + fails} comprobaciones correctas`);
process.exit(fails ? 1 : 0);
