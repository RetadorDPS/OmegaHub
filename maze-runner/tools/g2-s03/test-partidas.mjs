/* G2 · Sector 3 · estado de la Ciudadela en la partida (navegador, juego real):
   grieta → refugio (oculto en el mapa antes), alijo de una vez, mapa parcial, contrapeso → rastrillo,
   dormir hasta el amanecer sin congelar el reloj, victoria del Guardián → Reja del Retorno y torno,
   guardar y continuar (todo sigue igual, sin duplicar), y una partida sin el campo nuevo carga limpia.
   Uso: servidor en :PORT (8010) y node tools/g2-s03/test-partidas.mjs [semilla] */
import puppeteer from 'puppeteer-core';
const PORT = process.env.PORT || 8010, SEED = +(process.argv[2] || 1234);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1200000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
await page.setViewport({ width: 960, height: 432 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };

await page.goto(`http://127.0.0.1:${PORT}/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 90000 });
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('mazerunner.personaje', 'mateo'); });
await page.evaluate(() => document.getElementById('btnNewGame').click());
await new Promise((r) => setTimeout(r, 400));
await page.evaluate((seed) => { window.__maze.ui.seedMode = 'manual'; document.getElementById('inpSeed').value = String(seed); document.getElementById('btnStart').click(); }, SEED);
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 90000 });

const HELP = () => {
  const g = window.__maze.game, w = g.world, L = w.g2s03, p = g.player;
  window.__T = {
    step(n = 1, dt = 1 / 30) { for (let i = 0; i < n; i++) { g.input.keys.clear(); g.input.moveX = 0; g.input.moveY = 0; g.state = 'play'; g.update(dt); } },
    // suelo libre a < r de (x, y), en la zona dada (o cualquiera)
    spot(x, y, zone, r = 3.5) { let b = null; for (let dy = -r; dy <= r; dy += 0.25) for (let dx = -r; dx <= r; dx += 0.25) { const X = x + dx, Y = y + dy, d = Math.hypot(dx, dy); if (d > r || (b && d >= b.d)) continue; if (zone && L.zoneAt(Math.floor(X), Math.floor(Y)) !== zone) continue; if (w.circleBlocked(0, X, Y, 0.35)) continue; b = { x: X, y: Y, d }; } return b; },
    go(x, y) { p.floor = 0; p.x = x; p.y = y; p.z = 0; p.vz = 0; p.resting = null; },
    calm() { for (const o of g.grievers) { o.sleep?.(); if (Math.hypot(o.x - p.x, o.y - p.y) < 40) { o.dormant = true; o.x = -999; } } },
    blocked(id) { const q = L.gates.find((t) => t.id === id) || L.secrets.find((t) => t.id === id); const i = q.cells[(q.cells.length / 2) | 0]; return w.isBlocked(0, i % w.W, (i / w.W) | 0); },
    anchor(id) { return L.anchors.find((a) => a.id === id); },
  };
};
await page.evaluate(HELP);
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.maxHealth = g.player.health = 500; window.requestAnimationFrame = () => 0; });

const r1 = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, L = w.g2s03, p = g.player, T = window.__T, S = g.s03, out = {};
  out.has = !!S && !!L;
  out.found0 = JSON.stringify(S.found);
  // --- antes de descubrirlo: Teo te copia el sector entero y el refugio no aparece
  g.minimap.reveal_rect(0, { x0: L.x0, y0: L.y0, w: L.w, h: L.h }); T.step(40);
  const W = w.W, seen = g.minimap.seen[0]; let ref = 0, refSeen = 0;
  for (let y = L.y0; y < L.y0 + L.h; y++) for (let x = L.x0; x < L.x0 + L.w; x++) if (L.zoneAt(x, y) === 'refugio') { ref++; if (seen[y * W + x]) refSeen++; }
  // los datos se conservan (Teo lo copió), pero el dibujo no los enseña: el minimapa y el mapa grande los saltan
  const hid = new Set(g.s03.hiddenCells() || []); let refShown = 0;
  for (let y = L.y0; y < L.y0 + L.h; y++) for (let x = L.x0; x < L.x0 + L.w; x++) if (L.zoneAt(x, y) === 'refugio' && seen[y * W + x] && !hid.has(y * W + x)) refShown++;
  const before = seen.reduce((a, v) => a + (v ? 1 : 0), 0); g.minimap.draw(g, {}); g.minimap.draw(g, { full: true, labels: true }); const after = seen.reduce((a, v) => a + (v ? 1 : 0), 0);
  out.refCells = ref; out.refSeenBefore = refShown; out.drawKeeps = before === after && refSeen > 0;
  out.refugeBlocked = T.blocked('grieta');
  // --- anillos y nota en la avenida
  const ri = T.anchor('avenida.anillos'), s1 = T.spot(ri.x, ri.y); T.go(s1.x, s1.y); T.calm(); T.step(2);
  out.hintRings = g.s03.hint(); g.interact(); out.anillos = S.found.anillos;
  // --- la grieta, desde fuera
  const sg = L.secrets.find((q) => q.id === 'grieta'); let best = null;
  for (const i of sg.cells) { const cx = (i % W) + 0.5, cy = ((i / W) | 0) + 0.5; const s = T.spot(cx, cy, null, 2.2); if (s && L.zoneAt(Math.floor(s.x), Math.floor(s.y)) !== 'refugio' && (!best || s.d < best.d)) best = s; }
  T.go(best.x, best.y); T.calm(); T.step(2);
  out.hintCrack = g.s03.hint(); g.interact(); T.step(40);
  out.grieta = S.found.grieta; out.crackOpen = !T.blocked('grieta');
  refSeen = 0; for (let y = L.y0; y < L.y0 + L.h; y++) for (let x = L.x0; x < L.x0 + L.w; x++) if (L.zoneAt(x, y) === 'refugio' && seen[y * W + x]) refSeen++;
  out.hiddenAfter = g.s03.hiddenCells();
  // --- dentro del refugio: alijo, mesa, cama de noche, fuego
  const al = T.anchor('refugio.alijo'), sa = T.spot(al.x, al.y, 'refugio', 2); T.go(sa.x, sa.y); T.calm(); T.step(2);
  const bag0 = JSON.stringify(g.player.bag || []), coins0 = p.coins || 0;
  out.hintCache = g.s03.hint(); g.interact(); out.alijo = S.found.alijo; out.coinsGain = (p.coins || 0) - coins0;
  const coins1 = p.coins || 0; g.interact(); out.cacheTwice = (p.coins || 0) - coins1; void bag0;
  const me = T.anchor('refugio.mesa'), sm = T.spot(me.x, me.y, 'refugio', 2); T.go(sm.x, sm.y); T.step(2);
  // olvidar lo visto en la avenida y copiar el mapa parcial
  for (let y = L.y0; y < L.y0 + L.h; y++) for (let x = L.x0; x < L.x0 + L.w; x++) if (L.zoneAt(x, y) === 'avenida' || L.zoneAt(x, y) === 'plaza') seen[y * W + x] = 0;
  out.hintMap = g.s03.hint(); g.interact(); out.mapa = S.found.mapa;
  let av = 0, avS = 0, pl = 0, plS = 0; for (let y = L.y0; y < L.y0 + L.h; y++) for (let x = L.x0; x < L.x0 + L.w; x++) { const z = L.zoneAt(x, y), k = seen[y * W + x]; if (z === 'avenida') { av++; if (k) avS++; } if (z === 'plaza') { pl++; if (k) plS++; } }
  out.mapAvenue = avS / av; out.mapPlaza = plS / pl;
  // cama: de noche, dormir hasta el amanecer (el reloj corre)
  const be = T.anchor('refugio.cama'), sb = T.spot(be.x, be.y, 'refugio', 2.2); T.go(sb.x, sb.y); T.calm();
  g.cycleT = g.dayLen + 5; g.updateCycle(0.01); out.night0 = g.isNight; const c0 = g.cycleT, d0 = g.dayCount;
  out.hintBed = g.s03.hint(); g.interact(); out.sleeping = !!p.resting?.sleep;
  let n = 0; while (g.isNight && n < 30 * 40) { T.calm(); T.step(1); n++; }
  T.step(2); out.dawnAfterS = n / 30; out.awake = !p.resting; out.night1 = g.isNight; out.cycleMoved = g.cycleT !== c0; void d0;
  // fuego: cura
  const fi = T.anchor('refugio.hoguera'), sf = T.spot(fi.x, fi.y, 'refugio', 2.2); T.go(sf.x, sf.y); T.calm(); p.health = 100; T.step(2);
  out.hintFire = g.s03.hint(); g.interact(); out.healed = p.health > 100; T.step(5); p.resting = null;
  // --- contrapeso en las galerías → rastrillo
  out.rastrillo0 = T.blocked('rastrillo');
  const mc = T.anchor('galerias.contrapeso'), sc = T.spot(mc.x, mc.y, null, 3); T.go(sc.x, sc.y); T.calm(); T.step(2);
  out.hintMech = g.s03.hint(); g.interact(); out.contrapeso = S.found.contrapeso; out.rastrillo1 = T.blocked('rastrillo');
  // --- el Guardián vencido (A4 llamará a esto): Reja del Retorno y torno
  out.retorno0 = T.blocked('plaza.este'); S.onBossDefeated(); out.retorno1 = T.blocked('plaza.este'); out.boss = S.found.boss;
  const to = T.anchor('avenida.torno'), st = T.spot(to.x, to.y, null, 3.5); T.go(st.x, st.y); T.step(2); out.hintWinch = g.s03.hint();
  out.found1 = JSON.stringify(S.found);
  // guardar con el jugador dentro del refugio
  const sr = T.spot(fi.x, fi.y, 'refugio', 3); T.go(sr.x, sr.y); out.saveAt = { x: p.x, y: p.y };
  out.coinsSaved = p.coins || 0;
  g.state = 'play'; g.saveNow();
  return out;
});
console.log(JSON.stringify(r1));
ok(r1.has, 'la Ciudadela tiene su estado en la partida (game.s03)');
ok(r1.found0 === '{}', 'una partida nueva empieza sin nada descubierto');
ok(r1.refCells > 50 && r1.refSeenBefore === 0 && r1.drawKeeps, `antes de descubrirlo, el refugio no se dibuja en el mapa ni si te copian el sector (${r1.refSeenBefore}/${r1.refCells} celdas a la vista), y dibujar no borra lo cartografiado`);
ok(r1.refugeBlocked, 'la grieta cerrada es muro');
ok(/anillos/.test(r1.hintRings) && r1.anillos === 1, `los tres anillos se examinan («${r1.hintRings}»)`);
ok(/grieta|piedra/.test(r1.hintCrack) && r1.grieta === 1 && r1.crackOpen && r1.hiddenAfter === null, `la grieta se abre desde fuera («${r1.hintCrack}»)`);
ok(/alijo/.test(r1.hintCache) && r1.alijo === 1 && r1.coinsGain > 0 && r1.cacheTwice === 0, `el alijo da su botín una sola vez (+${r1.coinsGain} ⚙, después +${r1.cacheTwice})`);
ok(r1.mapa === 1 && r1.mapAvenue > 0.9 && r1.mapPlaza === 0, `mapa parcial: avenida ${(r1.mapAvenue * 100).toFixed(0)} %, plaza ${(r1.mapPlaza * 100).toFixed(0)} %`);
ok(r1.night0 && /amanecer/.test(r1.hintBed) && r1.sleeping && !r1.night1 && r1.awake && r1.cycleMoved, `de noche, el catre duerme hasta el amanecer con el reloj corriendo (${r1.dawnAfterS?.toFixed(1)} s)`);
ok(/fuego/.test(r1.hintFire) && r1.healed, 'el fuego del refugio cura');
ok(r1.rastrillo0 && /contrapeso/.test(r1.hintMech) && r1.contrapeso === 1 && !r1.rastrillo1, 'el contrapeso de las galerías sube el rastrillo de verdad');
ok(r1.retorno0 && !r1.retorno1 && r1.boss === 1 && /reparado/.test(r1.hintWinch), `vencer al Guardián abre la Reja del Retorno y repara el torno («${r1.hintWinch}»)`);

// --- continuar la partida
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 90000 });
await page.evaluate(() => document.getElementById('btnContinue')?.click());
await page.waitForFunction(() => window.__maze.game.state === 'play' || window.__maze.game.state === 'intro', { timeout: 90000 });
await page.evaluate(HELP);
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro?.(true); window.requestAnimationFrame = () => 0; });
const r2 = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, T = window.__T, S = g.s03, out = {};
  T.step(30);
  out.found = JSON.stringify(S.found);
  out.crackOpen = !T.blocked('grieta'); out.rastrillo = !T.blocked('rastrillo'); out.retorno = !T.blocked('plaza.este');
  out.at = { x: p.x, y: p.y }; out.inRefuge = S.inRefuge(); out.coins = p.coins || 0;
  out.mig = g.g2Migration;
  const al = T.anchor('refugio.alijo'), sa = T.spot(al.x, al.y, 'refugio', 2); T.go(sa.x, sa.y); T.calm(); T.step(2);
  const c0 = p.coins || 0; g.interact(); out.cacheAgain = (p.coins || 0) - c0; out.hintCache = g.s03.hint();
  return out;
});
console.log(JSON.stringify(r2));
ok(r2.found === r1.found1, 'al continuar, todo lo descubierto sigue igual');
ok(r2.crackOpen && r2.rastrillo && r2.retorno, 'grieta, rastrillo y Reja del Retorno siguen abiertos');
ok(r2.inRefuge && Math.hypot(r2.at.x - r1.saveAt.x, r2.at.y - r1.saveAt.y) < 0.5 && r2.mig?.movidos?.jugador === 0, 'guardado dentro del refugio descubierto: se continúa allí, sin recolocar');
ok(r2.cacheAgain === 0 && r2.hintCache === '' && r2.coins === r1.coinsSaved, 'el alijo no se duplica al continuar');

// --- una partida sin el campo nuevo (como las de antes de A3) carga limpia
const r3 = await page.evaluate(() => {
  const g = window.__maze.game, S = g.s03;
  S.load({ g2: { s03: g.world.g2s03.version } }); g.world.g2s03.setGate('grieta', 0);
  return { found: JSON.stringify(S.found), crack: window.__T.blocked('grieta') };
});
ok(r3.found === '{}' && r3.crack, 'una partida sin estado de la Ciudadela empieza con todo cerrado');
ok(errors.length === 0, `sin errores de página (${errors.length})${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
console.log(fails ? `${fails} FALLOS` : 'OK todas');
process.exit(fails ? 1 : 0);
