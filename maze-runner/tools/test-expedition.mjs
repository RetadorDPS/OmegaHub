/* Misión 3 — expedición completa en el juego real (13 pasos):
   1 aparecer en el Área · 2 calma · 3 preparación · 4 salida · 5 entrada al
   laberinto · 6 exploración · 7 sucesos · 8 percepción de una criatura ·
   9 transición musical · 10 encuentro · 11 combate · 12 vuelta a la calma ·
   13 regreso al Área.

   El jugador camina de verdad por rutas de la navegación del juego (con el
   bucle en marcha a tiempo real); el director, la música, la IA y el render
   son los de la partida. Para que la prueba sea reproducible, el arnés:
   - coloca una criatura del juego (ya existente) al fondo de un pasillo,
   - sube la vida del jugador para que el encuentro no acabe en derrota,
   - deja a la criatura con 1 PV tras unos golpes para cerrar el combate.
   Nada de eso cambia el código del juego. Requiere servidor en :8010.
   Uso: node tools/test-expedition.mjs */
import puppeteer from 'puppeteer-core';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const t = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (!ok) fails++; };

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('CONSOLE: ' + m.text()); });
await page.setViewport({ width: 900, height: 420 });
const BASE = process.env.BASE || "http://localhost:8010/";
await page.goto(`${BASE}index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Expedicion');
await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
await page.evaluate(() => window.__maze.game.skipIntro(true));

// registro de lo que pasa + utilidades de paseo
await page.evaluate(async () => {
  const W = await import('/src/world.js');
  const g = window.__maze.game, w = g.world;
  window.__W = W;
  const L = window.__log = { music: [], trans: [], ev: {}, frames: 0, ft: 0, worst: 0 };
  g.events.on('music.state', (e) => L.music.push(e.state));
  g.events.on('director.transition', (e) => L.trans.push(e.kind));
  for (const k of ['world.discovery', 'player.return', 'combat.hit', 'combat.kill', 'zone.enter', 'creature.state'])
    g.events.on(k, () => { L.ev[k] = (L.ev[k] || 0) + 1; });
  let last = performance.now();
  const tick = () => { const n = performance.now(); const d = n - last; last = n; L.frames++; L.ft += d; L.worst = Math.max(L.worst, d); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  window.__fps = () => { const f = L.frames / (L.ft / 1000); L.frames = 0; L.ft = 0; const wst = L.worst; L.worst = 0; return { fps: +f.toFixed(1), worstMs: Math.round(wst) }; };
  // camina por la ruta de la navegación a `speed` u/s, a tiempo real
  window.__walk = (tx, ty, speed = 7) => new Promise((res0) => {
    const p = g.player;
    const path = g.nav.find(p.floor, p.x, p.y, tx, ty, { force: true });
    if (!path) return res0(false);
    // La ruta de la navegación no esquiva los obstáculos bajos de parkour
    // (un humano los salta; el parkour tiene su propia prueba, test-parkour):
    // durante el paseo el jugador no choca con esa capa. Se restaura al final.
    const pk = g.world.pk, pkBlocked = pk && pk.blocked;
    if (pk) pk.blocked = function (f, x, y, r, c) { return c && c.who === 'player' ? false : pkBlocked.call(this, f, x, y, r, c); };
    const res = (v) => { if (pk) pk.blocked = pkBlocked; res0(v); };
    let i = 0, prev = performance.now(), best = Infinity, stuck = 0;
    const t0 = performance.now();
    const step = () => {
      if (g.state !== 'play') { window.__walkEnd = 'estado ' + g.state; return res(false); }
      if (performance.now() - t0 > 120000) { window.__walkEnd = `tiempo agotado en (${p.x.toFixed(1)}, ${p.y.toFixed(1)}), punto ${i}/${path.length}`; return res(false); }   // nunca colgar la prueba
      const now = performance.now(), dt = Math.min(0.05, (now - prev) / 1000); prev = now;
      const q = path[i];
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
      // si algo más lo frena (el canto de un puesto del Área que la ruta
      // recta roza), el arnés lo pone en el siguiente punto y lo cuenta
      if (d < best - 0.05) { best = d; stuck = 0; }
      else if (++stuck > 30) {
        stuck = 0;
        // diagnóstico de atascos: dónde estaba, a dónde iba y en qué estado
        (window.__walkDbg || (window.__walkDbg = [])).length < 6 && window.__walkDbg.push({ at: [+p.x.toFixed(2), +p.y.toFixed(2)], q: [+q.x.toFixed(2), +q.y.toFixed(2)], z: +(p.z || 0).toFixed(2), rest: !!p.resting, pk: p.pk?.state || p.move || null, dodge: !!p.dodge, atk: !!p.atk, st: g.state, night: !!g.isNight });
        window.__walkJumps = (window.__walkJumps || 0) + 1;
        // La navegación de la Región 1 (y del Área, que está dentro) va por los
        // centros de las celdas lógicas, y uno coincide con la hoguera del Área:
        // las criaturas lo rodean deslizándose, pero el arnés, que pone al
        // jugador justo en el punto, se quedaba atrapado (fallo intermitente,
        // según dónde acabara el paso 12). Un punto dentro de algo sólido se salta.
        if (g.world.circleBlocked(p.floor, q.x, q.y, p.radius || 0.34)) { i++; best = Infinity; if (i >= path.length) return res(true); }
        else { p.x = q.x; p.y = q.y; }
      }
      if (d < 0.4) { i++; best = Infinity; if (i >= path.length) return res(true); }
      else { const s = Math.min(d, speed * dt); p.x += (dx / d) * s; p.y += (dy / d) * s; p.dir = Math.atan2(dy, dx); }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  // celda abierta de una región, a cierta distancia lógica de un punto
  const open = (lx, ly) => lx > 0 && ly > 0 && lx < w.lw - 1 && ly < w.lh - 1 && w.lgrid[0][ly * w.lw + lx] !== W.T.WALL && w.lgrid[0][ly * w.lw + lx] !== W.T.DOOR;
  const C = (l) => l * W.DIL + W.DIL / 2;
  window.__mazeCellNear = (x, y, minD, maxD) => {
    let best = null;
    for (let ly = 1; ly < w.lh - 1; ly++) for (let lx = 1; lx < w.lw - 1; lx++) {
      if (!open(lx, ly) || w.regionAt(0, C(lx), C(ly)) === 0) continue;
      const d = Math.hypot(C(lx) - x, C(ly) - y);
      if (d < minD || d > maxD) continue;
      const pl = g.nav.pathLen(0, x, y, C(lx), C(ly), 4000);
      if (!isFinite(pl)) continue;
      if (!best || pl < best.pl) best = { x: C(lx), y: C(ly), pl };
    }
    return best;
  };
  // pasillo recto con visión de punta a punta, fuera del Área
  window.__corridor = (n = 5) => {
    for (let ly = 2; ly < w.lh - 2; ly++) for (let lx = 2; lx < w.lw - n - 2; lx++) {
      let ok = true;
      for (let k = 0; k < n && ok; k++) ok = open(lx + k, ly) && w.regionAt(0, C(lx + k), C(ly)) !== 0;
      if (!ok) continue;
      const a = { x: C(lx), y: C(ly) }, b = { x: C(lx + n - 1), y: C(ly) };
      if (w.hasLineOfSight(0, a.x, a.y, b.x, b.y, 200)) return { a, b };
    }
    return null;
  };
  // ninguna criatura cerca del jugador al empezar (día)
  window.__quiet = () => { const p = g.player; for (const c of g.grievers) if (Math.hypot(c.x - p.x, c.y - p.y) < 60) { c.x += 200; c.y += 0; } };
});
const D = () => page.evaluate(() => { const g = window.__maze.game, d = g.director; return { phase: d.phase, music: d.mood.music, intensity: +d.intensity.toFixed(2), vig: +d.fx.vignette.toFixed(2), threatSpots: d.amb.threatSpots, duck: d.amb.duck, region: g.world.regionAt(g.player.floor, g.player.x, g.player.y), relief: +(Math.max(0, d.reliefUntil - performance.now() / 1000)).toFixed(1) }; });
const steps = [];
const mark = async (n, name) => { const f = await page.evaluate(() => window.__fps()); steps.push({ n, name, ...f }); return f; };

// 1 · aparecer en el Área
await wait(1500);
let d = await D();
t('1 aparecer en el Área', d.region === 0 && d.phase === 'refugio', JSON.stringify(d));
await mark(1, 'aparecer');

// 2 · calma
await wait(2500);
d = await D();
t('2 calma en el Área (sin viñeta, sin sonidos de amenaza falsos)', d.phase === 'refugio' && d.vig === 0 && d.threatSpots === 0 && ['camp', 'return'].includes(d.music), JSON.stringify(d));
await mark(2, 'calma');

// 3 · preparación: mochila y mapa (la partida se pausa y se reanuda)
const prep = await page.evaluate(async () => {
  const g = window.__maze.game, ui = window.__maze.ui, out = {};
  ui.openBag(); await new Promise((r) => setTimeout(r, 400)); out.bagState = g.state;
  ui.resumeFromOverlay(); await new Promise((r) => setTimeout(r, 300)); out.after = g.state;
  ui.openMap?.(); await new Promise((r) => setTimeout(r, 400)); out.map = g.state;
  ui.closeMap ? ui.closeMap() : ui.resumeFromOverlay(); await new Promise((r) => setTimeout(r, 300)); out.after2 = g.state;
  out.weapon = g.player.weapon;
  return out;
});
t('3 preparación (mochila y mapa abren y la partida se reanuda)', prep.after === 'play' && prep.after2 === 'play', JSON.stringify(prep));
await mark(3, 'preparación');

// 4 · salida del Área
const exitCell = await page.evaluate(() => { const p = window.__maze.game.player; window.__quiet(); return window.__mazeCellNear(p.x, p.y, 20, 400); });
const walked1 = await page.evaluate((c) => window.__walk(c.x, c.y), exitCell);
await wait(600);
d = await D();
let L = await page.evaluate(() => window.__log);
t('4 salida del Área (transición sale_area)', walked1 && L.trans.includes('sale_area'), `ruta ${exitCell?.pl} celdas · ${L.trans.join(',')}`);
await mark(4, 'salida');

// 5 · entrada al laberinto
t('5 entrada al laberinto (zona y música de exploración)', d.region !== 0 && ['exploracion', 'inquietud', 'alivio'].includes(d.phase) && /explore|discovery|danger|tension/.test(d.music), JSON.stringify(d));
await mark(5, 'entrada');

// 6 · exploración: 60-120 u más adentro
const deep = await page.evaluate(() => { const p = window.__maze.game.player; window.__quiet(); return window.__mazeCellNear(p.x, p.y, 60, 120); });
const stamp0 = await page.evaluate(() => window.__maze.game.renderer._vis?.stamp || 0);
const walked2 = await page.evaluate((c) => window.__walk(c.x, c.y), deep);
const stamp1 = await page.evaluate(() => window.__maze.game.renderer._vis?.stamp || 0);
const f6 = await mark(6, 'exploración');
t('6 exploración (camino real, la oclusión se recalcula al moverse)', walked2 && stamp1 > stamp0, `ruta ${deep?.pl} celdas · ${stamp1 - stamp0} recálculos · ${f6.fps} fps`);

// 7 · sucesos: el sector nuevo es un descubrimiento real del juego
L = await page.evaluate(() => window.__log);
t('7 sucesos (descubrimiento de sector → director y música)', (L.ev['world.discovery'] || 0) > 0 && L.trans.includes('descubrimiento'), `descubrimientos ${L.ev['world.discovery'] || 0} · música ${[...new Set(L.music)].join('→')}`);
await mark(7, 'sucesos');

// 8 · percepción: una criatura del juego al fondo de un pasillo recto
const enc = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, c = window.__corridor(5);
  if (!c) return null;
  // una criatura de cuerpo a cuerpo de la Región 1: el Escupidor guarda las
  // distancias y no se deja alcanzar a puñetazos (con la semilla del día podía tocar)
  // P-M4-7: la variante depende de la semilla del día. El Bruto (vista ×0,85)
  // y el Pálido ven menos de día que la longitud del pasillo (24 u), así que se
  // prefiere un Griever común y, en todo caso, se coloca dentro de su vista.
  const alive = g.grievers.filter((x) => !x.dead && !x.sid);
  const gv = alive.find((x) => x.variant === 'comun') || alive.find((x) => !['escupidor', 'palido'].includes(x.variant)) || alive[0] || g.grievers[0];
  g.isNight = false;
  for (const o of g.grievers) if (o !== gv) { o.dormant = true; }
  p.x = c.b.x; p.y = c.b.y; p.dir = Math.PI; p.health = 1e6; p.maxHealth = 1e6;
  const L0 = Math.hypot(c.a.x - c.b.x, c.a.y - c.b.y);
  const seeR = (gv.variant === 'palido' ? 13 : 26) * (gv.senseMul || 1);
  const k = Math.min(1, (0.8 * seeR) / L0);
  const sx = c.b.x + (c.a.x - c.b.x) * k, sy = c.b.y + (c.a.y - c.b.y) * k;
  gv.wake(sx, sy, gv.maxHp || 110); gv.floor = 0; gv.attackCd = 2.5;
  window.__gv = gv;
  return { d: Math.hypot(sx - c.b.x, sy - c.b.y), kind: gv.variant || gv.kind, seeR: +seeR.toFixed(1) };
});
let perceived = null;
for (let i = 0; i < 40 && !perceived; i++) { await wait(250); const s = await page.evaluate(() => window.__gv.state); if (s === 1 || s === 3 || s === 4) perceived = s; }
d = await D();
t('8 percepción de la criatura (alerta/persecución) y el director la nota', perceived != null && ['tension', 'persecucion', 'combate', 'huida'].includes(d.phase) && d.vig > 0, `${enc?.kind} a ${enc?.d?.toFixed(0)} u (vista ${enc?.seeR}) · estado ${perceived} · ${JSON.stringify(d)}`);
await mark(8, 'percepción');

// 9 · transición musical
for (let i = 0; i < 30; i++) { await wait(250); if ((await page.evaluate(() => window.__maze.game.director.phase)) !== 'tension') break; }
L = await page.evaluate(() => window.__log);
const tense = L.music.filter((m) => ['tension', 'chase', 'combat', 'flee', 'danger'].includes(m));
t('9 transición musical a tensión/persecución', tense.length > 0, [...new Set(L.music)].join('→'));
await mark(9, 'música');

// 10 · encuentro: la criatura llega
let met = false;
for (let i = 0; i < 60 && !met; i++) { await wait(250); met = await page.evaluate(() => { const g = window.__maze.game, gv = window.__gv; return Math.hypot(gv.x - g.player.x, gv.y - g.player.y) < 6; }); }
d = await D();
t('10 encuentro (la criatura alcanza al jugador; fase de combate)', met && ['combate', 'persecucion'].includes(d.phase), JSON.stringify(d));
await mark(10, 'encuentro');

// 11 · combate: golpes reales hasta abatirla
const fight = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, gv = window.__gv;
  const t0 = performance.now(); let hits0 = window.__log.ev['combat.hit'] || 0;
  while (!gv.dead && performance.now() - t0 < 15000) {
    p.dir = Math.atan2(gv.y - p.y, gv.x - p.x);
    // con la vida a 1 muchas criaturas huyen: como haría una persona, se la persigue
    // (antes el arnés solo giraba y el paso fallaba de vez en cuando)
    const dd = Math.hypot(gv.x - p.x, gv.y - p.y);
    if (dd > 1.7) {
      const s = Math.min(dd - 1.4, 0.8), nx = p.x + Math.cos(p.dir) * s, ny = p.y + Math.sin(p.dir) * s;
      if (!g.world.circleBlocked(p.floor, nx, ny, p.radius || 0.34)) { p.x = nx; p.y = ny; }
      else { p.x = gv.x - Math.cos(p.dir) * 1.4; p.y = gv.y - Math.sin(p.dir) * 1.4; }
    }
    g.input.press.attack = true;
    if ((window.__log.ev['combat.hit'] || 0) - hits0 >= 2 && gv.hp > 1) gv.hp = 1;   // arnés: abrevia el combate
    await new Promise((r) => setTimeout(r, 120));
  }
  return { dead: gv.dead, hits: (window.__log.ev['combat.hit'] || 0) - hits0, ms: Math.round(performance.now() - t0) };
});
await wait(800);
d = await D();
L = await page.evaluate(() => window.__log);
t('11 combate (golpes reales, criatura abatida, música de combate)', fight.dead && fight.hits > 0 && L.music.includes('combat'), JSON.stringify(fight));
await mark(11, 'combate');

// 12 · vuelta a la calma: alivio garantizado ≥ 25 s, sin tensión añadida
const reliefStart = await D();
t('12a alivio tras el pico (transición "escapa", sin sonidos de amenaza falsos)', reliefStart.phase === 'alivio' && reliefStart.threatSpots === 0 && L.trans.includes('escapa'), JSON.stringify(reliefStart));
const samples = [];
for (let i = 0; i < 22; i++) { await wait(1000); samples.push((await D()).phase); }
t('12b el alivio dura al menos 20 s', samples.slice(0, 20).every((s) => s === 'alivio'), samples.join(','));
for (let i = 0; i < 12; i++) { await wait(1000); if ((await D()).phase !== 'alivio') break; }
d = await D();
t('12c y después vuelve la exploración normal', d.phase !== 'alivio' && d.vig < 0.15, JSON.stringify(d));
await mark(12, 'calma');

// 13 · regreso al Área
const home = await page.evaluate(() => { const g = window.__maze.game; return { x: g.camp.fire.x + 6, y: g.camp.fire.y + 6 }; });
const walked3 = await page.evaluate((c) => window.__walk(c.x, c.y, 12), home);
await wait(800);
d = await D();
L = await page.evaluate(() => window.__log);
t('13 regreso al Área (vuelve_area, música de regreso, refugio)', walked3 && L.trans.includes('vuelve_area') && (L.ev['player.return'] || 0) > 0 && d.phase === 'refugio' && ['return', 'camp'].includes(d.music), `${JSON.stringify(d)} · atascos salvados por el arnés ${await page.evaluate(() => window.__walkJumps || 0)}${walked3 ? '' : ' · paseo: ' + await page.evaluate(() => window.__walkEnd) + ' · ' + JSON.stringify(await page.evaluate(() => window.__walkDbg || []))} · música ${[...new Set(L.music)].join('→')}`);
await mark(13, 'regreso');

t('sin errores de JavaScript', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log('\nfps por tramo (GL por software, no representa un móvil):');
for (const s of steps) console.log(`  ${String(s.n).padStart(2)} ${s.name.padEnd(13)} ${String(s.fps).padStart(5)} fps · peor ${s.worstMs} ms`);
L = await page.evaluate(() => ({ trans: window.__log.trans, music: window.__log.music }));
console.log('transiciones:', L.trans.join(' → '));
console.log('música:', L.music.join(' → '));
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ expedición completa sin fallos');
await browser.close();
process.exit(fails ? 1 : 0);
